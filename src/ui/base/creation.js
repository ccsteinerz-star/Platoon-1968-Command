// Character creation screen: the player builds the Lieutenant from scratch (data: lt.json). Menus only.
import { validate } from '../../sim/base/lt.js';

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const trow = (type, name, t, checked) => `<label class="opt" style="display:block;margin:4px 0"><input type="${type}" name="${name}" value="${t.id}"${checked ? ' checked' : ''}> <b>${esc(t.name)}</b> <span class="sub">${esc(t.text)}</span></label>`;

// state: what the player has typed so far; errors: lines to show above the form
export function showLtCreation(ui, pack, actions, state = {}, errors = []) {
  const L = pack.lt, has = (arr, id) => (arr || []).includes(id);
  const towns = (pack.personality && pack.personality.towns) || [];
  ui.showModal(`<h2>Your Lieutenant</h2>
    <p class="sub">Nobody makes him for you. These choices follow you through the tour: how the men take to you, how battalion sees you, and what is written about you at the end.</p>
    ${errors.length ? `<p class="bad">${errors.map(esc).join('<br>')}</p>` : ''}
    <div class="form" style="max-height:52vh;overflow:auto;padding-right:6px;border-top:1px solid #3a4630;border-bottom:1px solid #3a4630">
     <p><label>Name <input id="lt-name" maxlength="24" value="${esc(state.name)}" placeholder="e.g. James Whitaker" style="width:14em"></label>
        <label style="margin-left:10px">Hometown <input id="lt-town" list="lt-towns" maxlength="40" value="${esc(state.hometown)}" placeholder="e.g. Dayton, Ohio" style="width:14em"></label>
        <datalist id="lt-towns">${towns.map((t) => `<option value="${esc(t)}">`).join('')}</datalist></p>
     <p><b>How you were commissioned</b></p>${L.commissions.map((c) => trow('radio', 'lt-com', c, state.commission === c.id)).join('')}
     <p><b>Before that</b></p>${L.priors.map((c) => trow('radio', 'lt-pri', c, state.prior === c.id)).join('')}
     <p><b>Strengths</b> <span class="sub">(choose ${L.pick.strengths})</span></p>${L.strengths.map((c) => trow('checkbox', 'lt-str', c, has(state.strengths, c.id))).join('')}
     <p><b>Flaws</b> <span class="sub">(choose ${L.pick.flaws})</span></p>${L.flaws.map((c) => trow(L.pick.flaws === 1 ? 'radio' : 'checkbox', 'lt-fla', c, has(state.flaws, c.id))).join('')}
     <p><b>What you tell yourself</b></p>
     <p><select id="lt-stmt">${L.statements.map((s) => `<option${state.statement === s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></p>
    </div>`,
  [['Take command', () => {
    const q = (sel) => [...ui.modal.querySelectorAll(sel)];
    const spec = {
      name: ui.modal.querySelector('#lt-name').value, hometown: ui.modal.querySelector('#lt-town').value,
      commission: (q('input[name=lt-com]:checked')[0] || {}).value, prior: (q('input[name=lt-pri]:checked')[0] || {}).value,
      strengths: q('input[name=lt-str]:checked').map((i) => i.value), flaws: q('input[name=lt-fla]:checked').map((i) => i.value), statement: ui.modal.querySelector('#lt-stmt').value,
    };
    const v = validate(pack, spec);
    if (!v.ok) return showLtCreation(ui, pack, actions, spec, v.errors);
    actions.createCampaign(v.spec);
  }], ['Back', () => actions.menu()]]);
  // keep the pick limits tidy: tick a third strength and the first one clears
  const boxes = ui.modal.querySelectorAll('input[name=lt-str]');
  boxes.forEach((b) => b.addEventListener('change', () => { const on = [...boxes].filter((x) => x.checked); if (on.length > L.pick.strengths) { const other = on.find((x) => x !== b); other.checked = false; } }));
}
