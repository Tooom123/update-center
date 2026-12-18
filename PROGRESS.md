# Update Center checkpoint

GitHub main is authoritative. Old .history and bundle files belong to early development and are no longer needed for publication. Work from the normal repository. Only push after inspecting staged changes.

## Delivered

- aa30777 passed Windows CI for the first registry, hardware and games implementation.
- 06a2eac added reproducible npm installs and checksummed Windows artifacts. Verified the first x64 PE via gh run download 50104407885 -n Update-Center-Windows-x64, sha256sum -c SHA256SUMS and file update-center.exe.
- 878da1a strengthened WinGet source checks, restart handling and independent Windows PowerShell device inventory.
- 7729910 added the dashboard, recovery of exclusions, Cargo.lock and browser tests. Its Windows lint failed because local formatting inherited an external configuration. Added repository-local .prettierrc.json and .gitattributes.
- Added on-demand Windows Update Agent discovery and fixed Steam and Epic launcher destinations. Updated README and browser tests.

## Local verification

- npm ci, npm audit, npm run lint, npm test (11 tests), npm run build
- CHROMIUM_PATH pointing to cached Chromium headless shell, npm run e2e (5 tests against dist using Playwright routes)
- rustc --edition 2021 --test src-tauri/src/policy.rs -o /tmp/update-center-policy && /tmp/update-center-policy (3 tests)
- gh run list -L 3, gh run view RUN_ID --log-failed, gh run download RUN_ID -n Update-Center-Windows-x64
- Windows CI runs the release build, Cargo tests, synthetic PowerShell tests and a local device schema check. Inspect the latest main run before distribution.

## Remaining Windows validation

On a Windows 11 x64 test machine compare the inventory with winget list --source winget, Device Manager and both launchers. Check an extra Steam library and an absent launcher. Confirm Windows Update results against Settings. Test missing module, signed-out launcher and offline states. Verify keyboard-only review and cancellation with simulated data. A real package installation, UAC, installer prompts, restart behavior and launcher protocol handling still require supervised validation. Never install real updates for a test without authorization.

Next milestones include signing, additional launcher adapters, optional scheduled scans and notifications. No automatic firmware changes, forced restart, background installation or paid service.

## Relève design
67994fe passed native CI. Rebranded the window and executable as Relève (releve.exe). Keep the Tauri identifier, storage keys and repository URL stable. npm run icons creates native assets from public/releve.svg. Added local Inter type and its license. Ran npm run build, npm test (11 passed) and npm run e2e with cached Chromium (5 passed). A separate reviewer assessed screenshots only. Follow up on compact layout, controls, visual hierarchy and icon treatment.

## Visual review and delivery
Two independent screenshot-only review rounds by the same reviewer. Replaced pastel app tiles and wireframe curves with monochrome glyphs and angles from the monogram. Grouped filters, distinguished Windows Update from Scan apps, moved exclusions to the row menu and reserved checkboxes for review. Fixed compact scrolling and keyboard dismissal. Generated the Windows icon from public/releve.svg. The first design run failed the CSS format check. Re-ran Prettier and npm run lint successfully.
Local commands: npm run icons, npm run build, npm run lint, npm audit (clean), npm test (11 passed), CHROMIUM_PATH pointing to cached Chromium npm run e2e (7 passed including 800x540 and 60 long package identifiers). View docs/demo.png, docs/dark.png, docs/review.png. New artifact and executable names are Releve-Windows-x64 and releve.exe. Use gh run list -L 1 and gh run download RUN_ID -n Releve-Windows-x64 to check distribution. No live installs were attempted.

4b2865d built releve.exe on Windows. The first Edge test exceeded 15 seconds during browser setup on the hosted runner, before assertions. Six other scenarios passed. Increased the hosted runner timeout for Edge startup and setup. No test cases or assertions removed.

## 0.1.1 setup
Replaces the fixed pwsh.exe path and global module requirement. A current-user NSIS setup packages a private, SHA-256 pinned Microsoft.WinGet.Client 1.30.320 for Windows PowerShell 5.1. App scans check the WinGet alias before launch and show specific recovery instructions. The artifact now contains Releve-Setup.exe instead of the standalone releve.exe. Earlier distribution notes are obsolete.

