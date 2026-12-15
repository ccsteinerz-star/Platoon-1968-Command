// The dev menu works in the real page: autoplay runs and reports no problems, days skip, invariants hold.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = []; let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } }); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file:///home/user/Platoon-1968-Command/index.html?dev=1&legacy=1'); await p.waitForTimeout(500);
  ok(await p.locator('#dev-auto').isVisible(), 'the dev menu opens with ?dev=1');
  await p.keyboard.press('F9'); await p.waitForTimeout(100); ok(!(await p.locator('#dev-auto').isVisible()), 'F9 closes it'); await p.keyboard.press('F9');
  await p.locator('#dev-auto').click(); await p.waitForFunction(() => /Autonomous play-test report/.test(document.getElementById('devout').textContent), null, { timeout: 120000 });
  const rep = await p.locator('#devout').innerText(); ok(/No problems found/.test(rep), 'the in-page autoplay finds no problems in 3 campaigns');
  await p.getByText('New campaign').click({ force: true }).catch(() => {}); await p.waitForTimeout(300);
  if (await p.locator('#lt-name').count()) { await p.fill('#lt-name', 'Dev Tester'); await p.fill('#lt-town', 'Dayton'); await p.locator('input[name=lt-com]').first().check(); await p.locator('input[name=lt-pri]').nth(1).check(); for (const i of [0, 1]) await p.locator('input[name=lt-str]').nth(i).check(); await p.locator('input[name=lt-fla]').nth(0).check(); await p.getByText('Take command').click({ force: true }); await p.waitForTimeout(400); }
  await p.locator('#dev-inv').click({ force: true }); ok(/All invariants hold/.test(await p.locator('#devout').innerText()), 'invariants hold in a new campaign');
  await p.locator('#dev-day').click({ force: true }); ok(/Advanced 1 day/.test(await p.locator('#devout').innerText()), 'skip a day works');
  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all dev-menu tests passed'); process.exit(fails ? 1 : 0);
})();
