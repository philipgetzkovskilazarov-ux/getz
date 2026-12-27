/* Рендер: взима кадър от източника, праща го на фонова нишка и показва резултата */
'use strict';
(() => {
const Z = globalThis.NB, A = Z.app, $ = id => document.getElementById(id), { clamp } = Z;

/* ---------- Фонови нишки. Ако браузърът ги откаже, сметките остават в страницата. ---------- */
function makeWorker() {
  let w, n = 0; const wait = new Map();
  const local = j => new Promise((ok, no) => setTimeout(() => { try { ok(Z.runJob(j)); } catch (e) { no(e); } }));
  const fail = () => { w = null; for (const p of wait.values()) p.no(Error('Фоновата нишка спря. Опитайте отново.')); wait.clear(); };
  try {
    const code = `[${globalThis.PARTS.map(String).join(',')}].forEach(f=>f(self));onmessage=e=>{const{id,job}=e.data;try{const r=self.NB.runJob(job);postMessage({id,r},r.d?[r.d.buffer]:[r.idx.buffer])}catch(x){postMessage({id,err:x.message})}}`;
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })); w = new Worker(url);
    w.onmessage = ({ data }) => { const p = wait.get(data.id); wait.delete(data.id); data.err ? p?.no(Error(data.err)) : p?.ok(data.r); };
    w.onerror = fail;
  } catch { w = null; }
  return { run: j => w ? new Promise((ok, no) => { wait.set(++n, { ok, no }); w.postMessage({ id: n, job: j }, [j.data.buffer]); }) : local(j), end: () => w?.terminate() };
}
A.makeWorker = makeWorker;
const main = makeWorker(), side = makeWorker();

/* ---------- Подготовка на задача ---------- */
const gc = document.createElement('canvas'), gx = gc.getContext('2d', { willReadFrequently: true });
const grab = (w, h) => { if (gc.width !== w || gc.height !== h) { gc.width = w; gc.height = h; } gx.imageSmoothingQuality = 'high'; gx.clearRect(0, 0, w, h); gx.drawImage(A.src.el, 0, 0, w, h); return gx.getImageData(0, 0, w, h).data; };
A.sample = n => grab(n, n);
A.grid = (s = A.S) => { const { w, h } = A.src, r = Math.min(1, s.max / Math.max(w, h)); const a = Z.ALGO[s.algo], snap = (v, c) => c ? Math.max(1, Math.floor(v / c)) * c : Math.max(2, v); // при ASCII: само цели знаци
  return { gw: snap(Math.round(w * r / s.scale), a.cw), gh: snap(Math.round(h * r / s.scale), a.ch) }; };
A.job = (t, cell = A.S.scale, s = A.S) => {
  const { gw, gh } = A.grid(s), a = Z.ALGO[s.algo], m = A.group(A.MOVE, 'm.', t, s), u = t / s.dur;
  return { data: grab(gw, gh), gw, gh, cell,
    opt: { algo: s.algo, p: A.group(a.params, `a.${s.algo}.`, t, s), palette: s.palette.map(Z.hexToRgb), text: s.text, mode: s.mode, linear: s.linear, tone: A.group(A.TONE, 't.', t, s), seed: s.seed, phase: Math.round(m.cycles) * u, noise: m.noise, frame: Math.floor(t * m.flick + 1e-6), warp: m.wamp > 0 && { amp: m.wamp, period: m.wper, ph: Math.round(m.wcyc) * u } },
    fx: s.fx.filter(f => f.on).map(f => ({ type: f.type, p: A.group(Z.FX[f.type].params, `f.${f.id}.`, t, s), c: { k: cell / s.scale, t: u, sec: t, seed: s.seed + f.id } })) };
};
A.put = (cv, r) => { if (cv.width !== r.W || cv.height !== r.H) { cv.width = r.W; cv.height = r.H; } cv.getContext('2d').putImageData(new ImageData(r.d, r.W, r.H), 0, 0); };
A.runMain = main.run;
/* Миниатюра на стил върху текущия образ */
A.thumb = async (cv, name) => { const s = A.presetState(name, { ...A.S, max: 264 }); if (Z.ALGO[s.algo].cw) s.max = 320; s.scale = Math.max(1, Math.round(s.scale * .6)); for (const k in s.vals) if (/\.(cell|period)$/.test(k)) s.vals[k] *= .7; if (s.vals['a.waves.wl']) s.vals['a.waves.wl'] = 60; A.put(cv, await side.run(A.job(.4, s.scale, s))); };

/* ---------- Преглед. Докато един кадър се смята, се помни само последната заявка. ---------- */
const view = $('view'); let running = null, dirty = false, zoom = 'fit', orig = false;
A.size = () => { const g = A.grid(); return { W: g.gw * A.S.scale, H: g.gh * A.S.scale, ...g }; };
async function paint() {
  const t0 = performance.now(), { W, H, gw, gh } = A.size();
  if (orig) { view.width = W; view.height = H; view.getContext('2d').drawImage(A.src.el, 0, 0, W, H); }
  else { const r = await main.run(A.job(A.T, clamp(Math.floor((A.playing ? 800 : 1400) / Math.max(gw, gh)), 1, A.S.scale))); if (!orig) A.put(view, r); }
  layout(); const a = Z.ALGO[A.S.algo]; $('info').value = `${W}×${H} | ${a.cw ? `${gw / a.cw}×${gh / a.ch} знака` : `растер ${gw}×${gh}`} | ${Math.round(performance.now() - t0)} ms`;
}
function layout() {
  if (!A.src) return; const { W, H } = A.size(), st = $('stage'), z = zoom === 'fit' ? Math.min((st.clientWidth - 40) / W, (st.clientHeight - 40) / H) : zoom;
  view.style.width = W * z + 'px'; view.style.height = H * z + 'px'; view.style.imageRendering = W * z >= view.width ? 'pixelated' : 'auto';
}
A.frame = () => {
  if (A.busy || !A.src) return Promise.resolve();
  if (running) { dirty = true; return running; }
  return running = (async () => { do { dirty = false; try { await paint(); } catch (e) { A.toast(e.message); } } while (dirty && !A.busy); running = null; })();
};
A.idle = () => running || Promise.resolve();
let asked = false;
A.on('draw', () => { if (!asked) { asked = true; requestAnimationFrame(() => { asked = false; A.frame(); }); } });
A.setZoom = z => { zoom = z; layout(); }; A.showOrig = v => { if (orig !== v) { orig = v; A.emit('draw'); } };
new ResizeObserver(layout).observe($('stage'));
})();
