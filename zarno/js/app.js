/* Зърно — интерфейс, времева линия и експорт */
'use strict';
(() => {
const Z = globalThis.Zarno, { P, ALGOS, ALGO, FX, clamp } = Z, $ = id => document.getElementById(id);
const el = (t, a = {}, ...c) => { const e = document.createElement(t); for (const k in a) k.startsWith('on') ? e[k] = a[k] : k in e && k !== 'list' ? e[k] = a[k] : e.setAttribute(k, a[k]); e.append(...c.filter(x => x != null)); return e; };

const TONE = [P('bright', 'Яркост', -100, 100, 0), P('contrast', 'Контраст', -100, 100, 0), P('gamma', 'Гама', .2, 4, 1, .05), P('sat', 'Наситеност', 0, 300, 100), P('sharp', 'Рязкост', 0, 200, 40), P('invert', 'Негатив', 0, 1, 0)];
const MOVE = [P('cycles', 'Движение на шарката (цикли)', -12, 12, 0), P('noise', 'Шум в растера', 0, 100, 0), P('flick', 'Трептене (смени в секунда)', 0, 30, 0), P('wamp', 'Огъване на образа', 0, 60, 0, .5), P('wper', 'Дължина на огъването', 4, 200, 40), P('wcyc', 'Движение на огъването (цикли)', -8, 8, 1)];
const PALS = { 'Керемида': ['#1d1a2f','#c8402f','#f2a03d','#f7ecd0'], 'Мастило и хартия': ['#17181c','#f3efe3'], 'Черно и бяло': ['#000000','#ffffff'], 'Зелен екран': ['#0b2316','#2c6b3a','#86b83c','#dcea9a'], 'Лагуна': ['#14213f','#1f6f8b','#6fc7bd','#f4f0dc'], 'Слива': ['#231233','#7a2d6f','#e8697d','#ffd6b0'], 'Кехлибар': ['#1a0f05','#8a4309','#ffb52e'], 'Риза CMY': ['#22212b','#e5358b','#1b9fd8','#ffd91f','#fbf8f0'], 'Осем основни': ['#000000','#0000ff','#00ff00','#00ffff','#ff0000','#ff00ff','#ffff00','#ffffff'], 'Сиви стъпки': ['#101010','#505050','#a0a0a0','#f0f0f0'] };
const PRESETS = {
  'Плакат': { algo: 'atk', scale: 3, palette: PALS['Керемида'], mode: 'lum' },
  'Вестник': { algo: 'dots', scale: 1, palette: PALS['Мастило и хартия'], mode: 'lum', vals: { 'a.dots.cell': 7 } },
  'Релеф с вълни': { algo: 'mL', scale: 2, palette: ['#0d1033','#5aa9ff'], mode: 'lum', dur: 3, vals: { 'm.cycles': 1, 'a.mL.amount': 150, 'a.mL.period': 7 }, fx: [['glow', {}]] },
  'Стар монитор': { algo: 'bayer4', scale: 4, palette: PALS['Зелен екран'], mode: 'lum', fx: [['glow', { amt: 50 }], ['scan', { cyc: 2 }], ['vign', {}]] },
  'Счупен файл': { algo: 'slip', scale: 3, palette: PALS['Слива'], mode: 'lum', vals: { 'm.flick': 8 }, fx: [['blocks', { flick: 8 }], ['chroma', { amt: 8 }]] },
  'Четирицветен печат': { algo: 'cmyk', scale: 1, palette: PALS['Риза CMY'], mode: 'rgb', vals: { 'a.cmyk.cell': 7 } },
};

/* ---------- Състояние ---------- */
const fresh = () => ({ v: 1, algo: 'atk', mode: 'lum', linear: false, scale: 3, max: 1400, palette: PALS['Керемида'].slice(), dur: 3, fps: 24, seed: 1, vals: {}, keys: {}, fx: [], uid: 1 });
let S = fresh(), T = 0, playing = false, sel = null, zoom = 'fit', showOrig = false, busy = false;
let src = null; // { el, w, h, kind, blob, name }
let hist = [JSON.stringify(S)], hp = 0;

const algoParams = () => ALGO[S.algo].params;
const defs = new Map([...TONE.map(p => ['t.' + p.id, p]), ...MOVE.map(p => ['m.' + p.id, p]), ...ALGOS.flatMap(a => a.params.map(p => [`a.${a.id}.${p.id}`, p]))]);
const defOf = path => { const m = path.split('.'); return m[0] === 'f' ? FX[S.fx.find(f => f.id == m[1])?.type]?.params.find(p => p.id === m[2]) : defs.get(path); };
const base = path => S.vals[path] ?? defOf(path).def;
function val(path, t) {
  const k = S.keys[path]; if (!k?.length) return base(path);
  if (t <= k[0].t) return k[0].v;
  for (let i = 1; i < k.length; i++) if (t < k[i].t) { const a = k[i - 1], b = k[i]; let u = (t - a.t) / (b.t - a.t); if (a.e === 'hold') return a.v; if (a.e === 'io') u = u * u * (3 - 2 * u); return a.v + (b.v - a.v) * u; }
  return k[k.length - 1].v;
}
const group = (list, pre, t) => Object.fromEntries(list.map(p => [p.id, val(pre + p.id, t)]));
function commit() {
  const j = JSON.stringify(S); if (j === hist[hp]) return;
  hist = hist.slice(0, hp + 1); hist.push(j); if (hist.length > 100) hist.shift(); hp = hist.length - 1; histBtns();
}
const histBtns = () => { $('undo').disabled = hp === 0; $('redo').disabled = hp === hist.length - 1; };
function travel(d) { if (!hist[hp + d]) return; hp += d; S = JSON.parse(hist[hp]); sel = null; T = Math.min(T, S.dur); histBtns(); rebuild(); }

/* ---------- Рендер ---------- */
const gc = document.createElement('canvas'), gx = gc.getContext('2d', { willReadFrequently: true });
const view = $('view'), vx = view.getContext('2d');
function gridSize() {
  const r = Math.min(1, S.max / Math.max(src.w, src.h)), s = S.scale;
  return { gw: Math.max(2, Math.round(src.w * r / s)), gh: Math.max(2, Math.round(src.h * r / s)) };
}
function renderIdx(t) {
  const { gw, gh } = gridSize();
  if (gc.width !== gw || gc.height !== gh) { gc.width = gw; gc.height = gh; }
  gx.imageSmoothingQuality = 'high'; gx.clearRect(0, 0, gw, gh); gx.drawImage(src.el, 0, 0, gw, gh);
  const im = gx.getImageData(0, 0, gw, gh), m = group(MOVE, 'm.', t), u = t / S.dur;
  const r = Z.dither(im.data, gw, gh, { algo: S.algo, p: group(algoParams(), `a.${S.algo}.`, t), palette: S.palette.map(Z.hexToRgb), mode: S.mode, linear: S.linear, tone: group(TONE, 't.', t), seed: S.seed,
    phase: Math.round(m.cycles) * u, noise: m.noise, frame: Math.floor(t * m.flick + 1e-6), warp: m.wamp > 0 && { amp: m.wamp, period: m.wper, ph: Math.round(m.wcyc) * u } });
  return { r, gw, gh };
}
function renderFrame(t, cell = S.scale) {
  const { r, gw, gh } = renderIdx(t), W = gw * cell, H = gh * cell, d = Z.expand(r, gw, gh, cell);
  for (const f of S.fx) if (f.on) FX[f.type].f(d, W, H, group(FX[f.type].params, `f.${f.id}.`, t), { k: cell / S.scale, t: t / S.dur, sec: t, seed: S.seed + f.id });
  return new ImageData(d, W, H);
}
const put = (cv, im) => { if (cv.width !== im.width || cv.height !== im.height) { cv.width = im.width; cv.height = im.height; } cv.getContext('2d').putImageData(im, 0, 0); };
let queued = false;
const draw = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; if (!busy) paint(); }); } };
function paint() {
  if (!src) return;
  const t0 = performance.now(), { gw, gh } = gridSize(), W = gw * S.scale, H = gh * S.scale;
  if (showOrig) { view.width = W; view.height = H; vx.drawImage(src.el, 0, 0, W, H); }
  else { const cap = playing ? 800 : 1400; put(view, renderFrame(T, clamp(Math.floor(cap / Math.max(gw, gh)), 1, S.scale))); }
  const st = $('stage'), z = zoom === 'fit' ? Math.min((st.clientWidth - 32) / W, (st.clientHeight - 32) / H) : zoom;
  view.style.width = W * z + 'px'; view.style.height = H * z + 'px'; view.style.imageRendering = W * z >= view.width ? 'pixelated' : 'auto';
  $('info').value = `${W}×${H}, растер ${gw}×${gh}, ${Math.round(performance.now() - t0)} ms`;
  $('clock').value = `${T.toFixed(2)} / ${S.dur.toFixed(2)} с`; headPos();
}

