// Firebase loop: the company commander hands out a task per campaign day.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
import { pickTask, strengthFrac, dateOf, areaMood } from '../src/sim/company.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const C = pack.company;
ok(C.tasks.every((t) => pack.missions[t.mission]), 'every task points at a real mission');
ok(C.tasks.every((t) => t.order && t.brief && t.goal && t.title), 'every task has an order, brief, goal and title');
// deterministic per campaign seed and day
const a = Campaign.fresh(11), b = Campaign.fresh(11), c = Campaign.fresh(12);
ok(a.task(pack).id === b.task(pack).id && a.task(pack).order === b.task(pack).order, 'same campaign seed gives the same first tasking');
const seq = (cp) => { const out = []; for (let i = 0; i < 12; i++) { if (cp.loc(pack) === 'rear' && cp.dayOn(pack)) { let g = 0; while (cp.loc(pack) === 'rear' && g++ < 20) cp.endDay(pack); } out.push(cp.task(pack).id); cp.apply(pack, { men: [], contact: i % 2 === 0, usKIA: 0, usDown: 0 }, 't'); } return out.join(','); };
ok(seq(Campaign.fresh(11)) === seq(Campaign.fresh(11)), 'a 12 day tasking sequence repeats exactly for one seed');
ok(seq(Campaign.fresh(11)) !== seq(Campaign.fresh(12)), 'different campaign seeds give different tasking');
// variety, and no same task twice in a row
const s = seq(Campaign.fresh(5)).split(',');
ok(new Set(s).size >= 3, 'at least three different tasks in 12 days (' + [...new Set(s)].join(' ') + ')');
ok(s.every((x, i) => i === 0 || x !== s[i - 1]), 'never the same task twice in a row');
// text has no unfilled placeholders
ok(!/[{}]/.test(a.task(pack).order + a.task(pack).override.brief), 'callsigns are filled in');
// understrength platoon gets light tasks only
const weak = { seed: 3, day: 4, intensity: 0.9, lastTask: null, people: Object.fromEntries(Array.from({ length: 10 }, (_, i) => ['p' + i, { status: i < 4 ? 'active' : 'recovering' }])) };
ok(strengthFrac(weak.people) < C.understrengthBelow, 'test platoon is understrength');
let allLight = true; for (let d = 0; d < 30; d++) { const t = pickTask(pack, { ...weak, day: d }); if (!C.tasks.find((x) => x.id === t.id).light) allLight = false; }
ok(allLight, 'an understrength platoon is only given light tasks');
// intensity: contact warms the area, quiet cools it
const h = Campaign.fresh(2); h.task(pack); const i0 = h.d.intensity; h.apply(pack, { men: [], contact: true, usKIA: 3, usDown: 3 }, 'x'); const i1 = h.d.intensity; h.task(pack); h.apply(pack, { men: [], contact: false, usKIA: 0, usDown: 0 }, 'x');
ok(i1 > i0 && h.d.intensity < i1, `intensity rises after a bloody fight (${i0.toFixed(2)} to ${i1.toFixed(2)}) and falls after a quiet day (${h.d.intensity.toFixed(2)})`);
ok(h.d.day === 2 && dateOf(pack, 0) === '24 January 1968' && dateOf(pack, 8) === '1 February 1968', 'day counter and calendar dates (' + dateOf(pack, 8) + ')');
ok(['quiet', 'uneasy', 'active', 'hot'].includes(areaMood(h.d.intensity)), 'area mood word');
// save and reload keeps the same day's task
const r = Campaign.from(h.toJSON()); ok(r.task(pack).id === h.task(pack).id, 'a reloaded save shows the same tasking');
// debrief is first in the campaign notes
const n = Campaign.fresh(9); n.task(pack); const notes = n.apply(pack, { men: [], contact: true, usKIA: 0, usDown: 0 }, 'x'); ok(/Blackjack/.test(notes[0]), 'the company commander debriefs the platoon: ' + notes[0].slice(0, 40));
// every task runs in the engine with its own wording, and the cache task has its label
for (const t of C.tasks) {
  const tk = pickTask({ ...pack, company: { ...C, tasks: [C.tasks.find((x) => x.id === t.id)] } }, { seed: 1, day: 0, intensity: 0.5, people: {} });
  const w = new World({ pack, seed: 3, missionId: tk.mission, task: tk }); for (let i = 0; i < 20 * 30; i++) w.step();
  ok(w.mission.title === t.title && w.time > 29, `task ${t.id} runs as mission ${tk.mission} with its own title`);
}
const cache = pickTask({ ...pack, company: { ...C, tasks: C.tasks.filter((x) => x.id === 'cache') } }, { seed: 1, day: 0, intensity: 0.5, people: {} });
ok(cache.override.checkpointLabel === 'CACHE' && new World({ pack, seed: 3, missionId: cache.mission, task: cache }).mission.arriveText, 'the cache check has its own checkpoint label and arrival text');
// a firebase attack starts in contact
const fa = new World({ pack, seed: 2, missionId: 'firebase_attack' }); for (let i = 0; i < 20 * 120; i++) fa.step();
ok(fa.ambush.mode !== 'hidden' && fa.enemyUnits.some((e) => e.shots > 0), 'firebase_attack opens with the perimeter under fire');
process.exit(fails ? 1 : 0);
