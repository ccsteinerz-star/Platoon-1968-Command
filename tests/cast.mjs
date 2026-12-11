// Rear base people and paperwork: ten named people, meeting them, favors gated by standing, the morning report (truth vs lies, caught later), letters to families.
import { loadPack } from './loadpack.mjs'; import { Campaign } from '../src/sim/campaign.js'; import { World } from '../src/sim/world.js';
import { choicesOf } from '../src/sim/base/day.js'; import { castList, metCount, lettersDue } from '../src/sim/base/cast.js';
const pack = loadPack();
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (seed) => { const c = Campaign.fresh(seed); c.setLt(pack, { name: 'Test Man', hometown: 'Dayton, Ohio', commission: pack.lt.commissions[0].id, prior: pack.lt.priors[0].id, strengths: pack.lt.strengths.slice(0, 2).map((x) => x.id), flaws: [pack.lt.flaws[0].id], statement: '' }); c.seedRoster(pack, World); return c; };
const c = mk(3);
ok(castList(pack).length >= 10, 'about ten named people: ' + castList(pack).length);
const rearIds = new Set(pack.locations.rear.places); ok(castList(pack).every((p) => rearIds.has(p.place) || pack.base.places.some((pl) => rearIds.has(pl.id) && (pl.cast || []).includes(p.id))), 'every person can be found at a rear place');
for (const pl of ['personnel', 'mess', 'motor', 'airfield', 'hospital']) ok(rearIds.has(pl), 'rear has ' + pl);
c.endArrival(pack); ok(metCount(pack, c.d) >= 2, 'arrival meets people');
const pr = pack.base.places.find((p) => p.id === 'supply_rear');
ok(choicesOf(pack, c.d, pr).some((x) => x.id === 'favor_pruitt'), 'once met, the supply sergeant offers a favor');
const t = c.info(pack, 'cast:s1'); ok(t.length === 2 && /Whitlock/.test(t[0]) && c.d.met.s1, 'meeting records the person');
ok(!choicesOf(pack, c.d, pack.base.places.find((p) => p.id === 'personnel')).some((x) => x.id === 'favor_s1') === false, 'the S-1 favor appears after meeting');
c.d.meters.standing = 20; const lo = c.visit(pack, 'personnel', 'favor_s1'); ok(!lo.ok && /list/.test(lo.text), 'low standing is refused: ' + lo.text);
c.d.meters.standing = 80; const hi = c.visit(pack, 'personnel', 'favor_s1'); ok(hi.ok && /standing|trust/.test(hi.text), 'high standing gets the favor, with its effect shown');
c.d.meters.standing = 80; ok(c.info(pack, 'cast:s1')[1] !== c.info(pack, 'cast:burroughs')[1], 'lines differ by person');
// paperwork: morning report
let s0 = c.d.meters.standing, r = c.file(pack, 'orderly', 'morning', [1, 1, 1]); ok(r.ok && c.d.lies.length === 1, 'a padded report is logged as a lie');
ok(!c.file(pack, 'orderly', 'morning', [0, 0, 0]).ok, 'the form can be filed once a day');
let caught = 0, n = 0; for (let s = 1; s <= 80; s++) { const q = mk(100 + s); q.endArrival(pack); q.d.meters.standing = 60; q.file(pack, 'orderly', 'morning', [1, 1, 1]); let hit = false; for (let i = 0; i < 6; i++) { if (q.endDay(pack).some((x) => /morning report/.test(x))) hit = true; } n++; if (hit) caught++; }
ok(caught > 3 && caught < n * 0.9, `padded reports are sometimes caught later: ${caught}/${n}`);
let honest = 0; for (let s = 1; s <= 40; s++) { const q = mk(300 + s); q.endArrival(pack); q.d.meters.standing = 60; q.file(pack, 'orderly', 'morning', [0, 0, 0]); for (let i = 0; i < 6; i++) if (q.endDay(pack).some((x) => /morning report/.test(x))) honest++; }
ok(honest === 0, 'an honest report is never caught out');
// letters
const k = Object.keys(c.d.people).find((x) => !c.d.people[x].lt); c.d.people[k].status = 'kia'; c.d.cal++; c.d.dayState = null;
ok(lettersDue(c.d).length === 1 && choicesOf(pack, c.d, pack.base.places.find((p) => p.id === 'orderly')).some((x) => x.form === 'letter'), 'a dead man needs a letter at the orderly room');
const tr = c.d.meters.trust, L = c.file(pack, 'orderly', 'letter_' + k, [0, 0, 0]); ok(L.ok && lettersDue(c.d).length === 0 && c.d.meters.trust > tr, 'a personal letter is written and the men notice: ' + L.text);
// the rear waiting list: tasks are offered, done once, and cost something when ignored
{
  const q = mk(21); q.endArrival(pack); q.d.rearUntil = 99;
  const pr = pack.base.places.find((p) => p.id === 'supply_rear');
  ok(choicesOf(pack, q.d, pr).some((x) => x.id === 'wait_quarters'), 'the cot is offered at the supply room');
  const lt = Object.values(q.d.people).find((p) => p.lt), s0 = q.d.meters.standing; let stress0 = lt.stress ?? 0;
  const notes = []; for (let i = 0; i < 4; i++) notes.push(...q.endDay(pack));
  ok(notes.some((n) => /slept on the floor/.test(n) && /your stress \+3/.test(n)), 'ignoring the cot costs the Lieutenant stress, in plain words');
  ok(notes.some((n) => /platoon is still sleeping under ponchos/.test(n)), 'and the unassigned bunks cost the platoon morale');
  const r = q.visit(pack, 'supply_rear', 'wait_quarters'); ok(r.ok && /stress -3/.test(r.text) && q.d.waitDone.quarters, 'doing it gives its effect and ends it: ' + r.text.slice(0, 80));
  ok(!choicesOf(pack, q.d, pr).some((x) => x.id === 'wait_quarters'), 'it is not offered again');
  const fx = q.sceneEffects(pack, { standing: 1.5, stress: -2 }); ok(fx.length === 2 && /standing \+1.5/.test(fx[0]), 'arrival choices report their effects: ' + fx.join('; '));
}
// patrol paperwork: AAR, casualty report, award come due after a patrol, can be padded, and are checked
{
  const q = mk(31); q.endArrival(pack); q.d.aarDue = 3; q.d.casDue = 2; q.d.awardDue = 3; q.d.cal = 3; q.d.dayState = null; q.d.lastMission = { contact: 1, kia: 1, down: 1, enemyKIA: 0, supportCalls: 0 };
  const ch = choicesOf(pack, q.d, pack.base.places.find((p) => p.id === 'orderly')).filter((x) => /^due_/.test(x.id)).map((x) => x.id);
  ok(ch.length === 3, 'after a patrol the orderly room offers the AAR, casualty report and award: ' + ch.join(','));
  const r = q.file(pack, 'orderly', 'due_aar', [3, 0, 0]); ok(r.ok && q.d.lies.length === 1 && !q.d.aarDue && /not quite the truth/.test(r.text), 'a padded after-action report is logged and clears the demand');
  let caught = 0; for (let s = 1; s <= 80; s++) { const z = mk(400 + s); z.endArrival(pack); z.d.awardDue = 3; z.d.cal = 3; z.d.meters.standing = 60; z.file(pack, 'orderly', 'due_award', [1, 1]); let hit = false; for (let i = 0; i < 6; i++) if (z.endDay(pack).some((n) => /awards board/.test(n))) hit = true; if (hit) caught++; }
  ok(caught > 3 && caught < 60, `an inflated award recommendation is sometimes caught (${caught}/80)`);
  const w = mk(32); w.endArrival(pack); w.d.aarDue = 1; w.d.rearUntil = 99; const s0 = w.d.meters.standing; const nn = []; for (let i = 0; i < 4; i++) nn.push(...w.endDay(pack)); ok(nn.some((n) => /still waiting for your after-action/.test(n)), 'an unwritten after-action report is noticed after three days');
}
// Article 15 and padded pass lists
{
  const q = mk(61); q.endArrival(pack); q.d.rearUntil = 99; q.d.meters.standing = 60;
  const k = Object.keys(q.d.people).find((x) => !q.d.people[x].lt); q.d.people[k].a15 = true; q.d.dayState = null;
  const orderly = pack.base.places.find((p) => p.id === 'orderly');
  ok(choicesOf(pack, q.d, orderly).some((x) => x.form === 'article15'), 'a man back from leave in trouble needs an Article 15 at the orderly room');
  const m0 = q.d.people[k].morale ?? pack.rear.morale.start, r = q.file(pack, 'orderly', 'a15_' + k, [0, 1]);
  ok(r.ok && !q.d.people[k].a15 && (q.d.people[k].morale ?? 0) < m0 && r.fx.some((x) => /morale/.test(x)) && r.fx.some((x) => /standing/.test(x)), 'a hard punishment lowers his morale and the effects are shown: ' + r.fx.join('; '));
  const q2 = mk(62); q2.endArrival(pack); q2.d.rearUntil = 99; const k2 = Object.keys(q2.d.people).find((x) => !q2.d.people[x].lt); q2.d.people[k2].a15 = true; q2.d.dayState = null;
  q2.file(pack, 'orderly', 'a15_' + k2, [0, 2]); ok(q2.d.lies && q2.d.lies.some((l) => l.kind === 'article15'), 'letting him off the record is a logged lie');
  const q3 = mk(63); q3.endArrival(pack); const cand = q3.leaveOffer(pack).candidates.map((x) => x.slot);
  q3.d.loc = 'rear'; q3.setLeave(pack, cand.slice(0, 5), true);
  ok(q3.d.leave.slots.length === pack.rear.leave.quota + 1 && q3.d.lies.some((l) => l.kind === 'passes'), 'padding the pass list adds one name and logs a lie');
  const q4 = mk(64); q4.endArrival(pack); q4.d.loc = 'rear'; q4.setLeave(pack, q4.leaveOffer(pack).candidates.map((x) => x.slot).slice(0, 5), false);
  ok(q4.d.leave.slots.length === pack.rear.leave.quota && !(q4.d.lies || []).length, 'an honest list stays inside the quota');
}
console.log(fails ? `${fails} FAILED` : 'all cast and paperwork tests passed'); process.exit(fails ? 1 : 0);
