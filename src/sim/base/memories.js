// A man's record of small things (memories.json). Pure functions over the campaign person `p`.
export const hasMemories = (pack) => !!pack.memories;
// turn the deeds of a patrol into lines on his record; `rng` picks the wording
export function remember(pack, p, deeds, where, cal, rng) {
  const M = pack.memories; if (!M || !deeds || !deeds.length) return;
  p.memories = p.memories || [];
  for (const d of deeds) {
    const forms = M.kinds[d.kind]; if (!forms) continue;
    p.memories.push({ cal, kind: d.kind, text: rng.pick(forms).replace('{where}', where || 'the field').replace(/\{other\}/g, d.other || 'the sergeant') });
  }
  p.memories = p.memories.slice(-M.cap);
}
// the one worth telling: a hard moment beats a brave one beats a small one
const RANK = { hang: 4, rally: 3, steady: 3, bold: 2, hit: 1 };
export const topMemory = (p) => (p.memories || []).slice().sort((a, b) => (RANK[b.kind] || 0) - (RANK[a.kind] || 0) || b.cal - a.cal)[0] || null;
