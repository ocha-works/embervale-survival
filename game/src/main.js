// Embervale — the game itself: the loop, the clock, the day-night rhythm,
// gathering, fighting, crafting and the win/lose arc. Wren must survive
// five dawns in a valley where the dark hunts.

import { CONFIG, RECIPES, RESOURCE_NAMES } from './config.js';
import { generateWorld, regrowNode } from './world.js';
import { Player, Duskhound, Particles, FloatTexts } from './entities.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { render } from './render.js';
import {
  newInventory, newEquipment, addLoot, craft, canAfford, eatBerry, eatStew,
} from './crafting.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const DEMO = params.get('demo'); // day | night | craft | dawn — staging for screenshots
const SEED = 20261130;

const input = new Input(canvas);
const sounds = new SoundBank();

function newGameState() {
  const world = generateWorld(SEED);
  const cx = (CONFIG.worldCols / 2) * CONFIG.tileSize;
  const cy = (CONFIG.worldRows / 2) * CONFIG.tileSize;
  return {
    world,
    player: new Player(cx, cy),
    wolves: [],
    fires: [],
    particles: new Particles(),
    floats: new FloatTexts(),
    inv: newInventory(),
    equip: newEquipment(),
    phase: 'title',
    craftOpen: false,
    craftRows: [],
    clock: 0, // seconds into the current day/night cycle
    day: 1,
    raining: false,
    darkness: 0,
    isNight: false,
    dayProgress: 0,
    camX: 0,
    camY: 0,
    messages: [],
    stats: { daysSurvived: 0, wolvesRepelled: 0, gathered: 0, crafted: 0 },
    nightSpawned: false,
    time: 0,
    fireCrackleTimer: 0,
  };
}

let state = newGameState();

function log(text) {
  state.messages.push({ text, life: 6 });
  if (state.messages.length > 4) state.messages.shift();
}

function cycleLength() {
  return CONFIG.dayLengthSec + CONFIG.nightLengthSec;
}

function updateClock(dt) {
  state.clock += dt;
  const cycle = cycleLength();
  if (state.clock >= cycle) {
    state.clock -= cycle;
    state.day += 1;
    state.stats.daysSurvived = state.day - 1;
    state.nightSpawned = false;
    state.raining = Math.random() < 0.3;
    sounds.dawnChime();
    log(state.raining ? `Day ${state.day} dawns in the rain.` : `Day ${state.day} dawns clear over the vale.`);
    if (state.day > CONFIG.winDays) {
      state.phase = 'won';
      log('Five dawns survived.');
    }
  }
  state.isNight = state.clock > CONFIG.dayLengthSec;
  state.dayProgress = state.clock / cycle;
  // Darkness ramps in over the first 25 s of night and out in the last 20 s.
  const nightT = state.clock - CONFIG.dayLengthSec;
  if (!state.isNight) {
    state.darkness = 0;
  } else if (nightT < 25) {
    state.darkness = nightT / 25;
  } else if (nightT > CONFIG.nightLengthSec - 20) {
    state.darkness = Math.max(0, (CONFIG.nightLengthSec - nightT) / 20);
  } else {
    state.darkness = 1;
  }
  if (state.isNight && !state.nightSpawned) {
    state.nightSpawned = true;
    spawnNightWolves();
    sounds.nightChime();
    log('Night falls. Something moves at the treeline…');
  }
}

function spawnNightWolves() {
  const count = CONFIG.wolfSpawnPerNight + (state.day - 1);
  const w = CONFIG.worldCols * CONFIG.tileSize;
  const h = CONFIG.worldRows * CONFIG.tileSize;
  for (let i = 0; i < count; i++) {
    let x, y;
    do {
      const edge = Math.floor(Math.random() * 4);
      if (edge === 0) { x = 60 + Math.random() * (w - 120); y = 60; }
      else if (edge === 1) { x = 60 + Math.random() * (w - 120); y = h - 60; }
      else if (edge === 2) { x = 60; y = 60 + Math.random() * (h - 120); }
      else { x = w - 60; y = 60 + Math.random() * (h - 120); }
    } while (Math.hypot(x - state.player.x, y - state.player.y) < 420);
    state.wolves.push(new Duskhound(x, y));
  }
}

