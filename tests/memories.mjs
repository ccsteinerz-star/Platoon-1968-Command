// Men's memories: deeds in a patrol become lines on their record, shown on the casualty board and the unit panel.
import { loadPack } from './loadpack.mjs';
import { Campaign } from '../src/sim/campaign.js';
import { World } from '../src/sim/world.js';
import { remember, topMemory } from '../src/sim/base/memories.js';
import { makeRng } from '../src/core/rng.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
ok(Object.values(pack.memories.kinds).every((l) => l.length >= 3), 'every kind of memory has at least three wordings');
const p = { name: 'Doe' }; remember(pack, p, [{ kind: 'steady', other: 'Sgt Hale' }, { kind: 'hit' }], 'the ridge', 4, makeRng(3));
ok(p.memories.length === 2 && !p.memories.some((m) => m.text.includes('{')), 'wordings are filled in');
ok(topMemory(p).kind === 'steady', 'the hard moment is the one remembered first');
for (let i = 0; i < 10; i++) remember(pack, p, [{ kind: 'bold' }], 'x', 5 + i, makeRng(i + 1));
ok(p.memories.length === pack.memories.cap, 'the record keeps only the last few');
// a real patrol
let withDeeds = 0, recorded = 0;
for (let seed = 1; seed <= 8; seed++) {
  const c = Campaign.fresh(seed); const w = new World({ pack, seed: 3 + seed, missionId: c.missionId(pack), roster: c.rosterView(), task: c.task(pack) });
  for (let i = 0; i < 20 * 600 && !w.result; i++) w.step();
  const sum = w.summary(); const n = sum.men.filter((m) => m.deeds.length).length; withDeeds += n;
  c.apply(pack, sum, 'the patrol'); recorded += Object.values(c.d.people).filter((q) => q.memories && q.memories.length).length;
}
ok(withDeeds > 0 && recorded === withDeeds, `men who did something get it on their record (${withDeeds} deeds, ${recorded} records)`);
console.log(fails ? `${fails} FAILED` : 'all memory tests passed'); process.exit(fails ? 1 : 0);
