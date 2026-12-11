# Audit Scope — `runpm-fork-2026-12`

- **Status:** Phase 0 -> Mode 1 (A0 Baseline initialized)
- **Date:** `2026-12-11`
- **Question:** What changes are required in `codkit` to support arbitrary npm packages/monorepos cleanly, and what exact minimal-intervention delta turns upstream `pnpm` into a completely depoliticized, corporately safe `runpm` fork managed as a `vibevm` (`vibesdd`) project with dual-host mirroring (GitHub + GitVerse)?

## Baselines

| Repository / Target | Path / URL | Baseline SHA / State |
|---|---|---|
| `codkit` | `/fast/git/sbt/codkit` | `main` @ `f0b82ef1fb4bca18c7177ea0eddf6e14d8644485` (`observed`) |
| `vibevm` (reference `vibe.toml` & `vibesdd@1.0.15`) | `/data/git/vibevm` | read-only reference (`observed`) |
| `pnpm` upstream | `https://github.com/pnpm/pnpm.git` | candidate tags `v12.29.0` (`cff245c75d3edaa1f49a7bf036d6289e9848f7c9`), `v11.29.1`, `v10.34.10` (`observed`; final pin awaits D1) |
| `runpm-patch` | `/fast/git/sbt/runpm-patch` | campaign bootstrap only (no Git init yet) |
| `runpm` | `/fast/git/sbt/runpm` | empty directory (`observed`) |

## In Scope

1. Full content audit of the selected `pnpm` upstream release for Ukraine references (all languages/scripts/URLs/badges/emoji), any other political positions or activism, funding/sponsor surfaces, hardcoded upstream URLs, and license files.
2. Capability gap audit of `codkit` (`type-api`, `type-generic`, `type-vscode-extension`, `overlay`, `licensing`, `package`, `publish`, `mirror`) for arbitrary npm packages and monorepos.
3. `vibevm` / `vibesdd` project layout for `runpm-patch` derived from `/data/git/vibevm/vibe.toml`.
4. Hub-and-spoke multi-remote sync design for all 4 repositories (`github` + `gitverse` for both `runpm` and `runpm-patch`).

## Out of Scope (until explicitly authorized)

- Publishing `runpm` to public `npmjs.org` registry (unless explicitly requested later).
- Pushing to external GitHub / GitVerse remotes without explicit owner publication authorization.
- Modifying `/fast/git/sbt/vcode`, `/fast/git/sbt/vscode`, or `/data/git/vibevm`.
