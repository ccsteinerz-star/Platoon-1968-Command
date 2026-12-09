// Headless check of the tactical orders: flank, overwatch, fire discipline, point man, ammo sharing.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { isActive } from '../src/sim/units.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
let w = new World({ pack, seed: 3 }); w.checkEnd = () => {};
const run = (s) => { for (let i = 0; i < 20 * s; i++) w.step(); };
// point man: sq2 moving with point flag has a rifleman ahead of the squad leader
w.order('sq2', { type: 'move', x: w.lt.x + 40, y: w.lt.y + 20, pace: 'normal', route: 'quick', formation: 'file', point: true }); run(25);
const e2 = w.elById.sq2; ok(e2.pointMan && e2.pointMan.role === 'rifleman', 'point man is a rifleman: ' + (e2.pointMan && e2.pointMan.name));
const sl = e2.units[0], pm = e2.pointMan;
const heading = Math.atan2(sl.y - pm.y, sl.x - pm.x);
console.log(' point/leader dist', Math.hypot(pm.x - sl.x, pm.y - sl.y).toFixed(1));
// flank: order creates move then assault from the side
w = new World({ pack, seed: 3 }); w.checkEnd = () => {}; run(40);
const tgt = { x: w.lt.x + 70, y: w.lt.y - 30 };
w.order('sq3', { type: 'flankL', x: tgt.x, y: tgt.y, pace: 'fast', route: 'quick', formation: 'file' }); run(4);
const e3 = w.elById.sq3; ok(e3.order.type === 'move' && e3.queue.length === 1 && e3.queue[0].type === 'assault', 'flank = wide move then queued assault');
const L = e3.units[0], dm = Math.hypot(e3.order.x - L.x, e3.order.y - L.y), direct = Math.hypot(tgt.x - L.x, tgt.y - L.y);
ok(dm > 5, 'flank waypoint is off to the side (' + dm.toFixed(0) + ' m, target ' + direct.toFixed(0) + ' m)');
run(200); console.log(' sq3 order after 200 s:', e3.order.type, e3.queue.length);
// overwatch
w.order('sq2', { type: 'overwatch', x: tgt.x, y: tgt.y }); run(25);
ok(w.elById.sq2.order.type === 'overwatch' && w.elById.sq2.fireMode === 'return', 'overwatch sets return-fire discipline');
// fire discipline: hold fire squad does not shoot in a fight at long range
w = new World({ pack, seed: 4 }); w.checkEnd = () => {};
for (const id of ['sq1', 'sq2', 'sq3', 'wpn', 'hq']) w.order(id, { type: 'firemode', mode: 'hold' });
while (w.ambush.mode === 'hidden') w.step(); run(40);
const shots = w.usUnits.reduce((a, u) => a + u.shots, 0), eshots = w.enemyUnits.reduce((a, u) => a + u.shots, 0);
ok(shots < eshots * 0.35, `hold fire suppresses return fire (us ${shots} rounds vs enemy ${eshots})`);
// ammo sharing
w = new World({ pack, seed: 5 }); w.checkEnd = () => {};
const a = w.usUnits.find((u) => u.role === 'rifleman'), b = w.usUnits.find((u) => u !== a && u.role === 'rifleman' && w.elOf(u) === w.elOf(a));
a.mags = 0; a.mag = 0; a.dry = true; b.x = a.x + 2; b.y = a.y; run(5);
ok(a.mags > 0 && !a.dry, 'dry rifleman received magazines from a neighbour');
process.exit(fails ? 1 : 0);
