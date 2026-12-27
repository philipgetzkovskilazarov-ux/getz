/* Зърно — ефекти след дитъринга. f(d, W, H, p, c): c.k = мащаб спрямо изхода, c.t = 0..1 от цикъла */
(globalThis.ZarnoParts ??= []).push(function (G) {
'use strict';
const { P, clamp, hash, luma } = G.Zarno, TAU = Math.PI * 2;
const sample = (d, W, H, f) => { const s = new Uint32Array(d.buffer.slice(0)), o = new Uint32Array(d.buffer); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) o[y * W + x] = s[clamp(Math.round(f[1](x, y)), 0, H - 1) * W + clamp(Math.round(f[0](x, y)), 0, W - 1)]; };
function blur(a, w, h, r) {
  const t = new Float32Array(a.length);
  const pass = (s, o, n, m, st, ln) => { for (let j = 0; j < m; j++) for (let ch = 0; ch < 3; ch++) { const at = i => (j * ln + clamp(i, 0, n - 1) * st) * 3 + ch; let v = 0; for (let i = -r; i <= r; i++) v += s[at(i)]; for (let i = 0; i < n; i++) { o[at(i)] = v / (2 * r + 1); v += s[at(i + r + 1)] - s[at(i - r)]; } } };
  for (let k = 0; k < 2; k++) { pass(a, t, w, h, 1, w); pass(t, a, h, w, w, 1); }
}
const CYC = P('cyc', 'Движение (цикли)', -8, 8, 0), FL = P('flick', 'Смени в секунда', 0, 30, 0);
const frame = (p, c) => c.seed + Math.floor(c.sec * p.flick + 1e-6) * 13;
const FX = {
  glow: { n: 'Сияние', params: [P('amt', 'Сила', 0, 200, 80), P('rad', 'Радиус', 2, 120, 24), P('cut', 'Праг', 0, 100, 45)], f(d, W, H, p, c) {
    const R = Math.max(1, p.rad * c.k), s = Math.max(1, Math.floor(R / 4)), w = Math.ceil(W / s), h = Math.ceil(H / s), a = new Float32Array(w * h * 3), cut = p.cut * 2.55;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (!d[i + 3]) continue; const L = Math.max(d[i], d[i + 1], d[i + 2]); if (L <= cut) continue; const o = ((y / s | 0) * w + (x / s | 0)) * 3, m = (L - cut) / (256 - cut) / (s * s); a[o] += d[i] * m; a[o + 1] += d[i + 1] * m; a[o + 2] += d[i + 2] * m; }
    blur(a, w, h, Math.max(1, Math.round(R / s / 2))); const g = p.amt / 100;
    for (let y = 0; y < H; y++) { const v = clamp((y + .5) / s - .5, 0, h - 1), y0 = v | 0, y1 = Math.min(h - 1, y0 + 1), fy = v - y0;
      for (let x = 0; x < W; x++) { const u = clamp((x + .5) / s - .5, 0, w - 1), x0 = u | 0, x1 = Math.min(w - 1, x0 + 1), fx = u - x0, i = (y * W + x) * 4;
        for (let ch = 0; ch < 3; ch++) { const A = a[(y0 * w + x0) * 3 + ch], B = a[(y0 * w + x1) * 3 + ch], C = a[(y1 * w + x0) * 3 + ch], D = a[(y1 * w + x1) * 3 + ch], q = Math.min(255, (A + (B - A) * fx + (C - A + (A - B - C + D) * fx) * fy) * g * 1.6); d[i + ch] = 255 - (255 - d[i + ch]) * (255 - q) / 255; } } }
  } },
  chroma: { n: 'Хроматична аберация', params: [P('amt', 'Изместване', 0, 60, 6, .5), P('ang', 'Ъгъл', 0, 360, 0)], f(d, W, H, p, c) {
    const s = d.slice(), a = p.ang * Math.PI / 180, dx = Math.round(Math.cos(a) * p.amt * c.k), dy = Math.round(Math.sin(a) * p.amt * c.k);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; d[i] = s[(clamp(y - dy, 0, H - 1) * W + clamp(x - dx, 0, W - 1)) * 4]; d[i + 2] = s[(clamp(y + dy, 0, H - 1) * W + clamp(x + dx, 0, W - 1)) * 4 + 2]; }
  } },
  blocks: { n: 'Повреден JPEG', params: [P('prob', 'Повредени блокове', 0, 100, 18), P('size', 'Размер на блока', 8, 128, 32), P('amt', 'Изместване', 0, 200, 60), P('col', 'Цветова грешка', 0, 100, 50), FL], f(d, W, H, p, c) {
    const S = p.size * c.k, z = frame(p, c), s = d.slice();
    for (let y = 0; y < H; y++) { const b = Math.floor(y / S); for (let x = 0; x < W; x++) { const a = Math.floor(x / S / 2); if (hash(a, b, z) * 100 >= p.prob) continue; const i = (y * W + x) * 4, j = (clamp(y, 0, H - 1) * W + clamp(Math.round(x + (hash(a, b, z + 1) - .5) * 2 * p.amt * c.k), 0, W - 1)) * 4, e = Math.floor(hash(a, b, z + 2) * 3); for (let ch = 0; ch < 4; ch++) d[i + ch] = s[j + ch]; d[i + e] += (hash(a, b, z + 3) - .3) * 2.55 * p.col; } }
  } },
  wave: { n: 'Вълнообразно изкривяване', params: [P('amt', 'Амплитуда', 0, 100, 12), P('len', 'Дължина', 10, 600, 160), { ...CYC, def: 1 }], f(d, W, H, p, c) { sample(d, W, H, [(x, y) => x + Math.sin(TAU * (y / (p.len * c.k) + c.t * Math.round(p.cyc))) * p.amt * c.k, (x, y) => y]); } },
  tear: { n: 'Разкъсан сигнал', params: [P('amt', 'Изместване', 0, 200, 40), P('band', 'Височина на ивицата', 2, 120, 24), P('prob', 'Засегнати ивици', 0, 100, 25), { ...FL, def: 8 }], f(d, W, H, p, c) { const z = frame(p, c); sample(d, W, H, [(x, y) => { const b = Math.floor(y / (p.band * c.k)); return hash(b, 0, z) * 100 < p.prob ? x + (hash(b, 1, z) - .5) * 2 * p.amt * c.k : x; }, (x, y) => y]); } },
  scan: { n: 'Сканиращи линии', params: [P('amt', 'Сила', 0, 100, 35), P('gap', 'Стъпка', 2, 40, 6), CYC], f(d, W, H, p, c) { const g = Math.max(2, p.gap * c.k); for (let y = 0; y < H; y++) { const m = 1 - p.amt / 100 * (.5 + .5 * Math.sin(TAU * (y / g + c.t * Math.round(p.cyc)))); for (let i = y * W * 4, e = i + W * 4; i < e; i += 4) { d[i] *= m; d[i + 1] *= m; d[i + 2] *= m; } } } },
  mask: { n: 'CRT маска', params: [P('amt', 'Сила', 0, 100, 40), P('size', 'Ширина на лентата', 1, 12, 2)], f(d, W, H, p, c) { const m = 1 - p.amt / 100, z = Math.max(1, p.size * c.k); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, k = Math.floor(x / z) % 3; for (let ch = 0; ch < 3; ch++) d[i + ch] *= ch === k ? 1 + p.amt / 250 : m; } } },
  grain: { n: 'Зърно', params: [P('amt', 'Сила', 0, 100, 18), P('size', 'Едрина', 1, 12, 2), { ...FL, def: 12 }], f(d, W, H, p, c) { const z = frame(p, c), s = Math.max(1, p.size * c.k); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, q = (hash(Math.floor(x / s), Math.floor(y / s), z) - .5) * p.amt * 2.55; d[i] += q; d[i + 1] += q; d[i + 2] += q; } } },
  vign: { n: 'Винетка', params: [P('amt', 'Сила', 0, 100, 45), P('size', 'Чист център', 0, 100, 45)], f(d, W, H, p) { const s = p.size / 100; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const r = Math.hypot(x / W - .5, y / H - .5) * 1.414, v = clamp((r - s) / (1.001 - s), 0, 1), m = 1 - p.amt / 100 * v * v * (3 - 2 * v), i = (y * W + x) * 4; d[i] *= m; d[i + 1] *= m; d[i + 2] *= m; } } },
};
G.Zarno.FX = FX;
});
globalThis.ZarnoParts.at(-1)(globalThis);
