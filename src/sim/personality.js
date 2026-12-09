// Soldier personalities. No DOM. A man's traits are a pure function of (campaign seed, name, slot): no rng stream is consumed,
// so single missions stay exactly as they were and a campaign man is always the same man. Data: personality.json.
import { makeRng } from '../core/rng.js';

export const hasPersonality = (pack) => !!pack.personality;
const hash = (s) => { let h = 11; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0; return h; };

export function profileFor(pack, seed, name, slot) {
  const P = pack.personality, r = makeRng((((seed || 1) * 2654435761 + hash(name + '|' + slot)) >>> 0) || 1);
  const ids = Object.keys(P.traits), traits = [];
  const bad = (id) => P.excludes.some(([a, b]) => (a === id && traits.includes(b)) || (b === id && traits.includes(a)));
  for (const ch of P.chance) {
    if (!r.chance(ch)) continue;
    for (let tries = 0; tries < 8; tries++) { const id = ids[r.weighted(ids.map((i) => P.traits[i].weight))]; if (!traits.includes(id) && !bad(id)) { traits.push(id); break; } }
  }
  return { traits, age: r.int(P.ageRange[0], P.ageRange[1]), town: P.towns[r.int(0, P.towns.length - 1)], nick: r.chance(P.nicknameChance) ? P.nicknames[r.int(0, P.nicknames.length - 1)] : null };
}
// product of one numeric effect over a man's traits (1 if none)
export const mult = (pack, traits, key) => (traits || []).reduce((a, id) => a * (pack.personality.traits[id][key] ?? 1), 1);
export const sum = (pack, traits, key) => (traits || []).reduce((a, id) => a + (pack.personality.traits[id][key] ?? 0), 0);
export const has = (pack, traits, key) => (traits || []).some((id) => pack.personality.traits[id][key]);
export const traitNames = (pack, traits) => (traits || []).map((id) => pack.personality.traits[id].name);
export const traitTexts = (pack, traits) => (traits || []).map((id) => pack.personality.traits[id].text);
