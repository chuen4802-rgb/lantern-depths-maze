// World rules for Lantern Depths. You carry a lantern into a fogged maze: oil burns
// down as you walk, so the light (and your sight) shrinks until you find flasks and
// lamp posts. Keys open locked doors that guard the glowing exit gate; star shards
// are the optional treasure hidden in dead ends; shades patrol and punish carelessness.
import { levelConfig } from './config.js';
import { createRandom } from './random.js';
import { bfs, carveMaze, deadEnds, findPath, idx, openNeighbours } from './maze-gen.js';
import { shadeTouchingPlayer, spawnShades, updateShades } from './enemies.js';

export const EVENT = { STEP: 'step', BUMP: 'bump', SHARD: 'shard', FLASK: 'flask', KEY: 'key',
  DOOR: 'door', LAMP: 'lamp', STING: 'sting', CLEAR: 'clear', FAIL: 'fail', WARN: 'warn' };

export function createWorld(seed) {
  const world = {
    seed, level: 1, totalShards: 0, totalTime: 0, events: [],
    startLevel(level, levelSeed) { buildLevel(world, level, levelSeed); },
    lockedDoorCells() {
      return new Set(world.doors.filter((d) => !d.open).map((d) => idx(world.maze, d.x, d.y)));
    },
  };
  buildLevel(world, 1, seed);
  return world;
}

function buildLevel(world, level, seed) {
  const cfg = levelConfig(level);
  const rng = createRandom(seed * 7919 + level * 104729);
  const maze = carveMaze(cfg.cols, cfg.rows, rng);
  const start = { x: 0, y: cfg.rows - 1 };
  const fromStart = bfs(maze, start.x, start.y);
  // Exit: the farthest reachable cell from the start — the gate is always earned.
  let exit = start, best = -1;
  for (let y = 0; y < cfg.rows; y++) for (let x = 0; x < cfg.cols; x++) {
    const d = fromStart.dist[idx(maze, x, y)];
    if (d > best) { best = d; exit = { x, y }; }
  }
  const solution = findPath(maze, start.x, start.y, exit.x, exit.y);
  const reserved = new Set([idx(maze, start.x, start.y), idx(maze, exit.x, exit.y)]);

  // Locked doors sit ON the solution path; each key hides in a branch reachable
  // before its door, so every level is provably solvable in order.
  const doors = [], keys = [];
  const blockedSoFar = new Set();
  for (let i = 0; i < cfg.doors; i++) {
    const at = Math.floor(solution.length * (0.45 + 0.5 * (i / Math.max(1, cfg.doors))));
    // The door must truly guard the gate: pick a solution cell near the target
    // fraction whose locking cuts every route to the exit (no loop bypass).
    const candidates = solution
      .map((c, j) => ({ c, j }))
      .filter(({ c, j }) => j >= 2 && j <= solution.length - 2 && !reserved.has(idx(maze, c.x, c.y)))
      .sort((a, b) => Math.abs(a.j - at) - Math.abs(b.j - at));
    let cell = null;
    for (const { c } of candidates) {
      const trial = bfs(maze, start.x, start.y, new Set([...blockedSoFar, idx(maze, c.x, c.y)]));
      if (trial.dist[idx(maze, exit.x, exit.y)] < 0) { cell = c; break; }
    }
    if (!cell) continue;
    const door = { x: cell.x, y: cell.y, open: false };
    const reach = bfs(maze, start.x, start.y, new Set([...blockedSoFar, idx(maze, cell.x, cell.y)]));
    const keySpots = deadEnds(maze).filter((c) =>
      reach.dist[idx(maze, c.x, c.y)] > 4 && !reserved.has(idx(maze, c.x, c.y)));
    const anySpots = [];
    for (let y = 0; y < cfg.rows; y++) for (let x = 0; x < cfg.cols; x++) {
      if (reach.dist[idx(maze, x, y)] > 4 && !reserved.has(idx(maze, x, y))) anySpots.push({ x, y });
    }
    const spot = keySpots.length ? rng.pick(keySpots) : rng.pick(anySpots);
    if (!spot) continue;
    doors.push(door);
    keys.push({ x: spot.x, y: spot.y, taken: false });
    reserved.add(idx(maze, cell.x, cell.y));
    reserved.add(idx(maze, spot.x, spot.y));
    blockedSoFar.add(idx(maze, cell.x, cell.y));
  }

  // Treasure in dead ends first (reward the detour), then scattered; flasks and
  // lamp posts spread along the way so a careful route can always refuel.
  const ends = rng.shuffle(deadEnds(maze).filter((c) => !reserved.has(idx(maze, c.x, c.y))));
  const scatter = [];
  for (let y = 0; y < cfg.rows; y++) for (let x = 0; x < cfg.cols; x++) {
    if (!reserved.has(idx(maze, x, y)) && fromStart.dist[idx(maze, x, y)] > 3) scatter.push({ x, y });
  }
  rng.shuffle(scatter);
  const take = (pool, n) => {
    const out = [];
    for (const c of pool) {
      if (out.length >= n) break;
      if (reserved.has(idx(maze, c.x, c.y))) continue;
      reserved.add(idx(maze, c.x, c.y));
      out.push({ x: c.x, y: c.y, taken: false });
    }
    return out;
  };
  const shards = [...take(ends, Math.ceil(cfg.shards * 0.6)), ...take(scatter, cfg.shards)];
  shards.length = Math.min(shards.length, cfg.shards);
  const flasks = take(scatter, cfg.flasks);
  const lamps = take(solution.filter((_, i) => i % Math.ceil(solution.length / (cfg.lamps + 1)) === 0).slice(1), cfg.lamps)
    .map((l) => ({ ...l, lit: false }));

  Object.assign(world, {
    cfg, rng, maze, start, exit, solution, doors, keys, shards, flasks, lamps,
    level, time: 0, steps: 0, oil: cfg.oil, keysHeld: 0, shardsGot: 0,
    explored: new Set(), trail: [], particles: [], message: '', messageT: 0,
    checkpoint: { ...start }, finished: false, failed: false, clearStats: null,
    player: { x: start.x, y: start.y, px: start.x, py: start.y, tx: start.x, ty: start.y,
      facing: 1, walkPhase: 0, hurtT: 0, queue: [] },
    shades: spawnShades(maze, cfg.shades, fromStart.dist, rng, reserved),
    solutionLength: solution.length,
  });
  markExplored(world, start.x, start.y);
  say(world, `Level ${level} — find the glowing exit gate`);
}

