/* Общи елементи на интерфейса и украса, нарисувана със самия дитъринг */
'use strict';
(() => {
const Z = globalThis.NB, A = Z.app, $ = A.$ = id => document.getElementById(id);
const el = A.el = (t, a = {}, ...c) => { const e = document.createElement(t); for (const k in a) k.startsWith('on') || k in e ? e[k] = a[k] : e.setAttribute(k, a[k]); e.append(...c.filter(x => x != null)); return e; };
let tt; A.toast = m => { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 5000); };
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

/* Поле за думите на алгоритъма „Ваш текст“ */
A.textField = () => { const i = el('input', { type: 'text', id: 'words', maxLength: 200, value: A.S.text, spellcheck: false, oninput: () => { A.S.text = i.value; A.emit('draw'); }, onchange: A.commit }); return el('div', { className: 'line col' }, el('label', { htmlFor: 'words' }, 'Текст, от който се строи образът'), i); };

/* ---------- Украса ---------- */
const BG = [9, 11, 13], ACID = [200, 255, 46], RED = [255, 43, 74];
function art(w, h, cell, pal, draw, algo = 'bayer4') {
  const c = el('canvas', { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true }); draw(x);
  const p = Object.fromEntries(Z.ALGO[algo].params.map(q => [q.id, q.def])), r = Z.dither(x.getImageData(0, 0, w, h).data, w, h, { algo, p, palette: pal, mode: 'lum' });
  const o = el('canvas', { width: w * cell, height: h * cell }); o.getContext('2d').putImageData(new ImageData(Z.expand(r, w, h, cell), w * cell, h * cell), 0, 0); return o;
}
const ramp = (x, w, h, ...s) => { const g = x.createLinearGradient(0, 0, w, h); s.forEach((c, i) => g.addColorStop(i / (s.length - 1), c)); x.fillStyle = g; x.fillRect(0, 0, w || 9999, h || 9999); };
A.decorate = () => {
  const css = (n, c) => document.documentElement.style.setProperty(n, `url(${c.toDataURL()})`);
  css('--ramp', art(150, 5, 2, [[16, 22, 20], [122, 158, 40]], x => ramp(x, 150, 0, '#000', '#fff')));
  css('--desk', art(4, 200, 4, [[9, 11, 13], [20, 28, 26]], x => ramp(x, 0, 200, '#000', '#999', '#000')));
  /* Логото: клавиши с червеното копче на лаптопа (trackpoint, на жаргон „nipple“) и името, растерирано от ядрото */
  const L = $('logo'), x = L.getContext('2d'); x.clearRect(0, 0, L.width, L.height); x.fillStyle = 'rgb(' + ACID + ')';
  for (const [a, b, w] of [[0, 0, 12], [14, 0, 12], [6, 14, 14]]) { x.fillRect(a, b, w, 2); x.fillRect(a, b + 10, w, 2); x.fillRect(a, b, 2, 12); x.fillRect(a + w - 2, b, 2, 12); }
  x.fillStyle = 'rgb(' + BG + ')'; x.fillRect(8, 8, 10, 10); x.fillStyle = 'rgb(' + RED + ')'; x.fillRect(10, 8, 6, 10); x.fillRect(8, 10, 10, 6);
  [...'NIPPLE BOY'].forEach((ch, i) => { const g = globalThis.NB_GLYPHS.f8[ch]; for (let r = 0; r < 8; r++) { const v = parseInt(g.substr(r * 2, 2), 16); for (let b = 0; b < 8; b++) if (v >> (7 - b) & 1) { x.fillStyle = i > 6 ? 'rgb(' + RED + ')' : 'rgb(' + ACID + ')'; x.fillRect(36 + i * 16 + b * 2, 5 + r * 2, 2, 2); } } });
};
/* Примерният образ: нощен град */
A.demo = () => {
  const c = el('canvas', { width: 1400, height: 1000 }), x = c.getContext('2d'), rnd = (i, k) => Z.hash(i, k, 4), H = 770;
  let g = x.createLinearGradient(0, 0, 0, H); [['#060414', 0], ['#2a0f4d', .45], ['#a3216f', .8], ['#ff8a5c', 1]].forEach(([q, t]) => g.addColorStop(t, q)); x.fillStyle = g; x.fillRect(0, 0, 1400, H);
  for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(255,255,255,${.25 + rnd(i, 3) * .7})`; const r = 1 + rnd(i, 4) * 2.5; x.fillRect(rnd(i, 1) * 1400, rnd(i, 2) * 380, r, r); }
  g = x.createRadialGradient(700, 420, 0, 700, 420, 480); g.addColorStop(0, '#ff5aa0aa'); g.addColorStop(1, '#ff5aa000'); x.fillStyle = g; x.fillRect(0, 0, 1400, H);
  g = x.createLinearGradient(0, 170, 0, 670); g.addColorStop(0, '#fff6c8'); g.addColorStop(.5, '#ffb04a'); g.addColorStop(1, '#ff2e88'); x.fillStyle = g; x.beginPath(); x.arc(700, 420, 250, 0, 7); x.fill();
  const row = (n, lo, hi, w0, top, bot, lit, k) => { let X = -20, i = 0; while (X < 1420) { const w = w0 * (.6 + rnd(i, k) * .9), mid = Math.abs(X + w / 2 - 700) / 700, h = lo + (hi - lo) * (.25 + .75 * rnd(i, k + 1)) * (.35 + mid * .75), y = H - h; const q = x.createLinearGradient(0, y, 0, H); q.addColorStop(0, top); q.addColorStop(1, bot); x.fillStyle = q; x.fillRect(X, y, w, h); if (rnd(i, k + 2) > .55) { x.fillRect(X + w * .3, y - 26, w * .4, 28); x.fillRect(X + w * .49, y - 90, 4, 70); }
      if (lit) for (let a = X + 12; a < X + w - 14; a += 20) for (let b = y + 16; b < H - 16; b += 26) { const z = rnd(a | 0, b | 0); if (z > .52) { x.fillStyle = z > .9 ? '#2ee6ff' : z > .8 ? '#ff5aa0' : '#ffe08a'; x.globalAlpha = .45 + rnd(b | 0, a | 0) * .55; x.fillRect(a, b, 10, 13); x.globalAlpha = 1; } }
      X += w + (lit ? 5 : 0); i++; } };
  row(0, 120, 430, 90, '#7a2a78', '#c04a80', false, 10); row(1, 150, 640, 130, '#0c0820', '#2b1247', true, 30);
  g = x.createLinearGradient(0, H, 0, 1000); g.addColorStop(0, '#c23a7c'); g.addColorStop(.3, '#3a1458'); g.addColorStop(1, '#080414'); x.fillStyle = g; x.fillRect(0, H, 1400, 230);
  x.save(); x.beginPath(); x.rect(0, H, 1400, 230); x.clip(); x.globalAlpha = .38; x.translate(0, H * 1.36); x.scale(1, -.36); x.drawImage(c, 0, 0, 1400, H, 0, 0, 1400, H); x.restore();
  for (let i = 0; i < 60; i++) { const y = H + 6 + i * i * .062, w = 60 + rnd(i, 60) * 320; x.fillStyle = i % 3 ? '#08041466' : '#ffd08a88'; x.fillRect(700 - w / 2 + (rnd(i, 61) - .5) * 260, y, w, 1.5 + i * .09); }
  return c;
};
})();
