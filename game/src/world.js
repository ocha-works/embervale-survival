// World generation for Embervale: a meadow clearing ringed by pines, a
// still pond, berry bushes, stones and moonferns, all placed by a seeded
// random walk so a demo seed always grows the same vale.

import { CONFIG } from './config.js';

// Tiny seeded PRNG (mulberry32) so demo screenshots are reproducible.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TILE = { GRASS: 0, MEADOW: 1, POND: 2, DIRT: 3 };

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const cols = CONFIG.worldCols;
  const rows = CONFIG.worldRows;
  const tiles = new Uint8Array(cols * rows);
  const shade = new Float32Array(cols * rows); // per-tile colour jitter
  for (let i = 0; i < cols * rows; i++) {
    tiles[i] = TILE.GRASS;
    shade[i] = rng();
  }
  // Meadow patches: soft lighter blobs.
  for (let b = 0; b < 9; b++) {
    const cx = 4 + rng() * (cols - 8);
    const cy = 4 + rng() * (rows - 8);
    const r = 3 + rng() * 4;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d < r && rng() < 0.85) tiles[y * cols + x] = TILE.MEADOW;
      }
    }
  }
  // The pond, low and left of centre, with a dirt shore.
  const pcx = cols * 0.24, pcy = rows * 0.66, prx = 6.5, pry = 4.2;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const d = Math.hypot((x - pcx) / prx, (y - pcy) / pry);
      if (d < 1) tiles[y * cols + x] = TILE.POND;
      else if (d < 1.25) tiles[y * cols + x] = TILE.DIRT;
    }
  }
  // A worn dirt path from the pond to the clearing's heart.
  let px = pcx, py = pcy;
  while (px < cols * 0.52) {
    const ix = Math.round(px), iy = Math.round(py);
    if (ix >= 0 && ix < cols && iy >= 0 && iy < rows && tiles[iy * cols + ix] !== TILE.POND) {
      tiles[iy * cols + ix] = TILE.DIRT;
    }
    px += 0.6; py += (rng() - 0.5) * 0.5;
  }

  const nodes = [];
  const blocked = (x, y) => {
    const t = tiles[Math.floor(y) * cols + Math.floor(x)];
    return t === TILE.POND;
  };
  const place = (kind, count, margin, avoidPond) => {
    let placed = 0, guard = 0;
    while (placed < count && guard++ < 4000) {
      const x = margin + rng() * (cols - margin * 2);
      const y = margin + rng() * (rows - margin * 2);
      if (avoidPond && tiles[Math.floor(y) * cols + Math.floor(x)] === TILE.POND) continue;
      if (nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 1.6)) continue;
      nodes.push(makeNode(kind, x, y));
      placed++;
    }
  };
  place('tree', 46, 1.5, true);
  place('rock', 16, 2, true);
  place('bush', 14, 2, true);
  place('fern', 12, 2, true);
  // A few flowers for colour, never gathered.
  const flowers = [];
  for (let i = 0; i < 40; i++) {
    flowers.push({
      x: (1 + rng() * (cols - 2)) * CONFIG.tileSize,
      y: (1 + rng() * (rows - 2)) * CONFIG.tileSize,
      hue: rng(),
      phase: rng() * Math.PI * 2,
    });
  }
  return { tiles, shade, nodes, flowers, blocked, rng };
}

export function makeNode(kind, tx, ty) {
  const base = {
    kind,
    x: tx * CONFIG.tileSize,
    y: ty * CONFIG.tileSize,
    hitsLeft: 0,
    maxHits: 3,
    shake: 0,
    regrowIn: 0,
    alive: true,
  };
  if (kind === 'tree') { base.maxHits = CONFIG.chopHitsTree; base.yield = { wood: CONFIG.woodPerTree }; }
  if (kind === 'rock') { base.maxHits = CONFIG.chopHitsRock; base.yield = { stone: CONFIG.stonePerRock }; }
  if (kind === 'bush') { base.maxHits = CONFIG.chopHitsBush; base.yield = { berry: CONFIG.berriesPerBush }; }
  if (kind === 'fern') { base.maxHits = 1; base.yield = { fiber: CONFIG.fiberPerFern }; }
  base.hitsLeft = base.maxHits;
  return base;
}

// A node that was harvested grows back as a sapling after a while.
export function regrowNode(node, dt) {
  if (node.alive) return;
  node.regrowIn -= dt;
  if (node.regrowIn <= 0) {
    node.alive = true;
    node.hitsLeft = node.maxHits;
  }
}

export function tileAt(world, wx, wy) {
  const tx = Math.floor(wx / CONFIG.tileSize);
  const ty = Math.floor(wy / CONFIG.tileSize);
  if (tx < 0 || ty < 0 || tx >= CONFIG.worldCols || ty >= CONFIG.worldRows) return TILE.GRASS;
  return world.tiles[ty * CONFIG.worldCols + tx];
}

export function isWalkable(world, wx, wy) {
  return tileAt(world, wx, wy) !== TILE.POND;
}
