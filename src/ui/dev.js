// The dev menu (F9, or add ?dev=1 to the address): tools for testing without a person. Not part of play.
// It can run the autonomous play-test in the page, skip days, draw cards, check invariants, jump to any mission, and export or import a save.
import { playCampaign, formatReport, checkInvariants, STYLES } from '../sim/harness.js';
import { drawCard } from '../sim/base/events.js';

export function installDev(env) {
  const { pack, World, Campaign, getCampaign, getWorld, actions, store, refresh } = env;
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;right:6px;top:44px;z-index:9;width:min(430px,94vw);max-height:80vh;overflow:auto;background:#10140cf2;border:1px solid #7a8a4f;border-radius:8px;padding:8px 10px;font:12px ui-monospace,monospace;color:#d8e0c0;display:none';
  document.getElementById('app').appendChild(box);
  const out = document.createElement('pre'); out.style.cssText = 'white-space:pre-wrap;margin:6px 0 0;max-height:34vh;overflow:auto;font-size:11px'; out.id = 'devout';
  const say = (t) => { out.textContent = t; };
  const btn = (label, fn, id) => { const b = document.createElement('button'); b.className = 'btn sm'; b.textContent = label; if (id) b.id = id; b.style.margin = '2px'; b.onclick = () => { try { fn(); } catch (e) { say('ERROR ' + e.stack); } }; return b; };
  const c = () => getCampaign();
  const need = () => { if (!c()) { say('Start or continue a campaign first.'); return false; } return true; };
  const days = (n) => { if (!need()) return; const all = []; for (let i = 0; i < n && !c().d.over; i++) all.push(...c().endDay(pack)); store.save(); refresh(); say(`Advanced ${n} day(s) to day ${c().d.cal + 1}.\n` + all.slice(-8).join('\n')); };
  const sel = document.createElement('select'); for (const id of Object.keys(pack.missions)) { const o = document.createElement('option'); o.value = id; o.textContent = id; sel.appendChild(o); }
  const rows = [
    [btn('Autoplay 3 styles x 30 days', () => { say('Running...'); setTimeout(() => { const rs = Object.keys(STYLES).map((style) => playCampaign({ pack, World, Campaign }, { style, seed: 7, maxDays: 30 })); say(formatReport(rs)); }, 30); }, 'dev-auto')],
    [btn('Skip a day', () => days(1), 'dev-day'), btn('+7 days', () => days(7)), btn('Draw a card', () => { if (!need()) return; const d = c().d; d.cardLast = {}; d.cards = d.cards || { open: [] }; for (let k = 0; k < 40 && d.cards.open.length === 0; k++) { d.seed += 1; drawCard(pack, d); } store.save(); refresh(); say('Open decisions: ' + c().cards(pack).map((o) => o.def.title).join(', ')); })],
    [btn('Check invariants', () => { if (!need()) return; const w = getWorld(); const bad = checkInvariants(pack, c(), w); say(bad.length ? 'PROBLEMS:\n' + bad.join('\n') : 'All invariants hold.'); }, 'dev-inv')],
    [btn('Heal everyone', () => { if (!need()) return; for (const p of Object.values(c().d.people)) if (p.status === 'recovering') { p.status = 'active'; delete p.returnCal; } store.save(); refresh(); say('Everyone in the aid station is back.'); }), btn('Max morale', () => { if (!need()) return; for (const p of Object.values(c().d.people)) p.morale = 100; store.save(); refresh(); say('Morale 100.'); }), btn('Fill supplies', () => { if (!need()) return; const st = c().stock(pack); for (const [k, it] of Object.entries(pack.supply.items)) st[k] = it.cap; store.save(); refresh(); say('Stock full.'); })],
    [sel, btn('Play this mission', () => actions.single(sel.value)), btn('End mission (held)', () => { const w = getWorld(); if (w && !w.result) w.finish('held', 'Ended from the dev menu.'); })],
    [btn('Copy save JSON', () => { if (!need()) return; const j = c().toJSON(); navigator.clipboard && navigator.clipboard.writeText(j); say('Save copied (' + j.length + ' bytes).'); }), btn('Load save from box', () => { const t = prompt('Paste save JSON'); const k = t && Campaign.from(t); if (!k) return say('That is not a save.'); actions.continueCampaign(k); say('Loaded.'); })],
  ];
  const head = document.createElement('div'); head.innerHTML = '<b>Dev menu</b> (F9 to close)'; box.appendChild(head);
  for (const r of rows) { const d = document.createElement('div'); for (const x of r) d.appendChild(x); box.appendChild(d); }
  box.appendChild(out);
  const toggle = () => { box.style.display = box.style.display === 'none' ? 'block' : 'none'; };
  window.addEventListener('keydown', (e) => { if (e.key === 'F9') { e.preventDefault(); toggle(); } });
  if (/[?&]dev=1/.test(location.search)) toggle();
  globalThis.__dev = { toggle, days, say, playCampaign: (o) => playCampaign({ pack, World, Campaign }, o), check: () => checkInvariants(pack, c(), getWorld()) };
}
