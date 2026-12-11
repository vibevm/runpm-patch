#!/usr/bin/env node

// Copies published GitHub Releases (metadata + assets, verified via SHA256SUMS.txt)
// of vibevm/runpm to GitVerse (https://gitverse.ru/vibevm/runpm).
//
// Usage:
//   node scripts/sync-release-gitverse.mjs <tag> [--replace]
//   node scripts/sync-release-gitverse.mjs --all [--replace]
//   node scripts/sync-release-gitverse.mjs --check [<tag>]
//
// Token resolution (never printed):
//   GitVerse: VIBEVM_PUBLISH_TOKEN_GITVERSE or ${VIBE_SETTINGS:-~/.vibe}/gitverse.publish.token
//   GitHub:   VIBEVM_PUBLISH_TOKEN_GITHUB or GITHUB_TOKEN or ${VIBE_SETTINGS:-~/.vibe}/github.publish.token

import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_OWNER = 'vibevm';
const DEFAULT_REPO = 'runpm';
const GITVERSE_API = 'https://api.gitverse.ru';
const GITHUB_API = 'https://api.github.com';
const GITVERSE_ACCEPT = 'application/vnd.gitverse.object+json;version=1';

export function parseSyncReleaseArgs(argv) {
	let all = false;
	let check = false;
	let replace = false;
	let tag = null;
	let owner = DEFAULT_OWNER;
	let repo = DEFAULT_REPO;
	for (let i = 0; i < argv.length; i += 1) {
		const arg = argv[i];
		if (arg === '--all') all = true;
		else if (arg === '--check') check = true;
		else if (arg === '--replace') replace = true;
		else if (arg === '--owner' && i + 1 < argv.length) owner = argv[++i];
		else if (arg === '--repo' && i + 1 < argv.length) repo = argv[++i];
		else if (arg === '--help' || arg === '-h') return { help: true };
		else if (!arg.startsWith('-') && tag === null) tag = arg;
		else throw new Error(`Invalid argument: ${arg}`);
	}
	if (all && tag !== null) throw new Error('Cannot combine --all with an explicit tag');
	if (!all && !check && tag === null) throw new Error('Specify a <tag>, --all, or --check');
	return { help: false, all: all || (check && tag === null), check, replace, tag, owner, repo };
}

export function vibeSettingsDir(env = process.env) {
	const fromEnv = env.VIBE_SETTINGS?.trim();
	return fromEnv ? fromEnv : join(homedir(), '.vibe');
}

export function resolveSecretToken(envNames, fileName, required, env = process.env) {
	for (const name of envNames) {
		const fromEnv = env[name]?.trim();
		if (fromEnv) return fromEnv;
	}
	const tokenFile = join(vibeSettingsDir(env), fileName);
	if (existsSync(tokenFile)) {
		const value = readFileSync(tokenFile, 'utf8').trim();
		if (value) return value;
	}
	if (required) {
		throw new Error(`Missing token: set ${envNames[0]} or provide ${tokenFile}`);
	}
	return null;
}

export function parseSha256Sums(text) {
	const expected = new Map();
	for (const line of text.split(/\r?\n/)) {
		const match = /^([0-9a-f]{64})\s+\*?(.+)$/i.exec(line.trim());
		if (match) expected.set(match[2].trim(), match[1].toLowerCase());
	}
	return expected;
}

export function verifyAssetDigest(assetName, bytes, expectedHashes) {
	const expected = expectedHashes.get(assetName);
	if (!expected) return true;
	const actual = createHash('sha256').update(bytes).digest('hex');
	if (actual !== expected) {
		throw new Error(`SHA-256 mismatch for ${assetName}: expected ${expected}, got ${actual}`);
	}
	return true;
}

async function githubJson(path, githubToken) {
	const headers = {
		Accept: 'application/vnd.github+json',
		'User-Agent': 'runpm-release-sync'
	};
	if (githubToken) headers.Authorization = `Bearer ${githubToken}`;
	const response = await fetch(`${GITHUB_API}${path}`, { headers });
	if (!response.ok) {
		throw new Error(`GitHub GET ${path} failed (${response.status}): ${await response.text()}`);
	}
	return response.json();
}

