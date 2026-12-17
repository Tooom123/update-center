use serde::{Deserialize, Serialize};
use std::path::Path;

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
}

#[derive(Deserialize)]
#[serde(rename_all = "PascalCase")]
struct EpicItem {
    app_name: String,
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
    Some(Entry {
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
    if skipped { report.warnings.push("Some Epic entries were incomplete or unreadable".into()); }
}

fn games() -> Report {
    let mut report = Report::default();
    if let Some(dir) = std::env::var_os("ProgramData") {
        epic(&mut report, &Path::new(&dir).join(r"Epic\EpicGamesLauncher\Data\Manifests"));
    }
    match steamlocate::locate().and_then(|steam| steam.libraries()) {
        Err(_) => report.warnings.push("Steam libraries unavailable".into()),
        Ok(libraries) => {
            let mut skipped = false;
            for library in libraries {
                let Ok(library) = library else { skipped = true; continue };
                for app in library.apps() {
                    let Ok(app) = app else { skipped = true; continue };
                    report.rows.push(Entry {
                        source: "Steam".into(),
                        id: app.app_id.to_string(),
                        name: app.name.unwrap_or_else(|| format!("App {}", app.app_id)),
                        version: app.build_id.map(|id| format!("Build {id}")).unwrap_or_default(),
                    });
                }
            }
            if skipped { report.warnings.push("Some Steam entries were unreadable".into()); }
        }
    }
    report
}

#[tauri::command]
pub async fn libraries() -> Result<Report, String> {
    if !cfg!(windows) { return Err("Windows required".into()); }
    tauri::async_runtime::spawn_blocking(games).await.map_err(|_| "Library scan interrupted".into())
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

#[tauri::command]
pub fn destination(key: String) -> Result<(), String> {
    let url = match key.as_str() {
        "AppInstaller" => "https://apps.microsoft.com/detail/9nblggh4nns1",
        "WinGetHelp" => "https://learn.microsoft.com/en-us/windows/package-manager/winget/",
        "Windows" => "ms-settings:windowsupdate",
        "SteamDownloads" => "steam://open/downloads",
        "EpicLauncher" => "com.epicgames.launcher://store/",
        "NVIDIA" => "https://www.nvidia.com/en-us/software/nvidia-app/",
        "AMD" => "https://www.amd.com/en/resources/support-articles/faqs/gpu-131.html",
        "Intel" => "https://www.intel.com/content/www/us/en/support/detect.html",
        "Steam" => "https://help.steampowered.com/en/faqs/view/71ab-698d-57eb-178c",
        "Epic Games" => "https://www.epicgames.com/help/c-32735058/c-31292734/a12539006?lang=en-US",
        _ => return Err("Unknown destination".into()),
    };
    let root = std::env::var_os("SystemRoot").ok_or("Windows required")?;
    std::process::Command::new(Path::new(&root).join("explorer.exe"))
        .arg(url).spawn().map(|_| ()).map_err(|_| "Could not open destination".into())
}

#[test]
fn epic_metadata_only() {
    let data = br#"{"AppName":"id","DisplayName":"Sample","AppVersionString":"2","InstallLocation":"private"}"#;
    let entry = epic_entry(data).unwrap();
    assert_eq!(entry.version, "2");
    assert!(!serde_json::to_string(&entry).unwrap().contains("private"));
    assert!(epic_entry(b"{").is_none());
    assert!(epic_entry(br#"{"AppName":"x","DisplayName":"Y","bIsIncompleteInstall":true}"#).is_none());
}