Local commands: node scripts/prepare-winget.mjs (verified pinned package), npm audit (clean), npm run lint, npm test (11 passed), npm run build, CHROMIUM_PATH pointing to cached Chromium npm run e2e (8 passed). Windows CI checks module import from extracted installer contents without installing system software. Still validate interactive setup and first scan on a clean Windows 11 workstation with and without App Installer. No live software updates authorized.

## 0.1.2 game handoff and transfer monitor

Steam requests the selected game page and polls only that local manifest. Epic requests updatecheck only for complete known identities. Never send a launch or install command to a game client. WinGet forwards bounded numeric progress records, with an indeterminate fallback. No raw console output leaves the native process. The UI distinguishes transfer, staging and installer results. Reference interfaces: https://dev.epicgames.com/docs/epic-games-store/protocol-activation and https://docs.rs/steamlocate/2.1.1/steamlocate/app/struct.App.html. WinGet format reference: https://github.com/microsoft/winget-cli/blob/master/src/AppInstallerCLICore/ExecutionProgress.cpp

Local checks: rustc --edition 2021 --test src-tauri/src/transfers.rs -o /tmp/rel-tr-tests && /tmp/rel-tr-tests (2 passed), npm run lint, npm test (14 passed), npm run build, CHROMIUM_PATH pointing to cached Chromium npm run e2e (10 passed). Captured docs/transfers.png in explicit simulation. Windows CI validates packaging. Verify live Steam navigation, counter cadence, Epic requests and CLI output on a signed-in Windows desktop before claiming live compatibility. No real updates performed.

## 0.1.3 quiet updates and local-only libraries
Supersedes launcher handoff and external support actions. Require Steam installed state, build, depots and bounded local executable evidence or an Epic application with a real local launch executable. Reject stale records, shared Steam redistributables, duplicate Steam IDs, incomplete installs and path escapes. Game clients retain ownership of patching. Only active Steam transfers expose tracking. No external URI launch commands remain.

WinGet uses --silent and --disable-interactivity. Docker.DockerDesktop receives only install --quiet through --override because the manifest can include --accept-license and backend flags. Confirmations remain in Relève. UAC and vendor UI cannot be guaranteed invisible. Test with Git and Docker only after authorization.
Commands: rustc --edition 2021 --test src-tauri/src/installed.rs -o /tmp/releve-installed && /tmp/releve-installed (1 passed), rustc --edition 2021 --test src-tauri/src/policy.rs -o /tmp/releve-policy && /tmp/releve-policy (4 passed), npm run lint, npm test (14 passed), npm run build, CHROMIUM_PATH pointing to cached Chromium npm run e2e (10 passed). No real installations or launcher starts. Verify the per-user installer via Windows CI.

## Sign-in, priorities and transfer reporting

Added per-user NSIS startup and uninstall hooks, first-observed pending age, on-demand Windows severity ranking, active Steam sorting, WinGet percent and localized byte parsing and time-scaled kbit/s charts. Launch scan already existed. No new launcher or vendor installer control. Quota unavailable.

Passed npm run lint, npm test (15), npm run build, rustc --edition 2021 --test src-tauri/src/transfers.rs -o /tmp/releve-transfer && /tmp/releve-transfer (4), CHROMIUM_PATH=$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run e2e (11 outside sandbox after Chromium socket denial). Windows CI and live validation pending. Check tests/windows-update.ps1, NSIS registration/removal and actual WinGet output on Windows. Verify BlueStacks vendor support before any custom switches. No live installs.

## 0.1.4 desktop review and pending Steam games

Two developer/reviewer cycles in Chromium at 800×540 and 1080×740, including dark mode and a synthetic 2,000-row search. Compact dashboard, active filters, session-shared Windows results, demo chart and pending Steam watch. Captured docs screenshots in explicit demo. Game provider findings in docs/game-updates.md. Published unsigned v0.1.3 from Windows run 50327994068 after sha256sum -c SHA256SUMS. Added GitHub description and topics. Quota unavailable.

Passed npm run lint, npm test (16), npm run build, CHROMIUM_PATH=$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run e2e (12). Check Windows CI for this commit and verify SHA256SUMS before publishing v0.1.4. Next validate live pending-to-download transitions, installer and sign-in on Windows. Views below the supported 800px minimum may clip with zoom. No live installs.

