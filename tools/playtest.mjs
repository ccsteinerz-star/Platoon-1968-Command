// Autonomous play-test. Usage: node tools/playtest.mjs [campaigns per style=3] [days=60] [-v] [--md file]
// Plays whole campaigns with three simulated players (careful, reckless, neglect), checks invariants, prints a report.
// Exit code 1 if anything broke (an exception, a bad number, a stuck campaign).
import fs from 'node:fs';
import { loadPack } from '../tests/loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
import { playCampaign, formatReport, STYLES } from '../src/sim/harness.js';
const pack = loadPack(), N = Number(process.argv[2] || 3), days = Number(process.argv[3] || 60), verbose = process.argv.includes('-v');
const rs = [];
for (const style of Object.keys(STYLES)) for (let s = 1; s <= N; s++) { const t = Date.now(); const r = playCampaign({ pack, World, Campaign }, { style, seed: 300 + s, maxDays: days, log: verbose ? console.log : undefined }); rs.push(r); console.error(`${style} #${s}: ${r.days} days, ${r.over}, ${((Date.now() - t) / 1000).toFixed(1)}s`); }
const md = formatReport(rs); console.log(md);
const i = process.argv.indexOf('--md'); if (i > 0) fs.writeFileSync(process.argv[i + 1], md + '\n');
process.exit(rs.some((r) => r.errors.length || r.violations.length || r.stuck) ? 1 : 0);
