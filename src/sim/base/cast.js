// The recurring named people at the rear base (cast.json) and the paperwork (paperwork.json). Pure functions over the campaign state `d`; no DOM.
import { makeRng } from '../../core/rng.js';
import { addTrust, addStanding, addStress } from './meters.js';
import { addMorale } from '../rear.js';

export const hasCast = (pack) => !!(pack.cast && pack.cast.cast);
export const castList = (pack) => (hasCast(pack) ? pack.cast.cast : []);
export const castById = (pack, id) => castList(pack).find((c) => c.id === id);
export const metCount = (pack, d) => castList(pack).filter((c) => d.met && d.met[c.id]).length;
const nameOf = (c) => `${c.rank} ${c.name}`;
const band = (pack, d) => (d.meters.standing < pack.cast.lineBands.low ? 'low' : d.meters.standing >= pack.cast.lineBands.high ? 'high' : 'mid');

// Choices the cast add to a place: a free talk (which records the meeting) and, once met, a favor that needs standing.
export function castChoices(pack, d, pl) {
  const out = [];
  for (const id of pl.cast || []) {
    const c = castById(pack, id); if (!c) continue;
    const met = !!(d.met && d.met[id]);
    out.push({ id: 'talk_' + id, label: met ? `Talk to ${nameOf(c)} (${c.role})` : `Meet ${nameOf(c)} (${c.role})`, cost: 0, info: 'cast:' + id });
    if (met && c.favor) out.push({ id: 'favor_' + id, label: c.favor.label, cost: c.favor.cost, effects: c.favor.effects, intel: c.favor.intel, text: c.favor.text, minStanding: c.favor.minStanding, refuse: c.favor.refuse, labor: c.favor.labor, cooldown: c.favor.cooldown, again: c.favor.again, lift: c.favor.lift, intelMark: c.favor.intelMark, replacements: c.favor.replacements, watch: c.favor.watch, scene: 'favor', castId: id });
  }
  return out;
}
// Meet or talk: the first time is the introduction, after that a line that depends on the Lieutenant's standing with battalion.
export function talkLines(pack, d, id) {
  const c = castById(pack, id); if (!c) return [];
  d.met = d.met || {};
  const first = !d.met[id]; if (first) d.met[id] = { cal: d.cal };
  d.met[id].last = d.cal;
  const tag = first ? ` [you have met ${metCount(pack, d)} of ${castList(pack).length} people at the base]` : '';
  return [`${nameOf(c)}, ${c.role}.`, first ? c.intro + tag : c.lines[band(pack, d)]];
}
// the rear people who are met at arrival (company, platoon, supply, personnel)
export function meetAtArrival(pack, d) { d.met = d.met || {}; for (const id of ['first_sgt', 'pruitt']) if (castById(pack, id) && !d.met[id]) d.met[id] = { cal: d.cal, last: d.cal }; }

