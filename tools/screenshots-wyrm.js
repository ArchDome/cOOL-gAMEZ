// Regenerate the design-log screenshots of Wyrmhook. Run: node tools/screenshots-wyrm.js
const path = require('path');
const { openGame, ROOT } = require('./harness');
const PILOT = require('./wyrm-pilot');
const OUT = path.join(ROOT, 'docs', 'img');
(async () => {
  const { browser, page, errors } = await openGame('wyrmhook', { viewport: { width: 1280, height: 760 } });
  await page.waitForFunction(() => window.__wyrm, null, { timeout: 30000 });
  const shot = async (name) => { await page.waitForTimeout(1700); await page.screenshot({ path: path.join(OUT, `wyrm-${name}.png`) }); };
  await shot('start');
  await page.evaluate(() => { const d = __wyrm; d.hold = true; d.start('road'); let n = 0; while (d.RD.s < 18 && n++ < 900) d.tick(1); d.keys.add('e'); n = 0; while (d.RD.st !== 'ride' && n++ < 300) d.tick(1); d.tick(36); d.draw(40); });
  await shot('mount');
  await page.evaluate(PILOT, { course: 'road', seconds: 20 }); await page.evaluate(() => { const d = __wyrm; d.HK[0].p = 0.55; d.HK[1].p = 0.85; d.draw(60); });
  await shot('ride');
  await page.evaluate(PILOT, { course: 'road' }); await page.evaluate(() => { __wyrm.tick(105); __wyrm.draw(60); });
  await shot('feast');
  console.log(errors.length ? errors : 'screenshots written to docs/img');
  await browser.close();
})();
