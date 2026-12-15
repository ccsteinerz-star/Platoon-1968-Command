// The three minigames: rifle qualification, the PT test and the requisition form. Pure logic over player input (no DOM, no clock):
// the UI plays them and hands back what the player did; the score (0 to 1) feeds the action's outcome. Your stats really matter:
// marksmanship makes the targets bigger and slower to vanish, fitness widens the timing window and slows the fatigue, tactics and
// respect from superiors give you more time at the desk.

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---- rifle: targets pop up, click them before they drop ----
export function makeRifle(rng, marksmanship) {
  const n = 14, targets = [];
  let t = 1.2;
  for (let i = 0; i < n; i++) {
    t += rng.range(1.2, 2.0);
    targets.push({ t, x: rng.range(0.1, 0.9), y: rng.range(0.15, 0.85), life: 1.3 + 0.012 * marksmanship, r: 0.04 + 0.0004 * marksmanship });
  }
  return { kind: 'rifle', targets, length: t + 2 };
}
// shots: [{ t, x, y }]; a hit needs the target to be up. Wasted shots cost a little.
export function scoreRifle(g, shots) {
  const used = new Set(); let hits = 0, wasted = 0;
  for (const s of shots) {
    const i = g.targets.findIndex((q, k) => !used.has(k) && s.t >= q.t && s.t <= q.t + q.life && Math.hypot(s.x - q.x, (s.y - q.y)) <= q.r);
    if (i >= 0) { used.add(i); hits++; } else wasted++;
  }
  const acc = shots.length ? hits / shots.length : 0;
  return clamp(0.85 * (hits / g.targets.length) + 0.15 * acc - 0.01 * Math.max(0, wasted - 3), 0, 1);
}

// ---- PT: tap in time with the beat while it slows with fatigue ----
export function makePt(rng, fitness, health = 100) {
  const reps = 24, beats = [], tire = 0.022 * (1.5 - clamp(fitness, 0, 100) / 100) * (1.2 - clamp(health, 0, 100) / 500);
  let t = 1.5, gap = 0.9;
  for (let i = 0; i < reps; i++) { beats.push(t); gap += tire * (1 + i / reps) + rng.range(-0.01, 0.015); t += gap; }
  return { kind: 'pt', beats, slack: 0.14 + 0.0016 * fitness, length: t + 1 };
}
export function scorePt(g, taps) {
  const left = taps.slice().sort((a, b) => a - b); let sum = 0;
  for (const b of g.beats) {
    let best = -1, bd = g.slack * 2;
    for (let i = 0; i < left.length; i++) { const d = Math.abs(left[i] - b); if (d < bd) { bd = d; best = i; } }
    if (best >= 0) { sum += Math.max(0, 1 - bd / (g.slack * 2)); left.splice(best, 1); }
  }
  return clamp(sum / g.beats.length - 0.01 * left.length, 0, 1);
}

// ---- the requisition form: copy each memo line into the right stock code and quantity ----
export function makeForm(rng, cfg, respectSup, tactics) {
  const items = rng.shuffle(cfg.items.slice()).slice(0, cfg.lines);
  const lines = items.map((it) => ({ id: it.id, name: it.name, code: it.code, qty: rng.int(2, 9) * cfg.step }));
  return { kind: 'form', lines, catalog: cfg.items.map((i) => ({ name: i.name, code: i.code })), limit: cfg.limit + 0.15 * respectSup + 0.1 * tactics };
}
// answers: [{ code, qty }] in line order; seconds is how long the player took
export function scoreForm(g, answers, seconds) {
  let right = 0;
  g.lines.forEach((l, i) => { const a = answers[i] || {}; if (String(a.code).trim() === l.code) right += 0.55; if (Number(a.qty) === l.qty) right += 0.45; });
  const base = right / g.lines.length, late = Math.max(0, seconds - g.limit);
  return clamp(base * (1 - Math.min(0.4, late / g.limit)), 0, 1);
}
