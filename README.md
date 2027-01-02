# Aurora Sheet — Curling

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Yang11-0473/makefun-curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Yang11-0473/makefun-curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

Tuesday league, sheet 3. You skip Mill Road (blue handles) against
North End (red) over four ends, eight stones a side, on ice that was
pebbled at six and has been scratched up by an evening of league play.
It runs offline in a browser from static files — no network
requests; the sheet is drawn in code and the sound ships with the
game as a small recorded audio pack (see below). The first
screen asks for a language (English, 中文， 日本語， 한국어, Deutsch,
Français, Español; your browser language is pre-selected, English is
the default), and the whole interface and commentary follow it.

The presentation is a club night, not a stadium show: sponsor boards
for the bakery and the motor shop, a flat scorebar, a results ticker,
commentary in seven languages that talks about weight and the hog line rather
than slogans, and a paper scorecard between ends. Type is kept small
and set like a printed programme; the hierarchy is in the layout.

## Screenshots

| Pick the opposition | Sweeping |
| --- | --- |
| ![Pick the opposition](screenshots/1-mode.jpg) | ![Sweeping](screenshots/2-sweep.jpg) |
| Contact | Scorecard |
| ![Contact](screenshots/3-contact.jpg) | ![Scorecard](screenshots/4-scorecard.jpg) |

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

**The controls adapt to your device.** A coarse pointer (touch) gets
big on-screen buttons; a desktop plays from the keyboard instead,
with the key hints taught inside the first-end coaching card rather
than parked over the ice. Hybrid machines switch with whichever you
use first — touch, mouse or keys. No mode to pick.

### Desktop (keyboard)

Press `ENTER` twice from the language screen — confirm the
pre-selected language, then start the match — and you are on the ice
without touching the mouse (`A`/`D` change the language and the
opposition on those screens). The whole game sits under one hand:
mouse aims, **left-click locks the direction, right-click
cancels** · `SPACE` only charges, and only after that lock ·
`A`/`D` fine-adjust · `W` cycles the shot call (guard → draw →
takeout) · `Shift` taps the turn before delivery and, held while
the stone runs, sweeps · `Esc` pause/settings · `L` language. The coaching card carries the keys while you learn,
and `H` brings them back any time. Arrow keys, `1`/`2`/`3` and
`ENTER` still work as quiet alternatives.

Direction and weight are two deliberate steps: aim with the mouse
(`A`/`D` fine-adjusts, hold to repeat), set the shot call and turn,
then **left-click to lock the line** (a 🔒 marks it; locked means
fixed — right-click unlocks and reopens the call). Only then hold
`SPACE` to charge and release inside the gold band on the weight
meter to deliver; SPACE on an unlocked line does nothing but
remind you to lock first, and a right-click mid-charge cancels
the charge and the lock together, so a stray press never throws. While your stone travels, hold `Shift` to sweep
it farther and straighter — a Shift already held at delivery does
not sweep, so setting the turn can never sweep by accident. The dashed preview is a live physics simulation:
it bends with the chosen turn, marks the first predicted contact, and
shows a ghost stone where yours would rest at the called weight.

### Touch

- **Aim** by dragging on the ice; dragging never throws by accident.
- **Shot call**: tap guard, draw or takeout. The marked band on the
  weight meter is the called weight, and a soft tick sounds as the
  charging weight enters it.
- **Weight**: hold the big **HOLD TO CHARGE** button, release inside
  the gold band to deliver.
- **Turn**: the TURN button switches in-turn (curls left) and
  out-turn (curls right). A turning stone bends more as it slows down.
- **Sweep**: while your stone travels, hold the **HOLD TO SWEEP**
  button. Sweeping makes the stone run farther and straighter.
- On a phone, play in landscape.

