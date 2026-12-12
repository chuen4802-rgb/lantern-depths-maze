# lantern-depths-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/chuen4802-rgb/lantern-depths-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/chuen4802-rgb/lantern-depths-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Lantern Depths** — carry a lantern through fogged underground mazes to the glowing EXIT gate. Your oil burns as you walk, so your light and sight shrink with it; brass keys open locked doors that guard the gate, patrolling shades hunt your light, star shards hide in dead ends, and lamp posts are checkpoints. Every level is larger, darker and more guarded than the last, and the map fills in as you explore.

## How to play

- **Move:** WASD or arrow keys (buffered turns corner smoothly), or **click any corridor cell** to pathfind there. Mouse wheel zooms the lantern view.
- **Goal:** reach the teal **EXIT gate** before your lantern oil runs out. The HUD compass always points to the gate, with its distance in cells.
- **Keys & doors:** locked doors sit on the route to the gate; each brass key hides in a branch you can reach before its door, so every level is solvable in order.
- **Oil:** drains over time and per step, and your sight radius shrinks with it. Oil flasks give +34, lit lamp posts +18 and save your checkpoint.
- **Shades:** wander far away, hunt by shortest path when close. A touch costs 16 oil, +10 seconds, and throws you back to the last lamp post.
- **Star shards:** optional treasure in dead ends. Clear a level for 1 star, beat par time for a second, gather most shards for a third.
- **Levels:** 1–5 grow from 19×13 to 33×21 with more doors, shades and fog; past level 5 the depths keep growing endlessly.
- **Keys:** P pause, R restart, M mute, N next level. Sound is fully synthesised with WebAudio — no files, no network.

The minimap fills in corridors as you explore them, marks your walked trail, the exit beacon, locked doors, and keys/lamp posts you have found. Dead ends whisper a warning chime before you waste oil in them. Add `?seed=N` to the URL to replay the same depths.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Any static file server pointed at `game/` works too. Screenshot scenes: `?shot=play&seed=19`, `?shot=start&seed=19`, `?shot=deep&seed=19`, `?shot=end&seed=19` — each is staged by really playing the level (pathfinding to the key, unlocking the door, walking the corridors), so the explored map, timer, steps and oil are the game's own numbers.

## Source layout

`game/src/` is split by responsibility: `config.js` (level tuning), `random.js` (seeded PRNG), `maze-gen.js` (carving + BFS solver), `world.js` (rules: oil, keys, doors, checkpoints, settlement), `enemies.js` (shade patrol/hunt), `render.js` (lantern-lit maze + HUD), `minimap.js` (the filling map), `input.js` (keyboard + mouse), `audio.js` (synthesised sound), `shots.js` (screenshot staging), `main.js` (boot + loop).

---

<sub>Entered on [make.fun](https://make.fun/?ref=chuen4802-rgb&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
