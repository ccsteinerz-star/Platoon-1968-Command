// Character creation: one screen, cosmetic only, no dialogue. Then the finished character card, then the arrival at the rear base.
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/* screen:creation */
export function showCreation(host, pack, deps) {
  const C = pack.career_config, towns = (pack.personality && pack.personality.towns) || [];
  const root = document.createElement('div'); root.id = 'cr-create'; host.appendChild(root);
  const opts = (arr) => arr.map((x) => `<option>${esc(x)}</option>`).join('');
  const form = () => {
    root.innerHTML = `<div class="paper wide"><span class="stamp">Personnel file</span><h2>Your Lieutenant</h2><p class="sub">Who you were before the Army. This is flavor: it is written in your record and your letters, but it does not change your stats. What you do in the field and at the rear does.</p>
      <p><label>Name <input id="n" maxlength="24" placeholder="e.g. James Whitaker" style="width:15em"></label> <label>Hometown <input id="t" list="tw" maxlength="40" placeholder="e.g. Dayton, Ohio" style="width:15em"></label><datalist id="tw">${towns.map((t) => `<option value="${esc(t)}">`).join('')}</datalist></p>
      <p><b>Commissioned through</b></p><p>${C.routes.map((r, i) => `<label class="opt"><input type="radio" name="r" value="${r.id}"${i === 1 ? ' checked' : ''}> <b>${esc(r.name)}</b> <small>${esc(r.text)}</small></label>`).join('')}</p>
      <p><label>Background <select id="b">${opts(C.backgrounds)}</select></label> <label>Education <select id="e">${opts(C.educations)}</select></label> <label>Family <select id="f">${opts(C.families)}</select></label></p>
      <p><button class="btn" id="rnd">Surprise me</button> <button class="btn big" id="ok">Continue</button> <button class="btn ghost" id="back">Back</button></p><p class="bad" id="er"></p></div>`;
    const q = (s) => root.querySelector(s), pick = (a) => a[Math.floor(Math.random() * a.length)];
    q('#rnd').onclick = () => { q('#n').value = pick(['James Whitaker', 'Tom Kessler', 'Daniel Ruiz', 'Robert Hale', 'Paul Mercer', 'Michael Doyle']); q('#t').value = pick(towns.length ? towns : ['Dayton, Ohio']); q('#b').selectedIndex = Math.floor(Math.random() * C.backgrounds.length); q('#e').selectedIndex = Math.floor(Math.random() * C.educations.length); q('#f').selectedIndex = Math.floor(Math.random() * C.families.length); const r = [...root.querySelectorAll('input[name=r]')]; pick(r).checked = true; };
    q('#back').onclick = () => { root.remove(); deps.menu(); };
    q('#ok').onclick = () => { const name = q('#n').value.trim(); if (name.length < 2) { q('#er').textContent = 'Give the Lieutenant a name.'; return; } card({ name, hometown: q('#t').value.trim() || 'Unknown', route: (root.querySelector('input[name=r]:checked') || {}).value || 'ocs', background: q('#b').value, education: q('#e').value, family: q('#f').value }); };
  };
  const card = (spec) => {
    const route = C.routes.find((r) => r.id === spec.route);
    root.innerHTML = `<div class="paper"><span class="stamp">Assigned</span><h2>Second Lieutenant ${esc(spec.name)}</h2><p><b>${esc(spec.hometown)}</b> · ${esc(route.name)} · ${esc(spec.education)}</p><p>${esc(spec.background)}. ${esc(spec.family)}.</p><p>${esc(route.text)} You report to the rear base, a fictional company of the 1st Cavalry Division (Airmobile), January 1968. The war is out there. First the paperwork.</p>
      <p><button class="btn big" id="go">Report for duty</button> <button class="btn ghost" id="again">Change</button></p></div>`;
    root.querySelector('#again').onclick = form; root.querySelector('#go').onclick = () => { root.remove(); deps.begin(spec); };
  };
  form();
}
