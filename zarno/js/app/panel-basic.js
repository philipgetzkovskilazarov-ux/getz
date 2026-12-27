/* Основен режим: стил, няколко плъзгача, цветове, движение, запазване */
'use strict';
(() => {
const Z = globalThis.Zarno, A = Z.app, { el, slider } = A;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const FXS = { glow: 'Сияние', chroma: 'Цветни ръбове', grain: 'Зърно', scan: 'Екранни линии', vign: 'Тъмни краища' };
let thumbs = {}, dirty = true;
A.on('media', () => dirty = true);
async function fillThumbs() { if (!dirty) return; dirty = false; const src = A.src; for (const n in thumbs) { if (src !== A.src) return; try { await A.thumb(thumbs[n], n); } catch {} } }

const applyStyle = n => { A.change(() => A.S = A.presetState(n, A.S)); if (A.moves() && !calm.matches) A.play(true); };
const block = (t, ...c) => el('section', {}, el('h2', {}, t), ...c);
const toggle = (t, on, f) => el('button', { className: 'chip', textContent: t, 'aria-pressed': String(on), onclick: f });

/* Движение: при алгоритъм с фаза се мести шарката, иначе трепти шумът */
const speed = () => { const a = Z.ALGO[A.S.algo], v = a.anim ? Math.abs(A.val('m.cycles')) : A.val('m.noise') || /^(slip|blk|white|ign)$/.test(a.id) ? A.val('m.flick') / 5 : 0; return v === 0 ? (A.src.kind !== 'video' && A.moves() ? 1 : 0) : v < 2 ? 1 : 2; };
function setSpeed(i) {
  A.change(S => { for (const k of ['m.cycles', 'm.noise', 'm.flick']) { delete S.keys[k]; delete S.vals[k]; } if (!i) { for (const f of S.fx) for (const p of Z.FX[f.type].params) if (/^(cyc|flick)$/.test(p.id)) { delete S.keys[`f.${f.id}.${p.id}`]; S.vals[`f.${f.id}.${p.id}`] = 0; } return; }
    if (Z.ALGO[S.algo].anim) S.vals['m.cycles'] = i === 1 ? 1 : 3; else { S.vals['m.noise'] = 35; S.vals['m.flick'] = i === 1 ? 6 : 14; }
    for (const f of S.fx) if (f.type === 'grain') S.vals[`f.${f.id}.flick`] = i === 1 ? 6 : 14; });
  A.play(A.moves());
}
A.basicPanel = () => {
  const S = A.S, a = Z.ALGO[S.algo], cell = a.params.find(p => p.id === 'cell'), v = A.src.kind === 'video';
  const fresh = !Object.keys(thumbs).length;
  if (fresh) for (const n in A.PRESETS) thumbs[n] = el('canvas', { width: 100, height: 72 });
  const out = [
    block('Стил', el('div', { className: 'styles' }, ...Object.keys(A.PRESETS).map(n => el('button', { 'aria-pressed': String(S.preset === n), onclick: () => applyStyle(n) }, thumbs[n], el('span', {}, n))))),
    block('Настройка', cell ? slider(cell, `a.${a.id}.cell`, false, 'Едрина') : A.field('Едрина', 'scale', 1, 16), slider(A.defOf('t.bright'), 't.bright', false), slider(A.defOf('t.contrast'), 't.contrast', false)),
    a.ownPalette ? block('Цветове', el('p', { className: 'note' }, 'Този стил печата с четири мастила и запазва цветовете на снимката.')) :
    block('Цветове', el('div', { className: 'pals' }, ...Object.entries(A.PALS).filter(([n]) => n !== 'Сиви стъпки' && n !== 'Осем основни').map(([n, p]) => el('button', { title: n, 'aria-label': 'Палитра ' + n, 'aria-pressed': String(p.join() === S.palette.join()), onclick: () => A.change(s => { s.palette = p.slice(); s.mode = 'lum'; }) }, ...p.map(c => { const i = el('i'); i.style.background = c; return i; })))),
      el('button', { className: 'wide', onclick: () => A.extractPalette(6) }, v ? 'Вземи цветовете от видеото' : 'Вземи цветовете от снимката')),
    block('Ефекти', el('div', { className: 'chips' }, ...Object.entries(FXS).map(([k, n]) => { const f = S.fx.find(q => q.type === k && q.on); return toggle(n, !!f, () => A.change(s => f ? A.dropFx(s, f) : A.addFx(s, k, k === 'grain' ? { flick: speed() * 6 } : {}))); }))),
    block('Движение', el('div', { className: 'seg', role: 'group', 'aria-label': 'Движение' }, ...['Без', 'Бавно', 'Бързо'].map((n, i) => toggle(n, (speed() === i), () => setSpeed(i))))),
  ];
  if (Object.keys(S.keys).length) out.push(el('p', { className: 'note' }, 'Проектът има ключови кадри. Те се запазват и се редактират в разширения режим.'));
  out.push(el('footer', {}, el('button', { className: 'main', id: 'bpng', onclick: () => A.export('png') }, v ? 'Запази кадър' : 'Запази снимка'), A.moves() ? el('button', { className: 'main', id: 'bmp4', onclick: () => A.export('mp4') }, 'Запази видео') : null, el('button', { onclick: A.openExport }, 'Още формати')));
  setTimeout(fillThumbs); return out;
};
})();
