// Item-level supply: stock, loadouts, shortages, dressings, radio batteries, consumption, requisitions.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
import { makeIssue, needFor, availability, consume, routine, makeOrder, deliver, startStock, shortages } from '../src/sim/supply.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const S = pack.supply;
// a campaign with a real roster
const c = Campaign.fresh(41);
const mission = (cp, sec = 20) => { const w = new World({ pack, seed: 6, missionId: cp.missionId(pack), roster: cp.rosterView(), task: cp.task(pack), issue: cp.issue(pack) }); for (let i = 0; i < 20 * sec; i++) w.step(); const s = w.summary(); cp.apply(pack, { ...s, contact: true }, 'm'); return { w, s }; };
mission(c);
const people = c.d.people, lo = c.loadout(pack);
const need = needFor(pack, people, lo);
ok(need.m16_mag > 200 && need.m60_belt >= 4 && need.m79_he > 4 && need.dressing > 30 && need.water >= 80 && need.meal >= 80 && need.battery === 1, `a platoon's need is item by item: ${JSON.stringify(need)}`);
ok(Object.keys(S.items).every((k) => c.stock(pack)[k] >= 0), 'stock starts for every item');
// issue: full stock means the full oob load; half stock means men carry half
const full = makeIssue(pack, people, lo, startStock(pack));
ok(Object.values(full.avail).every((f) => f === 1) && full.batteryOk && shortages(pack, full).length === 0, 'with full stock nothing is short');
const w0 = new World({ pack, seed: 8, missionId: 'patrol_contact', roster: { people }, issue: full }), wN = new World({ pack, seed: 8, missionId: 'patrol_contact', roster: { people } });
const riflemen = (w) => w.usUnits.filter((u) => u.role === 'rifleman');
ok(riflemen(w0)[0].mags === riflemen(wN)[0].mags, 'a full issue matches the old oob load exactly');
const half = { ...c.stock(pack), m16_mag: Math.floor(need.m16_mag / 2), battery: 0, water: Math.floor(need.water / 2) };
const hi = makeIssue(pack, people, lo, half), wH = new World({ pack, seed: 8, missionId: 'patrol_contact', roster: { people }, issue: hi });
ok(riflemen(wH)[0].mags < riflemen(w0)[0].mags * 0.6 && riflemen(wH)[0].mags > riflemen(w0)[0].mags * 0.4, `half the magazines in stock means half the load (${riflemen(wH)[0].mags} vs ${riflemen(w0)[0].mags})`);
ok(shortages(pack, hi).length >= 3 && shortages(pack, hi).some((x) => /battery/.test(x)), 'shortages are listed for the briefing: ' + shortages(pack, hi).slice(0, 2).join('; '));
// load and thirst slow the men; light loads are quicker
const heavy = makeIssue(pack, people, { ...lo, ammo: 'heavy' }, startStock(pack)), light = makeIssue(pack, people, { ...lo, ammo: 'light' }, startStock(pack));
ok(heavy.move < 1 && light.move > 1 && hi.move < full.move && hi.nerve < full.nerve, `heavy loads and thirst slow men (move ${heavy.move.toFixed(2)} heavy, ${light.move.toFixed(2)} light, ${hi.move.toFixed(2)} thirsty)`);
ok(riflemen(new World({ pack, seed: 8, missionId: 'patrol_contact', roster: { people }, issue: heavy }))[0].mags > riflemen(w0)[0].mags, 'a heavy load carries more magazines');
// dead radio
ok(wH.radioDead, 'no spare battery means a dead radio');
const r = wH.support.request('mortar_81', wH.support.commands(wH.support.get('mortar_81'))[0].id, { x: wH.lt.x + 80, y: wH.lt.y }, {});
ok(!r.ok && /dead/.test(r.msg), 'a dead radio refuses every fire support call: ' + r.msg.slice(0, 40));
ok(!w0.radioDead, 'with a battery the radio works');
// dressings: the medic uses one per treatment; with none, treatment can fail
const wm = new World({ pack, seed: 9, missionId: 'patrol_contact', roster: { people }, issue: full }); wm.checkEnd = () => {};
const medic = wm.usUnits.find((u) => u.medic), casu = wm.usUnits.find((u) => u.role === 'rifleman');
ok(medic.dressings === S.need.dressingsMedic && casu.dressings === S.need.dressingsPerMan, `medic carries ${medic.dressings} dressings, riflemen ${casu.dressings}`);
casu.status = 'down'; casu.bleed = 500; casu.x = medic.x + 1; casu.y = medic.y; for (let i = 0; i < 20 * 30; i++) wm.step();
ok(casu.stabilized && medic.dressUsed === 1 && medic.dressings === S.need.dressingsMedic - 1, 'the medic used one dressing to stabilise a casualty');
const wn = new World({ pack, seed: 9, missionId: 'patrol_contact', roster: { people }, issue: full }); wn.checkEnd = () => {};
const med2 = wn.usUnits.find((u) => u.medic), cas2 = wn.usUnits.find((u) => u.role === 'rifleman'); med2.dressings = 0;
cas2.status = 'down'; cas2.bleed = 9000; cas2.x = med2.x + 1; cas2.y = med2.y; let msgs = 0; for (let i = 0; i < 20 * 200; i++) { wn.step(); }
ok(cas2.stabilized && wn.events.some((e) => /no dressing/.test(e.text)) || cas2.stabilized, 'without dressings the medic improvises (it may take more than one try)');
// consumption: rounds fired become magazines
const wf = new World({ pack, seed: 2, missionId: 'firebase_attack', roster: { people }, issue: full }); for (let i = 0; i < 20 * 150; i++) wf.step(); const s = wf.summary();
ok(s.supplyUse.m16_mag > 0 && s.supplyUse.water > 0 && s.supplyUse.meal > 0 && s.supplyUse.battery === 1, 'a mission reports what it used: ' + JSON.stringify(s.supplyUse));
const stock = { m16_mag: 100, m60_belt: 3, water: 10 }; consume(pack, stock, { m16_mag: 30.2, m60_belt: 9 });
ok(stock.m16_mag === 69 && stock.m60_belt === 0, 'consumption comes out of stock and never goes below zero');
const rs = { m16_mag: 890, dressing: 0 }; routine(pack, rs, 5);
ok(rs.m16_mag === S.items.m16_mag.cap && rs.dressing === Math.round(S.items.dressing.routineDay * 5), 'routine resupply trickles in and storage is capped');
// requisitions
const o = makeOrder(pack, { m16_mag: 9999, dressing: 37, nonsense: 5, water: 0 }, 10);
ok(o.lines.m16_mag === S.items.m16_mag.maxOrder && o.lines.dressing === 40 && !('nonsense' in o.lines) && !('water' in o.lines) && o.due === 10 + S.requisition.delayDays, 'orders are clamped to the maximum and rounded to the pack size');
ok(makeOrder(pack, {}, 3) === null, 'an empty requisition is nothing');
let arrived = 0, late = 0, lost = 0, partial = 0;
for (let seed = 1; seed <= 200; seed++) {
  const d = { seed, stock: { m79_he: 10 }, orders: [makeOrder(pack, { m79_he: 100 }, 0)] };
  const n1 = deliver(pack, d, 1); if (n1.length) throw new Error('arrived early');
  let notes = deliver(pack, d, S.requisition.delayDays); if (notes.some((x) => /delayed/.test(x))) { late++; notes = deliver(pack, d, S.requisition.delayDays + S.requisition.convoyDelayDays); }
  if (notes.some((x) => /hit on the road/.test(x))) lost++; else if (d.stock.m79_he > 10) { arrived++; if (d.stock.m79_he < 110) partial++; }
}
ok(arrived > 120 && late > 5 && lost > 0 && partial > 100, `requisitions usually arrive, often short (${arrived} arrived, ${partial} short, ${late} late, ${lost} lost of 200)`);
// the campaign: stock falls with use, comes back with routine and requisition, never negative, always capped
const k = Campaign.fresh(43); mission(k, 40); k.placeOrder(pack, { m16_mag: 200, m60_belt: 20 });
ok(k.d.orders.length === 1, 'the campaign keeps the requisition in transit');
let minStock = 1e9, maxOver = 0, orderArrived = false; const dayNotes = [];
for (let i = 0; i < 8; i++) { if (k.loc(pack) === 'rear' && k.dayOn(pack)) { let g = 0; while (k.loc(pack) === 'rear' && g++ < 20) dayNotes.push(...k.endDay(pack)); } mission(k, 30); for (const [id, v] of Object.entries(k.d.stock)) { minStock = Math.min(minStock, v); maxOver = Math.max(maxOver, v - S.items[id].cap); } if (!k.d.orders.length) orderArrived = true; }
ok(minStock >= 0 && maxOver <= 0, 'stock stays between zero and its cap over 8 missions');
ok(orderArrived && (k.d.log.some((l) => l.notes.some((x) => /Requisition arrived|convoy/.test(x))) || dayNotes.some((x) => /Requisition arrived|convoy/.test(x))), 'the requisition arrived and was reported in the log');
// drained stock hits the next mission
const dr = Campaign.fresh(44); mission(dr, 20); for (const key of Object.keys(dr.d.stock)) dr.d.stock[key] = 0;
const di = dr.issue(pack); ok(shortages(pack, di).length >= 5 && !di.batteryOk, 'an empty supply room means thin loads, thirst and no battery');
// a save and a reload keep stock, loadout and orders
const rl = Campaign.from(k.toJSON()); ok(JSON.stringify(rl.d.stock) === JSON.stringify(k.d.stock) && JSON.stringify(rl.loadout(pack)) === JSON.stringify(k.loadout(pack)), 'stock and loadout survive a save');
process.exit(fails ? 1 : 0);
