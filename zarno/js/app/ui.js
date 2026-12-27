/* Общи елементи на интерфейса и украса, нарисувана със самия дитъринг */
'use strict';
(() => {
const Z = globalThis.Zarno, A = Z.app, $ = A.$ = id => document.getElementById(id);
const el = A.el = (t, a = {}, ...c) => { const e = document.createElement(t); for (const k in a) k.startsWith('on') || k in e ? e[k] = a[k] : e.setAttribute(k, a[k]); e.append(...c.filter(x => x != null)); return e; };
let tt; A.toast = m => { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 6000); };
A.opt = (v, t) => el('option', { value: v }, t);
A.pick = (label, opts, value, f) => { const s = el('select', { 'aria-label': label, onchange: () => f(s.value) }, ...opts); s.value = value; return s; };

let syncs = []; A.clearSyncs = () => syncs = []; A.on('time', () => syncs.forEach(f => f()));
/* Плъзгач за параметър. keys: показва бутона за ключов кадър */
A.slider = (p, path, keys = true, label = p.l) => {
  const id = 'i' + path.replace(/\W/g, '_'); let sync, row;
  const set = (v, done) => { A.setVal(path, v); A.emit('draw'); sync(true); if (done) { A.commit(); if (A.S.keys[path]) A.emit('keys'); } };
  if (p.min === 0 && p.max === 1 && p.step === 1) {
    const c = el('input', { type: 'checkbox', id, onchange: () => set(c.checked ? 1 : 0, true) });
    sync = () => c.checked = A.val(path) >= .5; row = el('div', { className: 'check' }, c, el('label', { htmlFor: id }, label));
  } else {
    const a = { min: p.min, max: p.max, step: p.step };
    const r = el('input', { type: 'range', id, ...a, oninput: () => set(r.value), onchange: () => set(r.value, true), ondblclick: () => set(p.def, true), title: 'Двоен клик връща началната стойност' });
    const n = el('input', { type: 'number', ...a, 'aria-label': label, onchange: () => set(n.value === '' ? p.def : n.value, true) });
    const k = keys && el('button', { className: 'kb', textContent: '◆', title: 'Ключов кадър в текущия момент', 'aria-label': 'Ключов кадър: ' + label, onclick: () => A.toggleKey(path) });
    sync = force => { const v = A.val(path); r.value = v; if (force || document.activeElement !== n) n.value = +v.toFixed(2); if (k) k.classList.toggle('on', !!A.S.keys[path]); };
    row = el('div', { className: keys ? 'row' : 'row two' }, el('label', { htmlFor: id }, label), r, n, k || null);
  }
  sync(true); syncs.push(sync); return row;
};
/* Плъзгач за поле от състоянието (не се анимира) */
A.field = (l, k, min, max, step = 1) => {
  const set = (v, done) => { A.S[k] = Z.clamp(Math.round(+v) || min, min, max); r.value = n.value = A.S[k]; A.emit('draw'); if (done) A.commit(); };
  const r = el('input', { type: 'range', min, max, step, value: A.S[k], id: 's' + k, oninput: () => set(r.value), onchange: () => set(r.value, true) }), n = el('input', { type: 'number', min, max, value: A.S[k], 'aria-label': l, onchange: () => set(n.value, true) });
  return el('div', { className: 'row two' }, el('label', { htmlFor: 's' + k }, l), r, n);
};

/* ---------- Украса ---------- */
const INK = [22, 24, 29], PAPER = [243, 245, 242];
function art(w, h, cell, pal, draw, algo = 'bayer4') {
  const c = el('canvas', { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true }); draw(x);
  const p = Object.fromEntries(Z.ALGO[algo].params.map(q => [q.id, q.def])), r = Z.dither(x.getImageData(0, 0, w, h).data, w, h, { algo, p, palette: pal, mode: 'lum' });
  const o = el('canvas', { width: w * cell, height: h * cell }); o.getContext('2d').putImageData(new ImageData(Z.expand(r, w, h, cell), w * cell, h * cell), 0, 0); return o;
}
const ramp = (x, w, h, ...s) => { const g = x.createLinearGradient(0, 0, w, h); s.forEach((c, i) => g.addColorStop(i / (s.length - 1), c)); x.fillStyle = g; x.fillRect(0, 0, w || 9999, h || 9999); };
A.decorate = () => {
  const css = (n, c) => document.documentElement.style.setProperty(n, `url(${c.toDataURL()})`);
  css('--ramp', art(150, 6, 2, [PAPER, INK], x => ramp(x, 150, 0, '#fff', '#444')));
  css('--desk', art(4, 160, 4, [[190, 196, 193], [207, 212, 209]], x => ramp(x, 0, 160, '#fff', '#000', '#fff')));
  const w = 118, h = 26, l = art(w, h, 1, [INK, PAPER], x => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(.3, '#000'); g.addColorStop(1, '#999'); x.fillStyle = g; x.font = '24px Pix,system-ui'; x.textBaseline = 'middle'; x.fillText('ЗЪРНО', 0, h / 2 + 1, w); });
  $('logo').width = w; $('logo').height = h; $('logo').getContext('2d').drawImage(l, 0, 0);
};
A.demo = () => {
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
};
})();
