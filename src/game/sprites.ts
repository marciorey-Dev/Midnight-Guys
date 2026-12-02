import { PLAYER_COLORS } from './settings';
import { Bullet, DropItem, LightPulse, Obstacle, Particle, Player, Zombie } from './types';

// Ordered 4x4 Bayer dithering matrix normalized 0..15
const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

// Deterministic integer hash for procedural pixel texture
function hash2d(x: number, y: number, seed = 0): number {
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) ^ 0x5bf03635;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

/**
 * Draws a crisp 2.5D top-down voxel prism:
 * - top face at (x, y - h, w, d)
 * - south extruded front face at (x, y + d - h, w, h)
 */
function drawVoxel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  topColor: string,
  frontColor: string,
  highlightTop?: string
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  if (h > 0) {
    ctx.fillStyle = frontColor;
    ctx.fillRect(rx, ry + d - h, w, h);
  }
  ctx.fillStyle = topColor;
  ctx.fillRect(rx, ry - h, w, d);
  if (highlightTop) {
    ctx.fillStyle = highlightTop;
    ctx.fillRect(rx, ry - h, w, 1);
  }
}

/**
 * Pre-renders the forest campsite ground canvas for crisp 60fps drawing.
 */
export function buildGroundCanvas(
  width: number,
  height: number,
  obstacles: Obstacle[],
  seed = 1
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);

  // Draw 2x2 pixel tiles for organic forest floor
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const dx = x - cx;
      const dy = (y - cy) * 1.15;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const n = hash2d(x >> 1, y >> 1, seed);

      let color = '#172318';

      if (dist < 28 + (n - 0.5) * 6) {
        if (dist < 14) {
          color = n > 0.5 ? '#2b211c' : '#241b17';
        } else {
          color = n > 0.65 ? '#3d2c21' : n > 0.3 ? '#34251c' : '#2b1e17';
        }
      } else if (dist < 62 + (n - 0.5) * 14) {
        if (n > 0.72) color = '#2c291d';
        else if (n > 0.4) color = '#202d1d';
        else color = '#1b2719';
      } else {
        if (n > 0.86) color = '#213320';
        else if (n > 0.55) color = '#182619';
        else if (n > 0.2) color = '#142016';
        else color = '#101a12';
      }

      ctx.fillStyle = color;
      ctx.fillRect(x, y, 2, 2);

      if (dist > 34 && n > 0.945) {
        ctx.fillStyle = '#2d4728';
        ctx.fillRect(x, y - 1, 1, 2);
      } else if (dist > 22 && dist < 74 && n < 0.025) {
        ctx.fillStyle = '#4f4842';
        ctx.fillRect(x, y, 2, 1);
      }
    }
  }

  // Subtle baked AO shadows under obstacles
  ctx.fillStyle = 'rgba(4, 7, 6, 0.45)';
  for (const obs of obstacles) {
    const ox = Math.round(obs.x);
    const oy = Math.round(obs.y);
    const r = Math.round(obs.radius + 3);
    ctx.fillRect(ox - r, oy - Math.floor(r * 0.4), r * 2, Math.floor(r * 0.9));
  }

  return canvas;
}

export function drawObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle) {
  const shakeX =
    obs.shakeTimer && obs.shakeTimer > 0
      ? Math.round(Math.sin(obs.shakeTimer * 62) * 2.2)
      : 0;
  const x = Math.round(obs.x) + shakeX;
  const y = Math.round(obs.y);

  if (obs.kind === 'pine') {
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(Math.round(obs.x) - 8, y - 2, 16, 6);

    // Trunk voxel (anchored slightly less shaken than crown)
    drawVoxel(ctx, Math.round(obs.x) - 2 + Math.round(shakeX * 0.4), y - 2, 4, 3, 5, '#5c3a24', '#3d2415');

    // Tier 1 (bottom foliage)
    drawVoxel(ctx, x - 8, y - 7, 16, 7, 4, '#1f4226', '#122918', '#295732');
    // Tier 2 (middle foliage)
    drawVoxel(ctx, x - 6, y - 12, 12, 6, 4, '#27522f', '#17361f', '#34693c');
    // Tier 3 (top crown)
    drawVoxel(ctx, x - 4, y - 16, 8, 4, 3, '#326639', '#1e4225', '#427d48');
    // Tip voxel
    drawVoxel(ctx, x - 2, y - 19, 4, 2, 2, '#437c48', '#29522e');

    // Chopping progress bar above pine when actively chopped
    if (obs.chopProgress && obs.chopProgress > 0) {
      const pct = Math.min(1, obs.chopProgress / 2.5);
      const bx = Math.round(obs.x) - 7;
      const by = y - 24;
      ctx.fillStyle = '#090b10';
      ctx.fillRect(bx - 1, by - 1, 16, 4);
      ctx.fillStyle = '#252a38';
      ctx.fillRect(bx, by, 14, 2);
      ctx.fillStyle = '#e0a94f';
      ctx.fillRect(bx, by, Math.max(1, Math.round(14 * pct)), 2);
    }
  } else if (obs.kind === 'rock') {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x - 7, y - 2, 14, 5);
    if (obs.variant % 2 === 0) {
      drawVoxel(ctx, x - 6, y - 4, 12, 6, 4, '#6a727d', '#444a54', '#86909c');
      drawVoxel(ctx, x - 4, y - 6, 7, 4, 3, '#7b8491', '#545b66', '#9aa4b2');
    } else {
      drawVoxel(ctx, x - 5, y - 4, 10, 6, 3, '#636a75', '#3e434d', '#7f8896');
      drawVoxel(ctx, x - 2, y - 6, 6, 3, 3, '#777f8c', '#4e5561');
    }
  } else if (obs.kind === 'bush') {
    // Woodland Bush
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(x - 6, y - 1, 12, 4);
    drawVoxel(ctx, x - 6, y - 4, 12, 6, 3, '#285c2d', '#16361a', '#387a3e');
    drawVoxel(ctx, x - 4, y - 6, 8, 4, 3, '#34733a', '#1d4522', '#47944e');
    if (obs.variant % 2 === 0) {
      ctx.fillStyle = '#c94c4c';
      ctx.fillRect(x - 2, y - 7, 1, 1);
      ctx.fillRect(x + 2, y - 5, 1, 1);
    }
  } else {
    // Stump
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(x - 5, y - 1, 10, 4);
    drawVoxel(ctx, x - 4, y - 3, 8, 5, 3, '#c79963', '#523420', '#dbb27d');
    ctx.fillStyle = '#9c6e44';
    ctx.fillRect(x - 2, y - 5, 4, 2);
  }
}

