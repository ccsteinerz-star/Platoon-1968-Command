const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file:///home/user/Platoon-1968-Command/index.html?mission=patrol_contact'); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Begin' }).click(); await p.waitForTimeout(300);
  const pos = await p.evaluate(() => { const g = window.__game, u = g.world.usUnits[5], r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.left + g.cam.sx(u.x), y: r.top + g.cam.sy(u.y) }; });
  await p.mouse.click(pos.x, pos.y); await p.waitForTimeout(400);
  const vis = () => p.evaluate(() => !document.querySelector('.card2').classList.contains('hidden'));
  console.log('card open after click on man:', await vis(), 'selected:', await p.evaluate(() => !!window.__game.ui.sel));
  await p.waitForTimeout(1000);
  await p.locator('#cx').click(); await p.waitForTimeout(300);
  console.log('card open after X:', await vis());
  await p.mouse.click(pos.x, pos.y); await p.waitForTimeout(300);
  console.log('re-open:', await vis());
  await p.mouse.click(640, 120); await p.waitForTimeout(300);   // empty ground
  console.log('after empty click: card', await vis(), 'selected:', await p.evaluate(() => !!window.__game.ui.sel));
  console.log('errors', errs); await b.close();
})();
