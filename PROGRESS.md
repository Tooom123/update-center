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
