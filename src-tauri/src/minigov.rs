//! Where the Mini-GOV is downloaded (docs/orte.md, section 9). Its page is a cloud folder of some 300
//! files, extracts and several years among them, where nobody finds the right one. So FamilyDeck asks
//! the folder for its list and has the browser download the newest whole file. The download stays the
//! user's (D23); only on their click, and nothing of theirs goes along.

use std::time::Duration;

/// The address genealogy.net names; it leads on to the folder.
const PAGE: &str = "http://www.genealogy.net/gov/minigov/";
/// The folder behind it, as a public share that lists itself (WebDAV).
const FILES: &str = "https://cloud.team.genealogy.net/public.php/dav/files/pYTECjz324SkgCP/";

#[tauri::command]
pub fn open_gov_page() -> Result<(), String> {
    tauri_plugin_opener::open_url(PAGE, None::<&str>).map_err(|e| e.to_string())
}

/// `false`: the newest file could not be had (folder moved, no network), the page was opened instead.
#[tauri::command(async)]
pub fn download_gov() -> Result<bool, String> {
    let Some(name) = list().as_deref().and_then(newest) else {
        open_gov_page()?;
        return Ok(false);
    };
    tauri_plugin_opener::open_url(format!("{FILES}{name}"), None::<&str>).map_err(|e| e.to_string())?;
    Ok(true)
}

fn list() -> Option<String> {
    let agent: ureq::Agent =
        ureq::Agent::config_builder().allow_non_standard_methods(true).timeout_global(Some(Duration::from_secs(10))).build().into();
    let request = ureq::http::Request::builder().method("PROPFIND").uri(FILES).header("Depth", "1").body(()).ok()?;
    agent.run(request).ok()?.body_mut().read_to_string().ok()
}

/// The newest whole file in the list: `gov-data_<date>_<time>.zip`, not an extract by country
/// (`gov-data_PL_…`) or the names (`gov-data-names_…`). The name is built from digits only, so that
/// the list cannot have any other address opened.
fn newest(list: &str) -> Option<String> {
    let digits = |s: &str, n: usize| s.len() == n && s.bytes().all(|b| b.is_ascii_digit());
    list.split("gov-data_")
        .skip(1)
        .filter_map(|rest| {
            let (stamp, _) = rest.split_once(".zip")?;
            let (date, time) = stamp.split_once('_')?;
            (digits(date, 8) && digits(time, 6)).then_some(stamp)
        })
        .max()
        .map(|stamp| format!("gov-data_{stamp}.zip"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_newest_whole_file_is_taken() {
        let list = "<d:href>/x/gov-data_20240101_065221.zip</d:href><d:href>/x/gov-data_20251122_123356.zip</d:href>\
                    <d:href>/x/gov-data_USA_20260101_000000.zip</d:href><d:href>/x/gov-data-names_20260101_000000.zip</d:href>\
                    <d:href>/x/gov-data_20240601_065219.zip</d:href>";
        assert_eq!(newest(list).as_deref(), Some("gov-data_20251122_123356.zip"));
        assert_eq!(newest("<html>moved</html>"), None);
    }

    /// Asks genealogy.net: `cargo test -p familydeck the_folder -- --ignored`
    #[test]
    #[ignore = "network"]
    fn the_folder_answers() {
        assert!(list().as_deref().and_then(newest).is_some());
    }
}
