// The ambush scorecard tool itself: the scripted players behave as described, so the numbers it reports can be trusted.
import { loadPack } from './loadpack.mjs';
import { card, summarize } from '../tools/ambush_card.mjs';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const perfect = summarize(card(pack, 8, 'perfect')), poor = summarize(card(pack, 8, 'poor')), loud = card(pack, 3, 'loud');
ok(perfect.kzMen >= 8, `the perfect setup has most of a squad's worth of men in the kill zone when it springs (${perfect.kzMen})`);
ok(perfect.sprungByUs >= perfect.runs * 0.7, `the perfect setup springs the ambush itself before it is seen (${perfect.sprungByUs}/${perfect.runs})`);
ok(perfect.kills > poor.kills, `a perfect setup kills more than a poor one (${perfect.kills} vs ${poor.kills})`);
ok(loud.every((r) => r.truth === 'ambushed' ? r.why === 'ambushed' : true), 'the "sprung by" label agrees with who really fired first');
ok(perfect.wpnRounds > 0, 'the machine guns fire');
ok(perfect.rifleRounds > 400, `the rifle squads join in once the guns open (${perfect.rifleRounds} rounds, was 90)`);
ok(perfect.yieldPct >= 55 && perfect.yieldPct <= 85, `a perfect setup kills 60 to 80 percent of the men in its kill zone (${perfect.yieldPct}%)`);
ok(poor.yieldPct === null || poor.yieldPct <= 50, `a poor setup kills well under half (${poor.yieldPct}%)`);
process.exit(fails ? 1 : 0);
