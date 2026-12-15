// Runs every test. Usage: node tests/all.mjs [--quick]   (quick uses a shorter fuzz run)
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url)), quick = process.argv.includes('--quick');
const runs = [['smoke.mjs'], ['orders.mjs'], ['support.mjs'], ['campaign.mjs'], ['repro.mjs'], ['ambush.mjs', '8', 'good'], ['fuzz.mjs', quick ? '10' : '40'], ...(process.env.EXTRA_TESTS ? process.env.EXTRA_TESTS.split(',').map((x) => x.split(' ')) : [])];
let bad = 0;
const extra = ['firebase.mjs', 'rear.mjs', 'tour.mjs', 'supply.mjs', 'people.mjs', 'resupply.mjs', 'cache.mjs', 'stage0.mjs', 'lt.mjs', 'base.mjs', 'audio.mjs', 'mines.mjs', 'loop.mjs', 'personnel.mjs', 'gen.mjs', 'locations.mjs', 'return.mjs', 'fbuild.mjs', 'details.mjs', 'cards.mjs', 'harness.mjs', 'cast.mjs', 'formation.mjs', 'tactics.mjs', 'mind.mjs', 'visibility.mjs', 'slice.mjs', 'lzhold.mjs', 'recon.mjs', 'platoon_move.mjs', 'casualty.mjs', 'workdetail.mjs', 'perimeter.mjs', 'welfare.mjs', 'medevac.mjs', 'ambush_card.mjs', 'intent.mjs', 'sergeant.mjs', 'orderreview.mjs', 'orient.mjs', 'favors.mjs', 'standing.mjs', 'architecture.mjs', 'courage.mjs', 'checks.mjs','inner.mjs','career.mjs','career_minigames.mjs','career_lint.mjs','memories.mjs'];
runs.push(['career_bots.mjs', quick ? '12' : '60']);
for (const f of extra) if (spawnSync('test', ['-f', path.join(dir, f)]).status === 0) runs.push([f]);
for (const [f, ...a] of runs) {
  const r = spawnSync(process.execPath, [path.join(dir, f), ...a], { encoding: 'utf8' });
  const out = r.stdout + r.stderr, failed = r.status !== 0 || /^FAIL|PROBLEMS/m.test(out);
  console.log((failed ? 'FAIL ' : 'ok   ') + f + ' ' + a.join(' '));
  if (failed) { bad++; console.log(out.split('\n').filter((l) => /FAIL|PROBLEM|Error|EXCEPTION/.test(l)).slice(0, 8).join('\n')); }
}
console.log(bad ? `${bad} test file(s) failed` : 'all tests passed');
process.exit(bad ? 1 : 0);
