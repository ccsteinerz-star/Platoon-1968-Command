// The purpose lint (docs/CAREER_LAYER_DESIGN.md filters): every stat, action and screen must matter, be thought out and change something visible.
import fs from 'node:fs';
import path from 'node:path';
import { loadPack } from './loadpack.mjs';
import { READERS, writers } from '../src/sim/career/readers.js';
import { validateEvents } from '../src/sim/career/events.js';
import { Career } from '../src/sim/career/career.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { if (!c) { console.log('FAIL ' + m); fails++; } };
const stats = pack.career_stats.stats, ids = new Set(stats.map((s) => s.id)), acts = pack.career_actions.actions, actIds = new Set(acts.map((a) => a.id));
let checks = 0;
// 1. stats: read by something real, written by something real, visible in some way
const screenShows = new Set(pack.career_screens.screens.flatMap((s) => s.shows));
for (const s of stats) {
  checks++;
  ok(s.readers && s.readers.length, `stat ${s.id}: no readers`);
  for (const r of s.readers || []) { ok(READERS[r.kind], `stat ${s.id}: unknown reader kind ${r.kind}`); if (READERS[r.kind]) ok(READERS[r.kind](pack, s.id, r), `stat ${s.id}: reader ${r.kind}${r.key ? ':' + r.key : ''} does not actually read it`); }
  ok(writers(pack, s.id).length, `stat ${s.id}: nothing ever changes it`);
  ok(s.text && s.text.length > 20, `stat ${s.id}: says nothing about what it does`);
  if (s.hidden) ok(s.words || s.id === 'oer' || s.id === 'enemy', `stat ${s.id}: hidden with no word to show`);
  else ok(screenShows.has(s.id), `stat ${s.id}: not shown on any screen`);
  for (const u of s.upkeep || []) ok(actIds.has(u), `stat ${s.id}: upkeep action ${u} does not exist`);
}
// 2. actions: real effects, real skills, several variants, reachable
const flagsSet = new Set(pack.career_events.events.flatMap((e) => e.choices.flatMap((c) => c.outcomes.flatMap((o) => Object.keys(o.flag || {})))));
for (const a of acts) {
  checks++;
  ok(a.outcomes && ['great', 'good', 'poor', 'bad'].every((g) => a.outcomes[g] && Object.keys(a.outcomes[g].fx).length && a.outcomes[g].text.length >= 3), `action ${a.id}: every outcome needs an effect and 3 text variants`);
  for (const g of Object.keys(a.outcomes)) for (const k of Object.keys(a.outcomes[g].fx)) ok(k === 'money' || ids.has(k), `action ${a.id}: unknown stat ${k}`);
  for (const k of a.skill) ok(ids.has(k), `action ${a.id}: unknown skill ${k}`);
  ok(Math.abs(Object.values(a.w).reduce((x, y) => x + y, 0) - 1) < 0.001, `action ${a.id}: weights must sum to 1`);
  ok(!a.requiresFlag || flagsSet.has(a.requiresFlag), `action ${a.id}: requires a flag nothing sets`);
  ok(a.upkeep && actIds.has(a.upkeep), `action ${a.id}: bad upkeep id`);
  ok(a.blurb && a.blurb.length > 15, `action ${a.id}: needs a clear blurb`);
  ok((a.where || []).length, `action ${a.id}: nowhere to do it`);
  const stable = stats.filter((s) => (s.upkeep || []).includes(a.id)); // an action should matter: change a stat, or be upkeep for one
  const fxStats = Object.keys(a.outcomes.good.fx).filter((k) => k !== 'money');
  ok(fxStats.length >= 1, `action ${a.id}: changes no stat`);
  void stable;
}
// 3. events
for (const e of validateEvents(pack)) { fails++; console.log('FAIL event: ' + e); }
for (const ev of pack.career_events.events) { checks++; for (const w of ev.when || []) { if (w.flag) ok(flagsSet.has(w.flag), `event ${ev.id}: needs a flag nothing sets`); if (w.stat) { const s = stats.find((x) => x.id === w.stat); ok((w.min === undefined || w.min <= s.max) && (w.max === undefined || w.max >= s.min), `event ${ev.id}: condition on ${w.stat} can never be met`); } } }
// 4. screens
const uiDir = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'src', 'ui', 'career');
const uiSrc = fs.existsSync(uiDir) ? fs.readdirSync(uiDir).map((f) => fs.readFileSync(path.join(uiDir, f), 'utf8')).join('\n') : null;
for (const sc of pack.career_screens.screens) {
  checks++;
  ok(sc.does && sc.does.length, `screen ${sc.id}: lets the player do nothing`);
  ok((sc.shows && sc.shows.length) || (sc.data && sc.data.length), `screen ${sc.id}: shows nothing`);
  for (const k of sc.shows) ok(ids.has(k), `screen ${sc.id}: shows unknown stat ${k}`);
  if (uiSrc !== null) ok(uiSrc.includes('screen:' + sc.id), `screen ${sc.id}: not implemented in src/ui/career (no marker)`);
}
// 5. creation is cosmetic: different backgrounds do not change a single stat
{ const A = Career.newGame(pack, 5, { name: 'A', hometown: 'X', route: 'rotc', background: pack.career_config.backgrounds[0], education: pack.career_config.educations[0], family: pack.career_config.families[0] }, { campaign: false });
  const B = Career.newGame(pack, 5, { name: 'Bee', hometown: 'Y', route: 'usma', background: pack.career_config.backgrounds[3], education: pack.career_config.educations[3], family: pack.career_config.families[3] }, { campaign: false });
  ok(JSON.stringify(A.d.stats) === JSON.stringify(B.d.stats) && A.d.money === B.d.money, 'character creation must be cosmetic only'); checks++; }
// 6. text variants in the config
for (const [k, v] of [['arrival.text', pack.career_config.arrival.text], ['arrival.forward', pack.career_config.arrival.forward], ['standDown.text', pack.career_config.standDown.text], ['mail.good', pack.career_config.mail.good], ['mail.bad', pack.career_config.mail.bad], ['timeline texts', pack.career_config.timeline.flatMap((t) => t.text)]]) ok(v.length >= 3, `${k}: needs several variants`);
for (const t of pack.career_config.timeline) { checks++; ok(t.verify === true, `timeline week ${t.week}: historical beats must carry verify:true until checked`); }
console.log(fails ? `${fails} FAILED (${checks} things checked)` : `purpose lint passed (${checks} things checked)`); process.exit(fails ? 1 : 0);
