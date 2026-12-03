'use strict';
// AMD driver colour controls (saturation and hue) through atiadlxx.dll (ADL).
// ADL numbers displays per adapter; Lumora applies AMD settings to every
// active AMD display it finds, since mapping them to Windows monitor names
// needs adapter structures that differ between driver versions.

const koffi = require('koffi');

const ADL_OK = 0;
const COLOR = { SATURATION: 1 << 2, HUE: 1 << 3 };

let adl = null;
let ctx = null;
let reason = '';
const keep = [];

function init() {
  if (adl !== null) return adl;
  adl = false;
  if (process.platform !== 'win32') { reason = 'not-windows'; return adl; }
  let lib;
  try { lib = koffi.load(process.arch === 'ia32' ? 'atiadlxy.dll' : 'atiadlxx.dll'); } catch (e) { reason = 'no-driver'; return adl; }
  try {
    const Malloc = koffi.proto('void * __stdcall ADLMalloc(int size)');
    const f = {
      Create: lib.func('int ADL2_Main_Control_Create(ADLMalloc *cb, int enumConnected, _Out_ void **ctx)'),
      Destroy: lib.func('int ADL2_Main_Control_Destroy(void *ctx)'),
      Count: lib.func('int ADL2_Adapter_NumberOfAdapters_Get(void *ctx, _Out_ int *n)'),
      Active: lib.func('int ADL2_Adapter_Active_Get(void *ctx, int adapter, _Out_ int *status)'),
      ColorGet: lib.func('int ADL2_Display_Color_Get(void *ctx, int adapter, int display, int type, _Out_ int *cur, _Out_ int *def, _Out_ int *min, _Out_ int *max, _Out_ int *step)'),
      ColorSet: lib.func('int ADL2_Display_Color_Set(void *ctx, int adapter, int display, int type, int value)')
    };
    const cb = koffi.register((size) => { const p = koffi.alloc('uint8_t', Math.max(1, size)); keep.push(p); return p; }, koffi.pointer(Malloc));
    keep.push(cb);
    const out = [null];
    if (f.Create(cb, 1, out) !== ADL_OK || !out[0]) { reason = 'init-failed'; return adl; }
    ctx = out[0];
    adl = f;
  } catch (e) { reason = 'bind-failed'; adl = false; }
  return adl;
}

let targets = null;
/** Active (adapter, display) pairs that answer colour queries. */
function displays() {
  if (targets) return targets;
  targets = [];
  const f = init();
  if (!f) return targets;
  const n = [0];
  if (f.Count(ctx, n) !== ADL_OK) return targets;
  for (let a = 0; a < n[0]; a++) {
    const st = [0];
    if (f.Active(ctx, a, st) !== ADL_OK || !st[0]) continue;
    for (let d = 0; d < 8; d++) {
      const r = range(a, d, COLOR.SATURATION);
      if (r) targets.push({ adapter: a, display: d });
    }
  }
  return targets;
}

function range(adapter, display, type) {
  const f = init();
  if (!f) return null;
  const cur = [0], def = [0], min = [0], max = [0], step = [0];
  if (f.ColorGet(ctx, adapter, display, type, cur, def, min, max, step) !== ADL_OK) return null;
  if (max[0] <= min[0]) return null;
  return { cur: cur[0], def: def[0], min: min[0], max: max[0] };
}

/** mapper(range) -> value. Returns true when at least one display took it. */
function setAll(type, mapper) {
  const f = init();
  if (!f) return false;
  let ok = false;
  for (const t of displays()) {
    const r = range(t.adapter, t.display, type);
    if (!r) continue;
    const v = Math.round(Math.max(r.min, Math.min(r.max, mapper(r))));
    if (f.ColorSet(ctx, t.adapter, t.display, type, v) === ADL_OK) ok = true;
  }
  return ok;
}

function available() { return displays().length > 0; }

function close() {
  if (adl && ctx) { try { adl.Destroy(ctx); } catch (e) { /* ignore */ } }
}

module.exports = { init, available, setAll, COLOR, close, reason: () => reason };
