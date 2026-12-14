// Who listens to what. The world announces events on `w.bus`; the systems that react are wired here, in one place,
// so a fix inside one system cannot quietly depend on another calling it. To add a reaction, subscribe here.
//
// Events (payload):
//   casualty {u, from}   a man is down (wounds enough to need evacuation)
//   killed   {u, from}   a man died outright
//   died     {u, from}   a down man died of his wounds
//   wounded  {u, from}   a man is hit but still fighting
//   start {}   the patrol moves out;  contact {}  first shots of the mission;  end {outcome}  the mission is over
//   behavior {kind, u, other}  a man hung back / went first (kind hang, bold) or was steadied / rallied by `other` (steady, rally)
import { manDown } from './mind.js';
import { barkLine } from './voice.js';
import { installInner } from './inner.js';
import { installMemory } from './memory.js';

export function installSystems(w) {
  const bus = w.bus;
  // the log lines ("Man down in 1st Squad: ...")
  for (const kind of ['casualty', 'wounded', 'killed', 'died']) bus.on(kind, ({ u, from }) => w.event(kind, u, from));
  // how the men around react: shouts, shaken nerves, a man who freezes
  bus.on('casualty', ({ u }) => manDown(w, u));
  bus.on('killed', ({ u }) => manDown(w, u));
  // what a man does when it gets bad (courage.js): hangs back, goes first, is steadied or rallied by his leader
  installInner(w);
  installMemory(w);
  bus.on('behavior', ({ kind, u, other }) => w.say(barkLine(w, kind, u, other), 'info'));
}
