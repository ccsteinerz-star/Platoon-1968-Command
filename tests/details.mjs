// Varied taskings: road, bridge, escort, cordon (map fights) and non-combat details (carry, train, wire, medcap) with decisions.
import { loadPack } from './loadpack.mjs';
import { Campaign } from '../src/sim/campaign.js';
import { World } from '../src/sim/world.js';
import { isDetail, resolveDetail } from '../src/sim/base/detail.js';
import { setDetail } from '../src/sim/base/fbuild.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (seed) => { const c = Campaign.fresh(seed); c.setLt(pack, { name: 'Test Man', hometown: 'Dayton, Ohio', commission: pack.lt.commissions[0].id, prior: pack.lt.priors[0].id, strengths: pack.lt.strengths.slice(0, 2).map((x) => x.id), flaws: [pack.lt.flaws[0].id], statement: '' }); c.seedRoster(pack, World); c.endArrival(); c.moveForward(pack, []); return c; };
const seen = {}; let unresolved = 0;
for (let s = 1; s <= 60; s++) { const c = mk(s); for (const inten of [0.2, 0.45, 0.7]) { c.d.intensity = inten; for (let day = 0; day < 6; day++) { c.d.day = day + s; c.d.task = null; const t = c.task(pack); seen[t.id] = (seen[t.id] || 0) + 1; if (/\{dir\}|\{co\}|\{callsign\}/.test(t.order + t.override.brief)) unresolved++; } } }
for (const id of ['patrol', 'cache', 'ambush', 'sniper', 'bunkers', 'lzsecure', 'lzhold', 'medevac', 'recon', 'perimeter', 'road', 'bridge', 'escort', 'cordon', 'carry']) ok(seen[id] > 0, `tasking "${id}" is offered (${seen[id] || 0} times)`);
ok(unresolved === 0, 'no tasking text keeps an unfilled {placeholder}');
// conditions: training only with green men, the wire only while it is thin
const c = mk(3); for (const p of Object.values(c.d.people)) if (p.exp === 'green') p.exp = 'seasoned'; let tr = 0; for (let day = 0; day < 80; day++) { c.d.day = day; c.d.task = null; if (c.task(pack).id === 'train') tr++; }
ok(tr === 0, 'the training detail is not offered when nobody is green');
const c2 = mk(4); for (const st of pack.fbuild.structures) c2.d.fb.built[st.id] = st.labor; let wr = 0; for (let day = 0; day < 80; day++) { c2.d.day = day; c2.d.task = null; if (c2.task(pack).id === 'wire') wr++; }
ok(wr === 0, 'the wire detail is not offered when the perimeter is finished');
// map tasks load into the sim and run
for (const id of ['road', 'bridge', 'escort', 'cordon']) { const cc = mk(11); cc.d.lastTask = null; let t = null; for (let day = 0; day < 400 && !(t && t.id === id); day++) { cc.d.day = day; cc.d.task = null; t = cc.task(pack); }
  ok(t && t.id === id, `can draw "${id}"`); if (t && t.id === id) { const w = new World({ pack, seed: 3, missionId: t.mission, task: t, roster: cc.rosterView() }); for (let i = 0; i < 20 * 30; i++) w.step(); ok(w.usUnits.every((u) => Number.isFinite(u.x)), `"${id}" runs on the ${t.mission} map: ${w.mission.title}`); } }
// details resolve: decisions have effects and sometimes costs
const dc = mk(8); const trust0 = dc.d.meters.trust, tk = { id: 'medcap' };
const r1 = resolveDetail(pack, dc.d, 'medcap', 'friendly', null); ok(dc.d.meters.trust > trust0 && /\w/.test(r1.text), 'a decision changes trust and gives a result: ' + r1.text.slice(0, 70));
let hurt = 0, quiet = 0; for (let s = 1; s <= 120; s++) { const q = mk(500 + s); q.d.cal = s; const r = resolveDetail(pack, q.d, 'carry', 'split', null); if (r.incident) hurt++; else quiet++; }
ok(hurt > 5 && quiet > 20, `the riskiest choice sometimes goes wrong (${hurt} of 120) and usually does not`);
const t0 = mk(9), m0 = Object.entries(t0.d.people).find(([k, p]) => k.startsWith('sq1:') && p.exp === 'green'); if (m0) { const dr = m0[1].drill || 0; resolveDetail(pack, t0.d, 'train', 'hard', ['sq1']); ok((m0[1].drill || 0) > dr, 'a hard training day raises drill'); }
const w0 = mk(10), b0 = Object.values(w0.d.fb.built).reduce((a, b) => a + b, 0); resolveDetail(pack, w0.d, 'wire', 'all', ['sq1', 'sq2']); ok(Object.values(w0.d.fb.built).reduce((a, b) => a + b, 0) > b0, 'the wire detail puts labor into the build queue');
// the whole flow through the campaign
const fc = mk(12); fc.d.pending = true; fc.d.task = { id: 'carry', kind: 'detail', mission: 'patrol_contact', title: 'x', day: fc.d.day, override: {}, order: '' }; const blocks = fc.day(pack).left, done0 = fc.d.done;
const rr = fc.runDetail(pack, 'careful', ['sq1']); ok(fc.d.done === done0 + 1 && fc.day(pack).left < blocks && !fc.d.pending, 'running a detail uses the blocks, closes the tasking and is logged');
console.log(fails ? `${fails} FAILED` : 'all detail tests passed'); process.exit(fails ? 1 : 0);
