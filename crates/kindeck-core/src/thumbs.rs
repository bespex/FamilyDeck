//! Small pictures for the media view (docs/gedcom.md, section 6). The originals of a family archive are
//! scans of several megabytes each; a wall of hundreds of them would make the window decode gigabytes.
//! A preview is made once and kept in the cache of this computer, never in the project folder: it can
//! always be made again, and the project stays as the user arranged it.

use crate::{Error, Result};
use image::{DynamicImage, ImageDecoder, ImageReader, Limits};
use sha2::{Digest, Sha256};
use std::io::Cursor;
use std::path::{Path, PathBuf};
use std::sync::{Condvar, Mutex};
use std::time::UNIX_EPOCH;

/// The longer side of a preview in pixels: sharp on a tile of about 200 points at twice the density.
pub const SIZE: u32 = 400;
/// A preview handed in by the window (the first page of a PDF) is a small PNG, never more.
const STORED_MAX: usize = 4 * 1024 * 1024;
/// Decoding a large scan takes a lot of memory for a moment; never more at once than this.
const MEMORY: u64 = 768 * 1024 * 1024;

/// The name of a file's preview: its path, size, change time and the preview size. A changed file gets
/// a new preview; the old one is left for a later clean-up of the cache.
pub fn key(file: &Path) -> Option<String> {
    let m = file.metadata().ok()?;
    let changed = m.modified().ok()?.duration_since(UNIX_EPOCH).ok()?.as_nanos();
    let mut h = Sha256::new();
    h.update(file.to_string_lossy().as_bytes());
    h.update(format!("\0{}\0{changed}\0{SIZE}", m.len()).as_bytes());
    Some(h.finalize().iter().take(16).map(|b| format!("{b:02x}")).collect())
}

/// The preview made earlier, if there is one.
pub fn cached(cache: &Path, file: &Path) -> Option<PathBuf> {
    let k = key(file)?;
    ["jpg", "png"].iter().map(|ext| cache.join(format!("{k}.{ext}"))).find(|p| p.is_file())
}

/// The preview of a picture: from the cache, or made now.
pub fn picture(cache: &Path, file: &Path) -> Result<PathBuf> {
    if let Some(p) = cached(cache, file) {
        return Ok(p);
    }
    let k = key(file).ok_or_else(|| missing(file))?;
    let img = {
        let _turn = Turn::take();
        let mut r = ImageReader::open(file)?.with_guessed_format()?;
        let mut limits = Limits::default();
        limits.max_alloc = Some(MEMORY);
        r.limits(limits);
        let mut dec = r.into_decoder().map_err(bad)?;
        // Cameras store the picture as taken and say how to turn it; the window turns the original
        let turn = dec.orientation().map_err(bad)?;
        let mut img = DynamicImage::from_decoder(dec).map_err(bad)?;
        img.apply_orientation(turn);
        img.thumbnail(SIZE, SIZE)
    };
    // JPEG has no transparency: a picture with some stays PNG, all others become a small JPEG
    let (ext, bytes) = if img.color().has_alpha() {
        let mut out = Cursor::new(Vec::new());
        img.write_to(&mut out, image::ImageFormat::Png).map_err(bad)?;
        ("png", out.into_inner())
    } else {
        let mut out = Vec::new();
        image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, 82).encode_image(&img.to_rgb8()).map_err(bad)?;
        ("jpg", out)
    };
    write(cache, &format!("{k}.{ext}"), &bytes)
}

/// Keeps a preview the window drew (the first page of a PDF, which only pdf.js in the window reads).
pub fn store(cache: &Path, file: &Path, png: &[u8]) -> Result<PathBuf> {
    if png.len() > STORED_MAX || !png.starts_with(b"\x89PNG\r\n\x1a\n") {
        return Err(Error::Io(std::io::Error::new(std::io::ErrorKind::InvalidData, "Not a preview")));
    }
    let k = key(file).ok_or_else(|| missing(file))?;
    write(cache, &format!("{k}.png"), png)
}

