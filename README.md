# Aurora Sheet — Curling

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Yang11-0473/makefun-curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Yang11-0473/makefun-curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete, original curling game that plays offline in a desktop browser
from static files, presented as a full television broadcast: studio open
with a matchup card, LIVE scorebug, rolling results ticker, bilingual
play-by-play commentary on a lower-third strap, a director's camera that
pushes in on the house, slow-motion replays of heavy hits, and a
synthesised arena crowd that hushes for deliveries and roars for points.
Four ends against the Crimson skip: draw, guard, take out, and sweep
your stone home under the northern lights.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
python3 -m http.server 8080 --directory game
# then visit http://localhost:8080
```

## How to play

Pick a difficulty on the menu — **Rookie**, **Club** or **Pro Skip** —
then press **PLAY MATCH**. Difficulty only changes how precisely the
Crimson skip executes its plans; the ice physics are identical for both
teams at every level. Your first end is guided by on-screen prompts.

- **Aim** with the mouse; fine-adjust with `A`/`D` or the arrow keys. The
  dashed preview is a live physics simulation: it bends with the chosen
  turn, marks the first predicted contact, and shows a ghost stone where
  yours would come to rest at the called weight.
- **Shot call**: `1` guard, `2` draw, `3` takeout (or click the buttons).
  The gold band on the weight meter marks the called weight, and a soft
  tick sounds as the charging weight enters it.
- **Weight**: hold `SPACE` or the mouse button to charge, release to deliver.
- **Turn**: `Q` in-turn (curls left), `E` out-turn (curls right). A turning
  stone bends more as it slows down.
- **Sweep**: while your stone travels, wiggle the mouse side to side or
  hold `S`. Sweeping makes the stone run farther and straighter; the
  gauge under the weight meter shows your sweep strength live.
- `F` fast-forwards travelling stones, `P` pauses, `R` restarts the
  match, `H` shows help, `M` toggles sound. The corner icons do the
  same with the mouse.
- **Broadcast booth**: commentary subtitles (English play-by-play with
  Chinese captions) react to deliveries, sweeping, contact, takeouts and
  scoring. `V` toggles optional spoken commentary via the browser's
  built-in voices (off by default); `B` toggles the crowd ambience —
  arena murmur, delivery hush, gasps and applause, all synthesised.
  Heavy hits cut to a slow-motion replay (click or `SPACE` to skip).

Eight stones per team per end, teams alternate, and the hammer (last
stone) passes to the team that did not score; a blank end keeps the
hammer. Only the team with the stone closest to the button scores, one
point per stone nearer than the opponent's best.

The Crimson skip plans with the same physics you face: it simulates
candidate draws, guards and takeouts and picks the shot that leaves the
best position, with a little human wobble.

## Layout

- `game/` — the playable game (Canvas 2D, no assets, no network requests)
  - `src/config.js` — sheet dimensions, teams, tuning
  - `src/physics.js` — friction, curl, collisions, scoring
  - `src/ai.js` — the Crimson skip's shot planning
  - `src/render.js` — rink, stones, brush trails, broadcast package
    (scorebug, ticker, lower-third, replay wipe, director camera)
  - `src/commentary.js` — bilingual commentary line library and booth
  - `src/audio.js` — synthesised rink sound and arena crowd
  - `src/main.js` — match flow and input
- `main.ts` — entry program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game

## Licence

MIT — see `LICENSE`.
