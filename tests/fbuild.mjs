// Firebase construction: bare ground on arrival, work details build it, it helps the garrison, a move starts over.
import { loadPack } from './loadpack.mjs';
import { Campaign } from '../src/sim/campaign.js';
import { fb, defenseOf, progress, setDetail, startSite, dayFb, done, activityText, squadsHere } from '../src/sim/base/fbuild.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
import { World } from '../src/sim/world.js';
const mk = (seed) => { const c = Campaign.fresh(seed); c.setLt(pack, { name: 'Test Man', hometown: 'Dayton, Ohio', commission: pack.lt.commissions[0].id, prior: pack.lt.priors[0].id, strengths: pack.lt.strengths.slice(0, 2).map((x) => x.id), flaws: [pack.lt.flaws[0].id], statement: '' }); c.seedRoster(pack, World); return c; };
const c = mk(5); ok(fb(pack, c.d).rear === true && !fb(pack, c.d).site, 'the rear base has squad details but no firebase to build');
for (const sq of squadsHere(pack, c.d)) setDetail(c.d, sq, 'club'); const rn = []; for (let i = 0; i < 40; i++) { c.d.cal++; rn.push(...dayFb(pack, c.d, [])); } c.d.cal = 0;
ok(rn.some((x) => /EM club/.test(x)) && Object.values(c.d.fb || {}).length === 0, 'at the rear, club nights sometimes end in a fight (a standing cost), and nothing gets built');
c.endArrival(); const n = []; c.moveForward(pack, n);
ok(c.d.fb && c.d.fb.site && defenseOf(pack, c.d.fb) === 0 && n.some((x) => /bare hill/.test(x)), 'moving forward lands on a bare firebase: ' + c.d.fb.site);
const sqs = squadsHere(pack, c.d); ok(sqs.length >= 3, 'squads are at the firebase: ' + sqs.join(','));
for (const s of sqs) setDetail(c.d, s, 'work');
let fin = [], days = 0; while (days < 60 && !done(pack, c.d.fb, 'wire')) { fin.push(...dayFb(pack, c.d, [])); days++; }
ok(done(pack, c.d.fb, 'fields') && done(pack, c.d.fb, 'wire'), `work parties finish the fields of fire and the wire in ${days} days`);
ok(defenseOf(pack, c.d.fb) > 0.3 && defenseOf(pack, c.d.fb) < 1, 'defense grows with what is built: ' + defenseOf(pack, c.d.fb).toFixed(2));
ok(fin.some((x) => /^Finished: /.test(x)), 'a finished structure is announced');
// a squad out on patrol does no work that day
const c2 = mk(6); c2.endArrival(); c2.moveForward(pack, []); for (const s of squadsHere(pack, c2.d)) setDetail(c2.d, s, 'work');
dayFb(pack, c2.d, squadsHere(pack, c2.d)); ok(Object.values(c2.d.fb.built).reduce((a, b) => a + b, 0) === 0, 'squads on patrol build nothing');
// idle squads sink morale and cost standing; rest raises morale
const c3 = mk(7); c3.endArrival(); c3.moveForward(pack, []); const st0 = c3.d.meters.standing; const m0 = Object.values(c3.d.people).filter((p) => p.status === 'active').map((p) => p.morale ?? pack.rear.morale.start);
let idleNotes = []; for (let i = 0; i < 4; i++) idleNotes.push(...dayFb(pack, c3.d, []));
const m1 = Object.values(c3.d.people).filter((p) => p.status === 'active').map((p) => p.morale ?? pack.rear.morale.start);
ok(m1.reduce((a, b) => a + b, 0) < m0.reduce((a, b) => a + b, 0), 'men with nothing to do lose morale');
ok(idleNotes.some((x) => /Idle hands/.test(x)) && c3.d.meters.standing < st0, 'ignored idle squads get noticed and cost standing');
for (const s of squadsHere(pack, c3.d)) setDetail(c3.d, s, 'rest'); const m2a = Object.entries(c3.d.people).find(([k, p]) => k.startsWith('sq1:') && p.status === 'active')[1].morale; dayFb(pack, c3.d, []);
ok(Object.entries(c3.d.people).find(([k, p]) => k.startsWith('sq1:') && p.status === 'active')[1].morale > m2a, 'a rest day raises morale');
// training sharpens aim (drill), more for green men
for (const s of squadsHere(pack, c3.d)) setDetail(c3.d, s, 'train'); const g = Object.entries(c3.d.people).find(([k, p]) => k.startsWith('sq1:') && p.status === 'active')[1]; const dr0 = g.drill || 0; dayFb(pack, c3.d, []); ok((g.drill || 0) > dr0, 'training raises drill');
ok(/\w/.test(activityText(pack, c3.d, 'sq1')), 'each squad has a line saying what it is doing: ' + activityText(pack, c3.d, 'sq1'));
// the garrison fights better behind wire: same seed, bare vs built
import { garrisonCheck } from '../src/sim/base/garrison.js';
const loss = (built) => { let tot = 0; for (let s = 0; s < 60; s++) { const q = mk(200 + s); q.endArrival(); q.moveForward(pack, []); q.d.intensity = 0.9; q.d.cal = 5 + s; if (built) for (const st of pack.fbuild.structures) q.d.fb.built[st.id] = st.labor; for (const sq of ['sq1', 'sq2']) setDetail(q.d, sq, 'guard'); for (const sq of ['sq1', 'sq2']) q.d.fb.ready[sq] = 80; const men = Object.entries(q.d.people).filter(([k, p]) => /^sq[12]:/.test(k) && p.status === 'active').map(([k]) => k); garrisonCheck(pack, q.d, men.slice(), 6, false); tot += Object.values(q.d.people).filter((p) => p.status === 'kia' || p.status === 'recovering').length; } return tot; };
const bare = loss(false), full = loss(true); ok(bare > full * 1.3, `a bare perimeter costs more men than a finished one (${bare} vs ${full} over 60 trials)`);
// relocation after the stay
const c4 = mk(9); c4.endArrival(); c4.moveForward(pack, []); const old = c4.d.fb.site; for (const st of ['wire']) c4.d.fb.built[st] = 70; const nn = []; c4.d.cal = c4.d.fb.since + c4.d.fb.stay; c4.advanceCalendar(pack, 1, nn);
ok(c4.d.fb.site !== old && c4.d.fb.built.wire === undefined && nn.some((x) => /moves the company/.test(x)), 'after its stay the company moves and the new firebase is bare');
console.log(fails ? `${fails} FAILED` : 'all firebase-build tests passed'); process.exit(fails ? 1 : 0);
