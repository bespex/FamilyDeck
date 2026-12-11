//! KinDeck's core: everything that does not need a window. Reads GEDCOM files tolerantly
//! (docs/gedcom.md), keeps project folders (docs/architektur.md, section 2) and finds the media a file
//! points to. The Tauri side only translates between this crate and the interface.

pub mod gedcom;
pub mod media;
pub mod project;

/// Errors the interface shows to the user. The message is an English key with values, translated there.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("{0}")]
    Io(#[from] std::io::Error),
    #[error("No GEDCOM file in this folder")]
    NoGedcom,
    #[error("Not a GEDCOM file")]
    NotGedcom,
    #[error("Not a KinDeck project")]
    NoProject,
    #[error("{0}")]
    Json(#[from] serde_json::Error),
    #[error("The target exists already: {0}")]
    Exists(String),
}

pub type Result<T> = std::result::Result<T, Error>;
