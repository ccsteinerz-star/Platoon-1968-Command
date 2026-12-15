// The career hub: one screen. Status on the left, actions in the middle, this week's card and the feed on the right.
// No game logic here: it reads the Career and calls its methods. Markers like `screen:status` are checked by the purpose lint.
import { traitNames } from '../../sim/personality.js';
import { moraleOf } from '../../sim/rear.js';
import { stressOf } from '../../sim/base/meters.js';
import { wordOf } from '../../sim/career/stats.js';
import { playMinigame } from './minigames.js';

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const TABS = [['actions', 'Actions'], ['roster', 'Platoon'], ['record', 'Service record'], ['requisitions', 'Requisitions'], ['war', 'War situation'], ['letters', 'Letters and diary'], ['money', 'Money']];
const HINT_CLASS = { 'likely helps': 'good', uncertain: 'mid', risky: 'bad', 'long shot': 'bad' };
const GROUPS = [['Body', ['pt', 'pt_qual', 'range', 'rifle_qual', 'land_nav']], ['Mind and command', ['study', 'plan_patrols', 'talk_ncos', 'check_weapons', 'check_perimeter', 'supervise_digging']], ['The men', ['talk_men', 'care_package', 'club', 'chaplain']], ['Paperwork and superiors', ['paperwork', 'req_form', 'brief_co']], ['Rest and spending', ['rest', 'letter', 'px', 'rr']]];