function updateNeeds(dt) {
  const p = state.player;
  const drain = CONFIG.hungerDrainPerSec
    * (state.equip.cloak ? 0.55 : 1)
    * (p.sprinting ? 1.6 : 1);
  p.hunger = Math.max(0, p.hunger - drain * dt);
  if (p.hunger <= 0) {
    p.health -= CONFIG.starveDamagePerSec * dt;
  } else if (p.hunger > 70 && p.health < CONFIG.maxHealth) {
    p.health = Math.min(CONFIG.maxHealth, p.health + CONFIG.regenPerSec * dt);
  }
  if (p.health <= 0) {
    p.health = 0;
    state.phase = 'dead';
    log('Wren has fallen.');
  }
}

function updateFires(dt) {
  for (const fire of state.fires) {
    if (!fire.lit) continue;
    fire.fuel -= dt;
    if (fire.fuel <= 0) {
      if ((state.inv.wood || 0) > 0) {
        state.inv.wood -= 1;
        fire.fuel += CONFIG.campfireFuelSec;
        log('The campfire eats a log from your satchel.');
      } else {
        fire.lit = false;
        log('The campfire has gone out — feed it wood, or the dark comes closer.');
      }
    }
    if (Math.random() < dt * 2) {
      state.particles.spawn(fire.x, fire.y - 10, 'ember', 1);
    }
  }
  if (state.equip.torch && state.equip.torchFuel > 0) {
    state.equip.torchFuel -= dt;
    if (state.equip.torchFuel <= 0) {
      state.equip.torch = false;
      log('Your torch has burned down to the grip.');
    }
  }
  state.fireCrackleTimer -= dt;
  if (state.fireCrackleTimer <= 0) {
    state.fireCrackleTimer = 0.4 + Math.random() * 1.2;
    if (state.fires.some((f) => f.lit)) sounds.fireCrackle();
  }
}

function nearestNodeInRange(wx, wy) {
  let best = null;
  let bestD = Infinity;
  for (const node of state.world.nodes) {
    if (!node.alive) continue;
    const d = Math.hypot(node.x - wx, node.y - wy);
    if (d < bestD) { bestD = d; best = node; }
  }
  return bestD <= 130 ? { node: best, dist: bestD } : null;
}

function handleWorldClick(wx, wy) {
  const p = state.player;
  p.swing = 0.28;
  const range = state.equip.spear ? CONFIG.spearRange : CONFIG.attackRange;
  // A duskhound in reach is struck first.
  let wolf = null;
  let wolfD = Infinity;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < wolfD) { wolfD = d; wolf = w; }
  }
  if (wolf && wolfD <= range + 20 && Math.hypot(wolf.x - wx, wolf.y - wy) < 140) {
    const dmg = state.equip.spear ? CONFIG.spearDamage : CONFIG.handDamage;
    wolf.health -= dmg;
    wolf.hitFlash = 0.25;
    const kx = (wolf.x - p.x) / (wolfD || 1);
    const ky = (wolf.y - p.y) / (wolfD || 1);
    wolf.x += kx * 26;
    wolf.y += ky * 26;
    state.particles.spawn(wolf.x, wolf.y - 12, 'leaf', 6);
    sounds.chop();
    if (wolf.health <= 0) {
      state.wolves = state.wolves.filter((w) => w !== wolf);
      state.inv.pelt += 1;
      state.stats.wolvesRepelled += 1;
      state.floats.add(wolf.x, wolf.y - 30, '+1 Pelt', '#ffb347');
      log('A duskhound falls. Its pelt is warm — and useful.');
      sounds.wolfDie();
    } else {
      state.floats.add(wolf.x, wolf.y - 30, `-${dmg}`, '#e2543e');
    }
    return;
  }
  // Otherwise, gather from the nearest resource the click falls on.
  const hit = nearestNodeInRange(wx, wy);
  const pDist = hit ? Math.hypot(hit.node.x - p.x, hit.node.y - p.y) : Infinity;
  if (hit && pDist <= CONFIG.gatherRange) {
    const node = hit.node;
    node.hitsLeft -= 1;
    node.shake = 1;
    sounds.chop();
    state.particles.spawn(node.x, node.y - 20, 'leaf', 4);
    if (node.hitsLeft <= 0) {
      node.alive = false;
      node.regrowIn = CONFIG.saplingRegrowSec;
      addLoot(state.inv, node.yield);
      state.stats.gathered += Object.values(node.yield).reduce((a, b) => a + b, 0);
      const names = Object.entries(node.yield).map(([k, n]) => `+${n} ${k}`).join(', ');
      state.floats.add(node.x, node.y - 40, names, '#ffd23e');
      log(`Gathered ${names} from the ${RESOURCE_NAMES[node.kind]}.`);
      sounds.pickup();
    }
    return;
  }
  if (hit && pDist > CONFIG.gatherRange) {
    log('Too far away — walk closer to gather.');
  }
}

