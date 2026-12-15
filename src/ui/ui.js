// HUD, input and orders. Talks to the World only through world.order() and by reading state.
import { isActive } from '../sim/units.js';
import { EL_COLORS } from '../render/draw.js';
import { leaderOf } from '../sim/ai.js';
import { lzScore } from '../sim/support.js';
import { contactMarks } from '../sim/marks.js';
import { INTENTS, intentOrder } from '../sim/intent.js';
import { orderReview } from '../sim/review.js';
import { dateOf, areaMood } from '../sim/company.js';
import { shortages } from '../sim/supply.js';
import { traitNames, traitTexts } from '../sim/personality.js';
import { strip, trackerHtml } from './base/fbui.js';
import { showLtCreation } from './base/creation.js';
import { showEpilogue } from './base/epilogue.js';
import { showBase } from './base/hub.js';
import { wordFor, stressOf } from '../sim/base/meters.js';
import { mindOf, mindLabel } from '../sim/mind.js';

const CMDS = [
  { id: 'move', label: 'Move', key: 'm', pt: true },
  { id: 'halt', label: 'Halt', key: 'x' },
  { id: 'hold', label: 'Hold', key: 'h' },
  { id: 'assault', label: 'Assault', key: 'a', pt: true },
  { id: 'suppress', label: 'Suppress', key: 's', pt: true },
  { id: 'withdraw', label: 'Withdraw', key: 'w', pt: true },
  { id: 'casevac', label: 'Casevac', key: 'c', pt: true },
  { id: 'overwatch', label: 'Overwatch', key: 'o', pt: true },
  { id: 'flankL', label: 'Flank L', key: 'q', pt: true },
  { id: 'flankR', label: 'Flank R', key: 'e', pt: true },
];
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

export class UI {
  constructor(root, cam, getWorld, actions) {
    this.root = root; this.cam = cam; this.getWorld = getWorld; this.actions = actions;
    this.sel = null; this.targeting = null; this.hover = null; this.follow = true;
    this.pace = 'normal'; this.fmt = 'auto'; this.tech = 'auto'; this.route = 'quick'; this.queueMode = false; this.inspect = null; this.mineOpen = false; this.radioOpen = false; this.supportCmd = null; this.radioSig = ''; this.speed = 0; this.logN = 0; this.shown = 0; this.rosterOpen = false;
    this.build();
  }
  get w() { return this.getWorld(); }

  build() {
    const r = this.root;
    r.innerHTML = '';
    this.canvas = el('canvas'); r.appendChild(this.canvas);
    const top = el('div', 'bar top');
    this.clock = el('div', 'clock', 'T+ 00:00');
    this.btnPause = el('button', 'btn', '⏸');
    this.speedBtns = [1, 2, 4].map((s) => { const b = el('button', 'btn', s + '×'); b.onclick = () => this.setSpeed(s); return b; });
    this.btnPause.onclick = () => this.setSpeed(this.speed === 0 ? (this.lastSpeed || 1) : 0);
    this.btnFollow = el('button', 'btn on', '⌖'); this.btnFollow.title = 'Follow the LT (F)'; this.btnFollow.onclick = () => { this.follow = !this.follow; this.refreshTop(); };
    this.btnRoster = el('button', 'btn', '≡'); this.btnRoster.title = 'Squad roster'; this.btnRoster.onclick = () => { this.rosterOpen = !this.rosterOpen; this.renderRoster(); };
    this.btnRadio = el('button', 'btn', 'Radio (R)'); this.btnRadio.title = 'Radio: fire support, air, medevac (R)'; this.btnRadio.onclick = () => { this.radioOpen = !this.radioOpen; this.radioSig = ''; this.renderRadio(); };
    this.btnHome = el('button', 'btn', 'Return to base'); this.btnHome.title = 'Break off and take the platoon back to the base'; this.btnHome.onclick = () => this.confirmReturn();
    this.autoPause = (() => { try { return localStorage.getItem('pc_autopause') !== 'off'; } catch (e) { return true; } })();
    this.btnAP = el('button', 'btn', ''); this.btnAP.title = 'Pause the game by itself at the first contact of each mission, so you can look and give orders before the fight runs on.';
    this.btnAP.onclick = () => { this.autoPause = !this.autoPause; try { localStorage.setItem('pc_autopause', this.autoPause ? 'on' : 'off'); } catch (e) { /* private mode */ } this.refreshTop(); };
    this.btnSound = el('button', 'btn', 'Sound: on'); this.btnSound.title = 'Toggle sound (U)'; this.btnSound.onclick = () => this.toggleSound();
    this.btnFog = el('button', 'btn on', 'Fog: on'); this.btnFog.title = 'Fog of war: darken ground your men cannot see (G)'; this.fog = true; this.btnFog.onclick = () => this.toggleFog();
    top.append(this.clock, this.btnPause, ...this.speedBtns, this.btnFollow, this.btnRoster, this.btnRadio, this.btnHome, this.btnAP, this.btnSound, this.btnFog);
    this.log = el('div', 'log');
    this.status = el('div', 'status');
    const bottom = el('div', 'bottom');
    this.hint = el('div', 'hint', 'Select a squad below, then give it an order.');
    this.extra = [];
    this.intentRow = el('div', 'row intents'); this.intentRow.appendChild(el('span', 'lbl', 'Platoon:'));
    this.intentBtns = INTENTS.map((it) => { const b = el('button', 'btn cmd sm', `${it.label}<small>${it.key.toUpperCase()}</small>`); b.title = it.tip; b.onclick = () => this.intent(it.id); this.intentRow.appendChild(b); return b; });
    this.sgtBar = el('div', 'sgtbar hidden');
    this.selRow = el('span', 'selrow'); this.selRow.append(el('span', 'lbl', 'Select'));
    for (const [label, tip, f] of [['Rifle squads', 'Select all three rifle squads, so one order goes to all of them (Shift-click a squad card adds one at a time).', (e) => e.id.startsWith('sq')], ['All', 'Select every element of the platoon.', () => true]]) { const b = el('button', 'btn sm', label); b.title = tip; b.onclick = () => { const l = this.w.elements.filter((e) => e.act !== 0 && f(e)); if (l.length) { this.select(l[0]); this.extra = l.slice(1); this.refreshSel(); } }; this.selRow.appendChild(b); }
    this.cmdRow = el('div', 'row cmds');
    this.cmdBtns = CMDS.map((c) => { const b = el('button', 'btn cmd', `${c.label}<small>${c.key.toUpperCase()}</small>`); b.onclick = () => this.command(c); this.cmdRow.appendChild(b); return b; });
    this.optRow = el('div', 'row opts');
    this.paceBtns = ['cautious', 'normal', 'fast'].map((p) => { const b = el('button', 'btn sm', p); b.onclick = () => { this.setOpt('pace', p); }; return b; });
    this.fmtBtns = ['auto', 'file', 'stagger', 'wedge', 'line', 'vee'].map((p) => { const b = el('button', 'btn sm', p); b.dataset.k = p; b.onclick = () => { this.setOpt('formation', p); }; return b; });
    this.techBtns = ['auto', 'traveling', 'overwatch', 'bounding'].map((p) => { const b = el('button', 'btn sm', p); b.dataset.k = p; b.onclick = () => { this.setOpt('technique', p); }; return b; });
    this.platBtns = ['column', 'wedge', 'vee'].map((p) => { const b = el('button', 'btn sm', 'Platoon ' + p); b.title = 'Move the whole platoon in a ' + p + ': lead squad, HQ behind it, machine guns up, others on the flanks or behind'; b.onclick = () => { this.targeting = 'pmove:' + p; this.updateHint(); }; return b; });
    this.routeBtns = ['quick', 'trail', 'direct'].map((p) => { const b = el('button', 'btn sm', p); b.onclick = () => { this.setOpt('route', p); }; return b; });
    this.btnQueue = el('button', 'btn sm', 'Queue: off'); this.btnQueue.title = 'Add orders to a squad plan (or hold Shift)'; this.btnQueue.onclick = () => { this.queueMode = !this.queueMode; this.refreshOpts(); this.updateHint(); };
    this.fireBtns = [['free', 'Weapons free'], ['return', 'Return fire'], ['hold', 'Hold fire'], ['signal', 'On signal']].map(([m, t]) => { const b = el('button', 'btn sm', t); b.dataset.m = m; b.onclick = () => { if (!this.sel) return; const d = this.w.order(this.sel.id, { type: 'firemode', mode: m }); if (d !== false) this.w.say(`Order to ${this.sel.name}: ${t}. (reaches them in ~${d.toFixed(0)}s)`, 'order'); this.sel.fireModeUI = m; this.refreshOpts(); }; return b; });
    this.standRow = el('div', 'row stand');
    this.onContactBtns = [['auto', 'Leader decides', 'The squad leader reacts on his own: answers snipers, assaults a near ambush, flanks a fight he can win, breaks contact when hurt.'], ['hold', 'Hold and return fire', 'Stay where you are and return fire. The leader does nothing clever until you order it.'], ['fix', 'Fix them', 'Put fire on the enemy and hold. No assault, no flanking unless you order it.'], ['break', 'Break contact', 'Fall back by bounds the moment the squad is hit.']].map(([k, t, tip]) => { const b = el('button', 'btn sm', t); b.dataset.k = k; b.title = tip; b.onclick = () => { if (!this.sel) return; for (const e of this.targets()) e.settings = { ...(e.settings || {}), onContact: k, initiative: undefined }; this.w.say(`Standing order for ${this.targets().map((e) => e.name).join(', ')}: on contact, ${t.toLowerCase()}.`, 'order'); this.refreshOpts(); }; return b; });
    this.btnMore = el('button', 'btn sm', 'More: route, pace, formation'); this.btnMore.title = 'Route, pace, formation, movement technique and the point man. The squad picks sensible ones if you leave them alone.'; this.btnMore.onclick = () => { this.moreOpen = !this.moreOpen; this.refreshOpts(); };
    this.btnPoint = el('button', 'btn sm', 'Point man: off'); this.btnPoint.onclick = () => { if (!this.sel) return; this.point = !this.point; this.sel.settings = { ...this.sel.settings, point: this.point }; this.refreshOpts(); };
    this.optRow.append(this.btnQueue, el('span', 'lbl', 'Route'), ...this.routeBtns, el('span', 'lbl', 'Pace'), ...this.paceBtns, el('span', 'lbl', 'Formation'), ...this.fmtBtns, el('span', 'lbl', 'Technique'), ...this.techBtns, ...this.platBtns, el('span', 'lbl', 'Fire'), ...this.fireBtns, this.btnPoint);
    this.standRow.append(el('span', 'lbl', 'When we make contact'), ...this.onContactBtns, this.btnMore);
    this.oob = el('div', 'oob');
    this.hintRow = el('div', 'hintrow'); this.hintRow.append(this.hint, this.intentRow); this.oob.prepend(this.selRow);
    bottom.append(this.sgtBar, this.hintRow, this.cmdRow, this.standRow, this.optRow, this.oob);
    this.roster = el('div', 'roster hidden'); this.card = el('div', 'card2 hidden'); this.radio = el('div', 'radio hidden');
    this.modal = el('div', 'modal hidden');
    r.append(top, this.log, this.status, bottom, this.roster, this.card, this.radio, this.modal);
    this.chips = {};
    this.refreshOpts(); this.refreshTop();
    this.bindInput();
  }

