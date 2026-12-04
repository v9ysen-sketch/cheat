'use strict';
// FPS boost and "potato" mode. Everything here uses ordinary Windows settings:
// power plan, process priority, Game Mode, Game Bar recording, GPU preference,
// a temporary screen resolution and Unity's own quality setting in the registry.
// Game files and game memory are never touched.

const { execFile } = require('child_process');
const path = require('path');
const win32 = require('./native/win32');

const isWin = process.platform === 'win32';
const HIGH_PERF = '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c';
const ULTIMATE = 'e9a42b02-d5df-448d-aa00-03f14749eb61';
const GUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

const REG = {
  gameMode: [
    ['HKCU\\Software\\Microsoft\\GameBar', 'AutoGameModeEnabled', 'REG_DWORD', '1'],
    ['HKCU\\Software\\Microsoft\\GameBar', 'AllowAutoGameMode', 'REG_DWORD', '1']
  ],
  noDvr: [
    ['HKCU\\System\\GameConfigStore', 'GameDVR_Enabled', 'REG_DWORD', '0'],
    ['HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR', 'AppCaptureEnabled', 'REG_DWORD', '0']
  ]
};
const GPU_KEY = 'HKCU\\Software\\Microsoft\\DirectX\\UserGpuPreferences';

function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    if (!isWin) return resolve({ ok: false, out: '' });
    execFile(cmd, args, { windowsHide: true, maxBuffer: 16 * 1024 * 1024, timeout: 90000, ...opts }, (err, stdout) => {
      resolve({ ok: !err, out: String(stdout || '') });
    });
  });
}

