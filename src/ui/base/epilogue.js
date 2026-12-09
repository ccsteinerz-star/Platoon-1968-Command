// The end of a campaign: the Lieutenant's fate and what became of the men he led. Text lives in base.json (epilogue).
import { dateOf } from '../../sim/company.js';

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function showEpilogue(ui, pack, campaign, actions) {
  const d = campaign.d, E = pack.base.epilogue, why = E.reasons[d.over.reason] || E.reasons.tour;
  const people = Object.values(campaign.people), lt = people.find((p) => p.lt);
  const lost = d.log.reduce((a, l) => a + (l.kia || 0), 0), enemy = d.log.reduce((a, l) => a + (l.enemyKIA || 0), 0);
  const fate = (p) => (E.fates[p.status] || '').replace('{perm}', p.perm || 'was badly hurt').replace('{date}', p.diedCal !== undefined ? dateOf(pack, p.diedCal) : 'date unknown') + (p.held ? ' ' + E.fates.held : '');
  const men = people.filter((p) => !p.lt).sort((a, b) => (a.status === 'kia' ? 0 : 1) - (b.status === 'kia' ? 0 : 1) || a.name.localeCompare(b.name));
  const ltLine = d.over.reason === 'lt_killed' ? `${esc(lt.rank)} ${esc(lt.name)} was killed in action on ${dateOf(pack, d.over.cal)}${d.over.where ? ' (' + esc(d.over.where) + ')' : ''}. He was ${lt.age || 'young'}, from ${esc(lt.town || 'home')}.`
    : `${esc(lt ? lt.name : 'The Lieutenant')} came home. ${lt && lt.hurt ? 'He was wounded ' + lt.hurt + ' time' + (lt.hurt === 1 ? '' : 's') + '.' : ''}`;
  ui.showModal(`<h2>${esc(why.title)}</h2><p class="sub">${dateOf(pack, d.cal)} · ${d.cal} days in country</p>
    <p>${esc(why.text)}</p><p>${ltLine}</p>
    ${d.lt && d.lt.statement ? `<p class="sub">You once told yourself: &ldquo;${esc(d.lt.statement)}&rdquo;</p>` : ''}
    <table class="aar"><tr><td>Missions led</td><td>${d.done}</td></tr><tr><td>Men killed under your command</td><td>${lost}</td></tr><tr><td>Enemy killed or put down</td><td>${enemy}</td></tr><tr><td>Men who finished their tours and went home</td><td>${people.filter((p) => p.status === 'rotated').length}</td></tr></table>
    <h3>The men you led</h3><div style="max-height:30vh;overflow:auto"><ul class="sub" style="padding-left:18px">${men.map((p) => `<li><b>${esc(p.rank || '')} ${esc(p.name)}</b>${p.town ? ' of ' + esc(p.town) : ''}: ${esc(fate(p))}</li>`).join('')}</ul></div>`,
  [['Menu', () => actions.menu()], ['Reset the campaign', () => actions.resetCampaign()]]);
}
