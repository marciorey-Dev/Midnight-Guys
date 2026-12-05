import { PLAYER_COLORS } from './settings';
import { AcidSpit, ArenaPresetLayout, BoneDebris, Bullet, DropItem, EditorTool, EnemyKind, FloatingIconKind, GroundFireHazard, LightPulse, Obstacle, Particle, Player, PlayerColorId, ThrownDynamite, WeaponId, Zombie } from './types';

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

// Convert #rrggbb hex string to 0xAABBGGRR little-endian Uint32 pixel
function hexToAbgr(hex: string, alpha = 255): number {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return ((alpha & 0xff) << 24) | ((b & 0xff) << 16) | ((g & 0xff) << 8) | (r & 0xff);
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
  highlightTop?: string,
  shadowFront?: string
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  if (h > 0) {
    ctx.fillStyle = frontColor;
    ctx.fillRect(rx, ry + d - h, w, h);
    if (shadowFront && h >= 2) {
      ctx.fillStyle = shadowFront;
      ctx.fillRect(rx, ry + d - 1, w, 1);
    }
  }
  ctx.fillStyle = topColor;
  ctx.fillRect(rx, ry - h, w, d);
  if (highlightTop) {
    ctx.fillStyle = highlightTop;
    ctx.fillRect(rx, ry - h, w, 1);
  }
}

// Cache the base terrain canvas so chopping trees only re-bakes obstacle AO in <0.5ms
let cachedBaseGround: {
  width: number;
  height: number;
  seed: number;
  campfireX: number;
  campfireY: number;
  canvas: HTMLCanvasElement;
} | null = null;

