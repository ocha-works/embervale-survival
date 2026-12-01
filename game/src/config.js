// Embervale tuning: every number the game balances on lives here, so a
// balance pass touches one file and nothing else.

export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 720,
  tileSize: 48,
  worldCols: 52,
  worldRows: 38,

  // One full day: 96 s of daylight, 64 s of night.
  dayLengthSec: 96,
  nightLengthSec: 64,

  playerSpeed: 235,          // px per second on grass
  playerRadius: 15,
  gatherRange: 92,           // px from the player to a resource
  attackRange: 78,           // px, bare hands
  spearRange: 118,
  spearDamage: 34,
  handDamage: 12,

  maxHealth: 100,
  maxHunger: 100,
  hungerDrainPerSec: 0.55,  // base; cloak slows it, sprinting speeds it
  starveDamagePerSec: 2.2,
  regenPerSec: 1.6,          // only while hunger is high
  wolfBiteDamage: 14,
  wolfBiteCooldownSec: 1.1,

  wolfHealth: 40,
  wolfSpeed: 132,
  wolfSpawnPerNight: 3,      // plus one per day survived
  wolfFleeLightRadius: 150,  // wolves will not enter a campfire's glow

  campfireLightRadius: 190,
  torchLightRadius: 120,
  campfireFuelSec: 75,       // one wood keeps a fire alive this long

  winDays: 5,                // survive this many dawns to win

  chopHitsTree: 3,
  chopHitsRock: 3,
  chopHitsBush: 2,
  woodPerTree: 3,
  stonePerRock: 3,
  berriesPerBush: 3,
  fiberPerFern: 2,
  saplingRegrowSec: 50,
};

// Crafting recipes: what a gather turns into, and what it costs.
// The trade-off at the heart of the game: wood is both the wall between
// you and the night (campfire fuel) and the weapon in your hand (spear).
export const RECIPES = [
  {
    id: 'campfire', name: 'Campfire', key: '1',
    cost: { wood: 5, stone: 3 },
    blurb: 'A ring of stones and flame. Duskhounds will not cross its light.',
  },
  {
    id: 'torch', name: 'Torch', key: '2',
    cost: { wood: 2, fiber: 1 },
    blurb: 'Carry a little daylight with you. Burns while you hold it.',
  },
  {
    id: 'spear', name: 'Spear', key: '3',
    cost: { wood: 3, stone: 2 },
    blurb: 'Long reach, hard bite. Duskhounds fall in two good thrusts.',
  },
  {
    id: 'stew', name: 'Berry Stew', key: '4',
    cost: { berry: 3, wood: 1 },
    blurb: 'Simmered berries over a scrap of wood. Fills the belly, mends scrapes.',
  },
  {
    id: 'cloak', name: 'Pelt Cloak', key: '5',
    cost: { pelt: 2 },
    blurb: 'Warm duskhound pelt. Hunger drains far more slowly while worn.',
  },
];

// What each resource node is called in the HUD and the log.
export const RESOURCE_NAMES = {
  tree: 'pine', rock: 'stone', bush: 'berry bush', fern: 'moonfern',
};

export const ITEM_NAMES = {
  wood: 'Wood', stone: 'Stone', berry: 'Berries', fiber: 'Fiber', pelt: 'Pelt',
};
