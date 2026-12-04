'use strict';
// Diagnostics: finds common reasons for low FPS on a strong PC.
// Everything here only reads Windows settings and counters.

const path = require('path');
const os = require('os');
const gpu = require('./native/gpu');
const win32 = require('./native/win32');
const { run, regRead } = require('./boost');

const isWin = process.platform === 'win32';
const POWER_SAVER = 'a1841308-3334-4df9-a3b3-fd6a2c6bb5dd';
const PLAN_NAMES = {
  '381b4222-f694-41f0-9685-ff5bb260df2e': 'Сбалансированная',
  '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c': 'Высокая производительность',
  'e9a42b02-d5df-448d-aa00-03f14749eb61': 'Максимальная производительность',
  [POWER_SAVER]: 'Экономия энергии'
};

const PS_INFO = `
$ErrorActionPreference='SilentlyContinue'
$o=[ordered]@{}
$o.gpu=@(Get-CimInstance Win32_VideoController | Select-Object Name,DriverVersion,@{n='DriverDate';e={if($_.DriverDate){$_.DriverDate.ToString('yyyy-MM-dd')}}})
$o.mem=@(Get-CimInstance Win32_PhysicalMemory | Select-Object Capacity,Speed,ConfiguredClockSpeed,SMBIOSMemoryType,DeviceLocator,BankLabel)
$o.cpu=@(Get-CimInstance Win32_Processor | Select-Object Name,NumberOfCores,NumberOfLogicalProcessors)
$o.os=(Get-CimInstance Win32_OperatingSystem | Select-Object Caption,BuildNumber)
$o.battery=@(Get-CimInstance Win32_Battery).Count
$o.av=@(Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntiVirusProduct | Select-Object displayName,productState)
$o.def=(Get-MpComputerStatus | Select-Object AntivirusEnabled,RealTimeProtectionEnabled)
$o | ConvertTo-Json -Depth 4 -Compress
`;

async function systemInfo() {
  const r = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', PS_INFO], { timeout: 30000 });
  if (!r.ok) return null;
  try {
    const j = JSON.parse(r.out.trim());
    const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
    return { gpu: arr(j.gpu), mem: arr(j.mem), cpu: arr(j.cpu), os: j.os || {}, battery: Number(j.battery) || 0, av: arr(j.av), def: j.def || null };
  } catch (e) { return null; }
}

/** NVIDIA's "32.0.15.7247" is driver 572.47: the last five digits. */
function nvidiaVersion(v) {
  const d = String(v || '').replace(/\D/g, '');
  if (d.length < 5) return '';
  const t = d.slice(-5);
  return t.slice(0, 3) + '.' + t.slice(3);
}

const isRtxWithFG = (name) => /RTX\s*(40|50)\d\d/i.test(name || '');

/**
 * Runs every check. Returns { checks: [{ id, level, title, detail, advice }], summary }.
 * level: 'bad' (likely costs a lot of FPS), 'warn', 'ok', 'info'.
 */
