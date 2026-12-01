import { PLAYER_COLORS } from './settings';
import { Bullet, DropItem, Obstacle, Particle, Player, Zombie } from './types';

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
        // Ash & packed dirt near campfire
        if (dist < 14) {
          color = n > 0.5 ? '#2b211c' : '#241b17';
        } else {
          color = n > 0.65 ? '#3d2c21' : n > 0.3 ? '#34251c' : '#2b1e17';
        }
      } else if (dist < 62 + (n - 0.5) * 14) {
        // Campsite dirt-moss transition ring
        if (n > 0.72) color = '#2c291d';
        else if (n > 0.4) color = '#202d1d';
        else color = '#1b2719';
      } else {
        // Deep forest moss floor
        if (n > 0.86) color = '#213320';
        else if (n > 0.55) color = '#182619';
        else if (n > 0.2) color = '#142016';
        else color = '#101a12';
      }

      ctx.fillStyle = color;
      ctx.fillRect(x, y, 2, 2);

      // Tiny pixel grass blades / pebbles / pine needles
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
  const x = Math.round(obs.x);
  const y = Math.round(obs.y);

  if (obs.kind === 'pine') {
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x - 8, y - 2, 16, 6);

    // Trunk voxel
    drawVoxel(ctx, x - 2, y - 2, 4, 3, 5, '#5c3a24', '#3d2415');

    // Tier 1 (bottom foliage)
    drawVoxel(ctx, x - 8, y - 7, 16, 7, 4, '#1f4226', '#122918', '#295732');
    // Tier 2 (middle foliage)
    drawVoxel(ctx, x - 6, y - 12, 12, 6, 4, '#27522f', '#17361f', '#34693c');
    // Tier 3 (top crown)
    drawVoxel(ctx, x - 4, y - 16, 8, 4, 3, '#326639', '#1e4225', '#427d48');
    // Tip voxel
    drawVoxel(ctx, x - 2, y - 19, 4, 2, 2, '#437c48', '#29522e');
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
  } else {
    // Stump
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(x - 5, y - 1, 10, 4);
    drawVoxel(ctx, x - 4, y - 3, 8, 5, 3, '#c79963', '#523420', '#dbb27d');
    ctx.fillStyle = '#9c6e44';
    ctx.fillRect(x - 2, y - 5, 4, 2);
  }
}

export function drawCampfire(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  fireLevel: number,
  time: number
) {
  const x = Math.round(cx);
  const y = Math.round(cy);

  // Warm ground glow ring directly under stones
  ctx.fillStyle = fireLevel >= 4 ? 'rgba(255, 118, 24, 0.2)' : 'rgba(220, 80, 15, 0.12)';
  ctx.fillRect(x - 14, y - 8, 28, 16);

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
  ctx.fillStyle = fireLevel > 1 ? '#5c1a0e' : '#36130c';
  ctx.fillRect(x - 5, y - 3, 10, 6);
  ctx.fillStyle = fireLevel > 2 ? '#e04e16' : '#85240c';
  ctx.fillRect(x - 3, y - 2, 6, 4);

  // Crossed voxel logs
  drawVoxel(ctx, x - 6, y - 2, 12, 3, 2, '#693d22', '#3d2212');
  drawVoxel(ctx, x - 2, y - 4, 4, 8, 2, '#7a4929', '#4a2915');

  // Animated voxel flames scaled by fireLevel (1..7)
  const flicker = Math.sin(time * 13) * 0.5 + Math.cos(time * 21) * 0.5;
  const flameH = 3 + fireLevel * 1.45 + flicker * (0.6 + fireLevel * 0.15);
  const flameW = Math.min(9, 3 + Math.floor(fireLevel * 0.85));

  // Outer red-orange flame block
  const f1 = Math.max(3, Math.round(flameH));
  const halfW = Math.floor(flameW / 2);
  ctx.fillStyle = '#d93d14';
  ctx.fillRect(x - halfW, y - f1, flameW, f1);

  // Mid amber flame
  const f2 = Math.max(2, Math.round(flameH * 0.72));
  const sway = Math.round(Math.sin(time * 16));
  ctx.fillStyle = '#ff9119';
  ctx.fillRect(x - Math.max(1, halfW - 1) + sway, y - f2, Math.max(2, flameW - 2), f2);

  // Inner hot yellow core
  if (fireLevel >= 2) {
    const f3 = Math.max(2, Math.round(flameH * 0.42));
    ctx.fillStyle = '#fff099';
    ctx.fillRect(x - 1, y - f3, 2, f3);
  }

  // Rising pixel sparks from campfire
  if (fireLevel >= 2) {
    const sparkCount = Math.min(4, Math.ceil(fireLevel / 2));
    for (let i = 0; i < sparkCount; i++) {
      const cycle = ((time * 1.6 + i * 0.37) % 1);
      const sx = x + Math.round(Math.sin(time * 5 + i * 2.1) * (2 + fireLevel * 0.4));
      const sy = y - Math.round(4 + cycle * (8 + fireLevel * 2));
      ctx.fillStyle = cycle < 0.5 ? '#ffe373' : '#ff7b24';
      ctx.fillRect(sx, sy, 1, 1);
    }
  }
}

