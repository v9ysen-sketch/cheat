'use strict';
// Draws the crosshair and optional reticle at the centre of the display.
(function () {
  const root = document.getElementById('root');
  const RETICLES = {
    none: '',
    ring: 'M55 25a30 30 0 1 1 0 60a30 30 0 0 1 0-60z',
    mildot: 'M10 55h90M55 10v90M25 52v6M40 52v6M70 52v6M85 52v6M52 25h6M52 40h6M52 70h6M52 85h6',
    corners: 'M30 42V30h12M68 30h12v12M80 68v12H68M42 80H30V68'
  };
  let cfg = null;
  let visible = true;

  function box(l, t, w, h, color, shadow) {
    const d = document.createElement('div');
    Object.assign(d.style, { left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px', background: color, boxShadow: shadow });
    return d;
  }

  function draw() {
    root.textContent = '';
    if (!cfg) return;
    const ch = cfg.ch;
    const L = ch.len, T = ch.thick, G = ch.gap;
    const shadow = ch.outline ? '0 0 0 1px rgba(0,0,0,0.85)' : 'none';
    root.style.opacity = visible ? String(ch.op / 100) : '0';

    if (RETICLES[cfg.reticle]) {
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('id', 'reticle');
      svg.setAttribute('viewBox', '0 0 110 110');
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', RETICLES[cfg.reticle]);
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', ch.color);
      p.setAttribute('stroke-width', '1.4');
      p.setAttribute('stroke-linecap', 'round');
      if (ch.outline) p.setAttribute('style', 'filter: drop-shadow(0 0 1px rgba(0,0,0,0.9))');
      svg.appendChild(p);
      root.appendChild(svg);
    }

    if (ch.type === 'cross' || ch.type === 'tshape') {
      root.appendChild(box(G, -T / 2, L, T, ch.color, shadow));
      root.appendChild(box(-G - L, -T / 2, L, T, ch.color, shadow));
      root.appendChild(box(-T / 2, G, T, L, ch.color, shadow));
      if (ch.type === 'cross') root.appendChild(box(-T / 2, -G - L, T, L, ch.color, shadow));
    }
    if (ch.type === 'circle') {
      const R = G + L;
      const ring = box(-R, -R, R * 2, R * 2, 'transparent', shadow);
      Object.assign(ring.style, { boxSizing: 'border-box', borderRadius: '50%', border: T + 'px solid ' + ch.color });
      root.appendChild(ring);
    }
    if (ch.dot || ch.type === 'dot') {
      const d = ch.type === 'dot' ? Math.max(T + 2, 4) : T;
      const dot = box(-d / 2, -d / 2, d, d, ch.color, shadow);
      if (ch.type === 'dot') dot.style.borderRadius = '50%';
      root.appendChild(dot);
    }
  }

  window.lumora.onOverlayConfig((c) => { cfg = c; draw(); });
  window.lumora.onOverlayVisible((v) => {
    visible = v;
    if (cfg) root.style.opacity = visible ? String(cfg.ch.op / 100) : '0';
  });
})();
