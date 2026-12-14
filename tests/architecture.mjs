// Guards the shape of the code, so a fix deep inside one part cannot quietly depend on another.
// 1. core imports nothing but core. 2. sim imports only sim and core (never ui or render). 3. render never imports ui.
// 4. sim/core never touch the DOM. 5. a few leaf systems must stay leaves: they announce on the bus instead of calling each other.
import fs from 'node:fs'; import path from 'node:path';
const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'src');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const files = []; (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } })(root);
const rel = (p) => path.relative(root, p).replace(/\\/g, '/');
const imports = new Map(); for (const f of files) { const s = fs.readFileSync(f, 'utf8'); imports.set(rel(f), [...s.matchAll(/import\s*\{[\s\S]*?\}\s*from\s*'([^']+)'/g)].map((m) => rel(path.resolve(path.dirname(f), m[1])))); }
const top = (r) => r.split('/')[0];
const bad = (pred) => [...imports].flatMap(([f, l]) => l.filter((t) => pred(f, t)).map((t) => `${f} -> ${t}`));
let b = bad((f, t) => top(f) === 'core' && top(t) !== 'core'); ok(!b.length, 'core imports only core ' + b.join(', '));
b = bad((f, t) => top(f) === 'sim' && !['sim', 'core'].includes(top(t))); ok(!b.length, 'sim imports only sim and core ' + b.join(', '));
b = bad((f, t) => top(f) === 'render' && top(t) === 'ui'); ok(!b.length, 'render does not import ui ' + b.join(', '));
const dom = files.filter((f) => ['sim', 'core'].includes(top(rel(f))) && /(?<![.\w])(document|window|localStorage|requestAnimationFrame)\b/.test(fs.readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '').replace(/'[^'\n]*'|"[^"\n]*"|`[^`]*`/g, '')));
ok(!dom.length, 'sim and core never touch the DOM ' + dom.map(rel).join(', '));
// leaf systems: these must not reach into each other; they talk through w.bus (see sim/systems.js)
const LEAF = { 'sim/combat.js': ['sim/mind.js', 'sim/review.js', 'sim/sergeant.js'], 'sim/mind.js': ['sim/combat.js', 'sim/ai.js'] };
for (const [f, no] of Object.entries(LEAF)) { const l = imports.get(f.replace(/^\//, '')) || []; const hit = l.filter((t) => no.includes(t)); ok(!hit.length, `${f} does not import ${no.join(', ')} ${hit.join(', ')}`); }
// the bus itself
import { makeBus } from '../src/core/bus.js';
const bus = makeBus(), seen = []; bus.on('x', (p) => seen.push('a' + p)); bus.on('x', () => { throw new Error('boom'); }); bus.on('x', (p) => seen.push('b' + p));
bus.emit('x', 1); ok(seen.join() === 'a1,b1' && bus.errors.length === 1, 'a handler that throws does not stop the others');
const off = bus.on('y', () => seen.push('y')); off(); bus.emit('y'); ok(!seen.includes('y'), 'unsubscribe works');
console.log(fails ? `${fails} FAILED` : 'architecture ok'); process.exit(fails ? 1 : 0);
