/* NIPPLE BOY — ядро. Чисти функции без DOM: един и същ вход дава един и същ кадър. */
(globalThis.PARTS ??= []).push(function (G) {
'use strict';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const fract = v => v - Math.floor(v);
const hash = (x, y, s) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245); h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); }
const toLin = c => c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4);
const hexToRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const rgbToHex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
const luma = (r, g, b) => .2126 * r + .7152 * g + .0722 * b;

/* ---------- Описание на параметрите: интерфейсът се генерира от него ---------- */
const P = (id, l, min, max, def, step = 1) => ({ id, l, min, max, def, step });
const STR = P('strength', 'Сила на грешката', 0, 100, 100);
const SERP = P('serp', 'Зигзаг обхождане', 0, 1, 1);
const DIFF = [STR, SERP];
const AMT = d => P('spread', 'Сила на растера', 0, 200, d || 100);
const CELL = (d = 8) => P('cell', 'Размер на клетката', 2, 64, d, .5);
const ANG = (d = 45) => P('angle', 'Ъгъл', 0, 180, d);
const PH = P('phase', 'Фаза', 0, 1, 0, .01);
const MOD = [P('amount', 'Сила на модулацията', 0, 200, 80), P('period', 'Период', 2, 80, 10, .5), P('bend', 'Огъване по яркост', -8, 8, 0, .1), PH, ...DIFF];

/* ---------- Ядра за разсейване: [dx, dy, тегло], делител ---------- */
const K = (d, ...a) => a.map(([x, y, w]) => [x, y, w / d]);
const KERN = {
  fs: K(16, [1,0,7],[-1,1,3],[0,1,5],[1,1,1]),
  ffs: K(8, [1,0,3],[0,1,3],[1,1,2]),
  jjn: K(48, [1,0,7],[2,0,5],[-2,1,3],[-1,1,5],[0,1,7],[1,1,5],[2,1,3],[-2,2,1],[-1,2,3],[0,2,5],[1,2,3],[2,2,1]),
  stucki: K(42, [1,0,8],[2,0,4],[-2,1,2],[-1,1,4],[0,1,8],[1,1,4],[2,1,2],[-2,2,1],[-1,2,2],[0,2,4],[1,2,2],[2,2,1]),
  burkes: K(32, [1,0,8],[2,0,4],[-2,1,2],[-1,1,4],[0,1,8],[1,1,4],[2,1,2]),
  sierra3: K(32, [1,0,5],[2,0,3],[-2,1,2],[-1,1,4],[0,1,5],[1,1,4],[2,1,2],[-1,2,2],[0,2,3],[1,2,2]),
  sierra2: K(16, [1,0,4],[2,0,3],[-2,1,1],[-1,1,2],[0,1,3],[1,1,2],[2,1,1]),
  sierraL: K(4, [1,0,2],[-1,1,1],[0,1,1]),
  atk: K(8, [1,0,1],[2,0,1],[-1,1,1],[0,1,1],[1,1,1],[0,2,1]),
  shiau: K(8, [1,0,4],[-2,1,1],[-1,1,1],[0,1,2]),
  shiau2: K(16, [1,0,8],[-3,1,1],[-2,1,1],[-1,1,2],[0,1,4]),
  row: K(1, [1,0,1]), col: K(1, [0,1,1]), diag: K(2, [1,1,1],[-1,1,1]),
};

