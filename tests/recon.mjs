// Recon: watch the column pass unseen (end.observe). Quiet platoon = success; firing first = compromised.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
ok(pack.company.tasks.some((t) => t.mission === 'recon_post'), 'company offers a recon tasking');
function deploy(w) {
  const kz = w.kz, off = 32;
  const at = (s, o = off) => { const p = w.map.trailAt(s); return { x: p.x - Math.sin(p.heading) * o, y: p.y + Math.cos(p.heading) * o }; };
  const plan = { sq1: kz.s0 + 44, wpn: kz.s0 + 30, hq: kz.s0 + 22, sq2: kz.s0 + 14, sq3: kz.s0 + 4 };
  for (const [id, sp] of Object.entries(plan)) { const p = at(sp, id === 'hq' ? 24 : off); w.order(id, { type: 'firemode', mode: 'hold' }); w.order(id, { type: 'move', x: p.x, y: p.y, pace: 'normal', route: 'quick', formation: 'line' }); w.order(id, { type: 'hold' }, true); }
}
const quiet = {}, loud = {}; let counted = 0;
for (let s = 1; s <= 8; s++) {
  const w = new World({ pack, seed: s * 11, missionId: 'recon_post' });
  deploy(w);
  while (!w.result && w.time < 900) w.step();
  quiet[w.result.outcome] = (quiet[w.result.outcome] || 0) + 1;
  if (w.result.outcome === 'observed') counted += w.result.observed;
  const x = new World({ pack, seed: s * 11, missionId: 'recon_post' }); deploy(x);
  let fired = false;
  while (!x.result && x.time < 900) { x.step(); if (!fired && x.column && x.time > x.column.delay + 25) { fired = true; for (const e of x.elements) x.order(e.id, { type: 'firemode', mode: 'free' }); } }
  loud[x.result.outcome] = (loud[x.result.outcome] || 0) + 1;
}
console.log('quiet', JSON.stringify(quiet), 'loud', JSON.stringify(loud));
ok(counted > 0, `the platoon counted men of the column (${counted})`);
ok((quiet.observed || 0) >= 2, `a quiet platoon sometimes gets its count (${quiet.observed || 0}/8)`);
ok((loud.compromised || 0) + (loud.observed || 0) + (loud.lt_down || 0) + (loud.ineffective || 0) + (loud.held || 0) === 8, 'every run ends');
ok(!loud.held, 'a recon that turns into a fight is never scored as a won ambush');
// campaign: observed adds standing
const c = Campaign.fresh(4); c.task(pack); const s0 = c.d.meters.standing;
c.apply(pack, { outcome: 'observed', men: [], contact: false, usKIA: 0, usDown: 0, observed: 12, enemyTotal: 16 }, 'Recon');
ok(c.d.meters.standing > s0, `a completed recon raises standing (${s0} -> ${c.d.meters.standing})`);
process.exit(fails ? 1 : 0);
