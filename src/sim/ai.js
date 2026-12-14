// Unit-level behaviour (perception, targeting, firing, morale, medics, movement) and
// element-level drivers that turn orders into per-unit intents.
import { isActive } from './units.js';
import { courageTick, advanceFactor, stanceOf, bark } from './courage.js';
import { scan } from './perception.js';
import { fireRound, fireGrenade, damage, exposure } from './combat.js';
import { goTo, paceSpeed, dropCrumb, pointBehind } from './movement.js';
import { ncoInitiative, vcFlank, sniperMove } from './tactics.js';
import { hasFormations, resolve, spacingFor, slotFor, sectorFor, keepOrder, meanSpacing, offsetPoint, platoonOffsets } from './formation.js';

export const leaderOf = (el) => { for (const u of el.units) if (isActive(u)) return u; return null; };
export const tailOf = (el) => { for (let i = el.units.length - 1; i >= 0; i--) if (isActive(el.units[i])) return el.units[i]; return null; };

const stay = (u, post, area, face) => { u.intent = { pace: null, post: post || null, area: area || null, face: face || null }; };
const go = (u, x, y, pace, o = {}) => { u.intent = { gx: x, gy: y, pace, post: o.post || null, area: o.area || null, noFire: !!o.noFire, tol: o.tol, route: o.route || 'direct' }; };

export function inContactFor(w, el) {
  if (el.contactT > w.time - 20) return true;
  const L = leaderOf(el);
  return !!(L && w.threat && w.platContactT > w.time - 20 && Math.hypot(L.x - w.threat.x, L.y - w.threat.y) < 220);
}
function threatFor(w, el, u) {
  if (el.threat && w.time - el.threat.t < 30) return el.threat;
  if (w.threat && w.time - w.threat.t < 40) return w.threat;
  return { x: u.x + Math.cos(u.heading) * 50, y: u.y + Math.sin(u.heading) * 50 };
}

// ------------------------------------------------------------------ friendly elements
function formationSlot(w, el, act, i, L, fmt) {
  const F = w.pack.doctrine.formation;
  if (fmt === 'file') return pointBehind(act[i - 1], F.file);
  const sp = fmt === 'wedge' ? F.wedge : F.line;
  const lat = Math.ceil(i / 2) * sp * (i % 2 ? 1 : -1);
  const back = fmt === 'wedge' ? Math.ceil(i / 2) * sp * 0.8 : 0;
  const h = L.heading;
  const fx = Math.cos(h), fy = Math.sin(h);
  return { x: L.x - fx * back - fy * lat, y: L.y - fy * back + fx * lat };
}

// where man i stands: the new formation model (spacing from ground and threat, technique gap, human drift) or the old fixed one
function slotAt(w, el, act, i, L, fmt, ctx) {
  if (!ctx) return formationSlot(w, el, act, i, L, fmt);
  const half = Math.ceil(act.length / 2), gap = ctx.tech === 'overwatch' && i >= half ? w.pack.doctrine.formations.technique.overwatchGap : 0;
  return slotFor(w, el, act, i, L, ctx.fmt, ctx.sp, ctx.fmt === 'file' ? (i === half ? gap : 0) : gap);
}
function formCtx(w, el, L, o) { if (!hasFormations(w)) return null; const r = resolve(w, el, L, o); return { fmt: r.fmt, tech: r.tech, sp: spacingFor(w, el, r.fmt, L) }; }
function faceOf(u, sec) { return { x: u.x + Math.cos(sec.dir) * 30, y: u.y + Math.sin(sec.dir) * 30 }; }

function groups(el) {
  const g = [[], []];
  let k = 0;
  for (const t of el.teams) {
    const us = t.units.filter(isActive);
    if (t.id === 'L') { g[0].push(...us); continue; }
    g[k % 2].push(...us); k++;
  }
  if (!g[1].length) { const half = Math.ceil(g[0].length / 2); g[1] = g[0].splice(half); }
  return g;
}

