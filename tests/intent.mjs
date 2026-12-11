// Platoon intent orders (fix them, flank, break contact, hold): the right squads get the right orders, and every plan goes out as ordinary orders.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { intentPlan, intentOrder, intentTarget, INTENTS } from '../src/sim/intent.js';
import { contactMarks } from '../src/sim/marks.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
function atContact(seed) { const w = new World({ pack, seed, missionId: 'patrol_contact' }); while (!w.result && w.platContactT < 0 && w.time < 400) w.step(); for (let i = 0; i < 40; i++) w.step(); return w; }
let sawFlank = 0, sawBreak = 0, n = 0, targets = 0;
for (const seed of [11, 20, 31, 44, 57, 63]) {
  const w = atContact(seed); if (w.result) continue; n++;
  const T = intentTarget(w); if (T) targets++;
  const marks = contactMarks(w);
  ok(marks.every((m) => m.r >= 7 && Number.isFinite(m.x)), `seed ${seed}: contact markers are finite rings (${marks.length} markers)`);
  const hold = intentPlan(w, 'hold'); ok(hold.orders.length >= 4 && hold.orders.every((o) => o.spec.type === 'hold'), `seed ${seed}: hold orders every element to hold`);
  const fix = intentPlan(w, 'fix'); ok(fix.orders.some((o) => o.spec.type === 'suppress') && fix.orders.find((o) => o.id === 'wpn' && o.spec.type === 'suppress'), `seed ${seed}: fix puts the weapons squad on the target`);
  const fl = intentPlan(w, 'flank'); const f = fl.orders.filter((o) => /^flank/.test(o.spec.type)); if (f.length) { sawFlank++; ok(f.length === 1, `seed ${seed}: exactly one squad flanks`); const e = w.elements.find((q) => q.id === f[0].id); ok(w.time - e.contactT >= 20, `seed ${seed}: the flanker was not the squad in contact`); }
  const br = intentPlan(w, 'break'); ok(br.orders.every((o) => o.spec.type === 'withdraw'), `seed ${seed}: break contact withdraws everyone`); if (T) { const lt = w.lt; sawBreak += br.orders.every((o) => Math.hypot(o.spec.x - T.x, o.spec.y - T.y) > Math.hypot(lt.x - T.x, lt.y - T.y) - 5) ? 1 : 0; }
  const before = w.pendingOrders.length, r = intentOrder(w, 'fix'); ok(w.pendingOrders.length > before && r.delay > 0, `seed ${seed}: the plan goes out as ordinary delayed orders`);
  for (let i = 0; i < 400 && !w.result; i++) w.step(); ok(true, `seed ${seed}: runs on without error`);
}
ok(n >= 4 && targets >= n - 1, `the platoon has a target marker at first contact (${targets} of ${n})`);
ok(sawFlank >= 1, 'a flank plan exists in at least one seed'); ok(sawBreak >= 1, 'break contact moves away from the enemy');
ok(INTENTS.length === 4 && new Set(INTENTS.map((i) => i.key)).size === 4, 'four intents with distinct keys');
console.log(fails ? `${fails} FAILED` : 'all intent tests passed'); process.exit(fails ? 1 : 0);
