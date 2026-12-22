const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

function listJsFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...listJsFiles(full));
    else if (entry.name.endsWith('.js')) results.push(full);
  }
  return results;
}

// Step 1: Syntax-check all application, UI, and build/db scripts.
const jsFiles = [
  ...listJsFiles(path.join(root, 'src')),
  ...listJsFiles(path.join(root, 'public')),
  ...listJsFiles(path.join(root, 'scripts')),
];
for (const file of jsFiles) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}

// Step 2: Clean and rebuild dist/ artifact with production assets only.
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

for (const item of ['src', 'public', 'db', 'package.json']) {
  fs.cpSync(path.join(root, item), path.join(dist, item), { recursive: true });
}
const lockFile = path.join(root, 'package-lock.json');
if (fs.existsSync(lockFile)) {
  fs.copyFileSync(lockFile, path.join(dist, 'package-lock.json'));
}
fs.mkdirSync(path.join(dist, 'scripts'), { recursive: true });
fs.copyFileSync(path.join(root, 'scripts', 'init-db.js'), path.join(dist, 'scripts', 'init-db.js'));

const buildInfo = {
  name: pkg.name,
  version: pkg.version,
  builtAt: new Date().toISOString(),
  nodeVersion: process.version,
  checkedFiles: jsFiles.length,
};
fs.writeFileSync(path.join(dist, 'build-info.json'), JSON.stringify(buildInfo, null, 2) + '\n');

console.log(`Build complete: ${jsFiles.length} JS files checked, artifact written to dist/`);
