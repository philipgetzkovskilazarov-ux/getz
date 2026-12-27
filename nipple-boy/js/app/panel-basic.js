/* Основен режим: стил, няколко плъзгача, цветове, движение, запазване */
'use strict';
(() => {
const Z = globalThis.NB, A = Z.app, { el, slider } = A;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const FXS = { glow: 'Сияние', chroma: 'Цветни ръбове', grain: 'Зърно', scan: 'Екранни линии', vign: 'Тъмни краища' };
/* Миниатюрите се смятат по една, само за видимия раздел, и се пазят до смяна на образа */
let thumbs = {}, done = new Set(), cat = 'ASCII', filling = false, armed = '';
A.on('media', () => done.clear()); A.on('presets', () => { for (const k in thumbs) if (k.startsWith('u:')) { delete thumbs[k]; done.delete(k); } });
const names = () => cat === 'Моите' ? A.userPresets().map(p => 'u:' + p.name) : Object.keys(A.PRESETS).filter(n => A.PRESETS[n].cat === cat);
A.showCat = c => { cat = c; A.emit('rebuild'); };
async function fillThumbs() {
  if (filling) return; filling = true;
  for (;;) { const n = A.busy ? null : names().find(q => !done.has(q) && thumbs[q]); if (!n) break; done.add(n); const src = A.src; try { await A.thumb(thumbs[n], n); } catch {} if (src !== A.src) done.delete(n); }
  filling = false;
}
const applyStyle = n => { A.play(false); A.change(() => A.S = A.presetState(n, A.S)); if (A.moves() && !calm.matches) A.play(true); };
const card = n => {
  const own = n.startsWith('u:'), t = own ? n.slice(2) : n; thumbs[n] ??= el('canvas', { width: 100, height: 72 });
  const b = el('button', { className: 'card', title: t, 'aria-pressed': String(A.S.preset === n), onclick: () => applyStyle(n) }, thumbs[n], el('span', {}, t));
  return own ? el('div', { className: 'own' }, b, el('button', { className: 'del' + (armed === n ? ' sure' : ''), textContent: armed === n ? 'Изтрий?' : '×', 'aria-label': (armed === n ? 'Потвърди изтриването на ' : 'Изтрий пресет ') + t, onclick: () => { if (armed === n) { armed = ''; A.deletePreset(t); A.toast(`Пресетът „${t}“ е изтрит.`); } else { armed = n; A.emit('rebuild'); } } })) : b;
};
const styles = () => { const l = names(); return [
  el('div', { className: 'seg', role: 'group', 'aria-label': 'Раздел стилове' }, ...A.CATS.map(c => el('button', { textContent: c, 'aria-pressed': String(c === cat), onclick: () => { armed = ''; A.showCat(c); } }))),
  l.length ? el('div', { className: 'styles' }, ...l.map(card)) : el('p', { className: 'note' }, 'Още нямате свои пресети. Нагласете стил и го запазете оттук.'),
  el('button', { className: 'wide', onclick: A.openPreset }, '+ Запази сегашния вид като пресет'),
  cat === 'Моите' ? el('div', { className: 'line' }, el('button', { onclick: A.pickPresets }, 'Внеси от файл'), el('button', { onclick: A.exportPresets }, 'Изнеси всички')) : null].filter(Boolean); };
const block = (t, ...c) => el('section', {}, el('h2', {}, t), ...c);
const toggle = (t, on, f) => el('button', { className: 'chip', textContent: t, 'aria-pressed': String(on), onclick: f });

/* Движение: при алгоритъм с фаза се мести шарката, иначе трепти шумът */
const speed = () => { const a = Z.ALGO[A.S.algo], v = a.anim ? Math.abs(A.val('m.cycles')) : a.flick || A.val('m.noise') ? A.val('m.flick') / 5 : 0; return v === 0 ? (A.src.kind !== 'video' && A.moves() ? 1 : 0) : v < 2 ? 1 : 2; };
function setSpeed(i) {
  A.change(S => { for (const k of ['m.cycles', 'm.noise', 'm.flick']) { delete S.keys[k]; delete S.vals[k]; } if (!i) { S.keys = {}; delete S.vals['m.wcyc']; if (A.val('m.wamp')) S.vals['m.wcyc'] = 0; for (const f of S.fx) for (const p of Z.FX[f.type].params) if (/^(cyc|flick)$/.test(p.id)) { delete S.keys[`f.${f.id}.${p.id}`]; S.vals[`f.${f.id}.${p.id}`] = 0; } return; }
    if (Z.ALGO[S.algo].anim) S.vals['m.cycles'] = i === 1 ? 1 : 3; else { if (!Z.ALGO[S.algo].flick) S.vals['m.noise'] = 35; S.vals['m.flick'] = i === 1 ? 6 : 14; }
    for (const f of S.fx) if (f.type === 'grain') S.vals[`f.${f.id}.flick`] = i === 1 ? 6 : 14; });
  A.play(A.moves());
}
A.basicPanel = () => {
  const S = A.S, a = Z.ALGO[S.algo], cell = a.params.find(p => p.id === 'cell'), v = A.src.kind === 'video';
  const out = [
    block('Стил', ...styles()),
    block('Настройка', ...(a.text ? [A.textField()] : []), cell ? slider(cell, `a.${a.id}.cell`, false, 'Едрина') : A.field(a.cw ? 'Размер на знаците' : 'Едрина', 'scale', 1, a.cw ? 8 : 16), slider(A.defOf('t.bright'), 't.bright', false), slider(A.defOf('t.contrast'), 't.contrast', false)),
    a.ownPalette ? block('Цветове', el('p', { className: 'note' }, 'Този стил печата с четири мастила и запазва цветовете на образа.')) :
    block('Цветове', el('div', { className: 'pals' }, ...Object.entries(A.PALS).filter(([n]) => !['Сиви стъпки', 'Осем основни', 'Черно и бяло', 'Кехлибар'].includes(n)).map(([n, p]) => el('button', { title: n, 'aria-label': 'Палитра ' + n, 'aria-pressed': String(p.join() === S.palette.join()), onclick: () => A.change(s => { s.palette = p.slice(); s.mode = 'lum'; }) }, ...p.map(c => { const i = el('i'); i.style.background = c; return i; })))),
      el('button', { className: 'wide', onclick: () => A.extractPalette(6) }, v ? 'Вземи цветовете от видеото' : 'Вземи цветовете от снимката')),
    block('Ефекти', el('div', { className: 'chips' }, ...Object.entries(FXS).map(([k, n]) => { const f = S.fx.find(q => q.type === k && q.on); return toggle(n, !!f, () => A.change(s => f ? A.dropFx(s, f) : A.addFx(s, k, k === 'grain' ? { flick: speed() * 6 } : {}))); }))),
    block('Движение', el('div', { className: 'seg', role: 'group', 'aria-label': 'Движение' }, ...['Без', 'Бавно', 'Бързо'].map((n, i) => toggle(n, (speed() === i), () => setSpeed(i))))),
  ];
  if (Object.keys(S.keys).length) out.push(el('p', { className: 'note' }, 'Проектът има ключови кадри. Те се запазват и се редактират в разширения режим.'));
  out.push(el('footer', {}, el('button', { className: 'main', id: 'bpng', onclick: () => A.export('png') }, v ? 'Запази кадър' : 'Запази снимка'), A.moves() ? el('button', { className: 'main', id: 'bmp4', onclick: () => A.export('mp4') }, 'Запази видео') : null, a.cw ? el('button', { id: 'bcopy', onclick: A.copyText }, 'Копирай текста') : null, el('button', { onclick: A.openExport }, 'Още формати')));
  setTimeout(fillThumbs); return out;
};
})();
