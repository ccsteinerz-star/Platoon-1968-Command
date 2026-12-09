// Creating the Lieutenant. No DOM. The player builds him from scratch every campaign (data: lt.json).
// A trait's numeric keys are read by `fx` (sum) and `mul` (product); the likes/dislikes lists steer how individual men take to him.
export const hasLt = (pack) => !!pack.lt;

const find = (list, id) => list.find((x) => x.id === id);

// spec: { name, hometown, commission, prior, statement, strengths: [ids], flaws: [ids] }
// Returns { ok, errors, spec } (a cleaned copy) so the UI can show what is wrong.
export function validate(pack, spec) {
  const L = pack.lt, errors = [];
  const name = String(spec.name || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  if (name.length < 2) errors.push('Give the Lieutenant a name.');
  if (!find(L.commissions, spec.commission)) errors.push('Choose how you were commissioned.');
  if (!find(L.priors, spec.prior)) errors.push('Choose your prior service.');
  const st = [...new Set(spec.strengths || [])], fl = [...new Set(spec.flaws || [])];
  if (st.length !== L.pick.strengths || !st.every((i) => find(L.strengths, i))) errors.push(`Choose exactly ${L.pick.strengths} strengths.`);
  if (fl.length !== L.pick.flaws || !fl.every((i) => find(L.flaws, i))) errors.push(`Choose exactly ${L.pick.flaws} flaw${L.pick.flaws === 1 ? '' : 's'}.`);
  const clean = { name, hometown: String(spec.hometown || '').trim().slice(0, 40) || 'Unknown', commission: spec.commission, prior: spec.prior, statement: String(spec.statement || '').trim().slice(0, 140), strengths: st, flaws: fl };
  return { ok: !errors.length, errors, spec: clean };
}

// the trait objects of a created Lieutenant (strengths and flaws)
export const ltTraits = (pack, lt) => (lt ? [...lt.strengths.map((i) => find(pack.lt.strengths, i)), ...lt.flaws.map((i) => find(pack.lt.flaws, i))].filter(Boolean) : []);
export const fx = (pack, lt, key) => ltTraits(pack, lt).reduce((a, t) => a + (t[key] || 0), 0);
export const mul = (pack, lt, key) => ltTraits(pack, lt).reduce((a, t) => a * (t[key] ?? 1), 1);

// The roster person for the Lieutenant, plus his starting meters.
export function makeLt(pack, seed, spec) {
  const L = pack.lt, v = validate(pack, spec); if (!v.ok) throw new Error(v.errors.join(' '));
  const s = v.spec, com = find(L.commissions, s.commission), pri = find(L.priors, s.prior);
  const exp = pri.exp || com.exp;
  const age = L.ageRange[0] + ((seed * 7 + s.name.length * 3) % (L.ageRange[1] - L.ageRange[0] + 1));
  const person = { name: s.name, rank: 'Second Lieutenant', role: 'Platoon Leader', exp, kills: 0, contact: 0, wounds: 0, missions: 0, status: 'active', lt: true, traits: [], age, town: s.hometown, nick: null };
  const meters = {
    trust: clamp(L.start.trust + com.trust + pri.trust + fx(pack, s, 'trust')),
    standing: clamp(L.start.standing + com.standing + pri.standing + fx(pack, s, 'standing')),
  };
  return { person, meters, lt: s };
}
const clamp = (x) => Math.max(0, Math.min(100, Math.round(x)));
