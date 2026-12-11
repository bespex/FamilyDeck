//! How the window gets the files it shows: by the number of a medium in the open project, never by a
//! path (`familydeck-file://localhost/m/<generation>/<id>/<name>`, its preview under `/t/<generation>/<id>`). Tauri's asset protocol could not
//! take back what it had once allowed, so the folders of all projects opened in one session stayed
//! readable; here the core decides per request, and an address of an earlier project leads nowhere.

use familydeck_core::media::{percent_decode, stays_inside};
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use tauri::http::{Response, StatusCode, header};

pub const SCHEME: &str = "familydeck-file";

/// More than this is not sent in one answer to a request for a part (sound and video ask in parts).
const PART: u64 = 4 * 1024 * 1024;

/// What an address asks for.
#[derive(Debug, PartialEq, Eq)]
pub struct Wanted {
    /// The small preview, not the file (`thumbs.rs` in the core).
    pub preview: bool,
    /// Counts the times a project was read; an address made for another reading is stale.
    pub generation: u64,
    pub id: usize,
    /// The file name of the medium, or a path beside it (pictures and styles of a saved page).
    pub rest: String,
}

/// `/m/<generation>/<id>/<rest>` or `/t/<generation>/<id>`, percent-decoded.
pub fn parse(path: &str) -> Option<Wanted> {
    let (preview, tail) = match path.strip_prefix("/m/") {
        Some(t) => (false, t),
        None => (true, path.strip_prefix("/t/")?),
    };
    let mut parts = tail.splitn(3, '/');
    let generation = parts.next()?.parse().ok()?;
    let id = parts.next()?.parse().ok()?;
    let rest = if preview { String::new() } else { percent_decode(parts.next().unwrap_or("")) };
    Some(Wanted { preview, generation, id, rest })
}

/// The file an address means: the medium itself, or a file beside it that a saved HTML page names
/// with a relative address. Beside it means downwards from its folder and inside the project folder;
/// nothing else on the disk can be asked for.
pub fn target(medium: &Path, rest: &str, project: &Path) -> Option<PathBuf> {
    let own = medium.file_name().is_some_and(|n| n.to_string_lossy() == rest);
    if rest.is_empty() || own {
        return Some(medium.to_path_buf());
    }
    if !stays_inside(rest) {
        return None;
    }
    let file = medium.parent()?.join(rest).canonicalize().ok()?;
    let project = project.canonicalize().ok()?;
    (file.starts_with(project) && file.is_file()).then_some(file)
}

pub fn mime(path: &Path) -> &'static str {
    let ext = path.extension().and_then(|e| e.to_str()).map(str::to_ascii_lowercase);
    match ext.as_deref() {
        Some("jpg" | "jpeg") => "image/jpeg",
        Some("png") => "image/png",
        Some("gif") => "image/gif",
        Some("webp") => "image/webp",
        Some("bmp") => "image/bmp",
        Some("svg") => "image/svg+xml",
        Some("avif") => "image/avif",
        Some("pdf") => "application/pdf",
        Some("html" | "htm") => "text/html",
        Some("css") => "text/css",
        Some("txt" | "md" | "csv" | "ged") => "text/plain",
        Some("xml") => "application/xml",
        Some("json") => "application/json",
        Some("mp3") => "audio/mpeg",
        Some("wav") => "audio/wav",
        Some("ogg") => "audio/ogg",
        Some("m4a") => "audio/mp4",
        Some("flac") => "audio/flac",
        Some("mp4") => "video/mp4",
        Some("webm") => "video/webm",
        Some("mov") => "video/quicktime",
        Some("mkv") => "video/x-matroska",
        _ => "application/octet-stream",
    }
}

/// `bytes=a-b`, `bytes=a-` or `bytes=-n` within a file of `len` bytes: first and last byte.
fn range(text: &str, len: u64) -> Option<(u64, u64)> {
    let (a, b) = text.trim().strip_prefix("bytes=")?.split_once('-')?;
    if len == 0 || b.contains(',') {
        return None;
    }
    let (first, last) = match (a.trim(), b.trim()) {
        ("", n) => (len.saturating_sub(n.parse::<u64>().ok()?), len - 1),
        (a, "") => (a.parse().ok()?, len - 1),
        (a, b) => (a.parse().ok()?, b.parse::<u64>().ok()?.min(len - 1)),
    };
    (first <= last && first < len).then_some((first, last.min(first + PART - 1)))
}

pub fn status(code: StatusCode) -> Response<Vec<u8>> {
    Response::builder().status(code).header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*").body(Vec::new()).expect("a response without a body")
}