/* ---------- Прагови матрици ---------- */
function bayer(n) {
  let m = [[0]];
  for (let s = 1; s < n; s *= 2) {
    const r = Array.from({ length: s * 2 }, () => []);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const v = m[y][x] * 4;
      r[y][x] = v; r[y][x + s] = v + 2; r[y + s][x] = v + 3; r[y + s][x + s] = v + 1;
    }
    m = r;
  }
  return m.map(r => r.map(v => (v + .5) / (n * n)));
}
/* Син шум по метода void-and-cluster (опростен: последователно запълване на най-голямата празнина) */
let blueCache;
function blueNoise() {
  if (blueCache) return blueCache;
  const n = 32, e = new Float32Array(n * n), used = new Uint8Array(n * n), out = new Float32Array(n * n), g = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const a = Math.min(x, n - x), b = Math.min(y, n - y); g[y * n + x] = Math.exp(-(a * a + b * b) / 4.5);
  }
  for (let k = 0; k < n * n; k++) {
    let bi = -1, bv = 1e9;
    for (let i = 0; i < n * n; i++) if (!used[i]) { const v = e[i] + hash(i, 7, 3) * 1e-4; if (v < bv) { bv = v; bi = i; } }
    used[bi] = 1; out[bi] = (k + .5) / (n * n);
    const bx = bi % n, by = bi / n | 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) e[y * n + x] += g[((y - by + n) % n) * n + (x - bx + n) % n];
  }
  return blueCache = out;
}
const mat = n => { const m = bayer(n); return (x, y, p, c) => m[(y + Math.floor(c.ph * n)) & (n - 1)][(x + Math.floor(c.ph * n)) & (n - 1)]; };
const rot = (x, y, p, c) => { const a = p.angle * Math.PI / 180, X = x - c.w / 2 + .31, Y = y - c.h / 2 + .17; return [(X * Math.cos(a) + Y * Math.sin(a)) / p.cell, (-X * Math.sin(a) + Y * Math.cos(a)) / p.cell]; };
const cd = (x, y, c) => Math.hypot(x - c.w / 2 + .5, y - c.h / 2 + .5);
const cosT = v => .5 + .5 * Math.cos(TAU * v);

/* ---------- Предварителни деформации за глич алгоритмите (RGBA) ---------- */
function mapPixels(d, w, h, f) {
  const s = new Uint32Array(d.buffer, d.byteOffset, w * h).slice(), o = new Uint32Array(d.buffer, d.byteOffset, w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [a, b] = f(x, y); o[y * w + x] = s[(((Math.round(b) % h) + h) % h) * w + ((Math.round(a) % w) + w) % w];
  }
}
function sortPixels(d, w, h, p) {
  const u = new Uint32Array(d.buffer, d.byteOffset, w * h), vert = p.vert >= .5;
  const N = vert ? h : w, M = vert ? w : h, at = (i, j) => vert ? i * w + j : j * w + i;
  const L = i => luma(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) / 2.55;
  for (let j = 0; j < M; j++) for (let i = 0; i < N;) {
    if (L(at(i, j)) < p.cut) { i++; continue; }
    const run = []; let k = i;
    while (k < N && k - i < p.run && L(at(k, j)) >= p.cut) { const q = at(k, j); run.push([L(q), u[q]]); k++; }
    run.sort((a, b) => a[0] - b[0]);
    for (let m = 0; m < run.length; m++) u[at(i + m, j)] = run[m][1];
    i = k;
  }
}

/* ---------- Регистър на алгоритмите ---------- */
const A = [];
const diff = (id, n, k, x) => A.push({ id, n, g: 'Разсейване на грешката', kind: 'diff', k, params: DIFF, ...x });
diff('fs', 'Floyd–Steinberg', 'fs'); diff('ffs', 'False Floyd–Steinberg', 'ffs'); diff('atk', 'Atkinson', 'atk');
diff('jjn', 'Jarvis–Judice–Ninke', 'jjn'); diff('stucki', 'Stucki', 'stucki'); diff('burkes', 'Burkes', 'burkes');
diff('sierra3', 'Sierra', 'sierra3'); diff('sierra2', 'Sierra, два реда', 'sierra2'); diff('sierraL', 'Sierra Lite', 'sierraL');
diff('shiau', 'Shiau–Fan', 'shiau'); diff('shiau2', 'Shiau–Fan 2', 'shiau2');
diff('row', 'Само по ред', 'row'); diff('col', 'Само по колона', 'col'); diff('diag', 'По диагонал', 'diag');
A.push({ id: 'riem', n: 'Riemersma (крива на Хилберт)', g: 'Разсейване на грешката', kind: 'curve', params: [STR, P('mem', 'Памет', 2, 32, 16)] });

