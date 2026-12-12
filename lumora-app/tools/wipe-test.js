'use strict';
// Checks the Crosshair Eraser fill on synthetic frames. Runs on any OS.
const { BAND, fillPatch } = require('../src/wipe');

let failed = 0;
function check(name, ok, info) { console.log(ok ? 'ok   ' : 'FAIL ', name, info === undefined ? '' : info); if (!ok) failed++; }

// Background: vertical sky gradient with a horizontal tint, as BGRA.
function frame(sw, sh, bg, extra) {
  const buf = new Uint8Array(sw * sh * 4);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    let [r, g, b] = bg(x, y);
    if (extra) { const e = extra(x, y); if (e) [r, g, b] = e; }
    const o = (y * sw + x) * 4;
    buf[o] = b; buf[o + 1] = g; buf[o + 2] = r; buf[o + 3] = 255;
  }
  return buf;
}
const sky = (x, y) => [80 + x, 140 + y * 2, 220 - y];
// A white game crosshair in the middle of the patch: 1 px dot, arms of 6 px with a 3 px gap.
const cross = (cx, cy) => (x, y) => {
  const dx = Math.abs(x - cx), dy = Math.abs(y - cy);
  if ((dy === 0 && dx >= 3 && dx <= 8) || (dx === 0 && dy >= 3 && dy <= 8) || (dx === 0 && dy === 0)) return [255, 255, 255];
  return null;
};

function maxError(out, w, h, bg) {
  let worst = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b] = bg(x + BAND, y + BAND);
    const o = (y * w + x) * 4;
    worst = Math.max(worst, Math.abs(out[o] - r), Math.abs(out[o + 1] - g), Math.abs(out[o + 2] - b));
  }
  return worst;
}

{
  const w = 24, h = 24, sw = w + 2 * BAND, sh = h + 2 * BAND;
  const src = frame(sw, sh, sky, cross(sw >> 1, sh >> 1));
  const out = new Uint8Array(w * h * 4);
  check('fills', fillPatch(src, sw, sh, out));
  const err = maxError(out, w, h, sky);
  check('crosshair gone, gradient rebuilt (max error <= 3)', err <= 3, err);
  const centre = ((h >> 1) * w + (w >> 1)) * 4;
  check('centre is not white', out[centre] < 200, Array.from(out.slice(centre, centre + 3)));
  check('alpha opaque', out[3] === 255 && out[out.length - 1] === 255);
}

{
  // A dynamic crosshair whose arms reach past the patch into the border band.
  const w = 16, h = 16, sw = w + 2 * BAND, sh = h + 2 * BAND;
  const cx = sw >> 1, cy = sh >> 1;
  const longArms = (x, y) => ((x === cx && Math.abs(y - cy) >= 3) || (y === cy && Math.abs(x - cx) >= 3)) ? [255, 255, 255] : null;
  const src = frame(sw, sh, sky, longArms);
  const out = new Uint8Array(w * h * 4);
  fillPatch(src, sw, sh, out);
  const err = maxError(out, w, h, sky);
  check('arms crossing the band are ignored (max error <= 4)', err <= 4, err);
}

{
  // Two-tone scene: horizon line through the patch (sky above, ground below).
  const w = 20, h = 20, sw = w + 2 * BAND, sh = h + 2 * BAND;
  const scene = (x, y) => (y < sh / 2 ? [120, 170, 230] : [90, 100, 70]);
  const src = frame(sw, sh, scene, cross(sw >> 1, sh >> 1));
  const out = new Uint8Array(w * h * 4);
  fillPatch(src, sw, sh, out);
  const topPx = (1 * w + (w >> 1)) * 4, botPx = ((h - 2) * w + (w >> 1)) * 4;
  check('near the top looks like sky', out[topPx + 2] > 180, Array.from(out.slice(topPx, topPx + 3)));
  check('near the bottom looks like ground', out[botPx + 2] < 110, Array.from(out.slice(botPx, botPx + 3)));
}

check('rejects too small input', fillPatch(new Uint8Array(4), 1, 1, new Uint8Array(4)) === false);

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
