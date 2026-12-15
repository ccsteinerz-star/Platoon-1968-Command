// The career: a week loop with up to three actions, stats that decay, events that interrupt, a filtered feed, a tour of about 52 weeks.
// No DOM. It reuses Campaign for the platoon roster (names, traits, wounds) and for applying real missions; everything else is its own state.
// Deterministic: every roll comes from the career seed, the week and a counter, so reloading never rerolls.
import { makeRng } from '../../core/rng.js';
import { Campaign } from '../campaign.js';
import { addMorale } from '../rear.js';
import { addStress, stressOf } from '../base/meters.js';
import { newStats, addStat, decayWeek, wordOf, formula, defs } from './stats.js';
import { applyFx, describe } from './effects.js';
import { push, collapseWeek, visible } from './feed.js';
import { actionList, actionById, availability, hintFor, runAction, price } from './actions.js';
import { draw, resolve, eventById } from './events.js';
import { combatMods } from './readers.js';
import { waitingTasks } from '../base/cast.js';

const SAVE_VERSION = 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class Career {
  constructor(pack, d, campaign) { this.pack = pack; this.d = d; this.campaign = campaign || null; }

  // a new career. spec is cosmetic: { name, hometown, background, route, education, family }. opts.campaign false skips the roster (fast bots).
  static newGame(pack, seed, spec, opts = {}) {
    const C = pack.career_config, st = newStats(pack);
    const d = {
      v: SAVE_VERSION, seed, week: 0, actionsLeft: C.actionsPerWeek, loc: C.arrival.loc, rank: C.ranks[0].id, rankWeek: 0, stats: st, money: C.money.start, savings: 0, home: 0, invest: [],
      flags: {}, feed: [], diary: [], letters: [], pending: [], offer: null, weekDone: {}, weekCount: {}, last: {}, eventSeen: {}, reqs: [], awardList: [], oerLog: [], news: [],
      totals: { missions: 0, kia: 0, wounded: 0, enemyKIA: 0, contacts: 0, down: 0 }, over: null, rollN: 0, enemyBase: st.enemy, timelineDone: {}, standDownUntil: -1,
      lt: { name: String((spec && spec.name) || 'The Lieutenant').slice(0, 24), hometown: (spec && spec.hometown) || 'Unknown', background: (spec && spec.background) || C.backgrounds[0], route: (spec && spec.route) || 'ocs', education: (spec && spec.education) || C.educations[0], family: (spec && spec.family) || C.families[0] },
    };
    const car = new Career(pack, d, null);
    if (opts.campaign !== false) car.makeRoster(opts.World || null);
    push(pack, d, 'important', C.arrival.text[car.rng(7).int(0, C.arrival.text.length - 1)], 'You are at the rear base.');
    return car;
  }

  // the platoon roster (names, traits, wounds) comes from the existing Campaign; the Lieutenant is cosmetic only
  makeRoster(World) {
    const pack = this.pack, d = this.d, c = Campaign.fresh(d.seed), L = d.lt;
    const age = 23 + (d.seed % 4);
    c.d.people['hq:plt_ldr:1'] = { name: L.name, rank: 'Second Lieutenant', role: 'Platoon Leader', exp: 'green', kills: 0, contact: 0, wounds: 0, missions: 0, status: 'active', lt: true, traits: [], age, town: L.hometown, nick: null };
    c.d.meters = { trust: 50, standing: 50 }; c.d.lt = { name: L.name, hometown: L.hometown, commission: L.route, prior: 'none', strengths: [], flaws: [], statement: '' };
    c.d.waitDone = Object.fromEntries(waitingTasks(pack).map((t) => [t.id, true])); // the old rear errands are not part of the career
    if (World) c.seedRoster(pack, World);
    this.campaign = c;
  }

  // ---- saving: one slot, on quit only ----
  toJSON() { return JSON.stringify({ v: SAVE_VERSION, d: this.d, campaign: this.campaign ? this.campaign.d : null }); }
  static from(pack, json) {
    let o; try { o = JSON.parse(json); } catch { return null; }
    o = Career.migrate(o); if (!o || !o.d) return null;
    return new Career(pack, o.d, o.campaign ? new Campaign(o.campaign) : null);
  }
  // older careers get missing fields; an old day-based campaign save (no `v`) cannot continue
  static migrate(o) {
    if (!o || typeof o !== 'object' || o.v === undefined || o.v > SAVE_VERSION) return null;
    const d = o.d; if (!d) return null;
    for (const [k, v] of Object.entries({ home: 0, invest: [], letters: [], diary: [], news: [], timelineDone: {}, standDownUntil: -1, reqs: [], awardList: [], oerLog: [], weekCount: {}, last: {}, eventSeen: {}, rollN: 0 })) if (d[k] === undefined) d[k] = v;
    d.v = SAVE_VERSION; return o;
  }

  // ---- deterministic dice ----
  rng(salt = 0) { const d = this.d; d.rollN++; return makeRng((((d.seed * 2654435761) ^ (d.week * 40503) ^ (d.rollN * 9973) ^ (salt * 131)) >>> 0) || 1); }
  ctx() { return { man: (spec) => this.manEffect(spec) }; }
  manEffect(spec) {
    const c = this.campaign; if (!c) return null;
    const men = Object.entries(c.people).filter(([, p]) => p.status === 'active' && !p.lt); if (!men.length) return null;
    const r = this.rng(11);
    const pick = spec.pick === 'worst' ? men.slice().sort((a, b) => stressOf(this.pack, b[1]) - stressOf(this.pack, a[1]))[0] : spec.pick === 'best' ? men.slice().sort((a, b) => stressOf(this.pack, a[1]) - stressOf(this.pack, b[1]))[0] : men[r.int(0, men.length - 1)];
    const p = pick[1], nm = `${p.rank ? p.rank + ' ' : ''}${p.name}`;
    if (spec.morale) addMorale(this.pack, p, spec.morale);
    if (spec.stress) addStress(this.pack, p, spec.stress);
    return `${nm} ${spec.stress > 0 || spec.morale < 0 ? 'is worse for it' : 'is better for it'}`;
  }

  // ---- views for the UI ----
  get rankName() { return this.pack.career_config.ranks.find((r) => r.id === this.d.rank).name; }
  get weeksLeft() { return Math.max(0, this.pack.career_config.tourWeeks - this.d.week); }
  stat(id) { return this.d.stats[id]; }
  word(id) { return wordOf(this.pack, this.d.stats, id); }
  statusView() {
    const st = this.d.stats, out = [];
    for (const s of this.pack.career_stats.stats) {
      if (s.group === 'E' && s.hidden) continue;
      if (s.id === 'oer') continue;
      out.push({ id: s.id, group: s.group, name: s.name, value: s.hidden || s.state ? null : Math.round(st[s.id]), word: wordOf(this.pack, st, s.id), hidden: !!s.hidden });
    }
    return out;
  }
  actionsView() {
    return actionList(this.pack).map((a) => { const av = availability(this.pack, this.d, a), h = hintFor(this.pack, this.d, a); return { id: a.id, name: a.name, blurb: a.blurb, cost: a.cost, minigame: a.minigame || null, ok: av.ok, why: av.why, hint: h.word, affects: h.affects, blurred: h.blurred, price: price(a), where: a.where, done: this.d.weekCount[a.id] || 0 }; });
  }
  feedView(min = 'notable', n = 40) { return visible(this.d, min, n); }
  get pendingEvent() { return this.d.pending[0] || null; }
  eventView() { const p = this.pendingEvent; if (!p) return null; const e = eventById(this.pack, p.id); return { id: p.id, title: p.title, text: p.text, choices: e.choices.map((c) => ({ id: c.id, text: c.text, hint: c.hint })) }; }
  combatMods() { return combatMods(this.pack, this.d.stats); }
  oerWord() { const last = this.d.oerLog[this.d.oerLog.length - 1]; return last ? last.word : 'none yet'; }

  // ---- actions ----
  // score (0..1) is the result of a minigame; without one, the dice decide
  doAction(id, score) {
    const pack = this.pack, d = this.d, a = actionById(pack, id);
    if (!a) return { ok: false, text: 'No such action.' };
    const av = availability(pack, d, a); if (!av.ok) return { ok: false, text: av.why };
    const rng = this.rng(1), r = runAction(pack, d, a, rng, this.ctx(), score);
    if (a.flag) d.flags[a.flag] = (d.flags[a.flag] || 0) + 1;
    if (a.consumes) { delete d.flags[a.consumes]; d.flags.rrUsed = d.week; }
    let extra = '';
    if (a.special === 'requisition') extra = this.orderRequisition(r.grade);
    if (a.id === 'letter' || a.id === 'talk_men') { if (rng.chance(0.4)) d.letters.push({ week: d.week, text: r.text }); }
    const sev = r.grade === 'great' || r.grade === 'bad' ? 'notable' : 'routine';
    push(pack, d, sev, `${a.name}: ${r.text}${r.line ? ' (' + r.line + ')' : ''}${extra}`, a.name);
    if (r.repeat > 0) r.note = 'Doing the same thing again in one week helps less.';
    return { ok: true, grade: r.grade, text: r.text, line: r.line, extra, note: r.note || '', left: d.actionsLeft };
  }

  orderRequisition(grade) {
    const d = this.d, rng = this.rng(3), qty = { great: 26, good: 18, poor: 10, bad: 0 }[grade];
    if (!qty) { d.reqs.push({ week: d.week, qty: 0, status: 'rejected', due: d.week }); return ' The request is sent back.'; }
    const delay = Math.max(1, 3 - (d.stats.respectSup >= 70 ? 1 : 0) - (grade === 'great' ? 1 : 0)), late = rng.chance(0.18) ? rng.int(1, 2) : 0;
    d.reqs.push({ week: d.week, qty, status: 'ordered', due: d.week + delay + late, late });
    return ` Requisition sent: due in about ${delay + late} week${delay + late === 1 ? '' : 's'}.`;
  }

  // ---- events ----
  resolveEvent(choiceId) {
    const d = this.d, p = this.pendingEvent; if (!p) return { ok: false, text: 'Nothing to decide.' };
    const r = resolve(this.pack, d, p, choiceId, this.rng(2), this.ctx());
    if (!r.ok) return r;
    d.pending.shift();
    push(this.pack, d, r.sev, `${r.eventTitle}: ${r.text}${r.line ? ' (' + r.line + ')' : ''}`, r.eventTitle);
    return { ok: true, text: r.text, line: r.line, sev: r.sev };
  }

  // ---- money ----
  bank(amount) { const d = this.d; amount = Math.min(Math.round(amount), d.money); if (amount < 1) return false; d.money -= amount; d.savings += amount; return true; }
  withdraw(amount) { const d = this.d; amount = Math.min(Math.round(amount), d.savings); if (amount < 1) return false; d.savings -= amount; d.money += amount; return true; }
  sendHome(amount) { const d = this.d, M = this.pack.career_config.money; amount = Math.min(Math.round(amount), d.money); if (amount < M.sendHomeMin) return false; d.money -= amount; d.home += amount; return true; }
  invest(id, amount) {
    const d = this.d, o = this.pack.career_config.money.invest.find((x) => x.id === id); amount = Math.min(Math.round(amount), d.money);
    if (!o || amount < o.min) return false; d.money -= amount; d.invest.push({ id, amount, week: d.week, due: d.week + o.weeks }); return true;
  }

  // ---- missions ----
  // the one mission offer waiting (or null): { kind, text, danger, quality, week }
  get offer() { return this.d.offer; }
  canAccept() { const d = this.d, o = d.offer; return !!o && !d.pending.length && d.actionsLeft >= this.pack.career_config.mission.slots && (o.kind === 'orientation' ? d.loc === 'rear' : d.loc === 'firebase'); }
  declineOffer() { const d = this.d; if (!d.offer) return; addStat(this.pack, d.stats, 'respectSup', this.pack.career_config.mission.declineRespectSup); push(this.pack, d, 'notable', 'You turn down the patrol. Company notes it (respect from superiors down).', 'declined'); d.offer = null; }
  // spend the slots and take the offer; the caller then runs a real mission (UI) or `abstractMission` (bots, tests)
  takeOffer() { const d = this.d; if (!this.canAccept()) return null; d.actionsLeft -= this.pack.career_config.mission.slots; const o = d.offer; d.offer = null; return o; }
  abstractMission(o) {
    const M = this.pack.career_config.mission, rng = this.rng(5), q = clamp(formula(M.quality, this.d.stats), -0.4, 0.6), f = 1 - 0.8 * q;
    const contact = rng.chance(clamp(o.danger, 0.05, 0.95)), lam = contact ? 2.4 : 0.25;
    const kia = rng.poisson(lam * f), down = rng.poisson((contact ? 1.6 : 0.2) * f), wounded = rng.poisson((contact ? 2.8 : 0.3) * f), enemyKIA = contact ? rng.poisson(2.5 + 2 * q) : 0;
    return this.applyMission({ contact, usKIA: kia, usDown: down, usWounded: wounded, enemyKIA, abstract: true }, o);
  }
  // fold a mission result (real or abstract) into the career
  applyMission(res, o) {
    const pack = this.pack, d = this.d, M = pack.career_config.mission, rng = this.rng(6), T = d.totals;
    T.missions++; T.kia += res.usKIA || 0; T.wounded += res.usWounded || 0; T.down += res.usDown || 0; T.enemyKIA += res.enemyKIA || 0; if (res.contact) T.contacts++;
    const kia = res.usKIA || 0, fx = { experience: M.xpGain + (res.contact ? 1.5 : 0), stress: rng.range(...M.abstract.stress) + 1.2 * kia, morale: -1.6 * kia + (res.contact && (res.enemyKIA || 0) > kia ? 1.4 : 0), intel: rng.range(1.5, 3.5), supplies: -6 };
    if (res.contact && (res.enemyKIA || 0) >= kia) fx.respectSup = rng.range(...M.abstract.respectSup);
    if (o && o.kind === 'orientation') { fx.tactics = 1.5; fx.respectNco = 1; d.flags.oriented = d.week; }
    const ch = applyFx(pack, d, fx, rng, this.ctx());
    let line = describe(pack, ch).join(', ');
    if (res.ltDead) d.over = { reason: 'dead', week: d.week };
    if (res.ltHurt || (res.abstract && res.contact && rng.chance(M.abstract.ltHurt * (1 - 0.5 * clamp(formula(M.quality, d.stats), -0.4, 0.6))))) {
      const hit = applyFx(pack, d, { health: -rng.range(12, 36), stress: 4 }, rng, this.ctx()); line += (line ? '; ' : '') + 'you were hit';
      d.flags.purpleHeart = d.week; if (!d.awardList.includes('Purple Heart')) { d.awardList.push('Purple Heart'); addStat(pack, d.stats, 'awards', 1); }
      void hit;
    }
    if (res.contact && kia === 0 && (res.enemyKIA || 0) >= 2 && rng.chance(M.abstract.awardChance * 2)) { d.awardList.push('Bronze Star'); addStat(pack, d.stats, 'awards', 1); push(pack, d, 'important', 'You are put in for a Bronze Star for your leadership under fire.', 'award'); }
    const text = kia ? `The patrol cost ${kia} killed and ${res.usDown || 0} down. ${line}` : res.contact ? `The patrol made contact and came back whole. ${line}` : `A quiet patrol. ${line}`;
    push(pack, d, kia ? 'important' : 'notable', text, 'patrol');
    return { ok: true, text, kia };
  }

  // ---- the week ----
  endWeek() {
    const pack = this.pack, d = this.d, C = pack.career_config, notes = [];
    if (d.over) return { ok: false, notes: ['The tour is over.'] };
    if (d.pending.length) return { ok: false, notes: ['Deal with the event first.'] };
    const rng = this.rng(4), wk = d.week;
    // 1. decay (upkeep done this week holds the stat)
    decayWeek(pack, d.stats, d.weekDone, d.loc);
    // morale drifts with how the men are treated and fed; stress comes with the place
    const M = C.morale; addStat(pack, d.stats, 'morale', formula({ base: 0, terms: M.terms }, d.stats));
    addStat(pack, d.stats, 'stress', (d.loc === 'firebase' ? M.stress.firebase : M.stress.rear) + d.stats.enemy * M.stress.enemyPer);
    // 2. pay, savings and investments
    const rk = C.ranks.find((r) => r.id === d.rank); d.money += rk.pay - C.money.weeklyCost;
    if (d.savings > 0) d.savings = Math.round((d.savings * (1 + C.money.saveRate)) * 100) / 100;
    for (const iv of d.invest.filter((x) => x.due <= wk + 1)) { const o = C.money.invest.find((x) => x.id === iv.id), v = Math.round(iv.amount * rng.range(o.lo, o.hi)); d.money += v; push(pack, d, v >= iv.amount ? 'notable' : 'important', `Your ${o.name.toLowerCase()} pays ${v >= iv.amount ? 'out $' + v : 'out only $' + v + ' of the $' + iv.amount + ' you put in'}.`, 'investment'); }
    d.invest = d.invest.filter((x) => x.due > wk + 1);
    // 3. requisitions move: ordered, in transit, arrived
    for (const r of d.reqs) {
      if (r.status === 'arrived' || r.status === 'rejected') continue;
      if (wk + 1 >= r.due) { r.status = 'arrived'; addStat(pack, d.stats, 'supplies', r.qty); push(pack, d, 'important', `Your requisition arrives: supplies +${r.qty}.`, 'requisition'); }
      else if (wk + 1 >= r.due - 1) r.status = r.late && wk + 1 < r.due - 1 ? 'delayed' : 'in transit';
    }
    // 4. mail
    if (rng.chance(C.mail.chance)) {
      const bad = rng.chance(C.mail.badShare), t = (bad ? C.mail.bad : C.mail.good)[rng.int(0, 2)];
      const dm = bad ? rng.range(...C.mail.moraleBad) : rng.range(...C.mail.moraleGood); addStat(pack, d.stats, 'morale', dm);
      if (!bad) d.letters.push({ week: wk, text: t });
      push(pack, d, bad ? 'notable' : 'routine', t + ` (morale ${dm > 0 ? '+' : ''}${Math.round(dm * 10) / 10})`, 'mail');
    }
    // 5. war news and the timeline
    const tl = C.timeline.find((x) => x.week === wk + 1 && !d.timelineDone[x.week]);
    if (tl) { d.timelineDone[tl.week] = 1; d.enemyBase = clamp(d.enemyBase + tl.enemy, 10, 90); const t = tl.text[rng.int(0, tl.text.length - 1)]; d.news.push({ week: wk, text: t }); push(pack, d, 'important', t, 'war news'); }
    else if (rng.chance(0.4)) { const t = C.newsFiller[rng.int(0, C.newsFiller.length - 1)]; d.news.push({ week: wk, text: t }); }
    d.stats.enemy = clamp(d.enemyBase + rng.gauss() * 5, 5, 95);
    // 6. mission offers (one waits; an ignored one lapses)
    if (d.offer && wk >= d.offer.week + 1) { push(pack, d, 'notable', C.mission.offerGiveUp[rng.int(0, 2)], 'offer lapsed'); addStat(pack, d.stats, 'respectSup', -1); d.offer = null; }
    this.maybeOffer(rng);
    // 7. OER and promotion board
    if ((wk + 1) % C.oer.everyWeeks === 0) this.issueOer(rng);
    if (d.rank === '2LT' && wk + 1 - d.rankWeek >= rk.promoteWeeks && (wk + 1) % C.promotion.everyWeeks === 0) this.board(rng);
    // 8. the clock and the place
    d.week++; d.weekDone = {}; d.weekCount = {}; d.actionsLeft = C.actionsPerWeek;
    this.moveCompany(rng);
    // 9. random events, then health and the end of the tour
    for (let i = 0; i < 2; i++) { if (rng.chance(i === 0 ? C.events.chance : C.events.second)) { const e = draw(pack, d, rng); if (e) d.pending.push(e); } }
    if (d.stats.health <= 0 && !d.over) { d.over = { reason: 'invalided', week: d.week }; push(pack, d, 'critical', 'You are medevaced out. Your tour ends here.', 'health'); }
    if (d.week >= C.tourWeeks && !d.over) { d.over = { reason: 'alive', week: d.week }; push(pack, d, 'critical', C.endWords.alive, 'DEROS'); }
    const line = collapseWeek(pack, d, wk);
    return { ok: true, notes, line, pending: d.pending.length, over: d.over };
  }

  maybeOffer(rng) {
    const pack = this.pack, d = this.d, M = pack.career_config.mission; if (d.offer) return;
    const wk = d.week + 1;
    let kind = null;
    if (!d.flags.oriented && !d.flags.orientOffered && wk >= M.firstOfferWeek && d.loc === 'rear') { kind = 'orientation'; d.flags.orientOffered = d.week; }
    else if (d.loc === 'firebase' && d.flags.oriented !== undefined || d.loc === 'firebase' && wk > 4) { if (rng.chance(M.offerChance + d.stats.enemy / 300)) kind = 'patrol'; }
    if (!kind) return;
    const tx = M.offerTexts[kind];
    d.offer = { kind, week: d.week, text: tx[rng.int(0, tx.length - 1)], danger: formula(M.danger, d.stats), quality: formula(M.quality, d.stats) };
    push(pack, d, 'notable', d.offer.text, 'mission offer');
  }
  moveCompany(rng) {
    const pack = this.pack, d = this.d, C = pack.career_config, wk = d.week;
    if (d.loc === 'rear' && wk >= C.arrival.moveForwardWeek && d.standDownUntil < wk) { d.loc = 'firebase'; push(pack, d, 'important', C.arrival.forward[rng.int(0, 2)], 'moved forward'); return; }
    const S = C.standDown;
    if (d.loc === 'firebase' && wk >= S.first && (wk - S.first) % S.every === 0) { d.loc = 'rear'; d.standDownUntil = wk + S.weeks - 1; push(pack, d, 'important', S.text[rng.int(0, 2)], 'stand-down'); return; }
    if (d.loc === 'rear' && d.standDownUntil >= 0 && wk > d.standDownUntil && wk >= C.arrival.moveForwardWeek) { d.loc = 'firebase'; push(pack, d, 'notable', S.back[rng.int(0, 2)], 'moved forward'); }
  }
  issueOer(rng) {
    const pack = this.pack, d = this.d, O = pack.career_config.oer, st = d.stats;
    let score = 0; for (const [k, w] of Object.entries(O.weights)) score += w * st[k];
    score += 2 * st.awards - O.markPenalty * st.discipline * 0.5 + rng.gauss() * O.noise;
    st.oer = clamp(O.inertia * st.oer + (1 - O.inertia) * score, 0, 100);
    let word = O.words[0][1]; for (const [m, w] of O.words) if (st.oer >= m) word = w;
    d.oerLog.push({ week: d.week, word }); push(pack, d, 'important', `Your efficiency report is delivered: ${word}.`, 'OER');
  }
  board(rng) {
    const pack = this.pack, d = this.d, P = pack.career_config.promotion, st = d.stats;
    const p = clamp(P.base + P.perOer * Math.max(0, st.oer - P.needOer) + P.perRespectSup * (st.respectSup - 40) + P.perAward * st.awards + P.perMark * st.discipline, 0, 0.9);
    if (!rng.chance(p)) { push(pack, d, 'notable', 'The promotion board meets. Your name does not come up this time.', 'board'); return; }
    d.rank = '1LT'; d.rankWeek = d.week; if (this.campaign) { const lt = this.campaign.people['hq:plt_ldr:1']; if (lt) lt.rank = 'First Lieutenant'; }
    addStat(pack, st, 'respectSup', 2); push(pack, d, 'important', 'You are promoted to First Lieutenant.', 'promotion');
  }

  // ---- the end ----
  summary() {
    const d = this.d, c = this.campaign, ppl = c ? Object.values(c.people) : [], alive = d.over && d.over.reason === 'alive';
    return { alive, reason: d.over ? d.over.reason : null, name: d.lt.name, rank: this.rankName, weeks: d.week, awards: d.awardList.slice(), marks: Math.round(d.stats.discipline), oer: d.oerLog.slice(), totals: { ...d.totals },
      men: { lost: ppl.filter((p) => p.status === 'kia').length, hurt: ppl.filter((p) => p.status === 'invalided' || p.status === 'recovering').length, active: ppl.filter((p) => p.status === 'active' && !p.lt).length }, money: Math.round(d.money + d.savings + d.home), letters: d.letters.length, diary: d.diary.length, home: d.lt.hometown };
  }
}
