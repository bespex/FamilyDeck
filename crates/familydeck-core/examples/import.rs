//! Imports a file into a database in memory and prints what was written, as counts only: for real
//! files. Nothing is written to disk. `cargo run -p familydeck-core --example import -- <file.ged>`

use familydeck_core::{db, import};

fn main() {
    let file = std::env::args().nth(1).expect("usage: import <file.ged>");
    let bytes = std::fs::read(file).unwrap();
    let mut conn = db::memory().unwrap();
    let info = import::first(&mut conn, &bytes, "file.ged", None).unwrap();
    println!("{} ms, {:?}", info.millis, info.counts);
    let one = |sql: &str| -> String { conn.query_row(sql, [], |r| r.get::<_, Option<String>>(0)).unwrap().unwrap_or_default() };
    println!(
        "entities: {}",
        one("SELECT group_concat(kind || ' ' || n, ', ') FROM (SELECT kind, count(*) n FROM entity GROUP BY kind ORDER BY kind)")
    );
    println!(
        "keys: {}",
        one("SELECT group_concat(kind || ' ' || n, ', ') FROM (SELECT kind, count(*) n FROM entity_key GROUP BY kind ORDER BY kind)")
    );
    println!(
        "keys shared by several entities: {}",
        one(
            "SELECT group_concat(kind || ' ' || n, ', ') FROM (SELECT kind, count(*) n FROM (SELECT kind, value FROM entity_key GROUP BY kind, value HAVING count(*) > 1) GROUP BY kind)"
        )
    );
    println!(
        "people without a name: {}",
        one("SELECT cast(count(*) AS TEXT) FROM imp_person p WHERE NOT EXISTS (SELECT 1 FROM imp_name n WHERE n.person = p.id)")
    );
    println!(
        "events by kind: {}",
        one("SELECT group_concat(kind || ' ' || n, ', ') FROM (SELECT kind, count(*) n FROM imp_event GROUP BY kind ORDER BY n DESC)")
    );
    println!(
        "events with a day: {}, with a place: {}",
        one("SELECT cast(count(*) AS TEXT) FROM imp_event WHERE date_from IS NOT NULL"),
        one("SELECT cast(count(*) AS TEXT) FROM imp_event WHERE place IS NOT NULL")
    );
    println!("years: {}", one("SELECT (min(date_from) / 10000) || ' to ' || (max(date_to) / 10000) FROM imp_event"));
    println!("database: {} kB", one("SELECT cast(page_count * page_size / 1024 AS TEXT) FROM pragma_page_count(), pragma_page_size()"));
}
