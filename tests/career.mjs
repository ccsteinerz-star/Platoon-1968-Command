// Career layer: week loop, actions, events, feed, money, saves, determinism.
import { loadPack } from './loadpack.mjs';
import { Career } from '../src/sim/career/career.js';
import { validateEvents } from '../src/sim/career/events.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const spec = { name: 'Test Lt', hometown: 'Dayton, Ohio' };
const mk = (seed = 1) => Career.newGame(pack, seed, spec, { campaign: false });
ok(validateEvents(pack).length === 0, 'every event validates: ' + validateEvents(pack).slice(0, 3).join('; '));
const c = mk(); ok(c.d.actionsLeft === 3 && c.d.week === 0, 'a week starts with three actions');
const r1 = c.doAction('pt'), r2 = c.doAction('rest'), r3 = c.doAction('talk_men'); ok(r1.ok && r2.ok && r3.ok && c.d.actionsLeft === 0, 'three actions are spent');
ok(!c.doAction('pt').ok, 'a fourth is refused');
const w0 = c.d.week; const e = c.endWeek(); ok(e.ok && c.d.week === w0 + 1 && c.d.actionsLeft === 3, 'End Week moves the clock and refills the actions');
// rest is valid with no fitness gain and lowers stress
{ const d = mk(2); d.d.stats.stress = 60; const s0 = d.d.stats.stress; d.doAction('rest'); ok(d.d.stats.stress < s0, 'rest lowers stress'); }
// diminishing returns
{ // same seed, same roll: compare gains at low and high with identical dice
  let lowGain = 0, highGain = 0; for (let s = 1; s <= 30; s++) { const lo = mk(s), hi = mk(s); hi.d.stats.fitness = 88; const a = lo.d.stats.fitness, b = hi.d.stats.fitness; lo.doAction('pt'); hi.doAction('pt'); lowGain += lo.d.stats.fitness - a; highGain += hi.d.stats.fitness - b; }
  ok(highGain < lowGain * 0.45, `gains shrink near the cap (${(lowGain / 30).toFixed(2)} at 42 vs ${(highGain / 30).toFixed(2)} at 88)`); }
// repeat penalty
{ let first = 0, second = 0; for (let s = 1; s <= 30; s++) { const x = mk(s); const a = x.d.stats.fitness; x.doAction('pt'); const m = x.d.stats.fitness; x.doAction('pt'); first += m - a; second += x.d.stats.fitness - m; } ok(second < first * 0.8, 'doing the same thing twice in a week helps less'); }
// decay without upkeep, held with upkeep
{ const x = mk(4); x.d.stats.fitness = 60; x.endWeek(); const dec = x.d.stats.fitness < 60; const y = mk(4); y.d.stats.fitness = 60; y.doAction('pt'); const after = y.d.stats.fitness; y.endWeek(); ok(dec && y.d.stats.fitness >= after - 0.001, 'a stat decays without upkeep and holds when you did the upkeep'); }
// hints are words, never numbers
{ const v = c.actionsView(); ok(v.every((a) => a.hint && !/\d/.test(a.hint)) && v.length >= 14, `${v.length} actions with soft hints`); }
// stress states
ok(['calm', 'shaken', 'rattled', 'panicked', 'shut down'].includes(c.word('stress')), 'stress shows as a state');
// where-gating
{ const x = mk(5); ok(!x.doAction('check_perimeter').ok && x.doAction('range').ok, 'actions are gated by place'); }
// determinism and save round trip
{ const a = mk(9), b = mk(9); for (let i = 0; i < 6; i++) { a.doAction('pt'); b.doAction('pt'); a.endWeek(); b.endWeek(); while (a.pendingEvent) { a.resolveEvent(a.pendingEvent && a.eventView().choices[0].id); } while (b.pendingEvent) { b.resolveEvent(b.eventView().choices[0].id); } }
  ok(JSON.stringify(a.d) === JSON.stringify(b.d), 'the same seed and choices give the same career');
  const j = a.toJSON(), r = Career.from(pack, j); ok(r && JSON.stringify(r.d) === JSON.stringify(a.d), 'save and load round trip'); ok(Career.from(pack, '{"people":{}}') === null && Career.from(pack, 'nope') === null, 'an old day-based save is refused cleanly'); }
