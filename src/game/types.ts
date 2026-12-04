export type GameStatus = 'TITLE' | 'EDITOR' | 'PLAYING' | 'PAUSED' | 'ROUND_CLEAR' | 'GAME_OVER';

export type AimMode = 'mouse' | 'nearest';

export type NightPhaseId = 'dusk' | 'midnight' | 'dawn_hours';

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
  score: number;
  kills: number;
  fuelDelivered: number;
  revives: number;
  rekindles: number;
  downedCount: number;
  friendlyFireKills: number;
  sacrificedTeammates: number;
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

export interface ArenaPresetLayout {
  campfire: { x: number; y: number };
  woodpiles: Array<{ x: number; y: number }>;
  woodpile?: { x: number; y: number } | null;
  playerSpawns: Array<{ id: number; x: number; y: number }>;
  zombieSpawns: Array<{ x: number; y: number }>;
  gnawers: Array<{ x: number; y: number }>;
  obstacles: Obstacle[];
  items: Array<{ kind: DropKind; x: number; y: number }>;
  mapSeed: number;
  seedText?: string;
  arenaWidth?: number;
}

export interface ArenaPreset {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  previewDataUrl?: string;
  layout: ArenaPresetLayout;
}

export type PlayerColorId = 'red' | 'blue' | 'green' | 'gold';

export type HatStyle = 'cap' | 'beanie' | 'hood' | 'ranger';

export interface PlayerColorTheme {
  id: PlayerColorId;
  name: string;
  archetype: string;
  hatStyle: HatStyle;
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

export type HudDisplayMode = 'minimal' | 'full' | 'clean';
export type PlayerInputMode = 'auto' | 'keyboard' | 'gamepad';
export type GamepadFamily = 'xbox' | 'playstation' | 'generic';
export type GamepadProfile = 'auto' | GamepadFamily;

export interface GamepadBindings {
  shoot: number;
  action: number;
  useEmber: number;
  useTorch: number;
  dropItem: number;
  pause: number;
}

export interface GameSettings {
  aimMode: AimMode;
  fullscreen: boolean;
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  muted: boolean;
  screenShake: boolean;
  showFps: boolean;
  showFullHud: boolean;
  hudDisplayMode: HudDisplayMode;
  pixelOutline: boolean; // prepared option
  vsync: boolean; // prepared option
  vibration: boolean;
  playerKeys: PlayerKeybinds[]; // P1..P4 keybinds
  playerInputTypes: PlayerInputMode[]; // P1..P4 input device type
  gamepadIndices: number[]; // P1..P4 connected gamepad index
  gamepadBindings: GamepadBindings[]; // P1..P4 gamepad button mappings
  gamepadProfile: GamepadProfile;
  gamepadDeadzone: number;
}

export interface MatchSetupConfig {
  mode: 'solo' | 'coop';
  soloCharacter: PlayerColorId;
  coopPlayerCount: 2 | 3 | 4;
  coopCharacters: [PlayerColorId, PlayerColorId, PlayerColorId, PlayerColorId];
  friendlyFire: boolean;
  durationMinutes: number;
  seedText: string;
  zombieDrops: boolean;
  itemGeneration: boolean;
  spawnEmbers: boolean;
  spawnZombieRemnants: boolean;
  spawnBranches: boolean;
  spawnTrunks: boolean;
  spawnTreeDrops: boolean;
}

export interface PersistedGameData {
  totalMatchesPlayed: number;
  totalWins: number;
  totalKills: number;
  lastPlayedAt: number;
}

export interface Player {
  id: number;
  colorId: PlayerColorId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  knockVx: number;
  knockVy: number;
  stunTimer: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  downed: boolean;
  eliminated: boolean;
  reviveProgress: number;
  sacrificeProgress: number;
  carryingPlayerId: number | null;
  carriedByPlayerId: number | null;
  aimAngle: number;
  lastMoveAngle: number;
  reloadTimer: number;
  reloadDuration: number;
  invulnTimer: number;
  walkPhase: number;
  recoilOffset: number;
  carriedBranches: number;
  carriedTrunks: number;
  pocketEmbers: number;
  pocketTorches: number;
  torchActive: boolean;
  torchTimer: number;
  torchAttackCooldown: number;
  torchSwingTimer: number;
  rekindleProgress: number;
  axeSwingTimer: number;
  meleeHitCooldown: number;
  chopTickTimer: number;
  feedFrames: number;
  woodpileCooldown: number;
  lastFriendlyHitByPlayerId: number | null;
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
  emergeTimer: number;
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

export type BonePieceKind = 'skull' | 'thorax' | 'arm' | 'leg' | 'splinter';

export interface BoneDebris {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  vrot: number;
  kind: BonePieceKind;
  life: number;
  maxLife: number;
}

export type ObstacleKind = 'pine' | 'rock' | 'stump' | 'bush';

export interface Obstacle {
  x: number;
  y: number;
  radius: number;
  kind: ObstacleKind;
  variant: number;
  chopProgress?: number;
  shakeTimer?: number;
}

export type FloatingIconKind = DropKind | 'fire';

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  icon?: FloatingIconKind;
}

export interface HudPlayerState {
  id: number;
  colorId: PlayerColorId;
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
  fireFuel: number;
  fireStageId: FireStageId;
  fireStageLabel: string;
  blueFlameSeconds: number;
  darknessSecondsLeft: number | null;
  hasWoodpile: boolean;
  woodpileFuel: number;
  woodpileMaxFuel: number;
  gameOverReason: 'fallen' | 'darkness' | null;
  showGameOverOverlay: boolean;
  clockText: string;
  nightPhase: NightPhaseId;
  completedHordes: number;
  waveBreakActive: boolean;
  friendlyFire: boolean;
  activeArenaName: string | null;
  activeSeed: string;
  kills: number;
  itemsCollected: number;
  muted: boolean;
  canUndoEditor: boolean;
  canRedoEditor: boolean;
  lastMatchSummary: {
    players: PlayerMatchSummary[];
    awards: MatchAward[];
  } | null;
}
