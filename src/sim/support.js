// Fire support and air assets. Data lives in the pack (support.json); behaviour lives in KINDS below.
// To add an asset: add an entry to support.json and list its id in a mission's `support`. To add a new
// kind of asset: add a handler to KINDS (commands, start, update, status, optional draw info).
import { explode } from './combat.js';
import { isActive } from './units.js';

const rr = (w, a) => w.rng.range(a[0], a[1]);
const near = (w, x, y, r) => w.usUnits.filter((u) => isActive(u) || u.status === 'down').some((u) => Math.hypot(u.x - x, u.y - y) < r);
const edgePoint = (w, x, y) => { const S = w.map.size; const d = [x, S - x, y, S - y], m = Math.min(...d), i = d.indexOf(m); return [{ x: 0, y }, { x: S, y }, { x, y: 0 }, { x, y: S }][i]; };

const liftUpdate = (w, a, dt, done) => {
  const h = a.heli; if (!h) return;
  const sp = a.def.speed;
  if (a.state === 'inbound' || a.state === 'approach') {
    const dx = a.lz.x - h.x, dy = a.lz.y - h.y, d = Math.hypot(dx, dy) || 1;
    h.x += dx / d * sp * dt; h.y += dy / d * sp * dt; h.head = Math.atan2(dy, dx);
    if (a.state === 'inbound' && d < 160) { a.state = 'approach'; w.say(`${a.def.callsign}: Short final. Mark your LZ.`, 'support'); }
    if (d < 14) {
      const hot = w.isHot(a.lz.x, a.lz.y, 130) && !(w.smokeNear(a.lz.x, a.lz.y, 45) && w.rng.chance(0.3));
      if (hot && a.tries < a.def.retry) { a.tries++; a.state = 'waveoff'; a.until = w.time + 40; w.say(`${a.def.callsign}: LZ is hot. Waving off, will try again.`, 'support'); }
      else if (hot) { a.state = 'leaving'; w.say(`${a.def.callsign}: Too hot. Aborting. Suppress it and call again.`, 'support'); }
      else { a.state = 'loading'; a.until = w.time + a.def.load; w.say(`${a.def.callsign}: Touching down.`, 'support'); }
    }
  } else if (a.state === 'waveoff') {
    h.x += Math.cos(h.head + 0.8) * sp * dt; h.y += Math.sin(h.head + 0.8) * sp * dt;
    if (w.time > a.until) a.state = 'inbound';
  } else if (a.state === 'loading') {
    h.x = a.lz.x; h.y = a.lz.y;
    if (w.time > a.until) { done(w, a); a.state = 'leaving'; }
  } else if (a.state === 'leaving') {
    const e = edgePoint(w, h.x, h.y), dx = e.x - h.x, dy = e.y - h.y, d = Math.hypot(dx, dy) || 1;
    h.x += dx / d * sp * 1.2 * dt; h.y += dy / d * sp * 1.2 * dt; h.head = Math.atan2(dy, dx);
    if (d < 10) { a.heli = null; a.state = 'ready'; a.cool = w.time + 20; }
  }
};

