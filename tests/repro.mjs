// Bug reports depend on this: the same mission id and seed must rebuild the same map, the same men and the same ambush.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const sig = (w) => JSON.stringify([w.map.trailLen.toFixed(3), w.map.trail.length, w.map.solids ? Array.from(w.map.grid.terrain.slice(0, 4000)) : 0, w.units.map((u) => [u.name, u.role, u.exp, u.x.toFixed(3), u.y.toFixed(3)]), w.mines.map((m) => [m.x.toFixed(2), m.y.toFixed(2)])]);
const play = (w, secs) => { for (let i = 0; i < 20 * secs; i++) w.step(); return JSON.stringify([w.time.toFixed(2), w.units.map((u) => [u.x.toFixed(2), u.y.toFixed(2), u.status, u.hp.toFixed(1), u.shots]), w.ambush.mode, w.ambush.why]); };
for (const id of Object.keys(pack.missions)) {
  const a = new World({ pack, seed: 4242, missionId: id }), b = new World({ pack, seed: 4242, missionId: id }), c = new World({ pack, seed: 4243, missionId: id });
  ok(sig(a) === sig(b), `${id}: same seed gives the same map, men and enemy layout`);
  ok(sig(a) !== sig(c), `${id}: a different seed gives a different layout`);
  const orders = (w) => { w.order('sq2', { type: 'move', x: w.lt.x + 30, y: w.lt.y + 10, pace: 'fast', route: 'quick', formation: 'file' }); };
  orders(a); orders(b);
  const a2 = new World({ pack, seed: 4242, missionId: id }), b2 = new World({ pack, seed: 4242, missionId: id }); orders(a2); orders(b2);
  ok(play(a2, 200) === play(b2, 200), `${id}: the same orders play out identically for 200 s (ambush ${a2.ambush.mode})`);
}
process.exit(fails ? 1 : 0);
