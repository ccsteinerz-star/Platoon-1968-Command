// Comfort has limits: favors have a cooldown and cost standing, morale gifts are capped and weak after a death, kit wears out.
import { loadPack } from './loadpack.mjs';
import { Campaign } from '../src/sim/campaign.js';
import { visitPlace, kitWord } from '../src/sim/base/day.js';
import { World } from '../src/sim/world.js';
import { moraleOf } from '../src/sim/rear.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const c = Campaign.fresh(7); c.setLt(pack, { name: 'Test Man', hometown: 'Dayton, Ohio', commission: pack.lt.commissions[0].id, prior: pack.lt.priors[0].id, strengths: pack.lt.strengths.slice(0, 2).map((x) => x.id), flaws: [pack.lt.flaws[0].id] });
c.seedRoster(pack, World); c.endArrival(pack); c.d.meters.standing = 80; c.d.met = { pruitt: { cal: 0 } };
const place = pack.base.places.find((p) => (p.cast || []).includes('pruitt'));
const avgMor = () => { const m = Object.values(c.d.people).filter((p) => p.status === 'active' && !p.lt); return m.reduce((a, p) => a + moraleOf(pack, p), 0) / m.length; };
c.d.kit = 20; const m0 = avgMor(), s0 = c.d.meters.standing;
const r1 = visitPlace(pack, c.d, place.id, 'favor_pruitt');
ok(r1.ok && c.d.kit >= 50 && /dry kit/.test(r1.text), 'dry socks raise the kit metric and say so: ' + r1.text.slice(-60));
ok(c.d.meters.standing < s0 + 0.5, 'a favor costs standing');
c.d.dayState = null; // next day
const r2 = visitPlace(pack, c.d, place.id, 'favor_pruitt');
ok(!r2.ok && /again in/.test(r2.text), 'the same favor cannot be spammed: ' + r2.text.slice(-50));
// kit wears out in the field
const k = c.d.kit; for (let i = 0; i < 6; i++) { c.d.loc = 'firebase'; c.endDay(pack); }
ok(c.d.kit < k, `kit falls in the field (${k} to ${c.d.kit}: ${kitWord(pack, c.d)})`);
// the morale cap
c.d.loc = 'rear'; c.d.rearUntil = 999;
const m = Object.values(c.d.people).find((p) => p.status === 'active' && !p.lt); m.morale = 20;
for (let i = 0; i < 6; i++) { c.d.cal += 0; c.d.dayState = null; c.d.favorLast = {}; c.d.meters.standing = 90; const rr = visitPlace(pack, c.d, place.id, 'favor_pruitt'); if (process.env.V) console.log(rr.ok, rr.text.slice(-70)); }
console.log('man morale after six favors in one go:', Math.round(m.morale));
ok(m.morale <= 20 + (pack.base.welfare.cap + 0.5), 'six favors in a row cannot push one man past the welfare cap');
console.log(fails ? fails + ' FAIL' : 'all welfare tests passed'); process.exit(fails ? 1 : 0);