export function drawWoodpile(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  woodpileFuel: number
) {
  const x = Math.round(wx);
  const y = Math.round(wy);

  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fillRect(x - 10, y - 1, 20, 6);

  drawVoxel(ctx, x - 9, y - 2, 18, 5, 2, '#5c3c24', '#382213', '#754d2f');

  const logCount = Math.min(6, Math.ceil(woodpileFuel / 10));
  if (logCount >= 1) drawVoxel(ctx, x - 7, y - 4, 6, 3, 2, '#8a532c', '#4d2b14', '#e0b379');
  if (logCount >= 2) drawVoxel(ctx, x - 1, y - 4, 6, 3, 2, '#7d4925', '#472711', '#d9aa70');
  if (logCount >= 3) drawVoxel(ctx, x + 2, y - 4, 6, 3, 2, '#91582f', '#522f17', '#e6ba7e');
  if (logCount >= 4) drawVoxel(ctx, x - 5, y - 6, 6, 3, 2, '#9c5d32', '#542f16', '#ebbf86');
  if (logCount >= 5) drawVoxel(ctx, x + 1, y - 6, 6, 3, 2, '#854e28', '#4a2913', '#deb076');
  if (logCount >= 6) drawVoxel(ctx, x - 2, y - 8, 6, 3, 2, '#a86739', '#5c3419', '#f0c790');
}

export function drawCampfire(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  fireFuel: number,
  time: number,
  blueFlame = false
) {
  const x = Math.round(cx);
  const y = Math.round(cy);

  const isOut = fireFuel <= 0;
  const intensity = isOut ? 0 : Math.max(1, Math.min(6, Math.ceil((fireFuel / 100) * 6)));

  // Warm (or blue) ground glow ring directly under stones
  if (!isOut) {
    if (blueFlame) {
      ctx.fillStyle = 'rgba(48, 178, 255, 0.28)';
    } else {
      ctx.fillStyle = intensity >= 4 ? 'rgba(255, 118, 24, 0.22)' : 'rgba(220, 80, 15, 0.13)';
    }
    ctx.fillRect(x - 14, y - 8, 28, 16);
  }

  // Stone ring (8 voxel stones)
  const stoneOffsets = [
    [-9, -4],
    [-4, -6],
    [3, -6],
    [7, -4],
    [7, 2],
    [3, 4],
    [-4, 4],
    [-9, 2],
  ];
  for (const [sx, sy] of stoneOffsets) {
    drawVoxel(ctx, x + sx, y + sy, 3, 3, 2, '#7c828d', '#494e57', '#9aa1ad');
  }

  // Charcoal ember bed
  ctx.fillStyle = isOut ? '#1f1918' : blueFlame ? '#0e365c' : fireFuel > 15 ? '#5c1a0e' : '#36130c';
  ctx.fillRect(x - 5, y - 3, 10, 6);
  ctx.fillStyle = isOut ? '#33201b' : blueFlame ? '#1e88e5' : fireFuel > 40 ? '#e04e16' : '#85240c';
  ctx.fillRect(x - 3, y - 2, 6, 4);

  // Crossed voxel logs
  drawVoxel(ctx, x - 6, y - 2, 12, 3, 2, isOut ? '#3b281c' : '#693d22', '#2b190e');
  drawVoxel(ctx, x - 2, y - 4, 4, 8, 2, isOut ? '#422c1e' : '#7a4929', '#301b0e');

  if (isOut) {
    // Faint dim ember pixel so player can always spot the extinguished pit
    ctx.fillStyle = '#732914';
    ctx.fillRect(x - 1, y - 2, 2, 1);
    return;
  }

  // Animated voxel flames scaled by fuel (1..100)
  const flicker = Math.sin(time * 13) * 0.5 + Math.cos(time * 21) * 0.5;
  const flameH = 2.5 + intensity * 1.45 + flicker * (0.5 + intensity * 0.14) + (blueFlame ? 2 : 0);
  const flameW = Math.min(9, 2 + Math.floor(intensity * 0.95) + (blueFlame ? 1 : 0));

  const f1 = Math.max(2, Math.round(flameH));
  const halfW = Math.floor(flameW / 2);
  ctx.fillStyle = blueFlame ? '#1a6dff' : '#d93d14';
  ctx.fillRect(x - halfW, y - f1, flameW, f1);

  const f2 = Math.max(1, Math.round(flameH * 0.72));
  const sway = Math.round(Math.sin(time * 16));
  ctx.fillStyle = blueFlame ? '#47c8ff' : '#ff9119';
  ctx.fillRect(x - Math.max(1, halfW - 1) + sway, y - f2, Math.max(2, flameW - 2), f2);

  if (fireFuel > 15 || blueFlame) {
    const f3 = Math.max(2, Math.round(flameH * 0.42));
    ctx.fillStyle = blueFlame ? '#dcf8ff' : '#fff099';
    ctx.fillRect(x - 1, y - f3, 2, f3);
  }

  // Rising pixel sparks from campfire
  if (fireFuel > 15 || blueFlame) {
    const sparkCount = Math.min(5, Math.ceil(intensity / 1.5));
    for (let i = 0; i < sparkCount; i++) {
      const cycle = (time * 1.6 + i * 0.37) % 1;
      const sx = x + Math.round(Math.sin(time * 5 + i * 2.1) * (2 + intensity * 0.4));
      const sy = y - Math.round(4 + cycle * (8 + intensity * 2));
      ctx.fillStyle = blueFlame
        ? cycle < 0.5
          ? '#c7f5ff'
          : '#38b6ff'
        : cycle < 0.5
          ? '#ffe373'
          : '#ff7b24';
      ctx.fillRect(sx, sy, 1, 1);
    }
  }
}

