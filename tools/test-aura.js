// Headless test for aura-battle: page loads, fake camera streams, the bundled face engine and model load,
// tracking runs, the selfie fallback handles a no-face photo, and the expression recipes rank sensibly.
// Needs `bash tools/aura-assets.sh` first. Exit code = number of failed checks.
const path = require('path');
const fs = require('fs');
const { openGame, checker, ROOT } = require('./harness');

const VER = '0.10.14';
const LIB = path.join(__dirname, '.libs', `tasks-vision@${VER}`, 'package');

(async () => {
  if (!fs.existsSync(path.join(ROOT, 'aura-battle/models/face_landmarker.wasm')) || !fs.existsSync(LIB)) {
    console.error('Missing assets: run `bash tools/aura-assets.sh` first.'); process.exit(1);
  }
  const c = checker();
  const { browser, page, errors } = await openGame('aura-battle', {
    viewport: { width: 1000, height: 760 },
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  });
  // CDN library from the local npm copy; block the remote wasm/model so the bundled copies must work.
  await page.route(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}/vision_bundle.mjs`,
    (r) => r.fulfill({ path: path.join(LIB, 'vision_bundle.mjs'), contentType: 'text/javascript' }));
  await page.route(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}/wasm/**`, (r) => r.abort());
  await page.route('https://storage.googleapis.com/**', (r) => r.abort());

  await page.waitForFunction(() => window.__aura);
  let d = await page.evaluate(() => window.__aura.diag());
  c.check('secure context', d.secure.startsWith('ok'), d.secure);
  c.check('camera API', d.camapi.startsWith('ok'), d.camapi);

  await page.click('#startCam');
  await page.waitForFunction(() => /fps|^bad/.test(window.__aura.diag().track) || /^bad/.test(window.__aura.diag().wasm) || /^bad/.test(window.__aura.diag().camera), null, { timeout: 90000 });
  d = await page.evaluate(() => window.__aura.diag());
  c.check('camera stream', d.camera.startsWith('ok'), d.camera);
  c.check('library loads', d.lib.startsWith('ok'), d.lib);
  c.check('bundled wasm loads', d.wasm.startsWith('ok') && d.wasm.includes('bundled'), d.wasm);
  c.check('bundled model loads', d.model.startsWith('ok') && d.model.includes('bundled'), d.model);
  await page.waitForFunction(() => /fps/.test(window.__aura.diag().track), null, { timeout: 60000 });
  d = await page.evaluate(() => window.__aura.diag());
  c.check('tracking loop runs', /\d+ fps/.test(d.track), d.track);

  // Recipes: a relaxed face scores low on everything; each posed face wins its own prompt.
  const ranks = await page.evaluate(() => {
    const A = window.__aura;
    const cat = (o) => Object.entries(o).map(([categoryName, score]) => ({ categoryName, score }));
    const both = (n, v) => ({ [n + 'Left']: v, [n + 'Right']: v });
    const faces = {
      neutral: {},
      smolder: { ...both('eyeSquint', .5), ...both('eyeBlink', .3), ...both('browDown', .25), mouthSmileLeft: .22, mouthSmileRight: .08, ...both('mouthPress', .3) },
      villain: { ...both('browDown', .6), ...both('eyeSquint', .5), ...both('mouthSmile', .45), ...both('noseSneer', .3) },
      shocked: { jawOpen: .6, ...both('eyeWide', .6), browInnerUp: .7, ...both('browOuterUp', .6) },
      grin: { ...both('mouthSmile', .85), ...both('cheekSquint', .5), jawOpen: .15, ...both('eyeSquint', .35) },
    };
    const out = {};
    for (const [k, f] of Object.entries(faces)) {
      const feat = A.features(cat(f));
      out[k] = Object.fromEntries(Object.keys(A.RECIPES).map((r) => [r, A.score(feat, r)]));
    }
    return out;
  });
  c.check('relaxed face scores low', Object.values(ranks.neutral).every((s) => s <= 20), JSON.stringify(ranks.neutral));
  for (const k of ['smolder', 'villain', 'shocked', 'grin']) {
    const best = Object.entries(ranks[k]).sort((a, b) => b[1] - a[1])[0][0];
    c.check(`${k} face wins its prompt`, best === k && ranks[k][k] >= 90, JSON.stringify(ranks[k]));
  }

  // Go! round completes (fake camera has no face, so it should say so rather than hang).
  await page.click('#go');
  await page.waitForFunction(() => !document.querySelector('#go').disabled, null, { timeout: 30000 });
  c.check('pose round completes', /No face|:/.test(await page.textContent('#result')), await page.textContent('#result'));

  // Selfie fallback with a photo that has no face.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8DAwMDAhAEAAAD//wMAMf8E/AAAAABJRU5ErkJggg==', 'base64');
  await page.setInputFiles('#selfie', { name: 'blank.png', mimeType: 'image/png', buffer: png });
  await page.waitForFunction(() => /photo/.test(document.querySelector('#result').textContent) || /No face found/.test(document.querySelector('#result').textContent), null, { timeout: 30000 });
  c.check('selfie path reports no face', /No face found/.test(await page.textContent('#result')));

  // Phone width: no horizontal scroll.
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  c.check('fits phone width', overflow <= 0, `overflow ${overflow}px`);

  c.check('no page errors', errors.length === 0, errors.join(' | '));
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await browser.close();
  process.exit(c.report());
})().catch((e) => { console.error(e); process.exit(1); });
