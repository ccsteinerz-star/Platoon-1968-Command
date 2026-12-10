// Stress as visible states, and the "Man down!" moment.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { mindOf } from '../src/sim/mind.js';
import { kill } from '../src/sim/combat.js';
const pack = loadPack();
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const w = new World({ pack, seed: 7, missionId: 'patrol_contact' });
const us = w.units.filter((u) => u.side === 'us' && !u.isLt && !u.medic);
const a = us[0];
a.supp = 0; a.freezeT = 0; a.brokenT = 0; a.shakenUntil = 0;
ok(mindOf(w, a) === 'calm', 'a fresh man is calm');
a.supp = 0.5 * pack.doctrine.suppression.panicBase * a.nerve; ok(mindOf(w, a) === 'shaken', 'moderate suppression is shaken');
a.supp = 0.85 * pack.doctrine.suppression.panicBase * a.nerve; ok(mindOf(w, a) === 'rattled', 'heavy suppression is rattled');
a.brokenT = 4; ok(mindOf(w, a) === 'panicked', 'running away is panicked');
a.freezeT = 5; ok(mindOf(w, a) === 'shutdown', 'locked up is shut down');
a.freezeT = 0; a.brokenT = 0; a.supp = 0;
// a man goes down beside him
const v = us.find((u) => u !== a && Math.hypot(u.x - a.x, u.y - a.y) < 20) || us[1];
v.x = a.x + 4; v.y = a.y; const n0 = w.events.length;
kill(w, v, null);
ok(w.events.slice(n0).some((e) => e.kind === 'shout' && /Man down/.test(e.text)), 'the nearest man shouts "Man down!"');
ok(mindOf(w, a) === 'shaken', 'the man beside a casualty is shaken');
// freezing happens sometimes to jumpy men under fire, never to everyone
let froze = 0, trials = 200;
for (let i = 0; i < trials; i++) {
  const w2 = new World({ pack, seed: 100 + i, missionId: 'patrol_contact' });
  const p = w2.units.filter((u) => u.side === 'us' && !u.isLt && !u.medic);
  const x = p[0], y = p[1]; y.x = x.x + 3; y.y = x.y; y.supp = 50; y.nerve = 0.8; y.exp = 'green';
  kill(w2, x, null); if (y.freezeT > 0) froze++;
}
ok(froze > 3 && froze < 80, `jumpy green men sometimes freeze (${froze}/${trials})`);
console.log(fails ? fails + ' FAILED' : 'all mind tests passed'); process.exit(fails ? 1 : 0);
