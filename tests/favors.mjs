// The favors that used to be only a number now do something you can see: intel marks, an earlier lift, replacements, a man to watch.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
import { dayStep } from '../src/sim/base/personnel.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (seed = 5) => { const c = Campaign.fresh(seed); c.setLt(pack, { name: 'Test Lt', hometown: 'Dayton', commission: pack.lt.commissions[0].id, prior: pack.lt.priors[0].id, strengths: pack.lt.strengths.slice(0, pack.lt.pick.strengths).map((x) => x.id), flaws: pack.lt.flaws.slice(0, pack.lt.pick.flaws).map((x) => x.id), statement: pack.lt.statements[0] }); return c; };
const fav = (c, person, standing = 80) => { c.d.meters.standing = standing; c.d.met = { ...(c.d.met || {}), [person]: 1 }; const plc = pack.cast.cast.find((x) => x.id === person).place; return c.visit(pack, plc, 'favor_' + person); };
// intel marks: the S-2 puts a mark near the enemy on the next patrol, and only that patrol
{
  const c = mk(11); c.endArrival(); c.d.rearUntil = 99; c.d.dayState = null;
  const r = fav(c, 'burroughs'); ok(r.ok && c.d.intelMark && /map/.test(r.text), 'the S-2 favor stores a mark and says it will be on the map');
  const w = new World({ pack, seed: 4, missionId: 'patrol_contact', roster: c.rosterView() });
  ok(w.intelMarks.length === 1, 'the mark is on the next patrol');
  const m = w.intelMarks[0]; let cx = 0, cy = 0; for (const e of w.enemyUnits) { cx += e.x; cy += e.y; } cx /= w.enemyUnits.length; cy /= w.enemyUnits.length;
  ok(Math.hypot(m.x - cx, m.y - cy) <= m.r, `the mark is within its own error circle of the enemy (${Math.round(Math.hypot(m.x - cx, m.y - cy))} m of ${m.r})`);
  const w0 = new World({ pack, seed: 4, missionId: 'patrol_contact', roster: new Campaign({ ...c.d, intelMark: null }).rosterView() });
  ok(w0.intelMarks.length === 0, 'no favor, no mark');
  c.apply(pack, { ...w.summary(), contact: false }, 'x'); ok(!c.d.intelMark, 'the mark is used up by one patrol');
}
// lift
{
  const c = mk(12); c.endArrival(); c.d.dayState = null; fav(c, 'kessler');
  ok(c.d.liftEarly === 0.5 && c.rosterView().liftEarly === 0.5, 'the lift pilot favor is passed to the next patrol');
  const eta = (roster) => { let t = 0; for (let s = 1; s <= 6; s++) { const w = new World({ pack, seed: s, missionId: 'hot_lz', roster, returnLeg: true }); w.beginReturn('held', 'x'); t += w.ret.eta - w.time; } return t / 6; };
  const a = eta(c.rosterView()), b = eta({ ...c.rosterView(), liftEarly: 0 });
  ok(a < b * 0.7, `the lift comes in sooner (${a.toFixed(0)} s against ${b.toFixed(0)} s)`);
}
// replacements: the S-1 favor makes the next few days bring a man in when a slot is empty
{
  let pushed = 0, plain = 0;
  for (let s = 1; s <= 60; s++) for (const push of [true, false]) {
    const c = mk(300 + s); c.endArrival(); const slot = 'sq1:rifleman:1'; c.d.people = {}; c.d.vacant = { [slot]: { since: -5 } }; c.d.cal = 20;
    if (push) c.d.replPush = c.d.cal + 3;
    dayStep(pack, c.d); if (c.d.people[slot]) (push ? pushed++ : plain++);
  }
  ok(pushed === 60 && plain < 30, `with the S-1's help a replacement reports in at once (${pushed}/60 against ${plain}/60 without)`);
  const c = mk(14); c.endArrival(); c.d.dayState = null; const r = fav(c, 's1', 90); ok(r.ok && c.d.replPush > c.d.cal && /replacement/.test(r.text), 'the S-1 favor sets the push and says so');
}
// first sergeant: names the man under most strain
{
  const c = mk(13); c.endArrival(); c.d.people['sq1:rifleman:1'] = { name: 'Doe', rank: 'Pvt', role: 'Rifleman', exp: 'green', status: 'active', kills: 0, contact: 0, wounds: 0, missions: 0, stress: 60 }; c.d.dayState = null; const r = fav(c, 'first_sgt');
  ok(r.ok && /Keep an eye on/.test(r.text), 'the first sergeant names a man to watch');
}
console.log(fails ? `${fails} FAILED` : 'all favor tests passed'); process.exit(fails ? 1 : 0);
