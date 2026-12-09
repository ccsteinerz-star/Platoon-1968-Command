// Campaign state: the platoon persists between missions. No DOM here; the UI saves/loads the JSON.
// People are keyed by a slot id (element:role:nth) so replacements slot into the same job.
export class Campaign {
  constructor(data) {
    this.d = data || { index: 0, done: 0, people: {}, log: [], created: 0 };
  }
  static fresh() { return new Campaign(null); }
  static from(json) { try { const d = JSON.parse(json); return d && d.people ? new Campaign(d) : null; } catch { return null; } }
  toJSON() { return JSON.stringify(this.d); }
  get people() { return this.d.people; }
  // The next mission is stored by id, so adding or reordering missions in the pack never sends a saved campaign to the wrong one.
  // Old saves only had a number: it is read once against the pack's `legacySequence` (the order at that time).
  missionId(pack) {
    const seq = pack.campaign.sequence;
    if (!this.d.next) { const old = pack.campaign.legacySequence || seq; this.d.next = old[(this.d.index || 0) % old.length]; }
    if (!seq.includes(this.d.next)) this.d.next = seq[0];
    return this.d.next;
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
    const seq = pack.campaign.sequence, cur = this.missionId(pack);
    this.d.done++; this.d.index++; this.d.next = seq[(seq.indexOf(cur) + 1) % seq.length];
    this.d.log.push({ n: this.d.done, mission: missionTitle, kia: summary.usKIA, down: summary.usDown, enemyKIA: summary.enemyKIA, notes });
    return notes;
  }
}
