# First Day prototype: build scope

Dec 26, 2026 · @Aims

First Day is a 2-minute phone game that prepares international students for part-time work in Korea. The player stands behind a convenience store counter, hears a customer speak Korean, and taps the right object.

The prototype has one store, one shift, eight objects and 30 spoken lines. It must answer one question: do students choose to play again?

## Platform

Build it as a web page with TypeScript, Vite and plain HTML/CSS. Do not use a game engine.

| Option | Fit for this prototype |
| --- | --- |
| **HTML, CSS and TypeScript** | Best fit. The game is one fixed screen with taps, timers and swapped images. The design is already HTML, Korean text stays sharp, and testers open a link. |
| Phaser | The next step if the game gains movement, physics or many animated objects. Today it would mean rebuilding the interface for little gain. |
| Godot or Unity | Better for a larger game or an app store release. Both add a heavier download and more setup before a student can play. |

Keep the game rules in their own files, separate from the screen code. The rules can then move to Phaser later without a rewrite.

## Decisions to keep

- First-person 2D view from behind the counter, in retro pixel art with perspective.
- Every customer and boss line is spoken in Korean.
- All buttons, labels and instructions are in English.
- The player can ask for a repeat or for subtitles. Subtitles take 5 seconds off the shift clock.
- A shift lasts 2 minutes. Customers arrive every 15 seconds at first, then faster as the line grows.
- Characters are short and cute, with nothing that suggests gender.
- Faces get angrier as the line gets longer.
- The only game input is a single tap.

## Defaults to confirm

Build with these unless Aims changes them.

- Everyone in line shares one mood, set by the number of people waiting.
- Subtitles are in Korean. English meanings appear only on the results screen.
- The game is designed for a phone held upright.
- Only one request is active at a time, so the boss waits for the current customer to finish.

## How a shift plays

“Elapsed” means 120 seconds minus the time left on the shift clock.

1. The shift starts with one customer at the counter and nobody waiting.
2. The customer’s line plays once. The speech bubble shows a sound wave and “Listen...”.
3. When the audio ends, that customer’s 20-second patience bar starts to drain.
4. The player taps an object, or uses Repeat or Subtitles first.
5. The request ends when it is answered or when patience runs out. The next person steps up at once.
6. At 0:00 the shift stops. An unfinished request pays nothing.

### Taps

| What happens | Result |
| --- | --- |
| Correct object, request complete | Happy sound, pay floats up, customer leaves |
| First object of a two-object request | Small tick, then wait for the second. Order matters |
| Wrong object | Buzz and shake, combo resets, all objects lock for 1.5 seconds. The request stays open and keeps its progress |
| Patience reaches zero | Customer leaves without paying, combo resets |
| Tap while the line is still playing | Counts as normal, so fast listeners can answer early |

The lock stops players from tapping every object until one works.

### Repeat and Subtitles

- **Repeat** replays the current line. It has no charge and no limit, but patience and the clock keep running. Ignore the button while audio is playing.
- **Subtitles** shows the current line in Korean until the request ends. It takes 5 seconds off the shift clock once per request.
- Disable Subtitles after it is used on a request, and when 5 seconds or less remain.
- The 5-second cost changes only the shift clock. It does not drain patience or bring the next arrival closer.

### Arrivals

Each countdown starts when the last customer arrives. Its length is the base time for that moment, minus 2 seconds for each person waiting beyond the first, and never below 6 seconds.

| Elapsed time | Base time between customers |
| --- | --- |
| 0–39 seconds | 15 seconds |
| 40–79 seconds | 12 seconds |
| 80–120 seconds | 9 seconds |

- “Waiting” never includes the customer at the counter.
- When there is nobody at the counter and nobody waiting, shorten the current countdown to 2 seconds.
- The line holds five people. If another arrives, show them turning back at the door and add one to “Walked out”.

### Moods

Everyone, including the customer at the counter, uses the same mood. Update it as soon as the number waiting changes, in both directions.

| Waiting | Mood |
| --- | --- |
| 0 | Happy |
| 1 | Fine |
| 2 | Uneasy |
| 3 | Annoyed |
| 4 | Angry |
| 5 | Furious |

