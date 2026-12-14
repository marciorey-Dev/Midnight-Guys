import { tx } from './i18n';
import { PLAYER_COLORS } from './settings';
import { AcidSpit, ArenaPresetLayout, BoneDebris, Bullet, CityBoneDecal, CitySnowPatch, CityStatueState, Dlc1Ato23ScaffoldState, Dlc1CabinExteriorState, Dlc1StatueState, Dlc2ChristmasHouse, Dlc2GasPumpProp, Dlc2LegId, Dlc2RoadsideStatue, Dlc3StreetLamp, Dlc3TrafficCar, DlcCabinBarrierNode, DlcCabinLightNode, DlcChannelActionState, DropItem, EditorTool, EnemyKind, FloatingIconKind, GroundFireHazard, LightPulse, Obstacle, Particle, Player, PlayerColorId, RedImpala, ThrownDynamite, WeaponId, Zombie } from './types';

// Ordered 4x4 Bayer dithering matrix normalized 0..15
const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const REMASTER_CHAR_KEYS: Array<Player['colorId']> = [
  'red',
  'blue',
  'green',
  'gold',
  'jessica',
  'asriel',
  'couda',
  'mike',
  'jade',
  'rin',
];
const REMASTER_WALK_CHAR_KEYS: ReadonlySet<Player['colorId']> = new Set([
  'asriel',
  'couda',
  'mike',
  'jade',
  'rin',
]);
const REMASTER_WEAPON_KEYS = [
  'starter',
  'starter_reload',
  'axe',
  'bow',
  'bow_drawn',
  'bow_unloaded',
  'crossbow',
  'crossbow_reload',
  'shotgun',
  'spear',
  'pan',
  'slingshot',
  'slingshot_reload',
  'scythe',
  'nailgun',
  'flaregun',
  'dynamite',
  'chainsaw',
  'torch',
  'arrow',
  'bolt',
] as const;

const remasterCharImages = new Map<string, HTMLImageElement>();
const remasterWeaponImages = new Map<string, HTMLImageElement>();
const remasterPortraitImages = new Map<string, HTMLImageElement>();
const remasterListeners = new Set<() => void>();
let remasterPreloadStarted = false;

function notifyRemasterReady() {
  for (const cb of remasterListeners) {
    cb();
  }
}

export function subscribeRemasterAssetsReady(cb: () => void): () => void {
  remasterListeners.add(cb);
  ensureRemasterAssetsLoaded();
  return () => {
    remasterListeners.delete(cb);
  };
}

function preloadAndDecode(src: string, onReady?: () => void): HTMLImageElement {
  const img = new Image();
  img.decoding = 'sync';
  img.onload = () => {
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {}).finally(() => onReady?.());
    } else {
      onReady?.();
    }
  };
  img.src = src;
  return img;
}

export function preloadAllRemasterAssets() {
  ensureRemasterAssetsLoaded();
}

function ensureRemasterAssetsLoaded() {
  if (remasterPreloadStarted || typeof Image === 'undefined') return;
  remasterPreloadStarted = true;
  for (const id of REMASTER_CHAR_KEYS) {
    remasterPortraitImages.set(
      id,
      preloadAndDecode(`./assets/remaster/portraits/${id}.png`, notifyRemasterReady)
    );
    for (const view of ['front', 'back'] as const) {
      const key = `${id}_${view}`;
      remasterCharImages.set(
        key,
        preloadAndDecode(`./assets/remaster/characters/${key}.png`, notifyRemasterReady)
      );
      if (REMASTER_WALK_CHAR_KEYS.has(id)) {
        for (const walkIdx of [1, 2] as const) {
          const walkKey = `${key}_walk${walkIdx}`;
          remasterCharImages.set(
            walkKey,
            preloadAndDecode(`./assets/remaster/characters/${walkKey}.png`, notifyRemasterReady)
          );
        }
      }
    }
  }
  for (const wk of REMASTER_WEAPON_KEYS) {
    remasterWeaponImages.set(
      wk,
      preloadAndDecode(`./assets/remaster/weapons/${wk}.png`, notifyRemasterReady)
    );
  }
}

if (typeof Image !== 'undefined') {
  ensureRemasterAssetsLoaded();
}

export function getRemasterWeaponImagePath(weaponId: WeaponId): string {
  return `./assets/remaster/weapons/${weaponId}.png`;
}

export function getCharacterCardPortraitPath(colorId: PlayerColorId): string {
  switch (colorId) {
    case 'blue':
    case 'green':
    case 'gold':
    case 'jessica':
    case 'asriel':
    case 'couda':
    case 'mike':
    case 'jade':
    case 'rin':
    case 'red':
      return `./assets/remaster/portraits/${colorId}.png`;
    default:
      return './assets/remaster/portraits/red.png';
  }
}

const SPRITE_MATRIX_REMASTER_KEY = new WeakMap<PixelSpriteMatrix, string>();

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
  campfireY = Math.floor(height / 2),
  extraCampfires?: Array<{ x: number; y: number }>
): HTMLCanvasElement {
  const base = buildBaseTerrainCanvas(width, height, seed, campfireX, campfireY);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(base, 0, 0);

  if (extraCampfires && extraCampfires.length > 0) {
    for (const cf of extraCampfires) {
      const fcx = Math.round(cf.x);
      const fcy = Math.round(cf.y);
      ctx.fillStyle = '#202e1d';
      ctx.fillRect(fcx - 78, fcy - 68, 156, 136);
      ctx.fillStyle = '#2b1e17';
      ctx.fillRect(fcx - 52, fcy - 44, 104, 88);
      ctx.fillStyle = '#36261c';
      ctx.fillRect(fcx - 40, fcy - 32, 80, 64);
      ctx.fillStyle = '#221916';
      ctx.fillRect(fcx - 24, fcy - 20, 48, 40);
    }
  }

  // Baked AO shadows under obstacles
  for (const obs of obstacles) {
    if (
      obs.kind === 'barrel' ||
      obs.kind === 'chest' ||
      obs.kind === 'snowman' ||
      obs.kind === 'dlc3_car' ||
      obs.kind === 'dlc3_lamp' ||
      obs.kind === 'dlc3_border_sign' ||
      obs.kind === 'dlc3_statue'
    ) continue;
    const ox = Math.round(obs.x);
    const oy = Math.round(obs.y);
    if (obs.kind === 'fallen_trunk' || obs.kind === 'camp_van' || obs.kind === 'camp_table' || obs.kind === 'dlc_cabin_wall') {
      const hw = Math.round((obs.halfW ?? obs.radius) + 5);
      const hh = Math.round((obs.halfH ?? 12) + 4);
      ctx.fillStyle = 'rgba(4, 7, 6, 0.36)';
      ctx.fillRect(ox - hw, oy - hh + 2, hw * 2, hh * 2 + 2);
      ctx.fillStyle = 'rgba(4, 7, 6, 0.25)';
      ctx.fillRect(ox - hw + 4, oy - hh + 4, Math.max(4, hw * 2 - 8), Math.max(4, hh * 2 - 2));
      continue;
    }
    const r = Math.round(obs.radius + 6);
    ctx.fillStyle = 'rgba(4, 7, 6, 0.36)';
    ctx.fillRect(ox - r, oy - Math.floor(r * 0.42), r * 2, Math.floor(r * 0.92));
    ctx.fillStyle = 'rgba(4, 7, 6, 0.25)';
    ctx.fillRect(ox - r + 3, oy - Math.floor(r * 0.3), (r - 3) * 2, Math.floor(r * 0.65));
  }

  return canvas;
}

/**
 * Miniature-style ground canvas for Level Selection screen with larger pixels and dense vegetation.
 */
export function buildLevelSelectGroundCanvas(
  width: number,
  height: number,
  obstacles: Obstacle[],
  seed = 999,
  campfireX = Math.floor(width / 2),
  campfireY = Math.floor(height / 2)
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const blockSize = 6; // Larger pixels for "mini" retro diorama style
  const rcx = Math.round(campfireX);
  const rcy = Math.round(campfireY);

  const colors = [
    '#132215', // Deep forest moss 1
    '#19301c', // Deep forest moss 2
    '#223d24', // Foliage green
    '#2c4f30', // Bright moss
    '#365e3b', // Highlight green
    '#312218', // Rich soil dark
    '#422e20', // Soil mid
    '#251b14', // Ash dark
  ];

  for (let y = 0; y < height; y += blockSize) {
    const dy = (y - rcy) * 1.1;
    for (let x = 0; x < width; x += blockSize) {
      const dx = x - rcx;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const n = hash2d(x / blockSize, y / blockSize, seed);
      const n2 = hash2d((x / blockSize) + 13, (y / blockSize) + 19, seed + 42);

      let colIdx = 2;
      if (dist < 70) {
        colIdx = n > 0.5 ? 6 : 5;
      } else if (dist < 140) {
        colIdx = n > 0.6 ? 3 : 2;
      } else {
        if (n2 > 0.75) colIdx = 4;
        else if (n > 0.5) colIdx = 2;
        else if (n > 0.2) colIdx = 1;
        else colIdx = 0;
      }

      ctx.fillStyle = colors[colIdx];
      ctx.fillRect(x, y, blockSize, blockSize);
    }
  }

  // Baked AO shadows under obstacles
  for (const obs of obstacles) {
    const ox = Math.round(obs.x);
    const oy = Math.round(obs.y);
    const r = Math.round(obs.radius + 8);
    ctx.fillStyle = 'rgba(2, 5, 4, 0.45)';
    ctx.fillRect(ox - r, oy - Math.floor(r * 0.45), r * 2, Math.floor(r * 0.95));
  }

  // Dense miniature vegetation (larger grass tufts, ferns, flowers, twigs)
  for (let y = 12; y < height - 12; y += 8) {
    for (let x = 12; x < width - 12; x += 8) {
      const dx = x - rcx;
      const dy = (y - rcy) * 1.1;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const n = hash2d(x >> 3, y >> 3, seed + 109);

      if (dist > 50 && n > 0.42) {
        ctx.fillStyle = n > 0.75 ? '#539449' : '#2b5431';
        ctx.fillRect(x, y - 4, 4, 6);
        ctx.fillStyle = '#68b85c';
        ctx.fillRect(x + 1, y - 7, 2, 4);

        if (n > 0.8) {
          ctx.fillStyle = n > 0.92 ? '#ffcf70' : '#e65c3b';
          ctx.fillRect(x + 2, y - 8, 2, 2);
        }
      } else if (dist > 80 && n > 0.22 && n < 0.36) {
        ctx.fillStyle = '#63442c';
        ctx.fillRect(x, y, 6, 2);
        ctx.fillStyle = '#3b2618';
        ctx.fillRect(x, y + 1, 6, 1);
      }
    }
  }

  return canvas;
}

function distSqToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 0.0001) {
    const dx = px - ax;
    const dy = py - ay;
    return dx * dx + dy * dy;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  const cx = ax + vx * t;
  const cy = ay + vy * t;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

export function isPointOnGraveyardTrail(
  x: number,
  y: number,
  lampX: number,
  lampY: number,
  extraCampfires?: Array<{ x: number; y: number }>,
  pad = 0
): boolean {
  if (extraCampfires && extraCampfires.length > 0) {
    const anchors = [{ x: lampX, y: lampY }, ...extraCampfires];
    const plazaR = 54 + pad;
    const roadHalfW = 26 + pad;
    const roadHalfH = 22 + pad;

    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      const dx = x - a.x;
      const dy = (y - a.y) * 1.1;
      if (dx * dx + dy * dy < plazaR * plazaR) return true;
      if (Math.abs(x - a.x) < roadHalfW || Math.abs(y - a.y) < roadHalfH) return true;
    }

    return false;
  }

  const dx = x - lampX;
  const dy = (y - lampY) * 1.1;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const onCrossWalk = Math.abs(x - lampX) < 34 + pad || Math.abs(y - lampY) < 28 + pad;
  return dist < 68 + pad || onCrossWalk;
}

/**
 * Spooky cemetery ground canvas with stone paths, plaza around the central lamp post, and grave plots.
 */
export function buildGraveyardGroundCanvas(
  width: number,
  height: number,
  obstacles: Obstacle[],
  lampX = Math.floor(width / 2),
  lampY = Math.floor(height / 2),
  extraCampfires?: Array<{ x: number; y: number }>
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const imgData = ctx.createImageData(width, height);
  const buf = new Uint32Array(imgData.data.buffer);

  const cGrass1 = hexToAbgr('#111815');
  const cGrass2 = hexToAbgr('#151e19');
  const cGrass3 = hexToAbgr('#19241e');
  const cMoss = hexToAbgr('#1f2d23');
  const cPath1 = hexToAbgr('#22262e');
  const cPath2 = hexToAbgr('#2b303a');
  const cPath3 = hexToAbgr('#1c2026');

  const isMulti = Boolean(extraCampfires && extraCampfires.length > 0);
  const anchors = isMulti ? [{ x: lampX, y: lampY }, ...extraCampfires!] : [];

  for (let y = 0; y < height; y += 2) {
    const row0 = y * width;
    const row1 = y + 1 < height ? (y + 1) * width : row0;
    for (let x = 0; x < width; x += 2) {
      const n = hash2d(x >> 1, y >> 1, 777);
      const n2 = hash2d((x >> 2) + 19, (y >> 2) + 29, 777);

      let onPath = false;
      let pathOverlapCount = 0;
      if (!isMulti) {
        const dx = x - lampX;
        const dy = (y - lampY) * 1.1;
        const distSq = dx * dx + dy * dy;
        onPath = distSq < 68 * 68 || Math.abs(x - lampX) < 34 || Math.abs(y - lampY) < 28;
      } else {
        for (let i = 0; i < anchors.length; i++) {
          const a = anchors[i];
          const dx = x - a.x;
          const dy = (y - a.y) * 1.1;
          const inPlaza = dx * dx + dy * dy < 54 * 54;
          const onVertRoad = Math.abs(x - a.x) < 26;
          const onHorizRoad = Math.abs(y - a.y) < 22;
          if (inPlaza) {
            onPath = true;
            pathOverlapCount += 1;
          }
          if (onVertRoad) {
            onPath = true;
            pathOverlapCount += 1;
          }
          if (onHorizRoad) {
            onPath = true;
            pathOverlapCount += 1;
          }
        }
      }

      let col = cGrass2;
      if (onPath) {
        if (pathOverlapCount >= 2 && n > 0.45) col = cPath2;
        else if (n > 0.72) col = cPath2;
        else if (n > 0.35) col = cPath1;
        else col = cPath3;
      } else {
        if (n2 > 0.8 && n > 0.5) col = cMoss;
        else if (n > 0.65) col = cGrass3;
        else if (n > 0.25) col = cGrass2;
        else col = cGrass1;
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

  if (extraCampfires && extraCampfires.length > 0) {
    for (const cf of [{ x: lampX, y: lampY }, ...extraCampfires]) {
      const fcx = Math.round(cf.x);
      const fcy = Math.round(cf.y);
      ctx.fillStyle = '#2b303a';
      ctx.fillRect(fcx - 24, fcy - 18, 48, 36);
      ctx.fillStyle = '#1f232b';
      ctx.fillRect(fcx - 14, fcy - 11, 28, 22);
    }
  }

  // Subtle stone plaza border and fallen leaves/pebbles
  for (let y = 8; y < height - 8; y += 6) {
    for (let x = 8; x < width - 8; x += 6) {
      const n = hash2d(x >> 2, y >> 2, 888);
      if (n > 0.94) {
        ctx.fillStyle = '#2a3a2c';
        ctx.fillRect(x, y, 2, 3);
      } else if (n < 0.025) {
        ctx.fillStyle = '#3a404d';
        ctx.fillRect(x, y, 3, 2);
      }
    }
  }

  // Earthen grave mounds and stone borders under each tombstone
  for (const obs of obstacles) {
    if (obs.kind !== 'tombstone') continue;
    const ox = Math.round(obs.x);
    const oy = Math.round(obs.y);
    // Stone grave border + dirt plot extending slightly below headstone
    ctx.fillStyle = '#1b1f26';
    ctx.fillRect(ox - 13, oy - 4, 26, 20);
    ctx.fillStyle = '#2d2520';
    ctx.fillRect(ox - 10, oy - 1, 20, 14);
    ctx.fillStyle = '#3c312a';
    ctx.fillRect(ox - 8, oy + 1, 16, 10);
    ctx.fillStyle = '#241d18';
    ctx.fillRect(ox - 6, oy + 4, 12, 5);
  }

  return canvas;
}

export function drawCitySnowPatch(
  ctx: CanvasRenderingContext2D,
  sp: CitySnowPatch,
  seed = 303,
  si = 0
) {
  const px = Math.round(sp.x);
  const py = Math.round(sp.y);
  const rx = Math.max(8, Math.round(sp.rx));
  const ry = Math.max(6, Math.round(sp.ry));

  // Pixelated organic snowdrift stepped in 4px tiles
  for (let dy = -ry; dy <= ry; dy += 4) {
    for (let dx = -rx; dx <= rx; dx += 4) {
      const wobble = (hash2d((px + dx) >> 2, (py + dy) >> 2, seed + 200 + si) - 0.5) * 0.28;
      const norm = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) + wobble;
      if (norm <= 0.96) {
        if (norm > 0.72) {
          ctx.fillStyle = '#9bb5cf'; // icy rim
        } else if (norm > 0.35) {
          ctx.fillStyle = '#cfe1f2'; // mid snow
        } else {
          ctx.fillStyle = '#e8f3fc'; // crisp snow highlight
        }
        ctx.fillRect(px + dx, py + dy, 4, 4);
      }
    }
  }
  // Subtle ice sheen streaks inside slippery patch
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px - Math.round(rx * 0.35), py - Math.round(ry * 0.25), Math.max(4, Math.round(rx * 0.18)), 2);
  ctx.fillRect(px + Math.round(rx * 0.12), py + Math.round(ry * 0.15), Math.max(4, Math.round(rx * 0.14)), 2);
}

export function drawCityBoneDecal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  variant = 0,
  angle = 0
) {
  const bx = Math.round(x);
  const by = Math.round(y);
  ctx.save();
  ctx.translate(bx, by);
  if (angle) ctx.rotate(angle);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-5, 1, 10, 3);
  // Bone shaft & knobs
  ctx.fillStyle = '#c4bca6';
  ctx.fillRect(-4, -1, 8, 2);
  ctx.fillStyle = '#e8e0cc';
  ctx.fillRect(-5, -2, 2, 2);
  ctx.fillRect(-5, 1, 2, 2);
  ctx.fillRect(3, -2, 2, 2);
  ctx.fillRect(3, 1, 2, 2);
  if (variant % 3 === 0) {
    // Small cracked rib / skull fragment nearby
    ctx.fillStyle = '#d6ceb8';
    ctx.fillRect(7, -4, 4, 4);
    ctx.fillStyle = '#211f1d';
    ctx.fillRect(8, -3, 1, 1);
  } else if (variant % 3 === 1) {
    // Angled femur splinter
    ctx.fillStyle = '#bfb7a1';
    ctx.fillRect(-8, -4, 3, 2);
    ctx.fillRect(5, 2, 4, 2);
  }
  ctx.restore();
}

/**
 * Snowy City street arena ground canvas:
 * - Gray brick sidewalks along top & bottom edges with curbstones
 * - Wide urban asphalt avenue with faded lane markings, cracks & scattered shattered human bones
 * - Crisp snow layer patches (slippery zones) and vegetation rings around the statues
 */
