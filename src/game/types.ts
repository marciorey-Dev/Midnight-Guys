export type GameStatus = 'TITLE' | 'EDITOR' | 'PLAYING' | 'PAUSED' | 'ROUND_CLEAR' | 'GAME_OVER';

export type AimMode = 'mouse' | 'nearest';

export type NightPhaseId = 'dusk' | 'midnight' | 'dawn_hours';

export type TalentId = 'lumberjack' | 'igniter' | 'scout' | 'squire';
export type TalentChoice = 'random' | TalentId;

export type ModifierId =
  | 'long_night'
  | 'fast_zombies'
  | 'friendly_fire'
  | 'melee_only'
  | 'deep_darkness'
  | 'single_spawn'
  | 'no_torches';

export interface ModifierMeta {
  id: ModifierId;
  label: string;
  desc: string;
  ashesBonus: number; // e.g. 0.20 = +20%
}

export type AchievementId =
  | 'pyromaniac'
  | 'in_the_dark'
  | 'necessary_sacrifice'
  | 'arrow_collector'
  | 'solidarity_wood'
  | 'no_axe';

export interface AchievementDef {
  id: AchievementId;
  label: string;
  desc: string;
  icon: string;
}

export interface MetaProgression {
  totalAshes: number;
  unlockedAchievements: Partial<Record<AchievementId, number>>; // unlocked timestamp
}

export interface MatchAward {
  id:
    | 'mvp'
    | 'lumberjack_year'
    | 'reaper'
    | 'guardian_angel'
    | 'short_fuse'
    | 'traitor'
    | 'coward'
    | 'him_again';
  label: string;
  playerId: number;
  detail: string;
}

export interface PlayerMatchSummary {
  id: number;
  colorId: PlayerColorId;
  activeTalent: TalentId | null;
  score: number;
  kills: number;
  fuelDelivered: number;
  revives: number;
  rekindles: number;
  downedCount: number;
  friendlyFireKills: number;
  sacrificedTeammates: number;
}

export interface AshesBreakdown {
  hoursSurvived: number;
  hoursAshes: number;
  victoryAshes: number;
  scoreAshes: number;
  modifierMultiplier: number;
  totalEarned: number;
}

export type EditorTool =
  | 'select'
  | 'campfire'
  | 'woodpile'
  | 'player'
  | 'zombie_spawn'
  | 'gnawer'
  | 'pine'
  | 'rock'
  | 'stump'
  | 'bush'
  | 'branch'
  | 'trunk'
  | 'ember'
  | 'torch';

export type FireStageId =
  | 'extinguished'
  | 'ember'
  | 'small'
  | 'light'
  | 'medium'
  | 'sustainable'
  | 'large';

export interface CustomEntity {
  id: string;
  type: EditorTool;
  x: number;
  y: number;
}

export interface ArenaPresetLayout {
  campfire: { x: number; y: number };
  woodpile: { x: number; y: number } | null;
  playerSpawns: Array<{ id: number; x: number; y: number }>;
  zombieSpawns: Array<{ x: number; y: number }>;
  gnawers: Array<{ x: number; y: number }>;
  obstacles: Obstacle[];
  items: Array<{ kind: DropKind; x: number; y: number }>;
  mapSeed: number;
  arenaWidth?: number;
}

export interface ArenaPreset {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  layout: ArenaPresetLayout;
}

export interface RecentRunRecord {
  id: string;
  timestamp: number;
  outcome: 'victory' | 'defeat';
  gameOverReason: 'fallen' | 'darkness' | null;
  clockText: string;
  arenaName: string;
  presetId: string | null;
  playerCount: number;
  durationMinutes: number;
  kills: number;
  itemsCollected: number;
  completedHordes: number;
  modifiers?: ModifierId[];
  ashesEarned?: number;
  talents: Array<{ playerId: number; talent: TalentId | null }>;
}

export type PlayerColorId = 'red' | 'blue' | 'green' | 'gold' | 'purple' | 'cyan';

export interface PlayerColorTheme {
  id: PlayerColorId;
  label: string;
  top: string;
  front: string;
  highlight: string;
  hatTop: string;
  hatFront: string;
  hatHighlight: string;
  uiHex: string;
}

export interface PlayerKeybinds {
  up: string;
  down: string;
  left: string;
  right: string;
  shoot: string;
  action: string;
  useEmber: string;
  useTorch: string;
  dropItem: string;
}

export interface PlayerConfig {
  id: number; // 1..4
  colorId: PlayerColorId;
  talent: TalentChoice;
  keys: PlayerKeybinds;
}

export interface GameSettings {
  playerCount: 1 | 2 | 3 | 4;
  aimMode: AimMode;
  durationMinutes: number;
  friendlyFire: boolean;
  talentsEnabled: boolean;
  selectedModifiers: ModifierId[]; // up to 3 in Co-op
  players: PlayerConfig[];
}

