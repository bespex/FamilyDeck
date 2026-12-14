//! Tolerant reading of GEDCOM files (docs/gedcom.md), in layers: characters (`decode`), lines
//! (`parse_line`), records (`records::read`, a tree per `0` line with a report). `scan` reads from that
//! tree what the project and the media view need. Meaning (people, events, dates) and the dialects
//! follow on top; whatever a layer does not understand it reports, it never stops (D6).

mod ansel;
pub mod date;
pub mod dialect;
mod forms;
pub mod meaning;
pub mod records;
pub mod scan;

pub use dialect::Id as Dialect;
pub use meaning::interpret;
pub use records::{Document, Node, Problem, Report};
pub use scan::{Dates, Family, Header, Meaning, MediaRef, Person, Scan, scan};

use encoding_rs::{UTF_16BE, UTF_16LE, WINDOWS_1252};

/// A file as records, whatever version of GEDCOM wrote it (`forms`).
pub fn read(bytes: &[u8]) -> Document {
    let mut doc = records::read(bytes);
    forms::settle(&mut doc);
    doc
}

/// How the bytes were turned into text; shown in the import report.
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Encoding {
    Utf8,
    Utf8Bom,
    Utf16,
    /// The character set of GEDCOM up to 5.5, named by `CHAR ANSEL`.
    Ansel,
    /// Not valid UTF-8 and not ANSEL: read as Windows-1252, which also covers plain Latin-1.
    Windows1252,
}

/// The text of a file and how it was won.
#[derive(Debug, Clone)]
pub struct Text {
    pub text: String,
    pub encoding: Encoding,
    /// Bytes without a meaning in that encoding; each became U+FFFD.
    pub undecodable: usize,
    /// U+FFFD written in the file itself: characters a program lost before the file came here
    /// (a file converted to UTF-8 as if it were ASCII). Nothing can bring them back from the bytes.
    pub lost: usize,
}

/// `HEAD.CHAR` as the bytes say it, read before the encoding is known. The header is ASCII in every
/// character set GEDCOM allows, so a search in the first bytes is enough.
fn declared_charset(bytes: &[u8]) -> String {
    let head = String::from_utf8_lossy(&bytes[..bytes.len().min(4096)]);
    head.lines()
        .filter_map(|l| parse_line(0, l))
        .find(|l| l.level == 1 && l.tag.eq_ignore_ascii_case("CHAR"))
        .map(|l| l.value.trim().to_ascii_uppercase())
        .unwrap_or_default()
}

/// The bytes of a file as text. Never fails: what cannot be decoded is replaced and counted.
/// The bytes decide; `CHAR` in the header is a hint, used only where the bytes leave a choice.
pub fn decode(bytes: &[u8]) -> Text {
    let replaced = |text: &str| text.chars().filter(|c| *c == '\u{FFFD}').count();
    // U+FFFD as UTF-8 bytes in the file: lost before, not by this reading
    let written = |bytes: &[u8]| bytes.windows(3).filter(|w| *w == [0xEF, 0xBF, 0xBD]).count();
    let lossy = |bytes: &[u8], encoding| {
        let text = String::from_utf8_lossy(bytes).into_owned();
        let lost = written(bytes);
        Text { undecodable: replaced(&text) - lost, text, encoding, lost }
    };
    let wide = |enc: &'static encoding_rs::Encoding| {
        let (text, broken) = enc.decode_with_bom_removal(bytes);
        let text = text.into_owned();
        // Without errors every U+FFFD stood in the file; with errors they cannot be told apart
        let (undecodable, lost) = if broken { (replaced(&text), 0) } else { (0, replaced(&text)) };
        Text { undecodable, text, encoding: Encoding::Utf16, lost }
    };
    if let Some(rest) = bytes.strip_prefix(&[0xEF, 0xBB, 0xBF]) {
        return lossy(rest, Encoding::Utf8Bom);
    }
    match bytes {
        [0xFF, 0xFE, ..] => return wide(UTF_16LE),
        [0xFE, 0xFF, ..] => return wide(UTF_16BE),
        // UTF-16 without a mark: a file starts with the digit of a level, so one of the first two
        // bytes is zero
        [a, 0, ..] if a.is_ascii_graphic() => return wide(UTF_16LE),
        [0, a, ..] if a.is_ascii_graphic() => return wide(UTF_16BE),
        _ => {}
    }
    if let Ok(text) = std::str::from_utf8(bytes) {
        return Text { lost: replaced(text), text: text.to_owned(), encoding: Encoding::Utf8, undecodable: 0 };
    }
    let declared = declared_charset(bytes);
    if declared.contains("ANSEL") {
        let (text, undecodable) = ansel::decode(bytes);
        Text { text, encoding: Encoding::Ansel, undecodable, lost: 0 }
    } else if declared.contains("UTF") {
        // Says UTF-8 and nearly is: a few broken bytes are better replaced than the whole file misread
        lossy(bytes, Encoding::Utf8)
    } else {
        Text { text: WINDOWS_1252.decode(bytes).0.into_owned(), encoding: Encoding::Windows1252, undecodable: 0, lost: 0 }
    }
}

/// One GEDCOM line: `level [@xref@] tag [value]`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Line<'a> {
    /// 1-based, as an editor counts.
    pub no: usize,
    pub level: u8,
    pub xref: Option<&'a str>,
    pub tag: &'a str,
    pub value: &'a str,
}

