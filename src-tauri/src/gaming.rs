use std::{collections::HashSet, io::{Read, Write}, path::PathBuf, process::{Command, Stdio}, sync::Mutex, time::Duration};
use sha2::{Digest, Sha256};
use wait_timeout::ChildExt;

static MANAGED: Mutex<Vec<Game>> = Mutex::new(Vec::new());
const PIN: &str = "6be77857dc0a6dd33ea7442ce8b5291944ec6da53757f81ca95b57ce794baf5b";
const SETUP: &str = "Legendary 0.21.1 x64 required. See Settings for setup.";

#[derive(serde::Deserialize, serde::Serialize, Clone, PartialEq)]
pub struct Game {
    #[serde(rename(deserialize="app_name"))]
    id: String,
    #[serde(rename(deserialize="title"))]
    name: String,
    version: String,
    #[serde(skip_serializing)]
    install_path: PathBuf,
    #[serde(skip_serializing)]
    executable: PathBuf,
    #[serde(skip_serializing)]
    platform: String,
    #[serde(skip_serializing)]
    is_dlc: bool,
    #[serde(skip_serializing)]
    needs_verification: bool,
    #[serde(skip_serializing)]
    is_preloaded: bool,
}

fn legendary() -> Result<Command,String> {
    let path = PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or(SETUP)?)
        .join(r"Programs\Legendary\legendary_windows_x64.exe");
    let file = std::fs::File::open(&path).map_err(|_| SETUP)?;
    let mut bytes = Vec::new();
    file.take(17_654_405).read_to_end(&mut bytes).map_err(|_| SETUP)?;
    let hash: String = Sha256::digest(&bytes).iter().map(|b| format!("{b:02x}")).collect();
    if hash != PIN { return Err(SETUP.into()); }
    let mut cmd = Command::new(&path);
    cmd.current_dir(path.parent().ok_or(SETUP)?).env("PYTHONUTF8","1");
    Ok(cmd)
}

fn list() -> Result<Vec<Game>,String> {
    let mut cmd = legendary()?;
    cmd.args(["list-installed","--json"]);
    let (status, data) = super::run(cmd, super::Operation::Scan)?;
    if status != 0 { return Err("Legendary inventory failed".into()); }
    let mut rows: Vec<Game> = serde_json::from_slice(&data).map_err(|_| "Invalid Legendary inventory")?;
    let mut seen = HashSet::new();
    let mut duplicates = HashSet::new();
    for row in &rows {
        if !seen.insert(row.id.to_lowercase()) { duplicates.insert(row.id.to_lowercase()); }
    }
    rows.retain(|g| g.platform == "Windows" && !g.is_dlc && !g.needs_verification && !g.is_preloaded
        && !duplicates.contains(&g.id.to_lowercase()) && super::policy::valid(&g.id)
        && !g.version.is_empty() && !g.name.is_empty() && g.name.len() < 512
        && !g.name.chars().any(char::is_control)
        && super::installed::epic(&g.install_path, &g.executable));
    Ok(rows)
}

#[tauri::command]
pub async fn legendary_games() -> Result<Vec<Game>,String> {
    tauri::async_runtime::spawn_blocking(|| {
        let mut cache = MANAGED.try_lock().map_err(|_| "Legendary busy")?;
        cache.clear();
        *cache = list()?;
        Ok(cache.clone())
    }).await.map_err(|_| "Legendary interrupted")?
}

// Only answer the expected, title-specific installation question once.
// Never pass --yes, launch prerequisites or accept other prompts.
fn confirm(mut out: impl Read, mut input: impl Write, name:&str) -> bool {
    let prompt = format!("Do you wish to install \"{name}\"? [Y/n]: ");
    let mut line = Vec::new();
    let mut chunk = [0; 1024];
    while let Ok(n) = out.read(&mut chunk) {
        if n == 0 { break; }
        for &b in &chunk[..n] {
            if b == b'\n' { line.clear(); }
            else if line.len() < 2048 { line.push(b); }
            if line == prompt.as_bytes() { return input.write_all(b"y\n").is_ok(); }
            if line.ends_with(b"[Y/n]: ") || line.ends_with(b"[y/N]: ") { return false; }
        }
    }
    false
}

