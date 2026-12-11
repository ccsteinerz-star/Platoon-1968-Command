// Ambush scorecards: runs the player's own ambush (mission ambush_set) with a scripted player and measures the result.
// Usage: node tools/ambush_card.mjs [runs=12] [bot=good|early|late|loud|lazy] [--save file.json] [--base file.json]
// Per run: time from the column starting to the spring, what sprang it (our shot, or they spotted us), how many of the enemy were inside the kill zone
// at that moment and how many of those died, how many got away, our losses, rounds by element. The yield is kill-zone casualties / men in the kill zone.
import fs from 'fs';
import { loadPack } from '../tests/loadpack.mjs';
import { World } from '../src/sim/world.js';
import { isActive } from '../src/sim/units.js';

function sOf(w, x, y) { let best = 0, bd = 1e9; for (let s = 0; s <= w.map.trailLen; s += 2) { const p = w.map.trailAt(s), d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = s; } } return best; }
function deploy(w, side = 1, off = 11) {
  const kz = w.kz;
  const at = (s, o = off) => { const p = w.map.trailAt(s); return { x: p.x - Math.sin(p.heading) * side * o, y: p.y + Math.cos(p.heading) * side * o }; };
  const plan = { sq1: kz.s0 + 44, wpn: kz.s0 + 30, hq: kz.s0 + 22, sq2: kz.s0 + 14, sq3: kz.s0 + 4 };
  for (const [id, s] of Object.entries(plan)) {
    // a file laid along the trail: walk to a point behind the spot, then up to it, so the squad ends strung out parallel to the trail
    const back = at(s - 30, id === 'hq' ? 22 : off), p = at(s, id === 'hq' ? 22 : off);
    w.order(id, { type: 'firemode', mode: id === 'wpn' ? 'hold' : 'signal' });
    w.order(id, { type: 'move', x: back.x, y: back.y, pace: 'fast', route: 'quick', formation: 'file' });
    w.order(id, { type: 'move', x: p.x, y: p.y, pace: 'fast', route: 'quick', formation: 'file' }, true);
    w.order(id, { type: 'hold' }, true);
  }
}
// the ideal setup, placed by hand: every man lies parallel to the trail at the given distance from it, spaced evenly, the guns in the middle (a measure of the best a player could do)
function place(w, lat = 14, gap = 5) {
  const kz = w.kz, side = 1, order = ['sq1', 'wpn', 'sq2', 'sq3'];
  let s = kz.s1 + 8;
  for (const id of order) {
    const el = w.elById[id]; el.formation = 'file';
    el.units.forEach((u, i) => {
      const p = w.map.trailAt(s - i * gap);
      u.x = p.x - Math.sin(p.heading) * side * lat; u.y = p.y + Math.cos(p.heading) * side * lat; u.posture = 'prone'; u.heading = p.heading;
    });
    s -= el.units.length * gap + 4;
  }
  const hq = w.elById.hq, ph = w.map.trailAt(kz.s0 + 20);
  hq.units.forEach((u, i) => { u.x = ph.x - Math.sin(ph.heading) * 24; u.y = ph.y + Math.cos(ph.heading) * 24 - i * 2; u.posture = 'prone'; u.heading = ph.heading; });
  for (const e of w.elements) { w.order(e.id, { type: 'firemode', mode: e.id === 'wpn' ? 'hold' : 'signal' }); w.order(e.id, { type: 'hold', formation: 'file' }); }
}
// the stretch of trail our firing line lies alongside (riflemen and guns, not the HQ), plus a little: the real kill zone of whatever the player laid out
function reach(w) {
  const ss = w.usUnits.filter((u) => isActive(u) && u.elId !== 'hq').map((u) => sOf(w, u.x, u.y)).sort((a, b) => a - b);
  return { lo: ss[0] - 8, hi: ss[ss.length - 1] + 8 };
}
// the kill zone = every enemy within 30 m of one of our riflemen or gunners at the moment the ambush opens
function spring(w, st) { st.sprung = w.time; st.springS = w.enemyUnits.filter(isActive).map((e) => sOf(w, e.x, e.y)); st.kzIds = w.enemyUnits.filter((e) => isActive(e) && w.usUnits.some((f) => isActive(f) && f.elId !== 'hq' && Math.hypot(f.x - e.x, f.y - e.y) < 30)).map((e) => e.id); w.order('wpn', { type: 'firemode', mode: 'free' }); { const mid = w.map.trailAt(st.kzIds && st.kzIds.length ? sOf(w, w.enemyUnits.find((e) => e.id === st.kzIds[Math.floor(st.kzIds.length / 2)]).x, w.enemyUnits.find((e) => e.id === st.kzIds[Math.floor(st.kzIds.length / 2)]).y) : (w.kz.s0 + w.kz.s1) / 2); w.order('wpn', { type: 'suppress', x: mid.x, y: mid.y, dur: 40 }); } for (const e of w.elements) if (e.id !== 'wpn') w.order(e.id, { type: 'firemode', mode: 'signal' }); }
// bots: good = springs when the main body fills the kill zone (at least `fill` men inside) or the lead man reaches its far end
export function bot(w, st, name, o = {}) {
  if (name === 'lazy') return;
  if (!st.deployed) { st.deployed = true; if (name === 'perfect') place(w); else if (name === 'poor') place(w, 5, 2.5); else deploy(w); return; }
  if (w.column && w.column.started && st.colT === undefined) st.colT = w.time;
  if (st.sprung !== undefined || !w.column || !w.column.started) return;
  const kz = w.kz, act = w.enemyUnits.filter(isActive), ss = act.map((e) => sOf(w, e.x, e.y));
  const R = st.R || (st.R = reach(w)), inZone = ss.filter((s) => s >= R.lo && s <= R.hi).length, head = ss.length ? Math.min(...ss) : 1e9;
  if (name === 'loud') { if (act.some((e) => w.usUnits.some((f) => isActive(f) && Math.hypot(e.x - f.x, e.y - f.y) < 40))) spring(w, st); return; }
  const fill = name === 'poor' ? 6 : name === 'early' ? 4 : name === 'late' ? 18 : (o.fill || 12);
  if (inZone >= fill || head <= R.lo + 12 || w.ambush.mode !== 'hidden') spring(w, st); // the head man has walked the whole zone: now or never
}
export function runOne(pack, seed, name = 'good', o = {}) {
  const w = new World({ pack, seed, missionId: 'ambush_set' }), st = {};
  let firstUs = null, firstEn = null, spotFirst = null;
  while (!w.result && w.time < 900) {
    w.step();
    if (w.tick % 10 === 0) bot(w, st, name, o);
    if (firstUs === null && w.usFiredT > 0) firstUs = w.time;
    if (firstEn === null && w.enemyUnits.some((e) => e.shots > 0)) firstEn = w.time;
    if (spotFirst === null && w.column && w.column.started && w.enemyUnits.some((e) => { for (const k of e.known.values()) if (k.unit && k.unit.side === 'us' && k.vis) return true; return false; })) spotFirst = w.time;
  }
  const r = w.result || w.summary(), kz = w.kz;
  const en = w.enemyUnits, kzIds = st.kzIds || [], inKz = kzIds.length, kzDown = en.filter((e) => kzIds.includes(e.id) && (e.status === 'dead' || e.status === 'down')).length;
  const casualties = en.filter((e) => e.status === 'dead' || e.status === 'down').length;
  // truth about who sprang it: our first shot, or the column seeing us before anybody shot
  const truth = firstUs !== null && (spotFirst === null || firstUs <= spotFirst) ? 'ambushed' : 'spotted';
  const rounds = {}; for (const e of w.elements) rounds[e.id] = e.units.reduce((a, u) => a + u.shots, 0);
  return { seed, outcome: w.result ? w.result.outcome : 'running', why: w.ambush.why, truth, sprang: st.sprung !== undefined ? +(st.sprung - (st.colT ?? 0)).toFixed(0) : null,
    inKz, casualties, escaped: r.enemyEscaped, total: r.enemyTotal, usKIA: r.usKIA, usDown: r.usDown, usWounded: r.usWounded, lt: w.lt ? w.lt.status : '-', rounds, usRounds: r.usRounds,
    kzDown, yield: inKz ? kzDown / inKz : null };
}
export function card(pack, runs, name, o) { const out = []; for (let s = 1; s <= runs; s++) out.push(runOne(pack, s * 31, name, o)); return out; }
export function summarize(out) {
  const n = out.length, m = (f) => out.reduce((a, r) => a + f(r), 0) / n;
  const y = out.filter((r) => r.yield !== null);
  return { runs: n, labelOk: out.filter((r) => r.why === r.truth || (r.why === 'ambushed' && r.truth === 'ambushed')).length, sprungByUs: out.filter((r) => r.why === 'ambushed').length,
    kzMen: +m((r) => r.inKz).toFixed(1), kills: +m((r) => r.casualties).toFixed(1), killsOfTotal: +m((r) => r.total ? r.casualties : 0).toFixed(1), escaped: +m((r) => r.escaped).toFixed(1), total: out[0] ? out[0].total : 0,
    yieldPct: y.length ? Math.round(100 * y.reduce((a, r) => a + r.yield, 0) / y.length) : null, usKIA: +m((r) => r.usKIA).toFixed(1), usDown: +m((r) => r.usDown).toFixed(1), usWounded: +m((r) => r.usWounded).toFixed(1),
    sprang: +m((r) => r.sprang || 0).toFixed(0), wpnRounds: +m((r) => r.rounds.wpn || 0).toFixed(0), rifleRounds: +m((r) => (r.rounds.sq1 || 0) + (r.rounds.sq2 || 0) + (r.rounds.sq3 || 0)).toFixed(0), ltDown: out.filter((r) => r.outcome === 'lt_down').length };
}
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/ambush_card.mjs')) {
  const a = process.argv.slice(2).filter((x) => !x.startsWith('--')), flags = process.argv.slice(2);
  const runs = Number(a[0] || 12), name = a[1] || 'good', pack = loadPack();
  const out = card(pack, runs, name);
  for (const r of out) console.log(`seed ${String(r.seed).padStart(4)} ${r.outcome.padEnd(9)} sprang +${r.sprang}s why=${r.why} truth=${r.truth} | kz ${r.inKz} -> ${r.kzDown} down/dead (all ${r.casualties}), esc ${r.escaped}/${r.total} | US kia ${r.usKIA} down ${r.usDown} wnd ${r.usWounded} | rounds wpn ${r.rounds.wpn} rifle ${(r.rounds.sq1 || 0) + (r.rounds.sq2 || 0) + (r.rounds.sq3 || 0)}`);
  const S = summarize(out); console.log('SUMMARY', name, JSON.stringify(S));
  const i = flags.indexOf('--save'); if (i >= 0) { fs.writeFileSync(flags[i + 1], JSON.stringify({ name, runs, summary: S, out }, null, 1)); console.log('saved', flags[i + 1]); }
  const j = flags.indexOf('--base'); if (j >= 0) { const B = JSON.parse(fs.readFileSync(flags[j + 1], 'utf8')).summary; for (const k of Object.keys(S)) console.log(k.padEnd(12), String(B[k]).padStart(8), '->', String(S[k]).padStart(8)); }
}
