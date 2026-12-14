import { isEnglish } from './i18n';
import { ARENA_RENDER_SCALE } from './zombies';

export type WeaponId =
  | 'starter'
  | 'axe'
  | 'bow'
  | 'crossbow'
  | 'shotgun'
  | 'spear'
  | 'pan'
  | 'slingshot'
  | 'scythe'
  | 'nailgun'
  | 'flaregun'
  | 'dynamite'
  | 'chainsaw'
  | 'torch';

export type WeaponOrigin =
  | 'initial'
  | 'ground'
  | 'unlockable'
  | 'ground_rare'
  | 'exclusive'
  | 'boss_lumberjack';

export type WeaponRecoilTier = 'none' | 'light' | 'strong' | 'forward_drag';

export interface WeaponDefinition {
  id: WeaponId;
  slotNumber: number;
  name: string;
  origin: WeaponOrigin;
  originLabel: string;
  category: 'melee' | 'ranged' | 'throwable' | 'special';
  damage: number;
  damageNote?: string;
  throwDamage?: number;
  pellets?: number;
  burstCount?: number;
  damageIsPerSecond?: boolean;
  reloadSeconds: number;
  chargeSeconds?: number;
  overheatSeconds?: number;
  recoilTier: WeaponRecoilTier;
  recoilDesignPx: number;
  recoilDragsForward?: boolean;
  knockbackDesignPx: number;
  knockbackNote?: string;
  pinSeconds?: number;
  pinRequiredHits?: number;
  pierceCount?: number;
  interruptSeconds?: number;
  explosionRadiusDesignPx?: number;
  groundFireSeconds?: number;
  appliesBurn?: boolean;
  arcCleaveAll?: boolean;
  canChopTrees?: boolean;
  canReflectAcidSpit?: boolean;
  silent?: boolean;
  attractsZombiesCount?: number;
  spreadConeDeg?: number;
  pinRequiresObstacleBehind?: boolean;
  ricochetMin?: number;
  ricochetMax?: number;
  ricochetRareThreshold?: number;
  isLongThrust?: boolean;
  teammatePrankPush?: boolean;
  isExclusive: boolean;
  neverDespawnsOnGround: boolean;
  removedByMeleeOnly: boolean;
  // Staged rollout flags: keep unreleased weapons prepared in code only
  implementedInGameplay: boolean;
  hasSpriteImplemented: boolean;
  selectableInArmory: boolean;
  availableInBuildMode: boolean;
}

// Prepared weapon & combat constants (design space 480x270 -> canvas 960x540 via ARENA_RENDER_SCALE = 2)
export const WEAPON_DEFAULT_RELOAD_SECONDS = 1.0;
export const WEAPON_PROJECTILE_SPEED_DESIGN_PX = 380;
export const WEAPON_PROJECTILE_SPEED_CANVAS_PX =
  WEAPON_PROJECTILE_SPEED_DESIGN_PX * ARENA_RENDER_SCALE; // 760 px/s
export const WEAPON_AUTO_AIM_RANGE_DESIGN_PX = 240;
export const WEAPON_AUTO_AIM_RANGE_CANVAS_PX =
  WEAPON_AUTO_AIM_RANGE_DESIGN_PX * ARENA_RENDER_SCALE; // 480 px
export const WEAPON_HANDOFF_RADIUS_DESIGN_PX = 34;
export const WEAPON_HANDOFF_RADIUS_CANVAS_PX =
  WEAPON_HANDOFF_RADIUS_DESIGN_PX * ARENA_RENDER_SCALE; // 68 px
export const WEAPON_DROP_RECOLLECT_DELAY_SECONDS = 0.85;
export const WEAPON_FRIENDLY_FIRE_STUN_SECONDS = 1.0;
export const WEAPON_FRIENDLY_FIRE_EXTRA_DAMAGE = 1;
export const WEAPON_MAX_RECOIL_WEAPONS = 3; // Besta, Espingarda, Motosserra