export function driveElement(w, el, dt) {
  const act = el.units.filter(isActive);
  el.act = act.length;
  if (!act.length) return;
  let L = act[0];
  const o = el.order;
  const D = w.pack.doctrine;
  // auto-halt on contact for orders given before the contact
  if (o && (o.type === 'move' || o.type === 'follow') && !o.ignoreContact) {
    if (el.contactT > o.t || (w.platContactT > o.t && w.time > w.platContactT + 1.0)) {
      el.order = { type: 'halt', t: w.time, auto: true };
      w.say(`${el.name}: contact, halting.${el.queue && el.queue.length ? ' Queued orders dropped.' : ''}`, 'radio');
      el.queue = [];
      return driveElement(w, el, dt);
    }
  }
  if (el.side === 'us' && ncoInitiative(w, el, act)) return driveElement(w, el, dt);
  const type = o ? o.type : 'halt';
  if (type === 'move' && el.settings && el.settings.point && act.length > 2) {
    // point man: a rifleman walks ahead of the squad leader and the rest string out behind him
    const pm = act.slice(1).find((u) => u.role === 'rifleman') || act[act.length - 1];
    act.splice(act.indexOf(pm), 1); act.unshift(pm);
    el.pointMan = pm;
  } else el.pointMan = null;
  L = act[0];
  if (type === 'move' || type === 'follow') {
    const pace = o.pace || 'normal';
    let gx, gy, tol = 2.5, guideMoving = false;
    if (type === 'move' && o.guide) { // platoon formation: hold a place relative to the lead squad
      const ge = w.elById[o.guide], G = ge && leaderOf(ge);
      if (!G) { el.order = { type: 'halt', t: w.time, arrived: true }; return; }
      guideMoving = !!(ge.order && ['move', 'follow'].includes(ge.order.type)); // the lead squad has arrived: keep going to your own place around it, do not stop where you are
      const p = offsetPoint(G, o.off[0], o.off[1]); gx = p.x; gy = p.y; tol = 2;
    } else if (type === 'move') { gx = o.x; gy = o.y; }
    else {
      const te = w.elById[o.targetEl]; const tt = te && tailOf(te);
      if (!tt) { el.order = { type: 'halt', t: w.time }; return; }
      const p = pointBehind(tt, o.gap || 6); gx = p.x; gy = p.y; tol = 1.0;
    }
    const ctx = formCtx(w, el, L, o);
    if (ctx) { el.spNow = meanSpacing(act); keepOrder(w, el, act, L); }
    if (ctx && ctx.tech === 'bounding' && act.length >= 4 && type === 'move' && !o.guide) return driveBounding(w, el, act, L, o, gx, gy, pace, ctx);
    const arrived = Math.hypot(L.x - gx, L.y - gy) < (o.guide ? 3.5 : tol) && type === 'move' && (!o.guide || !guideMoving);
    if (arrived) { el.order = { type: 'halt', t: w.time, arrived: true, formation: o.formation, formSoft: o.formSoft }; w.say(`${el.name}: in position.`, 'radio'); w.advanceQueue(el); return; }
    const gd = Math.hypot(L.x - gx, L.y - gy), lpace = o.guide && gd > 8 ? 'fast' : pace; // a squad that has fallen out of its place hurries to regain it
    go(L, gx, gy, lpace, { post: pace === 'cautious' ? 'crouch' : null, route: type === 'move' ? (o.route || 'quick') : 'direct', tol: o.guide ? 1.5 : undefined });
    for (let i = 1; i < act.length; i++) {
      const s = slotAt(w, el, act, i, L, o.formation || el.formation, ctx);
      const d = Math.hypot(s.x - act[i].x, s.y - act[i].y), sec = ctx ? sectorFor(w, ctx.fmt, i, act.length, L, false) : null;
      if (sec) act[i].sector = sec;
      if (d > 1.8) go(act[i], s.x, s.y, d > 9 ? 'fast' : d > 5 ? (pace === 'cautious' ? 'normal' : 'fast') : pace, { post: pace === 'cautious' ? 'crouch' : null, tol: 1.2 });
      else stay(act[i], pace === 'cautious' ? 'crouch' : null, null, sec ? faceOf(act[i], sec) : null);
    }
    if (ctx) L.sector = sectorFor(w, ctx.fmt, 0, act.length, L, false);
    return;
  }
  if (type === 'overwatch') {
    const face = { x: o.x, y: o.y };
    el.fireMode = el.fireMode === 'hold' ? 'hold' : 'return';
    for (const u of act) { stay(u, 'prone'); u.intent.face = face; }
    return;
  }
  if (type === 'casevac') return driveCasevac(w, el, act, L, o);
  if (type === 'assault' || type === 'withdraw') return driveBound(w, el, act, L, o, type === 'withdraw');
  if (type === 'suppress') {
    if (w.time - o.t > (o.dur || 30)) { el.order = { type: 'hold', t: w.time, auto: !!o.auto }; w.advanceQueue(el); return; }
    for (const u of act) stay(u, 'prone', { x: o.x, y: o.y });
    return;
  }
  // halt / hold: close up in place
  // men told to hold fire or wait for the signal lie still while nobody has fired or been hit: they do not wander off to better cover just because the enemy came into view (an ambush line waiting for the column)
  const stillQuiet = (el.fireMode === 'hold' || el.fireMode === 'signal') && type === 'hold' && w.time - w.usFiredT > 25 && !act.some((u) => u.supp > 5 || w.time - u.hitT < 10);
  const inContact = !stillQuiet && inContactFor(w, el);
  const post = type === 'hold' || inContact ? 'prone' : 'crouch';
  const hctx = formCtx(w, el, L, o && o.formation ? o : null);
  if (hctx) { el.spNow = meanSpacing(act); keepOrder(w, el, act, L); }
  const hsec = (i) => (hctx ? sectorFor(w, hctx.fmt, i, act.length, L, true) : null);
  const s0 = hsec(0); if (s0) L.sector = s0;
  stay(L, post, null, s0 ? faceOf(L, s0) : null);
  for (let i = 1; i < act.length; i++) {
    const s = slotAt(w, el, act, i, L, el.formation, hctx);
    const d = Math.hypot(s.x - act[i].x, s.y - act[i].y), sc = hsec(i);
    if (sc) act[i].sector = sc;
    if (inContact) { seekCoverIntent(w, el, act[i], 'prone'); continue; }
    if (d > 2.2 && d < 150) go(act[i], s.x, s.y, d > 20 ? 'fast' : 'normal', { post, tol: 1.2 }); // close up on the leader, however far back the man has fallen
    else stay(act[i], post, null, sc ? faceOf(act[i], sc) : null);
  }
  if (inContact) seekCoverIntent(w, el, L, post);
}

