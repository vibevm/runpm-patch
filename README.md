# runpm-patch

Codkit patch-set for **`runpm`** — an ideology-safe, improved fork of `pnpm`, built for predictable corporate and offline workflows.

## Architecture

- **Patch-set repository (`/fast/git/sbt/runpm-patch`)**: VibeVM (`vibesdd`) + Codkit (`type: "npm-package"`), licensed under **UPL-1.0** (`LICENSE.md`), copyright `Oleg Chirukhin <oleg@vibevm.org>`.
- **Managed fork tree (`/fast/git/sbt/runpm`)**: materialized deterministically from upstream `pnpm` via `codkit load`, preserving the **MIT** licence and upstream copyright holders with additive fork copyright (`Oleg Chirukhin <oleg@vibevm.org>`), with zero political banners, zero upstream sponsor/funding/CoC noise, and zero non-OSI (`PolyForm Shield` `pnpr/`) subprojects.
- **Drop-in compatibility**: ships both the `runpm` (`runpx`) CLI runner and the `pnpm` (`pn`, `pnpx`, `pnx`) compatibility shim while remaining 100% compatible with `pnpm-lock.yaml` and `pnpm-workspace.yaml`.

## Common Commands

```bash
# Materialize the fork tree from upstream pin + delta
/fast/git/sbt/codkit/bin/codkit load --fresh --patches-dir /fast/git/sbt/runpm-patch --fork-dir /fast/git/sbt/runpm

# Verify delta integrity, licensing, and guard coverage
/fast/git/sbt/codkit/bin/codkit verify --patches-dir /fast/git/sbt/runpm-patch --fork-dir /fast/git/sbt/runpm

# Run full policy/license guard & build checks
/fast/git/sbt/codkit/bin/codkit ci --profile build --patches-dir /fast/git/sbt/runpm-patch --fork-dir /fast/git/sbt/runpm

# Build & package local distributable
/fast/git/sbt/codkit/bin/codkit package --patches-dir /fast/git/sbt/runpm-patch --fork-dir /fast/git/sbt/runpm

# Synchronize all 4 SSH mirrors (GitHub + GitVerse for runpm and runpm-patch)
node scripts/sync-mirrors.mjs --check
node scripts/sync-mirrors.mjs

# Mirror a GitHub Release of vibevm/runpm to GitVerse Releases
node scripts/sync-release-gitverse.mjs --tag v12.29.0-runpm.1
```
