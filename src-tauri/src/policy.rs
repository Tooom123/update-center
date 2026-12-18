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

pub fn upgrade_args<'a>(id:&'a str, target:&'a str) -> Vec<&'a str> {
    let mut args = vec!["upgrade","--id",id,"--exact","--version",target,
        "--source","winget","--silent","--disable-interactivity"];
    // The catalog's Docker custom arguments can accept a license and change
    // the backend. Use only the vendor's quiet install arguments instead.
    if id.eq_ignore_ascii_case("Docker.DockerDesktop") {
        args.extend(["--override","install --quiet"]);
    }
    args
}

pub fn outcome(code: u32) -> Result<String, String> {
    match code {
        0 => Ok("WinGet succeeded · restart status unknown".into()),
        3010 | 0x8A150109 => Ok("Restart required".into()),
        0x8A15010A => Err("Restart required before installation. Retry after restarting.".into()),
        0x8A15010B | 1641 => Err("Installer reported a restart in progress.".into()),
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
fn upgrades_request_silent_install_without_implicit_consent() {
    for id in ["Git.Git","Docker.DockerDesktop","Other.App"] {
        let args = upgrade_args(id,"2");
        assert!(args.contains(&"--silent") && args.contains(&"--disable-interactivity"));
        assert!(!args.iter().any(|s| s.contains("accept") || s.contains("reboot")));
        assert_eq!(args.contains(&"--override"),id=="Docker.DockerDesktop");
    }
    assert!(upgrade_args("Docker.DockerDesktop","2").ends_with(&["--override","install --quiet"]));
}
