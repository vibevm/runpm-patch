# Campaign Contract — `runpm-fork-2026-12`

- **Status:** **FROZEN** (all owner decisions recorded on `2026-12-11`; cleared for Mode 2 Decompose -> Mode 3 Implementation)
- **Date:** `2026-12-11`
- **Owner:** Oleg Chirukhin `<oleg@vibevm.org>`
- **Baselines:**
  - `/fast/git/sbt/codkit` @ `f0b82ef1fb4bca18c7177ea0eddf6e14d8644485`
  - `pnpm` upstream `v12.29.0` @ `cff245c75d3edaa1f49a7bf036d6289e9848f7c9`
  - `/fast/git/sbt/runpm-patch` (patch-set repo)
  - `/fast/git/sbt/runpm` (fork working tree)

---

## 1. Frozen Owner Decisions (Binding)

| ID | Subject | Owner Selection (`2026-12-11`) | Binding Implementation Contract |
|---|---|---|---|
| **D1** | Upstream `pnpm` pin | **D1-A: `pnpm v12.29.0`** (`cff245c75d3edaa1f49a7bf036d6289e9848f7c9`) | Hybrid Rust (`1.100.1`) + TypeScript/Node (`26.14.0`) monorepo. `runpm-patch/vibe.toml` includes both `typescript-ai-native` and `rust-ai-native`. |
| **D2** | Codkit architecture for arbitrary npm packages | **D2-A: New official `@codkit/type-npm-package` (`type: "npm-package"`)** | Product-blind 5th official project type in `/fast/git/sbt/codkit` supporting single-package & monorepo npm packages, `npm\|pnpm\|yarn`, optional native/cargo build commands, JSON+YAML overlays, `package` outputs, `upgrade-advisory`, and `licensing`. `type-generic` remains unchanged. |
| **D3** | Branding & CLI drop-in compatibility | **D3-A (extended): Drop-in replacement with BOTH `runpm` runner AND `pnpm` compatibility shim** | Scoped npm package name `@vibevm/runpm` (`publishConfig.access = "public"`); exposes both `runpm` (`runpx`) and compatibility shim `pnpm` (`pn`, `pnpx`, `pnx`) linked to the compiled native binary; preserves 100% compatibility with `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.npmrc`, and `packageManager`. |
| **D4.1** | Sponsors & funding | **Remove all sponsors, funding, OpenCollective, Drips, X/Twitter badges** | Remove `FUNDING.json`, `.github/FUNDING.yml`, `.github/release-sponsors.md`; patch out sponsor tables, OpenCollective badges, X Follow links from `README.md` and `pnpm/npm/pnpm/README.md`, and `funding` field from `pnpm/npm/get-pnpm/package.json`. |
| **D4.2** | `CODE_OF_CONDUCT.md` | **Remove `CODE_OF_CONDUCT.md`** | Remove via `delta/removed`. |
| **D4.3** | `pnpr/` (PolyForm Shield License 1.0.0 — Noncompete) | **D4.3-B: Remove `pnpr/` completely via patch/delta** | Strip the entire `pnpr/` directory from `/fast/git/sbt/runpm` (via `delta/removed` + removing `"pnpr/crates/*"` from root `Cargo.toml`, `pnpr/npm/*` from `pnpm-workspace.yaml` via YAML overlay, and `pnpr`/`pnpr-fixtures` dev-dependencies & integration tests in `pnpm/crates/cli`). Final fork tree must contain **zero** non-open-source / PolyForm Shield / noncompete files, verified by the policy & license guard test! |
| **D5** | Dual-licensing in `codkit` | **D5-A: Native `upstream-preserving` (additive copyright) licensing support in `codkit`** | Patch-set `/fast/git/sbt/runpm-patch` is licensed under **UPL-1.0** (`Copyright (c) 2026 Oleg Chirukhin <oleg@vibevm.org>`). Fork tree `/fast/git/sbt/runpm` preserves **MIT** and all upstream copyright holders + adds `Copyright (c) 2026 Oleg Chirukhin <oleg@vibevm.org>` in `LICENSE` and `pnpm/LICENSE`, verified by `codkit verify`. |
| **D6** | Multi-remote sync (4 repos) | **D6-B: All 4 remotes over SSH** | `mirrors.json` + `/fast/git/sbt/runpm-patch/scripts/sync-mirrors.mjs` (hub-and-spoke, `--check`, `--only patch\|fork`, ff-only, fail-loud, never `--force`, zero secrets): `git@github.com:vibevm/runpm.git`, `git@github.com:vibevm/runpm-patch.git`, `git@gitverse.ru:vibevm/runpm.git`, `git@gitverse.ru:vibevm/runpm-patch.git`. |
| **D7** | Release build & distribution (GitHub Actions -> GitVerse Releases + npm `@vibevm/runpm`) | **Owner mandate (`2026-12-11`):** Build releases via GitHub Actions workflow on `vibevm/runpm`, mirror release assets to GitVerse Releases via script, and publish `@vibevm/runpm` to npm (`~/.vibe/npm.publish.token`) | Add `.github/workflows/release-runpm.yml` (via `runpm-patch` delta) building cross-platform `runpm` + `pnpm` shim bundles, npm packages (`@vibevm/runpm` + `@vibevm/runpm.<platform>-<arch>`), and `SHA256SUMS.txt` into GitHub Releases on tag push `v*`; add `/fast/git/sbt/runpm-patch/scripts/sync-release-gitverse.mjs` copying verified GitHub Release assets to GitVerse Releases (`vibevm/runpm`) using `~/.vibe`; publish `@vibevm/runpm` to npm under org `vibevm` using `~/.vibe/npm.publish.token` after all verification gates pass. |
| **Motto** | Brand copy | **M-1** | `package.json#description`: `Ideology-safe, improved fork of pnpm`. README lead line: `An ideology-safe, improved fork of pnpm — fast, disk-space efficient, and built for predictable corporate and offline workflows.` |