fn update(game: &Game) -> Result<(),String> {
    let mut cmd = legendary()?;
    cmd.args(["install", &game.id, "--update-only", "--skip-dlcs"]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let mut child = cmd.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null())
        .spawn().map_err(|_| "Cannot start Legendary")?;
    let mut out = child.stdout.take().ok_or("Missing output")?;
    let input = child.stdin.take().ok_or("Missing input")?;
    let name = game.name.clone();
    let (tx,rx) = std::sync::mpsc::channel();
    std::thread::spawn(move || {
        let _ = tx.send(confirm(&mut out,input,&name));
        let _ = std::io::copy(&mut out, &mut std::io::sink());
    });
    let accepted = rx.recv_timeout(Duration::from_secs(120)).unwrap_or(false);
    let status = child.wait_timeout(Duration::from_secs(if accepted { 14400 } else { 5 }))
        .map_err(|_| "Legendary wait failed")?;
    let Some(status) = status else {
        let _ = child.kill();
        let _ = child.wait();
        return Err("Legendary timed out. Check the game before retrying.".into());
    };
    if !status.success() { return Err("Legendary failed. Check sign-in, free space and any required prompts.".into()); }
    Ok(())
}

#[tauri::command]
pub async fn legendary_update(id:String) -> Result<String,String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut cache = MANAGED.try_lock().map_err(|_| "Legendary busy")?;
        let i = cache.iter().position(|g| g.id==id).ok_or("Refresh Legendary first")?;
        let selected = cache.remove(i);
        if !list()?.contains(&selected) { return Err("Game changed. Refresh Legendary first.".into()); }
        update(&selected)?;
        let after = list()?.into_iter().find(|g| g.id==id && g.install_path==selected.install_path)
            .ok_or("Cannot verify the installed game")?;
        if after.version == selected.version { return Ok("No version change confirmed".into()); }
        Ok(format!("Installed version {}",after.version))
    }).await.map_err(|_| "Legendary interrupted")?
}

#[tauri::command]
pub async fn steam_background() -> Result<String,String> {
    tauri::async_runtime::spawn_blocking(|| {
        let mut cmd = super::windows_shell()?;
        cmd.args(["-NoProfile","-NonInteractive","-Command",include_str!("steam-background.ps1")]);
        match super::run(cmd, super::Operation::Scan)?.0 {
            0 => Ok("Steam startup requested. Steam schedules downloads.".into()),
            10 => Ok("Steam is already running. Its download schedule applies.".into()),
            _ => Err("Could not verify or start Steam.".into())
        }
    }).await.map_err(|_| "Steam request interrupted")?
}

#[test]
fn prompts_are_scoped_to_one_title() {
    let mut input = Vec::new();
    assert!(!confirm(&b"Accept terms? [Y/n]: "[..], &mut input, "One"));
    assert!(!confirm(&b"Do you wish to install \"Other\"? [Y/n]: "[..], &mut input, "One"));
    assert!(confirm(&b"Info\nDo you wish to install \"One\"? [Y/n]: "[..], &mut input, "One"));
    assert_eq!(input,b"y\n");
}

#[test]
fn no_private_game_fields_on_wire() {
    let game:Game = serde_json::from_str(r#"{"app_name":"Id","title":"Game","version":"1","install_path":"private","executable":"game.exe","platform":"Windows","is_dlc":false,"needs_verification":false,"is_preloaded":false}"#).unwrap();
    assert_eq!(serde_json::to_value(game).unwrap(),serde_json::json!({"id":"Id","name":"Game","version":"1"}));
}
