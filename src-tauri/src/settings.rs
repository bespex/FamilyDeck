//! What FamilyDeck keeps on disk for the interface (docs/architektur.md, section 2):
//! settings in ~/.config/familydeck/config.toml (appearance, language), the window's state in
//! ~/.local/state/familydeck/ui.json (widths, what is folded). Both as plain key → value maps; the
//! interface owns the keys.
//!
//! On Windows there is neither HOME nor XDG: what roams with the user (settings, the Mini-GOV) lies
//! in %APPDATA%\familydeck, what belongs to this computer (the window's state, previews) in
//! %LOCALAPPDATA%\familydeck. An XDG variable that is set wins on every system.

use serde_json::{Map, Value};
use std::path::PathBuf;
use std::sync::Mutex;

/// The user's home folder. Windows names it USERPROFILE; without either, relative paths would land
/// in whatever folder the app was started from, so the temporary folder stands in.
pub fn home() -> PathBuf {
    ["HOME", "USERPROFILE"]
        .iter()
        .filter_map(std::env::var_os)
        .map(PathBuf::from)
        .find(|p| p.is_absolute())
        .unwrap_or_else(std::env::temp_dir)
}

fn absolute(var: &str) -> Option<PathBuf> {
    std::env::var_os(var).map(PathBuf::from).filter(|p| p.is_absolute())
}

fn xdg(var: &str, fallback: &str) -> PathBuf {
    if let Some(dir) = absolute(var) {
        return dir;
    }
    if cfg!(windows) {
        // Settings and data roam with the user, state and cache stay on the computer
        let local = matches!(var, "XDG_STATE_HOME" | "XDG_CACHE_HOME");
        let (win, below) = if local { ("LOCALAPPDATA", "AppData/Local") } else { ("APPDATA", "AppData/Roaming") };
        return absolute(win).unwrap_or_else(|| home().join(below));
    }
    home().join(fallback)
}

/// The app was called KinDeck: its folders in the configuration, state, data and cache directories
/// are taken over once, at start, unless folders of the new name exist.
pub fn carry_over() {
    for (var, fallback) in [
        ("XDG_CONFIG_HOME", ".config"),
        ("XDG_STATE_HOME", ".local/state"),
        ("XDG_DATA_HOME", ".local/share"),
        ("XDG_CACHE_HOME", ".cache"),
    ] {
        let base = xdg(var, fallback);
        let (old, new) = (base.join("kindeck"), base.join("familydeck"));
        if old.is_dir() && !new.exists() {
            let _ = std::fs::rename(old, new);
        }
    }
}

pub fn config_file() -> PathBuf {
    xdg("XDG_CONFIG_HOME", ".config").join("familydeck/config.toml")
}

/// Previews of a project's pictures (`thumbs.rs`): on this computer only, one folder per project id.
pub fn preview_dir(project: &str) -> PathBuf {
    // The id is a UUID; anything else must not lead out of the cache
    let safe: String = project.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '-').collect();
    xdg("XDG_CACHE_HOME", ".cache").join("familydeck").join(safe).join("previews")
}

/// The Mini-GOV the user chose, kept unchanged, and FamilyDeck's index of it (`places::gov`): for every
/// project on this computer.
pub fn gov_dir() -> PathBuf {
    xdg("XDG_DATA_HOME", ".local/share").join("familydeck/gov")
}

pub fn state_file() -> PathBuf {
    xdg("XDG_STATE_HOME", ".local/state").join("familydeck/ui.json")
}

/// A key → value file, read once and written on every change (the file is small).
pub struct Store {
    path: PathBuf,
    toml: bool,
    values: Mutex<Map<String, Value>>,
}

impl Store {
    pub fn open(path: PathBuf) -> Self {
        let toml = path.extension().is_some_and(|e| e == "toml");
        let text = std::fs::read_to_string(&path).unwrap_or_default();
        let values = if toml {
            toml::from_str::<toml::Table>(&text)
                .ok()
                .and_then(|t| serde_json::to_value(t).ok())
                .and_then(|v| v.as_object().cloned())
                .unwrap_or_default()
        } else {
            serde_json::from_str(&text).unwrap_or_default()
        };
        Self { path, toml, values: Mutex::new(values) }
    }

    pub fn all(&self) -> Map<String, Value> {
        self.values.lock().unwrap_or_else(|p| p.into_inner()).clone()
    }

    /// Sets a key; `null` removes it (TOML has no null).
    pub fn set(&self, key: &str, value: Value) -> Result<(), String> {
        let mut values = self.values.lock().unwrap_or_else(|p| p.into_inner());
        if value.is_null() {
            values.remove(key);
        } else {
            values.insert(key.to_owned(), value);
        }
        let text = if self.toml {
            toml::to_string_pretty(&*values).map_err(|e| e.to_string())?
        } else {
            serde_json::to_string_pretty(&*values).map_err(|e| e.to_string())?
        };
        if let Some(dir) = self.path.parent() {
            std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
        }
        // Written beside and moved into place: a crash never leaves half a file
        let part = self.path.with_extension("part");
        std::fs::write(&part, text).map_err(|e| e.to_string())?;
        std::fs::rename(&part, &self.path).map_err(|e| e.to_string())
    }
}

/// The language chosen in the settings, else that of the system, for the few texts the shell shows itself.
pub fn german(config: &Store) -> bool {
    let chosen = config.all().get("language").and_then(|v| v.as_str().map(str::to_owned));
    chosen.or_else(sys_locale::get_locale).is_some_and(|l| l.to_lowercase().starts_with("de"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn toml_round_trip_and_removal() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("config.toml");
        let store = Store::open(path.clone());
        store.set("language", Value::from("de")).unwrap();
        store.set("appearance", serde_json::json!({ "theme": "auto", "style": "calm" })).unwrap();
        let again = Store::open(path.clone());
        assert_eq!(again.all()["language"], "de");
        assert_eq!(again.all()["appearance"]["style"], "calm");
        again.set("language", Value::Null).unwrap();
        assert!(!Store::open(path).all().contains_key("language"));
    }
}
