import { hasCompany, pickTask, nextIntensity, debrief, strengthFrac, dateOf, fill } from './company.js';
import { hasTour, assignDeros, advance as advanceTour, daysLeft } from './tour.js';
import { hasSupply, startStock, makeIssue, consume, routine, makeOrder, deliver, needFor, logOrder } from './supply.js';
import { hasPersonality, profileFor } from './personality.js';
import { makeRng } from '../core/rng.js';
import { makeLt } from './base/lt.js';
import { addTrust, addStanding, addStress, stressAfterMission, stressRecover, trustOf } from './base/meters.js';
import { garrisonRule, garrisonCheck, hasGarrison } from './base/garrison.js';
import { sliceDay } from './base/slice.js';
import { remember } from './base/memories.js';
import { approachesOf, rollCheck, sceneOf, worked, favorOutcome } from './base/checks.js';
import { orientOpen, locOf, placesFor, hasDays, ensureDay, blocksLeft, blockName, taskOpen, canGoOut, spendMission, visitPlace, infoLines, choicesOf, choiceState } from './base/day.js';
import { hasGen, generate } from './base/gen.js';
import { hasCards, drawCard, expireCards, answerCard, openCards } from './base/events.js';
import { resolveDetail } from './base/detail.js';
import { fileForm, auditLies, meetAtArrival, waitingDay, dueDay, orientDeparture, waitingOpen, lettersDue, a15Due } from './base/cast.js';
import { hasFb, startSite, dayFb, maybeRelocate, defenseOf } from './base/fbuild.js';
import { hasPersonnel, dayStep, returnDays, initVacancies } from './base/personnel.js';
import { hasRear, afterMission, standDownDue, leaveCandidates, leaveReturn, squadMoraleDay, addMorale } from './rear.js';
// Campaign state: the platoon persists between missions. No DOM here; the UI saves/loads the JSON.
// People are keyed by a slot id (element:role:nth) so replacements slot into the same job.
export class Campaign {
  constructor(data) {
    this.d = data || { index: 0, done: 0, people: {}, log: [], created: 0 };
    if (this.d.seed === undefined) this.d.seed = 1; // the campaign's own seed: which tasks the company commander hands out
    if (this.d.day === undefined) this.d.day = this.d.done || 0;
    if (this.d.intensity === undefined) this.d.intensity = null;
    if (this.d.cal === undefined) this.d.cal = this.d.day;
    if (this.d.orders === undefined) this.d.orders = [];
    if (!this.d.meters) this.d.meters = { trust: 50, standing: 50 + (this.d.standing || 0) * 3 }; // old saves and campaigns without a created Lieutenant
  }
  // Create the player's Lieutenant (lt.json): he takes the platoon leader slot, with his own starting experience and meters.
  setLt(pack, spec) {
    const m = makeLt(pack, this.d.seed, spec);
    this.d.people['hq:plt_ldr:1'] = m.person; this.d.meters = m.meters; this.d.lt = m.lt;
    if (hasTour(pack)) assignDeros(pack, this.d.seed, 'hq:plt_ldr:1', m.person, this.d.cal, 'lt');
    if (pack.locations) { // a new game starts at the rear base: arrival, in-processing, assignment, then the company moves forward
      const r = makeRng(((this.d.seed * 43 + 5) >>> 0) || 1), A = pack.locations.arrivalDays;
      this.d.loc = 'rear'; this.d.arrival = true; this.d.rearUntil = this.d.cal + r.int(A[0], A[1]);
    }
    return m.person;
  }
  static fresh(seed = 1) { const c = new Campaign(null); c.d.seed = seed; return c; }
  static from(json) { try { const d = JSON.parse(json); return d && d.people ? new Campaign(d) : null; } catch { return null; } }
  toJSON() { return JSON.stringify(this.d); }
  get people() { return this.d.people; }
  // The next mission is stored by id, so adding or reordering missions in the pack never sends a saved campaign to the wrong one.
  // Old saves only had a number: it is read once against the pack's `legacySequence` (the order at that time).
  missionId(pack) {
    if (hasCompany(pack)) { const t = this.task(pack); return t.mission; }
    const seq = pack.campaign.sequence;
    if (!this.d.next) { const old = pack.campaign.legacySequence || seq; this.d.next = old[(this.d.index || 0) % old.length]; }
    if (!seq.includes(this.d.next)) this.d.next = seq[0];
    return this.d.next;
  }
  // Today's tasking from the company commander (null when the pack has no company). Fixed for the day once handed out.
  task(pack) {
    if (!hasCompany(pack)) return null;
    if (this.d.intensity === null) this.d.intensity = pack.company.intensity.start;
    if (orientOpen(pack, this.d)) { // the first outing: a quiet walk around the wire, before the company moves forward
      if (!this.d.task || this.d.task.id !== 'orient') { const O = pack.base.orientation; this.d.task = { quiet: true, kind: 'mission', id: 'orient', orientation: true, fullPlatoon: true, mission: O.mission, title: O.title, order: fill(O.order, pack), override: { title: O.title, brief: O.brief, goal: O.goal }, weak: false, day: this.d.day }; }
      return this.d.task;
    }
    if (!this.d.task || this.d.task.day !== this.d.day || !pack.missions[this.d.task.mission]) {
      let t = pickTask(pack, { seed: this.d.seed, day: this.d.day, intensity: this.d.intensity, people: this.d.people, lastTask: this.d.lastTask, greens: Object.values(this.d.people).filter((p) => p.status === 'active' && p.exp === 'green' && !p.lt).length, defense: this.d.fb ? defenseOf(pack, this.d.fb) : 0 });
      if (hasGen(pack)) t = generate(pack, { seed: this.d.seed, day: this.d.day, cal: this.d.cal, intensity: this.d.intensity, lastContact: this.d.lastContact }, t);
      this.d.task = { ...t, day: this.d.day };
    }
    return this.d.task;
  }
  // ---- supply (supply.json): stock at the firebase, the loadout the platoon draws, requisitions
  stock(pack) { if (!hasSupply(pack)) return null; if (!this.d.stock) this.d.stock = startStock(pack); return this.d.stock; }
  loadout(pack) { return (this.d.loadout = this.d.loadout || { ...pack.supply.default }); }
  setLoadout(pack, key, val) { this.loadout(pack)[key] = val; }
  issue(pack) { return hasSupply(pack) ? makeIssue(pack, this.d.people, this.loadout(pack), this.stock(pack)) : null; }
  need(pack) { return needFor(pack, this.d.people, this.loadout(pack)); }
  placeOrder(pack, want) {
    const o = makeOrder(pack, want, this.d.cal);
    if (o && pack.base) { const S = pack.base.meters.standingSupply, s = this.d.meters.standing; if (s >= S.high) o.due = Math.max(o.placed + 1, o.due - S.delayDays); else if (s <= S.low) o.due += S.delayDays; }
    if (o && pack.base && this.d.meters.standing <= pack.base.meters.standingSupply.low && makeRng(((this.d.seed * 17 + this.d.cal * 5 + this.d.orders.length) >>> 0) || 1).chance(pack.supply.requisition.deniedChance || 0)) { logOrder(this.d, o, 'denied', 'Battalion supply turned it down. Your standing with battalion is too low for them to bother.', this.d.cal); return { denied: true, lines: o.lines }; }
    if (o) this.d.orders.push(o); return o;
  }
  // Called whenever the calendar moves: routine resupply, then deliveries that are due. Notes go to the campaign log.
  supplyStep(pack, days, notes) {
    if (!hasSupply(pack)) return;
    const st = this.stock(pack); routine(pack, st, days);
    if (hasPersonality(pack)) { const n = Object.values(this.d.people).filter((p) => p.status === 'active' && (p.traits || []).some((t) => pack.personality.traits[t].scrounge)).length; if (n) for (const k of ['meal', 'm16_mag', 'battery']) if (pack.supply.items[k]) st[k] = Math.min(pack.supply.items[k].cap, (st[k] || 0) + Math.round(pack.supply.items[k].routineDay * 0.1 * n * days)); }
    notes.push(...deliver(pack, this.d, this.d.cal));
  }
  // ---- tour clock (tour.json)
  advanceCalendar(pack, days, notes) {
    const st = { seed: this.d.seed, cal: this.d.cal, people: this.d.people, intensity: this.d.intensity, lastHold: this.d.lastHold };
    const n = advanceTour(pack, st, days); this.d.cal = st.cal; this.d.lastHold = st.lastHold; notes.push(...n);
    if (hasPersonnel(pack) && days > 0) notes.push(...dayStep(pack, this.d));
    if (hasFb(pack) && days > 0) { for (let k = 0; k < Math.max(1, Math.round(days)); k++) notes.push(...dayFb(pack, this.d, k === 0 && this.d.outCal && this.d.outCal.cal === this.d.cal ? this.d.outCal.squads : [])); if (this.d.loc !== 'rear') maybeRelocate(pack, this.d, notes); }
    const lt = Object.values(this.d.people).find((p) => p.lt);
    if (lt && !this.d.over && lt.dep !== undefined && this.d.cal >= lt.dep) this.d.over = { reason: 'tour', cal: this.d.cal };
    if (!this.d.over && !this.d.staffDeclined && this.d.cal >= pack.tour.ltStaff.day) this.d.staffOffer = true;
  }
  ltDaysLeft(pack) { const lt = Object.values(this.d.people).find((p) => p.lt); return lt ? daysLeft(lt, this.d.cal) : null; }
  takeStaffJob() { this.d.over = { reason: 'staff', cal: this.d.cal }; this.d.staffOffer = false; }
  declineStaffJob() { this.d.staffOffer = false; this.d.staffDeclined = true; }
  // ---- the stand-down is a stay at the rear base (the hub): the company pulls the platoon back for `pack.rear.days` days
  leaveOffer(pack) { const R = pack.rear, L = this.d.leave; return { quota: R.leave.quota, text: R.leave.offer.replace('{quota}', R.leave.quota), candidates: leaveCandidates(this.d.people), picked: !!(L && L.picked) }; }
  canLeave(pack) { return !!pack.rear && this.loc(pack) === 'rear' && !this.d.arrival && !(this.d.leave && this.d.leave.picked); }
  // pad: slip one name onto the list beyond the quota (a lie in the pass list: the S-1 may count)
  setLeave(pack, slots, pad) {
    const ok = new Set(leaveCandidates(this.d.people).map((c) => c.slot));
    const q = pack.rear.leave.quota + (pad ? 1 : 0);
    this.d.leave = { slots: slots.filter((x) => ok.has(x)).slice(0, q), picked: true };
    if (pad && this.d.leave.slots.length > pack.rear.leave.quota && pack.paperwork && pack.paperwork.passes) { this.d.lies = this.d.lies || []; this.d.lies.push({ cal: this.d.cal, kind: 'passes', size: 1, n: 1 }); }
    return this.d.leave.slots.length;
  }
  moveToRear(pack, notes) {
    this.d.loc = 'rear'; this.d.arrival = false; this.d.rearUntil = this.d.cal + pack.rear.days; this.d.pending = false; this.d.task = null; this.d.leave = { slots: [], picked: false };
    notes.push(`2nd Platoon is pulled back to ${pack.locations.rear.name} for a ${pack.rear.days}-day stand-down. Passes, details, supply and the club are open.`);
  }
  // back out from a stand-down: the firebase is where the platoon left it (what it built is still there); men on leave report back
  returnToFirebase(pack, notes) {
    const L = pack.locations, r = makeRng(((this.d.seed * 47 + this.d.cal * 13) >>> 0) || 1);
    notes.push(...leaveReturn(pack, this.d));
    this.d.loc = 'firebase'; this.d.coForward = r.chance(L.forwardChance); this.d.pending = true; this.d.lastTaskCal = undefined; this.d.leave = null;
    notes.push(`The stand-down is over. The platoon is lifted back to ${L.firebase.name}.`);
  }
  // The platoon exists from the first day (the base screens list its men), not only after the first patrol. `World` is passed in so this layer
  // does not import the tactical sim: a throwaway world is built from the roster rules and its men are copied into the roster.
  seedRoster(pack, World) {
    if (Object.keys(this.d.people).filter((k) => !this.d.people[k].lt).length > 3) return;
    const w = new World({ pack, seed: this.d.seed, missionId: pack.campaign.sequence[0], roster: this.rosterView() });
    for (const u of w.usUnits) {
      if (!u.slot || this.d.people[u.slot]) continue;
      const p = this.d.people[u.slot] = { name: u.name, rank: u.rank, role: u.roleName, exp: u.exp, kills: 0, contact: 0, wounds: 0, missions: 0, status: 'active', replacement: false };
      if (hasPersonality(pack)) Object.assign(p, profileFor(pack, this.d.seed, p.name, u.slot));
      if (hasTour(pack)) assignDeros(pack, this.d.seed, u.slot, p, this.d.cal, 'initial');
    }
    if (hasPersonnel(pack)) initVacancies(pack, this.d);
  }
  // A non-combat detail (details.json): the picked squads do it, a decision settles it, no map fight. It uses the blocks a mission would.
  runDetail(pack, choiceId, squads) {
    const t = this.task(pack), r = resolveDetail(pack, this.d, t.id, choiceId, squads);
    spendMission(pack, this.d);
    this.d.outCal = { cal: this.d.cal, squads: squads && squads.length ? squads.slice() : ['sq1', 'sq2', 'sq3', 'wpn'] };
    const notes = [r.text, ...r.notes];
    if (squads && squads.length && hasGarrison(pack)) notes.push(...garrisonCheck(pack, this.d, garrisonRule(pack, this.d.people, squads).stay.slice(), 1, false));
    this.d.lastTask = t.id; this.d.task = null; this.d.squads = null;
    this.d.done++; this.d.day++; this.d.log.push({ n: this.d.done, mission: t.title, kia: 0, down: 0, enemyKIA: 0, notes });
    this.d.unread = (this.d.unread || 0) + 1; this.d.dayNotes = notes; this.d.notesSeen = false;
    return { ...r, notes: notes.slice(1) };
  }
  cards(pack) { return hasCards(pack) ? openCards(pack, this.d) : []; }
  answer(pack, index, choice) { return answerCard(pack, this.d, index, choice); }
  // ---- locations: rear base and firebase (locations.json), arrival, R&R, which squads go out
  loc(pack) { return locOf(pack, this.d); }
  places(pack) { return placesFor(pack, this.d); }
  locName(pack) { const L = pack.locations && pack.locations[this.loc(pack)]; return L ? L.name : pack.company.firebase.name; }
  arrivalSteps(pack) { return this.d.arrival ? pack.base.arrival.steps : []; }
  // effects of an arrival or scene choice: { trust, standing, stress } (stress goes to the Lieutenant)
  // returns the plain-words list of what the choice changed (the purpose rule: nothing happens silently)
  sceneEffects(pack, e) {
    const fx = []; if (!e) return fx;
    if (e.trust) { addTrust(pack, this.d, e.trust); fx.push(`the men's trust ${e.trust > 0 ? '+' : ''}${e.trust}`); }
    if (e.standing) { addStanding(pack, this.d, e.standing); fx.push(`battalion standing ${e.standing > 0 ? '+' : ''}${e.standing}`); }
    if (e.stress) { const lt = Object.values(this.d.people).find((p) => p.lt); if (lt) { addStress(pack, lt, e.stress); fx.push(`your stress ${e.stress > 0 ? '+' : ''}${e.stress}`); } }
    return fx;
  }
  endArrival(pack) { this.d.arrival = false; if (pack) meetAtArrival(pack, this.d); }
  moveForward(pack, notes) {
    const L = pack.locations, r = makeRng(((this.d.seed * 47 + this.d.cal * 13) >>> 0) || 1);
    this.d.loc = 'firebase'; this.d.arrival = false; this.d.coForward = r.chance(L.forwardChance); this.d.pending = false; this.d.lastTaskCal = undefined; this.d.noTaskUntil = this.d.cal + (pack.base.days.firstTaskDays ?? 0); // company lets a new hill dig in before it asks for a patrol
   
    if (hasFb(pack)) notes.push(startSite(pack, this.d));
    notes.push(`The company is ordered to ${L.firebase.name}. The platoon lifts forward by helicopter. ${this.d.coForward ? 'The captain comes with the company and sets up the CP.' : 'The captain stays at battalion: tasking will come to you by radio.'}`);
  }
  orientOpen(pack) { return orientOpen(pack, this.d); }
  // Something that needs the Lieutenant: an open tasking, a decision, paperwork, a letter, an errand at the rear. While none of these, days can be skipped.
  pendingThings(pack) {
    const d = this.d, out = [];
    if (!this.dayOn(pack)) return out;
    if (d.arrival) out.push('you are still in-processing');
    if (taskOpen(pack, d)) out.push(this.orientOpen(pack) ? 'the orientation patrol is waiting' : 'company has a tasking for you');
    if (this.cards(pack).length) out.push('a decision is waiting');
    if (lettersDue(d).length || a15Due(d).length) out.push('a letter or Article 15 is waiting');
    if (pack.paperwork && (d.aarDue || d.casDue || d.awardDue)) out.push('paperwork is due');
    if (this.loc(pack) === 'rear' && waitingOpen(pack, d).length) out.push('errands at the base are not done');
    return out;
  }
  // Let quiet days pass until something needs you (at most `limit` days). Returns { days, notes }.
  skipIdle(pack, limit = 14) {
    if (!this.dayOn(pack) || this.pendingThings(pack).length) return { days: 0, notes: [] };
    const notes = [], loc0 = this.loc(pack); let n = 0;
    while (n < limit && !this.d.over && !this.pendingThings(pack).length && this.loc(pack) === loc0) { notes.push(...this.endDay(pack)); n++; }
    this.d.dayNotes = notes; this.d.notesSeen = false;
    return { days: n, notes };
  }
  canRR(pack) { const R = pack.base && pack.base.rr; return !!R && this.loc(pack) === 'firebase' && !this.d.rrTaken && this.d.cal >= R.from && !this.d.over; }
  // R&R: the Lieutenant goes back through the rear base and away for a few days. The platoon sergeant runs the platoon.
  takeRR(pack) {
    if (!this.canRR(pack)) return null;
    const R = pack.base.rr, dest = pack.base.rrPlaces[makeRng(((this.d.seed * 59 + this.d.cal) >>> 0) || 1).int(0, pack.base.rrPlaces.length - 1)], notes = [`You go through R&R processing at ${pack.locations.rear.name} and fly to ${dest}.`];
    this.d.rrTaken = true; this.d.pending = false; this.d.lastTaskCal = this.d.cal + R.days; this.d.coForward = this.d.coForward;
    const lt = Object.values(this.d.people).find((p) => p.lt); if (lt) addStress(pack, lt, R.stress);
    const men = Object.entries(this.d.people).filter(([, p]) => p.status === 'active' && !p.lt).map(([k]) => k);
    if (hasGarrison(pack)) notes.push(...garrisonCheck(pack, this.d, men, R.days, false));
    stressRecover(pack, this.d.people, R.days, true);
    if (hasTour(pack)) this.advanceCalendar(pack, R.days, notes); else this.d.cal += R.days;
    if (hasSupply(pack)) this.supplyStep(pack, R.days, notes);
    notes.push(`You are back at ${pack.locations.firebase.name}.`);
    this.d.dayState = null; if (!this.d.over) ensureDay(pack, this.d); this.d.dayNotes = notes; return notes;
  }
  // squads: which elements of the platoon exist and how many men each has (for the picker)
  squadList(pack) {
    return pack.oob.platoon.elements.filter((e) => e.kind !== 'hq').map((e) => ({ id: e.id, name: e.name, men: Object.entries(this.d.people).filter(([k, p]) => k.startsWith(e.id + ':') && p.status === 'active').length }));
  }
  garrison(pack, out) { return hasGarrison(pack) ? garrisonRule(pack, this.d.people, out) : { stay: [], minMen: 0, ok: true }; }
  setSquads(pack, ids) { this.d.squads = ids && ids.length ? ids.slice() : null; }
  squadsOut(pack) {
    const t = hasCompany(pack) ? this.task(pack) : null; if (!hasGarrison(pack) || !t || t.fullPlatoon || this.loc(pack) !== 'firebase') return null;
    return this.d.squads || null;
  }