const thr = (g, id, n, T, params, x) => A.push({ id, n, g, kind: 'thr', T, params, ...x });
const O = 'Подреден';
for (const n of [2, 4, 8, 16]) thr(O, 'bayer' + n, `Bayer ${n}×${n}`, mat(n), [AMT(), PH], { anim: 1 });
const CL = [12,5,6,13,4,0,1,7,11,3,2,8,15,10,9,14];
thr(O, 'cluster', 'Групирани точки 4×4', (x, y) => (CL[(y & 3) * 4 + (x & 3)] + .5) / 16, [AMT()]);
thr(O, 'blue', 'Син шум', (x, y, p, c) => fract(blueNoise()[(y & 31) * 32 + (x & 31)] + c.ph), [AMT(), PH], { anim: 1 });
thr(O, 'ign', 'Градиентен шум', (x, y, p, c) => fract(52.9829189 * fract(.06711056 * (x + 5.588238 * c.frame) + .00583715 * y)), [AMT()], { flick: 1 });
thr(O, 'white', 'Бял шум', (x, y, p, c) => hash(x, y, c.seed + c.frame), [AMT()], { flick: 1 });

const S = 'Шарки', pat = (id, n, T, params) => thr(S, id, n, T, [...params, AMT(), PH], { anim: 1, eq: 1 });
pat('dots', 'Полутон: точки', (x, y, p, c) => { const [u, v] = rot(x, y, p, c); return (cosT(u + c.ph) + cosT(v)) / 2; }, [CELL(), ANG()]);
pat('lines', 'Полутон: линии', (x, y, p, c) => cosT(rot(x, y, p, c)[1] + c.ph), [CELL(6), ANG(30)]);
pat('cross', 'Кръстосан щрих', (x, y, p, c) => { const [u, v] = rot(x, y, p, c); return Math.max(cosT(u + c.ph), cosT(v) * .8); }, [CELL(), ANG()]);
pat('diamond', 'Ромбове', (x, y, p, c) => { const [u, v] = rot(x, y, p, c); return Math.abs(fract(u + c.ph) - .5) + Math.abs(fract(v) - .5); }, [CELL(), ANG(0)]);
pat('square', 'Квадрати', (x, y, p, c) => { const [u, v] = rot(x, y, p, c); return Math.max(Math.abs(fract(u + c.ph) - .5), Math.abs(fract(v) - .5)) * 2; }, [CELL(), ANG(0)]);
pat('brick', 'Тухли', (x, y, p, c) => { const [u, v] = rot(x, y, p, c), r = Math.floor(v * 2); return Math.max(Math.abs(fract(u + c.ph + (r & 1) / 2) - .5), Math.abs(fract(v * 2) - .5)) * 2; }, [CELL(12), ANG(0)]);
pat('rings', 'Концентрични кръгове', (x, y, p, c) => cosT(cd(x, y, c) / p.cell - c.ph), [CELL(6)]);
pat('spiral', 'Спирала', (x, y, p, c) => cosT(cd(x, y, c) / p.cell - Math.atan2(y - c.h / 2 + .5, x - c.w / 2 + .5) / TAU - c.ph), [CELL(6)]);
pat('rays', 'Лъчи', (x, y, p, c) => cosT(Math.atan2(y - c.h / 2 + .5, x - c.w / 2 + .5) / TAU * Math.round(p.rays) + c.ph), [P('rays', 'Брой лъчи', 4, 240, 90)]);
pat('waves', 'Вълни', (x, y, p, c) => cosT(y / p.cell + Math.sin(TAU * (x / p.wl + c.ph)) * p.amp), [CELL(6), P('wl', 'Дължина на вълната', 8, 200, 48), P('amp', 'Височина', 0, 4, .8, .1)]);
A.push({ id: 'cmyk', n: 'CMYK полутон', g: S, kind: 'cmyk', params: [CELL(6), P('gcr', 'Черно мастило', 0, 100, 60), P('rotc', 'Завъртане', 0, 90, 0), PH], anim: 1, ownPalette: 1 });

