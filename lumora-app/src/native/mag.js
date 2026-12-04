'use strict';
// Full-screen colour matrix through the Windows Magnification API.
// Works on any GPU (Windows 8+). The effect belongs to this process:
// Windows drops it as soon as Lumora exits, even after a crash.

const koffi = require('koffi');

let api = null;
let inited = false;
let reason = '';

function load() {
  if (api !== null) return api;
  api = false;
  if (process.platform !== 'win32') { reason = 'not-windows'; return api; }
  try {
    const lib = koffi.load('Magnification.dll');
    koffi.struct('MAGCOLOREFFECT', { transform: koffi.array('float', 25) });
    api = {
      MagInitialize: lib.func('bool __stdcall MagInitialize()'),
      MagUninitialize: lib.func('bool __stdcall MagUninitialize()'),
      MagSetFullscreenColorEffect: lib.func('bool __stdcall MagSetFullscreenColorEffect(MAGCOLOREFFECT *effect)')
    };
  } catch (e) { reason = 'no-api'; api = false; }
  return api;
}

const IDENTITY = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1];

/** m: 25 floats, row-vector convention ([r g b a 1] x M). */
function setMatrix(m) {
  const a = load();
  if (!a) return false;
  if (!inited) { inited = a.MagInitialize(); if (!inited) { reason = 'init-failed'; return false; } }
  return a.MagSetFullscreenColorEffect({ transform: m });
}

function reset() {
  const a = load();
  if (!a || !inited) return;
  try { a.MagSetFullscreenColorEffect({ transform: IDENTITY }); } catch (e) { /* ignore */ }
  try { a.MagUninitialize(); } catch (e) { /* ignore */ }
  inited = false;
}

module.exports = { setMatrix, reset, IDENTITY, reason: () => reason };
