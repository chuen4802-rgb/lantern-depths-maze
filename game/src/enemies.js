// Shades: patrolling shadows that hunt by lantern-light. Far away they wander the
// corridors; within earshot they follow the shortest path to you. A touch costs
// oil and throws you back to the last lamp post — a wrong route has a price.
import { bfs, idx, openNeighbours } from './maze-gen.js';

export function spawnShades(maze, count, distFromStart, rng, reserved) {
  const shades = [];
  const candidates = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const d = distFromStart[idx(maze, x, y)];
    if (d > maze.cols * 0.55 && !reserved.has(idx(maze, x, y))) candidates.push({ x, y, d });
  }
  rng.shuffle(candidates);
  for (const c of candidates) {
    if (shades.length >= count) break;
    if (shades.some((s) => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) < 6)) continue;
    shades.push({ x: c.x, y: c.y, px: c.x, py: c.y, tx: c.x, ty: c.y, moveT: 0, speed: 2.1, phase: rng.range(0, 6.28) });
  }
  return shades;
}

export function updateShades(state, dt, rng) {
  const { maze, player } = state;
  // One BFS from the player serves every hunting shade this tick.
  const hunt = bfs(maze, Math.round(player.px), Math.round(player.py), state.lockedDoorCells());
  for (const s of state.shades) {
    s.phase += dt * 3;
    if (s.px === s.tx && s.py === s.ty) {
      const dHere = hunt.dist[idx(maze, s.x, s.y)];
      let next = null;
      if (dHere >= 0 && dHere <= 7) {
        // Hunt: step to the neighbour closest to the player.
        let best = dHere;
        for (const n of openNeighbours(maze, s.x, s.y, state.lockedDoorCells())) {
          const d = hunt.dist[idx(maze, n.x, n.y)];
          if (d >= 0 && d < best) { best = d; next = n; }
        }
      }
      if (!next) {
        const options = openNeighbours(maze, s.x, s.y, state.lockedDoorCells());
        if (options.length) next = rng.pick(options);
      }
      if (next) { s.tx = next.x; s.ty = next.y; }
    }
    const dx = s.tx - s.px, dy = s.ty - s.py;
    const len = Math.hypot(dx, dy);
    if (len > 0.001) {
      const step = Math.min(len, s.speed * dt);
      s.px += (dx / len) * step;
      s.py += (dy / len) * step;
      if (Math.hypot(s.tx - s.px, s.ty - s.py) < 0.02) { s.px = s.tx; s.py = s.ty; s.x = s.tx; s.y = s.ty; }
    }
  }
}

export function shadeTouchingPlayer(state) {
  const { player } = state;
  return state.shades.some((s) => Math.hypot(s.px - player.px, s.py - player.py) < 0.45);
}
