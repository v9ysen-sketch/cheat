'use strict';
// Applies colour settings to the displays and restores them on exit.

const win32 = require('./native/win32');
const nvapi = require('./native/nvapi');
const adl = require('./native/adl');
const mag = require('./native/mag');
const C = require('./color');

class ColorEngine {
  constructor() {
    this.monitors = [];
    this.original = new Map();   // device -> { ramp, dvc, hue }
    this.status = { monitors: [], nvidia: false, amd: false };
    this.refresh();
  }

  refresh() {
    try { this.monitors = win32.listMonitors(); } catch (e) { this.monitors = []; }
    for (const m of this.monitors) {
      if (this.original.has(m.device)) continue;
      let ramp = null, dvc = null, hue = null;
      try { ramp = win32.getGammaRamp(m.device); } catch (e) { /* ignore */ }
      try { dvc = nvapi.dvcInfo(m.device); } catch (e) { /* ignore */ }
      try { hue = nvapi.hueInfo(m.device); } catch (e) { /* ignore */ }
      this.original.set(m.device, { ramp, dvc, hue });
    }
    let amd = false;
    try { amd = adl.available(); } catch (e) { amd = false; }
    this.status.amd = amd;
    return this.monitors;
  }

  apply(settings) {
    const list = [];
    let anyNv = false;
    // How saturation and hue are applied: 'auto' = driver when the GPU has one,
    // otherwise the screen filter; 'driver'; 'filter' = Magnification API.
    const mode = (settings.app && settings.app.satMode) || 'auto';
    const prim = this.monitors[0];
    const primNv = prim && (this.original.get(prim.device) || {}).dvc;
    const driverAvail = !!primNv || this.status.amd;
    const useFilter = mode === 'filter' || (mode === 'auto' && !driverAvail);
    const useDriver = !useFilter;
    this.monitors.forEach((m, i) => {
      const cfg = settings.displays[i] || C.NEUTRAL;
      const v = cfg.on ? cfg : C.NEUTRAL;
      const orig = this.original.get(m.device) || {};
      const st = { device: m.device, primary: m.primary, width: m.rect.width, height: m.rect.height, gamma: 'ok', nvidia: false };

      // Gamma ramp: works on every GPU.
      try {
        if (!cfg.on || C.isNeutralTone(v)) {
          win32.setGammaRamp(m.device, orig.ramp || C.identityRamp());
          st.gamma = 'neutral';
        } else {
          st.gamma = 'failed';
          for (const k of [1, 0.85, 0.7, 0.55, 0.4, 0.25]) {
            if (win32.setGammaRamp(m.device, C.buildRamp(v, k))) { st.gamma = k === 1 ? 'ok' : 'limited'; break; }
          }
        }
      } catch (e) { st.gamma = 'failed'; }

      // NVIDIA: digital vibrance and hue through the driver.
      try {
        const info = orig.dvc;
        if (info) {
          st.nvidia = true; anyNv = true;
          const neutralSat = !useDriver || !cfg.on || C.satFactor(v) === 1;
          nvapi.setDvc(m.device, neutralSat ? info.cur : C.mapSat(C.satFactor(v), info));
          if (orig.hue) nvapi.setHue(m.device, !useDriver || !cfg.on || v.hue === 0 ? orig.hue.cur : orig.hue.cur + v.hue);
        }
      } catch (e) { /* driver call failed: leave as is */ }
      list.push(st);
    });

    // AMD: ADL settings follow display 1.
    if (this.status.amd) {
      const cfg = settings.displays[0] || C.NEUTRAL;
      const v = cfg.on && useDriver ? cfg : C.NEUTRAL;
      try {
        adl.setAll(adl.COLOR.SATURATION, (r) => C.mapSat(C.satFactor(v), r));
        adl.setAll(adl.COLOR.HUE, (r) => C.mapHue(v.hue, r));
      } catch (e) { /* ignore */ }
    }

    // Screen filter: one matrix for the whole desktop, from display 1's settings.
    this.status.filter = '';
    if (useFilter) {
      const cfg = settings.displays[0] || C.NEUTRAL;
      const v = cfg.on ? cfg : C.NEUTRAL;
      if (C.satFactor(v) === 1 && v.hue === 0) mag.reset();
      else { try { this.status.filter = mag.setMatrix(C.satHueMatrix5(v)) ? 'ok' : 'failed'; } catch (e) { this.status.filter = 'failed'; } }
    } else mag.reset();
    this.status.satPath = useFilter ? 'filter' : (driverAvail ? 'driver' : 'none');
    this.status.satMode = mode;

    this.status.monitors = list;
    this.status.nvidia = anyNv;
    return this.status;
  }

  restore() {
    for (const m of this.monitors) {
      const orig = this.original.get(m.device) || {};
      try { win32.setGammaRamp(m.device, orig.ramp || C.identityRamp()); } catch (e) { /* ignore */ }
      try { if (orig.dvc) nvapi.setDvc(m.device, orig.dvc.cur); } catch (e) { /* ignore */ }
      try { if (orig.hue) nvapi.setHue(m.device, orig.hue.cur); } catch (e) { /* ignore */ }
    }
    if (this.status.amd) {
      try {
        adl.setAll(adl.COLOR.SATURATION, (r) => r.def);
        adl.setAll(adl.COLOR.HUE, (r) => r.def);
      } catch (e) { /* ignore */ }
    }
    adl.close();
    mag.reset();
  }
}

/**
 * Measure a screen frame (BGRA bitmap) and suggest settings for a goal.
 * Returns the measured numbers so the UI can show what it based the pick on.
 */
function analyzeFrame(bitmap, goal) {
  let sumL = 0, sumS = 0, dark = 0, n = 0;
  for (let i = 0; i + 3 < bitmap.length; i += 16) { // every 4th pixel is plenty
    const b = bitmap[i] / 255, g = bitmap[i + 1] / 255, r = bitmap[i + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sumL += l; sumS += mx === 0 ? 0 : (mx - mn) / mx;
    if (l < 0.18) dark++;
    n++;
  }
  if (!n) return null;
  const L = sumL / n, S = sumS / n, D = dark / n;
  const v = { ...C.NEUTRAL };
  if (goal === 'visibility') {
    v.sat = S < 0.25 ? 180 : S < 0.4 ? 155 : 135;
    v.vib = S < 0.25 ? 160 : 135;
    v.con = 112;
    if (L < 0.3) { v.gam = 118; v.bri = 105; }
    v.temp = -5;
  } else if (goal === 'comfort') {
    v.sat = S < 0.3 ? 120 : 105;
    v.vib = 110;
    v.temp = 18;
    v.con = L > 0.55 ? 94 : 100;
    v.bri = L > 0.6 ? 94 : 100;
  } else {
    v.gam = Math.round(110 + Math.min(1, D * 1.6) * 45);
    v.bri = L < 0.25 ? 116 : 108;
    v.con = 96;
    v.sat = 118; v.vib = 112; v.temp = -10;
  }
  return { L, S, D, v };
}

module.exports = { ColorEngine, analyzeFrame };
