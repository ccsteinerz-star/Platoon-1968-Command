// Mines: a man who steps on one (even running) always sets it off, and the blast is graded and sometimes permanent.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { mineBlast } from '../src/sim/combat.js';
import { Campaign } from '../src/sim/campaign.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 1. a man crossing a mine at running pace between two ticks (the old code checked every half second and needed to be within 0.9 m)
let missed = 0, N = 40;
for (let seed = 1; seed <= N; seed++) {
  const w = new World({ pack, seed, missionId: 'mine_trail' }), m = w.mines[0], u = w.usUnits.find((x) => x.role === 'rifleman');
  w.tick = 1; u.x = m.x - 2; u.y = m.y; u.mpx = u.x; u.mpy = u.y; // teleported: no swept path from where he began
  u.x = m.x + 2; u.y = m.y;                  // 4 m in one tick: stepped over it
  w.updateMines();
  if (m.state !== 'blown') missed++;
}
ok(missed === 0, `a man crossing a mine in one tick always sets it off (${N - missed}/${N})`);
// 2. standing still on a mine (arrived slowly) also sets it off
{ const w = new World({ pack, seed: 3, missionId: 'mine_trail' }), m = w.mines[0], u = w.usUnits.find((x) => x.role === 'rifleman'); u.x = m.x - 0.5; u.y = m.y; w.updateMines(); u.x = m.x; u.speedNow = 0; w.updateMines(); ok(m.state === 'blown', 'a slow step sets it off too'); }
// 3. grades: the man on the mine is hurt every time, and all four grades appear across the men nearby
const grade = {}, B = pack.doctrine.wounds.blast; let stepperHurt = 0, perms = 0, n = 0, killedAny = 0;
for (let seed = 1; seed <= 200; seed++) {
  const w = new World({ pack, seed, missionId: 'mine_trail' }), m = w.mines[0], us = w.usUnits.filter((x) => x.role === 'rifleman');
  const u = us[0]; u.x = m.x; u.y = m.y;
  // two more men at 3 m and 6 m
  us[1].x = m.x + 3; us[1].y = m.y; us[2].x = m.x + 6; us[2].y = m.y; us[1].posture = us[2].posture = 'standing';
  w.updateMines(); n++;
  if (u.wounds.length || u.status === 'dead') stepperHurt++;
  for (const v of [u, us[1], us[2]]) { const k = v.status === 'dead' ? 'killed' : (v.wounds[0] ? v.wounds[0].sev : 'none'); grade[k] = (grade[k] || 0) + 1; if (v.wounds.some((x) => x.perm)) perms++; if (v.status === 'dead') killedAny++; }
}
ok(stepperHurt === n, `the man on the mine is always hurt or killed (${stepperHurt}/${n})`);
ok(['light', 'serious', 'critical', 'killed', 'none'].every((k) => grade[k] > 0), `all grades occur: ${JSON.stringify(grade)}`);
ok(perms > 20, `some wounds are lasting (${perms} in ${n * 3} men)`);
// 4. a lasting wound takes the man out for the tour in the campaign
{
  const c = Campaign.fresh(9), w = new World({ pack, seed: 4, missionId: c.missionId(pack), roster: c.rosterView(), task: c.task(pack) });
  for (let i = 0; i < 100; i++) w.step();
  const victim = w.usUnits.find((x) => x.role === 'rifleman'); victim.wounds.push({ t: 1, dmg: 120, sev: 'critical', what: 'mine fragments', loc: 'feet', perm: 'lost his left foot' }); victim.status = 'down'; victim.hp = -10;
  const notes = c.apply(pack, { ...w.summary(), contact: false }, 'm');
  ok(c.d.people[victim.slot].status === 'invalided' && notes.some((x) => /lost his left foot/.test(x)), 'a lasting wound makes him invalided and says so');
  ok(!c.d.people[victim.slot].status.match(/active|recovering/), 'he does not come back');
}
// 5. marked mines are still found and not stepped on by the point man's squad (spotting still works)
{ let marked = 0; for (let seed = 1; seed <= 8; seed++) { const w = new World({ pack, seed, missionId: 'mine_trail' }); w.elById.sq1.pointMan = w.elById.sq1.units[1]; const pm = w.elById.sq1.pointMan, m = w.mines[0]; pm.x = m.x - 5; pm.y = m.y; for (let k = 0; k < 400 && m.state === 'armed'; k++) { w.tick = 10 * (k + 1); w.updateMines(); } if (m.state !== 'armed') marked++; } ok(marked >= 4, `a point man near a mine usually spots it (${marked}/8)`); }
// 6. the decision: halt, choose, resume
function spotted(seed) {
  const w = new World({ pack, seed, missionId: 'mine_trail' }); w.autoMine = false;
  const el = w.elById.sq1, u = el.units[1], m = w.mines[0]; u.x = m.x - 6; u.y = m.y; u.mpx = u.x; u.mpy = u.y; el.pointMan = u;
  for (let k = 1; k < 400 && m.state === 'armed'; k++) { w.tick = 10 * k; w.updateMines(); }
  return { w, el, u, m };
}
{ const { w, el, m } = spotted(2); ok(m.state === 'spotted' && el.order.type === 'halt' && w.mineQueue.length === 1, 'a spotted mine halts the squad and asks the player');
  const had = m.resume; ok(w.mineDecide(m, 'around') && m.state === 'marked' && el.order === had, 'going around marks it and the squad resumes its order'); }
{ const { w, u, m } = spotted(3); w.mineDecide(m, 'blow'); ok(m.state === 'working', 'blowing it in place takes time'); w.time = m.doneAt + 1; w.updateMines(); ok(m.state === 'blown' && w.usUnits.every((x) => x.status === 'ok'), 'the charge clears it and nobody is hurt'); }
{ let cleared = 0, blown = 0; for (let sd = 1; sd <= 60; sd++) { const { w, m } = spotted(sd); if (m.state !== 'spotted') continue; w.mineDecide(m, 'probe'); w.time = m.doneAt + 1; w.updateMines(); if (m.state === 'cleared') cleared++; if (m.state === 'blown') blown++; } ok(cleared > blown && blown >= 1, `probing usually works but sometimes sets it off (${cleared} cleared, ${blown} blown)`); }
{ const { w, m } = spotted(4); w.mineDecide(m, 'engineers'); const t = w.engineersAt; ok(m.state === 'marked' && t > w.time + 200, 'engineers take minutes'); w.time = t + 1; w.updateMines(); ok(m.state === 'cleared', 'the engineers lift it'); }
{ const { w, m } = spotted(5); w.radioDead = true; ok(w.mineDecide(m, 'engineers') === false, 'engineers cannot be called with a dead radio'); }
// 7. headless runs decide by themselves (nobody is there to ask)
{ const w = new World({ pack, seed: 2, missionId: 'mine_trail' }); ok(w.autoMine === true, 'simulations decide mines automatically'); }
// 8. marked mines keep men away
{ const w = new World({ pack, seed: 6, missionId: 'mine_trail' }); const m = w.mines[0], u = w.usUnits.find((x) => x.role === 'rifleman'); m.state = 'marked'; u.x = m.x + 0.5; u.y = m.y; u.mpx = u.x; u.mpy = u.y; w.updateMines(); ok(Math.hypot(u.x - m.x, u.y - m.y) >= pack.doctrine.mineHandling.avoidR - 0.01, 'men are pushed away from a marked mine'); }
// 9. mines are part of every walking patrol (about a third of real casualties), and they mostly wound
{ for (const id of ['patrol_contact', 'sniper_patrol', 'bunker_complex', 'mine_trail', 'cache_check']) { const w = new World({ pack, seed: 3, missionId: id }); ok(w.mines.length >= 1, `${id} has mines on the trail (${w.mines.length})`); }
  let killed = 0, hurt = 0; for (let sd = 1; sd <= 200; sd++) { const w = new World({ pack, seed: sd, missionId: 'mine_trail' }); const u = w.usUnits.find((x) => x.role === 'rifleman'); const hit = mineBlast(w, u.x, u.y); const me = hit.find((h) => h.u === u); if (me) { hurt++; if (me.g === 'killed') killed++; } }
  ok(hurt > 120 && killed / hurt < 0.25, `a man on a mine is usually wounded, rarely killed outright (${killed} killed of ${hurt} hurt)`); }
// 10. the point man's skill matters: a veteran finds a mine more often than a green man
{ const find = (exp) => { let n = 0; for (let sd = 1; sd <= 60; sd++) { const w = new World({ pack, seed: sd, missionId: 'mine_trail' }); const el = w.elById.sq1, pmn = el.units[0]; el.pointMan = pmn; pmn.exp = exp; const m = w.mines[0]; pmn.x = m.x - 6; pmn.y = m.y; pmn.mpx = pmn.x; pmn.mpy = pmn.y; for (const mm of w.mines) if (mm !== m) mm.state = 'cleared'; for (let i = 0; i < 12; i++) { w.tick = i * 10; w.updateMines(); } if (['spotted', 'working', 'marked', 'cleared'].includes(m.state)) n++; } return n; };
  const g = find('green'), v = find('veteran'); ok(v > g + 8, `a veteran point man finds more mines than a green one (${v} against ${g} of 60)`); }
console.log(fails ? `${fails} FAILED` : 'all mine tests passed'); process.exit(fails ? 1 : 0);