// Bounding overwatch (alternate bounds): half the squad watches the front from a halt while the other half moves forward past them, then they swap.
function driveBounding(w, el, act, L, o, gx, gy, pace, ctx) {
  const T = w.pack.doctrine.formations.technique, h = Math.ceil(act.length / 2), g = [act.slice(0, h), act.slice(h)];
  if (Math.min(...act.map((u) => Math.hypot(u.x - gx, u.y - gy))) < 3) { el.order = { type: 'halt', t: w.time, arrived: true }; el.bnd = null; w.say(`${el.name}: in position.`, 'radio'); w.advanceQueue(el); return; }
  const cen = (a) => ({ x: a.reduce((q, u) => q + u.x, 0) / a.length, y: a.reduce((q, u) => q + u.y, 0) / a.length });
  if (!el.bnd || el.bnd.o !== o) el.bnd = { o, m: 1, t0: -99, goal: null, n: 0 };
  const B = el.bnd;
  const next = () => { const over = g[1 - B.m], c = cen(over), dx = gx - c.x, dy = gy - c.y, dd = Math.hypot(dx, dy) || 1, k = Math.min(T.boundLen, dd); B.goal = { x: c.x + dx / dd * k, y: c.y + dy / dd * k }; B.t0 = w.time; B.n++; const m0 = g[B.m][0]; B.tmax = Math.max(T.boundTimeout, Math.hypot(m0.x - B.goal.x, m0.y - B.goal.y) / 0.8 + 8); };
  if (!B.goal) { B.m = 0; next(); }
  const mv = g[B.m], over = g[1 - B.m];
  if (Math.hypot(mv[0].x - B.goal.x, mv[0].y - B.goal.y) < 4 || w.time - B.t0 > B.tmax) { B.m = 1 - B.m; next(); return; }
  const face = { x: gx, y: gy };
  for (const u of over) { stay(u, el.contactT > w.time - 30 ? 'prone' : 'crouch', null, face); u.sector = { dir: Math.atan2(gy - u.y, gx - u.x), kind: 'overwatch' }; }
  const ml = mv[0]; const tense = el.contactT > w.time - 30, bp = tense ? 'crouch' : null;
  go(ml, B.goal.x, B.goal.y, pace, { post: bp, route: o.route || 'quick' });
  for (let i = 1; i < mv.length; i++) { const s = slotFor(w, el, mv, i, ml, ctx.fmt, ctx.sp, 0); go(mv[i], s.x, s.y, Math.hypot(s.x - mv[i].x, s.y - mv[i].y) > 5 ? 'fast' : pace, { post: bp, tol: 1.2 }); mv[i].sector = sectorFor(w, ctx.fmt, i, mv.length, ml, false); }
}

function driveCasevac(w, el, act, L, o) {
  const dest = { x: o.x, y: o.y };
  const cas = w.usUnits.filter((c) => c.status === 'down' && !c.atLZ && Math.hypot(c.x - L.x, c.y - L.y) < 70 && !w.units.some((m) => m.drag && m.drag.c === c));
  for (const c of cas) {
    const free = act.filter((m) => !m.drag && !m.treating && m.supp < w.pinOf(m) && !m.medic).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
    if (free) { free.drag = { c, dest, evac: true }; free.aidTarget = c.id; w.say(`${w.label(free)} is carrying ${w.label(c)} to the LZ.`, 'medic'); }
  }
  const busy = w.units.some((m) => m.drag && m.drag.evac);
  if (!cas.length && !busy) { el.order = { type: 'hold', t: w.time }; w.say(`${el.name}: casualties are at the LZ.`, 'radio'); w.advanceQueue(el); return; }
  for (const u of act) { if (u.drag) continue; stay(u, 'prone'); }
}

function seekCoverIntent(w, el, u, post) {
  const th = threatFor(w, el, u);
  const keep = u.coverOrderT === (el.order ? el.order.t : 0) && u.coverEl === el.id && w.time - u.coverT < 25;
  if (!keep) {
    u.coverEl = el.id; u.coverT = w.time; u.coverOrderT = el.order ? el.order.t : 0; u.cover = null;
    const friends = w.usUnits.filter((f) => f !== u && isActive(f));
    const crowded = (x, y, r) => friends.some((f) => Math.hypot(f.x - x, f.y - y) < r);
    const g = w.map.grid;
    const trailAt = (x, y) => g.terrain[g.idx(Math.max(0, Math.min(g.w - 1, g.cx(x))), Math.max(0, Math.min(g.h - 1, g.cy(y))))] === g.trailId;
    let best = null, bs = 1e9, bestSolid = null;
    w.map.solids.query(u.x, u.y, 10, (s) => {
      if (s.kind === 'tree' && s.r < 0.3) return;
      if (s.claim && s.claim.id !== u.id && w.time - s.claim.t < 20) return;
      const dx = s.x - th.x, dy = s.y - th.y, l = Math.hypot(dx, dy) || 1;
      const px = s.x + dx / l * (s.r + 0.55), py = s.y + dy / l * (s.r + 0.55);
      if (g.blockedAt(px, py) || trailAt(px, py)) return;
      const dd = Math.hypot(px - u.x, py - u.y);
      if (dd > 11) return;
      const sc = dd - s.r * 2 + (crowded(px, py, 2.2) ? 8 : 0) + (Math.hypot(px - th.x, py - th.y) < Math.hypot(u.x - th.x, u.y - th.y) - 12 ? 6 : 0);
      if (sc < bs) { bs = sc; best = { x: px, y: py }; bestSolid = s; }
    });
    if (!best) { // nothing solid nearby: spread sideways off the trail, preferring thicker foliage
      const dx = th.x - u.x, dy = th.y - u.y, l = Math.hypot(dx, dy) || 1, px = -dy / l, py = dx / l;
      for (let k = 0; k < 10; k++) {
        const side = (k + u.id) % 2 ? 1 : -1, dist = w.rng.range(3, 9), back = w.rng.range(-1, 3);
        const x = u.x + px * side * dist - dx / l * back, y = u.y + py * side * dist - dy / l * back;
        if (g.blockedAt(x, y) || crowded(x, y, 2.8)) continue;
        const sc = -g.densityAt(x, y) * 40 + dist * 0.5 + (trailAt(x, y) ? 6 : 0);
        if (sc < bs) { bs = sc; best = { x, y }; }
      }
    }
    if (bestSolid) bestSolid.claim = { id: u.id, t: w.time };
    u.cover = best;
  }
  if (u.cover && Math.hypot(u.cover.x - u.x, u.cover.y - u.y) > 0.7) go(u, u.cover.x, u.cover.y, 'fast', { post: 'crouch', tol: 0.6 });
  else stay(u, post);
}

