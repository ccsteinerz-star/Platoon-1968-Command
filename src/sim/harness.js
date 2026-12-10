// The autonomous play-test harness: plays whole campaigns without a person, with a few styles of "player", checks invariants,
// and reports what it saw. Pure sim (no DOM): runs in Node (tools/playtest.mjs) and in the browser dev menu (src/ui/dev.js).
// The classes are passed in so this file imports only the data layer: harness({ pack, World, Campaign }, options).
import { isActive } from './units.js';
import { fb, setDetail, squadsHere, defenseOf } from './base/fbuild.js';

export const STYLES = {
  careful: { name: 'careful', details: 'smart', cards: 'first', requisition: true, assault: false, rest: true },
  reckless: { name: 'reckless', details: 'work', cards: 'last', requisition: true, assault: true, rest: false },
  neglect: { name: 'neglect', details: 'none', cards: 'ignore', requisition: false, assault: false, rest: false },
};

// ---- the mission bot (shared with tools/tour-sim.mjs in spirit): hold, suppress, assault, find the cache
export function missionBot(w, st, style) {
  if (w.cache && !w.cache.found && w.time > 150) { const k = w.time > 330 ? w.cache : w.checkpoint; if (st.cs !== (w.time > 330 ? 2 : 1)) { st.cs = w.time > 330 ? 2 : 1; w.order('sq1', { type: 'move', x: k.x, y: k.y, pace: 'normal', route: 'direct' }); } }
  if (w.cache && w.cache.found && !st.cf) { st.cf = true; w.order('sq1', { type: 'move', x: w.cache.x, y: w.cache.y, pace: 'normal', route: 'direct' }); }
  if (w.platContactT < 0 || w.ambush.mode === 'hidden') return;
  if (!st.t0) st.t0 = w.time;
  const dt = w.time - st.t0; let cx = 0, cy = 0, n = 0;
  for (const c of w.contacts.values()) if (w.time - c.t < 15) { cx += c.x; cy += c.y; n++; }
  if (!n) return; cx /= n; cy /= n;
  if (!st.s1 && dt > 2) { st.s1 = true; for (const id of ['sq1', 'hq', 'sq3']) if (w.elById[id]) w.order(id, { type: 'hold' }); if (w.elById.wpn) w.order('wpn', { type: 'suppress', x: cx, y: cy, dur: 40 }); if (!style.assault && w.elById.sq2) w.order('sq2', { type: 'hold' }); }
  if (style.assault && !st.s2 && dt > 14 && w.elById.sq2) { st.s2 = true; w.order('sq2', { type: 'assault', x: cx, y: cy }); }
  if (style.assault && !st.s3 && dt > 30 && w.elById.sq1) { st.s3 = true; w.order('sq1', { type: 'assault', x: cx, y: cy }); }
}

// ---- invariants: things that must always be true. Returns a list of problems (empty = fine).
export function checkInvariants(pack, c, w) {
  const bad = [], d = c.d;
  if (!Number.isFinite(d.cal) || d.cal < 0) bad.push('calendar is not a number: ' + d.cal);
  if (d.meters) for (const k of ['trust', 'standing']) if (!(d.meters[k] >= 0 && d.meters[k] <= 100)) bad.push(`${k} out of range: ${d.meters[k]}`);
  if (d.stock) for (const [k, v] of Object.entries(d.stock)) if (!Number.isFinite(v) || v < 0) bad.push(`stock ${k} is ${v}`);
  const ST = ['active', 'recovering', 'kia', 'outprocessing', 'rotated', 'invalided'];
  for (const [slot, p] of Object.entries(d.people)) {
    if (!ST.includes(p.status)) bad.push(`${slot} has status ${p.status}`);
    if (p.morale !== undefined && !(p.morale >= 0 && p.morale <= 100)) bad.push(`${slot} morale ${p.morale}`);
    if (p.stress !== undefined && !(p.stress >= 0 && p.stress <= 100)) bad.push(`${slot} stress ${p.stress}`);
    if (p.status === 'recovering' && p.returnCal === undefined && pack.base && pack.base.personnel) bad.push(`${slot} is recovering with no return date`);
  }
  if (d.fb) { const df = defenseOf(pack, d.fb); if (!(df >= 0 && df <= 1.0001)) bad.push('firebase defense ' + df); for (const [k, v] of Object.entries(d.fb.built)) if (!Number.isFinite(v) || v < 0) bad.push('built ' + k + ' ' + v); }
  if (d.cards && pack.cards && d.cards.open.length > pack.cards.maxOpen) bad.push('too many open cards');
  for (const o of d.orders || []) if (!(o.due >= o.placed)) bad.push('requisition due before it was placed');
  if (w) for (const u of w.units) if (!Number.isFinite(u.x) || !Number.isFinite(u.y) || !Number.isFinite(u.hp)) { bad.push(`unit ${u.id} has bad numbers`); break; }
  return bad;
}