Windows run 50331116164 passed for 7cd7587, including Rust, Edge, PowerShell and packaging. Published unsigned v0.1.4 with gh release create --prerelease after gh run download 50331116164 -n Releve-Windows-x64 -D /tmp/releve-014 and (cd /tmp/releve-014 && sha256sum -c SHA256SUMS). GitHub asset digest matched. Next review the Node 20 action deprecation warning and validate on a real gaming PC.

## 0.1.5 WinGet progress and optional game actions

Confirmed existing Windows installation and process at 0.1.4. Replaced redirected CLI progress with the bundled module's asynchronous Progress stream. Windows PowerShell 5.1 loaded the real cmdlet and ran tests/upgrade.ps1 with a temporary mock module via python3 /tmp/ps-test.py in WSL. No actual upgrade. Added a title bar, version in Settings, pinned Legendary adapter and optional signature-checked minimized Steam startup. Simplified GitHub description and topics. Quota unavailable.

Passed npm run lint, npm test (16), npm run build, CHROMIUM_PATH=$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run e2e (13), rustc --edition 2021 --test src-tauri/src/transfers.rs -o /tmp/transfer15 && /tmp/transfer15 (2), rustc --edition 2021 --test src-tauri/src/policy.rs -o /tmp/policy15 && /tmp/policy15 (3). Next verify Windows CI, publish checked asset, test live JDK progress and Legendary with owner approval. No real updates or client starts.

Windows CI 50335803715 passed for 55c9f9f (10 Rust tests, 13 Edge tests, PowerShell fixtures, app packaging). Published unsigned v0.1.5 via gh release create --prerelease. Ran gh run download 50335803715 -n Releve-Windows-x64 -D /tmp/releve-015 and (cd /tmp/releve-015 && sha256sum -c SHA256SUMS). GitHub asset digest matched. Windows host remains on 0.1.4. No owner-approved live game or JDK upgrade performed.

## Pulse 0.2.0

Renamed UI, icon, binaries, per-user setup, docs, screenshots, package metadata, internal environment variables and GitHub description. Preserved the original bundle ID, storage keys and repository URL. The new installer replaces the previous default sign-in command only when the exact old path matches. Windows may show both versions until the previous app is uninstalled. Keep shared app data. Added filtered update queues, bulk review, history search, Ctrl+F and Escape. Quota unavailable.

Ran npm run icons, npm run build, npm run lint, npm test (16 passed), CHROMIUM_PATH=$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run e2e (14 passed). Refreshed four screenshots in explicit demo mode with simulated desktop controls. Next verify native Windows packaging and publish checked assets. Live migration and installation remain untested. No installed software changed.

Windows run 50340915204 passed for 07a74de, including 10 Rust tests, Edge, PowerShell and extracted pulse.exe product identity. Published v0.2.0 with gh release create --prerelease. Ran gh run download 50340915204 -n Pulse-Windows-x64 -D /tmp/pulse-020 and (cd /tmp/pulse-020 && sha256sum -c SHA256SUMS). GitHub asset digest matched. Next validate migration and live progress with owner approval. GitHub still warns about Node 20 action versions.

## Pulse 0.2.1 queue recovery

Package-level failures now continue to the next approved item. Cancellation, busy installers, restart requirements and provider interruptions still stop the queue with a reason. Post-scan retries require matching identity and versions. Optional per-item UAC uses the verified Microsoft package manager and exact arguments. No automatic elevation, agreement acceptance or restart.

Passed npm run lint, npm test (17, including a 23-item failure fixture), npm run build, CHROMIUM_PATH=$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run e2e (15), rustc --edition 2021 --test src-tauri/src/policy.rs -o /tmp/pulse-policy21 && /tmp/pulse-policy21 (4). Windows PowerShell fixtures tests/upgrade.ps1 and tests/elevated-upgrade.ps1 passed from WSL using temporary wrappers python3 /tmp/ps-test.py and python3 /tmp/check-elevated21.py. No real upgrade or elevation. Verify Windows CI, publish checked asset, validate a real retry only with permission. Quota unavailable.

Windows CI 50343412720 passed for c0f14e8, including 11 Rust tests, Edge, PowerShell and packaging. Published v0.2.1 using gh release create --prerelease. Ran gh run download 50343412720 -n Pulse-Windows-x64 -D /tmp/pulse-021 and (cd /tmp/pulse-021 && sha256sum -c SHA256SUMS). GitHub asset digest matched. Live retry remains unverified.