  // A man has spotted a mine and the squad is halted: pause and let the player decide.
  askMine(m) {
    const w = this.w, MH = w.pack.doctrine.mineHandling; this.mineOpen = true; const was = this.speed; this.setSpeed(0);
    const label = w.label(m.by), el = m.el ? m.el.name : 'The squad';
    const opts = MH.options.filter((o) => !(o.id === 'engineers' && w.radioDead));
    this.showModal(`<h2>Mine?</h2><p><b>${label}</b> (${el}) stops and holds up a hand: <i>&ldquo;Something here.&rdquo;</i> It looks like a mine or a booby trap, a few metres ahead on the path.</p><p class="sub">The squad is halted. What do you want to do?</p>`,
      opts.map((o) => [o.label, () => { this.mineOpen = false; if (!w.mineDecide(m, o.id)) w.say('That cannot be done now.', 'sys'); this.setSpeed(was || 1); }]));
  }
  // Campaign only: break off the mission and walk the platoon home. Nothing is credited, battalion notices, the men are back at the base.
  confirmReturn() {
    if (!this.w || this.w.result || !(this.actions.inCampaign && this.actions.inCampaign())) return;
    const was = this.speed; this.setSpeed(0);
    this.showModal('<h2>Return to base?</h2><p>You break off and take the platoon back to the firebase. The tasking is not finished and company will hear about it.</p>',
      [['Break off and return', () => { this.w.finish('withdrawn', 'The Lieutenant breaks off and the platoon returns to the firebase.'); }], ['Stay out', () => { this.setSpeed(was || 1); }]]);
  }
  toggleSound() { if (!this.sound) return; this.sound.setMuted(!this.sound.muted); this.btnSound.textContent = 'Sound: ' + (this.sound.muted ? 'off' : 'on'); this.btnSound.classList.toggle('on', !this.sound.muted); }
  toggleFog() { this.fog = !this.fog; this.btnFog.textContent = 'Fog: ' + (this.fog ? 'on' : 'off'); this.btnFog.classList.toggle('on', this.fog); }
  setSpeed(s) { if (s > 0) this.lastSpeed = s; this.speed = s; this.refreshTop(); }
  refreshTop() {
    this.btnPause.classList.toggle('on', this.speed === 0);
    this.speedBtns.forEach((b, i) => b.classList.toggle('on', this.speed === [1, 2, 4][i]));
    this.btnFollow.classList.toggle('on', this.follow);
    this.btnAP.textContent = 'Auto-pause: ' + (this.autoPause ? 'on' : 'off'); this.btnAP.classList.toggle('on', this.autoPause);
  }
  setOpt(k, v) {
    if (k === 'pace') this.pace = v; else if (k === 'route') this.route = v; else if (k === 'technique') this.tech = v; else this.fmt = v;
    if (this.sel) this.sel.settings = { ...(this.sel.settings || {}), [k]: v };
    this.refreshOpts();
  }
  refreshOpts() {
    this.btnQueue.textContent = this.queueMode ? 'Queue: ON' : 'Queue: off'; this.btnQueue.classList.toggle('on', this.queueMode);
    this.paceBtns.forEach((b) => b.classList.toggle('on', b.textContent === this.pace));
    this.fmtBtns.forEach((b) => b.classList.toggle('on', b.textContent === this.fmt));
    this.routeBtns.forEach((b) => b.classList.toggle('on', b.textContent === this.route));
    this.techBtns.forEach((b) => b.classList.toggle('on', b.textContent === this.tech));
    const F = this.w && this.w.pack.doctrine.formations;
    if (F) { this.fmtBtns.forEach((b) => { b.title = b.dataset.k === 'auto' ? 'The squad picks a formation from the ground and the threat. Click another to override.' : F.types[b.dataset.k].text; }); this.techBtns.forEach((b) => { b.title = b.dataset.k === 'auto' ? 'The squad picks a movement technique from how likely contact is. Click another to override.' : F.technique.names[b.dataset.k]; }); }
    const fm = this.sel ? this.sel.fireModeUI || this.sel.fireMode || 'free' : 'free';
    this.fireBtns.forEach((b) => b.classList.toggle('on', b.dataset.m === fm));
    { const st = this.sel && this.sel.settings, cur = !st ? 'auto' : st.initiative === 'off' ? 'hold' : st.onContact || 'auto'; this.onContactBtns.forEach((b) => b.classList.toggle('on', b.dataset.k === cur)); this.optRow.classList.toggle('hide', !this.moreOpen); this.btnMore.classList.toggle('on', !!this.moreOpen); }
    this.btnPoint.textContent = 'Point man: ' + (this.point ? 'on' : 'off'); this.btnPoint.classList.toggle('on', !!this.point);
  }

  isSel(e) { return e === this.sel || this.extra.includes(e); }
  targets() { return this.sel ? [this.sel, ...this.extra] : []; }
  refreshSel() { this.updateHint(); this.renderRoster(); }
  select(el_, add) {
    if (add && el_ && this.sel && el_ !== this.sel) { const i = this.extra.indexOf(el_); if (i >= 0) this.extra.splice(i, 1); else this.extra.push(el_); this.targeting = null; this.refreshSel(); return; }
    this.extra = [];
    this.sel = el_; this.targeting = null;
    const st = el_ && el_.settings; // each squad remembers how it was last told to move
    if (st) { this.pace = st.pace; this.route = st.route; this.fmt = st.formation || 'auto'; this.tech = st.technique || 'auto'; this.point = !!st.point; }
    this.refreshOpts(); this.updateHint(); this.renderRoster();
  }

