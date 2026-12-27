/* node --test test/engine.test.js */
const test = require('node:test'), assert = require('node:assert');
for (const f of ['glyphs', 'engine', 'ascii', 'effects', 'pipeline']) require(`../js/core/${f}.js`);
const Z = globalThis.NB, W = 96, H = 64;
const img = f => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d.set([...f(x, y), 255], (y * W + x) * 4); return d; };
const grad = () => img((x, y) => [x * 2.6, y * 4, 128]);
const defs = a => Object.fromEntries(a.params.map(p => [p.id, p.def]));
const run = (a, d, o = {}) => Z.dither(d, W, H, { algo: a.id, p: defs(a), palette: [[0,0,0],[255,255,255]], mode: 'lum', linear: false, seed: 1, ...o });

test('уникални идентификатори', () => assert.equal(new Set(Z.ALGOS.map(a => a.id)).size, Z.ALGOS.length));
for (const a of Z.ALGOS) test('алгоритъм ' + a.id, () => {
  for (const mode of ['lum', 'rgb']) for (const linear of [false, true]) {
    const o = { mode, linear, palette: [[20,20,40],[200,60,50],[240,230,200]] }, r = run(a, grad(), o);
    assert.deepEqual(r.idx, run(a, grad(), o).idx, 'повторяемост');
    assert.ok(r.idx.every(i => i < r.pal.length), 'само цветове от палитрата');
    assert.ok(new Set(r.idx).size > 1, 'не е плътен цвят');
  }
});
test('тонът се запазва (сиво 25/50/75%)', () => {
  for (const a of Z.ALGOS) {
    if (a.g === 'Глич' || a.kind === 'cmyk' || a.kind === 'ascii' || a.id === 'atk' || a.id === 'mD') continue; // Atkinson умишлено губи 1/4 от грешката
    for (const g of [64, 128, 191]) { const r = run(a, img(() => [g, g, g])), m = r.idx.reduce((s, v) => s + v, 0) / r.idx.length; assert.ok(Math.abs(m - g / 255) < .06, `${a.id} ${g}: ${m.toFixed(3)}`); }
  }
});
test('SVG контурите покриват точно клетките', () => {
  const r = run(Z.ALGO.fs, grad());
  for (const c of [0, 1]) {
    let area = 0;
    for (const sub of Z.trace(r.idx, W, H, c).split('M').slice(1)) { let [, x, y, rest] = sub.match(/^(\d+) (\d+)(.*)z$/); x = +x; y = +y; const sx = x, sy = y; for (const [, k, n] of rest.matchAll(/([hv])(-?\d+)/g)) { if (k === 'h') { area -= +n * y; x += +n; } else y += +n; } assert.ok(x === sx || y === sy); area -= (sx - x) * y; }
    assert.equal(area, r.idx.filter(i => i === c).length);
  }
});
test('прозрачността се запазва', () => { const d = grad(); d[3] = 0; const r = run(Z.ALGO.fs, d); assert.equal(r.idx[0], 255); assert.equal(Z.expand(r, W, H, 2)[3], 0); });
test('ефектите са повторяеми и без NaN', () => { for (const [k, fx] of Object.entries(Z.FX)) { const p = defs(fx), c = { k: .5, t: .3, sec: .9, seed: 1 }, a = grad(), b = grad(); fx.f(a, W, H, p, c); fx.f(b, W, H, p, c); assert.deepEqual(a, b, k); assert.notDeepEqual(a, grad(), k); } });
test('извличане на палитра', () => assert.deepEqual(Z.extract(img(x => x < 48 ? [255,0,0] : [0,0,255]), 4).sort(), ['#0000ff', '#ff0000']));
test('черният SVG не е празен, когато най-тъмният цвят липсва', () => { const r = run(Z.ALGO.fs, img(() => [255, 255, 255])); assert.match(Z.toSVG(r, W, H, 1, true), /d="M/); });

const ascii = Z.ALGOS.filter(a => a.kind === 'ascii');
test('ASCII: повече светлина дава повече мастило, а обратният режим обратно', () => {
  for (const a of ascii) for (const inv of [0, 1]) { const ink = g => { const r = run(a, img(() => [g, g, g]), { p: { ...defs(a), inv } }), bg = inv ? 1 : 0; return r.idx.filter(i => i !== bg).length; }, v = [0, 128, 255].map(ink); if (inv) v.reverse(); assert.ok(v[0] <= v[1] && v[1] <= v[2] && v[2] > v[0], `${a.id} inv=${inv}: ${v}`); }
});
test('ASCII: текстът има точните размери и знаци', () => {
  for (const a of ascii) { const r = run(a, img(() => [255, 255, 255])), l = r.text.trimEnd().split('\n'); assert.equal(l.length, Math.ceil(H / a.ch), a.id); assert.ok(l.every(x => [...x].length <= Math.ceil(W / a.cw)), a.id); }
  assert.match(run(Z.ALGO.ascT, img(() => [255, 255, 255]), { text: 'ЗДР' }).text, /^ЗДРЗДР/); assert.match(run(Z.ALGO.ascT, img(() => [255, 255, 255]), { text: '€ ' }).text, /^NIPPLE BOY/);
  assert.match(run(Z.ALGO.asc01, img(() => [255, 255, 255])).text, /^[01\n]+$/);
});
test('ASCII: контурите следват посоката', () => { const p = { ...defs(Z.ALGO.ascE), fill: 0 }; assert.match(run(Z.ALGO.ascE, img(x => x < 48 ? [60, 60, 60] : [255, 255, 255]), { p }).text, /^\s*\|+\n/); assert.match(run(Z.ALGO.ascE, img((x, y) => y < 32 ? [60, 60, 60] : [255, 255, 255]), { p }).text, /^\n*-{12}\n/); });
test('ASCII: дъждът се затваря в цикъл', () => { const f = phase => run(Z.ALGO.ascM, grad(), { phase }).idx; assert.deepEqual(f(0), f(1)); assert.notDeepEqual(f(0), f(.5)); });
test('ASCII: прозрачни места остават прозрачни', () => { for (const a of ascii) { const d = grad(); for (let i = 3; i < d.length; i += 4) d[i] = 0; assert.ok(run(a, d).idx.every(i => i === 255), a.id); } });
test('всички алгоритми понасят миниатюрен и плътен вход', () => { for (const a of Z.ALGOS) for (const [w, h] of [[2, 2], [3, 40], [41, 2]]) { const r = Z.dither(new Uint8ClampedArray(w * h * 4).fill(255), w, h, { algo: a.id, p: defs(a), palette: [[0,0,0],[9,9,9]], mode: 'rgb', linear: true, seed: 1, noise: 100 }); assert.equal(r.idx.length, w * h); assert.ok(r.idx.every(i => i < r.pal.length), a.id); } });
test('всеки параметър понася крайните си стойности', () => { for (const a of Z.ALGOS) for (const q of a.params) for (const v of [q.min, q.max]) { const r = run(a, grad(), { p: { ...defs(a), [q.id]: v } }); assert.ok(r.idx.every(i => i < r.pal.length), a.id + '.' + q.id); }
  for (const [k, fx] of Object.entries(Z.FX)) for (const q of fx.params) for (const v of [q.min, q.max]) for (const kk of [.1, 1]) { const d = grad(); fx.f(d, W, H, { ...defs(fx), [q.id]: v }, { k: kk, t: .3, sec: .9, seed: 1 }); assert.equal(d.length, W * H * 4, k); } });
