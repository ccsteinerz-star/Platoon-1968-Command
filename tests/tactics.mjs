// Autonomous tactics from docs/references: US squad leaders act on their own after contact; the VC withdraw fast, leave a rear guard,
// run for a flank, leave when support is called, shoot and move (snipers), and mines go on bends.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { isActive } from '../src/sim/units.js';
import { ncoInitiative } from '../src/sim/tactics.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const fight = (seed, mission, o = {}) => { const w = new World({ pack, seed, missionId: mission, ...(o.world || {}) }); w.checkEnd = () => {}; if (o.setup) o.setup(w); for (let i = 0; i < 20 * (o.sec || 150); i++) { w.step(); if (o.each) o.each(w, i); } return w; };
const tot = (w, k) => w.elements.reduce((a, e) => a + ((e.initiatives && e.initiatives[k]) || 0), 0);
// 1. with no orders from the player, squad leaders take the initiative in a fight
{ let flank = 0, brk = 0, sup = 0, said = 0, asl = 0;
  for (let s = 1; s <= 10; s++) { const w = fight(s, 'patrol_contact', { sec: 200 }); flank += tot(w, 'flank'); brk += tot(w, 'break'); sup += tot(w, 'suppress'); asl += tot(w, 'assault'); said += w.events.filter((e) => /initiative/.test(e.text)).length; }
  console.log('  initiatives over 10 fights: flank', flank, 'break contact', brk, 'suppress', sup, 'assault', asl);
  ok(flank + brk + sup + asl >= 5, 'squad leaders act on their own after contact (' + (flank + brk + sup + asl) + ' times in 10 fights)');
  ok(said >= flank + brk + sup + asl, 'and the log says so (squad leader shouts the order)'); }
// 1b. when the enemy is in sight, they fight rather than only suppress: assault a near ambush, flank a far one (the decision called directly)
{ let asl = 0, flk = 0;
  for (let s = 1; s <= 30; s++) {
    for (const [dist, key] of [[15, 'assault'], [80, 'flank']]) {
      const w = new World({ pack, seed: s, missionId: 'patrol_contact' }); const el = w.elById.sq2; const act = el.units.filter(isActive);
      const L = act[0]; el.order = null; w.time = 100; el.contactT = 95; el.contactSeenT = 85; el.autoT = undefined; el.decideT = undefined; el.settings = { ...(el.settings || {}), initiative: 'on' };
      const foe = w.enemyUnits.find(isActive); foe.x = L.x + dist; foe.y = L.y; act.forEach((u) => { u.supp = 0; u.known.set(foe.id, { x: foe.x, y: foe.y, t: w.time, seenT: w.time, vis: true, unc: 0, unit: foe }); });
      w.time += 1; for (const u of act) for (const [, k] of u.known) k.seenT = w.time;
      el.threat = { x: foe.x, y: foe.y, t: w.time };
      ncoInitiative(w, el, act); const I = el.initiatives || {}; if (key === 'assault') asl += I.assault || 0; else flk += I.flank || 0; } }
  ok(asl >= 5 && flk >= 5, `with the enemy in sight the squad leader assaults a near one (${asl}/30) and flanks a far one (${flk}/30)`); }
// 2. the player can switch it off, and an explicit hold is respected
{ let on = 0, off = 0, held = 0;
  for (let s = 1; s <= 8; s++) {
    const a = fight(s, 'patrol_contact', { sec: 150 }); on += ['flank', 'break', 'suppress', 'assault'].reduce((x, k) => x + tot(a, k), 0);
    const b = fight(s, 'patrol_contact', { sec: 150, setup: (w) => { for (const e of w.elements) e.settings = { ...e.settings, initiative: 'off' }; } }); off += ['flank', 'break', 'suppress', 'assault'].reduce((x, k) => x + tot(b, k), 0);
    const c = fight(s, 'patrol_contact', { sec: 150, setup: (w) => { for (const e of w.elements) w.order(e.id, { type: 'hold' }); } }); held += ['flank', 'break', 'suppress', 'assault'].reduce((x, k) => x + tot(c, k), 0);
  }
  ok(on > 0 && off === 0, `the player can turn initiative off (${on} with, ${off} without)`);
  ok(held === 0, 'a squad told to hold, holds (' + held + ')'); }
