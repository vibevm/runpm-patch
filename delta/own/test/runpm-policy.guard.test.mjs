import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const FORK_ROOT = resolve(THIS_DIR, '..', '..');

const SKIP_DIRS = new Set(['.git', 'target', 'node_modules', '.build']);
const BINARY_EXTENSIONS = new Set([
	'.png', '.jpg', '.jpeg', '.gif', '.ico', '.webp', '.woff', '.woff2',
	'.tgz', '.gz', '.zip', '.exe', '.wasm', '.node', '.bin', '.pdf', '.ttf', '.eot'
]);

function walkTextFiles(dir, out = []) {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		if (SKIP_DIRS.has(entry.name)) {
			continue;
		}
		const full = join(dir, entry.name);
		if (entry.isSymbolicLink()) {
			continue;
		}
		if (entry.isDirectory()) {
			walkTextFiles(full, out);
			continue;
		}
		if (!entry.isFile()) {
			continue;
		}
		const dot = entry.name.lastIndexOf('.');
		if (dot >= 0 && BINARY_EXTENSIONS.has(entry.name.slice(dot).toLowerCase())) {
			continue;
		}
		const stat = lstatSync(full);
		if (stat.size > 4 * 1024 * 1024) {
			continue;
		}
		out.push(full);
	}
	return out;
}

test('runpm.guard.no-non-osi-pnpr', () => {
	assert.equal(existsSync(join(FORK_ROOT, 'pnpr')), false, 'pnpr/ subtree must be completely pruned');

	const rootCargo = readFileSync(join(FORK_ROOT, 'Cargo.toml'), 'utf8');
	assert.equal(rootCargo.includes('pnpr/crates'), false, 'Cargo.toml must not reference pnpr/crates');
	assert.equal(/^\s*pnpr\s*=/m.test(rootCargo), false, 'Cargo.toml must not declare pnpr workspace dependency');

	const workspaceYaml = readFileSync(join(FORK_ROOT, 'pnpm-workspace.yaml'), 'utf8');
	assert.equal(workspaceYaml.includes('pnpr'), false, 'pnpm-workspace.yaml must not reference pnpr');

	const restrictedLicensePattern = new RegExp(
		[
			'polyf\\u006frm\\s+sh\\u0069eld',
			'n\\u006fncompete',
			'bit\\.cl\\u006fud/pnpm'
		].join('|'),
		'i'
	);

	const violations = [];
	for (const file of walkTextFiles(FORK_ROOT)) {
		const rel = relative(FORK_ROOT, file).replaceAll('\\', '/');
		if (rel === 'runpm-own/test/runpm-policy.guard.test.mjs') {
			continue;
		}
		const content = readFileSync(file, 'utf8');
		if (restrictedLicensePattern.test(content)) {
			violations.push(rel);
		}
	}
	assert.deepEqual(violations, [], `Found non-OSI license remnants in: ${violations.join(', ')}`);
});

test('runpm.guard.no-political-or-sponsor-files', () => {
	for (const removedPath of [
		'CODE_OF_CONDUCT.md',
		'FUNDING.json',
		'.github/FUNDING.yml',
		'.github/release-sponsors.md'
	]) {
		assert.equal(existsSync(join(FORK_ROOT, removedPath)), false, `${removedPath} must be removed`);
	}

	// Patterns encoded with Unicode escapes so the test file itself contains zero literal matches.
	const bannedPattern = new RegExp(
		[
			'\\u0075krain',
			'\\u0443\\u043a\\u0440\\u0430\\u0438\\u043d',
			'\\u0443\\u043a\\u0440\\u0430\\u0457\\u043d',
			'standwith\\u0075a',
			'\\u0075a\\.svg',
			'\\uD83C\\uDDFA\\uD83C\\uDDE6',
			'openc\\u006fllective\\.com/pnpm',
			'gold\\s+sp\\u006fnsors',
			'silver\\s+sp\\u006fnsors',
			'platinum\\s+sp\\u006fnsors'
		].join('|'),
		'iu'
	);

	const violations = [];
	for (const file of walkTextFiles(FORK_ROOT)) {
		const rel = relative(FORK_ROOT, file).replaceAll('\\', '/');
		if (rel === 'runpm-own/test/runpm-policy.guard.test.mjs') {
			continue;
		}
		const content = readFileSync(file, 'utf8');
		if (bannedPattern.test(content)) {
			violations.push(rel);
		}
	}
	assert.deepEqual(violations, [], `Found banned political/sponsor content in: ${violations.join(', ')}`);

	const getPnpmPkg = JSON.parse(readFileSync(join(FORK_ROOT, 'pnpm/npm/get-pnpm/package.json'), 'utf8'));
	assert.equal('funding' in getPnpmPkg, false, 'pnpm/npm/get-pnpm/package.json must not contain funding');
});

test('runpm.guard.branding-and-shims', () => {
	const pkg = JSON.parse(readFileSync(join(FORK_ROOT, 'pnpm/npm/pnpm/package.json'), 'utf8'));
	assert.equal(pkg.name, '@vibevm/runpm');
	assert.equal(pkg.description, 'Ideology-safe, improved fork of pnpm');
	assert.equal(pkg.publishConfig?.access, 'public');
	assert.equal(pkg.private, undefined);
	assert.equal(pkg.bin?.runpm, 'runpm');
	assert.equal(pkg.bin?.runpx, 'runpx');
	assert.equal(pkg.bin?.pnpm, 'pnpm');
	assert.equal(pkg.bin?.pn, 'pn');
	assert.equal(pkg.bin?.pnpx, 'pnpx');
	assert.equal(pkg.bin?.pnx, 'pnx');
	assert.equal(pkg.dependencies, undefined, 'published manifest must not leak workspace:/catalog: dependencies');

	for (const binFile of ['runpm', 'runpx', 'runpm.cmd', 'runpx.cmd', 'pnpm', 'pnpx', 'pnpm.cmd', 'pnpx.cmd']) {
		assert.equal(existsSync(join(FORK_ROOT, 'pnpm/npm/pnpm', binFile)), true, `missing bin entry ${binFile}`);
	}

	const readme = readFileSync(join(FORK_ROOT, 'README.md'), 'utf8');
	assert.ok(readme.includes('Ideology-safe, improved fork of pnpm') || readme.includes('ideology-safe, improved fork of pnpm'));

	const pkgReadme = readFileSync(join(FORK_ROOT, 'pnpm/npm/pnpm/README.md'), 'utf8');
	assert.ok(pkgReadme.includes('ideology-safe, improved fork of pnpm'));

	for (const licPath of ['LICENSE', 'pnpm/LICENSE']) {
		const lic = readFileSync(join(FORK_ROOT, licPath), 'utf8');
		assert.ok(lic.includes('The MIT License (MIT)'), `${licPath} must preserve MIT`);
		assert.ok(lic.includes('Copyright (c) 2016-2026 Zoltan Kochan'), `${licPath} must preserve upstream copyright`);
		assert.ok(lic.includes('Copyright (c) 2026 Oleg Chirukhin <oleg@vibevm.org>'), `${licPath} must include additive copyright`);
	}

	const nativeBin = join(FORK_ROOT, 'target/release', process.platform === 'win32' ? 'pnpm.exe' : 'pnpm');
	if (existsSync(nativeBin)) {
		const version = execFileSync(nativeBin, ['--version'], { encoding: 'utf8' }).trim();
		assert.equal(version, pkg.version, `built binary version (${version}) must match package.json (${pkg.version})`);
	}
});