Either way: `Esc` opens Settings and pauses (Esc again closes and
resumes; over any other card it just closes the card), `F`
fast-forwards travelling stones, `R` (or the ↻ button, always on
screen) restarts the match, `H` shows the rules, `M` toggles sound,
`L` changes language. Everything else —
sound, spoken commentary, pause, rules, language — lives behind the
single ⚙ Settings button in the corner, along with the house lights:
**Night** (dark boards, the default), **Mint** (pale green wash, deep-teal
type) or **Daylight** (white surround and panels, ink type). The ice and stones
never change; only the furniture around them does.
- **Commentary**: broadcast subtitles in your chosen language react to
  light/heavy deliveries, hog-line danger, sweeping, contact, freezes,
  hit-and-rolls, takeouts, steals, forces and last-stone pressure. `V`
  toggles optional spoken commentary via the browser's built-in
  voices (off by default); `B` toggles crowd reactions — cheers
  kept for takeouts, steals, multi-point ends and the final, a
  gasp only on heavy contact or a stone leaving play. There is
  no crowd murmur bed; between stones the rink is quiet.
- **Sound**: a recorded pack made for the game and supplied with
  it, encoded as Opus in `game/audio/` (about 0.44 MB): a
  12-second opening cut from "Gold at the Finish Line" on the
  cover, the recap theme crossfaded into a seamless loop as the
  match BGM — kept low and ducking while a stone travels, lifted
  a little over replays and the scorecard rather than restarted —
  and a victory stinger when you take an end or the match. Granite slide and brush loops follow the
  stone (brushes pulsed at the 3.5 Hz stroke tempo), collisions
  are tiered light/medium/heavy by impact strength with two
  recorded variants per tier alternating, and the gold-band tick
  (a soft marimba two-note) and score stingers are recorded.
  Effects are the refined v2 pack supplied for the game: softer,
  lower, less mechanical than the first pass. The crowd cheer and
  gasp are real recordings from Freesound, both
  [CC0](https://creativecommons.org/publicdomain/zero/1.0/):
  the cheer is cut from kyles' hockey-arena crowd
  (https://freesound.org/people/kyles/sounds/629884/) and the
  gasp is RadioCounseling's "Crowd gasp"
  (https://freesound.org/people/RadioCounseling/sounds/635110/),
  trimmed and loudness-matched to the pack. The UI click
  stays the original synthesised blip, which sat better. If a
  browser cannot decode Opus, every event falls back to the
  original synthesised sound, so the game is never silent. Heavy hits cut to a slow-motion replay (click or
  `SPACE` to skip).

Eight stones per team per end, teams alternate, and the hammer (last
stone) passes to the team that did not score; a blank end keeps the
hammer. Only the team with the stone closest to the button scores,
one point per stone nearer than the opponent's best.

The North End skip plans with the same physics you face: it simulates
candidate draws, guards and takeouts and picks the shot that leaves
the best position, with a little human wobble.

## Physics

The stone model is tuned against the curling literature rather than
invented. Friction is speed-dependent (μ ∝ v^-½, after Jensen &
Shegelski's measurements and Murata's precision tracking), so a stone
runs freely early and dies quickly at the end instead of gliding to a
uniform stop. Most of the curl arrives in the last third of the run,
in the direction of rotation and only weakly dependent on how fast
the stone is turning — a draw bends about 0.85 m over its run, a
takeout barely at all. Sweeping is kept to measured size: about 8%
less friction at full effort (Sonobe et al., *Sports Engineering*
2024; elite sweeping carries a stone a few feet, not metres), fading
at takeout pace, and it straightens the line by roughly a quarter
(Taylor's full-run sweeping measurements). Brush strokes land either
side of the running band at about 3.5 Hz, the elite sweeping rhythm,
in time with the brush sound. The pebble is patchy — friction varies
slightly from patch to patch, deterministically, so you, the skip's
simulations and the replay all play the same sheet. Granite-on-granite
collisions use a restitution of 0.90.

## Layout

- `game/` — the playable game (Canvas 2D, no network)
  - `audio/` — recorded music and effects (Opus, supplied with the game)
  - `src/config.js` — sheet dimensions, teams, tuning
  - `src/physics.js` — friction, curl, collisions, scoring
  - `src/ai.js` — the North End skip's shot planning
  - `src/render.js` — scratched ice, numbered stones, sponsor boards,
    scorebar, ticker, commentary strap, paper scorecard
  - `src/commentary.js` — commentary corpus (29 events × 7 languages)
  - `src/i18n.js` — interface strings in seven languages
  - `src/audio.js` — recorded pack playback, scene music, synth fallback
  - `src/main.js` — match flow and input
- `main.ts` — entry program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via
  `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game

## Licence

MIT — see `LICENSE`.
