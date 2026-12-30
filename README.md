# First Day asset pack

Start with SCOPE.md. It is the authority; the other folders hold the files it names.

- art/ : pixel art at 1x. Show at 3x with `image-rendering: pixelated`.
  - store-background.png is 130 x 282 (counter included).
  - people-slot0..5.png are 6 x 6 sheets. Rows = characters 0-5. Columns = moods 0-5.
    people.json gives each sheet's cell size and the 1x position of the cell on the screen.
    Slot 0 is the customer at the counter; slot 5 is the back of the line. Draw slot 5 first, slot 0 last.
  - lunchbox.png goes at (37, 148), over slot 0.
  - boss-*.png go at (0, 106), over everyone.
  - item-*.png are the eight objects.
- data/ : phrases.json and config.json, ready to import.
- fonts/ : Galmuri, SIL Open Font License. Keep LICENSE.txt with the fonts.
- reference/ : screenshots of the approved design.

The 48 Korean voice clips in `public/audio/` follow the file names in `data/phrases.json`.
The original 30 clips are unchanged. The 18 new clips are AI-generated with
[Supertonic 3](https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE).
Customer lines p25–p40 repeat F4, M1, F5, M2 in that order for each level.
Boss lines b07 and b08 use F1. Playback needs no speech API or model download.

## Run First Day

Use Node.js 22.23 or newer. From this folder run

```sh
npm ci
npm run dev -- --host 0.0.0.0
```

Open Vite's Local address on the computer or its Network address on a phone connected to the same Wi-Fi. Play in portrait.

Start at Home with ₩32,100. Tap a bill to pay it. Due dates are informational. Choose **Go to work → Restaurant → Dishwashing → Beginner** to earn more. Tap the matching sink, then swipe up when it fills. Dishwashing pays at the end of a completed shift. Clear 설거지 고급 to unlock **식당 Lv. 2 → 주방**. Kitchen dishes pay into the wallet as soon as they are finished, even if you leave the shift early. Tap a kitchen Tip card to hear its Korean pronunciation.

Dishwashing starts music, effects and Korean voices by default on all three difficulties. Use device volume to adjust playback. The boss speaks at the start and every 15 seconds during the shift. Emptying a full sink plays the player's “나갑니다!” line. Music and effects soften during speech. The files in `public/dish-sfx/` include the recorded boss lines, a Supertonic 3 player voice, and music and effects generated with Sound.

The browser saves the wallet, paid bills and game progress locally. The convenience store and both secret workplaces are locked. Existing convenience store scores are preserved.

## Test and build

```sh
npm test
npm run build
npm run preview -- --host 0.0.0.0 --port 4173
```

The build in `dist/` can be served by any static web host. Open the printed Network address on your phone. Use HTTP or HTTPS so the browser can load the JavaScript module. The preview server needs to stay running for local-network access. Append `?debug=1` to see the expected tap, elapsed time and arrival countdown, or jump to the last 30 seconds.

The separate `step-2/` build preserves the first playable checkpoint. To serve it, run

```sh
npm run preview -- --outDir step-2 --host 0.0.0.0 --port 4174
```

## Prototype choices

The shift lasts two minutes. When the clock reaches 1:00, customers start arriving every three seconds. Spoken lines are Korean and in-shift subtitles are English.

- Korean MP3s are preloaded and played through a single native audio player, starting directly from the shift-start tap. If playback is blocked, Repeat retries the line. A missing clip falls back to the device’s Korean voice. When neither is available, the game shows the English translation automatically, starts the answer timer, and waives the subtitle fee. Automatic subtitles are neutral for review and combo scoring. Manually requested subtitles count as a missed line for review.
- Walked out includes customers who lose patience and arrivals who find five people waiting. A missed boss request resets the combo.
- Quit ends the shift and opens Results with the pay already earned. A shift below the first pay threshold earns zero stars.
- The browser stores best pay, play count, tutorial completion and missed-line practice. If storage is blocked, the same session can still be played and replayed.
