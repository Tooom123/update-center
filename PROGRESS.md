# M1 checkpoint

Implemented desktop source, structured WinGet adapter, review queue, local state, simulated provider, frontend tests and Windows workflow. Native validation pending.

Linux checks run
- `git status -sb`, `git remote -v`, `git log -3 --oneline` found no usable repository. `git init -b main` blocked by read-only .git. Used `git init --bare -b main .history` then `export GIT_DIR=$PWD/.history GIT_WORK_TREE=$PWD` and `git config core.bare false`.
- `gh auth status` failed with network denial. No public push. Quota unavailable.
- `npm ping --fetch-retries=0` failed. `npm install --offline --no-audit --no-fund` lacked registry metadata. Extracted locally cached npm tarballs with a temporary helper (`node /tmp/cache.cjs`). No lockfile generated. Repeat a clean install in CI.
- `npm test` passed five tests. `npm run build` passed TypeScript and Vite. No lint setup. Rust, Windows, CI and installer behavior unverified.

Resume in a network-enabled shell with writable Git metadata. First check whether the actual .git directory contains existing history or remotes. Preserve any existing work and verify ownership and visibility before pushing. For an empty project use the following from the project root in Bash.

```bash
unset GIT_DIR GIT_WORK_TREE
git init -b main
git fetch ./update-center.bundle main
git reset --mixed FETCH_HEAD
git status --short
git remote -v
git log -p
gh auth status
# If authentication is missing run gh auth login
# Only with no remote and after reviewing the history
gh repo create update-center --public --source=. --remote=origin --push
```

Follow README on Windows. Verify module fields, source filtering, duplicate handling, prompts, timeout and reboot exit codes before authorizing any live upgrade. Add registry inventory and reliable current status next.

## After initial publication

Owner confirmed the public main branch at b21a812 and a successful Windows workflow for that revision. Earlier recovery steps are obsolete. Added docs/coverage.md with source links and integration priorities. In the restricted workspace use the separate .history Git directory on branch catalog based on published main. Normal .git is read-only. GitHub API and SSH DNS failed here.

Added independent native devices and libraries scans, read-only Steam/Epic discovery, Epic parser fixtures and fixed support destinations. Commands: git diff --cached --check. No local cargo or pwsh. Validate device.ps1 and cargo test on Windows. The first git push git@github.com:Tooom123/update-center.git HEAD:main failed at DNS resolution.

## Inventory checkpoint

Added Gaming, Drivers and Registry views. Additional sources are read-only and separate from WinGet. Steam and Epic actions open official guides only. Commands: npm test (9 passed), npm run build (passed), git diff --cached --check. Windows CI now includes a device schema smoke test. New native code and CI remain unverified. No installs attempted. Quota unavailable.

Publication attempts failed with SSH DNS errors. The new commits are based on b21a812. Use inventory.bundle, not the original update-center.bundle. To resume from the shared checkout on main with the matching files, run the following in WSL. Stop on any difference. Verify origin before pushing.

```bash
git fetch ./inventory.bundle catalog &&
git merge-base --is-ancestor HEAD FETCH_HEAD &&
git add -- .github/workflows/windows.yml PROGRESS.md README.md docs/coverage.md src-tauri/Cargo.toml src-tauri/src/{device.ps1,inventory.rs,main.rs} src/{InventoryPanel.tsx,inventory.test.ts,inventory.ts,main.tsx} &&
git diff --cached --quiet FETCH_HEAD &&
git merge --ff-only FETCH_HEAD &&
git push origin main
```

Next: check Windows workflow, validate against local installations per README, test official launcher handoffs before enabling them, and investigate reliable current-version evidence.

## Distribution
Normal Git and network access restored. main and GitHub matched aa30777. Supersede all earlier bundle instructions. Verified npm ci, npm audit (clean after Vitest upgrade), npm test (9 passed) and npm run build. Pin npm dependencies and Tauri CLI. Windows workflow now tests in release mode and archives the unsigned executable, SHA-256, license, README and Cargo.lock for 30 days.

## WinGet safety
aa30777 passed Windows CI. Verified official WinGet source URL and installer result codes. Added tests/scan.ps1 with synthetic packages and a rejected alternate source. Hardware scan uses built-in Windows PowerShell independently. Ran rustc --edition 2021 --test src-tauri/src/policy.rs -o /tmp/update-center-policy && /tmp/update-center-policy (3 passed). New PowerShell behavior awaits CI.

## Desktop workflow
06a2eac passed Windows CI. Downloaded its artifact via gh run download 50104407885 -n Update-Center-Windows-x64 and verified sha256sum -c SHA256SUMS and file update-center.exe (Windows x64 GUI). Pinned the generated Cargo.lock. Refined dashboard, review, status evidence, keyboard focus, appearance, history and exclusion recovery. Added Playwright coverage using the built frontend and a real demo screenshot. npm test (11 passed), npm run lint, npm run build, npm audit and CHROMIUM_PATH=<cached Chromium headless shell> npm run e2e (4 passed). Tests use Playwright routes for dist files because HTTP loopback probing timed out here. Windows CI uses Edge.
