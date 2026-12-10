// Event cards (data: cards.json). A card is drawn at the start of a day, may name a man, and either applies a small effect at once
// (flavor) or waits in the in-tray for a decision. A card that is ignored when the day ends applies its `ignore` effect.
// Pure functions over the campaign state `d`; no DOM. Seeded from the campaign seed and day.
import { makeRng } from '../../core/rng.js';
import { addTrust, addStanding, addStress, trustOf, stressOf } from './meters.js';
import { addMorale, moraleOf } from '../rear.js';
import { hasPersonality } from '../personality.js';
import { defenseOf, queueLabor } from './fbuild.js';
import { returnDays } from './personnel.js';

export const hasCards = (pack) => !!pack.cards;
const label = (p) => `${p.rank ? p.rank + ' ' : ''}${p.name}`;
const activeMen = (d) => Object.entries(d.people).filter(([, p]) => p.status === 'active' && !p.lt);

// does the man fit what the card wants?
function manFits(pack, d, p, who) {
  if (!who || who === 'any') return true;
  if (who === 'green') return p.exp === 'green';
  if (who === 'veteran') return p.exp === 'veteran';
  if (who === 'stressed') return stressOf(pack, p) >= 30;
  if (who === 'shorttimer') return p.dep !== undefined && p.dep - d.cal <= pack.tour.shortTimerDays;
  if (who === 'replacement') return !!p.replacement && d.cal - (p.arrivedCal ?? -99) <= 12;
  if (who.startsWith('trait:')) return (p.traits || []).includes(who.slice(6));
  return false;
}
// the state the `when` conditions are read against
export function eventState(pack, d) {
  const men = activeMen(d), mor = men.length ? men.reduce((a, [, p]) => a + moraleOf(pack, p), 0) / men.length : 0;
  return { cal: d.cal, loc: d.loc === 'rear' ? 'rear' : 'firebase', trust: d.meters.trust, standing: d.meters.standing, morale: mor, greens: men.filter(([, p]) => p.exp === 'green').length, defense: d.fb ? defenseOf(pack, d.fb) : 0, contactDays: d.lastContact ? d.cal - d.lastContact.cal : 99, taskOpen: !!d.pending, short: men.length < 24 };
}
function eligible(pack, d, c, S, rng) {
  if (c.where && !c.where.includes(S.loc)) return false;
  const w = c.when || {};
  if (w.dayMin !== undefined && S.cal < w.dayMin) return false; if (w.dayMax !== undefined && S.cal > w.dayMax) return false;
  if (w.trustMax !== undefined && S.trust > w.trustMax) return false; if (w.trustMin !== undefined && S.trust < w.trustMin) return false;
  if (w.standingMax !== undefined && S.standing > w.standingMax) return false; if (w.standingMin !== undefined && S.standing < w.standingMin) return false;
  if (w.moraleMax !== undefined && S.morale > w.moraleMax) return false; if (w.moraleMin !== undefined && S.morale < w.moraleMin) return false;
  if (w.taskOpen !== undefined && !!w.taskOpen !== S.taskOpen) return false;
  if (w.minGreen !== undefined && S.greens < w.minGreen) return false; if (w.defenseMax !== undefined && S.defense > w.defenseMax) return false;
  if (w.contactWithin !== undefined && S.contactDays > w.contactWithin) return false; if (w.quietFor !== undefined && S.contactDays < w.quietFor) return false;
  if (w.flag && !(d.evFlags && d.evFlags[w.flag] >= d.cal)) return false; if (w.notFlag && d.evFlags && d.evFlags[w.notFlag] >= d.cal) return false;
  const last = d.cardLast && d.cardLast[c.id]; if (last !== undefined && (c.once || d.cal - last < (c.cooldown ?? 10))) return false;
  if (c.who && !activeMen(d).some(([, p]) => manFits(pack, d, p, c.who))) return false;
  return true;
}
const fill = (t, man) => (man ? t.replace(/\{man\}/g, man.name).replace(/\{full\}/g, label(man)) : t);

