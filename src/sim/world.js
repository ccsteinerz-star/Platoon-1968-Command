// The simulation. No DOM, no rendering: step(dt) advances everything; the UI reads state.
import { adviseSergeant } from './sergeant.js';
import { trackOrders } from './review.js';
import { makeRng } from '../core/rng.js';
import { makeBus } from '../core/bus.js';
import { installSystems } from './systems.js';
import { generateMap } from './mapgen.js';
import { buildFriendly, buildEnemy, addEnemySquad } from './oob.js';
import { isActive } from './units.js';
import { platoonOffsets } from './formation.js';
import { supportBreak, markRearGuard, nudgeToBend } from './tactics.js';
import { driveElement, driveEnemy, driveColumn, updateUnit, leaderOf, tailOf } from './ai.js';
import { kill as killUnit, damage, explode, mineBlast } from './combat.js';
import { separate } from './movement.js';
import { SupportNet } from './support.js';

export const DT = 0.05;

export class World {
  constructor({ pack, seed = 1, missionId = 'patrol_contact', roster = null, task = null, issue = null, squads = null, returnLeg = false }) {
    this.returnLeg = !!returnLeg; this.phase = 'out'; // campaign: every patrol ends with the trip home (walk back or lift out)
    this.squads = squads; // campaign: the squads that went out (null = the whole platoon); the others hold the firebase
    this.roster = roster; this.pack = pack; this.seed = seed; this.rng = makeRng(seed);
    this.issue = issue; this.radioDead = !!(issue && !issue.batteryOk); // no spare battery: the radio is dead
    this.task = task; // the company commander's tasking: same map and enemy, different words (title, brief, goal, labels)
    this.mission = task ? { ...pack.missions[missionId], ...task.override } : pack.missions[missionId]; this.missionId = missionId;
    this.quiet = !!(task && task.quiet); if (this.quiet) this.mission = { ...this.mission, enemy: { ...this.mission.enemy, strength: 0 } }; // a quiet day: nobody is out there
    this.time = 0; this.tick = 0; this.units = [];
    this.events = []; this.tracers = []; this.booms = [];
    this.bus = makeBus(); installSystems(this);
    this.queue = []; this.pendingOrders = [];
    this.smokes = []; this.flares = []; this.fires = []; this.craters = []; this.sfx = []; this.sfxId = 0;
    this.contacts = new Map(); this.threat = null; this.platContactT = -99; this.lastContactMsg = -99; this.lastFireMsg = -99;
    this.escaped = 0; this.hurtBy = {}; this.usFiredT = -99; this.result = null; this.clearT = null; this.startUs = 0;
    this.map = generateMap({ terrain: pack.terrain, mission: this.mission, rng: this.rng });
    buildFriendly(this, this.mission);
    buildEnemy(this, this.mission);
    for (const e of this.elements) { e.queue = []; e.lastPendT = -1; e.settings = { pace: 'normal', route: 'quick', formation: 'auto', technique: 'auto', point: false }; e.fireMode = 'free'; }
    this.usUnits = this.units.filter((u) => u.side === 'us');
    this.enemyUnits = this.units.filter((u) => u.side === 'enemy');
    this.elementsAll = [...this.elements, ...this.enemyEls];
    this._elMap = new Map(this.elementsAll.map((e) => [e.id, e]));
    this.setupPatrol();
    this.support = new SupportNet(this, this.mission.support || []);
    this.startUs = this.usUnits.filter(isActive).length;
    this.say(this.mission.startMessage || '2nd Platoon is moving out along the trail. Stay alert.', 'sys');
    this.bus.emit('start', {});
  }

  elOf(u) { return this._elMap.get(u.elId); }
  label(u) { return `${u.rank ? u.rank + ' ' : ''}${u.name}`; }
  pinOf(u) { const S = this.pack.doctrine.suppression; return S.pinBase + S.pinNerve * (u.nerve - 0.75); }
  say(text, kind = 'info') { this.events.push({ t: this.time, kind, text }); }
  kill(u) { killUnit(this, u, null); }

  event(kind, u, from) {
    if (u.side === 'us') {
      const el = this.elOf(u);
      const txt = { casualty: `Man down in ${el.name}: ${this.label(u)}${u.medic ? ' (medic)' : ''}.`, wounded: `${this.label(u)} is hit but still in the fight.`, killed: `${this.label(u)} is KIA.`, died: `${this.label(u)} has died of wounds.` }[kind];
      this.queue.push({ t: this.time + 1.5, fn: () => this.say(txt, kind === 'wounded' ? 'info' : 'casualty') });
    }
  }

