use std::io::Read;

// WinGet's non-VT progress output uses powers of two even for "MB".
// Ignore all other console data, including URLs, messages and installer output.
fn bytes(value: &str, unit: &str) -> Option<u64> {
    let unit = unit.replace("iB","B");
    let exponent = ["B", "KB", "MB", "GB", "TB"].iter().position(|u| *u == unit)?;
    let value = value.replace(',', ".");
    if !value.bytes().all(|c| c.is_ascii_digit() || c == b'.') {
        return None;
    }
    let count = value.parse::<f64>().ok()? * (1u64 << (10 * exponent)) as f64;
    (count < (1u64 << 53) as f64).then(|| count.round() as u64)
}

fn parse(line: &[u8]) -> Option<(u64, u64)> {
    // Remove ANSI color sequences only, without forwarding console text.
    let mut clean = String::new();
    let mut chars = std::str::from_utf8(line).ok()?.chars();
    while let Some(c) = chars.next() {
        if c == '\x1b' {
            if chars.next()? != '[' { return None; }
            loop {
                match chars.next()? {
                    'm' => break,
                    '0'..='9' | ';' => (),
                    _ => return None,
                }
            }
        } else { clean.push(c); }
    }
    let mut fields = clean.split_whitespace();
    let bar = fields.next()?;
    if !(5..=100).contains(&bar.chars().count()) || !bar.chars().all(|c| matches!(c, '█'..='▏' | '▒' | '░' | '▓')) {
        return None;
    }
    let amount = fields.next()?;
    // A zero total marks a phase percentage, never a byte count.
    if let Some(percent) = amount.strip_suffix('%') {
        let n = percent.parse::<u64>().ok()?;
        return (n <= 100 && fields.next().is_none()).then_some((n, 0));
    }
    let done = bytes(amount, fields.next()?)?;
    if fields.next()? != "/" { return None; }
    let total = bytes(fields.next()?, fields.next()?)?;
    (fields.next().is_none() && total > 0 && done <= total).then_some((done, total))
}

pub fn observe(mut input: impl Read, mut send: impl FnMut((u64,u64))) {
    let mut buf = [0; 4096];
    let mut line = Vec::new();
    let mut last = None;
    while let Ok(size) = input.read(&mut buf) {
        if size == 0 { break; }
        for &byte in &buf[..size] {
            if matches!(byte, b'\r' | b'\n') {
                if line.len() < 2048 {
                    if let Some(sample) = parse(&line) {
                        if Some(sample) != last {
                            send(sample);
                            last = Some(sample);
                        }
                    }
                }
                line.clear();
            } else if line.len() < 2048 {
                line.push(byte);
            }
        }
    }
    if line.len() < 2048 {
        if let Some(sample) = parse(&line) {
            if Some(sample) != last { send(sample); }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn phase_percent_is_distinct_from_bytes() {
        assert_eq!(parse("████▌ 42%".as_bytes()), Some((42,0)));
    }

    #[test]
    fn localized_final_record() {
        let mut results = Vec::new();
        observe("\x1b[32m██░░░\x1b[0m 0,5 MiB / 1 MiB".as_bytes(), |v| results.push(v));
        assert_eq!(results, [(524288,1048576)]);
    }

    #[test]
    fn only_send_bounded_byte_records() {
        let bar = "█▒".repeat(15);
        let text = format!("{}\r{bar} 512 KB / 1.00 MB\r{bar} 512 KB / 1.00 MB\r{bar} 1 MB / 1 MB\n", "x".repeat(10000));
        let mut results = Vec::new();
        observe(text.as_bytes(), |v| results.push(v));
        assert_eq!(results, [(524288,1048576),(1048576,1048576)]);
    }

    #[test]
    fn ignore_unrecognized_units_and_messages() {
        for value in ["1 Mo / 2 Mo", "1 KB / 0 B", "2 MB / 1 MB", "112%", "1 MB / 2 MB extra"] {
            assert!(parse(format!("{} {value}", "▒".repeat(30)).as_bytes()).is_none());
        }
        assert!(parse(b"Private 1 MB / 2 MB").is_none());
    }
}
