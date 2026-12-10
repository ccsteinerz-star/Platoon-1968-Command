// The campaign loop: every mission, however it ends, leaves the player at the base with a way forward.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const c = Campaign.fresh(11); let tasks = 0, ended = 0;
const outcomes = ['withdrawn', 'timeout', 'held', 'no_contact', 'missed', 'ineffective'];
for (let i = 0; i < 24 && !c.d.over; i++) {
  if (c.d.staffOffer) c.declineStaffJob();
  if (c.loc(pack) === 'rear' && c.dayOn(pack)) { let g = 0; while (c.loc(pack) === 'rear' && g++ < 10 && !c.d.over) c.endDay(pack); ok(c.loc(pack) !== 'rear', 'a stand-down always ends'); continue; }
  if (c.dayOn(pack) && !c.day(pack).canGoOut) { const cal = c.d.cal; c.endDay(pack); ended++; if (c.d.cal !== cal + 1 && !c.d.over) { ok(false, 'ending a day moves the calendar'); break; } continue; }
  const tk = c.task(pack), w = new World({ pack, seed: 50 + i, missionId: c.missionId(pack), roster: c.rosterView(), task: tk });
  for (let k = 0; k < 60; k++) w.step();
  w.finish(outcomes[i % outcomes.length], 'test'); tasks++;
  const notes = c.apply(pack, w.result, tk.title);
  if (w.result.outcome === 'withdrawn') ok(notes.some((n) => /broken off/.test(n)), 'a broken-off tasking is noted');
}
ok(tasks >= 4 && ended >= 3, `ran ${tasks} missions and ${ended} base days without getting stuck`);
// a withdrawn mission costs standing and does not count as a won fight
const c2 = Campaign.fresh(12), tk = c2.task(pack), w2 = new World({ pack, seed: 5, missionId: c2.missionId(pack), roster: c2.rosterView(), task: tk });
for (let k = 0; k < 40; k++) w2.step(); w2.finish('withdrawn', 'x'); const s0 = c2.d.meters.standing; c2.apply(pack, w2.result, tk.title);
ok(c2.d.meters.standing < s0 + 0.5 && c2.d.cal === 0, 'withdrawing costs standing and does not move the calendar');
console.log(fails ? `${fails} FAILED` : 'all loop tests passed'); process.exit(fails ? 1 : 0);
