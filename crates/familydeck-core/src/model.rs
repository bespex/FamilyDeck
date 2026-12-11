//! What a family file says, free of GEDCOM and of the program that wrote it (docs/architektur.md,
//! section 4): people, families, events, evidence, media. The meaning layer (`gedcom::meaning`) fills
//! it, the dialects translate their own tags into it, and everything above asks only this model.
//! It mirrors the planned `imp_*` tables; the import (E2) writes it to the project as it is.

use crate::gedcom::date::Date;
use serde::Serialize;
use std::collections::BTreeMap;

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Tree {
    pub people: Vec<Person>,
    pub families: Vec<Family>,
    pub sources: Vec<Source>,
    pub repositories: Vec<Repository>,
    /// Media records, and media written inline at a person or event (those have no `xref`).
    pub media: Vec<Medium>,
    /// Tags the source program gave (Ancestry's tree tags); never mixed with the user's own.
    pub tags: Vec<Tag>,
    pub reading: Reading,
    /// Ids of tag categories and their names, until the tags are resolved.
    #[serde(skip)]
    pub tag_categories: BTreeMap<String, String>,
}

/// What the meaning layer did not turn into the model. Nothing of it is lost: the record tree keeps
/// every line, and the import stores it (`imp_raw`).
#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Reading {
    /// Paths of tags that are known and deliberately only kept, with their count.
    pub kept: BTreeMap<String, usize>,
    /// Paths of tags nobody knows; the report names them (D6).
    pub unknown: BTreeMap<String, usize>,
    /// The first lines with an unknown tag.
    pub unknown_lines: Vec<usize>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Sex {
    Male,
    Female,
    Other,
    #[default]
    Unknown,
}