export function drawCampfireFeedBar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number,
  carriedItems: number
) {
  if (carriedItems <= 0 || progress <= 0) return;
  const x = Math.round(cx);
  const y = Math.round(cy - 20);
  const barW = 20;
  const bx = x - Math.floor(barW / 2);

  // Crisp pixel frame
  ctx.fillStyle = '#090b10';
  ctx.fillRect(bx - 1, y - 1, barW + 2, 5);
  ctx.fillStyle = '#252a38';
  ctx.fillRect(bx, y, barW, 3);

  // Warm amber fill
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

  if (item.kind === 'log') {
    // Voxel firewood log
    drawVoxel(ctx, x - 4, y - 2 + bob, 8, 4, 3, '#8c532b', '#522e16', '#ad6d3e');
    // Light wood cut end
    ctx.fillStyle = '#e0b379';
    ctx.fillRect(x + 2, y - 4 + bob, 2, 3);
  } else {
    // Zombie remains: pale bone + moss-green necrotic chunk + dark crimson core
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
  isCoop = false
) {
  const x = Math.round(player.x);
  const y = Math.round(player.y);
  const theme = PLAYER_COLORS[player.colorId] ?? PLAYER_COLORS.red;

  if (!player.alive) {
    // Fallen camper backpack/hat marker on ground
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - 5, y - 2, 10, 4);
    drawVoxel(ctx, x - 3, y - 3, 6, 4, 2, theme.front, '#1a1d24');
    return;
  }

  // Blink during invulnerability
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

  // Torso (camper colored parka with dark front depth)
  drawVoxel(ctx, x - 4, y - 7 - bodyBob, 8, 5, 5, theme.top, theme.front, theme.highlight);

  // Backpack hint on back depending on aim direction
  const facingUp = Math.sin(player.aimAngle) < -0.2;
  if (!facingUp) {
    ctx.fillStyle = '#5c4932';
    ctx.fillRect(x - 3, y - 10 - bodyBob, 6, 2);
  }

  // Head (voxel skin + hair/hat)
  drawVoxel(ctx, x - 3, y - 12 - bodyBob, 6, 5, 4, '#f0c497', '#bd8b61');

  // Ranger/Camper colored wool beanie / cap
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

  // Eyes looking slightly toward aim
  const lookX = Math.round(Math.cos(player.aimAngle) * 1.2);
  if (!facingUp) {
    ctx.fillStyle = '#1b1d24';
    ctx.fillRect(x - 2 + lookX, y - 11 - bodyBob, 1, 2);
    ctx.fillRect(x + 1 + lookX, y - 11 - bodyBob, 1, 2);
  }

  // Rotating Voxel Rifle around player center
  drawWeapon(ctx, x, y - 7 - bodyBob, player.aimAngle, player.recoilOffset, player.reloadTimer > 0);

  // Subtle player ID tag in Co-op mode
  if (isCoop) {
    ctx.font = 'bold 5px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090b10';
    ctx.fillText(`J${player.id}`, x + 1, y - 19 - bodyBob);
    ctx.fillStyle = theme.uiHex;
    ctx.fillText(`J${player.id}`, x, y - 20 - bodyBob);
  }

  // Minimal diegetic 1s reload progress bar directly under camper when reloading
  if (player.reloadTimer > 0) {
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
  // Wooden stock
  ctx.fillStyle = '#7a4522';
  ctx.fillRect(rx + 2, -1, 4, 2);
  // Metal receiver + barrel (darkens slightly while reloading)
  ctx.fillStyle = isReloading ? '#586070' : '#9aa4b5';
  ctx.fillRect(rx + 5, -1, 7, 2);
  // Top highlight on barrel
  ctx.fillStyle = isReloading ? '#737c8f' : '#cfd7e6';
  ctx.fillRect(rx + 5, -1, 6, 1);

  ctx.restore();
}

export function drawZombie(ctx: CanvasRenderingContext2D, z: Zombie, time: number) {
  const x = Math.round(z.x);
  const y = Math.round(z.y);

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(x - 5, y - 1, 10, 4);

  const shamble = Math.sin(z.walkPhase);
  const bob = Math.round(Math.abs(shamble) * 1);
  const leftLegY = shamble > 0.25 ? -1 : 0;
  const rightLegY = shamble < -0.25 ? -1 : 0;

  if (z.hitFlash > 0) {
    // Crisp white damage silhouette
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 4, y - 14 - bob, 8, 13);
    return;
  }

  // Legs
  ctx.fillStyle = '#1f2622';
  ctx.fillRect(x - 3, y - 3 + leftLegY, 2, 3);
  ctx.fillRect(x + 1, y - 3 + rightLegY, 2, 3);

  // Tattered torso
  const coatTop = z.variant % 2 === 0 ? '#3a4a42' : '#404536';
  const coatFront = '#222b26';
  drawVoxel(ctx, x - 4, y - 7 - bob, 8, 5, 5, coatTop, coatFront, '#52665c');

  // Outstretched zombie arms pointing slightly toward velocity
  const dirX = Math.abs(z.vx) > 0.1 || Math.abs(z.vy) > 0.1 ? Math.sign(z.vx) : 0;
  ctx.fillStyle = '#5e8251';
  ctx.fillRect(x - 5 + dirX * 2, y - 9 - bob, 2, 3);
  ctx.fillRect(x + 3 + dirX * 2, y - 9 - bob, 2, 3);

  // Voxel zombie head
  drawVoxel(ctx, x - 3, y - 12 - bob, 6, 5, 4, '#6d995c', '#45663a', '#87b874');

  // Faint eerie pale eyes
  ctx.fillStyle = '#d9ff8c';
  ctx.fillRect(x - 2, y - 11 - bob, 1, 1);
  ctx.fillRect(x + 1, y - 11 - bob, 1, 1);

  void time;
}

