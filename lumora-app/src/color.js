'use strict';
// Colour model shared by the main process: presets, gamma ramps and the
// mapping from Lumora's sliders to driver levels.

const NEUTRAL = { hue: 0, sat: 100, vib: 100, temp: 0, r: 100, g: 100, b: 100, bri: 100, con: 100, gam: 100 };

const PRESETS = [
  { id: 'stock', name: 'Сток', desc: 'Цвета как задумал разработчик игры.', v: { ...NEUTRAL } },
  { id: 'neon', name: 'Неон', desc: 'Яркие холодные цвета, силуэты заметнее на фоне.', v: { hue: 0, sat: 160, vib: 140, temp: -12, r: 100, g: 100, b: 104, bri: 100, con: 110, gam: 100 } },
  { id: 'golden', name: 'Закат', desc: 'Тёплая картинка, мягкий контраст.', v: { hue: -6, sat: 130, vib: 120, temp: 30, r: 104, g: 100, b: 94, bri: 102, con: 105, gam: 100 } },
  { id: 'ultra', name: 'Ультра', desc: 'Максимум насыщенности для соревновательной игры.', v: { hue: 0, sat: 190, vib: 170, temp: 0, r: 100, g: 100, b: 100, bri: 100, con: 112, gam: 100 } },
  { id: 'clear', name: 'Чёткость', desc: 'Больше контраста, светлее тени.', v: { hue: 0, sat: 120, vib: 110, temp: -5, r: 100, g: 100, b: 100, bri: 106, con: 122, gam: 112 } },
  { id: 'night', name: 'Ночь', desc: 'Вытягивает тёмные углы и ночные карты.', v: { hue: 0, sat: 115, vib: 110, temp: -15, r: 100, g: 100, b: 100, bri: 118, con: 96, gam: 130 } }
];

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function isNeutralTone(v) {
  return v.temp === 0 && v.r === 100 && v.g === 100 && v.b === 100 && v.bri === 100 && v.con === 100 && v.gam === 100;
}

/** Effective saturation factor: 1 = unchanged, 0 = grey, 3 = triple. */
function satFactor(v) {
  return clamp((v.sat / 100) * (1 + (v.vib - 100) / 250), 0, 3);
}

/**
 * Gamma ramp for brightness, contrast, gamma, temperature and RGB gains.
 * strength blends toward identity (1 = full effect), used when Windows
 * rejects a ramp that is too far from identity.
 */
function buildRamp(v, strength = 1) {
  const ramp = new Uint16Array(768);
  const t = v.temp / 100;
  const gains = [
    (v.r / 100) * (1 + 0.35 * t),
    (v.g / 100) * (1 + 0.05 * t),
    (v.b / 100) * (1 - 0.35 * t)
  ];
  const g = clamp(v.gam / 100, 0.3, 3);
  const con = clamp(v.con / 100, 0.3, 3);
  const bri = clamp(v.bri / 100, 0.3, 3);
  for (let c = 0; c < 3; c++) {
    let prev = 0;
    for (let i = 0; i < 256; i++) {
      const x = i / 255;
      let y = Math.pow(x, 1 / g);
      y = (y - 0.5) * con + 0.5;
      y = y * bri * gains[c];
      y = x + (y - x) * strength;
      let out = Math.round(clamp(y, 0, 1) * 65535);
      if (out < prev) out = prev; // ramps must be monotonic
      prev = out;
      ramp[c * 256 + i] = out;
    }
  }
  return ramp;
}

function identityRamp() {
  const ramp = new Uint16Array(768);
  for (let c = 0; c < 3; c++) for (let i = 0; i < 256; i++) ramp[c * 256 + i] = i * 257;
  return ramp;
}

/**
 * Map the saturation factor onto a driver range {min, def, max}. Factor 2
 * (for example 190% saturation + 170% vibrance, the "Ультра" preset) already
 * reaches the driver's maximum.
 */
function mapSat(factor, r) {
  if (factor >= 1) return r.def + (r.max - r.def) * clamp(factor - 1, 0, 1);
  return r.min + (r.def - r.min) * factor;
}

/** Map hue degrees (-180..180) onto a driver range centred on its default. */
function mapHue(deg, r) {
  const k = clamp(deg / 180, -1, 1);
  return k >= 0 ? r.def + (r.max - r.def) * k : r.def + (r.def - r.min) * k;
}

/**
 * Saturation + hue as a 5x5 matrix for the Magnification API (row vectors:
 * out_j = sum_i in_i * M[i][j]). Same maths as the preview in the app.
 */
function satHueMatrix5(v) {
  const s = satFactor(v), w = [0.2126, 0.7152, 0.0722];
  const S = [0, 1, 2].map((i) => [0, 1, 2].map((j) => (1 - s) * w[j] + (i === j ? s : 0)));
  const a = v.hue * Math.PI / 180, c = Math.cos(a), n = Math.sin(a);
  const H = [
    [0.213 + c * 0.787 - n * 0.213, 0.715 - c * 0.715 - n * 0.715, 0.072 - c * 0.072 + n * 0.928],
    [0.213 - c * 0.213 + n * 0.143, 0.715 + c * 0.285 + n * 0.140, 0.072 - c * 0.072 - n * 0.283],
    [0.213 - c * 0.213 - n * 0.787, 0.715 - c * 0.715 + n * 0.715, 0.072 + c * 0.928 + n * 0.072]
  ];
  const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; // M = H * S (column-vector form)
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) M[i][j] += H[i][k] * S[k][j];
  const out = new Array(25).fill(0);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out[i * 5 + j] = M[j][i]; // transpose
  out[18] = 1; out[24] = 1;
  return out;
}

function cssFilter(v) {
  const s = satFactor(v);
  const warm = Math.max(0, v.temp) / 140;
  const cool = Math.min(0, v.temp) / 3;
  return `saturate(${s.toFixed(2)}) hue-rotate(${v.hue + cool}deg) sepia(${warm.toFixed(2)}) brightness(${v.bri / 100}) contrast(${v.con / 100})`;
}

module.exports = { NEUTRAL, PRESETS, clamp, isNeutralTone, satFactor, buildRamp, identityRamp, mapSat, mapHue, cssFilter, satHueMatrix5 };