export function say(world, text) { world.message = text; world.messageT = 3.2; }

export function markExplored(world, cx, cy) {
  const r = 2;
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (x < 0 || y < 0 || x >= world.maze.cols || y >= world.maze.rows) continue;
    if (Math.abs(x - cx) + Math.abs(y - cy) <= r + 1) world.explored.add(idx(world.maze, x, y));
  }
}

function burst(world, x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = world.rng.range(0, Math.PI * 2), sp = world.rng.range(0.4, 1.8);
    world.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.6,
      life: world.rng.range(0.35, 0.8), maxLife: 0.8, color, size: world.rng.range(0.03, 0.08) });
  }
}

/** Queue a click-to-walk route (mouse) through corridors, around locked doors. */
export function queuePathTo(world, tx, ty) {
  const p = world.player;
  const path = findPath(world.maze, Math.round(p.px), Math.round(p.py), tx, ty, world.lockedDoorCells());
  if (!path || path.length < 2) return false;
  p.queue = path.slice(1);
  return true;
}

function tryEnter(world, nx, ny) {
  const door = world.doors.find((d) => !d.open && d.x === nx && d.y === ny);
  if (door) {
    if (world.keysHeld > 0) {
      world.keysHeld--; door.open = true;
      world.events.push(EVENT.DOOR);
      burst(world, nx, ny, '#ffc94d', 22);
      say(world, 'Key turned — the locked door swings open');
      return true;
    }
    world.events.push(EVENT.BUMP);
    say(world, 'Locked door — find a brass key first');
    return false;
  }
  return true;
}

function onEnterCell(world, x, y) {
  world.steps++;
  world.oil = Math.max(0, world.oil - 0.12);
  markExplored(world, x, y);
  world.trail.push({ x, y });
  if (world.trail.length > 400) world.trail.shift();
  for (const s of world.shards) if (!s.taken && s.x === x && s.y === y) {
    s.taken = true; world.shardsGot++; world.totalShards++;
    world.events.push(EVENT.SHARD); burst(world, x, y, '#2ee6c8', 16);
    say(world, `Star shard ${world.shardsGot}/${world.shards.length}`);
  }
  for (const f of world.flasks) if (!f.taken && f.x === x && f.y === y) {
    f.taken = true; world.oil = Math.min(100, world.oil + 34);
    world.events.push(EVENT.FLASK); burst(world, x, y, '#ffb03a', 16);
    say(world, 'Lamp oil +34 — your light widens');
  }
  for (const k of world.keys) if (!k.taken && k.x === x && k.y === y) {
    k.taken = true; world.keysHeld++;
    world.events.push(EVENT.KEY); burst(world, x, y, '#ffc94d', 20);
    say(world, 'Brass key! A locked door can open now');
  }
  for (const l of world.lamps) if (l.x === x && l.y === y && !l.lit) {
    l.lit = true; world.checkpoint = { x, y };
    world.oil = Math.min(100, world.oil + 18);
    world.events.push(EVENT.LAMP); burst(world, x, y, '#ffe9a8', 18);
    say(world, 'Lamp post lit — checkpoint saved, oil +18');
  }
  // Dead-end whisper: the fog warns you before you waste oil.
  const openings = openNeighbours(world.maze, x, y).length;
  if (openings === 1 && !(x === world.exit.x && y === world.exit.y)) world.events.push(EVENT.WARN);
  if (x === world.exit.x && y === world.exit.y) finishLevel(world);
}

