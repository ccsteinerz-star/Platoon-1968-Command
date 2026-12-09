// The base hub: places to go, blocks of the day, and the day's report. Menus only (data: base.json).
import { dateOf, areaMood } from '../../sim/company.js';
import { wordFor } from '../../sim/base/meters.js';
import { choiceState, squadChoices } from '../../sim/base/day.js';
import { vacancies } from '../../sim/base/personnel.js';

const li = (arr) => `<ul class="rl">${arr.map((x) => `<li>${x}</li>`).join('')}</ul>`;

export function showBase(ui, pack, campaign, actions) {
  const C = pack.company, d = campaign.d, dy = campaign.day(pack), D = pack.base.days;
  const people = Object.values(d.people), n = (st) => people.filter((p) => p.status === st).length;
  const last = d.log.length ? d.log[d.log.length - 1] : null;
  const notes = [...(d.dayNotes || []), ...(last ? last.notes.slice(0, 5) : [])];
  const short = people.filter((p) => p.status === 'active' && p.dep !== undefined && p.dep - d.cal <= pack.tour.shortTimerDays);
  const blocks = D.blockNames.map((b, i) => `<span style="margin-right:10px;${i < D.blocks - dy.left ? 'opacity:.4;text-decoration:line-through' : i === D.blocks - dy.left ? 'font-weight:bold' : ''}">${b}</span>`).join('');
  const t = dy.open ? campaign.task(pack) : null;
  ui.showModal(`<h2>${C.firebase.name}</h2>
    <p class="sub">${dateOf(pack, d.cal)} · day ${d.cal + 1} of ${pack.tour.tourDays}, ${Math.max(0, campaign.ltDaysLeft(pack) ?? 0)} days to your DEROS · the area is ${areaMood(d.intensity ?? C.intensity.start)}</p>
    <p>${blocks}<span class="sub">${dy.left ? `${dy.left} of ${D.blocks} left` : 'the day is used up'}</span></p>
    ${people.length > 1 ? `<p>2nd Platoon: <b>${n('active')}</b> fit for duty${n('recovering') ? `, <b>${n('recovering')}</b> in the aid station` : ''}${vacancies(d.people, d.vacant).length ? `, <b>${vacancies(d.people, d.vacant).length}</b> slot${vacancies(d.people, d.vacant).length === 1 ? '' : 's'} empty (replacements come in slowly)` : ''}.</p>` : '<p>2nd Platoon has just arrived at the firebase.</p>'}
    <p class="sub">${wordFor(pack.base.meters.trustWords, d.meters.trust)} ${wordFor(pack.base.meters.standingWords, d.meters.standing)}</p>
    ${short.length ? `<p class="sub">${short.length} short-timer${short.length === 1 ? '' : 's'}: ${short.map((p) => p.name).join(', ')}.</p>` : ''}
    ${notes.length ? `<p class="sub">Since yesterday:</p>${li(notes)}` : ''}
    ${t ? `<p class="sub">${C.commander.rank} ${C.commander.name} has a tasking for you. Read it at the TOC.</p>` : `<p class="sub">${D.quietDay}</p>`}`,
  [...pack.base.places.map((pl) => [pl.name, () => showPlace(ui, pack, campaign, actions, pl.id)]),
    [dy.left || dy.open ? 'End the day' : 'Turn in for the night', () => showDayEnd(ui, pack, campaign, actions)], ['Menu', () => actions.menu()]]);
}

export function showPlace(ui, pack, campaign, actions, placeId, msg, pickFor) {
  const pl = pack.base.places.find((p) => p.id === placeId), dy = campaign.day(pack), D = pack.base.days;
  if (pl.special === 'supply') return ui.showSupply(pack, campaign, actions);
  const back = ['Back to the base', () => showBase(ui, pack, campaign, actions)];
  const head = `<h2>${pl.name}</h2><p class="sub">${pl.blurb} ${dy.left} block${dy.left === 1 ? '' : 's'} left.</p>`;
  const body = msg ? (Array.isArray(msg) ? li(msg) : `<p>${msg}</p>`) : '';
  if (pickFor) { // which squad?
    return ui.showModal(`${head}<p>${pickFor.label}: which squad?</p>`, [...squadChoices(pack, campaign.d).map((s) => [s.name, () => showPlace(ui, pack, campaign, actions, placeId, campaign.visit(pack, placeId, pickFor.id, s.id).text)]), ['Never mind', () => showPlace(ui, pack, campaign, actions, placeId)]]);
  }
  const btns = [];
  if (pl.id === 'toc' && dy.open) {
    const t = campaign.task(pack);
    btns.push([dy.canGoOut ? `Go out: ${t.title} (${D.missionBlocks} blocks)` : `Go out: ${t.title} (needs ${D.missionBlocks} blocks, ${dy.left} left)`, dy.canGoOut ? () => actions.begin() : () => showPlace(ui, pack, campaign, actions, placeId, 'There is not enough of the day left to go out. Company will expect you tomorrow.')]);
  }
  for (const ch of pl.choices) {
    const st = ch.info ? 'ok' : choiceState(pack, campaign.d, ch, pl.id), tag = ch.cost ? ` (${ch.cost} block)` : '';
    const label = st === 'done' ? `${ch.label} (done today)` : st === 'noblock' ? `${ch.label} (no time left)` : ch.label + tag;
    btns.push([label, () => {
      if (ch.info) return showPlace(ui, pack, campaign, actions, placeId, campaign.info(pack, ch.info));
      if (st !== 'ok') return showPlace(ui, pack, campaign, actions, placeId, st === 'done' ? 'You have already done that today.' : 'There is not enough of the day left.');
      if (ch.pick) return showPlace(ui, pack, campaign, actions, placeId, null, ch);
      const r = campaign.visit(pack, placeId, ch.id); actions.save(); showPlace(ui, pack, campaign, actions, placeId, r.text);
    }]);
  }
  btns.push(back);
  ui.showModal(head + (pl.id === 'toc' && dy.open && !msg ? `<p><i>&ldquo;${campaign.task(pack).order}&rdquo;</i></p>` : '') + body, btns);
}

export function showDayEnd(ui, pack, campaign, actions) {
  const dy = campaign.day(pack);
  const go = () => { const lines = campaign.endDay(pack); actions.save(); actions.next(); };
  if (dy.open) ui.showModal(`<h2>End the day?</h2><p>Company has a tasking open and the platoon has not gone out. Ending the day now will be noticed at battalion.</p>`, [['End the day anyway', go], ['Not yet', () => showBase(ui, pack, campaign, actions)]]);
  else ui.showModal(`<h2>End the day?</h2><p>${dy.left ? `You have ${dy.left} block${dy.left === 1 ? '' : 's'} left.` : 'The day is used up.'} The platoon rests and the calendar moves on.</p>`, [['End the day', go], ['Not yet', () => showBase(ui, pack, campaign, actions)]]);
}
