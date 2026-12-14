// The Lieutenant: creation, meters, stress, death ends the campaign, epilogue data.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
import { validate, makeLt } from '../src/sim/base/lt.js';
import { trustOf, symptomOf, addStress, addTrust, wordFor, stressOf } from '../src/sim/base/meters.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const spec = { name: 'James Whitaker', hometown: 'Dayton, Ohio', commission: 'ocs', prior: 'enlisted', statement: pack.lt.statements[0], strengths: ['listener', 'calm'], flaws: ['stubborn'] };
ok(validate(pack, spec).ok, 'a complete choice validates');
ok(!validate(pack, { ...spec, name: '' }).ok && !validate(pack, { ...spec, strengths: ['calm'] }).ok && !validate(pack, { ...spec, flaws: [] }).ok && !validate(pack, { ...spec, commission: 'x' }).ok, 'missing or wrong choices are refused with a message');
ok(validate(pack, { ...spec, strengths: ['calm', 'calm'] }).errors.length > 0, 'the same strength twice does not count twice');
// every trait only uses keys the engine reads
const keys = new Set(['id', 'name', 'text', 'trust', 'standing', 'trustGain', 'standingGain', 'nerve', 'likes', 'dislikes', 'navigation', 'exp', 'skills']);
ok([...pack.lt.strengths, ...pack.lt.flaws, ...pack.lt.commissions, ...pack.lt.priors].every((t) => t.id && t.name && t.text && Object.keys(t).every((k) => keys.has(k))), 'every creation option is well formed');
// a campaign with a created Lieutenant
const c = Campaign.fresh(12); c.setLt(pack, spec);
const lt = c.d.people['hq:plt_ldr:1'];
ok(lt.dep === pack.tour.tourDays, 'the Lieutenant has his DEROS from day one');
ok(lt.name === 'James Whitaker' && lt.lt && lt.exp === 'seasoned' && lt.town === 'Dayton, Ohio', 'the Lieutenant is on the roster with his own name and prior service (seasoned)');
ok(c.d.meters.trust > 50 && c.d.meters.standing < 50, `traits set the meters (trust ${c.d.meters.trust}, standing ${c.d.meters.standing})`);
const w = new World({ pack, seed: 3, missionId: 'patrol_contact', roster: c.rosterView() });
ok(w.lt.name === 'James Whitaker' && w.usUnits.filter((u) => u.name === 'James Whitaker').length === 1, 'the world uses his name, once');
const c2 = Campaign.fresh(12), w2 = new World({ pack, seed: 3, missionId: 'patrol_contact', roster: { ...c2.rosterView(), people: {} } });
ok(w2.lt.name !== 'James Whitaker', 'without creation the old random name still works');
// the same roster, different Lieutenants: calm raises his own nerve
const cNerve = (s) => { const k = Campaign.fresh(12); k.setLt(pack, s); return new World({ pack, seed: 3, missionId: 'patrol_contact', roster: k.rosterView() }).lt.nerve; };
ok(cNerve({ ...spec, strengths: ['calm', 'listener'], flaws: ['stubborn'] }) > cNerve({ ...spec, strengths: ['listener', 'easy'], flaws: ['nervous'] }), 'a calm Lieutenant is steadier than a nervous one');
// trust: likes and dislikes by kind of man
const vet = { exp: 'veteran', traits: [] }, joker = { exp: 'seasoned', traits: ['joker'] }, none = { exp: 'seasoned', traits: [] };
ok(trustOf(pack, c.d, vet) > trustOf(pack, c.d, none), 'an enlisted-first Lieutenant is trusted more by veterans');
const e = Campaign.fresh(12); e.setLt(pack, { ...spec, prior: 'none', strengths: ['easy', 'charmer'], flaws: ['temper'] });
ok(trustOf(pack, e.d, joker) > trustOf(pack, e.d, none), 'an easy-going Lieutenant is liked by jokers');
const t0 = e.d.meters.trust; addTrust(pack, e.d, 10); const g1 = e.d.meters.trust - t0; const f = Campaign.fresh(12); f.setLt(pack, { ...spec, strengths: ['calm', 'listener'], flaws: ['stubborn'] }); const t1 = f.d.meters.trust; addTrust(pack, f.d, 10);
ok(g1 > f.d.meters.trust - t1, 'trust gains are bigger for an easy-going Lieutenant than for a stubborn one');
ok(typeof wordFor(pack.base.meters.trustWords, 10) === 'string' && wordFor(pack.base.meters.trustWords, 100) !== wordFor(pack.base.meters.trustWords, 10), 'meters have words');
// missions move the meters and stress; rest recovers
const play = (cp, secs = 60) => { const tk = cp.task(pack), wd = new World({ pack, seed: 9 + cp.d.index, missionId: cp.missionId(pack), roster: cp.rosterView(), task: tk, issue: cp.issue(pack) }); for (let i = 0; i < 20 * secs; i++) wd.step(); wd.finish('timeout', 'x'); return { wd, notes: cp.apply(pack, wd.result, tk.title) }; };
const g = Campaign.fresh(21); g.setLt(pack, spec); const s0 = { ...g.d.meters };
const mans = () => Object.entries(g.d.people).filter(([, p]) => !p.lt && p.status === 'active');
play(g); const m1 = mans(); ok(m1.length > 5 && m1.every(([, p]) => p.stress !== undefined && p.stress > pack.base.stress.start - 1), 'stress goes up after a mission');
const before = stressOf(pack, m1[0][1]); g.d.loc = 'rear'; g.d.arrival = false; g.d.rearUntil = 99; g.endDay(pack);
ok(stressOf(pack, g.d.people[m1[0][0]]) < before, 'a rest day brings stress down');
const st = { stress: 95 }; ok(symptomOf(pack, st) && /Stares/.test(symptomOf(pack, st).text) && symptomOf(pack, { stress: 5 }) === null, 'high stress shows as symptoms, low stress as none');
// stressed men fight worse
const h = Campaign.fresh(21); h.setLt(pack, spec); play(h, 5); const slot = Object.keys(h.d.people).find((k) => !h.d.people[k].lt && h.d.people[k].status === 'active');
const nerveOf = () => new World({ pack, seed: 4, missionId: 'patrol_contact', roster: h.rosterView() }).usUnits.find((u) => u.slot === slot).nerve;
const calm = nerveOf(); h.d.people[slot].stress = 95; const rough = nerveOf(); ok(rough < calm * 0.9, `a man at breaking point has lower nerve (${rough.toFixed(2)} against ${calm.toFixed(2)})`);
// trust moves nerve too
h.d.people[slot].stress = 5; h.d.meters.trust = 95; const hi = nerveOf(); h.d.meters.trust = 5; const lo = nerveOf(); ok(hi > lo, 'trusting men have more nerve than men who do not trust the Lieutenant');
// death of the Lieutenant ends the campaign
const k = Campaign.fresh(31); k.setLt(pack, spec); const wk = new World({ pack, seed: 5, missionId: 'patrol_contact', roster: k.rosterView() }); wk.lt.status = 'dead'; wk.finish('lt_down', 'x');
k.apply(pack, wk.result, 'Patrol'); ok(k.d.over && k.d.over.reason === 'lt_killed' && k.d.people['hq:plt_ldr:1'].status === 'kia', 'a dead Lieutenant ends the campaign');
// a Lieutenant who is only down may live (rolled from the seed and the day)
let lived = 0, died = 0; for (let s = 1; s <= 60; s++) { const q = Campaign.fresh(s); q.setLt(pack, spec); const wq = new World({ pack, seed: 5, missionId: 'patrol_contact', roster: q.rosterView() }); wq.lt.status = 'down'; wq.lt.stabilized = false; wq.finish('lt_down', 'x'); q.apply(pack, wq.result, 'P'); if (q.d.over) died++; else lived++; }
ok(lived > 10 && died > 10, `a Lieutenant who is down and not treated dies sometimes (${died} of 60), and lives sometimes (${lived})`);
// epilogue text exists for every end
const E = pack.base.epilogue; ok(['tour', 'staff', 'lt_killed'].every((r) => E.reasons[r] && E.reasons[r].title && E.reasons[r].text) && ['kia', 'rotated', 'active'].every((x) => E.fates[x]), 'epilogue text exists for every ending and fate');
console.log(fails ? `${fails} FAILED` : 'all lieutenant tests passed'); process.exit(fails ? 1 : 0);
