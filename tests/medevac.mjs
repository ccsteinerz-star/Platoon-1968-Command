// Medevac pickup zone: a booby trap wounds the lead squad; call the dustoff and hold until the last wounded man is loaded.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
ok(pack.company.tasks.some((t) => t.mission === 'medevac_pz'), 'company offers a dustoff tasking');
const res = { good: {}, never: {} }; let blasted = 0, evacd = 0, ran = 0;
for (const mode of ['good', 'never']) for (let s = 1; s <= 8; s++) {
  const w = new World({ pack, seed: s * 19, missionId: 'medevac_pz' }); const S = w.support; let called = false;
  while (!w.result && w.time < 900) {
    w.step();
    if (mode === 'good' && !called && w.blastDone && w.time > 30) { called = true; S.request('medevac', 'request', { x: w.map.lz.x, y: w.map.lz.y }); }
    if (mode === 'good' && w.blastDone && w.tick % 40 === 0) for (const u of w.usUnits) if (u.status === 'down' && !u.evac) { u.x += (w.map.lz.x - u.x) * 0.2; u.y += (w.map.lz.y - u.y) * 0.2; } // stand-in for the carry order
  }
  res[mode][w.result.outcome] = (res[mode][w.result.outcome] || 0) + 1;
  if (w.blastDone) blasted++; if (w.usUnits.some((u) => u.evac)) evacd++; ran++;
}
console.log(JSON.stringify(res));
ok(blasted === ran, `the booby trap goes off every run (${blasted}/${ran})`);
ok((res.good.held || 0) >= 3, `calling the dustoff and holding gets the wounded out (${res.good.held || 0}/8)`);
ok(!res.never.held, 'doing nothing never counts as a successful evacuation');
ok(evacd >= 3, `men were loaded onto the bird in several runs (${evacd})`);
process.exit(fails ? 1 : 0);
