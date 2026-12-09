// Headless balance runs with a simple scripted "player". Usage: node tests/batch.mjs [runs] [bot]
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { isActive } from '../src/sim/units.js';
const pack = loadPack();
const runs = Number(process.argv[2] || 12), botName = process.argv[3] || 'assault', missionId = process.argv[4] || 'patrol_contact';

function bot(w, st) {
  if (w.platContactT < 0 || w.ambush.mode === 'hidden') return;
  if (!st.t0) st.t0 = w.time;
  const dt = w.time - st.t0;
  // best known enemy position among contacts
  let cx = 0, cy = 0, n = 0;
  for (const c of w.contacts.values()) { if (w.time - c.t < 15) { cx += c.x; cy += c.y; n++; } }
  if (!n) return;
  cx /= n; cy /= n;
  if (!st.s1 && dt > 2) {
    st.s1 = true;
    w.order('sq1', { type: 'hold' });
    w.order('wpn', { type: 'suppress', x: cx, y: cy, dur: 40 });
    w.order('hq', { type: 'hold' });
    w.order('sq3', { type: 'hold' });
    if (botName === 'passive') w.order('sq2', { type: 'hold' });
  }
  if (botName === 'assault' && !st.s2 && dt > 14) {
    st.s2 = true;
    w.order('sq2', { type: 'assault', x: cx, y: cy });
  }
  if (botName === 'assault' && !st.s3 && dt > 30) {
    st.s3 = true;
    w.order('sq1', { type: 'assault', x: cx, y: cy });
  }
}

const out = [];
let stuckTotal = 0;
for (let s = 1; s <= runs; s++) {
  const w = new World({ pack, seed: s * 17, missionId });
  const st = {};
  let stuck = 0;
  while (!w.result && w.time < 900) {
    w.step();
    if (w.tick % 10 === 0) bot(w, st);
  }
  const r = w.result || w.summary();
  out.push({ s, outcome: w.result ? w.result.outcome : 'running', ...r, why: w.ambush.why, amb: w.ambush.mode });
}
const avg = (k) => (out.reduce((a, r) => a + (r[k] || 0), 0) / out.length).toFixed(1);
for (const r of out) console.log(`seed ${r.s}: ${r.outcome.padEnd(14)} t=${String(r.time).padStart(4)} US kia=${r.usKIA} down=${r.usDown} wnd=${r.usWounded} act=${r.usActive}/${r.usStart} | EN dead/down=${r.enemyKIA} esc=${r.enemyEscaped} | rounds us=${r.usRounds} en=${r.enemyRounds} (${r.why})`);
console.log('avg: t', avg('time'), 'kia', avg('usKIA'), 'down', avg('usDown'), 'wnd', avg('usWounded'), 'enKIA', avg('enemyKIA'), 'esc', avg('enemyEscaped'));
console.log('outcomes', Object.entries(out.reduce((a, r) => (a[r.outcome] = (a[r.outcome] || 0) + 1, a), {})).map(([k, v]) => k + ':' + v).join(' '));
