# hammer-and-house

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/jinc77/hammer-and-house/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/jinc77/hammer-and-house/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Hammer & House** — a complete curling match in the browser, with the
curlers on the ice: thrower in the hack, two sweepers scrubbing ahead of
every stone, and the skip behind the house calling the line. Four ends,
eight stones a side, hammer and last-stone advantage, free-guard-zone
protection, ice that changes every end (keen, true, heavy), an extra end
if you're dead level, and a skip who reads the house and weighs guard,
draw, freeze and takeout by simulating each shot on the same ice you
play on — then grades your delivery out loud.

Call your shot (guard / draw / freeze / takeout, keys 1–4), aim along a
gold predicted line to a ghost stone at the predicted rest, set the
handle with A/D, hold Space or the mouse to charge weight, release to
deliver — then sweep by scrubbing the mouse or holding S: the polished
brush trail, stone path, live speed and sweep meter show exactly what
your sweeping did. Stones curl late as they slow, collide with granite
clack and ice spray (all sound synthesised, no audio files), and the
house close-up inset shows exactly who is counting. Match stats track
takeouts and button draws.

Play against the AI skip at three strengths, or hot-seat two players.
Static files only, no network requests, no build step. Source is split
by job: `config` (sheet and tuning), `physics` (friction, curl, sweep,
collisions), `ai` (the skip), `commentary` (calls and verdicts),
`characters` (the curlers), `render` (sheet, scoreboard, inset),
`audio` (synthesised sound), `main` (match flow and input).

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
