'use strict';

const { app, BrowserWindow, ipcMain, globalShortcut, Tray, Menu, nativeImage, screen, shell, Notification, desktopCapturer, dialog } = require('electron');
const path = require('path');
const { Store } = require('./src/store');
const { ColorEngine, analyzeFrame } = require('./src/engine');
const C = require('./src/color');
const win32 = require('./src/native/win32');
const { Boost } = require('./src/boost');
const diag = require('./src/diag');
const wipe = require('./src/wipe');

const startHidden = process.argv.includes('--hidden');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showMain());
}

app.setAppUserModelId('com.lumora.app');

let store, engine, boost, mainWin, overlayWin, tray;
let lastBoostStatus = '';
let quitting = false;
let bindStatus = {};
let overlayVisible = null;
let eraserToggled = false;
let eraserKeyWasDown = false;
let pollTimer = null;
let liveRunning = false;
let mapWin = null;
let mapUrlLoaded = '';
let wipeTimer = null;
let wipePeriod = 0;
let wipeGeom = null;
let wipeExcluded = null;
const wipeStatus = { exclude: '', grab: '' };

const asset = (f) => path.join(__dirname, 'assets', f);

// ---------- windows ----------

function createMain() {
  mainWin = new BrowserWindow({
    width: 1280, height: 860, minWidth: 900, minHeight: 620,
    frame: false, backgroundColor: '#07090D', show: false,
    title: 'Lumora', icon: asset('icon-256.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  mainWin.removeMenu();
  mainWin.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWin.once('ready-to-show', () => { if (!startHidden) mainWin.show(); });
  mainWin.on('close', (e) => {
    if (!quitting && store.get().app.tray) { e.preventDefault(); mainWin.hide(); }
  });
  mainWin.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
}

function showMain() {
  if (!mainWin) return;
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.show();
  mainWin.focus();
}

function displayForMonitor(idx) {
  const mons = engine.monitors;
  const displays = screen.getAllDisplays();
  const m = mons[idx] || mons[0];
  if (m && process.platform === 'win32') {
    const dip = screen.screenToDipRect(null, m.rect);
    let best = displays[0], bestD = Infinity;
    for (const d of displays) {
      const dd = Math.abs(d.bounds.x - dip.x) + Math.abs(d.bounds.y - dip.y);
      if (dd < bestD) { bestD = dd; best = d; }
    }
    return best;
  }
  const prim = screen.getPrimaryDisplay();
  const sorted = [prim, ...displays.filter((d) => d.id !== prim.id)];
  return sorted[idx] || prim;
}

function createOverlay() {
  overlayWin = new BrowserWindow({
    transparent: true, frame: false, focusable: false, skipTaskbar: true, resizable: false, movable: false,
    hasShadow: false, show: false, alwaysOnTop: true, fullscreenable: false, backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  overlayWin.setIgnoreMouseEvents(true);
  overlayWin.setAlwaysOnTop(true, 'screen-saver');
  overlayWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlayWin.loadFile(path.join(__dirname, 'renderer', 'overlay.html'));
  overlayWin.webContents.on('did-finish-load', () => syncOverlay(true));
}

function syncOverlay(force) {
  if (!overlayWin) return;
  const s = store.get();
  const d = displayForMonitor(s.ch.display);
  const b = d.bounds;
  const cur = overlayWin.getBounds();
  if (force || cur.x !== b.x || cur.y !== b.y || cur.width !== b.width || cur.height !== b.height) overlayWin.setBounds(b);
  wipeGeom = s.wipe.on ? wipeGeometry(d) : null;
  setWipeExclusion(s.wipe.on);
  overlayWin.webContents.send('overlay:config', { ch: s.ch, reticle: s.reticle, wipe: wipeGeom });
  if (s.ch.on || s.wipe.on) { if (!overlayWin.isVisible()) overlayWin.showInactive(); } else if (overlayWin.isVisible()) overlayWin.hide();
  overlayWin.setAlwaysOnTop(true, 'screen-saver');
  startPolling();
  startWipe();
}

// ---------- Crosshair Eraser ----------
// A patch over the game's own crosshair, filled with the background around it.
// The overlay is hidden from screen capture, so the grab shows only the game;
// nothing is read from or written to the game itself.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));

function wipeGeometry(d) {
  const s = store.get(), w = s.wipe;
  const sf = d.scaleFactor || 1;
  const m = engine.monitors[s.ch.display] || engine.monitors[0];
  const pr = process.platform === 'win32' && m && m.rect ? m.rect
    : { x: Math.round(d.bounds.x * sf), y: Math.round(d.bounds.y * sf), width: Math.round(d.bounds.width * sf), height: Math.round(d.bounds.height * sf) };
  const W = Math.round(clamp(w.w, 4, 200) * sf), H = Math.round(clamp(w.h, 4, 200) * sf);
  const relX = Math.round(pr.width / 2 + clamp(w.x, -100, 100) * sf - W / 2);
  const relY = Math.round(pr.height / 2 + clamp(w.y, -100, 100) * sf - H / 2);
  return {
    on: true, shape: w.shape, fill: w.fill, color: w.color, frame: !!w.frame, follow: w.follow !== false,
    W, H, left: relX / sf, top: relY / sf, width: W / sf, height: H / sf,
    sx: pr.x + relX - wipe.BAND, sy: pr.y + relY - wipe.BAND
  };
}

function setWipeExclusion(on) {
  if (wipeExcluded === on || !overlayWin) return;
  wipeExcluded = on;
  if (process.platform !== 'win32') { wipeStatus.exclude = on ? 'n/a' : ''; return; }
  try { wipeStatus.exclude = win32.setExcludeFromCapture(overlayWin.getNativeWindowHandle(), on); }
  catch (e) { wipeStatus.exclude = 'unsupported'; }
  if (!on) wipeStatus.exclude = '';
}

function startWipe() {
  const s = store.get();
  const need = s.wipe.on && s.wipe.fill === 'auto' && process.platform === 'win32';
  if (!need) {
    clearInterval(wipeTimer); wipeTimer = null; wipePeriod = 0;
    if (!s.wipe.on) { win32.freeGrab(); setWipeGrab(''); }
    return;
  }
  const period = Math.round(1000 / clamp(s.wipe.fps, 5, 60));
  if (wipeTimer && wipePeriod === period) return;
  clearInterval(wipeTimer);
  wipePeriod = period;
  wipeTimer = setInterval(wipeTick, period);
}

function wipeTick() {
  const g = wipeGeom;
  if (!g || !overlayWin || overlayWin.isDestroyed()) return;
  if (g.follow && overlayVisible === false) return; // hidden with Lumora's crosshair: no need to grab
  const sw = g.W + 2 * wipe.BAND, sh = g.H + 2 * wipe.BAND;
  let src = null;
  try { src = win32.grabRegion(g.sx, g.sy, sw, sh); } catch (e) { src = null; }
  if (!src) { setWipeGrab('failed'); return; }
  const out = new Uint8Array(g.W * g.H * 4);
  if (!wipe.fillPatch(src, sw, sh, out)) return;
  overlayWin.webContents.send('overlay:wipeFrame', { W: g.W, H: g.H, data: out });
  setWipeGrab('ok');
}

function setWipeGrab(v) {
  if (wipeStatus.grab === v) return;
  wipeStatus.grab = v;
  pushState();
}

// Hide-the-crosshair logic: right mouse, visible cursor (menus) or a custom key.
function startPolling() {
  const s = store.get();
  const need = (s.ch.on || s.wipe.on) && (s.eraser.rmb || s.eraser.menu || s.eraser.key);
  if (!need) {
    clearInterval(pollTimer); pollTimer = null;
    setOverlayVisible(true);
    return;
  }
  if (pollTimer) return;
  pollTimer = setInterval(pollOnce, 25);
}

function pollOnce() {
  const s = store.get();
  let hide = false;
  try {
    if (s.eraser.rmb && win32.isKeyDown(0x02)) hide = true;
    if (s.eraser.menu && win32.isCursorVisible()) hide = true;
    if (s.eraser.key) {
      const down = win32.isKeyDown(win32.vkFor(s.eraser.keyName));
      if (s.eraser.mode === 'hold') { if (down) hide = true; }
      else { if (down && !eraserKeyWasDown) eraserToggled = !eraserToggled; if (eraserToggled) hide = true; }
      eraserKeyWasDown = down;
    }
  } catch (e) { /* keep current visibility */ }
  setOverlayVisible(!hide);
}

function setOverlayVisible(v) {
  if (overlayVisible === v || !overlayWin) return;
  overlayVisible = v;
  overlayWin.webContents.send('overlay:visible', v);
}

// ---------- map over the game ----------
// A plain browser window with a web map (by default the fan map at robrun.info),
// shown above the game on a hotkey. It is the site itself, nothing is copied.

const safeUrl = (u) => { try { const x = new URL(String(u)); return x.protocol === 'https:' ? x.href : ''; } catch (e) { return ''; } };

function mapBounds() {
  const s = store.get();
  const d = displayForMonitor(s.map.display);
  const k = Math.max(40, Math.min(100, Number(s.map.size) || 80)) / 100;
  const w = Math.round(d.workArea.width * k), h = Math.round(d.workArea.height * k);
  return { x: d.workArea.x + Math.round((d.workArea.width - w) / 2), y: d.workArea.y + Math.round((d.workArea.height - h) / 2), width: w, height: h };
}

function createMapWin() {
  mapWin = new BrowserWindow({
    ...mapBounds(), frame: false, show: false, skipTaskbar: true, alwaysOnTop: true, fullscreenable: false,
    backgroundColor: '#0B0F14', title: 'Lumora — карта',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, partition: 'persist:lumora-map' }
  });
  mapWin.setAlwaysOnTop(true, 'screen-saver');
  mapWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mapWin.removeMenu();
  const wc = mapWin.webContents;
  wc.setWindowOpenHandler(({ url }) => { if (safeUrl(url)) shell.openExternal(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e, url) => { if (!safeUrl(url)) e.preventDefault(); });
  wc.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && input.key === 'Escape') { e.preventDefault(); hideMap(); } });
  wc.session.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  mapWin.on('closed', () => { mapWin = null; mapUrlLoaded = ''; });
}

function syncMap() {
  if (!mapWin) return;
  const s = store.get();
  mapWin.setOpacity(Math.max(0.3, Math.min(1, (Number(s.map.opacity) || 100) / 100)));
  mapWin.setBounds(mapBounds());
  const url = safeUrl(s.map.url);
  if (url && url !== mapUrlLoaded) { mapUrlLoaded = url; mapWin.loadURL(url).catch(() => {}); }
}

function showMap() {
  if (!safeUrl(store.get().map.url)) { notify('Укажите адрес карты (https://…) в разделе «Карта»'); return; }
  if (!mapWin) createMapWin();
  syncMap();
  mapWin.show();
  mapWin.setAlwaysOnTop(true, 'screen-saver');
  mapWin.focus();
}

function hideMap() { if (mapWin && mapWin.isVisible()) mapWin.hide(); }
function toggleMap() { if (mapWin && mapWin.isVisible()) hideMap(); else showMap(); }

// ---------- state ----------

function publicState() {
  return {
    settings: store.get(),
    presets: C.PRESETS,
    status: { ...engine.status, binds: bindStatus, platform: process.platform, boost: boost ? boost.status : {}, wipe: { ...wipeStatus } },
    version: app.getVersion()
  };
}

function pushState() {
  if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('state:changed', publicState());
  updateTray();
}

function applyAll() {
  engine.apply(store.get());
}

function applySettings(patch) {
  const before = store.get();
  const prevBinds = JSON.stringify(before.binds);
  const prevStartWin = before.app.startWin;
  store.patch(patch);
  const s = store.get();
  if ('displays' in patch || 'activeDisplay' in patch || 'app' in patch) applyAll();
  if ('ch' in patch || 'reticle' in patch || 'eraser' in patch || 'wipe' in patch) syncOverlay(false);
  if (JSON.stringify(s.binds) !== prevBinds) registerBinds();
  if (s.app.startWin !== prevStartWin) setLoginItem();
  if ('map' in patch) syncMap();
  if ('boost' in patch) boost.syncToggles().then(() => boost.tick());
  else if ('potato' in patch) boost.tick();
  updateTray();
  return publicState();
}

function setLoginItem() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  app.setLoginItemSettings({ openAtLogin: store.get().app.startWin, args: ['--hidden'] });
}

function notify(body) {
  if (!store.get().app.notify || !Notification.isSupported()) return;
  new Notification({ title: 'Lumora', body, silent: true, icon: asset('icon-256.png') }).show();
}

// ---------- hotkeys ----------

function toggleColor() {
  const s = store.get();
  const anyOn = s.displays.some((d) => d.on);
  store.patch({ displays: s.displays.map((d) => ({ ...d, on: !anyOn })) });
  applyAll(); pushState();
  notify(anyOn ? 'Цвет выключен' : 'Цвет включён');
}

function stepPreset(dir) {
  const s = store.get();
  const i = s.activeDisplay;
  const cur = s.displays[i] || {};
  const idx = C.PRESETS.findIndex((p) => p.id === cur.preset);
  const next = C.PRESETS[(idx + dir + C.PRESETS.length) % C.PRESETS.length];
  const displays = s.displays.slice();
  displays[i] = { ...cur, ...next.v, preset: next.id, on: true };
  store.patch({ displays });
  applyAll(); pushState();
  notify('Пресет: ' + next.name);
}

function toggleCrosshair() {
  const s = store.get();
  store.patch({ ch: { on: !s.ch.on } });
  syncOverlay(false); pushState();
}

function toggleWipe() {
  const s = store.get();
  store.patch({ wipe: { on: !s.wipe.on } });
  syncOverlay(false); pushState();
  notify(s.wipe.on ? 'Прицел игры снова виден' : 'Прицел игры стёрт');
}

function toAccelerator(k) {
  return String(k || '').replace(/\bCtrl\b/g, 'CommandOrControl');
}

function registerBinds() {
  globalShortcut.unregisterAll();
  bindStatus = {};
  const s = store.get();
  const actions = { toggle: toggleColor, next: () => stepPreset(1), prev: () => stepPreset(-1), ch: toggleCrosshair, show: showMain, map: toggleMap, wipe: toggleWipe };
  for (const [id, fn] of Object.entries(actions)) {
    const key = s.binds[id];
    if (!key) { bindStatus[id] = 'none'; continue; }
    let ok = false;
    try { ok = globalShortcut.register(toAccelerator(key), fn); } catch (e) { ok = false; }
    bindStatus[id] = ok ? 'ok' : 'busy';
  }
}

// ---------- tray ----------

function updateTray() {
  if (!tray) return;
  const s = store.get();
  const colorOn = s.displays.some((d) => d.on);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Открыть Lumora', click: showMain },
    { type: 'separator' },
    { label: 'Цвет', type: 'checkbox', checked: colorOn, click: toggleColor },
    { label: 'Прицел', type: 'checkbox', checked: s.ch.on, click: toggleCrosshair },
    { label: 'Стирать прицел игры', type: 'checkbox', checked: s.wipe.on, click: toggleWipe },
    { label: 'Карта поверх игры', click: toggleMap },
    { label: 'Следующий пресет', click: () => stepPreset(1) },
    { type: 'separator' },
    { label: 'Выход', click: () => { quitting = true; app.quit(); } }
  ]));
}