export const WEAPON_CATALOG: Record<WeaponId, WeaponDefinition> = {
  starter: {
    id: 'starter',
    slotNumber: 0,
    name: 'Revólver',
    origin: 'initial',
    originLabel: 'Inicial (todos)',
    category: 'ranged',
    damage: 1,
    reloadSeconds: 1.0,
    recoilTier: 'none',
    recoilDesignPx: 0,
    knockbackDesignPx: 0,
    knockbackNote: 'Padrão inicial',
    silent: false,
    isExclusive: false,
    neverDespawnsOnGround: false,
    removedByMeleeOnly: true,
    implementedInGameplay: true,
    hasSpriteImplemented: true,
    selectableInArmory: true,
    availableInBuildMode: true,
  },
  axe: {
    id: 'axe',
    slotNumber: 1,
    name: 'Machado',
    origin: 'initial',
    originLabel: 'Inicial (todos)',
    category: 'melee',
    damage: 2,
    damageNote: '2 (arremesso: 3)',
    throwDamage: 3,
    reloadSeconds: 1.0,
    recoilTier: 'none',
    recoilDesignPx: 0,
    knockbackDesignPx: 20,
    knockbackNote: 'Empurra 20 px',
    canChopTrees: true,
    isExclusive: false,
    neverDespawnsOnGround: false,
    removedByMeleeOnly: false,
    implementedInGameplay: true,
    hasSpriteImplemented: true,
    selectableInArmory: true,
    availableInBuildMode: true,
  },
  bow: {
    id: 'bow',
    slotNumber: 2,
    name: 'Arco',
    origin: 'ground',
    originLabel: 'Chão',
    category: 'ranged',
    damage: 2,
    reloadSeconds: 0,
    chargeSeconds: 0.35,
    recoilTier: 'none',
    recoilDesignPx: 0,
    knockbackDesignPx: 0,
    knockbackNote: 'Tiro preciso e silencioso sem recarga de pente (só tempo para puxar a corda)',
    silent: true,
    isExclusive: false,
    neverDespawnsOnGround: false,
    removedByMeleeOnly: true,
    implementedInGameplay: true,
    hasSpriteImplemented: true,
    selectableInArmory: true,
    availableInBuildMode: true,
  },
  crossbow: {
    id: 'crossbow',
    slotNumber: 3,
    name: 'Besta',
    origin: 'unlockable',
    originLabel: 'Desbloqueável',
    category: 'ranged',
    damage: 3,
    reloadSeconds: 2.0,
    recoilTier: 'light',
    recoilDesignPx: 8,
    knockbackDesignPx: 0,
    knockbackNote: 'Prega o alvo por 1,5 s se houver árvore ou pedra atrás',
    pinSeconds: 1.5,
    pinRequiresObstacleBehind: true,
    silent: true,
    isExclusive: false,
    neverDespawnsOnGround: false,
    removedByMeleeOnly: true,
    implementedInGameplay: true,
    hasSpriteImplemented: true,
    selectableInArmory: true,
    availableInBuildMode: true,
  },
  shotgun: {
    id: 'shotgun',
    slotNumber: 4,
    name: 'Espingarda',
    origin: 'ground_rare',
    originLabel: 'Chão / drop raro',
    category: 'ranged',
    damage: 4,
    damageNote: '4 por projétil (3 projéteis)',
    pellets: 3,
    spreadConeDeg: 35,
    reloadSeconds: 2.2,
    recoilTier: 'strong',
    recoilDesignPx: 28,
    knockbackDesignPx: 36,
    knockbackNote: 'Cone 35°; empurra 36 px; barulho atrai até 4 zumbis',
    silent: false,
    attractsZombiesCount: 4,
    isExclusive: false,
    neverDespawnsOnGround: false,
    removedByMeleeOnly: true,
    implementedInGameplay: true,
    hasSpriteImplemented: true,
    selectableInArmory: true,
    availableInBuildMode: true,
  },
  spear: {
    id: 'spear',
    slotNumber: 5,
    name: 'Lança',
    origin: 'ground',
    originLabel: 'Chão',
    category: 'melee',
    damage: 2,
    reloadSeconds: 0.9,
    recoilTier: 'none',
    recoilDesignPx: 0,
    knockbackDesignPx: 30,
    knockbackNote: 'Estocada longa; empurra 30 px e atravessa 2 zumbis em fila',
    pierceCount: 2,
    isLongThrust: true,
    silent: true,
    isExclusive: false,
    neverDespawnsOnGround: false,
    removedByMeleeOnly: false,
    implementedInGameplay: true,
    hasSpriteImplemented: true,
    selectableInArmory: true,
    availableInBuildMode: true,
  },
  pan: {
    id: 'pan',
    slotNumber: 6,
    name: 'Frigideira',
    origin: 'ground',
    originLabel: 'Chão',
    category: 'melee',
    damage: 1,
    reloadSeconds: 0.8,
    recoilTier: 'none',
    recoilDesignPx: 0,
    knockbackDesignPx: 40,
    knockbackNote: 'Empurra 40 px; devolve ácido com bom timing',
    canReflectAcidSpit: true,
    teammatePrankPush: true,
    silent: true,
    isExclusive: false,
    neverDespawnsOnGround: false,
    removedByMeleeOnly: false,
    implementedInGameplay: true,
    hasSpriteImplemented: true,
    selectableInArmory: true,
    availableInBuildMode: true,
  },
  slingshot: {
    id: 'slingshot',
    slotNumber: 7,
    name: 'Estilingue',
    origin: 'ground',
    originLabel: 'Chão',
    category: 'ranged',
    damage: 1,
    reloadSeconds: 0.6,
    recoilTier: 'none',
    recoilDesignPx: 0,
    knockbackDesignPx: 0,
    knockbackNote: 'Alcance ampliado; ricocheteia em alvos próximos 1–4× e interrompe por 0,3 s',
    interruptSeconds: 0.3,
    ricochetMin: 1,
    ricochetMax: 4,
    ricochetRareThreshold: 3,
    silent: true,
    isExclusive: false,
    neverDespawnsOnGround: false,
    removedByMeleeOnly: true,
    implementedInGameplay: true,
    hasSpriteImplemented: true,
    selectableInArmory: true,
    availableInBuildMode: true,
  },
  scythe: {
    id: 'scythe',
    slotNumber: 8,
    name: 'Foice',
    origin: 'exclusive',
    originLabel: 'Exclusiva (100% portador)',
    category: 'melee',
    damage: 2,
    reloadSeconds: 1.3,
    recoilTier: 'none',
    recoilDesignPx: 0,
    knockbackDesignPx: 16,
    knockbackNote: 'Corta todos no arco; empurra 16 px',
    arcCleaveAll: true,
    isExclusive: true,
    neverDespawnsOnGround: true,
    removedByMeleeOnly: false,
    implementedInGameplay: false,
    hasSpriteImplemented: false,
    selectableInArmory: false,
    availableInBuildMode: false,
  },
  nailgun: {
    id: 'nailgun',
    slotNumber: 9,
    name: 'Pistola de Pregos',
    origin: 'exclusive',
    originLabel: 'Exclusiva (100% portador)',
    category: 'ranged',
    damage: 1,
    damageNote: '1 por prego',
    burstCount: 3,
    reloadSeconds: 2.0,
    recoilTier: 'none',
    recoilDesignPx: 0,
    knockbackDesignPx: 0,
    knockbackNote: '3 pregos prendem 1 s',
    pinRequiredHits: 3,
    pinSeconds: 1.0,
    isExclusive: true,
    neverDespawnsOnGround: true,
    removedByMeleeOnly: true,
    implementedInGameplay: true,
    hasSpriteImplemented: true,
    selectableInArmory: true,
    availableInBuildMode: true,
  },
  flaregun: {
    id: 'flaregun',
    slotNumber: 10,
    name: 'Sinalizador',
    origin: 'ground',
    originLabel: 'Chão',
    category: 'ranged',
    damage: 2,
    damageNote: '2 + queimadura',
    reloadSeconds: 4.0,
    recoilTier: 'none',
    recoilDesignPx: 0,
    knockbackDesignPx: 0,
    knockbackNote: 'Fogo no chão por 8 s',
    appliesBurn: true,
    groundFireSeconds: 8.0,
    isExclusive: false,
    neverDespawnsOnGround: false,
    removedByMeleeOnly: true,
    implementedInGameplay: true,
    hasSpriteImplemented: true,
    selectableInArmory: true,
    availableInBuildMode: true,
  },
  dynamite: {
    id: 'dynamite',
    slotNumber: 11,
    name: 'Dinamite',
    origin: 'ground',
    originLabel: 'Chão',
    category: 'throwable',
    damage: 6,
    damageNote: '6 em área',
    reloadSeconds: 2.7,
    recoilTier: 'none',
    recoilDesignPx: 0,
    knockbackDesignPx: 24,
    knockbackNote: 'Empurra todos (explosão de 50 px)',
    explosionRadiusDesignPx: 50,
    isExclusive: false,
    neverDespawnsOnGround: false,
    removedByMeleeOnly: true,
    implementedInGameplay: true,
    hasSpriteImplemented: true,
    selectableInArmory: true,
    availableInBuildMode: true,
  },
  chainsaw: {
    id: 'chainsaw',
    slotNumber: 12,
    name: 'Motosserra',
    origin: 'boss_lumberjack',
    originLabel: 'Lenhador Maldito',
    category: 'special',
    damage: 4,
    damageNote: '4 por segundo',
    damageIsPerSecond: true,
    reloadSeconds: 4.0,
    overheatSeconds: 2.5,
    recoilTier: 'forward_drag',
    recoilDesignPx: 14,
    recoilDragsForward: true,
    knockbackDesignPx: 10,
    knockbackNote: 'Sobreaquece após 2,5 s',
    canChopTrees: true,
    isExclusive: true,
    neverDespawnsOnGround: true,
    removedByMeleeOnly: false,
    implementedInGameplay: true,
    hasSpriteImplemented: true,
    selectableInArmory: true,
    availableInBuildMode: true,
  },
  torch: {
    id: 'torch',
    slotNumber: 13,
    name: 'Tocha',
    origin: 'initial',
    originLabel: 'Ferramenta',
    category: 'special',
    damage: 0,
    reloadSeconds: 0,
    recoilTier: 'none',
    recoilDesignPx: 0,
    knockbackDesignPx: 0,
    isExclusive: false,
    neverDespawnsOnGround: false,
    removedByMeleeOnly: false,
    implementedInGameplay: true,
    hasSpriteImplemented: true,
    selectableInArmory: true,
    availableInBuildMode: true,
  },
};

