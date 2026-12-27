/* NIPPLE BOY — ASCII art. Всеки знак е битова карта, затова резултатът е пак растер в палитрата:
   ефектите, анимацията и SVG работят без промяна, а текстът се връща отделно за TXT и клипборда. */
(globalThis.PARTS ??= []).push(function (G) {
'use strict';
const Z = G.NB, { P, clamp, fract, hash, luma, toLin } = Z, { f8, k16 } = G.NB_GLYPHS;

/* Знак -> { ch, m: маска, cov: запълване, f: запълване на 16 подполета } */
function glyph(ch, w, h, on) {
  const m = new Uint8Array(w * h), f = new Float32Array(16); let n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) { m[y * w + x] = 1; n++; f[(y * 4 / h | 0) * 4 + (x * 4 / w | 0)] += 16 / (w * h); }
  return { ch, m, cov: n / (w * h), f };
}
const fromHex = (ch, hex, n) => { const k = n / 4, r = Array.from({ length: n }, (_, y) => parseInt(hex.substr(y * k, k), 16)); return glyph(ch, n, n, (x, y) => r[y] >> (n - 1 - x) & 1); };
const memo = {}, F8 = ch => memo[ch] ??= fromHex(ch, f8[ch] || f8['?'], 8);
const set = (w, h, list) => { const s = { w, h, list }; s.max = Math.max(...list.map(g => g.cov)); s.space = glyph(' ', w, h, () => 0); return s; };
const chars = t => set(8, 8, [...t].map(F8));
const BLOCKS = set(8, 8, [glyph(' ', 8, 8, () => 0), glyph('░', 8, 8, (x, y) => !(x & 1) && (x + y * 2 & 3) === 0 || (x & 3) === 0 && (y & 1) === 0), glyph('▒', 8, 8, (x, y) => (x + y & 1) === 0), glyph('▓', 8, 8, (x, y) => (x & 1) || (y & 1)), glyph('█', 8, 8, () => 1),
  glyph('▀', 8, 8, (x, y) => y < 4), glyph('▄', 8, 8, (x, y) => y > 3), glyph('▌', 8, 8, x => x < 4), glyph('▐', 8, 8, x => x > 3), glyph('▘', 8, 8, (x, y) => x < 4 && y < 4), glyph('▝', 8, 8, (x, y) => x > 3 && y < 4), glyph('▖', 8, 8, (x, y) => x < 4 && y > 3), glyph('▗', 8, 8, (x, y) => x > 3 && y > 3)]);
const PRINT = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join(''), CYR = 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЮЯ';

const FLOOR = P('floor', 'Скрий най-тъмното', 0, 100, 6), INV = P('inv', 'Тъмни знаци на светъл фон', 0, 1, 0), DITH = P('dith', 'Разсейване между знаците', 0, 100, 60);
const COMMON = [DITH, FLOOR, INV], PH = P('phase', 'Фаза', 0, 1, 0, .01);

/* Общ двигател. how: ramp (по плътност), match (по форма), random (случаен знак), text (ваш текст), edge (контури), rain (дъжд), braille */
function run(how, sets) {
  return function (d, w, h, o, p, c, nz) {
    const S = sets(p), cw = S.w, ch = S.h, cols = Math.max(1, Math.ceil(w / cw)), rows = Math.max(1, Math.ceil(h / ch)), N = cols * rows;
    const conv = o.linear ? toLin : v => v, inv = p.inv >= .5, idx = new Uint8Array(w * h);
    let pal = o.palette.map(x => x.slice()).sort((a, b) => luma(...a) - luma(...b)); const lv = pal.length - 1;
    const bg = inv ? lv : 0, level = L => inv ? lv - L : L; // ниво 0 е фонът

    /* Средна яркост и цвят на всяка клетка и на 16-те ѝ подполета */
    const L = new Float32Array(N), C = new Float32Array(N * 3), A = new Float32Array(N), sub = new Float32Array(N * 16), sn = new Float32Array(N * 16), cnt = new Float32Array(N);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, q = (y / ch | 0) * cols + (x / cw | 0), k = q * 16 + ((y % ch) * 4 / ch | 0) * 4 + ((x % cw) * 4 / cw | 0); cnt[q]++;
      if (d[i + 3] < 128) continue; const v = conv(luma(d[i], d[i + 1], d[i + 2]) / 255);
      A[q]++; L[q] += v; C[q * 3] += d[i]; C[q * 3 + 1] += d[i + 1]; C[q * 3 + 2] += d[i + 2]; sub[k] += v; sn[k]++;
    }
    for (let q = 0; q < N; q++) { const n = A[q] || 1; L[q] /= n; for (let k = 0; k < 3; k++) C[q * 3 + k] /= n; for (let k = 0; k < 16; k++) { const j = q * 16 + k; sub[j] = sn[j] ? sub[j] / sn[j] : L[q]; } }

    const E = L.slice(), floor = p.floor / 100, dith = p.dith / 100, spread = (col, row, e) => { e = clamp(e, -.5, .5) * dith; if (col + 1 < cols) E[row * cols + col + 1] += e * 7 / 16; if (row + 1 < rows) { const b = (row + 1) * cols + col; if (col) E[b - 1] += e * 3 / 16; E[b] += e * 5 / 16; if (col + 1 < cols) E[b + 1] += e / 16; } };
    const nearest = q => { // цвят на знака при „Най-близък цвят“: изсветлен до пълна яркост, защото плътността вече носи тона
      const r = C[q * 3], g = C[q * 3 + 1], b = C[q * 3 + 2], m = inv ? 1 : 255 / Math.max(48, r, g, b); let bi = level(1), bd = 1e9;
      for (let i = 0; i <= lv; i++) { if (i === bg && lv > 0) continue; const e = (pal[i][0] - r * m) ** 2 + (pal[i][1] - g * m) ** 2 + (pal[i][2] - b * m) ** 2; if (e < bd) { bd = e; bi = i; } }
      return bi;
    };
    const word = how === 'text' ? ([...(o.text || '')].filter(x => f8[x] || x === ' ').join('').trim() ? [...o.text].filter(x => f8[x] || x === ' ') : [...'NIPPLE BOY ']) : null;
    const dots = how === 'braille' ? braille(d, w, h, cols, rows, S, conv, inv, dith, nz) : null;
    const lines = []; let wi = 0;
    for (let row = 0; row < rows; row++) {
      let line = '';
      for (let col = 0; col < cols; col++) {
        const q = row * cols + col, clear = A[q] * 2 < cnt[q], raw = clamp(inv ? 1 - L[q] : L[q], 0, 1), src = clamp((inv ? 1 - E[q] : E[q]) + nz(col, row), 0, 1); let g = S.space, fg = level(1);
        if (!clear) {
          const byTone = () => o.mode === 'rgb' ? nearest(q) : level(1 + Math.min(lv - 1, Math.floor(raw * lv)));
          if (how === 'braille') { g = dots[q]; fg = byTone(); }
          else if (how === 'ramp' || how === 'match' || how === 'edge') {
            if (raw > floor) {
              let hit = null;
              if (how === 'edge') hit = edge(L, cols, rows, col, row, p.edge / 100);
              if (hit) g = F8(hit);
              else if (how !== 'edge' || p.fill >= .5) {
                const goal = src * S.max * (how === 'edge' ? .5 : 1); let bd = 1e9;
                for (const k of S.list) { let e = (k.cov - goal) ** 2; if (how === 'match') { const wgt = p.shape / 100; let s = 0; for (let z = 0; z < 16; z++) { const t = (inv ? 1 - sub[q * 16 + z] : sub[q * 16 + z]) * S.max - k.f[z]; s += t * t; } e = e * (1.05 - wgt) * 4 + s / 16 * wgt; } if (e < bd) { bd = e; g = k; } }
                spread(col, row, (inv ? -1 : 1) * (src - g.cov / S.max));
              }
              fg = byTone();
            }
          } else {
            let t = src, top = false;
            if (how === 'rain') {
              const s = 1 + Math.floor(hash(col, 1, c.seed) * 3), back = fract(c.ph * s + hash(col, 2, c.seed) - row / rows), trail = Math.exp(-back * 100 / p.tail);
              t = clamp(raw * (1 - p.mix / 100) + trail * (p.mix / 100) * (.35 + raw), 0, 1); top = back < 1 / rows && raw > floor / 2;
            }
            const v = top ? lv : t * lv, l = clamp(Math.round(v), 0, lv); if (how !== 'rain') spread(col, row, (inv ? -1 : 1) * (src - l / Math.max(1, lv)));
            const next = how === 'text' ? F8(word[wi++ % word.length]) : S.list[Math.floor(hash(col, row, c.seed + 5 + (how === 'rain' ? Math.floor(c.ph * 12 + hash(col, row, 9)) % 12 : c.frame)) * S.list.length)];
            if (l > 0 && (raw > floor || top)) { g = next; fg = o.mode === 'rgb' && !top ? nearest(q) : level(l); }
          }
        }
        line += g.ch; const X = col * cw, Y = row * ch;
        for (let y = 0; y < ch && Y + y < h; y++) for (let x = 0; x < cw && X + x < w; x++) idx[(Y + y) * w + X + x] = clear ? 255 : g.m[y * cw + x] ? fg : bg;
      }
      lines.push(line.replace(/[ \u2800]+$/, ''));
    }
    return { idx, pal, text: lines.join('\n') + '\n' };
  };
}
function edge(L, cols, rows, x, y, cut) {
  const v = (i, j) => L[clamp(y + j, 0, rows - 1) * cols + clamp(x + i, 0, cols - 1)];
  const gx = v(1, -1) + 2 * v(1, 0) + v(1, 1) - v(-1, -1) - 2 * v(-1, 0) - v(-1, 1), gy = v(-1, 1) + 2 * v(0, 1) + v(1, 1) - v(-1, -1) - 2 * v(0, -1) - v(1, -1);
  if (Math.hypot(gx, gy) < cut * 2) return null;
  const a = (Math.atan2(gy, gx) * 180 / Math.PI + 180) % 180; // посока на прехода; линията е перпендикулярна
  return a < 22.5 || a >= 157.5 ? '|' : a < 67.5 ? '/' : a < 112.5 ? '-' : '\\';
}
/* Брайл: 2×4 точки на знак, разсейване на ниво точка */
const BIT = [[1, 8], [2, 16], [4, 32], [64, 128]], BR = {};
function braille(d, w, h, cols, rows, S, conv, inv, dith, nz) {
  const W = cols * 2, H = rows * 4, k = S.w / 2, t = new Float32Array(W * H), n = new Float32Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, j = (y / k | 0) * W + (x / k | 0); if (d[i + 3] > 127) t[j] += conv(luma(d[i], d[i + 1], d[i + 2]) / 255); n[j]++; }
  const on = new Uint8Array(W * H); for (let i = 0; i < t.length; i++) { t[i] /= n[i] || 1; if (inv) t[i] = 1 - t[i]; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, v = clamp(t[i], -.5, 1.5), b = v + nz(x, y) > .5 ? 1 : 0, e = (v - b) * dith; on[i] = b; if (x + 1 < W) t[i + 1] += e * 7 / 16; if (y + 1 < H) { if (x) t[i + W - 1] += e * 3 / 16; t[i + W] += e * 5 / 16; if (x + 1 < W) t[i + W + 1] += e / 16; } }
  return Array.from({ length: cols * rows }, (_, q) => { const X = q % cols * 2, Y = (q / cols | 0) * 4; let v = 0; for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) if (on[(Y + y) * W + X + x]) v |= BIT[y][x]; const u = k > 2 ? k - 1 : k; return BR[v + '/' + k] ??= glyph(String.fromCharCode(0x2800 + v), S.w, S.h, (x, y) => (v & BIT[y / k | 0][x / k | 0]) && x % k < u && y % k < u); });
}

