/* node --test test/engine.test.js */
const test = require('node:test'), assert = require('node:assert');
require('../js/core/engine.js'); require('../js/core/effects.js');
const Z = globalThis.Zarno, W = 96, H = 64;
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
    if (a.g === 'Глич' || a.kind === 'cmyk' || a.id === 'atk' || a.id === 'mD') continue; // Atkinson умишлено губи 1/4 от грешката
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
