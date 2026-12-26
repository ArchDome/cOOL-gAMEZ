# Off the Dome

A forehead charades party game. Hold the phone to your forehead, friends yell clues, and you guess as many words as you can before the buzzer. Only one phone is needed.

**Play:** https://claude.ai/artifact/39dcuj4X4wKw7ASpem7PtR

Open the link in **Safari or Chrome** on a phone to answer by tilting. The Claude app doesn't give pages motion access, so there the game uses taps.

## Controls

| | Got it | Pass |
| --- | --- | --- |
| Tilt | Nod the screen toward the floor | Nod it toward the ceiling |
| Tap | Holder's left hand (right side of the screen) | Holder's right hand (left side of the screen) |
| Keyboard | Down arrow | Up arrow |

Friends can tap for the holder, following the labels on screen. On a portrait-locked phone the game turns itself sideways.

## Modes and options

- **Packs:** 30 packs, about 1,650 cards, in seven groups. Pick any number and they shuffle together. Cards don't repeat until the deck runs out. Dexter has three packs: characters, crime scene, and Dexter's Laboratory.
- **Your own packs:** one word per line, with an optional hint after `|`. Saved in the browser.
- **Clue rules:** yell anything, act it out, one word each, noises only, or Chaos (a new rule on every card).
- **Teams:** 2 to 4 named teams, 1 to 5 turns each. A match survives a reload.
- **Extras, each optional:** +5 seconds for five in a row, gold cards worth 3, a time cost for passing, hints, tilt sensitivity and direction, round length.
- **Judges' ruling:** on the results screen, tap a card to change its result.

## How it works

- One `index.html`. Packs are in the first `<script>`: `[id, name, "Card;Card|hint;..."]`.
- Tilt comes from `deviceorientation`. `cos(beta) * cos(gamma)` says how far the screen faces the ceiling (1) or floor (-1), and it means the same on iOS and Android and in any rotation. After an answer the phone has to come back level before the next card.
- The artifact declares the `motion` and `ui` capabilities. Both survive a republish.
- Test with `npm run test:dome`. `node tools/test-dome.js --shots` also regenerates the screenshots.
