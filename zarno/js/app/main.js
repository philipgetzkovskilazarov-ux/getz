/* Стартиране, избор на режим, команди и клавиши */
'use strict';
(() => {
const Z = globalThis.Zarno, A = Z.app, { $ } = A;
let mode = 'basic'; try { if (localStorage.getItem('zarno-mode') === 'advanced') mode = 'advanced'; } catch {}
A.on('rebuild', () => {
  const p = $('panel'), y = p.scrollTop, f = document.activeElement, i = p.contains(f) ? [...p.querySelectorAll('button,input,select')].indexOf(f) : -1;
  A.clearSyncs(); p.replaceChildren(...(mode === 'basic' ? A.basicPanel() : A.advancedPanel())); p.scrollTop = y;
  if (i >= 0) p.querySelectorAll('button,input,select')[i]?.focus({ preventScroll: true }); // фокусът остава на място за работа с клавиатура
  $('play').hidden = $('clock').hidden = mode === 'basic' && !A.moves(); if ($('play').hidden) A.play(false);
});
function setMode(m) { mode = m; document.body.dataset.mode = m; for (const k of ['basic', 'advanced']) $('m-' + k).setAttribute('aria-pressed', String(k === m)); try { localStorage.setItem('zarno-mode', m); } catch {} $('panel').scrollTop = 0; A.emit('rebuild'); }
for (const k of ['basic', 'advanced']) $('m-' + k).onclick = () => setMode(k);

$('open').onclick = () => $('file').click(); $('loadP').onclick = () => $('pfile').click(); $('saveP').onclick = A.saveProject; $('export').onclick = A.openExport;
for (const i of ['file', 'pfile']) $(i).onchange = e => { A.take(e.target.files[0]); e.target.value = ''; };
$('undo').onclick = () => A.travel(-1); $('redo').onclick = () => A.travel(1);
const hist = () => { $('undo').disabled = !A.canUndo(); $('redo').disabled = !A.canRedo(); }; A.on('history', hist);
const zooms = { zfit: 'fit', z1: 1, z2: 2 }; for (const k in zooms) $(k).onclick = () => { A.setZoom(zooms[k]); for (const q in zooms) $(q).setAttribute('aria-pressed', String(q === k)); };
const o = $('orig'), off = () => A.showOrig(false); o.onpointerdown = () => A.showOrig(true); o.onpointerup = o.onpointerleave = o.onpointercancel = o.onblur = o.onkeyup = off; o.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') A.showOrig(true); }; o.oncontextmenu = e => e.preventDefault();
addEventListener('keydown', e => {
  if (A.busy || $('exp').open) return; const f = /INPUT|SELECT|BUTTON/.test(e.target.tagName);
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); A.travel(e.shiftKey ? 1 : -1); }
  else if (!f && e.code === 'Space' && !$('play').hidden) { e.preventDefault(); A.play(!A.playing); }
  else if (!f && /^Arrow(Left|Right)$/.test(e.code) && mode === 'advanced') { e.preventDefault(); A.play(false); A.seek(A.T + (e.code === 'ArrowLeft' ? -1 : 1) / A.S.fps); }
});
let dz = 0; const drop = v => { dz = v; $('drop').hidden = v <= 0; };
addEventListener('dragenter', e => { e.preventDefault(); drop(dz + 1); }); addEventListener('dragleave', () => drop(Math.max(0, dz - 1))); addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); drop(0); A.take(e.dataTransfer.files[0]); }); addEventListener('paste', e => { const f = e.clipboardData.files[0]; if (f) A.take(f); });

const c = A.demo(); A.src = { el: c, w: c.width, h: c.height, kind: 'image', name: 'пример' };
A.decorate(); document.fonts.load('24px Pix', 'ЗЪРНО').then(A.decorate, () => {});
hist(); setMode(mode); A.emit('draw');
})();