export const WEAPON_CATALOG_ORDER: WeaponId[] = [
  'starter',
  'axe',
  'bow',
  'crossbow',
  'shotgun',
  'spear',
  'pan',
  'slingshot',
  'scythe',
  'nailgun',
  'flaregun',
  'dynamite',
  'chainsaw',
  'torch',
];

export function isValidWeaponId(val: unknown): val is WeaponId {
  return typeof val === 'string' && val in WEAPON_CATALOG;
}

const EN_WEAPON_COPY: Record<
  WeaponId,
  { name: string; originLabel: string; damageNote?: string; knockbackNote?: string }
> = {
  starter: {
    name: 'Revolver',
    originLabel: 'Starter (all)',
    knockbackNote: 'Starter sidearm',
  },
  axe: {
    name: 'Axe',
    originLabel: 'Starter (all)',
    damageNote: '2 (thrown: 3)',
    knockbackNote: 'Pushes 20 px',
  },
  bow: {
    name: 'Bow',
    originLabel: 'Ground',
    knockbackNote: 'Silent, accurate shot with no magazine reload (draw time only)',
  },
  crossbow: {
    name: 'Crossbow',
    originLabel: 'Unlockable',
    knockbackNote: 'Pins target for 1.5s if a tree or rock is behind it',
  },
  shotgun: {
    name: 'Shotgun',
    originLabel: 'Ground / rare drop',
    damageNote: '4 per pellet (3 pellets)',
    knockbackNote: '35° cone; pushes 36 px; noise attracts up to 4 zombies',
  },
  spear: {
    name: 'Spear',
    originLabel: 'Ground',
    knockbackNote: 'Long thrust; pushes 30 px and pierces 2 zombies in a line',
  },
  pan: {
    name: 'Frying Pan',
    originLabel: 'Ground',
    knockbackNote: 'Pushes 40 px; deflects acid spit with good timing',
  },
  slingshot: {
    name: 'Slingshot',
    originLabel: 'Ground',
    knockbackNote: 'Long range; ricochets between nearby targets 1–4× and stuns for 0.3s',
  },
  scythe: {
    name: 'Scythe',
    originLabel: 'Exclusive (100% wielder)',
    knockbackNote: 'Cleaves all in arc; pushes 16 px',
  },
  nailgun: {
    name: 'Nail Gun',
    originLabel: 'Exclusive (100% wielder)',
    damageNote: '1 per nail',
    knockbackNote: '3 nails pin for 1s',
  },
  flaregun: {
    name: 'Flare Gun',
    originLabel: 'Ground',
    damageNote: '2 + burn',
    knockbackNote: 'Leaves fire on ground for 8s',
  },
  dynamite: {
    name: 'Dynamite',
    originLabel: 'Ground',
    damageNote: '6 AoE',
    knockbackNote: 'Pushes everyone (50 px blast radius)',
  },
  chainsaw: {
    name: 'Chainsaw',
    originLabel: 'Cursed Lumberjack',
    damageNote: '4 per second',
    knockbackNote: 'Overheats after 2.5s',
  },
  torch: {
    name: 'Torch',
    originLabel: 'Tool',
  },
};