// 3. a hurt, pinned squad breaks contact instead of fighting on
{ let brk = 0; for (let s = 1; s <= 12; s++) { const w = fight(s, 'patrol_contact', { sec: 150, each: (w, i) => { if (i === 20 * 25) { const e = w.elById.sq2; e.units.slice(0, 4).forEach((u) => { if (isActive(u)) { u.status = 'down'; u.hp = 10; } }); } } }); brk += tot(w, 'break'); }
  ok(brk >= 2, 'a squad that has lost a third of its men breaks contact by itself (' + brk + ')'); }
// 4. VC: rear guard holds while the rest withdraw
{ let guards = 0, held = 0;
  for (let s = 1; s <= 6; s++) { const w = fight(s, 'patrol_contact', { sec: 260 }); if (w.ambush.mode === 'withdraw') { const rg = w.enemyUnits.filter((u) => u.rearGuard); guards += rg.length; if (rg.length) held++; } }
  ok(guards >= 1 && held >= 1, `the VC leave a rear guard (machine gunner) while the rest pull out (${guards} men in ${held} fights)`); }
// 5. VC: support called makes them leave sooner
{ let earlier = 0, n = 0;
  for (let s = 1; s <= 8; s++) {
    const base = fight(s, 'patrol_contact', { sec: 300 });
    const sup = fight(s, 'patrol_contact', { sec: 300, each: (w, i) => { if (w.ambush.mode === 'engaged' && w.supportCallT === undefined && w.time - w.ambush.t0 > 6) w.supportCallT = w.time; } });
    if (base.ambush.mode !== 'hidden' && sup.ambush.mode !== 'hidden') { n++; if ((sup.ambush.supportBreakAt || Infinity) < (base.ambush.t0 + base.ambush.dur)) earlier++; } }
  ok(n > 0 && earlier >= Math.ceil(n * 0.4), `calling in support makes the VC break off before their time is up (${earlier}/${n})`); }
// 6. VC flankers: some fights show men working round to the side
{ let fl = 0; for (let s = 1; s <= 12; s++) { const w = fight(s, 'patrol_contact', { sec: 240 }); if (w.enemyEls.some((e) => e.flankOn && e.flankers)) fl++; } ok(fl >= 2, `the VC work round to a flank in some fights (${fl}/12)`); }
// 7. snipers shoot and move
{ let moves = 0, n = 0; for (let s = 1; s <= 6; s++) { const w = fight(s, 'sniper_patrol', { sec: 150 }); const sn = w.enemyUnits.filter((u) => u.role === 'nva_sniper'); if (sn.length) { n++; moves += sn.reduce((a, u) => a + (u.moves || 0), 0); } } ok(n > 0 && moves >= 1, `snipers change position after shooting (${moves} moves in ${n} fights)`); }
// 8. mines go on bends: mines sit on sharper bends than the average trail point
{ let mine = 0, avg = 0, n = 0;
  for (let s = 1; s <= 12; s++) { const w = new World({ pack, seed: s, missionId: 'mine_trail' }); const map = w.map; const bend = (sd) => { const a = map.trailAt(Math.max(0, sd - 8)), b = map.trailAt(sd + 8); return Math.abs(Math.atan2(Math.sin(b.heading - a.heading), Math.cos(b.heading - a.heading))); };
    for (const m of w.mines) { let best = 0, bd = 1e9; for (let sd = 0; sd < map.trailLen; sd += 2) { const p = map.trailAt(sd), d = Math.hypot(p.x - m.x, p.y - m.y); if (d < bd) { bd = d; best = sd; } } mine += bend(best); n++; }
    for (let sd = 20; sd < map.trailLen - 20; sd += 10) avg += bend(sd) / ((map.trailLen - 40) / 10); }
  avg /= 12; mine /= Math.max(1, n); ok(n > 5 && mine > avg * 1.2, `mines sit on bends (mean bend ${mine.toFixed(2)} rad at mines vs ${avg.toFixed(2)} on the trail)`); }
console.log(fails ? `${fails} FAILED` : 'all tactics tests passed'); process.exit(fails ? 1 : 0);
