// Generated missions: varied, deterministic, valid, and they run.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const G = pack.gen;
ok(pack.company.tasks.every((t) => G.vary[t.id]), 'every company task has a generator entry');
ok(G.sources.every((s) => s.rel.length && s.tasks.length), 'every intel source has reliabilities and tasks');
const gen = (seed, day, heat = 0.4) => { const c = Campaign.fresh(seed); c.d.day = day; c.d.intensity = heat; c.d.task = null; return c.task(pack); };
const a = gen(7, 3), b = gen(7, 3);
ok(JSON.stringify(a) === JSON.stringify(b), 'the same seed and day give the same mission');
const sigs = new Set(); for (let d = 0; d < 30; d++) { const t = gen(7, d); if (t.kind === 'detail') continue; sigs.add(t.id + '|' + JSON.stringify(t.override.enemy && t.override.enemy.strength) + '|' + (t.intel && t.intel.grid)); }
ok(sigs.size >= 20, `thirty days give ${sigs.size} different missions`);
// hotter area, stronger enemy
let hot = 0, cold = 0, nh = 0, nc = 0; for (let d = 0; d < 300; d++) { const h = gen(3, d, 0.8), c = gen(3, d, 0.15); if (h.id === 'patrol' || h.id === 'bunkers') { hot += h.override.enemy.strength; nh++; } if (c.id === 'patrol' || c.id === 'bunkers') { cold += c.override.enemy.strength; nc++; } }
ok(nh > 4 && nc > 4 && hot / nh > cold / nc, `a hot area sends stronger enemy (${(hot / nh).toFixed(2)} vs ${(cold / nc).toFixed(2)})`);
ok(gen(3, 5).override.brief.includes('Intelligence:') && !/\{dir\}/.test(gen(3, 5).order), 'the brief carries the intel line and no template holes');
// ambush strength is left alone (settled balance)
ok([...Array(20).keys()].map((d) => gen(2, d)).filter((t) => t.id === 'ambush').every((t) => !t.override.enemy), 'the ambush task keeps its tuned enemy');
// every generated task runs headless without errors or NaN
let bad = 0;
for (let d = 0; d < 28; d++) {
  const c = Campaign.fresh(40 + d); c.d.day = d; c.d.intensity = 0.2 + (d % 7) * 0.1; c.d.task = null; const t = c.task(pack);
  const w = new World({ pack, seed: d + 1, missionId: t.mission, roster: c.rosterView(), task: t });
  for (let i = 0; i < 1200; i++) w.step();
  if (w.usUnits.some((u) => !Number.isFinite(u.x) || !Number.isFinite(u.y) || !Number.isFinite(u.hp))) bad++;
}
ok(bad === 0, 'generated missions run without bad numbers');
console.log(fails ? `${fails} FAILED` : 'all generator tests passed'); process.exit(fails ? 1 : 0);
