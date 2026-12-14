// The base hub (rear base or firebase): places to go, blocks of the day, the squad picker for a patrol, and the arrival scenes. Menus only (data: base.json, locations.json).
import { dateOf, areaMood } from '../../sim/company.js';
import { wordFor } from '../../sim/base/meters.js';
import { choicesOf, choiceState, squadChoices } from '../../sim/base/day.js';
import { vacancies } from '../../sim/base/personnel.js';
import { strip, showCards, decisionCount, showRoster, showSelf, showInTray, showDetails, showRequisitions, unreadCount, showPeople } from './fbui.js';
import { hasFb } from '../../sim/base/fbuild.js';
import { waitingOpen, formView } from '../../sim/base/cast.js';

const li = (arr) => `<ul class="rl">${arr.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const fill = (t, pack) => t.replace(/\{rear\}/g, pack.locations ? pack.locations.rear.name : 'the rear').replace(/\{co_rank\}/g, pack.company.commander.rank).replace(/\{co_name\}/g, pack.company.commander.name).replace(/\{callsign\}/g, pack.company.commander.callsign);

export function showBase(ui, pack, campaign, actions) {
  if (campaign.d.arrival) return showArrival(ui, pack, campaign, actions, 0);
  const C = pack.company, d = campaign.d, dy = campaign.day(pack), D = pack.base.days, rear = campaign.loc(pack) === 'rear';
  const people = Object.values(d.people), n = (st) => people.filter((p) => p.status === st).length;
  const last = d.log.length ? d.log[d.log.length - 1] : null;
  const notes = [...(d.dayNotes || []), ...(last ? last.notes.slice(0, 5) : [])];
  const short = people.filter((p) => p.status === 'active' && p.dep !== undefined && p.dep - d.cal <= pack.tour.shortTimerDays);
  const blocks = D.blockNames.map((b, i) => `<span style="margin-right:10px;${i < D.blocks - dy.left ? 'opacity:.4;text-decoration:line-through' : i === D.blocks - dy.left ? 'font-weight:bold' : ''}">${b}</span>`).join('');
  const t = dy.open ? campaign.task(pack) : null;
  const here = () => showBase(ui, pack, campaign, actions), un = unreadCount(d);
  const extra = [...(decisionCount(d) ? [[`Decisions waiting (${decisionCount(d)})`, () => showCards(ui, pack, campaign, actions, here)]] : []), [`In-tray${un ? ` (${un} new)` : ''}`, () => showInTray(ui, pack, campaign, actions, here)], ['The platoon (roster)', () => showRoster(ui, pack, campaign, actions, here)], ['Yourself', () => showSelf(ui, pack, campaign, actions, here)], ...(rear && pack.cast ? [['People at the base', () => showPeople(ui, pack, campaign, actions, here)]] : []), ['Requisitions', () => showRequisitions(ui, pack, campaign, actions, here)], ...(hasFb(pack) ? [[rear ? 'Squad details' : 'Work details and building', () => showDetails(ui, pack, campaign, actions, here)]] : [])];
  ui.showModal(`${strip(pack, campaign)}<h2>${campaign.locName(pack)}</h2>
    <p class="sub">${dateOf(pack, d.cal)} · day ${d.cal + 1} of ${pack.tour.tourDays}, ${Math.max(0, campaign.ltDaysLeft(pack) ?? 0)} days to your DEROS${rear ? ' · battalion base camp' : ` · the area is ${areaMood(d.intensity ?? C.intensity.start)}`}</p>
    <p>${blocks}<span class="sub">${dy.left ? `${dy.left} of ${D.blocks} left` : 'the day is used up'}</span></p>
    ${people.length > 1 ? `<p>2nd Platoon: <b>${n('active')}</b> fit for duty${n('recovering') ? `, <b>${n('recovering')}</b> in the aid station` : ''}${vacancies(d.people, d.vacant).length ? `, <b>${vacancies(d.people, d.vacant).length}</b> slot${vacancies(d.people, d.vacant).length === 1 ? '' : 's'} empty (replacements come in slowly)` : ''}.</p>` : '<p>2nd Platoon is at the base camp.</p>'}
    <p class="sub">${wordFor(pack.base.meters.trustWords, d.meters.trust)} ${wordFor(pack.base.meters.standingWords, d.meters.standing)}</p>
    ${short.length ? `<p class="sub">${short.length} short-timer${short.length === 1 ? '' : 's'}: ${short.map((p) => p.name).join(', ')}.</p>` : ''}
    ${notes.length ? `<p class="sub">Since yesterday:</p>${li(notes)}` : ''}
    ${rear && waitingOpen(pack, d).length ? `<p><b>Still to sort out before the company moves:</b></p>${li(waitingOpen(pack, d).map((t) => `${t.label} <span class="sub">(${pack.base.places.find((x) => x.id === t.place).name}${d.cal - (d.arrivalCal || 0) >= t.grace ? ', overdue' : ''})</span>`))}` : ''}
    ${rear && campaign.orientOpen(pack) ? `<p><b>${pack.base.orientation.offer}</b></p>` : ''}
    ${rear ? '<p class="sub">The company has not been tasked yet. Word is that it will be sent forward to a firebase soon.</p>' : t ? `<p class="sub">${C.commander.rank} ${C.commander.name} has a tasking for you. ${d.coForward ? 'Read it at the company CP.' : 'It came over the radio from battalion.'}</p>` : `<p class="sub">${D.quietDay}</p>`}`,
  [...extra, ...campaign.places(pack).map((pl) => [pl.name, () => showPlace(ui, pack, campaign, actions, pl.id)]),
    ...(campaign.pendingThings(pack).length ? [] : [['Advance to the next thing that needs you', () => { const r = campaign.skipIdle(pack); actions.save(); actions.next(); }]]),
    [dy.left || dy.open ? 'End the day' : 'Turn in for the night', () => showDayEnd(ui, pack, campaign, actions)], ['Menu', () => actions.menu()]]);
}

// Fill-in-the-blank paperwork: pick one option per blank; some are the truth and some are lies that may be checked later.
export function showForm(ui, pack, campaign, actions, placeId, ch) {
  const F = formView(pack, campaign.d, ch.form), picks = F.fields.map((f) => (f.options[0] ? f.options[0].j : 0)), man = ch.arg ? campaign.d.people[ch.arg] : null;
  const render = () => {
    ui.showModal(`${strip(pack, campaign)}<h2>${F.title}${man ? `: ${man.name}` : ''}</h2><p>${F.intro}</p>${F.factsLine ? `<p class="sub"><i>${F.factsLine}</i></p>` : ''}${F.fields.map((f, i) => `<p><b>${f.label}:</b><br>${f.options.map((o) => `<label style="display:block;margin:2px 0"><input type="radio" name="f${i}" data-f="${i}" value="${o.j}"${picks[i] === o.j ? ' checked' : ''}> ${o.text}</label>`).join('')}</p>`).join('')}`,
      [['Sign and file it', () => { const r = campaign.file(pack, placeId, ch.id, picks); actions.save(); showPlace(ui, pack, campaign, actions, placeId, r.text + (r.fx && r.fx.length ? ` [${r.fx.join('; ')}]` : '')); }], ['Not now', () => showPlace(ui, pack, campaign, actions, placeId)]]);
    ui.modal.querySelectorAll('input[data-f]').forEach((b) => b.addEventListener('change', () => { picks[+b.dataset.f] = +b.value; }));
  };
  render();
}

export function showPlace(ui, pack, campaign, actions, placeId, msg, pickFor) {
  const pl = pack.base.places.find((p) => p.id === placeId), dy = campaign.day(pack), D = pack.base.days;
  if (pl.special === 'supply' && !choicesOf(pack, campaign.d, pl).length) return ui.showSupply(pack, campaign, actions); // a supply room with errands or people goes through the normal place screen and offers the stock as a button
  const back = ['Back to the base', () => showBase(ui, pack, campaign, actions)];
  const head = `${strip(pack, campaign)}<h2>${pl.name}</h2><p class="sub">${pl.blurb} ${dy.left} part${dy.left === 1 ? '' : 's'} of the day left.</p>`;
  let body2 = '';
  const body = msg ? (Array.isArray(msg) ? li(msg) : `<p>${msg}</p>`) : '';
  if (pl.special === 'rr') return ui.showModal(`${head}<p>${pack.base.rr.text}</p><p class="sub">You are eligible from day ${pack.base.rr.from + 1}. You put in for it at the company CP when you are at the firebase.</p>`, [back]);
  if (pickFor) { // which squad?
    return ui.showModal(`${head}<p>${pickFor.label}: which squad?</p>`, [...squadChoices(pack, campaign.d).map((s) => [s.name, () => showPlace(ui, pack, campaign, actions, placeId, campaign.visit(pack, placeId, pickFor.id, s.id).text)]), ['Never mind', () => showPlace(ui, pack, campaign, actions, placeId)]]);
  }
  const btns = [];
  if (pl.id === 'cp' && dy.open) {
    const t = campaign.task(pack), go = () => (t.kind === 'detail' ? showDetailTask(ui, pack, campaign, actions, t) : showSquadPicker(ui, pack, campaign, actions));
    btns.push([dy.canGoOut ? `Go out: ${t.title} (takes ${D.missionBlocks} parts of the day)` : `Go out: ${t.title} (needs ${D.missionBlocks} parts of the day, ${dy.left} left)`, dy.canGoOut ? go : () => showPlace(ui, pack, campaign, actions, placeId, 'There is not enough of the day left to go out. Company will expect you tomorrow.')]);
  }
  if (pl.id === 'orderly' && campaign.orientOpen(pack)) {
    const O = pack.base.orientation, t = campaign.task(pack), un = waitingOpen(pack, campaign.d).filter((x) => x.orient).length;
    btns.push([dy.canGoOut ? `Go out: ${O.title} (takes ${D.missionBlocks} parts of the day)` : `Go out: ${O.title} (needs ${D.missionBlocks} parts of the day, ${dy.left} left)`, dy.canGoOut ? () => showSquadPicker(ui, pack, campaign, actions) : () => showPlace(ui, pack, campaign, actions, placeId, 'There is not enough of the day left. The first sergeant says tomorrow will do.')]);
    if (un) body2 = O.labelUndone.replace('{n}', un).replace('{s}', un === 1 ? '' : 's');
  }
  if (pl.id === 'cp' && campaign.canRR(pack)) btns.push([`Put in for R&R (${pack.base.rr.days} days away)`, () => { const l = campaign.takeRR(pack); actions.save(); showBase(ui, pack, campaign, actions); }]);
  if (pl.id === 'personnel' && campaign.canLeave && campaign.canLeave(pack)) btns.push([`Put men in for leave (up to ${pack.rear.leave.quota})`, () => showLeave(ui, pack, campaign, actions)]);
  for (const ch of choicesOf(pack, campaign.d, pl)) {
    const st = ch.info ? 'ok' : choiceState(pack, campaign.d, ch, pl.id), tag = ch.cost ? ` (uses ${ch.cost} part${ch.cost === 1 ? "" : "s"} of the day)` : '';
    const label = st === 'done' ? `${ch.label} (done today)` : st === 'noblock' ? `${ch.label} (no time left)` : ch.label + tag;
    btns.push([label, () => {
      if ((ch.wait || ch.scene) && campaign.approaches(pack, placeId, ch.id).length && st === 'ok') return showCheck(ui, pack, campaign, actions, placeId, ch);
      if (ch.form) return showForm(ui, pack, campaign, actions, placeId, ch);
      if (ch.info) return showPlace(ui, pack, campaign, actions, placeId, campaign.info(pack, ch.info));
      if (st !== 'ok') return showPlace(ui, pack, campaign, actions, placeId, st === 'done' ? 'You have already done that today.' : 'There is not enough of the day left.');
      if (ch.pick) return showPlace(ui, pack, campaign, actions, placeId, null, ch);
      const r = campaign.visit(pack, placeId, ch.id); actions.save(); showPlace(ui, pack, campaign, actions, placeId, r.text);
    }]);
  }
  if (pl.special === 'supply') btns.push(['Stock, loadout and requisitions', () => ui.showSupply(pack, campaign, actions)]);
  btns.push(back);
  const cpText = pl.id === 'cp' && dy.open && !msg ? `<p><i>&ldquo;${campaign.task(pack).order}&rdquo;</i></p>${campaign.task(pack).intel ? `<p class="sub">${campaign.task(pack).override.brief.split('Intelligence:').pop().trim() ? 'Intelligence:' + campaign.task(pack).override.brief.split('Intelligence:').pop() : ''}</p>` : ''}` : '';
  const orderText = pl.id === 'orderly' && campaign.orientOpen(pack) && !msg ? `<p><i>${pack.base.orientation.offer}</i></p>` : '';
  ui.showModal(head + orderText + (body2 ? `<p class="sub"><b>${body2}</b></p>` : '') + cpText + body, btns);
}

// Which squads go out. Headquarters always goes; the squads that stay hold the firebase and can be probed or attacked while the patrol is out.
// (With no roster yet, the very first patrol, or a task that needs everyone, the whole platoon goes and there is no picker.)
export function showSquadPicker(ui, pack, campaign, actions, onGo) {
  const begin = onGo || (() => actions.begin());
  const t = campaign.task(pack);
  if (!pack.locations || t.fullPlatoon || !campaign.squadList(pack).some((q) => q.men > 0)) { campaign.setSquads(pack, null); actions.save(); return begin(); }
  const list = campaign.squadList(pack).filter((s) => s.men > 0);
  const state = {}; list.forEach((s) => (state[s.id] = true));
  // default: send everything the garrison rule allows (keep the biggest rifle squad home if needed)
  const outOf = () => list.filter((s) => state[s.id]).map((s) => s.id);
  while (!campaign.garrison(pack, outOf()).ok && list.some((s) => state[s.id])) { const stay = list.filter((s) => state[s.id]).sort((a, b) => b.men - a.men)[0]; state[stay.id] = false; }
  const render = () => {
    const g = campaign.garrison(pack, outOf()), going = list.filter((s) => state[s.id]).reduce((a, s) => a + s.men, 0);
    ui.showModal(`<h2>Who goes?</h2><p class="sub">${t.title}. Headquarters (you, the radio, the medic) always goes. The squads that stay hold the firebase.</p>
      ${list.map((s) => `<label style="display:block;margin:4px 0"><input type="checkbox" data-sq="${s.id}"${state[s.id] ? ' checked' : ''}> <b>${s.name}</b> <span class="sub">${s.men} men</span></label>`).join('')}
      <p class="${g.ok ? 'sub' : 'bad'}">Going out: ${going} men besides headquarters. Staying on the perimeter: ${g.stay.length} (at least ${g.minMen} must stay).${g.ok ? '' : ' Keep another squad at home.'}</p>`,
    [[g.ok && going > 0 ? 'Go out' : 'Go out (not allowed)', () => { if (g.ok && going > 0) { campaign.setSquads(pack, outOf()); actions.save(); begin(); } else render(); }], ['Back', () => showBase(ui, pack, campaign, actions)]]);
    ui.modal.querySelectorAll('input[data-sq]').forEach((b) => b.addEventListener('change', () => { state[b.dataset.sq] = b.checked; render(); }));
  };
  render();
}

// New game: reception, in-processing, assignment. Skippable. Choices have small effects on trust and standing.
export function showArrival(ui, pack, campaign, actions, i) {
  const steps = pack.base.arrival.steps, st = steps[i];
  if (!st) { campaign.endArrival(pack); actions.save(); return showBase(ui, pack, campaign, actions); }
  ui.showModal(`<h2>${st.title}</h2><p class="sub">${campaign.locName(pack)} · ${dateOf(pack, campaign.d.cal)} · step ${i + 1} of ${steps.length}</p><p>${fill(st.text, pack)}</p>`,
    [...st.choices.map((c) => [c.label, () => { const fx = campaign.sceneEffects(pack, c.effects); actions.save(); ui.showModal(`<h2>${st.title}</h2><p>${fill(c.text, pack)}</p>${fx.length ? `<p class="sub">[${fx.join('; ')}]</p>` : ''}`, [[i + 1 < steps.length ? 'Continue' : 'Finish in-processing', () => showArrival(ui, pack, campaign, actions, i + 1)]]); }]),
      ['Skip the arrival', () => { campaign.endArrival(pack); actions.save(); showBase(ui, pack, campaign, actions); }]]);
}

export function showDayEnd(ui, pack, campaign, actions) {
  const dy = campaign.day(pack);
  const go = () => { campaign.endDay(pack); actions.save(); actions.next(); };
  if (dy.open && !campaign.orientOpen(pack)) ui.showModal(`<h2>End the day?</h2><p>Company has a tasking open and the platoon has not gone out. Ending the day now will be noticed at battalion.</p>`, [['End the day anyway', go], ['Not yet', () => showBase(ui, pack, campaign, actions)]]);
  else go(); // nothing is waiting on you: no need to ask
}

// A non-combat detail: pick the squads, make the decision, read what happened. No map fight.
export function showDetailTask(ui, pack, campaign, actions, t) {
  const D = pack.details.details[t.id], here = () => showBase(ui, pack, campaign, actions);
  const decide = (squads) => ui.showModal(`${strip(pack, campaign)}<h2>${t.title}</h2><p>${t.override.brief}</p><p>${D.intro}</p>`, [...D.choices.map((c) => [c.label, () => {
    const r = campaign.runDetail(pack, c.id, squads); actions.save();
    ui.showModal(`${strip(pack, campaign)}<h2>${t.title}</h2><p>${r.text}</p>${r.notes.length ? li(r.notes) : ''}`, [['Back to the base', here]]);
  }]), ['Not now', here]]);
  const list = campaign.squadList(pack).filter((s) => s.men > 0);
  if (!pack.locations || t.fullPlatoon || !list.length) return decide(null);
  showSquadPicker(ui, pack, campaign, actions, () => decide(campaign.d.squads));
}

// Passes: pick up to the quota of men for leave in Saigon. They go for the rest of the stand-down and report back when it ends (some in trouble).
export function showLeave(ui, pack, campaign, actions) {
  const o = campaign.leaveOffer(pack);
  ui.showModal(`<h2>Passes</h2><p>${o.text}</p><div class="leave" style="max-height:44vh;overflow:auto;padding-right:6px;border-top:1px solid #3a4630;border-bottom:1px solid #3a4630;margin:6px 0">${o.candidates.map((c) => `<label style="display:block;margin:2px 0"><input type="checkbox" data-slot="${c.slot}"> ${c.rank} ${c.name} <span class="sub">${c.role}, ${c.exp}, morale ${Math.round(c.morale ?? pack.rear.morale.start)}</span></label>`).join('')}</div><label style="display:block;margin:6px 0"><input type="checkbox" id="pad"> Slip one more name onto the list than the quota allows (the S-1 may count)</label>`,
    [['Send them on leave', () => { campaign.setLeave(pack, [...ui.modal.querySelectorAll('input[data-slot]:checked')].map((i) => i.dataset.slot), ui.modal.querySelector('#pad').checked); actions.save(); showBase(ui, pack, campaign, actions); }], ['Nobody goes', () => { campaign.setLeave(pack, []); actions.save(); showBase(ui, pack, campaign, actions); }], ['Back', () => showBase(ui, pack, campaign, actions)]]);
  const boxes = [...ui.modal.querySelectorAll('input[data-slot]')], padBox = ui.modal.querySelector('#pad');
  const lim = () => o.quota + (padBox.checked ? 1 : 0);
  const upd = () => { const n = boxes.filter((x) => x.checked).length; boxes.forEach((x) => { x.disabled = !x.checked && n >= lim(); }); };
  boxes.forEach((b) => b.addEventListener('change', upd)); padBox.addEventListener('change', upd);
}

// A skill check at the rear: pick an approach (the skill and the odds are shown), roll, read what happened.
export function showCheck(ui, pack, campaign, actions, placeId, ch) {
  const sc = pack.checks.scenes[ch.scene || ch.wait], ap = campaign.approaches(pack, placeId, ch.id), back = () => showPlace(ui, pack, campaign, actions, placeId);
  let adv = false;
  const render = () => {
    const word = (c) => c >= 75 ? 'likely' : c >= 50 ? 'even' : c >= 30 ? 'risky' : 'long shot';
    ui.showModal(`${strip(pack, campaign)}<h2>${ch.label}</h2><p>${sc.intro}</p>
      <p class="sub">Each approach is a roll: a twenty-sided die plus your skill against a difficulty. Your skills come from who you are and are lowered by stress.</p>
      <label style="display:block;margin:6px 0"><input type="checkbox" id="adv"${adv ? ' checked' : ''}> ${pack.checks.effort.label}: ${pack.checks.effort.note}</label>`,
    [...ap.map((a) => [`${a.label} · ${a.skillName} ${a.mod >= 0 ? '+' : ''}${a.mod} vs ${a.dc} · ${adv ? a.chanceAdv : a.chance}% (${word(adv ? a.chanceAdv : a.chance)})`, () => roll(a)]), ['Not now', back]]);
    ui.modal.querySelectorAll('.btns .btn').forEach((b, i) => { if (ap[i]) b.title = ap[i].text; });
    const cb = ui.modal.querySelector('#adv'); if (cb) cb.onchange = () => { adv = cb.checked; render(); };
  };
  const roll = (a) => {
    const r = campaign.attempt(pack, placeId, ch.id, a.id, adv); actions.save();
    if (!r.ok) return showPlace(ui, pack, campaign, actions, placeId, r.text);
    const k = r.check, G = { crit: 'CRITICAL SUCCESS', success: 'SUCCESS', partial: 'PARTLY', fail: 'FAILED', botch: 'BOTCHED' }[k.grade], col = { crit: '#8fd36b', success: '#8fd36b', partial: '#e0b43c', fail: '#e07a5a', botch: '#e05a5a' }[k.grade];
    ui.showModal(`${strip(pack, campaign)}<h2>${ch.label}</h2><p class="sub">${a.label}</p>
      <p style="font:700 22px ui-monospace,monospace">d20: ${k.rolls.map((x) => `[${x}]`).join(' ')}${k.rolls.length > 1 ? ' (best)' : ''} ${k.mod >= 0 ? '+' : '-'} ${Math.abs(k.mod)} ${k.skillName.toLowerCase()} = ${k.total} <span class="sub">vs ${k.dc}</span></p>
      <p style="font:700 18px sans-serif;color:${col}">${G}</p><p>${r.text}</p>${k.done ? '' : ch.castId ? '<p class="sub">He will not be asked again for a few days.</p>' : '<p class="sub">The errand is still open. You can try another way tomorrow.</p>'}`, [['Back', back]]);
  };
  render();
}