function driveBound(w, el, act, L, o, retreat) {
  const D = w.pack.doctrine;
  const g = groups(el);
  if (!g[0].length && !g[1].length) return;
  const centroid = (arr) => { let x = 0, y = 0; for (const u of arr) { x += u.x; y += u.y; } return { x: x / (arr.length || 1), y: y / (arr.length || 1) }; };
  const all = centroid(act);
  const dTarget = Math.hypot(o.x - all.x, o.y - all.y);
  if (dTarget < 7 || (w.time - o.t > 120)) {
    el.order = { type: retreat ? 'halt' : 'hold', t: w.time };
    w.say(`${el.name}: ${retreat ? 'broke contact.' : 'objective secured.'}`, 'radio');
    w.advanceQueue(el);
    return;
  }
  if (!el.bound || el.bound.orderT !== o.t) el.bound = { orderT: o.t, mover: 0, pt: null, t0: -99 };
  const b = el.bound;
  const mover = g[b.mover].length ? g[b.mover] : g[1 - b.mover];
  const over = mover === g[b.mover] ? g[1 - b.mover] : g[b.mover];
  const leg = retreat ? 18 : 14;
  if (!b.pt) {
    const c = centroid(mover);
    const dx = o.x - c.x, dy = o.y - c.y, l = Math.hypot(dx, dy) || 1, s = Math.min(leg, l);
    b.pt = { x: c.x + dx / l * s, y: c.y + dy / l * s }; b.t0 = w.time;
  }
  let arrived = 0, mobile = 0;
  mover.forEach((u, i) => {
    const lat = (i - (mover.length - 1) / 2) * 2.5;
    const dx = o.x - u.x, dy = o.y - u.y, l = Math.hypot(dx, dy) || 1;
    const tx = b.pt.x - dy / l * lat, ty = b.pt.y + dx / l * lat;
    if (u.supp > w.pinOf(u)) { stay(u, 'prone'); return; }
    mobile++;
    if (Math.hypot(tx - u.x, ty - u.y) < 2.2) { arrived++; stay(u, 'prone'); }
    else go(u, tx, ty, retreat ? 'fast' : 'assault', { noFire: retreat, tol: 1.5 });
  });
  for (const u of over) stay(u, 'prone');
  if (arrived >= Math.max(1, mobile * 0.7) || w.time - b.t0 > 11 || mobile === 0) { b.mover = 1 - b.mover; b.pt = null; }
}

// ------------------------------------------------------------------ enemy elements
// A marching column: the head walks the trail to the destination, everyone else keeps a set gap behind the man in front.
export function driveColumn(w, dt) {
  const C = w.column;
  const act = C.order.filter(isActive);
  for (const u of act) u.holdFire = true;
  if (w.time < C.delay) { for (const u of act) stay(u, 'stand'); return; }
  if (!C.started) {
    C.started = true;
    const h = act[0];
    if (h) w.say(`Recon: enemy column on the trail, lead man at ${w.bearing(h.x, h.y)}, about ${act.length} men, moving your way.`, 'alert');
  }
  act.forEach((u, i) => {
    if (i === 0) {
      if (Math.hypot(u.x - C.dest.x, u.y - C.dest.y) < 6) { u.status = 'gone'; w.escaped++; return; }
      go(u, C.dest.x, C.dest.y, 'normal', { post: 'stand', tol: 3, route: 'trail' });
      return;
    }
    const p = pointBehind(act[i - 1], u.gap || 5), d = Math.hypot(p.x - u.x, p.y - u.y);
    if (d > 1.5) go(u, p.x, p.y, d > 9 ? 'fast' : 'normal', { post: 'stand', tol: 1.0 });
    else stay(u, 'stand');
  });
}

// An enemy soldier caught on a trail drops off it toward the nearest trunk away from the nearest of our men.
function enemyCover(w, u) {
  // caught in the open: a second of shock, then the men who are still on their feet hit the dirt and lie flat before they crawl for the trees
  const C = w.mission.enemy.ambush.column;
  if (C && C.dive) {
    if (u.diveT === undefined) { u.diveT = w.time + w.rng.range(C.dive[0], C.dive[1]); u.proneUntil = u.diveT + w.rng.range(C.proneFor[0], C.proneFor[1]); }
    if (w.time < u.diveT) { stay(u, 'stand'); return; }
    if (w.time < u.proneUntil) { stay(u, 'prone'); return; }
  }
  if (!u.cover || w.time - u.coverT > 20) {
    let th = null, bd = 1e9;
    for (const f of w.usUnits) if (isActive(f)) { const d = Math.hypot(f.x - u.x, f.y - u.y); if (d < bd) { bd = d; th = f; } }
    u.coverT = w.time; u.cover = th ? coverSpot(w, u, th, 12) : null;
  }
  if (u.cover && Math.hypot(u.cover.x - u.x, u.cover.y - u.y) > 0.7) go(u, u.cover.x, u.cover.y, 'fast', { post: 'crouch', tol: 0.6 });
  else stay(u, u.supp > 25 ? 'prone' : 'crouch');
}

