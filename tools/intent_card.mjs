// How much do the player's orders matter? Runs one mission over many seeds with different scripted players and compares the losses.
// Usage: node tools/intent_card.mjs [seeds=100] [mission=patrol_contact] [procs=4] [--modes none,smart,...]
// Players: none (no orders), hold (everyone holds), break (everyone breaks contact), fix (pin the marker), smart (fix + flank a known position),
//          charge (every rifle squad rushes the marked position at once, no covering fire), blind (assault a spot where nothing is known), assault (the old test bot: hold, suppress, one assault at the contact centre).
import { spawn } from 'node:child_process';
import { loadPack } from '../tests/loadpack.mjs';
import { World } from '../src/sim/world.js';
import { intentOrder, intentTarget } from '../src/sim/intent.js';
import { leaderOf } from '../src/sim/ai.js';

export const MODES = ['none', 'hold', 'break', 'fix', 'smart', 'blind', 'assault', 'charge'];

export function runOne(pack, mission, seed, mode) {
  const w = new World({ pack, seed, missionId: mission }), st = {};
  while (!w.result && w.time < 900) {
    w.step();
    if (w.tick % 10 !== 0 || mode === 'none' || w.platContactT < 0) continue;
    if (st.t0 === undefined) st.t0 = w.time;
    const dt = w.time - st.t0, T = intentTarget(w);
    if (mode === 'hold' && !st.a) { st.a = 1; intentOrder(w, 'hold'); }
    else if (mode === 'break' && !st.a) { st.a = 1; intentOrder(w, 'break'); }
    else if (mode === 'fix' && !st.a && T) { st.a = 1; intentOrder(w, 'fix'); }
    else if (mode === 'smart') {
      // pin them on a known position, then send the free squad round the side once the guns are on them
      if (!st.a && T && dt > 2) { st.a = 1; intentOrder(w, 'fix'); }
      if (st.a && !st.b && T && dt > 12) { st.b = 1; intentOrder(w, 'flank'); }
    } else if (mode === 'blind' && !st.a && dt > 4) {
      // an assault on a spot where nothing is known: straight ahead of the lead squad, 90 m
      st.a = 1; const el = w.elById.sq2, L = leaderOf(el), a = Math.atan2(L.y - w.lt.y, L.x - w.lt.x);
      w.order('sq1', { type: 'hold' }); w.order('sq2', { type: 'assault', x: L.x + Math.cos(a + 1.2) * 90, y: L.y + Math.sin(a + 1.2) * 90 });
    } else if (mode === 'charge' && !st.a && dt > 2) {
      let cx = 0, cy = 0, n = 0; for (const c of w.contacts.values()) if (w.time - c.t < 15) { cx += c.x; cy += c.y; n++; }
      if (!n) continue; st.a = 1; cx /= n; cy /= n;
      for (const id of ['sq1', 'sq2', 'sq3']) w.order(id, { type: 'assault', x: cx, y: cy });
    } else if (mode === 'assault') {
      let cx = 0, cy = 0, n = 0; for (const c of w.contacts.values()) if (w.time - c.t < 15) { cx += c.x; cy += c.y; n++; }
      if (!n) continue; cx /= n; cy /= n;
      if (!st.a && dt > 2) { st.a = 1; w.order('sq1', { type: 'hold' }); w.order('wpn', { type: 'suppress', x: cx, y: cy, dur: 40 }); w.order('hq', { type: 'hold' }); w.order('sq3', { type: 'hold' }); }
      if (!st.b && dt > 14) { st.b = 1; w.order('sq2', { type: 'assault', x: cx, y: cy }); }
    }
  }
  const r = w.result || w.summary();
  return { seed, lost: (r.usKIA || 0) + (r.usDown || 0), kia: r.usKIA || 0, down: r.usDown || 0, wounded: r.usWounded || 0, ek: r.enemyKIA || 0, esc: r.enemyEscaped || 0, t: r.time || 0 };
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const ci = (a) => { const m = mean(a), v = a.reduce((x, y) => x + (y - m) ** 2, 0) / Math.max(1, a.length - 1); return 1.96 * Math.sqrt(v / (a.length || 1)); };
export function table(res) {
  const rows = [['player', 'n', 'killed', 'down', 'lost (k+d)', '+/-', 'wounded', 'enemy dead', '+/-', 'enemy away']];
  for (const [m, rs] of Object.entries(res)) rows.push([m, rs.length, mean(rs.map((r) => r.kia)).toFixed(2), mean(rs.map((r) => r.down)).toFixed(2), mean(rs.map((r) => r.lost)).toFixed(2), ci(rs.map((r) => r.lost)).toFixed(2), mean(rs.map((r) => r.wounded)).toFixed(2), mean(rs.map((r) => r.ek)).toFixed(2), ci(rs.map((r) => r.ek)).toFixed(2), mean(rs.map((r) => r.esc)).toFixed(1)]);
  return rows.map((r) => r.map((c, i) => String(c).padEnd(i === 0 ? 8 : 11)).join('')).join('\n');
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/intent_card.mjs')) {
  const args = process.argv.slice(2);
  if (args[0] === '--child') {
    const [, mission, mode, a, b] = args, pack = loadPack();
    for (let s = Number(a); s < Number(b); s++) process.stdout.write(JSON.stringify({ mode, ...runOne(pack, mission, s * 7 + 3, mode) }) + '\n');
  } else {
    const seeds = Number(args[0] || 100), mission = args[1] || 'patrol_contact', procs = Number(args[2] || 4), mi = args.indexOf('--modes'), modes = mi >= 0 ? args[mi + 1].split(',') : MODES;
    const jobs = []; const chunk = Math.ceil(seeds / procs);
    for (const m of modes) for (let a = 0; a < seeds; a += chunk) jobs.push([m, a, Math.min(seeds, a + chunk)]);
    const res = Object.fromEntries(modes.map((m) => [m, []])); let running = 0, idx = 0;
    const next = () => {
      while (running < procs && idx < jobs.length) {
        const [m, a, b] = jobs[idx++]; running++;
        const c = spawn(process.execPath, [new URL(import.meta.url).pathname, '--child', mission, m, String(a), String(b)]); let buf = '';
        c.stdout.on('data', (d) => { buf += d; }); c.stderr.on('data', (d) => process.stderr.write(d));
        c.on('close', () => { for (const l of buf.split('\n').filter(Boolean)) { const o = JSON.parse(l); res[o.mode].push(o); } running--; if (idx >= jobs.length && running === 0) { console.log(`${mission}, ${seeds} seeds per player\n` + table(res)); } else next(); });
      }
    };
    next();
  }
}
