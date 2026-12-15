import {
  EnemyKind,
  LanSnapshotBullet,
  LanSnapshotZombie,
  LanWorldSnapshot,
  WeaponId,
} from './types';

const ENEMY_KINDS: EnemyKind[] = [
  'normal',
  'runner',
  'spitter',
  'gnawer',
  'brute',
  'tracker',
  'extinguisher',
];

const WEAPON_IDS: WeaponId[] = [
  'starter',
  'torch',
  'axe',
  'shotgun',
  'bow',
  'crossbow',
  'slingshot',
  'flaregun',
  'nailgun',
  'spear',
  'pan',
  'scythe',
  'chainsaw',
  'dynamite',
];

const enemyToIdx = new Map<string, number>();
ENEMY_KINDS.forEach((k, i) => enemyToIdx.set(k, i));

const weaponToIdx = new Map<string, number>();
WEAPON_IDS.forEach((w, i) => weaponToIdx.set(w, i));

type CompactZombieTuple = [
  id: number,
  kindIdx: number | string,
  x10: number,
  y10: number,
  vx: number,
  vy: number,
  hp: number,
  maxHp: number,
  facing100: number | null,
  walk100: number,
  hitFlash: number,
  burn10: number,
  emerge100: number,
  flags: number,
  specialTimer: number,
  stolenFuel: number,
  pinnedTimer: number,
];

type CompactBulletTuple = [
  ownerPlayerId: number,
  x10: number,
  y10: number,
  prevX10: number,
  prevY10: number,
  vx: number,
  vy: number,
  weaponIdx: number | string | null,
  flags: number,
];

export interface CompactWireSnapshotPayload {
  v: 2;
  /** Stripped fast snapshot (no obstacles/heavy DLC blobs/sounds/fx) */
  s: Omit<LanWorldSnapshot, 'zombies' | 'bullets' | 'obstacles' | 'sounds' | 'fxEvents' | 'obstacleDelta' | 'dlc2State' | 'dlc3State'>;
  z: CompactZombieTuple[];
  b: CompactBulletTuple[];
}

export function encodeCompactZombie(z: LanSnapshotZombie): CompactZombieTuple {
  const flags =
    (z.isRed ? 1 : 0) |
    (z.isGreenGlowing ? 2 : 0);
  const kIdx = enemyToIdx.get(z.kind);
  return [
    z.id,
    kIdx !== undefined ? kIdx : z.kind,
    Math.round(z.x * 10),
    Math.round(z.y * 10),
    Math.round(z.vx),
    Math.round(z.vy),
    Math.round(z.hp * 10) / 10,
    Math.round((z.maxHp ?? 0) * 10) / 10,
    z.facingAngle !== undefined ? Math.round(z.facingAngle * 100) : null,
    Math.round(z.walkPhase * 100),
    Math.round((z.hitFlash ?? 0) * 100) / 100,
    Math.round((z.burnTimer ?? 0) * 10),
    Math.round((z.emergeTimer ?? 0) * 100),
    flags,
    Math.round((z.specialTimer ?? 0) * 100) / 100,
    Math.round((z.stolenFuel ?? 0) * 10) / 10,
    Math.round((z.pinnedTimer ?? 0) * 100) / 100,
  ];
}

export function decodeCompactZombie(t: CompactZombieTuple): LanSnapshotZombie {
  const kindRaw = t[1];
  const kind = (typeof kindRaw === 'number' ? ENEMY_KINDS[kindRaw] ?? 'normal' : kindRaw) as EnemyKind;
  const flags = t[13] ?? 0;
  return {
    id: t[0],
    kind,
    x: t[2] / 10,
    y: t[3] / 10,
    vx: t[4],
    vy: t[5],
    hp: t[6],
    maxHp: t[7] > 0 ? t[7] : undefined,
    facingAngle: t[8] !== null && t[8] !== undefined ? t[8] / 100 : undefined,
    walkPhase: t[9] / 100,
    hitFlash: t[10],
    burnTimer: t[11] / 10,
    emergeTimer: t[12] / 100,
    isRed: Boolean(flags & 1),
    isGreenGlowing: Boolean(flags & 2),
    specialTimer: t[14] > 0 ? t[14] : undefined,
    stolenFuel: t[15],
    pinnedTimer: t[16] > 0 ? t[16] : undefined,
  };
}

export function encodeCompactBullet(b: LanSnapshotBullet): CompactBulletTuple {
  const flags =
    (b.isExplosive ? 1 : 0) |
    (b.isFlare ? 2 : 0) |
    (b.isNail ? 4 : 0) |
    (b.isBolt ? 8 : 0) |
    (b.isPellet ? 16 : 0);
  const wIdx = b.weaponId ? weaponToIdx.get(b.weaponId) : undefined;
  return [
    b.ownerPlayerId,
    Math.round(b.x * 10),
    Math.round(b.y * 10),
    Math.round(b.prevX * 10),
    Math.round(b.prevY * 10),
    Math.round(b.vx),
    Math.round(b.vy),
    wIdx !== undefined ? wIdx : b.weaponId ?? null,
    flags,
  ];
}

export function decodeCompactBullet(t: CompactBulletTuple): LanSnapshotBullet {
  const wRaw = t[7];
  const weaponId =
    wRaw === null || wRaw === undefined
      ? undefined
      : typeof wRaw === 'number'
        ? WEAPON_IDS[wRaw]
        : (wRaw as WeaponId);
  const flags = t[8] ?? 0;
  return {
    ownerPlayerId: t[0],
    x: t[1] / 10,
    y: t[2] / 10,
    prevX: t[3] / 10,
    prevY: t[4] / 10,
    vx: t[5],
    vy: t[6],
    weaponId,
    isExplosive: Boolean(flags & 1),
    isFlare: Boolean(flags & 2),
    isNail: Boolean(flags & 4),
    isBolt: Boolean(flags & 8),
    isPellet: Boolean(flags & 16),
  };
}

/**
 * Encodes a continuous world snapshot into a compact positional payload suitable for
 * the fast unreliable WebRTC DataChannel (< ~10 KB in typical waves) and low-overhead LAN frames.
 * Heavy/discrete fields (obstacles, fxEvents, sounds, dlc2State, dlc3State) are intentionally
 * omitted here so they travel over the reliable channel without blocking movement updates.
 */
export function packFastWorldSnapshot(snap: LanWorldSnapshot): CompactWireSnapshotPayload {
  const {
    zombies,
    bullets,
    obstacles: _obs,
    sounds: _snd,
    fxEvents: _fx,
    obstacleDelta: _od,
    dlc2State: _d2,
    dlc3State: _d3,
    ...rest
  } = snap;
  void _obs;
  void _snd;
  void _fx;
  void _od;
  void _d2;
  void _d3;
  return {
    v: 2,
    s: rest,
    z: zombies.map(encodeCompactZombie),
    b: bullets.map(encodeCompactBullet),
  };
}

export function unpackWorldSnapshot(raw: unknown): LanWorldSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<CompactWireSnapshotPayload> & Partial<LanWorldSnapshot>;
  if (candidate.v === 2 && candidate.s && Array.isArray(candidate.z) && Array.isArray(candidate.b)) {
    return {
      ...candidate.s,
      zombies: candidate.z.map(decodeCompactZombie),
      bullets: candidate.b.map(decodeCompactBullet),
    } as LanWorldSnapshot;
  }
  if (typeof candidate.seq === 'number' && Array.isArray(candidate.players)) {
    return candidate as LanWorldSnapshot;
  }
  return null;
}
