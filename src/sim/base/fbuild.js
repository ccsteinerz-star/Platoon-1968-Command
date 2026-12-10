// The firebase as a place the platoon builds: structures, labor, work details, and what a half-built perimeter means.
// Pure functions over the campaign state `d` (d.fb). No DOM. Data: fbuild.json.
import { makeRng } from '../../core/rng.js';
import { addMorale } from '../rear.js';
import { addStress, addStanding } from './meters.js';

export const hasFb = (pack) => !!(pack.fbuild && pack.locations);
const sqOf = (slot) => slot.split(':')[0];
export const sqName = (pack, id) => { const e = pack.oob.platoon.elements.find((x) => x.id === id); return e ? e.name : id; };
export const detailDef = (pack, id) => pack.fbuild.details.find((x) => x.id === id);
export const structDef = (pack, id) => pack.fbuild.structures.find((x) => x.id === id);

// a bare firebase at a named site
export function startSite(pack, d, site) {
  const F = pack.fbuild, rng = makeRng(((d.seed * 61 + d.cal * 17) >>> 0) || 1);
  const name = site || rng.pick(F.sites);
  d.fb = { site: name, since: d.cal, stay: rng.int(F.stayDays[0], F.stayDays[1]), built: {}, queue: F.queueDefault.slice(), details: {}, ready: {}, idle: {}, log: [] };
  return F.arriveNote.replace('{site}', name);
}
// the firebase state, or at the rear base a plain container for the squads' details (no structures there)
export function fb(pack, d) { if (!hasFb(pack)) return null; if (d.loc === 'rear') return (d.rb = d.rb || { rear: true, built: {}, queue: [], details: {}, ready: {}, idle: {}, log: [] }); if (!d.fb) startSite(pack, d); return d.fb; }
export const detailsFor = (pack, d) => pack.fbuild.details.filter((x) => !x.where || x.where.includes(d.loc === 'rear' ? 'rear' : 'firebase'));

export const progress = (pack, f, id) => Math.min(1, (f.built[id] || 0) / structDef(pack, id).labor);
export const done = (pack, f, id) => progress(pack, f, id) >= 1;
export function stateWord(pack, f, id) { const p = progress(pack, f, id), L = pack.fbuild.labels; return p <= 0 ? L.unbuilt : p < 0.34 ? L.starting : p < 0.7 ? L.half : p < 1 ? L.nearly : L.done; }
// the perimeter strength, 0..1 (partly built counts partly)
export function defenseOf(pack, f) { if (!f) return 0; return Math.min(1, pack.fbuild.structures.reduce((a, s) => a + s.defense * progress(pack, f, s.id), 0)); }
export const readyOf = (pack, f, sq) => (f && f.ready[sq] !== undefined ? f.ready[sq] : pack.fbuild.readyStart);
// multipliers the off-screen garrison fights use (see garrison.js): a thin perimeter and a dirty-rifle squad both cost men
export function defenseMult(pack, d, kind, garrisonSquads) {
  const f = d.fb; if (!f) return 1;
  const M = pack.fbuild.defense, [a, b] = M[kind === 'probe' ? 'probeMult' : 'attackMult'], def = defenseOf(pack, f);
  const rs = garrisonSquads && garrisonSquads.length ? garrisonSquads.reduce((x, s) => x + readyOf(pack, f, s), 0) / garrisonSquads.length : pack.fbuild.readyStart;
  return (a + (b - a) * def) * (1 + M.readyEffect * (1 - rs / 100));
}
// the next structure the labor goes to
function nextOpen(pack, f) { for (const id of f.queue) if (!done(pack, f, id) && structDef(pack, id).needs.every((n) => done(pack, f, n))) return id; return null; }
export function setDetail(d, sq, id) { const f = d.loc === 'rear' ? d.rb : d.fb; if (f) f.details[sq] = id; }
export function moveInQueue(d, id, dir) { const q = d.fb.queue, i = q.indexOf(id); const j = i + dir; if (i < 0 || j < 0 || j >= q.length) return; [q[i], q[j]] = [q[j], q[i]]; }
export function toTop(d, id) { const q = d.fb.queue, i = q.indexOf(id); if (i > 0) { q.splice(i, 1); q.unshift(id); } }

// fit men by squad (the headquarters section stays out of details: the Lieutenant, RTO and medic are the platoon's staff)
export function menBySquad(pack, d, out) {
  const m = {};
  for (const [slot, p] of Object.entries(d.people)) { const sq = sqOf(slot); if (p.status !== 'active' || p.lt || sq === 'hq' || (out || []).includes(sq)) continue; (m[sq] = m[sq] || []).push([slot, p]); }
  return m;
}
export const squadsHere = (pack, d) => Object.keys(menBySquad(pack, d, []));

// what a squad is doing right now, in words (for the roster and the rear-base life)
export function activityText(pack, d, sq, cal) {
  const f = fb(pack, d); if (!f) return '';
  const id = f.details[sq] || 'idle', D = detailDef(pack, id), rng = makeRng(((d.seed * 29 + (cal ?? d.cal) * 7 + sq.charCodeAt(sq.length - 1)) >>> 0) || 1);
  const open = f.queue.length ? nextOpen(pack, f) : null, verb = open ? structDef(pack, open).verb : 'doing odd jobs';
  return rng.pick(D.text).replace('{sq}', sqName(pack, sq)).replace('{verb}', verb);
}

