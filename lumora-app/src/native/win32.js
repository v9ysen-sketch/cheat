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

  koffi.alias('HWND', HANDLE);
  koffi.struct('DEVMODEW', {
    dmDeviceName: koffi.array('char16_t', 32, 'String'),
    dmSpecVersion: 'uint16', dmDriverVersion: 'uint16', dmSize: 'uint16', dmDriverExtra: 'uint16',
    dmFields: 'uint32',
    dmPositionX: 'int32', dmPositionY: 'int32', dmDisplayOrientation: 'uint32', dmDisplayFixedOutput: 'uint32',
    dmColor: 'int16', dmDuplex: 'int16', dmYResolution: 'int16', dmTTOption: 'int16', dmCollate: 'int16',
    dmFormName: koffi.array('char16_t', 32, 'String'),
    dmLogPixels: 'uint16',
    dmBitsPerPel: 'uint32', dmPelsWidth: 'uint32', dmPelsHeight: 'uint32',
    dmDisplayFlags: 'uint32', dmDisplayFrequency: 'uint32',
    dmICMMethod: 'uint32', dmICMIntent: 'uint32', dmMediaType: 'uint32', dmDitherType: 'uint32',
    dmReserved1: 'uint32', dmReserved2: 'uint32', dmPanningWidth: 'uint32', dmPanningHeight: 'uint32'
  });

  const MonitorEnumProc = koffi.proto('bool __stdcall MonitorEnumProc(HMONITOR hMon, HDC hdc, RECT *rc, intptr_t data)');
  const WndEnumProc = koffi.proto('bool __stdcall WndEnumProc(HWND hwnd, intptr_t data)');
  const kernel32 = koffi.load('kernel32.dll');

  const BIH = koffi.struct('BITMAPINFOHEADER', {
    biSize: 'uint32', biWidth: 'int32', biHeight: 'int32', biPlanes: 'uint16', biBitCount: 'uint16',
    biCompression: 'uint32', biSizeImage: 'uint32', biXPelsPerMeter: 'int32', biYPelsPerMeter: 'int32',
    biClrUsed: 'uint32', biClrImportant: 'uint32'
  });
  koffi.struct('BITMAPINFO', { bmiHeader: BIH, bmiColors: koffi.array('uint32', 4) });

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
    EnumWindows: user32.func('bool __stdcall EnumWindows(WndEnumProc *cb, intptr_t data)'),
    IsWindowVisible: user32.func('bool __stdcall IsWindowVisible(HWND hwnd)'),
    GetWindowTextW: user32.func('int __stdcall GetWindowTextW(HWND hwnd, _Out_ char16_t *buf, int max)'),
    GetWindowThreadProcessId: user32.func('uint32_t __stdcall GetWindowThreadProcessId(HWND hwnd, _Out_ uint32_t *pid)'),
    EnumDisplaySettingsW: user32.func('bool __stdcall EnumDisplaySettingsW(const char16_t *device, uint32_t mode, _Inout_ DEVMODEW *dm)'),
    ChangeDisplaySettingsExW: user32.func('long __stdcall ChangeDisplaySettingsExW(const char16_t *device, DEVMODEW *dm, HWND hwnd, uint32_t flags, void *param)'),
    OpenProcess: kernel32.func('HANDLE __stdcall OpenProcess(uint32_t access, bool inherit, uint32_t pid)'),
    CloseHandle: kernel32.func('bool __stdcall CloseHandle(HANDLE h)'),
    QueryFullProcessImageNameW: kernel32.func('bool __stdcall QueryFullProcessImageNameW(HANDLE h, uint32_t flags, _Out_ uint8_t *buf, _Inout_ uint32_t *size)'),
    SetPriorityClass: kernel32.func('bool __stdcall SetPriorityClass(HANDLE h, uint32_t cls)'),
    GetPriorityClass: kernel32.func('uint32_t __stdcall GetPriorityClass(HANDLE h)'),
    DEVMODE_SIZE: koffi.sizeof('DEVMODEW'),
    // Screen grab for the Crosshair Eraser and capture exclusion for Lumora's own overlay.
    GetDC: user32.func('HDC __stdcall GetDC(HWND hwnd)'),
    ReleaseDC: user32.func('int __stdcall ReleaseDC(HWND hwnd, HDC hdc)'),
    CreateCompatibleDC: gdi32.func('HDC __stdcall CreateCompatibleDC(HDC hdc)'),
    CreateCompatibleBitmap: gdi32.func('HANDLE __stdcall CreateCompatibleBitmap(HDC hdc, int w, int h)'),
    SelectObject: gdi32.func('HANDLE __stdcall SelectObject(HDC hdc, HANDLE obj)'),
    DeleteObject: gdi32.func('bool __stdcall DeleteObject(HANDLE obj)'),
    BitBlt: gdi32.func('bool __stdcall BitBlt(HDC dst, int x, int y, int w, int h, HDC src, int sx, int sy, uint32_t rop)'),
    GetDIBits: gdi32.func('int __stdcall GetDIBits(HDC hdc, HANDLE bmp, uint32_t start, uint32_t lines, _Out_ uint8_t *bits, _Inout_ BITMAPINFO *bmi, uint32_t usage)'),
    SetWindowDisplayAffinity: user32.func('bool __stdcall SetWindowDisplayAffinity(intptr_t hwnd, uint32_t affinity)'),
    GetWindowDisplayAffinity: user32.func('bool __stdcall GetWindowDisplayAffinity(intptr_t hwnd, _Out_ uint32_t *affinity)'),
    MonitorEnumProc,
    WndEnumProc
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