async function systemCheck(ctx = {}) {
  const checks = [];
  const add = (id, level, title, detail, advice = '') => checks.push({ id, level, title, detail, advice });

  if (!isWin) {
    add('platform', 'info', 'Только для Windows', 'Диагностика читает настройки Windows, на этой системе их нет.');
    return { checks, summary: summarize(checks) };
  }

  const [info, adapterList, displays] = await Promise.all([
    systemInfo(),
    Promise.resolve().then(() => { try { return gpu.adapters(); } catch (e) { return []; } }),
    Promise.resolve().then(() => { try { return gpu.displayAdapters(); } catch (e) { return []; } })
  ]);
  const hw = adapterList.filter((a) => !a.software);
  const discrete = hw.filter((a) => !a.integrated);
  const laptop = info ? info.battery > 0 : false;
  const byName = (name) => hw.find((a) => a.name.toLowerCase() === String(name || '').toLowerCase());

  // 1. Which graphics card drives each monitor.
  const monList = ctx.monitors || win32.listMonitors();
  if (displays.length) {
    for (const [i, d] of displays.entries()) {
      const ad = byName(d.adapter);
      const integrated = ad ? ad.integrated : gpu.isIntegrated(d.adapter, 4096);
      const idx = monList.findIndex((m) => m.device === d.device);
      const label = `Монитор ${(idx >= 0 ? idx : i) + 1}${d.primary ? ' (основной)' : ''}`;
      if (integrated && discrete.length) {
        if (laptop) {
          add('cable', 'info', `${label}: встроенная графика`, `Монитор выводится через ${d.adapter}. Для ноутбука это нормально: игры всё равно считает ${discrete[0].name}.`,
            'Если в BIOS или фирменной утилите есть режим «только дискретная видеокарта» (MUX), он добавит FPS.');
        } else {
          add('cable', 'bad', `${label} подключён к материнской плате`, `Картинка идёт через встроенную графику процессора (${d.adapter}), а не через ${discrete[0].name}. Это самая частая причина низкого FPS на мощном ПК.`,
            'Переткните кабель монитора из разъёма на задней панели материнской платы в разъём видеокарты (он ниже, горизонтальный ряд под слотом PCIe).');
        }
      } else {
        add('cable', 'ok', `${label}: ${d.adapter || 'видеокарта'}`, 'Монитор подключён к видеокарте.');
      }
    }
  }

  // 2. Graphics cards found.
  if (hw.length) {
    const txt = hw.map((a) => `${a.name}${a.integrated ? ' (встроенная)' : ` — ${(a.vramMB / 1024).toFixed(a.vramMB % 1024 ? 1 : 0)} ГБ`}`).join('; ');
    add('adapters', discrete.length ? 'ok' : 'warn', 'Видеокарты', txt, discrete.length ? '' : 'Не найдено дискретной видеокарты. Проверьте, что драйвер установлен и карта видна в диспетчере устройств.');
  }

  // 3. Refresh rate.
  for (const [i, m] of monList.entries()) {
    const cur = win32.currentMode(m.device);
    if (!cur) continue;
    const same = win32.listModes(m.device).filter((x) => x.width === cur.width && x.height === cur.height);
    const max = same.reduce((a, x) => Math.max(a, x.hz), cur.hz);
    const label = `Монитор ${i + 1}: ${cur.width}×${cur.height}, ${cur.hz} Гц`;
    if (max > cur.hz + 1) {
      add('hz', 'bad', label, `Монитор умеет ${max} Гц, а работает на ${cur.hz} Гц. Сколько бы FPS ни было, на экране будет не больше ${cur.hz} кадров в секунду.`,
        `Параметры Windows → Система → Дисплей → Расширенные параметры дисплея → Частота обновления → ${max} Гц.`);
    } else if (cur.hz <= 75) {
      add('hz', 'info', label, `Монитор показывает до ${cur.hz} кадров в секунду. FPS выше этого числа почти не заметен глазу.`);
    } else {
      add('hz', 'ok', label, 'Стоит максимальная частота монитора.');
    }
  }

  // 4. Driver.
  if (info && info.gpu.length) {
    for (const g of info.gpu) {
      const ad = byName(g.Name);
      if (ad && ad.integrated && discrete.length) continue;
      const nv = /nvidia/i.test(g.Name) ? nvidiaVersion(g.DriverVersion) : '';
      const date = g.DriverDate ? new Date(g.DriverDate) : null;
      const ageDays = date && !isNaN(date) ? Math.round((Date.now() - date.getTime()) / 86400000) : null;
      const ver = nv || g.DriverVersion || '?';
      const when = ageDays != null ? `, от ${g.DriverDate}` : '';
      if (ageDays != null && ageDays > 180) {
        add('driver', 'warn', `Драйвер ${g.Name}: ${ver}`, `Драйвер старше полугода${when}. Новые драйверы часто добавляют FPS в свежих играх.`,
          /nvidia/i.test(g.Name) ? 'Обновите драйвер через NVIDIA App или с nvidia.com.' : 'Обновите драйвер с сайта производителя видеокарты.');
      } else {
        add('driver', 'ok', `Драйвер ${g.Name}: ${ver}`, `Свежий драйвер${when}.`);
      }
    }
  }

  // 5. Memory speed and channels.
  if (info && info.mem.length) {
    const mods = info.mem;
    const totalGB = Math.round(mods.reduce((a, m) => a + Number(m.Capacity || 0), 0) / 1073741824);
    const speed = Math.max(...mods.map((m) => Number(m.ConfiguredClockSpeed || m.Speed || 0)));
    const type = Number(mods[0].SMBIOSMemoryType || 0);
    const ddr = type === 34 ? 'DDR5' : type === 26 ? 'DDR4' : '';
    const label = `Память: ${totalGB} ГБ${ddr ? ' ' + ddr : ''}${speed > 0 ? `, ${speed} МГц` : ''}, модулей: ${mods.length}`;
    const slow = (type === 34 && speed > 0 && speed <= 5600) || (type === 26 && speed > 0 && speed <= 2666);
    if (slow) {
      add('ram', 'warn', label, `Память работает на базовой частоте ${speed} МГц. Скорее всего, в BIOS не включён профиль ${type === 34 ? 'EXPO/XMP' : 'XMP/DOCP'}: в играх это может стоить 10–20% FPS.`,
        `Зайдите в BIOS (Del при включении) и включите ${type === 34 ? 'EXPO (на AMD) или XMP (на Intel)' : 'XMP / DOCP'}. Если комплект рассчитан на ${speed} МГц, всё уже правильно.`);
    } else {
      add('ram', 'ok', label, ddr ? 'Частота памяти выше базовой: профиль разгона, похоже, включён.' : 'Память в порядке.');
    }
    if (mods.length === 1) {
      add('ramch', 'warn', 'Один модуль памяти', 'Память работает в одноканальном режиме: пропускная способность вдвое ниже. Особенно заметно на встроенной графике и в играх, которые упираются в процессор.',
        'Поставьте второй такой же модуль (в слоты A2 и B2, обычно 2-й и 4-й от процессора).');
    }
  }

  // 6. CPU.
  if (info && info.cpu[0]) {
    const c = info.cpu[0];
    const x3d = /X3D/i.test(c.Name || '');
    add('cpu', 'info', `Процессор: ${String(c.Name || '').trim()}`, `${c.NumberOfCores} ядер, ${c.NumberOfLogicalProcessors} потоков.${x3d ? ' Для X3D важно, чтобы стоял драйвер чипсета AMD и схема питания «Сбалансированная» или выше.' : ''}`);
  }

  // 7. Power plan.
  const pc = await run('powercfg', ['/getactivescheme']);
  const g = (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.exec(pc.out) || [''])[0].toLowerCase();
  if (g) {
    const name = PLAN_NAMES[g] || ((/\(([^)]+)\)/.exec(pc.out) || [])[1]) || g;
    if (g === POWER_SAVER) {
      add('power', 'bad', `Схема питания: ${name}`, 'Windows занижает частоты процессора и видеокарты ради экономии энергии.',
        'Включите «Высокая производительность» или «Сбалансированная» (Панель управления → Электропитание), либо функцию «Схема питания» в Буст FPS.');
    } else {
      add('power', 'ok', `Схема питания: ${name}`, 'Схема питания не ограничивает производительность.');
    }
  }

  // 8. Game Mode.
  const gm = await regRead('HKCU\\Software\\Microsoft\\GameBar', 'AutoGameModeEnabled');
  if (gm.exists && gm.data === '0') {
    add('gamemode', 'warn', 'Игровой режим выключен', 'Windows не отдаёт игре приоритет над фоновыми задачами (обновления, индексация).', 'Включите в Параметры → Игры → Игровой режим или в разделе Буст FPS.');
  } else {
    add('gamemode', 'ok', 'Игровой режим включён', 'Windows отдаёт приоритет запущенной игре.');
  }

  // 9. Background recording (Game Bar / Game DVR).
  const dvr = await regRead('HKCU\\System\\GameConfigStore', 'GameDVR_Enabled');
  const hist = await regRead('HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR', 'HistoricalCaptureEnabled');
  if (dvr.data !== '0' && hist.data === '1') {
    add('dvr', 'warn', 'Фоновая запись Game Bar включена', 'Windows всё время пишет последние минуты игры в фоне. Это нагружает видеокарту и диск.',
      'Выключите «Записывать в фоне» (Параметры → Игры → Клипы) или включите «Отключить запись Game Bar» в Буст FPS.');
  } else {
    add('dvr', 'ok', 'Фоновая запись выключена', 'Game Bar не пишет игру в фоне.');
  }

  // 10. Hardware-accelerated GPU scheduling (needed by DLSS Frame Generation).
  const hags = await regRead('HKLM\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers', 'HwSchMode');
  const fgCard = discrete.find((a) => isRtxWithFG(a.name));
  if (hags.exists && hags.data === '1') {
    add('hags', fgCard ? 'warn' : 'info', 'Планирование GPU выключено (HAGS)', fgCard
      ? `${fgCard.name} поддерживает DLSS Frame Generation, но без аппаратного планирования GPU генерация кадров в играх недоступна.`
      : 'Аппаратное планирование GPU выключено. На большинстве современных видеокарт его лучше включить.',
    'Параметры → Система → Дисплей → Графика → Дополнительные параметры графики → «Планирование графического процессора с аппаратным ускорением» → Вкл, затем перезагрузка.');
  } else if (hags.exists && hags.data === '2') {
    add('hags', 'ok', 'Планирование GPU включено (HAGS)', fgCard ? 'DLSS Frame Generation доступен в играх, которые его поддерживают.' : 'Аппаратное планирование GPU работает.');
  }

  // 11. Background load: what uses the GPU and CPU while nothing is running.
  try {
    const bg = await backgroundLoad({ seconds: 3 });
    if (bg) {
      // A game left open is not a miner: games from Буст FPS and from game-store folders are reported separately.
      const own = (ctx.games || []).map((g) => String(g.path || '').toLowerCase());
      const isGame = (p) => !p.flag && p.exe && (own.includes(p.exe.toLowerCase()) || GAME_DIRS.test(p.exe));
      const games = bg.list.filter((p) => isGame(p) && (p.gpu >= 15 || p.cpu >= 15));
      if (games.length) {
        add('bg-game', 'info', `Во время проверки была открыта игра: ${games.map((p) => p.name).join(', ')}`,
          `${games.map((p) => `${p.name} — видеокарта ${p.gpu}%, процессор ${p.cpu}%`).join('; ')}. Это не майнер, но из-за открытой игры проверка простоя неточная.`,
          'Чтобы проверить ПК на майнеры, закройте игру и нажмите «Проверить снова». Чтобы понять, что ограничивает FPS, используйте «Замер в игре».');
      }
      const heavy = bg.list.filter((p) => !isGame(p) && (p.gpu >= 15 || p.cpu >= 15 || p.flag));
      const fmt = (p) => `${p.name}${p.gpu >= 1 ? ` — видеокарта ${p.gpu}%` : ''}${p.cpu >= 1 ? `${p.gpu >= 1 ? ',' : ' —'} процессор ${p.cpu}%` : ''}${p.exe ? ` (${p.exe})` : ''}${p.flag ? ` ⚠ ${p.flag}` : ''}`;
      if (heavy.length) {
        const sus = heavy.some((p) => p.flag) || heavy.some((p) => p.gpu >= 15);
        add('bg', sus ? 'bad' : 'warn', sus ? 'Что-то нагружает компьютер в простое' : 'Фоновые программы нагружают процессор',
          `Пока игры закрыты, работают: ${heavy.slice(0, 5).map(fmt).join('; ')}. ${sus ? 'Так ведут себя скрытые майнеры: они тратят видеокарту и процессор, и в игре остаётся меньше FPS.' : ''}`.trim(),
          'Если программа незнакомая или лежит в странной папке (AppData, Temp, ProgramData) — проверьте ПК: Защитник Windows → Параметры сканирования → «Автономное сканирование Microsoft Defender», и бесплатный Kaspersky Virus Removal Tool или Dr.Web CureIt. Запустите проверку с закрытыми играми и браузером.');
      } else {
        add('bg', 'ok', 'В простое ничего лишнего', `За 3 секунды ни одна программа заметно не нагружала видеокарту и процессор (всего: видеокарта ${bg.gpuTotal}%, процессор ${bg.cpuTotal}%). Похожих на майнер процессов не видно.`,
          'Некоторые майнеры прячутся, пока открыты мониторы нагрузки, и работают только в простое. Если подозрения остались — сделайте автономное сканирование Защитником Windows.');
      }
    }
  } catch (e) { /* counters unavailable: skip */ }

  // 12. Antivirus.
  if (info) {
    const on = info.av.filter((a) => ((Number(a.productState) >> 8) & 0x10) !== 0).map((a) => a.displayName);
    const def = info.def;
    if (on.length || (def && def.RealTimeProtectionEnabled)) {
      add('av', 'ok', `Антивирус: ${on.length ? on.join(', ') : 'Защитник Windows'}`, 'Защита в реальном времени включена.');
    } else {
      add('av', 'warn', 'Антивирус не работает', 'Не найдено включённого антивируса. В «облегчённых» сборках Windows Защитник часто вырезан — тогда майнер или вирус ничто не остановит.',
        'Проверьте ПК бесплатным сканером (Kaspersky Virus Removal Tool или Dr.Web CureIt). Надёжнее всего — чистая Windows с сайта Microsoft.');
    }
  }

  // 13. Lumora itself.
  const st = ctx.engine || {};
  if (st.satPath === 'filter' && st.filter === 'ok') {
    add('lumora-filter', st.nvidia || st.amd ? 'warn' : 'info', 'Экранный фильтр Lumora включён', 'Фильтр насыщенности Windows проходит по каждому кадру. На некоторых ПК это 1–5% FPS и чуть больше задержки.',
      st.nvidia || st.amd ? 'Дисплей → «Насыщенность через» → «Драйвер»: насыщенность через драйвер видеокарты бесплатна по FPS.' : 'Если FPS важнее цвета, выключите насыщенность выше 100%.');
  }
  if (ctx.overlay) {
    add('lumora-overlay', 'info', 'Прицел Lumora поверх игры', 'Прозрачное окно поверх игры обычно не влияет на FPS, но в редких играх мешает полноэкранному режиму.', 'Если FPS просел после включения прицела — проверьте без него (F7).');
  }

  return { checks, summary: summarize(checks), at: Date.now() };
}