  // ---- the base day (base.json days/places)
  dayOn(pack) { return hasDays(pack) && hasCompany(pack); }
  day(pack) { const s = ensureDay(pack, this.d); return s ? { cal: s.cal, left: blocksLeft(pack, this.d), block: blockName(pack, this.d), open: taskOpen(pack, this.d), canGoOut: canGoOut(pack, this.d), did: s.did, flags: s.flags, went: !!s.went } : null; }
  visit(pack, placeId, choiceId, arg) { return visitPlace(pack, this.d, placeId, choiceId, arg); }
  // skill checks at the rear (checks.json): the approaches with their odds, and the roll
  approaches(pack, placeId, choiceId) { const pl = pack.base.places.find((p) => p.id === placeId), ch = pl && choicesOf(pack, this.d, pl).find((c) => c.id === choiceId); return ch ? approachesOf(pack, this.d, ch) : []; }
  attempt(pack, placeId, choiceId, approachId, adv) {
    const pl = pack.base.places.find((p) => p.id === placeId), ch = pl && choicesOf(pack, this.d, pl).find((c) => c.id === choiceId);
    if (!ch || !sceneOf(pack, ch)) return { ok: false, text: 'Nothing to roll for.' };
    const st = choiceState(pack, this.d, ch, placeId); if (st !== 'ok') return { ok: false, text: st === 'done' ? 'You have already done that today.' : 'There is not enough of the day left.' };
    if (adv) addStanding(pack, this.d, -1); // a favor is called in
    const res = rollCheck(pack, this.d, ch, approachId, adv); if (!res) return { ok: false, text: 'Nothing to roll for.' };
    const fav = ch.castId ? favorOutcome(ch, res) : null;
    const v = visitPlace(pack, this.d, placeId, choiceId, undefined, fav || { ...res.outcome, done: worked(res.grade) });
    return { ...v, ok: v.ok, check: { grade: res.grade, rolls: res.rolls, roll: res.roll, mod: res.mod, total: res.total, dc: res.dc, margin: res.margin, skillName: res.skillName, done: worked(res.grade), adv: !!adv } };
  }
  // fill in a form at a place (paperwork.json): spends the block and returns { ok, text, fx }
  file(pack, placeId, choiceId, picks) {
    const s = ensureDay(pack, this.d), pl = pack.base.places.find((p) => p.id === placeId), ch = pl && choicesOf(pack, this.d, pl).find((c) => c.id === choiceId);
    if (!ch || !ch.form) return { ok: false, text: 'Nothing to fill in.', fx: [] };
    const st = choiceState(pack, this.d, ch, placeId); if (st !== 'ok') return { ok: false, text: st === 'done' ? 'You have already done that today.' : 'There is not enough of the day left.', fx: [] };
    s.used += ch.cost; s.did[placeId + ':' + ch.id] = 1;
    return { ok: true, ...fileForm(pack, this.d, ch.form, picks, ch.arg) };
  }
  info(pack, kind) { return infoLines(pack, this.d, kind, kind === 'tasking' && this.d.pending ? this.task(pack) : null); }
  // End the day: nobody left to go out today, so the calendar moves on one day. An open tasking that was not carried out costs standing.
  endDay(pack) {
    if (!this.dayOn(pack)) return [];
    const notes = [], s = ensureDay(pack, this.d), D = pack.base.days;
    if (this.d.pending && this.loc(pack) === 'firebase') { addStanding(pack, this.d, D.ignoredStanding); notes.push('Company wanted to know why the platoon did not go out. Battalion heard about it.'); }
    if (pack.base) stressRecover(pack, this.d.people, 1, this.loc(pack) === 'rear');
    if (this.loc(pack) === 'rear') squadMoraleDay(pack, this.d.people);
    { const W = pack.base.welfare; if (W) { // dry kit: socks, ponchos, boots wear out in the field and recover in the rear
      const k0 = this.d.kit ?? W.kitStart, rear = this.loc(pack) === 'rear'; this.d.kit = Math.max(0, Math.min(100, k0 + (rear ? W.kitRearGain : -W.kitFieldLoss)));
      if (this.d.kit < W.kitLow) { for (const p of Object.values(this.d.people)) if (p.status === 'active') addMorale(pack, p, -W.kitMoralePenalty); notes.push(W.kitText); } } }
    if (hasTour(pack)) this.advanceCalendar(pack, 1, notes); else this.d.cal++;
    if (hasSupply(pack)) this.supplyStep(pack, 1, notes);
    if (this.loc(pack) === 'rear' && !this.d.over && this.d.cal >= (this.d.rearUntil ?? 0) && pack.locations) { if (this.d.fb) this.returnToFirebase(pack, notes); else this.moveForward(pack, notes); }
    if (!this.d.over && this.loc(pack) === 'firebase') notes.push(...sliceDay(pack, this.d));
    if (!this.d.over) { notes.push(...auditLies(pack, this.d)); dueDay(pack, this.d, notes); }
    if (!this.d.over && this.loc(pack) === 'rear' && !this.d.arrival) waitingDay(pack, this.d, notes);
    if (hasCards(pack) && !this.d.over) { notes.push(...expireCards(pack, this.d)); const f = drawCard(pack, this.d); if (f) notes.push(f); }
    this.d.dayState = null; if (!this.d.over) ensureDay(pack, this.d);
    this.d.dayNotes = notes; this.d.notesSeen = false; return notes;
  }
  rosterView() { return { fbBuilt: this.d.fb && this.d.loc !== 'rear' ? this.d.fb.built : null, people: this.d.people, seed: this.d.seed, cal: this.d.cal, meters: this.d.meters, lt: this.d.lt, vacant: this.d.vacant, intelMark: this.d.intelMark || null, liftEarly: this.d.liftEarly || 0 }; }

