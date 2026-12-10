// The player's own ambush: a scripted "player" sets the platoon along the kill zone, holds fire, springs it when the column is inside.
// Usage: node tests/ambush.mjs [runs=8] [bot=good|lazy|loud]
//   good: deploys, holds fire, springs on the column.  lazy: stays on the trail.  loud: deploys but fires at first sight.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { isActive } from '../src/sim/units.js';
const pack = loadPack();
const runs = Number(process.argv[2] || 8), botName = process.argv[3] || 'good';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

function deploy(w) {
  const kz = w.kz, side = 1, off = 11;
  const at = (s, o = off) => { const p = w.map.trailAt(s); return { x: p.x - Math.sin(p.heading) * side * o, y: p.y + Math.cos(p.heading) * side * o }; };
  const plan = { sq1: kz.s0 + 44, wpn: kz.s0 + 30, hq: kz.s0 + 22, sq2: kz.s0 + 14, sq3: kz.s0 + 4 };
  for (const [id, s] of Object.entries(plan)) {
    const p = at(s, id === 'hq' ? 22 : off); // the LT and his RTO sit behind the line
    w.order(id, { type: 'firemode', mode: id === 'wpn' ? 'hold' : 'signal' }); // the machine guns open first, the rest join in
    w.order(id, { type: 'move', x: p.x, y: p.y, pace: 'normal', route: 'quick', formation: 'line' });
    w.order(id, { type: 'hold' }, true);
  }
}
function bot(w, st) {
  if (botName === 'lazy') return;
  if (!st.deployed) { st.deployed = true; deploy(w); }
  if (st.sprung || !w.column || !w.column.started) return;
  if (!st.logged && w.ambush.mode !== 'hidden') { st.logged = 1; st.spotDist = Math.min(...w.enemyUnits.flatMap((e) => w.usUnits.filter(isActive).map((f) => Math.hypot(e.x - f.x, e.y - f.y)))); }
  const kz = w.kz, mid = w.map.trailAt((kz.s0 + kz.s1) / 2);
  const inZone = w.enemyUnits.filter((e) => isActive(e) && Math.hypot(e.x - mid.x, e.y - mid.y) < 22).length;
  const close = w.enemyUnits.some((e) => isActive(e) && w.usUnits.some((f) => isActive(f) && Math.hypot(e.x - f.x, e.y - f.y) < 15));
  if (botName === 'good' ? close || inZone >= 4 || w.ambush.mode !== 'hidden' : inZone >= 1) { st.sprung = w.time; w.order('wpn', { type: 'firemode', mode: 'free' }); for (const e of w.elements) if (e.id !== 'wpn') w.order(e.id, { type: 'firemode', mode: 'signal' }); }
}
const out = [];
for (let s = 1; s <= runs; s++) {
  const w = new World({ pack, seed: s * 31, missionId: 'ambush_set' });
  const st = {};
  while (!w.result && w.time < 900) { w.step(); if (w.tick % 10 === 0) bot(w, st); }
  const r = w.result || w.summary();
  out.push({ s, outcome: w.result ? w.result.outcome : 'running', ...r, why: w.ambush.why, sprung: st.sprung, spotDist: st.spotDist });
}
const avg = (k) => (out.reduce((a, r) => a + (r[k] || 0), 0) / out.length).toFixed(1);
for (const r of out) console.log(`seed ${r.s}: ${r.outcome.padEnd(10)} t=${String(r.time).padStart(4)} US kia=${r.usKIA} down=${r.usDown} wnd=${r.usWounded} | EN dead/down=${r.enemyKIA}/${r.enemyTotal} esc=${r.enemyEscaped} | rounds us=${r.usRounds} en=${r.enemyRounds} (${r.why}, sprung ${r.sprung ? r.sprung.toFixed(0) : '-'}, nearest ${r.spotDist ? r.spotDist.toFixed(0) : '-'} m)`);
console.log('avg: t', avg('time'), 'kia', avg('usKIA'), 'down', avg('usDown'), 'wnd', avg('usWounded'), 'enKIA', avg('enemyKIA'), 'esc', avg('enemyEscaped'));
console.log('outcomes', Object.entries(out.reduce((a, r) => (a[r.outcome] = (a[r.outcome] || 0) + 1, a), {})).map(([k, v]) => k + ':' + v).join(' '));
if (botName === 'lazy') ok(out.every((r) => r.outcome !== 'running'), 'every run ends (lazy)');
if (botName === 'good') {
  const n = out.length, mean = (k) => out.reduce((a, r) => a + r[k], 0) / n;
  ok(out.filter((r) => r.why === 'ambushed').length >= n * 0.6, `most prepared ambushes are sprung by us before the point man spots anyone (${out.filter((r) => r.why === 'ambushed').length}/${n})`);
  ok(mean('usKIA') <= 3, `a prepared ambush costs fewer than 3 KIA on average (${mean('usKIA').toFixed(1)})`);
  ok(mean('enemyKIA') >= 1.5, `the kill zone kills at least 1.5 on average (was 3 while the enemy shot each other; see ROADMAP: ambush yield) (${mean('enemyKIA').toFixed(1)})`);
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
