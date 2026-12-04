'use strict';
// Read-only system information for the Diagnostics page:
//  - graphics adapters (DXGI): name, video memory, LUID;
//  - which adapter drives each monitor (EnumDisplayDevicesW);
//  - Windows performance counters (PDH): GPU engine load per process, CPU load.
// Nothing here changes any setting or touches a game's process.

const koffi = require('koffi');

const isWin = process.platform === 'win32';
let api = null;
let loadError = '';

const PDH_MORE_DATA = 0x800007D2;
const PDH_FMT_DOUBLE = 0x00000200;
const PDH_FMT_NOCAP100 = 0x00008000;

function load() {
  if (api || !isWin) return api;
  try {
    const user32 = koffi.load('user32.dll');
    const pdh = koffi.load('pdh.dll');

    koffi.struct('LUMORA_GUID', { d1: 'uint32', d2: 'uint16', d3: 'uint16', d4: koffi.array('uint8', 8) });
    koffi.struct('DXGI_ADAPTER_DESC1', {
      Description: koffi.array('char16_t', 128, 'String'),
      VendorId: 'uint32', DeviceId: 'uint32', SubSysId: 'uint32', Revision: 'uint32',
      DedicatedVideoMemory: 'size_t', DedicatedSystemMemory: 'size_t', SharedSystemMemory: 'size_t',
      LuidLow: 'uint32', LuidHigh: 'int32',
      Flags: 'uint32'
    });
    koffi.struct('DISPLAY_DEVICEW', {
      cb: 'uint32',
      DeviceName: koffi.array('char16_t', 32, 'String'),
      DeviceString: koffi.array('char16_t', 128, 'String'),
      StateFlags: 'uint32',
      DeviceID: koffi.array('char16_t', 128, 'String'),
      DeviceKey: koffi.array('char16_t', 128, 'String')
    });
    koffi.struct('LUMORA_PDH_VALUE', { CStatus: 'uint32', doubleValue: 'double' });
    koffi.struct('LUMORA_PDH_ITEM', { szName: 'const char16_t *', FmtValue: 'LUMORA_PDH_VALUE' });

    api = {
      DISPLAY_DEVICE_SIZE: koffi.sizeof('DISPLAY_DEVICEW'),
      PDH_ITEM_SIZE: koffi.sizeof('LUMORA_PDH_ITEM'),
      EnumDisplayDevicesW: user32.func('bool __stdcall EnumDisplayDevicesW(const char16_t *device, uint32_t idx, _Inout_ DISPLAY_DEVICEW *dd, uint32_t flags)'),
      PdhOpenQueryW: pdh.func('uint32_t __stdcall PdhOpenQueryW(const char16_t *src, uintptr_t user, _Out_ void **query)'),
      PdhAddEnglishCounterW: pdh.func('uint32_t __stdcall PdhAddEnglishCounterW(void *query, const char16_t *path, uintptr_t user, _Out_ void **counter)'),
      PdhCollectQueryData: pdh.func('uint32_t __stdcall PdhCollectQueryData(void *query)'),
      PdhGetFormattedCounterArrayW: pdh.func('uint32_t __stdcall PdhGetFormattedCounterArrayW(void *counter, uint32_t fmt, _Inout_ uint32_t *size, _Out_ uint32_t *count, void *items)'),
      PdhCloseQuery: pdh.func('uint32_t __stdcall PdhCloseQuery(void *query)'),
      GetForegroundWindow: user32.func('void * __stdcall GetForegroundWindow()'),
      GetWindowThreadProcessId: user32.func('uint32_t __stdcall GetWindowThreadProcessId(void *hwnd, _Out_ uint32_t *pid)')
    };
    try {
      const dxgi = koffi.load('dxgi.dll');
      api.CreateDXGIFactory1 = dxgi.func('int __stdcall CreateDXGIFactory1(LUMORA_GUID *riid, _Out_ void **factory)');
      api.P = {
        Release: koffi.proto('uint32_t __stdcall LumoraRelease(void *self)'),
        EnumAdapters1: koffi.proto('int __stdcall LumoraEnumAdapters1(void *self, uint32_t idx, _Out_ void **adapter)'),
        GetDesc1: koffi.proto('int __stdcall LumoraGetDesc1(void *self, _Out_ DXGI_ADAPTER_DESC1 *desc)')
      };
    } catch (e) { api.CreateDXGIFactory1 = null; }
  } catch (e) {
    loadError = String(e && e.message || e);
    api = null;
  }
  return api;
}

