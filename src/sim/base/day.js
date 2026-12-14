// The base day (base.json `days` and `places`): three blocks, a tasking that is not offered every day, and the places the
// Lieutenant can spend a block at. Pure functions over the campaign state `d`; no DOM. Free choices (cost 0) use no block.
import { topMemory } from './memories.js';
import { makeRng } from '../../core/rng.js';
import { addTrust, addStanding, addStress, stressOf, symptomOf } from './meters.js';
import { addMorale } from '../rear.js';
import { dateOf, areaMood } from '../company.js';
import { perimeterReport, queueLabor } from './fbuild.js';
import { castChoices, talkLines, lettersDue, a15Due, waitingChoices, dueChoices } from './cast.js';

export const hasDays = (pack) => !!(pack.base && pack.base.days);
const clamp = (x) => Math.max(0, Math.min(100, x));
// where the platoon is: 'rear' (battalion base camp) or 'firebase'. Packs without locations (and old saves) are always at the firebase.
export const locOf = (pack, d) => (pack.locations && d.loc) || 'firebase';
export const placesFor = (pack, d) => { const L = pack.locations && pack.locations[locOf(pack, d)]; return L ? L.places.map((id) => pack.base.places.find((p) => p.id === id)).filter(Boolean) : pack.base.places; };

// Make sure d.dayState describes today (d.cal). A new day may open a tasking; one that is open stays open until it is done.
export function ensureDay(pack, d) {
  if (!hasDays(pack)) return null;
  const D = pack.base.days;
  if (!d.dayState || d.dayState.cal !== d.cal) {
    d.dayState = { cal: d.cal, used: 0, did: {}, flags: {} };
    if (!d.pending && locOf(pack, d) === 'firebase' && !(d.noTaskUntil > d.cal)) {
      const rng = makeRng(((d.seed * 131 + d.cal * 7907) >>> 0) || 1), inten = d.intensity ?? (pack.company ? pack.company.intensity.start : 0.4);
      if (d.lastTaskCal === undefined || d.cal - d.lastTaskCal >= D.maxGap || rng.chance(D.taskChance + D.taskIntensity * inten)) d.pending = true;
    }
  }
  return d.dayState;
}
export const blocksLeft = (pack, d) => { const s = ensureDay(pack, d); return s ? Math.max(0, pack.base.days.blocks - s.used) : 0; };
export const blockName = (pack, d) => { const s = ensureDay(pack, d), n = pack.base.days.blockNames; return s && s.used < n.length ? n[s.used] : 'Night'; };
// the orientation patrol (base.json `orientation`): offered at the rear from day `fromDay`, once, after the arrival is over
export const orientOpen = (pack, d) => !!(hasDays(pack) && pack.base.orientation && locOf(pack, d) === 'rear' && !d.arrival && d.orient !== 'done' && d.cal >= pack.base.orientation.fromDay);
export const taskOpen = (pack, d) => (hasDays(pack) ? (ensureDay(pack, d), (!!d.pending && locOf(pack, d) === 'firebase') || orientOpen(pack, d)) : true);
export const canGoOut = (pack, d) => !hasDays(pack) || (taskOpen(pack, d) && blocksLeft(pack, d) >= pack.base.days.missionBlocks && (locOf(pack, d) === 'firebase' || orientOpen(pack, d)));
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
// a place's choices: its own, plus the people who are there and any letters waiting to be written
export const choicesOf = (pack, d, pl) => [...pl.choices, ...castChoices(pack, d, pl), ...(locOf(pack, d) === 'rear' ? waitingChoices(pack, d, pl) : []), ...dueChoices(pack, d, pl), ...(pl.id === 'orderly' ? a15Due(d).map(({ key, p }) => ({ id: 'a15_' + key, label: `Article 15 for ${p.rank ? p.rank + ' ' : ''}${p.name}`, cost: 1, form: 'article15', arg: key })) : []), ...(pl.id === 'orderly' || pl.id === 'cp' ? lettersDue(d).map(({ key, p }) => ({ id: 'letter_' + key, label: `Write to the family of ${p.rank ? p.rank + ' ' : ''}${p.name}`, cost: 1, form: 'letter', arg: key })) : [])];
export const choiceState = (pack, d, ch, placeId) => {
  const s = ensureDay(pack, d);
  if (s.did[placeId + ':' + ch.id]) return 'done';
  if (ch.cost > blocksLeft(pack, d)) return 'noblock';
  return 'ok';
};

