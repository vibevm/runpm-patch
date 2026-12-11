#!/usr/bin/env node

// Downloads verified cross-platform release archives from GitHub Releases of
// vibevm/runpm, stages all platform npm packages (@vibevm/runpm.<os>-<arch>)
// plus the meta package (@vibevm/runpm), and publishes them to npmjs.org.
//
// Usage:
//   node scripts/publish-npm-from-release.mjs <release-tag> <npm-version> [--dry-run]
//
// Tokens (never printed):
//   GitHub: VIBEVM_PUBLISH_TOKEN_GITHUB / GITHUB_TOKEN / ~/.vibe/github.publish.token
//   npm:    NPM_TOKEN / ~/.vibe/npm.publish.token

import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
	chmodSync,
	copyFileSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSha256Sums, resolveSecretToken, verifyAssetDigest } from './sync-release-gitverse.mjs';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const PATCHSET_ROOT = resolve(THIS_DIR, '..');
const FORK_ROOT = resolve(PATCHSET_ROOT, '..', 'runpm');
const PKG_SRC_DIR = join(FORK_ROOT, 'pnpm', 'npm', 'pnpm');

const PLATFORMS = [
	{ key: 'linux-x64', os: 'linux', cpu: 'x64', exe: 'runpm', ext: 'tar.gz' },
	{ key: 'linux-arm64', os: 'linux', cpu: 'arm64', exe: 'runpm', ext: 'tar.gz' },
	{ key: 'darwin-x64', os: 'darwin', cpu: 'x64', exe: 'runpm', ext: 'tar.gz' },
	{ key: 'darwin-arm64', os: 'darwin', cpu: 'arm64', exe: 'runpm', ext: 'tar.gz' },
	{ key: 'win32-x64', os: 'win32', cpu: 'x64', exe: 'runpm.exe', ext: 'zip' }
];

async function githubJson(path, token) {
	const headers = {
		Accept: 'application/vnd.github+json',
		'User-Agent': 'runpm-npm-publisher'
	};
	if (token) headers.Authorization = `Bearer ${token}`;
	const res = await fetch(`https://api.github.com${path}`, { headers });
	if (!res.ok) throw new Error(`GitHub GET ${path} failed (${res.status}): ${await res.text()}`);
	return res.json();
}

async function downloadBytes(url, token) {
	const headers = { 'User-Agent': 'runpm-npm-publisher' };
	if (token) headers.Authorization = `Bearer ${token}`;
	const res = await fetch(url, { headers, redirect: 'follow' });
	if (!res.ok) throw new Error(`Download ${url} failed (${res.status})`);
	return new Uint8Array(await res.arrayBuffer());
}

function extractArchive(archivePath, ext, destDir) {
	mkdirSync(destDir, { recursive: true });
	if (ext === 'tar.gz') {
		execFileSync('tar', ['-xzf', archivePath, '-C', destDir], { stdio: 'inherit' });
	} else {
		execFileSync('unzip', ['-q', '-o', archivePath, '-d', destDir], { stdio: 'inherit' });
	}
}

function findFileRecursive(dir, filename) {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) {
			const nested = findFileRecursive(full, filename);
			if (nested) return nested;
		} else if (entry.name === filename) {
			return full;
		}
	}
	return null;
}

function publishDir(pkgDir, npmrcPath, dryRun) {
	const args = ['publish', '--access', 'public', '--userconfig', npmrcPath, ...(dryRun ? ['--dry-run'] : [])];
	const res = spawnSync('npm', args, { cwd: pkgDir, stdio: 'inherit' });
	if (res.status !== 0) {
		throw new Error(`npm publish failed in ${pkgDir} with exit code ${res.status ?? 1}`);
	}
}