// ---- the base policy: what the simulated player does at the base, by style
function baseTurn(pack, c, S, rng, stats) {
  const d = c.d;
  // decisions
  for (let guard = 0; guard < 5 && c.cards(pack).length; guard++) {
    if (S.cards === 'ignore') break;
    const o = c.cards(pack)[0], n = o.def.choices.length, i = S.cards === 'first' ? 0 : n - 1;
    c.answer(pack, 0, i); stats.cardsAnswered++;
  }
  // details for the squads at the base
  const f = fb(pack, d); if (f && S.details !== 'none') {
    const sqs = squadsHere(pack, d), rear = d.loc === 'rear';
    sqs.forEach((sq, k) => { let id;
      if (S.details === 'work') id = rear ? 'inspect' : 'work';
      else id = rear ? (k % 2 ? 'sports' : 'train') : (k === 0 ? 'guard' : k === sqs.length - 1 ? 'rest' : 'work');
      setDetail(d, sq, id); });
  }
  // requisition
  if (S.requisition && c.stock(pack) && !(d.orders || []).length) { const need = c.need(pack), st = c.stock(pack), want = {}; for (const [k, q] of Object.entries(need)) if ((st[k] || 0) < q * 2) want[k] = q * 2 - (st[k] || 0); if (Object.keys(want).length) { const o = c.placeOrder(pack, want); stats.orders++; if (o && o.denied) stats.denied++; } }
}