// events interrupt
{ const x = mk(6); let seen = 0, blocked = false; for (let i = 0; i < 40 && !x.d.over; i++) { x.endWeek(); if (x.pendingEvent) { seen++; if (!x.doAction('rest').ok && !x.endWeek().ok) blocked = true; const ch = x.eventView().choices[0]; x.resolveEvent(ch.id); } } ok(seen > 5 && blocked, `events interrupt and must be handled (${seen} in 40 weeks)`); }
// the tour ends at 52 weeks
{ const x = mk(7); for (let i = 0; i < 80 && !x.d.over; i++) { x.endWeek(); while (x.pendingEvent) x.resolveEvent(x.eventView().choices[0].id); } ok(x.d.over && x.d.week <= 53, 'the tour ends by week 52'); const s = x.summary(); ok(s.weeks > 0 && typeof s.alive === 'boolean', 'a tour summary exists'); }
// money
{ const x = mk(8), m0 = x.d.money; ok(x.bank(100) && x.d.savings === 100 && x.d.money === m0 - 100, 'saving moves money to savings'); x.endWeek(); ok(x.d.savings > 100, 'savings earn interest'); ok(x.invest('bond', 60) && x.d.invest.length === 1, 'investing locks money for a while'); x.invest('venture', 99999); ok(x.d.money >= 0, 'cannot invest more than you have'); }
// the feed
{ const x = mk(10); x.doAction('pt'); x.doAction('pt'); x.endWeek(); const f = x.feedView('notable', 50); ok(f.every((l) => l.sev !== 'routine'), 'routine lines are collapsed out of the feed'); ok(x.d.diary.length >= 1 && x.d.diary[0].text.startsWith('Week 1'), 'the week is summarised'); }
// mission offer and an abstract mission
{ const x = mk(11); let took = false; for (let i = 0; i < 12 && !took; i++) { x.endWeek(); while (x.pendingEvent) x.resolveEvent(x.eventView().choices[0].id); if (x.canAccept()) { const o = x.takeOffer(); const r = x.abstractMission(o); took = r.ok; } } ok(took, 'a mission is offered, accepted and folded in'); ok(x.d.totals.missions === 1, 'the mission is counted'); }
// combat mods are computed
{ const m = c.combatMods(); ok(m.orders >= 2 && m.accuracy > 0.8 && m.accuracy < 1.25, 'stats produce combat modifiers (wired in a later batch)'); }
// fuzz: random play over many seeds never breaks an invariant
{
  let bad = 0, tours = 0;
  for (let seed = 1; seed <= 120 && !bad; seed++) {
    const x = Career.newGame(pack, seed, spec, { campaign: false }); let r = seed * 17 + 3; const rnd = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
    for (let w = 0; w < 70 && !x.d.over; w++) {
      while (x.pendingEvent) { const cs = x.eventView().choices; x.resolveEvent(cs[Math.floor(rnd() * cs.length)].id); }
      if (x.canAccept()) { if (rnd() < 0.5) x.abstractMission(x.takeOffer()); else x.declineOffer(); }
      for (let k = 0; k < 5; k++) { const ok2 = x.actionsView().filter((a) => a.ok); if (!ok2.length) break; x.doAction(ok2[Math.floor(rnd() * ok2.length)].id, rnd()); }
      if (rnd() < 0.2) { x.bank(rnd() * 100); x.sendHome(rnd() * 80); x.invest(rnd() < 0.5 ? 'bond' : 'venture', rnd() * 120); x.withdraw(rnd() * 50); }
      x.endWeek();
      for (const s of pack.career_stats.stats) { const v = x.d.stats[s.id]; if (!Number.isFinite(v) || v < s.min - 1e-9 || v > s.max + 1e-9) bad++; }
      if (!Number.isFinite(x.d.money) || !Number.isFinite(x.d.savings) || x.d.money < -1e-6) bad++;
    }
    tours++;
  }
  ok(!bad, `fuzz: ${tours} random tours keep every stat in range and money sane`);
}
console.log(fails ? `${fails} FAILED` : 'all career tests passed'); process.exit(fails ? 1 : 0);
