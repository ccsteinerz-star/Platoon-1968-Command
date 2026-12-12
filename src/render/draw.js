// Canvas drawing. Reads world state, never changes it.
import { isActive } from '../sim/units.js';
import { visionRanges, RAYS } from '../sim/visibility.js';
import { contactMarks } from '../sim/marks.js';

export const EL_COLORS = { hq: '#f2efe0', sq1: '#e6b93f', sq2: '#6fb5e8', sq3: '#b58ae0', wpn: '#e98a3c' };
const PX_PER_M = 4;

export function prerenderMap(w) {
  const { grid, trees, terrainTypes, size } = w.map;
  const cv = document.createElement('canvas');
  cv.width = cv.height = Math.round(size * PX_PER_M);
  const g = cv.getContext('2d');
  const small = document.createElement('canvas');
  small.width = grid.w; small.height = grid.h;
  const sg = small.getContext('2d');
  const img = sg.createImageData(grid.w, grid.h);
  const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const cols = terrainTypes.map((t) => hex(t.color));
  for (let i = 0; i < grid.w * grid.h; i++) {
    const c = cols[grid.terrain[i]], k = 1 - Math.min(0.5, grid.density[i] * 3.2);
    img.data[i * 4] = c[0] * k; img.data[i * 4 + 1] = c[1] * k; img.data[i * 4 + 2] = c[2] * k; img.data[i * 4 + 3] = 255;
  }
  sg.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(small, 0, 0, cv.width, cv.height);
  const cs = grid.cell * PX_PER_M;
  // deterministic visual hash (never touches the sim rng)
  const h = (n) => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
  // soft canopy shade under trees
  g.globalAlpha = 0.14;
  for (const o of trees) {
    if (o.kind !== 'tree') continue;
    g.fillStyle = '#10270b'; g.beginPath(); g.arc(o.x * PX_PER_M, o.y * PX_PER_M, Math.max(2.4, o.r * 6) * PX_PER_M / 2.2, 0, 7); g.fill();
  }
  // foliage: lighter leafy blobs = concealment only
  const bush = { jungle_open: '#6fa046', forest_open: '#6a9a44', jungle_medium: '#5a8a3c', jungle_dense: '#528436', bamboo: '#b1c25a', elephant_grass: '#c8c76a' };
  for (let cy = 0; cy < grid.h; cy++) for (let cx = 0; cx < grid.w; cx++) {
    const i = grid.idx(cx, cy), d = grid.density[i];
    if (d < 0.03) continue;
    const col = bush[terrainTypes[grid.terrain[i]].id] || '#5f9440';
    const n = Math.min(5, Math.round(d * 38));
    g.fillStyle = col; g.globalAlpha = 0.2 + Math.min(0.14, d * 1.1);
    for (let k = 0; k < n; k++) {
      const hx = h(i * 7 + k * 13 + 1), hy = h(i * 11 + k * 17 + 5), hr = h(i * 3 + k * 19 + 9);
      g.beginPath(); g.arc((cx + hx) * cs, (cy + hy) * cs, (0.9 + hr * 1.3) * PX_PER_M, 0, 7); g.fill();
    }
  }
  g.globalAlpha = 1;
  // hard cover: trunks, rocks, logs. Drawn larger than life so they can be seen.
  for (const o of trees) {
    const rad = Math.max(o.r, o.kind === 'rock' ? 0.7 : 0.5) * PX_PER_M;
    g.fillStyle = o.kind === 'tree' ? '#6b4a28' : o.kind === 'rock' ? '#b9bbb2' : '#8a6a3f';
    g.strokeStyle = o.kind === 'rock' ? '#4a4c46' : '#1b1008'; g.lineWidth = 1;
    g.beginPath(); g.arc(o.x * PX_PER_M, o.y * PX_PER_M, rad, 0, 7); g.fill(); g.stroke();
    if (o.kind === 'tree') { g.fillStyle = 'rgba(230,190,130,.55)'; g.beginPath(); g.arc(o.x * PX_PER_M - rad * 0.3, o.y * PX_PER_M - rad * 0.3, rad * 0.35, 0, 7); g.fill(); }
  }
  return cv;
}

