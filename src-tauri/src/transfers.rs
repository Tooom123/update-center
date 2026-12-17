use std::io::Read;

// WinGet's non-VT progress output uses powers of two even for "MB".
// Ignore all other console data, including URLs, messages and installer output.
fn bytes(value: &str, unit: &str) -> Option<u64> {
    let exponent = ["B", "KB", "MB", "GB", "TB"].iter().position(|u| *u == unit)?;
    if !value.bytes().all(|c| c.is_ascii_digit() || c == b'.') {
        return None;
    }
    let count = value.parse::<f64>().ok()? * (1u64 << (10 * exponent)) as f64;
    (count < (1u64 << 53) as f64).then(|| count.round() as u64)
}

fn parse(line: &[u8]) -> Option<(u64, u64)> {
    let mut fields = std::str::from_utf8(line).ok()?.split_whitespace();
    let bar = fields.next()?;
    if bar.chars().count() != 30 || !bar.chars().all(|c| matches!(c, '█' | '▒')) {
        return None;
    }
    let done = bytes(fields.next()?, fields.next()?)?;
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
                if line.len() < 256 {
                    if let Some(sample) = parse(&line) {
                        if Some(sample) != last {
                            send(sample);
                            last = Some(sample);
                        }
                    }
                }
                line.clear();
            } else if line.len() < 256 {
                line.push(byte);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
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
        for value in ["1 Mo / 2 Mo", "1 KB / 0 B", "2 MB / 1 MB", "12%", "1 MB / 2 MB extra"] {
            assert!(parse(format!("{} {value}", "▒".repeat(30)).as_bytes()).is_none());
        }
        assert!(parse(b"Private 1 MB / 2 MB").is_none());
    }
}