// ---------- COM helpers ----------

function method(obj, index, proto) {
  const vtbl = koffi.decode(obj, 'void *');
  const fn = koffi.decode(vtbl, index * koffi.sizeof('void *'), 'void *');
  return koffi.decode(fn, proto);
}

function release(obj) {
  try { if (obj) method(obj, 2, api.P.Release)(obj); } catch (e) { /* already gone */ }
}

const luidKey = (high, low) => ('0x' + (high >>> 0).toString(16).padStart(8, '0') + '_0x' + (low >>> 0).toString(16).padStart(8, '0')).toLowerCase();

const VENDORS = { 0x10de: 'nvidia', 0x1002: 'amd', 0x1022: 'amd', 0x8086: 'intel', 0x1414: 'microsoft' };

// Built-in graphics: little dedicated memory, or a name without a model number
// (AMD "Radeon(TM) Graphics" in Ryzen CPUs, Intel UHD / Iris).
function isIntegrated(name, vramMB) {
  if (vramMB < 2048) return true;
  return /^AMD Radeon(\(TM\))? Graphics$|Radeon(\(TM\))? \d{3,4}M\b|Intel.*(UHD|Iris|HD Graphics)/i.test(name.trim());
}

/** Graphics adapters: [{ name, vendor, vramMB, sharedMB, luid, software, integrated }]. */
function adapters() {
  const a = load();
  if (!a || !a.CreateDXGIFactory1) return [];
  const iid = { d1: 0x770aae78, d2: 0xf26f, d3: 0x4dba, d4: [0xa8, 0x29, 0x25, 0x3c, 0x83, 0xd1, 0xb3, 0x87] };
  const out = [null];
  if (a.CreateDXGIFactory1(iid, out) !== 0 || !out[0]) return [];
  const factory = out[0];
  const list = [];
  try {
    const enumAdapters = method(factory, 12, a.P.EnumAdapters1);
    for (let i = 0; i < 16; i++) {
      const pa = [null];
      if (enumAdapters(factory, i, pa) !== 0 || !pa[0]) break;
      const adapter = pa[0];
      try {
        const desc = {};
        if (method(adapter, 10, a.P.GetDesc1)(adapter, desc) === 0) {
          const vram = Number(desc.DedicatedVideoMemory) / 1048576;
          const vendor = VENDORS[desc.VendorId] || 'other';
          const software = (desc.Flags & 2) !== 0 || vendor === 'microsoft';
          list.push({
            name: String(desc.Description || '').trim(),
            vendor,
            vendorId: desc.VendorId,
            deviceId: desc.DeviceId,
            vramMB: Math.round(vram),
            sharedMB: Math.round(Number(desc.SharedSystemMemory) / 1048576),
            luid: luidKey(desc.LuidHigh, desc.LuidLow),
            software,
            integrated: !software && isIntegrated(String(desc.Description || ''), vram)
          });
        }
      } finally { release(adapter); }
    }
  } finally { release(factory); }
  return list;
}

/** Monitors and the adapter that drives each: [{ device, adapter, primary }]. */
function displayAdapters() {
  const a = load();
  if (!a) return [];
  const list = [];
  for (let i = 0; i < 32; i++) {
    const dd = { cb: a.DISPLAY_DEVICE_SIZE };
    if (!a.EnumDisplayDevicesW(null, i, dd, 0)) break;
    if (!(dd.StateFlags & 0x1)) continue; // not attached to the desktop
    list.push({ device: dd.DeviceName, adapter: String(dd.DeviceString || '').trim(), primary: (dd.StateFlags & 0x4) !== 0 });
  }
  return list;
}

