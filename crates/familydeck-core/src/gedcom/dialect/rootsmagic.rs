//! RootsMagic (docs/gedcom.md, section 7): what its export writes beyond the standard when "Extra
//! details (RootsMagic specific tags)" is on, which is the default. RootsMagic publishes no list of
//! its tags; this follows exports of version 11, among them one made for the purpose with every
//! field filled in. Everything RootsMagic-specific stays in this file.

use super::{Dialect, Owner};
use crate::gedcom::date;
use crate::gedcom::records::Node;
use crate::model::{Citation, Dated, Event, EventKind, Key, Link, Medium, Person, Source};

pub struct RootsMagic;

fn text(n: &Node) -> Option<String> {
    Some(n.value.trim().to_owned()).filter(|v| !v.is_empty())
}

/// `_WEBTAG` is a web link with a name: at a person, and at a citation for the page of the record.
fn web_tag(n: &Node) -> Option<Link> {
    Some(Link { title: n.at(&["NAME"]).map(str::to_owned), url: n.at(&["URL"])?.to_owned() })
}

impl Dialect for RootsMagic {
    fn event(&self, owner: Owner, tag: &str) -> Option<EventKind> {
        if owner != Owner::Person {
            return None;
        }
        Some(match tag {
            // "LDS Initiatory"
            "WAC" => EventKind::Ordinance,
            "_DNA" => EventKind::Other,
            _ => return None,
        })
    }

    /// Fact types without a tag of their own are written as `EVEN` with the name of the type. The
    /// built-in ones are English; trees synchronised with Ancestry bring Ancestry's names along.
    fn typed(&self, label: &str) -> Option<EventKind> {
        Some(match label.trim().to_lowercase().as_str() {
            "military" => EventKind::Military,
            "degree" => EventKind::Graduation,
            "employment" => EventKind::Occupation,
            "funeral" => EventKind::Funeral,
            "arrival" => EventKind::Arrival,
            "departure" => EventKind::Departure,
            _ => return None,
        })
    }

    fn event_line(&self, n: &Node, e: &mut Event) -> bool {
        match n.tag.as_str() {
            // Written only when it differs from the date
            "_SDATE" => e.sort_date = text(n).map(|t| Dated { date: date::parse(&t), text: t }),
            // proven, disputed, disproven
            "_PROOF" => e.proof = text(n).map(|v| v.to_lowercase()),
            "_PRIM" => e.primary = n.value.trim().eq_ignore_ascii_case("y"),
            _ => return false,
        }
        true
    }

    fn finish_event(&self, e: &mut Event) {
        if e.tag == "_DNA" && e.label.is_none() {
            e.label = Some("DNA test".to_owned());
        }
    }

    fn person(&self, n: &Node, p: &mut Person) -> bool {
        match n.tag.as_str() {
            // `<person>:1030:<tree>`: the person at Ancestry, when the tree is synchronised with it.
            // The same number is the record id in Ancestry's own export
            "_AMTID" => match n.value.trim().split(':').next().filter(|id| !id.is_empty() && id.bytes().all(|b| b.is_ascii_digit())) {
                Some(id) => p.keys.push(Key { kind: "ancestry-person", value: id.to_owned() }),
                None => return false,
            },
            "_WEBTAG" => match web_tag(n) {
                Some(link) => p.links.push(link),
                None => return false,
            },
            _ => return false,
        }
        true
    }

    fn citation(&self, n: &Node, c: &mut Citation) -> bool {
        match n.tag.as_str() {
            "NAME" => c.name = text(n),
            "_WEBTAG" => match web_tag(n) {
                Some(link) => c.urls.push(link.url),
                None => return false,
            },
            _ => return false,
        }
        true
    }

    fn source(&self, n: &Node, s: &mut Source) -> bool {
        match n.tag.as_str() {
            // TITL holds the full footnote; these are the short footnote and the bibliography
            "_SUBQ" => s.short_citation = text(n),
            "_BIBL" => s.bibliography = text(n),
            _ => return false,
        }
        true
    }

    fn medium(&self, n: &Node, m: &mut Medium) -> bool {
        match n.tag.as_str() {
            // PHOTO, DOCUMENT, SOUND, VIDEO
            "_TYPE" => m.kind = text(n).map(|v| v.to_lowercase()),
            "_DATE" => m.date = text(n).map(|t| Dated { date: date::parse(&t), text: t }),
            _ => return false,
        }
        true
    }

    fn keeps(&self, path: &str) -> bool {
        let tag = path.rsplit('.').next().unwrap_or(path);
        // Source templates and their fields (the texts made from them are read), the definitions of
        // fact types with their sentence templates, and whether a medium is in the scrapbook
        matches!(tag, "_TMPLT" | "_STMPLT" | "_EVDEF" | "_SCBK")
    }
}
