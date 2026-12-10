// Work details: jobs take different times, scale with the squads working, show progress; basics go up first; the first tasking waits (Playtest 2).
import { loadPack } from './loadpack.mjs';
import { Campaign } from '../src/sim/campaign.js';
import { World } from '../src/sim/world.js';
import { progress, etaDays, setDetail, squadsHere, laborToday } from '../src/sim/base/fbuild.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (seed) => { const c = Campaign.fresh(seed); c.setLt(pack, { name: 'Test Man', hometown: 'Dayton, Ohio', commission: pack.lt.commissions[0].id, prior: pack.lt.priors[0].id, strengths: pack.lt.strengths.slice(0, 2).map((x) => x.id), flaws: [pack.lt.flaws[0].id], statement: 'x' }); c.endArrival(pack); c.seedRoster(pack, World); const n = []; c.moveForward(pack, n); return c; };
const slice0 = (c) => { c.d.fb.slice = { mortar: true, nights: 99, last: 99 }; }; // keep the attacks out of this test
const run = (seed, nsq, days) => { const c = mk(seed); slice0(c); const sqs = squadsHere(pack, c.d); for (const [i, sq] of sqs.entries()) setDetail(c.d, sq, i < nsq ? 'work' : 'rest'); for (let i = 0; i < days; i++) { c.d.pending = false; c.d.task = null; c.endDay(pack); } return c; };
const c3 = run(2, 3, 2), c1 = run(2, 1, 2);
const p = (c, id) => progress(pack, c.d.fb, id);
ok(p(c3, 'fighting') + p(c3, 'tents') > p(c1, 'fighting') + p(c1, 'tents') * 1.8, `three squads build much faster than one (${(p(c3, 'fighting') + p(c3, 'tents')).toFixed(2)} vs ${(p(c1, 'fighting') + p(c1, 'tents')).toFixed(2)})`);
ok(p(c3, 'fighting') > 0.5 && p(c3, 'tents') > 0.3, `after two days the basics are well along (fighting ${(p(c3, 'fighting') * 100).toFixed(0)}%, tents ${(p(c3, 'tents') * 100).toFixed(0)}%)`);
ok(p(c3, 'tents') > 0 && p(c3, 'fields') >= 0, 'tents get labor in the first days (they used to sit fifth in the queue)');
const e = (id) => etaDays(pack, c1.d, id);
ok(e('latrine') !== null && e('bunkers') !== null && e('latrine') < e('bunkers'), `a latrine is a shorter job than the bunkers (${e('latrine')} vs ${e('bunkers')} days with one squad)`);
ok(etaDays(pack, c3.d, 'bunkers') < e('bunkers'), 'more squads shorten the estimate');
const none = run(2, 0, 0); ok(etaDays(pack, none.d, 'tents') === null, 'with nobody on a work party there is no estimate');
const q = run(3, 3, 0), ids = Object.keys(q.d.fb.built); ok(laborToday(pack, q.d) > 15, `three squads put in real labor a day (${laborToday(pack, q.d).toFixed(1)})`);
// the company does not ask for a patrol on the first day or two
let early = 0; for (let s = 1; s <= 12; s++) { const c = mk(s); if (c.d.pending) early++; }
ok(early === 0, `no tasking is waiting the moment the platoon reaches a new firebase (${early}/12)`);
process.exit(fails ? 1 : 0);
