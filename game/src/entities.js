// The living things of Embervale: Wren the forager, the duskhounds that
// hunt by night, and the little sparks and leaves the world throws off.

import { CONFIG } from './config.js';
import { isWalkable } from './world.js';

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1; // 1 right, -1 left
    this.walkPhase = 0;
    this.moving = false;
    this.swing = 0; // attack / chop animation timer
    this.swingAngle = 0;
    this.hurtFlash = 0;
    this.health = CONFIG.maxHealth;
    this.hunger = CONFIG.maxHunger;
    this.sprinting = false;
  }

  update(dt, input, world, equip) {
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const len = Math.hypot(mx, my);
    this.moving = len > 0;
    this.sprinting = input.sprint && this.moving && this.hunger > 5;
    if (len > 0) {
      mx /= len; my /= len;
      if (mx !== 0) this.facing = mx > 0 ? 1 : -1;
      const speed = CONFIG.playerSpeed * (this.sprinting ? 1.45 : 1);
      const nx = this.x + mx * speed * dt;
      const ny = this.y + my * speed * dt;
      if (isWalkable(world, nx, this.y)) this.x = nx;
      if (isWalkable(world, this.x, ny)) this.y = ny;
      this.walkPhase += dt * (this.sprinting ? 13 : 9);
    }
    // Keep inside the vale.
    const w = CONFIG.worldCols * CONFIG.tileSize;
    const h = CONFIG.worldRows * CONFIG.tileSize;
    this.x = Math.max(24, Math.min(w - 24, this.x));
    this.y = Math.max(24, Math.min(h - 24, this.y));
    if (this.swing > 0) this.swing -= dt;
    if (this.hurtFlash > 0) this.hurtFlash -= dt;
  }
}

// A duskhound: a lean shadow-beast with ember eyes. It hunts at night,
// keeps its distance from firelight, and flees at dawn.
export class Duskhound {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.health = CONFIG.wolfHealth;
    this.speed = CONFIG.wolfSpeed;
    this.biteTimer = 0;
    this.facing = -1;
    this.walkPhase = Math.random() * 6;
    this.lurk = false; // daylight lurking: watches, never attacks
    this.fleeing = false;
    this.hitFlash = 0;
    this.growlTimer = 2 + Math.random() * 4;
  }

  update(dt, player, fires, isNight) {
    if (this.biteTimer > 0) this.biteTimer -= dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    this.growlTimer -= dt;
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (this.lurk) return; // stands at the treeline, watching
    if (!isNight) {
      // Dawn breaks: run for the treeline and vanish.
      this.fleeing = true;
      const fx = this.x < player.x ? -1 : 1;
      this.x += fx * this.speed * 1.3 * dt;
      this.facing = fx;
      this.walkPhase += dt * 11;
      return;
    }
    // Firelight is a wall: steer away from any lit campfire.
    let steerX = 0, steerY = 0;
    for (const fire of fires) {
      if (!fire.lit) continue;
      const fdx = this.x - fire.x;
      const fdy = this.y - fire.y;
      const fd = Math.hypot(fdx, fdy);
      if (fd < CONFIG.wolfFleeLightRadius) {
        steerX += (fdx / (fd || 1)) * 1.6;
        steerY += (fdy / (fd || 1)) * 1.6;
      }
    }
    let mx = dx / dist + steerX;
    let my = dy / dist + steerY;
    const ml = Math.hypot(mx, my) || 1;
    mx /= ml; my /= ml;
    // A lit torch in the player's hand keeps them at arm's length.
    const stopDist = 34;
    if (dist > stopDist) {
      this.x += mx * this.speed * dt;
      this.y += my * this.speed * dt;
      this.walkPhase += dt * 10;
    }
    if (mx !== 0) this.facing = mx > 0 ? 1 : -1;
  }
}

// Drifting motes: embers from a fire, leaves from a chopped tree,
// petals on the wind. Pure decoration, pooled per frame.
export class Particles {
  constructor() { this.list = []; }
  spawn(x, y, kind, n) {
    for (let i = 0; i < n; i++) {
      this.list.push({
        x, y, kind,
        vx: (Math.random() - 0.5) * 60,
        vy: kind === 'ember' ? -40 - Math.random() * 40 : (Math.random() - 0.5) * 60,
        life: 0.5 + Math.random() * 0.7,
        maxLife: 1,
        size: 2 + Math.random() * 3,
      });
    }
    if (this.list.length > 400) this.list.splice(0, this.list.length - 400);
  }
  update(dt) {
    for (const p of this.list) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }
}

// Floating "+3 Wood" labels that rise and fade where things happen.
export class FloatTexts {
  constructor() { this.list = []; }
  add(x, y, text, color) {
    this.list.push({ x, y, text, color: color || '#fff', life: 1.4 });
    if (this.list.length > 24) this.list.shift();
  }
  update(dt) {
    for (const t of this.list) { t.y -= 26 * dt; t.life -= dt; }
    this.list = this.list.filter((t) => t.life > 0);
  }
}
