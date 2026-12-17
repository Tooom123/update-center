<img src="public/releve.svg" width="68" alt="">

# Relève

[![Windows build and tests](https://github.com/Tooom123/update-center/actions/workflows/windows.yml/badge.svg)](https://github.com/Tooom123/update-center/actions/workflows/windows.yml)

An open-source Windows 11 x64 desktop application for reviewing software updates, inspecting hardware and finding local game installations. This is an unsigned preview. Live installer behavior still needs validation.

![Relève overview in explicit demo mode](docs/demo.png)

## Run on Windows

1. Sign in to GitHub, open [Windows builds](https://github.com/Tooom123/update-center/actions/workflows/windows.yml), and choose a successful **main** run. Download **Releve-Windows-x64** under Artifacts. Artifacts expire after 30 days.
2. Extract the ZIP. Run `Get-FileHash .\releve.exe -Algorithm SHA256` in PowerShell and compare the result to the hash on the workflow summary. Use only a build you trust. Keep Windows security protections enabled.
3. Launch `releve.exe` as a standard user with WebView2 installed. Windows inventory and game discovery work independently of the WinGet module.
4. For app updates, install Microsoft App Installer with WinGet and PowerShell 7 x64 at its standard location. In **PowerShell 7**, check the module and source.

```powershell
Get-Module -ListAvailable Microsoft.WinGet.Client
# If missing, review the publisher and prompts before installing
Install-Module Microsoft.WinGet.Client -Scope CurrentUser
Get-WinGetSource
winget list --source winget
```

Review any agreements directly. The scanner expects the [default winget source](https://learn.microsoft.com/en-us/windows/package-manager/winget/source) at https://cdn.winget.microsoft.com/cache. It does not reset sources or change policies. If discovery fails, verify the module loads in PowerShell 7 and check the App Installer execution alias. Use **Scan apps** to retry.

## Daily use

- **Overview, Updates and Installed** show WinGet records. A known installed version matching the first catalog version with an explicit negative update flag counts as up to date. Unmatched, ambiguous and uncertain records stay unknown. A catalog match cannot guarantee installer compatibility.
- **Update All** includes eligible packages across filters. Review the list, deselect entries or open the **…** menu on a row to exclude that package persistently. Individual updates have the same confirmation step. Relève runs exact package IDs and versions sequentially, with no agreement acceptance or restart flags. Installers may prompt. Download size, release notes and priority are unavailable.
- **History** records per-item outcomes. Cancel remaining work between packages. A failure or reported reboot stops the queue, followed by a rescan. WinGet may omit restart information. A timed-out installer may keep running. Check Windows before retrying and keep Relève open during installations.
- **Gaming** reads Steam libraries with steamlocate and local Epic Games .item manifests under ProgramData. An entry can represent a tool, demo or stale record. Epic discovery examines up to 10,000 directory entries and 2 MiB per file. Use the launcher buttons to request Steam downloads or open Epic, then use its Library. Windows must have the corresponding protocol handler. Check the client for actual update status. No game is launched or patched by Relève.
- **Drivers** reads OS, GPU, CPU and BIOS information using CIM. Vendor links open support pages. **Check Windows updates** asks Windows Update Agent for applicable non-hidden updates through the configured service. This runs on request and can take up to two minutes. Review and install in Windows Settings. Driver branches, firmware and BIOS remain manual.
- **Registry** reads both uninstall views in HKLM and HKCU. Only entries with matching hive, key hash, name and version are combined across views. Registry entries may overlap with WinGet and stay outside dashboard counts.
- **Settings** controls appearance and restores excluded packages.

[Dark appearance](docs/dark.png) · [Review screen](docs/review.png)

## Privacy and architecture

The React and TypeScript frontend uses Tauri commands backed by Rust, fixed PowerShell scripts and allowlisted destinations. No arbitrary command or URL is accepted. Automatic installation is limited to the last eligible WinGet scan. The application adds no telemetry. Providers and installers can contact their own services. Local WebView storage keeps the latest WinGet snapshot, preferences and 200 recent results unencrypted. Device and game reports remain in memory. Demo storage is separate.

## Build and contribute

Use Node 22, Rust stable MSVC, Visual Studio C++ Build Tools, the Windows SDK and WebView2. In Windows PowerShell from the repository root run

```powershell
npm ci
npm run lint
npm test
npm run desktop
cargo test --release --locked --manifest-path src-tauri/Cargo.toml
```

The executable is written to `src-tauri/target/release/releve.exe`. No installer is built. Use `npx tauri dev` for desktop development.

In WSL run `npm ci`, `npm test`, `npm run build` and `npm run dev`. Open http://127.0.0.1:1420/?demo for simulation. Demo packages reset on reload. For browser tests run `npm run e2e` after building, with a Playwright Chromium browser available or CHROMIUM_PATH pointing to a compatible executable. Windows CI uses Edge.

Submit small changes with synthetic fixtures. Do not include machine inventory, personal paths or credentials. CI tests provider logic without performing updates. See the [coverage survey](docs/coverage.md) and [validation checklist](PROGRESS.md). Future work includes broader game discovery, opt-in scheduled scans and signed distribution.

[MIT license](LICENSE)
