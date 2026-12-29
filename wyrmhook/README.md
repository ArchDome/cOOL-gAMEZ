# Wyrmhook

Ride a giant burrowing wyrm with two hooks. Catch a ridge, haul it back to bare the soft flesh, and let the sand do the rest: the wyrm rolls the sore part up out of the sand, with you on it. Steer to the World Tree, where winning means being eaten.

**Play:** https://claude.ai/artifact/4gYcfBCCDzQ4NY1a3k1uxR

Sandworm riding as Dune describes it, on a wyrm out of Norse myth (Nidhogg gnaws the roots of the World Tree), with the ending borrowed from the fencing game of that name. The creature, art and drums are original. One `index.html`, Three.js 0.160 from jsDelivr.

## Controls

| Mouse and keys | Touch | Action |
| --- | --- | --- |
| Press the hide, drag back | Same | Catch a ridge and peel it open |
| Let go | Lift finger | The hook stays in; the ridge slowly closes |
| Drag a set hook sideways | Same | Slide it round the body, to roll harder |
| Push forward, right-click, Z / C | Push forward, tap its gauge | Release |
| Q / E (Shift to redline, A / D to slide) | | Pull with the left / right hook |
| WASD, Space | | Walk the back, jump |

## Modes

- **The Root Road:** 10 arches, wide turns. **The Coil:** 14 arches, tight turns. Time counts; a missed arch costs 5 s and each amber takes off 0.5 s. Best times are saved on the device.
- **Open desert:** no clock, no end. Pause and choose *Offer yourself* when you've had enough.

## How the riding works

None of this is scripted. It all comes from one roll simulation.

1. **Hooks are objects with a tip.** A tip only catches when it crosses a ridge's front lip moving toward the tail. On the sand you hold still and the ridge comes to you; on its back you drag.
2. **Hauling a lip back opens the ring** around that point. How far is `p`, 0 to 1.
3. **Open flesh wants to be on top.** Each wound adds roll torque `-p * sin(angle from top) * exposure`, and exposure rises toward the sand line. That torque carries you up during the mount.
4. **Steering is the lean.** Uneven wounds hold the body rolled over, and it veers away from the sore side. (Sources don't agree on a direction for the hooks, so *Settings* has a reins option that flips it.)
5. **It can't dive while a ridge is open.** With everything closed for about 3 s it goes under, head first, and buries you.
6. **More open flesh, more speed.** Past the dashed line on a gauge the hook starts to slip.

`s` is metres behind the snout and `psi` is the angle round the body (0 = top). The body follows the exact path of the head, stored as a trail, so turns and dives travel down its length.

## Testing

`npm run test:wyrm`. `tools/wyrm-pilot.js` rides whole courses using only the hooks, which proves they can be steered. `window.__wyrm` exposes `hold`, `tick(n)`, `draw(n)` and `toScreen(s, psi)`. Refresh the screenshots with `node tools/screenshots-wyrm.js`.
