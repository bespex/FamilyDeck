//! Tolerant reading of GEDCOM files (docs/gedcom.md). This first part covers the character and line
//! layers and a quick scan: header, counts, people's names and every media reference. The full record
//! and date layers follow in E2; whatever the scan does not understand it counts, it never stops (D6).

mod scan;

pub use scan::{Dialect, Family, Header, MediaRef, Person, Problem, Scan, scan};

use encoding_rs::{UTF_16BE, UTF_16LE, WINDOWS_1252};

/// How the bytes were turned into text; shown in the import report.
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Encoding {
    Utf8,
    Utf8Bom,
    Utf16,
    /// Not valid UTF-8: read as Windows-1252, which also covers plain Latin-1. ANSEL comes later.
    Windows1252,
}

/// The bytes of a file as text. Never fails: what cannot be decoded is replaced and reported.
pub fn decode(bytes: &[u8]) -> (String, Encoding) {
    if let Some(rest) = bytes.strip_prefix(&[0xEF, 0xBB, 0xBF]) {
        return (String::from_utf8_lossy(rest).into_owned(), Encoding::Utf8Bom);
    }
    if bytes.starts_with(&[0xFF, 0xFE]) {
        return (UTF_16LE.decode_with_bom_removal(bytes).0.into_owned(), Encoding::Utf16);
    }
    if bytes.starts_with(&[0xFE, 0xFF]) {
        return (UTF_16BE.decode_with_bom_removal(bytes).0.into_owned(), Encoding::Utf16);
    }
    match std::str::from_utf8(bytes) {
        Ok(text) => (text.to_owned(), Encoding::Utf8),
        Err(_) => (WINDOWS_1252.decode(bytes).0.into_owned(), Encoding::Windows1252),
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
    let rest = s[digits..].trim_start_matches(' ');
    let (xref, rest) = if let Some(inner) = rest.strip_prefix('@') {
        let end = inner.find('@')? + 2;
        (Some(&rest[..end]), rest[end..].trim_start_matches(' '))
    } else {
        (None, rest)
    };
    let tag_end = rest.find(' ').unwrap_or(rest.len());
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
    }

    #[test]
    fn decoding_never_fails() {
        assert_eq!(decode(b"\xEF\xBB\xBF0 HEAD").1, Encoding::Utf8Bom);
        let (text, enc) = decode(b"0 NOTE M\xFCller");
        assert_eq!((text.as_str(), enc), ("0 NOTE Müller", Encoding::Windows1252));
    }

    #[test]
    fn mixed_line_ends() {
        let text = "0 HEAD\r\n1 SOUR X\n0 TRLR";
        assert_eq!(line_endings(text), "mixed");
        assert_eq!(raw_lines(text).map(|l| l.1).collect::<Vec<_>>(), ["0 HEAD", "1 SOUR X", "0 TRLR"]);
    }
}
