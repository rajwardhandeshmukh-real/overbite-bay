// Builds main + preload with esbuild, then the page with Vite, one after the other.
import { build as esbuild } from 'esbuild';
import { build as vite } from 'vite';
import fs from 'node:fs';
fs.rmSync('dist', { recursive: true, force: true });
const common = { bundle: true, platform: 'node', format: 'cjs', target: 'node24', external: ['electron'], minify: true, legalComments: 'none' };
await esbuild({ ...common, entryPoints: ['src/main/main.ts'], outfile: 'dist/main.cjs' });
await esbuild({ ...common, entryPoints: ['src/main/preload.ts'], outfile: 'dist/preload.cjs' });
await vite({ configFile: 'vite.config.mjs', logLevel: 'warn' });
console.log('built', fs.readdirSync('dist/renderer/assets').map(f => `${f} ${(fs.statSync('dist/renderer/assets/' + f).size / 1024).toFixed(0)}kB`).join(', '));
