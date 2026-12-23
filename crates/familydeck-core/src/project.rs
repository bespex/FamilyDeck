//! Project folders (D9, docs/architektur.md section 2): a plain folder with the GEDCOM file, its media
//! and `.familydeck/` for everything FamilyDeck adds. The GEDCOM file is only ever read.

use crate::gedcom::{self, Scan};
use crate::media::{self, Resolver};
use crate::{Error, Result};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

/// FamilyDeck's own folder inside a project.
pub const DIR: &str = ".familydeck";
/// Raised when the layout of `.familydeck/` changes in a way older versions cannot read.
pub const FORMAT: u32 = 1;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Meta {
    pub id: String,
    pub name: String,
    pub format: u32,
    /// The GEDCOM file, relative to the project folder.
    pub gedcom: String,
    /// The folder the GEDCOM file came from, if it was copied in from elsewhere (way 2); relative media
    /// paths mean that folder. `None`: the project folder itself, wherever it is moved or copied to.
    #[serde(default)]
    pub import_dir: Option<PathBuf>,
    /// SHA-256 of the GEDCOM file at the last import; a change means a new version is there.
    pub checksum: String,
    /// Seconds since 1970.
    pub created: u64,
}

#[derive(Clone)]
pub struct Project {
    pub dir: PathBuf,
    pub meta: Meta,
    /// Original `FILE` text → path in the project (media.json).
    pub redirects: BTreeMap<String, String>,
    /// Media folders and path replacements from the project's database; whoever opens the project
    /// for work reads them in (`query::media_roots`).
    pub roots: Vec<media::Root>,
}

/// What a path the user picked is, so the interface can offer the right next step.
#[derive(Debug, Clone, Serialize)]
#[serde(tag = "type", rename_all = "kebab-case")]
pub enum Inspection {
    /// A folder that is a FamilyDeck project already.
    Project {
        dir: PathBuf,
        name: String,
    },
    /// A folder with GEDCOM files (names relative to it).
    Folder {
        dir: PathBuf,
        gedcoms: Vec<String>,
    },
    /// A single GEDCOM file. `media_beside` counts how many of its media lie in its folder.
    File {
        file: PathBuf,
        dir: PathBuf,
        media: usize,
        media_beside: usize,
        folder_is_project: bool,
    },
    Nothing {
        path: PathBuf,
    },
}

fn now() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

fn is_gedcom(p: &Path) -> bool {
    p.extension().is_some_and(|e| e.eq_ignore_ascii_case("ged"))
}

/// Looks inside: the ending `.ged` alone does not make a GEDCOM file. Checked before a project is
/// made of it, so no folder gets FamilyDeck's files for a letter someone renamed.
fn readable(file: &Path) -> Result<()> {
    let bytes = std::fs::read(file)?;
    if gedcom::read(&bytes).is_gedcom() {
        Ok(())
    } else if is_web_page(&bytes) {
        Err(Error::WebPage)
    } else {
        Err(Error::NotGedcom)
    }
}

/// A download saved as `.ged` that is the page around the file (a code host's view, a check against
/// robots): it says so, since the way out is to download the file itself.
pub fn is_web_page(bytes: &[u8]) -> bool {
    let head = &bytes[..bytes.len().min(1024)];
    let text = String::from_utf8_lossy(head).to_ascii_lowercase();
    let text = text.trim_start_matches('\u{feff}').trim_start();
    text.starts_with("<!doctype html") || text.starts_with("<html") || (text.starts_with('<') && text.contains("<html"))
}

pub fn checksum(file: &Path) -> Result<String> {
    Ok(digest(&std::fs::read(file)?))
}

/// SHA-256 as hex.
pub fn digest(bytes: &[u8]) -> String {
    Sha256::digest(bytes).iter().map(|b| format!("{b:02x}")).collect()
}

