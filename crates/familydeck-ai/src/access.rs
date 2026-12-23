//! An access to an AI as the user set it up, and where a text goes with it (docs/ki.md section 4).
//!
//! An address on this computer proves nothing: LiteLLM on `localhost` passes requests on to a provider,
//! Ollama offers models that run elsewhere. So the user is asked, and until they say that the model
//! runs here, it counts as a service.

use std::path::PathBuf;

use serde::{Deserialize, Serialize};

/// `agy` is kept from its tools by a hook written for a Unix shell (`provider.rs`).
pub const AGY_HERE: bool = cfg!(unix);

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase", tag = "kind")]
pub enum Provider {
    /// Any server with an interface like OpenAI's: LiteLLM, Ollama, LM Studio, a provider with a key.
    Openai {
        url: String,
        model: String,
        /// The user allowed this address without encryption (a server in their own network).
        #[serde(default, skip_serializing_if = "std::ops::Not::not")]
        insecure: bool,
    },
    /// The installed command `agy` (Antigravity) with the account it is signed in to. Keeps a transcript of each
    /// request on this computer; FamilyDeck deletes it right after the answer.
    Agy { model: String },
    /// The installed command `claude` with the account signed in to in `folder` (its
    /// `CLAUDE_CONFIG_DIR`; none: the usual one). FamilyDeck never reads what is in there.
    Claude {
        model: String,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        folder: Option<PathBuf>,
    },
}

/// Whether what is sent stays on this computer.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Place {
    Device,
    Cloud,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Access {
    /// The user's name for it.
    pub name: String,
    pub provider: Provider,
    /// The user said that the model runs on this computer. Counts for an address on it only.
    #[serde(default)]
    pub runs_here: bool,
    /// Another model of the same provider for long texts (docs/ki-werkstatt.md section 9); none: see `strong`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub strong: Option<String>,
}

impl Access {
    pub fn place(&self) -> Place {
        // Both models count: one of them elsewhere is enough to leave this computer
        if self.runs_here && self.provider.may_run_here() && self.for_reports().provider.may_run_here() { Place::Device } else { Place::Cloud }
    }

    /// The model that writes reports: the one chosen, else the usual one. Haiku lists where a report should tell,
    /// so beside it Sonnet does, as long as the user says nothing else.
    pub fn strong(&self) -> &str {
        match (&self.strong, &self.provider) {
            (Some(model), _) => model,
            (None, Provider::Claude { model, .. }) if model.contains("haiku") => "sonnet",
            _ => self.provider.model(),
        }
    }

    /// The same access with the model for reports.
    pub fn for_reports(&self) -> Access {
        let mut out = self.clone();
        let strong = self.strong().to_string();
        let (Provider::Openai { model, .. } | Provider::Agy { model } | Provider::Claude { model, .. }) = &mut out.provider;
        *model = strong;
        out
    }

    /// Where a text goes, as every dialog says it.
    pub fn to(&self) -> String {
        match &self.provider {
            Provider::Openai { url, .. } => host(url).unwrap_or_default().to_string(),
            Provider::Claude { .. } => format!("Anthropic, {}", self.name),
            Provider::Agy { .. } => format!("Google, {}", self.name),
        }
    }

    /// What a release (D59) is given for: another server, another model or another answer to "does it
    /// run here" is another destination, and the user is asked again.
    pub fn destination(&self) -> String {
        let place = match self.place() {
            Place::Device => "device",
            Place::Cloud => "cloud",
        };
        let at = match &self.provider {
            Provider::Openai { url, .. } => url.trim_end_matches('/').to_string(),
            Provider::Agy { .. } => "agy".into(),
            Provider::Claude { folder, .. } => format!("claude:{}", folder.as_deref().unwrap_or("".as_ref()).display()),
        };
        let (model, strong) = (self.provider.model(), self.strong());
        let both = if model == strong { model.to_string() } else { format!("{model}+{strong}") };
        format!("{place}|{at}|{both}")
    }
}

/// Host of an `http(s)` address, without user, port and brackets.
fn host(url: &str) -> Option<&str> {
    let rest = url.split_once("://")?.1;
    let host = rest.split(['/', '?', '#']).next()?.rsplit('@').next()?;
    match host.strip_prefix('[') {
        Some(v6) => v6.split(']').next(),
        None => host.split(':').next(),
    }
}

fn is_local(url: &str) -> bool {
    matches!(host(url), Some("localhost" | "127.0.0.1" | "::1"))
}

