// The three minigames, played on screen (logic and scoring in src/sim/career/minigames.js). Each is under a minute.
import { makeRifle, scoreRifle, makePt, scorePt, makeForm, scoreForm } from '../../sim/career/minigames.js';

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/* screen:minigame */
export function playMinigame(root, pack, career, action, done, cancel) {
  const ov = document.createElement('div'); ov.className = 'ov'; root.appendChild(ov);
  const st = career.d.stats, rng = career.rng(21);
  const close = () => { ov.remove(); };
  const frame = (title, how, inner) => { ov.innerHTML = `<div class="paper wide"><span class="stamp">${esc(title)}</span><h2>${esc(action.name)}</h2><p class="sub">${how}</p>${inner}<p><button class="btn ghost" data-cancel="1">Not now</button></p></div>`; ov.querySelector('[data-cancel]').onclick = () => { stop(); close(); cancel(); }; };
  let raf = 0; const stop = () => { cancelAnimationFrame(raf); window.onkeydown = null; };
  const finish = (score) => { stop(); close(); done(score); };
  if (action.minigame === 'rifle') rifle(); else if (action.minigame === 'pt') pt(); else form();

  function rifle() {
    const g = makeRifle(rng, st.marksmanship), shots = [];
    frame('Rifle range', 'Click each target while it is up. A steadier shot (marksmanship) gives bigger, longer-lasting targets.', `<div class="range" id="rg"><button class="btn big" id="go">Start</button></div>`);
    ov.querySelector('#go').onclick = () => {
      const rg = ov.querySelector('#rg'); rg.innerHTML = ''; const t0 = performance.now(), els = g.targets.map((q) => { const e = document.createElement('i'); e.className = 'tg'; e.style.cssText = `left:${q.x * 100}%;top:${q.y * 100}%;width:${q.r * 2 * 640}px;height:${q.r * 2 * 640}px;display:none`; rg.appendChild(e); return e; });
      rg.onmousedown = (ev) => { const r = rg.getBoundingClientRect(), t = (performance.now() - t0) / 1000; shots.push({ t, x: (ev.clientX - r.left) / r.width, y: (ev.clientY - r.top) / r.height }); const p = document.createElement('b'); p.className = 'ping'; p.style.cssText = `left:${ev.clientX - r.left}px;top:${ev.clientY - r.top}px`; rg.appendChild(p); setTimeout(() => p.remove(), 250); };
      const tick = () => { const t = (performance.now() - t0) / 1000; g.targets.forEach((q, i) => { els[i].style.display = t >= q.t && t <= q.t + q.life ? 'block' : 'none'; }); if (t > g.length) return finish(scoreRifle(g, shots)); raf = requestAnimationFrame(tick); };
      tick();
    };
  }
  function pt() {
    const g = makePt(rng, st.fitness, st.health), taps = [];
    frame('PT test', 'Tap SPACE (or click) when the ring closes on the dot. You tire as it goes on; a fitter man holds the pace and gets a wider window.', `<div class="pt" id="pt"><button class="btn big" id="go">Start</button></div>`);
    ov.querySelector('#go').onclick = () => {
      const box = ov.querySelector('#pt'); box.innerHTML = '<div class="dot"></div><div class="ring" id="ring"></div><div class="rep" id="rep">0</div>'; const ring = box.querySelector('#ring'), rep = box.querySelector('#rep'), t0 = performance.now();
      const hit = () => { taps.push((performance.now() - t0) / 1000); rep.textContent = taps.length; };
      window.onkeydown = (e) => { if (e.code === 'Space') { e.preventDefault(); hit(); } }; box.onmousedown = hit;
      const tick = () => { const t = (performance.now() - t0) / 1000; const next = g.beats.find((b) => b + g.slack > t); if (next !== undefined) { const k = Math.max(0, Math.min(1, (next - t) / 0.8)); ring.style.transform = `scale(${1 + k * 2.2})`; ring.style.opacity = String(1 - k * 0.8); } if (t > g.length) return finish(scorePt(g, taps)); raf = requestAnimationFrame(tick); };
      tick();
    };
  }
  function form() {
    const g = makeForm(rng, pack.career_config.form, st.respectSup, st.tactics), t0 = performance.now();
    frame('Requisition', `Copy each line of the platoon's memo into the right stock code and quantity. You have about ${Math.round(g.limit)} seconds before it costs you.`,
      `<div class="formrow"><table class="tbl"><tr><th>Memo: the platoon needs</th><th>Stock code</th><th>Quantity</th></tr>${g.lines.map((l, i) => `<tr><td>${esc(l.name)}: <b>${l.qty}</b></td><td><input data-c="${i}" size="5" maxlength="6" placeholder="code"></td><td><input data-q="${i}" size="4" maxlength="5" placeholder="qty"></td></tr>`).join('')}</table>
      <table class="tbl cat"><tr><th colspan="2">Supply catalog</th></tr>${g.catalog.map((i) => `<tr><td>${esc(i.name)}</td><td><b>${esc(i.code)}</b></td></tr>`).join('')}</table></div><p><button class="btn big" id="go">Send it in</button></p>`);
    ov.querySelector('#go').onclick = () => { const ans = g.lines.map((_, i) => ({ code: ov.querySelector(`[data-c="${i}"]`).value, qty: ov.querySelector(`[data-q="${i}"]`).value })); finish(scoreForm(g, ans, (performance.now() - t0) / 1000)); };
  }
}
