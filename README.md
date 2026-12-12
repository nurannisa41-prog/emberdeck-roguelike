# EMBERDECK — spend energy · read intents · climb 3 acts

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounties/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/nurannisa41-prog/emberdeck-roguelike/rank.svg)](https://make.fun/bounties/best-roguelike-deckbuilder-game-20261212-1600/leaderboard)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/nurannisa41-prog/emberdeck-roguelike/reward.svg)](https://make.fun/bounties/best-roguelike-deckbuilder-game-20261212-1600)

A seeded roguelike deckbuilder in plain static files: no build step, no
network, no dependencies. Climb a branching map through **3 acts** — fights,
elites, shops, rests, and events crowned by a boss each act. Every enemy
telegraphs its next move as a quantified **intent pill** (ATK / BLK / STR /
hex) before you act, so each turn is a plan: spend **3 energy** on a hand of
5 cards, block what you cannot kill, and build the deck one pick-1-of-3
reward at a time. Shop removal thins the deck, rests heal or upgrade, and
permadeath ends the run with seed, floor, and cause on the results frame.

## Play

```sh
node serve.ts          # then open http://localhost:8080
```

- **Click a room** on the map to take that road
- **Click a card**, then **click an enemy** for attacks; skills play at once
- **END TURN** button or **E** — enemies then execute their shown intents
- **1–9** select a card · **H** help · **N** new seed · **R** replay seed
- `?seed=N` fixes the run seed; the seed is always shown on screen
- Best score and runs played are kept in `localStorage`

Score = 100 per floor + 25 per kill + 10 per card added + 1 per gold kept
+ 2 per HP left + 500 victory bonus. The results frame prints every line.

## How it works

- `game/src/cards.js` — 24 cards as data (starter 10, reward pool 14 across
  rarities), priced on 1 energy ≈ 6 damage / 5 block; upgrades add ~50%.
- `game/src/combat.js` — zones (draw/hand/discard/exhaust/limbo) with unique
  card instance ids, one effect interpreter, depth-capped triggers,
  validate-before-pay illegal-play rejection.
- `game/src/enemies.js` — 8 regulars, 2 elites, 3 bosses, intent cycles
  chosen before the player acts and executed exactly as displayed.
- `game/src/map.js` — branching room map per act, guaranteed start-to-boss
  path with no orphan rooms.
- `game/src/run.js` — run state machine (map/combat/reward/shop/rest/event),
  rewards, economy, and the greedy bot the balance tests drive.
- `game/src/random.js` — one master seed, independent streams per concern
  (shuffle / map / rewards / enemies / events).
- `game/src/render.js` — canvas stage at 1280×800 (the 256×160 thumbnail
  ratio): player left, large enemies right with intent pills, fanned hand,
  numbered energy/HP/block, no text below 18px.
- `game/src/shots.js` — `?shot=start|play|climax|end&seed=N` stages
  deterministic screenshot scenes by playing the real rules forward.

## Verify

```sh
node tests/run-tests.mjs      # 10 independent tests (zone invariant,
                              # shuffle chi-square, determinism, bot runs…)
node tests/capture-shots.mjs  # recapture screenshots/ in headless Chromium
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build dossier.json
```

`main.ts` is the make.fun entry program: it copies `game/` and
`screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes
`dossier.json` with the vendored library in `vendor/makefun-game.ts`.
