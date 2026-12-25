import { app, BrowserWindow, ipcMain, Menu, powerSaveBlocker, protocol, screen, session } from 'electron';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fitTo, loadSafe, saveSafe, MAX_BYTES } from './store.ts';

const SCHEME = 'overbite';
const ORIGIN = `${SCHEME}://app`;
const isMac = process.platform === 'darwin';
const testMode = process.argv.includes('--overbite-test');
const smoke = process.argv.includes('--overbite-smoke');

// Tests run two copies side by side, each with its own data folder.
const dataArg = process.argv.find(a => a.startsWith('--overbite-data='));
app.setName('Overbite Bay');
app.setPath('userData', dataArg ? path.resolve(dataArg.slice('--overbite-data='.length)) : path.join(app.getPath('appData'), 'Overbite Bay'));

// Local addresses are normally hidden behind .local names that many home routers
// fail to resolve, which breaks same-house games. Friends in a room see each
// other's address anyway, because the connection is direct.
app.commandLine.appendSwitch('disable-features', 'WebRtcHideLocalIpsWithMdns,SpareRendererForSitePerProcess');
if (testMode) {
  app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
  app.commandLine.appendSwitch('disable-renderer-backgrounding');
}

const CSP = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "media-src 'self' blob:",
  "worker-src 'self'",
  "connect-src 'self' https://0.peerjs.com wss://0.peerjs.com",
  "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
].join('; ');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json',
};

protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

type WinState = { x?: number; y?: number; width: number; height: number; fullscreen: boolean; maximized: boolean };
const data = () => app.getPath('userData');

function loadWindowState(): WinState {
  const s = savedWindow();
  const on = s.x !== undefined && s.y !== undefined ? screen.getDisplayMatching({ x: s.x, y: s.y, width: s.width, height: s.height }) : screen.getPrimaryDisplay();
  return fitTo(s, on.workArea);
}
function savedWindow(): WinState {
  const def: WinState = { width: 1280, height: 800, fullscreen: false, maximized: false };
  const raw = loadSafe(data(), 'window.json').data as Partial<WinState> | null;
  if (!raw) return def;
  const n = (v: unknown, lo: number, hi: number, d: number) => typeof v === 'number' && isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v))) : d;
  const s: WinState = {
    width: n(raw.width, 960, 8000, def.width), height: n(raw.height, 600, 5000, def.height),
    fullscreen: raw.fullscreen === true, maximized: raw.maximized === true,
  };
  if (typeof raw.x === 'number' && typeof raw.y === 'number') {
    // Only restore a position that is still on a connected screen.
    const on = screen.getAllDisplays().some(d => raw.x! + 100 > d.workArea.x && raw.x! + 100 < d.workArea.x + d.workArea.width
      && raw.y! >= d.workArea.y - 5 && raw.y! + 50 < d.workArea.y + d.workArea.height);
    if (on) { s.x = Math.round(raw.x); s.y = Math.round(raw.y); }
  }
  return s;
}

let win: BrowserWindow | null = null;
let blocker = -1;

function createWindow(): void {
  const st = loadWindowState();
  win = new BrowserWindow({
    ...st, minWidth: Math.min(960, st.width), minHeight: Math.min(600, st.height), show: false, title: 'Overbite Bay', backgroundColor: '#0d1011',
    autoHideMenuBar: true, fullscreenable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true,
      backgroundThrottling: false, spellcheck: false, devTools: testMode,
      autoplayPolicy: 'no-user-gesture-required',
      additionalArguments: testMode ? ['--overbite-test'] : [],
    },
  });
  const w = win;
  if (st.maximized) w.maximize();
  w.once('ready-to-show', () => { testMode ? w.showInactive() : w.show(); });
  w.on('page-title-updated', e => e.preventDefault());
  const remember = () => {
    if (w.isDestroyed() || w.isMinimized()) return;
    const b = w.getNormalBounds();
    try { saveSafe(data(), 'window.json', { ...b, fullscreen: w.isFullScreen(), maximized: w.isMaximized() }); } catch { /* not important */ }
  };
  let timer: NodeJS.Timeout | undefined;
  const later = () => { clearTimeout(timer); timer = setTimeout(remember, 400); };
  w.on('resize', later); w.on('move', later);
  w.on('close', () => { clearTimeout(timer); remember(); });
  w.on('enter-full-screen', () => { later(); w.webContents.send('app:fullscreen-changed', true); });
  w.on('leave-full-screen', () => { later(); w.webContents.send('app:fullscreen-changed', false); });
  w.on('closed', () => { win = null; });

  const wc = w.webContents;
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', e => e.preventDefault());
  wc.on('will-attach-webview', e => e.preventDefault());
  wc.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const k = input.key.toLowerCase();
    // F11 everywhere, Ctrl+Cmd+F on a Mac. Reload and zoom shortcuts are swallowed. Ctrl alone is left to the game: it can be the Run key.
    if (input.key === 'F11' || (isMac && input.meta && input.control && k === 'f')) { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); }
    else if (input.key === 'F5' || (isMac && input.meta && ['r', '+', '-', '=', '0', 'p'].includes(k))) e.preventDefault();
  });
  let crashes = 0;
  wc.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit' && ++crashes <= 2) wc.reload(); });
  void w.loadURL(`${ORIGIN}/index.html`);
}

