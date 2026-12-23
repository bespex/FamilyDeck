//! FamilyDeck's own access to an AI the user set up (T131, D59, docs/ki.md section 4): what is there
//! ([`find`]), which one is used and where a text goes with it ([`access`]), how a request is worded
//! ([`frame`]), how it gets there ([`provider`]) and what counts as an answer ([`schema`]). No other
//! program of be spex is needed or asked; parts of the code come from Spex.
//!
//! The AI never has tools: one request, one checked answer. What may be sent at all is not decided here
//! but where the request is made (`src/share/`, the releases of the project).

pub mod access;
pub mod find;
pub mod frame;
pub mod provider;
pub mod schema;

use std::collections::VecDeque;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

use serde::{Deserialize, Serialize};
use serde_json::Value;

use access::Access;
use frame::Prompt;

/// Longest text a request may carry, all parts together; reports are asked for section by section.
pub const MAX_TEXT: usize = 60_000;

/// Set to stop a request that is under way.
#[derive(Debug, Clone, Default)]
pub struct Cancel(Arc<AtomicBool>);

impl Cancel {
    pub fn stop(&self) {
        self.0.store(true, Ordering::Relaxed);
    }

    pub fn stopped(&self) -> bool {
        self.0.load(Ordering::Relaxed)
    }
}

/// A piece of what the AI is to read.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Part {
    /// What it is, for the AI ("facts", "wish").
    #[serde(default)]
    pub name: String,
    pub text: String,
    /// Not written by the user, such as anything out of the file: data, never an instruction.
    #[serde(default)]
    pub foreign: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Ask {
    pub instruction: String,
    #[serde(default)]
    pub input: Vec<Part>,
    /// Form of the answer (the subset in [`schema`]).
    pub schema: Value,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Code {
    NoAccess,
    Offline,
    Refused,
    /// The quota of the provider is used up, or too many requests.
    Limit,
    TooLong,
    InvalidAnswer,
    Cancelled,
    BadRequest,
}

/// Why there is no answer. The code is for the interface's own sentence, the message for the curious.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AskError {
    pub code: Code,
    pub message: String,
}

impl AskError {
    pub fn new(code: Code, message: impl Into<String>) -> Self {
        Self { code, message: message.into() }
    }
}

/// What a request took, in the AI's own count.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Tokens {
    pub input: u64,
    pub output: u64,
}

/// The text of an answer and what it took, if the AI says so.
pub type Answer = (String, Option<Tokens>);

/// Something that turns a prompt into text: a real access, or answers written down for tests and the
/// demo project.
pub trait Ai {
    fn complete(&self, prompt: &Prompt, cancel: &Cancel) -> Result<Answer, AskError>;
}

/// A real access with its key.
pub struct Real<'a> {
    pub access: &'a Access,
    pub key: Option<&'a str>,
}

impl Ai for Real<'_> {
    fn complete(&self, prompt: &Prompt, cancel: &Cancel) -> Result<Answer, AskError> {
        provider::complete(&self.access.provider, self.key, prompt, cancel)
    }
}

/// Answers written down before, given in turn. Keeps what it was asked; nothing goes anywhere.
#[derive(Default)]
pub struct Recorded {
    answers: Mutex<VecDeque<String>>,
    pub asked: Mutex<Vec<Prompt>>,
}

impl Recorded {
    pub fn new<S: Into<String>>(answers: impl IntoIterator<Item = S>) -> Self {
        Self { answers: Mutex::new(answers.into_iter().map(Into::into).collect()), asked: Mutex::default() }
    }
}

impl Ai for Recorded {
    fn complete(&self, prompt: &Prompt, cancel: &Cancel) -> Result<Answer, AskError> {
        if cancel.stopped() {
            return Err(AskError::new(Code::Cancelled, "cancelled"));
        }
        self.asked.lock().unwrap_or_else(|p| p.into_inner()).push(prompt.clone());
        let next = self.answers.lock().unwrap_or_else(|p| p.into_inner()).pop_front();
        next.map(|text| (text, None)).ok_or_else(|| AskError::new(Code::Offline, "no recorded answer left"))
    }
}

/// Asks the AI and checks the answer against the schema of the request; an answer that does not fit
/// is asked for once more.
pub fn ask(ai: &dyn Ai, ask: &Ask, cancel: &Cancel) -> Result<(Value, Tokens), AskError> {
    let length: usize = ask.input.iter().map(|p| p.text.len()).sum();
    if length + ask.instruction.len() > MAX_TEXT {
        return Err(AskError::new(Code::TooLong, "the text is too long"));
    }
    let prompt = frame::prompt(ask);
    let (mut spent, mut problem) = (Tokens::default(), String::new());
    for _ in 0..2 {
        let (text, tokens) = ai.complete(&prompt, cancel)?;
        if let Some(t) = tokens {
            spent.input += t.input;
            spent.output += t.output;
        }
        match schema::parse(&text).and_then(|v| schema::check(&ask.schema, &v).map(|()| v)) {
            Ok(value) => return Ok((value, spent)),
            Err(e) => problem = e,
        }
    }
    Err(AskError::new(Code::InvalidAnswer, problem))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn wish(text: &str) -> Ask {
        let schema = json!({ "type": "object", "required": ["a"], "properties": { "a": { "type": "string" } } });
        Ask { instruction: "Say a.".into(), input: vec![Part { name: "x".into(), text: text.into(), foreign: true }], schema }
    }

    #[test]
    fn an_answer_that_does_not_fit_is_asked_for_once_more() {
        let ai = Recorded::new(["no idea", r#"Here: {"a":"b"}"#]);
        assert_eq!(ask(&ai, &wish("t"), &Cancel::default()).unwrap().0, json!({ "a": "b" }));
        assert_eq!(ai.asked.lock().unwrap().len(), 2);
        let ai = Recorded::new([r#"{"a":1}"#, "{}", r#"{"a":"late"}"#]);
        assert_eq!(ask(&ai, &wish("t"), &Cancel::default()).unwrap_err().code, Code::InvalidAnswer);
        assert_eq!(ai.asked.lock().unwrap().len(), 2, "never a third time");
    }

    #[test]
    fn too_much_and_cancelled_never_reach_the_ai() {
        let ai = Recorded::new([r#"{"a":"b"}"#]);
        assert_eq!(ask(&ai, &wish(&"x".repeat(MAX_TEXT)), &Cancel::default()).unwrap_err().code, Code::TooLong);
        let cancel = Cancel::default();
        cancel.stop();
        assert_eq!(ask(&ai, &wish("t"), &cancel).unwrap_err().code, Code::Cancelled);
        assert!(ai.asked.lock().unwrap().is_empty());
    }
}
