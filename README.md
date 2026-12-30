# Aurora Sheet — Curling

A complete, original curling game that plays offline in a desktop browser
from static files. Four ends against the Crimson skip: draw, guard, take
out, and sweep your stone home under the northern lights.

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
  - `src/render.js` — rink, stones, brush trails, scoreboard
  - `src/audio.js` — synthesised rink sound
  - `src/main.js` — match flow and input
- `main.ts` — entry program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game

## Licence

MIT — see `LICENSE`.
