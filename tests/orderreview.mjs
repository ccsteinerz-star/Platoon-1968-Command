// The result screen's "what your orders did" lines.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { orderReview } from '../src/sim/review.js';
import { intentOrder } from '../src/sim/intent.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
function play(seed, orders) {
  const w = new World({ pack, seed, missionId: 'patrol_contact' }); let given = false;
  while (!w.result && w.time < 600) { w.step(); if (orders && !given && w.sgtAdvice) { given = true; const r = intentOrder(w, 'flank'); w.logOrder('Flank', r.plan.orders.map((o) => o.id)); w.sgtAdvice.done = 'taken'; } }
  return w;
}
let none = 0, some = 0;
for (const seed of [63, 11, 31]) {
  const a = play(seed, false), la = orderReview(a);
  ok(la.length >= 2 && /First contact at \d+:\d\d/.test(la[0]) && la.some((l) => /gave no orders/.test(l)), `seed ${seed}: with no orders the review says so (${la.length} lines)`); none++;
  const b = play(seed, true), lb = orderReview(b);
  ok(lb.some((l) => /Flank \(.+\): \d+ new casualties and \d+ kills/.test(l)) && lb.some((l) => /platoon sergeant advised/.test(l)), `seed ${seed}: an order shows its effect and the sergeant's advice is judged`); some++;
  ok(lb.every((l) => !/NaN|undefined/.test(l)), `seed ${seed}: no broken numbers`);
}
const q = new World({ pack, seed: 5, missionId: 'patrol_contact' }); ok(orderReview(q)[0].includes('no contact'), 'no contact, nothing to review');
console.log(fails ? `${fails} FAILED` : 'all order review tests passed'); process.exit(fails ? 1 : 0);
