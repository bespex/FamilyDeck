//! What is already there (taken over from Spex, be spex, MIT): accounts and servers the user could use without typing much. Only looked
//! for when the user adds an access; nothing is asked of a model, and no sign-in data is read.

use std::net::{SocketAddr, TcpStream};
use std::path::{Path, PathBuf};
use std::time::Duration;

use serde::Serialize;
use serde_json::Value;

use crate::Cancel;
use crate::access::{AGY_HERE, Provider};
use crate::provider;

/// An access that would work with these settings.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Found {
    pub name: String,
    /// What tells it from another one, such as the account.
    pub detail: String,
    pub provider: Provider,
}

/// Servers for models on this computer, at their usual ports.
const LOCAL: [(&str, u16); 2] = [("Ollama", 11434), ("LM Studio", 1234)];

pub fn find() -> Vec<Found> {
    let mut threads = Vec::new();
    if provider::program("claude").is_some() {
        for folder in claude_folders(&provider::home().unwrap_or_default()) {
            threads.push(std::thread::spawn(move || claude(folder)));
        }
    }
    for (name, port) in LOCAL {
        threads.push(std::thread::spawn(move || local(name, port)));
    }
    let mut found: Vec<Found> = threads.into_iter().filter_map(|t| t.join().ok().flatten()).collect();
    if AGY_HERE && provider::program("agy").is_some() {
        found.push(Found { name: "Antigravity".into(), detail: "Google".into(), provider: Provider::Agy { model: String::new() } });
    }
    found
}

/// The usual folder (none) and further ones beside it, one per account (`~/.claude-work`).
fn claude_folders(home: &Path) -> Vec<Option<PathBuf>> {
    let mut more: Vec<PathBuf> = std::fs::read_dir(home)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| e.file_name().to_string_lossy().starts_with(".claude-"))
        .map(|e| e.path())
        .filter(|p| p.join(".claude.json").is_file())
        .collect();
    more.sort();
    let usual = home.join(".claude").is_dir().then_some(None);
    usual.into_iter().chain(more.into_iter().map(Some)).collect()
}

fn claude(folder: Option<PathBuf>) -> Option<Found> {
    let mut command = provider::claude_command(folder.as_deref()).ok()?;
    command.args(["auth", "status"]);
    let wait = Duration::from_secs(10);
    let (out, _) = provider::run(command, "", wait, &Cancel::default()).ok()?;
    let detail = account(&serde_json::from_str(&out).ok()?)?;
    let name = match folder.as_ref().and_then(|f| f.file_name()) {
        Some(name) => {
            let name = name.to_string_lossy();
            format!("Claude ({})", name.trim_start_matches(".claude-"))
        }
        None => "Claude".into(),
    };
    Some(Found { name, detail, provider: Provider::Claude { model: "haiku".into(), folder } })
}

/// Who is signed in: address, plan and organization, so that work and private are told apart.
fn account(status: &Value) -> Option<String> {
    if status["loggedIn"] != true {
        return None;
    }
    let text = |name: &str| status[name].as_str().filter(|t| !t.is_empty());
    let email = text("email");
    // A private account's organization only repeats the address.
    let org = text("orgName").filter(|o| email.is_none_or(|e| !o.contains(e)));
    let parts = [email, text("subscriptionType"), org];
    Some(parts.into_iter().flatten().collect::<Vec<_>>().join(" · "))
}

fn local(name: &str, port: u16) -> Option<Found> {
    let at = SocketAddr::from(([127, 0, 0, 1], port));
    TcpStream::connect_timeout(&at, Duration::from_millis(300)).ok()?;
    let mut provider = Provider::Openai { url: format!("http://localhost:{port}/v1"), model: String::new(), insecure: false };
    let list = provider::models(&provider, None).ok()?.models;
    if let Provider::Openai { model, .. } = &mut provider {
        *model = list.first().cloned().unwrap_or_default();
    }
    Some(Found { name: name.into(), detail: format!("localhost:{port}"), provider })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn one_folder_per_account() {
        let home = tempfile::tempdir().unwrap();
        for folder in [".claude", ".claude-work", ".claude-cache", ".claudette"] {
            std::fs::create_dir(home.path().join(folder)).unwrap();
        }
        let work = home.path().join(".claude-work");
        std::fs::write(work.join(".claude.json"), "{}").unwrap();
        assert_eq!(claude_folders(home.path()), [None, Some(work)]);
    }

    #[test]
    fn work_and_private_are_told_apart() {
        let work = json!({ "loggedIn": true, "email": "a@work.example", "orgName": "Work Inc",
            "subscriptionType": "team" });
        assert_eq!(account(&work).unwrap(), "a@work.example · team · Work Inc");
        let own = json!({ "loggedIn": true, "email": "a@example.org",
            "orgName": "a@example.org's Organization", "subscriptionType": "pro" });
        assert_eq!(account(&own).unwrap(), "a@example.org · pro");
        assert_eq!(account(&json!({ "loggedIn": false })), None);
    }
}