function tryCraft(recipeId) {
  const result = craft(state.inv, state.equip, recipeId);
  if (!result.ok) {
    log(result.message);
    return;
  }
  state.stats.crafted += 1;
  sounds.craft();
  if (recipeId === 'campfire') {
    const p = state.player;
    const fx = p.x + p.facing * 46;
    const fy = p.y + 26;
    state.fires.push({ x: fx, y: fy, lit: true, fuel: CONFIG.campfireFuelSec });
    state.particles.spawn(fx, fy - 10, 'ember', 10);
    log('A campfire catches. Its light is a small country of its own.');
  } else {
    log(result.message);
  }
}

function updateWolves(dt) {
  for (const wolf of state.wolves) {
    wolf.update(dt, state.player, state.fires, state.isNight);
    if (wolf.growlTimer <= 0) {
      wolf.growlTimer = 6 + Math.random() * 8;
      const d = Math.hypot(wolf.x - state.player.x, wolf.y - state.player.y);
      if (d < 520) sounds.growl();
    }
    // A bite lands when a hound reaches Wren.
    const d = Math.hypot(wolf.x - state.player.x, wolf.y - state.player.y);
    if (!wolf.lurk && d < 34 && wolf.biteTimer <= 0 && state.isNight) {
      wolf.biteTimer = CONFIG.wolfBiteCooldownSec;
      state.player.health -= CONFIG.wolfBiteDamage;
      state.player.hurtFlash = 0.5;
      state.floats.add(state.player.x, state.player.y - 44, `-${CONFIG.wolfBiteDamage}`, '#e2543e');
      log('A duskhound bites! Get to the fire — or fight back.');
      sounds.hurt();
      if (state.player.health <= 0) {
        state.player.health = 0;
        state.phase = 'dead';
      }
    }
  }
  // Wolves that fled past the treeline are gone.
  const w = CONFIG.worldCols * CONFIG.tileSize;
  const h = CONFIG.worldRows * CONFIG.tileSize;
  state.wolves = state.wolves.filter((wolf) => {
    if (wolf.fleeing && (wolf.x < 30 || wolf.x > w - 30)) return false;
    return true;
  });
}

function updateCamera() {
  const w = CONFIG.worldCols * CONFIG.tileSize;
  const h = CONFIG.worldRows * CONFIG.tileSize;
  state.camX = Math.max(0, Math.min(w - CONFIG.canvasWidth, state.player.x - CONFIG.canvasWidth / 2));
  state.camY = Math.max(0, Math.min(h - CONFIG.canvasHeight, state.player.y - CONFIG.canvasHeight / 2));
}

