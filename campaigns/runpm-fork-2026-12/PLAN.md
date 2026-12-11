# Execution Plan — `runpm-fork-2026-12` (Mode 2 Decompose — FROZEN)

- **Contract:** [CONTRACT.md](CONTRACT.md) (`FROZEN`, `2026-12-11`)
- **Rule Owner:** `flow:org.vibevm.sdd/bounded@1.0.15` (`neon-decompose.md`)
- **Status:** `FROZEN` (Gate F cold review completed on `2026-12-11`; all 7 concrete findings integrated)

---

## Frozen Completion List (4 Phases, 9 Entries)

Anything not listed below is out of scope for this campaign. Every entry has explicit prerequisites, concrete write areas, and one exact verification command.

---

### Phase 1 — Codkit Engine & `@codkit/type-npm-package` (`/fast/git/sbt/codkit`)

#### `E1.1` — Declarative upstream file/directory pruning in `delta/removed.json` (v2)
- **Status:** `pending`
- **Depends on:** none
- **Outcome:** Extend `delta/removed.json` (`PROP-005`) with backward-compatible schema v2 (`z.union([z.literal(1), z.literal(2)])`, preserving the declared version `1 | 2` through `parseRemoved` -> `serializeRemoved`) supporting `kind: "directory"` and optional `materialize: true` on `file` and `directory` entries (with mandatory `contractTests`; `directory` and `materialize` refused under v1, v3 refused):
  - `syncEngine` / `generatedBranch`: deterministically remove declared materialized upstream files or entire directory subtrees from the generated branch `codkit/applied/<pin>` and working tree; `assertGeneratedTargetOwnership()` refuses exact/prefix collisions against `own`, `own-extension`, `patch`, `overlay`, and `resource`; `restoreDeltaBytesOf` skips removal artifacts;
  - `saveEngine`: expand materialized directory removals into concrete pruned paths from `pinEntries` inside `saveMaterializationTargets` / `nonPatchTargets` so `assertNothingMoved()` passes cleanly; exempt materialized removed targets from `DELETES-UPSTREAM-FILE` in `planFile`;
  - `verifyEngine`: validate `removed.json` v1/v2 schema & safe relative paths, verify materialized targets exist at the pin and are absent on `codkit/applied/<pin>`, and treat pruned paths (exact `file` or `<target>/` `directory` prefix) as explained interventions in `checkCompleteness`;
  - `cycleClassify` / `cycleClassifyLayers` / `cycleRegenerate` / `cycleRegenerateMetadata`: classify materialized removals (detecting `target-deleted` if upstream already removed the target, preserving surviving directory removals across upgrades even when upstream adds new files inside the pruned subtree) while keeping `assertComplete` consistent;
  - `inventory.ts`: also scan `.mjs` files under `delta/own/` in `ownTestIds()` / `declaredTestIdsInSources` so ESM Node test guards work cleanly for arbitrary npm packages;
  - Update `vibevm/vibespecs/modules/codkit/PROP-005-delta-layers.xml` and `vibevm/vibespecs/modules/codkit/public-formats.json` (`id: "removed"`, `version: 2`, `observedVersions: [1, 2]`, adding `removedPrune.test.ts`).
- **Write area:** `/fast/git/sbt/codkit/packages/codkit/src/lib/layers/removed.ts`, `generatedBranch.ts`, `syncEngine.ts`, `saveEngine.ts`, `verifyEngine.ts`, `cycleClassify.ts`, `cycleClassifyLayers.ts`, `cycleRegenerate.ts`, `cycleRegenerateMetadata.ts`, `inventory.ts`, `packages/codkit/test/unit/removed.test.ts`, `packages/codkit/test/unit/removedPrune.test.ts`, `vibevm/vibespecs/modules/codkit/PROP-005-delta-layers.xml`, `vibevm/vibespecs/modules/codkit/public-formats.json`.
- **Check:** `cd /fast/git/sbt/codkit && npx vitest run packages/codkit/test/unit/removed.test.ts packages/codkit/test/unit/removedPrune.test.ts packages/codkit/test/unit/verifyEngine.test.ts`