function summarize(checks) {
  const bad = checks.filter((c) => c.level === 'bad').length;
  const warn = checks.filter((c) => c.level === 'warn').length;
  return { bad, warn, ok: checks.filter((c) => c.level === 'ok').length };
}

// ---------- live measurement ----------

const SYSTEM = /^(system|idle|registry|memory compression|dwm|csrss|wininit|smss|secure system)$/i;
const SYSTEM_NAMES = /^(svchost|conhost|dllhost|explorer|csrss|lsass|services|winlogon|runtimebroker|taskhostw|smss|wininit|spoolsv|audiodg|sihost|ctfmon|fontdrvhost|wudfhost|searchindexer|msmpeng)$/i;
const MINERS = /(xmrig|nbminer|t-?rex|lolminer|phoenixminer|gminer|nanominer|teamredminer|ethminer|bminer|srbminer|cpuminer|minerd|nicehash|excavator|ccminer|claymore)/i;
const ODD_DIR = /\\(appdata\\(roaming|local\\temp)|temp|programdata|users\\public)\\/i;

function flagFor(name, exe) {
  if (MINERS.test(name) || MINERS.test(exe || '')) return 'похоже на майнер';
  if (exe && SYSTEM_NAMES.test(name) && !/^[a-z]:\\windows\\(system32|syswow64|explorer\.exe|systemapps|winsxs)/i.test(exe)) return 'системное имя, но не в папке Windows';
  if (exe && ODD_DIR.test(exe) && /\.exe$/i.test(exe) && !/\\(discord|steam|spotify|telegram|zoom|microsoft|google|yandex|opera|mozilla|epic|riot|battle\.net|ubisoft|nvidia|amd)/i.test(exe)) return 'запущен из подозрительной папки';
  return '';
}

