//! The date reader (docs/gedcom.md, section 3). It reads the standard form first and then, tolerantly,
//! what people and programs really write: German month names and qualifiers, numeric dates, ranges
//! with a dash. Whatever it cannot read stays text and is never guessed (P6): a date FamilyDeck shows is
//! either understood or marked as text.
//!
//! Every date that is understood gives an earliest and a latest day, so "about 1850" and
//! "before 1790" can be counted, sorted and filtered like any other.

use serde::Serialize;

/// A day in the calendar the file used. Years before our era are negative; there is no year 0.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize)]
pub struct Day {
    pub year: i32,
    pub month: u8,
    pub day: u8,
}

/// A date as written: a year, or a month of a year, or a day.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub struct Point {
    pub year: i32,
    pub month: Option<u8>,
    pub day: Option<u8>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Kind {
    Exact,
    /// `ABT`, "um", "ca."
    About,
    /// `EST`
    Estimated,
    /// `CAL`: worked out from another date, e.g. an age
    Calculated,
    Before,
    After,
    /// `BET … AND …`: one day somewhere in the span
    Between,
    /// `FROM … TO …`: lasting the whole span
    Period,
    From,
    To,
    /// Not understood; `first` holds the year if the text names exactly one.
    Text,
    /// A word in place of a date that still says something; `says` tells what. No day.
    Word,
}

/// What a word in place of a date says (`Kind::Word`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Says {
    /// "deceased", "dead", "verstorben": died, the day unknown
    Dead,
    /// "young", "infant", "stillborn", "als Kind": died as a child
    Young,
    /// "?", "unknown", "unbekannt": whoever wrote it did not know
    Unknown,
    /// States of LDS ordinances ("SUBMITTED", "COMPLETED", "BIC" …): nothing about the family's time
    Status,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Calendar {
    Gregorian,
    /// Days as written, not converted.
    Julian,
    /// Hebrew and French Republican dates are kept as text.
    Other,
}

/// How a date was understood; the import report counts these.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Reading {
    /// The form of GEDCOM 5.5.1 and 7.0.
    Standard,
    /// Another form, understood all the same.
    Tolerant,
    /// Kept as text.
    Text,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Date {
    pub kind: Kind,
    pub reading: Reading,
    pub calendar: Calendar,
    /// The date named, or the start of a span.
    pub first: Option<Point>,
    /// The end of a span (`Between`, `Period`).
    pub second: Option<Point>,
    pub earliest: Option<Day>,
    pub latest: Option<Day>,
    /// `INT`: someone read the date out of the phrase.
    pub interpreted: bool,
    /// Text in brackets that came with the date.
    pub phrase: Option<String>,
    /// What a word in place of a date says (`Kind::Word`).
    pub says: Option<Says>,
}

/// How wide the uncertain forms are read.
#[derive(Debug, Clone, Copy)]
pub struct Options {
    /// "about 1850" means this many years before and after.
    pub about_years: i32,
    /// "before 1790" reaches this many years back, "after" as many forward.
    pub open_years: i32,
}

impl Default for Options {
    fn default() -> Self {
        Self { about_years: 5, open_years: 50 }
    }
}

// ---------------------------------------------------------------------------------- calendar

fn leap(year: i32) -> bool {
    year % 4 == 0 && (year % 100 != 0 || year % 400 == 0)
}

fn month_len(year: i32, month: u8) -> u8 {
    match month {
        4 | 6 | 9 | 11 => 30,
        2 if leap(year) => 29,
        2 => 28,
        _ => 31,
    }
}

impl Day {
    fn prev(self) -> Day {
        if self.day > 1 {
            Day { day: self.day - 1, ..self }
        } else if self.month > 1 {
            Day { month: self.month - 1, day: month_len(self.year, self.month - 1), ..self }
        } else {
            Day { year: self.year - 1, month: 12, day: 31 }
        }
    }

    fn next(self) -> Day {
        if self.day < month_len(self.year, self.month) {
            Day { day: self.day + 1, ..self }
        } else if self.month < 12 {
            Day { month: self.month + 1, day: 1, ..self }
        } else {
            Day { year: self.year + 1, month: 1, day: 1 }
        }
    }

    fn shift(self, years: i32) -> Day {
        let year = self.year + years;
        Day { year, day: self.day.min(month_len(year, self.month)), ..self }
    }
}

impl Point {
    pub fn year(year: i32) -> Self {
        Self { year, month: None, day: None }
    }

    /// The first day the point can mean.
    pub fn first(self) -> Day {
        Day { year: self.year, month: self.month.unwrap_or(1), day: self.day.unwrap_or(1) }
    }

    /// The last day the point can mean.
    pub fn last(self) -> Day {
        let month = self.month.unwrap_or(12);
        Day { year: self.year, month, day: self.day.unwrap_or_else(|| month_len(self.year, month)) }
    }

