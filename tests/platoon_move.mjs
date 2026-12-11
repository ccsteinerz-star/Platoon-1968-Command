// Platoon movement: squads keep the ordered formation, follow the lead squad, and finish at their own places (not where they happened to stop)
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { isActive } from '../src/sim/units.js';
import { offsetPoint } from '../src/sim/formation.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
for (const kind of ['column', 'wedge', 'vee']) {
  const want = pack.doctrine.formations.platoon[kind].squadForm;
  let worstSlot = 0, changed = 0, runs = 0, stopsEarly = 0, spread = 0;
  for (const seed of [1, 2, 3, 4]) {
    const w = new World({ pack, seed: seed * 7, missionId: 'patrol_contact' });
    const p = w.map.trailAt(70), seen = new Set();
    w.orderPlatoon({ kind, x: p.x, y: p.y, pace: 'normal', route: 'trail', formation: 'auto' });
    while (w.time < 300) { w.step(); if (w.time > 10) for (const e of w.elements) if (e.kind === 'squad' && e.fmtShown) seen.add(e.fmtShown); }
    runs++; if (seen.size > 1 || (seen.size === 1 && !seen.has(want))) changed++;
    const lead = w.elements.find((e) => e.kind === 'squad'), G = lead.units.filter(isActive)[0], off = pack.doctrine.formations.platoon[kind].offsets;
    for (const e of w.elements) {
      if (e === lead || e.kind === 'squad' && e.order && e.order.type === 'move' && !e.order.guide) continue;
      const a = e.units.filter(isActive); if (!a.length) continue;
      const key = e.kind === 'hq' ? 'hq' : e.kind === 'weapons' ? 'wpn' : e.id === 'sq2' ? 'sq2' : 'sq3', pt = offsetPoint(G, off[key][0], off[key][1]);
      const d = Math.hypot(a[0].x - pt.x, a[0].y - pt.y); worstSlot = Math.max(worstSlot, d);
      if (e.order && e.order.type === 'move') stopsEarly++;
    }
    for (const e of w.elements) { const a = e.units.filter(isActive); if (a.length > 2) spread = Math.max(spread, ...a.map((u) => Math.hypot(u.x - a[0].x, u.y - a[0].y))); }
  }
  ok(changed === 0, `${kind}: squads keep "${want}" while nobody is shooting (changed in ${changed}/${runs} runs)`);
  ok(worstSlot < 12, `${kind}: every element ends at its own place around the lead squad (worst ${worstSlot.toFixed(1)} m off)`);
  ok(stopsEarly === 0, `${kind}: nobody is still walking after 5 minutes`);
  // 76 m, was 70: the patrol mission now carries mines, and a mine threat widens the men's spacing on purpose
  ok(spread < 76, `${kind}: no squad is strung out more than 76 m from its leader at the end (${spread.toFixed(0)} m)`);
}
// a single squad: the point man arrives first and the rest still close up on him
{
  const w = new World({ pack, seed: 5, missionId: 'patrol_contact' });
  const el = w.elements.find((e) => e.id === 'sq1'), p = w.map.trailAt(80);
  w.order('sq1', { type: 'move', x: p.x, y: p.y, pace: 'normal', route: 'trail', formation: 'file', point: true });
  while (w.time < 240) w.step();
  const a = el.units.filter(isActive), far = Math.max(...a.map((u) => Math.hypot(u.x - p.x, u.y - p.y)));
  ok(el.order.type === 'halt' && far < 55, `squad with a point man: everyone has come up to the spot (furthest man ${far.toFixed(0)} m)`);
}
process.exit(fails ? 1 : 0);