const mod = (id, n, m, x) => A.push({ id, n, g: 'Модулирано разсейване', kind: 'diff', k: 'fs', m, params: MOD, anim: 1, ...x });
const sin = v => Math.sin(TAU * v);
mod('mY', 'Хоризонтални вълни', (x, y, L, p, c) => sin(y / p.period + L * p.bend + c.ph));
mod('mX', 'Вертикални вълни', (x, y, L, p, c) => sin(x / p.period + L * p.bend + c.ph));
mod('mD', 'Диагонални вълни', (x, y, L, p, c) => sin((x + y) / p.period / 1.414 + L * p.bend + c.ph), { k: 'atk' });
mod('mR', 'Пулсиращи кръгове', (x, y, L, p, c) => sin(cd(x, y, c) / p.period + L * p.bend - c.ph));
mod('mG', 'Мрежа', (x, y, L, p, c) => sin(x / p.period + L * p.bend + c.ph) * sin(y / p.period + L * p.bend), { k: 'sierraL' });
mod('mL', 'Релефни линии', (x, y, L, p, c) => sin(y / p.period + L * (p.bend + 2.5) + c.ph) + .3 * sin(x / p.period / 3), { k: 'stucki' });
mod('mM', 'Моаре', (x, y, L, p, c) => sin(cd(x + p.period * 2, y, c) / p.period + c.ph) * sin(cd(x - p.period * 2, y, c) / p.period - c.ph + L * p.bend));
mod('mO', 'Сфери', (x, y, L, p, c) => {
  let v = 0;
  for (let i = 0; i < p.orbs; i++) {
    const a = TAU * (c.ph * (i % 2 ? 1 : -1) + hash(i, 2, c.seed)), r = .08 * Math.min(c.w, c.h);
    const ox = hash(i, 0, c.seed) * c.w + Math.cos(a) * r, oy = hash(i, 1, c.seed) * c.h + Math.sin(a) * r;
    const d = ((x - ox) ** 2 + (y - oy) ** 2) / (p.period * p.period); if (d < 6) v += Math.exp(-d);
  }
  return v * 1.5 + .4 * sin(y / 6 + L * p.bend);
}, { params: [P('orbs', 'Брой сфери', 1, 40, 14), ...MOD] });

const Q = 'Глич', gl = (id, n, params, x) => A.push({ id, n, g: Q, params, ...x });
gl('xor', 'XOR мрежа', [P('mul', 'Мащаб', 1, 16, 2), AMT(), PH], { kind: 'thr', anim: 1, eq: 1, T: (x, y, p, c) => (((x + Math.floor(c.ph * 64)) * Math.round(p.mul)) ^ (y * Math.round(p.mul))) & 63 });
gl('sierp', 'Фрактал на Серпински', [P('mul', 'Мащаб', 1, 16, 1), AMT(), PH], { kind: 'thr', anim: 1, eq: 1, T: (x, y, p, c) => (((x + Math.floor(c.ph * 64)) * Math.round(p.mul)) & (y * Math.round(p.mul))) & 63 });
gl('modmul', 'Счупен брояч', [P('mul', 'Множител', 1, 64, 7), P('modn', 'Модул', 5, 97, 31), AMT(), PH], { kind: 'thr', anim: 1, eq: 1, T: (x, y, p, c) => (x * y + x * Math.round(p.mul) + Math.floor(c.ph * p.modn)) % Math.round(p.modn) });
gl('over', 'Препълване', [P('gain', 'Усилване на грешката', 100, 180, 125), SERP], { kind: 'diff', k: 'fs', wrap: 1 });
gl('slip', 'Изместени редове', [P('amt', 'Изместване', 0, 100, 25), P('band', 'Височина на ивицата', 1, 60, 8), P('prob', 'Засегнати редове', 0, 100, 40), ...DIFF], { flick: 1, kind: 'diff', k: 'atk',
  pre: (d, w, h, p, c) => mapPixels(d, w, h, (x, y) => { const b = Math.floor(y / p.band); return [hash(b, 1, c.seed + c.frame) * 100 < p.prob ? x + (hash(b, 2, c.seed + c.frame) - .5) * w * p.amt / 100 : x, y]; }) });