/// Splits one line. `None` for lines without a level or tag; the caller reports them.
pub fn parse_line(no: usize, raw: &str) -> Option<Line<'_>> {
    // Leading blanks and tabs occur in hand-edited files; the standard forbids them, readers forgive them
    let s = raw.trim_start_matches([' ', '\t', '\u{feff}']);
    let digits = s.find(|c: char| !c.is_ascii_digit()).unwrap_or(s.len());
    if digits == 0 {
        return None;
    }
    let level: u8 = s[..digits].parse().ok()?;
    // Tabs between the parts come from spreadsheets and editors
    let rest = s[digits..].trim_start_matches([' ', '\t']);
    let (xref, rest) = if let Some(inner) = rest.strip_prefix('@') {
        let end = inner.find('@')? + 2;
        (Some(&rest[..end]), rest[end..].trim_start_matches([' ', '\t']))
    } else {
        (None, rest)
    };
    let tag_end = rest.find([' ', '\t']).unwrap_or(rest.len());
    let tag = &rest[..tag_end];
    if tag.is_empty() {
        return None;
    }
    // Exactly one blank separates tag and value; further blanks belong to the value (CONC relies on it)
    let value = rest.get(tag_end + 1..).unwrap_or("");
    Some(Line { no, level, xref, tag, value })
}

/// Which line ends a file uses; Ancestry exports mix them.
pub fn line_endings(text: &str) -> &'static str {
    let crlf = text.matches("\r\n").count();
    let lf = text.matches('\n').count() - crlf;
    match (crlf, lf) {
        // Old Macintosh exports end lines with a lone CR
        (0, 0) if text.contains('\r') => "cr",
        (0, 0) => "none",
        (_, 0) => "crlf",
        (0, _) => "lf",
        _ => "mixed",
    }
}

/// The lines of a text, whatever line ends it uses (CRLF, LF, lone CR).
pub fn raw_lines(text: &str) -> impl Iterator<Item = (usize, &str)> {
    text.split('\n').map(|l| l.strip_suffix('\r').unwrap_or(l)).flat_map(|l| l.split('\r')).enumerate().map(|(i, l)| (i + 1, l))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lines_with_and_without_xref() {
        let l = parse_line(1, "0 @I1@ INDI").unwrap();
        assert_eq!((l.level, l.xref, l.tag, l.value), (0, Some("@I1@"), "INDI", ""));
        let l = parse_line(2, "  2 FILE Medien\\Taufe 1871.jpg").unwrap();
        assert_eq!((l.level, l.tag, l.value), (2, "FILE", "Medien\\Taufe 1871.jpg"));
        let l = parse_line(3, "3 CONC  und weiter").unwrap();
        assert_eq!(l.value, " und weiter");
        assert!(parse_line(4, "ohne Stufe").is_none());
        assert!(parse_line(5, "").is_none());
        let l = parse_line(6, "1\tNAME\tAnna /Beispiel/").unwrap();
        assert_eq!((l.level, l.tag, l.value), (1, "NAME", "Anna /Beispiel/"));
    }

    #[test]
    fn decoding_never_fails() {
        assert_eq!(decode(b"\xEF\xBB\xBF0 HEAD").encoding, Encoding::Utf8Bom);
        let t = decode(b"0 NOTE M\xFCller");
        assert_eq!((t.text.as_str(), t.encoding, t.undecodable), ("0 NOTE Müller", Encoding::Windows1252, 0));
        assert_eq!(decode(b"").text, "");
    }

    #[test]
    fn the_bytes_decide_and_char_is_a_hint() {
        // Says ANSEL, is UTF-8 (Ancestry did that for years): the bytes win
        let t = decode("0 HEAD\n1 CHAR ANSEL\n0 NOTE Müller".as_bytes());
        assert_eq!((t.encoding, t.text.ends_with("Müller")), (Encoding::Utf8, true));
        let t = decode(b"0 HEAD\n1 CHAR ANSEL\n0 NOTE M\xE8uller, Gro\xCF");
        assert_eq!((t.encoding, t.text.ends_with("Müller, Groß")), (Encoding::Ansel, true));
        let t = decode(b"0 HEAD\n1 CHAR ANSI\n0 NOTE M\xFCller");
        assert_eq!((t.encoding, t.text.ends_with("Müller")), (Encoding::Windows1252, true));
        // Says UTF-8, one byte is broken: replaced and counted, the rest stays right
        let t = decode(b"0 HEAD\n1 CHAR UTF-8\n0 NOTE M\xC3\xBCller \xFF");
        assert_eq!((t.encoding, t.undecodable, t.text.contains("Müller")), (Encoding::Utf8, 1, true));
        // Valid UTF-8 that carries U+FFFD itself: lost before, nothing undecodable
        let t = decode("0 HEAD\n1 CHAR ANSI\n0 NOTE M\u{FFFD}ller".as_bytes());
        assert_eq!((t.encoding, t.undecodable, t.lost), (Encoding::Utf8, 0, 1));
    }

    #[test]
    fn utf16_with_and_without_mark() {
        let le: Vec<u8> = "0 HEAD\n0 NOTE Müller".encode_utf16().flat_map(u16::to_le_bytes).collect();
        let be: Vec<u8> = "0 HEAD\n0 NOTE Müller".encode_utf16().flat_map(u16::to_be_bytes).collect();
        for bytes in [le.clone(), be.clone(), [&[0xFF, 0xFE][..], &le].concat(), [&[0xFE, 0xFF][..], &be].concat()] {
            let t = decode(&bytes);
            assert_eq!((t.encoding, t.text.as_str()), (Encoding::Utf16, "0 HEAD\n0 NOTE Müller"));
        }
    }

    #[test]
    fn mixed_line_ends() {
        let text = "0 HEAD\r\n1 SOUR X\n0 TRLR";
        assert_eq!(line_endings(text), "mixed");
        assert_eq!(line_endings("0 HEAD\r0 TRLR\r"), "cr");
        assert_eq!(raw_lines(text).map(|l| l.1).collect::<Vec<_>>(), ["0 HEAD", "1 SOUR X", "0 TRLR"]);
    }
}
