//! Media a GEDCOM file points to (docs/gedcom.md, section 6): what a `FILE` text means, where the file
//! lies, whether it is inside the project folder, and moving or copying outside files into it (D9).
//! FamilyDeck never changes the GEDCOM file; redirections live in `.familydeck/media.json`.

use crate::gedcom::Scan;
use crate::gedcom::scan::Anchor;
use crate::{Error, Result};
use serde::Serialize;
use std::collections::{BTreeMap, HashMap};
use std::path::{Component, Path, PathBuf};
use std::sync::OnceLock;
use unicode_normalization::UnicodeNormalization;

/// The form of a `FILE` text.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum RefKind {
    Relative,
    NameOnly,
    AbsoluteUnix,
    AbsoluteWindows,
    FileUri,
    Url,
    Empty,
}

pub fn classify(file: &str) -> RefKind {
    let f = file.trim();
    let lower = f.to_ascii_lowercase();
    if f.is_empty() {
        RefKind::Empty
    } else if lower.starts_with("file:") {
        RefKind::FileUri
    } else if lower.starts_with("http://") || lower.starts_with("https://") || lower.starts_with("ftp://") || lower.starts_with("www.") {
        RefKind::Url
    } else if f.starts_with('/') {
        RefKind::AbsoluteUnix
    } else if f.len() > 2 && f.as_bytes()[1] == b':' && f.as_bytes()[0].is_ascii_alphabetic() || f.starts_with("\\\\") {
        RefKind::AbsoluteWindows
    } else if f.contains(['/', '\\']) {
        RefKind::Relative
    } else {
        RefKind::NameOnly
    }
}

/// Where a medium stands for the project.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Status {
    /// Found inside the project folder.
    Inside,
    /// Found, but outside the project folder: can be moved in (D9).
    Outside,
    /// Several files with that name, none at the written path.
    Ambiguous,
    Missing,
    /// A web address; not loaded (for now).
    Online,
    /// `FILE` is empty: Ancestry describes the medium but names no file.
    NoFile,
}

/// How a file was found; the report says it, so a surprising match can be checked.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Found {
    AsWritten,
    IgnoringCase,
    /// A path RootsMagic wrote under Wine: `Z:\home\…` is `/home/…`.
    WinePath,
    /// Through a path replacement of the project (`C:\Ahnen` → a folder here).
    Replaced,
    /// The end of the written path, found below one of the folders searched.
    ByPartialPath,
    ByName,
    Redirected,
}

/// Where else media lie, from the user's own data of the project (`usr_media_root`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Root {
    pub id: i64,
    pub kind: RootKind,
    /// For a replacement: the start of the written paths that `to` stands for.
    pub from: Option<String>,
    pub to: PathBuf,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Deserialize, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum RootKind {
    /// A folder that is searched like the folder of the GEDCOM file.
    Folder,
    /// `from` at the start of a written path means the folder `to`.
    Replace,
}

/// What a file is, for the viewer (D10).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum FileKind {
    Image,
    Pdf,
    Html,
    Text,
    Audio,
    Video,
    Other,
}