export function kitWord(pack, d) { const W = pack.base.welfare, k = d.kit ?? W.kitStart; return (W.words.find(([min]) => k >= min) || W.words[W.words.length - 1])[1]; }
// Morale gifts have limits: a man only takes so much comfort in a few days, and nothing cheers a platoon that just buried someone.
function welfareGain(pack, d, p, gain, grief) {
  const CD = pack.base.welfare || {}, cap = CD.cap ?? 6, win = CD.window ?? 4, w = p.welfare && d.cal - p.welfare.cal < win ? p.welfare.v * (1 - (d.cal - p.welfare.cal) / win) : 0;
  const g = Math.max(0, Math.min(gain * (grief ? (CD.griefMult ?? 0.3) : 1), cap - w));
  p.welfare = { v: w + g, cal: d.cal }; return g;
}
// Do one place choice. Returns { ok, text } (text is the line the player reads). Nothing is spent on a refusal.
export function visitPlace(pack, d, placeId, choiceId, arg, override) {
  const s = ensureDay(pack, d), pl = placeById(pack, placeId); let ch = pl && choicesOf(pack, d, pl).find((c) => c.id === choiceId);
  if (ch && override) { ch = { ...ch, effects: override.effects || {}, text: override.text, wait: override.done === false ? undefined : ch.wait }; if (ch.castId && !override.special) ch = { ...ch, lift: 0, intelMark: null, replacements: 0, watch: false, labor: null, intel: false }; } // a skill-check outcome replaces the plain result
  if (pl && !placesFor(pack, d).some((x) => x.id === placeId)) return { ok: false, text: 'You are not there.' };
  if (!ch || ch.info || ch.form) return { ok: false, text: 'Nothing to do there.' };
  const st = choiceState(pack, d, ch, placeId);
  if (st === 'done') return { ok: false, text: 'You have already done that today.' };
  if (st === 'noblock') return { ok: false, text: 'There is not enough of the day left.' };
  if (ch.minStanding !== undefined && d.meters.standing < ch.minStanding) return { ok: false, text: ch.refuse || 'Not today.' };
  const E = { ...(ch.effects || {}) }, who = E.to ? targets(pack, d, E.to, arg) : [];
  const CD = pack.base.welfare || {};
  if (ch.castId) { // a favor is a favor: it can be asked once in a while, and it costs the Lieutenant standing
    const last = d.favorLast && d.favorLast[ch.castId], cdDays = ch.cooldown ?? CD.favorCooldown ?? 6;
    if (last !== undefined && d.cal - last < cdDays) return { ok: false, text: (ch.again || 'He already did what he could for you. Come back in a few days.') + ` [again in ${cdDays - (d.cal - last)} day${cdDays - (d.cal - last) === 1 ? '' : 's'}]` };
  }
  if (E.to && !who.length) return { ok: false, text: E.to === 'recovering' ? 'Nobody from your platoon is in the aid station.' : 'There is nobody there to do that for.' };
  if (ch.castId) { (d.favorLast = d.favorLast || {})[ch.castId] = d.cal; if (CD.favorStanding) addStanding(pack, d, -CD.favorStanding); }
  let laborNote = ''; if (ch.labor && d.fb) { const n = queueLabor(pack, d, ch.labor); if (n.length) laborNote = ' ' + n.join(' '); } else if (ch.labor) laborNote = ' The truck will be waiting at the firebase.';
  if (E.kit) d.kit = Math.min(100, (d.kit ?? CD.kitStart ?? 70) + E.kit);
  s.used += ch.cost; s.did[placeId + ':' + ch.id] = 1;
  if (ch.wait) (d.waitDone = d.waitDone || {})[ch.wait] = { cal: d.cal };
  const t0 = d.meters.trust, s0 = d.meters.standing, mor0 = who.map((p) => p.morale ?? (pack.rear ? pack.rear.morale.start : 0)), str0 = who.map((p) => stressOf(pack, p));
  if (E.trust) addTrust(pack, d, E.trust);
  if (E.standing) addStanding(pack, d, E.standing);
  const grief = Object.values(d.people).some((q) => q.status === 'kia' && q.diedCal !== undefined && d.cal - q.diedCal < (CD.griefDays || 3));
  for (const p of who) { if (E.stress) addStress(pack, p, E.stress); if (E.morale && pack.rear) addMorale(pack, p, E.morale > 0 ? welfareGain(pack, d, p, E.morale, grief) : E.morale); }
  if (ch.flag) { s.flags[ch.flag[0]] = ch.flag[1]; (d.flags = d.flags || {})[ch.flag[0]] = { v: ch.flag[1], cal: d.cal }; }
  const squad = (pack.base.days.squadNames || {})[arg] || '';
  let extra = '';
  const R = pack.base.radio;
  if (R && ch.cost && locOf(pack, d) === 'firebase' && d.coForward && !d.pending && blocksLeft(pack, d) >= pack.base.days.missionBlocks) { // the company commander is forward: new tasking can come over the radio in the middle of the day
    const rr = makeRng(((d.seed * 61 + d.cal * 811 + s.used * 17) >>> 0) || 1);
    if (rr.chance(R.chance + R.heatScale * R.chance * (d.intensity ?? 0.4))) { d.pending = true; extra = ' ' + R.text.replace('{callsign}', pack.company.commander.platoonCallsign).replace('{co_rank}', pack.company.commander.rank).replace('{co_name}', pack.company.commander.name); d.radioDay = d.cal; }
  }
  // what it changed, in plain numbers (the purpose rule: nothing happens silently)
  const fx = [], sg = (x) => (x > 0 ? '+' : '') + (Math.round(x * 10) / 10);
  if (Math.abs(d.meters.trust - t0) >= 0.05) fx.push(`the men's trust ${sg(d.meters.trust - t0)}`);
  if (Math.abs(d.meters.standing - s0) >= 0.05) fx.push(`battalion standing ${sg(d.meters.standing - s0)}`);
  if (E.kit) fx.push(`dry kit ${sg(E.kit)} (now ${kitWord(pack, d)})`);
  if (who.length && E.morale) { const dm = who.reduce((a, p, i) => a + ((p.morale ?? 0) - mor0[i]), 0) / who.length; if (Math.abs(dm) >= 0.05) fx.push(`morale of ${who.length === 1 ? 'the man' : who.length + ' men'} ${sg(dm)}`); }
  if (who.length && E.stress) { const ds = who.reduce((a, p, i) => a + (stressOf(pack, p) - str0[i]), 0) / who.length; if (Math.abs(ds) >= 0.05) fx.push(`${who[0].lt ? 'your stress' : 'stress'} ${sg(ds)}`); }
  if (ch.report === 'wire') extra += ' ' + perimeterReport(pack, d).join(' ');
  if (ch.lift) { d.liftEarly = ch.lift; extra += ' [your next helicopter pickup comes in earlier]'; }
  if (ch.intelMark) { d.intelMark = { ...ch.intelMark, cal: d.cal }; extra += ' [a mark will be on your map at the start of your next patrol]'; }
  if (ch.replacements) { d.replPush = d.cal + ch.replacements; extra += ` [a replacement is likely within ${ch.replacements} days if there is an empty slot]`; }
  if (ch.watch) { const w = targets(pack, d, 'worst')[0]; if (w) extra += ` "Keep an eye on ${w.rank ? w.rank + ' ' : ''}${w.name}," he says. "${stressOf(pack, w) >= 50 ? 'He is close to the edge.' : 'He is carrying more than he shows.'}"`; }
  if (ch.intel) { const mood = areaMood(d.intensity ?? 0.4), lc = d.lastContact ? d.cal - d.lastContact.cal : null; extra += ` The area is ${mood}${lc !== null ? `; the last contact was ${lc === 0 ? 'today' : lc + ' day' + (lc === 1 ? '' : 's') + ' ago'}` : '; nothing has been reported lately'}.`; }
  return { ok: true, fx, text: (ch.text || '').replace('{who}', who[0] ? `${who[0].rank ? who[0].rank + ' ' : ''}${who[0].name}` : '').replace('{squad}', squad) + laborNote + extra + (fx.length ? ` [${fx.join('; ')}]` : '') };
}

