// Replacements trickle in, wounded return after weeks, a full platoon is rare.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
import { vacancies } from '../src/sim/base/personnel.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const c = Campaign.fresh(21), w = new World({ pack, seed: 3, missionId: c.missionId(pack), roster: c.rosterView(), task: c.task(pack) });
for (let i = 0; i < 40; i++) w.step();
c.apply(pack, { ...w.summary(), contact: false }, 'm0'); c.d.cal = 0;
const riflemen = Object.keys(c.people).filter((k) => k.endsWith(':rifleman:1') || k.endsWith(':rifleman:2') || k.endsWith(':rifleman:3') || k.endsWith(':grenadier:1')).slice(0, 8);
for (const k of riflemen) { c.people[k].status = 'kia'; c.people[k].diedCal = 0; }
const v0 = vacancies(c.people, c.d.vacant).length;
const v00 = Object.keys(c.d.vacant || {}).length;
ok(v0 === riflemen.length + v00, `${v0} slots are empty after the deaths`);
// the next mission goes out short: nobody appears out of thin air
const w2 = new World({ pack, seed: 4, missionId: c.missionId(pack), roster: c.rosterView(), task: c.task(pack) });
const inField = riflemen.filter((k) => w2.usUnits.some((u) => u.slot === k)).length;
ok(inField === 0, `none of the dead men's slots is filled in the field (${inField})`);
// days pass: replacements arrive one at a time, green or seasoned, never all at once
const arrivals = []; let maxPerDay = 0;
for (let day = 1; day <= 40; day++) { const notes = []; c.advanceCalendar(pack, 1, notes); const n = notes.filter((x) => /reports to the platoon/.test(x)).length; maxPerDay = Math.max(maxPerDay, n); arrivals.push(n); }
const total = arrivals.reduce((a, b) => a + b, 0);
ok(arrivals[0] <= 1, 'at most one man arrives the day after the deaths');
ok(total > 0 && total <= v0 + 3, `replacements arrive over the weeks (${total} in 40 days)`);
ok(maxPerDay <= 4, `at most a few arrive on one day (max ${maxPerDay})`);
ok(Object.values(c.people).filter((p) => p.replacement).every((p) => ['green', 'seasoned'].includes(p.exp)), 'arrivals are green (or occasionally seasoned)');
// wounded: out for weeks, by worst wound
const c2 = Campaign.fresh(22), w3 = new World({ pack, seed: 5, missionId: c2.missionId(pack), roster: c2.rosterView(), task: c2.task(pack) });
for (let i = 0; i < 40; i++) w3.step();
const u = w3.usUnits.find((x) => x.role === 'rifleman'); u.status = 'down'; u.evac = true; u.wounds.push({ t: 1, dmg: 60, sev: 'critical', what: 'gunshot', loc: 'chest' });
const notes = c2.apply(pack, { ...w3.summary(), contact: false }, 'm');
const p = c2.people[u.slot];
ok(p.status === 'recovering' && p.returnCal - c2.d.cal >= 30, `a critically wounded man is out at least 30 days (back day ${p.returnCal})`);
ok(notes.some((x) => /weeks/.test(x)), 'the report says how long');
let g = 0; const before = p.status; while (p.status === 'recovering' && g++ < 100) c2.advanceCalendar(pack, 1, []);
ok(before === 'recovering' && p.status === 'active' && g >= 30, `he returns after ${g} days`);
console.log(fails ? `${fails} FAILED` : 'all personnel tests passed'); process.exit(fails ? 1 : 0);
