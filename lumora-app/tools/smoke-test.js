'use strict';
// Runs on a Windows machine (CI or yours) with plain Node: checks that every
// Win32 / driver binding loads and answers without throwing.
const win32 = require('../src/native/win32');
const nvapi = require('../src/native/nvapi');
const adl = require('../src/native/adl');
const C = require('../src/color');
const { ColorEngine } = require('../src/engine');
const { defaults } = require('../src/store');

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
step('vk codes', () => [win32.vkFor('Mouse5'), win32.vkFor('F8'), win32.vkFor('Q')]);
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

console.log(failed ? `\n${failed} step(s) failed` : '\nAll bindings answered.');
process.exit(failed ? 1 : 0);