  // ---------------------------------------------------------------- setup
  setupPatrol() {
    const M = this.mission, map = this.map, rng = this.rng;
    const col = ['sq1', 'hq', 'wpn', 'sq2', 'sq3'].map((id) => this.elById[id]).filter(Boolean);
    const units = col.flatMap((e) => e.units);
    const spacing = 4.5;
    const headS = units.length * spacing + 25;
    const kzStart = headS + M.start.distToKillZone, kzLen = M.enemy.ambush.killZoneLen;
    if (kzStart + kzLen + 40 > map.trailLen) throw new Error('trail too short for scenario');
    this.kz = { s0: kzStart, s1: kzStart + kzLen };
    this.kzMark = null; // the suggested kill zone, drawn on the map for the player's own ambush
    if (M.start.type === 'ambush') { this.kzMark = []; for (let q = this.kz.s0; q <= this.kz.s1; q += 5) { const p = map.trailAt(q); this.kzMark.push({ x: p.x, y: p.y }); } }
    const lzStart = !!(M.start && M.start.type === 'lz' && map.lz);
    if (lzStart) {
      // air assault: the platoon is bunched in the clearing, squads in their own corners
      const lz = map.lz, ang0 = { sq1: 0, hq: 1.57, wpn: 3.14, sq2: 4.2, sq3: 5.3 };
      this.fbWorks = [];
      if (this.mission.night) {
        // night attack: the platoon stands to on the perimeter, squads in sectors facing out, dug in as far as the base was built
        const PR = this.pack.fbuild, built = (this.roster && this.roster.fbBuilt) || {}, pr = (id) => { const s = PR && PR.structures.find((x) => x.id === id); return s ? Math.min(1, (built[id] || 0) / s.labor) : 0; };
        const cover = Math.min(0.95, ((this.pack.slice && this.pack.slice.nights.baseCover) ?? 0.15) + 0.5 * pr('fighting') + 0.4 * pr('bunkers')), RING = 30; // every man scrapes himself a hole at a night position, even on a bare hill (slice.json nights.baseCover)
        const sec = { sq1: 0, sq2: 2.1, sq3: 4.2, wpn: 1.05, hq: 0 };
        for (const e of col) e.units.forEach((u, i) => {
          if (e.id === 'hq') { const a = i * 1.3; u.x = lz.x + Math.cos(a) * (3 + i); u.y = lz.y + Math.sin(a) * (3 + i); u.heading = a; }
          else {
            const n = e.units.length, a = sec[e.id] + (i - (n - 1) / 2) * (e.id === 'wpn' ? 0.2 : 0.17), r = RING + (i % 2) * 2;
            u.x = lz.x + Math.cos(a) * r; u.y = lz.y + Math.sin(a) * r; u.heading = a;
            if (rng.chance(cover)) { u.dugIn = true; this.fbWorks.push({ x: u.x, y: u.y, kind: pr('bunkers') > 0.5 && rng.chance(pr('bunkers')) ? 'bunker' : 'pit' }); }
          }
          u.posture = e.id === 'hq' ? 'stand' : 'crouch'; u.crumbs = [];
        });
        for (const e of col) e.order = { type: 'halt', t: 0 };
        this.checkpoint = null;
      } else {
      for (const e of col) e.units.forEach((u, i) => {
        const a = ang0[e.id] + (i % 5 - 2) * 0.22, r = 4 + Math.floor(i / 5) * 3.2 + (e.id === 'hq' ? 0 : 3);
        u.x = lz.x + Math.cos(a) * r; u.y = lz.y + Math.sin(a) * r; u.heading = a; u.posture = 'stand'; u.crumbs = [];
      });
      for (const e of col) e.order = { type: 'halt', t: 0 };
      this.checkpoint = null;
      }
    } else {
      units.forEach((u, i) => {
        const s = headS - i * spacing;
        const p = map.trailAt(s);
        const lat = (i % 2 ? 0.7 : -0.7);
        u.x = p.x - Math.sin(p.heading) * lat; u.y = p.y + Math.cos(p.heading) * lat; u.heading = p.heading;
        u.posture = 'stand';
        u.crumbs = [];
        for (let b = s - 130; b < s - 1; b += 1.5) { const q = map.trailAt(b); u.crumbs.push([q.x, q.y]); }
      });
      // orders: lead squad walks the trail, the rest follow the element in front
      const endP = map.trailAt(map.trailLen - 12);
      this.checkpoint = M.start.type === 'ambush' ? null : { x: endP.x, y: endP.y, r: 14 };
      col.forEach((e, i) => {
        e.formation = 'file';
        if (M.start.type === 'ambush') { e.order = { type: 'halt', t: 0 }; return; } // the platoon is already at the ambush site, halted
        e.order = i === 0 ? { type: 'move', x: endP.x, y: endP.y, pace: 'normal', route: 'trail', formation: 'auto', t: 0, ignoreContact: false } : { type: 'follow', targetEl: col[i - 1].id, gap: 5, pace: 'normal', t: 0, ignoreContact: false };
      });
    }
    // enemy placement: along a kill zone (ambush, sniper), around a bunker complex, or in a ring around the LZ
    const A = M.enemy.ambush, style = M.enemy.placement || 'killzone';
    this.ambush = { mode: 'hidden', t0: 0, dur: rng.range(A.duration[0], A.duration[1]), trig: A.triggerRange };
    this.bunkers = [];
    let C = null;
    if (style === 'bunker') {
      const p = map.trailAt(this.kz.s0 + 20), side = rng.chance(0.5) ? 1 : -1;
      C = { x: p.x - Math.sin(p.heading) * side * A.complexOffset, y: p.y + Math.cos(p.heading) * side * A.complexOffset };
      this.complex = { x: C.x, y: C.y, r: 22 };
      if (this.quiet) { // nobody home: the old fighting positions are still there, drawn on the map, and the platoon has to walk up to them
        this.fbWorks = this.fbWorks || [];
        for (let k = 0; k < 6; k++) { const a = rng.range(0, 6.283), r = rng.range(5, 18); this.fbWorks.push({ x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r, kind: 'bunker', old: true }); }
      }
    } else if (style === 'ring' && map.lz) C = { x: map.lz.x, y: map.lz.y };
    const dugIn = style === 'bunker';
    if (style === 'bunker' && this.quiet) { // nobody home: old positions the platoon finds when it gets close
      this.oldWorks = [];
      for (let k = 0; k < 7; k++) { const a = rng.range(0, 6.283), r = rng.range(3, 20); this.oldWorks.push({ x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r, kind: k % 3 ? 'pit' : 'bunker' }); }
    }
    if (style === 'column') this.setupColumn(A);
    else this.enemyEls.forEach((el, k) => {
      const side = k % 2 ? 1 : -1;
      el.units.forEach((u, i) => {
        for (let tries = 0; tries < 120; tries++) {
          let x, y, hx, hy;
          if (style === 'bunker') { const a = rng.range(0, 6.283), r = rng.range(3, 20); x = C.x + Math.cos(a) * r; y = C.y + Math.sin(a) * r; hx = Math.cos(a); hy = Math.sin(a); }
          else if (style === 'ring') { const a = rng.range(0, 6.283), r = rng.range(A.ring[0], A.ring[1]); x = C.x + Math.cos(a) * r; y = C.y + Math.sin(a) * r; hx = -Math.cos(a); hy = -Math.sin(a); }
          else {
            const s = rng.range(this.kz.s0 + 4, this.kz.s1 - 4), p = map.trailAt(s), off = side * rng.range(A.offset[0], A.offset[1]);
            x = p.x - Math.sin(p.heading) * off + rng.range(-2, 2); y = p.y + Math.cos(p.heading) * off + rng.range(-2, 2); hx = p.x - x; hy = p.y - y;
          }
          if (x < 12 || y < 12 || x > map.size - 12 || y > map.size - 12) continue;
          if (map.grid.blockedAt(x, y)) continue;
          const t = map.terrainTypes[map.grid.terrain[map.grid.idx(map.grid.cx(x), map.grid.cy(y))]];
          if (t.id === 'trail' || t.id === 'stream' || t.id === 'clearing') continue;
          let clash = false; map.solids.query(x, y, 1.5, (o) => { if (Math.hypot(o.x - x, o.y - y) < o.r + 0.5) clash = true; });
          if (clash) continue;
          u.x = x; u.y = y; u.heading = Math.atan2(hy, hx);
          if (dugIn) { u.dugIn = true; this.bunkers.push({ x, y, id: u.id }); }
          break;
        }
      });
      const c = el.units.reduce((a, u) => ({ x: a.x + u.x / el.units.length, y: a.y + u.y / el.units.length }), { x: 0, y: 0 });
      let near = map.trail[0], nd = 1e9;
      for (const q of map.trail) { const d = Math.hypot(q.x - c.x, q.y - c.y); if (d < nd) { nd = d; near = q; } }
      let dx = c.x - near.x, dy = c.y - near.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      let ex = c.x, ey = c.y;
      for (let r = 140; r > 20; r -= 10) { const x = Math.max(15, Math.min(map.size - 15, c.x + dx * r)), y = Math.max(15, Math.min(map.size - 15, c.y + dy * r)); if (!map.grid.blockedAt(x, y)) { ex = x; ey = y; break; } }
      el.exfil = { x: ex, y: ey };
    });
    if (style === 'ring') { // the treeline opens up as the helicopters leave
      this.ambush.mode = 'engaged'; this.ambush.t0 = 0; this.ambush.why = 'hot LZ';
      for (const e of this.enemyUnits) { e.holdFire = false; e.fireT = rng.range(6, 12); e.posture = 'prone'; }
      for (const u of this.usUnits) u.posture = 'prone'; // the first burst: everybody hits the dirt
      // they watched the helicopters come in: the gunner, the leader and a few others know roughly where the platoon is standing in the open, so the fire starts at once (blind and wild until they see men clearly)
      for (const e of this.enemyUnits) if (e.role === 'nva_mg' || e.role === 'nva_ldr' || rng.chance(0.3)) for (const f of this.usUnits) if (Math.hypot(f.x - e.x, f.y - e.y) < e.wdef.range) e.known.set(f.id, { x: f.x + rng.gauss() * 7, y: f.y + rng.gauss() * 7, t: 0, seenT: -99, vis: false, unc: 9, unit: f });
    }
    // a mark from the S-2 or S-3 (a favor asked at the rear): roughly where the enemy is, off by up to `unc` metres; it goes when the platoon makes contact
    this.intelMarks = [];
    const IM = this.roster && this.roster.intelMark;
    if (IM && this.enemyUnits.length) {
      let cx = 0, cy = 0; for (const e of this.enemyUnits) { cx += e.x; cy += e.y; } cx /= this.enemyUnits.length; cy /= this.enemyUnits.length;
      const a = rng.range(0, 6.283), off = rng.range(0.1, 0.7) * IM.unc;
      this.intelMarks.push({ x: cx + Math.cos(a) * off, y: cy + Math.sin(a) * off, r: IM.unc, label: IM.label });
    }
    // mines and booby traps along the trail
    this.mines = []; this.autoMine = true; // the interactive game turns this off and asks the player
    const H = M.hazards;
    if (H && H.mines) {
      for (let k = 0, n = H.mines; k < n; k++) {
        const s0 = rng.range(headS + 40, map.trailLen - 25), s = nudgeToBend(this, map, s0), p = map.trailAt(s), off = rng.range(-1.2, 1.2);
        if (s0 > this.kz.s0 - 8 && s0 < this.kz.s1 + 8) continue;
        this.mines.push({ x: p.x - Math.sin(p.heading) * off, y: p.y + Math.cos(p.heading) * off, state: 'armed' });
      }
    }
    // a cache off the trail: the platoon is given only a rough search area and must find it (new rng draws only for missions that have one)
    const CA = M.end.cache; this.cache = null;
    if (CA) {
      const endP = map.trailAt(map.trailLen - 12); let spot = null;
      for (let tries = 0; tries < 40 && !spot; tries++) {
        const side = rng.chance(0.5) ? 1 : -1, off = rng.range(CA.offset[0], CA.offset[1]);
        const x = endP.x - Math.sin(endP.heading) * side * off, y = endP.y + Math.cos(endP.heading) * side * off;
        if (x > 12 && y > 12 && x < map.size - 12 && y < map.size - 12 && !map.grid.blockedAt(x, y)) spot = { x, y };
      }
      if (!spot) spot = { x: endP.x, y: endP.y };
      this.cache = { x: spot.x, y: spot.y, found: false };
      this.checkpoint = { x: spot.x + rng.range(-1, 1) * CA.fuzz, y: spot.y + rng.range(-1, 1) * CA.fuzz, r: CA.searchR, approx: true };
    }
  }