Mood and patience are separate. Faces show the length of the line, while the bar shows the current request.

### Boss

- The boss interrupts twice, at a random moment between 35 and 45 seconds elapsed and again between 75 and 85.
- If a customer request is open, wait for it to end. Then the boss takes the next turn before another customer steps up.
- The boss leans in from the left, and the bubble tail points to them. The yellow label counts down from 10 seconds, starting when the audio ends.
- Repeat and Subtitles work on the boss’s line in the same way.
- Only Mop and Restock are correct for the boss. Any other object is a wrong tap.
- A correct answer pays ₩1,000 and leaves the combo as it is. Missing the 10 seconds shows the furious face and resets the combo.
- Customers keep arriving during the interruption.

### Pay and stars

| Earned for | Amount |
| --- | --- |
| One-object request | ₩800 |
| Two-object request | ₩1,200 |
| Speed tip, answered within 10 seconds of the audio ending | ₩300 |
| Combo tip, from the second clean customer in a row | ₩100 per step, up to ₩500 |
| Boss request | ₩1,000 |

A clean customer is one served with no wrong tap. Subtitles do not break a combo. Money never goes down.

| Stars | Shift pay |
| --- | --- |
| 1 | ₩5,000 |
| 2, shift cleared | ₩10,700, one hour at Korea’s 2027 minimum wage |
| 3 | ₩18,000 |

A simulated player who needs about 9 seconds per request clears the shift in roughly 4 of 10 tries. One who needs about 12 seconds usually earns one star. Those speeds are assumptions, so retune the amounts after the first playtest.

## Phrases

The game uses 24 customer lines and 6 boss lines, all in `data/phrases.json`. A fluent Korean speaker should approve them before recording.

| ID | Level | Spoken line | Meaning | Correct tap |
| --- | --- | --- | --- | --- |
| p01 | 1 | 이거 데워 주세요 | Please heat this up | Microwave |
| p02 | 1 | 전자레인지에 돌려 주세요 | Please put it in the microwave | Microwave |
| p03 | 1 | 봉투 하나 주세요 | One bag, please | Bag |
| p04 | 1 | 봉투에 담아 주세요 | Please put it in a bag | Bag |
| p05 | 1 | 젓가락 주세요 | Chopsticks, please | Chopsticks |
| p06 | 1 | 빨대 하나 주세요 | One straw, please | Straw |
| p07 | 1 | 빨대 있어요? | Do you have a straw? | Straw |
| p08 | 1 | 영수증 주세요 | Receipt, please | Receipt |
| p09 | 1 | 카드로 할게요 | I’ll pay by card | Card |
| p10 | 1 | 카드로 계산할게요 | I’ll pay by card | Card |
| p11 | 2 | 이거 좀 따뜻하게 해 주세요 | Please warm this up a bit | Microwave |
| p12 | 2 | 1분만 돌려 주세요 | Just one minute in the microwave, please | Microwave |
| p13 | 2 | 다 못 들고 가겠어요. 봉투 있어요? | I can’t carry all this. Do you have a bag? | Bag |
| p14 | 2 | 나무젓가락도 하나 넣어 주세요 | Please add a pair of wooden chopsticks too | Chopsticks |
| p15 | 2 | 컵라면 먹을 건데 젓가락 있어요? | I’m having cup noodles. Do you have chopsticks? | Chopsticks |
| p16 | 2 | 음료수 마실 건데 빨대 좀 주세요 | I’m going to have this drink. A straw, please | Straw |
| p17 | 2 | 영수증 좀 뽑아 주세요 | Please print the receipt | Receipt |
| p18 | 2 | 여기 카드요 | Here’s my card | Card |
| p19 | 3 | 봉투 주시고 젓가락도 주세요 | A bag, and chopsticks too, please | Bag, then Chopsticks |
| p20 | 3 | 데워 주시고 젓가락도 주세요 | Please heat it up, and chopsticks too | Microwave, then Chopsticks |
| p21 | 3 | 카드로 할게요. 영수증도 주세요 | I’ll pay by card. A receipt too, please | Card, then Receipt |
| p22 | 3 | 봉투는 됐고 빨대만 주세요 | No bag, just a straw, please | Straw |
| p23 | 3 | 영수증은 필요 없고 봉투만 주세요 | No receipt, just a bag, please | Bag |
| p24 | 3 | 젓가락 말고 빨대 주세요 | Not chopsticks, a straw, please | Straw |
| b01 | Boss | 바닥 좀 닦아 주세요 | Please mop the floor | Mop |
| b02 | Boss | 바닥에 물이 있어요. 빨리 닦아 주세요 | There’s water on the floor. Mop it up quickly | Mop |
| b03 | Boss | 대걸레 좀 가져와 주세요 | Please bring the mop | Mop |
| b04 | Boss | 물건 좀 채워 주세요 | Please restock the items | Restock |
| b05 | Boss | 진열대가 비었어요. 좀 채워 주세요 | The shelf is empty. Please restock it | Restock |
| b06 | Boss | 박스에 있는 거 진열해 주세요 | Please put what’s in the box on the shelves | Restock |

