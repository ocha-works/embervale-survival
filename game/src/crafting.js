// Inventory and crafting: the small satchel Wren carries, and the five
// things it can become. Crafting is the game's central choice — wood
// burned as campfire fuel cannot also become a spear.

import { CONFIG, RECIPES, ITEM_NAMES } from './config.js';

export function newInventory() {
  return { wood: 0, stone: 0, berry: 0, fiber: 0, pelt: 0 };
}

export function newEquipment() {
  return { spear: false, torch: false, cloak: false, torchFuel: 0 };
}

export function addLoot(inv, loot) {
  for (const [item, n] of Object.entries(loot)) inv[item] = (inv[item] || 0) + n;
}

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id);
}

export function canAfford(inv, recipe) {
  return Object.entries(recipe.cost).every(([item, n]) => (inv[item] || 0) >= n);
}

export function missingFor(inv, recipe) {
  return Object.entries(recipe.cost)
    .filter(([item, n]) => (inv[item] || 0) < n)
    .map(([item, n]) => `${ITEM_NAMES[item]} ${n - (inv[item] || 0)} more`);
}

// Craft one recipe. Returns { ok, message }. The caller places a
// campfire in the world; everything else lands in the satchel or on Wren.
export function craft(inv, equip, recipeId) {
  const recipe = recipeById(recipeId);
  if (!recipe) return { ok: false, message: 'No such recipe.' };
  if (!canAfford(inv, recipe)) {
    return { ok: false, message: `Need ${missingFor(inv, recipe).join(', ')}.` };
  }
  for (const [item, n] of Object.entries(recipe.cost)) inv[item] -= n;
  if (recipe.id === 'spear') {
    if (equip.spear) return { ok: false, message: 'You already carry a spear.' };
    equip.spear = true;
  } else if (recipe.id === 'torch') {
    equip.torch = true;
    equip.torchFuel = 240; // seconds of flame
  } else if (recipe.id === 'cloak') {
    if (equip.cloak) return { ok: false, message: 'You already wear a pelt cloak.' };
    equip.cloak = true;
  } else if (recipe.id === 'stew') {
    inv.stew = (inv.stew || 0) + 1;
  }
  // Campfires are placed by the caller and consume nothing extra here.
  return { ok: true, message: `Crafted ${recipe.name}.`, recipe };
}

// Eating: berries now, or stew later — the other half of the trade-off.
export function eatBerry(state) {
  if ((state.inv.berry || 0) < 1) return { ok: false, message: 'No berries to eat.' };
  state.inv.berry -= 1;
  state.player.hunger = Math.min(CONFIG.maxHunger, state.player.hunger + 18);
  return { ok: true, message: 'Ate a berry. (+18 food)' };
}

export function eatStew(state) {
  if ((state.inv.stew || 0) < 1) return { ok: false, message: 'No berry stew to eat.' };
  state.inv.stew -= 1;
  state.player.hunger = Math.min(CONFIG.maxHunger, state.player.hunger + 55);
  state.player.health = Math.min(CONFIG.maxHealth, state.player.health + 12);
  return { ok: true, message: 'Ate berry stew. (+55 food, +12 health)' };
}
