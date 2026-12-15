// The event feed: only what matters. Four severities; routine lines collapse into one weekly summary. Every line says what changed and why.
export const SEV = ['routine', 'notable', 'important', 'critical'];
export const sevRank = (s) => SEV.indexOf(s);

export function push(pack, d, sev, text, why) {
  d.feed.push({ week: d.week, sev, text, why: why || '' });
  const max = pack.career_config.feedMax; if (d.feed.length > max) d.feed.splice(0, d.feed.length - max);
}
// the weekly summary line: the routine items of the week, joined; the items themselves are dropped from the feed
export function collapseWeek(pack, d, week) {
  const rout = d.feed.filter((f) => f.week === week && f.sev === 'routine');
  if (!rout.length) return null;
  d.feed = d.feed.filter((f) => !(f.week === week && f.sev === 'routine'));
  const line = `Week ${week + 1}: ${rout.map((f) => f.text).join(' ')}`;
  d.diary.push({ week, text: line });
  d.feed.push({ week, sev: 'notable', text: line, why: 'weekly summary' });
  return line;
}
// what the player sees: notable and above, newest first
export const visible = (d, minSev = 'notable', n = 40) => d.feed.filter((f) => sevRank(f.sev) >= sevRank(minSev)).slice(-n).reverse();
