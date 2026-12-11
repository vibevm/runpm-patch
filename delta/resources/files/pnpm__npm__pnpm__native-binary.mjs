// Resolves the host's native runpm binary: checks a bundled native binary under
// `bin/` first, then optional platform packages `@vibevm/runpm.<target>`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const { platform, arch } = process;

export const wrapperDir = path.dirname(fileURLToPath(import.meta.url));

const PLATFORMS = {
	win32: {
		x64: '@vibevm/runpm.win32-x64/runpm.exe',
		arm64: '@vibevm/runpm.win32-arm64/runpm.exe'
	},
	darwin: {
		x64: '@vibevm/runpm.darwin-x64/runpm',
		arm64: '@vibevm/runpm.darwin-arm64/runpm'
	},
	linux: {
		x64: {
			glibc: '@vibevm/runpm.linux-x64/runpm',
			musl: '@vibevm/runpm.linux-x64-musl/runpm'
		},
		arm64: {
			glibc: '@vibevm/runpm.linux-arm64/runpm',
			musl: '@vibevm/runpm.linux-arm64-musl/runpm'
		}
	}
};

export function getBinCandidates() {
	const platformEntry = PLATFORMS?.[platform]?.[arch];
	if (platformEntry == null) {
		return [];
	}
	if (arch === 'ppc64' && os.endianness() !== 'LE') {
		return [];
	}
	if (typeof platformEntry === 'string') {
		return [platformEntry];
	}
	const detected = detectLinuxLibc() === 'musl' ? 'musl' : 'glibc';
	const preferred = platformEntry[detected];
	if (preferred == null) {
		return [];
	}
	const alternate = platformEntry[detected === 'musl' ? 'glibc' : 'musl'];
	return alternate == null ? [preferred] : [preferred, alternate];
}

export function hostTarget() {
	return `${platform}-${arch}${detectLinuxLibc() === 'musl' ? '-musl' : ''}`;
}

export function splitBinSpecifier(specifier) {
	const [scope, name, ...rest] = specifier.split('/');
	return { packageName: `${scope}/${name}`, binFile: rest.join('/') };
}

export function resolveInstalledBinary() {
	const bundledName = platform === 'win32' ? 'runpm-native.exe' : 'runpm-native';
	const bundled = path.join(wrapperDir, 'bin', bundledName);
	if (fs.statSync(bundled, { throwIfNoEntry: false })?.isFile() === true) {
		return bundled;
	}
	for (const specifier of getBinCandidates()) {
		const { packageName, binFile } = splitBinSpecifier(specifier);
		for (const modulesDir of installedModulesDirs()) {
			const candidate = path.join(modulesDir, ...packageName.split('/'), binFile);
			if (fs.statSync(candidate, { throwIfNoEntry: false })?.isFile() === true) {
				return candidate;
			}
		}
	}
	return null;
}

function installedModulesDirs() {
	const { name } = readWrapperManifest();
	const segments = typeof name === 'string' ? name.split('/').length : 1;
	return [path.join(wrapperDir, 'node_modules'), path.resolve(wrapperDir, ...Array(segments).fill('..'))];
}

export function readWrapperManifest() {
	const manifestPath = path.join(wrapperDir, 'package.json');
	let manifest;
	try {
		manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
	} catch (err) {
		throw new Error(`Failed to read ${manifestPath}: ${err.message}`);
	}
	if (typeof manifest !== 'object' || manifest == null || Array.isArray(manifest)) {
		throw new Error(`Expected ${manifestPath} to contain a JSON object`);
	}
	return manifest;
}

function detectLinuxLibc() {
	if (platform !== 'linux') {
		return null;
	}
	try {
		return process.report?.getReport().header.glibcVersionRuntime ? 'glibc' : 'musl';
	} catch {
		return null;
	}
}
