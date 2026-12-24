//! The Mini-GOV (docs/orte.md, section 9): the export of the Geschichtliches Ortsverzeichnis of the
//! Verein für Computergenealogie, CC BY-ND 4.0. Its licence allows passing it on unchanged only, so
//! FamilyDeck ships nothing of it: the user downloads it and chooses the file once; FamilyDeck keeps the file
//! as it is in its data folder and builds, for itself on this computer, an index of the places with
//! coordinates in the format of the shipped gazetteer. GOV knows hamlets, places gone, the German
//! names of places now in Poland or Russia, and places in the US.

use super::Directory;
use super::gazetteer::Gazetteer;
use crate::{Error, Result};
use flate2::Compression;
use flate2::read::GzDecoder;
use flate2::write::GzEncoder;
use std::collections::HashMap;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, OnceLock};

/// The columns of a Mini-GOV file, as its schema names them.
const HEADER: &str = "id\ttype\ttype_id\tname\tname_de\tadm0\tadm1\tadm2\tadm3\tadm4\tzipcode\tlatitude\tlongitude";
const INDEX: &str = "index.tsv.gz";
const INFO: &str = "info.json";
/// Ids of GOV places in the gazetteer format: above every GeoNames id, so options stay apart.
pub(super) const FIRST_ID: u32 = 2_000_000_000;

/// What is installed.
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Info {
    /// The file as the user chose it, kept unchanged beside the index
    pub file: String,
    pub entries: usize,
    /// Places with coordinates in the index
    pub places: usize,
}

/// Types of GOV objects that are places, by the feature code of the gazetteer they compare to: a town,
/// a place, a part of one, a place gone. Churches, cemeteries, offices are no places of a life.
fn code(kind: &str) -> Option<&'static str> {
    Some(match kind {
        "Stadt" | "Großstadt" | "Kreisstadt" | "Hauptstadt" | "city" => "PPLA",
        "Ort" | "Dorf" | "Gemeinde" | "commune" | "Pfarrdorf" | "Kirchdorf" | "Marktflecken" | "Flecken" | "Markt" | "Landgemeinde"
        | "Ortschaft" | "Kirchspiel" | "Pfarrei" | "Bauerschaft" | "Dorfschaft" | "town" | "village" | "Stadtgemeinde"
        | "Marktgemeinde" => "PPL",
        "Ortsteil" | "Hof" | "Wohnplatz" | "Weiler" | "Einöde" | "Höfe" | "Rotte" | "Stadtteil" | "Gut" | "Vorwerk" | "Siedlung"
        | "Kolonie" | "Gutsbezirk" | "Häusergruppe" | "Mühle" | "Forsthaus" | "Gehöft" | "Streusiedlung" | "Ansiedlung" | "Kotten" => {
            "PPLX"
        }
        "Wüstung" => "PPLH",
        _ => return None,
    })
}

/// The country, from the vehicle mark GOV gives, as its Wikidata item.
fn country(mark: &str) -> &'static str {
    match mark {
        "D" => "Q183",
        "PL" => "Q36",
        "CZ" => "Q213",
        "A" => "Q40",
        "NL" => "Q55",
        "DK" => "Q35",
        "USA" => "Q30",
        "F" => "Q142",
        "B" => "Q31",
        "L" => "Q32",
        "CH" => "Q39",
        "RUS" => "Q159",
        "LT" => "Q37",
        "LV" => "Q211",
        "EST" => "Q191",
        "SK" => "Q214",
        "H" => "Q28",
        "S" => "Q34",
        "N" => "Q20",
        "I" => "Q38",
        "SLO" => "Q215",
        "HR" => "Q224",
        "RO" => "Q218",
        "UA" => "Q212",
        "BY" => "Q184",
        "GB" => "Q145",
        "E" | "ES" => "Q29",
        _ => "",
    }
}

/// Reads the file the user chose (the zip as downloaded, or the text in it), keeps it unchanged in
/// `dir` and builds the index. Replaces what was installed before.
pub fn install(src: &Path, dir: &Path) -> Result<Info> {
    let bytes = std::fs::read(src)?;
    let text = text_of(&bytes)?;
    if !text.starts_with(HEADER) {
        return Err(Error::NotMiniGov("unknown columns"));
    }
    let (index, entries, places) = build(&text);
    std::fs::create_dir_all(dir)?;
    for old in std::fs::read_dir(dir)?.flatten() {
        let _ = std::fs::remove_file(old.path());
    }
    let name = src.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| "mini-gov".into());
    std::fs::copy(src, dir.join(&name))?;
    let mut gz = GzEncoder::new(Vec::new(), Compression::default());
    gz.write_all(index.as_bytes())?;
    std::fs::write(dir.join(INDEX), gz.finish()?)?;
    let info = Info { file: name, entries, places };
    std::fs::write(dir.join(INFO), serde_json::to_vec(&info)?)?;
    forget();
    Ok(info)
}