export function drawWorld(ctx, cam, w, ui, mapCv) {
  const { zoom } = cam;
  ctx.fillStyle = '#0d110b'; ctx.fillRect(0, 0, cam.w, cam.h);
  const s = zoom / PX_PER_M;
  ctx.imageSmoothingEnabled = zoom < 6;
  ctx.drawImage(mapCv, cam.sx(0), cam.sy(0), mapCv.width * s, mapCv.height * s);
  if (w.night) drawNight(ctx, cam, w);
  { // the edge of the playable area: a pale line and a label, so the dark strip outside the map does not look like a drawing fault
    const x0 = cam.sx(0), y0 = cam.sy(0), x1 = x0 + mapCv.width * s, y1 = y0 + mapCv.height * s;
    ctx.strokeStyle = 'rgba(230,185,63,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([10, 6]); ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(230,185,63,0.75)'; ctx.font = '600 11px ui-monospace,monospace'; ctx.textAlign = 'left';
    if (x0 > 4 && x0 < cam.w - 150) ctx.fillText('EDGE OF THE AREA', x0 + 6, Math.min(Math.max(y0 + 16, 70), cam.h - 160));
  }
  if (ui.fog) drawFog(ctx, cam, w);

  // ordered destinations
  ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]);
  for (const el of w.elements) {
    const o = el.order; if (!o || !('x' in o) || !el.act) continue;
    const L = el.units.find(isActive); if (!L) continue;
    ctx.strokeStyle = EL_COLORS[el.id]; ctx.globalAlpha = ui.isSel(el) ? 0.95 : 0.45;
    ctx.beginPath(); ctx.moveTo(cam.sx(L.x), cam.sy(L.y)); ctx.lineTo(cam.sx(o.x), cam.sy(o.y)); ctx.stroke();
    ctx.setLineDash([]); ctx.beginPath(); ctx.arc(cam.sx(o.x), cam.sy(o.y), 5, 0, 7); ctx.stroke();
    if (o.type === 'suppress' || o.type === 'assault') { ctx.beginPath(); ctx.moveTo(cam.sx(o.x) - 8, cam.sy(o.y)); ctx.lineTo(cam.sx(o.x) + 8, cam.sy(o.y)); ctx.moveTo(cam.sx(o.x), cam.sy(o.y) - 8); ctx.lineTo(cam.sx(o.x), cam.sy(o.y) + 8); ctx.stroke(); }
    if (o.type === 'overwatch') { // field of fire wedge
      const a0 = Math.atan2(o.y - L.y, o.x - L.x), R = Math.min(90, Math.hypot(o.x - L.x, o.y - L.y) + 25) * zoom;
      ctx.fillStyle = EL_COLORS[el.id]; ctx.globalAlpha = 0.12; ctx.beginPath(); ctx.moveTo(cam.sx(L.x), cam.sy(L.y)); ctx.arc(cam.sx(L.x), cam.sy(L.y), R, a0 - 0.6, a0 + 0.6); ctx.closePath(); ctx.fill(); ctx.globalAlpha = ui.isSel(el) ? 0.95 : 0.45;
    }
    ctx.setLineDash([6, 5]);
  }
  ctx.setLineDash([]); ctx.globalAlpha = 1;
  // where the platoon thinks the enemy is: a ring for an estimate (its size is the error), a diamond where a man was actually seen
  for (const c of contactMarks(w)) {
    const pulse = 0.5 + 0.5 * Math.sin(w.time * 5), fade = Math.max(0.3, 1 - c.age / 22), x = cam.sx(c.x), y = cam.sy(c.y), r = c.r * zoom;
    ctx.strokeStyle = `rgba(255,110,80,${fade * (0.55 + 0.4 * pulse)})`; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    if (c.vis) { ctx.fillStyle = `rgba(255,90,70,${fade})`; ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 6); ctx.lineTo(x - 5, y); ctx.closePath(); ctx.fill(); }
    else { ctx.fillStyle = `rgba(255,140,100,${fade})`; ctx.font = '700 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('?', x, y + 4); }
  }
  // a mark from the S-2 or S-3: a guess at where the enemy is, gone once the platoon has made contact
  if (w.intelMarks && w.platContactT < 0) for (const m of w.intelMarks) {
    const x = cam.sx(m.x), y = cam.sy(m.y), r = m.r * zoom;
    ctx.strokeStyle = 'rgba(240,200,80,0.8)'; ctx.lineWidth = 2; ctx.setLineDash([8, 5]); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(240,200,80,0.95)'; ctx.font = '700 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(m.label, x, y + 4);
  }
  // orders still on their way: a ghost marker with the seconds left, so the player sees at once that the order was taken
  for (const po of w.pendingOrders) {
    const sp = po.spec; if (!sp || !('x' in sp) || !po.el.act) continue;
    const col = EL_COLORS[po.el.id], secs = Math.max(0, po.t - w.time);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.globalAlpha = 0.8; ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.arc(cam.sx(sp.x), cam.sy(sp.y), 7, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    ctx.font = '700 10px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.fillText(secs.toFixed(0) + 's', cam.sx(sp.x), cam.sy(sp.y) - 11);
    ctx.globalAlpha = 1;
  }
  // queued waypoints: numbered chain after the current order
  for (const el of w.elements) {
    if (!el.queue || !el.queue.length || !el.act) continue;
    let px = el.order && 'x' in el.order ? el.order.x : null, py = el.order && 'x' in el.order ? el.order.y : null;
    ctx.strokeStyle = EL_COLORS[el.id]; ctx.fillStyle = EL_COLORS[el.id]; ctx.lineWidth = 1.5; ctx.globalAlpha = ui.isSel(el) ? 0.95 : 0.5;
    el.queue.forEach((q, i) => {
      if (!('x' in q)) return;
      if (px != null) { ctx.setLineDash([2, 5]); ctx.beginPath(); ctx.moveTo(cam.sx(px), cam.sy(py)); ctx.lineTo(cam.sx(q.x), cam.sy(q.y)); ctx.stroke(); ctx.setLineDash([]); }
      ctx.beginPath(); ctx.arc(cam.sx(q.x), cam.sy(q.y), 8, 0, 7); ctx.stroke();
      ctx.font = '700 11px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), cam.sx(q.x), cam.sy(q.y) + 4);
      px = q.x; py = q.y;
    });
    ctx.globalAlpha = 1;
  }
  if (ui.targeting && ui.hover && ui.sel) {
    const L = ui.sel.units.find(isActive);
    if (L) { ctx.strokeStyle = '#fff'; ctx.globalAlpha = 0.6; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(cam.sx(L.x), cam.sy(L.y)); ctx.lineTo(ui.hover.x, ui.hover.y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
  }

  // tracers
  for (const t of w.tracers) {
    const age = w.time - t.t; if (age > 0.3) continue;
    if (t.side === 'enemy' && !tracerVisible(w, t)) continue;
    const len = Math.hypot(t.x1 - t.x0, t.y1 - t.y0) || 1, ux = (t.x1 - t.x0) / len, uy = (t.y1 - t.y0) / len;
    const head = Math.min(len, age * 700), tail = Math.max(0, head - 22);
    if (head <= 0) continue;
    ctx.strokeStyle = t.side === 'us' ? `rgba(255,232,150,${0.95 - age * 2.5})` : `rgba(255,120,80,${0.9 - age * 2.5})`;
    ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cam.sx(t.x0 + ux * tail), cam.sy(t.y0 + uy * tail)); ctx.lineTo(cam.sx(t.x0 + ux * head), cam.sy(t.y0 + uy * head)); ctx.stroke();
  }
  for (const b of w.booms) {
    const age = w.time - b.t; if (age > 1) continue;
    ctx.fillStyle = `rgba(255,200,90,${0.6 - age * 0.6})`; ctx.beginPath(); ctx.arc(cam.sx(b.x), cam.sy(b.y), b.r * zoom * (0.4 + age * 0.6), 0, 7); ctx.fill();
  }

  // dug-in positions (shown once the fight starts) and marked mines
  if (w.bunkers && w.bunkers.length && w.ambush.mode !== 'hidden') for (const b of w.bunkers) {
    const x = cam.sx(b.x), y = cam.sy(b.y), r = Math.max(5, 2.2 * zoom);
    ctx.fillStyle = '#4a3a24'; ctx.strokeStyle = '#1e170d'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.75, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#120d06'; ctx.fillRect(x - r * 0.55, y - r * 0.12, r * 1.1, r * 0.24);
  }
  if (w.oldWorks && w.oldFound) for (const b of w.oldWorks) {
    const x = cam.sx(b.x), y = cam.sy(b.y), r = Math.max(4, (b.kind === 'bunker' ? 2.6 : 1.8) * zoom);
    ctx.fillStyle = '#4a4636'; ctx.strokeStyle = '#1e170d'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.7, 0, 0, 7); ctx.fill(); ctx.stroke();
  }
  if (w.fbWorks) for (const b of w.fbWorks) {
    if (b.old && !w.usUnits.some((u) => u.status !== 'dead' && Math.hypot(u.x - b.x, u.y - b.y) < 55)) continue; // old positions only show once the men are close enough to see them
    const x = cam.sx(b.x), y = cam.sy(b.y), r = Math.max(4, (b.kind === 'bunker' ? 2.6 : 1.8) * zoom);
    ctx.fillStyle = b.kind === 'bunker' ? '#5a4a30' : '#3b2c18'; ctx.strokeStyle = '#1e170d'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.7, 0, 0, 7); ctx.fill(); ctx.stroke();
  }
  if (w.mines) for (const m of w.mines) if (m.state === 'marked') {
    const x = cam.sx(m.x), y = cam.sy(m.y);
    ctx.fillStyle = '#ffd23a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 7, y + 5); ctx.lineTo(x - 7, y + 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#000'; ctx.font = '700 9px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.fillText('!', x, y + 4);
  }
  // suggested kill zone (the player's own ambush)
  if (w.kzMark) {
    ctx.strokeStyle = 'rgba(255,120,60,.55)'; ctx.lineWidth = Math.max(8, 14 * zoom); ctx.lineCap = 'round'; ctx.beginPath();
    w.kzMark.forEach((p, i) => (i ? ctx.lineTo(cam.sx(p.x), cam.sy(p.y)) : ctx.moveTo(cam.sx(p.x), cam.sy(p.y)))); ctx.stroke(); ctx.lineCap = 'butt';
    const m = w.kzMark[Math.floor(w.kzMark.length / 2)];
    ctx.fillStyle = '#ff9a60'; ctx.font = '700 11px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.fillText('KILL ZONE', cam.sx(m.x), cam.sy(m.y) - Math.max(10, 9 * zoom));
  }
  // patrol checkpoint
  if (w.checkpoint) {
    const c = w.checkpoint, x = cam.sx(c.x), y = cam.sy(c.y), r = c.r * zoom;
    ctx.strokeStyle = '#f0d36a'; ctx.lineWidth = 2; ctx.setLineDash([8, 5]); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#f0d36a'; ctx.font = '700 11px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.fillText((w.mission.checkpointLabel || 'CHECKPOINT') + (c.approx ? ' (search area)' : ''), x, y - r - 5);
    if (!c.approx) { ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 7, y + 6); ctx.lineTo(x - 7, y + 6); ctx.closePath(); ctx.fill(); }
  }
  // craters
  ctx.fillStyle = 'rgba(20,12,6,.55)';
  for (const c of w.craters) { const x = cam.sx(c.x); if (x < -20 || x > cam.w + 20) continue; ctx.beginPath(); ctx.arc(x, cam.sy(c.y), Math.max(2, c.r * zoom), 0, 7); ctx.fill(); }
  // fires
  for (const f of w.fires) { const k = 0.6 + 0.4 * Math.sin(performance.now() / 120); const g = ctx.createRadialGradient(cam.sx(f.x), cam.sy(f.y), 2, cam.sx(f.x), cam.sy(f.y), f.r * zoom); g.addColorStop(0, `rgba(255,170,40,${0.75 * k})`); g.addColorStop(1, 'rgba(200,40,10,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cam.sx(f.x), cam.sy(f.y), f.r * zoom, 0, 7); ctx.fill(); }

  // bodies first, then living
  const r = Math.max(3.2, 0.85 * zoom);
  for (const u of w.usUnits) if (!isActive(u) && u.status !== 'gone') drawCasualty(ctx, cam, u, r);
  for (const el of w.elements) {
    const col = EL_COLORS[el.id], selected = ui.isSel(el);
    for (const u of el.units) {
      if (!isActive(u)) continue;
      const x = cam.sx(u.x), y = cam.sy(u.y);
      if (x < -20 || y < -20 || x > cam.w + 20 || y > cam.h + 20) continue;
      const rr = u.isLt ? r * 1.35 : r;
      ctx.fillStyle = '#313b25'; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = selected ? 2.6 : 1.5; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.stroke();
      if (u.posture === 'prone') { ctx.fillStyle = col; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(x, y, rr * 0.55, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      ctx.strokeStyle = '#e8e2c8'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(u.heading) * rr * 1.8, y + Math.sin(u.heading) * rr * 1.8); ctx.stroke();
      if (u.status === 'wounded') { ctx.fillStyle = '#d9473a'; ctx.beginPath(); ctx.arc(x + rr * 0.8, y - rr * 0.8, rr * 0.4, 0, 7); ctx.fill(); }
      if (u.side === 'us' && u.freezeT > 0) { ctx.strokeStyle = '#c9a0ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, rr + 5, 0, 7); ctx.stroke(); }
      else if (u.side === 'us' && u.brokenT > 0) { ctx.strokeStyle = '#ff6a5a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, rr + 5, 0, 7); ctx.stroke(); }
      if (u.supp > w.pinOf(u)) { ctx.strokeStyle = '#ff9a3c'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, rr + 3, 0, 7); ctx.stroke(); }
      if (u.isLt) { ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.max(9, rr)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('LT', x, y + rr * 0.35); }
      else if (u.medic) {
        const m = Math.max(rr * 1.15, 6);
        ctx.fillStyle = '#f4f1e6'; ctx.fillRect(x - m, y - m, m * 2, m * 2);
        ctx.fillStyle = '#d82f24'; ctx.fillRect(x - m * 0.2, y - m * 0.75, m * 0.4, m * 1.5); ctx.fillRect(x - m * 0.75, y - m * 0.2, m * 1.5, m * 0.4);
        if (zoom > 2.2) { ctx.fillStyle = '#7be0a0'; ctx.font = '700 10px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.fillText('DOC', x, y - m - 4); }
      }
      {
        const c = u.treating || (u.aidTarget != null && u.intent && u.intent.noFire ? w.units[u.aidTarget] : null);
        if (c && c.status === 'down') {
          ctx.strokeStyle = '#7be0a0'; ctx.lineWidth = 2; ctx.setLineDash(u.treating ? [] : [5, 4]);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(cam.sx(c.x), cam.sy(c.y)); ctx.stroke(); ctx.setLineDash([]);
          if (u.treating) {
            const prog = 1 - Math.max(0, u.treatT) / (w.pack.doctrine.wounds.treatTime * (u.medic ? 1 : 2));
            ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cam.sx(c.x), cam.sy(c.y), rr * 2.2, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); ctx.stroke();
          }
        }
      }
    }
    if (el.fmtShown && zoom > 1.2) { // the formation, drawn: links between neighbours, and each man's sector of fire
      const act = el.units.filter(isActive);
      ctx.strokeStyle = col; ctx.globalAlpha = selected ? 0.5 : 0.22; ctx.lineWidth = 1; ctx.beginPath();
      if (el.fmtShown === 'file' || el.fmtShown === 'stagger') act.forEach((u, i) => { const p = act[Math.max(0, i - 1)]; ctx.moveTo(cam.sx(p.x), cam.sy(p.y)); ctx.lineTo(cam.sx(u.x), cam.sy(u.y)); }); ctx.stroke();
      if (selected || zoom > 4) for (const u of act) {
        if (!u.sector) continue; const R = (u.sector.kind === 'overwatch' ? 16 : 8) * zoom, x = cam.sx(u.x), y = cam.sy(u.y);
        ctx.fillStyle = col; ctx.globalAlpha = selected ? 0.16 : 0.08; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, R, u.sector.dir - 0.45, u.sector.dir + 0.45); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (zoom > 2.2) {
      const L = el.units.find(isActive);
      if (L) { ctx.fillStyle = col; ctx.font = '600 11px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.fillText(el.name.replace(' Squad', '').replace('Platoon ', '') + (el.fmtShown && w.pack.doctrine.formations ? ' · ' + w.pack.doctrine.formations.types[el.fmtShown].name.toLowerCase() : ''), cam.sx(L.x), cam.sy(L.y) - r - 6); }
    }
  }

  // smoke
  for (const s of w.smokes) {
    const life = w.time < s.t1 ? Math.min(1, (w.time - s.t0) / 5) : Math.max(0, 1 - (w.time - s.t1) / 8);
    const col = s.color === 'yellow' ? '240,215,70' : '235,235,235', gr = ctx.createRadialGradient(cam.sx(s.x), cam.sy(s.y), 1, cam.sx(s.x), cam.sy(s.y), s.r * zoom);
    gr.addColorStop(0, `rgba(${col},${0.7 * life})`); gr.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cam.sx(s.x), cam.sy(s.y), s.r * zoom, 0, 7); ctx.fill();
  }
  // support targets and aircraft
  if (w.support) {
    for (const t of w.support.targets()) {
      const x = cam.sx(t.x), y = cam.sy(t.y);
      ctx.strokeStyle = t.lz ? '#7be0a0' : '#8fd3f0'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.arc(x, y, Math.max(8, t.r * zoom), 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.moveTo(x, y - 7); ctx.lineTo(x, y + 7); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle; ctx.font = '700 10px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.fillText(t.label, x, y - Math.max(10, t.r * zoom) - 4);
    }
    for (const a of w.support.aircraft()) {
      const x = cam.sx(a.x), y = cam.sy(a.y), t = performance.now() / 60;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a.head);
      ctx.fillStyle = a.kind === 'jet' ? '#cfd6dc' : '#394536'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1;
      if (a.kind === 'jet') { ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-10, -9); ctx.lineTo(-6, 0); ctx.lineTo(-10, 9); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      else { ctx.beginPath(); ctx.ellipse(0, 0, 11, 4.5, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillRect(-18, -1, 9, 2); if (a.kind === 'resupply') { ctx.fillStyle = '#9a7b3c'; ctx.fillRect(-4, -3, 8, 6); ctx.strokeStyle = '#2a1f0c'; ctx.strokeRect(-4, -3, 8, 6); } if (a.kind === 'medevac') { ctx.fillStyle = '#fff'; ctx.fillRect(-3, -3, 6, 6); ctx.fillStyle = '#d82f24'; ctx.fillRect(-0.8, -2.5, 1.6, 5); ctx.fillRect(-2.5, -0.8, 5, 1.6); } ctx.rotate(t); ctx.strokeStyle = 'rgba(230,230,230,.8)'; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.moveTo(0, -14); ctx.lineTo(0, 14); ctx.stroke(); }
      ctx.restore();
    }
    // landing zone preview while choosing one
    const sc = ui.supportCmd;
    if (ui.targeting === 'support' && sc && sc.cmd.target === 'lz' && ui.hover) {
      const wx = cam.wx(ui.hover.x), wy = cam.wy(ui.hover.y), a = w.support.get(sc.assetId), lz = ui.lzCheck(wx, wy, a.def.lzRadius);
      ctx.strokeStyle = lz.ok ? '#7be0a0' : '#ff6a5a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ui.hover.x, ui.hover.y, a.def.lzRadius * zoom, 0, 7); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle; ctx.font = '700 11px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.fillText(lz.ok ? 'LZ OK' : 'no LZ', ui.hover.x, ui.hover.y - a.def.lzRadius * zoom - 5);
    }
  }
  if (ui.inspect && ui.inspect.status !== 'gone') {
    const u = ui.inspect, x = cam.sx(u.x), y = cam.sy(u.y);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(x, y, r * 2.1 + Math.sin(performance.now() / 250) * 1.5, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
  // reported enemy contacts
  for (const c of w.contacts.values()) {
    const age = w.time - c.t; if (age > 20) continue;
    const x = cam.sx(c.x), y = cam.sy(c.y), a = Math.max(0.25, 1 - age / 20);
    if (c.vis && age < 4) {
      ctx.fillStyle = `rgba(226,70,50,${a})`; ctx.beginPath(); ctx.moveTo(x, y - r * 1.3); ctx.lineTo(x + r * 1.15, y + r); ctx.lineTo(x - r * 1.15, y + r); ctx.closePath(); ctx.fill();
    } else {
      ctx.strokeStyle = `rgba(226,70,50,${a * 0.7})`; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(x, y, Math.max(r * 1.6, (c.unc || 6) * zoom * 0.5), 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = `rgba(240,110,90,${a})`; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('?', x, y + 4);
    }
  }
  // scale bar
  const bar = 50 * zoom;
  ctx.strokeStyle = '#d8d3b8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(14, cam.h - 14); ctx.lineTo(14 + bar, cam.h - 14); ctx.moveTo(14, cam.h - 18); ctx.lineTo(14, cam.h - 10); ctx.moveTo(14 + bar, cam.h - 18); ctx.lineTo(14 + bar, cam.h - 10); ctx.stroke();
  ctx.fillStyle = '#d8d3b8'; ctx.font = '11px ui-monospace,monospace'; ctx.textAlign = 'left'; ctx.fillText('50 m', 18, cam.h - 20);
  // compass
  ctx.fillStyle = '#d8d3b8'; ctx.font = 'bold 12px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.fillText('N', cam.w - 22, 100); ctx.beginPath(); ctx.moveTo(cam.w - 22, 104); ctx.lineTo(cam.w - 22, 120); ctx.strokeStyle = '#d8d3b8'; ctx.lineWidth = 1.5; ctx.stroke();
}

function tracerVisible(w, t) {
  for (const u of w.usUnits) if (isActive(u) && (Math.hypot(u.x - t.x1, u.y - t.y1) < 22 || Math.hypot(u.x - t.x0, u.y - t.y0) < 30)) return true;
  return false;
}

function drawCasualty(ctx, cam, u, r) {
  const x = cam.sx(u.x), y = cam.sy(u.y);
  if (x < -20 || y < -20 || x > cam.w + 20 || y > cam.h + 20) return;
  const dead = u.status === 'dead';
  ctx.strokeStyle = dead ? '#777' : u.stabilized ? '#e9e4d0' : (Math.floor(performance.now() / 350) % 2 ? '#ff5a4a' : '#a02a20');
  ctx.lineWidth = 2; const k = r * 0.85;
  if (!dead && !u.stabilized) { const pr = (performance.now() % 1200) / 1200; ctx.save(); ctx.globalAlpha = 1 - pr; ctx.beginPath(); ctx.arc(x, y, k * (1.2 + pr * 1.6), 0, 7); ctx.stroke(); ctx.restore(); }
  if (!dead && u.stabilized) { ctx.fillStyle = '#7be0a0'; ctx.beginPath(); ctx.arc(x + k, y - k, k * 0.45, 0, 7); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); ctx.stroke();
}

// Night: the map is dark except where a flare burns (and a little around each man). Half resolution, offscreen.
let nightCv = null;
function drawNight(ctx, cam, w) {
  const fw = Math.max(2, Math.ceil(cam.w / 2)), fh = Math.max(2, Math.ceil(cam.h / 2));
  if (!nightCv || nightCv.width !== fw || nightCv.height !== fh) { nightCv = document.createElement('canvas'); nightCv.width = fw; nightCv.height = fh; }
  const f = nightCv.getContext('2d');
  f.globalCompositeOperation = 'source-over'; f.clearRect(0, 0, fw, fh); f.fillStyle = 'rgba(3,6,26,0.72)'; f.fillRect(0, 0, fw, fh);
  f.globalCompositeOperation = 'destination-out';
  const glow = (x, y, R, a) => { const g = f.createRadialGradient(x, y, R * 0.2, x, y, R); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); f.fillStyle = g; f.beginPath(); f.arc(x, y, R, 0, 7); f.fill(); };
  for (const u of w.usUnits) if (u.status !== 'dead' && u.status !== 'gone') glow(cam.sx(u.x) / 2, cam.sy(u.y) / 2, 9 * cam.zoom / 2, 0.55);
  for (const fl of w.flares) if (w.time < fl.t1) { const k = Math.min(1, (w.time - fl.t0) / 1.5, (fl.t1 - w.time) / 6); glow(cam.sx(fl.x) / 2, cam.sy(fl.y) / 2, fl.r * cam.zoom / 2, 0.95 * Math.max(0, k)); }
  ctx.drawImage(nightCv, 0, 0, cam.w, cam.h);
}

// Fog of war: the ground your men cannot see right now is dimmed. It follows what they can really see (trunks and rocks stop a
// line, foliage and smoke thin it: src/sim/visibility.js). What you actually know about the enemy still comes from reports and contacts. Rendered at half resolution into an offscreen mask.
let fogCv = null;
function drawFog(ctx, cam, w) {
  const fw = Math.max(2, Math.ceil(cam.w / 2)), fh = Math.max(2, Math.ceil(cam.h / 2));
  if (!fogCv || fogCv.width !== fw || fogCv.height !== fh) { fogCv = document.createElement('canvas'); fogCv.width = fw; fogCv.height = fh; }
  const f = fogCv.getContext('2d');
  f.globalCompositeOperation = 'source-over'; f.clearRect(0, 0, fw, fh);
  f.fillStyle = 'rgba(6,10,6,0.5)'; f.fillRect(0, 0, fw, fh);
  f.globalCompositeOperation = 'destination-out';
  f.fillStyle = '#000'; f.filter = 'blur(2px)';
  for (const u of w.usUnits) {
    if (u.status === 'dead' || u.status === 'gone') continue;
    const x = cam.sx(u.x) / 2, y = cam.sy(u.y) / 2, rs = visionRanges(w, u), z = cam.zoom / 2;
    if (x < -150 * z || y < -150 * z || x > fw + 150 * z || y > fh + 150 * z) continue;
    f.beginPath();
    for (let k = 0; k <= RAYS; k++) { const a = (k % RAYS) / RAYS * Math.PI * 2, r = rs[k % RAYS] * z, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (k === 0) f.moveTo(px, py); else f.lineTo(px, py); }
    f.closePath(); f.fill();
  }
  f.filter = 'none';
  ctx.drawImage(fogCv, 0, 0, cam.w, cam.h);
}
