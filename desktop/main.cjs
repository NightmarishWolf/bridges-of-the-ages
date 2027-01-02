// The computer app: one window with the game. Every file comes from the computer itself; the web is only asked for a newer version.
const { app, BrowserWindow, protocol, net, ipcMain, clipboard, Notification, session, screen } = require('electron');
const fs = require('fs'), path = require('path'), { Saves, write, text } = require('./saves.cjs'), { Game } = require('./game.cjs');
const ROOT = 'game://app/', FILES = path.join(__dirname, 'game'), DATA = app.commandLine.hasSwitch('user-data-dir') ? app.getPath('userData') : path.join(app.getPath('appData'), 'Bridges of the Ages'), at = n => path.join(DATA, n);
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', mp3: 'audio/mpeg', woff2: 'font/woff2', json: 'application/json', png: 'image/png', jpg: 'image/jpeg' };
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', DATA);      // the folder keeps the game's first name, because progress is in it
protocol.registerSchemesAsPrivileged([{ scheme: 'game', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); app.commandLine.appendSwitch('force_high_performance_gpu');
if (!app.requestSingleInstanceLock()) app.quit(); else {
  let win = null, crashed = 0; const saves = new Saves(at('progress')), game = new Game(FILES, at('game'), app.getVersion() + ' ' + fs.statSync(path.join(FILES, 'files.txt')).mtimeMs);
  app.setAppUserModelId('io.github.nightmarishwolf.bridges');
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());

  const none = () => new Response('', { status: 404 });
  function file(name, range) {
    if (!name) return none(); let b; try { b = fs.readFileSync(name); } catch { return none(); }
    const headers = { 'content-type': TYPES[name.split('.').pop()] || 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-store' }, r = /^bytes=(\d+)-(\d*)$/.exec(range || '');
    if (!r || +r[1] >= b.length) return new Response(b, { headers }); const from = +r[1], to = Math.min(r[2] ? +r[2] : b.length - 1, b.length - 1);      // music asks for parts
    return new Response(b.subarray(from, to + 1), { status: 206, headers: { ...headers, 'content-range': `bytes ${from}-${to}/${b.length}` } });
  }
  function serve(req) {
    const u = new URL(req.url), p = decodeURIComponent(u.pathname).slice(1); if (u.host !== 'app' || p.includes('..')) return none();
    if (p.startsWith('fonts/')) return file(path.join(FILES, p));
    const f = game.find(p), r = file(f, req.headers.get('range')); if (f) r.headers.set('content-type', TYPES[p.split('.').pop()] || 'application/octet-stream'); return r;      // a fetched file is named after its content
  }
  const ours = e => e.senderFrame?.url.startsWith(ROOT);
  ipcMain.on('load', (e, n) => { e.returnValue = ours(e) ? saves.load(n) : ''; }); ipcMain.on('save', (e, t) => { e.returnValue = ours(e) && typeof t === 'string' && saves.save(t); });
  ipcMain.on('ready', () => game.ready()); ipcMain.on('copy', (e, t) => clipboard.writeText(String(t))); ipcMain.on('paste', async e => e.sender.executeJavaScript(`window.pasted && pasted(${JSON.stringify(await clipboard.readText())})`));

  function open() {
    let was = {}; try { was = JSON.parse(text(at('window.json'))); } catch { /* first start */ }
    const seen = was.x !== undefined && screen.getAllDisplays().some(({ workArea: a }) => was.x + 100 > a.x && was.x < a.x + a.width - 100 && was.y >= a.y - 10 && was.y < a.y + a.height - 100);
    win = new BrowserWindow({ width: was.width || 1280, height: was.height || 800, ...(seen ? { x: was.x, y: was.y } : {}), minWidth: 480, minHeight: 400, show: false, backgroundColor: '#a9d3d4', icon: path.join(__dirname, 'icon.png'), title: 'Bridges: Ages', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } });
    win.removeMenu(); if (was.max || !was.width) win.maximize(); if (was.full) win.setFullScreen(true); win.once('ready-to-show', () => win.show());
    win.on('close', () => { try { write(at('window.json'), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized(), full: win.isFullScreen() })); } catch { /* it opens at its usual size then */ } });
    const c = win.webContents; c.setWindowOpenHandler(() => ({ action: 'deny' })); c.on('will-navigate', e => e.preventDefault());
    c.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && (k.key === 'F11' || k.alt && k.key === 'Enter')) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
    c.on('render-process-gone', () => { const again = Date.now() - crashed < 30000; crashed = Date.now(); again ? app.quit() : c.reload(); });      // progress is on disk, so start it again, unless that just happened
    win.loadURL(ROOT + 'index.html');
  }
  async function web(u) { const r = await net.fetch(u, { headers: { 'user-agent': 'bridges-of-the-ages-app' }, bypassCustomProtocolHandlers: true, signal: AbortSignal.timeout(120000) }); if (!r.ok) throw new Error(u + ' ' + r.status); return Buffer.from(await r.arrayBuffer()); }
  app.whenReady().then(() => {
    protocol.handle('game', serve);
    // The page itself may not reach the web. Its fonts are in the app
    protocol.handle('https', req => (new URL(req.url).host === 'fonts.googleapis.com' ? new Response(text(path.join(FILES, 'fonts/fonts.css')).replaceAll('https://appassets.androidplatform.net/', ROOT), { headers: { 'content-type': 'text/css' } }) : none())); protocol.handle('http', none);
    session.defaultSession.setSpellCheckerEnabled(false);      // it would fetch a dictionary
    session.defaultSession.setPermissionRequestHandler((c, what, yes) => yes(what === 'pointerLock' || what === 'fullscreen'));
    open();
    if (!process.env.BRIDGES_OFFLINE) game.update(web).then(news => { if (news && Notification.isSupported()) new Notification({ title: 'Bridges: Ages', body: 'New version downloaded. It starts the next time you open the game.' }).show(); }).catch(() => { /* offline, or GitHub is busy: play on, and ask again at the next start */ });
  });
}