export function localizeWeaponDefinition(def: WeaponDefinition): WeaponDefinition {
  if (!isEnglish()) return def;
  const tr = EN_WEAPON_COPY[def.id];
  if (!tr) return def;
  return {
    ...def,
    name: tr.name,
    originLabel: tr.originLabel,
    damageNote: tr.damageNote ?? def.damageNote,
    knockbackNote: tr.knockbackNote ?? def.knockbackNote,
  };
}

export function getWeaponDefinition(id: WeaponId): WeaponDefinition {
  return localizeWeaponDefinition(WEAPON_CATALOG[id] ?? WEAPON_CATALOG.starter);
}

export function getReadyArmoryWeapons(): WeaponDefinition[] {
  return WEAPON_CATALOG_ORDER.map((id) => localizeWeaponDefinition(WEAPON_CATALOG[id])).filter(
    (def) => def.hasSpriteImplemented && def.selectableInArmory
  );
}

export function getImplementedBuildWeapons(): WeaponDefinition[] {
  return WEAPON_CATALOG_ORDER.map((id) => localizeWeaponDefinition(WEAPON_CATALOG[id])).filter(
    (def) => def.hasSpriteImplemented && def.availableInBuildMode
  );
}

export function getAllPreparedWeapons(): WeaponDefinition[] {
  return WEAPON_CATALOG_ORDER.map((id) => localizeWeaponDefinition(WEAPON_CATALOG[id]));
}

