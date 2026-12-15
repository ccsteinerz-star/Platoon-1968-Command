// Anti-grind check: scripted players over a whole tour and many seeds. No strategy may max every stat, and every focus must be viable.
// Usage: node tests/career_bots.mjs [seeds]
import { loadPack } from './loadpack.mjs';
import { playTour, POLICIES, CORE } from '../src/sim/career/bots.js';
const pack = loadPack(), N = Number(process.argv[2]) || 30; let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const res = {};
const m0 = (p, k) => avg(res[p].map((r) => r.st[k]));
console.log('policy      ' + [...CORE, 'morale', 'stress', 'health', 'money', 'events', 'promo', 'minCore'].map((s) => s.slice(0, 7).padEnd(8)).join(''));
for (const p of Object.keys(POLICIES)) {
  const rows = []; for (let s = 1; s <= N; s++) { const t = playTour(pack, s, p); rows.push({ st: t.stats, ev: t.events, d: t.career.d, minCore: Math.min(...CORE.map((k) => t.stats[k])) }); }
  res[p] = rows;
  const m = (k) => avg(rows.map((r) => r.st[k]));
  console.log(p.padEnd(12) + [...CORE, 'morale', 'stress', 'health'].map((k) => m(k).toFixed(0).padEnd(8)).join('') + avg(rows.map((r) => r.d.money + r.d.savings)).toFixed(0).padEnd(8) + avg(rows.map((r) => r.ev)).toFixed(0).padEnd(8) + (rows.filter((r) => r.d.rank === '1LT').length / N).toFixed(2).padEnd(8) + avg(rows.map((r) => r.minCore)).toFixed(0));
}
// 1. nobody maxes everything
for (const p of Object.keys(res)) ok(res[p].every((r) => r.minCore < 85), `${p}: no tour ends with every core stat at 85 or more (best minimum ${Math.max(...res[p].map((r) => r.minCore)).toFixed(0)})`);
// 2. the grinder pays for it: some core stat is neglected, or he is wrecked
ok(avg(res.grinder.map((r) => r.minCore)) < 30 && m0('grinder', 'stress') > 70, 'the grinder neglects something badly and ends worn out');
// 3. each focus is viable and different
const m = (p, k) => avg(res[p].map((r) => r.st[k]));
const field = (p) => avg(['fitness', 'marksmanship', 'tactics'].map((k) => m(p, k)));
ok(field('combat') >= 65 && field('combat') > field('paper') + 25, `the combat focus is strong in the field stats (${field('combat').toFixed(0)} vs ${field('paper').toFixed(0)} for the paperwork focus)`);
ok(m('paper', 'respectSup') >= 70 && m('paper', 'respectSup') > m('combat', 'respectSup') + 25, 'the paperwork focus earns superiors respect');
ok(m('men', 'respectMen') >= 70 && m('men', 'morale') > m('combat', 'morale'), 'the men focus earns respect and morale');
ok(m('balanced', 'fitness') < 75 && Math.min(...CORE.map((k) => m('balanced', k))) > 45, 'the balanced bot ends decent everywhere and excellent nowhere');
ok(Math.max(...CORE.map((k) => m('rounder', k))) < 80, 'even the all-rounder who rests as little as possible tops out below 80 on average');
// 4. promotion odds differ by focus
const promo = (p) => res[p].filter((r) => r.d.rank === '1LT').length / N;
ok(promo('paper') > promo('combat') - 0.01, 'the paperwork focus is at least as likely to be promoted as the combat focus');
// 5. nobody is wrecked by default play, and every tour finishes
ok(Object.values(res).every((rows) => rows.every((r) => r.d.over)), 'every tour ends');
ok(avg(res.balanced.map((r) => r.st.stress)) < 70, 'the balanced bot is not worn to nothing');
// 6. rest and events are in a sane range
const ev = avg(Object.values(res).flat().map((r) => r.ev)); ok(ev > 6 && ev < 26, `events per tour are sane (${ev.toFixed(1)})`);
console.log(fails ? `${fails} FAILED` : 'bots ok'); process.exit(fails ? 1 : 0);