// ---------- processes ----------

const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
const PROCESS_SET_INFORMATION = 0x0200;
const PRIORITY = { normal: 0x20, above: 0x8000, high: 0x80 };

function exePath(pid) {
  const a = load();
  if (!a) return '';
  const h = a.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
  if (!h) return '';
  try {
    const buf = Buffer.alloc(2048);
    const size = [1024];
    if (!a.QueryFullProcessImageNameW(h, 0, buf, size)) return '';
    return buf.toString('utf16le', 0, size[0] * 2);
  } finally { a.CloseHandle(h); }
}

/** Visible top-level windows with a title: [{ pid, title, path }]. */
function listWindows() {
  const a = load();
  if (!a) return [];
  const out = [];
  a.EnumWindows((hwnd) => {
    if (!a.IsWindowVisible(hwnd)) return true;
    const buf = Buffer.alloc(512);
    const n = a.GetWindowTextW(hwnd, buf, 256);
    if (n <= 0) return true;
    const pid = [0];
    a.GetWindowThreadProcessId(hwnd, pid);
    out.push({ pid: pid[0], title: buf.toString('utf16le', 0, n * 2) });
    return true;
  }, 0);
  const paths = new Map();
  for (const w of out) {
    if (!paths.has(w.pid)) paths.set(w.pid, exePath(w.pid));
    w.path = paths.get(w.pid);
  }
  return out.filter((w) => w.path);
}

