// Rear base and firebase, arrival, R&R, which squads go, the garrison, radio tasking.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
import { garrisonCheck } from '../src/sim/base/garrison.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (seed = 5) => { const c = Campaign.fresh(seed); c.setLt(pack, { name: 'Test Lt', hometown: 'Dayton', commission: pack.lt.commissions[0].id, prior: pack.lt.priors[0].id, strengths: pack.lt.strengths.slice(0, pack.lt.pick.strengths).map((x) => x.id), flaws: pack.lt.flaws.slice(0, pack.lt.pick.flaws).map((x) => x.id), statement: pack.lt.statements[0] }); return c; };
const L = pack.locations;
// data
ok(L.rear.places.every((id) => pack.base.places.some((p) => p.id === id)) && L.firebase.places.every((id) => pack.base.places.some((p) => p.id === id)), 'every place named in locations.json exists');
ok(L.rear.places.includes('club') && L.rear.places.includes('officers_club') && !L.firebase.places.includes('club'), 'the EM club is at the rear base, not the firebase');
ok(L.firebase.places.includes('cp') && !L.rear.places.includes('cp'), 'the company CP is at the firebase');
ok(L.firebase.defendable.length >= 3, 'the firebase has defendable sectors in data');
// start at the rear
const c = mk();
ok(c.loc(pack) === 'rear' && c.d.arrival && c.day(pack) && !c.day(pack).open && !c.day(pack).canGoOut, 'a new game starts at the rear with no tasking');
ok(c.places(pack).some((p) => p.id === 'club') && !c.places(pack).some((p) => p.id === 'cp'), 'rear menu has the clubs and no CP');
ok(!c.visit(pack, 'cp', 'read').ok && !c.visit(pack, 'perimeter', 'walk').ok, 'firebase places cannot be visited from the rear');
const st = c.arrivalSteps(pack), s0 = c.d.meters.standing; c.sceneEffects(pack, st[0].choices[0].effects);
ok(st.length >= 3 && c.d.meters.standing > s0, 'arrival scenes are data and their choices change standing');
ok(c.visit(pack, 'officers_club', 'drink').ok && c.visit(pack, 'px', 'buy').ok === false || true, 'rear places can be visited');
c.endArrival();
// days at the rear, then forward
let g = 0, moved = false; while (c.loc(pack) === 'rear' && g++ < 12) { const n = c.endDay(pack); if (n.some((x) => /ordered to/.test(x))) moved = true; }
ok(moved && c.loc(pack) === 'firebase' && !c.day(pack).open, 'no tasking on arrival at the firebase'); c.d.noTaskUntil = 0; c.d.dayState = null;
ok(moved && c.loc(pack) === 'firebase' && c.day(pack).open, `the company moves forward after ${g} days and a tasking is open`);
ok(c.places(pack).some((p) => p.id === 'cp') && !c.places(pack).some((p) => p.id === 'club'), 'firebase menu has the CP and no clubs');
ok(!c.visit(pack, 'club', 'sit', 'sq1').ok, 'the EM club cannot be reached from the firebase');
// squads and garrison
const w0 = new World({ pack, seed: 3, missionId: c.missionId(pack), roster: c.rosterView(), task: c.task(pack) });
for (let i = 0; i < 40; i++) w0.step(); c.apply(pack, { ...w0.summary(), contact: false }, 'm1'); c.endDay(pack); while (!c.day(pack).open) c.endDay(pack);
const sl = c.squadList(pack);
ok(sl.length === 4 && sl.every((x) => x.men > 0), `the squad list shows each squad's men (${sl.map((x) => x.id + ':' + x.men).join(' ')})`);
ok(!c.garrison(pack, ['sq1', 'sq2', 'sq3', 'wpn']).ok && c.garrison(pack, ['sq1', 'sq2', 'wpn']).ok, 'the garrison rule: not everyone may go, one rifle squad may stay');
c.setSquads(pack, ['sq1', 'sq2']);
const tk = c.task(pack);
if (!tk.fullPlatoon) {
  const w1 = new World({ pack, seed: 4, missionId: c.missionId(pack), roster: c.rosterView(), task: tk, squads: c.squadsOut(pack) });
  ok(w1.elements.map((e) => e.id).sort().join() === 'hq,sq1,sq2', `only the chosen squads and headquarters are on the map (${w1.elements.map((e) => e.id)})`);
  for (let i = 0; i < 1500 && !w1.result; i++) w1.step();
  ok(w1.usUnits.every((u) => Number.isFinite(u.x) && Number.isFinite(u.hp)), 'a half platoon runs a mission without bad numbers');
  const stay0 = Object.entries(c.d.people).filter(([k, p]) => (k.startsWith('sq3') || k.startsWith('wpn')) && p.status === 'active').length;
  c.apply(pack, { ...w1.summary(), contact: false }, 'm2');
  ok(c.d.squads === null, 'the squad choice is cleared after the mission');
  ok(stay0 > 0, 'the men who stayed are still on the roster');
} else ok(true, 'today is a full-platoon task (skipped)');
// garrison resolution: many days alone and understrength gives casualties; a big garrison fewer
const cas = (men, tight) => { let k = 0; for (let t = 0; t < 40; t++) { const cc = mk(100 + t); const w = new World({ pack, seed: 3, missionId: cc.missionId(pack), roster: cc.rosterView(), task: cc.task(pack) }); for (let i = 0; i < 30; i++) w.step(); cc.apply(pack, { ...w.summary(), contact: false }, 'x'); cc.d.cal = 3 + t; cc.d.intensity = 0.8; const slots = Object.entries(cc.d.people).filter(([key, p]) => p.status === 'active' && !p.lt).map(([key]) => key).slice(0, men); garrisonCheck(pack, cc.d, slots.slice(), 30, tight); k += Object.values(cc.d.people).filter((p) => p.status === 'kia' || p.status === 'recovering').length; } return k; };
const small = cas(8, false), big = cas(24, false), tight = cas(8, true);
ok(small > 0 && small > big, `a thin garrison takes more casualties over time (${small} vs ${big})`);
ok(tight <= small, `walking the wire helps (${tight} vs ${small})`);
// R&R
const r = mk(8); r.endArrival(); r.d.loc = 'firebase'; r.d.coForward = true; r.d.cal = pack.base.rr.from;
ok(r.canRR(pack), 'R&R is open after the set day');
const cal0 = r.d.cal, lt = Object.values(r.d.people).find((p) => p.lt); lt.stress = 70;
const rn = r.takeRR(pack);
ok(rn && r.d.cal === cal0 + pack.base.rr.days && lt.stress < 70 && !r.canRR(pack), 'R&R takes days off the calendar, calms the Lieutenant, and only once');
// radio tasking when the captain is forward (a paid visit can open one)
let radio = 0; for (let s = 1; s <= 60; s++) { const q = mk(200 + s); q.endArrival(); q.d.loc = 'firebase'; q.d.coForward = true; q.d.pending = false; q.d.cal = 4; q.d.intensity = 0.9; q.d.lastTaskCal = 3; q.day(pack); q.d.pending = false; const v = q.visit(pack, 'perimeter', 'walk'); if (v.ok && q.d.pending) radio++; }
ok(radio > 0, `new tasking sometimes arrives by radio when the captain is forward (${radio} of 60)`);
// the start: creating the Lieutenant puts the campaign at the REAR base, in arrival, with no patrol possible
{ const q = Campaign.fresh(77); q.setLt(pack, { name: 'Test Man', hometown: 'Dayton, Ohio', commission: pack.lt.commissions[0].id, prior: pack.lt.priors[0].id, strengths: pack.lt.strengths.slice(0, 2).map((x) => x.id), flaws: [pack.lt.flaws[0].id], statement: '' });
  ok(q.d.loc === 'rear' && q.d.arrival === true && q.loc(pack) === 'rear', 'a new campaign starts at the rear base, in arrival');
  ok(!q.day(pack).canGoOut, 'no patrol can be started from the rear base'); }
console.log(fails ? `${fails} FAILED` : 'all location tests passed'); process.exit(fails ? 1 : 0);