async function main() {
	const argv = process.argv.slice(2);
	let tag = null;
	let npmVersion = null;
	let dryRun = false;
	for (const arg of argv) {
		if (arg === '--dry-run') dryRun = true;
		else if (arg === '--help' || arg === '-h') {
			console.log('Usage: node scripts/publish-npm-from-release.mjs <release-tag> <npm-version> [--dry-run]');
			process.exit(0);
		} else if (!arg.startsWith('-') && tag === null) tag = arg;
		else if (!arg.startsWith('-') && npmVersion === null) npmVersion = arg;
		else throw new Error(`Unexpected argument: ${arg}`);
	}
	if (!tag || !npmVersion) {
		throw new Error('Usage: node scripts/publish-npm-from-release.mjs <release-tag> <npm-version> [--dry-run]');
	}

	const ghToken = resolveSecretToken(['VIBEVM_PUBLISH_TOKEN_GITHUB', 'GITHUB_TOKEN'], 'github.publish.token', false);
	const npmToken = dryRun
		? 'dry-run-token'
		: resolveSecretToken(['NPM_TOKEN'], 'npm.publish.token', true);

	const release = await githubJson(`/repos/vibevm/runpm/releases/tags/${encodeURIComponent(tag)}`, ghToken);
	const assets = release.assets ?? [];
	const sumsAsset = assets.find((a) => a.name === 'SHA256SUMS.txt');
	if (!sumsAsset) throw new Error(`GitHub Release ${tag} is missing SHA256SUMS.txt`);

	const scratch = mkdtempSync(join(tmpdir(), `runpm-npm-release-${npmVersion}-`));
	const npmrcPath = join(scratch, '.npmrc');
	try {
		writeFileSync(npmrcPath, `//registry.npmjs.org/:_authToken=${npmToken}\n`, { mode: 0o600 });

		const sumsBytes = await downloadBytes(sumsAsset.browser_download_url, ghToken);
		const expectedHashes = parseSha256Sums(Buffer.from(sumsBytes).toString('utf8'));
		console.log(`Loaded SHA256SUMS.txt (${expectedHashes.size} entries) from release ${tag}`);

		const optionalDeps = {};
		const platformDirs = [];

		for (const platform of PLATFORMS) {
			const asset = assets.find((a) => a.name.endsWith(`-${platform.key}.${platform.ext}`));
			if (!asset) {
				throw new Error(`Missing release asset for ${platform.key} (.${platform.ext}) in ${tag}`);
			}
			console.log(`==> Downloading & verifying ${asset.name} (${asset.size} bytes)`);
			const bytes = await downloadBytes(asset.browser_download_url, ghToken);
			verifyAssetDigest(asset.name, bytes, expectedHashes);

			const archivePath = join(scratch, asset.name);
			writeFileSync(archivePath, bytes);
			const extractDir = join(scratch, 'extract', platform.key);
			extractArchive(archivePath, platform.ext, extractDir);

			const binaryPath = findFileRecursive(extractDir, platform.exe);
			if (!binaryPath) throw new Error(`Could not locate ${platform.exe} inside ${asset.name}`);

			const pkgName = `@vibevm/runpm.${platform.key}`;
			const pkgDir = join(scratch, 'npm', `runpm.${platform.key}`);
			mkdirSync(pkgDir, { recursive: true });
			copyFileSync(binaryPath, join(pkgDir, platform.exe));
			if (platform.os !== 'win32') chmodSync(join(pkgDir, platform.exe), 0o755);

			const licenseSrc = findFileRecursive(extractDir, 'LICENSE') ?? join(FORK_ROOT, 'LICENSE');
			copyFileSync(licenseSrc, join(pkgDir, 'LICENSE'));
			const noticesSrc =
				findFileRecursive(extractDir, 'THIRD-PARTY-NOTICES.md') ?? join(PKG_SRC_DIR, 'THIRD-PARTY-NOTICES.md');
			if (existsSync(noticesSrc)) copyFileSync(noticesSrc, join(pkgDir, 'THIRD-PARTY-NOTICES.md'));

			const platformManifest = {
				name: pkgName,
				version: npmVersion,
				description: `Native ${platform.key} binary for @vibevm/runpm (ideology-safe, improved fork of pnpm)`,
				license: 'MIT',
				homepage: 'https://github.com/vibevm/runpm',
				bugs: 'https://github.com/vibevm/runpm/issues',
				repository: {
					type: 'git',
					url: 'git+https://github.com/vibevm/runpm.git'
				},
				publishConfig: {
					access: 'public'
				},
				os: [platform.os],
				cpu: [platform.cpu],
				files: [platform.exe, 'LICENSE', 'THIRD-PARTY-NOTICES.md']
			};
			writeFileSync(join(pkgDir, 'package.json'), `${JSON.stringify(platformManifest, null, 2)}\n`, 'utf8');
			optionalDeps[pkgName] = npmVersion;
			platformDirs.push({ pkgName, pkgDir });
		}

		// Stage meta package @vibevm/runpm with all 5 optionalDependencies
		const mainDir = join(scratch, 'npm', 'runpm');
		mkdirSync(join(mainDir, 'bin'), { recursive: true });
		for (const rel of [
			'README.md',
			'install.js',
			'native-binary.mjs',
			'runpm',
			'runpx',
			'runpm.cmd',
			'runpx.cmd',
			'pnpm',
			'pn',
			'pnpx',
			'pnx',
			'pnpm.cmd',
			'pn.cmd',
			'pnpx.cmd',
			'pnx.cmd',
			'bin/pnpm.mjs',
			'bin/pnpx.mjs'
		]) {
			const src = join(PKG_SRC_DIR, rel);
			const dest = join(mainDir, rel);
			copyFileSync(src, dest);
			if (!rel.endsWith('.md') && !rel.endsWith('.cmd')) chmodSync(dest, 0o755);
		}
		copyFileSync(join(FORK_ROOT, 'LICENSE'), join(mainDir, 'LICENSE'));
		if (existsSync(join(PKG_SRC_DIR, 'THIRD-PARTY-NOTICES.md'))) {
			copyFileSync(join(PKG_SRC_DIR, 'THIRD-PARTY-NOTICES.md'), join(mainDir, 'THIRD-PARTY-NOTICES.md'));
		}

		const basePkg = JSON.parse(readFileSync(join(PKG_SRC_DIR, 'package.json'), 'utf8'));
		const mainManifest = {
			...basePkg,
			name: '@vibevm/runpm',
			version: npmVersion,
			description: 'Ideology-safe, improved fork of pnpm',
			license: 'MIT',
			homepage: 'https://github.com/vibevm/runpm',
			bugs: 'https://github.com/vibevm/runpm/issues',
			repository: {
				type: 'git',
				url: 'git+https://github.com/vibevm/runpm.git',
				directory: 'pnpm/npm/pnpm'
			},
			publishConfig: {
				access: 'public'
			},
			optionalDependencies: optionalDeps
		};
		delete mainManifest.private;
		delete mainManifest.dependencies;
		delete mainManifest.devDependencies;
		writeFileSync(join(mainDir, 'package.json'), `${JSON.stringify(mainManifest, null, 2)}\n`, 'utf8');

		for (const { pkgName, pkgDir } of platformDirs) {
			console.log(`==> Publishing ${pkgName}@${npmVersion}`);
			publishDir(pkgDir, npmrcPath, dryRun);
		}
		console.log(`==> Publishing @vibevm/runpm@${npmVersion} (optionalDependencies: ${Object.keys(optionalDeps).join(', ')})`);
		publishDir(mainDir, npmrcPath, dryRun);
		console.log(`Done! Published all ${platformDirs.length + 1} packages at ${npmVersion}.`);
	} finally {
		rmSync(scratch, { recursive: true, force: true });
	}
}

main().catch((err) => {
	console.error(`error: ${err instanceof Error ? err.message : String(err)}`);
	process.exit(1);
});