gl('blk', 'Разместени блокове', [P('amt', 'Изместване', 0, 100, 30), P('band', 'Размер на блока', 2, 80, 16), P('prob', 'Засегнати блокове', 0, 100, 30), ...DIFF], { flick: 1, kind: 'diff', k: 'fs',
  pre: (d, w, h, p, c) => mapPixels(d, w, h, (x, y) => { const a = Math.floor(x / p.band), b = Math.floor(y / p.band), s = c.seed + c.frame; return hash(a, b, s) * 100 < p.prob ? [x + (hash(a, b, s + 1) - .5) * w * p.amt / 100, y + (hash(a, b, s + 2) - .5) * h * p.amt / 200] : [x, y]; }) });
gl('sort', 'Сортирани пиксели', [P('cut', 'Праг на яркост', 0, 100, 45), P('run', 'Най-дълга ивица', 4, 400, 120), P('vert', 'Вертикално', 0, 1, 1), ...DIFF], { kind: 'diff', k: 'fs', pre: sortPixels });
gl('melt', 'Стичане', [P('amt', 'Стичане', 0, 100, 35), P('band', 'Ширина на струята', 1, 40, 4), PH, ...DIFF], { kind: 'diff', k: 'burkes', anim: 1,
  pre: (d, w, h, p, c) => mapPixels(d, w, h, (x, y) => { const b = Math.floor(x / p.band), k = hash(b, 5, c.seed), a = h * p.amt / 100 * k * (.65 + .35 * Math.sin(TAU * (c.ph + k))); return [x, y > h * .3 ? Math.max(h * .3, y - a) : y]; }) });
const ALGO = Object.fromEntries(A.map(a => [a.id, a]));

/* ---------- Прагово поле, с изравнена хистограма, за да не се изместват тоновете ---------- */
const cache = new Map();
function field(a, p, c, tag = '') {
  const key = [a.id, tag, c.w, c.h, c.ph, c.seed, c.frame, JSON.stringify(p)].join('|');
  const hit = cache.get(key); if (hit) return hit;
  const n = c.w * c.h, f = new Float32Array(n); let lo = Infinity, hi = -Infinity;
  for (let y = 0, i = 0; y < c.h; y++) for (let x = 0; x < c.w; x++, i++) { const v = a.T(x, y, p, c); f[i] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
  if (a.eq && hi > lo) {
    const B = 1024, H = new Float64Array(B + 1), k = (B - 1) / (hi - lo);
    for (let i = 0; i < n; i++) H[1 + ((f[i] - lo) * k | 0)]++;
    for (let i = 1; i <= B; i++) H[i] += H[i - 1];
    for (let i = 0; i < n; i++) { const b = (f[i] - lo) * k | 0; f[i] = (H[b] + H[b + 1]) / 2 / n; }
  }
  if (cache.size > 7) cache.delete(cache.keys().next().value);
  cache.set(key, f); return f;
}

/* ---------- Тонове ---------- */
function tone(d, w, h, t) {
  const lut = new Uint8ClampedArray(256), g = 1 / t.gamma, k = t.contrast >= 0 ? 1 + t.contrast / 33 : 1 + t.contrast / 100;
  for (let i = 0; i < 256; i++) { let v = (Math.pow(i / 255, g) - .5) * k + .5 + t.bright / 100; if (t.invert >= .5) v = 1 - v; lut[i] = v * 255; }
  const s = t.sat / 100, n = w * h * 4;
  for (let i = 0; i < n; i += 4) {
    let r = d[i], q = d[i + 1], b = d[i + 2];
    if (s !== 1) { const L = luma(r, q, b); r = clamp(L + (r - L) * s, 0, 255); q = clamp(L + (q - L) * s, 0, 255); b = clamp(L + (b - L) * s, 0, 255); }
    d[i] = lut[r | 0]; d[i + 1] = lut[q | 0]; d[i + 2] = lut[b | 0];
  }
  if (t.sharp > 0) {
    const o = d.slice(), a = t.sharp / 100;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) for (let c = 0, i = (y * w + x) * 4; c < 3; c++, i++)
      d[i] = o[i] + a * (4 * o[i] - o[i - 4] - o[i + 4] - o[i - w * 4] - o[i + w * 4]);
  }
}

