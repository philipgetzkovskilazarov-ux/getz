/* Възпроизвеждане, превъртане и времева линия с ключови кадри */
'use strict';
(() => {
const Z = globalThis.Zarno, A = Z.app, { clamp } = Z, { $, el } = A;
let last = 0, sel = null;
async function loop() {
  while (A.playing) {
    const now = performance.now(), v = A.src.el;
    if (A.src.kind === 'video') { if (v.ended || v.currentTime >= A.S.dur - .02) { v.currentTime = 0; v.play().catch(() => {}); } A.T = Math.min(v.currentTime, A.S.dur); }
    else A.T = (A.T + (now - last) / 1000) % A.S.dur;
    last = now; A.emit('time'); await A.frame(); await new Promise(requestAnimationFrame);
  }
}
let loops = Promise.resolve();
A.play = on => {
  if (on === A.playing || !A.src) return; A.playing = on; $('play').textContent = on ? 'Пауза' : 'Пусни'; last = performance.now();
  if (A.src.kind === 'video') on ? A.src.el.play().catch(() => {}) : A.src.el.pause();
  if (on) loops = loops.then(loop); else A.seek(A.T);
};
/* Ново превъртане отменя чакането на предишното */
let pending = null;
A.vseek = t => new Promise((ok, no) => {
  const v = A.src.el; pending?.(); let tm;
  const end = f => { clearTimeout(tm); v.removeEventListener('seeked', good); if (pending === good) pending = null; f(); }, good = () => end(ok);
  tm = setTimeout(() => end(() => no(Error('Видеото не отговаря при превъртане.'))), 10000);
  pending = good; v.addEventListener('seeked', good); v.currentTime = clamp(t, 0, Math.max(0, v.duration - .001));
});
let want = null, seeking = null;
A.seek = t => {
  A.T = clamp(t, 0, A.S.dur); A.emit('time');
  if (A.src.kind !== 'video') { A.emit('draw'); return Promise.resolve(); }
  want = A.T;
  return seeking ??= (async () => { try { while (want !== null && !A.playing && !A.busy) { const w = want; want = null; await A.vseek(w); await A.frame(); } } catch (e) { A.toast(e.message); } want = null; seeking = null; })();
};

const name = path => { const m = path.split('.'), l = A.defOf(path).l; return m[0] === 'f' ? `${Z.FX[A.S.fx.find(f => f.id == m[1]).type].n}: ${l}` : l; };
function lanes() {
  const S = A.S; if (sel && !S.keys[sel.path]?.includes(sel.k)) sel = null;
  const list = Object.keys(S.keys).filter(p => A.defOf(p));
  $('rows').replaceChildren(...(list.length ? list.map(path => { const track = el('i'); for (const k of S.keys[path]) {
    const b = el('button', { className: 'key' + (sel?.k === k ? ' sel' : ''), title: `${k.t.toFixed(2)} с: ${+k.v.toFixed(2)}`, 'aria-label': `Ключов кадър ${name(path)}, ${k.t.toFixed(2)} с` });
    b.style.left = k.t / S.dur * 100 + '%'; let moved = false;
    b.onpointerdown = e => { b.setPointerCapture(e.pointerId); moved = false; };
    b.onpointermove = e => { if (!b.hasPointerCapture(e.pointerId)) return; const r = track.getBoundingClientRect(), t = clamp(Math.round((e.clientX - r.left) / r.width * S.dur * S.fps) / S.fps, 0, S.dur); if (Math.abs(t - k.t) < 1e-6) return; moved = true; k.t = t; b.style.left = t / S.dur * 100 + '%'; S.keys[path].sort((a, c) => a.t - c.t); A.emit('draw'); };
    b.onclick = () => { sel = { path, k }; if (moved) { S.keys[path] = S.keys[path].filter(q => q === k || Math.abs(q.t - k.t) >= A.eps()); A.commit(); } else { A.play(false); A.seek(k.t); } lanes(); };
    track.append(b); } return el('div', { className: 'lane' }, el('b', { title: name(path) }, name(path)), track); }) : [el('div', { className: 'empty' }, 'Натиснете ◆ до параметър, за да го раздвижите с ключови кадри.')]));
  $('keytools').hidden = !sel; if (sel) $('ease').value = sel.k.e;
  $('dur').value = +S.dur.toFixed(2); $('fps').value = S.fps; head();
}
function head() { const r = $('ruler'); $('head').style.left = r.offsetLeft + A.T / A.S.dur * r.clientWidth + 'px'; $('head').style.height = $('lanes').scrollHeight + 'px'; $('clock').value = `${A.T.toFixed(1)} / ${A.S.dur.toFixed(1)} с`; }
A.on('rebuild keys', lanes); A.on('time', head); new ResizeObserver(head).observe($('ruler'));

$('play').onclick = () => A.play(!A.playing);
$('ease').onchange = e => { sel.k.e = e.target.value; A.commit(); A.emit('draw'); };
$('delkey').onclick = () => { A.dropKey(sel.path, sel.k); sel = null; A.commit(); A.emit('keys'); A.emit('time'); A.emit('draw'); };
$('ruler').onpointerdown = e => { A.play(false); const r = $('ruler'); r.setPointerCapture(e.pointerId); const go = q => { const b = r.getBoundingClientRect(); A.seek(Math.round(clamp((q.clientX - b.left) / b.width, 0, 1) * A.S.dur * A.S.fps) / A.S.fps); }; go(e); r.onpointermove = go; r.onpointerup = r.onpointercancel = () => r.onpointermove = null; };
$('dur').onchange = e => { A.S.dur = clamp(+e.target.value || 1, .2, A.maxDur()); A.fitTime(A.S); A.commit(); lanes(); A.seek(Math.min(A.T, A.S.dur)); };
$('fps').onchange = e => { A.S.fps = clamp(Math.round(+e.target.value) || 24, 1, 60); A.commit(); lanes(); };
})();