// End of a day at the firebase. `outToday`: squads that went on a patrol today (no detail for them). Returns note lines.
const rng2 = (d, sq) => makeRng(((d.seed * 37 + d.cal * 11 + sq.charCodeAt(sq.length - 1) * 3) >>> 0) || 1);
export function dayFb(pack, d, outToday) {
  const f = fb(pack, d), notes = [], F = pack.fbuild; if (!f) return notes;
  const here = menBySquad(pack, d, outToday);
  let pool = 0;
  for (const [sq, men] of Object.entries(here)) {
    const id = f.details[sq] || 'idle', D = detailDef(pack, id) || detailDef(pack, 'idle');
    f.ready[sq] = Math.max(0, Math.min(100, readyOf(pack, f, sq) + D.ready));
    for (const [, p] of men) {
      addMorale(pack, p, D.morale); if (D.stress) addStress(pack, p, D.stress);
      if (D.drill) p.drill = Math.min(pack.rear.drill.max, (p.drill || 0) + D.drill * (p.replacement || p.exp === 'green' ? D.newBonus : 1));
      if (D.labor) pool += D.labor;
    }
    if (D.incident && rng2(d, sq).chance(D.incident.chance)) { notes.push(D.incident.note.replace('{sq}', sqName(pack, sq))); addStanding(pack, d, D.incident.standing); for (const [, p] of men) addMorale(pack, p, D.incident.morale); }
    if (D.idle) { f.idle[sq] = (f.idle[sq] || 0) + 1; if (f.idle[sq] === F.idleDays) { notes.push(F.idleNote.replace('{sq}', sqName(pack, sq)).replace('{n}', F.idleDays)); addStanding(pack, d, F.idleStanding); f.idle[sq] = 0; } }
    else f.idle[sq] = 0;
  }
  // a finished comfort structure lifts everyone's morale a little each day
  const comfort = f.rear ? 0 : F.structures.reduce((a, s) => a + (s.comfort || 0) * (done(pack, f, s.id) ? 1 : 0), 0);
  if (comfort) for (const p of Object.values(d.people)) if (p.status === 'active') addMorale(pack, p, comfort);
  if (f.rear) return notes;
  // squads that were out (or not on any detail) lose edge slowly
  for (const sq of outToday || []) f.ready[sq] = Math.max(0, readyOf(pack, f, sq) - F.readyDecay);
  // labor into the build queue
  while (pool > 0.01) {
    const id = nextOpen(pack, f); if (!id) break;
    const S = structDef(pack, id), need = S.labor - (f.built[id] || 0), put = Math.min(need, pool);
    f.built[id] = (f.built[id] || 0) + put; pool -= put;
    if (f.built[id] >= S.labor - 1e-6) notes.push(`Finished: ${S.name}. ${S.text}`);
  }
  return notes;
}

// the company is moved to a new hill
export function maybeRelocate(pack, d, notes) {
  const f = d.fb; if (!f || d.cal - f.since < f.stay) return false;
  const old = f.site, rng = makeRng(((d.seed * 71 + d.cal * 19) >>> 0) || 1), sites = pack.fbuild.sites.filter((s) => s !== old);
  startSite(pack, d, rng.pick(sites));
  notes.push(pack.fbuild.relocateNote.replace('{old}', old).replace('{site}', d.fb.site));
  return true;
}
// days a wounded man sits out less because the aid post is built
export const recoverBonus = (pack, d) => { const f = d.fb; return f ? pack.fbuild.structures.reduce((a, s) => a + (s.recover || 0) * (done(pack, f, s.id) ? 1 : 0), 0) : 0; };
export const lzDone = (pack, d) => !!(d.fb && done(pack, d.fb, 'lz'));

// labor put in by something other than the daily work parties (a company detail): fills the queue the same way
export function queueLabor(pack, d, pool) {
  const f = d.fb, notes = []; if (!f) return notes;
  while (pool > 0.01) {
    const id = nextOpen(pack, f); if (!id) break;
    const S = structDef(pack, id), put = Math.min(S.labor - (f.built[id] || 0), pool);
    f.built[id] = (f.built[id] || 0) + put; pool -= put;
    if (f.built[id] >= S.labor - 1e-6) notes.push(`Finished: ${S.name}. ${S.text}`);
  }
  return notes;
}

// "Walk the wire": the real state of the perimeter in plain words (what is built, how strong it makes the hill, how ready the squads on it are)
export function perimeterReport(pack, d) {
  const f = d.fb; if (!f) return ['There is no perimeter here to walk.'];
  const def = defenseOf(pack, f), rows = pack.fbuild.structures.filter((x) => x.defense > 0).map((x) => `${x.name}: ${stateWord(pack, f, x.id)}`);
  const sqs = squadsHere(pack, d), rs = sqs.length ? Math.round(sqs.reduce((a, q) => a + readyOf(pack, f, q), 0) / sqs.length) : Math.round(pack.fbuild.readyStart);
  const word = def < 0.2 ? 'a thin line of men on bare ground' : def < 0.5 ? 'weak: a dozen gaps a sapper could find' : def < 0.8 ? 'fair, with a few weak spots' : 'solid';
  return [`The perimeter is ${word} (${Math.round(def * 100)} percent of what it could be).`, rows.join('; ') + '.', `The squads on the line are about ${rs} percent ready (rifles, ammunition, drill).`];
}