    /// A day the calendar has. 29 February passes in every fourth year: files hold Julian dates
    /// without saying so, and the Julian calendar had it in 1700 and 1800.
    fn valid(self) -> bool {
        let month_ok = self.month.is_none_or(|m| (1..=12).contains(&m));
        let day_ok = match (self.month, self.day) {
            (Some(2), Some(d)) => d >= 1 && d <= if self.year % 4 == 0 { 29 } else { 28 },
            (Some(m), Some(d)) => d >= 1 && d <= month_len(self.year, m),
            (None, Some(_)) => false,
            _ => true,
        };
        self.year != 0 && month_ok && day_ok
    }
}

// ------------------------------------------------------------------------------------ tokens

#[derive(Debug, Clone, Copy, PartialEq)]
enum Tok {
    About,
    Est,
    Cal,
    Before,
    After,
    Between,
    And,
    From,
    To,
    Int,
    Dash,
    /// Before our era
    Bc,
    /// Our era, said out loud: `800 AD`
    Ad,
    /// `1750 or 1751`
    Or,
    Month(u8),
    /// A number and how many digits it had
    Num(i32, usize),
    /// A whole date in one word: `14.3.1852`, `1852-03-14`
    Whole(Point),
    Unknown,
}

fn keyword(w: &str) -> Option<Tok> {
    Some(match w {
        "abt" | "about" | "um" | "etwa" | "ca" | "circa" | "c" | "ungefähr" | "ungef" | "approx" | "around" | "maybe" | "probably"
        | "possibly" | "vermutlich" | "wahrscheinlich" | "wohl" | "evtl" | "eventuell" => Tok::About,
        "est" | "estimated" | "geschätzt" => Tok::Est,
        "cal" | "calculated" | "berechnet" | "errechnet" => Tok::Cal,
        "bef" | "before" | "vor" => Tok::Before,
        "aft" | "after" | "nach" => Tok::After,
        "bet" | "between" | "zwischen" | "zw" => Tok::Between,
        "and" | "und" | "&" => Tok::And,
        "from" | "von" | "ab" | "seit" => Tok::From,
        "to" | "bis" => Tok::To,
        "int" => Tok::Int,
        "-" => Tok::Dash,
        "bc" | "bce" | "b.c" | "b.c.e" => Tok::Bc,
        "ad" | "a.d" | "ce" | "c.e" => Tok::Ad,
        "or" | "oder" => Tok::Or,
        _ => return None,
    })
}

/// English and German, short and long. A dot after the short form is gone by now.
fn month(w: &str) -> Option<u8> {
    Some(match w {
        "jan" | "january" | "januar" | "jän" | "jänner" => 1,
        "feb" | "february" | "februar" | "febr" => 2,
        "mar" | "march" | "mär" | "märz" | "maerz" | "mrz" => 3,
        "apr" | "april" => 4,
        "may" | "mai" => 5,
        "jun" | "june" | "juni" => 6,
        "jul" | "july" | "juli" => 7,
        "aug" | "august" => 8,
        "sep" | "sept" | "september" => 9,
        "oct" | "okt" | "october" | "oktober" => 10,
        "nov" | "november" => 11,
        "dec" | "dez" | "december" | "dezember" => 12,
        _ => return None,
    })
}

fn number(w: &str) -> Option<(i32, usize)> {
    (!w.is_empty() && w.len() <= 4 && w.bytes().all(|b| b.is_ascii_digit())).then(|| (w.parse().expect("digits"), w.len()))
}

fn is_year(len: usize) -> bool {
    len == 3 || len == 4
}

/// `1699/00` and `1699/1700`: the turn of the year lay in March then, both years are the same one.
/// The later one is how we count today.
fn double_year(a: (i32, usize), b: (i32, usize)) -> Option<i32> {
    let next = a.0 + 1;
    (is_year(a.1) && ((b.1 == 1 && b.0 == next % 10) || (b.1 == 2 && b.0 == next % 100) || (is_year(b.1) && b.0 == next))).then_some(next)
}