export function drawCampfireFeedBar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number,
  active: boolean
) {
  if (!active || progress <= 0) return;
  const x = Math.round(cx);
  const y = Math.round(cy - 20);
  const barW = 20;
  const bx = x - Math.floor(barW / 2);

  ctx.fillStyle = '#090b10';
  ctx.fillRect(bx - 1, y - 1, barW + 2, 5);
  ctx.fillStyle = '#252a38';
  ctx.fillRect(bx, y, barW, 3);

  const fillW = Math.max(1, Math.min(barW, Math.round(barW * progress)));
  ctx.fillStyle = '#ffaa33';
  ctx.fillRect(bx, y, fillW, 3);
  ctx.fillStyle = '#fff099';
  ctx.fillRect(bx, y, fillW, 1);
}

export function drawDropItem(ctx: CanvasRenderingContext2D, item: DropItem, time: number) {
  const bob = Math.round(Math.sin(time * 4.5 + item.bobPhase) * 1.3);
  const x = Math.round(item.x);
  const y = Math.round(item.y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(x - 4, y + 1, 8, 3);

  if (item.kind === 'branch') {
    // Galho (thin forked branch)
    drawVoxel(ctx, x - 4, y - 1 + bob, 8, 2, 2, '#965c32', '#522f17', '#b57445');
    ctx.fillStyle = '#754421';
    ctx.fillRect(x - 1, y - 3 + bob, 2, 2);
  } else if (item.kind === 'trunk') {
    // Tronco pesado (+30)
    drawVoxel(ctx, x - 5, y - 3 + bob, 10, 5, 4, '#7d4623', '#472510', '#a36034');
    ctx.fillStyle = '#e6ba7e';
    ctx.fillRect(x + 3, y - 6 + bob, 2, 4);
  } else if (item.kind === 'ember') {
    // Brasa Rara (glowing bright orange/white core)
    const pulse = Math.sin(time * 9 + item.bobPhase) > 0;
    ctx.fillStyle = 'rgba(255, 130, 30, 0.32)';
    ctx.fillRect(x - 5, y - 5 + bob, 10, 8);
    drawVoxel(
      ctx,
      x - 3,
      y - 2 + bob,
      6,
      4,
      3,
      pulse ? '#ff9d2e' : '#ff6f19',
      '#8f260b',
      '#fff5b0'
    );
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y - 4 + bob, 2, 2);
  } else if (item.kind === 'torch') {
    // Portable torch item
    drawVoxel(ctx, x - 1, y - 3 + bob, 2, 5, 2, '#854e28', '#4a2913');
    ctx.fillStyle = '#ff8822';
    ctx.fillRect(x - 2, y - 6 + bob, 4, 3);
    ctx.fillStyle = '#ffe875';
    ctx.fillRect(x - 1, y - 5 + bob, 2, 2);
  } else {
    // Zombie remains
    drawVoxel(ctx, x - 4, y - 2 + bob, 7, 4, 2, '#5c854e', '#324a2b', '#7dad6c');
    drawVoxel(ctx, x - 2, y - 4 + bob, 4, 3, 2, '#cfc8b0', '#8f8875', '#ebe4ce');
    ctx.fillStyle = '#8a2631';
    ctx.fillRect(x + 1, y - 3 + bob, 2, 2);
  }
}