function buildBaseTerrainCanvas(
  width: number,
  height: number,
  seed: number,
  campfireX: number,
  campfireY: number
): HTMLCanvasElement {
  const rcx = Math.round(campfireX);
  const rcy = Math.round(campfireY);
  if (
    cachedBaseGround &&
    cachedBaseGround.width === width &&
    cachedBaseGround.height === height &&
    cachedBaseGround.seed === seed &&
    cachedBaseGround.campfireX === rcx &&
    cachedBaseGround.campfireY === rcy
  ) {
    return cachedBaseGround.canvas;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const imgData = ctx.createImageData(width, height);
  const buf = new Uint32Array(imgData.data.buffer);

  const cAshDark = hexToAbgr('#221916');
  const cAshLight = hexToAbgr('#2c211c');
  const cDirt1 = hexToAbgr('#2b1e17');
  const cDirt2 = hexToAbgr('#36261c');
  const cDirt3 = hexToAbgr('#402e22');
  const cTransition1 = hexToAbgr('#1b2719');
  const cTransition2 = hexToAbgr('#202e1d');
  const cTransition3 = hexToAbgr('#2c291d');
  const cForest1 = hexToAbgr('#101a12');
  const cForest2 = hexToAbgr('#142016');
  const cForest3 = hexToAbgr('#182619');
  const cForest4 = hexToAbgr('#213320');
  const cMoss = hexToAbgr('#263d23');

  const cx = rcx;
  const cy = rcy;

  // Fill 2x2 pixel tiles directly in Uint32Array for crisp texture and instant generation
  for (let y = 0; y < height; y += 2) {
    const dy = (y - cy) * 1.15;
    const row0 = y * width;
    const row1 = y + 1 < height ? (y + 1) * width : row0;

    for (let x = 0; x < width; x += 2) {
      const dx = x - cx;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const n = hash2d(x >> 1, y >> 1, seed);
      const n2 = hash2d((x >> 2) + 17, (y >> 2) + 31, seed);

      let col = cForest3;
      if (dist < 56 + (n - 0.5) * 14) {
        if (dist < 28) {
          col = n > 0.5 ? cAshLight : cAshDark;
        } else {
          col = n > 0.65 ? cDirt3 : n > 0.3 ? cDirt2 : cDirt1;
        }
      } else if (dist < 126 + (n - 0.5) * 28) {
        if (n > 0.72) col = cTransition3;
        else if (n > 0.4) col = cTransition2;
        else col = cTransition1;
      } else {
        if (n2 > 0.78 && n > 0.48) col = cMoss;
        else if (n > 0.86) col = cForest4;
        else if (n > 0.55) col = cForest3;
        else if (n > 0.2) col = cForest2;
        else col = cForest1;
      }

      buf[row0 + x] = col;
      if (x + 1 < width) buf[row0 + x + 1] = col;
      if (y + 1 < height) {
        buf[row1 + x] = col;
        if (x + 1 < width) buf[row1 + x + 1] = col;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Add subtle pixel-art grass blades, pine needles, pebbles & fallen twigs
  for (let y = 4; y < height - 4; y += 4) {
    for (let x = 4; x < width - 4; x += 4) {
      const dx = x - cx;
      const dy = (y - cy) * 1.15;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const n = hash2d(x >> 2, y >> 2, seed + 77);

      if (dist > 68 && n > 0.935) {
        ctx.fillStyle = '#2d4928';
        ctx.fillRect(x, y - 2, 2, 3);
        ctx.fillStyle = '#3b5e34';
        ctx.fillRect(x + 2, y - 1, 1, 2);
      } else if (dist > 40 && dist < 165 && n < 0.028) {
        ctx.fillStyle = '#534c46';
        ctx.fillRect(x, y, 3, 2);
        ctx.fillStyle = '#6c645c';
        ctx.fillRect(x, y, 2, 1);
      } else if (dist > 95 && n > 0.49 && n < 0.505) {
        ctx.fillStyle = '#4f3724';
        ctx.fillRect(x, y, 4, 1);
      }
    }
  }

  cachedBaseGround = { width, height, seed, campfireX: rcx, campfireY: rcy, canvas };
  return canvas;
}

/**
 * Pre-renders the forest campsite ground canvas for crisp 60fps drawing (960x540).
 */
export function buildGroundCanvas(
  width: number,
  height: number,
  obstacles: Obstacle[],
  seed = 1,
  campfireX = Math.floor(width / 2),
  campfireY = Math.floor(height / 2)
): HTMLCanvasElement {
  const base = buildBaseTerrainCanvas(width, height, seed, campfireX, campfireY);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(base, 0, 0);

  // Baked AO shadows under obstacles
  for (const obs of obstacles) {
    const ox = Math.round(obs.x);
    const oy = Math.round(obs.y);
    const r = Math.round(obs.radius + 6);
    ctx.fillStyle = 'rgba(4, 7, 6, 0.36)';
    ctx.fillRect(ox - r, oy - Math.floor(r * 0.42), r * 2, Math.floor(r * 0.92));
    ctx.fillStyle = 'rgba(4, 7, 6, 0.25)';
    ctx.fillRect(ox - r + 3, oy - Math.floor(r * 0.3), (r - 3) * 2, Math.floor(r * 0.65));
  }

  return canvas;
}

/**
 * 32x32+ Voxel Obstacles (Pine, Rock, Bush, Stump)
 */
export function drawObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle) {
  const shakeX =
    obs.shakeTimer && obs.shakeTimer > 0
      ? Math.round(Math.sin(obs.shakeTimer * 62) * 3.5)
      : 0;
  const x = Math.round(obs.x) + shakeX;
  const y = Math.round(obs.y);

  if (obs.kind === 'pine') {
    const baseTx = Math.round(obs.x) + Math.round(shakeX * 0.35);
    // Ground contact shadow (~32px wide)
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(Math.round(obs.x) - 16, y - 3, 32, 10);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(Math.round(obs.x) - 13, y - 5, 26, 13);

    // Flared roots + textured trunk voxel
    drawVoxel(ctx, baseTx - 6, y - 1, 12, 5, 3, '#4f311e', '#2e1b0f');
    drawVoxel(ctx, baseTx - 4, y - 3, 8, 6, 10, '#633e26', '#3d2415', '#784c30');
    ctx.fillStyle = '#472a18';
    ctx.fillRect(baseTx - 1, y - 9, 2, 5);

    // Tier 1 (bottom wide foliage ~32px wide)
    drawVoxel(ctx, x - 16, y - 13, 32, 13, 7, '#1d4024', '#102415', '#2a5933', '#0b1a0e');
    // Jagged bough tips
    ctx.fillStyle = '#18361e';
    ctx.fillRect(x - 17, y - 10, 2, 5);
    ctx.fillRect(x + 15, y - 10, 2, 5);
    ctx.fillStyle = '#295731';
    ctx.fillRect(x - 12, y - 11, 4, 2);
    ctx.fillRect(x + 8, y - 11, 4, 2);

    // Tier 2 (lower-mid foliage ~26px wide)
    drawVoxel(ctx, x - 13, y - 21, 26, 11, 7, '#244d2b', '#14301b', '#33693b', '#0f2414');
    ctx.fillStyle = '#387341';
    ctx.fillRect(x - 9, y - 19, 3, 2);
    ctx.fillRect(x + 5, y - 18, 4, 2);

    // Tier 3 (upper-mid foliage ~18px wide)
    drawVoxel(ctx, x - 9, y - 29, 18, 9, 6, '#2d5e35', '#1b3d22', '#3f7c48', '#142e19');

    // Tier 4 (crown ~12px wide)
    drawVoxel(ctx, x - 6, y - 35, 12, 6, 5, '#38703f', '#214727', '#4e9156');

    // Tip voxel
    drawVoxel(ctx, x - 3, y - 39, 6, 3, 3, '#4c8c51', '#2c5731', '#65ab6a');

    // Chopping progress bar above pine when actively chopped
    if (obs.chopProgress && obs.chopProgress > 0) {
      const pct = Math.min(1, obs.chopProgress / 2.5);
      const bx = Math.round(obs.x) - 14;
      const by = y - 47;
      ctx.fillStyle = '#090b10';
      ctx.fillRect(bx - 2, by - 2, 32, 7);
      ctx.fillStyle = '#252a38';
      ctx.fillRect(bx, by, 28, 3);
      ctx.fillStyle = '#e0a94f';
      ctx.fillRect(bx, by, Math.max(2, Math.round(28 * pct)), 3);
      ctx.fillStyle = '#fff0a8';
      ctx.fillRect(bx, by, Math.max(2, Math.round(28 * pct)), 1);
    }
  } else if (obs.kind === 'rock') {
    // 32x32 voxel boulder cluster
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(x - 14, y - 3, 28, 9);

    if (obs.variant % 2 === 0) {
      drawVoxel(ctx, x - 13, y - 7, 26, 12, 8, '#666e7a', '#3d434d', '#8791a0', '#2b3038');
      drawVoxel(ctx, x - 9, y - 12, 16, 9, 6, '#7a8391', '#4d5461', '#a0aab8');
      drawVoxel(ctx, x + 3, y - 9, 9, 6, 5, '#59606b', '#383d45', '#767f8c');
      // Rock cracks & lichen accent
      ctx.fillStyle = '#333840';
      ctx.fillRect(x - 4, y - 9, 2, 4);
      ctx.fillRect(x + 2, y - 6, 3, 2);
      ctx.fillStyle = '#426b3f';
      ctx.fillRect(x - 11, y - 11, 4, 2);
    } else {
      drawVoxel(ctx, x - 12, y - 7, 24, 12, 7, '#5f6673', '#393e47', '#7f8896', '#282c33');
      drawVoxel(ctx, x - 5, y - 12, 13, 8, 6, '#767e8c', '#4a505c', '#98a1b0');
      drawVoxel(ctx, x - 10, y - 9, 6, 5, 4, '#6b7380', '#414752');
      ctx.fillStyle = '#31363e';
      ctx.fillRect(x + 1, y - 10, 2, 5);
    }
  } else if (obs.kind === 'bush') {
    // 32x32 lush woodland bush
    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    ctx.fillRect(x - 13, y - 2, 26, 8);

    drawVoxel(ctx, x - 13, y - 7, 26, 11, 6, '#235428', '#133016', '#337039', '#0d210f');
    drawVoxel(ctx, x - 10, y - 12, 20, 9, 6, '#2e6934', '#193d1e', '#418a47');
    drawVoxel(ctx, x - 6, y - 15, 12, 6, 4, '#3a7d40', '#214a25', '#52a159');
    // Leaf texture clusters
    ctx.fillStyle = '#48914f';
    ctx.fillRect(x - 8, y - 12, 3, 2);
    ctx.fillRect(x + 5, y - 11, 3, 2);
    ctx.fillRect(x - 2, y - 8, 3, 2);

    if (obs.variant % 2 === 0) {
      // Forest berries
      ctx.fillStyle = '#c93e3e';
      ctx.fillRect(x - 5, y - 14, 3, 3);
      ctx.fillRect(x + 4, y - 10, 3, 3);
      ctx.fillRect(x - 1, y - 7, 2, 2);
      ctx.fillStyle = '#ff8a8a';
      ctx.fillRect(x - 5, y - 14, 1, 1);
      ctx.fillRect(x + 4, y - 10, 1, 1);
    }
  } else {
    // 32x32 Detailed Tree Stump with growth rings & bark ridges
    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    ctx.fillRect(x - 11, y - 2, 22, 7);

    // Roots
    drawVoxel(ctx, x - 10, y - 3, 20, 6, 3, '#5c3b24', '#382213');
    // Trunk cylinder voxel
    drawVoxel(ctx, x - 8, y - 6, 16, 10, 7, '#cfa06b', '#543520', '#e3b882', '#382213');
    // Bark grooves on front
    ctx.fillStyle = '#3d2515';
    ctx.fillRect(x - 5, y - 2, 2, 5);
    ctx.fillRect(x, y - 1, 2, 4);
    ctx.fillRect(x + 4, y - 2, 2, 5);
    // Concentric wood growth rings on top
    ctx.fillStyle = '#b07e4d';
    ctx.fillRect(x - 6, y - 11, 12, 6);
    ctx.fillStyle = '#cfa06b';
    ctx.fillRect(x - 4, y - 10, 8, 4);
    ctx.fillStyle = '#996a3f';
    ctx.fillRect(x - 2, y - 9, 4, 2);
  }
}

/**
 * 32x32 Voxel Woodpile
 */
export function drawWoodpile(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  woodpileFuel: number
) {
  const x = Math.round(wx);
  const y = Math.round(wy);

  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(x - 18, y - 2, 36, 11);

  // Wooden base pallet & side support stakes
  drawVoxel(ctx, x - 17, y - 3, 34, 9, 4, '#5c3c24', '#382213', '#754d2f');
  drawVoxel(ctx, x - 17, y - 11, 3, 4, 9, '#6e472b', '#3d2515', '#8c5d3b');
  drawVoxel(ctx, x + 14, y - 11, 3, 4, 9, '#6e472b', '#3d2515', '#8c5d3b');

  const drawStackedLog = (lx: number, ly: number, topC: string, frontC: string, hiC: string, endC: string) => {
    drawVoxel(ctx, lx, ly, 11, 5, 4, topC, frontC, hiC);
    ctx.fillStyle = endC;
    ctx.fillRect(lx + 9, ly - 3, 2, 4);
    ctx.fillStyle = '#b8834b';
    ctx.fillRect(lx + 9, ly - 2, 1, 2);
  };

  const logCount = Math.min(6, Math.ceil(woodpileFuel / 10));
  if (logCount >= 1) drawStackedLog(x - 13, y - 7, '#8a532c', '#4d2b14', '#a8693b', '#e0b379');
  if (logCount >= 2) drawStackedLog(x - 2, y - 7, '#7d4925', '#472711', '#995c32', '#d9aa70');
  if (logCount >= 3) drawStackedLog(x + 4, y - 7, '#91582f', '#522f17', '#b06f40', '#e6ba7e');
  if (logCount >= 4) drawStackedLog(x - 9, y - 11, '#9c5d32', '#542f16', '#ba7444', '#ebbf86');
  if (logCount >= 5) drawStackedLog(x + 1, y - 11, '#854e28', '#4a2913', '#a36438', '#deb076');
  if (logCount >= 6) drawStackedLog(x - 4, y - 15, '#a86739', '#5c3419', '#c77e4c', '#f0c790');
}

/**
 * 32x32+ Voxel Campfire
 */
export function drawCampfire(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  fireFuel: number,
  time: number,
  blueFlame = false,
  bounceTimer = 0
) {
  const x = Math.round(cx);
  const y = Math.round(cy);

  const isOut = fireFuel <= 0;
  const intensity = isOut ? 0 : Math.max(1, Math.min(6, Math.ceil((fireFuel / 100) * 6)));
  const bounceScale = bounceTimer > 0 
    ? 1 + Math.sin(bounceTimer * Math.PI * 4) * (bounceTimer / 0.45) * 0.28 
    : 1;

  // Warm (or blue) circular ground glow ring directly under stones
  if (!isOut) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fillStyle = blueFlame ? 'rgba(48, 178, 255, 0.28)' : intensity >= 4 ? 'rgba(255, 118, 24, 0.24)' : 'rgba(220, 80, 15, 0.14)';
    ctx.fill();
    ctx.restore();
  }

  // Stone ring (12 faceted voxel stones around ~36x24 pit)
  const stoneOffsets: Array<[number, number, number, number]> = [
    [-16, -7, 5, 5],
    [-10, -11, 6, 5],
    [-2, -12, 6, 5],
    [6, -11, 6, 5],
    [12, -7, 5, 5],
    [13, -1, 5, 5],
    [11, 5, 5, 5],
    [4, 8, 6, 5],
    [-4, 9, 6, 5],
    [-12, 7, 6, 5],
    [-16, 2, 5, 5],
    [-17, -3, 5, 5],
  ];
  for (const [sx, sy, sw, sd] of stoneOffsets) {
    drawVoxel(ctx, x + sx, y + sy, sw, sd, 4, '#7d838f', '#464b54', '#a0a7b5', '#2f333b');
  }

  // Charcoal & ash ember bed
  ctx.fillStyle = isOut ? '#1c1716' : blueFlame ? '#0c2f52' : fireFuel > 15 ? '#59180c' : '#33110b';
  ctx.fillRect(x - 11, y - 6, 22, 12);
  ctx.fillStyle = isOut ? '#2e1d19' : blueFlame ? '#1e88e5' : fireFuel > 40 ? '#e04e16' : '#85240c';
  ctx.fillRect(x - 7, y - 4, 14, 8);

  // Crossed voxel firewood logs with bark highlights
  drawVoxel(ctx, x - 12, y - 4, 24, 5, 4, isOut ? '#3b281c' : '#693d22', '#2b190e', isOut ? '#4a3324' : '#8a5230');
  drawVoxel(ctx, x - 4, y - 8, 8, 15, 4, isOut ? '#422c1e' : '#7a4929', '#301b0e', isOut ? '#523827' : '#9c6038');
  // Cut log ends
  ctx.fillStyle = isOut ? '#594233' : '#cf9b61';
  ctx.fillRect(x - 12, y - 6, 2, 4);
  ctx.fillRect(x + 10, y - 6, 2, 4);

  if (isOut) {
    // Faint dim ember pixels so player can spot extinguished pit
    ctx.fillStyle = '#7a2c16';
    ctx.fillRect(x - 2, y - 4, 4, 2);
    ctx.fillStyle = '#b5461d';
    ctx.fillRect(x - 1, y - 4, 2, 1);
    return;
  }

  // Animated multi-layer voxel flames scaled by fuel (1..100)
  const flicker = Math.sin(time * 13) * 1.1 + Math.cos(time * 21) * 0.9;
  const flameH = (5 + intensity * 2.8 + flicker * (0.9 + intensity * 0.25) + (blueFlame ? 4 : 0)) * bounceScale;
  const flameW = Math.min(18, 5 + Math.floor(intensity * 1.8) + (blueFlame ? 2 : 0));

  const f1 = Math.max(4, Math.round(flameH));
  const halfW = Math.floor(flameW / 2);
  ctx.fillStyle = blueFlame ? '#1a6dff' : '#d93d14';
  ctx.fillRect(x - halfW, y - f1, flameW, f1);
  // Flame side tongues
  ctx.fillRect(x - halfW - 2, y - Math.max(3, Math.round(f1 * 0.55)), 2, Math.round(f1 * 0.45));
  ctx.fillRect(x + halfW, y - Math.max(3, Math.round(f1 * 0.5)), 2, Math.round(f1 * 0.4));

  const f2 = Math.max(3, Math.round(flameH * 0.72));
  const sway = Math.round(Math.sin(time * 16) * 1.5);
  ctx.fillStyle = blueFlame ? '#47c8ff' : '#ff9119';
  ctx.fillRect(x - Math.max(2, halfW - 2) + sway, y - f2, Math.max(4, flameW - 4), f2);

  if (fireFuel > 15 || blueFlame) {
    const f3 = Math.max(3, Math.round(flameH * 0.45));
    ctx.fillStyle = blueFlame ? '#dcf8ff' : '#fff099';
    ctx.fillRect(x - 2 + Math.round(sway * 0.5), y - f3, 4, f3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y - Math.max(2, Math.round(f3 * 0.6)), 2, Math.max(2, Math.round(f3 * 0.6)));
  }

  // Rising pixel sparks from campfire
  if (fireFuel > 15 || blueFlame) {
    const sparkCount = Math.min(8, Math.ceil(intensity * 1.2));
    for (let i = 0; i < sparkCount; i++) {
      const cycle = (time * 1.6 + i * 0.37) % 1;
      const sx = x + Math.round(Math.sin(time * 5 + i * 2.1) * (4 + intensity * 0.9));
      const sy = y - Math.round(8 + cycle * (16 + intensity * 3.5));
      ctx.fillStyle = blueFlame
        ? cycle < 0.5
          ? '#c7f5ff'
          : '#38b6ff'
        : cycle < 0.5
          ? '#ffe373'
          : '#ff7b24';
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
}

export function drawCampfireFeedBar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number,
  active: boolean,
  isRekindling = false
) {
  if (!isRekindling && (!active || progress <= 0)) return;
  const x = Math.round(cx);
  const y = Math.round(cy - 38);
  const barW = isRekindling ? 46 : 38;
  const bx = x - Math.floor(barW / 2);

  if (isRekindling) {
    ctx.font = 'bold 7px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    const label = progress > 0 ? 'ACENDENDO' : 'TOCHA 3S';
    ctx.fillStyle = '#090b10';
    ctx.fillText(label, x + 1, y - 4);
    ctx.fillStyle = progress > 0 ? '#ffd875' : '#858d9e';
    ctx.fillText(label, x, y - 5);
  }

  ctx.fillStyle = '#090b10';
  ctx.fillRect(bx - 2, y - 2, barW + 4, 9);
  ctx.fillStyle = isRekindling ? '#1d222e' : '#252a38';
  ctx.fillRect(bx, y, barW, 5);

  if (progress > 0) {
    const fillW = Math.max(2, Math.min(barW, Math.round(barW * progress)));
    ctx.fillStyle = isRekindling ? '#ff7b1c' : '#ffaa33';
    ctx.fillRect(bx, y, fillW, 5);
    ctx.fillStyle = '#fff099';
    ctx.fillRect(bx, y, fillW, 2);
  }
}

/**
 * 32x32 Voxel Drop Items (Branch, Trunk, Ember, Torch, Remains)
 */
export function drawDropItem(ctx: CanvasRenderingContext2D, item: DropItem, time: number) {
  const bob = Math.round(Math.sin(time * 4.5 + item.bobPhase) * 2.2);
  const x = Math.round(item.x);
  const y = Math.round(item.y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(x - 8, y + 2, 16, 5);

  if (item.kind === 'branch') {
    // Detailed forked woodland branch with small leaves
    drawVoxel(ctx, x - 8, y - 2 + bob, 16, 4, 3, '#965c32', '#522f17', '#b57445');
    drawVoxel(ctx, x - 3, y - 6 + bob, 4, 4, 3, '#824d28', '#472812', '#a6693d');
    ctx.fillStyle = '#478c3e';
    ctx.fillRect(x - 1, y - 9 + bob, 3, 3);
    ctx.fillRect(x + 5, y - 5 + bob, 3, 2);
  } else if (item.kind === 'trunk') {
    // Heavy chopped pine trunk (+30 fuel) with bark grain & growth rings
    drawVoxel(ctx, x - 10, y - 5 + bob, 20, 9, 7, '#7d4623', '#472510', '#a36034', '#2e1608');
    // Bark notch / knot
    ctx.fillStyle = '#5c3116';
    ctx.fillRect(x - 5, y - 9 + bob, 5, 3);
    ctx.fillRect(x - 4, y - 1, 2, 3);
    // Cut wood face on right end
    ctx.fillStyle = '#e6ba7e';
    ctx.fillRect(x + 6, y - 10 + bob, 4, 7);
    ctx.fillStyle = '#b57e4a';
    ctx.fillRect(x + 7, y - 8 + bob, 2, 3);
  } else if (item.kind === 'ember') {
    // Glowing Brasa Rara crystal/coal
    const pulse = Math.sin(time * 9 + item.bobPhase) > 0;
    ctx.fillStyle = 'rgba(255, 130, 30, 0.34)';
    ctx.fillRect(x - 10, y - 10 + bob, 20, 15);
    drawVoxel(
      ctx,
      x - 6,
      y - 4 + bob,
      12,
      8,
      6,
      pulse ? '#ff9d2e' : '#ff6f19',
      '#8f260b',
      '#fff5b0',
      '#5c1404'
    );
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 2, y - 8 + bob, 4, 4);
    ctx.fillStyle = '#ffe373';
    ctx.fillRect(x - 4, y - 6 + bob, 2, 2);
  } else if (item.kind === 'torch') {
    // Detailed portable torch item
    drawVoxel(ctx, x - 2, y - 5 + bob, 4, 9, 3, '#854e28', '#4a2913', '#a6663a');
    // Cloth wrap
    drawVoxel(ctx, x - 3, y - 8 + bob, 6, 4, 3, '#c7a472', '#7a5f3b');
    // Flame
    ctx.fillStyle = '#ff771c';
    ctx.fillRect(x - 4, y - 14 + bob, 8, 6);
    ctx.fillStyle = '#ffe875';
    ctx.fillRect(x - 2, y - 13 + bob, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y - 12 + bob, 2, 2);
  } else {
    // Shattered bones (skull, thorax, arms, legs sliding on ground)
    drawVoxel(ctx, x - 8, y - 3 + bob, 16, 6, 3, '#cfc8b0', '#8f8875', '#ebe4ce');
    drawVoxel(ctx, x - 4, y - 7 + bob, 6, 5, 4, '#ded6c3', '#9e9682'); // skull
    ctx.fillStyle = '#1c1a17';
    ctx.fillRect(x - 3, y - 6 + bob, 2, 2);
    // Bone splinters / limbs
    ctx.fillStyle = '#b5ad9e';
    ctx.fillRect(x + 2, y - 3 + bob, 5, 2);
    ctx.fillRect(x - 6, y, 4, 2);
  }
}

/**
 * 32x32 Pixel + Voxel Player Sprite
 */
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
    // Ground stain & fallen hat beside the shattered sliding bones
    ctx.fillStyle = 'rgba(72, 12, 14, 0.52)';
    ctx.fillRect(x - 10, y - 3, 20, 7);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - 6, y - 1, 12, 4);
    drawVoxel(ctx, x - 4, y - 3, 8, 5, 2, theme.hatTop, theme.hatFront, theme.hatHighlight);
    return;
  }

  if (player.downed) {
    if (player.carriedByPlayerId !== null) {
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 12, y - 3, 24, 7);
    // Prone camper body + head
    drawVoxel(ctx, x - 10, y - 6, 18, 7, 4, theme.top, theme.front, theme.highlight);
    drawVoxel(ctx, x - 12, y - 8, 8, 6, 4, '#f0c497', '#bd8b61');
    drawVoxel(ctx, x - 13, y - 9, 8, 4, 2, theme.hatTop, theme.hatFront);

    // Pulsing SOS indicator & revive/sacrifice bar
    const pulse = Math.sin(time * 8) > 0;
    ctx.font = 'bold 9px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090b10';
    ctx.fillText('SOS', x + 1, y - 16);
    ctx.fillStyle = pulse ? '#ff5544' : '#ffaa55';
    ctx.fillText('SOS', x, y - 17);

    if (player.sacrificeProgress > 0) {
      const pct = Math.min(1, player.sacrificeProgress / 1.5);
      const bx = x - 16;
      const by = y + 7;
      ctx.fillStyle = '#090b10';
      ctx.fillRect(bx - 2, by - 2, 36, 7);
      ctx.fillStyle = '#252a38';
      ctx.fillRect(bx, by, 32, 3);
      ctx.fillStyle = '#47c8ff';
      ctx.fillRect(bx, by, Math.max(2, Math.round(32 * pct)), 3);
    } else if (player.reviveProgress > 0) {
      const pct = Math.min(1, player.reviveProgress);
      const bx = x - 16;
      const by = y + 7;
      ctx.fillStyle = '#090b10';
      ctx.fillRect(bx - 2, by - 2, 36, 7);
      ctx.fillStyle = '#252a38';
      ctx.fillRect(bx, by, 32, 3);
      ctx.fillStyle = '#52e07c';
      ctx.fillRect(bx, by, Math.max(2, Math.round(32 * pct)), 3);
    }
    return;
  }

  if (!player.alive) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - 10, y - 3, 20, 7);
    drawVoxel(ctx, x - 6, y - 6, 12, 7, 4, theme.front, '#1a1d24');
    return;
  }

  if (player.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0) {
    return;
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(x - 10, y - 2, 20, 7);

  const isMoving = Math.abs(player.vx) > 1 || Math.abs(player.vy) > 1;
  const step = isMoving ? Math.sin(player.walkPhase) : 0;
  const leftLegY = step > 0.25 ? -2 : 0;
  const rightLegY = step < -0.25 ? -2 : 0;
  const bodyBob = isMoving ? Math.round(Math.abs(Math.sin(player.walkPhase)) * 2) : 0;

  // Boots & trouser legs (32x32 detail)
  ctx.fillStyle = '#1b202b';
  ctx.fillRect(x - 6, y - 6 + leftLegY, 4, 6);
  ctx.fillRect(x + 2, y - 6 + rightLegY, 4, 6);
  ctx.fillStyle = '#323a4d';
  ctx.fillRect(x - 6, y - 6 + leftLegY, 4, 3);
  ctx.fillRect(x + 2, y - 6 + rightLegY, 4, 3);
  // Boot soles
  ctx.fillStyle = '#12151c';
  ctx.fillRect(x - 6, y - 1 + leftLegY, 4, 1);
  ctx.fillRect(x + 2, y - 1 + rightLegY, 4, 1);

  const facingUp = Math.sin(player.aimAngle) < -0.2;

  // Torso jacket (16px wide, 9px deep, 9px tall voxel)
  drawVoxel(ctx, x - 8, y - 13 - bodyBob, 16, 9, 9, theme.top, theme.front, theme.highlight, '#181a24');

  // Belt & jacket collar/zipper detail
  ctx.fillStyle = '#2b221a';
  ctx.fillRect(x - 8, y - 7 - bodyBob, 16, 2);
  ctx.fillStyle = '#d9b566';
  ctx.fillRect(x - 1, y - 7 - bodyBob, 2, 2);
  if (!facingUp) {
    ctx.fillStyle = theme.front;
    ctx.fillRect(x - 1, y - 12 - bodyBob, 2, 5);
  }

  // Camper backpack with rolled sleeping pad
  if (!facingUp) {
    drawVoxel(ctx, x - 6, y - 19 - bodyBob, 12, 4, 3, '#6b543a', '#423322', '#876b4c');
    ctx.fillStyle = '#c4a878';
    ctx.fillRect(x - 5, y - 22 - bodyBob, 10, 2);
  } else {
    // Full visible backpack when facing north
    drawVoxel(ctx, x - 6, y - 13 - bodyBob, 12, 6, 8, '#6b543a', '#423322', '#876b4c');
    ctx.fillStyle = '#473623';
    ctx.fillRect(x - 5, y - 10 - bodyBob, 10, 2);
  }

  // Head (12x9x8 voxel)
  drawVoxel(ctx, x - 6, y - 22 - bodyBob, 12, 9, 8, '#f0c497', '#bd8b61', '#ffd9b3', '#966843');

  // Ears
  ctx.fillStyle = '#d9a679';
  ctx.fillRect(x - 7, y - 22 - bodyBob, 1, 4);
  ctx.fillRect(x + 6, y - 22 - bodyBob, 1, 4);

  // Headgear styled per character type
  if (theme.hatStyle === 'beanie') {
    drawVoxel(ctx, x - 6, y - 27 - bodyBob, 12, 8, 5, theme.hatTop, theme.hatFront, theme.hatHighlight);
    drawVoxel(ctx, x - 7, y - 24 - bodyBob, 14, 4, 2, theme.hatHighlight, theme.hatFront);
    drawVoxel(ctx, x - 2, y - 31 - bodyBob, 4, 3, 2, theme.highlight, theme.hatTop);
  } else if (theme.hatStyle === 'hood') {
    drawVoxel(ctx, x - 8, y - 26 - bodyBob, 16, 10, 5, theme.hatTop, theme.hatFront, theme.hatHighlight);
    ctx.fillStyle = theme.hatFront;
    ctx.fillRect(x - 8, y - 22 - bodyBob, 2, 7);
    ctx.fillRect(x + 6, y - 22 - bodyBob, 2, 7);
  } else if (theme.hatStyle === 'ranger') {
    drawVoxel(ctx, x - 9, y - 24 - bodyBob, 18, 10, 2, theme.hatFront, '#1b1612', theme.hatTop);
    drawVoxel(ctx, x - 5, y - 28 - bodyBob, 10, 7, 4, theme.hatTop, theme.hatFront, theme.hatHighlight);
  } else {
    drawVoxel(
      ctx,
      x - 7,
      y - 26 - bodyBob,
      14,
      9,
      4,
      theme.hatTop,
      theme.hatFront,
      theme.hatHighlight
    );
    if (!facingUp) {
      drawVoxel(ctx, x - 5, y - 23 - bodyBob, 10, 3, 2, theme.hatFront, '#1b211a', theme.hatTop);
    }
  }

  // Eyes tracking aim direction
  const lookX = Math.round(Math.cos(player.aimAngle) * 2.2);
  if (!facingUp) {
    ctx.fillStyle = '#1b1d24';
    ctx.fillRect(x - 4 + lookX, y - 21 - bodyBob, 2, 3);
    ctx.fillRect(x + 2 + lookX, y - 21 - bodyBob, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 4 + lookX, y - 21 - bodyBob, 1, 1);
    ctx.fillRect(x + 2 + lookX, y - 21 - bodyBob, 1, 1);
  }

  // Carried downed teammate, heavy trunk(s), swinging torch/axe, or rifle
  if (carriedPlayerColorId) {
    const cTheme = PLAYER_COLORS[carriedPlayerColorId] ?? PLAYER_COLORS.blue;
    drawVoxel(ctx, x - 11, y - 32 - bodyBob, 22, 8, 6, cTheme.top, cTheme.front, cTheme.highlight);
    drawVoxel(ctx, x - 13, y - 34 - bodyBob, 8, 6, 4, '#f0c497', '#bd8b61');
    if (player.sacrificeProgress > 0) {
      const pct = Math.min(1, player.sacrificeProgress / 1.5);
      const bx = x - 16;
      const by = y - 44 - bodyBob;
      ctx.fillStyle = '#090b10';
      ctx.fillRect(bx - 2, by - 2, 36, 7);
      ctx.fillStyle = '#252a38';
      ctx.fillRect(bx, by, 32, 3);
      ctx.fillStyle = '#47c8ff';
      ctx.fillRect(bx, by, Math.max(2, Math.round(32 * pct)), 3);
    }
  } else if (player.carriedTrunks > 0) {
    drawVoxel(ctx, x - 12, y - 32 - bodyBob, 24, 8, 7, '#874c26', '#4a2610', '#ab683a');
    ctx.fillStyle = '#e8bd82';
    ctx.fillRect(x + 8, y - 37 - bodyBob, 4, 6);
    ctx.fillStyle = '#b57c45';
    ctx.fillRect(x + 9, y - 35 - bodyBob, 2, 2);
    if (player.carriedTrunks >= 2) {
      drawVoxel(ctx, x - 12, y - 41 - bodyBob, 24, 8, 7, '#99582e', '#572d14', '#bd7646');
      ctx.fillStyle = '#f2c991';
      ctx.fillRect(x + 8, y - 46 - bodyBob, 4, 6);
    }
  } else if (player.torchSwingTimer > 0) {
    drawActiveTorch(ctx, x, y - 14 - bodyBob, player.aimAngle, time, player.torchSwingTimer);
  } else if (player.axeSwingTimer > 0) {
    drawAxe(ctx, x, y - 14 - bodyBob, player.aimAngle, player.axeSwingTimer);
  } else if (player.spearThrustTimer > 0) {
    drawSpearThrust(ctx, x, y - 14 - bodyBob, player.aimAngle, player.spearThrustTimer);
  } else if (player.panSwingTimer > 0) {
    drawPanSwing(ctx, x, y - 14 - bodyBob, player.aimAngle, player.panSwingTimer);
  } else {
    const heldWeapon: WeaponId =
      player.secondaryWeapon ?? (player.primaryWeapon === 'axe' ? 'axe' : 'starter');
    drawWeapon(
      ctx,
      x,
      y - 14 - bodyBob,
      player.aimAngle,
      player.recoilOffset,
      player.reloadTimer > 0,
      heldWeapon,
      player.weaponChargeTimer,
      player.chainsawActive,
      time
    );
  }

  // Active raised portable torch held in off-hand when not swinging it
  if (player.torchActive && player.torchSwingTimer <= 0 && !carriedPlayerColorId && player.carriedTrunks === 0) {
    const tx = x + (Math.cos(player.aimAngle) >= 0 ? -11 : 7);
    const ty = y - 19 - bodyBob;
    ctx.fillStyle = '#703d1d';
    ctx.fillRect(tx, ty + 4, 4, 8);
    ctx.fillStyle = '#c7a472';
    ctx.fillRect(tx - 1, ty + 2, 6, 3);
    const fl = Math.sin(time * 20 + player.id) > 0 ? 2 : 0;
    ctx.fillStyle = '#ff771c';
    ctx.fillRect(tx - 2, ty - 3 - fl, 8, 6 + fl);
    ctx.fillStyle = '#fff18c';
    ctx.fillRect(tx, ty - 1 - fl, 4, 4);
  } else if (!player.torchActive && player.pocketEmbers > 0) {
    // Glowing pocket ember indicator on belt
    ctx.fillStyle = '#ff9c33';
    ctx.fillRect(x + 7, y - 13 - bodyBob, 4, 4);
    ctx.fillStyle = '#fff29c';
    ctx.fillRect(x + 8, y - 12 - bodyBob, 2, 2);
  }

  // Stunned dizzy pixel stars above head (1s melee knock)
  if (player.stunTimer > 0) {
    const s1x = Math.round(x + Math.cos(time * 12) * 10);
    const s2x = Math.round(x - Math.cos(time * 12) * 10);
    const sy = y - (player.carriedTrunks >= 2 ? 50 : 34) - bodyBob;
    ctx.fillStyle = '#fff275';
    ctx.fillRect(s1x, sy, 4, 4);
    ctx.fillStyle = '#ffaa33';
    ctx.fillRect(s2x, sy - 2, 4, 4);
  }

  // Subtle player ID tag in Co-op mode
  if (isCoop) {
    const tagY =
      y -
      (player.carriedTrunks >= 2 ? 52 : player.carriedTrunks === 1 || carriedPlayerColorId ? 43 : 36) -
      bodyBob;
    ctx.font = 'bold 9px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090b10';
    ctx.fillText(`P${player.id}`, x + 1, tagY + 1);
    ctx.fillStyle = theme.uiHex;
    ctx.fillText(`P${player.id}`, x, tagY);
  }

  // Bow draw charge bar, chainsaw heat/overheat bar, or reload bar
  if (
    player.carriedTrunks === 0 &&
    !carriedPlayerColorId &&
    player.secondaryWeapon === 'bow' &&
    player.weaponChargeTimer > 0
  ) {
    const pct = Math.min(1, player.weaponChargeTimer / 0.35);
    const barW = 24;
    const bx = x - 12;
    const by = y + 7;
    ctx.fillStyle = '#0c0f17';
    ctx.fillRect(bx - 2, by - 2, barW + 4, 7);
    ctx.fillStyle = '#24303d';
    ctx.fillRect(bx, by, barW, 3);
    ctx.fillStyle = pct >= 0.95 ? '#fff3a1' : '#7ae8ff';
    ctx.fillRect(bx, by, Math.max(2, Math.round(barW * pct)), 3);
  } else if (
    player.carriedTrunks === 0 &&
    !carriedPlayerColorId &&
    player.secondaryWeapon === 'chainsaw' &&
    (player.chainsawOverheatTimer > 0 || player.chainsawHeatTimer > 0)
  ) {
    const isOverheated = player.chainsawOverheatTimer > 0;
    const pct = isOverheated
      ? Math.max(0, Math.min(1, player.chainsawOverheatTimer / Math.max(0.1, player.reloadDuration || 3.0)))
      : Math.max(0, Math.min(1, player.chainsawHeatTimer / 4.0));
    const barW = 24;
    const bx = x - 12;
    const by = y + 7;
    ctx.fillStyle = '#0c0f17';
    ctx.fillRect(bx - 2, by - 2, barW + 4, 7);
    ctx.fillStyle = '#2d2326';
    ctx.fillRect(bx, by, barW, 3);
    ctx.fillStyle = isOverheated
      ? Math.sin(time * 22) > 0
        ? '#ff4733'
        : '#ff9642'
      : pct >= 0.72
        ? '#ff6a2b'
        : '#ffcf70';
    ctx.fillRect(bx, by, Math.max(2, Math.round(barW * pct)), 3);
  } else if (player.carriedTrunks === 0 && !carriedPlayerColorId && player.reloadTimer > 0) {
    const pct = 1 - Math.min(1, player.reloadTimer / player.reloadDuration);
    const barW = 24;
    const bx = x - 12;
    const by = y + 7;
    ctx.fillStyle = '#0c0f17';
    ctx.fillRect(bx - 2, by - 2, barW + 4, 7);
    ctx.fillStyle = '#383d4d';
    ctx.fillRect(bx, by, barW, 3);
    ctx.fillStyle = '#ffb84d';
    ctx.fillRect(bx, by, Math.round(barW * pct), 3);
  }
}

