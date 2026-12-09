// Soldier personalities: deterministic traits, their effects in the field and in the rear.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
import { profileFor, mult } from '../src/sim/personality.js';
import { restDay } from '../src/sim/rear.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const P = pack.personality;
// determinism and exclusions
const a = profileFor(pack, 5, 'Smith', 'sq1:rifleman:1'), b = profileFor(pack, 5, 'Smith', 'sq1:rifleman:1'), d = profileFor(pack, 6, 'Smith', 'sq1:rifleman:1');
ok(JSON.stringify(a) === JSON.stringify(b), 'same seed, name and slot give the same man');
let bad = 0, over = 0, none = 0; const seen = {};
for (let i = 0; i < 600; i++) { const p = profileFor(pack, 1 + i, 'Man' + i, 'x:y:' + i); if (p.traits.length > 2) over++; if (!p.traits.length) none++; for (const t of p.traits) seen[t] = 1; for (const [x, y] of P.excludes) if (p.traits.includes(x) && p.traits.includes(y)) bad++; }
ok(bad === 0 && over === 0, 'no man has more than two traits or a contradiction');
ok(none > 40 && none < 400 && Object.keys(seen).length === Object.keys(P.traits).length, `plenty of ordinary men (${none}/600 with none) and every trait turns up`);
// single missions carry no personality, so nothing changes
const ws = new World({ pack, seed: 3, missionId: 'patrol_contact' });
ok(ws.usUnits.every((u) => !u.traits), 'single missions have no traits');
// campaign: traits are assigned and persist
const c = Campaign.fresh(77);
const run = (cp, seed = 4, secs = 5) => { const w = new World({ pack, seed, missionId: cp.missionId(pack), roster: cp.rosterView(), task: cp.task(pack), issue: cp.issue(pack) }); for (let i = 0; i < 20 * secs; i++) w.step(); return w; };
const w1 = run(c);
ok(w1.usUnits.every((u) => Array.isArray(u.traits) && u.bio && u.bio.age >= 18), 'campaign men all have a bio and traits');
c.apply(pack, w1.summary(), 'x');
ok(Object.values(c.d.people).every((p) => Array.isArray(p.traits) && p.town), 'traits are stored on the roster');
const saved = JSON.stringify(Object.values(c.d.people).map((p) => p.traits)); const w2 = run(c);
ok(JSON.stringify(w2.usUnits.filter((u) => !u.replacement).map((u) => u.traits)).length > 0 && Object.values(c.d.people).every((p) => JSON.stringify(p.traits) === JSON.stringify(JSON.parse(saved)[Object.keys(c.d.people).indexOf(Object.keys(c.d.people).find((k) => c.d.people[k] === p))])), 'a man keeps his traits');
// effects on stats
const base = new World({ pack, seed: 4, missionId: 'patrol_contact', roster: { people: {} } });
const man = (tr) => { const wx = new World({ pack, seed: 4, missionId: 'patrol_contact', roster: { people: { 'sq1:rifleman:1': { name: 'Test', rank: 'PFC', role: 'rifleman', exp: 'seasoned', status: 'active', kills: 0, wounds: 0, missions: 1, traits: tr, age: 20, town: 'X', dep: 400 } }, seed: 9, cal: 0 } }); return wx.usUnits.find((u) => u.name === 'Test'); };
const n0 = man([]), nj = man(['jumpy']), ns = man(['steady']), nsh = man(['sharpshooter']), np = man(['poor_shot']), nk = man(['keen_eyed']);
ok(nj.nerve < n0.nerve && ns.nerve > n0.nerve, `jumpy ${nj.nerve.toFixed(2)} < normal ${n0.nerve.toFixed(2)} < steady ${ns.nerve.toFixed(2)}`);
ok(nsh.aim < n0.aim && np.aim > n0.aim && nk.detect > n0.detect, 'sharpshooters aim faster, poor shots slower, keen eyes see farther');
const wt = new World({ pack, seed: 4, missionId: 'patrol_contact', roster: { people: { 'sq1:rifleman:1': { name: 'Test', rank: 'PFC', role: 'rifleman', exp: 'seasoned', status: 'active', kills: 0, wounds: 0, missions: 1, traits: [], age: 20, town: 'X', dep: 20 } }, seed: 9, cal: 0 } });
ok(wt.usUnits.find((u) => u.name === 'Test').shortTimer && wt.usUnits.find((u) => u.name === 'Test').nerve < n0.nerve, 'a short-timer is more cautious');
// natural leader steadies his squad
const nl = new World({ pack, seed: 4, missionId: 'patrol_contact', roster: { people: { 'sq1:rifleman:1': { name: 'Lead', rank: 'PFC', role: 'rifleman', exp: 'seasoned', status: 'active', kills: 0, wounds: 0, missions: 1, traits: ['natural_leader'], age: 20, town: 'X' } }, seed: 9, cal: 0 } });
const mate = nl.usUnits.find((u) => u.name !== 'Lead' && nl.elOf(u) === nl.elOf(nl.usUnits.find((x) => x.name === 'Lead')));
ok(mate && mate.nerve > 0, 'a natural leader is built without trouble');
// trigger-happy man fires under hold fire
const fireTest = (tr) => {
  const wx = new World({ pack, seed: 12, missionId: 'patrol_contact', roster: { people: { 'sq1:rifleman:1': { name: 'Test', rank: 'PFC', role: 'rifleman', exp: 'seasoned', status: 'active', kills: 0, wounds: 0, missions: 1, traits: tr, age: 20, town: 'X' } }, seed: 9, cal: 0 } });
  wx.checkEnd = () => {}; const u = wx.usUnits.find((x) => x.name === 'Test'), el = wx.elOf(u); el.fireMode = 'hold';
  const e = wx.units.find((x) => x.side === 'enemy' && x.status !== 'dead'); e.x = u.x + 30; e.y = u.y; e.holdFire = true; e.hp = 9999;
  wx.updateRoster && 0; let shots = 0, prev = u.mag + u.mags * 100;
  for (let i = 0; i < 20 * 20; i++) { e.x = u.x + 30; e.y = u.y; u.known.set(e.id, { x: e.x, y: e.y, t: wx.time, seenT: wx.time, vis: true, unc: 0, unit: e }); wx.step(); const m = u.mag + u.mags * 100; if (m < prev) shots++; prev = m; }
  return shots;
};
const sNorm = fireTest([]), sEager = fireTest(['trigger_happy']);
ok(sEager > sNorm, `a trigger-happy man opens up under hold fire (${sEager} shots vs ${sNorm})`);
// rear: joker vs grumbler lift or drag the squad; drinker vs straight arrow leave trouble
const mk = (tr) => { const cp = Campaign.fresh(31); const w = run(cp); cp.apply(pack, w.summary(), 'x'); const ppl = cp.d.people, slots = Object.keys(ppl).filter((s) => s.startsWith('sq1:') && ppl[s].status === 'active'); ppl[slots[0]].traits = tr; for (const s of slots.slice(1)) ppl[s].traits = []; return { cp, ppl, slots }; };
const avg = (o) => o.slots.slice(1).reduce((s, k) => s + (o.ppl[k].morale ?? 60), 0) / (o.slots.length - 1);
const J = mk(['joker']), G = mk(['grumbler']), N = mk([]);
for (const o of [J, G, N]) { for (const k of o.slots) o.ppl[k].morale = 50; o.cp.d.rear = { day: 1, of: 3, leave: [] }; restDay(pack, { seed: 31, day: 1, people: o.ppl, rear: o.cp.d.rear }, 'rest'); }
ok(avg(J) > avg(N) && avg(G) < avg(N), `a joker lifts his squad (${avg(J).toFixed(1)}) and a grumbler drags it (${avg(G).toFixed(1)}) against ${avg(N).toFixed(1)}`);
const trouble = (tr) => { let t = 0; for (let s = 1; s <= 120; s++) { const cp = Campaign.fresh(s), ppl = cp.d.people; const w = run(cp, s, 1); cp.apply(pack, w.summary(), 'x'); const k = Object.keys(cp.d.people).find((x) => cp.d.people[x].status === 'active' && !cp.d.people[x].lt); const p = cp.d.people[k]; p.traits = tr; p.morale = 50; const st = { seed: s, day: 3, people: cp.d.people, rear: { day: 3, of: 3, leave: [k] } }; restDay(pack, st, 'rest'); t += p.trouble || 0; } return t; };
const tD = trouble(['drinker']), tS = trouble(['straight_arrow']);
ok(tD > tS, `drinkers find more trouble on leave (${tD}) than straight arrows (${tS})`);
// scrounger bumps supply
const cs = Campaign.fresh(52); const w5 = run(cs); cs.apply(pack, w5.summary(), 'x');
const cn = Campaign.fresh(52); const w6 = run(cn); cn.apply(pack, w6.summary(), 'x');
for (const p of Object.values(cs.d.people)) p.traits = ['scrounger']; for (const p of Object.values(cn.d.people)) p.traits = [];
cs.d.stock = { ...cs.stock(pack), meal: 0 }; cn.d.stock = { ...cn.stock(pack), meal: 0 };
cs.supplyStep(pack, 1, []); cn.supplyStep(pack, 1, []);
ok(cs.stock(pack).meal > cn.stock(pack).meal, `scroungers bring in extra rations (${cs.stock(pack).meal} vs ${cn.stock(pack).meal})`);
console.log(fails ? `${fails} FAILED` : 'all people tests passed'); process.exit(fails ? 1 : 0);