#### `E1.2` — Native `upstream-preserving` additive-copyright licensing mode in `codkit`
- **Status:** `pending`
- **Depends on:** `E1.1` (both touch `verifyEngine.ts` and `saveEngine.ts`)
- **Outcome:** Add a clean, product-blind `upstreamPreserving` licensing policy option (`PROP-016#TYPE-AREA-LICENSING`, `PROP-019`):
  - `packages/type-api/src/licensing.ts` & `packages/type-api/src/index.ts`: add and export `UpstreamPreservingLicensing` (`patchSetLicence`, `patchSetLicenceFile`, `preservedExpression`, `additiveNotice`, `upstreamLicenceFiles`), add optional `upstreamPreserving?: UpstreamPreservingLicensing` to `LicensingArea`, and validate it in `licensingShapeProblems()`;
  - `packages/codkit/src/lib/verifyLicensing.ts`: evaluate `type.licensing?.upstreamPreserving` **before** the `readLicensingDeclaration === null` early return (staying a no-op when neither `codkit.licensing.json` nor `upstreamPreserving` is present): verify (a) patch-set `patchSetLicenceFile` (`LICENSE.md`) exists and contains `patchSetLicence` + `additiveNotice`, (b) patched `upstreamLicenceFiles` preserve every upstream `Copyright` line from the pin AND contain `additiveNotice`, and (c) declared manifest `license` fields preserve `preservedExpression` — emitting `LICENSE-SURFACE` findings on any violation;
  - `packages/codkit/src/lib/licensingSurfaces.ts`, `verifyEngine.ts`, `saveEngine.ts`: extend `##LICENCE-DOCUMENT-EXEMPTION` to `type.licensing?.upstreamPreserving?.upstreamLicenceFiles` for **modify** `.ckpatch` files (bypassing `parseMarkers` / `checkHunksInsideMarkers` for extensionless `LICENSE` files).
  - Existing `codkit.licensing.json` replacement flow stays 100% unchanged.
- **Write area:** `/fast/git/sbt/codkit/packages/type-api/src/licensing.ts`, `packages/type-api/src/index.ts`, `packages/codkit/src/lib/verifyLicensing.ts`, `packages/codkit/src/lib/licensingSurfaces.ts`, `packages/codkit/src/lib/verifyEngine.ts`, `packages/codkit/src/lib/saveEngine.ts`, `packages/codkit/test/unit/verifyLicensingPreserving.test.ts`, `vibevm/vibespecs/modules/codkit/PROP-016-project-types.xml`, `vibevm/vibespecs/modules/codkit/PROP-019-organization-licensing.xml`.
- **Check:** `cd /fast/git/sbt/codkit && npx vitest run packages/codkit/test/unit/verifyLicensingPreserving.test.ts`

#### `E1.3` — 5th official project type `@codkit/type-npm-package` (`type: "npm-package"`)
- **Status:** `pending`
- **Depends on:** `E1.2`
- **Outcome:** Implement and register product-blind `@codkit/type-npm-package` (`id: "npm-package"`, version `1.1.0`, `packages/type-npm-package`):
  - `configSchema`: `ownRoot`, optional `packageRoot` (default `.`), `monorepo`, `packageManager` (`npm|pnpm|yarn`), `overlayTargets` (JSON or YAML with optional `pnpmWorkspace`/`pnpmLockfile`), `commands` (`install`, `lint`, `build`, `compile`, `test` with `ownGlobArg`, `package`), `dependencyProof` (override or manager-aware default: `pnpm` -> `node_modules/.modules.yaml` / `pnpm-lock.yaml`, `npm` -> `node_modules/.package-lock.json` / `package-lock.json`, or `none` when no npm install step is needed for pure native/Cargo builds), `outputs`, `packageScratch`, `cleanupWhitelist`, `ownBuildOutputs`, `identity` (`manifestPath`, `nameField`, `tagPattern`, `extraFingerprints`), `licensing` (`replace` or `upstreamPreserving`);
  - Unconfigured `capabilities` (`['config-overlay', 'upgrade-advisory', 'licensing']`) & `configurableCapabilities` (`['build-channels']`) matching `type-manifest.json` 1:1;
  - Register in `packages/codkit/package.json` (`"@codkit/type-npm-package": "1.1.0"`), workspace link under `node_modules/@codkit/type-npm-package`, root `package.json` (`typecheck`, `runtime:build`), `packages/codkit/config/type-registry.json`, `packages/type-npm-package/{package.json,type-manifest.json,tsconfig.json,tsconfig.runtime.json,npm-shrinkwrap.json,README.md,LICENSE.md}`, specs in `vibevm/vibespecs/modules/npm-package/` + updated `specmap.json` for `trace:check`, and update `packages/codkit/test/unit/typeRegistry.test.ts` & `packages/codkit/test/e2e/types.test.ts` for the 5 official types.
  - Zero product-specific tokens (`engineBlindness.test.ts` green).
