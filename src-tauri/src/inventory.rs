use serde::{Deserialize, Serialize};
use std::{path::Path, collections::HashSet, sync::Mutex};
use steamlocate::{library::Library, app::{App, StateFlag, StateFlags}};

#[derive(Default)]
struct Games {
    libraries: Vec<Library>,
    tracked: HashSet<u32>,
}

static GAMES: Mutex<Option<Games>> = Mutex::new(None);

#[derive(Serialize, Deserialize)]
pub struct Snapshot {
    phase: String,
    done: Option<u64>,
    total: Option<u64>,
    build: Option<u64>,
}

fn phase(state: Option<StateFlags>) -> &'static str {
    let Some(state) = state else {return "Unknown"};
    use StateFlag::*;
    for (flag, label) in [
        (Uninstalling,"Unknown"), (UpdatePaused,"Paused"), (UpdateStopping,"Stopping"),
        (Committing,"Applying"), (Staging,"Staging"), (Validating,"Verifying"),
        (Downloading,"Downloading"), (Preallocating,"Preparing"),
        (UpdateRunning,"Updating"), (UpdateRequired,"Update required")
    ] {
        if state.flags().any(|f| f==flag) { return label; }
    }
    "Unknown"
}

fn snapshot(app: &App) -> Snapshot {
    let phase = phase(app.state_flags);
    let (done,total) = match phase {
        "Downloading"|"Paused" => (app.bytes_downloaded, app.bytes_to_download),
        "Staging" => (app.bytes_staged, app.bytes_to_stage),
        _ => (None,None),
    };
    Snapshot {phase:phase.into(),done,total,build:app.build_id}
}

fn installed_state(id:u32, state:Option<StateFlags>) -> bool {
    use StateFlag::*;
    // Steamworks Common Redistributables is shared infrastructure.
    !matches!(id, 0 | 228980) && state.is_some_and(|s|
        s.flags().any(|f| f==FullyInstalled) &&
        !s.flags().any(|f| matches!(f,Uninstalled|Uninstalling|FilesMissing|FilesCorrupt)))
}

fn steam_installed(library:&Library, app:&App) -> bool {
    installed_state(app.app_id, app.state_flags)
        && app.build_id.unwrap_or(0)>0
        && !app.installed_depots.is_empty()
        && super::installed::steam(library.path(),&app.install_dir)
}

#[derive(Default, Serialize, Deserialize)]
pub struct Report {
    rows: Vec<Entry>,
    warnings: Vec<String>,
}

#[derive(Serialize, Deserialize)]
struct Entry {
    source: String,
    id: String,
    name: String,
    version: String,
    #[serde(default)]
    transfer: Option<Snapshot>,
}

#[derive(Deserialize)]
#[serde(rename_all = "PascalCase")]
struct EpicItem {
    app_name: String,
    install_location: String,
    launch_executable: String,
    #[serde(default, rename="bIsApplication")]
    application: Option<bool>,
    #[serde(default)]
    main_game_app_name: String,
    display_name: String,
    #[serde(default)]
    app_version_string: String,
    #[serde(default, rename = "bIsIncompleteInstall")]
    incomplete: bool,
}

fn epic_entry(bytes: &[u8]) -> Option<Entry> {
    let item: EpicItem = serde_json::from_slice(bytes.strip_prefix(b"\xef\xbb\xbf").unwrap_or(bytes)).ok()?;
    if item.incomplete || item.app_name.trim().is_empty() || item.display_name.trim().is_empty() {
        return None;
    }
    if item.application == Some(false)
        || (!item.main_game_app_name.is_empty() && item.main_game_app_name != item.app_name)
        || !super::installed::epic(Path::new(&item.install_location),Path::new(&item.launch_executable)) {
        return None;
    }
    Some(Entry {
        transfer: None,
        source: "Epic Games".into(),
        id: item.app_name,
        name: item.display_name,
        version: item.app_version_string,
    })
}

fn epic(report: &mut Report, folder: &Path) {
    let Ok(files) = folder.read_dir() else {
        report.warnings.push("Epic Games manifests unavailable".into());
        return;
    };
    let mut skipped = false;
    for file in files.flatten().take(10000) {
        let path = file.path();
        if path.extension().and_then(|s| s.to_str()) != Some("item") { continue; }
        if !file.metadata().is_ok_and(|m| m.is_file() && m.len() <= 2_097_152) {
            skipped = true;
            continue;
        }
        match std::fs::read(path).ok().and_then(|data| epic_entry(&data)) {
            Some(entry) => report.rows.push(entry),
            None => skipped = true,
        }
    }
    if skipped { report.warnings.push("Some Epic records could not be verified and were hidden".into()); }
}

