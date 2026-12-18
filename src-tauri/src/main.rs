#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod inventory;
mod gaming;
mod installed;
mod policy;
mod transfers;
use std::{process::{Command, Stdio}, sync::Mutex, time::Duration, io::Read};
use wait_timeout::ChildExt;

#[derive(serde::Deserialize,serde::Serialize,Clone)]
struct Item { id:String, name:String, version:String, target:String, current:bool }
static ITEMS: Mutex<Vec<Item>> = Mutex::new(Vec::new());

type Samples = tauri::ipc::Channel<(u64, u64)>;
enum Operation { Scan, Upgrade(Samples), CheckAlias }

fn winget() -> Result<Command,String> {
    let path = std::path::PathBuf::from(std::env::var_os("LOCALAPPDATA")
        .ok_or("Windows required")?).join(r"Microsoft\WindowsApps\winget.exe");
    Ok(Command::new(path))
}

fn windows_shell() -> Result<Command,String> {
    let root = std::env::var_os("SystemRoot").ok_or("Windows required")?;
    Ok(Command::new(std::path::Path::new(&root)
        .join(r"System32\WindowsPowerShell\v1.0\powershell.exe")))
}

fn winget_module() -> Result<Command,String> {
    let exe = std::env::current_exe().map_err(|_| "MODULE_MISSING")?;
    let module = exe.parent().ok_or("MODULE_MISSING")?
        .join("Microsoft.WinGet.Client").join("Microsoft.WinGet.Client.psd1");
    if !module.is_file() { return Err("MODULE_MISSING".into()); }
    let mut cmd = windows_shell()?;
    cmd.env("PULSE_WINGET_MANIFEST", module);
    cmd.args(["-NoProfile", "-NonInteractive", "-Command"]);
    Ok(cmd)
}

fn run(mut cmd:Command, operation: Operation)->Result<(u32,Vec<u8>),String>{
    let (seconds, stdout, unavailable, timeout) = match &operation {
        Operation::Scan => (120, Stdio::piped(), "Windows PowerShell could not start. Check whether Windows PowerShell is disabled by your administrator.", "Scan timed out. Try again later."),
        Operation::CheckAlias => (15, Stdio::null(), "WINGET_ALIAS", "WinGet did not respond. Close any pending App Installer dialogs and try again."),
        Operation::Upgrade(_) => (3600, Stdio::piped(), "Windows PowerShell could not start.", "Timed out. Check for an active installer before retrying."),
    };
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let mut child = cmd.stdin(Stdio::null()).stderr(Stdio::null()).stdout(stdout)
        .spawn().map_err(|_| unavailable)?;
    let pipe=child.stdout.take();
    let upgrading = matches!(&operation, Operation::Upgrade(_));
    let reader=std::thread::spawn(move || {
        let mut bytes=Vec::new();
        let Some(pipe)=pipe else {return Ok::<_,std::io::Error>(bytes)};
        if let Operation::Upgrade(channel) = operation {
            transfers::observe(pipe, |sample| { let _ = channel.send(sample); });
            return Ok(bytes);
        }
        pipe.take(16*1024*1024).read_to_end(&mut bytes).map(|_|bytes)
    });
    let Some(status)=child.wait_timeout(Duration::from_secs(seconds)).map_err(|_|"Wait failed")? else {
        let _=child.kill();
        let _=child.wait();
        return Err(timeout.into())
    };
    // A child installer may retain the stdout handle after WinGet exits.
    if upgrading { return Ok((status.code().unwrap_or(-1) as u32, Vec::new())); }
    let bytes=reader.join().map_err(|_|"Reader failed")?.map_err(|_|"Read failed")?;
    Ok((status.code().unwrap_or(-1) as u32,bytes))
}

#[tauri::command]
async fn scan()->Result<Vec<Item>,String>{
    tauri::async_runtime::spawn_blocking(|| -> Result<Vec<Item>,String>{
        let mut items=ITEMS.try_lock().map_err(|_|"Busy")?;
        items.clear();
        let mut check = winget()?;
        check.arg("--version");
        if run(check, Operation::CheckAlias)?.0 != 0 {
            return Err("WINGET_ALIAS".into());
        }

        let mut cmd = winget_module()?;
        cmd.arg(include_str!("scan.ps1"));
        let (code, data) = run(cmd, Operation::Scan)?;
        match code {
            0 => (),
            21 => return Err("MODULE_LOAD".into()),
            22 => return Err("WINGET_SOURCE".into()),
            _ => return Err("WINGET_SCAN".into()),
        }
        let mut rows:Vec<Item>=serde_json::from_slice(&data).map_err(|_|"Invalid inventory")?;
        let mut seen=std::collections::HashSet::new();
        let mut duplicates=std::collections::HashSet::new();
        for row in &rows {
            if !seen.insert(row.id.to_lowercase()){duplicates.insert(row.id.to_lowercase());}
        }
        for row in &mut rows {
            let ambiguous = duplicates.contains(&row.id.to_lowercase());
            if !policy::eligible(&row.id, &row.version, &row.target, ambiguous) {
                row.target.clear();
            }
            if ambiguous || !row.target.is_empty() || !policy::valid(&row.id) {
                row.current = false;
            }
        }
        *items=rows.clone();
        Ok(rows)
    }).await.map_err(|_|"Scan interrupted")?
}

#[derive(serde::Serialize)]
#[serde(untagged)]
enum UpgradeResult {
    Completed(String),
    Failed { failure: &'static str },
}

#[tauri::command]
async fn upgrade(id:String,target:String,samples:Samples,admin:bool)->Result<UpgradeResult,String>{
    tauri::async_runtime::spawn_blocking(move || -> Result<UpgradeResult,String>{
        let mut items=ITEMS.try_lock().map_err(|_|"Busy")?;
        let index=items.iter().position(|i|i.id==id && i.target==target && policy::valid(&target))
            .ok_or("Rescan required")?;
        items.remove(index);
        let mut cmd = if admin {
            let mut elevated = windows_shell()?;
            elevated.args(["-NoProfile", "-NonInteractive", "-Command", include_str!("elevated-upgrade.ps1")]);
            elevated
        } else {
            let mut standard = winget_module()?;
            standard.arg(include_str!("upgrade.ps1"));
            standard
        };
        cmd.env("PULSE_ID", id).env("PULSE_TARGET", target);
        let code = run(cmd, Operation::Upgrade(samples))?.0;
        if let Some(failure) = policy::package_failure(code) {
            return Ok(UpgradeResult::Failed { failure });
        }
        policy::outcome(code).map(UpgradeResult::Completed)
    }).await.map_err(|_|"Update interrupted")?
}

fn main(){
    tauri::Builder::default().invoke_handler(tauri::generate_handler![scan,upgrade,gaming::legendary_games,gaming::legendary_update,gaming::steam_background,inventory::steam_status,inventory::windows_updates,inventory::devices,inventory::libraries])
        .run(tauri::generate_context!()).expect("Desktop startup failed");
}
