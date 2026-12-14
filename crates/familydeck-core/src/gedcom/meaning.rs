//! The meaning layer (docs/gedcom.md, section 2): the record tree becomes the model. It knows the
//! standard (5.5.1, and what 7.0 shares with it) and asks the dialect for everything else. A tag
//! nobody takes is counted with its path and reported; it is never a reason to stop (D6).

use super::date;
use super::dialect::{self, Dialect, Owner, common};
use super::records::{Document, Node};
use crate::model::*;
use std::collections::HashMap;

/// At most this many lines of unknown tags are kept.
const LINES_KEPT: usize = 100;

/// Standard tags FamilyDeck has no use for yet: record numbers, change stamps, restrictions, phonetic
/// variants. Kept, not reported.
const KEPT: [&str; 31] = [
    "RIN", "REFN", "AFN", "RFN", "CHAN", "RESN", "SUBM", "ANCI", "DESI", "ALIA", "ASSO", "FONE", "ROMN", "ADDR", "PHON", "EMAIL", "FAX",
    "WWW", "AGNC", "FORM", "MAP", "CREA", // 7.0: ids at other services, remarks to a value, translations, "did not happen"
    "UID", "EXID", "PHRASE", "TRAN", "LANG", "MIME", "NO", "TIME", "ROLE",
];

fn individual(tag: &str) -> Option<EventKind> {
    use EventKind::*;
    Some(match tag {
        "BIRT" => Birth,
        "BAPM" | "CHR" | "CHRA" => Baptism,
        "CONF" => Confirmation,
        "DEAT" => Death,
        "BURI" => Burial,
        "CREM" => Cremation,
        "ADOP" => Adoption,
        "RESI" => Residence,
        "OCCU" => Occupation,
        "EDUC" => Education,
        "GRAD" => Graduation,
        "EMIG" => Emigration,
        "IMMI" => Immigration,
        "NATU" => Naturalization,
        "CENS" => Census,
        "PROB" => Probate,
        "WILL" => Will,
        "RETI" => Retirement,
        "RELI" => Religion,
        "NATI" => Nationality,
        "TITL" => Title,
        "BAPL" | "CONL" | "ENDL" | "SLGC" | "INIL" => Ordinance,
        // People's marriages stand in the family; some programs write them at the person as well
        "MARR" => Marriage,
        "ENGA" => Engagement,
        "DIV" => Divorce,
        "EVEN" | "FACT" | "BARM" | "BASM" | "BLES" | "FCOM" | "ORDN" | "CAST" | "DSCR" | "IDNO" | "NCHI" | "NMR" | "PROP" | "SSN" => Other,
        _ => return None,
    })
}

fn family_event(tag: &str) -> Option<EventKind> {
    use EventKind::*;
    Some(match tag {
        "MARR" => Marriage,
        "ENGA" => Engagement,
        "DIV" => Divorce,
        "RESI" => Residence,
        "CENS" => Census,
        "SLGS" => Ordinance,
        "EVEN" | "FACT" | "ANUL" | "DIVF" | "MARB" | "MARC" | "MARL" | "MARS" | "NCHI" => Other,
        _ => return None,
    })
}

/// What a standard tag without a kind of its own is called.
fn label_of(tag: &str) -> Option<&'static str> {
    Some(match tag {
        "BARM" => "Bar Mitzvah",
        "BASM" => "Bat Mitzvah",
        "BLES" => "Blessing",
        "FCOM" => "First communion",
        "ORDN" => "Ordination",
        "CAST" => "Caste",
        "DSCR" => "Description",
        "IDNO" => "Identification number",
        "NCHI" => "Number of children",
        "NMR" => "Number of marriages",
        "PROP" => "Property",
        "SSN" => "Social security number",
        "ANUL" => "Annulment",
        "DIVF" => "Divorce filed",
        "MARB" => "Marriage banns",
        "MARC" => "Marriage contract",
        "MARL" => "Marriage licence",
        "MARS" => "Marriage settlement",
        _ => return None,
    })
}

fn text(n: &Node) -> Option<String> {
    Some(n.value.trim().to_owned()).filter(|v| !v.is_empty())
}

