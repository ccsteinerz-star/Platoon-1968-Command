// The words for what the men do (data: doctrine.json `courage.barks`). Variants are picked with world.rng.
export function barkLine(w, kind, u, other) {
  const L = w.pack.doctrine.courage.barks[kind], t = L[w.rng.int(0, L.length - 1)];
  return t.replace(/\{who\}/g, w.label(u)).replace(/\{ldr\}/g, other ? w.label(other) : 'The sergeant');
}