// (drawActiveTorch replaced by crisp drawPixelSpriteRotated implementation below)

interface PixelSpriteMatrix {
  rows: string[];
  pivotX: number;
  pivotY: number;
  palette: Record<string, string>;
}

/**
 * Rasterizes a pixel-art sprite rotated at an arbitrary angle using inverse nearest-neighbor
 * sampling over integer canvas coordinates — eliminating Canvas2D rotated-fillRect blur
 * and diagonal pinhole artifacts at every aim/swing angle.
 */
function drawPixelSpriteRotated(
  ctx: CanvasRenderingContext2D,
  sprite: PixelSpriteMatrix,
  worldX: number,
  worldY: number,
  angle: number,
  flipY = false,
  pixelScale = 1,
  paletteOverride?: Record<string, string>
) {
  const rows = sprite.rows;
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  if (w === 0 || h === 0) return;

  const palette = paletteOverride ?? sprite.palette;
  const scale = Math.max(1, Math.round(pixelScale));
  const cx = Math.round(worldX);
  const cy = Math.round(worldY);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const fy = flipY ? -1 : 1;

  const px0 = -sprite.pivotX;
  const px1 = w - 1 - sprite.pivotX;
  const py0 = -sprite.pivotY * fy;
  const py1 = (h - 1 - sprite.pivotY) * fy;
  const minLy = Math.min(py0, py1);
  const maxLy = Math.max(py0, py1);

  const corners: Array<[number, number]> = [
    [px0, minLy],
    [px1, minLy],
    [px0, maxLy],
    [px1, maxLy],
  ];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const [lx, ly] of corners) {
    const rx = (lx * cos - ly * sin) * scale;
    const ry = (lx * sin + ly * cos) * scale;
    if (rx < minX) minX = rx;
    if (rx > maxX) maxX = rx;
    if (ry < minY) minY = ry;
    if (ry > maxY) maxY = ry;
  }

  const startX = Math.floor(minX) - scale;
  const endX = Math.ceil(maxX) + scale;
  const startY = Math.floor(minY) - scale;
  const endY = Math.ceil(maxY) + scale;

  for (let iy = startY; iy <= endY; iy += scale) {
    let runStart = 0;
    let runLen = 0;
    let runColor = '';

    for (let ix = startX; ix <= endX; ix += scale) {
      const rx = (ix * cos + iy * sin) / scale;
      const ry = (-ix * sin + iy * cos) / scale;
      const lx = Math.round(rx + sprite.pivotX);
      const ly = Math.round(ry * fy + sprite.pivotY);

      let color = '';
      if (lx >= 0 && lx < w && ly >= 0 && ly < h) {
        const ch = rows[ly][lx];
        if (ch && ch !== '.') {
          color = palette[ch] ?? '';
        }
      }

      if (color === runColor) {
        if (color) runLen += scale;
      } else {
        if (runColor && runLen > 0) {
          ctx.fillStyle = runColor;
          ctx.fillRect(cx + runStart, cy + iy, runLen, scale);
        }
        runColor = color;
        runStart = ix;
        runLen = color ? scale : 0;
      }
    }

    if (runColor && runLen > 0) {
      ctx.fillStyle = runColor;
      ctx.fillRect(cx + runStart, cy + iy, runLen, scale);
    }
  }
}

const STARTER_REVOLVER_SPRITE: PixelSpriteMatrix = {
  pivotX: 1,
  pivotY: 4,
  palette: {
    k: '#090b10',
    w: '#8f4f24',
    d: '#572c10',
    h: '#b8703b',
    m: '#758094',
    c: '#99a5ba',
    l: '#cfd8e8',
    s: '#f4f7fc',
    t: '#aeb9cc',
  },
  rows: [
    '.................k...',
    '...kk...........ksk..',
    '..khkkkkkkkkkkkklllk.',
    '.khhkccccckmmllllllmk',
    '.ksskcddcckmmmmmmmmk.',
    '.kwwkccccckkkkkkkk...',
    'kwwwwk.t.k...........',
    'kwwdwkkkk............',
    'kdddwk...............',
    'kdddk................',
    '.kkk.................',
  ],
};

const STARTER_REVOLVER_RELOAD_PALETTE: Record<string, string> = {
  k: '#090b10',
  w: '#6b3b1b',
  d: '#42220c',
  h: '#8c552d',
  m: '#4a5261',
  c: '#5e687a',
  l: '#788396',
  s: '#9aa4b8',
  t: '#6c7587',
};

const AXE_SPRITE: PixelSpriteMatrix = {
  pivotX: 1,
  pivotY: 4,
  palette: {
    k: '#090b10',
    w: '#8f5228',
    d: '#572e12',
    h: '#b87340',
    s: '#5d697d',
    l: '#94a3b8',
    b: '#d6e0ef',
    e: '#ffffff',
  },
  rows: [
    '..............kkkkk.....',
    '.............ksssssk....',
    '..kkkkkkkkkkkkssssssk...',
    '.khhhhhhhhhhhhlllllllk..',
    'kwwwwwwwwwwwwwlbbbbbeek.',
    'kddddwwwwwwwwwbbbbbeeek.',
    '.kkkkkkkkkkkkkssbbeeekk.',
    '...............ksbeeek..',
    '...............kssbeek..',
    '................ksbeek..',
    '.................ksbek..',
    '..................kkk...',
  ],
};

const TORCH_SPRITE_EVEN: PixelSpriteMatrix = {
  pivotX: 0,
  pivotY: 5,
  palette: {
    k: '#090b10',
    w: '#8f5429',
    d: '#593115',
    c: '#c7a472',
    f: '#ff771c',
    y: '#fff494',
  },
  rows: [
    '..................kkkkk...',
    '.................kfffffk..',
    '...............kkfyyyyffk.',
    '...kkkkkkkkkkkcckfyyyyyfk.',
    '..kwwwwwwwwwwccckfyyyyyfk.',
    '..kddddddddddccckffffffk..',
    '...kkkkkkkkkkkcckfffffk...',
    '.................kkkkk....',
  ],
};

const TORCH_SPRITE_ODD: PixelSpriteMatrix = {
  pivotX: 0,
  pivotY: 5,
  palette: TORCH_SPRITE_EVEN.palette,
  rows: [
    '.................kkkkkk...',
    '................kffffffk..',
    '...............kfyyyyyffk.',
    '...kkkkkkkkkkkcckfyyyyffk.',
    '..kwwwwwwwwwwccckfyyyyffk.',
    '..kddddddddddccckffffffk..',
    '...kkkkkkkkkkkcckfffffk...',
    '.................kkkkk....',
  ],
};

