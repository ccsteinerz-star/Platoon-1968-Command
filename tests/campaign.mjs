// Saved campaigns must keep pointing at the right mission when the mission list changes.
import { loadPack } from './loadpack.mjs';
import { Campaign } from '../src/sim/campaign.js';
const full = loadPack(); let fails = 0;
const pack = { ...full, company: null }; // these checks are about the plain mission sequence; tasking is tested in firebase.mjs
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const fake = { men: [], contact: false, usKIA: 0, usDown: 0, enemyKIA: 0 };
// a v0.5 save: only a number, 2 missions done, so mission 3 of the OLD list (mine_trail) is next
const old = Campaign.from(JSON.stringify({ index: 2, done: 2, people: {}, log: [] }));
ok(old.missionId(pack) === 'mine_trail', 'old numeric save resolves against the legacy order (' + old.missionId(pack) + ')');
old.apply(pack, fake, 'x');
ok(old.missionId(pack) === 'bunker_complex', 'after finishing it the next mission follows the new order (' + old.missionId(pack) + ')');
// a new save stays correct if the pack order changes
const c = Campaign.fresh(); c.missionId(pack); c.apply(pack, fake, 'a'); c.apply(pack, fake, 'b');
const reloaded = Campaign.from(c.toJSON()), before = reloaded.missionId(pack);
const shuffled = { ...pack, campaign: { ...pack.campaign, sequence: ['ambush_set', ...pack.campaign.sequence.filter((x) => x !== 'ambush_set')] } };
ok(reloaded.missionId(shuffled) === before, 'reordering the pack does not change the saved next mission (' + before + ')');
const trimmed = { ...pack, campaign: { ...pack.campaign, sequence: pack.campaign.sequence.filter((x) => x !== before) } };
ok(Campaign.from(c.toJSON()).missionId(trimmed) === trimmed.campaign.sequence[0], 'a removed mission falls back to the first one');
// the loop wraps
const w = Campaign.fresh(); for (let i = 0; i < pack.campaign.sequence.length; i++) { w.missionId(pack); w.apply(pack, fake, 'm'); }
ok(w.missionId(pack) === pack.campaign.sequence[0], 'after a full loop the sequence wraps');
process.exit(fails ? 1 : 0);
