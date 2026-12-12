'use strict';
// Crosshair Eraser: fills a small patch at the centre of the screen with the
// background around it, so the game's own crosshair disappears under it.
//
// The main process grabs a region slightly larger than the patch (Lumora's
// overlay is excluded from capture, so the grab shows the game). Only the
// border band outside the patch is read; the inside is rebuilt from it with a
// Coons patch (bilinearly blended edge curves), which matches the background
// exactly at the patch edge and blends smoothly towards the centre.

const BAND = 3; // px of border read on each side of the patch

/** Median of a small numeric array (mutates it). */
function median(a) {
  a.sort((p, q) => p - q);
  const n = a.length;
  return n % 2 ? a[(n - 1) >> 1] : (a[n / 2 - 1] + a[n / 2]) / 2;
}

// One edge of the patch as Float32Array(len * 3), RGB.
// pick(i, k) returns the byte offset of the k-th band pixel for edge position i.
function edge(src, len, pick) {
  const out = new Float32Array(len * 3);
  const vals = new Array(BAND);
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < 3; c++) {
      for (let k = 0; k < BAND; k++) vals[k] = src[pick(i, k) + c];
      out[i * 3 + c] = median(vals);
    }
  }
  return smooth(out, len);
}

// Along the edge: a 5-wide median drops thin lines that cross the band
// (an arm of a dynamic crosshair), then a 3-wide box blur takes out noise.
function smooth(e, len) {
  if (len < 3) return e;
  const med = new Float32Array(e.length);
  const win = [];
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < 3; c++) {
      win.length = 0;
      for (let j = i - 2; j <= i + 2; j++) win.push(e[Math.max(0, Math.min(len - 1, j)) * 3 + c]);
      med[i * 3 + c] = median(win);
    }
  }
  const out = new Float32Array(e.length);
  for (let i = 0; i < len; i++) {
    const a = Math.max(0, i - 1), b = Math.min(len - 1, i + 1);
    for (let c = 0; c < 3; c++) out[i * 3 + c] = (med[a * 3 + c] + med[i * 3 + c] + med[b * 3 + c]) / 3;
  }
  return out;
}

/**
 * src: BGRA bytes, top-down, sw x sh, where sw = w + 2*BAND and sh = h + 2*BAND.
 * out: RGBA bytes (Uint8Array or Uint8ClampedArray) of w x h, filled in place.
 */
function fillPatch(src, sw, sh, out) {
  const w = sw - 2 * BAND, h = sh - 2 * BAND;
  if (w < 1 || h < 1 || src.length < sw * sh * 4 || out.length < w * h * 4) return false;
  const at = (x, y) => (y * sw + x) * 4;
  // BGRA -> read channels in RGB order through offsets 2,1,0.
  const rgb = (buf) => { const o = new Uint8Array(buf.length); for (let i = 0; i < buf.length; i += 4) { o[i] = buf[i + 2]; o[i + 1] = buf[i + 1]; o[i + 2] = buf[i]; } return o; };
  const s = rgb(src);
  const top = edge(s, w, (i, k) => at(BAND + i, k));
  const bottom = edge(s, w, (i, k) => at(BAND + i, sh - 1 - k));
  const left = edge(s, h, (i, k) => at(k, BAND + i));
  const right = edge(s, h, (i, k) => at(sw - 1 - k, BAND + i));
  const corner = (a, ai, b, bi, c) => (a[ai * 3 + c] + b[bi * 3 + c]) / 2;

  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const o = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const tl = corner(top, 0, left, 0, c), tr = corner(top, w - 1, right, 0, c);
        const bl = corner(bottom, 0, left, h - 1, c), br = corner(bottom, w - 1, right, h - 1, c);
        const p = (1 - v) * top[x * 3 + c] + v * bottom[x * 3 + c]
          + (1 - u) * left[y * 3 + c] + u * right[y * 3 + c]
          - ((1 - u) * (1 - v) * tl + u * (1 - v) * tr + (1 - u) * v * bl + u * v * br);
        out[o + c] = p < 0 ? 0 : p > 255 ? 255 : Math.round(p);
      }
      out[o + 3] = 255;
    }
  }
  return true;
}

module.exports = { BAND, fillPatch };
