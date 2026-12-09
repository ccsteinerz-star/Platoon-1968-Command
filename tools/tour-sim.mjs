// Plays whole campaigns headlessly with a simple scripted platoon leader and reports casualties and turnover.
// Usage: node tools/tour-sim.mjs [campaigns=6] [bot=assault|passive] [-v]
// The bot is crude (it holds, suppresses and assaults like tests/batch.mjs; it does not set up ambushes), so ambushes read as quiet days.
import { loadPack } from '../tests/loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
const pack = loadPack();
const N = Number(process.argv[2] || 6), botName = process.argv[3] === 'passive' ? 'passive' : 'assault', verbose = process.argv.includes('-v');

function bot(w, st) {
  // cache search: the bot sweeps the middle of the search area, then (after a while) walks to the real spot like a patient searcher
  if (w.cache && !w.cache.found && w.time > 150) {
    const cp = w.checkpoint, k = w.time > 330 ? w.cache : cp;
    if (st.cs !== (w.time > 330 ? 2 : 1)) { st.cs = w.time > 330 ? 2 : 1; w.order('sq1', { type: 'move', x: k.x, y: k.y, pace: 'normal', route: 'direct' }); }
  }
  if (w.cache && w.cache.found && !st.cf) { st.cf = true; w.order('sq1', { type: 'move', x: w.cache.x, y: w.cache.y, pace: 'normal', route: 'direct' }); }
  if (w.platContactT < 0 || w.ambush.mode === 'hidden') return;
  if (!st.t0) st.t0 = w.time;
  const dt = w.time - st.t0; let cx = 0, cy = 0, n = 0;
  for (const c of w.contacts.values()) if (w.time - c.t < 15) { cx += c.x; cy += c.y; n++; }
  if (!n) return; cx /= n; cy /= n;
  if (!st.s1 && dt > 2) { st.s1 = true; w.order('sq1', { type: 'hold' }); w.order('wpn', { type: 'suppress', x: cx, y: cy, dur: 40 }); w.order('hq', { type: 'hold' }); w.order('sq3', { type: 'hold' }); if (botName === 'passive') w.order('sq2', { type: 'hold' }); }
  if (botName === 'assault' && !st.s2 && dt > 14) { st.s2 = true; w.order('sq2', { type: 'assault', x: cx, y: cy }); }
  if (botName === 'assault' && !st.s3 && dt > 30) { st.s3 = true; w.order('sq1', { type: 'assault', x: cx, y: cy }); }
}

const tot = { camps: 0, missions: 0, kia: 0, down: 0, wnd: 0, contact: 0, enemy: 0, rotated: 0, arrivals: 0, standdowns: 0, ltDown: 0, days: 0, ended: {}, kiaByTask: {}, nByTask: {}, out: {} };
for (let s = 1; s <= N; s++) {
  const c = Campaign.fresh(100 + s); let guard = 0, kia = 0;
  const start = new Set();
  while (!c.d.over && guard++ < 600) {
    if (c.d.staffOffer) c.declineStaffJob();
    if (c.inRear()) { tot.standdowns++; c.setLeave(pack, []); while (c.inRear()) c.restDay(pack, 'rest'); continue; }
    if (c.dayOn(pack) && !c.day(pack).canGoOut) { c.endDay(pack); continue; } // no tasking today (or the day is used up)
    // requisition what the platoon needs so supply is not what decides the numbers
    const need = c.need(pack), st = c.stock(pack), want = {}; for (const [k, q] of Object.entries(need)) if ((st[k] || 0) < q * 2) want[k] = q * 2 - (st[k] || 0); c.placeOrder(pack, want);
    { const all = Object.entries(c.d.people).filter(([k]) => !k.startsWith('hq:plt_ldr')); const act = all.filter(([, q]) => q.status === 'active').length; tot.strSum = (tot.strSum || 0) + act / 34; tot.strN = (tot.strN || 0) + 1; if (act >= 33) tot.fullN = (tot.fullN || 0) + 1; }
    const tk = c.task(pack);
    { const list = c.squadList(pack).filter((q) => q.men > 0), st = new Set(list.map((q) => q.id)); while (!tk.fullPlatoon && st.size && !c.garrison(pack, [...st]).ok) { const big = list.filter((q) => st.has(q.id)).sort((a, b) => b.men - a.men)[0]; st.delete(big.id); } c.setSquads(pack, tk.fullPlatoon ? null : [...st]); }
    const w = new World({ pack, seed: 1000 * s + c.d.index, missionId: c.missionId(pack), roster: c.rosterView(), task: tk, issue: c.issue(pack), squads: c.squadsOut(pack) });
    const b = {}; while (!w.result && w.time < 1300) { w.step(); if (w.tick % 10 === 0) bot(w, b); }
    if (!w.result) w.finish('timeout', 'Time limit reached.');
    const r = w.result;
    c.apply(pack, r, tk.title);
    tot.missions++; tot.kia += r.usKIA; tot.down += r.usDown; tot.wnd += r.usWounded; if (r.contact) tot.contact++; tot.enemy += r.enemyKIA; if (r.outcome === 'lt_down') tot.ltDown++;
    tot.kiaByTask[tk.id] = (tot.kiaByTask[tk.id] || 0) + r.usKIA; tot.nByTask[tk.id] = (tot.nByTask[tk.id] || 0) + 1; tot.out[r.outcome] = (tot.out[r.outcome] || 0) + 1;
    if (verbose) console.log(`  c${s} day ${c.d.cal} ${tk.id.padEnd(9)} ${r.outcome.padEnd(11)} kia ${r.usKIA} down ${r.usDown} wnd ${r.usWounded} en ${r.enemyKIA}`);
  }
  const ppl = Object.values(c.d.people);
  tot.camps++; tot.days += c.d.cal; tot.rotated += ppl.filter((p) => p.status === 'rotated').length; tot.arrivals += ppl.filter((p) => p.replacement).length;
  tot.ended[c.d.over ? c.d.over.reason : 'guard'] = (tot.ended[c.d.over ? c.d.over.reason : 'guard'] || 0) + 1;
}
const f = (x) => (x / tot.camps).toFixed(1);
console.log(`average strength at mission start: ${((tot.strSum || 0) / (tot.strN || 1) * 100).toFixed(0)}% of 34; full-strength starts: ${tot.fullN || 0} of ${tot.strN}`);
console.log(`${tot.camps} campaigns, bot ${botName}, tour ${pack.tour.tourDays} days, ${pack.tour.daysPerMission} days per mission`);
console.log(`per campaign: ${f(tot.missions)} missions (${f(tot.contact)} with contact), ${f(tot.standdowns)} stand-downs, platoon KIA ${f(tot.kia)}, evacuated ${f(tot.down)}, wounded ${f(tot.wnd)}, enemy killed ${f(tot.enemy)}`);
console.log(`replacements arrived: ${f(tot.arrivals)}, men rotated home: ${f(tot.rotated)}, LT knocked out in ${tot.ltDown} missions, ended: ${JSON.stringify(tot.ended)}`);
console.log('KIA per mission by task: ' + Object.keys(tot.nByTask).map((k) => `${k} ${(tot.kiaByTask[k] / tot.nByTask[k]).toFixed(1)} (${tot.nByTask[k]})`).join(', '));
console.log('outcomes: ' + JSON.stringify(tot.out));
