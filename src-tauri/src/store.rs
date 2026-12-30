use std::{fs, io, path::Path, time::UNIX_EPOCH};

/// Learning progress is text; anything bigger than this is not ours.
const LIMIT: usize = 8 * 1024 * 1024;

/// The saved progress and when it was written, in milliseconds, if it still reads as JSON.
pub fn read(file: &Path) -> Option<(String, u64)> {
    let text = fs::read_to_string(file).ok()?;
    serde_json::from_str::<serde_json::Value>(&text).ok()?;
    let written = fs::metadata(file).ok()?.modified().ok()?;
    let at = written.duration_since(UNIX_EPOCH).ok()?.as_millis() as u64;
    Some((text, at))
}

/// Writes next to the old file first, so that a power cut never leaves half a file.
pub fn write(file: &Path, text: &str) -> io::Result<()> {
    let bad = |why: &str| io::Error::new(io::ErrorKind::InvalidInput, why.to_string());
    if text.len() > LIMIT {
        return Err(bad("quá lớn"));
    }
    serde_json::from_str::<serde_json::Value>(text).map_err(|_| bad("không phải JSON"))?;
    if let Some(dir) = file.parent() {
        fs::create_dir_all(dir)?;
    }
    let next = file.with_extension("json.moi");
    fs::write(&next, text)?;
    fs::rename(&next, file)
}

/// Keeps a suggested file name to plain characters.
pub fn plain_name(name: &str) -> String {
    let clean: String = name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || "-_.".contains(*c))
        .take(80)
        .collect();
    let clean = clean.trim_start_matches('.').to_string();
    if clean.is_empty() {
        "loafstack.txt".into()
    } else {
        clean
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn luu_roi_doc_lai_va_tu_choi_tep_hong() {
        let dir = std::env::temp_dir().join(format!("loafstack-test-{}", std::process::id()));
        let file = dir.join("sau/progress.json");
        let text = || read(&file).map(|(text, _)| text);
        assert_eq!(text(), None);
        write(&file, r#"{"state":{"ghi":"chép"}}"#).unwrap();
        assert_eq!(text(), Some(r#"{"state":{"ghi":"chép"}}"#.into()));
        assert!(write(&file, "không phải json").is_err());
        assert!(write(&file, &format!("\"{}\"", "a".repeat(LIMIT))).is_err());
        assert_eq!(text(), Some(r#"{"state":{"ghi":"chép"}}"#.into()));
        fs::write(&file, "{hỏng").unwrap();
        assert_eq!(text(), None);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn ten_tep_khong_ra_khoi_thu_muc() {
        assert_eq!(
            plain_name("tien-do-loafstack.json"),
            "tien-do-loafstack.json"
        );
        assert_eq!(plain_name("../../etc/passwd"), "etcpasswd");
        assert_eq!(plain_name("///"), "loafstack.txt");
    }
}