function finishLevel(world) {
  world.finished = true;
  const par = world.cfg.par;
  let stars = 1;
  if (world.time <= par) stars++;
  if (world.shardsGot >= Math.ceil(world.shards.length * 0.6)) stars++;
  world.clearStats = { level: world.level, time: world.time, steps: world.steps,
    shards: world.shardsGot, shardsTotal: world.shards.length, oil: Math.round(world.oil),
    stars, par, solution: world.solutionLength };
  world.events.push(EVENT.CLEAR);
  burst(world, world.exit.x, world.exit.y, '#2ee6c8', 42);
  burst(world, world.exit.x, world.exit.y, '#ffc94d', 30);
}

/** Advance the world. input = {dir:{dx,dy}|null} held direction (buffered by input.js). */
export function updateWorld(world, dt, input) {
  if (world.finished || world.failed) { updateParticles(world, dt); return; }
  world.time += dt;
  world.totalTime += dt;
  world.oil = Math.max(0, world.oil - world.cfg.drain * dt);
  if (world.messageT > 0) world.messageT -= dt;
  const p = world.player;
  if (p.hurtT > 0) p.hurtT -= dt;

  // Smooth cell-to-cell gliding: input is read at cell centres, so a held key
  // (or a queued mouse route) flows around corners without stopping.
  const speed = 5.6;
  if (p.px === p.tx && p.py === p.ty) {
    let next = null;
    if (input.dir) {
      p.queue = [];
      const nx = p.x + input.dir.dx, ny = p.y + input.dir.dy;
      const open = openNeighbours(world.maze, p.x, p.y).some((n) => n.x === nx && n.y === ny);
      if (open && tryEnter(world, nx, ny)) next = { x: nx, y: ny };
      else if (!open) world.events.push(EVENT.BUMP);
    } else if (p.queue.length) {
      const cand = p.queue[0];
      if (tryEnter(world, cand.x, cand.y)) { next = cand; p.queue.shift(); }
      else p.queue = [];
    }
    if (next) {
      p.tx = next.x; p.ty = next.y;
      if (next.x !== p.x) p.facing = next.x > p.x ? 1 : -1;
    }
  }
  const dx = p.tx - p.px, dy = p.ty - p.py;
  const len = Math.hypot(dx, dy);
  if (len > 0.001) {
    const step = Math.min(len, speed * dt);
    p.px += (dx / len) * step;
    p.py += (dy / len) * step;
    p.walkPhase += dt * 11;
    if (Math.hypot(p.tx - p.px, p.ty - p.py) < 0.02) {
      p.px = p.tx; p.py = p.ty; p.x = p.tx; p.y = p.ty;
      world.events.push(EVENT.STEP);
      onEnterCell(world, p.x, p.y);
    }
  }

  updateShades(world, dt, world.rng);
  if (p.hurtT <= 0 && shadeTouchingPlayer(world)) {
    p.hurtT = 1.6;
    world.oil = Math.max(0, world.oil - 16);
    world.time += 10; // the price of being caught
    world.events.push(EVENT.STING);
    burst(world, p.px, p.py, '#ff6b8a', 24);
    p.x = p.tx = p.px = world.checkpoint.x;
    p.y = p.ty = p.py = world.checkpoint.y;
    p.queue = [];
    markExplored(world, p.x, p.y);
    say(world, 'A shade caught you! Oil -16, +10s, back to the lamp post');
  }

  if (world.oil <= 0) {
    world.failed = true;
    world.events.push(EVENT.FAIL);
    say(world, 'The lantern died in the dark');
  }
  updateParticles(world, dt);
}

function updateParticles(world, dt) {
  for (const pt of world.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 1.6 * dt; pt.life -= dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
}

/** Sight radius in cells: full oil sees far, a dying lantern sees almost nothing. */
export function sightRadius(world) {
  return 1.6 + (world.cfg.fog - 1.6) * (world.oil / 100);
}
export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
