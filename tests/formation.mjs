// Formations, movement techniques, spacing, security, human factors, platoon formations, and what a mine does to a bunched column.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { isActive } from '../src/sim/units.js';
import { mineBlast } from '../src/sim/combat.js';
import { FORMS, autoFormation, autoTechnique, spacingFor, sectorFor, disorderOf, contactRisk, meanSpacing } from '../src/sim/formation.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (seed, o = {}) => { const w = new World({ pack, seed, ...o }); w.checkEnd = () => {}; return w; };
const run = (w, s) => { for (let i = 0; i < 20 * s; i++) w.step(); };
const frame = (L, u) => { const fx = Math.cos(L.heading), fy = Math.sin(L.heading), dx = u.x - L.x, dy = u.y - L.y; return { back: -(dx * fx + dy * fy), lat: -dx * fy + dy * fx }; };
const clearGround = (w, dens) => { const g = w.map.grid; g.density.fill(dens); g.terrain.fill(pack.terrain.types.findIndex((t) => t.id === 'forest_open')); };

// 1. every formation produces its own shape
{
  const shape = {};
  for (const f of FORMS) {
    const w = mk(5); clearGround(w, 0.02); const e = w.elById.sq2; for (const u of e.units) { u.exp = 'veteran'; u.nerve = 1.1; }
    w.order('sq2', { type: 'move', x: e.units[0].x + 150, y: e.units[0].y, pace: 'normal', route: 'direct', formation: f, technique: 'traveling' }); run(w, 40);
    const act = e.units.filter(isActive), L = act[0], fr = act.slice(1).map((u) => frame(L, u));
    const latSpread = Math.max(...fr.map((q) => q.lat)) - Math.min(...fr.map((q) => q.lat)), backMax = Math.max(...fr.map((q) => q.back)), backMin = Math.min(...fr.map((q) => q.back));
    shape[f] = { latSpread, backMax, backMin, sides: new Set(fr.map((q) => Math.sign(Math.round(q.lat)))).size, sp: meanSpacing(act), ctxFmt: e.fmtShown };
    console.log(' ', f, JSON.stringify(Object.fromEntries(Object.entries(shape[f]).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(1) : v]))));
  }
  ok(Object.values(shape).every((s, i) => s.ctxFmt === FORMS[i]), 'a manual formation order is obeyed (overrides auto)');
  ok(shape.file.latSpread < shape.wedge.latSpread / 3 && shape.file.backMax > shape.stagger.backMax, 'file is narrow and long, the staggered column shorter and wider');
  ok(shape.stagger.sides >= 2 && shape.stagger.backMax > 12, 'staggered column: men on both sides, strung out behind the leader');
  ok(shape.wedge.latSpread > shape.file.latSpread * 2, 'wedge spreads sideways');
  ok(shape.line.latSpread > shape.wedge.latSpread * 0.7 && shape.line.backMax < shape.wedge.backMax, 'line is abreast: wider than deep');
  ok(shape.vee.backMin < -1, 'vee has wings ahead of the leader');
}
// 2. spacing follows terrain, visibility, mines, expected contact
{
  const w = mk(6); const e = w.elById.sq1, L = e.units[0]; L.heading = 0;
  clearGround(w, 0.12); e.techShown = 'traveling'; const dense = spacingFor(w, e, 'wedge', L);
  clearGround(w, 0); const open = spacingFor(w, e, 'wedge', L);
  ok(open > dense * 1.5, `open ground spreads the men, dense jungle closes them up (${open.toFixed(1)} m vs ${dense.toFixed(1)} m)`);
  const w2 = mk(6); w2.mission.hazards = null; clearGround(w2, 0.02); const e2 = w2.elById.sq1; e2.techShown = 'traveling'; const base = spacingFor(w2, e2, 'stagger', e2.units[0]);
  w2.mission.hazards = { ...(w2.mission.hazards || {}), mines: 3 }; const mined = spacingFor(w2, e2, 'stagger', e2.units[0]);
  ok(mined > base * 1.2, `a mine threat widens the interval (${base.toFixed(1)} to ${mined.toFixed(1)} m)`);
  e2.techShown = 'bounding'; w2.mission.hazards.mines = 0; ok(spacingFor(w2, e2, 'stagger', e2.units[0]) < base, 'expected contact tightens it a little');
}
// 3. automatic choice and transitions
{
  const w = mk(7); const e = w.elById.sq1, L = e.units[0]; L.heading = 0; e.contactT = -999; w.platContactT = -999; w.threat = null;
  clearGround(w, 0.12); ok(autoFormation(w, e, L, { type: 'move' }) === 'file', 'dense jungle: file');
  const g = w.map.grid, tr = pack.terrain.types.findIndex((t) => t.id === 'trail'), cl = pack.terrain.types.findIndex((t) => t.id === 'clearing');
  clearGround(w, 0.02); g.terrain.fill(tr); ok(autoFormation(w, e, L, { type: 'move' }) === 'stagger', 'trail with room either side: staggered column');
  g.density.fill(0.07); g.terrain.fill(tr); L.x = 100; L.y = 100; for (let i = 0; i < g.w * g.h; i++) {} ok(autoFormation(w, e, L, { type: 'move' }) === 'file', 'narrow trail with jungle close on both sides: file');
  clearGround(w, 0); g.terrain.fill(cl); ok(autoFormation(w, e, L, { type: 'move' }) === 'wedge', 'open ground: wedge');
  ok(autoFormation(w, e, L, { type: 'assault' }) === 'line', 'assault: line');
  // transition while moving: file in jungle, then wedge when the squad walks out into a clearing
  const w2 = mk(8); const e2 = w2.elById.sq2, L2 = e2.units[0]; clearGround(w2, 0.12);
  w2.order('sq2', { type: 'move', x: L2.x + 120, y: L2.y, pace: 'normal', route: 'direct', formation: 'auto', technique: 'traveling' }); run(w2, 12);
  const first = e2.fmtShown; clearGround(w2, 0); w2.map.grid.terrain.fill(cl); run(w2, 12);
  ok(first === 'file' && e2.fmtShown === 'wedge', `formation switches by itself when the ground changes (${first} then ${e2.fmtShown})`);
}
// 4. techniques: chosen by contact risk, overridden by the player
{
  const w = mk(9); const e = w.elById.sq1, L = e.units[0]; clearGround(w, 0.03); e.contactT = -999; w.platContactT = -999; w.threat = null;
  ok(autoTechnique(w, e, L) === 'traveling', 'quiet and closed ground: traveling');
  const cl = pack.terrain.types.findIndex((t) => t.id === 'clearing'); w.map.grid.terrain.fill(cl); L.heading = 0;
  ok(['overwatch', 'bounding'].includes(autoTechnique(w, e, L)), 'danger area ahead (open ground): overwatch or bounding');
  e.contactT = w.time; ok(autoTechnique(w, e, L) === 'bounding', 'after contact: bounding overwatch');
  ok(contactRisk(w, e, L) > 0.6, 'risk is high after contact');
  const w2 = mk(9); clearGround(w2, 0.03); const e2 = w2.elById.sq1; e2.contactT = w2.time;
  w2.order('sq1', { type: 'move', x: e2.units[0].x + 90, y: e2.units[0].y, pace: 'normal', route: 'direct', technique: 'traveling', formation: 'wedge' }); run(w2, 10);
  ok(e2.techShown === 'traveling' && !e2.autoTech, 'a manual technique overrides the automatic one');
}
// 5. bounding: one half watches while the other moves, and the squad still gets there
{
  const w = mk(10); clearGround(w, 0.03); const e = w.elById.sq2, p0 = { x: e.units[0].x, y: e.units[0].y }; e.contactT = w.time;
  w.order('sq2', { type: 'move', x: p0.x + 110, y: p0.y, pace: 'normal', route: 'direct', formation: 'wedge', technique: 'bounding' });
  let split = 0, samples = 0, maxHalfStill = 0;
  for (let t = 0; t < 20 * 300; t++) { w.step(); if (t === 20 * 90) maxHalfStill = Math.max(...e.units.filter(isActive).map((u) => u.x - p0.x)); if (t % 20 === 0 && t > 100 && t < 20 * 90) { const act = e.units.filter(isActive), h = Math.ceil(act.length / 2), a = act.slice(0, h), b = act.slice(h); const mv = (g) => g.filter((u) => u.speedNow > 0.4).length / g.length; samples++; if ((mv(a) > 0.5 && mv(b) < 0.3) || (mv(b) > 0.5 && mv(a) < 0.3)) split++; } }
  ok(split / samples > 0.4, `bounding: one half moves while the other holds (${split}/${samples} samples)`);
  const prog = Math.max(...e.units.filter(isActive).map((u) => u.x - p0.x)); ok(maxHalfStill > 25 && prog > 80, `bounding is slow but gets there (${maxHalfStill.toFixed(0)} m in 90 s, ${prog.toFixed(0)} m of 110 in 300 s)`);
}
// 6. human factors: green and shaken men bunch up and drift; a veteran NCO corrects them in view
{
  const mkSq = (exp, supp, nerve) => { const w = mk(11); clearGround(w, 0.02); const e = w.elById.sq3; for (const u of e.units) if (u !== e.units[0]) { u.exp = exp; u.supp = supp; u.nerve = nerve; } return { w, e }; };
  const a = mkSq('veteran', 0, 1.1), b = mkSq('green', 40, 0.8);
  const da = disorderOf(a.w, a.e, a.e.units[1]), db = disorderOf(b.w, b.e, b.e.units[1]);
  ok(db > da + 0.4, `green and shaken men are far more disorderly (${db.toFixed(2)} vs ${da.toFixed(2)})`);
  for (const q of [a, b]) { q.w.order('sq3', { type: 'move', x: q.e.units[0].x + 130, y: q.e.units[0].y, pace: 'normal', route: 'direct', formation: 'stagger', technique: 'traveling' }); }
  let sa = 0, sb = 0, n = 0; for (let t = 0; t < 20 * 40; t++) { a.w.step(); b.w.step(); for (const q of [a, b]) for (const u of q.e.units) if (isActive(u) && u !== q.e.units[0]) { u.supp = Math.max(u.supp, q === b ? 30 : 0); } if (t > 200 && t % 20 === 0) { sa += meanSpacing(a.e.units.filter(isActive)); sb += meanSpacing(b.e.units.filter(isActive)); n++; } }
  ok(sb / n < sa / n - 0.5, `shaken green men bunch up (mean gap ${(sb / n).toFixed(1)} m vs ${(sa / n).toFixed(1)} m)`);
  ok((b.e.corrections || 0) >= 1 && b.w.events.some((l) => /interval|bunch|slot|Close it up|Spread out/i.test(l.text)), 'the NCO visibly corrects them (radio log shout)');
}
// 7. security sectors: no blind side
{
  const w = mk(12); const L = w.elById.sq1.units[0]; L.heading = 0.7;
  for (const f of FORMS) {
    const secs = Array.from({ length: 9 }, (_, i) => sectorFor(w, f, i, 9, L, false));
    ok(secs[0].kind === 'front' && secs[8].kind === 'rear', `${f}: point watches the front, last man the rear`);
    if (f !== 'line') ok(secs.some((s) => s.kind === 'left') && secs.some((s) => s.kind === 'right'), `${f}: flanks are covered on both sides`);
  }
  const all = Array.from({ length: 8 }, (_, i) => sectorFor(w, 'wedge', i, 8, L, true).dir % (Math.PI * 2)).sort((x, y) => x - y);
  let maxGap = 0; for (let i = 0; i < all.length; i++) maxGap = Math.max(maxGap, ((all[(i + 1) % all.length] - all[i]) + Math.PI * 2) % (Math.PI * 2)); ok(maxGap <= Math.PI * 2 / 8 * 1.05, 'at a halt: all-around security, no gap bigger than one sector');
  const w2 = mk(12); const e = w2.elById.sq1; run(w2, 6); ok(e.units.filter(isActive).slice(1).every((u) => u.sector), 'every man holds a sector once the squad halts');
}
// 8. platoon formations: LT, sergeant, RTO and medic near the front or center, MGs behind the lead squad
{
  for (const kind of ['column', 'wedge', 'vee']) {
    const w = mk(13); clearGround(w, 0.02); const lead = w.elById.sq1, L0 = lead.units[0];
    const r = w.orderPlatoon({ x: L0.x + 220, y: L0.y, kind, pace: 'normal', route: 'direct', technique: 'traveling' });
    ok(r !== false, `${kind}: platoon order accepted (command delay ${(+r).toFixed(1)} s)`);
    run(w, 100);
    const G = lead.units.find(isActive), pos = (id) => { const e = w.elById[id], a = e.units.filter(isActive); return frame(G, { x: a.reduce((s, u) => s + u.x, 0) / a.length, y: a.reduce((s, u) => s + u.y, 0) / a.length }); };
    const hq = pos('hq'), s2 = pos('sq2'), s3 = pos('sq3'), wp = pos('wpn');
    console.log(' ', kind, 'hq', hq.back.toFixed(0), hq.lat.toFixed(0), 'sq2', s2.back.toFixed(0), s2.lat.toFixed(0), 'sq3', s3.back.toFixed(0), s3.lat.toFixed(0), 'wpn', wp.back.toFixed(0), wp.lat.toFixed(0));
    ok(hq.back < Math.max(s2.back, s3.back) - 1 || kind !== 'column', `${kind}: HQ is not the tail`);
    ok(Math.abs(hq.back) < 75, `${kind}: HQ stays close behind the lead squad (just behind its tail)`);
    if (kind === 'column') ok(wp.back < s3.back && wp.back > -5, 'column: machine guns sit up behind the lead squad, ahead of the rear squad');
    if (kind !== 'column') ok(Math.sign(s2.lat) !== Math.sign(s3.lat), `${kind}: the other two squads are on opposite sides`);
    (globalThis.__pf = globalThis.__pf || {})[kind] = { s2, s3 };
    if (kind === 'vee') ok(__pf.vee.s2.back < __pf.column.s2.back - 10 && __pf.vee.s3.back < __pf.column.s3.back - 10, 'vee: the wing squads are well forward of where a column would put them');
  }
}
// 9. order lag: widely spread men take longer to hear orders
{
  const w = mk(14), e = w.elById.sq1; e.spNow = 4; const t = () => { const d = []; for (let i = 0; i < 40; i++) d.push(w.order('sq1', { type: 'hold' })); return d.reduce((a, b) => a + b, 0) / d.length; };
  const tight = t(); e.spNow = 18; const wide = t(); ok(wide > tight * 1.15, `a spread-out squad hears orders later (${tight.toFixed(1)} s vs ${wide.toFixed(1)} s)`);
}
// 10. a mine in a bunched column hurts far more than in a staggered, spaced one
{
  const trial = (sp, stagger) => {
    let hurt = 0, killed = 0, N = 40;
    for (let s = 0; s < N; s++) {
      const w = mk(500 + s); const men = w.usUnits.filter(isActive).slice(0, 9);
      men.forEach((u, i) => { u.x = 200 - i * sp * (stagger ? 0.5 : 1); u.y = 200 + (stagger ? (i % 2 ? 2.2 : -2.2) : 0); u.status = 'ok'; u.hp = 100; u.posture = 'stand'; });
      const hit = mineBlast(w, men[0].x, men[0].y); hurt += hit.length; killed += hit.filter((h) => h.g === 'killed').length;
    }
    return { hurt: hurt / N, killed: killed / N };
  };
  const bunched = trial(1.6, false), staggered = trial(8, true), spaced = trial(7, false);
  console.log('  mine, 9-man column: bunched', bunched, 'staggered', staggered, 'single file spaced', spaced);
  ok(bunched.hurt > staggered.hurt * 1.5 && bunched.hurt > spaced.hurt * 1.5, `a mine hurts ${bunched.hurt.toFixed(1)} men in a bunched column, ${staggered.hurt.toFixed(1)} in a staggered one`);
  ok(bunched.killed >= staggered.killed, 'and kills at least as many');
}
console.log(fails ? `${fails} FAILED` : 'all formation tests passed'); process.exit(fails ? 1 : 0);