/** Process id of the window the user is looking at (the game, while playing). */
function foregroundPid() {
  const a = load();
  if (!a) return 0;
  const h = a.GetForegroundWindow();
  if (!h) return 0;
  const pid = [0];
  a.GetWindowThreadProcessId(h, pid);
  return pid[0] || 0;
}

// ---------- performance counters ----------

/**
 * Opens a PDH query with the given English counter paths (wildcards allowed).
 * sample() returns { [path]: [{ name, value }] } for the interval since the
 * previous sample(); the first call only primes the counters.
 */
class Counters {
  constructor(paths) {
    const a = load();
    this.ok = false;
    this.counters = {};
    if (!a) { this.error = loadError || 'not-windows'; return; }
    const q = [null];
    const st = a.PdhOpenQueryW(null, 0, q);
    if (st !== 0 || !q[0]) { this.error = 'open 0x' + (st >>> 0).toString(16); return; }
    this.query = q[0];
    for (const p of paths) {
      const c = [null];
      const r = a.PdhAddEnglishCounterW(this.query, p, 0, c);
      if (r === 0 && c[0]) this.counters[p] = c[0];
    }
    this.ok = Object.keys(this.counters).length > 0;
    if (!this.ok) this.error = 'no-counters';
  }

  sample() {
    const a = api;
    if (!this.ok) return {};
    a.PdhCollectQueryData(this.query);
    const res = {};
    for (const [p, c] of Object.entries(this.counters)) res[p] = this.read(c);
    return res;
  }

  read(counter) {
    const a = api;
    const fmt = PDH_FMT_DOUBLE | PDH_FMT_NOCAP100;
    for (let attempt = 0; attempt < 4; attempt++) {
      const size = [0], count = [0];
      let st = a.PdhGetFormattedCounterArrayW(counter, fmt, size, count, null);
      if ((st >>> 0) !== PDH_MORE_DATA || !size[0]) return [];
      const bytes = size[0] + 4096; // instances can appear between the two calls
      const mem = koffi.alloc('uint8_t', bytes);
      try {
        const size2 = [bytes];
        st = a.PdhGetFormattedCounterArrayW(counter, fmt, size2, count, mem);
        if ((st >>> 0) === PDH_MORE_DATA) continue;
        if (st !== 0 || !count[0]) return [];
        const items = koffi.decode(mem, 'LUMORA_PDH_ITEM', count[0]);
        return items
          .filter((it) => it.FmtValue.CStatus === 0 || it.FmtValue.CStatus === 1)
          .map((it) => ({ name: String(it.szName || ''), value: Number(it.FmtValue.doubleValue) || 0 }));
      } finally { koffi.free(mem); }
    }
    return [];
  }

  close() {
    if (this.query) { try { api.PdhCloseQuery(this.query); } catch (e) { /* ignore */ } }
    this.query = null;
    this.ok = false;
  }
}

/** Parses a "GPU Engine" instance: pid_123_luid_0x0_0x1A2B_phys_0_eng_3_engtype_3D. */
function parseEngine(name) {
  const m = /pid_(\d+)_luid_(0x[0-9a-f]+)_(0x[0-9a-f]+)_phys_(\d+)_eng_(\d+)_engtype_(.*)$/i.exec(name);
  if (!m) return null;
  return {
    pid: Number(m[1]),
    luid: (m[2] + '_' + m[3]).toLowerCase().replace(/0x([0-9a-f]+)/g, (_, h) => '0x' + h.padStart(8, '0')),
    engine: m[4] + ':' + m[5],
    type: m[6] || 'other'
  };
}

/** "luid_0x00000000_0x0000d1a3_phys_0" from "GPU Adapter Memory" instances. */
function parseAdapterInstance(name) {
  const m = /luid_(0x[0-9a-f]+)_(0x[0-9a-f]+)/i.exec(name);
  return m ? (m[1] + '_' + m[2]).toLowerCase().replace(/0x([0-9a-f]+)/g, (_, h) => '0x' + h.padStart(8, '0')) : null;
}

module.exports = { load, adapters, foregroundPid, displayAdapters, Counters, parseEngine, parseAdapterInstance, luidKey, isIntegrated, reason: () => loadError };