function setupProtocol(): void {
  const root = path.join(__dirname, 'renderer');
  protocol.handle(SCHEME, async req => {
    const url = new URL(req.url);
    if (url.host !== 'app' || (req.method !== 'GET' && req.method !== 'HEAD')) return new Response('', { status: 404 });
    const file = path.normalize(path.join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
    const mime = MIME[path.extname(file).toLowerCase()];
    if (!file.startsWith(root + path.sep) || !mime) return new Response('', { status: 404 });
    try {
      const body = await fs.promises.readFile(file);
      return new Response(new Uint8Array(body), { headers: { 'content-type': mime, 'content-security-policy': CSP, 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache' } });
    } catch { return new Response('', { status: 404 }); }
  });
}

function setupIpc(): void {
  type H = (arg: unknown) => unknown;
  const on = (name: string, fn: H) => ipcMain.handle(name, (e, arg) => {
    if (!win || e.sender !== win.webContents || e.senderFrame?.origin !== ORIGIN) throw new Error('refused');
    return fn(arg);
  });
  const text = (v: unknown): unknown => {
    if (typeof v !== 'string' || v.length > MAX_BYTES) throw new Error('bad data');
    const o = JSON.parse(v); if (!o || typeof o !== 'object') throw new Error('bad data'); return o;
  };
  const okSave = (v: unknown) => !!v && typeof (v as { v?: unknown }).v === 'number';
  on('app:info', () => ({ version: app.getVersion(), platform: process.platform, fullscreen: !!win?.isFullScreen() }));
  on('save:load', () => loadSafe(data(), 'save.json', okSave));
  on('save:write', a => { saveSafe(data(), 'save.json', text(a)); return true; });
  on('settings:load', () => loadSafe(data(), 'settings.json').data);
  on('settings:write', a => { saveSafe(data(), 'settings.json', text(a)); return true; });
  on('app:quit', () => { app.quit(); });
  on('app:fullscreen', a => { win?.setFullScreen(a === true); return a === true; });
  on('app:awake', a => {
    if (a === true && blocker < 0) blocker = powerSaveBlocker.start('prevent-display-sleep');
    else if (a !== true && blocker >= 0) { powerSaveBlocker.stop(blocker); blocker = -1; }
  });
}

function setupMenu(): void {
  // Windows gets no menu at all. A Mac app must have one, so it holds only the basics.
  if (!isMac) { Menu.setApplicationMenu(null); return; }
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Overbite Bay', submenu: [{ role: 'about' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' }] },
    { label: 'Edit', submenu: [{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'togglefullscreen' }] },
  ]));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.on('activate', () => { if (!win && app.isReady()) createWindow(); });
  // Lets the page clear its own leftovers right after loading an island, which keeps memory well down on small computers.
  // The workspace for new data stays at 4 MB a piece; the engine would take up to 16 and keep them. And it cleans up when its data has grown by a quarter, not when it has doubled.
  // Together: a page of 330 MB that stays level, instead of one that climbs past 500 within a minute and a half.
  app.commandLine.appendSwitch('js-flags', '--expose-gc --max-semi-space-size=4 --heap-growing-percent=25');
  void app.whenReady().then(() => {
    const allowed = new Set(['pointerLock', 'fullscreen']);
    session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(allowed.has(perm)));
    session.defaultSession.setPermissionCheckHandler((_wc, perm) => allowed.has(perm));
    setupProtocol(); setupIpc(); setupMenu(); createWindow();
    if (smoke) win!.webContents.once('did-finish-load', () => { console.log('SMOKE OK'); setTimeout(() => app.quit(), 500); });
  });
}
