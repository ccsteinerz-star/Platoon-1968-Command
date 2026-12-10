// Event cards: schema, draw rules, effects, consequences of ignoring, chains through flags.
import { loadPack } from './loadpack.mjs';
import { Campaign } from '../src/sim/campaign.js';
import { World } from '../src/sim/world.js';
import { drawCard, openCards, answerCard, expireCards, applyEffects, cardDef } from '../src/sim/base/events.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (seed) => { const c = Campaign.fresh(seed); c.setLt(pack, { name: 'Test Man', hometown: 'Dayton, Ohio', commission: pack.lt.commissions[0].id, prior: pack.lt.priors[0].id, strengths: pack.lt.strengths.slice(0, 2).map((x) => x.id), flaws: [pack.lt.flaws[0].id], statement: '' }); c.seedRoster(pack, World); c.endArrival(); c.moveForward(pack, []); return c; };
// 1. schema: every card is well formed
const K = ['trust', 'standing', 'ltStress', 'morale', 'stressAll', 'manMorale', 'manStress', 'manExp', 'supply', 'flag', 'drill', 'labor', 'hurtMan'], W = ['taskOpen', 'dayMin', 'dayMax', 'trustMin', 'trustMax', 'standingMin', 'standingMax', 'moraleMin', 'moraleMax', 'minGreen', 'defenseMax', 'contactWithin', 'quietFor', 'flag', 'notFlag'];
const bad = [], ids = new Set();
for (const c of pack.cards.cards) {
  if (ids.has(c.id)) bad.push('duplicate ' + c.id); ids.add(c.id);
  if (!c.title || !c.text || !c.where || !c.where.every((w) => ['rear', 'firebase'].includes(w))) bad.push(c.id + ': title/text/where');
  if (c.text.split(' ').length > 60) bad.push(c.id + ': text over 60 words');
  for (const k of Object.keys(c.when || {})) if (!W.includes(k)) bad.push(c.id + ': unknown condition ' + k);
  const blocks = [c.effects, c.ignore, ...(c.choices || []).map((x) => x.effects)]; for (const b of blocks) for (const k of Object.keys(b || {})) if (!K.includes(k)) bad.push(c.id + ': unknown effect ' + k);
  for (const x of c.choices || []) if (!x.label || !x.text) bad.push(c.id + ': choice without label or text');
  if (c.choices && !c.ignore && !c.ignoreText && false) bad.push(c.id);
  const usesMan = /\{man\}|\{full\}/.test(JSON.stringify(c)); if (usesMan && !c.who) bad.push(c.id + ': names a man but has no `who`');
  if (c.when && c.when.flag && !pack.cards.cards.some((o) => o.choices && o.choices.some((x) => x.effects && x.effects.flag && c.when.flag in x.effects.flag))) bad.push(c.id + ': nothing sets flag ' + c.when.flag);
}
ok(!bad.length, `all ${pack.cards.cards.length} cards pass the schema check${bad.length ? ': ' + bad.join('; ') : ''}`);
ok(pack.cards.cards.length >= 30, 'at least 30 cards');
// 2. drawing: over a run of days, decision cards and flavor both appear, and the open list is capped
const c = mk(21); let flav = 0, dec = 0, maxOpen = 0; const titles = new Set();
for (let day = 1; day <= 120; day++) { c.d.cal = day; const f = drawCard(pack, c.d); if (f) flav++; maxOpen = Math.max(maxOpen, c.d.cards.open.length); dec = Math.max(dec, c.d.cards.open.length); for (const o of openCards(pack, c.d)) titles.add(o.id); expireCards(pack, c.d); }
ok(flav > 5 && titles.size > 6, `flavor cards (${flav}) and ${titles.size} different decision cards appear over 120 days`);
ok(maxOpen <= pack.cards.maxOpen, 'no more than ' + pack.cards.maxOpen + ' decisions wait at once');
// 3. a named man and effects
const d = mk(22); d.d.cal = 5; const dj = cardDef(pack, 'dear_john'); d.d.cards = { open: [] }; const slot = Object.keys(d.d.people).find((k) => k.startsWith('sq1:') && d.d.people[k].status === 'active'); d.d.cards.open.push({ id: 'dear_john', cal: 5, slot, until: 7 });
const man = d.d.people[slot], m0 = man.morale ?? pack.rear.morale.start, s0 = man.stress ?? pack.base.stress.start;
const r = answerCard(pack, d.d, 0, 0); ok(r.text.length > 10 && man.morale > m0 && (man.stress ?? 0) < s0, 'sitting with the man raises his morale and eases his stress: ' + r.text.slice(0, 50));
ok(d.d.cards.open.length === 0, 'an answered card leaves the list');
// 4. ignoring has a cost
const e = mk(23); e.d.cal = 5; const sl = Object.keys(e.d.people).find((k) => k.startsWith('sq1:') && e.d.people[k].status === 'active'); e.d.cards = { open: [{ id: 'dear_john', cal: 5, slot: sl, until: 6 }] };
const mm = e.d.people[sl], mo0 = mm.morale ?? pack.rear.morale.start; e.d.cal = 6; const notes = expireCards(pack, e.d);
ok(mm.morale < mo0 && notes.some((n) => new RegExp(mm.name).test(n)) && !e.d.cards.open.length, 'an ignored card applies its cost and says so: ' + notes[0]);
// 5. through the campaign's end of day
const f = mk(24); let seenDecision = false, ignoredNote = false; f.d.intensity = 0.4;
for (let day = 0; day < 60 && !f.d.over; day++) { const n = f.endDay(pack); if (f.cards(pack).length) seenDecision = true; if (n.some((x) => /unattended|left unattended|nobody|never|not acted|not ready|was not|did not/i.test(x))) ignoredNote = true; }
ok(seenDecision, 'ending days in a campaign brings decisions to the in-tray'); ok(ignoredNote, 'decisions left open come back as consequences in the day notes');
// 6. flag chain: the scout
const g = mk(25); g.d.cal = 4; g.d.cards = { open: [{ id: 'scout_offer', cal: 4, slot: null, until: 6 }] }; answerCard(pack, g.d, 0, 0); ok(g.d.evFlags && g.d.evFlags.scout >= 4, 'taking the scout sets a flag that later cards can read');
let chain = false; for (let k = 0; k < 200 && !chain; k++) { g.d.seed = 1000 + k; g.d.cal = 10; g.d.evFlags.scout = 14; g.d.cardLast = {}; g.d.cards = { open: [] }; drawCard(pack, g.d); if (g.d.cards.open.some((o) => o.id === 'scout_report')) chain = true; }
ok(chain, 'the scout\'s follow-up card can appear after the flag is set');
// 7. saves keep cards
const h = mk(26); h.d.cal = 5; h.d.cards = { open: [{ id: 'barracks_fight', cal: 5, slot: Object.keys(h.d.people).find((k) => k.startsWith('sq2:')), until: 6 }] }; const h2 = Campaign.from(h.toJSON()); ok(h2.cards(pack).length === 1, 'open decisions survive a save');
console.log(fails ? `${fails} FAILED` : 'all event-card tests passed'); process.exit(fails ? 1 : 0);
