# 주방 (Restaurant level 2) design mockup

Open `index.html` in a browser. This is a playable design. The main game opens this kitchen after the player clears 설거지 고급.

- `index.html`: level select, How to play, Play and Tip, the shift, pause and the result.
- `screen.js`: the small script that draws the page (same as in `dishwashing-design/`).
- `art/`: pixel art at 1x. Show at 3x.

Keep this folder inside the game folder, because it uses the fonts in `../fonts/`.
The full scope is in `../restaurant-lv2-kitchen.md`.

## Rules in this version (2026-12-30)

- Tap the ingredient, then the sink, cutting board or pot. For two ingredients, tap both, then the place once.
- A shift lasts 60 seconds on 초급 and 90 seconds on 중급 and 고급. Complete 3 dishes to clear the level and unlock the next one.
- Each finished dish is paid at once. An unfinished dish earns nothing.
- A wrong tap keeps correct selections and finished steps. The clock keeps running.
- Orders are shuffled for every dish, on every level. Washing always comes before chopping, and chopping before the pot.
- A hint such as "Tap the ingredient" disappears after the player completes that type of order.

| | 초급 | 중급 | 고급 |
|---|---|---|---|
| Ingredients | 4 | 6 | 7 |
| Orders per dish | 5 | 8 | 7 |
| Pay per dish | ₩2,200 | ₩2,600 | ₩3,000 |

## Audio

Each Tip card plays a bundled Korean pronunciation clip from `audio/`. Verb clips read both the command and dictionary forms. Shift voice and effects are pending. In `index.html`, look for `---- sound ----`: `unlock`, `speak` and `sfx` are empty, and the game already calls them. **Repeat** and **Slow** show but do nothing until `speak` is filled in.

## Saving and connecting

On its own, the page remembers best scores and cleared levels in the browser. "Preview: unlock levels" shows only then.
The main game supplies saved progress in `data-kitchen-progress` on the iframe and listens for `kitchen-start`, `kitchen-pay` (after each dish) and `kitchen-finish`.
