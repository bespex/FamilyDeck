//! Times import and dataset of a file step by step, as the window would show them, and a second
//! dataset with the places already worked out (the next opening of the project). Prints the steps'
//! keys and milliseconds only, nothing of the file: for large real files (T103).
//! `cargo run --release -p familydeck-core --example timing -- <file.ged>`

use std::sync::Mutex;
use std::time::Instant;

use familydeck_core::{db, import, progress, query};

fn main() {
    let file = std::env::args().nth(1).expect("usage: timing <file.ged>");
    let bytes = std::fs::read(file).unwrap();
    // The time since the last step, told when the next begins
    let last: &'static Mutex<(String, Instant)> = Box::leak(Box::new(Mutex::new((String::from("start"), Instant::now()))));
    progress::listen(Box::new(move |key, count, _| {
        if count.is_some() {
            return;
        }
        let mut l = last.lock().unwrap();
        println!("{:>8} ms  {}", l.1.elapsed().as_millis(), l.0);
        *l = (key.to_string(), Instant::now());
    }));
    let end = |what: &str| {
        let mut l = last.lock().unwrap();
        println!("{:>8} ms  {}\n--- {what}", l.1.elapsed().as_millis(), l.0);
        *l = (String::from("start"), Instant::now());
    };
    let mut conn = db::memory().unwrap();
    import::first(&mut conn, &bytes, "file.ged", None).unwrap();
    end("import");
    let d = query::dataset(&conn).unwrap();
    end("dataset, first opening");
    let t = Instant::now();
    let json = serde_json::to_string(&d).unwrap();
    println!("{:>8} ms  to JSON ({} MB)", t.elapsed().as_millis(), json.len() / 1_000_000);
    query::dataset(&conn).unwrap();
    end("dataset, next opening");
}
