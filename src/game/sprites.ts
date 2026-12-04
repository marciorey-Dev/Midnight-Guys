import { PLAYER_COLORS } from './settings';
import { ArenaPresetLayout, BoneDebris, Bullet, DropItem, EditorTool, FloatingIconKind, LightPulse, Obstacle, Particle, Player, PlayerColorId, Zombie } from './types';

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
  blueFlame = false
) {
  const x = Math.round(cx);
  const y = Math.round(cy);

  const isOut = fireFuel <= 0;
  const intensity = isOut ? 0 : Math.max(1, Math.min(6, Math.ceil((fireFuel / 100) * 6)));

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
  const flameH = 5 + intensity * 2.8 + flicker * (0.9 + intensity * 0.25) + (blueFlame ? 4 : 0);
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
  active: boolean
) {
  if (!active || progress <= 0) return;
  const x = Math.round(cx);
  const y = Math.round(cy - 38);
  const barW = 38;
  const bx = x - Math.floor(barW / 2);

  ctx.fillStyle = '#090b10';
  ctx.fillRect(bx - 2, y - 2, barW + 4, 8);
  ctx.fillStyle = '#252a38';
  ctx.fillRect(bx, y, barW, 4);

  const fillW = Math.max(2, Math.min(barW, Math.round(barW * progress)));
  ctx.fillStyle = '#ffaa33';
  ctx.fillRect(bx, y, fillW, 4);
  ctx.fillStyle = '#fff099';
  ctx.fillRect(bx, y, fillW, 2);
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
  } else {
    drawWeapon(ctx, x, y - 14 - bodyBob, player.aimAngle, player.recoilOffset, player.reloadTimer > 0);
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

  // Reload bar
  if (player.carriedTrunks === 0 && !carriedPlayerColorId && player.reloadTimer > 0) {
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
  ctx.fillRect(4, -2, 15, 4);
  ctx.fillStyle = '#c7a472';
  ctx.fillRect(16, -3, 4, 6);
  const fl = Math.sin(time * 24) > 0 ? 2 : 0;
  ctx.fillStyle = '#ff771c';
  ctx.fillRect(19, -5 - fl, 8, 10);
  ctx.fillStyle = '#fff59c';
  ctx.fillRect(21, -3, 4, 6);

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
  const flip = Math.cos(angle) < 0 ? -1 : 1;
  ctx.rotate(angle);
  ctx.scale(1, flip);

  // Progress 0 (cocked back at -Y) -> 1 (swung down into impact at +Y)
  const progress = 1 - Math.min(1, swingTimer / 0.22);
  const swingOffset = -0.95 + Math.sin(Math.min(1, progress * 1.15) * (Math.PI * 0.65)) * 1.85;
  ctx.rotate(swingOffset);

  // Wooden axe handle
  ctx.fillStyle = '#8a5129';
  ctx.fillRect(4, -2, 17, 4);
  ctx.fillStyle = '#5c3317';
  ctx.fillRect(4, 1, 17, 1);

  // Steel axe head: flat poll on -Y, curved sharp cutting edge facing +Y (impact direction)
  ctx.fillStyle = '#6f7c91';
  ctx.fillRect(15, -3, 5, 4);
  ctx.fillStyle = '#9aa8bd';
  ctx.fillRect(15, 1, 6, 5);
  ctx.fillStyle = '#d4dfed';
  ctx.fillRect(16, 3, 6, 4);
  // Razor edge highlight facing the swing/impact (+Y)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(17, 7, 5, 2);
  ctx.fillRect(21, 3, 2, 5);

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
  // Wooden stock & grip
  ctx.fillStyle = '#7a4522';
  ctx.fillRect(rx + 4, -2, 9, 4);
  ctx.fillStyle = '#522c14';
  ctx.fillRect(rx + 4, 1, 7, 2);
  // Receiver & barrel
  ctx.fillStyle = isReloading ? '#586070' : '#8b95a6';
  ctx.fillRect(rx + 10, -2, 14, 4);
  ctx.fillStyle = isReloading ? '#737c8f' : '#cfd7e6';
  ctx.fillRect(rx + 10, -2, 13, 2);
  // Front sight
  ctx.fillStyle = isReloading ? '#737c8f' : '#f0f4fa';
  ctx.fillRect(rx + 22, -4, 2, 2);

  ctx.restore();
}

/**
 * 32x32 Pixel + Voxel Zombies & Gnawers
 */
export function drawZombie(ctx: CanvasRenderingContext2D, z: Zombie, time: number) {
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
    ctx.fillStyle = '#6d995c';
    ctx.fillRect(x - 6, y - emergeH, 12, Math.min(8, emergeH));
    if (emergeH > 8) {
      ctx.fillStyle = '#3a4a42';
      ctx.fillRect(x - 8, y - emergeH + 8, 16, emergeH - 8);
    }
    return;
  }

  if (z.kind === 'gnawer') {
    // 32x32 Roedor de Lenha (hunched woodland wood-thief)
    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.fillRect(x - 11, y - 2, 22, 6);

    if (z.hitFlash > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 9, y - 18, 18, 16);
      return;
    }

    const scurry = Math.round(Math.abs(Math.sin(z.walkPhase * 1.4)) * 2);
    const dir = Math.sign(z.vx) || 1;
    // Segmented tail
    ctx.fillStyle = '#8c6958';
    ctx.fillRect(x - dir * 11, y - 6 - scurry, 6, 3);
    ctx.fillRect(x - dir * 14, y - 8 - scurry, 4, 2);
    // Furred body voxel
    drawVoxel(ctx, x - 8, y - 10 - scurry, 16, 10, 8, '#6e4e37', '#422c1d', '#8c6649', '#2b1b11');
    // Bristle stripe
    ctx.fillStyle = '#523826';
    ctx.fillRect(x - 5, y - 17 - scurry, 10, 3);
    // Snout & head
    drawVoxel(ctx, x + dir * 4 - 4, y - 12 - scurry, 9, 7, 6, '#825d42', '#523826', '#9e7354');
    // Prominent buck teeth & glowing amber eyes
    ctx.fillStyle = '#fff5d6';
    ctx.fillRect(x + dir * 7, y - 9 - scurry, 2, 4);
    ctx.fillStyle = '#ffaa22';
    ctx.fillRect(x + dir * 4, y - 14 - scurry, 2, 2);

    if (z.stolenFuel > 0) {
      drawVoxel(ctx, x - 6, y - 20 - scurry, 12, 6, 5, '#9c5d32', '#542f16', '#e0b379');
    }

    if (z.burnTimer > 0) {
      drawBurnOverlay(ctx, x, y - 10, time);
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

  ctx.strokeStyle = '#ff9c33';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(x, y);
  ctx.stroke();

  ctx.fillStyle = '#fff9c4';
  ctx.fillRect(x - 2, y - 2, 4, 4);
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
  };
  drawPlayer(ctx, mockPlayer, 0, false);
}

/**
 * Draws the real pixel/voxel sprite inside a 40x40 editor palette square.
 */
export function drawEditorToolIcon(
  ctx: CanvasRenderingContext2D,
  tool: EditorTool,
  size: number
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
  if (tool === 'gnawer') {
    drawZombie(
      ctx,
      {
        id: 0,
        kind: 'gnawer',
        x: cx,
        y: cy + 8,
        vx: 1,
        vy: 0,
        hp: 2,
        speed: 76,
        walkPhase: 0,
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
        stolenFuel: 0,
        emergeTimer: 0,
        lastHitByPlayerId: null,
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
