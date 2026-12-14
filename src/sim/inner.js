// The Lieutenant's own thoughts (inner.json): a line in the log at a few moments, chosen by what kind of man he is.
// It listens on the bus and speaks through w.say; nothing else calls it, and the sim never reads anything back from it.
// It has its own dice so adding or changing a line never moves the fight itself.
import { makeRng } from '../core/rng.js';
import { isActive } from './units.js';

// tags from the Lieutenant's own strengths and flaws (lt.json ids); the first tag with lines wins, then 'any'
const TAGS = { calm: ['calm'], nervous: ['nervous'], temper: ['temper'] };
function tagsOf(w) {
  const L = w.roster && w.roster.lt, ids = L ? [...(L.strengths || []), ...(L.flaws || [])] : [];
  return Object.keys(TAGS).filter((t) => TAGS[t].some((x) => ids.includes(x)));
}
export function innerLine(w, moment, who) {
  const I = w.pack.inner, M = I && I.moments[moment]; if (!M) return null;
  const r = w.innerRng || (w.innerRng = makeRng(((w.seed * 40503 + 17) >>> 0) || 1));
  const pool = [...tagsOf(w), ...(moment === 'home' && w.startUs - w.usUnits.filter(isActive).length > 0 ? ['losses'] : []), 'any'].map((t) => M[t]).find((l) => l && l.length);
  if (!pool) return null;
  return r.pick(pool).replace(/, \{town\}/g, '').replace('{who}', who || 'He').replace('{nick}', who || 'He');
}
export function installInner(w) {
  if (!w.pack.inner) return;
  const bus = w.bus, I = w.pack.inner; let last = -999;
  const speak = (moment, who, force) => {
    if (!force && w.time - last < I.cooldown) return; if (!force) last = w.time;
    const t = innerLine(w, moment, who); if (t) w.say(t, 'inner');
  };
  const isLt = (u) => u && u.role === 'plt_ldr';
  bus.on('start', () => speak('start', '', true));
  bus.on('contact', () => speak('contact', '', true));
  const down = ({ u }) => { if (isLt(u)) speak('hit', '', true); else if (u && u.side === 'us') speak('down', u.name); };
  bus.on('casualty', down);
  bus.on('killed', ({ u }) => { if (u && u.side === 'us' && !isLt(u)) speak('killed', u.name); });
  bus.on('end', () => speak('home', '', true));
}
