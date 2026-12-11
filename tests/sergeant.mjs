// The platoon sergeant proposes a plan at first contact; how often it is the right one depends on his experience and traits.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { judgment, sergeantOf, idealIntent } from '../src/sim/sergeant.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const S = pack.doctrine.sergeant;
ok(S && S.lines.fix.length >= 3 && S.lines.flank.length >= 3 && S.lines.break.length >= 3 && S.lines.hold.length >= 3 && S.unsure.length >= 3, 'several variants of every line');
function run(seed, tweak) {
  const w = new World({ pack, seed, missionId: 'patrol_contact' }); const s = sergeantOf(w); if (tweak) tweak(s);
  while (!w.result && !w.sgtAdvice && w.time < 400) w.step();
  return { w, a: w.sgtAdvice, s };
}
const w0 = new World({ pack, seed: 1, missionId: 'patrol_contact' }), s0 = sergeantOf(w0);
ok(s0 && s0.exp === 'veteran', 'the platoon sergeant is found and is a veteran by default');
const jv = judgment(w0, { exp: 'veteran', traits: [] }), jg = judgment(w0, { exp: 'green', traits: [] }), jd = judgment(w0, { exp: 'seasoned', traits: ['daydreamer', 'jumpy'] }), jn = judgment(w0, { exp: 'seasoned', traits: ['natural_leader', 'steady'] });
ok(jv > jg && jn > jd, `judgment rises with experience and good traits (vet ${jv.toFixed(2)}, green ${jg.toFixed(2)}, poor ${jd.toFixed(2)}, good ${jn.toFixed(2)})`);
ok(judgment(w0, { exp: 'green', traits: ['daydreamer', 'jumpy', 'hothead'] }) >= 0.2 && judgment(w0, { exp: 'veteran', traits: ['natural_leader', 'steady', 'keen_eyed'] }) <= 0.95, 'judgment stays between 0.2 and 0.95');
let right = { vet: 0, green: 0 }, n = { vet: 0, green: 0 }, texts = new Set(), kinds = new Set();
for (let seed = 1; seed <= 24; seed++) for (const [k, tw] of [['vet', null], ['green', (s) => { s.exp = 'green'; s.traits = ['daydreamer', 'jumpy']; }]]) {
  const { a } = run(seed * 13, tw); if (!a) continue; n[k]++; if (a.right) right[k]++; texts.add(a.text); kinds.add(a.kind);
  if (k === 'vet' && seed <= 3) ok(a.text.length > 20 && !a.text.includes('{plan}') && a.done === false, `seed ${seed}: one proposal, not yet taken (${a.kind})`);
}
ok(n.vet >= 18 && n.green >= 18, `advice came in nearly every run (${n.vet} and ${n.green} of 24)`);
const fv = right.vet / n.vet, fg = right.green / n.green;
ok(fv > fg + 0.15, `the veteran is right more often than the green daydreamer (${(fv * 100).toFixed(0)}% against ${(fg * 100).toFixed(0)}%)`);
ok(fg < 0.9 && fv > 0.55, 'he is sometimes wrong, but a veteran is mostly right');
ok(kinds.size >= 2 && texts.size >= 6, `the advice varies (${kinds.size} kinds, ${texts.size} wordings)`);
console.log(fails ? `${fails} FAILED` : 'all sergeant tests passed'); process.exit(fails ? 1 : 0);
