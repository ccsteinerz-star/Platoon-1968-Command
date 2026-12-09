// The return leg: reaching the objective is not the end. The platoon walks back to the wire, or is lifted out.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (missionId, seed, opts = {}) => {
  const w = new World({ pack, seed, missionId, returnLeg: true, ...opts });
  w.autoMine = true; let ranBack = false;
  for (let i = 0; i < 20 * 2400 && !w.result; i++) { w.step(); if (w.phase === 'return') ranBack = true; }
  return { w, ranBack };
};
// 1. a quiet walk patrol (no enemy): objective, then the return, then the end
const q = new World({ pack, seed: 4, missionId: 'patrol_contact', returnLeg: true, task: { quiet: true, override: {} } }); q.autoMine = true;
let sawReturn = false, atObjective = null;
for (let i = 0; i < 20 * 2400 && !q.result; i++) { q.step(); if (q.phase === 'return' && !sawReturn) { sawReturn = true; atObjective = q.time; } }
ok(sawReturn, 'reaching the checkpoint starts the return, it does not end the patrol');
ok(q.result && q.result.time > atObjective + 20, 'the patrol ends only after the walk back (' + (q.result && Math.round(q.result.time - atObjective)) + ' s later)');
ok(q.result && /wire|trail|home/i.test(q.result.text), 'the end text mentions the way home: ' + (q.result && q.result.text));
// 2. leg off: the old behaviour is untouched
const o = new World({ pack, seed: 4, missionId: 'patrol_contact', task: { quiet: true, override: {} } }); o.autoMine = true;
for (let i = 0; i < 20 * 2400 && !o.result; i++) o.step();
ok(o.result && o.phase === 'out', 'without the return leg the mission ends at the objective as before');
// 3. extraction missions end with a lift
let lifts = 0, n = 0;
for (const s of [1, 2, 3, 4]) { const { w, ranBack } = run('hot_lz', s); n++; if (w.result && ranBack && /lift|helicopter|slick/i.test(w.result.text) && w.ret.kind === 'extract') lifts++; if (w.result && w.result.outcome === 'ineffective') n--; }
ok(lifts >= 1, `hot LZ runs that were won end with a helicopter lift (${lifts} of ${n})`);
// 4. the ambush on the way home happens sometimes, never always
let amb = 0, tot = 0, fought = 0;
for (let s = 1; s <= 24; s++) { const w = new World({ pack, seed: 700 + s, missionId: 'patrol_contact', returnLeg: true, task: { quiet: true, override: {} } }); w.autoMine = true; for (let i = 0; i < 20 * 2400 && !w.result; i++) w.step(); if (w.ret) { tot++; if (w.ret.ambush) amb++; if (w.ret.ambush && w.usUnits.some((u) => u.status !== 'ok')) fought++; } }
ok(amb >= 1 && amb < tot, `return ambushes are possible but not certain (${amb} of ${tot} quiet patrols)`);
ok(fought >= 1, `a return ambush does real damage sometimes (${fought} of ${amb} caused casualties)`);
// 5. every mission, with the leg on, finishes and never produces NaN
for (const m of Object.keys(pack.missions)) { const { w } = run(m, 9); ok(!!w.result, `${m} finishes with the return leg on (${w.result && w.result.outcome})`); ok(w.usUnits.every((u) => Number.isFinite(u.x) && Number.isFinite(u.y)), `${m}: no NaN positions`); }
console.log(fails ? `${fails} FAILED` : 'all return-leg tests passed'); process.exit(fails ? 1 : 0);