/// GEDCOM files directly in a folder, sorted.
pub fn gedcoms_in(dir: &Path) -> Vec<String> {
    let mut out: Vec<String> = std::fs::read_dir(dir)
        .map(|rd| {
            rd.flatten()
                .filter(|e| e.path().is_file() && is_gedcom(&e.path()))
                .map(|e| e.file_name().to_string_lossy().into_owned())
                .collect()
        })
        .unwrap_or_default();
    out.sort();
    out
}

fn is_empty_dir(dir: &Path) -> bool {
    std::fs::read_dir(dir).is_ok_and(|mut d| d.next().is_none())
}

/// A folder for a file that is brought in: `<root>/<file name without ending>`, with a number if that
/// is taken. Only a proposal; the user may choose any other new or empty folder.
pub fn suggest_dir(file: &Path, root: &Path) -> PathBuf {
    let stem = file.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_else(|| "FamilyDeck".into());
    let mut dir = root.join(&stem);
    let mut n = 2;
    while dir.exists() && !is_empty_dir(&dir) {
        dir = root.join(format!("{stem} {n}"));
        n += 1;
    }
    dir
}

/// The folder's name while the app was called KinDeck: projects made then are taken over once.
const FORMER_DIR: &str = ".kindeck";

pub fn is_project(dir: &Path) -> bool {
    carry_over(dir);
    dir.join(DIR).join("project.json").is_file()
}

/// Renames the folder of a project made under the app's former name, unless one of the new name
/// exists. Every way into a project asks `is_project` first, so this is the one place for it.
fn carry_over(dir: &Path) {
    let (old, new) = (dir.join(FORMER_DIR), dir.join(DIR));
    if old.join("project.json").is_file() && !new.exists() {
        let _ = std::fs::rename(old, new);
    }
}

pub fn inspect(path: &Path) -> Inspection {
    if path.is_dir() {
        if is_project(path)
            && let Ok(p) = Project::open(path)
        {
            return Inspection::Project { dir: p.dir, name: p.meta.name };
        }
        let gedcoms = gedcoms_in(path);
        return if gedcoms.is_empty() {
            Inspection::Nothing { path: path.into() }
        } else {
            Inspection::Folder { dir: path.into(), gedcoms }
        };
    }
    if path.is_file() && is_gedcom(path) {
        let dir = path.parent().unwrap_or(Path::new("/")).to_path_buf();
        let (media, media_beside) = std::fs::read(path)
            .map(|b| {
                let scan = gedcom::scan(&b);
                let r = Resolver::new(&dir, &dir, BTreeMap::new());
                let (_, s) = media::collect(&scan, &r);
                (s.files, s.inside)
            })
            .unwrap_or((0, 0));
        return Inspection::File { folder_is_project: is_project(&dir), file: path.into(), dir, media, media_beside };
    }
    Inspection::Nothing { path: path.into() }
}

impl Project {
    pub fn open(dir: &Path) -> Result<Self> {
        let k = dir.join(DIR);
        let mut meta: Meta = serde_json::from_slice(&std::fs::read(k.join("project.json")).map_err(|_| Error::NoProject)?)?;
        if meta.format > FORMAT {
            return Err(Error::Newer);
        }
        if !media::stays_inside(&meta.gedcom) {
            return Err(Error::Damaged("project.json"));
        }
        // Projects of the first days wrote their own folder here; it must follow the folder when moved
        if meta.import_dir.as_deref().is_some_and(|d| dir.canonicalize().is_ok_and(|c| c == d)) {
            meta.import_dir = None;
        }
        // A media.json that cannot be read is an error, not "no redirections": the next save would wipe it
        let redirects = match std::fs::read(k.join("media.json")) {
            Ok(b) => serde_json::from_slice(&b).map_err(|_| Error::Damaged("media.json"))?,
            Err(_) => BTreeMap::new(),
        };
        Ok(Self { dir: dir.to_path_buf(), meta, redirects, roots: Vec::new() })
    }

