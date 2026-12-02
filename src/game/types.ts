export type GameStatus = 'TITLE' | 'EDITOR' | 'PLAYING' | 'PAUSED' | 'ROUND_CLEAR' | 'GAME_OVER';

export type AimMode = 'mouse' | 'nearest';

export type NightPhaseId = 'dusk' | 'midnight' | 'dawn_hours';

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

export interface CustomMapLayout {
  campfire: { x: number; y: number };
  woodpile: { x: number; y: number } | null;
  playerStarts: Array<{ id: number; x: number; y: number }>;
  zombieSpawns: Array<{ x: number; y: number }>;
  obstacles: Obstacle[];
  items: Array<{ kind: DropKind; x: number; y: number }>;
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
}

export interface PlayerConfig {
  id: number; // 1..4
  colorId: PlayerColorId;
  keys: PlayerKeybinds;
}

export interface GameSettings {
  playerCount: 1 | 2 | 3 | 4;
  aimMode: AimMode;
  durationMinutes: number;
  players: PlayerConfig[];
}

export interface Player {
  id: number;
  colorId: PlayerColorId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  downed: boolean;
  eliminated: boolean;
  reviveProgress: number; // 0..5.0s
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
  carryingTrunk: boolean; // 0 or 1 tronco (+30, impede atacar, -30% vel)
  pocketEmbers: number; // brasas raras guardadas no bolso
  pocketTorches: number; // tochas portáteis fechadas no bolso
  torchActive: boolean; // tocha ligada manualmente ou após 0.7s de escuridão
  torchTimer: number; // 0..45.0s restantes da tocha atual
  torchAttackCooldown: number;
  torchSwingTimer: number;
  rekindleProgress: number; // 0..5.0s para reacender fogueira com tocha
  axeSwingTimer: number;
  chopTickTimer: number;
  feedFrames: number;
  woodpileCooldown: number;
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
  | 'moth';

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
}

export interface Bullet {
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
  chopProgress?: number; // 0..2.5s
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
  hp: number;
  maxHp: number;
  alive: boolean;
  downed: boolean;
  eliminated: boolean;
  carryingPlayerId: number | null;
  carriedBranches: number;
  carryingTrunk: boolean;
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
  kills: number;
  itemsCollected: number;
  muted: boolean;
}