impl Provider {
    /// Whether it makes sense to ask if the model runs here. Ollama's own models elsewhere say so in
    /// their name (`gpt-oss:120b-cloud`).
    pub fn may_run_here(&self) -> bool {
        matches!(self, Provider::Openai { url, model, .. } if is_local(url) && !model.ends_with("cloud"))
    }

    /// What is wrong with the address, if anything: unencrypted goes to this computer, or where the
    /// user said so.
    pub fn check_url(&self) -> Result<(), String> {
        let Provider::Openai { url, insecure, .. } = self else {
            return Ok(());
        };
        if host(url).is_none_or(str::is_empty) {
            return Err("url".into());
        }
        match url.split_once("://").map(|(scheme, _)| scheme) {
            Some("https") => Ok(()),
            Some("http") if *insecure || is_local(url) => Ok(()),
            Some("http") => Err("insecure".into()),
            _ => Err("url".into()),
        }
    }

    pub fn model(&self) -> &str {
        let (Provider::Openai { model, .. } | Provider::Agy { model } | Provider::Claude { model, .. }) = self;
        model
    }

    pub fn check(&self) -> Result<(), String> {
        self.check_url()?;
        let model = self.model();
        // Also keeps a model from being read as an option by a command
        if model.trim().is_empty() || model.starts_with('-') {
            return Err("model".into());
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(url: &str, model: &str, runs_here: bool) -> Access {
        Access { name: "x".into(), provider: Provider::Openai { url: url.into(), model: model.into(), insecure: false }, runs_here, strong: None }
    }

    #[test]
    fn stays_here_only_where_the_user_said_so_and_it_can() {
        for (access, place) in [
            (at("http://localhost:11434/v1", "small", true), Place::Device),
            (at("http://[::1]:1234/v1", "small", true), Place::Device),
            // LiteLLM may pass it on: without the user's word it counts as a service
            (at("http://localhost:4000/v1", "small", false), Place::Cloud),
            (at("http://localhost:11434/v1", "gpt-oss:120b-cloud", true), Place::Cloud),
            (at("https://ai.example/v1", "small", true), Place::Cloud),
            (at("https://localhost.example/v1", "small", true), Place::Cloud),
            (at("https://localhost@ai.example/v1", "small", true), Place::Cloud),
        ] {
            assert_eq!(access.place(), place, "{access:?}");
        }
    }

    #[test]
    fn another_destination_is_another_release() {
        let one = at("http://localhost:4000/v1", "small", true).destination();
        assert_eq!(one, at("http://localhost:4000/v1/", "small", true).destination());
        for other in [
            at("http://localhost:4000/v1", "small", false),
            at("http://localhost:4000/v1", "large", true),
            at("http://localhost:4001/v1", "small", true),
        ] {
            assert_ne!(one, other.destination());
        }
    }

    #[test]
    fn a_release_names_both_models() {
        let claude = |model: &str, strong: Option<&str>| Access {
            name: "x".into(),
            provider: Provider::Claude { model: model.into(), folder: None },
            runs_here: false,
            strong: strong.map(Into::into),
        };
        assert_eq!(claude("haiku", None).strong(), "sonnet");
        assert_eq!(claude("opus", None).strong(), "opus");
        assert_eq!(claude("haiku", Some("haiku")).strong(), "haiku");
        assert_eq!(claude("haiku", None).for_reports().provider.model(), "sonnet");
        assert_ne!(claude("haiku", None).destination(), claude("haiku", Some("opus")).destination());
        assert_eq!(claude("opus", None).destination(), claude("opus", Some("opus")).destination());
        // One of the two runs elsewhere: nothing stays here for certain
        let mut both = at("http://localhost:11434/v1", "small", true);
        both.strong = Some("large:120b-cloud".into());
        assert_eq!(both.place(), Place::Cloud);
    }

    #[test]
    fn unencrypted_goes_nowhere_else_unasked() {
        let url = |url: &str, insecure| Provider::Openai { url: url.into(), model: "m".into(), insecure }.check();
        assert_eq!(url("http://localhost:1/v1", false), Ok(()));
        assert_eq!(url("https://ai.example", false), Ok(()));
        assert_eq!(url("http://192.168.1.5:4000", false), Err("insecure".into()));
        assert_eq!(url("http://192.168.1.5:4000", true), Ok(()));
        assert_eq!(url("ai.example", false), Err("url".into()));
        assert_eq!(url("file:///etc/passwd", true), Err("url".into()));
        assert_eq!(Provider::Claude { model: "--help".into(), folder: None }.check(), Err("model".into()));
    }
}
