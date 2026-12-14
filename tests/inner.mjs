// The Lieutenant's inner voice: lines at a few moments, keyed to his traits, with variants, and without changing the fight.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { innerLine } from '../src/sim/inner.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const I = pack.inner;
ok(I && Object.values(I.moments).every((m) => m.any && m.any.length >= 3), 'every moment has at least three general variants');
const run = (seed, lt) => { const w = new World({ pack, seed, missionId: 'patrol_contact', roster: lt ? { lt, people: {}, seed, cal: 5, meters: { trust: 50, standing: 50 } } : null }); for (let i = 0; i < 20 * 400 && !w.result; i++) w.step(); return w; };
const w = run(5); const inner = w.events.filter((e) => e.kind === 'inner');
ok(inner.length >= 2, `a patrol gives him a few thoughts (${inner.length})`);
ok(inner.length <= 8, 'but not a flood');
ok(!inner.some((e) => e.text.includes('{')), 'no unfilled placeholders');
const a = new World({ pack, seed: 5, missionId: 'patrol_contact' }), b = new World({ pack, seed: 5, missionId: 'patrol_contact' });
for (let i = 0; i < 20 * 120; i++) { a.step(); b.step(); }
ok(a.usUnits.every((u, i) => u.x === b.usUnits[i].x && u.y === b.usUnits[i].y), 'replays stay identical');
const nerv = { strengths: [], flaws: ['nervous'] }, calm = { strengths: ['calm'], flaws: [] };
const seen = (lt) => { const s = new Set(); for (let sd = 1; sd <= 30; sd++) { const x = new World({ pack, seed: sd, roster: { lt, people: {} } }); s.add(innerLine(x, 'contact', '')); } return s; };
const sn = seen(nerv), sc = seen(calm);
ok([...sn].every((t) => I.moments.contact.nervous.includes(t)) && [...sc].every((t) => I.moments.contact.calm.includes(t)), 'a nervous man and a calm man think differently');
ok(sn.size >= 2, 'several variants appear');
console.log(fails ? `${fails} FAILED` : 'all inner voice tests passed'); process.exit(fails ? 1 : 0);
