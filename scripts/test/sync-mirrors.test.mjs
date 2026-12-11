import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSyncPlan, loadMirrorConfig, parseMirrorArgs, runGitSync } from '../sync-mirrors.mjs';

test('mirrors.json defines all four SSH repositories', () => {
	const config = loadMirrorConfig();
	assert.equal(config.repositories['runpm-patch'].remotes.github, 'git@github.com:vibevm/runpm-patch.git');
	assert.equal(config.repositories['runpm-patch'].remotes.gitverse, 'git@gitverse.ru:vibevm/runpm-patch.git');
	assert.equal(config.repositories.runpm.remotes.github, 'git@github.com:vibevm/runpm.git');
	assert.equal(config.repositories.runpm.remotes.gitverse, 'git@gitverse.ru:vibevm/runpm.git');
});

test('buildSyncPlan builds check and dry-run push commands for all 4 remotes', () => {
	const config = loadMirrorConfig();
	const checkPlan = buildSyncPlan(config, parseMirrorArgs(['--check']), '/tmp/ws/runpm-patch');
	assert.equal(checkPlan.length, 4);
	for (const task of checkPlan) {
		assert.equal(task.args[0], 'ls-remote');
		assert.ok(task.url.startsWith('git@'));
	}

	const pushPlan = buildSyncPlan(config, parseMirrorArgs(['--dry-run', '--tag', 'v12.29.0-runpm.1', '--only', 'runpm']), '/tmp/ws/runpm-patch');
	assert.equal(pushPlan.length, 2);
	assert.deepEqual(pushPlan[0].args, [
		'push',
		'--dry-run',
		'git@github.com:vibevm/runpm.git',
		'refs/heads/main:refs/heads/main',
		'refs/tags/v12.29.0-runpm.1:refs/tags/v12.29.0-runpm.1'
	]);
});

test('runGitSync aggregates runner results cleanly', () => {
	const config = loadMirrorConfig();
	const plan = buildSyncPlan(config, parseMirrorArgs(['--check']), '/tmp/ws/runpm-patch');
	const fakeRunner = () => ({ status: 0, stdout: 'ok', stderr: '' });
	const results = runGitSync(plan, fakeRunner);
	assert.equal(results.length, 4);
	assert.equal(results.every((r) => r.ok), true);
});