function createTray() {
  const img = nativeImage.createFromPath(asset('tray.png'));
  img.addRepresentation({ scaleFactor: 2, buffer: nativeImage.createFromPath(asset('tray@2x.png')).toPNG() });
  tray = new Tray(img);
  tray.setToolTip('Lumora');
  tray.on('click', showMain);
  updateTray();
}

// ---------- IPC ----------

ipcMain.handle('state:get', () => publicState());
ipcMain.handle('settings:set', (_e, patch) => applySettings(patch || {}));
ipcMain.handle('win:minimize', () => mainWin && mainWin.minimize());
ipcMain.handle('win:close', () => mainWin && mainWin.close());
ipcMain.handle('shell:open', (_e, url) => { if (/^https:\/\//.test(String(url))) shell.openExternal(url); });
ipcMain.handle('displays:refresh', () => { engine.refresh(); applyAll(); syncOverlay(true); return publicState(); });
ipcMain.handle('boost:apps', () => boost.apps());
ipcMain.handle('boost:pickExe', async () => {
  const r = await dialog.showOpenDialog(mainWin, { title: 'Выберите .exe игры', properties: ['openFile'], filters: [{ name: 'Программы', extensions: ['exe'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  const p = r.filePaths[0];
  return { path: p, name: path.basename(p, path.extname(p)) };
});
ipcMain.handle('potato:modes', () => boost.modes());
ipcMain.handle('potato:unityScan', () => boost.unityScan());
ipcMain.handle('potato:unitySet', (_e, { key, name, mode }) => boost.unitySet(key, name, mode));

ipcMain.handle('map:toggle', () => { toggleMap(); return !!(mapWin && mapWin.isVisible()); });
ipcMain.handle('map:reload', () => { if (mapWin) { mapUrlLoaded = ''; syncMap(); } });
ipcMain.handle('diag:system', () => diag.systemCheck({ monitors: engine.monitors, engine: engine.status, overlay: store.get().ch.on, games: store.get().boost.games }));

// Live check: Lumora steps aside, waits for the user to return to the game,
// then samples Windows performance counters while they play.
ipcMain.handle('diag:live', async (_e, opts) => {
  if (liveRunning) return { error: 'busy' };
  liveRunning = true;
  const delay = Math.max(0, Math.min(30, Number(opts && opts.delay) || 8));
  const seconds = Math.max(3, Math.min(20, Number(opts && opts.seconds) || 6));
  const progress = (p) => { if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('diag:progress', p); };
  try {
    if (mainWin && mainWin.isVisible()) mainWin.minimize();
    for (let left = delay; left > 0; left--) {
      progress({ phase: 'wait', left });
      await new Promise((r) => setTimeout(r, 1000));
    }
    progress({ phase: 'measure', done: 0, total: seconds });
    const res = await diag.liveCheck({ seconds, onTick: (done, total) => progress({ phase: 'measure', done, total }) });
    progress({ phase: 'done' });
    notify(res && res.verdict ? 'Замер готов: ' + res.verdict.title : 'Замер готов');
    return res;
  } catch (e) {
    return { error: 'failed', detail: String(e && e.message || e) };
  } finally {
    liveRunning = false;
    showMain();
  }
});

ipcMain.handle('screen:analyze', async (_e, { display, goal }) => {
  const d = displayForMonitor(display || 0);
  // Step aside so the frame shows the game, not Lumora itself.
  const wasVisible = mainWin && mainWin.isVisible() && !mainWin.isMinimized();
  if (wasVisible) mainWin.minimize();
  await new Promise((r) => setTimeout(r, 3000));
  let sources;
  try {
    sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 480, height: 270 } });
  } finally {
    if (wasVisible) showMain();
  }
  const src = sources.find((x) => String(x.display_id) === String(d.id)) || sources[0];
  if (!src) return { error: 'no-source' };
  const res = analyzeFrame(src.thumbnail.toBitmap(), goal);
  if (!res) return { error: 'empty' };
  return { ...res, thumb: src.thumbnail.resize({ width: 320 }).toDataURL() };
});

// ---------- lifecycle ----------

app.whenReady().then(() => {
  store = new Store(app.getPath('userData'));
  engine = new ColorEngine();
  applyAll();
  boost = new Boost(store, {
    monitors: () => engine.monitors,
    onDisplayChanged: () => setTimeout(() => { engine.refresh(); applyAll(); syncOverlay(true); }, 900),
    onStatus: () => {
      const j = JSON.stringify(boost.status);
      if (j === lastBoostStatus) return;
      lastBoostStatus = j;
      if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('boost:status', boost.status);
    }
  });
  createMain();
  createOverlay();
  boost.start();
  createTray();
  registerBinds();
  setLoginItem();
  screen.on('display-added', () => { engine.refresh(); applyAll(); syncOverlay(true); pushState(); });
  screen.on('display-removed', () => { engine.refresh(); applyAll(); syncOverlay(true); pushState(); });
  screen.on('display-metrics-changed', () => { syncOverlay(true); syncMap(); });
});

app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => { /* stays in tray */ });
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  clearInterval(pollTimer);
  clearInterval(wipeTimer);
  win32.freeGrab();
  if (boost) boost.stopSync();
  if (store) store.saveNow();
  if (engine) engine.restore();
});
