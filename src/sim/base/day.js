// The base day (base.json `days` and `places`): three blocks, a tasking that is not offered every day, and the places the
// Lieutenant can spend a block at. Pure functions over the campaign state `d`; no DOM. Free choices (cost 0) use no block.
import { makeRng } from '../../core/rng.js';
import { addTrust, addStanding, addStress, stressOf, symptomOf } from './meters.js';
import { addMorale } from '../rear.js';
import { dateOf } from '../company.js';

export const hasDays = (pack) => !!(pack.base && pack.base.days);
const clamp = (x) => Math.max(0, Math.min(100, x));

// Make sure d.dayState describes today (d.cal). A new day may open a tasking; one that is open stays open until it is done.
export function ensureDay(pack, d) {
  if (!hasDays(pack)) return null;
  const D = pack.base.days;
  if (!d.dayState || d.dayState.cal !== d.cal) {
    d.dayState = { cal: d.cal, used: 0, did: {}, flags: {} };
    if (!d.pending) {
      const rng = makeRng(((d.seed * 131 + d.cal * 7907) >>> 0) || 1), inten = d.intensity ?? (pack.company ? pack.company.intensity.start : 0.4);
      if (d.lastTaskCal === undefined || d.cal - d.lastTaskCal >= D.maxGap || rng.chance(D.taskChance + D.taskIntensity * inten)) d.pending = true;
    }
  }
  return d.dayState;
}
export const blocksLeft = (pack, d) => { const s = ensureDay(pack, d); return s ? Math.max(0, pack.base.days.blocks - s.used) : 0; };
export const blockName = (pack, d) => { const s = ensureDay(pack, d), n = pack.base.days.blockNames; return s && s.used < n.length ? n[s.used] : 'Night'; };
export const taskOpen = (pack, d) => (hasDays(pack) ? (ensureDay(pack, d), !!d.pending) : true);
export const canGoOut = (pack, d) => !hasDays(pack) || (taskOpen(pack, d) && blocksLeft(pack, d) >= pack.base.days.missionBlocks);
// a mission was flown: it uses its blocks and closes the open tasking
export function spendMission(pack, d) {
  if (!hasDays(pack)) return;
  const s = ensureDay(pack, d); s.used = Math.min(pack.base.days.blocks, s.used + pack.base.days.missionBlocks); s.went = true;
  d.pending = false; d.lastTaskCal = d.cal;
}

const active = (d) => Object.entries(d.people).filter(([, p]) => p.status === 'active');
function targets(pack, d, to, arg) {
  if (to === 'lt') return Object.values(d.people).filter((p) => p.lt && p.status === 'active');
  if (to === 'recovering') return Object.values(d.people).filter((p) => p.status === 'recovering');
  if (to === 'squad') return active(d).filter(([k]) => k.startsWith(arg + ':')).map(([, p]) => p);
  if (to === 'worst') { const a = active(d).map(([, p]) => p).filter((p) => !p.lt).sort((x, y) => stressOf(pack, y) - stressOf(pack, x)); return a.length ? [a[0]] : []; }
  return active(d).map(([, p]) => p);
}
export const squadChoices = (pack, d) => {
  const N = pack.base.days.squadNames, seen = new Set(active(d).map(([k]) => k.split(':')[0]));
  return Object.keys(N).filter((k) => seen.has(k)).map((k) => ({ id: k, name: N[k] }));
};
export const placeById = (pack, id) => pack.base.places.find((p) => p.id === id);
export const choiceCost = (pack, d, ch) => ch.cost;
export const choiceState = (pack, d, ch, placeId) => {
  const s = ensureDay(pack, d);
  if (s.did[placeId + ':' + ch.id]) return 'done';
  if (ch.cost > blocksLeft(pack, d)) return 'noblock';
  return 'ok';
};

// Do one place choice. Returns { ok, text } (text is the line the player reads). Nothing is spent on a refusal.
export function visitPlace(pack, d, placeId, choiceId, arg) {
  const s = ensureDay(pack, d), pl = placeById(pack, placeId), ch = pl && pl.choices.find((c) => c.id === choiceId);
  if (!ch || ch.info) return { ok: false, text: 'Nothing to do there.' };
  const st = choiceState(pack, d, ch, placeId);
  if (st === 'done') return { ok: false, text: 'You have already done that today.' };
  if (st === 'noblock') return { ok: false, text: 'There is not enough of the day left.' };
  const E = ch.effects || {}, who = E.to ? targets(pack, d, E.to, arg) : [];
  if (E.to && !who.length) return { ok: false, text: E.to === 'recovering' ? 'Nobody from your platoon is in the aid station.' : 'There is nobody there to do that for.' };
  s.used += ch.cost; s.did[placeId + ':' + ch.id] = 1;
  if (E.trust) addTrust(pack, d, E.trust);
  if (E.standing) addStanding(pack, d, E.standing);
  for (const p of who) { if (E.stress) addStress(pack, p, E.stress); if (E.morale && pack.rear) addMorale(pack, p, E.morale); }
  if (ch.flag) s.flags[ch.flag[0]] = ch.flag[1];
  const squad = (pack.base.days.squadNames || {})[arg] || '';
  return { ok: true, text: (ch.text || '').replace('{who}', who[0] ? `${who[0].rank ? who[0].rank + ' ' : ''}${who[0].name}` : '').replace('{squad}', squad) };
}

// Free information choices: lines of plain text.
export function infoLines(pack, d, kind, task) {
  if (kind === 'tasking') return task ? [`${task.order || task.title}`, `Tasking: ${task.title}.`] : ['Nothing on the board.'];
  if (kind === 'symptoms') {
    const l = active(d).map(([, p]) => ({ p, s: symptomOf(pack, p) })).filter((x) => x.s && !x.p.lt).sort((a, b) => stressOf(pack, b.p) - stressOf(pack, a.p)).slice(0, 5);
    return l.length ? ['The medic tells you who worries him:', ...l.map((x) => `${x.p.rank ? x.p.rank + ' ' : ''}${x.p.name} (${x.p.role}): ${x.s.text}`)] : ['The medic says nobody is giving him cause to worry.'];
  }
  if (kind === 'board') {
    const P = Object.values(d.people), out = [];
    const dead = P.filter((p) => p.status === 'kia'), rec = P.filter((p) => p.status === 'recovering'), short = P.filter((p) => p.status === 'active' && p.dep !== undefined && p.dep - d.cal <= pack.tour.shortTimerDays && !p.lt);
    out.push(`${P.filter((p) => p.status === 'active').length} fit for duty, ${rec.length} in the aid station, ${dead.length} killed.`);
    for (const p of dead.slice(-6)) out.push(`Killed: ${p.rank ? p.rank + ' ' : ''}${p.name}, ${dateOf(pack, p.diedCal ?? d.cal)}${p.diedWhere ? ', ' + p.diedWhere : ''}.`);
    for (const p of rec) out.push(`Aid station: ${p.rank ? p.rank + ' ' : ''}${p.name}.`);
    if (short.length) out.push(`Short: ${short.map((p) => `${p.name} (${p.dep - d.cal} days)`).join(', ')}.`);
    return out;
  }
  return [];
}
