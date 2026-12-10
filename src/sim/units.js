// Unit model and builders. Pure data + tiny helpers; behaviour lives in ai.js / combat.js.
export const isActive = (u) => u.status === 'ok' || u.status === 'wounded';
export const isCasualty = (u) => u.status === 'down' || u.status === 'dead';
export const isLive = (u) => u.status !== 'dead' && u.status !== 'gone';

export function makeUnit(w, o) {
  const exp = w.pack.oob.experience[o.exp || 'seasoned'];
  const wdef = w.pack.weapons[o.weapon];
  const u = {
    id: w.units.length, side: o.side, name: o.name, rank: o.rank || '', role: o.role, roleName: o.roleName,
    elId: o.elId, teamId: o.teamId, order: o.order, // order = seniority index within element (0 = leader)
    x: 0, y: 0, heading: o.heading || 0, posture: 'stand', state: 'idle',
    hp: 100, status: 'ok', bleed: 0, stabilized: false, treating: null,
    wdef, wkey: o.weapon, mag: wdef.mag, mags: o.mags, dry: false,
    fireT: w.rng.range(0, 1), burstLeft: 0, shotT: 0, reloadT: 0, firedT: -99, soundT: -99,
    exp: o.exp || 'seasoned', aim: exp.aim * w.rng.range(0.9, 1.1), detect: exp.detect * w.rng.range(0.9, 1.1) * (o.detectMult || 1), nerve: exp.nerve * w.rng.range(0.85, 1.15),
    supp: 0, brokenT: 0, freezeT: 0, shakenUntil: 0, hitT: -99, lastHitDir: null,
    seeThru: o.seeThru || 1, // scoped optics: foliage hides targets from this man less
    radio: !!o.radio, medic: !!o.medic, isLt: !!o.isLt,
    known: new Map(), target: null, targetT: 0,
    speedNow: 0, crumbs: [], crumbD: 0, travel: 0,
    path: null, pathI: 0, pathGoal: null, pathT: -99, stuckT: 0, lastX: 0, lastY: 0, lastChk: 0, sidestep: 0,
    kills: 0, shots: 0, hits: 0, goal: null, watchT: 0, wounds: [], creditedDown: false, aidTarget: null, diedOfWounds: false,
  };
  w.units.push(u);
  return u;
}

export function unitLabel(u) { return `${u.rank ? u.rank + ' ' : ''}${u.name}`; }
