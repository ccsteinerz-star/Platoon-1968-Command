// "What your orders did": plain lines for the result screen, built from the orders the player gave and what happened to the men after them.
// Pure; no DOM. Reads w.orderLog (world.logOrder), w.firstContactT, w.sgtAdvice and the men's first-hurt times.
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const WINDOW = 70;
// how the fight began, in plain words (world.js sets ambush.why when the enemy's ambush is sprung or compromised)
const WHY = {
  sprung: 'The enemy sprang an ambush: the platoon walked into range before it was seen.',
  'fired on': 'The platoon fired first and the enemy answered.',
  compromised: 'The platoon saw the enemy before the enemy fired: the ambush was compromised.',
  ambushed: 'Our ambush was sprung on the column.',
  spotted: 'The column spotted our ambush before it was sprung.',
  'hot LZ': 'The landing zone was hot as the platoon came in.',
};
export const howItStarted = (w) => (w.ambush && w.ambush.why && WHY[w.ambush.why]) || '';

export function orderReview(w) {
  const out = [], log = w.orderLog || [], t0 = w.firstContactT;
  if (t0 === undefined) return ['There was no contact, so there was nothing to decide.'];
  out.push(`First contact at ${mmss(t0)}, with ${w.firstContactEl}.`);
  { const h = howItStarted(w); if (h) out.push(h); }
  const mine = log.filter((o) => o.t >= t0 - 5);
  if (!mine.length) out.push('You gave no orders in the fight. The squad leaders and the platoon sergeant handled it on their own.');
  else out.push(`Your first order came ${Math.max(0, Math.round(mine[0].t - t0))} s after contact (${mine[0].label}).`);
  for (const o of mine.slice(0, 6)) {
    const els = o.ids.map((id) => w.elById[id]).filter(Boolean), now = els.map((e) => o.snap(e)), secs = o.done ? WINDOW : Math.min(WINDOW, Math.round(w.time - o.t));
    // the window is a fixed length, so use the snapshot taken when the window closed if we have one
    const fin = o.done || { hit: now.reduce((a, s, i) => a + s.hit - o.base[i].hit, 0), kills: now.reduce((a, s, i) => a + s.kills - o.base[i].kills, 0) };
    const names = els.length >= 4 ? 'the whole platoon' : els.map((e) => e.name).join(' and ');
    let verdict = '';
    if (/assault/i.test(o.label) && fin.hit >= 2 && fin.kills === 0) verdict = ' An assault that cost men and got nothing.';
    else if (/suppress|fix/i.test(o.label) && fin.hit === 0) verdict = ' Fire held them without a loss.';
    else if (/break/i.test(o.label) && fin.hit === 0) verdict = ' They got out clean.';
    out.push(`${mmss(o.t)} ${o.label} (${names}): ${fin.hit} new casualties and ${fin.kills} kills in the next ${secs} s.${verdict}`);
  }
  const early = w.usUnits.filter((u) => u.hurtT !== undefined && u.hurtT - t0 <= 40), all = w.usUnits.filter((u) => u.hurtT !== undefined);
  if (all.length >= 2) out.push(`${early.length} of ${all.length} of your casualties fell in the first 40 s, before any order could take effect.`);
  const a = w.sgtAdvice;
  if (a) out.push(`The platoon sergeant advised "${a.kind}" and you ${a.done === 'taken' ? 'took it' : a.done === 'other' ? 'chose something else' : 'did not act on it'}. ${a.right ? 'Looking back, that was the right call for the situation.' : `Looking back, the situation called for "${a.ideal}" instead.`}`);
  return out;
}

// close each order's window: called every second of game time
export function trackOrders(w) {
  for (const o of w.orderLog || []) {
    if (o.done || w.time < o.t + WINDOW) continue;
    const els = o.ids.map((id) => w.elById[id]).filter(Boolean), now = els.map((e) => o.snap(e));
    o.done = { hit: now.reduce((a, s, i) => a + s.hit - o.base[i].hit, 0), kills: now.reduce((a, s, i) => a + s.kills - o.base[i].kills, 0) };
  }
}
