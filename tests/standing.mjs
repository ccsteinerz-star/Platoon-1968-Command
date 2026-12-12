// Standing orders ("when we make contact"): hold does nothing clever, fix only pins them, break falls back, auto lets the leader decide.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
function run(mode, seed) {
  const w = new World({ pack, seed, missionId: 'patrol_contact' });
  for (const id of ['sq1', 'sq2', 'sq3']) w.elById[id].settings = { onContact: mode };
  let t = null; while (!w.result && w.time < 400) { w.step(); if (t === null && w.platContactT >= 0) t = w.time; if (t !== null && w.time - t > 90) break; }
  const tot = { suppress: 0, assault: 0, flank: 0, break: 0 };
  for (const id of ['sq1', 'sq2', 'sq3']) for (const k of Object.keys(tot)) tot[k] += (w.elById[id].initiatives && w.elById[id].initiatives[k]) || 0;
  return { tot, contact: t !== null };
}
const sum = {}; for (const mode of ['auto', 'hold', 'fix', 'break']) { sum[mode] = { suppress: 0, assault: 0, flank: 0, break: 0, n: 0 }; for (let s = 1; s <= 12; s++) { const r = run(mode, s); if (!r.contact) continue; sum[mode].n++; for (const k of ['suppress', 'assault', 'flank', 'break']) sum[mode][k] += r.tot[k]; } }
console.log(JSON.stringify(sum));
ok(sum.hold.n > 5 && sum.hold.suppress + sum.hold.assault + sum.hold.flank + sum.hold.break === 0, 'hold and return fire: the leaders take no initiative at all');
ok(sum.fix.suppress > 0 && sum.fix.assault === 0 && sum.fix.flank === 0 && sum.fix.break <= sum.fix.suppress / 5, 'fix them: pins them with fire, never assaults or flanks (a badly hurt squad may still fall back)');
ok(sum.break.break > 0 && sum.break.assault === 0 && sum.break.flank === 0, 'break contact: the squads fall back');
ok(sum.auto.suppress + sum.auto.assault + sum.auto.flank + sum.auto.break > 0, 'leader decides: the leaders act on their own as before');
console.log(fails ? `${fails} FAILED` : 'all standing-order tests passed'); process.exit(fails ? 1 : 0);
