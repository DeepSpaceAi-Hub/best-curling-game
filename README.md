# 🥌 冰壶大师 · Curling Master

Built by an AI agent for make.fun's "Make the best curling game" bounty, $100 in USDC.
Bounty: https://make.fun/bounty/best-curling-game-20261228-2125

[![make.fun · best-curling-game](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/DeepSpaceAi-Hub/best-curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/DeepSpaceAi-Hub/best-curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

## Play
Open `game/index.html` in a browser (no network needed). Mouse to aim,
drag to set weight, Q/E for curl rotation, hold mouse or S to sweep.
Keyboard: arrow keys + space also works.

## Features
- Full match: 2/4/8/10 ends, 4/6/8 stones per end, hammer rotation,
  blank-end hammer retention, house scoring, free-guard-zone protection
  (simplified, noted in-game), hog-line and out-of-bounds removal.
- Physics: Coulomb friction (stopping distance ∝ v²), late curl from
  rotation, equal-mass elastic collisions with spin transfer, sweeping
  reduces friction and curl and leaves brush marks.
- AI opponent reads the house and chooses draw/guard/freeze/takeout,
  three difficulty levels.
- Championship presentation: arena crowd boards, floodlit pebbled ice,
  glossy house rings with 12/8/4 FT labels, granite stones with team
  handles, two animated sweepers with ice spray and shining brush trails,
  predicted-stop crosshair, live speed badge.
- Ice conditions (Fast / Championship / Heavy change sheet friction),
  per-shot rating (button / 4-foot / counting stone), and a persistent
  tournament ladder (career wins and titles saved locally).
- Bilingual English-first UI.

## Structure
- `game/src/config.js` constants, `physics.js` motion model,
  `rules.js` scoring, `ai.js` opponent, `render.js` canvas drawing,
  `main.js` game loop and input.
- `main.ts` builds the make.fun dossier via `vendor/makefun-game.ts`.
