import { assemblePack } from './core/pack.js';
import { World, DT } from './sim/world.js';
import { Camera } from './render/camera.js';
import { prerenderMap, drawWorld } from './render/draw.js';
import { UI } from './ui/ui.js';
import { Campaign } from './sim/campaign.js';
import { Sound } from './ui/audio.js';
import { installDev } from './ui/dev.js';
import { Career } from './sim/career/career.js';
import { mountCareer } from './ui/career/app.js';
import { showCreation } from './ui/career/creation.js';

const PACK_ID = 'vietnam-1968';
const pack = assemblePack(globalThis.__PACKS__[PACK_ID]);
const root = document.getElementById('app');
const cam = new Camera();
let world, mapCv, seed = (Math.random() * 1e9) | 0;
const KEY = 'platoon-command-campaign-' + PACK_ID;
let mode = 'single', missionId = 'patrol_contact', campaign = null, career = null, curOffer = null;
const CKEY = 'platoon-command-career-' + PACK_ID;
const cstore = {
  load() { try { const j = localStorage.getItem(CKEY); return j ? Career.from(pack, j) : null; } catch { return null; } },
  save() { try { if (career && !career.d.over) localStorage.setItem(CKEY, career.toJSON()); } catch { /* storage can be unavailable */ } },
  clear() { try { localStorage.removeItem(CKEY); } catch { /* ignore */ } },
};
const store = {
  load() { try { return Campaign.from(localStorage.getItem(KEY)); } catch { return null; } },
  save() { try { if (campaign) localStorage.setItem(KEY, campaign.toJSON()); } catch { /* storage can be unavailable */ } },
  clear() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } },
};

function newWorld(sameSeed) {
  if (!sameSeed) seed = (Math.random() * 1e9) | 0;
  world = new World({ pack, seed, missionId, roster: mode === 'campaign' ? campaign.rosterView() : null, task: mode === 'campaign' ? campaign.task(pack) : null, issue: mode === 'campaign' ? campaign.issue(pack) : null, returnLeg: mode === 'campaign', squads: mode === 'campaign' ? campaign.squadsOut(pack) : null });
  world.autoMine = false; // the player decides what to do about a spotted mine
  mapCv = prerenderMap(world);
  const lt = world.lt; cam.x = lt.x; cam.y = lt.y; cam.zoom = 4;
  ui.shown = 0; ui.log.innerHTML = ''; ui.shownResult = false; ui.sel = null; ui.inspect = null; ui.renderCard(); ui.chips = {}; ui.oob.innerHTML = ''; ui.oob.prepend(ui.selRow); ui.extra = []; ui.logKeys = {}; ui.sgtShown = false; ui.sgtBar.classList.add('hidden'); ui.missionLive = false;
}
// DEPRECATED (career layer, Batch B): the old firebase hub, 22-button base screens and dialogue creation are reached only with ?legacy=1.
const firebase = () => { if (career) { openHub(); return; } if (campaign && pack.fbuild && campaign.d.meters && campaign.d.lt) campaign.seedRoster(pack, World); if (pack.tour && campaign.d.over) ui.showTourEnd(pack, campaign, actions); else if (pack.tour && campaign.d.staffOffer) ui.showStaffOffer(pack, campaign, actions); else if (pack.company) ui.showHome(pack, campaign, actions); else begin(); };
const begin = () => { newWorld(false); ui.showBriefing(pack, world.mission, mode === 'campaign' ? campaign : null); ui.setSpeed(0); };
// ---- the career layer (the menu-driven game). The old firebase hub above is kept for ?legacy=1 only.
let hub = null;
const hubDeps = {
  startMission: (c, offer) => startMission(c, offer),
  quit: (c) => { cstore.save(); career = null; campaign = null; mode = 'single'; hub.hide(); ui.showMenu(pack, store.load(), actions, cstore.load()); },
  finish: (c) => { cstore.clear(); career = null; campaign = null; mode = 'single'; hub.hide(); ui.showMenu(pack, store.load(), actions, null); },
  autosave: () => cstore.save(),
};
function openHub() { ui.modal.classList.add('hidden'); hub.show(career); }
function startMission(c, offer) {
  const cp = c.campaign, d = cp.d, w = c.d.week;
  curOffer = offer; campaign = cp; mode = 'campaign'; career = c;
  d.loc = offer.kind === 'orientation' ? 'rear' : 'firebase'; d.arrival = false; d.cal = w * 7; d.day = w * 10 + (c.d.totals.missions || 0); d.task = null;
  if (offer.kind === 'orientation') { d.orient = undefined; d.cal = Math.max(d.cal, (pack.base.orientation && pack.base.orientation.fromDay) || 0); } else if (d.orient === undefined) d.orient = 'done';
  missionId = cp.missionId(pack); hub.hide(); begin();
}
const actions = {
  restart: (same) => { newWorld(same); ui.showBriefing(pack, world.mission, mode === 'campaign' ? campaign : null); ui.setSpeed(0); },
  menu: () => ui.showMenu(pack, store.load(), actions, cstore.load()),
  newCareer: (spec) => { career = Career.newGame(pack, (Math.random() * 1e6 | 0) + 1, spec, { World }); campaign = career.campaign; mode = 'campaign'; cstore.save(); openHub(); },
  continueCareer: (c) => { career = c; campaign = c.campaign; mode = 'campaign'; openHub(); },
  creation: () => showCreation(root, pack, { menu: () => actions.menu(), begin: (spec) => actions.newCareer(spec) }),
  newCampaign: (spec) => { campaign = Campaign.fresh((Math.random() * 1e6 | 0) + 1); if (spec && pack.lt) campaign.setLt(pack, spec); if (pack.fbuild && spec) campaign.seedRoster(pack, World); mode = 'campaign'; missionId = campaign.missionId(pack); store.save(); firebase(); },
  createCampaign: (spec) => actions.newCampaign(spec),
  continueCampaign: (c) => { campaign = c; mode = 'campaign'; missionId = campaign.missionId(pack); store.save(); firebase(); },
  begin: () => begin(),
  save: () => store.save(),
  single: (id) => { mode = 'single'; campaign = null; missionId = id; begin(); },
  // called once when a campaign mission ends: fold the result into the roster
  finish: (result) => {
    if (mode !== 'campaign' || result.campaignNotes) return result.campaignNotes || null;
    result.campaignNotes = campaign.apply(pack, result, pack.missions[missionId].title);
    if (career) { const lt = world && world.lt; career.applyMission({ contact: result.contact, usKIA: result.usKIA, usDown: result.usDown, usWounded: result.usWounded, enemyKIA: result.enemyKIA, ltDead: !!(lt && lt.status === 'dead'), ltHurt: !!(lt && lt.wounds && lt.wounds.length) }, curOffer); cstore.save(); } else store.save();
    return result.campaignNotes;
  },
  next: () => { if (career) { cstore.save(); openHub(); return; } missionId = campaign.missionId(pack); store.save(); firebase(); },
  inCampaign: () => mode === 'campaign',
  careerOn: () => !!career,
  resetCampaign: () => { store.clear(); actions.menu(); },
};
const ui = new UI(root, cam, () => world, actions);
hub = mountCareer(root, pack, hubDeps);
newWorld(false);
globalThis.__game = { get world() { return world; }, ui, cam, get career() { return career; } };

