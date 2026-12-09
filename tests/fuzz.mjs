// Fuzz test: random orders and support calls across many seeds. Checks exceptions, NaN, out-of-bounds, speed.
// Usage: node tests/fuzz.mjs [seeds=30]
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { isActive } from '../src/sim/units.js';
const pack = loadPack(), N = +process.argv[2] || 30;
const TYPES = ['move', 'halt', 'hold', 'assault', 'suppress', 'withdraw', 'casevac', 'overwatch', 'flankL', 'flankR', 'firemode'];
const problems = []; let steps = 0, ms = 0, outcomes = {};
for (let seed = 1; seed <= N; seed++) {
  const mids = Object.keys(pack.missions), w = new World({ pack, seed, missionId: mids[seed % mids.length], returnLeg: seed % 2 === 0 }), S = w.support, rnd = (a, b) => a + Math.random() * (b - a);
  let t0 = Date.now();
  try {
    for (let i = 0; i < 20 * 700 && !w.result; i++) {
      if (i % 100 === 0 && Math.random() < 0.6) {
        const el = w.elements[Math.floor(Math.random() * w.elements.length)], type = TYPES[Math.floor(Math.random() * TYPES.length)];
        const tgt = { x: w.lt.x + rnd(-120, 120), y: w.lt.y + rnd(-120, 120) };
        w.order(el.id, { type, x: tgt.x, y: tgt.y, pace: ['cautious', 'normal', 'fast'][Math.floor(Math.random() * 3)], route: ['quick', 'trail', 'direct'][Math.floor(Math.random() * 3)], formation: 'file', mode: ['free', 'return', 'hold', 'signal'][Math.floor(Math.random() * 4)], point: Math.random() < 0.5 }, Math.random() < 0.3);
      }
      if (i % 150 === 0 && Math.random() < 0.5) {
        const a = S.assets[Math.floor(Math.random() * S.assets.length)], cmds = S.commands(a), c = cmds[Math.floor(Math.random() * cmds.length)];
        const pt = { x: w.lt.x + rnd(-150, 150), y: w.lt.y + rnd(-150, 150) };
        S.request(a.id, c.id, pt, { confirm: Math.random() < 0.5 });
      }
      w.step(); steps++;
      if (i % 200 === 0) for (const u of w.units) if (!Number.isFinite(u.x + u.y + u.hp) || u.x < -5 || u.y < -5 || u.x > w.map.size + 5 || u.y > w.map.size + 5) { problems.push(`seed ${seed} t=${w.time.toFixed(0)}: bad unit ${u.name} (${u.x},${u.y},${u.hp})`); break; }
    }
  } catch (e) { problems.push(`seed ${seed}: EXCEPTION ${e.stack.split('\n').slice(0, 3).join(' | ')}`); }
  ms += Date.now() - t0; const o = w.result ? w.result.outcome : 'running'; outcomes[o] = (outcomes[o] || 0) + 1;
}
console.log(`seeds ${N}, steps ${steps}, ${(ms / steps).toFixed(3)} ms/step, outcomes`, outcomes);
console.log(problems.length ? 'PROBLEMS:\n' + [...new Set(problems)].slice(0, 12).join('\n') : 'no problems found');
process.exit(problems.length ? 1 : 0);
