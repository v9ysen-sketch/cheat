'use strict';
// NVIDIA driver colour controls (Digital Vibrance and hue) through nvapi64.dll.
// These are the same per-display settings the NVIDIA Control Panel exposes.

const koffi = require('koffi');

const ID = {
  Initialize: 0x0150E828,
  GetAssociatedNvidiaDisplayHandle: 0x35C29134,
  GetDVCInfo: 0x4085DE45,
  SetDVCLevel: 0x172409B4,
  GetDVCInfoEx: 0x0E45002D,
  SetDVCLevelEx: 0x4A82C2B1,
  GetHUEInfo: 0x95B64341,
  SetHUEAngle: 0xF5A0F22C
};

let nv = null;      // bound functions, or false when unavailable
let reason = '';

function ver(size, v) { return (size | (v << 16)) >>> 0; }

function init() {
  if (nv !== null) return nv;
  nv = false;
  if (process.platform !== 'win32') { reason = 'not-windows'; return nv; }
  let lib;
  try { lib = koffi.load(process.arch === 'ia32' ? 'nvapi.dll' : 'nvapi64.dll'); } catch (e) { reason = 'no-driver'; return nv; }

  koffi.struct('NV_DVC_INFO', { version: 'uint32', currentLevel: 'int32', minLevel: 'int32', maxLevel: 'int32' });
  koffi.struct('NV_DVC_INFO_EX', { version: 'uint32', currentLevel: 'int32', minLevel: 'int32', maxLevel: 'int32', defaultLevel: 'int32' });
  koffi.struct('NV_HUE_INFO', { version: 'uint32', currentHueAngle: 'int32', defaultHueAngle: 'int32' });

  const P = {
    Initialize: koffi.proto('int NvInitialize(void)'),
    GetAssociatedNvidiaDisplayHandle: koffi.proto('int NvGetAssoc(const char *name, _Out_ void **handle)'),
    GetDVCInfo: koffi.proto('int NvGetDVCInfo(void *h, uint32_t outputId, _Inout_ NV_DVC_INFO *info)'),
    SetDVCLevel: koffi.proto('int NvSetDVCLevel(void *h, uint32_t outputId, int32_t level)'),
    GetDVCInfoEx: koffi.proto('int NvGetDVCInfoEx(void *h, uint32_t outputId, _Inout_ NV_DVC_INFO_EX *info)'),
    SetDVCLevelEx: koffi.proto('int NvSetDVCLevelEx(void *h, uint32_t outputId, NV_DVC_INFO_EX *info)'),
    GetHUEInfo: koffi.proto('int NvGetHUEInfo(void *h, uint32_t outputId, _Inout_ NV_HUE_INFO *info)'),
    SetHUEAngle: koffi.proto('int NvSetHUEAngle(void *h, uint32_t outputId, int32_t angle)')
  };

  let query;
  try { query = lib.func('void * nvapi_QueryInterface(uint32_t id)'); } catch (e) { reason = 'no-entry'; return nv; }
  const f = {};
  for (const k of Object.keys(ID)) {
    const ptr = query(ID[k]);
    f[k] = ptr ? koffi.decode(ptr, P[k]) : null;
  }
  if (!f.Initialize || f.Initialize() !== 0) { reason = 'init-failed'; return nv; }
  nv = f;
  return nv;
}

const handles = new Map();
function handleFor(device) {
  if (handles.has(device)) return handles.get(device);
  const f = init();
  let h = null;
  if (f && f.GetAssociatedNvidiaDisplayHandle) {
    const out = [null];
    if (f.GetAssociatedNvidiaDisplayHandle(device, out) === 0) h = out[0];
  }
  handles.set(device, h);
  return h;
}

/** Info for one display, or null when it is not driven by an NVIDIA GPU. */
function dvcInfo(device) {
  const f = init(); const h = handleFor(device);
  if (!f || !h) return null;
  if (f.GetDVCInfoEx) {
    const info = { version: ver(20, 1), currentLevel: 0, minLevel: 0, maxLevel: 0, defaultLevel: 0 };
    if (f.GetDVCInfoEx(h, 0, info) === 0) return { ex: true, cur: info.currentLevel, min: info.minLevel, max: info.maxLevel, def: info.defaultLevel };
  }
  if (f.GetDVCInfo) {
    const info = { version: ver(16, 1), currentLevel: 0, minLevel: 0, maxLevel: 0 };
    if (f.GetDVCInfo(h, 0, info) === 0) return { ex: false, cur: info.currentLevel, min: info.minLevel, max: info.maxLevel, def: info.minLevel };
  }
  return null;
}

function setDvc(device, level) {
  const f = init(); const h = handleFor(device); const info = dvcInfo(device);
  if (!f || !h || !info) return false;
  const lv = Math.round(Math.max(info.min, Math.min(info.max, level)));
  if (info.ex && f.SetDVCLevelEx) {
    return f.SetDVCLevelEx(h, 0, { version: ver(20, 1), currentLevel: lv, minLevel: info.min, maxLevel: info.max, defaultLevel: info.def }) === 0;
  }
  return f.SetDVCLevel ? f.SetDVCLevel(h, 0, lv) === 0 : false;
}

function hueInfo(device) {
  const f = init(); const h = handleFor(device);
  if (!f || !h || !f.GetHUEInfo) return null;
  const info = { version: ver(12, 1), currentHueAngle: 0, defaultHueAngle: 0 };
  return f.GetHUEInfo(h, 0, info) === 0 ? { cur: info.currentHueAngle, def: info.defaultHueAngle } : null;
}

function setHue(device, angle) {
  const f = init(); const h = handleFor(device);
  if (!f || !h || !f.SetHUEAngle) return false;
  return f.SetHUEAngle(h, 0, ((Math.round(angle) % 360) + 360) % 360) === 0;
}

module.exports = { init, dvcInfo, setDvc, hueInfo, setHue, reason: () => reason };
