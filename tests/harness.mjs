// The play-test harness itself: it plays campaigns, finds planted faults, and the three styles behave differently.
import { loadPack } from './loadpack.mjs';
import { World } from '../src/sim/world.js';
import { Campaign } from '../src/sim/campaign.js';
import { playCampaign, checkInvariants, STYLES } from '../src/sim/harness.js';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const rs = Object.keys(STYLES).map((style) => playCampaign({ pack, World, Campaign }, { style, seed: 302, maxDays: 30 }));
ok(rs.every((r) => !r.errors.length && !r.violations.length && !r.stuck), 'three styles play 30 days with no exceptions, bad numbers or stuck states');
ok(rs.every((r) => r.days >= 4), 'each campaign advanced the calendar: ' + rs.map((r) => r.style + ' ' + r.days).join(', '));
const care = playCampaign({ pack, World, Campaign }, { style: 'careful', seed: 304, maxDays: 40 }), neg = playCampaign({ pack, World, Campaign }, { style: 'neglect', seed: 304, maxDays: 40 });
ok(care.cardsAnswered > 0 && neg.cardsAnswered === 0, `careful answers decisions (${care.cardsAnswered}), neglect ignores them (${neg.cardsAnswered})`);
ok(neg.standing < care.standing, `neglect ends with lower standing (${neg.standing}) than careful (${care.standing})`);
ok(care.maxDefense > neg.maxDefense, `careful builds more firebase (${care.maxDefense}) than neglect (${neg.maxDefense})`);
// planted faults are caught
const c = Campaign.fresh(5); c.setLt(pack, { name: 'Test Man', hometown: 'Dayton', commission: pack.lt.commissions[0].id, prior: pack.lt.priors[0].id, strengths: pack.lt.strengths.slice(0, 2).map((x) => x.id), flaws: [pack.lt.flaws[0].id], statement: '' }); c.seedRoster(pack, World); c.stock(pack);
ok(checkInvariants(pack, c).length === 0, 'a fresh campaign passes the invariant check');
c.d.stock.meal = NaN; ok(checkInvariants(pack, c).some((x) => /stock meal/.test(x)), 'a NaN stock is caught'); c.d.stock.meal = 5;
const k = Object.keys(c.d.people)[3]; c.d.people[k].status = 'zombie'; ok(checkInvariants(pack, c).some((x) => /zombie/.test(x)), 'a bad status is caught'); c.d.people[k].status = 'active';
c.d.meters.trust = 140; ok(checkInvariants(pack, c).some((x) => /trust out of range/.test(x)), 'a meter out of range is caught');
console.log(fails ? `${fails} FAILED` : 'all harness tests passed'); process.exit(fails ? 1 : 0);