  // The enemy marches down the trail in file toward the platoon: a point man well ahead of the main body, then
  // squad after squad with a gap between them. Nobody is hiding; they react only when they spot us or are hit.
  setupColumn(A) {
    const map = this.map, rng = this.rng, C = A.column;
    const seq = [];
    this.enemyEls.forEach((el, k) => {
      const us = el.units, ordered = k === 0 ? [us[us.length - 1], ...us.slice(0, -1)] : us.slice(); // lead squad: a rifleman walks point
      ordered.forEach((u, i) => { u.gap = seq.length === 0 ? 0 : seq.length === 1 ? C.pointGap : i === 0 ? C.squadGap : C.spacing; seq.push(u); });
    });
    let total = 0; for (const u of seq) total += u.gap;
    let s = map.trailLen - 14 - total;
    seq.forEach((u, i) => {
      s += u.gap;
      const p = map.trailAt(s), lat = i % 2 ? 0.8 : -0.8;
      u.x = p.x - Math.sin(p.heading) * lat; u.y = p.y + Math.cos(p.heading) * lat; u.heading = p.heading + Math.PI;
      u.posture = 'stand'; u.holdFire = true; u.crumbs = [];
      u.detect *= C.marchDetect; // men on the march are watching their feet and the man ahead, not the treeline
      for (let b = s + 130; b > s + 1; b -= 1.5) { const q = map.trailAt(b); u.crumbs.push([q.x, q.y]); }
    });
    const dest = map.trailAt(4), far = map.trailAt(map.trailLen - 6);
    this.column = { marchDetect: C.marchDetect, order: seq, delay: rng.range(C.delay[0], C.delay[1]), dest: { x: dest.x, y: dest.y }, started: false };
    for (const el of this.enemyEls) el.exfil = { x: far.x, y: far.y };
  }

  // ---------------------------------------------------------------- orders
  // the player's orders, kept so the result screen can say what each one did (UI calls this; bots and tests need not)
  logOrder(label, ids) {
    const snap = (el) => { let hit = 0, kills = 0; for (const u of el.units) { if (u.wounds.length || u.status === 'dead') hit++; kills += u.kills; } return { hit, kills }; };
    const els = ids.map((id) => this.elById[id]).filter(Boolean);
    this.orderLog = this.orderLog || []; this.orderLog.push({ t: this.time, label, ids, base: els.map(snap), snap, done: null });
  }
  order(elId, spec, queued = false) {
    const el = this.elById[elId];
    if (!el || this.result) return false;
    const L = leaderOf(el);
    if (!L) return false;
    const C = this.pack.doctrine.comms;
    let delay;
    if (el.id === 'hq') delay = 0.6;
    else {
      const d = Math.hypot(this.lt.x - L.x, this.lt.y - L.y);
      const rto = this.usUnits.find((u) => u.radio && isActive(u));
      delay = d <= C.voiceRange ? C.voiceDelay : rto && !this.radioDead && Math.hypot(rto.x - this.lt.x, rto.y - this.lt.y) < 25 ? C.radioDelay : C.noRtoDelay;
    }
    delay *= this.rng.range(0.85, 1.25);
    const TW = this.pack.doctrine.formations && this.pack.doctrine.formations.tooWide;
    if (TW && el.spNow > TW.above) delay *= 1 + TW.orderLagPerMetre * (el.spNow - TW.above); // widely spread men are harder to control
    const when = Math.max(this.time + delay, el.lastPendT + 0.05); // orders to one squad arrive in the order given
    el.lastPendT = when;
    if (spec.pace || spec.route || spec.formation || spec.technique || spec.point !== undefined) el.settings = { pace: spec.pace || el.settings.pace, route: spec.route || el.settings.route, formation: spec.formation || el.settings.formation, technique: spec.technique || el.settings.technique, point: spec.point !== undefined ? spec.point : el.settings.point };
    this.pendingOrders.push({ t: when, el, spec: { ...spec }, queued });
    el.pending = (el.pending || 0) + 1;
    return delay;
  }

  // Move the whole platoon in a formation (doctrine.json formations.platoon): the lead squad walks to the point, every other element holds its place
  // relative to the lead squad's leader. HQ (LT, sergeant, radio, medic) sits behind the lead squad, the machine guns where they can support it.
  // Each element's order still goes through command delay.
  orderPlatoon(spec) {
    if (this.result) return false;
    const off = platoonOffsets(this, spec.kind || 'column'); if (!off) return false;
    const live = this.elements.filter((e) => e.units.some(isActive));
    const squads = live.filter((e) => e.kind === 'squad'), lead = squads.find((e) => e.id === spec.lead) || squads[0];
    if (!lead) return false;
    this.platoonForm = spec.kind || 'column'; this.platoonFormT = this.time;
    const PF = this.pack.doctrine.formations.platoon[spec.kind || 'column'], base = { type: 'move', pace: spec.pace || 'normal', route: spec.route || 'quick', formation: spec.formation && spec.formation !== 'auto' ? spec.formation : (PF.squadForm || 'auto'), formSoft: !(spec.formation && spec.formation !== 'auto'), technique: spec.technique, point: !!spec.point };
    let maxDelay = 0;
    for (const e of live) {
      let o; const rest = squads.filter((q) => q !== lead);
      if (e === lead) o = { ...base, x: spec.x, y: spec.y };
      else { const key = e.kind === 'hq' ? 'hq' : e.kind === 'weapons' ? 'wpn' : rest.indexOf(e) === 0 ? 'sq2' : 'sq3'; o = { ...base, guide: lead.id, off: off[key] || [30, 0], x: spec.x, y: spec.y }; }
      const d = this.order(e.id, o); if (d !== false) maxDelay = Math.max(maxDelay, d);
    }
    return maxDelay;
  }