/// A date in one word. `None` if it is none, or if day and month cannot be told apart (3/4/1852).
fn whole(w: &str) -> Option<Vec<Tok>> {
    let sep = w.chars().find(|c| !c.is_ascii_digit())?;
    if !matches!(sep, '.' | '-' | '/') || w.chars().any(|c| !c.is_ascii_digit() && c != sep) {
        return None;
    }
    let parts: Vec<(i32, usize)> = w.split(sep).map(number).collect::<Option<_>>()?;
    let point = |year: (i32, usize), month: Option<(i32, usize)>, day: Option<(i32, usize)>| {
        let small = |n: Option<(i32, usize)>| n.map(|(v, len)| (len <= 2).then_some(v as u8)).unwrap_or(Some(0));
        let (m, d) = (small(month)?, small(day)?);
        is_year(year.1).then_some(vec![Tok::Whole(Point { year: year.0, month: month.map(|_| m), day: day.map(|_| d) })])
    };
    match (sep, parts.as_slice()) {
        ('.', [d, m, y]) => point(*y, Some(*m), Some(*d)),
        ('.', [m, y]) => point(*y, Some(*m), None),
        ('-', [y, m, d]) if y.1 == 4 => point(*y, Some(*m), Some(*d)),
        ('-', [y, m]) if y.1 == 4 && m.1 <= 2 => point(*y, Some(*m), None),
        // 1850-1855: a span written without blanks
        ('-', [a, b]) if is_year(a.1) && is_year(b.1) => Some(vec![Tok::Num(a.0, a.1), Tok::Dash, Tok::Num(b.0, b.1)]),
        ('/', [a, b]) => match double_year(*a, *b) {
            Some(year) => Some(vec![Tok::Num(year, 4)]),
            None => point(*b, Some(*a), None),
        },
        // Day first or month first? With dots it is the day, as German writes. With strokes and dashes
        // only a number over 12 tells; 3/4/1852 stays text
        ('/' | '-', [a, b, y]) if a.0 > 12 && b.0 <= 12 => point(*y, Some(*b), Some(*a)),
        ('/' | '-', [a, b, y]) if b.0 > 12 && a.0 <= 12 => point(*y, Some(*a), Some(*b)),
        _ => None,
    }
}

/// The words of a date, lower case, as tokens. `uncertain` is set by a question mark or a tilde.
fn tokens(text: &str, uncertain: &mut bool) -> Vec<Tok> {
    let mut text = text.to_lowercase().replace([',', ';'], " ").replace(['–', '—'], " - ");
    // German names of the eras, two words with dots: `44 v. Chr.`, `800 n. Chr.`
    for (from, to) in [("v. chr.", " bc "), ("v.chr.", " bc "), ("v. chr", " bc "), ("v.chr", " bc "), ("n. chr.", " ad "), ("n.chr.", " ad "), ("n. chr", " ad "), ("n.chr", " ad ")] {
        text = text.replace(from, to);
    }
    let mut out = Vec::new();
    let mut words: Vec<&str> = Vec::new();
    for w in text.split_whitespace() {
        // A time of day says nothing about the day: `3/14/1952 4:05:06 PM` (dates of media)
        let time = w.contains(':') && w.chars().all(|c| c.is_ascii_digit() || c == ':');
        let half = matches!(w, "am" | "pm") && words.last().is_some_and(|l| l.contains(':'));
        if half {
            words.pop();
        } else if time {
            words.push(w);
        } else if w.chars().any(char::is_alphabetic) && keyword(w.trim_end_matches('.')).is_none() {
            // `14.Mär.1852`, `ca.1850`: words and numbers glued with dots
            words.extend(w.split('.').filter(|p| !p.is_empty()));
        } else {
            words.push(w);
        }
    }
    for mut w in words {
        if w.contains(':') {
            continue;
        }
        if let Some(rest) = w.strip_prefix('~') {
            *uncertain = true;
            w = rest;
        }
        while let Some(rest) = w.strip_suffix('?') {
            *uncertain = true;
            w = rest;
        }
        let w = w.trim_end_matches('.');
        if w.is_empty() {
            continue;
        }
        let ordinal = ["st", "nd", "rd", "th"].iter().find_map(|s| w.strip_suffix(s)).and_then(number).filter(|n| n.1 <= 2);
        if let Some(t) = keyword(w) {
            out.push(t);
        } else if let Some(m) = month(w) {
            out.push(Tok::Month(m));
        } else if let Some((n, len)) = number(w).or(ordinal) {
            out.push(Tok::Num(n, len));
        } else if let Some(more) = whole(w) {
            out.extend(more);
        } else {
            out.push(Tok::Unknown);
        }
    }
    out
}

fn point(toks: &[Tok]) -> Option<Point> {
    let (toks, sign, era) = match toks {
        [rest @ .., Tok::Bc] => (rest, -1, true),
        [rest @ .., Tok::Ad] | [Tok::Ad, rest @ ..] => (rest, 1, true),
        _ => (toks, 1, false),
    };
    let p = match *toks {
        // With an era named, years may be short: 44 B.C., 80 AD
        [Tok::Num(y, len)] if is_year(len) || era => Point::year(y),
        [Tok::Month(m), Tok::Num(y, len)] if is_year(len) || era => Point { year: y, month: Some(m), day: None },
        [Tok::Num(d, dl), Tok::Month(m), Tok::Num(y, len)] | [Tok::Month(m), Tok::Num(d, dl), Tok::Num(y, len)]
            if dl <= 2 && (is_year(len) || era) =>
        {
            Point { year: y, month: Some(m), day: Some(u8::try_from(d).ok()?) }
        }
        [Tok::Whole(p)] => p,
        _ => return None,
    };
    let p = Point { year: p.year * sign, ..p };
    p.valid().then_some(p)
}

