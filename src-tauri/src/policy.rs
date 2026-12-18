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

// Only completed, package-local failures permit the next installation.
pub fn package_failure(code: u32) -> Option<&'static str> {
    match code {
        23 => Some("WinGet could not complete this update. Check package agreements and permissions."),
        1603 => Some("Installer error 1603. Close the app and check whether removal of the old version requires administrator approval."),
        1730 => Some("Installer error 1730. Removing the previous version requires administrator approval."),
        _ => None,
    }
}

pub fn outcome(code: u32) -> Result<String, String> {
    match code {
        0 => Ok("WinGet succeeded".into()),
        3010 | 0x8A150109 => Ok("Restart required".into()),
        0x8A15010A => Err("Restart required before installation. Retry after restarting.".into()),
        0x8A15010B | 1641 => Err("Installer reported a restart in progress.".into()),
        21 => Err("WinGet module failed to load".into()),
        25 => Err("Could not verify the Microsoft WinGet executable or package arguments.".into()),
        26 => Err("Administrator approval cancelled or WinGet could not start.".into()),
        27 => Err("Unexpected WinGet result. Rescan before retrying.".into()),
        1618 => Err("Another installation is in progress. Wait for it to finish and rescan.".into()),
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

#[test]
fn only_package_failures_can_continue() {
    for code in [23,1603,1730] { assert!(package_failure(code).is_some()); }
    for code in [21,24,25,26,27,1618,1641,3010,0x8A150109,0x8A15010A] {
        assert!(package_failure(code).is_none());
    }
}