// Play one campaign. Returns a report object.
export function playCampaign({ pack, World, Campaign }, opt = {}) {
  const S = STYLES[opt.style] || STYLES.careful, seed = opt.seed ?? 1, maxDays = opt.maxDays ?? (pack.tour.tourDays || 60), log = opt.log || (() => {});
  const c = Campaign.fresh(seed); const spec = { name: 'Test Man', hometown: 'Dayton, Ohio', commission: pack.lt.commissions[0].id, prior: pack.lt.priors[0].id, strengths: pack.lt.strengths.slice(0, 2).map((x) => x.id), flaws: [pack.lt.flaws[0].id], statement: '' };
  c.setLt(pack, spec); c.seedRoster(pack, World);
  const stats = { style: S.name, seed, missions: 0, details: 0, byTask: {}, kia: 0, down: 0, wounded: 0, ltDown: 0, cardsAnswered: 0, orders: 0, denied: 0, endDays: 0, errors: [], violations: [], stuck: null, strengthSum: 0, strengthN: 0, relocations: 0, sites: new Set(), maxDefense: 0 };
  let iter = 0, lastCal = -1, same = 0; const rng = { };
  try {
    while (!c.d.over && c.d.cal < maxDays && iter++ < 4000) {
      if (c.d.cal === lastCal) { if (++same > 60) { stats.stuck = `calendar did not move from day ${c.d.cal} for 60 steps (loc ${c.d.loc}, pending ${c.d.pending}, blocks left ${c.day(pack) && c.day(pack).left})`; break; } } else { lastCal = c.d.cal; same = 0; }
      if (c.d.staffOffer) c.declineStaffJob();
      if (c.d.arrival) c.endArrival(pack);
      baseTurn(pack, c, S, rng, stats);
      const dy = c.day(pack);
      if (dy && dy.canGoOut && !(S.rest && c.d.loc === 'firebase' && dy.left < 2)) {
        const tk = c.task(pack); const list = c.squadList(pack).filter((q) => q.men > 0);
        let go = new Set(list.map((q) => q.id)); while (!tk.fullPlatoon && go.size && !c.garrison(pack, [...go]).ok) { const big = list.filter((q) => go.has(q.id)).sort((a, b) => b.men - a.men)[0]; go.delete(big.id); }
        if (tk.fullPlatoon || !go.size) c.setSquads(pack, null); else c.setSquads(pack, [...go]);
        if (tk.kind === 'detail') { const r = c.runDetail(pack, pack.details.details[tk.id].choices[S.name === 'careful' ? 1 : 0].id, c.squadsOut(pack)); stats.details++; stats.byTask[tk.id] = (stats.byTask[tk.id] || 0) + 1; log(`day ${c.d.cal} DETAIL ${tk.id}: ${r.text.slice(0, 70)}`); continue; }
        const w = new World({ pack, seed: 1000 * seed + c.d.index + c.d.done * 7, missionId: c.missionId(pack), roster: c.rosterView(), task: tk, issue: c.issue(pack), squads: c.squadsOut(pack), returnLeg: true });
        w.autoMine = true; const b = {};
        while (!w.result && w.time < 1500) { w.step(); if (w.tick % 10 === 0) missionBot(w, b, S); }
        if (!w.result) w.finish('timeout', 'Time limit reached.');
        const bad = checkInvariants(pack, c, w); for (const x of bad) stats.violations.push(`day ${c.d.cal} in mission ${tk.id}: ${x}`);
        const r = w.result; const mnotes = c.apply(pack, r, tk.title); if (opt.onMission) opt.onMission({ tk, r, w, notes: mnotes, cal: c.d.cal, style: S.name });
        stats.missions++; stats.kia += r.usKIA; stats.down += r.usDown; stats.wounded += r.usWounded; if (r.outcome === 'lt_down') stats.ltDown++; stats.byTask[tk.id] = (stats.byTask[tk.id] || 0) + 1;
        log(`day ${c.d.cal} MISSION ${tk.id} ${r.outcome} kia ${r.usKIA} down ${r.usDown} wounded ${r.usWounded}`);
      } else {
        const n = c.endDay(pack); stats.endDays++; if (opt.onDay) opt.onDay({ notes: n, cal: c.d.cal, loc: c.d.loc, c }); for (const x of n) log(`day ${c.d.cal} note: ${x.slice(0, 90)}`);
      }
      const act = Object.values(c.d.people).filter((p) => p.status === 'active').length; stats.strengthSum += act / 34; stats.strengthN++;
      if (c.d.fb) { stats.sites.add(c.d.fb.site); stats.maxDefense = Math.max(stats.maxDefense, defenseOf(pack, c.d.fb)); }
      for (const x of checkInvariants(pack, c)) stats.violations.push(`day ${c.d.cal}: ${x}`);
    }
  } catch (e) { stats.errors.push(String(e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e)); }
  stats.days = c.d.cal; stats.over = c.d.over ? c.d.over.reason : (stats.stuck ? 'stuck' : 'tour ended or day limit'); stats.sites = stats.sites.size;
  const ppl = Object.values(c.d.people); stats.finalFit = ppl.filter((p) => p.status === 'active').length; stats.dead = ppl.filter((p) => p.status === 'kia').length; stats.avgStrength = stats.strengthN ? stats.strengthSum / stats.strengthN : 0;
  stats.trust = Math.round(c.d.meters.trust); stats.standing = Math.round(c.d.meters.standing); stats.openCards = c.d.cards ? c.d.cards.open.length : 0; stats.maxDefense = +stats.maxDefense.toFixed(2);
  delete stats.strengthSum; delete stats.strengthN; stats.violations = [...new Set(stats.violations)].slice(0, 12);
  return stats;
}

export function formatReport(rs) {
  const L = ['# Autonomous play-test report', '', `${rs.length} campaigns.`, '', '| style | seed | days | ended | missions | details | KIA | LT down | avg strength | trust | standing | cards answered | denied reqs | max firebase % | problems |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  for (const r of rs) L.push(`| ${r.style} | ${r.seed} | ${r.days} | ${r.over} | ${r.missions} | ${r.details} | ${r.kia} | ${r.ltDown} | ${(r.avgStrength * 100).toFixed(0)}% | ${r.trust} | ${r.standing} | ${r.cardsAnswered} | ${r.denied} | ${Math.round(r.maxDefense * 100)} | ${r.errors.length + r.violations.length + (r.stuck ? 1 : 0)} |`);
  const probs = rs.flatMap((r) => [...r.errors.map((e) => `ERROR (${r.style} ${r.seed}): ${e}`), ...r.violations.map((v) => `INVARIANT (${r.style} ${r.seed}): ${v}`), ...(r.stuck ? [`STUCK (${r.style} ${r.seed}): ${r.stuck}`] : [])]);
  L.push('', probs.length ? '## Problems found' : '## No problems found', ...probs.map((p) => '- ' + p));
  return L.join('\n');
}
