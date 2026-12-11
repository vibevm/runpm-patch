# runpm

An ideology-safe, improved fork of pnpm — fast, disk-space efficient, and built for predictable corporate and offline workflows.

## Key Properties

- **100% drop-in compatible with `pnpm`**: ships both the `runpm` (`runpx`) runner and a `pnpm` (`pn`, `pnpx`, `pnx`) compatibility shim, while keeping full compatibility with `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.npmrc`, and workspaces.
- **Ideology-safe and noise-free**: zero political activism, zero ideological banners, zero third-party sponsor tables or donation prompts.
- **Pure MIT repository**: contains only permissive MIT-licensed code (all source-available / restrictive subprojects are removed), preserving upstream copyright notices alongside the fork's copyright.
- **Fast and disk-space efficient**: content-addressable store with hard-link / reflink installation powered by the native Rust engine.
- **Deterministic and auditable**: maintained as a reproducible Codkit patch-set ([`vibevm/runpm-patch`](https://github.com/vibevm/runpm-patch)) with automated policy and license guard tests.

## Installation

```sh
npm install -g @vibevm/runpm
```

Prebuilt native archives are also published on [GitHub Releases](https://github.com/vibevm/runpm/releases) and [GitVerse Releases](https://gitverse.ru/vibevm/runpm/releases).

## Usage

Use `runpm` directly or via the included `pnpm` compatibility shim:

```sh
runpm install
runpm run build
pnpm --version
```

## License

[MIT](LICENSE)
