<img src="public/pulse.svg" width="68" alt="">

# Pulse

[![Windows build and tests](https://github.com/Tooom123/update-center/actions/workflows/windows.yml/badge.svg)](https://github.com/Tooom123/update-center/actions/workflows/windows.yml)

Pulse brings software updates, Windows security checks, hardware details and game downloads into one Windows 11 desktop app. Review an update queue, pick the apps you want and follow the results locally.

**[Download the Windows x64 preview](https://github.com/Tooom123/update-center/releases)** · [Dark theme](docs/dark.png) · [Update review](docs/review.png) · [Build from source](#build-and-contribute)

![Pulse overview with simulated applications](docs/demo.png)

## Install on Windows

1. Download **Pulse-Setup.exe** and **SHA256SUMS** from the same [release](https://github.com/Tooom123/update-center/releases). The preview is unsigned. Keep Windows security protections enabled.
2. Run `Get-FileHash .\Pulse-Setup.exe -Algorithm SHA256` in PowerShell. Compare the hash with SHA256SUMS before running setup.
3. Close the running app. Run **Pulse-Setup.exe** as a standard user and open **Pulse** from Start. The version appears at the bottom of **Settings**.
4. App scans use Windows PowerShell 5.1 and the bundled Microsoft.WinGet.Client module. If WinGet is missing, install or update [Microsoft App Installer](https://apps.microsoft.com/detail/9nblggh4nns1), check the winget.exe execution alias and select **Retry scan**.

**Moving from Relève 0.1.x** — Windows lists the two names separately. Close the old version before opening Pulse. Both use the same local app identifier and storage keys. Check your settings and history in Pulse before removing the old version. Leave any option to delete application data unchecked. The installer retires the previous default startup entry. For a custom install location, check Windows Settings → Apps → Startup for duplicate entries.

Review any agreements directly. The scanner expects the [default winget source](https://learn.microsoft.com/en-us/windows/package-manager/winget/source) at https://cdn.winget.microsoft.com/cache. It does not reset sources or change policies. If a managed PC blocks Windows PowerShell or module loading, contact your administrator. Inventory of games and hardware does not depend on WinGet.

## Daily use

| Task | Action |
| --- | --- |
| Find an app or a past result | Press **Ctrl + F** and type a name, package ID or result. |
| Update only matching apps | Filter by name or status and choose **Update visible**. Clear filters for **Update All**. |
| Pick a few apps from a long queue | Choose **Deselect all**, check the apps you want and confirm. **Esc** returns to the list without installing. |
| Check security updates | In Overview, expand **Windows security updates** and request a check. See Drivers for unrated results. |


- **Overview, Updates and Installed** show WinGet records. A known installed version matching the first catalog version with an explicit negative update flag counts as up to date. Unmatched, ambiguous and uncertain records stay unknown. A catalog match cannot guarantee installer compatibility.
- **Update All** includes eligible packages in the unfiltered list. Open the **…** menu on a row to exclude that package persistently. Individual updates have the same confirmation step. Pulse runs exact package IDs and versions sequentially, with no agreement acceptance or restart flags. The bundled Update-WinGetPackage command uses Silent mode with an exact ID, version and source. Docker Desktop uses the vendor’s `install --quiet` arguments to avoid implicit license acceptance and backend changes. Windows elevation and vendor dialogs can still appear. Download size, release notes and priority are unavailable.
- **History** records per-item outcomes. Cancel remaining work between packages. A failed package is recorded and the remaining approved packages continue. Cancellation, required restarts, installer contention and provider interruptions stop the queue. Pulse rescans before offering retries. WinGet may omit restart information. A timed-out installer may keep running. Check Windows before retrying and keep Pulse open during installations.
- **Retrying one update** — choose **Review retry** in History or **Update** next to one application. If administrator rights are needed, check **Request administrator approval for this update only** and confirm. Windows asks for permission to run the signed Microsoft WinGet executable for the exact package and version. Pulse stays unelevated. This path has no live download counters. A generic installer error such as 1603 can also have other causes.
- **Gaming** reads Steam libraries with steamlocate and local Epic Games .item manifests under ProgramData. Pulse requires local file evidence and ignores incomplete records. Verified library entries may include installed tools or demos. Epic discovery examines up to 10,000 directory entries and 2 MiB per file. Scanning never opens a game client. Games stay outside Update All. If Steam flags a pending update, **Watch for download** follows the local manifest until the download starts. [Game update research](docs/game-updates.md) explains the launcher requirements.
- **Drivers** reads OS, GPU, CPU and BIOS information using CIM. **Check Windows updates** asks Windows Update Agent for applicable non-hidden updates through the configured service. This runs on request and can take up to two minutes. Review and install in Windows Settings. Driver branches, firmware and BIOS remain manual.
- **Registry** reads both uninstall views in HKLM and HKCU. Only entries with matching hive, key hash, name and version are combined across views. Registry entries may overlap with WinGet and stay outside dashboard counts.
- **Settings** controls appearance and restores excluded packages.

### Sign-in and priorities

The NSIS installer registers Pulse for the current user's sign-in and removes the Run entry on uninstall. Disable launch in Windows Settings → Apps → Startup. Each launch refreshes applications, devices and libraries. Windows Update searches remain manual.

In Overview, expand Windows security updates and request a check to see Microsoft-rated patches in severity order. Oldest pending first uses the first local observation for the installed version, retained across newer offers. This age cannot establish a vulnerability or release date. WinGet phase percentages have no speed estimate. The kbit/s chart uses reported byte deltas and may be absent for short or silent transfers. Steam transfers appear first in Gaming when reported by the last scan.

## Game updates and transfers

![Transfer panel in explicit demo mode](docs/transfers.png)

- **Steam** — requires installed state, an installed build and depots, and a non-empty executable outside known support folders. Inspection stops after five directory levels or 4,096 entries per game. Shared redistributables, duplicate IDs and unverified installations are hidden. **Track transfer** reads the selected manifest while Gaming is open. Steam writes counters intermittently. Stop tracking only stops observation.
- **Epic** — requires a complete application manifest with an existing local launch executable inside the installation directory. Missing files, add-on records and unsupported paths are skipped. These conservative checks can omit valid installations.
- **Gaming → Game updates** offers an explicit minimized start for the signed Steam client. Steam controls scheduling and may show a sign-in window. To update games already managed by Legendary, put the official [0.21.1 Windows x64 binary](https://github.com/legendary-gl/legendary/releases/tag/0.21.1) at `%LOCALAPPDATA%\Programs\Legendary\legendary_windows_x64.exe`. Configure Legendary separately. Load its games and confirm one at a time. This feature is experimental. Keep other launchers closed. No automatic import, account setup, DLC install or game launch is requested.
- **WinGet** — Pulse consumes the Microsoft module’s [progress records](https://github.com/microsoft/winget-cli/blob/master/src/PowerShell/Microsoft.WinGet.Client.Engine/Helpers/InstallOperationWithProgress.cs) because [redirected CLI output can suppress progress](https://github.com/microsoft/winget-cli/blob/master/src/AppInstallerCLICore/ExecutionReporter.cpp). Byte counts are rounded. Installers without percentages use an indeterminate bar. The final package result determines success.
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

The per-user NSIS installer is written to `src-tauri/target/release/bundle/nsis/`. Use `npx tauri dev` for desktop development. Both commands run `npm run native-assets` to generate icons and prepare the [Microsoft.WinGet.Client 1.30.320](https://www.powershellgallery.com/packages/Microsoft.WinGet.Client/1.30.320) Windows PowerShell module. The build downloads the pinned archive from PowerShell Gallery and verifies SHA-256 before extraction. It ships the net48 runtime, manifest, formatting data, notices and license alongside Pulse. It never writes to the global PowerShell module path. The installer does not install or update App Installer on your behalf.

In WSL run `npm ci`, `npm test`, `npm run build` and `npm run dev`. Open http://127.0.0.1:1420/?demo for simulation. Demo packages reset on reload. For browser tests run `npm run e2e` after building, with a Playwright Chromium browser available or CHROMIUM_PATH pointing to a compatible executable. Windows CI uses Edge.

Submit small changes with synthetic fixtures. Do not include machine inventory, personal paths or credentials. CI tests provider logic without performing updates. See the [coverage survey](docs/coverage.md) and [validation checklist](PROGRESS.md). Future work includes broader game discovery, opt-in scheduled scans and signed distribution.

[MIT license](LICENSE)