pub fn file_kind(name: &str, form: Option<&str>) -> FileKind {
    let ext = Path::new(name).extension().and_then(|e| e.to_str()).map(str::to_ascii_lowercase);
    match ext.as_deref().or(form) {
        Some("jpg" | "jpeg" | "png" | "gif" | "webp" | "bmp" | "svg" | "avif") => FileKind::Image,
        Some("pdf") => FileKind::Pdf,
        Some("html" | "htm") => FileKind::Html,
        Some("txt" | "md" | "csv" | "xml" | "json" | "ged") => FileKind::Text,
        Some("mp3" | "wav" | "ogg" | "m4a" | "flac") => FileKind::Audio,
        Some("mp4" | "webm" | "mov" | "mkv" | "avi") => FileKind::Video,
        _ => FileKind::Other,
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Resolved {
    pub status: Status,
    pub kind: RefKind,
    pub path: Option<PathBuf>,
    pub found: Option<Found>,
    pub candidates: Vec<PathBuf>,
}

/// Finds files for `FILE` texts. `base` is the folder the GEDCOM file was in when it was imported;
/// relative paths mean that folder. The project folder is searched too.
pub struct Resolver {
    project: PathBuf,
    base: PathBuf,
    redirects: BTreeMap<String, String>,
    roots: Vec<Root>,
    /// Lower-case file name → files in the folders searched; built on first need.
    index: OnceLock<HashMap<String, Vec<PathBuf>>>,
}

/// More files than this are not indexed in one folder: a medium is not worth reading a whole disk.
const INDEX_LIMIT: usize = 200_000;

/// Lower case and NFC, `\` as `/`: how two spellings of a path are compared.
fn fold(s: &str) -> String {
    s.replace('\\', "/").nfc().collect::<String>().to_lowercase()
}

impl Resolver {
    pub fn new(project: &Path, base: &Path, redirects: BTreeMap<String, String>) -> Self {
        let canon = |p: &Path| p.canonicalize().unwrap_or_else(|_| p.to_path_buf());
        Self { project: canon(project), base: canon(base), redirects, roots: Vec::new(), index: OnceLock::new() }
    }

    /// With the user's media folders and path replacements.
    pub fn with_roots(mut self, roots: Vec<Root>) -> Self {
        self.roots = roots;
        self
    }

    /// The folders whose files are searched by name and by the end of a path: the project, the folder
    /// the GEDCOM file came from, and the media folders the user added.
    fn searched(&self) -> Vec<(PathBuf, usize)> {
        let mut out = vec![(self.project.clone(), 12)];
        // The GEDCOM file may have come from a home folder or a download folder full of other things:
        // look below it, but not deep, and never through a whole home folder or disk
        let home = ["HOME", "USERPROFILE"].iter().find_map(|v| std::env::var_os(v)).map(PathBuf::from).and_then(|h| h.canonicalize().ok());
        let wide = self.base.parent().is_none() || home.as_deref() == Some(self.base.as_path());
        if self.base != self.project && !wide {
            out.push((self.base.clone(), 4));
        }
        for r in self.roots.iter().filter(|r| r.kind == RootKind::Folder && r.to.is_dir()) {
            let dir = r.to.canonicalize().unwrap_or_else(|_| r.to.clone());
            if !out.iter().any(|(d, _)| *d == dir) {
                out.push((dir, 8));
            }
        }
        out
    }

    pub fn resolve(&self, file: &str) -> Resolved {
        let kind = classify(file);
        let done = |status, path: Option<PathBuf>, found| Resolved { status, kind, path, found, candidates: Vec::new() };
        // media.json travels with the folder (also from other people): a target outside it is ignored
        if let Some(to) = self.redirects.get(file).filter(|to| stays_inside(to)) {
            let p = self.project.join(to);
            if p.is_file() {
                return done(Status::Inside, Some(p), Some(Found::Redirected));
            }
        }
        match kind {
            RefKind::Empty => return done(Status::NoFile, None, None),
            RefKind::Url => return done(Status::Online, None, None),
            _ => {}
        }
        let text = normalize(file, kind);
        let rel = Path::new(&text);
        let hit = |p: &Path, found| {
            let p = real(p);
            done(self.status_of(&p), Some(p), Some(found))
        };
        let mut tries: Vec<PathBuf> = Vec::new();
        match kind {
            RefKind::AbsoluteUnix | RefKind::FileUri => tries.push(rel.to_path_buf()),
            // A Windows path only exists as written on Windows; elsewhere the searches below help
            RefKind::AbsoluteWindows if cfg!(windows) => tries.push(rel.to_path_buf()),
            RefKind::Relative | RefKind::NameOnly => {
                tries.push(self.base.join(rel));
                if self.base != self.project {
                    tries.push(self.project.join(rel));
                }
            }
            _ => {}
        }
        for t in &tries {
            if t.is_file() {
                return hit(t, Found::AsWritten);
            }
        }
        // Wine shows the whole file system as drive Z:, and RootsMagic writes what it sees
        if kind == RefKind::AbsoluteWindows && !cfg!(windows) && text.len() > 3 && text[..3].eq_ignore_ascii_case("z:/") {
            let p = PathBuf::from(&text[2..]);
            if let Some(p) = p.is_file().then(|| p.clone()).or_else(|| find_ignoring_case(&p)) {
                return hit(&p, Found::WinePath);
            }
        }
        // The user's replacements: the longest matching start wins
        let folded = fold(&text);
        let mut rules: Vec<(String, &Root)> = self
            .roots
            .iter()
            .filter(|r| r.kind == RootKind::Replace)
            .filter_map(|r| Some((fold(r.from.as_deref()?).trim_end_matches('/').to_owned(), r)))
            .filter(|(from, _)| !from.is_empty())
            .collect();
        rules.sort_by_key(|(from, _)| std::cmp::Reverse(from.len()));
        for (from, r) in &rules {
            // Only at a border between folders: `C:/Ahnen` does not stand for `C:/Ahnenforschung`
            let Some(rest) = folded.strip_prefix(from.as_str()).filter(|rest| rest.starts_with('/')) else { continue };
            // Cut the written text where the folded one was cut; folding keeps `/` and their count
            let skip = from.matches('/').count() + 1;
            let tail: Vec<&str> = text.split('/').skip(skip).collect();
            debug_assert_eq!(tail.len(), rest.split('/').count() - 1);
            let p = r.to.join(tail.join("/"));
            if let Some(p) = p.is_file().then(|| p.clone()).or_else(|| find_ignoring_case(&p)) {
                return hit(&p, Found::Replaced);
            }
        }
        for t in &tries {
            if let Some(p) = find_ignoring_case(t) {
                return hit(&p, Found::IgnoringCase);
            }
        }
        // By the end of the path: among the files with that name, those whose folders agree with the
        // written ones furthest up. `C:/Alt/Ahnen/Kirche/Taufe.jpg` finds `Medien/Kirche/Taufe.jpg`
        // even when another `Taufe.jpg` lies elsewhere
        let parts: Vec<String> = folded.split('/').filter(|p| !p.is_empty()).map(str::to_owned).collect();
        let Some(name) = parts.last() else { return done(Status::Missing, None, None) };
        let hits = self.index().get(name).cloned().unwrap_or_default();
        let agree = |p: &Path| {
            let have: Vec<String> = p.components().rev().map(|c| fold(&c.as_os_str().to_string_lossy())).collect();
            parts.iter().rev().zip(&have).take_while(|(a, b)| a == b).count()
        };
        let best = hits.iter().map(|p| agree(p)).max().unwrap_or(0);
        let top: Vec<PathBuf> = hits.into_iter().filter(|p| agree(p) == best).collect();
        match top.len() {
            0 => done(Status::Missing, None, None),
            1 => hit(&top[0], if best > 1 { Found::ByPartialPath } else { Found::ByName }),
            _ => Resolved { status: Status::Ambiguous, kind, path: None, found: None, candidates: top },
        }
    }

    fn status_of(&self, p: &Path) -> Status {
        if p.starts_with(&self.project) { Status::Inside } else { Status::Outside }
    }

    fn index(&self) -> &HashMap<String, Vec<PathBuf>> {
        self.index.get_or_init(|| {
            let mut map: HashMap<String, Vec<PathBuf>> = HashMap::new();
            let mut seen: std::collections::HashSet<PathBuf> = std::collections::HashSet::new();
            for (dir, depth) in self.searched() {
                let walk = walkdir::WalkDir::new(&dir).max_depth(depth).into_iter();
                let files = walk.filter_entry(|e| e.file_name() != crate::project::DIR).flatten().filter(|e| e.file_type().is_file());
                for e in files.take(INDEX_LIMIT) {
                    let name = fold(&e.file_name().to_string_lossy());
                    // Folders may lie inside each other; one file is one hit
                    let path = real(e.path());
                    if seen.insert(path.clone()) {
                        map.entry(name).or_default().push(path);
                    }
                }
            }
            map
        })
    }
}

/// `\` to `/`, Unicode NFC (macOS writes NFD), `file://` decoded.
fn normalize(file: &str, kind: RefKind) -> String {
    let mut s = file.trim().to_owned();
    if kind == RefKind::FileUri {
        s = s[5..].trim_start_matches("//").to_owned();
        if let Some(rest) = s.strip_prefix("localhost") {
            s = rest.to_owned();
        }
        s = percent_decode(&s);
        // `file:///C:/Ahnen/a.jpg` names a drive: the path is `C:/Ahnen/a.jpg`, without the slash
        let drive = |t: &str| t.len() > 2 && t.as_bytes()[0].is_ascii_alphabetic() && t.as_bytes()[1] == b':';
        if s.starts_with('/') && drive(&s[1..]) {
            s.remove(0);
        } else if !s.starts_with('/') && !drive(&s) {
            s.insert(0, '/');
        }
    }
    s.replace('\\', "/").nfc().collect()
}

/// `%20` and its like as the bytes they stand for.
pub fn percent_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        // On bytes, not on the text: after a `%` anything may follow, also half a character
        if b[i] == b'%'
            && i + 2 < b.len()
            && let Some(v) = std::str::from_utf8(&b[i + 1..i + 3]).ok().and_then(|h| u8::from_str_radix(h, 16).ok())
        {
            out.push(v);
            i += 3;
            continue;
        }
        out.push(b[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// A path from a project's own files (media.json, project.json) that cannot leave the project folder.
pub fn stays_inside(rel: &str) -> bool {
    !rel.is_empty() && Path::new(rel).components().all(|c| matches!(c, Component::Normal(_) | Component::CurDir))
}

/// The file as the disk names it, links followed: only so "inside the project" is true, and one file
/// reached on two ways stays one medium.
fn real(p: &Path) -> PathBuf {
    p.canonicalize().unwrap_or_else(|_| clean(p))
}

/// Removes `.` and `..` without touching the disk.
fn clean(p: &Path) -> PathBuf {
    let mut out = PathBuf::new();
    for c in p.components() {
        match c {
            Component::CurDir => {}
            Component::ParentDir => {
                out.pop();
            }
            other => out.push(other),
        }
    }
    out
}

/// The same path with each part matched without regard to case and Unicode form: exports from
/// Windows name files in whatever case they like.
fn find_ignoring_case(p: &Path) -> Option<PathBuf> {
    let p = clean(p);
    let mut cur = PathBuf::new();
    for c in p.components() {
        match c {
            Component::Normal(name) => {
                // The name as written wins where two entries differ only in case
                if cur.join(name).exists() {
                    cur.push(name);
                    continue;
                }
                let want = name.to_string_lossy().nfc().collect::<String>().to_lowercase();
                let next = std::fs::read_dir(if cur.as_os_str().is_empty() { Path::new(".") } else { &cur })
                    .ok()?
                    .flatten()
                    .find(|e| e.file_name().to_string_lossy().nfc().collect::<String>().to_lowercase() == want)?;
                cur.push(next.file_name());
            }
            other => cur.push(other),
        }
    }
    cur.is_file().then_some(cur)
}

/// One medium as the interface lists it: a file (or an unresolved text) with all its references.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaItem {
    pub id: usize,
    /// The `FILE` texts that lead here (one file can be written differently in several places).
    pub originals: Vec<String>,
    pub status: Status,
    pub found: Option<Found>,
    pub ref_kind: RefKind,
    pub path: Option<String>,
    /// Path inside the project folder, for display.
    pub rel: Option<String>,
    pub name: String,
    pub kind: FileKind,
    pub size: Option<u64>,
    pub title: Option<String>,
    pub owners: Vec<String>,
    pub primary: bool,
    pub refs: usize,
    pub candidates: Vec<String>,
    /// Where it hangs, from all references to the file (docs/konzept.md, "Medien gliedern").
    pub anchors: Vec<Anchor>,
    /// Its own date's year, else the earliest year of an event it hangs at; never estimated.
    pub year: Option<i32>,
    /// The year is the medium's own, not that of an event.
    pub own_year: bool,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Summary {
    pub refs: usize,
    pub files: usize,
    pub inside: usize,
    pub outside: usize,
    pub ambiguous: usize,
    pub missing: usize,
    pub online: usize,
    pub no_file: usize,
    /// How many files were found on which way.
    pub found: BTreeMap<Found, usize>,
}

/// All media of a scan, one entry per file; unresolved texts stay one entry per text.
pub fn collect(scan: &Scan, r: &Resolver) -> (Vec<MediaItem>, Summary) {
    let mut by_key: HashMap<String, usize> = HashMap::new();
    let mut items: Vec<MediaItem> = Vec::new();
    let mut cache: HashMap<&str, Resolved> = HashMap::new();
    for m in &scan.media {
        let res = cache.entry(m.file.as_str()).or_insert_with(|| r.resolve(&m.file)).clone();
        let key = res
            .path
            .as_ref()
            .map(|p| p.to_string_lossy().into_owned())
            .unwrap_or_else(|| if m.file.trim().is_empty() { format!("#{}", m.line) } else { format!("?{}", m.file) });
        let i = *by_key.entry(key).or_insert_with(|| {
            let path = res.path.clone();
            let name = path
                .as_ref()
                .and_then(|p| p.file_name())
                .map(|n| n.to_string_lossy().into_owned())
                .or_else(|| (!m.file.trim().is_empty()).then(|| m.file.replace('\\', "/").rsplit('/').next().unwrap_or(&m.file).to_owned()))
                .or_else(|| m.title.clone())
                .unwrap_or_default();
            items.push(MediaItem {
                id: items.len(),
                originals: Vec::new(),
                status: res.status,
                found: res.found,
                ref_kind: res.kind,
                rel: path.as_ref().and_then(|p| p.strip_prefix(&r.project).ok()).map(|p| p.to_string_lossy().into_owned()),
                size: path.as_ref().and_then(|p| p.metadata().ok()).map(|m| m.len()),
                path: path.map(|p| p.to_string_lossy().into_owned()),
                kind: file_kind(&name, m.form.as_deref()),
                name,
                title: None,
                owners: Vec::new(),
                primary: false,
                refs: 0,
                candidates: res.candidates.iter().map(|c| c.to_string_lossy().into_owned()).collect(),
                anchors: Vec::new(),
                year: None,
                own_year: false,
            });
            items.len() - 1
        });
        let it = &mut items[i];
        if !it.originals.contains(&m.file) {
            it.originals.push(m.file.clone());
        }
        if it.title.is_none() {
            it.title = m.title.clone();
        }
        for o in &m.owners {
            if !it.owners.contains(o) {
                it.owners.push(o.clone());
            }
        }
        it.primary |= m.primary;
        it.refs += 1;
        for a in &m.anchors {
            if !it.anchors.contains(a) {
                it.anchors.push(a.clone());
            }
        }
        if let Some(y) = m.year {
            it.year = Some(if it.own_year { it.year.map_or(y, |o| o.min(y)) } else { y });
            it.own_year = true;
        }
    }
    for it in items.iter_mut().filter(|i| !i.own_year) {
        it.year = it.anchors.iter().filter_map(|a| a.year).min();
    }
    let mut sum = Summary { refs: scan.media.len(), files: items.len(), ..Default::default() };
    for it in &items {
        if let Some(f) = it.found {
            *sum.found.entry(f).or_default() += 1;
        }
        match it.status {
            Status::Inside => sum.inside += 1,
            Status::Outside => sum.outside += 1,
            Status::Ambiguous => sum.ambiguous += 1,
            Status::Missing => sum.missing += 1,
            Status::Online => sum.online += 1,
            Status::NoFile => sum.no_file += 1,
        }
    }
    (items, sum)
}

/// Move or copy files from outside into the project (D9).
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Deserialize, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Mode {
    Move,
    Copy,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Transfer {
    pub from: PathBuf,
    /// Relative to the project folder, e.g. `media/Taufe 1871.jpg`.
    pub to: String,
    pub originals: Vec<String>,
}

/// Where outside files would go: `media/<name>`; on a clash the old folder's name comes first, then a number.
pub fn plan(items: &[&MediaItem], project: &Path) -> Vec<Transfer> {
    let mut taken: std::collections::HashSet<String> = std::collections::HashSet::new();
    let mut out = Vec::new();
    for it in items {
        let Some(from) = it.path.as_ref().map(PathBuf::from) else { continue };
        let name = from.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
        let parent = from.parent().and_then(|p| p.file_name()).map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
        let free =
            |rel: &str, taken: &std::collections::HashSet<String>| !taken.contains(&rel.to_lowercase()) && !project.join(rel).exists();
        let mut rel = format!("media/{name}");
        if !free(&rel, &taken) {
            rel = format!("media/{parent} - {name}");
        }
        let mut n = 2;
        while !free(&rel, &taken) {
            let p = Path::new(&name);
            let stem = p.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
            let ext = p.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();
            rel = format!("media/{parent} - {stem} ({n}){ext}");
            n += 1;
        }
        taken.insert(rel.to_lowercase());
        out.push(Transfer { from, to: rel, originals: it.originals.clone() });
    }
    out
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Outcome {
    pub from: String,
    pub to: String,
    pub error: Option<String>,
    /// A move that put the file into the project but could not remove the original (no right to).
    pub original_kept: bool,
}

/// Copies to a path that must not exist yet. `create_new` makes "never overwrite" hold even if another
/// program writes the same name in that moment; half a copy (disk full) is taken away again.
fn copy_new(from: &Path, to: &Path) -> std::io::Result<()> {
    let mut src = std::fs::File::open(from)?;
    let mut dst = std::fs::OpenOptions::new().write(true).create_new(true).open(to)?;
    let copied = std::io::copy(&mut src, &mut dst).and_then(|_| dst.sync_all());
    if copied.is_err() {
        drop(dst);
        let _ = std::fs::remove_file(to);
    }
    copied
}

/// Carries out a plan. Never overwrites; a move across file systems copies and then removes.
pub fn execute(plan: &[Transfer], project: &Path, mode: Mode) -> Vec<Outcome> {
    plan.iter()
        .map(|t| {
            let to = project.join(&t.to);
            let exists =
                |e: std::io::Error| if e.kind() == std::io::ErrorKind::AlreadyExists { Error::Exists(t.to.clone()) } else { Error::Io(e) };
            // Ok(true): the file is in the project, the original could not be removed
            let result = (|| -> Result<bool> {
                if !stays_inside(&t.to) {
                    return Err(Error::Damaged("media target"));
                }
                if let Some(dir) = to.parent() {
                    std::fs::create_dir_all(dir)?;
                }
                // A hard link instead of `rename`, which would silently replace an existing file
                if mode == Mode::Move {
                    match std::fs::hard_link(&t.from, &to) {
                        Ok(()) => return Ok(std::fs::remove_file(&t.from).is_err()),
                        Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => return Err(exists(e)),
                        // Another file system, or one without links: copy below
                        Err(_) => {}
                    }
                }
                copy_new(&t.from, &to).map_err(exists)?;
                Ok(mode == Mode::Move && std::fs::remove_file(&t.from).is_err())
            })();
            Outcome {
                from: t.from.to_string_lossy().into_owned(),
                to: t.to.clone(),
                original_kept: matches!(result, Ok(true)),
                error: result.err().map(|e| e.to_string()),
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn forms_of_file_texts() {
        assert_eq!(classify("Medien\\a.jpg"), RefKind::Relative);
        assert_eq!(classify("a.jpg"), RefKind::NameOnly);
        assert_eq!(classify("/home/x/a.jpg"), RefKind::AbsoluteUnix);
        assert_eq!(classify("C:\\Ahnen\\a.jpg"), RefKind::AbsoluteWindows);
        assert_eq!(classify("file:///home/x/a%20b.jpg"), RefKind::FileUri);
        assert_eq!(classify("https://example.org/a.jpg"), RefKind::Url);
        assert_eq!(normalize("file:///home/x/a%20b.jpg", RefKind::FileUri), "/home/x/a b.jpg");
        assert_eq!(normalize("file:///C:/Ahnen/a%20b.jpg", RefKind::FileUri), "C:/Ahnen/a b.jpg");
        // A `%` before half a character must not stop the import (D6)
        assert_eq!(normalize("file:///x/50%aä.jpg", RefKind::FileUri), "/x/50%aä.jpg");
        assert_eq!(percent_decode("100%"), "100%");
    }

    #[test]
    fn resolution_inside_outside_case_and_name() {
        let root = tempfile::tempdir().unwrap();
        let project = root.path().join("Projekt");
        let outside = root.path().join("Woanders");
        fs::create_dir_all(project.join("Medien/Kirche")).unwrap();
        fs::create_dir_all(&outside).unwrap();
        fs::write(project.join("Medien/Kirche/Taufe 1871.jpg"), b"x").unwrap();
        fs::write(project.join("Medien/Kirche/Grab.PNG"), b"x").unwrap();
        fs::write(outside.join("Brief.pdf"), b"x").unwrap();
        let r = Resolver::new(&project, &project, BTreeMap::new());

        let a = r.resolve("Medien\\Kirche\\Taufe 1871.jpg");
        assert_eq!((a.status, a.found), (Status::Inside, Some(Found::AsWritten)));
        let b = r.resolve("medien\\kirche\\grab.png");
        // Windows does not tell upper from lower case: there the file is found as written
        let other_case = if cfg!(windows) { Found::AsWritten } else { Found::IgnoringCase };
        assert_eq!((b.status, b.found), (Status::Inside, Some(other_case)));
        let c = r.resolve("C:\\Alt\\Ahnen\\Taufe 1871.jpg");
        assert_eq!((c.status, c.found), (Status::Inside, Some(Found::ByName)));
        let d = r.resolve(&outside.join("Brief.pdf").to_string_lossy());
        assert_eq!(d.status, Status::Outside);
        assert_eq!(r.resolve("https://example.org/x.jpg").status, Status::Online);
        assert_eq!(r.resolve("Medien\\fehlt.jpg").status, Status::Missing);
    }

    #[test]
    fn found_by_the_end_of_the_path_in_the_folder_the_file_came_from() {
        let root = tempfile::tempdir().unwrap();
        let (project, came_from) = (root.path().join("Projekt"), root.path().join("Export"));
        fs::create_dir_all(&project).unwrap();
        fs::create_dir_all(came_from.join("Medien/Kirche")).unwrap();
        fs::create_dir_all(came_from.join("Medien/Familie")).unwrap();
        fs::write(came_from.join("Medien/Kirche/Taufe.jpg"), b"x").unwrap();
        fs::write(came_from.join("Medien/Familie/Taufe.jpg"), b"x").unwrap();
        fs::write(came_from.join("Medien/Familie/Hochzeit.jpg"), b"x").unwrap();
        let r = Resolver::new(&project, &came_from, BTreeMap::new());

        // Two files are called Taufe.jpg; the folder written before the name decides
        let a = r.resolve("C:\\Users\\x\\Ahnen\\Medien\\Kirche\\Taufe.jpg");
        assert_eq!((a.status, a.found), (Status::Outside, Some(Found::ByPartialPath)));
        assert!(a.path.unwrap().ends_with("Medien/Kirche/Taufe.jpg"));
        // Case and a wrong absolute Unix path do not matter
        let b = r.resolve("/mnt/alt/medien/FAMILIE/hochzeit.jpg");
        assert_eq!((b.status, b.found), (Status::Outside, Some(Found::ByPartialPath)));
        // Nothing but the name agrees: found by name
        assert_eq!(r.resolve("D:\\Scans\\Hochzeit.jpg").found, Some(Found::ByName));
        // No folder says which one: both are offered
        let c = r.resolve("C:\\Bilder\\Taufe.jpg");
        assert_eq!((c.status, c.candidates.len()), (Status::Ambiguous, 2));
    }

    #[test]
    fn wine_paths_and_replacements() {
        let root = tempfile::tempdir().unwrap();
        let (project, archive) = (root.path().join("Projekt"), root.path().join("Archiv"));
        fs::create_dir_all(&project).unwrap();
        fs::create_dir_all(archive.join("Bilder")).unwrap();
        fs::write(archive.join("Bilder/Hof 1912.jpg"), b"x").unwrap();
        let unix = archive.join("Bilder/Hof 1912.jpg").to_string_lossy().into_owned();

        // RootsMagic under Wine writes Z: before the real path
        let plain = Resolver::new(&project, &project, BTreeMap::new());
        // (there is no Wine on Windows, and no path that begins with a slash)
        if !cfg!(windows) {
            let wine = format!("Z:{}", unix.replace('/', "\\"));
            let a = plain.resolve(&wine);
            assert_eq!((a.status, a.found), (Status::Outside, Some(Found::WinePath)));
        }
        assert_eq!(plain.resolve("C:\\Ahnen\\Bilder\\Hof 1912.jpg").status, Status::Missing);

        let replace = Root { id: 1, kind: RootKind::Replace, from: Some("c:\\ahnen\\".into()), to: archive.clone() };
        let r = Resolver::new(&project, &project, BTreeMap::new()).with_roots(vec![replace]);
        let b = r.resolve("C:\\Ahnen\\Bilder\\Hof 1912.jpg");
        assert_eq!((b.status, b.found), (Status::Outside, Some(Found::Replaced)));
        // Only whole folder names: C:\Ahnen is not C:\Ahnenforschung
        assert_eq!(r.resolve("C:\\Ahnenforschung\\Bilder\\Hof 1912.jpg").status, Status::Missing);

        // A media folder is searched like the folder of the GEDCOM file
        let folder = Root { id: 2, kind: RootKind::Folder, from: None, to: archive.clone() };
        let r = Resolver::new(&project, &project, BTreeMap::new()).with_roots(vec![folder]);
        let c = r.resolve("D:\\Sonst\\Bilder\\Hof 1912.jpg");
        assert_eq!((c.status, c.found), (Status::Outside, Some(Found::ByPartialPath)));
    }

    #[test]
    fn transfer_never_overwrites_and_redirect_finds_it() {
        let root = tempfile::tempdir().unwrap();
        let project = root.path().join("P");
        fs::create_dir_all(project.join("media")).unwrap();
        fs::write(project.join("media/Brief.pdf"), b"alt").unwrap();
        let ext = root.path().join("Archiv");
        fs::create_dir_all(&ext).unwrap();
        fs::write(ext.join("Brief.pdf"), b"neu").unwrap();
        let file = ext.join("Brief.pdf").to_string_lossy().into_owned();

        let r = Resolver::new(&project, &project, BTreeMap::new());
        let scan = crate::gedcom::scan(format!("0 HEAD\n0 @I1@ INDI\n1 OBJE\n2 FILE {file}\n0 TRLR\n").as_bytes());
        let (items, sum) = collect(&scan, &r);
        assert_eq!(sum.outside, 1);
        let p = plan(&[&items[0]], &project);
        assert_eq!(p[0].to, "media/Archiv - Brief.pdf");
        let out = execute(&p, &project, Mode::Move);
        assert!(out[0].error.is_none());
        assert!(!ext.join("Brief.pdf").exists());
        assert_eq!(fs::read(project.join("media/Brief.pdf")).unwrap(), b"alt");

        let r = Resolver::new(&project, &project, BTreeMap::from([(file.clone(), p[0].to.clone())]));
        let res = r.resolve(&file);
        assert_eq!((res.status, res.found), (Status::Inside, Some(Found::Redirected)));

        // A target that appeared after planning is kept, for move and for copy
        fs::write(ext.join("Neu.pdf"), b"neu").unwrap();
        fs::write(project.join("media/Neu.pdf"), b"alt").unwrap();
        let clash = [Transfer { from: ext.join("Neu.pdf"), to: "media/Neu.pdf".into(), originals: vec![] }];
        for mode in [Mode::Move, Mode::Copy] {
            assert!(execute(&clash, &project, mode)[0].error.is_some());
            assert_eq!(fs::read(project.join("media/Neu.pdf")).unwrap(), b"alt");
            assert!(ext.join("Neu.pdf").exists());
        }
    }

    #[test]
    fn redirects_cannot_leave_the_project() {
        let root = tempfile::tempdir().unwrap();
        let project = root.path().join("P");
        fs::create_dir_all(&project).unwrap();
        fs::write(root.path().join("geheim.txt"), b"x").unwrap();
        let r = Resolver::new(&project, &project, BTreeMap::from([("a.txt".to_owned(), "../geheim.txt".to_owned())]));
        assert_eq!(r.resolve("a.txt").status, Status::Missing);
        assert!(stays_inside("media/a b.jpg") && !stays_inside("/etc/passwd") && !stays_inside("media/../../x") && !stays_inside(""));
    }
}