/* ---------- Време ---------- */
let last = 0;
function loop(now) {
  if (!playing) return;
  if (src.kind === 'video') { T = Math.min(src.el.currentTime, S.dur); if (src.el.ended || T >= S.dur - .02) { src.el.currentTime = 0; src.el.play(); } }
  else T = (T + (now - last) / 1000) % S.dur;
  last = now; paint(); syncRows(); requestAnimationFrame(loop);
}
function play(on) {
  if (on === playing) return; playing = on; $('play').textContent = on ? 'Пауза' : 'Пусни'; last = performance.now();
  if (src.kind === 'video') on ? src.el.play() : src.el.pause();
  on ? requestAnimationFrame(loop) : seek(T);
}
const vseek = t => new Promise((ok, no) => { const v = src.el, tm = setTimeout(() => done(no, Error('Видеото не отговаря при превъртане')), 10000), done = (f, x) => { clearTimeout(tm); v.onseeked = null; f(x); }; v.onseeked = () => done(ok); v.currentTime = Math.min(t, Math.max(0, v.duration - .001)); });
let seeking = false, want = null;
async function seek(t) {
  T = clamp(t, 0, S.dur); syncRows(); headPos();
  if (src.kind !== 'video') return draw();
  want = T; if (seeking) return; seeking = true;
  try { while (want !== null && !playing && !busy) { const w = want; want = null; await vseek(w); paint(); } } catch (e) { toast(e.message); }
  seeking = false;
}