/// What a person can be recognised by in a later import, e.g. the id Ancestry gives a person.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Key {
    pub kind: &'static str,
    pub value: String,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Person {
    pub xref: String,
    pub line: usize,
    pub sex: Sex,
    pub names: Vec<Name>,
    pub events: Vec<Event>,
    pub child_of: Vec<ChildOf>,
    /// Families in which the person is a partner.
    pub partner_in: Vec<String>,
    /// Evidence for the person as a whole, and for their sex.
    pub citations: Vec<Citation>,
    pub media: Vec<MediaLink>,
    pub notes: Vec<String>,
    /// Ids of tags from the source program (`Tree::tags`).
    pub tags: Vec<String>,
    pub links: Vec<Link>,
    pub keys: Vec<Key>,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Name {
    /// The whole name as written, slashes around the surname removed.
    pub full: String,
    pub given: Option<String>,
    pub surname: Option<String>,
    pub prefix: Option<String>,
    pub suffix: Option<String>,
    pub nickname: Option<String>,
    /// `TYPE`: birth, married, also known as …
    pub kind: Option<String>,
    pub citations: Vec<Citation>,
    pub notes: Vec<String>,
    /// E.g. a signature
    pub media: Vec<MediaLink>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChildOf {
    pub family: String,
    /// `PEDI`: birth, adopted, foster … Not given means by birth.
    pub pedigree: Option<String>,
}

/// What happened or was the case. One list for events (birth) and facts (occupation): both have a
/// date, a place and evidence, and the views count them the same way.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum EventKind {
    Birth,
    Baptism,
    Confirmation,
    Death,
    CauseOfDeath,
    Funeral,
    Burial,
    Cremation,
    Adoption,
    Marriage,
    Engagement,
    Divorce,
    Residence,
    Occupation,
    Education,
    Graduation,
    Military,
    Emigration,
    Immigration,
    Arrival,
    Departure,
    Naturalization,
    Census,
    Probate,
    Will,
    Retirement,
    Religion,
    Nationality,
    Title,
    /// Rites of the Latter-day Saints
    Ordinance,
    /// Anything else; `Event::label` says what
    Other,
}

impl EventKind {
    /// Does it say that someone moved? The map draws these as migration.
    pub fn is_move(self) -> bool {
        matches!(self, Self::Emigration | Self::Immigration | Self::Arrival | Self::Departure)
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Dated {
    /// As written in the file
    pub text: String,
    pub date: Date,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Event {
    pub kind: EventKind,
    /// The tag it came from, e.g. `BIRT` or a program's own `_EMPLOY`
    pub tag: String,
    /// `TYPE`, or the name of a tag FamilyDeck has no kind for
    pub label: Option<String>,
    pub date: Option<Dated>,
    /// Where the event belongs in the order of a life when its date does not say (or says it wrong)
    pub sort_date: Option<Dated>,
    pub place: Option<String>,
    /// The address or the spot within the place: a church, a farm, a street
    pub address: Option<String>,
    /// How sure the file is of it (proven, disputed …), if it says
    pub proof: Option<String>,
    /// The one to show when a person has several events of this kind
    pub primary: bool,
    /// The occupation, the cause of death, the title …
    pub value: Option<String>,
    pub cause: Option<String>,
    pub age: Option<String>,
    pub notes: Vec<String>,
    pub citations: Vec<Citation>,
    pub media: Vec<MediaLink>,
    pub line: usize,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Role {
    Husband,
    Wife,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Partner {
    pub person: String,
    pub role: Role,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Child {
    pub person: String,
    /// How the child relates to the father and to the mother, if the file says (adopted, step …).
    pub to_father: Option<String>,
    pub to_mother: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Family {
    pub xref: String,
    pub line: usize,
    pub partners: Vec<Partner>,
    pub children: Vec<Child>,
    pub events: Vec<Event>,
    /// How the partners relate, if the file says more than marriage (partner, friend …).
    pub relation: Option<String>,
    pub citations: Vec<Citation>,
    pub media: Vec<MediaLink>,
    pub notes: Vec<String>,
}

/// A record at an online service that a citation or source stands for.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct External {
    /// Which service and what kind of thing, e.g. `ancestry-record`, `ancestry-tree-person`
    pub kind: &'static str,
    /// As written in the file
    pub raw: String,
    /// The collection or tree
    pub collection: Option<String>,
    pub record: Option<String>,
    /// Where a browser finds it; opened only when the user asks
    pub url: Option<String>,
}

/// One piece of evidence: where a fact comes from.
#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Citation {
    /// The source record, or
    pub source: Option<String>,
    /// the source described in place.
    pub text: Option<String>,
    /// A short name the program gives the citation
    pub name: Option<String>,
    pub page: Option<String>,
    pub quality: Option<String>,
    /// When the source recorded it
    pub date: Option<Dated>,
    /// What the source says, word for word
    pub quotes: Vec<String>,
    pub urls: Vec<String>,
    pub external: Vec<External>,
    pub notes: Vec<String>,
    pub media: Vec<MediaLink>,
    pub line: usize,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub struct Crop {
    pub left: u32,
    pub top: u32,
    pub width: u32,
    pub height: u32,
}

/// A medium at a person, event or citation.
#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaLink {
    /// The media record, or
    pub xref: Option<String>,
    /// the index in `Tree::media` of a medium written in place.
    pub inline: Option<usize>,
    /// The main picture of its owner
    pub primary: bool,
    /// The part of the picture that shows the owner
    pub crop: Option<Crop>,
    pub line: usize,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaFile {
    /// `FILE` exactly as written; empty in Ancestry exports
    pub file: String,
    pub form: Option<String>,
    pub title: Option<String>,
    /// photo, document, story, headstone …
    pub kind: Option<String>,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub size: Option<u64>,
    pub line: usize,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Medium {
    pub xref: Option<String>,
    pub line: usize,
    pub files: Vec<MediaFile>,
    pub title: Option<String>,
    /// photo, document …, when the file says it for the medium as a whole
    pub kind: Option<String>,
    pub description: Option<String>,
    pub date: Option<Dated>,
    pub place: Option<String>,
    pub notes: Vec<String>,
    pub external: Vec<External>,
    /// Where the medium came from, if the file gives an address
    pub url: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Source {
    pub xref: String,
    pub line: usize,
    pub title: Option<String>,
    pub author: Option<String>,
    pub publication: Option<String>,
    pub abbreviation: Option<String>,
    /// The source as a short footnote and as a line of a bibliography, written out by the program
    pub short_citation: Option<String>,
    pub bibliography: Option<String>,
    pub text: Option<String>,
    pub repository: Option<String>,
    pub call_number: Option<String>,
    pub external: Vec<External>,
    pub notes: Vec<String>,
    pub media: Vec<MediaLink>,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Repository {
    pub xref: String,
    pub line: usize,
    pub name: Option<String>,
    pub address: Option<String>,
    pub notes: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Tag {
    pub xref: String,
    pub name: String,
    pub category: Option<String>,
    pub note: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Link {
    pub title: Option<String>,
    pub url: String,
}