/** Sets a process priority ('normal' | 'above' | 'high'). Anti-cheat protected games may refuse. */
function setPriority(pid, level) {
  const a = load();
  if (!a) return false;
  const h = a.OpenProcess(PROCESS_SET_INFORMATION | PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
  if (!h) return false;
  try { return a.SetPriorityClass(h, PRIORITY[level] || PRIORITY.normal); } finally { a.CloseHandle(h); }
}

// ---------- display modes ----------

const ENUM_CURRENT_SETTINGS = 0xFFFFFFFF;
const DM_PELSWIDTH = 0x80000, DM_PELSHEIGHT = 0x100000, DM_DISPLAYFREQUENCY = 0x400000;
const CDS_FULLSCREEN = 0x4;

function blankMode(a) {
  return {
    dmDeviceName: '', dmSpecVersion: 0, dmDriverVersion: 0, dmSize: a.DEVMODE_SIZE, dmDriverExtra: 0, dmFields: 0,
    dmPositionX: 0, dmPositionY: 0, dmDisplayOrientation: 0, dmDisplayFixedOutput: 0,
    dmColor: 0, dmDuplex: 0, dmYResolution: 0, dmTTOption: 0, dmCollate: 0, dmFormName: '', dmLogPixels: 0,
    dmBitsPerPel: 0, dmPelsWidth: 0, dmPelsHeight: 0, dmDisplayFlags: 0, dmDisplayFrequency: 0,
    dmICMMethod: 0, dmICMIntent: 0, dmMediaType: 0, dmDitherType: 0, dmReserved1: 0, dmReserved2: 0, dmPanningWidth: 0, dmPanningHeight: 0
  };
}

function currentMode(device) {
  const a = load();
  if (!a) return null;
  const dm = blankMode(a);
  if (!a.EnumDisplaySettingsW(device, ENUM_CURRENT_SETTINGS, dm)) return null;
  return { width: dm.dmPelsWidth, height: dm.dmPelsHeight, hz: dm.dmDisplayFrequency, bits: dm.dmBitsPerPel };
}

/** Every mode the monitor supports: [{ width, height, hz, bits }]. */
function listModes(device) {
  const a = load();
  if (!a) return [];
  const out = [];
  for (let i = 0; i < 2000; i++) {
    const dm = blankMode(a);
    if (!a.EnumDisplaySettingsW(device, i, dm)) break;
    out.push({ width: dm.dmPelsWidth, height: dm.dmPelsHeight, hz: dm.dmDisplayFrequency, bits: dm.dmBitsPerPel });
  }
  return out;
}

/** Temporarily switches resolution (not saved by Windows). Returns the DISP_CHANGE code, 0 = success. */
function setResolution(device, width, height, hz) {
  const a = load();
  if (!a) return -1;
  const dm = blankMode(a);
  dm.dmPelsWidth = width; dm.dmPelsHeight = height;
  dm.dmFields = DM_PELSWIDTH | DM_PELSHEIGHT;
  if (hz) { dm.dmDisplayFrequency = hz; dm.dmFields |= DM_DISPLAYFREQUENCY; }
  return a.ChangeDisplaySettingsExW(device, dm, null, CDS_FULLSCREEN, null);
}

/** Back to the resolution saved in Windows settings. */
function resetResolution(device) {
  const a = load();
  if (!a) return -1;
  return a.ChangeDisplaySettingsExW(device, null, null, 0, null);
}

// ---------- screen grab (Crosshair Eraser) ----------

const SRCCOPY = 0x00CC0020;
const WDA_NONE = 0, WDA_EXCLUDEFROMCAPTURE = 0x11;
let grabBmp = null; // cached bitmap, reused while the size stays the same

function freeGrab() {
  const a = load();
  if (a && grabBmp) a.DeleteObject(grabBmp.bmp);
  grabBmp = null;
}

/**
 * Copies a screen rectangle (physical pixels, virtual-screen coordinates).
 * Returns a Buffer of BGRA bytes, top-down, or null. Windows excluded from
 * capture (Lumora's overlay) are not in the copy; the mouse cursor is not either.
 */
function grabRegion(x, y, w, h) {
  const a = load();
  if (!a || w < 1 || h < 1) return null;
  const sdc = a.GetDC(null);
  if (!sdc) return null;
  let mdc = null;
  try {
    if (!grabBmp || grabBmp.w !== w || grabBmp.h !== h) {
      freeGrab();
      const hb = a.CreateCompatibleBitmap(sdc, w, h);
      if (!hb) return null;
      grabBmp = { bmp: hb, w, h };
    }
    mdc = a.CreateCompatibleDC(sdc);
    if (!mdc) return null;
    const old = a.SelectObject(mdc, grabBmp.bmp);
    const ok = a.BitBlt(mdc, 0, 0, w, h, sdc, x, y, SRCCOPY);
    a.SelectObject(mdc, old); // GetDIBits wants the bitmap out of any DC
    if (!ok) return null;
    const bmi = {
      bmiHeader: { biSize: 40, biWidth: w, biHeight: -h, biPlanes: 1, biBitCount: 32, biCompression: 0, biSizeImage: 0, biXPelsPerMeter: 0, biYPelsPerMeter: 0, biClrUsed: 0, biClrImportant: 0 },
      bmiColors: [0, 0, 0, 0]
    };
    const out = Buffer.alloc(w * h * 4);
    const lines = a.GetDIBits(mdc, grabBmp.bmp, 0, h, out, bmi, 0);
    return lines === h ? out : null;
  } finally {
    if (mdc) a.DeleteDC(mdc);
    a.ReleaseDC(null, sdc);
  }
}

function hwndValue(buf) {
  if (!buf || !buf.length) return 0;
  return buf.length >= 8 ? Number(buf.readBigUInt64LE(0)) : buf.readUInt32LE(0);
}

/**
 * Hides a window (Electron getNativeWindowHandle() buffer) from screen capture:
 * screenshots, recordings and Lumora's own grab. Needs Windows 10 2004 or newer.
 * Returns 'ok', 'unsupported' or 'off'.
 */
function setExcludeFromCapture(hwndBuf, on) {
  const a = load();
  if (!a) return 'unsupported';
  const h = hwndValue(hwndBuf);
  if (!h) return 'unsupported';
  if (!on) { a.SetWindowDisplayAffinity(h, WDA_NONE); return 'off'; }
  if (!a.SetWindowDisplayAffinity(h, WDA_EXCLUDEFROMCAPTURE)) return 'unsupported';
  const cur = [0];
  return a.GetWindowDisplayAffinity(h, cur) && cur[0] === WDA_EXCLUDEFROMCAPTURE ? 'ok' : 'unsupported';
}

module.exports = {
  isWin, load, listMonitors, getGammaRamp, setGammaRamp, isKeyDown, isCursorVisible, vkFor,
  listWindows, exePath, setPriority, currentMode, listModes, setResolution, resetResolution,
  grabRegion, freeGrab, setExcludeFromCapture
};
