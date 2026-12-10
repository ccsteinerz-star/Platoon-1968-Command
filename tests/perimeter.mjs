// Night attack: the platoon stands to on a perimeter, dug in as far as the base was built.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { missionBot } from '../src/sim/harness.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const task = { override: { night: true } };
const run = (built, seed) => {
  const w = new World({ pack, seed, missionId: 'firebase_attack', task, roster: { people: {}, fbBuilt: built } });
  const lz = w.map.lz, rs = w.units.filter((u) => u.side === 'us' && u.alive !== false).map((u) => Math.hypot(u.x - lz.x, u.y - lz.y));
  const dug = w.units.filter((u) => u.dugIn && u.side === 'us').length, n = rs.length;
  const b = {}; let t = 0; while (!w.result && w.time < 600) { w.step(); if (w.tick % 10 === 0) missionBot(w, b, { assault: false }); }
  return { n, dug, spread: Math.max(...rs), works: (w.fbWorks || []).length, kia: JSON.stringify(Object.entries(w.summary()).filter(([k]) => /kia|down|result/i.test(k))) };
};
const bare = run(null, 3), built = run({ fighting: 40, bunkers: 95, wire: 70 }, 3);
ok(bare.spread > 15 && bare.spread < 45, `ring layout, max radius ${bare.spread.toFixed(0)} m`);
ok(built.dug > bare.dug, `built base has more men dug in (${built.dug} vs ${bare.dug} of ${built.n})`);
ok(built.works > 0, `works drawn: ${built.works}`);
console.log('kia bare', bare.kia, 'built', built.kia);
console.log(fails ? fails + ' FAIL' : 'all ok'); process.exit(fails ? 1 : 0);
