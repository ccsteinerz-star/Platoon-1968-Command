import { hasCompany, pickTask, nextIntensity, debrief } from './company.js';
// Campaign state: the platoon persists between missions. No DOM here; the UI saves/loads the JSON.
// People are keyed by a slot id (element:role:nth) so replacements slot into the same job.
export class Campaign {
  constructor(data) {
    this.d = data || { index: 0, done: 0, people: {}, log: [], created: 0 };
    if (this.d.seed === undefined) this.d.seed = 1; // the campaign's own seed: which tasks the company commander hands out
    if (this.d.day === undefined) this.d.day = this.d.done || 0;
    if (this.d.intensity === undefined) this.d.intensity = null;
  }
  static fresh(seed = 1) { const c = new Campaign(null); c.d.seed = seed; return c; }
  static from(json) { try { const d = JSON.parse(json); return d && d.people ? new Campaign(d) : null; } catch { return null; } }
  toJSON() { return JSON.stringify(this.d); }
  get people() { return this.d.people; }
  // The next mission is stored by id, so adding or reordering missions in the pack never sends a saved campaign to the wrong one.
  // Old saves only had a number: it is read once against the pack's `legacySequence` (the order at that time).
  missionId(pack) {
    if (hasCompany(pack)) return this.task(pack).mission;
    const seq = pack.campaign.sequence;
    if (!this.d.next) { const old = pack.campaign.legacySequence || seq; this.d.next = old[(this.d.index || 0) % old.length]; }
    if (!seq.includes(this.d.next)) this.d.next = seq[0];
    return this.d.next;
  }
  // Today's tasking from the company commander (null when the pack has no company). Fixed for the day once handed out.
  task(pack) {
    if (!hasCompany(pack)) return null;
    if (this.d.intensity === null) this.d.intensity = pack.company.intensity.start;
    if (!this.d.task || this.d.task.day !== this.d.day || !pack.missions[this.d.task.mission]) this.d.task = { ...pickTask(pack, { seed: this.d.seed, day: this.d.day, intensity: this.d.intensity, people: this.d.people, lastTask: this.d.lastTask }), day: this.d.day };
    return this.d.task;
  }
  rosterView() { return { people: this.d.people }; }

  // Fold a finished mission into the roster. summary = World.summary() / result.
  apply(pack, summary, missionTitle) {
    const rules = pack.campaign.promotion, ex = ['green', 'seasoned', 'veteran'];
    const notes = [];
    // anyone who sat this mission out has recovered
    for (const [slot, p] of Object.entries(this.d.people)) if (p.status === 'recovering' && !summary.men.some((m) => m.slot === slot && !m.replacement)) { p.status = 'active'; notes.push(`${p.name} is back from the hospital.`); }
    for (const m of summary.men) {
      let p = this.d.people[m.slot];
      if (!p || m.replacement) { p = this.d.people[m.slot] = { name: m.name, rank: m.rank, role: m.role, exp: m.exp, kills: 0, contact: 0, wounds: 0, missions: 0, status: 'active', replacement: !!m.replacement }; if (m.replacement) notes.push(`${m.rank} ${m.name} arrives as a replacement (${m.role}).`); }
      p.missions++; p.kills += m.kills; p.rank = m.rank;
      if (summary.contact) p.contact++;
      if (m.wounds.length) p.wounds += m.wounds.length;
      if (m.isLt) { p.status = 'active'; continue; } // the player's own man always carries on
      if (m.status === 'dead') { p.status = 'kia'; notes.push(`${m.rank} ${m.name} (${m.role}) was killed in action.`); continue; }
      if (m.status === 'down' || m.evac) { p.status = 'recovering'; notes.push(`${m.rank} ${m.name} is evacuated and will miss the next mission.`); continue; }
      // survivors learn
      const i = ex.indexOf(p.exp);
      if (i === 0 && (p.contact >= rules.greenToSeasoned.minContactMissions || p.kills >= rules.greenToSeasoned.orKills) && summary.contact) { p.exp = 'seasoned'; notes.push(`${m.rank} ${m.name} is no longer green.`); }
      else if (i === 1 && (p.contact >= rules.seasonedToVeteran.minContactMissions || p.kills >= rules.seasonedToVeteran.orKills) && summary.contact) { p.exp = 'veteran'; notes.push(`${m.rank} ${m.name} has become a veteran.`); }
    }
    const seq = pack.campaign.sequence, cur = this.missionId(pack), tk = hasCompany(pack) ? this.task(pack) : null;
    if (tk) { notes.unshift(debrief(pack, summary)); this.d.lastTask = tk.id; this.d.intensity = nextIntensity(pack, this.d.intensity, summary); this.d.task = null; }
    this.d.done++; this.d.index++; this.d.day++; this.d.next = seq[(Math.max(0, seq.indexOf(cur)) + 1) % seq.length];
    this.d.log.push({ n: this.d.done, mission: missionTitle, kia: summary.usKIA, down: summary.usDown, enemyKIA: summary.enemyKIA, notes });
    return notes;
  }
}