// ---- paperwork: fill in the blanks, the truth or a lie ----
export const hasPaper = (pack) => !!pack.paperwork;
export const formDef = (pack, id) => pack.paperwork[id];
// What the last patrol really did (set in campaign.apply). Options of a form can depend on it: `when` is a list like "enemyKIA>0,contact<1".
export const missionFacts = (d) => ({ kia: 0, down: 0, enemyKIA: 0, contact: 0, supportCalls: 0, ...(d.lastMission || {}) });
const factVal = (f, expr) => expr.split('+').reduce((a, k) => a + (Number.isFinite(+k) ? +k : f[k] || 0), 0);
export function optionShown(d, o) {
  if (!o.when) return true; const f = missionFacts(d);
  return o.when.split(',').every((c) => { const m = /^([\w+]+)(>=|<=|>|<|==)(-?[\d.]+)$/.exec(c.trim()); if (!m) return true; const v = factVal(f, m[1]), n = +m[3]; return m[2] === '>' ? v > n : m[2] === '<' ? v < n : m[2] === '>=' ? v >= n : m[2] === '<=' ? v <= n : v === n; });
}
const factText = (d, t) => { const f = missionFacts(d); return t.replace(/\{(\w+)\}/g, (x, k) => (f[k] !== undefined ? f[k] : x)); };
// the form as the player sees it: only the options that fit what happened, each keeping its original index `j`, with the facts filled in
export function formView(pack, d, id) {
  const F = formDef(pack, id);
  return { ...F, factsLine: F.facts ? factText(d, F.facts) : null, fields: F.fields.map((f) => ({ ...f, options: f.options.map((o, j) => ({ ...o, j, text: factText(d, o.text) })).filter((o) => optionShown(d, o)) })) };
}
const pickOf = (d, f, k) => { const o = f.options[k]; return o && optionShown(d, o) ? o : f.options.find((x) => optionShown(d, x)) || f.options[0]; };
export const a15Due = (d) => Object.entries(d.people).filter(([, p]) => p.status === 'active' && !p.lt && p.a15).map(([k, p]) => ({ key: k, p }));
export const lettersDue = (d) => Object.entries(d.people).filter(([, p]) => p.status === 'kia' && !p.lt && !p.lettered).map(([k, p]) => ({ key: k, p }));
export function fileForm(pack, d, id, picks, arg) {
  const F = formDef(pack, id), notes = [], fx = [];
  const sg = (x) => (x > 0 ? '+' : '') + (Math.round(x * 10) / 10);
  const t0 = d.meters.trust, s0 = d.meters.standing;
  if (id === 'morning') {
    let lies = 0, size = 0; const gain = { trust: 0, standing: F.truthGain.standing || 0 };
    F.fields.forEach((f, i) => { const o = pickOf(d, f, picks[i]); if (!o.truth) { lies++; size += o.size || 1; for (const [k, v] of Object.entries(o.gain || {})) gain[k] = (gain[k] || 0) + v; } });
    if (lies) { addStanding(pack, d, gain.standing - F.truthGain.standing); d.lies = d.lies || []; d.lies.push({ cal: d.cal, kind: id, size, n: lies }); }
    addTrust(pack, d, gain.trust || 0); addStanding(pack, d, F.truthGain.standing);
    if (d.meters.trust - t0) fx.push(`the men's trust ${sg(d.meters.trust - t0)}`);
    if (d.meters.standing - s0) fx.push(`battalion standing ${sg(d.meters.standing - s0)}`);
    return { text: lies ? `The report goes to the S-1 with ${lies} line${lies === 1 ? '' : 's'} that are not quite the truth. Nobody questions it today. If it is checked, you will hear.` : 'You fill in the report as it is. The first sergeant files it without comment.', fx };
  }
  if (id === 'letter') {
    const man = d.people[arg]; if (!man) return { text: 'There is nobody to write to.', fx };
    man.lettered = true; const E = F.effectBy, picked = [];
    F.fields.forEach((f, i) => { const o = pickOf(d, f, picks[i]); if (o.good) picked.push('good'); if (o.form) picked.push('form'); });
    const eff = picked.includes('good') ? E.good : picked.includes('form') ? E.form : E.default;
    addTrust(pack, d, eff.trust || 0);
    const lt = Object.values(d.people).find((p) => p.lt); if (lt && eff.stress) addStress(pack, lt, eff.stress);
    const mates = Object.entries(d.people).filter(([k, p]) => p.status === 'active' && !p.lt && k.split(':')[0] === arg.split(':')[0]).map(([, p]) => p);
    if (eff.morale) for (const p of mates) addMorale(pack, p, eff.morale);
    if (d.meters.trust - t0) fx.push(`the men's trust ${sg(d.meters.trust - t0)}`);
    if (lt && eff.stress) fx.push(`your stress ${sg(eff.stress)}`);
    if (eff.morale && mates.length) fx.push(`his squad's morale ${sg(eff.morale)}`);
    return { text: `You seal the letter to ${man.name}'s family. ${picked.includes('good') ? 'You wrote about the man, not the form.' : picked.includes('form') ? 'It reads like every other letter of its kind.' : 'It is short and plain.'}`, fx };
  }
  if (F.fields) { // generic fill-in form: some options are lies (logged, may be caught later)
    let lies = 0, size = 0; const gain = { trust: 0, standing: F.truthGain ? F.truthGain.standing || 0 : 0, morale: 0 };
    F.fields.forEach((f, i) => { const o = pickOf(d, f, picks[i]); if (!o.truth) { lies++; size += o.size || 1; for (const [k, v] of Object.entries(o.gain || {})) gain[k] = (gain[k] || 0) + v; } else for (const [k, v] of Object.entries(o.fx || {})) gain[k] = (gain[k] || 0) + v; });
    if (lies) { d.lies = d.lies || []; d.lies.push({ cal: d.cal, kind: id, size, n: lies }); }
    addTrust(pack, d, gain.trust || 0); addStanding(pack, d, gain.standing || 0);
    if (gain.morale) for (const p of Object.values(d.people)) if (p.status === 'active' && !p.lt) addMorale(pack, p, gain.morale);
    if (id === 'article15' && arg && d.people[arg]) { const m = d.people[arg]; m.a15 = false; m.a15Done = true; if (gain.manMorale) { addMorale(pack, m, gain.manMorale); fx.push(`${m.name}'s morale ${sg(gain.manMorale)}`); } }
    if (F.due) d[F.due] = 0; if (id === 'casualty') d.casDue = 0;
    if (d.meters.trust - t0) fx.push(`the men's trust ${sg(d.meters.trust - t0)}`);
    if (d.meters.standing - s0) fx.push(`battalion standing ${sg(d.meters.standing - s0)}`);
    if (gain.morale) fx.push(`platoon morale ${sg(gain.morale)}`);
    return { text: lies ? `You file it with ${lies} line${lies === 1 ? '' : 's'} that are not quite the truth. If it is checked against the record, you will hear.` : 'You write it as it was. The clerk files it.', fx };
  }
  return { text: '', fx };
}
// paperwork that has come due after a patrol (campaign.apply sets d.aarDue, d.casDue, d.awardDue)
export const dueChoices = (pack, d, pl) => (pl.id === 'orderly' || pl.id === 'cp' ? ['aar', 'casualty', 'award'].filter((k) => pack.paperwork && pack.paperwork[k] && d[pack.paperwork[k].due]).map((k) => ({ id: 'due_' + k, label: `${pack.paperwork[k].title}${k === 'casualty' ? ` (${d.casDue} hurt or killed)` : ''}`, cost: 1, form: k })) : []);
// reports left too long annoy battalion
export function dueDay(pack, d, notes) {
  if (!hasPaper(pack)) return;
  const F = pack.paperwork.aar; if (d.aarDue && d.cal - d.aarDue >= F.lateDays) { addStanding(pack, d, F.lateStanding); notes.push(`${F.lateText} [battalion standing ${F.lateStanding}]`); d.aarDue = 0; }
}
// each day, a logged lie may be checked. Returns note lines.
export function auditLies(pack, d) {
  const out = []; if (!hasPaper(pack) || !d.lies || !d.lies.length) return out;
  const rng = makeRng(((d.seed * 97 + d.cal * 31) >>> 0) || 1), keep = [];
  for (const l of d.lies) {
    const F = pack.paperwork[l.kind] || pack.paperwork.morning;
    const due = l.cal + 1 + ((l.n || 1) + (l.size || 1) + l.cal) % 4; // each lie is checked once, one to four days after it was filed
    if (d.cal < due) { keep.push(l); continue; }
    if (rng.chance(F.catchChance + F.perLie * l.size)) { addStanding(pack, d, F.caught.standing); addTrust(pack, d, F.caught.trust); out.push(`${F.caughtText} [battalion standing ${F.caught.standing}; the men's trust ${F.caught.trust}]`); }
  }
  d.lies = keep; return out;
}

