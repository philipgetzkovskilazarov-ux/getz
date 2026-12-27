/* NIPPLE BOY — собствени пресети: пазят се на този компютър, могат да се изнасят и внасят като файл */
'use strict';
(() => {
const A = globalThis.NB.app, { $, el } = A, KEY = 'nb-presets';
let list = [];
const clean = p => { const name = String(p?.name ?? '').trim().slice(0, 40); if (!name) throw Error('без име'); const state = A.cleanState(p.state); state.preset = ''; return { name, state }; };
const read = () => { try { const j = JSON.parse(localStorage.getItem(KEY) || '[]'); return (Array.isArray(j) ? j : []).flatMap(p => { try { return [clean(p)]; } catch { return []; } }); } catch { return []; } };
const write = next => { try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { A.toast('Пресетът не можа да се запише: няма място или достъп до диска.'); return false; } list = next; A.emit('presets'); A.emit('rebuild'); return true; };
list = read();
A.userPresets = () => list;
/* Пресетът не сменя размера, дължината и кадрите в секунда; ключовите кадри се разтеглят към новата дължина */
A.userState = (id, o) => { const s = structuredClone(list.find(p => 'u:' + p.name === id).state), k = o.dur / s.dur; for (const q of Object.values(s.keys)) q.forEach(x => x.t *= k); return Object.assign(s, { max: o.max, fps: o.fps, dur: o.dur, preset: id }); };
A.savePreset = name => { name = name.trim().slice(0, 40); const p = clean({ name, state: structuredClone(A.S) }); const i = list.findIndex(x => x.name === name), next = list.slice(); i < 0 ? next.push(p) : next[i] = p; A.S.preset = 'u:' + name; if (!write(next)) { A.S.preset = ''; return false; } A.commit(); return true; };
A.deletePreset = name => { if (A.S.preset === 'u:' + name) A.S.preset = ''; write(list.filter(p => p.name !== name)); };
A.exportPresets = async () => { if (!list.length) return A.toast('Още нямате запазени пресети.'); if (await A.save(new Blob([JSON.stringify({ app: 'nipple-boy-presets', presets: list })], { type: 'application/json' }), 'мои-пресети.nbpresets')) A.toast('Пресетите са изнесени.'); };
A.importPresets = async f => {
  try { const j = JSON.parse(await f.text()); if (j.app !== 'nipple-boy-presets' || !Array.isArray(j.presets)) throw 0; const add = j.presets.map(clean), next = list.slice(); let n = 0; for (const p of add) { let name = p.name, i = 2; while (next.some(x => x.name === name)) name = `${p.name.slice(0, 34)} (${i++})`; next.push({ ...p, name }); n++; } if (write(next)) A.toast(`Внесени пресети: ${n}.`); }
  catch { A.toast('Файлът не съдържа валидни пресети.'); }
};
const d = $('pdlg'), nm = $('pname'), exists = () => list.some(p => p.name === nm.value.trim());
const label = () => { $('pok').disabled = !nm.value.trim(); $('pok').textContent = exists() ? 'Презапиши' : 'Запази'; };
A.openPreset = () => { A.play(false); nm.value = A.S.preset.startsWith('u:') ? A.S.preset.slice(2) : ''; label(); d.showModal(); nm.focus(); nm.select(); };
nm.oninput = label; $('pcancel').onclick = () => d.close();
$('pform').onsubmit = e => { e.preventDefault(); if (!nm.value.trim()) return; const n = nm.value.trim(); if (A.savePreset(n)) { d.close(); A.showCat?.('Моите'); A.toast(`Пресетът „${n}“ е запазен.`); } };
A.pickPresets = () => $('prefile').click(); $('prefile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) A.importPresets(f); };
})();
