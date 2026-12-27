/* NIPPLE BOY — един кадър от край до край. Върви еднакво в страницата, във фонова нишка и в тестовете. */
(globalThis.PARTS ??= []).push(function (G) {
'use strict';
const Z = G.NB;
/* job: { data, gw, gh, opt, cell, fx: [{ type, p, c }], index } */
Z.runJob = job => {
  const r = Z.dither(job.data, job.gw, job.gh, job.opt);
  if (job.index) return r;
  const W = job.gw * job.cell, H = job.gh * job.cell, d = Z.expand(r, job.gw, job.gh, job.cell);
  for (const f of job.fx) Z.FX[f.type].f(d, W, H, f.p, f.c);
  return { d, W, H };
};
});
globalThis.PARTS.at(-1)(globalThis);
