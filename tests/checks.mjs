// Rear skill checks: odds shown before the roll, deterministic rolls, grades, effects, errands done only when the roll works.
import { loadPack } from './loadpack.mjs';
import { Campaign } from '../src/sim/campaign.js';
import { skillMod, chanceOf, approachesOf, rollCheck, sceneOf } from '../src/sim/base/checks.js';
import { choicesOf } from '../src/sim/base/day.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mkSpec = (strengths, flaws, commission = 'ocs', prior = 'none') => ({ name: 'Test Lt', hometown: 'Dayton', commission, prior, strengths, flaws, statement: '' });
const mk = (seed, spec) => { const c = Campaign.fresh(seed); c.setLt(pack, spec || mkSpec(pack.lt.strengths.slice(0, 2).map((x) => x.id), pack.lt.flaws.slice(0, pack.lt.pick.flaws).map((x) => x.id))); c.endArrival(); c.d.dayState = null; return c; };
// data
const ids = pack.base.waiting.tasks.map((t) => t.id);
ok(ids.every((id) => pack.checks.scenes[id] && pack.checks.scenes[id].approaches.length >= 2), 'every rear errand has a scene with at least two approaches');
ok(Object.values(pack.checks.scenes).every((sc) => sc.approaches.every((a) => ['crit', 'success', 'partial', 'fail', 'botch'].every((g) => a.outcomes[g] && a.outcomes[g].text) && pack.checks.skills[a.skill])), 'every approach names a real skill and has all five outcomes');
// the LT is built from his background
{
  const by = mk(1, mkSpec(['bythebook', 'calm'], ['stubborn'])), ch = mk(1, mkSpec(['charmer', 'easy'], ['temper']));
  ok(skillMod(pack, by.d, 'paper') > skillMod(pack, ch.d, 'paper'), 'a by-the-book officer is better at paperwork');
  ok(skillMod(pack, ch.d, 'charm') > skillMod(pack, by.d, 'charm'), 'a charmer is better at persuading');
  const w = mk(1, mkSpec(['bythebook', 'calm'], ['stubborn'])); const m0 = skillMod(pack, w.d, 'rank'); Object.values(w.d.people).find((p) => p.lt).stress = 90; ok(skillMod(pack, w.d, 'rank') < m0, 'stress lowers every skill');
}
// odds
ok(chanceOf(pack, 0, 10, false) === 55 && chanceOf(pack, 0, 40, false) === 5 && chanceOf(pack, 20, 2, false) === 95, 'odds are d20 odds, never below 5 or above 95 percent');
ok(chanceOf(pack, 0, 10, true) > chanceOf(pack, 0, 10, false), 'spending a favor improves the odds');
// the roll
{
  const c = mk(7), pl = pack.base.places.find((p) => p.id === 'supply_rear'), ch = choicesOf(pack, c.d, pl).find((x) => x.id === 'wait_quarters');
  ok(sceneOf(pack, ch) && approachesOf(pack, c.d, ch).length === 3 && approachesOf(pack, c.d, ch).every((a) => a.chance >= 5 && a.chance <= 95), 'the errand shows three approaches with odds');
  const c1 = mk(7), c2 = mk(7), r1 = rollCheck(pack, c1.d, ch, 'pull'), r2 = rollCheck(pack, c2.d, ch, 'pull');
  ok(r1.roll === r2.roll && r1.grade === r2.grade, 'the same campaign, day and counter roll the same');
  // distribution over many campaigns follows the odds
  let pass = 0, n = 400, expect = 0; for (let s = 1; s <= n; s++) { const q = mk(s); const a = approachesOf(pack, q.d, ch).find((x) => x.id === 'charm'); expect += a.chance; const r = rollCheck(pack, q.d, ch, 'charm'); if (r.margin >= 0 || r.roll === 20) pass++; }
  ok(Math.abs(pass / n - expect / n / 100) < 0.12, `the rolls follow the odds shown (${(pass / n * 100).toFixed(0)}% against ${(expect / n).toFixed(0)}%)`);
  const grades = new Set(); for (let s = 1; s <= 400; s++) grades.add(rollCheck(pack, mk(s).d, ch, 'trade').grade); ok(grades.size === 5, 'all five outcomes happen: ' + [...grades].join(', '));
  // an attempt: costs the block, applies the outcome, marks the errand only when it worked
  let done = 0, notdone = 0, textOk = true;
  for (let s = 1; s <= 60; s++) {
    const q = mk(s), before = q.day(pack).left, r = q.attempt(pack, 'supply_rear', 'wait_quarters', 'pull');
    textOk = textOk && r.ok && r.text.length > 20 && r.check && q.day(pack).left === before - 1;
    if (r.check.done) { done++; if (!q.d.waitDone || !q.d.waitDone.quarters) textOk = false; } else { notdone++; if (q.d.waitDone && q.d.waitDone.quarters) textOk = false; }
  }
  ok(textOk && done > 0 && notdone > 0, `an attempt spends a part of the day, reads out the result and only counts the errand when it worked (${done} done, ${notdone} not)`);
  const q = mk(3); q.attempt(pack, 'supply_rear', 'wait_quarters', 'pull'); const again = q.attempt(pack, 'supply_rear', 'wait_quarters', 'charm'); ok(!again.ok, 'a second try at the same errand the same day is refused');
  const q2 = mk(4), s0 = q2.d.meters.standing; q2.attempt(pack, 'supply_rear', 'wait_quarters', 'charm', true); ok(q2.d.meters.standing <= s0 - 0.5, 'calling in a favor costs standing');
}
// favors are rolled too: a miss gets nothing, special effects (intel mark, early lift) only on a clean success
{
  const f = pack.checks.scenes.favor; ok(f && f.approaches.length >= 3 && f.approaches.every((a) => Object.values(a.outcomes).every((o) => Array.isArray(o.text) && o.text.length >= 3)), 'the favor scene has three approaches with at least three text variants per outcome');
  let hit = 0, miss = 0, bad = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const c = mk(seed); c.d.meters.standing = 90; c.d.met = { ...(c.d.met || {}), kessler: 1 };
    const plc = pack.cast.cast.find((x) => x.id === 'kessler').place;
    const r = c.attempt(pack, plc, 'favor_kessler', ['charm', 'rank', 'trade'][seed % 3]);
    if (!r.ok) { bad++; continue; }
    const got = !!c.d.liftEarly; if (r.check.grade === 'crit' || r.check.grade === 'success') { if (got) hit++; else bad++; } else { if (got) bad++; else miss++; }
  }
  ok(hit > 3 && miss > 3 && bad === 0, `the early-lift favor only works on a success (${hit} worked, ${miss} did not, ${bad} wrong)`);
}
console.log(fails ? `${fails} FAILED` : 'all check tests passed'); process.exit(fails ? 1 : 0);