const medevacLoad = (w, a) => {
  const load = w.usUnits.filter((u) => u.status === 'down' && Math.hypot(u.x - a.lz.x, u.y - a.lz.y) < 26).slice(0, a.def.capacity - a.carried);
  for (const u of load) { u.status = 'gone'; u.evac = true; a.carried++; }
  w.say(`${a.def.callsign}: ${load.length ? `Loaded ${load.length}. Lifting.` : 'Nobody to load. Lifting.'}`, 'support');
};
// the resupply ship: the pallet goes to the men around the LZ (and a spare battery brings a dead radio back)
const resupplyDrop = (w, a) => {
  const D = a.def, men = w.usUnits.filter((u) => (isActive(u) || u.status === 'wounded') && Math.hypot(u.x - a.lz.x, u.y - a.lz.y) < D.dropRadius);
  let mags = 0, dress = 0;
  for (const u of men) {
    if (u.magsStart !== undefined && u.mags < u.magsStart) { mags += u.magsStart - u.mags; u.mags = u.magsStart; u.dry = false; }
    if (u.dressStart !== undefined && u.dressings < u.dressStart) { dress += u.dressStart - u.dressings; u.dressings = u.dressStart; }
    if (u.moveMult !== undefined && u.moveMult < 1) u.moveMult = 1;
  }
  const rad = w.radioDead; w.radioDead = false; a.lifts++; w.liftsDone = (w.liftsDone || 0) + 1;
  w.say(`${D.callsign}: Resupply on the ground. ${men.length ? `${men.length} men reached: ${mags} magazines, ${dress} dressings, water and rations.` : 'Nobody was at the LZ to take it. Pallet left on the ground.'}${rad ? ' A fresh battery for the radio: it is working again.' : ''}`, 'support');
  a.carried = 0;
};
export const KINDS = {
  // ------------------------------------------------------------ mortars and artillery
  indirect: {
    commands: (def) => [
      ...Object.entries(def.ammo).map(([k, a]) => ({ id: 'fire_' + k, label: `Fire mission: ${a.label}`, target: 'point' })),
      { id: 'cease', label: 'Cease fire', target: 'none' },
    ],
    init: (w, a) => { a.rounds = a.def.rounds; a.mission = null; a.shells = []; },
    check: (w, a, cmd, pt) => {
      if (cmd.id === 'cease') return { ok: true };
      if (a.rounds <= 0) return { ok: false, msg: `${a.def.callsign}: Out of ammunition.` };
      const d = Math.hypot(pt.x - w.lt.x, pt.y - w.lt.y);
      if (d < a.def.minRange) return { ok: false, msg: `${a.def.callsign}: Too close to the LT, minimum range ${a.def.minRange} m. Check your target.` };
      return { ok: true, danger: cmd.id === 'fire_illum' ? 0 : a.def.dangerClose }; // a flare over friendlies hurts nobody
    },
    start: (w, a, cmd, pt) => {
      if (cmd.id === 'cease') { if (a.mission) { a.mission.left = 0; w.say(`${a.def.callsign}: Cease fire, cease fire. Rounds in the air will still land.`, 'support'); } return; }
      const key = cmd.id.slice(5), ammo = a.def.ammo[key];
      if (a.mission && a.mission.left > 0) { a.mission.pt = pt; a.mission.key = key; w.say(`${a.def.callsign}: Adjusting. Rounds coming to the new target.`, 'support'); return; }
      const n = Math.min(a.rounds, w.rng.int(a.def.salvo[0], a.def.salvo[1]));
      a.mission = { pt, key, left: n, next: w.time + 1.5 };
      w.say(`${a.def.callsign}: Shot, over. ${n} rounds of ${ammo.label}.`, 'support');
    },
    update: (w, a, dt) => {
      const m = a.mission;
      if (m && m.left > 0 && w.time >= m.next) {
        m.left--; a.rounds--; m.next = w.time + a.def.interval;
        const ang = w.rng.range(0, 6.283), r = Math.abs(w.rng.gauss()) * a.def.cep;
        a.shells.push({ t: w.time + a.def.tof, x: m.pt.x + Math.cos(ang) * r, y: m.pt.y + Math.sin(ang) * r, key: m.key });
        if (!m.warned) { m.warned = true; w.queue.push({ t: w.time + a.def.tof - 3, fn: () => w.say(`${a.def.callsign}: Splash, over.`, 'support') }); }
      }
      for (let i = a.shells.length - 1; i >= 0; i--) {
        const s = a.shells[i];
        if (w.time < s.t) continue;
        a.shells.splice(i, 1);
        const am = a.def.ammo[s.key];
        if (am.flare) w.addFlare(s.x, s.y, am.flare.r, am.flare.dur);
        else if (am.smoke) w.addSmoke(s.x, s.y, am.smoke.r, am.smoke.dur, am.smoke.density, 'white');
        else explode(w, s.x, s.y, am.radius, am.dmg, null, { big: true });
      }
      if (m && m.left <= 0 && !a.shells.length && !m.done) { m.done = true; w.say(`${a.def.callsign}: Rounds complete. ${a.rounds} left.`, 'support'); }
    },
    status: (w, a) => `${a.rounds} rounds${a.mission && !a.mission.done ? ', firing' : ''}`,
    targets: (w, a) => (a.mission && !a.mission.done ? [{ x: a.mission.pt.x, y: a.mission.pt.y, r: a.def.cep, label: a.def.callsign }] : []),
  },

  // ------------------------------------------------------------ gunship on station
  gunship: {
    commands: () => [{ id: 'on', label: 'Request gunship on target', target: 'point' }, { id: 'shift', label: 'Shift fire to...', target: 'point' }, { id: 'off', label: 'Release gunship', target: 'none' }],
    init: (w, a) => { a.state = 'ready'; a.pt = null; a.heli = null; },
    check: (w, a, cmd, pt) => {
      if (cmd.id === 'off') return { ok: true };
      if (cmd.id === 'shift') return a.state === 'onstation' ? { ok: true, danger: a.def.dangerClose } : { ok: false, msg: `${a.def.callsign}: I'm not on station yet.` };
      if (a.state !== 'ready') return { ok: false, msg: `${a.def.callsign}: Already working for you. Use shift.` };
      return { ok: true, danger: a.def.dangerClose };
    },
    start: (w, a, cmd, pt) => {
      if (cmd.id === 'off') { if (a.state !== 'ready') { a.state = 'leaving'; w.say(`${a.def.callsign}: Roger, breaking off.`, 'support'); } return; }
      if (cmd.id === 'shift') { a.pt = pt; w.say(`${a.def.callsign}: Shifting.`, 'support'); return; }
      a.state = 'inbound'; a.pt = pt; const e = edgePoint(w, pt.x, pt.y); a.heli = { x: e.x, y: e.y, kind: 'gunship', head: 0 };
      a.eta = w.time + rr(w, [18, 30]); w.say(`${a.def.callsign}: Inbound, ${Math.round(a.eta - w.time)} seconds.`, 'support');
    },
    update: (w, a, dt) => {
      if (!a.heli) return;
      const h = a.heli;
      if (a.state === 'inbound') {
        const dx = a.pt.x - h.x, dy = a.pt.y - h.y, d = Math.hypot(dx, dy) || 1, sp = 40;
        h.x += dx / d * sp * dt; h.y += dy / d * sp * dt; h.head = Math.atan2(dy, dx);
        if (d < 90) { a.state = 'onstation'; a.until = w.time + a.def.onStation; a.nextPass = w.time + 3; a.orbit = Math.atan2(h.y - a.pt.y, h.x - a.pt.x); w.say(`${a.def.callsign}: On station. Say target.`, 'support'); }
      } else if (a.state === 'onstation') {
        a.orbit += dt * 0.25; h.x = a.pt.x + Math.cos(a.orbit) * 85; h.y = a.pt.y + Math.sin(a.orbit) * 85; h.head = a.orbit + 1.57;
        if (w.time >= a.nextPass) { a.nextPass = w.time + rr(w, a.def.passEvery); gunshipPass(w, a); }
        if (w.time > a.until) { a.state = 'leaving'; w.say(`${a.def.callsign}: Bingo fuel. Departing.`, 'support'); }
      } else if (a.state === 'leaving') {
        const e = edgePoint(w, h.x, h.y), dx = e.x - h.x, dy = e.y - h.y, d = Math.hypot(dx, dy) || 1;
        h.x += dx / d * 45 * dt; h.y += dy / d * 45 * dt; h.head = Math.atan2(dy, dx);
        if (d < 8) { a.heli = null; a.state = 'ready'; a.confirmed = false; a.cool = w.time + 25; }
      }
    },
    status: (w, a) => ({ ready: 'standing by', inbound: `inbound ETA ${Math.max(0, Math.round(a.eta - w.time))}s`, onstation: `on station ${Math.max(0, Math.round(a.until - w.time))}s`, leaving: 'departing' }[a.state] || a.state),
    targets: (w, a) => (a.state === 'onstation' || a.state === 'inbound' ? [{ x: a.pt.x, y: a.pt.y, r: a.def.scatter, label: a.def.callsign }] : []),
    aircraft: (w, a) => (a.heli ? [a.heli] : []),
  },

  // ------------------------------------------------------------ fast mover
  airstrike: {
    commands: (def) => Object.entries(def.ordnance).map(([k, o]) => ({ id: k, label: `Air strike: ${o.label}`, target: 'point' })),
    init: (w, a) => { a.state = 'ready'; a.jet = null; },
    check: (w, a) => (a.state !== 'ready' ? { ok: false, msg: `${a.def.callsign}: Already on a run.` } : { ok: true, danger: a.def.dangerClose }),
    start: (w, a, cmd, pt) => {
      const e = edgePoint(w, pt.x, pt.y), ang = Math.atan2(pt.y - e.y, pt.x - e.x);
      a.state = 'run'; a.pt = pt; a.ang = ang; a.ord = a.def.ordnance[cmd.id]; a.key = cmd.id;
      a.jet = { x: e.x, y: e.y, head: ang, kind: 'jet' }; a.dropT = null;
      w.say(`${a.def.callsign}: Rolling in, ${a.ord.label}. Keep your heads down.`, 'support');
    },
    update: (w, a, dt) => {
      if (a.state !== 'run' || !a.jet) return;
      const j = a.jet, sp = 150;
      j.x += Math.cos(a.ang) * sp * dt; j.y += Math.sin(a.ang) * sp * dt;
      const d = Math.hypot(a.pt.x - j.x, a.pt.y - j.y), past = (j.x - a.pt.x) * Math.cos(a.ang) + (j.y - a.pt.y) * Math.sin(a.ang);
      if (!a.dropped && d < 60) {
        a.dropped = true; const o = a.ord, ux = Math.cos(a.ang), uy = Math.sin(a.ang);
        const pts = [];
        for (let i = 0; i < o.n; i++) { const s = (i - (o.n - 1) / 2) * o.spacing; pts.push({ x: a.pt.x + ux * s + w.rng.gauss() * a.def.scatter * 0.5, y: a.pt.y + uy * s + w.rng.gauss() * a.def.scatter * 0.5 }); }
        // the player already accepted danger close if they confirmed; otherwise abort if friendlies have moved inside half the danger radius
        const close = !a.confirmed && pts.some((p) => near(w, p.x, p.y, a.def.dangerClose * 0.5));
        if (close) { w.say(`${a.def.callsign}: Aborting the run, friendlies inside the danger area. Call it again and confirm danger close if you want it anyway.`, 'support'); a.dropped = 'abort'; }
        else {
          pts.forEach((p, i) => w.queue.push({ t: w.time + 0.35 * i, fn: () => { if (o.fire) w.addFire(p.x, p.y, o.fire.r, o.fire.dur); if (o.dmg) explode(w, p.x, p.y, o.radius, o.dmg, null, { big: true }); } }));
          w.say(`${a.def.callsign}: Ordnance away.`, 'support');
        }
      }
      if (past > 140 || j.x < -80 || j.y < -80 || j.x > w.map.size + 80 || j.y > w.map.size + 80) { const aborted = a.dropped === 'abort'; a.jet = null; a.state = 'ready'; a.dropped = false; a.confirmed = false; a.cool = w.time + 30; if (!aborted) w.say(`${a.def.callsign}: Off target, heading home. Send your damage report.`, 'support'); }
    },
    status: (w, a) => (a.state === 'run' ? 'on the run' : 'standing by'),
    targets: (w, a) => (a.state === 'run' ? [{ x: a.pt.x, y: a.pt.y, r: a.def.scatter, label: a.def.callsign }] : []),
    aircraft: (w, a) => (a.jet ? [a.jet] : []),
  },

  // ------------------------------------------------------------ medevac
  medevac: {
    commands: () => [{ id: 'request', label: 'Request medevac (pick the LZ)', say: 'medevac, LZ', target: 'lz' }, { id: 'cancel', label: 'Cancel medevac', target: 'none' }],
    init: (w, a) => { a.state = 'ready'; a.heli = null; a.lz = null; a.carried = 0; },
    check: (w, a, cmd, pt) => {
      if (cmd.id === 'cancel') return { ok: true };
      if (a.state !== 'ready') return { ok: false, msg: `${a.def.callsign}: Already inbound.` };
      const s = lzScore(w, pt.x, pt.y, a.def.lzRadius);
      if (!s.ok) return { ok: false, msg: `${a.def.callsign}: ${s.why}` };
      return { ok: true };
    },
    start: (w, a, cmd, pt) => {
      if (cmd.id === 'cancel') { if (a.state !== 'ready') { a.state = 'leaving'; w.say(`${a.def.callsign}: Roger, aborting.`, 'support'); } return; }
      a.lz = pt; a.state = 'inbound'; a.tries = 0; const e = edgePoint(w, pt.x, pt.y); a.heli = { x: e.x, y: e.y, kind: 'medevac', head: 0 };
      const down = w.usUnits.filter((u) => u.status === 'down').length;
      w.say(`${a.def.callsign}: Inbound to your LZ. ${down ? '' : 'No casualties on the net, but we will check. '}Pop smoke when we are close.`, 'support');
    },
    update: (w, a, dt) => liftUpdate(w, a, dt, medevacLoad),
    status: (w, a) => ({ ready: 'standing by', inbound: 'inbound', approach: 'short final', waveoff: 'waved off, circling', loading: 'on the ground, loading', leaving: 'departing' }[a.state] || a.state),
    targets: (w, a) => (a.lz && a.state !== 'ready' ? [{ x: a.lz.x, y: a.lz.y, r: a.def.lzRadius, label: 'LZ', lz: true }] : []),
    aircraft: (w, a) => (a.heli ? [a.heli] : []),
  },

  // ------------------------------------------------------------ resupply helicopter
  resupply: {
    commands: () => [{ id: 'request', label: 'Request resupply (pick the LZ)', say: 'resupply, LZ', target: 'lz' }, { id: 'cancel', label: 'Cancel resupply', target: 'none' }],
    init: (w, a) => { a.state = 'ready'; a.heli = null; a.lz = null; a.carried = 0; a.lifts = 0; },
    check: (w, a, cmd, pt) => {
      if (cmd.id === 'cancel') return { ok: true };
      if (a.lifts >= a.def.lifts) return { ok: false, msg: `${a.def.callsign}: No more loads today.` };
      return KINDS.medevac.check(w, a, cmd, pt);
    },
    start: (w, a, cmd, pt) => {
      if (cmd.id === 'cancel') { if (a.state !== 'ready') { a.state = 'leaving'; w.say(`${a.def.callsign}: Roger, aborting.`, 'support'); } return; }
      a.lz = pt; a.state = 'inbound'; a.tries = 0; const e = edgePoint(w, pt.x, pt.y); a.heli = { x: e.x, y: e.y, kind: 'resupply', head: 0 };
      w.say(`${a.def.callsign}: Loaded with ammo, water and dressings. Inbound to your LZ. Pop smoke when we are close.`, 'support');
    },
    update: (w, a, dt) => liftUpdate(w, a, dt, resupplyDrop),
    status: (w, a) => (a.lifts >= a.def.lifts && a.state === 'ready' ? 'no loads left' : KINDS.medevac.status(w, a)),
    targets: (w, a) => KINDS.medevac.targets(w, a),
    aircraft: (w, a) => (a.heli ? [a.heli] : []),
  },

  // ------------------------------------------------------------ organic smoke
  marker: {
    commands: () => [{ id: 'smoke', label: 'Throw smoke', target: 'point' }],
    init: () => {},
    check: (w, a, cmd, pt) => {
      const g = w.usUnits.filter((u) => u.role === 'grenadier' && isActive(u) && u.mag + u.mags > 0 && Math.hypot(u.x - pt.x, u.y - pt.y) < a.def.range).sort((p, q) => Math.hypot(p.x - pt.x, p.y - pt.y) - Math.hypot(q.x - pt.x, q.y - pt.y))[0];
      if (!g) return { ok: false, msg: 'No grenadier within range of that point.' };
      a.shooter = g; return { ok: true };
    },
    start: (w, a, cmd, pt) => {
      const s = a.def.smoke; if (a.shooter && a.shooter.mags > 0) a.shooter.mags--;
      w.addSmoke(pt.x, pt.y, s.r, s.dur, s.density, s.color || 'yellow');
      w.say(`${a.shooter ? w.label(a.shooter) : 'Grenadier'}: Smoke out, yellow.`, 'support');
    },
    update: () => {}, status: () => 'M79 grenadiers',
  },
};

