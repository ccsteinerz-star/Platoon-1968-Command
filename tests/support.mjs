// Headless check of every support asset. Usage: node tests/support.mjs
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { lzScore } from '../src/sim/support.js';
import { isActive } from '../src/sim/units.js';
const pack = loadPack();
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const w = new World({ pack, seed: 21 });
while (w.ambush.mode === 'hidden') w.step();
for (let i = 0; i < 20 * 20; i++) w.step();
const S = w.support; w.checkEnd = () => {};
ok(S.assets.length === 7, 'seven assets loaded from mission list');
let en = w.enemyUnits.find(isActive); const ex = { x: en.x, y: en.y };
// radio: kill RTO radio proximity check
let r = S.request('mortar_81', 'fire_he', ex); console.log(' mortar ->', JSON.stringify(r));
ok(r.ok || r.warn, 'mortar request accepted or danger-close warning');
if (r.warn) r = S.request('mortar_81', 'fire_he', ex, { confirm: true });
// availability is a dice roll: an asset can be 'committed elsewhere'; ask again after its busy time
for (let t = 0; t < 6 && r.msg === 'refused'; t++) { for (let i = 0; i < 20 * 31; i++) w.step(); r = S.request('mortar_81', 'fire_he', ex, { confirm: true }); }
for (let i = 0; i < 20 * 45; i++) w.step();
ok(S.get('mortar_81').rounds < 24, 'mortar rounds were expended (' + S.get('mortar_81').rounds + ' left)');
ok(w.craters.length > 0, 'craters created');
r = S.request('smoke', 'smoke', ex); console.log(' smoke ->', JSON.stringify(r));
for (let i = 0; i < 20 * 8; i++) w.step();
ok(w.smokes.length > 0, 'smoke placed');
r = S.request('gunship', 'on', ex, { confirm: true }); console.log(' gunship ->', JSON.stringify(r));
for (let i = 0; i < 20 * 120; i++) w.step();
console.log(' gunship status', S.status(S.get('gunship')));
// medevac on a real clearing: find one
let lz = null;
for (let y = 30; y < 400 && !lz; y += 6) for (let x = 30; x < 400 && !lz; x += 6) if (lzScore(w, x, y, 10).ok && Math.hypot(x - w.lt.x, y - w.lt.y) < 120) lz = { x, y };
console.log(' LZ candidate', lz && [lz.x, lz.y].map(Math.round), 'bad LZ check:', JSON.stringify(S.request('medevac', 'request', { x: w.lt.x, y: w.lt.y }).msg || 'accepted'));
ok(!!lz, 'found a landing zone');
if (lz) {
  // put a casualty on the LZ edge and request medevac
  const cas = w.usUnits.find((u) => u.status === 'down') || w.usUnits[10];
  cas.status = 'down'; cas.stabilized = true; cas.x = lz.x + 3; cas.y = lz.y; cas.supp = 0;
  const rm = S.request('medevac', 'request', lz); console.log(' medevac ->', JSON.stringify(rm));
  for (let i = 0; i < 20 * 330; i++) { w.step(); if (i % 400 === 0) console.log('  medevac state', S.status(S.get('medevac'))); }
  ok(cas.status === 'gone' && cas.evac, 'casualty was evacuated by the medevac');
}
let bad = 0; for (const u of w.units) if (!Number.isFinite(u.x) || !Number.isFinite(u.y) || !Number.isFinite(u.hp)) bad++;
ok(bad === 0, 'no NaN positions or hp');
console.log(w.events.filter((e) => e.kind === 'support').slice(0, 14).map((e) => e.t.toFixed(0) + ' ' + e.text).join('\n'));
process.exit(fails ? 1 : 0);