/**
 * Samples GPU (per process id) and CPU (per process) load for a few seconds.
 * Returns { list: [{ name, exe, gpu, cpu, flag }], gpuTotal, cpuTotal } sorted by load.
 */
async function backgroundLoad({ seconds = 3, ownExe = process.execPath } = {}) {
  if (!isWin) return null;
  const ENG = '\\GPU Engine(*)\\Utilization Percentage';
  const PCPU = '\\Process(*)\\% Processor Time';
  const PID = '\\Process(*)\\ID Process';
  const c = new gpu.Counters([ENG, PCPU, PID]);
  if (!c.ok) return null;
  const cores = Math.max(1, os.cpus().length);
  const gpuBy = new Map(), cpuBy = new Map();
  let n = 0, gpuTotal = 0, cpuTotal = 0;
  try {
    c.sample();
    for (let s = 0; s < seconds; s++) {
      await new Promise((r) => setTimeout(r, 1000));
      const res = c.sample();
      const perType = new Map(), perEngine = new Map();
      for (const it of res[ENG] || []) {
        const e = gpu.parseEngine(it.name);
        if (!e) continue;
        const k = e.pid + '|' + e.type;
        perType.set(k, (perType.get(k) || 0) + it.value);
        const ek = e.luid + '|' + e.engine;
        perEngine.set(ek, (perEngine.get(ek) || 0) + it.value);
      }
      const perPid = new Map();
      for (const [k, v] of perType) { const pid = Number(k.split('|')[0]); perPid.set(pid, Math.max(perPid.get(pid) || 0, Math.min(100, v))); }
      for (const [pid, v] of perPid) gpuBy.set(pid, (gpuBy.get(pid) || 0) + v);
      gpuTotal += perEngine.size ? Math.min(100, Math.max(...perEngine.values())) : 0;
      const pidOf = new Map((res[PID] || []).map((x) => [x.name, Math.round(x.value)]));
      let busy = 0;
      for (const it of res[PCPU] || []) {
        const base = it.name.replace(/#\d+$/, '');
        if (it.name === '_Total' || /^idle$/i.test(base)) continue; // _Total includes the Idle process
        busy += it.value / cores;
        if (SYSTEM.test(base)) continue;
        const pid = pidOf.get(it.name);
        if (!pid) continue;
        cpuBy.set(pid, (cpuBy.get(pid) || 0) + it.value / cores);
      }
      cpuTotal += Math.min(100, busy);
      n++;
    }
  } finally { c.close(); }
  if (!n) return null;
  const ownDir = path.dirname(ownExe).toLowerCase();
  const pids = new Set([...gpuBy.keys(), ...cpuBy.keys()]);
  const list = [];
  for (const pid of pids) {
    const g = (gpuBy.get(pid) || 0) / n, cp = (cpuBy.get(pid) || 0) / n;
    if (g < 3 && cp < 3) continue;
    if (pid === process.pid || pid === 0 || pid === 4) continue;
    const exe = win32.exePath(pid) || '';
    const name = exe ? path.basename(exe, path.extname(exe)) : 'pid ' + pid;
    if (exe && path.dirname(exe).toLowerCase() === ownDir) continue;
    if (SYSTEM.test(name)) continue;
    list.push({ pid, name, exe, gpu: Math.round(g), cpu: Math.round(cp), flag: flagFor(name, exe) });
  }
  list.sort((a, b) => (b.gpu + b.cpu) - (a.gpu + a.cpu));
  return { list, gpuTotal: Math.round(gpuTotal / n), cpuTotal: Math.round(cpuTotal / n) };
}

const GAME_DIRS = /\\(steamapps\\common|epic games|riot games|ubisoft game launcher\\games|gog galaxy\\games|ea games|xboxgames|battle\.net|games)\\/i;

const IGNORE = /^(dwm|csrss|explorer|searchhost|startmenuexperiencehost|shellexperiencehost|textinputhost|applicationframehost|systemsettings|nvcontainer|nvidia overlay|amdrsserv|radeonsoftware|obs64|discord|steamwebhelper|msedgewebview2)$/i;

/**
 * Samples Windows performance counters for `seconds` while the user plays.
 * Returns which process used the GPU most, on which adapter, how loaded the
 * GPU and the busiest CPU thread were, and a verdict.
 */
async function liveCheck({ seconds = 6, ownExe = process.execPath, onTick } = {}) {
  if (!isWin) return { error: 'not-windows' };
  const adapterList = (() => { try { return gpu.adapters(); } catch (e) { return []; } })();
  const byLuid = new Map(adapterList.map((a) => [a.luid, a]));
  const ENG = '\\GPU Engine(*)\\Utilization Percentage';
  const CPU = '\\Processor(*)\\% Processor Time';
  const MEM = '\\GPU Adapter Memory(*)\\Dedicated Usage';
  const c = new gpu.Counters([ENG, CPU, MEM]);
  if (!c.ok) return { error: 'counters', detail: c.error };

  const proc = new Map();   // pid|luid -> { sum of per-sample max engine-type load, n }
  const adapterLoad = new Map(); // luid -> sum of per-sample busiest engine
  const vram = new Map();
  const fg = new Map();     // foreground pid -> samples
  let cpuTotal = 0, cpuCoreMax = 0, samples = 0;

  try {
    c.sample();
    for (let s = 0; s < seconds; s++) {
      await new Promise((r) => setTimeout(r, 1000));
      const res = c.sample();
      const perProcType = new Map(); // pid|luid|type -> load
      const perEngine = new Map();   // luid|engine -> load
      for (const it of res[ENG] || []) {
        const e = gpu.parseEngine(it.name);
        if (!e) continue;
        const k = `${e.pid}|${e.luid}|${e.type}`;
        perProcType.set(k, (perProcType.get(k) || 0) + it.value);
        const ek = `${e.luid}|${e.engine}`;
        perEngine.set(ek, (perEngine.get(ek) || 0) + it.value);
      }
      const perProc = new Map();
      for (const [k, v] of perProcType) {
        const pk = k.split('|').slice(0, 2).join('|');
        perProc.set(pk, Math.max(perProc.get(pk) || 0, v));
      }
      for (const [k, v] of perProc) {
        const p = proc.get(k) || { sum: 0 };
        p.sum += Math.min(100, v);
        proc.set(k, p);
      }
      const perAdapter = new Map();
      for (const [k, v] of perEngine) {
        const luid = k.split('|')[0];
        perAdapter.set(luid, Math.max(perAdapter.get(luid) || 0, Math.min(100, v)));
      }
      for (const [luid, v] of perAdapter) adapterLoad.set(luid, (adapterLoad.get(luid) || 0) + v);
      for (const it of res[MEM] || []) {
        const luid = gpu.parseAdapterInstance(it.name);
        if (luid) vram.set(luid, Math.max(vram.get(luid) || 0, it.value));
      }
      const cpu = res[CPU] || [];
      const total = cpu.find((x) => x.name === '_Total');
      const cores = cpu.filter((x) => x.name !== '_Total').map((x) => Math.min(100, x.value));
      if (total) cpuTotal += Math.min(100, total.value);
      cpuCoreMax += cores.length ? Math.max(...cores) : 0;
      const fp = gpu.foregroundPid();
      if (fp) fg.set(fp, (fg.get(fp) || 0) + 1);
      samples++;
      if (onTick) onTick(s + 1, seconds);
    }
  } finally { c.close(); }

  if (!samples) return { error: 'no-samples' };

  // Busiest process that is not Windows itself or Lumora.
  const ownDir = path.dirname(ownExe).toLowerCase();
  const ranked = [...proc.entries()]
    .map(([k, p]) => { const [pid, luid] = k.split('|'); return { pid: Number(pid), luid, load: p.sum / samples }; })
    .sort((a, b) => b.load - a.load);
  let game = null;
  // The game is the window in front while measuring; fall back to the busiest GPU user.
  const ownPid = (pid) => { const exe = win32.exePath(pid) || ''; return !exe || pid === process.pid || path.dirname(exe).toLowerCase() === ownDir; };
  const front = [...fg.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0]).find((pid) => !ownPid(pid));
  const frontRow = front && ranked.find((r) => r.pid === front && r.load >= 1);
  if (frontRow) {
    const exe = win32.exePath(frontRow.pid) || '';
    const base = path.basename(exe, path.extname(exe));
    if (!IGNORE.test(base)) game = { ...frontRow, exe, name: base };
  }
  for (const r of game ? [] : ranked) {
    if (r.load < 3) break;
    const exe = win32.exePath(r.pid) || '';
    const base = path.basename(exe, path.extname(exe));
    if (!exe || IGNORE.test(base) || path.dirname(exe).toLowerCase() === ownDir || r.pid === process.pid) continue;
    game = { ...r, exe, name: base };
    break;
  }

  const result = {
    seconds: samples,
    cpu: Math.round(cpuTotal / samples),
    cpuCore: Math.round(cpuCoreMax / samples),
    adapters: adapterList.filter((a) => !a.software).map((a) => ({
      name: a.name, integrated: a.integrated,
      load: Math.round((adapterLoad.get(a.luid) || 0) / samples),
      vramUsedMB: Math.round((vram.get(a.luid) || 0) / 1048576), vramMB: a.vramMB
    }))
  };
  if (!game) {
    return { ...result, verdict: { level: 'info', title: 'Игра не найдена', text: 'Во время замера ни одна программа заметно не нагружала видеокарту. Запустите замер, сразу переключитесь в игру и подвигайтесь по карте.' } };
  }
  result.others = ranked
    .filter((r) => r.pid !== game.pid && r.load >= 5 && r.pid !== process.pid)
    .slice(0, 6)
    .map((r) => { const exe = win32.exePath(r.pid) || ''; const name = exe ? path.basename(exe, path.extname(exe)) : 'pid ' + r.pid; return { name, exe, load: Math.round(r.load), flag: flagFor(name, exe) }; })
    .filter((r) => !SYSTEM.test(r.name) && !(r.exe && path.dirname(r.exe).toLowerCase() === ownDir))
    .slice(0, 4);
  const ad = byLuid.get(game.luid);
  const adLoad = Math.round((adapterLoad.get(game.luid) || 0) / samples);
  const used = vram.get(game.luid) || 0;
  result.game = { name: game.name, exe: game.exe, gpu: ad ? ad.name : 'неизвестная видеокарта', integrated: !!(ad && ad.integrated), load: Math.round(game.load), adapterLoad: adLoad };
  result.vram = ad && ad.vramMB ? { usedMB: Math.round(used / 1048576), totalMB: ad.vramMB } : null;
  result.verdict = verdict(result);
  return result;
}