// Is this a place a helicopter can land? Needs open ground: little foliage, few trunks.
export function lzScore(w, x, y, rad) {
  const g = w.map.grid; let dens = 0, n = 0, trunks = 0;
  for (let a = 0; a < 6.283; a += 0.7) for (let r = 0; r <= rad; r += rad / 3) { dens += g.densityAt(x + Math.cos(a) * r, y + Math.sin(a) * r); n++; if (g.blockedAt(x + Math.cos(a) * r, y + Math.sin(a) * r)) trunks += 3; }
  w.map.solids.query(x, y, rad, (o) => { if (Math.hypot(o.x - x, o.y - y) < rad && o.kind === 'tree') trunks++; });
  dens /= n;
  if (x < 15 || y < 15 || x > w.map.size - 15 || y > w.map.size - 15) return { ok: false, why: 'LZ is at the edge of the map.' };
  if (dens > 0.035) return { ok: false, why: 'Too much foliage at that LZ. Pick a clearing.' };
  if (trunks > 3) return { ok: false, why: 'Too many trees at that LZ for me to get in.' };
  return { ok: true };
}

function gunshipPass(w, a) {
  const D = a.def;
  // pick the best enemy contact near the marked point, else the marked point itself
  let t = { x: a.pt.x, y: a.pt.y }, best = 60;
  for (const c of w.contacts.values()) { const d = Math.hypot(c.x - a.pt.x, c.y - a.pt.y); if (w.time - c.t < 12 && d < best) { best = d; t = { x: c.x, y: c.y }; } }
  const marked = w.smokeNear(t.x, t.y, 35, 'yellow');
  const sc = D.scatter * (marked ? 0.5 : 1);
  if (!a.confirmed && near(w, t.x, t.y, D.dangerClose)) { w.say(`${D.callsign}: Holding fire. Friendlies too close to the target.`, 'support'); return; }
  w.say(a.confirmed && near(w, t.x, t.y, D.dangerClose) ? `${D.callsign}: Danger close acknowledged. Rolling in hot, keep your heads down.` : `${D.callsign}: Rolling in hot.`, 'support');
  for (let i = 0; i < D.rockets; i++) w.queue.push({ t: w.time + 1.2 + i * 0.25, fn: () => explode(w, t.x + w.rng.gauss() * sc, t.y + w.rng.gauss() * sc, D.rocketRadius, D.rocketDmg, null, { big: false }) });
  for (let i = 0; i < D.gunBursts; i++) w.queue.push({ t: w.time + 1.4 + i * 0.08, fn: () => explode(w, t.x + w.rng.gauss() * sc * 0.8, t.y + w.rng.gauss() * sc * 0.8, 1.6, [25, 70], null, { tiny: true }) });
}