/* ---------- Панел ---------- */
let rows = [];
function slider(p, path) {
  const id = 'i' + path.replace(/\W/g, '_'), bool = p.min === 0 && p.max === 1 && p.step === 1;
  const key = el('button', { className: 'kb', textContent: '◆', title: 'Ключов кадър в текущия момент', 'aria-label': 'Ключов кадър: ' + p.l, onclick: () => { toggleKey(path); } });
  const set = (v, done) => { v = clamp(+v || 0, p.min, p.max); if (S.keys[path]) setKey(path, v); else S.vals[path] = v; draw(); sync(); if (done) { commit(); if (S.keys[path]) lanes(); } };
  let sync, row;
  if (bool) {
    const c = el('input', { type: 'checkbox', id, onchange: () => set(c.checked ? 1 : 0, true) });
    sync = () => { c.checked = val(path, T) >= .5; }; row = el('div', { className: 'check' }, c, el('label', { htmlFor: id }, p.l));
  } else {
    const a = { min: p.min, max: p.max, step: p.step };
    const r = el('input', { type: 'range', id, ...a, oninput: () => set(r.value), onchange: () => set(r.value, true), ondblclick: () => set(p.def, true) });
    const n = el('input', { type: 'number', ...a, 'aria-label': p.l, onchange: () => set(n.value, true) });
    sync = () => { const v = val(path, T); r.value = v; if (document.activeElement !== n || S.keys[path]) n.value = +v.toFixed(2); key.classList.toggle('on', !!S.keys[path]); };
    row = el('div', { className: 'row' }, el('label', { htmlFor: id }, p.l), r, n, key);
  }
  sync(); rows.push(sync); return row;
}
const syncRows = () => rows.forEach(f => f());
const openSec = { 'Дитъринг': 1, 'Палитра': 1, 'Ефекти': 1 };
const section = (n, ...c) => el('details', { open: !!openSec[n], ontoggle: e => openSec[n] = e.target.open }, el('summary', {}, n), ...c);
const change = f => { f(); commit(); rebuild(); };
const pick = (label, opts, value, f) => { const s = el('select', { 'aria-label': label, onchange: () => f(s.value) }, ...opts); s.value = value; return s; };
const opt = (v, t) => el('option', { value: v }, t);

