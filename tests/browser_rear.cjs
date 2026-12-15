// Rear base in the real page: people screen, meeting someone, the morning report form, no page errors.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = []; let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } }); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file:///home/user/Platoon-1968-Command/index.html?legacy=1'); await p.waitForTimeout(400);
  await p.getByText('New campaign').click({ force: true }).catch(() => {}); await p.waitForTimeout(300);
  await p.fill('#lt-name', 'Dev Tester'); await p.fill('#lt-town', 'Dayton'); await p.locator('input[name=lt-com]').first().check(); await p.locator('input[name=lt-pri]').nth(1).check(); for (const i of [0, 1]) await p.locator('input[name=lt-str]').nth(i).check(); await p.locator('input[name=lt-fla]').nth(0).check(); await p.getByText('Take command').click({ force: true }); await p.waitForTimeout(400);
  await p.getByText('Skip the arrival').click({ force: true }); await p.waitForTimeout(300);
  await p.getByText('People at the base').click({ force: true }); ok(/You have met 2 of 11/.test(await p.locator('#modal').innerText().catch(() => p.locator('body').innerText())), 'People screen shows met count');
  await p.getByText('Back', { exact: true }).click({ force: true });
  await p.getByRole('button', { name: 'Personnel office (S-1)' }).click({ force: true }); await p.getByText('Meet Captain Whitlock').click({ force: true });
  ok(/Whitlock/.test(await p.locator('body').innerText()), 'meeting the S-1 shows who he is');
  await p.getByText('Back to the base').click({ force: true }); await p.getByRole('button', { name: 'Company orderly room' }).click({ force: true });
  await p.getByText('Fill in the morning report').click({ force: true });
  ok(await p.locator('input[data-f]').count() >= 6, 'the morning report is a form with blanks');
  await p.locator('input[data-f="0"]').nth(1).check(); await p.getByText('Sign and file it').click({ force: true });
  ok(/not quite the truth/.test(await p.locator('body').innerText()), 'a padded report says so');
  // the supply room at the rear must show its errands (it used to jump straight to the stock screen and the errands could not be done)
  await p.getByText('Back to the base').click({ force: true });
  ok(/Draw a cot, net and a place in the officers/.test(await p.locator('body').innerText()), 'the base lists the cot errand');
  await p.getByRole('button', { name: 'Supply room (battalion)' }).click({ force: true });
  const sr = await p.locator('body').innerText();
  ok(/Draw a cot, net/.test(sr) && /Sign for your weapon/.test(sr), 'the supply room offers both errands');
  ok(/Stock, loadout and requisitions/.test(sr), 'the supply room still offers the stock screen');
  await p.getByText('Draw a cot, net').click({ force: true });
  const ck = await p.locator('body').innerText();
  ok(/Pull rank/.test(ck) && /vs \d+/.test(ck) && /%/.test(ck), 'the cot is a skill check: approaches show their skill, difficulty and odds');
  await p.getByText('Pull rank').click({ force: true });
  const rs = await p.locator('body').innerText();
  ok(/d20: \[\d+\]/.test(rs) && /(CRITICAL SUCCESS|SUCCESS|PARTLY|FAILED|BOTCHED)/.test(rs), 'the roll is shown with the die, the modifier and the grade');
  await p.getByRole('button', { name: 'Back', exact: true }).click({ force: true });
  await p.getByText('Stock, loadout and requisitions').click({ force: true });
  ok(/Supply/.test(await p.locator('h2').first().innerText()), 'the stock screen opens from the supply room');
  await p.screenshot({ path: '/tmp/claude-0/s/198205305452/scratchpad/rear.png' });
  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2));
  await b.close(); process.exit(fails ? 1 : 0);
})();