/// What is installed in `dir`, if anything.
pub fn info(dir: &Path) -> Option<Info> {
    serde_json::from_slice(&std::fs::read(dir.join(INFO)).ok()?).ok()
}

/// Removes the file and its index.
pub fn remove(dir: &Path) -> Result<()> {
    if dir.exists() {
        std::fs::remove_dir_all(dir)?;
    }
    forget();
    Ok(())
}

/// The text of a Mini-GOV: the zip as downloaded holds one text file.
fn text_of(bytes: &[u8]) -> Result<String> {
    if !bytes.starts_with(b"PK") {
        return String::from_utf8(bytes.to_vec()).map_err(|_| Error::NotMiniGov("not UTF-8"));
    }
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(bytes)).map_err(|_| Error::NotMiniGov("not a zip file"))?;
    for i in 0..zip.len() {
        let mut f = zip.by_index(i).map_err(|_| Error::NotMiniGov("damaged zip file"))?;
        if f.name().is_ok_and(|n| n.ends_with(".txt")) {
            let mut text = String::new();
            f.read_to_string(&mut text).map_err(|_| Error::NotMiniGov("not UTF-8"))?;
            return Ok(text);
        }
    }
    Err(Error::NotMiniGov("no text file in the zip"))
}

/// The index in the gazetteer's format: places with coordinates, the units they lie in by name, their
/// name of today and their last German name.
fn build(text: &str) -> (String, usize, usize) {
    let rows: Vec<Vec<&str>> = text.lines().skip(1).map(|l| l.split('\t').collect()).filter(|c: &Vec<&str>| c.len() >= 13).collect();
    let name: HashMap<&str, &str> = rows.iter().map(|c| (c[0], c[3])).collect();
    let mut out = String::from("# Index of a Mini-GOV (GOV, CC BY-ND 4.0), built by FamilyDeck for this computer only.\n");
    let mut places = 0;
    for (n, c) in rows.iter().enumerate() {
        let (Some(code), Ok(lat), Ok(lon)) = (code(c[1]), c[11].parse::<f64>(), c[12].parse::<f64>()) else { continue };
        // Land, district of today (adm1, adm3); the Regierungsbezirk is no level of its own here
        let units: Vec<&str> = [c[6], c[8]].iter().filter(|u| !u.is_empty() && **u != c[0]).filter_map(|u| name.get(u).copied()).collect();
        let names: Vec<&str> = [c[3], c[4]].into_iter().filter(|x| !x.is_empty()).collect();
        if names.is_empty() {
            continue;
        }
        let id = FIRST_ID + n as u32;
        out.push_str(&format!("{id}\t{lat:.4}\t{lon:.4}\t{code}\t{}\t{}\t{}\n", country(c[5]), units.join(","), names.join("|")));
        places += 1;
    }
    (out, rows.len(), places)
}

/// A place of the Mini-GOV as the file itself has it: more than the index keeps (the GOV id for a
/// link, the type, the zip code).
pub struct Row {
    pub id: String,
    pub kind: String,
    pub names: Vec<String>,
    pub lat: f64,
    pub lon: f64,
    pub units: Vec<String>,
    pub zip: Option<String>,
}

/// The row behind an id of the index, read from the file the user installed (a second or two: the
/// whole file is unpacked for it, which a sheet opened now and then can wait for).
pub fn row(index_id: u32) -> Option<Row> {
    let dir = dir()?;
    let text = text_of(&std::fs::read(dir.join(info(dir)?.file)).ok()?).ok()?;
    row_in(&text, index_id)
}

fn row_in(text: &str, index_id: u32) -> Option<Row> {
    // The same count as `build`: an id of the index is the row's number among the complete rows
    let rows: Vec<Vec<&str>> = text.lines().skip(1).map(|l| l.split('\t').collect()).filter(|c: &Vec<&str>| c.len() >= 13).collect();
    let c = rows.get(index_id.checked_sub(FIRST_ID)? as usize)?;
    let name = |id: &str| rows.iter().find(|r| r[0] == id).map(|r| r[3].to_owned());
    // Widest first: land, Regierungsbezirk, district, and what the file names below
    let units = [c[6], c[7], c[8], c[9]].iter().filter(|u| !u.is_empty() && **u != c[0]).filter_map(|u| name(u)).collect();
    Some(Row {
        id: c[0].to_owned(),
        kind: c[1].to_owned(),
        names: [c[3], c[4]].into_iter().filter(|x| !x.is_empty()).map(str::to_owned).collect(),
        lat: c[11].parse().ok()?,
        lon: c[12].parse().ok()?,
        units,
        zip: Some(c[10].to_owned()).filter(|z| !z.is_empty()),
    })
}