// Free information choices: lines of plain text.
export function infoLines(pack, d, kind, task) {
  if (kind.startsWith('cast:')) return talkLines(pack, d, kind.slice(5));
  if (kind === 'tasking') return task ? [`${task.order || task.title}`, `Tasking: ${task.title}.`] : ['Nothing on the board.'];
  if (kind === 'symptoms') {
    const l = active(d).map(([, p]) => ({ p, s: symptomOf(pack, p) })).filter((x) => x.s && !x.p.lt).sort((a, b) => stressOf(pack, b.p) - stressOf(pack, a.p)).slice(0, 5);
    return l.length ? ['The medic tells you who worries him:', ...l.map((x) => `${x.p.rank ? x.p.rank + ' ' : ''}${x.p.name} (${x.p.role}): ${x.s.text}`)] : ['The medic says nobody is giving him cause to worry.'];
  }
  if (kind === 'mail') {
    const M = pack.base.mail, rr = makeRng(((d.seed * 29 + d.cal * 131) >>> 0) || 1);
    const men = active(d).map(([, p]) => p).filter((p) => !p.lt), T = pack.base.mailMen;
    if (T && men.length && rr.chance(0.7)) { const out = []; for (let i = 0; i < Math.min(2, men.length); i++) { const p = men.splice(rr.int(0, men.length - 1), 1)[0]; out.push(rr.pick(T).replace('{rank}', p.rank || '').replace('{name}', p.name).replace('{town}', (p.bio && p.bio.town) || p.town || 'home').replace('  ', ' ').trim()); } out.push(M[rr.int(0, M.length - 1)]); return out; }
    return [M[rr.int(0, M.length - 1)]];
  }
  if (kind === 'board') {
    const P = Object.values(d.people), out = [];
    const dead = P.filter((p) => p.status === 'kia'), rec = P.filter((p) => p.status === 'recovering'), short = P.filter((p) => p.status === 'active' && p.dep !== undefined && p.dep - d.cal <= pack.tour.shortTimerDays && !p.lt);
    out.push(`${P.filter((p) => p.status === 'active').length} fit for duty, ${rec.length} in the aid station, ${dead.length} killed.`);
    for (const p of dead.slice(-6)) out.push(`Killed: ${p.rank ? p.rank + ' ' : ''}${p.name}, ${dateOf(pack, p.diedCal ?? d.cal)}${p.diedWhere ? ', ' + p.diedWhere : ''}.${topMemory(p) ? ' He ' + topMemory(p).text + '.' : ''}`);
    for (const p of rec) out.push(`Aid station: ${p.rank ? p.rank + ' ' : ''}${p.name}.`);
    if (short.length) out.push(`Short: ${short.map((p) => `${p.name} (${p.dep - d.cal} days)`).join(', ')}.`);
    return out;
  }
  return [];
}