function rebuild() {
  if (S.fx.some(f => !FX[f.type])) S.fx = S.fx.filter(f => FX[f.type]);
  rows = []; const a = ALGO[S.algo], pn = $('panel'), top = pn.scrollTop, groups = [...new Set(ALGOS.map(x => x.g))];
  const step = d => change(() => S.algo = ALGOS[(ALGOS.indexOf(a) + d + ALGOS.length) % ALGOS.length].id);
  const num = (l, k, min, max, note) => { const n = el('input', { type: 'range', min, max, step: k === 'max' ? 100 : 1, value: S[k], id: 's' + k, oninput: () => { S[k] = +n.value; m.value = n.value; draw(); }, onchange: commit }), m = el('input', { type: 'number', min, max, value: S[k], 'aria-label': l, onchange: () => { S[k] = clamp(Math.round(+m.value) || min, min, max); m.value = n.value = S[k]; commit(); draw(); } }); return el('div', { className: 'row' }, el('label', { htmlFor: 's' + k }, l), n, m); };
  const palName = Object.keys(PALS).find(k => PALS[k].join() === S.palette.join()) || '';
  pn.replaceChildren(
    section('Дитъринг',
      el('div', { className: 'line' }, pick('Готов стил', [opt('', 'Готов стил…'), ...Object.keys(PRESETS).map(k => opt(k, k))], '', applyPreset)),
      el('div', { className: 'line' }, pick('Алгоритъм', groups.map(g => el('optgroup', { label: g }, ...ALGOS.filter(x => x.g === g).map(x => opt(x.id, x.n)))), S.algo, v => change(() => S.algo = v)),
        el('button', { textContent: '‹', 'aria-label': 'Предишен алгоритъм', onclick: () => step(-1) }), el('button', { textContent: '›', 'aria-label': 'Следващ алгоритъм', onclick: () => step(1) })),
      num('Размер на пиксела', 'scale', 1, 32), ...a.params.map(p => slider(p, `a.${a.id}.${p.id}`))),
    section('Палитра', ...(a.ownPalette ? [el('p', { className: 'note' }, 'Този алгоритъм печата с четири мастила и не използва палитрата.')] : [
      el('div', { className: 'line' }, pick('Палитра', [opt('', 'Собствена'), ...Object.keys(PALS).map(k => opt(k, k))], palName, v => v && change(() => S.palette = PALS[v].slice()))),
      el('div', { className: 'sw' }, ...S.palette.map((c, i) => el('span', {}, el('input', { type: 'color', value: c, 'aria-label': 'Цвят ' + (i + 1), oninput: e => { S.palette[i] = e.target.value; draw(); }, onchange: () => { commit(); rebuild(); } }), S.palette.length > 2 ? el('button', { textContent: '×', 'aria-label': 'Премахни цвят ' + (i + 1), onclick: () => change(() => S.palette.splice(i, 1)) }) : null)),
        S.palette.length < 32 ? el('button', { textContent: '+', 'aria-label': 'Добави цвят', onclick: () => change(() => S.palette.push('#888888')) }) : null),
      el('div', { className: 'line' }, (() => { const s = pick('Брой цветове', [2,3,4,5,6,8,12,16].map(n => opt(n, n + ' цвята')), exN, v => exN = +v); return s; })(), el('button', { textContent: 'Извлечи от образа', onclick: extractPal })),
      el('div', { className: 'line' }, el('button', { textContent: 'Запази палитра', onclick: () => save(new Blob([S.palette.join('\n') + '\n'], { type: 'text/plain' }), 'палитра.hex') }), el('button', { textContent: 'Зареди палитра', onclick: loadPal })),
      el('div', { className: 'line' }, pick('Избор на цвят', [opt('lum', 'Цветове по яркост'), opt('rgb', 'Най-близък цвят')], S.mode, v => change(() => S.mode = v))),
      el('div', { className: 'check' }, el('input', { type: 'checkbox', id: 'lin', checked: S.linear, onchange: e => change(() => S.linear = e.target.checked) }), el('label', { htmlFor: 'lin' }, 'Линейна светлина (физически точни тонове)'))])),
    section('Тонове', ...TONE.map(p => slider(p, 't.' + p.id))),
    section('Движение', a.anim ? null : el('p', { className: 'note' }, 'Шарката на този алгоритъм няма фаза. За движение използвайте шум с трептене или огъване.'), ...MOVE.filter(p => a.anim || p.id !== 'cycles').map(p => slider(p, 'm.' + p.id))),
    section('Ефекти', el('div', { className: 'line' }, pick('Добави ефект', [opt('', 'Добави ефект…'), ...Object.entries(FX).map(([k, f]) => opt(k, f.n))], '', v => v && change(() => S.fx.push({ id: S.uid++, type: v, on: true })))),
      ...S.fx.map((f, i) => { const F = FX[f.type], mv = d => change(() => { S.fx.splice(i, 1); S.fx.splice(i + d, 0, f); }); return el('div', { className: 'fx' }, el('div', { className: 'top' },
        el('input', { type: 'checkbox', checked: f.on, id: 'fx' + f.id, onchange: e => change(() => f.on = e.target.checked) }), el('label', { htmlFor: 'fx' + f.id }, F.n),
        el('button', { textContent: '↑', disabled: !i, 'aria-label': 'Нагоре: ' + F.n, onclick: () => mv(-1) }), el('button', { textContent: '↓', disabled: i === S.fx.length - 1, 'aria-label': 'Надолу: ' + F.n, onclick: () => mv(1) }),
        el('button', { textContent: '×', 'aria-label': 'Премахни: ' + F.n, onclick: () => change(() => { S.fx.splice(i, 1); for (const o of [S.vals, S.keys]) for (const k in o) if (k.startsWith(`f.${f.id}.`)) delete o[k]; }) })),
        ...(f.on ? F.params.map(p => slider(p, `f.${f.id}.${p.id}`)) : [])); })),
    section('Изход', num('Най-дълга страна (пиксели)', 'max', 200, 4000), num('Случайно число', 'seed', 1, 999), el('p', { className: 'note' }, 'Образът не се уголемява над оригиналния си размер.')));
  pn.scrollTop = top; $('dur').value = +S.dur.toFixed(2); $('fps').value = S.fps; lanes(); draw();
}
let exN = 4;
function extractPal() { const c = el('canvas', { width: 72, height: 72 }), x = c.getContext('2d'); x.drawImage(src.el, 0, 0, 72, 72); change(() => { S.palette = Z.extract(x.getImageData(0, 0, 72, 72).data, exN); S.mode = 'rgb'; }); }
function loadPal() { const i = el('input', { type: 'file', accept: '.hex,.txt,.gpl', onchange: async () => { const t = await i.files[0].text(); let c = (t.match(/^\s*#?[0-9a-f]{6}\b/gim) || []).map(x => '#' + x.trim().replace('#', '').toLowerCase()); if (/^GIMP/.test(t)) c = [...t.matchAll(/^\s*(\d+)\s+(\d+)\s+(\d+)/gm)].map(m => Z.rgbToHex(m.slice(1).map(Number))); if (c.length < 2) return toast('Във файла няма поне два цвята.'); change(() => S.palette = c.slice(0, 32)); } }); i.click(); }
function applyPreset(n) {
  const p = PRESETS[n]; if (!p) return;
  change(() => { const o = S; S = { ...fresh(), max: o.max, seed: o.seed, fps: o.fps, dur: o.dur, algo: p.algo, scale: p.scale, palette: p.palette.slice(), mode: p.mode, vals: { ...p.vals } };
    for (const [type, v] of p.fx || []) { const id = S.uid++; S.fx.push({ id, type, on: true }); for (const k in v) S.vals[`f.${id}.${k}`] = v[k]; } sel = null; });
}

/* ---------- Ключови кадри ---------- */
const EPS = () => .5 / S.fps;
function setKey(path, v) { const k = S.keys[path], f = k.find(q => Math.abs(q.t - T) < EPS()); if (f) f.v = v; else { k.push({ t: T, v, e: 'io' }); k.sort((a, b) => a.t - b.t); } }
function toggleKey(path) {
  const k = S.keys[path], f = k?.find(q => Math.abs(q.t - T) < EPS());
  if (f) dropKey(path, f); else { const v = val(path, T); S.keys[path] ??= []; setKey(path, v); }
  commit(); lanes(); syncRows(); draw();
}
function dropKey(path, f) { const k = S.keys[path]; k.splice(k.indexOf(f), 1); if (!k.length) { S.vals[path] = f.v; delete S.keys[path]; } if (sel?.k === f) sel = null; }
function laneName(path) { const m = path.split('.'); return m[0] === 'f' ? `${FX[S.fx.find(f => f.id == m[1]).type].n}: ${defOf(path).l}` : defOf(path).l; }
function lanes() {
  const list = Object.keys(S.keys).filter(p => defOf(p));
  $('rows').replaceChildren(...(list.length ? list.map(path => { const track = el('i'); for (const k of S.keys[path]) {
    const b = el('button', { className: 'key' + (sel?.k === k ? ' sel' : ''), title: `${k.t.toFixed(2)} с: ${+k.v.toFixed(2)}`, 'aria-label': `Ключов кадър ${laneName(path)}, ${k.t.toFixed(2)} с` });
    b.style.left = k.t / S.dur * 100 + '%'; let moved = false;
    b.onpointerdown = e => { b.setPointerCapture(e.pointerId); moved = false; };
    b.onpointermove = e => { if (!b.hasPointerCapture(e.pointerId)) return; const r = track.getBoundingClientRect(); const t = clamp(Math.round((e.clientX - r.left) / r.width * S.dur * S.fps) / S.fps, 0, S.dur); if (t === k.t && !moved) return; moved = true; k.t = t; b.style.left = t / S.dur * 100 + '%'; S.keys[path].sort((a, c) => a.t - c.t); draw(); };
    b.onclick = () => { sel = { path, k }; if (moved) commit(); else if (!playing) seek(k.t); lanes(); };
    track.append(b); } return el('div', { className: 'lane' }, el('b', { title: laneName(path) }, laneName(path)), track); }) : [el('div', { className: 'empty' }, 'Натиснете ◆ до параметър, за да добавите ключов кадър.')]));
  $('keytools').hidden = !sel; if (sel) $('ease').value = sel.k.e; headPos();
}
function headPos() { const r = $('ruler'); $('head').style.left = r.offsetLeft + T / S.dur * r.clientWidth + 'px'; $('head').style.height = $('lanes').scrollHeight + 'px'; }
$('ease').onchange = e => { sel.k.e = e.target.value; commit(); draw(); };
$('delkey').onclick = () => { dropKey(sel.path, sel.k); sel = null; commit(); lanes(); syncRows(); draw(); };
$('ruler').onpointerdown = e => { play(false); const r = $('ruler'); r.setPointerCapture(e.pointerId); const go = q => { const b = r.getBoundingClientRect(); seek(Math.round(clamp((q.clientX - b.left) / b.width, 0, 1) * S.dur * S.fps) / S.fps); }; go(e); r.onpointermove = go; r.onpointerup = r.onpointercancel = () => r.onpointermove = null; };
$('dur').onchange = e => { S.dur = clamp(+e.target.value || 1, .2, src.kind === 'video' ? src.el.duration : 600); e.target.value = +S.dur.toFixed(2); T = Math.min(T, S.dur); for (const k in S.keys) S.keys[k].forEach(q => q.t = Math.min(q.t, S.dur)); commit(); lanes(); draw(); };
$('fps').onchange = e => { S.fps = clamp(Math.round(+e.target.value) || 24, 1, 60); e.target.value = S.fps; commit(); };

/* ---------- Файлове ---------- */
let tt; const toast = m => { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 5000); };
function save(blob, name) { const a = el('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
const stem = () => (src.name || 'зърно').replace(/\.[^.]+$/, '');
async function openMedia(blob, name) {
  const kind = blob.type.startsWith('video') ? 'video' : 'image', url = URL.createObjectURL(blob);
  try {
    let e, w, h;
    if (kind === 'video') { e = el('video', { muted: true, playsInline: true, preload: 'auto' }); await new Promise((ok, no) => { e.onloadeddata = ok; e.onerror = no; e.src = url; }); w = e.videoWidth; h = e.videoHeight; if (!isFinite(e.duration)) { await new Promise(ok => { e.onseeked = ok; e.currentTime = 1e7; }); e.currentTime = 0; } if (!w) throw 0; }
    else { e = new Image(); e.src = url; await e.decode(); w = e.naturalWidth || 1000; h = e.naturalHeight || 1000; }
    play(false); if (src?.url) URL.revokeObjectURL(src.url);
    src = { el: e, w, h, kind, blob, name, url }; T = 0;
    if (kind === 'video') { S.dur = e.duration; for (const k in S.keys) S.keys[k].forEach(q => q.t = Math.min(q.t, S.dur)); }
    return true;
  } catch { URL.revokeObjectURL(url); toast('Браузърът не може да отвори този файл. Опитайте PNG, JPG, WebP или MP4 (H.264).'); return false; }
}
async function take(f) { if (!f || busy) return; if (/\.(zarno|json)$/i.test(f.name)) return loadProject(f); if (await openMedia(f, f.name)) { commit(); rebuild(); } }
async function saveProject() {
  const o = { app: 'zarno', state: S, media: null, name: src.name, kind: src.kind };
  if (src.kind === 'image' && src.blob) o.media = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(src.blob); });
  save(new Blob([JSON.stringify(o)], { type: 'application/json' }), stem() + '.zarno');
  toast(src.kind === 'video' ? 'Настройките са запазени. Видеото не е вътре: отворете го първо, после заредете проекта.' : 'Проектът е запазен заедно с изображението.');
}
async function loadProject(f) {
  try {
    const o = JSON.parse(await f.text()), s = { ...fresh(), ...o.state };
    if (o.app !== 'zarno' || !ALGO[s.algo] || !Array.isArray(s.palette) || s.palette.length < 2 || !s.palette.every(c => /^#[0-9a-f]{6}$/i.test(c)) || !Array.isArray(s.fx) || !(s.dur > 0) || !(s.fps > 0) || !(s.scale >= 1) || !(s.max > 0)) throw 0;
    if (typeof o.media === 'string' && o.media.startsWith('data:image/')) { const [h, b] = o.media.split(','); const bin = Uint8Array.from(atob(b), c => c.charCodeAt(0)); if (!await openMedia(new Blob([bin], { type: h.slice(5).split(';')[0] }), o.name)) return; }
    play(false); S = s; S.scale = Math.round(S.scale); if (src.kind === 'video') S.dur = Math.min(S.dur, src.el.duration); sel = null; T = 0; commit(); rebuild(); seek(0);
    if (o.kind === 'video' && src.kind !== 'video') toast('Проектът е за видео „' + o.name + '“. Отворете и него.');
  } catch { toast('Файлът не е валиден проект на Зърно.'); }
}

/* ---------- Експорт ---------- */
const blobOf = (cv, type, q) => new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(Error('Кадърът е твърде голям за браузъра')), type, q));
const CRC = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
function zip(files) {
  const out = [], cen = []; let off = 0;
  for (const [name, data] of files) {
    const nm = new TextEncoder().encode(name); let c = ~0; for (let i = 0; i < data.length; i++) c = CRC[(c ^ data[i]) & 255] ^ c >>> 8; c = ~c >>> 0;
    const head = new DataView(new ArrayBuffer(26)); head.setUint16(0, 20, true); head.setUint16(2, 0x800, true); head.setUint16(8, 33, true); head.setUint32(10, c, true); head.setUint32(14, data.length, true); head.setUint32(18, data.length, true); head.setUint16(22, nm.length, true);
    out.push(new Uint8Array([80,75,3,4]), head.buffer, nm, data);
    const tail = new DataView(new ArrayBuffer(14)); tail.setUint32(10, off, true);
    cen.push(new Uint8Array([80,75,1,2,20,0]), head.buffer, tail.buffer, nm); off += 30 + nm.length + data.length;
  }
  const cs = cen.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return new Blob([...out, ...cen, e.buffer], { type: 'application/zip' });
}
let stop = false;
async function eachFrame(f) {
  const n = Math.max(1, Math.round(S.dur * S.fps)), cv = document.createElement('canvas');
  for (let i = 0; i < n; i++) {
    if (stop) throw Error('stop');
    const t = i / S.fps; if (src.kind === 'video') await vseek(t + EPS() / 2);
    put(cv, renderFrame(t)); await f(cv, i, n);
    $('prog').value = (i + 1) / n; $('progt').textContent = `Кадър ${i + 1} от ${n}`; await new Promise(r => setTimeout(r));
  }
}
async function mp4() {
  const { gw, gh } = gridSize(), W = gw * S.scale & ~1, H = gh * S.scale & ~1;
  if (!globalThis.VideoEncoder) throw Error('Този браузър не може да записва MP4. Използвайте Chrome или Edge, или изнесете PNG поредица.');
  const conf = { width: W, height: H, bitrate: Math.round(clamp(W * H * S.fps * .35, 4e6, 8e7)), framerate: S.fps }; let pickd;
  for (const [codec, m] of [['avc1.640033', 'avc'], ['avc1.4d0033', 'avc'], ['avc1.420033', 'avc'], ['vp09.00.51.08', 'vp9']]) { const c = { ...conf, codec, ...(m === 'avc' && { avc: { format: 'avc' } }) }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) { pickd = [c, m]; break; } } catch {} }
  if (!pickd) throw Error('Браузърът не поддържа видео с този размер. Намалете размера или изнесете PNG поредица.');
  const mux = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: pickd[1], width: W, height: H, frameRate: S.fps }, fastStart: 'in-memory' });
  let err; const enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: e => err = e }); enc.configure(pickd[0]);
  try {
    await eachFrame(async (cv, i) => { if (err) throw err; const fr = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / S.fps), duration: Math.round(1e6 / S.fps), visibleRect: { x: 0, y: 0, width: W, height: H } }); enc.encode(fr, { keyFrame: i % (S.fps * 2) === 0 }); fr.close(); while (enc.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 5)); });
    await enc.flush(); if (err) throw err; mux.finalize();
  } finally { if (enc.state !== 'closed') enc.close(); }
  save(new Blob([mux.target.buffer], { type: 'video/mp4' }), stem() + '.mp4');
  return pickd[1] === 'vp9' ? 'Готово. Видеото е с кодек VP9, защото браузърът няма H.264. Някои програми може да не го отворят.' : 'Видеото е готово.';
}
async function doExport(x) {
  const at = T; play(false); busy = true; stop = false; $('expopts').hidden = true; $('exprun').hidden = false; $('prog').value = 0; $('progt').textContent = 'Подготовка…';
  await new Promise(r => setTimeout(r, 30)); let msg = 'Файлът е готов.';
  try {
    if (src.kind === 'video' && /png|jpg|svg/.test(x)) await vseek(at);
    if (x === 'png' || x === 'jpg') { const c = document.createElement('canvas'); put(c, renderFrame(at)); let o = c; if (x === 'jpg') { o = el('canvas', { width: c.width, height: c.height }); const q = o.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, o.width, o.height); q.drawImage(c, 0, 0); } save(await blobOf(o, x === 'png' ? 'image/png' : 'image/jpeg', .95), stem() + '.' + x); }
    else if (x.startsWith('svg')) { const { r, gw, gh } = renderIdx(at); save(new Blob([Z.toSVG(r, gw, gh, S.scale, x === 'svgk')], { type: 'image/svg+xml' }), stem() + '.svg'); }
    else if (x === 'mp4') msg = await mp4();
    else { const fs = []; await eachFrame(async (cv, i) => fs.push([`кадър_${String(i + 1).padStart(5, '0')}.png`, new Uint8Array(await (await blobOf(cv, 'image/png')).arrayBuffer())])); save(zip(fs), stem() + '-кадри.zip'); }
  } catch (e) { msg = e.message === 'stop' ? 'Експортът е спрян.' : 'Експортът не успя: ' + (e.message || e); }
  busy = false; $('expopts').hidden = false; $('exprun').hidden = true; $('exp').close(); toast(msg); seek(at);
}

