import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
const pack = loadPack();
const seed = Number(process.argv[2] || 1);
const w = new World({ pack, seed });
let t0 = performance.now(), n = 0;
const maxT = Number(process.argv[3] || 400);
while (!w.result && w.time < maxT) { w.step(); n++; }
console.log('steps', n, 'ms', (performance.now() - t0) | 0, 'simTime', w.time.toFixed(0));
console.log('ambush', w.ambush.mode, w.ambush.why);
{ const r = { ...(w.result || w.summary()) }; delete r.men; console.log(JSON.stringify(r)); }
const lead = w.elById.sq1;
console.log('lead pos', lead.units[0].x | 0, lead.units[0].y | 0, 'kz', w.kz);
for (const e of w.events.slice(-14)) console.log(e.t.toFixed(0), e.kind, e.text);