/// The file as an answer; with `Range` only the part asked for.
pub fn serve(file: &Path, wanted: Option<&str>) -> Response<Vec<u8>> {
    let Ok(mut f) = std::fs::File::open(file) else { return status(StatusCode::NOT_FOUND) };
    let len = f.metadata().map(|m| m.len()).unwrap_or(0);
    let base = Response::builder()
        .header(header::CONTENT_TYPE, mime(file))
        // The page reads PDF, text and HTML with fetch, and it has another origin than this scheme
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .header(header::ACCEPT_RANGES, "bytes")
        .header("X-Content-Type-Options", "nosniff")
        // Should a saved page ever be opened as a page of its own: no scripts, nothing from the net
        .header("Content-Security-Policy", "sandbox; default-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'")
        // The address changes with every reading of the project, so a memory of an hour is safe
        .header(header::CACHE_CONTROL, "private, max-age=3600");
    let mut body = Vec::new();
    let done = match wanted.map(|w| range(w, len)) {
        Some(None) => {
            return Response::builder()
                .status(StatusCode::RANGE_NOT_SATISFIABLE)
                .header(header::CONTENT_RANGE, format!("bytes */{len}"))
                .body(body)
                .expect("a response without a body");
        }
        Some(Some((first, last))) => {
            let read = f.seek(SeekFrom::Start(first)).and_then(|_| f.take(last - first + 1).read_to_end(&mut body));
            read.map(|_| base.status(StatusCode::PARTIAL_CONTENT).header(header::CONTENT_RANGE, format!("bytes {first}-{last}/{len}")))
        }
        None => f.read_to_end(&mut body).map(|_| base.status(StatusCode::OK)),
    };
    match done {
        Ok(builder) => builder.body(body).unwrap_or_else(|_| status(StatusCode::INTERNAL_SERVER_ERROR)),
        Err(_) => status(StatusCode::NOT_FOUND),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn addresses() {
        assert_eq!(
            parse("/m/3/17/Taufe%201871.jpg"),
            Some(Wanted { preview: false, generation: 3, id: 17, rest: "Taufe 1871.jpg".into() })
        );
        assert_eq!(parse("/t/3/17"), Some(Wanted { preview: true, generation: 3, id: 17, rest: String::new() }));
        assert_eq!(parse("/m/3/17/Seite_files/bild.png").unwrap().rest, "Seite_files/bild.png");
        assert_eq!(parse("/m/3/17").unwrap().rest, "");
        assert_eq!(parse("/home/x/a.jpg"), None);
        assert_eq!(parse("/m/x/1/a.jpg"), None);
    }

    #[test]
    fn only_the_medium_and_files_beside_it_inside_the_project() {
        let root = tempfile::tempdir().unwrap();
        let project = root.path().join("Projekt");
        fs::create_dir_all(project.join("Medien/Seite_files")).unwrap();
        fs::write(project.join("Medien/Seite.html"), b"x").unwrap();
        fs::write(project.join("Medien/Seite_files/bild.png"), b"x").unwrap();
        fs::write(root.path().join("geheim.txt"), b"x").unwrap();
        let page = project.join("Medien/Seite.html");

        assert_eq!(target(&page, "Seite.html", &project), Some(page.clone()));
        assert!(target(&page, "Seite_files/bild.png", &project).unwrap().ends_with("Seite_files/bild.png"));
        // Not upwards, not by an absolute path, not what is not there
        assert_eq!(target(&page, "../../geheim.txt", &project), None);
        assert_eq!(target(&page, "/etc/passwd", &project), None);
        assert_eq!(target(&page, "fehlt.png", &project), None);
        // A medium outside the project is served itself, its neighbours are not
        let outside = root.path().join("geheim.txt");
        fs::write(root.path().join("daneben.txt"), b"x").unwrap();
        assert_eq!(target(&outside, "geheim.txt", &project), Some(outside.clone()));
        assert_eq!(target(&outside, "daneben.txt", &project), None);
        // A link out of the project folder does not lead out of it
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(root.path().join("geheim.txt"), project.join("Medien/link.txt")).unwrap();
            assert_eq!(target(&page, "link.txt", &project), None);
        }
    }

    #[test]
    fn whole_files_and_parts() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("a.TXT");
        fs::write(&file, b"0123456789").unwrap();
        let all = serve(&file, None);
        assert_eq!(
            (all.status(), all.body().as_slice(), all.headers()[header::CONTENT_TYPE].to_str().unwrap()),
            (StatusCode::OK, &b"0123456789"[..], "text/plain")
        );
        let part = serve(&file, Some("bytes=2-4"));
        assert_eq!((part.status(), part.body().as_slice()), (StatusCode::PARTIAL_CONTENT, &b"234"[..]));
        assert_eq!(part.headers()[header::CONTENT_RANGE], "bytes 2-4/10");
        assert_eq!(serve(&file, Some("bytes=7-")).body().as_slice(), b"789");
        assert_eq!(serve(&file, Some("bytes=-3")).body().as_slice(), b"789");
        assert_eq!(serve(&file, Some("bytes=5-99")).body().as_slice(), b"56789");
        assert_eq!(serve(&file, Some("bytes=20-30")).status(), StatusCode::RANGE_NOT_SATISFIABLE);
        assert_eq!(serve(&dir.path().join("fehlt"), None).status(), StatusCode::NOT_FOUND);
    }
}