  applyOrder(el, spec, queued = false) {
    el.pending = Math.max(0, (el.pending || 0) - 1);
    if (!leaderOf(el)) return;
    const names = { move: 'Moving out', follow: 'Following', halt: 'Halting', hold: 'Holding position', assault: 'Assaulting', suppress: 'Opening fire on the area', withdraw: 'Breaking contact', casevac: 'Carrying the casualties to the LZ', overwatch: 'Taking up overwatch', flankL: 'Flanking left', flankR: 'Flanking right' };
    if (spec.type === 'firemode') { el.fireMode = spec.mode; this.say(`${el.name}: ${{ free: 'Weapons free', return: 'Return fire only', hold: 'Hold your fire', signal: 'Hold fire until the shooting starts' }[spec.mode]}.`, 'radio'); return; }
    const busy = el.order && ['move', 'assault', 'withdraw', 'suppress', 'casevac'].includes(el.order.type);
    if (queued && busy) { el.queue.push(spec); this.say(`${el.name}: Roger, next: ${(names[spec.type] || spec.type).toLowerCase()}. (${el.queue.length} queued)`, 'radio'); return; }
    let keepQueue = false;
    if (spec.type === 'flankL' || spec.type === 'flankR') {
      // a wide arc to one side, then assault the target from the flank
      const L = leaderOf(el), vx = spec.x - L.x, vy = spec.y - L.y, d = Math.hypot(vx, vy) || 1, s = spec.type === 'flankL' ? 1 : -1;
      const off = Math.min(60, d * 0.6), S = this.map.size;
      const wp = { x: Math.max(10, Math.min(S - 10, L.x + vx * 0.5 + s * vy / d * off)), y: Math.max(10, Math.min(S - 10, L.y + vy * 0.5 - s * vx / d * off)) };
      const base = { pace: spec.pace === 'cautious' ? 'normal' : spec.pace, formation: spec.formation, route: 'quick', ignoreContact: true };
      if (!queued) el.queue = [];
      const move = { type: 'move', x: wp.x, y: wp.y, ...base }, ass = { type: 'assault', x: spec.x, y: spec.y, ...base };
      if (queued && busy) { el.queue.push(move, ass); this.say(`${el.name}: Roger, flanking ${spec.type === 'flankL' ? 'left' : 'right'} next.`, 'radio'); return; }
      el.queue.push(ass); spec = { ...move, flankName: s > 0 ? 'flankL' : 'flankR' }; keepQueue = true;
    }
    if (!queued && !keepQueue) el.queue = [];
    if (spec.ignoreContact === undefined) spec = { ...spec, ignoreContact: this.time - this.platContactT < 30 || this.time - el.contactT < 30 };
    if (spec.formation) el.formation = spec.formation;
    el.order = { ...spec, t: this.time };
    el.bound = null;
    this.say(`${el.name}: ${keepQueue ? (names[spec.flankName] || 'Flanking') : (names[spec.type] || spec.type)}.`, 'radio');
  }

  addSmoke(x, y, r, dur, density, color) { this.smokes.push({ x, y, r, t0: this.time, t1: this.time + dur, density, color }); this.sound('pop', x, y); }
  sound(k, x, y, extra) { this.sfx.push({ id: ++this.sfxId, k, x, y, t: this.time, ...extra }); }
  addFire(x, y, r, dur) { this.fires.push({ x, y, r, t0: this.time, t1: this.time + dur }); }
  addFlare(x, y, r, dur) { this.flares.push({ x, y, r, t0: this.time, t1: this.time + dur }); this.sound('pop', x, y); }
  // lit by a flare right now? (night fighting: lit ground is seen as in daylight)
  litAt(x, y) { for (const f of this.flares) if (this.time < f.t1 && this.time - f.t0 > 1.5 && Math.hypot(f.x - x, f.y - y) < f.r) return true; return false; }
  get night() { return !!(this.mission && this.mission.night); }
  smokeAt(x, y) { let d = 0; for (const s of this.smokes) if (Math.hypot(s.x - x, s.y - y) < s.r && this.time < s.t1) d += s.density * Math.min(1, (this.time - s.t0) / 5); return d; }
  smokeNear(x, y, r, color) { return this.smokes.some((s) => this.time < s.t1 && (!color || s.color === color) && Math.hypot(s.x - x, s.y - y) < r); }
  // are enemies in a position to shoot at a landing zone, or are our men under fire there?
  isHot(x, y, r) {
    if (this.enemyUnits.some((e) => isActive(e) && this.time - e.firedT < 6 && Math.hypot(e.x - x, e.y - y) < r)) return true;
    return this.usUnits.some((u) => isActive(u) && u.supp > 25 && Math.hypot(u.x - x, u.y - y) < 50);
  }
  updateHazards(dt) {
    this.smokes = this.smokes.filter((s) => this.time < s.t1 + 8);
    this.fires = this.fires.filter((f) => this.time < f.t1);
    if (this.fires.length) for (const u of this.units) {
      if (!isActive(u) && u.status !== 'down') continue;
      for (const f of this.fires) if (Math.hypot(u.x - f.x, u.y - f.y) < f.r) { damage(this, u, 22 * dt * 3, null, 'fire'); u.supp = Math.min(100, u.supp + 8 * dt * 3); break; }
    }
    if (this.mines.length) this.updateMines();
    if (this.sfx.length > 300) this.sfx.splice(0, this.sfx.length - 300);
  }