function update(dt) {
  state.time += dt;
  for (const m of state.messages) m.life -= dt;
  state.messages = state.messages.filter((m) => m.life > 0);
  state.particles.update(dt);
  state.floats.update(dt);
  for (const node of state.world.nodes) {
    regrowNode(node, dt);
    if (node.shake > 0) node.shake = Math.max(0, node.shake - dt * 4);
  }
  if (state.phase === 'title' || state.phase === 'dead' || state.phase === 'won') return;
  if (state.phase === 'paused') return;
  updateClock(dt);
  state.player.update(dt, input, state.world, state.equip);
  updateNeeds(dt);
  updateFires(dt);
  updateWolves(dt);
  updateCamera();

  // Keyboard shortcuts.
  if (input.wasPressed('c') || input.wasPressed('escape')) {
    state.craftOpen = !state.craftOpen;
    input.clearClicks();
  }
  if (input.wasPressed('p')) {
    state.phase = 'paused';
    return;
  }
  if (input.wasPressed('m')) {
    sounds.setMuted(!sounds.muted);
    log(sounds.muted ? 'Sound off.' : 'Sound on.');
  }
  if (state.craftOpen) {
    for (let i = 0; i < RECIPES.length; i++) {
      if (input.wasPressed(String(i + 1))) tryCraft(RECIPES[i].id);
    }
  } else {
    if (input.wasPressed('1')) {
      const r = eatBerry(state);
      log(r.message);
      if (r.ok) sounds.eat();
    }
    if (input.wasPressed('2')) {
      const r = eatStew(state);
      log(r.message);
      if (r.ok) sounds.eat();
    }
  }

  // Mouse clicks: craft panel first, then the world.
  let click = input.nextClick();
  while (click) {
    sounds.unlock();
    if (state.craftOpen && state.craftRows) {
      const row = state.craftRows.find((r) => click.x >= r.x && click.x <= r.x + r.w && click.y >= r.y && click.y <= r.y + r.h);
      if (row) { tryCraft(row.recipe.id); click = input.nextClick(); continue; }
      state.craftOpen = false;
    }
    handleWorldClick(click.x + state.camX, click.y + state.camY);
    click = input.nextClick();
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  // Title / end screens still take a click to move on.
  if (state.phase === 'title') {
    const click = input.nextClick();
    if (click) {
      sounds.unlock();
      state.phase = 'playing';
      updateCamera();
      log('Day 1 — gather while the sun is up. The night will test you.');
    }
  } else if (state.phase === 'dead' || state.phase === 'won') {
    const click = input.nextClick();
    if (click) {
      sounds.unlock();
      state = newGameState();
      state.phase = 'playing';
      updateCamera();
    }
  } else if (state.phase === 'paused') {
    if (input.wasPressed('p') || input.wasPressed('escape')) state.phase = 'playing';
    input.clearClicks();
  }
  update(dt);
  input.endFrame(); // taps nobody read expire with this frame
  render(ctx, state, state.time);
}

// ---- Screenshot staging -------------------------------------------------
// ?demo=day|night|craft|dawn grows the same vale, then sets a scene the
// game itself renders: a real game state, never a mock-up. The game then
// runs on from there exactly as a player would find it.
function stageDemo(mode) {
  state.phase = 'playing';
  const p = state.player;
  if (mode === 'day') {
    state.clock = CONFIG.dayLengthSec * 0.35;
    Object.assign(state.inv, { wood: 12, stone: 8, berry: 6, fiber: 4, pelt: 2 });
    state.fires.push({ x: p.x + 150, y: p.y + 60, lit: true, fuel: 60 });
    const lurker = new Duskhound(p.x + 420, p.y - 40);
    lurker.lurk = true;
    lurker.facing = -1;
    state.wolves.push(lurker);
    log('Day 1 — gather while the sun is up. The night will test you.');
  } else if (mode === 'night') {
    state.clock = CONFIG.dayLengthSec + 22;
    state.isNight = true;
    state.darkness = 1;
    state.nightSpawned = true;
    Object.assign(state.inv, { wood: 9, stone: 6, berry: 4, fiber: 3, pelt: 2 });
    state.equip.spear = true;
    state.equip.torch = true;
    state.equip.torchFuel = 200;
    p.health = 82;
    p.hunger = 64;
    state.fires.push({ x: p.x + 120, y: p.y + 70, lit: true, fuel: 55 });
    const spots = [[-260, -120], [300, 90], [180, -220]];
    for (const [dx, dy] of spots) state.wolves.push(new Duskhound(p.x + dx, p.y + dy));
    log('Night falls. Something moves at the treeline…');
  } else if (mode === 'craft') {
    state.clock = CONFIG.dayLengthSec * 0.5;
    Object.assign(state.inv, { wood: 14, stone: 9, berry: 7, fiber: 5, pelt: 2, stew: 1 });
    state.equip.spear = true;
    state.craftOpen = true;
    p.x = (CONFIG.worldCols * 0.42) * CONFIG.tileSize;
    p.y = (CONFIG.worldRows * 0.45) * CONFIG.tileSize;
    log('Day 1 — gather while the sun is up. The night will test you.');
  } else if (mode === 'dawn') {
    state.clock = 4;
    state.raining = true;
    Object.assign(state.inv, { wood: 6, stone: 4, berry: 9, fiber: 2 });
    p.x = (CONFIG.worldCols * 0.42) * CONFIG.tileSize;
    p.y = (CONFIG.worldRows * 0.52) * CONFIG.tileSize;
    log('Day 1 dawns in the rain.');
  }
  updateCamera();
}

if (DEMO) stageDemo(DEMO);

// For play-testing and screenshots: the live game state. A getter, so it
// always points at the current run even after a restart replaces it.
Object.defineProperty(window, '__embervale', { get: () => state });
window.__embervaleReady = true;

requestAnimationFrame(frame);
