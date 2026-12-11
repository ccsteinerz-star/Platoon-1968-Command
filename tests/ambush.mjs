// The player's own ambush: a scripted "player" sets the platoon along the kill zone, holds fire, springs it when the column is inside.
// Usage: node tests/ambush.mjs [runs=8] [bot=good|lazy|loud]
//   good: deploys, holds fire, springs on the column.  lazy: stays on the trail.  loud: deploys but fires at first sight.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { card } from '../tools/ambush_card.mjs';
const pack = loadPack();
const runs = Number(process.argv[2] || 8), botName = process.argv[3] || 'good';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

const out = card(pack, runs, botName === 'good' ? 'perfect' : botName);
const avg = (k) => (out.reduce((a, r) => a + (r[k] || 0), 0) / out.length).toFixed(1);
for (const r of out) console.log(`seed ${r.seed}: ${r.outcome.padEnd(10)} US kia=${r.usKIA} down=${r.usDown} wnd=${r.usWounded} | EN down/dead=${r.casualties}/${r.total} esc=${r.escaped} | label ${r.why} (truth ${r.truth}), sprung +${r.sprang}s, rounds wpn ${r.rounds.wpn}`);
console.log('avg: kia', avg('usKIA'), 'down', avg('usDown'), 'wnd', avg('usWounded'), 'enKIA', avg('casualties'), 'esc', avg('escaped'));
if (botName === 'lazy') ok(out.every((r) => r.outcome !== 'running'), 'every run ends (lazy)');
if (botName === 'good') {
  const n = out.length, mean = (k) => out.reduce((a, r) => a + r[k], 0) / n;
  ok(out.filter((r) => r.why === 'ambushed').length >= n * 0.6, `most prepared ambushes are sprung by us before the point man spots anyone (${out.filter((r) => r.why === 'ambushed').length}/${n})`);
  ok(mean('usKIA') <= 3, `a prepared ambush costs fewer than 3 KIA on average (${mean('usKIA').toFixed(1)})`);
  ok(mean('casualties') >= 4, `a well-set ambush kills at least 4 of 24 on average (${mean('casualties').toFixed(1)}; Phase 2 target is 60-80% of the men in the kill zone)`);
  ok(out.filter((r) => r.outcome === 'lt_down').length <= Math.ceil(n * 0.2), 'the LT is rarely down when he sits behind the line');
}
if (process.argv[5] !== 'nosub') {
  // a platoon that moves well away from the trail is never seen: the column walks through and the result is "missed"
  const w = new World({ pack, seed: 5, missionId: 'ambush_set' });
  const p = w.map.trailAt(w.kz.s0 + 25);
  for (const e of w.elements) w.order(e.id, { type: 'move', x: p.x - Math.sin(p.heading) * 90 + (e.units.length % 5), y: p.y + Math.cos(p.heading) * 90, pace: 'fast', route: 'quick', formation: 'file' });
  while (!w.result && w.time < 900) w.step();
  ok(w.result && w.result.outcome === 'missed', 'a platoon far from the trail is not found: column marches through (' + (w.result ? w.result.outcome : 'running') + ')');
  ok(w.column.started && w.enemyUnits.every((e) => e.status === 'gone'), 'the whole column left by its far end');
  // fire discipline "on signal": nobody fires until somebody does
  const v = new World({ pack, seed: 7, missionId: 'ambush_set' }); v.checkEnd = () => {};
  for (const e of v.elements) v.order(e.id, { type: 'firemode', mode: e.id === 'wpn' ? 'hold' : 'signal' });
  while (v.ambush.mode === 'hidden' && v.time < 600) v.step();
  const shots0 = v.usUnits.reduce((a, u) => a + u.shots, 0);
  ok(shots0 === 0, 'on-signal squads held their fire while the column was being sprung (' + shots0 + ' rounds)');
  v.order('wpn', { type: 'firemode', mode: 'free' });
  for (let i = 0; i < 20 * 15; i++) v.step();
  const sq = ['sq1', 'sq2', 'sq3'].map((id) => v.elById[id].units.reduce((a, u) => a + u.shots, 0));
  ok(v.usFiredT > 0 && sq.some((x) => x > 0), 'once the machine guns opened, the rifle squads joined in (' + sq.join('/') + ' rounds)');
}
process.exit(fails ? 1 : 0);
