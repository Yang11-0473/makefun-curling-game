# Aurora Sheet — Curling

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Yang11-0473/makefun-curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Yang11-0473/makefun-curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

Tuesday league, sheet 3. You skip Mill Road (blue handles) against
North End (red) over four ends, eight stones a side, on ice that was
pebbled at six and has been scratched up by an evening of league play.
It runs offline in a browser from static files — no assets, no
network requests, everything drawn and synthesised in code. The first
screen asks for a language (English, 中文， 日本語， 한국어, Deutsch,
Français, Español; your browser language is pre-selected, English is
the default), and the whole interface and commentary follow it.

The presentation is a club night, not a stadium show: sponsor boards
for the bakery and the motor shop, a flat scorebar, a results ticker,
bilingual commentary that talks about weight and the hog line rather
than slogans, and a paper scorecard between ends. Type is kept small
and set like a printed programme; the hierarchy is in the layout.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
python3 -m http.server 8080 --directory game
# then visit http://localhost:8080
```

## How to play

Pick a language, then the opposition on the fixture card — **First
Season**, **Club Night** or **Thursday Skip** — and press **Play the
match**. **Rules & how to play** on the card explains scoring, the
hammer, guards and the hog line in full. The setting only changes how
precisely the North End skip executes; the ice is the same for both
teams at every level. Your first end is coached step by step
(aim → weight → sweep), with situational hints after that.

- **Aim** by dragging on the ice (mouse or finger); fine-adjust with
  `A`/`D` or the arrow keys. The dashed preview is a live physics
  simulation: it bends with the chosen turn, marks the first predicted
  contact, and shows a ghost stone where yours would rest at the called
  weight. Dragging never throws by accident.
- **Shot call**: `1` guard, `2` draw, `3` takeout (or click the
  buttons). The marked band on the weight meter is the called weight,
  and a soft tick sounds as the charging weight enters it.
- **Weight**: hold the big **HOLD TO CHARGE** button (or `SPACE`),
  release inside the gold band to deliver.
- **Turn**: the TURN button, or `Q` in-turn (curls left) / `E` out-turn
  (curls right). A turning stone bends more as it slows down.
- **Sweep**: while your stone travels, hold the **HOLD TO SWEEP**
  button (or `S`, or wiggle the mouse). Sweeping makes the stone run
  farther and straighter.
- `F` fast-forwards travelling stones, `P` pauses, `R` restarts the
  match, `H` shows the rules, `M` toggles sound, `L` changes language.
  The corner icons do the same by touch. On a phone, play in landscape.
- **Commentary**: broadcast subtitles in your chosen language react to
  light/heavy deliveries, hog-line danger, sweeping, contact, freezes,
  hit-and-rolls, takeouts, steals, forces and last-stone pressure. `V`
  toggles optional spoken commentary via the browser's built-in
  voices (off by default); `B` toggles the rink ambience — murmur
  from the warm room, a hush for deliveries, applause for points, all
  synthesised. Heavy hits cut to a slow-motion replay (click or
  `SPACE` to skip).

Eight stones per team per end, teams alternate, and the hammer (last
stone) passes to the team that did not score; a blank end keeps the
hammer. Only the team with the stone closest to the button scores,
one point per stone nearer than the opponent's best.

The North End skip plans with the same physics you face: it simulates
candidate draws, guards and takeouts and picks the shot that leaves
the best position, with a little human wobble.

## Layout

- `game/` — the playable game (Canvas 2D, no assets, no network)
  - `src/config.js` — sheet dimensions, teams, tuning
  - `src/physics.js` — friction, curl, collisions, scoring
  - `src/ai.js` — the North End skip's shot planning
  - `src/render.js` — scratched ice, numbered stones, sponsor boards,
    scorebar, ticker, commentary strap, paper scorecard
  - `src/commentary.js` — commentary corpus (29 events × 7 languages)
  - `src/i18n.js` — interface strings in seven languages
  - `src/audio.js` — synthesised rink sound and crowd
  - `src/main.js` — match flow and input
- `main.ts` — entry program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via
  `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game

## Licence

MIT — see `LICENSE`.