export function driveEnemy(w, el, dt) {
  const act = el.units.filter(isActive);
  if (!act.length) return;
  const A = w.ambush;
  if (w.column && A.mode === 'hidden') return; // driven by driveColumn
  if (A.mode === 'hidden') { for (const u of act) { u.holdFire = true; stay(u, 'prone'); } return; }
  if (A.mode === 'engaged') {
    vcFlank(w, el, act, A);
    for (const u of act) {
      u.holdFire = u.shieldUntil > w.time;
      const adv = w.mission.enemy.ambush.advance; // an attacking force closes on our men until it can see someone, then fights from where it is
      if (adv && !(u.target && u.target.vis && w.time - u.target.k.seenT < 3)) {
        let near = null, nd = 1e9; for (const f of w.usUnits) if (isActive(f)) { const d = Math.hypot(f.x - u.x, f.y - u.y); if (d < nd) { nd = d; near = f; } }
        if (near && nd > adv) { go(u, near.x, near.y, 'normal', { post: 'crouch', tol: 2 }); continue; }
      }
      if (w.column && u.breaks) { enemyBreak(w, el, u); continue; }
      if (w.column) { enemyCover(w, u); continue; }
      const sm = sniperMove(w, u); if (sm) { go(u, sm.x, sm.y, 'fast', { post: 'crouch', tol: 2 }); continue; }
      if (u.flank && Math.hypot(u.flank.x - u.x, u.flank.y - u.y) > 3) { go(u, u.flank.x, u.flank.y, 'fast', { post: 'crouch', tol: 2 }); continue; }
      // pressed units in the open crawl to nearest trunk; otherwise hold
      stay(u, u.supp > 25 ? 'prone' : 'crouch');
    }
    return;
  }
  // withdraw: fall back to exfil point, fighting only when pressed
  for (const u of act) { u.holdFire = u.shieldUntil > w.time; if (u.rearGuard && w.time < u.rearGuard) { stay(u, 'prone'); continue; } enemyBreak(w, el, u); }
}

function enemyBreak(w, el, u) {
  const ex = el.exfil;
  // scatter: leave the trail at right angles, away from our line, and only then head for the exit
  if (w.column && u.disperse && !u.dispersed) {
    if (!u.dispTo) { let th = null, bd = 1e9; for (const f of w.usUnits) if (isActive(f)) { const d = Math.hypot(f.x - u.x, f.y - u.y); if (d < bd) { bd = d; th = f; } } const a = th ? Math.atan2(u.y - th.y, u.x - th.x) : 0, L = w.mission.enemy.ambush.column.disperseDist || 30; u.dispTo = { x: u.x + Math.cos(a) * L, y: u.y + Math.sin(a) * L }; }
    if (Math.hypot(u.dispTo.x - u.x, u.dispTo.y - u.y) > 3 && w.time - u.dispT0 < 45) { go(u, u.dispTo.x, u.dispTo.y, 'fast', { post: 'crouch', tol: 2, route: 'direct' }); return; }
    u.dispersed = true;
    if (u.slipped) { u.status = 'gone'; w.escaped++; return; } // into the jungle and away: nobody follows a man through that
  }
  if (Math.hypot(u.x - ex.x, u.y - ex.y) < 6) { u.status = 'gone'; w.escaped++; return; }
  go(u, ex.x, ex.y, 'fast', { post: 'stand', tol: 3, route: w.column ? 'trail' : 'direct' });
}

// ------------------------------------------------------------------ single unit tick
function pickTarget(w, u, blindOK) {
  let best = null, bs = 1e9;
  for (const [id, k] of u.known) {
    const age = w.time - k.t;
    if (age > 20) { u.known.delete(id); continue; }
    const tu = k.unit;
    if (tu && (tu.status === 'dead' || tu.status === 'gone' || tu.status === 'down')) { u.known.delete(id); continue; }
    const vis = k.vis && w.time - k.seenT < 1.2;
    if (!vis && !blindOK) continue;
    const d = Math.hypot(k.x - u.x, k.y - u.y);
    if (d > u.wdef.range || d < (u.wdef.kind === 'launcher' ? 18 : 1.5)) continue;
    const sc = d + (vis ? 0 : 150) + age * 3;
    if (sc < bs) { bs = sc; best = { k, vis, d, id }; }
  }
  return best;
}

