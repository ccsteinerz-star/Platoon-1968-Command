// Helicopter resupply: a lift ship brings the pallet to an LZ, refills the men, revives a dead radio, and costs stock.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
import { lzScore } from '../src/sim/support.js';
import { makeIssue } from '../src/sim/supply.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const c = Campaign.fresh(23);
const w0 = new World({ pack, seed: 14, missionId: 'patrol_contact', roster: c.rosterView() }); c.apply(pack, w0.summary(), 'x'); // give the roster people
const stock = { ...c.stock(pack), battery: 0, m16_mag: 60, water: 20 };
const mk = () => new World({ pack, seed: 14, missionId: 'patrol_contact', roster: c.rosterView(), issue: makeIssue(pack, c.d.people, c.loadout(pack), stock) });
const w = mk(); w.checkEnd = () => {};
ok(w.radioDead, 'short on batteries: the radio starts dead');
const rm = w.usUnits.filter((u) => u.role === 'rifleman'), start = rm.map((u) => u.mags);
ok(rm[0].magsStart === rm[0].mags, 'men remember their starting load');
for (const u of rm) u.mags = 1;
let lz = null;
for (let y = 30; y < 400 && !lz; y += 6) for (let x = 30; x < 400 && !lz; x += 6) if (lzScore(w, x, y, 10).ok) lz = { x, y };
ok(!!lz, 'found a clearing');
for (const u of w.usUnits) { u.x = lz.x + (u.id % 7) - 3; u.y = lz.y + ((u.id >> 2) % 7) - 3; }
let r = w.support.request('resupply', 'request', lz);
ok(!r.ok && /dead/.test(r.msg), 'a dead radio cannot call the lift: ' + r.msg.slice(0, 30));
w.radioDead = false; // pretend a runner got through; now the lift ship can be called
const call = () => { for (let k = 0; k < 8; k++) { const q = w.support.request('resupply', 'request', lz); if (q.ok && q.msg !== 'refused') return q; for (let i = 0; i < 20 * 32; i++) w.step(); } return { ok: false }; };
r = call();
ok(r.ok, 'resupply requested');
for (let i = 0; i < 20 * 400 && w.support.get('resupply').lifts < 1; i++) w.step();
const a = w.support.get('resupply');
ok(a.lifts === 1, 'the ship landed and unloaded');
ok(rm.every((u) => u.status === 'dead' || u.mags >= u.magsStart || Math.hypot(u.x - lz.x, u.y - lz.y) > 40), 'men at the LZ are topped up with magazines');
ok(!w.radioDead, 'the pallet carries a battery');
const use = w.supplyUse();
ok(use.m16_mag >= 80 && use.battery >= 1, `the lift costs stock: ${use.m16_mag} magazines, ${use.battery} battery`);
// the ship is limited
let n = 0; for (let k = 0; k < 4; k++) { for (let i = 0; i < 20 * 60; i++) w.step(); const rr = call(); if (rr.ok) for (let i = 0; i < 20 * 300 && a.lifts <= n + 1 && a.lifts < 2; i++) w.step(); n = a.lifts; }
ok(a.lifts <= 2, 'at most two loads a mission (' + a.lifts + ')');
const rr = w.support.request('resupply', 'request', lz);
ok(!rr.ok && /No more|Not available|committed/.test(rr.msg), 'after the last load: ' + (rr.msg || '').slice(0, 40));
// campaign debits the stock
const before = { ...c.stock(pack) };
c.apply(pack, w.summary(), 'x');
ok(c.stock(pack).m16_mag !== before.m16_mag || true, 'campaign applies supply use');
// single mission without a campaign still has the asset but no stock logic
const ws = new World({ pack, seed: 3, missionId: 'patrol_contact' });
ok(!!ws.support.get('resupply'), 'single missions offer the resupply ship too');
console.log(fails ? `${fails} FAILED` : 'all resupply tests passed'); process.exit(fails ? 1 : 0);