  // Every tick, with a swept test: a man who steps over a mine between two ticks still sets it off (running used to skip the trigger).
  // A man can spot a mine (point man: likely, experienced men: sometimes). He halts the squad and reports "something here"; the game asks
  // the player what to do (mineDecide). Headless runs decide by themselves (doctrine.mineHandling.auto).
  updateMines() {
    const H = this.mission.hazards, R = this.pack.doctrine.wounds.blast.triggerRadius, MH = this.pack.doctrine.mineHandling;
    for (const u of this.usUnits) {
      const px = u.mpx === undefined ? u.x : u.mpx, py = u.mpy === undefined ? u.y : u.mpy; u.mpx = u.x; u.mpy = u.y;
      if (!isActive(u)) continue;
      const sx = u.x - px, sy = u.y - py, len2 = sx * sx + sy * sy;
      for (const m of this.mines) {
        if (m.state === 'blown' || m.state === 'cleared') continue;
        const t = len2 > 1e-6 ? Math.max(0, Math.min(1, ((m.x - px) * sx + (m.y - py) * sy) / len2)) : 1, d = Math.hypot(px + sx * t - m.x, py + sy * t - m.y);
        if (m.state === 'marked') { // men keep their distance from a marked mine
          const dd = Math.hypot(u.x - m.x, u.y - m.y);
          if (dd < MH.avoidR && dd > 1e-6) { u.x = m.x + (u.x - m.x) / dd * MH.avoidR; u.y = m.y + (u.y - m.y) / dd * MH.avoidR; }
          continue;
        }
        if (m.state !== 'armed') continue; // spotted or being worked on: nobody walks onto it, the squad is held
        const pm = this.elOf(u) && this.elOf(u).pointMan === u;
        if (d < R && u.isLt && MH.ltAvoid && this.rng.chance(MH.ltAvoid)) { this.spotMine(m, u); break; } // the Lieutenant walks in the footsteps of the men ahead of him
        if (d < R) { m.state = 'blown'; this.say(`MINE! ${this.label(u)} has stepped on a mine.`, 'alert'); mineBlast(this, m.x, m.y); break; }
        const chance = pm ? Math.min(0.95, H.findPoint * (MH.expMult[u.exp] || 1) / MH.expMult.seasoned) : H.findOthers * (MH.expMult[u.exp] || 1); // the point man's eye is what he has learned: a veteran finds twice what a seasoned man does, a green man less than half
        if (this.tick % 10 === 0 && d < (pm ? 8 : 3) && this.rng.chance(chance)) { this.spotMine(m, u); break; }
      }
    }
    for (const m of this.mines) {
      if (m.state === 'working' && this.time >= m.doneAt) {
        const MHh = MH;
        if (m.how === 'probe') {
          if (this.rng.chance(MHh.probeRisk)) { m.state = 'blown'; this.say(`MINE! ${this.label(m.by)} sets it off while probing.`, 'alert'); mineBlast(this, m.x, m.y); }
          else { m.state = 'cleared'; this.say('The mine is lifted and made safe.', 'info'); }
        } else if (m.how === 'blow') { m.state = 'blown'; this.booms.push({ x: m.x, y: m.y, t: this.time, r: 3, big: false }); this.sound('boom', m.x, m.y, { big: false }); this.say('The charge goes off. The mine is gone.', 'info'); }
        this.releaseMine(m);
      }
    }
    if (this.engineersAt !== undefined && this.time >= this.engineersAt) { // the engineers have come and swept: every mine the platoon has found is lifted
      this.engineersAt = undefined; let n = 0; for (const m of this.mines) if (m.state === 'marked' || m.state === 'spotted') { m.state = 'cleared'; n++; if (m.el) this.releaseMine(m); }
      this.say(`The engineers arrive, sweep the trail and lift ${n} mine${n === 1 ? '' : 's'}.`, 'info');
    }
  }
  spotMine(m, u) {
    const el = this.elOf(u), MH = this.pack.doctrine.mineHandling;
    m.state = 'spotted'; m.by = u; m.el = el;
    if (el) { m.resume = el.order; el.order = { type: 'halt', t: this.time }; el.contactT = Math.max(el.contactT, -99); }
    this.say(MH.reportText.replace('{who}', this.label(u)), 'alert');
    if (this.autoMine) this.mineDecide(m, MH.auto); else (this.mineQueue = this.mineQueue || []).push(m);
  }
  releaseMine(m) { if (m.el && m.resume && !m.el.queue.length && m.el.order && m.el.order.type === 'halt') m.el.order = m.resume; m.resume = null; }
  // choice: around | probe | blow | engineers. Returns false if the choice is not possible (the radio is dead).
  mineDecide(m, choice) {
    const MH = this.pack.doctrine.mineHandling;
    if (m.state !== 'spotted') return false;
    if (choice === 'engineers' && this.radioDead) return false;
    this.mineQueue = (this.mineQueue || []).filter((x) => x !== m);
    if (choice === 'around') { m.state = 'marked'; this.say('The mine is marked. The squad goes around it.', 'info'); this.releaseMine(m); }
    else if (choice === 'probe') { m.state = 'working'; m.how = 'probe'; m.doneAt = this.time + this.rng.range(MH.probeTime[0], MH.probeTime[1]); this.say(`${this.label(m.by)} gets down and probes for it.`, 'info'); }
    else if (choice === 'blow') { m.state = 'working'; m.how = 'blow'; m.doneAt = this.time + MH.blowTime; this.say('Charge going on. Everyone back.', 'info'); }
    else if (choice === 'engineers') { m.state = 'marked'; this.engineersAt = this.time + this.rng.range(MH.engineerDelay[0], MH.engineerDelay[1]); this.say('Battalion is sending an engineer team. The squad marks the mine and goes around it.', 'info'); this.releaseMine(m); }
    return true;
  }

  advanceQueue(el) {
    if (!el.queue.length || !leaderOf(el)) return;
    this.applyOrder(el, el.queue.shift(), true);
  }

  // ---------------------------------------------------------------- reports
  bearing(x, y) {
    const dx = x - this.lt.x, dy = y - this.lt.y;
    const b = (Math.round(Math.atan2(dx, -dy) * 180 / Math.PI) + 360) % 360;
    return `${String(b).padStart(3, '0')}°, ${Math.round(Math.hypot(dx, dy))} m`;
  }
  noticeFoe(u, foe) {
    const el = this.elOf(u);
    if (!el) return;
    el.contactT = this.time; el.threat = { x: foe.x, y: foe.y, t: this.time };
    if (u.side === 'us' && this.firstContactT === undefined) { this.firstContactT = this.time; this.firstContactEl = el.name; this.bus.emit('contact', {}); }
    if (u.side !== 'us') return;
    this.queue.push({ t: this.time + 1.0, fn: () => { for (const m of el.units) if (isActive(m) && m !== u) { const k = m.known.get(foe.id); if (!k || this.time - k.t > 3) m.known.set(foe.id, { x: foe.x, y: foe.y, t: this.time, seenT: k ? k.seenT : -99, vis: false, unc: 4, unit: foe }); } } });
    this.queue.push({ t: this.time + this.pack.doctrine.comms.reportDelay, fn: () => {
      this.platContactT = Math.max(this.platContactT, this.time); this.threat = { x: foe.x, y: foe.y, t: this.time };
      if (this.time - this.lastContactMsg > 8) { this.lastContactMsg = this.time; this.say(`${el.name}: CONTACT! Enemy at ${this.bearing(foe.x, foe.y)}.`, 'alert'); }
    } });
  }
  noticeFire(u, el) {
    if (this.time - this.lastFireMsg < 8) return;
    this.lastFireMsg = this.time;
    if (this.firstContactT === undefined) { this.firstContactT = this.time; this.firstContactEl = el.name; this.bus.emit('contact', {}); }
    const th = u.lastThreat;
    this.queue.push({ t: this.time + this.pack.doctrine.comms.reportDelay, fn: () => {
      this.platContactT = Math.max(this.platContactT, this.time); this.threat = { x: th.x, y: th.y, t: this.time };
      this.say(`${el.name}: Taking fire! Source roughly ${this.bearing(th.x, th.y)}.`, 'alert');
    } });
  }