async function gitverseRequest(method, path, token, options = {}) {
	const headers = {
		Authorization: `Bearer ${token}`,
		Accept: GITVERSE_ACCEPT,
		'User-Agent': 'runpm-release-sync',
		...(options.headers ?? {})
	};
	const response = await fetch(`${GITVERSE_API}${path}`, {
		method,
		headers,
		...(options.body === undefined ? {} : { body: options.body })
	});
	const text = await response.text();
	let json = null;
	try {
		json = text ? JSON.parse(text) : null;
	} catch {
		json = null;
	}
	return { ok: response.ok, status: response.status, text, json };
}

async function getGitverseReleaseByTag(owner, repo, tag, token) {
	const res = await gitverseRequest('GET', `/repos/${owner}/${repo}/releases/tags/${encodeURIComponent(tag)}`, token);
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`GitVerse GET release ${tag} failed (${res.status}): ${res.text.slice(0, 300)}`);
	return res.json;
}

async function listGitverseAssets(owner, repo, releaseId, token) {
	const res = await gitverseRequest('GET', `/repos/${owner}/${repo}/releases/${releaseId}/assets?page=1&per_page=100`, token);
	if (res.status === 404) return [];
	if (!res.ok || !Array.isArray(res.json)) {
		throw new Error(`GitVerse list assets for release ${releaseId} failed (${res.status}): ${res.text.slice(0, 300)}`);
	}
	return res.json;
}

async function createGitverseRelease(owner, repo, ghRelease, token) {
	const payload = {
		tag_name: ghRelease.tag_name,
		name: ghRelease.name || ghRelease.tag_name,
		body: ghRelease.body || '',
		draft: Boolean(ghRelease.draft),
		prerelease: Boolean(ghRelease.prerelease)
	};
	const res = await gitverseRequest('POST', `/repos/${owner}/${repo}/releases`, token, {
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(payload)
	});
	if (!res.ok || !res.json?.id) {
		throw new Error(`GitVerse create release ${ghRelease.tag_name} failed (${res.status}): ${res.text.slice(0, 400)}`);
	}
	return res.json;
}

async function deleteGitverseAsset(owner, repo, releaseId, assetId, token) {
	const res = await gitverseRequest('DELETE', `/repos/${owner}/${repo}/releases/${releaseId}/assets/${assetId}`, token);
	if (!res.ok && res.status !== 404) {
		throw new Error(`GitVerse delete asset ${assetId} failed (${res.status}): ${res.text.slice(0, 300)}`);
	}
}

async function uploadGitverseAsset(owner, repo, releaseId, assetName, bytes, token) {
	const attempt = async (uploadName) => {
		const form = new FormData();
		form.append('attachment', new Blob([bytes]), uploadName);
		return gitverseRequest('POST', `/repos/${owner}/${repo}/releases/${releaseId}/assets?name=${encodeURIComponent(uploadName)}`, token, {
			body: form
		});
	};
	let res = await attempt(assetName);
	if (!res.ok && (res.status === 400 || res.status === 422) && !assetName.endsWith('.txt')) {
		const fallbackName = `${assetName}.txt`;
		res = await attempt(fallbackName);
		if (res.ok) return { uploadedName: fallbackName, fallback: true };
	}
	if (!res.ok) {
		throw new Error(`GitVerse upload asset ${assetName} failed (${res.status}): ${res.text.slice(0, 400)}`);
	}
	return { uploadedName: assetName, fallback: false };
}

async function downloadAsset(url, githubToken) {
	const headers = { 'User-Agent': 'runpm-release-sync' };
	if (githubToken) headers.Authorization = `Bearer ${githubToken}`;
	const response = await fetch(url, { headers, redirect: 'follow' });
	if (!response.ok) throw new Error(`Download ${url} failed (${response.status})`);
	return new Uint8Array(await response.arrayBuffer());
}

