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
