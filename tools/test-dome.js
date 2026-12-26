// Off the Dome: packs, tap and tilt rounds, scoring, teams, custom packs, layout.
// `node tools/test-dome.js --shots` also rewrites docs/img/dome-*.png.
const path = require('path');
const { openGame, checker, ROOT } = require('./harness');
const { check, report } = checker();
const SHOTS = process.argv.includes('--shots');
const phone = { isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 };
const shot = (page, n) => (SHOTS ? page.screenshot({ path: path.join(ROOT, 'docs/img', `dome-${n}.png`) }) : null);
const phase = (page, p) => page.waitForFunction((x) => __dome.R && __dome.R.phase === x, p, { timeout: 15000 });
// Screenshots use the real web fonts; the harness blocks them for tests.
const realFonts = async (page) => { if (SHOTS) { await page.unroute('https://fonts.**'); await page.reload(); await page.evaluate(() => document.fonts.ready); } };
// Point the phone: down = screen to floor, up = screen to ceiling, level = upright in landscape.
const POSE = { level: [0, -90], down: [180, 0], up: [0, 0] };
const tilt = (page, p) => page.evaluate(([beta, gamma]) => dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta, gamma })), POSE[p]);
const step = (page, s) => page.evaluate((t) => { for (let i = 0; i < t * 20 && __dome.R.phase !== 'done'; i++) __dome.step(0.05); }, s);
const fits = (page) => page.evaluate(() => { const w = document.getElementById('word'), m = document.getElementById('mid'); return w.scrollWidth <= m.clientWidth && w.offsetHeight <= m.clientHeight; });