export function updateUnit(w, u, dt) {
  if (u.status === 'dead' || u.status === 'gone') return;
  const D = w.pack.doctrine;
  if (u.status === 'down') {
    if (!u.stabilized) { u.bleed -= dt; if (u.bleed <= 0) { w.kill(u); } }
    return;
  }
  const el = w.elOf(u);
  u.supp = Math.max(0, u.supp - D.suppression.decay * dt);
  const pin = w.pinOf(u);
  const pinned = u.supp > pin;
  const foes = u.side === 'us' ? w.enemyUnits : w.usUnits;

  // scan
  if ((w.tick + u.id * 3) % 8 === 0 && !u.treating) {
    const fresh = scan(w, u, foes);
    for (const f of fresh) w.noticeFoe(u, f);
  }
  // being shot at with nothing seen: remember the direction of fire
  if (u.lastThreat && w.time - u.lastThreat.t < 0.6) {
    const lt = u.lastThreat;
    if (!u.known.has('th' + u.id) || w.time - u.known.get('th' + u.id).t > 2) {
      u.known.set('th' + u.id, { x: lt.x + w.rng.gauss() * 12, y: lt.y + w.rng.gauss() * 12, t: w.time, seenT: -99, vis: false, unc: 14, unit: null });
      if (el) { el.contactT = w.time; el.threat = { x: lt.x, y: lt.y, t: w.time }; if (u.side === 'us') w.noticeFire(u, el); }
    }
  }
  courageTick(w, u, el);
  // locked up: a man who froze does nothing until it passes
  if (u.freezeT > 0) { u.freezeT -= dt; u.posture = 'prone'; u.burstLeft = 0; u.path = null; if (u.freezeT <= 0) u.supp = Math.min(u.supp, 40); return; }
  // broken nerve: run from the threat
  if (u.brokenT > 0) {
    u.brokenT -= dt;
    const th = el && el.threat || u.lastThreat;
    if (th) { const dx = u.x - th.x, dy = u.y - th.y, l = Math.hypot(dx, dy) || 1; goTo(w, u, u.x + dx / l * 20, u.y + dy / l * 20, paceSpeed(w, u, 'fast'), dt, 0.5); }
    u.posture = 'stand'; if (u.brokenT <= 0) u.supp = Math.min(u.supp, 45);
    dropCrumb(u);
    return;
  }
  if (u.supp > D.suppression.panicBase * u.nerve && w.time - u.hitT < 5 && u.side === 'us') {
    u.brokenT = w.rng.range(3, 7); w.say(`${w.label(u)} is falling back, panicked.`, 'info'); return;
  }

  // medic
  if (u.status === 'ok' || u.status === 'wounded') aidTick(w, u, dt, pinned, el);

  // fire control
  if (!u.treating) fireControl(w, u, dt, el, pinned);
  if (u.side === 'us' && u.dry && !u.mag && (w.tick + u.id) % 10 === 0) shareAmmo(w, u);

  // movement and posture
  const it = u.intent;
  const underFire = w.time - u.hitT < 4 || (u.lastThreat && w.time - u.lastThreat.t < 3);
  if (u.treating) { u.speedNow = 0; u.posture = 'crouch'; return; }
  if (it && it.pace && !pinned) {
    const wantPost = it.post || (it.pace === 'cautious' ? 'crouch' : underFire && it.pace !== 'assault' && it.pace !== 'fast' ? 'crouch' : 'stand');
    u.posture = wantPost;
    if ((it.pace === 'assault' || it.pace === 'fast') && underFire && !(u.target && u.target.vis) && w.pack.doctrine.suppression.exposed) { // rushing across open ground with no enemy in sight: caught out for as long as it lasts
      const X = w.pack.doctrine.suppression.exposed; if (!(u.exposedT > w.time + 1)) { u.exposedT = w.time + X.blindSec; u.exposedDur = X.blindSec; }
    }
    goTo(w, u, it.gx, it.gy, paceSpeed(w, u, it.pace) * (it.slow || 1) * (it.pace === 'assault' || it.pace === 'fast' ? advanceFactor(w, u, underFire) : 1), dt, it.tol || 0.6, it.route || 'direct');
    if (it.noFire) u.fireHold = 0.3;
    dropCrumb(u);
  } else {
    u.speedNow = 0;
    if (el && el.threat && w.time - el.threat.t < 15 && !(u.target && u.target.vis)) u.heading = Math.atan2(el.threat.y - u.y, el.threat.x - u.x);
    if (it && it.face && !(u.target && u.target.vis)) u.heading = Math.atan2(it.face.y - u.y, it.face.x - u.x);
    u.posture = pinned ? 'prone' : it && it.post ? it.post : underFire ? 'prone' : 'crouch';
    if (it && it.post === 'prone') u.posture = 'prone';
  }
}

