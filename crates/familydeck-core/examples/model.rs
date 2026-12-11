//! What the meaning layer makes of a file, as counts and tag paths only (no names, no values): for
//! real files. `cargo run -p familydeck-core --example model -- <file.ged>`

use familydeck_core::gedcom;
use familydeck_core::model::{Citation, Event};
use std::collections::BTreeMap;

fn main() {
    let file = std::env::args().nth(1).expect("usage: model <file.ged>");
    let doc = gedcom::read(&std::fs::read(file).unwrap());
    let t = gedcom::interpret(&doc);

    let events: Vec<&Event> = t.people.iter().flat_map(|p| &p.events).chain(t.families.iter().flat_map(|f| &f.events)).collect();
    let mut kinds: BTreeMap<String, [usize; 4]> = BTreeMap::new();
    for e in &events {
        let k = kinds.entry(format!("{:?}", e.kind)).or_default();
        k[0] += 1;
        k[1] += usize::from(e.date.is_some());
        k[2] += usize::from(e.place.is_some());
        k[3] += usize::from(e.value.is_some());
    }
    let citations: Vec<&Citation> = t
        .people
        .iter()
        .flat_map(|p| p.citations.iter().chain(p.names.iter().flat_map(|n| &n.citations)).chain(p.events.iter().flat_map(|e| &e.citations)))
        .chain(t.families.iter().flat_map(|f| f.citations.iter().chain(f.events.iter().flat_map(|e| &e.citations))))
        .collect();
    let mut external: BTreeMap<String, usize> = BTreeMap::new();
    for x in citations
        .iter()
        .flat_map(|c| &c.external)
        .chain(t.sources.iter().flat_map(|s| &s.external))
        .chain(t.media.iter().flat_map(|m| &m.external))
    {
        *external.entry(format!("{}{}", x.kind, if x.url.is_some() { " +url" } else { "" })).or_default() += 1;
    }
    let count = |f: &dyn Fn(&familydeck_core::model::Person) -> usize| t.people.iter().map(f).sum::<usize>();

    println!(
        "people {}, families {}, sources {}, repositories {}, media {}, tags {}",
        t.people.len(),
        t.families.len(),
        t.sources.len(),
        t.repositories.len(),
        t.media.len(),
        t.tags.len()
    );
    println!(
        "names {}, with surname {}, people with key {}, tags at people {}, links {}, notes {}, media links {} (primary {}, cropped {})",
        count(&|p| p.names.len()),
        count(&|p| p.names.iter().filter(|n| n.surname.is_some()).count()),
        t.people.iter().filter(|p| !p.keys.is_empty()).count(),
        count(&|p| p.tags.len()),
        count(&|p| p.links.len()),
        count(&|p| p.notes.len()),
        count(&|p| p.media.len()),
        count(&|p| p.media.iter().filter(|m| m.primary).count()),
        count(&|p| p.media.iter().filter(|m| m.crop.is_some()).count()),
    );
    println!(
        "children {}, with a relation {}, child-of {}, partner-in {}, families with relation {}",
        t.families.iter().map(|f| f.children.len()).sum::<usize>(),
        t.families.iter().flat_map(|f| &f.children).filter(|c| c.to_father.is_some() || c.to_mother.is_some()).count(),
        count(&|p| p.child_of.len()),
        count(&|p| p.partner_in.len()),
        t.families.iter().filter(|f| f.relation.is_some()).count(),
    );
    println!("events {} (kind: all / dated / with place / with value)", events.len());
    for (k, n) in &kinds {
        println!("  {k:<16} {:>5} {:>5} {:>5} {:>5}", n[0], n[1], n[2], n[3]);
    }
    println!(
        "citations {}: with source {}, in place {}, page {}, quotes {}, urls {}, media {}",
        citations.len(),
        citations.iter().filter(|c| c.source.is_some()).count(),
        citations.iter().filter(|c| c.text.is_some()).count(),
        citations.iter().filter(|c| c.page.is_some()).count(),
        citations.iter().map(|c| c.quotes.len()).sum::<usize>(),
        citations.iter().map(|c| c.urls.len()).sum::<usize>(),
        citations.iter().map(|c| c.media.len()).sum::<usize>(),
    );
    println!("external {external:?}");
    let files: Vec<_> = t.media.iter().flat_map(|m| &m.files).collect();
    println!(
        "media files {}: with form {}, kind {}, size {}, title {}; media with description {}, date {}, url {}",
        files.len(),
        files.iter().filter(|f| f.form.is_some()).count(),
        files.iter().filter(|f| f.kind.is_some()).count(),
        files.iter().filter(|f| f.width.is_some()).count(),
        files.iter().filter(|f| f.title.is_some()).count(),
        t.media.iter().filter(|m| m.description.is_some()).count(),
        t.media.iter().filter(|m| m.date.is_some()).count(),
        t.media.iter().filter(|m| m.url.is_some()).count(),
    );
    println!(
        "tags with category {}, sources with repository {}",
        t.tags.iter().filter(|x| x.category.is_some()).count(),
        t.sources.iter().filter(|s| s.repository.is_some()).count()
    );
    println!("kept {} lines in {} paths: {:?}", t.reading.kept.values().sum::<usize>(), t.reading.kept.len(), t.reading.kept);
    println!("UNKNOWN {} lines in {} paths: {:?}", t.reading.unknown.values().sum::<usize>(), t.reading.unknown.len(), t.reading.unknown);
}