export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number,
  isCoop = false,
  carriedPlayerColorId?: Player['colorId']
) {
  const x = Math.round(player.x);
  const y = Math.round(player.y);
  const theme = PLAYER_COLORS[player.colorId] ?? PLAYER_COLORS.red;

  if (player.eliminated) {
    // Ash / bone marker where sacrificed or dead player fell
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(x - 4, y - 1, 8, 3);
    ctx.fillStyle = '#6c707a';
    ctx.fillRect(x - 2, y - 2, 4, 2);
    return;
  }

  if (player.downed) {
    if (player.carriedByPlayerId !== null) {
      // Drawn slung on carrier's shoulders instead
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 6, y - 2, 12, 4);
    drawVoxel(ctx, x - 5, y - 3, 10, 4, 2, theme.top, theme.front);
    drawVoxel(ctx, x - 6, y - 4, 4, 3, 2, '#f0c497', '#bd8b61');

    // Pulsing SOS indicator & revive bar
    const pulse = Math.sin(time * 8) > 0;
    ctx.font = 'bold 5px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = pulse ? '#ff5544' : '#ffaa55';
    ctx.fillText('SOS', x, y - 8);

    if (player.sacrificeProgress > 0) {
      const pct = Math.min(1, player.sacrificeProgress / 1.5);
      const bx = x - 8;
      const by = y + 4;
      ctx.fillStyle = '#090b10';
      ctx.fillRect(bx - 1, by - 1, 18, 4);
      ctx.fillStyle = '#252a38';
      ctx.fillRect(bx, by, 16, 2);
      ctx.fillStyle = '#47c8ff';
      ctx.fillRect(bx, by, Math.max(1, Math.round(16 * pct)), 2);
    } else if (player.reviveProgress > 0) {
      const pct = Math.min(1, player.reviveProgress);
      const bx = x - 8;
      const by = y + 4;
      ctx.fillStyle = '#090b10';
      ctx.fillRect(bx - 1, by - 1, 18, 4);
      ctx.fillStyle = '#252a38';
      ctx.fillRect(bx, by, 16, 2);
      ctx.fillStyle = '#52e07c';
      ctx.fillRect(bx, by, Math.max(1, Math.round(16 * pct)), 2);
    }
    return;
  }

  if (!player.alive) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - 5, y - 2, 10, 4);
    drawVoxel(ctx, x - 3, y - 3, 6, 4, 2, theme.front, '#1a1d24');
    return;
  }

  if (player.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0) {
    return;
  }

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(x - 5, y - 1, 10, 4);

  const isMoving = Math.abs(player.vx) > 1 || Math.abs(player.vy) > 1;
  const step = isMoving ? Math.sin(player.walkPhase) : 0;
  const leftLegY = step > 0.25 ? -1 : 0;
  const rightLegY = step < -0.25 ? -1 : 0;
  const bodyBob = isMoving ? Math.round(Math.abs(Math.sin(player.walkPhase)) * 1) : 0;

  // Boots / legs
  ctx.fillStyle = '#242b38';
  ctx.fillRect(x - 3, y - 3 + leftLegY, 2, 3);
  ctx.fillRect(x + 1, y - 3 + rightLegY, 2, 3);

  // Torso
  drawVoxel(ctx, x - 4, y - 7 - bodyBob, 8, 5, 5, theme.top, theme.front, theme.highlight);

  // Backpack
  const facingUp = Math.sin(player.aimAngle) < -0.2;
  if (!facingUp) {
    ctx.fillStyle = '#5c4932';
    ctx.fillRect(x - 3, y - 10 - bodyBob, 6, 2);
  }

  // Head
  drawVoxel(ctx, x - 3, y - 12 - bodyBob, 6, 5, 4, '#f0c497', '#bd8b61');

  // Camper cap
  drawVoxel(
    ctx,
    x - 4,
    y - 14 - bodyBob,
    8,
    5,
    2,
    theme.hatTop,
    theme.hatFront,
    theme.hatHighlight
  );

  // Eyes
  const lookX = Math.round(Math.cos(player.aimAngle) * 1.2);
  if (!facingUp) {
    ctx.fillStyle = '#1b1d24';
    ctx.fillRect(x - 2 + lookX, y - 11 - bodyBob, 1, 2);
    ctx.fillRect(x + 1 + lookX, y - 11 - bodyBob, 1, 2);
  }

  // Visual indicator: carrying downed player, carrying heavy trunk(s), swinging torch/axe, or holding rifle
  if (carriedPlayerColorId) {
    const cTheme = PLAYER_COLORS[carriedPlayerColorId] ?? PLAYER_COLORS.blue;
    drawVoxel(ctx, x - 6, y - 17 - bodyBob, 12, 4, 3, cTheme.top, cTheme.front);
    drawVoxel(ctx, x - 7, y - 18 - bodyBob, 4, 3, 2, '#f0c497', '#bd8b61');
    if (player.sacrificeProgress > 0) {
      const pct = Math.min(1, player.sacrificeProgress / 1.5);
      const bx = x - 8;
      const by = y - 24 - bodyBob;
      ctx.fillStyle = '#090b10';
      ctx.fillRect(bx - 1, by - 1, 18, 4);
      ctx.fillStyle = '#252a38';
      ctx.fillRect(bx, by, 16, 2);
      ctx.fillStyle = '#47c8ff';
      ctx.fillRect(bx, by, Math.max(1, Math.round(16 * pct)), 2);
    }
  } else if (player.carriedTrunks > 0) {
    drawVoxel(ctx, x - 6, y - 17 - bodyBob, 12, 4, 4, '#874c26', '#4a2610', '#ab683a');
    ctx.fillStyle = '#e8bd82';
    ctx.fillRect(x + 4, y - 20 - bodyBob, 2, 3);
    if (player.carriedTrunks >= 2) {
      drawVoxel(ctx, x - 6, y - 22 - bodyBob, 12, 4, 4, '#99582e', '#572d14', '#bd7646');
      ctx.fillStyle = '#f2c991';
      ctx.fillRect(x + 4, y - 25 - bodyBob, 2, 3);
    }
  } else if (player.torchSwingTimer > 0) {
    drawActiveTorch(ctx, x, y - 7 - bodyBob, player.aimAngle, time, player.torchSwingTimer);
  } else if (player.axeSwingTimer > 0) {
    drawAxe(ctx, x, y - 7 - bodyBob, player.aimAngle, player.axeSwingTimer);
  } else {
    drawWeapon(ctx, x, y - 7 - bodyBob, player.aimAngle, player.recoilOffset, player.reloadTimer > 0);
  }

  // Active raised portable torch held in off-hand when not swinging it
  if (player.torchActive && player.torchSwingTimer <= 0 && !carriedPlayerColorId && player.carriedTrunks === 0) {
    const tx = x + (Math.cos(player.aimAngle) >= 0 ? -5 : 4);
    const ty = y - 10 - bodyBob;
    ctx.fillStyle = '#703d1d';
    ctx.fillRect(tx, ty + 2, 2, 4);
    const fl = Math.sin(time * 20 + player.id) > 0 ? 1 : 0;
    ctx.fillStyle = '#ff771c';
    ctx.fillRect(tx - 1, ty - 1 - fl, 4, 3 + fl);
    ctx.fillStyle = '#fff18c';
    ctx.fillRect(tx, ty - fl, 2, 2);
  } else if (!player.torchActive && player.pocketEmbers > 0) {
    ctx.fillStyle = '#ff9c33';
    ctx.fillRect(x + 4, y - 7 - bodyBob, 2, 2);
  }

  // Stunned dizzy pixel stars above head (1s melee knock)
  if (player.stunTimer > 0) {
    const s1x = Math.round(x + Math.cos(time * 12) * 5);
    const s2x = Math.round(x - Math.cos(time * 12) * 5);
    const sy = y - (player.carriedTrunks >= 2 ? 27 : 18) - bodyBob;
    ctx.fillStyle = '#fff275';
    ctx.fillRect(s1x, sy, 2, 2);
    ctx.fillStyle = '#ffaa33';
    ctx.fillRect(s2x, sy - 1, 2, 2);
  }

  // Subtle player ID tag in Co-op mode
  if (isCoop) {
    const tagY =
      y -
      (player.carriedTrunks >= 2 ? 28 : player.carriedTrunks === 1 || carriedPlayerColorId ? 23 : 19) -
      bodyBob;
    ctx.font = 'bold 5px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090b10';
    ctx.fillText(`J${player.id}`, x + 1, tagY + 1);
    ctx.fillStyle = theme.uiHex;
    ctx.fillText(`J${player.id}`, x, tagY);
  }

  // Reload bar
  if (player.carriedTrunks === 0 && !carriedPlayerColorId && player.reloadTimer > 0) {
    const pct = 1 - Math.min(1, player.reloadTimer / player.reloadDuration);
    const barW = 12;
    const bx = x - 6;
    const by = y + 4;
    ctx.fillStyle = '#0c0f17';
    ctx.fillRect(bx - 1, by - 1, barW + 2, 4);
    ctx.fillStyle = '#383d4d';
    ctx.fillRect(bx, by, barW, 2);
    ctx.fillStyle = '#ffb84d';
    ctx.fillRect(bx, by, Math.round(barW * pct), 2);
  }
}