fn games() -> Result<Report,String> {
    let mut games = Games::default();
    let mut report = Report::default();
    if let Some(dir) = std::env::var_os("ProgramData") {
        epic(&mut report, &Path::new(&dir).join(r"Epic\EpicGamesLauncher\Data\Manifests"));
    }
    let mut duplicates = HashSet::new();
    match steamlocate::locate().and_then(|steam| steam.libraries()) {
        Err(_) => report.warnings.push("Steam libraries unavailable".into()),
        Ok(libraries) => {
            let mut skipped = false;
            for library in libraries {
                let Ok(library) = library else { skipped = true; continue };
                for app in library.apps() {
                    let Ok(app) = app else { skipped = true; continue };
                    if !steam_installed(&library,&app) { continue; }
                    if !games.tracked.insert(app.app_id) {
                        duplicates.insert(app.app_id);
                        continue;
                    }
                    report.rows.push(Entry {
                        source: "Steam".into(),
                        transfer: Some(snapshot(&app)),
                        id: app.app_id.to_string(),
                        name: app.name.unwrap_or_else(|| format!("App {}", app.app_id)),
                        version: app.build_id.map(|id| format!("Build {id}")).unwrap_or_default(),
                    });
                }
                games.libraries.push(library);
            }
            if skipped { report.warnings.push("Some Steam entries were unreadable".into()); }
        }
    }
    if !duplicates.is_empty() {
        games.tracked.retain(|id| !duplicates.contains(id));
        report.rows.retain(|entry| entry.source != "Steam" ||
            entry.id.parse().is_ok_and(|id:u32| games.tracked.contains(&id)));
        report.warnings.push("Duplicate Steam installations were hidden.".into());
    }
    *GAMES.lock().map_err(|_| "Library unavailable")? = Some(games);
    Ok(report)
}

#[tauri::command]
pub async fn steam_status(id: u32) -> Result<Snapshot,String> {
    tauri::async_runtime::spawn_blocking(move || {
        let guard = GAMES.lock().map_err(|_| "Library unavailable")?;
        let games = guard.as_ref().ok_or("Scan required")?;
        if games.tracked.contains(&id) {
            for library in &games.libraries {
                if let Some(Ok(app)) = library.app(id) {
                    if app.app_id == id && installed_state(id,app.state_flags) { return Ok(snapshot(&app)); }
                }
            }
        }
        Err("Steam manifest unavailable. Rescan the library.".to_owned())
    }).await.map_err(|_| "Read interrupted")?
}

#[tauri::command]
pub async fn libraries() -> Result<Report, String> {
    if !cfg!(windows) { return Err("Windows required".into()); }
    tauri::async_runtime::spawn_blocking(games).await.map_err(|_| "Library scan interrupted")?
}

fn read_windows<T: serde::de::DeserializeOwned>(script: &'static str, error: &str) -> Result<T, String> {
    let mut cmd = super::windows_shell()?;
    cmd.args(["-NoProfile", "-NonInteractive", "-Command", script]);
    let (code, data) = super::run(cmd, super::Operation::Scan)?;
    if code != 0 { return Err(error.to_owned()); }
    serde_json::from_slice(&data).map_err(|_| "Invalid Windows inventory".to_owned())
}

#[tauri::command]
pub async fn devices() -> Result<Report, String> {
    tauri::async_runtime::spawn_blocking(|| {
        read_windows(include_str!("device.ps1"), "Device inventory failed")
    }).await.map_err(|_| "Windows inventory interrupted")?
}

#[tauri::command]
pub async fn windows_updates() -> Result<Vec<String>, String> {
    static SEARCH: std::sync::Mutex<()> = std::sync::Mutex::new(());
    tauri::async_runtime::spawn_blocking(|| {
        let _guard = SEARCH.try_lock().map_err(|_| "A Windows Update search is already running")?;
        read_windows(include_str!("windows-update.ps1"), "Search incomplete. Check Windows Update in Settings.")
    }).await.map_err(|_| "Windows Update search interrupted")?
}

#[test]
fn game_evidence() {
    assert!(!installed_state(228980,Some(StateFlags(4))));
    assert!(!installed_state(42,Some(StateFlags(2))));
    assert!(!installed_state(42,Some(StateFlags(2048+4))));
    assert!(!installed_state(42,None));
    assert!(installed_state(42,Some(StateFlags(6))));
    assert_eq!(phase(Some(StateFlags(4))), "Unknown");
    assert_eq!(phase(Some(StateFlags(6))), "Update required");
    assert_eq!(phase(Some(StateFlags(1048578))), "Downloading");
    assert_eq!(phase(Some(StateFlags(1049090))), "Paused");
}

#[test]
fn epic_requires_local_launch_file_and_never_returns_paths() {
    use std::fs;
    let root = std::env::temp_dir().join(format!("releve-epic-{}",std::process::id()));
    fs::create_dir(&root).unwrap();
    let mut manifest=serde_json::json!({"AppName":"id","DisplayName":"Sample",
        "InstallLocation":root,"LaunchExecutable":"game.exe","AppVersionString":"1"});
    let parse = |m:&serde_json::Value| epic_entry(&serde_json::to_vec(m).unwrap());
    assert!(parse(&manifest).is_none());
    fs::write(root.join("game.exe"),b"fixture").unwrap();
    let entry = parse(&manifest).unwrap();
    let json = serde_json::to_string(&entry).unwrap();
    assert!(!json.contains("releve-epic") && !json.contains("game.exe"));
    manifest["bIsIncompleteInstall"]=true.into();
    assert!(parse(&manifest).is_none());
    assert!(epic_entry(b"{").is_none());
    fs::remove_dir_all(root).unwrap();
}
