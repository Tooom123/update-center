<img src="public/releve.svg" width="68" alt="">

# Relève

[![Windows build and tests](https://github.com/Tooom123/update-center/actions/workflows/windows.yml/badge.svg)](https://github.com/Tooom123/update-center/actions/workflows/windows.yml)

An open-source Windows 11 x64 desktop application for reviewing software updates, inspecting hardware and finding local game installations. This is an unsigned preview. Live installer behavior still needs validation.

![Relève overview in explicit demo mode](docs/demo.png)

## Run on Windows

1. Download **Releve-Setup.exe** and **SHA256SUMS** together from the newest [Windows preview release](https://github.com/Tooom123/update-center/releases). These previews are unsigned.
2. Run `Get-FileHash .\Releve-Setup.exe -Algorithm SHA256` in PowerShell. Compare the result with SHA256SUMS. Use only a build you trust. Keep Windows security protections enabled.
3. Run **Releve-Setup.exe** as a standard user. Setup installs Relève for your account, including its private Microsoft.WinGet.Client module. Start **Relève** from the Start menu. Remove old shortcuts to earlier standalone executables. Keep the installed folder intact.
4. App scans use Windows PowerShell 5.1 included with Windows 11. **PowerShell 7 and Install-Module are no longer required.** If WinGet is missing, install or update [Microsoft App Installer](https://apps.microsoft.com/detail/9nblggh4nns1), then choose **Retry scan**. If necessary, enable winget.exe in Windows Settings under App execution aliases.

Review any agreements directly. The scanner expects the [default winget source](https://learn.microsoft.com/en-us/windows/package-manager/winget/source) at https://cdn.winget.microsoft.com/cache. It does not reset sources or change policies. If a managed PC blocks Windows PowerShell or module loading, contact your administrator. Inventory of games and hardware does not depend on WinGet.

Check the version at the bottom of **Settings**. Close the running app before installing a newer preview.

## Daily use

- **Overview, Updates and Installed** show WinGet records. A known installed version matching the first catalog version with an explicit negative update flag counts as up to date. Unmatched, ambiguous and uncertain records stay unknown. A catalog match cannot guarantee installer compatibility.
- **Update All** includes eligible packages across filters. Review the list, deselect entries or open the **…** menu on a row to exclude that package persistently. Individual updates have the same confirmation step. Relève runs exact package IDs and versions sequentially, with no agreement acceptance or restart flags. The bundled Update-WinGetPackage command uses Silent mode with an exact ID, version and source. Docker Desktop uses the vendor’s `install --quiet` arguments to avoid implicit license acceptance and backend changes. Windows elevation and vendor dialogs can still appear. Download size, release notes and priority are unavailable.
- **History** records per-item outcomes. Cancel remaining work between packages. A failure or reported reboot stops the queue, followed by a rescan. WinGet may omit restart information. A timed-out installer may keep running. Check Windows before retrying and keep Relève open during installations.
- **Gaming** reads Steam libraries with steamlocate and local Epic Games .item manifests under ProgramData. Relève requires local file evidence and ignores incomplete records. Verified library entries may include installed tools or demos. Epic discovery examines up to 10,000 directory entries and 2 MiB per file. Scanning never opens a game client. Games stay outside Update All. If Steam flags a pending update, **Watch for download** follows the local manifest until the download starts. [Game update research](docs/game-updates.md) explains the launcher requirements.
- **Drivers** reads OS, GPU, CPU and BIOS information using CIM. **Check Windows updates** asks Windows Update Agent for applicable non-hidden updates through the configured service. This runs on request and can take up to two minutes. Review and install in Windows Settings. Driver branches, firmware and BIOS remain manual.
- **Registry** reads both uninstall views in HKLM and HKCU. Only entries with matching hive, key hash, name and version are combined across views. Registry entries may overlap with WinGet and stay outside dashboard counts.
- **Settings** controls appearance and restores excluded packages.

[Dark appearance](docs/dark.png) · [Review screen](docs/review.png)

## Game updates and transfers

![Transfer panel in explicit demo mode](docs/transfers.png)

- **Steam** — requires installed state, an installed build and depots, and a non-empty executable outside known support folders. Inspection stops after five directory levels or 4,096 entries per game. Shared redistributables, duplicate IDs and unverified installations are hidden. **Track transfer** reads the selected manifest while Gaming is open. Steam writes counters intermittently. Stop tracking only stops observation.
- **Epic** — requires a complete application manifest with an existing local launch executable inside the installation directory. Missing files, add-on records and unsupported paths are skipped. These conservative checks can omit valid installations.
- **Gaming → Game updates** offers an explicit minimized start for the signed Steam client. Steam controls scheduling and may show a sign-in window. To update games already managed by Legendary, put the official [0.21.1 Windows x64 binary](https://github.com/legendary-gl/legendary/releases/tag/0.21.1) at `%LOCALAPPDATA%\Programs\Legendary\legendary_windows_x64.exe`. Configure Legendary separately. Load its games and confirm one at a time. This feature is experimental. Keep other launchers closed. No automatic import, account setup, DLC install or game launch is requested.
- **WinGet** — Relève consumes the Microsoft module’s [progress records](https://github.com/microsoft/winget-cli/blob/master/src/PowerShell/Microsoft.WinGet.Client.Engine/Helpers/InstallOperationWithProgress.cs) because [redirected CLI output can suppress progress](https://github.com/microsoft/winget-cli/blob/master/src/AppInstallerCLICore/ExecutionReporter.cpp). Byte counts are rounded. Installers without percentages use an indeterminate bar. The final package result determines success.
- **Rate and time** — measured changes over a rolling window, for the current phase only. Missing, paused, reset or stale counters suppress estimates. A transfer reaching 100% does not mean installation succeeded. Motion respects reduced-motion preferences.
- In browser demo mode, choose **Gaming → Simulate update** to preview a download and staging without invoking a launcher.

## Privacy and architecture

The React and TypeScript frontend uses Tauri commands backed by Rust, fixed PowerShell scripts and scoped game providers. No arbitrary command or URL is accepted. Update All uses the last eligible WinGet scan. Legendary updates require a separate confirmation and fresh local identity check. The application adds no telemetry. Providers and installers can contact their own services. Local WebView storage keeps the latest WinGet snapshot, preferences and 200 recent results unencrypted. Device and game inventories remain in memory. Confirmed game results can include the game title and version in local history. Demo storage is separate.

## Build and contribute

Use Node 22, Rust stable MSVC, Visual Studio C++ Build Tools, the Windows SDK and WebView2. In Windows PowerShell from the repository root run

```powershell
npm ci
npm run lint
npm test
npm run desktop
cargo test --release --locked --manifest-path src-tauri/Cargo.toml
```

The per-user NSIS installer is written to `src-tauri/target/release/bundle/nsis/`. Use `npx tauri dev` for desktop development. Both commands run `npm run native-assets` to generate icons and prepare the [Microsoft.WinGet.Client 1.30.320](https://www.powershellgallery.com/packages/Microsoft.WinGet.Client/1.30.320) Windows PowerShell module. The build downloads the pinned archive from PowerShell Gallery and verifies SHA-256 before extraction. It ships the net48 runtime, manifest, formatting data, notices and license alongside Relève. It never writes to the global PowerShell module path. The installer does not install or update App Installer on your behalf.

In WSL run `npm ci`, `npm test`, `npm run build` and `npm run dev`. Open http://127.0.0.1:1420/?demo for simulation. Demo packages reset on reload. For browser tests run `npm run e2e` after building, with a Playwright Chromium browser available or CHROMIUM_PATH pointing to a compatible executable. Windows CI uses Edge.

Submit small changes with synthetic fixtures. Do not include machine inventory, personal paths or credentials. CI tests provider logic without performing updates. See the [coverage survey](docs/coverage.md) and [validation checklist](PROGRESS.md). Future work includes broader game discovery, opt-in scheduled scans and signed distribution.

[MIT license](LICENSE)

### Sign-in and priorities

The NSIS installer registers Relève for the current user's sign-in and removes the Run entry on uninstall. Disable launch in Windows Settings → Apps → Startup. Each launch refreshes applications, devices and libraries. Windows Update searches remain manual.

In Overview, expand Windows security updates and request a check to see Microsoft-rated patches in severity order. Oldest pending first uses the first local observation for the installed version, retained across newer offers. This age cannot establish a vulnerability or release date. WinGet phase percentages have no speed estimate. The kbit/s chart uses reported byte deltas and may be absent for short or silent transfers. Steam transfers appear first in Gaming when reported by the last scan.