const D0 = (w) => w.pack.doctrine.suppression;
function fireControl(w, u, dt, el, pinned) {
  if (u.dry && !u.mag) return;
  if (u.holdFire) return;
  let fm = u.side === 'us' && el ? el.fireMode || 'free' : 'free';
  if (u.eager && fm !== 'free') { // trigger-happy: cannot hold fire with a visible enemy inside 50 m
    if ((w.tick + u.id) % 6 === 0) { const pt = pickTarget(w, u, false); if (pt && pt.vis && pt.k.unit && Math.hypot(pt.k.unit.x - u.x, pt.k.unit.y - u.y) < 50) u.eagerT = w.time; }
    if (w.time - (u.eagerT ?? -99) < 2) fm = 'free';
  }
  if (fm === 'return' && !(el.contactT > w.time - 20 || w.platContactT > w.time - 15)) { // 'return fire' still means firing once the platoon is in a fight, or when an enemy is right on top of you
    if ((w.tick + u.id) % 6 === 0) { const pt = pickTarget(w, u, false); u.closeEnemyT = pt && pt.vis && pt.k.unit && Math.hypot(pt.k.unit.x - u.x, pt.k.unit.y - u.y) < 25 ? w.time : u.closeEnemyT; }
    if (!(w.time - (u.closeEnemyT ?? -99) < 3)) return;
  }
  // 'signal': hold fire until somebody else opens up (or we are shot at), then everyone joins in. The ambush trigger.
  if (fm === 'signal' && !(w.time - w.usFiredT < 25 || u.supp > 10 || w.time - u.hitT < 5)) { u.burstLeft = 0; return; }
  if (fm === 'hold' && !(el.contactT > w.time - 6 && u.target && u.target.vis && Math.hypot(u.target.k.x - u.x, u.target.k.y - u.y) < 15)) { u.burstLeft = 0; return; }
  if (u.fireHold > 0) { u.fireHold -= dt; return; }
  const wd = u.wdef;
  if (u.reloadT > 0) { u.reloadT -= dt; if (u.reloadT <= 0 && u.mag === 0) { u.mag = wd.mag; } return; }
  if (u.mag <= 0) {
    if (u.mags > 0) { u.mags--; u.reloadT = wd.reload * w.rng.range(0.9, 1.25); }
    else u.dry = true;
    return;
  }
  const area = u.intent && u.intent.area;
  const blindOK = (fm === 'free' || fm === 'signal') && (!!area || (fm === 'signal' && w.time - w.usFiredT < 25) || (el && el.contactT > w.time - 15) || u.side === 'enemy');
  // retarget twice a second
  if (w.time - u.targetT > 0.5 || !u.target) {
    const pt = pickTarget(w, u, blindOK);
    const prev = u.target && u.target.id;
    u.target = pt; u.targetT = w.time;
    if (pt && pt.id !== prev) u.fireT = Math.max(u.fireT, w.rng.range(0.3, 0.9) * u.aim);
  }
  let aimX, aimY, mult = 1, tgt = u.target, ambient = false;
  if (area && !(tgt && tgt.vis)) { aimX = area.x + w.rng.gauss() * 6; aimY = area.y + w.rng.gauss() * 6; mult = 1.5; ambient = true; }
  else if (tgt) {
    const k = tgt.k;
    if (tgt.vis && k.unit) { aimX = k.unit.x; aimY = k.unit.y; }
    else { aimX = k.x + w.rng.gauss() * Math.max(5, k.unc); aimY = k.y + w.rng.gauss() * Math.max(5, k.unc); mult = 1.4; }
  } else return;
  if (!u.target && !ambient) return;
  const dd = Math.hypot(aimX - u.x, aimY - u.y);
  if (dd > wd.range * 1.15 && !ambient) return;
  u.heading = Math.atan2(aimY - u.y, aimX - u.x);
  if (u.burstLeft > 0) {
    u.shotT -= dt;
    if (u.shotT <= 0) {
      if (wd.kind === 'launcher') fireGrenade(w, u, aimX, aimY); else fireRound(w, u, aimX, aimY, mult * (pinned ? 1.5 : 1));
      u.burstLeft--; u.shotT = wd.shotInterval;
      if (u.burstLeft <= 0 || u.mag <= 0) { u.burstLeft = 0; u.fireT = w.rng.range(wd.burstGap[0], wd.burstGap[1]) * (1 + (D0(w).rate ?? 0.6) * Math.min(1.5, u.supp / w.pinOf(u))) * (1 + exposure(w, u)) * (u.stance === 'scared' ? (w.pack.doctrine.courage ? w.pack.doctrine.courage.scaredGap : 1) : 1) * (tgt && tgt.vis ? 1 : 1.6); }
    }
    return;
  }
  u.fireT -= dt;
  if (u.fireT <= 0) {
    if (!(tgt && tgt.vis) && !ambient && !w.rng.chance(0.45)) { u.fireT = 1.2; return; } // ammo discipline on blind fire
    const SD = D0(w), ex = exposure(w, u);
    if (ex > 0 && w.rng.chance(SD.exposed.skip * ex)) { u.fireT = 0.7; return; } // caught out: heads down, no return fire yet
    u.burstLeft = Math.max(1, Math.min(u.mag, Math.round(w.rng.int(wd.burst[0], wd.burst[1]) * (1 - (SD.burstCut ?? 0) * Math.min(1, u.supp / w.pinOf(u)))))); u.shotT = 0;
  }
}

// A safe-ish spot for a casualty: behind a trunk/rock/log from the threat, close by.
export function coverSpot(w, pos, th, maxD) {
  let best = null, bs = 1e9;
  const g = w.map.grid;
  w.map.solids.query(pos.x, pos.y, maxD, (s) => {
    if (s.kind === 'tree' && s.r < 0.3) return;
    const dx = s.x - th.x, dy = s.y - th.y, l = Math.hypot(dx, dy) || 1;
    const px = s.x + dx / l * (s.r + 0.7), py = s.y + dy / l * (s.r + 0.7);
    if (g.blockedAt(px, py)) return;
    const dd = Math.hypot(px - pos.x, py - pos.y);
    if (dd > maxD) return;
    if (dd < bs) { bs = dd; best = { x: px, y: py }; }
  });
  return best;
}
function exposed(w, el, c) {
  if (!inContactFor(w, el)) return false;
  let covered = false;
  w.map.solids.query(c.x, c.y, 1.8, (s) => { if (!(s.kind === 'tree' && s.r < 0.3) && Math.hypot(s.x - c.x, s.y - c.y) < s.r + 1.4) covered = true; });
  return !covered;
}
function dragTick(w, u, dt, pinned, el) {
  const d = u.drag, c = d.c, D = w.pack.doctrine.wounds;
  if (c.status !== 'down' || (!u.medic && !d.evac && pinned && !d.bold) || u.status === 'down' || u.status === 'dead') { u.drag = null; u.aidTarget = null; return; }
  const dc = Math.hypot(c.x - u.x, c.y - u.y);
  if (!d.hold && dc > 1.8) { u.intent = { gx: c.x, gy: c.y, pace: 'fast', post: null, noFire: true, tol: 1.2, route: 'direct' }; return; }
  d.hold = true;
  if (Math.hypot(d.dest.x - u.x, d.dest.y - u.y) < 1.5) { u.drag = null; u.aidTarget = null; c.dragDone = true; if (d.evac) c.atLZ = true; if (!d.evac) w.say(`${w.label(c)} is in cover.`, 'medic'); return; }
  u.intent = { gx: d.dest.x, gy: d.dest.y, pace: 'cautious', slow: 0.65, post: 'crouch', noFire: true, tol: 1.2, route: 'direct' };
  c.x = u.x - Math.cos(u.heading) * 0.9; c.y = u.y - Math.sin(u.heading) * 0.9; c.heading = u.heading + Math.PI;
}

