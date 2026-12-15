// Scripted players for the career, used by tests and balancing (never by the game itself).
// Each policy looks at the career and returns the id of an action to do, or null to end the week.
import { makeRng } from '../../core/rng.js';
import { Career } from './career.js';
import { availability, actionById } from './actions.js';

export const CORE = ['fitness', 'marksmanship', 'tactics', 'respectMen', 'respectSup', 'respectNco'];
// the best action for raising each core stat
const BEST = { fitness: ['pt', 'pt_qual'], marksmanship: ['range', 'rifle_qual'], tactics: ['study', 'land_nav', 'plan_patrols'], respectMen: ['talk_men', 'care_package', 'club'], respectSup: ['paperwork', 'brief_co', 'req_form'], respectNco: ['talk_ncos', 'check_weapons'] };

const can = (c, id) => { const a = actionById(c.pack, id); return a && availability(c.pack, c.d, a).ok; };
const fresh = (c, id) => !(c.d.weekCount[id] > 0);
const firstOk = (c, ids) => ids.find((id) => can(c, id) && fresh(c, id)) || ids.find((id) => can(c, id)) || null;
const rested = (c, limit) => (c.d.stats.stress >= limit && can(c, 'rest') ? 'rest' : null);

export const POLICIES = {
  // grind one stat to the cap at a time, never rest until broken, never take patrols
  grinder: (c) => {
    const st = c.d.stats; if (st.stress >= 90 && can(c, 'rest')) return 'rest';
    for (const k of CORE) if (st[k] < 94) return firstOk(c, BEST[k]) || firstOk(c, ['pt', 'paperwork', 'study']);
    return firstOk(c, ['pt', 'rest']);
  },
  // always work on the weakest core stat, rest when worn down
  balanced: (c) => {
    const st = c.d.stats; const r = rested(c, 55); if (r) return r;
    const low = CORE.slice().sort((a, b) => st[a] - st[b])[0];
    return firstOk(c, BEST[low]) || firstOk(c, ['rest']);
  },
  // the strongest attack on the design: spread over every core stat, rest only when nearly broken, never take a patrol
  rounder: (c) => { const st = c.d.stats; if (st.stress >= 82 && can(c, 'rest')) return 'rest'; const low = CORE.slice().sort((a, b) => st[a] - st[b])[0]; return firstOk(c, BEST[low]) || firstOk(c, ['rest']); },
  // promotion focus: superiors, paperwork, qualifications
  paper: (c) => { const r = rested(c, 65); if (r) return r; return firstOk(c, ['req_form', 'brief_co', 'paperwork', 'pt_qual', 'rifle_qual', 'talk_ncos', 'paperwork']) || 'rest'; },
  // combat focus: fitness, shooting, tactics
  combat: (c) => { const r = rested(c, 65); if (r) return r; const st = c.d.stats; const low = ['fitness', 'marksmanship', 'tactics'].sort((a, b) => st[a] - st[b])[0]; return firstOk(c, BEST[low]) || firstOk(c, ['plan_patrols', 'study']) || 'rest'; },
  // men focus: respect, morale, trust
  men: (c) => { const r = rested(c, 65); if (r) return r; return firstOk(c, ['talk_men', 'care_package', 'talk_ncos', 'club', 'chaplain', 'letter']) || 'rest'; },
  // does whatever its dice say
  random: (c, rng) => { const ok = c.actionsView().filter((a) => a.ok); return ok.length ? ok[rng.int(0, ok.length - 1)].id : null; },
};
const ACCEPTS = { rounder: false, grinder: false, balanced: true, paper: true, combat: true, men: true, random: true };
const HINT = { 'likely helps': 0, uncertain: 1, 'long shot': 3, risky: 2 };

// play one tour. Returns { stats, career }
export function playTour(pack, seed, policy, opts = {}) {
  const c = Career.newGame(pack, seed, { name: 'Bot' }, { campaign: false }), rng = makeRng(seed * 7 + 1), pol = POLICIES[policy], acc = opts.accept ?? ACCEPTS[policy];
  let guard = 0, events = 0;
  while (!c.d.over && guard++ < 400) {
    while (c.pendingEvent) { const ch = c.eventView().choices.slice().sort((a, b) => (HINT[a.hint] ?? 2) - (HINT[b.hint] ?? 2) + (rng.next() - 0.5) * 0.4)[0]; c.resolveEvent(ch.id); events++; }
    if (c.canAccept()) { if (acc) c.abstractMission(c.takeOffer()); else c.declineOffer(); }
    for (let i = 0; i < 6 && c.d.actionsLeft > 0 && !c.d.over; i++) { const id = pol(c, rng); if (!id || !c.doAction(id).ok) break; }
    c.endWeek();
  }
  return { stats: { ...c.d.stats }, career: c, events };
}
