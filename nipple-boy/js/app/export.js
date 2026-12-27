/* Експорт: PNG, JPG, SVG, MP4, PNG поредица */
'use strict';
(() => {
const Z = globalThis.NB, A = Z.app, { clamp } = Z, { $, el } = A;
const blobOf = (cv, type, q) => new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(Error('Кадърът е твърде голям за браузъра.')), type, q));
const CRC = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
function zip(files) {
  const out = [], cen = []; let off = 0;
  for (const [name, data] of files) {
    const nm = new TextEncoder().encode(name); let c = ~0; for (let i = 0; i < data.length; i++) c = CRC[(c ^ data[i]) & 255] ^ c >>> 8; c = ~c >>> 0;
    const h = new DataView(new ArrayBuffer(26)); h.setUint16(0, 20, true); h.setUint16(2, 0x800, true); h.setUint16(8, 33, true); h.setUint32(10, c, true); h.setUint32(14, data.length, true); h.setUint32(18, data.length, true); h.setUint16(22, nm.length, true);
    out.push(new Uint8Array([80,75,3,4]), h.buffer, nm, data);
    const t = new DataView(new ArrayBuffer(14)); t.setUint32(10, off, true);
    cen.push(new Uint8Array([80,75,1,2,20,0]), h.buffer, t.buffer, nm); off += 30 + nm.length + data.length;
  }
  const cs = cen.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return new Blob([...out, ...cen, e.buffer], { type: 'application/zip' });
}
let stop = false; const NO = 'Записът е отказан.';
A.asciiText = async () => (await A.runMain({ ...A.job(A.T), index: true })).text;
A.copyText = async () => { try { if (A.src.kind === 'video') A.play(false); await A.idle(); await navigator.clipboard.writeText(await A.asciiText()); A.toast('Текстът е копиран. Поставете го с равноширок шрифт.'); } catch (e) { A.toast('Копирането не успя: ' + e.message); } };
/* Няколко кадъра се смятат едновременно, но се подават по ред */
async function eachFrame(f) {
  const n = Math.max(1, Math.round(A.S.dur * A.S.fps)), cv = el('canvas'), N = clamp((navigator.hardwareConcurrency || 2) - 1, 1, 4), pool = Array.from({ length: N }, A.makeWorker), q = []; let done = 0;
  const next = async () => { A.put(cv, await q.shift()); await f(cv, done, n); $('prog').value = ++done / n; $('progt').textContent = `Кадър ${done} от ${n}`; };
  try {
    for (let i = 0; i < n; i++) {
      if (stop) throw Error('stop'); const t = i / A.S.fps; if (A.src.kind === 'video') await A.vseek(t + A.eps() / 2);
      const p = pool[i % N].run(A.job(t)); p.catch(() => {}); q.push(p); if (q.length >= N) await next(); await new Promise(r => setTimeout(r));
    }
    while (q.length) { if (stop) throw Error('stop'); await next(); }
  } finally { pool.forEach(w => w.end()); }
}
async function mp4() {
  const z = A.size(), W = z.W & ~1, H = z.H & ~1, fps = A.S.fps;
  if (!globalThis.VideoEncoder) throw Error('Този браузър не може да записва MP4. Използвайте Chrome или Edge, или изнесете PNG поредица.');
  const conf = { width: W, height: H, bitrate: Math.round(clamp(W * H * fps * .35, 4e6, 8e7)), framerate: fps }; let ok;
  for (const [codec, m] of [['avc1.640033', 'avc'], ['avc1.4d0033', 'avc'], ['avc1.420033', 'avc'], ['vp09.00.51.08', 'vp9']]) { const c = { ...conf, codec, ...(m === 'avc' && { avc: { format: 'avc' } }) }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) { ok = [c, m]; break; } } catch {} }
  if (!ok) throw Error('Браузърът не поддържа видео с този размер. Намалете размера или изнесете PNG поредица.');
  const mux = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: ok[1], width: W, height: H, frameRate: fps }, fastStart: 'in-memory' });
  let err; const enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: e => err = e }); enc.configure(ok[0]);
  try {
    await eachFrame(async (cv, i) => { if (err) throw err; const fr = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps), visibleRect: { x: 0, y: 0, width: W, height: H } }); enc.encode(fr, { keyFrame: i % (fps * 2) === 0 }); fr.close(); while (!err && enc.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 5)); });
    await enc.flush(); if (err) throw err; mux.finalize();
  } finally { if (enc.state !== 'closed') enc.close(); }
  if (!await A.save(new Blob([mux.target.buffer], { type: 'video/mp4' }), A.stem() + '.mp4')) return NO;
  return ok[1] === 'vp9' ? 'Готово. Видеото е с кодек VP9, защото браузърът няма H.264. Някои програми може да не го отворят.' : 'Видеото е запазено.';
}
A.export = async x => {
  if (A.busy) return; const at = A.T; A.play(false); A.busy = true; globalThis.desktop?.busy(true); stop = false; if (!$('exp').open) $('exp').showModal();
  $('expopts').hidden = true; $('exprun').hidden = false; $('prog').value = 0; $('progt').textContent = 'Подготовка…'; let msg = 'Файлът е запазен.', done = true; const put = async (b, n) => { done = await A.save(b, n); };
  try {
    await A.idle(); if (A.src.kind === 'video' && /^(png|jpg|svg|txt)/.test(x)) await A.vseek(at);
    if (x === 'png' || x === 'jpg') { let o = el('canvas'); A.put(o, await A.runMain(A.job(at))); if (x === 'jpg') { const c = o; o = el('canvas', { width: c.width, height: c.height }); const q = o.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, o.width, o.height); q.drawImage(c, 0, 0); } await put(await blobOf(o, x === 'png' ? 'image/png' : 'image/jpeg', .95), A.stem() + '.' + x); }
    else if (x.startsWith('svg')) { const j = A.job(at), r = await A.runMain({ ...j, index: true }); await put(new Blob([Z.toSVG(r, j.gw, j.gh, A.S.scale, x === 'svgk')], { type: 'image/svg+xml' }), A.stem() + '.svg'); }
    else if (x === 'txt') { const t = await A.asciiText(); if (!t) throw Error('Текст има само при ASCII стиловете.'); await put(new Blob(['\ufeff' + t], { type: 'text/plain;charset=utf-8' }), A.stem() + '.txt'); }
    else if (x === 'mp4') msg = await mp4();
    else { const fs = []; await eachFrame(async (cv, i) => fs.push([`кадър_${String(i + 1).padStart(5, '0')}.png`, new Uint8Array(await (await blobOf(cv, 'image/png')).arrayBuffer())])); await put(zip(fs), A.stem() + '-кадри.zip'); }
    if (!done) msg = NO;
  } catch (e) { msg = e.message === 'stop' ? 'Експортът е спрян.' : 'Експортът не успя: ' + (e.message || e); }
  A.busy = false; globalThis.desktop?.busy(false); $('expopts').hidden = false; $('exprun').hidden = true; $('exp').close(); A.toast(msg); A.seek(at);
};
$('xcopy').onclick = () => { $('exp').close(); A.copyText(); }; $('xclose').onclick = () => $('exp').close(); $('xcancel').onclick = () => stop = true;
$('exp').oncancel = e => { if (A.busy) { e.preventDefault(); stop = true; } };
document.querySelectorAll('[data-x]').forEach(b => b.onclick = () => A.export(b.dataset.x));
A.openExport = () => { A.play(false); for (const b of document.querySelectorAll('.txtonly')) b.hidden = Z.ALGO[A.S.algo].kind !== 'ascii'; $('exp').showModal(); };
})();
