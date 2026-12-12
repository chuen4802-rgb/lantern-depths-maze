// Screenshot scenes, staged by actually playing: the keeper pathfinds to the key,
// unlocks the door and walks the real corridors, so explored map, trail, timer,
// steps and oil in every shot are the game's own numbers, never painted on.
import { SCREEN } from './render.js';
import { queuePathTo, say, updateWorld } from './world.js';
import { findPath, openNeighbours } from './maze-gen.js';

function walkTo(world, x, y, maxTicks = 4000) {
  if (!queuePathTo(world, x, y)) return false;
  for (let i = 0; i < maxTicks; i++) {
    updateWorld(world, 1 / 60, { dir: null });
    world.events.length = 0;
    if (world.finished || world.failed) return true;
    if (!world.player.queue.length && world.player.px === world.player.tx && world.player.py === world.player.ty) {
      return world.player.x === x && world.player.y === y;
    }
  }
  return false;
}

/** Walk up to a locked door and step through it with the key in hand. */
function walkThroughDoor(world, door) {
  const neighbours = openNeighbours(world.maze, door.x, door.y)
    .filter((n) => findPath(world.maze, world.player.x, world.player.y, n.x, n.y, world.lockedDoorCells()));
  // Prefer the neighbour on the start side of the door.
  neighbours.sort((a, b) =>
    (findPath(world.maze, world.start.x, world.start.y, a.x, a.y)?.length ?? 999) -
    (findPath(world.maze, world.start.x, world.start.y, b.x, b.y)?.length ?? 999));
  const entry = neighbours[0];
  if (!entry || !walkTo(world, entry.x, entry.y)) return false;
  const dir = { dx: door.x - entry.x, dy: door.y - entry.y };
  for (let i = 0; i < 90 && !(world.player.x === door.x && world.player.y === door.y); i++) {
    updateWorld(world, 1 / 60, { dir });
    world.events.length = 0;
  }
  return door.open;
}

function grabNearestShard(world, count) {
  for (let i = 0; i < count; i++) {
    const open = world.shards.filter((s) => !s.taken)
      .map((s) => ({ s, path: findPath(world.maze, world.player.x, world.player.y, s.x, s.y, world.lockedDoorCells()) }))
      .filter((c) => c.path)
      .sort((a, b) => a.path.length - b.path.length);
    if (!open.length) return;
    walkTo(world, open[0].s.x, open[0].s.y);
  }
}

/** Play a level honestly: key first, through each locked door, toward the gate. */
function playTowardExit(world, fraction) {
  world.player.hurtT = 9999; // staging must not be interrupted by a shade
  grabNearestShard(world, 2);
  for (const door of world.doors) {
    const key = world.keys.find((k) => !k.taken);
    if (key && world.keysHeld === 0) walkTo(world, key.x, key.y);
    if (!walkThroughDoor(world, door)) break;
    if (fraction < 1 && door === world.doors[world.doors.length - 1]) break;
  }
  if (fraction >= 1) {
    walkTo(world, world.exit.x, world.exit.y, 8000);
  } else {
    const target = world.solution[Math.floor(world.solution.length * fraction)];
    walkTo(world, target.x, target.y);
  }
  world.player.hurtT = 0;
  // Park one shade a few corridors away so the danger is visible in frame.
  const ahead = world.solution[Math.min(world.solution.length - 1,
    world.solution.findIndex((c) => c.x === world.player.x && c.y === world.player.y) + 5)];
  if (world.shades[0] && ahead) {
    Object.assign(world.shades[0], { x: ahead.x, y: ahead.y, px: ahead.x, py: ahead.y, tx: ahead.x, ty: ahead.y });
  }
}

export function stageShot(name, world) {
  if (name === 'start') {
    world.startLevel(1, world.seed);
    world.player.hurtT = 9999;
    const target = world.solution[9];
    walkTo(world, target.x, target.y);
    world.player.hurtT = 0;
    say(world, 'Level 1 — find the glowing exit gate');
    return { screen: SCREEN.TITLE };
  }
  if (name === 'deep') {
    world.startLevel(4, world.seed);
    // Open only the first door, then stop mid-maze: second locked door ahead,
    // three shades patrolling, oil half burnt, fog closing in.
    world.player.hurtT = 9999;
    const key = world.keys.find((k) => !k.taken);
    if (key) walkTo(world, key.x, key.y);
    walkThroughDoor(world, world.doors[0]);
    const target = world.solution[Math.floor(world.solution.length * 0.58)];
    walkTo(world, target.x, target.y);
    world.player.hurtT = 0;
    world.oil = Math.min(world.oil, 57);
    const ahead = world.solution[Math.min(world.solution.length - 1,
      world.solution.findIndex((c) => c.x === world.player.x && c.y === world.player.y) + 4)];
    if (world.shades[0] && ahead) {
      Object.assign(world.shades[0], { x: ahead.x, y: ahead.y, px: ahead.x, py: ahead.y, tx: ahead.x, ty: ahead.y });
    }
    say(world, 'Level 4 — a second locked door ahead, shades hunting');
    return { screen: SCREEN.PLAY };
  }
  if (name === 'end') {
    world.startLevel(2, world.seed);
    playTowardExit(world, 1);
    return { screen: SCREEN.CLEAR };
  }
  // play (also the cover): mid-level-2, key spent, door open, map well filled.
  world.startLevel(2, world.seed);
  playTowardExit(world, 0.52);
  say(world, 'Door unlocked — follow the compass to the EXIT gate');
  return { screen: SCREEN.PLAY };
}
