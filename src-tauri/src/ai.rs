//! The access to an AI the user set up (T132, D59, docs/ki.md section 4): finding, testing, keeping and
//! forgetting it. Kept in the settings (`ai`), its key in the keyring of the system and nowhere else.
//! There is one access at a time, and it is only kept once it answered the test.
//!
//! Nothing of a project is sent from here. Requests with data come with the releases (T133).

use familydeck_ai::access::{Access, Place, Provider};
use familydeck_ai::find::Found;
use familydeck_ai::provider::{self, Models};
use familydeck_ai::{Ask, AskError, Cancel, Code, Real, ask, find};
use serde::Serialize;
use serde_json::{Value, json};
use std::sync::Mutex;
use tauri::State;

use crate::App;
use crate::settings::Store;

/// The setting the access lives in. Only `ai_connect` writes it, after the test.
pub const KEY: &str = "ai";

/// The test that is under way, so that it can be cancelled.
#[derive(Default)]
pub struct Test(Mutex<Cancel>);

impl Test {
    fn begin(&self) -> Cancel {
        let new = Cancel::default();
        // Only one at a time: an earlier one nobody waits for any more ends
        std::mem::replace(&mut *self.0.lock().unwrap_or_else(|p| p.into_inner()), new.clone()).stop();
        new
    }
}

/// The access in use, as the window shows it.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Info {
    access: Access,
    to: String,
    place: Place,
    /// What a release is given for.
    destination: String,
}

impl From<Access> for Info {
    fn from(access: Access) -> Self {
        Self { to: access.to(), place: access.place(), destination: access.destination(), access }
    }
}

fn stored(config: &Store) -> Option<Access> {
    serde_json::from_value(config.all().remove(KEY)?).ok()
}

/// The keys of servers in the system's keyring, each filed under the address it was entered for, so
/// that another address never gets it.
mod secret {
    use keyring::{Entry, Error};

    /// The address without what people write or leave out.
    pub fn place(url: &str) -> &str {
        let url = url.trim().trim_end_matches('/');
        url.strip_suffix("/v1").unwrap_or(url)
    }

    fn entry(url: &str) -> Result<Entry, String> {
        Entry::new("familydeck", place(url)).map_err(|e| e.to_string())
    }

    pub fn get(url: &str) -> Result<Option<String>, String> {
        match entry(url)?.get_password() {
            Ok(key) => Ok(Some(key)),
            Err(Error::NoEntry) => Ok(None),
            Err(e) => Err(e.to_string()),
        }
    }

    pub fn set(url: &str, key: &str) -> Result<(), String> {
        entry(url)?.set_password(key).map_err(|e| e.to_string())
    }

    pub fn forget(url: &str) -> Result<(), String> {
        match entry(url)?.delete_credential() {
            Ok(()) | Err(Error::NoEntry) => Ok(()),
            Err(e) => Err(e.to_string()),
        }
    }
}

fn url_of(provider: &Provider) -> Option<&str> {
    match provider {
        Provider::Openai { url, .. } => Some(url),
        Provider::Agy { .. } | Provider::Claude { .. } => None,
    }
}

fn typed(key: Option<String>) -> Option<String> {
    key.map(|k| k.trim().to_string()).filter(|k| !k.is_empty())
}

/// The key to use: the typed one, else the one kept for this very address by the access in use.
fn key_for(provider: &Provider, typed: Option<&str>, kept: Option<&Access>) -> Result<Option<String>, AskError> {
    let (Some(url), None) = (url_of(provider), typed) else {
        return Ok(typed.map(Into::into));
    };
    let same = kept.and_then(|a| url_of(&a.provider)).is_some_and(|u| secret::place(u) == secret::place(url));
    if !same {
        return Ok(None);
    }
    match secret::get(url) {
        // A server on this computer mostly has no key; it works without a keyring too
        Err(_) if provider.may_run_here() => Ok(None),
        key => key.map_err(|e| AskError::new(Code::NoAccess, format!("keyring: {e}"))),
    }
}

/// Work that takes a while, off the thread of the window.
async fn away<T: Send + 'static>(work: impl FnOnce() -> Result<T, AskError> + Send + 'static) -> Result<T, AskError> {
    tauri::async_runtime::spawn_blocking(work).await.map_err(|e| AskError::new(Code::Offline, e.to_string()))?
}

#[tauri::command]
pub fn ai_info(app: State<'_, App>) -> Option<Info> {
    stored(&app.config).map(Info::from)
}

/// Looks for servers on this computer. Asks them for their models, nothing else.
#[tauri::command]
pub async fn ai_find() -> Result<Vec<Found>, AskError> {
    away(|| Ok(find::find())).await
}