const WEAPON_ICON_SPRITES: Record<WeaponId, PixelSpriteMatrix> = {
  starter: STARTER_REVOLVER_SPRITE,
  axe: AXE_SPRITE,
  bow: {
    pivotX: 11,
    pivotY: 8,
    palette: {
      k: '#090b10',
      w: '#a6622e',
      d: '#5c3112',
      h: '#cf894e',
      g: '#3d2415',
      s: '#dfe7f2',
      a: '#b8864d',
      e: '#f5f9ff',
      f: '#e04836',
    },
    rows: [
      '....kkk............',
      '...khhdk...........',
      '....skwwdk.........',
      '....s.kwwdk........',
      '....s..kwwdk.......',
      '....s...kggdk......',
      '....s....kggdk.....',
      '...kfk...kggdk.....',
      '..kffaaaaaaaaaeek..',
      '...kfk...kggdk.....',
      '....s....kggdk.....',
      '....s...kggdk......',
      '....s..kwwdk.......',
      '....s.kwwdk........',
      '....skwwdk.........',
      '...khhdk...........',
      '....kkk............',
    ],
  },
  crossbow: {
    pivotX: 5,
    pivotY: 7,
    palette: {
      k: '#090b10',
      w: '#854920',
      d: '#4f290e',
      h: '#ad6532',
      m: '#66738a',
      l: '#c8d4e6',
      s: '#dbe3ee',
      e: '#ffffff',
      f: '#42b862',
    },
    rows: [
      '...........kkk..........',
      '..........klllk.........',
      '..........s.kmmk........',
      '.........s...kmmk.......',
      '........s.....kmmk......',
      '..kkkkkkskkkkkkmmk......',
      '.khhhhhhhhllmmmmllllleek',
      'kwwwwwwwwkffmmmmmmmmmeee',
      '.kdddddkkkllmmmmllllleek',
      '..kkkkk.s.kkkkkkmmk.....',
      '........s......kmmk.....',
      '.........s....kmmk......',
      '..........skllmmk.......',
      '...........kkkkk........',
    ],
  },
  shotgun: {
    pivotX: 2,
    pivotY: 4,
    palette: {
      k: '#090b10',
      w: '#8a4a22',
      d: '#542a10',
      h: '#b36b3b',
      m: '#5a6375',
      l: '#aeb9cc',
      s: '#e6edf7',
      p: '#96562b',
    },
    rows: [
      '........kkkkkkkkkkkkkkkkkk.',
      '...kkkkkllllllllllllllllssk',
      '..khhhhhmmmmmmmmmmmmmmmmmmk',
      '.kwwwwwwmmmmmmmmppppppmmkkk',
      'kddddddwmmmmkkkpppppppkkk..',
      'kdddddddkk.k.k..kkkkkk.....',
      'kdddddk...kkk..............',
      '.kkkkk.....................',
    ],
  },
  spear: {
    pivotX: 2,
    pivotY: 3,
    palette: {
      k: '#090b10',
      w: '#8c532b',
      d: '#542f16',
      g: '#3d2415',
      m: '#738096',
      l: '#cfd9e8',
      e: '#ffffff',
    },
    rows: [
      '....................kkkk...',
      '...................kllleek.',
      '.kkkkkkkkkkggkkkkkkmmmmleek',
      'kwwwwwwwwwwggwwwwwwmmmmlllk',
      '.kkkkkkkkkkggkkkkkkmmlllek.',
      '....................kkkk...',
    ],
  },
  pan: {
    pivotX: 1,
    pivotY: 6,
    palette: {
      k: '#090b10',
      w: '#6e4021',
      d: '#40220f',
      m: '#282e3b',
      i: '#3b4354',
      l: '#6c7994',
      s: '#b6c2d9',
    },
    rows: [
      '.............kkkkkkk....',
      '...........kklllllllk...',
      '..........klssssssssmk..',
      '.........klmmiiiiiimmk..',
      '.........klmiiiiiiiimk..',
      '.kkkkkkkkklmiiiisiiimk..',
      'k.wwwwwwwklmiiiiiiiimk..',
      '.kkkkkkkkklmmiiiiiimmk..',
      '.........klmmmmmmmmmmk..',
      '..........kllllllllmk...',
      '...........kkmmmmkkk....',
      '.............kkkk.......',
    ],
  },
  slingshot: {
    pivotX: 2,
    pivotY: 7,
    palette: {
      k: '#090b10',
      w: '#9c5c2e',
      d: '#5e3314',
      h: '#c47c45',
      r: '#d94230',
      p: '#42291a',
      s: '#cbd5e1',
    },
    rows: [
      '........kkk......',
      '.......khhwk.....',
      '......kwwdk.r....',
      '.....kwwdk...r...',
      '....kwwdk.....r..',
      '.kkkwwdk......kp.',
      'kwwwwdk.......ksk',
      'kddddk........kp.',
      '.kkkkwwdk.....r..',
      '....kwwdk....r...',
      '.....kwwdk..r....',
      '......kwwdkr.....',
      '.......khhwk.....',
      '........kkk......',
    ],
  },
  scythe: {
    pivotX: 1,
    pivotY: 7,
    palette: {
      k: '#090b10',
      w: '#5c3824',
      d: '#361f12',
      g: '#85563b',
      m: '#66738a',
      l: '#b2c0d6',
      e: '#f2f7ff',
    },
    rows: [
      '..............kkkkkkkkk...',
      '............kkmmmmmmmmmk..',
      '...........kmmllllllllmmk.',
      '..........kmmleeeeeeeeellk',
      '.........kmlek.kkkkkkkkkk.',
      '...kkkkkkkmmk.............',
      '..kggggwwwdk..............',
      '.kwwwwwwwdk...............',
      'kdddddddkk................',
      '.kkkkkkk..................',
    ],
  },
  nailgun: {
    pivotX: 2,
    pivotY: 4,
    palette: {
      k: '#090b10',
      y: '#eba828',
      o: '#a66d10',
      h: '#ffd15c',
      m: '#5a6478',
      s: '#dbe3ee',
      n: '#9aa6ba',
    },
    rows: [
      '..kkkkkkkkkkkkkkk...',
      '.khhhhhhhhhhhhhmmk..',
      '.kyyyyyyyyyyyyymmskk',
      '.kooooooooooookmmk..',
      '..kkkkkyyykkkkkkk...',
      '......kyyoknmk......',
      '.....kyyoknnk.......',
      '....kyyoknnk........',
      '....kkkkkkk.........',
    ],
  },
  flaregun: {
    pivotX: 2,
    pivotY: 4,
    palette: {
      k: '#090b10',
      r: '#e04226',
      d: '#912212',
      h: '#ff7a4d',
      m: '#383e4d',
      s: '#ffe07d',
    },
    rows: [
      '....kkkkkkkkkkkk.',
      '...khhhhhhhhhhhsk',
      '..krrrrrrrrrrrrsk',
      '.kmmkkkkkkkkkkksk',
      '.kmmkdddk.k......',
      'kmmmkdddkkkk.....',
      'kmmmk..kkk.......',
      'kmmk.............',
      '.kk..............',
    ],
  },
  dynamite: {
    pivotX: 3,
    pivotY: 5,
    palette: {
      k: '#090b10',
      r: '#d93626',
      d: '#851b12',
      h: '#ff664d',
      c: '#252933',
      w: '#d9d2c0',
      f: '#ff9d24',
      y: '#fff59c',
    },
    rows: [
      '.............kkky.',
      '............kwwfy.',
      '..kkkkkkkkkkwkfff.',
      '.khhhccrrrccrrk...',
      '.krrrcchhhcchhk...',
      '.kdddccdddccddk...',
      '.krrrccrrrccrrk...',
      '.kdddccdddccddk...',
      '..kkkkkkkkkkkk....',
    ],
  },
  chainsaw: {
    pivotX: 2,
    pivotY: 5,
    palette: {
      k: '#090b10',
      r: '#de4526',
      d: '#872110',
      h: '#ff7147',
      b: '#2d3340',
      m: '#738096',
      e: '#eef4fc',
    },
    rows: [
      '.....kkkkkk...............',
      '....kbbbbbbk..............',
      '..kkkhhhhhhk.ke.ke.ke.kk..',
      '.kbbkrrrrrrmkeeeeeeeeeeek.',
      'kbbbkrrrrrrmmmmmmmmmmmmmmk',
      'kbbdkddddddmkeeeeeeeeeeek.',
      '.kkkkddddddk.ke.ke.ke.kk..',
      '....kkkkkkkk..............',
    ],
  },
};

function drawActiveTorch(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  angle: number,
  time: number,
  swingTimer: number
) {
  const swingOffset = Math.sin(swingTimer * 22) * 0.9;
  const sprite = Math.sin(time * 24) > 0 ? TORCH_SPRITE_EVEN : TORCH_SPRITE_ODD;
  drawPixelSpriteRotated(ctx, sprite, px, py, angle + swingOffset, false, 1);
}

function drawAxe(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  angle: number,
  swingTimer: number
) {
  const flip = Math.cos(angle) < 0;
  const progress = 1 - Math.min(1, swingTimer / 0.22);
  const swingOffset = -0.95 + Math.sin(Math.min(1, progress * 1.15) * (Math.PI * 0.65)) * 1.85;
  const effectiveAngle = angle + (flip ? -swingOffset : swingOffset);
  drawPixelSpriteRotated(ctx, AXE_SPRITE, px, py, effectiveAngle, flip, 1);
}

const BOW_DRAWN_SPRITE: PixelSpriteMatrix = {
  pivotX: 11,
  pivotY: 8,
  palette: WEAPON_ICON_SPRITES.bow.palette,
  rows: [
    '....kkk............',
    '...khhdk...........',
    '...skwwdk..........',
    '..s..kwwdk.........',
    '..s...kwwdk........',
    '.s.....kggdk.......',
    '.s......kggdk......',
    'kfk.....kggdk......',
    'ffaaaaaaaaaaeeek...',
    'kfk.....kggdk......',
    '.s......kggdk......',
    '.s.....kggdk.......',
    '..s...kwwdk........',
    '..s..kwwdk.........',
    '...skwwdk..........',
    '...khhdk...........',
    '....kkk............',
  ],
};

const BOW_UNLOADED_SPRITE: PixelSpriteMatrix = {
  pivotX: 11,
  pivotY: 8,
  palette: WEAPON_ICON_SPRITES.bow.palette,
  rows: [
    '....kkk............',
    '...khhdk...........',
    '....skwwdk.........',
    '....s.kwwdk........',
    '....s..kwwdk.......',
    '....s...kggdk......',
    '....s....kggdk.....',
    '....s....kggdk.....',
    '....s....kggdk.....',
    '....s....kggdk.....',
    '....s....kggdk.....',
    '....s...kggdk......',
    '....s..kwwdk.......',
    '....s.kwwdk........',
    '....skwwdk.........',
    '...khhdk...........',
    '....kkk............',
  ],
};

const CROSSBOW_RELOAD_SPRITE: PixelSpriteMatrix = {
  pivotX: 5,
  pivotY: 7,
  palette: WEAPON_ICON_SPRITES.crossbow.palette,
  rows: [
    '...........kkk..........',
    '..........klllk.........',
    '...........skmmk........',
    '...........s.kmmk.......',
    '...........s..kmmk......',
    '..kkkkkkkkkskkkmmk......',
    '.khhhhhhhhllmmmmk.......',
    'kwwwwwwwwkmmmmmmk.......',
    '.kdddddkkkllmmmmk.......',
    '..kkkkk....skkkmmk......',
    '...........s..kmmk......',
    '...........s.kmmk.......',
    '...........sklmmk.......',
    '...........kkkkk........',
  ],
};

const ARROW_PROJECTILE_SPRITE: PixelSpriteMatrix = {
  pivotX: 6,
  pivotY: 2,
  palette: {
    k: '#090b10',
    f: '#e04836',
    a: '#c89b60',
    l: '#dbe3ee',
    e: '#ffffff',
  },
  rows: [
    'kfk......kk..',
    'ffaaaaaaaaeek',
    'kfk......kk..',
  ],
};

const BOLT_PROJECTILE_SPRITE: PixelSpriteMatrix = {
  pivotX: 5,
  pivotY: 2,
  palette: {
    k: '#090b10',
    f: '#42b862',
    m: '#7d8ca3',
    l: '#d9e5f5',
    e: '#ffffff',
  },
  rows: [
    'kfk.....kkk.',
    'ffmmmmllleek',
    'kfk.....kkk.',
  ],
};

function drawSpearThrust(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  angle: number,
  thrustTimer: number
) {
  const flip = Math.cos(angle) < 0;
  const t = Math.max(0, Math.min(1, thrustTimer / 0.22));
  const lunge = Math.round(Math.sin(t * Math.PI) * 16);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const drawX = Math.round(px + cos * lunge);
  const drawY = Math.round(py + sin * lunge);

  // Thrust shock-line in front of the spearhead
  if (t > 0.2) {
    const startDist = lunge + 16;
    const endDist = lunge + 44;
    ctx.save();
    ctx.strokeStyle = t > 0.55 ? 'rgba(240, 248, 255, 0.85)' : 'rgba(180, 214, 245, 0.52)';
    ctx.lineWidth = t > 0.55 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(Math.round(px + cos * startDist), Math.round(py + sin * startDist));
    ctx.lineTo(Math.round(px + cos * endDist), Math.round(py + sin * endDist));
    ctx.stroke();
    ctx.restore();
  }

  drawPixelSpriteRotated(ctx, WEAPON_ICON_SPRITES.spear, drawX, drawY, angle, flip, 1);
}

const SLINGSHOT_RELOAD_SPRITE: PixelSpriteMatrix = {
  pivotX: 2,
  pivotY: 7,
  palette: WEAPON_ICON_SPRITES.slingshot.palette,
  rows: [
    '........kkk......',
    '.......khhwk.....',
    '......kwwdkr.....',
    '.....kwwdkr......',
    '....kwwdkr.......',
    '.kkkwwdkr........',
    'kwwwwdkr.........',
    'kddddkr..........',
    '.kkkkwwdkr.......',
    '....kwwdkr.......',
    '.....kwwdkr......',
    '......kwwdkr.....',
    '.......khhwk.....',
    '........kkk......',
  ],
};