static DIR: OnceLock<PathBuf> = OnceLock::new();
static LOADED: Mutex<Option<Arc<Gazetteer>>> = Mutex::new(None);

/// Where the app keeps the Mini-GOV; set once at start.
pub fn use_dir(dir: PathBuf) {
    let _ = DIR.set(dir);
}

pub fn dir() -> Option<&'static Path> {
    DIR.get().map(PathBuf::as_path)
}

fn forget() {
    *LOADED.lock().unwrap_or_else(|e| e.into_inner()) = None;
}

/// The index, read once (a few seconds) and kept while it does not change.
pub fn gazetteer() -> Option<Arc<Gazetteer>> {
    let dir = dir()?;
    let mut loaded = LOADED.lock().unwrap_or_else(|e| e.into_inner());
    if loaded.is_none() {
        let bytes = std::fs::read(dir.join(INDEX)).ok()?;
        let mut text = String::new();
        GzDecoder::new(bytes.as_slice()).read_to_string(&mut text).ok()?;
        *loaded = Some(Arc::new(Gazetteer::parse(&text, Directory::shipped())));
    }
    loaded.clone()
}

/// What the places are computed from, as far as GOV goes: which file is installed.
pub fn stamp() -> Option<String> {
    info(dir()?).map(|i| format!("{}:{}", i.file, i.entries))
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE: &str = "id\ttype\ttype_id\tname\tname_de\tadm0\tadm1\tadm2\tadm3\tadm4\tzipcode\tlatitude\tlongitude
adm_1\tBundesland\t7\tNiedersachsen\t\tD\tadm_1\t\t\t\t\t\t
adm_2\tLandkreis\t36\tHildesheim\t\tD\tadm_1\t\tadm_2\t\t\t\t
X1\tWeiler\t69\tErfundenweiler\t\tD\tadm_1\t\tadm_2\t\t\t52.2\t9.9
X2\tFriedhof\t1\tFriedhof Erfundenweiler\t\tD\tadm_1\t\tadm_2\t\t\t52.2\t9.9
X3\tDorf\t55\tWymyślony\tMusterdorf\tPL\t\t\t\t\t\t54.0\t20.0
";

    #[test]
    fn places_with_coordinates_become_the_index() {
        let (index, entries, places) = build(SAMPLE);
        assert_eq!((entries, places), (5, 2));
        // The row behind an id of the index, with what the index leaves out
        let first: u32 = index.lines().nth(1).unwrap().split('\t').next().unwrap().parse().unwrap();
        let row = row_in(SAMPLE, first).unwrap();
        assert_eq!(
            (row.id.as_str(), row.kind.as_str(), row.units),
            ("X1", "Weiler", vec!["Niedersachsen".to_owned(), "Hildesheim".to_owned()])
        );
        let gaz = Gazetteer::parse(&index, Directory::shipped());
        let s = &gaz.spots[gaz.lookup("Erfundenweiler")[0]];
        assert_eq!((s.lat, s.lon, s.rank), (52.2, 9.9, 3));
        assert!(!s.units.is_empty(), "the land and district are known");
        // The last German name finds the place now in Poland
        assert_eq!(gaz.lookup("Musterdorf"), gaz.lookup("Wymyślony"));
        assert!(gaz.lookup("Friedhof Erfundenweiler").is_empty());
    }

    #[test]
    fn the_zip_as_downloaded_is_read() {
        // Packed by another program (Python's zipfile, deflate), with a second file before the text
        let zip = include_bytes!("testdata/mini-gov.zip");
        assert_eq!(text_of(zip).unwrap(), SAMPLE);
        assert!(text_of(&zip[..zip.len() / 2]).is_err(), "a download that broke off is refused");
    }

    #[test]
    fn the_file_is_kept_unchanged() {
        let d = tempfile::tempdir().unwrap();
        let src = d.path().join("gov-data_1.txt");
        std::fs::write(&src, SAMPLE).unwrap();
        let dir = d.path().join("gov");
        let info = install(&src, &dir).unwrap();
        assert_eq!(info.places, 2);
        assert_eq!(std::fs::read(dir.join("gov-data_1.txt")).unwrap(), SAMPLE.as_bytes());
        assert_eq!(super::info(&dir), Some(info));
        assert!(install(&d.path().join("nothing"), &dir).is_err());
        std::fs::write(&src, "not a Mini-GOV").unwrap();
        assert!(install(&src, &dir).is_err());
        remove(&dir).unwrap();
        assert!(super::info(&dir).is_none());
    }
}
