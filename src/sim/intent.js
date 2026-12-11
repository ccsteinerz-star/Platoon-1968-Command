// Platoon intent orders: the Lieutenant says what he wants ("fix them", "flank", "break contact", "hold"); the squads and their
// leaders work out the detail. Each plan is a list of ordinary squad orders, so it goes out with the normal command delay.
// Pure functions over the world; no DOM. The platoon sergeant's advice (sergeant.js) builds on the same plans.
import { contactMarks } from './marks.js';
import { leaderOf } from './ai.js';
import { isActive } from './units.js';

export const INTENTS = [
  { id: 'fix', label: 'Fix them', key: 'z', tip: 'Pin the enemy where he is: the squads in contact and the weapons squad put fire on the marker, the rest hold.' },
  { id: 'flank', label: 'Flank', key: 'v', tip: 'Fix them, and send the nearest squad that is not in the fight round the side.' },
  { id: 'break', label: 'Break contact', key: 'b', tip: 'Everyone falls back away from the enemy, carrying the wounded.' },
  { id: 'hold', label: 'Hold', key: 'n', tip: 'Everyone stops, faces the threat and returns fire.' },
];

const rifle = (el) => el.id.startsWith('sq');
const live = (el) => el.units.some(isActive);
const inContact = (w, el) => w.time - el.contactT < 20;

// the marker the platoon is fighting: the freshest, biggest one near the last threat
export function intentTarget(w) {
  const ms = contactMarks(w); if (!ms.length) return w.threat && w.time - w.threat.t < 30 ? { x: w.threat.x, y: w.threat.y, r: 25, n: 1, age: w.time - w.threat.t, guess: true } : null;
  const ref = w.threat || w.lt;
  return ms.map((m) => ({ m, s: Math.hypot(m.x - ref.x, m.y - ref.y) - 6 * m.n - (m.vis ? 20 : 0) })).sort((a, b) => a.s - b.s)[0].m;
}

// the plan: {orders: [{id, spec, role}], text, ok}. Nothing is sent here.
export function intentPlan(w, kind) {
  const T = intentTarget(w), els = w.elements.filter((e) => e.act !== 0 && live(e)), orders = [];
  const lt = w.lt, ids = (a) => a.map((e) => e.name).join(', ');
  if (kind === 'hold' || (!T && kind !== 'break')) {
    for (const e of els) orders.push({ id: e.id, spec: { type: 'hold' }, role: 'hold' });
    return { ok: true, orders, text: kind === 'hold' ? 'Everyone holds and returns fire.' : 'No enemy position is known yet: everyone holds and returns fire.' };
  }
  const away = (() => { const ref = T || w.threat || { x: lt.x, y: lt.y - 1 }; const dx = lt.x - ref.x, dy = lt.y - ref.y, d = Math.hypot(dx, dy) || 1; return { x: dx / d, y: dy / d }; })();
  if (kind === 'break') {
    for (const e of els) { const L = leaderOf(e) || lt; orders.push({ id: e.id, spec: { type: 'withdraw', x: L.x + away.x * 70, y: L.y + away.y * 70 }, role: 'break' }); }
    return { ok: true, orders, text: 'Everyone breaks contact and falls back about 70 m, away from the enemy.' };
  }
  const baseEls = els.filter((e) => e.id === 'wpn' || (rifle(e) && inContact(w, e)));
  let flanker = null;
  if (kind === 'flank') {
    const free = els.filter((e) => rifle(e) && !inContact(w, e) && e.act >= 3);
    flanker = free.map((e) => ({ e, d: Math.hypot((leaderOf(e) || lt).x - T.x, (leaderOf(e) || lt).y - T.y) })).sort((a, b) => a.d - b.d)[0];
    flanker = flanker && flanker.e;
    if (!flanker) kind = 'fix';
  }
  if (!baseEls.length) { const near = els.filter((e) => rifle(e)).sort((a, b) => Math.hypot((leaderOf(a) || lt).x - T.x, (leaderOf(a) || lt).y - T.y) - Math.hypot((leaderOf(b) || lt).x - T.x, (leaderOf(b) || lt).y - T.y))[0]; if (near && near !== flanker) baseEls.push(near); }
  for (const e of els) {
    if (e === flanker) {
      const L = leaderOf(e) || lt, ax = T.x - lt.x, ay = T.y - lt.y, side = ax * (L.y - lt.y) - ay * (L.x - lt.x) > 0 ? 'flankR' : 'flankL';
      orders.push({ id: e.id, spec: { type: side, x: T.x, y: T.y }, role: 'flank' });
    } else if (baseEls.includes(e)) orders.push({ id: e.id, spec: { type: 'suppress', x: T.x, y: T.y, dur: 40 }, role: 'fix' });
    else orders.push({ id: e.id, spec: { type: 'hold' }, role: 'hold' });
  }
  const bn = baseEls.filter((e) => e !== flanker);
  const where = T.guess ? 'where the fire came from' : T.vis ? 'on the enemy we can see' : 'on the marker (our best guess)';
  return { ok: true, orders, flanker, text: `${bn.length ? ids(bn) : 'The nearest squad'} put fire ${where}${flanker ? `; ${flanker.name} goes round the ${orders.find((o) => o.id === flanker.id).spec.type === 'flankL' ? 'left' : 'right'} side` : ''}; the rest hold.` };
}

// send it; returns {text, delay} (delay = the longest time any order takes to arrive)
export function intentOrder(w, kind) {
  const plan = intentPlan(w, kind); let delay = 0;
  for (const o of plan.orders) { const d = w.order(o.id, { ...o.spec, pace: o.spec.type === 'withdraw' ? 'fast' : undefined }, false); if (d !== false) delay = Math.max(delay, d); }
  return { text: plan.text, delay, plan };
}
