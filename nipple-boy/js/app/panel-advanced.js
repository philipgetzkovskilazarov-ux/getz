/* Разширен режим: всички параметри, подредени в раздели */
'use strict';
(() => {
const Z = globalThis.NB, A = Z.app, { ALGOS, ALGO, FX } = Z, { el, slider, field, pick, opt, change } = A;
let tab = 'Растер', count = 4;
const line = (...c) => el('div', { className: 'line' }, ...c), note = t => el('p', { className: 'note' }, t);
const TABS = {
  'Растер'() {
    const S = A.S, a = ALGO[S.algo], groups = [...new Set(ALGOS.map(x => x.g))], go = id => change(s => { s.algo = id; s.preset = ''; }), step = d => go(ALGOS[(ALGOS.indexOf(a) + d + ALGOS.length) % ALGOS.length].id);
    return [line(pick('Готов стил', [opt('', 'Готов стил…'), ...A.CATS.map(c => el('optgroup', { label: c }, ...(c === 'Моите' ? A.userPresets().map(p => opt('u:' + p.name, p.name)) : Object.keys(A.PRESETS).filter(k => A.PRESETS[k].cat === c).map(k => opt(k, k)))))], '', n => n && change(() => A.S = A.presetState(n, A.S))), el('button', { textContent: '+ Пресет', title: 'Запази сегашния вид като пресет', onclick: A.openPreset })),
      line(pick('Алгоритъм', groups.map(g => el('optgroup', { label: g }, ...ALGOS.filter(x => x.g === g).map(x => opt(x.id, x.n)))), S.algo, go), el('button', { textContent: '‹', 'aria-label': 'Предишен алгоритъм', onclick: () => step(-1) }), el('button', { textContent: '›', 'aria-label': 'Следващ алгоритъм', onclick: () => step(1) })),
      field('Размер на пиксела', 'scale', 1, 32), ...(a.text ? [A.textField()] : []), ...a.params.map(p => slider(p, `a.${a.id}.${p.id}`))];
  },
  'Цвят'() {
    const S = A.S, own = ALGO[S.algo].ownPalette, name = Object.keys(A.PALS).find(k => A.PALS[k].join() === S.palette.join()) || '';
    const pal = own ? [note('Този алгоритъм печата с четири мастила и не използва палитрата.')] : [
      line(pick('Палитра', [opt('', 'Собствена'), ...Object.keys(A.PALS).map(k => opt(k, k))], name, v => v && change(s => s.palette = A.PALS[v].slice()))),
      el('div', { className: 'sw' }, ...S.palette.map((c, i) => el('span', {}, el('input', { type: 'color', value: c, 'aria-label': 'Цвят ' + (i + 1), oninput: e => { A.S.palette[i] = e.target.value; A.emit('draw'); }, onchange: () => change(() => {}) }), S.palette.length > 2 ? el('button', { textContent: '×', 'aria-label': 'Премахни цвят ' + (i + 1), onclick: () => change(s => s.palette.splice(i, 1)) }) : null)), S.palette.length < 32 ? el('button', { textContent: '+', 'aria-label': 'Добави цвят', onclick: () => change(s => s.palette.push('#888888')) }) : null),
      line(pick('Брой цветове', [2,3,4,5,6,8,12,16].map(n => opt(n, n + ' цвята')), count, v => count = +v), el('button', { textContent: 'Извлечи от образа', onclick: () => A.extractPalette(count) })),
      line(el('button', { textContent: 'Запази палитра', onclick: A.savePalette }), el('button', { textContent: 'Зареди палитра', onclick: A.loadPalette })),
      line(pick('Избор на цвят', [opt('lum', 'Цветове по яркост'), opt('rgb', 'Най-близък цвят')], S.mode, v => change(s => s.mode = v))),
      el('div', { className: 'check' }, el('input', { type: 'checkbox', id: 'lin', checked: S.linear, onchange: e => change(s => s.linear = e.target.checked) }), el('label', { htmlFor: 'lin' }, 'Линейна светлина'))];
    return [...pal, el('h2', {}, 'Тонове'), ...A.TONE.map(p => slider(p, 't.' + p.id))];
  },
  'Ефекти'() {
    const S = A.S;
    return [line(pick('Добави ефект', [opt('', 'Добави ефект…'), ...Object.entries(FX).map(([k, f]) => opt(k, f.n))], '', v => v && change(s => A.addFx(s, v)))), S.fx.length ? null : note('Ефектите се прилагат върху растера отгоре надолу. Можете да ги пренареждате.'),
      ...S.fx.map((f, i) => { const F = FX[f.type], mv = d => change(s => { s.fx.splice(i, 1); s.fx.splice(i + d, 0, f); }); return el('div', { className: 'fx' }, el('div', { className: 'top' },
        el('input', { type: 'checkbox', checked: f.on, id: 'fx' + f.id, onchange: e => change(() => f.on = e.target.checked) }), el('label', { htmlFor: 'fx' + f.id }, F.n),
        el('button', { textContent: '↑', disabled: !i, 'aria-label': 'Нагоре: ' + F.n, onclick: () => mv(-1) }), el('button', { textContent: '↓', disabled: i === S.fx.length - 1, 'aria-label': 'Надолу: ' + F.n, onclick: () => mv(1) }), el('button', { textContent: '×', 'aria-label': 'Премахни: ' + F.n, onclick: () => change(s => A.dropFx(s, f)) })),
        ...(f.on ? F.params.map(p => slider(p, `f.${f.id}.${p.id}`)) : [])); })].filter(Boolean);
  },
  'Движение'() { const anim = ALGO[A.S.algo].anim; return [...(anim ? [] : [note('Шарката на този алгоритъм не се движи сама. Използвайте шум с трептене или огъване.')]), ...A.MOVE.filter(p => anim || p.id !== 'cycles').map(p => slider(p, 'm.' + p.id))]; },
  'Изход': () => [field('Най-дълга страна (пиксели)', 'max', 200, 4000, 100), note('Образът не се уголемява над оригиналния си размер.'), field('Случайно число', 'seed', 1, 999), note('Сменя подредбата на случайните елементи.'), line(el('button', { className: 'main', onclick: A.openExport }, 'Експорт'))],
};
A.advancedPanel = () => [el('nav', { role: 'tablist', 'aria-label': 'Раздели' }, ...Object.keys(TABS).map(n => el('button', { role: 'tab', textContent: n, 'aria-selected': String(n === tab), onclick: () => { tab = n; A.emit('rebuild'); A.$('panel').scrollTop = 0; } }))), el('section', { role: 'tabpanel', 'aria-label': tab }, ...TABS[tab]())];
})();