- **Write area:** `/fast/git/sbt/codkit/packages/type-npm-package/**`, `packages/codkit/package.json`, `packages/codkit/config/type-registry.json`, `package.json`, `specmap.json`, `vibevm/vibespecs/modules/npm-package/**`, `packages/codkit/test/unit/typeRegistry.test.ts`, `packages/codkit/test/e2e/types.test.ts`.
- **Check:** `cd /fast/git/sbt/codkit && npm run runtime:build && npx vitest run packages/type-npm-package/test packages/codkit/test/unit/engineBlindness.test.ts packages/codkit/test/unit/typeRegistry.test.ts packages/codkit/test/e2e/types.test.ts`

#### `E1.4` — Full Codkit gate suite & commit
- **Status:** `pending`
- **Depends on:** `E1.1`, `E1.2`, `E1.3`
- **Outcome:** Format all TS files, rebuild runtime (`npm run runtime:build`), regenerate docs if needed, pass all 9 Codkit gates (`format:check`, `formats:check`, `types:check`, `typecheck`, `runtime:check`, `trace:check`, `docs:check`, `mirror:test`, `supply:check`) + affected unit suites, and commit cleanly to `/fast/git/sbt/codkit` (`main`, human-authored Conventional Commit, zero AI attribution).
- **Write area:** `/fast/git/sbt/codkit`.
- **Check:** `cd /fast/git/sbt/codkit && npm run format:check && npm run formats:check && npm run types:check && npm run typecheck && npm run runtime:check && npm run trace:check && npm run docs:check && npm run mirror:test && npm run supply:check`

---

### Phase 2 — Bootstrap `/fast/git/sbt/runpm-patch` (`vibevm`/`vibesdd`) & `/fast/git/sbt/runpm`

#### `E2.1` — Initialize `/fast/git/sbt/runpm-patch` as VibeVM (`vibesdd`) + UPL-1.0 project
- **Status:** `pending`
- **Depends on:** `E1.4`
- **Outcome:** Initialize Git repo `/fast/git/sbt/runpm-patch` on branch `main`:
  - `LICENSE.md`: complete Universal Permissive License 1.0 (UPL-1.0), `Copyright (c) 2026 Oleg Chirukhin <oleg@vibevm.org>`;
  - `vibe.toml`: derived from `/data/git/vibevm/vibe.toml` (`process = "vibesdd"`, `name = "runpm-patch"`, `group = "org.vibevm.tools"`, `spec_format = "xml"`, `authors = ["Oleg Chirukhin <oleg@vibevm.org>"]`, `omnichannel`, `bounded@=1.0.15`, `vibesdd@=1.0.15`, `quickplan@=1.0.15`, `redbook` without `wal`, `typescript-ai-native`, `rust-ai-native`; no internal `vibevm` web-doc extensions);
  - `vibevm/vibespecs/PROP-001-runpm.xml` capturing `runpm` invariants;
  - `.gitignore`, `README.md`, `delta/owners.json`;
  - Run `vibe install` and `vibe check`.
- **Write area:** `/fast/git/sbt/runpm-patch` (bootstrap files).
- **Check:** `cd /fast/git/sbt/runpm-patch && vibe check`

#### `E2.2` — Clone upstream `pnpm@v12.29.0` into `/fast/git/sbt/runpm` and wire `codkit.json`
- **Status:** `pending`
- **Depends on:** `E2.1`
- **Outcome:** Clone `https://github.com/pnpm/pnpm.git` into `/fast/git/sbt/runpm` with tag `v12.29.0` (`cff245c75d3edaa1f49a7bf036d6289e9848f7c9`) checked out; configure `/fast/git/sbt/runpm-patch/codkit.json` (`type: "npm-package"`, pin `v12.29.0@cff245c75d3edaa1f49a7bf036d6289e9848f7c9`, `ownRoot: "runpm-own"`, `packageRoot: "pnpm/npm/pnpm"`, `conventionsExtensionFile: "codkit.conventions.json"` with `.toml` and `.rs` marker forms, `overlayTargets`, `commands`, `outputs`, `upstreamPreserving` licensing for `LICENSE` and `pnpm/LICENSE`); confirm `codkit status` identifies the pin cleanly (`codkit verify` turns green in `E3.1` once the `LICENSE` patches are added).
- **Write area:** `/fast/git/sbt/runpm` (upstream clone), `/fast/git/sbt/runpm-patch/codkit.json`, `/fast/git/sbt/runpm-patch/codkit.conventions.json`.
- **Check:** `/fast/git/sbt/codkit/bin/codkit status --patches-dir /fast/git/sbt/runpm-patch --fork-dir /fast/git/sbt/runpm`

---

### Phase 3 — `runpm` Delta: Depoliticization, `pnpr/` Removal, MIT+Author, Branding (`runpm` + `pnpm` shim), Policy Guard & Live Build

