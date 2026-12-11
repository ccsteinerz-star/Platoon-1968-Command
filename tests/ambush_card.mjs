// The ambush scorecard tool itself: the scripted players behave as described, so the numbers it reports can be trusted.
import { loadPack } from './loadpack.mjs';
import { card, summarize } from '../tools/ambush_card.mjs';
const pack = loadPack(); let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const perfect = summarize(card(pack, 4, 'perfect')), poor = summarize(card(pack, 4, 'poor')), loud = card(pack, 3, 'loud');
ok(perfect.kzMen >= 8, `the perfect setup has most of a squad's worth of men in the kill zone when it springs (${perfect.kzMen})`);
ok(perfect.sprungByUs >= 3, `the perfect setup springs the ambush itself before it is seen (${perfect.sprungByUs}/4)`);
ok(perfect.kills > poor.kills, `a perfect setup kills more than a poor one (${perfect.kills} vs ${poor.kills})`);
ok(loud.every((r) => r.truth === 'ambushed' ? r.why === 'ambushed' : true), 'the "sprung by" label agrees with who really fired first');
ok(perfect.wpnRounds > 0, 'the machine guns fire');
process.exit(fails ? 1 : 0);
