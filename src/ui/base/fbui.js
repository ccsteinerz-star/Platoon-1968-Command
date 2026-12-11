// Base screens that show what is going on: the status strip, the roster, the Lieutenant's own view, the firebase work details,
// the requisition tracker and the in-tray. Menus only. Data: fbuild.json, base.json, supply.json.
import { kitWord } from '../../sim/base/day.js';
import { castList, metCount } from '../../sim/base/cast.js';
import { dateOf } from '../../sim/company.js';
import { wordFor, stressOf, symptomOf } from '../../sim/base/meters.js';
import { moraleOf } from '../../sim/rear.js';
import { vacancies } from '../../sim/base/personnel.js';
import { orderStatus, lineText } from '../../sim/supply.js';
import { openCards, cardText } from '../../sim/base/events.js';
import { fb, hasFb, detailsFor, defenseOf, progress, stateWord, etaDays, setDetail, toTop, moveInQueue, menBySquad, sqName, readyOf, activityText, structDef, detailDef } from '../../sim/base/fbuild.js';

const li = (arr) => `<ul class="rl">${arr.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const label = (p) => `${p.rank ? p.rank + ' ' : ''}${p.name}`;
export const moraleWord = (m) => (m >= 75 ? 'high' : m >= 55 ? 'steady' : m >= 40 ? 'low' : 'bad');
const moraleColor = (m) => (m >= 55 ? '#8fd16a' : m >= 40 ? '#e0b43c' : '#ff6a5a');

export function platoonMorale(pack, d) { const a = Object.values(d.people).filter((p) => p.status === 'active' && !p.lt); return a.length ? a.reduce((s, p) => s + moraleOf(pack, p), 0) / a.length : 0; }
export function decisionCount(d) { return d.cards ? d.cards.open.length : 0; }
export function unreadCount(d) { return (d.unread || 0) + ((d.dayNotes || []).length && !d.notesSeen ? (d.dayNotes || []).length : 0); }

// the strip on every base screen: time, pending things, the platoon's state
export function strip(pack, campaign) {
  const d = campaign.d, dy = campaign.day(pack), D = pack.base.days, f0 = fb(pack, d), f = f0 && !f0.rear ? f0 : null, ppl = Object.values(d.people);
  const fit = ppl.filter((p) => p.status === 'active').length, hurt = ppl.filter((p) => p.status === 'recovering').length, vac = vacancies(d.people, d.vacant).length;
  const mor = platoonMorale(pack, d), orders = (d.orders || []).length, late = (d.orders || []).filter((o) => o.late).length, un = unreadCount(d);
  const bits = [
    `<b>${dateOf(pack, d.cal)}</b> · day ${d.cal + 1}`, dy ? `${dy.left ? D.blockNames[Math.min(D.blockNames.length - 1, D.blocks - dy.left)] : 'night'}` : '',
    `Platoon <b>${fit}</b> fit${hurt ? `, ${hurt} hurt` : ''}${vac ? `, ${vac} slot${vac === 1 ? '' : 's'} empty` : ''}`,
    `Morale <b style="color:${moraleColor(mor)}">${moraleWord(mor)}</b>`,
    f ? `${f.site} <b>${Math.round(defenseOf(pack, f) * 100)}%</b> built` : (campaign.loc(pack) === 'rear' ? 'Rear base' : ''),
    dy && dy.open ? '<b style="color:#e0b43c">Tasking open</b>' : '',
    orders ? `${orders} requisition${orders === 1 ? '' : 's'} on the way${late ? ` (${late} late)` : ''}` : '',
    decisionCount(d) ? `<b style="color:#ff9a5a">${decisionCount(d)} decision${decisionCount(d) === 1 ? '' : 's'} waiting</b>` : '',
    un ? `<b style="color:#8fd1ff">${un} unread</b>` : '',
  ].filter(Boolean);
  return `<div class="stripbar">${bits.join(' <span class="sep">|</span> ')}</div>`;
}

// ---- requisition tracker
export function trackerHtml(pack, campaign) {
  const d = campaign.d, rows = [];
  for (const o of d.orders || []) { const st = orderStatus(o, d.cal), eta = o.due - d.cal; rows.push(`<tr><td>${dateOf(pack, o.placed)}</td><td>${lineText(pack, o.lines)}</td><td><b style="color:${st === 'delayed' ? '#e0b43c' : '#8fd1ff'}">${st}</b></td><td>${eta > 0 ? `due in ${eta} day${eta === 1 ? '' : 's'}` : 'due today'}</td></tr>`); }
  for (const o of d.orderLog || []) { const bad = /denied|lost/.test(o.status); rows.push(`<tr><td>${dateOf(pack, o.placed)}</td><td>${lineText(pack, o.lines)}</td><td><b style="color:${bad ? '#ff6a5a' : o.status === 'filled' ? '#8fd16a' : '#e0b43c'}">${o.status}</b></td><td>${dateOf(pack, o.cal)}: ${o.text}</td></tr>`); }
  return rows.length ? `<table class="aar"><tr><td><b>Ordered</b></td><td><b>What</b></td><td><b>Status</b></td><td><b>When</b></td></tr>${rows.join('')}</table>` : '<p class="sub">Nothing has been ordered.</p>';
}
export function showRequisitions(ui, pack, campaign, actions, back) {
  campaign.d.unread = 0;
  ui.showModal(`${strip(pack, campaign)}<h2>Requisitions</h2><p class="sub">Everything you have asked battalion supply for. Delayed means the convoy is late. Denied means they turned you down: battalion remembers how you stand.</p>${trackerHtml(pack, campaign)}`, [['Back', back]]);
}

// ---- roster
export function menRows(pack, campaign) {
  const d = campaign.d, f = fb(pack, d), rows = [];
  for (const el of pack.oob.platoon.elements) {
    const men = Object.entries(d.people).filter(([k]) => k.split(':')[0] === el.id).sort((a, b) => a[0].localeCompare(b[0]));
    for (const [slot, p] of men) {
      if (['kia', 'rotated'].includes(p.status)) continue;
      const mo = moraleOf(pack, p), sy = symptomOf(pack, p), warns = [];
      let cond = 'Fit';
      if (p.status === 'recovering') { const n = p.returnCal !== undefined ? Math.max(0, p.returnCal - d.cal) : null; cond = `Hospital${n !== null ? `, back in ~${n} day${n === 1 ? '' : 's'}` : ''}`; warns.push('out of action'); }
      else if (p.status === 'invalided') cond = `Invalided home (${p.perm || 'wounded'})`;
      else if (p.status === 'outprocessing') cond = 'Leaving the platoon';
      if (p.status === 'active') { if (sy) warns.push(sy.text.replace(/\.$/, '')); if (mo < 40) warns.push('morale is bad'); if (p.dep !== undefined && p.dep - d.cal <= pack.tour.shortTimerDays) warns.push('short-timer'); if (p.hurt) warns.push('wounded before'); if (p.exp === 'green') warns.push('green'); }
      rows.push({ sq: el.id, sqName: el.name, slot, p, cond, mo, sy, warns, act: p.status === 'active' && f && el.id !== 'hq' ? (detailDef(pack, f.details[el.id] || 'idle') || {}).name : (p.status === 'active' ? 'Staff' : '') });
    }
  }
  return rows;
}
export function showRoster(ui, pack, campaign, actions, back) {
  const d = campaign.d, rows = menRows(pack, campaign), by = {}; for (const r of rows) (by[r.sq] = by[r.sq] || []).push(r);
  const vac = vacancies(d.people, d.vacant), f = fb(pack, d);
  const sec = Object.entries(by).map(([sq, rs]) => `<h3 style="margin:10px 0 3px">${rs[0].sqName}${f && sq !== 'hq' ? ` <span class="sub">${activityText(pack, d, sq)}</span>` : ''}</h3><table class="aar"><tr><td><b>Man</b></td><td><b>Role</b></td><td><b>Condition</b></td><td><b>Morale</b></td><td><b>Notes</b></td></tr>${rs.map((r) => `<tr><td>${label(r.p)}</td><td>${r.p.role}${r.p.exp ? ` · ${r.p.exp}` : ''}</td><td>${r.cond}</td><td style="color:${moraleColor(r.mo)}">${moraleWord(r.mo)}</td><td>${r.warns.length ? '⚠ ' + r.warns.join('; ') : ''}</td></tr>`).join('')}</table>`).join('');
  const need = rows.filter((r) => r.p.status === 'active' && (r.sy || r.mo < 40)).length;
  campaign.d.rosterSeen = d.cal;
  ui.showModal(`${strip(pack, campaign)}<h2>The platoon</h2><p class="sub">${need ? `<b style="color:#e0b43c">${need} ${need === 1 ? 'man needs' : 'men need'} attention</b> (stress or low morale). ` : 'Nobody is showing strain. '}${vac.length ? `${vac.length} slot${vac.length === 1 ? ' is' : 's are'} empty, waiting for replacements.` : ''}</p>${sec}`, [['Back', back]]);
}

// ---- the Lieutenant
function ltWounds(lt, d, pack) {
  const log = (lt && lt.woundLog) || [];
  if (!lt || (!lt.wounds && !log.length)) return 'None. You have not been hit.';
  const rec = log.slice(-3).map((w) => `${w.sev} ${w.what || 'wound'}${w.loc ? ' (' + w.loc + ')' : ''}, ${dateOf(pack, w.cal)}`);
  return `${lt.wounds} wound${lt.wounds === 1 ? '' : 's'} so far${lt.hurt ? `, evacuated ${lt.hurt} time${lt.hurt === 1 ? '' : 's'}` : ''}. ${rec.join('; ')}.`;
}
export function showSelf(ui, pack, campaign, actions, back) {
  const d = campaign.d, lt = Object.values(d.people).find((p) => p.lt), sy = lt ? symptomOf(pack, lt) : null, M = pack.base.meters;
  const st = lt ? stressOf(pack, lt) : 0, dy = campaign.day(pack), left = campaign.ltDaysLeft ? campaign.ltDaysLeft(pack) : null;
  ui.showModal(`${strip(pack, campaign)}<h2>${lt ? label(lt) : 'The Lieutenant'}</h2>
    <p class="sub">${d.lt ? d.lt.hometown || '' : ''}${left != null ? ` · ${Math.max(0, left)} days to your DEROS` : ''}</p>
    ${li([`<b>The men:</b> ${wordFor(M.trustWords, d.meters.trust)} <span class="sub">(${Math.round(d.meters.trust)}/100)</span>`, `<b>Battalion:</b> ${wordFor(M.standingWords, d.meters.standing)} <span class="sub">(${Math.round(d.meters.standing)}/100)</span>`, `<b>Your stress:</b> ${sy ? sy.text : 'You are holding together.'} <span class="sub">(${Math.round(st)}/100)</span>`, `<b>The platoon's kit:</b> ${pack.base.welfare ? kitWord(pack, d) : 'n/a'} <span class="sub">(socks, ponchos, boots: wears out in the field, comes back in the rear or from favors)</span>`, `<b>Your wounds:</b> ${ltWounds(lt, d, pack)}`, `<b>Orders pending:</b> ${dy && dy.open ? 'a tasking from the company is open' : 'none from the company'}${(d.orders || []).length ? `; ${(d.orders || []).length} requisition(s) on the way` : ''}`])}
    <p class="sub">Trust is what the men think of you; it changes how they fight for you. Standing is what battalion thinks; it changes how supply and company treat you.</p>`, [['Back', back]]);
}

// ---- in-tray
export function showInTray(ui, pack, campaign, actions, back) {
  const d = campaign.d, dy = campaign.day(pack), items = [];
  if (dy && dy.open) items.push(`<b>Tasking open:</b> ${campaign.task(pack).title}. Go to the company CP.`);
  for (const n of d.dayNotes || []) items.push(n);
  for (const c of (d.cardNotes || []).slice(0, 3)) items.push(`<b>${c.title}</b> (${dateOf(pack, c.cal)}): ${c.text}`);
  for (const o of (d.orderLog || []).slice(0, 4)) items.push(`<b>Requisition ${o.status}</b> (${dateOf(pack, o.cal)}): ${o.text}`);
  if (d.log && d.log.length) for (const n of d.log[d.log.length - 1].notes.slice(0, 4)) items.push(n);
  d.unread = 0; d.notesSeen = true;
  ui.showModal(`${strip(pack, campaign)}<h2>In-tray</h2>${items.length ? li(items) : '<p class="sub">Nothing new.</p>'}`, [['Requisitions', () => showRequisitions(ui, pack, campaign, actions, () => showInTray(ui, pack, campaign, actions, back))], ['Back', back]]);
}

// ---- firebase work details
export function showDetails(ui, pack, campaign, actions, back) {
  const d = campaign.d, f = fb(pack, d); if (!f) return back();
  const rear = !!f.rear;
  const render = () => {
    const here = menBySquad(pack, d, []), F = pack.fbuild, def = Math.round(defenseOf(pack, f) * 100);
    const rowSq = Object.entries(here).map(([sq, men]) => `<tr><td><b>${sqName(pack, sq)}</b> <span class="sub">${men.length} fit · ready ${Math.round(readyOf(pack, f, sq))}%</span></td><td>${detailsFor(pack, d).map((x) => `<button class="btn sm${(f.details[sq] || 'idle') === x.id ? ' on' : ''}" data-d="${sq}:${x.id}" title="${x.name}">${x.name}</button>`).join(' ')}</td></tr>`).join('');
    const q = f.queue.map((id, i) => { const s = structDef(pack, id), p = progress(pack, f, id), open = s.needs.every((n) => progress(pack, f, n) >= 1); return `<tr><td>${i + 1}. ${s.name}${open ? '' : ' <span class="sub">(needs ' + s.needs.map((n) => structDef(pack, n).name.toLowerCase()).join(', ') + ')</span>'}</td><td><div class="bar2" style="width:90px;display:inline-block"><i style="width:${Math.round(p * 100)}%;background:${p >= 1 ? '#7bb661' : '#e0b43c'}"></i></div> <span class="sub">${stateWord(pack, f, id)}, ${Math.round(p * 100)}%${p < 1 && open ? (() => { const e = etaDays(pack, d, id); return e === null ? ', nobody on a work party' : `, about ${e} more day${e === 1 ? '' : 's'}`; })() : ''}</span></td><td><button class="btn sm" data-q="${id}:top">First</button> <button class="btn sm" data-q="${id}:-1">↑</button> <button class="btn sm" data-q="${id}:1">↓</button></td></tr>`; }).join('');
    ui.showModal(`${strip(pack, campaign)}<h2>${rear ? 'Squad details at the rear' : f.site + ': work details'}</h2>
      <p class="sub">${rear ? 'Back here the men are off the line, but not off duty. What each squad does changes its morale and how sharp it is. ' : `${def < pack.fbuild.vulnerableBelow * 100 ? `<b style="color:#e0b43c">${F.vulnerableNote}</b> ` : ''}You have been here ${d.cal - f.since} days. Perimeter strength ${def}%. `}Squads out on a patrol do no detail that day. Anything you leave unassigned goes slack; the men notice, and so does the first sergeant.</p>
      <table class="aar">${rowSq}</table>
      ${rear ? '' : `<h3 style="margin:10px 0 3px">Build priorities (work parties fill the first line they can)</h3><table class="aar">${q}</table>`}`, [['Back', back]]);
    ui.modal.querySelectorAll('[data-d]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); const [sq, id] = b.dataset.d.split(':'); setDetail(d, sq, id); actions.save(); render(); }; });
    ui.modal.querySelectorAll('[data-q]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); const [id, dir] = b.dataset.q.split(':'); if (dir === 'top') toTop(d, id); else moveInQueue(d, id, Number(dir)); actions.save(); render(); }; });
  };
  render();
}

// ---- decisions waiting (event cards). Answer now, or leave them; what is left open when the deadline passes has a cost.
export function showCards(ui, pack, campaign, actions, back) {
  const open = openCards(pack, campaign.d);
  if (!open.length) return back();
  const o = open[0], d = campaign.d, left = o.until - d.cal;
  ui.showModal(`${strip(pack, campaign)}<h2>${o.def.title}</h2><p>${cardText(pack, o)}</p><p class="sub">${left <= 1 ? '<b style="color:#e0b43c">Needs an answer before the day is out.</b>' : `Open for ${left} more day${left === 1 ? '' : 's'}.`}${open.length > 1 ? ` ${open.length - 1} more waiting.` : ''}</p>`,
    [...o.def.choices.map((c, i) => [(c.label || '').replace(/\{man\}/g, o.man ? o.man.name : ''), () => { const r = campaign.answer(pack, 0, i); actions.save(); ui.showModal(`${strip(pack, campaign)}<h2>${o.def.title}</h2><p>${r.text}</p>${r.notes.length ? li(r.notes) : ''}`, [[campaign.cards(pack).length ? 'Next decision' : 'Back', () => showCards(ui, pack, campaign, actions, back)]]); }]), ['Leave it for now', back]]);
}

// The people you have met at the rear base, with where to find them and how they treat you now.
export function showPeople(ui, pack, campaign, actions, back) {
  const d = campaign.d, rows = castList(pack).map((c) => { const m = d.met && d.met[c.id]; const pl = pack.base.places.find((x) => x.id === c.place); return `<tr><td>${m ? `<b>${c.rank} ${c.name}</b>` : '<i>not met yet</i>'}</td><td>${m ? c.role : ''}</td><td class="sub">${pl ? pl.name : ''}</td></tr>`; }).join('');
  ui.showModal(`${strip(pack, campaign)}<h2>People at the base</h2><p class="sub">You have met ${metCount(pack, d)} of ${castList(pack).length}. They remember how you treat them. Battalion standing: ${wordFor(pack.base.meters.standingWords, d.meters.standing)}</p><table class="rl">${rows}</table>`, [['Back', back]]);
}
