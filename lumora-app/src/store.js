'use strict';
// Settings persisted as JSON in the user's app-data folder.

const fs = require('fs');
const path = require('path');
const { NEUTRAL } = require('./color');

function defaults() {
  return {
    version: 1,
    activeDisplay: 0,
    displays: [0, 1, 2, 3].map(() => ({ on: true, preset: 'stock', ...NEUTRAL })),
    game: 'robrun',
    tab: 'color',
    ch: { on: false, type: 'cross', color: '#2DE2B6', len: 6, thick: 2, gap: 3, op: 100, outline: true, dot: false, display: 0 },
    reticle: 'none',
    eraser: { rmb: true, menu: false, key: false, mode: 'hold', keyName: 'Mouse5' },
    // Crosshair Eraser: a patch over the game's own crosshair (sizes in screen px at 100% scale).
    wipe: { on: false, w: 28, h: 28, x: 0, y: 0, shape: 'square', fill: 'auto', color: '#7F8C8D', fps: 30, frame: false, follow: true },
    binds: { toggle: 'F8', next: 'F9', prev: 'F10', ch: 'F7', show: 'Ctrl+Shift+L', map: 'F6', wipe: '' },
    ui: { theme: 'mint', animOn: true, speed: 'normal', bg: '#07090D' },
    app: { startWin: false, tray: true, notify: true, lang: 'ru', satMode: 'auto' },
    profile: { nick: '' },
    boost: { games: [], autoPower: true, autoPriority: true, priority: 'high', gameMode: false, noDvr: false, gpuPref: false, backup: {}, gpuDone: [], prevScheme: '' },
    map: { url: 'https://robrun.info/map/', opacity: 96, size: 80, display: 0 },
    potato: { display: 0, width: 1280, height: 720, resOn: false, autoRes: false, resDevice: '', unityBackup: {} }
  };
}

function mergeDeep(base, extra) {
  if (Array.isArray(base)) {
    if (!Array.isArray(extra)) return base;
    return extra.map((item, i) => (i < base.length ? mergeDeep(base[i], item) : item));
  }
  if (base && typeof base === 'object') {
    const out = { ...base };
    if (extra && typeof extra === 'object') {
      for (const k of Object.keys(extra)) out[k] = k in base ? mergeDeep(base[k], extra[k]) : extra[k];
    }
    return out;
  }
  return extra === undefined || typeof extra !== typeof base ? base : extra;
}

class Store {
  constructor(dir) {
    this.file = path.join(dir, 'settings.json');
    this.data = defaults();
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      this.data = mergeDeep(defaults(), raw);
    } catch (e) { /* first run or unreadable file: keep defaults */ }
    this.timer = null;
  }

  get() { return this.data; }

  /** Top-level patch: objects merge one level deep, arrays and values replace. */
  patch(p) {
    for (const k of Object.keys(p || {})) {
      if (!(k in this.data)) continue;
      const cur = this.data[k];
      const val = p[k];
      if (Array.isArray(cur)) this.data[k] = Array.isArray(val) ? mergeDeep(cur, val) : cur;
      else if (cur && typeof cur === 'object') this.data[k] = mergeDeep(cur, val);
      else if (typeof val === typeof cur) this.data[k] = val;
    }
    this.saveSoon();
    return this.data;
  }

  saveSoon() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.saveNow(), 400);
  }

  saveNow() {
    clearTimeout(this.timer);
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2));
    } catch (e) { /* disk full or read-only: settings stay in memory */ }
  }
}

module.exports = { Store, defaults, mergeDeep };
