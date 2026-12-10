// Self-play content review. Usage: node tools/review.mjs [campaigns per style=2] [days=40] [--md file]
// Plays whole campaigns, collects every line of text the player would read and every mission result, and flags
// what looks boring, wrong or broken: unfilled {placeholders}, "undefined"/"NaN", the same line again and again,
// "nothing lost" next to a death, missions where nothing happened, tasks that repeat, days that say nothing.
import fs from 'node:fs';
import { loadPack } from '../tests/loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
import { playCampaign, STYLES } from '../src/sim/harness.js';
const pack = loadPack(), N = Number(process.argv[2] || 2), days = Number(process.argv[3] || 40);
const texts = new Map(), missions = [], dayNotes = [], flags = [];
const norm = (t) => t.replace(/\d+/g, '#').replace(/\b(PFC|SP4|SGT|SSG|LT|CPL|PV2|2LT)\s+[A-Z][a-z]+/g, '$1 NAME').slice(0, 90);
const seen = (t, where) => { if (typeof t !== 'string' || !t.trim()) return; const k = norm(t), e = texts.get(k) || { n: 0, sample: t, where }; e.n++; texts.set(k, e);
  if (/\{\w+\}|undefined|NaN|\[object|null\b/.test(t)) flags.push(`BROKEN TEXT (${where}): ${t.slice(0, 140)}`);
  if (/nothing lost|nothing found, but nothing/i.test(t) && /killed|KIA/i.test(t)) flags.push(`CONTRADICTION (${where}): ${t.slice(0, 140)}`); };
let run = 0;
for (const style of Object.keys(STYLES)) for (let s = 1; s <= N; s++) {
  run++; let last = null;
  const r = playCampaign({ pack, World, Campaign }, { style, seed: 500 + s, maxDays: days,
    onMission: ({ tk, r, w, notes, cal }) => { missions.push({ id: tk.id, style, cal, outcome: r.outcome, kia: r.usKIA, down: r.usDown, enemyKIA: r.enemyKIA || 0, contact: !!r.contact, time: Math.round(w.time) }); for (const n of notes) seen(n, 'debrief'); if (last === tk.id) flags.push(`REPEAT TASK (${style} ${500 + s}): ${tk.id} twice in a row on day ${cal}`); last = tk.id; },
    onDay: ({ notes, cal, loc }) => { dayNotes.push({ n: notes.length, loc }); for (const n of notes) seen(n, 'day'); } });
  for (const e of r.errors) flags.push(`ERROR (${style}): ${e}`); for (const v of r.violations) flags.push(`INVARIANT (${style}): ${v}`); if (r.stuck) flags.push(`STUCK (${style}): ${r.stuck}`);
}
const L = ['# Content review', '', `${run} campaigns, ${missions.length} missions.`, ''];
// per task type
const by = {}; for (const m of missions) (by[m.id] = by[m.id] || []).push(m);
L.push('## Missions by tasking', '', '| task | runs | no contact | no enemy killed | avg KIA | avg length (s) | outcomes |', '|---|---|---|---|---|---|---|');
for (const [id, a] of Object.entries(by)) {
  const f = (p) => Math.round(100 * a.filter(p).length / a.length) + '%', avg = (k) => (a.reduce((x, m) => x + m[k], 0) / a.length).toFixed(1), oc = {}; for (const m of a) oc[m.outcome] = (oc[m.outcome] || 0) + 1;
  L.push(`| ${id} | ${a.length} | ${f((m) => !m.contact)} | ${f((m) => !m.enemyKIA)} | ${avg('kia')} | ${avg('time')} | ${Object.entries(oc).map(([k, v]) => k + ' ' + v).join(', ')} |`);
  if (a.length >= 4 && a.filter((m) => !m.contact).length / a.length > 0.7) flags.push(`BORING? (${id}): ${f((m) => !m.contact)} of ${a.length} runs had no contact at all`);
  if (a.length >= 4 && a.filter((m) => m.kia === 0 && m.enemyKIA === 0).length / a.length > 0.8) flags.push(`NOTHING HAPPENS (${id}): no deaths either side in ${f((m) => m.kia === 0 && m.enemyKIA === 0)} of runs`);
  if (a.length >= 4 && a.reduce((x, m) => x + m.kia, 0) / a.length > 6) flags.push(`TOO DEADLY? (${id}): average ${avg('kia')} KIA`);
}
const quiet = dayNotes.filter((d) => d.n === 0).length; L.push('', `Days that said nothing at all: ${quiet} of ${dayNotes.length} (${Math.round(100 * quiet / Math.max(1, dayNotes.length))}%).`);
if (dayNotes.length && quiet / dayNotes.length > 0.5) flags.push(`DEAD DAYS: ${Math.round(100 * quiet / dayNotes.length)}% of days printed no news`);
const reps = [...texts.entries()].filter(([, e]) => e.n >= 6).sort((a, b) => b[1].n - a[1].n).slice(0, 12);
L.push('', '## Lines the player will see over and over', '', ...(reps.length ? reps.map(([, e]) => `- ${e.n}x (${e.where}): ${e.sample.slice(0, 120)}`) : ['none over 5 times']));
for (const [, e] of reps.slice(0, 5)) flags.push(`REPEATED LINE ${e.n}x (${e.where}): ${e.sample.slice(0, 100)}`);
L.push('', flags.length ? '## Flags' : '## No flags', '', ...[...new Set(flags)].map((f) => '- ' + f));
const md = L.join('\n'); console.log(md);
const i = process.argv.indexOf('--md'); if (i > 0) fs.writeFileSync(process.argv[i + 1], md + '\n');
