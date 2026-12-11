// Campaign balance card: plays many 60-day campaigns in parallel (one process per core) and measures them against the targets.
// Usage: node tools/campaign_card.mjs [campaigns per style=8] [days=60] [procs=4]     (PACK_TWEAK env tries a number without editing data)
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const self = fileURLToPath(import.meta.url);
if (process.argv[2] === '--worker') {
  const { loadPack } = await import('../tests/loadpack.mjs'), { World } = await import('../src/sim/world.js'), { Campaign } = await import('../src/sim/campaign.js'), { playCampaign, STYLES } = await import('../src/sim/harness.js');
  const pack = loadPack(), seeds = JSON.parse(process.argv[3]), days = Number(process.argv[4]), out = [];
  for (const style of Object.keys(STYLES)) for (const s of seeds) {
    const ms = []; playCampaign({ pack, World, Campaign }, { style, seed: s, maxDays: days, onMission: ({ tk, r, w }) => { const lt = (r.men || []).find((m) => m.isLt); ms.push({ id: tk.id, cal: w.mission && w.time ? 0 : 0, kia: r.usKIA, down: r.usDown, wnd: r.usWounded, lt: lt ? lt.status : 'ok', cas: r.usCasBy || {}, hurt: r.usHurtBy || {} }); } });
    out.push({ style, seed: s, ms });
  }
  process.stdout.write(JSON.stringify(out)); process.exit(0);
}
const per = Number(process.argv[2] || 8), days = Number(process.argv[3] || 60), procs = Number(process.argv[4] || 4);
const chunks = Array.from({ length: procs }, (_, p) => Array.from({ length: per }, (_, i) => 700 + i).filter((_, i) => i % procs === p));
const parts = await Promise.all(chunks.map((c) => new Promise((res, rej) => { let b = ''; const ch = spawn(process.execPath, [self, '--worker', JSON.stringify(c), String(days)], { env: process.env }); ch.stdout.on('data', (d) => (b += d)); ch.stderr.on('data', (d) => process.stderr.write(d)); ch.on('close', () => res(JSON.parse(b || '[]'))); })));
const runs = parts.flat(), n = runs.length, sum = (a, f) => a.reduce((x, y) => x + f(y), 0), pct = (x, t) => Math.round((100 * x) / Math.max(1, t));
const loss = (r) => sum(r.ms, (m) => m.kia + m.down), byStyle = {};
for (const r of runs) (byStyle[r.style] = byStyle[r.style] || []).push(r);
console.log(`${n} campaigns of ${days} days, ${(sum(runs, (r) => r.ms.length) / n).toFixed(1)} missions each`);
for (const [st, a] of Object.entries(byStyle)) console.log(`  ${st.padEnd(9)} killed or down per campaign ${(sum(a, loss) / a.length).toFixed(1)} (range ${Math.min(...a.map(loss))} to ${Math.max(...a.map(loss))}), LT down or killed in ${pct(a.filter((r) => r.ms.some((m) => m.lt === 'down' || m.lt === 'dead')).length, a.length)}%, killed in ${pct(a.filter((r) => r.ms.some((m) => m.lt === 'dead')).length, a.length)}%, any wound ${pct(a.filter((r) => r.ms.some((m) => m.lt !== 'ok')).length, a.length)}%`);
const all = runs.flatMap((r) => r.ms), cb = {}; for (const m of all) for (const [k, v] of Object.entries(m.cas)) cb[k] = (cb[k] || 0) + v;
const ca = Object.values(cb).reduce((a, b) => a + b, 0);
console.log(`  all: LT down or killed in ${pct(runs.filter((r) => r.ms.some((m) => m.lt === 'down' || m.lt === 'dead')).length, n)}% of campaigns; per mission ${(100 * all.filter((m) => m.lt === 'down' || m.lt === 'dead').length / Math.max(1, all.length)).toFixed(1)}%; mines ${pct(cb.blast || 0, ca)}% of ${ca} killed-or-down; losses ${(sum(runs, loss) / n).toFixed(1)} per campaign`);
const by = {}; for (const m of all) (by[m.id] = by[m.id] || []).push(m);
console.log('  per task (avg killed / avg down): ' + Object.entries(by).map(([k, a]) => `${k} ${(sum(a, (m) => m.kia) / a.length).toFixed(1)}/${(sum(a, (m) => m.down) / a.length).toFixed(1)} x${a.length}`).join(', '));
