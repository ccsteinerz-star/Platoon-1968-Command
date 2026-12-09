// Synthesized battlefield sound (Web Audio, no asset files). Reads w.sfx events, positions them
// relative to the camera, and keeps a helicopter/jet bed going while aircraft are on the map.
export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.lastId = 0; this.world = null; this.bed = null; this.played = 0; this.skipped = 0; }
  // A new mission is a new World whose sound ids start again at 1. Without this reset every event of the new mission looked
  // 'already played' until its ids passed the old mission's highest one (silence for the first missions of a campaign).
  watch(w) { if (w !== this.world) { this.world = w; this.lastId = 0; } }
  // one line for the debug info and the Sound button's tooltip
  status() { return `audio: ${this.ctx ? this.ctx.state : 'not started (needs a click or key press)'}${this.muted ? ', muted' : ''}, played ${this.played}, last id ${this.lastId}`; }
  resume() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      this.ctx = new A();
      const c = this.ctx, len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
      this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.5; this.master.connect(c.destination);
      // rotor bed: noise chopped at blade-pass rate through a low band
      this.rotor = c.createBufferSource(); this.rotor.buffer = b; this.rotor.loop = true;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220;
      this.chop = c.createGain(); this.chop.gain.value = 0.5;
      const lfo = c.createOscillator(); lfo.frequency.value = 11; const lg = c.createGain(); lg.gain.value = 0.5; lfo.connect(lg); lg.connect(this.chop.gain);
      this.bedGain = c.createGain(); this.bedGain.gain.value = 0;
      this.rotor.connect(lp); lp.connect(this.chop); this.chop.connect(this.bedGain); this.bedGain.connect(this.master);
      this.rotor.start(); lfo.start();
      this.jet = c.createBufferSource(); this.jet.buffer = b; this.jet.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
      this.jetGain = c.createGain(); this.jetGain.gain.value = 0; this.jet.connect(bp); bp.connect(this.jetGain); this.jetGain.connect(this.master); this.jet.start();
    } catch { this.ctx = null; }
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.5; }
  // one-shot: filtered noise burst and/or a falling tone
  hit(vol, pan, { dur = 0.08, freq = 2500, q = 0.7, type = 'bandpass', tone = 0, toneDrop = 0, tail = 0 }) {
    const c = this.ctx, t = c.currentTime, g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur + tail);
    const src = c.createBufferSource(); src.buffer = this.noise; src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq * (0.9 + Math.random() * 0.2); f.Q.value = q;
    src.connect(f); f.connect(g);
    if (tone) { const o = c.createOscillator(), og = c.createGain(); o.frequency.setValueAtTime(tone, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, tone * toneDrop), t + dur + tail); og.gain.value = vol * 1.4; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + tail + 0.05); }
    if (p) { p.pan.value = pan; g.connect(p); p.connect(this.master); } else g.connect(this.master);
    src.start(t, Math.random()); src.stop(t + dur + tail + 0.05);
  }
  update(w, cam) {
    this.watch(w);
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) { if (w.sfx.length) this.lastId = w.sfx[w.sfx.length - 1].id; return; }
    let played = 0;
    for (const e of w.sfx) {
      if (e.id <= this.lastId) continue;
      this.lastId = e.id;
      if (w.time - e.t > 1.5) { this.skipped++; continue; }
      const dx = e.x - cam.x, dy = e.y - cam.y, d = Math.hypot(dx, dy);
      const reach = e.k === 'boom' ? 600 : e.k === 'shot' ? 380 : 200;
      if (d > reach) continue;
      this.played++;
      const near = 1 - d / reach, pan = Math.max(-1, Math.min(1, dx / 160));
      if (e.k === 'shot') {
        if (played++ > 14) continue;
        const k = e.w;
        if (k === 'm60') this.hit(0.55 * near * near, pan, { dur: 0.1, freq: 900, q: 0.5, tone: 130, toneDrop: 0.5, tail: 0.1 });
        else if (k === 'rpd') this.hit(0.45 * near * near, pan, { dur: 0.09, freq: 1100, q: 0.5, tone: 150, toneDrop: 0.5, tail: 0.08 });
        else if (k === 'm79') this.hit(0.6 * near, pan, { dur: 0.16, freq: 300, type: 'lowpass', tone: 170, toneDrop: 0.3, tail: 0.1 });
        else if (k === 'mosin') this.hit(0.7 * near, pan, { dur: 0.1, freq: 2600, q: 0.6, tail: 0.5 });
        else if (k === 'ak47') this.hit(0.4 * near * near, pan, { dur: 0.07, freq: 1300, q: 0.5, tone: 220, toneDrop: 0.4, tail: 0.04 });
        else this.hit(0.35 * near * near, pan, { dur: 0.05, freq: 3400, q: 0.8, tail: 0.03 }); // M16: sharp crack
      } else if (e.k === 'boom') {
        this.hit(Math.min(1, (e.big ? 1.1 : 0.8) * near), pan, { dur: e.big ? 0.9 : 0.5, freq: e.big ? 260 : 380, type: 'lowpass', tone: 70, toneDrop: 0.4, tail: e.big ? 0.8 : 0.4 });
      } else if (e.k === 'pop') this.hit(0.4 * near, pan, { dur: 0.06, freq: 900, type: 'lowpass', tone: 200, toneDrop: 0.5 });
    }
    // aircraft bed: loudest aircraft sets the level
    let heli = 0, jet = 0;
    if (w.support) for (const a of w.support.aircraft()) { const d = Math.hypot(a.x - cam.x, a.y - cam.y), v = Math.max(0, 1 - d / 320); if (a.kind === 'jet') jet = Math.max(jet, v); else heli = Math.max(heli, v); }
    const t = this.ctx.currentTime;
    this.bedGain.gain.setTargetAtTime(heli * 0.9, t, 0.3); this.jetGain.gain.setTargetAtTime(jet * 0.5, t, 0.2);
  }
}