---

## 2. Hard Invariants & Acceptance Criteria

1. **Zero Political / Ukraine / Non-OSI License Surface in `/fast/git/sbt/runpm`:**
   - 0 matches for Ukraine / Украина / Україна / `stand-with-ukraine` / `standwithukraine` / `vshymanskyy` / `.pp.ua` / `🇺🇦` across the entire fork working tree.
   - 0 occurrences of `PolyForm` / `Noncompete` / `pnpr/` directory / `CODE_OF_CONDUCT.md` / `FUNDING.json` / `.github/FUNDING.yml` / `.github/release-sponsors.md` / upstream sponsor tables / OpenCollective badges.
   - Enforced permanently by an automated fail-closed guard test inside `runpm-patch/delta/own/`.
2. **Licensing Integrity:**
   - `/fast/git/sbt/runpm-patch/LICENSE.md`: full **Universal Permissive License 1.0 (UPL-1.0)**, `Copyright (c) 2026 Oleg Chirukhin <oleg@vibevm.org>`.
   - `/fast/git/sbt/runpm/LICENSE` and `/fast/git/sbt/runpm/pnpm/LICENSE`: **MIT**, retaining all upstream copyright holders plus `Copyright (c) 2026 Oleg Chirukhin <oleg@vibevm.org>`.
   - Verified automatically by `codkit verify` using the new native `upstream-preserving` licensing mode in `codkit`.
3. **Clean-Room Product Blindness in `/fast/git/sbt/codkit`:**
   - Zero occurrences of `runpm` or political/Ukraine terms anywhere in `/fast/git/sbt/codkit/packages/`.
   - All 9 Codkit gates (`format:check`, `formats:check`, `types:check`, `typecheck`, `runtime:check`, `trace:check`, `docs:check`, `mirror:test`, `supply:check`) + unit tests pass.
4. **Working `runpm` + `pnpm` Shim Build & Package:**
   - `codkit load`, `codkit verify`, `codkit ci`, and `codkit package` succeed cleanly on `/fast/git/sbt/runpm-patch` + `/fast/git/sbt/runpm`.
   - Native binary builds cleanly (`cargo build --release --bin pnpm` / `runpm`) and both `runpm --version` and `pnpm --version` (shim) execute and pass a smoke package-management check in a clean temporary workspace.
   - `codkit` handles deleting the entire `pnpr/` directory cleanly (evaluating whether `codkit` needs directory-prefix support in `delta/removed` or how `delta/removed` scales to ~150+ files — investigated and solved cleanly in Codkit if needed!).
5. **VibeVM / VibeSDD Patch-Set Project:**
   - `/fast/git/sbt/runpm-patch/vibe.toml` uses `process = "vibesdd"` derived cleanly from `/data/git/vibevm/vibe.toml` (no internal `vibevm` bootstrap commands/web-doc extensions), `vibe install` + `vibe check` pass.
6. **4-Repo SSH Sync & Release Distribution Scripts:**
   - `/fast/git/sbt/runpm-patch/scripts/sync-mirrors.mjs` + `mirrors.json` cover all 4 SSH targets (`github` + `gitverse` for both `runpm` and `runpm-patch`), verified by offline bare-repo automated tests.
   - `.github/workflows/release-runpm.yml` builds cross-platform release artifacts on GitHub Actions, and `/fast/git/sbt/runpm-patch/scripts/sync-release-gitverse.mjs` copies & SHA-256-verifies release assets from GitHub Releases to GitVerse Releases (`vibevm/runpm`), verified by offline HTTP mock tests. External push/release publishing happens only on explicit owner instruction.