// ---- the rear waiting list (base.json `waiting`): things to sort out before the company moves. Undone tasks cost something each day after the grace period.
export const waitingTasks = (pack) => (pack.base && pack.base.waiting ? pack.base.waiting.tasks : []);
export const waitingDone = (d, id) => !!(d.waitDone && d.waitDone[id]);
export const waitingOpen = (pack, d) => waitingTasks(pack).filter((t) => !waitingDone(d, t.id));
export const waitingChoices = (pack, d, pl) => waitingTasks(pack).filter((t) => t.place === pl.id && !waitingDone(d, t.id)).map((t) => ({ id: 'wait_' + t.id, label: t.label, cost: t.cost, effects: t.done, text: t.doneText, wait: t.id }));
export function waitingDay(pack, d, notes) {
  if (!d.arrivalCal) d.arrivalCal = 0;
  for (const t of waitingOpen(pack, d)) {
    if (d.cal - d.arrivalCal < t.grace) continue;
    const L = t.late || {};
    if (L.standing) addStanding(pack, d, L.standing);
    if (L.stress) { const lt = Object.values(d.people).find((p) => p.lt); if (lt) addStress(pack, lt, L.stress); }
    if (L.morale) for (const p of Object.values(d.people)) if (p.status === 'active' && !p.lt) addMorale(pack, p, L.morale);
    const lt = Array.isArray(t.lateText) ? t.lateText[makeRng(((d.seed * 53 + d.cal * 17 + t.id.length * 7) >>> 0) || 1).int(0, t.lateText.length - 1)] : t.lateText; // several variants, so the same line does not repeat day after day
    notes.push(`${lt} [${[L.stress && `your stress +${L.stress}`, L.standing && `battalion standing ${L.standing}`, L.morale && `platoon morale ${L.morale}`].filter(Boolean).join('; ')}]`);
  }
}

// Going out on the orientation patrol with errands undone: each undone one costs what its `orient` entry says. Returns the note lines.
export function orientDeparture(pack, d) {
  const out = [];
  for (const t of waitingOpen(pack, d)) {
    const O = t.orient; if (!O) continue;
    if (O.standing) addStanding(pack, d, O.standing);
    if (O.stress) { const lt = Object.values(d.people).find((p) => p.lt); if (lt) addStress(pack, lt, O.stress); }
    if (O.morale) for (const p of Object.values(d.people)) if (p.status === 'active' && !p.lt) addMorale(pack, p, O.morale);
    out.push(`${O.text} [${[O.stress && `your stress +${O.stress}`, O.standing && `battalion standing ${O.standing}`, O.morale && `platoon morale ${O.morale}`].filter(Boolean).join('; ')}]`);
  }
  return out;
}