    /// Way 1: the folder with the GEDCOM file becomes the project. Only `.familydeck/` is added.
    pub fn init(dir: &Path, gedcom: &str) -> Result<Self> {
        if is_project(dir) {
            return Self::open(dir);
        }
        let file = dir.join(gedcom);
        if !file.is_file() {
            return Err(Error::NoGedcom);
        }
        readable(&file)?;
        let name = Path::new(gedcom).file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_else(|| gedcom.to_owned());
        let meta = Meta {
            id: uuid::Uuid::new_v4().to_string(),
            name,
            format: FORMAT,
            gedcom: gedcom.to_owned(),
            import_dir: None,
            checksum: checksum(&file)?,
            created: now(),
        };
        let p = Self { dir: dir.to_path_buf(), meta, redirects: BTreeMap::new(), roots: Vec::new() };
        p.save()?;
        Ok(p)
    }

    /// Way 2: a copy of the file in a folder of its own, which the user chose (`suggest_dir` proposes
    /// one). The folder must be new or empty: nothing that is there is ever overwritten. Media stay
    /// where they are until the user moves them in; relative paths still mean the file's old folder.
    pub fn create_from_file(file: &Path, dir: &Path) -> Result<Self> {
        if !file.is_file() || !is_gedcom(file) {
            return Err(Error::NotGedcom);
        }
        readable(file)?;
        if !dir.is_absolute() {
            return Err(Error::NotAbsolute(dir.to_string_lossy().into_owned()));
        }
        let existed = dir.exists();
        if existed && !is_empty_dir(dir) {
            return Err(Error::NotEmpty(dir.to_string_lossy().into_owned()));
        }
        std::fs::create_dir_all(dir)?;
        let name = file.file_name().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
        let made = std::fs::copy(file, dir.join(&name)).map_err(Error::from).and_then(|_| Self::init(dir, &name)).and_then(|mut p| {
            p.meta.import_dir = file.parent().and_then(|d| d.canonicalize().ok());
            p.save()?;
            Ok(p)
        });
        if made.is_err() {
            // Leave nothing half-made behind; a folder that was there before stays, empty as it was
            let _ = std::fs::remove_dir_all(dir.join(DIR));
            let _ = std::fs::remove_file(dir.join(&name));
            if !existed {
                let _ = std::fs::remove_dir(dir);
            }
        }
        made
    }

    pub fn save(&self) -> Result<()> {
        let k = self.dir.join(DIR);
        std::fs::create_dir_all(&k)?;
        write_atomic(&k.join("project.json"), &serde_json::to_vec_pretty(&self.meta)?)?;
        if !self.redirects.is_empty() {
            write_atomic(&k.join("media.json"), &serde_json::to_vec_pretty(&self.redirects)?)?;
        }
        Ok(())
    }

    pub fn gedcom_path(&self) -> PathBuf {
        self.dir.join(&self.meta.gedcom)
    }

    /// Reads the GEDCOM file. Deviations never fail (D6); only a file that is no GEDCOM at all does.
    pub fn scan(&self) -> Result<Scan> {
        let bytes = std::fs::read(self.gedcom_path())?;
        let scan = gedcom::scan(&bytes);
        if scan.is_gedcom {
            Ok(scan)
        } else if is_web_page(&bytes) {
            Err(Error::WebPage)
        } else {
            Err(Error::NotGedcom)
        }
    }

    pub fn resolver(&self) -> Resolver {
        let base = self.meta.import_dir.as_deref().filter(|d| d.is_dir()).unwrap_or(&self.dir);
        Resolver::new(&self.dir, base, self.redirects.clone()).with_roots(self.roots.clone())
    }

    /// The GEDCOM file differs from the last import (e.g. the genealogy program exported anew).
    pub fn changed(&self) -> bool {
        checksum(&self.gedcom_path()).map(|c| c != self.meta.checksum).unwrap_or(false)
    }

