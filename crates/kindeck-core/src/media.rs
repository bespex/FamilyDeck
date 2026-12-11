//! Media a GEDCOM file points to (docs/gedcom.md, section 6): what a `FILE` text means, where the file
//! lies, whether it is inside the project folder, and moving or copying outside files into it (D9).
//! KinDeck never changes the GEDCOM file; redirections live in `.kindeck/media.json`.

use crate::gedcom::Scan;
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
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Found {
    AsWritten,
    IgnoringCase,
    ByName,
    Redirected,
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
    /// Lower-case file name → files in the project folder; built on first need.
    index: OnceLock<HashMap<String, Vec<PathBuf>>>,
}

impl Resolver {
    pub fn new(project: &Path, base: &Path, redirects: BTreeMap<String, String>) -> Self {
        let canon = |p: &Path| p.canonicalize().unwrap_or_else(|_| p.to_path_buf());
        Self { project: canon(project), base: canon(base), redirects, index: OnceLock::new() }
    }

    pub fn resolve(&self, file: &str) -> Resolved {
        let kind = classify(file);
        let done = |status, path: Option<PathBuf>, found| Resolved { status, kind, path, found, candidates: Vec::new() };
        if let Some(to) = self.redirects.get(file) {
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
        let mut tries: Vec<PathBuf> = Vec::new();
        match kind {
            RefKind::AbsoluteUnix | RefKind::FileUri => tries.push(rel.to_path_buf()),
            // A Windows path only exists as written on Windows; elsewhere the name search below helps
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
                return done(self.status_of(t), Some(clean(t)), Some(Found::AsWritten));
            }
        }
        for t in &tries {
            if let Some(p) = find_ignoring_case(t) {
                return done(self.status_of(&p), Some(p), Some(Found::IgnoringCase));
            }
        }
        let name = text.rsplit('/').next().unwrap_or(&text).to_lowercase();
        let hits = self.index().get(&name).cloned().unwrap_or_default();
        match hits.len() {
            0 => done(Status::Missing, None, None),
            1 => done(Status::Inside, hits.into_iter().next(), Some(Found::ByName)),
            _ => Resolved { status: Status::Ambiguous, kind, path: None, found: None, candidates: hits },
        }
    }

    fn status_of(&self, p: &Path) -> Status {
        if clean(p).starts_with(&self.project) { Status::Inside } else { Status::Outside }
    }

    fn index(&self) -> &HashMap<String, Vec<PathBuf>> {
        self.index.get_or_init(|| {
            let mut map: HashMap<String, Vec<PathBuf>> = HashMap::new();
            let walk = walkdir::WalkDir::new(&self.project).max_depth(12).into_iter();
            for e in walk.filter_entry(|e| e.file_name() != crate::project::DIR).flatten() {
                if e.file_type().is_file() {
                    let name = e.file_name().to_string_lossy().nfc().collect::<String>().to_lowercase();
                    map.entry(name).or_default().push(e.into_path());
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
        if !s.starts_with('/') {
            s.insert(0, '/');
        }
    }
    s.replace('\\', "/").nfc().collect()
}

fn percent_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%'
            && i + 2 < b.len()
            && let Ok(v) = u8::from_str_radix(&s[i + 1..i + 3], 16)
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
    }
    let mut sum = Summary { refs: scan.media.len(), files: items.len(), ..Default::default() };
    for it in &items {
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
}

/// Carries out a plan. Never overwrites; a move across file systems copies and then removes.
pub fn execute(plan: &[Transfer], project: &Path, mode: Mode) -> Vec<Outcome> {
    plan.iter()
        .map(|t| {
            let to = project.join(&t.to);
            let result = (|| -> Result<()> {
                if to.exists() {
                    return Err(Error::Exists(t.to.clone()));
                }
                if let Some(dir) = to.parent() {
                    std::fs::create_dir_all(dir)?;
                }
                match mode {
                    Mode::Copy => {
                        std::fs::copy(&t.from, &to)?;
                    }
                    Mode::Move => {
                        if std::fs::rename(&t.from, &to).is_err() {
                            std::fs::copy(&t.from, &to)?;
                            std::fs::remove_file(&t.from)?;
                        }
                    }
                }
                Ok(())
            })();
            Outcome { from: t.from.to_string_lossy().into_owned(), to: t.to.clone(), error: result.err().map(|e| e.to_string()) }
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
        assert_eq!((b.status, b.found), (Status::Inside, Some(Found::IgnoringCase)));
        let c = r.resolve("C:\\Alt\\Ahnen\\Taufe 1871.jpg");
        assert_eq!((c.status, c.found), (Status::Inside, Some(Found::ByName)));
        let d = r.resolve(&outside.join("Brief.pdf").to_string_lossy());
        assert_eq!(d.status, Status::Outside);
        assert_eq!(r.resolve("https://example.org/x.jpg").status, Status::Online);
        assert_eq!(r.resolve("Medien\\fehlt.jpg").status, Status::Missing);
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
    }
}
