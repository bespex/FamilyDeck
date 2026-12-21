//! FamilyDeck's core: everything that does not need a window. Reads GEDCOM files tolerantly
//! (docs/gedcom.md), keeps project folders (docs/architektur.md, section 2) and finds the media a file
//! points to. The Tauri side only translates between this crate and the interface.

pub mod db;
pub mod export;
pub mod fixes;
pub mod gedcom;
pub mod import;
pub mod media;
pub mod model;
pub mod places;
pub mod progress;
pub mod project;
pub mod query;
pub mod thumbs;

/// Errors the interface shows to the user. The message is an English key with values, translated there.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("{0}")]
    Io(#[from] std::io::Error),
    #[error("No GEDCOM file in this folder")]
    NoGedcom,
    #[error("Not a GEDCOM file")]
    NotGedcom,
    #[error(
        "This file is a web page, not a GEDCOM file. The download saved the page instead of the file. On GitHub choose “Raw” or “Download raw file”, elsewhere the download link of the file itself."
    )]
    WebPage,
    #[error("Not a FamilyDeck project")]
    NoProject,
    #[error("{0}")]
    Json(#[from] serde_json::Error),
    #[error("{0}")]
    Db(#[from] rusqlite::Error),
    #[error("This project has been imported already")]
    Imported,
    #[error("The target exists already: {0}")]
    Exists(String),
    #[error("The folder exists already and is not empty: {0}")]
    NotEmpty(String),
    #[error("The project folder needs a full path: {0}")]
    NotAbsolute(String),
    #[error("This project was written by a newer FamilyDeck")]
    Newer,
    #[error("The project's own files are damaged: {0}")]
    Damaged(&'static str),
    #[error("Not a Mini-GOV file: {0}")]
    NotMiniGov(&'static str),
    #[error("The copy must not replace the project's own GEDCOM file")]
    Original,
}

pub type Result<T> = std::result::Result<T, Error>;
