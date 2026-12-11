//! ANSEL (ANSI Z39.47), the character set of GEDCOM up to 5.5: ASCII plus special letters and
//! combining marks. A mark stands *before* its letter; Unicode wants it after, so the decoder holds
//! marks back until the letter comes and then composes both (ü instead of u + ¨).

use unicode_normalization::UnicodeNormalization;

/// Letters and signs of the upper half, with the additions GEDCOM 5.5 names (0xBE, 0xBF, 0xCD–0xCF).
fn special(b: u8) -> Option<char> {
    Some(match b {
        0xA1 => 'Ł',
        0xA2 => 'Ø',
        0xA3 => 'Đ',
        0xA4 => 'Þ',
        0xA5 => 'Æ',
        0xA6 => 'Œ',
        0xA7 => 'ʹ',
        0xA8 => '·',
        0xA9 => '♭',
        0xAA => '®',
        0xAB => '±',
        0xAC => 'Ơ',
        0xAD => 'Ư',
        0xAE => 'ʼ',
        0xB0 => 'ʻ',
        0xB1 => 'ł',
        0xB2 => 'ø',
        0xB3 => 'đ',
        0xB4 => 'þ',
        0xB5 => 'æ',
        0xB6 => 'œ',
        0xB7 => 'ʺ',
        0xB8 => 'ı',
        0xB9 => '£',
        0xBA => 'ð',
        0xBC => 'ơ',
        0xBD => 'ư',
        0xBE => '□',
        0xBF => '■',
        0xC0 => '°',
        0xC1 => 'ℓ',
        0xC2 => '℗',
        0xC3 => '©',
        0xC4 => '♯',
        0xC5 => '¿',
        0xC6 => '¡',
        0xCD => 'e',
        0xCE => 'o',
        0xCF => 'ß',
        _ => return None,
    })
}

/// Combining marks, 0xE0–0xFE.
fn mark(b: u8) -> Option<char> {
    Some(match b {
        0xE0 => '\u{0309}',
        0xE1 => '\u{0300}',
        0xE2 => '\u{0301}',
        0xE3 => '\u{0302}',
        0xE4 => '\u{0303}',
        0xE5 => '\u{0304}',
        0xE6 => '\u{0306}',
        0xE7 => '\u{0307}',
        0xE8 => '\u{0308}',
        0xE9 => '\u{030C}',
        0xEA => '\u{030A}',
        0xEB => '\u{FE20}',
        0xEC => '\u{FE21}',
        0xED => '\u{0315}',
        0xEE => '\u{030B}',
        0xEF => '\u{0310}',
        0xF0 => '\u{0327}',
        0xF1 => '\u{0328}',
        0xF2 => '\u{0323}',
        0xF3 => '\u{0324}',
        0xF4 => '\u{0325}',
        0xF5 => '\u{0333}',
        0xF6 => '\u{0332}',
        0xF7 => '\u{0326}',
        0xF8 => '\u{031C}',
        0xF9 => '\u{032E}',
        0xFA => '\u{FE22}',
        0xFB => '\u{FE23}',
        0xFE => '\u{0313}',
        _ => return None,
    })
}

/// ANSEL bytes as text, and how many bytes had no meaning (they become U+FFFD).
pub fn decode(bytes: &[u8]) -> (String, usize) {
    let mut out = String::with_capacity(bytes.len());
    let mut held: Vec<char> = Vec::new();
    let mut unknown = 0;
    for &b in bytes {
        if let Some(m) = mark(b) {
            held.push(m);
            continue;
        }
        let c = if b < 0x80 {
            b as char
        } else if let Some(c) = special(b) {
            c
        } else {
            unknown += 1;
            '\u{FFFD}'
        };
        // A mark before a line end has no letter: keep the line intact and drop nothing silently
        if !held.is_empty() && (c == '\n' || c == '\r') {
            unknown += held.len();
            held.clear();
        }
        out.push(c);
        out.extend(held.drain(..));
    }
    unknown += held.len();
    (out.nfc().collect(), unknown)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn marks_come_before_their_letter() {
        // "Müller, Groß, José, Ångström, Łódź"
        let bytes = b"M\xE8uller, Gro\xCF, Jos\xE2e, \xEAAngstr\xE8om, \xA1\xE2od\xE2z";
        assert_eq!(decode(bytes), ("Müller, Groß, José, Ångström, Łódź".to_owned(), 0));
    }

    #[test]
    fn unknown_bytes_are_counted_not_fatal() {
        let (text, unknown) = decode(b"A\x80B\xE8\nC");
        assert_eq!(text, "A\u{FFFD}B\nC");
        assert_eq!(unknown, 2);
    }
}