const add = (id, n, how, sets, params, x) => { const a = { id, n, g: 'ASCII art', kind: 'ascii', run: run(how, sets), params, ...x }; const s = sets(Object.fromEntries(params.map(p => [p.id, p.def]))); a.cw = s.w; a.ch = s.h; Z.ALGOS.push(a); Z.ALGO[id] = a; };
const RAMP = chars(' .:-=+*#%@'), FULL = chars(PRINT), CY = chars(' .' + CYR + 'гжо'), B01 = chars('01'), HEX = chars('0123456789ABCDEF'), KATA = set(16, 16, Object.keys(k16).map(k => fromHex(k, k16[k], 16))), CYB = chars(CYR), DOT = set(6, 12, [glyph('⠀', 6, 12, () => 0)]), DOTS = P('shape', 'Точност на формата', 0, 100, 70);
add('asc', 'Класически ASCII', 'ramp', () => RAMP, COMMON);
add('ascF', 'Всички знаци, по форма', 'match', () => FULL, [DOTS, ...COMMON]);
add('ascB', 'Блокчета ░▒▓█', 'match', () => BLOCKS, [{ ...DOTS, def: 50 }, ...COMMON]);
add('ascE', 'Контури / | \\ -', 'edge', () => RAMP, [P('edge', 'Праг на контура', 5, 100, 22), P('fill', 'Запълни плътните места', 0, 1, 1), ...COMMON]);
add('ascC', 'Кирилица, по форма', 'match', () => CY, [DOTS, ...COMMON]);
add('ascD', 'Брайл точки', 'braille', () => DOT, [{ ...DITH, def: 100 }, INV]);
add('asc01', 'Двоичен код', 'random', () => B01, COMMON, { flick: 1 });
add('ascX', 'Шестнайсетичен код', 'random', () => HEX, COMMON, { flick: 1 });
add('ascR', 'Случайна кирилица', 'random', () => CYB, COMMON, { flick: 1 });
add('ascT', 'Ваш текст', 'text', () => RAMP, COMMON, { text: 1 });
add('ascM', 'Цифров дъжд', 'rain', () => KATA, [P('mix', 'Сила на дъжда', 0, 100, 48), P('tail', 'Дължина на следата', 2, 100, 22), FLOOR, { ...DITH, def: 0 }, INV, PH], { anim: 1 });
Z.ALGO.ascD.params.push({ ...FLOOR, def: 0 });
});
globalThis.PARTS.at(-1)(globalThis);
