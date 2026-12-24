//! The Tauri side of FamilyDeck: thin, it only translates between the window and `familydeck-core`
//! (docs/architektur.md). The open project lives here; every command works on it.

mod ai;
mod files;
mod settings;
mod updates;

use familydeck_core::gedcom::Scan;
use familydeck_core::import;
use familydeck_core::media::{self, MediaItem, Summary};
use familydeck_core::project::{self, Inspection, Project};
use familydeck_core::{db, fixes, query};
use serde::Serialize;
use serde_json::{Map, Value};
use settings::Store;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{Emitter, Manager, State};

/// The open project with what the window asks for most, read once.
struct Loaded {
    project: Project,
    scan: Scan,
    items: Vec<MediaItem>,
    summary: Summary,
    /// The import into the project's database: the last run, or why there is none.
    import: Result<import::Info, String>,
    /// The GEDCOM file differed from the last import when the project was read (hashing it is not free).
    changed: bool,
    /// Counts every reading of a project. It is part of the addresses of its files, so an address of
    /// an earlier project, or of this one before media were taken in, leads nowhere (`files.rs`).
    generation: u64,
}

struct App {
    config: Store,
    state: Store,
    open: Mutex<Option<Loaded>>,
    generation: std::sync::atomic::AtomicU64,
}

