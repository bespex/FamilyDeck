//! Steps of long work (import, places), for the window to show what is under way. The core only
//! names the step; whoever listens (the Tauri side) passes it on. Without a listener nothing happens.

use std::sync::RwLock;

/// Gets the step as an English key for `t()`, where it is countable how far it is, and where it
/// tells how well it goes a tally: counts by an English key ("sure" places, "lost" letters).
pub type Hook = Box<dyn Fn(&str, Option<(usize, usize)>, &[(&str, usize)]) + Send + Sync>;

static HOOK: RwLock<Option<Hook>> = RwLock::new(None);

/// Who hears the steps; one for the whole program.
pub fn listen(hook: Hook) {
    *HOOK.write().unwrap_or_else(|e| e.into_inner()) = Some(hook);
}

/// A step begins.
pub fn step(key: &str) {
    if let Some(h) = HOOK.read().unwrap_or_else(|e| e.into_inner()).as_ref() {
        h(key, None, &[]);
    }
}

/// A step begins, and what is known of its quality already.
pub fn step_with(key: &str, tally: &[(&str, usize)]) {
    if let Some(h) = HOOK.read().unwrap_or_else(|e| e.into_inner()).as_ref() {
        h(key, None, tally);
    }
}

/// How far a countable step is; told about fifty times in all, so that the window is not flooded.
pub fn count(key: &str, n: usize, of: usize) {
    count_with(key, n, of, Vec::new);
}

/// How far a countable step is and how well it goes; the tally is made only when it is told.
pub fn count_with<'a>(key: &str, n: usize, of: usize, tally: impl FnOnce() -> Vec<(&'a str, usize)>) {
    let every = (of / 50).max(1);
    if !n.is_multiple_of(every) && n + 1 != of {
        return;
    }
    if let Some(h) = HOOK.read().unwrap_or_else(|e| e.into_inner()).as_ref() {
        h(key, Some((n + 1, of)), &tally());
    }
}