/// The first end of a span written short, completed from the second: `BET 12 AND 15 JAN 1800`
/// means the 12th of January, `BET JAN AND MAR 1800` January 1800, `BET 50 AND 44 BC` the year 50 BC.
fn borrow(a: &[Tok], b: &[Tok]) -> Vec<Tok> {
    let era = match b.last() {
        Some(t @ (Tok::Bc | Tok::Ad)) => Some(*t),
        _ => None,
    };
    let core = if era.is_some() { &b[..b.len() - 1] } else { b };
    let Some(&year @ Tok::Num(_, len)) = core.last() else { return a.to_vec() };
    let month = core.iter().find(|t| matches!(t, Tok::Month(_))).copied();
    let mut out = a.to_vec();
    match a {
        // A lone number before a year with an era is a year of that era
        [Tok::Num(..)] if era.is_some() && month.is_none() => {}
        [Tok::Num(_, l)] if *l <= 2 && is_year(len) => match month {
            Some(m) => out.extend([m, year]),
            None => return out,
        },
        [Tok::Month(_)] | [Tok::Num(..), Tok::Month(_)] if is_year(len) || era.is_some() => out.push(year),
        _ => return out,
    }
    out.extend(era);
    out
}

/// `1750 or 1751`, `870 or 71`: one of two years, so somewhere in the span between them.
fn either(toks: &[Tok], at: usize) -> Option<(Kind, Point, Option<Point>)> {
    let a = point(&toks[..at])?;
    let b = point(&toks[at + 1..]).or_else(|| match toks[at + 1..] {
        // Only the last digits of the second year written: 1750 or 51
        [Tok::Num(n, len)] if len < 3 && a.month.is_none() => {
            let unit = 10i32.pow(len as u32);
            let mut y = a.year - a.year.rem_euclid(unit) + n;
            if y < a.year {
                y += unit;
            }
            Some(Point::year(y))
        }
        _ => None,
    })?;
    Some((Kind::Between, a, Some(b)))
}

/// What the tokens say: kind and one or two points.
fn sentence(toks: &[Tok]) -> Option<(Kind, Point, Option<Point>)> {
    let one = |kind, rest: &[Tok]| point(rest).map(|p| (kind, p, None));
    let two = |kind, rest: &[Tok], at: usize| {
        let second = point(&rest[at + 1..])?;
        let first = point(&rest[..at]).or_else(|| point(&borrow(&rest[..at], &rest[at + 1..])))?;
        Some((kind, first, Some(second)))
    };
    let find = |rest: &[Tok], what: &[Tok]| rest.iter().position(|t| what.contains(t));
    if let Some(at) = find(toks, &[Tok::Or]) {
        // "abt 1750 or 1751" is no less uncertain than the span between the two
        let skip = usize::from(matches!(toks.first(), Some(Tok::About | Tok::Est | Tok::Cal)));
        return either(&toks[skip..], at - skip);
    }
    match toks {
        [Tok::About, rest @ ..] => one(Kind::About, rest),
        [Tok::Est, rest @ ..] => one(Kind::Estimated, rest),
        [Tok::Cal, rest @ ..] => one(Kind::Calculated, rest),
        [Tok::Before, rest @ ..] => one(Kind::Before, rest),
        [Tok::After, rest @ ..] => one(Kind::After, rest),
        [Tok::Between, rest @ ..] => two(Kind::Between, rest, find(rest, &[Tok::And, Tok::Dash])?),
        [Tok::From, rest @ ..] => match find(rest, &[Tok::To, Tok::Dash]) {
            Some(at) => two(Kind::Period, rest, at),
            None => one(Kind::From, rest),
        },
        [Tok::To, rest @ ..] => one(Kind::To, rest),
        _ => {
            if let Some(at) = find(toks, &[Tok::Dash, Tok::And]) {
                two(Kind::Between, toks, at)
            } else if let Some(at) = find(toks, &[Tok::To]) {
                two(Kind::Period, toks, at)
            } else {
                one(Kind::Exact, toks)
            }
        }
    }
}

// ------------------------------------------------------------------------------------- reading

const STANDARD_WORDS: [&str; 24] = [
    "ABT", "CAL", "EST", "BEF", "AFT", "BET", "AND", "FROM", "TO", "INT", "JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP",
    "OCT", "NOV", "DEC", "BCE", "B.C.",
];

/// Is every word one the standard knows? Together with a successful reading that is the standard form.
fn strict(text: &str) -> bool {
    text.split_whitespace().all(|w| {
        STANDARD_WORDS.contains(&w) || w.bytes().all(|b| b.is_ascii_digit()) || matches!(w.split_once('/'), Some((a, b)) if a.len() <= 4 && b.len() == 2 && (a.to_owned() + b).bytes().all(|c| c.is_ascii_digit()))
    })
}

