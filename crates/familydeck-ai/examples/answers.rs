//! Asks the installed `claude` every request in a file and writes the answers down, for tests that
//! work on real answers (`src/ai/filter.test.ts`): only for requests without data of anybody.
//! `cargo run -p familydeck-ai --example answers -- requests.json answers.json [model]`.

use familydeck_ai::access::{Access, Provider};
use familydeck_ai::{Ask, Cancel, Real, ask, find};
use serde_json::{Value, json};
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let asks: Vec<Ask> = serde_json::from_str(&std::fs::read_to_string(&args[0]).unwrap()).unwrap();
    let mut way = find::find().into_iter().map(|f| f.provider).find(|p| matches!(p, Provider::Claude { .. })).expect("claude is not there");
    if let (Provider::Claude { model, .. }, Some(wanted)) = (&mut way, args.get(2)) {
        *model = wanted.clone();
    }
    let access = Access { name: "Claude".into(), provider: way, runs_here: false, strong: None };
    let (next, answers) = (AtomicUsize::new(0), Mutex::new(vec![Value::Null; asks.len()]));
    std::thread::scope(|s| {
        for _ in 0..6 {
            s.spawn(|| {
                while let Some((i, one)) = Some(next.fetch_add(1, Ordering::Relaxed)).and_then(|i| asks.get(i).map(|a| (i, a))) {
                    let answer = ask(&Real { access: &access, key: None }, one, &Cancel::default());
                    answers.lock().unwrap()[i] = answer.map_or_else(|e| json!({ "error": e.message }), |(v, _)| v);
                }
            });
        }
    });
    std::fs::write(&args[1], serde_json::to_string(&*answers.lock().unwrap()).unwrap()).unwrap();
}