/* ---------- Команди ---------- */
$('open').onclick = () => $('file').click(); $('loadP').onclick = () => $('pfile').click(); $('saveP').onclick = saveProject;
for (const i of ['file', 'pfile']) $(i).onchange = e => { take(e.target.files[0]); e.target.value = ''; };
$('undo').onclick = () => travel(-1); $('redo').onclick = () => travel(1); $('play').onclick = () => play(!playing);
$('export').onclick = () => { play(false); $('exp').showModal(); }; $('xclose').onclick = () => $('exp').close(); $('xcancel').onclick = () => stop = true;
$('exp').oncancel = e => { if (busy) { e.preventDefault(); stop = true; } };
document.querySelectorAll('[data-x]').forEach(b => b.onclick = () => doExport(b.dataset.x));
const zooms = { zfit: 'fit', z1: 1, z2: 2 }; for (const k in zooms) $(k).onclick = () => { zoom = zooms[k]; for (const q in zooms) $(q).setAttribute('aria-pressed', q === k); draw(); };
const og = $('orig'), so = v => { if (showOrig !== v) { showOrig = v; draw(); } };
og.onpointerdown = () => so(true); og.onpointerup = og.onpointerleave = og.onpointercancel = og.onblur = () => so(false); og.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') so(true); }; og.onkeyup = () => so(false);
addEventListener('keydown', e => {
  if (busy || $('exp').open) return; const f = /INPUT|SELECT|BUTTON|SUMMARY/.test(e.target.tagName);
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); travel(e.shiftKey ? 1 : -1); }
  else if (!f && e.code === 'Space') { e.preventDefault(); play(!playing); }
  else if (!f && /^Arrow(Left|Right)$/.test(e.code)) { e.preventDefault(); play(false); seek(T + (e.code === 'ArrowLeft' ? -1 : 1) / S.fps); }
});
let dz = 0; addEventListener('dragenter', e => { e.preventDefault(); dz++; $('drop').hidden = false; }); addEventListener('dragleave', () => { if (--dz <= 0) { dz = 0; $('drop').hidden = true; } });
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); dz = 0; $('drop').hidden = true; take(e.dataTransfer.files[0]); });
addEventListener('paste', e => { const f = [...e.clipboardData.files][0]; if (f) take(f); }); new ResizeObserver(draw).observe($('stage'));

