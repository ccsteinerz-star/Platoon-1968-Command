// Rear-area downtime: stand-down, day choices and events, leave, morale into the field.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
import { moraleOf, leaveReturn } from '../src/sim/rear.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const R = pack.rear;
// a real roster: play one quiet mission headlessly, then fold it in
function campaignWithRoster(seed) {
  const c = Campaign.fresh(seed), w = new World({ pack, seed: 3, missionId: c.missionId(pack), roster: c.rosterView(), task: c.task(pack) });
  for (let i = 0; i < 20 * 20; i++) w.step();
  const sum = { ...w.summary(), contact: false };
  return { c, sum };
}
const { c, sum } = campaignWithRoster(21);
c.apply(pack, sum, 'm1');
ok(c.loc(pack) !== 'rear', 'not in the rear after the first mission');
for (let i = 1; i < R.everyMissions; i++) { c.task(pack); c.apply(pack, { ...sum, men: sum.men }, 'm' + i); }
ok(c.loc(pack) === 'rear' && !c.d.pending, `a stand-down starts after ${R.everyMissions} field days: the platoon is at the rear base hub`);
ok(c.d.log[c.d.log.length - 1].notes.some((n) => /pulled back/.test(n)), 'the platoon is told it is going back to the rear');
ok(c.canLeave(pack), 'passes can be handed out at the personnel office');
// leave: quota, only active men, never the LT
const offer = c.leaveOffer(pack);
const ltName = sum.men.find((m) => m.isLt).name;
ok(offer.candidates.length > 10 && !offer.candidates.some((x) => x.name === ltName), `leave candidates exclude the LT, ${ltName} (${offer.candidates.length} men)`);
const picked = c.setLeave(pack, offer.candidates.slice(0, 10).map((x) => x.slot).concat(['nonsense:slot']));
ok(picked === R.leave.quota && c.d.leave.slots.length === R.leave.quota && !c.canLeave(pack), `leave is capped at the quota (${picked}) and handed out once`);
// the days: the rear hub, then back to the firebase where the platoon left it
const cal0 = c.d.cal; let notes = [], g = 0;
c.d.fb = c.d.fb || { site: 'x', built: {}, queue: [], details: {}, ready: {}, idle: {}, log: [] };
while (c.loc(pack) === 'rear' && g++ < 10) { notes.push(...c.endDay(pack)); }
ok(c.loc(pack) === 'firebase' && c.d.cal === cal0 + R.days, `the stand-down lasts ${R.days} days and ends at the firebase`);
ok(notes.some((l) => /stand-down is over/.test(l)), 'the last day says the stand-down is over');
ok(notes.filter((l) => /Saigon|bar fight|late|stockade|souvenir|hangover|rested/.test(l)).length >= 1, 'men on leave come back with a result');
ok(Object.values(c.people).some((p) => p.leaveTrips), 'leave trips are recorded on the men');
ok(c.d.pending && c.missionId(pack), 'tasking resumes after the stand-down (' + c.missionId(pack) + ')');
// over many seeds every leave outcome can happen, trouble can keep a man out of the next mission
const outs = new Set(); let missNext = 0;
for (let seed = 1; seed <= 300; seed++) {
  const people = Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['s:r:' + i, { name: 'N' + i, rank: 'PFC', role: 'rifleman', status: 'active' }]));
  const cp = new Campaign({ index: 0, done: 0, day: 0, cal: 5, seed, people, log: [], intensity: 0.4, leave: { slots: ['s:r:0', 's:r:1', 's:r:2'], picked: true } });
  for (const l of leaveReturn(pack, cp.d)) for (const o of R.leave.outcomes) if (l.includes(o.text.replace('{name}', '').trim().slice(0, 20))) outs.add(o.id);
  missNext += ['s:r:0', 's:r:1', 's:r:2'].filter((k) => people[k].status === 'recovering').length;
}
ok(outs.size === R.leave.outcomes.length, `all ${R.leave.outcomes.length} leave outcomes came up (${outs.size})`);
ok(missNext > 0, `trouble on leave can keep a man out of the next mission (${missNext})`);
// morale is nerve: low-morale men have less than high-morale men
const mk = (mo) => { const people = {}; const w0 = new World({ pack, seed: 8, missionId: 'patrol_contact' }); for (const u of w0.usUnits) people[u.slot] = { name: u.name, rank: u.rank, role: u.role, exp: u.exp, status: 'active', kills: 0, wounds: 0, missions: 1, morale: mo }; const w = new World({ pack, seed: 8, missionId: 'patrol_contact', roster: { people } }); return w.usUnits.reduce((s, u) => s + u.nerve, 0) / w.usUnits.length; };
ok(mk(95) > mk(20) * 1.12, `high morale means more nerve in the field (${mk(95).toFixed(2)} vs ${mk(20).toFixed(2)})`);
// understrength triggers a stand-down early
const weak = Campaign.fresh(5); weak.task(pack);
const wm = Array.from({ length: 10 }, (_, i) => ({ slot: 'x:r:' + i, name: 'W' + i, rank: 'PFC', role: 'rifleman', exp: 'seasoned', status: i < 3 ? 'ok' : 'down', kills: 0, wounds: [], isLt: false }));
weak.apply(pack, { men: wm, contact: true, usKIA: 0, usDown: 7 }, 'x');
ok(weak.loc(pack) === 'rear', 'a badly understrength platoon is pulled back at once');
// mission results move morale
const mc = Campaign.fresh(6); mc.task(pack); mc.d.people = { 'a:b:1': { name: 'Q', rank: 'PFC', role: 'rifleman', exp: 'green', status: 'active', kills: 0, wounds: 0, missions: 0 } };
mc.apply(pack, { men: [{ slot: 'a:b:1', name: 'Q', rank: 'PFC', role: 'rifleman', exp: 'green', status: 'wounded', kills: 0, wounds: [], isLt: false }], contact: true, usKIA: 2, usDown: 0 }, 'x');
ok(moraleOf(pack, mc.d.people['a:b:1']) < R.morale.start - 8, 'a firefight with deaths and a wound costs morale (' + moraleOf(pack, mc.d.people['a:b:1']) + ')');
// a day at the rear rests the men more than a day at the firebase
{
  const { stressOf } = await import('../src/sim/base/meters.js');
  const run = (loc) => { const { c: q, sum: sm } = campaignWithRoster(9); q.apply(pack, sm, 'x'); q.d.loc = loc; q.d.rearUntil = q.d.cal + 5; const people = Object.values(q.d.people).filter((p) => p.status === 'active'); for (const p of people) p.stress = 60; q.endDay(pack); return people.reduce((a, p) => a + stressOf(pack, p), 0) / Math.max(1, people.length); };
  const rear = run('rear'), fire = run('firebase');
  ok(rear < fire - 1, `a rear day recovers more stress than a firebase day (${rear.toFixed(1)} vs ${fire.toFixed(1)})`);
}
process.exit(fails ? 1 : 0);