const INK = [[0,174,239],[236,0,140],[255,242,0],[35,31,32]];
const CMYK_PAL = Array.from({ length: 16 }, (_, i) => [0,1,2].map(ch => Math.round(255 * INK.reduce((v, ink, k) => i >> k & 1 ? v * ink[ch] / 255 : v, 1))));

/* Главна функция: RGBA на работната мрежа -> индекси в палитрата (255 = прозрачно). Променя d. */
function dither(d, w, h, o) {
  const a = ALGO[o.algo], p = o.p, c = { w, h, ph: fract((p.phase || 0) + (o.phase || 0)), seed: o.seed | 0, frame: o.frame | 0 };
  if (o.tone) tone(d, w, h, o.tone);
  if (o.warp) mapPixels(d, w, h, (x, y) => [clamp(x + o.warp.amp * Math.sin(TAU * (y / o.warp.period + o.warp.ph)), 0, w - 1), y]);
  if (a.pre) a.pre(d, w, h, p, c);
  const n = w * h, idx = new Uint8Array(n), noise = (o.noise || 0) / 100;
  const nz = (x, y) => noise ? (hash(x, y, c.seed + 99 + c.frame) - .5) * noise : 0;

  if (a.run) return a.run(d, w, h, o, p, c, nz);
  if (a.kind === 'cmyk') {
    const f = [15, 75, 0, 45].map((g, i) => field({ id: 'cmyk', eq: 1, T: ALGO.dots.T }, { cell: p.cell, angle: g + p.rotc }, c, i));
    for (let i = 0; i < n; i++) {
      if (d[i * 4 + 3] < 128) { idx[i] = 255; continue; }
      const q = nz(i % w, i / w | 0), v = [1 - d[i * 4] / 255, 1 - d[i * 4 + 1] / 255, 1 - d[i * 4 + 2] / 255], k = Math.min(v[0], v[1], v[2]) * p.gcr / 100;
      let b = k + q > f[3][i] ? 8 : 0;
      for (let j = 0; j < 3; j++) if ((v[j] - k) / (1 - k || 1) + q > f[j][i]) b |= 1 << j;
      idx[i] = b;
    }
    return { idx, pal: CMYK_PAL };
  }

  /* Режим „по яркост“: 1 канал и подредена палитра. „По цвят“: 3 канала. */
  const mono = o.mode === 'lum', C = mono ? 1 : 3;
  let pal = o.palette.map(x => x.slice());
  if (mono) pal.sort((x, y) => luma(...x) - luma(...y));
  const N = pal.length, V = new Float32Array(N * C), conv = o.linear ? toLin : v => v;
  for (let i = 0; i < N; i++) if (mono) V[i] = N > 1 ? conv(i / (N - 1)) : 0; else for (let k = 0; k < 3; k++) V[i * 3 + k] = conv(pal[i][k] / 255);
  const buf = new Float32Array(n * C);
  for (let i = 0; i < n; i++) {
    const j = i * 4;
    if (mono) buf[i] = conv(luma(d[j], d[j + 1], d[j + 2]) / 255);
    else for (let k = 0; k < 3; k++) buf[i * 3 + k] = o.linear ? LIN[d[j + k]] : d[j + k] / 255;
  }
  const near = (r, g, b) => { let m = 0, bd = 1e9; for (let i = 0, j = 0; i < N; i++, j += 3) { const x = V[j] - r, y = V[j + 1] - g, z = V[j + 2] - b, e = x * x + y * y + z * z; if (e < bd) { bd = e; m = i; } } return m; };
  const near1 = v => { let m = 0; while (m < N - 1 && v > (V[m] + V[m + 1]) / 2) m++; return m; };

  if (a.kind === 'thr') {
    const f = field(a, p, c), s = p.spread / 100, step = 1 / Math.max(1, Math.cbrt(N) - .2);
    for (let i = 0; i < n; i++) {
      if (d[i * 4 + 3] < 128) { idx[i] = 255; continue; }
      const T = .5 + (f[i] - .5) * s + nz(i % w, i / w | 0);
      if (mono) { let m = 0; const v = buf[i]; while (m < N - 2 && v >= V[m + 1]) m++; idx[i] = N > 1 && (v - V[m]) / (V[m + 1] - V[m]) > T ? m + 1 : m; }
      else { const q = (.5 - T) * step; idx[i] = near(buf[i * 3] + q, buf[i * 3 + 1] + q, buf[i * 3 + 2] + q); }
    }
    return { idx, pal };
  }

  if (a.kind === 'curve') {
    let size = 1; while (size < Math.max(w, h)) size *= 2;
    const M = Math.round(p.mem), W = new Float32Array(M), q = new Float32Array(M * C); let sum = 0, head = 0;
    for (let i = 0; i < M; i++) sum += W[i] = Math.pow(16, -i / Math.max(1, M - 1));
    for (let i = 0; i < M; i++) W[i] *= p.strength / 100 / sum;
    const v = new Float32Array(3);
    for (let t = 0, T = size * size; t < T; t++) {
      let x = 0, y = 0, k = t;
      for (let s = 1; s < size; s *= 2) { const rx = 1 & (k >> 1), ry = 1 & (k ^ rx); if (!ry) { if (rx) { x = s - 1 - x; y = s - 1 - y; } const z = x; x = y; y = z; } x += s * rx; y += s * ry; k >>= 2; }
      if (x >= w || y >= h) continue;
      const i = y * w + x; if (d[i * 4 + 3] < 128) { idx[i] = 255; continue; }
      const e = nz(x, y);
      for (let ch = 0; ch < C; ch++) { let s = buf[i * C + ch]; for (let m = 0; m < M; m++) s += q[((head - 1 - m + M * 2) % M) * C + ch] * W[m]; v[ch] = s; }
      const m = mono ? near1(v[0] + e) : near(v[0] + e, v[1] + e, v[2] + e);
      /* В опашката влиза грешката спрямо входа: сумата на теглата е 1 */
      for (let ch = 0; ch < C; ch++) q[head * C + ch] = clamp(v[ch] - V[m * C + ch], -1, 1);
      head = (head + 1) % M; idx[i] = m;
    }
    return { idx, pal };
  }

  const ker = KERN[a.k], st = (a.wrap ? p.gain : p.strength) / 100, serp = p.serp >= .5, am = a.m ? p.amount / 200 : 0;
  for (let y = 0; y < h; y++) {
    const rev = serp && y & 1;
    for (let q = 0; q < w; q++) {
      const x = rev ? w - 1 - q : q, i = y * w + x, j = i * C;
      if (d[i * 4 + 3] < 128) { idx[i] = 255; continue; }
      let e = nz(x, y); if (am) e += a.m(x, y, luma(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) / 255, p, c) * am;
      for (let ch = 0; ch < C; ch++) { const v = buf[j + ch]; buf[j + ch] = a.wrap ? (v > 1.6 ? v - 2 : v < -.6 ? v + 2 : v) : clamp(v, -.6, 1.6); }
      const m = mono ? near1(buf[j] + e) : near(buf[j] + e, buf[j + 1] + e, buf[j + 2] + e); idx[i] = m;
      for (let ch = 0; ch < C; ch++) {
        const er = (buf[j + ch] - V[m * C + ch]) * st;
        for (let z = 0; z < ker.length; z++) { const kk = ker[z], X = rev ? x - kk[0] : x + kk[0], Y = y + kk[1]; if (X >= 0 && X < w && Y < h) buf[(Y * w + X) * C + ch] += er * kk[2]; }
      }
    }
  }
  return { idx, pal };
}

