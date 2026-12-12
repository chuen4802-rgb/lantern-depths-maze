// The filling map: corridors you have walked stay lit on the minimap, so progress
// is visible at a glance. The exit gate beacon always glows (it is worth finding);
// keys, lamp posts and shards appear once you have explored near them.
import { idx } from './maze-gen.js';

export function drawMinimap(ctx, world, x, y, w, h) {
  const { maze } = world;
  const cell = Math.min(w / maze.cols, h / maze.rows);
  const ox = x + (w - cell * maze.cols) / 2;
  const oy = y + (h - cell * maze.rows) / 2;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(x, y, w, h);
  // Explored corridors fill in; unexplored maze stays a faint ghost outline.
  for (let cy = 0; cy < maze.rows; cy++) for (let cx = 0; cx < maze.cols; cx++) {
    const explored = world.explored.has(idx(maze, cx, cy));
    ctx.fillStyle = explored ? '#3d5a8f' : '#1a2440';
    ctx.fillRect(ox + cx * cell + 0.5, oy + cy * cell + 0.5, cell - 1, cell - 1);
  }
  // Walked trail in warm gold.
  ctx.fillStyle = 'rgba(255,201,77,0.55)';
  for (const t of world.trail) ctx.fillRect(ox + t.x * cell + cell * 0.3, oy + t.y * cell + cell * 0.3, cell * 0.4, cell * 0.4);
  const dot = (cx, cy, color, r = 0.32) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, Math.max(2.2, cell * r), 0, Math.PI * 2);
    ctx.fill();
  };
  for (const l of world.lamps) if (world.explored.has(idx(maze, l.x, l.y))) dot(l.x, l.y, '#ffe9a8', 0.26);
  for (const k of world.keys) if (!k.taken && world.explored.has(idx(maze, k.x, k.y))) dot(k.x, k.y, '#ffc94d', 0.36);
  for (const d of world.doors) if (!d.open) dot(d.x, d.y, '#ff6b8a', 0.34);
  // Exit gate: pulsing teal beacon with a white core, impossible to miss.
  const pulse = 0.42 + Math.sin(performance.now() / 280) * 0.1;
  dot(world.exit.x, world.exit.y, 'rgba(46,230,200,0.35)', pulse + 0.25);
  dot(world.exit.x, world.exit.y, '#2ee6c8', 0.42);
  dot(world.exit.x, world.exit.y, '#ffffff', 0.18);
  // Player: gold ring with white centre.
  dot(world.player.px, world.player.py, '#ffc94d', 0.44);
  dot(world.player.px, world.player.py, '#fff7e0', 0.2);
  ctx.strokeStyle = '#2a3a5f';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
  ctx.restore();
  return { ox, oy, cell };
}
