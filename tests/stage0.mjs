// Stage 0 clean-up: hot LZ opens fire on its own, quiet days, 60-day beta tour profile.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
import { pickTask } from '../src/sim/company.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// hot LZ: nobody gives an order and nobody is seen, yet the treeline opens up within seconds
const lz = new World({ pack, seed: 4, missionId: 'hot_lz' }); lz.checkEnd = () => {};
for (let i = 0; i < 20 * 20; i++) lz.step();
ok(lz.ambush.mode !== 'hidden', 'hot LZ: the ring is engaged from the start (' + lz.ambush.why + ')');
const shots = lz.enemyUnits.reduce((a, e) => a + e.shots, 0); ok(shots > 15, 'hot LZ: the enemy really fires within 20 seconds (' + shots + ' rounds)');
// other missions keep their old trigger (no openAt)
const pc = new World({ pack, seed: 4, missionId: 'patrol_contact' });
ok(pack.missions.patrol_contact.enemy.ambush.openAt === undefined && pc.ambush.mode === 'hidden', 'patrol: the ambush still waits for the platoon');
// quiet days: no enemy at all, mission still ends sensibly
for (const [id, mid, want] of [['patrol', 'patrol_contact', 'no_contact'], ['cache', 'cache_check', null], ['sniper', 'sniper_patrol', 'no_contact'], ['ambush', 'ambush_set', 'missed'], ['bunkers', 'bunker_complex', 'no_contact']]) {
  const w = new World({ pack, seed: 3, missionId: mid, task: { id, mission: mid, override: {}, quiet: true } });
  ok(w.enemyUnits.length === 0, `quiet ${id}: nobody is out there`);
  if (want) { while (!w.result && w.time < 1300) w.step(); ok(w.result && w.result.outcome === want, `quiet ${id}: ends as '${want}' (${w.result && w.result.outcome} at ${Math.round(w.time)} s)`); }
}
// quiet days are drawn from the campaign rng: same seed gives the same quiet days; hotter areas give fewer
const draw = (i) => { let q = 0; for (let d = 0; d < 400; d++) if (pickTask(pack, { seed: 5, day: d, intensity: i, lastTask: null, people: {} }).quiet) q++; return q; };
ok(draw(0.2) === draw(0.2), 'quiet days are repeatable for one seed');
ok(draw(0.15) > draw(0.8), `a hot area has fewer quiet days (${draw(0.15)} against ${draw(0.8)} out of 400)`);
ok(!pack.company.tasks.filter((t) => ['lzsecure', 'perimeter'].includes(t.id)).some((t) => t.quiet), 'the air assault and the perimeter attack are never quiet');
// beta tour profile
ok(pack.tour.tourDays === 60 && pack.tour.profiles.full.tourDays === 365 && pack.tour.arrivalDays === 365, 'beta tour is 60 days, the full 365 stays in the data, replacements serve a full tour');
const c = Campaign.fresh(2); ok(c.d.cal === 0 && pack.tour.ltStaff.day < pack.tour.tourDays, 'the staff-job offer comes before the end of the beta tour');
console.log(fails ? `${fails} FAILED` : 'all stage 0 tests passed'); process.exit(fails ? 1 : 0);
