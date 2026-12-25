// Usage: node scripts/package.mjs mac-arm64 | mac-x64 | windows     (one per run, on purpose)
import { packager } from '@electron/packager';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path';
const T = {
  'mac-arm64': { platform: 'darwin', arch: 'arm64', zip: 'OverbiteBay-Mac-AppleSilicon' },
  'mac-x64': { platform: 'darwin', arch: 'x64', zip: 'OverbiteBay-Mac-Intel' },
  windows: { platform: 'win32', arch: 'x64', zip: 'OverbiteBay-Windows' },
}[process.argv[2]];
if (!T) { console.error('pick mac-arm64, mac-x64 or windows'); process.exit(2); }
/* never pack an old build: this script does not build, so dist has to be newer than everything it is made from */
const made = fs.statSync('dist/main.cjs', { throwIfNoEntry: false })?.mtimeMs ?? 0, late = ['package.json', 'vite.config.mjs', 'src'].flatMap(p => fs.statSync(p).isDirectory() ? fs.readdirSync(p, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => path.join(f.parentPath, f.name)) : [p]).filter(f => fs.statSync(f).mtimeMs > made);
if (late.length) { console.error(`dist is older than ${late.length} source file${late.length > 1 ? 's' : ''} (${late.slice(0, 3).join(', ')}). Run node scripts/build.mjs first.`); process.exit(3); }
const noZip = process.argv.includes('--no-zip');
const root = process.cwd(), pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const run = (c, a) => execFileSync(c, a, { stdio: ['ignore', 'pipe', 'inherit'] }).toString();
const stage = path.join(root, '.cache/stage'), out = path.join(root, '.cache/out'), rel = path.join(root, 'release');
fs.rmSync(stage, { recursive: true, force: true }); fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true }); fs.mkdirSync(rel, { recursive: true });
fs.cpSync('dist', path.join(stage, 'dist'), { recursive: true });
fs.writeFileSync(path.join(stage, 'package.json'), JSON.stringify({ name: pkg.name, productName: pkg.productName, version: pkg.version, description: pkg.description, author: pkg.author, main: pkg.main }));
const mac = T.platform === 'darwin';
const [dir] = await packager({
  dir: stage, out, name: 'Overbite Bay', platform: T.platform, arch: T.arch, electronVersion: pkg.devDependencies.electron,
  executableName: mac ? undefined : 'OverbiteBay', asar: true, prune: false, overwrite: true, quiet: true,
  icon: path.join(root, 'build', mac ? 'icon.icns' : 'icon.ico'), tmpdir: path.join(root, '.cache/tmp'), download: { cacheRoot: path.join(root, '.cache/electron') },
  appBundleId: 'game.overbitebay.app', appCategoryType: 'public.app-category.games', appCopyright: 'Overbite Bay', darwinDarkModeSupport: true,
  extendInfo: { NSLocalNetworkUsageDescription: 'Lets you play with friends on the same network.', LSMinimumSystemVersion: '13.0' },
  win32metadata: { CompanyName: 'Overbite Bay', FileDescription: 'Overbite Bay', ProductName: 'Overbite Bay', InternalName: 'OverbiteBay', OriginalFilename: 'OverbiteBay.exe' },
});
fs.rmSync(stage, { recursive: true, force: true });
const folder = path.join(out, T.zip); fs.renameSync(dir, folder);
fs.rmSync(path.join(folder, 'version'), { force: true });
// Licences travel with the app: Electron's own, and those of the libraries bundled into the game.
fs.mkdirSync(path.join(folder, 'licences')); for (const f of ['LICENSE', 'LICENSES.chromium.html']) if (fs.existsSync(path.join(folder, f))) fs.renameSync(path.join(folder, f), path.join(folder, 'licences', f === 'LICENSE' ? 'Electron.txt' : f));
for (const m of ['three', '@dimforge/rapier3d-compat', 'peerjs', 'peerjs-js-binarypack', 'eventemitter3', 'webrtc-adapter', 'sdp']) { const d = path.join('node_modules', m), f = fs.existsSync(d) && fs.readdirSync(d).find(f => /^licen[sc]e/i.test(f)); if (f) fs.copyFileSync(path.join(d, f), path.join(folder, 'licences', m.replace(/[@/]+/g, '-').replace(/^-/, '') + '.txt')); else console.log('no licence file for', m); }
let trimmed = 0;
if (mac) {
  const app = path.join(folder, 'Overbite Bay.app'), C = path.join(app, 'Contents');
  for (const d of [path.join(C, 'Resources'), path.join(C, 'Frameworks/Electron Framework.framework/Versions/A/Resources')])
    for (const f of fs.readdirSync(d)) if (f.endsWith('.lproj') && f !== 'en.lproj') { fs.rmSync(path.join(d, f), { recursive: true }); trimmed++; }
  run('xattr', ['-cr', app]);
  // Sign from the inside out, after every change to the bundle.
  const F = path.join(C, 'Frameworks'), sign = p => run('codesign', ['--force', '--sign', '-', '--timestamp=none', p]);
  const EF = path.join(F, 'Electron Framework.framework/Versions/A');
  for (const f of fs.readdirSync(path.join(EF, 'Libraries')).filter(f => f.endsWith('.dylib'))) sign(path.join(EF, 'Libraries', f));
  const helpers = path.join(EF, 'Helpers'); if (fs.existsSync(helpers)) for (const f of fs.readdirSync(helpers)) sign(path.join(helpers, f));
  for (const f of fs.readdirSync(F).filter(f => f.endsWith('.framework'))) {
    const ship = path.join(F, f, 'Versions/A/Resources/ShipIt'); if (fs.existsSync(ship)) sign(ship); sign(path.join(F, f));
  }
  for (const f of fs.readdirSync(F).filter(f => f.endsWith('.app'))) sign(path.join(F, f));
  sign(app); run('codesign', ['--verify', '--deep', '--strict', app]); console.log('signature verified');
} else {
  for (const f of fs.readdirSync(path.join(folder, 'locales'))) if (f !== 'en-US.pak') { fs.rmSync(path.join(folder, 'locales', f)); trimmed++; }
}
console.log(`removed ${trimmed} language files`);
fs.copyFileSync(`scripts/HOW_TO_PLAY-${mac ? 'mac' : 'windows'}.txt`, path.join(folder, 'HOW_TO_PLAY.txt'));
if (!noZip) {
  const zip = path.join(rel, T.zip + '.zip'); fs.rmSync(zip, { force: true });
  if (mac) run('ditto', ['-c', '-k', '--norsrc', '--noextattr', '--keepParent', folder, zip]);
  else execFileSync('zip', ['-qr9', zip, T.zip], { cwd: out });
  console.log(path.basename(zip), (fs.statSync(zip).size / 1048576).toFixed(1) + ' MB');
}
if (T.arch === process.arch && mac) { const keep = path.join(rel, 'Overbite Bay.app'); fs.rmSync(keep, { recursive: true, force: true }); fs.renameSync(path.join(folder, 'Overbite Bay.app'), keep); }
fs.rmSync(out, { recursive: true, force: true }); fs.rmSync(path.join(root, '.cache/tmp'), { recursive: true, force: true });
