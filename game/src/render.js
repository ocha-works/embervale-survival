// Rendering for Embervale: the vale itself, its creatures and fires, the
// day-night light, the rain, and a HUD drawn in the same warm palette as
// the world. Everything is canvas 2D; nothing is loaded from a file.

import { CONFIG, ITEM_NAMES, RECIPES } from './config.js';
import { TILE } from './world.js';
import { canAfford } from './crafting.js';

const W = CONFIG.canvasWidth;
const H = CONFIG.canvasHeight;

let lightCanvas = null;
let lightCtx = null;

function grassColor(shade) {
  // Moss greens that vary tile by tile, warmer in meadow patches.
  const g = 122 + Math.floor(shade * 26);
  const r = 96 + Math.floor(shade * 22);
  return `rgb(${r},${g},72)`;
}

function drawTiles(ctx, world, camX, camY, time) {
  const ts = CONFIG.tileSize;
  const x0 = Math.max(0, Math.floor(camX / ts));
  const y0 = Math.max(0, Math.floor(camY / ts));
  const x1 = Math.min(CONFIG.worldCols - 1, Math.ceil((camX + W) / ts));
  const y1 = Math.min(CONFIG.worldRows - 1, Math.ceil((camY + H) / ts));
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const i = ty * CONFIG.worldCols + tx;
      const t = world.tiles[i];
      const sx = tx * ts - camX;
      const sy = ty * ts - camY;
      if (t === TILE.POND) {
        const shimmer = Math.sin(time * 1.4 + tx * 0.7 + ty * 0.5) * 6;
        ctx.fillStyle = `rgb(58,${118 + shimmer},158)`;
        ctx.fillRect(sx, sy, ts, ts);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(sx + 8, sy + 12 + shimmer * 0.4, 26, 3);
        ctx.fillRect(sx + 14, sy + 30 - shimmer * 0.3, 18, 3);
      } else if (t === TILE.MEADOW) {
        ctx.fillStyle = 'rgb(150,178,96)';
        ctx.fillRect(sx, sy, ts, ts);
      } else if (t === TILE.DIRT) {
        ctx.fillStyle = 'rgb(168,138,94)';
        ctx.fillRect(sx, sy, ts, ts);
      } else {
        ctx.fillStyle = grassColor(world.shade[i]);
        ctx.fillRect(sx, sy, ts, ts);
      }
      // A few grass blades on grass and meadow.
      if (t === TILE.GRASS || t === TILE.MEADOW) {
        const s = world.shade[i];
        ctx.strokeStyle = 'rgba(60,90,40,0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx + 10 + s * 20, sy + 30);
        ctx.lineTo(sx + 12 + s * 20, sy + 20);
        ctx.moveTo(sx + 30 + s * 8, sy + 34);
        ctx.lineTo(sx + 32 + s * 8, sy + 24);
        ctx.stroke();
      }
    }
  }
  // Flowers, swaying a little.
  for (const f of world.flowers) {
    const sx = f.x - camX;
    const sy = f.y - camY;
    if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
    const sway = Math.sin(time * 1.2 + f.phase) * 2;
    ctx.strokeStyle = '#4a7a35';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + sway, sy - 9);
    ctx.stroke();
    ctx.fillStyle = f.hue < 0.5 ? '#f2d06b' : '#e88ca0';
    ctx.beginPath();
    ctx.arc(sx + sway, sy - 11, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNode(ctx, node, camX, camY, time) {
  const sx = node.x - camX;
  const sy = node.y - camY;
  if (sx < -80 || sx > W + 80 || sy < -120 || sy > H + 80) return;
  if (!node.alive) {
    // A sapling, growing back.
    ctx.strokeStyle = '#5d8a3c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, sy - 12);
    ctx.stroke();
    ctx.fillStyle = '#7fb069';
    ctx.beginPath();
    ctx.arc(sx, sy - 14, 5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const shakeX = node.shake > 0 ? Math.sin(time * 40) * node.shake * 4 : 0;
  ctx.save();
  ctx.translate(shakeX, 0);
  if (node.kind === 'tree') {
    const tall = node.x % 3 < 1.5; // pines and round oaks alternate
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(sx - 4, sy - 26, 8, 26);
    if (tall) {
      ctx.fillStyle = '#2f6b3a';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 78); ctx.lineTo(sx - 26, sy - 26); ctx.lineTo(sx + 26, sy - 26);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a7d46';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 62); ctx.lineTo(sx - 20, sy - 20); ctx.lineTo(sx + 20, sy - 20);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#3a7d46';
      ctx.beginPath(); ctx.arc(sx, sy - 40, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4c9153';
      ctx.beginPath(); ctx.arc(sx - 12, sy - 48, 14, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + 12, sy - 48, 14, 0, Math.PI * 2); ctx.fill();
    }
  } else if (node.kind === 'rock') {
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath();
    ctx.moveTo(sx - 20, sy); ctx.lineTo(sx - 14, sy - 20); ctx.lineTo(sx + 6, sy - 24);
    ctx.lineTo(sx + 20, sy - 8); ctx.lineTo(sx + 16, sy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a9a9b0';
    ctx.beginPath();
    ctx.moveTo(sx - 14, sy - 20); ctx.lineTo(sx + 6, sy - 24); ctx.lineTo(sx + 10, sy - 12);
    ctx.lineTo(sx - 6, sy - 10); ctx.closePath(); ctx.fill();
  } else if (node.kind === 'bush') {
    ctx.fillStyle = '#2f6b3a';
    ctx.beginPath(); ctx.arc(sx, sy - 10, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f8a4a';
    ctx.beginPath(); ctx.arc(sx - 10, sy - 14, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 10, sy - 14, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e2543e';
    for (const [bx, by] of [[-8, -12], [4, -18], [12, -8], [-2, -6]]) {
      ctx.beginPath(); ctx.arc(sx + bx, sy + by, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (node.kind === 'fern') {
    ctx.strokeStyle = '#57a773';
    ctx.lineWidth = 3;
    for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + Math.sin(a) * 16, sy - 16, sx + Math.sin(a) * 26, sy - 30);
      ctx.stroke();
    }
  }
  ctx.restore();
  // Wear marks: a node shows its remaining hits as pale chips.
  if (node.hitsLeft < node.maxHits) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < node.maxHits - node.hitsLeft; i++) {
      ctx.fillRect(sx - 14 + i * 9, sy - 2, 5, 3);
    }
  }
}

function drawFire(ctx, fire, camX, camY, time) {
  const sx = fire.x - camX;
  const sy = fire.y - camY;
  if (sx < -220 || sx > W + 220 || sy < -220 || sy > H + 220) return;
  // Stone ring.
  ctx.fillStyle = '#8d8d94';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * 20, sy + Math.sin(a) * 10, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!fire.lit) {
    ctx.fillStyle = '#5b4632';
    ctx.fillRect(sx - 12, sy - 4, 24, 5);
    ctx.fillRect(sx - 10, sy - 8, 20, 4);
    return;
  }
  const flick = Math.sin(time * 9) * 2 + Math.sin(time * 23) * 1.2;
  ctx.fillStyle = 'rgba(255,150,50,0.25)';
  ctx.beginPath(); ctx.arc(sx, sy - 8, 44 + flick, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a4a22';
  ctx.save();
  ctx.translate(sx, sy - 4);
  ctx.rotate(0.5); ctx.fillRect(-14, -3, 28, 6);
  ctx.rotate(-1); ctx.fillRect(-14, -3, 28, 6);
  ctx.restore();
  ctx.fillStyle = '#ff7a2a';
  ctx.beginPath();
  ctx.moveTo(sx - 10, sy - 4);
  ctx.quadraticCurveTo(sx - 8, sy - 26 - flick, sx, sy - 30 - flick);
  ctx.quadraticCurveTo(sx + 8, sy - 26 - flick, sx + 10, sy - 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(sx - 5, sy - 4);
  ctx.quadraticCurveTo(sx - 4, sy - 16 - flick * 0.5, sx, sy - 19 - flick * 0.5);
  ctx.quadraticCurveTo(sx + 4, sy - 16 - flick * 0.5, sx + 5, sy - 4);
  ctx.closePath(); ctx.fill();
}

function drawPlayer(ctx, player, equip, camX, camY, time) {
  const sx = player.x - camX;
  const sy = player.y - camY;
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 3 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 2, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  if (player.hurtFlash > 0) ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 30);
  // Cloak and hood: Wren the forager, teal cloak, red scarf.
  ctx.fillStyle = '#2e7d6b';
  ctx.beginPath();
  ctx.moveTo(sx - 11, sy - 2 - bob);
  ctx.quadraticCurveTo(sx - 13, sy - 26 - bob, sx, sy - 30 - bob);
  ctx.quadraticCurveTo(sx + 13, sy - 26 - bob, sx + 11, sy - 2 - bob);
  ctx.closePath(); ctx.fill();
  // Scarf, fluttering behind the direction of travel.
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sx - player.facing * 4, sy - 24 - bob);
  ctx.quadraticCurveTo(
    sx - player.facing * 18, sy - 22 - bob + Math.sin(time * 6) * 2,
    sx - player.facing * 24, sy - 16 - bob + Math.sin(time * 6 + 1) * 3);
  ctx.stroke();
  // Face and hood.
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath(); ctx.arc(sx + player.facing * 2, sy - 32 - bob, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e7d6b';
  ctx.beginPath(); ctx.arc(sx + player.facing * 2, sy - 34 - bob, 8.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#26221f';
  ctx.beginPath(); ctx.arc(sx + player.facing * 5, sy - 33 - bob, 1.4, 0, Math.PI * 2); ctx.fill();
  // Spear in hand, or a small hatchet for chopping.
  if (player.swing > 0) {
    const a = -0.9 + (1 - player.swing / 0.28) * 1.8;
    ctx.save();
    ctx.translate(sx + player.facing * 10, sy - 16 - bob);
    ctx.rotate(player.facing * a);
    if (equip.spear) {
      ctx.strokeStyle = '#8a6b42';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -26); ctx.stroke();
      ctx.fillStyle = '#cfd6dd';
      ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(-4, -24); ctx.lineTo(4, -24); ctx.closePath(); ctx.fill();
    } else {
      ctx.strokeStyle = '#8a6b42';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -12); ctx.stroke();
      ctx.fillStyle = '#9aa0a8';
      ctx.beginPath(); ctx.arc(0, -14, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (equip.spear) {
    ctx.strokeStyle = '#8a6b42';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx + player.facing * 12, sy - 2 - bob);
    ctx.lineTo(sx + player.facing * 12, sy - 40 - bob);
    ctx.stroke();
  }
  // Torch glow in hand.
  if (equip.torch && equip.torchFuel > 0) {
    ctx.fillStyle = '#ffca3a';
    ctx.beginPath(); ctx.arc(sx - player.facing * 12, sy - 14 - bob, 4 + Math.sin(time * 10), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWolf(ctx, wolf, camX, camY, time) {
  const sx = wolf.x - camX;
  const sy = wolf.y - camY;
  const bob = Math.abs(Math.sin(wolf.walkPhase)) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 2, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
  if (wolf.hitFlash > 0) ctx.globalAlpha = 0.6;
  const body = wolf.lurk ? '#3a3348' : '#2c2733';
  // Tail, body, head, ears, legs.
  ctx.strokeStyle = body;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sx - wolf.facing * 16, sy - 14 - bob);
  ctx.quadraticCurveTo(sx - wolf.facing * 26, sy - 10 - bob, sx - wolf.facing * 24, sy - 2 - bob);
  ctx.stroke();
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(sx, sy - 12 - bob, 18, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx + wolf.facing * 16, sy - 18 - bob, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx + wolf.facing * 10, sy - 24 - bob);
  ctx.lineTo(sx + wolf.facing * 13, sy - 32 - bob);
  ctx.lineTo(sx + wolf.facing * 17, sy - 24 - bob);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx + wolf.facing * 18, sy - 25 - bob);
  ctx.lineTo(sx + wolf.facing * 21, sy - 33 - bob);
  ctx.lineTo(sx + wolf.facing * 24, sy - 25 - bob);
  ctx.closePath(); ctx.fill();
  // Ember eyes — the thing you see first in the dark.
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(sx + wolf.facing * 19, sy - 20 - bob, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx + wolf.facing * 23, sy - 20 - bob, 2.2, 0, Math.PI * 2); ctx.fill();
  // Legs, stepping.
  ctx.strokeStyle = body;
  ctx.lineWidth = 4;
  for (const [lx, ph] of [[-10, 0], [-3, Math.PI], [6, 0], [13, Math.PI]]) {
    const step = Math.sin(wolf.walkPhase + ph) * 4;
    ctx.beginPath();
    ctx.moveTo(sx + lx, sy - 6 - bob);
    ctx.lineTo(sx + lx + step, sy + 1);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Health pips above a hurt wolf.
  if (wolf.health < CONFIG.wolfHealth) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(sx - 16, sy - 44, 32, 5);
    ctx.fillStyle = '#e2543e';
    ctx.fillRect(sx - 16, sy - 44, 32 * (wolf.health / CONFIG.wolfHealth), 5);
  }
}

function drawParticles(ctx, particles, camX, camY) {
  for (const p of particles.list) {
    const sx = p.x - camX;
    const sy = p.y - camY;
    if (sx < 0 || sx > W || sy < 0 || sy > H) continue;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.kind === 'ember' ? '#ffb347' : p.kind === 'leaf' ? '#7fb069' : '#f2d06b';
    ctx.fillRect(sx - p.size / 2, sy - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawFloatTexts(ctx, floats, camX, camY) {
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  for (const t of floats.list) {
    ctx.globalAlpha = Math.min(1, t.life);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(t.text, t.x - camX + 1, t.y - camY + 1);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x - camX, t.y - camY);
  }
  ctx.globalAlpha = 1;
}

// Night falls as a dark veil with holes of warm light punched through it.
function drawLighting(ctx, state) {
  const darkness = state.darkness;
  if (darkness <= 0.02) return;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = W;
    lightCanvas.height = H;
    lightCtx = lightCanvas.getContext('2d');
  }
  const lc = lightCtx;
  lc.clearRect(0, 0, W, H);
  lc.globalCompositeOperation = 'source-over';
  lc.fillStyle = `rgba(10,14,40,${0.82 * darkness})`;
  lc.fillRect(0, 0, W, H);
  lc.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r) => {
    const g = lc.createRadialGradient(x, y, r * 0.15, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath(); lc.arc(x, y, r, 0, Math.PI * 2); lc.fill();
  };
  for (const fire of state.fires) {
    if (fire.lit) hole(fire.x - state.camX, fire.y - state.camY, CONFIG.campfireLightRadius);
  }
  if (state.equip.torch && state.equip.torchFuel > 0) {
    hole(state.player.x - state.camX, state.player.y - state.camY, CONFIG.torchLightRadius);
  }
  hole(state.player.x - state.camX, state.player.y - state.camY, 70);
  ctx.drawImage(lightCanvas, 0, 0);
}

function drawRain(ctx, state, time) {
  if (!state.raining) return;
  ctx.strokeStyle = 'rgba(180,200,230,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = ((i * 137 + time * 420) % (W + 40)) - 20;
    const y = ((i * 211 + time * 700) % (H + 40)) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 16);
  }
  ctx.stroke();
}

// ---- HUD ----

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(20,26,18,0.72)';
  ctx.beginPath(); ctx.roundRect(x - 6, y - 6, w + 12, h + 22, 8); ctx.fill();
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f3e6c8';
  ctx.fillText(`${icon} ${label}`, x, y - 8 + 13);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.roundRect(x, y + 12, w, h, 4); ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y + 12, Math.max(0, w * frac), h, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x, y + 12, w, 3);
}

function drawHud(ctx, state) {
  const p = state.player;
  bar(ctx, 18, 14, 210, 12, p.health / CONFIG.maxHealth, '#e2543e', `Health ${Math.ceil(p.health)}`, '♥');
  bar(ctx, 18, 62, 210, 12, p.hunger / CONFIG.maxHunger, '#f2a541', `Food ${Math.ceil(p.hunger)}`, '●');
  // Day dial: a small sun/moon arc in the corner.
  const cx = W - 66, cy = 46;
  ctx.fillStyle = 'rgba(20,26,18,0.72)';
  ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f3e6c8';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.stroke();
  const ang = -Math.PI / 2 + state.dayProgress * Math.PI * 2;
  const dx = cx + Math.cos(ang) * 26;
  const dy = cy + Math.sin(ang) * 26;
  ctx.fillStyle = state.isNight ? '#e8e4f2' : '#ffd23e';
  ctx.beginPath(); ctx.arc(dx, dy, 9, 0, Math.PI * 2); ctx.fill();
  if (state.isNight) {
    ctx.fillStyle = 'rgba(10,14,40,0.9)';
    ctx.beginPath(); ctx.arc(dx + 4, dy - 2, 8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#f3e6c8';
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Day ${state.day}`, cx - 46, cy - 2);
  ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.fillText(state.isNight ? 'Night — stay by the fire' : state.raining ? 'Rain — the fire burns low' : 'Daylight — gather while you can', cx - 46, cy + 16);
  // Objective line under the dial.
  ctx.textAlign = 'right';
  ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.fillStyle = state.day >= CONFIG.winDays ? '#ffd23e' : '#f3e6c8';
  ctx.fillText(state.day >= CONFIG.winDays
    ? 'Last night — survive till dawn!'
    : `Survive ${CONFIG.winDays - state.day + 1} more dawn${CONFIG.winDays - state.day + 1 === 1 ? '' : 's'}`, cx - 46, cy + 36);

  // Inventory strip along the bottom.
  const items = [
    ['wood', '🪵'], ['stone', '🪨'], ['berry', '🫐'], ['fiber', '🌿'], ['pelt', '🦴'],
  ];
  const stripW = 470;
  const sx0 = (W - stripW) / 2;
  ctx.fillStyle = 'rgba(20,26,18,0.78)';
  ctx.beginPath(); ctx.roundRect(sx0, H - 56, stripW, 44, 10); ctx.fill();
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  let x = sx0 + 14;
  for (const [key, glyph] of items) {
    ctx.fillStyle = '#f3e6c8';
    ctx.fillText(`${glyph} ${state.inv[key] || 0}`, x, H - 28);
    x += 78;
  }
  if (state.inv.stew > 0) {
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(`🍲 ${state.inv.stew}`, x, H - 28);
    x += 62;
  }
  // Equipment: spear, torch, cloak.
  ctx.textAlign = 'right';
  const eq = [];
  if (state.equip.spear) eq.push('🗡 Spear');
  if (state.equip.torch && state.equip.torchFuel > 0) eq.push('🔥 Torch');
  if (state.equip.cloak) eq.push('🧥 Cloak');
  ctx.fillStyle = '#cfe3b0';
  ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.fillText(eq.join('  ') || 'Press C to craft', sx0 + stripW - 12, H - 28);

  // Message log, bottom-left.
  ctx.textAlign = 'left';
  ctx.font = '13px "Trebuchet MS", sans-serif';
  let my = H - 66;
  for (let i = state.messages.length - 1; i >= 0; i--) {
    const m = state.messages[i];
    ctx.globalAlpha = Math.min(1, m.life);
    ctx.fillStyle = 'rgba(20,26,18,0.66)';
    const tw = ctx.measureText(m.text).width;
    ctx.beginPath(); ctx.roundRect(14, my - 15, tw + 14, 19, 5); ctx.fill();
    ctx.fillStyle = '#f3e6c8';
    ctx.fillText(m.text, 21, my - 1);
    my -= 23;
  }
  ctx.globalAlpha = 1;
  // Keys reminder, top-left under the bars.
  ctx.fillStyle = 'rgba(243,230,200,0.85)';
  ctx.font = '12px "Trebuchet MS", sans-serif';
  ctx.fillText('Click: gather / fight    C: craft    1: eat berry    2: eat stew    Shift: run', 18, 116);
}

function drawCraftPanel(ctx, state) {
  ctx.fillStyle = 'rgba(12,18,10,0.72)';
  ctx.fillRect(0, 0, W, H);
  const pw = 620, ph = 420;
  const px = (W - pw) / 2, py = (H - ph) / 2;
  ctx.fillStyle = '#f7efdc';
  ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 14); ctx.fill();
  ctx.strokeStyle = '#2e3b26';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#2e3b26';
  ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Craft — what will you make of the day?', W / 2, py + 40);
  ctx.font = '14px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#5a6b4a';
  ctx.fillText('Wood is both your fire and your spear. Choose what the night is worth.', W / 2, py + 62);
  const rows = [];
  RECIPES.forEach((r, i) => {
    const y = py + 92 + i * 62;
    rows.push({ recipe: r, x: px + 16, y: y - 26, w: pw - 32, h: 54 });
    const afford = canAfford(state.inv, r);
    ctx.fillStyle = afford ? '#eef3df' : '#e8e0cc';
    ctx.beginPath(); ctx.roundRect(px + 16, y - 26, pw - 32, 54, 8); ctx.fill();
    ctx.fillStyle = '#2e3b26';
    ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${r.name}`, px + 32, y - 4);
    ctx.font = '13px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#5a6b4a';
    ctx.fillText(r.blurb, px + 32, y + 16);
    const cost = Object.entries(r.cost).map(([k, n]) => `${ITEM_NAMES[k]} ${n}`).join(' + ');
    ctx.textAlign = 'right';
    ctx.fillStyle = afford ? '#2e7d32' : '#b03a2a';
    ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
    ctx.fillText(cost, px + pw - 32, y - 4);
    ctx.fillStyle = '#5a6b4a';
    ctx.font = '13px "Trebuchet MS", sans-serif';
    const have = Object.entries(r.cost).map(([k]) => `${ITEM_NAMES[k]}: ${state.inv[k] || 0}`).join('  ');
    ctx.fillText(have, px + pw - 32, y + 16);
  });
  state.craftRows = rows;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5a6b4a';
  ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.fillText('Click a recipe or press its number — C or Esc closes', W / 2, py + ph - 16);
}

function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(16,24,14,0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px "Trebuchet MS", sans-serif';
  ctx.fillText('EMBERVALE', W / 2, 220);
  ctx.fillStyle = '#f3e6c8';
  ctx.font = 'italic 20px "Trebuchet MS", sans-serif';
  ctx.fillText('A small survival game — five days in a valley that wakes at night', W / 2, 258);
  ctx.font = '16px "Trebuchet MS", sans-serif';
  ctx.fillText('Wren the forager has one satchel, one valley, and five dawns to live through.', W / 2, 310);
  ctx.fillText('Gather wood, stone, berries and moonfern by day. Craft a fire, a spear, a cloak.', W / 2, 336);
  ctx.fillText('When the dark comes, the duskhounds come with it — and they fear the flame.', W / 2, 362);
  ctx.fillStyle = '#cfe3b0';
  ctx.font = '15px "Trebuchet MS", sans-serif';
  ctx.fillText('WASD / arrows — walk · Shift — run · Click — gather, chop, fight', W / 2, 420);
  ctx.fillText('C — craft · 1 — eat a berry · 2 — eat stew · M — mute · P — pause', W / 2, 444);
  const pulse = 0.65 + Math.sin(time * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  ctx.fillText('— Click anywhere to begin —', W / 2, 520);
  ctx.globalAlpha = 1;
}

function drawEnd(ctx, state, won) {
  ctx.fillStyle = won ? 'rgba(20,32,16,0.82)' : 'rgba(24,12,12,0.82)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd23e' : '#e2543e';
  ctx.font = 'bold 52px "Trebuchet MS", sans-serif';
  ctx.fillText(won ? 'Five dawns. You lived.' : 'The vale keeps its own.', W / 2, 240);
  ctx.fillStyle = '#f3e6c8';
  ctx.font = '18px "Trebuchet MS", sans-serif';
  ctx.fillText(
    won
      ? 'Wren walks out of Embervale with a full satchel and every story intact.'
      : 'Wren\'s light went out in the valley. The duskhounds remember the taste of fear.',
    W / 2, 290);
  ctx.font = '16px "Trebuchet MS", sans-serif';
  ctx.fillText(`Days survived: ${state.stats.daysSurvived}   ·   Duskhounds driven off: ${state.stats.wolvesRepelled}   ·   Things gathered: ${state.stats.gathered}   ·   Things crafted: ${state.stats.crafted}`, W / 2, 350);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.fillText('Click to play again', W / 2, 430);
}

export function render(ctx, state, time) {
  ctx.clearRect(0, 0, W, H);
  const camX = state.camX;
  const camY = state.camY;
  drawTiles(ctx, state.world, camX, camY, time);
  // Draw the world in depth order: everything that stands, sorted by feet.
  const drawables = [];
  for (const node of state.world.nodes) drawables.push({ y: node.y, draw: () => drawNode(ctx, node, camX, camY, time) });
  for (const fire of state.fires) drawables.push({ y: fire.y + 4, draw: () => drawFire(ctx, fire, camX, camY, time) });
  for (const wolf of state.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(ctx, wolf, camX, camY, time) });
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state.player, state.equip, camX, camY, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  drawParticles(ctx, state.particles, camX, camY);
  drawFloatTexts(ctx, state.floats, camX, camY);
  drawLighting(ctx, state);
  drawRain(ctx, state, time);
  // Soft vignette so the HUD sits on the same mood as the world.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  if (state.phase === 'playing' || state.phase === 'paused') {
    drawHud(ctx, state);
    if (state.phase === 'paused') {
      ctx.fillStyle = 'rgba(12,18,10,0.6)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f3e6c8';
      ctx.font = 'bold 40px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Paused — the vale waits', W / 2, H / 2);
    }
    if (state.craftOpen) drawCraftPanel(ctx, state);
  } else if (state.phase === 'title') {
    drawTitle(ctx, state, time);
  } else if (state.phase === 'dead' || state.phase === 'won') {
    drawHud(ctx, state);
    drawEnd(ctx, state, state.phase === 'won');
  }
}
