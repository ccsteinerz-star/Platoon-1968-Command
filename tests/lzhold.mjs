// LZ security: hold the clearing until the lift, with enemy waves on a clock (end.holdFor)
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { missionBot } from '../src/sim/harness.js';
const STYLE = { assault: true };
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const HF = pack.missions.lz_hold.end.holdFor;
const rows = [];
for (let s = 1; s <= 8; s++) {
  const w = new World({ pack, seed: s * 13, missionId: 'lz_hold', returnLeg: s % 2 === 0 });
  const b = {}; while (!w.result && w.time < 900) { w.step(); if (w.tick % 10 === 0) missionBot(w, b, STYLE); }
  rows.push({ w, r: w.result || w.summary() });
}
ok(rows.every(({ r }) => r.outcome === 'held' || r.outcome === 'lt_down' || r.outcome === 'ineffective'), 'every run ends held, lt_down or ineffective: ' + rows.map(({ r }) => r.outcome).join(' '));
const held = rows.filter(({ r }) => r.outcome === 'held');
ok(held.length >= 4, `a platoon fighting back usually holds (${held.length}/8)`);
ok(held.every(({ w }) => w.time >= HF.seconds - 1 && w.time < HF.seconds + 5), 'a held landing zone ends on the clock, with no extraction walk after it');
ok(held.every(({ w }) => w.holdWaves === HF.waves.length), `all ${HF.waves.length} waves came`);
ok(held.every(({ w }) => w.events.some((e) => /one minute out/.test(e.text))), 'the one-minute warning is given');
const kia = rows.reduce((a, { r }) => a + r.usKIA, 0) / rows.length;
ok(kia >= 1 && kia <= 14, `a landing zone hold costs men but not the platoon (avg KIA ${kia.toFixed(1)})`);
ok(pack.company.tasks.some((t) => t.mission === 'lz_hold'), 'company offers an LZ security tasking');
process.exit(fails ? 1 : 0);
