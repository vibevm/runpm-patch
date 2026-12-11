#!/usr/bin/env node
// Native installs replace every bin (`runpm`, `runpx`, and the `pnpm` shims)
// with the host binary, so both `runpm` and `pnpm` run directly with zero
// Node.js startup overhead per invocation.
import console from 'node:console';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import {
	getBinCandidates,
	hostTarget,
	readWrapperManifest,
	resolveInstalledBinary,
	splitBinSpecifier,
	wrapperDir
} from './native-binary.mjs';

const BIN_NAMES = ['runpm', 'runpx', 'pnpm', 'pn', 'pnpx', 'pnx'];

if (process.env.npm_lifecycle_event === 'postinstall') {
	relinkNpmWindowsShims();
} else {
	setup();
}

function setup() {
	if ('webcontainer' in process.versions) {
		return;
	}

	const nativeBinary = resolveInstalledBinary();
	const manifest = readWrapperManifest();
	if (nativeBinary == null && manifest.optionalDependencies == null) {
		// Monorepo checkout without a staged native binary or optionalDependencies.
		return;
	}

	if (nativeBinary == null) {
		const candidates = getBinCandidates();
		if (candidates.length === 0) {
			fail(`runpm does not ship a prebuilt binary for ${hostTarget()}.`);
		}
		const { packageName } = splitBinSpecifier(candidates[0]);
		fail(
			`The "${packageName}" package is not installed, so runpm has no native binary to run.\n` +
				'If your package manager skipped optional dependencies or blocked build scripts, ' +
				'enable them and reinstall.'
		);
	}

	if (process.platform === 'win32') {
		const newBin = {};
		for (const name of BIN_NAMES) {
			placeBinary(nativeBinary, path.join(wrapperDir, `${name}.exe`));
			placeBinary(nativeBinary, path.join(wrapperDir, name));
			newBin[name] = `${name}.exe`;
		}
		rewriteBin(newBin);
	} else {
		for (const name of BIN_NAMES) {
			placeBinary(nativeBinary, path.join(wrapperDir, name), 0o755);
		}
	}
}

function placeBinary(nativeBinary, destPath, mode) {
	const tempPath = `${destPath}.runpm-tmp`;
	try {
		fs.rmSync(tempPath, { force: true });
		let linked = false;
		try {
			fs.linkSync(nativeBinary, tempPath);
			linked = true;
		} catch {
			fs.copyFileSync(nativeBinary, tempPath);
		}
		if (!linked && mode != null) {
			fs.chmodSync(tempPath, mode);
		}
		fs.renameSync(tempPath, destPath);
	} catch (err) {
		removeFileIfPossible(tempPath);
		fail(`Could not install the runpm binary at ${destPath}: ${err.message}`);
	}
}

function rewriteBin(binMap) {
	const pkgJsonPath = path.join(wrapperDir, 'package.json');
	const tempPath = `${pkgJsonPath}.runpm-tmp`;
	try {
		const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
		pkg.bin = binMap;
		fs.writeFileSync(tempPath, JSON.stringify(pkg, null, 2));
		fs.renameSync(tempPath, pkgJsonPath);
	} catch {
		removeFileIfPossible(tempPath);
	}
}

function relinkNpmWindowsShims() {
	const npmExecPath = process.env.npm_execpath;
	if (process.platform !== 'win32' || npmExecPath == null || path.basename(npmExecPath).toLowerCase() !== 'npm-cli.js') {
		return;
	}

	const packageName = readWrapperManifest().name;
	if (typeof packageName !== 'string') {
		fail('Could not determine the runpm wrapper package name when regenerating npm shims.');
	}
	const args = [npmExecPath, 'rebuild', '--ignore-scripts'];
	if (process.env.npm_config_global === 'true' || process.env.npm_config_location === 'global') {
		args.push('--global', packageName);
	} else {
		const prefix = findNpmProjectPrefix();
		if (prefix == null) {
			return;
		}
		args.push('--prefix', prefix, packageName);
	}
	const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
	if (result.error != null) {
		fail(`Could not regenerate the npm shims for runpm: ${result.error.message}`);
	}
	if (result.status !== 0) {
		fail('npm could not regenerate the shims for runpm.');
	}
}

function findNpmProjectPrefix() {
	const prefix = process.env.npm_config_local_prefix;
	if (typeof prefix !== 'string' || prefix === '') {
		return null;
	}
	let realPrefix;
	let realModulesDir;
	try {
		realPrefix = fs.realpathSync(prefix);
		realModulesDir = fs.realpathSync(path.join(realPrefix, 'node_modules'));
	} catch {
		return null;
	}
	const relative = path.relative(realModulesDir, wrapperDir);
	if (relative === '' || relative.split(path.sep)[0] === '..' || path.isAbsolute(relative)) {
		return null;
	}
	return realPrefix;
}

function removeFileIfPossible(filePath) {
	try {
		fs.rmSync(filePath, { force: true });
	} catch {
		return;
	}
}

function fail(message) {
	console.error(message);
	process.exit(1);
}
