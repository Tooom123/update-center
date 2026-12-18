use std::io::Read;

// Protocol from upgrade.ps1 only. Never forward diagnostics, paths or URLs.
// Zero total means an installer phase. A zero reading there is indeterminate.
fn parse(line: &[u8]) -> Option<(u64, u64)> {
    let mut fields = std::str::from_utf8(line).ok()?.split_ascii_whitespace();
    let sample = match fields.next()? {
        "bytes" => {
            let done = fields.next()?.parse::<u64>().ok()?;
            let total = fields.next()?.parse::<u64>().ok()?;
            if total == 0 || done > total || total >= (1 << 53) { return None; }
            (done, total)
        }
        "install" | "percent" => {
            let n = fields.next()?.parse::<i32>().ok()?;
            if !(-1..=100).contains(&n) { return None; }
            (n.max(0) as u64, 0)
        }
        _ => return None,
    };
    fields.next().is_none().then_some(sample)
}

pub fn observe(mut input: impl Read, mut send: impl FnMut((u64,u64))) {
    let mut buf = [0; 4096];
    let mut line = Vec::new();
    let mut last = None;
    while let Ok(size) = input.read(&mut buf) {
        if size == 0 { break; }
        for &byte in &buf[..size] {
            if matches!(byte, b'\r' | b'\n') {
                if line.len() < 80 {
                    if let Some(sample) = parse(&line) {
                        if Some(sample) != last {
                            send(sample);
                            last = Some(sample);
                        }
                    }
                }
                line.clear();
            } else if line.len() < 80 {
                line.push(byte);
            }
        }
    }
}

#[test]
fn stream_only_valid_phase_changes_and_byte_counts() {
    let mut result = Vec::new();
    let records = format!("{}\nbytes 13107200 26214400\r\nbytes 13107200 26214400\ninstall -1\ninstall 42\n", "x".repeat(9000));
    observe(records.as_bytes(), |v| result.push(v));
    assert_eq!(result, [(13107200,26214400),(0,0),(42,0)]);
}

#[test]
fn reject_invalid_samples_and_private_text() {
    for record in ["bytes 1 0","bytes 3 2","install 101","install -2","bytes 0 42 extra","secret"] {
        assert!(parse(record.as_bytes()).is_none());
    }
}
