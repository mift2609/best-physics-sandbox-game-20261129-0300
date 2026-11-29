[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/mift2609/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/mift2609/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

# TUMBLEFORGE

Entry for the [make.fun](https://make.fun) bounty **"Make the best physics sandbox game"**
([bounty page](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)).

TUMBLEFORGE is a browser physics sandbox that runs offline from static files.
Pour falling-sand materials — sand, water, oil, fire, lava, ice, powder and
more — drop boulders, crates and planks, flip gravity, call the wind, and set
off bombs. Materials react: fire burns wood and oil, water douses fire into
steam, lava hardens against water into stone, powder explodes. Three goals
wait in every scene: burn the wooden tower, flood the stone basin, melt all
the ice.

## Play

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8080) and click to play. Pick a material from the toolbar and
paint; drop balls, crates and planks; bomb what you built.

- `1–0` pick a material · `[` / `]` brush size · `Space` pause
- `G` flip gravity · `W` wind · `U` undo · `C` clear · right-click erases

## Layout

- `main.ts` — the hand-in program (Node 22, stdlib only): copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json`.
- `game/` — the playable game as static files (`index.html` + ES modules).
- `game/src/` — one job per file: `config` (materials and tuning),
  `particles` (the falling-sand grid), `bodies` (rigid bodies), `world`
  (state, goals and scenes), `render` (drawing and toolbar), `input`
  (mouse, touch and keyboard), `audio` (synthesised effects), `shots`
  (the staged screenshot scenes).
- `screenshots/` — real renders of the game's own code.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
