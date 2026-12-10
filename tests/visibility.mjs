// Fog of war follows what men can see, and a man's sector of fire changes what he notices.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { visionRanges, RAYS } from '../src/sim/visibility.js';
import { scan } from '../src/sim/perception.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const w = new World({ pack, seed: 5, missionId: 'patrol_contact' });
const u = w.usUnits.find((x) => !x.isLt);
const r = visionRanges(w, u);
ok(r.length === RAYS && r.every((x) => x >= 6 && x <= pack.doctrine.sight.max), `a ring of ${RAYS} distances inside the sight limits (min ${Math.min(...r).toFixed(0)}, max ${Math.max(...r).toFixed(0)} m)`);
ok(Math.max(...r) - Math.min(...r) > 15, 'what a man sees differs by direction (foliage and trunks)');
// open ground sees farther than thick jungle: same man, density off vs on
const g = w.map.grid, dens = g.densityAt.bind(g);
u._vis = null; g.densityAt = () => 0; const open = visionRanges(w, u).reduce((a, b) => a + b, 0);
u._vis = null; g.densityAt = () => 0.12; const thick = visionRanges(w, u).reduce((a, b) => a + b, 0);
g.densityAt = dens; u._vis = null;
ok(open > thick * 1.5, `thick foliage cuts what he can see (${(open / RAYS).toFixed(0)} m open, ${(thick / RAYS).toFixed(0)} m thick, average)`);
// a trunk right in front stops the ray
const real = w.map.solids.rayCandidates; u._vis = null;
w.map.solids.rayCandidates = () => [{ x: u.x + 5, y: u.y, r: 1 }];
const blocked = visionRanges(w, u)[0]; w.map.solids.rayCandidates = real; u._vis = null;
ok(blocked < 8, `a trunk 5 m ahead stops his view in that direction (${blocked.toFixed(1)} m)`);
// sector: enemies inside the sector are noticed more often than enemies behind him
const trial = (dir) => { let seen = 0; for (let i = 0; i < 400; i++) {
  const w2 = new World({ pack, seed: 5 + i, missionId: 'patrol_contact' }); const o = w2.usUnits.find((x) => !x.isLt); o.x = 100; o.y = 100; o.sector = { dir: 0, kind: 'front' }; w2.map.solids.rayCandidates = () => []; w2.map.grid.densityAt = () => 0.002;
  const t = w2.enSquads ? null : null; const foe = w2.units.find((x) => x.side !== 'us' && x.status === 'ok'); foe.posture = 'stand'; foe.dugIn = false; foe.x = 100 + Math.cos(dir) * 55; foe.y = 100 + Math.sin(dir) * 55; foe.speedNow = 0; foe.firedT = -99; o.known.clear(); scan(w2, o, [foe]); if (o.known.has(foe.id)) seen++; } return seen; };
const inS = trial(0), behind = trial(Math.PI);
ok(inS > behind * 1.3, `an enemy in his sector is noticed more often than one behind him (${inS} vs ${behind} of 400)`);
console.log(fails ? fails + ' FAILED' : 'all visibility tests passed'); process.exit(fails ? 1 : 0);