  // Fold a finished mission into the roster. summary = World.summary() / result.
  apply(pack, summary, missionTitle) {
    const rules = pack.campaign.promotion, ex = ['green', 'seasoned', 'veteran'];
    const notes = [];
    if (pack.base && pack.base.welfare) this.d.kit = Math.max(0, (this.d.kit ?? pack.base.welfare.kitStart) - pack.base.welfare.kitMission); // a patrol soaks everything the men own
    // anyone who sat this mission out has recovered
    if (!hasPersonnel(pack)) for (const [slot, p] of Object.entries(this.d.people)) if (p.status === 'recovering' && !summary.men.some((m) => m.slot === slot && !m.replacement)) { p.status = 'active'; notes.push(`${p.name} is back from the hospital.`); }
    for (const m of summary.men) {
      let p = this.d.people[m.slot];
      if (!p || m.replacement) { p = this.d.people[m.slot] = { name: m.name, rank: m.rank, role: m.role, exp: m.exp, kills: 0, contact: 0, wounds: 0, missions: 0, status: 'active', replacement: !!m.replacement }; if (m.replacement) notes.push(`${m.rank} ${m.name} arrives as a replacement (${m.role}).`); }
      if (hasPersonality(pack) && !p.traits) Object.assign(p, profileFor(pack, this.d.seed, p.name, m.slot));
      if (!m.isLt && m.deeds && m.deeds.length) remember(pack, p, m.deeds, missionTitle, this.d.cal, makeRng(((this.d.seed * 53 + this.d.cal * 193 + this.d.done) >>> 0) || 1));
      p.missions++; p.kills += m.kills; p.rank = m.rank; if (m.isLt) p.lt = true; // the player's own man
      if (hasTour(pack) && p.dep === undefined) assignDeros(pack, this.d.seed, m.slot, p, this.d.cal, m.isLt ? 'lt' : m.replacement ? 'arrival' : 'initial');
      if (summary.contact) p.contact++;
      if (m.wounds.length) p.wounds += m.wounds.length;
      if (m.isLt && m.wounds.length) { p.woundLog = (p.woundLog || []).concat(m.wounds.map((x) => ({ cal: this.d.cal, sev: x.sev, what: x.what, loc: x.loc }))).slice(-8); }
      if (m.isLt) { // the player's own man: if he is killed the campaign is over; if he is only down he is evacuated and returns
        const lost = m.status === 'dead' || (m.status === 'down' && pack.base && makeRng(((this.d.seed * 31 + this.d.cal * 977 + this.d.done) >>> 0) || 1).chance(m.stabilized ? pack.base.ltDownDeath.stabilized : pack.base.ltDownDeath.unstabilized));
        if (lost) { p.status = 'kia'; p.diedCal = this.d.cal; p.diedWhere = missionTitle; this.d.over = { reason: 'lt_killed', cal: this.d.cal, where: missionTitle }; notes.push(`${p.rank} ${p.name}, the platoon leader, was killed in action.`); }
        else { p.status = 'active'; if (m.status === 'down' || m.evac) { p.hurt = (p.hurt || 0) + 1; notes.push(`You were hit and evacuated, but you came back.`); } }
        continue;
      }
      if (m.status === 'dead') { p.status = 'kia'; p.diedCal = this.d.cal; p.diedWhere = missionTitle; notes.push(`${m.rank} ${m.name} (${m.role}) was killed in action.`); continue; }
      const perm = m.wounds.find((x) => x.perm);
      if (perm) { p.status = 'invalided'; p.perm = perm.perm; p.diedCal = this.d.cal; p.diedWhere = missionTitle; notes.push(`${m.rank} ${m.name} (${m.role}) ${perm.perm}. He is evacuated and will not return to the platoon.`); continue; }
      if (m.status === 'down' || m.evac) {
        p.status = 'recovering';
        if (hasPersonnel(pack)) { const days = returnDays(pack, makeRng(((this.d.seed * 71 + this.d.cal * 31 + this.d.done) >>> 0) || 1), m.wounds); p.returnCal = this.d.cal + days; notes.push(`${m.rank} ${m.name} is evacuated. The hospital says about ${days >= 14 ? Math.round(days / 7) + ' weeks' : days + ' days'} before he is fit for duty.`); }
        else notes.push(`${m.rank} ${m.name} is evacuated and will miss the next mission.`);
        continue;
      }
      // survivors learn
      const i = ex.indexOf(p.exp);
      if (i === 0 && (p.contact >= rules.greenToSeasoned.minContactMissions || p.kills >= rules.greenToSeasoned.orKills) && summary.contact) { p.exp = 'seasoned'; notes.push(`${m.rank} ${m.name} is no longer green.`); }
      else if (i === 1 && (p.contact >= rules.seasonedToVeteran.minContactMissions || p.kills >= rules.seasonedToVeteran.orKills) && summary.contact) { p.exp = 'veteran'; notes.push(`${m.rank} ${m.name} has become a veteran.`); }
    }
    if (hasPersonnel(pack)) initVacancies(pack, this.d);
    const seq = pack.campaign.sequence, cur = this.missionId(pack), tk = hasCompany(pack) ? this.task(pack) : null;
    if (tk && summary.contact) this.d.lastContact = { task: tk.id, cal: this.d.cal };
    if (tk && !tk.orientation) { this.d.intelMark = null; this.d.liftEarly = 0; }
    if (tk) { notes.unshift(debrief(pack, summary)); this.d.lastTask = tk.id; if (!tk.orientation) this.d.intensity = nextIntensity(pack, this.d.intensity, summary); this.d.task = null; }
    const orient = !!(tk && tk.orientation); if (orient) { this.d.orient = 'done'; notes.push(...orientDeparture(pack, this.d), pack.base.orientation.doneNote); }
    if (hasRear(pack) && tk && !orient) {
      afterMission(pack, this.d.people, summary);
      this.d.fieldDays = (this.d.fieldDays || 0) + 1;
      if (standDownDue(pack, this.d.fieldDays, strengthFrac(this.d.people)) && pack.locations && this.dayOn(pack)) { this.d.fieldDays = 0; this.moveToRear(pack, notes); }
    }
    if (pack.base) { // stress, and what the mission did to the men's trust and battalion's opinion
      stressAfterMission(pack, this.d.people, summary);
      const A = pack.base.meters.afterMission, kia = summary.usKIA || 0, down = summary.usDown || 0;
      if (summary.contact || kia > 0 || down > 0) {
        addTrust(pack, this.d, kia * A.trustPerKIA + down * A.trustPerDown + (kia <= 2 ? A.trustHeld : 0));
        addStanding(pack, this.d, kia * A.standingPerKIA + (kia <= 3 ? A.standingHeld : 0) + Math.min(A.standingEnemyCap, summary.enemyKIA || 0) * A.standingPerEnemy);
      } else { addTrust(pack, this.d, A.trustQuiet); addStanding(pack, this.d, A.standingQuiet); }
    }
    if (pack.base && summary.outcome === 'observed') { const fr = summary.enemyTotal ? Math.min(1, (summary.observed || 0) / summary.enemyTotal) : 0; addStanding(pack, this.d, (pack.base.meters.afterMission.standingObserved || 0) * fr); notes.push(fr > 0.5 ? 'S-2 has your count of the column. Battalion is pleased.' : fr > 0 ? 'S-2 got only part of a count. Better than nothing.' : 'S-2 got no count out of it.'); }
    if (pack.base && summary.outcome === 'compromised') addStanding(pack, this.d, pack.base.meters.afterMission.standingCompromised || 0);
    if (pack.base && summary.outcome === 'withdrawn') { addStanding(pack, this.d, pack.base.meters.afterMission.standingWithdrawn || 0); notes.push('The tasking was broken off. Company is not pleased.'); }
    if (hasSupply(pack) && tk) consume(pack, this.stock(pack), summary.supplyUse);
    if (hasTour(pack)) this.advanceCalendar(pack, tk && !orient ? pack.tour.daysPerMission : 0, notes);
    if (hasSupply(pack) && tk && !orient) this.supplyStep(pack, hasTour(pack) ? pack.tour.daysPerMission : 1, notes);
    if (tk) spendMission(pack, this.d);
    if (tk && this.d.squads && hasGarrison(pack)) { // the men left behind held the firebase while the patrol was out
      const stay = garrisonRule(pack, this.d.people, this.d.squads).stay; const gn = garrisonCheck(pack, this.d, stay.slice(), 1, !!(this.d.flags && this.d.flags.perimeter && this.d.flags.perimeter.v === 'tight' && this.d.cal - this.d.flags.perimeter.cal <= 2)); notes.push(...gn);
    }
    if (tk) { this.d.outCal = { cal: this.d.cal, squads: this.d.squads ? this.d.squads.slice() : ['sq1', 'sq2', 'sq3', 'wpn'] }; this.d.squads = null; }
    if (tk) this.d.lastMission = { contact: summary.contact ? 1 : 0, kia: summary.usKIA || 0, down: summary.usDown || 0, enemyKIA: summary.enemyKIA || 0, supportCalls: summary.supportCalls || 0 };
    if (tk && !orient && pack.paperwork) { this.d.aarDue = this.d.cal + 1; if ((summary.usKIA || 0) + (summary.usDown || 0) > 0) this.d.casDue = (this.d.casDue || 0) + (summary.usKIA || 0) + (summary.usDown || 0); if (summary.contact && (summary.usKIA || 0) <= 3) this.d.awardDue = this.d.cal + 1; }
    this.d.done++; this.d.index++; this.d.day++; this.d.next = seq[(Math.max(0, seq.indexOf(cur)) + 1) % seq.length];
    this.d.log.push({ n: this.d.done, mission: missionTitle, kia: summary.usKIA, down: summary.usDown, enemyKIA: summary.enemyKIA, notes });
    return notes;
  }
}
