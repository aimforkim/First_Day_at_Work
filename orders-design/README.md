# 분식 주문 받기 (Restaurant level 3) design mockup

Open `index.html` in a browser. This is a playable design. The main game unlocks 초급 after 주방 고급 is cleared.

- `index.html`: level select, How to play, Play and Tip, the shift, pause and the result.
- `screen.js`: the small script that draws the page (same as in `kitchen-design/`).
- `art/`: pixel art at 1x. Show at 3x.

Keep this folder inside the game folder, because it uses the fonts in `../fonts/`.

## Rules in this version (2026-12-30)

- Tap the food and the number, in either order, then 입력 (Enter). Enter checks that one food. Foods can go in any order.
- 취소 (Cancel) clears only the food being entered. Foods already on the list stay.
- 중급 and 고급: after every food is in, pick 매장 or 포장. Then the customer says 카드 or 현금.
- After a mistake, the customer corrects only the part that was wrong. The clock keeps running.
- A shift lasts 60 seconds on 초급 and 90 seconds on 중급 and 고급. Serve 5 customers to clear the level and unlock the next one.
- The player keeps 20% of each paid order. An unfinished order earns nothing.
- The first person lines up after 12 seconds on the same order, then one more every 10 seconds, up to 5. The wait starts again with each customer. A longer line looks angrier but does not cost pay.
- A hint such as "Tap the food" disappears after the player has done that step once.
- Paused has a Tip button. It returns to Paused, and the clock stays stopped.

| | 초급 | 중급 | 고급 |
|---|---|---|---|
| Foods per order | 1 | 1 | 1 or 2 (2 about 60% of the time) |
| 매장 or 포장 | No | Yes | Yes |
| 카드 or 현금 | Yes | Yes | Yes |

Orders are random: food, amount (1 to 4), 매장 or 포장, and 카드 or 현금. Two rules apply. The same food and amount never comes twice in a row, and all three foods come up within the first 4 customers.

Prices are placeholders: 떡볶이 ₩5,000, 김밥 ₩4,000, 라면 ₩4,500.

## Audio

Each customer keeps one voice throughout the order. The scripts in index.html list the lines in file order, starting at 1.wav for each speaker. Replace matching files in both audio/ (Repeat, 1.0×) and slow/ (Slow, 0.75×). Music and effects live in sfx/.

## Saving and connecting

On its own, the page remembers best scores and cleared levels in the browser.
The main game embeds the page in an iframe with saved progress in `data-orders-progress`. The page then sends `orders-start`, `orders-pay` (after each customer, with `pay`, `earned` and `progress`) and `orders-finish`, so the wallet receives the 20% share immediately.