#### `E3.1` — Depoliticization, `pnpr/` removal (`PolyForm Shield` purge), sponsors/CoC cleanup, MIT+author licenses, initial guard
- **Status:** `pending`
- **Depends on:** `E2.2`
- **Outcome:** Author clean minimal-intervention delta in `/fast/git/sbt/runpm-patch/delta/`:
  - `delta/removed.json` (`codkitRemoved: 2`, `materialize: true`):
    - `pnpr` (`kind: "directory"`) — purges entire PolyForm Shield License 1.0.0 noncompete subtree;
    - `CODE_OF_CONDUCT.md`, `FUNDING.json`, `.github/FUNDING.yml`, `.github/release-sponsors.md` (`kind: "file"`);
  - `delta/resources/map.json` + `delta/resources/files/` (clean full-file replacement so zero forbidden upstream lines survive in comments, respecting `DELETES-UPSTREAM-LINE`):
    - `README.md` & `pnpm/npm/pnpm/README.md`: zero `Stand With Ukraine`, zero sponsors/OpenCollective/X Follow, updated with `M-1` motto (`An ideology-safe, improved fork of pnpm — fast, disk-space efficient, and built for predictable corporate and offline workflows.`);
    - `Cargo.toml` & `pnpm/crates/cli/Cargo.toml`: removes `"pnpr/crates/*"`, `pnpr`/`pnpr-fixtures` workspace & dev-dependencies, updates workspace metadata to `runpm` (`M-1`);
    - `pnpm-workspace.yaml` (either via YAML overlay or resource-file if `versioning` lanes also reference `@pnpm/pnpr`): removes `pnpr/npm/pnpr`, `pnpr/npm/pnpr-ui`, and `pnpr` versioning references;
  - `delta/overlays/pnpm__npm__get-pnpm__package.json.overlay.json`: removes `funding` (`opencollective.com/pnpm`);
  - `delta/patches/` (additive-only, marker-exempt via `E1.2` for `LICENSE`):
    - `LICENSE` & `pnpm/LICENSE`: preserves MIT text and all upstream copyright lines + adds `Copyright (c) 2026 Oleg Chirukhin <oleg@vibevm.org>`;
  - `delta/own/manifest.json` + initial guard test `delta/own/test/runpm-policy.guard.test.mjs` covering all `contractTests` referenced by `removed.json`, `overlays/`, `resources/map.json`, and `patches/` (verifying 0 Ukraine/political terms, 0 `PolyForm`/`Noncompete`/`pnpr/`, 0 sponsors/CoC/funding leftovers, and intact MIT+author `LICENSE` + `THIRD-PARTY-NOTICES.md`).
  - Note: run `codkit load --fresh` + `codkit overlay apply` before inspecting materialized overlay files on disk, and verify `codkit verify` passes with 0 violations!
- **Write area:** `/fast/git/sbt/runpm-patch/delta/**`, materialized `/fast/git/sbt/runpm`.
- **Check:** `/fast/git/sbt/codkit/bin/codkit load --fresh --patches-dir /fast/git/sbt/runpm-patch --fork-dir /fast/git/sbt/runpm && /fast/git/sbt/codkit/bin/codkit verify --patches-dir /fast/git/sbt/runpm-patch --fork-dir /fast/git/sbt/runpm && test ! -e /fast/git/sbt/runpm/pnpr`

#### `E3.2` — Drop-in branding (`runpm` + `pnpm` shim), live Cargo build, extended guard & `codkit package`
- **Status:** `pending`
- **Depends on:** `E3.1`
- **Outcome:**
  - `delta/overlays/pnpm__npm__pnpm__package.json.overlay.json`: sets `name: "runpm"`, `description: "Ideology-safe, improved fork of pnpm"`, `homepage`/`bugs`/`repository` -> `https://github.com/vibevm/runpm`, `bin: { runpm: "runpm", runpx: "runpx", pnpm: "pnpm", pn: "pn", pnpx: "pnpx", pnx: "pnx" }`, adds `runpm`/`runpm.cmd`/`runpx`/`runpx.cmd` to `files`;
  - Clean wrappers (`delta/patches/` add-file or `delta/resources/`) for `pnpm/npm/pnpm/{runpm,runpm.cmd,runpx,runpx.cmd}`, `install.js`, and `scripts/generate-packages.mjs` so installing/packaging `runpm` provides BOTH `runpm` runner AND `pnpm` compatibility shim linked to the compiled native Rust binary;
  - Own packaging script `delta/own/scripts/package-runpm.mjs` invoked by `codkit package`: runs `cargo build --release --bin pnpm`, prepares a self-contained host distributable archive under `.build/` bundling `runpm` + `pnpm` shim + `LICENSE` + `THIRD-PARTY-NOTICES.md` + `SHA256SUMS.txt` + npm tarball `runpm-*.tgz`;
  - Extend `delta/own/test/runpm-policy.guard.test.mjs` with live binary verification (`runpm --version` and `pnpm --version` identical, smoke install in temp dir);
  - Verify `codkit ci --profile build` and `codkit package` pass end-to-end.
