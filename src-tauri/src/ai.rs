//! The access to an AI the user set up (T132, D59, docs/ki.md section 4): finding, testing, keeping and
//! forgetting it. Kept in the settings (`ai`), its key in the keyring of the system and nowhere else.
//! There is one access at a time, and it is only kept once it answered the test.
//!
//! Requests come from one place in the window, `src/ai/send.ts`, which checks the releases of the project
//! (T133). Here they are held to the destination the release was given for, and written down.

use familydeck_ai::access::{Access, Place, Provider};
use familydeck_ai::find::Found;
use familydeck_ai::frame::Prompt;
use familydeck_ai::provider::{self, Models};
use familydeck_ai::{Ai, Answer, Ask, AskError, Cancel, Code, Real, ask, find};
use serde::Serialize;
use serde_json::{Value, json};
use std::collections::VecDeque;
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::State;

use crate::App;
use crate::settings::Store;

/// The setting the access lives in. Only `ai_connect` writes it, after the test.
pub const KEY: &str = "ai";

/// What is under way, so that it can be cancelled.
#[derive(Default)]
pub struct Running(Mutex<Cancel>);

/// The test of an access, and the request of a helper: closing the settings ends only the first.
#[derive(Default)]
pub struct Test(Running);
#[derive(Default)]
pub struct Asking(Running);

impl Running {
    fn begin(&self) -> Cancel {
        let new = Cancel::default();
        // Only one at a time: an earlier one nobody waits for any more ends
        std::mem::replace(&mut *self.0.lock().unwrap_or_else(|p| p.into_inner()), new.clone()).stop();
        new
    }
}

/// How many requests are kept to look at.
const KEEP: usize = 20;

/// A request word for word as the AI got it.
#[derive(Debug, Clone, Serialize)]
pub struct Sent {
    /// Seconds since 1970.
    at: u64,
    /// What it was for, in the window's words.
    purpose: String,
    to: String,
    text: String,
}

/// The last requests, newest first ("Recently sent"). In memory only: they hold data of people.
#[derive(Default, Clone)]
pub struct Log(Arc<Mutex<VecDeque<Sent>>>);

impl Log {
    fn note(&self, sent: Sent) {
        let mut all = self.0.lock().unwrap_or_else(|p| p.into_inner());
        all.push_front(sent);
        all.truncate(KEEP);
    }

    fn all(&self) -> Vec<Sent> {
        self.0.lock().unwrap_or_else(|p| p.into_inner()).iter().cloned().collect()
    }
}

/// Writes down each request before it goes out, a second try as well, whatever comes of it.
struct Logged<'a> {
    ai: &'a dyn Ai,
    log: &'a Log,
    purpose: &'a str,
    to: &'a str,
}

impl Ai for Logged<'_> {
    fn complete(&self, prompt: &Prompt, cancel: &Cancel) -> Result<Answer, AskError> {
        if !cancel.stopped() {
            self.log.note(Sent {
                at: SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs()),
                purpose: self.purpose.into(),
                to: self.to.into(),
                text: format!("{}\n\n{}", prompt.system, prompt.user),
            });
        }
        self.ai.complete(prompt, cancel)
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
    /// The model that writes reports.
    strong: String,
    /// Transcripts of Antigravity that could not be deleted yet (D60).
    left: usize,
}

