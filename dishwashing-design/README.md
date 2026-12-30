# 설거지 (Restaurant level 1) design mockup

Open `index.html` in a browser for standalone play. The main game embeds this prototype under Restaurant and saves progress and completed shift pay in the main game save.

- `index.html`: start screen, How to play, the shift, and the result.
- `screen.js`: the small script that draws the page.
- `art/`: pixel art at 1x.

Keep this folder inside the game folder, because it uses the fonts in `../fonts/`.
Standalone play is silent and resets best pay and cleared levels on reload. Launch Dishwashing from the main game for saved progress, music, effects and Korean dialogue.

## Rules in this version (2026-12-27)

- Tap a sink to send the falling dish there. Swipe up on a full sink to empty it.
- A sink is full at 8 dishes.
- Pay starts at ₩0. Each emptied sink earns ₩2,000. Each broken dish costs ₩300, and pay never goes below ₩0.
- A shift lasts 60 seconds, then up to 3 more seconds to empty a full sink.
- Pass line: ₩7,000 (whether to lower it is still open).
- Clearing a level unlocks the next one.

| | 초급 | 중급 | 고급 |
|---|---|---|---|
| Sinks | 2 | 3 | 4 (2x2) |
| Seconds between dishes | 2.0 to 1.4 | 1.5 to 1.1 | 1.2 to 0.8 |