export function buildCityGroundCanvas(
  width: number,
  height: number,
  obstacles: Obstacle[],
  snowPatches: CitySnowPatch[],
  statues: Array<{ x: number; y: number }>,
  seed = 303,
  cityBones?: CityBoneDecal[]
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const imgData = ctx.createImageData(width, height);
  const buf = new Uint32Array(imgData.data.buffer);

  const cAsphalt1 = hexToAbgr('#181c24');
  const cAsphalt2 = hexToAbgr('#1f242e');
  const cAsphalt3 = hexToAbgr('#262c38');
  const cAsphaltCrack = hexToAbgr('#11141b');

  const cBrick1 = hexToAbgr('#434a59');
  const cBrick2 = hexToAbgr('#4f5769');
  const cBrick3 = hexToAbgr('#393f4d');
  const cMortar = hexToAbgr('#272c36');
  const cCurbLight = hexToAbgr('#677185');
  const cCurbDark = hexToAbgr('#2d3340');

  const sidewalkTop = 86;
  const sidewalkBottom = height - 86;

  for (let y = 0; y < height; y += 2) {
    const row0 = y * width;
    const row1 = y + 1 < height ? (y + 1) * width : row0;
    const isTopCurb = y >= sidewalkTop - 6 && y < sidewalkTop;
    const isBotCurb = y >= sidewalkBottom && y < sidewalkBottom + 6;
    const isSidewalk = y < sidewalkTop - 6 || y >= sidewalkBottom + 6;

    for (let x = 0; x < width; x += 2) {
      const n = hash2d(x >> 1, y >> 1, seed);
      const nMacro = hash2d((x >> 3) + 17, (y >> 3) + 29, seed + 13);
      let col = cAsphalt2;

      if (isTopCurb || isBotCurb) {
        const seam = (x % 24) < 2;
        col = seam ? cCurbDark : y % 6 < 3 ? cCurbLight : cBrick1;
      } else if (isSidewalk) {
        // Gray brick sidewalk grid (staggered rows)
        const brickRow = Math.floor(y / 10);
        const offset = (brickRow % 2) * 8;
        const mortarH = y % 10 < 2;
        const mortarV = (x + offset) % 16 < 2;
        if (mortarH || mortarV) {
          col = cMortar;
        } else {
          const brickHash = hash2d((x + offset) >> 4, brickRow, seed + 51);
          col = brickHash > 0.68 ? cBrick2 : brickHash > 0.28 ? cBrick1 : cBrick3;
        }
      } else {
        // Wide asphalt street
        if (n > 0.92 && nMacro > 0.58) col = cAsphaltCrack;
        else if (n > 0.68) col = cAsphalt3;
        else if (n > 0.25) col = cAsphalt2;
        else col = cAsphalt1;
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

  // Subtle asphalt street markings (faded yellow dashed center divider + crosswalk strips)
  const midY = Math.round(height / 2);
  for (let x = 36; x < width - 36; x += 48) {
    ctx.fillStyle = '#5c4d24';
    ctx.fillRect(x, midY - 2, 24, 4);
    ctx.fillStyle = '#7d682e';
    ctx.fillRect(x + 2, midY - 1, 20, 2);
  }
  // Faded white edge lane lines
  ctx.fillStyle = 'rgba(180, 192, 214, 0.22)';
  ctx.fillRect(24, sidewalkTop + 14, width - 48, 2);
  ctx.fillRect(24, sidewalkBottom - 16, width - 48, 2);

  // Crosswalk stripes at left & right entrances
  for (const cx of [175, width - 205]) {
    for (let cy = sidewalkTop + 26; cy < sidewalkBottom - 26; cy += 22) {
      ctx.fillStyle = 'rgba(185, 198, 218, 0.2)';
      ctx.fillRect(cx, cy, 28, 10);
    }
  }

  // Storm drains along the curb
  const drainStep = 240;
  for (let gx = 140; gx < width - 100; gx += drainStep) {
    for (const gy of [sidewalkTop + 3, sidewalkBottom - 9]) {
      ctx.fillStyle = '#101318';
      ctx.fillRect(gx, gy, 16, 6);
      ctx.fillStyle = '#333b4a';
      ctx.fillRect(gx + 2, gy + 1, 2, 4);
      ctx.fillRect(gx + 7, gy + 1, 2, 4);
      ctx.fillRect(gx + 12, gy + 1, 2, 4);
    }
  }

  // Slippery snow patches across road & sidewalks
  for (let si = 0; si < snowPatches.length; si++) {
    drawCitySnowPatch(ctx, snowPatches[si], seed, si);
  }

  // Scattered shattered human bones across the street & sidewalks
  if (cityBones !== undefined) {
    for (const b of cityBones) {
      drawCityBoneDecal(ctx, b.x, b.y, b.variant, b.angle ?? 0);
    }
  } else {
    for (let i = 0; i < 24; i++) {
      const bx = Math.round(48 + hash2d(i, 7, seed + 333) * (width - 96));
      const by = Math.round(36 + hash2d(i, 19, seed + 444) * (height - 72));
      const nearStatue = statues.some((st) => Math.hypot(st.x - bx, st.y - by) < 48);
      if (nearStatue) continue;
      drawCityBoneDecal(ctx, bx, by, i);
    }
  }

  // Earthen/moss pads beneath the 4 corner statues (for surrounding vegetation)
  for (const st of statues) {
    const sx = Math.round(st.x);
    const sy = Math.round(st.y);
    ctx.fillStyle = '#1b261b';
    ctx.fillRect(sx - 28, sy - 18, 56, 36);
    ctx.fillStyle = '#243622';
    ctx.fillRect(sx - 22, sy - 14, 44, 28);
    ctx.fillStyle = '#363c48';
    ctx.fillRect(sx - 15, sy - 10, 30, 20);
  }

  // Baked AO shadows under fixed large obstacles (cars, motos) — skip snowmen, barrels, chests & DLC 3 props
  for (const obs of obstacles) {
    if (
      obs.kind === 'snowman' ||
      obs.kind === 'barrel' ||
      obs.kind === 'chest' ||
      obs.kind === 'dlc3_lamp' ||
      obs.kind === 'dlc3_car' ||
      obs.kind === 'dlc3_border_sign' ||
      obs.kind === 'dlc3_statue'
    ) continue;
    const ox = Math.round(obs.x);
    const oy = Math.round(obs.y);
    const r = Math.round(obs.radius + 5);
    ctx.fillStyle = 'rgba(4, 7, 10, 0.36)';
    ctx.fillRect(ox - r, oy - Math.floor(r * 0.42), r * 2, Math.floor(r * 0.85));
  }

  return canvas;
}

export function buildWorldMapGroundCanvas(
  width: number,
  height: number,
  obstacles: Obstacle[],
  cemeteryPos: { x: number; y: number },
  campfirePos: { x: number; y: number },
  cityPos: { x: number; y: number }
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(width, height);
  const buf = new Uint32Array(imgData.data.buffer);

  const cForest1 = hexToAbgr('#0b140d');
  const cForest2 = hexToAbgr('#111f14');
  const cForest3 = hexToAbgr('#182a1a');
  const cMoss = hexToAbgr('#203821');

  const cTrail1 = hexToAbgr('#2b241d');
  const cTrail2 = hexToAbgr('#382e25');
  const cTrailEdge = hexToAbgr('#21261b');

  const cCampDirt1 = hexToAbgr('#332820');
  const cCampDirt2 = hexToAbgr('#423327');
  const cAsh = hexToAbgr('#221f22');

  const cGraveStone1 = hexToAbgr('#2b303a');
  const cGraveStone2 = hexToAbgr('#363c4a');
  const cGraveGrass = hexToAbgr('#17261c');

  const cAsphalt1 = hexToAbgr('#1e222b');
  const cAsphalt2 = hexToAbgr('#252a36');
  const cAsphaltCrack = hexToAbgr('#14171f');
  const cSidewalk1 = hexToAbgr('#4a505e');
  const cSidewalk2 = hexToAbgr('#3c414d');

  const distSeg = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq)) : 0;
    const dx = px - (ax + abx * t);
    const dy = py - (ay + aby * t);
    return Math.hypot(dx, dy);
  };

  const fork = {
    x: (cemeteryPos.x + campfirePos.x) * 0.5 - 8,
    y: (cemeteryPos.y + (campfirePos.y + cityPos.y) * 0.5) * 0.5,
  };

  for (let y = 0; y < height; y += 2) {
    const row0 = y * width;
    const row1 = (y + 1) * width;
    for (let x = 0; x < width; x += 2) {
      const n = hash2d(x >> 1, y >> 1, 901);
      const nMacro = hash2d((x >> 3) + 17, (y >> 3) + 41, 902);
      const wobble = Math.sin(x * 0.045 + y * 0.035) * 4.5 + Math.cos(x * 0.025 - y * 0.05) * 3.5;

      // Distance to winding trails connecting the 3 nodes
      const dTrail =
        Math.min(
          distSeg(x, y, cemeteryPos.x + 28, cemeteryPos.y, fork.x, fork.y),
          distSeg(x, y, fork.x, fork.y, campfirePos.x - 16, campfirePos.y + 8),
          distSeg(x, y, fork.x, fork.y, cityPos.x - 28, cityPos.y - 6)
        ) +
        wobble * 0.38;

      const dCem = Math.hypot(x - cemeteryPos.x, (y - cemeteryPos.y) * 1.15);
      const dCamp = Math.hypot(x - campfirePos.x, (y - campfirePos.y) * 1.18);
      const dCityX = Math.abs(x - cityPos.x);
      const dCityY = Math.abs(y - cityPos.y);
      const dCity = Math.hypot(x - cityPos.x, (y - cityPos.y) * 1.1);

      let col = cForest2;

      if (dCity < 58) {
        // Ruined city intersection: cracked asphalt cross + concrete sidewalks
        const onRoadH = dCityY < 16 && dCityX < 54;
        const onRoadV = dCityX < 18 && dCityY < 46;
        const onSidewalk =
          (dCityY < 23 && dCityX < 55) || (dCityX < 25 && dCityY < 48);
        if (onRoadH || onRoadV) {
          if (n > 0.88 && nMacro > 0.55) col = cAsphaltCrack;
          else if (n > 0.45) col = cAsphalt2;
          else col = cAsphalt1;
        } else if (onSidewalk) {
          col = (x + y) % 6 === 0 || n > 0.65 ? cSidewalk2 : cSidewalk1;
        } else {
          col = n > 0.55 ? cForest3 : cForest2;
        }
      } else if (dCem < 54) {
        // Graveyard mossy yard & stone cross walkway
        const onCross =
          (Math.abs(x - cemeteryPos.x) < 12 && Math.abs(y - cemeteryPos.y) < 42) ||
          (Math.abs(y - cemeteryPos.y) < 10 && Math.abs(x - cemeteryPos.x) < 44);
        if (onCross || dCem < 20) {
          col = n > 0.55 ? cGraveStone2 : cGraveStone1;
        } else {
          col = n > 0.72 && nMacro > 0.45 ? cMoss : cGraveGrass;
        }
      } else if (dCamp < 46) {
        // Warm campfire clearing with trampled earth & central ash ring
        if (dCamp < 15) {
          col = n > 0.48 ? cAsh : cCampDirt1;
        } else if (dCamp < 34 + wobble * 0.3) {
          col = n > 0.55 ? cCampDirt2 : cCampDirt1;
        } else {
          col = n > 0.6 ? cTrailEdge : cForest3;
        }
      } else if (dTrail < 7.2) {
        col = n > 0.5 ? cTrail2 : cTrail1;
      } else if (dTrail < 10.5) {
        col = n > 0.45 ? cTrailEdge : cForest3;
      } else {
        if (nMacro > 0.76 && n > 0.42) col = cMoss;
        else if (n > 0.62) col = cForest3;
        else if (n > 0.24) col = cForest2;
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

  // Subtle forest floor leaves, grass blades, and city street dashed lines
  ctx.fillStyle = '#c49d35';
  for (let lx = -38; lx <= 34; lx += 12) {
    if (Math.abs(lx) > 10) {
      ctx.fillRect(Math.round(cityPos.x + lx), Math.round(cityPos.y - 1), 6, 2);
    }
  }
  ctx.fillStyle = '#243a25';
  for (let y = 110; y < height - 100; y += 9) {
    for (let x = 210; x < width - 200; x += 9) {
      const n = hash2d(x >> 2, y >> 2, 915);
      if (n > 0.92) {
        ctx.fillRect(x, y, 2, 3);
      }
    }
  }

  // Baked dark foliage shadows under dense obstacles for extra nocturnal depth
  ctx.fillStyle = 'rgba(4, 7, 5, 0.48)';
  for (const obs of obstacles) {
    const r = obs.kind === 'pine' ? 14 : obs.kind === 'rock' ? 10 : 8;
    ctx.fillRect(Math.round(obs.x - r), Math.round(obs.y - 3), r * 2, 8);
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
  const hasGenericRotation =
    Boolean(obs.angle && Math.abs(obs.angle) > 0.001) &&
    obs.kind !== 'car' &&
    obs.kind !== 'moto' &&
    obs.kind !== 'fallen_trunk' &&
    obs.kind !== 'camp_van' &&
    obs.kind !== 'camp_table' &&
    obs.kind !== 'dlc_cabin_wall' &&
    obs.kind !== 'dlc3_car' &&
    obs.kind !== 'dlc3_lamp' &&
    obs.kind !== 'dlc3_border_sign' &&
    obs.kind !== 'dlc3_statue';

  if (hasGenericRotation) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(obs.angle ?? 0);
    ctx.translate(-x, -y);
  }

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
  } else if (obs.kind === 'tombstone') {
    const isShaking = Boolean(obs.shakeTimer && obs.shakeTimer > 0);
    const shakeX = isShaking ? Math.round(Math.sin((obs.shakeTimer ?? 0) * 65) * 4.5) : 0;
    const shakeY = isShaking ? Math.round(Math.cos((obs.shakeTimer ?? 0) * 52) * 1.5) : 0;
    const tx = x + shakeX;
    const ty = y + shakeY;
    const v = obs.variant % 4;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fillRect(x - 13, y - 2, 26, 9);

    if (isShaking) {
      // Eerie warning glow & trembling dirt clods before zombie spawns
      ctx.fillStyle = 'rgba(90, 235, 165, 0.35)';
      ctx.fillRect(x - 14, y - 2, 28, 16);
      ctx.fillStyle = '#5c493e';
      ctx.fillRect(x - 10 + shakeX, y + 6, 4, 3);
      ctx.fillRect(x + 6 - shakeX, y + 8, 4, 3);
    }

    if (v === 0) {
      // Variant 0: Classic stone cross tombstone
      drawVoxel(ctx, tx - 9, ty - 4, 18, 8, 4, '#5a6270', '#363b45', '#788294');
      drawVoxel(ctx, tx - 3, ty - 20, 6, 6, 16, '#828c9c', '#4f5766', '#a4b0c2', '#353b45');
      drawVoxel(ctx, tx - 8, ty - 16, 16, 5, 5, '#8b95a6', '#565f6e', '#adb9cc');
    } else if (v === 1) {
      // Variant 1: Rounded arched headstone with RIP etching + small candle
      drawVoxel(ctx, tx - 10, ty - 3, 20, 8, 3, '#525966', '#313640', '#6d7687');
      drawVoxel(ctx, tx - 8, ty - 16, 16, 7, 13, '#7a8391', '#4b525e', '#9ba5b5', '#343942');
      drawVoxel(ctx, tx - 5, ty - 19, 10, 5, 4, '#8891a1', '#545c69', '#aab4c4');
      // Chiseled text lines
      ctx.fillStyle = '#333842';
      ctx.fillRect(tx - 4, ty - 14, 8, 2);
      ctx.fillRect(tx - 3, ty - 10, 6, 2);
      // Small wax candle
      ctx.fillStyle = '#e5dcc5';
      ctx.fillRect(x + 8, y + 1, 3, 4);
      ctx.fillStyle = '#ffaa33';
      ctx.fillRect(x + 9, y - 1, 2, 2);
    } else if (v === 2) {
      // Variant 2: Tall weathered obelisk spire
      drawVoxel(ctx, tx - 8, ty - 3, 16, 8, 4, '#4c5461', '#2d323b', '#697282');
      drawVoxel(ctx, tx - 5, ty - 17, 10, 6, 14, '#6d7685', '#424954', '#8e98a8', '#2a2f38');
      drawVoxel(ctx, tx - 3, ty - 23, 6, 4, 6, '#848e9e', '#535b69', '#a6b1c2');
      ctx.fillStyle = '#3a4a38';
      ctx.fillRect(tx - 4, ty - 11, 3, 4);
    } else {
      // Variant 3: Wide mossy double-slab / cracked stone tomb
      drawVoxel(ctx, tx - 11, ty - 4, 22, 9, 4, '#565d69', '#323740', '#707887');
      drawVoxel(ctx, tx - 9, ty - 13, 18, 7, 10, '#727a87', '#454c57', '#929cab', '#2e333b');
      // Crack & moss patches
      ctx.fillStyle = '#2d323b';
      ctx.fillRect(tx + 1, ty - 14, 2, 7);
      ctx.fillRect(tx + 3, ty - 10, 2, 4);
      ctx.fillStyle = '#3d613b';
      ctx.fillRect(tx - 8, ty - 15, 5, 3);
      ctx.fillRect(tx - 7, ty - 8, 4, 3);
    }
  } else if (obs.kind === 'car') {
    const palettes = [
      { body: '#8f3932', dark: '#541e1a', hi: '#b8544b', cabin: '#9c433b' },
      { body: '#39526e', dark: '#203042', hi: '#527396', cabin: '#456180' },
      { body: '#9c7c32', dark: '#5e4919', hi: '#c7a24a', cabin: '#ad8b3b' },
      { body: '#495c44', dark: '#2a3627', hi: '#647d5e', cabin: '#54694f' },
    ];
    const pal = palettes[obs.variant % palettes.length];
    ctx.save();
    ctx.translate(x, y);
    if (obs.angle) ctx.rotate(obs.angle);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(-25, -8, 50, 22);

    // 4 rubber wheels sticking slightly out
    ctx.fillStyle = '#14171f';
    ctx.fillRect(-19, -12, 9, 4);
    ctx.fillRect(10, -12, 9, 4);
    ctx.fillRect(-19, 8, 9, 4);
    if (!obs.isWreck) {
      ctx.fillRect(10, 8, 9, 4);
    } else {
      // Broken wheel rim on wrecked car
      ctx.fillStyle = '#474f5e';
      ctx.fillRect(12, 9, 5, 2);
    }

    if (obs.isWreck) {
      // Wrecked sedan: mangled hood, exposed rusted frame, cracked windshield
      drawVoxel(ctx, -22, -9, 34, 18, 7, pal.body, pal.dark, pal.hi, '#1a1414');
      // Exposed rusty engine bay on right front
      drawVoxel(ctx, 10, -8, 12, 16, 5, '#4c4643', '#2b2624', '#69605b');
      ctx.fillStyle = '#8f4729';
      ctx.fillRect(12, -5, 7, 10);
      // Caved-in cabin roof + snow patch
      drawVoxel(ctx, -13, -7, 19, 14, 5, pal.cabin, pal.dark, '#d6e7f7');
      ctx.fillStyle = '#253142';
      ctx.fillRect(3, -5, 4, 10);
      // Jagged glass cracks + rust streaks
      ctx.fillStyle = '#708fa8';
      ctx.fillRect(4, -4, 2, 3);
      ctx.fillRect(-16, -2, 6, 4);
      ctx.fillStyle = '#cfe2f5';
      ctx.fillRect(-11, -10, 12, 5);
    } else {
      // Whole abandoned sedan with snow dusting on hood & roof
      drawVoxel(ctx, -23, -10, 46, 20, 8, pal.body, pal.dark, pal.hi, '#161a22');
      // Cabin roof
      drawVoxel(ctx, -12, -8, 22, 16, 6, pal.cabin, pal.dark, pal.hi);
      // Windshield & rear window
      ctx.fillStyle = '#2b3d52';
      ctx.fillRect(8, -6, 5, 12);
      ctx.fillRect(-16, -6, 4, 12);
      ctx.fillStyle = '#6b8ba8';
      ctx.fillRect(9, -4, 2, 6);
      // Headlights & taillights
      ctx.fillStyle = '#d9c77e';
      ctx.fillRect(21, -8, 2, 4);
      ctx.fillRect(21, 4, 2, 4);
      ctx.fillStyle = '#a83232';
      ctx.fillRect(-23, -8, 2, 4);
      ctx.fillRect(-23, 4, 2, 4);
      // Snow layer on roof & hood
      ctx.fillStyle = '#dfeefc';
      ctx.fillRect(-10, -12, 16, 7);
      ctx.fillRect(13, -10, 7, 8);
      ctx.fillStyle = '#b4cde6';
      ctx.fillRect(-10, -5, 16, 2);
    }
    ctx.restore();
  } else if (obs.kind === 'moto') {
    const colors = ['#9e3229', '#2b6a7a', '#b07b2c', '#455163'];
    const bodyCol = colors[obs.variant % colors.length];
    ctx.save();
    ctx.translate(x, y);
    if (obs.angle) ctx.rotate(obs.angle);

    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(-16, -5, 32, 12);

    if (obs.isWreck) {
      // Wrecked motorcycle parts lying split on asphalt
      ctx.fillStyle = '#181c24';
      ctx.fillRect(-14, -4, 8, 8);
      ctx.fillStyle = '#5c6578';
      ctx.fillRect(-12, -2, 4, 4);
      // Bent frame & detached tank
      drawVoxel(ctx, -5, -4, 14, 7, 4, bodyCol, '#282c36', '#7b8496');
      ctx.fillStyle = '#8b94a6';
      ctx.fillRect(7, -7, 4, 10);
      ctx.fillStyle = '#b45a28';
      ctx.fillRect(-2, 3, 9, 3);
      ctx.fillStyle = '#d6e8f8';
      ctx.fillRect(-3, -6, 6, 3);
    } else {
      // Whole parked/fallen motorcycle
      ctx.fillStyle = '#14171f';
      ctx.fillRect(-15, -3, 8, 6);
      ctx.fillRect(7, -3, 8, 6);
      // Chrome forks & exhaust
      ctx.fillStyle = '#8a94a6';
      ctx.fillRect(-10, 2, 16, 2);
      ctx.fillRect(6, -6, 3, 12);
      // Frame, seat & fuel tank
      drawVoxel(ctx, -10, -4, 18, 7, 5, '#2b313d', '#171a21', '#485266');
      drawVoxel(ctx, -1, -5, 9, 7, 4, bodyCol, '#2e1c1a', '#e8ecf2');
      // Headlight
      ctx.fillStyle = '#ffe58f';
      ctx.fillRect(10, -2, 3, 4);
      // Light snow dust on seat
      ctx.fillStyle = '#dfeefc';
      ctx.fillRect(-7, -8, 6, 3);
    }
    ctx.restore();
  } else if (obs.kind === 'snowman') {
    const hp = obs.hp ?? 3;
    const isHit = Boolean(obs.hitFlash && obs.hitFlash > 0);
    const isFleeing = (obs.fleeTimer ?? 0) > 0;
    const fleeHop = isFleeing ? Math.abs(Math.sin((obs.fleeTimer ?? 0) * 26)) * 4 : 0;
    const sx = isHit ? x + Math.round(Math.sin((obs.hitFlash ?? 0) * 80) * 2.5) : x;
    const sy = Math.round(y - fleeHop);

    // Ground shadow drawn dynamically so destroyed snowmen leave nothing behind
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fillRect(x - 13, y - 1, 26, 8);

    const snowTop = isHit ? '#ffffff' : '#f2f8ff';
    const snowFront = isHit ? '#e0f4ff' : '#afc7de';
    const snowHi = '#ffffff';

    // Twig arms
    ctx.fillStyle = '#5c3c24';
    ctx.fillRect(sx - 16, sy - 16, 6, 2);
    ctx.fillRect(sx + 10, sy - 16, 6, 2);
    ctx.fillRect(sx - 17, sy - 18, 2, 3);
    ctx.fillRect(sx + 15, sy - 18, 2, 3);

    // Bottom body snowball
    drawVoxel(ctx, sx - 11, sy - 8, 22, 12, 8, snowTop, snowFront, snowHi, '#89a5c2');
    // Middle torso snowball
    drawVoxel(ctx, sx - 8, sy - 17, 16, 9, 8, snowTop, snowFront, snowHi, '#96b1cc');
    // Red & white scarf
    ctx.fillStyle = '#c93832';
    ctx.fillRect(sx - 8, sy - 19, 16, 3);
    if (hp >= 2) {
      ctx.fillRect(sx + 3, sy - 16, 4, 6);
    }
    ctx.fillStyle = '#ffe082';
    ctx.fillRect(sx - 4, sy - 19, 3, 2);

    // Head snowball
    drawVoxel(ctx, sx - 6, sy - 26, 12, 8, 7, snowTop, snowFront, snowHi);
    // Coal eyes + carrot nose
    ctx.fillStyle = '#181c24';
    ctx.fillRect(sx - 4, sy - 27, 2, 2);
    ctx.fillRect(sx + 2, sy - 27, 2, 2);
    ctx.fillStyle = '#ff7b24';
    ctx.fillRect(sx - 1, sy - 25, 4, 2);

    // Light cracks after 1st hit (hp <= 2)
    if (hp <= 2) {
      ctx.fillStyle = '#6b85a1';
      ctx.fillRect(sx - 6, sy - 13, 3, 2);
      ctx.fillRect(sx + 2, sy - 9, 2, 3);
    }
    // Heavy cracks after 2nd hit (hp <= 1)
    if (hp <= 1) {
      ctx.fillStyle = '#47607a';
      ctx.fillRect(sx - 7, sy - 14, 5, 2);
      ctx.fillRect(sx + 1, sy - 10, 4, 4);
      ctx.fillRect(sx - 2, sy - 24, 2, 3);
      ctx.fillRect(sx + 3, sy - 23, 2, 2);
    }

    // Top hat with snow brim (tilted when hp <= 1)
    const hatTilt = hp <= 1 ? 2 : 0;
    drawVoxel(ctx, sx - 8 + hatTilt, sy - 33, 16, 5, 2, '#222630', '#12151c', '#3d4557');
    drawVoxel(ctx, sx - 5 + hatTilt, sy - 38, 10, 5, 6, '#292e3b', '#161922', '#c9e1f7');
  } else if (obs.kind === 'fallen_trunk') {
    const hw = Math.round(obs.halfW ?? 72);
    const hh = Math.round(obs.halfH ?? 12);
    const isHorizontal = hw >= hh;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(x - hw - 4, y - hh + 2, hw * 2 + 8, hh * 2 + 4);

    if (isHorizontal) {
      // Long fallen horizontal trunk with bark ridges, moss, and cut wood ends
      drawVoxel(ctx, x - hw, y - hh, hw * 2, hh * 2, 11, '#754626', '#452511', '#915a34', '#2e1608');

      // Longitudinal bark ridges on top & front faces
      ctx.fillStyle = '#5c3318';
      ctx.fillRect(x - hw + 8, y - hh - 7, hw * 2 - 16, 3);
      ctx.fillRect(x - hw + 14, y - hh - 2, hw * 2 - 28, 3);
      ctx.fillStyle = '#381c0b';
      ctx.fillRect(x - hw + 6, y - 1, hw * 2 - 12, 3);
      ctx.fillRect(x - hw + 18, y + 4, hw * 2 - 36, 2);

      // Small branch stubs & knot holes
      drawVoxel(ctx, x - Math.round(hw * 0.45), y - hh - 4, 8, 5, 4, '#6e4122', '#3d2110', '#8a5531');
      drawVoxel(ctx, x + Math.round(hw * 0.35), y + hh - 3, 7, 5, 3, '#63391e', '#381d0e');

      // Moss patches
      ctx.fillStyle = '#386b36';
      ctx.fillRect(x - Math.round(hw * 0.65), y - hh - 9, 14, 5);
      ctx.fillRect(x + Math.round(hw * 0.15), y - hh - 6, 16, 4);
      ctx.fillStyle = '#4e8c4a';
      ctx.fillRect(x - Math.round(hw * 0.65) + 2, y - hh - 9, 8, 2);
      ctx.fillRect(x + Math.round(hw * 0.15) + 3, y - hh - 6, 9, 2);

      // Cut timber growth-ring ends (left & right)
      ctx.fillStyle = '#d9a86c';
      ctx.fillRect(x - hw, y - hh - 10, 5, hh * 2 + 8);
      ctx.fillRect(x + hw - 5, y - hh - 10, 5, hh * 2 + 8);
      ctx.fillStyle = '#b37b45';
      ctx.fillRect(x - hw + 1, y - hh - 6, 3, hh * 2);
      ctx.fillRect(x + hw - 4, y - hh - 6, 3, hh * 2);
    } else {
      // Long fallen vertical trunk with bark ridges, moss, and cut wood ends
      drawVoxel(ctx, x - hw, y - hh, hw * 2, hh * 2, 11, '#754626', '#452511', '#915a34', '#2e1608');

      // Vertical bark grooves along the top & front
      ctx.fillStyle = '#5c3318';
      ctx.fillRect(x - hw + 4, y - hh - 6, 3, hh * 2 - 8);
      ctx.fillRect(x + 2, y - hh - 4, 3, hh * 2 - 12);
      ctx.fillStyle = '#381c0b';
      ctx.fillRect(x - 3, y - hh + 6, 2, hh * 2 - 10);

      // Side branch stubs
      drawVoxel(ctx, x - hw - 4, y - Math.round(hh * 0.35), 5, 7, 4, '#6e4122', '#3d2110', '#8a5531');
      drawVoxel(ctx, x + hw - 1, y + Math.round(hh * 0.28), 5, 7, 4, '#63391e', '#381d0e');

      // Moss patches
      ctx.fillStyle = '#386b36';
      ctx.fillRect(x - hw + 3, y - Math.round(hh * 0.55), hw * 2 - 6, 12);
      ctx.fillRect(x - hw + 4, y + Math.round(hh * 0.15), hw * 2 - 8, 10);
      ctx.fillStyle = '#4e8c4a';
      ctx.fillRect(x - hw + 5, y - Math.round(hh * 0.55) + 2, hw * 2 - 10, 4);

      // Cut timber growth-ring faces (top rim & front cut face)
      ctx.fillStyle = '#d9a86c';
      ctx.fillRect(x - hw + 2, y - hh - 10, hw * 2 - 4, 5);
      ctx.fillRect(x - hw + 2, y + hh - 10, hw * 2 - 4, 9);
      ctx.fillStyle = '#b37b45';
      ctx.fillRect(x - hw + 5, y + hh - 8, hw * 2 - 10, 5);
      ctx.fillStyle = '#8f5d32';
      ctx.fillRect(x - hw + 8, y + hh - 7, Math.max(2, hw * 2 - 16), 3);
    }
  } else if (obs.kind === 'barrel') {
    const hp = obs.hp ?? 2;
    const isHit = Boolean(obs.hitFlash && obs.hitFlash > 0);
    const bx = isHit ? x + Math.round(Math.sin((obs.hitFlash ?? 0) * 90) * 2) : x;
    const by = y;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(x - 11, y - 1, 22, 8);

    const woodTop = isHit ? '#ffdfaa' : '#a86734';
    const woodFront = isHit ? '#e6b87c' : '#6e3d1a';
    const woodHi = isHit ? '#ffffff' : '#cc874b';
    const bandColor = isHit ? '#dce4f0' : '#434b5c';
    const bandHi = isHit ? '#ffffff' : '#6c778f';

    // Barrel body voxel prism
    drawVoxel(ctx, bx - 9, by - 9, 18, 12, 13, woodTop, woodFront, woodHi, '#3b1d0a');

    // Vertical stave seams
    ctx.fillStyle = isHit ? '#d49d63' : '#4a260d';
    ctx.fillRect(bx - 5, by - 16, 1, 16);
    ctx.fillRect(bx, by - 16, 1, 16);
    ctx.fillRect(bx + 5, by - 16, 1, 16);

    // Top inner lid ring & bung plug
    ctx.fillStyle = isHit ? '#e5b982' : '#7d4921';
    ctx.fillRect(bx - 7, by - 20, 14, 8);
    ctx.fillStyle = isHit ? '#ffdfaa' : '#965b2d';
    ctx.fillRect(bx - 5, by - 19, 10, 6);
    ctx.fillStyle = '#2d1608';
    ctx.fillRect(bx + 1, by - 17, 2, 2);

    // Upper and lower iron hoops
    ctx.fillStyle = bandColor;
    ctx.fillRect(bx - 10, by - 13, 20, 3);
    ctx.fillRect(bx - 10, by - 4, 20, 3);
    ctx.fillStyle = bandHi;
    ctx.fillRect(bx - 8, by - 13, 8, 1);
    ctx.fillRect(bx - 8, by - 4, 8, 1);

    // Cracked plank warning when damaged (1 HP remaining)
    if (hp <= 1) {
      ctx.fillStyle = '#261105';
      ctx.fillRect(bx - 3, by - 10, 2, 5);
      ctx.fillRect(bx - 1, by - 7, 3, 2);
      ctx.fillRect(bx + 2, by - 6, 2, 4);
    }
  } else if (obs.kind === 'chest') {
    // Ground contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.fillRect(x - 12, y - 1, 24, 8);

    // Voxel wooden chest base & stepped lid
    drawVoxel(ctx, x - 10, y - 7, 20, 10, 10, '#995b2c', '#593115', '#ba7641', '#261206');
    // Lid top bevel
    ctx.fillStyle = '#b36e3b';
    ctx.fillRect(x - 8, y - 16, 16, 6);
    ctx.fillStyle = '#cc8750';
    ctx.fillRect(x - 6, y - 15, 12, 3);
    // Lid seam
    ctx.fillStyle = '#2b1407';
    ctx.fillRect(x - 10, y - 9, 20, 2);

    // Iron side straps
    ctx.fillStyle = '#3a4252';
    ctx.fillRect(x - 8, y - 17, 3, 20);
    ctx.fillRect(x + 5, y - 17, 3, 20);
    ctx.fillStyle = '#68758f';
    ctx.fillRect(x - 8, y - 17, 3, 3);
    ctx.fillRect(x + 5, y - 17, 3, 3);

    // Brass / gold lock clasp in front center
    ctx.fillStyle = '#d99a26';
    ctx.fillRect(x - 3, y - 11, 6, 6);
    ctx.fillStyle = '#ffe585';
    ctx.fillRect(x - 2, y - 11, 4, 2);
    ctx.fillStyle = '#241408';
    ctx.fillRect(x - 1, y - 8, 2, 2);

    // Swap progress ring while player stands next to chest (1.2s)
    const prog = Math.max(0, Math.min(1, obs.chestSwapProgress ?? 0));
    if (prog > 0.01) {
      ctx.save();
      ctx.strokeStyle = 'rgba(10, 13, 20, 0.78)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y - 8, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffcf70';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y - 8, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();
      ctx.restore();
    }

    // Weapon / random indicator floating above the chest
    if (obs.chestWeaponId) {
      const sprite = WEAPON_ICON_SPRITES[obs.chestWeaponId] ?? STARTER_REVOLVER_SPRITE;
      const sh = sprite.rows.length;
      const sw = sprite.rows[0]?.length ?? 16;
      const centeredWeapon: PixelSpriteMatrix = {
        rows: sprite.rows,
        pivotX: (sw - 1) / 2,
        pivotY: (sh - 1) / 2,
        palette: sprite.palette,
      };
      ctx.fillStyle = 'rgba(10, 13, 20, 0.62)';
      ctx.fillRect(x - 10, y - 31, 20, 12);
      ctx.strokeStyle = 'rgba(255, 207, 112, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 10, y - 31, 20, 12);
      drawPixelSpriteRotated(ctx, centeredWeapon, x, y - 25, -0.14, false, 1);
    } else if (obs.chestMode === 'random') {
      ctx.fillStyle = '#12151e';
      ctx.fillRect(x - 6, y - 31, 12, 11);
      ctx.strokeStyle = '#ffaa5e';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 6, y - 31, 12, 11);
      ctx.font = 'bold 8px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffcf70';
      ctx.fillText('?', x, y - 22);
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

  if (obs.kind === 'camp_van') {
    const hw = Math.round(obs.halfW ?? 34);
    const hh = Math.round(obs.halfH ?? 17);
    const palettes = [
      { top: '#3c6e68', front: '#22403c', hi: '#58948d', stripe: '#d9c698' },
      { top: '#8c5a3c', front: '#54331f', hi: '#b57852', stripe: '#e0d3b6' },
      { top: '#576273', front: '#313842', hi: '#78869c', stripe: '#c9853b' },
    ];
    const pal = palettes[Math.abs(obs.variant ?? 0) % palettes.length];
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - hw - 3, y - hh + 3, hw * 2 + 6, hh * 2 + 4);
    // Tires
    ctx.fillStyle = '#12141a';
    ctx.fillRect(x - hw + 6, y - hh - 3, 10, 4);
    ctx.fillRect(x + hw - 16, y - hh - 3, 10, 4);
    ctx.fillRect(x - hw + 6, y + hh - 1, 10, 4);
    ctx.fillRect(x + hw - 16, y + hh - 1, 10, 4);
    // Van body
    drawVoxel(ctx, x - hw, y - hh, hw * 2, hh * 2, 13, pal.top, pal.front, pal.hi, '#171b21');
    // Camper stripe
    ctx.fillStyle = pal.stripe;
    ctx.fillRect(x - hw + 2, y + hh - 7, hw * 2 - 4, 2);
    // Roof rack & luggage
    ctx.fillStyle = '#252933';
    ctx.fillRect(x - hw + 8, y - hh - 11, hw * 2 - 22, 2);
    ctx.fillRect(x - hw + 8, y + hh - 16, hw * 2 - 22, 2);
    drawVoxel(ctx, x - hw + 12, y - hh - 3, 12, 8, 4, '#6e4c2e', '#402916', '#8f653f');
    // Windshield on right front
    ctx.fillStyle = '#233747';
    ctx.fillRect(x + hw - 11, y - hh - 9, 7, hh * 2 - 6);
    ctx.fillStyle = '#486a85';
    ctx.fillRect(x + hw - 10, y - hh - 8, 2, hh * 2 - 8);
    // Rear door seam & dead headlights
    ctx.fillStyle = '#1d222b';
    ctx.fillRect(x - hw + 1, y - 4, 2, 8);
    ctx.fillStyle = '#6f7785';
    ctx.fillRect(x + hw - 2, y - hh + 3, 2, 4);
    ctx.fillRect(x + hw - 2, y + hh - 7, 2, 4);
  } else if (obs.kind === 'camp_tent') {
    const palettes = [
      { main: '#3f6e49', dark: '#24422a', hi: '#5a9968', trim: '#c7a454' },
      { main: '#8a4c2d', dark: '#522a16', hi: '#b56a45', trim: '#d6c294' },
      { main: '#3c5c7a', dark: '#213547', hi: '#5780a6', trim: '#cf9748' },
    ];
    const pal = palettes[Math.abs(obs.variant ?? 0) % palettes.length];
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(x - 19, y - 7, 38, 17);
    // Tent stakes
    ctx.fillStyle = '#705136';
    ctx.fillRect(x - 20, y - 4, 2, 3);
    ctx.fillRect(x + 18, y - 4, 2, 3);
    ctx.fillRect(x - 20, y + 6, 2, 3);
    ctx.fillRect(x + 18, y + 6, 2, 3);
    // Tent prism + ridge
    drawVoxel(ctx, x - 16, y - 9, 32, 16, 10, pal.main, pal.dark, pal.hi, '#14191f');
    drawVoxel(ctx, x - 11, y - 7, 22, 11, 5, pal.hi, pal.main);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(x - 15, y - 14, 30, 2);
    // Dark zipped doorway flap
    ctx.fillStyle = '#12151c';
    ctx.fillRect(x - 5, y - 1, 10, 8);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(x, y - 1, 1, 8);
  } else if (obs.kind === 'camp_table') {
    const hw = Math.round(obs.halfW ?? 19);
    const hh = Math.round(obs.halfH ?? 10);
    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    ctx.fillRect(x - hw - 2, y - hh + 2, hw * 2 + 4, hh * 2 + 4);
    // Benches
    drawVoxel(ctx, x - hw + 2, y - hh - 4, hw * 2 - 4, 4, 3, '#6e4526', '#3d2412', '#8c5b34');
    drawVoxel(ctx, x - hw + 2, y + hh, hw * 2 - 4, 4, 3, '#6e4526', '#3d2412', '#8c5b34');
    // Table top planks
    drawVoxel(ctx, x - hw, y - hh + 2, hw * 2, hh * 2 - 4, 6, '#8c5932', '#523118', '#ab7144');
    ctx.fillStyle = '#472a14';
    ctx.fillRect(x - hw + 1, y - 5, hw * 2 - 2, 1);
  } else if (obs.kind === 'camp_cooler') {
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(x - 9, y - 4, 18, 9);
    const isRed = (obs.variant ?? 0) % 2 === 1;
    drawVoxel(
      ctx,
      x - 8,
      y - 5,
      16,
      9,
      6,
      isRed ? '#a83c32' : '#35668c',
      isRed ? '#6b231d' : '#1f3e57',
      '#d4dce6'
    );
    ctx.fillStyle = '#cfd8e3';
    ctx.fillRect(x - 7, y - 11, 14, 3);
  } else if (obs.kind === 'dlc_cabin_wall') {
    // Collision footprint only; visual facade is drawn by drawDlc1CabinExterior
  } else if (obs.kind === 'dlc3_car') {
    drawDlc3TrafficCar(
      ctx,
      {
        id: obs.variant ?? 1,
        x,
        y,
        width: (obs.halfW ?? 34) * 2,
        height: (obs.halfH ?? 15) * 2,
        angle: obs.angle ?? 0,
        variant: (obs.variant ?? 0) % 3,
        colorVariant: (obs.variant ?? 0) % 6,
        segment: 'forest_edge',
        state: 'intact',
        hp: 5,
        maxHp: 5,
        hitFlash: 0,
        hasAlarm: false,
        alarmActiveTimer: 0,
        alarmSide: 'right',
        hasPresent: false,
        presentColor: 0,
        lootKind: 'inhaler',
        lootProgress: 0,
        burnTimer: 0,
        maxBurnTimer: 3.5,
        isStarterCar: false,
      },
      0,
      false
    );
  } else if (obs.kind === 'dlc3_lamp') {
    drawDlc3StreetLamp(
      ctx,
      { x, y, lit: true, flickerSeed: (obs.variant ?? 0) * 1.37 },
      0,
      true
    );
  } else if (obs.kind === 'dlc3_border_sign') {
    drawDlc3BorderSign(ctx, x, y);
  } else if (obs.kind === 'dlc3_statue') {
    drawDlc3JessicaStatue(ctx, x, y, x - 56, y + 16, true, 0, true);
  }

  if (hasGenericRotation) {
    ctx.restore();
  }
}

export function drawDlc1Statue(
  ctx: CanvasRenderingContext2D,
  statue: Dlc1StatueState,
  time: number
) {
  const rx = Math.round(statue.x);
  const ry = Math.round(statue.y);
  const pulse = Math.sin(time * 4.2 + statue.id * 1.7) * 4;

  ctx.save();

  // Safe light aura circle on the forest ground
  ctx.beginPath();
  ctx.arc(rx, ry, statue.lightRadius, 0, Math.PI * 2);
  ctx.fillStyle =
    statue.pose === 'pointing'
      ? 'rgba(182, 206, 232, 0.09)'
      : 'rgba(218, 224, 198, 0.08)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle =
    statue.pose === 'pointing'
      ? 'rgba(170, 205, 240, 0.24)'
      : 'rgba(148, 190, 140, 0.20)';
  ctx.stroke();
  ctx.setLineDash([]);

  // Soft pale sanctuary glow at pedestal
  const sanctuaryGlowR = Math.max(24, Math.min(44, Math.round(statue.lightRadius * 0.56))) + pulse * 0.5;
  ctx.beginPath();
  ctx.arc(rx, ry - 4, sanctuaryGlowR, 0, Math.PI * 2);
  ctx.fillStyle =
    statue.pose === 'lantern_man'
      ? 'rgba(255, 218, 138, 0.22)'
      : statue.pose === 'pointing'
        ? 'rgba(255, 224, 150, 0.22)'
        : 'rgba(220, 232, 210, 0.18)';
  ctx.fill();

  // Mossy roots around pedestal base (hints at root hazard)
  ctx.fillStyle = '#2d4d2c';
  ctx.fillRect(rx - 18, ry - 2, 6, 4);
  ctx.fillRect(rx + 12, ry - 1, 6, 4);
  ctx.fillRect(rx - 8, ry + 5, 16, 3);

  // Pedestal base
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.fillRect(rx - 16, ry - 2, 32, 11);
  drawVoxel(ctx, rx - 14, ry - 5, 28, 11, 5, '#58606e', '#323740', '#798496', '#1e2126');
  drawVoxel(ctx, rx - 11, ry - 8, 22, 9, 4, '#6a7485', '#3e4452', '#8c97ab');

  // Moss accents on pedestal
  ctx.fillStyle = '#406e3e';
  ctx.fillRect(rx - 12, ry - 11, 5, 2);
  ctx.fillRect(rx + 7, ry - 7, 4, 3);

  if (statue.pose === 'couple_fire') {
    // Cold stone campfire ring between two huddled statues
    drawVoxel(ctx, rx - 4, ry - 9, 8, 5, 2, '#484f5c', '#2b3038');
    // Left figure
    drawVoxel(ctx, rx - 10, ry - 21, 7, 6, 9, '#838da1', '#4d5566', '#adb8cc');
    drawVoxel(ctx, rx - 9, ry - 27, 6, 5, 6, '#939eb3', '#596275', '#bdc8db');
    // Right figure leaning close
    drawVoxel(ctx, rx + 3, ry - 20, 7, 6, 8, '#7a8496', '#464e5e', '#a4b0c4');
    drawVoxel(ctx, rx + 4, ry - 26, 6, 5, 6, '#8d97ab', '#535c6e', '#b7c2d6');
  } else if (statue.pose === 'lantern_man') {
    // Standing figure raising a stone lantern
    drawVoxel(ctx, rx - 4, ry - 14, 3, 4, 7, '#757f91', '#454c59');
    drawVoxel(ctx, rx + 1, ry - 14, 3, 4, 7, '#757f91', '#454c59');
    drawVoxel(ctx, rx - 6, ry - 24, 12, 6, 11, '#8892a6', '#515a6b', '#b0bcd1');
    drawVoxel(ctx, rx - 4, ry - 32, 8, 5, 7, '#99a4ba', '#5d6678', '#c6d1e6');
    // Raised arm + glowing stone lantern
    drawVoxel(ctx, rx + 6, ry - 32, 4, 4, 10, '#8d97ab', '#525b6b');
    drawVoxel(ctx, rx + 7, ry - 39, 5, 4, 5, '#464d59', '#2b3038');
    ctx.fillStyle = '#ffe28a';
    ctx.fillRect(rx + 8, ry - 41, 3, 3);
  } else if (statue.pose === 'van_sitter') {
    // Seated statue leaning against a small travel crate
    drawVoxel(ctx, rx - 10, ry - 14, 8, 6, 7, '#646e80', '#3d4452', '#828da1');
    drawVoxel(ctx, rx - 1, ry - 16, 10, 6, 7, '#808a9e', '#4c5463', '#a6b2c7');
    drawVoxel(ctx, rx + 1, ry - 23, 8, 5, 7, '#8f99ad', '#565f70', '#b8c3d9');
    drawVoxel(ctx, rx + 2, ry - 30, 7, 5, 6, '#9ca7bd', '#60697d', '#c7d2e8');
  } else if (statue.pose === 'can_holder') {
    // Camper kneeling/holding a tin can with both hands
    drawVoxel(ctx, rx - 5, ry - 17, 10, 6, 9, '#838da1', '#4e5666', '#abb6cc');
    drawVoxel(ctx, rx - 4, ry - 25, 8, 5, 7, '#949fb5', '#5a6375', '#bfcbe0');
    drawVoxel(ctx, rx - 7, ry - 20, 4, 4, 6, '#768091', '#474f5c');
    drawVoxel(ctx, rx + 3, ry - 20, 4, 4, 6, '#768091', '#474f5c');
    // Tin can held forward
    drawVoxel(ctx, rx - 2, ry - 18, 4, 4, 4, '#b8c4d6', '#727c8f', '#e0eaf7');
  } else {
    // 'pointing' — Sentinel statue holding a glowing lantern in one hand while pointing directly toward the cabin
    drawVoxel(ctx, rx - 5, ry - 15, 4, 4, 8, '#7c8799', '#4a5261');
    drawVoxel(ctx, rx + 1, ry - 15, 4, 4, 8, '#7c8799', '#4a5261');
    drawVoxel(ctx, rx - 6, ry - 27, 12, 7, 13, '#8f99ad', '#545d6e', '#b9c5db');
    drawVoxel(ctx, rx - 4, ry - 35, 8, 5, 8, '#a0abc2', '#616b7d', '#d0dcf2');

    // Raised left hand holding glowing stone lantern
    drawVoxel(ctx, rx - 10, ry - 31, 4, 4, 9, '#8d97ab', '#525b6b');
    drawVoxel(ctx, rx - 12, ry - 38, 6, 4, 5, '#464d59', '#2b3038');
    ctx.fillStyle = '#ffe58f';
    ctx.fillRect(rx - 10, ry - 40, 3, 3);
    ctx.fillStyle = 'rgba(255, 224, 130, 0.35)';
    ctx.fillRect(rx - 13, ry - 43, 9, 9);

    // Outstretched directional pointing arm & hand in top-down space
    const ang = statue.pointingAngle;
    ctx.save();
    ctx.translate(rx, ry - 26);
    ctx.rotate(ang);
    ctx.fillStyle = '#363d4a';
    ctx.fillRect(2, -3, 18, 6);
    ctx.fillStyle = '#9aa5ba';
    ctx.fillRect(2, -3, 17, 4);
    ctx.fillStyle = '#d5e3f7';
    ctx.fillRect(15, -2, 6, 3);
    ctx.restore();
  }

  ctx.restore();
}

export function drawDlc1CabinExterior(
  ctx: CanvasRenderingContext2D,
  cabin: Dlc1CabinExteriorState,
  time: number
) {
  const cx = Math.round(cabin.x);
  const cy = Math.round(cabin.y);
  const hw = Math.round(cabin.wallHalfW);
  const hh = Math.round(cabin.wallHalfH);
  const dx = Math.round(cabin.doorX);
  const dy = Math.round(cabin.doorY);
  const isDoorOpen = cabin.doorState === 'open' || cabin.doorState === 'opening';
  const dirY = cabin.side === 'bottom' ? -1 : 1;
  const frontY = cabin.side === 'bottom' ? cy - hh : cy + hh;

  ctx.save();

  // Soft ambient ground shadow around the whole cabin footprint
  ctx.fillStyle = 'rgba(0,0,0,0.46)';
  ctx.fillRect(cx - hw - 8, cy - hh + 3, hw * 2 + 16, hh * 2 + 12);
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.fillRect(cx - hw - 12, cy - hh + 6, hw * 2 + 24, hh * 2 + 14);

  // Warm interior spill beam when the cabin door opens
  if (isDoorOpen) {
    const openScale = cabin.doorState === 'open' ? 1 : Math.max(0.25, cabin.doorOpenProgress);
    const flicker = 0.85 + Math.sin(time * 11.5) * 0.09;
    const grad = ctx.createLinearGradient(dx, dy, dx, dy + 62 * dirY * openScale);
    grad.addColorStop(0, `rgba(255, 206, 112, ${(0.38 * openScale * flicker).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 168, 72, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(dx - 11, dy);
    ctx.lineTo(dx + 11, dy);
    ctx.lineTo(dx + 38 * openScale, dy + 62 * dirY * openScale);
    ctx.lineTo(dx - 38 * openScale, dy + 62 * dirY * openScale);
    ctx.closePath();
    ctx.fill();
  }

  // Timber porch deck with plank seams & front stone/wood steps
  const deckW = 54;
  const deckX = dx - Math.floor(deckW / 2);
  const porchY = cabin.side === 'bottom' ? cy - hh - 10 : cy + hh - 1;
  drawVoxel(ctx, deckX, porchY, deckW, 12, 4, '#6e472b', '#3a2313', '#8c5d39', '#1e120a');
  ctx.fillStyle = '#4a2e1a';
  for (let px = deckX + 6; px < deckX + deckW - 4; px += 6) {
    ctx.fillRect(px, porchY, 1, 12);
  }
  // Porch steps
  const stepY = cabin.side === 'bottom' ? porchY - 6 : porchY + 12;
  drawVoxel(ctx, dx - 14, stepY, 28, 6, 2, '#5c3c24', '#2f1c0f', '#7d5434', '#1a0f08');
  ctx.fillStyle = '#472d1b';
  ctx.fillRect(dx - 14, stepY + 3, 28, 1);
  // Subtle porch side railing stubs
  ctx.fillStyle = '#24160c';
  ctx.fillRect(deckX + 1, porchY - 6, 4, 8);
  ctx.fillRect(deckX + deckW - 5, porchY - 6, 4, 8);
  ctx.fillStyle = '#855836';
  ctx.fillRect(deckX + 2, porchY - 5, 2, 6);
  ctx.fillRect(deckX + deckW - 4, porchY - 5, 2, 6);

  // Main cabin body box (clean dark ink outline)
  const wallLeft = cx - hw;
  const wallTop = cy - hh + 4;
  const wallW = hw * 2;
  const wallH = hh * 2 - 4;
  const wallExtrude = 22;
  drawVoxel(ctx, wallLeft, wallTop, wallW, wallH, wallExtrude, '#6e4b32', '#3f2818', '#8c6244', '#1c110a');

  // Stone foundation masonry band along the base of the front wall
  const facadeTop = frontY - wallExtrude + 2;
  const baseBandY = frontY - 4;
  ctx.fillStyle = '#202229';
  ctx.fillRect(wallLeft - 1, baseBandY, wallW + 2, 6);
  const stoneColors = ['#666b75', '#525761', '#787e8a', '#484d57'];
  for (let sx = 0; sx < wallW - 2; sx += 8) {
    const sw = Math.min(7, wallW - sx - 1);
    ctx.fillStyle = stoneColors[(sx / 8) % stoneColors.length];
    ctx.fillRect(wallLeft + 1 + sx, baseBandY + 1, sw, 4);
    ctx.fillStyle = '#8e95a3';
    ctx.fillRect(wallLeft + 1 + sx, baseBandY + 1, sw, 1);
  }

  // Horizontal notched timber logs across the front facade
  const logStep = 4;
  const logRows = Math.floor((baseBandY - facadeTop) / logStep);
  for (let r = 0; r < logRows; r++) {
    const ly = facadeTop + r * logStep;
    const alt = r % 2 === 0;
    // Log main body
    ctx.fillStyle = alt ? '#7d5438' : '#6f482e';
    ctx.fillRect(wallLeft + 1, ly, wallW - 2, logStep - 1);
    // Top highlight bevel & subtle grain streak
    ctx.fillStyle = alt ? '#996a48' : '#8a5d3d';
    ctx.fillRect(wallLeft + 1, ly, wallW - 2, 1);
    ctx.fillStyle = '#5e3c25';
    ctx.fillRect(wallLeft + 12 + ((r * 17) % Math.max(12, wallW - 36)), ly + 1, 14, 1);
    // Dark seam between logs
    ctx.fillStyle = '#331f12';
    ctx.fillRect(wallLeft + 1, ly + logStep - 1, wallW - 2, 1);
    // Alternating corner notch log-ends sticking subtly out
    const notchLen = alt ? 4 : 3;
    ctx.fillStyle = '#21140b';
    ctx.fillRect(wallLeft - notchLen, ly, notchLen, logStep);
    ctx.fillRect(wallLeft + wallW, ly, notchLen, logStep);
    ctx.fillStyle = '#9c6e4b';
    ctx.fillRect(wallLeft - notchLen + 1, ly + 1, notchLen - 1, logStep - 2);
    ctx.fillRect(wallLeft + wallW, ly + 1, notchLen - 1, logStep - 2);
    // End-grain ring dot
    ctx.fillStyle = '#4f311c';
    ctx.fillRect(wallLeft - 2, ly + 1, 1, 1);
    ctx.fillRect(wallLeft + wallW + 1, ly + 1, 1, 1);
  }

  // Heavy dark corner vertical trims for crisp comic framing
  ctx.fillStyle = '#2e1d12';
  ctx.fillRect(wallLeft, facadeTop, 3, baseBandY - facadeTop);
  ctx.fillRect(wallLeft + wallW - 3, facadeTop, 3, baseBandY - facadeTop);

  // Textured stone & brick chimney rising behind the right roof slope
  const chimneyX = cx + hw - 22;
  const chimneyBaseY = cy - hh - 14;
  drawVoxel(ctx, chimneyX, chimneyBaseY, 13, 10, 26, '#5c606b', '#353840', '#7e8494', '#181a20');
  // Mortar courses on chimney front
  for (let by = chimneyBaseY - 22; by < chimneyBaseY + 6; by += 4) {
    ctx.fillStyle = '#2e3038';
    ctx.fillRect(chimneyX + 1, by, 11, 1);
    const offset = ((by / 4) % 2) * 4;
    ctx.fillRect(chimneyX + 4 + offset, by - 3, 1, 3);
  }
  // Chimney stone crown cap
  ctx.fillStyle = '#1b1d24';
  ctx.fillRect(chimneyX - 2, chimneyBaseY - 28, 17, 5);
  ctx.fillStyle = '#8b92a3';
  ctx.fillRect(chimneyX - 1, chimneyBaseY - 27, 15, 3);
  // Subtle curling smoke wisps rising from the chimney
  for (let s = 0; s < 3; s++) {
    const phase = (time * 0.55 + s * 0.34) % 1;
    const smokeX = chimneyX + 5 + Math.sin(time * 1.9 + s * 2.1) * 4 + phase * 6;
    const smokeY = chimneyBaseY - 30 - phase * 22;
    const size = Math.round(4 + phase * 5);
    const alpha = Math.max(0, (1 - phase) * (cabin.overgrown ? 0.32 : 0.44));
    ctx.fillStyle = `rgba(210, 214, 224, ${alpha.toFixed(3)})`;
    ctx.fillRect(Math.round(smokeX - size / 2), Math.round(smokeY - size / 2), size, Math.max(3, size - 1));
  }

  // Pitched A-frame gable roof with layered cedar/crimson shingles & deep eaves
  const wallTopY = cy - hh - 16;
  const roofPeakH = 30;
  const eaveHalfW = hw + 9;
  // Cast shadow beneath eaves onto front facade
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(wallLeft - 1, wallTopY + 1, wallW + 2, 5);

  // Outer dark silhouette outline of roof
  ctx.fillStyle = '#1a0f0e';
  ctx.beginPath();
  ctx.moveTo(cx - eaveHalfW - 3, wallTopY + 3);
  ctx.lineTo(cx, wallTopY - roofPeakH - 3);
  ctx.lineTo(cx + eaveHalfW + 3, wallTopY + 3);
  ctx.closePath();
  ctx.fill();

  // Left roof slope (warm sunlit cedar-red)
  ctx.fillStyle = '#783227';
  ctx.beginPath();
  ctx.moveTo(cx - eaveHalfW, wallTopY + 1);
  ctx.lineTo(cx, wallTopY - roofPeakH);
  ctx.lineTo(cx, wallTopY + 1);
  ctx.closePath();
  ctx.fill();

  // Right roof slope (cool shaded timber-red)
  ctx.fillStyle = '#57211a';
  ctx.beginPath();
  ctx.moveTo(cx, wallTopY - roofPeakH);
  ctx.lineTo(cx + eaveHalfW, wallTopY + 1);
  ctx.lineTo(cx, wallTopY + 1);
  ctx.closePath();
  ctx.fill();

  // Layered shingle rows clipped neatly inside the roof triangle
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - eaveHalfW + 1, wallTopY);
  ctx.lineTo(cx, wallTopY - roofPeakH + 1);
  ctx.lineTo(cx + eaveHalfW - 1, wallTopY);
  ctx.closePath();
  ctx.clip();
  for (let sy = wallTopY - roofPeakH + 4; sy <= wallTopY; sy += 4) {
    const isAlt = Math.floor((sy - wallTopY) / 4) % 2 === 0;
    ctx.fillStyle = 'rgba(28, 12, 10, 0.45)';
    ctx.fillRect(cx - eaveHalfW, sy, eaveHalfW * 2, 1);
    // Individual shingle stagger ticks
    const step = 7;
    const shift = isAlt ? 0 : 3;
    for (let sx = cx - eaveHalfW + shift; sx < cx + eaveHalfW; sx += step) {
      ctx.fillStyle = sx < cx ? 'rgba(235, 138, 108, 0.16)' : 'rgba(255, 210, 190, 0.06)';
      ctx.fillRect(sx, sy - 3, 5, 1);
      ctx.fillStyle = 'rgba(24, 10, 9, 0.35)';
      ctx.fillRect(sx + 5, sy - 3, 1, 3);
    }
  }
  ctx.restore();

  // Warm wooden triangular gable inset under thick rafters
  ctx.fillStyle = '#29170f';
  ctx.beginPath();
  ctx.moveTo(cx - hw + 4, wallTopY + 1);
  ctx.lineTo(cx, wallTopY - roofPeakH + 7);
  ctx.lineTo(cx + hw - 4, wallTopY + 1);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#69452c';
  ctx.beginPath();
  ctx.moveTo(cx - hw + 7, wallTopY + 1);
  ctx.lineTo(cx, wallTopY - roofPeakH + 10);
  ctx.lineTo(cx + hw - 7, wallTopY + 1);
  ctx.closePath();
  ctx.fill();
  // Vertical gable board seams
  ctx.fillStyle = '#472c1a';
  for (let gx = -hw + 14; gx <= hw - 14; gx += 7) {
    const ratio = 1 - Math.abs(gx) / (hw - 6);
    if (ratio <= 0.15) continue;
    const topGable = Math.round(wallTopY - (roofPeakH - 11) * ratio);
    ctx.fillRect(cx + gx, topGable, 1, wallTopY - topGable + 1);
  }
  // Louvered attic gable window with warm faint amber glow
  const atticY = wallTopY - 13;
  ctx.fillStyle = '#1f140d';
  ctx.fillRect(cx - 6, atticY, 12, 9);
  ctx.fillStyle = isDoorOpen || cabin.overgrown ? '#d69744' : '#313847';
  ctx.fillRect(cx - 4, atticY + 2, 8, 5);
  ctx.fillStyle = '#5c3c24';
  ctx.fillRect(cx - 4, atticY + 4, 8, 1);

  // Heavy angled eave fascia beams & ridge beam cap
  ctx.strokeStyle = '#381914';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - eaveHalfW, wallTopY + 1);
  ctx.lineTo(cx, wallTopY - roofPeakH);
  ctx.lineTo(cx + eaveHalfW, wallTopY + 1);
  ctx.stroke();
  ctx.strokeStyle = '#a35141';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - eaveHalfW + 1, wallTopY);
  ctx.lineTo(cx, wallTopY - roofPeakH + 1);
  ctx.stroke();
  // Horizontal bottom fascia trim
  ctx.fillStyle = '#291511';
  ctx.fillRect(cx - eaveHalfW - 1, wallTopY, eaveHalfW * 2 + 2, 3);
  ctx.fillStyle = '#8c4435';
  ctx.fillRect(cx - eaveHalfW, wallTopY, eaveHalfW, 1);
  // Roof ridge metal/wood finial cap
  ctx.fillStyle = '#241410';
  ctx.fillRect(cx - 4, wallTopY - roofPeakH - 3, 8, 4);
  ctx.fillStyle = '#b86853';
  ctx.fillRect(cx - 3, wallTopY - roofPeakH - 2, 6, 2);

  // Pennant flag on slender pole at the roof ridge
  const flagWave = Math.round(Math.sin(time * 5.2) * 1.6);
  const poleX = cx - 1;
  const poleTopY = wallTopY - roofPeakH - 20;
  ctx.fillStyle = '#21160e';
  ctx.fillRect(poleX - 1, poleTopY, 3, 19);
  ctx.fillStyle = '#d9cbb0';
  ctx.fillRect(poleX, poleTopY + 1, 1, 17);
  ctx.fillStyle = '#ffe082';
  ctx.fillRect(poleX - 1, poleTopY - 1, 3, 2);
  ctx.fillStyle = '#d94534';
  ctx.fillRect(poleX + 2, poleTopY + 1, 9, 6);
  ctx.fillRect(poleX + 11, poleTopY + 2 + flagWave, 6, 4);
  ctx.fillStyle = '#a82c1f';
  ctx.fillRect(poleX + 2, poleTopY + 5, 9, 2);
  ctx.fillStyle = '#ffe082';
  ctx.fillRect(poleX + 4, poleTopY + 2, 3, 2);

  // Shuttered mullioned cabin windows with sills
  const winOffsets = [-hw + 12, hw - 28];
  winOffsets.forEach((wxOffset, wIdx) => {
    const wx = cx + wxOffset;
    const wy = cabin.side === 'bottom' ? cy - hh - 11 : cy + hh - 16;
    const isEpilogueLit = Boolean(cabin.overgrown && wIdx === (cabin.litWindowIndex ?? 0));
    const isWarm = isEpilogueLit || isDoorOpen;
    // Wooden shutters on both sides
    ctx.fillStyle = '#24140d';
    ctx.fillRect(wx - 4, wy, 4, 12);
    ctx.fillRect(wx + 16, wy, 4, 12);
    ctx.fillStyle = '#4f3526';
    ctx.fillRect(wx - 3, wy + 1, 2, 10);
    ctx.fillRect(wx + 17, wy + 1, 2, 10);
    // Outer frame
    ctx.fillStyle = '#1d120b';
    ctx.fillRect(wx, wy, 16, 12);
    // Window glass
    if (isEpilogueLit) {
      const glow = 0.88 + Math.sin(time * 7) * 0.08;
      ctx.fillStyle = `rgba(255, 206, 104, ${glow.toFixed(2)})`;
      ctx.fillRect(wx + 1, wy + 1, 14, 10);
      ctx.fillStyle = '#fff3c4';
      ctx.fillRect(wx + 3, wy + 3, 10, 6);
      // Warm light spill below window
      ctx.fillStyle = 'rgba(255, 198, 92, 0.24)';
      ctx.fillRect(wx - 5, wy + 12, 26, 18);
    } else if (isWarm) {
      ctx.fillStyle = '#c4833d';
      ctx.fillRect(wx + 1, wy + 1, 14, 10);
      ctx.fillStyle = '#f2be6b';
      ctx.fillRect(wx + 2, wy + 2, 12, 4);
    } else {
      ctx.fillStyle = '#232b3a';
      ctx.fillRect(wx + 1, wy + 1, 14, 10);
      ctx.fillStyle = '#364359';
      ctx.fillRect(wx + 2, wy + 2, 5, 3);
    }
    // Cross muntins
    ctx.fillStyle = '#3b2416';
    ctx.fillRect(wx + 7, wy + 1, 2, 10);
    ctx.fillRect(wx + 1, wy + 5, 14, 2);
    // Boarded plank across dim locked windows
    if (!isEpilogueLit && !isDoorOpen) {
      ctx.save();
      ctx.fillStyle = '#754e30';
      ctx.fillRect(wx - 2, wy + 4, 20, 3);
      ctx.fillStyle = '#996a46';
      ctx.fillRect(wx - 2, wy + 4, 20, 1);
      ctx.fillStyle = '#1f130a';
      ctx.fillRect(wx + 1, wy + 5, 1, 1);
      ctx.fillRect(wx + 14, wy + 5, 1, 1);
      ctx.restore();
    }
    // Projecting window sill
    ctx.fillStyle = '#1f130b';
    ctx.fillRect(wx - 2, wy + 12, 20, 3);
    ctx.fillStyle = '#966b48';
    ctx.fillRect(wx - 1, wy + 12, 18, 1);
  });

  // Heavy framed cabin doorway with iron strap hinges & brass knob
  const doorFrameX = dx - 11;
  const doorFrameY = cabin.side === 'bottom' ? cy - hh - 13 : cy + hh - 20;
  // Lintelled header & thick trim frame
  ctx.fillStyle = '#1a100a';
  ctx.fillRect(doorFrameX - 3, doorFrameY - 4, 28, 24);
  ctx.fillStyle = '#785134';
  ctx.fillRect(doorFrameX - 2, doorFrameY - 3, 26, 2);
  if (isDoorOpen) {
    ctx.fillStyle = '#ffcb66';
    ctx.fillRect(doorFrameX, doorFrameY, 22, 20);
    ctx.fillStyle = '#fff0bf';
    ctx.fillRect(doorFrameX + 4, doorFrameY + 2, 14, 16);
    // Swung open heavy plank door leaf
    ctx.fillStyle = '#1e120a';
    ctx.fillRect(doorFrameX - 8, doorFrameY + 1, 8, 21);
    ctx.fillStyle = '#5c3820';
    ctx.fillRect(doorFrameX - 7, doorFrameY + 2, 6, 19);
    ctx.fillStyle = '#361f10';
    ctx.fillRect(doorFrameX - 7, doorFrameY + 6, 6, 1);
    ctx.fillRect(doorFrameX - 7, doorFrameY + 15, 6, 1);
  } else {
    ctx.fillStyle = '#59361e';
    ctx.fillRect(doorFrameX, doorFrameY, 22, 20);
    // Recessed plank grooves
    ctx.fillStyle = '#382010';
    ctx.fillRect(doorFrameX + 5, doorFrameY + 1, 1, 18);
    ctx.fillRect(doorFrameX + 11, doorFrameY + 1, 1, 18);
    ctx.fillRect(doorFrameX + 16, doorFrameY + 1, 1, 18);
    // Diagonal Z-brace highlight
    ctx.fillStyle = '#6e4528';
    ctx.fillRect(doorFrameX + 1, doorFrameY + 1, 20, 2);
    ctx.fillRect(doorFrameX + 1, doorFrameY + 17, 20, 2);
    // Iron strap hinges
    ctx.fillStyle = '#262930';
    ctx.fillRect(doorFrameX, doorFrameY + 4, 7, 2);
    ctx.fillRect(doorFrameX, doorFrameY + 14, 7, 2);
    // Brass door knob & lock plate
    ctx.fillStyle = '#241a0d';
    ctx.fillRect(doorFrameX + 16, doorFrameY + 8, 4, 5);
    ctx.fillStyle = '#d9ae52';
    ctx.fillRect(doorFrameX + 17, doorFrameY + 9, 2, 2);
  }

  // Warm flickering porch lantern hanging next to the door
  const lanternX = dx + 16;
  const lanternY = doorFrameY + 4;
  const lanternFlicker = 0.8 + Math.sin(time * 9.3) * 0.14;
  ctx.fillStyle = '#1f1612';
  ctx.fillRect(lanternX - 1, lanternY - 3, 5, 3);
  ctx.fillRect(lanternX, lanternY, 3, 5);
  ctx.fillStyle = `rgba(255, 202, 92, ${lanternFlicker.toFixed(2)})`;
  ctx.fillRect(lanternX + 1, lanternY + 1, 1, 3);
  ctx.fillStyle = `rgba(255, 194, 88, ${(0.22 * lanternFlicker).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(lanternX + 1.5, lanternY + 2.5, 10, 0, Math.PI * 2);
  ctx.fill();

  // Richer moss cushions, creeping ivy & roots when overgrown at dawn (Act 3 Epilogue)
  if (cabin.overgrown) {
    ctx.fillStyle = '#264d2a';
    ctx.fillRect(cx - hw + 2, wallTopY - 6, 28, 6);
    ctx.fillRect(cx + 3, wallTopY - 10, 30, 6);
    ctx.fillRect(cx - 15, wallTopY - roofPeakH + 9, 26, 6);
    ctx.fillStyle = '#478048';
    ctx.fillRect(cx - hw + 6, wallTopY - 5, 18, 3);
    ctx.fillRect(cx + 8, wallTopY - 9, 20, 3);
    ctx.fillRect(cx - hw + 9, cy + hh - 10, 16, 4);
    ctx.fillStyle = '#62a358';
    ctx.fillRect(cx - hw + 10, wallTopY - 5, 8, 1);
    ctx.fillRect(cx + 12, wallTopY - 9, 10, 1);

    // Chimney ivy
    ctx.fillStyle = '#2c5930';
    ctx.fillRect(chimneyX + 2, chimneyBaseY - 16, 6, 16);
    ctx.fillStyle = '#4e8a4c';
    ctx.fillRect(chimneyX + 4, chimneyBaseY - 13, 4, 9);

    // Hanging facade & porch vines
    ctx.fillStyle = '#244726';
    ctx.fillRect(cx - hw + 3, facadeTop, 4, 24);
    ctx.fillRect(cx + hw - 9, facadeTop, 5, 24);
    ctx.fillRect(cx - 16, frontY - 6, 5, 17);
    ctx.fillRect(cx + 19, frontY - 8, 4, 15);
    ctx.fillStyle = '#478046';
    ctx.fillRect(cx - hw + 4, facadeTop + 3, 2, 17);
    ctx.fillRect(cx + hw - 8, facadeTop + 3, 3, 15);
    ctx.fillRect(cx - 15, frontY - 4, 3, 11);
    // Creeping roots near porch steps
    ctx.fillStyle = '#382518';
    ctx.fillRect(dx - 24, dy - 3, 12, 4);
    ctx.fillRect(dx + 14, dy - 2, 14, 4);
    ctx.fillStyle = '#4f8c4a';
    ctx.fillRect(dx - 20, dy - 5, 7, 3);
    ctx.fillRect(dx + 17, dy - 4, 8, 3);
  }

  ctx.restore();
}

export function drawPlayerRootVines(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number
) {
  const meter = player.rootMeter ?? 0;
  const rooted = (player.rootedTimer ?? 0) > 0;
  if (!player.alive || (meter < 28 && !rooted)) return;
  const rx = Math.round(player.x);
  const ry = Math.round(player.y);
  const intensity = rooted ? 1 : Math.min(1, (meter - 28) / 72);

  ctx.save();
  ctx.fillStyle = rooted ? '#3c6e38' : '#33572f';
  const spread = Math.round(6 + intensity * 7);
  ctx.fillRect(rx - spread, ry + 1, spread * 2, 2);
  ctx.fillStyle = '#4e3522';
  ctx.fillRect(rx - 7, ry - 1, 3, Math.round(3 + intensity * 4));
  ctx.fillRect(rx + 4, ry - 1, 3, Math.round(3 + intensity * 4));
  if (intensity > 0.45) {
    const sway = Math.round(Math.sin(time * 9 + player.id) * 1);
    ctx.fillStyle = '#4d8a47';
    ctx.fillRect(rx - 9 + sway, ry - 6, 2, 5);
    ctx.fillRect(rx + 7 - sway, ry - 6, 2, 5);
  }
  if (rooted) {
    ctx.fillStyle = '#6ec466';
    ctx.fillRect(rx - 8, ry - 9, 16, 2);
    ctx.fillStyle = '#2a1a10';
    ctx.fillRect(rx - 6, ry - 4, 12, 3);
  }
  ctx.restore();
}

export function buildDlc1CabinInteriorGroundCanvas(
  width: number,
  height: number,
  seed = 1
): HTMLCanvasElement {
  const base = buildBaseTerrainCanvas(width, height, seed, -9999, -9999);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(base, 0, 0);

  // Dark forest shadow rim around outside cabin perimeter
  const wallLeft = 78;
  const wallRight = width - 78;
  const wallTop = 60;
  const wallBottom = height - 60;
  ctx.fillStyle = 'rgba(2, 4, 6, 0.36)';
  ctx.fillRect(0, 0, width, wallTop);
  ctx.fillRect(0, wallBottom, width, height - wallBottom);
  ctx.fillRect(0, wallTop, wallLeft, wallBottom - wallTop);
  ctx.fillRect(wallRight, wallTop, width - wallRight, wallBottom - wallTop);

  // Interior hardwood floorboards
  const plankColors = ['#4a3121', '#543826', '#432c1d', '#5c3e2b'];
  const plankH = 14;
  for (let py = wallTop + 8; py < wallBottom - 8; py += plankH) {
    const rowIdx = Math.floor((py - wallTop) / plankH);
    const colOffset = (rowIdx % 2) * 32;
    for (let px = wallLeft + 8 - colOffset; px < wallRight - 8; px += 64) {
      const startX = Math.max(wallLeft + 8, px);
      const endX = Math.min(wallRight - 8, px + 64);
      const w = endX - startX;
      if (w <= 0) continue;
      const n = hash2d(rowIdx, Math.floor(px / 64), seed + 77);
      const col = plankColors[Math.floor(n * plankColors.length) % plankColors.length];
      ctx.fillStyle = col;
      ctx.fillRect(startX, py, w, Math.min(plankH - 1, wallBottom - 8 - py));
      // Subtle seam highlight & dark joint
      ctx.fillStyle = '#2d1c12';
      ctx.fillRect(startX, py + plankH - 2, w, 2);
      if (px >= wallLeft + 8) {
        ctx.fillRect(px, py, 2, plankH);
      }
    }
  }

  // Stone hearth apron below fireplace (center-north)
  ctx.fillStyle = '#3b414d';
  ctx.fillRect(436, 76, 88, 52);
  ctx.fillStyle = '#505868';
  ctx.fillRect(442, 82, 76, 40);
  ctx.fillStyle = '#292e38';
  for (let hx = 446; hx < 512; hx += 16) {
    ctx.fillRect(hx, 82, 2, 40);
  }

  // Woven holiday rug under center dining table
  ctx.fillStyle = '#5e2329';
  ctx.fillRect(390, 214, 180, 120);
  ctx.fillStyle = '#7d3138';
  ctx.fillRect(398, 222, 164, 104);
  ctx.fillStyle = '#b58d52';
  ctx.fillRect(404, 228, 152, 92);
  ctx.fillStyle = '#471a20';
  ctx.fillRect(410, 234, 140, 80);

  // Welcome mat near south cabin door
  ctx.fillStyle = '#63472d';
  ctx.fillRect(448, 434, 64, 24);
  ctx.fillStyle = '#856241';
  ctx.fillRect(452, 438, 56, 16);

  return canvas;
}

function drawDlc1PixelClueBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: 'barrier' | 'light',
  time: number,
  urgent = false,
  playerNear = false
) {
  const bob = Math.round(Math.sin(time * 4.5 + x * 0.05) * 1.5);
  const rx = Math.round(x);
  const ry = Math.round(y) + bob;
  const pulse = 0.65 + 0.35 * Math.sin(time * (urgent ? 9 : 4.5));

  ctx.save();
  ctx.fillStyle = 'rgba(10, 13, 20, 0.92)';
  ctx.fillRect(rx - 9, ry - 9, 18, 18);
  ctx.strokeStyle = playerNear
    ? '#9ef0b6'
    : urgent
      ? `rgba(255, 107, 107, ${pulse.toFixed(2)})`
      : `rgba(255, 207, 112, ${pulse.toFixed(2)})`;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(rx - 8.5, ry - 8.5, 17, 17);

  if (kind === 'barrier') {
    // Wooden plank + steel hammer pixel icon
    ctx.fillStyle = '#9c663b';
    ctx.fillRect(rx - 6, ry + 1, 12, 4);
    ctx.fillStyle = '#c9ccd4';
    ctx.fillRect(rx - 4, ry + 2, 1, 2);
    ctx.fillRect(rx + 3, ry + 2, 1, 2);
    // Hammer handle & head striking plank
    ctx.fillStyle = '#c4834b';
    ctx.fillRect(rx - 1, ry - 5, 2, 6);
    ctx.fillStyle = '#d8e0eb';
    ctx.fillRect(rx - 4, ry - 6, 7, 3);
  } else {
    // Match / flame spark pixel icon
    ctx.fillStyle = '#ff6a1a';
    ctx.fillRect(rx - 3, ry - 4, 6, 7);
    ctx.fillStyle = '#ffd466';
    ctx.fillRect(rx - 2, ry - 6, 4, 6);
    ctx.fillStyle = '#fff7d6';
    ctx.fillRect(rx - 1, ry - 3, 2, 3);
    // Wooden base wick
    ctx.fillStyle = '#8a542f';
    ctx.fillRect(rx - 1, ry + 3, 2, 3);
  }

  // When player is within reach, draw compact downward hold-pulse arrow dot above sign
  if (playerNear) {
    const pressOffset = Math.round((Math.sin(time * 8) * 0.5 + 0.5) * 2);
    ctx.fillStyle = '#090b10';
    ctx.fillRect(rx - 4, ry - 15 + pressOffset, 8, 5);
    ctx.fillStyle = '#9ef0b6';
    ctx.fillRect(rx - 3, ry - 14 + pressOffset, 6, 2);
    ctx.fillRect(rx - 1, ry - 12 + pressOffset, 2, 2);
  }
  ctx.restore();
}

export function drawDlc1CabinInteriorWallsAndBarriers(
  ctx: CanvasRenderingContext2D,
  scaffold: Dlc1Ato23ScaffoldState,
  time: number,
  showIntroClues = false,
  nearPlayerBarrierIds?: Set<string>
) {
  ctx.save();
  const topY = 68;
  const botY = 472;
  const leftX = 84;
  const rightX = 876;

  // Solid cabin timber wall segments around the 5 barrier gaps
  const wallSegments: Array<[number, number, number, number]> = [
    // Top wall (gaps at x=260, x=700 +/- 28)
    [76, topY - 10, 156, 20],
    [288, topY - 10, 384, 20],
    [728, topY - 10, 156, 20],
    // Bottom wall (gap at x=480 +/- 28)
    [76, botY - 10, 376, 20],
    [508, botY - 10, 376, 20],
    // Left wall (gap at y=270 +/- 28)
    [leftX - 10, 62, 20, 180],
    [leftX - 10, 298, 20, 180],
    // Right wall (gap at y=270 +/- 28)
    [rightX - 10, 62, 20, 180],
    [rightX - 10, 298, 20, 180],
  ];

  for (const [wx, wy, ww, wh] of wallSegments) {
    drawVoxel(ctx, wx, wy + 6, ww, wh, 12, '#5c3c27', '#2e1d12', '#734d34', '#1a0f09');
  }

  // Draw the 5 barrier nodes (windows + south door)
  for (const b of scaffold.cabinBarriers) {
    const bx = Math.round(b.x);
    const by = Math.round(b.y);
    const isHoriz = b.side === 'top' || b.side === 'bottom';
    const ratio = Math.max(0, Math.min(1, b.integrity / Math.max(1, b.maxIntegrity)));

    if (isHoriz) {
      // Frame jambs
      ctx.fillStyle = '#21140d';
      ctx.fillRect(bx - 30, by - 11, 60, 22);
      ctx.fillStyle = b.kind === 'door' ? '#4f321e' : '#323f52';
      ctx.fillRect(bx - 26, by - 8, 52, 16);

      if (b.state === 'broken') {
        // Shattered open gap with splintered plank stubs
        ctx.fillStyle = '#12151c';
        ctx.fillRect(bx - 24, by - 7, 48, 14);
        ctx.fillStyle = '#855836';
        ctx.fillRect(bx - 24, by - 4, 8, 3);
        ctx.fillRect(bx + 15, by + 1, 9, 3);
        const pulse = 0.25 + Math.sin(time * 8) * 0.12;
        ctx.fillStyle = `rgba(255, 76, 66, ${pulse.toFixed(2)})`;
        ctx.fillRect(bx - 24, by - 7, 48, 14);
      } else {
        // Intact or damaged wooden planks across window/door
        ctx.fillStyle = b.kind === 'door' ? '#6e4529' : '#855836';
        ctx.fillRect(bx - 25, by - 6, 50, 5);
        ctx.fillRect(bx - 25, by + 1, 50, 5);
        if (b.state === 'damaged') {
          ctx.fillStyle = '#26170d';
          ctx.fillRect(bx - 6, by - 6, 4, 5);
          ctx.fillRect(bx + 7, by + 1, 5, 5);
        }
        // Nails
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(bx - 22, by - 4, 2, 2);
        ctx.fillRect(bx + 20, by - 4, 2, 2);
        ctx.fillRect(bx - 22, by + 2, 2, 2);
        ctx.fillRect(bx + 20, by + 2, 2, 2);
      }
    } else {
      ctx.fillStyle = '#21140d';
      ctx.fillRect(bx - 11, by - 30, 22, 60);
      ctx.fillStyle = '#323f52';
      ctx.fillRect(bx - 8, by - 26, 16, 52);

      if (b.state === 'broken') {
        ctx.fillStyle = '#12151c';
        ctx.fillRect(bx - 7, by - 24, 14, 48);
        ctx.fillStyle = '#855836';
        ctx.fillRect(bx - 4, by - 24, 3, 8);
        ctx.fillRect(bx + 1, by + 15, 3, 9);
        const pulse = 0.25 + Math.sin(time * 8) * 0.12;
        ctx.fillStyle = `rgba(255, 76, 66, ${pulse.toFixed(2)})`;
        ctx.fillRect(bx - 7, by - 24, 14, 48);
      } else {
        ctx.fillStyle = '#855836';
        ctx.fillRect(bx - 6, by - 25, 5, 50);
        ctx.fillRect(bx + 1, by - 25, 5, 50);
        if (b.state === 'damaged') {
          ctx.fillStyle = '#26170d';
          ctx.fillRect(bx - 6, by - 5, 5, 4);
          ctx.fillRect(bx + 1, by + 8, 5, 5);
        }
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(bx - 4, by - 22, 2, 2);
        ctx.fillRect(bx - 4, by + 20, 2, 2);
        ctx.fillRect(bx + 2, by - 22, 2, 2);
        ctx.fillRect(bx + 2, by + 20, 2, 2);
      }
    }

    // Always draw barricade resistance/durability bar inside cabin view
    const barW = 36;
    const barX =
      b.side === 'left' ? bx + 14 : b.side === 'right' ? bx - barW - 14 : bx - barW / 2;
    const barY = b.side === 'bottom' ? by - 20 : b.side === 'top' ? by + 16 : by - 2;
    ctx.fillStyle = '#090b10';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, 6);
    ctx.fillStyle = '#1c212e';
    ctx.fillRect(barX, barY, barW, 4);
    if (ratio > 0) {
      ctx.fillStyle = ratio <= 0.3 ? '#ff5247' : ratio <= 0.65 ? '#ffcf4d' : '#6fe388';
      ctx.fillRect(barX, barY, Math.max(1, Math.round(barW * ratio)), 4);
    }

    // Visual clue sign near barricades during intro cue or when damaged/broken/nearby
    const isNear = Boolean(nearPlayerBarrierIds?.has(b.id));
    if (showIntroClues || b.integrity < b.maxIntegrity || isNear) {
      const signX = b.side === 'left' ? bx + 26 : b.side === 'right' ? bx - 26 : bx;
      const signY = b.side === 'bottom' ? by - 34 : b.side === 'top' ? by + 32 : by - 18;
      drawDlc1PixelClueBadge(
        ctx,
        signX,
        signY,
        'barrier',
        time,
        b.state === 'broken' || ratio <= 0.35,
        isNear && b.integrity < b.maxIntegrity
      );
    }
  }

  // Vacation photos frame hanging on north cabin wall (story detail)
  const photoProp = scaffold.decorProps.find((d) => d.kind === 'vacation_photos');
  if (photoProp) {
    const px = Math.round(photoProp.x);
    const py = Math.round(photoProp.y);
    ctx.fillStyle = '#2b1b11';
    ctx.fillRect(px - 22, py - 11, 44, 18);
    ctx.fillStyle = '#5c3c24';
    ctx.fillRect(px - 20, py - 9, 40, 14);
    // 3 tiny polaroids (sun/lake, forest tent, campers)
    ctx.fillStyle = '#e8e2d0';
    ctx.fillRect(px - 17, py - 7, 10, 10);
    ctx.fillRect(px - 5, py - 7, 10, 10);
    ctx.fillRect(px + 7, py - 7, 10, 10);
    ctx.fillStyle = '#4e91c7';
    ctx.fillRect(px - 15, py - 5, 6, 5);
    ctx.fillStyle = '#47824a';
    ctx.fillRect(px - 3, py - 5, 6, 5);
    ctx.fillStyle = '#d9843b';
    ctx.fillRect(px + 9, py - 5, 6, 5);
  }

  ctx.restore();
}

export function drawDlc1CabinDecorProp(
  ctx: CanvasRenderingContext2D,
  kind: 'table_cake' | 'snow_tv',
  x: number,
  y: number,
  time: number,
  tvNearPlayer = false
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.save();

  if (kind === 'table_cake') {
    // Warm cake candlelight halo matching hearth ambiance
    const cakePulse = 0.9 + Math.sin(time * 9) * 0.08;
    ctx.beginPath();
    ctx.arc(rx, ry - 14, 42 * cakePulse, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 198, 96, 0.24)';
    ctx.fill();

    // Central cabin dining table with birthday cake & 3 candles
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(rx - 28, ry - 4, 56, 20);
    drawVoxel(ctx, rx - 26, ry - 8, 52, 22, 10, '#784c2c', '#452915', '#96633d', '#2b180b');
    // Lace table runner
    ctx.fillStyle = '#e6dec8';
    ctx.fillRect(rx - 14, ry - 15, 28, 16);
    // Birthday cake plate + two-tier frosted cake
    ctx.fillStyle = '#b8c4d6';
    ctx.fillRect(rx - 9, ry - 16, 18, 12);
    drawVoxel(ctx, rx - 7, ry - 15, 14, 9, 5, '#f2d9e2', '#c97b96', '#fff5f8');
    ctx.fillStyle = '#ff77a8';
    ctx.fillRect(rx - 6, ry - 19, 12, 2);
    // 3 flickering cake candles
    const flicker = Math.sin(time * 16) > 0 ? '#ffe57f' : '#ff9f43';
    ctx.fillStyle = '#7cd4ff';
    ctx.fillRect(rx - 4, ry - 23, 2, 4);
    ctx.fillRect(rx - 1, ry - 24, 2, 4);
    ctx.fillRect(rx + 2, ry - 23, 2, 4);
    ctx.fillStyle = flicker;
    ctx.fillRect(rx - 4, ry - 25, 2, 2);
    ctx.fillRect(rx - 1, ry - 26, 2, 2);
    ctx.fillRect(rx + 2, ry - 25, 2, 2);
  } else {
    // Subtle illumination aura when player approaches the CRT TV
    if (tvNearPlayer) {
      const pulse = 0.88 + Math.sin(time * 8) * 0.12;
      ctx.beginPath();
      ctx.arc(rx - 2, ry - 10, 32 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(175, 222, 255, 0.28)';
      ctx.fill();
    }

    // Retro wooden CRT TV displaying snowy winter static screen
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(rx - 17, ry - 2, 34, 16);
    drawVoxel(ctx, rx - 15, ry - 7, 30, 16, 13, '#5c3c27', '#382214', '#7a5237');
    // Rabbit-ear antennas
    ctx.fillStyle = '#9aa6ba';
    ctx.fillRect(rx - 7, ry - 25, 2, 7);
    ctx.fillRect(rx + 5, ry - 25, 2, 7);
    // Snowy TV screen with subtle flicker & snow pixels
    ctx.fillStyle = tvNearPlayer ? '#2a3d59' : '#182436';
    ctx.fillRect(rx - 12, ry - 18, 20, 12);
    ctx.fillStyle = tvNearPlayer ? '#e6f4ff' : '#cce6ff';
    ctx.fillRect(rx - 11, ry - 17, 18, 10);
    // Distant cabin silhouette in snowy static + moving snow grains
    ctx.fillStyle = '#5c7c9e';
    ctx.fillRect(rx - 11, ry - 10, 18, 3);
    const tStep = Math.floor(time * 14);
    for (let s = 0; s < 5; s++) {
      const sx = rx - 10 + ((tStep * 7 + s * 5) % 16);
      const sy = ry - 16 + ((tStep * 3 + s * 3) % 8);
      ctx.fillStyle = s % 2 === 0 ? '#ffffff' : '#8fb7de';
      ctx.fillRect(sx, sy, 2, 2);
    }
    // Control knobs
    ctx.fillStyle = '#cfd8e3';
    ctx.fillRect(rx + 10, ry - 16, 3, 3);
    ctx.fillRect(rx + 10, ry - 11, 3, 3);
  }

  ctx.restore();
}

export function drawDlc1CabinLightNode(
  ctx: CanvasRenderingContext2D,
  light: DlcCabinLightNode,
  time: number,
  showIntroClues = false,
  isPlayerNear = false
) {
  const lx = Math.round(light.x);
  const ly = Math.round(light.y);
  const active = light.lit && light.intensity > 0.02;
  const glowRatio = active ? light.intensity : 0;

  ctx.save();

  if (active) {
    const pulse = 0.85 + Math.sin(time * 8 + lx) * 0.12;
    ctx.beginPath();
    ctx.arc(lx, ly - 4, (22 + glowRatio * 20) * pulse, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 198, 98, ${(0.22 * glowRatio).toFixed(3)})`;
    ctx.fill();
  }

  if (light.kind === 'fireplace') {
    // Stone hearth against north wall
    drawVoxel(ctx, lx - 22, ly - 10, 44, 16, 16, '#626978', '#3c414d', '#828b9e', '#262930');
    ctx.fillStyle = '#181414';
    ctx.fillRect(lx - 13, ly - 10, 26, 10);
    // Fire logs
    ctx.fillStyle = '#4a2b18';
    ctx.fillRect(lx - 10, ly - 5, 20, 4);
    if (active) {
      const fh = Math.round(5 + glowRatio * 7 + Math.sin(time * 14) * 1.5);
      ctx.fillStyle = '#ff6a1a';
      ctx.fillRect(lx - 8, ly - 5 - fh, 16, fh);
      ctx.fillStyle = '#ffd466';
      ctx.fillRect(lx - 4, ly - 4 - Math.max(2, fh - 3), 8, Math.max(2, fh - 3));
    }
  } else if (light.kind === 'lamp') {
    // Floor lamp / abajur on wooden side stand
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(lx - 8, ly - 2, 16, 8);
    drawVoxel(ctx, lx - 6, ly - 4, 12, 8, 6, '#5c3c27', '#382214');
    ctx.fillStyle = '#2d1c12';
    ctx.fillRect(lx - 1, ly - 18, 2, 12);
    drawVoxel(
      ctx,
      lx - 7,
      ly - 17,
      14,
      9,
      7,
      active ? '#ffe49c' : '#585c66',
      active ? '#d99843' : '#393c45',
      active ? '#fff7d6' : '#737885'
    );
  } else if (light.kind === 'lantern') {
    // Brass storm lantern on crate
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(lx - 8, ly - 2, 16, 8);
    drawVoxel(ctx, lx - 7, ly - 5, 14, 9, 7, '#6e492c', '#3d2614');
    drawVoxel(
      ctx,
      lx - 4,
      ly - 13,
      8,
      6,
      8,
      active ? '#ffcf70' : '#4a4f5c',
      active ? '#e08926' : '#2b2f38'
    );
    ctx.fillStyle = '#2c313b';
    ctx.fillRect(lx - 5, ly - 22, 10, 2);
  } else {
    // Luminária / floor standing fixture near south door
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(lx - 7, ly - 2, 14, 7);
    drawVoxel(ctx, lx - 5, ly - 4, 10, 7, 5, '#464e5e', '#282c36');
    ctx.fillStyle = '#6c758a';
    ctx.fillRect(lx - 1, ly - 20, 2, 14);
    ctx.fillStyle = active ? '#fff1b8' : '#4f5563';
    ctx.fillRect(lx - 5, ly - 25, 10, 6);
  }

  ctx.restore();
}

export function drawDlc1ChannelBar(
  ctx: CanvasRenderingContext2D,
  player: Player,
  channel: DlcChannelActionState
) {
  if (!player.alive) return;
  const ratio = Math.max(0, Math.min(1, channel.progress / Math.max(0.1, channel.durationSeconds)));
  const px = Math.round(player.x);
  const py = Math.round(player.y) - 34;
  const barW = 36;

  ctx.save();
  ctx.fillStyle = '#090b10';
  ctx.fillRect(px - barW / 2 - 2, py - 2, barW + 4, 9);
  ctx.fillStyle = '#1c212e';
  ctx.fillRect(px - barW / 2, py, barW, 5);
  ctx.fillStyle = channel.targetKind === 'light' ? '#ffd466' : '#6fe388';
  ctx.fillRect(px - barW / 2, py, Math.round(barW * ratio), 5);

  // Purely visual icon badge above progress bar (zero explanatory text)
  ctx.fillStyle = '#090b10';
  ctx.fillRect(px - 6, py - 14, 12, 10);
  if (channel.targetKind === 'light') {
    ctx.fillStyle = '#ff6a1a';
    ctx.fillRect(px - 3, py - 11, 6, 5);
    ctx.fillStyle = '#ffd466';
    ctx.fillRect(px - 2, py - 13, 4, 5);
  } else {
    ctx.fillStyle = '#9c663b';
    ctx.fillRect(px - 5, py - 8, 10, 3);
    ctx.fillStyle = '#d8e0eb';
    ctx.fillRect(px - 2, py - 13, 5, 3);
    ctx.fillStyle = '#c4834b';
    ctx.fillRect(px, py - 10, 2, 3);
  }
  ctx.restore();
}

export function drawDlc1FinaleQuote(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  alpha: number
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.font = 'bold 14px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = tx('Essa é a história de como você morreu', 'This is the story of how you died');
  const cx = Math.round(width / 2);
  const cy = Math.round(height / 2);
  ctx.fillStyle = '#000000';
  ctx.fillText(text, cx + 2, cy + 2);
  ctx.fillStyle = '#f5efe0';
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

/**
 * Draws one of the 4 corner Human Statues in the Snowy City arena,
 * surrounded by flammable vegetation that burns when lit.
 */
export function drawCityStatue(
  ctx: CanvasRenderingContext2D,
  statue: CityStatueState,
  time: number,
  blueFlame = false,
  redFlame = false
) {
  const rx = Math.round(statue.x);
  const ry = Math.round(statue.y);

  if (statue.destroyed) {
    ctx.save();
    // Scorched ashes & shattered rubble base
    ctx.fillStyle = 'rgba(12, 13, 18, 0.72)';
    ctx.fillRect(rx - 20, ry - 8, 40, 18);
    ctx.fillStyle = '#242730';
    ctx.fillRect(rx - 15, ry - 4, 30, 10);
    // Cracked pedestal base
    drawVoxel(ctx, rx - 12, ry - 4, 24, 10, 3, '#4c5361', '#2c313b', '#697285', '#1d2026');
    // Shattered statue pieces strewn around
    drawVoxel(ctx, rx - 16, ry + 3, 7, 5, 3, '#6d778a', '#3f4654');
    drawVoxel(ctx, rx + 8, ry + 2, 8, 5, 4, '#798396', '#464e5c');
    drawVoxel(ctx, rx - 4, ry - 1, 7, 5, 3, '#838da1', '#4d5566');
    drawVoxel(ctx, rx + 1, ry + 6, 5, 4, 2, '#626b7d', '#383e4a');
    drawVoxel(ctx, rx - 9, ry - 9, 5, 4, 3, '#727c8f', '#424957');
    ctx.restore();
    return;
  }

  const bounce = statue.bounceTimer > 0 ? Math.sin(statue.bounceTimer * 28) * 2 : 0;
  const ratio = Math.max(0, Math.min(1, (statue.lightFuel ?? 100) / 100));

  ctx.save();

  // Warm (blue, or red-line crimson) ground glow around burning vegetation
  if (statue.lit) {
    const flicker = Math.sin(time * 11 + statue.id * 1.9) * 5;
    const glowR = 36 + ratio * 30 + flicker + (blueFlame || redFlame ? 8 : 0);
    ctx.beginPath();
    ctx.arc(rx, ry - 4, glowR, 0, Math.PI * 2);
    ctx.fillStyle = redFlame
      ? 'rgba(235, 36, 36, 0.30)'
      : blueFlame
        ? 'rgba(48, 178, 255, 0.28)'
        : 'rgba(255, 132, 28, 0.24)';
    ctx.fill();
  }

  // Surrounding vegetation ring (back bushes)
  const backShrubs = [
    { dx: -18, dy: -8 },
    { dx: 0, dy: -12 },
    { dx: 18, dy: -8 },
  ];
  for (const b of backShrubs) {
    const bx = rx + b.dx;
    const by = ry + b.dy;
    drawVoxel(
      ctx,
      bx - 7,
      by - 4,
      14,
      7,
      5,
      statue.lit ? '#3e4a24' : '#264d2b',
      statue.lit ? '#291c12' : '#162e1a',
      statue.lit ? '#7a5228' : '#b7d4e8'
    );
  }

  // Statue stone pedestal
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.fillRect(rx - 15, ry - 2, 30, 10);
  drawVoxel(ctx, rx - 13, ry - 4, 26, 11, 5, '#596170', '#333842', '#7c879c', '#21252e');
  drawVoxel(ctx, rx - 10, ry - 8, 20, 9, 4, '#6a7485', '#3e4552', '#8e9ab0');

  // Human statue figure (legs, cloak torso, arms, head)
  drawVoxel(ctx, rx - 5, ry - 15 + bounce, 4, 5, 8, '#7a8496', '#4a5261');
  drawVoxel(ctx, rx + 1, ry - 15 + bounce, 4, 5, 8, '#7a8496', '#4a5261');
  drawVoxel(ctx, rx - 7, ry - 26 + bounce, 14, 7, 12, '#8b95a8', '#525b6b', '#b2bed4', '#383f4d');
  // Statue arms (left holding stone tablet/shield, right raised)
  drawVoxel(ctx, rx - 11, ry - 24 + bounce, 4, 5, 8, '#768091', '#48505e');
  drawVoxel(ctx, rx + 7, ry - 32 + bounce, 4, 5, 10, '#8f99ad', '#555e6e', '#c0cce3');
  // Stone head & crown/hair
  drawVoxel(ctx, rx - 5, ry - 34 + bounce, 10, 6, 8, '#9aa5ba', '#5d6678', '#c7d2e6');
  if (!statue.lit) {
    // Frost/snow dusting on unlit statue shoulders & head
    ctx.fillStyle = '#dcebfa';
    ctx.fillRect(rx - 4, ry - 42, 8, 2);
    ctx.fillRect(rx - 7, ry - 34, 4, 2);
  }

  // Surrounding vegetation ring (front bushes)
  const frontShrubs = [
    { dx: -17, dy: 4 },
    { dx: -7, dy: 8 },
    { dx: 7, dy: 8 },
    { dx: 17, dy: 4 },
  ];
  for (const b of frontShrubs) {
    const bx = rx + b.dx;
    const by = ry + b.dy;
    drawVoxel(
      ctx,
      bx - 7,
      by - 3,
      14,
      7,
      5,
      statue.lit ? '#424722' : '#2a5730',
      statue.lit ? '#291a10' : '#17331b',
      statue.lit ? '#8c5a26' : '#c4dff2'
    );
  }

  // Animated flames erupting around the surrounding vegetation when lit
  if (statue.lit) {
    const flamePoints = [
      { dx: -16, dy: -6, phase: 0.2 },
      { dx: 16, dy: -6, phase: 1.7 },
      { dx: -14, dy: 4, phase: 2.8 },
      { dx: 0, dy: 7, phase: 4.1 },
      { dx: 14, dy: 4, phase: 5.3 },
    ];
    for (const fp of flamePoints) {
      const fx = rx + fp.dx;
      const fy = ry + fp.dy;
      const flick = Math.sin(time * 15 + fp.phase + statue.id) * 2.5;
      const h = Math.max(5, Math.round(7 + ratio * 7 + flick + (blueFlame || redFlame ? 3 : 0)));
      ctx.fillStyle = redFlame ? '#a80d18' : blueFlame ? '#1a6dff' : '#e04819';
      ctx.fillRect(fx - 4, fy - h, 8, h);
      ctx.fillStyle = redFlame ? '#ff3333' : blueFlame ? '#47c8ff' : '#ffa224';
      ctx.fillRect(fx - 3, fy - Math.round(h * 0.72), 6, Math.round(h * 0.72));
      ctx.fillStyle = redFlame ? '#ffb3b3' : blueFlame ? '#dcf8ff' : '#fff39c';
      ctx.fillRect(fx - 1, fy - Math.round(h * 0.42), 2, Math.max(2, Math.round(h * 0.42)));
    }
  } else if (statue.igniteProgress > 0) {
    // Smoldering ignition sparks while player stands near statue for 10s
    const pct = Math.min(1, statue.igniteProgress / 10.0);
    ctx.fillStyle = '#ff7b1c';
    ctx.fillRect(rx - 12, ry + 2, 4, 4);
    ctx.fillRect(rx + 8, ry + 2, 4, 4);
    ctx.fillStyle = '#fff099';
    ctx.fillRect(rx - 11, ry + 3, 2, 2);
    ctx.fillRect(rx + 9, ry + 3, 2, 2);

    // Ignition progress bar above statue
    const bw = 34;
    const bx = rx - 17;
    const by = ry - 52;
    ctx.fillStyle = '#090b10';
    ctx.fillRect(bx - 2, by - 2, bw + 4, 9);
    ctx.fillStyle = '#252a38';
    ctx.fillRect(bx, by, bw, 5);
    ctx.fillStyle = '#ff7b1c';
    ctx.fillRect(bx, by, Math.max(2, Math.round(bw * pct)), 5);
    ctx.fillStyle = '#fff099';
    ctx.fillRect(bx, by, Math.max(2, Math.round(bw * pct)), 2);
  }

  ctx.restore();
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
  bounceTimer = 0,
  redFlame = false
) {
  const x = Math.round(cx);
  const y = Math.round(cy);

  const isOut = fireFuel <= 0;
  const intensity = isOut ? 0 : Math.max(1, Math.min(6, Math.ceil((fireFuel / 100) * 6)));
  const bounceScale = bounceTimer > 0 
    ? 1 + Math.sin(bounceTimer * Math.PI * 4) * (bounceTimer / 0.45) * 0.28 
    : 1;

  // Warm (blue, or red-line crimson) circular ground glow ring directly under stones
  if (!isOut) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fillStyle = redFlame
      ? 'rgba(235, 36, 36, 0.30)'
      : blueFlame
        ? 'rgba(48, 178, 255, 0.28)'
        : intensity >= 4
          ? 'rgba(255, 118, 24, 0.24)'
          : 'rgba(220, 80, 15, 0.14)';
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
  ctx.fillStyle = isOut
    ? '#1c1716'
    : redFlame
      ? '#4a0808'
      : blueFlame
        ? '#0c2f52'
        : fireFuel > 15
          ? '#59180c'
          : '#33110b';
  ctx.fillRect(x - 11, y - 6, 22, 12);
  ctx.fillStyle = isOut
    ? '#2e1d19'
    : redFlame
      ? '#b81414'
      : blueFlame
        ? '#1e88e5'
        : fireFuel > 40
          ? '#e04e16'
          : '#85240c';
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
  const flameH = (5 + intensity * 2.8 + flicker * (0.9 + intensity * 0.25) + (blueFlame || redFlame ? 4 : 0)) * bounceScale;
  const flameW = Math.min(18, 5 + Math.floor(intensity * 1.8) + (blueFlame || redFlame ? 2 : 0));

  const f1 = Math.max(4, Math.round(flameH));
  const halfW = Math.floor(flameW / 2);
  ctx.fillStyle = redFlame ? '#9e0b16' : blueFlame ? '#1a6dff' : '#d93d14';
  ctx.fillRect(x - halfW, y - f1, flameW, f1);
  // Flame side tongues
  ctx.fillRect(x - halfW - 2, y - Math.max(3, Math.round(f1 * 0.55)), 2, Math.round(f1 * 0.45));
  ctx.fillRect(x + halfW, y - Math.max(3, Math.round(f1 * 0.5)), 2, Math.round(f1 * 0.4));

  const f2 = Math.max(3, Math.round(flameH * 0.72));
  const sway = Math.round(Math.sin(time * 16) * 1.5);
  ctx.fillStyle = redFlame ? '#ff2e2e' : blueFlame ? '#47c8ff' : '#ff9119';
  ctx.fillRect(x - Math.max(2, halfW - 2) + sway, y - f2, Math.max(4, flameW - 4), f2);

  if (fireFuel > 15 || blueFlame || redFlame) {
    const f3 = Math.max(3, Math.round(flameH * 0.45));
    ctx.fillStyle = redFlame ? '#ff9999' : blueFlame ? '#dcf8ff' : '#fff099';
    ctx.fillRect(x - 2 + Math.round(sway * 0.5), y - f3, 4, f3);
    ctx.fillStyle = redFlame ? '#ffe0e0' : '#ffffff';
    ctx.fillRect(x - 1, y - Math.max(2, Math.round(f3 * 0.6)), 2, Math.max(2, Math.round(f3 * 0.6)));
  }

  // Rising pixel sparks from campfire
  if (fireFuel > 15 || blueFlame || redFlame) {
    const sparkCount = Math.min(8, Math.ceil(intensity * 1.2));
    for (let i = 0; i < sparkCount; i++) {
      const cycle = (time * 1.6 + i * 0.37) % 1;
      const sx = x + Math.round(Math.sin(time * 5 + i * 2.1) * (4 + intensity * 0.9));
      const sy = y - Math.round(8 + cycle * (16 + intensity * 3.5));
      ctx.fillStyle = redFlame
        ? cycle < 0.5
          ? '#ff9494'
          : '#ff2a2a'
        : blueFlame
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
  } else if (item.kind === 'match') {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x - 5, y, 10, 3);
    ctx.fillStyle = '#c8b68a';
    ctx.fillRect(x - 4, y - 2 + bob, 8, 2);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(x + 2, y - 3 + bob, 3, 3);
  } else if (item.kind === 'charcoal') {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x - 6, y, 12, 5);
    drawVoxel(ctx, x - 5, y - 4 + bob, 10, 6, 4, '#3b3f46', '#1f232a', '#525866', '#111318');
  } else if (item.kind === 'moto_part') {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(x - 8, y + 1, 16, 5);
    // Motorcycle scrap: gear/engine block + rusted exhaust pipe
    drawVoxel(ctx, x - 7, y - 4 + bob, 9, 7, 5, '#687387', '#353b47', '#94a2ba', '#1d2129');
    ctx.fillStyle = '#181c24';
    ctx.fillRect(x - 4, y - 6 + bob, 3, 3);
    // Exhaust pipe / cylinder fin accent
    drawVoxel(ctx, x + 1, y - 2 + bob, 7, 4, 3, '#b8612c', '#693212', '#e0894c');
  } else if (item.kind === 'gas_can') {
    // Classic red gasoline jerrycan with spout & yellow stripe
    ctx.fillStyle = 'rgba(255, 140, 56, 0.24)';
    ctx.fillRect(x - 9, y - 10 + bob, 18, 15);
    drawVoxel(ctx, x - 6, y - 4 + bob, 12, 8, 7, '#d93829', '#7d1712', '#ff6b52', '#4a0b08');
    // Handle cutout & yellow spout
    ctx.fillStyle = '#290d0a';
    ctx.fillRect(x - 3, y - 9 + bob, 5, 2);
    ctx.fillStyle = '#ffd452';
    ctx.fillRect(x + 3, y - 12 + bob, 3, 3);
    ctx.fillRect(x - 4, y - 5 + bob, 8, 2);
  } else if (item.kind === 'battery_cell') {
    // Heavy-duty dry-cell battery (+ terminal on top)
    ctx.fillStyle = 'rgba(94, 224, 168, 0.22)';
    ctx.fillRect(x - 8, y - 10 + bob, 16, 14);
    drawVoxel(ctx, x - 5, y - 3 + bob, 10, 6, 7, '#2d7a64', '#164236', '#5ee0a8', '#0c241d');
    ctx.fillStyle = '#ffd452';
    ctx.fillRect(x - 5, y - 10 + bob, 10, 2);
    ctx.fillStyle = '#d6e3f0';
    ctx.fillRect(x - 2, y - 12 + bob, 4, 2);
  } else if (item.kind === 'car_fuse') {
    // Automotive blade/glass fuse with glowing cyan-amber core
    const pulse = Math.sin(time * 10 + item.bobPhase) > 0;
    ctx.fillStyle = 'rgba(110, 218, 255, 0.28)';
    ctx.fillRect(x - 9, y - 9 + bob, 18, 13);
    drawVoxel(ctx, x - 7, y - 3 + bob, 14, 5, 5, '#3574a8', '#1c3e5e', '#74c7ff', '#112236');
    ctx.fillStyle = '#e4edf7';
    ctx.fillRect(x - 6, y - 2 + bob, 3, 4);
    ctx.fillRect(x + 3, y - 2 + bob, 3, 4);
    ctx.fillStyle = pulse ? '#fff59e' : '#73f0ff';
    ctx.fillRect(x - 2, y - 7 + bob, 4, 3);
  } else if (item.kind === 'heart') {
    const pulse = Math.sin(time * 7 + item.bobPhase) > 0;
    ctx.fillStyle = 'rgba(224, 83, 60, 0.28)';
    ctx.fillRect(x - 8, y - 9 + bob, 16, 12);
    // Dark outline
    ctx.fillStyle = '#38090e';
    ctx.fillRect(x - 6, y - 8 + bob, 5, 6);
    ctx.fillRect(x + 1, y - 8 + bob, 5, 6);
    ctx.fillRect(x - 4, y - 6 + bob, 8, 6);
    ctx.fillRect(x - 2, y - 1 + bob, 4, 3);
    // Heart body
    ctx.fillStyle = pulse ? '#ff4d4d' : '#e03c3c';
    ctx.fillRect(x - 5, y - 7 + bob, 4, 4);
    ctx.fillRect(x + 1, y - 7 + bob, 4, 4);
    ctx.fillRect(x - 3, y - 5 + bob, 6, 4);
    ctx.fillRect(x - 1, y - 1 + bob, 2, 2);
    // Highlight
    ctx.fillStyle = '#ffb3b3';
    ctx.fillRect(x - 4, y - 6 + bob, 2, 2);
  } else if (item.kind === 'inhaler') {
    const pulse = Math.sin(time * 8 + item.bobPhase) > 0;
    ctx.fillStyle = 'rgba(72, 212, 255, 0.28)';
    ctx.fillRect(x - 9, y - 11 + bob, 18, 14);
    // Asthma inhaler canister + L-shaped cyan mouthpiece
    drawVoxel(ctx, x - 3, y - 8 + bob, 7, 5, 7, '#d8e8f5', '#95aec4', '#ffffff', '#5e768f');
    ctx.fillStyle = '#183754';
    ctx.fillRect(x - 5, y - 6 + bob, 9, 8);
    ctx.fillStyle = pulse ? '#4ce6ff' : '#26b6e6';
    ctx.fillRect(x - 4, y - 5 + bob, 7, 6);
    // Mouthpiece nozzle
    ctx.fillStyle = '#1c4f78';
    ctx.fillRect(x + 2, y - 2 + bob, 4, 4);
    ctx.fillStyle = '#9cf2ff';
    ctx.fillRect(x - 2, y - 9 + bob, 4, 2);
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
 * Draws the lit lantern post in the cemetery arena (replaces campfire).
 */
export function drawLampPost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fuel: number,
  time: number,
  isBlueFlame = false,
  bounceTimer = 0,
  redFlame = false
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.save();
  const isLit = fuel > 0;
  const fuelRatio = Math.max(0, Math.min(1, fuel / 100));
  const bounce = bounceTimer > 0 ? Math.sin(bounceTimer * 28) * 2 : 0;

  // Ground shadow & stone pedestal
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(rx - 14, ry - 4, 28, 12);
  drawVoxel(ctx, rx - 10, ry - 4, 20, 10, 5, '#4b5260', '#2b303a', '#687182');
  drawVoxel(ctx, rx - 7, ry - 8, 14, 8, 4, '#363c47', '#1f232b', '#4e5666');

  if (isLit) {
    const flicker = Math.sin(time * 12) * 4;
    const glowR = 40 + fuelRatio * 44 + flicker;
    ctx.beginPath();
    ctx.arc(rx, ry - 26, glowR, 0, Math.PI * 2);
    ctx.fillStyle = redFlame
      ? 'rgba(235, 38, 38, 0.28)'
      : isBlueFlame
        ? 'rgba(64, 200, 255, 0.24)'
        : 'rgba(255, 195, 85, 0.22)';
    ctx.fill();
  }

  // Wrought-iron post pole
  ctx.fillStyle = '#1f242e';
  ctx.fillRect(rx - 3, ry - 36, 6, 32);
  ctx.fillStyle = '#384050';
  ctx.fillRect(rx - 2, ry - 36, 2, 32);

  // Lantern housing at top
  drawVoxel(ctx, rx - 8, ry - 38 + bounce, 16, 10, 4, '#323947', '#1a1f28', '#4c566b');
  if (isLit) {
    const flamePulse = Math.round(Math.sin(time * 16) * 1.5);
    const flameH = Math.max(4, Math.round(6 + fuelRatio * 5));
    ctx.fillStyle = redFlame ? '#c9141e' : isBlueFlame ? '#38b6ff' : '#ff9819';
    ctx.fillRect(rx - 5, ry - 48 + bounce, 10, 11);
    ctx.fillStyle = redFlame ? '#ff4a4a' : isBlueFlame ? '#a6ebff' : '#ffd24c';
    ctx.fillRect(rx - 4, ry - 40 - flameH + 3 + flamePulse + bounce, 8, flameH);
    ctx.fillStyle = redFlame ? '#ffd4d4' : '#ffffff';
    ctx.fillRect(rx - 2, ry - 44 + flamePulse + bounce, 4, 4);
  } else {
    ctx.fillStyle = '#252a33';
    ctx.fillRect(rx - 5, ry - 48, 10, 11);
    ctx.fillStyle = '#404754';
    ctx.fillRect(rx - 2, ry - 43, 4, 4);
  }

  // Lantern iron frame bars & pointed cap
  ctx.fillStyle = '#1d222b';
  ctx.fillRect(rx - 6, ry - 48 + bounce, 2, 11);
  ctx.fillRect(rx + 4, ry - 48 + bounce, 2, 11);
  drawVoxel(ctx, rx - 9, ry - 50 + bounce, 18, 10, 4, '#374151', '#1f2937', '#6b7280');
  drawVoxel(ctx, rx - 4, ry - 54 + bounce, 8, 6, 4, '#4b5563', '#272e3b', '#838fa1');
  ctx.restore();
}

export function drawWorldMapGraveyard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  isHover: boolean,
  lit = true
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.save();

  // Earthen grave mounds beneath the surrounding headstones
  const plots = [
    { dx: -32, dy: -22, v: 0 },
    { dx: -30, dy: 20, v: 3 },
    { dx: 0, dy: -32, v: 2 },
    { dx: 30, dy: -20, v: 1 },
    { dx: 32, dy: 20, v: 0 },
    { dx: -16, dy: 28, v: 1 },
  ];
  for (const p of plots) {
    const px = rx + p.dx;
    const py = ry + p.dy;
    ctx.fillStyle = '#1b1e24';
    ctx.fillRect(px - 10, py - 2, 20, 12);
    ctx.fillStyle = '#332822';
    ctx.fillRect(px - 7, py + 1, 14, 7);
  }

  // Wrought-iron fence segments & archway piers around perimeter
  ctx.fillStyle = '#1d222c';
  for (let fx = -42; fx <= 42; fx += 14) {
    if (Math.abs(fx) > 12) {
      ctx.fillRect(rx + fx, ry - 42, 3, 10);
      ctx.fillRect(rx + fx, ry + 34, 3, 9);
    }
  }
  ctx.fillStyle = '#2d3442';
  ctx.fillRect(rx - 42, ry - 38, 28, 2);
  ctx.fillRect(rx + 14, ry - 38, 28, 2);
  ctx.fillRect(rx - 42, ry + 37, 28, 2);
  ctx.fillRect(rx + 14, ry + 37, 28, 2);

  // Dead crooked voxel tree at north-west corner
  drawVoxel(ctx, rx - 46, ry - 8, 6, 6, 16, '#4a3d34', '#2b231d', '#615145');
  ctx.fillStyle = '#3b3029';
  ctx.fillRect(rx - 52, ry - 20, 7, 3);
  ctx.fillRect(rx - 40, ry - 24, 6, 3);

  // Upper tombstones (behind lamp post)
  for (const p of plots) {
    if (p.dy < 0) {
      drawObstacle(ctx, { kind: 'tombstone', x: rx + p.dx, y: ry + p.dy, radius: 12, variant: p.v });
    }
  }

  // Central lantern post (lit only when unlocked)
  drawLampPost(ctx, rx, ry - 2, lit ? 34 : 0, time, false, isHover && lit ? 0.14 : 0);

  // Foreground tombstones
  for (const p of plots) {
    if (p.dy >= 0) {
      drawObstacle(ctx, { kind: 'tombstone', x: rx + p.dx, y: ry + p.dy, radius: 12, variant: p.v });
    }
  }

  // Drifting ghostly wisps
  for (let i = 0; i < 4; i++) {
    const tOff = time * 1.9 + i * 1.65;
    const wx = rx + Math.sin(tOff * 1.8) * 26;
    const wy = ry - 6 - ((tOff * 16) % 36);
    const alpha = Math.max(0, 1 - (ry - 6 - wy) / 36);
    const vis = lit ? (isHover ? 0.95 : 0.72) : isHover ? 0.24 : 0.12;
    ctx.fillStyle = `rgba(115, 255, 200, ${alpha * vis})`;
    ctx.fillRect(Math.round(wx), Math.round(wy), 2, 2);
  }

  ctx.restore();
}

export function drawWorldMapCity(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  isHover: boolean,
  lit = true
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.save();

  // Ground contact shadows for buildings
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(rx - 52, ry - 14, 34, 10);
  ctx.fillRect(rx - 4, ry - 16, 40, 10);
  ctx.fillRect(rx + 18, ry + 14, 28, 10);

  // Left building: Corner brick shop with red/cream striped awning & pitched roof
  drawVoxel(ctx, rx - 50, ry - 18, 28, 14, 22, '#694338', '#422821', '#85574a', '#261511');
  drawVoxel(ctx, rx - 52, ry - 36, 32, 16, 6, '#7a332d', '#4a1c18', '#99433b');
  // Striped storefront awning
  for (let ax = 0; ax < 24; ax += 4) {
    ctx.fillStyle = (ax / 4) % 2 === 0 ? '#b83c32' : '#d6ccb8';
    ctx.fillRect(rx - 48 + ax, ry - 20, 4, 5);
  }
  ctx.fillStyle = lit ? '#f2c15a' : '#231c1a';
  ctx.fillRect(rx - 44, ry - 30, 5, 5);
  ctx.fillRect(rx - 33, ry - 30, 5, 5);
  // Broken wooden boards over ground door
  ctx.fillStyle = '#5c3c22';
  ctx.fillRect(rx - 40, ry - 12, 8, 9);

  // Main ruined 3-story apartment building (top-center/right)
  drawVoxel(ctx, rx - 4, ry - 20, 36, 16, 32, '#3a4252', '#222733', '#525d73', '#14171f');
  // Ruined roof parapet & rubble gap
  drawVoxel(ctx, rx - 4, ry - 52, 22, 14, 5, '#4b5569', '#2b313d', '#687691');
  ctx.fillStyle = '#181b24';
  ctx.fillRect(rx + 18, ry - 52, 14, 5);
  // Apartment windows (unlit dark glass when area is still locked/unexplored)
  const winFlicker = Math.sin(time * 7) > -0.4;
  for (let row = 0; row < 3; row++) {
    const wy = ry - 46 + row * 10;
    for (let col = 0; col < 3; col++) {
      const wx = rx + 1 + col * 10;
      const winLit =
        lit &&
        ((row === 1 && col === 0) || (row === 0 && col === 2 && winFlicker) || (row === 2 && col === 1));
      ctx.fillStyle = winLit ? (isHover ? '#ffe082' : '#f5b951') : '#161a22';
      ctx.fillRect(wx, wy, 5, 6);
    }
  }

  // Abandoned rusted sedan & traffic barricade on the avenue
  drawVoxel(ctx, rx - 18, ry + 12, 20, 10, 5, '#475e6e', '#283640', '#638094');
  drawVoxel(ctx, rx - 14, ry + 7, 11, 8, 4, '#587387', '#354857', '#7aa0ba');
  ctx.fillStyle = '#12141a';
  ctx.fillRect(rx - 16, ry + 20, 4, 3);
  ctx.fillRect(rx - 4, ry + 20, 4, 3);

  // Small concrete bunker / garage right-foreground
  drawVoxel(ctx, rx + 20, ry + 12, 24, 12, 14, '#464e5c', '#292e38', '#5e697a');
  ctx.fillStyle = '#c48f38';
  ctx.fillRect(rx + 24, ry + 16, 14, 2);

  // Snow patches & roof snow caps hinting at Cidade Nevada
  ctx.fillStyle = '#dcebfa';
  ctx.fillRect(rx - 52, ry - 42, 24, 3);
  ctx.fillRect(rx - 4, ry - 57, 20, 3);
  ctx.fillRect(rx + 22, ry - 2, 16, 2);
  ctx.fillStyle = '#cfe1f2';
  ctx.fillRect(rx - 38, ry + 22, 14, 5);
  ctx.fillRect(rx + 4, ry + 24, 16, 4);

  ctx.restore();
}

interface CharacterSpritePalette {
  hairLight: string;
  hairMid: string;
  hairMidDark: string;
  hairDark: string;
  brow: string;
  eyeIris: string;
  skinLight: string;
  skinMid: string;
  skinShade: string;
  skinOutline: string;
  jacketLight: string;
  jacketMid: string;
  jacketSleeve: string;
  jacketDark: string;
  jacketAccent: string;
  jacketZip: string;
  cuff: string;
  pantsLight: string;
  pantsMid: string;
  pantsDark: string;
  shoeLight: string;
  shoeMid: string;
  shoeSole: string;
  headband?: string;
  headbandLight?: string;
  longHair?: boolean;
  stubble?: boolean;
  shorts?: boolean;
}

const CHARACTER_SPRITE_PALETTES: Record<Player['colorId'], CharacterSpritePalette> = {
  red: {
    // JEAN — Red varsity jacket, chestnut hair + red bandana, hazel-green eyes, slate jeans
    hairLight: '#c46a3f',
    hairMid: '#9c4b28',
    hairMidDark: '#7a3519',
    hairDark: '#4f1e0c',
    brow: '#4a1d0b',
    eyeIris: '#266e32',
    skinLight: '#f7ceb0',
    skinMid: '#e8b692',
    skinShade: '#cc9068',
    skinOutline: '#7d3f1f',
    jacketLight: '#f06854',
    jacketMid: '#cf3827',
    jacketSleeve: '#a32418',
    jacketDark: '#59110a',
    jacketAccent: '#f5d469',
    jacketZip: '#e6dcc5',
    cuff: '#632914',
    pantsLight: '#5a6ca3',
    pantsMid: '#414f80',
    pantsDark: '#1c2445',
    shoeLight: '#d4d8e0',
    shoeMid: '#8a92a8',
    shoeSole: '#2b303d',
    headband: '#d62e20',
    headbandLight: '#ff7b6b',
  },
  blue: {
    // ELLEN — Cobalt hoodie jacket, long honey-auburn hair, blue eyes, navy pants & hiking boots
    hairLight: '#f0b667',
    hairMid: '#cf8236',
    hairMidDark: '#a35d20',
    hairDark: '#69340e',
    brow: '#61300e',
    eyeIris: '#236ed9',
    skinLight: '#fae0c8',
    skinMid: '#edc2a1',
    skinShade: '#cf9874',
    skinOutline: '#874b27',
    jacketLight: '#63a4f7',
    jacketMid: '#3675cf',
    jacketSleeve: '#24539c',
    jacketDark: '#122c59',
    jacketAccent: '#e8edf7',
    jacketZip: '#d6e3f5',
    cuff: '#3d2a20',
    pantsLight: '#495a82',
    pantsMid: '#313f61',
    pantsDark: '#182036',
    shoeLight: '#9c7858',
    shoeMid: '#6b4a30',
    shoeSole: '#291a10',
    longHair: true,
  },
  green: {
    // STEVE — Directly modeled on Alex reference: green varsity jacket, yellow shoulder stripes, purple-blue jeans
    hairLight: '#c46f43',
    hairMid: '#a35029',
    hairMidDark: '#7a3518',
    hairDark: '#54200c',
    brow: '#4d1e0b',
    eyeIris: '#087d1c',
    skinLight: '#f5ccb0',
    skinMid: '#e6b493',
    skinShade: '#c98e6b',
    skinOutline: '#7d3917',
    jacketLight: '#76bd1c',
    jacketMid: '#599c11',
    jacketSleeve: '#156309',
    jacketDark: '#0b3804',
    jacketAccent: '#f2e229',
    jacketZip: '#c7bd8b',
    cuff: '#8a3513',
    pantsLight: '#766ad4',
    pantsMid: '#574bb0',
    pantsDark: '#1b1161',
    shoeLight: '#c9cfb2',
    shoeMid: '#918ab8',
    shoeSole: '#363b42',
  },
  gold: {
    // TOBI — Golden-ochre ranger jacket, dark tousled hair + stubble, amber eyes, work trousers & boots
    hairLight: '#495169',
    hairMid: '#2a3040',
    hairMidDark: '#1b1f2b',
    hairDark: '#0e1017',
    brow: '#12151f',
    eyeIris: '#c77a14',
    skinLight: '#f0c09a',
    skinMid: '#dead83',
    skinShade: '#bf875c',
    skinOutline: '#733d1b',
    jacketLight: '#f2bd46',
    jacketMid: '#cc8d1f',
    jacketSleeve: '#996510',
    jacketDark: '#4f3205',
    jacketAccent: '#f5e19d',
    jacketZip: '#5c4128',
    cuff: '#472c18',
    pantsLight: '#6b5740',
    pantsMid: '#4d3d2b',
    pantsDark: '#241b12',
    shoeLight: '#73573d',
    shoeMid: '#422e1f',
    shoeSole: '#1c140e',
    stubble: true,
  },
  jessica: {
    // JESSICA — Long vibrant red hair, pale skin, emerald eyes, dark teal windbreaker, denim shorts, sneakers
    hairLight: '#ff7a3b',
    hairMid: '#db461a',
    hairMidDark: '#a62a0a',
    hairDark: '#691504',
    brow: '#701906',
    eyeIris: '#24a862',
    skinLight: '#fce6d4',
    skinMid: '#f2cbb0',
    skinShade: '#d9a484',
    skinOutline: '#8c4b2b',
    jacketLight: '#499e9b',
    jacketMid: '#2c7574',
    jacketSleeve: '#1e5454',
    jacketDark: '#0f2b2c',
    jacketAccent: '#ff8a5c',
    jacketZip: '#d8ecef',
    cuff: '#8c4b2b',
    pantsLight: '#587bbd',
    pantsMid: '#3b578f',
    pantsDark: '#1c2a4a',
    shoeLight: '#f0f4fa',
    shoeMid: '#b6c2d4',
    shoeSole: '#2b3240',
    longHair: true,
    shorts: true,
  },
  asriel: {
    // ASRIEL — Blonde mohawk, shades, studded leather jacket over dark crimson shirt
    hairLight: '#fff0b3',
    hairMid: '#e3cc7d',
    hairMidDark: '#bfa352',
    hairDark: '#7a6328',
    brow: '#261b12',
    eyeIris: '#1f2633',
    skinLight: '#f7d2b4',
    skinMid: '#e8b691',
    skinShade: '#c98e67',
    skinOutline: '#7d3f21',
    jacketLight: '#3c4c63',
    jacketMid: '#243042',
    jacketSleeve: '#1b2433',
    jacketDark: '#0f141e',
    jacketAccent: '#9c2d3f',
    jacketZip: '#c8d6e8',
    cuff: '#1f232e',
    pantsLight: '#3d4554',
    pantsMid: '#272c38',
    pantsDark: '#13161d',
    shoeLight: '#4f3b31',
    shoeMid: '#362720',
    shoeSole: '#1a120f',
  },
  couda: {
    // COUDA — Dreadlocks, cyan/teal tactical vest, black armor pads & cargo pants
    hairLight: '#4a3126',
    hairMid: '#2e1d16',
    hairMidDark: '#21130e',
    hairDark: '#120a07',
    brow: '#140c08',
    eyeIris: '#3b6e3c',
    skinLight: '#965438',
    skinMid: '#7c4128',
    skinShade: '#5e2e1b',
    skinOutline: '#36170c',
    jacketLight: '#49ebda',
    jacketMid: '#24baa8',
    jacketSleeve: '#222630',
    jacketDark: '#11141c',
    jacketAccent: '#2ee0c5',
    jacketZip: '#6f7b91',
    cuff: '#1a1e26',
    pantsLight: '#343a47',
    pantsMid: '#222630',
    pantsDark: '#11141b',
    shoeLight: '#465261',
    shoeMid: '#262b36',
    shoeSole: '#12151c',
  },
  mike: {
    // MIKE — Orange backwards cap, goggles, dark scarf, mustard patched jacket, jeans
    hairLight: '#5c3b24',
    hairMid: '#3d2516',
    hairMidDark: '#29170c',
    hairDark: '#170c06',
    brow: '#29170c',
    eyeIris: '#364559',
    skinLight: '#f7d1b2',
    skinMid: '#e8b590',
    skinShade: '#c98e67',
    skinOutline: '#7d3e1e',
    jacketLight: '#ebbd44',
    jacketMid: '#c99724',
    jacketSleeve: '#9c6f12',
    jacketDark: '#573b08',
    jacketAccent: '#e05824',
    jacketZip: '#c7cdd9',
    cuff: '#593c14',
    pantsLight: '#4e6380',
    pantsMid: '#33445c',
    pantsDark: '#1a2433',
    shoeLight: '#ede3cf',
    shoeMid: '#29303d',
    shoeSole: '#171a21',
  },
  jade: {
    // JADE — Messy ginger hair, emerald eyes, headphones, purple hoodie & crossbody strap
    hairLight: '#e0723b',
    hairMid: '#bf4c1d',
    hairMidDark: '#8f300c',
    hairDark: '#591a05',
    brow: '#6e2309',
    eyeIris: '#249c5e',
    skinLight: '#fae0c8',
    skinMid: '#edc2a1',
    skinShade: '#cf9874',
    skinOutline: '#874b27',
    jacketLight: '#c44cd9',
    jacketMid: '#962eb8',
    jacketSleeve: '#6f1d8c',
    jacketDark: '#3b0c4d',
    jacketAccent: '#f08242',
    jacketZip: '#cfd6e3',
    cuff: '#272a36',
    pantsLight: '#454a57',
    pantsMid: '#2c303b',
    pantsDark: '#16181f',
    shoeLight: '#e3e8f0',
    shoeMid: '#733cb8',
    shoeSole: '#241a38',
  },
  rin: {
    // RIN — Dark hood, crimson bandana mask, dark hoodie with red chest harness
    hairLight: '#4a3128',
    hairMid: '#2e1d17',
    hairMidDark: '#1f120e',
    hairDark: '#120a07',
    brow: '#1c110d',
    eyeIris: '#334d6e',
    skinLight: '#f7d1b2',
    skinMid: '#e8b590',
    skinShade: '#c98e67',
    skinOutline: '#7d3e1e',
    jacketLight: '#464c59',
    jacketMid: '#2f3440',
    jacketSleeve: '#222630',
    jacketDark: '#13161d',
    jacketAccent: '#b5283d',
    jacketZip: '#8b94a8',
    cuff: '#1a1d24',
    pantsLight: '#363a42',
    pantsMid: '#24272e',
    pantsDark: '#12141a',
    shoeLight: '#d9dde6',
    shoeMid: '#b5283d',
    shoeSole: '#1c1f26',
  },
};

function tintHexTowardRootGreen(hex: string, amount: number): string {
  if (amount <= 0.01 || !hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) {
    return hex;
  }
  const full =
    hex.length === 4
      ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
      : hex;
  const r = parseInt(full.slice(1, 3), 16);
  const g = parseInt(full.slice(3, 5), 16);
  const b = parseInt(full.slice(5, 7), 16);
  const t = Math.max(0, Math.min(0.84, amount * 0.84));
  const nr = Math.round(r + (64 - r) * t);
  const ng = Math.round(g + (168 - g) * t);
  const nb = Math.round(b + (58 - b) * t);
  return `rgb(${nr}, ${ng}, ${nb})`;
}

function drawDetailedCharacterBody(
  ctx: CanvasRenderingContext2D,
  cx: number,
  by: number,
  colorId: Player['colorId'],
  facingUp: boolean,
  lookX: number,
  step: number,
  bodyBob: number,
  rootGreen = 0
) {
  const pal = CHARACTER_SPRITE_PALETTES[colorId] ?? CHARACTER_SPRITE_PALETTES.red;
  const px = (dx: number, dy: number, w: number, h: number, col: string) => {
    ctx.fillStyle =
      rootGreen > 0.01
        ? tintHexTowardRootGreen(col, col === '#ffffff' ? rootGreen * 0.35 : rootGreen)
        : col;
    ctx.fillRect(cx + dx, by + dy, w, h);
  };

  // Ground shadow base (like Stardew pedestal shadow)
  ctx.fillStyle = 'rgba(20, 24, 30, 0.58)';
  ctx.fillRect(cx - 7, by - 3, 14, 4);

  // Use aligned compact remastered character sprite when ready (keep procedural path for DLC root tinting)
  if (rootGreen <= 0.01) {
    ensureRemasterAssetsLoaded();
    const viewKey = facingUp ? 'back' : 'front';
    const baseKey = `${colorId}_${viewKey}`;

    // Use dedicated front/back walk animation sprites when available (new characters)
    if (REMASTER_WALK_CHAR_KEYS.has(colorId) && Math.abs(step) > 0.25) {
      const walkIdx = step > 0.25 ? 1 : 2;
      const walkImg = remasterCharImages.get(`${baseKey}_walk${walkIdx}`);
      if (walkImg && walkImg.complete && walkImg.naturalWidth > 0) {
        const extraTopWorld = Math.max(0, (walkImg.naturalHeight - 60) * 0.5);
        const bobWorld = Math.min(1, bodyBob);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
          walkImg,
          0,
          0,
          walkImg.naturalWidth,
          walkImg.naturalHeight,
          cx - 8,
          by - 31 - extraTopWorld - bobWorld,
          16,
          walkImg.naturalHeight * 0.5
        );
        ctx.restore();
        return;
      }
    }

    const remasterImg = remasterCharImages.get(baseKey);
    if (remasterImg && remasterImg.complete && remasterImg.naturalWidth > 0) {
      const extraSrcY = Math.max(0, remasterImg.naturalHeight - 60);
      const extraTopWorld = extraSrcY * 0.5;
      const splitSrcY = 44 + extraSrcY;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      // Simple alternating leg walk cycle: left up/right down -> left down/right up
      const legLeftOff = step > 0.25 ? -2 : step < -0.25 ? 1 : 0;
      const legRightOff = step < -0.25 ? -2 : step > 0.25 ? 1 : 0;
      const baseLeftX = cx - 8;
      const baseTopY = by - 31 - extraTopWorld - bodyBob;
      const legBaseY = by - 9; // sy=44+extraSrcY (top of legs, below jacket hem)

      // Stretch top row of thigh cleanly whenever a leg steps down so no gap opens below the jacket
      if (legLeftOff + bodyBob > 0) {
        ctx.drawImage(remasterImg, 0, splitSrcY, 16, 2, baseLeftX, legBaseY - bodyBob, 8, legLeftOff + bodyBob + 1);
      }
      if (legRightOff + bodyBob > 0) {
        ctx.drawImage(remasterImg, 16, splitSrcY, 16, 2, baseLeftX + 8, legBaseY - bodyBob, 8, legRightOff + bodyBob + 1);
      }

      // Draw left leg, right leg, then upper body on top so raised legs tuck smoothly under jacket hem
      ctx.drawImage(remasterImg, 0, splitSrcY, 16, 16, baseLeftX, legBaseY + legLeftOff, 8, 8);
      ctx.drawImage(remasterImg, 16, splitSrcY, 16, 16, baseLeftX + 8, legBaseY + legRightOff, 8, 8);
      ctx.drawImage(remasterImg, 0, 0, 32, splitSrcY, baseLeftX, baseTopY, 16, splitSrcY * 0.5);
      ctx.restore();
      return;
    }
  }

  const leftLegOff = step > 0.25 ? -2 : step < -0.25 ? 1 : 0;
  const rightLegOff = step < -0.25 ? -2 : step > 0.25 ? 1 : 0;
  const leftArmOff = step < -0.25 ? -1 : step > 0.25 ? 1 : 0;
  const rightArmOff = step > 0.25 ? -1 : step < -0.25 ? 1 : 0;

  // --- LEGS & SNEAKERS / BOOTS (rows -9 to -1) ---
  // Inner gap shadow between thighs
  px(-1, -9, 2, pal.shorts ? 2 : 5, pal.pantsDark);

  const lColDark = pal.shorts ? pal.skinOutline : pal.pantsDark;
  const lColMid = pal.shorts ? pal.skinMid : pal.pantsMid;
  const lColLight = pal.shorts ? pal.skinLight : pal.pantsLight;

  // Left leg
  px(-5, -9 + leftLegOff, 1, 6, lColDark);
  px(-4, -9 + leftLegOff, 2, 6, lColMid);
  px(-2, -9 + leftLegOff, 1, 6, lColLight);
  if (pal.shorts) {
    // Denim shorts upper thigh cuff
    px(-5, -9 + leftLegOff, 4, 3, pal.pantsMid);
    px(-4, -9 + leftLegOff, 2, 2, pal.pantsLight);
    px(-5, -7 + leftLegOff, 4, 1, pal.pantsDark);
  }
  // Left shoe
  px(-5, -4 + leftLegOff, 1, 1, pal.shoeMid);
  px(-4, -4 + leftLegOff, 2, 1, pal.shoeLight);
  px(-2, -4 + leftLegOff, 1, 1, pal.shoeMid);
  px(-5, -3 + leftLegOff, 4, 1, pal.shoeMid);
  px(-4, -3 + leftLegOff, 1, 1, pal.shoeLight);
  px(-5, -2 + leftLegOff, 4, 1, pal.shoeSole);

  // Right leg
  px(1, -9 + rightLegOff, 1, 6, lColLight);
  px(2, -9 + rightLegOff, 2, 6, lColMid);
  px(4, -9 + rightLegOff, 1, 6, lColDark);
  if (pal.shorts) {
    px(1, -9 + rightLegOff, 4, 3, pal.pantsMid);
    px(2, -9 + rightLegOff, 2, 2, pal.pantsLight);
    px(1, -7 + rightLegOff, 4, 1, pal.pantsDark);
  }
  // Right shoe
  px(1, -4 + rightLegOff, 1, 1, pal.shoeMid);
  px(2, -4 + rightLegOff, 2, 1, pal.shoeLight);
  px(4, -4 + rightLegOff, 1, 1, pal.shoeMid);
  px(1, -3 + rightLegOff, 4, 1, pal.shoeMid);
  px(3, -3 + rightLegOff, 1, 1, pal.shoeLight);
  px(1, -2 + rightLegOff, 4, 1, pal.shoeSole);

  // --- TORSO JACKET & ARMS (rows -18 to -10) ---
  const ty = -bodyBob;
  // Dark jacket hem & base silhouette
  px(-5, -18 + ty, 10, 9, pal.jacketMid);
  px(-5, -10 + ty, 10, 1, pal.jacketDark);

  // Collar / shoulders
  px(-5, -18 + ty, 2, 1, pal.jacketDark);
  px(3, -18 + ty, 2, 1, pal.jacketDark);
  px(-3, -18 + ty, 6, 1, pal.jacketLight);

  if (!facingUp) {
    if (colorId === 'blue') {
      // ELLEN — Hoodie collar, drawstrings & front kangaroo pocket
      px(-3, -18 + ty, 6, 1, pal.jacketAccent);
      px(-2, -17 + ty, 1, 3, pal.jacketAccent);
      px(1, -17 + ty, 1, 3, pal.jacketAccent);
      px(-3, -13 + ty, 6, 3, pal.jacketDark);
      px(-2, -12 + ty, 4, 2, pal.jacketSleeve);
    } else if (colorId === 'green') {
      // STEVE — Distinct casual layered t-shirt with bright cream inner chest band & hem
      px(-2, -17 + ty, 4, 1, '#f2f0e4');
      px(-4, -15 + ty, 8, 2, '#f2f0e4');
      px(-3, -15 + ty, 6, 1, pal.jacketAccent);
      px(-5, -11 + ty, 10, 1, '#f2f0e4');
      px(-5, -13 + ty, 1, 2, pal.jacketDark);
      px(4, -13 + ty, 1, 2, pal.jacketDark);
    } else if (colorId === 'gold') {
      // TOBI — Rugged ranger vest over dark inner shirt with brass-buckled leather belt
      px(-2, -17 + ty, 4, 7, '#2c292b');
      px(-5, -17 + ty, 3, 7, pal.jacketMid);
      px(2, -17 + ty, 3, 7, pal.jacketMid);
      px(-4, -15 + ty, 2, 2, pal.jacketLight);
      px(2, -15 + ty, 2, 2, pal.jacketLight);
      px(-4, -14 + ty, 1, 1, pal.jacketAccent);
      px(-5, -11 + ty, 10, 1, '#4f3319');
      px(-1, -11 + ty, 2, 1, '#f5d469');
    } else if (colorId === 'jessica') {
      // JESSICA — Cropped teal windbreaker with coral chevron chest stripe & zipper
      px(-2, -17 + ty, 4, 1, pal.jacketDark);
      px(-5, -15 + ty, 10, 1, pal.jacketAccent);
      px(-4, -14 + ty, 8, 1, pal.jacketLight);
      px(0, -16 + ty, 1, 6, pal.jacketZip);
      px(-5, -12 + ty, 2, 2, pal.jacketDark);
      px(3, -12 + ty, 2, 2, pal.jacketDark);
    } else {
      // JEAN — Red varsity jacket with diagonal utility strap, badge & cream zipper
      px(-2, -17 + ty, 4, 1, pal.jacketDark);
      for (let zy = 0; zy < 6; zy++) {
        px(0, -16 + zy + ty, 2, 1, zy % 2 === 0 ? pal.jacketZip : pal.jacketDark);
      }
      // Diagonal strap across chest
      px(-4, -17 + ty, 1, 2, '#5c341d');
      px(-3, -15 + ty, 1, 2, '#5c341d');
      px(-2, -13 + ty, 1, 2, '#5c341d');
      px(-1, -11 + ty, 1, 1, '#5c341d');
      // Varsity chest badge
      px(2, -16 + ty, 2, 2, pal.jacketAccent);
      px(-5, -13 + ty, 2, 3, pal.jacketDark);
      px(3, -13 + ty, 2, 3, pal.jacketDark);
    }
  } else {
    // Jacket back details per character
    px(-4, -17 + ty, 8, 6, pal.jacketMid);
    if (colorId === 'blue') {
      // Ellen hood resting on upper back
      px(-4, -18 + ty, 8, 3, pal.jacketLight);
      px(-3, -15 + ty, 6, 1, pal.jacketDark);
    } else if (colorId === 'green') {
      // Steve t-shirt horizontal stripe across back
      px(-5, -15 + ty, 10, 2, '#f2f0e4');
      px(-4, -15 + ty, 8, 1, pal.jacketAccent);
    } else if (colorId === 'gold') {
      // Tobi belt + vest seam on back
      px(-5, -11 + ty, 10, 1, '#4f3319');
      px(-3, -16 + ty, 1, 5, pal.jacketDark);
      px(2, -16 + ty, 1, 5, pal.jacketDark);
    } else if (colorId === 'jessica') {
      px(-5, -15 + ty, 10, 1, pal.jacketAccent);
      px(-2, -14 + ty, 4, 3, pal.jacketLight);
    } else {
      // Jean varsity diagonal strap on back
      px(-3, -16 + ty, 1, 5, pal.jacketDark);
      px(2, -16 + ty, 1, 5, pal.jacketDark);
      px(-2, -15 + ty, 4, 4, pal.jacketLight);
      px(3, -17 + ty, 1, 2, '#5c341d');
      px(2, -15 + ty, 1, 2, '#5c341d');
    }
  }

  // Left arm (shoulder + sleeve + forearm skin + cuff)
  const leftSleeveColor = colorId === 'red' ? '#f0e6d0' : pal.jacketSleeve;
  const rightSleeveColor = colorId === 'red' ? '#f0e6d0' : pal.jacketSleeve;
  const sleeveH = colorId === 'green' ? 2 : 3;
  px(-7, -17 + ty + leftArmOff, 2, 2, colorId === 'red' ? '#f5efe0' : pal.jacketLight);
  px(-6, -17 + ty + leftArmOff, 1, 1, pal.jacketAccent); // Shoulder stripe
  px(-8, -15 + ty + leftArmOff, 2, sleeveH, leftSleeveColor);
  px(-7, -15 + ty + leftArmOff, 1, sleeveH, colorId === 'red' ? '#e3d6ba' : pal.jacketMid);
  px(-6, -15 + ty + leftArmOff, 1, sleeveH, colorId === 'red' ? '#c9b898' : pal.jacketDark);
  px(-8, -15 + sleeveH + ty + leftArmOff, 1, 5 - sleeveH, pal.skinMid);
  px(-7, -15 + sleeveH + ty + leftArmOff, 2, 5 - sleeveH, pal.skinLight);
  px(-8, -10 + ty + leftArmOff, 2, 1, colorId === 'green' ? '#f2f0e4' : pal.cuff);
  px(-6, -11 + ty + leftArmOff, 1, 1, pal.skinShade);

  // Right arm (shoulder + sleeve + forearm skin + cuff)
  px(5, -17 + ty + rightArmOff, 2, 2, colorId === 'red' ? '#f5efe0' : pal.jacketLight);
  px(5, -17 + ty + rightArmOff, 1, 1, pal.jacketAccent); // Shoulder stripe
  px(6, -15 + ty + rightArmOff, 2, sleeveH, rightSleeveColor);
  px(5, -15 + ty + rightArmOff, 1, sleeveH, colorId === 'red' ? '#c9b898' : pal.jacketDark);
  px(6, -15 + sleeveH + ty + rightArmOff, 2, 5 - sleeveH, pal.skinLight);
  px(7, -15 + sleeveH + ty + rightArmOff, 1, 5 - sleeveH, pal.skinMid);
  px(6, -10 + ty + rightArmOff, 2, 1, colorId === 'green' ? '#f2f0e4' : pal.cuff);
  px(5, -11 + ty + rightArmOff, 1, 1, pal.skinShade);

  // --- HEAD: NECK, FACE, EYES, HAIR (rows -29 to -19) ---
  // Neck & chin
  px(-2, -19 + ty, 4, 1, pal.skinShade);
  px(-3, -19 + ty, 1, 1, pal.skinOutline);
  px(2, -19 + ty, 1, 1, pal.skinOutline);

  // Face jaw & cheeks
  px(-4, -21 + ty, 8, 2, pal.skinMid);
  px(-3, -20 + ty, 6, 1, pal.skinLight);
  px(-5, -21 + ty, 1, 1, pal.skinOutline);
  px(4, -21 + ty, 1, 1, pal.skinOutline);
  px(-4, -20 + ty, 1, 1, pal.skinOutline);
  px(3, -20 + ty, 1, 1, pal.skinOutline);
  if (pal.stubble && !facingUp) {
    px(-3, -21 + ty, 6, 1, pal.skinShade);
    px(-2, -20 + ty, 4, 1, pal.skinShade);
  }

  // Upper face + ears
  px(-5, -25 + ty, 10, 4, pal.skinLight);
  px(-6, -24 + ty, 1, 2, pal.skinMid); // Left ear
  px(5, -24 + ty, 1, 2, pal.skinMid);  // Right ear
  px(-5, -22 + ty, 1, 1, pal.skinOutline);
  px(4, -22 + ty, 1, 1, pal.skinOutline);

  if (!facingUp) {
    // Nose bridge subtle shade
    px(-1, -22 + ty, 2, 1, pal.skinMid);

    // Eyes (both eyes always retain sclera + colored iris at every frontal angle)
    const eyeShift = Math.max(-1, Math.min(1, lookX));
    // Left eye (2x3)
    px(-4, -25 + ty, 2, 1, pal.brow);
    px(-4, -24 + ty, 1, 2, eyeShift < 0 ? pal.eyeIris : '#ffffff');
    px(-3, -24 + ty, 1, 2, eyeShift < 0 ? '#ffffff' : pal.eyeIris);
    px(-3, -22 + ty, 1, 1, pal.skinShade);

    // Right eye (2x3)
    px(2, -25 + ty, 2, 1, pal.brow);
    px(2, -24 + ty, 1, 2, eyeShift > 0 ? '#ffffff' : pal.eyeIris);
    px(3, -24 + ty, 1, 2, eyeShift > 0 ? pal.eyeIris : '#ffffff');
    px(2, -22 + ty, 1, 1, pal.skinShade);
  }

  // Sculpted Hair Crown & Bangs (rows -29 to -24)
  px(-4, -29 + ty, 8, 1, pal.hairDark);
  px(-2, -29 + ty, 4, 1, pal.hairMidDark);
  px(-5, -28 + ty, 10, 1, pal.hairMid);
  px(-3, -28 + ty, 5, 1, pal.hairLight);
  px(-6, -27 + ty, 12, 2, pal.hairMid);
  px(-5, -27 + ty, 5, 1, pal.hairLight);
  px(2, -27 + ty, 3, 1, pal.hairMidDark);

  // Side hair contour & character-distinct silhouette tufts
  px(-7, -26 + ty, 1, 2, pal.hairDark);
  px(6, -26 + ty, 1, 2, pal.hairDark);
  px(-6, -25 + ty, 12, 1, pal.hairMidDark);
  px(-5, -25 + ty, 3, 1, pal.hairMid);
  px(-6, -24 + ty, 1, 1, pal.hairDark);
  px(5, -24 + ty, 1, 1, pal.hairDark);

  if (colorId === 'green') {
    // STEVE — Spiky upright crown tuft & asymmetrical flick
    px(-2, -30 + ty, 3, 1, pal.hairMid);
    px(1, -30 + ty, 2, 1, pal.hairLight);
    px(7, -26 + ty, 1, 1, pal.hairDark);
    px(-3, -25 + ty, 2, 1, pal.hairMid);
    px(2, -25 + ty, 3, 1, pal.hairMidDark);
  } else if (colorId === 'blue') {
    // ELLEN — Soft rounded crown + distinct front side lock (mecha frontal)
    px(-8, -26 + ty, 1, 1, pal.hairMid);
    if (!facingUp) {
      px(-2, -25 + ty, 3, 1, pal.hairLight);
      px(-1, -24 + ty, 2, 1, pal.hairMid);
      px(0, -23 + ty, 1, 2, pal.hairLight);
      px(1, -24 + ty, 1, 1, pal.hairDark);
    }
  } else if (colorId === 'gold') {
    // TOBI — Tousled ranger hair swept back from forehead
    px(-5, -29 + ty, 3, 1, pal.hairMid);
    px(3, -29 + ty, 2, 1, pal.hairDark);
    px(-4, -25 + ty, 2, 1, pal.hairDark);
    px(3, -25 + ty, 2, 1, pal.hairMidDark);
  } else if (colorId === 'jessica') {
    // JESSICA — Side-swept copper bangs + bright hair clip
    px(-8, -26 + ty, 1, 1, pal.hairDark);
    if (!facingUp) {
      px(-3, -25 + ty, 5, 1, pal.hairLight);
      px(1, -24 + ty, 3, 1, pal.hairMid);
      px(-4, -26 + ty, 2, 1, '#f5d469'); // Hair clip
    }
  } else {
    // JEAN — Iconic side flick tuft + uneven forehead bangs
    px(-8, -26 + ty, 1, 1, pal.hairDark);
    px(-2, -25 + ty, 3, 1, pal.hairMid);
    px(4, -25 + ty, 2, 1, pal.hairMidDark);
  }

  // Character-specific headband details (Jean)
  if (pal.headband) {
    px(-6, -26 + ty, 12, 1, pal.headband);
    if (pal.headbandLight) px(-3, -26 + ty, 4, 1, pal.headbandLight);
    if (facingUp) {
      // Red bandana knot tail behind head
      px(-1, -25 + ty, 2, 2, pal.headband);
      px(-2, -24 + ty, 1, 2, pal.headbandLight ?? pal.headband);
      px(1, -24 + ty, 1, 2, pal.headband);
    }
  }

  if (pal.longHair) {
    // Flowing long side hair locks framing cheeks and shoulders (Ellen & Jessica)
    const hairLen = pal.shorts ? 9 : 6;
    px(-7, -24 + ty, 2, hairLen, pal.hairDark);
    px(-6, -24 + ty, 1, hairLen, pal.hairMid);
    px(5, -24 + ty, 2, hairLen, pal.hairDark);
    px(5, -24 + ty, 1, hairLen - 1, pal.hairMid);
    if (pal.shorts) {
      // Extra long windswept copper-red locks cascading past shoulders
      px(-8, -22 + ty, 1, 6, pal.hairMidDark);
      px(7, -22 + ty, 1, 5, pal.hairMidDark);
      px(-6, -18 + ty, 2, 3, pal.hairLight);
      px(5, -18 + ty, 2, 3, pal.hairLight);
    }
    if (facingUp) {
      px(-5, -25 + ty, 10, pal.shorts ? 12 : 8, pal.hairMid);
      px(-4, -24 + ty, 8, pal.shorts ? 10 : 6, pal.hairLight);
      px(-5, (pal.shorts ? -14 : -18) + ty, 10, 2, pal.hairDark);
    }
  } else if (facingUp) {
    // Full back-of-head hair silhouette when facing away
    px(-5, -25 + ty, 10, 4, pal.hairMidDark);
    px(-4, -24 + ty, 8, 2, pal.hairMid);
    px(-4, -21 + ty, 8, 1, pal.hairDark);
  }
}

/**
 * Pixel-Art Character Sprite (Stardew-inspired head/hair/eyes/torso/arms/legs)
 */
export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number,
  isCoop = false,
  carriedPlayerColorId?: Player['colorId'],
  showHeldEquipment = true
) {
  const rattleOffset = (player.rattleTimer ?? 0) > 0 ? Math.round(Math.sin(time * 78) * 3) : 0;
  const x = Math.round(player.x) + rattleOffset;
  const y = Math.round(player.y);
  const theme = PLAYER_COLORS[player.colorId] ?? PLAYER_COLORS.red;
  const pal = CHARACTER_SPRITE_PALETTES[player.colorId] ?? CHARACTER_SPRITE_PALETTES.red;

  if (player.eliminated) {
    ctx.fillStyle = 'rgba(72, 12, 14, 0.52)';
    ctx.fillRect(x - 10, y - 3, 20, 7);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - 6, y - 1, 12, 4);
    ctx.fillStyle = pal.jacketMid;
    ctx.fillRect(x - 5, y - 3, 10, 4);
    ctx.fillStyle = pal.hairMid;
    ctx.fillRect(x - 4, y - 4, 6, 3);
    return;
  }

  if (player.downed) {
    if (player.carriedByPlayerId !== null) {
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 12, y - 3, 24, 7);
    // Prone character (shoes/legs -> jacket -> head with hair)
    ctx.fillStyle = pal.pantsMid;
    ctx.fillRect(x + 2, y - 5, 8, 5);
    ctx.fillStyle = pal.shoeMid;
    ctx.fillRect(x + 9, y - 5, 3, 5);
    ctx.fillStyle = pal.jacketMid;
    ctx.fillRect(x - 5, y - 6, 8, 6);
    ctx.fillStyle = pal.skinMid;
    ctx.fillRect(x - 12, y - 7, 7, 6);
    ctx.fillStyle = pal.hairMid;
    ctx.fillRect(x - 13, y - 8, 5, 6);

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
    ctx.fillStyle = pal.jacketDark;
    ctx.fillRect(x - 6, y - 5, 12, 5);
    return;
  }

  if (player.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0) {
    return;
  }

  const isMoving = Math.abs(player.vx) > 1 || Math.abs(player.vy) > 1;
  const step = isMoving ? Math.sin(player.walkPhase) : 0;
  const bodyBob = isMoving ? Math.round(Math.abs(Math.sin(player.walkPhase)) * 1.5) : 0;
  const facingUp = Math.sin(player.aimAngle) < -0.25;
  const lookX = Math.round(Math.cos(player.aimAngle) * 1.2);
  const rootGreen =
    (player.rootedTimer ?? 0) > 0
      ? 1
      : Math.max(0, Math.min(1, ((player.rootMeter ?? 0) - 5) / 95));

  drawDetailedCharacterBody(ctx, x, y, player.colorId, facingUp, lookX, step, bodyBob, rootGreen);

  if (showHeldEquipment) {
    // Carried downed teammate, heavy trunk(s), swinging torch/axe, or weapon
    if (carriedPlayerColorId) {
      const cPal = CHARACTER_SPRITE_PALETTES[carriedPlayerColorId] ?? CHARACTER_SPRITE_PALETTES.blue;
      ctx.fillStyle = cPal.pantsMid;
      ctx.fillRect(x + 2, y - 33 - bodyBob, 8, 5);
      ctx.fillStyle = cPal.jacketMid;
      ctx.fillRect(x - 6, y - 34 - bodyBob, 9, 6);
      ctx.fillStyle = cPal.skinMid;
      ctx.fillRect(x - 12, y - 35 - bodyBob, 6, 5);
      ctx.fillStyle = cPal.hairMid;
      ctx.fillRect(x - 13, y - 36 - bodyBob, 5, 5);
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
      drawVoxel(ctx, x - 12, y - 33 - bodyBob, 24, 8, 7, '#874c26', '#4a2610', '#ab683a');
      ctx.fillStyle = '#e8bd82';
      ctx.fillRect(x + 8, y - 38 - bodyBob, 4, 6);
      ctx.fillStyle = '#b57c45';
      ctx.fillRect(x + 9, y - 36 - bodyBob, 2, 2);
      if (player.carriedTrunks >= 2) {
        drawVoxel(ctx, x - 12, y - 42 - bodyBob, 24, 8, 7, '#99582e', '#572d14', '#bd7646');
        ctx.fillStyle = '#f2c991';
        ctx.fillRect(x + 8, y - 47 - bodyBob, 4, 6);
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
  }

  // Active raised portable torch held in off-hand when not swinging it
  if (showHeldEquipment && player.torchActive && player.torchSwingTimer <= 0 && !carriedPlayerColorId && player.carriedTrunks === 0) {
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
      ? Math.max(0, Math.min(1, player.chainsawOverheatTimer / 4.0))
      : Math.max(0, Math.min(1, player.chainsawHeatTimer / 2.5));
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
  paletteOverride?: Record<string, string>,
  remasterKeyOverride?: string
) {
  const rows = sprite.rows;
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  if (w === 0 || h === 0) return;

  ensureRemasterAssetsLoaded();
  const remasterKey =
    remasterKeyOverride ??
    (paletteOverride === STARTER_REVOLVER_RELOAD_PALETTE
      ? 'starter_reload'
      : SPRITE_MATRIX_REMASTER_KEY.get(sprite));
  if (remasterKey) {
    const rImg = remasterWeaponImages.get(remasterKey);
    if (rImg && rImg.complete && rImg.naturalWidth > 0) {
      const scale = Math.max(1, pixelScale);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(Math.round(worldX), Math.round(worldY));
      ctx.rotate(angle);
      if (flipY) ctx.scale(1, -1);
      ctx.drawImage(
        rImg,
        -sprite.pivotX * scale,
        -sprite.pivotY * scale,
        w * scale,
        h * scale
      );
      ctx.restore();
      return;
    }
  }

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
  torch: STARTER_REVOLVER_SPRITE,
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

// Register exact remaster PNG keys against each weapon matrix for zero-alignment-drift rendering
(Object.entries(WEAPON_ICON_SPRITES) as Array<[WeaponId, PixelSpriteMatrix]>).forEach(
  ([id, mat]) => {
    SPRITE_MATRIX_REMASTER_KEY.set(mat, id);
  }
);
SPRITE_MATRIX_REMASTER_KEY.set(STARTER_REVOLVER_SPRITE, 'starter');
SPRITE_MATRIX_REMASTER_KEY.set(AXE_SPRITE, 'axe');
SPRITE_MATRIX_REMASTER_KEY.set(BOW_DRAWN_SPRITE, 'bow_drawn');
SPRITE_MATRIX_REMASTER_KEY.set(BOW_UNLOADED_SPRITE, 'bow_unloaded');
SPRITE_MATRIX_REMASTER_KEY.set(CROSSBOW_RELOAD_SPRITE, 'crossbow_reload');
SPRITE_MATRIX_REMASTER_KEY.set(SLINGSHOT_RELOAD_SPRITE, 'slingshot_reload');
SPRITE_MATRIX_REMASTER_KEY.set(ARROW_PROJECTILE_SPRITE, 'arrow');
SPRITE_MATRIX_REMASTER_KEY.set(BOLT_PROJECTILE_SPRITE, 'bolt');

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
  bobPhase = 0,
  extraAngle = 0
) {
  const bob = Math.round(Math.sin(time * 4.2 + bobPhase) * 2.0);
  const x = Math.round(wx);
  const y = Math.round(wy);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.46)';
  if (Math.abs(extraAngle) > 0.4) {
    ctx.fillRect(x - 3, y - 8, 6, 16);
  } else {
    ctx.fillRect(x - 10, y + 2, 20, 5);
  }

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

  drawPixelSpriteRotated(
    ctx,
    centeredGround,
    x,
    y - Math.round(h / 2) + 2 + bob,
    -0.15 + extraAngle,
    false,
    1,
    undefined,
    weaponId
  );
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
  const fitScale = Math.min((width - 6) / sw, (height - 6) / sh);
  const pixelScale = Math.max(1, Math.floor(fitScale));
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

  ensureRemasterAssetsLoaded();
  const rImg = remasterWeaponImages.get(weaponId);
  const hasRemaster = Boolean(rImg && rImg.complete && rImg.naturalWidth > 0);
  drawPixelSpriteRotated(
    ctx,
    centeredSprite,
    cx,
    cy,
    -0.18,
    false,
    hasRemaster ? Math.max(1, Math.floor(fitScale * 2) / 2) : pixelScale,
    undefined,
    weaponId
  );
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

let zombieVariantCanvas: HTMLCanvasElement | null = null;
let zombieVariantCtx: CanvasRenderingContext2D | null = null;

function drawZombieBody(ctx: CanvasRenderingContext2D, z: Zombie, time: number) {
  if ((z.isRed || z.isGreenGlowing) && z.hitFlash <= 0) {
    if (!zombieVariantCanvas && typeof document !== 'undefined') {
      zombieVariantCanvas = document.createElement('canvas');
      zombieVariantCanvas.width = 64;
      zombieVariantCanvas.height = 64;
      zombieVariantCtx = zombieVariantCanvas.getContext('2d');
    }
    if (zombieVariantCanvas && zombieVariantCtx) {
      const rx = Math.round(z.x);
      const ry = Math.round(z.y);
      const pulse = 0.5 + 0.5 * Math.sin(time * 8 + z.id * 1.3);

      // Subtle glowing aura behind special variant zombies
      if (z.isGreenGlowing) {
        ctx.save();
        ctx.fillStyle = `rgba(95, 255, 110, ${(0.18 + pulse * 0.14).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(rx, ry - 10, z.kind === 'brute' ? 20 : 14, z.kind === 'brute' ? 16 : 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (z.isRed) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 42, 42, ${(0.16 + pulse * 0.1).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(rx, ry - 4, z.kind === 'brute' ? 18 : 12, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const zCtx = zombieVariantCtx;
      zCtx.clearRect(0, 0, 64, 64);
      drawZombieBodyCore(zCtx, { ...z, x: 32, y: 52, hitFlash: 0 }, time);
      const img = zCtx.getImageData(0, 0, 64, 64);
      const data = img.data;
      const isGreen = Boolean(z.isGreenGlowing);
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a < 200) continue; // Keep ground shadows & translucent steam/puddles intact
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (isGreen) {
          data[i] = Math.round(Math.pow(lum, 1.45) * 175);
          data[i + 1] = Math.min(255, Math.round(86 + Math.pow(lum, 0.58) * 169));
          data[i + 2] = Math.round(Math.pow(lum, 1.55) * 120);
        } else {
          data[i] = Math.min(255, Math.round(64 + Math.pow(lum, 0.68) * 191));
          data[i + 1] = Math.round(Math.pow(lum, 2.05) * 84);
          data[i + 2] = Math.round(Math.pow(lum, 2.05) * 76);
        }
      }
      zCtx.putImageData(img, 0, 0);
      ctx.drawImage(zombieVariantCanvas, rx - 32, ry - 52);

      // Bright pixel sparkle accent on glowing green zombies
      if (z.isGreenGlowing && z.emergeTimer <= 0) {
        const sparkX = rx + Math.round(Math.sin(time * 7 + z.id) * 7);
        const sparkY = ry - 22 - Math.round(Math.cos(time * 9 + z.id * 2) * 5);
        ctx.fillStyle = '#e8ffd1';
        ctx.fillRect(sparkX, sparkY, 2, 2);
      }
      return;
    }
  }

  drawZombieBodyCore(ctx, z, time);
}

function drawZombieBodyCore(ctx: CanvasRenderingContext2D, z: Zombie, time: number) {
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
    ctx.strokeStyle = p.red
      ? `rgba(255, 72, 72, ${alpha * 0.9})`
      : p.blue
        ? `rgba(110, 220, 255, ${alpha * 0.9})`
        : `rgba(255, 224, 128, ${alpha * 0.85})`;
    ctx.lineWidth = p.blue || p.red ? 5 : 3;
    ctx.beginPath();
    ctx.arc(Math.round(p.x), Math.round(p.y), Math.round(p.radius), 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = p.red
      ? `rgba(220, 32, 32, ${alpha * 0.24})`
      : p.blue
        ? `rgba(48, 165, 255, ${alpha * 0.22})`
        : `rgba(255, 165, 60, ${alpha * 0.16})`;
    ctx.beginPath();
    ctx.arc(Math.round(p.x), Math.round(p.y), Math.round(p.radius), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawDescendingStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  scale = 1,
  redLine = false
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const pulse = 0.5 + 0.5 * Math.sin(time * 8);
  ctx.save();
  ctx.translate(rx, ry);
  ctx.scale(scale, scale);

  // Outer star glow
  ctx.fillStyle = redLine
    ? `rgba(255, 92, 92, ${(0.28 + pulse * 0.22).toFixed(2)})`
    : `rgba(110, 224, 255, ${(0.26 + pulse * 0.2).toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(0, 0, 14 + pulse * 3, 0, Math.PI * 2);
  ctx.fill();

  const outer = redLine ? '#ff5959' : '#f5a623';
  const body = redLine ? '#ffaa44' : '#ffdf5c';
  const hi = '#fffbe0';

  // Crisp 12x12 pixel star centered at (0,0)
  const ox = -6;
  const oy = -6;
  ctx.fillStyle = outer;
  ctx.fillRect(ox + 5, oy + 0, 2, 2);
  ctx.fillRect(ox + 4, oy + 2, 4, 2);
  ctx.fillRect(ox + 0, oy + 4, 12, 2);
  ctx.fillRect(ox + 1, oy + 6, 10, 2);
  ctx.fillRect(ox + 2, oy + 8, 8, 2);
  ctx.fillRect(ox + 1, oy + 10, 3, 2);
  ctx.fillRect(ox + 8, oy + 10, 3, 2);

  ctx.fillStyle = body;
  ctx.fillRect(ox + 5, oy + 1, 2, 2);
  ctx.fillRect(ox + 4, oy + 3, 4, 2);
  ctx.fillRect(ox + 1, oy + 4, 10, 2);
  ctx.fillRect(ox + 2, oy + 6, 8, 2);
  ctx.fillRect(ox + 3, oy + 8, 6, 1);
  ctx.fillRect(ox + 2, oy + 9, 2, 2);
  ctx.fillRect(ox + 8, oy + 9, 2, 2);

  ctx.fillStyle = hi;
  ctx.fillRect(ox + 5, oy + 2, 1, 2);
  ctx.fillRect(ox + 2, oy + 4, 3, 1);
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
    blueFlame = false,
    extraFires: Array<{ x: number; y: number; radius: number; intensity?: number }> = [],
    zombieLights: Array<{ x: number; y: number; radius: number; tint: 'green' | 'red' }> = [],
    redFlame = false,
    coneLights: Array<{
      x: number;
      y: number;
      angle: number;
      halfFovRad: number;
      rangePx: number;
      intensity?: number;
    }> = [],
    noDarkness = false,
    discoMode = false
  ) {
    if (noDarkness && !discoMode) {
      return;
    }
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

    const hasMainFire = fireRadiusPx > 0;
    const isOut = fireFuel <= 0;
    const flicker = isOut ? 0 : Math.sin(time * 9.5) * 4.0 + Math.cos(time * 15.2) * 2.4;
    const fireRadius = hasMainFire ? Math.max(16, fireRadiusPx + flicker) * 0.5 : 0; // half-res units

    const fireR2 = fireRadius * fireRadius;
    const invFireR2 = fireRadius > 0 ? 1 / Math.max(1, fireR2) : 0;

    const hcx = cx * 0.5;
    const hcy = cy * 0.5;
    const halfPlayers = playerLights.map((p) => ({
      x: p.x * 0.5,
      y: (p.y - 10) * 0.5,
      r2: (p.radius * 0.5) * (p.radius * 0.5),
      invR2: 1 / Math.max(1, (p.radius * 0.5) * (p.radius * 0.5)),
    }));

    const halfExtraFires = extraFires
      .filter((ef) => ef.radius > 0)
      .map((ef, idx) => {
        const eFlick = Math.sin(time * 9.2 + idx * 2.3) * 3.8 + Math.cos(time * 14.5 + idx) * 2.1;
        const hr = Math.max(14, (ef.radius + eFlick) * 0.5);
        return {
          x: ef.x * 0.5,
          y: ef.y * 0.5,
          r2: hr * hr,
          invR2: 1 / Math.max(1, hr * hr),
          strength: ef.intensity ?? 1,
        };
      });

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

    const halfZombieLights = zombieLights.map((zl) => {
      const hr = Math.max(8, zl.radius * 0.5);
      return {
        x: zl.x * 0.5,
        y: (zl.y - 10) * 0.5,
        r2: hr * hr,
        invR2: 1 / Math.max(1, hr * hr),
        strength: zl.tint === 'green' ? 0.78 : 0.48,
      };
    });

    const halfCones = coneLights
      .filter((cl) => cl.rangePx > 4 && (cl.intensity ?? 1) > 0.01)
      .map((cl) => {
        const range = Math.max(8, cl.rangePx * 0.5);
        const halfFov = Math.max(0.08, Math.min(Math.PI * 0.85, cl.halfFovRad));
        return {
          x: cl.x * 0.5,
          y: cl.y * 0.5,
          dirX: Math.cos(cl.angle),
          dirY: Math.sin(cl.angle),
          range,
          r2: range * range,
          cosHalfFov: Math.cos(halfFov),
          invConeSpan: 1 / Math.max(0.02, 1 - Math.cos(halfFov)),
          strength: cl.intensity ?? 1,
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
        let light = 0;
        if (hasMainFire) {
          const dxF = x - hcx;
          const dF2 = dxF * dxF + dyF2;
          const fNorm = dF2 * invFireR2;
          if (fNorm < 1) light = 1 - Math.sqrt(fNorm);
        }

        for (let ei = 0; ei < halfExtraFires.length; ei++) {
          const ef = halfExtraFires[ei];
          const dxE = x - ef.x;
          const dyE = (y - ef.y) * 1.12;
          const dE2 = dxE * dxE + dyE * dyE;
          if (dE2 < ef.r2) {
            const eLight = (1 - Math.sqrt(dE2 * ef.invR2)) * ef.strength;
            if (eLight > light) light = eLight;
          }
        }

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

        for (let zi = 0; zi < halfZombieLights.length; zi++) {
          const hz = halfZombieLights[zi];
          const dxZ = x - hz.x;
          const dyZ = (y - hz.y) * 1.12;
          const dZ2 = dxZ * dxZ + dyZ * dyZ;
          if (dZ2 < hz.r2) {
            const zLight = (1 - Math.sqrt(dZ2 * hz.invR2)) * hz.strength;
            if (zLight > light) light = zLight;
          }
        }

        for (let ci = 0; ci < halfCones.length; ci++) {
          const hc = halfCones[ci];
          const dxC = x - hc.x;
          const dyC = y - hc.y;
          const dC2 = dxC * dxC + dyC * dyC;
          if (dC2 < hc.r2) {
            const dist = Math.sqrt(dC2);
            if (dist < 10) {
              const nearGlow = (1 - dist / 14) * hc.strength * 0.85;
              if (nearGlow > light) light = nearGlow;
            } else {
              const dot = (dxC * hc.dirX + dyC * hc.dirY) / dist;
              if (dot >= hc.cosHalfFov) {
                const radial = 1 - dist / hc.range;
                const angRatio = Math.min(1, (dot - hc.cosHalfFov) * hc.invConeSpan);
                const cLight = radial * (0.38 + 0.62 * Math.sqrt(angRatio)) * hc.strength;
                if (cLight > light) light = cLight;
              }
            }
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
    if (!noDarkness) {
      mainCtx.imageSmoothingEnabled = false;
      mainCtx.drawImage(this.lightCanvas, 0, 0, width, height);
    }

    if (
      (hasMainFire && (fireFuel > 15 || blueFlame || (redFlame && fireFuel > 0))) ||
      extraFires.length > 0 ||
      zombieLights.length > 0 ||
      coneLights.length > 0
    ) {
      mainCtx.globalCompositeOperation = 'lighter';
      if (hasMainFire && (fireFuel > 15 || blueFlame || (redFlame && fireFuel > 0))) {
        const intensity = Math.ceil((fireFuel / 100) * 6);
        const warmAlpha = 0.03 + intensity * 0.012;
        if (discoMode) {
          const hue = Math.round((time * 180) % 360);
          mainCtx.fillStyle = `hsla(${hue}, 95%, 60%, ${(warmAlpha + 0.14).toFixed(3)})`;
          const r = 46 + intensity * 16;
          mainCtx.beginPath();
          mainCtx.arc(Math.round(cx), Math.round(cy), r, 0, Math.PI * 2);
          mainCtx.fill();
        } else if (redFlame) {
          const r = 28 + intensity * 12;
          mainCtx.fillStyle = `rgba(255, 42, 42, ${warmAlpha + 0.06})`;
          mainCtx.beginPath();
          mainCtx.arc(Math.round(cx), Math.round(cy), r, 0, Math.PI * 2);
          mainCtx.fill();

          const outerR = Math.max(r, Math.round(fireRadiusPx * 0.48));
          mainCtx.fillStyle = `rgba(210, 24, 34, ${(0.07 + intensity * 0.01).toFixed(3)})`;
          mainCtx.beginPath();
          mainCtx.arc(Math.round(cx), Math.round(cy), outerR, 0, Math.PI * 2);
          mainCtx.fill();
        } else {
          mainCtx.fillStyle = blueFlame
            ? `rgba(48, 178, 255, ${warmAlpha + 0.04})`
            : `rgba(255, 130, 35, ${warmAlpha})`;
          const r = 28 + intensity * 12;
          mainCtx.beginPath();
          mainCtx.arc(Math.round(cx), Math.round(cy), r, 0, Math.PI * 2);
          mainCtx.fill();
        }
      }
      for (const ef of extraFires) {
        if (ef.radius <= 0) continue;
        const alpha = 0.045 + (ef.intensity ?? 1) * 0.045;
        if (discoMode) {
          const hue = Math.round((time * 210 + ef.x * 0.7 + ef.y * 0.5) % 360);
          mainCtx.fillStyle = `hsla(${hue}, 95%, 62%, ${(alpha + 0.14).toFixed(3)})`;
          mainCtx.beginPath();
          mainCtx.arc(Math.round(ef.x), Math.round(ef.y), Math.round(ef.radius * 0.55), 0, Math.PI * 2);
          mainCtx.fill();
        } else if (redFlame) {
          mainCtx.fillStyle = `rgba(235, 36, 36, ${(alpha + 0.04).toFixed(3)})`;
          mainCtx.beginPath();
          mainCtx.arc(Math.round(ef.x), Math.round(ef.y), Math.round(ef.radius * 0.45), 0, Math.PI * 2);
          mainCtx.fill();

          mainCtx.fillStyle = `rgba(195, 22, 32, ${(alpha * 0.55).toFixed(3)})`;
          mainCtx.beginPath();
          mainCtx.arc(Math.round(ef.x), Math.round(ef.y), Math.round(ef.radius * 0.68), 0, Math.PI * 2);
          mainCtx.fill();
        } else {
          mainCtx.fillStyle = blueFlame
            ? `rgba(48, 178, 255, ${alpha})`
            : `rgba(255, 130, 35, ${alpha})`;
          mainCtx.beginPath();
          mainCtx.arc(Math.round(ef.x), Math.round(ef.y), Math.round(ef.radius * 0.45), 0, Math.PI * 2);
          mainCtx.fill();
        }
      }
      for (const zl of zombieLights) {
        mainCtx.fillStyle =
          zl.tint === 'green' ? 'rgba(85, 255, 95, 0.14)' : 'rgba(255, 45, 45, 0.11)';
        mainCtx.beginPath();
        mainCtx.arc(Math.round(zl.x), Math.round(zl.y - 10), Math.round(zl.radius * 0.6), 0, Math.PI * 2);
        mainCtx.fill();
      }
      for (const cl of coneLights) {
        if (cl.rangePx <= 4 || (cl.intensity ?? 1) <= 0.01) continue;
        const inten = Math.max(0.15, Math.min(1.1, cl.intensity ?? 1));
        const endX = cl.x + Math.cos(cl.angle) * cl.rangePx * 0.85;
        const endY = cl.y + Math.sin(cl.angle) * cl.rangePx * 0.85;
        const grad = mainCtx.createLinearGradient(cl.x, cl.y, endX, endY);
        grad.addColorStop(0, `rgba(255, 236, 172, ${(0.14 * inten).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(255, 224, 140, ${(0.065 * inten).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(255, 224, 140, 0)');
        mainCtx.fillStyle = grad;
        mainCtx.beginPath();
        mainCtx.moveTo(cl.x, cl.y);
        mainCtx.arc(cl.x, cl.y, cl.rangePx * 0.9, cl.angle - cl.halfFovRad, cl.angle + cl.halfFovRad);
        mainCtx.closePath();
        mainCtx.fill();
      }
    }
    mainCtx.restore();
  }

  public renderMultiLights(
    mainCtx: CanvasRenderingContext2D,
    width: number,
    height: number,
    lights: Array<{
      x: number;
      y: number;
      radius: number;
      tint?: string;
      glowAlpha?: number;
      glowRadius?: number;
      maxIntensity?: number;
    }>,
    time: number,
    darkAlpha = 250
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

    const halfLights = lights.map((lt, idx) => {
      const flicker = Math.sin(time * 8.5 + idx * 2.1) * 3.2 + Math.cos(time * 13.7 + idx) * 1.8;
      const hr = Math.max(12, (lt.radius + flicker) * 0.5);
      const r2 = hr * hr;
      return {
        x: lt.x * 0.5,
        y: lt.y * 0.5,
        r2,
        invR2: 1 / Math.max(1, r2),
        maxIntensity: lt.maxIntensity ?? 1,
      };
    });

    const a0 = 0;
    const a1 = Math.round(darkAlpha * 0.2);
    const a2 = Math.round(darkAlpha * 0.52);
    const a3 = Math.round(darkAlpha * 0.82);
    const a4 = darkAlpha;

    const c0 = (a0 << 24) | 0x090604;
    const c1 = (a1 << 24) | 0x0a0706;
    const c2 = (a2 << 24) | 0x0a0605;
    const c3 = (a3 << 24) | 0x080504;
    const c4 = (a4 << 24) | 0x060403;

    let pIdx = 0;
    for (let y = 0; y < lh; y++) {
      const bayerRow = BAYER_4X4[y & 3];
      for (let x = 0; x < lw; x++) {
        let light = 0;
        for (let li = 0; li < halfLights.length; li++) {
          const hl = halfLights[li];
          const dx = x - hl.x;
          const dy = (y - hl.y) * 1.12;
          const d2 = dx * dx + dy * dy;
          if (d2 < hl.r2) {
            const v = (1 - Math.sqrt(d2 * hl.invR2)) * hl.maxIntensity;
            if (v > light) light = v;
          }
        }

        const threshold = (bayerRow[x & 3] + 0.5) / 16;
        const dithered = light * 4 + (threshold - 0.5) * 0.48;

        if (dithered >= 2.6) {
          buf[pIdx++] = c0;
        } else if (dithered >= 1.85) {
          buf[pIdx++] = c1;
        } else if (dithered >= 1.1) {
          buf[pIdx++] = c2;
        } else if (dithered >= 0.42) {
          buf[pIdx++] = c3;
        } else {
          buf[pIdx++] = c4;
        }
      }
    }

    this.lightCtx.putImageData(imgData, 0, 0);

    mainCtx.save();
    mainCtx.imageSmoothingEnabled = false;
    mainCtx.drawImage(this.lightCanvas, 0, 0, width, height);

    mainCtx.globalCompositeOperation = 'lighter';
    for (const lt of lights) {
      if ((lt.glowAlpha ?? 0.08) <= 0) continue;
      mainCtx.fillStyle = lt.tint ?? `rgba(255, 145, 45, ${lt.glowAlpha ?? 0.08})`;
      mainCtx.beginPath();
      mainCtx.arc(Math.round(lt.x), Math.round(lt.y), lt.glowRadius ?? 64, 0, Math.PI * 2);
      mainCtx.fill();
    }
    mainCtx.restore();
  }
}

function drawOutlinedRect(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  fill: string
) {
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(rx - 1, ry - 1, rw + 2, rh + 2);
  ctx.fillStyle = fill;
  ctx.fillRect(rx, ry, rw, rh);
}

export function drawCrosshair(
  ctx: CanvasRenderingContext2D,
  mx: number,
  my: number,
  reloadTimer: number,
  reloadDuration: number,
  colorId: PlayerColorId = 'red'
) {
  const x = Math.round(mx);
  const y = Math.round(my);

  const isReloading = reloadTimer > 0;
  const theme = PLAYER_COLORS[colorId] ?? PLAYER_COLORS.red;
  const mainCol = isReloading ? '#ffaa44' : theme.uiHex;
  const hiCol = isReloading ? '#ffe099' : '#fff7e6';

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.75, 0.75);

  if (colorId === 'blue') {
    // ELLEN (VIGIA): Sniper diamond-scope sight (scaled ~48x48)
    drawOutlinedRect(ctx, -16, -1, 8, 2, mainCol);
    drawOutlinedRect(ctx, 8, -1, 8, 2, mainCol);
    drawOutlinedRect(ctx, -1, -16, 2, 8, mainCol);
    drawOutlinedRect(ctx, -1, 8, 2, 8, mainCol);
    // Diamond corners
    const diagOffsets: Array<[number, number]> = [
      [-10, -2], [-8, -4], [-6, -6], [-4, -8], [-2, -10],
      [8, -2], [6, -4], [4, -6], [2, -8], [0, -10],
      [-10, 0], [-8, 2], [-6, 4], [-4, 6], [-2, 8],
      [8, 0], [6, 2], [4, 4], [2, 6], [0, 8],
    ];
    ctx.fillStyle = '#0b0e14';
    for (const [dx, dy] of diagOffsets) {
      ctx.fillRect(dx - 1, dy - 1, 4, 4);
    }
    ctx.fillStyle = mainCol;
    for (const [dx, dy] of diagOffsets) {
      ctx.fillRect(dx, dy, 2, 2);
    }
    drawOutlinedRect(ctx, -2, -2, 4, 4, hiCol);
  } else if (colorId === 'green') {
    // STEVE (ATLETA): Kinetic X-chevron crosshair (scaled ~48x48)
    const chevrons: Array<[number, number]> = [
      [-14, -14], [-12, -12], [-10, -10], [-8, -8], [-14, -10], [-10, -14],
      [10, -14], [12, -12], [8, -10], [6, -8], [12, -10], [8, -14],
      [-14, 10], [-12, 8], [-10, 6], [-8, 4], [-14, 6], [-10, 10],
      [10, 10], [12, 8], [8, 6], [6, 4], [12, 6], [8, 10],
    ];
    ctx.fillStyle = '#0b0e14';
    for (const [dx, dy] of chevrons) {
      ctx.fillRect(dx - 1, dy - 1, 5, 5);
    }
    ctx.fillStyle = mainCol;
    for (const [dx, dy] of chevrons) {
      ctx.fillRect(dx, dy, 3, 3);
    }
    drawOutlinedRect(ctx, -6, -1, 3, 2, hiCol);
    drawOutlinedRect(ctx, 3, -1, 3, 2, hiCol);
    drawOutlinedRect(ctx, -1, -6, 2, 3, hiCol);
    drawOutlinedRect(ctx, -1, 3, 2, 3, hiCol);
    drawOutlinedRect(ctx, -1, -1, 2, 2, hiCol);
  } else if (colorId === 'gold') {
    // TOBI (LENHADOR): Heavy ranger axe-bracket sight (scaled ~48x48)
    drawOutlinedRect(ctx, -16, -2, 7, 4, mainCol);
    drawOutlinedRect(ctx, 9, -2, 7, 4, mainCol);
    drawOutlinedRect(ctx, -2, -16, 4, 7, mainCol);
    drawOutlinedRect(ctx, -2, 9, 4, 7, mainCol);
    // Heavy outer corner blades
    drawOutlinedRect(ctx, -13, -13, 6, 3, hiCol);
    drawOutlinedRect(ctx, -13, -10, 3, 3, hiCol);
    drawOutlinedRect(ctx, 7, -13, 6, 3, hiCol);
    drawOutlinedRect(ctx, 10, -10, 3, 3, hiCol);
    drawOutlinedRect(ctx, -13, 10, 6, 3, hiCol);
    drawOutlinedRect(ctx, -13, 7, 3, 3, hiCol);
    drawOutlinedRect(ctx, 7, 10, 6, 3, hiCol);
    drawOutlinedRect(ctx, 10, 7, 3, 3, hiCol);
    drawOutlinedRect(ctx, -2, -2, 4, 4, hiCol);
  } else if (colorId === 'jessica') {
    // JESSICA (CORREDORA): Swept runner arc-bracket sight
    drawOutlinedRect(ctx, -16, -1, 7, 2, mainCol);
    drawOutlinedRect(ctx, 9, -1, 7, 2, mainCol);
    drawOutlinedRect(ctx, -1, -16, 2, 7, mainCol);
    drawOutlinedRect(ctx, -1, 9, 2, 7, mainCol);
    drawOutlinedRect(ctx, -10, -10, 3, 3, hiCol);
    drawOutlinedRect(ctx, 7, -10, 3, 3, hiCol);
    drawOutlinedRect(ctx, -10, 7, 3, 3, hiCol);
    drawOutlinedRect(ctx, 7, 7, 3, 3, hiCol);
    drawOutlinedRect(ctx, -2, -2, 4, 4, hiCol);
  } else if (colorId === 'asriel') {
    // ASRIEL (REBELDE): Spiked punk mohawk crown & diagonal stud star reticle
    drawOutlinedRect(ctx, -2, -18, 4, 6, hiCol);
    drawOutlinedRect(ctx, -6, -15, 3, 4, mainCol);
    drawOutlinedRect(ctx, 3, -15, 3, 4, mainCol);
    // Side & bottom studded spikes
    drawOutlinedRect(ctx, -16, -2, 6, 4, mainCol);
    drawOutlinedRect(ctx, 10, -2, 6, 4, mainCol);
    drawOutlinedRect(ctx, -2, 10, 4, 6, mainCol);
    // Diagonal punk X-studs
    const studs: Array<[number, number]> = [
      [-11, -11], [8, -11], [-11, 8], [8, 8],
    ];
    for (const [sx, sy] of studs) {
      drawOutlinedRect(ctx, sx, sy, 3, 3, hiCol);
    }
    drawOutlinedRect(ctx, -2, -2, 4, 4, hiCol);
  } else if (colorId === 'couda') {
    // COUDA (TÁTICO): Mil-spec HUD corner L-brackets + rangefinder ticks
    // Top-left / Top-right / Bottom-left / Bottom-right L brackets
    drawOutlinedRect(ctx, -15, -15, 7, 2, mainCol);
    drawOutlinedRect(ctx, -15, -13, 2, 5, mainCol);
    drawOutlinedRect(ctx, 8, -15, 7, 2, mainCol);
    drawOutlinedRect(ctx, 13, -13, 2, 5, mainCol);
    drawOutlinedRect(ctx, -15, 13, 7, 2, mainCol);
    drawOutlinedRect(ctx, -15, 8, 2, 5, mainCol);
    drawOutlinedRect(ctx, 8, 13, 7, 2, mainCol);
    drawOutlinedRect(ctx, 13, 8, 2, 5, mainCol);
    // Precision cardinal rangefinder ticks + hollow dot
    drawOutlinedRect(ctx, -9, -1, 4, 2, hiCol);
    drawOutlinedRect(ctx, 5, -1, 4, 2, hiCol);
    drawOutlinedRect(ctx, -1, -9, 2, 4, hiCol);
    drawOutlinedRect(ctx, -1, 5, 2, 4, hiCol);
    drawOutlinedRect(ctx, -1, -1, 2, 2, mainCol);
  } else if (colorId === 'mike') {
    // MIKE (EXPLORADOR): Dual-lens goggle visor frame with top/bottom posts
    // Left & right goggle rim arcs
    drawOutlinedRect(ctx, -16, -9, 6, 2, mainCol);
    drawOutlinedRect(ctx, -16, -7, 2, 14, mainCol);
    drawOutlinedRect(ctx, -16, 7, 6, 2, mainCol);
    drawOutlinedRect(ctx, 10, -9, 6, 2, mainCol);
    drawOutlinedRect(ctx, 14, -7, 2, 14, mainCol);
    drawOutlinedRect(ctx, 10, 7, 6, 2, mainCol);
    // Inner visor notches + center bridge dot
    drawOutlinedRect(ctx, -1, -15, 2, 6, hiCol);
    drawOutlinedRect(ctx, -1, 9, 2, 6, hiCol);
    drawOutlinedRect(ctx, -11, -1, 3, 2, hiCol);
    drawOutlinedRect(ctx, 8, -1, 3, 2, hiCol);
    drawOutlinedRect(ctx, -2, -2, 4, 4, hiCol);
  } else if (colorId === 'jade') {
    // JADE (BATEDORA): Twin headphone-cup side brackets + equalizer pulse reticle
    drawOutlinedRect(ctx, -16, -7, 3, 14, mainCol);
    drawOutlinedRect(ctx, -13, -10, 3, 4, hiCol);
    drawOutlinedRect(ctx, -13, 6, 3, 4, hiCol);
    drawOutlinedRect(ctx, 13, -7, 3, 14, mainCol);
    drawOutlinedRect(ctx, 10, -10, 3, 4, hiCol);
    drawOutlinedRect(ctx, 10, 6, 3, 4, hiCol);
    // Top/bottom rhythm bars + diamond center
    drawOutlinedRect(ctx, -2, -15, 4, 3, mainCol);
    drawOutlinedRect(ctx, -1, -10, 2, 3, hiCol);
    drawOutlinedRect(ctx, -2, 12, 4, 3, mainCol);
    drawOutlinedRect(ctx, -1, 7, 2, 3, hiCol);
    drawOutlinedRect(ctx, -2, -2, 4, 4, hiCol);
  } else if (colorId === 'rin') {
    // RIN (SOMBRA): Razor kunai diagonal blades + split stealth needles
    const blades: Array<[number, number]> = [
      [-14, -14], [-12, -12], [-10, -10], [-8, -8],
      [11, -14], [9, -12], [7, -10], [5, -8],
      [-14, 11], [-12, 9], [-10, 7], [-8, 5],
      [11, 11], [9, 9], [7, 7], [5, 5],
    ];
    ctx.fillStyle = '#0b0e14';
    for (const [bx, by2] of blades) {
      ctx.fillRect(bx - 1, by2 - 1, 5, 5);
    }
    ctx.fillStyle = mainCol;
    for (const [bx, by2] of blades) {
      ctx.fillRect(bx, by2, 3, 3);
    }
    drawOutlinedRect(ctx, -15, -1, 5, 2, hiCol);
    drawOutlinedRect(ctx, 10, -1, 5, 2, hiCol);
    drawOutlinedRect(ctx, -1, -15, 2, 5, hiCol);
    drawOutlinedRect(ctx, -1, 10, 2, 5, hiCol);
    drawOutlinedRect(ctx, -1, -1, 2, 2, hiCol);
  } else {
    // JEAN (GUARDA): Tactical guard bracket crosshair (scaled ~48x48)
    drawOutlinedRect(ctx, -16, -2, 9, 4, mainCol);
    drawOutlinedRect(ctx, 7, -2, 9, 4, mainCol);
    drawOutlinedRect(ctx, -2, -16, 4, 9, mainCol);
    drawOutlinedRect(ctx, -2, 7, 4, 9, mainCol);
    // Corner ticks
    drawOutlinedRect(ctx, -12, -12, 5, 2, mainCol);
    drawOutlinedRect(ctx, -12, -10, 2, 3, mainCol);
    drawOutlinedRect(ctx, 7, -12, 5, 2, mainCol);
    drawOutlinedRect(ctx, 10, -10, 2, 3, mainCol);
    drawOutlinedRect(ctx, -12, 10, 5, 2, mainCol);
    drawOutlinedRect(ctx, -12, 7, 2, 3, mainCol);
    drawOutlinedRect(ctx, 7, 10, 5, 2, mainCol);
    drawOutlinedRect(ctx, 10, 7, 2, 3, mainCol);
    drawOutlinedRect(ctx, -2, -2, 4, 4, hiCol);
  }

  if (isReloading) {
    const pct = 1 - Math.min(1, reloadTimer / reloadDuration);
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(-17, 20, 34, 6);
    ctx.fillStyle = '#ffaa44';
    ctx.fillRect(-16, 21, Math.round(32 * pct), 4);
  }

  ctx.restore();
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
    x: Math.round(width / 2),
    y: height - 2,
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
    aimAngle: Math.PI * 0.5,
    lastMoveAngle: 0,
    reloadTimer: 0,
    reloadDuration: 1,
    invulnTimer: 0,
    walkPhase: 0,
    recoilOffset: 0,
    carriedBranches: 0,
    carriedTrunks: 0,
    carriedCharcoal: 0,
    carriedMotoParts: 0,
    pocketEmbers: 0,
    torchActive: false,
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
    activeWeaponSlot: 2,
    shootHoldTimer: 0,
    shootSwitchTriggered: false,
    slots: ['axe', 'torch', 'starter', 'shotgun'],
    activeSecondaryIndex: 0,
  };
  drawPlayer(ctx, mockPlayer, 0, false, undefined, false);
}

/**
 * Draws the real pixel/voxel sprite inside a 40x40 editor palette square.
 */
export function drawEditorToolIcon(
  ctx: CanvasRenderingContext2D,
  tool: EditorTool,
  size: number,
  zombieKind: EnemyKind = 'normal',
  weaponId: WeaponId = 'starter',
  chestMode: 'empty' | 'random' | 'specific' = 'random'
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
  if (tool === 'lamp_post') {
    ctx.save();
    ctx.translate(cx, cy + 16);
    ctx.scale(0.58, 0.58);
    drawLampPost(ctx, 0, 0, 100, 0.3, false);
    ctx.restore();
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
  if (tool === 'grave_spawn') {
    ctx.strokeStyle = '#4be39a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 13, 0, Math.PI * 2);
    ctx.stroke();
    drawObstacle(ctx, { x: cx, y: cy + 9, radius: 14, kind: 'tombstone', variant: 0 });
    ctx.fillStyle = '#12151e';
    ctx.fillRect(cx + 5, cy - 15, 11, 10);
    ctx.font = 'bold 8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#5ef2ab';
    ctx.fillText('Z', cx + 10, cy - 7);
    return;
  }
  if (tool === 'tombstone') {
    drawObstacle(ctx, { x: cx, y: cy + 10, radius: 14, kind: 'tombstone', variant: 1 });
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
  if (tool === 'barrel') {
    ctx.save();
    ctx.translate(cx, cy + 8);
    ctx.scale(0.95, 0.95);
    drawObstacle(ctx, { x: 0, y: 0, radius: 12, kind: 'barrel', variant: 0, hp: 2 });
    ctx.restore();
    return;
  }
  if (tool === 'chest') {
    ctx.save();
    ctx.translate(cx, cy + 12);
    ctx.scale(0.88, 0.88);
    drawObstacle(ctx, {
      x: 0,
      y: 0,
      radius: 13,
      kind: 'chest',
      variant: 0,
      chestMode,
      chestWeaponId: chestMode === 'specific' ? weaponId : undefined,
    });
    ctx.restore();
    return;
  }
  if (tool === 'barrel_spawn') {
    ctx.save();
    ctx.strokeStyle = '#ffae42';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(cx - 12, cy - 12, 24, 24);
    ctx.setLineDash([]);
    ctx.translate(cx, cy + 9);
    ctx.scale(0.84, 0.84);
    drawObstacle(ctx, { x: 0, y: 0, radius: 12, kind: 'barrel', variant: 0, hp: 2 });
    ctx.restore();
    ctx.fillStyle = '#12151e';
    ctx.fillRect(cx + 4, cy - 16, 12, 11);
    ctx.font = 'bold 9px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf70';
    ctx.fillText('?', cx + 10, cy - 7);
    return;
  }
  if (tool === 'fallen_trunk') {
    ctx.save();
    ctx.translate(cx, cy + 4);
    ctx.scale(0.22, 0.34);
    drawObstacle(ctx, { x: 0, y: 0, radius: 72, halfW: 72, halfH: 12, kind: 'fallen_trunk', variant: 0 });
    ctx.restore();
    return;
  }
  if (tool === 'city_statue') {
    ctx.save();
    ctx.translate(cx, cy + 12);
    ctx.scale(0.56, 0.56);
    drawCityStatue(
      ctx,
      {
        id: 1,
        corner: 'custom',
        x: 0,
        y: 0,
        lit: true,
        lightFuel: 100,
        remainingSeconds: 180,
        maxSeconds: 180,
        igniteProgress: 0,
        bounceTimer: 0,
      },
      0.3
    );
    ctx.restore();
    return;
  }
  if (tool === 'snow_patch') {
    ctx.save();
    ctx.translate(cx, cy + 2);
    ctx.scale(0.28, 0.36);
    drawCitySnowPatch(ctx, { x: 0, y: 0, rx: 52, ry: 32 }, 303, 0);
    ctx.restore();
    return;
  }
  if (tool === 'city_bones') {
    ctx.save();
    ctx.translate(cx - 2, cy + 2);
    ctx.scale(1.8, 1.8);
    drawCityBoneDecal(ctx, 0, 0, 0);
    ctx.restore();
    return;
  }
  if (tool === 'car' || tool === 'car_wreck') {
    ctx.save();
    ctx.translate(cx, cy + 2);
    ctx.scale(0.68, 0.68);
    drawObstacle(ctx, {
      x: 0,
      y: 0,
      radius: 18,
      kind: 'car',
      variant: tool === 'car_wreck' ? 1 : 0,
      isWreck: tool === 'car_wreck',
    });
    ctx.restore();
    return;
  }
  if (tool === 'moto' || tool === 'moto_wreck') {
    ctx.save();
    ctx.translate(cx, cy + 2);
    ctx.scale(0.9, 0.9);
    drawObstacle(ctx, {
      x: 0,
      y: 0,
      radius: 12,
      kind: 'moto',
      variant: tool === 'moto_wreck' ? 1 : 0,
      isWreck: tool === 'moto_wreck',
    });
    ctx.restore();
    return;
  }
  if (tool === 'snowman') {
    ctx.save();
    ctx.translate(cx, cy + 13);
    ctx.scale(0.85, 0.85);
    drawObstacle(ctx, { x: 0, y: 0, radius: 14, kind: 'snowman', variant: 0, hp: 3 });
    ctx.restore();
    return;
  }
  if (tool === 'impala_spawn') {
    ctx.save();
    ctx.translate(cx, cy + 2);
    ctx.scale(0.54, 0.54);
    drawRedImpala(
      ctx,
      {
        id: 0,
        x: 0,
        y: 0,
        dir: 1,
        speed: 134,
        targetSpeed: 134,
        warningTimer: 0,
        hitZombieIds: [],
        hitPlayerIds: [],
      },
      0
    );
    ctx.restore();
    // Dual lane direction arrows above/below
    ctx.fillStyle = '#ff6b57';
    ctx.fillRect(cx - 10, cy - 12, 20, 2);
    ctx.fillRect(cx + 7, cy - 14, 3, 6);
    ctx.fillRect(cx - 10, cy - 14, 3, 6);
    return;
  }
  if (tool === 'branch' || tool === 'trunk' || tool === 'ember') {
    drawDropItem(
      ctx,
      { id: 0, x: cx, y: cy + 6, kind: tool, bobPhase: 0, life: 99 },
      0
    );
    return;
  }
  if (tool === 'bone_fuel') {
    ctx.save();
    ctx.translate(cx, cy + 5);
    ctx.scale(1.25, 1.25);
    drawDropItem(ctx, { id: 0, x: 0, y: 0, kind: 'drop', bobPhase: 0, life: 99 }, 0);
    ctx.restore();
    return;
  }
  if (tool === 'match' || tool === 'charcoal' || tool === 'moto_part' || tool === 'heart') {
    ctx.save();
    ctx.translate(cx, cy + 5);
    ctx.scale(1.4, 1.4);
    drawDropItem(
      ctx,
      { id: 0, x: 0, y: 0, kind: tool, bobPhase: 0, life: 99 },
      0
    );
    ctx.restore();
    return;
  }
  if (tool === 'camp_van') {
    ctx.save();
    ctx.translate(cx, cy + 4);
    ctx.scale(0.46, 0.46);
    drawObstacle(ctx, {
      x: 0,
      y: 0,
      radius: 30,
      halfW: 30,
      halfH: 15,
      kind: 'camp_van',
      variant: 0,
    });
    ctx.restore();
    return;
  }
  if (tool === 'camp_tent') {
    ctx.save();
    ctx.translate(cx, cy + 4);
    ctx.scale(0.76, 0.76);
    drawObstacle(ctx, { x: 0, y: 0, radius: 16, kind: 'camp_tent', variant: 0 });
    ctx.restore();
    return;
  }
  if (tool === 'camp_table') {
    ctx.save();
    ctx.translate(cx, cy + 4);
    ctx.scale(0.74, 0.74);
    drawObstacle(ctx, {
      x: 0,
      y: 0,
      radius: 19,
      halfW: 19,
      halfH: 10,
      kind: 'camp_table',
      variant: 0,
    });
    ctx.restore();
    return;
  }
  if (tool === 'camp_cooler') {
    ctx.save();
    ctx.translate(cx, cy + 5);
    ctx.scale(1.15, 1.15);
    drawObstacle(ctx, { x: 0, y: 0, radius: 10, kind: 'camp_cooler', variant: 0 });
    ctx.restore();
    return;
  }
  if (tool === 'dlc1_statue') {
    ctx.save();
    ctx.translate(cx, cy + 12);
    ctx.scale(0.62, 0.62);
    drawDlc1Statue(
      ctx,
      {
        id: 1,
        x: 0,
        y: 0,
        pose: 'pointing',
        lightRadius: 34,
        pointingAngle: -Math.PI / 2,
        lootHintKind: 'branch',
        lootRespawnTimer: 0,
      },
      0.3
    );
    ctx.restore();
    return;
  }
  if (tool === 'dlc1_cabin') {
    ctx.save();
    ctx.translate(cx, cy + 10);
    ctx.scale(0.28, 0.28);
    drawDlc1CabinExterior(
      ctx,
      {
        x: 0,
        y: 0,
        wallHalfW: 62,
        wallHalfH: 28,
        doorX: 0,
        doorY: 34,
        side: 'top',
        doorState: 'closed',
        doorOpenProgress: 0,
      },
      0.3
    );
    ctx.restore();
    return;
  }
  if (tool === 'dlc3_car') {
    ctx.save();
    ctx.translate(cx, cy + 3);
    ctx.scale(0.45, 0.45);
    drawObstacle(ctx, {
      x: 0,
      y: 0,
      radius: 34,
      halfW: 34,
      halfH: 15,
      kind: 'dlc3_car',
      variant: 1,
    });
    ctx.restore();
    return;
  }
  if (tool === 'dlc3_lamp') {
    ctx.save();
    ctx.translate(cx, cy + 14);
    ctx.scale(0.62, 0.62);
    drawObstacle(ctx, { x: 0, y: 0, radius: 10, kind: 'dlc3_lamp', variant: 0 });
    ctx.restore();
    return;
  }
  if (tool === 'dlc3_border_sign') {
    ctx.save();
    ctx.translate(cx, cy + 12);
    ctx.scale(0.36, 0.36);
    drawObstacle(ctx, { x: 0, y: 0, radius: 22, kind: 'dlc3_border_sign', variant: 0 });
    ctx.restore();
    return;
  }
  if (tool === 'dlc3_statue') {
    ctx.save();
    ctx.translate(cx + 6, cy + 10);
    ctx.scale(0.44, 0.44);
    drawObstacle(ctx, { x: 0, y: 0, radius: 16, kind: 'dlc3_statue', variant: 0 });
    ctx.restore();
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
    halfW: typeof o.halfW === 'number' ? o.halfW * scale : undefined,
    halfH: typeof o.halfH === 'number' ? o.halfH * scale : undefined,
  }));
  const scenario = layout.scenario ?? layout.sandboxRules?.scenario;
  const isGraveyardScenario = scenario === 'graveyard';
  const isCityScenario = scenario === 'city';
  const useLampPost =
    (layout.lightSourceKind ?? layout.sandboxRules?.lightSourceKind) === 'lamp_post' ||
    (!layout.lightSourceKind && !layout.sandboxRules?.lightSourceKind && isGraveyardScenario);

  const thumbLightSources = Array.isArray(layout.lightSources)
    ? layout.lightSources.map((ls) => ({
        x: ls.x * scale,
        y: ls.y * scale,
        kind: ls.kind,
      }))
    : isCityScenario
      ? []
      : [{ x: cx, y: cy, kind: (useLampPost ? 'lamp_post' : 'campfire') as 'campfire' | 'lamp_post' }];
  const primaryThumbX = thumbLightSources[0]?.x ?? cx;
  const primaryThumbY = thumbLightSources[0]?.y ?? cy;
  const extraThumbLights = thumbLightSources.slice(1).map((ls) => ({ x: ls.x, y: ls.y }));

  const fullCanvas = document.createElement('canvas');
  fullCanvas.width = arenaWidth;
  fullCanvas.height = arenaHeight;
  const fctx = fullCanvas.getContext('2d')!;
  fctx.imageSmoothingEnabled = false;

  const cityStatues: CityStatueState[] =
    layout.cityStatues && layout.cityStatues.length > 0
      ? layout.cityStatues.map((st, idx) => ({
          id: idx + 1,
          corner: st.corner ?? 'custom',
          x: st.x * scale,
          y: st.y * scale,
          lit: Boolean(st.lit),
          lightFuel: st.lit ? 100 : 0,
          remainingSeconds: 180,
          maxSeconds: 180,
          igniteProgress: 0,
          bounceTimer: 0,
        }))
      : isCityScenario
        ? [
            { id: 1, corner: 'tl', x: 96, y: 88, lit: false, lightFuel: 0, remainingSeconds: 180, maxSeconds: 180, igniteProgress: 0, bounceTimer: 0 },
            { id: 2, corner: 'tr', x: arenaWidth - 96, y: 88, lit: true, lightFuel: 100, remainingSeconds: 180, maxSeconds: 180, igniteProgress: 0, bounceTimer: 0 },
            { id: 3, corner: 'bl', x: 96, y: arenaHeight - 88, lit: false, lightFuel: 0, remainingSeconds: 180, maxSeconds: 180, igniteProgress: 0, bounceTimer: 0 },
            { id: 4, corner: 'br', x: arenaWidth - 96, y: arenaHeight - 88, lit: false, lightFuel: 0, remainingSeconds: 180, maxSeconds: 180, igniteProgress: 0, bounceTimer: 0 },
          ]
        : [];
  const snowPatches: CitySnowPatch[] = (layout.snowPatches || []).map((sp) => ({
    x: sp.x * scale,
    y: sp.y * scale,
    rx: sp.rx * scale,
    ry: sp.ry * scale,
  }));
  const cityBones: CityBoneDecal[] | undefined = layout.cityBones
    ? layout.cityBones.map((b) => ({ x: b.x * scale, y: b.y * scale, variant: b.variant, angle: b.angle }))
    : undefined;

  const ground = isGraveyardScenario
    ? buildGraveyardGroundCanvas(arenaWidth, arenaHeight, obstacles, primaryThumbX, primaryThumbY, extraThumbLights)
    : isCityScenario
      ? buildCityGroundCanvas(arenaWidth, arenaHeight, obstacles, snowPatches, cityStatues, layout.mapSeed || 303, cityBones)
      : buildGroundCanvas(arenaWidth, arenaHeight, obstacles, layout.mapSeed || 1, primaryThumbX, primaryThumbY, extraThumbLights);
  fctx.drawImage(ground, 0, 0);

  if (!isCityScenario) {
    for (let si = 0; si < snowPatches.length; si++) {
      drawCitySnowPatch(fctx, snowPatches[si], layout.mapSeed || 303, si);
    }
    if (cityBones) {
      for (const b of cityBones) {
        drawCityBoneDecal(fctx, b.x, b.y, b.variant, b.angle ?? 0);
      }
    }
  }

  for (const it of layout.items || []) {
    drawDropItem(
      fctx,
      { id: 1, x: it.x * scale, y: it.y * scale, kind: it.kind, bobPhase: 0, life: 99 },
      0
    );
  }

  for (const wd of layout.weaponDrops || []) {
    drawGroundWeapon(fctx, wd.weaponId, wd.x * scale, wd.y * scale, 0, 0, wd.angle ?? 0);
  }

  type Entry = { y: number; draw: () => void };
  const list: Entry[] = [
    ...cityStatues.map((st) => ({ y: st.y, draw: () => drawCityStatue(fctx, st, 0.2) })),
    ...(layout.dlcStatues || []).map((st) => {
      const scaled: Dlc1StatueState = { ...st, x: st.x * scale, y: st.y * scale, lightRadius: st.lightRadius * scale };
      return { y: scaled.y, draw: () => drawDlc1Statue(fctx, scaled, 0.2) };
    }),
    ...(layout.dlcCabins || []).map((cab) => {
      const scaled: Dlc1CabinExteriorState = {
        ...cab,
        x: cab.x * scale,
        y: cab.y * scale,
        wallHalfW: cab.wallHalfW * scale,
        wallHalfH: cab.wallHalfH * scale,
        doorX: cab.doorX * scale,
        doorY: cab.doorY * scale,
      };
      return { y: scaled.y, draw: () => drawDlc1CabinExterior(fctx, scaled, 0.2) };
    }),
    ...obstacles.map((obs) => ({ y: obs.y, draw: () => drawObstacle(fctx, obs) })),
    ...thumbLightSources.map((ls) => ({
      y: ls.y,
      draw: () =>
        ls.kind === 'lamp_post'
          ? drawLampPost(fctx, ls.x, ls.y, 100, 0.2, false)
          : drawCampfire(fctx, ls.x, ls.y, 100, 0.2, false),
    })),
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
  for (const bs of layout.barrelSpawns || []) {
    list.push({
      y: bs.y * scale,
      draw: () => {
        fctx.fillStyle = '#ffae42';
        fctx.fillRect(Math.round(bs.x * scale) - 9, Math.round(bs.y * scale) - 9, 18, 18);
      },
    });
  }
  for (const imp of layout.impalaSpawns || []) {
    const iy = Math.round(imp.y * scale);
    list.push({
      y: iy,
      draw: () => {
        fctx.fillStyle = 'rgba(220, 48, 38, 0.35)';
        fctx.fillRect(0, iy - 5, arenaWidth, 10);
        fctx.fillStyle = '#d93829';
        fctx.fillRect(arenaWidth * 0.5 - 14, iy - 6, 28, 12);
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
  thumb.width = 360;
  thumb.height = 202;
  const tctx = thumb.getContext('2d')!;
  tctx.imageSmoothingEnabled = false;
  tctx.drawImage(fullCanvas, 0, 0, thumb.width, thumb.height);
  return thumb.toDataURL('image/jpeg', 0.86);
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
  } else if (kind === 'fire') {
    ctx.fillStyle = '#d93d14';
    ctx.fillRect(x - 5, y - 3, 10, 8);
    ctx.fillRect(x - 3, y - 6, 6, 4);
    ctx.fillStyle = '#ff9119';
    ctx.fillRect(x - 3, y - 2, 6, 6);
    ctx.fillRect(x - 2, y - 5, 4, 3);
    ctx.fillStyle = '#fff099';
    ctx.fillRect(x - 1, y, 2, 4);
  } else if (kind === 'match') {
    ctx.fillStyle = '#c8b68a';
    ctx.fillRect(x - 5, y - 1, 9, 2);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(x + 2, y - 2, 4, 4);
  } else if (kind === 'charcoal') {
    ctx.fillStyle = '#1f232a';
    ctx.fillRect(x - 5, y - 3, 10, 7);
    ctx.fillStyle = '#3b3f46';
    ctx.fillRect(x - 4, y - 4, 8, 5);
    ctx.fillStyle = '#626978';
    ctx.fillRect(x - 3, y - 3, 3, 2);
  } else if (kind === 'moto_part') {
    ctx.fillStyle = '#353b47';
    ctx.fillRect(x - 5, y - 4, 7, 7);
    ctx.fillStyle = '#7e8ba3';
    ctx.fillRect(x - 4, y - 3, 5, 5);
    ctx.fillStyle = '#181c24';
    ctx.fillRect(x - 2, y - 1, 2, 2);
    ctx.fillStyle = '#d97736';
    ctx.fillRect(x + 1, y, 5, 3);
  } else if (kind === 'heart') {
    ctx.fillStyle = '#e03c3c';
    ctx.fillRect(x - 4, y - 3, 3, 3);
    ctx.fillRect(x + 1, y - 3, 3, 3);
    ctx.fillRect(x - 3, y - 1, 6, 3);
    ctx.fillRect(x - 1, y + 2, 2, 2);
    ctx.fillStyle = '#ffb3b3';
    ctx.fillRect(x - 3, y - 2, 2, 1);
  } else if (kind === 'inhaler') {
    ctx.fillStyle = '#d8e8f5';
    ctx.fillRect(x - 2, y - 5, 4, 4);
    ctx.fillStyle = '#3ad2ff';
    ctx.fillRect(x - 3, y - 3, 6, 6);
    ctx.fillStyle = '#1c4f78';
    ctx.fillRect(x + 1, y, 4, 3);
  } else if (kind === 'battery_cell') {
    ctx.fillStyle = '#2d7a64';
    ctx.fillRect(x - 4, y - 3, 8, 7);
    ctx.fillStyle = '#ffd452';
    ctx.fillRect(x - 4, y - 4, 8, 2);
    ctx.fillStyle = '#d6e3f0';
    ctx.fillRect(x - 2, y - 6, 4, 2);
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

/**
 * Draws a speeding classic Red Chevy Impala muscle car crossing the street horizontally,
 * plus an edge headlight warning beam while warningTimer > 0.
 */
export function drawRedImpala(
  ctx: CanvasRenderingContext2D,
  car: RedImpala,
  time: number,
  arenaWidth = 960
) {
  ctx.save();

  // Telegraph headlight & danger lane warning before entering screen
  if (car.warningTimer > 0) {
    const edgeX = car.dir === 1 ? 0 : arenaWidth;
    const beamDir = car.dir;
    const pulse = 0.45 + 0.55 * Math.abs(Math.sin(time * 20));

    // Faint hazard stripe across its street lane
    ctx.fillStyle = `rgba(235, 58, 42, ${(0.08 + 0.1 * pulse).toFixed(2)})`;
    ctx.fillRect(0, Math.round(car.y - 16), arenaWidth, 32);

    // Sweeping twin headlight cones from entry edge
    const coneW = 140;
    const grad = ctx.createLinearGradient(edgeX, car.y, edgeX + beamDir * coneW, car.y);
    grad.addColorStop(0, `rgba(255, 232, 160, ${(0.45 * pulse).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(255, 232, 160, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(edgeX, car.y - 12);
    ctx.lineTo(edgeX + beamDir * coneW, car.y - 26);
    ctx.lineTo(edgeX + beamDir * coneW, car.y + 26);
    ctx.lineTo(edgeX, car.y + 12);
    ctx.closePath();
    ctx.fill();

    // Red alert chevron right at the street edge
    const badgeX = car.dir === 1 ? 18 : arenaWidth - 18;
    ctx.fillStyle = '#140c0c';
    ctx.fillRect(badgeX - 10, Math.round(car.y - 10), 20, 20);
    ctx.fillStyle = pulse > 0.5 ? '#ff3b2e' : '#ffaa33';
    ctx.fillRect(badgeX - 8, Math.round(car.y - 8), 16, 16);
    ctx.fillStyle = '#140c0c';
    ctx.fillRect(badgeX - 2, Math.round(car.y - 5), 4, 7);
    ctx.fillRect(badgeX - 2, Math.round(car.y + 4), 4, 3);

    ctx.restore();
    return;
  }

  const rx = Math.round(car.x);
  const ry = Math.round(car.y);
  const rumble = Math.sin(time * 52 + car.id) * 1;
  ctx.translate(rx, ry + rumble);
  ctx.scale(car.dir, 1);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.fillRect(-38, -11, 76, 26);

  // Headlight beams forward (+x in flipped local space)
  const hGrad = ctx.createLinearGradient(34, 0, 128, 0);
  hGrad.addColorStop(0, 'rgba(255, 240, 178, 0.36)');
  hGrad.addColorStop(1, 'rgba(255, 240, 178, 0)');
  ctx.fillStyle = hGrad;
  ctx.beginPath();
  ctx.moveTo(34, -10);
  ctx.lineTo(128, -24);
  ctx.lineTo(128, 24);
  ctx.lineTo(34, 10);
  ctx.closePath();
  ctx.fill();

  // Four wide tires
  ctx.fillStyle = '#101218';
  ctx.fillRect(-26, -15, 12, 4);
  ctx.fillRect(14, -15, 12, 4);
  ctx.fillRect(-26, 11, 12, 4);
  ctx.fillRect(14, 11, 12, 4);

  // Lower chassis / chrome bumpers
  ctx.fillStyle = '#c8d2de';
  ctx.fillRect(-37, -11, 4, 22);
  ctx.fillRect(33, -11, 4, 22);
  ctx.fillStyle = '#eef4fc';
  ctx.fillRect(34, -9, 2, 18);
  ctx.fillRect(-36, -9, 2, 18);

  // Long classic Impala body (crimson red)
  drawVoxel(ctx, -34, -12, 68, 22, 9, '#c92a24', '#7a1512', '#eb4b44', '#4f0c0a');

  // Chrome side trim strip
  ctx.fillStyle = '#d4dee8';
  ctx.fillRect(-32, 0, 64, 2);

  // Long hood muscle bulge & racing sheen
  ctx.fillStyle = '#de3831';
  ctx.fillRect(8, -16, 22, 12);
  ctx.fillStyle = '#f26b63';
  ctx.fillRect(10, -15, 18, 2);

  // Fastback roof & cabin
  drawVoxel(ctx, -18, -10, 28, 16, 7, '#a8201b', '#66110e', '#d9413b');
  // Windshield & rear fastback glass
  ctx.fillStyle = '#25394f';
  ctx.fillRect(4, -14, 7, 12);
  ctx.fillRect(-19, -14, 5, 12);
  ctx.fillStyle = '#6da3d1';
  ctx.fillRect(5, -13, 2, 10);

  // Twin quad headlights (front = +x)
  ctx.fillStyle = '#fff5b8';
  ctx.fillRect(33, -9, 3, 4);
  ctx.fillRect(33, 5, 3, 4);

  // Classic triple-bar red taillights (back = -x)
  ctx.fillStyle = '#ff382e';
  ctx.fillRect(-36, -9, 3, 5);
  ctx.fillRect(-36, 4, 3, 5);
  ctx.fillStyle = '#ffb3ad';
  ctx.fillRect(-36, -8, 2, 2);
  ctx.fillRect(-36, 5, 2, 2);

  ctx.restore();
}

/**
 * Draws a driving winter blizzard / snowstorm overlay over the arena during rare snowstorm events.
 */
export function drawSnowstormOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  intensity: number,
  time: number
) {
  if (intensity <= 0.01) return;
  ctx.save();

  // Cold bluish-white atmospheric haze
  ctx.fillStyle = `rgba(175, 206, 238, ${(0.18 * intensity).toFixed(3)})`;
  ctx.fillRect(0, 0, width, height);

  // Subtle horizontal wind streaks
  ctx.fillStyle = `rgba(235, 246, 255, ${(0.14 * intensity).toFixed(3)})`;
  for (let i = 0; i < 16; i++) {
    const sy = ((i * 73 + Math.floor(time * 35)) % (height + 40)) - 20;
    const sx = width - (((time * (440 + (i % 4) * 65) + i * 137) % (width + 260)) - 130);
    ctx.fillRect(Math.round(sx), Math.round(sy), 68 + (i % 3) * 28, 2);
  }

  // Dense swirling pixel snowflakes
  const flakeCount = Math.round(130 * intensity);
  for (let i = 0; i < flakeCount; i++) {
    const speedX = 240 + (i % 5) * 48;
    const speedY = 175 + (i % 7) * 34;
    const fx = width - (((time * speedX + i * 97) % (width + 40)) - 20);
    const fy = ((time * speedY + i * 61 + Math.sin(time * 3 + i) * 14) % (height + 24)) - 12;
    const sz = i % 5 === 0 ? 3 : 2;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.88)' : 'rgba(216,236,255,0.72)';
    ctx.fillRect(Math.round(fx), Math.round(fy), sz, sz);
  }

  ctx.restore();
}

export function buildDlc2RoadGroundCanvas(
  width: number,
  height: number,
  leg: Dlc2LegId,
  seed: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const roadTop = Math.round(height * 0.36);
  const roadBot = Math.round(height * 0.66);

  for (let y = 0; y < height; y += 4) {
    for (let x = 0; x < width; x += 4) {
      const n = hash2d(x >> 2, y >> 2, seed + leg * 97);
      const inRoad = y >= roadTop && y <= roadBot;
      const inCurb = (y >= roadTop - 6 && y < roadTop) || (y > roadBot && y <= roadBot + 6);
      if (inRoad) {
        if (leg === 2 && y > roadBot - 44 && x > 140 && x < width - 160) {
          ctx.fillStyle = n > 0.72 ? '#2b303a' : n > 0.35 ? '#242933' : '#1f232c';
        } else {
          ctx.fillStyle = n > 0.78 ? '#232833' : n > 0.36 ? '#1c2029' : '#171a22';
        }
      } else if (inCurb) {
        ctx.fillStyle = leg === 1 ? (n > 0.5 ? '#4c5464' : '#3d4452') : n > 0.5 ? '#2e3038' : '#24262e';
      } else if (leg === 1) {
        // Bairro suburban snowy lawns & paved driveways
        ctx.fillStyle = n > 0.78 ? '#26342a' : n > 0.45 ? '#1b271f' : '#151f18';
      } else if (leg === 2) {
        // Posto abandonado concrete apron + gravel
        const inApron = y < roadTop && x > 180 && x < width - 180;
        ctx.fillStyle = inApron
          ? n > 0.7 ? '#333844' : '#2a2e38'
          : n > 0.65 ? '#262421' : '#1c1b1a';
      } else if (leg === 3) {
        // Beira da estrada gravel & dark pine grass
        ctx.fillStyle = n > 0.72 ? '#292924' : n > 0.38 ? '#1c221b' : '#151a15';
      } else if (leg === 4) {
        // Floresta deep moss & pine needles
        ctx.fillStyle = n > 0.75 ? '#1e2c1c' : n > 0.4 ? '#152014' : '#101810';
      } else {
        // Pórtico de saída cracked asphalt & gravel margin
        ctx.fillStyle = n > 0.7 ? '#252932' : n > 0.35 ? '#1b2024' : '#14171c';
      }
      ctx.fillRect(x, y, 4, 4);
    }
  }

  // Painted yellow dashed road center line
  const centerY = Math.round((roadTop + roadBot) * 0.5) - 1;
  ctx.fillStyle = leg >= 4 ? '#9e8238' : '#d6b249';
  for (let x = 16; x < width - 16; x += 48) {
    ctx.fillRect(x, centerY, 26, 3);
  }

  // Subtle white shoulder lines
  ctx.fillStyle = 'rgba(220, 228, 236, 0.25)';
  ctx.fillRect(0, roadTop + 4, width, 2);
  ctx.fillRect(0, roadBot - 6, width, 2);

  // Stop 2 concrete station apron markings
  if (leg === 2) {
    ctx.fillStyle = '#3d4352';
    ctx.fillRect(Math.round(width * 0.24), roadTop - 86, Math.round(width * 0.52), 78);
    ctx.fillStyle = '#252933';
    ctx.fillRect(Math.round(width * 0.24) + 4, roadTop - 82, Math.round(width * 0.52) - 8, 70);
  }

  return canvas;
}

export function drawDlc2ChristmasHouse(
  ctx: CanvasRenderingContext2D,
  house: Dlc2ChristmasHouse,
  time: number
) {
  const x = Math.round(house.x);
  const y = Math.round(house.y);
  const w = Math.round(house.width);
  const h = Math.round(house.height);
  const halfW = Math.round(w * 0.5);
  const lightPalette = ['#ff4747', '#49e66f', '#ffd447', '#52b2ff'];

  ctx.save();
  if (house.roofOnly) {
    // Bottom edge houses: ONLY the peaked roofs / eaves are visible along the lower border
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - halfW - 4, y - h - 4, w + 8, h + 10);
    drawVoxel(ctx, x - halfW, y - h, w, h, 8, '#4a312b', '#2c1c18', '#69463e', '#1a100e');
    // Roof ridge & snowy eaves
    ctx.fillStyle = '#80574d';
    ctx.fillRect(x - halfW + 4, y - h - 6, w - 8, 4);
    ctx.fillStyle = '#d6e3ef';
    ctx.fillRect(x - halfW, y - h - 2, w, 2);
    // Faint Christmas lights along the visible roof eave
    for (let lx = x - halfW + 6; lx <= x + halfW - 6; lx += 10) {
      const idx = Math.abs(Math.floor(lx / 10) + house.variant) % lightPalette.length;
      const blink = Math.sin(time * 4.5 + lx * 0.18 + house.variant) > -0.35;
      ctx.fillStyle = blink ? lightPalette[idx] : '#2b2f3b';
      ctx.fillRect(lx, y - h - 1, 3, 3);
    }
    ctx.restore();
    return;
  }

  // Upper corner suburban houses with warm windows and twinkling Christmas lights
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.fillRect(x - halfW - 4, y - h + 6, w + 8, h + 12);
  const wallTop = house.variant % 2 === 0 ? '#5b4b43' : '#43505e';
  const wallFront = house.variant % 2 === 0 ? '#3b302a' : '#2b343d';
  drawVoxel(ctx, x - halfW, y - Math.round(h * 0.45), w, Math.round(h * 0.52), 18, wallTop, wallFront);
  // Roof
  drawVoxel(
    ctx,
    x - halfW - 4,
    y - Math.round(h * 0.72),
    w + 8,
    Math.round(h * 0.36),
    10,
    '#663932',
    '#3d211c',
    '#854c44'
  );
  // Warm yellow lit windows & front door
  ctx.fillStyle = '#ffcf6e';
  ctx.fillRect(x - halfW + 14, y - 22, 14, 12);
  ctx.fillRect(x + halfW - 28, y - 22, 14, 12);
  ctx.fillStyle = '#332016';
  ctx.fillRect(x - 8, y - 22, 16, 20);
  // Twinkling Christmas lights across the upper eaves
  const eaveY = y - Math.round(h * 0.38);
  for (let lx = x - halfW + 2; lx <= x + halfW - 4; lx += 9) {
    const idx = Math.abs(Math.floor(lx / 9) + house.variant) % lightPalette.length;
    const pulse = Math.sin(time * 5 + lx * 0.25 + house.variant) > -0.25;
    if (pulse) {
      ctx.fillStyle = `${lightPalette[idx]}33`;
      ctx.fillRect(lx - 2, eaveY - 2, 7, 7);
    }
    ctx.fillStyle = pulse ? lightPalette[idx] : '#262b38';
    ctx.fillRect(lx, eaveY, 3, 3);
  }
  ctx.restore();
}

export function drawDlc2GasPump(ctx: CanvasRenderingContext2D, pump: Dlc2GasPumpProp, time: number) {
  const rx = Math.round(pump.x);
  const ry = Math.round(pump.y);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.fillRect(rx - 14, ry - 4, 28, 12);
  // Concrete island base
  drawVoxel(ctx, rx - 12, ry - 4, 24, 10, 4, '#5e6575', '#393e4a', '#7c8599');
  // Red abandoned gas pump body
  drawVoxel(ctx, rx - 8, ry - 14, 16, 10, 18, '#b5342b', '#691b16', '#de5449');
  // Faded pump meter display
  ctx.fillStyle = '#cbd6c4';
  ctx.fillRect(rx - 5, ry - 26, 10, 6);
  // Dangling rubber hose
  ctx.fillStyle = '#181b22';
  ctx.fillRect(rx + 8, ry - 22, 3, 14);
  ctx.fillRect(rx + 6, ry - 9, 4, 3);
  // Subtle flickering sign light on pump 0
  if (pump.variant === 0 && Math.sin(time * 11) > 0.2) {
    ctx.fillStyle = 'rgba(255, 194, 82, 0.28)';
    ctx.fillRect(rx - 7, ry - 32, 14, 6);
  }
  ctx.restore();
}

export function drawDlc2RoadsideStatue(
  ctx: CanvasRenderingContext2D,
  statue: Dlc2RoadsideStatue,
  time: number
) {
  const rx = Math.round(statue.x);
  const ry = Math.round(statue.y);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.fillRect(rx - 14, ry - 4, 28, 12);
  // Stone pedestal
  drawVoxel(ctx, rx - 11, ry - 5, 22, 10, 6, '#5f6778', '#363c48', '#7d879c', '#20242c');
  // Cloaked weathered stone figure
  drawVoxel(ctx, rx - 7, ry - 14, 14, 8, 16, '#717a8c', '#434a57', '#929db3', '#272b33');
  // Stone head
  drawVoxel(ctx, rx - 5, ry - 28, 10, 8, 8, '#818b9e', '#4d5463', '#a6b2c9');
  // Subtle eerie eye glint
  if (Math.sin(time * 2.4) > 0.4) {
    ctx.fillStyle = '#cfd8eb';
    ctx.fillRect(rx - 2, ry - 30, 2, 2);
    ctx.fillRect(rx + 2, ry - 30, 2, 2);
  }
  ctx.restore();
}

export function drawDlc2ExitArchway(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dawnFactor: number
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.save();
  // Left & Right steel gantry pillars flanking the road
  drawVoxel(ctx, rx - 12, ry - 76, 12, 12, 42, '#4a5263', '#2a2f3b', '#69748a');
  drawVoxel(ctx, rx - 12, ry + 56, 12, 12, 42, '#4a5263', '#2a2f3b', '#69748a');
  // Overhead green highway exit signboard ("SAÍDA")
  drawVoxel(ctx, rx - 16, ry - 86, 18, 146, 14, '#216b43', '#133d26', '#339460');
  ctx.fillStyle = '#e8f5ec';
  ctx.fillRect(rx - 14, ry - 98, 2, 142);
  ctx.save();
  ctx.translate(rx - 4, ry - 16);
  ctx.rotate(-Math.PI / 2);
  ctx.font = 'bold 9px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5efe0';
  ctx.fillText(tx('SAÍDA', 'EXIT'), 0, 0);
  ctx.restore();

  if (dawnFactor > 0.05) {
    ctx.fillStyle = `rgba(255, 206, 120, ${(0.22 * dawnFactor).toFixed(3)})`;
    ctx.fillRect(rx - 26, ry - 110, 36, 180);
  }
  ctx.restore();
}

export function drawDlc2ImpalaParked(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  damageTier: 0 | 1 | 2 | 3,
  headlightsOn: boolean,
  batteryRatio: number,
  hitFlash: number,
  flickerTimer: number,
  time: number,
  dawnTouchAlpha = 0
) {
  ctx.save();
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.translate(rx, ry);
  ctx.rotate(angle);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.56)';
  ctx.fillRect(-42, -13, 84, 28);

  const flickerOff = flickerTimer > 0 && Math.sin(time * 42) > 0.25;
  const beamActive = headlightsOn && batteryRatio > 0 && !flickerOff;

  if (beamActive) {
    const beamLen = 96 + batteryRatio * 140;
    const beamSpread = 22 + batteryRatio * 42;
    const hGrad = ctx.createLinearGradient(36, 0, 36 + beamLen, 0);
    hGrad.addColorStop(0, `rgba(255, 240, 178, ${(0.22 + batteryRatio * 0.22).toFixed(2)})`);
    hGrad.addColorStop(1, 'rgba(255, 240, 178, 0)');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.moveTo(36, -11);
    ctx.lineTo(36 + beamLen, -beamSpread);
    ctx.lineTo(36 + beamLen, beamSpread);
    ctx.lineTo(36, 11);
    ctx.closePath();
    ctx.fill();
  }

  // Tires
  ctx.fillStyle = '#101218';
  ctx.fillRect(-28, -16, 13, 4);
  ctx.fillRect(15, -16, 13, 4);
  ctx.fillRect(-28, 12, 13, 4);
  ctx.fillRect(15, 12, 13, 4);

  // Chrome bumpers (slightly crooked on damageTier >= 2)
  ctx.fillStyle = '#c8d2de';
  ctx.fillRect(-39, -12, 4, 24);
  ctx.fillRect(35, damageTier >= 2 ? -10 : -12, 4, 22);

  // Body (flash white on zombie impact)
  const bodyTop = hitFlash > 0 ? '#ff9d96' : damageTier >= 3 ? '#94211c' : '#c92a24';
  const bodyFront = hitFlash > 0 ? '#e0584f' : '#7a1512';
  const bodyHi = hitFlash > 0 ? '#ffd4cf' : '#eb4b44';
  drawVoxel(ctx, -36, -13, 72, 24, 10, bodyTop, bodyFront, bodyHi, '#4f0c0a');

  // Chrome trim
  ctx.fillStyle = damageTier >= 2 ? '#8c97a6' : '#d4dee8';
  ctx.fillRect(-34, 0, damageTier >= 2 ? 52 : 68, 2);

  // Hood bulge
  ctx.fillStyle = hitFlash > 0 ? '#ffb5b0' : '#de3831';
  ctx.fillRect(9, -17, 23, 12);

  // Dawn golden sunlight touching the hood in pre-final cutscene
  if (dawnTouchAlpha > 0.01) {
    ctx.fillStyle = `rgba(255, 214, 130, ${(0.55 * dawnTouchAlpha).toFixed(3)})`;
    ctx.fillRect(10, -17, 22, 11);
    ctx.fillStyle = `rgba(255, 242, 194, ${(0.45 * dawnTouchAlpha).toFixed(3)})`;
    ctx.fillRect(22, -16, 10, 9);
  }

  // Cabin & glass
  drawVoxel(ctx, -19, -11, 29, 18, 7, '#a8201b', '#66110e', '#d9413b');
  ctx.fillStyle = '#25394f';
  ctx.fillRect(4, -15, 7, 13);
  ctx.fillRect(-20, -15, 5, 13);

  // Visible bodywork damage from Stop 2 onward (damageTier >= 1)
  if (damageTier >= 1) {
    // Front fender dent & dark scratches
    ctx.fillStyle = '#330b09';
    ctx.fillRect(24, -15, 8, 3);
    ctx.fillRect(14, -7, 12, 2);
    ctx.fillStyle = '#5c1411';
    ctx.fillRect(-8, -11, 10, 2);
  }
  if (damageTier >= 2) {
    // Cracked windshield & primer scrapes
    ctx.fillStyle = '#a8c3db';
    ctx.fillRect(5, -13, 2, 4);
    ctx.fillRect(7, -10, 3, 2);
    ctx.fillStyle = '#474e5c';
    ctx.fillRect(18, -16, 6, 4);
    ctx.fillRect(-24, -8, 7, 4);
  }
  if (damageTier >= 3) {
    // Heavy crumpled hood & soot marks
    ctx.fillStyle = '#1d1f26';
    ctx.fillRect(12, -16, 15, 5);
    ctx.fillRect(-14, -15, 10, 4);
  }

  // Headlights (left headlight flickers/dims at tier >= 2)
  const leftLit = beamActive && !(damageTier >= 2 && Math.sin(time * 24) > 0.35);
  ctx.fillStyle = leftLit ? '#fff5b8' : '#4a4538';
  ctx.fillRect(35, -10, 3, 4);
  ctx.fillStyle = beamActive ? '#fff5b8' : '#4a4538';
  ctx.fillRect(35, 6, 3, 4);

  // Taillights
  ctx.fillStyle = '#ff382e';
  ctx.fillRect(-38, -10, 3, 5);
  ctx.fillRect(-38, 5, 3, 5);

  ctx.restore();
}

export function drawDlc2FinaleQuote(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  alpha: number
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.font = 'bold 13px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = tx('Essa é a história de como você morreu.', 'This is the story of how you died.');
  const cx = Math.round(width / 2);
  const cy = Math.round(height / 2);
  ctx.fillStyle = '#000000';
  ctx.fillText(text, cx + 2, cy + 2);
  ctx.fillStyle = '#f5efe0';
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

/**
 * Builds a seamless slice [startX, startX + sliceWidth) of the DLC 3 ("Congestionamento")
 * 3-segment corridor ground canvas with snow across all segments:
 * Segment 1 (0..seg1End): Orla da floresta (snow-dusted pine needles & road)
 * Segment 2 (seg1End..seg2End): Miolo engarrafado (snowy highway asphalt & concrete dividers)
 * Segment 3 (seg2End..totalWidth): Entrada urbana (snowy urban curbs, crosswalks & drifts)
 */
export function buildDlc3CorridorGroundSlice(
  startX: number,
  sliceWidth: number,
  height: number,
  seed: number,
  seg1End: number,
  seg2End: number,
  totalWidth: number,
  crosswalkXs?: number[]
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = sliceWidth;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const roadTop = 94;
  const roadBot = height - 94;
  const endX = startX + sliceWidth;

  for (let y = 0; y < height; y += 4) {
    for (let lx = 0; lx < sliceWidth; lx += 4) {
      const wx = startX + lx;
      const n = hash2d(wx >> 2, y >> 2, seed + 517);
      const snowMacro = hash2d(wx >> 4, y >> 4, seed + 901);
      const snowMid = hash2d(wx >> 3, y >> 3, seed + 404);
      const inRoad = y >= roadTop && y <= roadBot;
      const inCurb = (y >= roadTop - 8 && y < roadTop) || (y > roadBot && y <= roadBot + 8);
      const isCity = wx >= seg2End;
      const isForest = wx < seg1End;

      if (inRoad) {
        if (isCity) {
          if (snowMacro > 0.72 || snowMid > 0.88) {
            ctx.fillStyle = n > 0.45 ? '#d0dfef' : '#b2c7dd';
          } else {
            ctx.fillStyle = n > 0.76 ? '#242934' : n > 0.35 ? '#1c202a' : '#161922';
          }
        } else if (isForest) {
          if (snowMacro > 0.82) {
            ctx.fillStyle = n > 0.5 ? '#c6d6e6' : '#a7bdd2';
          } else if (snowMid > 0.9) {
            ctx.fillStyle = '#9bb0c4';
          } else {
            ctx.fillStyle = n > 0.8 ? '#272a26' : n > 0.38 ? '#1c2020' : '#151819';
          }
        } else {
          if (snowMacro > 0.8) {
            ctx.fillStyle = n > 0.5 ? '#c4d4e6' : '#a5bacf';
          } else if (snowMid > 0.89) {
            ctx.fillStyle = '#96abc0';
          } else {
            ctx.fillStyle = n > 0.78 ? '#232732' : n > 0.36 ? '#1b1f29' : '#141720';
          }
        }
      } else if (inCurb) {
        if (snowMid > 0.62) {
          ctx.fillStyle = n > 0.5 ? '#cfe0f0' : '#aec2d6';
        } else if (isCity) {
          ctx.fillStyle = n > 0.45 ? '#586275' : '#434b5c';
        } else {
          ctx.fillStyle = n > 0.5 ? '#35383e' : '#262930';
        }
      } else if (isForest) {
        if (snowMid > 0.52) {
          ctx.fillStyle = n > 0.5 ? '#c8daeb' : '#a4bad0';
        } else {
          ctx.fillStyle = n > 0.75 ? '#1e2c1c' : n > 0.4 ? '#152014' : '#0f170f';
        }
      } else if (isCity) {
        ctx.fillStyle = snowMid > 0.38 ? '#c4d6e9' : n > 0.55 ? '#2a303c' : '#20252f';
      } else {
        ctx.fillStyle = snowMid > 0.48 ? '#bed0e3' : n > 0.7 ? '#26292e' : n > 0.35 ? '#1b1f21' : '#141719';
      }
      ctx.fillRect(lx, y, 4, 4);
    }
  }

  // Highway lane lines across the corridor (aligned in world space)
  const midY = Math.round(height / 2);
  ctx.fillStyle = '#c8a642';
  const firstYellow = Math.max(24, Math.floor((startX - 24) / 52) * 52 + 24);
  for (let wx = firstYellow; wx < Math.min(totalWidth - 24, endX); wx += 52) {
    ctx.fillRect(wx - startX, midY - 2, 28, 3);
  }
  ctx.fillStyle = 'rgba(220, 232, 244, 0.24)';
  const firstWhite = Math.max(16, Math.floor((startX - 16) / 48) * 48 + 16);
  for (let wx = firstWhite; wx < Math.min(totalWidth - 16, endX); wx += 48) {
    ctx.fillRect(wx - startX, roadTop + 56, 22, 2);
    ctx.fillRect(wx - startX, roadBot - 58, 22, 2);
  }
  ctx.fillStyle = 'rgba(225, 234, 245, 0.32)';
  ctx.fillRect(0, roadTop + 4, sliceWidth, 2);
  ctx.fillRect(0, roadBot - 6, sliceWidth, 2);

  // Guardrail strips along Segment 2
  const railStart = Math.max(startX, Math.max(0, seg1End));
  const railEnd = Math.min(endX, Math.min(totalWidth, seg2End));
  const firstRail = Math.floor(railStart / 28) * 28;
  for (let wx = firstRail; wx < railEnd; wx += 28) {
    if (wx + 24 < startX) continue;
    const lx = wx - startX;
    ctx.fillStyle = '#4c5669';
    ctx.fillRect(lx, roadTop - 11, 24, 4);
    ctx.fillRect(lx, roadBot + 7, 24, 4);
    ctx.fillStyle = '#d3e3f2';
    ctx.fillRect(lx, roadTop - 12, 24, 2);
    ctx.fillRect(lx, roadBot + 6, 24, 2);
    ctx.fillStyle = '#252b36';
    ctx.fillRect(lx + 10, roadTop - 13, 4, 6);
    ctx.fillRect(lx + 10, roadBot + 7, 4, 6);
  }

  // City entrance crosswalk stripes at Segment 3 boundary & finale approach
  const resolvedCrosswalks =
    crosswalkXs ?? (seg2End < totalWidth ? [seg2End + 46, totalWidth - 320] : []);
  for (const cwX of resolvedCrosswalks) {
    if (cwX < startX - 24 || cwX > endX || cwX > totalWidth - 24) continue;
    ctx.fillStyle = 'rgba(226, 235, 246, 0.42)';
    for (let sy = roadTop + 14; sy < roadBot - 18; sy += 24) {
      ctx.fillRect(cwX - startX, sy, 22, 12);
    }
  }

  // Snow drifts across the entire corridor shoulders (aligned in world space)
  const driftSpacing = 56;
  const firstDriftIdx = Math.max(0, Math.floor((startX - 48) / driftSpacing));
  const lastDriftIdx = Math.min(
    Math.ceil(totalWidth / driftSpacing),
    Math.ceil((endX + 48) / driftSpacing)
  );
  for (let i = firstDriftIdx; i <= lastDriftIdx; i++) {
    const wx = i * driftSpacing + Math.floor(hash2d(i, 7, seed) * 34);
    if (wx < startX - 28 || wx > endX + 28) continue;
    const isCity = wx >= seg2End;
    const sy =
      i % 2 === 0
        ? Math.floor(hash2d(i, 13, seed) * (roadTop - 20))
        : roadBot + 16 + Math.floor(hash2d(i, 19, seed) * 58);
    const lx = wx - startX;
    const w = isCity ? 40 : 30;
    const h = isCity ? 13 : 10;
    ctx.fillStyle = isCity ? 'rgba(220, 234, 248, 0.65)' : 'rgba(208, 224, 240, 0.5)';
    ctx.fillRect(lx - Math.round(w / 2), sy - Math.round(h / 2), w, h);
    ctx.fillStyle = isCity ? 'rgba(244, 250, 255, 0.8)' : 'rgba(236, 245, 255, 0.66)';
    ctx.fillRect(lx - Math.round(w / 3), sy - Math.round(h / 2) + 2, Math.round((w * 2) / 3), Math.max(4, h - 4));
  }

  return canvas;
}

export function buildDlc3CorridorGroundCanvas(
  width: number,
  height: number,
  seed: number,
  seg1End = Math.round(width / 3),
  seg2End = Math.round((width * 2) / 3),
  crosswalkXs?: number[]
): HTMLCanvasElement {
  return buildDlc3CorridorGroundSlice(0, width, height, seed, seg1End, seg2End, width, crosswalkXs);
}

/**
 * Builds a dedicated isolated ground canvas sized to the viewport for each DLC 3 cutscene,
 * ensuring every cutscene takes place in its own self-contained snowy scene.
 */
export function buildDlc3IsolatedCutsceneGroundCanvas(
  scene: 'intro_car' | 'border_sign' | 'final_statue',
  width: number,
  height: number,
  seed: number
): HTMLCanvasElement {
  if (scene === 'intro_car') {
    return buildDlc3CorridorGroundCanvas(width, height, seed + 11, width + 1, width + 2, []);
  }
  if (scene === 'border_sign') {
    const borderX = Math.round(width * (460 / 960));
    return buildDlc3CorridorGroundCanvas(width, height, seed + 29, -1, borderX, [borderX + 46]);
  }
  return buildDlc3CorridorGroundCanvas(width, height, seed + 47, -1, 0, [width - 320]);
}

const DLC3_CAR_PALETTES = [
  { top: '#43699e', front: '#253c5e', hi: '#6a94cf' }, // Steel blue sedan
  { top: '#8f4739', front: '#54241c', hi: '#b86454' }, // Rust brick coupe
  { top: '#577355', front: '#314530', hi: '#7c9c7a' }, // Forest green station wagon
  { top: '#877f66', front: '#4f4a39', hi: '#aba287' }, // Sand beige sedan
  { top: '#6d5c80', front: '#3d324a', hi: '#937fa8' }, // Plum hatchback
  { top: '#b8b6ad', front: '#696861', hi: '#e0ded5' }, // Silver taxi/compact
];

export function drawDlc3TrafficCar(
  ctx: CanvasRenderingContext2D,
  car: Dlc3TrafficCar,
  time: number,
  showInteractPrompt = false
) {
  const rx = Math.round(car.x);
  const ry = Math.round(car.y);
  const hw = Math.round(car.width * 0.5);
  const hh = Math.round(car.height * 0.5);
  const pal = DLC3_CAR_PALETTES[car.colorVariant % DLC3_CAR_PALETTES.length];

  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(car.angle);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.fillRect(-hw - 4, -hh + 2, car.width + 8, car.height + 6);

  if (car.state === 'wrecked') {
    // Charred exploded frame (passable cleared lane)
    drawVoxel(ctx, -hw, -hh, car.width, car.height - 2, 4, '#242730', '#12141a', '#353a47');
    ctx.fillStyle = '#0f1014';
    ctx.fillRect(-hw + 6, -hh + 3, car.width - 12, car.height - 8);
    ctx.fillStyle = '#3a2b22';
    ctx.fillRect(-hw + 12, -hh + 5, 16, 4);
    ctx.restore();
    return;
  }

  // Tires
  ctx.fillStyle = '#11141c';
  ctx.fillRect(-hw + 6, -hh - 3, 11, 3);
  ctx.fillRect(hw - 17, -hh - 3, 11, 3);
  ctx.fillRect(-hw + 6, hh, 11, 3);
  ctx.fillRect(hw - 17, hh, 11, 3);

  const flash = car.hitFlash > 0;
  const topCol = flash ? '#ffd9cc' : car.state === 'burning' ? '#63372c' : pal.top;
  const frontCol = flash ? '#e88b76' : car.state === 'burning' ? '#361b15' : pal.front;
  const hiCol = flash ? '#ffffff' : car.state === 'burning' ? '#8c4b39' : pal.hi;

  drawVoxel(ctx, -hw, -hh, car.width, car.height, 9, topCol, frontCol, hiCol, '#14171f');

  // Cabin roof & glass
  const cabW = Math.round(car.width * 0.48);
  const cabH = Math.round(car.height * 0.72);
  drawVoxel(ctx, -Math.round(cabW * 0.55), -Math.round(cabH * 0.5) - 3, cabW, cabH, 6, topCol, frontCol, hiCol);
  ctx.fillStyle = '#243547';
  ctx.fillRect(Math.round(cabW * 0.22), -Math.round(cabH * 0.42) - 4, 6, Math.round(cabH * 0.78));
  ctx.fillRect(-Math.round(cabW * 0.5), -Math.round(cabH * 0.42) - 4, 4, Math.round(cabH * 0.78));

  // Headlights & taillights
  ctx.fillStyle = car.isStarterCar ? '#ffe599' : '#6e7582';
  ctx.fillRect(hw - 2, -hh + 3, 3, 4);
  ctx.fillRect(hw - 2, hh - 7, 3, 4);
  ctx.fillStyle = car.alarmActiveTimer > 0 && Math.sin(time * 24) > 0 ? '#ff4a3d' : '#7a2520';
  ctx.fillRect(-hw - 1, -hh + 3, 3, 4);
  ctx.fillRect(-hw - 1, hh - 7, 3, 4);

  // Wrapped Christmas present inside/on back seat when not yet looted
  if (car.hasPresent && car.state === 'intact') {
    const giftColors = [
      { box: '#e03e3e', ribbon: '#ffd447' },
      { box: '#2fa85b', ribbon: '#ff5252' },
      { box: '#388ae6', ribbon: '#fff1a8' },
    ];
    const gc = giftColors[car.presentColor % giftColors.length];
    const gx = -12;
    const gy = -8;
    const bounce = Math.round(Math.sin(time * 5 + car.id) * 1.2);
    ctx.fillStyle = '#0c0f16';
    ctx.fillRect(gx - 6, gy - 11 + bounce, 12, 11);
    ctx.fillStyle = gc.box;
    ctx.fillRect(gx - 5, gy - 10 + bounce, 10, 9);
    ctx.fillStyle = gc.ribbon;
    ctx.fillRect(gx - 1, gy - 10 + bounce, 2, 9);
    ctx.fillRect(gx - 5, gy - 6 + bounce, 10, 2);
    ctx.fillRect(gx - 3, gy - 12 + bounce, 6, 2);
  }

  // Alarm hazard blinking lights
  if (car.alarmActiveTimer > 0) {
    const blink = Math.sin(time * 26) > 0;
    if (blink) {
      ctx.fillStyle = 'rgba(255, 86, 56, 0.5)';
      ctx.fillRect(-hw - 5, -hh - 4, 8, 8);
      ctx.fillRect(hw - 3, hh - 4, 8, 8);
      ctx.fillStyle = '#ffbf47';
      ctx.fillRect(-hw - 2, -hh - 1, 3, 3);
      ctx.fillRect(hw - 1, hh - 1, 3, 3);
    }
  }

  // Burning flames & danger countdown indicator
  if (car.state === 'burning') {
    const flicker = Math.sin(time * 24 + car.id) * 3;
    ctx.fillStyle = 'rgba(255, 118, 28, 0.45)';
    ctx.beginPath();
    ctx.arc(0, -8, 22 + flicker, 0, Math.PI * 2);
    ctx.fill();
    for (let f = -14; f <= 14; f += 9) {
      const fh = 8 + Math.round(Math.abs(Math.sin(time * 18 + f)) * 9);
      ctx.fillStyle = '#ff631c';
      ctx.fillRect(f - 3, -10 - fh, 6, fh);
      ctx.fillStyle = '#ffd54a';
      ctx.fillRect(f - 1, -8 - Math.round(fh * 0.6), 3, Math.round(fh * 0.6));
    }
  }

  ctx.restore();

  // World-space upright overlays (blast timer)
  if (car.state === 'burning') {
    const pct = Math.max(0, Math.min(1, car.burnTimer / Math.max(0.1, car.maxBurnTimer)));
    ctx.save();
    ctx.strokeStyle = '#ff4b33';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(rx, ry, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#090b10';
    ctx.fillRect(rx - 18, ry - 36, 36, 7);
    ctx.fillStyle = pct < 0.35 ? '#ff3b30' : '#ffaa33';
    ctx.fillRect(rx - 17, ry - 35, Math.max(2, Math.round(34 * pct)), 5);
    ctx.restore();
  }
}

export function drawDlc3StreetLamp(
  ctx: CanvasRenderingContext2D,
  lamp: Dlc3StreetLamp,
  time: number,
  hideBase = false
) {
  const rx = Math.round(lamp.x);
  const ry = Math.round(lamp.y);
  const flickerOn = lamp.lit && Math.sin(time * 13 + lamp.flickerSeed) > -0.55;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(rx - (hideBase ? 5 : 8), ry - 2, hideBase ? 10 : 16, hideBase ? 4 : 6);
  if (!hideBase) {
    drawVoxel(ctx, rx - 4, ry - 4, 8, 6, 4, '#4d5566', '#2a2f3b', '#6d778c');
  }
  ctx.fillStyle = '#222733';
  ctx.fillRect(rx - 2, ry - 44, 4, 44);
  ctx.fillStyle = '#404859';
  ctx.fillRect(rx - 2, ry - 46, 12, 3);
  if (flickerOn) {
    ctx.fillStyle = 'rgba(255, 224, 152, 0.2)';
    ctx.beginPath();
    ctx.arc(rx + 8, ry - 40, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0b3';
    ctx.fillRect(rx + 6, ry - 43, 6, 4);
  } else {
    ctx.fillStyle = '#363b47';
    ctx.fillRect(rx + 6, ry - 43, 6, 4);
  }
  ctx.restore();
}

export function drawDlc3BorderSign(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.fillRect(rx - 18, ry - 4, 36, 10);
  // Steel highway posts
  ctx.fillStyle = '#4f586b';
  ctx.fillRect(rx - 14, ry - 46, 4, 44);
  ctx.fillRect(rx + 10, ry - 46, 4, 44);
  // Green highway sign
  drawVoxel(ctx, rx - 30, ry - 60, 60, 14, 18, '#236e45', '#133d26', '#369964');
  ctx.strokeStyle = '#e8f5ec';
  ctx.lineWidth = 2;
  ctx.strokeRect(rx - 28, ry - 76, 56, 26);
  ctx.font = 'bold 6px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5efe0';
  ctx.fillText(tx('CIDADE', 'CITY'), rx, ry - 64);
  ctx.fillText('2 KM', rx, ry - 54);
  ctx.restore();
}

export function drawDlc3FallenFlashlight(
  ctx: CanvasRenderingContext2D,
  targetX: number,
  targetY: number,
  flashlightX: number,
  flashlightY: number,
  flashlightOn: boolean
) {
  const rx = Math.round(targetX);
  const ry = Math.round(targetY);
  const fx = Math.round(flashlightX);
  const fy = Math.round(flashlightY);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(fx - 7, fy - 1, 14, 4);
  ctx.fillStyle = '#363c4a';
  ctx.fillRect(fx - 6, fy - 3, 9, 4);
  ctx.fillStyle = '#6f788c';
  ctx.fillRect(fx + 2, fy - 4, 4, 5);
  if (flashlightOn) {
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(fx + 5, fy - 3, 2, 3);
    const beamGrad = ctx.createLinearGradient(fx + 6, fy - 2, rx + 8, ry - 12);
    beamGrad.addColorStop(0, 'rgba(255, 244, 185, 0.35)');
    beamGrad.addColorStop(1, 'rgba(255, 244, 185, 0.04)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(fx + 5, fy - 3);
    ctx.lineTo(rx - 14, ry - 36);
    ctx.lineTo(rx + 18, ry + 4);
    ctx.lineTo(fx + 5, fy + 1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawDlc3JessicaStatue(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  flashlightX: number,
  flashlightY: number,
  flashlightOn: boolean,
  time: number,
  isStone = true
) {
  drawDlc3FallenFlashlight(ctx, x, y, flashlightX, flashlightY, flashlightOn);
  if (isStone) {
    drawCityStatue(
      ctx,
      {
        id: 901,
        corner: 'memorial',
        x: Math.round(x),
        y: Math.round(y),
        lit: false,
        lightFuel: 0,
        remainingSeconds: 0,
        maxSeconds: 180,
        igniteProgress: 0,
        bounceTimer: 0,
      },
      time,
      false,
      false
    );
  }
}

export function drawDlc3VisitorSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  alpha: number,
  time: number
) {
  if (alpha <= 0.01) return;
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const sway = Math.round(Math.sin(time * 2.2) * 1);
  // Tall eerie silhouette in dark coat
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(rx - 10, ry - 3, 20, 6);
  ctx.fillStyle = '#07090e';
  ctx.fillRect(rx - 7, ry - 28 + sway, 14, 26);
  ctx.fillRect(rx - 5, ry - 38 + sway, 10, 11);
  // Subtle outstretched hand reaching for the flashlight
  ctx.fillRect(rx - 14, ry - 22 + sway, 7, 4);
  // Faint pale eyes in the dark
  ctx.fillStyle = 'rgba(218, 228, 242, 0.58)';
  ctx.fillRect(rx - 3, ry - 34 + sway, 2, 2);
  ctx.fillRect(rx + 1, ry - 34 + sway, 2, 2);
  ctx.restore();
}

export function drawDlc3BreathRing(
  ctx: CanvasRenderingContext2D,
  playerX: number,
  playerY: number,
  breathSeconds: number,
  maxBreathSeconds: number,
  time: number
) {
  const rx = Math.round(playerX);
  const ry = Math.round(playerY) - 2;
  const pct = Math.max(0, Math.min(1, breathSeconds / Math.max(1, maxBreathSeconds)));
  const urgent = breathSeconds <= 10;
  const pulseR = urgent ? 18 + Math.sin(time * 12) * 2.2 : 18;

  ctx.save();
  // Subtle dark track
  ctx.strokeStyle = 'rgba(10, 14, 22, 0.65)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(rx, ry, pulseR, 0, Math.PI * 2);
  ctx.stroke();

  // Active breath arc
  ctx.strokeStyle = urgent
    ? Math.sin(time * 14) > 0
      ? '#ff4757'
      : '#ff8a73'
    : breathSeconds <= 18
      ? '#ffcf5c'
      : '#5ce1ff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(rx, ry, pulseR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
  ctx.stroke();
  ctx.restore();
}