impl From<Access> for Info {
    fn from(access: Access) -> Self {
        let left = if matches!(access.provider, Provider::Agy { .. }) { provider::agy_left() } else { 0 };
        Self { left, to: access.to(), place: access.place(), destination: access.destination(), strong: access.strong().to_string(), access }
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
    let (cancel, kept, key) = (running.0.begin(), stored(&app.config), typed(key));
    let before = kept.clone();
    let access = away(move || {
        access.provider.check().map_err(|e| AskError::new(Code::BadRequest, e))?;
        let used = key_for(&access.provider, key.as_deref(), kept.as_ref())?;
        ask(&Real { access: &access, key: used.as_deref() }, &test(), &cancel)?;
        let strong = access.for_reports();
        if strong.provider != access.provider {
            strong.provider.check().map_err(|e| AskError::new(Code::BadRequest, e))?;
            ask(&Real { access: &strong, key: used.as_deref() }, &test(), &cancel)?;
        }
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
    running.0.begin();
}

/// The access in use, if it is still the one `destination` stands for: a release holds for nothing else.
fn released(kept: Option<Access>, destination: &str) -> Result<Access, AskError> {
    let access = kept.ok_or_else(|| AskError::new(Code::NoAccess, "no access"))?;
    if access.destination() != destination {
        return Err(AskError::new(Code::BadRequest, "moved"));
    }
    Ok(access)
}

/// Sends one request of a helper to the AI. Only `src/ai/send.ts` calls this, after its check.
#[tauri::command]
pub async fn ai_ask(
    app: State<'_, App>,
    running: State<'_, Asking>,
    log: State<'_, Log>,
    destination: String,
    purpose: String,
    request: Ask,
    strong: Option<bool>,
) -> Result<Value, AskError> {
    // The release names both models; which one is asked depends on the helper
    let access = released(stored(&app.config), &destination)?;
    let access = if strong == Some(true) { access.for_reports() } else { access };
    let (cancel, log) = (running.0.begin(), log.inner().clone());
    away(move || {
        let key = key_for(&access.provider, None, Some(&access))?;
        let ai = Real { access: &access, key: key.as_deref() };
        ask(&Logged { ai: &ai, log: &log, purpose: &purpose, to: &access.to() }, &request, &cancel).map(|(answer, _)| answer)
    })
    .await
}

#[tauri::command]
pub fn ai_stop(running: State<'_, Asking>) {
    running.0.begin();
}

#[tauri::command]
pub fn ai_sent(log: State<'_, Log>) -> Vec<Sent> {
    log.all()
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
            strong: None,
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
        let running = Running::default();
        let first = running.begin();
        let second = running.begin();
        assert!(first.stopped() && !second.stopped());
    }

    #[test]
    fn a_release_holds_for_its_destination_only() {
        let here = server("http://localhost:11434/v1");
        let to = here.destination();
        assert!(released(Some(here.clone()), &to).is_ok());
        assert_eq!(released(None, &to).unwrap_err().code, Code::NoAccess);
        assert_eq!(released(Some(server("https://ai.example/v1")), &to).unwrap_err().message, "moved");
        // The same server, but it passes requests on after all
        assert_eq!(released(Some(Access { runs_here: false, ..here }), &to).unwrap_err().message, "moved");
    }

    #[test]
    fn every_request_is_written_down_word_for_word_the_last_twenty() {
        let log = Log::default();
        let request = Ask { instruction: "Say it.".into(), ..test() };
        // The first answer does not fit: asked twice, written down twice
        let ai = familydeck_ai::Recorded::new(["no", r#"{"ready":true}"#]);
        let logged = Logged { ai: &ai, log: &log, purpose: "p", to: "x" };
        ask(&logged, &request, &Cancel::default()).unwrap();
        let (sent, asked) = (log.all(), ai.asked.lock().unwrap().clone());
        assert_eq!(sent.len(), 2);
        assert_eq!(sent[0].text, format!("{}\n\n{}", asked[1].system, asked[1].user));
        assert!(sent[0].text.contains("Say it.") && sent[0].at > 0);
        // One that fails went out as well; one cancelled before did not
        assert!(ask(&logged, &request, &Cancel::default()).is_err());
        let stopped = Cancel::default();
        stopped.stop();
        assert!(ask(&logged, &request, &stopped).is_err());
        assert_eq!(log.all().len(), 3);
        for _ in 0..KEEP {
            assert!(ask(&logged, &request, &Cancel::default()).is_err());
        }
        assert_eq!(log.all().len(), KEEP);
    }
}
