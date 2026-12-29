// Headless regression test for Wyrmhook. Run: node tools/test-wyrm.js
// Physics is stepped exactly (hold + tick), so results don't depend on how fast the machine renders.
const { openGame, checker } = require('./harness');
const PILOT = require('./wyrm-pilot');

(async () => {
  const { browser, page, errors } = await openGame('wyrmhook');
  const c = checker();
  const T = (n) => page.evaluate((n) => { __wyrm.tick(n); __wyrm.draw(30); }, n);
  const S = () => page.evaluate(() => { const d = __wyrm, w = (a) => Math.atan2(Math.sin(a), Math.cos(a)); return { st: d.RD.st, hang: d.RD.hang, s: d.RD.s, psi: w(d.RD.th + d.rollAt(d.RD.s)), y: d.RD.pos.y, roll: d.W.roll, dev: d.W.roll - d.W.neutral, h: d.W.h, v: d.W.v, rise: d.W.rise[0], falls: d.GO.falls, last: d.GO.lastShout, hk: d.HK.map((h) => ({ m: h.mode, p: h.p, psi: w(d.psiOf(h)), s: h.s, ring: h.ring })) }; });
  // stand on the back with chosen pulls: used to set up the later checks quickly
  const ride = (l, r) => page.evaluate(([l, r]) => { const d = __wyrm; d.hold = true; d.keys.clear(); d.start('road'); let n = 0; while (d.RD.s < 16 && n++ < 900) d.tick(1); d.keys.add('e'); n = 0; while ((d.RD.st !== 'ride' || d.RD.hang) && n++ < 400) d.tick(1); d.keys.clear(); d.keys.add('q'); d.tick(90); d.keys.clear(); d.HK[0].p = l; d.HK[1].p = r; return d.RD.st; }, [l, r]);
  try {
    await page.waitForFunction(() => window.__wyrm, null, { timeout: 30000 });
    c.check('engine boots to the menu', await page.isVisible('#acts button.main'));
    await page.evaluate(() => { __wyrm.hold = true; });
    await page.click('#acts button.main');

    // --- mounting with a real mouse: press the flank of the passing wyrm and hold
    await page.evaluate(() => { let n = 0; while (__wyrm.RD.s < 18 && n++ < 900) __wyrm.tick(1); __wyrm.draw(60); });
    const sand = await S();
    const flank = await page.evaluate(() => __wyrm.toScreen(__wyrm.RD.s - 0.5, 1.3));
    await page.mouse.move(flank.x, flank.y); await page.mouse.down();
    c.check('pressing alone does not grab: the hook has to meet a ridge', (await S()).hk[1].m === 'reach');
    let hooked = null; for (let i = 0; i < 40 && !hooked; i++) { await T(3); const s = await S(); if (s.hk[1].m === 'set') hooked = s; }
    c.check('a passing ridge catches the held hook', hooked, hooked && `ring ${hooked.hk[1].ring}`);
    c.check('the hook bites exactly on a lip', hooked && Math.abs(hooked.hk[1].s - hooked.hk[1].ring * await page.evaluate(() => __wyrm.SP)) < 1e-6);
    await T(40); const mid = await S();
    c.check('open flesh against the sand rolls that side up', mid.roll < hooked.roll - 0.15 && mid.hk[1].psi < hooked.hk[1].psi - 0.15, `hook ${hooked.hk[1].psi.toFixed(2)} to ${mid.hk[1].psi.toFixed(2)} rad from the top`);
    await T(110); await page.mouse.up(); const up = await S();
    c.check('the roll carries the rider from the sand to the top', up.st === 'ride' && !up.hang && Math.abs(up.psi) < 0.7 && up.y > sand.y + 4, `${(up.y - sand.y).toFixed(1)} m higher`);
    c.check('the hook stays in the ridge after letting go', up.hk[1].m === 'set');

    // --- second hook with the mouse: press ahead, drag back over a lip
    const from = await page.evaluate(() => { const d = __wyrm; d.draw(60); return d.toScreen(d.RD.s - 3, d.RD.th + d.rollAt(d.RD.s) - 0.6); });
    await page.mouse.move(from.x, from.y); await page.mouse.down(); await T(25);
    c.check('without a drag the second hook has not caught', (await S()).hk[0].m === 'reach');
    for (let i = 1; i <= 24; i++) { await page.mouse.move(from.x, from.y + i * 5); await T(3); }
    const two = await S(); await page.mouse.up();
    c.check('dragging back catches a ridge and peels it open', two.hk[0].m === 'set' && two.hk[0].p > 0.4, `${two.hk[0].m}, ${two.last} open ${(two.hk[0].p * 100).toFixed(0)}%`);
    // push it forward again to let go
    const grip = await page.evaluate(() => { const d = __wyrm, h = d.HK[0]; d.draw(60); return d.toScreen(h.s + h.p * d.PULL, d.psiOf(h)); });
    await page.mouse.move(grip.x, grip.y); await page.mouse.down(); for (let i = 1; i <= 24; i++) { await page.mouse.move(grip.x, grip.y - i * 6); await T(3); }
    c.check('pushing the hook forward frees it', (await S()).hk[0].m !== 'set'); await page.mouse.up();

    // --- steering comes from the roll
    const steer = async (l, r) => { await ride(l, r); return page.evaluate(([l, r]) => { const d = __wyrm, h0 = d.W.h; for (let i = 0; i < 150; i++) { d.HK[0].p = l; d.HK[1].p = r; d.tick(1); } return d.W.h - h0; }, [l, r]); };
    const R = await steer(0.1, 0.8), L = await steer(0.8, 0.1);
    c.check('opening the right flank veers it left, and the reverse', R > 0.15 && L < -0.15, `${R.toFixed(2)} and ${L.toFixed(2)} rad`);
    await page.evaluate(() => { __wyrm.set.steer = 'rein'; }); const Rr = await steer(0.1, 0.8); await page.evaluate(() => { __wyrm.set.steer = 'away'; });
    c.check('the reins setting flips it', Rr < -0.15);

    // --- an open ridge keeps it up; closed ridges let it dive
    const pull = (l, r, n) => page.evaluate(([l, r, n]) => { const d = __wyrm; for (let i = 0; i < n && d.RD.st === 'ride'; i++) { if (l) { d.HK[0].p = l; d.HK[0].strain = 0; } if (r) { d.HK[1].p = r; d.HK[1].strain = 0; } d.tick(1); } }, [l, r, n]);
    await ride(0.4, 0.4); await pull(0.4, 0.4, 360); const lo = await S();
    await ride(0.85, 0.85); await pull(0.85, 0.85, 360); const hi = await S();
    c.check('it cannot dive while a ridge is open', lo.st === 'ride' && lo.rise > 0.95);
    c.check('more open flesh means more speed', hi.v > lo.v + 4, `${lo.v.toFixed(1)} and ${hi.v.toFixed(1)} m/s`);
    await ride(0.4, 0.4); await page.evaluate(() => { const d = __wyrm; d.HK.forEach(d.release); let n = 0; while (d.RD.st === 'ride' && n++ < 1200) d.tick(1); });
    const dive = await S(); c.check('with no hooks set it dives and buries you', dive.st === 'fall' && dive.last === 'Buried!', `${dive.st}, ${dive.last}`);
    await T(200); c.check('another wyrm comes after a fall', (await S()).st === 'foot');
    await ride(0.4, 0.4); await page.keyboard.down('Shift'); await page.keyboard.down('e'); const slipped = await page.evaluate(() => { const d = __wyrm; for (let i = 0; i < 400; i++) { d.tick(1); if (d.GO.lastShout === 'Slipped!') return i; } return -1; }); await page.keyboard.up('e'); await page.keyboard.up('Shift');
    c.check('hauling past the red line slips the hook', slipped > 60, `after ${(slipped / 60).toFixed(1)} s`);

    // --- holding still must not spin the wyrm for ever
    await ride(0.6, 0.6); const at = await page.evaluate(() => { const d = __wyrm, h = d.HK[1]; d.draw(60); return d.toScreen(h.s + h.p * d.PULL, d.psiOf(h)); });
    const r0 = (await S()).roll; await page.mouse.move(at.x, at.y); await page.mouse.down(); for (let i = 0; i < 30; i++) await T(10); await page.mouse.up(); const r1 = (await S()).roll;
    c.check('a hook held still settles instead of spinning the body', Math.abs(r1 - r0) < 1.6, `${Math.abs(r1 - r0).toFixed(2)} rad in 5 s`);

    // --- two thumbs at once, one per hook
    await page.evaluate(() => { const d = __wyrm; d.hold = true; d.keys.clear(); d.start('road'); let n = 0; while (d.RD.s < 16 && n++ < 900) d.tick(1); d.keys.add('e'); n = 0; while ((d.RD.st !== 'ride' || d.RD.hang) && n++ < 400) d.tick(1); d.keys.clear(); d.tick(80); d.HK.forEach(d.release); d.draw(60); });
    const thumbs = await page.evaluate(() => { const d = __wyrm, cv = document.querySelector('canvas'), at = [-0.7, 0.7].map((a) => d.toScreen(d.RD.s - 3, a)); const ev = (type, i, dy) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 11 + i, pointerType: 'touch', clientX: at[i].x, clientY: at[i].y + dy, bubbles: true, cancelable: true }));
      ev('pointerdown', 0, 0); ev('pointerdown', 1, 0); d.tick(30); for (let k = 1; k <= 20; k++) { ev('pointermove', 0, k * 4); ev('pointermove', 1, k * 4); d.tick(3); } ev('pointerup', 0, 80); ev('pointerup', 1, 80); return d.HK.map((h) => `${h.mode} ${h.p.toFixed(2)}`); });
    c.check('two thumbs set both hooks at once', thumbs.every((x) => x.startsWith('set') && +x.slice(4) > 0.3), thumbs.join(', '));

    // --- the courses can be ridden, by hooks alone, to the proper end
    for (const course of ['road', 'coil']) {
      const r = await page.evaluate(PILOT, { course }); c.check(`${course}: hooks alone clear the course`, r.st === 'feast' && r.hit >= r.gates - 1, `${r.hit}/${r.gates} arches, ${r.clock} s, ${r.falls} falls`);
    }
    await page.evaluate(() => __wyrm.tick(400)); c.check('winning means being eaten', (await page.textContent('#title')) === 'Eaten' && await page.isVisible('#card'), await page.textContent('#lead'));
    const free = await page.evaluate(PILOT, { course: 'free', seconds: 200 }); c.check('open desert keeps going', free.gates > 20 && free.st !== 'feast', `${free.hit} arches in 200 s`);
    await page.evaluate(() => { __wyrm.hold = false; }); await page.waitForTimeout(500); await page.keyboard.press('Escape'); c.check('Esc pauses', (await page.textContent('#title')) === 'Paused');
    await page.keyboard.press('Escape'); c.check('Esc resumes', await page.isHidden('#card'));
  } catch (e) { c.check('test ran to the end', false, e.message.split('\n')[0]); }
  c.check('no page errors', !errors.length, errors.join('; '));
  await browser.close();
  process.exit(c.report() ? 1 : 0);
})();
