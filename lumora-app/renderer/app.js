'use strict';
/* Lumora main window. State lives in the main process; this file renders it
   and sends changes back through window.lumora (see preload.js). */

(function () {
  const api = window.lumora;
  let S = null; // { settings, presets, status, version }
  const ui = {
    page: 'display', split: 50, aiGoal: 'visibility', ai: null, aiBusy: false, aiError: '',
    listening: null, copied: '', importCode: '', importMsg: '', importOk: true,
    apps: null, modes: null, unity: null, unityBusy: false
  };

  // ---------- data ----------

  const RB = ['#FF5F6D', '#FFC371', '#FFF06A', '#5EF38C', '#4DD6FF', '#9B8CFF', '#FF7AD9', '#FF5F6D'];
  const PALETTES = [
    ['solid', 'mint', 'Мята', ['#2DE2B6']], ['solid', 'amber', 'Янтарь', ['#FFB020']], ['solid', 'coral', 'Коралл', ['#FF6B81']],
    ['solid', 'sky', 'Небо', ['#5AA9FF']], ['solid', 'lavender', 'Лаванда', ['#A78BFA']], ['solid', 'lime', 'Лайм', ['#A3E635']],
    ['solid', 'pink', 'Фуксия', ['#FF5FD2']], ['solid', 'ice', 'Лёд', ['#7DD3FC']], ['solid', 'gold', 'Золото', ['#F5C542']],
    ['solid', 'scarlet', 'Алый', ['#FF5252']], ['solid', 'teal', 'Бирюза', ['#22D3C5']], ['solid', 'tangerine', 'Мандарин', ['#FF8A3D']],
    ['grad', 'sunset', 'Закат', ['#FF6B81', '#FFB020']], ['grad', 'ocean', 'Океан', ['#22D3EE', '#818CF8']],
    ['grad', 'mojito', 'Мохито', ['#A3E635', '#2DE2B6']], ['grad', 'sakura', 'Сакура', ['#FF9AC1', '#C4B5FD']],
    ['grad', 'flame', 'Пламя', ['#FF5252', '#FFB020']], ['grad', 'frost', 'Иней', ['#E0F2FE', '#7DD3FC']],
    ['grad', 'peach', 'Персик', ['#FFC371', '#FF7AD9']], ['grad', 'toxic', 'Токсик', ['#D9F99D', '#22D3C5']],
    ['anim', 'rainbow', 'Радуга', RB, true], ['anim', 'holo', 'Голограмма', ['#FFC6E7', '#C6D8FF', '#C6FFF1', '#FFF6C6', '#FFC6E7'], true],
    ['anim', 'chameleon', 'Хамелеон', ['#2DE2B6', '#5AA9FF', '#A78BFA', '#FF6B81', '#FFB020', '#2DE2B6'], true],
    ['anim', 'neonwave', 'Неон-волна', ['#22D3EE', '#FF5FD2', '#22D3EE']], ['anim', 'aurora', 'Аврора', ['#2DE2B6', '#7DD3FC', '#A78BFA', '#2DE2B6']],
    ['anim', 'lava', 'Лава', ['#FF5252', '#FF8A3D', '#FFD23F', '#FF5252']], ['anim', 'acid', 'Кислота', ['#A3E635', '#22D3EE', '#A3E635']],
    ['anim', 'candy', 'Конфета', ['#FF7AD9', '#7DD3FC', '#FFF06A', '#FF7AD9']], ['anim', 'galaxy', 'Галактика', ['#9B8CFF', '#FF7AD9', '#4DD6FF', '#9B8CFF']]
  ].map((p) => ({ group: p[0], id: p[1], name: p[2], c: p[3], ink: !!p[4] }));

  const ICONS = {
    display: 'M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18zM12 3v18M12 8h4M12 12h5M12 16h4',
    presets: 'M4 6h16M4 12h16M4 18h10',
    ai: 'M12 3l2.2 5.3L19.5 10.5l-5.3 2.2L12 18l-2.2-5.3L4.5 10.5l5.3-2.2zM19 17l1 2 2 1-2 1-1 2-1-2-2-1 2-1z',
    crosshair: 'M12 3v6M12 15v6M3 12h6M15 12h6',
    boost: 'M13 2L4 14h7l-1 8 9-12h-7z',
    potato: 'M7 6c3-4 11-3 12 3s-2 11-8 10S2 13 7 6zM10 10h.01M14 13h.01M11 15.5h.01',
    diag: 'M3 12h4l3-8 4 16 3-8h4',
    map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14',
    eraser: 'M5 20h14M8 16l8-8 3 3-8 8H8v-3zM3 3l18 18',
    wipe: 'M12 3v5M12 16v5M3 12h5M16 12h5M8.5 8.5h7v7h-7zM4 20L20 4',
    reticle: 'M12 4a8 8 0 1 1 0 16a8 8 0 0 1 0-16zM12 9v6M9 12h6',
    binds: 'M3 7h18v10H3zM7 11h1M11 11h1M15 11h1M8 14h8',
    theme: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-2 0-3 2-1 3-1h1a3 3 0 0 0 3-3c0-5-4-9-9-9zM7.5 11h.01M10 7h.01M15 7.5h.01',
    community: 'M8 11a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6M2 20c0-3 3-5 6-5s6 2 6 5M16 15c3 0 6 2 6 5',
    account: 'M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6',
    settings: 'M12 15a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
    about: 'M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18zM12 11v6M12 7.5v.5',
    legal: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5'
  };
  const NAV_MAIN = [['display', 'Дисплей'], ['presets', 'Пресеты'], ['ai', 'Lumora AI'], ['boost', 'Буст FPS'], ['potato', 'Потато-графика'], ['diag', 'Диагностика'], ['map', 'Карта'], ['crosshair', 'Прицел'], ['wipe', 'Стереть прицел игры'], ['eraser', 'Скрытие прицела'], ['reticle', 'Сетка'], ['binds', 'Клавиши'], ['theme', 'Оформление'], ['community', 'Сообщество']];
  const NAV_GEN = [['account', 'Аккаунт'], ['settings', 'Настройки'], ['about', 'О программе'], ['legal', 'Документы']];

  const SCENES = {
    robrun: {
      name: 'Город', sky: 'linear-gradient(#6FA8DC, #CFE2F1)', sun: '#FFE7A8', hills: '#8FA3A0', ground: '#7E8470', road: '#55585C', figure: '#D9B34A', win: 'rgba(30,40,55,0.55)', radius: '3px 3px 0 0',
      blocks: [[3, 70, '#C98D5A'], [2, 95, '#8E9AA8'], [3, 60, '#D6C4A0'], [2, 82, '#6F7F6A'], [3, 66, '#B56D5B'], [2, 88, '#9AA7B5']],
      thumb: 'linear-gradient(180deg, #6FA8DC 0%, #CFE2F1 45%, #C98D5A 45%, #8E9AA8 60%, #7E8470 60%, #55585C 100%)'
    },
    rust: {
      name: 'Лес', sky: 'linear-gradient(#9DB1B6, #E0D6BC)', sun: '#FFF1C9', hills: '#6E7A5C', ground: '#6D7348', road: '#8A7F5E', figure: '#3E5C7A', win: 'rgba(20,24,18,0.5)', radius: '40% 40% 4px 4px',
      blocks: [[2, 80, '#4E5B3A'], [3, 55, '#7A7556'], [2, 95, '#3F4A33'], [2, 70, '#5F6B44'], [3, 50, '#6A6448'], [2, 85, '#46523A']],
      thumb: 'linear-gradient(180deg, #9DB1B6 0%, #E0D6BC 45%, #4E5B3A 45%, #7A7556 60%, #6D7348 60%, #8A7F5E 100%)'
    }
  };
  const NEUTRAL = { hue: 0, sat: 100, vib: 100, temp: 0, r: 100, g: 100, b: 100, bri: 100, con: 100, gam: 100 };
  const RETICLES = [
    ['none', 'Без сетки', 'Только прицел', ''],
    ['ring', 'Кольцо', 'Тонкий круг вокруг прицела', 'M55 25a30 30 0 1 1 0 60a30 30 0 0 1 0-60z'],
    ['mildot', 'Мил-дот', 'Метки для оценки расстояния', 'M10 55h90M55 10v90M25 52v6M40 52v6M70 52v6M85 52v6M52 25h6M52 40h6M52 70h6M52 85h6'],
    ['corners', 'Уголки', 'Рамка вокруг центра', 'M30 42V30h12M68 30h12v12M80 68v12H68M42 80H30V68']
  ];
  const BIND_ROWS = [['toggle', 'Вкл/выкл цвет'], ['next', 'Следующий пресет'], ['prev', 'Предыдущий пресет'], ['ch', 'Вкл/выкл прицел'], ['show', 'Показать окно Lumora'], ['map', 'Карта поверх игры'], ['wipe', 'Вкл/выкл стирание прицела игры']];
  const WIPE_COLORS = [['#7F8C8D', 'Серый'], ['#1B1F24', 'Почти чёрный'], ['#E8EDF3', 'Светлый'], ['#6FA8DC', 'Небо'], ['#5E6B4E', 'Зелень']];
  const CH_COLORS = [['#2DE2B6', 'Мятный'], ['#FF3B5C', 'Красный'], ['#FFE14D', 'Жёлтый'], ['#FFFFFF', 'Белый'], ['#4DA8FF', 'Голубой'], ['#C86BFF', 'Фиолетовый']];

  // ---------- helpers ----------

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (d, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const logo = (size) => `<svg class="ink" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="11" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-dasharray="13.28 4" stroke-dashoffset="15.28"/><path d="M16 1.5v7M16 23.5v7M1.5 16h7M23.5 16h7" stroke="#E8EDF3" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="16" r="2.6" fill="var(--accent)"/></svg>`;
  const set = () => S.settings;
  const sw = (on, act, label, big, arg) => `<button type="button" class="switch${big ? ' big' : ''}${on ? ' on fill' : ''}" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-act="${act}"${arg ? ` data-arg="${esc(arg)}"` : ''}></button>`;
  const seg = (label, items, act, cur) => `<div class="seg" role="group" aria-label="${esc(label)}">${items.map(([id, name]) => `<button type="button" class="pill${String(cur) === String(id) ? ' active fill' : ''}" aria-pressed="${String(cur) === String(id)}" data-act="${act}" data-arg="${esc(id)}">${esc(name)}</button>`).join('')}</div>`;

  function fillOf(p) {
    if (p.c.length === 1) return p.c[0];
    return (p.group === 'anim' ? 'linear-gradient(90deg, ' : 'linear-gradient(135deg, ') + p.c.join(', ') + ')';
  }
  const palette = () => PALETTES.find((p) => p.id === set().ui.theme) || PALETTES[0];

  function satFactor(v) { return Math.max(0, Math.min(3, (v.sat / 100) * (1 + (v.vib - 100) / 250))); }
  function mul(A, B) {
    const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) C[i][j] += A[i][k] * B[k][j];
    return C;
  }
  function matrixFor(v) {
    const s = satFactor(v), w = [0.2126, 0.7152, 0.0722];
    const Sm = [0, 1, 2].map((i) => [0, 1, 2].map((j) => (1 - s) * w[j] + (i === j ? s : 0)));
    const a = v.hue * Math.PI / 180, c = Math.cos(a), n = Math.sin(a);
    const H = [
      [0.213 + c * 0.787 - n * 0.213, 0.715 - c * 0.715 - n * 0.715, 0.072 - c * 0.072 + n * 0.928],
      [0.213 - c * 0.213 + n * 0.143, 0.715 + c * 0.285 + n * 0.140, 0.072 - c * 0.072 - n * 0.283],
      [0.213 - c * 0.213 - n * 0.787, 0.715 - c * 0.715 + n * 0.715, 0.072 + c * 0.928 + n * 0.072]
    ];
    const t = v.temp / 100;
    const G = [[(v.r / 100) * (1 + t * 0.35), 0, 0], [0, (v.g / 100) * (1 + t * 0.05), 0], [0, 0, (v.b / 100) * (1 - t * 0.35)]];
    const M = mul(G, mul(H, Sm));
    return M.map((row) => row.map((x) => x.toFixed(4)).join(' ') + ' 0 0').join(' ') + ' 0 0 0 1 0';
  }
  function cssFor(v) {
    const s = satFactor(v), warm = Math.max(0, v.temp) / 140, cool = Math.min(0, v.temp) / 3;
    return `saturate(${s.toFixed(2)}) hue-rotate(${v.hue + cool}deg) sepia(${warm.toFixed(2)}) brightness(${v.bri / 100}) contrast(${v.con / 100})`;
  }

  function monitors() {
    const m = (S.status && S.status.monitors) || [];
    return m.length ? m : [{ device: 'DISPLAY1', primary: true, width: 0, height: 0, gamma: 'neutral', nvidia: false }];
  }
  function cfg() {
    const i = set().activeDisplay;
    return set().displays[i] || { on: true, preset: 'stock', ...NEUTRAL };
  }

  // ---------- sending ----------

  function mergeLocal(patch) {
    const s = set();
    for (const k of Object.keys(patch)) {
      if (Array.isArray(patch[k])) s[k] = patch[k];
      else if (patch[k] && typeof patch[k] === 'object') s[k] = Object.assign({}, s[k], patch[k]);
      else s[k] = patch[k];
    }
  }
  function send(patch) {
    api.set(patch).then((st) => { if (st) { S.status = st.status; if (ui.page === 'display' || ui.page === 'binds') renderStatusOnly(); } });
  }
  function update(patch, rerender = true) {
    mergeLocal(patch);
    send(patch);
    if (rerender) render();
  }
  let pending = null, timer = null;
  function sendSoon(patch) {
    pending = Object.assign(pending || {}, patch);
    if (timer) return;
    timer = setTimeout(() => { const p = pending; pending = null; timer = null; send(p); }, 45);
  }
  function setDisplayValues(values, rerender = true) {
    const s = set();
    const list = s.displays.slice();
    const i = s.activeDisplay;
    list[i] = Object.assign({}, list[i] || { on: true, ...NEUTRAL }, values);
    mergeLocal({ displays: list });
    sendSoon({ displays: list });
    if (rerender) render();
  }

  // ---------- page parts ----------

  function statusLine() {
    const st = S.status || {};
    const mon = monitors()[set().activeDisplay] || {};
    const parts = [];
    if (st.platform !== 'win32') parts.push('<span>Режим просмотра: драйверы доступны только в Windows</span>');
    else {
      if (st.satPath === 'filter') parts.push(st.filter === 'failed' ? '<span class="warn">Экранный фильтр не включился</span>' : '<span class="ok">Насыщенность и оттенок: экранный фильтр</span>');
      else if (mon.nvidia) parts.push('<span class="ok">Насыщенность и оттенок: драйвер NVIDIA</span>');
      else if (st.amd) parts.push('<span class="ok">Насыщенность и оттенок: драйвер AMD</span>');
      else parts.push('<span>Драйвер не управляет насыщенностью этого монитора</span>');
      if (mon.gamma === 'ok') parts.push('<span class="ok">RGB, гамма, яркость: применены</span>');
      else if (mon.gamma === 'limited') parts.push('<span class="warn">Windows ослабил RGB/гамму: значения слишком далеко от стандарта</span>');
      else if (mon.gamma === 'failed') parts.push('<span class="warn">Windows не принял RGB/гамму</span>');
    }
    return `<div class="status" id="statusLine">${parts.join('')}</div>`;
  }
  function renderStatusOnly() {
    const el = document.getElementById('statusLine');
    if (el) el.outerHTML = statusLine();
  }

  function sceneHtml(sc) {
    const blocks = sc.blocks.map(([f, h, c]) => `<div style="position:relative;flex:${f};height:${h}%;background:${c};border-radius:${sc.radius}"><div style="position:absolute;left:18%;right:18%;top:16%;height:14%;background:${sc.win}"></div><div style="position:absolute;left:18%;right:18%;top:44%;height:14%;background:${sc.win}"></div></div>`).join('');
    return `<div class="scene" style="position:absolute;inset:0">
      <div style="inset:0;background:${sc.sky}"></div>
      <div style="right:14%;top:14%;width:56px;height:56px;border-radius:50%;background:${sc.sun}"></div>
      <div style="left:0;right:0;bottom:30%;height:30%;background:${sc.hills};clip-path:polygon(0 60%,18% 20%,34% 55%,52% 10%,70% 50%,86% 25%,100% 45%,100% 100%,0 100%)"></div>
      <div style="left:4%;right:4%;bottom:30%;height:46%;display:flex;align-items:flex-end;gap:2%">${blocks}</div>
      <div style="left:0;right:0;bottom:0;height:30%;background:${sc.ground}"></div>
      <div style="left:0;right:0;bottom:10%;height:8%;background:${sc.road}"></div>
      <div style="left:46%;bottom:14%;width:18px;height:64px;border-radius:9px 9px 3px 3px;background:${sc.figure}"></div>
      <div style="left:calc(46% + 1px);bottom:calc(14% + 66px);width:16px;height:16px;border-radius:50%;background:#E9C7A4"></div>
    </div>`;
  }

  function sliderDefs(v) {
    const t = v.temp === 0 ? 'Нейтрально' : (v.temp > 0 ? 'Тепло +' + v.temp : 'Холод ' + v.temp);
    return set().tab === 'tone'
      ? [['bri', 'Яркость', 50, 150, v.bri + '%'], ['con', 'Контраст', 50, 150, v.con + '%'], ['gam', 'Гамма', 50, 160, (v.gam / 100).toFixed(2)]]
      : [['hue', 'Оттенок', -180, 180, v.hue + '°'], ['sat', 'Насыщенность', 0, 300, v.sat + '%'], ['vib', 'Живость', 0, 300, v.vib + '%'],
        ['temp', 'Температура', -50, 50, t], ['r', 'Красный', 0, 200, v.r + '%'], ['g', 'Зелёный', 0, 200, v.g + '%'], ['b', 'Синий', 0, 200, v.b + '%']];
  }
  const sliderHtml = (d, val, input) => `<div class="slider"><div class="top"><label for="sl-${d[0]}">${d[1]}</label><span class="val" id="val-${d[0]}">${esc(d[4])}</span></div><input type="range" id="sl-${d[0]}" min="${d[2]}" max="${d[3]}" step="1" value="${val}" data-input="${input}" data-arg="${d[0]}"></div>`;

  function presetName(id) {
    const p = S.presets.find((x) => x.id === id);
    return p ? p.name : 'Свой профиль';
  }
  function presetTile(p, big) {
    const active = cfg().preset === p.id;
    const sc = SCENES[set().game] || SCENES.robrun;
    return `<button type="button" class="tile${active ? ' active' : ''}" aria-pressed="${active}" data-act="applyPreset" data-arg="${p.id}">
      <span class="thumb" style="height:${big ? 110 : 52}px;background:${sc.thumb};filter:${cssFor(p.v)}"></span>
      ${big ? `<span class="between" style="padding:0 4px"><span class="name" style="padding:0">${esc(p.name)}</span><span class="small muted">Насыщ. ${p.v.sat}%</span></span><span class="desc">${esc(p.desc)}</span>` : `<span class="name small">${esc(p.name)}</span>`}
    </button>`;
  }

  // ---------- pages ----------

  const PAGES = {};

  PAGES.display = () => {
    const s = set(), v = cfg(), mons = monitors();
    const sc = SCENES[s.game] || SCENES.robrun;
    const on = v.on !== false;
    const dispItems = mons.map((m, i) => [i, 'Дисплей ' + (i + 1)]);
    return `
    <section class="card head">
      <div>
        <h1>Цвет дисплея</h1>
        <div class="hstack" style="margin-top:10px">
          <span class="badge${on ? ' on fill' : ''}">${on ? 'ВКЛ' : 'ВЫКЛ'}</span>
          <span class="muted">${esc(presetName(v.preset))} на дисплее ${s.activeDisplay + 1}${mons[s.activeDisplay] && mons[s.activeDisplay].width ? ` · ${mons[s.activeDisplay].width}×${mons[s.activeDisplay].height}` : ''}</span>
        </div>
      </div>
      <div class="hstack">
        ${seg('Выбор дисплея', dispItems, 'pickDisplay', s.activeDisplay)}
        ${sw(on, 'toggleDisplay', 'Включить цветовой профиль', true)}
      </div>
    </section>
    ${statusLine()}
    <div class="row">
      <section class="card">
        <div class="between"><h2>Настройка</h2>${seg('Режим', [['color', 'Цвет'], ['tone', 'Тон']], 'pickTab', s.tab)}</div>
        <p class="note">Двойной клик по ползунку возвращает его к стандартному значению.</p>
        ${sliderDefs(v).map((d) => sliderHtml(d, v[d[0]], 'colorSlider')).join('')}
        <div class="between"><span class="small" style="font-weight:600">Насыщенность через</span>${seg('Способ насыщенности', [['auto', 'Авто'], ['driver', 'Драйвер'], ['filter', 'Экранный фильтр']], 'satMode', s.app.satMode || 'auto')}</div>
        <p class="note">${{ auto: 'Авто: драйвер NVIDIA/AMD, если он есть, иначе экранный фильтр.', driver: 'Драйвер: как в панели NVIDIA/AMD, работает и в полноэкранных играх. Сильнее максимума драйвера не бывает.', filter: 'Экранный фильтр: работает на любой видеокарте, бывает сильнее драйвера и выглядит точно как превью. Один на все мониторы (берёт настройки дисплея 1), в эксклюзивном полноэкранном режиме игры не действует.' }[s.app.satMode || 'auto']}</p>
        <label class="check"><input type="checkbox" ${s.app.startWin ? 'checked' : ''} data-change="startWin"><span>Запускать вместе с Windows</span></label>
        <p class="note">RGB, температура, яркость, контраст и гамма меняются через гамма-таблицу Windows. В файлы и память игр программа не вмешивается.</p>
        <button type="button" class="btn" style="margin-top:auto" data-act="resetAll">Сбросить к стандарту</button>
      </section>
      <section class="card wide">
        <div class="between">
          <div class="hstack"><h2>Превью</h2>${seg('Сцена', [['robrun', SCENES.robrun.name], ['rust', SCENES.rust.name]], 'pickGame', s.game)}</div>
          <span class="note">Тяните разделитель, чтобы сравнить</span>
        </div>
        <div class="preview">
          <div class="layer">${sceneHtml(sc)}</div>
          <div class="layer" id="afterLayer" style="clip-path:inset(0 0 0 ${ui.split}%);filter:${on ? `url(#lmFilter) brightness(${v.bri / 100}) contrast(${v.con / 100})` : 'none'}">${sceneHtml(sc)}</div>
          <span class="tag" style="left:12px;background:rgba(10,13,18,.8)">ДО</span>
          <span class="tag fill" style="right:12px;color:var(--on-accent)">ПОСЛЕ</span>
          <div class="divider" id="divider" style="left:${ui.split}%"></div>
          <div class="knob" id="knob" style="left:${ui.split}%"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0A0D12" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 7 L4 12 L9 17 M15 7 L20 12 L15 17"/></svg></div>
          <input type="range" min="0" max="100" value="${ui.split}" aria-label="Сравнение до и после" data-input="split">
        </div>
        <div class="between"><h3>Пресеты</h3><button type="button" class="btn small" data-act="go" data-arg="presets">Все пресеты</button></div>
        <div class="grid" style="--min:120px">${S.presets.filter((p) => ['stock', 'neon', 'golden', 'ultra'].includes(p.id)).map((p) => presetTile(p, false)).join('')}</div>
      </section>
    </div>`;
  };

  PAGES.presets = () => `
    <section class="card"><h1>Пресеты</h1><p class="muted">Готовые цветовые профили. Нажмите, чтобы применить к дисплею ${set().activeDisplay + 1}.</p></section>
    <div class="grid" style="--min:220px">${S.presets.map((p) => presetTile(p, true)).join('')}</div>`;

  PAGES.ai = () => {
    const goals = [['visibility', 'Видимость', 'Противники и предметы заметнее'], ['comfort', 'Комфорт', 'Мягкие цвета для долгих сессий'], ['night', 'Тёмные карты', 'Светлее тени и ночь']];
    const r = ui.ai;
    const pct = (x) => Math.round(x * 100) + '%';
    return `
    <section class="card">
      <h1>Lumora AI</h1>
      <p class="muted" style="max-width:640px">Запустите игру на дисплее ${set().activeDisplay + 1} и нажмите «Проанализировать экран». Окно Lumora свернётся на 3 секунды: за это время переключитесь в игру. Lumora снимет кадр, измерит яркость, насыщенность и долю тёмных участков и подберёт настройки под выбранную цель. Кадр никуда не отправляется.</p>
      <div class="hstack">${goals.map((g) => `<button type="button" class="tile${ui.aiGoal === g[0] ? ' active' : ''}" style="flex:1 1 180px;padding:14px" aria-pressed="${ui.aiGoal === g[0]}" data-act="aiGoal" data-arg="${g[0]}"><span class="name" style="padding:0">${g[1]}</span><span class="small muted">${g[2]}</span></button>`).join('')}</div>
      <div class="hstack"><button type="button" class="btn primary fill" data-act="runAi" ${ui.aiBusy ? 'disabled' : ''}>${ui.aiBusy ? 'Переключитесь в игру…' : (r ? 'Проанализировать снова' : 'Проанализировать экран')}</button>${ui.aiError ? `<span class="warn">${esc(ui.aiError)}</span>` : ''}</div>
    </section>
    ${r ? `<section class="card" style="border-color:var(--accent);flex-direction:row;flex-wrap:wrap;align-items:center;gap:20px">
      <img src="${r.thumb}" alt="Снятый кадр" style="flex:1 1 240px;max-width:360px;height:auto;align-self:center;border-radius:12px;border:1px solid var(--line)">
      <div style="flex:2 1 320px;display:flex;flex-direction:column;gap:8px">
        <span class="small ink" style="font-weight:700;letter-spacing:.12em;color:var(--accent)">РЕЗУЛЬТАТ</span>
        <span class="muted">Яркость кадра ${pct(r.L)}, насыщенность ${pct(r.S)}, тёмных участков ${pct(r.D)}.</span>
        <span style="font-family:Unbounded,sans-serif;font-size:17px;font-weight:600">Насыщенность ${r.v.sat}%, живость ${r.v.vib}%, контраст ${r.v.con}%, гамма ${(r.v.gam / 100).toFixed(2)}, температура ${r.v.temp}</span>
        <div class="hstack" style="margin-top:6px"><button type="button" class="btn primary fill" data-act="applyAi">Применить к дисплею ${set().activeDisplay + 1}</button></div>
      </div></section>` : ''}`;
  };

  function chArms(ch) {
    const L = ch.len, T = ch.thick, G = ch.gap, sh = ch.outline ? '0 0 0 1px rgba(0,0,0,.85)' : 'none';
    const box = (l, t, w, h, extra = '') => `<div style="left:${l}px;top:${t}px;width:${w}px;height:${h}px;background:${ch.color};box-shadow:${sh};${extra}"></div>`;
    let out = '';
    if (ch.type === 'cross' || ch.type === 'tshape') {
      out += box(G, -T / 2, L, T) + box(-G - L, -T / 2, L, T) + box(-T / 2, G, T, L);
      if (ch.type === 'cross') out += box(-T / 2, -G - L, T, L);
    }
    if (ch.type === 'circle') { const R = G + L; out += `<div style="left:${-R}px;top:${-R}px;width:${R * 2}px;height:${R * 2}px;box-sizing:border-box;border-radius:50%;border:${T}px solid ${ch.color};box-shadow:${sh}"></div>`; }
    if (ch.dot || ch.type === 'dot') { const d = ch.type === 'dot' ? Math.max(T + 2, 4) : T; out += box(-d / 2, -d / 2, d, d, ch.type === 'dot' ? 'border-radius:50%' : ''); }
    return out;
  }
  function chCode(ch) { return 'LM-CH-' + [ch.type.toUpperCase(), ch.color.slice(1), ch.len, ch.thick, ch.gap, ch.op, ch.outline ? 1 : 0, ch.dot ? 1 : 0].join('-'); }

  PAGES.crosshair = () => {
    const s = set(), ch = s.ch, sc = SCENES[s.game] || SCENES.robrun, mons = monitors();
    const defs = [['len', 'Длина', 1, 20, ch.len + ' px'], ['thick', 'Толщина', 1, 6, ch.thick + ' px'], ['gap', 'Зазор', 0, 12, ch.gap + ' px'], ['op', 'Непрозрачность', 20, 100, ch.op + '%']];
    return `
    <section class="card head">
      <div><h1>Прицел</h1><p class="muted" style="margin-top:8px">Оверлей поверх игр в оконном и безрамочном режиме. В эксклюзивном полноэкранном режиме Windows не показывает поверх игры другие окна.</p></div>
      <div class="hstack">${mons.length > 1 ? seg('Дисплей прицела', mons.map((m, i) => [i, 'Дисплей ' + (i + 1)]), 'chDisplay', ch.display) : ''}${sw(ch.on, 'toggleCh', 'Показывать прицел', true)}</div>
    </section>
    <div class="row">
      <section class="card">
        <h2>Форма</h2>
        <div class="grid" style="--min:70px">${[['cross', 'Крест'], ['dot', 'Точка'], ['circle', 'Круг'], ['tshape', 'T']].map((c) => `<button type="button" class="tile${ch.type === c[0] ? ' active' : ''}" style="min-height:44px;align-items:center;justify-content:center;font-weight:600" aria-pressed="${ch.type === c[0]}" data-act="chType" data-arg="${c[0]}">${c[1]}</button>`).join('')}</div>
        <h3>Цвет</h3>
        <div class="hstack">${CH_COLORS.map((c) => `<button type="button" class="swatch${ch.color === c[0] ? ' active' : ''}" style="background:${c[0]}" aria-label="${c[1]}" aria-pressed="${ch.color === c[0]}" data-act="chColor" data-arg="${c[0]}"></button>`).join('')}</div>
        ${defs.map((d) => sliderHtml(d, ch[d[0]], 'chSlider')).join('')}
        <div class="hstack" style="gap:18px">
          <label class="check"><input type="checkbox" ${ch.outline ? 'checked' : ''} data-change="chOutline"><span>Обводка</span></label>
          <label class="check"><input type="checkbox" ${ch.dot ? 'checked' : ''} data-change="chDot"><span>Точка в центре</span></label>
        </div>
      </section>
      <section class="card wide">
        <div class="between"><h2>Превью</h2><span class="note">Увеличено в 2 раза</span></div>
        <div class="chbox" style="background:${sc.thumb}"><div class="center" id="chCenter" style="opacity:${ch.op / 100}">${chArms(ch)}</div></div>
        <div class="hstack">
          <label for="chCode" class="small" style="font-weight:600">Код прицела</label>
          <input id="chCode" class="field mono" style="flex:1 1 200px;min-width:0;min-height:40px" readonly value="${esc(chCode(ch))}">
          <button type="button" class="btn small primary fill" data-act="copy" data-arg="ch">${ui.copied === 'ch' ? 'Скопировано' : 'Копировать'}</button>
        </div>
        <div class="hstack">
          <label for="chImport" class="small" style="font-weight:600">Вставить код</label>
          <input id="chImport" class="field mono" style="flex:1 1 200px;min-width:0;min-height:40px" placeholder="LM-CH-…" data-input="chImport" value="${esc(ui.chImport || '')}">
          <button type="button" class="btn small" data-act="chImport">Применить</button>
        </div>
      </section>
    </div>`;
  };

  // Crosshair Eraser preview: a stand-in game crosshair, cut where the patch covers it.
  function wipePreview() {
    const s = set(), w = s.wipe, ch = s.ch;
    const hx = w.x - w.w / 2, hy = w.y - w.h / 2;
    const hole = w.shape === 'circle'
      ? `<ellipse cx="${w.x}" cy="${w.y}" rx="${w.w / 2}" ry="${w.h / 2}" fill="#000"/>`
      : `<rect x="${hx}" y="${hy}" width="${w.w}" height="${w.h}" fill="#000"/>`;
    const radius = w.shape === 'circle' ? 'border-radius:50%;' : '';
    return `
      <svg style="position:absolute;left:-80px;top:-80px;overflow:visible" width="160" height="160" viewBox="-80 -80 160 160" aria-hidden="true">
        <defs><mask id="wipeMask" maskUnits="userSpaceOnUse" x="-80" y="-80" width="160" height="160"><rect x="-80" y="-80" width="160" height="160" fill="#fff"/>${w.on && w.fill === 'auto' ? hole : ''}</mask></defs>
        <g mask="url(#wipeMask)" stroke="#fff" stroke-width="1.6" stroke-linecap="square" fill="#fff" style="filter:drop-shadow(0 0 1px rgba(0,0,0,.8))">
          <path d="M-12 0h7M5 0h7M0 -12v7M0 5v7"/><circle r="1.2" stroke="none"/>
        </g>
      </svg>
      ${w.on && w.fill === 'color' ? `<div style="left:${hx}px;top:${hy}px;width:${w.w}px;height:${w.h}px;background:${w.color};${radius}"></div>` : ''}
      ${w.frame ? `<div style="left:${hx}px;top:${hy}px;width:${w.w}px;height:${w.h}px;box-sizing:border-box;border:.5px dashed #FF3BD4;${radius}"></div>` : ''}
      ${ch.on ? `<div style="left:0;top:0;opacity:${ch.op / 100}">${chArms(ch)}</div>` : ''}`;
  }

  function wipeStatusLine() {
    const st = S.status || {}, ws = st.wipe || {}, w = set().wipe;
    let html = '';
    if (st.platform !== 'win32') html = '<span>Режим просмотра: стирание работает только в Windows</span>';
    else if (!w.on) html = '<span>Выключено</span>';
    else {
      if (w.fill === 'auto') {
        if (ws.grab === 'failed') html += '<span class="warn">Не получается снять область экрана. Так бывает на защищённом экране Windows (UAC) или в эксклюзивном полноэкранном режиме</span>';
        else html += `<span class="ok">Работает: заплатка подстраивается под фон ${w.fps} раз в секунду</span>`;
      } else html += '<span class="ok">Работает: заплатка своего цвета</span>';
      if (ws.exclude === 'unsupported') html += '<span class="warn">Эта версия Windows не умеет прятать оверлей от захвата экрана (нужна Windows 10 версии 2004 или новее). Если прицел Lumora заходит за рамку, заплатка может брать его цвет</span>';
    }
    return `<div class="status" id="wipeStatus">${html}</div>`;
  }

  PAGES.wipe = () => {
    const s = set(), w = s.wipe, ch = s.ch, sc = SCENES[s.game] || SCENES.robrun, key = s.binds.wipe;
    const area = [['w', 'Ширина', 4, 120, w.w + ' px'], ['h', 'Высота', 4, 120, w.h + ' px'], ['x', 'Сдвиг вправо', -60, 60, w.x + ' px'], ['y', 'Сдвиг вниз', -60, 60, w.y + ' px']];
    return `
    <section class="card head">
      <div><h1>Стереть прицел игры</h1><p class="muted" style="margin-top:8px;max-width:640px">Crosshair Eraser. Закрывает прицел самой игры маленькой заплаткой в цвет фона, и на экране остаётся только ваш прицел Lumora. Заплатка рисуется пикселями вокруг себя и обновляется вместе с картинкой. В файлы и память игры Lumora не вмешивается.</p></div>
      <div class="hstack">${sw(w.on, 'toggleWipe', 'Стирать прицел игры', true)}</div>
    </section>
    ${wipeStatusLine()}
    <div class="row">
      <section class="card">
        <h2>Область</h2>
        <p class="note">Прицел игры должен целиком помещаться внутри. Размеры указаны для масштаба Windows 100%.</p>
        ${area.map((d) => sliderHtml(d, w[d[0]], 'wipeSlider')).join('')}
        <div class="between"><span class="small" style="font-weight:600">Форма</span>${seg('Форма заплатки', [['square', 'Квадрат'], ['circle', 'Круг']], 'wipeShape', w.shape)}</div>
        <div class="between"><span><span class="small" style="font-weight:600">Рамка для настройки</span><br><span class="note">Розовый пунктир на экране, чтобы подогнать область</span></span>${sw(w.frame, 'wipeToggle', 'Рамка для настройки', false, 'frame')}</div>
      </section>
      <section class="card wide">
        <div class="between"><h2>Превью</h2><span class="note">Белый крест — условный прицел игры, увеличено в 2 раза</span></div>
        <div class="chbox" style="background:${sc.thumb}"><div class="center" id="wipePreview">${wipePreview()}</div></div>
        ${ch.on ? '' : '<div class="hstack"><span class="note">Свой прицел Lumora сейчас выключен.</span><button type="button" class="btn small primary fill" data-act="toggleCh">Включить прицел</button><button type="button" class="btn small" data-act="go" data-arg="crosshair">Настроить</button></div>'}
      </section>
    </div>
    <section class="card list" style="gap:0;padding-top:6px;padding-bottom:6px">
      <div class="item"><div><div class="t">Заливка</div><div class="d">«Под фон» берёт цвета вокруг заплатки. «Свой цвет» — сплошная заливка без захвата экрана</div></div>${seg('Заливка', [['auto', 'Под фон'], ['color', 'Свой цвет']], 'wipeFill', w.fill)}</div>
      ${w.fill === 'color' ? `<div class="item"><div><div class="t">Цвет заплатки</div></div><div class="hstack">${WIPE_COLORS.map((c) => `<button type="button" class="swatch${w.color === c[0] ? ' active' : ''}" style="background:${c[0]}" aria-label="${c[1]}" aria-pressed="${w.color === c[0]}" data-act="wipeColor" data-arg="${c[0]}"></button>`).join('')}<input type="color" value="${esc(w.color)}" data-change="wipeColor" aria-label="Свой цвет" style="width:40px;height:32px;border:0;background:none;padding:0"></div></div>` : ''}
      ${w.fill === 'auto' ? `<div class="item"><div><div class="t">Частота обновления</div><div class="d">Чем выше, тем точнее заплатка в движении, но больше нагрузка на процессор</div></div>${seg('Частота', [[15, '15 к/с'], [30, '30 к/с'], [60, '60 к/с']], 'wipeFps', w.fps)}</div>` : ''}
      <div class="item"><div><div class="t">Скрывать вместе с прицелом Lumora</div><div class="d">При прицеливании, в меню или по клавише — как в разделе «Скрытие прицела». Тогда заплатка не мешает оптике и меню игры</div></div>${sw(w.follow, 'wipeToggle', 'Скрывать вместе с прицелом Lumora', false, 'follow')}</div>
      <div class="item"><div><div class="t">Горячая клавиша</div><div class="d">Включает и выключает стирание прямо в игре</div></div><div class="hstack"><kbd>${esc(key || 'нет')}</kbd><button type="button" class="btn small" data-act="go" data-arg="binds">Изменить</button></div></div>
    </section>
    <section class="card"><h2>Как настроить</h2>
      <ol class="note" style="line-height:1.7;margin:0;padding-left:20px">
        <li>Включите стирание и «Рамку для настройки».</li>
        <li>Зайдите в игру. Ползунками «Ширина» и «Высота» подгоните рамку так, чтобы прицел игры был целиком внутри, с запасом в пару пикселей. Если прицел игры не ровно по центру, двигайте рамку сдвигом.</li>
        <li>Если прицел игры расходится при беге или стрельбе, сделайте рамку под самый широкий вид или выберите форму «Круг».</li>
        <li>Выключите рамку. Готово: виден только прицел Lumora.</li>
      </ol>
      <p class="note" style="margin-top:10px;line-height:1.6">Работает в оконном и безрамочном режимах игры: в эксклюзивном полноэкранном режиме Windows ничего не показывает поверх игры. Пока стирание включено, оверлей Lumora не попадает на скриншоты и в записи (OBS, Xbox Game Bar), иначе он мешал бы брать цвет фона.</p>
    </section>`;
  };

  PAGES.eraser = () => {
    const e = set().eraser;
    const rows = [
      ['rmb', 'Скрывать при прицеливании', 'Пока зажата правая кнопка мыши'],
      ['menu', 'Скрывать, когда виден курсор', 'Меню, инвентарь, карта. На рабочем столе прицел тоже будет скрыт'],
      ['key', 'Скрывать по своей клавише', 'Сейчас: ' + e.keyName + '. Меняется в разделе «Клавиши»']
    ];
    return `
    <section class="card"><h1>Скрытие прицела</h1><p class="muted" style="max-width:640px">Временно убирает оверлей Lumora, когда он мешает: пока вы смотрите в оптику оружия или открыли меню.</p></section>
    <section class="card list" style="gap:0;padding-top:6px;padding-bottom:6px">
      ${rows.map((r) => `<div class="item"><div><div class="t">${r[1]}</div><div class="d">${esc(r[2])}</div></div>${sw(e[r[0]], 'eraserToggle', r[1], false, r[0])}</div>`).join('')}
      <div class="item"><div><div class="t">Режим клавиши</div><div class="d">Как срабатывает своя клавиша</div></div>${seg('Режим клавиши', [['hold', 'Удерживать'], ['toggle', 'Переключать']], 'eraserMode', e.mode)}</div>
    </section>`;
  };

  PAGES.reticle = () => `
    <section class="card"><h1>Сетка</h1><p class="muted">Дополнительная разметка в центре экрана. Показывается вместе с прицелом.</p></section>
    <div class="grid">${RETICLES.map((r) => `<button type="button" class="tile${set().reticle === r[0] ? ' active' : ''}" style="padding:12px" aria-pressed="${set().reticle === r[0]}" data-act="reticle" data-arg="${r[0]}">
      <span style="display:flex;align-items:center;justify-content:center;height:130px;border-radius:10px;background:#0A0D12"><svg width="110" height="110" viewBox="0 0 110 110" fill="none" stroke="${set().ch.color}" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="${r[3]}"/></svg></span>
      <span class="name">${r[1]}</span><span class="desc">${r[2]}</span></button>`).join('')}</div>`;

  PAGES.binds = () => {
    const b = set().binds, st = (S.status && S.status.binds) || {};
    const row = (id, label, key, hint) => {
      const listening = ui.listening === id;
      return `<div class="item"><div><div class="t">${label}</div>${hint ? `<div class="d ${hint.cls || ''}">${esc(hint.text)}</div>` : ''}</div>
        <div class="hstack"><kbd class="${listening ? 'listening' : ''}">${listening ? '…' : esc(key || 'нет')}</kbd>
        <button type="button" class="btn small" data-act="listen" data-arg="${id}">${listening ? 'Нажмите клавишу' : 'Изменить'}</button>
        ${key && id !== 'eraser' ? `<button type="button" class="btn small" data-act="clearBind" data-arg="${id}" aria-label="Убрать клавишу">Убрать</button>` : ''}</div></div>`;
    };
    return `
    <section class="card"><h1>Горячие клавиши</h1><p class="muted">Нажмите «Изменить», затем клавишу или сочетание. Esc отменяет. Клавиши работают, даже когда окно Lumora свёрнуто.</p></section>
    <section class="card list" style="gap:0;padding-top:6px;padding-bottom:6px">
      ${BIND_ROWS.map(([id, label]) => row(id, label, b[id], st[id] === 'busy' ? { text: 'Сочетание занято другой программой', cls: 'warn' } : null)).join('')}
      ${row('eraser', 'Клавиша скрытия прицела', set().eraser.keyName, { text: 'Одна клавиша или боковая кнопка мыши (Mouse4, Mouse5)' })}
    </section>`;
  };

  function paletteBlock() {
    const s = set();
    const groups = [['solid', 'ОДНОТОННЫЕ'], ['grad', 'ГРАДИЕНТЫ'], ['anim', 'ПЕРЕЛИВАЮЩИЕСЯ']];
    return `
    <section class="card" style="gap:18px">
      <div class="between" style="align-items:flex-start">
        <div><h2>Цвет интерфейса</h2><p class="note" style="margin-top:6px">Сейчас: ${esc(palette().name)}</p></div>
        <div class="hstack" style="gap:14px"><span class="small" style="font-weight:600">Скорость</span>${seg('Скорость анимации', [['slow', 'Медленно'], ['normal', 'Обычно'], ['fast', 'Быстро']], 'speed', s.ui.speed)}
        <span class="small" style="font-weight:600">Анимация</span>${sw(s.ui.animOn, 'toggleAnim', 'Анимация цветов')}</div>
      </div>
      ${groups.map(([g, title]) => `<div><h3 class="small" style="margin-bottom:10px;letter-spacing:.1em;color:var(--muted)">${title}</h3>
        <div class="grid" style="--min:150px;gap:10px">${PALETTES.filter((p) => p.group === g).map((p) => `<button type="button" class="pal${s.ui.theme === p.id ? ' active' : ''}" aria-pressed="${s.ui.theme === p.id}" data-act="theme" data-arg="${p.id}"><span class="sw${p.group === 'anim' ? ' anim' : ''}" style="background:${fillOf(p)}"></span><span>${p.name}${p.group === 'anim' ? '<small>Переливается</small>' : ''}</span></button>`).join('')}</div></div>`).join('')}
    </section>`;
  }

  PAGES.theme = () => `
    <section class="card"><h1>Оформление</h1><p class="muted">Цвет акцента и фона приложения.</p></section>
    ${paletteBlock()}
    <section class="card"><h3>Фон</h3><div class="hstack">${[['#07090D', 'Графит'], ['#080A18', 'Полночь'], ['#0D0B0A', 'Уголь']].map((c) => `<button type="button" class="pal${set().ui.bg === c[0] ? ' active' : ''}" aria-pressed="${set().ui.bg === c[0]}" data-act="bg" data-arg="${c[0]}"><span class="sw" style="background:${c[0]};border:1px solid #2A3442"></span><span>${c[1]}</span></button>`).join('')}</div></section>`;

  function shareCode() {
    const v = cfg();
    return 'LM1-' + [v.hue, v.sat, v.vib, v.temp, v.r, v.g, v.b, v.bri, v.con, v.gam].join('.');
  }

  PAGES.community = () => `
    <section class="card"><h1>Сообщество</h1><p class="muted">Делитесь настройками с друзьями и берите чужие одним кодом.</p></section>
    <div class="row">
      <section class="card"><h2>Поделиться пресетом</h2><p class="note">Код текущих настроек цвета дисплея ${set().activeDisplay + 1}.</p>
        <label for="shareCode" class="small" style="font-weight:600">Код</label>
        <input id="shareCode" class="field mono" readonly value="${esc(shareCode())}">
        <button type="button" class="btn primary fill" data-act="copy" data-arg="share">${ui.copied === 'share' ? 'Скопировано' : 'Копировать код'}</button></section>
      <section class="card"><h2>Импорт пресета</h2><p class="note">Вставьте код, который вам прислали.</p>
        <label for="importCode" class="small" style="font-weight:600">Код пресета</label>
        <input id="importCode" class="field mono" placeholder="LM1-…" value="${esc(ui.importCode)}" data-input="importCode">
        <button type="button" class="btn" data-act="doImport">Применить код</button>
        <span role="status" class="small" style="color:${ui.importOk ? 'var(--accent)' : '#FF8A9B'}">${esc(ui.importMsg)}</span></section>
    </div>
    <section class="card head"><span style="font-weight:600">Наши каналы</span><div class="hstack"><span class="btn" style="display:inline-flex;align-items:center">Discord [ССЫЛКА]</span><span class="btn" style="display:inline-flex;align-items:center">Telegram [ССЫЛКА]</span></div></section>`;

  PAGES.account = () => {
    const nick = set().profile.nick;
    return `
    <section class="card head" style="justify-content:flex-start">
      <span class="avatar fill" style="width:64px;height:64px;font-size:20px;font-family:Unbounded,sans-serif">${esc((nick || 'LM').slice(0, 2).toUpperCase())}</span>
      <div style="flex:1 1 240px;display:flex;flex-direction:column;gap:8px">
        <label for="nick" class="small" style="font-weight:600">Ник</label>
        <input id="nick" class="field" style="max-width:320px" maxlength="24" placeholder="Ваш ник" value="${esc(nick)}" data-input="nick">
        <span class="note">Хранится только на этом компьютере.</span>
      </div>
    </section>
    <div class="row">
      <section class="card"><div class="between"><h2 class="display-font" style="font-size:18px">Free</h2><span style="font-weight:700">Бесплатно</span></div>
        ${['Цвет для всех дисплеев', 'Все пресеты и Lumora AI', 'Прицел, сетки, скрытие прицела'].map((t) => `<div class="hstack" style="color:var(--soft)">${icon('M5 12 L10 17 L19 7', 16).replace('<svg', '<svg class="ink" stroke="var(--accent)"')}<span>${t}</span></div>`).join('')}
        <button type="button" class="btn" disabled style="margin-top:auto">Текущий план</button></section>
      <section class="card" style="border-color:var(--accent)"><div class="between"><h2 class="display-font" style="font-size:18px">Pro</h2><span style="font-weight:700">[ЦЕНА]</span></div>
        ${['[ПРЕИМУЩЕСТВО PRO]', '[ПРЕИМУЩЕСТВО PRO]'].map((t) => `<div class="hstack" style="color:var(--soft)">${icon('M5 12 L10 17 L19 7', 16).replace('<svg', '<svg class="ink" stroke="var(--accent)"')}<span>${t}</span></div>`).join('')}
        <button type="button" class="btn primary fill" disabled style="margin-top:auto">Скоро</button></section>
    </div>`;
  };

  PAGES.settings = () => {
    const a = set().app;
    const rows = [
      ['startWin', 'Запускать вместе с Windows', 'Lumora стартует свёрнутой в трей и сразу применяет цвет'],
      ['tray', 'Сворачивать в трей', 'Крестик прячет окно, а цвет и прицел продолжают работать'],
      ['notify', 'Уведомление при смене пресета', 'Короткое уведомление Windows при нажатии горячих клавиш']
    ];
    return `
    <section class="card"><h1>Настройки</h1></section>
    ${paletteBlock()}
    <section class="card list" style="gap:0;padding-top:6px;padding-bottom:6px">
      ${rows.map((r) => `<div class="item"><div><div class="t">${r[1]}</div><div class="d">${r[2]}</div></div>${sw(a[r[0]], 'appToggle', r[1], false, r[0])}</div>`).join('')}
      <div class="item"><div><div class="t">Мониторы</div><div class="d">Если подключили или отключили монитор, обновите список</div></div><button type="button" class="btn small" data-act="refreshDisplays">Обновить</button></div>
    </section>`;
  };

  PAGES.about = () => `
    <section class="card" style="align-items:center;text-align:center;padding:32px 22px">
      ${logo(72)}
      <h1 style="letter-spacing:.08em;font-size:26px">LUMORA</h1>
      <p class="muted">Версия ${esc(S.version)}</p>
      <p style="max-width:560px;color:var(--soft)">Цвет и прицел для любой игры. Насыщенность и оттенок Lumora меняет через драйвер NVIDIA или AMD, RGB, гамму, яркость и контраст через гамма-таблицу Windows. Прицел рисуется отдельным прозрачным окном поверх экрана. В файлы и память игр программа не вмешивается.</p>
      <p class="note" style="max-width:560px">При выходе из программы все цвета возвращаются к тем, что были до запуска.</p>
    </section>`;

  PAGES.legal = () => `
    <section class="card"><h1>Документы</h1>
      <div><h3>Лицензионное соглашение</h3><p class="muted">[ТЕКСТ СОГЛАШЕНИЯ]</p></div>
      <div><h3>Политика конфиденциальности</h3><p class="muted">Lumora не отправляет данные в интернет. Настройки хранятся в папке профиля Windows. [ДОПОЛНИТЕ ТЕКСТ]</p></div>
      <div><h3>Сторонние компоненты</h3><p class="muted">Electron (MIT), Koffi (MIT), шрифты Inter и Unbounded (SIL Open Font License).</p></div>
    </section>`;


  // ---------- boost & potato ----------

  function boostStatusHtml() {
    const b = (S.status && S.status.boost) || {};
    const games = set().boost.games;
    const parts = [];
    if (S.status.platform !== 'win32') parts.push('<span>Работает только в Windows</span>');
    else if (b.running && b.running.length) parts.push(`<span class="ok">Игра запущена: ${esc(b.running.join(', '))} · буст активен</span>`);
    else parts.push(`<span>${games.length ? 'Ожидание игры' : 'Добавьте игру, чтобы буст включался сам'}</span>`);
    if (b.power === 'unavailable') parts.push('<span class="warn">Схемы «Высокая производительность» на этом ПК нет</span>');
    if (b.power === 'failed') parts.push('<span class="warn">Windows не дал сменить схему питания</span>');
    if (b.priority === 'refused') parts.push('<span class="warn">Игра не разрешила сменить приоритет (защита от читов)</span>');
    if (b.res === 'failed') parts.push('<span class="warn">Монитор не принял выбранное разрешение</span>');
    if (b.res === 'ok') parts.push('<span class="ok">Потато-разрешение включено</span>');
    return `<div class="status" id="boostStatus">${parts.join('')}</div>`;
  }

  PAGES.boost = () => {
    const b = set().boost;
    const item = (k, t, d, extra = '') => `<div class="item"><div style="flex:1 1 320px"><div class="t">${t}</div><div class="d">${d}</div></div><div class="hstack">${extra}${sw(b[k], 'boostToggle', t, false, k)}</div></div>`;
    return `
    <section class="card"><h1>Буст FPS</h1><p class="muted" style="max-width:680px">Добавьте свои игры. Когда одна из них запущена, Lumora переводит Windows в режим максимальной производительности, а после выхода из игры всё возвращает. Файлы и память игр не затрагиваются.</p>${boostStatusHtml()}</section>
    <section class="card">
      <div class="between"><h2>Игры</h2><div class="hstack"><button type="button" class="btn small" data-act="showApps">${ui.apps ? 'Обновить список' : 'Выбрать из запущенных'}</button><button type="button" class="btn small" data-act="pickExe">Указать .exe</button></div></div>
      <div class="list">${b.games.length ? b.games.map((g, i) => `<div class="item"><div style="min-width:0"><div class="t">${esc(g.name)}</div><div class="d mono" style="word-break:break-all">${esc(g.path)}</div></div><button type="button" class="btn small" data-act="removeGame" data-arg="${i}">Убрать</button></div>`).join('') : '<p class="note">Пока пусто. Запустите игру и нажмите «Выбрать из запущенных» или укажите её .exe.</p>'}</div>
      ${ui.apps ? `<div class="card" style="background:var(--side);padding:14px;gap:6px"><h3>Запущенные программы</h3>${ui.apps.length ? ui.apps.map((a, i) => `<div class="between"><div style="min-width:0"><div style="font-weight:600">${esc(a.name)}</div><div class="small muted mono" style="word-break:break-all">${esc(a.path)}</div></div><button type="button" class="btn small" data-act="addApp" data-arg="${i}">Добавить</button></div>`).join('') : '<p class="note">Окон программ не найдено.</p>'}</div>` : ''}
    </section>
    <section class="card list" style="gap:0;padding-top:14px;padding-bottom:6px">
      <h2 style="margin-bottom:4px">Пока игра запущена</h2>
      ${item('autoPower', 'Схема питания «Высокая производительность»', 'Процессор и видеокарта не сбрасывают частоты. После игры вернётся ваша обычная схема.')}
      ${item('autoPriority', 'Высокий приоритет игры', 'Windows отдаёт игре больше процессорного времени, чем фоновым программам.', seg('Приоритет', [['above', 'Выше среднего'], ['high', 'Высокий']], 'boostPriority', b.priority))}
    </section>
    <section class="card list" style="gap:0;padding-top:14px;padding-bottom:6px">
      <h2 style="margin-bottom:4px">Настройки Windows</h2>
      ${item('gameMode', 'Игровой режим Windows', 'Windows не ставит обновления и не запускает фоновые задачи во время игры.')}
      ${item('noDvr', 'Отключить фоновую запись Xbox Game Bar', 'Запись последних минут игры постоянно тратит ресурсы видеокарты.')}
      ${item('gpuPref', 'Мощная видеокарта для игр', 'Для ноутбуков с двумя видеокартами: добавленные игры всегда запускаются на дискретной.')}
      <p class="note" style="padding:12px 0">Эти три настройки сохраняются в Windows. Выключите переключатель, чтобы вернуть прежние значения.</p>
    </section>`;
  };

  PAGES.potato = () => {
    const p = set().potato, mons = monitors();
    const m = ui.modes;
    const list = m && m.list.length ? m.list : [{ width: 1920, height: 1080 }, { width: 1600, height: 900 }, { width: 1366, height: 768 }, { width: 1280, height: 720 }, { width: 1024, height: 768 }];
    const cur = m && m.current;
    const val = p.width + 'x' + p.height;
    const opts = list.map((r) => { const k = r.width + 'x' + r.height; const pct = cur && cur.width ? ` · ${Math.round((r.width * r.height) / (cur.width * cur.height) * 100)}% пикселей` : ''; return `<option value="${k}" ${k === val ? 'selected' : ''}>${r.width} × ${r.height}${cur && cur.width === r.width && cur.height === r.height ? ' (сейчас)' : pct}</option>`; }).join('');
    const item = (k, t, d) => `<div class="item"><div style="flex:1 1 320px"><div class="t">${t}</div><div class="d">${d}</div></div>${sw(p[k], 'potatoToggle', t, false, k)}</div>`;
    const u = ui.unity;
    return `
    <section class="card"><h1>Потато-графика</h1><p class="muted" style="max-width:680px">Максимум FPS ценой картинки: меньше разрешение и самое низкое качество графики. Всё возвращается одной кнопкой.</p>${boostStatusHtml()}</section>
    <section class="card list" style="gap:0;padding-top:14px;padding-bottom:6px">
      <div class="between" style="margin-bottom:8px"><h2>Низкое разрешение</h2>${mons.length > 1 ? seg('Монитор', mons.map((x, i) => [i, 'Дисплей ' + (i + 1)]), 'potatoDisplay', p.display) : ''}</div>
      <div class="item"><div><label for="potatoRes" class="t">Разрешение</label><div class="d">Чем меньше пикселей, тем выше FPS</div></div><select id="potatoRes" class="field" data-change="potatoRes">${opts}</select></div>
      ${item('resOn', 'Включить сейчас', 'Разрешение меняется сразу и держится, пока переключатель включён.')}
      ${item('autoRes', 'Автоматически, пока запущена игра', 'Игры берутся из раздела «Буст FPS».')}
      <p class="note" style="padding:12px 0">Лучше всего работает, когда в игре стоит безрамочный оконный режим: игра рисует меньше пикселей, а монитор растягивает картинку. При выходе из Lumora разрешение возвращается.</p>
    </section>
    <section class="card">
      <div class="between"><h2>Качество в Unity-играх</h2><button type="button" class="btn small" data-act="unityScan" ${ui.unityBusy ? 'disabled' : ''}>${ui.unityBusy ? 'Ищу…' : (u ? 'Искать снова' : 'Найти игры')}</button></div>
      <p class="note">Lumora находит Unity-игры, которые хранят уровень графики стандартным способом, и ставит им самый низкий. Закройте игру перед изменением: при выходе она перезаписывает настройку. Если игры нет в списке, понизьте графику в её меню.</p>
      ${u ? (u.games.length ? `<div class="list">${u.games.map((g, i) => `<div class="item"><div style="min-width:0"><div class="t">${esc(g.label)}</div><div class="d">Уровень качества: ${g.value}${g.value === 0 ? ' (минимальный)' : ''}</div></div><div class="hstack"><button type="button" class="btn small primary fill" data-act="unityPotato" data-arg="${i}" ${g.value === 0 ? 'disabled' : ''}>Потато</button>${g.backup !== null && g.backup !== undefined ? `<button type="button" class="btn small" data-act="unityRestore" data-arg="${i}">Вернуть (${g.backup})</button>` : ''}</div></div>`).join('')}</div>` : '<p class="muted">Unity-игр со стандартной настройкой качества не найдено.</p>') : ''}
    </section>`;
  };

  // ---------- diagnostics ----------

  const LEVEL = { bad: 'Важно', warn: 'Совет', ok: 'Норма', info: 'Инфо' };
  const ORDER = { bad: 0, warn: 1, info: 2, ok: 3 };

  function dgItem(c) {
    return `<div class="dg"><span class="lv ${c.level}">${LEVEL[c.level] || ''}</span><div style="min-width:0"><div class="t">${esc(c.title)}</div><div class="d">${esc(c.detail)}</div>${c.advice ? `<div class="a"><b>Что сделать:</b> ${esc(c.advice)}</div>` : ''}</div></div>`;
  }

  function meter(label, pct, sub = '') {
    const v = Math.max(0, Math.min(100, Number(pct) || 0));
    return `<div class="k">${esc(label)}</div><div><div class="between" style="margin-bottom:4px"><span>${v}%</span><span class="small muted">${esc(sub)}</span></div><div class="meter"><i style="width:${v}%"></i></div></div>`;
  }

  function liveHtml() {
    const p = ui.diagProgress;
    if (ui.diagLiveBusy) {
      const txt = !p ? 'Готовлюсь…' : p.phase === 'wait' ? `Переключитесь в игру: замер начнётся через ${p.left} с` : p.phase === 'measure' ? `Идёт замер: ${p.done} из ${p.total} с. Играйте как обычно.` : 'Считаю…';
      return `<p class="muted">${txt}</p>`;
    }
    const r = ui.diagLive;
    if (!r) return '<p class="note">Нажмите «Замер в игре», за 8 секунд переключитесь в игру и побегайте по карте. Lumora 6 секунд смотрит на счётчики Windows и покажет, на какой видеокарте идёт игра и что ограничивает FPS.</p>';
    if (r.error) return `<p class="warn">Не удалось снять замер${r.error === 'counters' ? ': счётчики производительности Windows недоступны (их могли отключить в сборке Windows).' : r.error === 'not-windows' ? ': работает только в Windows.' : '.'}</p>`;
    const v = r.verdict || {};
    const g = r.game;
    const rows = [];
    if (g) {
      rows.push(`<div class="k">Игра</div><div><b>${esc(g.name)}</b> <span class="small muted mono">${esc(g.exe)}</span></div>`);
      rows.push(`<div class="k">Считает на</div><div>${esc(g.gpu)}${g.integrated ? ' <span class="warn">(встроенная!)</span>' : ''}</div>`);
      rows.push(meter('Загрузка видеокарты', g.adapterLoad, `игра: ${g.load}%`));
    } else {
      for (const a of r.adapters || []) rows.push(meter(a.name, a.load, a.integrated ? 'встроенная' : ''));
    }
    rows.push(meter('Самое загруженное ядро CPU', r.cpuCore, `весь процессор: ${r.cpu}%`));
    if (r.vram && r.vram.totalMB) rows.push(meter('Видеопамять', Math.round(r.vram.usedMB / r.vram.totalMB * 100), `${(r.vram.usedMB / 1024).toFixed(1)} из ${(r.vram.totalMB / 1024).toFixed(0)} ГБ`));
    return `
      ${dgItem({ level: v.level || 'info', title: v.title || 'Готово', detail: v.text || '' })}
      ${(v.notes || []).map((n) => dgItem({ level: 'warn', title: /^Видеопамять/.test(n) ? 'Видеопамять' : 'Посторонняя нагрузка', detail: n })).join('')}
      <div class="kv" style="margin-top:8px">${rows.join('')}</div>
      <p class="note" style="margin-top:12px">Сам FPS Lumora не измеряет — включите счётчик в Steam (Настройки → В игре → Счётчик кадров) и сравните до и после исправлений.</p>`;
  }

  PAGES.map = () => {
    const m = set().map, mons = monitors(), key = set().binds.map;
    const urlOk = /^https:\/\//i.test(m.url || '');
    return `
    <section class="card"><h1>Карта</h1><p class="muted" style="max-width:700px">Открывает веб-карту поверх игры по клавише <kbd>${esc(key || 'нет')}</kbd>. По умолчанию это интерактивная карта фанатской вики robrun.info: банкоматы, точки груза, торговцы, комнаты по ключу. Карта загружается прямо с их сайта, поэтому всегда свежая. Сайт не связан с Kefir и Lumora.</p>
      <div class="hstack" style="margin-top:6px"><button type="button" class="btn primary fill" data-act="mapToggle" ${urlOk ? '' : 'disabled'}>Показать / скрыть карту</button><button type="button" class="btn small" data-act="mapReload">Обновить страницу</button><button type="button" class="btn small" data-act="go" data-arg="binds">Сменить клавишу</button></div>
    </section>
    <section class="card list" style="gap:0;padding-top:6px;padding-bottom:6px">
      <div class="item"><div style="flex:1 1 320px"><label class="t" for="mapUrl">Адрес карты</label><div class="d ${urlOk ? '' : 'warn'}">${urlOk ? 'Можно указать любую карту в интернете, начинающуюся с https://' : 'Адрес должен начинаться с https://'}</div></div><input id="mapUrl" class="field" style="flex:1 1 320px" value="${esc(m.url || '')}" data-change="mapUrl" spellcheck="false"></div>
      <div class="item"><div><div class="t">Размер окна</div><div class="d">Доля экрана, по центру</div></div>${seg('Размер карты', [[60, '60%'], [80, '80%'], [100, 'Весь экран']], 'mapSize', m.size)}</div>
      <div class="item"><div><label class="t" for="mapOpacity">Прозрачность</label><div class="d">Чтобы видеть игру сквозь карту</div></div><div class="hstack" style="flex:1 1 260px"><input id="mapOpacity" type="range" min="40" max="100" value="${m.opacity}" data-input="mapOpacity" style="flex:1"><span id="val-mapOpacity" class="small" style="min-width:40px;text-align:right">${m.opacity}%</span></div></div>
      ${mons.length > 1 ? `<div class="item"><div><div class="t">Монитор</div></div>${seg('Монитор карты', mons.map((x, i) => [i, 'Дисплей ' + (i + 1)]), 'mapDisplay', m.display)}</div>` : ''}
    </section>
    <section class="card"><h2>Как пользоваться</h2><p class="note" style="line-height:1.6">В игре нажмите <kbd>${esc(key || 'нет')}</kbd> — карта откроется поверх. Ещё раз ${esc(key || '')} или Esc — скроется и вернёт вас в игру. Карту можно двигать и приближать мышью. Поверх игры окна видны в оконном и безрамочном режимах; в «эксклюзивном» полноэкранном режиме Windows может его не показать — переключите игру в «Безрамочное окно».</p></section>`;
  };

  PAGES.diag = () => {
    const d = ui.diag;
    const sorted = d && d.checks ? d.checks.slice().sort((a, b) => (ORDER[a.level] ?? 9) - (ORDER[b.level] ?? 9)) : [];
    const sum = d && d.summary;
    return `
    <section class="card"><h1>Диагностика</h1><p class="muted" style="max-width:680px">Ищет частые причины низкого FPS на мощном ПК: кабель монитора не в той видеокарте, монитор на 60 Гц, выключенный профиль памяти, экономичная схема питания, скрытые майнеры и другое. Только читает настройки — ничего не меняет.</p>
      <div class="hstack"><button type="button" class="btn primary fill" data-act="diagRun" ${ui.diagBusy ? 'disabled' : ''}>${ui.diagBusy ? 'Проверяю…' : (d ? 'Проверить снова' : 'Проверить систему')}</button>
      ${sum ? `<div class="dg-sum">${sum.bad ? `<span class="bad">Важно: ${sum.bad}</span>` : ''}${sum.warn ? `<span class="warn">Советы: ${sum.warn}</span>` : ''}<span>В норме: ${sum.ok}</span></div>` : ''}</div>
    </section>
    ${d ? `<section class="card" style="padding-top:6px;padding-bottom:6px">${sorted.length ? sorted.map(dgItem).join('') : '<p class="note" style="padding:12px 0">Нечего показать.</p>'}</section>` : ''}
    <section class="card">
      <div class="between"><h2>Замер в игре</h2><button type="button" class="btn small" data-act="diagLive" ${ui.diagLiveBusy ? 'disabled' : ''}>${ui.diagLiveBusy ? 'Идёт замер…' : (ui.diagLive ? 'Замерить снова' : 'Замер в игре')}</button></div>
      <div id="diagLive">${liveHtml()}</div>
    </section>`;
  };

  // ---------- shell ----------

  function render() {
    const s = set();
    const pal = palette();
    const anim = pal.group === 'anim' && s.ui.animOn;
    const root = document.documentElement;
    root.style.setProperty('--accent', pal.c[0]);
    root.style.setProperty('--fill', fillOf(pal));
    root.style.setProperty('--bg', s.ui.bg);
    document.body.className = [anim ? 'lm-anim-on' : '', anim && pal.ink ? 'lm-ink-on' : '', s.ui.animOn ? '' : 'lm-still', 'lm-speed-' + s.ui.speed].join(' ');

    const nav = (items) => items.map(([id, label]) => `<button type="button" class="nav${ui.page === id ? ' active' : ''}" aria-current="${ui.page === id ? 'page' : 'false'}" data-act="go" data-arg="${id}">${icon(ICONS[id])}<span>${label}</span></button>`).join('');
    const v = cfg();
    const nick = s.profile.nick;
    const main = document.querySelector('main');
    const scroll = main ? main.scrollTop : 0;
    document.getElementById('app').innerHTML = `
      <header class="titlebar">
        <div class="brand">${logo(28)}<span class="word">LUMORA</span><span class="ver">v${esc(S.version)}</span></div>
        <div class="right">
          <button type="button" class="chip" data-act="go" data-arg="account"><span class="avatar fill">${esc((nick || 'LM').slice(0, 2).toUpperCase())}</span><span class="small">${esc(nick || 'Профиль')}</span></button>
          <button type="button" class="winbtn" aria-label="Свернуть" data-act="minimize"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 7 H12" stroke="currentColor" stroke-width="1.6"/></svg></button>
          <button type="button" class="winbtn close" aria-label="Закрыть" data-act="close"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 3 L11 11 M11 3 L3 11" stroke="currentColor" stroke-width="1.6"/></svg></button>
        </div>
      </header>
      <div class="body">
        <nav class="side" aria-label="Разделы">
          <div class="group">МЕНЮ</div>${nav(NAV_MAIN)}
          <div class="group gap">ОБЩЕЕ</div>${nav(NAV_GEN)}
          <div class="foot"><div class="card" style="padding:14px;gap:4px;border-radius:14px">
            <div class="between"><span class="small" style="font-weight:600;letter-spacing:.12em;color:var(--muted2)">АКТИВНО</span><span class="badge${v.on ? ' on fill' : ''}">${v.on ? 'ВКЛ' : 'ВЫКЛ'}</span></div>
            <div style="font-weight:600;margin-top:6px">${esc(presetName(v.preset))}</div>
            <div class="small muted">Дисплей ${s.activeDisplay + 1} · прицел ${s.ch.on ? 'вкл' : 'выкл'}</div>
          </div></div>
        </nav>
        <main>${PAGES[ui.page]()}</main>
      </div>`;
    const m2 = document.querySelector('main');
    if (m2) m2.scrollTop = scroll;
    updatePreviewFilter();
  }

  function updatePreviewFilter() {
    const v = cfg();
    document.getElementById('lmMatrix').setAttribute('values', matrixFor(v));
    const e = (100 / v.gam).toFixed(3);
    document.querySelectorAll('.lmGamma').forEach((n) => n.setAttribute('exponent', e));
    const after = document.getElementById('afterLayer');
    if (after) after.style.filter = v.on ? `url(#lmFilter) brightness(${v.bri / 100}) contrast(${v.con / 100})` : 'none';
  }

  // ---------- actions ----------

  function parseShare(code) {
    const m = /^LM1-(-?\d+(?:\.-?\d+){9})$/.exec(String(code).trim());
    if (!m) return null;
    const n = m[1].split('.').map(Number);
    const keys = ['hue', 'sat', 'vib', 'temp', 'r', 'g', 'b', 'bri', 'con', 'gam'];
    const lim = { hue: [-180, 180], sat: [0, 300], vib: [0, 300], temp: [-50, 50], r: [0, 200], g: [0, 200], b: [0, 200], bri: [50, 150], con: [50, 150], gam: [50, 160] };
    const v = {};
    keys.forEach((k, i) => { v[k] = Math.max(lim[k][0], Math.min(lim[k][1], n[i])); });
    return v;
  }
  function parseCh(code) {
    const m = /^LM-CH-(CROSS|DOT|CIRCLE|TSHAPE)-([0-9A-Fa-f]{6})-(\d+)-(\d+)-(\d+)-(\d+)-([01])-([01])$/.exec(String(code).trim());
    if (!m) return null;
    const c = (x, a, b) => Math.max(a, Math.min(b, Number(x)));
    return { type: m[1].toLowerCase(), color: '#' + m[2].toUpperCase(), len: c(m[3], 1, 20), thick: c(m[4], 1, 6), gap: c(m[5], 0, 12), op: c(m[6], 20, 100), outline: m[7] === '1', dot: m[8] === '1' };
  }
  function copyText(text, which) {
    navigator.clipboard.writeText(text).catch(() => {});
    ui.copied = which; render();
    setTimeout(() => { if (ui.copied === which) { ui.copied = ''; render(); } }, 1600);
  }

  function addGame(g) {
    const games = set().boost.games;
    if (games.some((x) => x.path.toLowerCase() === g.path.toLowerCase())) return;
    update({ boost: { games: games.concat([{ name: g.name, path: g.path }]) } });
  }
  function loadModes() {
    if (!api.potatoModes) return;
    api.potatoModes().then((m) => { ui.modes = m; if (ui.page === 'potato') render(); });
  }
  function unitySet(i, mode) {
    const g = ui.unity && ui.unity.games[Number(i)];
    if (!g) return;
    api.unitySet(g.key, g.name, mode).then(() => api.unityScan()).then((r) => { ui.unity = r; render(); });
  }

  const ACT = {
    go: (id) => { ui.page = id; ui.listening = null; render(); if (id === 'potato' && !ui.modes) loadModes(); },

    showApps: () => api.boostApps().then((a) => { ui.apps = a || []; render(); }),
    pickExe: () => api.pickExe().then((g) => { if (g) addGame(g); }),
    addApp: (i) => { const a = ui.apps && ui.apps[Number(i)]; if (a) addGame({ path: a.path, name: a.name }); },
    removeGame: (i) => { const games = set().boost.games.filter((_, j) => j !== Number(i)); update({ boost: { games } }); },
    boostToggle: (k) => update({ boost: { [k]: !set().boost[k] } }),
    boostPriority: (v) => update({ boost: { priority: v } }),
    potatoToggle: (k) => update({ potato: { [k]: !set().potato[k] } }),
    potatoDisplay: (i) => { update({ potato: { display: Number(i) } }); ui.modes = null; loadModes(); },
    unityScan: () => {
      ui.unityBusy = true; render();
      api.unityScan().then((r) => { ui.unity = r; ui.unityBusy = false; render(); }).catch(() => { ui.unityBusy = false; render(); });
    },
    unityPotato: (i) => unitySet(i, 'potato'),
    unityRestore: (i) => unitySet(i, 'restore'),

    mapToggle: () => api.mapToggle && api.mapToggle(),
    mapReload: () => api.mapReload && api.mapReload(),
    mapSize: (v) => update({ map: { size: Number(v) } }),
    mapDisplay: (v) => update({ map: { display: Number(v) } }),
    diagRun: () => {
      ui.diagBusy = true; render();
      api.diagSystem().then((r) => { ui.diag = r; ui.diagBusy = false; render(); }).catch(() => { ui.diagBusy = false; ui.diag = { checks: [{ level: 'warn', title: 'Проверка не удалась', detail: 'Windows не ответил на запрос.' }], summary: { bad: 0, warn: 1, ok: 0 } }; render(); });
    },
    diagLive: () => {
      ui.diagLiveBusy = true; ui.diagProgress = null; render();
      api.diagLive({ delay: 8, seconds: 6 }).then((r) => { ui.diagLive = r; ui.diagLiveBusy = false; render(); }).catch(() => { ui.diagLive = { error: 'failed' }; ui.diagLiveBusy = false; render(); });
    },

    minimize: () => api.minimize(),
    close: () => api.close(),
    pickDisplay: (i) => update({ activeDisplay: Number(i) }),
    toggleDisplay: () => setDisplayValues({ on: !(cfg().on !== false) }),
    pickTab: (t) => update({ tab: t }),
    satMode: (m) => update({ app: { satMode: m } }),
    pickGame: (g) => update({ game: g }),
    resetAll: () => setDisplayValues({ ...NEUTRAL, preset: 'stock' }),
    applyPreset: (id) => { const p = S.presets.find((x) => x.id === id); if (p) setDisplayValues({ ...p.v, preset: p.id, on: true }); },
    aiGoal: (g) => { ui.aiGoal = g; render(); },
    runAi: () => {
      ui.aiBusy = true; ui.aiError = ''; render();
      api.analyze(set().activeDisplay, ui.aiGoal).then((r) => {
        ui.aiBusy = false;
        if (!r || r.error) { ui.aiError = 'Не удалось снять кадр экрана.'; ui.ai = null; } else ui.ai = r;
        render();
      }).catch(() => { ui.aiBusy = false; ui.aiError = 'Не удалось снять кадр экрана.'; render(); });
    },
    applyAi: () => { if (ui.ai) { setDisplayValues({ ...ui.ai.v, preset: '', on: true }, false); ui.page = 'display'; render(); } },
    toggleCh: () => update({ ch: { on: !set().ch.on } }),
    chDisplay: (i) => update({ ch: { display: Number(i) } }),
    chType: (t) => update({ ch: { type: t } }),
    chColor: (c) => update({ ch: { color: c } }),
    chImport: () => { const c = parseCh(ui.chImport || ''); if (c) { ui.chImport = ''; update({ ch: c }); } else { ui.chImport = ''; render(); } },
    copy: (which) => copyText(which === 'ch' ? chCode(set().ch) : shareCode(), which),
    eraserToggle: (k) => update({ eraser: { [k]: !set().eraser[k] } }),
    toggleWipe: () => update({ wipe: { on: !set().wipe.on } }),
    wipeToggle: (k) => update({ wipe: { [k]: !set().wipe[k] } }),
    wipeShape: (v) => update({ wipe: { shape: v } }),
    wipeFill: (v) => update({ wipe: { fill: v } }),
    wipeColor: (c) => update({ wipe: { color: c } }),
    wipeFps: (v) => update({ wipe: { fps: Number(v) } }),
    eraserMode: (m) => update({ eraser: { mode: m } }),
    reticle: (r) => update({ reticle: r }),
    listen: (id) => { ui.listening = ui.listening === id ? null : id; render(); },
    clearBind: (id) => update({ binds: { [id]: '' } }),
    theme: (id) => update({ ui: { theme: id } }),
    speed: (sp) => update({ ui: { speed: sp } }),
    toggleAnim: () => update({ ui: { animOn: !set().ui.animOn } }),
    bg: (c) => update({ ui: { bg: c } }),
    appToggle: (k) => update({ app: { [k]: !set().app[k] } }),
    refreshDisplays: () => api.refreshDisplays().then((st) => { S = st; render(); }),
    doImport: () => {
      const v = parseShare(ui.importCode);
      if (!v) { ui.importOk = false; ui.importMsg = 'Код не распознан. Проверьте, что он начинается с LM1-.'; render(); return; }
      ui.importOk = true; ui.importMsg = 'Пресет применён к дисплею ' + (set().activeDisplay + 1) + '.';
      setDisplayValues({ ...v, preset: '', on: true });
    }
  };

  const INPUT = {
    colorSlider: (key, val) => {
      const v = Number(val);
      setDisplayValues({ [key]: v, preset: '' }, false);
      const d = sliderDefs(cfg()).find((x) => x[0] === key);
      const lab = document.getElementById('val-' + key);
      if (d && lab) lab.textContent = d[4];
      updatePreviewFilter();
    },
    chSlider: (key, val) => {
      mergeLocal({ ch: { [key]: Number(val) } });
      sendSoon({ ch: set().ch });
      const ch = set().ch;
      const lab = document.getElementById('val-' + key);
      if (lab) lab.textContent = key === 'op' ? ch.op + '%' : ch[key] + ' px';
      const c = document.getElementById('chCenter');
      if (c) { c.innerHTML = chArms(ch); c.style.opacity = ch.op / 100; }
      const code = document.getElementById('chCode');
      if (code) code.value = chCode(ch);
    },
    wipeSlider: (key, val) => {
      mergeLocal({ wipe: { [key]: Number(val) } });
      sendSoon({ wipe: set().wipe });
      const lab = document.getElementById('val-' + key);
      if (lab) lab.textContent = set().wipe[key] + ' px';
      const pv = document.getElementById('wipePreview');
      if (pv) pv.innerHTML = wipePreview();
    },
    split: (_k, val) => {
      ui.split = Number(val);
      const a = document.getElementById('afterLayer'); if (a) a.style.clipPath = `inset(0 0 0 ${ui.split}%)`;
      ['divider', 'knob'].forEach((id) => { const n = document.getElementById(id); if (n) n.style.left = ui.split + '%'; });
    },
    importCode: (_k, val) => { ui.importCode = val; },
    chImport: (_k, val) => { ui.chImport = val; },
    mapOpacity: (_k, val) => { mergeLocal({ map: { opacity: Number(val) } }); sendSoon({ map: set().map }); const l = document.getElementById('val-mapOpacity'); if (l) l.textContent = val + '%'; },
    nick: (_k, val) => { mergeLocal({ profile: { nick: val } }); sendSoon({ profile: { nick: val } }); }
  };

  const CHANGE = {
    startWin: (el) => update({ app: { startWin: el.checked } }, false),
    chOutline: (el) => update({ ch: { outline: el.checked } }),
    chDot: (el) => update({ ch: { dot: el.checked } }),
    wipeColor: (el) => update({ wipe: { color: el.value } }),
    mapUrl: (el) => update({ map: { url: el.value.trim() } }),
    potatoRes: (el) => { const [w, h] = el.value.split('x').map(Number); update({ potato: { width: w, height: h } }); }
  };

  const RESET = { hue: 0, sat: 100, vib: 100, temp: 0, r: 100, g: 100, b: 100, bri: 100, con: 100, gam: 100, len: 6, thick: 2, gap: 3, op: 100, w: 28, h: 28, x: 0, y: 0 };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = ACT[el.dataset.act];
    if (fn) fn(el.dataset.arg, el, e);
  });
  document.addEventListener('input', (e) => {
    const el = e.target.closest('[data-input]');
    if (el && INPUT[el.dataset.input]) INPUT[el.dataset.input](el.dataset.arg, el.value, el);
  });
  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-change]');
    if (el && CHANGE[el.dataset.change]) CHANGE[el.dataset.change](el);
    if (e.target.matches('input[type=range][data-input="colorSlider"],input[type=range][data-input="chSlider"],input[type=range][data-input="wipeSlider"]')) render();
    if (e.target.matches('#nick')) render();
  });
  document.addEventListener('dblclick', (e) => {
    const el = e.target.closest('input[type=range][data-arg]');
    if (!el || !(el.dataset.arg in RESET)) return;
    el.value = RESET[el.dataset.arg];
    INPUT[el.dataset.input](el.dataset.arg, el.value, el);
    render();
  });

  // Key capture for the binds page.
  function keyName(e) {
    const c = e.code;
    if (/^Key[A-Z]$/.test(c)) return c.slice(3);
    if (/^Digit\d$/.test(c)) return c.slice(5);
    if (/^F\d{1,2}$/.test(c)) return c;
    if (/^Numpad\d$/.test(c)) return 'num' + c.slice(6);
    const map = { Space: 'Space', Tab: 'Tab', Backquote: 'Backquote', Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', CapsLock: 'CapsLock' };
    return map[c] || null;
  }
  const ERASER_KEYS = /^(F\d{1,2}|[A-Z0-9]|Space|Tab|CapsLock|Backquote|Shift|Ctrl|Alt|Mouse4|Mouse5|MouseMiddle)$/;
  window.addEventListener('keydown', (e) => {
    if (!ui.listening) return;
    e.preventDefault();
    if (e.code === 'Escape') { ui.listening = null; render(); return; }
    const id = ui.listening;
    if (id === 'eraser') {
      const mods = { ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt' };
      const k = mods[e.code] || keyName(e);
      if (!k || !ERASER_KEYS.test(k)) return;
      ui.listening = null;
      update({ eraser: { keyName: k } });
      return;
    }
    if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
    const k = keyName(e);
    if (!k) return;
    const accel = (e.ctrlKey ? 'Ctrl+' : '') + (e.shiftKey ? 'Shift+' : '') + (e.altKey ? 'Alt+' : '') + k;
    ui.listening = null;
    update({ binds: { [id]: accel } });
  }, true);
  window.addEventListener('mousedown', (e) => {
    if (ui.listening !== 'eraser') return;
    const map = { 1: 'MouseMiddle', 3: 'Mouse4', 4: 'Mouse5' };
    if (!map[e.button]) return;
    e.preventDefault();
    ui.listening = null;
    update({ eraser: { keyName: map[e.button] } });
  }, true);

  // ---------- boot ----------

  api.onState((st) => { S = st; render(); });
  if (api.onBoost) api.onBoost((b) => { if (!S) return; S.status.boost = b; const el = document.getElementById('boostStatus'); if (el) el.outerHTML = boostStatusHtml(); });
  if (api.onDiagProgress) api.onDiagProgress((p) => { ui.diagProgress = p; const el = document.getElementById('diagLive'); if (el && ui.diagLiveBusy) el.innerHTML = liveHtml(); });
  api.getState().then((st) => { S = st; render(); });
})();