// Apply an effects block. `man` is the person the card names (or null). Returns note lines.
export function applyEffects(pack, d, E, man, rng) {
  const notes = [];
  if (!E) return notes;
  if (E.trust) addTrust(pack, d, E.trust);
  if (E.standing) addStanding(pack, d, E.standing);
  const lt = Object.values(d.people).find((p) => p.lt);
  if (E.ltStress && lt) addStress(pack, lt, E.ltStress);
  if (E.morale) for (const [, p] of activeMen(d)) addMorale(pack, p, E.morale);
  if (E.stressAll) for (const [, p] of activeMen(d)) addStress(pack, p, E.stressAll);
  if (man) { if (E.manMorale) addMorale(pack, man, E.manMorale); if (E.manStress) addStress(pack, man, E.manStress); if (E.manExp && man.exp === 'green') man.exp = 'seasoned'; }
  if (E.supply && d.stock) for (const [k, n] of Object.entries(E.supply)) { if (k in d.stock) { const cap = pack.supply.items[k].cap; d.stock[k] = Math.max(0, Math.min(cap, d.stock[k] + n)); } }
  if (E.flag) { d.evFlags = d.evFlags || {}; for (const [k, days] of Object.entries(E.flag)) d.evFlags[k] = d.cal + days; }
  if (E.drill) for (const [, p] of activeMen(d)) p.drill = Math.min(pack.rear.drill.max, (p.drill || 0) + E.drill);
  if (E.labor) notes.push(...queueLabor(pack, d, E.labor));
  if (E.hurtMan && man) { man.status = 'recovering'; man.returnCal = d.cal + (E.hurtMan === true ? returnDays(pack, rng, [{ sev: 'light' }]) : E.hurtMan); notes.push(`${label(man)} is hurt and goes to the aid station.`); }
  return notes;
}

// Draw today's card (call when a new day starts). Returns a flavor note or null; a decision card is added to d.cards.open.
export function drawCard(pack, d) {
  if (!hasCards(pack)) return null;
  d.cards = d.cards || { open: [] }; d.cardLast = d.cardLast || {};
  const rng = makeRng(((d.seed * 109 + d.cal * 991 + 7) >>> 0) || 1), C = pack.cards;
  if (d.cards.open.length >= C.maxOpen || !rng.chance(C.perDay)) return null;
  const S = eventState(pack, d), pool = C.cards.filter((c) => eligible(pack, d, c, S, rng));
  if (!pool.length) return null;
  const c = pool[rng.weighted(pool.map((x) => x.weight ?? 1))];
  d.cardLast[c.id] = d.cal;
  const who = c.who ? rng.pick(activeMen(d).filter(([, p]) => manFits(pack, d, p, c.who))) : null;
  const slot = who ? who[0] : null, man = who ? who[1] : null;
  if (!c.choices || !c.choices.length) { // flavor: it just happens
    const notes = applyEffects(pack, d, c.effects, man, rng);
    d.unread = (d.unread || 0) + 1; (d.cardNotes = d.cardNotes || []).unshift({ cal: d.cal, title: c.title, text: fill(c.text, man) + (notes.length ? ' ' + notes.join(' ') : '') }); d.cardNotes.length = Math.min(d.cardNotes.length, 8);
    return fill(c.text, man);
  }
  d.cards.open.push({ id: c.id, cal: d.cal, slot, until: d.cal + (c.days ?? C.defaultDays) });
  return null;
}
export const cardDef = (pack, id) => pack.cards.cards.find((c) => c.id === id);
export const openCards = (pack, d) => ((d.cards && d.cards.open) || []).map((o) => ({ ...o, def: cardDef(pack, o.id), man: o.slot ? d.people[o.slot] : null })).filter((o) => o.def);
export const cardText = (pack, o) => fill(o.def.text, o.man);
export const choiceText = (c, man) => fill(c.label, man);

// The player answers a card. Returns { text, notes }.
export function answerCard(pack, d, index, choiceIdx) {
  const o = d.cards.open[index]; if (!o) return null;
  const def = cardDef(pack, o.id), ch = def.choices[choiceIdx], man = o.slot ? d.people[o.slot] : null;
  const rng = makeRng(((d.seed * 131 + d.cal * 7 + index) >>> 0) || 1);
  const notes = applyEffects(pack, d, ch.effects, man, rng);
  d.cards.open.splice(index, 1); d.unread = Math.max(0, (d.unread || 0) - 1);
  return { text: fill(ch.text, man), notes };
}
// At the end of a day: cards still open past their deadline apply their ignore effect. Returns note lines.
export function expireCards(pack, d) {
  const notes = []; if (!d.cards) return notes;
  const keep = [], rng = makeRng(((d.seed * 31 + d.cal * 5) >>> 0) || 1);
  for (const o of d.cards.open) {
    if (o.until > d.cal) { keep.push(o); continue; }
    const def = cardDef(pack, o.id); if (!def) continue; const man = o.slot ? d.people[o.slot] : null;
    notes.push(fill(def.ignoreText || pack.cards.defaultIgnoreText, man), ...applyEffects(pack, d, def.ignore || pack.cards.defaultIgnore, man, rng));
  }
  d.cards.open = keep; return notes;
}
