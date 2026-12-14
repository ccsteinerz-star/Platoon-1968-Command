// Build order-of-battle from the data pack. Friendly platoon from oob.json; enemy from enemy.json.
import { makeUnit } from './units.js';
import { hasPersonality, profileFor, mult, has } from './personality.js';
import { trustOf, trustNerve, symptomOf, ltNerve } from './base/meters.js';
// the supply item that feeds a weapon (supply.json); null when the pack has no supply or the weapon has none
const itemFor = (w, weapon) => { const it = w.pack.supply && Object.entries(w.pack.supply.items).find(([, i]) => i.weapon === weapon); return it ? it[0] : null; };

export function buildFriendly(w, mission) {
  const { oob, names } = w.pack;
  const fill = mission.friendly.fill;
  const mix = mission.friendly.expMix;
  const used = new Set();
  const nm = () => {
    for (let k = 0; k < 50; k++) {
      const n = w.rng.pick(names.last);
      if (!used.has(n)) { used.add(n); return n; }
    }
    return w.rng.pick(names.last);
  };
  const els = [];
  for (const ed of oob.platoon.elements) {
    if (w.squads && ed.kind !== 'hq' && !w.squads.includes(ed.id)) continue; // this squad stayed at the firebase
    const el = { id: ed.id, side: 'us', name: ed.name, kind: ed.kind, units: [], teams: [], order: null, formation: 'file', pace: 'normal', crumbsOn: true, bound: null, contactT: -99, lastOrderT: -99, ignoreContact: false, pending: 0 };
    let seq = 0; const nth = {};
    const makeOne = (roleId, teamId, isLeader) => {
      const r = oob.roles[roleId];
      const slot = `${el.id}:${roleId}:${(nth[roleId] = (nth[roleId] || 0) + 1)}`;
      const saved = w.roster && w.roster.people[slot]; // campaign: the same man as last mission
      const absentable = !isLeader && ['rifleman', 'grenadier', 'mg_bearer', 'mg_asst'].includes(roleId);
      if (saved && absentable && w.pack.base && w.pack.base.personnel && (saved.status === 'kia' || saved.status === 'rotated' || saved.status === 'invalided')) return null; // the slot stays empty until a replacement reports in (campaign.js dayStep)
      const away = saved && (saved.status === 'recovering' || saved.status === 'outprocessing') && roleId !== 'plt_ldr';
      const standIn = away && !absentable && w.pack.base && w.pack.base.personnel; // a leader (or the gunner) who is away for weeks: someone steps up, green, so no element is ever left empty
      if (away && !standIn) return null;
      if (!saved && absentable && w.roster && w.roster.vacant && w.roster.vacant[slot]) return null; // never filled: still waiting for a man
      if (!saved && absentable && !w.rng.chance(fill)) return null;
      const keep = saved && saved.status === 'active';
      const replacement = !!saved && (saved.status === 'kia' || saved.status === 'rotated' || saved.status === 'invalided' || !!standIn);
      const exp = keep ? saved.exp : replacement ? 'green' : (r.exp || ['green', 'seasoned', 'veteran'][w.rng.weighted(mix)]);
      const isLt = roleId === 'plt_ldr';
      if (keep) used.add(saved.name);
      const iss = w.issue; // what supply issued for this mission (campaign only); without it men carry the full oob load
      const ik = iss && itemFor(w, r.weapon), mags = iss ? Math.floor(r.mags * iss.ammoMult * (ik ? iss.avail[ik] : 1)) : r.mags;
      const u = makeUnit(w, { side: 'us', name: keep ? saved.name : nm(), rank: r.rank, role: roleId, roleName: r.name, elId: el.id, teamId, order: seq++, exp, weapon: r.weapon, mags, radio: r.radio, medic: r.medic, isLt });
      u.magsStart = mags;
      if (iss) { u.dressings = Math.floor((r.medic ? w.pack.supply.need.dressingsMedic : w.pack.supply.need.dressingsPerMan) * iss.avail.dressing + 0.5); u.moveMult = iss.move; u.nerve *= iss.nerve; u.dressStart = u.dressings; }
      if (keep && w.pack.rear) { // stand-down effects carried into the field: morale becomes nerve, drill sharpens aim
        const R = w.pack.rear, mo = saved.morale === undefined ? R.morale.start : saved.morale;
        u.nerve *= R.moraleNerve[0] + (R.moraleNerve[1] - R.moraleNerve[0]) * mo / 100;
        if (saved.drill) u.aim *= 1 - R.drill.aimPerDrill * Math.min(R.drill.max, saved.drill);
      }
      if (w.roster && w.roster.seed !== undefined && hasPersonality(w.pack)) { // personality: a pure function of (campaign seed, name, slot)
        const P = w.pack.personality, pr = keep && saved.traits ? saved : profileFor(w.pack, w.roster.seed, u.name, slot), tr = pr.traits;
        { const mm = keep && saved.memories && saved.memories.length ? saved.memories[saved.memories.length - 1] : null; u.memText = mm ? mm.text : null; }
        u.traits = tr; u.bio = { age: pr.age, town: pr.town, nick: pr.nick };
        u.nerve *= mult(w.pack, tr, 'nerve'); u.aim *= mult(w.pack, tr, 'aim'); u.detect *= mult(w.pack, tr, 'detect');
        u.eager = has(w.pack, tr, 'eager'); u.treatMult = mult(w.pack, tr, 'treat');
        if (keep && saved.dep !== undefined && w.roster.cal !== undefined && saved.dep - w.roster.cal <= P.shortTimer.days) { u.nerve *= P.shortTimer.nerve; u.shortTimer = true; }
      }
      if (w.roster && w.roster.meters && w.pack.base) { // the men's opinion of the Lieutenant and each man's stress carry into the field
        if (isLt) u.nerve *= ltNerve(w.pack, w.roster.lt);
        else if (keep) { u.nerve *= trustNerve(w.pack, trustOf(w.pack, w.roster, saved)); const sy = symptomOf(w.pack, saved); if (sy) { u.nerve *= sy.nerve || 1; u.aim *= sy.aim || 1; u.stressText = sy.text; } }
      }
      u.slot = slot; u.replacement = replacement; u.career = keep ? { kills: saved.kills, wounds: saved.wounds, missions: saved.missions } : null;
      el.units.push(u);
      return u;
    };
    const leaderRole = ed.leader;
    // squad/weapons leader is a unit of its own except weapons squad (leader is the MG gunner in team B list)
    let leaderUnit = null;
    if (ed.kind === 'hq') leaderUnit = makeOne(leaderRole, 'L', true);
    else if (ed.kind === 'squad') leaderUnit = makeOne(leaderRole, 'L', true);
    for (const td of ed.teams) {
      const team = { id: td.id, units: [] };
      for (let i = 0; i < td.members.length; i++) {
        const rid = td.members[i];
        const isTL = rid === 'team_ldr';
        // weapons squad: gunner role in team B doubles as element leader
        const u = makeOne(rid, td.id, isTL || (ed.kind === 'weapons' && rid === 'mg_gunner' && !leaderUnit));
        if (u) { team.units.push(u); if (ed.kind === 'weapons' && rid === 'mg_gunner' && !leaderUnit) leaderUnit = u; }
      }
      el.teams.push(team);
    }
    if (leaderUnit) { const t0 = { id: 'L', units: [leaderUnit] }; if (ed.kind !== 'weapons') el.teams.unshift(t0); }
    // order units by seniority: leader first, then team leaders, then rest
    const rank = (u) => (u === leaderUnit ? 0 : u.role === 'team_ldr' || u.role === 'plt_sgt' ? 1 : u.role === 'rto' || u.role === 'medic' ? 2 : 3);
    if (w.pack.personality) for (const l of el.units) { // a natural leader steadies the others in his squad
      const sn = (l.traits || []).reduce((a, id) => a * (w.pack.personality.traits[id].squadNerve || 1), 1);
      if (sn !== 1) for (const o of el.units) if (o !== l) o.nerve *= sn;
    }
    el.units.sort((a, b) => rank(a) - rank(b) || a.id - b.id);
    el.units.forEach((u, i) => (u.order = i));
    el.leaderId = leaderUnit ? leaderUnit.id : el.units[0].id;
    if (ed.kind === 'weapons') { /* two MG teams: split by team id for bounding */ }
    els.push(el);
  }
  w.elements = els;
  w.elById = Object.fromEntries(els.map((e) => [e.id, e]));
  w.lt = w.units.find((u) => u.isLt);
}