fn dated(n: &Node) -> Option<Dated> {
    text(n).map(|t| Dated { date: date::parse(&t), text: t })
}

/// "Anna Maria /Schulte/" → "Anna Maria Schulte"
fn full_name(raw: &str) -> String {
    raw.replace('/', " ").split_whitespace().collect::<Vec<_>>().join(" ")
}

struct Reader<'a> {
    d: &'a dyn Dialect,
    tree: Tree,
    /// Note records by id; a `NOTE @N1@` anywhere stands for their text
    notes: HashMap<&'a str, &'a str>,
}

impl<'a> Reader<'a> {
    /// A tag nobody took: kept if known, else reported. Counted once, with all below it.
    fn rest(&mut self, path: &str, n: &Node) {
        let path = format!("{path}.{}", n.tag);
        let r = &mut self.tree.reading;
        if KEPT.contains(&n.tag.as_str()) || self.d.keeps(&path) {
            *r.kept.entry(path).or_default() += 1;
        } else {
            *r.unknown.entry(path).or_default() += 1;
            if r.unknown_lines.len() < LINES_KEPT {
                r.unknown_lines.push(n.line);
            }
        }
    }

    /// A line that should have nothing below it: whatever is there is passed on to `rest`.
    fn leaf(&mut self, path: &str, n: &Node) {
        let path = format!("{path}.{}", n.tag);
        for c in &n.children {
            self.rest(&path, c);
        }
    }

    fn note(&mut self, path: &str, n: &Node) -> String {
        self.leaf(path, n);
        match n.pointer().and_then(|p| self.notes.get(p)) {
            Some(text) => (*text).to_owned(),
            None => n.value.trim().to_owned(),
        }
    }

    fn citation(&mut self, path: &str, n: &Node) -> Citation {
        let path = format!("{path}.SOUR");
        let mut c = Citation { line: n.line, ..Citation::default() };
        match n.pointer() {
            Some(p) => c.source = Some(p.to_owned()),
            None => c.text = text(n),
        }
        for k in &n.children {
            match k.tag.as_str() {
                "PAGE" => c.page = text(k),
                "QUAY" => c.quality = text(k),
                "TEXT" => c.quotes.extend(text(k)),
                "NOTE" => {
                    let t = self.note(&path, k);
                    c.notes.push(t);
                }
                "OBJE" => {
                    let l = self.media_link(&path, k);
                    c.media.push(l);
                }
                "DATA" => {
                    let below = format!("{path}.DATA");
                    for x in &k.children {
                        match x.tag.as_str() {
                            "DATE" => c.date = dated(x),
                            "TEXT" => c.quotes.extend(text(x)),
                            _ if self.d.citation(x, &mut c) => {}
                            _ => self.rest(&below, x),
                        }
                    }
                }
                // Which event of the source, and the person's role in it
                "EVEN" => *self.tree.reading.kept.entry(format!("{path}.EVEN")).or_default() += 1,
                _ if self.d.citation(k, &mut c) => {}
                _ => self.rest(&path, k),
            }
        }
        c
    }

    /// A medium at a person, event or citation: a pointer to a record, or written in place.
    fn media_link(&mut self, path: &str, n: &Node) -> MediaLink {
        let mut l = MediaLink { line: n.line, ..MediaLink::default() };
        let below = format!("{path}.OBJE");
        if let Some(p) = n.pointer() {
            l.xref = Some(p.to_owned());
            for k in &n.children {
                // 7.0: a title for this one use; the medium has its own
                if k.tag == "TITL" {
                    *self.tree.reading.kept.entry(format!("{below}.TITL")).or_default() += 1;
                } else if !common::media_link(k, &mut l) && !self.d.media_link(k, &mut l) {
                    self.rest(&below, k);
                }
            }
        } else {
            // `_PRIM` belongs to the link, everything else to the medium
            n.children.iter().for_each(|k| {
                common::media_link(k, &mut l);
            });
            let m = self.medium(path, n);
            l.inline = Some(self.tree.media.len());
            self.tree.media.push(m);
        }
        l
    }