async function regRead(key, name) {
  const r = await run('reg', ['query', key, '/v', name]);
  if (!r.ok) return { exists: false };
  const m = new RegExp('^\\s+' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s+(REG_\\w+)\\s*(.*)$', 'mi').exec(r.out);
  if (!m) return { exists: false };
  let data = m[2].trim();
  if (m[1] === 'REG_DWORD') data = String(parseInt(data, 16));
  return { exists: true, type: m[1], data };
}
const regWrite = (key, name, type, data) => run('reg', ['add', key, '/v', name, '/t', type, '/d', data, '/f']).then((r) => r.ok);
const regDelete = (key, name) => run('reg', ['delete', key, '/v', name, '/f']).then((r) => r.ok);

class Boost {
  constructor(store, hooks) {
    this.store = store;
    this.hooks = hooks; // { monitors(), onDisplayChanged(), onStatus() }
    this.active = false;
    this.running = [];
    this.pids = new Set();
    this.resApplied = null; // device with a temporary resolution
    this.status = { power: '', priority: '', res: '', running: [], active: false };
    this.timer = null;
    this.busy = false;
  }

  s() { return this.store.get(); }

  async start() {
    const s = this.s();
    // Recover from a crash: put back a power plan or resolution left switched.
    if (s.boost.prevScheme) { await this.setScheme(s.boost.prevScheme); this.store.patch({ boost: { prevScheme: '' } }); }
    if (s.potato.resDevice) { win32.resetResolution(s.potato.resDevice); this.store.patch({ potato: { resDevice: '' } }); }
    await this.syncToggles();
    this.timer = setInterval(() => this.tick(), 3000);
    this.tick();
  }

  // ---------- persistent Windows toggles ----------

  async backupAndWrite(id, entries) {
    const backup = { ...(this.s().boost.backup || {}) };
    for (const [key, name, type, data] of entries) {
      const k = key + '|' + name;
      if (!(k in backup)) backup[k] = await regRead(key, name);
      await regWrite(key, name, type, data);
    }
    this.store.patch({ boost: { backup } });
  }

  async restoreEntries(entries) {
    const backup = { ...(this.s().boost.backup || {}) };
    for (const [key, name] of entries) {
      const k = key + '|' + name;
      const b = backup[k];
      if (!b) continue;
      if (b.exists) await regWrite(key, name, b.type, b.data); else await regDelete(key, name);
      delete backup[k];
    }
    this.store.data.boost.backup = backup;
    this.store.saveSoon();
  }

  async syncToggles() {
    if (!isWin) return;
    const b = this.s().boost;
    for (const id of ['gameMode', 'noDvr']) {
      if (b[id]) await this.backupAndWrite(id, REG[id]); else await this.restoreEntries(REG[id]);
    }
    // GPU preference: one value per game executable.
    const want = new Set(b.gpuPref ? b.games.map((g) => g.path) : []);
    const done = new Set(b.gpuDone || []);
    for (const p of want) if (!done.has(p)) { await regWrite(GPU_KEY, p, 'REG_SZ', 'GpuPreference=2;'); done.add(p); }
    for (const p of [...done]) if (!want.has(p)) { await regDelete(GPU_KEY, p); done.delete(p); }
    this.store.patch({ boost: { gpuDone: [...done] } });
  }

  // ---------- power plan ----------

  async activeScheme() {
    const r = await run('powercfg', ['/getactivescheme']);
    const m = GUID_RE.exec(r.out);
    return m ? m[0].toLowerCase() : '';
  }
  async setScheme(guid) { return (await run('powercfg', ['/setactive', guid])).ok; }
  async boostScheme() {
    const r = await run('powercfg', ['/list']);
    const list = r.out.toLowerCase();
    if (list.includes(ULTIMATE)) return ULTIMATE;
    if (list.includes(HIGH_PERF)) return HIGH_PERF;
    return '';
  }

  // ---------- game detection ----------

  findRunning() {
    const games = this.s().boost.games;
    if (!games.length || !isWin) return [];
    const names = new Map(games.map((g) => [path.basename(g.path).toLowerCase(), g]));
    const seen = new Map();
    for (const w of win32.listWindows()) {
      const g = names.get(path.basename(w.path).toLowerCase());
      if (g) { if (!seen.has(g.path)) seen.set(g.path, { name: g.name, pids: new Set() }); seen.get(g.path).pids.add(w.pid); }
    }
    return [...seen.values()];
  }

  async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      const s = this.s();
      let running = [];
      try { running = this.findRunning(); } catch (e) { running = []; }
      this.running = running;
      const gameOn = running.length > 0;

      if (gameOn && !this.active) await this.activate();
      if (!gameOn && this.active) await this.deactivate();

      // Priority for game processes that appeared since activation.
      if (this.active && s.boost.autoPriority) {
        let ok = true;
        for (const g of running) for (const pid of g.pids) {
          if (this.pids.has(pid)) continue;
          if (win32.setPriority(pid, s.boost.priority)) this.pids.add(pid); else ok = false;
        }
        this.status.priority = ok ? 'ok' : 'refused';
      }

      // Potato resolution: on by hand, or while a game runs.
      const wantRes = s.potato.resOn || (s.potato.autoRes && gameOn);
      this.syncResolution(wantRes);

      this.status.running = running.map((g) => g.name);
      this.status.active = this.active;
      this.hooks.onStatus();
    } finally { this.busy = false; }
  }

  async activate() {
    const s = this.s();
    this.active = true;
    this.pids.clear();
    if (s.boost.autoPower) {
      const target = await this.boostScheme();
      const prev = await this.activeScheme();
      if (!target) this.status.power = 'unavailable';
      else if (prev === target) this.status.power = 'ok';
      else if (await this.setScheme(target)) { this.store.patch({ boost: { prevScheme: prev } }); this.status.power = 'ok'; }
      else this.status.power = 'failed';
    }
  }

  async deactivate() {
    this.active = false;
    for (const pid of this.pids) win32.setPriority(pid, 'normal');
    this.pids.clear();
    const prev = this.s().boost.prevScheme;
    if (prev) { await this.setScheme(prev); this.store.patch({ boost: { prevScheme: '' } }); }
    this.status.power = '';
    this.status.priority = '';
  }

  // ---------- resolution ----------

  potatoDevice() {
    const mons = this.hooks.monitors();
    const m = mons[this.s().potato.display] || mons[0];
    return m ? m.device : '';
  }

  syncResolution(want) {
    if (!isWin) return;
    const p = this.s().potato;
    const device = this.potatoDevice();
    if (!device) return;
    if (want) {
      const cur = win32.currentMode(device);
      if (cur && cur.width === p.width && cur.height === p.height) { this.status.res = 'ok'; return; }
      if (this.resApplied && this.resApplied !== device) this.resetRes();
      const code = win32.setResolution(device, p.width, p.height, cur ? cur.hz : 0);
      const code2 = code === 0 ? 0 : win32.setResolution(device, p.width, p.height, 0);
      if (code2 === 0) {
        this.resApplied = device;
        this.store.patch({ potato: { resDevice: device } });
        this.status.res = 'ok';
        this.hooks.onDisplayChanged();
      } else this.status.res = 'failed';
    } else if (this.resApplied) {
      this.resetRes();
    } else this.status.res = '';
  }

  resetRes() {
    if (!this.resApplied) return;
    win32.resetResolution(this.resApplied);
    this.resApplied = null;
    this.store.patch({ potato: { resDevice: '' } });
    this.status.res = '';
    this.hooks.onDisplayChanged();
  }

  modes() {
    const device = this.potatoDevice();
    if (!device) return { current: null, list: [] };
    const native = win32.currentMode(device);
    const seen = new Map();
    for (const m of win32.listModes(device)) {
      if (m.bits && m.bits < 32) continue;
      const k = m.width + 'x' + m.height;
      if (!seen.has(k)) seen.set(k, { width: m.width, height: m.height });
    }
    const list = [...seen.values()].filter((m) => m.width >= 640 && m.height >= 480).sort((a, b) => b.width * b.height - a.width * a.height);
    return { current: native, list };
  }

  // ---------- running apps for the picker ----------

  apps() {
    if (!isWin) return [];
    const self = process.execPath.toLowerCase();
    const skip = /\\(explorer|applicationframehost|systemsettings|textinputhost|shellexperiencehost|searchhost|startmenuexperiencehost|lockapp)\.exe$/i;
    const seen = new Map();
    for (const w of win32.listWindows()) {
      const p = w.path;
      if (p.toLowerCase() === self || skip.test(p)) continue;
      if (!seen.has(p)) seen.set(p, { path: p, name: w.title.slice(0, 60) || path.basename(p) });
    }
    return [...seen.values()];
  }

  // ---------- Unity quality ----------

  async unityScan() {
    const r = await run('reg', ['query', 'HKCU\\Software', '/s', '/f', 'UnityGraphicsQuality']);
    const out = [];
    let key = '';
    for (const line of r.out.split(/\r?\n/)) {
      if (/^HKEY_/i.test(line)) { key = line.trim().replace(/^HKEY_CURRENT_USER/i, 'HKCU'); continue; }
      const m = /^\s+(UnityGraphicsQuality_h\d+)\s+REG_DWORD\s+0x([0-9a-f]+)/i.exec(line);
      if (m && key) {
        const parts = key.split('\\');
        out.push({ key, name: m[1], value: parseInt(m[2], 16), label: parts.slice(-2).join(' / '), backup: this.s().potato.unityBackup[key] ?? null });
      }
    }
    return { ok: r.ok || out.length > 0, games: out };
  }

  async unitySet(key, name, mode) {
    const backups = { ...this.s().potato.unityBackup };
    if (mode === 'potato') {
      if (!(key in backups)) {
        const cur = await regRead(key, name);
        backups[key] = cur.exists ? Number(cur.data) : null;
      }
      const ok = await regWrite(key, name, 'REG_DWORD', '0');
      this.store.patch({ potato: { unityBackup: backups } });
      return ok;
    }
    if (key in backups) {
      const v = backups[key];
      const ok = v === null ? await regDelete(key, name) : await regWrite(key, name, 'REG_DWORD', String(v));
      delete backups[key];
      this.store.data.potato.unityBackup = backups;
      this.store.saveSoon();
      return ok;
    }
    return false;
  }

  async stop() {
    clearInterval(this.timer);
    if (this.active) await this.deactivate();
    this.resetRes();
  }

  /** Synchronous part of shutdown, for will-quit where async work may not finish. */
  stopSync() {
    clearInterval(this.timer);
    for (const pid of this.pids) win32.setPriority(pid, 'normal');
    this.resetRes();
    const prev = this.s().boost.prevScheme;
    if (prev && isWin) {
      try { require('child_process').execFileSync('powercfg', ['/setactive', prev], { windowsHide: true, timeout: 5000 }); this.store.data.boost.prevScheme = ''; } catch (e) { /* retried on next start */ }
    }
  }
}

module.exports = { Boost, run, regRead };