/* Индекси -> RGBA, всяка клетка е cell×cell пиксела */
function expand(r, w, h, cell) {
  const W = w * cell, out = new Uint32Array(W * h * cell), pal = new Uint32Array(256);
  r.pal.forEach((c, i) => pal[i] = (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0); pal[255] = 0;
  for (let y = 0; y < h; y++) {
    const o = y * cell * W;
    for (let x = 0; x < w; x++) out.fill(pal[r.idx[y * w + x]], o + x * cell, o + (x + 1) * cell);
    for (let k = 1; k < cell; k++) out.copyWithin(o + k * W, o, o + W);
  }
  return new Uint8ClampedArray(out.buffer);
}

/* Контур на всички клетки с даден индекс като SVG път */
function trace(idx, w, h, c) {
  const W = w + 1, E = new Uint8Array(W * (h + 1)), is = (x, y) => x >= 0 && y >= 0 && x < w && y < h && idx[y * w + x] === c;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (is(x, y)) {
    if (!is(x, y - 1)) E[y * W + x] |= 1;
    if (!is(x + 1, y)) E[y * W + x + 1] |= 2;
    if (!is(x, y + 1)) E[(y + 1) * W + x + 1] |= 4;
    if (!is(x - 1, y)) E[(y + 1) * W + x] |= 8;
  }
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], out = [];
  for (let s = 0; s < E.length; s++) while (E[s] & 1) {
    let x = s % W, y = s / W | 0, d = 0, len = 0, path = `M${x} ${y}`;
    const flush = () => { path += (d & 1 ? 'v' : 'h') + (d > 1 ? -len : len); };
    for (;;) {
      E[y * W + x] &= ~(1 << d); x += DX[d]; y += DY[d]; len++;
      const e = E[y * W + x]; let nd = -1;
      for (const k of [1, 0, 3]) if (e >> ((d + k) & 3) & 1) { nd = (d + k) & 3; break; }
      if (nd < 0) { path += 'z'; break; }
      if (nd !== d) { flush(); d = nd; len = 0; }
    }
    out.push(path);
  }
  return out.join('');
}
function toSVG(r, w, h, cell, blackOnly) {
  let body = '';
  if (blackOnly) { let m = -1; r.pal.forEach((c, i) => { if ((m < 0 || luma(...c) < luma(...r.pal[m])) && r.idx.includes(i)) m = i; }); body = `<path fill="#000" d="${trace(r.idx, w, h, m)}"/>`; }
  else r.pal.forEach((c, i) => { const d = trace(r.idx, w, h, i); if (d) body += `<path fill="${rgbToHex(c)}" d="${d}"/>\n`; });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * cell}" height="${h * cell}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" fill-rule="evenodd">\n${body}</svg>`;
}