const parts = {
async tap() {
  // --- packs, tapping, scoring (landscape phone) ---
  const { browser, page, errors } = await openGame('off-the-dome', { viewport: { width: 844, height: 390 }, context: phone });
  const packs = await page.evaluate(() => __dome.PACKS.map((p) => ({ id: p.id, n: p.cards.length, dup: p.cards.length - new Set(p.cards.map((c) => c.w)).size })));
  check('lots of packs', packs.length >= 25, `${packs.length} packs, ${packs.reduce((a, p) => a + p.n, 0)} cards`);
  check('every pack has 30+ cards', packs.every((p) => p.n >= 30), packs.filter((p) => p.n < 30).map((p) => p.id + ':' + p.n).join());
  check('no repeats inside a pack', packs.every((p) => !p.dup), packs.filter((p) => p.dup).map((p) => p.id).join());
  check('Dexter pack is picked by default', await page.locator('[data-pack=dexter]').getAttribute('aria-pressed') === 'true');
  await page.evaluate(() => { __dome.S.control = 'tap'; __dome.S.gold = false; });
  await page.click('#playBtn'); await phase(page, 'ready');
  check('ready text fits', await fits(page));
  await page.touchscreen.tap(700, 200); await phase(page, 'count'); await step(page, 6); await phase(page, 'play');
  check('card comes from the Dexter pack', await page.evaluate(() => __dome.PACKS.find((p) => p.id === 'dexter').cards.some((c) => c.w === __dome.R.card.w)));
  await page.touchscreen.tap(700, 200);
  check('right side tap scores', await page.evaluate(() => __dome.R.log[0].res) === 'got');
  await page.touchscreen.tap(700, 200);
  check('double tap counts once', await page.evaluate(() => __dome.R.log.length) === 1);
  await step(page, 1); await page.touchscreen.tap(100, 200);
  check('left side tap passes', await page.evaluate(() => __dome.R.log[1].res) === 'pass');
  await step(page, 1);
  const bonus = await page.evaluate(() => { const l = __dome.R.left; let used = 0; for (let i = 0; i < 5; i++) { __dome.answer(true); const a = __dome.R.left; for (let k = 0; k < 20 && __dome.R.phase === 'flash'; k++) __dome.step(0.05); used += a - __dome.R.left; } return __dome.R.left - (l - used); });
  check('five in a row adds 5 seconds', Math.abs(bonus - 5) < 0.3, bonus.toFixed(2));
  await page.click('#pauseBtn'); const frozen = await page.evaluate(() => { const l = __dome.R.left; __dome.step(3); return __dome.R.left === l; });
  check('pause stops the clock', frozen);
  await page.click('#resume'); await phase(page, 'play');
  await step(page, 80); await page.waitForSelector('#results:not([hidden])');
  check('results score', await page.textContent('#rScore') === '6', await page.textContent('#rScore'));
  await page.click('#cards button.pass');
  check('judges can flip a card', await page.textContent('#rScore') === '7');
  // every card must fit the screen, in every pack
  await page.click('#againBtn'); await phase(page, 'ready');
  const bad = await page.evaluate(async () => {
    await document.fonts.ready; const out = [], w = document.getElementById('word'), m = document.getElementById('mid');
    for (const c of __dome.PACKS.flatMap((p) => p.cards)) { __dome.R.phase = 'x'; __dome.R.deck = [c]; __dome.R.phase = 'count'; __dome.R.n = 0; __dome.R.cd = 0; __dome.step(0.01); if (w.scrollWidth > m.clientWidth || w.offsetHeight + document.getElementById('hint').offsetHeight > m.clientHeight) out.push(c.w); }
    return out;
  });
  check('every word fits a phone screen', !bad.length, bad.slice(0, 5).join(' / '));
  check('no script errors (tap)', !errors.length, errors.join(' | '));
  await browser.close();
},

async tilt() {
  // --- tilting, portrait-locked phone ---
  const { browser, page, errors } = await openGame('off-the-dome', { viewport: { width: 390, height: 844 }, context: phone });
  await realFonts(page);
  check('no sideways scroll on a phone', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await shot(page, 'home');
  await page.evaluate(() => { __dome.S.control = 'tilt'; __dome.S.gold = false; });
  const pump = setInterval(() => tilt(page, 'level').catch(() => {}), 100);
  await page.click('#playBtn'); await phase(page, 'ready'); clearInterval(pump);
  check('tilt detected', await page.evaluate(() => __dome.R.tilting));
  await tilt(page, 'level'); await phase(page, 'count');
  check('starts by itself on the forehead', true);
  await step(page, 4); await phase(page, 'play');
  check('stage turns sideways the right way up', await page.evaluate(() => document.getElementById('stage').style.getPropertyValue('--turn')) === '90deg');
  await page.evaluate(() => { __dome.R.card = { w: 'Angel Batista' }; __dome.R.deck = __dome.R.deck.filter((c) => c.w !== 'Angel Batista'); document.getElementById('word').textContent = 'Angel Batista'; document.getElementById('hint').textContent = 'Detective in the hat'; document.getElementById('hint').hidden = false; dispatchEvent(new Event('resize')); });
  await shot(page, 'card');
  await tilt(page, 'down');
  check('nod down scores', await page.evaluate(() => __dome.R.log[0].res) === 'got');
  await step(page, 2); await tilt(page, 'down');
  check('holding the nod does not score twice', await page.evaluate(() => __dome.R.log.length === 1 && __dome.R.phase === 'flash'));
  await tilt(page, 'level'); await step(page, 0.2); await phase(page, 'play'); await tilt(page, 'up');
  check('nod up passes', await page.evaluate(() => __dome.R.log[1].res) === 'pass');
  await tilt(page, 'level'); await step(page, 1); await tilt(page, 'down'); await tilt(page, 'level'); await step(page, 90); await page.waitForSelector('#results:not([hidden])');
  await shot(page, 'results');
  check('no script errors (tilt)', !errors.length, errors.join(' | '));
  await browser.close();
},

async teams() {
  // --- no motion sensors (e.g. inside the Claude app), teams, custom packs ---
  const { browser, page, errors } = await openGame('off-the-dome', { viewport: { width: 820, height: 1180 }, context: { hasTouch: true, isMobile: true } });
  await realFonts(page);
  await page.click('#newPack'); await page.fill('#pName', '<b>Us</b>'); await page.fill('#pWords', 'The goose | camping trip\nPriya\n'); await page.click('#pSave');
  check('custom pack saved and escaped', await page.evaluate(() => { const b = [...document.querySelectorAll('.pack b')].find((x) => x.textContent === '<b>Us</b>'); return !!b && !b.children.length; }));
  await page.click('#optBtn'); await page.click('[data-k=teams][data-i="1"]'); await page.click('[data-k=rounds][data-i="0"]'); await page.fill('#team0', 'Goose Squad'); await page.click('#optDlg [data-close]');
  for (let t = 0; t < 2; t++) {
    await page.click(t ? '#nextBtn' : '#playBtn'); await phase(page, 'ready');
    if (!t) check('silent sensors fall back to taps', await page.evaluate(() => !__dome.R.tilting));
    await page.touchscreen.tap(400, 300); await step(page, 6); await phase(page, 'play');
    await page.evaluate((n) => { for (let i = 0; i < n; i++) { __dome.answer(true); for (let k = 0; k < 20 && __dome.R.phase === 'flash'; k++) __dome.step(0.05); } }, t ? 1 : 3);
    await step(page, 90); await page.waitForSelector('#results:not([hidden])'); await page.click('#againBtn');
    if (!t) { await page.reload(); check('match survives a reload', await page.isVisible('#board')); }
  }
  check('team match names the winner', await page.textContent('#bTitle') === 'Goose Squad wins!', await page.textContent('#bTitle'));
  await shot(page, 'teams');
  check('no script errors (teams)', !errors.length, errors.join(' | '));
  await browser.close();
},
};

// The parts don't share anything, so they run side by side. Name some to run only those: node tools/test-dome.js tilt
const names = Object.keys(parts), asked = process.argv.slice(2).filter((a) => names.includes(a));
Promise.all((asked.length ? asked : names).map((n) => parts[n]().catch((e) => check(`${n} part finished`, false, e.message.split('\n')[0]))))
  .then(() => process.exit(report() ? 1 : 0));
