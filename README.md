# Update Center

Experimental Windows 11 x64 desktop update manager. Native code awaits Windows validation. Use the demo first.

## Windows PowerShell setup

Prerequisites include Node 22, Rust stable MSVC, Visual Studio C++ Build Tools with Windows SDK, WebView2, App Installer with WinGet, and PowerShell 7 under Program Files. In PowerShell 7 check the module and source before scanning. Review any source terms directly.

```powershell
Get-Module -ListAvailable Microsoft.WinGet.Client
# If missing, review the publisher and install for your account
Install-Module Microsoft.WinGet.Client -Scope CurrentUser
winget list --source winget
npm install
npm test
npx --yes @tauri-apps/cli@2 dev
# After closing the app
npx --yes @tauri-apps/cli@2 build --no-bundle
cargo test --manifest-path src-tauri/Cargo.toml
```

Expected executable after a successful build is src-tauri/target/release/update-center.exe. Packaging is disabled.

## WSL or browser demo

Run `npm install`, `npm test`, `npm run build` and `npm run dev`. Open http://127.0.0.1:1420/?demo for simulated updates. Demo packages reset on reload. Windows scans require the desktop app.

## Scope and trust

React uses a TypeScript provider for combined inventory and update checks. Tauri runs a fixed PowerShell script returning structured records from Microsoft.WinGet.Client. Only the configured winget source is queried. Verify its origin before use. Catalog matches can be incomplete. Missing candidates and ambiguous IDs remain unknown. No positive current-version detection yet.

Update All includes every eligible package across filters. Review versions, deselect items or exclude persistently. Rust checks the scanned ID and target and invokes winget upgrade with exact arguments. No shell input, automatic agreements, restart request or app-wide elevation. Unresolved agreements may fail. Installers may prompt or require a restart. Only exit 3010 is recognized as restart required. Size and release notes are unavailable.

Cancel stops pending work. A failure stops the queue. After a timeout an installer may continue separately. Check Windows before retrying. Keep the app open until rescan.

WebView local storage holds the latest snapshot, preferences and recent results separately for demo and live mode. This avoids a database service for a small single-user snapshot. Data is unencrypted. No application telemetry. WinGet contacts its sources.

## Contributing

Submit small changes with synthetic fixtures and run the checks above. Never include machine inventory or run live installs in CI. Next steps include registry supplementation, Windows Update and GPU detection, then gaming library adapters and scheduling.
