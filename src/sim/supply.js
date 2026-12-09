// Item-level supply: stock, loadouts, consumption, routine resupply, requisitions. No DOM. Data: supply.json.
// The campaign owns the stock (campaign.d.stock); a mission only receives an `issue` (what the men carry) and reports `use`.
import { makeRng } from '../core/rng.js';

export const hasSupply = (pack) => !!pack.supply;
export const startStock = (pack) => Object.fromEntries(Object.entries(pack.supply.items).map(([id, it]) => [id, it.start]));

// How many of each item a platoon of this roster needs for one mission at this loadout.
export function needFor(pack, people, loadout) {
  const S = pack.supply, L = S.loadouts, need = Object.fromEntries(Object.keys(S.items).map((k) => [k, 0]));
  const men = Object.values(people).filter((p) => p.status === 'active');
  const am = L.ammo[loadout.ammo].mult;
  for (const p of men) {
    const role = roleOf(pack, p);
    if (!role) continue;
    const item = Object.entries(S.items).find(([, it]) => it.weapon === role.weapon);
    if (item) need[item[0]] += Math.round(role.mags * am);
    need.dressing += role.medic ? S.need.dressingsMedic : S.need.dressingsPerMan;
    need.water += L.water[loadout.water].qt; need.meal += L.meals[loadout.meals].n;
    if (role.radio) need.battery += S.need.batteriesPerRadio;
  }
  return need;
}
// roster people store the role's display name; find the role definition by it
export function roleOf(pack, p) { return Object.values(pack.oob.roles).find((r) => r.name === p.role) || null; }

// What fraction of the need can be issued from stock, per item (0..1).
export function availability(pack, stock, need) {
  return Object.fromEntries(Object.keys(need).map((k) => [k, need[k] <= 0 ? 1 : Math.min(1, (stock[k] || 0) / need[k])]));
}

// The issue handed to World: multipliers the oob builder applies.
export function makeIssue(pack, people, loadout, stock) {
  const S = pack.supply, need = needFor(pack, people, loadout), avail = availability(pack, stock, need);
  const L = S.loadouts, E = S.effects;
  const waterFrac = Math.min(1, (L.water[loadout.water].qt * avail.water) / S.need.waterQt), mealFrac = Math.min(1, (L.meals[loadout.meals].n * avail.meal) / S.need.meals);
  return { loadout, need, avail, ammoMult: L.ammo[loadout.ammo].mult, move: L.ammo[loadout.ammo].move * (E.thirstMove[0] + (E.thirstMove[1] - E.thirstMove[0]) * waterFrac), nerve: (E.thirstNerve[0] + (E.thirstNerve[1] - E.thirstNerve[0]) * waterFrac) * (E.hungerNerve[0] + (E.hungerNerve[1] - E.hungerNerve[0]) * mealFrac), waterFrac, mealFrac, batteryOk: avail.battery >= 1 };
}
// Human-readable shortfalls for the briefing.
export function shortages(pack, issue) {
  const out = [];
  for (const [k, f] of Object.entries(issue.avail)) if (f < 0.999) out.push(`${pack.supply.items[k].short}: only ${Math.round(f * 100)}% of the load issued`);
  if (!issue.batteryOk) out.push('no spare radio battery: the radio will be dead');
  return out;
}

// After a mission: take what was used out of stock. use = world.summary().supplyUse
export function consume(pack, stock, use) { for (const [k, n] of Object.entries(use || {})) if (k in stock) stock[k] = Math.max(0, stock[k] - Math.ceil(n)); }

// Routine resupply for `days` calendar days (small, steady). Stock is capped (storage).
export function routine(pack, stock, days) { for (const [k, it] of Object.entries(pack.supply.items)) stock[k] = Math.min(it.cap, (stock[k] || 0) + Math.round(it.routineDay * days)); }

// Requisitions: { item: qty }. Returns the order record (or null). Quantities are clamped to maxOrder and rounded to the step.
export function makeOrder(pack, want, cal) {
  const S = pack.supply, lines = {};
  for (const [k, q] of Object.entries(want)) { const it = S.items[k]; if (!it || !(q > 0)) continue; lines[k] = Math.min(it.maxOrder, Math.round(q / it.step) * it.step); }
  if (!Object.keys(lines).length) return null;
  return { placed: cal, due: cal + S.requisition.delayDays, lines };
}
// the tracker word for an order still on its way, and the history of the ones that are settled
export const orderStatus = (o, cal) => (o.late ? 'delayed' : o.placed >= cal ? 'submitted' : 'in transit');
export function logOrder(d, o, status, text, cal) { d.orderLog = d.orderLog || []; d.orderLog.unshift({ placed: o.placed, cal, status, text, lines: o.lines }); d.orderLog.length = Math.min(d.orderLog.length, 12); d.unread = (d.unread || 0) + 1; }
export function lineText(pack, lines) { return Object.entries(lines).map(([k, q]) => `${q} ${pack.supply.items[k] ? pack.supply.items[k].short : k}`).join(', ');
}
// Deliver every order that is due. Fill rates are per item; convoys can be late or lost. Returns report lines.
export function deliver(pack, d, cal) {
  const S = pack.supply, notes = [], keep = [];
  for (const o of d.orders || []) {
    if (o.due > cal) { keep.push(o); continue; }
    const rng = makeRng((((d.seed || 1) * 131 + o.placed * 7919 + 3) >>> 0) || 1);
    if (!o.late && rng.chance(S.requisition.convoyDelayChance)) { o.late = true; o.due += S.requisition.convoyDelayDays; notes.push('The supply convoy is delayed on the road. Your requisition will be late.'); keep.push(o); continue; }
    if (rng.chance(S.requisition.convoyLostChance)) { notes.push('The convoy carrying your requisition was hit on the road. Nothing arrived.'); logOrder(d, o, 'lost', 'The convoy was hit on the road. Nothing arrived.', cal); continue; }
    const got = []; let short = false;
    for (const [k, q] of Object.entries(o.lines)) {
      const it = S.items[k], n = Math.round(q * Math.min(1, it.fill * rng.range(0.85, 1.1)));
      const room = it.cap - (d.stock[k] || 0), add = Math.max(0, Math.min(n, room));
      d.stock[k] = (d.stock[k] || 0) + add; got.push(`${add} of ${q} ${it.short}`); if (add < q * 0.9) short = true;
    }
    const part = short;
    notes.push(`Requisition arrived: ${got.join(', ')}.`); logOrder(d, o, part ? 'partly filled' : 'filled', got.join(', '), cal);
  }
  d.orders = keep;
  return notes;
}