async function syncOneRelease(owner, repo, ghRelease, gvToken, ghToken, options) {
	const tag = ghRelease.tag_name;
	const ghAssets = ghRelease.assets ?? [];
	const existing = await getGitverseReleaseByTag(owner, repo, tag, gvToken);

	if (options.check) {
		if (!existing) {
			console.log(`MISSING  ${tag}: exists on GitHub (${ghAssets.length} asset(s)), absent on GitVerse`);
			return false;
		}
		const gvAssets = await listGitverseAssets(owner, repo, existing.id, gvToken);
		const gvNames = new Map(gvAssets.map((a) => [a.name, a.size]));
		const missing = ghAssets.filter((a) => !gvNames.has(a.name) && !gvNames.has(`${a.name}.txt`));
		if (missing.length > 0) {
			console.log(`PARTIAL  ${tag}: missing ${missing.length}/${ghAssets.length} asset(s) on GitVerse: ${missing.map((a) => a.name).join(', ')}`);
			return false;
		}
		console.log(`SYNC     ${tag}: ${gvAssets.length} asset(s) present on GitVerse`);
		return true;
	}

	const release = existing ?? (await createGitverseRelease(owner, repo, ghRelease, gvToken));
	console.log(`${existing ? 'EXISTS  ' : 'CREATED '} GitVerse release ${tag} (id ${release.id})`);

	const gvAssets = await listGitverseAssets(owner, repo, release.id, gvToken);
	const byName = new Map(gvAssets.map((a) => [a.name, a]));

	const scratch = mkdtempSync(join(tmpdir(), `runpm-sync-${tag}-`));
	try {
		let expectedHashes = new Map();
		const sumsAsset = ghAssets.find((a) => a.name === 'SHA256SUMS.txt' || a.name === 'SHA256SUMS');
		if (sumsAsset) {
			const sumsBytes = await downloadAsset(sumsAsset.browser_download_url, ghToken);
			writeFileSync(join(scratch, sumsAsset.name), sumsBytes);
			expectedHashes = parseSha256Sums(Buffer.from(sumsBytes).toString('utf8'));
		}
		for (const asset of ghAssets) {
			const existingAsset = byName.get(asset.name) ?? byName.get(`${asset.name}.txt`);
			if (existingAsset && !options.replace && existingAsset.size === asset.size) {
				console.log(`  SKIP    ${existingAsset.name} (${asset.size} bytes, already on GitVerse)`);
				continue;
			}
			const bytes = await downloadAsset(asset.browser_download_url, ghToken);
			verifyAssetDigest(asset.name, bytes, expectedHashes);
			if (existingAsset) {
				await deleteGitverseAsset(owner, repo, release.id, existingAsset.id, gvToken);
			}
			const uploaded = await uploadGitverseAsset(owner, repo, release.id, asset.name, bytes, gvToken);
			console.log(`  UPLOAD  ${uploaded.uploadedName} (${bytes.length} bytes)${uploaded.fallback ? ' [txt fallback]' : ''}`);
		}
	} finally {
		rmSync(scratch, { recursive: true, force: true });
	}
	return true;
}

async function main() {
	const options = parseSyncReleaseArgs(process.argv.slice(2));
	if (options.help) {
		console.log(
			'Usage:\n' +
				'  node scripts/sync-release-gitverse.mjs <tag> [--replace]\n' +
				'  node scripts/sync-release-gitverse.mjs --all [--replace]\n' +
				'  node scripts/sync-release-gitverse.mjs --check [<tag>]'
		);
		process.exit(0);
	}
	const gvToken = resolveSecretToken(['VIBEVM_PUBLISH_TOKEN_GITVERSE'], 'gitverse.publish.token', true);
	const ghToken = resolveSecretToken(['VIBEVM_PUBLISH_TOKEN_GITHUB', 'GITHUB_TOKEN'], 'github.publish.token', false);

	const releases = options.all
		? await githubJson(`/repos/${options.owner}/${options.repo}/releases?per_page=100`, ghToken)
		: [await githubJson(`/repos/${options.owner}/${options.repo}/releases/tags/${encodeURIComponent(options.tag)}`, ghToken)];

	let allSynced = true;
	for (const ghRelease of releases) {
		const ok = await syncOneRelease(options.owner, options.repo, ghRelease, gvToken, ghToken, options);
		if (!ok) allSynced = false;
	}
	if (options.check && !allSynced) {
		process.exit(1);
	}
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
	main().catch((err) => {
		console.error(`error: ${err instanceof Error ? err.message : String(err)}`);
		process.exit(1);
	});
}
