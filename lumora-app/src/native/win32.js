'use strict';
// Win32 bindings used by Lumora: monitors, gamma ramps, key and cursor state.
// Everything here talks to Windows itself (user32 / gdi32); nothing touches games.

const koffi = require('koffi');

const isWin = process.platform === 'win32';
let api = null;

function load() {
  if (api || !isWin) return api;
  const user32 = koffi.load('user32.dll');
  const gdi32 = koffi.load('gdi32.dll');

  const HANDLE = koffi.pointer('HANDLE', koffi.opaque());
  koffi.alias('HMONITOR', HANDLE);
  koffi.alias('HDC', HANDLE);

  const RECT = koffi.struct('RECT', { left: 'long', top: 'long', right: 'long', bottom: 'long' });
  const POINT = koffi.struct('POINT', { x: 'long', y: 'long' });
  koffi.struct('MONITORINFOEXW', {
    cbSize: 'uint32',
    rcMonitor: RECT,
    rcWork: RECT,
    dwFlags: 'uint32',
    szDevice: koffi.array('char16_t', 32, 'String')
  });
  koffi.struct('CURSORINFO', {
    cbSize: 'uint32',
    flags: 'uint32',
    hCursor: 'void *',
    ptScreenPos: POINT
  });

  const MonitorEnumProc = koffi.proto('bool __stdcall MonitorEnumProc(HMONITOR hMon, HDC hdc, RECT *rc, intptr_t data)');

  api = {
    MONITORINFO_SIZE: koffi.sizeof('MONITORINFOEXW'),
    CURSORINFO_SIZE: koffi.sizeof('CURSORINFO'),
    EnumDisplayMonitors: user32.func('bool __stdcall EnumDisplayMonitors(HDC hdc, RECT *clip, MonitorEnumProc *cb, intptr_t data)'),
    GetMonitorInfoW: user32.func('bool __stdcall GetMonitorInfoW(HMONITOR hMon, _Inout_ MONITORINFOEXW *info)'),
    GetAsyncKeyState: user32.func('int16_t __stdcall GetAsyncKeyState(int vKey)'),
    GetCursorInfo: user32.func('bool __stdcall GetCursorInfo(_Inout_ CURSORINFO *pci)'),
    CreateDCW: gdi32.func('HDC __stdcall CreateDCW(const char16_t *driver, const char16_t *device, const char16_t *port, void *init)'),
    DeleteDC: gdi32.func('bool __stdcall DeleteDC(HDC hdc)'),
    GetDeviceGammaRamp: gdi32.func('bool __stdcall GetDeviceGammaRamp(HDC hdc, _Out_ uint16_t *ramp)'),
    SetDeviceGammaRamp: gdi32.func('bool __stdcall SetDeviceGammaRamp(HDC hdc, uint16_t *ramp)'),
    MonitorEnumProc
  };
  return api;
}

const MONITORINFOF_PRIMARY = 1;

/** Attached monitors, primary first, then left to right. Rects are in physical pixels. */
function listMonitors() {
  const a = load();
  if (!a) return [];
  const handles = [];
  a.EnumDisplayMonitors(null, null, (hMon) => { handles.push(hMon); return true; }, 0);
  const out = [];
  for (const h of handles) {
    const info = {
      cbSize: a.MONITORINFO_SIZE,
      rcMonitor: { left: 0, top: 0, right: 0, bottom: 0 },
      rcWork: { left: 0, top: 0, right: 0, bottom: 0 },
      dwFlags: 0,
      szDevice: ''
    };
    if (!a.GetMonitorInfoW(h, info)) continue;
    const r = info.rcMonitor;
    out.push({
      device: info.szDevice,
      primary: (info.dwFlags & MONITORINFOF_PRIMARY) !== 0,
      rect: { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top }
    });
  }
  out.sort((p, q) => (q.primary - p.primary) || (p.rect.x - q.rect.x) || (p.rect.y - q.rect.y));
  return out;
}

function withDC(device, fn) {
  const a = load();
  if (!a) return false;
  const hdc = a.CreateDCW(null, device, null, null);
  if (!hdc) return false;
  try { return fn(a, hdc); } finally { a.DeleteDC(hdc); }
}

/** Returns a Uint16Array(768) with the current ramp, or null. */
function getGammaRamp(device) {
  const ramp = new Uint16Array(768);
  const ok = withDC(device, (a, hdc) => a.GetDeviceGammaRamp(hdc, ramp));
  return ok ? ramp : null;
}

/** Sets a Uint16Array(768) ramp. Windows refuses ramps that stray too far from identity. */
function setGammaRamp(device, ramp) {
  return !!withDC(device, (a, hdc) => a.SetDeviceGammaRamp(hdc, ramp));
}

function isKeyDown(vk) {
  const a = load();
  if (!a || !vk) return false;
  return (a.GetAsyncKeyState(vk) & 0x8000) !== 0;
}

const CURSOR_SHOWING = 1;
function isCursorVisible() {
  const a = load();
  if (!a) return true;
  const ci = { cbSize: a.CURSORINFO_SIZE, flags: 0, hCursor: null, ptScreenPos: { x: 0, y: 0 } };
  if (!a.GetCursorInfo(ci)) return true;
  return (ci.flags & CURSOR_SHOWING) !== 0;
}

// Key names used in the UI -> Windows virtual-key codes (for hold-to-hide polling).
function vkFor(name) {
  if (!name) return 0;
  const fixed = {
    Mouse4: 0x05, Mouse5: 0x06, MouseMiddle: 0x04, MouseRight: 0x02,
    Shift: 0x10, Ctrl: 0x11, Alt: 0x12, Space: 0x20, Tab: 0x09, CapsLock: 0x14,
    Backquote: 0xC0
  };
  if (fixed[name]) return fixed[name];
  const f = /^F(\d{1,2})$/.exec(name);
  if (f) { const n = Number(f[1]); if (n >= 1 && n <= 24) return 0x70 + n - 1; }
  if (/^[A-Z0-9]$/.test(name)) return name.charCodeAt(0);
  return 0;
}

module.exports = { isWin, load, listMonitors, getGammaRamp, setGammaRamp, isKeyDown, isCursorVisible, vkFor };