export function buildEnemy(w, mission) {
  const { enemy, oob, names } = w.pack;
  const force = enemy.forces[mission.enemy.force];
  const nSq = mission.enemy.strength <= 0 ? 0 : Math.max(1, Math.round(force.squadsPerStrength * mission.enemy.strength));
  const els = [];
  for (let s = 0; s < nSq; s++) {
    const el = { id: 'e' + (s + 1), side: 'enemy', name: `Enemy group ${s + 1}`, kind: 'enemy', units: [], teams: [], order: null, mode: 'hidden', formation: 'line', pace: 'normal', bound: null };
    for (const rid of force.squad) {
      const r = enemy.roles[rid];
      const exp = r.exp || ['green', 'seasoned', 'veteran'][w.rng.weighted(force.expMix)];
      const u = makeUnit(w, { side: 'enemy', name: `NVA-${w.units.length}`, rank: '', role: rid, roleName: r.name, elId: el.id, teamId: 'A', order: el.units.length, exp, weapon: r.weapon, mags: r.mags, detectMult: r.detectMult, seeThru: r.seeThru });
      u.posture = 'prone';
      el.units.push(u);
    }
    el.teams.push({ id: 'A', units: el.units.slice() });
    el.leaderId = el.units[0].id;
    els.push(el);
  }
  w.enemyEls = els;
}

// a late ambush team (the return leg): one more enemy squad appended to the world. The caller places it
export function addEnemySquad(w, forceId, tag) {
  const { enemy } = w.pack, force = enemy.forces[forceId];
  const el = { id: 'e' + tag, side: 'enemy', name: 'Enemy group ' + tag, kind: 'enemy', units: [], teams: [], order: null, mode: 'hidden', formation: 'line', pace: 'normal', bound: null };
  for (const rid of force.squad) {
    const r = enemy.roles[rid];
    const exp = r.exp || ['green', 'seasoned', 'veteran'][w.rng.weighted(force.expMix)];
    const u = makeUnit(w, { side: 'enemy', name: `NVA-${w.units.length}`, rank: '', role: rid, roleName: r.name, elId: el.id, teamId: 'A', order: el.units.length, exp, weapon: r.weapon, mags: r.mags, detectMult: r.detectMult, seeThru: r.seeThru });
    u.posture = 'prone'; u.holdFire = true;
    if (!w.units.includes(u)) w.units.push(u);
    el.units.push(u);
  }
  el.teams.push({ id: 'A', units: el.units.slice() });
  el.leaderId = el.units[0].id;
  w.enemyEls.push(el); w.elementsAll.push(el); w._elMap.set(el.id, el); w.enemyUnits.push(...el.units);
  return el;
}
