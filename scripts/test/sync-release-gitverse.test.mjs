import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { parseSha256Sums, parseSyncReleaseArgs, resolveSecretToken, verifyAssetDigest } from '../sync-release-gitverse.mjs';

test('parseSyncReleaseArgs validates modes and defaults to vibevm/runpm', () => {
	const one = parseSyncReleaseArgs(['v12.29.0', '--replace']);
	assert.equal(one.owner, 'vibevm');
	assert.equal(one.repo, 'runpm');
	assert.equal(one.tag, 'v12.29.0');
	assert.equal(one.replace, true);

	const checkAll = parseSyncReleaseArgs(['--check']);
	assert.equal(checkAll.check, true);
	assert.equal(checkAll.all, true);
});

test('parseSha256Sums and verifyAssetDigest detect tampered bytes', () => {
	const payload = Buffer.from('runpm-archive-bytes', 'utf8');
	const digest = createHash('sha256').update(payload).digest('hex');
	const sums = parseSha256Sums(`${digest}  runpm-12.29.0-linux-x64.tar.gz\n`);
	assert.equal(verifyAssetDigest('runpm-12.29.0-linux-x64.tar.gz', payload, sums), true);
	assert.throws(() => verifyAssetDigest('runpm-12.29.0-linux-x64.tar.gz', Buffer.from('corrupt'), sums), /SHA-256 mismatch/);
});

test('resolveSecretToken reads env first then VIBE_SETTINGS file without leaking', () => {
	const dir = mkdtempSync(join(tmpdir(), 'runpm-vibe-token-'));
	try {
		writeFileSync(join(dir, 'gitverse.publish.token'), 'file-secret-token\n', 'utf8');
		assert.equal(
			resolveSecretToken(['VIBEVM_PUBLISH_TOKEN_GITVERSE'], 'gitverse.publish.token', true, {
				VIBE_SETTINGS: dir
			}),
			'file-secret-token'
		);
		assert.equal(
			resolveSecretToken(['VIBEVM_PUBLISH_TOKEN_GITVERSE'], 'gitverse.publish.token', true, {
				VIBE_SETTINGS: dir,
				VIBEVM_PUBLISH_TOKEN_GITVERSE: 'env-secret-token'
			}),
			'env-secret-token'
		);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