/// The models an access offers, and the address they were found at.
#[tauri::command]
pub async fn ai_models(app: State<'_, App>, provider: Provider, key: Option<String>) -> Result<Models, AskError> {
    let kept = stored(&app.config);
    away(move || {
        let key = key_for(&provider, typed(key).as_deref(), kept.as_ref())?;
        provider::models(&provider, key.as_deref())
    })
    .await
}

/// One small question with nothing of the user in it: does the model answer in the form asked for?
fn test() -> Ask {
    Ask {
        instruction: "This is a test of the connection. Set `ready` to true.".into(),
        input: vec![],
        schema: json!({ "type": "object", "required": ["ready"], "properties": { "ready": { "type": "boolean" } } }),
    }
}

/// Tests the access and, if it answers, keeps it in place of the one before.
#[tauri::command]
pub async fn ai_connect(app: State<'_, App>, running: State<'_, Test>, access: Access, key: Option<String>) -> Result<Info, AskError> {
    let (cancel, kept, key) = (running.begin(), stored(&app.config), typed(key));
    let before = kept.clone();
    let access = away(move || {
        access.provider.check().map_err(|e| AskError::new(Code::BadRequest, e))?;
        let used = key_for(&access.provider, key.as_deref(), kept.as_ref())?;
        ask(&Real { access: &access, key: used.as_deref() }, &test(), &cancel)?;
        if let (Some(url), Some(key)) = (url_of(&access.provider), &key) {
            secret::set(url, key).map_err(|e| AskError::new(Code::NoAccess, format!("keyring: {e}")))?;
        }
        // Cancelled while the answer was on its way: nothing is kept
        if cancel.stopped() { Err(AskError::new(Code::Cancelled, "cancelled")) } else { Ok(access) }
    })
    .await?;
    let value = serde_json::to_value(&access).map_err(|e| AskError::new(Code::BadRequest, e.to_string()))?;
    app.config.set(KEY, value).map_err(|e| AskError::new(Code::BadRequest, e))?;
    // A key left behind at an address no longer used would stay in the keyring for good
    if let Some(old) = before.as_ref().and_then(|a| url_of(&a.provider)).map(str::to_string)
        && url_of(&access.provider).is_none_or(|new| secret::place(new) != secret::place(&old))
    {
        let _ = away(move || Ok(secret::forget(&old))).await;
    }
    Ok(access.into())
}

#[tauri::command]
pub fn ai_cancel(running: State<'_, Test>) {
    running.begin();
}

/// Forgets the access and its key.
#[tauri::command]
pub async fn ai_remove(app: State<'_, App>) -> Result<(), AskError> {
    let old = stored(&app.config);
    app.config.set(KEY, Value::Null).map_err(|e| AskError::new(Code::BadRequest, e))?;
    if let Some(access) = old
        && let Some(url) = url_of(&access.provider).map(str::to_string)
    {
        let here = access.provider.may_run_here();
        return away(move || match secret::forget(&url) {
            // Without a keyring no key can be left in it either
            Err(e) if !here => Err(AskError::new(Code::NoAccess, format!("keyring: {e}"))),
            _ => Ok(()),
        })
        .await;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn server(url: &str) -> Access {
        Access {
            name: "Server".into(),
            provider: Provider::Openai { url: url.into(), model: "m".into(), insecure: false },
            runs_here: true,
        }
    }

    #[test]
    fn the_access_survives_the_settings_file_and_holds_no_key() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("config.toml");
        let access = server("http://localhost:11434/v1");
        let config = Store::open(path.clone());
        config.set("language", Value::from("de")).unwrap();
        config.set(KEY, serde_json::to_value(&access).unwrap()).unwrap();
        assert_eq!(stored(&Store::open(path.clone())), Some(access));
        assert!(!std::fs::read_to_string(path).unwrap().contains("key"));
    }

    #[test]
    fn a_kept_key_never_goes_to_another_address() {
        let kept = server("https://ai.example/v1");
        // Another address: the keyring is not even asked
        assert_eq!(key_for(&server("https://other.example/v1").provider, None, Some(&kept)).unwrap(), None);
        assert_eq!(key_for(&server("https://ai.example.evil/v1").provider, None, Some(&kept)).unwrap(), None);
        assert_eq!(key_for(&kept.provider, None, None).unwrap(), None);
        assert_eq!(key_for(&kept.provider, Some("typed"), None).unwrap().as_deref(), Some("typed"));
        assert_eq!(secret::place(" https://ai.example/v1/ "), secret::place("https://ai.example"));
    }

    #[test]
    fn a_new_test_ends_the_one_before() {
        let running = Test::default();
        let first = running.begin();
        let second = running.begin();
        assert!(first.stopped() && !second.stopped());
    }
}