/* ---------- Начална сцена и лого, нарисувани с код ---------- */
function demo() {
  const c = el('canvas', { width: 1400, height: 1000 }), x = c.getContext('2d'), g = (a, b, ...s) => { const q = x.createLinearGradient(0, a, 0, b); s.forEach((v, i) => q.addColorStop(i / (s.length - 1), v)); return q; };
  x.fillStyle = g(0, 700, '#2b2350', '#a14a63', '#ffd9a0'); x.fillRect(0, 0, 1400, 1000);
  const s = x.createRadialGradient(860, 330, 20, 920, 390, 260); s.addColorStop(0, '#fffdf0'); s.addColorStop(.6, '#f5b968'); s.addColorStop(1, '#8b2f3a'); x.fillStyle = s; x.beginPath(); x.arc(920, 390, 235, 0, 7); x.fill();
  const ridge = (y, a, f, k, ...col) => { x.fillStyle = g(y - a, y + 420, ...col); x.beginPath(); x.moveTo(0, 1000); for (let i = 0; i <= 1400; i += 4) x.lineTo(i, y - a * (Math.abs(Math.sin(i / f + k)) * .7 + Math.sin(i / f * 2.3 + k * 2) * .25 + Math.sin(i / f * 6.1) * .06)); x.lineTo(1400, 1000); x.fill(); };
  ridge(640, 230, 210, .4, '#c98a86', '#5a3357'); ridge(740, 190, 290, 2, '#7e4a63', '#2a1d3c');
  x.fillStyle = g(760, 1000, '#f0b884', '#4b2a4a'); x.fillRect(0, 760, 1400, 240);
  for (let i = 0; i < 46; i++) { const y = 768 + i * i * .11, w = 40 + Z.hash(i, 1, 1) * 260; x.fillStyle = i % 2 ? '#3a204188' : '#ffe9c0aa'; x.fillRect(920 - w / 2 + (Z.hash(i, 2, 1) - .5) * 160, y, w, 2 + i * .12); }
  const tree = (tx, ty, h) => { x.fillStyle = '#120d1c'; for (let i = 0; i < 9; i++) { const w = h * (.07 + i * .034), y = ty - h + i * h * .1; x.beginPath(); x.moveTo(tx, y - h * .06); x.lineTo(tx - w, y + h * .13); x.lineTo(tx + w, y + h * .13); x.fill(); } x.fillRect(tx - h * .02, ty - h * .1, h * .04, h * .12); };
  x.fillStyle = '#120d1c'; x.beginPath(); x.moveTo(0, 1000); x.lineTo(0, 840); x.quadraticCurveTo(260, 830, 560, 1000); x.fill();
  tree(110, 870, 520); tree(260, 890, 360); tree(20, 870, 330); tree(370, 930, 230);
  return c;
}
function logo() {
  const c = $('logo'), x = c.getContext('2d', { willReadFrequently: true }), w = c.width, h = c.height; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#000'); g.addColorStop(.45, '#111'); g.addColorStop(1, '#a8a8a8'); x.fillStyle = g; x.font = '900 28px system-ui,"Segoe UI",sans-serif'; x.textBaseline = 'middle'; x.fillText('ЗЪРНО', 0, h / 2 + 1, w);
  const r = Z.dither(x.getImageData(0, 0, w, h).data, w, h, { algo: 'bayer4', p: { spread: 100, phase: 0 }, palette: [[28,29,34],[241,241,236]], mode: 'lum' }); x.putImageData(new ImageData(Z.expand(r, w, h, 1), w, h), 0, 0);
}
async function start() { logo(); const c = demo(); src = { el: c, w: c.width, h: c.height, kind: 'image', name: 'пример' }; c.toBlob(b => src.el === c && (src.blob = b)); histBtns(); rebuild(); }
start();
})();