export const ARMORY_WEAPONS_INITIAL_LOCK = false;

export const UNLOCKED_WEAPONS_STORAGE_KEY = 'midnight_guys_unlocked_weapons_v1';
export const WEAPON_CHEAT_STORAGE_KEY = 'mg_cheat_arsenal';

export type WeaponUnlockSource =
  | { kind: 'starter' }
  | { kind: 'tool' }
  | { kind: 'stage'; areaId: 'pines_2' | 'heart_3'; stage: number }
  | { kind: 'dlc'; dlcId: string }
  | { kind: 'unimplemented' };

/**
 * Mapeamento de desbloqueio das armas:
 * - Revólver ('starter'): padrão desde o início
 * - Fogueira Pinhal: Estágio 1 livre; Estágio 3 = Arco; Estágio 6 (+armas ao concluir o nível) = Besta, Sinalizador, Frigideira
 * - Cidade Nevada: Estágio 1 livre; Estágio 2 = Pistola de Pregos; Estágio 4 = Espingarda; Estágio 6 (+armas ao concluir o nível) = Estilingue, Motosserra
 * - Cemitério: nenhuma arma
 * - DLC 01 = Lança; DLC 02 = Dinamite
 */
export const WEAPON_UNLOCK_MAP: Record<WeaponId, WeaponUnlockSource> = {
  starter: { kind: 'starter' },
  axe: { kind: 'tool' },
  torch: { kind: 'tool' },
  bow: { kind: 'stage', areaId: 'pines_2', stage: 3 },
  crossbow: { kind: 'stage', areaId: 'pines_2', stage: 6 },
  flaregun: { kind: 'stage', areaId: 'pines_2', stage: 6 },
  pan: { kind: 'stage', areaId: 'pines_2', stage: 6 },
  nailgun: { kind: 'stage', areaId: 'heart_3', stage: 2 },
  shotgun: { kind: 'stage', areaId: 'heart_3', stage: 4 },
  slingshot: { kind: 'stage', areaId: 'heart_3', stage: 6 },
  chainsaw: { kind: 'stage', areaId: 'heart_3', stage: 6 },
  spear: { kind: 'dlc', dlcId: 'pines_2_dlc_1' },
  dynamite: { kind: 'dlc', dlcId: 'pines_2_dlc_2' },
  scythe: { kind: 'unimplemented' },
};

