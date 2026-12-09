// Audio across mission changes: the player must not treat a new mission's sound events as already played.
import { Sound } from '../src/ui/audio.js';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mk = () => { const s = new Sound(); s.ctx = { state: 'running', currentTime: 0 }; s.bedGain = { gain: { setTargetAtTime() {} } }; s.jetGain = s.bedGain; s.hits = 0; s.hit = () => { s.hits++; }; return s; };
const world = (n, t) => ({ time: t, sfx: Array.from({ length: n }, (_, i) => ({ id: i + 1, k: 'shot', w: 'm16', x: 0, y: 0, t })), support: null });
const cam = { x: 0, y: 0 };
const s = mk();
const a = world(40, 10); s.update(a, cam);
ok(s.hits > 0 && s.lastId === 40, 'mission 1 makes sound');
// mission 2: a brand new world whose ids start at 1 again
const b = world(5, 3); s.hits = 0; s.update(b, cam);
ok(s.hits === 5, `mission 2 is audible from its first shot (${s.hits} of 5 played)`);
const c = world(3, 2); s.hits = 0; s.update(c, cam);
ok(s.hits === 3, 'mission 3 too');
// same world, same events: not played twice
s.hits = 0; s.update(c, cam);
ok(s.hits === 0, 'events are not repeated within one mission');
// muted or suspended: events are skipped, not queued up to blast out later
const m = mk(); m.muted = true; const d = world(4, 1); m.update(d, cam); m.muted = false; m.hits = 0; m.update(d, cam);
ok(m.hits === 0, 'unmuting does not replay old events');
ok(/audio: running/.test(s.status()) && /played/.test(s.status()), 'status line reports the audio state');
console.log(fails ? `${fails} FAILED` : 'all audio tests passed'); process.exit(fails ? 1 : 0);