function drawActiveTorch(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  angle: number,
  time: number,
  swingTimer: number
) {
  ctx.save();
  ctx.translate(px, py);
  const swingOffset = Math.sin(swingTimer * 22) * 0.9;
  ctx.rotate(angle + swingOffset);

  ctx.fillStyle = '#8a5129';
  ctx.fillRect(2, -1, 8, 2);
  const fl = Math.sin(time * 24) > 0 ? 1 : 0;
  ctx.fillStyle = '#ff771c';
  ctx.fillRect(9, -3 - fl, 4, 5);
  ctx.fillStyle = '#fff59c';
  ctx.fillRect(10, -2, 2, 3);

  ctx.restore();
}

function drawAxe(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  angle: number,
  swingTimer: number
) {
  ctx.save();
  ctx.translate(px, py);
  const swingOffset = Math.sin(swingTimer * 18) * 0.85;
  ctx.rotate(angle + swingOffset);

  // Wooden axe handle
  ctx.fillStyle = '#8a5129';
  ctx.fillRect(2, -1, 8, 2);
  // Steel axe blade
  ctx.fillStyle = '#c9d4e3';
  ctx.fillRect(8, -4, 3, 5);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(10, -4, 1, 4);

  ctx.restore();
}

function drawWeapon(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  angle: number,
  recoilOffset: number,
  isReloading: boolean
) {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(angle);

  const rx = Math.round(-recoilOffset);
  ctx.fillStyle = '#7a4522';
  ctx.fillRect(rx + 2, -1, 4, 2);
  ctx.fillStyle = isReloading ? '#586070' : '#9aa4b5';
  ctx.fillRect(rx + 5, -1, 7, 2);
  ctx.fillStyle = isReloading ? '#737c8f' : '#cfd7e6';
  ctx.fillRect(rx + 5, -1, 6, 1);

  ctx.restore();
}

