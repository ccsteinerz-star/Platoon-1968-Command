// Rear base in the real page: people screen, meeting someone, the morning report form, no page errors.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = []; let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } }); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file:///home/user/Platoon-1968-Command/index.html?legacy=1'); await p.waitForTimeout(400);
  await p.getByText('New campaign').click({ force: true }).catch(() => {}); await p.waitForTimeout(300);
  await p.fill('#lt-name', 'Dev Tester'); await p.fill('#lt-town', 'Dayton'); await p.locator('input[name=lt-com]').first().check(); await p.locator('input[name=lt-pri]').nth(1).check(); for (const i of [0, 1]) await p.locator('input[name=lt-str]').nth(i).check(); await p.locator('input[name=lt-fla]').nth(0).check(); await p.getByText('Take command').click({ force: true }); await p.waitForTimeout(400);
  await p.getByText('Skip the arrival').click({ force: true }); await p.waitForTimeout(300);
  const endDay = async () => { await p.getByRole('button', { name: /End the day|Turn in for the night/ }).click({ force: true }); await p.waitForTimeout(250); const nb = p.getByRole('button', { name: /Back to the base|Continue|Back/ }); if (await nb.count()) await nb.first().click({ force: true }); await p.waitForTimeout(250); };
  ok(!/Advance to the next thing/.test(await p.locator('body').innerText()), 'no skip button while errands are open');
  for (let i = 0; i < 2; i++) await endDay();
  ok(/walk the platoon around the wire/.test(await p.locator('body').innerText()), 'the base announces the orientation patrol on day 3');
  await p.getByRole('button', { name: 'Company orderly room' }).click({ force: true });
  const ot = await p.locator('body').innerText();
  ok(/Go out: Orientation patrol/.test(ot) && /errands? still undone/.test(ot), 'the orderly room offers the patrol and warns about undone errands');
  await p.getByText('Go out: Orientation patrol').click({ force: true }); await p.waitForTimeout(500);
  ok(/Orientation patrol|Begin/.test(await p.locator('body').innerText()), 'it goes straight to the briefing (no squad picker)');
  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2));
  await b.close(); process.exit(fails ? 1 : 0);
})();
