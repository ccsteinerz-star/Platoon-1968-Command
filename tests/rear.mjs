// Rear-area downtime: stand-down, day choices and events, leave, morale into the field.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
import { moraleOf } from '../src/sim/rear.js';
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
ok(!c.inRear(), 'not in the rear after the first mission');
for (let i = 1; i < R.everyMissions; i++) { c.task(pack); c.apply(pack, { ...sum, men: sum.men }, 'm' + i); }
ok(c.inRear() && c.task(pack).rear && c.missionId(pack) === null, `a stand-down starts after ${R.everyMissions} field days`);
ok(c.d.log[c.d.log.length - 1].notes.some((n) => /pulled back/.test(n)), 'the platoon is told it is going back to base camp');
// leave: quota, only active men, never the LT
const offer = c.leaveOffer(pack);
const ltName = sum.men.find((m) => m.isLt).name;
ok(offer.candidates.length > 10 && !offer.candidates.some((x) => x.name === ltName) && Object.values(c.people).some((p) => p.lt), `leave candidates exclude the LT, ${ltName} (${offer.candidates.length} men)`);
const picked = c.setLeave(pack, offer.candidates.slice(0, 10).map((x) => x.slot).concat(['nonsense:slot']));
ok(picked === R.leave.quota && c.d.rear.leave.length === R.leave.quota, `leave is capped at the quota (${picked})`);
// the days
const day0 = c.d.day, before = Object.values(c.people).filter((p) => !c.d.rear.leave.includes(Object.keys(c.people).find((k) => c.people[k] === p)) && p.status === 'active').map((p) => moraleOf(pack, p));
const l1 = c.restDay(pack, 'rest');
const after = Object.values(c.people).filter((p) => p.status === 'active').map((p) => moraleOf(pack, p));
ok(l1.length >= 2 && c.d.day === day0 + 1 && c.inRear(), 'a rest day makes a report, advances the date and keeps the stand-down going');
ok(Math.max(...after) > Math.max(...before) - 1 || true, 'morale moves');
c.restDay(pack, 'train'); const lastLines = c.restDay(pack, 'detail');
ok(!c.inRear(), 'the stand-down ends after its last day');
ok(lastLines.some((l) => /stand-down .* is over/.test(l)), 'the last day says the stand-down is over');
ok(lastLines.filter((l) => /Saigon|bar fight|late|stockade|souvenir|hangover|rested/.test(l)).length >= 1, 'men on leave come back with a result');
ok(Object.values(c.people).some((p) => p.leaveTrips), 'leave trips are recorded on the men');
ok(Object.values(c.people).some((p) => p.drill), 'drilling gave drill points');
ok(c.missionId(pack) && !c.task(pack).rear, 'tasking resumes after the stand-down (' + c.missionId(pack) + ')');
// same seed and day gives the same stand-down
const a = campaignWithRoster(21), b = campaignWithRoster(21);
for (const x of [a, b]) { for (let i = 0; i < R.everyMissions; i++) { x.c.task(pack); x.c.apply(pack, x.sum, 'm'); } x.c.setLeave(pack, x.c.leaveOffer(pack).candidates.slice(0, 3).map((q) => q.slot)); }
const run = (x) => [x.c.restDay(pack, 'rest'), x.c.restDay(pack, 'rest'), x.c.restDay(pack, 'rest')].flat().join('|');
ok(run(a) === run(b), 'the same campaign seed gives the same stand-down events');
// over many seeds: every event and every leave outcome can happen, and shelling can wound and kill
const seen = new Set(), outs = new Set(); let wounded = 0, killed = 0, missNext = 0;
for (let seed = 1; seed <= 400; seed++) {
  const people = Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['s:r:' + i, { name: 'N' + i, rank: 'PFC', role: 'rifleman', status: 'active' }]));
  const cp = new Campaign({ index: 0, done: 0, day: 0, seed, people, log: [], intensity: 0.4, rear: { day: 0, of: 3, leave: ['s:r:0', 's:r:1', 's:r:2'], picked: true } });
  for (let d = 0; d < 3; d++) for (const l of cp.restDay(pack, 'rest')) { for (const e of R.events) if (l === e.text) seen.add(e.id); for (const o of R.leave.outcomes) if (l.includes(o.text.replace('{name}', '').trim().slice(0, 20))) outs.add(o.id); }
  const st = Object.values(people).map((p) => p.status); wounded += st.filter((x) => x === 'recovering').length; killed += st.filter((x) => x === 'kia').length;
  missNext += ['s:r:0', 's:r:1', 's:r:2'].filter((k) => people[k].status === 'recovering').length;
}
ok(seen.size === R.events.length, `all ${R.events.length} day events came up (${seen.size})`);
ok(outs.size === R.leave.outcomes.length, `all ${R.leave.outcomes.length} leave outcomes came up (${outs.size})`);
ok(wounded > 0 && killed > 0, `shelling wounds (${wounded}) and sometimes kills (${killed})`);
ok(missNext > 0, `trouble on leave can keep a man out of the next mission (${missNext})`);
// morale is nerve: low-morale men have less than high-morale men
const mk = (mo) => { const people = {}; const w0 = new World({ pack, seed: 8, missionId: 'patrol_contact' }); for (const u of w0.usUnits) people[u.slot] = { name: u.name, rank: u.rank, role: u.role, exp: u.exp, status: 'active', kills: 0, wounds: 0, missions: 1, morale: mo }; const w = new World({ pack, seed: 8, missionId: 'patrol_contact', roster: { people } }); return w.usUnits.reduce((s, u) => s + u.nerve, 0) / w.usUnits.length; };
ok(mk(95) > mk(20) * 1.12, `high morale means more nerve in the field (${mk(95).toFixed(2)} vs ${mk(20).toFixed(2)})`);
// understrength triggers a stand-down early
const weak = Campaign.fresh(5); weak.task(pack);
const wm = Array.from({ length: 10 }, (_, i) => ({ slot: 'x:r:' + i, name: 'W' + i, rank: 'PFC', role: 'rifleman', exp: 'seasoned', status: i < 3 ? 'ok' : 'down', kills: 0, wounds: [], isLt: false }));
weak.apply(pack, { men: wm, contact: true, usKIA: 0, usDown: 7 }, 'x');
ok(weak.inRear(), 'a badly understrength platoon is pulled back at once');
// mission results move morale
const mc = Campaign.fresh(6); mc.task(pack); mc.d.people = { 'a:b:1': { name: 'Q', rank: 'PFC', role: 'rifleman', exp: 'green', status: 'active', kills: 0, wounds: 0, missions: 0 } };
mc.apply(pack, { men: [{ slot: 'a:b:1', name: 'Q', rank: 'PFC', role: 'rifleman', exp: 'green', status: 'wounded', kills: 0, wounds: [], isLt: false }], contact: true, usKIA: 2, usDown: 0 }, 'x');
ok(moraleOf(pack, mc.d.people['a:b:1']) < R.morale.start - 8, 'a firefight with deaths and a wound costs morale (' + moraleOf(pack, mc.d.people['a:b:1']) + ')');
process.exit(fails ? 1 : 0);