- **Write area:** `/fast/git/sbt/runpm-patch/delta/**`, materialized `/fast/git/sbt/runpm`.
- **Check:** `/fast/git/sbt/codkit/bin/codkit ci --profile build --patches-dir /fast/git/sbt/runpm-patch --fork-dir /fast/git/sbt/runpm && /fast/git/sbt/codkit/bin/codkit package --patches-dir /fast/git/sbt/runpm-patch --fork-dir /fast/git/sbt/runpm`

---

### Phase 4 — Release Automation (GitHub Actions -> GitVerse Releases) & 4-Repo SSH Mirror Sync

#### `E4.1` — GitHub Actions cross-platform release workflow + GitHub-to-GitVerse release & 4-repo SSH sync scripts
- **Status:** `pending`
- **Depends on:** `E3.2`
- **Outcome:**
  - Via `runpm-patch` delta (add-file patch): add `.github/workflows/release-runpm.yml` into `/fast/git/sbt/runpm` triggered on `v*` tag push (and `workflow_dispatch`): builds cross-platform release archives (`runpm-<tag>-linux-x64.tar.gz`, `linux-arm64.tar.gz`, `macos-x64.tar.gz`, `macos-arm64.tar.gz`, `windows-x64.zip` — each bundling `runpm` + `pnpm` shim + `LICENSE` + `THIRD-PARTY-NOTICES.md`), runs the policy/license guard inside CI, computes `SHA256SUMS.txt`, and creates/uploads the GitHub Release on `vibevm/runpm`;
  - In `/fast/git/sbt/runpm-patch/`:
    - `mirrors.json` + `scripts/sync-mirrors.mjs`: simultaneous SSH hub-and-spoke sync for all 4 repositories (`git@github.com:vibevm/runpm.git`, `git@github.com:vibevm/runpm-patch.git`, `git@gitverse.ru:vibevm/runpm.git`, `git@gitverse.ru:vibevm/runpm-patch.git`), supporting `--check`, `--only patch|fork`, `--from <name>`, ff-only, fail-loud, never `--force`, zero credentials in repo;
    - `scripts/sync-release-gitverse.mjs` (aligned with `codkit/tools/sync-release-gitverse.mjs`): reads `VIBEVM_PUBLISH_TOKEN_GITVERSE` -> `${VIBE_SETTINGS:-~/.vibe}/gitverse.publish.token` (required) and `VIBEVM_PUBLISH_TOKEN_GITHUB` -> `${VIBE_SETTINGS:-~/.vibe}/github.publish.token` (optional), downloads assets + `SHA256SUMS.txt` from a GitHub Release of `vibevm/runpm`, verifies every SHA-256 digest, and creates/uploads the matching GitVerse Release on `vibevm/runpm` (never printing or persisting secrets);
    - `scripts/release.mjs`: end-to-end release driver (`--tag v12.29.0-runpm.1 [--dry-run]`) orchestrating preflight checks (`codkit verify`), `sync-mirrors.mjs`, waiting/checking GitHub Actions release completion, and invoking `sync-release-gitverse.mjs`;
    - Offline unit tests `scripts/test/sync-mirrors.test.mjs` (local bare repos) and `scripts/test/sync-release-gitverse.test.mjs` (local mock HTTP server verifying SHA-256 + GitVerse upload payloads).
  - Run `codkit load --fresh`, `codkit verify`, `vibe check`, and commit cleanly in `/fast/git/sbt/runpm-patch` (external push only on explicit owner instruction).
- **Write area:** `/fast/git/sbt/runpm-patch/delta/patches/**` (`.github/workflows/release-runpm.yml`), `/fast/git/sbt/runpm-patch/mirrors.json`, `/fast/git/sbt/runpm-patch/scripts/**`.
- **Check:** `cd /fast/git/sbt/runpm-patch && node --test scripts/test/*.test.mjs && vibe check && /fast/git/sbt/codkit/bin/codkit load --fresh --patches-dir /fast/git/sbt/runpm-patch --fork-dir /fast/git/sbt/runpm && /fast/git/sbt/codkit/bin/codkit verify --patches-dir /fast/git/sbt/runpm-patch --fork-dir /fast/git/sbt/runpm`
