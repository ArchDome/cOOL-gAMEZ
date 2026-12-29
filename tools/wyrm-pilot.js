// A test pilot for Wyrmhook: rides a whole course using nothing but the two hooks.
// Runs inside the page (page.evaluate(PILOT, {course, seconds})). It never touches heading or roll directly.
module.exports = ({ course = 'road', seconds = 240, rein = false }) => {
  const d = window.__wyrm, { W, RD, HK, GO } = d, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  d.hold = true; d.set.steer = rein ? 'rein' : 'away'; d.start(course);
  const log = { swaps: 0, trace: [] };
  for (let n = 0; n < seconds * 60 && GO.on && RD.st !== 'feast'; n++) {
    d.keys.clear();
    if (RD.st === 'foot') { if (RD.s > 14) d.keys.add('e'); } else if (RD.st === 'ride' && !RD.hang) {
      const g = GO.gates[GO.gi] || GO.tree, h = W.h, x = d.head().x, z = d.head().z;
      // aim at a point short of the arch, on its centre line, so the wyrm goes through squarely
      const far = Math.hypot(g.x - x, g.z - z), lead = g.h === undefined ? 0 : Math.min(60, far * 0.4);
      const err = wrap(Math.atan2(g.x - Math.sin(g.h || 0) * lead - x, g.z - Math.cos(g.h || 0) * lead - z) - h);
      const bank = W.roll - W.neutral, wantBank = Math.max(-0.75, Math.min(0.75, -err * 1.6)) * (rein ? -1 : 1), e = wantBank - bank;
      HK.forEach((k) => {
        const rel = k.mode === 'set' ? wrap(d.psiOf(k)) * k.hand : 0;
        if (k.mode === 'set' && (rel < 0.05 || rel > 1.45)) { d.release(k); log.swaps++; }
        if (k.mode !== 'set') { d.keys.add(k.hand < 0 ? 'q' : 'e'); return; }
        const p = Math.max(0.08, Math.min(0.88, 0.45 - k.hand * e * 1.1)); // right hook lowers roll, left hook raises it
        k.held = 1; k.key = 0; k.tS = k.s + p * d.PULL; k.slide = k.hand * (0.85 - rel); // drag it along the ridge to keep it out on its own flank
      });
    }
    d.tick(1);
    if (n % 60 === 0) log.trace.push([RD.st, +W.v.toFixed(1), +W.h.toFixed(2), +(W.roll - W.neutral).toFixed(2), HK.map((k) => k.mode[0] + k.p.toFixed(1) + '@' + wrap(d.psiOf(k)).toFixed(1)).join(' '), GO.gi, GO.hit].join(' '));
  }
  return { ...log, st: RD.st, gates: GO.gates.length, hit: GO.hit, miss: GO.miss, falls: GO.falls, amber: GO.amber, clock: +GO.clock.toFixed(1), top: +GO.top.toFixed(1), smash: GO.smash };
};
