// Cache check: the cache is not marked, only a search area; it must be found, then reached.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { isActive } from '../src/sim/units.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
ok(pack.company.tasks.find((t) => t.id === 'cache').mission === 'cache_check', 'the cache tasking has its own mission');
const mk = (seed) => { const w = new World({ pack, seed, missionId: 'cache_check' }); for (const e of w.enemyUnits) e.status = 'gone'; w.ambush.mode = 'hidden'; return w; };
let reproduced = true, offTrail = 0;
for (const seed of [1, 2, 3, 4, 5, 6]) {
  const w = mk(seed), w2 = mk(seed);
  reproduced = reproduced && w.cache.x === w2.cache.x && w.cache.y === w2.cache.y;
  ok(w.cache && !w.cache.found && w.checkpoint.approx && w.checkpoint.r === pack.missions.cache_check.end.cache.searchR, `seed ${seed}: only a search area is shown`);
  const d = Math.hypot(w.checkpoint.x - w.cache.x, w.checkpoint.y - w.cache.y); ok(d <= pack.missions.cache_check.end.cache.fuzz * 1.5, `seed ${seed}: the cache is inside the search area (${d.toFixed(0)} m off centre)`);
  const lead = w.usUnits.find(isActive);
  // standing at the centre of the search area without seeing the cache does not end the mission
  if (d > pack.missions.cache_check.end.cache.spotR + 2) { lead.x = w.checkpoint.x; lead.y = w.checkpoint.y; for (let i = 0; i < 20 * 25; i++) { w.step(); lead.x = w.checkpoint.x; lead.y = w.checkpoint.y; } if (!w.cache.found) ok(!w.result || w.result.outcome !== 'no_contact', `seed ${seed}: reaching the area is not reaching the cache`); }
  // a man beside it finds it, then standing on it ends the mission
  lead.x = w.cache.x + 10; lead.y = w.cache.y; for (let i = 0; i < 20 * 3; i++) { w.step(); lead.x = w.cache.x + 10; lead.y = w.cache.y; }
  ok(w.cache.found && !w.checkpoint.approx, `seed ${seed}: a man within sight finds it`);
  lead.x = w.cache.x; lead.y = w.cache.y; for (let i = 0; i < 20 * 25 && !w.result; i++) { w.step(); lead.x = w.cache.x; lead.y = w.cache.y; }
  ok(w.result && w.result.outcome === 'no_contact' && /cache/i.test(w.result.text), `seed ${seed}: reaching it ends the mission (${w.result && w.result.outcome})`);
  if (w.cache.x > 0) offTrail++;
}
ok(reproduced, 'same seed puts the cache in the same place');
console.log(fails ? `${fails} FAILED` : 'all cache tests passed'); process.exit(fails ? 1 : 0);
