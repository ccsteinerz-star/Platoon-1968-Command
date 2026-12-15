// Minigames: pure scoring over player input. Perfect play scores high, no play scores nothing, and stats help.
import { loadPack } from './loadpack.mjs';
import { makeRng } from '../src/core/rng.js';
import { makeRifle, scoreRifle, makePt, scorePt, makeForm, scoreForm } from '../src/sim/career/minigames.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const r = makeRng(5);
{ const g = makeRifle(r, 40), perfect = g.targets.map((q) => ({ t: q.t + 0.3, x: q.x, y: q.y }));
  ok(scoreRifle(g, perfect) > 0.95, 'rifle: hitting every target is about a perfect score'); ok(scoreRifle(g, []) === 0, 'rifle: no shots, no score');
  const sloppy = g.targets.map((q) => ({ t: q.t + 0.3, x: q.x + 0.05, y: q.y }));
  const lo = makeRifle(makeRng(9), 10), hi = makeRifle(makeRng(9), 90); const sl = (G) => G.targets.map((q) => ({ t: q.t + 0.3, x: q.x + 0.06, y: q.y }));
  ok(scoreRifle(hi, sl(hi)) > scoreRifle(lo, sl(lo)), 'rifle: a better marksman forgives the same sloppy aim'); void sloppy; }
{ const g = makePt(makeRng(3), 50), taps = g.beats.slice();
  ok(scorePt(g, taps) > 0.97, 'pt: tapping on every beat is about perfect'); ok(scorePt(g, []) === 0, 'pt: no taps, no score');
  const off = g.beats.map((b) => b + 0.1); const lo = makePt(makeRng(3), 10), hi = makePt(makeRng(3), 90);
  ok(scorePt(hi, hi.beats.map((b) => b + 0.1)) > scorePt(lo, lo.beats.map((b) => b + 0.1)), 'pt: a fitter officer has a wider timing window'); void off;
  ok(makePt(makeRng(3), 90).beats[23] < makePt(makeRng(3), 10).beats[23], 'pt: fatigue slows the tempo less for the fit'); }
{ const f = pack.career_config.form, g = makeForm(makeRng(7), f, 50, 40), good = g.lines.map((l) => ({ code: l.code, qty: l.qty }));
  ok(scoreForm(g, good, 20) === 1, 'form: every line right in time is a perfect score'); ok(scoreForm(g, [], 5) === 0, 'form: a blank form scores nothing');
  ok(scoreForm(g, good, g.limit * 1.4) < 0.7, 'form: taking too long costs you'); ok(g.lines.length === f.lines && new Set(g.lines.map((l) => l.id)).size === f.lines, 'form: distinct lines');
  ok(makeForm(makeRng(7), f, 90, 80).limit > makeForm(makeRng(7), f, 10, 10).limit, 'form: respect from superiors and tactics give you more time'); }
console.log(fails ? `${fails} FAILED` : 'all minigame tests passed'); process.exit(fails ? 1 : 0);