export function drawZombie(ctx: CanvasRenderingContext2D, z: Zombie, time: number) {
  const x = Math.round(z.x);
  const y = Math.round(z.y);

  // Emerging from ground in total darkness
  if (z.emergeTimer > 0) {
    const progress = 1 - Math.min(1, z.emergeTimer / 0.55);
    const emergeH = Math.max(2, Math.round(progress * 11));
    ctx.fillStyle = '#332419';
    ctx.fillRect(x - 6, y - 2, 12, 4);
    ctx.fillStyle = '#4d3726';
    ctx.fillRect(x - 4, y - 3, 8, 2);
    ctx.fillStyle = '#6d995c';
    ctx.fillRect(x - 3, y - emergeH, 6, Math.min(4, emergeH));
    if (emergeH > 4) {
      ctx.fillStyle = '#3a4a42';
      ctx.fillRect(x - 4, y - emergeH + 4, 8, emergeH - 4);
    }
    return;
  }

  if (z.kind === 'gnawer') {
    // Roedor de Lenha (hunched woodland wood-thief)
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(x - 5, y - 1, 10, 3);

    if (z.hitFlash > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 4, y - 9, 8, 8);
      return;
    }

    const scurry = Math.round(Math.abs(Math.sin(z.walkPhase * 1.4)) * 1);
    const dir = Math.sign(z.vx) || 1;
    ctx.fillStyle = '#8c6958';
    ctx.fillRect(x - dir * 5, y - 3 - scurry, 3, 1);
    drawVoxel(ctx, x - 4, y - 5 - scurry, 8, 5, 4, '#6e4e37', '#422c1d', '#8c6649');
    drawVoxel(ctx, x + dir * 2 - 2, y - 6 - scurry, 4, 3, 3, '#825d42', '#523826');
    ctx.fillStyle = '#fff5d6';
    ctx.fillRect(x + dir * 4, y - 4 - scurry, 1, 2);
    ctx.fillStyle = '#ffaa22';
    ctx.fillRect(x + dir * 2, y - 7 - scurry, 1, 1);

    if (z.stolenFuel > 0) {
      drawVoxel(ctx, x - 3, y - 10 - scurry, 6, 3, 3, '#9c5d32', '#542f16', '#e0b379');
    }

    if (z.burnTimer > 0) {
      drawBurnOverlay(ctx, x, y - 5, time);
    }
    return;
  }

  // Standard Voxel Zombie
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(x - 5, y - 1, 10, 4);

  const shamble = Math.sin(z.walkPhase);
  const bob = Math.round(Math.abs(shamble) * 1);
  const leftLegY = shamble > 0.25 ? -1 : 0;
  const rightLegY = shamble < -0.25 ? -1 : 0;

  if (z.hitFlash > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 4, y - 14 - bob, 8, 13);
    return;
  }

  ctx.fillStyle = '#1f2622';
  ctx.fillRect(x - 3, y - 3 + leftLegY, 2, 3);
  ctx.fillRect(x + 1, y - 3 + rightLegY, 2, 3);

  const coatTop = z.variant % 2 === 0 ? '#3a4a42' : '#404536';
  const coatFront = '#222b26';
  drawVoxel(ctx, x - 4, y - 7 - bob, 8, 5, 5, coatTop, coatFront, '#52665c');

  const dirX = Math.abs(z.vx) > 0.1 || Math.abs(z.vy) > 0.1 ? Math.sign(z.vx) : 0;
  ctx.fillStyle = '#5e8251';
  ctx.fillRect(x - 5 + dirX * 2, y - 9 - bob, 2, 3);
  ctx.fillRect(x + 3 + dirX * 2, y - 9 - bob, 2, 3);

  drawVoxel(ctx, x - 3, y - 12 - bob, 6, 5, 4, '#6d995c', '#45663a', '#87b874');

  ctx.fillStyle = z.repelTimer > 0 ? '#ff6644' : '#d9ff8c';
  ctx.fillRect(x - 2, y - 11 - bob, 1, 1);
  ctx.fillRect(x + 1, y - 11 - bob, 1, 1);

  if (z.burnTimer > 0) {
    drawBurnOverlay(ctx, x, y - 7 - bob, time);
  }
}

