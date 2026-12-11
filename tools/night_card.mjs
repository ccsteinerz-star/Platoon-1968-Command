// Night attack scorecard: the firebase night attack against a passive platoon at three levels of digging in.
// Usage: node tools/night_card.mjs [runs=16]   (use PACK_TWEAK to try a number without editing data)
import { loadPack } from '../tests/loadpack.mjs';
import { World } from '../src/sim/world.js';
const pack = loadPack(), N = Number(process.argv[2] || 16);
const labor = (id) => pack.fbuild.structures.find((s) => s.id === id).labor;
const levels = { bare: {}, 'some pits': { fighting: labor('fighting') * 0.5 }, 'built hill': { fighting: labor('fighting'), bunkers: labor('bunkers') * 0.6, wire: labor('wire') } };
for (const [name, built] of Object.entries(levels)) {
  let kia = 0, down = 0, wnd = 0, en = 0, lt = 0, rounds = 0;
  for (let s = 1; s <= N; s++) {
    const w = new World({ pack, seed: s * 17, missionId: 'firebase_attack', task: { override: { night: true } }, roster: { people: {}, fbBuilt: built } });
    w.autoMine = true; while (!w.result && w.time < 600) { w.step(); if (w.tick % 20 === 0) for (const e of w.elements) if (e.fireMode !== 'free') w.order(e.id, { type: 'firemode', mode: 'free' }); }
    const r = w.result || w.summary(); kia += r.usKIA; down += r.usDown; wnd += r.usWounded; en += r.enemyKIA; if (r.outcome === 'lt_down') lt++; rounds += r.usRounds;
  }
  console.log(name.padEnd(11), `KIA ${(kia / N).toFixed(1)}  down ${(down / N).toFixed(1)}  wounded ${(wnd / N).toFixed(1)}  | enemy down ${(en / N).toFixed(1)} | LT down ${lt}/${N} | our rounds ${Math.round(rounds / N)}`);
}
