#!/usr/bin/env node

// Simultaneously synchronizes runpm-patch and runpm across GitHub and GitVerse
// SSH mirrors defined in mirrors.json.
//
// Usage:
//   node scripts/sync-mirrors.mjs [--check] [--dry-run] [--only runpm|runpm-patch] [--ref <branch>] [--tag <tag>]

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const PATCHSET_ROOT = resolve(THIS_DIR, '..');
const DEFAULT_CONFIG = resolve(PATCHSET_ROOT, 'mirrors.json');

export function loadMirrorConfig(configPath = DEFAULT_CONFIG) {
	const parsed = JSON.parse(readFileSync(configPath, 'utf8'));
	if (parsed.schemaVersion !== 1 || typeof parsed.repositories !== 'object' || parsed.repositories === null) {
		throw new Error(`Invalid mirrors config at ${configPath}`);
	}
	return parsed;
}

export function parseMirrorArgs(argv) {
	let check = false;
	let dryRun = false;
	let tag = null;
	let only = null;
	let ref = null;
	let configPath = DEFAULT_CONFIG;
	for (let i = 0; i < argv.length; i += 1) {
		const arg = argv[i];
		if (arg === '--check') check = true;
		else if (arg === '--dry-run') dryRun = true;
		else if (arg === '--tag' && i + 1 < argv.length) tag = argv[++i];
		else if (arg === '--only' && i + 1 < argv.length) only = argv[++i];
		else if (arg === '--ref' && i + 1 < argv.length) ref = argv[++i];
		else if (arg === '--config' && i + 1 < argv.length) configPath = resolve(argv[++i]);
		else if (arg === '--help' || arg === '-h') {
			return { help: true };
		} else {
			throw new Error(`Unknown argument: ${arg}`);
		}
	}
	return { help: false, check, dryRun, tag, only, ref, configPath };
}

export function buildSyncPlan(config, options, baseDir = PATCHSET_ROOT) {
	const repoNames = options.only ? [options.only] : Object.keys(config.repositories);
	const tasks = [];
	for (const name of repoNames) {
		const repo = config.repositories[name];
		if (!repo) {
			throw new Error(`Unknown repository in mirrors.json: ${name}`);
		}
		const cwd = resolve(baseDir, repo.localDir);
		const branch = options.ref ?? repo.defaultBranch ?? 'main';
		for (const [remoteName, url] of Object.entries(repo.remotes)) {
			if (!url.startsWith('git@')) {
				throw new Error(`Mirror URL for ${name}/${remoteName} must use SSH (git@...): ${url}`);
			}
			const args = options.check
				? ['ls-remote', '--heads', '--tags', url]
				: [
						'push',
						...(options.dryRun ? ['--dry-run'] : []),
						url,
						`refs/heads/${branch}:refs/heads/${branch}`,
						...(options.tag ? [`refs/tags/${options.tag}:refs/tags/${options.tag}`] : [])
					];
			tasks.push({ repo: name, remote: remoteName, url, cwd, branch, args });
		}
	}
	return tasks;
}

export function runGitSync(tasks, runner = spawnSync) {
	const results = [];
	for (const task of tasks) {
		const isGitHubSsh = task.url.startsWith('git@github.com:');
		const baseEnv = {
			...process.env,
			GIT_SSH_COMMAND: process.env.GIT_SSH_COMMAND ?? 'ssh -o BatchMode=yes -o ConnectTimeout=8'
		};
		let res = runner('git', task.args, { cwd: task.cwd, encoding: 'utf8', env: baseEnv });
		let usedPort443 = false;
		if (res.status !== 0 && isGitHubSsh && !process.env.GIT_SSH_COMMAND) {
			const fallbackEnv = {
				...process.env,
				GIT_SSH_COMMAND: 'ssh -p 443 -o Hostname=ssh.github.com -o BatchMode=yes -o ConnectTimeout=10'
			};
			const retry = runner('git', task.args, { cwd: task.cwd, encoding: 'utf8', env: fallbackEnv });
			if (retry.status === 0 || !/timed out|Connection refused/i.test(retry.stderr ?? '')) {
				res = retry;
				usedPort443 = true;
			}
		}
		results.push({
			...task,
			ok: res.status === 0,
			status: res.status ?? 1,
			usedPort443,
			stdout: (res.stdout ?? '').trim(),
			stderr: (res.stderr ?? '').trim()
		});
	}
	return results;
}

function main() {
	const options = parseMirrorArgs(process.argv.slice(2));
	if (options.help) {
		console.log('Usage: node scripts/sync-mirrors.mjs [--check] [--dry-run] [--only runpm|runpm-patch] [--ref <branch>] [--tag <tag>]');
		process.exit(0);
	}
	const config = loadMirrorConfig(options.configPath);
	const plan = buildSyncPlan(config, options, dirname(options.configPath));
	const results = runGitSync(plan);
	let failed = 0;
	for (const entry of results) {
		const tag = entry.ok ? 'OK  ' : 'FAIL';
		const mode = options.check ? 'check' : options.dryRun ? 'dry-run' : 'push';
		console.log(`${tag} [${mode}] ${entry.repo} -> ${entry.remote} (${entry.url})`);
		if (!entry.ok) {
			failed += 1;
			if (entry.stderr) console.error(`     ${entry.stderr.replaceAll('\n', '\n     ')}`);
		}
	}
	process.exit(failed === 0 ? 0 : 1);
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
	main();
}