export function mountCareer(host, pack, deps) {
  const root = document.createElement('div'); root.id = 'cr'; root.style.display = 'none'; host.appendChild(root);
  let career = null, tab = 'actions', last = null, showRoutine = false, overlay = '';
  const C = () => career;

  function show(c) { career = c; root.style.display = 'flex'; last = null; tab = 'actions'; render(); }
  function hide() { root.style.display = 'none'; }
  const bar = (v, w) => `<span class="bar"><i style="width:${Math.max(2, Math.min(100, v))}%"></i></span>${w ? `<b>${esc(w)}</b>` : ''}`;

  /* screen:status */
  function statusPanel() {
    const c = C(), d = c.d, by = {};
    for (const s of c.statusView()) (by[s.group] = by[s.group] || []).push(s);
    const names = pack.career_stats.groups;
    return ['A', 'B', 'C', 'D', 'E'].filter((g) => by[g]).map((g) => `<h4>${esc(names[g])}</h4>` + by[g].map((s) => `<div class="st" title="${esc((pack.career_stats.stats.find((x) => x.id === s.id) || {}).text)}"><span>${esc(s.name)}</span>${s.value === null ? `<b class="word w-${esc(s.id)}">${esc(s.word)}</b>` : bar(s.value, s.word)}</div>`).join('')).join('')
      + `<h4>Money</h4><div class="st"><span>In hand</span><b>$${Math.round(d.money)}</b></div><div class="st"><span>Savings</span><b>$${Math.round(d.savings)}</b></div>`;
  }

  /* screen:actions */
  function actionsPanel() {
    const c = C(), d = c.d, view = c.actionsView(), by = {}; for (const a of view) by[a.id] = a;
    const pips = Array.from({ length: pack.career_config.actionsPerWeek }, (_, i) => `<i class="pip${i < d.actionsLeft ? ' on' : ''}"></i>`).join('');
    const card = (a) => `<button class="act${a.ok ? '' : ' off'}" data-act="${a.id}" ${a.ok ? '' : 'disabled'} title="${esc(a.ok ? a.blurb : a.why)}"><b>${esc(a.name)}${a.minigame ? ' <em>minigame</em>' : ''}</b><span>${esc(a.ok ? a.blurb : a.why)}</span><small><u class="chip ${HINT_CLASS[a.hint] || 'mid'}">${esc(a.hint)}${a.blurred ? ' (hazy)' : ''}</u> ${esc(a.affects.join(', '))}${a.price ? ' · about $' + a.price : ''}${a.cost > 1 ? ' · uses ' + a.cost + ' actions' : ''}${a.done ? ' · done ' + a.done + 'x this week' : ''}</small></button>`;
    return `<div class="top"><h3>${d.loc === 'rear' ? 'Rear base' : 'Firebase'}</h3><div>Actions left <span class="pips">${pips}</span></div></div>`
      + GROUPS.map(([name, ids]) => { const l = ids.map((id) => by[id]).filter((a) => a && (a.ok || a.where.includes('any') || a.where.includes(d.loc))); return l.length ? `<h4>${esc(name)}</h4><div class="grid">${l.map(card).join('')}</div>` : ''; }).join('');
  }

  /* screen:roster */
  function rosterPanel() {
    const c = C(), ppl = c.campaign ? Object.entries(c.campaign.people).sort((a, b) => a[0].localeCompare(b[0])) : [];
    if (!ppl.length) return '<p class="muted">No platoon on the roster yet.</p>';
    const rows = ppl.map(([slot, p]) => { const mem = (p.memories || []).slice(-1)[0], st = p.status === 'active' ? '' : ` <u class="chip bad">${esc(p.status === 'kia' ? 'killed' : p.status)}</u>`; const mo = p.lt ? '' : Math.round(moraleOf(pack, p)); const sw = p.lt ? '' : Math.round(stressOf(pack, p));
      return `<tr class="${p.status === 'kia' ? 'dead' : ''}"><td>${esc(p.rank || '')} <b>${esc(p.name)}</b>${p.nick ? ' “' + esc(p.nick) + '”' : ''}${st}<br><small>${esc(p.role)}${p.town ? ' · ' + esc(p.town) : ''}${p.age ? ' · ' + p.age : ''}</small></td><td>${esc(traitNames(pack, p.traits).join(', '))}</td><td>${mo === '' ? '' : 'morale ' + mo + '<br>stress ' + sw}</td><td><small>${mem ? esc('He ' + mem.text) : ''}</small></td></tr>`; }).join('');
    const d = C().d; return `<p class="sub">Morale ${esc(wordOf(pack, d.stats, 'morale'))}. Trust in you: ${esc(wordOf(pack, d.stats, 'trust'))}. Illness: ${Math.round(d.stats.sickness)}. Experience ${esc(wordOf(pack, d.stats, 'experience') || '')}.</p><table class="tbl"><tr><th>Man</th><th>Traits</th><th>Condition</th><th>Remembered</th></tr>${rows}</table>`;
  }

  /* screen:record */
  function recordPanel() {
    const c = C(), d = c.d, T = d.totals;
    return `<p>${esc(c.rankName)} ${esc(d.lt.name)} · ${esc(d.lt.hometown)} · ${esc(d.lt.route.toUpperCase())}</p><p>Time in grade: ${d.week - d.rankWeek} weeks. Disciplinary marks: ${Math.round(d.stats.discipline)}. Awards: ${d.awardList.length ? esc(d.awardList.join(', ')) : 'none'}.</p>`
      + `<h4>Efficiency reports</h4>${d.oerLog.length ? d.oerLog.map((o) => `<p>Week ${o.week + 1}: <b>${esc(o.word)}</b></p>`).join('') : '<p class="muted">None delivered yet. The next one comes at week ' + (Math.floor(d.week / pack.career_config.oer.everyWeeks) + 1) * pack.career_config.oer.everyWeeks + '.</p>'}`
      + `<h4>Patrols</h4><p>${T.missions} patrols, ${T.contacts} with contact. Platoon losses: ${T.kia} killed, ${T.down} down, ${T.wounded} wounded. Enemy killed: ${T.enemyKIA}.</p>`;
  }

  /* screen:requisitions */
  function reqPanel() {
    const c = C(), d = c.d, L = d.reqs.slice().reverse();
    return `<p>Supplies on hand: ${bar(d.stats.supplies, wordOf(pack, d.stats, 'supplies'))}</p><p>Weapons condition: ${bar(d.stats.weapons, wordOf(pack, d.stats, 'weapons'))}</p><h4>Requisition tracker</h4>`
      + (L.length ? `<table class="tbl"><tr><th>Sent</th><th>Quantity</th><th>Status</th><th>Due</th></tr>${L.map((r) => `<tr><td>week ${r.week + 1}</td><td>${r.qty || '—'}</td><td><u class="chip ${r.status === 'arrived' ? 'good' : r.status === 'rejected' ? 'bad' : 'mid'}">${esc(r.status)}</u></td><td>${r.status === 'arrived' || r.status === 'rejected' ? '' : 'week ' + (r.due + 1)}</td></tr>`).join('')}</table>` : '<p class="muted">Nothing ordered. Do the requisition paperwork and it shows up here.</p>');
  }

  /* screen:war */
  function warPanel() {
    const c = C(), d = c.d, intel = d.stats.intel, read = d.stats.enemy + (((d.seed + d.week * 7) % 21) - 10) * (1 - intel / 100) * 1.5;
    const word = read < 28 ? 'quiet' : read < 45 ? 'active' : read < 62 ? 'heavy' : 'very heavy', conf = intel >= 50 ? 'good' : intel >= 25 ? 'fair' : 'poor';
    return `<p>Enemy activity in the area: <b>${esc(word)}</b> (your intelligence picture is ${conf}).</p><p>Firebase defenses: ${bar(d.stats.defenses, wordOf(pack, d.stats, 'defenses'))}</p><h4>News</h4>`
      + (d.news.length ? d.news.slice(-8).reverse().map((n) => `<p>Week ${n.week + 1}: ${esc(n.text)}</p>`).join('') : '<p class="muted">No news yet.</p>');
  }

  /* screen:letters */
  function lettersPanel() {
    const d = C().d;
    return `<h4>Letters</h4>${d.letters.length ? d.letters.slice(-10).reverse().map((l) => `<p class="letter">Week ${l.week + 1}: ${esc(l.text)}</p>`).join('') : '<p class="muted">No letters yet.</p>'}<h4>Diary</h4>${d.diary.length ? d.diary.slice(-12).reverse().map((l) => `<p class="small">${esc(l.text)}</p>`).join('') : '<p class="muted">The diary fills in as weeks pass.</p>'}`;
  }

  /* screen:money */
  function moneyPanel() {
    const c = C(), d = c.d, M = pack.career_config.money;
    const btn = (id, label) => `<button class="btn" data-money="${id}">${label}</button>`;
    return `<p>In hand <b>$${Math.round(d.money)}</b> · Savings <b>$${Math.round(d.savings)}</b> (earns interest every week) · Sent home <b>$${Math.round(d.home)}</b></p>
      <h4>Savings</h4><p>${btn('bank:50', 'Save $50')} ${btn('bank:100', 'Save $100')} ${btn('bank:all', 'Save all')} ${btn('draw:50', 'Withdraw $50')} ${btn('draw:all', 'Withdraw all')}</p>
      <h4>Send home</h4><p>${btn('home:50', 'Send $50')} ${btn('home:100', 'Send $100')}</p>
      <h4>Invest</h4>${M.invest.map((o) => `<p>${btn('inv:' + o.id + ':' + o.min, 'Put in $' + o.min)} ${btn('inv:' + o.id + ':' + o.min * 2, 'Put in $' + o.min * 2)} <b>${esc(o.name)}</b>: ${esc(o.text)} (${o.weeks} weeks)</p>`).join('')}
      ${d.invest.length ? '<h4>Your investments</h4>' + d.invest.map((i) => `<p>$${i.amount} in ${esc(i.id)}, due week ${i.due + 1}</p>`).join('') : ''}
      <p class="muted">Money buys: the club, the PX, care packages for the men, R&amp;R. Officers pay their own mess bill.</p>`;
  }

  function rightColumn() {
    const c = C(), d = c.d;
    let top = '';
    if (last) top += `<div class="card ${last.grade || ''}"><b>${esc(last.title)}</b><p>${esc(last.text)}</p>${last.line ? `<small>${esc(last.line)}</small>` : ''}${last.note ? `<small class="muted">${esc(last.note)}</small>` : ''}</div>`;
    if (d.offer) top += `<div class="card offer"><b>${d.offer.kind === 'orientation' ? 'Orientation patrol' : 'Patrol'}</b><p>${esc(d.offer.text)}</p><button class="btn" data-offer="take" ${c.canAccept() ? '' : 'disabled'}>Take it (uses ${pack.career_config.mission.slots} actions)</button> <button class="btn ghost" data-offer="no">Turn it down</button>${c.canAccept() ? '' : `<small class="muted">${d.loc === 'rear' && d.offer.kind !== 'orientation' ? 'You are at the rear.' : d.actionsLeft < pack.career_config.mission.slots ? 'You do not have the actions left.' : ''}</small>`}</div>`;
    const feed = c.feedView(showRoutine ? 'routine' : 'notable', 30);
    /* screen:feed */
    return `<div class="rtop">${top || '<div class="card"><p class="muted">Pick an action. Anything that matters shows up below.</p></div>'}</div><div class="feed"><div class="fh"><b>What happened</b> <label><input type="checkbox" id="rt" ${showRoutine ? 'checked' : ''}> routine</label></div>${feed.map((f) => `<p class="f-${f.sev}"><u>${f.week + 1}</u> ${esc(f.text)}</p>`).join('')}</div>`;
  }

  /* screen:event */
  function eventOverlay() {
    const c = C(), e = c.eventView(); if (!e) return '';
    return `<div class="ov"><div class="paper"><span class="stamp">Needs your decision</span><h2>${esc(e.title)}</h2><p>${esc(e.text)}</p>${e.choices.map((x) => `<button class="choice" data-ev="${x.id}"><b>${esc(x.text)}</b> <u class="chip ${HINT_CLASS[x.hint] || 'mid'}">${esc(x.hint)}</u></button>`).join('')}</div></div>`;
  }

  /* screen:tour_end */
  function endOverlay() {
    const c = C(), d = c.d; if (!d.over) return '';
    const s = c.summary(), W = pack.career_config.endWords, word = W[d.over.reason] || W.alive;
    return `<div class="ov"><div class="paper"><span class="stamp">${s.alive ? 'DEROS' : 'Tour ended'}</span><h2>${esc(s.name)}, ${esc(s.rank)}</h2><p>${esc(word)} ${s.weeks} weeks.</p>
      <p>${s.men.lost} of your men were killed. ${s.men.hurt} were wounded out. ${s.men.active} are still in the platoon.</p><p>${s.totals.missions} patrols, ${s.totals.contacts} with contact. Enemy killed: ${s.totals.enemyKIA}.</p>
      <p>Awards: ${s.awards.length ? esc(s.awards.join(', ')) : 'none'}. Disciplinary marks: ${s.marks}. Efficiency reports: ${s.oer.length ? esc(s.oer.map((o) => o.word).join(', ')) : 'none'}.</p><p>You come home to ${esc(s.home)} with $${s.money}. ${s.letters} letters kept, ${s.diary} weeks in your diary.</p>
      <button class="btn big" data-end="menu">Back to the menu</button></div></div>`;
  }

  function render() {
    if (!career) return;
    const c = C(), d = c.d, left = c.weeksLeft;
    const body = { actions: actionsPanel, roster: rosterPanel, record: recordPanel, requisitions: reqPanel, war: warPanel, letters: lettersPanel, money: moneyPanel }[tab]();
    root.innerHTML = `<header><b>Platoon Command</b><span>Week <b>${Math.min(d.week + 1, pack.career_config.tourWeeks)}</b> of ${pack.career_config.tourWeeks} · DEROS in <b>${left}</b> weeks</span><span>${esc(c.rankName)} ${esc(d.lt.name)}</span><span>$${Math.round(d.money)}</span><button class="btn ghost" data-quit="1">Save and quit</button></header>
      <main><aside>${statusPanel()}</aside><section><nav>${TABS.map(([id, n]) => `<button class="tab${id === tab ? ' on' : ''}" data-tab="${id}">${n}</button>`).join('')}</nav><div class="body">${body}</div>
      <footer><button class="btn big" data-end-week="1" ${d.over || d.pending.length ? 'disabled' : ''}>End the week ▶</button><span>${d.actionsLeft ? d.actionsLeft + ' action' + (d.actionsLeft === 1 ? '' : 's') + ' unspent' : 'All actions spent'}</span></footer></section><aside class="right">${rightColumn()}</aside></main>${overlay}${eventOverlay()}${endOverlay()}`;
    wire();
  }

  function note(title, text, line, grade, extra) { last = { title, text, line, grade, note: extra }; }
  function wire() {
    const $$ = (s) => [...root.querySelectorAll(s)], on = (s, f) => $$(s).forEach((b) => { b.onclick = () => f(b); });
    on('[data-tab]', (b) => { tab = b.dataset.tab; render(); });
    on('[data-act]', (b) => doAct(b.dataset.act));
    on('[data-end-week]', () => { const r = C().endWeek(); if (!r.ok) note('Cannot end the week', (r.notes || []).join(' ')); else note('Week ended', r.line || 'The week passes.'); deps.autosave && deps.autosave(C()); render(); });
    on('[data-ev]', (b) => { const r = C().resolveEvent(b.dataset.ev); note('Decision made', r.text, r.line); render(); });
    on('[data-offer]', (b) => { if (b.dataset.offer === 'no') { C().declineOffer(); render(); } else { const o = C().takeOffer(); if (o) { hide(); deps.startMission(C(), o); } } });
    on('[data-money]', (b) => { const [k, a, x] = b.dataset.money.split(':'), c = C(), n = (v) => (v === 'all' ? 1e9 : Number(v)); if (k === 'bank') c.bank(n(a)); else if (k === 'draw') c.withdraw(n(a)); else if (k === 'home') c.sendHome(n(a)); else if (k === 'inv') c.invest(a, Number(x)); render(); });
    on('[data-end="menu"]', () => { hide(); deps.finish(C()); });
    on('[data-quit]', () => { deps.quit(C()); });
    const rt = root.querySelector('#rt'); if (rt) rt.onchange = () => { showRoutine = rt.checked; render(); };
  }
  function doAct(id) {
    const c = C(), a = c.actionsView().find((x) => x.id === id); if (!a || !a.ok) return;
    const finish = (score) => { const r = c.doAction(id, score); if (!r.ok) note(a.name, r.text); else note(a.name, r.text, r.line, r.grade, r.note || r.extra); overlay = ''; render(); };
    if (a.minigame) { overlay = ''; playMinigame(root, pack, c, a, (score) => finish(score), () => { overlay = ''; render(); }); } else finish(undefined);
  }
  return { show, hide, render, get tab() { return tab; } };
}
