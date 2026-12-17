#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod inventory;
mod policy;
use std::{process::{Command, Stdio}, sync::Mutex, time::Duration, io::Read};
use wait_timeout::ChildExt;

#[derive(serde::Deserialize,serde::Serialize,Clone)]
struct Item { id:String, name:String, version:String, target:String, current:bool }
static ITEMS: Mutex<Vec<Item>> = Mutex::new(Vec::new());

enum Operation { Scan, Upgrade }

fn run(mut cmd:Command, operation: Operation)->Result<(u32,Vec<u8>),String>{
    let (seconds, stdout, unavailable, timeout) = match operation {
        Operation::Scan => (120, Stdio::piped(), "PowerShell unavailable. Check your Windows installation and PowerShell 7.", "Scan timed out. Try again later."),
        Operation::Upgrade => (3600, Stdio::null(), "WinGet unavailable. Check App Installer and its execution alias.", "Timed out. Check for an active installer before retrying."),
    };
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let mut child = cmd.stdin(Stdio::null()).stderr(Stdio::null()).stdout(stdout)
        .spawn().map_err(|_| unavailable)?;
    let pipe=child.stdout.take();
    let reader=std::thread::spawn(move || {
        let mut bytes=Vec::new();
        let Some(pipe)=pipe else {return Ok::<_,std::io::Error>(bytes)};
        pipe.take(16*1024*1024).read_to_end(&mut bytes).map(|_|bytes)
    });
    let Some(status)=child.wait_timeout(Duration::from_secs(seconds)).map_err(|_|"Wait failed")? else {
        let _=child.kill();
        let _=child.wait();
        return Err(timeout.into())
    };
    let bytes=reader.join().map_err(|_|"Reader failed")?.map_err(|_|"Read failed")?;
    Ok((status.code().unwrap_or(-1) as u32,bytes))
}

#[tauri::command]
async fn scan()->Result<Vec<Item>,String>{
    tauri::async_runtime::spawn_blocking(|| -> Result<Vec<Item>,String>{
        let mut items=ITEMS.try_lock().map_err(|_|"Busy")?;
        items.clear();
        let mut cmd=Command::new(r"C:\Program Files\PowerShell\7\pwsh.exe");
        cmd.args(["-NoProfile","-NonInteractive","-Command",include_str!("scan.ps1")]);
        let (code,data)=run(cmd, Operation::Scan)?;
        if code!=0 {return Err("Scan failed. Check Microsoft.WinGet.Client, the official winget source and source agreements.".into())}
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

#[tauri::command]
async fn upgrade(id:String,target:String)->Result<String,String>{
    tauri::async_runtime::spawn_blocking(move || -> Result<String,String>{
        let mut items=ITEMS.try_lock().map_err(|_|"Busy")?;
        let index=items.iter().position(|i|i.id==id && i.target==target && policy::valid(&target))
            .ok_or("Rescan required")?;
        items.remove(index);
        let mut cmd=Command::new(std::path::PathBuf::from(std::env::var_os("LOCALAPPDATA")
            .ok_or("Windows required")?).join(r"Microsoft\WindowsApps\winget.exe"));
        cmd.args(["upgrade","--id",&id,"--exact","--version",&target,"--source","winget","--disable-interactivity"]);
        policy::outcome(run(cmd, Operation::Upgrade)?.0)
    }).await.map_err(|_|"Update interrupted")?
}

fn main(){
    tauri::Builder::default().invoke_handler(tauri::generate_handler![scan,upgrade,inventory::windows_updates,inventory::devices,inventory::libraries,inventory::destination])
        .run(tauri::generate_context!()).expect("Desktop startup failed");
}