  command(c) {
    const w = this.w;
    if (!this.sel || w.result) { this.hint.textContent = 'Select a squad first.'; return; }
    if (c.pt) { this.targeting = c.id; this.updateHint(); return; }
    const T = this.targets(), ds = T.map((e) => w.order(e.id, { type: c.id, formation: this.fmt }));
    this.sent(c.label, ds.every((d) => d === false) ? false : Math.max(...ds.filter((d) => d !== false)), false, T);
  }
  // short prompts for a player's first mission only (remembered in the browser), so nobody is left staring at a moving column wondering what to do
  coached() { try { return localStorage.getItem('pc_coached') === 'yes'; } catch (e) { return true; } }
  coach(step) {
    if (this.coached()) return;
    if (step === 1) this.hint.innerHTML = '<b>Your platoon is moving out on its own.</b> Nothing to do yet: watch the column. Space pauses; 1, 2 and 3 set the speed. The game will pause by itself when the shooting starts.';
    if (step === 2) this.hint.innerHTML += ' <b>First fight:</b> the sergeant\'s plan is in the bar above. Press <b>Enter</b> to take it, or use the Platoon buttons.';
    if (step === 3) { try { localStorage.setItem('pc_coached', 'yes'); } catch (e) { /* private mode */ } }
  }
  // the platoon sergeant's proposal at first contact: one line, Do it (Enter) or ignore it
  sgtUpdate() {
    const w = this.w, a = w.sgtAdvice, show = !!a && !a.done && !w.result && w.time - a.t < a.ttl && !this.modalOpen();
    if (!show) { if (this.sgtShown) { this.sgtBar.classList.add('hidden'); this.sgtShown = false; } return; }
    if (!this.sgtShown) {
      const sgt = w.usUnits.find((u) => u.role === 'plt_sgt');
      this.sgtBar.innerHTML = ''; this.sgtBar.append(el('span', 'sgtline', `<b>${sgt ? sgt.rank + ' ' + sgt.name : 'Platoon sergeant'}:</b> &ldquo;${a.text}&rdquo;`));
      const yes = el('button', 'btn sm on', 'Do it (Enter)'), no = el('button', 'btn sm', 'Ignore'); yes.onclick = () => this.takeAdvice(); no.onclick = () => { a.done = 'ignored'; };
      this.sgtBar.append(yes, no); this.sgtBar.classList.remove('hidden'); this.sgtShown = true;
    }
  }
  modalOpen() { return !this.modal.classList.contains('hidden'); }
  takeAdvice() { const a = this.w.sgtAdvice; if (!a || a.done) return; a.done = 'taken'; this.intent(a.kind); }
  // one click for the whole platoon: fix them, flank, break contact, hold (see sim/intent.js)
  intent(kind) {
    const w = this.w; if (w.result) return;
    const r = intentOrder(w, kind), it = INTENTS.find((i) => i.id === kind); if (w.sgtAdvice && !w.sgtAdvice.done) w.sgtAdvice.done = w.sgtAdvice.kind === kind ? 'taken' : 'other';
    w.say(`Order to the platoon: ${it.label}. ${r.text} (reaches them in ~${r.delay.toFixed(0)}s)`, 'order');
    w.logOrder(it.label, r.plan.orders.map((o) => o.id));
    this.hint.innerHTML = `<b>${it.label}:</b> ${r.text} The orders reach the squads in about ${r.delay.toFixed(0)} s.`;
  }
  sent(label, delay, queued, T) {
    const names = (T && T.length > 1 ? T : [this.sel]).map((e) => e.name).join(' and ');
    if (delay === false) { this.targeting = null; this.hint.textContent = 'That squad cannot receive orders.'; return; }
    this.w.say(`Order to ${names}: ${label}${queued ? ' (queued)' : ''}. (reaches them in ~${delay.toFixed(0)}s)`, 'order');
    if (!queued) this.targeting = null;
    this.updateHint();
    this.hint.innerHTML = `<b>Order sent:</b> ${names} ${label.toLowerCase()}${queued ? ' (queued)' : ''}. It reaches them in about ${delay.toFixed(0)} s (dotted ring on the map counts down).`;
    this.sentT = performance.now(); this.w.logOrder(label + (queued ? ' (queued)' : ''), (T && T.length ? T : [this.sel]).map((e) => e.id));
  }
  place(wx, wy, shift) {
    const w = this.w, t = this.targeting;
    if (t === 'support') { this.callSupport({ x: wx, y: wy }); return; }
    if (typeof t === 'string' && t.startsWith('pmove:')) { const d = w.orderPlatoon({ x: wx, y: wy, kind: t.slice(6), pace: this.pace, route: this.route, formation: this.fmt, technique: this.tech, point: !!this.point }); this.targeting = null; w.say(`Order to the platoon: move in a ${t.slice(6)}. (reaches the squads in ~${(d || 0).toFixed(0)}s)`, 'order'); this.updateHint(); return; }
    if (!t || !this.sel) return;
    const queued = !!(shift || this.queueMode) && t !== 'halt' && t !== 'hold';
    if (t === 'assault' && !queued) { // charging a spot where nothing is known costs men: say so once, and go if the player insists
      let near = false; for (const c of contactMarks(w)) if (Math.hypot(c.x - wx, c.y - wy) < 50 + c.r) near = true;
      const aw = this.assaultWarn;
      if (!near && !(aw && Math.hypot(aw.x - wx, aw.y - wy) < 15 && w.time - aw.t < 30)) { this.assaultWarn = { x: wx, y: wy, t: w.time }; this.hint.innerHTML = '<b style="color:#ff8a6a">No enemy is known near there.</b> An assault into the unknown walks men into fire. Suppress the area first, or click the same spot again to go anyway.'; return; }
    }
    const T = this.targets(), ds = T.map((e) => w.order(e.id, { type: t, x: wx, y: wy, pace: this.pace, formation: this.fmt, technique: this.tech, route: this.route, point: !!this.point }, queued));
    this.sent(CMDS.find((c) => c.id === t).label, ds.every((d) => d === false) ? false : Math.max(...ds.filter((d) => d !== false)), queued, T);
  }
  lzCheck(x, y, r) { const k = (x | 0) + ',' + (y | 0); if (this._lzk !== k) { this._lzk = k; this._lzr = lzScore(this.w, x, y, r); } return this._lzr; }
  callSupport(pt, confirm) {
    const sc = this.supportCmd; if (!sc) return;
    const r = this.w.support.request(sc.assetId, sc.cmd.id, pt, { confirm });
    if (r.warn) {
      this.showModal(`<h2>Danger close</h2><p>${r.msg}</p><p class="sub">Rounds can land among your own men. The pilot or gun crew will want you to be sure.</p>`, [['Confirm', () => this.callSupport(pt, true)], ['Cancel', () => {}]]);
      return;
    }
    if (!r.ok) this.w.say(r.msg, 'alert');
    this.targeting = null; this.supportCmd = null; this.updateHint(); this.radioSig = '';
  }
  renderRadio() {
    const w = this.w, box = this.radio;
    box.classList.toggle('hidden', !this.radioOpen);
    this.btnRadio.classList.toggle('on', this.radioOpen);
    if (!this.radioOpen) return;
    const net = w.support, rto = net.radio();
    const sig = net.assets.map((a) => a.id + net.status(a)).join('|') + !!rto;
    if (sig === this.radioSig) return; this.radioSig = sig;
    box.innerHTML = `<div class="rh"><b>Radio net</b> <button class="btn sm" id="rdx">close</button></div><div class="sub2">${rto ? `RTO ${rto.name} is with you.` : '<b class="bad">No radio nearby.</b> Get the RTO within 30 m.'}</div>`;
    for (const a of net.assets) {
      const sec = el('div', 'asset', `<div><b>${a.def.name}</b> <span class="st2">${net.status(a)}</span></div>`);
      const row = el('div', 'arow');
      for (const c of net.commands(a)) {
        const b = el('button', 'btn sm', c.label);
        b.onclick = () => {
          if (c.target === 'none') { const r = w.support.request(a.id, c.id, null, {}); if (!r.ok) w.say(r.msg, 'alert'); this.radioSig = ''; return; }
          this.supportCmd = { assetId: a.id, cmd: c }; this.targeting = 'support';
          this.hint.innerHTML = `<b>${a.def.callsign}</b>: ${c.label}. Tap the map ${c.target === 'lz' ? '(pick a clearing, the marker shows green when a helicopter can land)' : 'for the target'}. <u>Esc</u> cancels.`;
          this.radioOpen = false; this.renderRadio();
        };
        row.appendChild(b);
      }
      sec.appendChild(row); box.appendChild(sec);
    }
    box.querySelector('#rdx').onclick = () => { this.radioOpen = false; this.renderRadio(); };
  }
  updateHint() {
    if (this.targeting === 'support') return;
    if (typeof this.targeting === 'string' && this.targeting.startsWith('pmove:')) this.hint.innerHTML = `<b>Platoon ${this.targeting.slice(6)}</b>: tap the map where the lead squad should go. <u>Esc</u> cancels.`;
    else if (this.targeting) this.hint.innerHTML = `<b>${CMDS.find((c) => c.id === this.targeting).label}</b> ${this.targets().map((e) => e.name).join(' + ')}: tap the map to place it. ${this.queueMode ? '<b>Queue on:</b> keep tapping to add steps, <u>Esc</u> to finish.' : '<u>Shift</u>-tap queues it, <u>Esc</u> cancels.'}`;
    else if (this.sel) this.hint.innerHTML = `<b style="color:${EL_COLORS[this.sel.id]}">${this.targets().map((e) => e.name).join(' + ')}</b> selected. Choose an order${this.extra.length ? ' (it goes to all of them)' : ''}.`;
    else this.hint.textContent = 'Select a squad below, then give it an order.';
  }

