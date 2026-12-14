// What a man did becomes what the platoon remembers about him. During a patrol each man collects 'deeds' from the bus
// (froze, went first, was steadied, was hit but fought on); the campaign turns them into lines on his record afterwards.
export function installMemory(w) {
  const add = (u, kind, other) => { if (!u || u.side !== 'us' || u.isLt) return; const L = u.deeds || (u.deeds = []); if (!L.some((d) => d.kind === kind)) L.push({ kind, other: other ? other.name : null }); };
  w.bus.on('behavior', ({ kind, u, other }) => add(u, kind, other));
  w.bus.on('wounded', ({ u }) => add(u, 'hit'));
}
