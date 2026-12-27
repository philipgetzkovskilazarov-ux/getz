/* Състояние: описание на параметрите, палитри, стилове, стойности във времето, отмяна. Без DOM. */
'use strict';
(() => {
const Z = globalThis.NB, { P, ALGOS, ALGO, FX, clamp } = Z;
const A = Z.app = { T: 0, playing: false, busy: false, src: null };

/* Връзка между модулите. Събития: rebuild (нов панел), draw (нов кадър), time (сменен момент), keys (ключови кадри), media (нов файл) */
const subs = {};
A.on = (names, f) => names.split(' ').forEach(n => (subs[n] ??= []).push(f));
A.emit = n => (subs[n] || []).forEach(f => f());

A.TONE = [P('bright', 'Яркост', -100, 100, 0), P('contrast', 'Контраст', -100, 100, 0), P('gamma', 'Гама', .2, 4, 1, .05), P('sat', 'Наситеност', 0, 300, 100), P('sharp', 'Рязкост', 0, 200, 40), P('invert', 'Негатив', 0, 1, 0)];
A.MOVE = [P('cycles', 'Движение на шарката (цикли)', -12, 12, 0), P('noise', 'Шум в растера', 0, 100, 0), P('flick', 'Трептене (смени в секунда)', 0, 30, 0), P('wamp', 'Огъване на образа', 0, 60, 0, .5), P('wper', 'Дължина на огъването', 4, 200, 40), P('wcyc', 'Движение на огъването (цикли)', -8, 8, 1)];
const PALS = A.PALS = { 'Керемида': ['#1d1a2f','#c8402f','#f2a03d','#f7ecd0'], 'Мастило': ['#17181c','#f3efe3'], 'Черно и бяло': ['#000000','#ffffff'], 'Зелен екран': ['#0b2316','#2c6b3a','#86b83c','#dcea9a'], 'Лагуна': ['#14213f','#1f6f8b','#6fc7bd','#f4f0dc'], 'Слива': ['#231233','#7a2d6f','#e8697d','#ffd6b0'], 'Кехлибар': ['#1a0f05','#8a4309','#ffb52e'], 'Нощно синьо': ['#0d1033','#5aa9ff'], 'Риза CMY': ['#22212b','#e5358b','#1b9fd8','#ffd91f','#fbf8f0'], 'Осем основни': ['#000000','#0000ff','#00ff00','#00ffff','#ff0000','#ff00ff','#ffff00','#ffffff'], 'Сиви стъпки': ['#101010','#505050','#a0a0a0','#f0f0f0'] };
Object.assign(PALS, { 'Фосфор': ['#050a07','#0f3d22','#1fa34f','#5dff8f','#e6ffe9'], 'Киселина': ['#0a0c08','#3d5200','#c8ff2e'], 'Неон': ['#0a0618','#4b1d8f','#ff2e88','#2ee6ff','#f4f0ff'], 'Аларма': ['#0b0708','#5c0f1e','#ff2b4a','#ffd9d2'], 'Лед': ['#05080f','#123a5c','#2ea8e6','#d8f6ff'], 'Конзола': ['#1b2b1a','#3f6135','#8da834','#c6d667'] });
/* cat: раздел; palette: число = толкова цвята, извлечени от самия образ */
A.CATS = ['ASCII', 'Растер', 'Глич', 'Моите'];
const T = 'ASCII', R = 'Растер', Q = 'Глич';
A.PRESETS = {
  'Терминал': { cat: T, algo: 'ascF', scale: 2, palette: PALS['Фосфор'], vals: { 't.gamma': 1.6 }, fx: [['glow', { amt: 60, rad: 14 }]] },
  'Цифров дъжд': { cat: T, algo: 'ascM', scale: 1, palette: PALS['Фосфор'], vals: { 'm.cycles': 1, 't.gamma': 1.6 }, fx: [['glow', { amt: 90, rad: 18 }]] },
  'Двоичен код': { cat: T, algo: 'asc01', scale: 1, palette: PALS['Киселина'], vals: { 'm.flick': 6, 't.gamma': 1.6 } },
  'Хекс дъмп': { cat: T, algo: 'ascX', scale: 1, palette: PALS['Лед'], vals: { 't.gamma': 1.6 }, fx: [['scan', { amt: 30, gap: 4 }]] },
  'Брайл': { cat: T, algo: 'ascD', scale: 1, palette: ['#0a0c08', '#f2f5ea'], vals: { 't.contrast': 15 } },
  'Блокчета': { cat: T, algo: 'ascB', scale: 2, palette: 12, mode: 'rgb' },
  'Чертеж': { cat: T, algo: 'ascE', scale: 1, palette: PALS['Лед'], vals: { 't.gamma': 1.6, 'a.ascE.edge': 14 } },
  'Пишеща машина': { cat: T, algo: 'ascC', scale: 1, palette: ['#17181c', '#eae6d8'], vals: { 'a.ascC.inv': 1 } },
  'Подпис': { cat: T, algo: 'ascT', scale: 1, palette: PALS['Аларма'], vals: { 't.gamma': 1.8 } },
  'Плакат': { cat: R, algo: 'atk', scale: 3, palette: PALS['Керемида'] },
  'Вестник': { cat: R, algo: 'dots', scale: 1, palette: PALS['Мастило'], vals: { 'a.dots.cell': 7 } },
  'Аркада': { cat: R, algo: 'bayer4', scale: 5, palette: 8, mode: 'rgb' },
  'Вълни': { cat: R, algo: 'mL', scale: 2, palette: PALS['Нощно синьо'], vals: { 'm.cycles': 1, 'a.mL.amount': 150, 'a.mL.period': 7 }, fx: [['glow', {}]] },
  'Монитор': { cat: R, algo: 'bayer4', scale: 4, palette: PALS['Зелен екран'], fx: [['glow', { amt: 50 }], ['scan', { cyc: 2 }], ['vign', {}]] },
  'Печат CMYK': { cat: R, algo: 'cmyk', scale: 1, palette: PALS['Риза CMY'], mode: 'rgb', vals: { 'a.cmyk.cell': 7 } },
  'Гравюра': { cat: R, algo: 'waves', scale: 1, palette: PALS['Мастило'], vals: { 'a.waves.cell': 7, 'a.waves.wl': 180, 'a.waves.amp': 1.2 } },
  'Джобна конзола': { cat: R, algo: 'bayer2', scale: 6, palette: PALS['Конзола'] },
  'Неонов град': { cat: R, algo: 'blue', scale: 2, palette: PALS['Неон'], fx: [['glow', { amt: 110, rad: 40 }]] },
  'Радар': { cat: R, algo: 'rings', scale: 1, palette: PALS['Фосфор'], vals: { 'a.rings.cell': 8, 'm.cycles': 2 }, fx: [['glow', { amt: 70 }]] },
  'Срив': { cat: Q, algo: 'slip', scale: 3, palette: PALS['Слива'], vals: { 'm.flick': 8 }, fx: [['blocks', { flick: 8 }], ['chroma', { amt: 8 }]] },
  'Стичане': { cat: Q, algo: 'sort', scale: 3, palette: PALS['Лагуна'], vals: { 'a.sort.cut': 40 } },
  'Видеокасета': { cat: Q, algo: 'ign', scale: 3, palette: 10, mode: 'rgb', fx: [['tear', { amt: 26, prob: 18, flick: 8 }], ['chroma', { amt: 6 }], ['scan', { amt: 40, cyc: 3 }], ['grain', { flick: 12 }]] },
  'Пробив': { cat: Q, algo: 'blk', scale: 2, palette: PALS['Киселина'], vals: { 'm.flick': 6, 'a.blk.prob': 22 }, fx: [['chroma', { amt: 10 }], ['tear', { flick: 6 }]] },
  'Аларма': { cat: Q, algo: 'xor', scale: 2, palette: PALS['Аларма'], vals: { 'm.cycles': 1 }, fx: [['glow', { amt: 60 }], ['scan', {}]] },
  'Разтопено': { cat: Q, algo: 'melt', scale: 2, palette: PALS['Неон'], vals: { 'm.cycles': 1 }, fx: [['mask', { amt: 25 }], ['glow', { amt: 70 }]] },
  'Фрактал': { cat: Q, algo: 'sierp', scale: 3, palette: PALS['Слива'] },
  'Препълване': { cat: Q, algo: 'over', scale: 2, palette: 8, mode: 'rgb', vals: { 'a.over.gain': 150 } },
};
const fresh = A.fresh = () => ({ v: 1, algo: 'atk', mode: 'lum', linear: false, scale: 3, max: 1400, palette: PALS['Керемида'].slice(), dur: 3, fps: 24, seed: 1, vals: {}, keys: {}, fx: [], uid: 1, preset: '', text: 'NIPPLE BOY ' });
A.S = fresh();
A.presetState = (name, o) => {
  if (name.startsWith('u:')) return A.userState(name, o);
  const p = A.PRESETS[name], s = { ...fresh(), max: o.max, seed: o.seed, fps: o.fps, dur: o.dur, algo: p.algo, scale: p.scale, mode: p.mode || 'lum', vals: { ...p.vals }, preset: name, text: o.text };
  s.palette = typeof p.palette === 'number' ? Z.extract(A.sample(72), p.palette) : p.palette.slice();
  for (const [type, v] of p.fx || []) A.addFx(s, type, v);
  return s;
};
A.addFx = (s, type, v = {}) => { const id = s.uid++; s.fx.push({ id, type, on: true }); for (const k in v) s.vals[`f.${id}.${k}`] = v[k]; };
A.dropFx = (s, f) => { s.fx.splice(s.fx.indexOf(f), 1); for (const o of [s.vals, s.keys]) for (const k in o) if (k.startsWith(`f.${f.id}.`)) delete o[k]; };

/* Път на параметър: t.* тонове, m.* движение, a.<алгоритъм>.*, f.<ефект>.* */
const defs = new Map([...A.TONE.map(p => ['t.' + p.id, p]), ...A.MOVE.map(p => ['m.' + p.id, p]), ...ALGOS.flatMap(a => a.params.map(p => [`a.${a.id}.${p.id}`, p]))]);
const defOf = A.defOf = (path, s = A.S) => { const m = path.split('.'); return m[0] === 'f' ? FX[s.fx.find(f => f.id == m[1])?.type]?.params.find(p => p.id === m[2]) : defs.get(path); };
A.val = (path, t = A.T, s = A.S) => {
  const k = s.keys[path]; if (!k?.length) return s.vals[path] ?? defOf(path, s).def;
  if (t <= k[0].t) return k[0].v;
  for (let i = 1; i < k.length; i++) if (t < k[i].t) { const a = k[i - 1], b = k[i]; let u = (t - a.t) / (b.t - a.t); if (a.e === 'hold') return a.v; if (a.e === 'io') u = u * u * (3 - 2 * u); return a.v + (b.v - a.v) * u; }
  return k[k.length - 1].v;
};
A.group = (list, pre, t, s) => Object.fromEntries(list.map(p => [p.id, A.val(pre + p.id, t, s)]));

/* ---------- Ключови кадри ---------- */
A.eps = () => .5 / A.S.fps;
const at = path => A.S.keys[path]?.find(q => Math.abs(q.t - A.T) < A.eps());
A.setVal = (path, v) => {
  const p = defOf(path); v = clamp(Number.isFinite(+v) ? +v : p.def, p.min, p.max);
  const k = A.S.keys[path]; if (!k) { A.S.vals[path] = v; return; }
  const f = at(path); if (f) f.v = v; else { k.push({ t: A.T, v, e: 'io' }); k.sort((a, b) => a.t - b.t); }
};
A.dropKey = (path, f) => { const k = A.S.keys[path]; k.splice(k.indexOf(f), 1); if (!k.length) { A.S.vals[path] = f.v; delete A.S.keys[path]; } };
A.toggleKey = path => { const f = at(path); if (f) A.dropKey(path, f); else { const v = A.val(path); A.S.keys[path] ??= []; A.setVal(path, v); } A.commit(); A.emit('keys'); A.emit('time'); A.emit('draw'); };
A.fitTime = (s, limit = Infinity) => { s.dur = Math.min(s.dur, limit); for (const k in s.keys) s.keys[k].forEach(q => q.t = Math.min(q.t, s.dur)); return s; };
/* Има ли каквото и да е движение в сегашния проект */
A.moves = () => {
  const S = A.S, a = ALGO[S.algo], on = p => S.keys[p]?.length > 1 || A.val(p) !== 0;
  if (A.src?.kind === 'video' || Object.values(S.keys).some(k => k.length > 1)) return true;
  return (!!a.anim && on('m.cycles')) || (on('m.flick') && (on('m.noise') || !!a.flick)) || (on('m.wamp') && on('m.wcyc')) || S.fx.some(f => f.on && FX[f.type].params.some(p => /^(cyc|flick)$/.test(p.id) && on(`f.${f.id}.${p.id}`)));
};

/* ---------- Отмяна ---------- */
let hist = [], hp = 0; A.resetHistory = () => { hist = [JSON.stringify(A.S)]; hp = 0; A.emit('history'); };
A.commit = () => { const j = JSON.stringify(A.S); if (j === hist[hp]) return; hist = hist.slice(0, hp + 1); hist.push(j); if (hist.length > 100) hist.shift(); hp = hist.length - 1; A.emit('history'); };
A.canUndo = () => hp > 0; A.canRedo = () => hp < hist.length - 1;
A.travel = d => { if (!hist[hp + d]) return; hp += d; A.S = A.fitTime(JSON.parse(hist[hp]), A.maxDur()); A.emit('history'); A.emit('rebuild'); A.seek(Math.min(A.T, A.S.dur)); };
A.change = f => { f(A.S); A.commit(); A.emit('rebuild'); A.emit('draw'); };
A.maxDur = () => A.src?.kind === 'video' ? A.src.el.duration : 600;

/* Проверка на зареден проект: връща чисто състояние или хвърля грешка */
A.cleanState = raw => {
  const s = { ...fresh(), preset: '' }, need = c => { if (!c) throw Error('невалиден проект'); }, num = (k, a, b, r) => { if (raw[k] !== undefined) { need(Number.isFinite(raw[k])); s[k] = clamp(r ? Math.round(raw[k]) : raw[k], a, b); } };
  need(raw && typeof raw === 'object' && Object.hasOwn(ALGO, raw.algo)); s.algo = raw.algo; s.mode = raw.mode === 'rgb' ? 'rgb' : 'lum'; s.linear = !!raw.linear;
  num('scale', 1, 32, 1); num('max', 200, 4000, 1); num('dur', .2, 600); num('fps', 1, 60, 1); num('seed', 1, 999, 1);
  need(Array.isArray(raw.palette) && raw.palette.length > 1 && raw.palette.length <= 32 && raw.palette.every(c => /^#[0-9a-f]{6}$/i.test(c))); s.palette = raw.palette.map(c => c.toLowerCase());
  const ids = new Set(); s.fx = (Array.isArray(raw.fx) ? raw.fx : []).filter(f => f && Object.hasOwn(FX, f.type) && Number.isInteger(f.id) && f.id > 0 && !ids.has(f.id) && ids.add(f.id)).map(f => ({ id: f.id, type: f.type, on: !!f.on })); s.uid = 1 + Math.max(0, ...s.fx.map(f => f.id));
  const fit = (path, v) => { const p = defOf(path, s); return p && Number.isFinite(v) ? clamp(v, p.min, p.max) : null; };
  for (const [k, v] of Object.entries(raw.vals || {})) { const x = fit(k, v); if (x !== null) s.vals[k] = x; }
  for (const [k, l] of Object.entries(raw.keys || {})) { const q = (Array.isArray(l) ? l : []).filter(z => z && Number.isFinite(z.t) && fit(k, z.v) !== null).map(z => ({ t: clamp(z.t, 0, s.dur), v: fit(k, z.v), e: ['lin', 'hold'].includes(z.e) ? z.e : 'io' })).sort((a, b) => a.t - b.t); if (q.length) s.keys[k] = q; }
  if (typeof raw.preset === 'string' && Object.hasOwn(A.PRESETS, raw.preset)) s.preset = raw.preset;
  if (typeof raw.text === 'string') s.text = raw.text.slice(0, 200);
  return s;
};
})();