/* Палитра от изображение: k-means в OKLab */
function oklab(r, g, b) {
  r = toLin(r / 255); g = toLin(g / 255); b = toLin(b / 255);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
function extract(d, n) {
  const px = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 127) px.push([...oklab(d[i], d[i + 1], d[i + 2]), d[i], d[i + 1], d[i + 2]]);
  if (!px.length) return ['#000000', '#ffffff'];
  const D = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  let C = [px.reduce((a, b) => b[0] < a[0] ? b : a)];
  while (C.length < n) { let best, bd = 1e-5; for (const q of px) { const e = Math.min(...C.map(c => D(c, q))); if (e > bd) { bd = e; best = q; } } if (!best) break; C.push(best); }
  for (let it = 0; it < 12; it++) {
    const s = C.map(() => [0, 0, 0, 0, 0, 0, 0]);
    for (const q of px) { let m = 0, bd = 1e9; C.forEach((c, i) => { const e = D(c, q); if (e < bd) { bd = e; m = i; } }); for (let k = 0; k < 6; k++) s[m][k] += q[k]; s[m][6]++; }
    C = C.map((c, i) => s[i][6] ? s[i].slice(0, 6).map(v => v / s[i][6]) : c);
  }
  const out = [...new Set(C.sort((a, b) => a[0] - b[0]).map(c => rgbToHex(c.slice(3))))];
  return out.length > 1 ? out : [out[0], luma(...hexToRgb(out[0])) > 127 ? '#000000' : '#ffffff'];
}

G.NB = { ALGOS: A, ALGO, KERN, P, clamp, fract, hash, luma, toLin, hexToRgb, rgbToHex, dither, expand, trace, toSVG, extract };
});
globalThis.PARTS.at(-1)(globalThis);
