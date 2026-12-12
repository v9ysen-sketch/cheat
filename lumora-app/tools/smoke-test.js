'use strict';
// Runs on a Windows machine (CI or yours) with plain Node: checks that every
// Win32 / driver binding loads and answers without throwing.
const win32 = require('../src/native/win32');
const nvapi = require('../src/native/nvapi');
const adl = require('../src/native/adl');
const C = require('../src/color');
const { ColorEngine } = require('../src/engine');
const { defaults, Store } = require('../src/store');
const { Boost } = require('../src/boost');
const os = require('os');
const path = require('path');

let failed = 0;
function step(name, fn) {
  try { const r = fn(); console.log('ok   ', name, r === undefined ? '' : JSON.stringify(r)); }
  catch (e) { failed++; console.log('FAIL ', name, e && e.stack); }
}

if (process.platform !== 'win32') { console.log('Smoke test is for Windows; skipping.'); process.exit(0); }

step('load user32/gdi32', () => !!win32.load());
let mons = [];
step('list monitors', () => (mons = win32.listMonitors()));
if (mons[0]) {
  let ramp = null;
  step('read gamma ramp', () => { ramp = win32.getGammaRamp(mons[0].device); return ramp ? [ramp[0], ramp[128], ramp[255]] : null; });
  step('write gamma ramp (same values)', () => win32.setGammaRamp(mons[0].device, ramp || C.identityRamp()));
}
step('key state (right mouse)', () => win32.isKeyDown(0x02));
step('cursor visible', () => win32.isCursorVisible());
step('grab screen region 40x40 (Crosshair Eraser)', () => {
  const buf = win32.grabRegion(0, 0, 40, 40);
  win32.freeGrab();
  return buf ? { bytes: buf.length, first: Array.from(buf.slice(0, 4)) } : null;
});
step('vk codes', () => [win32.vkFor('Mouse5'), win32.vkFor('F8'), win32.vkFor('Q')]);
step('magnification filter set + reset', () => {
  const mag = require('../src/native/mag');
  const v = { ...C.NEUTRAL, sat: 190, vib: 170 };
  const ok = mag.setMatrix(C.satHueMatrix5(v));
  mag.reset();
  return { ok, reason: mag.reason() };
});
step('nvapi init', () => ({ ok: !!nvapi.init(), reason: nvapi.reason() }));
if (mons[0]) step('nvapi dvc info', () => nvapi.dvcInfo(mons[0].device));
step('adl init', () => ({ ok: !!adl.init(), reason: adl.reason() }));
step('adl displays', () => adl.available());
step('engine apply + restore', () => {
  const e = new ColorEngine();
  const s = defaults();
  s.displays[0] = { on: true, preset: '', ...C.PRESETS[1].v };
  const st = e.apply(s);
  e.restore();
  return st;
});

step('gpu: load pdh/dxgi', () => ({ ok: !!require('../src/native/gpu').load(), reason: require('../src/native/gpu').reason() }));
step('gpu: dxgi adapters', () => require('../src/native/gpu').adapters());
step('gpu: monitor -> adapter', () => require('../src/native/gpu').displayAdapters());

step('list windows', () => win32.listWindows().slice(0, 5).map((w) => [w.pid, w.title.slice(0, 30), path.basename(w.path)]));
step('own priority above -> normal', () => [win32.setPriority(process.pid, 'above'), win32.setPriority(process.pid, 'normal')]);
if (mons[0]) {
  step('current display mode', () => win32.currentMode(mons[0].device));
  step('display modes', () => win32.listModes(mons[0].device).length);
}

(async () => {
  const store = new Store(path.join(os.tmpdir(), 'lumora-smoke'));
  const b = new Boost(store, { monitors: () => mons, onDisplayChanged: () => {}, onStatus: () => {} });
  async function astep(name, fn) {
    try { const r = await fn(); console.log('ok   ', name, JSON.stringify(r)); } catch (e) { failed++; console.log('FAIL ', name, e && e.stack); }
  }
  await astep('power plan read', async () => ({ active: await b.activeScheme(), boost: await b.boostScheme() }));
  await astep('boost modes', async () => b.modes().list.slice(0, 3));
  await astep('apps', async () => b.apps().slice(0, 3).map((a) => a.name));
  await astep('unity scan', async () => (await b.unityScan()).games.length);
  await astep('game mode on/off', async () => {
    store.patch({ boost: { gameMode: true } }); await b.syncToggles();
    store.patch({ boost: { gameMode: false } }); await b.syncToggles();
    return store.get().boost.backup;
  });
  await astep('detect + activate with own exe as game', async () => {
    store.patch({ boost: { games: [{ name: 'node', path: process.execPath }], autoPower: false } });
    return b.findRunning().length;
  });
  const diag = require('../src/diag');
  await astep('diag: system info (powershell)', async () => { const i = await diag.systemInfo(); return i && { gpu: i.gpu.map((g) => g.Name), mem: i.mem.length, cpu: i.cpu[0] && i.cpu[0].Name, battery: i.battery }; });
  await astep('diag: system check', async () => (await diag.systemCheck({ monitors: mons })).checks.map((c) => c.level + ' ' + c.title));
  await astep('diag: pdh counters 2 s', async () => {
    const gpu = require('../src/native/gpu');
    const c = new gpu.Counters(['\\GPU Engine(*)\\Utilization Percentage', '\\Processor(*)\\% Processor Time']);
    if (!c.ok) return { ok: false, error: c.error };
    c.sample(); await new Promise((r) => setTimeout(r, 1000));
    const r = c.sample(); c.close();
    const eng = r['\\GPU Engine(*)\\Utilization Percentage'] || [];
    return { ok: true, engines: eng.length, parsed: eng.filter((e) => gpu.parseEngine(e.name)).length, cpu: (r['\\Processor(*)\\% Processor Time'] || []).length };
  });
  await astep('diag: background load 2 s', async () => { const r = await diag.backgroundLoad({ seconds: 2 }); return r && { gpu: r.gpuTotal, cpu: r.cpuTotal, top: r.list.slice(0, 4).map((p) => [p.name, p.gpu, p.cpu, p.flag]) }; });
  await astep('diag: live check 2 s', async () => { const r = await diag.liveCheck({ seconds: 2 }); return { error: r.error, verdict: r.verdict && r.verdict.title, adapters: r.adapters }; });
  finish();
})();

function finish() {
console.log(failed ? `\n${failed} step(s) failed` : '\nAll bindings answered.');
process.exit(failed ? 1 : 0);
}
