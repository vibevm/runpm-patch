import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
	chmodSync,
	copyFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const FORK_ROOT = resolve(THIS_DIR, '..', '..');
const PKG_SRC_DIR = join(FORK_ROOT, 'pnpm', 'npm', 'pnpm');
const BUILD_DIR = join(FORK_ROOT, '.build');

const HOST_OS = process.platform;
const HOST_ARCH = process.arch;
const TARGET_KEY = `${HOST_OS}-${HOST_ARCH}`;
const IS_WIN = HOST_OS === 'win32';
const EXE_EXT = IS_WIN ? '.exe' : '';

const pkgManifest = JSON.parse(readFileSync(join(PKG_SRC_DIR, 'package.json'), 'utf8'));
const VERSION = pkgManifest.version;

const BUILT_BINARY = join(FORK_ROOT, 'target', 'release', `pnpm${EXE_EXT}`);
if (!existsSync(BUILT_BINARY)) {
	throw new Error(`Built binary not found at ${BUILT_BINARY}; run cargo build --release --bin pnpm first`);
}

function sha256File(filePath) {
	return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function copyExecutable(src, dest) {
	copyFileSync(src, dest);
	if (!IS_WIN) {
		chmodSync(dest, 0o755);
	}
}

rmSync(BUILD_DIR, { recursive: true, force: true });
mkdirSync(BUILD_DIR, { recursive: true });

// 1. Stage standalone native archive (runpm + pnpm shims)
const archiveStageName = `runpm-${VERSION}-${TARGET_KEY}`;
const archiveStageDir = join(BUILD_DIR, 'stage-archive', archiveStageName);
mkdirSync(archiveStageDir, { recursive: true });

for (const name of ['runpm', 'runpx', 'pnpm', 'pn', 'pnpx', 'pnx']) {
	copyExecutable(BUILT_BINARY, join(archiveStageDir, `${name}${EXE_EXT}`));
}
copyFileSync(join(FORK_ROOT, 'LICENSE'), join(archiveStageDir, 'LICENSE'));
if (existsSync(join(FORK_ROOT, 'README.md'))) {
	copyFileSync(join(FORK_ROOT, 'README.md'), join(archiveStageDir, 'README.md'));
}
if (existsSync(join(PKG_SRC_DIR, 'THIRD-PARTY-NOTICES.md'))) {
	copyFileSync(join(PKG_SRC_DIR, 'THIRD-PARTY-NOTICES.md'), join(archiveStageDir, 'THIRD-PARTY-NOTICES.md'));
}

const archiveName = IS_WIN ? `${archiveStageName}.zip` : `${archiveStageName}.tar.gz`;
const archivePath = join(BUILD_DIR, archiveName);
if (IS_WIN) {
	execFileSync('powershell', [
		'-NoProfile',
		'-Command',
		`Compress-Archive -Path '${archiveStageDir}\\*' -DestinationPath '${archivePath}' -Force`
	], { stdio: 'inherit' });
} else {
	execFileSync('tar', ['-czf', archivePath, '-C', join(BUILD_DIR, 'stage-archive'), archiveStageName], {
		stdio: 'inherit'
	});
}

// 2. Stage publishable platform npm package: @vibevm/runpm.<os>-<arch>
const platformPkgName = `@vibevm/runpm.${TARGET_KEY}`;
const platformStageDir = join(BUILD_DIR, 'npm', `runpm.${TARGET_KEY}`);
mkdirSync(platformStageDir, { recursive: true });

const platformBinaryName = `runpm${EXE_EXT}`;
copyExecutable(BUILT_BINARY, join(platformStageDir, platformBinaryName));
copyFileSync(join(FORK_ROOT, 'LICENSE'), join(platformStageDir, 'LICENSE'));
if (existsSync(join(PKG_SRC_DIR, 'THIRD-PARTY-NOTICES.md'))) {
	copyFileSync(join(PKG_SRC_DIR, 'THIRD-PARTY-NOTICES.md'), join(platformStageDir, 'THIRD-PARTY-NOTICES.md'));
}

const platformPkgJson = {
	name: platformPkgName,
	version: VERSION,
	description: `Native ${TARGET_KEY} binary for @vibevm/runpm (ideology-safe, improved fork of pnpm)`,
	license: 'MIT',
	homepage: 'https://github.com/vibevm/runpm',
	bugs: 'https://github.com/vibevm/runpm/issues',
	repository: {
		type: 'git',
		url: 'https://github.com/vibevm/runpm'
	},
	publishConfig: {
		access: 'public'
	},
	os: [HOST_OS],
	cpu: [HOST_ARCH],
	files: [
		platformBinaryName,
		'LICENSE',
		'THIRD-PARTY-NOTICES.md'
	]
};
writeFileSync(join(platformStageDir, 'package.json'), `${JSON.stringify(platformPkgJson, null, 2)}\n`, 'utf8');

// 3. Stage publishable meta npm package: @vibevm/runpm
const mainStageDir = join(BUILD_DIR, 'npm', 'runpm');
mkdirSync(join(mainStageDir, 'bin'), { recursive: true });

for (const rel of [
	'package.json',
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
	if (!existsSync(src)) {
		throw new Error(`Expected package file missing: ${src}`);
	}
	const dest = join(mainStageDir, rel);
	copyFileSync(src, dest);
	if (!IS_WIN && !rel.endsWith('.json') && !rel.endsWith('.md') && !rel.endsWith('.cmd')) {
		chmodSync(dest, 0o755);
	}
}
copyFileSync(join(FORK_ROOT, 'LICENSE'), join(mainStageDir, 'LICENSE'));
if (existsSync(join(PKG_SRC_DIR, 'THIRD-PARTY-NOTICES.md'))) {
	copyFileSync(join(PKG_SRC_DIR, 'THIRD-PARTY-NOTICES.md'), join(mainStageDir, 'THIRD-PARTY-NOTICES.md'));
}

// Pack both npm tarballs into .build/
const packPlatform = execFileSync('npm', ['pack', '--pack-destination', BUILD_DIR], {
	cwd: platformStageDir,
	encoding: 'utf8'
}).trim().split('\n').at(-1).trim();

const packMain = execFileSync('npm', ['pack', '--pack-destination', BUILD_DIR], {
	cwd: mainStageDir,
	encoding: 'utf8'
}).trim().split('\n').at(-1).trim();

// Write clean canonical names alongside npm pack outputs so outputs glob matches reliably
const platformTgzTarget = `runpm-platform-${TARGET_KEY}-${VERSION}.tgz`;
const mainTgzTarget = `runpm-${VERSION}.tgz`;
copyFileSync(join(BUILD_DIR, packPlatform), join(BUILD_DIR, platformTgzTarget));
copyFileSync(join(BUILD_DIR, packMain), join(BUILD_DIR, mainTgzTarget));

const releaseFiles = [archiveName, mainTgzTarget, platformTgzTarget].sort();
const checksumLines = releaseFiles.map((file) => `${sha256File(join(BUILD_DIR, file))}  ${file}`);
writeFileSync(join(BUILD_DIR, 'SHA256SUMS.txt'), `${checksumLines.join('\n')}\n`, 'utf8');

console.log(`Packaged ${VERSION} for ${TARGET_KEY}:`);
for (const file of releaseFiles) {
	console.log(`  .build/${file}`);
}
console.log('  .build/SHA256SUMS.txt');