  bindInput() {
    const cv = this.canvas, cam = this.cam, ptrs = new Map();
    let moved = 0, pinch0 = 0;
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); } });
    cv.addEventListener('pointermove', (e) => {
      const rect = cv.getBoundingClientRect();
      this.hover = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const p = ptrs.get(e.pointerId); if (!p) return;
      if (ptrs.size === 2) {
        ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch0 > 0) cam.zoomAt((a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top, d / pinch0); pinch0 = d; moved = 99; return;
      }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 8) { cam.pan(dx, dy); if (this.follow) { this.follow = false; this.refreshTop(); } }
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    const up = (e) => {
      const was = ptrs.has(e.pointerId); ptrs.delete(e.pointerId);
      if (!was || ptrs.size > 0) return;
      if (moved <= 8) this.tap(e.clientX - cv.getBoundingClientRect().left, e.clientY - cv.getBoundingClientRect().top, e.shiftKey);
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', (e) => ptrs.delete(e.pointerId));
    cv.addEventListener('wheel', (e) => { e.preventDefault(); const r = cv.getBoundingClientRect(); cam.zoomAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
    window.addEventListener('keydown', (e) => {
      if (e.target && /input|textarea/i.test(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (e.altKey && /^Digit[1-5]$/.test(e.code)) { e.preventDefault(); const t = this.w.elements[Number(e.code.slice(5)) - 1]; if (t) { this.select(t, e.shiftKey); const L = leaderOf(t); if (L && !e.shiftKey) { this.follow = false; this.refreshTop(); this.cam.x = L.x; this.cam.y = L.y; } } return; }
      if (k === 'enter' && this.w.sgtAdvice && !this.w.sgtAdvice.done && !this.modalOpen()) { e.preventDefault(); this.takeAdvice(); return; }
      if (k === ' ') { e.preventDefault(); this.setSpeed(this.speed === 0 ? (this.lastSpeed || 1) : 0); }
      else if (k === '1') this.setSpeed(1); else if (k === '2') this.setSpeed(2); else if (k === '3' || k === '4') this.setSpeed(4);
      else if (k === 'escape') { if (this.inspect && !this.targeting && !this.supportCmd) { this.inspect = null; this.renderCard(); } else { this.targeting = null; this.supportCmd = null; this.updateHint(); } }
      else if (k === 'f8') { e.preventDefault(); this.copyDebug(); }
      else if (k === 'u') this.toggleSound();
      else if (k === 'g') this.toggleFog();
      else if (k === 'r') { this.radioOpen = !this.radioOpen; this.radioSig = ''; this.renderRadio(); }
      else if (k === 'tab') { e.preventDefault(); const els = this.w.elements; const i = els.indexOf(this.sel); this.select(els[(i + 1) % els.length]); }
      else if (k === 'f') { this.follow = !this.follow; this.refreshTop(); }
      else if (INTENTS.some((i) => i.key === k) && !e.ctrlKey && !e.metaKey) this.intent(INTENTS.find((i) => i.key === k).id);
      else { const c = CMDS.find((c) => c.key === k); if (c) this.command(c); }
    });
  }

  // the enemy marker under a screen point (the ring is the area the platoon thinks he is in)
  contactAt(sx, sy) {
    const cam = this.cam; let best = null, bd = 1e9;
    for (const c of contactMarks(this.w)) { const d = Math.hypot(cam.sx(c.x) - sx, cam.sy(c.y) - sy); if (d < Math.max(c.r * cam.zoom, 14) && d < bd) { bd = d; best = c; } }
    return best;
  }
  tap(sx, sy, shift) {
    const cam = this.cam, w = this.w;
    if (this.targeting) { this.place(cam.wx(sx), cam.wy(sy), shift); return; }
    let best = null, bd = 20;
    for (const u of w.usUnits) { if (u.status === 'gone') continue; const d = Math.hypot(cam.sx(u.x) - sx, cam.sy(u.y) - sy); if (d < bd) { bd = d; best = u; } }
    if (best) { this.select(w.elOf(best)); this.inspect = best; this.renderCard(); }
    else if (this.contactAt(sx, sy)) { const c = this.contactAt(sx, sy); if (this.sel) { this.targeting = 'suppress'; this.place(c.x, c.y, shift); } else this.hint.innerHTML = '<b>Enemy marker.</b> Select a squad first, then click the marker to suppress it.'; }
    else { this.inspect = null; this.renderCard(); if (this.sel) this.select(null); } // click on empty ground: let go of the squad and close the man's card
  }

  // formation icon, technique and sector for the man's card
  formLine(u) {
    const w = this.w, el = w.elOf(u), F = w.pack.doctrine.formations; if (!F || !el || !el.fmtShown) return '';
    const T = F.types[el.fmtShown], tn = F.technique.names[el.techShown || 'traveling'], sec = u.sector ? u.sector.kind : '';
    const dis = u.disorder > 0.55 ? ' <b class="warn">bunching, out of position</b>' : u.disorder > 0.35 ? ' drifting out of position' : '';
    return `<div title="${T.text.replace(/"/g, '')}"><span class="fico">${T.icon}</span> ${T.name}${el.autoForm ? ' (auto)' : ''} · ${F.technique.icons[el.techShown || 'traveling']} ${tn}${el.autoTech ? ' (auto)' : ''}${sec ? ' · watching ' + sec : ''}${dis}</div>`;
  }
  renderCard() {
    const u = this.inspect, c = this.card;
    if (!u) { c.classList.add('hidden'); this.cardHtml = ''; return; }
    const w = this.w, pin = w.pinOf(u);
    const nerve = u.nerve > 1.15 ? 'rock steady' : u.nerve > 0.95 ? 'steady' : u.nerve > 0.8 ? 'nervous' : 'jumpy';
    let cond;
    if (u.status === 'dead') cond = u.diedOfWounds ? '<b class="bad">Died of wounds</b>' : '<b class="bad">Killed in action</b>';
    else if (u.status === 'down') cond = u.stabilized ? '<b class="warn">Down. Bleeding stopped, needs evacuation.</b>' : '<b class="bad">Down and bleeding. Needs a medic now.</b>';
    else if (u.status === 'wounded') cond = '<b class="warn">Wounded, still fighting (slower, worse aim)</b>';
    else cond = '<b class="ok">Fit</b>';
    const extra = u.treating ? `Treating ${w.label(u.treating)}.` : u.brokenT > 0 ? 'Panicked, falling back.' : u.supp > pin ? 'Pinned down.' : u.supp > 12 ? 'Under fire.' : '';
    const hp = Math.max(0, Math.min(100, u.hp));
    const wl = u.wounds.length ? u.wounds.map((x) => `<li>${x.sev} ${x.what}, ${x.loc} <i>(T+${Math.floor(x.t / 60)}:${String(x.t % 60).padStart(2, '0')})</i></li>`).join('') : '<li>none</li>';
    c.classList.remove('hidden');
    const html = `<div class="rh"><b>${w.label(u)}</b><button class="btn sm" id="cx">×</button></div>
      <div class="sub2">${u.roleName} · ${w.elOf(u).name} · ${u.exp}</div>
      ${u.bio ? `<div class="sub2">${u.bio.nick ? '“' + u.bio.nick + '” · ' : ''}age ${u.bio.age} · ${u.bio.town}${u.shortTimer ? ' · <b class="warn">short-timer</b>' : ''}</div>` : ''}
      ${u.traits && u.traits.length ? `<div class="sub2" title="${traitTexts(w.pack, u.traits).join(' ').replace(/"/g, '')}">${traitNames(w.pack, u.traits).join(', ')}: ${traitTexts(w.pack, u.traits).join(' ')}</div>` : ''}
      ${u.memText ? `<div class="sub2">He ${u.memText}.</div>` : ''}
      ${u.stressText ? `<div class="sub2"><i>${u.stressText}</i></div>` : ''}
      <div>${cond}${extra ? '<br>' + extra : ''}</div>
      <div class="bars"><span>Health</span><div class="bar2"><i style="width:${hp}%;background:${hp > 55 ? '#7bb661' : hp > 25 ? '#e0b43c' : '#d9473a'}"></i></div>
      <span>Under fire</span><div class="bar2"><i style="width:${Math.min(100, u.supp / pin * 100)}%;background:#e98a3c"></i></div></div>
      <div>${u.wdef.name}: ${u.mag} in mag, ${u.mags} spare${u.dry ? ' <b class="bad">(dry)</b>' : ''}</div>
      <div>Nerve: ${nerve}${u.status === 'ok' || u.status === 'wounded' ? ` · now <b class="mind-${mindOf(w, u)}">${mindLabel(w, mindOf(w, u))}</b>` : ''}</div>
      ${this.formLine(u)}
      <div>Record: ${u.kills} kill${u.kills === 1 ? '' : 's'}, ${u.shots} shots, ${u.hits} hits</div>
      <div class="wl"><b>Wounds</b><ul>${wl}</ul></div>`;
    if (html !== this.cardHtml) { this.cardHtml = html; c.innerHTML = html; }
    if (!c.dataset.wired) { c.dataset.wired = '1'; const close = (e) => { if (e.target.closest && e.target.closest('#cx')) { e.preventDefault(); e.stopPropagation(); this.inspect = null; this.cardHtml = ''; this.renderCard(); } }; c.addEventListener('pointerdown', close); c.addEventListener('click', close); }
  }

  // called every frame
  update() {
    const w = this.w;
    if (w.mineQueue && w.mineQueue.length && !this.mineOpen && !w.result) this.askMine(w.mineQueue[0]);
    const camp = !!(this.actions.inCampaign && this.actions.inCampaign()); if (this.homeShown !== camp) { this.homeShown = camp; this.btnHome.style.display = camp ? '' : 'none'; }
    { const modalOn = !this.modal.classList.contains('hidden'); this.root.classList.toggle('plain', modalOn && !this.missionLive && !this.briefing); }
    if (this.autoPause && !this.contactPaused && this.missionLive && !w.result && w.platContactT >= 0 && this.speed > 0 && (w.sgtDone || w.time - w.platContactT > 2.5)) {
      this.contactPaused = true; this.setSpeed(0);
      const th = w.threat; if (th && Math.hypot(th.x - this.cam.x, th.y - this.cam.y) > 60) { this.follow = false; this.cam.x = (this.cam.x + th.x) / 2; this.cam.y = (this.cam.y + th.y) / 2; this.refreshTop(); }
      this.hint.innerHTML = '<b style="color:#ff8a6a">Contact. The game is paused.</b> Look, give orders (they are sent when you resume), then press <b>Space</b> to go on. Turn this off with the Auto-pause button.';
      this.coach(2);
    }
    this.sgtUpdate();
    const t = Math.floor(w.time); this.clock.textContent = `T+ ${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    this.clock.title = `${w.missionId}, seed ${w.seed} (F8 copies debug info)`;
    { const lt = w.lt; if (!this.ltChip) { this.ltChip = el('button', 'btn sm', ''); this.ltChip.title = 'Your own condition. Click to see your wounds.'; this.ltChip.onclick = () => { const q = this.w.lt; if (q) { this.inspect = q; this.cardHtml = ''; } }; this.clock.after(this.ltChip); }
      if (lt) { const bad = lt.status === 'dead' ? 'dead' : lt.status === 'down' ? 'DOWN' : lt.status === 'wounded' ? 'wounded' : ''; const txt = 'You: ' + (bad || 'fit') + (lt.wounds.length ? ` (${lt.wounds.length} wound${lt.wounds.length === 1 ? '' : 's'})` : ''); if (this.ltChip.textContent !== txt) { this.ltChip.textContent = txt; this.ltChip.style.color = bad === 'DOWN' || bad === 'dead' ? '#ff6a5a' : bad ? '#f0c24a' : ''; } } }
    if (!this.seedTag) { this.seedTag = el('span', 'seedtag'); this.seedTag.style.cssText = 'margin-left:8px;opacity:.6;font-size:11px'; this.clock.after(this.seedTag); }
    this.seedTag.textContent = /[?&]dev=1/.test(globalThis.location ? location.search : '') ? `${w.missionId} #${w.seed}` : '';
    // log
    while (this.shown < w.events.length) {
      const ev = w.events[this.shown++];
      // repeated lines (the same squad taking fire again, five units halting at once) become one line that updates, with a count
      let key = null, mt;
      if ((mt = /^(.+?): Taking fire! Source roughly (.*)$/.exec(ev.text))) key = 'fire:' + mt[1];
      else if (/: contact, halting\./.test(ev.text)) key = 'halt';
      const prev = key && this.logKeys && this.logKeys[key];
      if (prev && prev.div.parentNode === this.log && performance.now() - prev.at < 45000) {
        prev.n++; prev.at = performance.now(); prev.div.dataset.t = performance.now();
        prev.div.textContent = key === 'halt' ? `Contact: ${prev.n} units halting.` : `${mt[1]}: under fire (${mt[2]}) x${prev.n}`;
        continue;
      }
      const d = el('div', 'ln ' + (ev.kind === 'radio' ? 'rad' : ev.kind), ev.text); this.log.appendChild(d);
      if (key) { this.logKeys = this.logKeys || {}; this.logKeys[key] = { div: d, n: 1, at: performance.now() }; }
      d.dataset.t = performance.now();
      while (this.log.children.length > 8) { const old = [...this.log.children].find((c) => !c.classList.contains('casualty')) || this.log.firstChild; this.log.removeChild(old); }
    }
    for (const d of this.log.children) { const age = (performance.now() - d.dataset.t) / 1000; d.style.opacity = Math.max(d.classList.contains('casualty') ? 0.85 : 0.35, 1 - age / 40); }
    // chips
    for (const e of w.elements) {
      let c = this.chips[e.id];
      if (!c) {
        c = this.chips[e.id] = { root: el('div', 'chip'), name: el('div', 'nm'), cnt: el('div', 'ct'), st: el('div', 'st') };
        c.root.style.setProperty('--c', EL_COLORS[e.id]);
        c.root.append(c.name, c.cnt, c.st); c.root.onclick = (ev) => { this.select(e, ev.shiftKey); const L = leaderOf(e); if (L) { this.follow = false; this.refreshTop(); this.cam.x = L.x; this.cam.y = L.y; } };
        this.oob.appendChild(c.root);
      }
      const act = e.units.filter(isActive).length, tot = e.units.length, down = e.units.filter((u) => u.status === 'down').length, ev = e.units.filter((u) => u.evac).length, dead = e.units.filter((u) => u.status === 'dead').length;
      c.name.textContent = e.name; { const st = e.settings, oc = !st ? 'auto' : st.initiative === 'off' ? 'hold' : st.onContact || 'auto'; c.name.title = 'On contact: ' + (oc === 'auto' ? 'the leader decides' : oc === 'hold' ? 'hold and return fire' : oc === 'fix' ? 'fix them' : 'break contact'); if (oc !== 'auto') c.name.textContent = e.name + ' · ' + (oc === 'hold' ? 'hold' : oc === 'fix' ? 'fix' : 'break'); }
      c.cnt.innerHTML = `${act}/${tot}${down ? ` <i class="dn">${down}↓</i>` : ''}${dead ? ` <i class="kd">${dead}✝</i>` : ''}${ev ? ` <i class="ev">${ev}✚</i>` : ''}`;
      const inC = w.time - e.contactT < 12;
      const o = e.order ? e.order.type : 'halt';
      { const nxt = e.pending ? w.pendingOrders.filter((q) => q.el === e).reduce((m, q) => Math.min(m, q.t - w.time), 99) : 0; c.st.textContent = (e.pending ? `order in ${Math.max(0, Math.ceil(nxt))}s · ` : '') + (!act ? 'out' : inC ? 'IN CONTACT' : o); }
      c.root.classList.toggle('contact', inC && act > 0); c.root.classList.toggle('sel', this.isSel(e)); c.root.classList.toggle('out', !act);
    }
    this.cmdBtns.forEach((b) => b.disabled = !this.sel || !!w.result);
    this.tick = (this.tick || 0) + 1;
    if (this.inspect && this.tick % 6 === 0) this.renderCard();
    if (this.rosterOpen && this.tick % 20 === 0) this.renderRoster();
    if (this.radioOpen && this.tick % 15 === 0) this.renderRadio();
    if (w.result && !this.shownResult) { this.shownResult = true; this.showResult(); }
  }

  renderRoster() {
    const r = this.roster;
    r.classList.toggle('hidden', !this.rosterOpen || !this.sel);
    if (!this.rosterOpen || !this.sel) return;
    const rows = this.sel.units.map((u) => `<tr class="${u.status}" data-id="${u.id}" style="cursor:pointer"><td>${u.rank}</td><td>${u.name}</td><td>${u.roleName}</td><td>${u.wdef.name}</td><td>${u.mag}+${u.mags}</td><td>${u.status}${u.status === 'down' ? (u.stabilized ? ' (stable)' : ' (bleeding)') : ''}</td><td>${u.exp}${u.replacement ? ' (new)' : ''}${u.career ? ` · ${u.career.missions} msn, ${u.career.kills} kills${u.career.wounds ? ', ' + u.career.wounds + ' wounds' : ''}` : ''}</td></tr>`).join('');
    r.innerHTML = `<div class="rh"><b>${this.sel.name}</b> <button class="btn sm" id="rx">close</button></div><table><tr><th></th><th>Name</th><th>Role</th><th>Weapon</th><th>Ammo</th><th>Status</th><th>Exp.</th></tr>${rows}</table>`;
    r.querySelector('#rx').onclick = () => { this.rosterOpen = false; this.renderRoster(); };
    r.querySelectorAll('tr[data-id]').forEach((tr) => { tr.onclick = () => { this.inspect = this.w.units[+tr.dataset.id]; this.renderCard(); }; });
  }

  showModal(html, buttons) {
    this.modal.innerHTML = `<div class="card">${html}<div class="btns"></div></div>`;
    const bx = this.modal.querySelector('.btns');
    for (const [label, fn] of buttons) { const b = el('button', 'btn big', label); b.onclick = () => { this.modal.classList.add('hidden'); fn(); }; bx.appendChild(b); }
    this.glossify(this.modal);
    this.modal.classList.remove('hidden');
  }
  // plain-English hover notes on the game's own jargon, so a number never appears without a way to find out what it means
  glossify(root) {
    const G = [[/battalion standing/g, 'How much battalion trusts and favours you. Higher means better supply and easier tasks. It moves with paperwork, results and how you treat the staff.'],
      [/the men's trust/g, 'How far the men will follow you without question. It grows when you look after them and falls when you waste them.'],
      [/your stress/g, 'Your own strain. High stress makes you slower to decide and harder on the men.'],
      [/platoon morale|morale of \d+ men|Morale/g, 'How the men feel: fed, dry, rested and alive. Low morale means slow orders and men who break under fire.'],
      [/\([A-F], information \d\)/g, 'Source and detail rating. The letter is how reliable the source is (A best, F worst); the number is how believable the detail is (1 best, 6 worst).'],
      [/short-timers?/g, 'A man with few days left on his tour. He is more careful, and losing him hurts the platoon more.'],
      [/DEROS/g, 'Date of return from overseas: the day your tour ends.']];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      if (!n.parentNode || /^(SCRIPT|STYLE|BUTTON|INPUT|TEXTAREA|OPTION|ABBR)$/.test(n.parentNode.nodeName)) continue;
      let html = null, txt = n.nodeValue;
      for (const [re, tip] of G) { re.lastIndex = 0; if (re.test(txt)) { re.lastIndex = 0; html = (html == null ? txt.replace(/&/g, '&amp;').replace(/</g, '&lt;') : html).replace(re, (m) => `<abbr title="${tip}" style="text-decoration:underline dotted;cursor:help">${m}</abbr>`); txt = html; } }
      if (html != null) { const sp = document.createElement('span'); sp.innerHTML = html; n.parentNode.replaceChild(sp, n); }
    }
  }
  // F8: mission id, seed, time and the last ~30 log lines, on the clipboard (and in the console) so a bug can be pasted to Claude
  debugInfo() {
    const w = this.w, t = Math.floor(w.time);
    const lines = w.events.slice(-30).map((e) => `${Math.floor(e.t / 60)}:${String(Math.floor(e.t % 60)).padStart(2, '0')} [${e.kind}] ${e.text}`);
    return [`Platoon Command debug info`, `mission: ${w.missionId}`, `seed: ${w.seed}`, `time: T+${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} (${w.time.toFixed(1)} s)`, `${this.sound ? this.sound.status() : 'audio: none'}`, `ambush: ${w.ambush.mode}${w.ambush.why ? ' (' + w.ambush.why + ')' : ''}`, `result: ${w.result ? w.result.outcome : 'running'}`, `url: ${globalThis.location ? location.pathname.split('/').pop() : ''}?mission=${w.missionId}&seed=${w.seed}`, `--- last log lines ---`, ...lines].join('\n');
  }
  copyDebug() {
    const txt = this.debugInfo();
    console.log(txt);
    const done = (ok) => this.w.say(ok ? 'Debug info copied to the clipboard. Paste it into your bug report.' : 'Could not reach the clipboard. The debug info is in the browser console (F12).', 'sys');
    const fallback = () => { try { const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); done(ok); } catch { done(false); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => done(true), fallback); else fallback();
  }
  // The career menu is the default; the old campaign menu below is DEPRECATED and kept behind ?legacy=1.
  showMenu(pack, saved, actions, savedCareer) {
    const legacy = /[?&]legacy=1/.test(globalThis.location ? location.search : '');
    if (!legacy && pack.career_config) { // the career is the game now; the old campaign menu stays behind ?legacy=1
      const s0 = pack.meta.setting, cb = [['New career', () => actions.creation()]];
      if (savedCareer) cb.unshift([`Continue career (week ${savedCareer.d.week + 1} of ${pack.career_config.tourWeeks})`, () => actions.continueCareer(savedCareer)]);
      cb.push(['Single mission', () => this.showMissionPicker(pack, actions)]);
      this.showModal(`<h2>Platoon Command</h2><p class="sub">${s0.operation} · ${s0.startDate} · ${s0.areaName}</p>
        <p>You are a new Second Lieutenant, sent to lead a rifle platoon for a one-year tour. Each week you have three actions: train, study, look after your men, keep the paperwork straight. Then the week turns over and the war and the Army answer. Patrols are the real thing, played out on the map.</p>
        ${savedCareer ? '<p class="sub">A career is saved. Starting a new one replaces it.</p>' : ''}`, cb);
      return;
    }
    const s = pack.meta.setting, btns = [['New campaign', () => (pack.lt ? this.showCreation(pack, actions) : actions.newCampaign())]];
    if (saved) btns.unshift([`Continue campaign (mission ${saved.d.done + 1})`, () => actions.continueCampaign(saved)]);
    btns.push(['Single mission', () => this.showMissionPicker(pack, actions)]);
    this.showModal(`<h2>Platoon Command</h2><p class="sub">${s.operation} · ${s.startDate} · ${s.areaName}</p>
      <p>You are the Lieutenant of a rifle platoon in a company of the 1st Cavalry Division (Airmobile). A <b>campaign</b> runs a chain of missions with the same men: experience, wounds and losses carry over, the dead are replaced by green troops and the evacuated sit the next one out. A <b>single mission</b> is a one-off.</p>
      ${saved ? `<p class="sub">Saved campaign: ${saved.d.done} mission${saved.d.done === 1 ? '' : 's'} complete.</p>` : ''}`, btns);
  }
  // The firebase between missions: the day, the platoon's state, and the company commander's tasking.
  showHome(pack, campaign, actions) { return campaign.dayOn(pack) ? showBase(this, pack, campaign, actions) : this.showFirebase(pack, campaign, actions); }
  showFirebase(pack, campaign, actions) {
    const C = pack.company, co = C.commander, t = campaign.task(pack), d = campaign.d;
    const people = Object.values(campaign.people), n = (st) => people.filter((p) => p.status === st).length;
    const last = d.log.length ? d.log[d.log.length - 1] : null;
    const notes = last ? last.notes.slice(0, 6).map((x) => `<li>${x}</li>`).join('') : '';
    this.showModal(`<h2>${C.firebase.name}</h2>
      <p class="sub">${dateOf(pack, d.cal)} · ${pack.tour ? `day ${d.cal + 1} of ${pack.tour.tourDays}, ${Math.max(0, campaign.ltDaysLeft(pack) ?? 0)} days to your DEROS` : `day ${d.day + 1} of the tour`} · the area is ${areaMood(d.intensity ?? C.intensity.start)}</p>
      ${people.length > 1 ? `<p>2nd Platoon: <b>${n('active')}</b> fit for duty${n('recovering') ? `, <b>${n('recovering')}</b> in the aid station` : ''}${n('kia') ? `, replacements coming for <b>${n('kia')}</b> killed` : ''}.</p>` : '<p>2nd Platoon has just arrived at the firebase.</p>'}
      ${pack.base && d.meters ? `<p class="sub">${wordFor(pack.base.meters.trustWords, d.meters.trust)} ${wordFor(pack.base.meters.standingWords, d.meters.standing)}</p>` : ''}
      ${pack.tour ? (() => { const st = people.filter((p) => p.status === 'active' && p.dep !== undefined && p.dep - d.cal <= pack.tour.shortTimerDays); return st.length ? `<p class="sub">${st.length} short-timer${st.length === 1 ? '' : 's'} (30 days or less to DEROS): ${st.map((p) => p.name).join(', ')}.</p>` : ''; })() : ''}
      ${notes ? `<p class="sub">Since the last mission:</p><ul>${notes}</ul>` : ''}
      <p class="sub">${co.rank} ${co.name} (${co.callsign}) calls you to the command post:</p>
      <p><i>&ldquo;${t.order}&rdquo;</i></p>${t.weak ? '<p class="sub">The platoon is understrength, so the company commander has given you a lighter task.</p>' : ''}
      <p><b>Tasking:</b> ${t.title}</p>`, [['Accept the tasking', () => actions.begin()], ...(pack.supply ? [['Supply and loadout', () => this.showSupply(pack, campaign, actions)]] : []), ['Menu', () => actions.menu()]]);
  }
  // Supply and loadout: what is in stock, what the platoon would draw, and a requisition to battalion supply.
  showSupply(pack, campaign, actions) {
    const S = pack.supply, st = campaign.stock(pack), draft = this.reqDraft = this.reqDraft || {};
    const render = () => {
      const lo = campaign.loadout(pack), need = campaign.need(pack), transit = {};
      for (const o of campaign.d.orders) for (const [k, q] of Object.entries(o.lines)) transit[k] = (transit[k] || 0) + q;
      const sel = (key, opts) => `<div class="optrow"><span class="lbl">${{ ammo: 'Ammunition', water: 'Water', meals: 'Rations' }[key]}</span> ${Object.entries(opts).map(([id, o]) => `<button class="btn sm${lo[key] === id ? ' on' : ''}" data-lo="${key}:${id}">${o.label}</button>`).join(' ')}</div>`;
      const rows = Object.entries(S.items).map(([k, it]) => `<tr><td>${it.name}</td><td>${st[k]}</td><td>${need[k]}${st[k] < need[k] ? ' <b style="color:#e8a070">short</b>' : ''}</td><td>${transit[k] || ''}</td><td><button class="btn sm" data-rq="${k}:-1">&minus;</button> <b>${draft[k] || 0}</b> <button class="btn sm" data-rq="${k}:1">+</button></td></tr>`).join('');
      const due = campaign.d.orders.map((o) => `due ${dateOf(pack, o.due)}`).join(', ');
      this.showModal(`${strip(pack, campaign)}<h2>Supply</h2><p class="sub">${campaign.locName(pack)} supply room. Stock, what the platoon would draw for one mission at this loadout, and what is on its way${due ? ' (' + due + ')' : ''}.</p>
        ${sel('ammo', S.loadouts.ammo)}${sel('water', S.loadouts.water)}${sel('meals', S.loadouts.meals)}
        <table class="aar"><tr><td><b>Item</b></td><td><b>Stock</b></td><td><b>Need</b></td><td><b>On order</b></td><td><b>Order more</b></td></tr>${rows}</table>
        <p class="sub">Heavier ammunition loads slow the men down. Short water and rations wear down speed and nerve. Requisitions take ${S.requisition.delayDays} days and may arrive short, late, or be turned down.</p><h3 style="margin:8px 0 3px">Requisition tracker</h3>${trackerHtml(pack, campaign)}`,
        [['Send the requisition', () => { const o = campaign.placeOrder(pack, draft); this.reqDraft = {}; actions.save(); this.w.say(o && o.denied ? 'Battalion supply turned the requisition down.' : o ? 'Requisition sent to battalion supply.' : 'Nothing requested.', 'sys'); this.showHome(pack, campaign, actions); }], ['Back', () => { this.reqDraft = {}; this.showHome(pack, campaign, actions); }]]);
      this.modal.querySelectorAll('[data-lo]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); const [k, v] = b.dataset.lo.split(':'); campaign.setLoadout(pack, k, v); actions.save(); render(); }; });
      this.modal.querySelectorAll('[data-rq]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); const [k, dir] = b.dataset.rq.split(':'), it = S.items[k]; draft[k] = Math.max(0, Math.min(it.maxOrder, (draft[k] || 0) + Number(dir) * it.step)); render(); }; });
    };
    render();
  }
  showStaffOffer(pack, campaign, actions) {
    this.showModal(`<h2>Battalion staff</h2><p class="sub">${dateOf(pack, campaign.d.cal)}</p><p>${pack.tour.ltStaff.text}</p>`,
      [['Take the staff job (end the campaign)', () => { campaign.takeStaffJob(); actions.save(); actions.next(); }], ['Stay with the platoon', () => { campaign.declineStaffJob(); actions.save(); actions.next(); }]]);
  }
  showCreation(pack, actions) { showLtCreation(this, pack, actions); }
  showTourEnd(pack, campaign, actions) {
    if (pack.base && pack.base.epilogue) return showEpilogue(this, pack, campaign, actions);
    const d = campaign.d, staff = d.over.reason === 'staff', lost = d.log.reduce((a, l) => a + (l.kia || 0), 0), enemy = d.log.reduce((a, l) => a + (l.enemyKIA || 0), 0);
    const people = Object.values(campaign.people);
    this.showModal(`<h2>${staff ? 'Reassigned to battalion staff' : 'Your tour is over'}</h2><p class="sub">${dateOf(pack, d.cal)} · ${d.cal} days in country</p>
      <p>${staff ? 'You hand the platoon to your platoon sergeant and report to the battalion staff. The men you led carry on without you.' : 'Your DEROS date has come. You hand over 2nd Platoon and fly home.'}</p>
      <table class="aar"><tr><td>Missions led</td><td>${d.done}</td></tr><tr><td>Men killed in action under your command</td><td>${lost}</td></tr><tr><td>Enemy killed or put down</td><td>${enemy}</td></tr><tr><td>Men who completed their tours and went home</td><td>${people.filter((p) => p.status === 'rotated').length}</td></tr></table>`,
      [['Menu', () => actions.menu()], ['Reset the campaign', () => actions.resetCampaign()]]);
  }
  showMissionPicker(pack, actions) {
    const ids = Object.keys(pack.missions);
    this.showModal(`<h2>Single mission</h2>${ids.map((id) => `<p><b>${pack.missions[id].title}</b><br><span class="sub">${pack.missions[id].goal}</span></p>`).join('')}`,
      [...ids.map((id) => [pack.missions[id].title, () => actions.single(id)]), ['Back', () => actions.menu()]]);
  }
  showBriefing(pack, mission, campaign) {
    this.briefing = true; this.contactPaused = false;
    const s = pack.meta.setting, m = mission || pack.missions.patrol_contact;
    const camp = campaign ? `<p class="sub">Campaign mission ${campaign.d.done + 1}. ${Object.values(campaign.people).filter((p) => p.status === 'kia').length} killed so far, ${Object.values(campaign.people).filter((p) => p.status === 'recovering').length} recovering.</p>` : '';
    this.showModal(`<h2>${m.title}</h2>
      <p class="sub">${s.operation} · ${s.startDate} · ${s.areaName}</p>${camp}
      <p>You are the Lieutenant, 2nd Platoon. ${m.brief}</p><p><b>Objective:</b> ${m.goal}</p>${this.w.issue && shortages(pack, this.w.issue).length ? `<p class="sub" style="color:#e8a070">Supply: ${shortages(pack, this.w.issue).join('; ')}.</p>` : ''}
      <p class="sub">The platoon moves on its own along its route. <b>Space</b> pauses, and the game pauses itself at the first contact. To give an order: click a squad card, choose an order, click the map. Or use the <b>Platoon</b> buttons to give one order to everybody.</p>
      <details><summary style="cursor:pointer;color:#e6b93f">All the controls</summary><ul>
        <li>Pick a squad (click it or its card), choose an order, then click the map. <b>Shift</b>-click a card adds a squad to the selection; <b>Shift</b>-click the map queues orders. Keys: M H X A S W C O Q E.</li>
        <li>Platoon buttons (keys Z V B N): fix them, flank, break contact, hold. The platoon sergeant may suggest one; Enter takes it.</li>
        <li>Orders reach squads after a delay: voice if you are close, radio if not. The dotted ring on the map counts it down.</li>
        <li>Rings with a ? are where the platoon thinks the enemy is (the bigger the ring, the less sure). Click one with a squad selected to put fire on it.</li>
        <li><b>Space</b> pauses; orders can be given while paused. Click a man to inspect his wounds. 1, 2, 3 set the speed.</li>
        <li><b>R</b> opens the radio: mortars, artillery, gunship, air strike, medevac, resupply, smoke. The RTO must be within 30 m of you.</li>
        <li>Brown dots are trunks, grey are rocks: hard cover. Light green blobs are foliage: hides you but bullets pass through.</li>
        <li>Route, pace, formation, fire discipline and point man are set per squad in the bar at the bottom. Squad names on the map show their formation.</li>
      </ul></details>`, [['Begin', () => { this.briefing = false; this.missionLive = true; this.setSpeed(2); this.coach(1); }], ['Menu', () => this.actions.menu()]]);
  }
  showResult() {
    const r = this.w.result, w = this.w;
    const away = r.enemyEscaped > (r.enemyKIA || 0) && r.enemyEscaped >= 3, title = { held: away ? 'Enemy driven off' : this.w.mission.title ? 'Fight won' : 'Ambush beaten', no_contact: 'Patrol complete', missed: 'Column slipped past', observed: 'Recon complete', compromised: 'Recon compromised', lt_down: 'Platoon leader down', ineffective: 'Platoon broken', timeout: 'Time', withdrawn: 'Back at the base' }[r.outcome] || 'After action';
    this.setSpeed(0); this.inspect = null; this.renderCard();
    const camp = this.actions.inCampaign && this.actions.inCampaign(), notes = camp ? this.actions.finish(r) : null;
    this.coach(3);
    const men = r.men;
    const lab = (m) => `${m.rank} ${m.name}`;
    const last = (m) => (m.wounds.length ? m.wounds[m.wounds.length - 1] : null);
    const wtxt = (m) => (m.wounds.length ? m.wounds.map((x) => `${x.sev} ${x.what}, ${x.loc}`).join('; ') : 'no recorded wound');
    const kia = men.filter((m) => m.status === 'dead');
    const evac = men.filter((m) => m.evac);
    const wia = men.filter((m) => m.status === 'down' || m.status === 'wounded');
    const killers = men.filter((m) => m.kills > 0).sort((a, b) => b.kills - a.kills);
    const sq = {};
    for (const m of men) { const s = (sq[m.squad] ||= { n: 0, kia: 0, wia: 0, kills: 0 }); s.n++; if (m.status === 'dead') s.kia++; else if (m.status === 'down' || m.status === 'wounded') s.wia++; s.kills += m.kills; }
    const list = (arr, f) => (arr.length ? `<ul class="rl">${arr.map(f).join('')}</ul>` : '<p class="sub">None.</p>');
    this.showModal(`<h2>${title}</h2><p class="sub">${r.text}</p>
      <table class="aar"><tr><td>Time</td><td>${Math.floor(r.time / 60)}m ${r.time % 60}s</td></tr>
      <tr><td>On their feet</td><td>${r.usActive} of ${r.usStart}</td></tr>
      <tr><td>Killed in action</td><td>${r.usKIA}</td></tr>
      <tr><td>Down (${r.usStabilized} stabilized)</td><td>${r.usDown}</td></tr>
      <tr><td>Evacuated by medevac</td><td>${r.usEvac}</td></tr>
      <tr><td>Wounded, still fighting</td><td>${r.usWounded}</td></tr>
      <tr><td>Enemy dead or down</td><td>${r.enemyKIA} of ${r.enemyTotal}</td></tr>
      <tr><td>Enemy slipped away</td><td>${r.enemyEscaped}</td></tr>
      <tr><td>Rounds fired (you / them)</td><td>${r.usRounds} / ${r.enemyRounds}</td></tr></table>
      <h3>What your orders did</h3><ul class="rl">${orderReview(w).map((l) => `<li>${l}</li>`).join('')}</ul>
      <h3>Killed in action</h3>${list(kia, (m) => `<li><b>${lab(m)}</b> <span>${m.role}, ${m.squad}${m.dow ? ', died of wounds' : ''}</span><br><i>${last(m) ? last(m).sev + ' ' + last(m).what + ', ' + last(m).loc : 'cause unknown'}</i></li>`)}
      <h3>Wounded</h3>${list(wia, (m) => `<li><b>${lab(m)}</b> <span>${m.role}, ${m.squad}, ${m.status === 'down' ? (m.stabilized ? 'down, stabilized' : 'down, still bleeding') : 'still fighting'}</span><br><i>${wtxt(m)}</i></li>`)}
      ${evac.length ? `<h3>Evacuated by medevac</h3>${list(evac, (m) => `<li><b>${lab(m)}</b> <span>${m.role}, ${m.squad}</span><br><i>${wtxt(m)}</i></li>`)}` : ''}
      ${notes ? `<h3>Campaign</h3>${notes.length ? `<ul class="rl">${notes.map((n) => `<li>${n}</li>`).join('')}</ul>` : '<p class="sub">No changes to the roster.</p>'}` : ''}
      <h3>By squad</h3><table class="aar">${Object.entries(sq).map(([n, s]) => `<tr><td>${n}</td><td>${s.n} men · ${s.kia} KIA · ${s.wia} WIA · ${s.kills} kills</td></tr>`).join('')}</table>
      <h3>Kills</h3>${list(killers.slice(0, 6), (m) => `<li><b>${lab(m)}</b> <span>${m.role}, ${m.squad}</span> ${m.kills} kill${m.kills > 1 ? 's' : ''} <i>(${m.shots} rounds, ${m.hits} hits)</i></li>`)}`,
      camp ? [[this.actions.careerOn && this.actions.careerOn() ? 'Back to the base' : 'Back to the firebase', () => this.actions.next()], ['Menu', () => this.actions.menu()]] : [['New patrol', () => this.actions.restart(false)], ['Same ground again', () => this.actions.restart(true)], ['Menu', () => this.actions.menu()]]);
    // leaving the result screen ends the mission view: menus and base screens get a plain background
    for (const b of this.modal.querySelectorAll('.btns button')) { const f = b.onclick; b.onclick = (e) => { this.missionLive = false; return f && f.call(b, e); }; }
  }
}