export function drawBullet(ctx: CanvasRenderingContext2D, b: Bullet) {
  const x = Math.round(b.x);
  const y = Math.round(b.y);
  const px = Math.round(b.prevX);
  const py = Math.round(b.prevY);

  // Tracer tail
  ctx.strokeStyle = '#ff9c33';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(x, y);
  ctx.stroke();

  // Bright voxel slug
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

/**
 * Renders the 7-tier Bayer-dithered pixel-art darkness & campfire illumination mask.
 * Computed at half-resolution (2x2 virtual pixel blocks) for authentic pixel-art dithering and 60fps speed.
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
    playerPositions: Array<{ x: number; y: number }>,
    fireLevel: number,
    time: number,
    dawnFactor: number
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

    // 6 distinct campfire light radii (in virtual pixels)
    // Level 1: minimum campfire + player area only
    // Level 6: new maximum visibility covering most of the arena
    const levelRadii = [40, 68, 98, 130, 166, 206];
    const clampedLevel = Math.max(1, Math.min(6, Math.round(fireLevel)));
    const flicker = Math.sin(time * 9.5) * 1.8 + Math.cos(time * 15.2) * 1.1;
    const fireRadius = (levelRadii[clampedLevel - 1] + flicker) * 0.5; // half-res units
    const playerRadius = (24 + clampedLevel * 1.5) * 0.5; // half-res units

    const fireR2 = fireRadius * fireRadius;
    const invFireR2 = 1 / Math.max(1, fireR2);
    const playerR2 = playerRadius * playerRadius;
    const invPlayerR2 = 1 / Math.max(1, playerR2);

    const hcx = cx * 0.5;
    const hcy = cy * 0.5;
    const halfPlayers = playerPositions.map((p) => ({
      x: p.x * 0.5,
      y: (p.y - 5) * 0.5,
    }));

    // Max darkness alpha decreases smoothly only when 06AM dawn breaks
    const darknessScale = 1 - dawnFactor * 0.88;

    // Precomputed ABGR little-endian colors for 5 stepped pixel lighting bands
    const a0 = 0;
    const a1 = Math.round(42 * darknessScale);
    const a2 = Math.round(115 * darknessScale);
    const a3 = Math.round(192 * darknessScale);
    const a4 = Math.round(247 * darknessScale);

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

        // Personal small visibility aura for each living player
        for (let pi = 0; pi < halfPlayers.length; pi++) {
          const hp = halfPlayers[pi];
          const dxP = x - hp.x;
          const dyP = (y - hp.y) * 1.12;
          const dP2 = dxP * dxP + dyP * dyP;
          if (dP2 < playerR2) {
            const pLight = (1 - Math.sqrt(dP2 * invPlayerR2)) * 0.72;
            if (pLight > light) light = pLight;
          }
        }

        // Quantize light with Bayer 4x4 dithering into 5 crisp pixel bands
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

    // Subtle warm amber tint ring around active fire
    if (clampedLevel >= 2) {
      mainCtx.globalCompositeOperation = 'lighter';
      const warmAlpha = 0.04 + clampedLevel * 0.012;
      mainCtx.fillStyle = `rgba(255, 130, 35, ${warmAlpha})`;
      const r = 14 + clampedLevel * 6;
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

  // 4-pixel crisp crosshair ticks
  ctx.fillRect(x - 4, y, 2, 1);
  ctx.fillRect(x + 3, y, 2, 1);
  ctx.fillRect(x, y - 4, 1, 2);
  ctx.fillRect(x, y + 3, 1, 2);

  // Center pixel dot when ready to fire
  if (!isReloading) {
    ctx.fillStyle = '#ff5733';
    ctx.fillRect(x, y, 1, 1);
  } else {
    // Tiny pixel arc/bar under crosshair showing remaining reload
    const pct = 1 - Math.min(1, reloadTimer / reloadDuration);
    ctx.fillStyle = '#14171f';
    ctx.fillRect(x - 4, y + 6, 9, 2);
    ctx.fillStyle = '#ffaa44';
    ctx.fillRect(x - 4, y + 6, Math.round(9 * pct), 2);
  }
}
