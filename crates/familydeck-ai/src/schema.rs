//! Reading the answer (taken over from Spex, be spex, MIT): find the JSON object in it and check it against the part of JSON Schema the
//! apps use (`type`, `properties`, `required`, `items`, `enum`, `maxItems`). Every provider is
//! checked here, also those that promise to keep to a schema.

use serde_json::Value;

/// The JSON object in an answer, also with a code fence or a sentence around it.
pub fn parse(text: &str) -> Result<Value, String> {
    for (at, _) in text.match_indices('{') {
        let mut values = serde_json::Deserializer::from_str(&text[at..]).into_iter::<Value>();
        if let Some(Ok(value @ Value::Object(_))) = values.next() {
            return Ok(value);
        }
    }
    Err("the answer holds no JSON object".into())
}

pub fn check(schema: &Value, value: &Value) -> Result<(), String> {
    at("answer", schema, value)
}

fn at(path: &str, schema: &Value, value: &Value) -> Result<(), String> {
    let fits = match schema["type"].as_str() {
        Some("object") => value.is_object(),
        Some("array") => value.is_array(),
        Some("string") => value.is_string(),
        Some("boolean") => value.is_boolean(),
        Some("integer") => value.is_i64() || value.is_u64(),
        Some("number") => value.is_number(),
        _ => true,
    };
    if !fits {
        return Err(format!("{path} is not of type {}", schema["type"]));
    }
    if let Some(allowed) = schema["enum"].as_array()
        && !allowed.contains(value)
    {
        return Err(format!("{path} is none of the allowed values"));
    }
    for name in schema["required"].as_array().into_iter().flatten() {
        let name = name.as_str().unwrap_or_default();
        if value.get(name).is_none() {
            return Err(format!("{path}.{name} is missing"));
        }
    }
    if let (Some(rules), Some(fields)) = (schema["properties"].as_object(), value.as_object()) {
        for (name, rule) in rules {
            if let Some(field) = fields.get(name) {
                at(&format!("{path}.{name}"), rule, field)?;
            }
        }
    }
    if let Some(items) = value.as_array() {
        if schema["maxItems"].as_u64().is_some_and(|max| items.len() as u64 > max) {
            return Err(format!("{path} has too many entries"));
        }
        if schema["items"].is_object() {
            for (n, item) in items.iter().enumerate() {
                at(&format!("{path}[{n}]"), &schema["items"], item)?;
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn finds_the_object_in_what_models_write_around_it() {
        let want = json!({ "a": "}{" });
        for text in [r#"{"a":"}{"}"#, "```json\n{\"a\":\"}{\"}\n```", "Here {you} are: {\"a\":\"}{\"} Bye"] {
            assert_eq!(parse(text).unwrap(), want, "{text}");
        }
        assert!(parse("no").is_err());
        assert!(parse("{\"a\": ").is_err());
    }

    #[test]
    fn checks_the_form() {
        let schema = json!({ "type": "object", "required": ["asks"], "properties": {
            "asks": { "type": "array", "maxItems": 2, "items": { "type": "string" } },
            "kind": { "enum": ["a", "b"] } } });
        assert!(check(&schema, &json!({ "asks": ["x"], "kind": "a" })).is_ok());
        for bad in [
            json!({}),
            json!({ "asks": "x" }),
            json!({ "asks": [1] }),
            json!({ "asks": ["1", "2", "3"] }),
            json!({ "asks": [], "kind": "c" }),
        ] {
            assert!(check(&schema, &bad).is_err(), "{bad}");
        }
    }
}
