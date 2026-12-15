// The event engine (data: career_events.json). Eligibility, a weighted draw, choices with hinted odds, outcomes with effects, validation.
import { applyFx, describe } from './effects.js';
import { defs, hasStat } from './stats.js';

export const eventList = (pack) => pack.career_events.events;
export const eventById = (pack, id) => pack.career_events.events.find((e) => e.id === id) || null;

const condOk = (d, c) => {
  if (c.stat) { const v = d.stats[c.stat]; return (c.min === undefined || v >= c.min) && (c.max === undefined || v <= c.max); }
  if (c.flag) return !!d.flags[c.flag];
  if (c.flagNot) return !d.flags[c.flagNot];
  return true;
};
export function eligible(pack, d, e) {
  if (d.week < e.weeks[0] || d.week > e.weeks[1]) return false;
  if (e.where !== 'any' && e.where !== d.loc) return false;
  if (e.once && d.eventSeen[e.id]) return false;
  const cd = e.cooldown ?? 8; if (d.eventSeen[e.id] !== undefined && d.week - d.eventSeen[e.id] < cd) return false;
  return e.when.every((c) => condOk(d, c));
}

// draw up to one eligible event; returns the pending record or null
export function draw(pack, d, rng) {
  const pool = eventList(pack).filter((e) => eligible(pack, d, e));
  if (!pool.length) return null;
  const e = pool[rng.weighted(pool.map((x) => x.weight))];
  d.eventSeen[e.id] = d.week;
  return { id: e.id, title: e.title, text: e.text[rng.int(0, e.text.length - 1)], week: d.week };
}

// outcome weights for a choice right now (a stat can tip the first outcome)
export function outcomeWeights(pack, d, c) {
  const w = c.outcomes.map((o) => o.w);
  if (c.wStat) w[c.wStat.which] = Math.max(0.05, w[c.wStat.which] + c.wStat.per * ((d.stats[c.wStat.stat] ?? 50) - 50));
  return w;
}
export function choiceView(pack, d, c) { return { id: c.id, text: c.text, hint: c.hint }; }

// resolve a pending event with a choice. ctx as for applyFx. Returns { ok, text, changes, sev, line }
export function resolve(pack, d, pendingEv, choiceId, rng, ctx) {
  const e = eventById(pack, pendingEv.id), c = e && e.choices.find((x) => x.id === choiceId);
  if (!c) return { ok: false, text: 'No such choice.' };
  const o = c.outcomes[rng.weighted(outcomeWeights(pack, d, c))];
  const changes = applyFx(pack, d, o.fx, rng, ctx);
  if (o.flag) for (const [k, v] of Object.entries(o.flag)) { if (v) d.flags[k] = d.week; else delete d.flags[k]; }
  return { ok: true, text: o.text[rng.int(0, o.text.length - 1)], changes, sev: o.sev || 'notable', line: describe(pack, changes).join(', '), eventTitle: e.title };
}

// validation: every choice has outcomes with effects on real stats; several text variants; hints are words
const FX_SPECIAL = new Set(['money', 'flag', 'man']);
export function validateEvents(pack) {
  const errs = [], seen = new Set();
  for (const e of eventList(pack)) {
    if (seen.has(e.id)) errs.push(`${e.id}: duplicate id`); seen.add(e.id);
    if (!e.text || e.text.length < 3) errs.push(`${e.id}: needs at least 3 text variants`);
    if (!e.choices || e.choices.length < 2 || e.choices.length > 4) errs.push(`${e.id}: needs 2 to 4 choices`);
    for (const c of e.choices || []) {
      if (!c.hint || /\d/.test(c.hint)) errs.push(`${e.id}/${c.id}: hint must be a soft word`);
      if (!c.outcomes || !c.outcomes.length) errs.push(`${e.id}/${c.id}: no outcomes`);
      for (const o of c.outcomes || []) {
        if (!o.text || o.text.length < 2) errs.push(`${e.id}/${c.id}: outcome needs at least 2 text variants`);
        const keys = Object.keys(o.fx || {}).filter((k) => !FX_SPECIAL.has(k) || k === 'money');
        if (!Object.keys(o.fx || {}).length && !o.flag) errs.push(`${e.id}/${c.id}: outcome with no effect`);
        for (const k of Object.keys(o.fx || {})) if (!FX_SPECIAL.has(k) && !hasStat(pack, k)) errs.push(`${e.id}/${c.id}: unknown stat ${k}`);
        if (o.w === undefined || o.w <= 0) errs.push(`${e.id}/${c.id}: outcome weight`);
        void keys;
      }
    }
    for (const w of e.when || []) if (w.stat && !hasStat(pack, w.stat)) errs.push(`${e.id}: condition on unknown stat ${w.stat}`);
  }
  void defs;
  return errs;
}
