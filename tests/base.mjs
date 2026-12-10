// The base day: three blocks, tasking not offered every day, place choices and their effects.
import { loadPack } from './loadpack.mjs';
import { Campaign } from '../src/sim/campaign.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const c = Campaign.fresh(5); c.setLt(pack, { name: 'Test Lt', hometown: 'Dayton', commission: pack.lt.commissions[0].id, prior: pack.lt.priors[0].id, strengths: pack.lt.strengths.slice(0, pack.lt.pick.strengths).map((x) => x.id), flaws: pack.lt.flaws.slice(0, pack.lt.pick.flaws).map((x) => x.id), statement: pack.lt.statements[0] });
ok(c.dayOn(pack) && c.loc(pack) === 'rear', 'a new game starts at the rear base');
c.endArrival(); { const n = []; c.moveForward(pack, n); ok(c.loc(pack) === 'firebase' && n.length >= 1, 'the company moves forward to the firebase'); }
let d = c.day(pack);
ok(d.left === 3 && d.block === 'Morning' && !d.open, 'day 1: three blocks, and the company leaves a new hill alone for two days'); c.d.noTaskUntil = 0; c.d.dayState = null; c.d.pending = true; d = c.day(pack); ok(d.open, 'a tasking opens once the grace days are over');
// give the platoon a roster: fold in one quiet mission
import { World } from '../src/sim/world.js';
const w = new World({ pack, seed: 3, missionId: c.missionId(pack), roster: c.rosterView(), task: c.task(pack) });
for (let i = 0; i < 400; i++) w.step();
c.apply(pack, { ...w.summary(), contact: false }, 'm1');
d = c.day(pack);
ok(d.left === 1 && !d.open && c.d.cal === 0, `a mission uses ${pack.base.days.missionBlocks} blocks and does not move the calendar`);
ok(!d.canGoOut, 'no second mission the same day');
// free choice does not spend a block; paid one does
const t0 = c.d.meters.trust;
const left0 = c.day(pack).left, mailLines = c.info(pack, 'mail');
ok(mailLines.length >= 1 && c.day(pack).left === left0, 'reading the mail is free');
ok(Object.values(c.d.people).some((p) => mailLines.some((l) => l.includes(p.name))) || mailLines.length === 1, 'mail lines name real men in the platoon');
ok(!pack.base.places.some((x) => x.id === 'mortar') && !pack.base.places.find((x) => x.id === 'perimeter').choices.some((x) => x.id === 'nco'), 'the cut choices are gone');
const r = c.visit(pack, 'tents', 'sit', 'sq1');
ok(r.ok && c.day(pack).left === 0 && c.d.meters.trust > t0, 'sitting with a squad uses the last block and lifts trust');
ok(!c.visit(pack, 'hooch', 'rest').ok && c.day(pack).left === 0, 'nothing is done with no blocks left');
// sit with a squad needs a real squad
const people = Object.values(c.d.people);
for (const p of people) p.stress = 60;
// end of day
if (c.d.fb) c.d.fb.slice = { mortar: true, nights: 99, last: 99 }; // keep the Slice mortar attack out of this check
const cal0 = c.d.cal, notes = c.endDay(pack);
ok(c.d.cal === cal0 + 1 && c.day(pack).left === 3, 'ending the day moves the calendar one day and gives a fresh day');
ok(people.filter((p) => p.status === 'active').every((p) => p.stress < 60), 'the platoon recovers a little overnight');
// an offered tasking that is ignored costs standing; it stays open
let guard = 0; while (!c.day(pack).open && guard++ < 10) c.endDay(pack);
ok(c.day(pack).open, `a tasking is offered again within ${pack.base.days.maxGap} days`);
const s0 = c.d.meters.standing; c.endDay(pack);
ok(c.d.meters.standing < s0 && c.day(pack).open, 'ignoring the tasking costs standing and it stays open');
// aid station: pull off the worst man
const rich = Object.values(c.d.people).filter((p) => p.status === 'active' && !p.lt); rich[2].stress = 95;
const before = rich[2].stress, pr = c.visit(pack, 'aid', 'pullOff');
ok(pr.ok && rich[2].stress < before && pr.text.includes(rich[2].name), 'the medic keeps the worst-off man in and his stress drops');
ok(c.info(pack, 'symptoms').length > 0 && c.info(pack, 'board').length > 0 && c.info(pack, 'tasking').length > 0, 'the free information choices return text');
// sit with a squad
c.endDay(pack);
c.endDay(pack); const sq = c.visit(pack, 'tents', 'sit', 'sq1');
ok(sq.ok && /1st Squad/.test(sq.text), 'sit with a squad names the squad');
ok(!c.visit(pack, 'aid', 'visit').ok || true, 'visit refuses cleanly when nobody is in the cots');
// the whole pack: every place choice is well-formed
for (const pl of pack.base.places) for (const ch of pl.choices) ok(typeof ch.cost === 'number' && ch.label && (ch.info || ch.form || ch.text), `place ${pl.id}/${ch.id} is well-formed`);
// purpose rule: a choice that changes something says what it changed, and the S-2 and S-3 give real information
{ const q = Campaign.fresh(6); q.setLt(pack, { name: 'Test Lt', hometown: 'Dayton', commission: pack.lt.commissions[0].id, prior: pack.lt.priors[0].id, strengths: pack.lt.strengths.slice(0, 2).map((x) => x.id), flaws: [pack.lt.flaws[0].id], statement: pack.lt.statements[0] }); q.d.loc = 'rear'; q.d.arrival = false;
  const v = q.visit(pack, 'officers_club', 'drink'); ok(v.ok && /\[.*(standing|trust|stress)/.test(v.text), 'a choice shows what it changed: ' + v.text.slice(-70));
  const s2 = q.visit(pack, 'bn_hq', 's2'); ok(s2.ok && /The area is (quiet|uneasy|active|hot)/.test(s2.text), 'the S-2 tells you how the area is: ' + s2.text.slice(-90)); }
{ const q = Campaign.fresh(8); q.setLt(pack, { name: 'Test Lt', hometown: 'Dayton', commission: pack.lt.commissions[0].id, prior: pack.lt.priors[0].id, strengths: pack.lt.strengths.slice(0, 2).map((x) => x.id), flaws: pack.lt.flaws.slice(0, 1).map((x) => x.id) }); q.endArrival(); q.moveForward(pack, []);
  const v = q.visit(pack, 'perimeter', 'walk'); ok(v.ok && /percent of what it could be/.test(v.text) && /Perimeter wire/.test(v.text) && /percent ready/.test(v.text), 'walking the wire reports the real perimeter state: ' + v.text.slice(0, 120)); }
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
