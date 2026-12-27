/* Отваряне на изображения и видео, проекти, палитри */
'use strict';
(() => {
const Z = globalThis.NB, A = Z.app, { el } = A;
/* В програмата: системен прозорец за запис. В браузър: изтегляне. Връща дали файлът е записан. */
A.save = async (blob, name) => {
  if (globalThis.desktop) { const r = await desktop.save(name, await blob.arrayBuffer()); if (r.error) throw Error(r.error); A.lastPath = r.path || ''; return !!r.path; }
  const a = el('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
};
A.stem = () => (A.src.name || 'nipple-boy').replace(/\.[^.]+$/, '');
async function openMedia(blob, name) {
  const kind = blob.type.startsWith('video') || /\.(mp4|mov|webm|m4v)$/i.test(name) ? 'video' : 'image', url = URL.createObjectURL(blob);
  try {
    let e, w, h;
    if (kind === 'video') {
      e = el('video', { muted: true, playsInline: true, preload: 'auto' }); await new Promise((ok, no) => { e.onloadeddata = ok; e.onerror = no; setTimeout(no, 20000); e.src = url; }); w = e.videoWidth; h = e.videoHeight;
      if (!isFinite(e.duration)) { await new Promise(ok => { e.onseeked = ok; e.currentTime = 1e7; }); e.onseeked = null; e.currentTime = 0; } // записи без посочена дължина
      if (!w || !(e.duration > 0)) throw 0;
    } else {
      e = new Image(); e.src = url; await e.decode(); w = e.naturalWidth; h = e.naturalHeight;
      if (!w || !h) { w = h = 1000; } // SVG без размери
    }
    A.play(false); await A.idle(); if (A.src?.url) URL.revokeObjectURL(A.src.url);
    A.src = { el: e, w, h, kind, blob, name, url }; A.T = 0;
    if (kind === 'video') { A.S.dur = e.duration; A.fitTime(A.S); }
    return true;
  } catch { URL.revokeObjectURL(url); A.toast('Браузърът не може да отвори този файл. Опитайте PNG, JPG, WebP или MP4 (H.264).'); return false; }
}
A.take = async f => {
  if (!f || A.busy) return; if (/\.nbpresets$/i.test(f.name)) return A.importPresets(f); if (/\.(nboy|zarno|json)$/i.test(f.name)) return loadProject(f);
  if (await openMedia(f, f.name)) { const n = A.S.preset; if (typeof A.PRESETS[n]?.palette === 'number') A.S.palette = Z.extract(A.sample(72), A.PRESETS[n].palette); A.commit(); A.emit('media'); A.emit('rebuild'); A.seek(0); }
};
A.saveProject = async () => {
  const { src, S } = A, o = { app: 'nipple-boy', state: S, media: null, name: src.name, kind: src.kind };
  if (src.kind === 'image') { const b = src.blob || await new Promise(ok => src.el.toBlob(ok)); o.media = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); }); }
  try { if (!await A.save(new Blob([JSON.stringify(o)], { type: 'application/json' }), A.stem() + '.nboy')) return; } catch (e) { return A.toast('Проектът не е запазен: ' + e.message); }
  A.toast(src.kind === 'video' ? 'Настройките са запазени. Видеото не е вътре: отворете го първо, после заредете проекта.' : 'Проектът е запазен заедно с изображението.');
};
async function loadProject(f) {
  try {
    const o = JSON.parse(await f.text()); if (o.app !== 'nipple-boy' && o.app !== 'zarno') throw 0; const s = A.cleanState(o.state);
    if (typeof o.media === 'string' && o.media.startsWith('data:image/')) { const [h, b] = o.media.split(','), bin = Uint8Array.from(atob(b), c => c.charCodeAt(0)); if (!await openMedia(new Blob([bin], { type: h.slice(5).split(';')[0] }), String(o.name || 'проект'))) return; }
    A.play(false); A.S = A.fitTime(s, A.maxDur()); A.T = 0; A.commit(); A.emit('media'); A.emit('rebuild'); A.seek(0);
    if (o.kind === 'video' && A.src.kind !== 'video') A.toast('Проектът е за видео „' + o.name + '“. Отворете първо него, после проекта.');
  } catch { A.toast('Файлът не е валиден проект.'); }
}
A.extractPalette = n => A.change(S => { S.palette = Z.extract(A.sample(72), n); S.mode = 'rgb'; });
A.savePalette = () => A.save(new Blob([A.S.palette.map(c => c.slice(1)).join('\n') + '\n'], { type: 'text/plain' }), 'палитра.hex');
A.parsePalette = t => (/^GIMP/.test(t) ? [...t.matchAll(/^\s*(\d+)\s+(\d+)\s+(\d+)/gm)].map(m => Z.rgbToHex(m.slice(1).map(Number))) : (t.match(/^\s*#?[0-9a-f]{6}\b/gim) || []).map(x => '#' + x.trim().replace('#', '').toLowerCase())).slice(0, 32);
A.loadPalette = () => { const i = el('input', { type: 'file', accept: '.hex,.txt,.gpl', onchange: async () => { const c = A.parsePalette(await i.files[0].text()); if (c.length < 2) return A.toast('Във файла няма поне два цвята.'); A.change(S => S.palette = c); } }); i.click(); };
})();
