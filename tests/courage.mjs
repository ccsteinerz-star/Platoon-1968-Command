// Men act like men: bold, steady, wary or scared by nature and by the moment; leaders steady the shaken; orders to advance are not followed equally.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { courageOf, stanceOf, courageTick, advanceFactor, LEADER_ROLES } from '../src/sim/courage.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (seed = 3) => new World({ pack, seed, missionId: 'patrol_contact', roster: { seed: 7, people: {}, cal: 10, meters: { trust: 50, standing: 50 }, lt: null } });
const C = pack.doctrine.courage;
ok(Object.values(C.barks).every((l) => l.length >= 3), 'every behaviour has at least three wording variants');
const w = mk(); const men = w.usUnits.filter((u) => !u.isLt);
const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
ok(avg(men.filter((u) => LEADER_ROLES.includes(u.role)).map((u) => courageOf(w, u))) > avg(men.filter((u) => !LEADER_ROLES.includes(u.role)).map((u) => courageOf(w, u))), 'sergeants and team leaders are braver than the average man');
// traits and experience
const rifle = men.find((u) => u.role === 'rifleman'); rifle.exp = 'seasoned'; rifle.supp = 0; rifle.shakenUntil = 0;
rifle.traits = ['brave']; const brave = courageOf(w, rifle); rifle.traits = ['timid']; const timid = courageOf(w, rifle); rifle.traits = [];
ok(brave > timid + 0.3, `a brave man is far above a timid one (${brave.toFixed(2)} against ${timid.toFixed(2)})`);
const here = courageOf(w, rifle); rifle.supp = 60; const pinned = courageOf(w, rifle); rifle.supp = 0; rifle.shakenUntil = w.time + 20; const shaken = courageOf(w, rifle); rifle.shakenUntil = 0;
ok(pinned < here && shaken < here, 'being pinned or shaken by a casualty lowers courage');
// advancing under fire: scared lags, bold pushes
rifle.supp = 40; rifle.stance = 'scared'; const sc = advanceFactor(w, rifle, true); rifle.stance = 'bold'; rifle.bk_bold = -99; const bo = advanceFactor(w, rifle, true); rifle.stance = 'steady'; const st = advanceFactor(w, rifle, true);
ok(sc < 1 && bo > 1 && st === 1, `scared men lag, bold men push, steady men keep pace (${sc}, ${bo}, ${st})`);
ok(advanceFactor(w, rifle, false) === 1, 'nobody hangs back when nobody is shooting');
// a leader steadies a shaken man beside him
{
  const w2 = mk(5), el = w2.elById.sq1, ldr = el.units.find((u) => u.role === 'sqd_ldr'), man = el.units.find((u) => u.role === 'rifleman');
  man.x = ldr.x + 4; man.y = ldr.y + 2; man.supp = 70; let said = 0; w2.bus.on('behavior', (e) => { if (e.kind === 'steady') said++; });
  const before = man.supp; ldr.steadyT = -99; courageTick(w2, ldr, el);
  ok(man.supp < before && said === 1, `the squad leader steadies a man who is pinned beside him (${before} to ${man.supp.toFixed(0)}), and says so`);
  const lines = w2.events.filter((e) => /\w/.test(e.text)).length; ok(lines >= 1, 'the log has the line');
  man.supp = 70; courageTick(w2, ldr, el); ok(man.supp === 70, 'he cannot do it again within the cooldown');
  man.x = ldr.x + 60; ldr.steadyT = -99; man.supp = 70; courageTick(w2, ldr, el); ok(man.supp === 70, 'a man 60 m away is out of reach');
  // a panicked man is turned around
  man.x = ldr.x + 8; man.brokenT = 6; ldr.steadyT = -99; courageTick(w2, ldr, el); ok(man.brokenT < 6, 'a panicked man within reach is rallied');
}
// in a real fight the behaviours show up, and bad men and good men differ
{
  let hang = 0, bold = 0, steady = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const w3 = mk(seed); w3.bus.on('behavior', (e) => { if (e.kind === 'hang') hang++; if (e.kind === 'bold') bold++; if (e.kind === 'steady' || e.kind === 'rally') steady++; });
    let t = null; while (!w3.result && w3.time < 450) { w3.step(); if (t === null && w3.platContactT >= 0) { t = w3.time; for (const id of ['sq1', 'sq2', 'sq3']) w3.order(id, { type: 'assault', x: w3.lt.x + 40, y: w3.lt.y }); } }
  }
  ok(hang > 0 && bold > 0 && steady > 0, `in real fights some men hang back, some go first and leaders steady them (${hang}, ${bold}, ${steady})`);
}
console.log(fails ? `${fails} FAILED` : 'all courage tests passed'); process.exit(fails ? 1 : 0);