/// `@#DJULIAN@ 3 MAR 1700` (5.5.1) or `JULIAN 3 MAR 1700` (7.0): the calendar and the rest.
fn calendar(text: &str) -> (Calendar, &str, bool) {
    let (name, rest) = if let Some(inner) = text.strip_prefix("@#D") {
        match inner.split_once('@') {
            Some((name, rest)) => (name.trim(), rest.trim_start()),
            None => return (Calendar::Gregorian, text, false),
        }
    } else {
        match text.split_once(' ') {
            Some((name @ ("GREGORIAN" | "JULIAN" | "HEBREW" | "FRENCH_R"), rest)) => (name, rest.trim_start()),
            _ => return (Calendar::Gregorian, text, false),
        }
    };
    let cal = match name.to_ascii_uppercase().as_str() {
        "GREGORIAN" => Calendar::Gregorian,
        "JULIAN" => Calendar::Julian,
        _ => Calendar::Other,
    };
    (cal, rest, true)
}

/// What a word (or a few) in place of a date says: `deceased`, `died young`, `?`, `SUBMITTED`.
/// Every word must be one of these, or a filler; the strongest meaning wins.
fn says(text: &str) -> Option<Says> {
    let text = text.to_lowercase();
    let words: Vec<&str> = text.split(|c: char| !(c.is_alphanumeric() || c == '\'' || c == '-')).filter(|w| !w.is_empty()).collect();
    if words.is_empty() {
        // "?", "????", a lone comma: nothing known
        return (!text.trim().is_empty()).then_some(Says::Unknown);
    }
    let mut out: Option<Says> = None;
    for w in words {
        let s = match w {
            "deceased" | "dead" | "died" | "decd" | "dec'd" | "dcd" | "verstorben" | "gestorben" | "verst" | "gest" | "tot" | "verschieden"
            | "fallecido" | "fallecida" | "décédé" | "décédée" | "decede" | "overleden" | "död" => Says::Dead,
            "young" | "infant" | "infancy" | "child" | "childhood" | "stillborn" | "baby" | "jung" | "kind" | "kindesalter"
            | "säugling" | "totgeboren" | "totgeburt" | "klein" => Says::Young,
            "unknown" | "unk" | "unbekannt" | "unbek" | "nn" => Says::Unknown,
            "submitted" | "cleared" | "uncleared" | "completed" | "qualified" | "dns" | "bic" | "canceled" | "cancelled" | "pre-1970" => Says::Status,
            "als" | "as" | "a" | "e" | "an" | "in" | "im" | "the" | "very" | "sehr" | "noch" | "ein" | "eine" | "früh" | "early" => continue,
            _ => return None,
        };
        let rank = |s: Says| [Says::Unknown, Says::Status, Says::Dead, Says::Young].iter().position(|x| *x == s);
        if out.is_none_or(|o| rank(s) > rank(o)) {
            out = Some(s);
        }
    }
    out
}

/// The only year a text names, if it names exactly one.
fn lone_year(text: &str) -> Option<i32> {
    let mut found: Option<i32> = None;
    let bytes = text.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        let start = i;
        while i < bytes.len() && bytes[i].is_ascii_digit() {
            i += 1;
        }
        if i - start == 4 {
            let y: i32 = text[start..i].parse().expect("four digits");
            if (1000..=2100).contains(&y) {
                if found.is_some_and(|f| f != y) {
                    return None;
                }
                found = Some(y);
            }
        }
        i = i.max(start + 1);
    }
    found
}

pub fn parse(raw: &str) -> Date {
    parse_with(raw, &Options::default())
}

