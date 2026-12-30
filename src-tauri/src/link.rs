/// Turns `loafstack://bai/them-xe?so=4` into the hash route the page understands,
/// or nothing if any character looks out of place.
pub fn route_of(link: &str) -> Option<String> {
    if link.len() > 4000 {
        return None;
    }
    let rest = link.strip_prefix("loafstack://")?;
    let (path, query) = match rest.split_once('?') {
        Some((p, q)) => (p, Some(q)),
        None => (rest, None),
    };
    let path_ok = |c: char| c.is_ascii_alphanumeric() || c == '-' || c == '/';
    let query_ok = |c: char| c.is_ascii_alphanumeric() || "_=&.%~!+-".contains(c);
    if path.len() > 120 || !path.chars().all(path_ok) || !query.unwrap_or("").chars().all(query_ok)
    {
        return None;
    }
    let path = path.trim_end_matches('/');
    Some(match query {
        Some(q) => format!("#/{path}?{q}"),
        None => format!("#/{path}"),
    })
}

#[cfg(test)]
mod tests {
    use super::route_of;

    #[test]
    fn doi_thanh_duong_dan_trong_trang() {
        for (link, route) in [
            ("loafstack://bai/them-xe?so=4", "#/bai/them-xe?so=4"),
            (
                "loafstack://xuong?d=0_-12.5_0_0~4_0_0_1!0_1&khach=3",
                "#/xuong?d=0_-12.5_0_0~4_0_0_1!0_1&khach=3",
            ),
            ("loafstack://", "#/"),
            ("loafstack://pho/", "#/pho"),
        ] {
            assert_eq!(route_of(link).as_deref(), Some(route));
        }
    }

    #[test]
    fn tu_choi_moi_thu_la() {
        let long = format!("loafstack://{}", "a".repeat(5000));
        for bad in [
            "",
            "https://example.com",
            "loafstack://../../etc",
            "loafstack://bai/<script>",
            "loafstack://bai#x",
            "loafstack://bai?a=\"b\"",
            "loafstack://bai?a='b'",
            "loafstack://bai\n",
            long.as_str(),
        ] {
            assert_eq!(route_of(bad), None, "{bad}");
        }
    }
}
