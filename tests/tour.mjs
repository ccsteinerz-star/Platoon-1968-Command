// Tour clock: calendar, DEROS per man, short-timers, rotation, holdovers, end of tour.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
import { advance } from '../src/sim/tour.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const T = pack.tour;
const mission = (c, contact = false) => { const w = new World({ pack, seed: 9, missionId: c.missionId(pack), roster: c.rosterView(), task: c.task(pack) }); for (let i = 0; i < 20 * 10; i++) w.step(); const s = { ...w.summary(), contact }; return { notes: c.apply(pack, s, 'm'), w }; };
const c = Campaign.fresh(33);
mission(c);
const people = Object.values(c.people), lt = people.find((p) => p.lt);
ok(people.every((p) => p.dep !== undefined), 'every man has a DEROS after the first mission');
ok(lt.dep === T.tourDays, `the Lieutenant serves the full tour (DEROS day ${lt.dep})`);
const rest = people.filter((p) => !p.lt);
ok(rest.every((p) => p.dep - c.d.cal >= T.initialRemaining[0] && p.dep - c.d.cal <= T.initialRemaining[1]), 'the starting platoon is part way through its tours');
ok(new Set(rest.map((p) => p.dep)).size > rest.length / 3, 'rotation dates are spread out, not all on one day');
ok(c.d.cal === T.daysPerMission, `a mission moves the calendar on ${T.daysPerMission} days`);
// rotation: a man whose tour is up goes home and is replaced by a green arrival
const c2 = Campaign.fresh(34); mission(c2);
const slot = Object.keys(c2.people).find((k) => !c2.people[k].lt && c2.people[k].role === 'Rifleman'), name = c2.people[slot].name;
c2.people[slot].dep = c2.d.cal + 2; const n2 = []; c2.advanceCalendar(pack, 3, n2);
ok(c2.people[slot].status === 'rotated' && n2.some((x) => x.includes(name) && /tour is up/.test(x)), `${name}'s tour is up and he goes home`);
{ let g = 0; while (c2.people[slot].status !== 'active' && g++ < 80) c2.advanceCalendar(pack, 1, []); }
const m2 = mission(c2); const repl = m2.w.usUnits.find((u) => u.slot === slot);
ok(repl && c2.people[slot].replacement && ['green', 'seasoned'].includes(repl.exp) && repl.name !== name, `a green replacement takes his slot (${repl && repl.name})`);
ok(c2.people[slot].status === 'active' && c2.people[slot].dep - c2.d.cal > (T.arrivalDays ?? T.tourDays) - 10, 'the new man has a fresh year to serve');
// out-processing: a week before DEROS the man is off the line
const c3 = Campaign.fresh(35); mission(c3);
const s3 = Object.keys(c3.people).find((k) => !c3.people[k].lt && c3.people[k].role === 'Rifleman');
c3.people[s3].dep = c3.d.cal + T.outprocessDays - 1; c3.advanceCalendar(pack, 0, []);
ok(c3.people[s3].status === 'outprocessing', 'a man within a week of DEROS is out-processing');
ok(!new World({ pack, seed: 4, missionId: 'patrol_contact', roster: c3.rosterView() }).usUnits.some((u) => u.slot === s3), 'out-processing men are not in the next mission');
// holdover: possible only when the area is warm, repeats are spaced out, men within the window are kept longer
let holds = 0, hotOnly = true, spaced = true;
for (let seed = 1; seed <= 300; seed++) {
  const mk = (int) => ({ seed, cal: 100, intensity: int, lastHold: undefined, people: { a: { name: 'A', rank: 'SGT', status: 'active', dep: 120, morale: 70 }, b: { name: 'B', rank: 'PFC', status: 'active', dep: 300, morale: 70 } } });
  const quiet = mk(0.1); advance(pack, quiet, 1); if (quiet.lastHold !== undefined) hotOnly = false;
  const hot = mk(0.8); const notes = advance(pack, hot, 1);
  if (hot.lastHold !== undefined) { holds++; if (!(hot.people.a.dep === 120 + T.hold.extra && hot.people.b.dep === 300 && hot.people.a.morale < 70 && notes.some((x) => /held/.test(x)))) hotOnly = false; const again = advance(pack, hot, 1); if (hot.lastHold !== 101) spaced = false; }
}
ok(holds > 10 && holds < 120, `holdovers happen sometimes when the area is hot (${holds} of 300)`);
ok(hotOnly, 'a holdover only extends men inside the window, costs them morale, and never happens in a quiet area');
ok(spaced, 'holdovers respect the cooldown');
// the whole tour: run campaign days with fake missions until the Lieutenant goes home
const c4 = Campaign.fresh(36); mission(c4, true); let steps = 0, offered = false, guard = 0;
while (!c4.d.over && guard++ < 500) {
  if (c4.d.staffOffer) { offered = true; c4.declineStaffJob(); }
  if (c4.loc(pack) === 'rear' && c4.dayOn(pack)) { let g = 0; while (c4.loc(pack) === 'rear' && !c4.d.over && g++ < 20) c4.endDay(pack); continue; }
  mission(c4, steps++ % 2 === 0);
}
ok(c4.d.over && c4.d.over.reason === 'tour', `the tour ends at the Lieutenant's DEROS (day ${c4.d.cal}, ${c4.d.done} missions)`);
ok(offered && c4.d.staffDeclined, 'the staff job was offered after six months and declined');
ok(Object.values(c4.people).filter((p) => p.status === 'rotated' || p.replacement).length > 5 || c4.d.log.some((l) => l.notes.some((x) => /tour is up/.test(x))), 'men rotated home during the year');
const c5 = Campaign.fresh(37); mission(c5); c5.d.cal = T.ltStaff.day; c5.advanceCalendar(pack, 1, []);
ok(c5.d.staffOffer === true, 'the staff job is offered at the six month mark'); c5.takeStaffJob(); ok(c5.d.over.reason === 'staff', 'taking the staff job ends the campaign');
// determinism
const run = () => { const x = Campaign.fresh(38); mission(x); for (let i = 0; i < 6; i++) { if (x.loc(pack) === 'rear' && x.dayOn(pack)) { let g = 0; while (x.loc(pack) === 'rear' && g++ < 20) x.endDay(pack); } mission(x); } return JSON.stringify([x.d.cal, x.d.lastHold, Object.values(x.people).map((p) => [p.dep, p.status])]); };
ok(run() === run(), 'the tour clock is deterministic for one campaign seed');
process.exit(fails ? 1 : 0);
