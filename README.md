# Close Up

A hot-seat picture guessing game. Everyone sees an extreme close-up of a
picture and takes a turn to guess. If nobody gets it, the picture zooms out and
everyone guesses again. Faster guesses score more (6 points at the first
close-up, down to 1 for the full picture).

## Play

Double-click `index.html` (Chrome or Edge). No install or server needed.

- **Demo pack**: 200 emoji pictures, drawn as vectors so they stay sharp at any zoom.
- **My photos**: add your own under *Add or edit my photos*. They're stored in
  this browser only. Put the adder's name in *Added by* and they sit out that
  picture.
- A guess marked wrong that the group thinks is fine? Press **That counts ✓**.
- A game in progress is saved; reopen the page and press *Resume last game*.
- **On phones and tablets** the game uses its own on-screen keyboard, so the
  device keyboard never pops up and covers the picture. Switch it off under
  *Players → On-screen keyboard* if you prefer the normal keyboard.

## Code

| File | What it does |
| --- | --- |
| `js/logic.js` | Pure game rules: `createGame()` and `applyMove(state, move)`. No DOM. |
| `js/answers.js` | Forgiving answer matching (typos, plurals, "a", spacing), without mixing up real lookalike words like parrot/carrot. |
| `js/pictures.js` | Demo pack, photo storage (IndexedDB), choosing the first close-up spot. |
| `js/viewer.js` | Canvas drawing and the zoom-out animation. |
| `js/app.js` | Screens and wiring clicks to moves. |

Tuning: `ZOOM_LEVELS` and `POINTS` at the top of `js/logic.js`.

Because the whole game is a JSON state changed only by moves
(`guess`, `pass`, `overrule`, `nextRound`), online multiplayer later just means
sending those moves between players.
