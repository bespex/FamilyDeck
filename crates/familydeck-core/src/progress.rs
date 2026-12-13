//! Steps of long work (import, places), for the window to show what is under way. The core only
//! names the step; whoever listens (the Tauri side) passes it on. Without a listener nothing happens.

use std::sync::RwLock;

/// Gets the step as an English key for `t()` and, where it is countable, how far it is.
pub type Hook = Box<dyn Fn(&str, Option<(usize, usize)>) + Send + Sync>;

static HOOK: RwLock<Option<Hook>> = RwLock::new(None);

/// Who hears the steps; one for the whole program.
pub fn listen(hook: Hook) {
    *HOOK.write().unwrap_or_else(|e| e.into_inner()) = Some(hook);
}

/// A step begins.
pub fn step(key: &str) {
    if let Some(h) = HOOK.read().unwrap_or_else(|e| e.into_inner()).as_ref() {
        h(key, None);
    }
}

/// How far a countable step is; told about fifty times in all, so that the window is not flooded.
pub fn count(key: &str, n: usize, of: usize) {
    let every = (of / 50).max(1);
    if !n.is_multiple_of(every) && n + 1 != of {
        return;
    }
    if let Some(h) = HOOK.read().unwrap_or_else(|e| e.into_inner()).as_ref() {
        h(key, Some((n + 1, of)));
    }
}