    fn medium(&mut self, path: &str, n: &Node) -> Medium {
        let path = if path.is_empty() { "OBJE".to_owned() } else { format!("{path}.OBJE") };
        let mut m = Medium { xref: n.xref.clone(), line: n.line, ..Medium::default() };
        // 5.5 and RootsMagic write the format beside the file, 5.5.1 below it
        let mut form: Option<String> = None;
        for k in &n.children {
            match k.tag.as_str() {
                "FILE" => {
                    let below = format!("{path}.FILE");
                    let mut f = MediaFile { file: k.value.clone(), line: k.line, ..MediaFile::default() };
                    for x in &k.children {
                        match x.tag.as_str() {
                            "TITL" => f.title = text(x),
                            "FORM" => {
                                f.form = text(x).map(|v| v.to_lowercase());
                                let deeper = format!("{below}.FORM");
                                for y in &x.children {
                                    match y.tag.as_str() {
                                        "TYPE" | "MEDI" => f.kind = f.kind.take().or(text(y)),
                                        _ if self.d.media_file(y, &mut f) => {}
                                        _ => self.rest(&deeper, y),
                                    }
                                }
                            }
                            _ if self.d.media_file(x, &mut f) => {}
                            _ => self.rest(&below, x),
                        }
                    }
                    m.files.push(f);
                }
                "FORM" => form = text(k).map(|v| v.to_lowercase()),
                "TITL" => m.title = text(k),
                "DATE" => m.date = dated(k),
                "PLAC" => m.place = text(k),
                "NOTE" => {
                    let t = self.note(&path, k);
                    m.notes.push(t);
                }
                "_PRIM" => {}
                _ if self.d.medium(k, &mut m) => {}
                _ => self.rest(&path, k),
            }
        }
        for f in &mut m.files {
            f.form = f.form.take().or(form.clone());
            f.kind = f.kind.take().or(m.kind.clone());
        }
        m
    }

    fn event(&mut self, path: &str, n: &Node, kind: EventKind) -> Event {
        let path = format!("{path}.{}", n.tag);
        let mut e = Event {
            kind,
            tag: n.tag.clone(),
            label: label_of(&n.tag).map(str::to_owned),
            date: None,
            sort_date: None,
            place: None,
            address: None,
            proof: None,
            primary: false,
            // `BIRT Y` only says that it happened
            value: text(n).filter(|v| !v.eq_ignore_ascii_case("y")),
            cause: None,
            age: None,
            notes: Vec::new(),
            citations: Vec::new(),
            media: Vec::new(),
            line: n.line,
        };
        for k in &n.children {
            match k.tag.as_str() {
                "DATE" => e.date = dated(k),
                "SDATE" => e.sort_date = dated(k),
                "PLAC" => {
                    e.place = text(k);
                    self.leaf(&path, k);
                }
                "TYPE" => e.label = text(k),
                // Only the address as one text; its parts (ADR1, CITY …) repeat it
                "ADDR" => e.address = text(k),
                "CAUS" => e.cause = text(k),
                "AGE" => e.age = text(k),
                "NOTE" => {
                    let t = self.note(&path, k);
                    e.notes.push(t);
                }
                "SOUR" => {
                    let c = self.citation(&path, k);
                    e.citations.push(c);
                }
                "OBJE" => {
                    let l = self.media_link(&path, k);
                    e.media.push(l);
                }
                // The ages of the partners at a family event, the family of a birth or adoption
                "HUSB" | "WIFE" | "FAMC" => *self.tree.reading.kept.entry(format!("{path}.{}", k.tag)).or_default() += 1,
                _ if self.d.event_line(k, &mut e) => {}
                _ => self.rest(&path, k),
            }
        }
        if e.kind == EventKind::Other
            && let Some(kind) = e.label.as_deref().and_then(|l| self.d.typed(l))
        {
            e.kind = kind;
        }
        self.d.finish_event(&mut e);
        e
    }