pub fn parse_with(raw: &str, o: &Options) -> Date {
    let text = raw.split_whitespace().collect::<Vec<_>>().join(" ");
    let (cal, rest, _) = calendar(&text);
    // A phrase in brackets at the end: `INT 1852 (laut Taufbuch)`, or people's own remarks
    let (body, phrase) = match rest.find('(') {
        Some(open) if rest.ends_with(')') => (rest[..open].trim_end(), Some(rest[open + 1..rest.len() - 1].trim().to_owned())),
        _ => (rest, None),
    };
    let mut uncertain = false;
    let read = |body: &str, uncertain: &mut bool| {
        let toks = tokens(body, uncertain);
        let (interpreted, toks) = match toks.as_slice() {
            [Tok::Int, rest @ ..] => (true, rest.to_vec()),
            all => (false, all.to_vec()),
        };
        (interpreted, if cal == Calendar::Other { None } else { sentence(&toks) })
    };
    let (mut interpreted, mut understood) = read(body, &mut uncertain);
    let mut phrase = phrase;
    let mut code = false;
    if understood.is_none()
        && let Some((head, last)) = body.rsplit_once(' ')
        && (1..=5).contains(&last.len())
        && last.chars().all(|c| c.is_ascii_uppercase())
    {
        // A short code after the date, as LDS ordinances carry their temple: `12 APR 1750 SL`
        (interpreted, understood) = read(head, &mut uncertain);
        if understood.is_some() {
            phrase = Some(last.to_owned());
            code = true;
        }
    }
    let Some((mut kind, mut first, mut second)) = understood else {
        let says = if cal == Calendar::Other { None } else { says(rest) };
        let year = if cal == Calendar::Other || says.is_some() { None } else { lone_year(rest) };
        let first = year.map(Point::year);
        return Date {
            kind: if says.is_some() { Kind::Word } else { Kind::Text },
            reading: if says.is_some() { Reading::Tolerant } else { Reading::Text },
            calendar: cal,
            first,
            second: None,
            earliest: first.map(Point::first),
            latest: first.map(Point::last),
            interpreted,
            phrase,
            says,
        };
    };

    let mut tolerant = code || !strict(body) || (phrase.is_some() && !interpreted);
    if uncertain && kind == Kind::Exact {
        kind = Kind::About;
    }
    if let Some(b) = second
        && b.first() < first.first()
    {
        // "between 1855 and 1850": the span is meant, whichever way round
        (first, second) = (b, Some(first));
        tolerant = true;
    }
    let (earliest, latest) = match kind {
        Kind::About | Kind::Estimated => (first.first().shift(-o.about_years), first.last().shift(o.about_years)),
        Kind::Before => (first.first().shift(-o.open_years), first.first().prev()),
        Kind::After => (first.last().next(), first.last().shift(o.open_years)),
        Kind::Between | Kind::Period => (first.first(), second.unwrap_or(first).last()),
        // A calculated date is as exact as written; an open period is dated by the end it names
        _ => (first.first(), first.last()),
    };
    Date {
        kind,
        reading: if tolerant { Reading::Tolerant } else { Reading::Standard },
        calendar: cal,
        first: Some(first),
        second,
        earliest: Some(earliest),
        latest: Some(latest),
        interpreted,
        phrase,
        says: None,
    }
}

