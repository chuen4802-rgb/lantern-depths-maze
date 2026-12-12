// Lantern Depths tuning: every level is bigger, darker and more guarded than the last,
// so depth comes from the maze itself, not from a faster timer alone.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const BEST_KEY = 'lantern-depths-best-level';
export const LEVELS = [
  { cols: 19, rows: 13, doors: 1, shades: 1, oil: 100, drain: 0.55, fog: 5.2, shards: 6, flasks: 3, lamps: 2, par: 75 },
  { cols: 23, rows: 15, doors: 1, shades: 2, oil: 100, drain: 0.65, fog: 4.8, shards: 8, flasks: 3, lamps: 2, par: 95 },
  { cols: 25, rows: 17, doors: 2, shades: 2, oil: 100, drain: 0.75, fog: 4.4, shards: 10, flasks: 4, lamps: 3, par: 120 },
  { cols: 29, rows: 19, doors: 2, shades: 3, oil: 100, drain: 0.85, fog: 4.0, shards: 12, flasks: 4, lamps: 3, par: 150 },
  { cols: 33, rows: 21, doors: 3, shades: 4, oil: 100, drain: 0.95, fog: 3.6, shards: 14, flasks: 5, lamps: 4, par: 185 },
];
export function levelConfig(level) {
  if (level <= LEVELS.length) return LEVELS[level - 1];
  const extra = level - LEVELS.length; // endless depths keep growing past level 5
  return { cols: 33 + extra * 2, rows: 21 + extra, doors: 3, shades: 4 + extra,
    oil: 100, drain: 0.95 + extra * 0.08, fog: Math.max(3.0, 3.6 - extra * 0.15),
    shards: 14 + extra * 2, flasks: 5, lamps: 4, par: 185 + extra * 30 };
}
export const COLORS = {
  bg: '#0a0e1a', panel: '#121a2e', panelEdge: '#2a3a5f', ink: '#eef3ff', dim: '#93a5c9',
  gold: '#ffc94d', teal: '#2ee6c8', rose: '#ff6b8a', violet: '#9b7bff', oil: '#ffb03a',
};
