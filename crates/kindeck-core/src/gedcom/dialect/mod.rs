//! Dialects: what one program writes beyond the standard (docs/gedcom.md, sections 5 to 8). Each
//! lives in its own module and only translates into the model. The meaning layer asks a dialect
//! whenever it meets a tag it does not know; the core and the interface never ask which program
//! wrote a file (AGENTS.md).

pub mod ancestry;
pub mod common;
pub mod rootsmagic;

use super::records::Node;
use crate::model::{Child, Citation, Event, EventKind, Family, MediaFile, MediaLink, Medium, Person, Source, Tree};
use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Id {
    Ancestry,
    RootsMagic,
    Standard,
}

impl Id {
    /// Recognised by `HEAD.SOUR`.
    pub fn of(source: Option<&str>) -> Self {
        let source = source.unwrap_or("").to_lowercase();
        if source.contains("ancestry") {
            Self::Ancestry
        } else if source.contains("rootsmagic") {
            Self::RootsMagic
        } else {
            Self::Standard
        }
    }

    pub fn dialect(self) -> &'static dyn Dialect {
        match self {
            Self::Ancestry => &ancestry::Ancestry,
            Self::RootsMagic => &rootsmagic::RootsMagic,
            Self::Standard => &Standard,
        }
    }
}

/// Who an event belongs to.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Owner {
    Person,
    Family,
}

/// The questions the meaning layer asks. Every answer defaults to "not mine": a hook returns `true`
/// only if it took the node (and everything below it) into the model.
pub trait Dialect: Sync {
    /// A tag of the program's own that is an event or fact of a person or family.
    fn event(&self, _owner: Owner, _tag: &str) -> Option<EventKind> {
        None
    }
    /// What an `EVEN` or `FACT` with this `TYPE` is.
    fn typed(&self, _label: &str) -> Option<EventKind> {
        None
    }
    /// A line below an event that the standard does not know.
    fn event_line(&self, _node: &Node, _event: &mut Event) -> bool {
        false
    }
    /// A last look at an event, e.g. to find its value where the program puts it.
    fn finish_event(&self, _event: &mut Event) {}
    /// Before a person's lines are read: keys the record itself carries.
    fn begin_person(&self, _person: &mut Person) {}
    fn person(&self, _node: &Node, _person: &mut Person) -> bool {
        false
    }
    fn family(&self, _node: &Node, _family: &mut Family) -> bool {
        false
    }
    fn child(&self, _node: &Node, _child: &mut Child) -> bool {
        false
    }
    fn citation(&self, _node: &Node, _citation: &mut Citation) -> bool {
        false
    }
    fn source(&self, _node: &Node, _source: &mut Source) -> bool {
        false
    }
    fn medium(&self, _node: &Node, _medium: &mut Medium) -> bool {
        false
    }
    fn media_file(&self, _node: &Node, _file: &mut MediaFile) -> bool {
        false
    }
    fn media_link(&self, _node: &Node, _link: &mut MediaLink) -> bool {
        false
    }
    /// A record of the program's own, e.g. a tag definition.
    fn record(&self, _node: &Node, _tree: &mut Tree) -> bool {
        false
    }
    /// Known, and deliberately only kept: such tags are counted, not reported as unknown.
    /// `path` is the tags from the record down, e.g. `OBJE._META`.
    fn keeps(&self, _path: &str) -> bool {
        false
    }
    /// When all records are read: what needs the whole tree.
    fn finish(&self, _tree: &mut Tree) {}
}

/// No program in particular.
pub struct Standard;

impl Dialect for Standard {}
