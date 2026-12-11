#!/usr/bin/env node

// End-to-end repeatable release script for runpm:
//   1. Runs codkit verify + codkit package against the materialized fork tree.
//   2. Pushes runpm-patch and runpm (plus tag) to GitHub and GitVerse via sync-mirrors.mjs.
//   3. Waits for GitHub Release <tag> (built by .github/workflows/release-runpm.yml) and
//      copies all verified assets to GitVerse via sync-release-gitverse.mjs.
//   4. Optionally publishes @vibevm/runpm.* and @vibevm/runpm to npm using ~/.vibe/npm.publish.token.
//
// Usage:
//   node scripts/release.mjs <tag> [--skip-push] [--skip-gitverse] [--publish-npm] [--dry-run]

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const PATCHSET_ROOT = resolve(THIS_DIR, '..');
const FORK_ROOT = resolve(PATCHSET_ROOT, '..', 'runpm');
const CODKIT_BIN = process.env.CODKIT_BIN || '/fast/git/sbt/codkit/bin/codkit';

function runStep(label, command, args, options = {}) {
	console.log(`==> ${label}`);
	const res = spawnSync(command, args, { stdio: 'inherit', ...options });
	if (res.status !== 0) {
		throw new Error(`${label} failed with exit code ${res.status ?? 1}`);
	}
}

function readNpmToken() {
	const fromEnv = process.env.NPM_TOKEN?.trim();
	if (fromEnv) return fromEnv;
	const settingsDir = process.env.VIBE_SETTINGS?.trim() || join(homedir(), '.vibe');
	const tokenPath = join(settingsDir, 'npm.publish.token');
	if (!existsSync(tokenPath)) {
		throw new Error(`Missing npm publish token at ${tokenPath}`);
	}
	const token = readFileSync(tokenPath, 'utf8').trim();
	if (!token) throw new Error(`Empty npm publish token at ${tokenPath}`);
	return token;
}

function publishNpmPackages(dryRun) {
	const token = dryRun ? 'dry-run-token' : readNpmToken();
	const scratch = mkdtempSync(join(tmpdir(), 'runpm-npm-publish-'));
	const npmrcPath = join(scratch, '.npmrc');
	try {
		writeFileSync(npmrcPath, `//registry.npmjs.org/:_authToken=${token}\nalways-auth=true\n`, { mode: 0o600 });
		const targetKey = `${process.platform}-${process.arch}`;
		const platformDir = join(FORK_ROOT, '.build', 'npm', `runpm.${targetKey}`);
		const mainDir = join(FORK_ROOT, '.build', 'npm', 'runpm');
		const commonArgs = ['publish', '--access', 'public', '--userconfig', npmrcPath, ...(dryRun ? ['--dry-run'] : [])];
		runStep(`Publish @vibevm/runpm.${targetKey}`, 'npm', commonArgs, { cwd: platformDir });
		runStep('Publish @vibevm/runpm', 'npm', commonArgs, { cwd: mainDir });
	} finally {
		rmSync(scratch, { recursive: true, force: true });
	}
}

function main() {
	const argv = process.argv.slice(2);
	let tag = null;
	let skipPush = false;
	let skipGitverse = false;
	let publishNpm = false;
	let dryRun = false;
	for (const arg of argv) {
		if (arg === '--skip-push') skipPush = true;
		else if (arg === '--skip-gitverse') skipGitverse = true;
		else if (arg === '--publish-npm') publishNpm = true;
		else if (arg === '--dry-run') dryRun = true;
		else if (arg === '--help' || arg === '-h') {
			console.log('Usage: node scripts/release.mjs <tag> [--skip-push] [--skip-gitverse] [--publish-npm] [--dry-run]');
			process.exit(0);
		} else if (!arg.startsWith('-') && tag === null) {
			tag = arg;
		} else {
			throw new Error(`Unknown argument: ${arg}`);
		}
	}
	if (!tag) {
		throw new Error('Release tag is required (for example v12.29.0)');
	}

	runStep('Verify patch-set', CODKIT_BIN, ['verify', '--patches-dir', PATCHSET_ROOT, '--fork-dir', FORK_ROOT]);
	runStep('Build and package runpm', CODKIT_BIN, ['package', '--patches-dir', PATCHSET_ROOT, '--fork-dir', FORK_ROOT]);

	if (!skipPush) {
		runStep('Sync GitHub and GitVerse mirrors', process.execPath, [
			join(THIS_DIR, 'sync-mirrors.mjs'),
			'--tag',
			tag,
			...(dryRun ? ['--dry-run'] : [])
		]);
	}
	if (!skipGitverse) {
		runStep(`Copy GitHub Release ${tag} to GitVerse`, process.execPath, [
			join(THIS_DIR, 'sync-release-gitverse.mjs'),
			...(dryRun ? ['--check', tag] : [tag])
		]);
	}
	if (publishNpm) {
		publishNpmPackages(dryRun);
	}
}

try {
	main();
} catch (err) {
	console.error(`error: ${err instanceof Error ? err.message : String(err)}`);
	process.exit(1);
}
