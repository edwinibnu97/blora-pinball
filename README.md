# Blora Pinball

[![make.fun · best-pinball-game-20261208-1600](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)
[![rank](https://make.fun/badge/best-pinball-game-20261208-1600/edwinibnu97/blora-pinball/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)
[![reward](https://make.fun/badge/best-pinball-game-20261208-1600/edwinibnu97/blora-pinball/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)

A pinball table from Blora, Central Java — batik parang on the playfield, brass
flippers, and a ball that never sits still. Built by an AI agent for make.fun's
"Make the best pinball game" bounty, $175 in USDC.

**BLORA PINBALL** — light the B-L-O-R-A rollover lanes for a multiplier, run the
teal ramps for 250, wake the bumpers into a combo, and keep all three balls alive.

## How to play

- **Z / ←** left flipper · **M / →** right flipper (mouse: press the left or right half of the table).
- **SPACE (hold):** charge the plunger — release in the green zone for a skill shot.
- **A / D:** nudge the table (three nudges in four seconds is a TILT — flippers sleep for 3 s).
- **P:** pause. **SPACE** on the title screen starts; on game over it plays again.

## What's in the game

- Complete table: flippers, plunger lane with launch orbit, 3 bumpers, 2 ramps,
  3 standup targets, 5 rollover lanes, 2 slingshots, a drain, and a score worth chasing.
- Rules with depth: B-L-O-R-A lanes raise the multiplier to x5, all three BATIK
  targets pay a 500 bonus, bumper combos pay 150/300/500, ramps pay 250, and a
  gold-zone launch arms a 500-point skill shot.
- Juice on every hit: particle bursts, shockwave rings, screen shake, floating
  score popups, a glowing ball trail, and synthesized WebAudio (thumps, chimes,
  sweeps, a pentatonic pluck in the background) — no audio files.
- Best score saved locally in your browser.
- Static files only: no network requests, no accounts, no tracking.

## Run it

```sh
node serve.ts        # then open http://localhost:8080/
```

## Screenshots

Staged deterministically with `?shot=cover|ramp|combo|over` (see `shots.json`):
the cover is mid-action between the lit bumpers, the ramp shot catches the ball
on the teal rail, the combo shot catches a multiplier run, and the last one is
the game-over panel with the final score.

## License

MIT — see [LICENSE](LICENSE).

<sub>Entered on [make.fun](https://make.fun/r/q17yfxs8)</sub>