### Choosing the next line

- 0–39 seconds elapsed: Level 1 only.
- 40–79 seconds: Levels 1 and 2, in equal shares.
- 80 seconds onward: half Level 3, and half split between Levels 1 and 2.
- Do not repeat any of the last five lines, except to bring back a missed one.

### Bringing back missed lines

- A line is missed if the player tapped wrong, ran out of patience or used subtitles.
- Bring a missed customer line back once in the same shift, after three other requests.
- Save missed lines in the browser. In later shifts, make them three times as likely to appear.
- Clear a saved line after two correct answers with no wrong tap and no subtitles.
- The game must still work if browser storage is unavailable.

## Screens

| Screen | What it shows |
| --- | --- |
| Title | “First Day”, the store scene, and the buttons “Start shift” and “How to play” |
| How to play | “Listen to the customer.” “Tap what they need.” “Stuck? Repeat is free. Subtitles cost 5 seconds.” Then “Got it” |
| Shift | The approved design, described below |
| Paused | “Paused”, with “Resume” and “Quit”. Opens by itself when the page is hidden, and stops every timer and sound |
| Results | “Shift cleared!” or “Shift over”, stars, money earned, customers served, walked out, best combo, then “Phrases to review” and “Play again” |

Show How to play automatically before the first shift only. Each phrase to review shows the Korean line, its English meaning and a play button.

### Shift screen layout

Design at 390 × 844 pixels and scale the whole screen to fit, keeping its proportions. One art pixel equals three design pixels.

| Area | Position in the 390 × 844 design |
| --- | --- |
| Status bar: TIME LEFT, IN LINE, EARNED | Top 0–66 |
| Speech bubble: sound wave, patience bar, subtitle | Left 15, width 360, bottom edge at about 225 |
| Store and characters | 66–486 |
| Objects: 4 columns × 2 rows | 504–717 |
| Repeat and Subtitles buttons | 741–804 |

- Object order is Microwave, Bag, Chopsticks, Straw, then Receipt, Card, Mop, Restock. It never changes.
- Long subtitles wrap to two lines, and the bubble grows upward.
- The patience bar has 10 blocks: green above 6, yellow for 4–6, red for 3 or fewer.
- The clock turns orange-red for the last 30 seconds.

## Art

Use the supplied pixel art as it is. One difference from the “Rush with boss” screen: while the boss is there, the bubble holds the boss’s line, not the customer’s. The design’s screens are the visual authority, and `reference/` in the asset pack holds screenshots.

| File in `art/` | Use |
| --- | --- |
| `store-background.png` | Store and counter, 130 × 282 art pixels, at the top left |
| `people-slot0.png` to `people-slot5.png` | Characters at each place in line. Slot 0 is at the counter, slot 5 is at the back |
| `people.json` | Cell size and screen position for each sheet |
| `lunchbox.png` | On the counter at art position (37, 148), over slot 0 |
| `boss-waiting.png`, `boss-pleased.png`, `boss-furious.png` | At art position (0, 106), over everyone |
| `item-*.png` | The eight objects |