function verdict(r) {
  const g = r.game;
  const notes = [];
  if (r.vram && r.vram.totalMB && r.vram.usedMB / r.vram.totalMB > 0.92) {
    notes.push(`Видеопамять заполнена (${(r.vram.usedMB / 1024).toFixed(1)} из ${(r.vram.totalMB / 1024).toFixed(0)} ГБ): снизьте качество текстур.`);
  }
  for (const o of r.others || []) {
    if (o.flag || o.load >= 15) notes.push(`Пока вы играли, видеокарту грузил ещё ${o.name} (${o.load}%)${o.flag ? ' — ' + o.flag : ''}${o.exe ? ': ' + o.exe : ''}. Если это не ваша программа — проверьте ПК антивирусом.`);
  }
  if (g.integrated) {
    return { level: 'bad', title: `${g.name} идёт на встроенной графике`, text: `Игру считает ${g.gpu}, а не дискретная видеокарта. Переткните кабель монитора в видеокарту. Если он уже там: Параметры → Система → Дисплей → Графика → ${g.name} → «Высокая производительность» (или функция «Видеокарта для игр» в Буст FPS).`, notes };
  }
  if (g.adapterLoad >= 90) {
    return { level: 'ok', title: `Видеокарта загружена на ${g.adapterLoad}%`, text: `${g.gpu} работает на пределе: FPS ограничен её мощностью. Чтобы поднять FPS — снизьте разрешение или графику, включите DLSS/FSR (режим «Производительность»), на RTX 40/50 — генерацию кадров. Потато-графика в Lumora делает это одной кнопкой.`, notes };
  }
  if (r.cpuCore >= 85) {
    return { level: 'warn', title: `Упор в процессор: одно ядро загружено на ${r.cpuCore}%`, text: `Видеокарта загружена только на ${g.adapterLoad}%, а главный поток игры упирается в процессор. Помогает: закрыть фоновые программы (браузер, Discord-оверлей), ограничить дальность прорисовки и количество объектов/игроков, включить высокий приоритет в Буст FPS.`, notes };
  }
  return { level: 'warn', title: `Видеокарта недогружена: ${g.adapterLoad}%`, text: `${g.gpu} простаивает, значит FPS держит что-то другое. Почти всегда это ограничитель: V-Sync или лимит FPS в настройках игры, «Макс. частота кадров» в панели NVIDIA/AMD, или игра в оконном режиме. Проверьте их и поставьте лимит выше частоты монитора или «без ограничений». Если лимитов нет — игру держит процессор или сам движок (в Unity-играх с большим количеством игроков так бывает часто).`, notes };
}

module.exports = { systemCheck, liveCheck, backgroundLoad, flagFor, systemInfo, nvidiaVersion, verdict };