installDev({ pack, World, Campaign, getCampaign: () => campaign, getWorld: () => world, actions, store, refresh: () => { if (campaign && mode === 'campaign') firebase(); } });
const sound = new Sound();
ui.sound = sound;
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => sound.resume());
const ctx = ui.canvas.getContext('2d');
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1), r = ui.canvas.getBoundingClientRect();
  ui.canvas.width = r.width * dpr; ui.canvas.height = r.height * dpr; cam.resize(r.width, r.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize); resize();

let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (ui.speed > 0 && !world.result) {
    acc += dt * ui.speed;
    let n = 0;
    while (acc >= DT && n++ < 40) { world.step(DT); acc -= DT; }
    if (acc > DT * 40) acc = 0;
  }
  if (ui.follow && world.lt) { cam.x += (world.lt.x - cam.x) * Math.min(1, dt * 4); cam.y += (world.lt.y - cam.y) * Math.min(1, dt * 4); }
  drawWorld(ctx, cam, world, ui, mapCv);
  sound.update(world, cam);
  if (world.tick % 20 === 0) ui.btnSound.title = 'Toggle sound (U). ' + sound.status();
  ui.update();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// shortcut: index.html?mission=ambush_set (optionally &seed=123) skips the menu and goes straight to that briefing
const qs = new URLSearchParams(globalThis.location ? location.search : '');
if (qs.get('mission') && pack.missions[qs.get('mission')]) {
  if (qs.get('seed')) seed = Number(qs.get('seed')) || seed;
  mode = 'single'; missionId = qs.get('mission'); world = null;
  newWorld(!!qs.get('seed')); ui.showBriefing(pack, pack.missions[missionId], null); ui.setSpeed(0);
} else ui.showMenu(pack, store.load(), actions, cstore.load());
window.addEventListener('pagehide', () => cstore.save());
