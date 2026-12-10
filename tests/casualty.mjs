// A death must cost something: morale, stress, trust, and the company debrief must not say "nothing lost" (Playtest 2).
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
import { moraleOf } from '../src/sim/rear.js';
import { stressOf } from '../src/sim/base/meters.js';
import { debrief } from '../src/sim/company.js';
import { formView } from '../src/sim/base/cast.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
function fresh(seed) { const c = Campaign.fresh(seed), w = new World({ pack, seed: 3, missionId: c.missionId(pack), roster: c.rosterView(), task: c.task(pack) }); for (let i = 0; i < 400; i++) w.step(); return { c, sum: w.summary() }; }
const { c, sum } = fresh(31);
c.apply(pack, { ...sum, contact: false, usKIA: 0, usDown: 0 }, 'quiet');
const base = Object.fromEntries(Object.entries(c.d.people).map(([k, p]) => [k, { m: moraleOf(pack, p), s: stressOf(pack, p) }]));
// a mine kills one rifleman of 1st squad; there is no "contact"
const men = sum.men.map((m) => ({ ...m }));
const victim = men.find((m) => m.slot.startsWith('sq1:') && !m.isLt); victim.status = 'dead';
const t0 = c.d.meters.trust;
c.apply(pack, { ...sum, men, contact: false, usKIA: 1, usDown: 0 }, 'Mine trail');
const note = c.d.dayNotes || [];
const mates = Object.entries(c.d.people).filter(([k, p]) => k.startsWith('sq1:') && k !== victim.slot && p.status === 'active');
const others = Object.entries(c.d.people).filter(([k, p]) => !k.startsWith('sq1:') && p.status === 'active');
const dm = (list) => list.reduce((a, [k, p]) => a + (moraleOf(pack, p) - base[k].m), 0) / Math.max(1, list.length);
const ds = (list) => list.reduce((a, [k, p]) => a + (stressOf(pack, p) - base[k].s), 0) / Math.max(1, list.length);
ok(dm(others) < -2, `a death with no contact still costs the platoon morale (${dm(others).toFixed(1)})`);
ok(dm(mates) < dm(others) - 1, `his own squad takes it harder (${dm(mates).toFixed(1)} vs ${dm(others).toFixed(1)})`);
ok(ds(others) > 0, `and stress goes up (${ds(others).toFixed(1)})`);
ok(c.d.meters.trust !== t0, `trust moves (${t0} -> ${c.d.meters.trust})`);
const said = new Set(); for (let t = 0; t < 40; t++) said.add(debrief(pack, { usKIA: 1, usDown: 0, contact: false, time: t * 11 }));
ok([...said].every((s) => !/nothing lost/i.test(s)), 'the company never says "nothing lost" after a death');
ok(said.size >= 2, `the debrief has several ways to say it (${said.size})`);
// a platoon nearly wiped out is not steady
const { c: c2, sum: s2 } = fresh(32);
const m2 = s2.men.map((m, i) => ({ ...m, status: i % 2 === 0 && !m.isLt ? 'dead' : m.status }));
c2.apply(pack, { ...s2, men: m2, contact: true, usKIA: m2.filter((m) => m.status === 'dead').length, usDown: 0 }, 'Night attack');
const alive = Object.values(c2.d.people).filter((p) => p.status === 'active');
const avg = alive.reduce((a, p) => a + moraleOf(pack, p), 0) / Math.max(1, alive.length);
ok(avg < 45, `after losing half the platoon the survivors' morale is low (${avg.toFixed(0)})`);
// the after-action report only offers what could have happened (Playtest 2: it listed support nobody called and enemy dead nobody counted)
{
  const texts = (d) => formView(pack, d, 'aar').fields.map((f) => f.options.map((o) => o.text));
  const mine = { lastMission: { contact: 0, kia: 1, down: 0, enemyKIA: 0, supportCalls: 0 } };
  const t = texts(mine).flat().join(' | ');
  ok(!/blood trails|drag marks/.test(t), 'no contact: the report does not offer to round up enemy dead');
  ok(!/fire missions|blame the gunners/.test(t), 'no support called: the report does not mention fire missions');
  ok(/No support was called/.test(t) && /No contact, no enemy losses/.test(t), 'the truthful lines say so plainly');
  ok(!/bunched/.test(t), 'nothing about bunching, which the game never showed');
  const fight = { lastMission: { contact: 1, kia: 2, down: 1, enemyKIA: 4, supportCalls: 3 } };
  const t2 = texts(fight).flat().join(' | ');
  ok(/4 enemy dead/.test(t2) && /3 fire missions/.test(t2) && /blood trails/.test(t2) && /blame the gunners/.test(t2), 'after a fight with support, the real numbers and the tempting lies are offered');
  const fv = formView(pack, fight, 'aar'); ok(fv.fields.every((f) => f.options.length >= 2), 'every blank still has a truth and a lie to choose from after a fight');
  const peace = formView(pack, { lastMission: { contact: 0, kia: 0, down: 0, enemyKIA: 0, supportCalls: 0 } }, 'aar');
  ok(peace.fields.every((f) => f.options.length === 1 && f.options[0].truth), 'after a quiet patrol there is nothing to lie about');
}
process.exit(fails ? 1 : 0);
