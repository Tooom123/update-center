// Treat launcher metadata as untrusted. Never execute a path from a manifest.
use std::path::{Component, Path};

fn local(path: &Path) -> bool {
    #[cfg(windows)]
    {
        use std::path::Prefix;
        path.is_absolute() && matches!(path.components().next(),
            Some(Component::Prefix(p)) if matches!(p.kind(), Prefix::Disk(_)))
    }
    #[cfg(not(windows))]
    { path.is_absolute() }
}

fn plain(path: &Path) -> Option<std::fs::Metadata> {
    let metadata = path.symlink_metadata().ok()?;
    if metadata.is_symlink() { return None; }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if metadata.file_attributes() & 0x400 != 0 { return None; }
    }
    Some(metadata)
}

fn executable(path: &Path) -> bool {
    path.extension().is_some_and(|ext| ext.eq_ignore_ascii_case("exe"))
        && plain(path).is_some_and(|m| m.is_file() && m.len() > 0)
}

pub fn epic(root: &Path, launch: &Path) -> bool {
    if !local(root) || !plain(root).is_some_and(|m| m.is_dir()) { return false; }
    let mut path = root.to_path_buf();
    for component in launch.components() {
        let Component::Normal(segment) = component else { return false };
        if segment.to_string_lossy().contains(':') { return false; }
        path.push(segment);
        if plain(&path).is_none() { return false; }
    }
    executable(&path)
}

// A removed game may still have user saves or an uninstaller. Look for an
// executable outside support folders, without opening files or following links.
fn game_files(dir: &Path, depth: u8, budget: &mut usize) -> bool {
    let Ok(entries) = dir.read_dir() else { return false };
    let mut children = Vec::new();
    for entry in entries.flatten() {
        if *budget == 0 { break; }
        *budget -= 1;
        let name = entry.file_name().to_string_lossy().to_lowercase();
        if ["unins","uninstall","setup","install","crashreport","unitycrashhandler",
            "vc_redist","vcredist","dxsetup","easyanticheat","_commonredist",
            "redist","support","prereq"].iter().any(|prefix| name.starts_with(prefix)) {
            continue;
        }
        let path = entry.path();
        if executable(&path) { return true; }
        if depth > 0 && entry.file_type().is_ok_and(|t| t.is_dir()) {
            children.push(path);
        }
    }
    children.into_iter().any(|child| *budget > 0 &&
        plain(&child).is_some_and(|m| m.is_dir()) && game_files(&child,depth-1,budget))
}

pub fn steam(library: &Path, folder: &str) -> bool {
    if !local(library) || folder.is_empty() || folder.contains(['/', '\\', ':'])
        || !matches!(Path::new(folder).components().next(), Some(Component::Normal(_))) {
        return false;
    }
    let common = library.join("steamapps").join("common");
    let dir = common.join(folder);
    plain(&common).is_some_and(|m| m.is_dir())
        && plain(&dir).is_some_and(|m| m.is_dir())
        && game_files(&dir, 5, &mut 4096)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn stale_empty_support_only_and_removed_games_are_not_installed() {
        let library = std::env::temp_dir().join(format!("releve-fixture-{}", std::process::id()));
        fs::create_dir(&library).unwrap();
        let dir = library.join("steamapps/common/Test");
        assert!(!steam(&library,"Test"));
        fs::create_dir_all(dir.join("Binaries/Win64")).unwrap();
        fs::write(dir.join("unins000.exe"),b"fixture").unwrap();
        let launch = Path::new("Binaries/Win64/Game.EXE");
        fs::write(dir.join(launch),b"").unwrap();
        assert!(!steam(&library,"Test") && !epic(&dir,launch));
        fs::write(dir.join(launch),b"fixture").unwrap();
        assert!(steam(&library,"Test") && epic(&dir,launch));
        assert!(!steam(&library,"../Test"));
        assert!(!epic(&dir,Path::new("../Test/Binaries/Win64/Game.EXE")));
        assert!(!epic(&dir,&dir.join(launch)));
        fs::remove_file(dir.join(launch)).unwrap();
        assert!(!steam(&library,"Test") && !epic(&dir,launch));
        fs::remove_dir_all(library).unwrap();
    }
}