export function getStageUnlockWeapons(
  areaId: 'clearing_1' | 'pines_2' | 'heart_3',
  stage: number
): WeaponId[] {
  if (areaId === 'clearing_1') return [];
  const cleanStage = Math.max(1, Math.min(6, Math.floor(stage)));
  return WEAPON_CATALOG_ORDER.filter((id) => {
    const def = WEAPON_CATALOG[id];
    const src = WEAPON_UNLOCK_MAP[id];
    return (
      def.implementedInGameplay &&
      src.kind === 'stage' &&
      src.areaId === areaId &&
      src.stage === cleanStage
    );
  });
}

export function getDlcUnlockWeapons(dlcId: string): WeaponId[] {
  return WEAPON_CATALOG_ORDER.filter((id) => {
    const def = WEAPON_CATALOG[id];
    const src = WEAPON_UNLOCK_MAP[id];
    return def.implementedInGameplay && src.kind === 'dlc' && src.dlcId === dlcId;
  });
}

export function isAllWeaponsCheatActive(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(WEAPON_CHEAT_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function loadUnlockedWeapons(): WeaponId[] {
  return WEAPON_CATALOG_ORDER.filter((id) => {
    const def = WEAPON_CATALOG[id];
    return def.hasSpriteImplemented && def.selectableInArmory && id !== 'axe' && id !== 'torch';
  });
}

export function recordUnlockedWeapons(_weaponIds: WeaponId[]): WeaponId[] {
  return [];
}

export function isArmoryWeaponUnlocked(weaponId: WeaponId, _includeCheat = true): boolean {
  if (weaponId === 'starter') return true;
  const def = WEAPON_CATALOG[weaponId];
  if (!def || !def.hasSpriteImplemented || !def.selectableInArmory) return false;
  if (weaponId === 'axe' || weaponId === 'torch') return false;
  return true;
}

export function normalizeInitialArmoryWeapon(
  weaponId: unknown,
  fallback: WeaponId = 'starter'
): WeaponId {
  if (!isValidWeaponId(weaponId)) return fallback;
  return isArmoryWeaponUnlocked(weaponId) ? weaponId : fallback;
}

export function normalizeRemoteArmoryWeapon(
  weaponId: unknown,
  fallback: WeaponId = 'starter'
): WeaponId {
  if (!isValidWeaponId(weaponId)) return fallback;
  const def = WEAPON_CATALOG[weaponId];
  if (!def || !def.hasSpriteImplemented || !def.selectableInArmory) return fallback;
  if (weaponId === 'axe' || weaponId === 'torch') return fallback;
  return weaponId;
}

export function canWeaponChopTrees(weaponId: WeaponId | null | undefined): boolean {
  if (!weaponId) return false;
  return Boolean(WEAPON_CATALOG[weaponId]?.canChopTrees);
}