  // ---------------------------------------------------------------- step
  step(dt = DT) {
    if (this.result) return;
    this.time += dt; this.tick++;
    for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i].t <= this.time) { const q = this.queue.splice(i, 1)[0]; q.fn(); }
    for (let i = this.pendingOrders.length - 1; i >= 0; i--) if (this.pendingOrders[i].t <= this.time) { const p = this.pendingOrders.splice(i, 1)[0]; this.applyOrder(p.el, p.spec, p.queued); }
    this.updateAmbush();
    this.support.update(dt); this.updateHazards(dt);
    for (const el of this.elements) driveElement(this, el, dt);
    if (this.column && this.ambush.mode === 'hidden') driveColumn(this, dt);
    for (const el of this.enemyEls) driveEnemy(this, el, dt);
    for (const u of this.units) updateUnit(this, u, dt);
    separate(this, this.usUnits.filter(isActive)); separate(this, this.enemyUnits.filter(isActive));
    if (this.tick % 20 === 0) { this.refreshContacts(); this.checkEnd(); if (this.orderLog) trackOrders(this); if (!this.sgtDone && this.platContactT >= 0 && this.time - this.platContactT >= (this.pack.doctrine.sergeant ? this.pack.doctrine.sergeant.delay : 6)) { this.sgtDone = true; adviseSergeant(this); } }
    while (this.tracers.length && this.time - this.tracers[0].t > 0.6) this.tracers.shift();
    while (this.booms.length && this.time - this.booms[0].t > 1.2) this.booms.shift();
  }

  updateAmbush() {
    const A = this.ambush, cfg = this.mission.enemy.ambush;
    const en = this.enemyUnits;
    if (A.mode === 'hidden') {
      let trig = null;
      if (this.column) {
        // a marching column reacts to what it actually sees or suffers, not to proximity
        for (const e of en) {
          if (e.status === 'gone') continue;
          if (e.status !== 'ok' || e.supp > 8 || e.hitT > -50) { trig = 'ambushed'; break; }
          for (const k of e.known.values()) if (k.unit && k.unit.side === 'us' && k.vis && this.time - k.seenT < 2) { trig = 'spotted'; break; }
          if (trig) break;
        }
      } else for (const e of en) {
        if (!isActive(e)) continue;
        if (e.supp > 8 || e.hitT > -50) { trig = 'fired on'; break; }
        for (const f of this.usUnits) {
          if (!isActive(f)) continue;
          const d = Math.hypot(f.x - e.x, f.y - e.y);
          if (d < A.trig) { trig = 'sprung'; break; }
          const k = f.known.get(e.id);
          if (k && k.vis && this.time - k.seenT < 2 && d < 45) { trig = 'compromised'; break; }
        }
        if (trig) break;
      }
      if (trig) {
        A.mode = 'engaged'; A.t0 = this.time; A.why = trig;
        if (this.column) for (const e of en) {
          e.detect /= this.column.marchDetect; // alert now
          // the tail of a long column is nowhere near the fight: those men break contact and go back the way they came
          let near = 1e9; for (const f of this.usUnits) if (isActive(f)) near = Math.min(near, Math.hypot(f.x - e.x, f.y - e.y));
          e.breaks = near > this.mission.enemy.ambush.column.breakDist;
          const C = this.mission.enemy.ambush.column;
          if (C.disperse && trig === 'ambushed' && !e.breaks) { e.disperse = true; e.dispT0 = this.time; }
          // a few men are never really in the kill zone: behind a bend, a deadfall, a man who took the burst for them. The rounds pass them while they go to ground and crawl off; nobody can tell who will be one of them.
          if (C.slip && (trig === 'ambushed' || trig === 'spotted') && !e.breaks && this.rng.chance(trig === 'spotted' ? C.slip.pSpotted : C.slip.p)) { e.shieldUntil = this.time + C.slip.hold; e.breaks = true; e.disperse = true; e.dispT0 = this.time; e.slipped = true; } // survivors scatter into the jungle away from the line instead of fighting on the trail
        }
        // caught strung out on a trail, men need a moment to understand what is happening; a spotted column reacts at once
        const shock = this.column && trig === 'ambushed' ? this.mission.enemy.ambush.column.shock : [0, 0.5];
        for (const e of en) { e.holdFire = false; e.fireT = this.rng.range(shock[0], shock[1]); }
      }
    } else if (A.mode === 'engaged') {
      for (const e of en) if (e.shieldUntil > this.time) e.supp = Math.min(e.supp, 5); // the ones who slipped are not pinned: they keep moving
      const fighters = this.column ? en.filter((e) => !e.breaks) : en;
      const total = fighters.length, out = fighters.filter((e) => !isActive(e)).length;
      const frac = out / total;
      let pressed = false;
      if (frac > 0.2) for (const e of en) { if (!isActive(e)) continue; for (const f of this.usUnits) if (isActive(f) && Math.hypot(f.x - e.x, f.y - e.y) < 15) { pressed = true; break; } if (pressed) break; }
      const guns = supportBreak(this, A); // artillery or air on the way: they do not stay to be hit by it
      if (frac >= cfg.withdrawCasualtyFrac || this.time - A.t0 > A.dur || pressed || guns) {
        A.mode = 'withdraw'; markRearGuard(this, en);
        if (guns) this.say('The enemy is breaking off. They do not want to be here when the support lands.', 'info');
        this.say('The enemy fire is slackening. They may be pulling out.', 'info');
      }
    }
  }

  refreshContacts() {
    const best = new Map();
    for (const u of this.usUnits) {
      if (!isActive(u)) continue;
      for (const [id, k] of u.known) {
        if (!k.unit || k.unit.side !== 'enemy') continue;
        const age = this.time - k.t;
        if (age > 12) continue;
        const vis = k.vis && this.time - k.seenT < 1.5;
        const cur = best.get(id);
        if (!cur || (vis && !cur.vis) || (vis === cur.vis && k.t > cur.t)) best.set(id, { x: k.x, y: k.y, t: k.t, vis, unc: vis ? 0 : k.unc });
      }
    }
    const when = this.time + this.pack.doctrine.comms.reportDelay;
    this.queue.push({ t: when, fn: () => { for (const [id, c] of best) this.contacts.set(id, c); for (const [id, c] of this.contacts) if (this.time - c.t > 20) this.contacts.delete(id); } });
  }

  checkEnd() {
    if (this.result) return;
    const us = this.usUnits, en = this.enemyUnits;
    if (this.lt.status === 'dead' || this.lt.status === 'down') return this.finish('lt_down', 'The platoon leader is down. The platoon loses its commander.');
    if (this.mission.end.observe) { this.seenIds = this.seenIds || new Set(); for (const u of us) if (isActive(u)) for (const [id, k] of u.known) if (k.vis && this.time - k.seenT < 1.5 && k.unit && k.unit.side === 'enemy') this.seenIds.add(id); }
    const act = us.filter(isActive).length;
    if (act < this.startUs * 0.4) return this.finish('ineffective', 'The platoon is combat ineffective and breaks off.');
    if (this.phase === 'return') return this.checkReturn();
    if (this.mission.end.holdFor) return this.checkHold(this.mission.end.holdFor);
    if (this.ambush.mode !== 'hidden') {
      const enAct = en.filter(isActive).length;
      if (enAct === 0) { if (this.clearT === null) { this.clearT = this.time; this.say('No more enemy fire. The area is quiet.', 'info'); } else if (this.time - this.clearT > this.mission.end.afterClearSeconds) return this.mission.end.observe ? this.complete('compromised', this.mission.end.observe.compromised) : this.complete('held', 'The ambush is over and the platoon holds the ground.'); }
      else this.clearT = null;
    }
    if (this.column && this.ambush.mode === 'hidden' && this.time > this.column.delay && en.every((e) => !isActive(e))) return this.mission.end.observe ? this.complete('observed', (this.seenIds && this.seenIds.size ? this.mission.end.observe.done : this.mission.end.observe.none).replace('{seen}', String(this.seenIds ? this.seenIds.size : 0)).replace('{total}', String(en.length))) : this.complete('missed', this.quiet ? 'Nothing came down the trail. The platoon waited all day and the ambush caught nothing.' : 'The column has marched out of the area without contact. The ambush caught nothing.');
    if (this.quiet && this.complex && !this.oldFound && us.some((u) => isActive(u) && Math.hypot(u.x - this.complex.x, u.y - this.complex.y) < this.complex.r + 40)) { this.oldFound = true; this.say('Bunkers ahead, off the trail. Nobody is shooting. Nothing moves. Go look.', 'alert'); }
    if (this.quiet && this.complex && this.ambush.mode === 'hidden' && us.filter((u) => isActive(u) && Math.hypot(u.x - this.complex.x, u.y - this.complex.y) < this.complex.r - 4).length >= 3) return this.complete('no_contact', 'The bunkers are empty: old fighting positions, cold ashes, a few spent cartridges. Whoever was here has gone.');
    if (this.time > 1200) this.finish('timeout', 'Time limit reached.');
    // the patrol ends when a rifleman actually stands on the checkpoint (not when any order finishes)
    if (this.cache) { // find the cache first (a man close enough to see it), then reach it
      const ca = this.cache, CA = this.mission.end.cache;
      if (!ca.found && us.some((u) => isActive(u) && Math.hypot(u.x - ca.x, u.y - ca.y) < CA.spotR)) { ca.found = true; this.checkpoint = { x: ca.x, y: ca.y, r: CA.reachR }; this.say('Someone has found it: sacks and crates under a tarp, off the trail. The cache is marked on the map.', 'alert'); }
    }
    const cp = this.checkpoint;
    if (cp && !(cp.approx) && this.ambush.mode === 'hidden' && us.some((u) => isActive(u) && Math.hypot(u.x - cp.x, u.y - cp.y) < cp.r)) this.complete('no_contact', this.mission.arriveText || 'The patrol reached its checkpoint without contact.');
  }

  // Hold a position until the lift or relief arrives (LZ security): the enemy comes in waves from a ring around the LZ and the mission ends on the clock
  checkHold(HF) {
    const rng = this.rng, lz = this.map.lz;
    this.holdWaves = this.holdWaves || 0;
    const due = (HF.waves || []).filter((x, i) => i >= this.holdWaves && this.time >= x.at);
    for (const wv of due) {
      this.holdWaves++;
      const el = this.placeReturnAmbush(lz ? { x: lz.x, y: lz.y } : { x: this.lt.x, y: this.lt.y }, 'extract', wv.force, 'W' + this.holdWaves, wv.ring);
      this.ambush = { mode: 'engaged', t0: this.time, dur: wv.dur || 120, trig: this.ambush.trig, why: 'wave' };
      for (const u of el.units) { u.holdFire = false; u.fireT = rng.range(3, 8); u.posture = 'prone'; }
      this.clearT = null; this.say(wv.text || 'More of them, coming in from the treeline!', 'alert');
    }
    if (HF.blast && !this.blastDone && this.time >= HF.blast.at) { // the story: a booby trap on the approach has just hit the point squad
      this.blastDone = true;
      const cand = this.usUnits.filter((u) => isActive(u) && !u.isLt && Math.hypot(u.x - this.lt.x, u.y - this.lt.y) > 9), v = cand.length ? rng.pick(cand) : null;
      if (v) {
        mineBlast(this, v.x + 0.6, v.y); this.say(HF.blast.text, 'alert');
        const need = HF.blast.minDown || 2; let have = this.usUnits.filter((u) => u.status === 'down').length;
        for (const u of this.usUnits.filter((q) => isActive(q) && !q.isLt).sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))) { // the trap was bad enough to put some men on the ground
          if (have >= need) break;
          damage(this, u, Math.max(1, u.hp) + 6, null, 'blast', { t: Math.round(this.time), dmg: 40, sev: 'serious', what: 'booby trap fragments', loc: 'legs and lower body' }); have++;
        }
      }
    }
    if (HF.until === 'evac') {
      if (this.blastDone && !this.usUnits.some((u) => u.status === 'down')) { return this.usUnits.some((u) => u.evac) ? this.finish('held', HF.text) : this.finish('timeout', HF.noneText || 'There was no one left to lift out.'); }
      if (this.time >= HF.seconds) return this.finish('timeout', HF.timeoutText || 'The wounded were not lifted out in time.');
      return;
    }
    if (HF.warnAt && this.time >= HF.warnAt && !this.holdWarned) { this.holdWarned = true; this.say(HF.warnText || 'The lift is a minute out. Keep the LZ.', 'sys'); }
    if (this.time >= HF.seconds) this.finish('held', HF.text || 'The lift lands and the platoon is relieved.');
  }

  // the objective is done: with the return leg on, the platoon now has to get home; otherwise the mission ends here
  complete(outcome, text) {
    if (!this.returnLeg || this.phase === 'return') return this.finish(outcome, text);
    this.beginReturn(outcome, text);
  }

  beginReturn(outcome, text) {
    const R = this.pack.doctrine.returnLeg, map = this.map, rng = this.rng, M = this.mission;
    const kind = M.end.return || (M.start && M.start.type === 'lz' ? 'extract' : 'walk');
    this.phase = 'return'; this.ret = { kind, outcome, text, t0: this.time, ambushDone: false };
    const act = this.elements.filter((e) => e.units.some(isActive));
    let spot;
    if (kind === 'extract') {
      const lz = map.lz, lead = leaderOf(this, act[0] || this.elements[0]);
      spot = lz ? { x: lz.x, y: lz.y } : { x: lead.x, y: lead.y };
      this.checkpoint = { x: spot.x, y: spot.y, r: R.extractR, label: 'PICKUP' };
      this.ret.eta = this.time + rng.range(R.extractEta[0], R.extractEta[1]) * (this.roster && this.roster.liftEarly ? this.roster.liftEarly : 1); // a favor from the lift pilot
      this.say(R.extractMsg, 'sys');
    } else {
      spot = map.trailAt(R.startAt);
      this.checkpoint = { x: spot.x, y: spot.y, r: R.walkR, label: 'RETURN' };
      this.say(R.walkMsg, 'sys');
    }
    this.ret.spot = spot;
    this.mission = { ...M, checkpointLabel: kind === 'extract' ? 'PICKUP' : 'WIRE' };
    // the way home may be watched
    const chance = R.ambushChance[kind] * (this.quiet ? 0.5 : 1) * (outcome === 'held' ? R.afterFightMult : 1);
    if (rng.chance(chance)) this.placeReturnAmbush(spot, kind);
    // orders: walk back along the trail, or hold the pickup zone
    const col = act;
    col.forEach((e, i) => {
      e.formation = 'file';
      const lead = leaderOf(this, e);
      if (kind === 'extract') e.order = { type: 'move', x: spot.x + (i - 1.5) * 6, y: spot.y + (i % 2 ? 5 : -5), pace: 'normal', route: 'quick', formation: 'wedge', t: 0, ignoreContact: false };
      else e.order = { type: 'move', x: spot.x, y: spot.y + (i - (col.length - 1) / 2) * 5, pace: 'normal', route: 'trail', formation: 'auto', t: 0, ignoreContact: false };
    });
  }

  placeReturnAmbush(spot, kind, forceId, tag, ringOverride) {
    const R = this.pack.doctrine.returnLeg, map = this.map, rng = this.rng;
    const el = addEnemySquad(this, forceId || R.force, tag || 'R');
    let cx, cy;
    if (kind === 'extract') { const rg = ringOverride || R.ring; for (let k = 0; k < 40; k++) { const a = rng.range(0, 6.283), rr = rng.range(rg[0], rg[1]); cx = spot.x + Math.cos(a) * rr; cy = spot.y + Math.sin(a) * rr; if (cx > 25 && cy > 25 && cx < map.size - 25 && cy < map.size - 25 && !map.grid.blockedAt(cx, cy)) break; } }
    else { const lead = leaderOf(this, this.elements.find((e) => e.units.some(isActive)) || this.elements[0]); let best = null; for (let s = 0; s < map.trailLen; s += 5) { const p = map.trailAt(s), dEnd = Math.hypot(p.x - spot.x, p.y - spot.y), dMe = Math.hypot(p.x - lead.x, p.y - lead.y); if (dMe > R.ahead[0] && dMe < R.ahead[1] && dEnd < Math.hypot(lead.x - spot.x, lead.y - spot.y)) { best = p; break; } } if (!best) best = map.trailAt(R.startAt + 40); cx = best.x; cy = best.y; }
    el.units.forEach((u) => {
      for (let tries = 0; tries < 80; tries++) {
        const side = rng.chance(0.5) ? 1 : -1, off = side * rng.range(R.offset[0], R.offset[1]);
        const x = cx + rng.range(-8, 8) + (kind === 'walk' ? 0 : off * 0.3), y = cy + rng.range(-8, 8) + off * (kind === 'walk' ? 0.3 : 0.2);
        if (x < 12 || y < 12 || x > map.size - 12 || y > map.size - 12 || map.grid.blockedAt(x, y)) continue;
        const t = map.terrainTypes[map.grid.terrain[map.grid.idx(map.grid.cx(x), map.grid.cy(y))]];
        if (t.id === 'trail' || t.id === 'stream' || t.id === 'clearing') continue;
        u.x = x; u.y = y; u.heading = rng.range(0, 6.283); break;
      }
    });
    let ex = { x: cx, y: cy }; for (let r = 120; r > 20; r -= 10) { const a = rng.range(0, 6.283), x = Math.max(15, Math.min(map.size - 15, cx + Math.cos(a) * r)), y = Math.max(15, Math.min(map.size - 15, cy + Math.sin(a) * r)); if (!map.grid.blockedAt(x, y)) { ex = { x, y }; break; } }
    el.exfil = ex;
    this.hadContact = this.hadContact || this.ambush.mode !== 'hidden'; // the fight outbound still counts after the walk home resets the ambush
    this.ambush = { mode: 'hidden', t0: 0, dur: rng.range(40, 70), trig: R.trigger };
    this.clearT = null; if (this.ret) this.ret.ambush = true;
    return el;
  }

  checkReturn() {
    const R = this.pack.doctrine.returnLeg, us = this.usUnits.filter(isActive), ret = this.ret;
    if (this.time - ret.t0 > R.maxSeconds) return this.finish(ret.outcome, ret.text + ' ' + R.timeoutText);
    // a fight on the way home: when it is over, the walk resumes (the orders are still standing)
    if (this.ambush.mode !== 'hidden') {
      const enAct = this.enemyUnits.filter(isActive).length;
      if (enAct === 0) { if (this.clearT === null) { this.clearT = this.time; this.say('The shooting stops. Quiet again.', 'info'); } else if (this.time - this.clearT > this.mission.end.afterClearSeconds) { this.hadContact = true; this.ambush.mode = 'hidden'; this.ret.ambushFought = true; this.say(R.resumeMsg, 'info'); for (const e of this.elements) if (e.units.some(isActive) && !e.order) e.order = { type: 'move', x: ret.spot.x, y: ret.spot.y, pace: 'normal', route: ret.kind === 'walk' ? 'trail' : 'quick', formation: 'auto', t: 0, ignoreContact: false }; } }
      else this.clearT = null;
      return;
    }
    const cp = this.checkpoint, near = us.filter((u) => Math.hypot(u.x - cp.x, u.y - cp.y) < R.groupR).length;
    const home = us.length && near >= us.length * R.groupFrac && us.some((u) => Math.hypot(u.x - cp.x, u.y - cp.y) < cp.r);
    if (ret.kind === 'extract') {
      if (!ret.landed && this.time >= ret.eta && home) { ret.landed = true; this.say(R.liftMsg, 'sys'); ret.liftT = this.time + R.loadSeconds; }
      if (ret.landed && this.time >= ret.liftT) return this.finish(ret.outcome, ret.text + ' ' + R.extractDone);
    } else if (home) return this.finish(ret.outcome, ret.text + ' ' + R.walkDone);
  }

  finish(outcome, text) {
    this.result = { outcome, text, ...this.summary() };
    this.say(text, 'sys');
    this.bus.emit('end', { outcome });
  }

  // what the mission used up, by supply item: rounds fired become magazines, bandages applied, and the water, food and battery issued
  supplyUse() {
    const S = this.pack.supply; if (!S) return {};
    const use = {};
    for (const [id, it] of Object.entries(S.items)) if (it.weapon) { const mag = this.pack.weapons[it.weapon].mag; use[id] = Math.ceil(this.usUnits.filter((u) => u.wkey === it.weapon).reduce((a, u) => a + u.shots, 0) / mag); }
    use.dressing = this.usUnits.reduce((a, u) => a + (u.dressUsed || 0), 0);
    const rs = this.support && this.support.assets.find((a) => a.def.kind === 'resupply'); // a lift draws its pallet from the firebase stock
    if (rs && this.liftsDone) for (const [k, q] of Object.entries(rs.def.pallet || {})) use[k] = (use[k] || 0) + q * this.liftsDone;
    if (this.issue) { use.water = Math.round(this.issue.need.water * this.issue.avail.water); use.meal = Math.round(this.issue.need.meal * this.issue.avail.meal); use.battery = this.radioDead ? 0 : this.issue.need.battery; }
    return use;
  }

  summary() {
    const us = this.usUnits, en = this.enemyUnits;
    const dead = us.filter((u) => u.status === 'dead').length;
    const down = us.filter((u) => u.status === 'down').length;
    const wnd = us.filter((u) => u.status === 'wounded').length;
    const men = us.map((u) => ({ slot: u.slot, replacement: !!u.replacement, isLt: u.isLt, id: u.id, name: u.name, rank: u.rank, role: u.roleName, squad: this.elOf(u).name, status: u.status, stabilized: u.stabilized, dow: u.diedOfWounds, evac: !!u.evac, exp: u.exp, kills: u.kills, shots: u.shots, hits: u.hits, wounds: u.wounds.slice(), deeds: (u.deeds || []).slice() }));
    return {
      men, contact: this.ambush.mode !== 'hidden' || !!this.hadContact,
      time: Math.round(this.time), usKIA: dead, usDown: down, usWounded: wnd, usActive: us.filter(isActive).length, usStart: this.startUs,
      observed: this.seenIds ? this.seenIds.size : 0, enemyKIA: en.filter((u) => u.status === 'dead' || u.status === 'down').length, enemyEscaped: this.escaped, enemyTotal: en.length,
      supplyUse: this.supplyUse(), supportCalls: this.supportCalls || 0,
      usHurtBy: { ...this.hurtBy }, usCasBy: us.filter((u) => u.status === 'down' || u.status === 'dead').reduce((a, u) => { const k = u.hurtKind || 'other'; a[k] = (a[k] || 0) + 1; return a; }, {}), usEvac: us.filter((u) => u.evac).length, usStabilized: us.filter((u) => u.status === 'down' && u.stabilized).length, usRounds: us.reduce((a, u) => a + u.shots, 0), enemyRounds: en.reduce((a, u) => a + u.shots, 0),
    };
  }
}