/// The form of a date without its content: digits become `9`, words the reader knows their kind,
/// everything else `W`. For reports about real files, which must not show what the files say.
pub fn shape(raw: &str) -> String {
    let text = raw.to_lowercase().replace([',', ';'], " ");
    text.split_whitespace()
        .map(|w| {
            let bare = w.trim_end_matches(['.', '?']);
            if month(bare).is_some() {
                "MON".to_owned()
            } else if let Some(k) = keyword(bare) {
                format!("{k:?}").to_uppercase()
            } else if w.chars().any(|c| c.is_ascii_digit()) && !w.chars().any(char::is_alphabetic) {
                w.chars().map(|c| if c.is_ascii_digit() { '9' } else { c }).collect()
            } else if w.starts_with("@#d") || w.starts_with('(') || w.ends_with(')') {
                w.chars().map(|c| if c.is_alphanumeric() { 'w' } else { c }).collect()
            } else {
                "W".to_owned()
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn day(year: i32, month: u8, day: u8) -> Option<Day> {
        Some(Day { year, month, day })
    }

    /// kind, reading, earliest, latest
    fn read(raw: &str) -> (Kind, Reading, Option<Day>, Option<Day>) {
        let d = parse(raw);
        (d.kind, d.reading, d.earliest, d.latest)
    }

    #[test]
    fn the_standard_forms() {
        use Kind::*;
        use Reading::Standard as S;
        assert_eq!(read("14 MAR 1852"), (Exact, S, day(1852, 3, 14), day(1852, 3, 14)));
        assert_eq!(read("MAR 1852"), (Exact, S, day(1852, 3, 1), day(1852, 3, 31)));
        assert_eq!(read("1852"), (Exact, S, day(1852, 1, 1), day(1852, 12, 31)));
        assert_eq!(read("FEB 1900"), (Exact, S, day(1900, 2, 1), day(1900, 2, 28)));
        assert_eq!(read("ABT 1850"), (About, S, day(1845, 1, 1), day(1855, 12, 31)));
        assert_eq!(read("EST 1850"), (Estimated, S, day(1845, 1, 1), day(1855, 12, 31)));
        assert_eq!(read("CAL 1850"), (Calculated, S, day(1850, 1, 1), day(1850, 12, 31)));
        assert_eq!(read("BEF 1790"), (Before, S, day(1740, 1, 1), day(1789, 12, 31)));
        assert_eq!(read("AFT 3 MAR 1790"), (After, S, day(1790, 3, 4), day(1840, 3, 3)));
        assert_eq!(read("BET 1850 AND MAR 1855"), (Between, S, day(1850, 1, 1), day(1855, 3, 31)));
        assert_eq!(read("FROM 1850 TO 1855"), (Period, S, day(1850, 1, 1), day(1855, 12, 31)));
        assert_eq!(read("FROM 1850"), (From, S, day(1850, 1, 1), day(1850, 12, 31)));
        assert_eq!(read("TO 2 JAN 1855"), (To, S, day(1855, 1, 2), day(1855, 1, 2)));
        assert_eq!(read("  3   JAN  1900 "), (Exact, S, day(1900, 1, 3), day(1900, 1, 3)));
        assert_eq!(read("44 B.C."), (Exact, S, day(-44, 1, 1), day(-44, 12, 31)));
        let d = parse("INT 1852 (laut Taufbuch)");
        assert_eq!((d.kind, d.reading, d.interpreted, d.phrase.as_deref()), (Exact, S, true, Some("laut Taufbuch")));
        let d = parse("@#DJULIAN@ 29 FEB 1700");
        assert_eq!((d.calendar, d.reading, d.earliest), (Calendar::Julian, S, day(1700, 2, 29)));
        assert_eq!(parse("JULIAN 3 MAR 1700").calendar, Calendar::Julian);
    }

    #[test]
    fn german_and_free_forms_are_understood() {
        use Kind::*;
        use Reading::Tolerant as T;
        for raw in [
            "14 Mär 1852",
            "14. März 1852",
            "14 mar 1852",
            "March 14, 1852",
            "14.3.1852",
            "14.03.1852",
            "1852-03-14",
            "14 Maerz 1852",
            "14th March 1852",
        ] {
            assert_eq!(read(raw), (Exact, T, day(1852, 3, 14), day(1852, 3, 14)), "{raw}");
        }
        for raw in ["Okt 1852", "Oktober 1852", "10.1852", "1852-10", "oct. 1852"] {
            assert_eq!(read(raw), (Exact, T, day(1852, 10, 1), day(1852, 10, 31)), "{raw}");
        }
        for raw in ["um 1850", "Abt. 1850", "abt 1850", "ca. 1850", "etwa 1850", "circa 1850", "1850?", "~1850"] {
            assert_eq!(read(raw), (About, T, day(1845, 1, 1), day(1855, 12, 31)), "{raw}");
        }
        assert_eq!(read("vor 1790"), (Before, T, day(1740, 1, 1), day(1789, 12, 31)));
        assert_eq!(read("nach Dez 1790"), (After, T, day(1791, 1, 1), day(1840, 12, 31)));
        for raw in ["zwischen 1850 und 1855", "1850-1855", "1850 – 1855", "bet 1850 - 1855", "BET 1855 AND 1850"] {
            assert_eq!(read(raw), (Between, T, day(1850, 1, 1), day(1855, 12, 31)), "{raw}");
        }
        assert_eq!(read("von 1850 bis 1855"), (Period, T, day(1850, 1, 1), day(1855, 12, 31)));
        assert_eq!(read("seit 1850").0, From);
        assert_eq!(read("bis 1855").0, To);
        // The turn of the year in March: both years are one
        assert_eq!(read("11 FEB 1699/00"), (Exact, Reading::Standard, day(1700, 2, 11), day(1700, 2, 11)));
        assert_eq!(read("11 FEB 1700/1").2, day(1701, 2, 11));
        assert_eq!(read("14/3/1852"), (Exact, T, day(1852, 3, 14), day(1852, 3, 14)));
        assert_eq!(read("3/14/1852"), (Exact, T, day(1852, 3, 14), day(1852, 3, 14)));
        assert_eq!(read("3-14-1852"), (Exact, T, day(1852, 3, 14), day(1852, 3, 14)));
        assert_eq!(read("3/14/1852 4:05:06 PM"), (Exact, T, day(1852, 3, 14), day(1852, 3, 14)));
        assert_eq!(read("14.Mär.1852"), (Exact, T, day(1852, 3, 14), day(1852, 3, 14)));
        assert_eq!(read("14.Mär 1852"), (Exact, T, day(1852, 3, 14), day(1852, 3, 14)));
        assert_eq!(read("ca.1850").0, About);
        assert_eq!(read("maybe 14 JAN 1850"), (About, T, day(1845, 1, 14), day(1855, 1, 14)));
        let d = parse("14 MAR 1852 (Taufe)");
        assert_eq!((d.reading, d.phrase.as_deref(), d.earliest), (T, Some("Taufe"), day(1852, 3, 14)));
    }

    #[test]
    fn what_is_not_understood_stays_text() {
        let text = |raw: &str| {
            let d = parse(raw);
            assert_eq!((d.kind, d.reading), (Kind::Text, Reading::Text), "{raw}");
            d.first.map(|p| p.year)
        };
        // One year named: the event counts for that year
        assert_eq!(text("Ostern 1852"), Some(1852));
        assert_eq!(text("im Sommer 1852, laut Tante"), Some(1852));
        assert_eq!(text("31 FEB 1852"), Some(1852));
        assert_eq!(text("3/4/1852"), Some(1852));
        assert_eq!(text("3-4-1852"), Some(1852));
        assert_eq!(text("gestorben 1852 oder so"), Some(1852));
        assert_eq!(text("14-Mar-52 10:20:30"), None);
        assert_eq!(read("Ostern 1852").2, day(1852, 1, 1));
        // Two years, or none: undated
        assert_eq!(text("1852 und Ostern 1853"), None);
        assert_eq!(text("5 MAR 52"), None);
        assert_eq!(text("12"), None);
        assert_eq!(text("@#DHEBREW@ 2 TVT 5758"), None);
        assert_eq!(text(""), None);
        assert_eq!(parse("@#DFRENCH R@ 3 VEND 8").calendar, Calendar::Other);
    }

    #[test]
    fn spans_written_short_and_two_years() {
        use Kind::*;
        use Reading::Tolerant as T;
        assert_eq!(read("BET 12 AND 15 JAN 1800"), (Between, Reading::Standard, day(1800, 1, 12), day(1800, 1, 15)));
        assert_eq!(read("BET JAN AND MAR 1800"), (Between, Reading::Standard, day(1800, 1, 1), day(1800, 3, 31)));
        assert_eq!(read("zwischen 3. und 9. Mai 1800"), (Between, T, day(1800, 5, 3), day(1800, 5, 9)));
        assert_eq!(read("BET 50 AND 44 B.C."), (Between, Reading::Standard, day(-50, 1, 1), day(-44, 12, 31)));
        for raw in ["1750 OR 1751", "1750 or 51", "1750 oder 1751", "abt. 1750 or 1751"] {
            assert_eq!(read(raw), (Between, T, day(1750, 1, 1), day(1751, 12, 31)), "{raw}");
        }
        assert_eq!(read("1759 or 60"), (Between, T, day(1759, 1, 1), day(1760, 12, 31)));
        assert_eq!(read("870 OR 71"), (Between, T, day(870, 1, 1), day(871, 12, 31)));
    }

    #[test]
    fn eras_said_out_loud() {
        use Kind::*;
        use Reading::Tolerant as T;
        assert_eq!(read("800 AD"), (Exact, T, day(800, 1, 1), day(800, 12, 31)));
        assert_eq!(read("AD 80"), (Exact, T, day(80, 1, 1), day(80, 12, 31)));
        assert_eq!(read("25 DEC 800 A.D."), (Exact, T, day(800, 12, 25), day(800, 12, 25)));
        assert_eq!(read("44 v. Chr."), (Exact, T, day(-44, 1, 1), day(-44, 12, 31)));
        assert_eq!(read("um 44 v.Chr."), (About, T, day(-49, 1, 1), day(-39, 12, 31)));
        assert_eq!(read("80 n. Chr."), (Exact, T, day(80, 1, 1), day(80, 12, 31)));
        assert_eq!(read("abt 44 bc").0, About);
    }

    #[test]
    fn words_in_place_of_a_date() {
        let says = |raw: &str| {
            let d = parse(raw);
            assert!(d.first.is_none() && d.earliest.is_none(), "{raw}");
            if d.says.is_some() {
                assert_eq!((d.kind, d.reading), (Kind::Word, Reading::Tolerant), "{raw}");
            }
            d.says
        };
        for raw in ["deceased", "DECEASED", "Dead", "died", "verstorben", "dec'd", "dcd", "fallecido(a)", "décédé(e)"] {
            assert_eq!(says(raw), Some(Says::Dead), "{raw}");
        }
        for raw in ["young", "infant", "died young", "Stillborn", "(gestorben als Kind)", "CHILD", "in infancy"] {
            assert_eq!(says(raw), Some(Says::Young), "{raw}");
        }
        for raw in ["?", "????", "unknown", "Unbekannt", "(?)", "NN", ","] {
            assert_eq!(says(raw), Some(Says::Unknown), "{raw}");
        }
        for raw in ["SUBMITTED", "COMPLETED", "BIC", "PRE-1970"] {
            assert_eq!(says(raw), Some(Says::Status), "{raw}");
        }
        // A word among others says nothing for sure
        assert_eq!(says("Ostern"), None);
        assert_eq!(says("dead or alive"), None);
        assert_eq!(parse("deceased 1850").kind, Kind::Text);
    }

    #[test]
    fn a_code_after_the_date() {
        let d = parse("12 APR 1750 SL");
        assert_eq!((d.kind, d.reading, d.earliest, d.phrase.as_deref()), (Kind::Exact, Reading::Tolerant, day(1750, 4, 12), Some("SL")));
        assert_eq!(parse("3 NOV 1890 IF").earliest, day(1890, 11, 3));
        // Lower case is a word, not a code
        assert_eq!(parse("12 APR 1750 sl").kind, Kind::Text);
    }

    #[test]
    fn shapes_hide_the_content() {
        assert_eq!(shape("14 Mär 1852"), "99 MON 9999");
        assert_eq!(shape("um 1850"), "ABOUT 9999");
        assert_eq!(shape("Ostern 1852, laut Tante Erna"), "W 9999 W W W");
        assert_eq!(shape("14.3.1852"), "99.9.9999");
    }
}