    fn name(&mut self, n: &Node) -> Name {
        let path = "INDI.NAME";
        let mut name = Name { full: full_name(&n.value), ..Name::default() };
        for k in &n.children {
            match k.tag.as_str() {
                "GIVN" => name.given = text(k),
                "SURN" => name.surname = text(k),
                "NPFX" | "SPFX" => name.prefix = text(k),
                "NSFX" => name.suffix = text(k),
                "NICK" => name.nickname = text(k),
                "TYPE" => name.kind = text(k),
                "NOTE" => {
                    let t = self.note(path, k);
                    name.notes.push(t);
                }
                "SOUR" => {
                    let c = self.citation(path, k);
                    name.citations.push(c);
                }
                "OBJE" => {
                    let l = self.media_link(path, k);
                    name.media.push(l);
                }
                _ => self.rest(path, k),
            }
        }
        // Files without name parts: the surname stands between the slashes
        if name.surname.is_none()
            && let Some((before, rest)) = n.value.split_once('/')
        {
            name.surname = Some(rest.split('/').next().unwrap_or("").trim().to_owned()).filter(|s| !s.is_empty());
            name.given = name.given.take().or(Some(before.trim().to_owned()).filter(|s| !s.is_empty()));
        }
        name
    }

    fn person(&mut self, n: &Node) -> Person {
        let path = "INDI";
        let mut p = Person { xref: n.xref.clone().unwrap_or_default(), line: n.line, ..Person::default() };
        self.d.begin_person(&mut p);
        for k in &n.children {
            match k.tag.as_str() {
                "NAME" => {
                    let name = self.name(k);
                    p.names.push(name);
                }
                "SEX" => {
                    p.sex = match k.value.trim().to_ascii_uppercase().as_str() {
                        "M" => Sex::Male,
                        "F" => Sex::Female,
                        "X" => Sex::Other,
                        _ => Sex::Unknown,
                    };
                    // Ancestry hangs evidence on the sex; it is evidence for the person
                    for x in &k.children {
                        if x.tag == "SOUR" {
                            let c = self.citation("INDI.SEX", x);
                            p.citations.push(c);
                        } else {
                            self.rest("INDI.SEX", x);
                        }
                    }
                }
                "FAMC" => {
                    if let Some(family) = k.pointer() {
                        p.child_of.push(ChildOf { family: family.to_owned(), pedigree: k.at(&["PEDI"]).map(str::to_lowercase) });
                    }
                    for x in k.children.iter().filter(|x| x.tag != "PEDI") {
                        self.rest("INDI.FAMC", x);
                    }
                }
                "FAMS" => {
                    p.partner_in.extend(k.pointer().map(str::to_owned));
                    self.leaf(path, k);
                }
                "SOUR" => {
                    let c = self.citation(path, k);
                    p.citations.push(c);
                }
                "OBJE" => {
                    let l = self.media_link(path, k);
                    p.media.push(l);
                }
                "NOTE" => {
                    let t = self.note(path, k);
                    p.notes.push(t);
                }
                tag => {
                    if let Some(kind) = individual(tag).or_else(|| self.d.event(Owner::Person, tag)) {
                        let e = self.event(path, k, kind);
                        p.events.push(e);
                    } else if !common::person(k, &mut p) && !self.d.person(k, &mut p) {
                        self.rest(path, k);
                    }
                }
            }
        }
        p
    }

    fn family(&mut self, n: &Node) -> Family {
        let path = "FAM";
        let mut f = Family { xref: n.xref.clone().unwrap_or_default(), line: n.line, ..Family::default() };
        for k in &n.children {
            match k.tag.as_str() {
                "HUSB" | "WIFE" => {
                    let role = if k.tag == "HUSB" { Role::Husband } else { Role::Wife };
                    f.partners.extend(k.pointer().map(|p| Partner { person: p.to_owned(), role }));
                    self.leaf(path, k);
                }
                "CHIL" => {
                    let mut c = Child { person: k.pointer().unwrap_or_default().to_owned(), ..Child::default() };
                    for x in &k.children {
                        if !common::child(x, &mut c) && !self.d.child(x, &mut c) {
                            self.rest("FAM.CHIL", x);
                        }
                    }
                    if !c.person.is_empty() {
                        f.children.push(c);
                    }
                }
                "SOUR" => {
                    let c = self.citation(path, k);
                    f.citations.push(c);
                }
                "OBJE" => {
                    let l = self.media_link(path, k);
                    f.media.push(l);
                }
                "NOTE" => {
                    let t = self.note(path, k);
                    f.notes.push(t);
                }
                tag => {
                    if let Some(kind) = family_event(tag).or_else(|| self.d.event(Owner::Family, tag)) {
                        let e = self.event(path, k, kind);
                        f.events.push(e);
                    } else if !self.d.family(k, &mut f) {
                        self.rest(path, k);
                    }
                }
            }
        }
        f
    }