export class SupportNet {
  constructor(w, ids) {
    this.w = w; this.assets = [];
    const defs = w.pack.support.assets;
    for (const id of ids) {
      const def = defs[id]; if (!def) continue;
      const a = { id, def, cool: 0, busyUntil: 0 };
      KINDS[def.kind].init(w, a);
      this.assets.push(a);
    }
  }
  get(id) { return this.assets.find((a) => a.id === id); }
  commands(a) { return KINDS[a.def.kind].commands(a.def); }
  status(a) { return KINDS[a.def.kind].status(this.w, a); }
  targets() { return this.assets.flatMap((a) => (KINDS[a.def.kind].targets ? KINDS[a.def.kind].targets(this.w, a) : [])); }
  aircraft() { return this.assets.flatMap((a) => (KINDS[a.def.kind].aircraft ? KINDS[a.def.kind].aircraft(this.w, a) : [])); }
  radio() { const w = this.w; return w.usUnits.find((u) => u.radio && isActive(u) && Math.hypot(u.x - w.lt.x, u.y - w.lt.y) < w.pack.support.net.radioRange); }

  // returns { ok, msg, warn }
  request(id, cmdId, pt, opts = {}) {
    const w = this.w, a = this.get(id); if (!a || w.result) return { ok: false, msg: 'No such asset.' };
    const K = KINDS[a.def.kind], cmd = this.commands(a).find((c) => c.id === cmdId); if (!cmd) return { ok: false, msg: 'Unknown command.' };
    if (a.def.needRadio !== false && w.radioDead) return { ok: false, msg: 'The radio is dead: there was no spare battery. Nobody can call anything in.' };
    if (a.def.needRadio !== false && !this.radio()) return { ok: false, msg: 'No radio: the RTO is down or not within 30 m of you.' };
    if (a.cool > w.time) return { ok: false, msg: `${a.def.callsign}: Not available yet.` };
    const chk = K.check(w, a, cmd, pt);
    if (!chk.ok) return { ok: false, msg: chk.msg };
    if (chk.danger && pt && near(w, pt.x, pt.y, chk.danger) && !opts.confirm) return { ok: false, warn: 'danger_close', msg: `Friendlies within ${chk.danger} m of that target. Confirm danger close?` };
    if (opts.confirm) a.confirmed = true;
    const isReq = cmd.target !== 'none' && !['shift', 'cease'].includes(cmd.id) && !(a.def.kind === 'indirect' && a.mission && a.mission.left > 0);
    if (isReq && a.def.available < 1 && a.busyUntil <= w.time && !w.rng.chance(a.def.available)) { a.busyUntil = w.time + 30; w.say(`${a.def.callsign}: Negative. Assets are committed elsewhere. Try again in a bit.`, 'support'); return { ok: true, msg: 'refused' }; }
    if (a.busyUntil > w.time && isReq) return { ok: false, msg: `${a.def.callsign}: Still committed. Try again shortly.` };
    const net = w.pack.support.net, ack = rr(w, net.ack);
    const what = cmd.say || cmd.label.replace(/^Fire mission: /, 'Fire mission, ').replace(/^Request /, '');
    w.say(`${net.callsign} to ${a.def.callsign}: ${what}${pt && cmd.target !== 'none' ? ` at ${w.bearing(pt.x, pt.y)}` : ''}, over.`, 'support');
    const delay = ack + (a.def.response && isReq ? rr(w, a.def.response) : cmd.id === 'cease' || cmd.id === 'off' || cmd.id === 'cancel' ? 0 : a.def.response ? rr(w, [2, 4]) : 3);
    w.queue.push({ t: w.time + ack, fn: () => w.say(`${a.def.callsign}: Roger, wait.`, 'support') });
    w.queue.push({ t: w.time + delay, fn: () => K.start(w, a, cmd, pt) });
    if (isReq && (cmd.id.startsWith('fire_') || cmd.id === 'on' || cmd.id === 'shift')) w.supportCallT = w.time + delay; // the enemy hears the guns and the rotors coming
    if (isReq) w.supportCalls = (w.supportCalls || 0) + 1;
    return { ok: true, delay };
  }
  update(dt) {
    for (const a of this.assets) KINDS[a.def.kind].update(this.w, a, dt);
  }
}
