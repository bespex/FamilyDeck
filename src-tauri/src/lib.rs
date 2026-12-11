//! The Tauri side of KinDeck: thin, it only translates between the window and `kindeck-core`
//! (docs/architektur.md). The open project lives here; every command works on it.

mod settings;

use kindeck_core::gedcom::Scan;
use kindeck_core::media::{self, MediaItem, Summary};
use kindeck_core::project::{self, Inspection, Project};
use serde::Serialize;
use serde_json::{Map, Value};
use settings::Store;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{Manager, State};

/// The open project with what the window asks for most, read once.
struct Loaded {
    project: Project,
    scan: Scan,
    items: Vec<MediaItem>,
    summary: Summary,
}

struct App {
    config: Store,
    state: Store,
    open: Mutex<Option<Loaded>>,
}

/// What the overview shows of a project.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ProjectInfo {
    dir: PathBuf,
    name: String,
    id: String,
    gedcom: String,
    import_dir: PathBuf,
    /// The GEDCOM file differs from the last import.
    changed: bool,
    header: kindeck_core::gedcom::Header,
    dialect: kindeck_core::gedcom::Dialect,
    lines: usize,
    people: usize,
    families: usize,
    sources: usize,
    notes: usize,
    repositories: usize,
    media_records: usize,
    media: Summary,
    custom_tags: Vec<(String, usize)>,
    problems: Vec<kindeck_core::gedcom::Problem>,
    problem_count: usize,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct MediaList {
    items: Vec<MediaItem>,
    /// Names of the records media belong to (xref → name); only those that occur.
    names: HashMap<String, String>,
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

/// Where new projects go unless the user chose otherwise: ~/KinDeck.
fn projects_root(app: &App) -> PathBuf {
    app.config
        .all()
        .get("projectsRoot")
        .and_then(Value::as_str)
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from(std::env::var_os("HOME").unwrap_or_default()).join("KinDeck"))
}

#[tauri::command]
fn default_projects_root(app: State<'_, App>) -> PathBuf {
    projects_root(&app)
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
#[tauri::command]
fn open_project(handle: tauri::AppHandle, app: State<'_, App>, dir: PathBuf, gedcom: Option<String>) -> Result<ProjectInfo, String> {
    let p = match gedcom {
        Some(g) if !project::is_project(&dir) => Project::init(&dir, &g).map_err(err)?,
        _ => Project::open(&dir).map_err(err)?,
    };
    load(&handle, &app, p)
}

/// Copies a single GEDCOM file into a new project folder (D9, way 2).
#[tauri::command]
fn create_project(handle: tauri::AppHandle, app: State<'_, App>, file: PathBuf) -> Result<ProjectInfo, String> {
    let p = Project::create_from_file(&file, &projects_root(&app)).map_err(err)?;
    load(&handle, &app, p)
}

fn load(handle: &tauri::AppHandle, app: &App, p: Project) -> Result<ProjectInfo, String> {
    let scan = p.scan().map_err(err)?;
    let (items, summary) = media::collect(&scan, &p.resolver());
    allow(handle, &p.dir, &items);
    remember(app, &p);
    let loaded = Loaded { project: p, scan, items, summary };
    let info = info(&loaded);
    *app.open.lock().unwrap_or_else(|e| e.into_inner()) = Some(loaded);
    Ok(info)
}

/// The page may load files from the project folder and the outside media it points to, nothing else.
fn allow(handle: &tauri::AppHandle, dir: &Path, items: &[MediaItem]) {
    let scope = handle.asset_protocol_scope();
    let _ = scope.allow_directory(dir, true);
    for it in items.iter().filter(|i| i.status == media::Status::Outside) {
        if let Some(p) = &it.path {
            let _ = scope.allow_file(p);
        }
    }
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
        changed: p.changed(),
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
        problems: s.problems.clone(),
        problem_count: s.problem_count,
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

#[tauri::command]
fn media_list(app: State<'_, App>) -> Result<MediaList, String> {
    let open = app.open.lock().unwrap_or_else(|e| e.into_inner());
    let l = open.as_ref().ok_or("No project open")?;
    let wanted: std::collections::HashSet<&str> = l.items.iter().flat_map(|i| i.owners.iter().map(String::as_str)).collect();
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
    Ok(MediaList { items: l.items.clone(), names })
}

/// Moves or copies outside media into the project after the user confirmed (D9).
#[tauri::command]
fn take_in_media(handle: tauri::AppHandle, app: State<'_, App>, ids: Vec<usize>, mode: media::Mode) -> Result<Vec<media::Outcome>, String> {
    let taken = app.open.lock().unwrap_or_else(|e| e.into_inner()).take().ok_or("No project open")?;
    let mut p = taken.project;
    let out = p.take_in(&ids, mode).map_err(err);
    // Read the project again either way, so the window sees what is on disk now
    load(&handle, &app, p)?;
    out
}

/// A folder or GEDCOM file given on the command line (`kindeck <path>`), made absolute.
#[tauri::command]
fn launch_path() -> Option<PathBuf> {
    let arg = std::env::args_os().nth(1)?;
    let p = PathBuf::from(arg);
    let p = if p.is_absolute() { p } else { std::env::current_dir().ok()?.join(p) };
    p.exists().then_some(p)
}

/// Opens a file in the program the system has for it.
#[tauri::command]
fn open_external(path: PathBuf) -> Result<(), String> {
    tauri_plugin_opener::open_path(path, None::<&str>).map_err(err)
}

#[tauri::command]
fn reveal(path: PathBuf) -> Result<(), String> {
    tauri_plugin_opener::reveal_item_in_dir(path).map_err(err)
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(App { config: Store::open(settings::config_file()), state: Store::open(settings::state_file()), open: Mutex::new(None) })
        .invoke_handler(tauri::generate_handler![
            settings,
            set_setting,
            ui_state,
            set_ui_state,
            default_projects_root,
            recent_projects,
            inspect_path,
            open_project,
            create_project,
            project_info,
            close_project,
            media_list,
            take_in_media,
            open_external,
            reveal,
            launch_path,
        ])
        .run(tauri::generate_context!())
        .expect("KinDeck could not start");
}