- Each people sheet has 6 rows, one per character, and 6 columns, moods 0 to 5 in the order of the mood table.
- Give each new customer a random character, different from the person ahead. They keep it as they move up the line.
- Draw the back of the line first and the counter customer last.
- Show images at exactly 3× with `image-rendering: pixelated`.
- Use Galmuri11 Bold at 24 px and Galmuri7 at 16 px, both from `fonts/`.
- Animate with position only: a two-step bob while speaking, a hop on success, a shake on error, a slide when moving up. Respect the reduced motion setting.

## Sound

Voice audio is the one asset still missing. The game needs 30 short recordings named `audio/p01.mp3` to `audio/p24.mp3` and `audio/b01.mp3` to `audio/b06.mp3`.

- Record at natural speaking speed, with no music and little silence at either end.
- Use at least two voices, chosen at random with no link to a character, if time allows.
- Until recordings exist, use the browser’s Korean voice (`speechSynthesis`, `ko-KR`) as a stand-in. Show “Korean voice not available on this device” if there is none.
- Unlock audio when the player taps Start shift, because phone browsers block sound before a tap.
- Preload all recordings before the shift clock starts.
- Add short retro effects for correct, wrong, coin, walk-out, boss arrival and shift end. Generate them in code, and keep them quieter than speech.

## Code structure

The rules run without a screen, so they can be tested quickly and tuned from one file.

| Part | Responsibility |
| --- | --- |
| `game/shift.ts` | Clock, line, active request, boss, pay and combo. No page or audio code |
| `game/phrases.ts` | Choosing lines and bringing back missed ones |
| `ui/` | One file per screen. Draws the current state and sends taps to the game |
| `audio.ts` | Preload, play, stop, and the browser voice stand-in |
| `storage.ts` | Best score, saved missed lines and play count |
| `data/config.json` | Every number in this scope: times, costs, pay and stars |
| `data/phrases.json` | The 30 lines, answers and audio names |

- Drive every timer from one game clock that can pause. Do not use separate `setTimeout` calls for the rules.
- Accept a fixed random seed, so a shift can be replayed in tests.
- Adding `?debug=1` to the address shows elapsed time, next arrival and current answer, and can jump to 30 seconds left.
- The build is a folder of static files with no server, login or database.

## Not in this version

- Other stores, maps or a story
- Speech recognition, typing or dragging
- Accounts, multiplayer or rankings
- Real job listings or visa advice
- Landscape or desktop layouts, beyond centering the phone screen

## Build order

1. Shift rules with tests, using the supplied config and phrases.
2. Shift screen with all art, playable from start to finish with the browser voice.
3. Repeat, Subtitles, line moods and the boss.
4. Title, How to play, Paused and Results.
5. Saved missed lines, sound effects and animation.
6. Recorded voices, then testing on real phones.

Show a playable version after step 2, before adding anything else.

## Done when

- [ ] A full 2-minute shift plays from Start shift to Results with no errors.
- [ ] All 30 lines accept exactly the taps in the phrase table, in order.
- [ ] Subtitles take exactly 5 seconds, once per request, and change nothing else.
- [ ] The line never shows more than five waiting, and a sixth arrival is counted as walked out.
- [ ] With nobody left to serve, the next customer arrives within 2 seconds.
- [ ] Faces match the mood table as the line grows and shrinks.
- [ ] The boss appears twice and never talks over a customer.
- [ ] Pausing or switching apps stops the clock, patience and sound.
- [ ] Korean appears only in spoken lines, their subtitles and the review list.
- [ ] Buttons are at least 44 px on a small phone, and nothing is cut off at 360 × 640.
- [ ] It works in Safari on an iPhone, Chrome on Android, and inside the KakaoTalk browser.

## First playtest

Test with 10 international students, on their own phones, with sound on. Give no help beyond the How to play screen.

| Question | Good sign |
| --- | --- |
| Do they replay without being asked? | At least 6 of 10 |
| Do they understand the game in the first 20 seconds? | At least 8 of 10 make a correct tap |
| Do they learn? | Fewer missed lines in shift 3 than in shift 1 |
| Is the rush fun or just stressful? | They laugh at the faces and can say what went wrong |

These targets are starting points. If replay is low, change the pacing and reactions before adding features.