export interface Player {
  id: number;
  colorId: PlayerColorId;
  activeTalent: TalentId | null;
  x: number;
  y: number;
  vx: number;
  vy: number;
  knockVx: number;
  knockVy: number;
  stunTimer: number; // 0..1.0s tontura por golpe corpo a corpo aliado
  hp: number;
  maxHp: number;
  alive: boolean;
  downed: boolean;
  eliminated: boolean;
  reviveProgress: number; // 0..1 normalized
  sacrificeProgress: number; // 0..1.5s segurando interagir perto da fogueira
  carryingPlayerId: number | null;
  carriedByPlayerId: number | null;
  aimAngle: number;
  lastMoveAngle: number;
  reloadTimer: number;
  reloadDuration: number;
  invulnTimer: number;
  walkPhase: number;
  recoilOffset: number;
  carriedBranches: number; // 0..3 (galhos ou restos)
  carriedTrunks: number; // 0..1 (ou 0..2 com Lenhador)
  pocketEmbers: number; // brasas raras guardadas no bolso
  pocketTorches: number; // tochas portáteis fechadas no bolso
  torchActive: boolean; // tocha ligada manualmente ou após 0.7s de escuridão
  torchTimer: number; // 0..45.0s (+30% com Acendedor)
  torchAttackCooldown: number;
  torchSwingTimer: number;
  rekindleProgress: number; // 0..5.0s para reacender fogueira com tocha
  axeSwingTimer: number;
  meleeHitCooldown: number;
  chopTickTimer: number;
  feedFrames: number;
  woodpileCooldown: number;
  lastFriendlyHitByPlayerId: number | null;
  // Individual Co-op stats & awards tracking
  score: number;
  kills: number;
  fuelDelivered: number;
  treesChopped: number;
  revives: number;
  rekindles: number;
  downedCount: number;
  friendlyFireKills: number;
  friendlyFireDamage: number;
  sacrificedTeammates: number;
  idleNearFireSeconds: number;
}

// Reserved zombie archetypes for future expansion + current active types
export type EnemyKind =
  | 'normal'
  | 'runner'
  | 'spitter'
  | 'gnawer'
  | 'brute'
  | 'tracker'
  | 'extinguisher'
  | 'moth'
  | 'alpha';

export interface Zombie {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  speed: number;
  walkPhase: number;
  hitFlash: number;
  knockX: number;
  knockY: number;
  variant: number;
  burnTimer: number;
  burnTickTimer: number;
  burnDamage: number;
  repelTimer: number;
  repelOriginX: number;
  repelOriginY: number;
  stolenFuel: number;
  emergeTimer: number; // >0 when emerging from ground in total darkness
  lastHitByPlayerId: number | null;
}

export interface Bullet {
  ownerPlayerId: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  life: number;
}

export type DropKind = 'branch' | 'trunk' | 'ember' | 'drop' | 'torch';

export interface DropItem {
  id: number;
  x: number;
  y: number;
  kind: DropKind;
  bobPhase: number;
  life: number;
  ignorePlayerId?: number;
  ignoreTimer?: number;
}

export interface LightPulse {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  blue?: boolean;
}

export type ParticleKind = 'spark' | 'smoke' | 'blood' | 'wood' | 'muzzle' | 'ember';

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  kind: ParticleKind;
}

export type ObstacleKind = 'pine' | 'rock' | 'stump' | 'bush';

export interface Obstacle {
  x: number;
  y: number;
  radius: number;
  kind: ObstacleKind;
  variant: number;
  chopProgress?: number; // 0..2.5s (1.5s com Lenhador)
  shakeTimer?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface HudPlayerState {
  id: number;
  colorId: PlayerColorId;
  activeTalent: TalentId | null;
  hp: number;
  maxHp: number;
  alive: boolean;
  downed: boolean;
  eliminated: boolean;
  stunned: boolean;
  score: number;
  carryingPlayerId: number | null;
  carriedBranches: number;
  carriedTrunks: number;
  pocketEmbers: number;
  pocketTorches: number;
  torchActive: boolean;
  torchSeconds: number;
}

export interface HudSnapshot {
  status: GameStatus;
  players: HudPlayerState[];
  fireFuel: number; // 0..100
  fireStageId: FireStageId;
  fireStageLabel: string;
  blueFlameSeconds: number;
  darknessSecondsLeft: number | null; // 90..0 when extinguished
  hasWoodpile: boolean;
  woodpileFuel: number;
  gameOverReason: 'fallen' | 'darkness' | null;
  clockText: string; // "21:00" .. "06:00" (24h hourly)
  nightPhase: NightPhaseId;
  completedHordes: number;
  waveBreakActive: boolean;
  talentsEnabled: boolean;
  friendlyFire: boolean;
  activeModifiers: ModifierId[];
  activeArenaName: string | null;
  kills: number;
  itemsCollected: number;
  muted: boolean;
  totalAshes: number;
  lastMatchSummary: {
    players: PlayerMatchSummary[];
    awards: MatchAward[];
    ashes: AshesBreakdown;
    newlyUnlocked: AchievementId[];
  } | null;
}
