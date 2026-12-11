// The Slice sequence: a mortar attack within about two days of setting up a firebase, then night attacks; night sight and flares.
import { loadPack } from './loadpack.mjs';
import { Campaign } from '../src/sim/campaign.js';
import { World } from '../src/sim/world.js';
import { scan } from '../src/sim/perception.js';
import { visionRanges } from '../src/sim/visibility.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (seed) => { const c = Campaign.fresh(seed); c.setLt(pack, { name: 'Test Man', hometown: 'Dayton, Ohio', commission: pack.lt.commissions[0].id, prior: pack.lt.priors[0].id, strengths: pack.lt.strengths.slice(0, 2).map((x) => x.id), flaws: [pack.lt.flaws[0].id], statement: 'x' }); c.endArrival(pack); c.seedRoster(pack, World); const n = []; c.moveForward(pack, n); return c; };
// 1. the mortar attack comes on day 1 or 2 at a new firebase, once
let days = [], man = 0, dmg = 0, quiet = 0;
for (let s = 1; s <= 40; s++) {
  const c = mk(s); const f = c.d.fb; const all = []; let md = null;
  for (let i = 0; i < 6; i++) { const n = c.endDay(pack); all.push(...n); if (md === null && n.some((x) => /Mortars\.|mortars hit the hill/.test(x))) md = c.d.cal - f.since; c.d.pending = false; c.d.task = null; }
  days.push(md); man += all.filter((x) => /Man down!/.test(x)).length; dmg += all.filter((x) => /Part of it will have to be built again/.test(x)).length;
  quiet += all.filter((x) => /mortars hit the hill/.test(x)).length;
  if (all.filter((x) => /Mortars\.|mortars hit the hill/.test(x)).length !== 1) { ok(false, 'exactly one mortar attack per site (seed ' + s + ')'); break; }
}
ok(days.every((d) => d === 1 || d === 2), 'the mortar attack lands one or two days after arrival (' + [...new Set(days)].join(', ') + ')');
ok(man > 0, `sometimes someone is hit, and the log says "Man down!" (${man} in 40 firebases)`);
ok(quiet > 0 && quiet < 40, `sometimes nobody is hurt (${quiet} of 40)`);
// the mortar attack hurts what was built
{ const c = mk(3); c.d.fb.built.wire = 60; c.d.fb.built.bunkers = 80; let lost = false; const w0 = c.d.fb.built.wire + c.d.fb.built.bunkers; for (let s = 3; s < 30 && !lost; s++) { const q = mk(s); q.d.fb.built.wire = 60; q.d.fb.built.bunkers = 80; for (let i = 0; i < 3; i++) { q.endDay(pack); q.d.pending = false; q.d.task = null; } if (q.d.fb.built.wire + q.d.fb.built.bunkers < w0) lost = true; } ok(lost, 'a mortar round can undo some of the building'); }
// 2. night attacks follow, as the next tasking, fought at night
{ const c = mk(5); let nights = 0, last = null, sawNight = false;
  for (let i = 0; i < 25; i++) { c.endDay(pack); if (c.d.task && c.d.task.night && c.d.pending) { sawNight = true; if (c.d.task !== last) { nights++; last = c.d.task; } const w = new World({ pack, seed: 3, missionId: c.missionId(pack), roster: c.rosterView(), task: c.task(pack) }); ok(w.night === true, 'the night attack is played at night'); c.d.pending = false; c.d.task = null; if (nights >= 1) break; } }
  ok(sawNight, 'a night attack is handed out after the mortaring'); }
{ const c = mk(6); let n = 0; for (let i = 0; i < 40; i++) { c.endDay(pack); if (c.d.task && c.d.task.night && c.d.pending && c.d.task !== c._lastN) { n++; c._lastN = c.d.task; } c.d.pending = false; c.d.task = null; } ok(n === pack.slice.nights.count, `${pack.slice.nights.count} night attacks come and then stop (${n})`); }
ok(pack.slice.nights.gap[0] >= 3, `the first night attack comes at least three days after the mortaring, time to dig in (gap ${pack.slice.nights.gap.join(' to ')})`);
// 3. night sight and flares
{ const w = new World({ pack, seed: 9, missionId: 'firebase_attack', task: { override: { night: true } } }); const w0 = new World({ pack, seed: 9, missionId: 'firebase_attack' });
  const u = w.usUnits.find((x) => !x.isLt), u0 = w0.usUnits.find((x) => !x.isLt);
  for (const ww of [w, w0]) ww.map.grid.densityAt = () => 0.001; u._vis = null; u0._vis = null; // open ground, so only the dark decides
  const sum = (ww, uu) => visionRanges(ww, uu).reduce((a, b) => a + b, 0);
  ok(w.night && !w0.night && sum(w, u) < sum(w0, u0) * 0.8, `at night a man sees much less (${(sum(w, u) / 40).toFixed(0)} m against ${(sum(w0, u0) / 40).toFixed(0)} m)`);
  const seen = (ww, flare) => { let n = 0; for (let i = 0; i < 300; i++) { const x = new World({ pack, seed: 20 + i, missionId: 'firebase_attack', task: { override: { night: ww } } }); const o = x.usUnits.find((q) => !q.isLt); o.x = 100; o.y = 100; x.map.solids.rayCandidates = () => []; x.map.grid.densityAt = () => 0.002; const foe = x.units.find((q) => q.side !== 'us' && q.status === 'ok'); foe.posture = 'stand'; foe.dugIn = false; foe.x = 140; foe.y = 100; foe.speedNow = 0; foe.firedT = -99; if (flare) { x.addFlare(140, 100, 90, 40); x.time += 3; } o.known.clear(); scan(x, o, [foe]); if (o.known.has(foe.id)) n++; } return n; };
  const day = seen(false, false), night = seen(true, false), lit = seen(true, true);
  ok(night < day * 0.5 && lit > night * 2, `a man at night notices an enemy at 40 m far less often (${night}) than by day (${day}); a flare brings it back (${lit}) of 300`); }
// 4. illumination from the mortars lights the ground
{ const w = new World({ pack, seed: 4, missionId: 'firebase_attack', task: { override: { night: true } } });
  const r = w.support.request('mortar_81', 'fire_illum', { x: w.lt.x + 90, y: w.lt.y }, {}); for (let i = 0; i < 20 * 25; i++) w.step();
  ok(r.ok && w.flares.length >= 1, 'a mortar illumination mission puts flares over the target (' + JSON.stringify(r).slice(0, 80) + ')'); }
// 5. a night attack is hard but not hopeless for a passive platoon
{ let kia = 0, lt = 0, n = 6; for (let s = 1; s <= n; s++) { const w = new World({ pack, seed: s, missionId: 'firebase_attack', task: { override: { night: true } } }); w.autoMine = true; for (let i = 0; i < 20 * 600 && !w.result; i++) w.step(); const r = w.result || w.summary(); kia += r.usKIA || 0; if (w.result && w.result.outcome === 'lt_down') lt++; }
  console.log('  night attack, passive platoon: KIA per run', (kia / n).toFixed(1), 'LT down', lt, 'of', n); ok(kia / n < 14, 'a night attack does not wipe out a passive platoon'); }
console.log(fails ? fails + ' FAILED' : 'all slice tests passed'); process.exit(fails ? 1 : 0);
