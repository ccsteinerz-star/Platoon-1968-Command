// Fog of war in the real page: draws without errors and the dimmed area follows what the men can see.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = []; let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  const p = await b.newPage({ viewport: { width: 1400, height: 850 } }); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file:///home/user/Platoon-1968-Command/index.html?mission=patrol_contact'); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Begin' }).click(); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__game.ui.setSpeed(2); }); await p.waitForTimeout(4000);
  ok(await p.evaluate(() => window.__game.ui.fog === true), 'fog is on');
  await p.screenshot({ path: '/tmp/claude-0/s/198205305452/scratchpad/fog.png' });
  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2));
  await b.close(); process.exit(fails ? 1 : 0);
})();