    fn source(&mut self, n: &Node) -> Source {
        let path = "SOUR";
        let mut s = Source { xref: n.xref.clone().unwrap_or_default(), line: n.line, ..Source::default() };
        for k in &n.children {
            match k.tag.as_str() {
                "TITL" => s.title = text(k),
                "AUTH" => s.author = text(k),
                "PUBL" => {
                    s.publication = text(k);
                    self.leaf(path, k);
                }
                "ABBR" => s.abbreviation = text(k),
                "TEXT" => s.text = text(k),
                "REPO" => {
                    s.repository = k.pointer().map(str::to_owned);
                    s.call_number = k.at(&["CALN"]).map(str::to_owned).or(s.call_number.take());
                    for x in k.children.iter().filter(|x| x.tag != "CALN") {
                        self.rest("SOUR.REPO", x);
                    }
                }
                // Outside REPO it is no standard, but it means the same
                "CALN" => s.call_number = text(k),
                "NOTE" => {
                    let t = self.note(path, k);
                    s.notes.push(t);
                }
                "OBJE" => {
                    let l = self.media_link(path, k);
                    s.media.push(l);
                }
                // Which events the source covers
                "DATA" => *self.tree.reading.kept.entry("SOUR.DATA".to_owned()).or_default() += 1,
                _ if self.d.source(k, &mut s) => {}
                _ => self.rest(path, k),
            }
        }
        s
    }

    fn repository(&mut self, n: &Node) -> Repository {
        let mut r = Repository { xref: n.xref.clone().unwrap_or_default(), line: n.line, ..Repository::default() };
        for k in &n.children {
            match k.tag.as_str() {
                "NAME" => r.name = text(k),
                // The address as one text; its parts (ADR1, CITY …) repeat it
                "ADDR" => r.address = text(k),
                "NOTE" => {
                    let t = self.note("REPO", k);
                    r.notes.push(t);
                }
                _ => self.rest("REPO", k),
            }
        }
        r
    }
}

/// The model of a file that is already read.
pub fn interpret(doc: &Document) -> Tree {
    let id = dialect::Id::of(doc.head().and_then(|h| h.at(&["SOUR"])));
    interpret_as(doc, id.dialect())
}

pub fn interpret_as(doc: &Document, d: &dyn Dialect) -> Tree {
    let notes = doc.records.iter().filter(|r| r.tag == "NOTE").filter_map(|r| Some((r.xref.as_deref()?, r.value.trim()))).collect();
    let mut r = Reader { d, tree: Tree::default(), notes };
    for n in &doc.records {
        match n.tag.as_str() {
            "INDI" => {
                let p = r.person(n);
                r.tree.people.push(p);
            }
            "FAM" => {
                let f = r.family(n);
                r.tree.families.push(f);
            }
            "SOUR" => {
                let s = r.source(n);
                r.tree.sources.push(s);
            }
            "REPO" => {
                let x = r.repository(n);
                r.tree.repositories.push(x);
            }
            "OBJE" => {
                let m = r.medium("", n);
                r.tree.media.push(m);
            }
            // Read into `notes` above; the file's frame; who submitted it
            "NOTE" | "HEAD" | "TRLR" => {}
            "SUBM" | "SUBN" => *r.tree.reading.kept.entry(n.tag.clone()).or_default() += 1,
            _ if d.record(n, &mut r.tree) => {}
            _ => {
                let known = d.keeps(&n.tag);
                let reading = &mut r.tree.reading;
                if known {
                    *reading.kept.entry(n.tag.clone()).or_default() += 1;
                } else {
                    *reading.unknown.entry(n.tag.clone()).or_default() += 1;
                    if reading.unknown_lines.len() < LINES_KEPT {
                        reading.unknown_lines.push(n.line);
                    }
                }
            }
        }
    }
    d.finish(&mut r.tree);
    r.tree
}
