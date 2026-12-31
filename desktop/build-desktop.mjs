import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const rootDist = path.join(rootDir, 'dist');
const desktopDist = path.join(__dirname, 'dist');
const desktopModules = path.join(__dirname, 'node_modules');

const rawTarget = (process.argv[2] || '').toLowerCase();
const scriptByTarget = {
  win: 'dist:win',
  windows: 'dist:win',
  mac: 'dist:mac',
  macos: 'dist:mac',
  linux: 'dist:linux',
};
const buildScript = scriptByTarget[rawTarget] || 'dist';

function run(cmd, cwd) {
  console.log(`\n> ${cmd} (${path.relative(rootDir, cwd) || '.'})`);
  execSync(cmd, { cwd, stdio: 'inherit' });
}

// 1. Build the static game bundle from the project root
run('npm run build', rootDir);

// 2. Copy the built static game into desktop/dist
if (!fs.existsSync(rootDist)) {
  throw new Error('Expected dist/ folder after running npm run build.');
}
fs.rmSync(desktopDist, { recursive: true, force: true });
fs.cpSync(rootDist, desktopDist, { recursive: true });
console.log('Copied dist/ -> desktop/dist/');

// 3. Install desktop bundler dependencies on first run
if (!fs.existsSync(desktopModules)) {
  run('npm install', __dirname);
}

// 4. Package the standalone downloadable app into desktop/release/
run(`npm run ${buildScript}`, __dirname);

console.log('\nDone! Your downloadable game files are in desktop/release/');