function drawBurnOverlay(ctx: CanvasRenderingContext2D, x: number, y: number, time: number) {
  const f = Math.round(Math.sin(time * 24 + x) * 2);
  ctx.fillStyle = '#ff6a1a';
  ctx.fillRect(x - 3, y - 4 + f, 2, 3);
  ctx.fillRect(x + 1, y - 6 - f, 2, 3);
  ctx.fillStyle = '#ffe875';
  ctx.fillRect(x - 1, y - 5, 2, 2);
}

export function drawBullet(ctx: CanvasRenderingContext2D, b: Bullet) {
  const x = Math.round(b.x);
  const y = Math.round(b.y);
  const px = Math.round(b.prevX);
  const py = Math.round(b.prevY);

  ctx.strokeStyle = '#ff9c33';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(x, y);
  ctx.stroke();

  ctx.fillStyle = '#fff9c4';
  ctx.fillRect(x - 1, y - 1, 2, 2);
}

export function drawParticle(ctx: CanvasRenderingContext2D, p: Particle) {
  const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
  ctx.globalAlpha = alpha;
  ctx.fillStyle = p.color;
  ctx.fillRect(Math.round(p.x), Math.round(p.y - p.z), p.size, p.size);
  ctx.globalAlpha = 1;
}

export function drawLightPulses(ctx: CanvasRenderingContext2D, pulses: LightPulse[]) {
  if (pulses.length === 0) return;
  ctx.save();
  for (const p of pulses) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.strokeStyle = p.blue
      ? `rgba(110, 220, 255, ${alpha * 0.9})`
      : `rgba(255, 224, 128, ${alpha * 0.85})`;
    ctx.lineWidth = p.blue ? 3 : 2;
    ctx.beginPath();
    ctx.arc(Math.round(p.x), Math.round(p.y), Math.round(p.radius), 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = p.blue
      ? `rgba(48, 165, 255, ${alpha * 0.22})`
      : `rgba(255, 165, 60, ${alpha * 0.16})`;
    ctx.beginPath();
    ctx.arc(Math.round(p.x), Math.round(p.y), Math.round(p.radius), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Renders the Bayer-dithered pixel-art darkness & dynamic campfire illumination mask.
 */
export class PixelLightRenderer {
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private imgData: ImageData | null = null;
  private buf32: Uint32Array | null = null;
  private lw = 0;
  private lh = 0;

  constructor() {
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d')!;
  }

  public render(
    mainCtx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cx: number,
    cy: number,
    playerLights: Array<{ x: number; y: number; radius: number }>,
    fireRadiusPx: number,
    fireFuel: number,
    pulses: LightPulse[],
    time: number,
    dawnFactor: number,
    blueFlame = false
  ) {
    const lw = Math.ceil(width / 2);
    const lh = Math.ceil(height / 2);

    if (lw !== this.lw || lh !== this.lh) {
      this.lw = lw;
      this.lh = lh;
      this.lightCanvas.width = lw;
      this.lightCanvas.height = lh;
      this.imgData = this.lightCtx.createImageData(lw, lh);
      this.buf32 = new Uint32Array(this.imgData.data.buffer);
    }

    const buf = this.buf32!;
    const imgData = this.imgData!;

    const isOut = fireFuel <= 0;
    const flicker = isOut ? 0 : Math.sin(time * 9.5) * 2.0 + Math.cos(time * 15.2) * 1.2;
    const fireRadius = Math.max(8, fireRadiusPx + flicker) * 0.5; // half-res units

    const fireR2 = fireRadius * fireRadius;
    const invFireR2 = 1 / Math.max(1, fireR2);

    const hcx = cx * 0.5;
    const hcy = cy * 0.5;
    const halfPlayers = playerLights.map((p) => ({
      x: p.x * 0.5,
      y: (p.y - 5) * 0.5,
      r2: (p.radius * 0.5) * (p.radius * 0.5),
      invR2: 1 / Math.max(1, (p.radius * 0.5) * (p.radius * 0.5)),
    }));

    const halfPulses = pulses.map((pu) => {
      const hr = Math.max(4, pu.radius * 0.5);
      return {
        x: pu.x * 0.5,
        y: pu.y * 0.5,
        r2: hr * hr,
        invR2: 1 / Math.max(1, hr * hr),
        strength: Math.min(1, (pu.life / pu.maxLife) * 1.6),
      };
    });

    // Real pitch darkness when extinguished (alpha ~254 outside faint campfire & torch radii)
    const darknessScale = 1 - dawnFactor * 0.88;
    const a0 = 0;
    const a1 = Math.round((isOut ? 85 : 42) * darknessScale);
    const a2 = Math.round((isOut ? 172 : 115) * darknessScale);
    const a3 = Math.round((isOut ? 232 : 192) * darknessScale);
    const a4 = Math.round((isOut ? 254 : 247) * darknessScale);

    const c0 = (a0 << 24) | 0x0b0604;
    const c1 = (a1 << 24) | 0x0d0908;
    const c2 = (a2 << 24) | 0x0d0705;
    const c3 = (a3 << 24) | 0x0b0604;
    const c4 = (a4 << 24) | 0x090503;

    let idx = 0;
    for (let y = 0; y < lh; y++) {
      const dyF = (y - hcy) * 1.12;
      const dyF2 = dyF * dyF;
      const bayerRow = BAYER_4X4[y & 3];

      for (let x = 0; x < lw; x++) {
        const dxF = x - hcx;
        const dF2 = dxF * dxF + dyF2;
        const fNorm = dF2 * invFireR2;
        let light = fNorm < 1 ? 1 - Math.sqrt(fNorm) : 0;

        for (let pi = 0; pi < halfPlayers.length; pi++) {
          const hp = halfPlayers[pi];
          const dxP = x - hp.x;
          const dyP = (y - hp.y) * 1.12;
          const dP2 = dxP * dxP + dyP * dyP;
          if (dP2 < hp.r2) {
            const pLight = (1 - Math.sqrt(dP2 * hp.invR2)) * 0.88;
            if (pLight > light) light = pLight;
          }
        }

        for (let ui = 0; ui < halfPulses.length; ui++) {
          const hu = halfPulses[ui];
          const dxU = x - hu.x;
          const dyU = (y - hu.y) * 1.12;
          const dU2 = dxU * dxU + dyU * dyU;
          if (dU2 < hu.r2) {
            const uLight = (1 - Math.sqrt(dU2 * hu.invR2)) * hu.strength;
            if (uLight > light) light = uLight;
          }
        }

        const threshold = (bayerRow[x & 3] + 0.5) / 16;
        const dithered = light * 4 + (threshold - 0.5) * 0.45;

        if (dithered >= 2.75) {
          buf[idx++] = c0;
        } else if (dithered >= 1.95) {
          buf[idx++] = c1;
        } else if (dithered >= 1.15) {
          buf[idx++] = c2;
        } else if (dithered >= 0.42) {
          buf[idx++] = c3;
        } else {
          buf[idx++] = c4;
        }
      }
    }

    this.lightCtx.putImageData(imgData, 0, 0);

    mainCtx.save();
    mainCtx.imageSmoothingEnabled = false;
    mainCtx.drawImage(this.lightCanvas, 0, 0, width, height);

    if (fireFuel > 15 || blueFlame) {
      mainCtx.globalCompositeOperation = 'lighter';
      const intensity = Math.ceil((fireFuel / 100) * 6);
      const warmAlpha = 0.03 + intensity * 0.012;
      mainCtx.fillStyle = blueFlame
        ? `rgba(48, 178, 255, ${warmAlpha + 0.04})`
        : `rgba(255, 130, 35, ${warmAlpha})`;
      const r = 14 + intensity * 6;
      mainCtx.fillRect(Math.round(cx - r), Math.round(cy - r * 0.75), r * 2, Math.round(r * 1.5));
    }
    mainCtx.restore();
  }
}

export function drawCrosshair(
  ctx: CanvasRenderingContext2D,
  mx: number,
  my: number,
  reloadTimer: number,
  reloadDuration: number
) {
  const x = Math.round(mx);
  const y = Math.round(my);

  const isReloading = reloadTimer > 0;
  ctx.fillStyle = isReloading ? '#ffaa44' : '#f7f3e3';

  ctx.fillRect(x - 4, y, 2, 1);
  ctx.fillRect(x + 3, y, 2, 1);
  ctx.fillRect(x, y - 4, 1, 2);
  ctx.fillRect(x, y + 3, 1, 2);

  if (!isReloading) {
    ctx.fillStyle = '#ff5733';
    ctx.fillRect(x, y, 1, 1);
  } else {
    const pct = 1 - Math.min(1, reloadTimer / reloadDuration);
    ctx.fillStyle = '#14171f';
    ctx.fillRect(x - 4, y + 6, 9, 2);
    ctx.fillStyle = '#ffaa44';
    ctx.fillRect(x - 4, y + 6, Math.round(9 * pct), 2);
  }
}

/**
 * Draws faint zombie silhouettes & glowing eyes in darkness for the Scout (+20px vision talent).
 */
export function drawScoutZombieSense(
  ctx: CanvasRenderingContext2D,
  zombies: Zombie[],
  scoutLights: Array<{ x: number; y: number; senseRadius: number }>
) {
  if (scoutLights.length === 0 || zombies.length === 0) return;
  ctx.save();
  for (const z of zombies) {
    if (z.hp <= 0 || z.emergeTimer > 0) continue;
    let sensed = false;
    for (const s of scoutLights) {
      const dx = z.x - s.x;
      const dy = z.y - s.y;
      if (dx * dx + dy * dy <= s.senseRadius * s.senseRadius) {
        sensed = true;
        break;
      }
    }
    if (!sensed) continue;
    const x = Math.round(z.x);
    const y = Math.round(z.y);
    // Faint dark silhouette outline + keen glowing eyes in the dark
    ctx.fillStyle = 'rgba(135, 184, 116, 0.25)';
    ctx.fillRect(x - 4, y - 12, 8, 10);
    ctx.fillStyle = '#d9ff8c';
    ctx.fillRect(x - 2, y - 11, 1, 1);
    ctx.fillRect(x + 1, y - 11, 1, 1);
  }
  ctx.restore();
}