function drawPanSwing(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  angle: number,
  swingTimer: number
) {
  const flip = Math.cos(angle) < 0;
  const progress = 1 - Math.min(1, swingTimer / 0.22);
  const swingOffset = -1.15 + Math.sin(Math.min(1, progress * 1.1) * (Math.PI * 0.68)) * 2.25;
  const effectiveAngle = angle + (flip ? -swingOffset : swingOffset);

  if (progress < 0.85) {
    const alpha = (1 - progress / 0.85) * 0.72;
    ctx.save();
    ctx.strokeStyle = `rgba(220, 232, 248, ${alpha.toFixed(2)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(Math.round(px), Math.round(py), 28, angle - 0.9, angle + 0.9);
    ctx.stroke();
    ctx.restore();
  }

  drawPixelSpriteRotated(ctx, WEAPON_ICON_SPRITES.pan, px, py, effectiveAngle, flip, 1);
}

function drawWeapon(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  angle: number,
  recoilOffset: number,
  isReloading: boolean,
  weaponId: WeaponId = 'starter',
  chargeTimer = 0,
  chainsawActive = false,
  time = 0
) {
  const flip = Math.cos(angle) < 0;
  const rx = Math.round(recoilOffset);
  const jitterX = weaponId === 'chainsaw' && chainsawActive ? Math.round(Math.sin(time * 58) * 1.4) : 0;
  const jitterY = weaponId === 'chainsaw' && chainsawActive ? Math.round(Math.cos(time * 66) * 1.2) : 0;
  const drawX = px - Math.cos(angle) * rx + jitterX;
  const drawY = py - Math.sin(angle) * rx + jitterY;

  if (weaponId === 'axe') {
    drawPixelSpriteRotated(ctx, AXE_SPRITE, drawX, drawY, angle, flip, 1);
    return;
  }

  if (weaponId === 'bow') {
    const bowSprite =
      chargeTimer > 0
        ? BOW_DRAWN_SPRITE
        : isReloading
          ? BOW_UNLOADED_SPRITE
          : WEAPON_ICON_SPRITES.bow;
    drawPixelSpriteRotated(ctx, bowSprite, drawX, drawY, angle, flip, 1);
    return;
  }

  if (weaponId === 'crossbow') {
    const cbSprite = isReloading ? CROSSBOW_RELOAD_SPRITE : WEAPON_ICON_SPRITES.crossbow;
    drawPixelSpriteRotated(ctx, cbSprite, drawX, drawY, angle, flip, 1);
    return;
  }

  if (weaponId === 'slingshot') {
    const slSprite = isReloading ? SLINGSHOT_RELOAD_SPRITE : WEAPON_ICON_SPRITES.slingshot;
    drawPixelSpriteRotated(ctx, slSprite, drawX, drawY, angle, flip, 1);
    return;
  }

  const sprite = WEAPON_ICON_SPRITES[weaponId] ?? STARTER_REVOLVER_SPRITE;
  const paletteOverride =
    weaponId === 'starter' && isReloading ? STARTER_REVOLVER_RELOAD_PALETTE : undefined;
  drawPixelSpriteRotated(ctx, sprite, drawX, drawY, angle, flip, 1, paletteOverride);

  if (weaponId === 'chainsaw' && chainsawActive) {
    const tipX = Math.round(drawX + Math.cos(angle) * 22);
    const tipY = Math.round(drawY + Math.sin(angle) * 22);
    const sparkPhase = Math.sin(time * 42);
    ctx.fillStyle = sparkPhase > 0 ? '#fff59c' : '#ffcf70';
    ctx.fillRect(tipX - 2, tipY - 2, 4, 4);
    ctx.fillStyle = '#ff9124';
    ctx.fillRect(
      Math.round(tipX + Math.cos(angle + 1.1) * 4) - 1,
      Math.round(tipY + Math.sin(angle + 1.1) * 4) - 1,
      3,
      3
    );
  }
}

/**
 * Draws a weapon dropped on the arena ground (crisp pixel sprite + shadow + bob).
 */
export function drawGroundWeapon(
  ctx: CanvasRenderingContext2D,
  weaponId: WeaponId,
  wx: number,
  wy: number,
  time: number,
  bobPhase = 0
) {
  const bob = Math.round(Math.sin(time * 4.2 + bobPhase) * 2.0);
  const x = Math.round(wx);
  const y = Math.round(wy);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.46)';
  ctx.fillRect(x - 10, y + 2, 20, 5);

  const sprite = WEAPON_ICON_SPRITES[weaponId] ?? STARTER_REVOLVER_SPRITE;
  const h = sprite.rows.length;
  const w = sprite.rows[0]?.length ?? 16;
  const midX = (w - 1) / 2;
  const midY = (h - 1) / 2;
  const centeredGround: PixelSpriteMatrix = {
    rows: sprite.rows,
    pivotX: midX,
    pivotY: midY,
    palette: sprite.palette,
  };

  drawPixelSpriteRotated(ctx, centeredGround, x, y - Math.round(h / 2) + 2 + bob, -0.15, false, 1);
}

/**
 * Draws a crisp centered pixel-art weapon icon inside a UI canvas (Match Setup / Editor).
 */
export function drawWeaponIcon(
  ctx: CanvasRenderingContext2D,
  weaponId: WeaponId,
  width: number,
  height = width
) {
  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = false;

  const sprite = WEAPON_ICON_SPRITES[weaponId] ?? STARTER_REVOLVER_SPRITE;
  const sw = sprite.rows[0]?.length ?? 18;
  const sh = sprite.rows.length;
  const pixelScale = Math.max(1, Math.floor(Math.min((width - 4) / sw, (height - 4) / sh)));
  const cx = Math.round(width / 2);
  const cy = Math.round(height / 2);

  // Center sprite around its visual midpoint
  const midX = (sw - 1) / 2;
  const midY = (sh - 1) / 2;
  const centeredSprite: PixelSpriteMatrix = {
    rows: sprite.rows,
    pivotX: midX,
    pivotY: midY,
    palette: sprite.palette,
  };

  drawPixelSpriteRotated(ctx, centeredSprite, cx, cy, -0.18, false, pixelScale);
}

/**
 * 32x32 Pixel + Voxel Zombies & Gnawers
 */
export function drawZombie(ctx: CanvasRenderingContext2D, z: Zombie, time: number) {
  drawZombieBody(ctx, z, time);
  if ((z.nailHits ?? 0) > 0 && z.emergeTimer <= 0 && (z.pinnedTimer ?? 0) <= 0) {
    const nx = Math.round(z.x);
    const ny = Math.round(z.y - 12);
    const count = Math.min(2, z.nailHits ?? 0);
    for (let i = 0; i < count; i++) {
      const ox = nx - 5 + i * 7;
      const oy = ny - i * 3;
      ctx.fillStyle = '#090b10';
      ctx.fillRect(ox - 1, oy - 1, 6, 4);
      ctx.fillStyle = '#dbe3ee';
      ctx.fillRect(ox, oy, 4, 2);
      ctx.fillStyle = '#ffd15c';
      ctx.fillRect(ox - 1, oy - 1, 2, 3);
    }
  }
  if ((z.pinnedTimer ?? 0) > 0 && z.emergeTimer <= 0) {
    const px = Math.round(z.x);
    const py = Math.round(z.y);
    if (z.pinnedByNail) {
      // Amber/steel pin ring at feet + 3 nails pinning zombie to the ground
      ctx.strokeStyle = 'rgba(255, 209, 92, 0.82)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py + 1, z.kind === 'brute' ? 16 : 12, 5, 0, 0, Math.PI * 2);
      ctx.stroke();

      const nailOffsets = [-7, 0, 7];
      for (let i = 0; i < nailOffsets.length; i++) {
        const ox = px + nailOffsets[i];
        const oy = py - 5 - (i % 2) * 3;
        ctx.fillStyle = '#090b10';
        ctx.fillRect(ox - 2, oy - 5, 4, 8);
        ctx.fillStyle = '#dbe3ee';
        ctx.fillRect(ox - 1, oy - 3, 2, 5);
        ctx.fillStyle = '#ffd15c';
        ctx.fillRect(ox - 2, oy - 5, 4, 2);
      }
    } else {
      // Crisp cyan/amber pin ring at feet + embedded crossbow bolt sticking out of chest
      ctx.strokeStyle = 'rgba(130, 224, 255, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py + 1, 12, 5, 0, 0, Math.PI * 2);
      ctx.stroke();

      drawPixelSpriteRotated(ctx, BOLT_PROJECTILE_SPRITE, px - 2, py - 14, -0.32, false, 1);
    }
  }
  if ((z.interruptTimer ?? 0) > 0 && z.emergeTimer <= 0) {
    const ix = Math.round(z.x);
    const iy = Math.round(z.y - (z.kind === 'brute' ? 38 : 30));
    const s1x = Math.round(ix + Math.cos(time * 18) * 8);
    const s2x = Math.round(ix - Math.cos(time * 18) * 8);
    ctx.fillStyle = '#090b10';
    ctx.fillRect(s1x - 1, iy - 1, 5, 5);
    ctx.fillRect(s2x - 1, iy - 3, 5, 5);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(s1x, iy, 3, 3);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(s2x, iy - 2, 3, 3);
  }
  if ((z.alertTimer ?? 0) > 0 && z.emergeTimer <= 0 && (z.pinnedTimer ?? 0) <= 0) {
    const ax = Math.round(z.x);
    const ay = Math.round(z.y - (z.kind === 'brute' ? 40 : 33));
    ctx.fillStyle = '#090b10';
    ctx.fillRect(ax - 2, ay - 8, 5, 10);
    ctx.fillStyle = '#ff6b4a';
    ctx.fillRect(ax - 1, ay - 7, 3, 5);
    ctx.fillStyle = '#ffe07d';
    ctx.fillRect(ax - 1, ay - 1, 3, 2);
  }
}

function drawZombieBody(ctx: CanvasRenderingContext2D, z: Zombie, time: number) {
  const x = Math.round(z.x);
  const y = Math.round(z.y);

  // Emerging from ground in total darkness
  if (z.emergeTimer > 0) {
    const progress = 1 - Math.min(1, z.emergeTimer / 0.55);
    const emergeH = Math.max(4, Math.round(progress * 22));
    ctx.fillStyle = '#332419';
    ctx.fillRect(x - 12, y - 4, 24, 8);
    ctx.fillStyle = '#4d3726';
    ctx.fillRect(x - 9, y - 6, 18, 5);
    ctx.fillStyle =
      z.kind === 'extinguisher'
        ? '#1c2733'
        : z.kind === 'tracker'
          ? '#6e7351'
          : '#6d995c';
    ctx.fillRect(x - 6, y - emergeH, 12, Math.min(8, emergeH));
    if (emergeH > 8) {
      ctx.fillStyle =
        z.kind === 'runner'
          ? '#4d6b6e'
          : z.kind === 'brute'
            ? '#334866'
            : z.kind === 'spitter'
              ? '#3e523a'
              : z.kind === 'tracker'
                ? '#4a4335'
                : z.kind === 'extinguisher'
                  ? '#121b24'
                  : '#3a4a42';
      ctx.fillRect(x - 8, y - emergeH + 8, 16, emergeH - 8);
    }
    return;
  }

  if (z.kind === 'gnawer') {
    // Roedor de Lenha: pequeno, quase de quatro, dentes enormes e um saco de lenha às costas
    const dir =
      Math.abs(z.vx) > 0.4
        ? Math.sign(z.vx)
        : z.facingAngle !== undefined
          ? Math.sign(Math.cos(z.facingAngle)) || 1
          : 1;
    const scurry = Math.round(Math.abs(Math.sin(z.walkPhase * 1.5)) * 2);
    const pawStride = Math.round(Math.sin(z.walkPhase * 1.5) * 2.5);

    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.fillRect(x - 10, y - 2, 20, 5);

    if (z.hitFlash > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 9, y - 18, 18, 16);
      return;
    }

    // Cauda fina atrás
    ctx.fillStyle = '#997262';
    ctx.fillRect(x - dir * 10, y - 5 - scurry, 5, 2);
    ctx.fillRect(x - dir * 13, y - 6 - scurry, 4, 2);

    // 4 patas curtas correndo quase de quatro
    ctx.fillStyle = '#3d281a';
    ctx.fillRect(x - 6 + pawStride, y - 4, 3, 4);
    ctx.fillRect(x + 3 - pawStride, y - 4, 3, 4);
    ctx.fillStyle = '#523826';
    ctx.fillRect(x - 4 - pawStride, y - 3, 3, 3);
    ctx.fillRect(x + 2 + pawStride, y - 3, 3, 3);

    // Corpo pequeno e agachado quase de quatro
    drawVoxel(ctx, x - 7, y - 9 - scurry, 14, 7, 7, '#6e4e37', '#422c1d', '#8c6649', '#2b1b11');

    // Saco de lenha às costas (vazio/enrolado antes de roubar; estufado com galhos ao roubar!)
    const hasLoot = z.stolenFuel > 0;
    const sackX = x - dir * 2 - (hasLoot ? 6 : 5);
    const sackY = y - (hasLoot ? 18 : 14) - scurry;
    const sackW = hasLoot ? 12 : 9;
    const sackH = hasLoot ? 9 : 6;
    drawVoxel(
      ctx,
      sackX,
      sackY,
      sackW,
      sackH,
      hasLoot ? 7 : 5,
      '#b38c57',
      '#7a5a30',
      '#cfb07c',
      '#4f391c'
    );
    // Corda amarrando o saco
    ctx.fillStyle = '#3d2812';
    ctx.fillRect(sackX + 1, sackY + 2, sackW - 2, 1);
    if (hasLoot) {
      // Galhos/lenhas saindo do topo do saco às costas
      ctx.fillStyle = '#6e3d1d';
      ctx.fillRect(sackX - dir * 2 + 2, sackY - 5, 3, 5);
      ctx.fillRect(sackX - dir * 2 + 6, sackY - 6, 3, 6);
      ctx.fillStyle = '#e0b379';
      ctx.fillRect(sackX - dir * 2 + 2, sackY - 5, 2, 2);
      ctx.fillRect(sackX - dir * 2 + 6, sackY - 6, 2, 2);
    }

    // Cabeça projetada para baixo/frente (postura quase quadrúpede)
    const headX = x + dir * 5 - 4;
    const headY = y - 10 - scurry;
    drawVoxel(ctx, headX, headY, 8, 6, 5, '#825d42', '#523826', '#9e7354');
    // Orelhas pequenas atrás da cabeça
    ctx.fillStyle = '#523826';
    ctx.fillRect(headX + (dir > 0 ? 1 : 5), headY - 6, 2, 3);
    // Olhos espertos brilhantes
    ctx.fillStyle = '#ffbb22';
    ctx.fillRect(headX + (dir > 0 ? 5 : 1), headY - 4, 2, 2);

    // DENTES ENORMES salientes no focinho
    const teethX = x + dir * 7 - (dir < 0 ? 2 : 0);
    ctx.fillStyle = '#d9ccb0';
    ctx.fillRect(teethX, headY - 1, 4, 5);
    ctx.fillStyle = '#fff9e0';
    ctx.fillRect(teethX, headY - 1, 3, 5);
    ctx.fillStyle = '#3b2819';
    ctx.fillRect(teethX + 1, headY, 1, 4);

    if (z.burnTimer > 0) {
      drawBurnOverlay(ctx, x, y - 10 - scurry, time);
    }
    return;
  }

  if (z.kind === 'runner') {
    // Corredor: magro, inclinado para a frente, fato de treino desbotado, um só ténis, braços agitados
    const dir = Math.abs(z.vx) > 0.5 ? Math.sign(z.vx) : z.variant % 2 === 0 ? 1 : -1;
    const stride = Math.sin(z.walkPhase);
    const bob = Math.round(Math.abs(stride) * 2.5);
    const leftLegY = stride > 0.2 ? -3 : 0;
    const rightLegY = stride < -0.2 ? -3 : 0;
    const armPhase = Math.sin(z.walkPhase * 1.55);
    const armSwing = Math.round(armPhase * 6);
    const armLiftA = Math.round(Math.cos(z.walkPhase * 1.55) * 4);
    const armLiftB = -armLiftA;

    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(x - 9, y - 2, 18, 6);

    if (z.hitFlash > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 6 + dir * 2, y - 26 - bob, 13, 24);
      return;
    }

    // Pernas magras do fato de treino desbotado (uma descalça, outra com um só ténis)
    const leftLegX = x - 4 + Math.round(stride * 2);
    const rightLegX = x + 2 - Math.round(stride * 2);
    ctx.fillStyle = '#2d4042';
    ctx.fillRect(leftLegX, y - 7 + leftLegY, 3, 5);
    ctx.fillRect(rightLegX, y - 7 + rightLegY, 3, 5);
    // Faixa lateral desbotada na calça
    ctx.fillStyle = '#aba382';
    ctx.fillRect(leftLegX, y - 6 + leftLegY, 1, 3);
    ctx.fillRect(rightLegX + 2, y - 6 + rightLegY, 1, 3);

    // Pé esquerdo DESCALÇO (sem ténis)
    ctx.fillStyle = '#5a7d4d';
    ctx.fillRect(leftLegX, y - 2 + leftLegY, 3, 2);
    ctx.fillStyle = '#3a5430';
    ctx.fillRect(leftLegX + (dir > 0 ? 2 : -1), y - 2 + leftLegY, 2, 2);

    // Pé direito com UM SÓ TÉNIS desbotado (sola branca + tecido vermelho gasto)
    ctx.fillStyle = '#9e433a';
    ctx.fillRect(rightLegX - (dir < 0 ? 2 : 0), y - 3 + rightLegY, 5, 2);
    ctx.fillStyle = '#ded7c5';
    ctx.fillRect(rightLegX - (dir < 0 ? 2 : 0), y - 1 + rightLegY, 5, 2);

    // Braço de trás (agitado exageradamente)
    const backArmX = x - dir * 5 - armSwing;
    const backArmY = y - 16 - bob + armLiftB;
    drawVoxel(ctx, backArmX - 1, backArmY, 3, 6, 3, '#425e61', '#283b3d', '#5c7f82');
    ctx.fillStyle = '#6d995c';
    ctx.fillRect(backArmX - 1, backArmY + 3, 3, 3);

    // Tronco magro e inclinado para a frente em fato de treino desbotado
    const torsoX = x - 5 + dir * 2;
    drawVoxel(ctx, torsoX, y - 14 - bob, 10, 7, 8, '#4d6b6e', '#314547', '#6b8e91', '#1f2d2e');
    // Zíper e faixas desbotadas do agasalho
    ctx.fillStyle = '#b8b08c';
    ctx.fillRect(torsoX + (dir > 0 ? 1 : 8), y - 14 - bob, 1, 7);
    ctx.fillStyle = '#999275';
    ctx.fillRect(torsoX + 4, y - 13 - bob, 2, 6);

    // Cabeça magra inclinada ainda mais à frente
    const headX = x - 4 + dir * 4;
    const headY = y - 22 - bob;
    drawVoxel(ctx, headX, headY, 9, 8, 7, '#6b9459', '#436337', '#84b370', '#2b4223');
    // Faixa atlética de suor desbotada na testa
    ctx.fillStyle = '#964740';
    ctx.fillRect(headX, headY - 6, 9, 2);
    ctx.fillStyle = '#b8635c';
    ctx.fillRect(headX + 1, headY - 6, 7, 1);
    // Boca ofegante e olhos acesos
    ctx.fillStyle = '#25361f';
    ctx.fillRect(headX + (dir > 0 ? 4 : 2), headY - 2, 3, 2);
    ctx.fillStyle = z.repelTimer > 0 ? '#ff6644' : '#e6ff80';
    ctx.fillRect(headX + (dir > 0 ? 5 : 1), headY - 4, 2, 2);

    // Braço da frente (agitando alto e rápido para a frente e para trás)
    const frontArmX = x + dir * 4 + armSwing;
    const frontArmY = y - 17 - bob + armLiftA;
    drawVoxel(ctx, frontArmX - 1, frontArmY, 3, 6, 3, '#56787a', '#354d4f', '#739a9e');
    ctx.fillStyle = '#7ba868';
    ctx.fillRect(frontArmX - 1, frontArmY + 3, 3, 3);

    if (z.burnTimer > 0) {
      drawBurnOverlay(ctx, torsoX + 5, y - 14 - bob, time);
    }
    return;
  }

  if (z.kind === 'spitter') {
    // Cuspidor: corcunda, papo inchado verde-ácido que brilha antes do cuspe
    const dir =
      Math.abs(z.vx) > 0.4
        ? Math.sign(z.vx)
        : z.facingAngle !== undefined
          ? Math.sign(Math.cos(z.facingAngle)) || 1
          : z.variant % 2 === 0
            ? 1
            : -1;
    const shamble = Math.sin(z.walkPhase);
    const bob = Math.round(Math.abs(shamble) * 1.8);
    const leftLegY = shamble > 0.25 ? -2 : 0;
    const rightLegY = shamble < -0.25 ? -2 : 0;
    const windup = z.specialTimer && z.specialTimer > 0 ? Math.min(1, 1 - z.specialTimer / 0.8) : 0;
    const isCharging = windup > 0;
    const glowPulse = isCharging ? 0.55 + 0.45 * Math.sin(time * 26) : 0;
    const swell = isCharging ? 1 + Math.round(windup * 2.5) : 0;

    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.fillRect(x - 10, y - 2, 20, 6);

    if (z.hitFlash > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 8, y - 24 - bob, 16, 22);
      return;
    }

    // Pernas arqueadas e fracas
    ctx.fillStyle = '#242e22';
    ctx.fillRect(x - 5, y - 6 + leftLegY, 3, 6);
    ctx.fillRect(x + 2, y - 6 + rightLegY, 3, 6);

    // Corcunda nas costas (tronco arqueado bem saliente atrás)
    const humpX = x - 6 - dir * 2;
    drawVoxel(ctx, humpX, y - 18 - bob, 12, 11, 10, '#3e523a', '#283625', '#55704f', '#1a2418');
    // Pústulas esverdeadas na corcunda
    ctx.fillStyle = isCharging ? '#8bff42' : '#4fa339';
    ctx.fillRect(humpX + (dir > 0 ? 2 : 7), y - 24 - bob, 3, 3);
    ctx.fillRect(humpX + (dir > 0 ? 4 : 5), y - 20 - bob, 2, 2);

    // Braços finos e nervosos encolhidos perto do corpo
    const armShake = isCharging ? Math.round(Math.sin(time * 32) * 1.5) : 0;
    drawVoxel(ctx, x - 9 + armShake, y - 14 - bob, 3, 6, 3, '#5c824e', '#3a5430', '#79a668');
    drawVoxel(ctx, x + 6 - armShake, y - 14 - bob, 3, 6, 3, '#5c824e', '#3a5430', '#79a668');

    // Cabeça projetada à frente e baixa (postura corcunda)
    const headX = x - 5 + dir * 4;
    const headY = y - 19 - bob;
    drawVoxel(ctx, headX, headY, 9, 7, 6, '#658f54', '#405e34', '#80b06d', '#283d20');
    // Olhos arregalados esverdeados
    ctx.fillStyle = isCharging ? '#eeff80' : '#b7ff66';
    ctx.fillRect(headX + (dir > 0 ? 5 : 1), headY - 4, 2, 2);
    ctx.fillRect(headX + (dir > 0 ? 2 : 4), headY - 4, 2, 2);
    // Boca escancarada quando vai cuspir
    ctx.fillStyle = isCharging ? '#b8ff4d' : '#24361d';
    ctx.fillRect(headX + (dir > 0 ? 4 : 2), headY - 1, 3, isCharging ? 3 : 2);

    // Papo inchado verde-ácido (brilha intensamente antes do cuspe)
    const sacW = 9 + swell * 2;
    const sacH = 6 + swell;
    const sacX = Math.round(x + dir * 4 - sacW / 2);
    const sacY = y - 14 - bob - Math.round(swell * 0.5);

    if (isCharging) {
      // Halo luminoso de aviso durante os 0,8 s
      ctx.fillStyle =
        glowPulse > 0.5 ? 'rgba(165, 255, 70, 0.42)' : 'rgba(102, 255, 51, 0.28)';
      ctx.fillRect(sacX - 2, sacY - 2, sacW + 4, sacH + 4);
    }

    ctx.fillStyle = isCharging ? '#287a1c' : '#225918';
    ctx.fillRect(sacX, sacY, sacW, sacH);
    ctx.fillStyle = isCharging ? (glowPulse > 0.5 ? '#9eff45' : '#66ff33') : '#46b832';
    ctx.fillRect(sacX + 1, sacY + 1, sacW - 2, sacH - 2);
    ctx.fillStyle = isCharging ? '#eaff99' : '#85eb52';
    ctx.fillRect(sacX + 2, sacY + 1, Math.max(2, sacW - 5), Math.max(2, sacH - 3));

    if (z.burnTimer > 0) {
      drawBurnOverlay(ctx, x, y - 14 - bob, time);
    }
    return;
  }

  if (z.kind === 'brute') {
    // Brutamontes: enorme e largo, cabeça pequena, macacão apertado
    const angle =
      z.facingAngle !== undefined
        ? z.facingAngle
        : Math.abs(z.vx) > 0.1 || Math.abs(z.vy) > 0.1
          ? Math.atan2(z.vy, z.vx)
          : 0;
    const fx = Math.cos(angle);
    const fy = Math.sin(angle);
    const facingAway = fy < -0.2;
    const shamble = Math.sin(z.walkPhase);
    const bob = Math.round(Math.abs(shamble) * 1.5);
    const leftLegY = shamble > 0.3 ? -2 : 0;
    const rightLegY = shamble < -0.3 ? -2 : 0;

    // Grande sombra larga no chão
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 16, y - 3, 32, 9);

    if (z.hitFlash > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 14, y - 32 - bob, 28, 30);
      return;
    }

    // Pernas grossas e botas pesadas
    ctx.fillStyle = '#202b3d';
    ctx.fillRect(x - 10, y - 8 + leftLegY, 7, 6);
    ctx.fillRect(x + 3, y - 8 + rightLegY, 7, 6);
    ctx.fillStyle = '#171a1f';
    ctx.fillRect(x - 11, y - 4 + leftLegY, 8, 4);
    ctx.fillRect(x + 3, y - 4 + rightLegY, 8, 4);

    // Barriga/laterais enormes espremidas pelo macacão apertado
    drawVoxel(ctx, x - 14, y - 20 - bob, 28, 13, 12, '#5a7d4a', '#3b5431', '#739e5f', '#24361d');

    // Macacão jeans apertado cobrindo o tronco largo (com carne esverdeada estourando nas bordas)
    drawVoxel(ctx, x - 12, y - 16 - bob, 24, 10, 11, '#31496b', '#1f3047', '#44638f', '#131d2b');
    // Costuras tensionadas e bolso frontal/traseiro do macacão
    ctx.fillStyle = '#5c7fa8';
    ctx.fillRect(x - 11, y - 16 - bob, 22, 1);
    ctx.fillRect(x - 1, y - 15 - bob, 2, 7);
    if (!facingAway) {
      // Alças apertadas na frente + botões de latão esticados + barriga saliente
      ctx.fillStyle = '#273b57';
      ctx.fillRect(x - 8, y - 22 - bob, 4, 7);
      ctx.fillRect(x + 4, y - 22 - bob, 4, 7);
      ctx.fillStyle = '#e3b549';
      ctx.fillRect(x - 7, y - 17 - bob, 2, 2);
      ctx.fillRect(x + 5, y - 17 - bob, 2, 2);
      // Fresta apertada no peito mostrando pele zumbi
      ctx.fillStyle = '#4c6e3e';
      ctx.fillRect(x - 4, y - 21 - bob, 8, 4);
    } else {
      // Costas largas com alças cruzadas do macacão apertado
      ctx.fillStyle = '#273b57';
      ctx.fillRect(x - 8, y - 22 - bob, 4, 7);
      ctx.fillRect(x + 4, y - 22 - bob, 4, 7);
      ctx.fillRect(x - 5, y - 20 - bob, 10, 4);
    }

    // Ombros largos e massivos
    drawVoxel(ctx, x - 15, y - 24 - bob, 7, 6, 7, '#648a53', '#405c34', '#7ca868');
    drawVoxel(ctx, x + 8, y - 24 - bob, 7, 6, 7, '#648a53', '#405c34', '#7ca868');

    // Braços pesados balançando devagar na direção do avanço
    const armReach = Math.round(fx * 3);
    const armSwing = Math.round(shamble * 2);
    drawVoxel(ctx, x - 16 + armReach, y - 19 - bob + armSwing, 6, 9, 5, '#557846', '#364f2b', '#6d965b');
    drawVoxel(ctx, x + 10 + armReach, y - 19 - bob - armSwing, 6, 9, 5, '#557846', '#364f2b', '#6d965b');
    // Punhos cerrados
    ctx.fillStyle = '#364f2b';
    ctx.fillRect(x - 16 + armReach, y - 11 - bob + armSwing, 6, 3);
    ctx.fillRect(x + 10 + armReach, y - 11 - bob - armSwing, 6, 3);

    // Cabeça DESPROPORCIONALMENTE PEQUENA encaixada baixa entre os ombros
    const headX = x - 4 + Math.round(fx * 2);
    const headY = y - 28 - bob + (facingAway ? 1 : 0);
    drawVoxel(ctx, headX, headY, 8, 6, 6, '#6d965b', '#446337', '#86b572', '#2b4022');
    if (!facingAway) {
      ctx.fillStyle = '#293b21';
      ctx.fillRect(headX + 2, headY - 2, 4, 2);
      ctx.fillStyle = z.repelTimer > 0 ? '#ff6644' : '#ffe066';
      ctx.fillRect(headX + 1, headY - 4, 2, 2);
      ctx.fillRect(headX + 5, headY - 4, 2, 2);
    }

    if (z.burnTimer > 0) {
      drawBurnOverlay(ctx, x, y - 18 - bob, time);
    }
    return;
  }

  if (z.kind === 'tracker') {
    // Rastreador: curvado, farejando, nariz saliente e um único olho amarelo brilhante
    const dir =
      Math.abs(z.vx) > 0.4
        ? Math.sign(z.vx)
        : z.facingAngle !== undefined
          ? Math.sign(Math.cos(z.facingAngle)) || 1
          : 1;
    const stalk = Math.sin(z.walkPhase);
    const bob = Math.round(Math.abs(stalk) * 1.6);
    const sniffBob = Math.round(Math.sin(time * 14 + z.id) * 1.2);
    const leftLegY = stalk > 0.25 ? -2 : 0;
    const rightLegY = stalk < -0.25 ? -2 : 0;

    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.fillRect(x - 10, y - 2, 20, 6);

    if (z.hitFlash > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 8, y - 23 - bob, 17, 21);
      return;
    }

    // Pernas dobradas em postura curvada de caça
    ctx.fillStyle = '#23201b';
    ctx.fillRect(x - 6, y - 6 + leftLegY, 4, 6);
    ctx.fillRect(x + 2, y - 6 + rightLegY, 4, 6);
    ctx.fillStyle = '#383229';
    ctx.fillRect(x - 6, y - 6 + leftLegY, 4, 3);
    ctx.fillRect(x + 2, y - 6 + rightLegY, 4, 3);

    // Dorso curvado para a frente (casaco rasgado de caçador)
    const torsoX = x - 7 - dir * 1;
    drawVoxel(ctx, torsoX, y - 14 - bob, 14, 8, 8, '#4a4335', '#2e2920', '#615847', '#1c1813');
    // Gola/manto esfarrapado nas costas curvadas
    ctx.fillStyle = '#2e3628';
    ctx.fillRect(torsoX + 1, y - 16 - bob, 12, 3);
    ctx.fillStyle = '#3f4a37';
    ctx.fillRect(torsoX + 2, y - 17 - bob, 8, 2);

    // Braços baixos farejando à frente
    const clawReach = dir * 4;
    drawVoxel(ctx, x - 9 + clawReach, y - 12 - bob, 3, 6, 3, '#5c6343', '#393d28', '#757d56');
    drawVoxel(ctx, x + 6 + clawReach, y - 12 - bob, 3, 6, 3, '#5c6343', '#393d28', '#757d56');

    // Cabeça projetada bem à frente e baixa (farejando)
    const headX = x - 4 + dir * 5;
    const headY = y - 16 - bob + sniffBob;
    drawVoxel(ctx, headX, headY, 9, 7, 6, '#6e7351', '#454a32', '#878c64', '#2a2e1d');

    // Nariz saliente longo farejando na direção do movimento
    const noseBaseX = dir > 0 ? headX + 8 : headX - 5;
    drawVoxel(ctx, noseBaseX, headY - 1, 5, 4, 3, '#858a60', '#585e3e', '#9ea373');
    const noseTipX = dir > 0 ? noseBaseX + 4 : noseBaseX - 2;
    ctx.fillStyle = '#9ea373';
    ctx.fillRect(noseTipX, headY - 3, 3, 3);
    ctx.fillStyle = '#242619';
    ctx.fillRect(dir > 0 ? noseTipX + 2 : noseTipX, headY - 2, 1, 2);

    // Faixa escura/cicatriz cobrindo o outro olho + UM ÚNICO OLHO AMARELO BRILHANTE
    ctx.fillStyle = '#242618';
    ctx.fillRect(headX + 1, headY - 5, 7, 2);
    const eyeX = headX + (dir > 0 ? 5 : 1);
    const eyeY = headY - 5;
    ctx.fillStyle = 'rgba(255, 232, 56, 0.42)';
    ctx.fillRect(eyeX - 1, eyeY - 1, 4, 4);
    ctx.fillStyle = z.repelTimer > 0 ? '#ff6644' : '#ffe63b';
    ctx.fillRect(eyeX, eyeY, 2, 2);
    ctx.fillStyle = '#fffce0';
    ctx.fillRect(eyeX + (dir > 0 ? 1 : 0), eyeY, 1, 1);

    if (z.burnTimer > 0) {
      drawBurnOverlay(ctx, x, y - 14 - bob, time);
    }
    return;
  }

  if (z.kind === 'extinguisher') {
    // Apagador: silhueta escura e encharcada, envolta numa manta molhada que deita vapor
    const dir =
      Math.abs(z.vx) > 0.4
        ? Math.sign(z.vx)
        : z.facingAngle !== undefined
          ? Math.sign(Math.cos(z.facingAngle)) || 1
          : 1;
    const rushing = z.specialTimer === 1;
    const shamble = Math.sin(z.walkPhase);
    const bob = Math.round(Math.abs(shamble) * (rushing ? 2.4 : 1.6));
    const lean = rushing ? dir * 2 : 0;
    const leftLegY = shamble > 0.25 ? -2 : 0;
    const rightLegY = shamble < -0.25 ? -2 : 0;

    // Sombra + poça d'água encharcada no chão
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fillRect(x - 11, y - 2, 22, 7);
    ctx.fillStyle = 'rgba(64, 118, 160, 0.36)';
    ctx.fillRect(x - 9, y - 1, 18, 4);
    ctx.fillStyle = 'rgba(130, 185, 224, 0.32)';
    ctx.fillRect(x - 5, y, 7, 2);

    if (z.hitFlash > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 9 + lean, y - 29 - bob, 18, 27);
      return;
    }

    // Pernas escuras molhadas
    ctx.fillStyle = '#0c1218';
    ctx.fillRect(x - 6, y - 6 + leftLegY, 4, 6);
    ctx.fillRect(x + 2, y - 6 + rightLegY, 4, 6);
    ctx.fillStyle = '#182430';
    ctx.fillRect(x - 6, y - 6 + leftLegY, 4, 3);
    ctx.fillRect(x + 2, y - 6 + rightLegY, 4, 3);

    // Manta molhada pesada cobrindo toda a silhueta escura
    drawVoxel(
      ctx,
      x - 9 + lean,
      y - 19 - bob,
      18,
      13,
      10,
      '#1a2530',
      '#0e151d',
      '#283847',
      '#080c12'
    );
    // Dobras úmidas e reflexos encharcados na manta
    ctx.fillStyle = '#101821';
    ctx.fillRect(x - 6 + lean, y - 17 - bob, 2, 10);
    ctx.fillRect(x + 3 + lean, y - 17 - bob, 2, 10);
    ctx.fillStyle = '#38546e';
    ctx.fillRect(x - 8 + lean, y - 21 - bob, 5, 2);
    ctx.fillRect(x + 2 + lean, y - 20 - bob, 6, 2);
    ctx.fillStyle = '#4e7596';
    ctx.fillRect(x - 2 + lean, y - 16 - bob, 3, 5);

    // Gotas de água pingando da barra da manta molhada
    const dripOff = Math.round(((time * 4 + z.id) % 1) * 3);
    ctx.fillStyle = '#5e8eb5';
    ctx.fillRect(x - 7 + lean, y - 6 - bob + dripOff, 2, 2);
    ctx.fillRect(x + 5 + lean, y - 5 - bob + ((dripOff + 1) % 3), 2, 2);

    // Capuz/cabeça sombria envolta na manta molhada
    drawVoxel(
      ctx,
      x - 6 + lean,
      y - 25 - bob,
      12,
      8,
      7,
      '#151e29',
      '#0b1017',
      '#243342',
      '#070a0f'
    );
    // Interior escuro do capuz e brilho frio (ou laranja se repelido pela Brasa)
    ctx.fillStyle = '#070a0f';
    ctx.fillRect(x - 4 + lean + dir, y - 24 - bob, 8, 5);
    ctx.fillStyle = z.repelTimer > 0 ? '#ff6644' : rushing ? '#a8e2ff' : '#5fa3cc';
    ctx.fillRect(x - 3 + lean + dir, y - 22 - bob, 2, 2);
    ctx.fillRect(x + 1 + lean + dir, y - 22 - bob, 2, 2);

    // Vapor subindo continuamente da manta molhada
    for (let i = 0; i < 3; i++) {
      const steamPhase = (time * 1.9 + i * 0.34 + (z.id % 5) * 0.17) % 1;
      const sx = x + Math.round(Math.sin(time * 4 + i * 2.1) * 5) + (i - 1) * 4 + lean;
      const sy = Math.round(y - 28 - bob - steamPhase * 12);
      const alpha = (1 - steamPhase) * 0.55;
      ctx.fillStyle = `rgba(205, 226, 242, ${alpha.toFixed(2)})`;
      ctx.fillRect(sx, sy, steamPhase < 0.5 ? 3 : 2, steamPhase < 0.5 ? 3 : 2);
    }

    if (z.burnTimer > 0) {
      drawBurnOverlay(ctx, x + lean, y - 16 - bob, time);
    }
    return;
  }

  // Standard 32x32 Voxel Zombie
  ctx.fillStyle = 'rgba(0,0,0,0.44)';
  ctx.fillRect(x - 10, y - 2, 20, 7);

  const shamble = Math.sin(z.walkPhase);
  const bob = Math.round(Math.abs(shamble) * 2);
  const leftLegY = shamble > 0.25 ? -2 : 0;
  const rightLegY = shamble < -0.25 ? -2 : 0;

  if (z.hitFlash > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 8, y - 28 - bob, 16, 26);
    return;
  }

  // Boots & shambling trousers
  ctx.fillStyle = '#1b211e';
  ctx.fillRect(x - 6, y - 6 + leftLegY, 4, 6);
  ctx.fillRect(x + 2, y - 6 + rightLegY, 4, 6);
  ctx.fillStyle = '#29332e';
  ctx.fillRect(x - 6, y - 6 + leftLegY, 4, 3);
  ctx.fillRect(x + 2, y - 6 + rightLegY, 4, 3);

  // Tattered voxel coat/torso
  const coatTop = z.variant % 2 === 0 ? '#3a4a42' : '#404536';
  const coatFront = '#222b26';
  drawVoxel(ctx, x - 8, y - 14 - bob, 16, 9, 9, coatTop, coatFront, '#52665c', '#151c18');

  // Torn cloth / rib detail on variant
  ctx.fillStyle = z.variant % 2 === 0 ? '#2b3630' : '#574e3c';
  ctx.fillRect(x - 4, y - 13 - bob, 8, 3);
  if (z.variant >= 2) {
    ctx.fillStyle = '#99947c';
    ctx.fillRect(x - 2, y - 11 - bob, 4, 2);
  }

  // Outstretched zombie arms & clawed hands
  const dirX = Math.abs(z.vx) > 0.1 || Math.abs(z.vy) > 0.1 ? Math.sign(z.vx) : 0;
  drawVoxel(ctx, x - 11 + dirX * 3, y - 18 - bob, 4, 6, 4, '#5e8251', '#3b5732', '#7da66d');
  drawVoxel(ctx, x + 7 + dirX * 3, y - 18 - bob, 4, 6, 4, '#5e8251', '#3b5732', '#7da66d');

  // Zombie Head (12x9x8 voxel)
  drawVoxel(ctx, x - 6, y - 24 - bob, 12, 9, 8, '#6d995c', '#45663a', '#87b874', '#2e4726');
  // Sunken jaw/mouth line
  ctx.fillStyle = '#2b3d24';
  ctx.fillRect(x - 3, y - 19 - bob, 6, 2);

  // Glowing eerie eyes (or fiery orange when repelled by ember)
  ctx.fillStyle = z.repelTimer > 0 ? '#ff6644' : '#d9ff8c';
  ctx.fillRect(x - 4, y - 22 - bob, 2, 2);
  ctx.fillRect(x + 2, y - 22 - bob, 2, 2);

  if (z.burnTimer > 0) {
    drawBurnOverlay(ctx, x, y - 14 - bob, time);
  }
}

function drawBurnOverlay(ctx: CanvasRenderingContext2D, x: number, y: number, time: number) {
  const f = Math.round(Math.sin(time * 24 + x) * 3);
  ctx.fillStyle = '#ff6a1a';
  ctx.fillRect(x - 6, y - 8 + f, 4, 6);
  ctx.fillRect(x + 2, y - 11 - f, 4, 6);
  ctx.fillStyle = '#ffe875';
  ctx.fillRect(x - 2, y - 9, 4, 4);
}

export function drawBullet(ctx: CanvasRenderingContext2D, b: Bullet) {
  const x = Math.round(b.x);
  const y = Math.round(b.y);
  const px = Math.round(b.prevX);
  const py = Math.round(b.prevY);

  if (b.weaponId === 'bow') {
    const angle = Math.atan2(b.vy, b.vx);
    ctx.strokeStyle = 'rgba(225, 240, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(x, y);
    ctx.stroke();
    drawPixelSpriteRotated(ctx, ARROW_PROJECTILE_SPRITE, x, y, angle, false, 1);
    return;
  }

  if (b.weaponId === 'crossbow' || b.isBolt) {
    const angle = Math.atan2(b.vy, b.vx);
    ctx.strokeStyle = 'rgba(125, 235, 168, 0.48)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(x, y);
    ctx.stroke();
    drawPixelSpriteRotated(ctx, BOLT_PROJECTILE_SPRITE, x, y, angle, false, 1);
    return;
  }

  if (b.weaponId === 'slingshot') {
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.58)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(x, y);
    ctx.stroke();

    ctx.fillStyle = '#090b10';
    ctx.fillRect(x - 3, y - 3, 6, 6);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x - 2, y - 2, 4, 4);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x - 2, y - 2, 2, 2);
    return;
  }

  if (b.weaponId === 'nailgun' || b.isNail) {
    const angle = Math.atan2(b.vy, b.vx);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    ctx.strokeStyle = 'rgba(219, 227, 238, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(x, y);
    ctx.stroke();

    const tailX = Math.round(x - cos * 6);
    const tailY = Math.round(y - sin * 6);
    const tipX = Math.round(x + cos * 5);
    const tipY = Math.round(y + sin * 5);
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    ctx.strokeStyle = '#dbe3ee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    ctx.fillStyle = '#ffd15c';
    ctx.fillRect(tailX - 2, tailY - 2, 4, 4);
    return;
  }

  if (b.weaponId === 'flaregun' || b.isFlare) {
    ctx.strokeStyle = 'rgba(255, 118, 48, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(x, y);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 120, 40, 0.42)';
    ctx.fillRect(x - 6, y - 6, 12, 12);
    ctx.fillStyle = '#090b10';
    ctx.fillRect(x - 4, y - 4, 8, 8);
    ctx.fillStyle = '#e04226';
    ctx.fillRect(x - 3, y - 3, 6, 6);
    ctx.fillStyle = '#fff59c';
    ctx.fillRect(x - 1, y - 1, 3, 3);
    return;
  }

  if (b.weaponId === 'shotgun' || b.isPellet) {
    ctx.strokeStyle = 'rgba(255, 152, 48, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(x, y);
    ctx.stroke();

    ctx.fillStyle = '#181a24';
    ctx.fillRect(x - 3, y - 3, 6, 6);
    ctx.fillStyle = '#ff9124';
    ctx.fillRect(x - 2, y - 2, 4, 4);
    ctx.fillStyle = '#fff9c4';
    ctx.fillRect(x - 1, y - 1, 2, 2);
    return;
  }

  ctx.strokeStyle = '#ff9c33';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(x, y);
  ctx.stroke();

  ctx.fillStyle = '#fff9c4';
  ctx.fillRect(x - 2, y - 2, 4, 4);
}

export function drawAcidSpit(ctx: CanvasRenderingContext2D, s: AcidSpit, time: number) {
  const x = Math.round(s.x);
  const y = Math.round(s.y);
  const px = Math.round(s.prevX);
  const py = Math.round(s.prevY);
  const pulse = 0.5 + 0.5 * Math.sin(time * 24 + s.id);

  // Acid trail
  ctx.strokeStyle = s.reflected ? '#ffe066' : '#35a824';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(x, y);
  ctx.stroke();

  // Outer glow
  ctx.fillStyle = s.reflected ? 'rgba(255, 224, 102, 0.4)' : 'rgba(115, 255, 65, 0.35)';
  ctx.fillRect(x - 5, y - 5, 10, 10);

  // Globule core
  ctx.fillStyle = s.reflected ? '#ffbf36' : '#2f9e20';
  ctx.fillRect(x - 4, y - 4, 8, 8);
  ctx.fillStyle = pulse > 0.5 ? '#9eff45' : '#66ff33';
  ctx.fillRect(x - 3, y - 3, 6, 6);
  ctx.fillStyle = '#eeffad';
  ctx.fillRect(x - 1, y - 1, 3, 3);
}

export function drawGroundFireHazard(
  ctx: CanvasRenderingContext2D,
  hazard: GroundFireHazard,
  time: number
) {
  const x = Math.round(hazard.x);
  const y = Math.round(hazard.y);
  const fade = Math.min(1, hazard.life / 1.1);
  const pulse = 0.5 + 0.5 * Math.sin(time * 18 + hazard.id);

  ctx.save();
  ctx.globalAlpha = fade;

  // Burning hazard ground ring & glowing ember pool
  const poolR = Math.round(hazard.radius);
  ctx.fillStyle = 'rgba(255, 72, 24, 0.16)';
  ctx.beginPath();
  ctx.ellipse(x, y, poolR, Math.round(poolR * 0.72), 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(255, 148, 48, ${(0.35 + pulse * 0.25).toFixed(2)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, poolR - 2, Math.round((poolR - 2) * 0.72), 0, 0, Math.PI * 2);
  ctx.stroke();

  // Scattered flickering ground flamelets inside the burn radius
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + hazard.id * 0.7;
    const dist = (i % 2 === 0 ? 0.52 : 0.72) * poolR;
    const fx = Math.round(x + Math.cos(ang) * dist);
    const fy = Math.round(y + Math.sin(ang) * dist * 0.72);
    const fl = Math.round(Math.sin(time * 20 + i * 1.9) * 2);
    ctx.fillStyle = '#e04226';
    ctx.fillRect(fx - 3, fy - 4 - fl, 6, 5 + fl);
    ctx.fillStyle = '#ff9d24';
    ctx.fillRect(fx - 2, fy - 3 - fl, 4, 4);
    ctx.fillStyle = '#fff59c';
    ctx.fillRect(fx - 1, fy - 1 - fl, 2, 2);
  }

  // Fallen flare rocket cylinder in the center
  ctx.fillStyle = '#090b10';
  ctx.fillRect(x - 7, y - 3, 14, 6);
  ctx.fillStyle = '#b82518';
  ctx.fillRect(x - 6, y - 2, 8, 4);
  ctx.fillStyle = '#ff6a33';
  ctx.fillRect(x - 5, y - 2, 6, 2);
  // White-hot burning flare head
  const tipH = pulse > 0.5 ? 6 : 5;
  ctx.fillStyle = '#ff8c1a';
  ctx.fillRect(x + 1, y - tipH, 6, tipH + 2);
  ctx.fillStyle = '#fff7a8';
  ctx.fillRect(x + 2, y - tipH + 1, 4, tipH);

  ctx.restore();
}

export function drawThrownDynamite(ctx: CanvasRenderingContext2D, d: ThrownDynamite, time: number) {
  const x = Math.round(d.x);
  const y = Math.round(d.y);
  const drawY = Math.round(d.y - d.z);
  const fusePct = 1 - Math.max(0, Math.min(1, d.fuseTimer / Math.max(0.1, d.maxFuse)));
  const urgentBlink = d.fuseTimer <= 0.65 && Math.sin(time * 34 + d.id) > 0;

  ctx.save();

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  ctx.fillRect(x - 7, y - 1, 14, 4);

  // Subtle warning ring in final 0.7s before detonation
  if (d.fuseTimer <= 0.7) {
    const ringR = 16 + Math.round(fusePct * 8);
    ctx.strokeStyle = urgentBlink ? 'rgba(255, 84, 46, 0.8)' : 'rgba(255, 168, 56, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, ringR, Math.round(ringR * 0.72), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crisp rotated dynamite bundle sprite
  const sprite = WEAPON_ICON_SPRITES.dynamite;
  const paletteOverride = urgentBlink
    ? { ...sprite.palette, r: '#ff7043', d: '#b82518', h: '#ffd1a1' }
    : undefined;
  drawPixelSpriteRotated(ctx, sprite, x, drawY, d.rot, false, 1, paletteOverride);

  // Sizzling spark at fuse tip
  const tipDist = 11;
  const tipX = Math.round(x + Math.cos(d.rot - 0.35) * tipDist);
  const tipY = Math.round(drawY + Math.sin(d.rot - 0.35) * tipDist);
  const flash = Math.sin(time * 38 + d.id) > 0;
  ctx.fillStyle = flash ? '#fff59c' : '#ff9d24';
  ctx.fillRect(tipX - 2, tipY - 2, 4, 4);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(tipX - 1, tipY - 1, 2, 2);

  ctx.restore();
}

export function drawParticle(ctx: CanvasRenderingContext2D, p: Particle) {
  const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
  ctx.globalAlpha = alpha;
  ctx.fillStyle = p.color;
  ctx.fillRect(Math.round(p.x), Math.round(p.y - p.z), p.size, p.size);
  ctx.globalAlpha = 1;
}

export function drawBoneDebris(ctx: CanvasRenderingContext2D, b: BoneDebris) {
  const alpha = b.life < 1.2 ? Math.max(0, b.life / 1.2) : 1;
  const rx = Math.round(b.x);
  const ry = Math.round(b.y - b.z);

  ctx.save();
  ctx.globalAlpha = alpha;

  // Ground shadow under flying/sliding bone
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  const shadowW = b.kind === 'thorax' ? 12 : b.kind === 'skull' ? 10 : b.kind === 'splinter' ? 4 : 9;
  ctx.fillRect(Math.round(b.x - shadowW / 2), Math.round(b.y - 1), shadowW, 3);

  ctx.translate(rx, ry);
  ctx.rotate(b.rot);

  if (b.kind === 'skull') {
    // Ivory cranium + jaw + eye sockets
    ctx.fillStyle = '#1b1817';
    ctx.fillRect(-5, -5, 10, 9);
    ctx.fillStyle = '#f2ead7';
    ctx.fillRect(-4, -4, 8, 6);
    ctx.fillStyle = '#d1c5ad';
    ctx.fillRect(-3, 2, 6, 2);
    // Eye sockets & nasal cavity
    ctx.fillStyle = '#1b1817';
    ctx.fillRect(-3, -2, 2, 2);
    ctx.fillRect(1, -2, 2, 2);
    ctx.fillRect(-1, 0, 2, 1);
    // Teeth notches
    ctx.fillStyle = '#9e917b';
    ctx.fillRect(-2, 2, 1, 2);
    ctx.fillRect(1, 2, 1, 2);
  } else if (b.kind === 'thorax') {
    // Ribcage + spine column
    ctx.fillStyle = '#201c1a';
    ctx.fillRect(-6, -5, 12, 10);
    // Ribs (3 pairs)
    ctx.fillStyle = '#ece3cf';
    ctx.fillRect(-5, -4, 10, 2);
    ctx.fillRect(-5, -1, 10, 2);
    ctx.fillRect(-4, 2, 8, 2);
    // Dark gaps between ribs
    ctx.fillStyle = '#3b2422';
    ctx.fillRect(-4, -2, 3, 1);
    ctx.fillRect(1, -2, 3, 1);
    ctx.fillRect(-4, 1, 3, 1);
    ctx.fillRect(1, 1, 3, 1);
    // Central spine / sternum
    ctx.fillStyle = '#d4c8af';
    ctx.fillRect(-1, -4, 2, 8);
  } else if (b.kind === 'leg') {
    // Thick femur/leg bone with double joint knobs
    ctx.fillStyle = '#1f1b19';
    ctx.fillRect(-6, -2, 12, 5);
    ctx.fillStyle = '#efe6d2';
    ctx.fillRect(-5, -1, 10, 3);
    ctx.fillStyle = '#cbbda3';
    ctx.fillRect(-4, 1, 8, 1);
    // Joint condyles
    ctx.fillStyle = '#f7f0df';
    ctx.fillRect(-6, -2, 2, 4);
    ctx.fillRect(4, -2, 2, 4);
  } else if (b.kind === 'arm') {
    // Slender arm bone with joint knobs
    ctx.fillStyle = '#1f1b19';
    ctx.fillRect(-5, -2, 10, 4);
    ctx.fillStyle = '#efe6d2';
    ctx.fillRect(-4, -1, 8, 2);
    ctx.fillStyle = '#f7f0df';
    ctx.fillRect(-5, -2, 2, 3);
    ctx.fillRect(3, -2, 2, 3);
  } else {
    // Shattered bone splinter
    ctx.fillStyle = '#e8dec9';
    ctx.fillRect(-2, -1, 4, 2);
  }

  ctx.restore();
}

export function drawLightPulses(ctx: CanvasRenderingContext2D, pulses: LightPulse[]) {
  if (pulses.length === 0) return;
  ctx.save();
  for (const p of pulses) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.strokeStyle = p.blue
      ? `rgba(110, 220, 255, ${alpha * 0.9})`
      : `rgba(255, 224, 128, ${alpha * 0.85})`;
    ctx.lineWidth = p.blue ? 5 : 3;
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
    const flicker = isOut ? 0 : Math.sin(time * 9.5) * 4.0 + Math.cos(time * 15.2) * 2.4;
    const fireRadius = Math.max(16, fireRadiusPx + flicker) * 0.5; // half-res units

    const fireR2 = fireRadius * fireRadius;
    const invFireR2 = 1 / Math.max(1, fireR2);

    const hcx = cx * 0.5;
    const hcy = cy * 0.5;
    const halfPlayers = playerLights.map((p) => ({
      x: p.x * 0.5,
      y: (p.y - 10) * 0.5,
      r2: (p.radius * 0.5) * (p.radius * 0.5),
      invR2: 1 / Math.max(1, (p.radius * 0.5) * (p.radius * 0.5)),
    }));

    const halfPulses = pulses.map((pu) => {
      const hr = Math.max(8, pu.radius * 0.5);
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
      const r = 28 + intensity * 12;
      mainCtx.beginPath();
      mainCtx.arc(Math.round(cx), Math.round(cy), r, 0, Math.PI * 2);
      mainCtx.fill();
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

  ctx.fillRect(x - 8, y - 1, 4, 2);
  ctx.fillRect(x + 5, y - 1, 4, 2);
  ctx.fillRect(x - 1, y - 8, 2, 4);
  ctx.fillRect(x - 1, y + 5, 2, 4);

  if (!isReloading) {
    ctx.fillStyle = '#ff5733';
    ctx.fillRect(x - 1, y - 1, 2, 2);
  } else {
    const pct = 1 - Math.min(1, reloadTimer / reloadDuration);
    ctx.fillStyle = '#14171f';
    ctx.fillRect(x - 9, y + 11, 18, 4);
    ctx.fillStyle = '#ffaa44';
    ctx.fillRect(x - 9, y + 11, Math.round(18 * pct), 4);
  }
}

/**
 * Renders a crisp pixel-art character portrait for the 4 vertical character bars.
 */
export function drawCharacterPreview(
  ctx: CanvasRenderingContext2D,
  colorId: PlayerColorId,
  width: number,
  height: number
) {
  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = false;
  const mockPlayer: Player = {
    id: 1,
    colorId,
    x: width / 2,
    y: height - 8,
    vx: 0,
    vy: 0,
    knockVx: 0,
    knockVy: 0,
    stunTimer: 0,
    hp: 5,
    maxHp: 5,
    alive: true,
    downed: false,
    eliminated: false,
    reviveProgress: 0,
    sacrificeProgress: 0,
    carryingPlayerId: null,
    carriedByPlayerId: null,
    aimAngle: 0.2,
    lastMoveAngle: 0,
    reloadTimer: 0,
    reloadDuration: 1,
    invulnTimer: 0,
    walkPhase: 0,
    recoilOffset: 0,
    carriedBranches: 0,
    carriedTrunks: 0,
    pocketEmbers: 0,
    pocketTorches: 0,
    torchActive: false,
    torchTimer: 0,
    torchAttackCooldown: 0,
    torchSwingTimer: 0,
    rekindleProgress: 0,
    axeSwingTimer: 0,
    meleeHitCooldown: 0,
    chopTickTimer: 0,
    feedFrames: 0,
    woodpileCooldown: 0,
    lastFriendlyHitByPlayerId: null,
    score: 0,
    kills: 0,
    fuelDelivered: 0,
    treesChopped: 0,
    revives: 0,
    rekindles: 0,
    downedCount: 0,
    friendlyFireKills: 0,
    friendlyFireDamage: 0,
    sacrificedTeammates: 0,
    idleNearFireSeconds: 0,
    primaryWeapon: 'axe',
    secondaryWeapon: 'starter',
    weaponChargeTimer: 0,
    spearThrustTimer: 0,
    panSwingTimer: 0,
    chainsawHeatTimer: 0,
    chainsawOverheatTimer: 0,
    chainsawActive: false,
    nailgunBurstRemaining: 0,
    nailgunBurstTick: 0,
  };
  drawPlayer(ctx, mockPlayer, 0, false);
}

/**
 * Draws the real pixel/voxel sprite inside a 40x40 editor palette square.
 */
export function drawEditorToolIcon(
  ctx: CanvasRenderingContext2D,
  tool: EditorTool,
  size: number,
  zombieKind: EnemyKind = 'normal',
  weaponId: WeaponId = 'starter'
) {
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = false;
  const cx = Math.round(size / 2);
  const cy = Math.round(size / 2);

  if (tool === 'select') {
    // Crisp pixel cursor arrow
    ctx.fillStyle = '#090b10';
    ctx.fillRect(cx - 8, cy - 10, 4, 18);
    ctx.fillRect(cx - 4, cy - 8, 4, 14);
    ctx.fillRect(cx, cy - 4, 4, 10);
    ctx.fillRect(cx + 4, cy, 4, 5);
    ctx.fillStyle = '#ffcf70';
    ctx.fillRect(cx - 6, cy - 8, 2, 14);
    ctx.fillRect(cx - 4, cy - 6, 2, 10);
    ctx.fillRect(cx - 2, cy - 4, 2, 8);
    ctx.fillRect(cx, cy - 2, 3, 5);
    ctx.fillRect(cx + 3, cy, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 6, cy - 8, 2, 2);
    return;
  }

  if (tool === 'campfire') {
    drawCampfire(ctx, cx, cy + 5, 100, 0.3, false);
    return;
  }
  if (tool === 'woodpile') {
    drawWoodpile(ctx, cx, cy + 8, 60);
    return;
  }
  if (tool === 'player') {
    drawCharacterPreview(ctx, 'red', size, size + 2);
    return;
  }
  if (tool === 'zombie_spawn') {
    ctx.strokeStyle = '#e05248';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - 11, cy - 11, 22, 22);
    ctx.fillStyle = '#5c181d';
    ctx.fillRect(cx - 9, cy - 9, 18, 18);
    ctx.font = 'bold 11px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd4d4';
    ctx.fillText('Z', cx, cy + 5);
    return;
  }
  if (tool === 'zombie_unit' || tool === 'gnawer') {
    const previewKind: EnemyKind = tool === 'gnawer' ? 'gnawer' : zombieKind;
    drawZombie(
      ctx,
      {
        id: 0,
        kind: previewKind,
        x: cx,
        y: previewKind === 'brute' ? cy + 15 : previewKind === 'gnawer' ? cy + 8 : cy + 12,
        vx: 1,
        vy: 0,
        hp: previewKind === 'brute' ? 6 : previewKind === 'gnawer' ? 1 : 3,
        maxHp: previewKind === 'brute' ? 6 : previewKind === 'gnawer' ? 1 : 3,
        speed: 44,
        facingAngle: previewKind === 'brute' ? 0.4 : 0,
        walkPhase: 0.4,
        hitFlash: 0,
        knockX: 0,
        knockY: 0,
        variant: 0,
        burnTimer: 0,
        burnTickTimer: 0,
        burnDamage: 1,
        repelTimer: 0,
        repelOriginX: 0,
        repelOriginY: 0,
        stolenFuel: previewKind === 'gnawer' ? 24 : 0,
        emergeTimer: 0,
        lastHitByPlayerId: null,
        specialTimer: previewKind === 'spitter' ? 0.35 : 0,
      },
      0
    );
    return;
  }
  if (tool === 'pine') {
    ctx.save();
    ctx.translate(cx, cy + 16);
    ctx.scale(0.76, 0.76);
    drawObstacle(ctx, { x: 0, y: 0, radius: 18, kind: 'pine', variant: 0 });
    ctx.restore();
    return;
  }
  if (tool === 'rock') {
    drawObstacle(ctx, { x: cx, y: cy + 6, radius: 14, kind: 'rock', variant: 0 });
    return;
  }
  if (tool === 'stump') {
    drawObstacle(ctx, { x: cx, y: cy + 6, radius: 10, kind: 'stump', variant: 0 });
    return;
  }
  if (tool === 'bush') {
    drawObstacle(ctx, { x: cx, y: cy + 7, radius: 12, kind: 'bush', variant: 0 });
    return;
  }
  if (tool === 'branch' || tool === 'trunk' || tool === 'ember' || tool === 'torch') {
    drawDropItem(
      ctx,
      { id: 0, x: cx, y: cy + 6, kind: tool, bobPhase: 0, life: 99 },
      0
    );
    return;
  }
  if (tool === 'weapon_drop') {
    drawWeaponIcon(ctx, weaponId, size, size);
  }
}

/**
 * Generates a miniature screenshot Data URL for a saved ArenaPresetLayout.
 */
export function renderArenaThumbnail(
  layout: ArenaPresetLayout,
  arenaWidth = 960,
  arenaHeight = 540
): string {
  if (typeof document === 'undefined') return '';
  const scale = layout.arenaWidth ? arenaWidth / layout.arenaWidth : 2;
  const cx = layout.campfire.x * scale;
  const cy = layout.campfire.y * scale;
  const obstacles: Obstacle[] = (layout.obstacles || []).map((o) => ({
    ...o,
    x: o.x * scale,
    y: o.y * scale,
    radius: o.radius * scale,
  }));

  const fullCanvas = document.createElement('canvas');
  fullCanvas.width = arenaWidth;
  fullCanvas.height = arenaHeight;
  const fctx = fullCanvas.getContext('2d')!;
  fctx.imageSmoothingEnabled = false;

  const ground = buildGroundCanvas(arenaWidth, arenaHeight, obstacles, layout.mapSeed || 1, cx, cy);
  fctx.drawImage(ground, 0, 0);

  for (const it of layout.items || []) {
    drawDropItem(
      fctx,
      { id: 1, x: it.x * scale, y: it.y * scale, kind: it.kind, bobPhase: 0, life: 99 },
      0
    );
  }

  for (const wd of layout.weaponDrops || []) {
    drawGroundWeapon(fctx, wd.weaponId, wd.x * scale, wd.y * scale, 0, 0);
  }

  type Entry = { y: number; draw: () => void };
  const list: Entry[] = [
    { y: cy, draw: () => drawCampfire(fctx, cx, cy, 100, 0.2, false) },
    ...obstacles.map((obs) => ({ y: obs.y, draw: () => drawObstacle(fctx, obs) })),
  ];
  const thumbWoodpiles =
    Array.isArray(layout.woodpiles) && layout.woodpiles.length > 0
      ? layout.woodpiles
      : layout.woodpile
        ? [layout.woodpile]
        : [];
  for (const wp of thumbWoodpiles) {
    const wx = wp.x * scale;
    const wy = wp.y * scale;
    list.push({ y: wy, draw: () => drawWoodpile(fctx, wx, wy, 40) });
  }
  for (const ps of layout.playerSpawns || []) {
    list.push({
      y: ps.y * scale,
      draw: () => {
        fctx.fillStyle = '#ffaa33';
        fctx.fillRect(Math.round(ps.x * scale) - 9, Math.round(ps.y * scale) - 9, 18, 18);
      },
    });
  }
  for (const zs of layout.zombieSpawns || []) {
    list.push({
      y: zs.y * scale,
      draw: () => {
        fctx.fillStyle = '#e05248';
        fctx.fillRect(Math.round(zs.x * scale) - 10, Math.round(zs.y * scale) - 10, 20, 20);
      },
    });
  }

  list.sort((a, b) => a.y - b.y);
  for (const e of list) e.draw();

  // Subtle dark night vignette around edges
  const grad = fctx.createRadialGradient(cx, cy, 90, cx, cy, arenaWidth * 0.65);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(4,6,10,0.68)');
  fctx.fillStyle = grad;
  fctx.fillRect(0, 0, arenaWidth, arenaHeight);

  const thumb = document.createElement('canvas');
  thumb.width = 240;
  thumb.height = 135;
  const tctx = thumb.getContext('2d')!;
  tctx.imageSmoothingEnabled = false;
  tctx.drawImage(fullCanvas, 0, 0, thumb.width, thumb.height);
  return thumb.toDataURL('image/jpeg', 0.82);
}

/**
 * Draws a crisp 12x12 pixel-art icon for floating collection/campfire feedback.
 */
export function drawFloatingIcon(
  ctx: CanvasRenderingContext2D,
  kind: FloatingIconKind,
  cx: number,
  cy: number
) {
  const x = Math.round(cx);
  const y = Math.round(cy);

  // Dark outline plate for crisp legibility over dark forest or bright flame
  ctx.fillStyle = 'rgba(9, 11, 16, 0.85)';
  ctx.fillRect(x - 7, y - 7, 14, 14);

  if (kind === 'branch') {
    ctx.fillStyle = '#522f17';
    ctx.fillRect(x - 5, y, 10, 3);
    ctx.fillStyle = '#a8693b';
    ctx.fillRect(x - 5, y - 1, 10, 2);
    ctx.fillRect(x - 1, y - 4, 3, 4);
    ctx.fillStyle = '#478c3e';
    ctx.fillRect(x - 2, y - 6, 4, 3);
    ctx.fillRect(x + 2, y - 3, 3, 2);
  } else if (kind === 'trunk') {
    ctx.fillStyle = '#472510';
    ctx.fillRect(x - 6, y - 2, 12, 6);
    ctx.fillStyle = '#874c26';
    ctx.fillRect(x - 6, y - 4, 12, 4);
    ctx.fillStyle = '#e6ba7e';
    ctx.fillRect(x + 3, y - 4, 3, 5);
    ctx.fillStyle = '#b57e4a';
    ctx.fillRect(x + 4, y - 2, 1, 2);
  } else if (kind === 'ember') {
    ctx.fillStyle = '#8f260b';
    ctx.fillRect(x - 4, y - 3, 8, 7);
    ctx.fillStyle = '#ff8c24';
    ctx.fillRect(x - 3, y - 4, 6, 5);
    ctx.fillStyle = '#fff5b0';
    ctx.fillRect(x - 1, y - 3, 3, 3);
  } else if (kind === 'torch') {
    ctx.fillStyle = '#703d1d';
    ctx.fillRect(x - 1, y - 1, 3, 6);
    ctx.fillStyle = '#c7a472';
    ctx.fillRect(x - 2, y - 2, 5, 2);
    ctx.fillStyle = '#ff771c';
    ctx.fillRect(x - 3, y - 6, 6, 4);
    ctx.fillStyle = '#fff18c';
    ctx.fillRect(x - 1, y - 5, 3, 3);
  } else if (kind === 'fire') {
    ctx.fillStyle = '#d93d14';
    ctx.fillRect(x - 5, y - 3, 10, 8);
    ctx.fillRect(x - 3, y - 6, 6, 4);
    ctx.fillStyle = '#ff9119';
    ctx.fillRect(x - 3, y - 2, 6, 6);
    ctx.fillRect(x - 2, y - 5, 4, 3);
    ctx.fillStyle = '#fff099';
    ctx.fillRect(x - 1, y, 2, 4);
  } else {
    // 'drop' (remains)
    ctx.fillStyle = '#324a2b';
    ctx.fillRect(x - 5, y - 1, 10, 5);
    ctx.fillStyle = '#cfc8b0';
    ctx.fillRect(x - 3, y - 5, 6, 5);
    ctx.fillStyle = '#1c1a17';
    ctx.fillRect(x - 2, y - 4, 1, 2);
    ctx.fillRect(x + 1, y - 4, 1, 2);
  }
}
