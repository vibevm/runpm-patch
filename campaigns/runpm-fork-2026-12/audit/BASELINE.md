# Audit Baseline — `runpm-fork-2026-12`

- **Date:** `2026-12-11`
- **Rule:** `flow:org.vibevm.sdd/bounded@1.0.15` (Mode 1, A0 Baseline)

## Observed Revisions & Toolchain

| Component | Path / Origin | Observed Version / SHA | Notes |
|---|---|---|---|
| `codkit` | `/fast/git/sbt/codkit` | `main` @ `f0b82ef1fb4bca18c7177ea0eddf6e14d8644485` | All 9 Codkit gates passing at baseline (`format:check`, `formats:check`, `types:check`, `typecheck`, `runtime:check`, `trace:check`, `docs:check`, `mirror:test`, `supply:check`). |
| `pnpm` upstream | `https://github.com/pnpm/pnpm.git` | tag `v12.29.0` -> commit `cff245c75d3edaa1f49a7bf036d6289e9848f7c9` (annotated tag object `0157fce6f924ec71a1e861daed7c2632ab435e53`) | Hybrid Rust (`edition = "2024"`, `rust-toolchain.toml = 1.100.1`) + TypeScript/Node (`devEngines.runtime = 26.14.0`) monorepo. |
| `vibevm` reference | `/data/git/vibevm` | `v1.0.15`, `vibesdd@1.0.15`, `bounded@1.0.15`, `quickplan@1.0.15` | Read-only reference for `vibe.toml` and Process Neon. |
| Local toolchain | Host Linux | `node v26.14.0`, `cargo 1.100.1`, `rustc 1.100.1`, `vibe 1.0.15` | Exact match with `pnpm v12.29.0` `rust-toolchain.toml` (`1.100.1`) and `devEngines.runtime` (`26.14.0`). |
| `runpm` tree | `/fast/git/sbt/runpm` | Empty directory | Not initialized yet. |
| `runpm-patch` | `/fast/git/sbt/runpm-patch` | Campaign docs only | Not git-initialized yet. |

## Remote Mirror Reachability (`observed` at baseline)

| Target | URL | Observed Check (`git ls-remote`, 2026-12-11) |
|---|---|---|
| GitVerse `runpm` | `git@gitverse.ru:vibevm/runpm.git` | Reachable over SSH (empty repository, exit 0). |
| GitVerse `runpm-patch` | `git@gitverse.ru:vibevm/runpm-patch.git` | Reachable over SSH (empty repository, exit 0). |
| GitHub `runpm` | `git@github.com:vibevm/runpm.git` | Port 22 `Connection timed out during banner exchange` from this host (`ssh -G github.com` currently resolves to `github.com:22`). |
| GitHub `runpm-patch` | `git@github.com:vibevm/runpm-patch.git` | Port 22 `Connection timed out during banner exchange` from this host. |

*Note:* The sync script stores clean SSH URLs (`git@github.com:vibevm/runpm*.git` and `git@gitverse.ru:vibevm/runpm*.git`) in `mirrors.json` with zero secrets; SSH transport/port (`ssh.github.com:443` or proxy) remains a host `~/.ssh/config` concern, and offline bare-repo tests verify full fan-out mechanics deterministically without network dependency.