/// What the overview shows of a project.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ProjectInfo {
    dir: PathBuf,
    name: String,
    id: String,
    gedcom: String,
    /// Only if the GEDCOM file was copied in from another folder.
    import_dir: Option<PathBuf>,
    /// The GEDCOM file differs from the last import.
    changed: bool,
    header: familydeck_core::gedcom::Header,
    dialect: familydeck_core::gedcom::Dialect,
    lines: usize,
    people: usize,
    families: usize,
    sources: usize,
    notes: usize,
    repositories: usize,
    media_records: usize,
    media: Summary,
    custom_tags: Vec<(String, usize)>,
    dates: familydeck_core::gedcom::Dates,
    meaning: familydeck_core::gedcom::Meaning,
    /// What is in the project's database, and since when.
    import: Option<import::Info>,
    import_error: Option<String>,
    problems: Vec<familydeck_core::gedcom::Problem>,
    problem_count: usize,
    problem_kinds: Vec<(&'static str, usize)>,
    long_lines: usize,
    undecodable: usize,
    /// Characters lost before the file came here (U+FFFD written in the file).
    lost: usize,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct MediaList {
    items: Vec<MediaItem>,
    /// Names of the records media belong to (xref → name); only those that occur.
    names: HashMap<String, String>,
    /// For the addresses of the files (`Loaded::generation`).
    generation: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Recent {
    dir: PathBuf,
    name: String,
    exists: bool,
}

fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

#[tauri::command]
fn settings(app: State<'_, App>) -> Map<String, Value> {
    app.config.all()
}

#[tauri::command]
fn set_setting(app: State<'_, App>, key: String, value: Value) -> Result<(), String> {
    // An access to an AI is kept only after its test (`ai_connect`)
    if key == ai::KEY {
        return Err("Set up in the AI settings only".into());
    }
    app.config.set(&key, value)
}

#[tauri::command]
fn ui_state(app: State<'_, App>) -> Map<String, Value> {
    app.state.all()
}

#[tauri::command]
fn set_ui_state(app: State<'_, App>, key: String, value: Value) -> Result<(), String> {
    app.state.set(&key, value)
}

/// Where new projects go unless the user chose otherwise: ~/FamilyDeck.
fn projects_root(app: &App) -> PathBuf {
    app.config.all().get("projectsRoot").and_then(Value::as_str).map(PathBuf::from).unwrap_or_else(|| settings::home().join("FamilyDeck"))
}

#[tauri::command]
fn default_projects_root(app: State<'_, App>) -> PathBuf {
    projects_root(&app)
}

/// The folder FamilyDeck proposes for a GEDCOM file that is brought in; the user may change it.
#[tauri::command]
fn suggest_project_dir(app: State<'_, App>, file: PathBuf) -> PathBuf {
    project::suggest_dir(&file, &projects_root(&app))
}

#[tauri::command]
fn recent_projects(app: State<'_, App>) -> Vec<Recent> {
    let list = app.config.all().get("recent").and_then(Value::as_array).cloned().unwrap_or_default();
    list.iter()
        .filter_map(|v| {
            let dir = PathBuf::from(v.get("dir")?.as_str()?);
            let name = v.get("name").and_then(Value::as_str).unwrap_or_default().to_owned();
            Some(Recent { exists: project::is_project(&dir), dir, name })
        })
        .collect()
}

#[tauri::command]
fn inspect_path(path: PathBuf) -> Inspection {
    project::inspect(&path)
}

/// Opens a project folder; a folder with a GEDCOM file becomes one first (D9, way 1).
#[tauri::command(async)]
fn open_project(app: State<'_, App>, dir: PathBuf, gedcom: Option<String>) -> Result<ProjectInfo, String> {
    let p = match gedcom {
        Some(g) if !project::is_project(&dir) => Project::init(&dir, &g).map_err(err)?,
        _ => Project::open(&dir).map_err(err)?,
    };
    load(&app, p)
}

/// Copies a single GEDCOM file into a new project folder (D9, way 2).
#[tauri::command(async)]
fn create_project(app: State<'_, App>, file: PathBuf, dir: PathBuf) -> Result<ProjectInfo, String> {
    let p = Project::create_from_file(&file, &dir).map_err(err)?;
    load(&app, p)
}

fn load(app: &App, p: Project) -> Result<ProjectInfo, String> {
    let loaded = read(app, p)?;
    let info = info(&loaded);
    *app.open.lock().unwrap_or_else(|e| e.into_inner()) = Some(loaded);
    Ok(info)
}

/// Reads the project anew that is open already. It stays open meanwhile, so the views go on; if the
/// user opened another one in the time this took, that one stays.
fn load_again(app: &App, p: Project) -> Result<ProjectInfo, String> {
    let loaded = read(app, p)?;
    let info = info(&loaded);
    let mut open = app.open.lock().unwrap_or_else(|e| e.into_inner());
    if open.as_ref().is_none_or(|l| l.project.dir != loaded.project.dir) {
        return Err("Another project is open".into());
    }
    *open = Some(loaded);
    Ok(info)
}

/// The open project, to work with while the lock is free.
fn open_now(app: &App) -> Result<Project, String> {
    let open = app.open.lock().unwrap_or_else(|e| e.into_inner());
    open.as_ref().map(|l| l.project.clone()).ok_or_else(|| "No project open".into())
}

fn read(app: &App, mut p: Project) -> Result<Loaded, String> {
    let scan = p.scan().map_err(err)?;
    // The user's media folders and path replacements; without a database there are none
    p.roots = db::open(&p.dir).and_then(|c| query::media_roots(&c)).unwrap_or_default();
    // A project without an import gets its first one now. If the database cannot be written, the
    // project still opens with what the file says, and the overview names the reason
    let import = import::ensure(&mut p).map_err(err);
    let (items, summary) = media::collect(&scan, &p.resolver());
    remember(app, &p);
    let changed = p.changed();
    let generation = app.generation.fetch_add(1, std::sync::atomic::Ordering::Relaxed) + 1;
    Ok(Loaded { project: p, scan, items, summary, import, changed, generation })
}

/// Most recent first, at most ten.
fn remember(app: &App, p: &Project) {
    let mut list = app.config.all().get("recent").and_then(Value::as_array).cloned().unwrap_or_default();
    let dir = p.dir.to_string_lossy().into_owned();
    list.retain(|v| v.get("dir").and_then(Value::as_str) != Some(dir.as_str()));
    list.insert(0, serde_json::json!({ "dir": dir, "name": p.meta.name }));
    list.truncate(10);
    let _ = app.config.set("recent", Value::Array(list));
}

fn info(l: &Loaded) -> ProjectInfo {
    let (p, s) = (&l.project, &l.scan);
    ProjectInfo {
        dir: p.dir.clone(),
        name: p.meta.name.clone(),
        id: p.meta.id.clone(),
        gedcom: p.meta.gedcom.clone(),
        import_dir: p.meta.import_dir.clone(),
        changed: l.changed,
        header: s.header.clone(),
        dialect: s.dialect,
        lines: s.lines,
        people: s.people.len(),
        families: s.families,
        sources: s.sources,
        notes: s.notes,
        repositories: s.repositories,
        media_records: s.media_records,
        media: l.summary.clone(),
        custom_tags: s.custom_tags.clone(),
        dates: s.dates.clone(),
        meaning: s.meaning.clone(),
        import: l.import.clone().ok(),
        import_error: l.import.clone().err(),
        problems: s.problems.clone(),
        problem_count: s.problem_count,
        problem_kinds: s.problem_kinds.clone(),
        long_lines: s.long_lines,
        undecodable: s.undecodable,
        lost: s.lost,
    }
}

#[tauri::command]
fn project_info(app: State<'_, App>) -> Option<ProjectInfo> {
    app.open.lock().unwrap_or_else(|e| e.into_inner()).as_ref().map(info)
}

#[tauri::command]
fn close_project(app: State<'_, App>) {
    *app.open.lock().unwrap_or_else(|e| e.into_inner()) = None;
}

/// The database of the open project. Opened per call: these are rare (once per project, once per
/// saved group), and no handle is held while the folder may be copied or synced.
fn database(app: &State<'_, App>) -> Result<db::Connection, String> {
    let open = app.open.lock().unwrap_or_else(|e| e.into_inner());
    let l = open.as_ref().ok_or("No project open")?;
    db::open(&l.project.dir).map_err(err)
}

/// The people, families and places the views work on (D15).
/// Like every command that may compute the places anew, it runs off the main thread
/// (`command(async)`): that takes seconds, and the window must go on drawing its loading screen.
#[tauri::command(async)]
fn dataset(app: State<'_, App>) -> Result<query::Dataset, String> {
    query::dataset(&database(&app)?).map_err(err)
}

/// The project's GEDCOM file: where it lies and its bytes, for the export.
fn gedcom_file(app: &State<'_, App>) -> Result<(PathBuf, Vec<u8>), String> {
    let path = {
        let open = app.open.lock().unwrap_or_else(|e| e.into_inner());
        open.as_ref().ok_or("No project open")?.project.gedcom_path()
    };
    let bytes = std::fs::read(&path).map_err(|e| e.to_string())?;
    Ok((path, bytes))
}

/// What a corrected copy of the GEDCOM file would change (docs/konsolidierung.md section 6, T105).
#[tauri::command(async)]
fn export_plan(app: State<'_, App>, options: Option<familydeck_core::export::ExportOptions>) -> Result<familydeck_core::export::Plan, String> {
    let (_, bytes) = gedcom_file(&app)?;
    familydeck_core::export::plan_with(&database(&app)?, &bytes, options.unwrap_or_default()).map_err(err)
}

/// Writes the corrected copy where the user chose; never over the project's own file.
#[tauri::command(async)]
fn export_write(
    app: State<'_, App>,
    dest: PathBuf,
    options: Option<familydeck_core::export::ExportOptions>,
) -> Result<familydeck_core::export::Plan, String> {
    let (path, bytes) = gedcom_file(&app)?;
    familydeck_core::export::write_with(&database(&app)?, &bytes, &path, &dest, options.unwrap_or_default()).map_err(err)
}

#[tauri::command]
fn groups(app: State<'_, App>) -> Result<Vec<query::Group>, String> {
    query::groups(&database(&app)?).map_err(err)
}

#[tauri::command]
fn save_group(app: State<'_, App>, name: String, sel: Value) -> Result<query::Group, String> {
    query::save_group(&database(&app)?, &name, &sel).map_err(err)
}

#[tauri::command]
fn delete_group(app: State<'_, App>, id: String) -> Result<(), String> {
    query::delete_group(&database(&app)?, &id).map_err(err)
}

/// The user's word on a place text: another spelling of `same_as`, kept apart (its own id), or none.
#[tauri::command(async)]
fn set_place_same_as(app: State<'_, App>, text: String, same_as: Option<String>) -> Result<(), String> {
    let conn = database(&app)?;
    familydeck_core::places::geo::set_same_as(&conn, &text, same_as.as_deref()).map_err(err)?;
    if let Some(ref target) = same_as {
        let _ = fixes::record_place_decision(&conn, &text, "same_as", target);
    }
    Ok(())
}

/// Where a place lies, chosen by the user among the gazetteer's options; `None` leaves it to FamilyDeck.
#[tauri::command(async)]
fn set_place_location(app: State<'_, App>, place: String, at: Option<(f64, f64)>) -> Result<(), String> {
    let conn = database(&app)?;
    familydeck_core::places::geo::set_location(&conn, &place, at).map_err(err)?;
    if let Some((lat, lon)) = at {
        let _ = fixes::record_place_decision(&conn, &place, "location", &format!("{lat:.5},{lon:.5}"));
    }
    Ok(())
}

/// User corrections and review decisions (T71, D56).
#[tauri::command]
fn list_fixes(app: State<'_, App>, active_only: bool) -> Result<Vec<fixes::Fix>, String> {
    fixes::list_fixes(&database(&app)?, active_only).map_err(err)
}

#[tauri::command]
fn save_fix(app: State<'_, App>, input: fixes::FixInput) -> Result<fixes::Fix, String> {
    fixes::save_fix(&database(&app)?, &input).map_err(err)
}

#[tauri::command]
fn revert_fix(app: State<'_, App>, id: String) -> Result<bool, String> {
    fixes::revert_fix(&database(&app)?, &id).map_err(err)
}

#[tauri::command(async)]
fn apply_fix_batch(app: State<'_, App>, items: Vec<fixes::FixInput>) -> Result<fixes::BatchResult, String> {
    fixes::apply_fix_batch(&database(&app)?, &items).map_err(err)
}

#[tauri::command(async)]
fn revert_fix_batch(app: State<'_, App>, batch_id: String) -> Result<usize, String> {
    fixes::revert_batch(&database(&app)?, &batch_id).map_err(err)
}

#[tauri::command]
fn list_rules(app: State<'_, App>) -> Result<Vec<fixes::Rule>, String> {
    fixes::list_rules(&database(&app)?).map_err(err)
}

#[tauri::command]
fn save_rule(app: State<'_, App>, input: fixes::RuleInput) -> Result<fixes::Rule, String> {
    fixes::save_rule(&database(&app)?, &input).map_err(err)
}

#[tauri::command]
fn toggle_rule(app: State<'_, App>, id: String, active: bool) -> Result<bool, String> {
    fixes::toggle_rule(&database(&app)?, &id, active).map_err(err)
}

#[tauri::command]
fn delete_rule(app: State<'_, App>, id: String) -> Result<bool, String> {
    fixes::delete_rule(&database(&app)?, &id).map_err(err)
}

#[tauri::command]
fn list_review_states(app: State<'_, App>) -> Result<Vec<fixes::ReviewState>, String> {
    fixes::list_review_states(&database(&app)?).map_err(err)
}

#[tauri::command]
fn set_review_state(app: State<'_, App>, input: fixes::ReviewStateInput) -> Result<fixes::ReviewState, String> {
    fixes::set_review_state(&database(&app)?, &input).map_err(err)
}

#[tauri::command]
fn clear_review_state(app: State<'_, App>, finding_key: String) -> Result<bool, String> {
    fixes::clear_review_state(&database(&app)?, &finding_key).map_err(err)
}

/// The Mini-GOV installed on this computer, if any.
#[tauri::command]
fn gov_info() -> Option<familydeck_core::places::gov::Info> {
    familydeck_core::places::gov::info(&settings::gov_dir())
}

/// Reads the Mini-GOV the user chose (seconds: 100 MB of text), off the main thread.
#[tauri::command]
async fn gov_install(path: PathBuf) -> Result<familydeck_core::places::gov::Info, String> {
    tauri::async_runtime::spawn_blocking(move || familydeck_core::places::gov::install(&path, &settings::gov_dir()))
        .await
        .map_err(err)?
        .map_err(err)
}

#[tauri::command]
fn gov_remove() -> Result<(), String> {
    familydeck_core::places::gov::remove(&settings::gov_dir()).map_err(err)
}

/// The download page of the Mini-GOV, in the browser: a fixed address, nothing of the user goes along.
#[tauri::command]
fn open_gov_page() -> Result<(), String> {
    tauri_plugin_opener::open_url(GOV_PAGE, None::<&str>).map_err(err)
}

const GOV_PAGE: &str = "http://www.genealogy.net/gov/minigov/";

/// All the core knows about one place, for the sheet (off the main thread: the directories are read
/// from their files for it).
#[tauri::command(async)]
fn place_info(app: State<'_, App>, place: String) -> Result<Option<familydeck_core::places::info::PlaceInfo>, String> {
    familydeck_core::places::info::place_info(&database(&app)?, &place).map_err(err)
}

/// The page of a place at a service that knows it, or the service's search for its name, in the
/// browser. Only the id or the name goes out, and only on that click. The address is built here from
/// a checked key, so that the window cannot have any other page opened.
#[tauri::command]
fn open_place_link(service: String, key: String, lang: String) -> Result<(), String> {
    let lang = if lang == "de" { "de" } else { "en" };
    let digits = |k: &str| !k.is_empty() && k.len() <= 12 && k.chars().all(|c| c.is_ascii_digit());
    let item = |k: &str| k.len() <= 12 && k.strip_prefix('Q').is_some_and(digits);
    let gov = |k: &str| !k.is_empty() && k.len() <= 40 && k.chars().all(|c| c.is_ascii_alphanumeric() || c == '_');
    let name = |k: &str| !k.is_empty() && k.len() <= 120 && !k.chars().any(char::is_control);
    // Everything but letters, digits and four marks as %XX: a name cannot end the address early
    let q: String = key
        .bytes()
        .map(|b| if b.is_ascii_alphanumeric() || b"-_.~".contains(&b) { (b as char).to_string() } else { format!("%{b:02X}") })
        .collect();
    let url = match service.as_str() {
        "geonames" if digits(&key) => format!("https://www.geonames.org/{key}"),
        "gov" if gov(&key) => format!("https://gov.genealogy.net/item/show/{key}"),
        "wikidata" if item(&key) => format!("https://www.wikidata.org/wiki/{key}"),
        // Wikidata sends on to the article in that language, where there is one
        "wikipedia" if item(&key) => format!("https://www.wikidata.org/wiki/Special:GoToLinkedPage/{lang}wiki/{key}"),
        "wikipedia-search" if name(&key) => format!("https://{lang}.wikipedia.org/w/index.php?search={q}"),
        "genwiki-search" if name(&key) => format!("https://wiki.genealogy.net/index.php?search={q}"),
        "meyers-search" if name(&key) => format!("https://www.meyersgaz.org/search?search={q}"),
        _ => return Err("unknown link".into()),
    };
    tauri_plugin_opener::open_url(url, None::<&str>).map_err(err)
}

/// A spot in the browser, at a map service the user picks. Only the coordinates go out, and only
/// on that click. The address is built here from two numbers, so that the window cannot have any
/// other page opened.
#[tauri::command]
fn open_map(service: String, lat: f64, lon: f64) -> Result<(), String> {
    if !(-90.0..=90.0).contains(&lat) || !(-180.0..=180.0).contains(&lon) {
        return Err("coordinates out of range".into());
    }
    let url = match service.as_str() {
        "osm" => format!("https://www.openstreetmap.org/?mlat={lat:.5}&mlon={lon:.5}#map=13/{lat:.5}/{lon:.5}"),
        "google" => format!("https://www.google.com/maps/search/?api=1&query={lat:.5}%2C{lon:.5}"),
        _ => return Err("unknown map service".into()),
    };
    tauri_plugin_opener::open_url(url, None::<&str>).map_err(err)
}

/// Two places made one: every spelling of `place` becomes one of `into`.
#[tauri::command(async)]
fn merge_places(app: State<'_, App>, place: String, into: String) -> Result<(), String> {
    familydeck_core::places::geo::merge(&database(&app)?, &place, &into).map_err(err)
}

/// The rooms computed anew (docs/raeume.md): only when the user asks, they hardly change.
#[tauri::command(async)]
fn compute_rooms(app: State<'_, App>) -> Result<familydeck_core::places::rooms::State, String> {
    familydeck_core::places::rooms::compute(&database(&app)?).map_err(err)
}

#[tauri::command]
fn project_values(app: State<'_, App>) -> Result<serde_json::Map<String, Value>, String> {
    query::project_values(&database(&app)?).map_err(err)
}

#[tauri::command]
fn set_project_value(app: State<'_, App>, key: String, value: Value) -> Result<(), String> {
    query::set_project_value(&database(&app)?, &key, &value).map_err(err)
}

#[tauri::command]
fn media_roots(app: State<'_, App>) -> Result<Vec<media::Root>, String> {
    query::media_roots(&database(&app)?).map_err(err)
}

/// Reads the open project again, so the media are looked for with the folders as they are now.
fn reload(app: &State<'_, App>) -> Result<ProjectInfo, String> {
    load_again(app, open_now(app)?)
}

#[tauri::command(async)]
fn add_media_root(app: State<'_, App>, kind: media::RootKind, from: Option<String>, to: PathBuf) -> Result<ProjectInfo, String> {
    if !to.is_dir() {
        return Err("Not a folder".into());
    }
    query::add_media_root(&database(&app)?, kind, from.as_deref(), &to).map_err(err)?;
    reload(&app)
}

#[tauri::command(async)]
fn delete_media_root(app: State<'_, App>, id: i64) -> Result<ProjectInfo, String> {
    query::delete_media_root(&database(&app)?, id).map_err(err)?;
    reload(&app)
}

#[tauri::command(async)]
fn media_list(app: State<'_, App>) -> Result<MediaList, String> {
    let open = app.open.lock().unwrap_or_else(|e| e.into_inner());
    let l = open.as_ref().ok_or("No project open")?;
    // Every record a medium names: owners, and in its anchors the record, its people and the source
    let wanted: std::collections::HashSet<&str> = l
        .items
        .iter()
        .flat_map(|i| i.owners.iter().chain(i.anchors.iter().flat_map(|a| a.record.iter().chain(&a.people).chain(&a.source))))
        .map(String::as_str)
        .collect();
    let all: HashMap<&str, &str> = l.scan.people.iter().map(|p| (p.xref.as_str(), p.name.as_str())).collect();
    let mut names: HashMap<String, String> =
        l.scan.people.iter().filter(|p| wanted.contains(p.xref.as_str())).map(|p| (p.xref.clone(), p.name.clone())).collect();
    // A family is named by its partners: "Anna Beispiel & Karl Beispiel"
    for f in l.scan.family_partners.iter().filter(|f| wanted.contains(f.xref.as_str())) {
        let partners: Vec<&str> = f.partners.iter().filter_map(|x| all.get(x.as_str()).copied()).collect();
        if !partners.is_empty() {
            names.insert(f.xref.clone(), partners.join(" & "));
        }
    }
    // A source by its title, so the tab "Sources" can group by it
    for (x, title) in l.scan.source_titles.iter().filter(|(x, _)| wanted.contains(x.as_str())) {
        names.insert(x.clone(), title.clone());
    }
    Ok(MediaList { items: l.items.clone(), names, generation: l.generation })
}

/// Moves or copies outside media into the project after the user confirmed (D9).
#[tauri::command(async)]
fn take_in_media(app: State<'_, App>, ids: Vec<usize>, mode: media::Mode) -> Result<Vec<media::Outcome>, String> {
    let mut p = open_now(&app)?;
    let out = p.take_in(&ids, mode).map_err(err);
    // Read the project again either way, so the window sees what is on disk now
    load_again(&app, p)?;
    out
}

/// Keeps the preview the window drew of a PDF of the open project (`thumbs::store`). The picture comes
/// as raw bytes; which medium it shows, in the headers.
#[tauri::command]
fn store_preview(app: State<'_, App>, request: tauri::ipc::Request<'_>) -> Result<(), String> {
    let tauri::ipc::InvokeBody::Raw(png) = request.body() else { return Err("Expected a picture".into()) };
    let number = |name: &str| request.headers().get(name).and_then(|v| v.to_str().ok()?.parse::<u64>().ok());
    let (id, generation) = (number("familydeck-id").ok_or("No medium")?, number("familydeck-generation").ok_or("No reading")?);
    let (file, previews) = {
        let open = app.open.lock().unwrap_or_else(|e| e.into_inner());
        let l = open.as_ref().filter(|l| l.generation == generation).ok_or("Another project is open")?;
        let item = l.items.get(id as usize).filter(|i| i.kind == media::FileKind::Pdf).ok_or("Not a PDF of this project")?;
        (PathBuf::from(item.path.as_deref().ok_or("No file")?), settings::preview_dir(&l.project.meta.id))
    };
    familydeck_core::thumbs::store(&previews, &file, png).map(|_| ()).map_err(|e| e.to_string())
}

/// Answers the window's request for a file: only media of the project that is open now.
fn file(app: &App, request: &tauri::http::Request<Vec<u8>>) -> tauri::http::Response<Vec<u8>> {
    use tauri::http::StatusCode;
    let Some(wanted) = files::parse(request.uri().path()) else { return files::status(StatusCode::BAD_REQUEST) };
    let (found, kind, previews) = {
        let open = app.open.lock().unwrap_or_else(|e| e.into_inner());
        let Some((l, item)) = open.as_ref().filter(|l| l.generation == wanted.generation).and_then(|l| Some((l, l.items.get(wanted.id)?)))
        else {
            return files::status(StatusCode::NOT_FOUND);
        };
        let found = item.path.as_deref().and_then(|p| files::target(Path::new(p), &wanted.rest, &l.project.dir));
        (found, item.kind, settings::preview_dir(&l.project.meta.id))
    };
    if wanted.preview {
        use media::FileKind;
        let Some(file) = found else { return files::status(StatusCode::NOT_FOUND) };
        let small = match kind {
            // Drawn as it is; a vector has nothing to make smaller
            FileKind::Image if files::mime(&file) == "image/svg+xml" => Some(file),
            FileKind::Image => familydeck_core::thumbs::picture(&previews, &file).ok(),
            // Only the window reads PDF (pdf.js): it draws the first page once and hands it in
            _ => familydeck_core::thumbs::cached(&previews, &file),
        };
        return small.map_or_else(|| files::status(StatusCode::NOT_FOUND), |f| files::serve(&f, None));
    }
    // The lock is released before the disk is read: a large file must not hold up the commands
    let range = request.headers().get(tauri::http::header::RANGE).and_then(|r| r.to_str().ok());
    found.map_or_else(|| files::status(StatusCode::NOT_FOUND), |f| files::serve(&f, range))
}

/// A folder or GEDCOM file given on the command line (`familydeck <path>`), made absolute.
#[tauri::command]
fn launch_path() -> Option<PathBuf> {
    let arg = std::env::args_os().nth(1)?;
    let p = PathBuf::from(arg);
    let p = if p.is_absolute() { p } else { std::env::current_dir().ok()?.join(p) };
    p.exists().then_some(p)
}

/// The window may hand only files of the open project to the system: what lies in its folder and the
/// outside media its GEDCOM file names. The same border as for showing files (`allow`).
fn of_project(app: &App, path: &Path) -> Result<(), String> {
    let open = app.open.lock().unwrap_or_else(|e| e.into_inner());
    let l = open.as_ref().ok_or("No project open")?;
    let real = path.canonicalize().map_err(err)?;
    let inside = l.project.dir.canonicalize().is_ok_and(|d| real.starts_with(d));
    if inside || l.items.iter().any(|i| i.path.as_deref().is_some_and(|p| Path::new(p) == real)) {
        Ok(())
    } else {
        Err("Not a file of this project".into())
    }
}

/// Opens a file in the program the system has for it.
#[tauri::command]
fn open_external(app: State<'_, App>, path: PathBuf) -> Result<(), String> {
    of_project(&app, &path)?;
    tauri_plugin_opener::open_path(path, None::<&str>).map_err(err)
}

#[tauri::command]
fn reveal(app: State<'_, App>, path: PathBuf) -> Result<(), String> {
    of_project(&app, &path)?;
    tauri_plugin_opener::reveal_item_in_dir(path).map_err(err)
}

pub fn run() {
    // Previews decode scans of 10 to 50 MB in memory (thumbs.rs). After such a buffer is freed glibc
    // raises the size from which it maps memory of its own, so the next buffers come from the heap and
    // stay with the process: over a gigabyte after one pass through a large archive. A fixed threshold
    // gives every large buffer back as soon as it is freed.
    #[cfg(all(target_os = "linux", target_env = "gnu"))]
    // SAFETY: mallopt only sets a parameter of the allocator; called once before any thread starts
    unsafe {
        libc::mallopt(libc::M_MMAP_THRESHOLD, 4 * 1024 * 1024);
    }
    settings::carry_over();
    familydeck_core::places::gov::use_dir(settings::gov_dir());
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        // The steps of long work go to the window, which shows them while a project loads
        .setup(|app| {
            updates::check_in_background(app.handle(), settings::german(&Store::open(settings::config_file())));
            let h = app.handle().clone();
            familydeck_core::progress::listen(Box::new(move |step, at, tally| {
                let _ =
                    h.emit("progress", serde_json::json!({ "step": step, "n": at.map(|a| a.0), "of": at.map(|a| a.1), "tally": tally }));
            }));
            Ok(())
        })
        .manage(App {
            config: Store::open(settings::config_file()),
            state: Store::open(settings::state_file()),
            open: Mutex::new(None),
            generation: Default::default(),
        })
        .manage(ai::Test::default())
        .manage(ai::Asking::default())
        .manage(ai::Log::default())
        // Files of the open project, by the number of the medium (files.rs). Read off the main thread
        .register_asynchronous_uri_scheme_protocol(files::SCHEME, |ctx, request, responder| {
            let app = ctx.app_handle().clone();
            std::thread::spawn(move || responder.respond(file(&app.state::<App>(), &request)));
        })
        .invoke_handler(tauri::generate_handler![
            store_preview,
            settings,
            set_setting,
            ui_state,
            set_ui_state,
            default_projects_root,
            suggest_project_dir,
            recent_projects,
            inspect_path,
            open_project,
            create_project,
            project_info,
            close_project,
            media_list,
            media_roots,
            add_media_root,
            delete_media_root,
            dataset,
            export_plan,
            export_write,
            groups,
            save_group,
            delete_group,
            project_values,
            set_project_value,
            set_place_same_as,
            merge_places,
            compute_rooms,
            set_place_location,
            list_fixes,
            save_fix,
            apply_fix_batch,
            revert_fix,
            revert_fix_batch,
            list_rules,
            save_rule,
            toggle_rule,
            delete_rule,
            list_review_states,
            set_review_state,
            clear_review_state,
            ai::ai_info,
            ai::ai_find,
            ai::ai_models,
            ai::ai_connect,
            ai::ai_cancel,
            ai::ai_ask,
            ai::ai_stop,
            ai::ai_sent,
            ai::ai_remove,
            gov_info,
            gov_install,
            gov_remove,
            open_gov_page,
            open_map,
            place_info,
            open_place_link,
            take_in_media,
            open_external,
            reveal,
            launch_path,
        ])
        .run(tauri::generate_context!())
        .expect("FamilyDeck could not start");
}