    /// Moves or copies outside media in and remembers where their `FILE` texts lead now.
    pub fn take_in(&mut self, ids: &[usize], mode: media::Mode) -> Result<Vec<media::Outcome>> {
        let scan = self.scan()?;
        let (items, _) = media::collect(&scan, &self.resolver());
        let chosen: Vec<&media::MediaItem> = items.iter().filter(|i| ids.contains(&i.id) && i.status == media::Status::Outside).collect();
        let plan = media::plan(&chosen, &self.dir);
        let out = media::execute(&plan, &self.dir, mode);
        for (t, o) in plan.iter().zip(&out) {
            if o.error.is_none() {
                for orig in &t.originals {
                    self.redirects.insert(orig.clone(), t.to.clone());
                }
            }
        }
        self.save()?;
        Ok(out)
    }
}

/// Written beside and moved into place: a crash never leaves half a file.
fn write_atomic(path: &Path, bytes: &[u8]) -> Result<()> {
    let part = path.with_extension("part");
    std::fs::write(&part, bytes)?;
    std::fs::rename(&part, path)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_project_of_the_former_name_is_taken_over() {
        let d = tempfile::tempdir().unwrap();
        std::fs::create_dir_all(d.path().join(FORMER_DIR)).unwrap();
        std::fs::write(d.path().join(FORMER_DIR).join("project.json"), "{}").unwrap();
        assert!(is_project(d.path()));
        assert!(!d.path().join(FORMER_DIR).exists());
    }
    use std::fs;

    const GED: &str = "0 HEAD\n1 SOUR Test\n0 @I1@ INDI\n1 NAME Anna /Beispiel/\n1 OBJE\n2 FILE Medien\\Anna.jpg\n0 TRLR\n";

    #[test]
    fn folder_becomes_project_and_gedcom_stays_untouched() {
        let d = tempfile::tempdir().unwrap();
        fs::create_dir(d.path().join("Medien")).unwrap();
        fs::write(d.path().join("Medien/Anna.jpg"), b"x").unwrap();
        fs::write(d.path().join("Familie.ged"), GED).unwrap();
        assert!(matches!(inspect(d.path()), Inspection::Folder { .. }));

        let p = Project::init(d.path(), "Familie.ged").unwrap();
        assert_eq!(p.meta.name, "Familie");
        assert!(matches!(inspect(d.path()), Inspection::Project { .. }));
        assert_eq!(fs::read_to_string(d.path().join("Familie.ged")).unwrap(), GED);
        assert!(!p.changed());
        let (_, s) = media::collect(&p.scan().unwrap(), &p.resolver());
        assert_eq!(s.inside, 1);

        let again = Project::open(d.path()).unwrap();
        assert_eq!(again.meta.id, p.meta.id);

        // A copy of the folder is a project of its own: its media are its own, not the original's
        let copy = tempfile::tempdir().unwrap();
        for f in ["Familie.ged", "Medien/Anna.jpg", ".familydeck/project.json"] {
            fs::create_dir_all(copy.path().join(f).parent().unwrap()).unwrap();
            fs::copy(d.path().join(f), copy.path().join(f)).unwrap();
        }
        let c = Project::open(copy.path()).unwrap();
        let (items, s) = media::collect(&c.scan().unwrap(), &c.resolver());
        assert_eq!(s.inside, 1);
        assert!(Path::new(items[0].path.as_ref().unwrap()).starts_with(copy.path().canonicalize().unwrap()));

        fs::write(d.path().join("Familie.ged"), format!("{GED}\n")).unwrap();
        assert!(again.changed());
    }

    #[test]
    fn file_import_creates_folder_media_stay_outside_until_taken_in() {
        let d = tempfile::tempdir().unwrap();
        let src = d.path().join("Export");
        fs::create_dir_all(src.join("Medien")).unwrap();
        fs::write(src.join("Medien/Anna.jpg"), b"x").unwrap();
        fs::write(src.join("Familie.ged"), GED).unwrap();
        match inspect(&src.join("Familie.ged")) {
            Inspection::File { media, media_beside, .. } => assert_eq!((media, media_beside), (1, 1)),
            other => panic!("{other:?}"),
        }

        let root = d.path().join("FamilyDeck");
        let dir = suggest_dir(&src.join("Familie.ged"), &root);
        assert_eq!(dir, root.join("Familie"));
        let mut p = Project::create_from_file(&src.join("Familie.ged"), &dir).unwrap();
        assert_eq!(p.dir, dir);
        // Taken now: the next proposal gets a number, and the folder itself is refused, untouched
        assert_eq!(suggest_dir(&src.join("Familie.ged"), &root), root.join("Familie 2"));
        assert!(matches!(Project::create_from_file(&src.join("Familie.ged"), &dir), Err(Error::NotEmpty(_))));
        assert!(matches!(Project::create_from_file(&src.join("Familie.ged"), Path::new("Familie")), Err(Error::NotAbsolute(_))));
        // An empty folder the user made beforehand is fine
        let empty = d.path().join("Leer");
        fs::create_dir(&empty).unwrap();
        assert!(Project::create_from_file(&src.join("Familie.ged"), &empty).is_ok());
        let (items, s) = media::collect(&p.scan().unwrap(), &p.resolver());
        assert_eq!(s.outside, 1);

        let out = p.take_in(&[items[0].id], media::Mode::Copy).unwrap();
        assert!(out[0].error.is_none());
        assert!(src.join("Medien/Anna.jpg").exists(), "copy keeps the original");
        let p = Project::open(&p.dir).unwrap();
        let (_, s) = media::collect(&p.scan().unwrap(), &p.resolver());
        assert_eq!((s.inside, s.outside), (1, 0));
        assert_eq!(fs::read_to_string(p.gedcom_path()).unwrap(), GED);
    }

    #[test]
    fn a_file_that_is_no_gedcom_never_becomes_a_project() {
        let d = tempfile::tempdir().unwrap();
        fs::write(d.path().join("Brief.ged"), "Liebe Tante,\nanbei die Liste.\n").unwrap();
        assert!(matches!(Project::init(d.path(), "Brief.ged"), Err(Error::NotGedcom)));
        // A saved web page instead of the file says what it is
        fs::write(d.path().join("Seite.ged"), "<!DOCTYPE html><html><head><title>x.ged</title></head><body>0 HEAD</body></html>").unwrap();
        assert!(matches!(Project::init(d.path(), "Seite.ged"), Err(Error::WebPage)));
        assert!(!is_project(d.path()), "nothing was written into the folder");
        let target = d.path().join("neu");
        assert!(matches!(Project::create_from_file(&d.path().join("Brief.ged"), &target), Err(Error::NotGedcom)));
        assert!(!target.exists());
        // A file with deviations is still welcome (D6)
        fs::write(d.path().join("Schief.ged"), "0 @I1@ INDI\nkaputt\n3 NAME A /B/\n").unwrap();
        let p = Project::init(d.path(), "Schief.ged").unwrap();
        assert_eq!(p.scan().unwrap().problem_count, 4);
    }

    #[test]
    fn damaged_or_newer_project_files_are_refused() {
        let d = tempfile::tempdir().unwrap();
        fs::write(d.path().join("Familie.ged"), GED).unwrap();
        let mut p = Project::init(d.path(), "Familie.ged").unwrap();
        let k = d.path().join(DIR);

        fs::write(k.join("media.json"), b"{ half").unwrap();
        assert!(matches!(Project::open(d.path()), Err(Error::Damaged("media.json"))));
        fs::remove_file(k.join("media.json")).unwrap();

        p.meta.gedcom = "../Familie.ged".into();
        p.save().unwrap();
        assert!(matches!(Project::open(d.path()), Err(Error::Damaged("project.json"))));

        p.meta.gedcom = "Familie.ged".into();
        p.meta.format = FORMAT + 1;
        p.save().unwrap();
        assert!(matches!(Project::open(d.path()), Err(Error::Newer)));
    }
}
