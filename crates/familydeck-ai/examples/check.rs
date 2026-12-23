//! What is found on this computer, and whether each access answers one small neutral question.
//! Names and models only, never the account: `cargo run -p familydeck-ai --example check`.

use familydeck_ai::access::{Access, Provider};
use familydeck_ai::{Ask, Cancel, Real, ask, find, provider};
use serde_json::json;

fn main() {
    let schema = json!({ "type": "object", "required": ["ready"], "properties": { "ready": { "type": "boolean" } } });
    let question = Ask { instruction: "This is a test of the connection. Set `ready` to true.".into(), input: vec![], schema };
    for found in find::find() {
        let mut way = found.provider;
        let models = provider::models(&way, None).map(|m| m.models).unwrap_or_default();
        // The smallest will do
        if let Provider::Agy { model } = &mut way {
            *model = models.iter().find(|m| m.ends_with("-low")).or(models.first()).cloned().unwrap_or_default();
        }
        let access = Access { name: found.name, provider: way, runs_here: false, strong: None };
        let answer = ask(&Real { access: &access, key: None }, &question, &Cancel::default());
        println!("{}: {} models, {} -> {:?}", access.name, models.len(), access.provider.model(), answer.map_err(|e| e.code));
    }
}
