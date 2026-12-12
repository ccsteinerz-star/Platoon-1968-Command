// C1: the orientation patrol at the rear (day 2-3), what undone errands cost, and skipping idle days only when nothing is pending.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (seed = 5) => { const c = Campaign.fresh(seed); c.setLt(pack, { name: 'Test Lt', hometown: 'Dayton', commission: pack.lt.commissions[0].id, prior: pack.lt.priors[0].id, strengths: pack.lt.strengths.slice(0, pack.lt.pick.strengths).map((x) => x.id), flaws: pack.lt.flaws.slice(0, pack.lt.pick.flaws).map((x) => x.id), statement: pack.lt.statements[0] }); return c; };
const c = mk(5);
ok(c.loc(pack) === 'rear' && !c.orientOpen(pack), 'a new game starts at the rear with no outing offered while in-processing');
c.endArrival();
ok(c.pendingThings(pack).length > 0, 'errands at the base count as pending, so days cannot be skipped');
ok(c.skipIdle(pack).days === 0, 'skipIdle does nothing while something is pending');
while (c.d.cal < pack.base.orientation.fromDay) c.endDay(pack);
ok(c.orientOpen(pack) && c.day(pack).open && c.day(pack).canGoOut, `the orientation patrol is offered at the rear from day ${pack.base.orientation.fromDay + 1}`);
const t = c.task(pack);
ok(t.orientation && t.quiet && t.fullPlatoon && t.mission === pack.base.orientation.mission, 'the task is a quiet full-platoon patrol');
ok(c.squadsOut(pack) === null, 'no garrison split at the rear');
// play it (quiet: no enemy), then apply with errands undone
const stress0 = Object.values(c.d.people).find((p) => p.lt).stress ?? 0, standing0 = c.d.meters.standing, undone = pack.base.waiting.tasks.filter((x) => x.orient).length;
const w = new World({ pack, seed: 9, missionId: c.missionId(pack), roster: c.rosterView(), task: c.task(pack) });
let g = 0; while (!w.result && g++ < 20 * 600) w.step();
const sum = w.summary();
ok(sum.usKIA === 0 && !sum.contact, 'nobody is out there: no contact and no casualties on the orientation patrol');
const cal0 = c.d.cal, notes = c.apply(pack, sum, t.title);
ok(c.d.orient === 'done' && !c.orientOpen(pack), 'the patrol is done once and not offered again');
ok(c.loc(pack) === 'rear' && c.d.cal === cal0, 'it takes no calendar days and the platoon stays at the rear');
ok(notes.length && notes.some((n) => /orientation patrol is over/.test(n)), 'the result says it is over');
ok(notes.filter((n) => /\[(your stress|battalion standing|platoon morale)/.test(n)).length === undone, `each undone errand shows its cost (${undone})`);
ok(notes.some((n) => /battalion standing -/.test(n)) && notes.some((n) => /platoon morale -/.test(n)) && notes.some((n) => /your stress \+/.test(n)), 'undone errands cost standing, morale and stress, in plain words');
// errands done: no cost
const c2 = mk(6); c2.endArrival(); for (const x of pack.base.waiting.tasks) c2.d.waitDone = { ...(c2.d.waitDone || {}), [x.id]: 1 };
while (c2.d.cal < pack.base.orientation.fromDay) c2.endDay(pack);
const t2 = c2.task(pack), w2 = new World({ pack, seed: 9, missionId: c2.missionId(pack), roster: c2.rosterView(), task: t2 });
g = 0; while (!w2.result && g++ < 20 * 600) w2.step();
const n2 = c2.apply(pack, w2.summary(), t2.title);
ok(!n2.some((n) => /\[(your stress|battalion standing -|platoon morale -)/.test(n)), 'with the errands done the patrol costs nothing');
// skipping idle days
if (c2.d.cards) c2.d.cards.open = [];
ok(c2.pendingThings(pack).length === 0, 'nothing pending after the errands and the patrol');
if (c2.d.cards) c2.d.cards.open = [];
const k = c2.skipIdle(pack); ok(k.days >= 1 && (c2.loc(pack) === 'firebase' || c2.pendingThings(pack).length > 0), `idle days are skipped until something needs you (${k.days} days, now ${c2.loc(pack)})`);
// at the firebase: an open tasking stops skipping
const c3 = mk(7); c3.endArrival(); c3.d.loc = 'firebase'; c3.d.pending = true; c3.d.dayState = null;
ok(c3.skipIdle(pack).days === 0, 'an open tasking stops skipping');
console.log(fails ? `${fails} FAILED` : 'all orientation tests passed'); process.exit(fails ? 1 : 0);