/// Written beside and then renamed, so a window asking at the same moment never gets half a file.
fn write(cache: &Path, name: &str, bytes: &[u8]) -> Result<PathBuf> {
    std::fs::create_dir_all(cache)?;
    let to = cache.join(name);
    let tmp = cache.join(format!(".{name}.{}", std::process::id()));
    std::fs::write(&tmp, bytes)?;
    std::fs::rename(&tmp, &to)?;
    Ok(to)
}

fn missing(file: &Path) -> Error {
    Error::Io(std::io::Error::new(std::io::ErrorKind::NotFound, file.display().to_string()))
}

fn bad(e: image::ImageError) -> Error {
    Error::Io(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))
}

/// The window asks for every visible tile at once; at most as many pictures as the computer has cores
/// (and no more than four) are decoded at the same time, the others wait their turn.
struct Turn;

static TURNS: (Mutex<usize>, Condvar) = (Mutex::new(0), Condvar::new());

impl Turn {
    fn take() -> Turn {
        let most = std::thread::available_parallelism().map_or(2, |n| n.get()).clamp(1, 4);
        let mut busy = TURNS.0.lock().unwrap_or_else(|e| e.into_inner());
        while *busy >= most {
            busy = TURNS.1.wait(busy).unwrap_or_else(|e| e.into_inner());
        }
        *busy += 1;
        Turn
    }
}

impl Drop for Turn {
    fn drop(&mut self) {
        *TURNS.0.lock().unwrap_or_else(|e| e.into_inner()) -= 1;
        TURNS.1.notify_one();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::{Rgb, RgbImage, Rgba, RgbaImage};

    #[test]
    fn small_pictures_are_made_once_and_kept() {
        let dir = tempfile::tempdir().unwrap();
        let cache = dir.path().join("cache");
        let file = dir.path().join("Scan.JPG");
        RgbImage::from_pixel(2400, 1600, Rgb([120, 90, 60])).save_with_format(&file, image::ImageFormat::Jpeg).unwrap();

        let p = picture(&cache, &file).unwrap();
        assert_eq!(p.extension().unwrap(), "jpg");
        let small = image::open(&p).unwrap();
        assert_eq!((small.width(), small.height()), (400, 267));
        // Kept: the second time it comes from the cache
        let made = p.metadata().unwrap().modified().unwrap();
        assert_eq!(picture(&cache, &file).unwrap(), p);
        assert_eq!(p.metadata().unwrap().modified().unwrap(), made);
        // A changed file gets a new preview
        RgbImage::from_pixel(800, 1600, Rgb([1, 2, 3])).save_with_format(&file, image::ImageFormat::Jpeg).unwrap();
        let again = picture(&cache, &file).unwrap();
        let small = image::open(&again).unwrap();
        assert_eq!((small.width(), small.height()), (200, 400));

        // Transparent pictures stay PNG
        let png = dir.path().join("Wappen.png");
        RgbaImage::from_pixel(50, 40, Rgba([0, 0, 0, 0])).save(&png).unwrap();
        assert_eq!(picture(&cache, &png).unwrap().extension().unwrap(), "png");

        // Not a picture: an error, not a crash
        let txt = dir.path().join("kein-bild.jpg");
        std::fs::write(&txt, b"nur Text").unwrap();
        assert!(picture(&cache, &txt).is_err());
    }

    #[test]
    fn stored_previews_must_be_png() {
        let dir = tempfile::tempdir().unwrap();
        let pdf = dir.path().join("Urkunde.pdf");
        std::fs::write(&pdf, b"%PDF-1.4").unwrap();
        assert!(store(dir.path(), &pdf, b"<script>").is_err());
        let mut png = Cursor::new(Vec::new());
        RgbImage::new(4, 4).write_to(&mut png, image::ImageFormat::Png).unwrap();
        let p = store(&dir.path().join("c"), &pdf, png.get_ref()).unwrap();
        assert_eq!(cached(&dir.path().join("c"), &pdf), Some(p));
    }
}
