// Maze carving and solving. Cells store walls as a bitmask (N=1,E=2,S=4,W=8).
// A recursive-backtracker carves a perfect maze, then a few extra walls are knocked
// through so there are loops: a wrong turn costs oil and time, never a dead run.
export const DIRS = [
  { dx: 0, dy: -1, bit: 1, opp: 4, name: 'north' },
  { dx: 1, dy: 0, bit: 2, opp: 8, name: 'east' },
  { dx: 0, dy: 1, bit: 4, opp: 1, name: 'south' },
  { dx: -1, dy: 0, bit: 8, opp: 2, name: 'west' },
];
export const idx = (m, x, y) => y * m.cols + x;
export const inBounds = (m, x, y) => x >= 0 && y >= 0 && x < m.cols && y < m.rows;

export function carveMaze(cols, rows, rng) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [[0, 0]];
  seen[0] = 1;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = rng.pick(options);
    const nx = x + d.dx, ny = y + d.dy;
    walls[y * cols + x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opp;
    seen[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }
  // Knock through ~7% of interior walls to create loops and shortcuts.
  const loops = Math.floor(cols * rows * 0.07);
  for (let i = 0; i < loops; i++) {
    const x = rng.int(cols), y = rng.int(rows);
    const d = rng.pick(DIRS);
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    walls[y * cols + x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opp;
  }
  return { cols, rows, walls };
}

/** Neighbours reachable from a cell, honouring walls and an optional blocked set (locked doors). */
export function openNeighbours(maze, x, y, blocked = null) {
  const out = [];
  const w = maze.walls[idx(maze, x, y)];
  for (const d of DIRS) {
    if (w & d.bit) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (!inBounds(maze, nx, ny)) continue;
    if (blocked && blocked.has(idx(maze, nx, ny))) continue;
    out.push({ x: nx, y: ny, dir: d });
  }
  return out;
}

/** Breadth-first distances + parents from a start cell. The one solver everything shares:
 *  exit placement, key/door fairness, mouse pathfinding, shade hunting, shot staging. */
export function bfs(maze, sx, sy, blocked = null) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const parent = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [idx(maze, sx, sy)];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % maze.cols, cy = Math.floor(cur / maze.cols);
    for (const n of openNeighbours(maze, cx, cy, blocked)) {
      const ni = idx(maze, n.x, n.y);
      if (dist[ni] !== -1) continue;
      dist[ni] = dist[cur] + 1;
      parent[ni] = cur;
      queue.push(ni);
    }
  }
  return { dist, parent };
}

export function pathFromParents(maze, parent, tx, ty) {
  const path = [];
  let cur = idx(maze, tx, ty);
  if (parent[cur] === -1 && cur !== 0) {
    // start cell itself has no parent; anything else unreachable returns null via caller check
  }
  while (cur !== -1) {
    path.push({ x: cur % maze.cols, y: Math.floor(cur / maze.cols) });
    cur = parent[cur];
  }
  return path.reverse();
}

export function findPath(maze, sx, sy, tx, ty, blocked = null) {
  const { dist, parent } = bfs(maze, sx, sy, blocked);
  if (dist[idx(maze, tx, ty)] < 0) return null;
  return pathFromParents(maze, parent, tx, ty);
}

/** Dead ends (one opening) are where treasure hides and where the fog whispers a warning. */
export function deadEnds(maze) {
  const out = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const w = maze.walls[idx(maze, x, y)];
    const openings = DIRS.filter((d) => !(w & d.bit)).length;
    if (openings === 1) out.push({ x, y });
  }
  return out;
}
