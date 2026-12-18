// Pure decision logic, also testable without Tauri or a Windows host.
pub fn valid(value: &str) -> bool {
    value.len() <= 200
        && value.starts_with(|c: char| c.is_ascii_alphanumeric())
        && value.bytes().all(|b| b.is_ascii_alphanumeric() || b".-_+".contains(&b))
}

pub fn eligible(id: &str, version: &str, target: &str, ambiguous: bool) -> bool {
    !ambiguous && valid(id) && valid(target)
        && !version.trim().is_empty()
        && !version.eq_ignore_ascii_case("unknown")
        && !target.eq_ignore_ascii_case("unknown")
        && !target.eq_ignore_ascii_case("latest")
        && version != target
}

pub fn outcome(code: u32) -> Result<String, String> {
    match code {
        0 => Ok("WinGet succeeded".into()),
        3010 | 0x8A150109 => Ok("Restart required".into()),
        0x8A15010A => Err("Restart required before installation. Retry after restarting.".into()),
        0x8A15010B | 1641 => Err("Installer reported a restart in progress.".into()),
        21 => Err("WinGet module failed to load".into()),
        23 => Err("WinGet could not confirm installation. Check package agreements, permissions and the installed version before retrying.".into()),
        24 => Err("Update failed. Restart required before retrying.".into()),
        _ => Err(format!("WinGet failed (0x{code:08X})")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn exact_arguments_only() {
        assert!(eligible("Publisher.App", "1.0", "2.0-rc+1", false));
        for value in ["--all", "x & y", "a\nb", "", "../app"] {
            assert!(!valid(value));
        }
    }

    #[test]
    fn uncertain_targets_are_ineligible() {
        for target in ["Latest", "Unknown", "", "1"] {
            assert!(!eligible("App", "1", target, false));
        }
        assert!(!eligible("App", "1", "2", true));
        assert!(!eligible("App", "unknown", "2", false));
    }

    #[test]
    fn distinguish_restart_before_and_after_install() {
        assert_eq!(outcome(0x8A150109).unwrap(), "Restart required");
        assert!(outcome(0x8A15010A).unwrap_err().contains("before"));
        assert!(outcome(1).is_err());
    }
}