function aidTick(w, u, dt, pinned, el) {
  const D = w.pack.doctrine.wounds;
  if (u.drag) return dragTick(w, u, dt, pinned, el);
  if (u.treating) {
    const c = u.treating;
    if (c.status !== 'down' || Math.hypot(c.x - u.x, c.y - u.y) > 3 || (!u.medic && pinned)) { u.treating = null; u.aidTarget = null; return; }
    u.treatT -= dt;
    if (u.treatT <= 0) {
      if (u.dressings !== undefined) { // supply: a field dressing per treatment; without one it is a torn shirt and the bleeding may not stop
        if (u.dressings > 0) { u.dressings--; u.dressUsed = (u.dressUsed || 0) + 1; }
        else if (!w.rng.chance(w.pack.supply.effects.improvisedTreatChance)) { w.say(`${w.label(u)} has no dressing left. The torn shirt does not hold on ${w.label(c)}.`, 'medic'); u.treatT = D.treatTime * (u.medic ? 1 : 2) * 0.8; return; }
      }
      c.stabilized = true; u.treating = null; u.aidTarget = null;
      w.say(u.medic ? `Doc ${u.name}: ${w.label(c)} is stable. Bleeding stopped.` : `${w.label(u)} got the bleeding stopped on ${w.label(c)}.`, 'medic');
    }
    return;
  }
  const bravo = !u.medic && !u.isLt && u.status === 'ok' && stanceOf(w, u) === 'bold'; // a bold man goes for a wounded friend even under fire
  if (pinned && !bravo) return;
  if (!u.medic && !bravo) { // buddy aid: only when nothing is shooting at us and we are not in the middle of an assault or withdrawal
    if (u.status !== 'ok' || (u.target && u.target.vis) || u.supp > 8) return;
    const ot = el && el.order ? el.order.type : 'halt';
    if (ot === 'assault' || ot === 'withdraw' || ot === 'suppress') return;
  }
  const range = u.medic ? 45 : bravo ? w.pack.doctrine.courage.rescueRange : 10;
  let best = null, bd = range;
  for (const c of w.usUnits) {
    if (c.status !== 'down' || c.stabilized || c === u) continue;
    if (w.units.some((m) => m.treating === c || (m.drag && m.drag.c === c))) continue;
    if (!u.medic && w.units.some((m) => m.medic && m.status === 'ok' && m.aidTarget === c.id)) continue;
    const d = Math.hypot(c.x - u.x, c.y - u.y);
    if (d < bd) { bd = d; best = c; }
  }
  if (!best) return;
  if (bd < 1.8) {
    if (!best.dragDone && exposed(w, el, best)) {
      const th = (el && el.threat) || w.threat || { x: u.x + 30, y: u.y };
      const spot = coverSpot(w, best, th, 14);
      if (spot && Math.hypot(spot.x - best.x, spot.y - best.y) > 2.5) { u.drag = { c: best, dest: spot, hold: true, bold: bravo && (pinned || exposed(w, el, best)) }; if (bravo && (pinned || u.supp > 8)) bark(w, 'rescue', u, best, true); w.say(`${w.label(u)} is dragging ${w.label(best)} into cover.`, 'medic'); return; }
    }
    u.treating = best; u.treatT = D.treatTime * (u.medic ? 1 : 2) * (u.treatMult || 1); u.intent = null;
    w.say(u.medic ? `Doc ${u.name} is working on ${w.label(best)}.` : `${w.label(u)} is bandaging ${w.label(best)}.`, 'medic');
    return;
  }
  if (u.aidTarget !== best.id) { u.aidTarget = best.id; if (u.medic) w.say(`Doc ${u.name} is moving to ${w.label(best)}.`, 'medic'); }
  u.intent = { gx: best.x, gy: best.y, pace: 'fast', post: null, noFire: true, tol: 1.2, route: 'direct' };
}

// Buddies pass ammunition to a man who has run dry: rifle mags from a neighbour, belts from the MG ammo bearers.
function shareAmmo(w, u) {
  const belt = u.role === 'mg_gunner';
  const donor = w.usUnits.find((d) => d !== u && isActive(d) && Math.hypot(d.x - u.x, d.y - u.y) < 9 && (belt ? (d.role === 'mg_asst' || d.role === 'mg_bearer') && d.mags >= 4 : d.weapon === u.weapon && d.mags >= 5));
  if (!donor) return;
  const n = belt ? 3 : 2;
  donor.mags -= belt ? 3 : n; u.mags += n; u.dry = false; u.reloadT = 2.5;
  if (w.time - (w.lastShareMsg || -99) > 6) { w.lastShareMsg = w.time; w.say(`${w.label(donor)} passes ${belt ? 'belts' : 'magazines'} to ${w.label(u)}.`, 'info'); }
}
