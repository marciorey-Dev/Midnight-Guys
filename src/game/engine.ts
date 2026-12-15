import { soundEngine, StageMusicTrack } from './audio';
import { DEFAULT_EXTRA_CHEATS, ExtraCheatId, ExtraCheatsState } from './cheats';
import {
  createDefaultDlc1Ato23Scaffold,
  DLC2_LEGS,
  DLC3_BORDER_SIGN_X,
  DLC3_GOAL_X,
  DLC3_SEG1_END,
  DLC3_SEG2_END,
  DLC3_STATUE_FLASHLIGHT_X,
  DLC3_STATUE_X,
  DLC3_WORLD_HEIGHT,
  DLC3_WORLD_WIDTH,
  evaluateCutsceneAt,
  getDlc2LegConfig,
  getDlc3SegmentByX,
  getDlcDefinition,
} from './dlc';
import { Dlc1FinaleDirector } from './dlc1Finale';
import { Dlc2CutsceneDirector, Dlc2CutsceneMode, Dlc2CutsceneOptions } from './dlc2Cutscenes';
import { Dlc3CutsceneDirector, Dlc3CutsceneMode } from './dlc3Cutscenes';
import {
  getGamepadButtonLabel,
  NormalizedGamepadState,
  readNormalizedGamepad,
  triggerGamepadRumble,
} from './gamepad';
import { setLanguage, tx } from './i18n';
import { buildLanRoomToMatchSetup } from './lan';
import {
  CHARACTER_LIST,
  formatKeyCode,
  generateRandomSeed,
  getDefaultMatchSetup,
  getDefaultSandboxRules,
  hashSeedString,
  normalizeSandboxRules,
  PLAYER_COLORS,
  ZOMBIE_SCORE_VALUES,
} from './settings';
import {
  buildCityGroundCanvas,
  buildDlc1CabinInteriorGroundCanvas,
  buildDlc2RoadGroundCanvas,
  buildDlc3CorridorGroundSlice,
  buildGraveyardGroundCanvas,
  buildGroundCanvas,
  drawAcidSpit,
  drawBoneDebris,
  drawBullet,
  drawCampfire,
  drawCampfireFeedBar,
  drawCityBoneDecal,
  drawCitySnowPatch,
  drawCityStatue,
  drawCrosshair,
  drawDescendingStar,
  drawDlc1CabinDecorProp,
  drawDlc1CabinExterior,
  drawDlc1CabinInteriorWallsAndBarriers,
  drawDlc1CabinLightNode,
  drawDlc1ChannelBar,
  drawDlc1Statue,
  drawDlc2ChristmasHouse,
  drawDlc2ExitArchway,
  drawDlc2GasPump,
  drawDlc2ImpalaParked,
  drawDlc2RoadsideStatue,
  drawDlc3BorderSign,
  drawDlc3BreathRing,
  drawDlc3JessicaStatue,
  drawDlc3StreetLamp,
  drawDlc3TrafficCar,
  drawDropItem,
  drawFloatingIcon,
  drawGroundFireHazard,
  drawGroundWeapon,
  drawLampPost,
  drawLightPulses,
  drawObstacle,
  drawParticle,
  drawPlayer,
  drawPlayerRootVines,
  drawRedImpala,
  drawSnowstormOverlay,
  drawThrownDynamite,
  drawWoodpile,
  drawZombie,
  isPointOnGraveyardTrail,
  PixelLightRenderer,
} from './sprites';
import {
  isDurationChangeUnlocked,
  loadLastTitleArena,
  loadStageProgress,
  recordCampaignDlcClear,
  recordCampaignDlcPlayed,
  recordCampaignStageClear,
  recordGraveyardStageStars,
  recordGraveyardStageTime,
  recordMatchData,
  saveLastTitleArena,
} from './storage';
import {
  AcidSpit,
  ArenaPreset,
  ArenaPresetLayout,
  BattleAimPolicy,
  BattleCampfireState,
  BattleLeaderboardEntry,
  BattleWinRule,
  BoneDebris,
  BonePieceKind,
  BotDifficulty,
  Bullet,
  CityBoneDecal,
  CitySnowPatch,
  CityStatueState,
  CustomSandboxRules,
  Dlc1Ato23ScaffoldState,
  Dlc1CabinExteriorState,
  Dlc1Phase,
  Dlc1StatuePose,
  Dlc1StatueState,
  Dlc2ChristmasHouse,
  Dlc2GasPumpProp,
  Dlc2LegId,
  Dlc2Phase,
  Dlc2RoadsideStatue,
  Dlc2State,
  Dlc3AlarmSide,
  Dlc3LootKind,
  Dlc3State,
  Dlc3StreetLamp,
  Dlc3TrafficCar,
  DlcCabinBarrierNode,
  DlcCabinLightNode,
  DlcCutsceneEvent,
  DlcCutsceneSequence,
  DlcId,
  DlcRuntimeState,
  DropItem,
  DropKind,
  EditorScenario,
  EditorTool,
  EnemyKind,
  FireStageId,
  FloatingText,
  GameSettings,
  GameStatus,
  GroundFireHazard,
  GroundWeaponDrop,
  HudSnapshot,
  LanClientInputFrame,
  LanConnectionQuality,
  LanFxEvent,
  LanFxKind,
  LanObstacleDelta,
  LanRole,
  LanRoomState,
  LanSnapshotBullet,
  LanSnapshotZombie,
  LanSoundEvent,
  LanWorldSnapshot,
  LightPulse,
  LightSourceKind,
  MatchAward,
  MatchSetupConfig,
  NightPhaseId,
  Obstacle,
  Particle,
  PlacedWeaponDrop,
  PlacedZombieUnit,
  Player,
  PlayerColorId,
  PlayerMatchSummary,
  RedImpala,
  ThrownDynamite,
  TutorialClockIntroPhase,
  TutorialHudState,
  TutorialInputAction,
  TutorialInputDevice,
  TutorialPhase,
  WeaponId,
  Zombie,
  ZombieSpawnNode,
} from './types';
import {
  canWeaponChopTrees,
  getImplementedBuildWeapons,
  getWeaponDefinition,
  isValidWeaponId,
  WEAPON_AUTO_AIM_RANGE_CANVAS_PX,
  WEAPON_DROP_RECOLLECT_DELAY_SECONDS,
  WEAPON_FRIENDLY_FIRE_EXTRA_DAMAGE,
  WEAPON_FRIENDLY_FIRE_STUN_SECONDS,
  WEAPON_HANDOFF_RADIUS_CANVAS_PX,
  WEAPON_PROJECTILE_SPEED_CANVAS_PX,
} from './weapons';
import {
  ARENA_RENDER_SCALE,
  FAST_ZOMBIES_SPEED_MULTIPLIER,
  getEnabledSpawnerZombieKindsAtHour,
  getZombieDefinition,
  isValidEnemyKind,
  PLAYER_BASE_SPEED_DESIGN_PX,
  PLAYER_INVULN_SECONDS,
  PLAYER_MAX_HP,
  pickSpawnerZombieKind,
  rollItemDespawnSeconds,
  ZOMBIE_LIST,
} from './zombies';

export const ARENA_WIDTH = 960;
export const ARENA_HEIGHT = 540;
export const BATTLE_ARENA_WIDTH = ARENA_WIDTH * 2;
export const BATTLE_ARENA_HEIGHT = ARENA_HEIGHT * 2;
export const BATTLE_VIEW_WIDTH = 672;
export const BATTLE_VIEW_HEIGHT = 378;

const MAX_FIRE_FUEL = 100;
const BASE_FUEL_CONSUMPTION = 1.0;
const FEED_FRAMES_PER_ITEM = 20;

const WOODPILE_MAX = 60;
const BRANCH_FUEL = 8;
const TRUNK_FUEL = 30;
const CHARCOAL_FUEL = 18;
const EMBER_FUEL = 15;
const REKINDLE_EMBER_FUEL = 25;
const REKINDLE_TORCH_FUEL = 15;
const SACRIFICE_FUEL = 30;
const MAX_BRANCHES = 3;
const MAX_CHARCOAL = 3;
const MAX_MOTO_PARTS = 3;
const MAX_EMBERS = 6;
const MAX_CAR_ITEMS = 3;

const TREE_CHOP_DURATION = 2.5;
const CHOP_HIT_INTERVAL = 0.5;
const TRUNK_SPEED_PENALTY = 0.7; // 61.6 px/s base (123.2 px/s canvas): matches downed carry, slightly slower than Corredor (62 px/s)
const RESCUE_CARRY_SPEED_FACTOR = 0.7;

const EMBER_PULSE_RADIUS = 240;
const EMBER_BURN_DURATION = 3.0;
const EMBER_REPEL_DURATION = 4.0;
const BLUE_FLAME_DURATION = 15.0;
const STAR_BLUE_FLAME_DURATION = 40.0;
const GRAVEYARD_STAR_THRESHOLDS_SECONDS = [300, 420, 600, 720, 840, 960, 1080] as const;

const TORCH_DURATION = 45.0;
const TORCH_LIGHT_RADIUS = 120; // Increased by +60px from 60px
const LIT_FIRE_PLAYER_RADIUS = 44;
const DARK_UNLIT_PLAYER_RADIUS = 28;
const AUTO_TORCH_DELAY = 0.7;
const REKINDLE_TORCH_DURATION = 3.0;
const STATUE_IGNITE_DURATION = 10.0;
const STATUE_LIGHT_DECAY_BASE = 1.05;
const REVIVE_DURATION = 5.0;
const SACRIFICE_HOLD_DURATION = 1.5;
const MELEE_STUN_DURATION = 1.0;
const DARKNESS_DEFEAT_LIMIT = 90.0;
const CAMPFIRE_GUARD_RADIUS = 112;
const DEATH_DELAY_SECONDS = 3.0;
const VICTORY_BURN_DELAY_SECONDS = 2.0;

const BRANCH_SPAWN_INTERVAL = 14.0;
const MAX_GROUND_BRANCHES = 5;
const RARE_EMBER_SPAWN_INTERVAL = 52.0;
const TORCH_SPAWN_INTERVAL = 42.0;
// Reduced by 20px from 480 to 460
const SHOOT_MAX_RANGE = 460;

export interface NightMilestone {
  startHourIndex: number;
  label: string;
  maxConcurrent: number;
  reservedPool: EnemyKind[];
}

export const NIGHT_MILESTONES: NightMilestone[] = [
  { startHourIndex: 0, label: '21h', maxConcurrent: 6, reservedPool: ['normal'] },
  {
    startHourIndex: 2,
    label: '23h',
    maxConcurrent: 9,
    reservedPool: ['normal', 'runner', 'gnawer'],
  },
  {
    startHourIndex: 4,
    label: '01h',
    maxConcurrent: 13,
    reservedPool: ['normal', 'runner', 'gnawer', 'spitter'],
  },
  {
    startHourIndex: 6,
    label: '03h',
    maxConcurrent: 17,
    reservedPool: ['normal', 'runner', 'gnawer', 'spitter', 'tracker', 'brute'],
  },
  {
    startHourIndex: 8,
    label: '05h',
    maxConcurrent: 22,
    reservedPool: ['normal', 'runner', 'gnawer', 'spitter', 'tracker', 'brute', 'extinguisher'],
  },
];

export function getNightMilestone(hourIndex: number): NightMilestone {
  let active = NIGHT_MILESTONES[0];
  for (const m of NIGHT_MILESTONES) {
    if (hourIndex >= m.startHourIndex) active = m;
  }
  return active;
}

export function getNightPhase(hourIndex: number): NightPhaseId {
  if (hourIndex < 2) return 'dusk';
  if (hourIndex < 6) return 'midnight';
  return 'dawn_hours';
}

export function getFireStage(fuel: number): {
  id: FireStageId;
  label: string;
  radius: number;
} {
  if (fuel <= 0) return { id: 'extinguished', label: tx('APAGADA', 'OUT'), radius: 36 };
  if (fuel <= 15) return { id: 'ember', label: tx('BRASA', 'EMBER'), radius: 80 };
  if (fuel <= 40) return { id: 'small', label: tx('FOGO PEQUENO', 'SMALL FIRE'), radius: 196 };
  if (fuel <= 50) return { id: 'light', label: tx('FOGO LIGEIRO', 'BRISK FIRE'), radius: 260 };
  if (fuel <= 70) return { id: 'medium', label: tx('FOGO MÉDIO', 'MEDIUM FIRE'), radius: 336 };
  if (fuel <= 80) return { id: 'sustainable', label: tx('SUSTENTÁVEL', 'STEADY FIRE'), radius: 350 };
  return { id: 'large', label: tx('FOGO GRANDE', 'BLAZING FIRE'), radius: 700 };
}

function createSeededRng(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function getCardinalSpawnsAround(
  cx: number,
  cy: number,
  dist = 64
): Array<{ id: number; x: number; y: number }> {
  return [
    { id: 1, x: cx, y: cy - dist }, // Norte
    { id: 2, x: cx, y: cy + dist }, // Sul
    { id: 3, x: cx + dist, y: cy }, // Este
    { id: 4, x: cx - dist, y: cy }, // Oeste
  ];
}

interface EditorSnapshot {
  campfire: { x: number; y: number };
  lightSources: Array<{ x: number; y: number; kind: LightSourceKind }>;
  woodpiles: Array<{ x: number; y: number }>;
  woodpile?: { x: number; y: number } | null;
  playerSpawns: Array<{ id: number; x: number; y: number }>;
  zombieSpawns: ZombieSpawnNode[];
  gnawers: Array<{ x: number; y: number }>;
  placedZombies: PlacedZombieUnit[];
  obstacles: Obstacle[];
  items: Array<{ kind: DropKind; x: number; y: number }>;
  weaponDrops: PlacedWeaponDrop[];
  seedText: string;
  mapSeed: number;
  scenario: EditorScenario;
  lightSourceKind: LightSourceKind;
  sandboxRules: CustomSandboxRules;
  cityStatues: Array<{ x: number; y: number; lit: boolean; corner: CityStatueState['corner'] }>;
  snowPatches: CitySnowPatch[];
  cityBones: CityBoneDecal[];
  impalaSpawns: Array<{ y: number }>;
  barrelSpawns?: Array<{ x: number; y: number }>;
  dlcStatues?: Dlc1StatueState[];
  dlcCabins?: Dlc1CabinExteriorState[];
}

export class GameEngine {
  public width = ARENA_WIDTH;
  public height = ARENA_HEIGHT;

  private settings: GameSettings;
  private lastMatchSetup: MatchSetupConfig = getDefaultMatchSetup();
  private status: GameStatus = 'TITLE';
  private activePlayerCount: 1 | 2 | 3 | 4 = 1;
  private activeFriendlyFire = false;
  private activeMatchMode: HudSnapshot['activeMatchMode'] = 'solo';
  private cameraX = 0;
  private cameraY = 0;
  private battleAimPolicy: BattleAimPolicy = 'manual';
  private battleWinRule: BattleWinRule = 'timed';
  private battleScenario: EditorScenario = 'forest';
  private battleDurationMinutes = 5;
  private battleBotDifficulty: BotDifficulty = 'medium';
  private isCustomBattleActive = false;
  private lastSoloBattleConfig: {
    soloCharacter: PlayerColorId;
    scenario: EditorScenario;
    aimPolicy: BattleAimPolicy;
    winRule: BattleWinRule;
    durationMinutes: number;
    botCount: 1 | 2 | 3;
    botDifficulty: BotDifficulty;
    seedText: string;
  } | null = null;
  private botAiState = new Map<
    number,
    {
      reactionTimer: number;
      wanderAngle: number;
      wanderTimer: number;
      mode:
        | 'collect'
        | 'seek_weapon'
        | 'tend_fire'
        | 'chop_tree'
        | 'attack_player'
        | 'clear_zombie'
        | 'evade_zombie'
        | 'avoid_player'
        | 'rescue_ally'
        | 'patrol';
      modeTimer: number;
      decisionCooldown: number;
      weaponPickupLockTimer: number;
      emberCooldownTimer: number;
      chopCooldownTimer: number;
      targetTree: Obstacle | null;
      burstTimer: number;
      shootPauseTimer: number;
      specialty: 'scavenger' | 'defender' | 'hunter' | 'evader' | 'balanced';
      cachedAimAngle: number;
      cachedShoot: boolean;
      cachedAction: boolean;
      cachedMoveX: number;
      cachedMoveY: number;
    }
  >();
  private lastLightAnimMs: number | null = null;
  private lightRadiusAnim = new Map<
    string,
    {
      currentR: number;
      targetR: number;
      anchorR: number;
      fromR: number;
      toR: number;
      animTimer: number;
      animDuration: number;
      active: boolean;
      stepKey: string;
    }
  >();
  private battleCampfires: BattleCampfireState[] = [];
  private battleDarknessRespawnIds = new Set<number>();
  private battleCampfireGraceTimers = new Map<number, number>();
  private battleWinnerPlayerId: number | null = null;
  private battleBarrelRespawnTimer = 12.0;
  private battleHeartTimer = 14.0;
  private customBarrelRespawnTimer = 11.0;
  private activeBarrelSpawns: Array<{ x: number; y: number }> = [];
  private battlePlayerNames = new Map<number, string>();
  private battleZombieSpawnTimer = 2.6;
  private titleBbCityLocked = false;
  private titleBbSceneActive = false;
  private titleBbSnapshot: {
    editorScenario: EditorScenario;
    editorLightSourceKind: LightSourceKind;
    seedText: string;
    mapSeed: number;
    editorObstacles: Obstacle[];
    editorLightSources: Array<{ x: number; y: number; kind: LightSourceKind }>;
    editorWoodpiles: Array<{ x: number; y: number }>;
    editorSnowPatches: CitySnowPatch[];
    editorCityBones: CityBoneDecal[];
    graves: Obstacle[];
    cityStatues: CityStatueState[];
    citySnowPatches: CitySnowPatch[];
    cityBones: CityBoneDecal[];
  } | null = null;
  private titleSnowflakes: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    alpha: number;
    swayPhase: number;
  }> = [];
  private cityAmbientSnowflakes: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    alpha: number;
    swayPhase: number;
  }> = [];
  private titleZombieWander = new Map<number, { timer: number; vx: number; vy: number }>();
  private autoClickCheat = false;
  private autoClickPulse = false;
  public editorToolVariant: Partial<Record<EditorTool, number>> = {};
  private lanClientBattleLeaderboard: BattleLeaderboardEntry[] = [];
  private activeSandboxRules: CustomSandboxRules = getDefaultSandboxRules();
  private customHordeNumber = 0;
  private customSpawnQueue: Array<{ kind: EnemyKind; isRed?: boolean }> = [];
  private customExtraItemTimer = 14.0;
  private graves: Obstacle[] = [];
  private graveyardSpawns: Array<{
    x: number;
    y: number;
    timer: number;
    kind: EnemyKind;
    isRed?: boolean;
  }> = [];
  private cityStatues: CityStatueState[] = [];
  private citySnowPatches: CitySnowPatch[] = [];
  private cityBones: CityBoneDecal[] = [];
  private activeImpalaSpawns: Array<{ y: number }> = [];
  private redImpalas: RedImpala[] = [];
  private redImpalaCooldownTimer = 32.0;
  private redImpalaDestroyedThisRun = false;
  private snowstormTimer = 0;
  private snowstormCooldownTimer = 90.0;
  private snowstormIntensity = 0;
  private snowstormSoundTimer = 0;

  private players: Player[] = [];
  private zombies: Zombie[] = [];
  private bullets: Bullet[] = [];
  private acidSpits: AcidSpit[] = [];
  private items: DropItem[] = [];
  private groundWeapons: GroundWeaponDrop[] = [];
  private groundFireHazards: GroundFireHazard[] = [];
  private thrownDynamites: ThrownDynamite[] = [];
  private particles: Particle[] = [];
  private boneDebris: BoneDebris[] = [];
  private obstacles: Obstacle[] = [];
  private floatingTexts: FloatingText[] = [];
  private lightPulses: LightPulse[] = [];

  private groundCanvas: HTMLCanvasElement | null = null;
  private dlc3GroundChunks: HTMLCanvasElement[] = [];
  private readonly dlc3ChunkWidth = 2048;
  private lastCampfireBakeTime = 0;
  private lightRenderer = new PixelLightRenderer();

  private time = 0;
  private roundElapsed = 0;
  private roundDurationSeconds = 540;
  private dawnFactor = 0;

  private fireFuel = MAX_FIRE_FUEL;
  private visualFireFuel = MAX_FIRE_FUEL;
  private fireBounceTimer = 0;
  private prevFireStageId = 'large';
  private matchWoodpiles: Array<{ x: number; y: number; fuel: number }> = [];
  private blueFlameTimer = 0;
  private blueFlameNoDecayTimer = 0;
  private graveyardStarsEarned = 0;
  private graveyardStarsVisible = false;
  private graveyardStarRattleTimer = 0;
  private graveyardStarsAllCompleteHoldTimer = 0;
  private graveyardStarsDismissProgress = 0;
  private dominantZombieKind: EnemyKind | null = null;
  private prevDominantZombieKind: EnemyKind | null = null;
  private descendingStars: Array<{
    id: number;
    starIndex: number;
    startX: number;
    startY: number;
    targetX: number;
    targetY: number;
    rattleTimer: number;
    progress: number;
    duration: number;
    statueId?: number;
  }> = [];
  private extinguishedTimer = 0;
  private darknessDefeatTimer = 0;
  private autoTorchTriggered = false;
  private gameOverReason: 'fallen' | 'darkness' | 'asthma_attack' | 'car_explosion' | null = null;
  private defeatDelayTimer = 0;
  private showGameOverOverlay = false;

  private itemsCollected = 0;
  private kills = 0;
  private lastFireOutBlamePlayerId: number | null = null;
  private lastMatchSummary: HudSnapshot['lastMatchSummary'] = null;

  private seedText = generateRandomSeed();
  private mapSeed = hashSeedString(this.seedText);
  private matchRng: () => number = createSeededRng(this.mapSeed);
  private activePresetId: string | null = null;
  private activeArenaName: string | null = null;
  private activeArenaNameResolver: (() => string) | null = null;
  private activeStage = 1;
  private runRecorded = false;
  private usedWeaponsInCurrentRun = new Set<WeaponId>();

  // Diegetic first-run tutorial state (Fogueira Stage 01, solo only)
  private pendingTutorialStart = false;
  private tutorialActive = false;
  private tutorialPhase: TutorialPhase = 'done';
  private tutorialPhaseTimer = 0;
  private tutorialFadeAlpha = 0;
  private tutorialCheckpointFlash = 0;
  private tutorialCheckpoint: 'combat' | 'ember' | null = null;
  private tutorialActiveDevice: TutorialInputDevice = 'keyboard';
  private tutorialUsedInputs: {
    move: boolean;
    shoot: boolean;
    action: boolean;
    ember: boolean;
  } = { move: false, shoot: false, action: false, ember: false };
  private tutorialShowItems = false;
  private tutorialShowHearts = false;
  private tutorialShowWeapon = false;
  private tutorialShowFireFuel = false;
  private tutorialShowClock = false;
  private tutorialShowControlsCard = false;
  private tutorialHeartsRevealAge = 0;
  private tutorialHeartsLastTickCount = 0;
  private tutorialBranchIds: number[] = [];
  private tutorialTreeRefs: Obstacle[] = [];
  private tutorialCombatZombieIds: number[] = [];
  private tutorialEmberPickedUp = false;
  private tutorialEmberZombiesSpawned = false;
  private tutorialEmberRespawnTimer = 0;
  private tutorialEmberPromptActive = false;
  private tutorialEmberPromptZombieId: number | null = null;
  private tutorialClockIntroPhase: TutorialClockIntroPhase = 'hidden';
  private tutorialClockIntroProgress = 0;

  // Cinematic DLC & zero-dialogue Cutscene Director state
  private activeDlcId: DlcId | null = null;
  private dlcRuntime: DlcRuntimeState | null = null;
  private dlc1Statues: Dlc1StatueState[] = [];
  private dlc1CabinExterior: Dlc1CabinExteriorState | null = null;
  private dlc1DoorAlertTimer = 0;
  private dlc1CompletedAct1 = false;
  private dlc1PoseLootRespawnTimer = 28.0;
  private dlc1Act3GraceTimer = 0;
  private dlc1Act3MinHoldTimer = 0;
  private dlc1ChannelSoundCooldown = 0;
  private infiniteHealthCheat = false;
  private extraCheats: ExtraCheatsState = { ...DEFAULT_EXTRA_CHEATS };
  private dlc1FinaleDirector: Dlc1FinaleDirector | null = null;
  private dlc1EpilogueBlackoutTimer = 0;
  private dlc2State: Dlc2State | null = null;
  private dlc2CutsceneDirector: Dlc2CutsceneDirector | null = null;
  private dlc2CutsceneOnComplete: (() => void) | null = null;
  private dlc2CutsceneSkippable = true;
  private dlc3State: Dlc3State | null = null;
  private dlc3CutsceneDirector: Dlc3CutsceneDirector | null = null;
  private dlc3CutsceneOnComplete: (() => void) | null = null;
  private dlc3CutsceneSkippable = true;
  private dlc3BreathGaspCooldown = 0;
  private dlc3BorderTriggered = false;
  private dlc3EndTriggered = false;
  private dlc3Transition: {
    phase: 'fade_out' | 'fade_in';
    elapsed: number;
    outDuration: number;
    inDuration: number;
    onMidpoint?: () => void;
    onComplete?: () => void;
  } | null = null;
  private dlc3Checkpoint: {
    seedText: string;
    phase: Dlc3State['phase'];
    segment: Dlc3State['segment'];
    roundElapsed: number;
    breathSeconds: number;
    battery: number;
    dlc3BorderTriggered: boolean;
    kills: number;
    itemsCollected: number;
    players: Array<{
      id: number;
      colorId: PlayerColorId;
      x: number;
      y: number;
      hp: number;
      maxHp: number;
      secondaryWeapon: WeaponId | null;
      score: number;
      kills: number;
      fuelDelivered: number;
    }>;
    cars: Dlc3TrafficCar[];
  } | null = null;
  private readonly dlc3CheckpointKey = 'mg_dlc3_checkpoint_v1';
  private isStandaloneCutscenePlayback = false;
  private activeCutscene: {
    seq: DlcCutsceneSequence;
    elapsed: number;
    triggeredEventIndices: Set<number>;
    onComplete?: () => void;
  } | null = null;
  private cutsceneLetterbox = 0;
  private cutsceneFadeAlpha = 0;
  private cutsceneCameraZoom = 1;
  private cutsceneFocusX: number | null = null;
  private cutsceneFocusY: number | null = null;

  private getActiveCampaignStage(): number {
    const raw = this.lastMatchSetup.selectedStage ?? this.activeStage ?? 1;
    return Math.max(1, Math.min(6, Math.floor(raw)));
  }

  private isForestStage(stage: number): boolean {
    return (
      (this.activeMatchMode === 'solo' || this.activeMatchMode === 'coop') &&
      this.getActiveCampaignStage() === stage
    );
  }

  private isGraveyardStage(stage: number): boolean {
    return this.activeMatchMode === 'graveyard' && this.getActiveCampaignStage() === stage;
  }

  private isCityStage(stage: number): boolean {
    return this.activeMatchMode === 'city' && this.getActiveCampaignStage() === stage;
  }

  private isRedLineGraveyardStage(): boolean {
    const st = this.getActiveCampaignStage();
    return this.activeMatchMode === 'graveyard' && (st === 5 || st === 6);
  }

  private isForestOrCityCampaignMode(): boolean {
    return (
      this.activeMatchMode === 'solo' ||
      this.activeMatchMode === 'coop' ||
      this.activeMatchMode === 'city'
    );
  }

  private getCampaignSpawnScale(): { hordeMult: number; rateMult: number } {
    if (this.isForestStage(1) || this.isCityStage(1)) {
      return { hordeMult: 0.72, rateMult: 1.25 };
    }
    if (this.isForestStage(5) || this.isForestStage(6)) {
      return { hordeMult: 2, rateMult: 0.5 };
    }
    return { hordeMult: 1, rateMult: 1 };
  }

  private is15MinuteMatchMode(): boolean {
    if (this.activeMatchMode === 'battle' || this.activeMatchMode === 'graveyard') {
      return false;
    }
    if (this.activeMatchMode === 'custom' && this.activeSandboxRules.endlessSurvival) {
      return false;
    }
    return Math.round(this.roundDurationSeconds) === 900;
  }

  private spawnTimer = 1.6;
  private branchSpawnTimer = 9.0;
  private rareEmberTimer = 38.0;
  private completedHordes = 0;
  private waveBreakTimer = 0;
  private currentWaveHordeIndex = 0;
  private currentWaveTotalHordes = 2;
  private currentHordeRemainingToSpawn = 0;
  private currentHordeSpecialsRemaining = 0;
  private lastSpawnedSpecialKind: EnemyKind | null = null;
  private hordeGapTimer = 1.4;
  private wavePostSpawnWait = 0;
  private nextEntityId = 1;
  private screenShake = 0;

  // Level Editor / Map Layout State
  public editorCampfire = { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
  public editorLightSources: Array<{ x: number; y: number; kind: LightSourceKind }> = [
    { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2, kind: 'campfire' },
  ];
  private matchLightSources: Array<{
    x: number;
    y: number;
    kind: LightSourceKind;
    fuel: number;
    bounceTimer: number;
    prevStageId: FireStageId;
  }> = [];
  public editorWoodpiles: Array<{ x: number; y: number }> = [{ x: ARENA_WIDTH / 2 + 54, y: ARENA_HEIGHT / 2 - 48 }];
  public editorPlayerSpawns: Array<{ id: number; x: number; y: number }> = getCardinalSpawnsAround(
    ARENA_WIDTH / 2,
    ARENA_HEIGHT / 2
  );
  public editorZombieSpawns: ZombieSpawnNode[] = [];
  public editorGnawers: Array<{ x: number; y: number }> = [];
  public editorPlacedZombies: PlacedZombieUnit[] = [];
  public editorObstacles: Obstacle[] = [];
  public editorItems: Array<{ kind: DropKind; x: number; y: number }> = [];
  public editorWeaponDrops: PlacedWeaponDrop[] = [];
  public editorScenario: EditorScenario = 'forest';
  public editorLightSourceKind: LightSourceKind = 'campfire';
  public editorSandboxRules: CustomSandboxRules = getDefaultSandboxRules('forest');
  public editorCityStatues: Array<{
    x: number;
    y: number;
    lit: boolean;
    corner: CityStatueState['corner'];
  }> = [];
  public editorSnowPatches: CitySnowPatch[] = [];
  public editorCityBones: CityBoneDecal[] = [];
  public editorImpalaSpawns: Array<{ y: number }> = [];
  public editorBarrelSpawns: Array<{ x: number; y: number }> = [];
  public editorDlcStatues: Dlc1StatueState[] = [];
  public editorDlcCabins: Dlc1CabinExteriorState[] = [];
  private customDlcCabins: Dlc1CabinExteriorState[] = [];
  private activeZombieSpawnIndex = 0;

  private editorUndoStack: EditorSnapshot[] = [];
  private editorRedoStack: EditorSnapshot[] = [];
  private pendingDragSnapshot: EditorSnapshot | null = null;
  private dragDidMove = false;

  // Dragging state for editor
  private draggedEntity: {
    type:
      | 'campfire'
      | 'woodpile'
      | 'player'
      | 'zombieSpawn'
      | 'gnawer'
      | 'placedZombie'
      | 'obstacle'
      | 'item'
      | 'weaponDrop'
      | 'cityStatue'
      | 'snowPatch'
      | 'cityBone'
      | 'impalaSpawn'
      | 'barrelSpawn'
      | 'dlcStatue'
      | 'dlcCabin';
    index: number;
  } | null = null;

  // Input state
  private keys = new Set<string>();
  private prevActionDown = new Map<number, boolean>();
  private prevShootDown = new Map<number, boolean>();
  private prevGamepadButtons = new Map<number, boolean[]>();
  private gamepadEntryOrder: number[] = [];
  private p1KeyboardActiveAt = -999;
  private activeGamepadStates: Array<NormalizedGamepadState | null> = [null, null, null, null];
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualActionDown = false;
  public isTouchMode = false;
  public touchAimActive = false;
  public mouseX = ARENA_WIDTH / 2;
  public mouseY = ARENA_HEIGHT / 2;
  public mouseDown = false;
  public rightMouseDown = false;
  public activeEditorTool: EditorTool = 'select';
  public activeEditorZombieKind: EnemyKind = 'normal';
  public activeEditorSpawnKinds: EnemyKind[] = [];
  public activeEditorWeaponId: WeaponId = 'starter';
  public activeEditorChestMode: 'empty' | 'random' | 'specific' = 'random';
  public activeEditorChestWeaponId: WeaponId = 'shotgun';
  public editorOrientation: 'horizontal' | 'vertical' = 'horizontal';
  public editorPointerOver = false;
  private selectedEditorEntity: NonNullable<typeof this.draggedEntity> | null = null;

  private onHudUpdate: (hud: HudSnapshot) => void;
  private lastHudPush = 0;

  // Controls Preview Sandbox (fullscreen non-hostile arena for testing repositioned mobile controls)
  private controlsPreviewActive = false;
  private previewPrevStatus: GameStatus = 'TITLE';
  private previewPlayer: Player | null = null;
  private previewBullets: Bullet[] = [];
  private previewPrevShootDown = false;
  private previewPrevActionDown = false;

  // LAN Multiplayer synchronization state
  private lanRole: LanRole = 'none';
  private lanLocalPlayerId = 1;
  private lanHasMobilePlayer = false;
  private lanRemoteInputs = new Map<number, { frame: LanClientInputFrame; receivedAtMs: number }>();
  private lanLastEmberCount = new Map<number, number>();
  private lanDisconnectedPlayers = new Set<number>();
  private lanPendingSounds: LanSoundEvent[] = [];
  private lanPendingFx: LanFxEvent[] = [];
  private lanNextFxId = 1;
  private lanClientLastFxId = 0;
  private lanClientSeenFxIds = new Set<number>();
  private lanClientFxActive = false;
  private lanAckInputByPlayer = new Map<number, number>();
  private lanClientConnectionQuality: LanConnectionQuality | null = null;
  private lanSnapshotSeq = 0;
  private lanObstacleRev = 1;
  private lanClientLastObstacleRev = 0;
  private lanHostLastWoodpileSig = '';
  private lanHostLastStatueSig = '';
  private lanHostLastDlc2Sig = '';
  private lanHostLastDlc3Sig = '';
  private lanHadActiveChestProgress = false;
  private chestSwapTimers = new Map<number, { playerId: number; elapsed: number }>();
  private chestRelockKeys = new Set<string>();
  private lanClientTargetPlayers = new Map<
    number,
    { x: number; y: number; vx: number; vy: number; aimAngle: number; recvTime: number }
  >();
  private lanClientTargetZombies = new Map<
    number,
    { x: number; y: number; vx: number; vy: number; facingAngle?: number; recvTime: number }
  >();
  private lanClientPlayerBuffers = new Map<
    number,
    Array<{ x: number; y: number; vx: number; vy: number; aimAngle: number; hostTime: number; recvTime: number }>
  >();
  private lanClientZombieBuffers = new Map<
    number,
    Array<{ x: number; y: number; vx: number; vy: number; facingAngle?: number; hostTime: number; recvTime: number }>
  >();
  private lanClientSnapGapMs = 55;
  private lanClientSnapJitterMs = 12;
  private lanClientPrevSnapRecvAt = 0;
  private lanClientHostClockOffset = 0;
  private lanClientHasClockOffset = false;
  private lanClientLastResyncReqAt = 0;
  private lanClientObstacleBehindSince = 0;
  private lanClientInputHistory: Array<{ seq: number; dx: number; dy: number; dt: number }> = [];
  private lanClientLocalShotFxCooldown = 0;
  private lanClientDarknessSecondsLeft: number | null = null;
  private lanClientClockText: string | null = null;
  private lanClientIsEndlessClock = false;
  private lanClientDlc1State: LanWorldSnapshot['dlc1State'] | null = null;
  private lanLocalInputSeq = 0;
  private lanLocalEmberSeq = 0;

  constructor(
    width: number,
    height: number,
    initialSettings: GameSettings,
    onHudUpdate: (hud: HudSnapshot) => void
  ) {
    void width;
    void height;
    this.width = ARENA_WIDTH;
    this.height = ARENA_HEIGHT;
    this.settings = initialSettings;
    this.onHudUpdate = onHudUpdate;
    soundEngine.setAudioConfig({
      muted: initialSettings.muted,
      sfxVolume: initialSettings.sfxVolume,
      musicVolume: initialSettings.musicVolume,
    });
    this.players = this.createInitialPlayers(['red']);
    this.restoreLastTitleArena();
    this.pushHud(true);
  }

  private buildGraveyardTitleScene(seedText: string) {
    this.editorScenario = 'graveyard';
    this.editorLightSourceKind = 'lamp_post';
    this.seedText = seedText || generateRandomSeed();
    this.mapSeed = hashSeedString(this.seedText);
    this.editorWoodpiles = [];
    this.editorCityStatues = [];
    this.editorSnowPatches = [];
    this.editorCityBones = [];
    this.cityStatues = [];
    this.citySnowPatches = [];
    this.cityBones = [];
    const graves: Obstacle[] = [];
    let colIdx = 0;
    for (let gx = 135; gx <= 825; gx += 115) {
      let rowIdx = 0;
      for (let gy = 92; gy <= 452; gy += 90) {
        if (
          Math.hypot(gx - 480, gy - 270) > 92 &&
          !isPointOnGraveyardTrail(gx, gy, 480, 270, undefined, 22)
        ) {
          const variant = (colIdx * 3 + rowIdx) % 4;
          graves.push({ x: gx, y: gy, radius: 15, kind: 'tombstone', variant, shakeTimer: 0 });
        }
        rowIdx++;
      }
      colIdx++;
    }
    this.graves = graves;
    this.editorObstacles = graves;
    this.obstacles = graves.map((g) => ({ ...g }));
    this.editorCampfire = { x: 480, y: 270 };
    this.editorLightSources = [{ x: 480, y: 270, kind: 'lamp_post' }];
    this.groundCanvas = buildGraveyardGroundCanvas(
      this.width,
      this.height,
      this.obstacles,
      this.editorCampfire.x,
      this.editorCampfire.y
    );
  }

  private buildCityTitleScene(seedText: string, cityStage = 1) {
    this.editorScenario = 'city';
    this.editorLightSourceKind = 'campfire';
    this.seedText = seedText || generateRandomSeed();
    this.mapSeed = hashSeedString(this.seedText);
    const rng = createSeededRng(this.mapSeed ^ 0x517cc1b7);
    this.initCityStatuesAndSnow(this.mapSeed, 540, true, cityStage);
    const cityObstacles = this.generateCityObstacles(rng);
    this.graves = [];
    this.editorWoodpiles = [];
    this.editorObstacles = cityObstacles;
    this.obstacles = cityObstacles.map((o) => ({ ...o }));
    this.editorCampfire = { x: this.width - 96, y: 88 };
    this.editorLightSources = [];
    this.groundCanvas = buildCityGroundCanvas(
      this.width,
      this.height,
      this.obstacles,
      this.citySnowPatches,
      this.cityStatues,
      this.mapSeed,
      this.cityBones
    );
  }

  private buildTitleBbCityScene() {
    this.titleBbSceneActive = true;
    if (!this.titleBbSnapshot) {
      this.titleBbSnapshot = {
        editorScenario: this.editorScenario,
        editorLightSourceKind: this.editorLightSourceKind,
        seedText: this.seedText,
        mapSeed: this.mapSeed,
        editorObstacles: this.editorObstacles.map((o) => ({ ...o })),
        editorLightSources: this.editorLightSources.map((ls) => ({ ...ls })),
        editorWoodpiles: this.editorWoodpiles.map((w) => ({ ...w })),
        editorSnowPatches: this.editorSnowPatches.map((sp) => ({ ...sp })),
        editorCityBones: this.editorCityBones.map((b) => ({ ...b })),
        graves: this.graves.map((g) => ({ ...g })),
        cityStatues: this.cityStatues.map((st) => ({ ...st })),
        citySnowPatches: this.citySnowPatches.map((sp) => ({ ...sp })),
        cityBones: this.cityBones.map((b) => ({ ...b })),
      };
    }
    this.editorScenario = 'city';
    this.editorLightSourceKind = 'campfire';
    this.seedText = 'BB-SNOW';
    this.mapSeed = hashSeedString(this.seedText);
    const rng = createSeededRng(this.mapSeed ^ 0xbb00c17);
    this.initCityStatuesAndSnow(this.mapSeed, 540, true, 2);

    // Light multiple corner statues for atmospheric snowy street lighting
    this.cityStatues = this.cityStatues.map((st, idx) => ({
      ...st,
      lit: idx !== 2,
      lightFuel: idx !== 2 ? 100 : 0,
      destroyed: false,
    }));

    // Extra snow puddles scattered across the city
    this.citySnowPatches = [
      { x: 185, y: 120, rx: 56, ry: 28 },
      { x: 420, y: 112, rx: 64, ry: 26 },
      { x: 690, y: 118, rx: 58, ry: 28 },
      { x: 250, y: 248, rx: 68, ry: 32 },
      { x: 495, y: 274, rx: 76, ry: 36 },
      { x: 755, y: 255, rx: 62, ry: 30 },
      { x: 175, y: 392, rx: 60, ry: 28 },
      { x: 370, y: 428, rx: 70, ry: 30 },
      { x: 615, y: 416, rx: 68, ry: 30 },
      { x: 805, y: 392, rx: 54, ry: 26 },
      { x: 485, y: 488, rx: 66, ry: 22 },
      { x: 505, y: 56, rx: 62, ry: 20 },
    ];

    const obs: Obstacle[] = [];
    // Stopped DLC 3 cars parked along the outer lanes, leaving the center road clear for the Impala
    const carSlots = [
      { x: 265, y: 156, v: 0 },
      { x: 475, y: 158, v: 2 },
      { x: 685, y: 160, v: 4 },
      { x: 335, y: 382, v: 1 },
      { x: 565, y: 386, v: 3 },
      { x: 760, y: 382, v: 5 },
      { x: 195, y: 386, v: 2 },
    ];
    for (const c of carSlots) {
      obs.push({
        x: c.x,
        y: c.y,
        radius: 22,
        halfW: 34,
        halfH: 15,
        kind: 'dlc3_car',
        variant: c.v,
        angle: 0,
      });
    }

    // Multiple DLC 3 street lamps lining the sidewalk curbs (outside the asphalt road)
    const lampSlots = [
      { x: 185, y: 76 },
      { x: 385, y: 76 },
      { x: 590, y: 76 },
      { x: 785, y: 76 },
      { x: 210, y: this.height - 76 },
      { x: 435, y: this.height - 76 },
      { x: 655, y: this.height - 76 },
      { x: 830, y: this.height - 76 },
    ];
    lampSlots.forEach((lp, i) => {
      obs.push({
        x: lp.x,
        y: lp.y,
        radius: 10,
        kind: 'dlc3_lamp',
        variant: i,
      });
    });

    // Multiple snowmen scattered across the snowy city (outside the central Impala lane)
    const snowmanSlots = [
      { x: 152, y: 172 },
      { x: 318, y: 84 },
      { x: 558, y: 78 },
      { x: 742, y: 184 },
      { x: 422, y: 112 },
      { x: 615, y: 424 },
      { x: 274, y: 454 },
      { x: 512, y: 462 },
      { x: 718, y: 448 },
    ];
    snowmanSlots.forEach((sm, i) => {
      obs.push({
        x: sm.x,
        y: sm.y,
        radius: 14,
        kind: 'snowman',
        variant: i,
        hp: 3,
        hitFlash: 0,
      });
    });

    this.graves = [];
    this.editorWoodpiles = [];
    this.editorObstacles = obs;
    this.obstacles = obs.map((o) => ({ ...o }));
    this.editorCampfire = { x: this.width - 96, y: 88 };
    this.editorLightSources = [];
    this.groundCanvas = buildCityGroundCanvas(
      this.width,
      this.height,
      this.obstacles,
      this.citySnowPatches,
      this.cityStatues,
      this.mapSeed,
      this.cityBones
    );

    // Loose zombies wandering randomly across the title screen
    this.zombies = [];
    this.titleZombieWander.clear();
    const bbKinds: EnemyKind[] = ['normal', 'runner', 'normal', 'tracker', 'normal', 'brute', 'spitter', 'normal', 'runner'];
    for (let i = 0; i < bbKinds.length; i++) {
      let zx = 140 + rng() * (this.width - 280);
      let zy = 100 + rng() * (this.height - 200);
      for (let attempt = 0; attempt < 16; attempt++) {
        const tx = 90 + rng() * (this.width - 180);
        const ty = 78 + rng() * (this.height - 156);
        const blocked = this.obstacles.some((o) => Math.hypot(tx - o.x, ty - o.y) < o.radius + 26);
        if (!blocked) {
          zx = tx;
          zy = ty;
          break;
        }
      }
      const z = this.createPreparedZombie(bbKinds[i], zx, zy, false, 0.25);
      const ang = rng() * Math.PI * 2;
      const spd = 12 + rng() * 14;
      z.facingAngle = ang;
      this.zombies.push(z);
      this.titleZombieWander.set(z.id, {
        timer: 1.5 + rng() * 3.0,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
      });
    }

    // Gentle falling snowflake particles (NOT a snowstorm overlay)
    this.titleSnowflakes = [];
    for (let i = 0; i < 58; i++) {
      this.titleSnowflakes.push({
        x: rng() * this.width,
        y: rng() * this.height,
        vx: -8 + rng() * 16,
        vy: 16 + rng() * 22,
        size: rng() < 0.72 ? 2 : 3,
        alpha: 0.45 + rng() * 0.45,
        swayPhase: rng() * Math.PI * 2,
      });
    }
  }

  private persistLastTitleArena(arena: Parameters<typeof saveLastTitleArena>[0]) {
    if (this.titleBbCityLocked) return;
    saveLastTitleArena(arena);
  }

  private leaveTitleBbCityScene(forRunStart = false) {
    this.titleSnowflakes = [];
    this.titleZombieWander.clear();
    if (!this.titleBbSceneActive && !this.titleBbSnapshot) return;
    const snap = this.titleBbSnapshot;
    this.titleBbSnapshot = null;
    this.titleBbSceneActive = false;
    this.zombies = [];
    this.cityStatues = [];
    this.citySnowPatches = [];
    this.cityBones = [];
    this.editorSnowPatches = [];
    this.editorCityBones = [];
    this.graves = [];
    this.cityAmbientSnowflakes = [];
    this.obstacles = [];
    if (!forRunStart && snap) {
      this.editorScenario = snap.editorScenario;
      this.editorLightSourceKind = snap.editorLightSourceKind;
      this.seedText = snap.seedText;
      this.mapSeed = snap.mapSeed;
      this.editorObstacles = snap.editorObstacles.map((o) => ({ ...o }));
      this.editorLightSources = snap.editorLightSources.map((ls) => ({ ...ls }));
      this.editorWoodpiles = snap.editorWoodpiles.map((w) => ({ ...w }));
      this.editorSnowPatches = snap.editorSnowPatches.map((sp) => ({ ...sp }));
      this.editorCityBones = snap.editorCityBones.map((b) => ({ ...b }));
      this.graves = snap.graves.map((g) => ({ ...g }));
      this.cityStatues = snap.cityStatues.map((st) => ({ ...st }));
      this.citySnowPatches = snap.citySnowPatches.map((sp) => ({ ...sp }));
      this.cityBones = snap.cityBones.map((b) => ({ ...b }));
    } else if (forRunStart) {
      this.editorObstacles = [];
      this.editorLightSources = [];
      this.editorWoodpiles = [];
      this.editorScenario = 'forest';
      this.editorLightSourceKind = 'campfire';
    }
  }

  public setTitleBbCityLocked(active: boolean) {
    if (this.titleBbCityLocked === active && (!active || this.status !== 'TITLE')) return;
    this.titleBbCityLocked = active;
    if (this.status === 'TITLE') {
      if (active) {
        this.buildTitleBbCityScene();
      } else {
        this.leaveTitleBbCityScene(false);
        this.zombies = [];
        this.restoreLastTitleArena();
      }
      this.pushHud(true);
    }
  }

  private restoreLastTitleArena() {
    if (this.titleBbCityLocked) {
      this.buildTitleBbCityScene();
      return;
    }
    const last = loadLastTitleArena();
    if (!last) {
      this.generateProceduralEditorMap(this.seedText, false);
      return;
    }
    if (last.kind === 'graveyard') {
      this.buildGraveyardTitleScene(last.seedText || this.seedText);
      return;
    }
    if (last.kind === 'city') {
      this.buildCityTitleScene(last.seedText || this.seedText);
      return;
    }
    if (last.kind === 'custom' && last.layout) {
      this.loadPresetLayout({
        id: 'last_title',
        name: tx('Última Arena', 'Last Arena'),
        createdAt: 0,
        updatedAt: 0,
        layout: last.layout,
      });
      this.activePresetId = null;
      this.setActiveArenaName(null);
      return;
    }
    this.seedText = last.seedText || this.seedText;
    this.generateProceduralEditorMap(this.seedText, false);
  }

  private isFriendlyFireActive(): boolean {
    return this.activeMatchMode === 'battle' || (this.activePlayerCount > 1 && this.activeFriendlyFire);
  }

  private isBattleCityScenario(): boolean {
    return this.activeMatchMode === 'battle' && this.battleScenario === 'city';
  }

  private resetArenaViewportDimensions() {
    this.width = ARENA_WIDTH;
    this.height = ARENA_HEIGHT;
    this.cameraX = 0;
    this.cameraY = 0;
    this.battleCampfires = [];
    this.battleDarknessRespawnIds.clear();
    this.battleCampfireGraceTimers.clear();
    this.battleWinnerPlayerId = null;
    this.lanClientBattleLeaderboard = [];
  }

  private getBattleQuadrantCenters(): Array<{ x: number; y: number }> {
    return [
      { x: 480, y: 270 },
      { x: 1440, y: 270 },
      { x: 480, y: 810 },
      { x: 1440, y: 810 },
    ];
  }

  public isEditorExpandedWorld(): boolean {
    return this.status === 'EDITOR' && (this.width > ARENA_WIDTH || this.height > ARENA_HEIGHT);
  }

  public getEditorCameraOffset(): { x: number; y: number } {
    if (this.status !== 'EDITOR' || (this.width <= ARENA_WIDTH && this.height <= ARENA_HEIGHT)) {
      return { x: 0, y: 0 };
    }
    return { x: Math.round(this.cameraX), y: Math.round(this.cameraY) };
  }

  public getEditorQuadrant(): 0 | 1 | 2 | 3 {
    if (this.width <= ARENA_WIDTH && this.height <= ARENA_HEIGHT) return 0;
    const col = this.cameraX >= ARENA_WIDTH * 0.5 ? 1 : 0;
    const row = this.cameraY >= ARENA_HEIGHT * 0.5 ? 1 : 0;
    return (row * 2 + col) as 0 | 1 | 2 | 3;
  }

  public setEditorQuadrant(q: 0 | 1 | 2 | 3) {
    if (this.width <= ARENA_WIDTH && this.height <= ARENA_HEIGHT) {
      this.cameraX = 0;
      this.cameraY = 0;
    } else {
      const col = q % 2;
      const row = Math.floor(q / 2);
      this.cameraX = col * ARENA_WIDTH;
      this.cameraY = row * ARENA_HEIGHT;
    }
    this.pushHud(true);
  }

  public moveEditorQuadrant(dx: -1 | 0 | 1, dy: -1 | 0 | 1) {
    const q = this.getEditorQuadrant();
    const col = Math.max(0, Math.min(1, (q % 2) + dx));
    const row = Math.max(0, Math.min(1, Math.floor(q / 2) + dy));
    this.setEditorQuadrant((row * 2 + col) as 0 | 1 | 2 | 3);
  }

  public panEditorCamera(dxWorld: number, dyWorld: number) {
    if (this.status !== 'EDITOR') return;
    if (this.width <= ARENA_WIDTH && this.height <= ARENA_HEIGHT) return;
    const maxCamX = Math.max(0, this.width - ARENA_WIDTH);
    const maxCamY = Math.max(0, this.height - ARENA_HEIGHT);
    this.cameraX = Math.max(0, Math.min(maxCamX, this.cameraX + dxWorld));
    this.cameraY = Math.max(0, Math.min(maxCamY, this.cameraY + dyWorld));
    this.pushHud(false);
  }

  private rebuildActiveGroundCanvas() {
    if (this.isDlc1CabinInteriorPhase()) {
      this.groundCanvas = buildDlc1CabinInteriorGroundCanvas(this.width, this.height, this.mapSeed);
      return;
    }
    if (this.isDlc1Active()) {
      this.groundCanvas = buildGroundCanvas(
        this.width,
        this.height,
        this.obstacles,
        this.mapSeed,
        -9999,
        -9999
      );
      return;
    }
    const scenario: EditorScenario =
      this.status === 'EDITOR' || this.status === 'TITLE'
        ? this.editorScenario
        : this.activeMatchMode === 'graveyard'
          ? 'graveyard'
          : this.activeMatchMode === 'city'
            ? 'city'
            : this.activeMatchMode === 'battle'
              ? this.battleScenario
              : this.activeMatchMode === 'custom'
                ? this.activeSandboxRules.scenario
                : 'forest';
    const useEditorLights =
      this.status === 'EDITOR' ||
      this.status === 'TITLE' ||
      this.activeMatchMode === 'custom';
    const liveCustomLights =
      this.status === 'PLAYING' &&
      this.activeMatchMode === 'custom' &&
      this.matchLightSources.length > 0
        ? this.matchLightSources
        : null;
    const mainCx =
      this.activeMatchMode === 'battle'
        ? (this.battleCampfires[0]?.x ?? 480)
        : liveCustomLights
          ? liveCustomLights[0].x
          : useEditorLights && this.editorLightSources.length > 0
            ? this.editorLightSources[0].x
            : this.editorCampfire.x;
    const mainCy =
      this.activeMatchMode === 'battle'
        ? (this.battleCampfires[0]?.y ?? 270)
        : liveCustomLights
          ? liveCustomLights[0].y
          : useEditorLights && this.editorLightSources.length > 0
            ? this.editorLightSources[0].y
            : this.editorCampfire.y;
    const extraCampfires =
      this.activeMatchMode === 'battle'
        ? this.battleCampfires.slice(1).map((bf) => ({ x: bf.x, y: bf.y }))
        : liveCustomLights && liveCustomLights.length > 1
          ? liveCustomLights.slice(1).map((ls) => ({ x: ls.x, y: ls.y }))
          : useEditorLights && this.editorLightSources.length > 1
            ? this.editorLightSources.slice(1).map((ls) => ({ x: ls.x, y: ls.y }))
            : undefined;
    this.groundCanvas =
      scenario === 'graveyard'
        ? buildGraveyardGroundCanvas(
            this.width,
            this.height,
            this.obstacles,
            mainCx,
            mainCy,
            extraCampfires
          )
        : scenario === 'city'
          ? buildCityGroundCanvas(
              this.width,
              this.height,
              this.obstacles,
              this.citySnowPatches,
              this.cityStatues,
              this.mapSeed || 303,
              this.cityBones
            )
          : buildGroundCanvas(
              this.width,
              this.height,
              this.obstacles,
              this.mapSeed,
              mainCx,
              mainCy,
              extraCampfires
            );
  }

  private isCoopSession(): boolean {
    return this.activePlayerCount > 1;
  }

  private areCheatsDisabledForCurrentMatch(): boolean {
    if (this.status === 'TITLE' || this.status === 'EDITOR') return false;
    return this.lanRole !== 'none';
  }

  private isInfiniteHealthCheatActive(): boolean {
    return this.infiniteHealthCheat && !this.areCheatsDisabledForCurrentMatch();
  }

  private isAutoClickCheatActive(): boolean {
    return this.autoClickCheat && !this.areCheatsDisabledForCurrentMatch();
  }

  public setExtraCheats(next: ExtraCheatsState) {
    this.extraCheats = { ...DEFAULT_EXTRA_CHEATS, ...next };
  }

  private isExtraCheatActive(id: ExtraCheatId): boolean {
    return Boolean(this.extraCheats[id]) && !this.areCheatsDisabledForCurrentMatch();
  }

  private awardScore(p: Player, points: number) {
    const mult = this.isExtraCheatActive('ouro') && points > 0 ? 5 : 1;
    p.score += Math.round(points * mult);
  }

  public areCheatsLockedForMatch(): boolean {
    return this.areCheatsDisabledForCurrentMatch();
  }

  public getCurrentSeed(): string {
    return this.seedText;
  }

  private setActiveArenaName(nameOrResolver: string | null | (() => string)) {
    if (typeof nameOrResolver === 'function') {
      this.activeArenaNameResolver = nameOrResolver;
      this.activeArenaName = nameOrResolver();
    } else {
      this.activeArenaNameResolver = null;
      this.activeArenaName = nameOrResolver;
    }
  }

  public applySettings(next: GameSettings) {
    setLanguage(next.language);
    this.settings = next;
    soundEngine.setAudioConfig({
      muted: next.muted,
      sfxVolume: next.sfxVolume,
      musicVolume: next.musicVolume,
    });
    if (!next.screenShake) {
      this.screenShake = 0;
    }
    if (this.activeArenaNameResolver) {
      this.activeArenaName = this.activeArenaNameResolver();
    }
    if (this.lastMatchSummary) {
      this.lastMatchSummary = {
        ...this.lastMatchSummary,
        awards: this.computeMatchAwards(),
      };
    }
    this.pushHud(true);
  }

  public setMatchSetup(setup: MatchSetupConfig) {
    this.lastMatchSetup = { ...setup, coopCharacters: [...setup.coopCharacters] };
  }

  private syncPrimaryLightSourceFromEditor() {
    if (this.editorLightSources.length > 0) {
      const first = this.editorLightSources[0];
      this.editorCampfire = { x: first.x, y: first.y };
      this.editorLightSourceKind = first.kind;
      this.editorSandboxRules = {
        ...this.editorSandboxRules,
        lightSourceKind: first.kind,
      };
    } else if (this.editorCityStatues.length > 0) {
      const firstStatue = this.editorCityStatues[0];
      this.editorCampfire = { x: firstStatue.x, y: firstStatue.y };
    }
  }

  private captureEditorSnapshot(): EditorSnapshot {
    return {
      campfire: { ...this.editorCampfire },
      lightSources: this.editorLightSources.map((ls) => ({ ...ls })),
      woodpiles: this.editorWoodpiles.map((w) => ({ ...w })),
      playerSpawns: this.editorPlayerSpawns.map((p) => ({ ...p })),
      zombieSpawns: this.editorZombieSpawns.map((z) => ({
        ...z,
        allowedKinds: z.allowedKinds ? [...z.allowedKinds] : undefined,
      })),
      gnawers: this.editorGnawers.map((g) => ({ ...g })),
      placedZombies: this.editorPlacedZombies.map((pz) => ({ ...pz })),
      obstacles: this.editorObstacles.map((o) => ({
        ...o,
        allowedKinds: o.allowedKinds ? [...o.allowedKinds] : undefined,
      })),
      items: this.editorItems.map((it) => ({ ...it })),
      weaponDrops: this.editorWeaponDrops.map((wd) => ({ ...wd })),
      seedText: this.seedText,
      mapSeed: this.mapSeed,
      scenario: this.editorScenario,
      lightSourceKind: this.editorLightSourceKind,
      sandboxRules: structuredClone(this.editorSandboxRules),
      cityStatues: this.editorCityStatues.map((st) => ({ ...st })),
      snowPatches: this.editorSnowPatches.map((sp) => ({ ...sp })),
      cityBones: this.editorCityBones.map((b) => ({ ...b })),
      impalaSpawns: this.editorImpalaSpawns.map((imp) => ({ ...imp })),
      barrelSpawns: this.editorBarrelSpawns.map((bs) => ({ ...bs })),
      dlcStatues: this.editorDlcStatues.map((st) => ({ ...st })),
      dlcCabins: this.editorDlcCabins.map((c) => ({ ...c })),
    };
  }

  private restoreEditorSnapshot(snap: EditorSnapshot) {
    this.editorCampfire = { ...snap.campfire };
    this.editorScenario = snap.scenario ?? 'forest';
    this.editorLightSourceKind = snap.lightSourceKind ?? 'campfire';
    this.editorLightSources = Array.isArray(snap.lightSources)
      ? snap.lightSources.map((ls) => ({ ...ls }))
      : this.editorScenario === 'city'
        ? []
        : [{ x: snap.campfire.x, y: snap.campfire.y, kind: this.editorLightSourceKind }];
    this.editorWoodpiles = snap.woodpiles
      ? snap.woodpiles.map((w) => ({ ...w }))
      : snap.woodpile
        ? [{ ...snap.woodpile }]
        : [];
    this.editorPlayerSpawns = snap.playerSpawns.map((p) => ({ ...p }));
    this.editorZombieSpawns = snap.zombieSpawns.map((z) => ({
      ...z,
      allowedKinds: z.allowedKinds ? [...z.allowedKinds] : undefined,
    }));
    this.editorGnawers = snap.gnawers.map((g) => ({ ...g }));
    this.editorPlacedZombies = (snap.placedZombies || []).map((pz) => ({ ...pz }));
    this.editorObstacles = snap.obstacles.map((o) => ({
      ...o,
      allowedKinds: o.allowedKinds ? [...o.allowedKinds] : undefined,
    }));
    this.editorItems = snap.items.map((it) => ({ ...it }));
    this.editorWeaponDrops = (snap.weaponDrops || []).map((wd) => ({ ...wd }));
    this.seedText = snap.seedText;
    this.mapSeed = snap.mapSeed;
    this.editorSandboxRules = normalizeSandboxRules(snap.sandboxRules, this.editorScenario);
    this.editorCityStatues = (snap.cityStatues || []).map((st) => ({ ...st }));
    this.editorSnowPatches = (snap.snowPatches || []).map((sp) => ({ ...sp }));
    this.editorCityBones = (snap.cityBones || []).map((b) => ({ ...b }));
    this.editorImpalaSpawns = (snap.impalaSpawns || []).map((imp) => ({ ...imp }));
    this.editorBarrelSpawns = (snap.barrelSpawns || []).map((bs) => ({ ...bs }));
    this.editorDlcStatues = (snap.dlcStatues || []).map((st) => ({ ...st }));
    this.editorDlcCabins = (snap.dlcCabins || []).map((c) => ({ ...c }));
    this.selectedEditorEntity = null;
    this.syncPrimaryLightSourceFromEditor();
    this.buildArenaFromEditor();
  }

  private pushEditorUndoSnapshot(snap?: EditorSnapshot) {
    this.editorUndoStack.push(snap ?? this.captureEditorSnapshot());
    if (this.editorUndoStack.length > 60) {
      this.editorUndoStack.shift();
    }
    this.editorRedoStack = [];
  }

  public undoEditor() {
    if (this.status !== 'EDITOR' || this.editorUndoStack.length === 0) return;
    this.editorRedoStack.push(this.captureEditorSnapshot());
    const prev = this.editorUndoStack.pop()!;
    this.restoreEditorSnapshot(prev);
    this.pushHud(true);
  }

  public redoEditor() {
    if (this.status !== 'EDITOR' || this.editorRedoStack.length === 0) return;
    this.editorUndoStack.push(this.captureEditorSnapshot());
    const next = this.editorRedoStack.pop()!;
    this.restoreEditorSnapshot(next);
    this.pushHud(true);
  }

  public removeNearestHoveredEntity() {
    if (this.status !== 'EDITOR') return;
    const cam = this.getEditorCameraOffset();
    this.removeEditorEntityAt(this.mouseX + cam.x, this.mouseY + cam.y);
  }

  public enterEditorMode(preset?: ArenaPreset, freshSeed?: string) {
    this.leaveTitleBbCityScene();
    this.resetDlcAndCutsceneState(true);
    this.resetArenaViewportDimensions();
    this.activeMatchMode = 'solo';
    this.isCustomBattleActive = false;
    this.status = 'EDITOR';
    this.zombies = [];
    this.titleZombieWander.clear();
    this.clearInputs();
    this.blueFlameNoDecayTimer = 0;
    this.resetGraveyardEscalationState();
    this.editorUndoStack = [];
    this.editorRedoStack = [];
    this.selectedEditorEntity = null;
    if (preset) {
      this.loadPresetLayout(preset);
    } else {
      this.editorScenario = 'forest';
      this.editorLightSourceKind = 'campfire';
      this.editorSandboxRules = getDefaultSandboxRules('forest');
      const nextSeed =
        freshSeed && freshSeed.trim().length > 0 ? freshSeed.trim() : generateRandomSeed();
      this.generateProceduralEditorMap(nextSeed, false);
    }
    this.pushHud(true);
  }

  public getEditorSandboxRules(): CustomSandboxRules {
    return structuredClone(this.editorSandboxRules);
  }

  private getBattlePlayerTargetCount(rules: CustomSandboxRules = this.editorSandboxRules): 2 | 3 | 4 {
    const bots = Math.max(1, Math.min(3, rules.battleBotCount ?? 3));
    return Math.max(2, Math.min(4, 1 + bots)) as 2 | 3 | 4;
  }

  private buildBattleWorldEnvironment(
    scenario: EditorScenario,
    rng: () => number,
    anchors: Array<{ x: number; y: number }>,
    worldW: number,
    worldH: number
  ): {
    obstacles: Obstacle[];
    snowPatches: CitySnowPatch[];
    cityBones: CityBoneDecal[];
  } {
    const obs: Obstacle[] = [];
    let snowPatches: CitySnowPatch[] = [];
    let cityBones: CityBoneDecal[] = [];

    const isClearFromQuadrants = (px: number, py: number, r: number, extraPad = 20) => {
      for (const bf of anchors) {
        if (Math.hypot(px - bf.x, py - bf.y) < 116 + r) return false;
      }
      return !obs.some((o) => {
        if (o.kind === 'fallen_trunk') {
          const hw = (o.halfW ?? 54) + r + extraPad;
          const hh = (o.halfH ?? 11) + r + extraPad;
          return Math.abs(px - o.x) < hw && Math.abs(py - o.y) < hh;
        }
        return Math.hypot(px - o.x, py - o.y) < o.radius + r + extraPad;
      });
    };

    if (scenario === 'forest') {
      for (let x = 44; x <= worldW - 44; x += 54) {
        obs.push({
          x: x + Math.round((rng() - 0.5) * 14),
          y: 30 + Math.round((rng() - 0.5) * 8),
          radius: 18,
          kind: rng() < 0.18 ? 'bush' : 'pine',
          variant: Math.floor(rng() * 100),
        });
        obs.push({
          x: x + Math.round((rng() - 0.5) * 14),
          y: worldH - 30 + Math.round((rng() - 0.5) * 8),
          radius: 18,
          kind: rng() < 0.18 ? 'bush' : 'pine',
          variant: Math.floor(rng() * 100),
        });
      }
      for (let y = 74; y <= worldH - 74; y += 58) {
        obs.push({
          x: 30 + Math.round((rng() - 0.5) * 8),
          y: y + Math.round((rng() - 0.5) * 12),
          radius: 18,
          kind: rng() < 0.18 ? 'stump' : 'pine',
          variant: Math.floor(rng() * 100),
        });
        obs.push({
          x: worldW - 30 + Math.round((rng() - 0.5) * 8),
          y: y + Math.round((rng() - 0.5) * 12),
          radius: 18,
          kind: rng() < 0.18 ? 'stump' : 'pine',
          variant: Math.floor(rng() * 100),
        });
      }
      for (let t = 0; t < 6; t++) {
        const horiz = t % 2 === 0;
        const hw = horiz ? 52 : 11;
        const hh = horiz ? 11 : 52;
        for (let attempt = 0; attempt < 25; attempt++) {
          const px = Math.round(140 + rng() * (worldW - 280));
          const py = Math.round(120 + rng() * (worldH - 240));
          if (isClearFromQuadrants(px, py, 34, 18)) {
            obs.push({
              x: px,
              y: py,
              radius: 26,
              halfW: hw,
              halfH: hh,
              angle: horiz ? 0 : Math.PI / 2,
              kind: 'fallen_trunk',
              variant: t,
            });
            break;
          }
        }
      }
      const interiorKinds: Array<{ kind: Obstacle['kind']; r: number }> = [
        { kind: 'pine', r: 16 },
        { kind: 'pine', r: 16 },
        { kind: 'bush', r: 12 },
        { kind: 'rock', r: 14 },
        { kind: 'stump', r: 10 },
        { kind: 'bush', r: 12 },
      ];
      for (let i = 0; i < 68; i++) {
        const spec = interiorKinds[i % interiorKinds.length];
        for (let attempt = 0; attempt < 28; attempt++) {
          const px = Math.round(74 + rng() * (worldW - 148));
          const py = Math.round(74 + rng() * (worldH - 148));
          if (isClearFromQuadrants(px, py, spec.r, 18)) {
            obs.push({
              x: px,
              y: py,
              radius: spec.r,
              kind: spec.kind,
              variant: i + Math.floor(rng() * 20),
            });
            break;
          }
        }
      }
    } else if (scenario === 'graveyard') {
      const mainAnchor = anchors[0] ?? { x: worldW / 2, y: worldH / 2 };
      const extraAnchors = anchors.length > 1 ? anchors.slice(1) : undefined;
      let colIdx = 0;
      for (let gx = 118; gx <= worldW - 118; gx += 128) {
        let rowIdx = 0;
        for (let gy = 92; gy <= worldH - 92; gy += 104) {
          const px = gx + Math.round((rng() - 0.5) * 24);
          const py = gy + Math.round((rng() - 0.5) * 18);
          if (
            isClearFromQuadrants(px, py, 15, 18) &&
            !isPointOnGraveyardTrail(px, py, mainAnchor.x, mainAnchor.y, extraAnchors, 22)
          ) {
            obs.push({
              x: px,
              y: py,
              radius: 15,
              kind: 'tombstone',
              variant: (colIdx * 3 + rowIdx) % 4,
              shakeTimer: 0,
            });
          }
          rowIdx++;
        }
        colIdx++;
      }
      for (let i = 0; i < 14; i++) {
        for (let attempt = 0; attempt < 24; attempt++) {
          const px = Math.round(90 + rng() * (worldW - 180));
          const py = Math.round(80 + rng() * (worldH - 160));
          if (
            isClearFromQuadrants(px, py, 15, 18) &&
            !isPointOnGraveyardTrail(px, py, mainAnchor.x, mainAnchor.y, extraAnchors, 22)
          ) {
            obs.push({
              x: px,
              y: py,
              radius: 15,
              kind: 'tombstone',
              variant: Math.floor(rng() * 4),
              shakeTimer: 0,
            });
            break;
          }
        }
      }
      const gyProps: Array<{ kind: Obstacle['kind']; r: number }> = [
        { kind: 'stump', r: 10 },
        { kind: 'rock', r: 14 },
        { kind: 'bush', r: 12 },
        { kind: 'pine', r: 16 },
      ];
      for (let i = 0; i < 42; i++) {
        const spec = gyProps[i % gyProps.length];
        for (let attempt = 0; attempt < 28; attempt++) {
          const px = Math.round(58 + rng() * (worldW - 116));
          const py = Math.round(58 + rng() * (worldH - 116));
          if (
            isClearFromQuadrants(px, py, spec.r, 16) &&
            !isPointOnGraveyardTrail(px, py, mainAnchor.x, mainAnchor.y, extraAnchors, 20)
          ) {
            obs.push({
              x: px,
              y: py,
              radius: spec.r,
              kind: spec.kind,
              variant: i + Math.floor(rng() * 12),
            });
            break;
          }
        }
      }
      const gyBones: CityBoneDecal[] = [];
      for (let i = 0; i < 40; i++) {
        for (let attempt = 0; attempt < 20; attempt++) {
          const bx = Math.round(64 + rng() * (worldW - 128));
          const by = Math.round(56 + rng() * (worldH - 112));
          if (!isPointOnGraveyardTrail(bx, by, mainAnchor.x, mainAnchor.y, extraAnchors, 16)) {
            gyBones.push({
              x: bx,
              y: by,
              variant: i,
              angle: (rng() - 0.5) * 1.4,
            });
            break;
          }
        }
      }
      cityBones = gyBones;
    } else {
      const patches: CitySnowPatch[] = [];
      for (let i = 0; i < 14; i++) {
        patches.push({
          x: Math.round(110 + rng() * (worldW - 220)),
          y: Math.round(90 + rng() * (worldH - 180)),
          rx: Math.round(52 + rng() * 28),
          ry: Math.round(28 + rng() * 16),
        });
      }
      const bones: CityBoneDecal[] = [];
      for (let i = 0; i < 42; i++) {
        bones.push({
          x: Math.round(64 + rng() * (worldW - 128)),
          y: Math.round(56 + rng() * (worldH - 112)),
          variant: i,
        });
      }
      snowPatches = patches;
      cityBones = bones;

      for (let i = 0; i < 18; i++) {
        for (let attempt = 0; attempt < 28; attempt++) {
          const px = Math.round(120 + rng() * (worldW - 240));
          const py = Math.round(100 + rng() * (worldH - 200));
          if (isClearFromQuadrants(px, py, 28)) {
            obs.push({
              x: px,
              y: py,
              radius: 22,
              halfW: 34,
              halfH: 15,
              kind: 'dlc3_car',
              variant: (i + Math.floor(rng() * 6)) % 6,
              angle: 0,
            });
            break;
          }
        }
      }
      for (let i = 0; i < 6; i++) {
        for (let attempt = 0; attempt < 25; attempt++) {
          const px = Math.round(120 + rng() * (worldW - 240));
          const py = Math.round(100 + rng() * (worldH - 200));
          if (isClearFromQuadrants(px, py, 14)) {
            obs.push({
              x: px,
              y: py,
              radius: 14,
              kind: 'snowman',
              variant: i,
              hp: 3,
              hitFlash: 0,
            });
            break;
          }
        }
      }
    }

    for (const anchor of anchors) {
      obs.push({
        x: Math.max(48, Math.min(worldW - 48, Math.round(anchor.x + 42))),
        y: Math.max(48, Math.min(worldH - 48, Math.round(anchor.y - 6))),
        radius: 13,
        kind: 'chest',
        variant: 0,
        chestMode: 'random',
      });
    }

    for (let i = 0; i < 14; i++) {
      for (let attempt = 0; attempt < 30; attempt++) {
        const px = Math.round(96 + rng() * (worldW - 192));
        const py = Math.round(96 + rng() * (worldH - 192));
        if (isClearFromQuadrants(px, py, 12)) {
          obs.push({
            x: px,
            y: py,
            radius: 12,
            kind: 'barrel',
            variant: i % 4,
            hp: 2,
            hitFlash: 0,
          });
          break;
        }
      }
    }

    return { obstacles: obs, snowPatches, cityBones };
  }

  private syncBattleLightAndSpawnCount(targetCount: 2 | 3 | 4) {
    const centers = this.getBattleQuadrantCenters();
    const lightKind: LightSourceKind =
      this.editorScenario === 'graveyard' ? 'lamp_post' : 'campfire';

    while (this.editorLightSources.length < targetCount) {
      const idx = this.editorLightSources.length;
      const center = centers[idx % centers.length];
      this.editorLightSources.push({ x: center.x, y: center.y, kind: lightKind });
    }
    if (this.editorLightSources.length > targetCount) {
      this.editorLightSources = this.editorLightSources.slice(0, targetCount);
    }

    const nextSpawns: Array<{ id: number; x: number; y: number }> = [];
    for (let i = 0; i < targetCount; i++) {
      const ls = this.editorLightSources[i] ?? centers[i % centers.length];
      const existing = this.editorPlayerSpawns[i];
      if (existing) {
        nextSpawns.push({ id: i + 1, x: existing.x, y: existing.y });
      } else {
        nextSpawns.push({
          id: i + 1,
          x: ls.x,
          y: Math.min(this.height - 44, ls.y + 54),
        });
      }
    }
    this.editorPlayerSpawns = nextSpawns;
    this.syncPrimaryLightSourceFromEditor();
    this.buildArenaFromEditor();
  }

  public generateBattleEditorMap(customSeed?: string, recordUndo = true) {
    if (recordUndo && this.status === 'EDITOR') {
      this.pushEditorUndoSnapshot();
    }
    this.width = BATTLE_ARENA_WIDTH;
    this.height = BATTLE_ARENA_HEIGHT;
    const scenario = this.editorScenario;
    const cleanSeed =
      customSeed && customSeed.trim().length > 0 ? customSeed.trim() : generateRandomSeed();
    this.seedText = cleanSeed;
    this.mapSeed = hashSeedString(cleanSeed);
    this.activePresetId = null;
    this.setActiveArenaName(() =>
      scenario === 'graveyard'
        ? tx('Batalha · Cemitério', 'Battle · Graveyard')
        : scenario === 'city'
          ? tx('Batalha · Cidade', 'Battle · City')
          : tx('Batalha · Floresta', 'Battle · Forest')
    );

    const targetCount = this.getBattlePlayerTargetCount();
    const centers = this.getBattleQuadrantCenters();
    const lightKind: LightSourceKind = scenario === 'graveyard' ? 'lamp_post' : 'campfire';
    this.editorLightSourceKind = lightKind;
    this.editorSandboxRules = {
      ...this.editorSandboxRules,
      gameMode: 'battle',
      scenario,
      lightSourceKind: lightKind,
    };

    const selectedCenters = centers.slice(0, targetCount);
    this.editorLightSources = selectedCenters.map((c) => ({
      x: c.x,
      y: c.y,
      kind: lightKind,
    }));
    this.editorCampfire = { x: selectedCenters[0].x, y: selectedCenters[0].y };
    this.editorPlayerSpawns = selectedCenters.map((c, idx) => ({
      id: idx + 1,
      x: c.x,
      y: Math.min(this.height - 44, c.y + 54),
    }));

    const rng = createSeededRng(this.mapSeed ^ 0xbb67ae85);
    const env = this.buildBattleWorldEnvironment(
      scenario,
      rng,
      selectedCenters,
      this.width,
      this.height
    );

    this.editorWoodpiles = [];
    this.editorZombieSpawns = [];
    this.editorGnawers = [];
    this.editorPlacedZombies = [];
    this.editorWeaponDrops = [];
    this.editorImpalaSpawns = [];
    this.editorBarrelSpawns = [];
    this.editorDlcStatues = [];
    this.editorDlcCabins = [];
    this.editorCityStatues = [];
    this.cityStatues = [];
    this.editorObstacles = env.obstacles;
    this.editorSnowPatches = env.snowPatches;
    this.editorCityBones = env.cityBones;

    const defaultFuelKinds: DropKind[] =
      scenario === 'graveyard'
        ? ['match', 'charcoal']
        : scenario === 'city'
          ? ['charcoal', 'drop', 'moto_part']
          : ['branch', 'trunk'];
    const battleItems: Array<{ kind: DropKind; x: number; y: number }> = [];
    for (const c of selectedCenters) {
      for (let k = 0; k < 2; k++) {
        const ang = k * Math.PI + 0.65 + rng() * 0.6;
        const dist = 105 + rng() * 65;
        battleItems.push({
          kind: defaultFuelKinds[k % defaultFuelKinds.length],
          x: Math.max(56, Math.min(this.width - 56, Math.round(c.x + Math.cos(ang) * dist))),
          y: Math.max(56, Math.min(this.height - 56, Math.round(c.y + Math.sin(ang) * dist))),
        });
      }
    }
    this.editorItems = battleItems;
    this.selectedEditorEntity = null;
    this.syncPrimaryLightSourceFromEditor();
    this.buildArenaFromEditor();
    this.pushHud(true);
  }

  public setEditorSandboxRules(nextRules: CustomSandboxRules) {
    const prevMode = this.editorSandboxRules.gameMode ?? 'survival';
    const prevBotCount = this.editorSandboxRules.battleBotCount ?? 3;
    const normalized = normalizeSandboxRules(nextRules, nextRules.scenario);
    this.editorSandboxRules = normalized;
    const nextMode = normalized.gameMode ?? 'survival';
    const scenarioChanged = normalized.scenario !== this.editorScenario;
    this.editorScenario = normalized.scenario;
    this.editorLightSourceKind = normalized.lightSourceKind;

    if (this.status !== 'EDITOR') {
      this.pushHud(true);
      return;
    }

    if (prevMode !== nextMode) {
      this.pushEditorUndoSnapshot();
      this.cameraX = 0;
      this.cameraY = 0;
      if (nextMode === 'battle') {
        this.generateBattleEditorMap(this.seedText || generateRandomSeed(), false);
        return;
      } else {
        this.resetArenaViewportDimensions();
        this.generateProceduralEditorMap(this.seedText || generateRandomSeed(), false);
        return;
      }
    }

    if (nextMode === 'battle') {
      if (scenarioChanged) {
        this.pushEditorUndoSnapshot();
        this.generateBattleEditorMap(this.seedText || generateRandomSeed(), false);
        return;
      }
      if ((normalized.battleBotCount ?? 3) !== prevBotCount) {
        this.pushEditorUndoSnapshot();
        this.syncBattleLightAndSpawnCount(this.getBattlePlayerTargetCount(normalized));
        this.pushHud(true);
        return;
      }
    } else if (scenarioChanged) {
      this.buildArenaFromEditor();
    }
    this.pushHud(true);
  }

  public setEditorScenario(scenario: EditorScenario, regenerateLayout = false) {
    if (this.status === 'EDITOR') {
      this.pushEditorUndoSnapshot();
    }
    this.editorScenario = scenario;
    this.editorLightSourceKind = scenario === 'graveyard' ? 'lamp_post' : 'campfire';
    const prevRules = this.editorSandboxRules;
    const nextDefaults = getDefaultSandboxRules(scenario);
    this.editorSandboxRules = {
      ...prevRules,
      scenario,
      lightSourceKind: this.editorLightSourceKind,
      endlessSurvival: scenario === 'graveyard' ? true : scenario === 'city' ? false : prevRules.endlessSurvival,
      spawnFromGraves: scenario === 'graveyard' ? true : scenario === 'city' ? false : prevRules.spawnFromGraves,
      spawnMatches: scenario === 'graveyard' ? true : nextDefaults.spawnMatches,
      spawnCharcoal: scenario === 'graveyard' || scenario === 'city' ? true : nextDefaults.spawnCharcoal,
      spawnHearts: scenario === 'graveyard' ? true : nextDefaults.spawnHearts,
      spawnBranches: scenario === 'forest' ? true : prevRules.spawnBranches,
      spawnTrunks: scenario === 'forest' ? true : prevRules.spawnTrunks,
      allowSnowstorm: scenario === 'city' ? true : prevRules.allowSnowstorm,
      allowRedImpala: scenario === 'city' ? true : prevRules.allowRedImpala,
    };
    if (this.editorSandboxRules.gameMode === 'battle') {
      this.generateBattleEditorMap(this.seedText || generateRandomSeed(), false);
      return;
    }
    if (regenerateLayout) {
      this.generateProceduralEditorMap(this.seedText || generateRandomSeed(), false);
    } else {
      if (scenario === 'city') {
        if (
          this.editorCityStatues.length === 0 ||
          this.editorSnowPatches.length === 0 ||
          this.editorCityBones.length === 0
        ) {
          const prevStatues = this.editorCityStatues;
          const prevSnow = this.editorSnowPatches;
          const prevBones = this.editorCityBones;
          this.initCityStatuesAndSnow(this.mapSeed || 303, 540, true);
          if (prevStatues.length > 0) this.editorCityStatues = prevStatues;
          if (prevSnow.length > 0) this.editorSnowPatches = prevSnow;
          if (prevBones.length > 0) this.editorCityBones = prevBones;
        }
      } else if (this.editorLightSources.length === 0) {
        this.editorLightSources = [
          {
            x: this.width / 2,
            y: this.height / 2,
            kind: scenario === 'graveyard' ? 'lamp_post' : 'campfire',
          },
        ];
      }
      this.syncPrimaryLightSourceFromEditor();
      this.buildArenaFromEditor();
      this.pushHud(true);
    }
  }

  public setEditorLightSourceKind(kind: LightSourceKind) {
    if (this.status === 'EDITOR') {
      this.pushEditorUndoSnapshot();
    }
    this.editorLightSourceKind = kind;
    if (this.editorLightSources.length > 0) {
      this.editorLightSources[0] = { ...this.editorLightSources[0], kind };
    }
    this.editorSandboxRules = {
      ...this.editorSandboxRules,
      lightSourceKind: kind,
    };
    this.pushHud(true);
  }

  private getTotalWoodpileFuel(): number {
    return this.matchWoodpiles.reduce((sum, w) => sum + w.fuel, 0);
  }

  public exportPresetLayout(): ArenaPresetLayout {
    return {
      campfire: { ...this.editorCampfire },
      lightSources: this.editorLightSources.map((ls) => ({ ...ls })),
      woodpiles: this.editorWoodpiles.map((w) => ({ ...w })),
      woodpile: this.editorWoodpiles[0] ? { ...this.editorWoodpiles[0] } : null,
      playerSpawns: this.editorPlayerSpawns.map((p) => ({ ...p })),
      zombieSpawns: this.editorZombieSpawns.map((z) => ({
        ...z,
        allowedKinds: z.allowedKinds ? [...z.allowedKinds] : undefined,
      })),
      gnawers: this.editorGnawers.map((g) => ({ ...g })),
      placedZombies: this.editorPlacedZombies.map((pz) => ({ ...pz })),
      obstacles: this.editorObstacles.map((o) => ({
        ...o,
        allowedKinds: o.allowedKinds ? [...o.allowedKinds] : undefined,
      })),
      items: this.editorItems.map((it) => ({ ...it })),
      weaponDrops: this.editorWeaponDrops.map((wd) => ({ ...wd })),
      mapSeed: this.mapSeed,
      seedText: this.seedText,
      arenaWidth: this.width,
      scenario: this.editorScenario,
      lightSourceKind: this.editorLightSourceKind,
      sandboxRules: structuredClone(this.editorSandboxRules),
      cityStatues: this.editorCityStatues.map((st) => ({ ...st })),
      snowPatches: this.editorSnowPatches.map((sp) => ({ ...sp })),
      cityBones: this.editorCityBones.map((b) => ({ ...b })),
      impalaSpawns: this.editorImpalaSpawns.map((imp) => ({ ...imp })),
      barrelSpawns: this.editorBarrelSpawns.map((bs) => ({ ...bs })),
      dlcStatues: this.editorDlcStatues.map((st) => ({ ...st })),
      dlcCabins: this.editorDlcCabins.map((c) => ({ ...c })),
    };
  }

  public loadPresetLayout(preset: ArenaPreset) {
    const l = preset.layout;
    const isExpandedBattlePreset =
      (l.sandboxRules?.gameMode === 'battle' && (!l.arenaWidth || l.arenaWidth >= BATTLE_ARENA_WIDTH)) ||
      (typeof l.arenaWidth === 'number' && l.arenaWidth > ARENA_WIDTH);
    if (isExpandedBattlePreset) {
      this.width = BATTLE_ARENA_WIDTH;
      this.height = BATTLE_ARENA_HEIGHT;
    } else {
      this.width = ARENA_WIDTH;
      this.height = ARENA_HEIGHT;
    }
    this.cameraX = 0;
    this.cameraY = 0;
    const scale = l.arenaWidth ? this.width / l.arenaWidth : 2;
    this.mapSeed = l.mapSeed || 1;
    this.seedText = l.seedText || String(this.mapSeed);
    this.activePresetId = preset.id;
    this.activeArenaName = preset.name;
    this.editorScenario = l.scenario ?? l.sandboxRules?.scenario ?? 'forest';
    this.editorLightSourceKind =
      l.lightSourceKind ??
      l.sandboxRules?.lightSourceKind ??
      (this.editorScenario === 'graveyard' ? 'lamp_post' : 'campfire');
    this.editorSandboxRules = normalizeSandboxRules(
      l.sandboxRules
        ? {
            ...l.sandboxRules,
            scenario: this.editorScenario,
            lightSourceKind: this.editorLightSourceKind,
          }
        : null,
      this.editorScenario
    );
    this.editorCampfire = { x: l.campfire.x * scale, y: l.campfire.y * scale };
    this.editorLightSources = Array.isArray(l.lightSources)
      ? l.lightSources.map((ls) => ({
          x: ls.x * scale,
          y: ls.y * scale,
          kind: ls.kind === 'lamp_post' ? 'lamp_post' : 'campfire',
        }))
      : this.editorScenario === 'city'
        ? []
        : [{ x: this.editorCampfire.x, y: this.editorCampfire.y, kind: this.editorLightSourceKind }];
    this.editorWoodpiles = Array.isArray(l.woodpiles)
      ? l.woodpiles.map((w) => ({ x: w.x * scale, y: w.y * scale }))
      : l.woodpile
        ? [{ x: l.woodpile.x * scale, y: l.woodpile.y * scale }]
        : [];
    this.editorPlayerSpawns =
      l.playerSpawns.length > 0
        ? l.playerSpawns.map((p) => ({ id: p.id, x: p.x * scale, y: p.y * scale }))
        : getCardinalSpawnsAround(this.editorCampfire.x, this.editorCampfire.y);
    this.editorZombieSpawns = (l.zombieSpawns || []).map((z) => {
      const validKinds = z.allowedKinds?.filter((k) => isValidEnemyKind(k));
      return {
        x: z.x * scale,
        y: z.y * scale,
        allowedKinds: validKinds && validKinds.length > 0 ? validKinds : undefined,
      };
    });
    this.editorGnawers = (l.gnawers || []).map((g) => ({ x: g.x * scale, y: g.y * scale }));
    this.editorPlacedZombies = (l.placedZombies || [])
      .filter((pz) => isValidEnemyKind(pz.kind))
      .map((pz) => ({
        kind: pz.kind,
        x: pz.x * scale,
        y: pz.y * scale,
      }));
    this.editorObstacles = (l.obstacles || []).map((o) => ({
      ...o,
      x: o.x * scale,
      y: o.y * scale,
      radius: o.radius * scale,
      halfW: typeof o.halfW === 'number' ? o.halfW * scale : undefined,
      halfH: typeof o.halfH === 'number' ? o.halfH * scale : undefined,
      allowedKinds: o.allowedKinds?.filter((k) => isValidEnemyKind(k)),
      chestMode:
        o.chestMode === 'empty' || o.chestMode === 'random' || o.chestMode === 'specific'
          ? o.chestMode
          : undefined,
      chestWeaponId:
        o.chestWeaponId && isValidWeaponId(o.chestWeaponId) ? o.chestWeaponId : undefined,
    }));
    this.editorItems = (l.items || []).map((it) => ({ ...it, x: it.x * scale, y: it.y * scale }));
    this.editorWeaponDrops = (l.weaponDrops || [])
      .filter((wd) => isValidWeaponId(wd.weaponId))
      .map((wd) => ({
        weaponId: wd.weaponId,
        x: wd.x * scale,
        y: wd.y * scale,
      }));
    if (l.cityStatues || l.snowPatches || l.cityBones) {
      this.editorCityStatues = (l.cityStatues || []).map((st) => ({
        x: st.x * scale,
        y: st.y * scale,
        lit: Boolean(st.lit),
        corner: st.corner ?? 'custom',
      }));
      this.editorSnowPatches = (l.snowPatches || []).map((sp) => ({
        x: sp.x * scale,
        y: sp.y * scale,
        rx: sp.rx * scale,
        ry: sp.ry * scale,
      }));
      this.editorCityBones = (l.cityBones || []).map((b) => ({
        x: b.x * scale,
        y: b.y * scale,
        variant: b.variant,
      }));
    } else if (this.editorScenario === 'city') {
      this.initCityStatuesAndSnow(this.mapSeed || 303, 540, true);
    } else {
      this.editorCityStatues = [];
      this.editorSnowPatches = [];
      this.editorCityBones = [];
    }
    this.editorImpalaSpawns = (l.impalaSpawns || []).map((imp) => ({
      y: Math.max(48, Math.min(this.height - 48, imp.y * scale)),
    }));
    this.editorBarrelSpawns = (l.barrelSpawns || []).map((bs) => ({
      x: Math.max(40, Math.min(this.width - 40, bs.x * scale)),
      y: Math.max(40, Math.min(this.height - 40, bs.y * scale)),
    }));
    this.editorDlcStatues = (l.dlcStatues || []).map((st, idx) => ({
      ...st,
      id: st.id ?? idx + 1,
      x: Math.max(40, Math.min(this.width - 40, st.x * scale)),
      y: Math.max(40, Math.min(this.height - 40, st.y * scale)),
      lightRadius: Math.round((st.lightRadius || 56) * scale),
    }));
    this.editorDlcCabins = (l.dlcCabins || []).map((c) => ({
      ...c,
      x: Math.max(64, Math.min(this.width - 64, c.x * scale)),
      y: Math.max(54, Math.min(this.height - 54, c.y * scale)),
      doorX: Math.max(64, Math.min(this.width - 64, c.doorX * scale)),
      doorY: Math.max(54, Math.min(this.height - 40, c.doorY * scale)),
      wallHalfW: Math.round((c.wallHalfW || 62) * scale),
      wallHalfH: Math.round((c.wallHalfH || 28) * scale),
    }));
    this.syncPrimaryLightSourceFromEditor();
    this.buildArenaFromEditor();
  }

  public startPresetMatch(preset: ArenaPreset, setup?: MatchSetupConfig) {
    this.loadPresetLayout(preset);
    this.startCustomMatch(setup ?? this.lastMatchSetup, preset.id, preset.name);
  }

  public generateProceduralEditorMap(customSeed?: string, recordUndo = true, forestStage = 1) {
    if (this.editorSandboxRules.gameMode === 'battle') {
      this.generateBattleEditorMap(customSeed, recordUndo);
      return;
    }
    if (recordUndo && this.status === 'EDITOR') {
      this.pushEditorUndoSnapshot();
    }
    this.activePresetId = null;
    const scenarioForArenaName = this.editorScenario;
    this.setActiveArenaName(() =>
      scenarioForArenaName === 'graveyard'
        ? tx('Cemitério Procedural', 'Procedural Graveyard')
        : scenarioForArenaName === 'city'
          ? tx('Cidade', 'City')
          : tx('Mapa Procedural', 'Procedural Map')
    );
    const cleanSeed = customSeed && customSeed.trim().length > 0 ? customSeed.trim() : generateRandomSeed();
    this.seedText = cleanSeed;
    this.mapSeed = hashSeedString(cleanSeed);

    const cx = this.width / 2;
    const cy = this.height / 2;
    const rng = createSeededRng(this.mapSeed);

    if (this.editorScenario === 'city') {
      this.initCityStatuesAndSnow(this.mapSeed, this.roundDurationSeconds || 540, true);
      const cityObs = this.generateCityObstacles(rng);
      this.editorCampfire = { x: this.width - 96, y: 88 };
      this.editorLightSources = [];
      this.editorWoodpiles = [];
      this.editorPlayerSpawns = [
        { id: 1, x: this.width - 148, y: 146 },
        { id: 2, x: this.width - 196, y: 122 },
        { id: 3, x: this.width - 122, y: 196 },
        { id: 4, x: this.width - 186, y: 176 },
      ];
      this.editorZombieSpawns = [
        { x: 64, y: 260 },
        { x: this.width - 64, y: 270 },
        { x: cx - 120, y: 40 },
        { x: cx + 120, y: this.height - 40 },
      ];
      this.editorGnawers = [];
      this.editorPlacedZombies = [];
      this.editorObstacles = cityObs;
      this.editorItems = [
        { kind: 'charcoal', x: cx - 90, y: cy - 30 },
        { kind: 'drop', x: cx + 70, y: cy + 40 },
        { kind: 'moto_part', x: cx - 20, y: cy + 55 },
      ];
      this.editorWeaponDrops = [];
      this.editorImpalaSpawns = [];
      this.editorBarrelSpawns = [];
      this.editorDlcStatues = [];
      this.editorDlcCabins = [];
      this.buildArenaFromEditor();
      this.pushHud(true);
      return;
    }

    this.editorCityStatues = [];
    this.editorSnowPatches = [];
    this.editorCityBones = [];
    this.editorImpalaSpawns = [];
    this.editorBarrelSpawns = [];
    this.editorDlcStatues = [];
    this.editorDlcCabins = [];
    this.cityStatues = [];
    this.citySnowPatches = [];
    this.cityBones = [];

    if (this.editorScenario === 'graveyard') {
      const graves: Obstacle[] = [];
      let colIdx = 0;
      for (let gx = 135; gx <= 825; gx += 115) {
        let rowIdx = 0;
        for (let gy = 92; gy <= 452; gy += 90) {
          if (Math.hypot(gx - cx, gy - cy) > 92) {
            const variant = (colIdx * 3 + rowIdx + Math.floor(rng() * 4)) % 4;
            const jx = Math.round((rng() - 0.5) * 14);
            const jy = Math.round((rng() - 0.5) * 10);
            const tx = gx + jx;
            const ty = gy + jy;
            if (!isPointOnGraveyardTrail(tx, ty, cx, cy, undefined, 22)) {
              graves.push({
                x: tx,
                y: ty,
                radius: 15,
                kind: 'tombstone',
                variant,
                shakeTimer: 0,
                isGraveSpawner: true,
              });
            }
          }
          rowIdx++;
        }
        colIdx++;
      }

      this.editorCampfire = { x: cx, y: cy };
      this.editorLightSources = [{ x: cx, y: cy, kind: 'lamp_post' }];
      this.editorWoodpiles = [];
      this.editorPlayerSpawns = getCardinalSpawnsAround(cx, cy);
      this.editorZombieSpawns = [];
      this.editorGnawers = [];
      this.editorPlacedZombies = [];
      this.editorObstacles = graves;
      this.editorItems = [
        { kind: 'match', x: cx - 58, y: cy - 35 },
        { kind: 'match', x: cx + 58, y: cy + 35 },
        { kind: 'charcoal', x: cx, y: cy - 75 },
      ];
      this.editorWeaponDrops = [];
      this.buildArenaFromEditor();
      this.pushHud(true);
      return;
    }

    const obs: Obstacle[] = [];

    const borderMargin = 32;
    const stepX = 64;
    const stepY = 64;

    for (let x = 56; x <= this.width - 56; x += stepX) {
      if (Math.abs(x - cx) > 68) {
        obs.push({
          x: x + Math.round((rng() - 0.5) * 12),
          y: borderMargin + Math.round((rng() - 0.5) * 6),
          radius: 18,
          kind: 'pine',
          variant: Math.floor(rng() * 100),
        });
        obs.push({
          x: x + Math.round((rng() - 0.5) * 12),
          y: this.height - borderMargin + Math.round((rng() - 0.5) * 6),
          radius: 18,
          kind: 'pine',
          variant: Math.floor(rng() * 100),
        });
      }
    }

    for (let y = 80; y <= this.height - 80; y += stepY) {
      if (Math.abs(y - cy) > 64) {
        obs.push({
          x: borderMargin + Math.round((rng() - 0.5) * 6),
          y: y + Math.round((rng() - 0.5) * 10),
          radius: 18,
          kind: 'pine',
          variant: Math.floor(rng() * 100),
        });
        obs.push({
          x: this.width - borderMargin + Math.round((rng() - 0.5) * 6),
          y: y + Math.round((rng() - 0.5) * 10),
          radius: 18,
          kind: 'pine',
          variant: Math.floor(rng() * 100),
        });
      }
    }

    const interiorSpecs: Array<{ kind: Obstacle['kind']; r: number }> =
      forestStage === 4
        ? [
            // Nível 4: Triplo da densidade de árvores (3 -> 9) e arbustos (3 -> 9)
            { kind: 'pine', r: 16 },
            { kind: 'pine', r: 16 },
            { kind: 'pine', r: 16 },
            { kind: 'pine', r: 16 },
            { kind: 'pine', r: 16 },
            { kind: 'pine', r: 16 },
            { kind: 'pine', r: 16 },
            { kind: 'pine', r: 16 },
            { kind: 'pine', r: 16 },
            { kind: 'rock', r: 14 },
            { kind: 'rock', r: 14 },
            { kind: 'rock', r: 14 },
            { kind: 'stump', r: 10 },
            { kind: 'stump', r: 10 },
            { kind: 'bush', r: 12 },
            { kind: 'bush', r: 12 },
            { kind: 'bush', r: 12 },
            { kind: 'bush', r: 12 },
            { kind: 'bush', r: 12 },
            { kind: 'bush', r: 12 },
            { kind: 'bush', r: 12 },
            { kind: 'bush', r: 12 },
            { kind: 'bush', r: 12 },
          ]
        : [
            { kind: 'pine', r: 16 },
            { kind: 'pine', r: 16 },
            { kind: 'pine', r: 16 },
            { kind: 'rock', r: 14 },
            { kind: 'rock', r: 14 },
            { kind: 'rock', r: 14 },
            { kind: 'stump', r: 10 },
            { kind: 'stump', r: 10 },
            { kind: 'bush', r: 12 },
            { kind: 'bush', r: 12 },
            { kind: 'bush', r: 12 },
          ];

    if (forestStage === 3) {
      // Nível 3: 4 troncos largos e compridos rodeando o jogador num quadrado com passagens largas nos 4 cantos
      obs.push(
        { x: cx, y: cy - 114, radius: 72, halfW: 72, halfH: 12, kind: 'fallen_trunk', variant: 0 },
        { x: cx, y: cy + 114, radius: 72, halfW: 72, halfH: 12, kind: 'fallen_trunk', variant: 1 },
        { x: cx - 122, y: cy, radius: 66, halfW: 12, halfH: 66, kind: 'fallen_trunk', variant: 2 },
        { x: cx + 122, y: cy, radius: 66, halfW: 12, halfH: 66, kind: 'fallen_trunk', variant: 3 }
      );
    } else if (forestStage === 6) {
      // Nível 6: Círculo de árvores ao redor do centro com 4 passagens livres formando uma cruz (+)
      const ringRadius = 132;
      const quadrantOffsetsDeg = [19, 36, 54, 71];
      for (let q = 0; q < 4; q++) {
        const baseDeg = q * 90;
        for (let k = 0; k < quadrantOffsetsDeg.length; k++) {
          const rad = ((baseDeg + quadrantOffsetsDeg[k]) * Math.PI) / 180;
          obs.push({
            x: Math.round(cx + Math.cos(rad) * ringRadius),
            y: Math.round(cy + Math.sin(rad) * ringRadius),
            radius: 16,
            kind: 'pine',
            variant: q * 4 + k,
          });
        }
      }
    }

    const edgePad = 72;
    const minCenterClear = forestStage === 3 || forestStage === 6 ? 174 : forestStage === 4 ? 104 : 116;
    const maxAttempts = forestStage === 4 ? 85 : 40;
    const minObstacleGapPad = forestStage === 4 ? 14 : 36;
    interiorSpecs.forEach((spec, idx) => {
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const px = edgePad + rng() * Math.max(40, this.width - edgePad * 2);
        const py = edgePad + rng() * Math.max(40, this.height - edgePad * 2);

        if (Math.hypot(px - cx, py - cy) < minCenterClear + spec.r) continue;
        if (
          forestStage === 6 &&
          Math.hypot(px - cx, py - cy) < 225 &&
          (Math.abs(px - cx) < 38 || Math.abs(py - cy) < 38)
        ) {
          continue;
        }

        const tooClose = obs.some((other) => {
          if (other.kind === 'fallen_trunk') {
            const hw = other.halfW ?? 72;
            const hh = other.halfH ?? 12;
            return (
              Math.abs(px - other.x) < hw + spec.r + 28 &&
              Math.abs(py - other.y) < hh + spec.r + 28
            );
          }
          const minGap = other.radius + spec.r + minObstacleGapPad;
          return Math.hypot(px - other.x, py - other.y) < minGap;
        });
        if (tooClose) continue;

        obs.push({
          x: Math.round(px),
          y: Math.round(py),
          radius: spec.r,
          kind: spec.kind,
          variant: idx + Math.floor(rng() * 10),
        });
        break;
      }
    });

    if (forestStage >= 4 && forestStage <= 6) {
      obs.push({
        x: cx - 44,
        y: cy - 36,
        radius: 13,
        kind: 'chest',
        variant: 0,
        chestMode: 'random',
      });
    }

    this.editorCampfire = { x: cx, y: cy };
    this.editorLightSources = [{ x: cx, y: cy, kind: 'campfire' }];
    this.editorWoodpiles = [{ x: cx + 54, y: cy - 48 }];
    this.editorPlayerSpawns = getCardinalSpawnsAround(cx, cy);
    this.editorZombieSpawns = [
      { x: 64, y: 64 },
      { x: this.width - 64, y: 64 },
      { x: 64, y: this.height - 64 },
      { x: this.width - 64, y: this.height - 64 },
    ];
    this.editorGnawers = [];
    this.editorPlacedZombies = [];
    this.editorObstacles = obs;

    const proceduralItems: Array<{ kind: DropKind; x: number; y: number }> = [];
    if (this.lastMatchSetup.itemGeneration) {
      const desiredItems: Array<{ kind: DropKind; minR: number; maxR: number }> = [];
      if (this.lastMatchSetup.spawnBranches) {
        desiredItems.push(
          { kind: 'branch', minR: 96, maxR: 184 },
          { kind: 'branch', minR: 108, maxR: 210 }
        );
      }
      if (this.lastMatchSetup.spawnTrunks) {
        desiredItems.push(
          { kind: 'trunk', minR: 210, maxR: 310 },
          { kind: 'trunk', minR: 220, maxR: 330 }
        );
      }
      if (this.lastMatchSetup.spawnEmbers) {
        desiredItems.push({ kind: 'ember', minR: 150, maxR: 240 });
      }
      for (const spec of desiredItems) {
        for (let attempt = 0; attempt < 25; attempt++) {
          const ang = rng() * Math.PI * 2;
          const dist = spec.minR + rng() * (spec.maxR - spec.minR);
          const ix = Math.max(56, Math.min(this.width - 56, Math.round(cx + Math.cos(ang) * dist)));
          const iy = Math.max(56, Math.min(this.height - 56, Math.round(cy + Math.sin(ang) * dist)));
          const blocked = obs.some((o) => Math.hypot(ix - o.x, iy - o.y) < o.radius + 16);
          if (!blocked) {
            proceduralItems.push({ kind: spec.kind, x: ix, y: iy });
            break;
          }
        }
      }
    }
    this.editorItems = proceduralItems;
    this.editorWeaponDrops = [];

    this.buildArenaFromEditor();
    this.pushHud(true);
  }

  public clearEditorMap() {
    this.pushEditorUndoSnapshot();
    this.activePresetId = null;
    this.setActiveArenaName(() => tx('Arena Personalizada', 'Custom Arena'));
    if (this.editorSandboxRules.gameMode === 'battle') {
      this.width = BATTLE_ARENA_WIDTH;
      this.height = BATTLE_ARENA_HEIGHT;
      const targetCount = this.getBattlePlayerTargetCount();
      const centers = this.getBattleQuadrantCenters().slice(0, targetCount);
      const lightKind: LightSourceKind =
        this.editorScenario === 'graveyard' ? 'lamp_post' : 'campfire';
      this.editorCampfire = { x: centers[0].x, y: centers[0].y };
      this.editorLightSources = centers.map((c) => ({ x: c.x, y: c.y, kind: lightKind }));
      this.editorPlayerSpawns = centers.map((c, idx) => ({
        id: idx + 1,
        x: c.x,
        y: Math.min(this.height - 44, c.y + 54),
      }));
    } else {
      const cx = this.width / 2;
      const cy = this.height / 2;
      this.editorCampfire = { x: cx, y: cy };
      this.editorLightSources =
        this.editorScenario === 'city'
          ? []
          : [
              {
                x: cx,
                y: cy,
                kind: this.editorScenario === 'graveyard' ? 'lamp_post' : 'campfire',
              },
            ];
      this.editorPlayerSpawns = getCardinalSpawnsAround(cx, cy);
    }
    this.editorWoodpiles = [];
    this.editorZombieSpawns = [];
    this.editorGnawers = [];
    this.editorPlacedZombies = [];
    this.editorObstacles = [];
    this.editorItems = [];
    this.editorWeaponDrops = [];
    this.editorCityStatues = [];
    this.editorSnowPatches = [];
    this.editorCityBones = [];
    this.editorImpalaSpawns = [];
    this.editorBarrelSpawns = [];
    this.editorDlcStatues = [];
    this.editorDlcCabins = [];
    this.selectedEditorEntity = null;
    this.syncPrimaryLightSourceFromEditor();
    this.buildArenaFromEditor();
    this.pushHud(true);
  }

  private isEditorEntityTypeRotatable(
    type: NonNullable<typeof this.draggedEntity>['type'] | undefined
  ): boolean {
    return (
      type === 'obstacle' ||
      type === 'snowPatch' ||
      type === 'cityBone' ||
      type === 'weaponDrop'
    );
  }

  private getEntityOrientation(
    type: NonNullable<typeof this.draggedEntity>['type'],
    index: number
  ): 'horizontal' | 'vertical' | null {
    if (type === 'obstacle') {
      const o = this.editorObstacles[index];
      if (!o) return null;
      if (o.kind === 'fallen_trunk') {
        return (o.halfH ?? 12) > (o.halfW ?? 72) ? 'vertical' : 'horizontal';
      }
      return Math.abs((o.angle ?? 0) % Math.PI) > 0.45 ? 'vertical' : 'horizontal';
    }
    if (type === 'snowPatch') {
      const sp = this.editorSnowPatches[index];
      if (!sp) return null;
      return sp.ry > sp.rx ? 'vertical' : 'horizontal';
    }
    if (type === 'cityBone') {
      const b = this.editorCityBones[index];
      if (!b) return null;
      return Math.abs((b.angle ?? 0) % Math.PI) > 0.45 ? 'vertical' : 'horizontal';
    }
    if (type === 'weaponDrop') {
      const wd = this.editorWeaponDrops[index];
      if (!wd) return null;
      return Math.abs((wd.angle ?? 0) % Math.PI) > 0.45 ? 'vertical' : 'horizontal';
    }
    return null;
  }

  private applyOrientationToEntity(
    type: NonNullable<typeof this.draggedEntity>['type'],
    index: number,
    orientation: 'horizontal' | 'vertical'
  ): boolean {
    const targetAngle = orientation === 'vertical' ? Math.PI / 2 : 0;
    if (type === 'obstacle') {
      const o = this.editorObstacles[index];
      if (!o) return false;
      this.pushEditorUndoSnapshot();
      if (o.kind === 'fallen_trunk') {
        const major = Math.max(o.halfW ?? 72, o.halfH ?? 12);
        const minor = Math.min(o.halfW ?? 72, o.halfH ?? 12);
        o.halfW = orientation === 'horizontal' ? major : minor;
        o.halfH = orientation === 'horizontal' ? minor : major;
        o.angle = targetAngle;
      } else {
        o.angle = targetAngle;
      }
      this.buildArenaFromEditor();
      return true;
    }
    if (type === 'snowPatch') {
      const sp = this.editorSnowPatches[index];
      if (!sp) return false;
      this.pushEditorUndoSnapshot();
      const major = Math.max(sp.rx, sp.ry);
      const minor = Math.min(sp.rx, sp.ry);
      sp.rx = orientation === 'horizontal' ? major : minor;
      sp.ry = orientation === 'horizontal' ? minor : major;
      this.buildArenaFromEditor();
      return true;
    }
    if (type === 'cityBone') {
      const b = this.editorCityBones[index];
      if (!b) return false;
      this.pushEditorUndoSnapshot();
      b.angle = targetAngle;
      this.buildArenaFromEditor();
      return true;
    }
    if (type === 'weaponDrop') {
      const wd = this.editorWeaponDrops[index];
      if (!wd) return false;
      this.pushEditorUndoSnapshot();
      wd.angle = targetAngle;
      return true;
    }
    return false;
  }

  public setEditorOrientation(dir: 'horizontal' | 'vertical') {
    this.editorOrientation = dir;
    if (
      this.status === 'EDITOR' &&
      this.selectedEditorEntity &&
      this.isEditorEntityTypeRotatable(this.selectedEditorEntity.type)
    ) {
      this.applyOrientationToEntity(
        this.selectedEditorEntity.type,
        this.selectedEditorEntity.index,
        dir
      );
    }
    this.pushHud(true);
  }

  public toggleEditorOrientation() {
    this.setEditorOrientation(this.editorOrientation === 'horizontal' ? 'vertical' : 'horizontal');
  }

  private isPointInEditorObstacle(o: Obstacle, x: number, y: number, pad = 12): boolean {
    if (
      o.kind === 'fallen_trunk' ||
      o.kind === 'camp_van' ||
      o.kind === 'camp_table' ||
      o.kind === 'dlc_cabin_wall' ||
      o.kind === 'dlc3_car'
    ) {
      const hw = (o.halfW ?? o.radius ?? 30) + pad;
      const hh = (o.halfH ?? 14) + pad;
      return Math.abs(x - o.x) <= hw && Math.abs(y - o.y) <= hh;
    }
    return Math.hypot(o.x - x, o.y - y) < o.radius + pad;
  }

  public addEditorEntity(tool: EditorTool, x: number, y: number) {
    if (tool === 'select') return;
    this.pushEditorUndoSnapshot();
    const nx = Math.max(36, Math.min(this.width - 36, Math.round(x)));
    const ny = Math.max(36, Math.min(this.height - 36, Math.round(y)));

    if (tool === 'campfire') {
      this.editorLightSources.push({ x: nx, y: ny, kind: 'campfire' });
      this.syncPrimaryLightSourceFromEditor();
      this.selectedEditorEntity = { type: 'campfire', index: this.editorLightSources.length - 1 };
    } else if (tool === 'lamp_post') {
      this.editorLightSources.push({ x: nx, y: ny, kind: 'lamp_post' });
      this.syncPrimaryLightSourceFromEditor();
      this.selectedEditorEntity = { type: 'campfire', index: this.editorLightSources.length - 1 };
    } else if (tool === 'woodpile') {
      this.editorWoodpiles.push({ x: nx, y: ny });
      this.selectedEditorEntity = { type: 'woodpile', index: this.editorWoodpiles.length - 1 };
    } else if (tool === 'player') {
      const nextId = this.editorPlayerSpawns.length + 1;
      if (nextId <= 4) {
        this.editorPlayerSpawns.push({ id: nextId, x: nx, y: ny });
        this.selectedEditorEntity = { type: 'player', index: this.editorPlayerSpawns.length - 1 };
      }
    } else if (tool === 'zombie_spawn') {
      this.editorZombieSpawns.push({
        x: nx,
        y: ny,
        allowedKinds:
          this.activeEditorSpawnKinds.length > 0 ? [...this.activeEditorSpawnKinds] : undefined,
      });
      this.selectedEditorEntity = { type: 'zombieSpawn', index: this.editorZombieSpawns.length - 1 };
    } else if (tool === 'grave_spawn') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 15,
        kind: 'tombstone',
        variant: this.getEditorToolVariant(tool),
        isGraveSpawner: true,
        allowedKinds:
          this.activeEditorSpawnKinds.length > 0 ? [...this.activeEditorSpawnKinds] : undefined,
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'tombstone') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 15,
        kind: 'tombstone',
        variant: this.getEditorToolVariant(tool),
        isGraveSpawner: false,
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'gnawer') {
      this.editorGnawers.push({ x: nx, y: ny });
      this.selectedEditorEntity = { type: 'gnawer', index: this.editorGnawers.length - 1 };
    } else if (tool === 'zombie_unit') {
      if (this.activeEditorZombieKind === 'gnawer') {
        this.editorGnawers.push({ x: nx, y: ny });
        this.selectedEditorEntity = { type: 'gnawer', index: this.editorGnawers.length - 1 };
      } else {
        this.editorPlacedZombies.push({ kind: this.activeEditorZombieKind, x: nx, y: ny });
        this.selectedEditorEntity = { type: 'placedZombie', index: this.editorPlacedZombies.length - 1 };
      }
    } else if (tool === 'pine') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 18,
        kind: 'pine',
        variant: this.getEditorToolVariant(tool),
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'rock') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 14,
        kind: 'rock',
        variant: this.getEditorToolVariant(tool),
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'stump') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 10,
        kind: 'stump',
        variant: this.getEditorToolVariant(tool),
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'bush') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 12,
        kind: 'bush',
        variant: this.getEditorToolVariant(tool),
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'barrel') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 12,
        kind: 'barrel',
        variant: Math.floor(Math.random() * 4),
        hp: 2,
        hitFlash: 0,
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'chest') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 13,
        kind: 'chest',
        variant: 0,
        chestMode: this.activeEditorChestMode,
        chestWeaponId:
          this.activeEditorChestMode === 'specific' ? this.activeEditorChestWeaponId : undefined,
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'barrel_spawn') {
      this.editorBarrelSpawns.push({ x: nx, y: ny });
      this.selectedEditorEntity = {
        type: 'barrelSpawn',
        index: this.editorBarrelSpawns.length - 1,
      };
    } else if (tool === 'fallen_trunk') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 72,
        halfW: 72,
        halfH: 12,
        kind: 'fallen_trunk',
        variant: Math.floor(Math.random() * 4),
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'city_statue') {
      const hasLit = this.editorCityStatues.some((s) => s.lit);
      this.editorCityStatues.push({
        x: nx,
        y: ny,
        lit: !hasLit,
        corner: 'custom',
      });
      this.syncPrimaryLightSourceFromEditor();
      this.selectedEditorEntity = { type: 'cityStatue', index: this.editorCityStatues.length - 1 };
    } else if (tool === 'snow_patch') {
      this.editorSnowPatches.push({
        x: nx,
        y: ny,
        rx: 58,
        ry: 34,
      });
      this.selectedEditorEntity = { type: 'snowPatch', index: this.editorSnowPatches.length - 1 };
    } else if (tool === 'city_bones') {
      this.editorCityBones.push({
        x: nx,
        y: ny,
        variant: Math.floor(Math.random() * 6),
      });
      this.selectedEditorEntity = { type: 'cityBone', index: this.editorCityBones.length - 1 };
    } else if (tool === 'car' || tool === 'car_wreck') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 22,
        kind: 'car',
        variant: this.getEditorToolVariant(tool),
        isWreck: tool === 'car_wreck',
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'moto' || tool === 'moto_wreck') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 13,
        kind: 'moto',
        variant: this.getEditorToolVariant(tool),
        isWreck: tool === 'moto_wreck',
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'snowman') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 14,
        kind: 'snowman',
        variant: this.getEditorToolVariant(tool),
        hp: 3,
        hitFlash: 0,
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'impala_spawn') {
      this.editorImpalaSpawns.push({ y: ny });
      this.selectedEditorEntity = { type: 'impalaSpawn', index: this.editorImpalaSpawns.length - 1 };
    } else if (tool === 'bone_fuel') {
      this.editorItems.push({ kind: 'drop', x: nx, y: ny });
      this.selectedEditorEntity = { type: 'item', index: this.editorItems.length - 1 };
    } else if (
      tool === 'branch' ||
      tool === 'trunk' ||
      tool === 'ember' ||
      tool === 'match' ||
      tool === 'charcoal' ||
      tool === 'moto_part' ||
      tool === 'heart'
    ) {
      this.editorItems.push({ kind: tool, x: nx, y: ny });
      this.selectedEditorEntity = { type: 'item', index: this.editorItems.length - 1 };
    } else if (tool === 'camp_van') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 30,
        halfW: 30,
        halfH: 15,
        kind: 'camp_van',
        variant: this.getEditorToolVariant(tool),
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'camp_tent') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 17,
        kind: 'camp_tent',
        variant: this.getEditorToolVariant(tool),
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'camp_table') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 20,
        halfW: 20,
        halfH: 10,
        kind: 'camp_table',
        variant: this.getEditorToolVariant(tool),
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'camp_cooler') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 10,
        kind: 'camp_cooler',
        variant: this.getEditorToolVariant(tool),
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'dlc3_car') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 34,
        halfW: 34,
        halfH: 15,
        kind: 'dlc3_car',
        variant: this.getEditorToolVariant(tool),
        angle: this.editorOrientation === 'vertical' ? Math.PI / 2 : 0,
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'dlc3_lamp') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 10,
        kind: 'dlc3_lamp',
        variant: this.getEditorToolVariant(tool),
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'dlc3_border_sign') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 22,
        halfW: 26,
        halfH: 10,
        kind: 'dlc3_border_sign',
        variant: 0,
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'dlc3_statue') {
      this.editorObstacles.push({
        x: nx,
        y: ny,
        radius: 16,
        halfW: 16,
        halfH: 11,
        kind: 'dlc3_statue',
        variant: 0,
      });
      this.selectedEditorEntity = { type: 'obstacle', index: this.editorObstacles.length - 1 };
    } else if (tool === 'dlc1_statue') {
      const nextId =
        this.editorDlcStatues.reduce((maxId, st) => Math.max(maxId, st.id), 0) + 1;
      this.editorDlcStatues.push({
        id: nextId,
        pose: 'pointing',
        x: nx,
        y: ny,
        lightRadius: 104,
        pointingAngle: -Math.PI / 2,
        lootHintKind: 'branch',
        lootRespawnTimer: 0,
      });
      this.selectedEditorEntity = { type: 'dlcStatue', index: this.editorDlcStatues.length - 1 };
    } else if (tool === 'dlc1_cabin') {
      const cabX = Math.max(66, Math.min(this.width - 66, nx));
      const cabY = Math.max(54, Math.min(this.height - 54, ny));
      const wallHalfW = 62;
      const wallHalfH = 28;
      this.editorDlcCabins.push({
        side: 'top',
        x: cabX,
        y: cabY,
        doorX: cabX,
        doorY: cabY + wallHalfH + 6,
        wallHalfW,
        wallHalfH,
        doorState: 'closed',
        doorOpenProgress: 0,
      });
      this.selectedEditorEntity = { type: 'dlcCabin', index: this.editorDlcCabins.length - 1 };
    } else if (tool === 'weapon_drop') {
      this.editorWeaponDrops.push({
        weaponId: this.activeEditorWeaponId,
        x: nx,
        y: ny,
      });
      this.selectedEditorEntity = { type: 'weaponDrop', index: this.editorWeaponDrops.length - 1 };
    }
    this.buildArenaFromEditor();
    this.pushHud(true);
  }

  public removeEditorEntityAt(x: number, y: number) {
    this.selectedEditorEntity = null;
    const dlcCabinIdx = this.editorDlcCabins.findIndex(
      (c) =>
        Math.abs(x - c.x) <= (c.wallHalfW || 62) + 14 &&
        Math.abs(y - c.y) <= (c.wallHalfH || 28) + 18
    );
    if (dlcCabinIdx >= 0) {
      this.pushEditorUndoSnapshot();
      this.editorDlcCabins.splice(dlcCabinIdx, 1);
      this.buildArenaFromEditor();
      this.pushHud(true);
      return;
    }
    const dlcStatueIdx = this.editorDlcStatues.findIndex(
      (st) => Math.hypot(st.x - x, st.y - y) < 36
    );
    if (dlcStatueIdx >= 0) {
      this.pushEditorUndoSnapshot();
      this.editorDlcStatues.splice(dlcStatueIdx, 1);
      this.buildArenaFromEditor();
      this.pushHud(true);
      return;
    }
    const statueIdx = this.editorCityStatues.findIndex((st) => Math.hypot(st.x - x, st.y - y) < 38);
    if (statueIdx >= 0) {
      this.pushEditorUndoSnapshot();
      this.editorCityStatues.splice(statueIdx, 1);
      this.syncPrimaryLightSourceFromEditor();
      this.buildArenaFromEditor();
      this.pushHud(true);
      return;
    }
    const lightIdx = this.editorLightSources.findIndex((ls) => Math.hypot(ls.x - x, ls.y - y) < 42);
    if (lightIdx >= 0) {
      this.pushEditorUndoSnapshot();
      this.editorLightSources.splice(lightIdx, 1);
      this.syncPrimaryLightSourceFromEditor();
      this.buildArenaFromEditor();
      this.pushHud(true);
      return;
    }
    const woodIdx = this.editorWoodpiles.findIndex((w) => Math.hypot(w.x - x, w.y - y) < 40);
    if (woodIdx >= 0) {
      this.pushEditorUndoSnapshot();
      this.editorWoodpiles.splice(woodIdx, 1);
      this.buildArenaFromEditor();
      this.pushHud(true);
      return;
    }
    const weaponIdx = this.editorWeaponDrops.findIndex((w) => Math.hypot(w.x - x, w.y - y) < 36);
    if (weaponIdx >= 0) {
      this.pushEditorUndoSnapshot();
      this.editorWeaponDrops.splice(weaponIdx, 1);
      this.pushHud(true);
      return;
    }
    const itemIdx = this.editorItems.findIndex((it) => Math.hypot(it.x - x, it.y - y) < 36);
    if (itemIdx >= 0) {
      this.pushEditorUndoSnapshot();
      this.editorItems.splice(itemIdx, 1);
      this.buildArenaFromEditor();
      this.pushHud(true);
      return;
    }
    const obsIdx = this.editorObstacles.findIndex((o) => this.isPointInEditorObstacle(o, x, y, 16));
    if (obsIdx >= 0) {
      this.pushEditorUndoSnapshot();
      this.editorObstacles.splice(obsIdx, 1);
      this.buildArenaFromEditor();
      this.pushHud(true);
      return;
    }
    const gnawerIdx = this.editorGnawers.findIndex((g) => Math.hypot(g.x - x, g.y - y) < 36);
    if (gnawerIdx >= 0) {
      this.pushEditorUndoSnapshot();
      this.editorGnawers.splice(gnawerIdx, 1);
      this.pushHud(true);
      return;
    }
    const placedZIdx = this.editorPlacedZombies.findIndex((pz) => Math.hypot(pz.x - x, pz.y - y) < 36);
    if (placedZIdx >= 0) {
      this.pushEditorUndoSnapshot();
      this.editorPlacedZombies.splice(placedZIdx, 1);
      this.pushHud(true);
      return;
    }
    const zSpawnIdx = this.editorZombieSpawns.findIndex((s) => Math.hypot(s.x - x, s.y - y) < 36);
    if (zSpawnIdx >= 0) {
      this.pushEditorUndoSnapshot();
      this.editorZombieSpawns.splice(zSpawnIdx, 1);
      this.pushHud(true);
      return;
    }
    if (this.editorPlayerSpawns.length > 1) {
      const pSpawnIdx = this.editorPlayerSpawns.findIndex((s) => Math.hypot(s.x - x, s.y - y) < 36);
      if (pSpawnIdx >= 0) {
        this.pushEditorUndoSnapshot();
        this.editorPlayerSpawns.splice(pSpawnIdx, 1);
        this.editorPlayerSpawns.forEach((p, idx) => (p.id = idx + 1));
        this.pushHud(true);
        return;
      }
    }
    const boneIdx = this.editorCityBones.findIndex((b) => Math.hypot(b.x - x, b.y - y) < 26);
    if (boneIdx >= 0) {
      this.pushEditorUndoSnapshot();
      this.editorCityBones.splice(boneIdx, 1);
      this.buildArenaFromEditor();
      this.pushHud(true);
      return;
    }
    const snowIdx = this.editorSnowPatches.findIndex((sp) => {
      const dx = (x - sp.x) / Math.max(1, sp.rx);
      const dy = (y - sp.y) / Math.max(1, sp.ry);
      return dx * dx + dy * dy <= 1.05;
    });
    if (snowIdx >= 0) {
      this.pushEditorUndoSnapshot();
      this.editorSnowPatches.splice(snowIdx, 1);
      this.buildArenaFromEditor();
      this.pushHud(true);
      return;
    }
    const impIdx = this.editorImpalaSpawns.findIndex((imp) => Math.abs(imp.y - y) < 22);
    if (impIdx >= 0) {
      this.pushEditorUndoSnapshot();
      this.editorImpalaSpawns.splice(impIdx, 1);
      this.pushHud(true);
      return;
    }
    const barrelSpawnIdx = this.editorBarrelSpawns.findIndex(
      (bs) => Math.hypot(bs.x - x, bs.y - y) < 28
    );
    if (barrelSpawnIdx >= 0) {
      this.pushEditorUndoSnapshot();
      this.editorBarrelSpawns.splice(barrelSpawnIdx, 1);
      this.pushHud(true);
    }
  }

  public tryPickEditorEntity(x: number, y: number): boolean {
    const startSnap = this.captureEditorSnapshot();
    const pick = (type: NonNullable<typeof this.draggedEntity>['type'], index: number) => {
      this.draggedEntity = { type, index };
      this.selectedEditorEntity = { type, index };
      const pickedOrient = this.getEntityOrientation(type, index);
      if (pickedOrient) {
        this.editorOrientation = pickedOrient;
      }
      this.pendingDragSnapshot = startSnap;
      this.dragDidMove = false;
      this.pushHud(true);
      return true;
    };

    for (let i = 0; i < this.editorDlcCabins.length; i++) {
      const c = this.editorDlcCabins[i];
      if (
        Math.abs(x - c.x) <= (c.wallHalfW || 62) + 12 &&
        Math.abs(y - c.y) <= (c.wallHalfH || 28) + 16
      ) {
        return pick('dlcCabin', i);
      }
    }
    for (let i = 0; i < this.editorDlcStatues.length; i++) {
      const st = this.editorDlcStatues[i];
      if (Math.hypot(st.x - x, st.y - y) < 36) {
        return pick('dlcStatue', i);
      }
    }
    for (let i = 0; i < this.editorCityStatues.length; i++) {
      const st = this.editorCityStatues[i];
      if (Math.hypot(st.x - x, st.y - y) < 40) {
        return pick('cityStatue', i);
      }
    }
    for (let i = 0; i < this.editorLightSources.length; i++) {
      const ls = this.editorLightSources[i];
      if (Math.hypot(ls.x - x, ls.y - y) < 44) {
        return pick('campfire', i);
      }
    }
    for (let i = 0; i < this.editorWoodpiles.length; i++) {
      const w = this.editorWoodpiles[i];
      if (Math.hypot(w.x - x, w.y - y) < 40) {
        return pick('woodpile', i);
      }
    }
    for (let i = 0; i < this.editorPlayerSpawns.length; i++) {
      const ps = this.editorPlayerSpawns[i];
      if (Math.hypot(ps.x - x, ps.y - y) < 36) {
        return pick('player', i);
      }
    }
    for (let i = 0; i < this.editorGnawers.length; i++) {
      const g = this.editorGnawers[i];
      if (Math.hypot(g.x - x, g.y - y) < 36) {
        return pick('gnawer', i);
      }
    }
    for (let i = 0; i < this.editorPlacedZombies.length; i++) {
      const pz = this.editorPlacedZombies[i];
      if (Math.hypot(pz.x - x, pz.y - y) < 36) {
        return pick('placedZombie', i);
      }
    }
    for (let i = 0; i < this.editorZombieSpawns.length; i++) {
      const zs = this.editorZombieSpawns[i];
      if (Math.hypot(zs.x - x, zs.y - y) < 36) {
        return pick('zombieSpawn', i);
      }
    }
    for (let i = 0; i < this.editorObstacles.length; i++) {
      const o = this.editorObstacles[i];
      if (this.isPointInEditorObstacle(o, x, y, 12)) {
        return pick('obstacle', i);
      }
    }
    for (let i = 0; i < this.editorWeaponDrops.length; i++) {
      const wd = this.editorWeaponDrops[i];
      if (Math.hypot(wd.x - x, wd.y - y) < 32) {
        return pick('weaponDrop', i);
      }
    }
    for (let i = 0; i < this.editorItems.length; i++) {
      const it = this.editorItems[i];
      if (Math.hypot(it.x - x, it.y - y) < 32) {
        return pick('item', i);
      }
    }
    for (let i = 0; i < this.editorCityBones.length; i++) {
      const b = this.editorCityBones[i];
      if (Math.hypot(b.x - x, b.y - y) < 24) {
        return pick('cityBone', i);
      }
    }
    for (let i = 0; i < this.editorSnowPatches.length; i++) {
      const sp = this.editorSnowPatches[i];
      const dx = (x - sp.x) / Math.max(1, sp.rx);
      const dy = (y - sp.y) / Math.max(1, sp.ry);
      if (dx * dx + dy * dy <= 1.0) {
        return pick('snowPatch', i);
      }
    }
    for (let i = 0; i < this.editorBarrelSpawns.length; i++) {
      const bs = this.editorBarrelSpawns[i];
      if (Math.hypot(bs.x - x, bs.y - y) < 28) {
        return pick('barrelSpawn', i);
      }
    }
    for (let i = 0; i < this.editorImpalaSpawns.length; i++) {
      const imp = this.editorImpalaSpawns[i];
      if (Math.abs(imp.y - y) < 20) {
        return pick('impalaSpawn', i);
      }
    }
    this.selectedEditorEntity = null;
    this.pushHud(true);
    return false;
  }

  public dragEditorEntity(x: number, y: number) {
    if (!this.draggedEntity) return;
    const nx = Math.max(40, Math.min(this.width - 40, Math.round(x)));
    const ny = Math.max(40, Math.min(this.height - 40, Math.round(y)));
    this.dragDidMove = true;

    if (this.draggedEntity.type === 'campfire') {
      const ls = this.editorLightSources[this.draggedEntity.index];
      if (ls) {
        ls.x = nx;
        ls.y = ny;
        this.syncPrimaryLightSourceFromEditor();
        const now = performance.now();
        if (now - this.lastCampfireBakeTime >= 28) {
          this.lastCampfireBakeTime = now;
          this.buildArenaFromEditor();
        }
      }
    } else if (this.draggedEntity.type === 'cityStatue') {
      const st = this.editorCityStatues[this.draggedEntity.index];
      if (st) {
        st.x = nx;
        st.y = ny;
        this.syncPrimaryLightSourceFromEditor();
        const now = performance.now();
        if (now - this.lastCampfireBakeTime >= 28) {
          this.lastCampfireBakeTime = now;
          this.buildArenaFromEditor();
        }
      }
    } else if (this.draggedEntity.type === 'snowPatch') {
      const sp = this.editorSnowPatches[this.draggedEntity.index];
      if (sp) {
        sp.x = nx;
        sp.y = ny;
        const now = performance.now();
        if (now - this.lastCampfireBakeTime >= 28) {
          this.lastCampfireBakeTime = now;
          this.buildArenaFromEditor();
        }
      }
    } else if (this.draggedEntity.type === 'cityBone') {
      const b = this.editorCityBones[this.draggedEntity.index];
      if (b) {
        b.x = nx;
        b.y = ny;
        const now = performance.now();
        if (now - this.lastCampfireBakeTime >= 28) {
          this.lastCampfireBakeTime = now;
          this.buildArenaFromEditor();
        }
      }
    } else if (this.draggedEntity.type === 'woodpile') {
      const w = this.editorWoodpiles[this.draggedEntity.index];
      if (w) {
        w.x = nx;
        w.y = ny;
      }
    } else if (this.draggedEntity.type === 'player') {
      const ps = this.editorPlayerSpawns[this.draggedEntity.index];
      if (ps) {
        ps.x = nx;
        ps.y = ny;
      }
    } else if (this.draggedEntity.type === 'gnawer') {
      const g = this.editorGnawers[this.draggedEntity.index];
      if (g) {
        g.x = nx;
        g.y = ny;
      }
    } else if (this.draggedEntity.type === 'placedZombie') {
      const pz = this.editorPlacedZombies[this.draggedEntity.index];
      if (pz) {
        pz.x = nx;
        pz.y = ny;
      }
    } else if (this.draggedEntity.type === 'zombieSpawn') {
      const zs = this.editorZombieSpawns[this.draggedEntity.index];
      if (zs) {
        zs.x = nx;
        zs.y = ny;
      }
    } else if (this.draggedEntity.type === 'obstacle') {
      const o = this.editorObstacles[this.draggedEntity.index];
      if (o) {
        o.x = nx;
        o.y = ny;
        this.buildArenaFromEditor();
      }
    } else if (this.draggedEntity.type === 'weaponDrop') {
      const wd = this.editorWeaponDrops[this.draggedEntity.index];
      if (wd) {
        wd.x = nx;
        wd.y = ny;
      }
    } else if (this.draggedEntity.type === 'item') {
      const it = this.editorItems[this.draggedEntity.index];
      if (it) {
        it.x = nx;
        it.y = ny;
      }
    } else if (this.draggedEntity.type === 'impalaSpawn') {
      const imp = this.editorImpalaSpawns[this.draggedEntity.index];
      if (imp) {
        imp.y = ny;
      }
    } else if (this.draggedEntity.type === 'barrelSpawn') {
      const bs = this.editorBarrelSpawns[this.draggedEntity.index];
      if (bs) {
        bs.x = nx;
        bs.y = ny;
      }
    } else if (this.draggedEntity.type === 'dlcStatue') {
      const st = this.editorDlcStatues[this.draggedEntity.index];
      if (st) {
        st.x = nx;
        st.y = ny;
        this.buildArenaFromEditor();
      }
    } else if (this.draggedEntity.type === 'dlcCabin') {
      const cab = this.editorDlcCabins[this.draggedEntity.index];
      if (cab) {
        const cx = Math.max(66, Math.min(this.width - 66, nx));
        const cy = Math.max(54, Math.min(this.height - 54, ny));
        cab.x = cx;
        cab.y = cy;
        cab.doorX = cx;
        cab.doorY = cy + (cab.wallHalfH || 28) + 6;
        this.buildArenaFromEditor();
      }
    }
  }

  public releaseEditorEntity() {
    if (
      this.draggedEntity?.type === 'campfire' ||
      this.draggedEntity?.type === 'cityStatue' ||
      this.draggedEntity?.type === 'snowPatch' ||
      this.draggedEntity?.type === 'cityBone' ||
      this.draggedEntity?.type === 'dlcStatue' ||
      this.draggedEntity?.type === 'dlcCabin'
    ) {
      this.buildArenaFromEditor();
    }
    if (this.dragDidMove && this.pendingDragSnapshot) {
      this.pushEditorUndoSnapshot(this.pendingDragSnapshot);
      this.pushHud(true);
    }
    this.draggedEntity = null;
    this.pendingDragSnapshot = null;
    this.dragDidMove = false;
  }

  public setEditorZombieSpawnKinds(index: number, allowedKinds?: EnemyKind[]) {
    const node = this.editorZombieSpawns[index];
    if (!node) return;
    this.pushEditorUndoSnapshot();
    node.allowedKinds = allowedKinds && allowedKinds.length > 0 ? [...allowedKinds] : undefined;
    this.pushHud(true);
  }

  public addEditorPlacedZombie(kind: EnemyKind, x: number, y: number) {
    this.pushEditorUndoSnapshot();
    const nx = Math.max(36, Math.min(this.width - 36, Math.round(x)));
    const ny = Math.max(36, Math.min(this.height - 36, Math.round(y)));
    if (kind === 'gnawer') {
      this.editorGnawers.push({ x: nx, y: ny });
    } else {
      this.editorPlacedZombies.push({ kind, x: nx, y: ny });
    }
    this.pushHud(true);
  }

  public canStartCustomGame(): { valid: boolean; error?: string } {
    if (this.editorLightSources.length + this.editorCityStatues.length === 0) {
      return {
        valid: false,
        error: tx(
          'O nível precisa ter pelo menos 1 fogueira, poste ou estátua!',
          'The level needs at least 1 campfire, lamp post, or statue!'
        ),
      };
    }
    if (this.editorPlayerSpawns.length === 0) {
      return {
        valid: false,
        error: tx(
          'O nível precisa ter pelo menos 1 posição de jogador!',
          'The level needs at least 1 player spawn position!'
        ),
      };
    }
    if (this.editorSandboxRules.gameMode === 'battle') {
      return { valid: true };
    }
    const hasGraveSpawners = this.editorObstacles.some(
      (o) => o.kind === 'tombstone' && (o.isGraveSpawner || this.editorSandboxRules.spawnFromGraves)
    );
    const hasZombies =
      this.editorZombieSpawns.length > 0 ||
      hasGraveSpawners ||
      this.editorPlacedZombies.length > 0 ||
      this.editorGnawers.length > 0 ||
      this.editorSandboxRules.spawnFromEdges;
    if (!hasZombies) {
      return {
        valid: false,
        error: tx(
          'Adicione Spawn de Zumbi, Spawn de Cova, Zumbi ou habilite Spawn nas Bordas!',
          'Add a Zombie Spawn, Grave Spawn, Zombie, or enable Edge Spawning!'
        ),
      };
    }
    return { valid: true };
  }

  private getCityStatueMaxSeconds(durationSeconds = this.roundDurationSeconds, cityStage = 1): number {
    const isEndless =
      this.activeMatchMode === 'custom' && this.activeSandboxRules.endlessSurvival;
    if (isEndless) return 180;
    if (cityStage === 6) {
      // Nível 6 possui apenas 1 estátua para a noite inteira
      return Math.max(60, durationSeconds || 540);
    }
    return Math.max(45, (durationSeconds || 540) / 3);
  }

  private isCityScenario(): boolean {
    return (
      this.activeMatchMode === 'city' ||
      (this.activeMatchMode === 'custom' && this.activeSandboxRules.scenario === 'city')
    );
  }

  private initCityStatuesAndSnow(
    seed: number,
    durationSeconds: number,
    syncEditor = false,
    cityStage = 1
  ) {
    const maxSec = this.getCityStatueMaxSeconds(durationSeconds, cityStage);
    const rng = createSeededRng(seed + 911);
    let statues: CityStatueState[];

    if (cityStage === 6) {
      // Nível 6: apenas 1 estátua no mapa e começa apagada
      statues = [
        {
          id: 1,
          corner: 'tr',
          x: this.width - 96,
          y: 88,
          lit: false,
          lightFuel: 0,
          remainingSeconds: maxSec,
          maxSeconds: maxSec,
          igniteProgress: 0,
          bounceTimer: 0,
          destroyed: false,
        },
      ];
    } else {
      statues = [
        { id: 1, corner: 'tl', x: 96, y: 88, lit: false, lightFuel: 0, remainingSeconds: maxSec, maxSeconds: maxSec, igniteProgress: 0, bounceTimer: 0, destroyed: false },
        { id: 2, corner: 'tr', x: this.width - 96, y: 88, lit: true, lightFuel: 100, remainingSeconds: maxSec, maxSeconds: maxSec, igniteProgress: 0, bounceTimer: 0, destroyed: false },
        { id: 3, corner: 'bl', x: 96, y: this.height - 88, lit: false, lightFuel: 0, remainingSeconds: maxSec, maxSeconds: maxSec, igniteProgress: 0, bounceTimer: 0, destroyed: false },
        { id: 4, corner: 'br', x: this.width - 96, y: this.height - 88, lit: false, lightFuel: 0, remainingSeconds: maxSec, maxSeconds: maxSec, igniteProgress: 0, bounceTimer: 0, destroyed: false },
      ];
      if (cityStage === 5) {
        // Nível 5: começa com 1 estátua já quebrada (mantendo a inicial acesa intacta)
        const unlitIndices = [0, 2, 3];
        const brokenIdx = unlitIndices[Math.floor(rng() * unlitIndices.length)] ?? 3;
        statues[brokenIdx] = {
          ...statues[brokenIdx],
          lit: false,
          lightFuel: 0,
          remainingSeconds: 0,
          destroyed: true,
        };
      }
    }

    const patches: CitySnowPatch[] = [];
    if (cityStage !== 1) {
      const candidateCenters = [
        { x: 250, y: 175, rx: 58, ry: 34 },
        { x: 485, y: 265, rx: 72, ry: 42 },
        { x: 690, y: 195, rx: 56, ry: 32 },
        { x: 330, y: 365, rx: 64, ry: 36 },
        { x: 640, y: 375, rx: 66, ry: 34 },
        { x: 475, y: 58, rx: 60, ry: 22 },
        { x: 510, y: 484, rx: 62, ry: 22 },
      ];
      for (const c of candidateCenters) {
        patches.push({
          x: Math.round(c.x + (rng() - 0.5) * 34),
          y: Math.round(c.y + (rng() - 0.5) * 18),
          rx: Math.round(c.rx + (rng() - 0.5) * 10),
          ry: Math.round(c.ry + (rng() - 0.5) * 6),
        });
      }
    }
    const bones: CityBoneDecal[] = [];
    for (let i = 0; i < 24; i++) {
      const bx = Math.round(48 + rng() * (this.width - 96));
      const by = Math.round(36 + rng() * (this.height - 72));
      if (statues.some((st) => Math.hypot(st.x - bx, st.y - by) < 48)) continue;
      bones.push({ x: bx, y: by, variant: i });
    }
    this.cityStatues = statues;
    this.citySnowPatches = patches;
    this.cityBones = bones;
    if (syncEditor) {
      this.editorCityStatues = statues.map((st) => ({
        x: st.x,
        y: st.y,
        lit: st.lit,
        corner: st.corner,
      }));
      this.editorSnowPatches = patches.map((sp) => ({ ...sp }));
      this.editorCityBones = bones.map((b) => ({ ...b }));
    }
  }

  private generateCityObstacles(rng: () => number): Obstacle[] {
    const obs: Obstacle[] = [];
    const statues = [
      { x: 96, y: 88 },
      { x: this.width - 96, y: 88 },
      { x: 96, y: this.height - 88 },
      { x: this.width - 96, y: this.height - 88 },
    ];
    const isClear = (px: number, py: number, r: number) => {
      // Keep corner statues and top-right player start area open
      if (statues.some((st) => Math.hypot(px - st.x, py - st.y) < 112 + r)) return false;
      if (Math.hypot(px - (this.width - 170), py - 155) < 76 + r) return false;
      return !obs.some((o) => Math.hypot(px - o.x, py - o.y) < o.radius + r + 52);
    };

    const impalaCenterY = Math.round(this.height / 2);
    const impalaSafeHalfBand = 62;
    const isInsideImpalaSafeLane = (py: number, halfHeight: number) =>
      Math.abs(py - impalaCenterY) < impalaSafeHalfBand + halfHeight;

    // Cars are strictly placed on the upper and lower lanes so the Impala passes freely down the center
    const upperLaneY = impalaCenterY - 114;
    const lowerLaneY = impalaCenterY + 114;
    const dlc3CarSlots = [
      { x: 260, y: upperLaneY },
      { x: 410, y: upperLaneY - 16 },
      { x: 575, y: upperLaneY },
      { x: 730, y: upperLaneY - 8 },
      { x: 225, y: lowerLaneY - 4 },
      { x: 375, y: lowerLaneY + 10 },
      { x: 525, y: lowerLaneY },
      { x: 685, y: lowerLaneY - 8 },
      { x: 775, y: lowerLaneY + 12 },
    ];
    for (let i = 0; i < dlc3CarSlots.length; i++) {
      const slot = dlc3CarSlots[i];
      const px = Math.round(slot.x + (rng() - 0.5) * 28);
      let py = Math.round(slot.y + (rng() - 0.5) * 18);
      // Guarantee car bounds never encroach on the central Impala corridor
      if (isInsideImpalaSafeLane(py, 16)) {
        py =
          py < impalaCenterY
            ? Math.max(122, impalaCenterY - impalaSafeHalfBand - 18)
            : Math.min(this.height - 122, impalaCenterY + impalaSafeHalfBand + 18);
      }
      if (!isInsideImpalaSafeLane(py, 15) && isClear(px, py, 24)) {
        obs.push({
          x: px,
          y: py,
          radius: 22,
          halfW: 34,
          halfH: 15,
          kind: 'dlc3_car',
          variant: (i + Math.floor(rng() * 6)) % 6,
          angle: 0,
        });
      }
    }

    // Destructible snowmen (kept outside the central Impala lane)
    const snowmanSlots = [
      { x: 265, y: 66 },
      { x: 560, y: 64 },
      { x: 280, y: 472 },
      { x: 625, y: 472 },
      { x: 455, y: 70 },
    ];
    for (let i = 0; i < snowmanSlots.length; i++) {
      const slot = snowmanSlots[i];
      const px = Math.round(slot.x + (rng() - 0.5) * 24);
      const py = Math.round(slot.y + (rng() - 0.5) * 14);
      if (!isInsideImpalaSafeLane(py, 14) && isClear(px, py, 14)) {
        obs.push({
          x: px,
          y: py,
          radius: 14,
          kind: 'snowman',
          variant: i,
          hp: 3,
          hitFlash: 0,
        });
      }
    }

    return obs;
  }

  private buildArenaFromEditor() {
    this.obstacles = this.editorObstacles.map((o) => ({
      ...o,
      hp: o.kind === 'snowman' ? (o.hp ?? 3) : o.kind === 'barrel' ? (o.hp ?? 2) : o.hp,
      chopProgress: 0,
      shakeTimer: 0,
    }));
    this.lanObstacleRev += 1;
    const activeScenario: EditorScenario =
      this.status === 'PLAYING' || this.status === 'PAUSED'
        ? this.activeMatchMode === 'graveyard'
          ? 'graveyard'
          : this.activeMatchMode === 'city'
            ? 'city'
            : this.activeMatchMode === 'custom'
              ? this.activeSandboxRules.scenario
              : 'forest'
        : this.editorScenario;

    if (this.status === 'EDITOR' || this.status === 'TITLE') {
      const maxSec = this.getCityStatueMaxSeconds(this.roundDurationSeconds || 540);
      this.cityStatues = this.editorCityStatues.map((st, idx) => ({
        id: idx + 1,
        corner: st.corner,
        x: st.x,
        y: st.y,
        lit: st.lit,
        lightFuel: st.lit ? 100 : 0,
        remainingSeconds: maxSec,
        maxSeconds: maxSec,
        igniteProgress: 0,
        bounceTimer: 0,
        destroyed: false,
      }));
      this.citySnowPatches = this.editorSnowPatches.map((sp) => ({ ...sp }));
      this.cityBones = this.editorCityBones.map((b) => ({ ...b }));
    }

    if (
      this.status === 'EDITOR' ||
      this.status === 'TITLE' ||
      this.activeMatchMode === 'custom'
    ) {
      this.dlc1Statues = this.editorDlcStatues.map((st) => ({ ...st }));
      this.customDlcCabins = this.editorDlcCabins.map((c) => ({ ...c }));
    }

    const useEditorLights =
      this.status === 'EDITOR' ||
      this.status === 'TITLE' ||
      this.activeMatchMode === 'custom';
    const primaryX =
      useEditorLights && this.editorLightSources.length > 0
        ? this.editorLightSources[0].x
        : this.editorCampfire.x;
    const primaryY =
      useEditorLights && this.editorLightSources.length > 0
        ? this.editorLightSources[0].y
        : this.editorCampfire.y;
    const extraCampfires =
      useEditorLights && this.editorLightSources.length > 1
        ? this.editorLightSources.slice(1).map((ls) => ({ x: ls.x, y: ls.y }))
        : undefined;

    this.groundCanvas =
      activeScenario === 'graveyard'
        ? buildGraveyardGroundCanvas(
            this.width,
            this.height,
            this.obstacles,
            primaryX,
            primaryY,
            extraCampfires
          )
        : activeScenario === 'city'
          ? buildCityGroundCanvas(
              this.width,
              this.height,
              this.obstacles,
              this.citySnowPatches,
              this.cityStatues,
              this.mapSeed || 303,
              this.cityBones
            )
          : buildGroundCanvas(
              this.width,
              this.height,
              this.obstacles,
              this.mapSeed,
              primaryX,
              primaryY,
              extraCampfires
            );
  }

  private isDlc1Active(): boolean {
    return this.activeDlcId === 'pines_2_dlc_1';
  }

  private isDlc2Active(): boolean {
    return this.activeDlcId === 'pines_2_dlc_2';
  }

  private isDlc3Active(): boolean {
    return this.activeDlcId === 'pines_2_dlc_3';
  }

  private isDlc2PlayerBoarded(playerId: number): boolean {
    return Boolean(
      this.isDlc2Active() &&
        this.dlc2State &&
        this.dlc2State.boardedPlayerIds.includes(playerId)
    );
  }

  private resetDlcAndCutsceneState(clearDlcId = true) {
    this.activeCutscene = null;
    this.cutsceneLetterbox = 0;
    this.cutsceneFadeAlpha = 0;
    this.cutsceneCameraZoom = 1;
    this.cutsceneFocusX = null;
    this.cutsceneFocusY = null;
    this.dlc1FinaleDirector = null;
    this.dlc1EpilogueBlackoutTimer = 0;
    this.dlc2CutsceneDirector = null;
    this.dlc2CutsceneOnComplete = null;
    this.dlc2CutsceneSkippable = true;
    this.dlc3CutsceneDirector = null;
    this.dlc3CutsceneOnComplete = null;
    this.dlc3CutsceneSkippable = true;
    this.dlc3BreathGaspCooldown = 0;
    this.dlc3BorderTriggered = false;
    this.dlc3EndTriggered = false;
    this.dlc3Transition = null;
    this.isStandaloneCutscenePlayback = false;
    soundEngine.setDlcFinaleMusicActive(false);
    soundEngine.stopDlcTvRadio();
    soundEngine.silenceAllForCutscene(false);
    if (clearDlcId) {
      this.activeDlcId = null;
      this.dlcRuntime = null;
      this.dlc1Statues = [];
      this.dlc1CabinExterior = null;
      this.customDlcCabins = [];
      this.dlc1DoorAlertTimer = 0;
      this.dlc1CompletedAct1 = false;
      this.dlc1PoseLootRespawnTimer = 28.0;
      this.dlc1Act3GraceTimer = 0;
      this.dlc1Act3MinHoldTimer = 0;
      this.dlc1ChannelSoundCooldown = 0;
      this.lanClientDlc1State = null;
      this.dlc2State = null;
      this.dlc3State = null;
      this.dlc3GroundChunks = [];
      this.dlc3Checkpoint = null;
    }
  }

  private getActiveDlc1Scaffold(): Dlc1Ato23ScaffoldState | null {
    if (!this.isDlc1Active()) return null;
    if (this.lanRole === 'client') {
      return this.lanClientDlc1State?.ato23Scaffold ?? null;
    }
    return this.dlcRuntime?.ato23Scaffold ?? null;
  }

  private getActiveDlc1Phase(): Dlc1Phase {
    if (this.lanRole === 'client' && this.lanClientDlc1State) {
      return this.lanClientDlc1State.phase;
    }
    return ((this.dlcRuntime?.phase as Dlc1Phase) || 'act1_camp');
  }

  private isDlc1CabinInteriorPhase(): boolean {
    if (!this.isDlc1Active()) return false;
    const ph = this.getActiveDlc1Phase();
    return ph === 'act2_cabin' || ph === 'act3_breach';
  }

  private isPlayerChannelingDlc1(playerId: number): boolean {
    if (!this.isDlc1CabinInteriorPhase()) return false;
    const scaffold = this.getActiveDlc1Scaffold();
    return Boolean(scaffold?.channelByPlayerId?.[playerId]);
  }

  public isCutsceneInputLocked(): boolean {
    return Boolean(
      this.activeCutscene?.seq.lockPlayerInput ||
        this.dlc2CutsceneDirector ||
        this.dlc3CutsceneDirector
    );
  }

  public isSkippableCutsceneActive(): boolean {
    if (this.dlc3CutsceneDirector) {
      if (!this.isStandaloneCutscenePlayback && this.dlc3CutsceneDirector.isSilenceBlackoutActive()) {
        return false;
      }
      return this.dlc3CutsceneSkippable;
    }
    if (this.dlc2CutsceneDirector) {
      if (!this.isStandaloneCutscenePlayback && this.dlc2CutsceneDirector.isSilenceBlackoutActive()) {
        return false;
      }
      return this.dlc2CutsceneSkippable;
    }
    return Boolean(this.activeCutscene?.seq.skippable);
  }

  public startCutscene(seq: DlcCutsceneSequence, onComplete?: () => void) {
    this.activeCutscene = {
      seq,
      elapsed: 0,
      triggeredEventIndices: new Set<number>(),
      onComplete,
    };
    if (this.dlcRuntime && !this.dlcRuntime.triggeredCutscenes.includes(seq.id)) {
      this.dlcRuntime.triggeredCutscenes.push(seq.id);
    }
    if (seq.lockPlayerInput) {
      this.clearInputs();
    }
    const sample = evaluateCutsceneAt(seq, 0);
    this.cutsceneLetterbox = sample.letterboxProgress;
    this.cutsceneFadeAlpha = sample.fadeAlpha;
    this.cutsceneCameraZoom = sample.cameraZoom;
    this.cutsceneFocusX = sample.cameraX ?? null;
    this.cutsceneFocusY = sample.cameraY ?? null;
    this.pushHud(true);
  }

  public skipActiveCutscene() {
    if (this.dlc3CutsceneDirector) {
      if (!this.dlc3CutsceneSkippable) return;
      if (!this.isStandaloneCutscenePlayback && this.dlc3CutsceneDirector.isSilenceBlackoutActive()) {
        return;
      }
      if (this.dlc3CutsceneDirector.elapsed < 0.3) return;
      const cb = this.dlc3CutsceneOnComplete;
      this.dlc3CutsceneDirector = null;
      this.dlc3CutsceneOnComplete = null;
      soundEngine.silenceAllForCutscene(false);
      cb?.();
      this.pushHud(true);
      return;
    }
    if (this.dlc2CutsceneDirector) {
      if (!this.dlc2CutsceneSkippable) return;
      if (!this.isStandaloneCutscenePlayback && this.dlc2CutsceneDirector.isSilenceBlackoutActive()) {
        return;
      }
      if (this.dlc2CutsceneDirector.elapsed < 0.3) return;
      const cb = this.dlc2CutsceneOnComplete;
      this.dlc2CutsceneDirector = null;
      this.dlc2CutsceneOnComplete = null;
      soundEngine.silenceAllForCutscene(false);
      cb?.();
      this.pushHud(true);
      return;
    }
    if (!this.activeCutscene || !this.activeCutscene.seq.skippable) return;
    if (
      !this.isStandaloneCutscenePlayback &&
      this.isDlc1Active() &&
      this.getActiveDlc1Phase() === 'epilogue' &&
      this.dlc1EpilogueBlackoutTimer < 4.2
    ) {
      return;
    }
    const minSkipElapsed =
      this.activeCutscene.seq.id === 'dlc1_act3_dawn_epilogue' ? 1.5 : 0.3;
    if (this.activeCutscene.elapsed < minSkipElapsed) return;
    const cb = this.activeCutscene.onComplete;
    this.resetDlcAndCutsceneState(false);
    cb?.();
    this.pushHud(true);
  }

  private triggerDlcCutsceneEvent(ev: DlcCutsceneEvent) {
    if (ev.kind === 'shake') {
      this.screenShake = Math.max(this.screenShake, ev.shakeStrength ?? 8);
      return;
    }
    if (ev.kind === 'light_pulse') {
      const px = ev.x ?? this.dlc1CabinExterior?.doorX ?? this.editorCampfire.x;
      const py = ev.y ?? this.dlc1CabinExterior?.doorY ?? this.editorCampfire.y;
      this.lightPulses.push({
        x: px,
        y: py,
        radius: 16,
        maxRadius: 210,
        life: 0.55,
        maxLife: 0.55,
      });
      return;
    }
    if (ev.kind === 'sound' && ev.soundMethod) {
      const fn = (soundEngine as unknown as Record<string, unknown>)[ev.soundMethod];
      if (typeof fn === 'function') {
        (fn as () => void).call(soundEngine);
      }
      return;
    }
    if (ev.kind === 'custom' && ev.key && this.dlcRuntime) {
      this.dlcRuntime.flags[ev.key] = true;
    }
  }

  private updateCutscene(dt: number) {
    if (!this.activeCutscene) return;
    const active = this.activeCutscene;
    active.elapsed += dt;
    const events = active.seq.events ?? [];
    for (let idx = 0; idx < events.length; idx++) {
      if (!active.triggeredEventIndices.has(idx) && active.elapsed >= events[idx].atSeconds) {
        active.triggeredEventIndices.add(idx);
        this.triggerDlcCutsceneEvent(events[idx]);
      }
    }
    const sample = evaluateCutsceneAt(active.seq, active.elapsed);
    this.cutsceneLetterbox = sample.letterboxProgress;
    this.cutsceneFadeAlpha = sample.fadeAlpha;
    this.cutsceneCameraZoom = sample.cameraZoom;
    this.cutsceneFocusX = sample.cameraX ?? this.cutsceneFocusX;
    this.cutsceneFocusY = sample.cameraY ?? this.cutsceneFocusY;
    if (active.elapsed >= active.seq.duration) {
      const cb = active.onComplete;
      this.resetDlcAndCutsceneState(false);
      cb?.();
      this.pushHud(true);
    }
  }

  private spawnDlc1StatueHintItem(st: Dlc1StatueState) {
    const ang = this.matchRng() * Math.PI * 2;
    const dist = 34 + this.matchRng() * 14;
    const ix = Math.max(48, Math.min(this.width - 48, st.x + Math.cos(ang) * dist));
    const iy = Math.max(52, Math.min(this.height - 48, st.y + Math.sin(ang) * dist));
    const kind: DropKind =
      st.pose === 'couple_fire' || st.pose === 'van_sitter'
        ? 'ember'
        : st.pose === 'lantern_man' || st.pose === 'can_holder'
          ? 'heart'
          : this.matchRng() < 0.5
            ? 'ember'
            : 'heart';
    this.items.push({
      id: this.nextEntityId++,
      x: ix,
      y: iy,
      kind,
      bobPhase: this.matchRng() * Math.PI * 2,
      life: 160,
    });
  }

  private updateDlcGameplay(dt: number) {
    if (!this.activeDlcId || !this.dlcRuntime) return;
    this.dlcRuntime.phaseTimer += dt;
    if (this.lanRole === 'client') return;
    if (this.isDlc2Active()) {
      this.updateDlc2RoadTrip(dt);
      return;
    }
    if (this.isDlc3Active()) {
      this.updateDlc3Corridor(dt);
      return;
    }
    if (this.activeDlcId !== 'pines_2_dlc_1') return;

    if (this.dlc1DoorAlertTimer > 0) {
      this.dlc1DoorAlertTimer = Math.max(0, this.dlc1DoorAlertTimer - dt);
    }

    const phase = (this.dlcRuntime.phase as Dlc1Phase) || 'act1_camp';

    // Periodic pose-hint supply refresh for the 4 non-pointing statues
    if (phase === 'act1_camp' || phase === 'act1_door_open') {
      this.dlc1PoseLootRespawnTimer -= dt;
      if (this.dlc1PoseLootRespawnTimer <= 0) {
        this.dlc1PoseLootRespawnTimer = 30.0;
        for (const st of this.dlc1Statues) {
          if (st.pose === 'pointing') continue;
          const hasNearbyItem = this.items.some(
            (it) => Math.hypot(it.x - st.x, it.y - st.y) <= 72
          );
          if (!hasNearbyItem && this.items.length < 14) {
            this.spawnDlc1StatueHintItem(st);
          }
        }
      }
    }

    // Root Hazard inside Statue Light Circles (3x slower buildup)
    if (phase === 'act1_camp' || phase === 'act1_door_open') {
      for (const p of this.players) {
        if (!p.alive || p.downed || p.eliminated) {
          p.rootMeter = 0;
          p.rootedTimer = 0;
          p.rootBreakoutCooldown = 0;
          continue;
        }
        p.rootBreakoutCooldown = Math.max(0, (p.rootBreakoutCooldown ?? 0) - dt);
        if ((p.rootedTimer ?? 0) > 0) {
          p.rootedTimer = Math.max(0, (p.rootedTimer ?? 0) - dt);
          if (p.rootedTimer === 0) {
            p.rootMeter = 52;
            p.rootBreakoutCooldown = 1.8;
          }
          continue;
        }

        const inStatueLight = this.dlc1Statues.some(
          (st) => Math.hypot(p.x - st.x, p.y - st.y) <= st.lightRadius
        );
        if (inStatueLight && (p.rootBreakoutCooldown ?? 0) <= 0) {
          p.rootMeter = Math.min(100, (p.rootMeter ?? 0) + 9.5 * dt);
          if (p.rootMeter >= 100) {
            p.rootedTimer = 2.4;
            soundEngine.playDlcRootSnare();
            this.pushHud(true);
          }
        } else {
          p.rootMeter = Math.max(0, (p.rootMeter ?? 0) - 28 * dt);
        }
      }
    }

    // Open cabin door at ~01:30 (progress >= 0.5) & lock clock at 01:30 until player enters
    const progress = Math.max(
      0,
      Math.min(1, this.roundElapsed / Math.max(1, this.roundDurationSeconds))
    );
    if (phase === 'act1_camp' && progress >= 0.5) {
      this.dlcRuntime.phase = 'act1_door_open';
      this.dlcRuntime.phaseTimer = 0;
      this.roundElapsed = this.roundDurationSeconds * 0.5;
      if (this.dlc1CabinExterior) {
        this.dlc1CabinExterior.doorState = 'open';
        this.dlc1CabinExterior.doorOpenProgress = 1;
        this.lightPulses.push({
          x: this.dlc1CabinExterior.doorX,
          y: this.dlc1CabinExterior.doorY,
          radius: 18,
          maxRadius: 220,
          life: 0.75,
          maxLife: 0.75,
        });
        this.emitLanFx('dlc_fx', this.dlc1CabinExterior.doorX, this.dlc1CabinExterior.doorY, {
          radius: 220,
          color: '#ffd875',
          count: 18,
          power: 9,
        });
      }
      this.dlc1DoorAlertTimer = 0;
      soundEngine.playDlcDoorOpen();
      this.waveBreakTimer = 0;
      this.hordeGapTimer = 0;
      this.spawnTimer = 0.05;
      this.pushHud(true);
    }

    // Entering open cabin door plays silent cutscene & swaps to dedicated Act 2 Cabin Interior map
    if (
      (this.dlcRuntime.phase as Dlc1Phase) === 'act1_door_open' &&
      this.dlc1CabinExterior &&
      !this.activeCutscene
    ) {
      const cabin = this.dlc1CabinExterior;
      const someoneEntered = this.players.some(
        (p) =>
          p.alive &&
          !p.downed &&
          !p.eliminated &&
          Math.hypot(p.x - cabin.doorX, p.y - cabin.doorY) <= 34
      );
      if (someoneEntered) {
        this.dlcRuntime.phase = 'act1_complete';
        this.dlcRuntime.phaseTimer = 0;
        const alivePlayers = this.players.filter((p) => p.alive && !p.downed && !p.eliminated);
        alivePlayers.forEach((p, idx) => {
          const offset = (idx - (alivePlayers.length - 1) / 2) * 14;
          p.x = cabin.doorX + offset;
          p.y = cabin.doorY + (cabin.side === 'top' ? 6 : -6);
          p.vx = 0;
          p.vy = 0;
          p.rootMeter = 0;
          p.rootedTimer = 0;
        });

        const def = getDlcDefinition('pines_2_dlc_1');
        const doorSeq = def.cutscenes.act1_door_enter;
        if (doorSeq) {
          this.cutsceneFocusX = cabin.doorX;
          this.cutsceneFocusY = cabin.doorY;
          this.startCutscene(doorSeq, () => {
            this.enterDlc1Act2Cabin();
          });
        } else {
          this.enterDlc1Act2Cabin();
        }
      }
    }

    // Act 2 Cabin Interior gameplay (~01:30 until 05:50)
    if ((this.dlcRuntime.phase as Dlc1Phase) === 'act2_cabin') {
      if (this.dlc1ChannelSoundCooldown > 0) {
        this.dlc1ChannelSoundCooldown = Math.max(0, this.dlc1ChannelSoundCooldown - dt);
      }
      const scaffold = this.dlcRuntime.ato23Scaffold ?? createDefaultDlc1Ato23Scaffold();
      this.dlcRuntime.ato23Scaffold = scaffold;

      // Non-feedable lights extinguish on schedule:
      // 02:00 (300m) lamp -> 03:00 (360m) lantern -> 04:00 (420m) door fixture -> 05:00 (480m) fireplace
      const totalMinutes = progress * 540;
      const extinguishSchedule: Record<string, { start: number; off: number }> = {
        lamp: { start: 270, off: 300 },
        lantern: { start: 300, off: 360 },
        fixture: { start: 360, off: 420 },
        fireplace: { start: 420, off: 480 },
      };
      for (const light of scaffold.cabinLights) {
        const sched = extinguishSchedule[light.id] ?? { start: 420, off: 480 };
        if (totalMinutes >= sched.off) {
          if (light.lit) {
            light.lit = false;
            light.intensity = 0;
            soundEngine.playFireDecay();
          }
        } else if (light.lit) {
          const span = Math.max(1, sched.off - sched.start);
          const fadeRatio = Math.max(0, Math.min(1, (totalMinutes - sched.start) / span));
          light.intensity = 1 - fadeRatio * 0.82;
        }
      }

      // 05:50 Trigger -> Act 3 Breach (all 5 barriers break simultaneously)
      const act3ProgressThreshold = 530 / 540;
      if (progress >= act3ProgressThreshold) {
        this.enterDlc1Act3Breach(scaffold);
      }
    } else if ((this.dlcRuntime.phase as Dlc1Phase) === 'act3_breach') {
      const scaffold = this.dlcRuntime.ato23Scaffold;
      if (scaffold) {
        for (const light of scaffold.cabinLights) {
          if (light.lit && light.intensity > 0.15) {
            light.intensity = Math.max(0.15, light.intensity - 0.08 * dt);
          }
        }
      }

      // Doubled horde relentlessly closes in until every survivor falls
      const urgencyBoost = 1.42;
      for (const z of this.zombies) {
        if (z.hp <= 0) continue;
        const target = this.findNearestLivingPlayer(z.x, z.y);
        if (target) {
          const dx = target.x - z.x;
          const dy = target.y - z.y;
          const d = Math.hypot(dx, dy) || 1;
          z.vx = (dx / d) * z.speed * urgencyBoost;
          z.vy = (dy / d) * z.speed * urgencyBoost;
        }
      }
    }
  }

  private restartDlc1Act2CabinCheckpoint() {
    if (!this.dlcRuntime) return;
    this.status = 'PLAYING';
    this.showGameOverOverlay = false;
    this.gameOverReason = null;
    this.defeatDelayTimer = 0;
    this.activeCutscene = null;
    this.dlc1FinaleDirector = null;
    this.clearInputs();
    this.prevActionDown.clear();
    this.prevShootDown.clear();
    this.floatingTexts = [];
    this.particles = [];
    this.boneDebris = [];
    this.roundElapsed = this.roundDurationSeconds * 0.5;
    this.enterDlc1Act2Cabin(true);
  }

  private enterDlc1Act2Cabin(fromCheckpoint = false) {
    if (!this.dlcRuntime) return;
    this.dlcRuntime.phase = 'act2_cabin';
    this.dlcRuntime.phaseTimer = 0;

    const scaffold = createDefaultDlc1Ato23Scaffold();
    this.dlcRuntime.ato23Scaffold = scaffold;

    this.dlc1Statues = [];
    this.dlc1CabinExterior = null;
    this.dlc1DoorAlertTimer = 0;
    this.dlc1CompletedAct1 = false;
    this.dlc1ChannelSoundCooldown = 0;

    this.zombies = [];
    this.customSpawnQueue = [];
    this.bullets = [];
    this.acidSpits = [];
    this.items = [];
    this.groundWeapons = [];
    this.groundFireHazards = [];
    this.thrownDynamites = [];
    this.boneDebris = [];
    this.lightPulses = [];
    this.cityStatues = [];
    this.redImpalas = [];
    this.dlc1Act3GraceTimer = 0;
    this.dlc1Act3MinHoldTimer = 0;

    // Solid perimeter walls leaving the 5 barrier openings
    this.obstacles = [
      { x: 154, y: 68, radius: 78, halfW: 78, halfH: 10, kind: 'dlc_cabin_wall', variant: 0 },
      { x: 480, y: 68, radius: 192, halfW: 192, halfH: 10, kind: 'dlc_cabin_wall', variant: 0 },
      { x: 806, y: 68, radius: 78, halfW: 78, halfH: 10, kind: 'dlc_cabin_wall', variant: 0 },
      { x: 264, y: 472, radius: 188, halfW: 188, halfH: 10, kind: 'dlc_cabin_wall', variant: 0 },
      { x: 696, y: 472, radius: 188, halfW: 188, halfH: 10, kind: 'dlc_cabin_wall', variant: 0 },
      { x: 84, y: 152, radius: 10, halfW: 10, halfH: 90, kind: 'dlc_cabin_wall', variant: 0 },
      { x: 84, y: 388, radius: 10, halfW: 10, halfH: 90, kind: 'dlc_cabin_wall', variant: 0 },
      { x: 876, y: 152, radius: 10, halfW: 10, halfH: 90, kind: 'dlc_cabin_wall', variant: 0 },
      { x: 876, y: 388, radius: 10, halfW: 10, halfH: 90, kind: 'dlc_cabin_wall', variant: 0 },
    ];
    this.lanObstacleRev += 1;

    // Gather players just inside south entrance of the cabin
    const doorOffsets = [
      { dx: 0, dy: 0 },
      { dx: -26, dy: -8 },
      { dx: 26, dy: -8 },
      { dx: 0, dy: -26 },
    ];
    this.players.forEach((p, idx) => {
      const off = doorOffsets[idx] ?? doorOffsets[0];
      p.alive = true;
      p.downed = false;
      p.eliminated = false;
      p.carriedByPlayerId = null;
      p.carryingPlayerId = null;
      p.hp = p.maxHp;
      p.x = 480 + off.dx;
      p.y = 420 + off.dy;
      p.vx = 0;
      p.vy = 0;
      p.knockVx = 0;
      p.knockVy = 0;
      p.aimAngle = -Math.PI / 2;
      p.lastMoveAngle = -Math.PI / 2;
      p.rootMeter = 0;
      p.rootedTimer = 0;
      p.rootBreakoutCooldown = 0;
      p.invulnTimer = 1.6;
      if (fromCheckpoint) {
        p.reloadTimer = 0;
        p.weaponChargeTimer = 0;
        p.chainsawHeatTimer = 0;
        p.chainsawOverheatTimer = 0;
        p.chainsawActive = false;
        p.nailgunBurstRemaining = 0;
        p.nailgunBurstTick = 0;
        p.stunTimer = 0;
        p.meleeHitCooldown = 0;
        p.axeSwingTimer = 0;
        p.spearThrustTimer = 0;
        p.panSwingTimer = 0;
        p.shootHoldTimer = 0;
        p.shootSwitchTriggered = false;
      }
      this.resolveSolidCollisions(p, 10, true);
    });

    this.activeBarrelSpawns = [];
    this.editorBarrelSpawns = [];
    this.branchSpawnTimer = 26.0;
    this.roundElapsed = fromCheckpoint
      ? this.roundDurationSeconds * 0.5
      : Math.max(this.roundElapsed, this.roundDurationSeconds * 0.5);
    this.waveBreakTimer = 0.6;
    this.hordeGapTimer = 0;
    this.wavePostSpawnWait = 0;
    this.currentWaveHordeIndex = 0;
    this.currentWaveTotalHordes = 3;
    this.currentHordeRemainingToSpawn = 0;
    this.spawnTimer = 0.35;

    this.groundCanvas = buildDlc1CabinInteriorGroundCanvas(this.width, this.height, this.mapSeed);
    soundEngine.playDlcDoorSlam();

    const def = getDlcDefinition('pines_2_dlc_1');
    const cabinEnterSeq = def.cutscenes.act2_cabin_enter;
    if (cabinEnterSeq && !fromCheckpoint) {
      this.cutsceneFocusX = 480;
      this.cutsceneFocusY = 300;
      this.startCutscene(cabinEnterSeq);
    }
    this.pushHud(true);
  }

  private enterDlc1Act3Breach(scaffold: Dlc1Ato23ScaffoldState) {
    if (!this.dlcRuntime) return;
    this.dlcRuntime.phase = 'act3_breach';
    this.dlcRuntime.phaseTimer = 0;
    scaffold.channelByPlayerId = {};

    const litCount = scaffold.cabinLights.filter((l) => l.lit && l.intensity > 0.05).length;
    const graceIdx = Math.min(4, Math.max(0, litCount));
    const graceSeconds = scaffold.act3BreachGraceByLitCount[graceIdx] ?? 3.5;
    this.dlc1Act3GraceTimer = graceSeconds;
    this.dlc1Act3MinHoldTimer = 0.85;

    // Shatter all 5 cabin barriers at 05:50 simultaneously
    for (const barrier of scaffold.cabinBarriers) {
      barrier.integrity = 0;
      barrier.state = 'broken';
      this.lightPulses.push({
        x: barrier.x,
        y: barrier.y,
        radius: 14,
        maxRadius: 96,
        life: 0.55,
        maxLife: 0.55,
      });
      this.emitLanFx('dlc_fx', barrier.x, barrier.y, {
        radius: 96,
        color: '#c29b61',
        count: 12,
        power: 6,
      });
      for (let k = 0; k < 10; k++) {
        this.particles.push({
          x: barrier.x + (Math.random() - 0.5) * 26,
          y: barrier.y + (Math.random() - 0.5) * 18,
          z: 6 + Math.random() * 10,
          vx: (Math.random() - 0.5) * 150,
          vy: (Math.random() - 0.5) * 150,
          vz: 38 + Math.random() * 55,
          color: k % 2 === 0 ? '#855836' : '#d7e2f0',
          size: 3,
          life: 0.55,
          maxLife: 0.55,
          kind: 'wood',
        });
      }
    }

    // Immediate breach horde through every shattered opening (halved for balanced DLC 1 pacing)
    for (let idx = 0; idx < 15; idx++) {
      const b = scaffold.cabinBarriers[idx % scaffold.cabinBarriers.length];
      const ox = b.side === 'left' ? -24 : b.side === 'right' ? 24 : (this.matchRng() - 0.5) * 36;
      const oy = b.side === 'top' ? -24 : b.side === 'bottom' ? 24 : (this.matchRng() - 0.5) * 36;
      const kind: EnemyKind = idx % 2 === 0 ? 'runner' : 'normal';
      const z = this.createPreparedZombie(kind, b.x + ox, b.y + oy, false, 1.0);
      z.speed *= 1.38;
      this.zombies.push(z);
    }

    if (this.settings.screenShake) {
      this.screenShake = Math.max(this.screenShake, 11);
    }
    soundEngine.playDlcBarrierBreak();
    this.pushHud(true);
  }

  private startDlc1EpilogueDirectorAndMusic() {
    if (this.dlc1FinaleDirector) return;
    this.dlc1FinaleDirector = new Dlc1FinaleDirector(this.mapSeed || 1337, ARENA_WIDTH, ARENA_HEIGHT);
    soundEngine.setTitleMusicActive(false);
    soundEngine.startDlcFinaleMusic();

    const def = getDlcDefinition('pines_2_dlc_1');
    const epilogueSeq = def.cutscenes.act3_dawn_epilogue;
    if (epilogueSeq) {
      this.startCutscene(epilogueSeq, () => {
        this.finishDlc1FinaleToTitle();
      });
    } else {
      this.finishDlc1FinaleToTitle();
    }
  }

  private enterDlc1DawnEpilogue() {
    if (!this.dlcRuntime) return;
    if ((this.dlcRuntime.phase as Dlc1Phase) === 'epilogue') return;
    this.dlcRuntime.phase = 'epilogue';
    this.dlcRuntime.phaseTimer = 0;
    this.dlc1EpilogueBlackoutTimer = 0;
    this.dlc1FinaleDirector = null;
    this.status = 'PLAYING';
    this.showGameOverOverlay = false;
    this.gameOverReason = null;
    this.defeatDelayTimer = 0;
    this.activeCutscene = null;

    soundEngine.stopDlcTvRadio();
    soundEngine.setStageMusic('none');
    soundEngine.setTitleMusicActive(false);
    soundEngine.setDlcFinaleMusicActive(false);
    this.resetArenaViewportDimensions();
    this.cameraX = 0;
    this.cameraY = 0;
    this.screenShake = 0;
    this.cutsceneFadeAlpha = 0;
    this.cutsceneLetterbox = 0;
    this.cutsceneCameraZoom = 1;
    this.cutsceneFocusX = null;
    this.cutsceneFocusY = null;
    this.clearInputs();

    this.zombies = [];
    this.bullets = [];
    this.acidSpits = [];
    this.obstacles = [];
    this.items = [];
    this.groundWeapons = [];
    this.groundFireHazards = [];
    this.thrownDynamites = [];
    this.floatingTexts = [];
    this.lightPulses = [];
    this.particles = [];
    this.boneDebris = [];
    this.dlc1Statues = [];
    this.lanObstacleRev += 1;

    // Keep players alive in match summary without showing them in the finale montage
    for (const p of this.players) {
      p.alive = true;
      p.downed = false;
      p.eliminated = false;
      p.vx = 0;
      p.vy = 0;
    }

    this.dawnFactor = 1.0;
    this.roundElapsed = this.roundDurationSeconds;
    this.pushHud(true);
  }

  private startDlc2Director(
    mode: Dlc2CutsceneMode,
    skippable: boolean,
    onComplete: () => void,
    options?: Dlc2CutsceneOptions
  ) {
    this.clearInputs();
    soundEngine.silenceAllForCutscene(false);
    this.dlc2CutsceneDirector = new Dlc2CutsceneDirector(
      mode,
      this.mapSeed || 2026,
      ARENA_WIDTH,
      ARENA_HEIGHT,
      options
    );
    this.dlc2CutsceneSkippable = skippable;
    this.dlc2CutsceneOnComplete = onComplete;
    this.pushHud(true);
  }

  public toggleDlc2Headlights() {
    const st = this.dlc2State;
    if (!this.isDlc2Active() || !st || this.dlc2CutsceneDirector || this.status !== 'PLAYING') {
      return;
    }
    if (!st.headlightsOn && st.battery <= 0) {
      soundEngine.playHeadlightSwitch(false);
      this.spawnFloatingText(st.carX, st.carY - 30, tx('SEM BATERIA!', 'NO BATTERY!'), '#ff6b6b');
      this.pushHud(true);
      return;
    }
    st.headlightsOn = !st.headlightsOn;
    soundEngine.playHeadlightSwitch(st.headlightsOn);
    this.spawnFloatingText(
      st.carX,
      st.carY - 30,
      st.headlightsOn ? tx('FARÓIS: ON', 'HEADLIGHTS: ON') : tx('FARÓIS: OFF', 'HEADLIGHTS: OFF'),
      st.headlightsOn ? '#ffe680' : '#9aa5b8'
    );
    this.pushHud(true);
  }

  private damageDlc2Impala(amount: number, srcX: number, srcY: number, sparkColor = '#ffcf70') {
    const st = this.dlc2State;
    if (!st || this.dlc2CutsceneDirector || this.status !== 'PLAYING') return;
    if (this.isInfiniteHealthCheatActive()) {
      st.carHitFlash = 0.14;
      return;
    }
    st.carHp = Math.max(0, st.carHp - amount);
    st.carHitFlash = 0.16;
    const minLegTier: 0 | 1 | 2 | 3 = st.leg >= 2 ? 1 : 0;
    const hpRatio = st.carHp / Math.max(1, st.carMaxHp);
    const hpTier: 0 | 1 | 2 | 3 =
      hpRatio <= 0.35 ? 3 : hpRatio <= 0.68 ? 2 : hpRatio < 0.92 ? 1 : 0;
    st.carDamageTier = Math.max(minLegTier, hpTier) as 0 | 1 | 2 | 3;
    this.spawnHitSparks(srcX, srcY, sparkColor);
    soundEngine.playChop();
    this.pushHud(true);
    if (st.carHp <= 0) {
      this.spawnHitSparks(st.carX, st.carY, '#ff6a1a');
      this.triggerGameOver('fallen');
    }
  }

  private buildDlc2LegScene(leg: Dlc2LegId) {
    const st = this.dlc2State;
    if (!st) return;
    const legCfg = getDlc2LegConfig(leg);
    st.leg = leg;
    st.legTimer = 0;
    st.legDuration = legCfg.durationSeconds;
    st.requiredGas = legCfg.requiredGas;
    st.requiredBattery = legCfg.requiredBattery;
    st.stalledWaitingResources = false;
    st.stallAlertTimer = 0;
    st.readyToBoard = false;
    st.boardedPlayerIds = [];
    if (leg >= 2) {
      st.carDamageTier = Math.max(st.carDamageTier, 1) as 0 | 1 | 2 | 3;
    }

    const roadTop = Math.round(this.height * 0.36);
    const roadBot = Math.round(this.height * 0.66);
    st.carX = Math.round(this.width * 0.44);
    st.carY = Math.round(this.height * 0.51);
    st.carAngle = 0;

    st.christmasHouses = [];
    st.gasPumps = [];
    st.roadsideStatue = null;
    st.exitArchway = null;

    const obs: Obstacle[] = [];
    const isClearFromProps = (x: number, y: number, r: number): boolean => {
      if (y >= roadTop - 26 && y <= roadBot + 26) return false;
      if (Math.abs(x - st.carX) < 92 && Math.abs(y - st.carY) < 62) return false;
      return !obs.some((o) => Math.hypot(x - o.x, y - o.y) < o.radius + r + 14);
    };

    if (leg === 1) {
      st.christmasHouses = [
        { id: 1, x: 112, y: 108, width: 120, height: 74, corner: 'tl', roofOnly: false, variant: 0 },
        { id: 2, x: this.width - 118, y: 108, width: 124, height: 74, corner: 'tr', roofOnly: false, variant: 1 },
        { id: 3, x: 170, y: this.height - 6, width: 144, height: 42, corner: 'bl', roofOnly: true, variant: 2 },
        { id: 4, x: this.width - 175, y: this.height - 6, width: 148, height: 42, corner: 'br', roofOnly: true, variant: 3 },
      ];
      for (let i = 0; i < 6; i++) {
        const px = Math.round(230 + (i / 5) * (this.width - 460));
        const py = i % 2 === 0 ? 78 + (i % 3) * 14 : this.height - 92;
        if (isClearFromProps(px, py, 14)) {
          obs.push({ x: px, y: py, radius: 12, kind: i % 3 === 0 ? 'bush' : 'pine', variant: i % 4 });
        }
      }
    } else if (leg === 2) {
      st.gasPumps = [
        { x: 356, y: 132, variant: 0 },
        { x: 576, y: 132, variant: 1 },
      ];
      for (let attempt = 0; attempt < 22 && obs.length < 7; attempt++) {
        const px = Math.round(64 + this.matchRng() * (this.width - 128));
        const py = this.matchRng() < 0.5 ? Math.round(62 + this.matchRng() * 68) : Math.round(roadBot + 42 + this.matchRng() * (this.height - roadBot - 82));
        if (Math.abs(py - 132) < 42 && Math.abs(px - 466) < 180) continue;
        if (isClearFromProps(px, py, 14)) {
          obs.push({ x: px, y: py, radius: 13, kind: attempt % 3 === 0 ? 'rock' : 'pine', variant: attempt % 4 });
        }
      }
    } else if (leg === 3) {
      st.roadsideStatue = { x: 642, y: 156, leg: 3 };
      for (let attempt = 0; attempt < 30 && obs.length < 11; attempt++) {
        const px = Math.round(60 + this.matchRng() * (this.width - 120));
        const py = this.matchRng() < 0.5 ? Math.round(60 + this.matchRng() * 88) : Math.round(roadBot + 38 + this.matchRng() * (this.height - roadBot - 78));
        if (Math.hypot(px - 642, py - 156) < 62) continue;
        if (isClearFromProps(px, py, 14)) {
          obs.push({ x: px, y: py, radius: 14, kind: attempt % 4 === 0 ? 'rock' : 'pine', variant: attempt % 4 });
        }
      }
    } else if (leg === 4) {
      for (let attempt = 0; attempt < 42 && obs.length < 16; attempt++) {
        const px = Math.round(56 + this.matchRng() * (this.width - 112));
        const py = this.matchRng() < 0.5 ? Math.round(54 + this.matchRng() * 94) : Math.round(roadBot + 36 + this.matchRng() * (this.height - roadBot - 74));
        if (isClearFromProps(px, py, 14)) {
          obs.push({ x: px, y: py, radius: 14, kind: attempt % 5 === 0 ? 'rock' : 'pine', variant: attempt % 4 });
        }
      }
    } else {
      st.exitArchway = { x: 804, y: st.carY };
      for (let attempt = 0; attempt < 28 && obs.length < 10; attempt++) {
        const px = Math.round(56 + this.matchRng() * (this.width - 160));
        const py = this.matchRng() < 0.5 ? Math.round(54 + this.matchRng() * 88) : Math.round(roadBot + 38 + this.matchRng() * (this.height - roadBot - 78));
        if (Math.hypot(px - 804, py - st.carY) < 98) continue;
        if (isClearFromProps(px, py, 14)) {
          obs.push({ x: px, y: py, radius: 14, kind: attempt % 4 === 0 ? 'rock' : 'pine', variant: attempt % 4 });
        }
      }
    }

    this.obstacles = obs;
    this.editorObstacles = obs.map((o) => ({ ...o }));
    this.lanObstacleRev += 1;
    this.zombies = [];
    this.bullets = [];
    this.acidSpits = [];
    this.items = [];
    this.groundFireHazards = [];
    this.thrownDynamites = [];
    this.spawnTimer = 1.2;
    this.branchSpawnTimer = 3.2;

    const offsets = [
      { dx: -64, dy: 0 },
      { dx: 64, dy: 0 },
      { dx: 0, dy: 44 },
      { dx: 0, dy: -44 },
    ];
    this.players.forEach((p, idx) => {
      if (!p.alive && p.downed) {
        p.alive = true;
        p.downed = false;
        p.hp = Math.max(1, Math.ceil(p.maxHp * 0.5));
      }
      if (p.alive) {
        const off = offsets[idx] ?? offsets[0];
        p.x = Math.max(44, Math.min(this.width - 44, st.carX + off.dx));
        p.y = Math.max(52, Math.min(this.height - 44, st.carY + off.dy));
        p.vx = 0;
        p.vy = 0;
        p.knockVx = 0;
        p.knockVy = 0;
        p.feedFrames = 0;
        this.resolveSolidCollisions(p, 10, true);
      }
    });

    this.groundCanvas = buildDlc2RoadGroundCanvas(this.width, this.height, leg, this.mapSeed + leg * 17);
    this.spawnDlc2RoadPickup('gas_can');
    this.spawnDlc2RoadPickup('battery_cell');
    this.pushHud(true);
  }

  private spawnDlc2RoadPickup(kind: DropKind) {
    const st = this.dlc2State;
    if (!st) return;
    for (let attempt = 0; attempt < 22; attempt++) {
      const lx = Math.round(72 + this.matchRng() * (this.width - 144));
      const ly = Math.round(76 + this.matchRng() * (this.height - 146));
      if (Math.abs(lx - st.carX) < 58 && Math.abs(ly - st.carY) < 34) continue;
      if (st.christmasHouses.some((h) => !h.roofOnly && Math.abs(lx - h.x) < h.width * 0.55 && Math.abs(ly - h.y) < h.height * 0.55)) continue;
      if (st.roadsideStatue && Math.hypot(lx - st.roadsideStatue.x, ly - st.roadsideStatue.y) < 34) continue;
      if (st.gasPumps.some((g) => Math.hypot(lx - g.x, ly - g.y) < 32)) continue;
      const blocked = this.obstacles.some((o) => Math.hypot(lx - o.x, ly - o.y) < o.radius + 18);
      if (!blocked) {
        this.items.push({
          id: this.nextEntityId++,
          x: lx,
          y: ly,
          kind,
          bobPhase: this.matchRng() * Math.PI * 2,
          life: 52,
        });
        return;
      }
    }
  }

  private advanceDlc2ToNextLeg(nextLeg: Dlc2LegId) {
    const st = this.dlc2State;
    if (!st) return;
    const prevCfg = getDlc2LegConfig(st.leg);
    st.gas = Math.max(0, st.gas - prevCfg.travelGasCost);
    st.battery = Math.max(0, st.battery - prevCfg.travelBatteryCost);

    const phaseByLeg: Record<Dlc2LegId, Dlc2Phase> = {
      1: 'leg1_bairro',
      2: 'leg2_posto',
      3: 'leg3_estrada',
      4: 'leg4_floresta',
      5: 'leg5_portico',
    };
    const nextPhase = phaseByLeg[nextLeg];
    st.phase = nextPhase;
    if (this.dlcRuntime) {
      this.dlcRuntime.phase = nextPhase;
    }
    this.buildDlc2LegScene(nextLeg);
  }

  private updateDlc2RoadTrip(dt: number) {
    const st = this.dlc2State;
    if (!st || this.dlc2CutsceneDirector) return;

    if (st.carHitFlash > 0) st.carHitFlash = Math.max(0, st.carHitFlash - dt);
    if (st.headlightFlickerTimer > 0) st.headlightFlickerTimer = Math.max(0, st.headlightFlickerTimer - dt);
    if (st.stallAlertTimer > 0) st.stallAlertTimer = Math.max(0, st.stallAlertTimer - dt);

    if (st.carDamageTier >= 2 && st.carHp < st.carMaxHp * 0.55 && Math.random() < dt * 7) {
      this.particles.push({
        x: st.carX + 18 + (Math.random() - 0.5) * 10,
        y: st.carY - 12,
        z: 10,
        vx: (Math.random() - 0.5) * 16,
        vy: -14 - Math.random() * 14,
        vz: 18 + Math.random() * 14,
        color: st.carHp < st.carMaxHp * 0.3 ? '#3b3e47' : '#808796',
        size: 3,
        life: 0.45,
        maxLife: 0.45,
        kind: 'smoke',
      });
    }

    if (st.headlightsOn && st.battery > 0) {
      st.battery = Math.max(0, st.battery - 0.48 * dt);
      if (st.battery <= 0) {
        st.headlightsOn = false;
        soundEngine.playHeadlightSwitch(false);
        this.spawnFloatingText(st.carX, st.carY - 30, tx('BATERIA ZERADA!', 'BATTERY DEAD!'), '#ff6b6b');
        this.pushHud(true);
      }
    }

    st.legTimer = Math.min(st.legDuration, st.legTimer + dt);
    if (st.leg <= 4 && st.legTimer >= st.legDuration) {
      const legCfg = getDlc2LegConfig(st.leg);
      const hasEnough = st.gas >= legCfg.requiredGas && st.battery >= legCfg.requiredBattery;
      if (!hasEnough) {
        st.readyToBoard = false;
        st.boardedPlayerIds = [];
        if (!st.stalledWaitingResources) {
          st.stalledWaitingResources = true;
          this.pushHud(true);
        }
        if (st.stallAlertTimer <= 0) {
          st.stallAlertTimer = 4.2;
          const missingGas = st.gas < legCfg.requiredGas;
          const missingBat = st.battery < legCfg.requiredBattery;
          const msg =
            missingGas && missingBat
              ? tx('FALTA GASOLINA E BATERIA!', 'NEED GAS & BATTERY!')
              : missingGas
                ? tx('FALTA GASOLINA PARA PARTIR!', 'NEED GAS TO DEPART!')
                : tx('FALTA BATERIA PARA PARTIR!', 'NEED BATTERY TO DEPART!');
          this.spawnFloatingText(st.carX, st.carY - 34, msg, '#ff8f4a');
        }
        return;
      }

      st.stalledWaitingResources = false;
      if (!st.readyToBoard) {
        st.readyToBoard = true;
        st.boardedPlayerIds = [];
        st.headlightFlickerTimer = 0.45;
        st.stallAlertTimer = 0.25;
        soundEngine.playCarHorn();
        this.spawnFloatingText(st.carX, st.carY - 38, tx('ENTRE NO CARRO!', 'GET IN THE CAR!'), '#ffe07d');
        this.pushHud(true);
        return;
      }

      if (st.stallAlertTimer > 0) {
        return;
      }

      const activePlayers = this.players.filter((p) => p.alive && !p.downed && !p.eliminated);
      for (const p of activePlayers) {
        if (st.boardedPlayerIds.includes(p.id)) continue;
        const nearCar = Math.abs(p.x - st.carX) <= 68 && Math.abs(p.y - st.carY) <= 46;
        if (nearCar) {
          st.boardedPlayerIds.push(p.id);
          if (p.carryingPlayerId !== null) {
            const carried = this.players.find((pl) => pl.id === p.carryingPlayerId);
            if (carried) {
              carried.carriedByPlayerId = null;
              if (!st.boardedPlayerIds.includes(carried.id)) {
                st.boardedPlayerIds.push(carried.id);
              }
            }
            p.carryingPlayerId = null;
          }
          p.vx = 0;
          p.vy = 0;
          p.knockVx = 0;
          p.knockVy = 0;
          p.feedFrames = 0;
          p.invulnTimer = Math.max(p.invulnTimer, 0.5);
          soundEngine.playHeadlightSwitch(true);
          this.spawnFloatingText(
            st.carX,
            st.carY - 32,
            activePlayers.length > 1 ? tx(`P${p.id} NO CARRO!`, `P${p.id} IN CAR!`) : tx('A BORDO!', 'ABOARD!'),
            '#9ef0b6'
          );
          this.pushHud(true);
        }
      }

      if (
        activePlayers.length > 0 &&
        activePlayers.every((p) => st.boardedPlayerIds.includes(p.id))
      ) {
        const fromLeg = st.leg;
        const nextLeg = (st.leg + 1) as Dlc2LegId;
        st.readyToBoard = false;
        st.boardedPlayerIds = [];
        st.phase = nextLeg === 4 ? 'cutscene_statue' : 'cutscene_intro';
        if (this.dlcRuntime) this.dlcRuntime.phase = st.phase;
        this.startDlc2Director(
          'leg_drive',
          false,
          () => {
            this.advanceDlc2ToNextLeg(nextLeg);
          },
          {
            fromLeg,
            toLeg: nextLeg,
            carDamageTier: st.carDamageTier,
            headlightsOn: st.headlightsOn,
            batteryRatio: st.battery / Math.max(1, st.maxBattery),
          }
        );
      }
      return;
    }

    if (st.leg === 5 && st.legTimer >= st.legDuration) {
      st.phase = 'cutscene_prefinal';
      if (this.dlcRuntime) this.dlcRuntime.phase = 'cutscene_prefinal';
      this.startDlc2Director('prefinal_dawn', false, () => {
        if (!this.dlc2State) return;
        this.dlc2State.phase = 'cutscene_final';
        if (this.dlcRuntime) this.dlcRuntime.phase = 'cutscene_final';
        this.startDlc2Director('final_impact', true, () => {
          if (this.dlc2State) {
            this.dlc2State.endingFrozenClock = '05:58';
            this.dlc2State.endingQuoteAlpha = 1;
          }
          this.completeRound();
        });
      });
    }
  }

  private startDlc2RoadTripMatch(setup: MatchSetupConfig) {
    this.resetArenaViewportDimensions();
    this.isCustomBattleActive = false;
    this.activeStage = 1;
    this.lastMatchSetup = {
      ...setup,
      selectedAreaId: 'pines_2',
      selectedStage: 1,
      selectedDlcId: 'pines_2_dlc_2',
      coopCharacters: [...setup.coopCharacters],
    };
    this.activeMatchMode = setup.mode === 'coop' ? 'coop' : 'solo';
    this.editorScenario = 'forest';
    this.editorLightSourceKind = 'campfire';
    soundEngine.unlock();
    this.activePresetId = null;
    this.setActiveArenaName(
      setup.mode === 'coop' ? `DLC 2 (${setup.coopPlayerCount}P Co-op)` : 'DLC 2'
    );
    this.activePlayerCount = setup.mode === 'coop' ? setup.coopPlayerCount : 1;
    this.activeFriendlyFire = setup.mode === 'coop' ? setup.friendlyFire : false;

    const cleanSeed = setup.seedText.trim() || generateRandomSeed();
    this.persistLastTitleArena({ kind: 'forest', seedText: cleanSeed });
    this.seedText = cleanSeed;
    this.mapSeed = hashSeedString(cleanSeed);
    this.matchRng = createSeededRng(this.mapSeed ^ 0x4b1d9c3f);

    this.runRecorded = false;
    this.lastMatchSummary = null;
    this.defeatDelayTimer = 0;
    this.showGameOverOverlay = false;
    this.roundDurationSeconds = DLC2_LEGS.reduce((sum, l) => sum + l.durationSeconds, 0);
    this.status = 'PLAYING';
    this.gameOverReason = null;

    this.activeBarrelSpawns = [];
    this.editorBarrelSpawns = [];
    this.graves = [];
    this.graveyardSpawns = [];
    this.cityStatues = [];
    this.citySnowPatches = [];
    this.cityBones = [];
    this.activeImpalaSpawns = [];
    this.redImpalas = [];
    this.editorWoodpiles = [];
    this.matchWoodpiles = [];
    this.editorZombieSpawns = [];
    this.editorGnawers = [];
    this.editorPlacedZombies = [];
    this.editorItems = [];
    this.editorWeaponDrops = [];
    this.editorLightSources = [];
    this.matchLightSources = [];
    this.editorCampfire = { x: Math.round(this.width * 0.44), y: Math.round(this.height * 0.51) };

    const count = this.activePlayerCount;
    const charIds =
      setup.mode === 'coop' ? setup.coopCharacters.slice(0, count) : [setup.soloCharacter];
    const list: Player[] = [];
    for (let i = 0; i < count; i++) {
      const charId = charIds[i] ?? (['red', 'blue', 'green', 'gold'][i] as PlayerColorId);
      const pl = this.createPlayerInstance(i + 1, charId, this.width * 0.36, this.height * 0.51);
      list.push(pl);
    }
    this.players = list;
    this.botAiState.clear();
    this.resetLightRadiusAnimations();
    this.prevActionDown.clear();
    this.prevShootDown.clear();

    this.particles = [];
    this.boneDebris = [];
    this.floatingTexts = [];
    this.lightPulses = [];
    this.groundWeapons = [];
    this.usedWeaponsInCurrentRun.clear();

    this.roundElapsed = 0;
    this.dawnFactor = 0;
    this.fireFuel = 0;
    this.visualFireFuel = 0;
    this.blueFlameTimer = 0;
    this.blueFlameNoDecayTimer = 0;
    this.resetGraveyardEscalationState();
    this.extinguishedTimer = 0;
    this.darknessDefeatTimer = 0;
    this.autoTorchTriggered = false;
    this.itemsCollected = 0;
    this.kills = 0;
    this.lastFireOutBlamePlayerId = null;
    this.completedHordes = 0;
    this.waveBreakTimer = 0;
    this.rareEmberTimer = 999;
    this.screenShake = 0;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualActionDown = false;

    const leg1 = getDlc2LegConfig(1);
    this.dlc2State = {
      leg: 1,
      phase: 'cutscene_intro',
      carX: Math.round(this.width * 0.44),
      carY: Math.round(this.height * 0.51),
      carAngle: 0,
      carHp: 24,
      carMaxHp: 24,
      carHitFlash: 0,
      carDamageTier: 0,
      gas: 50,
      maxGas: 100,
      battery: 70,
      maxBattery: 100,
      requiredGas: leg1.requiredGas,
      requiredBattery: leg1.requiredBattery,
      headlightsOn: true,
      headlightFlickerTimer: 0,
      legTimer: 0,
      legDuration: leg1.durationSeconds,
      stalledWaitingResources: false,
      stallAlertTimer: 0,
      readyToBoard: false,
      boardedPlayerIds: [],
      roadsideStatue: null,
      christmasHouses: [],
      gasPumps: [],
      exitArchway: null,
      endingFrozenClock: null,
      endingBlackoutTimer: 0,
      endingQuoteAlpha: 0,
    };
    this.buildDlc2LegScene(1);
  }

  private startDlc3Director(
    mode: Dlc3CutsceneMode,
    skippable: boolean,
    onComplete: () => void
  ) {
    this.clearInputs();
    soundEngine.silenceAllForCutscene(false);
    this.dlc3CutsceneDirector = new Dlc3CutsceneDirector(
      mode,
      this.mapSeed || 2026,
      ARENA_WIDTH,
      ARENA_HEIGHT
    );
    this.dlc3CutsceneSkippable = skippable;
    this.dlc3CutsceneOnComplete = onComplete;
    this.pushHud(true);
  }

  private startDlc3FadeTransition(opts: {
    outDuration?: number;
    inDuration?: number;
    onMidpoint?: () => void;
    onComplete?: () => void;
    startInFadeIn?: boolean;
  }) {
    this.clearInputs();
    const outDuration = opts.outDuration ?? 0.55;
    const inDuration = opts.inDuration ?? 0.45;
    if (opts.startInFadeIn) {
      this.cutsceneFadeAlpha = 1;
      this.dlc3Transition = {
        phase: 'fade_in',
        elapsed: 0,
        outDuration,
        inDuration,
        onComplete: opts.onComplete,
      };
    } else {
      this.cutsceneFadeAlpha = 0;
      this.dlc3Transition = {
        phase: 'fade_out',
        elapsed: 0,
        outDuration,
        inDuration,
        onMidpoint: opts.onMidpoint,
        onComplete: opts.onComplete,
      };
    }
    this.pushHud(true);
  }

  private resetDlc3SceneEntities(rebuildGround = false) {
    const st = this.dlc3State;
    if (!st) return;
    st.activeAlarmLabel = null;
    st.activeAlarmTimer = 0;
    st.hordeSideBias = null;
    st.hordeSideBiasTimer = 0;
    this.screenShake = 0;
    this.particles = [];
    this.boneDebris = [];
    this.floatingTexts = [];
    this.lightPulses = [];
    this.groundWeapons = [];
    this.botAiState.clear();
    this.prevActionDown.clear();
    this.prevShootDown.clear();
    this.buildDlc3CorridorScene(rebuildGround);
  }

  private saveDlc3Checkpoint() {
    const st = this.dlc3State;
    if (!st || !this.isDlc3Active()) return;
    const cp = {
      seedText: this.seedText,
      phase: st.phase,
      segment: st.segment,
      roundElapsed: this.roundElapsed,
      breathSeconds: st.breathSeconds,
      battery: st.battery,
      dlc3BorderTriggered: this.dlc3BorderTriggered,
      kills: this.kills,
      itemsCollected: this.itemsCollected,
      players: this.players.map((p) => ({
        id: p.id,
        colorId: p.colorId,
        x: p.x,
        y: p.y,
        hp: p.hp,
        maxHp: p.maxHp,
        secondaryWeapon: p.secondaryWeapon,
        score: p.score,
        kills: p.kills,
        fuelDelivered: p.fuelDelivered,
      })),
      cars: st.cars.map((c) => ({ ...c })),
    };
    this.dlc3Checkpoint = cp;
    try {
      window.localStorage.setItem(this.dlc3CheckpointKey, JSON.stringify(cp));
    } catch {
      // ignore storage quota errors
    }
    const lead = this.players[0];
    if (lead) {
      this.spawnFloatingText(lead.x, lead.y - 34, tx('CHECKPOINT SALVO', 'CHECKPOINT SAVED'), '#7ee8fa');
    }
  }

  private clearDlc3Checkpoint() {
    this.dlc3Checkpoint = null;
    try {
      window.localStorage.removeItem(this.dlc3CheckpointKey);
    } catch {
      // ignore storage errors
    }
  }

  private restoreDlc3Checkpoint(): boolean {
    if (!this.isDlc3Active() || !this.dlc3State) return false;
    let cp = this.dlc3Checkpoint;
    if (!cp) {
      try {
        const raw = window.localStorage.getItem(this.dlc3CheckpointKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.seedText === this.seedText && Array.isArray(parsed.players)) {
            cp = parsed;
          }
        }
      } catch {
        // ignore invalid saved state
      }
    }
    if (!cp) return false;

    const st = this.dlc3State;
    this.status = 'PLAYING';
    this.showGameOverOverlay = false;
    this.gameOverReason = null;
    this.defeatDelayTimer = 0;
    this.dlc3CutsceneDirector = null;
    this.dlc3CutsceneOnComplete = null;
    this.dlc3Transition = null;
    this.dlc3EndTriggered = false;
    this.dlc3BorderTriggered = cp.dlc3BorderTriggered;
    this.roundElapsed = cp.roundElapsed;
    this.kills = cp.kills;
    this.itemsCollected = cp.itemsCollected;
    this.clearInputs();
    this.prevActionDown.clear();
    this.prevShootDown.clear();

    st.phase = cp.phase;
    st.segment = cp.segment;
    st.breathSeconds = Math.max(18, cp.breathSeconds);
    st.battery = Math.max(35, cp.battery);
    st.cars = cp.cars.map((c) => ({ ...c }));
    st.activeAlarmLabel = null;
    st.activeAlarmTimer = 0;
    st.hordeSideBias = null;
    st.hordeSideBiasTimer = 0;
    st.defeatDetail = null;
    if (this.dlcRuntime) {
      this.dlcRuntime.phase = cp.phase;
    }

    this.zombies = [];
    this.bullets = [];
    this.acidSpits = [];
    this.particles = [];
    this.boneDebris = [];
    this.floatingTexts = [];
    this.lightPulses = [];
    this.groundWeapons = [];
    this.thrownDynamites = [];
    this.groundFireHazards = [];
    this.screenShake = 0;
    this.spawnTimer = 1.6;

    this.players.forEach((p, idx) => {
      const saved = cp!.players.find((sp) => sp.id === p.id) ?? cp!.players[idx];
      p.alive = true;
      p.downed = false;
      p.eliminated = false;
      p.carriedByPlayerId = null;
      p.carryingPlayerId = null;
      if (saved) {
        p.x = saved.x;
        p.y = saved.y;
        p.maxHp = saved.maxHp;
        p.hp = saved.hp > 0 ? saved.hp : Math.max(1, Math.ceil(saved.maxHp * 0.5));
        p.secondaryWeapon = saved.secondaryWeapon;
        p.score = saved.score;
        p.kills = saved.kills;
        p.fuelDelivered = saved.fuelDelivered;
      } else {
        p.hp = p.maxHp;
      }
      p.vx = 0;
      p.vy = 0;
      p.knockVx = 0;
      p.knockVy = 0;
      p.reloadTimer = 0;
      p.weaponChargeTimer = 0;
      p.stunTimer = 0;
      p.invulnTimer = 1.6;
    });

    if (this.dlc3GroundChunks.length === 0) {
      this.buildDlc3CorridorScene(true);
      st.cars = cp.cars.map((c) => ({ ...c }));
    }
    this.updateCamera(0, true);
    this.startDlc3FadeTransition({ startInFadeIn: true, inDuration: 0.45 });
    this.pushHud(true);
    return true;
  }

  private positionDlc3PlayersAt(baseX: number, baseY: number) {
    this.players.forEach((pl, i) => {
      pl.x = baseX + (i % 2) * 20;
      pl.y = baseY + Math.floor(i / 2) * 22;
      pl.vx = 0;
      pl.vy = 0;
      pl.knockVx = 0;
      pl.knockVy = 0;
      pl.aimAngle = 0;
      pl.lastMoveAngle = 0;
    });
    this.updateCamera(0, true);
  }

  private buildDlc3CorridorScene(rebuildGround = true) {
    const st = this.dlc3State;
    if (!st) return;

    const cars: Dlc3TrafficCar[] = [];
    const lamps: Dlc3StreetLamp[] = [];
    let carId = 1;

    const laneYs = [148, 214, 270, 326, 392];
    const strongWeapons: WeaponId[] = ['shotgun', 'crossbow', 'chainsaw', 'nailgun', 'flaregun', 'slingshot', 'bow'];
    let weaponPickIdx = 0;

    const addCar = (
      x: number,
      y: number,
      segment: Dlc3TrafficCar['segment'],
      opts?: Partial<Dlc3TrafficCar>
    ) => {
      const idx = carId++;
      const hasAlarm = opts?.hasAlarm ?? false;
      const hasPresent = opts?.hasPresent ?? false;
      let lootKind: Dlc3LootKind = opts?.lootKind ?? 'inhaler';
      if (!opts?.lootKind) {
        const mod = idx % 5;
        lootKind =
          mod === 0 || mod === 3
            ? 'inhaler'
            : mod === 1
              ? 'battery_cell'
              : mod === 2
                ? 'heart'
                : 'weapon';
      }
      const lootWeaponId =
        lootKind === 'weapon'
          ? opts?.lootWeaponId ?? strongWeapons[weaponPickIdx++ % strongWeapons.length]
          : undefined;
      cars.push({
        id: idx,
        x,
        y,
        width: opts?.width ?? 68,
        height: opts?.height ?? 30,
        angle: opts?.angle ?? ((this.matchRng() - 0.5) * 0.14),
        variant: idx % 3,
        colorVariant: opts?.colorVariant ?? (idx % 6),
        segment,
        state: opts?.state ?? 'intact',
        hp: opts?.hp ?? 5,
        maxHp: opts?.maxHp ?? 5,
        hitFlash: 0,
        hasAlarm,
        alarmActiveTimer: 0,
        alarmSide:
          opts?.alarmSide ??
          (['left', 'right', 'top', 'bottom'][idx % 4] as Dlc3AlarmSide),
        hasPresent,
        presentColor: idx % 3,
        lootKind,
        lootWeaponId,
        lootProgress: 0,
        burnTimer: 0,
        maxBurnTimer: 3.5,
        isStarterCar: opts?.isStarterCar ?? false,
      });
    };

    // Jessica's stalled starter car
    addCar(172, 268, 'forest_edge', {
      angle: -0.04,
      colorVariant: 1,
      hasAlarm: false,
      hasPresent: false,
      isStarterCar: true,
      hp: 8,
      maxHp: 8,
    });

    // Segment 1 (0..4560): Orla da floresta — doubled again, spaced cars, tutorial of alarms & breath
    const seg1LootCycle: Dlc3LootKind[] = [
      'inhaler',
      'weapon',
      'battery_cell',
      'inhaler',
      'heart',
      'battery_cell',
    ];
    const seg1Weapons: WeaponId[] = ['shotgun', 'flaregun', 'nailgun', 'crossbow'];
    const seg1YPattern = [205, 346, 158, 282, 386, 204, 332, 168, 274, 390, 196, 318];
    for (let i = 0; i < 24; i++) {
      const x = 380 + Math.round((i / 23) * (DLC3_SEG1_END - 520));
      const y = seg1YPattern[i % seg1YPattern.length];
      const lootKind = seg1LootCycle[i % seg1LootCycle.length];
      addCar(x, y, 'forest_edge', {
        hasPresent: true,
        hasAlarm: i % 2 === 1,
        lootKind,
        lootWeaponId:
          lootKind === 'weapon' ? seg1Weapons[Math.floor(i / 6) % seg1Weapons.length] : undefined,
        alarmSide: 'right',
      });
    }

    // Segment 2 (4560..9360): Miolo engarrafado — bumper-to-bumper jam across doubled 4800px highway
    const seg2ColumnCount = 36;
    const seg2StartX = DLC3_SEG1_END + 100;
    const seg2EndX = DLC3_SEG2_END - 120;
    for (let colIdx = 0; colIdx < seg2ColumnCount; colIdx++) {
      const colX = Math.round(
        seg2StartX + (colIdx / Math.max(1, seg2ColumnCount - 1)) * (seg2EndX - seg2StartX)
      );
      // Leave at least 2 navigable lane gaps per column so corridor never deadlocks
      const gapLaneA = colIdx % 5;
      const gapLaneB = (colIdx + 2) % 5;
      laneYs.forEach((ly, laneIdx) => {
        if (laneIdx === gapLaneA || laneIdx === gapLaneB) return;
        const jitterX = colX + Math.round((this.matchRng() - 0.5) * 20);
        const jitterY = ly + Math.round((this.matchRng() - 0.5) * 10);
        const hasPresent = (colIdx + laneIdx) % 2 === 0;
        const hasAlarm = hasPresent && (colIdx + laneIdx) % 3 === 0;
        const lootKind: Dlc3LootKind =
          colIdx % 2 === 0 && laneIdx === (colIdx + 1) % 5
            ? 'inhaler'
            : (colIdx + laneIdx) % 4 === 0
              ? 'weapon'
              : (colIdx + laneIdx) % 2 === 0
                ? 'battery_cell'
                : 'heart';
        addCar(jitterX, jitterY, 'traffic_core', {
          hasPresent,
          hasAlarm,
          lootKind,
          hp: 4,
          maxHp: 4,
          alarmSide: 'right',
        });
      });
    }

    // Segment 3 (9360..13680): Entrada urbana — snowy boulevard, flickering street lamps, fewer cars, distant inhalers
    const seg3LootCycle: Dlc3LootKind[] = [
      'inhaler',
      'battery_cell',
      'weapon',
      'inhaler',
      'heart',
    ];
    const seg3Weapons: WeaponId[] = ['crossbow', 'nailgun', 'chainsaw', 'shotgun'];
    const seg3YPattern = [196, 356, 274, 172, 368, 214, 332, 176, 356, 254];
    for (let i = 0; i < 20; i++) {
      const x = DLC3_SEG2_END + 180 + Math.round((i / 19) * (this.width - DLC3_SEG2_END - 530));
      const y = seg3YPattern[i % seg3YPattern.length];
      const lootKind = seg3LootCycle[i % seg3LootCycle.length];
      addCar(x, y, 'city_entrance', {
        hasPresent: true,
        hasAlarm: i % 3 !== 1,
        lootKind,
        lootWeaponId:
          lootKind === 'weapon' ? seg3Weapons[Math.floor(i / 5) % seg3Weapons.length] : undefined,
        alarmSide: 'right',
      });
    }

    // Street lamps along Segment 3 curbs
    for (let lx = DLC3_SEG2_END + 80; lx <= this.width - 100; lx += 220) {
      lamps.push({
        x: lx,
        y: 88,
        lit: (Math.floor(lx / 220) % 3) !== 1,
        flickerSeed: lx * 0.017,
      });
      lamps.push({
        x: lx + 110,
        y: this.height - 64,
        lit: (Math.floor(lx / 220) % 2) === 0,
        flickerSeed: lx * 0.031 + 1.5,
      });
    }

    st.cars = cars;
    st.streetLamps = lamps;

    // Evenly distributed emergency breath/battery pickups across the full 13680px corridor
    this.items = [];
    for (let i = 0; i < 20; i++) {
      const px = Math.round(920 + (i / 19) * (this.width - 1400));
      const py = [268, 214, 336, 168, 286][i % 5];
      this.items.push({
        id: this.nextEntityId++,
        x: px,
        y: py,
        kind: i % 4 === 2 ? 'battery_cell' : 'inhaler',
        bobPhase: (i * 0.7) % (Math.PI * 2),
        life: 999,
      });
    }

    this.obstacles = [];
    this.editorObstacles = [];
    this.lanObstacleRev += 1;
    this.zombies = [];
    this.bullets = [];
    this.acidSpits = [];
    this.groundFireHazards = [];
    this.thrownDynamites = [];
    this.spawnTimer = 1.4;

    if (rebuildGround || this.dlc3GroundChunks.length === 0) {
      this.groundCanvas = null;
      this.dlc3GroundChunks = [];
      for (let startX = 0; startX < this.width; startX += this.dlc3ChunkWidth) {
        const sliceW = Math.min(this.dlc3ChunkWidth, this.width - startX);
        this.dlc3GroundChunks.push(
          buildDlc3CorridorGroundSlice(
            startX,
            sliceW,
            this.height,
            this.mapSeed,
            DLC3_SEG1_END,
            DLC3_SEG2_END,
            this.width
          )
        );
      }
    }
  }

  private startDlc3CorridorMatch(setup: MatchSetupConfig) {
    this.width = DLC3_WORLD_WIDTH;
    this.height = DLC3_WORLD_HEIGHT;
    this.cameraX = 0;
    this.cameraY = 0;
    this.battleCampfires = [];
    this.battleWinnerPlayerId = null;
    this.lanClientBattleLeaderboard = [];

    this.isCustomBattleActive = false;
    this.activeStage = 1;
    this.lastMatchSetup = {
      ...setup,
      selectedAreaId: 'pines_2',
      selectedStage: 1,
      selectedDlcId: 'pines_2_dlc_3',
      soloCharacter: 'jessica',
      soloWeapon: 'starter',
      coopCharacters: [
        'jessica',
        setup.coopCharacters[1] ?? 'blue',
        setup.coopCharacters[2] ?? 'green',
        setup.coopCharacters[3] ?? 'gold',
      ],
    };
    this.activeMatchMode = setup.mode === 'coop' ? 'coop' : 'solo';
    this.editorScenario = 'forest';
    this.editorLightSourceKind = 'campfire';
    soundEngine.unlock();
    this.activePresetId = null;
    this.setActiveArenaName(() =>
      setup.mode === 'coop'
        ? `DLC 3 (${setup.coopPlayerCount}P Co-op)`
        : tx('DLC 3 · Congestionamento', 'DLC 3 · Gridlock')
    );
    this.activePlayerCount = setup.mode === 'coop' ? setup.coopPlayerCount : 1;
    this.activeFriendlyFire = setup.mode === 'coop' ? setup.friendlyFire : false;

    const cleanSeed = setup.seedText.trim() || generateRandomSeed();
    this.persistLastTitleArena({ kind: 'forest', seedText: cleanSeed });
    this.seedText = cleanSeed;
    this.mapSeed = hashSeedString(cleanSeed);
    this.matchRng = createSeededRng(this.mapSeed ^ 0x7a9c2e13);

    this.runRecorded = false;
    this.lastMatchSummary = null;
    this.defeatDelayTimer = 0;
    this.showGameOverOverlay = false;
    this.roundDurationSeconds = 360;
    this.status = 'PLAYING';
    this.gameOverReason = null;

    this.activeBarrelSpawns = [];
    this.editorBarrelSpawns = [];
    this.graves = [];
    this.graveyardSpawns = [];
    this.cityStatues = [];
    this.citySnowPatches = [];
    this.cityBones = [];
    this.activeImpalaSpawns = [];
    this.redImpalas = [];
    this.editorWoodpiles = [];
    this.matchWoodpiles = [];
    this.editorZombieSpawns = [];
    this.editorGnawers = [];
    this.editorPlacedZombies = [];
    this.editorItems = [];
    this.editorWeaponDrops = [];
    this.editorLightSources = [];
    this.matchLightSources = [];
    this.editorCampfire = { x: 255, y: 290 };

    const count = this.activePlayerCount;
    const list: Player[] = [];
    for (let i = 0; i < count; i++) {
      const charId: PlayerColorId =
        i === 0 || setup.coopCharacters[i] === 'red'
          ? 'jessica'
          : (setup.coopCharacters[i] ?? (['red', 'blue', 'green', 'gold'][i] as PlayerColorId));
      const pl = this.createPlayerInstance(i + 1, charId, 255 + i * 22, 290 + (i % 2) * 18);
      pl.aimAngle = 0;
      list.push(pl);
    }
    this.players = list;
    this.botAiState.clear();
    this.resetLightRadiusAnimations();
    this.prevActionDown.clear();
    this.prevShootDown.clear();

    this.particles = [];
    this.boneDebris = [];
    this.floatingTexts = [];
    this.lightPulses = [];
    this.groundWeapons = [];
    this.usedWeaponsInCurrentRun.clear();

    this.roundElapsed = 0;
    this.dawnFactor = 0;
    this.fireFuel = 0;
    this.visualFireFuel = 0;
    this.blueFlameTimer = 0;
    this.blueFlameNoDecayTimer = 0;
    this.resetGraveyardEscalationState();
    this.extinguishedTimer = 0;
    this.darknessDefeatTimer = 0;
    this.autoTorchTriggered = false;
    this.itemsCollected = 0;
    this.kills = 0;
    this.lastFireOutBlamePlayerId = null;
    this.completedHordes = 0;
    this.waveBreakTimer = 0;
    this.rareEmberTimer = 999;
    this.screenShake = 0;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualActionDown = false;
    this.dlc3BreathGaspCooldown = 0;
    this.dlc3BorderTriggered = false;
    this.dlc3EndTriggered = false;
    this.dlc3Transition = null;

    this.dlc3State = {
      phase: 'cutscene_intro',
      segment: 'forest_edge',
      breathSeconds: 30,
      maxBreathSeconds: 45,
      battery: 100,
      maxBattery: 100,
      cars: [],
      streetLamps: [],
      borderSignX: DLC3_BORDER_SIGN_X,
      goalX: DLC3_GOAL_X,
      foreshadowStatue: {
        x: DLC3_STATUE_X,
        y: 128,
        flashlightX: DLC3_STATUE_FLASHLIGHT_X,
        flashlightY: 144,
      },
      endingBlackoutTimer: 0,
      endingLanternLit: false,
      visitorAlpha: 0,
      distanceProgress: 0,
      activeAlarmLabel: null,
      activeAlarmTimer: 0,
      hordeSideBias: null,
      hordeSideBiasTimer: 0,
      defeatDetail: null,
    };
    this.buildDlc3CorridorScene(true);
    this.updateCamera(0, true);
  }

  private isPlayerNearDlc3Car(p: Player, car: Dlc3TrafficCar, pad = 26): boolean {
    const dx = p.x - car.x;
    const dy = p.y - car.y;
    const cos = Math.cos(-car.angle);
    const sin = Math.sin(-car.angle);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    return (
      Math.abs(lx) <= car.width * 0.5 + pad &&
      Math.abs(ly) <= car.height * 0.5 + pad
    );
  }

  private getNearestLootableDlc3Car(p: Player): Dlc3TrafficCar | null {
    const st = this.dlc3State;
    if (!st) return null;
    let best: Dlc3TrafficCar | null = null;
    let bestD = Infinity;
    for (const car of st.cars) {
      if (car.state !== 'intact' || !car.hasPresent) continue;
      if (!this.isPlayerNearDlc3Car(p, car, 26)) continue;
      const d = Math.hypot(p.x - car.x, p.y - car.y);
      if (d < bestD) {
        bestD = d;
        best = car;
      }
    }
    return best;
  }

  private lootDlc3Car(car: Dlc3TrafficCar, p: Player) {
    const st = this.dlc3State;
    if (!st || car.state !== 'intact' || !car.hasPresent) return;

    car.hasPresent = false;
    car.state = 'looted';
    car.lootProgress = 0;

    if (car.lootKind === 'inhaler') {
      st.breathSeconds = Math.min(st.maxBreathSeconds, st.breathSeconds + 20);
      soundEngine.playDlc3InhalerPuff();
      this.floatingTexts.push({
        x: p.x,
        y: p.y - 30,
        text: tx('+20s BOMBINHA', '+20s INHALER'),
        color: '#5ce1ff',
        life: 1.0,
        maxLife: 1.0,
        icon: 'inhaler',
      });
    } else if (car.lootKind === 'battery_cell') {
      st.battery = Math.min(st.maxBattery, st.battery + 45);
      soundEngine.playPickup(1);
      this.floatingTexts.push({
        x: p.x,
        y: p.y - 30,
        text: tx('+45% LANTERNA', '+45% FLASHLIGHT'),
        color: '#7ee8fa',
        life: 1.0,
        maxLife: 1.0,
        icon: 'battery_cell',
      });
    } else if (car.lootKind === 'heart') {
      p.hp = Math.min(p.maxHp, p.hp + 1);
      soundEngine.playFireLevelUp();
      this.floatingTexts.push({
        x: p.x,
        y: p.y - 30,
        text: tx('+1 CORAÇÃO', '+1 HEART'),
        color: '#ff5964',
        life: 1.0,
        maxLife: 1.0,
        icon: 'heart',
      });
    } else if (car.lootKind === 'weapon') {
      const wId = car.lootWeaponId ?? 'shotgun';
      const wDef = getWeaponDefinition(wId);
      const dropAtPlayer = p.secondaryWeapon === 'starter' && !p.isBot;
      const dropX = dropAtPlayer
        ? p.x
        : Math.max(40, Math.min(this.width - 40, p.x + 18));
      const dropY = dropAtPlayer
        ? p.y
        : Math.max(48, Math.min(this.height - 44, p.y));
      this.groundWeapons.push({
        id: this.nextEntityId++,
        weaponId: wId,
        x: dropX,
        y: dropY,
        bobPhase: this.matchRng() * Math.PI * 2,
        life: null,
      });
      soundEngine.playPickup(2);
      if (!dropAtPlayer) {
        this.spawnFloatingText(p.x, p.y - 30, wDef.name.toUpperCase(), '#ffd875');
      }
    }

    if (car.hasAlarm) {
      car.alarmActiveTimer = 7.0;
      st.hordeSideBias = 'right';
      st.hordeSideBiasTimer = 8.5;
      st.activeAlarmLabel = tx('ALARME! HORDA À DIREITA!', 'ALARM! HORDE ON RIGHT!');
      st.activeAlarmTimer = 5.5;
      soundEngine.playDlc3CarAlarm();
      this.spawnFloatingText(car.x, car.y - 42, tx('ALARME DISPARADO!', 'ALARM TRIGGERED!'), '#ff8042');
      // Always spawn alarm bursts from the right side of the DLC 3 corridor
      const burstCount = st.segment === 'forest_edge' ? 2 : 3;
      for (let i = 0; i < burstCount; i++) {
        this.spawnDlc3ZombieFromSide('right');
      }
    }
    this.pushHud(true);
  }

  private damageDlc3Car(car: Dlc3TrafficCar, dmg: number, hitX: number, hitY: number) {
    if (car.state === 'wrecked') return;
    this.spawnHitSparks(hitX, hitY, '#ffcf70');
    if (car.state === 'burning') return;

    car.hp = Math.max(0, car.hp - dmg);
    car.hitFlash = 0.14;
    soundEngine.playChop();

    if (car.hp <= 0) {
      car.state = 'burning';
      car.burnTimer = car.maxBurnTimer;
      car.hasPresent = false;
      car.lootProgress = 0;
      car.alarmActiveTimer = 0;
      soundEngine.playDlc3CarIgnite();
      this.spawnFloatingText(car.x, car.y - 30, tx('PEGOU FOGO!', 'ON FIRE!'), '#ff7828');
      this.pushHud(true);
    }
  }

  private explodeDlc3Car(car: Dlc3TrafficCar) {
    const st = this.dlc3State;
    if (!st || car.state === 'wrecked') return;
    car.state = 'wrecked';
    car.hasPresent = false;
    car.lootProgress = 0;
    car.alarmActiveTimer = 0;
    car.burnTimer = 0;

    soundEngine.playDynamiteExplode();
    if (this.settings.screenShake) {
      this.screenShake = Math.max(this.screenShake, 14);
    }
    this.lightPulses.push({
      x: car.x,
      y: car.y,
      radius: 26,
      maxRadius: 210,
      life: 0.65,
      maxLife: 0.65,
    });
    this.emitLanFx('explosion', car.x, car.y, {
      radius: 210,
      power: 14,
      count: 26,
    });
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2 + this.matchRng() * 0.4;
      const spd = 75 + this.matchRng() * 165;
      this.particles.push({
        x: car.x + (this.matchRng() - 0.5) * 18,
        y: car.y - 6 + (this.matchRng() - 0.5) * 12,
        z: 6 + this.matchRng() * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 48 + this.matchRng() * 72,
        color: i % 3 === 0 ? '#ffd875' : i % 2 === 0 ? '#ff6a1a' : '#434854',
        size: i % 2 === 0 ? 4 : 3,
        life: 0.5 + this.matchRng() * 0.35,
        maxLife: 0.85,
        kind: i % 3 === 2 ? 'smoke' : 'ember',
      });
    }

    // Insta-kill zombies within 102px
    for (const z of this.zombies) {
      if (z.hp <= 0 || z.emergeTimer > 0) continue;
      const dx = z.x - car.x;
      const dy = z.y - car.y;
      if (dx * dx + dy * dy <= 102 * 102) {
        const d = Math.hypot(dx, dy) || 1;
        this.hitZombie(z, 9999, car.x, car.y, 1, (dx / d) * 260, (dy / d) * 260, '#ff8c2b');
      }
    }

    // Insta-kill Jessica / players inside lethal blast zone (82px)
    for (const p of this.players) {
      if (!p.alive || p.downed || p.eliminated) continue;
      const dx = p.x - car.x;
      const dy = p.y - car.y;
      if (dx * dx + dy * dy <= 82 * 82) {
        if (!this.isInfiniteHealthCheatActive() && !p.isBot) {
          p.hp = 0;
          p.alive = false;
          p.eliminated = true;
          this.spawnPlayerDeathBones(p);
          st.defeatDetail = 'car_explosion';
          this.triggerGameOver('car_explosion');
          return;
        }
      }
    }

    // Chain-ignite nearby cars within 120px
    for (const other of st.cars) {
      if (other.id === car.id || other.state === 'wrecked' || other.state === 'burning') continue;
      if (Math.hypot(other.x - car.x, other.y - car.y) <= 120) {
        other.state = 'burning';
        other.burnTimer = 0.75;
        other.hasPresent = false;
        other.lootProgress = 0;
        other.alarmActiveTimer = 0;
        soundEngine.playDlc3CarIgnite();
      }
    }
    this.pushHud(true);
  }

  private spawnDlc3ZombieFromSide(_forcedSide?: Dlc3AlarmSide) {
    const st = this.dlc3State;
    if (!st) return;
    const { width: viewW, height: viewH } = this.getActiveViewportSize();
    // All DLC 3 zombies always spawn on the right side so the player never gets ambushed from behind
    const sx = Math.min(this.width - 16, this.cameraX + viewW + 22);
    const sy = 84 + this.matchRng() * (viewH - 168);

    const pool: EnemyKind[] =
      st.segment === 'forest_edge'
        ? ['normal', 'runner']
        : st.segment === 'traffic_core'
          ? ['normal', 'runner', 'spitter', 'tracker']
          : ['normal', 'runner', 'spitter', 'tracker', 'brute'];
    const kind = pickSpawnerZombieKind(pool, this.matchRng);
    const progress = st.segment === 'forest_edge' ? 0.2 : st.segment === 'traffic_core' ? 0.6 : 0.9;
    this.zombies.push(this.createPreparedZombie(kind, sx, sy, false, progress));
  }

  private updateDlc3Corridor(dt: number) {
    const st = this.dlc3State;
    if (!st || this.dlc3CutsceneDirector || this.dlc3Transition) return;

    // 1. Breath countdown (starts at 30s, <=10s panic pulse, 0s asthma defeat)
    if (!this.isInfiniteHealthCheatActive()) {
      st.breathSeconds = Math.max(0, st.breathSeconds - dt);
    }
    this.dlc3BreathGaspCooldown = Math.max(0, this.dlc3BreathGaspCooldown - dt);
    if (st.breathSeconds <= 10 && st.breathSeconds > 0 && this.dlc3BreathGaspCooldown <= 0) {
      this.dlc3BreathGaspCooldown = Math.max(0.7, 0.5 + (st.breathSeconds / 10) * 0.9);
      soundEngine.playDlc3BreathGasp(st.breathSeconds <= 5);
    }
    if (st.breathSeconds <= 0 && !this.isInfiniteHealthCheatActive()) {
      st.defeatDetail = 'asthma_attack';
      soundEngine.playDlc3BreathGasp(true);
      this.triggerGameOver('asthma_attack');
      return;
    }

    // 2. Flashlight battery drain (leaves weak emergency cone when depleted)
    if (st.battery > 0) {
      const prevBat = st.battery;
      st.battery = Math.max(0, st.battery - 1.55 * dt);
      if (prevBat > 0 && st.battery <= 0) {
        soundEngine.playDlc3FlashlightClick(false);
      }
    }

    // 3. Alarm / bias timers & burning cars
    if (st.activeAlarmTimer > 0) {
      st.activeAlarmTimer = Math.max(0, st.activeAlarmTimer - dt);
      if (st.activeAlarmTimer === 0) st.activeAlarmLabel = null;
    }
    if (st.hordeSideBiasTimer > 0) {
      st.hordeSideBiasTimer = Math.max(0, st.hordeSideBiasTimer - dt);
      if (st.hordeSideBiasTimer === 0) st.hordeSideBias = null;
    }

    for (const car of st.cars) {
      if (car.hitFlash > 0) car.hitFlash = Math.max(0, car.hitFlash - dt);
      if (car.alarmActiveTimer > 0) car.alarmActiveTimer = Math.max(0, car.alarmActiveTimer - dt);
      if (car.state === 'burning') {
        car.burnTimer = Math.max(0, car.burnTimer - dt);
        if (Math.random() < dt * 14) {
          this.particles.push({
            x: car.x + (Math.random() - 0.5) * 26,
            y: car.y - 10,
            z: 8 + Math.random() * 10,
            vx: (Math.random() - 0.5) * 24,
            vy: -16 - Math.random() * 18,
            vz: 30 + Math.random() * 25,
            color: Math.random() < 0.65 ? '#ff6b26' : '#ffd54a',
            size: 3,
            life: 0.38,
            maxLife: 0.38,
            kind: 'ember',
          });
        }
        if (car.burnTimer <= 0) {
          this.explodeDlc3Car(car);
          if ((this.status as GameStatus) !== 'PLAYING') return;
        }
      }
    }

    // 4. Segment transitions & ending trigger based on lead player X
    const living = this.players.filter((pl) => pl.alive && !pl.downed && !pl.eliminated);
    const leadX =
      living.length > 0 ? Math.max(...living.map((pl) => pl.x)) : 255;
    st.distanceProgress = Math.max(0, Math.min(1, (leadX - 240) / Math.max(1, st.goalX - 240)));

    const segCfg = getDlc3SegmentByX(leadX);
    if (segCfg.id !== st.segment) {
      if (segCfg.id === 'traffic_core') {
        st.segment = segCfg.id;
        st.phase = 'segment_2_traffic';
        if (this.dlcRuntime) this.dlcRuntime.phase = 'segment_2_traffic';
        this.spawnFloatingText(leadX, 160, tx('MIOLO ENGARRAFADO!', 'GRIDLOCK CORE!'), '#ffd875');
        this.pushHud(true);
      } else if (segCfg.id === 'city_entrance' && !this.dlc3BorderTriggered) {
        this.dlc3BorderTriggered = true;
        this.startDlc3FadeTransition({
          outDuration: 0.55,
          onMidpoint: () => {
            this.resetDlc3SceneEntities(false);
            if (this.dlc3State) {
              this.dlc3State.phase = 'cutscene_border';
              this.dlc3State.segment = 'city_entrance';
            }
            if (this.dlcRuntime) this.dlcRuntime.phase = 'cutscene_border';
            this.cutsceneFadeAlpha = 0;
            this.dlc3Transition = null;
            this.startDlc3Director('border_sign', true, () => {
              this.resetDlc3SceneEntities(false);
              if (this.dlc3State) {
                this.dlc3State.phase = 'segment_3_city';
                this.dlc3State.segment = 'city_entrance';
                this.positionDlc3PlayersAt(this.dlc3State.borderSignX + 72, 286);
              }
              if (this.dlcRuntime) this.dlcRuntime.phase = 'segment_3_city';
              this.saveDlc3Checkpoint();
              this.startDlc3FadeTransition({
                startInFadeIn: true,
                inDuration: 0.45,
              });
            });
          },
        });
        return;
      }
    }

    if (leadX >= st.goalX && !this.dlc3EndTriggered) {
      this.dlc3EndTriggered = true;
      this.startDlc3FadeTransition({
        outDuration: 0.6,
        onMidpoint: () => {
          this.resetDlc3SceneEntities(false);
          if (this.dlc3State) {
            this.dlc3State.phase = 'cutscene_final';
          }
          if (this.dlcRuntime) this.dlcRuntime.phase = 'cutscene_final';
          this.cutsceneFadeAlpha = 0;
          this.dlc3Transition = null;
          this.startDlc3Director('final_statue', true, () => {
            if (this.dlc3State) {
              this.dlc3State.endingLanternLit = true;
            }
            this.completeRound();
          });
        },
      });
    }
  }

  public playStandaloneCutscene(cutsceneId: string) {
    if (cutsceneId === 'dlc3_fogueira') {
      this.resetDlcAndCutsceneState(true);
      this.resetArenaViewportDimensions();
      soundEngine.unlock();
      this.isStandaloneCutscenePlayback = true;
      this.activeMatchMode = 'solo';
      this.status = 'PLAYING';
      this.runRecorded = true;
      this.dawnFactor = 0;
      this.roundElapsed = 0;
      soundEngine.setTitleMusicActive(false);
      this.startDlc3Director('gallery_reel', true, () => {
        this.isStandaloneCutscenePlayback = false;
        this.returnToTitle();
      });
      this.pushHud(true);
      return;
    }
    if (cutsceneId === 'dlc2_fogueira') {
      this.resetDlcAndCutsceneState(true);
      this.resetArenaViewportDimensions();
      soundEngine.unlock();
      this.isStandaloneCutscenePlayback = true;
      this.activeMatchMode = 'solo';
      this.status = 'PLAYING';
      this.runRecorded = true;
      this.dawnFactor = 0;
      this.roundElapsed = 0;
      soundEngine.setTitleMusicActive(false);
      this.startDlc2Director('gallery_reel', true, () => {
        this.isStandaloneCutscenePlayback = false;
        this.returnToTitle();
      });
      this.pushHud(true);
      return;
    }
    if (cutsceneId !== 'dlc1_finale') return;
    this.resetDlcAndCutsceneState(true);
    this.resetArenaViewportDimensions();
    soundEngine.unlock();
    this.isStandaloneCutscenePlayback = true;
    this.activeMatchMode = 'solo';
    this.status = 'PLAYING';
    this.runRecorded = true;
    this.dawnFactor = 1.0;
    this.roundElapsed = 0;
    this.dlc1FinaleDirector = new Dlc1FinaleDirector(this.mapSeed || 1337, ARENA_WIDTH, ARENA_HEIGHT);
    soundEngine.setTitleMusicActive(false);
    soundEngine.startDlcFinaleMusic();
    const def = getDlcDefinition('pines_2_dlc_1');
    const epilogueSeq = def.cutscenes.act3_dawn_epilogue;
    if (epilogueSeq) {
      this.startCutscene(epilogueSeq, () => {
        this.finishDlc1FinaleToTitle();
      });
    } else {
      this.finishDlc1FinaleToTitle();
    }
    this.pushHud(true);
  }

  private finishDlc1FinaleToTitle() {
    if (this.status === 'TITLE') return;
    soundEngine.setDlcFinaleMusicActive(false);
    if (this.isStandaloneCutscenePlayback) {
      this.isStandaloneCutscenePlayback = false;
      this.returnToTitle();
      return;
    }
    if (!this.runRecorded) {
      this.runRecorded = true;
      if (this.activeDlcId) {
        const dlcDef = getDlcDefinition(this.activeDlcId);
        recordCampaignDlcClear(dlcDef.areaId, dlcDef.slot);
      }
      this.finalizeMatchResults(true);
    }
    this.returnToTitle();
  }

  private startDlc1CampgroundMatch(setup: MatchSetupConfig) {
    this.resetArenaViewportDimensions();
    this.isCustomBattleActive = false;
    this.activeStage = 1;
    this.lastMatchSetup = {
      ...setup,
      selectedAreaId: 'pines_2',
      selectedStage: 1,
      selectedDlcId: 'pines_2_dlc_1',
      coopCharacters: [...setup.coopCharacters],
    };
    this.activeMatchMode = setup.mode === 'coop' ? 'coop' : 'solo';
    this.editorScenario = 'forest';
    this.editorLightSourceKind = 'campfire';
    soundEngine.unlock();
    this.activePresetId = null;
    this.setActiveArenaName(
      setup.mode === 'coop' ? `DLC 1 (${setup.coopPlayerCount}P Co-op)` : 'DLC 1'
    );
    this.activePlayerCount = setup.mode === 'coop' ? setup.coopPlayerCount : 1;
    this.activeFriendlyFire = setup.mode === 'coop' ? setup.friendlyFire : false;

    const cleanSeed = setup.seedText.trim() || generateRandomSeed();
    this.persistLastTitleArena({ kind: 'forest', seedText: cleanSeed });
    this.seedText = cleanSeed;
    this.mapSeed = hashSeedString(cleanSeed);
    this.matchRng = createSeededRng(this.mapSeed ^ 0x6d2b79f5);

    this.runRecorded = false;
    this.lastMatchSummary = null;
    this.defeatDelayTimer = 0;
    this.showGameOverOverlay = false;

    this.roundDurationSeconds = Math.max(180, setup.durationMinutes * 60);
    this.status = 'PLAYING';
    this.gameOverReason = null;

    // 1. Place Cabin Exterior fixedly at top-center matching cutscene model (gable roof + flag, no protruding log)
    const cabinSide: 'top' | 'bottom' = 'top';
    const cabinX = Math.round(this.width / 2);
    const wallHalfW = 62;
    const wallHalfH = 28;
    const cabinY = 68;
    const doorX = cabinX;
    const doorY = cabinY + wallHalfH + 6;
    this.dlc1CabinExterior = {
      side: cabinSide,
      x: cabinX,
      y: cabinY,
      doorX,
      doorY,
      wallHalfW,
      wallHalfH,
      doorState: 'closed',
      doorOpenProgress: 0,
    };

    // 2. Place 3 campground statues (pointing sentinel + 2 extra statues) with nearly doubled light radius
    const sx = Math.round(this.width / 2 + (this.matchRng() - 0.5) * 70);
    const sy = Math.round(this.height * 0.7 + (this.matchRng() - 0.5) * 24);
    const s2x = Math.round(this.width * 0.25 + (this.matchRng() - 0.5) * 44);
    const s2y = Math.round(this.height * 0.48 + (this.matchRng() - 0.5) * 38);
    const s3x = Math.round(this.width * 0.75 + (this.matchRng() - 0.5) * 44);
    const s3y = Math.round(this.height * 0.52 + (this.matchRng() - 0.5) * 38);
    const statues: Dlc1StatueState[] = [
      {
        id: 1,
        pose: 'pointing',
        x: sx,
        y: sy,
        lightRadius: 104,
        pointingAngle: Math.atan2(doorY - sy, doorX - sx),
        lootHintKind: 'ember',
        lootRespawnTimer: 0,
      },
      {
        id: 2,
        pose: 'lantern_man',
        x: s2x,
        y: s2y,
        lightRadius: 104,
        pointingAngle: -Math.PI / 2,
        lootHintKind: 'heart',
        lootRespawnTimer: 0,
      },
      {
        id: 3,
        pose: 'couple_fire',
        x: s3x,
        y: s3y,
        lightRadius: 104,
        pointingAngle: -Math.PI / 2,
        lootHintKind: 'ember',
        lootRespawnTimer: 0,
      },
    ];
    this.dlc1Statues = statues;

    // 3. Build exclusive campground props + perimeter forest obstacles
    const obs: Obstacle[] = [
      {
        x: cabinX,
        y: cabinY,
        radius: wallHalfW,
        halfW: wallHalfW,
        halfH: wallHalfH,
        kind: 'dlc_cabin_wall',
        variant: 0,
      },
    ];

    const isAreaClear = (x: number, y: number, pad: number): boolean => {
      if (x < 44 || x > this.width - 44 || y < 52 || y > this.height - 44) return false;
      if (Math.hypot(x - doorX, y - doorY) < 76 + pad) return false;
      if (Math.hypot(x - cabinX, y - cabinY) < 92 + pad) return false;
      if (statues.some((st) => Math.hypot(x - st.x, y - st.y) < 42 + pad)) return false;
      return !obs.some((o) => {
        if (o.kind === 'camp_van' || o.kind === 'camp_table' || o.kind === 'dlc_cabin_wall') {
          return (
            Math.abs(x - o.x) < (o.halfW ?? o.radius) + pad + 10 &&
            Math.abs(y - o.y) < (o.halfH ?? 14) + pad + 10
          );
        }
        return Math.hypot(x - o.x, y - o.y) < o.radius + pad + 8;
      });
    };

    // Place a parked camper van in the clearing
    for (let attempt = 0; attempt < 24; attempt++) {
      const vx = Math.round(140 + this.matchRng() * (this.width - 280));
      const vy = Math.round(170 + this.matchRng() * (this.height - 260));
      if (isAreaClear(vx, vy, 22)) {
        obs.push({
          x: vx,
          y: vy,
          radius: 30,
          halfW: 30,
          halfH: 15,
          kind: 'camp_van',
          variant: 0,
        });
        break;
      }
    }

    // Add 1 extra parked van + 2 tents + 2 picnic tables + 3 coolers
    const propSpecs: Array<{
      kind: Obstacle['kind'];
      count: number;
      radius: number;
      halfW?: number;
      halfH?: number;
    }> = [
      { kind: 'camp_van', count: 1, radius: 30, halfW: 30, halfH: 15 },
      { kind: 'camp_tent', count: 2, radius: 17 },
      { kind: 'camp_table', count: 2, radius: 20, halfW: 20, halfH: 10 },
      { kind: 'camp_cooler', count: 3, radius: 10 },
    ];
    for (const spec of propSpecs) {
      let placed = 0;
      for (let attempt = 0; attempt < 40 && placed < spec.count; attempt++) {
        const px = Math.round(92 + this.matchRng() * (this.width - 184));
        const py = Math.round(108 + this.matchRng() * (this.height - 216));
        if (isAreaClear(px, py, spec.radius)) {
          obs.push({
            x: px,
            y: py,
            radius: spec.radius,
            halfW: spec.halfW,
            halfH: spec.halfH,
            kind: spec.kind,
            variant: placed % 4,
          });
          placed += 1;
        }
      }
    }

    // Perimeter & scattered pines / rocks / bushes
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + (this.matchRng() - 0.5) * 0.22;
      const rx = this.width / 2 + Math.cos(ang) * (this.width * 0.45);
      const ry = this.height / 2 + Math.sin(ang) * (this.height * 0.43);
      const px = Math.round(Math.max(40, Math.min(this.width - 40, rx)));
      const py = Math.round(Math.max(48, Math.min(this.height - 40, ry)));
      if (isAreaClear(px, py, 16)) {
        obs.push({
          x: px,
          y: py,
          radius: 14,
          kind: i % 4 === 0 ? 'rock' : 'pine',
          variant: Math.floor(this.matchRng() * 4),
        });
      }
    }
    for (let attempt = 0; attempt < 42; attempt++) {
      const px = Math.round(76 + this.matchRng() * (this.width - 152));
      const py = Math.round(88 + this.matchRng() * (this.height - 176));
      if (Math.hypot(px - this.width / 2, py - this.height / 2) < 95) continue;
      const roll = this.matchRng();
      const kind: Obstacle['kind'] = roll < 0.55 ? 'pine' : roll < 0.8 ? 'rock' : 'bush';
      const r = kind === 'bush' ? 11 : 14;
      if (isAreaClear(px, py, r + 6)) {
        obs.push({
          x: px,
          y: py,
          radius: r,
          kind,
          variant: Math.floor(this.matchRng() * 4),
        });
      }
    }

    // Place 3 static breakable barrels in dark outer corners (non-renewable, hidden from initial center view)
    const cornerZones = [
      { minX: 54, maxX: 118, minY: 58, maxY: 112 },
      { minX: this.width - 118, maxX: this.width - 54, minY: 58, maxY: 112 },
      { minX: 54, maxX: 118, minY: this.height - 112, maxY: this.height - 54 },
      { minX: this.width - 118, maxX: this.width - 54, minY: this.height - 112, maxY: this.height - 54 },
    ];
    for (let i = cornerZones.length - 1; i > 0; i--) {
      const j = Math.floor(this.matchRng() * (i + 1));
      const tmp = cornerZones[i];
      cornerZones[i] = cornerZones[j];
      cornerZones[j] = tmp;
    }
    let placedBarrels = 0;
    for (const cz of cornerZones) {
      if (placedBarrels >= 3) break;
      for (let attempt = 0; attempt < 28; attempt++) {
        const bx = Math.round(cz.minX + this.matchRng() * (cz.maxX - cz.minX));
        const by = Math.round(cz.minY + this.matchRng() * (cz.maxY - cz.minY));
        const outsideStatues = statues.every(
          (st) => Math.hypot(bx - st.x, by - st.y) > st.lightRadius + 46
        );
        const farFromCenter = Math.hypot(bx - this.width / 2, by - this.height / 2) > 250;
        if (outsideStatues && farFromCenter && isAreaClear(bx, by, 14)) {
          obs.push({
            x: bx,
            y: by,
            radius: 12,
            kind: 'barrel',
            variant: placedBarrels % 4,
            hp: 2,
            hitFlash: 0,
            chopProgress: 0,
            shakeTimer: 0,
          });
          placedBarrels += 1;
          break;
        }
      }
    }
    for (let attempt = 0; attempt < 40 && placedBarrels < 3; attempt++) {
      const cornerIdx = attempt % 4;
      const edgeX =
        cornerIdx % 2 === 0 ? 58 + this.matchRng() * 96 : this.width - 58 - this.matchRng() * 96;
      const edgeY =
        cornerIdx < 2 ? 62 + this.matchRng() * 88 : this.height - 62 - this.matchRng() * 88;
      const bx = Math.round(edgeX);
      const by = Math.round(edgeY);
      const outsideStatues = statues.every(
        (st) => Math.hypot(bx - st.x, by - st.y) > st.lightRadius + 24
      );
      if (outsideStatues && isAreaClear(bx, by, 14)) {
        obs.push({
          x: bx,
          y: by,
          radius: 12,
          kind: 'barrel',
          variant: placedBarrels % 4,
          hp: 2,
          hitFlash: 0,
          chopProgress: 0,
          shakeTimer: 0,
        });
        placedBarrels += 1;
      }
    }

    this.activeBarrelSpawns = [];
    this.editorBarrelSpawns = [];
    this.graves = [];
    this.graveyardSpawns = [];
    this.cityStatues = [];
    this.citySnowPatches = [];
    this.cityBones = [];
    this.activeImpalaSpawns = [];
    this.redImpalas = [];
    this.editorWoodpiles = [];
    this.matchWoodpiles = [];
    this.editorZombieSpawns = [];
    this.editorGnawers = [];
    this.editorPlacedZombies = [];
    this.editorItems = [];
    this.editorWeaponDrops = [];
    this.editorObstacles = obs;
    this.obstacles = obs.map((o) => ({ ...o }));
    this.lanObstacleRev += 1;

    // Anchor helper coordinate safely off-campfire (DLC 1 has NO campfire)
    this.editorCampfire = { x: Math.round(this.width / 2), y: Math.round(this.height / 2) };
    this.editorLightSources = [];
    this.matchLightSources = [];

    // 4. Spawn players in clear dark clearing outside statue root radii
    let spawnBaseX = Math.round(this.width / 2);
    let spawnBaseY = Math.round(this.height * 0.42);
    for (let attempt = 0; attempt < 40; attempt++) {
      const tx = Math.round(this.width * 0.34 + this.matchRng() * this.width * 0.32);
      const ty = Math.round(this.height * 0.32 + this.matchRng() * this.height * 0.36);
      const outsideStatues = statues.every((st) => Math.hypot(tx - st.x, ty - st.y) > st.lightRadius + 14);
      if (outsideStatues && isAreaClear(tx, ty, 24)) {
        spawnBaseX = tx;
        spawnBaseY = ty;
        break;
      }
    }

    const count = this.activePlayerCount;
    const charIds =
      setup.mode === 'coop' ? setup.coopCharacters.slice(0, count) : [setup.soloCharacter];
    const offsets = [
      { dx: 0, dy: 0 },
      { dx: -26, dy: 14 },
      { dx: 26, dy: 14 },
      { dx: 0, dy: -26 },
    ];
    const list: Player[] = [];
    for (let i = 0; i < count; i++) {
      const charId = charIds[i] ?? (['red', 'blue', 'green', 'gold'][i] as PlayerColorId);
      const off = offsets[i] ?? offsets[0];
      const pl = this.createPlayerInstance(i + 1, charId, spawnBaseX + off.dx, spawnBaseY + off.dy);
      this.resolveSolidCollisions(pl, 10, true);
      list.push(pl);
    }
    this.players = list;
    this.botAiState.clear();
    this.resetLightRadiusAnimations();
    this.prevActionDown.clear();
    this.prevShootDown.clear();

    this.zombies = [];
    this.bullets = [];
    this.acidSpits = [];
    this.particles = [];
    this.boneDebris = [];
    this.floatingTexts = [];
    this.lightPulses = [];
    this.groundFireHazards = [];
    this.thrownDynamites = [];

    // 5. No stage ground weapon pickups
    this.items = [];
    this.groundWeapons = [];
    this.usedWeaponsInCurrentRun.clear();

    this.roundElapsed = 0;
    this.dawnFactor = 0;
    this.fireFuel = 0;
    this.visualFireFuel = 0;
    this.blueFlameTimer = 0;
    this.blueFlameNoDecayTimer = 0;
    this.resetGraveyardEscalationState();
    this.extinguishedTimer = 0;
    this.darknessDefeatTimer = 0;
    this.autoTorchTriggered = false;
    this.itemsCollected = 0;
    this.kills = 0;
    this.lastFireOutBlamePlayerId = null;

    this.completedHordes = 0;
    this.waveBreakTimer = 0;
    this.currentWaveHordeIndex = 0;
    this.currentWaveTotalHordes = 2;
    this.currentHordeRemainingToSpawn = 0;
    this.currentHordeSpecialsRemaining = 0;
    this.lastSpawnedSpecialKind = null;
    this.hordeGapTimer = 1.4;
    this.wavePostSpawnWait = 0;
    this.spawnTimer = 0.2;
    this.branchSpawnTimer = 28.0;
    this.rareEmberTimer = 999;
    this.dlc1PoseLootRespawnTimer = 28.0;
    this.dlc1DoorAlertTimer = 0;
    this.dlc1CompletedAct1 = false;
    this.screenShake = 0;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualActionDown = false;
    this.activeZombieSpawnIndex = 0;

    // Render forest ground WITHOUT a central campfire dirt circle
    this.groundCanvas = buildGroundCanvas(
      this.width,
      this.height,
      this.obstacles,
      this.mapSeed,
      -9999,
      -9999
    );
    this.pushHud(true);
  }

  public startDlcMatch(setup: MatchSetupConfig, dlcId: DlcId) {
    this.leaveTitleBbCityScene(true);
    this.redImpalaDestroyedThisRun = false;
    const def = getDlcDefinition(dlcId);
    recordCampaignDlcPlayed(def.areaId, def.slot);
    const dlcSetup: MatchSetupConfig = {
      ...setup,
      coopBotCount: 0,
      selectedAreaId: def.areaId,
      selectedStage: 1,
      selectedDlcId: dlcId,
      seedText: setup.seedText.trim() || generateRandomSeed(),
    };
    if (dlcId === 'pines_2_dlc_3') {
      this.clearDlc3Checkpoint();
      this.activeDlcId = dlcId;
      this.startDlc3CorridorMatch(dlcSetup);
      this.setActiveArenaName(() => {
        const d = getDlcDefinition(dlcId);
        return dlcSetup.mode === 'coop' ? `${d.title} (${dlcSetup.coopPlayerCount}P Co-op)` : d.title;
      });
      this.dlcRuntime = {
        dlcId,
        phase: 'cutscene_intro',
        phaseTimer: 0,
        flags: {},
        counters: {},
        triggeredCutscenes: [],
      };
      this.startDlc3Director('intro_car', true, () => {
        this.resetDlc3SceneEntities(false);
        this.positionDlc3PlayersAt(255, 290);
        if (this.dlc3State) {
          this.dlc3State.phase = 'segment_1_forest';
          this.dlc3State.segment = 'forest_edge';
        }
        if (this.dlcRuntime) {
          this.dlcRuntime.phase = 'segment_1_forest';
        }
        this.saveDlc3Checkpoint();
        this.startDlc3FadeTransition({
          startInFadeIn: true,
          inDuration: 0.45,
        });
      });
      this.pushHud(true);
      return;
    }
    if (dlcId === 'pines_2_dlc_2') {
      this.activeDlcId = dlcId;
      this.startDlc2RoadTripMatch(dlcSetup);
      this.setActiveArenaName(() => {
        const d = getDlcDefinition(dlcId);
        return dlcSetup.mode === 'coop' ? `${d.title} (${dlcSetup.coopPlayerCount}P Co-op)` : d.title;
      });
      this.dlcRuntime = {
        dlcId,
        phase: 'cutscene_intro',
        phaseTimer: 0,
        flags: {},
        counters: {},
        triggeredCutscenes: [],
      };
      this.startDlc2Director('intro_departure', true, () => {
        if (this.dlc2State) {
          this.dlc2State.phase = 'leg1_bairro';
        }
        if (this.dlcRuntime) {
          this.dlcRuntime.phase = 'leg1_bairro';
        }
        this.pushHud(true);
      });
      this.pushHud(true);
      return;
    }
    if (dlcId === 'pines_2_dlc_1') {
      this.activeDlcId = dlcId;
      this.startDlc1CampgroundMatch(dlcSetup);
      this.setActiveArenaName(() => {
        const d = getDlcDefinition(dlcId);
        return dlcSetup.mode === 'coop' ? `${d.title} (${dlcSetup.coopPlayerCount}P Co-op)` : d.title;
      });
      this.dlcRuntime = {
        dlcId,
        phase: 'act1_camp',
        phaseTimer: 0,
        flags: {},
        counters: {},
        triggeredCutscenes: [],
        ato23Scaffold: createDefaultDlc1Ato23Scaffold(),
      };
      if (def.cutscenes.intro) {
        this.startCutscene(def.cutscenes.intro);
      }
      this.pushHud(true);
      return;
    }
    if (def.areaId === 'clearing_1') {
      this.startGraveyardMatch(dlcSetup);
    } else if (def.areaId === 'heart_3') {
      this.startCityMatch(dlcSetup);
    } else {
      this.startMatchFromSetup(dlcSetup);
    }
    this.activeDlcId = dlcId;
    this.setActiveArenaName(() => {
      const d = getDlcDefinition(dlcId);
      return dlcSetup.mode === 'coop' ? `${d.title} (${dlcSetup.coopPlayerCount}P Co-op)` : d.title;
    });
    this.dlcRuntime = {
      dlcId,
      phase: 'init',
      phaseTimer: 0,
      flags: {},
      counters: {},
      triggeredCutscenes: [],
    };
    if (def.cutscenes.intro) {
      this.startCutscene(def.cutscenes.intro);
    }
    this.pushHud(true);
  }

  public startMatchFromSetup(setup: MatchSetupConfig) {
    this.leaveTitleBbCityScene(true);
    this.redImpalaDestroyedThisRun = false;
    this.resetDlcAndCutsceneState(true);
    if (setup.selectedAreaId === 'clearing_1') {
      this.startGraveyardMatch(setup);
      return;
    }
    if (setup.selectedAreaId === 'heart_3') {
      this.startCityMatch(setup);
      return;
    }
    this.resetArenaViewportDimensions();
    const stage = Math.max(1, Math.min(6, Math.floor(setup.selectedStage ?? 1)));
    const effectiveDurationMinutes =
      !setup.selectedDlcId && !isDurationChangeUnlocked(loadStageProgress())
        ? 3
        : setup.durationMinutes;
    this.activeStage = stage;
    this.lastMatchSetup = {
      ...setup,
      durationMinutes: effectiveDurationMinutes,
      selectedAreaId: 'pines_2',
      selectedStage: stage,
      selectedDlcId: undefined,
      coopCharacters: [...setup.coopCharacters],
    };
    this.editorScenario = 'forest';
    this.editorLightSourceKind = 'campfire';
    const cleanSeed = setup.seedText.trim() || generateRandomSeed();
    this.persistLastTitleArena({ kind: 'forest', seedText: cleanSeed });
    this.generateProceduralEditorMap(cleanSeed, false, stage);

    const getAreaTitle = () => tx(`Fogueira · Nível ${stage}`, `Campfire · Level ${stage}`);

    const requestedBots =
      setup.selectedDlcId || this.lanRole !== 'none'
        ? 0
        : Math.max(
            0,
            Math.min(setup.mode === 'coop' ? setup.coopPlayerCount - 1 : 3, setup.coopBotCount ?? 0)
          );

    if (setup.mode === 'solo') {
      this.activeMatchMode = 'solo';
      if (requestedBots > 0) {
        const totalCount = Math.max(2, Math.min(4, 1 + requestedBots)) as 2 | 3 | 4;
        const charIds = this.resolveMatchCharactersWithBots(setup, totalCount, requestedBots);
        this.startMatchInternal(
          null,
          () => `${getAreaTitle()} (+${requestedBots} ${requestedBots === 1 ? 'Bot' : 'Bots'})`,
          totalCount,
          charIds,
          false,
          effectiveDurationMinutes,
          cleanSeed
        );
      } else {
        this.pendingTutorialStart =
          stage === 1 &&
          !setup.selectedDlcId &&
          this.lanRole === 'none' &&
          !loadStageProgress().clearedStages.pines_2.includes(1);
        this.startMatchInternal(
          null,
          getAreaTitle,
          1,
          [setup.soloCharacter],
          false,
          effectiveDurationMinutes,
          cleanSeed
        );
      }
    } else {
      const count = setup.coopPlayerCount;
      this.activeMatchMode = 'coop';
      const charIds = this.resolveMatchCharactersWithBots(setup, count, requestedBots);
      this.startMatchInternal(
        null,
        () => `${getAreaTitle()} (${count}P Co-op)`,
        count,
        charIds,
        setup.friendlyFire,
        effectiveDurationMinutes,
        cleanSeed
      );
    }
  }

  public startCityMatch(setup: MatchSetupConfig) {
    this.leaveTitleBbCityScene(true);
    this.redImpalaDestroyedThisRun = false;
    this.resetDlcAndCutsceneState(true);
    this.resetArenaViewportDimensions();
    const stage = Math.max(1, Math.min(6, Math.floor(setup.selectedStage ?? 1)));
    const effectiveDurationMinutes =
      !setup.selectedDlcId && !isDurationChangeUnlocked(loadStageProgress())
        ? 6
        : setup.durationMinutes;
    this.activeStage = stage;
    this.lastMatchSetup = {
      ...setup,
      durationMinutes: effectiveDurationMinutes,
      selectedAreaId: 'heart_3',
      selectedStage: stage,
      selectedDlcId: undefined,
      coopCharacters: [...setup.coopCharacters],
    };
    this.activeMatchMode = 'city';
    this.editorScenario = 'city';
    this.editorLightSourceKind = 'campfire';
    soundEngine.unlock();
    const cityBots = setup.selectedDlcId
      ? 0
      : Math.max(
          0,
          Math.min(setup.mode === 'coop' ? setup.coopPlayerCount - 1 : 3, setup.coopBotCount ?? 0)
        );
    const cityTotalPlayers =
      setup.mode === 'coop'
        ? setup.coopPlayerCount
        : (Math.max(1, Math.min(4, 1 + cityBots)) as 1 | 2 | 3 | 4);
    this.activePresetId = null;
    this.setActiveArenaName(() =>
      setup.mode === 'coop'
        ? tx(
            `Cidade · Nível ${stage} (${setup.coopPlayerCount}P Co-op)`,
            `City · Level ${stage} (${setup.coopPlayerCount}P Co-op)`
          )
        : cityBots > 0
          ? tx(
              `Cidade · Nível ${stage} (+${cityBots} ${cityBots === 1 ? 'Bot' : 'Bots'})`,
              `City · Level ${stage} (+${cityBots} ${cityBots === 1 ? 'Bot' : 'Bots'})`
            )
          : tx(`Cidade · Nível ${stage}`, `City · Level ${stage}`)
    );
    this.activePlayerCount = cityTotalPlayers;
    this.activeFriendlyFire = setup.mode === 'coop' ? setup.friendlyFire : false;

    const cleanSeed = setup.seedText.trim() || generateRandomSeed();
    this.persistLastTitleArena({ kind: 'city', seedText: cleanSeed });
    this.seedText = cleanSeed;
    this.mapSeed = hashSeedString(cleanSeed);
    this.matchRng = createSeededRng(this.mapSeed ^ 0x517cc1b7);

    this.runRecorded = false;
    this.lastMatchSummary = null;
    this.defeatDelayTimer = 0;
    this.showGameOverOverlay = false;

    this.roundDurationSeconds = Math.max(180, effectiveDurationMinutes * 60);
    this.status = 'PLAYING';
    this.gameOverReason = null;

    this.initCityStatuesAndSnow(this.mapSeed, this.roundDurationSeconds, false, stage);
    const cityObstacles = this.generateCityObstacles(this.matchRng);
    cityObstacles.push({
      x: this.width - 54,
      y: 88,
      radius: 13,
      kind: 'chest',
      variant: 0,
      chestMode: 'random',
    });

    this.graves = [];
    this.graveyardSpawns = [];
    this.editorWoodpiles = [];
    this.matchWoodpiles = [];
    this.editorZombieSpawns = [];
    this.editorGnawers = [];
    this.editorPlacedZombies = [];
    this.editorItems = [];
    this.editorWeaponDrops = [];
    this.editorObstacles = cityObstacles;
    this.obstacles = cityObstacles.map((o) => ({ ...o }));
    this.resolveChestsAtMatchStart();
    this.lanObstacleRev += 1;
    // Anchor helper campfire coordinate at top-right statue
    this.editorCampfire = { x: this.width - 96, y: 88 };
    this.editorLightSources = [];
    this.matchLightSources = [];

    const count = this.activePlayerCount;
    const effectiveCityBots = this.lanRole === 'none' ? cityBots : 0;
    const charIds = this.resolveMatchCharactersWithBots(setup, count, effectiveCityBots);
    const spawns = [
      { x: this.width - 148, y: 146 },
      { x: this.width - 196, y: 122 },
      { x: this.width - 122, y: 196 },
      { x: this.width - 186, y: 176 },
    ];
    const list: Player[] = [];
    for (let i = 0; i < count; i++) {
      const charId = charIds[i] ?? (['red', 'blue', 'green', 'gold'][i] as PlayerColorId);
      const sp = spawns[i] ?? spawns[0];
      list.push(this.createPlayerInstance(i + 1, charId, sp.x, sp.y));
    }
    this.players = list;
    this.applyCoopBotsFromSetup(this.lastMatchSetup);
    this.resetLightRadiusAnimations();
    this.prevActionDown.clear();
    this.prevShootDown.clear();
    this.zombies = [];
    this.bullets = [];
    this.acidSpits = [];
    this.particles = [];
    this.boneDebris = [];
    this.floatingTexts = [];
    this.lightPulses = [];
    this.groundFireHazards = [];
    this.thrownDynamites = [];
    this.groundWeapons = [];
    this.usedWeaponsInCurrentRun.clear();

    this.items = [
      { id: this.nextEntityId++, x: this.width - 230, y: 165, kind: 'charcoal', bobPhase: 0, life: 55 },
      { id: this.nextEntityId++, x: 520, y: 245, kind: 'drop', bobPhase: 1.2, life: 55 },
      { id: this.nextEntityId++, x: 375, y: 295, kind: 'moto_part', bobPhase: 2.1, life: 55 },
    ];

    this.roundElapsed = 0;
    this.dawnFactor = 0;
    // Nível 6 inicia com a única estátua apagada
    this.fireFuel = stage === 6 ? 0 : MAX_FIRE_FUEL;
    this.visualFireFuel = stage === 6 ? 0 : MAX_FIRE_FUEL;
    this.blueFlameTimer = 0;
    this.blueFlameNoDecayTimer = 0;
    this.resetGraveyardEscalationState();
    this.extinguishedTimer = 0;
    this.darknessDefeatTimer = 0;
    this.autoTorchTriggered = false;
    this.itemsCollected = 0;
    this.kills = 0;
    this.lastFireOutBlamePlayerId = null;

    this.completedHordes = 0;
    this.waveBreakTimer = 0;
    this.currentWaveHordeIndex = 0;
    this.currentWaveTotalHordes = 2;
    this.currentHordeRemainingToSpawn = 0;
    this.currentHordeSpecialsRemaining = 0;
    this.lastSpawnedSpecialKind = null;
    this.hordeGapTimer = 1.6;
    this.wavePostSpawnWait = 0;
    this.spawnTimer = 0.2;
    this.branchSpawnTimer = 8.0;
    this.rareEmberTimer = 34.0;
    this.screenShake = 0;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualActionDown = false;
    this.activeZombieSpawnIndex = 0;
    this.activeImpalaSpawns = [];
    this.redImpalas = [];
    const hourSec = this.getGameHourSeconds();
    this.redImpalaCooldownTimer = 32 + this.matchRng() * 24;
    if (stage === 2) {
      // Nível 2: primeira chuva de neve aparece logo no início
      const hours = this.matchRng() < 0.55 ? 1 : 2;
      this.snowstormTimer = hours * hourSec;
      this.snowstormIntensity = 0.72;
      this.snowstormSoundTimer = 0.35;
      this.snowstormCooldownTimer = 0;
      soundEngine.playSnowstormGust();
      this.spawnFloatingText(
        this.width / 2,
        72,
        tx(`CHUVA DE NEVE! (${hours}H)`, `SNOWSTORM! (${hours}H)`),
        '#bae6fd'
      );
    } else {
      this.snowstormTimer = 0;
      this.snowstormIntensity = 0;
      this.snowstormSoundTimer = 0;
      this.snowstormCooldownTimer = (1.35 + this.matchRng() * 1.45) * hourSec;
    }

    this.groundCanvas = buildCityGroundCanvas(
      this.width,
      this.height,
      this.obstacles,
      this.citySnowPatches,
      this.cityStatues,
      this.mapSeed,
      this.cityBones
    );
    this.pushHud(true);
  }

  public startGraveyardMatch(setup: MatchSetupConfig) {
    this.leaveTitleBbCityScene(true);
    this.redImpalaDestroyedThisRun = false;
    this.resetDlcAndCutsceneState(true);
    this.resetArenaViewportDimensions();
    const stage = Math.max(1, Math.min(6, Math.floor(setup.selectedStage ?? 1)));
    this.activeStage = stage;
    this.lastMatchSetup = {
      ...setup,
      selectedAreaId: 'clearing_1',
      selectedStage: stage,
      selectedDlcId: undefined,
      coopCharacters: [...setup.coopCharacters],
    };
    this.activeMatchMode = 'graveyard';
    this.editorScenario = 'graveyard';
    this.editorLightSourceKind = 'lamp_post';
    soundEngine.unlock();
    const graveBots = setup.selectedDlcId
      ? 0
      : Math.max(
          0,
          Math.min(setup.mode === 'coop' ? setup.coopPlayerCount - 1 : 3, setup.coopBotCount ?? 0)
        );
    const graveTotalPlayers =
      setup.mode === 'coop'
        ? setup.coopPlayerCount
        : (Math.max(1, Math.min(4, 1 + graveBots)) as 1 | 2 | 3 | 4);
    this.activePresetId = null;
    this.setActiveArenaName(() =>
      setup.mode === 'coop'
        ? tx(
            `Cemitério · Nível ${stage} (${setup.coopPlayerCount}P Co-op)`,
            `Graveyard · Level ${stage} (${setup.coopPlayerCount}P Co-op)`
          )
        : graveBots > 0
          ? tx(
              `Cemitério · Nível ${stage} (+${graveBots} ${graveBots === 1 ? 'Bot' : 'Bots'})`,
              `Graveyard · Level ${stage} (+${graveBots} ${graveBots === 1 ? 'Bot' : 'Bots'})`
            )
          : tx(`Cemitério · Nível ${stage}`, `Graveyard · Level ${stage}`)
    );
    this.activePlayerCount = graveTotalPlayers;
    this.activeFriendlyFire = setup.mode === 'coop' ? setup.friendlyFire : false;
    const cleanSeed = setup.seedText.trim() || generateRandomSeed();
    this.persistLastTitleArena({ kind: 'graveyard', seedText: cleanSeed });
    this.seedText = cleanSeed;
    this.mapSeed = hashSeedString(cleanSeed);
    this.matchRng = createSeededRng(this.mapSeed ^ 0x9e3779b9);

    this.runRecorded = false;
    this.lastMatchSummary = null;
    this.defeatDelayTimer = 0;
    this.showGameOverOverlay = false;

    this.roundDurationSeconds = 999999;
    this.status = 'PLAYING';
    this.gameOverReason = null;
    this.fireFuel = MAX_FIRE_FUEL;
    this.visualFireFuel = MAX_FIRE_FUEL;
    this.blueFlameTimer = 0;
    this.blueFlameNoDecayTimer = 0;
    this.resetGraveyardEscalationState();
    this.extinguishedTimer = 0;
    this.darknessDefeatTimer = 0;
    this.roundElapsed = 0;
    this.kills = 0;
    this.itemsCollected = 0;
    this.completedHordes = 0;
    this.currentWaveHordeIndex = 1;
    this.currentWaveTotalHordes = 999;
    this.currentHordeRemainingToSpawn = 0;
    this.waveBreakTimer = 0;
    this.hordeGapTimer = 2.0;
    this.branchSpawnTimer = 6.0;
    this.rareEmberTimer = 22.0;

    // Clear editor artifacts so woodpiles/spawns from previous sessions don't bleed in
    this.editorWoodpiles = [];
    this.matchWoodpiles = [];
    this.editorZombieSpawns = [];
    this.editorGnawers = [];
    this.editorPlacedZombies = [];
    this.editorItems = [];
    this.editorWeaponDrops = [];

    // Ordered rows and columns of varied graves with wide walkways between them (never on stone paths)
    const graves: Obstacle[] = [];
    let colIdx = 0;
    for (let gx = 135; gx <= 825; gx += 115) {
      let rowIdx = 0;
      for (let gy = 92; gy <= 452; gy += 90) {
        if (
          Math.hypot(gx - 480, gy - 270) > 92 &&
          !isPointOnGraveyardTrail(gx, gy, 480, 270, undefined, 22)
        ) {
          const variant = (colIdx * 3 + rowIdx) % 4;
          graves.push({ x: gx, y: gy, radius: 15, kind: 'tombstone', variant, shakeTimer: 0 });
        }
        rowIdx++;
      }
      colIdx++;
    }
    this.graves = graves;
    this.obstacles = [
      ...graves,
      {
        x: 522,
        y: 234,
        radius: 13,
        kind: 'chest',
        variant: 0,
        chestMode: 'random',
      },
    ];
    this.resolveChestsAtMatchStart();
    this.lanObstacleRev += 1;
    this.editorCampfire = { x: 480, y: 270 };
    this.editorLightSources = [{ x: 480, y: 270, kind: 'lamp_post' }];
    this.matchLightSources = [
      { x: 480, y: 270, kind: 'lamp_post', fuel: MAX_FIRE_FUEL, bounceTimer: 0, prevStageId: 'large' },
    ];

    const count = this.activePlayerCount;
    const effectiveGraveBots = this.lanRole === 'none' ? graveBots : 0;
    const charIds = this.resolveMatchCharactersWithBots(setup, count, effectiveGraveBots);
    const spawns = getCardinalSpawnsAround(480, 270);
    const list: Player[] = [];
    for (let i = 0; i < count; i++) {
      const charId = charIds[i] ?? (['red', 'blue', 'green', 'gold'][i] as PlayerColorId);
      const sp = spawns[i] ?? { x: 480, y: 340 };
      list.push(this.createPlayerInstance(i + 1, charId, sp.x, sp.y));
    }
    this.players = list;
    this.applyCoopBotsFromSetup(this.lastMatchSetup);
    this.resetLightRadiusAnimations();
    this.prevActionDown.clear();
    this.prevShootDown.clear();
    this.zombies = [];
    this.graveyardSpawns = [];
    this.bullets = [];
    this.acidSpits = [];
    this.particles = [];
    this.boneDebris = [];
    this.floatingTexts = [];
    this.lightPulses = [];
    this.items = [
      { id: this.nextEntityId++, x: 422, y: 235, kind: 'match', bobPhase: 0, life: 45 },
      { id: this.nextEntityId++, x: 538, y: 305, kind: 'match', bobPhase: 1.4, life: 45 },
      { id: this.nextEntityId++, x: 480, y: 195, kind: 'charcoal', bobPhase: 2.3, life: 50 },
    ];
    this.groundWeapons = [];
    this.usedWeaponsInCurrentRun.clear();
    this.groundFireHazards = [];
    this.thrownDynamites = [];
    this.activeImpalaSpawns = [];
    this.redImpalas = [];
    this.snowstormTimer = 0;
    this.snowstormIntensity = 0;
    this.snowstormSoundTimer = 0;
    this.groundCanvas = buildGraveyardGroundCanvas(
      this.width,
      this.height,
      this.obstacles,
      this.editorCampfire.x,
      this.editorCampfire.y
    );
    this.pushHud(true);
  }

  private startGraveyardHorde() {
    // Hordes grow each wave, capped at 20 (well below 50 zombies)
    const count = Math.min(20, 5 + this.completedHordes * 2);
    const allKinds: EnemyKind[] = [
      'normal',
      'runner',
      'gnawer',
      'spitter',
      'tracker',
      'brute',
      'extinguisher',
    ];

    const entries: Array<{ kind: EnemyKind; isRed: boolean }> =
      this.isRedLineGraveyardStage()
        ? Array.from({ length: count }, () => ({
            kind: pickSpawnerZombieKind(allKinds, this.matchRng),
            // Níveis 5 e 6 do Cemitério: iniciam na Linha Vermelha com 40% zumbis vermelhos e 60% modo verde
            isRed: this.matchRng() < 0.4,
          }))
        : this.roundElapsed >= 300
          ? this.buildEscalatedHordeEntries(allKinds, count)
          : Array.from({ length: count }, () => {
              const r = this.matchRng();
              let kind: EnemyKind = 'normal';
              if (this.completedHordes >= 3) {
                if (r < 0.14) kind = 'brute';
                else if (r < 0.28) kind = 'spitter';
                else if (r < 0.42) kind = 'runner';
                else if (r < 0.54) kind = 'tracker';
                else if (r < 0.64) kind = 'extinguisher';
              } else if (this.completedHordes >= 1) {
                if (r < 0.22) kind = 'spitter';
                else if (r < 0.44) kind = 'runner';
              } else if (r < 0.22) {
                kind = 'runner';
              }
              return { kind, isRed: false };
            });

    for (const entry of entries) {
      const g = this.graves[Math.floor(this.matchRng() * this.graves.length)];
      if (g) {
        g.shakeTimer = 1.0;
        this.graveyardSpawns.push({
          x: g.x,
          y: Math.min(this.height - 44, g.y + 22),
          timer: 1.0,
          kind: entry.kind,
          isRed: entry.isRed,
        });
      }
    }
  }

  private pickRandomBotCharacters(
    count: number,
    usedIds: Iterable<PlayerColorId>
  ): PlayerColorId[] {
    if (count <= 0) return [];
    const used = new Set<PlayerColorId>(usedIds);
    const pool = CHARACTER_LIST.map((c) => c.id).filter((id) => !used.has(id));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const picked: PlayerColorId[] = [];
    const allIds = CHARACTER_LIST.map((c) => c.id);
    for (let i = 0; i < count; i++) {
      if (pool[i]) {
        picked.push(pool[i]);
      } else {
        picked.push(allIds[Math.floor(Math.random() * allIds.length)]);
      }
    }
    return picked;
  }

  private resolveMatchCharactersWithBots(
    setup: MatchSetupConfig,
    totalCount: number,
    requestedBots: number
  ): PlayerColorId[] {
    const safeTotal = Math.max(1, Math.min(4, totalCount));
    const effectiveBots =
      this.lanRole === 'none' && !setup.selectedDlcId
        ? Math.max(0, Math.min(safeTotal - 1, requestedBots))
        : 0;
    const humanCount = safeTotal - effectiveBots;
    const humanChars: PlayerColorId[] =
      setup.mode === 'coop'
        ? setup.coopCharacters.slice(0, humanCount)
        : [setup.soloCharacter];
    const botNeeded = Math.max(0, safeTotal - humanChars.length);
    const botChars = botNeeded > 0 ? this.pickRandomBotCharacters(botNeeded, humanChars) : [];
    return [...humanChars, ...botChars].slice(0, safeTotal);
  }

  private applyCoopBotsFromSetup(setup: MatchSetupConfig) {
    this.botAiState.clear();
    if (this.lanRole !== 'none' || this.activeMatchMode === 'battle' || this.isDlc1Active()) return;
    if (this.players.length <= 1) return;
    const requestedBots = Math.max(
      0,
      Math.min(
        this.players.length - 1,
        setup.coopBotCount ??
          (this.activeMatchMode === 'custom' ? this.activeSandboxRules.coopBotCount ?? 0 : 0)
      )
    );
    if (requestedBots <= 0) return;
    const diff: BotDifficulty =
      setup.botDifficulty ??
      (this.activeMatchMode === 'custom' ? this.activeSandboxRules.botDifficulty : undefined) ??
      'medium';
    for (let i = 0; i < this.players.length; i++) {
      const isBot = i >= this.players.length - requestedBots;
      this.players[i].isBot = isBot;
      this.players[i].botDifficulty = isBot ? diff : undefined;
    }
  }

  public startSoloBattleMatch(opts: {
    soloCharacter: PlayerColorId;
    scenario: EditorScenario;
    aimPolicy: BattleAimPolicy;
    winRule: BattleWinRule;
    durationMinutes: number;
    botCount: 1 | 2 | 3;
    botDifficulty: BotDifficulty;
    seedText?: string;
  }) {
    this.leaveTitleBbCityScene(true);
    this.redImpalaDestroyedThisRun = false;
    this.resetDlcAndCutsceneState(true);
    this.stopLanSession();
    const cleanSeed = opts.seedText?.trim() || generateRandomSeed();
    const botCount = Math.max(1, Math.min(3, opts.botCount)) as 1 | 2 | 3;
    this.lastSoloBattleConfig = {
      ...opts,
      botCount,
      seedText: cleanSeed,
    };
    this.isCustomBattleActive = false;

    const palette: PlayerColorId[] = ['red', 'blue', 'green', 'gold'];
    const botColors = this.pickRandomBotCharacters(botCount, [opts.soloCharacter]);
    const totalPlayers = 1 + botCount;
    const virtualRoom: LanRoomState = {
      roomId: 'solo_battle',
      hostName: tx('VOCÊ', 'YOU'),
      hostIps: ['127.0.0.1'],
      wsPort: 7777,
      map: {
        source: 'campaign',
        areaId:
          opts.scenario === 'graveyard'
            ? 'clearing_1'
            : opts.scenario === 'city'
              ? 'heart_3'
              : 'pines_2',
        stage: 1,
        title:
          opts.scenario === 'graveyard'
            ? tx('Cemitério', 'Graveyard')
            : opts.scenario === 'city'
              ? tx('Cidade', 'City')
              : tx('Fogueira', 'Campfire'),
        scenario: opts.scenario,
      },
      seedText: cleanSeed,
      friendlyFire: true,
      modifiers: [],
      inMatch: true,
      durationMinutes: opts.durationMinutes,
      gameMode: 'battle',
      battleScenario: opts.scenario,
      battleAimPolicy: this.isTouchMode ? 'nearest' : opts.aimPolicy,
      battleWinRule: opts.winRule,
      slots: ([0, 1, 2, 3] as const).map((slotIdx) => {
        const occupied = slotIdx < totalPlayers;
        const colorId =
          slotIdx === 0
            ? opts.soloCharacter
            : botColors[slotIdx - 1] ?? palette[slotIdx % palette.length];
        const charName = PLAYER_COLORS[colorId]?.name ?? `BOT ${slotIdx}`;
        return {
          slotIndex: slotIdx,
          playerId: slotIdx + 1,
          occupied,
          isHost: slotIdx === 0,
          sessionToken: `bot_${slotIdx}`,
          name: slotIdx === 0 ? tx('VOCÊ', 'YOU') : `${charName} (BOT)`,
          colorId,
          weapon1: 'starter',
          ready: true,
          connected: true,
        };
      }),
    };

    this.battleBotDifficulty = opts.botDifficulty;
    this.startBattleMatch(virtualRoom);
    for (let i = 1; i < this.players.length; i++) {
      this.players[i].isBot = true;
      this.players[i].botDifficulty = opts.botDifficulty;
    }
    this.setActiveArenaName(() => {
      const scen =
        opts.scenario === 'graveyard'
          ? tx('Cemitério', 'Graveyard')
          : opts.scenario === 'city'
            ? tx('Cidade', 'City')
            : tx('Fogueira', 'Campfire');
      return tx(`Batalha Solo · ${scen}`, `Solo Battle · ${scen}`);
    });
    this.pushHud(true);
  }

  private startCustomBattleMatch(
    setup: MatchSetupConfig,
    presetId: string | null,
    arenaName: string | null
  ) {
    soundEngine.unlock();
    const rules = this.activeSandboxRules;
    this.isCustomBattleActive = true;
    this.lastSoloBattleConfig = null;
    this.botAiState.clear();

    this.battleScenario = rules.scenario;
    this.battleAimPolicy = this.isTouchMode ? 'nearest' : (rules.battleAimPolicy ?? 'nearest');
    this.battleWinRule = rules.battleWinRule ?? 'timed';
    this.battleDurationMinutes = Math.max(1, Math.min(20, Math.round(setup.durationMinutes || 5)));
    this.battleBotDifficulty = rules.botDifficulty ?? 'medium';

    this.width = this.width >= BATTLE_ARENA_WIDTH ? BATTLE_ARENA_WIDTH : ARENA_WIDTH;
    this.height = this.height >= BATTLE_ARENA_HEIGHT ? BATTLE_ARENA_HEIGHT : ARENA_HEIGHT;
    this.cameraX = 0;
    this.cameraY = 0;
    this.activeMatchMode = 'battle';
    this.editorScenario = this.battleScenario;
    this.editorLightSourceKind = rules.lightSourceKind;
    this.setActiveArenaName(() =>
      arenaName ? tx(`Batalha · ${arenaName}`, `Battle · ${arenaName}`) : tx('Batalha Personalizada', 'Custom Battle')
    );
    this.activePresetId = presetId;

    this.seedText = setup.seedText.trim() || this.seedText || generateRandomSeed();
    this.mapSeed = hashSeedString(this.seedText);
    this.matchRng = createSeededRng(this.mapSeed ^ 0x6a09e667);

    const botCount = Math.max(1, Math.min(3, rules.battleBotCount ?? 3));
    const humanCount = setup.mode === 'coop' ? Math.max(1, Math.min(4, setup.coopPlayerCount)) : 1;
    const totalPlayers = Math.max(2, Math.min(4, Math.max(humanCount, 1 + botCount))) as 2 | 3 | 4;
    this.activePlayerCount = totalPlayers;
    this.activeFriendlyFire = true;
    this.roundDurationSeconds =
      this.battleWinRule === 'hardcore' ? 999999 : this.battleDurationMinutes * 60;
    this.roundElapsed = 0;
    this.dawnFactor = 0;
    this.fireFuel = MAX_FIRE_FUEL;
    this.visualFireFuel = MAX_FIRE_FUEL;
    this.blueFlameTimer = 0;
    this.blueFlameNoDecayTimer = 0;
    this.resetGraveyardEscalationState();
    this.extinguishedTimer = 0;
    this.darknessDefeatTimer = 0;
    this.autoTorchTriggered = false;
    this.runRecorded = false;
    this.lastMatchSummary = null;
    this.defeatDelayTimer = 0;
    this.showGameOverOverlay = false;
    this.gameOverReason = null;
    this.battleWinnerPlayerId = null;
    this.lanClientBattleLeaderboard = [];
    this.battleBarrelRespawnTimer = 11.0;
    this.battleHeartTimer = 14.0;
    this.battleZombieSpawnTimer = 2.6;
    this.completedHordes = 0;
    this.waveBreakTimer = 0;
    this.kills = 0;
    this.itemsCollected = 0;
    this.lastFireOutBlamePlayerId = null;

    const palette: PlayerColorId[] = ['red', 'blue', 'green', 'gold'];
    const effectiveHumanCount =
      this.lanRole !== 'none' ? Math.min(totalPlayers, humanCount) : 1;
    const baseHumans =
      setup.mode === 'coop' && this.lanRole !== 'none'
        ? setup.coopCharacters.slice(0, effectiveHumanCount)
        : [setup.soloCharacter];
    const charOrder: PlayerColorId[] = [
      ...baseHumans,
      ...this.pickRandomBotCharacters(Math.max(0, totalPlayers - baseHumans.length), baseHumans),
    ];

    const obs = this.editorObstacles.map((o) => ({
      ...o,
      hp: o.kind === 'snowman' ? (o.hp ?? 3) : o.kind === 'barrel' ? (o.hp ?? 2) : o.hp,
      chopProgress: 0,
      shakeTimer: 0,
    }));

    const fallbackSpots =
      this.width >= BATTLE_ARENA_WIDTH
        ? this.getBattleQuadrantCenters()
        : [
            { x: Math.round(this.width * 0.25), y: Math.round(this.height * 0.28) },
            { x: Math.round(this.width * 0.75), y: Math.round(this.height * 0.28) },
            { x: Math.round(this.width * 0.25), y: Math.round(this.height * 0.72) },
            { x: Math.round(this.width * 0.75), y: Math.round(this.height * 0.72) },
          ];
    const campfireCoords: Array<{ x: number; y: number }> = this.editorLightSources
      .slice(0, totalPlayers)
      .map((ls) => ({ x: ls.x, y: ls.y }));
    for (let i = campfireCoords.length; i < totalPlayers; i++) {
      const sp = this.editorPlayerSpawns[i];
      let cx = sp ? sp.x : fallbackSpots[i % fallbackSpots.length].x;
      let cy = sp ? sp.y : fallbackSpots[i % fallbackSpots.length].y;
      for (const spot of fallbackSpots) {
        const farEnough = campfireCoords.every((c) => Math.hypot(c.x - spot.x, c.y - spot.y) > 130);
        if (farEnough) {
          cx = spot.x;
          cy = spot.y;
          break;
        }
      }
      campfireCoords.push({ x: cx, y: cy });
    }

    this.battlePlayerNames.clear();
    this.battleCampfires = campfireCoords.map((coord, idx) => {
      const playerId = idx + 1;
      const colorId = charOrder[idx] ?? palette[idx % palette.length];
      const isHuman = idx < humanCount && (this.lanRole !== 'none' || idx === 0);
      const label = isHuman
        ? humanCount === 1
          ? tx('VOCÊ', 'YOU')
          : `P${playerId}`
        : `${PLAYER_COLORS[colorId]?.name ?? `BOT ${playerId}`} (BOT)`;
      this.battlePlayerNames.set(playerId, label);
      return {
        playerId,
        colorId,
        x: coord.x,
        y: coord.y,
        fuel: MAX_FIRE_FUEL,
        maxFuel: MAX_FIRE_FUEL,
        lit: true,
        darkDamageTimer: 0,
        bounceTimer: 0,
      };
    });

    // Keep custom Battle arenas faithful to the editor layout:
    // only spawn barrels at configured barrelSpawns instead of injecting random barrels.
    this.activeBarrelSpawns = this.editorBarrelSpawns.map((bs) => ({ ...bs }));
    const existingBarrels = obs.filter((o) => o.kind === 'barrel').length;
    if (this.activeBarrelSpawns.length > 0) {
      const targetBarrels = Math.min(20, this.activeBarrelSpawns.length * 2);
      for (let b = existingBarrels; b < targetBarrels; b++) {
        const sp = this.activeBarrelSpawns[b % this.activeBarrelSpawns.length];
        if (!sp) continue;
        const nearObs = obs.some((o) => Math.hypot(sp.x - o.x, sp.y - o.y) < o.radius + 20);
        if (!nearObs) {
          obs.push({
            x: sp.x,
            y: sp.y,
            radius: 12,
            kind: 'barrel',
            variant: b % 4,
            hp: 2,
            hitFlash: 0,
            chopProgress: 0,
            shakeTimer: 0,
          });
        }
      }
    }

    this.obstacles = obs;
    this.resolveChestsAtMatchStart();
    this.lanObstacleRev += 1;
    this.graves = obs.filter((o) => o.kind === 'tombstone');
    this.graveyardSpawns = [];
    this.cityStatues = [];
    this.citySnowPatches = this.editorSnowPatches.map((sp) => ({ ...sp }));
    this.cityBones = this.editorCityBones.map((b) => ({ ...b }));
    this.dlc1Statues = this.editorDlcStatues.map((st) => ({ ...st }));
    this.customDlcCabins = this.editorDlcCabins.map((c) => ({ ...c }));
    this.activeImpalaSpawns = this.editorImpalaSpawns.map((imp) => ({ ...imp }));
    this.redImpalas = [];
    this.matchWoodpiles = [];

    this.items = this.editorItems.map((it) => ({
      id: this.nextEntityId++,
      x: it.x,
      y: it.y,
      kind: it.kind,
      bobPhase: this.matchRng() * Math.PI * 2,
      life: 120,
    }));
    this.groundWeapons = this.editorWeaponDrops.map((wd) => ({
      id: this.nextEntityId++,
      weaponId: wd.weaponId,
      x: wd.x,
      y: wd.y,
      bobPhase: this.matchRng() * Math.PI * 2,
      life: null,
      angle: wd.angle ?? 0,
    }));
    this.zombies = [
      ...this.editorGnawers.map((g) => this.createPreparedZombie('gnawer', g.x, g.y, false, 0)),
      ...this.editorPlacedZombies.map((pz) =>
        this.createPreparedZombie(pz.kind, pz.x, pz.y, false, 0)
      ),
    ];
    this.bullets = [];
    this.acidSpits = [];
    this.groundFireHazards = [];
    this.thrownDynamites = [];
    this.descendingStars = [];
    this.lightPulses = [];
    this.floatingTexts = [];
    this.particles = [];
    this.boneDebris = [];

    const starterReload = getWeaponDefinition('starter').reloadSeconds;
    const maxHp = Math.max(1, Math.min(10, Math.round(rules.playerMaxHp || PLAYER_MAX_HP)));
    this.players = this.battleCampfires.map((bf, idx) => {
      const explicitSpawn = this.editorPlayerSpawns[idx];
      const sx = explicitSpawn
        ? Math.max(40, Math.min(this.width - 40, explicitSpawn.x))
        : Math.max(40, Math.min(this.width - 40, bf.x));
      const sy = explicitSpawn
        ? Math.max(48, Math.min(this.height - 40, explicitSpawn.y))
        : Math.max(48, Math.min(this.height - 40, bf.y + 54));
      const pl = this.createPlayerInstance(bf.playerId, bf.colorId, sx, sy);
      const isHuman = idx < humanCount && (this.lanRole !== 'none' || idx === 0);
      pl.hp = maxHp;
      pl.maxHp = maxHp;
      pl.isBot = !isHuman;
      pl.botDifficulty = !isHuman ? this.battleBotDifficulty : undefined;
      pl.slots = ['axe', 'torch', 'starter', 'axe'];
      pl.secondaryWeapon = 'starter';
      pl.activeWeaponSlot = 2;
      pl.activeSecondaryIndex = 0;
      pl.reloadDuration = starterReload;
      pl.reloadTimer = 0;
      pl.torchActive = true;
      pl.pvpKills = 0;
      pl.pvpDeaths = 0;
      pl.pvpDamageDealt = 0;
      pl.barrelsBroken = 0;
      pl.campfireLitSeconds = 0;
      pl.respawnTimer = 0;
      return pl;
    });

    this.prevActionDown.clear();
    this.prevShootDown.clear();
    this.snowstormTimer = 0;
    this.snowstormIntensity = 0;
    this.snowstormSoundTimer = 0;
    this.snowstormCooldownTimer = 75;
    this.redImpalaCooldownTimer = 36;
    this.status = 'PLAYING';
    this.clearInputs();
    this.rebuildActiveGroundCanvas();
    this.updateCamera(0, true);
    this.pushHud(true);
  }

  public startCustomMatch(
    setup: MatchSetupConfig,
    presetId: string | null = this.activePresetId,
    arenaName: string | null = this.activeArenaName
  ) {
    this.leaveTitleBbCityScene(true);
    this.redImpalaDestroyedThisRun = false;
    this.resetDlcAndCutsceneState(true);
    this.lastSoloBattleConfig = null;
    this.isCustomBattleActive = false;
    this.lastMatchSetup = {
      ...setup,
      selectedDlcId: undefined,
      coopCharacters: [...setup.coopCharacters],
    };
    this.activeSandboxRules = normalizeSandboxRules(
      {
        ...this.editorSandboxRules,
        scenario: this.editorScenario,
        lightSourceKind: this.editorLightSourceKind,
      },
      this.editorScenario
    );
    this.persistLastTitleArena({
      kind: 'custom',
      seedText: this.seedText,
      layout: this.exportPresetLayout(),
    });
    if (this.activeSandboxRules.gameMode === 'battle') {
      this.startCustomBattleMatch(setup, presetId, arenaName);
      return;
    }
    this.resetArenaViewportDimensions();
    this.activeMatchMode = 'custom';
    const sandboxBots = Math.max(0, Math.min(3, this.activeSandboxRules.coopBotCount ?? 0));
    const effectiveCoop = setup.mode === 'coop' || sandboxBots > 0;
    const count = effectiveCoop
      ? (Math.max(
          2,
          Math.min(
            4,
            Math.max(setup.mode === 'coop' ? setup.coopPlayerCount : 1 + sandboxBots, 1 + sandboxBots)
          )
        ) as 2 | 3 | 4)
      : 1;
    const chars = effectiveCoop
      ? this.resolveMatchCharactersWithBots(setup, count, sandboxBots)
      : [setup.soloCharacter];
    this.startMatchInternal(
      presetId,
      () => arenaName ?? tx('Arena Personalizada', 'Custom Arena'),
      count,
      chars,
      effectiveCoop ? setup.friendlyFire : false,
      setup.durationMinutes,
      this.seedText
    );
  }

  public restartCurrentMode() {
    this.redImpalaDestroyedThisRun = false;
    if (this.activeDlcId === 'pines_2_dlc_3' && this.restoreDlc3Checkpoint()) {
      return;
    }
    if (this.activeDlcId) {
      this.startDlcMatch(this.lastMatchSetup, this.activeDlcId);
      return;
    }
    if (this.activeMatchMode === 'battle') {
      if (this.lastSoloBattleConfig) {
        this.startSoloBattleMatch(this.lastSoloBattleConfig);
      } else if (this.isCustomBattleActive) {
        this.startCustomMatch(this.lastMatchSetup, this.activePresetId, this.activeArenaName);
      }
      return;
    }
    if (this.activeMatchMode === 'custom') {
      this.startCustomMatch(this.lastMatchSetup, this.activePresetId, this.activeArenaName);
    } else if (this.activeMatchMode === 'graveyard') {
      this.startGraveyardMatch(this.lastMatchSetup);
    } else if (this.activeMatchMode === 'city') {
      this.startCityMatch(this.lastMatchSetup);
    } else {
      this.startMatchFromSetup(this.lastMatchSetup);
    }
  }

  private startMatchInternal(
    presetId: string | null,
    arenaName: string | (() => string),
    playerCount: 1 | 2 | 3 | 4,
    characterIds: PlayerColorId[],
    friendlyFire: boolean,
    durationMinutes: number,
    seedText: string
  ) {
    soundEngine.unlock();
    this.activePresetId = presetId;
    this.setActiveArenaName(arenaName);
    this.activePlayerCount = playerCount;
    this.activeFriendlyFire = friendlyFire;
    this.seedText = seedText;
    this.mapSeed = hashSeedString(seedText);
    this.matchRng = createSeededRng(this.mapSeed ^ 0x9e3779b9);

    this.runRecorded = false;
    this.lastMatchSummary = null;
    this.defeatDelayTimer = 0;
    this.showGameOverOverlay = false;

    const isEndlessCustom =
      this.activeMatchMode === 'custom' && this.activeSandboxRules.endlessSurvival;
    this.roundDurationSeconds = isEndlessCustom ? 999999 : Math.max(60, durationMinutes * 60);
    this.status = 'PLAYING';
    this.gameOverReason = null;

    const fallbackSpawns = getCardinalSpawnsAround(this.editorCampfire.x, this.editorCampfire.y);
    const list: Player[] = [];
    for (let i = 0; i < playerCount; i++) {
      const charId = characterIds[i] ?? (['red', 'blue', 'green', 'gold'][i] as PlayerColorId);
      const spawn = this.editorPlayerSpawns[i] ?? fallbackSpawns[i] ?? { x: this.editorCampfire.x, y: this.editorCampfire.y - 64 };
      list.push(this.createPlayerInstance(i + 1, charId, spawn.x, spawn.y));
    }
    this.players = list;
    this.applyCoopBotsFromSetup(this.lastMatchSetup);
    this.resetLightRadiusAnimations();
    this.prevActionDown.clear();
    this.prevShootDown.clear();

    this.graves = [];
    this.graveyardSpawns = [];
    this.customHordeNumber = 0;
    this.customSpawnQueue = [];
    this.customExtraItemTimer = 11.0;
    this.zombies = [
      ...this.editorGnawers.map((g) => this.createPreparedZombie('gnawer', g.x, g.y, false, 0)),
      ...this.editorPlacedZombies.map((pz) =>
        this.createPreparedZombie(pz.kind, pz.x, pz.y, false, 0)
      ),
    ];

    this.bullets = [];
    this.acidSpits = [];
    this.particles = [];
    this.boneDebris = [];
    this.floatingTexts = [];
    this.lightPulses = [];

    this.items = this.editorItems.map((it) => ({
      id: this.nextEntityId++,
      x: it.x,
      y: it.y,
      kind: it.kind,
      bobPhase: this.matchRng() * Math.PI * 2,
      life: 55,
    }));

    const meleeOnly = this.isMeleeOnlyModifierActive();
    this.groundWeapons = this.editorWeaponDrops
      .filter((wd) => !(meleeOnly && getWeaponDefinition(wd.weaponId).removedByMeleeOnly))
      .map((wd) => {
        const def = getWeaponDefinition(wd.weaponId);
        return {
          id: this.nextEntityId++,
          weaponId: wd.weaponId,
          x: wd.x,
          y: wd.y,
          angle: wd.angle,
          bobPhase: this.matchRng() * Math.PI * 2,
          life: def.neverDespawnsOnGround ? null : rollItemDespawnSeconds(this.matchRng),
        };
      });
    this.groundFireHazards = [];
    this.thrownDynamites = [];
    this.usedWeaponsInCurrentRun.clear();

    this.roundElapsed = 0;
    this.dawnFactor = 0;
    this.fireFuel = MAX_FIRE_FUEL;
    this.matchLightSources =
      this.activeMatchMode === 'custom'
        ? this.editorLightSources.map((ls) => ({
            x: ls.x,
            y: ls.y,
            kind: ls.kind,
            fuel: MAX_FIRE_FUEL,
            bounceTimer: 0,
            prevStageId: 'large' as FireStageId,
          }))
        : this.activeMatchMode === 'city'
          ? []
          : [
              {
                x: this.editorCampfire.x,
                y: this.editorCampfire.y,
                kind: this.activeMatchMode === 'graveyard' ? 'lamp_post' : 'campfire',
                fuel: MAX_FIRE_FUEL,
                bounceTimer: 0,
                prevStageId: 'large' as FireStageId,
              },
            ];
    this.matchWoodpiles = this.editorWoodpiles.map((w) => ({ x: w.x, y: w.y, fuel: 16 }));
    this.blueFlameTimer = 0;
    this.blueFlameNoDecayTimer = 0;
    this.resetGraveyardEscalationState();
    this.extinguishedTimer = 0;
    this.darknessDefeatTimer = 0;
    this.autoTorchTriggered = false;

    this.itemsCollected = 0;
    this.kills = 0;
    this.lastFireOutBlamePlayerId = null;

    this.completedHordes = 0;
    this.waveBreakTimer = 0;
    this.currentWaveHordeIndex = 0;
    this.currentWaveTotalHordes = 2;
    this.currentHordeRemainingToSpawn = 0;
    this.currentHordeSpecialsRemaining = 0;
    this.lastSpawnedSpecialKind = null;
    this.hordeGapTimer = 1.6;
    this.wavePostSpawnWait = 0;
    this.spawnTimer = 0.2;

    if (this.pendingTutorialStart) {
      this.pendingTutorialStart = false;
      this.initTutorialRun();
    } else {
      this.resetTutorialState();
    }
    this.branchSpawnTimer = 8.0;
    this.rareEmberTimer = 36.0;
    this.screenShake = 0;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualActionDown = false;
    this.activeZombieSpawnIndex = 0;

    const maxStatueSec = this.getCityStatueMaxSeconds(this.roundDurationSeconds);
    if (this.activeMatchMode === 'custom') {
      this.cityStatues = this.editorCityStatues.map((st, idx) => ({
        id: idx + 1,
        corner: st.corner,
        x: st.x,
        y: st.y,
        lit: st.lit,
        lightFuel: st.lit ? 100 : 0,
        remainingSeconds: maxStatueSec,
        maxSeconds: maxStatueSec,
        igniteProgress: 0,
        bounceTimer: 0,
        destroyed: false,
      }));
      this.citySnowPatches = this.editorSnowPatches.map((sp) => ({ ...sp }));
      this.cityBones = this.editorCityBones.map((b) => ({ ...b }));
      this.activeImpalaSpawns = this.editorImpalaSpawns.map((imp) => ({ ...imp }));
      if (this.activeSandboxRules.scenario === 'city') {
        if (this.cityStatues.length === 0) {
          this.initCityStatuesAndSnow(this.mapSeed, this.roundDurationSeconds);
        } else if (!this.cityStatues.some((st) => st.lit)) {
          this.cityStatues[0].lit = true;
          this.cityStatues[0].lightFuel = 100;
          this.cityStatues[0].remainingSeconds = maxStatueSec;
        }
      }
    } else {
      this.cityStatues = [];
      this.citySnowPatches = [];
      this.cityBones = [];
      this.activeImpalaSpawns = [];
    }

    this.redImpalas = [];
    this.redImpalaCooldownTimer = 30 + this.matchRng() * 24;
    this.snowstormTimer = 0;
    this.snowstormIntensity = 0;
    this.snowstormSoundTimer = 0;
    this.snowstormCooldownTimer = (1.35 + this.matchRng() * 1.45) * this.getGameHourSeconds();

    this.buildArenaFromEditor();
    if (this.activeMatchMode === 'custom') {
      this.activeBarrelSpawns = this.editorBarrelSpawns.map((bs) => ({ ...bs }));
      this.customBarrelRespawnTimer = 8.0;
      if (this.activeBarrelSpawns.length > 0) {
        const initialSpawnBarrels = Math.min(8, this.activeBarrelSpawns.length);
        const lights =
          this.matchLightSources.length > 0
            ? this.matchLightSources.map((ls) => ({ x: ls.x, y: ls.y }))
            : [{ x: this.editorCampfire.x, y: this.editorCampfire.y }];
        const isGrave = this.activeSandboxRules.scenario === 'graveyard';
        for (let b = 0; b < initialSpawnBarrels; b++) {
          this.spawnRandomBarrelOnMap(lights, isGrave);
        }
      }
      const explicitGraves = this.obstacles.filter(
        (o) => o.kind === 'tombstone' && o.isGraveSpawner
      );
      if (explicitGraves.length > 0) {
        this.graves = explicitGraves;
      } else if (this.activeSandboxRules.spawnFromGraves) {
        this.graves = this.obstacles.filter((o) => o.kind === 'tombstone');
      }
    } else {
      this.activeBarrelSpawns = [];
    }
    this.resolveChestsAtMatchStart();
    this.pushHud(true);
  }

  private createPlayerInstance(
    id: number,
    colorId: PlayerColorId,
    x: number,
    y: number
  ): Player {
    const maxHp =
      this.activeMatchMode === 'custom'
        ? Math.max(1, Math.min(10, Math.round(this.activeSandboxRules.playerMaxHp)))
        : PLAYER_MAX_HP;
    const slotIdx = Math.max(0, id - 1);
    const chosenWeapon1: WeaponId = this.isDlc3Active()
      ? 'starter'
      : this.activePlayerCount > 1
        ? this.lastMatchSetup.coopWeapons?.[slotIdx] ?? 'starter'
        : this.lastMatchSetup.soloWeapon ?? 'starter';
    const isDlc1 = this.isDlc1Active();
    const isDlc3 = this.isDlc3Active();
    const slots: [WeaponId, WeaponId, WeaponId, WeaponId] = [
      'axe',
      isDlc1 || isDlc3 ? 'axe' : 'torch',
      chosenWeapon1,
      chosenWeapon1,
    ];
    const meleeOnly = this.isMeleeOnlyModifierActive();
    let chosenWeapon: WeaponId | null = chosenWeapon1;
    const initialSlot = 2;
    if (meleeOnly && getWeaponDefinition(chosenWeapon1).removedByMeleeOnly) {
      chosenWeapon = null;
    }
    const initialReload = chosenWeapon
      ? getWeaponDefinition(chosenWeapon).reloadSeconds
      : getWeaponDefinition('axe').reloadSeconds;
    const hasNoTorches = this.lastMatchSetup.modifiers?.includes('no_torches');
    const hasTorch = !isDlc1 && !isDlc3 && !hasNoTorches && slots.includes('torch');

    return {
      id,
      colorId,
      x,
      y,
      vx: 0,
      vy: 0,
      knockVx: 0,
      knockVy: 0,
      stunTimer: 0,
      hp: maxHp,
      maxHp,
      alive: true,
      downed: false,
      eliminated: false,
      reviveProgress: 0,
      sacrificeProgress: 0,
      carryingPlayerId: null,
      carriedByPlayerId: null,
      aimAngle: -Math.PI / 2,
      lastMoveAngle: -Math.PI / 2,
      reloadTimer: 0,
      reloadDuration: initialReload,
      invulnTimer: 0,
      walkPhase: 0,
      recoilOffset: 0,
      carriedBranches: 0,
      carriedTrunks: 0,
      carriedCharcoal: 0,
      carriedMotoParts: 0,
      carriedGasCans: 0,
      carriedBatteries: 0,
      carriedFuses: 0,
      pocketEmbers: 0,
      torchActive: hasTorch,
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
      rootMeter: 0,
      rootedTimer: 0,
      rootBreakoutCooldown: 0,
      primaryWeapon: 'axe',
      secondaryWeapon: chosenWeapon,
      activeWeaponSlot: initialSlot,
      shootHoldTimer: 0,
      shootSwitchTriggered: false,
      slots,
      activeSecondaryIndex: 0,
      weaponChargeTimer: 0,
      spearThrustTimer: 0,
      panSwingTimer: 0,
      chainsawHeatTimer: 0,
      chainsawOverheatTimer: 0,
      chainsawActive: false,
      nailgunBurstRemaining: 0,
      nailgunBurstTick: 0,
    };
  }

  private createInitialPlayers(chars: PlayerColorId[]): Player[] {
    const spawns = getCardinalSpawnsAround(this.width / 2, this.height / 2);
    return chars.map((charId, i) => {
      const sp = spawns[i] ?? spawns[0];
      return this.createPlayerInstance(i + 1, charId, sp.x, sp.y);
    });
  }

  public getLanRole(): LanRole {
    return this.lanRole;
  }

  public getLanLocalPlayerId(): number {
    return this.lanLocalPlayerId;
  }

  public stopLanSession() {
    this.lanRole = 'none';
    this.lanLocalPlayerId = 1;
    this.lanHasMobilePlayer = false;
    this.lanRemoteInputs.clear();
    this.lanLastEmberCount.clear();
    this.lanDisconnectedPlayers.clear();
    this.lanPendingSounds = [];
    this.lanPendingFx = [];
    this.lanNextFxId = 1;
    this.lanClientLastFxId = 0;
    this.lanClientSeenFxIds.clear();
    this.lanClientFxActive = false;
    this.lanAckInputByPlayer.clear();
    this.lanClientConnectionQuality = null;
    this.lanSnapshotSeq = 0;
    this.lanClientLastObstacleRev = 0;
    this.lanHostLastDlc2Sig = '';
    this.lanHostLastDlc3Sig = '';
    this.lanClientTargetPlayers.clear();
    this.lanClientTargetZombies.clear();
    this.lanClientPlayerBuffers.clear();
    this.lanClientZombieBuffers.clear();
    this.lanClientSnapGapMs = 55;
    this.lanClientSnapJitterMs = 12;
    this.lanClientPrevSnapRecvAt = 0;
    this.lanClientHostClockOffset = 0;
    this.lanClientHasClockOffset = false;
    this.lanClientLastResyncReqAt = 0;
    this.lanClientObstacleBehindSince = 0;
    this.lanClientInputHistory = [];
    this.lanClientLocalShotFxCooldown = 0;
    this.lanClientDarknessSecondsLeft = null;
    this.lanClientClockText = null;
    this.lanClientIsEndlessClock = false;
    this.lanClientDlc1State = null;
    this.lanLocalInputSeq = 0;
    this.lanLocalEmberSeq = 0;
    soundEngine.setEventTap(null);
  }

  private startBattleMatch(room: LanRoomState) {
    soundEngine.unlock();
    const setup = buildLanRoomToMatchSetup(room);
    this.setMatchSetup(setup);
    const roomHasMobile = room.slots.some((s) => s.occupied && Boolean(s.isMobile));
    this.battleAimPolicy =
      roomHasMobile || this.isTouchMode ? 'nearest' : (room.battleAimPolicy ?? 'nearest');
    this.battleWinRule = room.battleWinRule ?? 'timed';
    this.battleScenario = room.battleScenario ?? 'forest';
    this.battleDurationMinutes = Math.max(1, Math.min(20, Math.round(room.durationMinutes || 5)));

    this.width = BATTLE_ARENA_WIDTH;
    this.height = BATTLE_ARENA_HEIGHT;
    this.activeMatchMode = 'battle';
    this.editorScenario = this.battleScenario;
    this.editorLightSourceKind = this.battleScenario === 'graveyard' ? 'lamp_post' : 'campfire';
    const battleScen = this.battleScenario;
    this.setActiveArenaName(() => {
      const scenarioLabel =
        battleScen === 'city'
          ? tx('Cidade', 'City')
          : battleScen === 'graveyard'
            ? tx('Cemitério', 'Graveyard')
            : tx('Fogueira', 'Campfire');
      return tx(`Batalha · ${scenarioLabel}`, `Battle · ${scenarioLabel}`);
    });
    this.activePresetId = null;

    this.seedText = room.seedText || generateRandomSeed();
    this.mapSeed = hashSeedString(this.seedText);
    this.matchRng = createSeededRng(this.mapSeed ^ 0x6a09e667);

    const occupiedSlots = room.slots.filter((s) => s.occupied);
    this.activePlayerCount = Math.max(2, Math.min(4, occupiedSlots.length)) as 2 | 3 | 4;
    this.activeFriendlyFire = true;
    this.roundDurationSeconds =
      this.battleWinRule === 'hardcore' ? 999999 : this.battleDurationMinutes * 60;
    this.roundElapsed = 0;
    this.dawnFactor = 0;
    this.fireFuel = MAX_FIRE_FUEL;
    this.visualFireFuel = MAX_FIRE_FUEL;
    this.blueFlameTimer = 0;
    this.blueFlameNoDecayTimer = 0;
    this.resetGraveyardEscalationState();
    this.extinguishedTimer = 0;
    this.darknessDefeatTimer = 0;
    this.autoTorchTriggered = false;
    this.resetDlcAndCutsceneState(true);
    this.runRecorded = false;
    this.lastMatchSummary = null;
    this.defeatDelayTimer = 0;
    this.showGameOverOverlay = false;
    this.gameOverReason = null;
    this.battleWinnerPlayerId = null;
    this.resetLightRadiusAnimations();
    this.lanClientBattleLeaderboard = [];
    this.battleBarrelRespawnTimer = 11.0;
    this.battleHeartTimer = 14.0;
    this.battleZombieSpawnTimer = 2.5;
    this.completedHordes = 0;
    this.waveBreakTimer = 0;
    this.kills = 0;
    this.itemsCollected = 0;
    this.lastFireOutBlamePlayerId = null;

    const quadrants = this.getBattleQuadrantCenters();
    this.battlePlayerNames.clear();
    this.battleCampfires = occupiedSlots.map((slot, idx) => {
      const q = quadrants[idx % quadrants.length];
      this.battlePlayerNames.set(slot.playerId, slot.name || `P${slot.playerId}`);
      return {
        playerId: slot.playerId,
        colorId: slot.colorId,
        x: q.x,
        y: q.y,
        fuel: MAX_FIRE_FUEL,
        maxFuel: MAX_FIRE_FUEL,
        lit: true,
        darkDamageTimer: 0,
        bounceTimer: 0,
      };
    });
    this.editorCampfire = {
      x: this.battleCampfires[0]?.x ?? 480,
      y: this.battleCampfires[0]?.y ?? 270,
    };
    this.editorWoodpiles = [];
    this.matchWoodpiles = [];
    this.cityStatues = [];
    this.citySnowPatches = [];
    this.cityBones = [];
    this.activeImpalaSpawns = [];
    this.activeBarrelSpawns = [];
    this.redImpalas = [];
    this.graves = [];
    this.graveyardSpawns = [];

    const rng = createSeededRng(this.mapSeed ^ 0xbb67ae85);
    const env = this.buildBattleWorldEnvironment(
      this.battleScenario,
      rng,
      this.battleCampfires.map((bf) => ({ x: bf.x, y: bf.y })),
      this.width,
      this.height
    );
    const obs = env.obstacles;
    this.citySnowPatches = env.snowPatches;
    this.cityBones = env.cityBones;
    this.graves = this.battleScenario === 'graveyard' ? obs.filter((o) => o.kind === 'tombstone') : [];
    this.editorObstacles = obs;
    this.obstacles = obs.map((o) => ({ ...o }));
    this.resolveChestsAtMatchStart();
    this.lanObstacleRev += 1;

    // Initial standard fuel drops across quadrants
    this.items = [];
    const defaultFuelKinds: DropKind[] =
      this.battleScenario === 'graveyard'
        ? ['match', 'charcoal']
        : this.battleScenario === 'city'
          ? ['charcoal', 'drop', 'moto_part']
          : ['branch', 'trunk'];
    for (const bf of this.battleCampfires) {
      for (let k = 0; k < 2; k++) {
        const ang = (k * Math.PI + 0.65) + rng() * 0.6;
        const dist = 105 + rng() * 65;
        this.items.push({
          id: this.nextEntityId++,
          x: Math.max(56, Math.min(this.width - 56, Math.round(bf.x + Math.cos(ang) * dist))),
          y: Math.max(56, Math.min(this.height - 56, Math.round(bf.y + Math.sin(ang) * dist))),
          kind: defaultFuelKinds[k % defaultFuelKinds.length],
          bobPhase: rng() * Math.PI * 2,
          life: 65,
        });
      }
    }

    this.zombies = [];
    this.bullets = [];
    this.acidSpits = [];
    this.groundWeapons = [];
    this.usedWeaponsInCurrentRun.clear();
    this.groundFireHazards = [];
    this.thrownDynamites = [];
    this.descendingStars = [];
    this.lightPulses = [];
    this.floatingTexts = [];
    this.particles = [];
    this.boneDebris = [];

    // Players start with starter gun + melee, upgrading via barrels
    const starterReload = getWeaponDefinition('starter').reloadSeconds;
    this.players = occupiedSlots.map((slot, idx) => {
      const bf = this.battleCampfires[idx];
      const pl = this.createPlayerInstance(slot.playerId, slot.colorId, bf.x, bf.y + 58);
      pl.slots = ['axe', 'torch', 'starter', 'axe'];
      pl.secondaryWeapon = 'starter';
      pl.activeWeaponSlot = 2;
      pl.activeSecondaryIndex = 0;
      pl.reloadDuration = starterReload;
      pl.reloadTimer = 0;
      pl.torchActive = true;
      pl.pvpKills = 0;
      pl.pvpDeaths = 0;
      pl.pvpDamageDealt = 0;
      pl.barrelsBroken = 0;
      pl.campfireLitSeconds = 0;
      pl.respawnTimer = 0;
      return pl;
    });

    this.prevActionDown.clear();
    this.prevShootDown.clear();
    this.snowstormTimer = 0;
    this.snowstormIntensity = 0;
    this.snowstormSoundTimer = 0;
    this.snowstormCooldownTimer = 75;
    this.redImpalaCooldownTimer = 36;
    this.status = 'PLAYING';
    this.clearInputs();
    this.rebuildActiveGroundCanvas();
    this.updateCamera(0, true);
  }

  public startLanHostMatch(room: LanRoomState) {
    this.leaveTitleBbCityScene(true);
    this.redImpalaDestroyedThisRun = false;
    this.stopLanSession();
    const hasMobilePlayer = room.slots.some((s) => s.occupied && Boolean(s.isMobile));
    this.lanRole = 'host';
    this.lanLocalPlayerId = 1;
    soundEngine.setEventTap((method, args) => {
      if (this.lanRole === 'host' && this.lanPendingSounds.length < 32) {
        this.lanPendingSounds.push({ method, args });
      }
    });

    if (room.gameMode === 'battle') {
      this.startBattleMatch(room);
    } else {
      const setup = buildLanRoomToMatchSetup(room);
      if (room.map.source === 'campaign') {
        this.startMatchFromSetup(setup);
      } else {
        this.loadPresetLayout({
          id: room.map.source === 'preset' ? room.map.presetId : 'lan_editor',
          name: room.map.title,
          createdAt: 0,
          updatedAt: 0,
          layout: room.map.layout,
        });
        this.startCustomMatch(
          setup,
          room.map.source === 'preset' ? room.map.presetId : null,
          room.map.title
        );
      }
    }

    this.lanRole = 'host';
    this.lanLocalPlayerId = 1;
    this.lanHasMobilePlayer = hasMobilePlayer;
    this.lanClientLastObstacleRev = 0;

    for (const slot of room.slots) {
      if (slot.occupied && !slot.isHost && !slot.connected) {
        this.setLanPlayerDisconnected(slot.playerId, true);
      }
    }
    this.pushHud(true);
  }

  public startLanClientMatch(room: LanRoomState, assignedPlayerId: number) {
    this.leaveTitleBbCityScene(true);
    this.redImpalaDestroyedThisRun = false;
    this.stopLanSession();
    this.lanRole = 'client';
    this.lanLocalPlayerId = assignedPlayerId;
    this.lanHasMobilePlayer = room.slots.some((s) => s.occupied && Boolean(s.isMobile));
    soundEngine.unlock();

    if (room.gameMode === 'battle') {
      this.startBattleMatch(room);
      this.lanClientLastObstacleRev = this.lanObstacleRev;
      this.pushHud(true);
      return;
    }
    this.resetArenaViewportDimensions();

    const setup = buildLanRoomToMatchSetup(room);
    this.setMatchSetup(setup);
    this.activeStage = room.map.source === 'campaign' ? room.map.stage : 1;
    this.seedText = room.seedText || generateRandomSeed();
    this.mapSeed = hashSeedString(this.seedText);

    if (room.map.source === 'preset' || room.map.source === 'editor') {
      this.loadPresetLayout({
        id: room.map.source === 'preset' ? room.map.presetId : 'lan_editor',
        name: room.map.title,
        createdAt: 0,
        updatedAt: 0,
        layout: room.map.layout,
      });
      this.activeMatchMode = 'custom';
      this.activeSandboxRules = normalizeSandboxRules(
        {
          ...this.editorSandboxRules,
          scenario: this.editorScenario,
          lightSourceKind: this.editorLightSourceKind,
        },
        this.editorScenario
      );
    } else if (room.map.scenario === 'graveyard') {
      this.buildGraveyardTitleScene(this.seedText);
      this.activeMatchMode = 'graveyard';
    } else if (room.map.scenario === 'city') {
      const stage = room.map.source === 'campaign' ? room.map.stage : 1;
      this.buildCityTitleScene(this.seedText, stage);
      this.activeMatchMode = 'city';
    } else {
      const stage = room.map.source === 'campaign' ? room.map.stage : 1;
      this.editorScenario = 'forest';
      this.editorLightSourceKind = 'campfire';
      this.generateProceduralEditorMap(this.seedText, false, stage);
      this.activeMatchMode = 'coop';
    }

    this.matchLightSources =
      this.activeMatchMode === 'custom'
        ? this.editorLightSources.map((ls) => ({
            x: ls.x,
            y: ls.y,
            kind: ls.kind,
            fuel: MAX_FIRE_FUEL,
            bounceTimer: 0,
            prevStageId: 'large' as FireStageId,
          }))
        : this.activeMatchMode === 'city'
          ? []
          : [
              {
                x: this.editorCampfire.x,
                y: this.editorCampfire.y,
                kind: this.activeMatchMode === 'graveyard' ? 'lamp_post' : 'campfire',
                fuel: MAX_FIRE_FUEL,
                bounceTimer: 0,
                prevStageId: 'large' as FireStageId,
              },
            ];

    const occupiedSlots = room.slots.filter((s) => s.occupied);
    this.activePlayerCount = Math.max(2, Math.min(4, occupiedSlots.length)) as 2 | 3 | 4;
    this.activeFriendlyFire = room.friendlyFire;
    this.setActiveArenaName(room.map.title);
    this.roundDurationSeconds = Math.max(60, room.durationMinutes * 60);
    this.roundElapsed = 0;
    this.dawnFactor = 0;
    this.fireFuel = MAX_FIRE_FUEL;
    this.visualFireFuel = MAX_FIRE_FUEL;
    this.blueFlameTimer = 0;
    this.completedHordes = 0;
    this.kills = 0;
    this.itemsCollected = 0;
    this.gameOverReason = null;
    this.showGameOverOverlay = false;
    this.lastMatchSummary = null;
    this.zombies = [];
    this.bullets = [];
    this.acidSpits = [];
    this.items = [];
    this.groundWeapons = [];
    this.groundFireHazards = [];
    this.thrownDynamites = [];
    this.redImpalas = [];
    this.descendingStars = [];
    this.lightPulses = [];
    this.floatingTexts = [];
    this.particles = [];
    this.boneDebris = [];

    const fallbackSpawns = getCardinalSpawnsAround(this.editorCampfire.x, this.editorCampfire.y);
    this.players = occupiedSlots.map((slot, idx) => {
      const sp = this.editorPlayerSpawns[idx] ?? fallbackSpawns[idx] ?? fallbackSpawns[0];
      return this.createPlayerInstance(slot.playerId, slot.colorId, sp.x, sp.y);
    });

    this.lanClientLastObstacleRev = this.lanObstacleRev;
    this.status = 'PLAYING';
    this.clearInputs();
    this.pushHud(true);
  }

  public applyLanClientInput(playerId: number, frame: LanClientInputFrame) {
    if (this.lanRole !== 'host') return;
    const nowMs = performance.now();
    const prev = this.lanRemoteInputs.get(playerId);
    const isOutOfOrder = Boolean(
      prev &&
        typeof frame.seq === 'number' &&
        typeof prev.frame.seq === 'number' &&
        frame.seq <= prev.frame.seq &&
        frame.seq > 2 &&
        prev.frame.seq - frame.seq < 25 &&
        nowMs - prev.receivedAtMs < 1500
    );
    if (!isOutOfOrder) {
      this.lanRemoteInputs.set(playerId, { frame, receivedAtMs: nowMs });
      if (typeof frame.seq === 'number') {
        const prevAck = this.lanAckInputByPlayer.get(playerId) ?? 0;
        if (frame.seq > prevAck) {
          this.lanAckInputByPlayer.set(playerId, frame.seq);
        }
      }
    }
    if (this.status !== 'PLAYING') return;
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p) return;

    if (typeof frame.useEmberCount === 'number') {
      const prevEmber = this.lanLastEmberCount.get(playerId) ?? 0;
      if (frame.useEmberCount > prevEmber) {
        this.lanLastEmberCount.set(playerId, frame.useEmberCount);
        if (p.alive && p.pocketEmbers > 0 && p.stunTimer <= 0) {
          this.activatePocketEmber(p);
        }
      }
    }
  }

  public setLanPlayerDisconnected(playerId: number, disconnected: boolean) {
    if (this.lanRole !== 'host') return;
    const p = this.players.find((pl) => pl.id === playerId);
    if (disconnected) {
      this.lanDisconnectedPlayers.add(playerId);
      this.lanRemoteInputs.delete(playerId);
      if (p && this.status === 'PLAYING' && !p.eliminated) {
        if (p.carryingPlayerId !== null) {
          const carried = this.players.find((pl) => pl.id === p.carryingPlayerId);
          if (carried) {
            carried.carriedByPlayerId = null;
            carried.x = p.x;
            carried.y = p.y + 16;
          }
          p.carryingPlayerId = null;
        }
        if (p.alive) {
          // Always drop into downed (including City) so Wi-Fi reconnect preserves the slot
          p.alive = false;
          p.downed = true;
          p.hp = 0;
          p.feedFrames = 0;
          p.rekindleProgress = 0;
          p.sacrificeProgress = 0;
          p.torchActive = false;
          const anyAlive = this.players.some((pl) => pl.alive);
          if (!anyAlive) {
            this.triggerGameOver('fallen');
            return;
          }
          const theme = PLAYER_COLORS[p.colorId];
          this.spawnFloatingText(
            p.x,
            p.y - 34,
            tx(`P${p.id} CAIU DA REDE`, `P${p.id} DISCONNECTED`),
            theme?.uiHex ?? '#ffb74d'
          );
        }
      }
      this.pushHud(true);
    } else {
      this.lanDisconnectedPlayers.delete(playerId);
      if (p && (this.status === 'PLAYING' || this.status === 'PAUSED')) {
        const theme = PLAYER_COLORS[p.colorId];
        this.spawnFloatingText(
          p.x,
          p.y - 34,
          tx(`P${p.id} RECONECTOU!`, `P${p.id} RECONNECTED!`),
          theme?.uiHex ?? '#78e08f'
        );
      }
      this.pushHud(true);
    }
  }

  private emitLanFx(
    kind: LanFxKind,
    x: number,
    y: number,
    extra?: Omit<LanFxEvent, 'id' | 'kind' | 'x' | 'y'>
  ) {
    if (this.lanRole !== 'host') return;
    const ev: LanFxEvent = {
      id: this.lanNextFxId++,
      kind,
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      ...extra,
    };
    this.lanPendingFx.push(ev);
    if (this.lanPendingFx.length > 72) {
      this.lanPendingFx.splice(0, this.lanPendingFx.length - 72);
    }
  }

  public getLanObstacleRev(): number {
    return this.lanObstacleRev;
  }

  public getLanObstacleFullPayload(): LanObstacleDelta {
    return {
      rev: this.lanObstacleRev,
      mode: 'full',
      obstacles: this.obstacles.map((o) => ({ ...o })),
    };
  }

  public setLanConnectionQuality(quality: LanConnectionQuality | null) {
    this.lanClientConnectionQuality = quality;
    if (this.lanRole === 'client') {
      this.pushHud(false);
    }
  }

  public drainLanReliableEvents(forceDlc = false): {
    fxEvents: LanFxEvent[];
    sounds: LanSoundEvent[];
    dlc2State?: Dlc2State | null;
    dlc3State?: Dlc3State | null;
    hasDlcPatch: boolean;
  } {
    const fxEvents = this.lanPendingFx.splice(0, this.lanPendingFx.length);
    let sounds: LanSoundEvent[] = [];
    if (this.lanPendingSounds.length > 0) {
      const batch = this.lanPendingSounds.splice(0, this.lanPendingSounds.length);
      const seen = new Set<string>();
      for (const ev of batch) {
        const key = `${ev.method}:${JSON.stringify(ev.args)}`;
        if (!seen.has(key)) {
          seen.add(key);
          sounds.push(ev);
          if (sounds.length >= 16) break;
        }
      }
    }

    let hasDlcPatch = false;
    let dlc2State: Dlc2State | null | undefined;
    let dlc3State: Dlc3State | null | undefined;

    if (this.dlc2State) {
      const d2 = this.dlc2State;
      const sig = `${d2.leg}:${d2.phase}:${Math.round(d2.carX)}:${Math.round(d2.carY)}:${Math.round(d2.carHp)}:${Math.round(d2.gas)}:${Math.round(d2.battery)}:${d2.headlightsOn ? 1 : 0}:${d2.stalledWaitingResources ? 1 : 0}:${d2.readyToBoard ? 1 : 0}:${d2.boardedPlayerIds.join(',')}:${Math.round(d2.endingBlackoutTimer * 10)}`;
      if (forceDlc || sig !== this.lanHostLastDlc2Sig) {
        this.lanHostLastDlc2Sig = sig;
        dlc2State = {
          ...d2,
          boardedPlayerIds: [...d2.boardedPlayerIds],
          christmasHouses: d2.christmasHouses.map((h) => ({ ...h })),
          gasPumps: d2.gasPumps.map((g) => ({ ...g })),
          roadsideStatue: d2.roadsideStatue ? { ...d2.roadsideStatue } : null,
          exitArchway: d2.exitArchway ? { ...d2.exitArchway } : null,
        };
        hasDlcPatch = true;
      }
    } else if (this.lanHostLastDlc2Sig !== '' || forceDlc) {
      if (this.lanHostLastDlc2Sig !== '') {
        this.lanHostLastDlc2Sig = '';
        dlc2State = null;
        hasDlcPatch = true;
      }
    }

    if (this.dlc3State) {
      const d3 = this.dlc3State;
      const carsSig = d3.cars
        .map((c) => `${c.id}:${c.state}:${Math.round(c.hp)}:${c.hasPresent ? 1 : 0}:${Math.round(c.alarmActiveTimer)}:${Math.round(c.burnTimer)}:${Math.round(c.lootProgress * 10)}`)
        .join(',');
      const sig = `${d3.phase}:${d3.segment}:${Math.round(d3.breathSeconds)}:${Math.round(d3.battery)}:${d3.endingLanternLit ? 1 : 0}:${Math.round(d3.endingBlackoutTimer * 10)}:${d3.activeAlarmLabel ?? ''}:${carsSig}`;
      if (forceDlc || sig !== this.lanHostLastDlc3Sig) {
        this.lanHostLastDlc3Sig = sig;
        dlc3State = {
          ...d3,
          cars: d3.cars.map((c) => ({ ...c })),
          streetLamps: d3.streetLamps.map((l) => ({ ...l })),
          foreshadowStatue: { ...d3.foreshadowStatue },
        };
        hasDlcPatch = true;
      }
    } else if (this.lanHostLastDlc3Sig !== '' || forceDlc) {
      if (this.lanHostLastDlc3Sig !== '') {
        this.lanHostLastDlc3Sig = '';
        dlc3State = null;
        hasDlcPatch = true;
      }
    }

    return { fxEvents, sounds, dlc2State, dlc3State, hasDlcPatch };
  }

  public applyLanObstacleSync(delta: LanObstacleDelta) {
    if (this.lanRole !== 'client') return;
    if (delta.rev < this.lanClientLastObstacleRev) return;
    if (delta.mode === 'full' && Array.isArray(delta.obstacles)) {
      this.obstacles = delta.obstacles.map((o) => ({ ...o }));
      this.lanClientLastObstacleRev = delta.rev;
      this.lanClientObstacleBehindSince = 0;
      this.rebuildActiveGroundCanvas();
      return;
    }
    if (delta.mode === 'delta') {
      const removed = new Set(delta.removedIndices ?? []);
      if (removed.size > 0) {
        this.obstacles = this.obstacles.filter((_, idx) => !removed.has(idx));
      }
      if (delta.upserted && delta.upserted.length > 0) {
        for (const next of delta.upserted) {
          const idx = this.obstacles.findIndex(
            (o) => o.kind === next.kind && Math.abs(o.x - next.x) < 1 && Math.abs(o.y - next.y) < 1
          );
          if (idx >= 0) this.obstacles[idx] = { ...next };
          else this.obstacles.push({ ...next });
        }
      }
      this.lanClientLastObstacleRev = delta.rev;
      this.lanClientObstacleBehindSince = 0;
      this.rebuildActiveGroundCanvas();
    }
  }

  public applyLanSoundBatch(sounds: LanSoundEvent[]) {
    if (this.lanRole !== 'client') return;
    for (const s of sounds) {
      soundEngine.playRemoteEvent(s.method, s.args);
    }
  }

  public applyLanDlcState(patch: { dlc2State?: Dlc2State | null; dlc3State?: Dlc3State | null }) {
    if (this.lanRole !== 'client') return;
    let shouldRebuild = false;
    if (patch.dlc2State !== undefined) {
      const prevPhase = this.dlc2State?.phase ?? null;
      this.dlc2State = patch.dlc2State
        ? {
            ...patch.dlc2State,
            boardedPlayerIds: [...patch.dlc2State.boardedPlayerIds],
            christmasHouses: patch.dlc2State.christmasHouses.map((h) => ({ ...h })),
            gasPumps: patch.dlc2State.gasPumps.map((g) => ({ ...g })),
            roadsideStatue: patch.dlc2State.roadsideStatue ? { ...patch.dlc2State.roadsideStatue } : null,
            exitArchway: patch.dlc2State.exitArchway ? { ...patch.dlc2State.exitArchway } : null,
          }
        : null;
      if (this.dlc2State) this.activeDlcId = 'pines_2_dlc_2';
      if (prevPhase !== (this.dlc2State?.phase ?? null)) shouldRebuild = true;
    }
    if (patch.dlc3State !== undefined) {
      const prevPhase = this.dlc3State?.phase ?? null;
      this.dlc3State = patch.dlc3State
        ? {
            ...patch.dlc3State,
            cars: patch.dlc3State.cars.map((c) => ({ ...c })),
            streetLamps: patch.dlc3State.streetLamps.map((l) => ({ ...l })),
            foreshadowStatue: { ...patch.dlc3State.foreshadowStatue },
          }
        : null;
      if (this.dlc3State) this.activeDlcId = 'pines_2_dlc_3';
      if (prevPhase !== (this.dlc3State?.phase ?? null)) shouldRebuild = true;
    }
    if (shouldRebuild) {
      this.rebuildActiveGroundCanvas();
    }
    this.pushHud(true);
  }

  public applyLanFxBatch(events: LanFxEvent[]) {
    if (this.lanRole !== 'client') return;
    this.lanClientFxActive = true;
    for (const ev of events) {
      if (this.lanClientSeenFxIds.has(ev.id)) continue;
      this.lanClientSeenFxIds.add(ev.id);
      if (ev.id > this.lanClientLastFxId) {
        this.lanClientLastFxId = ev.id;
      }
      if (this.lanClientSeenFxIds.size > 400) {
        const pruneTarget = this.lanClientLastFxId - 200;
        for (const id of this.lanClientSeenFxIds) {
          if (id < pruneTarget) this.lanClientSeenFxIds.delete(id);
        }
      }
      this.spawnClientFxVisual(ev);
    }
  }

  private spawnClientFxVisual(ev: LanFxEvent) {
    const x = ev.x;
    const y = ev.y;
    switch (ev.kind) {
      case 'muzzle': {
        const angle = ev.angle ?? 0;
        const w = ev.weaponId ?? 'starter';
        const isShotgun = w === 'shotgun';
        const isQuiet = w === 'bow' || w === 'slingshot' || w === 'crossbow';
        const count = ev.count ?? (isShotgun ? 12 : isQuiet ? 3 : 6);
        const cone = isShotgun ? 0.65 : 0.55;
        for (let i = 0; i < count; i++) {
          const spread = angle + (Math.random() - 0.5) * cone + (w === 'bow' || w === 'slingshot' ? Math.PI : 0);
          const spd = isShotgun ? 90 + Math.random() * 170 : isQuiet ? 35 + Math.random() * 55 : 55 + Math.random() * 120;
          this.particles.push({
            x,
            y,
            z: 2,
            vx: Math.cos(spread) * spd,
            vy: Math.sin(spread) * spd,
            vz: Math.random() * 26,
            color:
              w === 'flaregun'
                ? i < 2 ? '#fff59c' : '#ff7a4d'
                : w === 'crossbow'
                  ? i % 2 === 0 ? '#9be8b4' : '#dbe6f5'
                  : isQuiet
                    ? '#dbe6f5'
                    : isShotgun
                      ? i < 4 ? '#fff4b0' : i < 9 ? '#ff9329' : '#c9d1de'
                      : i < 3 ? '#fff3a1' : '#ff8c2b',
            size: isShotgun && i < 4 ? 4 : 2,
            life: isShotgun ? 0.22 : 0.16,
            maxLife: 0.24,
            kind: isQuiet ? 'spark' : isShotgun && i >= 9 ? 'smoke' : 'muzzle',
          });
        }
        if (ev.power && this.settings.screenShake && this.activeMatchMode !== 'battle') {
          this.screenShake = Math.max(this.screenShake, Math.min(8, ev.power));
        }
        break;
      }
      case 'explosion': {
        const radius = ev.radius ?? 140;
        const count = ev.count ?? 28;
        this.lightPulses.push({
          x,
          y,
          radius: 22,
          maxRadius: radius,
          life: 0.55,
          maxLife: 0.55,
          blue: Boolean(ev.blue),
        });
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + Math.random() * 0.35;
          const spd = 70 + Math.random() * 195;
          const isSmoke = i >= count * 0.68;
          this.particles.push({
            x: x + (Math.random() - 0.5) * 14,
            y: y + (Math.random() - 0.5) * 12,
            z: 6 + Math.random() * 14,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd * 0.85,
            vz: 42 + Math.random() * 75,
            color: isSmoke ? '#4e5563' : i % 3 === 0 ? '#fff59c' : i % 2 === 0 ? '#ff8c2b' : '#e04226',
            size: isSmoke ? 4 : i % 3 === 0 ? 4 : 3,
            life: isSmoke ? 0.52 : 0.34 + Math.random() * 0.18,
            maxLife: 0.55,
            kind: isSmoke ? 'smoke' : 'ember',
          });
        }
        if (this.settings.screenShake && this.activeMatchMode !== 'battle') {
          this.screenShake = Math.max(this.screenShake, ev.power ?? 12);
        }
        break;
      }
      case 'ember_pulse': {
        const isBlue = Boolean(ev.blue);
        const radius = ev.radius ?? (isBlue ? EMBER_PULSE_RADIUS * 2 : EMBER_PULSE_RADIUS);
        const count = isBlue ? 42 : 26;
        this.lightPulses.push({
          x,
          y,
          radius: 28,
          maxRadius: radius,
          life: isBlue ? 1.05 : 0.75,
          maxLife: isBlue ? 1.05 : 0.75,
          blue: isBlue,
        });
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + Math.random() * 0.2;
          const spd = (90 + Math.random() * 185) * (isBlue ? 1.45 : 1);
          this.particles.push({
            x,
            y: y - 8,
            z: 6,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd * 0.82,
            vz: 38 + Math.random() * 56,
            color: isBlue
              ? i % 2 === 0 ? '#7ce8ff' : '#3ba8ff'
              : i % 3 === 0 ? '#fff08a' : '#ff8c2b',
            size: isBlue ? 4 : 3,
            life: 0.46 + Math.random() * 0.24,
            maxLife: 0.7,
            kind: 'ember',
          });
        }
        if (this.settings.screenShake && this.activeMatchMode !== 'battle') {
          this.screenShake = Math.max(this.screenShake, ev.power ?? (isBlue ? 16 : 10));
        }
        break;
      }
      case 'fire_burst':
      case 'boss_fx':
      case 'dlc_fx': {
        const isBoss = ev.kind === 'boss_fx';
        const radius = ev.radius ?? (isBoss ? 140 : 105);
        this.lightPulses.push({
          x,
          y,
          radius: 18,
          maxRadius: radius,
          life: isBoss ? 0.65 : 0.48,
          maxLife: isBoss ? 0.65 : 0.48,
          blue: Boolean(ev.blue),
        });
        const count = ev.count ?? (isBoss ? 22 : 14);
        const col = ev.color ?? (ev.blue ? '#7ce8ff' : '#ff8c2b');
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + Math.random() * 0.35;
          const spd = 48 + Math.random() * (isBoss ? 150 : 95);
          this.particles.push({
            x,
            y: y - 4,
            z: 6 + Math.random() * 10,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd * 0.8,
            vz: 30 + Math.random() * 48,
            color: i % 2 === 0 ? col : '#fff3b0',
            size: isBoss ? 4 : 3,
            life: 0.36 + Math.random() * 0.22,
            maxLife: 0.58,
            kind: i % 4 === 0 ? 'smoke' : 'ember',
          });
        }
        if (ev.power && this.settings.screenShake && this.activeMatchMode !== 'battle') {
          this.screenShake = Math.max(this.screenShake, ev.power);
        }
        break;
      }
      case 'statue_shatter': {
        for (let k = 0; k < 20; k++) {
          const ang = (k / 20) * Math.PI * 2 + Math.random() * 0.35;
          const spd = 48 + Math.random() * 115;
          this.particles.push({
            x: x + (Math.random() - 0.5) * 16,
            y: y - 6 + (Math.random() - 0.5) * 12,
            z: 6 + Math.random() * 14,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd * 0.72,
            vz: 45 + Math.random() * 55,
            color: k % 3 === 0 ? '#9aa5ba' : k % 2 === 0 ? '#6a7485' : '#3a424f',
            size: k % 2 === 0 ? 4 : 3,
            life: 0.52 + Math.random() * 0.22,
            maxLife: 0.74,
            kind: k % 4 === 0 ? 'smoke' : 'wood',
          });
        }
        if (this.settings.screenShake && this.activeMatchMode !== 'battle') {
          this.screenShake = Math.max(this.screenShake, ev.power ?? 8.5);
        }
        break;
      }
      case 'statue_ignite': {
        this.lightPulses.push({
          x,
          y,
          radius: 20,
          maxRadius: ev.radius ?? 150,
          life: 0.65,
          maxLife: 0.65,
          blue: Boolean(ev.blue),
        });
        break;
      }
      case 'hit_spark': {
        const color = ev.color ?? '#ffd15c';
        for (let i = 0; i < 5; i++) {
          this.particles.push({
            x,
            y,
            z: 6,
            vx: (Math.random() - 0.5) * 120,
            vy: (Math.random() - 0.5) * 120,
            vz: 28 + Math.random() * 40,
            color,
            size: 2,
            life: 0.25 + Math.random() * 0.15,
            maxLife: 0.4,
            kind: 'spark',
          });
        }
        break;
      }
      case 'acid_splash': {
        const color = ev.color ?? '#66ff33';
        for (let i = 0; i < 8; i++) {
          this.particles.push({
            x,
            y,
            z: 4 + Math.random() * 6,
            vx: (Math.random() - 0.5) * 120,
            vy: (Math.random() - 0.5) * 100,
            vz: 24 + Math.random() * 36,
            color: i % 2 === 0 ? color : '#b8ff4d',
            size: 3,
            life: 0.32 + Math.random() * 0.14,
            maxLife: 0.46,
            kind: 'blood',
          });
        }
        break;
      }
      case 'death_bones': {
        const dummy = { x, y } as Player;
        this.spawnPlayerDeathBones(dummy);
        break;
      }
      case 'screen_shake': {
        if (this.settings.screenShake && this.activeMatchMode !== 'battle') {
          this.screenShake = Math.max(this.screenShake, ev.power ?? 8);
        }
        break;
      }
      case 'floating_text': {
        if (ev.text) {
          this.floatingTexts.push({
            x,
            y,
            text: ev.text,
            color: ev.color ?? '#fff59c',
            life: 1.0,
            maxLife: 1.0,
          });
        }
        break;
      }
    }
  }

  public exportLanSnapshot(forceObstacles = false): LanWorldSnapshot {
    this.lanSnapshotSeq += 1;
    const activeScenario: EditorScenario = this.activeMatchMode === 'graveyard'
      ? 'graveyard'
      : this.activeMatchMode === 'city'
        ? 'city'
        : this.activeMatchMode === 'battle'
          ? this.battleScenario
          : this.activeMatchMode === 'custom'
            ? this.activeSandboxRules.scenario
            : 'forest';
    const activeLightSourceKind: LightSourceKind =
      this.activeMatchMode === 'graveyard'
        ? 'lamp_post'
        : this.activeMatchMode === 'custom'
          ? this.activeSandboxRules.lightSourceKind
          : 'campfire';
    const hasFleeingSnowman =
      this.lanSnapshotSeq % 4 === 0 &&
      this.obstacles.some((o) => o.kind === 'snowman' && (o.fleeTimer ?? 0) > 0);
    const hasChestProgressNow = this.obstacles.some(
      (o) => o.kind === 'chest' && (o.chestSwapProgress ?? 0) > 0
    );
    const hasActiveChestProgress =
      (hasChestProgressNow && this.lanSnapshotSeq % 2 === 0) ||
      (!hasChestProgressNow && this.lanHadActiveChestProgress);
    this.lanHadActiveChestProgress = hasChestProgressNow;
    const shouldIncludeObstacles =
      forceObstacles ||
      hasFleeingSnowman ||
      hasActiveChestProgress;
    if (forceObstacles) {
      this.lanClientLastObstacleRev = this.lanObstacleRev;
    }

    const compactZombies: LanSnapshotZombie[] = this.zombies.map((z) => ({
      id: z.id,
      kind: z.kind,
      x: Math.round(z.x * 10) / 10,
      y: Math.round(z.y * 10) / 10,
      vx: Math.round(z.vx),
      vy: Math.round(z.vy),
      hp: z.hp,
      maxHp: z.maxHp,
      facingAngle: z.facingAngle,
      walkPhase: Math.round(z.walkPhase * 100) / 100,
      hitFlash: z.hitFlash,
      burnTimer: Math.round(z.burnTimer * 10) / 10,
      emergeTimer: Math.round(z.emergeTimer * 100) / 100,
      isRed: z.isRed,
      isGreenGlowing: z.isGreenGlowing,
      specialTimer: z.specialTimer,
      stolenFuel: z.stolenFuel,
      pinnedTimer: z.pinnedTimer,
    }));

    const compactBullets: LanSnapshotBullet[] = this.bullets.map((b) => ({
      ownerPlayerId: b.ownerPlayerId,
      x: Math.round(b.x * 10) / 10,
      y: Math.round(b.y * 10) / 10,
      prevX: Math.round(b.prevX * 10) / 10,
      prevY: Math.round(b.prevY * 10) / 10,
      vx: Math.round(b.vx),
      vy: Math.round(b.vy),
      weaponId: b.weaponId,
      isExplosive: b.isExplosive,
      isFlare: b.isFlare,
      isNail: b.isNail,
      isBolt: b.isBolt,
      isPellet: b.isPellet,
    }));

    let sounds: LanSoundEvent[] | undefined;
    if (this.lanPendingSounds.length > 0) {
      const batch = this.lanPendingSounds.splice(0, this.lanPendingSounds.length);
      const deduped: LanSoundEvent[] = [];
      const seen = new Set<string>();
      for (const ev of batch) {
        const key = `${ev.method}:${JSON.stringify(ev.args)}`;
        if (!seen.has(key)) {
          seen.add(key);
          deduped.push(ev);
          if (deduped.length >= 10) break;
        }
      }
      sounds = deduped;
    }

    const r1 = (n: number) => Math.round(n * 10) / 10;
    const r2 = (n: number) => Math.round(n * 100) / 100;
    const woodpilePayload = this.matchWoodpiles.map((w) => ({
      x: Math.round(w.x),
      y: Math.round(w.y),
      fuel: Math.round(w.fuel),
    }));
    const woodpileSig = woodpilePayload.map((w) => `${w.x},${w.y},${w.fuel}`).join(';');
    const includeWoodpiles =
      forceObstacles || woodpileSig !== this.lanHostLastWoodpileSig || this.lanSnapshotSeq % 40 === 0;
    if (includeWoodpiles) this.lanHostLastWoodpileSig = woodpileSig;

    const statueSig = this.cityStatues
      .map(
        (st) =>
          `${st.id}:${st.lit ? 1 : 0}:${st.destroyed ? 1 : 0}:${Math.round(st.lightFuel)}:${Math.round(st.remainingSeconds)}:${Math.round(st.igniteProgress * 20)}`
      )
      .join(';');
    const includeStatues =
      forceObstacles || statueSig !== this.lanHostLastStatueSig || this.lanSnapshotSeq % 40 === 0;
    if (includeStatues) this.lanHostLastStatueSig = statueSig;

    return {
      seq: this.lanSnapshotSeq,
      status: this.status,
      activeMatchMode: this.activeMatchMode,
      activeScenario,
      activeLightSourceKind,
      activeArenaName: this.activeArenaName,
      activeSeed: this.seedText,
      roundElapsed: r1(this.roundElapsed),
      roundDurationSeconds: this.roundDurationSeconds,
      dawnFactor: Math.round(this.dawnFactor * 1000) / 1000,
      fireFuel: r1(this.fireFuel),
      blueFlameTimer: r1(this.blueFlameTimer),
      darknessSecondsLeft:
        this.fireFuel <= 0 &&
        !(this.activeMatchMode === 'custom' && this.activeSandboxRules.noDarknessDefeat)
          ? Math.max(0, Math.ceil(DARKNESS_DEFEAT_LIMIT - this.darknessDefeatTimer))
          : null,
      completedHordes: this.completedHordes,
      waveBreakActive:
        this.waveBreakTimer > 0 ||
        ((this.activeMatchMode === 'graveyard' || this.activeMatchMode === 'custom') &&
          this.hordeGapTimer > 0 &&
          this.completedHordes > 0),
      friendlyFire: this.isFriendlyFireActive(),
      kills: this.kills,
      itemsCollected: this.itemsCollected,
      gameOverReason: this.gameOverReason,
      showGameOverOverlay: this.showGameOverOverlay,
      clockText: this.formatClockText(),
      isEndlessClock: this.isEndlessMatch(),
      graveyardStarsEarned: this.graveyardStarsEarned,
      graveyardStarsVisible: this.graveyardStarsVisible,
      graveyardStarRattleActive: this.graveyardStarRattleTimer > 0,
      graveyardStarsDismissProgress: r1(this.graveyardStarsDismissProgress),
      graveyardRedLineActive: this.graveyardStarsEarned >= 7,
      snowstormIntensity: Math.round(this.snowstormIntensity * 100) / 100,
      woodpiles: includeWoodpiles ? woodpilePayload : undefined,
      cityStatues: includeStatues ? this.cityStatues.map((st) => ({ ...st })) : undefined,
      players: this.players.map((p) => ({
        ...p,
        x: r1(p.x),
        y: r1(p.y),
        vx: Math.round(p.vx),
        vy: Math.round(p.vy),
        knockVx: Math.round(p.knockVx),
        knockVy: Math.round(p.knockVy),
        hp: r1(p.hp),
        stunTimer: r2(p.stunTimer),
        reviveProgress: r2(p.reviveProgress),
        sacrificeProgress: r2(p.sacrificeProgress),
        aimAngle: r2(p.aimAngle),
        lastMoveAngle: r2(p.lastMoveAngle),
        reloadTimer: r2(p.reloadTimer),
        reloadDuration: r2(p.reloadDuration),
        invulnTimer: r2(p.invulnTimer),
        walkPhase: r2(p.walkPhase),
        recoilOffset: r1(p.recoilOffset),
        torchAttackCooldown: r2(p.torchAttackCooldown),
        torchSwingTimer: r2(p.torchSwingTimer),
        rekindleProgress: r2(p.rekindleProgress),
        axeSwingTimer: r2(p.axeSwingTimer),
        meleeHitCooldown: r2(p.meleeHitCooldown),
        chopTickTimer: r2(p.chopTickTimer),
        woodpileCooldown: r2(p.woodpileCooldown),
        idleNearFireSeconds: r1(p.idleNearFireSeconds),
        weaponChargeTimer: r2(p.weaponChargeTimer),
        spearThrustTimer: r2(p.spearThrustTimer),
        panSwingTimer: r2(p.panSwingTimer),
        chainsawHeatTimer: r2(p.chainsawHeatTimer),
        chainsawOverheatTimer: r2(p.chainsawOverheatTimer),
        shootHoldTimer: r2(p.shootHoldTimer),
        campfireLitSeconds: p.campfireLitSeconds !== undefined ? r1(p.campfireLitSeconds) : undefined,
        respawnTimer: p.respawnTimer !== undefined ? r2(p.respawnTimer) : undefined,
        rattleTimer: p.rattleTimer !== undefined ? r2(p.rattleTimer) : undefined,
        slots: [...p.slots] as [WeaponId, WeaponId, WeaponId, WeaponId],
      })),
      lightSources:
        this.activeMatchMode !== 'battle' && this.matchLightSources.length > 0
          ? this.matchLightSources.map((ls) => ({
              x: Math.round(ls.x),
              y: Math.round(ls.y),
              kind: ls.kind,
              fuel: r1(ls.fuel),
            }))
          : undefined,
      zombies: compactZombies,
      bullets: compactBullets,
      acidSpits: this.acidSpits.map((s) => ({
        ...s,
        x: r1(s.x),
        y: r1(s.y),
        vx: Math.round(s.vx),
        vy: Math.round(s.vy),
      })),
      items: this.items.map((it) => ({ ...it, x: r1(it.x), y: r1(it.y) })),
      groundWeapons: this.groundWeapons.map((gw) => ({ ...gw, x: r1(gw.x), y: r1(gw.y) })),
      groundFireHazards: this.groundFireHazards.map((hz) => ({ ...hz })),
      thrownDynamites: this.thrownDynamites.map((d) => ({ ...d, x: r1(d.x), y: r1(d.y) })),
      redImpalas: this.redImpalas.map((car) => ({
        ...car,
        x: r1(car.x),
        hitZombieIds: [...car.hitZombieIds],
        hitPlayerIds: [...car.hitPlayerIds],
      })),
      descendingStars: this.descendingStars.map((ds) => ({ ...ds })),
      lightPulses: this.lightPulses.map((lp) => ({ ...lp })),
      floatingTexts: this.floatingTexts.map((ft) => ({ ...ft })),
      obstacleRev: this.lanObstacleRev,
      obstacles: shouldIncludeObstacles ? this.obstacles.map((o) => ({ ...o })) : undefined,
      lastMatchSummary: this.lastMatchSummary,
      sounds,
      disconnectedPlayerIds:
        this.lanDisconnectedPlayers.size > 0
          ? Array.from(this.lanDisconnectedPlayers)
          : undefined,
      worldWidth: this.width,
      worldHeight: this.height,
      battleConfig:
        this.activeMatchMode === 'battle'
          ? {
              aimPolicy: this.battleAimPolicy,
              winRule: this.battleWinRule,
              botDifficulty: this.battleBotDifficulty,
            }
          : undefined,
      battleCampfires:
        this.activeMatchMode === 'battle'
          ? this.battleCampfires.map((bf) => ({
              ...bf,
              fuel: r1(bf.fuel),
            }))
          : undefined,
      battleLeaderboard:
        this.activeMatchMode === 'battle' ? this.getBattleLeaderboard() : undefined,
      battleWinnerPlayerId:
        this.activeMatchMode === 'battle' ? this.battleWinnerPlayerId : undefined,
      dlc1State: this.isDlc1Active()
        ? {
            phase: (this.dlcRuntime?.phase as Dlc1Phase) ?? 'act1_camp',
            statues: this.dlc1Statues.map((st) => ({ ...st })),
            cabinExterior: this.dlc1CabinExterior ? { ...this.dlc1CabinExterior } : null,
            doorAlertTimer: this.dlc1DoorAlertTimer,
            completedAct1: this.dlc1CompletedAct1,
            ato23Scaffold: this.dlcRuntime?.ato23Scaffold
              ? {
                  ...this.dlcRuntime.ato23Scaffold,
                  cabinLights: this.dlcRuntime.ato23Scaffold.cabinLights.map((l) => ({ ...l })),
                  cabinBarriers: this.dlcRuntime.ato23Scaffold.cabinBarriers.map((b) => ({ ...b })),
                  channelByPlayerId: { ...this.dlcRuntime.ato23Scaffold.channelByPlayerId },
                }
              : null,
            breachSecondsLeft:
              (this.dlcRuntime?.phase as Dlc1Phase) === 'act3_breach'
                ? Math.max(0, Number(this.dlc1Act3GraceTimer.toFixed(1)))
                : null,
            finaleElapsed: this.dlc1FinaleDirector
              ? Number(this.dlc1FinaleDirector.elapsed.toFixed(2))
              : undefined,
            epilogueBlackoutTimer:
              (this.dlcRuntime?.phase as Dlc1Phase) === 'epilogue'
                ? Number(this.dlc1EpilogueBlackoutTimer.toFixed(2))
                : undefined,
          }
        : undefined,
      dlc2State: forceObstacles && this.dlc2State ? {
        ...this.dlc2State,
        boardedPlayerIds: [...this.dlc2State.boardedPlayerIds],
        christmasHouses: this.dlc2State.christmasHouses.map((h) => ({ ...h })),
        gasPumps: this.dlc2State.gasPumps.map((g) => ({ ...g })),
        roadsideStatue: this.dlc2State.roadsideStatue ? { ...this.dlc2State.roadsideStatue } : null,
        exitArchway: this.dlc2State.exitArchway ? { ...this.dlc2State.exitArchway } : null,
      } : undefined,
      dlc3State: forceObstacles && this.dlc3State ? {
        ...this.dlc3State,
        cars: this.dlc3State.cars.map((c) => ({ ...c })),
        streetLamps: this.dlc3State.streetLamps.map((l) => ({ ...l })),
        foreshadowStatue: { ...this.dlc3State.foreshadowStatue },
      } : undefined,
      hostTime: Math.round(this.time * 1000) / 1000,
      ackInputByPlayer:
        this.lanAckInputByPlayer.size > 0
          ? Object.fromEntries(this.lanAckInputByPlayer.entries())
          : undefined,
      lastFxId: this.lanNextFxId - 1,
    };
  }

  public applyLanWorldSnapshot(snap: LanWorldSnapshot) {
    if (this.lanRole !== 'client') return;
    if (snap.seq <= this.lanSnapshotSeq) {
      if (snap.obstacles && snap.obstacleRev > this.lanClientLastObstacleRev) {
        this.obstacles = snap.obstacles.map((o) => ({ ...o }));
        this.lanClientLastObstacleRev = snap.obstacleRev;
        this.lanClientObstacleBehindSince = 0;
        this.rebuildActiveGroundCanvas();
      }
      return;
    }
    this.lanSnapshotSeq = snap.seq;

    const nowRecvMs = performance.now();
    if (this.lanClientPrevSnapRecvAt > 0) {
      const gapMs = Math.max(12, Math.min(250, nowRecvMs - this.lanClientPrevSnapRecvAt));
      const diff = Math.abs(gapMs - this.lanClientSnapGapMs);
      this.lanClientSnapGapMs = this.lanClientSnapGapMs * 0.8 + gapMs * 0.2;
      this.lanClientSnapJitterMs = this.lanClientSnapJitterMs * 0.8 + diff * 0.2;
    }
    this.lanClientPrevSnapRecvAt = nowRecvMs;
    const hostTime = typeof snap.hostTime === 'number' ? snap.hostTime : this.time;
    const offsetSample = this.time - hostTime;
    if (!this.lanClientHasClockOffset || Math.abs(offsetSample - this.lanClientHostClockOffset) > 1.2) {
      this.lanClientHostClockOffset = offsetSample;
      this.lanClientHasClockOffset = true;
    } else {
      this.lanClientHostClockOffset = this.lanClientHostClockOffset * 0.92 + offsetSample * 0.08;
    }

    if (snap.obstacleRev > this.lanClientLastObstacleRev && !snap.obstacles) {
      if (this.lanClientObstacleBehindSince === 0) {
        this.lanClientObstacleBehindSince = nowRecvMs;
      }
    } else if (snap.obstacleRev <= this.lanClientLastObstacleRev) {
      this.lanClientObstacleBehindSince = 0;
    }

    const prevStatus = this.status;
    const prevShowOverlay = this.showGameOverOverlay;
    const prevLocal = this.players.find((pl) => pl.id === this.lanLocalPlayerId);
    const prevLocalHp = prevLocal ? prevLocal.hp : null;
    const prevLocalSig = prevLocal
      ? `${prevLocal.alive}:${prevLocal.downed}:${prevLocal.eliminated}:${prevLocal.activeWeaponSlot}:${prevLocal.slots.join(',')}`
      : '';

    this.status = snap.status;
    this.activeMatchMode = snap.activeMatchMode;
    if (snap.worldWidth && snap.worldHeight) {
      this.width = snap.worldWidth;
      this.height = snap.worldHeight;
    }
    if (snap.activeMatchMode === 'battle') {
      this.battleScenario = snap.activeScenario;
      if (snap.battleConfig) {
        this.battleAimPolicy = snap.battleConfig.aimPolicy;
        this.battleWinRule = snap.battleConfig.winRule;
        if (snap.battleConfig.botDifficulty) {
          this.battleBotDifficulty = snap.battleConfig.botDifficulty;
        }
      }
      if (snap.battleCampfires) {
        this.battleCampfires = snap.battleCampfires.map((bf) => ({ ...bf }));
      }
      if (snap.battleLeaderboard) {
        this.lanClientBattleLeaderboard = snap.battleLeaderboard.map((entry) => ({ ...entry }));
      }
      this.battleWinnerPlayerId = snap.battleWinnerPlayerId ?? null;
    }
    this.editorScenario = snap.activeScenario;
    this.editorLightSourceKind = snap.activeLightSourceKind;
    this.activeArenaName = snap.activeArenaName;
    this.seedText = snap.activeSeed;
    this.roundElapsed = snap.roundElapsed;
    this.roundDurationSeconds = snap.roundDurationSeconds;
    this.dawnFactor = snap.dawnFactor;
    this.fireFuel = snap.fireFuel;
    this.blueFlameTimer = snap.blueFlameTimer;
    if (snap.lightSources && snap.lightSources.length > 0) {
      if (this.matchLightSources.length !== snap.lightSources.length) {
        this.matchLightSources = snap.lightSources.map((ls) => ({
          x: ls.x,
          y: ls.y,
          kind: ls.kind,
          fuel: ls.fuel,
          bounceTimer: 0,
          prevStageId: getFireStage(ls.fuel).id,
        }));
      } else {
        for (let i = 0; i < snap.lightSources.length; i++) {
          const src = snap.lightSources[i];
          const cur = this.matchLightSources[i];
          const nextStage = getFireStage(src.fuel).id;
          const bounced = cur.prevStageId !== nextStage ? 0.42 : cur.bounceTimer;
          cur.x = src.x;
          cur.y = src.y;
          cur.kind = src.kind;
          cur.fuel = src.fuel;
          cur.prevStageId = nextStage;
          cur.bounceTimer = bounced;
        }
      }
    } else if (this.matchLightSources.length === 1) {
      this.matchLightSources[0].fuel = snap.fireFuel;
    }
    this.lanClientDarknessSecondsLeft = snap.darknessSecondsLeft;
    this.lanClientClockText = snap.clockText;
    this.lanClientIsEndlessClock = snap.isEndlessClock;
    this.completedHordes = snap.completedHordes;
    this.waveBreakTimer = snap.waveBreakActive ? 1 : 0;
    this.activeFriendlyFire = snap.friendlyFire;
    this.kills = snap.kills;
    this.itemsCollected = snap.itemsCollected;
    this.gameOverReason = snap.gameOverReason;
    this.showGameOverOverlay = snap.showGameOverOverlay;
    this.graveyardStarsEarned = snap.graveyardStarsEarned;
    this.graveyardStarsVisible = snap.graveyardStarsVisible;
    this.graveyardStarRattleTimer = snap.graveyardStarRattleActive ? 0.5 : 0;
    this.graveyardStarsDismissProgress = snap.graveyardStarsDismissProgress;
    this.snowstormIntensity = snap.snowstormIntensity;
    this.lastMatchSummary = snap.lastMatchSummary;
    const prevDlcPhase = this.lanClientDlc1State?.phase ?? null;
    this.lanClientDlc1State = snap.dlc1State ?? null;
    if (snap.dlc1State) {
      this.activeDlcId = 'pines_2_dlc_1';
      this.dlc1Statues = snap.dlc1State.statues.map((st) => ({ ...st }));
      this.dlc1CabinExterior = snap.dlc1State.cabinExterior
        ? { ...snap.dlc1State.cabinExterior }
        : null;
      this.dlc1CompletedAct1 = snap.dlc1State.completedAct1;
      this.dlc1Act3GraceTimer = snap.dlc1State.breachSecondsLeft ?? 0;
      if (snap.dlc1State.phase === 'epilogue') {
        const blackoutTimer = snap.dlc1State.epilogueBlackoutTimer ?? 0;
        this.dlc1EpilogueBlackoutTimer = blackoutTimer;
        if (blackoutTimer >= 3.0) {
          if (!this.dlc1FinaleDirector) {
            this.dlc1FinaleDirector = new Dlc1FinaleDirector(this.mapSeed, ARENA_WIDTH, ARENA_HEIGHT);
            soundEngine.setTitleMusicActive(false);
            soundEngine.startDlcFinaleMusic();
          }
          if (
            typeof snap.dlc1State.finaleElapsed === 'number' &&
            Math.abs(snap.dlc1State.finaleElapsed - this.dlc1FinaleDirector.elapsed) > 0.18
          ) {
            this.dlc1FinaleDirector.elapsed = snap.dlc1State.finaleElapsed;
          }
        } else {
          if (this.dlc1FinaleDirector) {
            this.dlc1FinaleDirector = null;
          }
          soundEngine.setDlcFinaleMusicActive(false);
          soundEngine.stopDlcTvRadio();
          soundEngine.setStageMusic('none');
          soundEngine.setTitleMusicActive(false);
        }
      } else {
        this.dlc1EpilogueBlackoutTimer = 0;
        if (this.dlc1FinaleDirector) {
          this.dlc1FinaleDirector = null;
          soundEngine.setDlcFinaleMusicActive(false);
        }
      }
      if (prevDlcPhase !== snap.dlc1State.phase) {
        this.rebuildActiveGroundCanvas();
      }
    }
    if (snap.woodpiles) {
      this.matchWoodpiles = snap.woodpiles.map((w) => ({ ...w }));
    }
    if (snap.cityStatues) {
      this.cityStatues = snap.cityStatues.map((st) => ({ ...st }));
    }
    this.acidSpits = snap.acidSpits.map((s) => ({ ...s }));
    this.items = snap.items.map((it) => ({ ...it }));
    this.groundWeapons = snap.groundWeapons.map((gw) => ({ ...gw }));
    this.groundFireHazards = snap.groundFireHazards.map((hz) => ({ ...hz }));
    this.thrownDynamites = snap.thrownDynamites.map((d) => ({ ...d }));
    this.redImpalas = snap.redImpalas.map((car) => ({ ...car }));
    this.descendingStars = snap.descendingStars.map((ds) => ({ ...ds }));
    if (snap.dlc2State !== undefined || snap.dlc3State !== undefined) {
      this.applyLanDlcState({ dlc2State: snap.dlc2State, dlc3State: snap.dlc3State });
    }
    if (snap.fxEvents && snap.fxEvents.length > 0) {
      this.applyLanFxBatch(snap.fxEvents);
    }
    if (!this.lanClientFxActive) {
      this.lightPulses = snap.lightPulses.map((lp) => ({ ...lp }));
      this.floatingTexts = snap.floatingTexts.map((ft) => ({ ...ft }));
    }
    this.lanDisconnectedPlayers = new Set(snap.disconnectedPlayerIds ?? []);

    this.bullets = snap.bullets.map((b) => ({
      ownerPlayerId: b.ownerPlayerId,
      x: b.x,
      y: b.y,
      prevX: b.prevX,
      prevY: b.prevY,
      vx: b.vx,
      vy: b.vy,
      damage: 0,
      life: 1,
      pierce: 0,
      hitZombieIds: [],
      maxDist: SHOOT_MAX_RANGE,
      traveled: 0,
      weaponId: b.weaponId,
      isExplosive: b.isExplosive,
      isFlare: b.isFlare,
      isNail: b.isNail,
      isBolt: b.isBolt,
      isPellet: b.isPellet,
    }));

    // Smoothly interpolate remote players & keep predicted local player position for 0-lag feel
    const samePlayerLayout =
      this.players.length === snap.players.length &&
      this.players.every((p, idx) => p.id === snap.players[idx]?.id);
    if (!samePlayerLayout) {
      this.players = snap.players.map((p) => ({
        ...p,
        slots: [...p.slots] as [WeaponId, WeaponId, WeaponId, WeaponId],
      }));
      this.activePlayerCount = Math.max(1, Math.min(4, this.players.length)) as 1 | 2 | 3 | 4;
      this.lanClientTargetPlayers.clear();
      for (const p of this.players) {
        this.lanClientTargetPlayers.set(p.id, {
          x: p.x,
          y: p.y,
          vx: p.vx,
          vy: p.vy,
          aimAngle: p.aimAngle,
          recvTime: this.time,
        });
      }
    } else {
      for (let i = 0; i < snap.players.length; i++) {
        const sp = snap.players[i];
        const cur = this.players[i];
        const prevX = cur.x;
        const prevY = cur.y;
        const prevAim = cur.aimAngle;
        const prevWalk = cur.walkPhase;
        const isLocal = sp.id === this.lanLocalPlayerId;
        const dist = Math.hypot(sp.x - prevX, sp.y - prevY);
        Object.assign(cur, sp, {
          slots: [...sp.slots] as [WeaponId, WeaponId, WeaponId, WeaponId],
        });
        const preserveThreshold = isLocal ? 145 : 84;
        if (dist < preserveThreshold) {
          cur.x = prevX;
          cur.y = prevY;
          cur.walkPhase = prevWalk;
          if (isLocal && this.settings.aimMode === 'mouse' && !this.isTouchMode && !this.lanHasMobilePlayer) {
            cur.aimAngle = prevAim;
          } else if (!isLocal) {
            cur.aimAngle = prevAim;
          }
        }
        this.lanClientTargetPlayers.set(sp.id, {
          x: sp.x,
          y: sp.y,
          vx: sp.vx,
          vy: sp.vy,
          aimAngle: sp.aimAngle,
          recvTime: this.time,
        });
        let pBuf = this.lanClientPlayerBuffers.get(sp.id);
        if (!pBuf) {
          pBuf = [];
          this.lanClientPlayerBuffers.set(sp.id, pBuf);
        }
        pBuf.push({
          x: sp.x,
          y: sp.y,
          vx: sp.vx,
          vy: sp.vy,
          aimAngle: sp.aimAngle,
          hostTime,
          recvTime: this.time,
        });
        if (pBuf.length > 8) pBuf.splice(0, pBuf.length - 8);
      }
      const ackSeq = snap.ackInputByPlayer?.[this.lanLocalPlayerId];
      if (typeof ackSeq === 'number' && ackSeq > 0) {
        while (this.lanClientInputHistory.length > 0 && this.lanClientInputHistory[0].seq <= ackSeq) {
          this.lanClientInputHistory.shift();
        }
      }
    }

    // Smoothly interpolate zombies with multi-sample jitter buffer + velocity dead-reckoning
    const prevZombiesById = new Map<number, Zombie>();
    for (const z of this.zombies) {
      prevZombiesById.set(z.id, z);
    }
    const nextTargets = new Map<
      number,
      { x: number; y: number; vx: number; vy: number; facingAngle?: number; recvTime: number }
    >();
    const activeZIds = new Set<number>();
    this.zombies = snap.zombies.map((sz) => {
      activeZIds.add(sz.id);
      const existing = prevZombiesById.get(sz.id);
      const dist = existing ? Math.hypot(sz.x - existing.x, sz.y - existing.y) : 999;
      nextTargets.set(sz.id, {
        x: sz.x,
        y: sz.y,
        vx: sz.vx,
        vy: sz.vy,
        facingAngle: sz.facingAngle,
        recvTime: this.time,
      });
      let zBuf = this.lanClientZombieBuffers.get(sz.id);
      if (!zBuf) {
        zBuf = [];
        this.lanClientZombieBuffers.set(sz.id, zBuf);
      }
      zBuf.push({
        x: sz.x,
        y: sz.y,
        vx: sz.vx,
        vy: sz.vy,
        facingAngle: sz.facingAngle,
        hostTime,
        recvTime: this.time,
      });
      if (zBuf.length > 8) zBuf.splice(0, zBuf.length - 8);
      return {
        id: sz.id,
        kind: sz.kind,
        x: existing && dist < 120 ? existing.x : sz.x,
        y: existing && dist < 120 ? existing.y : sz.y,
        vx: sz.vx,
        vy: sz.vy,
        hp: sz.hp,
        maxHp: sz.maxHp,
        speed: 60,
        facingAngle: existing && dist < 120 ? existing.facingAngle : sz.facingAngle,
        walkPhase: existing ? existing.walkPhase : sz.walkPhase,
        hitFlash: sz.hitFlash,
        knockX: 0,
        knockY: 0,
        variant: existing ? existing.variant : (sz.id % 4),
        burnTimer: sz.burnTimer,
        burnTickTimer: 0,
        burnDamage: 1,
        repelTimer: 0,
        repelOriginX: 0,
        repelOriginY: 0,
        stolenFuel: sz.stolenFuel,
        emergeTimer: sz.emergeTimer,
        lastHitByPlayerId: null,
        isRed: sz.isRed,
        isGreenGlowing: sz.isGreenGlowing,
        specialTimer: sz.specialTimer,
        pinnedTimer: sz.pinnedTimer,
      };
    });
    this.lanClientTargetZombies = nextTargets;
    for (const id of this.lanClientZombieBuffers.keys()) {
      if (!activeZIds.has(id)) {
        this.lanClientZombieBuffers.delete(id);
      }
    }

    if (snap.obstacles) {
      this.obstacles = snap.obstacles.map((o) => ({ ...o }));
      if (snap.obstacleRev !== this.lanClientLastObstacleRev) {
        this.lanClientLastObstacleRev = snap.obstacleRev;
        this.lanClientObstacleBehindSince = 0;
        this.rebuildActiveGroundCanvas();
      }
    }

    if (snap.sounds) {
      for (const s of snap.sounds) {
        soundEngine.playRemoteEvent(s.method, s.args);
      }
    }

    const curLocal = this.players.find((pl) => pl.id === this.lanLocalPlayerId);
    if (
      prevLocalHp !== null &&
      curLocal &&
      curLocal.hp < prevLocalHp &&
      this.settings.screenShake &&
      this.lanRole === 'client'
    ) {
      this.screenShake = Math.max(this.screenShake, 9.0);
    }
    const curLocalSig = curLocal
      ? `${curLocal.alive}:${curLocal.downed}:${curLocal.eliminated}:${curLocal.activeWeaponSlot}:${curLocal.slots.join(',')}`
      : '';
    const urgentHudChange =
      prevStatus !== this.status ||
      prevShowOverlay !== this.showGameOverOverlay ||
      !samePlayerLayout ||
      prevLocalSig !== curLocalSig;
    this.pushHud(urgentHudChange);
  }

  public sampleLocalLanClientInput(consumeTransient = true): LanClientInputFrame {
    if (consumeTransient) {
      this.lanLocalInputSeq += 1;
    }
    const keysCfg = this.settings.playerKeys[0];
    const allowKeyboard = true;
    const gpState = this.activeGamepadStates[0];
    const gpBind = this.settings.gamepadBindings[0];

    let ix = this.virtualMoveX;
    let iy = this.virtualMoveY;
    if (allowKeyboard && keysCfg) {
      if (this.keys.has(keysCfg.up)) iy -= 1;
      if (this.keys.has(keysCfg.down)) iy += 1;
      if (this.keys.has(keysCfg.left)) ix -= 1;
      if (this.keys.has(keysCfg.right)) ix += 1;
      const boundSet = new Set(Object.values(keysCfg));
      if (!boundSet.has('ArrowUp') && this.keys.has('ArrowUp')) iy -= 1;
      if (!boundSet.has('ArrowDown') && this.keys.has('ArrowDown')) iy += 1;
      if (!boundSet.has('ArrowLeft') && this.keys.has('ArrowLeft')) ix -= 1;
      if (!boundSet.has('ArrowRight') && this.keys.has('ArrowRight')) ix += 1;
    }
    if (gpState) {
      ix += gpState.moveX;
      iy += gpState.moveY;
    }
    const mag = Math.hypot(ix, iy);
    if (mag < 0.08) {
      ix = 0;
      iy = 0;
    } else if (mag > 1) {
      ix /= mag;
      iy /= mag;
    }

    const localPlayer =
      this.players.find((pl) => pl.id === this.lanLocalPlayerId) ?? this.players[0];
    let hasExplicitAim = false;
    let aimAngle = localPlayer?.aimAngle ?? -Math.PI / 2;

    const lanMobileLocked = this.lanHasMobilePlayer;
    const battleNearestForced =
      this.activeMatchMode === 'battle' &&
      (this.battleAimPolicy === 'nearest' || this.isTouchMode || lanMobileLocked);
    const battleManualForced =
      this.activeMatchMode === 'battle' && !battleNearestForced && this.battleAimPolicy === 'manual';
    const forceAutoNearest = battleNearestForced || this.isTouchMode || lanMobileLocked;
    const useMouseAim =
      !forceAutoNearest &&
      (this.settings.aimMode === 'mouse' || battleManualForced) &&
      allowKeyboard;
    if (!forceAutoNearest && gpState && Math.hypot(gpState.aimX, gpState.aimY) > 0.15) {
      hasExplicitAim = true;
      aimAngle = Math.atan2(gpState.aimY, gpState.aimX);
    } else if (useMouseAim && localPlayer) {
      const { width: viewW, height: viewH } = this.getActiveViewportSize();
      hasExplicitAim = true;
      aimAngle = Math.atan2(
        (this.mouseY * viewH) / ARENA_HEIGHT + this.cameraY - (localPlayer.y - 14),
        (this.mouseX * viewW) / ARENA_WIDTH + this.cameraX - localPlayer.x
      );
    } else if (!forceAutoNearest && battleManualForced && localPlayer) {
      hasExplicitAim = true;
      aimAngle =
        Math.hypot(ix, iy) > 0.1
          ? Math.atan2(iy, ix)
          : localPlayer.lastMoveAngle;
    }

    const gpActionDown = Boolean(gpState && gpBind && gpState.buttons[gpBind.action]);
    const actionDown =
      gpActionDown ||
      (allowKeyboard && useMouseAim
        ? this.rightMouseDown || Boolean(keysCfg && this.keys.has(keysCfg.action))
        : Boolean(allowKeyboard && keysCfg && this.keys.has(keysCfg.action)) ||
          this.virtualActionDown);

    const gpShootDown = Boolean(gpState && gpBind && gpState.buttons[gpBind.shoot]);
    const shooting =
      gpShootDown ||
      Boolean(allowKeyboard && keysCfg && this.keys.has(keysCfg.shoot)) ||
      Boolean(allowKeyboard && this.mouseDown);

    void consumeTransient;

    const nowMs = performance.now();
    const needsResync =
      this.lanClientObstacleBehindSince > 0 &&
      nowMs - this.lanClientObstacleBehindSince > 900 &&
      nowMs - this.lanClientLastResyncReqAt > 1800;
    if (needsResync && consumeTransient) {
      this.lanClientLastResyncReqAt = nowMs;
    }

    return {
      seq: this.lanLocalInputSeq,
      moveX: Math.round(ix * 50) / 50,
      moveY: Math.round(iy * 50) / 50,
      aimAngle: Math.round(aimAngle * 50) / 50,
      hasExplicitAim,
      shooting,
      actionDown,
      useEmberCount: this.lanLocalEmberSeq,
      ackObstacleRev: this.lanClientLastObstacleRev,
      ackFxId: this.lanClientLastFxId,
      requestResync: needsResync && consumeTransient ? true : undefined,
      clientTs: consumeTransient ? Math.round(nowMs) : undefined,
    };
  }

  private resetTutorialState() {
    this.tutorialActive = false;
    this.tutorialPhase = 'done';
    this.tutorialPhaseTimer = 0;
    this.tutorialFadeAlpha = 0;
    this.tutorialCheckpointFlash = 0;
    this.tutorialCheckpoint = null;
    this.tutorialUsedInputs = { move: false, shoot: false, action: false, ember: false };
    this.tutorialShowItems = false;
    this.tutorialShowHearts = false;
    this.tutorialShowWeapon = false;
    this.tutorialShowFireFuel = false;
    this.tutorialShowClock = false;
    this.tutorialShowControlsCard = false;
    this.tutorialHeartsRevealAge = 0;
    this.tutorialHeartsLastTickCount = 0;
    this.tutorialBranchIds = [];
    this.tutorialTreeRefs = [];
    this.tutorialCombatZombieIds = [];
    this.tutorialEmberPickedUp = false;
    this.tutorialEmberZombiesSpawned = false;
    this.tutorialEmberRespawnTimer = 0;
    this.tutorialEmberPromptActive = false;
    this.tutorialEmberPromptZombieId = null;
    this.tutorialClockIntroPhase = 'hidden';
    this.tutorialClockIntroProgress = 0;
  }

  private initTutorialRun() {
    this.resetTutorialState();
    this.tutorialActive = true;
    this.tutorialPhase = 'awake';
    this.tutorialPhaseTimer = 0;
    this.tutorialFadeAlpha = 1;
    this.tutorialActiveDevice = this.isTouchMode ? 'touch' : 'keyboard';
    this.tutorialShowControlsCard = true;
    this.items = [];
    this.zombies = [];
    this.groundWeapons = [];
    this.fireFuel = MAX_FIRE_FUEL;
    if (this.matchLightSources[0]) {
      this.matchLightSources[0].fuel = MAX_FIRE_FUEL;
      this.matchLightSources[0].prevStageId = 'large';
    }
    this.roundElapsed = 0;
    this.pushHud(true);
  }

  private markTutorialInputUsed(action: TutorialInputAction) {
    if (!this.tutorialActive) return;
    if (this.tutorialUsedInputs[action]) return;
    this.tutorialUsedInputs[action] = true;
    this.pushHud(true);
  }

  private formatTutorialActionButtonLabel(): string {
    if (this.tutorialActiveDevice === 'touch') return tx('MACHADO', 'AXE');
    if (this.tutorialActiveDevice === 'gamepad') {
      const gp = this.activeGamepadStates[0];
      const bind = this.settings.gamepadBindings[0];
      return getGamepadButtonLabel(
        bind?.action ?? 2,
        gp?.family ?? 'xbox',
        this.settings.gamepadProfile
      );
    }
    const keys = this.settings.playerKeys[0];
    return formatKeyCode(keys?.action ?? 'KeyE');
  }

  private formatTutorialEmberButtonLabel(): string {
    if (this.tutorialActiveDevice === 'touch') return tx('BRASA', 'EMBER');
    if (this.tutorialActiveDevice === 'gamepad') {
      const gp = this.activeGamepadStates[0];
      const bind = this.settings.gamepadBindings[0];
      return getGamepadButtonLabel(
        bind?.useEmber ?? 3,
        gp?.family ?? 'xbox',
        this.settings.gamepadProfile
      );
    }
    const keys = this.settings.playerKeys[0];
    return formatKeyCode(keys?.useEmber ?? 'KeyQ');
  }

  private getTutorialHudState(): TutorialHudState | null {
    if (!this.tutorialActive) return null;
    return {
      active: true,
      phase: this.tutorialPhase,
      showItems: this.tutorialShowItems,
      showHearts: this.tutorialShowHearts,
      showWeapon: this.tutorialShowWeapon,
      showFireFuel: this.tutorialShowFireFuel,
      showClock: this.tutorialShowClock,
      showControlsCard: this.tutorialShowControlsCard,
      usedInputs: { ...this.tutorialUsedInputs },
      activeInputDevice: this.tutorialActiveDevice,
      heartsRevealAge: this.tutorialHeartsRevealAge,
      clockIntroPhase: this.tutorialClockIntroPhase,
      clockIntroProgress: this.tutorialClockIntroProgress,
      emberPromptActive: this.tutorialEmberPromptActive,
      actionButtonLabel: this.formatTutorialActionButtonLabel(),
      emberButtonLabel: this.formatTutorialEmberButtonLabel(),
    };
  }

  private findSafeTutorialSpot(originX: number, originY: number, angle: number, radius: number): { x: number; y: number } {
    for (let attempt = 0; attempt < 12; attempt++) {
      const a = angle + attempt * 0.42;
      const r = radius + (attempt % 3) * 18;
      const tx = Math.max(64, Math.min(this.width - 64, originX + Math.cos(a) * r));
      const ty = Math.max(76, Math.min(this.height - 64, originY + Math.sin(a) * r));
      const blocked = this.obstacles.some((obs) => {
        if (obs.kind === 'stump') return false;
        const minD = (obs.radius ?? 16) + 22;
        return Math.hypot(tx - obs.x, ty - obs.y) < minD;
      });
      if (!blocked && Math.hypot(tx - this.editorCampfire.x, ty - this.editorCampfire.y) >= 62) {
        return { x: tx, y: ty };
      }
    }
    return {
      x: Math.max(64, Math.min(this.width - 64, originX + Math.cos(angle) * radius)),
      y: Math.max(76, Math.min(this.height - 64, originY + Math.sin(angle) * radius)),
    };
  }

  private spawnTutorialBranches() {
    this.tutorialBranchIds = [];
    const cx = this.editorCampfire.x;
    const cy = this.editorCampfire.y;
    const angles = [-0.55, 2.05, 3.65];
    for (let i = 0; i < 3; i++) {
      const spot = this.findSafeTutorialSpot(cx, cy, angles[i], 112 + i * 10);
      const id = this.nextEntityId++;
      this.items.push({
        id,
        x: spot.x,
        y: spot.y,
        kind: 'branch',
        bobPhase: i * 1.3,
        life: 9999,
      });
      this.tutorialBranchIds.push(id);
    }
  }

  private spawnTutorialZombies(count: number, distBase: number) {
    const cx = this.editorCampfire.x;
    const cy = this.editorCampfire.y;
    this.tutorialCombatZombieIds = [];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + 0.35;
      const spot = this.findSafeTutorialSpot(cx, cy, angle, distBase);
      const z = this.createPreparedZombie('normal', spot.x, spot.y, false, 0);
      this.zombies.push(z);
      this.tutorialCombatZombieIds.push(z.id);
    }
  }

  private ensureTutorialTrees() {
    const cx = this.editorCampfire.x;
    const cy = this.editorCampfire.y;
    const livingPines = this.obstacles
      .filter((o) => o.kind === 'pine')
      .map((o) => ({ obs: o, d: Math.hypot(o.x - cx, o.y - cy) }))
      .sort((a, b) => a.d - b.d);

    const picked = livingPines.slice(0, 4).map((e) => e.obs);
    if (picked.length < 3) {
      const needed = 3 - picked.length;
      for (let i = 0; i < needed; i++) {
        const angle = (Math.PI * 2 * i) / needed + 0.85;
        const spot = this.findSafeTutorialSpot(cx, cy, angle, 165);
        const newPine: Obstacle = {
          x: spot.x,
          y: spot.y,
          radius: 17,
          kind: 'pine',
          variant: i % 3,
          chopProgress: 0,
        };
        this.obstacles.push(newPine);
        picked.push(newPine);
      }
      this.rebuildActiveGroundCanvas();
    }
    this.tutorialTreeRefs = picked;
  }

  private spawnTutorialEmber() {
    const p = this.players[0];
    const cx = this.editorCampfire.x;
    const cy = this.editorCampfire.y;
    const baseAngle = p ? Math.atan2(p.y - cy, p.x - cx) + Math.PI * 0.65 : 0.4;
    const spot = this.findSafeTutorialSpot(cx, cy, baseAngle, 86);
    this.items.push({
      id: this.nextEntityId++,
      x: spot.x,
      y: spot.y,
      kind: 'ember',
      bobPhase: 0,
      life: 9999,
    });
  }

  private restartTutorialCheckpoint() {
    const p = this.players[0];
    if (!p || !this.tutorialCheckpoint) return;
    this.tutorialCheckpointFlash = 0.55;
    this.keys.clear();
    this.mouseDown = false;
    this.rightMouseDown = false;
    this.bullets = [];
    this.acidSpits = [];
    this.zombies = [];
    this.groundFireHazards = [];
    this.thrownDynamites = [];

    const spawn = this.findSafeTutorialSpot(this.editorCampfire.x, this.editorCampfire.y, -Math.PI / 2, 62);
    p.x = spawn.x;
    p.y = spawn.y;
    p.hp = p.maxHp;
    p.alive = true;
    p.downed = false;
    p.eliminated = false;
    p.invulnTimer = 1.2;
    p.stunTimer = 0;

    this.fireFuel = MAX_FIRE_FUEL;
    if (this.matchLightSources[0]) {
      this.matchLightSources[0].fuel = MAX_FIRE_FUEL;
      this.matchLightSources[0].prevStageId = 'large';
    }
    this.extinguishedTimer = 0;
    this.darknessDefeatTimer = 0;

    if (this.tutorialCheckpoint === 'combat') {
      this.tutorialPhase = 'combat';
      this.tutorialPhaseTimer = 0;
      this.spawnTutorialZombies(3, 215);
    } else if (this.tutorialCheckpoint === 'ember') {
      this.tutorialPhase = 'ember';
      this.tutorialPhaseTimer = 0;
      this.tutorialEmberPickedUp = false;
      this.tutorialEmberZombiesSpawned = false;
      this.tutorialEmberRespawnTimer = 0;
      this.tutorialEmberPromptActive = false;
      this.tutorialEmberPromptZombieId = null;
      p.pocketEmbers = 0;
      this.items = this.items.filter((it) => it.kind !== 'ember');
      this.spawnTutorialEmber();
    }
    this.pushHud(true);
  }

  private updateTutorial(dt: number) {
    this.tutorialPhaseTimer += dt;
    if (this.tutorialFadeAlpha > 0) {
      this.tutorialFadeAlpha = Math.max(0, this.tutorialFadeAlpha - dt / 1.75);
    }
    if (this.tutorialCheckpointFlash > 0) {
      this.tutorialCheckpointFlash = Math.max(0, this.tutorialCheckpointFlash - dt);
    }

    const p = this.players[0];
    if (!p) return;

    if (this.tutorialPhase === 'awake') {
      const waitGoal = this.tutorialUsedInputs.move ? 2.1 : 3.4;
      if (this.tutorialPhaseTimer >= waitGoal) {
        this.tutorialPhase = 'branches';
        this.tutorialPhaseTimer = 0;
        this.spawnTutorialBranches();
        soundEngine.playPickup(0);
        this.pushHud(true);
      }
      return;
    }

    if (this.tutorialPhase === 'branches') {
      const remainingBranches = this.items.filter((it) =>
        this.tutorialBranchIds.includes(it.id)
      ).length;
      if (remainingBranches === 0 || p.carriedBranches >= 3) {
        this.tutorialShowItems = true;
        this.tutorialPhase = 'refuel';
        this.tutorialPhaseTimer = 0;
        this.pushHud(true);
      }
      return;
    }

    if (this.tutorialPhase === 'refuel') {
      const remainingBranches = this.items.filter((it) =>
        this.tutorialBranchIds.includes(it.id)
      ).length;
      if (this.fireFuel > 46) {
        this.fireFuel = Math.max(46, this.fireFuel - 17 * dt);
        if (this.matchLightSources[0]) {
          this.matchLightSources[0].fuel = this.fireFuel;
        }
      }
      if (remainingBranches === 0 && p.carriedBranches === 0) {
        this.fireFuel = MAX_FIRE_FUEL;
        if (this.matchLightSources[0]) {
          this.matchLightSources[0].fuel = MAX_FIRE_FUEL;
          this.matchLightSources[0].prevStageId = 'large';
        }
        this.fireBounceTimer = 0.45;
        this.lightPulses.push({
          x: this.editorCampfire.x,
          y: this.editorCampfire.y,
          radius: 14,
          maxRadius: 230,
          life: 0.6,
          maxLife: 0.6,
        });
        soundEngine.playFireLevelUp();
        this.tutorialCheckpoint = 'combat';
        this.tutorialPhase = 'combat';
        this.tutorialPhaseTimer = 0;
        this.tutorialShowHearts = true;
        this.tutorialShowWeapon = true;
        this.tutorialHeartsRevealAge = 0;
        this.tutorialHeartsLastTickCount = 0;
        this.tutorialShowControlsCard = false;
        p.hp = p.maxHp;
        this.spawnTutorialZombies(3, 215);
        this.pushHud(true);
      }
      return;
    }

    if (this.tutorialPhase === 'combat') {
      this.tutorialHeartsRevealAge += dt;
      const revealedCount = Math.min(
        p.maxHp,
        Math.floor(this.tutorialHeartsRevealAge / 0.3) + 1
      );
      if (revealedCount > this.tutorialHeartsLastTickCount) {
        this.tutorialHeartsLastTickCount = revealedCount;
        soundEngine.playUiClick();
      }
      if (this.zombies.length === 0 && this.tutorialPhaseTimer > 0.35) {
        this.tutorialPhase = 'chop';
        this.tutorialPhaseTimer = 0;
        this.fireFuel = 0;
        if (this.matchLightSources[0]) {
          this.matchLightSources[0].fuel = 0;
          this.matchLightSources[0].prevStageId = getFireStage(0).id;
        }
        this.ensureTutorialTrees();
        soundEngine.playFireDecay();
        this.pushHud(true);
      }
      return;
    }

    if (this.tutorialPhase === 'chop') {
      const aliveHighlighted = this.tutorialTreeRefs.filter(
        (obs) => obs.kind === 'pine' && this.obstacles.includes(obs)
      );
      const hasGroundTrunk = this.items.some((it) => it.kind === 'trunk');
      if (aliveHighlighted.length < 2 && this.fireFuel < MAX_FIRE_FUEL && !hasGroundTrunk && p.carriedTrunks === 0) {
        this.ensureTutorialTrees();
      }
      if (this.fireFuel >= MAX_FIRE_FUEL) {
        this.fireFuel = MAX_FIRE_FUEL;
        if (this.matchLightSources[0]) {
          this.matchLightSources[0].fuel = MAX_FIRE_FUEL;
          this.matchLightSources[0].prevStageId = 'large';
        }
        this.tutorialShowFireFuel = true;
        this.tutorialCheckpoint = 'ember';
        this.tutorialPhase = 'ember';
        this.tutorialPhaseTimer = 0;
        this.tutorialEmberPickedUp = false;
        this.tutorialEmberZombiesSpawned = false;
        this.tutorialEmberRespawnTimer = 0;
        this.tutorialEmberPromptActive = false;
        this.tutorialEmberPromptZombieId = null;
        this.fireBounceTimer = 0.5;
        this.lightPulses.push({
          x: this.editorCampfire.x,
          y: this.editorCampfire.y,
          radius: 16,
          maxRadius: 245,
          life: 0.65,
          maxLife: 0.65,
        });
        soundEngine.playFireLevelUp();
        this.spawnTutorialEmber();
        this.pushHud(true);
      }
      return;
    }

    if (this.tutorialPhase === 'ember') {
      if (!this.tutorialEmberPickedUp) {
        if (p.pocketEmbers > 0) {
          this.tutorialEmberPickedUp = true;
          this.tutorialEmberZombiesSpawned = true;
          this.tutorialPhaseTimer = 0;
          this.spawnTutorialZombies(5, 245);
          this.pushHud(true);
        }
        return;
      }

      if (this.zombies.length === 0) {
        this.tutorialEmberPromptActive = false;
        this.tutorialEmberPromptZombieId = null;
        this.tutorialPhase = 'clock_intro';
        this.tutorialPhaseTimer = 0;
        this.tutorialClockIntroPhase = 'center';
        this.tutorialClockIntroProgress = 0;
        soundEngine.playFireLevelUp();
        this.pushHud(true);
        return;
      }

      let closestZ: Zombie | null = null;
      let closestD = Infinity;
      for (const z of this.zombies) {
        if (z.hp <= 0) continue;
        const d = Math.hypot(z.x - p.x, z.y - p.y);
        if (d < closestD) {
          closestD = d;
          closestZ = z;
        }
      }
      const prevPrompt = this.tutorialEmberPromptActive;
      if (closestZ && closestD <= 128 && p.pocketEmbers > 0) {
        this.tutorialEmberPromptActive = true;
        this.tutorialEmberPromptZombieId = closestZ.id;
      } else {
        this.tutorialEmberPromptActive = false;
        this.tutorialEmberPromptZombieId = null;
      }
      if (prevPrompt !== this.tutorialEmberPromptActive) {
        this.pushHud(true);
      }

      if (p.pocketEmbers <= 0 && !this.items.some((it) => it.kind === 'ember')) {
        this.tutorialEmberRespawnTimer += dt;
        if (this.tutorialEmberRespawnTimer >= 3.5) {
          this.tutorialEmberRespawnTimer = 0;
          this.spawnTutorialEmber();
        }
      } else {
        this.tutorialEmberRespawnTimer = 0;
      }
      return;
    }

    if (this.tutorialPhase === 'clock_intro') {
      const centerHold = 1.15;
      const flyDur = 0.7;
      if (this.tutorialPhaseTimer < centerHold) {
        this.tutorialClockIntroPhase = 'center';
        this.tutorialClockIntroProgress = Math.max(0, Math.min(1, this.tutorialPhaseTimer / centerHold));
      } else if (this.tutorialPhaseTimer < centerHold + flyDur) {
        this.tutorialClockIntroPhase = 'flying';
        this.tutorialClockIntroProgress = Math.max(
          0,
          Math.min(1, (this.tutorialPhaseTimer - centerHold) / flyDur)
        );
      } else {
        this.tutorialClockIntroPhase = 'docked';
        this.tutorialClockIntroProgress = 1;
        this.tutorialShowClock = true;
        this.tutorialActive = false;
        this.tutorialPhase = 'done';
        this.roundElapsed = 0;
        this.branchSpawnTimer = 6.5;
        this.rareEmberTimer = 28.0;
        this.hordeGapTimer = 2.0;
        this.pushHud(true);
      }
    }
  }

  private drawTutorialBadge(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    label: string,
    accentHex: string,
    strong = false,
    icon?: 'axe' | 'ember'
  ) {
    ctx.save();
    ctx.font = strong
      ? 'bold 11px "Press Start 2P", monospace'
      : 'bold 9.5px "Press Start 2P", monospace';
    const textW = ctx.measureText(label).width;
    const iconW = icon ? 16 : 0;
    const iconGap = icon ? 6 : 0;
    const padX = strong ? 9 : 7;
    const h = strong ? 24 : 20;
    const w = Math.round(iconW + iconGap + textW + padX * 2);
    const rx = Math.round(x - w / 2);
    const ry = Math.round(y - h / 2);

    ctx.fillStyle = '#050608';
    ctx.fillRect(rx + 3, ry + 3, w, h);

    ctx.fillStyle = strong ? accentHex : '#f7ebd0';
    ctx.fillRect(rx, ry, w, h);

    ctx.strokeStyle = '#050608';
    ctx.lineWidth = strong ? 3 : 2;
    ctx.strokeRect(rx, ry, w, h);

    if (icon === 'axe') {
      const ix = rx + padX + 6;
      const iy = Math.round(y);
      // Handle
      ctx.fillStyle = '#5c3317';
      ctx.fillRect(ix - 1, iy - 4, 3, 11);
      // Blade
      ctx.fillStyle = '#dce4f2';
      ctx.fillRect(ix + 1, iy - 6, 6, 5);
      ctx.fillStyle = '#050608';
      ctx.fillRect(ix + 6, iy - 5, 1, 4);
    } else if (icon === 'ember') {
      const ix = rx + padX + 7;
      const iy = Math.round(y);
      ctx.fillStyle = '#050608';
      ctx.fillRect(ix - 5, iy - 4, 10, 9);
      ctx.fillStyle = '#fff1a8';
      ctx.fillRect(ix - 3, iy - 2, 6, 5);
      ctx.fillStyle = '#ff3d00';
      ctx.fillRect(ix - 2, iy - 6, 4, 3);
      ctx.fillRect(ix - 4, iy - 1, 2, 4);
      ctx.fillRect(ix + 2, iy - 1, 2, 4);
    }

    ctx.fillStyle = '#050608';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, rx + padX + iconW + iconGap, Math.round(y + 1));
    ctx.restore();
  }

  private drawTutorialWorldOverlays(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number
  ) {
    const bob = Math.sin(this.time * 6.5) * 4;
    const p = this.players[0];

    // Branches / ember / trunk pickup beacons
    if (
      this.tutorialPhase === 'branches' ||
      this.tutorialPhase === 'refuel' ||
      this.tutorialPhase === 'chop' ||
      this.tutorialPhase === 'ember'
    ) {
      for (const it of this.items) {
        const shouldHighlight =
          (this.tutorialPhase === 'branches' && it.kind === 'branch') ||
          (this.tutorialPhase === 'refuel' && it.kind === 'branch') ||
          (this.tutorialPhase === 'chop' && it.kind === 'trunk') ||
          (this.tutorialPhase === 'ember' && it.kind === 'ember');
        if (!shouldHighlight) continue;
        const ix = Math.round(it.x - camX);
        const iy = Math.round(it.y - camY);
        const color =
          it.kind === 'ember' ? '#ff9f1c' : it.kind === 'trunk' ? '#ffbe55' : '#ffd466';

        ctx.save();
        // Ground target ring
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(ix, iy + 3, 14 + Math.sin(this.time * 5 + it.id) * 3, 8, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Downward HQ chevron arrow above item
        const ay = iy - 22 + bob;
        ctx.fillStyle = '#050608';
        ctx.beginPath();
        ctx.moveTo(ix + 2, ay + 12);
        ctx.lineTo(ix - 7, ay + 1);
        ctx.lineTo(ix + 11, ay + 1);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(ix, ay + 10);
        ctx.lineTo(ix - 8, ay);
        ctx.lineTo(ix + 8, ay);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#050608';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Campfire deposit beacon during refuel or while carrying trunks in chop
    if (
      p &&
      ((this.tutorialPhase === 'refuel' && p.carriedBranches > 0) ||
        (this.tutorialPhase === 'chop' && p.carriedTrunks > 0))
    ) {
      const fx = Math.round(this.editorCampfire.x - camX);
      const fy = Math.round(this.editorCampfire.y - camY);
      ctx.save();
      ctx.strokeStyle = '#ff6b21';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.ellipse(fx, fy + 6, 36 + Math.sin(this.time * 6) * 4, 21, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      const ay = fy - 42 + bob;
      ctx.fillStyle = '#ff6b21';
      ctx.beginPath();
      ctx.moveTo(fx, ay + 12);
      ctx.lineTo(fx - 10, ay);
      ctx.lineTo(fx + 10, ay);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#050608';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Highlighted trees in darkness + floating axe button above nearby tree
    if (this.tutorialPhase === 'chop' && p) {
      const nearbyPine = this.findNearestChoppablePine(p.x, p.y);
      const carryingTrunk = p.carriedTrunks > 0;
      for (let tIdx = 0; tIdx < this.tutorialTreeRefs.length; tIdx++) {
        const obs = this.tutorialTreeRefs[tIdx];
        if (obs.kind !== 'pine' || !this.obstacles.includes(obs)) continue;
        const tx = Math.round(obs.x - camX);
        const ty = Math.round(obs.y - camY);
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 5 + tIdx * 1.4);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 212, 102, ${(0.45 + pulse * 0.45).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(tx, ty + 4, 22 + pulse * 4, 12 + pulse * 2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        if (!carryingTrunk && nearbyPine && nearbyPine === obs) {
          this.drawTutorialBadge(
            ctx,
            tx,
            ty - 48 + Math.sin(this.time * 8) * 3,
            this.formatTutorialActionButtonLabel(),
            '#ffd466',
            true,
            'axe'
          );
        } else if (!carryingTrunk) {
          ctx.save();
          const ay = ty - 46 + bob * 0.7;
          ctx.fillStyle = '#ffd466';
          ctx.beginPath();
          ctx.moveTo(tx, ay + 9);
          ctx.lineTo(tx - 7, ay);
          ctx.lineTo(tx + 7, ay);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#050608';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Real-time strong ember button prompt over approaching zombie
    if (
      this.tutorialPhase === 'ember' &&
      this.tutorialEmberPromptActive &&
      this.tutorialEmberPromptZombieId !== null
    ) {
      const z = this.zombies.find((zz) => zz.id === this.tutorialEmberPromptZombieId && zz.hp > 0);
      if (z) {
        const zx = Math.max(58, Math.min(viewW - 58, z.x - camX));
        const zy = Math.max(52, Math.min(viewH - 42, z.y - camY - 38));
        const pulseScale = 1 + Math.sin(this.time * 14) * 0.14;
        ctx.save();
        ctx.translate(zx, zy);
        ctx.scale(pulseScale, pulseScale);
        // Impact ring behind prompt
        ctx.strokeStyle = '#ff6b21';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 44 + Math.sin(this.time * 12) * 8, 22 + Math.sin(this.time * 12) * 4, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        this.drawTutorialBadge(
          ctx,
          zx,
          zy,
          this.formatTutorialEmberButtonLabel(),
          '#ff6b21',
          true,
          'ember'
        );
      }
    }

    // Slow reveal from pitch black at the start of the run
    if (this.tutorialFadeAlpha > 0.004) {
      ctx.save();
      ctx.fillStyle = `rgba(3, 4, 7, ${Math.max(0, Math.min(1, this.tutorialFadeAlpha)).toFixed(3)})`;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    // Brief dark flash when resetting to a combat/ember checkpoint
    if (this.tutorialCheckpointFlash > 0.004) {
      const a = Math.min(1, this.tutorialCheckpointFlash / 0.55);
      ctx.save();
      ctx.fillStyle = `rgba(18, 6, 8, ${(a * 0.78).toFixed(3)})`;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }
  }

  public returnToTitle() {
    this.resetTutorialState();
    this.resetDlcAndCutsceneState(true);
    this.stopLanSession();
    this.lastMatchSetup = {
      ...this.lastMatchSetup,
      selectedDlcId: undefined,
    };
    if (
      this.status !== 'EDITOR' &&
      (this.activeMatchMode === 'custom' || this.isCustomBattleActive)
    ) {
      this.isCustomBattleActive = false;
      this.activeMatchMode = 'solo';
      this.battleCampfires = [];
      this.battleWinnerPlayerId = null;
      this.editorSandboxRules = normalizeSandboxRules(this.editorSandboxRules, this.editorScenario);
      const isBattleEditor = (this.editorSandboxRules.gameMode ?? 'survival') === 'battle';
      this.width = isBattleEditor ? BATTLE_ARENA_WIDTH : ARENA_WIDTH;
      this.height = isBattleEditor ? BATTLE_ARENA_HEIGHT : ARENA_HEIGHT;
      this.cameraX = 0;
      this.cameraY = 0;
      this.status = 'EDITOR';
      this.clearInputs();
      this.graves = [];
      this.graveyardSpawns = [];
      this.customSpawnQueue = [];
      this.zombies = [];
      this.bullets = [];
      this.acidSpits = [];
      this.items = [];
      this.groundWeapons = [];
      this.groundFireHazards = [];
      this.thrownDynamites = [];
      this.floatingTexts = [];
      this.lightPulses = [];
      this.dawnFactor = 0;
      this.fireFuel = MAX_FIRE_FUEL;
      this.blueFlameTimer = 0;
      this.blueFlameNoDecayTimer = 0;
      this.resetGraveyardEscalationState();
      this.extinguishedTimer = 0;
      this.darknessDefeatTimer = 0;
      this.defeatDelayTimer = 0;
      this.showGameOverOverlay = false;
      this.gameOverReason = null;
      this.buildArenaFromEditor();
      this.pushHud(true);
      return;
    }
    if (this.status === 'EDITOR') {
      this.persistLastTitleArena({
        kind: 'custom',
        seedText: this.seedText,
        layout: this.exportPresetLayout(),
      });
      this.cameraX = 0;
      this.cameraY = 0;
      this.status = 'TITLE';
      this.activeMatchMode = 'solo';
      this.activePlayerCount = 1;
      this.zombies = [];
      this.bullets = [];
      this.acidSpits = [];
      this.items = [];
      this.groundWeapons = [];
      this.groundFireHazards = [];
      this.thrownDynamites = [];
      this.floatingTexts = [];
      this.lightPulses = [];
      this.dawnFactor = 0;
      this.fireFuel = MAX_FIRE_FUEL;
      this.blueFlameTimer = 0;
      this.blueFlameNoDecayTimer = 0;
      this.resetGraveyardEscalationState();
      if (this.titleBbCityLocked) {
        this.buildTitleBbCityScene();
      } else {
        this.buildArenaFromEditor();
      }
      this.players = this.createInitialPlayers([this.lastMatchSetup.soloCharacter]);
      this.clearInputs();
      this.pushHud(true);
      return;
    }
    const prevMode = this.activeMatchMode;
    this.resetLightRadiusAnimations();
    this.resetArenaViewportDimensions();
    this.status = 'TITLE';
    this.activeMatchMode = 'solo';
    this.activePlayerCount = 1;
    if (prevMode === 'graveyard') {
      this.editorScenario = 'graveyard';
      this.editorLightSourceKind = 'lamp_post';
      this.cityStatues = [];
      this.citySnowPatches = [];
      this.cityBones = [];
    } else if (prevMode === 'city') {
      this.editorScenario = 'city';
      this.editorLightSourceKind = 'campfire';
      this.graves = [];
      this.initCityStatuesAndSnow(this.mapSeed || 303, 540, true);
    } else {
      this.editorScenario = 'forest';
      this.editorLightSourceKind = 'campfire';
      this.graves = [];
      this.cityStatues = [];
      this.citySnowPatches = [];
      this.cityBones = [];
    }
    this.graveyardSpawns = [];
    this.activeImpalaSpawns = [];
    this.redImpalas = [];
    this.snowstormTimer = 0;
    this.snowstormIntensity = 0;
    this.snowstormSoundTimer = 0;
    this.customSpawnQueue = [];
    this.zombies = [];
    this.bullets = [];
    this.acidSpits = [];
    this.items = [];
    this.groundWeapons = [];
    this.usedWeaponsInCurrentRun.clear();
    this.groundFireHazards = [];
    this.thrownDynamites = [];
    this.floatingTexts = [];
    this.lightPulses = [];
    this.dawnFactor = 0;
    this.fireFuel = MAX_FIRE_FUEL;
    this.blueFlameTimer = 0;
    this.blueFlameNoDecayTimer = 0;
    this.resetGraveyardEscalationState();
    this.extinguishedTimer = 0;
    this.darknessDefeatTimer = 0;
    this.defeatDelayTimer = 0;
    this.showGameOverOverlay = false;
    this.gameOverReason = null;
    this.restoreLastTitleArena();
    this.players = this.createInitialPlayers([this.lastMatchSetup.soloCharacter]);
    this.clearInputs();
    this.pushHud(true);
  }

  public togglePause() {
    const isFinalePlayback =
      Boolean(this.dlc1FinaleDirector) ||
      (this.isDlc1Active() && this.getActiveDlc1Phase() === 'epilogue');
    if (this.status === 'PLAYING') {
      this.status = 'PAUSED';
      if (isFinalePlayback) {
        soundEngine.setDlcFinaleMusicActive(true, true);
      }
      this.keys.clear();
      this.mouseDown = false;
      this.rightMouseDown = false;
      this.virtualActionDown = false;
      this.pushHud(true);
    } else if (this.status === 'PAUSED') {
      this.status = 'PLAYING';
      if (isFinalePlayback) {
        soundEngine.setDlcFinaleMusicActive(true, false);
      }
      this.pushHud(true);
    }
  }

  public setVirtualAction(down: boolean) {
    this.virtualActionDown = down;
  }

  public setInfiniteHealthCheat(enabled: boolean) {
    this.infiniteHealthCheat = enabled;
    if (enabled && !this.areCheatsDisabledForCurrentMatch()) {
      for (const p of this.players) {
        if (!p.isBot && !p.eliminated) {
          p.hp = p.maxHp;
        }
      }
    }
    this.pushHud(true);
  }

  public setAutoClickCheat(enabled: boolean) {
    this.autoClickCheat = enabled;
    this.autoClickPulse = false;
    this.pushHud(true);
  }

  private getEditorToolVariantMax(tool: EditorTool): number {
    switch (tool) {
      case 'dlc3_car':
        return 6;
      case 'dlc3_lamp':
        return 8;
      case 'pine':
      case 'rock':
      case 'stump':
      case 'bush':
        return 5;
      case 'tombstone':
      case 'grave_spawn':
      case 'car':
      case 'car_wreck':
      case 'moto':
      case 'moto_wreck':
      case 'snowman':
      case 'camp_van':
      case 'camp_tent':
      case 'camp_table':
      case 'camp_cooler':
      case 'barrel':
      case 'fallen_trunk':
        return 4;
      default:
        return 1;
    }
  }

  public getEditorToolVariant(tool: EditorTool): number {
    const max = this.getEditorToolVariantMax(tool);
    if (max <= 1) return 0;
    const raw = this.editorToolVariant[tool] ?? 0;
    return ((raw % max) + max) % max;
  }

  public cycleEditorToolVariant(): number | null {
    const tool = this.activeEditorTool;
    const max = this.getEditorToolVariantMax(tool);
    if (max <= 1) return null;
    const next = (this.getEditorToolVariant(tool) + 1) % max;
    this.editorToolVariant[tool] = next;
    soundEngine.playUiClick();
    return next;
  }

  public startControlsPreview(setup?: MatchSetupConfig) {
    soundEngine.unlock();
    if (!this.controlsPreviewActive) {
      this.previewPrevStatus = this.status;
    }
    this.controlsPreviewActive = true;
    const activeSetup = setup ?? this.lastMatchSetup;
    if (this.previewPrevStatus === 'TITLE') {
      this.editorScenario = 'forest';
      this.editorLightSourceKind = 'campfire';
      this.fireFuel = MAX_FIRE_FUEL;
      this.visualFireFuel = MAX_FIRE_FUEL;
      this.dawnFactor = 0;
      if (this.obstacles.length === 0) {
        this.generateProceduralEditorMap(activeSetup.seedText || generateRandomSeed(), false);
      }
    }
    const cx = this.editorCampfire.x;
    const cy = this.editorCampfire.y;
    const p = this.createPlayerInstance(1, activeSetup.soloCharacter ?? 'red', cx, cy + 56);
    p.slots = ['axe', 'torch', 'starter', 'shotgun'];
    p.secondaryWeapon = 'starter';
    p.activeWeaponSlot = 2;
    p.activeSecondaryIndex = 0;
    p.pocketEmbers = 3;
    p.carriedBranches = 2;
    p.reloadTimer = 0;
    p.reloadDuration = getWeaponDefinition('starter').reloadSeconds;
    this.previewPlayer = p;
    this.previewBullets = [];
    this.previewPrevShootDown = false;
    this.previewPrevActionDown = false;
    this.clearInputs();
    this.pushHud(true);
  }

  public stopControlsPreview() {
    if (!this.controlsPreviewActive) return;
    this.controlsPreviewActive = false;
    this.previewPlayer = null;
    this.previewBullets = [];
    this.previewPrevShootDown = false;
    this.previewPrevActionDown = false;
    this.status = this.previewPrevStatus;
    this.clearInputs();
    this.pushHud(true);
  }

  private updateControlsPreview(dt: number) {
    const p = this.previewPlayer;
    if (!p) return;

    this.time += dt;
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 36);
    }

    if (p.reloadTimer > 0) {
      p.reloadTimer = Math.max(0, p.reloadTimer - dt);
      if (p.reloadTimer === 0) soundEngine.playReloadReady();
    }
    if (p.recoilOffset > 0) p.recoilOffset = Math.max(0, p.recoilOffset - dt * 32);
    if (p.axeSwingTimer > 0) p.axeSwingTimer = Math.max(0, p.axeSwingTimer - dt);
    if (p.meleeHitCooldown > 0) p.meleeHitCooldown = Math.max(0, p.meleeHitCooldown - dt);

    p.knockVx *= Math.pow(0.01, dt);
    p.knockVy *= Math.pow(0.01, dt);

    const margin = 24;
    const keysCfg = this.settings.playerKeys[0];
    let ix = this.virtualMoveX;
    let iy = this.virtualMoveY;
    if (keysCfg) {
      if (this.keys.has(keysCfg.up)) iy -= 1;
      if (this.keys.has(keysCfg.down)) iy += 1;
      if (this.keys.has(keysCfg.left)) ix -= 1;
      if (this.keys.has(keysCfg.right)) ix += 1;
      const boundSet = new Set(Object.values(keysCfg));
      if (!boundSet.has('ArrowUp') && this.keys.has('ArrowUp')) iy -= 1;
      if (!boundSet.has('ArrowDown') && this.keys.has('ArrowDown')) iy += 1;
      if (!boundSet.has('ArrowLeft') && this.keys.has('ArrowLeft')) ix -= 1;
      if (!boundSet.has('ArrowRight') && this.keys.has('ArrowRight')) ix += 1;
    }
    const mag = Math.hypot(ix, iy);
    if (mag > 1) {
      ix /= mag;
      iy /= mag;
    }

    const baseSpeed = 132;
    p.vx = ix * baseSpeed;
    p.vy = iy * baseSpeed;
    if (Math.hypot(p.vx, p.vy) > 6) {
      p.walkPhase += dt * 11;
      p.lastMoveAngle = Math.atan2(p.vy, p.vx);
    }
    p.aimAngle = p.lastMoveAngle;

    p.x = Math.max(margin, Math.min(this.width - margin, p.x + (p.vx + p.knockVx) * dt));
    p.y = Math.max(margin + 8, Math.min(this.height - margin, p.y + (p.vy + p.knockVy) * dt));
    this.resolveSolidCollisions(p, 10, true);

    const wantAction =
      this.virtualActionDown || Boolean(keysCfg && this.keys.has(keysCfg.action));
    const actionJustPressed = wantAction && !this.previewPrevActionDown;
    this.previewPrevActionDown = wantAction;

    if (actionJustPressed && p.meleeHitCooldown <= 0) {
      p.axeSwingTimer = 0.22;
      p.meleeHitCooldown = 0.36;
      soundEngine.playChop();
      const cos = Math.cos(p.aimAngle);
      const sin = Math.sin(p.aimAngle);
      for (let i = 0; i < 4; i++) {
        this.particles.push({
          x: p.x + cos * 26 + (Math.random() - 0.5) * 8,
          y: p.y - 10 + sin * 26 + (Math.random() - 0.5) * 8,
          z: 4,
          vx: cos * 65 + (Math.random() - 0.5) * 40,
          vy: sin * 65 + (Math.random() - 0.5) * 40,
          vz: 16 + Math.random() * 14,
          color: '#ffd98a',
          size: 2,
          life: 0.2,
          maxLife: 0.2,
          kind: 'spark',
        });
      }
    }

    const wantShoot =
      this.mouseDown || Boolean(keysCfg && this.keys.has(keysCfg.shoot));
    this.previewPrevShootDown = wantShoot;
    p.shootHoldTimer = 0;
    p.shootSwitchTriggered = false;

    if (wantShoot && p.axeSwingTimer <= 0 && p.reloadTimer <= 0) {
      const weaponId: WeaponId = p.secondaryWeapon ?? 'starter';
      const def = getWeaponDefinition(weaponId);
      p.reloadDuration = def.reloadSeconds;
      p.reloadTimer = def.reloadSeconds;
      const mx = p.x + Math.cos(p.aimAngle) * 24;
      const my = p.y - 14 + Math.sin(p.aimAngle) * 24;
      const bulletSpeed = WEAPON_PROJECTILE_SPEED_CANVAS_PX;
      if (weaponId === 'shotgun') {
        soundEngine.playShotgunShoot();
        p.recoilOffset = 9.2;
        this.applyPreparedWeaponRecoil(p, 'shotgun');
        if (this.settings.screenShake) {
          this.screenShake = Math.max(this.screenShake, 7.0);
        }
        const angles = this.getPreparedShotgunSpreadAngles(
          p.aimAngle,
          def.pellets ?? 3,
          def.spreadConeDeg ?? 35
        );
        const shotgunRange = SHOOT_MAX_RANGE * 0.62;
        for (const ang of angles) {
          this.previewBullets.push({
            ownerPlayerId: p.id,
            x: mx,
            y: my,
            prevX: mx,
            prevY: my,
            vx: Math.cos(ang) * bulletSpeed,
            vy: Math.sin(ang) * bulletSpeed,
            life: shotgunRange / bulletSpeed,
            weaponId: 'shotgun',
            isPellet: true,
            damage: def.damage,
          });
        }
      } else {
        soundEngine.playShot();
        p.recoilOffset = 6.4;
        if (this.settings.screenShake) {
          this.screenShake = Math.max(this.screenShake, 3.5);
        }
        this.previewBullets.push({
          ownerPlayerId: p.id,
          x: mx,
          y: my,
          prevX: mx,
          prevY: my,
          vx: Math.cos(p.aimAngle) * bulletSpeed,
          vy: Math.sin(p.aimAngle) * bulletSpeed,
          life: SHOOT_MAX_RANGE / bulletSpeed,
          weaponId: 'starter',
          damage: def.damage,
        });
      }
      for (let i = 0; i < 6; i++) {
        const spread = p.aimAngle + (Math.random() - 0.5) * 0.7;
        const spd = 60 + Math.random() * 120;
        this.particles.push({
          x: mx,
          y: my,
          z: 2,
          vx: Math.cos(spread) * spd,
          vy: Math.sin(spread) * spd,
          vz: Math.random() * 22,
          color: i < 3 ? '#fff3a1' : '#ff8c2b',
          size: i < 2 ? 3 : 2,
          life: 0.14,
          maxLife: 0.2,
          kind: 'muzzle',
        });
      }
      this.pushHud(true);
    }

    const aliveBullets: Bullet[] = [];
    for (const b of this.previewBullets) {
      b.prevX = b.x;
      b.prevY = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > this.width + 20 || b.y < -20 || b.y > this.height + 20) {
        continue;
      }
      let hitSolid = false;
      for (const obs of this.obstacles) {
        const hitR = obs.kind === 'pine' ? 9 : obs.radius;
        const dx = b.x - obs.x;
        const dy = b.y - obs.y;
        if (dx * dx + dy * dy <= hitR * hitR) {
          hitSolid = true;
          this.spawnHitSparks(b.x, b.y, '#855836');
          break;
        }
      }
      if (!hitSolid) {
        aliveBullets.push(b);
      }
    }
    this.previewBullets = aliveBullets;

    this.updateParticles(dt);
    this.updateLightPulses(dt);
    this.updateFloatingTexts(dt);
    this.pushHud(false);
  }

  public triggerMobileEmber() {
    if (this.controlsPreviewActive && this.previewPlayer) {
      soundEngine.playEmberPulse();
      this.lightPulses.push({
        x: this.previewPlayer.x,
        y: this.previewPlayer.y,
        radius: 16,
        maxRadius: 110,
        life: 0.45,
        maxLife: 0.45,
      });
      this.spawnFloatingText(this.previewPlayer.x, this.previewPlayer.y - 28, tx('BRASA!', 'EMBER!'), '#ffae42');
      this.pushHud(true);
      return;
    }
    if (this.lanRole === 'client') {
      const localPlayer =
        this.players.find((pl) => pl.id === this.lanLocalPlayerId) ?? this.players[0];
      if (localPlayer && localPlayer.alive && localPlayer.pocketEmbers > 0 && this.status === 'PLAYING') {
        this.lanLocalEmberSeq += 1;
      }
      return;
    }
    const p1 = this.players[0];
    if (this.isDlc2Active() && !this.dlc2CutsceneDirector && this.status === 'PLAYING') {
      this.toggleDlc2Headlights();
      return;
    }
    if (p1 && p1.alive && p1.pocketEmbers > 0 && this.status === 'PLAYING') {
      this.activatePocketEmber(p1);
    }
  }

  public isLocalPlayerUsingMouseAim(): boolean {
    if (this.controlsPreviewActive) return false;
    if (this.isTouchMode) return false;
    if (this.lanRole !== 'none' && this.lanHasMobilePlayer) return false;
    if (this.status !== 'PLAYING' && this.status !== 'PAUSED') return false;
    const targetPlayer =
      this.lanRole === 'client'
        ? this.players.find((pl) => pl.id === this.lanLocalPlayerId)
        : this.players[0];
    if (!targetPlayer || !targetPlayer.alive) return false;
    const battleNearestForced =
      this.activeMatchMode === 'battle' && this.battleAimPolicy === 'nearest';
    if (battleNearestForced) return false;
    const battleManualForced =
      this.activeMatchMode === 'battle' && this.battleAimPolicy === 'manual';
    if (this.settings.aimMode !== 'mouse' && !battleManualForced) return false;
    const isCoop = this.isCoopSession();
    const otherPlayersNeedKeyboard =
      this.lanRole !== 'host' &&
      isCoop &&
      this.players.some(
        (pl, idx) =>
          idx !== 0 && pl.alive && !pl.isBot && !this.activeGamepadStates[idx]
      );
    return this.lanRole !== 'none' || !isCoop || !otherPlayersNeedKeyboard;
  }

  public setKey(code: string, down: boolean) {
    if (down) {
      if (code === 'Escape') {
        if (this.lanRole !== 'client' && (this.status === 'PLAYING' || this.status === 'PAUSED')) {
          this.togglePause();
        }
        return;
      }

      if (
        this.lanRole !== 'client' &&
        this.status === 'PLAYING' &&
        (this.activeCutscene?.seq.skippable ||
          (this.dlc2CutsceneDirector && this.isSkippableCutsceneActive()) ||
          (this.dlc3CutsceneDirector && this.isSkippableCutsceneActive())) &&
        (code === 'Space' || code === 'Enter')
      ) {
        if (!this.keys.has(code)) {
          this.skipActiveCutscene();
        }
        this.keys.add(code);
        return;
      }

      if (!this.keys.has(code) && this.status === 'PLAYING') {
        if (this.lanRole === 'client') {
          const keysCfg = this.settings.playerKeys[0];
          const localPlayer =
            this.players.find((pl) => pl.id === this.lanLocalPlayerId) ?? this.players[0];
          if (localPlayer && localPlayer.alive && localPlayer.stunTimer <= 0 && keysCfg) {
            if (keysCfg.useEmber === code && localPlayer.pocketEmbers > 0) {
              if (this.tutorialActive) {
                this.tutorialActiveDevice = 'keyboard';
                this.markTutorialInputUsed('ember');
              }
              this.lanLocalEmberSeq += 1;
            }
          }
        } else {
          let toggledDlc2Headlights = false;
          for (let i = 0; i < this.players.length; i++) {
            const p = this.players[i];
            const keysCfg = this.settings.playerKeys[i];
            if (!p.alive || p.stunTimer > 0 || !keysCfg) continue;

            if (keysCfg.useEmber === code) {
              if (this.isDlc2Active() && !this.dlc2CutsceneDirector) {
                if (!toggledDlc2Headlights) {
                  toggledDlc2Headlights = true;
                  this.toggleDlc2Headlights();
                }
              } else if (p.pocketEmbers > 0) {
                this.activatePocketEmber(p);
              }
            }
          }
        }
      }

      if (this.status === 'PLAYING' && this.lanRole !== 'client') {
        const p1Keys = this.settings.playerKeys[0];
        if ((p1Keys && Object.values(p1Keys).includes(code)) || code.startsWith('Arrow')) {
          this.p1KeyboardActiveAt = this.time;
        }
      }

      this.keys.add(code);
    } else {
      this.keys.delete(code);
    }
  }

  public clearInputs() {
    this.keys.clear();
    this.prevActionDown.clear();
    this.prevShootDown.clear();
    this.prevGamepadButtons.clear();
    this.activeGamepadStates = [null, null, null, null];
    this.p1KeyboardActiveAt = -999;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualActionDown = false;
    this.mouseDown = false;
    this.rightMouseDown = false;
  }

  private rumblePlayerSlot(slotIdx: number, durationMs: number, weak: number, strong: number) {
    if (!this.settings.vibration) return;
    const gpState = this.activeGamepadStates[slotIdx];
    if (gpState) {
      triggerGamepadRumble(gpState.index, durationMs, weak, strong);
    }
  }

  private pollGamepads() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) {
      this.activeGamepadStates = [null, null, null, null];
      return;
    }
    let pads: (Gamepad | null)[] = [];
    try {
      pads = Array.from(navigator.getGamepads());
    } catch {
      this.activeGamepadStates = [null, null, null, null];
      return;
    }

    const isCoop = this.isCoopSession();
    const deadzone = 0.2;
    const profile = 'auto' as const;
    const activeSlotCount =
      this.lanRole === 'client'
        ? 1
        : this.lanRole === 'host'
          ? 1
          : this.status === 'PLAYING'
            ? Math.max(1, this.players.length)
            : 4;

    const connectedByIndex = new Map<number, Gamepad>();
    for (const pad of pads) {
      if (pad && pad.connected) {
        connectedByIndex.set(pad.index, pad);
      }
    }

    // Keep entry order for still-connected controllers, and register any new controller on first input
    this.gamepadEntryOrder = this.gamepadEntryOrder.filter((idx) => connectedByIndex.has(idx));
    for (const pad of connectedByIndex.values()) {
      const probe = readNormalizedGamepad(pad, deadzone, profile);
      const hasActivity =
        probe.buttons.some(Boolean) ||
        Math.hypot(probe.moveX, probe.moveY) > 0.22 ||
        Math.hypot(probe.aimX, probe.aimY) > 0.22;
      if (hasActivity && !this.gamepadEntryOrder.includes(pad.index)) {
        this.gamepadEntryOrder.push(pad.index);
      }
    }

    const orderedConnectedPads: Gamepad[] = [];
    for (const idx of this.gamepadEntryOrder) {
      const p = connectedByIndex.get(idx);
      if (p) orderedConnectedPads.push(p);
    }
    const remainingIdle = Array.from(connectedByIndex.values())
      .filter((p) => !this.gamepadEntryOrder.includes(p.index))
      .sort((a, b) => a.index - b.index);
    orderedConnectedPads.push(...remainingIdle);

    // Automatic assignment by controller entry order.
    // In Co-op when only 1 controller is connected and P1 has been using keyboard/mouse,
    // automatically bind that single controller to P2 so P1=KB+Mouse and P2=Controller works zero-config.
    const resolvedPadBySlot: Array<Gamepad | null> = [null, null, null, null];
    const p1UsingKeyboard =
      this.time - this.p1KeyboardActiveAt < 18 || this.mouseDown || this.rightMouseDown;
    const hasOtherLocalHuman =
      this.status === 'PLAYING'
        ? this.players.some((pl, idx) => idx > 0 && !pl.isBot)
        : isCoop;
    if (
      hasOtherLocalHuman &&
      this.lanRole === 'none' &&
      activeSlotCount > 1 &&
      orderedConnectedPads.length === 1 &&
      p1UsingKeyboard
    ) {
      resolvedPadBySlot[1] = orderedConnectedPads[0];
    } else {
      for (let i = 0; i < Math.min(activeSlotCount, orderedConnectedPads.length); i++) {
        resolvedPadBySlot[i] = orderedConnectedPads[i];
      }
    }

    for (let i = 0; i < 4; i++) {
      const gp = resolvedPadBySlot[i] ?? null;

      if (!gp || !gp.connected) {
        this.activeGamepadStates[i] = null;
        this.prevGamepadButtons.delete(i);
        continue;
      }

      const state = readNormalizedGamepad(gp, deadzone, profile);
      this.activeGamepadStates[i] = state;

      const prevBtns = this.prevGamepadButtons.get(i) ?? [];
      const gpBind = this.settings.gamepadBindings[i] ?? this.settings.gamepadBindings[0];

      if (gpBind) {
        const justPressed = (btnIdx: number) =>
          Boolean(state.buttons[btnIdx]) && !Boolean(prevBtns[btnIdx]);

        if (this.lanRole === 'client' && i === 0) {
          if (this.status === 'PLAYING') {
            const localPlayer =
              this.players.find((pl) => pl.id === this.lanLocalPlayerId) ?? this.players[0];
            if (localPlayer && localPlayer.alive && localPlayer.stunTimer <= 0) {
              if (justPressed(gpBind.useEmber) && localPlayer.pocketEmbers > 0) {
                if (this.tutorialActive) {
                  this.tutorialActiveDevice = 'gamepad';
                  this.markTutorialInputUsed('ember');
                }
                this.lanLocalEmberSeq += 1;
              }
            }
          }
          this.prevGamepadButtons.set(i, [...state.buttons]);
          continue;
        }

        if (this.status === 'PLAYING' && justPressed(gpBind.pause)) {
          this.prevGamepadButtons.set(i, [...state.buttons]);
          this.togglePause();
          return;
        }

        if (this.status === 'PLAYING') {
          const p = this.players[i];
          if (p && p.alive && p.stunTimer <= 0) {
            if (justPressed(gpBind.useEmber)) {
              if (this.isDlc2Active() && !this.dlc2CutsceneDirector) {
                this.toggleDlc2Headlights();
              } else if (p.pocketEmbers > 0) {
                this.activatePocketEmber(p);
              }
            }
          }
        }
      }

      this.prevGamepadButtons.set(i, [...state.buttons]);
    }
  }

  public setVirtualMove(dx: number, dy: number) {
    this.virtualMoveX = dx;
    this.virtualMoveY = dy;
  }

  public getStatus(): GameStatus {
    return this.status;
  }

  private getCurrentHourIndex(): number {
    const progress = Math.max(0, Math.min(1, this.roundElapsed / this.roundDurationSeconds));
    return Math.min(9, Math.floor(progress * 9));
  }

  private isEndlessMatch(): boolean {
    return (
      this.activeMatchMode === 'graveyard' ||
      (this.activeMatchMode === 'custom' && this.activeSandboxRules.endlessSurvival)
    );
  }

  public formatClockText(): string {
    if (this.activeMatchMode === 'battle') {
      if (this.battleWinRule === 'hardcore') {
        const totalSec = Math.floor(this.roundElapsed);
        const m = Math.floor(totalSec / 60);
        const s = totalSec % 60;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
      }
      const rem = Math.max(0, Math.ceil(this.roundDurationSeconds - this.roundElapsed));
      const m = Math.floor(rem / 60);
      const s = rem % 60;
      return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    if (this.isEndlessMatch()) {
      const totalSec = Math.floor(this.roundElapsed);
      const m = Math.floor(totalSec / 60);
      const s = totalSec % 60;
      return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    if (this.dlc2CutsceneDirector) {
      const ov = this.dlc2CutsceneDirector.getClockOverrideText();
      if (ov) return ov;
    }
    if (this.isDlc3Active() && this.dlc3State) {
      const rem = Math.max(0, Math.ceil(this.dlc3State.breathSeconds));
      const m = Math.floor(rem / 60);
      const s = rem % 60;
      return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    if (this.isDlc2Active() && this.dlc2State) {
      if (this.dlc2State.endingFrozenClock) {
        return this.dlc2State.endingFrozenClock;
      }
      const st = this.dlc2State;
      const baseMinutesByLeg: Record<Dlc2LegId, { startMin: number; spanMin: number }> = {
        1: { startMin: 21 * 60, spanMin: 120 },
        2: { startMin: 23 * 60, spanMin: 120 },
        3: { startMin: 25 * 60, spanMin: 120 },
        4: { startMin: 27 * 60, spanMin: 120 },
        5: { startMin: 29 * 60, spanMin: 54 },
      };
      const spec = baseMinutesByLeg[st.leg];
      const norm = Math.max(0, Math.min(1, st.legTimer / Math.max(1, st.legDuration)));
      const totalMinutes = spec.startMin + Math.floor(norm * spec.spanMin);
      const hour24 = Math.floor(totalMinutes / 60) % 24;
      const mins = totalMinutes % 60;
      return `${hour24.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
    }
    if (this.isDlc1Active()) {
      const progress = Math.max(
        0,
        Math.min(1, this.roundElapsed / Math.max(1, this.roundDurationSeconds))
      );
      const totalMinutes =
        this.getActiveDlc1Phase() === 'epilogue'
          ? 540
          : Math.min(539, Math.round(progress * 540));
      const hour24 = (21 + Math.floor(totalMinutes / 60)) % 24;
      const mins = totalMinutes % 60;
      return `${hour24.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
    }
    const hourOffset = this.getCurrentHourIndex();
    const hour24 = (21 + hourOffset) % 24;
    return `${hour24.toString().padStart(2, '0')}:00`;
  }

  private getBattleLeaderboard(): BattleLeaderboardEntry[] {
    if (this.lanRole === 'client' && this.lanClientBattleLeaderboard.length > 0) {
      return this.lanClientBattleLeaderboard;
    }
    const entries: BattleLeaderboardEntry[] = this.players.map((p) => ({
      playerId: p.id,
      colorId: p.colorId,
      name: this.battlePlayerNames.get(p.id) ?? `P${p.id}`,
      kills: p.pvpKills ?? 0,
      deaths: p.pvpDeaths ?? 0,
      damage: p.pvpDamageDealt ?? 0,
      barrelsBroken: p.barrelsBroken ?? 0,
      campfireLitSeconds: Math.round(p.campfireLitSeconds ?? 0),
      alive: p.alive,
      eliminated: p.eliminated,
      respawnTimer: Math.max(0, p.respawnTimer ?? 0),
      isBot: p.isBot,
      botDifficulty: p.botDifficulty,
    }));
    return entries.sort((a, b) => {
      if (this.battleWinRule === 'hardcore') {
        if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      }
      if (b.kills !== a.kills) return b.kills - a.kills;
      if (a.deaths !== b.deaths) return a.deaths - b.deaths;
      if (b.damage !== a.damage) return b.damage - a.damage;
      return a.playerId - b.playerId;
    });
  }

  private getActiveViewportSize(): { width: number; height: number } {
    if (
      this.activeMatchMode === 'battle' &&
      this.status !== 'EDITOR' &&
      this.status !== 'TITLE'
    ) {
      return { width: BATTLE_VIEW_WIDTH, height: BATTLE_VIEW_HEIGHT };
    }
    return { width: ARENA_WIDTH, height: ARENA_HEIGHT };
  }

  private updateCamera(dt: number, instant = false) {
    const { width: viewW, height: viewH } = this.getActiveViewportSize();
    if (this.width <= viewW && this.height <= viewH) {
      this.cameraX = 0;
      this.cameraY = 0;
      return;
    }
    const focusId = this.lanRole === 'client' ? this.lanLocalPlayerId : 1;
    const focusPlayer =
      this.players.find((pl) => pl.id === focusId) ?? this.players[0];
    if (!focusPlayer) return;
    const targetX = Math.max(
      0,
      Math.min(this.width - viewW, focusPlayer.x - viewW / 2)
    );
    const targetY = Math.max(
      0,
      Math.min(this.height - viewH, focusPlayer.y - viewH / 2)
    );
    const jumpDist = Math.hypot(targetX - this.cameraX, targetY - this.cameraY);
    if (instant || dt <= 0 || jumpDist > 260) {
      this.cameraX = targetX;
      this.cameraY = targetY;
    } else {
      const alpha = 1 - Math.exp(-12 * dt);
      this.cameraX += (targetX - this.cameraX) * alpha;
      this.cameraY += (targetY - this.cameraY) * alpha;
    }
  }

  private pushHud(force = false) {
    const hudSourcePlayers =
      this.controlsPreviewActive && this.previewPlayer ? [this.previewPlayer] : this.players;
    const needsSmoothProgress =
      this.controlsPreviewActive ||
      hudSourcePlayers.some(
        (p) => p.reloadTimer > 0 || p.shootHoldTimer > 0 || p.weaponChargeTimer > 0
      );
    const minInterval =
      this.lanRole === 'client'
        ? needsSmoothProgress
          ? 0.065
          : 0.12
        : needsSmoothProgress
          ? 0.032
          : 0.08;
    if (!force && this.time - this.lastHudPush < minInterval) return;
    this.lastHudPush = this.time;
    const isDlcEpilogueAudio =
      (this.isDlc1Active() &&
        ((this.dlcRuntime?.phase as Dlc1Phase) === 'epilogue' ||
          this.lanClientDlc1State?.phase === 'epilogue')) ||
      Boolean(this.dlc2CutsceneDirector) ||
      Boolean(this.dlc3CutsceneDirector);
    soundEngine.setTitleMusicActive(
      this.status === 'TITLE' && !this.controlsPreviewActive && !isDlcEpilogueAudio
    );
    let stageMusicTrack: StageMusicTrack = 'none';
    if (
      (this.status === 'PLAYING' || this.status === 'PAUSED') &&
      !this.controlsPreviewActive &&
      !this.activeDlcId &&
      !isDlcEpilogueAudio
    ) {
      if (this.isForestStage(1)) stageMusicTrack = 'fogueira_stage_1';
      else if (this.isForestStage(2)) stageMusicTrack = 'fogueira_stage_2';
      else if (this.isForestStage(3)) stageMusicTrack = 'fogueira_stage_3';
      else if (this.isGraveyardStage(1)) stageMusicTrack = 'cemiterio_stage_1';
      else if (this.isGraveyardStage(2)) stageMusicTrack = 'cemiterio_stage_2';
      else if (this.isGraveyardStage(5)) stageMusicTrack = 'cemiterio_stage_5';
      else if (this.isCityStage(2)) stageMusicTrack = 'cidade_stage_2';
    }
    soundEngine.setStageMusic(stageMusicTrack, this.status === 'PAUSED');
    const stage = getFireStage(this.fireFuel);
    const hourIdx = this.getCurrentHourIndex();
    const isEndlessClock = this.isEndlessMatch();
    const activeScenario: EditorScenario =
      this.status === 'EDITOR'
        ? this.editorScenario
        : this.activeMatchMode === 'graveyard'
          ? 'graveyard'
          : this.activeMatchMode === 'city'
            ? 'city'
            : this.activeMatchMode === 'battle'
              ? this.battleScenario
              : this.activeMatchMode === 'custom'
                ? this.activeSandboxRules.scenario
                : 'forest';
    const activeLightSourceKind: LightSourceKind =
      this.status === 'EDITOR'
        ? this.editorLightSourceKind
        : this.activeMatchMode === 'graveyard'
          ? 'lamp_post'
          : this.activeMatchMode === 'custom'
            ? this.activeSandboxRules.lightSourceKind
            : 'campfire';
    this.onHudUpdate({
      status: this.status,
      controlsPreviewActive: this.controlsPreviewActive,
      activeMatchMode: this.activeMatchMode,
      players: hudSourcePlayers.map((p) => {
        const isReloading = p.reloadTimer > 0 && p.reloadDuration > 0;
        const reloadProgress = isReloading
          ? Math.max(0, Math.min(1, 1 - p.reloadTimer / p.reloadDuration))
          : 0;
        const bowChargeNeeded = getWeaponDefinition('bow').chargeSeconds ?? 0.35;
        const bowChargeProgress =
          p.secondaryWeapon === 'bow' && p.weaponChargeTimer > 0
            ? Math.max(0, Math.min(1, p.weaponChargeTimer / bowChargeNeeded))
            : 0;
        return {
          id: p.id,
          colorId: p.colorId,
          hp: p.hp,
          maxHp: p.maxHp,
          alive: p.alive,
          downed: p.downed,
          eliminated: p.eliminated,
          stunned: p.stunTimer > 0,
          score: p.score,
          carryingPlayerId: p.carryingPlayerId,
          carriedBranches: p.carriedBranches,
          carriedTrunks: p.carriedTrunks,
          carriedCharcoal: p.carriedCharcoal,
          carriedMotoParts: p.carriedMotoParts,
          carriedGasCans: p.carriedGasCans ?? 0,
          carriedBatteries: p.carriedBatteries ?? 0,
          carriedFuses: p.carriedFuses ?? 0,
          pocketEmbers: p.pocketEmbers,
          torchActive: p.torchActive,
          activeWeaponSlot: p.activeWeaponSlot,
          activeWeaponId:
            p.axeSwingTimer > 0
              ? 'axe'
              : p.torchSwingTimer > 0
                ? 'torch'
                : p.activeWeaponSlot === 0
                  ? 'axe'
                  : p.activeWeaponSlot === 1
                    ? (p.slots[1] ?? 'torch')
                    : (p.secondaryWeapon ?? 'axe'),
          secondaryWeapon: p.secondaryWeapon,
          shootHoldProgress: Math.min(1, p.shootHoldTimer / 0.6),
          isReloading,
          reloadProgress,
          reloadRemainingSeconds: isReloading ? p.reloadTimer : 0,
          bowChargeProgress,
          slots: [...p.slots],
          isBot: p.isBot,
          rootMeter: this.isDlc1Active() ? Math.round(p.rootMeter ?? 0) : 0,
          rooted: this.isDlc1Active() ? (p.rootedTimer ?? 0) > 0 : false,
        };
      }),
      fireFuel: Math.ceil(this.fireFuel),
      fireStageId: stage.id,
      fireStageLabel: stage.label,
      blueFlameSeconds: Math.ceil(this.blueFlameTimer),
      darknessSecondsLeft:
        this.lanRole === 'client'
          ? this.lanClientDarknessSecondsLeft
          : this.fireFuel <= 0 &&
              !(this.activeMatchMode === 'custom' && this.activeSandboxRules.noDarknessDefeat)
            ? Math.max(0, Math.ceil(DARKNESS_DEFEAT_LIMIT - this.darknessDefeatTimer))
            : null,
      cityStatues:
        activeScenario === 'city'
          ? this.cityStatues.map((st) => ({
              id: st.id,
              corner: st.corner,
              lit: st.lit,
              remainingSeconds: st.remainingSeconds,
              maxSeconds: st.maxSeconds,
              igniteProgress: st.igniteProgress,
            }))
          : undefined,
      hasWoodpile: this.editorWoodpiles.length > 0,
      woodpileFuel: Math.round(this.getTotalWoodpileFuel()),
      woodpileMaxFuel:
        (this.status === 'EDITOR' || this.status === 'TITLE'
          ? this.editorWoodpiles.length
          : this.matchWoodpiles.length) * WOODPILE_MAX,
      gameOverReason: this.gameOverReason,
      showGameOverOverlay: this.showGameOverOverlay,
      clockText:
        this.lanRole === 'client' && this.lanClientClockText
          ? this.lanClientClockText
          : this.formatClockText(),
      isEndlessClock: this.lanRole === 'client' ? this.lanClientIsEndlessClock : isEndlessClock,
      activeScenario,
      activeLightSourceKind,
      editorScenario: this.editorScenario,
      editorLightSourceKind: this.editorLightSourceKind,
      editorGameMode: this.editorSandboxRules.gameMode ?? 'survival',
      editorCameraQuadrant: this.getEditorQuadrant(),
      editorIsExpandedWorld: this.width > ARENA_WIDTH || this.height > ARENA_HEIGHT,
      nightPhase: getNightPhase(hourIdx),
      completedHordes: this.completedHordes,
      waveBreakActive:
        this.waveBreakTimer > 0 ||
        ((this.activeMatchMode === 'graveyard' || this.activeMatchMode === 'custom') &&
          this.hordeGapTimer > 0 &&
          this.completedHordes > 0),
      friendlyFire: this.isFriendlyFireActive(),
      activeArenaName: this.activeArenaName,
      activeStage: this.getActiveCampaignStage(),
      activeSeed: this.seedText,
      kills: this.kills,
      itemsCollected: this.itemsCollected,
      muted: soundEngine.muted,
      canUndoEditor: this.editorUndoStack.length > 0,
      canRedoEditor: this.editorRedoStack.length > 0,
      editorOrientation: 'horizontal',
      editorSelectedRotatable: false,
      lastMatchSummary: this.lastMatchSummary,
      graveyardStarsEarned: this.graveyardStarsEarned,
      graveyardStarsVisible: this.graveyardStarsVisible,
      graveyardStarRattleActive: this.graveyardStarRattleTimer > 0,
      graveyardStarsDismissProgress: this.graveyardStarsDismissProgress,
      graveyardRedLineActive: this.graveyardStarsEarned >= 7,
      lanRole: this.lanRole,
      lanLocalPlayerId: this.lanLocalPlayerId,
      lanDisconnectedPlayerIds: Array.from(this.lanDisconnectedPlayers),
      lanConnection: this.lanClientConnectionQuality ?? undefined,
      battleConfig:
        this.activeMatchMode === 'battle'
          ? {
              aimPolicy: this.battleAimPolicy,
              winRule: this.battleWinRule,
              scenario: this.battleScenario,
              durationMinutes: this.battleDurationMinutes,
              botDifficulty: this.battleBotDifficulty,
            }
          : undefined,
      battleLeaderboard:
        this.activeMatchMode === 'battle' ? this.getBattleLeaderboard() : undefined,
      battleLocalRespawnTimer:
        this.activeMatchMode === 'battle'
          ? Math.max(
              0,
              this.players.find(
                (pl) => pl.id === (this.lanRole === 'client' ? this.lanLocalPlayerId : 1)
              )?.respawnTimer ?? 0
            )
          : undefined,
      battleWinnerPlayerId:
        this.activeMatchMode === 'battle' ? this.battleWinnerPlayerId : undefined,
      tutorial: this.getTutorialHudState(),
      battleCampfires:
        this.activeMatchMode === 'battle'
          ? this.battleCampfires.map((bf) => ({ ...bf }))
          : undefined,
      localMouseAimActive: !this.isTouchMode && this.isLocalPlayerUsingMouseAim(),
      activeDlcId: this.activeDlcId,
      dlc1Hud: this.isDlc1Active()
        ? (() => {
            const clientDlc = this.lanRole === 'client' ? this.lanClientDlc1State : null;
            const localId = this.lanRole === 'client' ? this.lanLocalPlayerId : 1;
            const focusP =
              hudSourcePlayers.find((pl) => pl.id === localId) ?? hudSourcePlayers[0];
            const phase =
              clientDlc?.phase ?? ((this.dlcRuntime?.phase as Dlc1Phase) || 'act1_camp');
            const activeCabin = clientDlc ? clientDlc.cabinExterior : this.dlc1CabinExterior;
            const doorOpen =
              activeCabin?.doorState === 'open' || activeCabin?.doorState === 'opening';
            const scaffold = this.getActiveDlc1Scaffold();
            const litLightsCount =
              scaffold?.cabinLights.filter((l) => l.lit && l.intensity > 0.02).length ?? 4;
            const totalLightsCount = scaffold?.cabinLights.length ?? 4;
            const damagedBarriersCount =
              scaffold?.cabinBarriers.filter((b) => b.state === 'damaged').length ?? 0;
            const brokenBarriersCount =
              scaffold?.cabinBarriers.filter((b) => b.state === 'broken').length ?? 0;
            const channel = focusP ? (scaffold?.channelByPlayerId?.[focusP.id] ?? null) : null;
            const canChannelNearby = false;
            return {
              active: true,
              phase,
              doorOpen,
              rootMeter: Math.round(focusP?.rootMeter ?? 0),
              rooted: (focusP?.rootedTimer ?? 0) > 0,
              doorAlertTimer: clientDlc ? clientDlc.doorAlertTimer : this.dlc1DoorAlertTimer,
              completedAct1: clientDlc ? clientDlc.completedAct1 : this.dlc1CompletedAct1,
              reservedLightsCount: litLightsCount,
              litLightsCount,
              totalLightsCount,
              damagedBarriersCount,
              brokenBarriersCount,
              channelProgress: channel
                ? Math.max(0, Math.min(1, channel.progress / Math.max(0.1, channel.durationSeconds)))
                : 0,
              channelTargetKind: channel?.targetKind ?? null,
              canChannelNearby,
              breachSecondsLeft:
                phase === 'act3_breach'
                  ? (clientDlc?.breachSecondsLeft ?? Math.max(0, Number(this.dlc1Act3GraceTimer.toFixed(1))))
                  : null,
              epilogueActive: phase === 'epilogue',
              epilogueBlackoutActive:
                phase === 'epilogue' &&
                !this.isStandaloneCutscenePlayback &&
                (clientDlc?.epilogueBlackoutTimer ?? this.dlc1EpilogueBlackoutTimer) < 4.0,
            };
          })()
        : null,
      dlc2Hud:
        this.isDlc2Active() && this.dlc2State
          ? (() => {
              const st = this.dlc2State!;
              const legCfg = getDlc2LegConfig(st.leg);
              const focusP = hudSourcePlayers[0];
              const nearCar = focusP
                ? Math.hypot(focusP.x - st.carX, focusP.y - st.carY) <= 78
                : false;
              const carryingCarItems = focusP
                ? (focusP.carriedGasCans ?? 0) +
                    (focusP.carriedBatteries ?? 0) +
                    (focusP.carriedFuses ?? 0) >
                  0
                : false;
              return {
                active: true,
                leg: st.leg,
                legTitle: legCfg.title,
                phase: st.phase,
                carHp: st.carHp,
                carMaxHp: st.carMaxHp,
                carDamageTier: st.carDamageTier,
                gas: Math.round(st.gas),
                maxGas: st.maxGas,
                battery: Math.round(st.battery),
                maxBattery: st.maxBattery,
                requiredGas: st.requiredGas,
                requiredBattery: st.requiredBattery,
                headlightsOn: st.headlightsOn,
                stalledWaitingResources: st.stalledWaitingResources,
                readyToBoard: st.readyToBoard,
                nearCarCanDeposit: nearCar && carryingCarItems,
                nearCarCanToggleLights: nearCar,
                endingBlackoutActive:
                  Boolean(this.dlc2CutsceneDirector?.isSilenceBlackoutActive()) ||
                  Boolean(st.endingFrozenClock),
                endingQuoteText: st.endingFrozenClock
                  ? tx('Essa é a história de como você morreu.', 'This is the story of how you died.')
                  : null,
              };
            })()
          : null,
      dlc3Hud:
        this.isDlc3Active() && this.dlc3State
          ? (() => {
              const st = this.dlc3State!;
              const focusP = hudSourcePlayers[0];
              const nearCar = focusP ? this.getNearestLootableDlc3Car(focusP) : null;
              const segCfg = getDlc3SegmentByX(focusP?.x ?? 255);
              return {
                active: true,
                phase: st.phase,
                segment: st.segment,
                segmentTitle: `${segCfg.index}/3 · ${segCfg.title}`,
                breathSeconds: st.breathSeconds,
                maxBreathSeconds: st.maxBreathSeconds,
                battery: Math.round(st.battery),
                maxBattery: st.maxBattery,
                panicActive: st.breathSeconds <= 10,
                distanceProgress: st.distanceProgress,
                nearCarCanLoot: Boolean(nearCar),
                lootProgress: nearCar?.lootProgress ?? 0,
                activeAlarmLabel:
                  st.activeAlarmTimer > 0
                    ? tx('ALARME! HORDA À DIREITA!', 'ALARM! HORDE ON RIGHT!')
                    : st.activeAlarmLabel,
                activeAlarmTimer: st.activeAlarmTimer,
                endingBlackoutActive: Boolean(this.dlc3CutsceneDirector?.isSilenceBlackoutActive()),
                defeatDetail: st.defeatDetail,
              };
            })()
          : null,
      cutscene:
        this.dlc3Transition && this.dlc3Transition.phase === 'fade_out'
          ? {
              active: true,
              hideHud: true,
              letterboxProgress: 0,
              fadeAlpha: this.cutsceneFadeAlpha,
              skippable: false,
            }
          : this.dlc3CutsceneDirector
          ? {
              active: true,
              hideHud: true,
              letterboxProgress: 1,
              fadeAlpha: 0,
              skippable:
                this.dlc3CutsceneSkippable &&
                !(!this.isStandaloneCutscenePlayback && this.dlc3CutsceneDirector.isSilenceBlackoutActive()),
            }
          : this.dlc2CutsceneDirector
          ? {
              active: true,
              hideHud: true,
              letterboxProgress: 1,
              fadeAlpha: 0,
              skippable:
                this.dlc2CutsceneSkippable &&
                !(!this.isStandaloneCutscenePlayback && this.dlc2CutsceneDirector.isSilenceBlackoutActive()),
            }
          : this.isDlc1Active() &&
              this.getActiveDlc1Phase() === 'epilogue' &&
              !this.isStandaloneCutscenePlayback &&
              (this.lanRole === 'client'
                ? (this.lanClientDlc1State?.epilogueBlackoutTimer ?? this.dlc1EpilogueBlackoutTimer)
                : this.dlc1EpilogueBlackoutTimer) < 4.0
            ? {
                active: true,
                hideHud: true,
                letterboxProgress: 0,
                fadeAlpha: 1,
                skippable: false,
              }
            : this.activeCutscene
              ? {
                  active: true,
                  hideHud: this.activeCutscene.seq.hideHud,
                  letterboxProgress: this.cutsceneLetterbox,
                  fadeAlpha: this.cutsceneFadeAlpha,
                  skippable: this.activeCutscene.seq.skippable,
                }
              : null,
    });
  }

  private getNearestMatchLightSource(
    x: number,
    y: number,
    filter?: (ls: { x: number; y: number; kind: LightSourceKind; fuel: number }) => boolean
  ) {
    let best: (typeof this.matchLightSources)[number] | null = null;
    let bestD2 = Infinity;
    for (const ls of this.matchLightSources) {
      if (filter && !filter(ls)) continue;
      const d2 = (ls.x - x) ** 2 + (ls.y - y) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = ls;
      }
    }
    return best;
  }

  private syncAggregateFireFuel() {
    let maxFuel = 0;
    for (const ls of this.matchLightSources) {
      if (ls.fuel > maxFuel) maxFuel = ls.fuel;
    }
    for (const st of this.cityStatues) {
      if (!st.destroyed && st.lit) {
        const stFuel = Math.max(8, Math.round(Math.max(0, Math.min(1, (st.lightFuel ?? 100) / 100)) * 100));
        if (stFuel > maxFuel) maxFuel = stFuel;
      }
    }
    if (this.matchLightSources.length > 0 || this.cityStatues.length > 0) {
      this.fireFuel = maxFuel;
    }
  }

  private resetLightRadiusAnimations() {
    this.lightRadiusAnim.clear();
    this.lastLightAnimMs = null;
  }

  private resolveAnimatedLightRadius(
    key: string,
    targetRadius: number,
    frameDt: number,
    stepKey = ''
  ): number {
    const cleanTarget = Math.max(0, targetRadius);
    const prev = this.lightRadiusAnim.get(key);
    if (!prev) {
      this.lightRadiusAnim.set(key, {
        currentR: cleanTarget,
        targetR: cleanTarget,
        anchorR: cleanTarget,
        fromR: cleanTarget,
        toR: cleanTarget,
        animTimer: 0,
        animDuration: 0.7,
        active: false,
        stepKey,
      });
      return cleanTarget;
    }

    if (cleanTarget > prev.targetR + 2) {
      prev.active = false;
      prev.anchorR = cleanTarget;
      prev.targetR = cleanTarget;
      prev.stepKey = stepKey;
      prev.currentR =
        frameDt > 0
          ? prev.currentR + (cleanTarget - prev.currentR) * Math.min(1, frameDt * 12)
          : prev.currentR;
      return Math.max(0, prev.currentR);
    }

    if (cleanTarget < prev.targetR) {
      const stepDropped = Boolean(stepKey && stepKey !== prev.stepKey && cleanTarget < prev.currentR - 2);
      const extDropped = cleanTarget <= 0 && prev.currentR > 2;
      const contDropped = !stepKey && cleanTarget <= prev.anchorR - 22;
      if (stepDropped || extDropped || contDropped) {
        prev.fromR = prev.currentR;
        prev.toR = cleanTarget;
        prev.anchorR = cleanTarget;
        prev.targetR = cleanTarget;
        prev.stepKey = stepKey;
        prev.animTimer = 0;
        prev.animDuration = 0.7;
        prev.active = true;
      } else {
        prev.targetR = cleanTarget;
        prev.stepKey = stepKey;
        if (prev.active) {
          prev.toR = cleanTarget;
        } else {
          prev.currentR = cleanTarget;
        }
      }
    } else {
      prev.targetR = cleanTarget;
      prev.stepKey = stepKey;
      if (!prev.active && cleanTarget > prev.currentR) {
        prev.currentR =
          frameDt > 0
            ? prev.currentR + (cleanTarget - prev.currentR) * Math.min(1, frameDt * 12)
            : prev.currentR;
      }
    }

    if (prev.active) {
      prev.animTimer = Math.min(prev.animDuration, prev.animTimer + Math.max(0, frameDt));
      const t = prev.animTimer;
      if (t < 0.5) {
        const p = t / 0.5;
        const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        prev.currentR = prev.fromR + (prev.toR - prev.fromR) * ease;
      } else if (t < 0.7) {
        const b = (t - 0.5) / 0.2;
        const dropDelta = Math.max(10, prev.fromR - prev.toR);
        const bounceAmp = Math.min(28, Math.max(8, dropDelta * 0.16));
        prev.currentR = Math.max(0, prev.toR + Math.sin(b * Math.PI) * bounceAmp);
      } else {
        prev.currentR = prev.toR;
        prev.anchorR = prev.toR;
        prev.active = false;
      }
    }

    return Math.max(0, prev.currentR);
  }

  public update(dt: number) {
    const clampedDt = Math.min(0.05, Math.max(0, dt));

    if (this.lanRole === 'client') {
      this.time += clampedDt;
      if (this.screenShake > 0) {
        this.screenShake = Math.max(0, this.screenShake - clampedDt * 36);
      }
      if (this.status === 'PLAYING') {
        this.pollGamepads();
      }
      const remoteAlpha = 1 - Math.exp(-16 * clampedDt);
      const localFrame = this.status === 'PLAYING' ? this.sampleLocalLanClientInput(false) : null;
      const isLocalMoving = Boolean(
        localFrame && Math.hypot(localFrame.moveX, localFrame.moveY) > 0.08
      );
      const localReconcileAlpha = 1 - Math.exp(-(isLocalMoving ? 3.5 : 10.5) * clampedDt);
      const interpDelaySec = Math.max(
        0.045,
        Math.min(0.16, (this.lanClientSnapGapMs * 1.25 + this.lanClientSnapJitterMs * 1.4) / 1000)
      );
      const renderHostTime = this.lanClientHasClockOffset
        ? this.time - this.lanClientHostClockOffset - interpDelaySec
        : this.time - interpDelaySec;
      if (this.lanClientLocalShotFxCooldown > 0) {
        this.lanClientLocalShotFxCooldown = Math.max(0, this.lanClientLocalShotFxCooldown - clampedDt);
      }

      const sampleBuffer = <T extends { x: number; y: number; vx: number; vy: number; hostTime: number; recvTime: number }>(
        buf: T[] | undefined
      ): { x: number; y: number; sample: T } | null => {
        if (!buf || buf.length === 0) return null;
        if (buf.length === 1) {
          const only = buf[0];
          const dtEx = Math.min(0.09, Math.max(0, this.time - only.recvTime));
          return { x: only.x + only.vx * dtEx, y: only.y + only.vy * dtEx, sample: only };
        }
        // Find bracketing samples around renderHostTime
        for (let i = 0; i < buf.length - 1; i++) {
          const a = buf[i];
          const b = buf[i + 1];
          if (renderHostTime >= a.hostTime && renderHostTime <= b.hostTime) {
            const span = b.hostTime - a.hostTime;
            const alpha = span > 0.0001 ? Math.max(0, Math.min(1, (renderHostTime - a.hostTime) / span)) : 1;
            return {
              x: a.x + (b.x - a.x) * alpha,
              y: a.y + (b.y - a.y) * alpha,
              sample: alpha > 0.5 ? b : a,
            };
          }
        }
        const latest = buf[buf.length - 1];
        const dtEx = Math.min(0.085, Math.max(0, this.time - latest.recvTime));
        return { x: latest.x + latest.vx * dtEx, y: latest.y + latest.vy * dtEx, sample: latest };
      };

      for (const p of this.players) {
        const tgt = this.lanClientTargetPlayers.get(p.id);
        const isLocal = p.id === this.lanLocalPlayerId;
        if (isLocal && localFrame && p.alive && !p.downed && !p.eliminated && p.stunTimer <= 0 && p.carriedByPlayerId === null) {
          const baseSpeed = PLAYER_BASE_SPEED_DESIGN_PX * ARENA_RENDER_SCALE;
          let speedMult = 1;
          if (p.carriedTrunks >= 2) speedMult = TRUNK_SPEED_PENALTY * 0.72;
          else if (p.carriedTrunks === 1) speedMult = TRUNK_SPEED_PENALTY;
          else if (p.carryingPlayerId !== null) speedMult = RESCUE_CARRY_SPEED_FACTOR;
          if (p.chainsawActive) speedMult *= 0.85;
          const stepDx = localFrame.moveX * baseSpeed * speedMult * clampedDt;
          const stepDy = localFrame.moveY * baseSpeed * speedMult * clampedDt;
          p.x = Math.max(36, Math.min(this.width - 36, p.x + stepDx));
          p.y = Math.max(44, Math.min(this.height - 36, p.y + stepDy));
          this.resolveSolidCollisions(p, 10, true);
          if (Math.hypot(stepDx, stepDy) > 0.01) {
            this.lanClientInputHistory.push({
              seq: this.lanLocalInputSeq,
              dx: stepDx,
              dy: stepDy,
              dt: clampedDt,
            });
            if (this.lanClientInputHistory.length > 90) {
              this.lanClientInputHistory.shift();
            }
          }
          if (localFrame.hasExplicitAim) {
            p.aimAngle = localFrame.aimAngle;
          } else if (Math.hypot(localFrame.moveX, localFrame.moveY) > 0.1) {
            p.aimAngle = Math.atan2(localFrame.moveY, localFrame.moveX);
          }
          // Optimistic local muzzle flash + subtle recoil so shots feel instantaneous on guest
          const activeWep = p.slots[p.activeWeaponSlot] ?? 'starter';
          const wepDef = getWeaponDefinition(activeWep);
          if (
            localFrame.shooting &&
            p.reloadTimer <= 0 &&
            this.lanClientLocalShotFxCooldown <= 0 &&
            (activeWep === 'starter' ||
              activeWep === 'shotgun' ||
              activeWep === 'flaregun' ||
              activeWep === 'crossbow' ||
              activeWep === 'bow' ||
              activeWep === 'slingshot')
          ) {
            const muzzleDist = activeWep === 'bow' || activeWep === 'crossbow' || activeWep === 'slingshot' ? 22 : 24;
            const mx = p.x + Math.cos(p.aimAngle) * muzzleDist;
            const my = p.y - 14 + Math.sin(p.aimAngle) * muzzleDist;
            p.recoilOffset = Math.max(p.recoilOffset, activeWep === 'shotgun' ? 6.5 : 4.2);
            this.spawnClientFxVisual({
              id: -1,
              kind: 'muzzle',
              x: mx,
              y: my,
              angle: p.aimAngle,
              weaponId: activeWep,
              count: activeWep === 'shotgun' ? 6 : 3,
              power: activeWep === 'shotgun' ? 3.5 : 1.5,
            });
            this.lanClientLocalShotFxCooldown = Math.max(0.18, Math.min(0.95, (wepDef.reloadSeconds ?? 0.35) * 0.65));
          }
          if (tgt) {
            let pendingDx = 0;
            let pendingDy = 0;
            for (const h of this.lanClientInputHistory) {
              pendingDx += h.dx;
              pendingDy += h.dy;
            }
            const clampedPredMag = Math.hypot(pendingDx, pendingDy);
            if (clampedPredMag > 90) {
              const scale = 90 / clampedPredMag;
              pendingDx *= scale;
              pendingDy *= scale;
            }
            const authX = tgt.x + pendingDx;
            const authY = tgt.y + pendingDy;
            const errX = authX - p.x;
            const errY = authY - p.y;
            const err = Math.hypot(errX, errY);
            if (err > 155) {
              p.x = tgt.x;
              p.y = tgt.y;
              this.lanClientInputHistory = [];
            } else if (err > 6) {
              p.x += errX * localReconcileAlpha;
              p.y += errY * localReconcileAlpha;
            }
          }
          if (Math.hypot(localFrame.moveX, localFrame.moveY) > 0.1) {
            p.walkPhase += clampedDt * 12;
          }
        } else {
          const sampled = sampleBuffer(this.lanClientPlayerBuffers.get(p.id));
          if (sampled) {
            const tx = Math.max(36, Math.min(this.width - 36, sampled.x));
            const ty = Math.max(44, Math.min(this.height - 36, sampled.y));
            const dx = tx - p.x;
            const dy = ty - p.y;
            if (Math.hypot(dx, dy) > 135) {
              p.x = tx;
              p.y = ty;
            } else {
              p.x += dx * remoteAlpha;
              p.y += dy * remoteAlpha;
            }
            p.aimAngle = sampled.sample.aimAngle;
            if (p.alive && Math.hypot(sampled.sample.vx, sampled.sample.vy) > 12) {
              p.walkPhase += clampedDt * 12;
            }
          } else if (tgt) {
            const extrapT = Math.min(0.065, Math.max(0, this.time - tgt.recvTime));
            const tx = Math.max(36, Math.min(this.width - 36, tgt.x + tgt.vx * extrapT));
            const ty = Math.max(44, Math.min(this.height - 36, tgt.y + tgt.vy * extrapT));
            const dx = tx - p.x;
            const dy = ty - p.y;
            if (Math.hypot(dx, dy) > 120) {
              p.x = tx;
              p.y = ty;
            } else {
              p.x += dx * remoteAlpha;
              p.y += dy * remoteAlpha;
            }
            p.aimAngle = tgt.aimAngle;
          }
        }
      }
      for (const z of this.zombies) {
        const sampled = z.emergeTimer <= 0 ? sampleBuffer(this.lanClientZombieBuffers.get(z.id)) : null;
        if (sampled) {
          const dx = sampled.x - z.x;
          const dy = sampled.y - z.y;
          if (Math.hypot(dx, dy) > 130) {
            z.x = sampled.x;
            z.y = sampled.y;
          } else {
            z.x += dx * remoteAlpha;
            z.y += dy * remoteAlpha;
          }
          if (sampled.sample.facingAngle !== undefined) {
            z.facingAngle = sampled.sample.facingAngle;
          }
        } else {
          const tgt = this.lanClientTargetZombies.get(z.id);
          if (tgt) {
            const extrapT = z.emergeTimer <= 0 ? Math.min(0.065, Math.max(0, this.time - tgt.recvTime)) : 0;
            const tx = tgt.x + tgt.vx * extrapT;
            const ty = tgt.y + tgt.vy * extrapT;
            const dx = tx - z.x;
            const dy = ty - z.y;
            if (Math.hypot(dx, dy) > 120) {
              z.x = tx;
              z.y = ty;
            } else {
              z.x += dx * remoteAlpha;
              z.y += dy * remoteAlpha;
            }
            if (tgt.facingAngle !== undefined) {
              z.facingAngle = tgt.facingAngle;
            }
          }
        }
        if (z.emergeTimer <= 0 && Math.hypot(z.vx, z.vy) > 8) {
          z.walkPhase += clampedDt * 8;
        }
        if (this.status === 'ROUND_CLEAR' && z.burnTimer > 0 && Math.random() < clampedDt * 18) {
          this.particles.push({
            x: z.x + (Math.random() - 0.5) * 14,
            y: z.y - 6 - Math.random() * 10,
            z: 6 + Math.random() * 12,
            vx: (Math.random() - 0.5) * 28,
            vy: (Math.random() - 0.5) * 18,
            vz: 38 + Math.random() * 44,
            color: Math.random() < 0.45 ? '#ffd875' : Math.random() < 0.75 ? '#ff6a1a' : '#d9381e',
            size: Math.random() < 0.5 ? 3 : 4,
            life: 0.38 + Math.random() * 0.22,
            maxLife: 0.6,
            kind: 'ember',
          });
        }
      }
      for (const b of this.bullets) {
        b.prevX = b.x;
        b.prevY = b.y;
        b.x += b.vx * clampedDt;
        b.y += b.vy * clampedDt;
      }
      for (const s of this.acidSpits) {
        s.x += s.vx * clampedDt;
        s.y += s.vy * clampedDt;
      }
      this.visualFireFuel += (this.fireFuel - this.visualFireFuel) * Math.min(1, clampedDt * 10);
      for (const ls of this.matchLightSources) {
        if (ls.bounceTimer > 0) {
          ls.bounceTimer = Math.max(0, ls.bounceTimer - clampedDt);
        }
      }
      for (const pl of this.players) {
        if ((pl.rattleTimer ?? 0) > 0) {
          pl.rattleTimer = Math.max(0, (pl.rattleTimer ?? 0) - clampedDt);
        }
      }
      for (const bf of this.battleCampfires) {
        if (bf.bounceTimer && bf.bounceTimer > 0) {
          bf.bounceTimer = Math.max(0, bf.bounceTimer - clampedDt);
        }
      }
      if (this.isDlc1Active() && this.getActiveDlc1Phase() === 'epilogue' && this.dlc1FinaleDirector) {
        this.dlc1FinaleDirector.update(clampedDt);
        this.pushHud(false);
        return;
      }
      this.updateCamera(clampedDt);
      this.updateParticles(clampedDt);
      this.updateBoneDebris(clampedDt);
      this.updateLightPulses(clampedDt);
      this.updateFloatingTexts(clampedDt);
      this.pushHud(false);
      return;
    }

    if (this.status === 'GAME_OVER') {
      // Slow-motion death effect for 3s before sliding up the Game Over overlay
      const slowScale = 0.28;
      const slowDt = clampedDt * slowScale;
      this.time += slowDt;
      if (this.screenShake > 0) {
        this.screenShake = Math.max(0, this.screenShake - slowDt * 36);
      }
      this.defeatDelayTimer += clampedDt;
      this.updateParticles(slowDt);
      this.updateBoneDebris(slowDt);
      this.updateFloatingTexts(slowDt);
      this.updateLightPulses(slowDt);
      this.updateZombiesAfterDeath(slowDt);
      for (const p of this.players) {
        if (Math.abs(p.knockVx) > 0.5 || Math.abs(p.knockVy) > 0.5) {
          p.x += p.knockVx * slowDt;
          p.y += p.knockVy * slowDt;
          p.knockVx *= Math.pow(0.08, slowDt);
          p.knockVy *= Math.pow(0.08, slowDt);
        }
      }
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        b.prevX = b.x;
        b.prevY = b.y;
        b.x += b.vx * slowDt;
        b.y += b.vy * slowDt;
        b.life -= slowDt;
        if (b.life <= 0) {
          this.bullets.splice(i, 1);
        }
      }
      this.updateThrownDynamites(slowDt);
      if (!this.showGameOverOverlay && this.defeatDelayTimer >= DEATH_DELAY_SECONDS) {
        this.showGameOverOverlay = true;
        this.pushHud(true);
      }
      return;
    }

    this.time += clampedDt;

    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - clampedDt * 36);
    }

    if (this.controlsPreviewActive) {
      this.updateControlsPreview(clampedDt);
      return;
    }

    if (this.status === 'TITLE' || this.status === 'EDITOR') {
      this.updateParticles(clampedDt);
      if (this.status === 'TITLE' && this.titleBbCityLocked) {
        // Gently wander loose zombies around the locked BB City title scene
        for (const z of this.zombies) {
          let w = this.titleZombieWander.get(z.id);
          if (!w) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 12 + Math.random() * 14;
            w = { timer: 2.0 + Math.random() * 2.5, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd };
            this.titleZombieWander.set(z.id, w);
          }
          w.timer -= clampedDt;
          if (w.timer <= 0) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 14 + Math.random() * 14;
            w.vx = Math.cos(ang) * spd;
            w.vy = Math.sin(ang) * spd;
            w.timer = 1.6 + Math.random() * 2.8;
          }
          const nx = z.x + w.vx * clampedDt;
          const ny = z.y + w.vy * clampedDt;
          const hitWall = nx < 44 || nx > this.width - 44 || ny < 48 || ny > this.height - 44;
          const hitObs = this.obstacles.some((o) => Math.hypot(nx - o.x, ny - o.y) < o.radius + 16);
          if (hitWall || hitObs) {
            const spd = Math.max(14, Math.hypot(w.vx, w.vy));
            let escaped = false;
            for (let t = 0; t < 8; t++) {
              const candAng = Math.atan2(w.vy, w.vx) + Math.PI * 0.5 + (t * Math.PI) / 4;
              const tx = z.x + Math.cos(candAng) * 18;
              const ty = z.y + Math.sin(candAng) * 18;
              const tWall = tx < 44 || tx > this.width - 44 || ty < 48 || ty > this.height - 44;
              const tObs = this.obstacles.some((o) => Math.hypot(tx - o.x, ty - o.y) < o.radius + 16);
              if (!tWall && !tObs) {
                w.vx = Math.cos(candAng) * spd;
                w.vy = Math.sin(candAng) * spd;
                z.x += Math.cos(candAng) * spd * clampedDt;
                z.y += Math.sin(candAng) * spd * clampedDt;
                escaped = true;
                break;
              }
            }
            if (!escaped) {
              w.vx = -w.vx || spd;
              w.vy = -w.vy;
            }
            w.timer = Math.min(w.timer, 0.9);
          } else {
            z.x = nx;
            z.y = ny;
          }
          if (Math.hypot(w.vx, w.vy) > 0.5) {
            z.facingAngle = Math.atan2(w.vy, w.vx);
            z.walkPhase += clampedDt * 5.2;
          }
        }
        // Animate gentle falling snowflake particles
        for (const f of this.titleSnowflakes) {
          f.swayPhase += clampedDt * 1.4;
          f.x += (f.vx + Math.sin(f.swayPhase) * 9) * clampedDt;
          f.y += f.vy * clampedDt;
          if (f.y > this.height + 6) {
            f.y = -6;
            f.x = Math.random() * this.width;
          }
          if (f.x < -8) f.x = this.width + 8;
          if (f.x > this.width + 8) f.x = -8;
        }
      }
      return;
    }

    if (this.status === 'ROUND_CLEAR') {
      const slowScale = 0.45;
      const slowDt = clampedDt * slowScale;
      this.time += slowDt;
      this.defeatDelayTimer += clampedDt;
      this.dawnFactor = this.isDlc1Active()
        ? (this.dlcRuntime?.phase as Dlc1Phase) === 'epilogue'
          ? 0.9
          : 0
        : this.isDlc2Active() || this.isDlc3Active()
          ? 0
          : Math.min(1, this.defeatDelayTimer / VICTORY_BURN_DELAY_SECONDS);
      this.updateParticles(clampedDt);
      this.updateBoneDebris(slowDt);
      this.updateFloatingTexts(clampedDt);
      this.updateLightPulses(clampedDt);

      if (!this.showGameOverOverlay && !this.isDlc1Active() && !this.isDlc2Active() && !this.isDlc3Active()) {
        const remainingBurn = Math.max(0.2, VICTORY_BURN_DELAY_SECONDS - this.defeatDelayTimer + 0.15);
        for (const z of this.zombies) {
          z.burnTimer = Math.max(z.burnTimer, remainingBurn);
          z.hitFlash = Math.max(z.hitFlash, 0.06);
          z.x = Math.max(20, Math.min(this.width - 20, z.x + (Math.random() - 0.5) * 28 * clampedDt));
          z.y = Math.max(20, Math.min(this.height - 20, z.y + (Math.random() - 0.5) * 18 * clampedDt));
          if (Math.random() < clampedDt * 18) {
            this.particles.push({
              x: z.x + (Math.random() - 0.5) * 14,
              y: z.y - 6 - Math.random() * 10,
              z: 6 + Math.random() * 12,
              vx: (Math.random() - 0.5) * 32,
              vy: (Math.random() - 0.5) * 20,
              vz: 40 + Math.random() * 48,
              color:
                Math.random() < 0.4
                  ? '#ffd875'
                  : Math.random() < 0.78
                    ? '#ff6a1a'
                    : '#d9381e',
              size: Math.random() < 0.5 ? 3 : 4,
              life: 0.35 + Math.random() * 0.25,
              maxLife: 0.6,
              kind: 'ember',
            });
          }
        }
      }

      if (!this.showGameOverOverlay && this.defeatDelayTimer >= VICTORY_BURN_DELAY_SECONDS) {
        if (!this.isDlc1Active()) {
          for (const z of this.zombies) {
            for (let i = 0; i < 8; i++) {
              this.particles.push({
                x: z.x + (Math.random() - 0.5) * 14,
                y: z.y - 8,
                z: 6 + Math.random() * 12,
                vx: (Math.random() - 0.5) * 75,
                vy: (Math.random() - 0.5) * 45,
                vz: 38 + Math.random() * 55,
                color: i % 2 === 0 ? '#ffd875' : '#6c7486',
                size: 3.5,
                life: 0.6,
                maxLife: 0.6,
                kind: 'ember',
              });
            }
          }
        }
        this.zombies = [];
        this.showGameOverOverlay = true;
        this.pushHud(true);
      }
      return;
    }

    if (this.status !== 'PLAYING') {
      return;
    }

    this.pollGamepads();
    if ((this.status as GameStatus) !== 'PLAYING') {
      return;
    }

    if (
      this.dlc1FinaleDirector ||
      (this.activeDlcId && (this.dlcRuntime?.phase as Dlc1Phase) === 'epilogue')
    ) {
      if (!this.isStandaloneCutscenePlayback && this.dlc1EpilogueBlackoutTimer < 4.5) {
        const prevBlackout = this.dlc1EpilogueBlackoutTimer;
        this.dlc1EpilogueBlackoutTimer += clampedDt;
        if (prevBlackout < 3.0 && this.dlc1EpilogueBlackoutTimer >= 3.0) {
          this.startDlc1EpilogueDirectorAndMusic();
        }
      }
      if (this.dlc1FinaleDirector) {
        this.dlc1FinaleDirector.update(clampedDt);
        if (this.activeCutscene && this.activeCutscene.seq.id === 'dlc1_act3_dawn_epilogue') {
          this.activeCutscene.elapsed = this.dlc1FinaleDirector.elapsed;
        }
        if (this.dlc1FinaleDirector.isFinished()) {
          this.finishDlc1FinaleToTitle();
          return;
        }
      } else if (this.activeCutscene) {
        this.updateCutscene(clampedDt);
      }
      this.pushHud(false);
      return;
    }

    if (this.dlc2CutsceneDirector) {
      this.dlc2CutsceneDirector.update(clampedDt);
      if (this.dlc2CutsceneDirector.isFinished()) {
        const cb = this.dlc2CutsceneOnComplete;
        this.dlc2CutsceneDirector = null;
        this.dlc2CutsceneOnComplete = null;
        cb?.();
        return;
      }
      this.pushHud(false);
      return;
    }

    if (this.dlc3Transition) {
      const tr = this.dlc3Transition;
      tr.elapsed += clampedDt;
      if (tr.phase === 'fade_out') {
        const t = Math.min(1, tr.elapsed / Math.max(0.01, tr.outDuration));
        this.cutsceneFadeAlpha = t;
        if (t >= 1) {
          const mid = tr.onMidpoint;
          tr.onMidpoint = undefined;
          if (mid) {
            mid();
          } else {
            tr.phase = 'fade_in';
            tr.elapsed = 0;
          }
        }
      } else {
        const t = Math.min(1, tr.elapsed / Math.max(0.01, tr.inDuration));
        this.cutsceneFadeAlpha = Math.max(0, 1 - t);
        if (t >= 1) {
          const done = tr.onComplete;
          this.cutsceneFadeAlpha = 0;
          this.dlc3Transition = null;
          done?.();
        }
      }
      this.pushHud(false);
      return;
    }

    if (this.dlc3CutsceneDirector) {
      this.dlc3CutsceneDirector.update(clampedDt);
      if (this.dlc3CutsceneDirector.isFinished()) {
        const cb = this.dlc3CutsceneOnComplete;
        this.dlc3CutsceneDirector = null;
        this.dlc3CutsceneOnComplete = null;
        cb?.();
        return;
      }
      this.pushHud(false);
      return;
    }

    if (this.activeCutscene) {
      this.updateCutscene(clampedDt);
    }
    if (this.activeDlcId) {
      this.updateDlcGameplay(clampedDt);
    }
    if (this.dlc2CutsceneDirector || this.dlc3CutsceneDirector || (this.status as GameStatus) !== 'PLAYING') {
      this.pushHud(false);
      return;
    }

    if (this.activeMatchMode !== 'battle') {
      if (this.isDlc1Active() || this.isDlc3Active()) {
        for (const p of this.players) {
          p.torchActive = false;
        }
      } else if (this.isDlc2Active()) {
        const hasNoTorches = Boolean(this.lastMatchSetup.modifiers?.includes('no_torches'));
        for (const p of this.players) {
          p.torchActive = p.alive && !hasNoTorches && !this.isDlc2PlayerBoarded(p.id);
        }
      } else if (this.tutorialActive && this.tutorialPhase === 'chop') {
        for (const p of this.players) {
          p.torchActive = false;
        }
      } else {
        const flameLevel = this.fireFuel <= 0 ? 0 : Math.ceil((this.fireFuel / 100) * 6);
        const autoTorch = flameLevel < 3;
        for (const p of this.players) {
          if (p.alive) {
            p.torchActive = autoTorch;
          } else {
            p.torchActive = false;
          }
        }
      }
    }

    if (this.tutorialActive) {
      this.roundElapsed = 0;
    } else {
      this.roundElapsed += clampedDt;
    }
    const isEndless = this.isEndlessMatch();
    if (this.activeMatchMode === 'battle') {
      if (this.battleWinRule === 'timed' && this.roundElapsed >= this.roundDurationSeconds) {
        this.roundElapsed = this.roundDurationSeconds;
        const leader = this.getBattleLeaderboard()[0];
        this.battleWinnerPlayerId = leader?.playerId ?? null;
        this.completeRound();
        return;
      }
    } else if (this.isDlc1Active()) {
      const dlcPhase = this.getActiveDlc1Phase();
      if (dlcPhase === 'act1_door_open' || dlcPhase === 'act1_complete') {
        this.roundElapsed = this.roundDurationSeconds * 0.5;
      } else if (this.roundElapsed > this.roundDurationSeconds) {
        this.roundElapsed = this.roundDurationSeconds;
      }
    } else if (this.isDlc2Active()) {
      // DLC 2 progression & finale cutscenes are driven by updateDlc2RoadTrip
    } else if (this.isDlc3Active()) {
      // DLC 3 corridor progression & finale cutscenes are driven by updateDlc3Corridor
    } else if (!isEndless && this.roundElapsed >= this.roundDurationSeconds) {
      this.roundElapsed = this.roundDurationSeconds;
      const anyAliveAtDawn = this.players.some((p) => p.alive);
      if (anyAliveAtDawn) {
        this.completeRound();
      } else {
        this.triggerGameOver('fallen');
      }
      return;
    }

    if (this.blueFlameTimer > 0) {
      this.blueFlameTimer = Math.max(0, this.blueFlameTimer - clampedDt);
    }
    if (this.blueFlameNoDecayTimer > 0) {
      this.blueFlameNoDecayTimer = Math.max(0, this.blueFlameNoDecayTimer - clampedDt);
    }

    if (this.isGraveyardEscalationActive()) {
      this.updateGraveyardEscalationAndStars(clampedDt);
    } else if (this.descendingStars.length > 0) {
      this.updateDescendingStars(clampedDt);
    }

    const curStageId = getFireStage(this.fireFuel).id;
    if (curStageId !== this.prevFireStageId) {
      this.fireBounceTimer = 0.45;
      this.prevFireStageId = curStageId;
    }
    if (this.fireBounceTimer > 0) {
      this.fireBounceTimer = Math.max(0, this.fireBounceTimer - clampedDt);
    }
    this.visualFireFuel += (this.fireFuel - this.visualFireFuel) * Math.min(1, clampedDt * 10);

    const infiniteFire =
      (this.activeMatchMode === 'custom' && this.activeSandboxRules.infiniteFire) ||
      this.blueFlameNoDecayTimer > 0 ||
      this.isExtraCheatActive('farol');
    const noDarknessDefeat =
      this.activeMatchMode === 'custom' && this.activeSandboxRules.noDarknessDefeat;

    if (this.activeMatchMode === 'battle') {
      this.updateBattleMode(clampedDt);
      if ((this.status as GameStatus) !== 'PLAYING') return;
    } else if (this.activeMatchMode === 'custom') {
      for (const ls of this.matchLightSources) {
        if (ls.bounceTimer > 0) ls.bounceTimer = Math.max(0, ls.bounceTimer - clampedDt);
      }
      if (this.cityStatues.length > 0) {
        this.updateCityStatueTimersAndIgnition(clampedDt, infiniteFire);
      }

      if (infiniteFire) {
        for (const ls of this.matchLightSources) {
          ls.fuel = MAX_FIRE_FUEL;
          ls.prevStageId = 'large';
        }
        this.syncAggregateFireFuel();
        this.extinguishedTimer = 0;
        this.darknessDefeatTimer = 0;
      } else {
        const progress = isEndless
          ? Math.min(1, this.roundElapsed / 600)
          : Math.max(0, Math.min(1, this.roundElapsed / this.roundDurationSeconds));
        const timeBurnMod = 1 + progress * 0.75;
        const playerMod = 1 + (this.activePlayerCount - 1) * 0.25;
        const consumptionRate = BASE_FUEL_CONSUMPTION * timeBurnMod * playerMod;
        const prevMaxFuel = this.fireFuel;
        let anyStageDecayed = false;

        for (const ls of this.matchLightSources) {
          if (ls.fuel > 0) {
            ls.fuel = Math.max(0, ls.fuel - consumptionRate * clampedDt);
            const nextStg = getFireStage(ls.fuel);
            if (nextStg.id !== ls.prevStageId) {
              ls.prevStageId = nextStg.id;
              anyStageDecayed = true;
            }
          }
        }

        this.syncAggregateFireFuel();

        if (anyStageDecayed) {
          soundEngine.playFireDecay();
          this.pushHud(true);
        }

        if (prevMaxFuel > 0 && this.fireFuel <= 0) {
          const refPos = this.matchLightSources[0] ?? this.editorCampfire;
          let closestId: number | null = null;
          let closestD2 = Infinity;
          for (const pl of this.players) {
            if (!pl.alive) continue;
            const d2 = (pl.x - refPos.x) ** 2 + (pl.y - refPos.y) ** 2;
            if (d2 < closestD2) {
              closestD2 = d2;
              closestId = pl.id;
            }
          }
          this.lastFireOutBlamePlayerId = closestId;
        }

        if (this.fireFuel > 0) {
          this.extinguishedTimer = 0;
          this.darknessDefeatTimer = 0;
        } else {
          this.extinguishedTimer += clampedDt;
          if (!noDarknessDefeat) {
            const anyoneNearLight = this.players.some(
              (p) =>
                p.alive &&
                (this.matchLightSources.some(
                  (ls) => Math.hypot(p.x - ls.x, p.y - ls.y) <= CAMPFIRE_GUARD_RADIUS
                ) ||
                  this.cityStatues.some(
                    (st) => !st.destroyed && Math.hypot(p.x - st.x, p.y - st.y) <= CAMPFIRE_GUARD_RADIUS
                  ))
            );
            if (!anyoneNearLight) {
              this.darknessDefeatTimer += clampedDt;
              if (this.darknessDefeatTimer >= DARKNESS_DEFEAT_LIMIT) {
                this.triggerGameOver('darkness');
                return;
              }
            }
          } else {
            this.darknessDefeatTimer = 0;
          }
        }
      }
    } else if (this.isCityScenario()) {
      this.updateCityStatues(clampedDt, infiniteFire, noDarknessDefeat);
      if (this.status !== 'PLAYING') return;
    } else if (!this.isDlc1Active() && !this.isDlc2Active() && !this.isDlc3Active()) {
      if (this.cityStatues.length > 0) {
        this.updateBonusCityStatues(clampedDt, infiniteFire);
      }
      if (this.tutorialActive) {
        this.extinguishedTimer = 0;
        this.darknessDefeatTimer = 0;
        if (
          this.tutorialPhase === 'awake' ||
          this.tutorialPhase === 'branches' ||
          this.tutorialPhase === 'combat' ||
          this.tutorialPhase === 'ember' ||
          this.tutorialPhase === 'clock_intro'
        ) {
          this.fireFuel = MAX_FIRE_FUEL;
          if (this.matchLightSources[0]) this.matchLightSources[0].fuel = MAX_FIRE_FUEL;
        }
      } else if (infiniteFire) {
        this.fireFuel = MAX_FIRE_FUEL;
        if (this.matchLightSources[0]) this.matchLightSources[0].fuel = MAX_FIRE_FUEL;
        this.extinguishedTimer = 0;
        this.darknessDefeatTimer = 0;
      } else {
      const progress = isEndless
        ? Math.min(1, this.roundElapsed / 600)
        : Math.max(0, Math.min(1, this.roundElapsed / this.roundDurationSeconds));
      const prevStage = getFireStage(this.fireFuel).id;
      const prevFuel = this.fireFuel;
      const timeBurnMod = 1 + progress * 0.75;
      const playerMod = 1 + (this.activePlayerCount - 1) * 0.25;
      const consumptionRate = BASE_FUEL_CONSUMPTION * timeBurnMod * playerMod;

      if (this.fireFuel > 0) {
        this.fireFuel = Math.max(0, this.fireFuel - consumptionRate * clampedDt);
        if (this.matchLightSources[0]) {
          this.matchLightSources[0].fuel = this.fireFuel;
          this.matchLightSources[0].bounceTimer = this.fireBounceTimer;
        }
        if (prevFuel > 0 && this.fireFuel <= 0) {
          let closestId: number | null = null;
          let closestD2 = Infinity;
          for (const pl of this.players) {
            if (!pl.alive) continue;
            const d2 = (pl.x - this.editorCampfire.x) ** 2 + (pl.y - this.editorCampfire.y) ** 2;
            if (d2 < closestD2) {
              closestD2 = d2;
              closestId = pl.id;
            }
          }
          this.lastFireOutBlamePlayerId = closestId;
        }

        const nextStage = getFireStage(this.fireFuel);
        if (nextStage.id !== prevStage) {
          soundEngine.playFireDecay();
          this.pushHud(true);
        }
        this.extinguishedTimer = 0;
        this.darknessDefeatTimer = 0;
      } else {
        if (this.matchLightSources[0]) {
          this.matchLightSources[0].fuel = 0;
        }
        this.extinguishedTimer += clampedDt;

        if (!noDarknessDefeat) {
          const cx = this.editorCampfire.x;
          const cy = this.editorCampfire.y;
          const anyoneNearCampfire = this.players.some(
            (p) => p.alive && Math.hypot(p.x - cx, p.y - cy) <= CAMPFIRE_GUARD_RADIUS
          );

          if (!anyoneNearCampfire) {
            this.darknessDefeatTimer += clampedDt;
            if (this.darknessDefeatTimer >= DARKNESS_DEFEAT_LIMIT) {
              this.triggerGameOver('darkness');
              return;
            }
          }
        } else {
          this.darknessDefeatTimer = 0;
        }
      }
      }
    }

    for (const obs of this.obstacles) {
      if (obs.shakeTimer && obs.shakeTimer > 0) {
        obs.shakeTimer = Math.max(0, obs.shakeTimer - clampedDt);
      }
      if (obs.hitFlash && obs.hitFlash > 0) {
        obs.hitFlash = Math.max(0, obs.hitFlash - clampedDt);
      }
      if (obs.fleeHitCooldown && obs.fleeHitCooldown > 0) {
        obs.fleeHitCooldown = Math.max(0, obs.fleeHitCooldown - clampedDt);
      }
    }

    this.updatePlayers(clampedDt);
    this.clampPlayersToWorldBounds();
    this.updateDownedAndRevive(clampedDt);
    if (!this.isDlc1Active()) {
      this.updateCampfireAndWoodpile(clampedDt);
    }
    this.updateSnowstorm(clampedDt);
    this.updateSnowmen(clampedDt);
    this.updateRedImpalas(clampedDt);
    this.clampPlayersToWorldBounds();
    this.updateBullets(clampedDt);
    this.updateThrownDynamites(clampedDt);
    this.updateGroundFireHazards(clampedDt);
    this.updateAcidSpits(clampedDt);
    if (
      this.dlc1FinaleDirector ||
      this.dlc2CutsceneDirector ||
      this.dlc3CutsceneDirector ||
      (this.activeDlcId && (this.dlcRuntime?.phase as Dlc1Phase) === 'epilogue') ||
      (this.status as GameStatus) !== 'PLAYING'
    ) {
      return;
    }
    if (this.tutorialActive) {
      this.updateTutorial(clampedDt);
    } else {
      this.updateSpawner(clampedDt);
    }
    this.updateZombies(clampedDt);
    this.clampPlayersToWorldBounds();
    if (
      this.dlc1FinaleDirector ||
      this.dlc2CutsceneDirector ||
      this.dlc3CutsceneDirector ||
      (this.activeDlcId && (this.dlcRuntime?.phase as Dlc1Phase) === 'epilogue') ||
      (this.status as GameStatus) !== 'PLAYING'
    ) {
      return;
    }
    this.updateItems(clampedDt);
    this.updateChests(clampedDt);
    this.updateLightPulses(clampedDt);
    this.updateParticles(clampedDt);
    this.updateBoneDebris(clampedDt);
    this.updateFloatingTexts(clampedDt);

    this.clampPlayersToWorldBounds();
    this.updateCamera(clampedDt);
    this.pushHud(false);
  }

  /**
   * Universal safeguard keeping all players inside the playable arena boundaries
   * regardless of active cheats, knockback, vehicles, explosions, or collisions.
   */
  private clampPlayersToWorldBounds() {
    if (
      this.dlc1FinaleDirector ||
      this.dlc2CutsceneDirector ||
      this.dlc3CutsceneDirector ||
      (this.activeDlcId && (this.dlcRuntime?.phase as Dlc1Phase) === 'epilogue')
    ) {
      return;
    }
    const minX = 24;
    const maxX = Math.max(minX, this.width - 24);
    const minY = 28;
    const maxY = Math.max(minY, this.height - 22);
    for (const p of this.players) {
      if (!Number.isFinite(p.x)) p.x = Math.round(this.width * 0.5);
      if (!Number.isFinite(p.y)) p.y = Math.round(this.height * 0.5);
      if (p.x < minX) {
        p.x = minX;
        if (p.vx < 0) p.vx = 0;
        if (p.knockVx < 0) p.knockVx = 0;
      } else if (p.x > maxX) {
        p.x = maxX;
        if (p.vx > 0) p.vx = 0;
        if (p.knockVx > 0) p.knockVx = 0;
      }
      if (p.y < minY) {
        p.y = minY;
        if (p.vy < 0) p.vy = 0;
        if (p.knockVy < 0) p.knockVy = 0;
      } else if (p.y > maxY) {
        p.y = maxY;
        if (p.vy > 0) p.vy = 0;
        if (p.knockVy > 0) p.knockVy = 0;
      }
    }
  }

  private updateBattleMode(dt: number) {
    // 1. Timed mode 4-second player respawn (restores starter gun + melee at own quadrant)
    for (const p of this.players) {
      if (!p.alive && !p.eliminated) {
        p.respawnTimer = Math.max(0, (p.respawnTimer ?? 0) - dt);
        if (p.respawnTimer <= 0) {
          const bf =
            this.battleCampfires.find((c) => c.playerId === p.id) ?? this.battleCampfires[0];
          const spawnX = bf ? bf.x : this.width / 2;
          const spawnY = bf ? bf.y + 58 : this.height / 2;
          p.x = spawnX;
          p.y = spawnY;
          p.vx = 0;
          p.vy = 0;
          p.knockVx = 0;
          p.knockVy = 0;
          p.hp = p.maxHp;
          p.alive = true;
          p.downed = false;
          p.eliminated = false;
          p.stunTimer = 0;
          p.invulnTimer = 2.4;
          p.respawnTimer = 0;
          p.slots = ['axe', 'torch', 'starter', 'axe'];
          p.secondaryWeapon = 'starter';
          p.activeWeaponSlot = 2;
          p.activeSecondaryIndex = 0;
          p.reloadDuration = getWeaponDefinition('starter').reloadSeconds;
          p.reloadTimer = 0;
          p.torchActive = true;
          p.carriedBranches = 0;
          p.carriedTrunks = 0;
          p.carriedCharcoal = 0;
          p.carriedMotoParts = 0;
          p.pocketEmbers = 0;
          if (bf && this.battleDarknessRespawnIds.has(p.id)) {
            this.battleDarknessRespawnIds.delete(p.id);
            bf.lit = true;
            bf.fuel = 15; // Penultimate level (ember) right above extinguished
            bf.bounceTimer = 0.45;
            bf.darkDamageTimer = 5.0;
            this.battleCampfireGraceTimers.set(bf.playerId, 6.0);
            soundEngine.playFireLevelUp();
            this.spawnFloatingText(bf.x, bf.y - 34, tx('BRASA ACESA!', 'EMBER LIT!'), '#ffcf70');
          }
          this.spawnFloatingText(p.x, p.y - 30, tx('RENASCEU!', 'REBORN!'), '#78e08f');
          if (p.id === this.lanLocalPlayerId) {
            this.updateCamera(0, true);
          }
          this.pushHud(true);
        }
      }
    }

    // 2. Personal campfires (decay, darkness damage, owner-only feeding & torch rekindle)
    for (const bf of this.battleCampfires) {
      if (bf.bounceTimer && bf.bounceTimer > 0) {
        bf.bounceTimer = Math.max(0, bf.bounceTimer - dt);
      }
      const owner = this.players.find((pl) => pl.id === bf.playerId);
      if (bf.lit && bf.fuel > 0) {
        const graceLeft = this.battleCampfireGraceTimers.get(bf.playerId) ?? 0;
        if (this.isExtraCheatActive('farol')) {
          bf.fuel = bf.maxFuel;
        } else if (graceLeft > 0) {
          this.battleCampfireGraceTimers.set(bf.playerId, Math.max(0, graceLeft - dt));
        } else {
          bf.fuel = Math.max(0, bf.fuel - 1.25 * dt);
        }
        if (owner && !owner.eliminated) {
          owner.campfireLitSeconds = (owner.campfireLitSeconds ?? 0) + dt;
        }
        if (bf.fuel <= 0) {
          bf.fuel = 0;
          bf.lit = false;
          bf.darkDamageTimer = 5.0;
          soundEngine.playFireDecay();
          this.spawnFloatingText(bf.x, bf.y - 34, tx('FOGUEIRA APAGOU!', 'FIRE WENT OUT!'), '#ff6b6b');
          this.pushHud(true);
        }
      } else {
        if (owner && owner.alive && !owner.eliminated) {
          bf.darkDamageTimer = (bf.darkDamageTimer ?? 5.0) - dt;
          if (bf.darkDamageTimer <= 0) {
            bf.darkDamageTimer = 4.0;
            owner.rattleTimer = 0.48;
            this.damagePlayerByAmount(owner, 1, owner.x, owner.y, null, true);
            if (!owner.alive && !owner.eliminated) {
              this.battleDarknessRespawnIds.add(owner.id);
            }
            soundEngine.playDarknessRattleHit();
            this.floatingTexts.push({
              x: owner.x,
              y: owner.y - 28,
              text: '- 1',
              color: '#ff5247',
              life: 1.15,
              maxLife: 1.15,
              icon: 'heart',
              iconAfterText: true,
            });
            if ((this.status as GameStatus) !== 'PLAYING') return;
          }

          if (owner.torchActive && owner.stunTimer <= 0 && Math.hypot(owner.x - bf.x, owner.y - bf.y) <= 56) {
            owner.rekindleProgress += dt;
            if (Math.random() < dt * 9) {
              this.particles.push({
                x: bf.x + (Math.random() - 0.5) * 14,
                y: bf.y - 4,
                z: 4,
                vx: (Math.random() - 0.5) * 40,
                vy: (Math.random() - 0.5) * 28,
                vz: 34 + Math.random() * 28,
                color: '#ffaa33',
                size: 2,
                life: 0.3,
                maxLife: 0.3,
                kind: 'spark',
              });
            }
            if (owner.rekindleProgress >= 2.0) {
              owner.rekindleProgress = 0;
              bf.lit = true;
              bf.fuel = 28;
              bf.bounceTimer = 0.45;
              bf.darkDamageTimer = 0;
              owner.rekindles += 1;
              soundEngine.playFireLevelUp();
              this.spawnFloatingText(bf.x, bf.y - 34, tx('REACESA!', 'RELIT!'), '#ffcf70');
              this.pushHud(true);
            }
          } else if (owner.rekindleProgress > 0) {
            owner.rekindleProgress = Math.max(0, owner.rekindleProgress - dt * 1.5);
          }
        } else if (owner) {
          owner.rekindleProgress = 0;
        }
      }

      if (owner && owner.alive && !owner.eliminated) {
        const distOwn = Math.hypot(owner.x - bf.x, owner.y - bf.y);
        if (distOwn <= 46) {
          if (!bf.lit && owner.pocketEmbers > 0) {
            this.activatePocketEmber(owner);
          } else {
            const hasFuel =
              owner.carriedTrunks > 0 ||
              owner.carriedCharcoal > 0 ||
              owner.carriedMotoParts > 0 ||
              owner.carriedBranches > 0;
            if (hasFuel) {
              owner.feedFrames += dt * 60;
              while (
                owner.feedFrames >= FEED_FRAMES_PER_ITEM &&
                (owner.carriedTrunks > 0 ||
                  owner.carriedCharcoal > 0 ||
                  owner.carriedMotoParts > 0 ||
                  owner.carriedBranches > 0)
              ) {
                owner.feedFrames -= FEED_FRAMES_PER_ITEM;
                let fuelVal = 0;
                if (owner.carriedTrunks > 0) {
                  owner.carriedTrunks -= 1;
                  fuelVal = TRUNK_FUEL;
                } else if (owner.carriedCharcoal > 0) {
                  owner.carriedCharcoal -= 1;
                  fuelVal = CHARCOAL_FUEL;
                } else if (owner.carriedMotoParts > 0) {
                  owner.carriedMotoParts -= 1;
                  fuelVal = 25;
                } else if (owner.carriedBranches > 0) {
                  owner.carriedBranches -= 1;
                  fuelVal = this.battleScenario === 'city' ? 12 : BRANCH_FUEL;
                }
                const prev = bf.fuel;
                bf.fuel = Math.min(bf.maxFuel, prev + fuelVal);
                bf.lit = true;
                bf.darkDamageTimer = 0;
                bf.bounceTimer = 0.38;
                const added = Math.max(1, Math.round(bf.fuel - prev));
                owner.fuelDelivered += fuelVal;
                this.awardScore(owner, Math.round(fuelVal * 2));
                soundEngine.playPickup(2);
                this.floatingTexts.push({
                  x: bf.x,
                  y: bf.y - 30,
                  text: bf.fuel >= bf.maxFuel ? 'MAX' : `+${added}`,
                  color: bf.fuel >= bf.maxFuel ? '#ffcf70' : '#ff9c33',
                  life: 0.9,
                  maxLife: 0.9,
                  icon: 'fire',
                });
                this.pushHud(true);
              }
            } else {
              owner.feedFrames = 0;
            }
          }
        } else if (distOwn > 58) {
          owner.feedFrames = 0;
        }
      }
    }

    // Keep local player fireFuel mirrored for any shared UI gauge
    const focusId = this.lanRole === 'client' ? this.lanLocalPlayerId : 1;
    const focusCampfire =
      this.battleCampfires.find((c) => c.playerId === focusId) ?? this.battleCampfires[0];
    this.fireFuel = focusCampfire ? focusCampfire.fuel : MAX_FIRE_FUEL;

    // 3. Respawn breakable weapon barrels up to target across the battle arena
    // (Skip random barrel injection in custom editor battle arenas unless barrelSpawns were placed.)
    this.battleBarrelRespawnTimer -= dt;
    if (this.battleBarrelRespawnTimer <= 0 && (!this.isCustomBattleActive || this.activeBarrelSpawns.length > 0)) {
      this.battleBarrelRespawnTimer = 12.0;
      const baseTarget = this.width > ARENA_WIDTH ? 12 : 8;
      const targetBarrels =
        this.activeBarrelSpawns.length > 0
          ? Math.max(this.isCustomBattleActive ? 0 : baseTarget, Math.min(20, this.activeBarrelSpawns.length * 2))
          : baseTarget;
      const barrelCount = this.obstacles.filter((o) => o.kind === 'barrel').length;
      if (barrelCount < targetBarrels) {
        if (this.isCustomBattleActive && this.activeBarrelSpawns.length > 0) {
          for (let attempt = 0; attempt < this.activeBarrelSpawns.length; attempt++) {
            const sp = this.activeBarrelSpawns[Math.floor(this.matchRng() * this.activeBarrelSpawns.length)];
            const blockedByObs = this.obstacles.some((o) => Math.hypot(sp.x - o.x, sp.y - o.y) < o.radius + 20);
            if (!blockedByObs) {
              this.obstacles.push({
                x: sp.x,
                y: sp.y,
                radius: 12,
                kind: 'barrel',
                variant: Math.floor(this.matchRng() * 4),
                hp: 2,
                hitFlash: 0,
              });
              this.lanObstacleRev += 1;
              break;
            }
          }
        } else {
          for (let attempt = 0; attempt < 24; attempt++) {
            const bx = Math.round(88 + this.matchRng() * (this.width - 176));
            const by = Math.round(88 + this.matchRng() * (this.height - 176));
            const blockedByCamp = this.battleCampfires.some(
              (bf) => Math.hypot(bx - bf.x, by - bf.y) < 92
            );
            const blockedByObs = this.obstacles.some(
              (o) => Math.hypot(bx - o.x, by - o.y) < o.radius + 32
            );
            if (!blockedByCamp && !blockedByObs) {
              this.obstacles.push({
                x: bx,
                y: by,
                radius: 12,
                kind: 'barrel',
                variant: Math.floor(this.matchRng() * 4),
                hp: 2,
                hitFlash: 0,
              });
              this.lanObstacleRev += 1;
              break;
            }
          }
        }
      }
    }

    // 4. Spawn standard scenario fuel drops across the 4x map
    this.branchSpawnTimer -= dt;
    if (this.branchSpawnTimer <= 0 && this.items.length < 22) {
      this.branchSpawnTimer = 4.1;
      const r = this.matchRng();
      const kind: DropKind =
        this.battleScenario === 'graveyard'
          ? r < 0.35
            ? 'charcoal'
            : 'match'
          : this.battleScenario === 'city'
            ? r < 0.36
              ? 'charcoal'
              : r < 0.72
                ? 'drop'
                : 'moto_part'
            : r < 0.28
              ? 'trunk'
              : 'branch';
      for (let attempt = 0; attempt < 16; attempt++) {
        const ix = Math.round(64 + this.matchRng() * (this.width - 128));
        const iy = Math.round(64 + this.matchRng() * (this.height - 128));
        const blocked =
          this.battleCampfires.some((bf) => Math.hypot(ix - bf.x, iy - bf.y) < 58) ||
          this.obstacles.some((o) => Math.hypot(ix - o.x, iy - o.y) < o.radius + 18);
        if (!blocked) {
          this.items.push({
            id: this.nextEntityId++,
            x: ix,
            y: iy,
            kind,
            bobPhase: this.matchRng() * Math.PI * 2,
            life: 60,
          });
          break;
        }
      }
    }

    this.rareEmberTimer -= dt;
    if (this.rareEmberTimer <= 0) {
      this.rareEmberTimer = 34.0;
      if (this.items.filter((i) => i.kind === 'ember').length < 2) {
        const ix = Math.round(120 + this.matchRng() * (this.width - 240));
        const iy = Math.round(120 + this.matchRng() * (this.height - 240));
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'ember',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: 55,
        });
      }
    }

    // 5. Spawn healing hearts periodically across the Battle arena
    this.battleHeartTimer -= dt;
    if (this.battleHeartTimer <= 0) {
      this.battleHeartTimer = 16.0 + this.matchRng() * 6.0;
      if (this.items.filter((i) => i.kind === 'heart').length < 3) {
        for (let attempt = 0; attempt < 18; attempt++) {
          const hx = Math.round(68 + this.matchRng() * (this.width - 136));
          const hy = Math.round(68 + this.matchRng() * (this.height - 136));
          const blocked =
            this.battleCampfires.some((bf) => Math.hypot(hx - bf.x, hy - bf.y) < 62) ||
            this.obstacles.some((o) => Math.hypot(hx - o.x, hy - o.y) < o.radius + 18);
          if (!blocked) {
            this.items.push({
              id: this.nextEntityId++,
              x: hx,
              y: hy,
              kind: 'heart',
              bobPhase: this.matchRng() * Math.PI * 2,
              life: 45,
            });
            break;
          }
        }
      }
    }

    // 6. Regenerate chopped trees 15 seconds after felling
    let regrewAnyTree = false;
    for (const obs of this.obstacles) {
      if (obs.kind !== 'stump' || typeof obs.regrowTimer !== 'number') continue;
      obs.regrowTimer -= dt;
      if (obs.regrowTimer <= 0) {
        obs.kind = 'pine';
        obs.radius = 16;
        obs.chopProgress = 0;
        obs.shakeTimer = 0;
        delete obs.regrowTimer;
        regrewAnyTree = true;
        for (const p of this.players) {
          if (!p.alive) continue;
          const dx = p.x - obs.x;
          const dy = p.y - obs.y;
          const d = Math.hypot(dx, dy);
          if (d < 26) {
            const nx = d > 0.01 ? dx / d : 0;
            const ny = d > 0.01 ? dy / d : 1;
            p.x = Math.max(24, Math.min(this.width - 24, obs.x + nx * 28));
            p.y = Math.max(32, Math.min(this.height - 24, obs.y + ny * 28));
          }
        }
        for (const z of this.zombies) {
          const dx = z.x - obs.x;
          const dy = z.y - obs.y;
          const d = Math.hypot(dx, dy);
          if (d < 26) {
            const nx = d > 0.01 ? dx / d : 0;
            const ny = d > 0.01 ? dy / d : 1;
            z.x = Math.max(22, Math.min(this.width - 22, obs.x + nx * 28));
            z.y = Math.max(26, Math.min(this.height - 22, obs.y + ny * 28));
          }
        }
        for (let k = 0; k < 6; k++) {
          this.particles.push({
            x: obs.x + (Math.random() - 0.5) * 14,
            y: obs.y - 8,
            z: 6 + Math.random() * 10,
            vx: (Math.random() - 0.5) * 70,
            vy: (Math.random() - 0.5) * 55,
            vz: 26 + Math.random() * 28,
            color: k % 2 === 0 ? '#5ea619' : '#855836',
            size: 3,
            life: 0.35,
            maxLife: 0.35,
            kind: 'wood',
          });
        }
      }
    }
    if (regrewAnyTree) {
      this.lanObstacleRev += 1;
      this.rebuildActiveGroundCanvas();
    }
  }

  private updateZombiesAfterDeath(slowDt: number) {
    for (const z of this.zombies) {
      if (z.hitFlash > 0) z.hitFlash = Math.max(0, z.hitFlash - slowDt);
      if (z.emergeTimer > 0) {
        z.emergeTimer = Math.max(0, z.emergeTimer - slowDt);
        continue;
      }
      z.walkPhase += slowDt * 8.5;
      z.x += z.vx * slowDt;
      z.y += z.vy * slowDt;
    }
  }

  private computeMatchAwards(): MatchAward[] {
    if (this.players.length <= 1) return [];
    const awards: MatchAward[] = [];

    if (this.activeMatchMode === 'battle') {
      const board = this.getBattleLeaderboard();
      const king = board[0];
      if (king) {
        awards.push({
          id: 'arena_king',
          label: tx('Rei da Arena', 'Arena King'),
          playerId: king.playerId,
          detail: tx(`${king.kills} abates`, `${king.kills} kills`),
        });
      }

      const sharp = [...board].filter((e) => e.damage > 0).sort((a, b) => b.damage - a.damage)[0];
      if (sharp) {
        awards.push({
          id: 'sharpshooter',
          label: tx('Atirador de Elite', 'Sharpshooter'),
          playerId: sharp.playerId,
          detail: tx(`${sharp.damage} dano PvP`, `${sharp.damage} PvP dmg`),
        });
      }

      const untouchable = [...board].sort((a, b) => {
        if (a.deaths !== b.deaths) return a.deaths - b.deaths;
        return b.kills - a.kills;
      })[0];
      if (untouchable) {
        awards.push({
          id: 'untouchable',
          label: tx('Intocável', 'Untouchable'),
          playerId: untouchable.playerId,
          detail: tx(`${untouchable.deaths} morte(s)`, `${untouchable.deaths} death(s)`),
        });
      }

      const barrelHunter = [...board]
        .filter((e) => e.barrelsBroken > 0)
        .sort((a, b) => b.barrelsBroken - a.barrelsBroken)[0];
      if (barrelHunter) {
        awards.push({
          id: 'barrel_hunter',
          label: tx('Caçador de Barris', 'Barrel Hunter'),
          playerId: barrelHunter.playerId,
          detail: tx(`${barrelHunter.barrelsBroken} barris`, `${barrelHunter.barrelsBroken} barrels`),
        });
      }

      const flameKeeper = [...board]
        .filter((e) => e.campfireLitSeconds > 0)
        .sort((a, b) => b.campfireLitSeconds - a.campfireLitSeconds)[0];
      if (flameKeeper) {
        awards.push({
          id: 'flame_keeper',
          label: tx('Guardião da Chama', 'Flame Keeper'),
          playerId: flameKeeper.playerId,
          detail: tx(`${flameKeeper.campfireLitSeconds}s acesa`, `${flameKeeper.campfireLitSeconds}s lit`),
        });
      }
      return awards;
    }

    const mvp = [...this.players].sort((a, b) => b.score - a.score)[0];
    if (mvp) {
      awards.push({
        id: 'mvp',
        label: 'MVP',
        playerId: mvp.id,
        detail: `${mvp.score} pts`,
      });
    }

    const lumberjack = [...this.players]
      .filter((p) => p.fuelDelivered > 0)
      .sort((a, b) => b.fuelDelivered - a.fuelDelivered)[0];
    if (lumberjack) {
      awards.push({
        id: 'lumberjack_year',
        label: tx('Lenhador do ano', 'Lumberjack of the Year'),
        playerId: lumberjack.id,
        detail: tx(`${Math.round(lumberjack.fuelDelivered)} comb.`, `${Math.round(lumberjack.fuelDelivered)} fuel`),
      });
    }

    const reaper = [...this.players].filter((p) => p.kills > 0).sort((a, b) => b.kills - a.kills)[0];
    if (reaper) {
      awards.push({
        id: 'reaper',
        label: tx('Ceifador', 'Reaper'),
        playerId: reaper.id,
        detail: tx(`${reaper.kills} zumbis`, `${reaper.kills} zombies`),
      });
    }

    const angel = [...this.players].filter((p) => p.revives > 0).sort((a, b) => b.revives - a.revives)[0];
    if (angel) {
      awards.push({
        id: 'guardian_angel',
        label: tx('Anjo da guarda', 'Guardian Angel'),
        playerId: angel.id,
        detail: `${angel.revives} revives`,
      });
    }

    if (this.lastFireOutBlamePlayerId !== null) {
      awards.push({
        id: 'short_fuse',
        label: tx('Pavio curto', 'Short Fuse'),
        playerId: this.lastFireOutBlamePlayerId,
        detail: tx('Perto quando apagou', 'Nearby when it went out'),
      });
    }

    const traitor = [...this.players]
      .filter((p) => p.sacrificedTeammates > 0 || p.friendlyFireKills > 0 || p.friendlyFireDamage > 0)
      .sort(
        (a, b) =>
          b.sacrificedTeammates * 100 +
          b.friendlyFireKills * 50 +
          b.friendlyFireDamage * 10 -
          (a.sacrificedTeammates * 100 + a.friendlyFireKills * 50 + a.friendlyFireDamage * 10)
      )[0];
    if (traitor) {
      awards.push({
        id: 'traitor',
        label: tx('Traidor', 'Traitor'),
        playerId: traitor.id,
        detail:
          traitor.sacrificedTeammates > 0
            ? tx(`${traitor.sacrificedTeammates} sacrifício(s)`, `${traitor.sacrificedTeammates} sacrifice(s)`)
            : tx(`${traitor.friendlyFireDamage} dano aliado`, `${traitor.friendlyFireDamage} ally dmg`),
      });
    }

    const coward = [...this.players]
      .filter((p) => p.idleNearFireSeconds >= 12)
      .sort((a, b) => b.idleNearFireSeconds - a.idleNearFireSeconds)[0];
    if (coward) {
      awards.push({
        id: 'coward',
        label: tx('Covarde', 'Coward'),
        playerId: coward.id,
        detail: tx(`${Math.round(coward.idleNearFireSeconds)}s parado no fogo`, `${Math.round(coward.idleNearFireSeconds)}s idle by fire`),
      });
    }

    const himAgain = [...this.players]
      .filter((p) => p.downedCount > 0)
      .sort((a, b) => b.downedCount - a.downedCount)[0];
    if (himAgain) {
      awards.push({
        id: 'him_again',
        label: tx('Ele de novo?', 'Him Again?'),
        playerId: himAgain.id,
        detail: tx(`${himAgain.downedCount} queda(s)`, `${himAgain.downedCount} down(s)`),
      });
    }

    return awards;
  }

  private finalizeMatchResults(victory: boolean) {
    recordMatchData(victory, this.kills);

    const playerSummaries: PlayerMatchSummary[] = (
      this.activeMatchMode === 'battle'
        ? this.getBattleLeaderboard().map((e) => {
            const pl = this.players.find((p) => p.id === e.playerId)!;
            return {
              id: pl.id,
              colorId: pl.colorId,
              name: e.name,
              score: pl.score,
              kills: e.kills,
              fuelDelivered: Math.round(pl.fuelDelivered),
              revives: pl.revives,
              rekindles: pl.rekindles,
              downedCount: pl.downedCount,
              friendlyFireKills: pl.friendlyFireKills,
              sacrificedTeammates: pl.sacrificedTeammates,
              deaths: e.deaths,
              pvpDamage: e.damage,
              barrelsBroken: e.barrelsBroken,
              campfireLitSeconds: e.campfireLitSeconds,
              isBot: pl.isBot,
            };
          })
        : this.players.map((p) => ({
            id: p.id,
            colorId: p.colorId,
            score: p.score,
            kills: p.kills,
            fuelDelivered: Math.round(p.fuelDelivered),
            revives: p.revives,
            rekindles: p.rekindles,
            downedCount: p.downedCount,
            friendlyFireKills: p.friendlyFireKills,
            sacrificedTeammates: p.sacrificedTeammates,
            isBot: p.isBot,
          }))
    );

    this.lastMatchSummary = {
      players: playerSummaries,
      awards: this.computeMatchAwards(),
    };
  }

  private triggerGameOver(reason: 'fallen' | 'darkness' | 'asthma_attack' | 'car_explosion') {
    if (this.tutorialActive && this.tutorialCheckpoint) {
      this.restartTutorialCheckpoint();
      return;
    }
    if (this.isDlc1Active()) {
      const ph = this.getActiveDlc1Phase();
      if (ph === 'act2_cabin') {
        this.restartDlc1Act2CabinCheckpoint();
        return;
      }
      if (ph === 'act3_breach') {
        this.enterDlc1DawnEpilogue();
        return;
      }
    }
    if (this.status === 'GAME_OVER') return;
    if (reason === 'fallen') {
      for (const pl of this.players) {
        if (!pl.alive && !pl.eliminated) {
          pl.downed = false;
          pl.eliminated = true;
          this.spawnPlayerDeathBones(pl);
        }
      }
    }
    this.status = 'GAME_OVER';
    this.gameOverReason = reason;
    this.defeatDelayTimer = 0;
    this.showGameOverOverlay = false;
    if (!this.runRecorded) {
      this.runRecorded = true;
      const reachedRedLineVictory =
        this.isGraveyardEscalationActive() && this.graveyardStarsEarned >= 7;
      if (this.activeMatchMode === 'graveyard') {
        const stage = this.getActiveCampaignStage();
        recordGraveyardStageStars(stage, this.graveyardStarsEarned);
        recordGraveyardStageTime(stage, this.roundElapsed);
      }
      this.finalizeMatchResults(reachedRedLineVictory);
    }
    this.keys.clear();
    this.mouseDown = false;
    this.rightMouseDown = false;
    this.virtualActionDown = false;
    this.pushHud(true);
  }

  private completeRound() {
    this.status = 'ROUND_CLEAR';
    this.defeatDelayTimer = 0;
    this.showGameOverOverlay = false;
    if (!this.runRecorded) {
      this.runRecorded = true;
      if (this.activeDlcId) {
        if (this.activeDlcId === 'pines_2_dlc_3') {
          this.clearDlc3Checkpoint();
        }
        const dlcDef = getDlcDefinition(this.activeDlcId);
        recordCampaignDlcClear(dlcDef.areaId, dlcDef.slot);
      } else if (this.activeMatchMode === 'solo' || this.activeMatchMode === 'coop') {
        const st = this.getActiveCampaignStage();
        recordCampaignStageClear('pines_2', st);
      } else if (this.activeMatchMode === 'city') {
        const st = this.getActiveCampaignStage();
        recordCampaignStageClear('heart_3', st);
      } else if (this.activeMatchMode === 'graveyard') {
        const st = this.getActiveCampaignStage();
        recordGraveyardStageStars(st, this.graveyardStarsEarned);
        recordGraveyardStageTime(st, this.roundElapsed);
      }
      this.finalizeMatchResults(true);
    }
    if (this.isDlc1Active() || this.isDlc2Active() || this.isDlc3Active()) {
      soundEngine.silenceAllForCutscene(false);
      this.dawnFactor = this.isDlc2Active() || this.isDlc3Active()
        ? 0
        : (this.dlcRuntime?.phase as Dlc1Phase) === 'epilogue'
          ? 0.9
          : 0;
      this.zombies = [];
      this.bullets = [];
      this.acidSpits = [];
      this.showGameOverOverlay = true;
      this.pushHud(true);
      return;
    }
    soundEngine.playDawn();
    for (const z of this.zombies) {
      z.burnTimer = Math.max(z.burnTimer, VICTORY_BURN_DELAY_SECONDS + 0.25);
      z.hitFlash = 0.18;
      for (let i = 0; i < 6; i++) {
        this.particles.push({
          x: z.x + (Math.random() - 0.5) * 12,
          y: z.y - 8,
          z: 8 + Math.random() * 12,
          vx: (Math.random() - 0.5) * 60,
          vy: (Math.random() - 0.5) * 36,
          vz: 36 + Math.random() * 48,
          color: i % 2 === 0 ? '#ffd875' : '#ff6a1a',
          size: 4,
          life: 0.55,
          maxLife: 0.55,
          kind: 'ember',
        });
      }
    }
    this.bullets = [];
    this.acidSpits = [];
    this.pushHud(true);
  }

  private findNearestZombieInRange(px: number, py: number, maxRange: number): Zombie | null {
    let best: Zombie | null = null;
    let bestD2 = maxRange * maxRange;
    for (const z of this.zombies) {
      if (z.hp <= 0 || z.emergeTimer > 0) continue;
      const dx = z.x - px;
      const dy = z.y - py;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = z;
      }
    }
    return best;
  }

  private findNearestBattleTarget(shooter: Player, maxRange: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestD2 = maxRange * maxRange;
    for (const other of this.players) {
      if (other.id === shooter.id || !other.alive || other.downed || other.eliminated) continue;
      const dx = other.x - shooter.x;
      const dy = other.y - 12 - (shooter.y - 14);
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = { x: other.x, y: other.y - 12 };
      }
    }
    for (const z of this.zombies) {
      if (z.hp <= 0 || z.emergeTimer > 0) continue;
      const dx = z.x - shooter.x;
      const dy = z.y - 12 - (shooter.y - 14);
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = { x: z.x, y: z.y - 12 };
      }
    }
    return best;
  }

  private findNearestChoppablePine(px: number, py: number): Obstacle | null {
    let best: Obstacle | null = null;
    let bestD2 = 50 * 50;
    for (const obs of this.obstacles) {
      if (obs.kind !== 'pine') continue;
      const dx = obs.x - px;
      const dy = obs.y - py;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = obs;
      }
    }
    return best;
  }

  private findBestChoppablePineForBot(
    px: number,
    py: number,
    fireX: number,
    fireY: number,
    maxDist = 420
  ): Obstacle | null {
    let best: Obstacle | null = null;
    let bestScore = Infinity;
    for (const obs of this.obstacles) {
      if (obs.kind !== 'pine') continue;
      const dSelf = Math.hypot(obs.x - px, obs.y - py);
      if (dSelf > maxDist) continue;
      const dFire = Math.hypot(obs.x - fireX, obs.y - fireY);
      const score = dSelf + dFire * 0.25;
      if (score < bestScore) {
        bestScore = score;
        best = obs;
      }
    }
    return best;
  }

  private findNearestDownedTeammate(carrier: Player): Player | null {
    let best: Player | null = null;
    let bestD2 = 44 * 44;
    for (const other of this.players) {
      if (other.id === carrier.id || !other.downed || other.eliminated || other.carriedByPlayerId !== null) {
        continue;
      }
      const dx = other.x - carrier.x;
      const dy = other.y - carrier.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = other;
      }
    }
    return best;
  }

  private computeBotInput(
    p: Player,
    dt: number
  ): {
    moveX: number;
    moveY: number;
    aimAngle: number;
    wantShoot: boolean;
    wantAction: boolean;
    useEmber: boolean;
  } {
    const diff: BotDifficulty = p.botDifficulty ?? this.battleBotDifficulty ?? 'medium';
    const prof =
      diff === 'easy'
        ? {
            reactInterval: 0.52,
            aimJitter: 0.31,
            leadFactor: 0.0,
            fireDuty: 0.55,
            dodgeWeight: 0.25,
            emberDanger: 4,
            fireFeedThresh: 34,
            pickupRadius: 270,
            huntRadius: 270,
            seekBarrels: true,
            modeHoldMin: 2.8,
            modeHoldMax: 4.5,
            decisionPause: 0.55,
            burstDur: 0.72,
            burstPause: 1.15,
            fireThreatR: 185,
            selfThreatR: 195,
          }
        : diff === 'medium'
          ? {
              reactInterval: 0.26,
              aimJitter: 0.16,
              leadFactor: 0.28,
              fireDuty: 0.76,
              dodgeWeight: 0.55,
              emberDanger: 3,
              fireFeedThresh: 54,
              pickupRadius: 410,
              huntRadius: 390,
              seekBarrels: true,
              modeHoldMin: 1.75,
              modeHoldMax: 3.0,
              decisionPause: 0.24,
              burstDur: 1.05,
              burstPause: 0.65,
              fireThreatR: 225,
              selfThreatR: 230,
            }
          : diff === 'hard'
            ? {
                reactInterval: 0.11,
                aimJitter: 0.065,
                leadFactor: 0.68,
                fireDuty: 0.92,
                dodgeWeight: 0.95,
                emberDanger: 2,
                fireFeedThresh: 72,
                pickupRadius: 620,
                huntRadius: 560,
                seekBarrels: true,
                modeHoldMin: 0.85,
                modeHoldMax: 1.65,
                decisionPause: 0.06,
                burstDur: 1.45,
                burstPause: 0.30,
                fireThreatR: 275,
                selfThreatR: 265,
              }
            : {
                reactInterval: 0.04,
                aimJitter: 0.015,
                leadFactor: 0.96,
                fireDuty: 1.0,
                dodgeWeight: 1.35,
                emberDanger: 2,
                fireFeedThresh: 86,
                pickupRadius: 1100,
                huntRadius: 1100,
                seekBarrels: true,
                modeHoldMin: 0.35,
                modeHoldMax: 0.85,
                decisionPause: 0.0,
                burstDur: 1.85,
                burstPause: 0.12,
                fireThreatR: 340,
                selfThreatR: 320,
              };

    const assignSpecialty = (): 'scavenger' | 'defender' | 'hunter' | 'evader' | 'balanced' => {
      if (diff === 'easy') {
        const idx = (p.id + Math.abs(this.mapSeed)) % 3;
        return idx === 0 ? 'scavenger' : idx === 1 ? 'hunter' : 'evader';
      }
      if (diff === 'medium') {
        const roles: Array<'scavenger' | 'defender' | 'hunter' | 'balanced'> = [
          'scavenger',
          'defender',
          'hunter',
          'balanced',
        ];
        return roles[(p.id + Math.abs(this.mapSeed)) % roles.length];
      }
      return 'balanced';
    };

    let state = this.botAiState.get(p.id);
    if (!state) {
      state = {
        reactionTimer: 0,
        wanderAngle: (p.id * 1.7) % (Math.PI * 2),
        wanderTimer: 0.8 + (p.id % 3) * 0.4,
        mode: 'collect',
        modeTimer: 0,
        decisionCooldown: 0,
        weaponPickupLockTimer: 0,
        emberCooldownTimer: 0,
        chopCooldownTimer: 2.0 + Math.random() * 4.0,
        targetTree: null,
        burstTimer: prof.burstDur,
        shootPauseTimer: 0,
        specialty: assignSpecialty(),
        cachedAimAngle: p.aimAngle,
        cachedShoot: false,
        cachedAction: false,
        cachedMoveX: 0,
        cachedMoveY: 0,
      };
      this.botAiState.set(p.id, state);
    }

    state.wanderTimer -= dt;
    if (state.wanderTimer <= 0) {
      state.wanderTimer = 1.1 + Math.random() * 1.4;
      state.wanderAngle += (Math.random() - 0.5) * 2.2;
    }

    state.reactionTimer -= dt;
    state.modeTimer = Math.max(0, state.modeTimer - dt);
    state.decisionCooldown = Math.max(0, state.decisionCooldown - dt);
    state.weaponPickupLockTimer = Math.max(0, state.weaponPickupLockTimer - dt);
    state.emberCooldownTimer = Math.max(0, state.emberCooldownTimer - dt);
    state.chopCooldownTimer = Math.max(0, state.chopCooldownTimer - dt);
    if (state.shootPauseTimer > 0) {
      state.shootPauseTimer = Math.max(0, state.shootPauseTimer - dt);
    } else if (state.cachedShoot) {
      state.burstTimer = Math.max(0, state.burstTimer - dt);
      if (state.burstTimer <= 0) {
        state.shootPauseTimer = prof.burstPause;
        state.burstTimer = prof.burstDur;
      }
    }

    let useEmber = false;

    const isBattle = this.activeMatchMode === 'battle';

    const totalCarriedFuel =
      p.carriedBranches + p.carriedTrunks + p.carriedCharcoal + p.carriedMotoParts;

    // Obstacle + hazard avoidance vector
    let avoidX = 0;
    let avoidY = 0;
    for (const obs of this.obstacles) {
      if (obs.kind === 'fallen_trunk') {
        const hw = (obs.halfW ?? 52) + 22;
        const hh = (obs.halfH ?? 11) + 22;
        if (Math.abs(p.x - obs.x) < hw && Math.abs(p.y - obs.y) < hh) {
          const dx = p.x - obs.x;
          const dy = p.y - obs.y;
          const d = Math.hypot(dx, dy) || 1;
          avoidX += (dx / d) * 1.4;
          avoidY += (dy / d) * 1.4;
        }
      } else {
        const dx = p.x - obs.x;
        const dy = p.y - obs.y;
        const avoidR = obs.radius + 26;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < avoidR) {
          const w = ((avoidR - d) / avoidR) * 1.65;
          avoidX += (dx / d) * w;
          avoidY += (dy / d) * w;
        }
      }
    }
    if (p.x < 60) avoidX += (60 - p.x) / 24;
    if (p.x > this.width - 60) avoidX -= (p.x - (this.width - 60)) / 24;
    if (p.y < 68) avoidY += (68 - p.y) / 24;
    if (p.y > this.height - 60) avoidY -= (p.y - (this.height - 60)) / 24;

    if (prof.dodgeWeight > 0) {
      for (const s of this.acidSpits) {
        const dx = p.x - s.x;
        const dy = p.y - s.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 95) {
          const perp = (s.vy * dx - s.vx * dy >= 0 ? 1 : -1) * prof.dodgeWeight;
          const spd = Math.hypot(s.vx, s.vy) || 1;
          avoidX += (-s.vy / spd) * perp * 1.4;
          avoidY += (s.vx / spd) * perp * 1.4;
        }
      }
      for (const h of this.groundFireHazards) {
        const dx = p.x - h.x;
        const dy = p.y - h.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 78) {
          avoidX += (dx / d) * 1.8 * prof.dodgeWeight;
          avoidY += (dy / d) * 1.8 * prof.dodgeWeight;
        }
      }
      for (const car of this.redImpalas) {
        if (Math.abs(p.y - car.y) < 38) {
          avoidY += (p.y >= car.y ? 1 : -1) * 2.2 * prof.dodgeWeight;
        }
      }
      if (isBattle) {
        for (const b of this.bullets) {
          if (b.ownerPlayerId === p.id) continue;
          const dx = p.x - b.x;
          const dy = p.y - b.y;
          const d = Math.hypot(dx, dy);
          if (d > 0.01 && d < 120) {
            const spd = Math.hypot(b.vx, b.vy) || 1;
            const dot = (dx * b.vx + dy * b.vy) / (d * spd);
            if (dot > 0.35) {
              const side = b.vx * dy - b.vy * dx >= 0 ? 1 : -1;
              avoidX += (-b.vy / spd) * side * 1.6 * prof.dodgeWeight;
              avoidY += (b.vx / spd) * side * 1.6 * prof.dodgeWeight;
            }
          }
        }
      }
    }

    const ownBf = isBattle ? this.battleCampfires.find((c) => c.playerId === p.id) : undefined;
    const coopNearestLs =
      !isBattle && this.matchLightSources.length > 0
        ? this.getNearestMatchLightSource(p.x, p.y)
        : null;
    const unlitStatue = !isBattle
      ? (this.cityStatues.find((st) => !st.destroyed && !st.lit) ?? null)
      : null;
    const homeFireX = isBattle
      ? (ownBf?.x ?? p.x)
      : unlitStatue
        ? unlitStatue.x
        : (coopNearestLs ? coopNearestLs.x : this.editorCampfire.x);
    const homeFireY = isBattle
      ? (ownBf?.y ?? p.y)
      : unlitStatue
        ? unlitStatue.y
        : (coopNearestLs ? coopNearestLs.y : this.editorCampfire.y);

    let closeZombies = 0;
    let closestZombie: Zombie | null = null;
    let closestZombieD = Infinity;
    let fireThreatZombie: Zombie | null = null;
    let fireThreatZombieScore = Infinity;
    for (const z of this.zombies) {
      if (z.hp <= 0 || z.emergeTimer > 0) continue;
      const dSelf = Math.hypot(z.x - p.x, z.y - p.y);
      const dFire = Math.hypot(z.x - homeFireX, z.y - homeFireY);
      if (dSelf < 96) closeZombies += 1;
      if (dSelf < closestZombieD) {
        closestZombieD = dSelf;
        closestZombie = z;
      }
      const fireBonus = z.kind === 'gnawer' || z.kind === 'extinguisher' ? 0.72 : 0.92;
      const threatMetric = Math.min(dSelf, dFire * fireBonus);
      if (threatMetric < fireThreatZombieScore) {
        fireThreatZombieScore = threatMetric;
        fireThreatZombie = z;
      }
    }

    if (
      p.pocketEmbers > 0 &&
      state.emberCooldownTimer <= 0 &&
      (p.hp <= 2 || closeZombies >= prof.emberDanger)
    ) {
      useEmber = true;
    }

    const secWeapon = p.secondaryWeapon ?? 'starter';
    const isMeleeSecondary =
      secWeapon === 'axe' ||
      secWeapon === 'spear' ||
      secWeapon === 'pan' ||
      secWeapon === 'chainsaw';
    const desiredRange = isMeleeSecondary ? 36 : 172;

    let moveToX: number | null = null;
    let moveToY: number | null = null;
    let wantAction = false;
    let shootTarget: { x: number; y: number; vx: number; vy: number } | null = null;
    let shootTargetIsZombie = false;
    let holdStillAtFire = false;
    let suppressCombatShots = false;

    const setBotMode = (nextMode: typeof state.mode) => {
      if (state.mode !== nextMode) {
        state.mode = nextMode;
        const span = prof.modeHoldMax - prof.modeHoldMin;
        state.modeTimer = prof.modeHoldMin + Math.random() * Math.max(0.1, span);
        if (prof.decisionPause > 0) {
          state.decisionCooldown = prof.decisionPause * (0.75 + Math.random() * 0.5);
        }
      }
    };

    if (isBattle) {
      const fireOut = ownBf ? !ownBf.lit || ownBf.fuel <= 0 : false;
      const fireLow =
        ownBf && (!ownBf.lit || ownBf.fuel < (p.hp <= 2 ? 56 : prof.fireFeedThresh));

      // Evaluate enemy players weighted by closeness to bot OR to bot's campfire
      let priorityOpp: Player | null = null;
      let priorityOppScore = Infinity;
      let nearestOpp: Player | null = null;
      let nearestOppD = Infinity;
      let nearestOppFireD = Infinity;
      for (const other of this.players) {
        if (other.id === p.id || !other.alive || other.downed || other.eliminated) continue;
        const dSelf = Math.hypot(other.x - p.x, other.y - p.y);
        const dFire = ownBf ? Math.hypot(other.x - ownBf.x, other.y - ownBf.y) : Infinity;
        if (dSelf < nearestOppD) {
          nearestOppD = dSelf;
          nearestOpp = other;
        }
        if (dFire < nearestOppFireD) {
          nearestOppFireD = dFire;
        }
        const threatScore = Math.min(dSelf, dFire * 0.88);
        if (threatScore < priorityOppScore) {
          priorityOppScore = threatScore;
          priorityOpp = other;
        }
      }

      // Evaluate nearby items, weapons, barrels
      let wantedHeart: DropItem | null = null;
      let wantedFuel: DropItem | null = null;
      let wantedHeartD = Infinity;
      let wantedFuelD = Infinity;
      for (const it of this.items) {
        if (!this.canPlayerCarryKind(p, it.kind)) continue;
        const d = Math.hypot(it.x - p.x, it.y - p.y);
        if (d > prof.pickupRadius) continue;
        if (it.kind === 'heart' && p.hp < p.maxHp && d < wantedHeartD) {
          wantedHeartD = d;
          wantedHeart = it;
        } else if (it.kind !== 'heart' && d < wantedFuelD) {
          wantedFuelD = d;
          wantedFuel = it;
        }
      }

      let wantedWeapon: GroundWeaponDrop | null = null;
      let wantedWeaponD = Infinity;
      if (
        state.weaponPickupLockTimer <= 0 &&
        (secWeapon === 'starter' || diff === 'hard' || diff === 'extreme')
      ) {
        for (const gw of this.groundWeapons) {
          if (gw.weaponId === secWeapon || gw.weaponId === 'starter') continue;
          if (gw.ignorePlayerId === p.id && (gw.ignoreTimer ?? 0) > 0) continue;
          const d = Math.hypot(gw.x - p.x, gw.y - p.y);
          if (d < prof.pickupRadius && d < wantedWeaponD) {
            wantedWeaponD = d;
            wantedWeapon = gw;
          }
        }
      }

      let nearestBarrel: Obstacle | null = null;
      let nearestBarrelD = Infinity;
      if (prof.seekBarrels && (secWeapon === 'starter' || diff === 'extreme')) {
        for (const obs of this.obstacles) {
          if (obs.kind !== 'barrel') continue;
          const d = Math.hypot(obs.x - p.x, obs.y - p.y);
          if (d < prof.pickupRadius && d < nearestBarrelD) {
            nearestBarrelD = d;
            nearestBarrel = obs;
          }
        }
      }

      // Immediate safety overrides & state-machine transition when modeTimer expires
      const urgentZombieDanger =
        closeZombies >= (diff === 'easy' || diff === 'medium' ? 3 : 2) ||
        (closestZombie !== null &&
          closestZombieD < 64 &&
          (p.hp <= 2 || p.reloadTimer > 0.25 || state.specialty === 'evader'));
      const playerIntrudingFire =
        priorityOpp !== null &&
        ownBf !== undefined &&
        Math.hypot(priorityOpp.x - ownBf.x, priorityOpp.y - ownBf.y) < prof.fireThreatR;
      const playerPressingSelf = nearestOpp !== null && nearestOppD < prof.selfThreatR;
      const shouldAvoidOpp =
        nearestOpp !== null &&
        (state.specialty === 'evader'
          ? nearestOppD < 340
          : (p.hp <= 1 || (secWeapon === 'starter' && p.hp <= 2)) && nearestOppD < 260);

      const tryEnterChopTree = (candidate: Obstacle | null): boolean => {
        if (!candidate || state.chopCooldownTimer > 0) return false;
        state.chopCooldownTimer = 5.0 + Math.random() * 4.5;
        // Bots chop trees occasionally (4/10 chance) to feed campfires
        if (Math.random() < 0.4) {
          state.targetTree = candidate;
          setBotMode('chop_tree');
          state.modeTimer = Math.max(state.modeTimer, 5.5);
          return true;
        }
        return false;
      };

      const battleTreeValid =
        state.mode === 'chop_tree' &&
        state.targetTree !== null &&
        state.targetTree.kind === 'pine' &&
        this.obstacles.includes(state.targetTree);

      if (fireOut && state.specialty !== 'hunter') {
        if (totalCarriedFuel <= 0 && !wantedFuel) {
          const tree = this.findBestChoppablePineForBot(p.x, p.y, homeFireX, homeFireY);
          if (!battleTreeValid && !tryEnterChopTree(tree)) {
            setBotMode('tend_fire');
          }
        } else {
          setBotMode('tend_fire');
        }
      } else if (urgentZombieDanger) {
        state.targetTree = null;
        setBotMode('evade_zombie');
      } else if (p.carriedTrunks > 0 && ownBf) {
        state.targetTree = null;
        setBotMode('tend_fire');
      } else if (playerIntrudingFire && state.specialty !== 'evader' && p.hp > 1) {
        state.targetTree = null;
        setBotMode('attack_player');
      } else if (battleTreeValid && !playerPressingSelf && p.carriedTrunks === 0) {
        // Keep chopping chosen tree until it falls or danger interrupts
      } else if (state.modeTimer <= 0) {
        state.targetTree = null;
        const chopCandidate =
          totalCarriedFuel < 2 && ownBf && (fireLow || Math.random() < 0.45)
            ? this.findBestChoppablePineForBot(p.x, p.y, ownBf.x, ownBf.y)
            : null;
        // Choose next behavior state based on specialty & world context (prevents endless non-stop gunfights!)
        const roll2 = Math.random();
        if (state.specialty === 'scavenger') {
          if (fireLow && (totalCarriedFuel > 0 || wantedFuel)) setBotMode('tend_fire');
          else if (chopCandidate && fireLow && tryEnterChopTree(chopCandidate)) { /* entered chop_tree */ }
          else if (wantedHeart || (wantedFuel && roll2 < 0.72)) setBotMode('collect');
          else if ((wantedWeapon || nearestBarrel) && roll2 < 0.85) setBotMode('seek_weapon');
          else if (shouldAvoidOpp || (nearestOpp && nearestOppD < 250)) setBotMode('avoid_player');
          else if (closestZombie && closestZombieD < 180) setBotMode('clear_zombie');
          else if (chopCandidate && tryEnterChopTree(chopCandidate)) { /* entered chop_tree */ }
          else setBotMode('patrol');
        } else if (state.specialty === 'evader') {
          if (closestZombie && closestZombieD < 150) setBotMode('evade_zombie');
          else if (nearestOpp && nearestOppD < 320) setBotMode('avoid_player');
          else if (fireLow && (totalCarriedFuel > 0 || wantedFuel)) setBotMode('tend_fire');
          else if (wantedHeart || wantedFuel) setBotMode('collect');
          else if (chopCandidate && tryEnterChopTree(chopCandidate)) { /* entered chop_tree */ }
          else if (wantedWeapon) setBotMode('seek_weapon');
          else setBotMode('patrol');
        } else if (state.specialty === 'hunter') {
          if (fireOut && totalCarriedFuel > 0 && roll2 < 0.5) setBotMode('tend_fire');
          else if (wantedWeapon && secWeapon === 'starter' && wantedWeaponD < 200)
            setBotMode('seek_weapon');
          else if (priorityOpp && (playerPressingSelf || roll2 < 0.75)) setBotMode('attack_player');
          else if (closestZombie && closestZombieD < 240) setBotMode('clear_zombie');
          else if (wantedHeart || wantedFuel) setBotMode('collect');
          else setBotMode('patrol');
        } else {
          // 'defender' or 'balanced' (medium/hard/extreme)
          if (ownBf && fireLow && (totalCarriedFuel > 0 || (wantedFuel && wantedFuelD < 340))) {
            setBotMode('tend_fire');
          } else if (ownBf && fireLow && chopCandidate && tryEnterChopTree(chopCandidate)) {
            /* entered chop_tree */
          } else if (wantedHeart && (p.hp <= 2 || wantedHeartD < 210)) {
            setBotMode('collect');
          } else if (shouldAvoidOpp) {
            setBotMode('avoid_player');
          } else if (
            (wantedWeapon && (secWeapon === 'starter' || wantedWeaponD < 220)) ||
            (nearestBarrel && secWeapon === 'starter' && nearestBarrelD < 320)
          ) {
            setBotMode('seek_weapon');
          } else if (
            priorityOpp &&
            (playerIntrudingFire ||
              playerPressingSelf ||
              (diff === 'extreme' && roll2 < 0.65) ||
              (diff === 'hard' && roll2 < 0.5) ||
              roll2 < 0.35)
          ) {
            setBotMode('attack_player');
          } else if (
            fireThreatZombie &&
            (fireThreatZombieScore < 220 || (closestZombie && closestZombieD < 190))
          ) {
            setBotMode('clear_zombie');
          } else if (wantedFuel && (totalCarriedFuel < 3 || roll2 < 0.55)) {
            setBotMode('collect');
          } else if (chopCandidate && tryEnterChopTree(chopCandidate)) {
            /* entered chop_tree */
          } else if (nearestOpp && nearestOppD < 280 && roll2 < 0.45) {
            setBotMode('avoid_player');
          } else {
            setBotMode('patrol');
          }
        }
      }

      // Execute chosen state
      if (state.mode === 'chop_tree' && state.targetTree && state.targetTree.kind === 'pine') {
        const treeD = Math.hypot(state.targetTree.x - p.x, state.targetTree.y - p.y);
        suppressCombatShots = !closestZombie || closestZombieD > 95;
        if (treeD <= 49) {
          holdStillAtFire = true;
          wantAction = true;
        } else {
          moveToX = state.targetTree.x;
          moveToY = state.targetTree.y;
        }
      } else if (state.mode === 'tend_fire' && ownBf) {
        suppressCombatShots =
          p.carriedTrunks > 0 ||
          (state.specialty !== 'hunter' && (!closestZombie || closestZombieD > 105));
        if (fireOut) {
          if (totalCarriedFuel > 0 || p.pocketEmbers > 0) {
            moveToX = ownBf.x;
            moveToY = ownBf.y;
            if (
              p.pocketEmbers > 0 &&
              state.emberCooldownTimer <= 0 &&
              Math.hypot(p.x - ownBf.x, p.y - ownBf.y) <= 64
            ) {
              useEmber = true;
            }
          } else if (Math.hypot(p.x - ownBf.x, p.y - ownBf.y) <= 52 && p.torchActive) {
            holdStillAtFire = true;
          } else if (wantedFuel && wantedFuelD < Math.hypot(p.x - ownBf.x, p.y - ownBf.y) + 120) {
            moveToX = wantedFuel.x;
            moveToY = wantedFuel.y;
          } else {
            moveToX = ownBf.x;
            moveToY = ownBf.y;
          }
        } else if (totalCarriedFuel > 0) {
          moveToX = ownBf.x;
          moveToY = ownBf.y;
        } else if (wantedFuel) {
          moveToX = wantedFuel.x;
          moveToY = wantedFuel.y;
        } else {
          moveToX = ownBf.x + Math.cos(state.wanderAngle) * 110;
          moveToY = ownBf.y + Math.sin(state.wanderAngle) * 110;
        }
      } else if (state.mode === 'collect') {
        suppressCombatShots = !closestZombie || closestZombieD > 110;
        const targetIt =
          wantedHeart && (p.hp <= 2 || wantedHeartD <= wantedFuelD + 60)
            ? wantedHeart
            : (wantedFuel ?? wantedHeart);
        if (targetIt) {
          moveToX = targetIt.x;
          moveToY = targetIt.y;
        } else if (ownBf && totalCarriedFuel > 0) {
          moveToX = ownBf.x;
          moveToY = ownBf.y;
        } else if (ownBf) {
          moveToX = ownBf.x + Math.cos(state.wanderAngle) * 150;
          moveToY = ownBf.y + Math.sin(state.wanderAngle) * 150;
        }
      } else if (state.mode === 'seek_weapon') {
        if (wantedWeapon) {
          suppressCombatShots = !closestZombie || closestZombieD > 105;
          moveToX = wantedWeapon.x;
          moveToY = wantedWeapon.y;
        } else if (nearestBarrel) {
          if (nearestBarrelD > 105) {
            moveToX = nearestBarrel.x;
            moveToY = nearestBarrel.y;
          } else if (ownBf) {
            moveToX = p.x + Math.cos(state.wanderAngle) * 70;
            moveToY = p.y + Math.sin(state.wanderAngle) * 70;
          }
          shootTarget = { x: nearestBarrel.x, y: nearestBarrel.y, vx: 0, vy: 0 };
        } else if (wantedFuel) {
          moveToX = wantedFuel.x;
          moveToY = wantedFuel.y;
        }
      } else if (state.mode === 'evade_zombie') {
        // Kite away from closest zombie toward safe/home light or fuel
        if (closestZombie) {
          const dx = p.x - closestZombie.x;
          const dy = p.y - closestZombie.y;
          const d = closestZombieD || 1;
          const homeBiasX = ownBf ? (ownBf.x - p.x) * 0.002 : 0;
          const homeBiasY = ownBf ? (ownBf.y - p.y) * 0.002 : 0;
          moveToX = p.x + (dx / d) * 160 + homeBiasX * 90;
          moveToY = p.y + (dy / d) * 160 + homeBiasY * 90;
          if (diff === 'hard' || diff === 'extreme') {
            shootTarget = {
              x: closestZombie.x,
              y: closestZombie.y - 12,
              vx: closestZombie.vx,
              vy: closestZombie.vy,
            };
            shootTargetIsZombie = true;
          } else {
            suppressCombatShots = true;
          }
        }
      } else if (state.mode === 'avoid_player') {
        suppressCombatShots = state.specialty === 'evader' || !closestZombie || closestZombieD > 105;
        if (nearestOpp) {
          const dx = p.x - nearestOpp.x;
          const dy = p.y - nearestOpp.y;
          const d = nearestOppD || 1;
          // Retreat or flank away toward useful fuel/heart if available
          if (wantedHeart && Math.hypot(wantedHeart.x - nearestOpp.x, wantedHeart.y - nearestOpp.y) > d * 0.75) {
            moveToX = wantedHeart.x;
            moveToY = wantedHeart.y;
          } else if (wantedFuel && Math.hypot(wantedFuel.x - nearestOpp.x, wantedFuel.y - nearestOpp.y) > d * 0.8) {
            moveToX = wantedFuel.x;
            moveToY = wantedFuel.y;
          } else {
            const side = p.id % 2 === 0 ? 1 : -1;
            moveToX = p.x + (dx / d) * 150 + (-dy / d) * 85 * side;
            moveToY = p.y + (dy / d) * 150 + (dx / d) * 85 * side;
          }
        }
      } else if (state.mode === 'clear_zombie') {
        const zTarget = fireThreatZombie ?? closestZombie;
        if (zTarget) {
          const dx = zTarget.x - p.x;
          const dy = zTarget.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < desiredRange - 25) {
            moveToX = p.x - (dx / d) * 130;
            moveToY = p.y - (dy / d) * 130;
          } else if (d > desiredRange + 65) {
            moveToX = zTarget.x;
            moveToY = zTarget.y;
          } else {
            const dirSign = (Math.floor(this.time * 0.65) + p.id) % 2 === 0 ? 1 : -1;
            moveToX = p.x + (-dy / d) * 100 * dirSign;
            moveToY = p.y + (dx / d) * 100 * dirSign;
          }
          shootTarget = {
            x: zTarget.x,
            y: zTarget.y - 12,
            vx: zTarget.vx,
            vy: zTarget.vy,
          };
          shootTargetIsZombie = true;
        }
      } else if (state.mode === 'attack_player' && priorityOpp) {
        const dx = priorityOpp.x - p.x;
        const dy = priorityOpp.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > desiredRange + 40) {
          moveToX = priorityOpp.x;
          moveToY = priorityOpp.y;
        } else if (d < desiredRange - 35) {
          moveToX = p.x - (dx / d) * 140;
          moveToY = p.y - (dy / d) * 140;
        } else {
          const dirSign = (Math.floor(this.time * 0.7) + p.id) % 2 === 0 ? 1 : -1;
          moveToX = p.x + (-dy / d) * 115 * dirSign;
          moveToY = p.y + (dx / d) * 115 * dirSign;
        }
        shootTarget = {
          x: priorityOpp.x,
          y: priorityOpp.y - 12,
          vx: priorityOpp.vx,
          vy: priorityOpp.vy,
        };
      } else if (ownBf) {
        suppressCombatShots = !closestZombie || closestZombieD > 160;
        moveToX = ownBf.x + Math.cos(state.wanderAngle) * 135;
        moveToY = ownBf.y + Math.sin(state.wanderAngle) * 135;
      }

      // Defensive close-range self-protection if a zombie or enemy jumps right onto the bot
      if (!shootTarget && !suppressCombatShots) {
        if (closestZombie && closestZombieD < 150) {
          shootTarget = {
            x: closestZombie.x,
            y: closestZombie.y - 12,
            vx: closestZombie.vx,
            vy: closestZombie.vy,
          };
          shootTargetIsZombie = true;
        } else if (
          priorityOpp &&
          Math.hypot(priorityOpp.x - p.x, priorityOpp.y - p.y) < 165 &&
          state.mode !== 'avoid_player'
        ) {
          shootTarget = {
            x: priorityOpp.x,
            y: priorityOpp.y - 12,
            vx: priorityOpp.vx,
            vy: priorityOpp.vy,
          };
        }
      }

      if (closestZombie && closestZombieD < 46 && (p.torchActive || isMeleeSecondary)) {
        wantAction = true;
      }
    } else {
      // CO-OP AI: state-machine alternating between rescue, tending fire/statues, gathering drops, kiting & clearing zombies
      const fireX = homeFireX;
      const fireY = homeFireY;
      const needsFuel =
        this.cityStatues.length > 0
          ? this.cityStatues.some(
              (st) => !st.destroyed && (!st.lit || (st.lightFuel ?? 100) < prof.fireFeedThresh)
            )
          : this.fireFuel < prof.fireFeedThresh;
      const fireOut = this.fireFuel <= 0 && !this.isCityScenario();

      const downedAlly =
        diff !== 'easy'
          ? (this.players.find(
              (pl) =>
                pl.id !== p.id &&
                pl.downed &&
                !pl.eliminated &&
                pl.carriedByPlayerId === null &&
                (diff !== 'medium' || Math.hypot(pl.x - p.x, pl.y - p.y) <= 290)
            ) ?? null)
          : null;

      let bestItem: DropItem | null = null;
      let bestItemScore = -Infinity;
      for (const it of this.items) {
        if (!this.canPlayerCarryKind(p, it.kind)) continue;
        const d = Math.hypot(it.x - p.x, it.y - p.y);
        if (d > prof.pickupRadius) continue;
        let priority = 100;
        if (it.kind === 'heart') priority = p.hp <= 2 ? 320 : 180;
        else if (it.kind === 'ember') priority = 230;
        else if (it.kind === 'trunk' || it.kind === 'charcoal' || it.kind === 'moto_part') {
          priority = needsFuel || fireOut ? 220 : 110;
        } else {
          priority = needsFuel || fireOut ? 170 : 90;
        }
        const score = priority - d * 0.45;
        if (score > bestItemScore) {
          bestItemScore = score;
          bestItem = it;
        }
      }

      const urgentCoopZombieDanger =
        closeZombies >= (diff === 'easy' || diff === 'medium' ? 4 : 3) ||
        (closestZombie !== null && closestZombieD < 58 && (p.hp <= 1 || p.reloadTimer > 0.3));

      let depositFireX = fireX;
      let depositFireY = fireY;
      if (this.cityStatues.length > 0) {
        let bestLit: CityStatueState | null = null;
        let bestLitScore = Infinity;
        for (const st of this.cityStatues) {
          if (st.destroyed || !st.lit) continue;
          const d = Math.hypot(st.x - p.x, st.y - p.y);
          const fuelPenalty = (st.lightFuel ?? 100) >= 96 ? 450 : 0;
          if (d + fuelPenalty < bestLitScore) {
            bestLitScore = d + fuelPenalty;
            bestLit = st;
          }
        }
        if (bestLit) {
          depositFireX = bestLit.x;
          depositFireY = bestLit.y;
        }
      } else if (this.fireFuel >= 90 && this.matchWoodpiles.length > 0) {
        let bestWp: { x: number; y: number } | null = null;
        let bestWpD = Infinity;
        for (const wp of this.matchWoodpiles) {
          if (wp.fuel >= WOODPILE_MAX) continue;
          const d = Math.hypot(wp.x - p.x, wp.y - p.y);
          if (d < bestWpD) {
            bestWpD = d;
            bestWp = wp;
          }
        }
        if (bestWp) {
          depositFireX = bestWp.x;
          depositFireY = bestWp.y;
        }
      }

      const coopTreeValid =
        state.mode === 'chop_tree' &&
        state.targetTree !== null &&
        state.targetTree.kind === 'pine' &&
        this.obstacles.includes(state.targetTree);

      const tryCoopChopTree = (): boolean => {
        if (state.chopCooldownTimer > 0 || totalCarriedFuel >= 2) return false;
        const tree = this.findBestChoppablePineForBot(p.x, p.y, fireX, fireY);
        if (!tree) return false;
        state.chopCooldownTimer = 5.0 + Math.random() * 4.5;
        // Occasional tree chopping (4/10 chance) to feed campfires
        if (Math.random() < 0.4) {
          state.targetTree = tree;
          setBotMode('chop_tree');
          state.modeTimer = Math.max(state.modeTimer, 5.5);
          return true;
        }
        return false;
      };

      if (p.carryingPlayerId !== null || (fireOut && (totalCarriedFuel > 0 || p.pocketEmbers > 0))) {
        state.targetTree = null;
        setBotMode('tend_fire');
      } else if (urgentCoopZombieDanger) {
        state.targetTree = null;
        setBotMode('evade_zombie');
      } else if (p.carriedTrunks > 0) {
        state.targetTree = null;
        if (downedAlly && Math.hypot(downedAlly.x - p.x, downedAlly.y - p.y) <= 130) {
          setBotMode('rescue_ally');
        } else {
          setBotMode('tend_fire');
        }
      } else if (coopTreeValid && (!downedAlly || Math.hypot(downedAlly.x - p.x, downedAlly.y - p.y) > 150)) {
        // Continue chopping the selected pine until it drops fuel
      } else if (state.modeTimer <= 0) {
        state.targetTree = null;
        if (downedAlly) setBotMode('rescue_ally');
        else if ((needsFuel || fireOut) && totalCarriedFuel > 0 && state.specialty !== 'hunter')
          setBotMode('tend_fire');
        else if ((needsFuel || fireOut) && !bestItem && tryCoopChopTree()) {
          /* entered chop_tree */
        } else if (
          bestItem &&
          (state.specialty === 'scavenger' || !closestZombie || closestZombieD > 110)
        )
          setBotMode('collect');
        else if (
          fireThreatZombie &&
          (fireThreatZombieScore < 280 || (closestZombie && closestZombieD < 340))
        )
          setBotMode('clear_zombie');
        else if (bestItem) setBotMode('collect');
        else if (needsFuel && tryCoopChopTree()) {
          /* entered chop_tree */
        } else setBotMode('patrol');
      }

      if (p.carryingPlayerId !== null) {
        moveToX = fireX;
        moveToY = fireY;
      } else if (state.mode === 'chop_tree' && state.targetTree && state.targetTree.kind === 'pine') {
        const treeD = Math.hypot(state.targetTree.x - p.x, state.targetTree.y - p.y);
        suppressCombatShots = !closestZombie || closestZombieD > 95;
        if (treeD <= 49) {
          holdStillAtFire = true;
          wantAction = true;
        } else {
          moveToX = state.targetTree.x;
          moveToY = state.targetTree.y;
        }
      } else if (state.mode === 'rescue_ally' && downedAlly) {
        suppressCombatShots = !closestZombie || closestZombieD > 100;
        moveToX = downedAlly.x;
        moveToY = downedAlly.y;
      } else if (state.mode === 'tend_fire') {
        suppressCombatShots =
          p.carriedTrunks > 0 || !closestZombie || closestZombieD > 100;
        if (fireOut && (totalCarriedFuel > 0 || p.pocketEmbers > 0)) {
          moveToX = depositFireX;
          moveToY = depositFireY;
          if (
            p.pocketEmbers > 0 &&
            state.emberCooldownTimer <= 0 &&
            Math.hypot(p.x - depositFireX, p.y - depositFireY) <= 60
          ) {
            useEmber = true;
          }
        } else if (fireOut && p.torchActive && Math.hypot(p.x - fireX, p.y - fireY) <= 52) {
          holdStillAtFire = true;
        } else if (totalCarriedFuel > 0) {
          moveToX = depositFireX;
          moveToY = depositFireY;
        } else if (bestItem) {
          moveToX = bestItem.x;
          moveToY = bestItem.y;
        } else {
          moveToX = fireX + Math.cos(state.wanderAngle) * 105;
          moveToY = fireY + Math.sin(state.wanderAngle) * 105;
        }
      } else if (state.mode === 'collect' && bestItem) {
        suppressCombatShots = !closestZombie || closestZombieD > 115;
        moveToX = bestItem.x;
        moveToY = bestItem.y;
      } else if (state.mode === 'evade_zombie' && closestZombie) {
        const dx = p.x - closestZombie.x;
        const dy = p.y - closestZombie.y;
        const d = closestZombieD || 1;
        moveToX = p.x + (dx / d) * 145;
        moveToY = p.y + (dy / d) * 145;
        if (diff === 'hard' || diff === 'extreme') {
          shootTarget = {
            x: closestZombie.x,
            y: closestZombie.y - 12,
            vx: closestZombie.vx,
            vy: closestZombie.vy,
          };
          shootTargetIsZombie = true;
        } else {
          suppressCombatShots = true;
        }
      } else if (fireThreatZombie ?? closestZombie) {
        const zT = (fireThreatZombie ?? closestZombie)!;
        const dx = zT.x - p.x;
        const dy = zT.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < desiredRange - 26) {
          moveToX = p.x - (dx / d) * 120;
          moveToY = p.y - (dy / d) * 120;
        } else if (d > desiredRange + 65) {
          moveToX = zT.x;
          moveToY = zT.y;
        } else {
          const dirSign = (Math.floor(this.time * 0.6) + p.id) % 2 === 0 ? 1 : -1;
          moveToX = p.x + (-dy / d) * 90 * dirSign;
          moveToY = p.y + (dx / d) * 90 * dirSign;
        }
        shootTarget = { x: zT.x, y: zT.y - 12, vx: zT.vx, vy: zT.vy };
        shootTargetIsZombie = true;
      } else {
        suppressCombatShots = true;
        moveToX = fireX + Math.cos(state.wanderAngle) * 105;
        moveToY = fireY + Math.sin(state.wanderAngle) * 105;
      }

      if (!shootTarget && !suppressCombatShots && closestZombie && closestZombieD <= 175) {
        shootTarget = {
          x: closestZombie.x,
          y: closestZombie.y - 12,
          vx: closestZombie.vx,
          vy: closestZombie.vy,
        };
        shootTargetIsZombie = true;
      }
      if (closestZombie && closestZombieD < 48 && (p.torchActive || p.reloadTimer > 0)) {
        wantAction = true;
      }
    }

    if (state.reactionTimer <= 0) {
      state.reactionTimer = prof.reactInterval;

      if (holdStillAtFire) {
        state.cachedMoveX = 0;
        state.cachedMoveY = 0;
      } else {
        let mx = avoidX;
        let my = avoidY;
        if (moveToX !== null && moveToY !== null) {
          const dx = moveToX - p.x;
          const dy = moveToY - p.y;
          const d = Math.hypot(dx, dy);
          if (d > 14) {
            const paceFactor = state.decisionCooldown > 0 && p.carriedTrunks <= 0 ? 0.35 : 1.0;
            mx += (dx / d) * paceFactor;
            my += (dy / d) * paceFactor;
          }
        }
        const mag = Math.hypot(mx, my);
        state.cachedMoveX = mag > 0.15 ? mx / mag : 0;
        state.cachedMoveY = mag > 0.15 ? my / mag : 0;
      }

      if (shootTarget && state.shootPauseTimer <= 0 && state.decisionCooldown <= 0) {
        const dist = Math.hypot(shootTarget.x - p.x, shootTarget.y - (p.y - 14));
        const projSpeed = 520;
        const effectiveLead = shootTargetIsZombie ? prof.leadFactor * 0.55 : prof.leadFactor;
        const effectiveJitter = shootTargetIsZombie ? prof.aimJitter + 0.11 : prof.aimJitter;
        const effectiveFireDuty = shootTargetIsZombie ? prof.fireDuty * 0.78 : prof.fireDuty;
        const tLead = (dist / projSpeed) * effectiveLead;
        const predX = shootTarget.x + shootTarget.vx * tLead;
        const predY = shootTarget.y + shootTarget.vy * tLead;
        const baseAng = Math.atan2(predY - (p.y - 14), predX - p.x);
        state.cachedAimAngle = baseAng + (Math.random() - 0.5) * 2 * effectiveJitter;
        state.cachedShoot =
          dist <= (isMeleeSecondary ? 64 : 430) && Math.random() < effectiveFireDuty;
      } else {
        state.cachedAimAngle =
          Math.hypot(state.cachedMoveX, state.cachedMoveY) > 0.1
            ? Math.atan2(state.cachedMoveY, state.cachedMoveX)
            : p.aimAngle;
        state.cachedShoot = false;
      }
      state.cachedAction = wantAction;
    }

    return {
      moveX: state.cachedMoveX,
      moveY: state.cachedMoveY,
      aimAngle: state.cachedAimAngle,
      wantShoot: state.cachedShoot,
      wantAction: state.cachedAction,
      useEmber,
    };
  }

  private updatePlayers(dt: number) {
    if (this.isAutoClickCheatActive()) {
      this.autoClickPulse = !this.autoClickPulse;
    } else if (this.autoClickPulse) {
      this.autoClickPulse = false;
    }
    const isCoop = this.isCoopSession();
    const baseSpeed = PLAYER_BASE_SPEED_DESIGN_PX * ARENA_RENDER_SCALE;
    const margin = 36;
    const cx = this.editorCampfire.x;
    const cy = this.editorCampfire.y;

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (!p.alive) continue;
      if (this.isDlc2PlayerBoarded(p.id)) {
        p.vx = 0;
        p.vy = 0;
        p.invulnTimer = Math.max(p.invulnTimer, 0.25);
        continue;
      }

      const keysCfg = this.settings.playerKeys[i];
      if (!keysCfg) continue;

      if (p.torchAttackCooldown > 0) p.torchAttackCooldown = Math.max(0, p.torchAttackCooldown - dt);
      if (p.torchSwingTimer > 0) p.torchSwingTimer = Math.max(0, p.torchSwingTimer - dt);
      if (p.meleeHitCooldown > 0) p.meleeHitCooldown = Math.max(0, p.meleeHitCooldown - dt);
      if (p.woodpileCooldown > 0) p.woodpileCooldown = Math.max(0, p.woodpileCooldown - dt);
      if ((p.rattleTimer ?? 0) > 0) p.rattleTimer = Math.max(0, (p.rattleTimer ?? 0) - dt);
      if (this.isExtraCheatActive('brasa') && !p.isBot) {
        p.pocketEmbers = Math.max(p.pocketEmbers, 1);
      }
      if (this.isExtraCheatActive('metralha') && !p.isBot) {
        p.reloadTimer = 0;
        p.reloadDuration = 0;
        p.meleeHitCooldown = Math.min(p.meleeHitCooldown, 0.06);
        p.chainsawOverheatTimer = 0;
        p.chainsawHeatTimer = 0;
      } else if (p.reloadTimer > 0) {
        p.reloadTimer = Math.max(0, p.reloadTimer - dt);
        if (p.reloadTimer === 0) soundEngine.playReloadReady();
      }
      if (p.recoilOffset > 0) p.recoilOffset = Math.max(0, p.recoilOffset - dt * 32);
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.axeSwingTimer > 0) p.axeSwingTimer = Math.max(0, p.axeSwingTimer - dt);
      if (p.spearThrustTimer > 0) p.spearThrustTimer = Math.max(0, p.spearThrustTimer - dt);
      if (p.panSwingTimer > 0) p.panSwingTimer = Math.max(0, p.panSwingTimer - dt);
      p.chainsawActive = false;

      if (p.chainsawOverheatTimer > 0) {
        p.chainsawOverheatTimer = Math.max(0, p.chainsawOverheatTimer - dt);
        if (p.chainsawOverheatTimer === 0) {
          soundEngine.playReloadReady();
        }
        if (Math.random() < dt * 8) {
          this.particles.push({
            x: p.x + (Math.random() - 0.5) * 10,
            y: p.y - 16,
            z: 6,
            vx: (Math.random() - 0.5) * 26,
            vy: -18 - Math.random() * 14,
            vz: 22 + Math.random() * 16,
            color: '#c4cad4',
            size: 3,
            life: 0.35,
            maxLife: 0.35,
            kind: 'smoke',
          });
        }
      }

      if (p.panSwingTimer > 0.04 && p.stunTimer <= 0 && !p.downed) {
        const deflected = this.tryDeflectAcidSpitsInArc(p, 52);
        if (deflected > 0) {
          soundEngine.playPanClang();
          this.spawnFloatingText(p.x, p.y - 32, tx('DEVOLVIDO!', 'DEFLECTED!'), '#ffe066');
          const slotIdx = this.players.indexOf(p);
          if (slotIdx >= 0) this.rumblePlayerSlot(slotIdx, 75, 0.35, 0.2);
        }
      }

      p.knockVx *= Math.pow(0.01, dt);
      p.knockVy *= Math.pow(0.01, dt);

      if (p.stunTimer > 0) {
        p.stunTimer = Math.max(0, p.stunTimer - dt);
        p.vx = 0;
        p.vy = 0;
        p.x = Math.max(margin, Math.min(this.width - margin, p.x + p.knockVx * dt));
        p.y = Math.max(margin + 8, Math.min(this.height - margin, p.y + p.knockVy * dt));
        this.resolveSolidCollisions(p, 10, true);
        p.sacrificeProgress = 0;
        p.rekindleProgress = 0;
        p.weaponChargeTimer = 0;
        p.nailgunBurstRemaining = 0;
        p.chainsawHeatTimer = Math.max(0, p.chainsawHeatTimer - dt * 2.2);
        continue;
      }

      if (p.nailgunBurstRemaining > 0) {
        if (p.secondaryWeapon !== 'nailgun' || p.carriedTrunks > 0 || p.carryingPlayerId !== null) {
          p.nailgunBurstRemaining = 0;
        } else {
          p.nailgunBurstTick -= dt;
          while (p.nailgunBurstTick <= 0 && p.nailgunBurstRemaining > 0) {
            p.nailgunBurstRemaining -= 1;
            p.nailgunBurstTick += 0.08;
            this.spawnNailProjectile(p);
          }
        }
      }

      const cutsceneLocked = this.isCutsceneInputLocked();
      const isBot = Boolean(p.isBot && this.lanRole !== 'client');
      const botCtrl = !cutsceneLocked && isBot ? this.computeBotInput(p, dt) : null;
      if (botCtrl) {
        if (botCtrl.useEmber && p.pocketEmbers > 0) {
          this.activatePocketEmber(p);
        }
      }
      const isRemoteLanGuest = !isBot && this.lanRole === 'host' && i > 0;
      const remoteEntry = isRemoteLanGuest ? this.lanRemoteInputs.get(p.id) : undefined;
      const remoteInputStale = Boolean(
        isRemoteLanGuest && remoteEntry && performance.now() - remoteEntry.receivedAtMs > 450
      );
      const remoteFrame = isRemoteLanGuest ? remoteEntry?.frame : undefined;
      const allowKeyboard = !cutsceneLocked && !isBot && !isRemoteLanGuest;
      const gpState = !cutsceneLocked && !isBot && !isRemoteLanGuest ? this.activeGamepadStates[i] : null;
      const gpBind = this.settings.gamepadBindings[i] ?? this.settings.gamepadBindings[0];

      let ix = cutsceneLocked
        ? 0
        : botCtrl
          ? botCtrl.moveX
          : isRemoteLanGuest
            ? (remoteInputStale ? 0 : (remoteFrame?.moveX ?? 0))
            : i === 0
              ? this.virtualMoveX
              : 0;
      let iy = cutsceneLocked
        ? 0
        : botCtrl
          ? botCtrl.moveY
          : isRemoteLanGuest
            ? (remoteInputStale ? 0 : (remoteFrame?.moveY ?? 0))
            : i === 0
              ? this.virtualMoveY
              : 0;

      if (allowKeyboard) {
        if (this.keys.has(keysCfg.up)) iy -= 1;
        if (this.keys.has(keysCfg.down)) iy += 1;
        if (this.keys.has(keysCfg.left)) ix -= 1;
        if (this.keys.has(keysCfg.right)) ix += 1;

        if (i === 0) {
          const otherLocalHumanUsesArrows =
            this.lanRole !== 'host' &&
            this.players.some((pl, idx) => {
              if (idx === 0 || pl.isBot || this.activeGamepadStates[idx]) return false;
              const otherKeys = this.settings.playerKeys[idx];
              if (!otherKeys) return false;
              return Object.values(otherKeys).some(
                (code) =>
                  code === 'ArrowUp' ||
                  code === 'ArrowDown' ||
                  code === 'ArrowLeft' ||
                  code === 'ArrowRight'
              );
            });
          if (!otherLocalHumanUsesArrows) {
            const boundSet = new Set(Object.values(keysCfg));
            if (!boundSet.has('ArrowUp') && this.keys.has('ArrowUp')) iy -= 1;
            if (!boundSet.has('ArrowDown') && this.keys.has('ArrowDown')) iy += 1;
            if (!boundSet.has('ArrowLeft') && this.keys.has('ArrowLeft')) ix -= 1;
            if (!boundSet.has('ArrowRight') && this.keys.has('ArrowRight')) ix += 1;
          }
        }
      }

      if (gpState) {
        ix += gpState.moveX;
        iy += gpState.moveY;
      }

      const inputMag = Math.hypot(ix, iy);
      if (inputMag > 1) {
        ix /= inputMag;
        iy /= inputMag;
      }

      const isCarryingHeavy = p.carriedTrunks > 0 || p.carryingPlayerId !== null;
      const carryFactor =
        p.carriedTrunks > 0
          ? TRUNK_SPEED_PENALTY
          : p.carryingPlayerId !== null
            ? RESCUE_CARRY_SPEED_FACTOR
            : 1.0;
      const customSpeedMult =
        this.activeMatchMode === 'custom' ? this.activeSandboxRules.playerSpeedMultiplier : 1.0;
      const rootFactor = !this.isDlc1Active()
        ? 1.0
        : (p.rootedTimer ?? 0) > 0
          ? 0
          : (p.rootMeter ?? 0) > 5
            ? Math.max(0.32, 1 - (((p.rootMeter ?? 0) - 5) / 95) * 0.68)
            : 1.0;
      const jessicaSpeedMult = p.colorId === 'jessica' ? 1.16 : 1.0;
      const turboCheatMult = this.isExtraCheatActive('turbo') && !p.isBot ? 1.6 : 1.0;
      const speed = baseSpeed * carryFactor * customSpeedMult * rootFactor * jessicaSpeedMult * turboCheatMult;
      const onSnow = this.isPointOnCitySnow(p.x, p.y);
      if (onSnow) {
        const targetVx = ix * speed * 1.12;
        const targetVy = iy * speed * 1.12;
        const isMovingInput = Math.abs(ix) > 0.05 || Math.abs(iy) > 0.05;
        const grip = Math.min(1, dt * (isMovingInput ? 3.2 : 1.75));
        p.vx += (targetVx - p.vx) * grip;
        p.vy += (targetVy - p.vy) * grip;
        if (Math.hypot(p.vx, p.vy) > 45 && Math.random() < dt * 11) {
          this.particles.push({
            x: p.x + (Math.random() - 0.5) * 10,
            y: p.y + 1,
            z: 1,
            vx: -p.vx * 0.14 + (Math.random() - 0.5) * 20,
            vy: -p.vy * 0.14 + (Math.random() - 0.5) * 16,
            vz: 12 + Math.random() * 14,
            color: '#e6f3ff',
            size: 2,
            life: 0.24,
            maxLife: 0.24,
            kind: 'smoke',
          });
        }
      } else {
        p.vx = ix * speed;
        p.vy = iy * speed;
      }

      if (Math.abs(ix) > 0.05 || Math.abs(iy) > 0.05) {
        p.walkPhase += dt * (isCarryingHeavy ? 10 : 14);
        p.lastMoveAngle = Math.atan2(iy, ix);
      } else if (
        Math.hypot(p.x - cx, p.y - cy) <= 88 &&
        p.carriedBranches === 0 &&
        p.carriedTrunks === 0 &&
        p.carriedMotoParts === 0 &&
        p.axeSwingTimer <= 0 &&
        p.torchSwingTimer <= 0 &&
        p.panSwingTimer <= 0
      ) {
        p.idleNearFireSeconds += dt;
      }

      p.x += (p.vx + p.knockVx) * dt;
      p.y += (p.vy + p.knockVy) * dt;

      if (this.isDlc1CabinInteriorPhase()) {
        p.x = Math.max(100, Math.min(860, p.x));
        p.y = Math.max(84, Math.min(456, p.y));
      } else {
        p.x = Math.max(margin, Math.min(this.width - margin, p.x));
        p.y = Math.max(margin + 8, Math.min(this.height - margin, p.y));
      }

      this.resolveSolidCollisions(p, 10, true);

      if (p.carryingPlayerId !== null) {
        const carried = this.players.find((pl) => pl.id === p.carryingPlayerId);
        if (carried && carried.downed && !carried.eliminated) {
          carried.x = p.x;
          carried.y = p.y;
        } else {
          p.carryingPlayerId = null;
        }
      }

      const otherPlayersNeedKeyboard =
        this.lanRole !== 'host' &&
        isCoop &&
        this.players.some(
          (pl, idx) =>
            idx !== i &&
            pl.alive &&
            !pl.isBot &&
            !this.activeGamepadStates[idx]
        );
      const lanMobileAutoForced = this.lanRole !== 'none' && this.lanHasMobilePlayer;
      const battleNearestForced =
        this.activeMatchMode === 'battle' &&
        (this.battleAimPolicy === 'nearest' || this.isTouchMode || lanMobileAutoForced);
      const battleManualForced =
        this.activeMatchMode === 'battle' && !battleNearestForced && this.battleAimPolicy === 'manual';
      const forceAutoNearest = battleNearestForced || this.isTouchMode || lanMobileAutoForced;
      const useMouseAim =
        !isBot &&
        !forceAutoNearest &&
        (this.settings.aimMode === 'mouse' || battleManualForced) &&
        i === 0 &&
        allowKeyboard &&
        (!isCoop || !otherPlayersNeedKeyboard || this.lanRole === 'host');
      if (botCtrl) {
        if (battleNearestForced) {
          const nearest = this.findNearestBattleTarget(p, SHOOT_MAX_RANGE);
          if (nearest) {
            p.aimAngle = Math.atan2(nearest.y - (p.y - 14), nearest.x - p.x);
          } else {
            p.aimAngle = botCtrl.aimAngle;
          }
        } else {
          p.aimAngle = botCtrl.aimAngle;
        }
      } else if (battleNearestForced) {
        const nearest = this.findNearestBattleTarget(p, SHOOT_MAX_RANGE);
        if (nearest) {
          p.aimAngle = Math.atan2(nearest.y - (p.y - 14), nearest.x - p.x);
        } else {
          p.aimAngle = p.lastMoveAngle;
        }
      } else if (isRemoteLanGuest) {
        if (!forceAutoNearest && remoteFrame?.hasExplicitAim) {
          p.aimAngle = remoteFrame.aimAngle;
        } else if (!forceAutoNearest && battleManualForced) {
          p.aimAngle = p.lastMoveAngle;
        } else {
          const nearest = this.findNearestZombieInRange(p.x, p.y - 12, SHOOT_MAX_RANGE);
          if (nearest) {
            p.aimAngle = Math.atan2(nearest.y - 12 - (p.y - 14), nearest.x - p.x);
          } else {
            p.aimAngle = p.lastMoveAngle;
          }
        }
      } else if (!forceAutoNearest && gpState && Math.hypot(gpState.aimX, gpState.aimY) > 0.15) {
        p.aimAngle = Math.atan2(gpState.aimY, gpState.aimX);
      } else if (useMouseAim) {
        const { width: viewW, height: viewH } = this.getActiveViewportSize();
        p.aimAngle = Math.atan2(
          (this.mouseY * viewH) / ARENA_HEIGHT + this.cameraY - (p.y - 14),
          (this.mouseX * viewW) / ARENA_WIDTH + this.cameraX - p.x
        );
      } else if (!forceAutoNearest && battleManualForced) {
        p.aimAngle = p.lastMoveAngle;
      } else {
        const nearest = this.findNearestZombieInRange(p.x, p.y - 12, SHOOT_MAX_RANGE);
        if (nearest) {
          p.aimAngle = Math.atan2(nearest.y - 12 - (p.y - 14), nearest.x - p.x);
        } else {
          p.aimAngle = p.lastMoveAngle;
        }
      }

      const gpActionDown = Boolean(gpState && gpBind && gpState.buttons[gpBind.action]);
      const wantAction = cutsceneLocked
        ? false
        : botCtrl
          ? botCtrl.wantAction
          : isRemoteLanGuest
            ? Boolean(!remoteInputStale && remoteFrame?.actionDown)
            : gpActionDown ||
              (allowKeyboard && useMouseAim && !this.isTouchMode
                ? this.rightMouseDown || this.keys.has(keysCfg.action)
                : (allowKeyboard && this.keys.has(keysCfg.action)) || (i === 0 && this.virtualActionDown));
      const wasAction = this.prevActionDown.get(p.id) ?? false;
      const actionJustPressed = wantAction && !wasAction;
      this.prevActionDown.set(p.id, wantAction);

      const nearestMatchLs =
        this.matchLightSources.length > 0 ? this.getNearestMatchLightSource(p.x, p.y) : null;
      const firePosX = nearestMatchLs ? nearestMatchLs.x : cx;
      const firePosY = nearestMatchLs ? nearestMatchLs.y : cy;
      const distFire = Math.hypot(p.x - firePosX, p.y - firePosY);

      const carriedDowned =
        p.carryingPlayerId !== null
          ? this.players.find((pl) => pl.id === p.carryingPlayerId && pl.downed && !pl.eliminated) ?? null
          : null;
      const nearbyDowned = !carriedDowned ? this.findNearestDownedTeammate(p) : null;
      const sacrificeTarget = carriedDowned ?? nearbyDowned;
      const nearFireForSacrifice =
        sacrificeTarget !== null &&
        (this.matchLightSources.length > 0 || !this.isCityScenario()) &&
        (distFire <= 68 || Math.hypot(sacrificeTarget.x - firePosX, sacrificeTarget.y - firePosY) <= 68);

      if (wantAction && sacrificeTarget && nearFireForSacrifice) {
        p.sacrificeProgress += dt;
        sacrificeTarget.sacrificeProgress = p.sacrificeProgress;
        if (Math.random() < dt * 9) {
          this.particles.push({
            x: firePosX + (Math.random() - 0.5) * 16,
            y: firePosY - 6,
            z: 4,
            vx: (Math.random() - 0.5) * 48,
            vy: (Math.random() - 0.5) * 36,
            vz: 40 + Math.random() * 28,
            color: '#47c8ff',
            size: 2,
            life: 0.3,
            maxLife: 0.3,
            kind: 'spark',
          });
        }
        if (p.sacrificeProgress >= SACRIFICE_HOLD_DURATION) {
          p.sacrificeProgress = 0;
          sacrificeTarget.sacrificeProgress = 0;
          this.sacrificePlayerToFire(p, sacrificeTarget, firePosX, firePosY);
        }
        continue;
      } else {
        p.sacrificeProgress = 0;
        if (sacrificeTarget) {
          sacrificeTarget.sacrificeProgress = 0;
        }
      }

      let didDlc3CarInteract = false;
      if (actionJustPressed) {
        if (p.carryingPlayerId !== null) {
          const carried = this.players.find((pl) => pl.id === p.carryingPlayerId);
          if (carried) {
            carried.carriedByPlayerId = null;
            carried.x = p.x;
            carried.y = p.y + 16;
          }
          p.carryingPlayerId = null;
          continue;
        } else if (p.carriedTrunks === 0 && nearbyDowned && !nearFireForSacrifice) {
          p.carryingPlayerId = nearbyDowned.id;
          nearbyDowned.carriedByPlayerId = p.id;
          nearbyDowned.reviveProgress = 0;
          soundEngine.playPickup(1);
          continue;
        } else if (this.isDlc3Active() && this.dlc3State && !isCarryingHeavy && !p.isBot) {
          const nearCar = this.getNearestLootableDlc3Car(p);
          if (nearCar) {
            this.lootDlc3Car(nearCar, p);
            didDlc3CarInteract = true;
          }
        }
      }

      const targetUnlitLs =
        this.matchLightSources.length > 0
          ? this.getNearestMatchLightSource(p.x, p.y, (ls) => ls.fuel <= 0)
          : null;
      const canRekindleHere =
        !this.isDlc1Active() &&
        !this.activeDlcId &&
        this.activeMatchMode !== 'battle' &&
        (targetUnlitLs !== null
          ? Math.hypot(p.x - targetUnlitLs.x, p.y - targetUnlitLs.y) <= 56
          : !this.isCityScenario() && this.fireFuel <= 0 && distFire <= 56);

      if (canRekindleHere) {
        const rx = targetUnlitLs ? targetUnlitLs.x : firePosX;
        const ry = targetUnlitLs ? targetUnlitLs.y : firePosY;
        if (p.torchActive && p.stunTimer <= 0) {
          p.rekindleProgress += dt;
          if (Math.random() < dt * 8) {
            this.particles.push({
              x: rx + (Math.random() - 0.5) * 12,
              y: ry - 4,
              z: 4,
              vx: (Math.random() - 0.5) * 40,
              vy: (Math.random() - 0.5) * 28,
              vz: 36 + Math.random() * 28,
              color: '#ffaa33',
              size: 2,
              life: 0.3,
              maxLife: 0.3,
              kind: 'spark',
            });
          }
          if (p.rekindleProgress >= REKINDLE_TORCH_DURATION) {
            for (const pl of this.players) {
              pl.rekindleProgress = 0;
            }
            this.addFuelToCampfire(REKINDLE_TORCH_FUEL, rx, ry, p.id);
            this.extinguishedTimer = 0;
            this.darknessDefeatTimer = 0;
            this.autoTorchTriggered = false;
          }
        } else if (p.rekindleProgress > 0) {
          p.rekindleProgress = Math.max(0, p.rekindleProgress - dt * 1.5);
        }
      } else {
        p.rekindleProgress = 0;
      }

      // DLC 1 Act 2 Cabin Interior: standing still near a damaged/broken barricade for 5s repairs it with hammer & nails
      if (this.isDlc1CabinInteriorPhase() && this.dlcRuntime?.ato23Scaffold) {
        const scaffold = this.dlcRuntime.ato23Scaffold;
        const standingStill =
          Math.abs(ix) <= 0.05 &&
          Math.abs(iy) <= 0.05 &&
          Math.hypot(p.vx, p.vy) < 8;
        const canRepairBarrier =
          this.getActiveDlc1Phase() === 'act2_cabin' &&
          standingStill &&
          !isCarryingHeavy &&
          p.stunTimer <= 0 &&
          !p.downed;
        let currentChannel = scaffold.channelByPlayerId[p.id] ?? null;

        if (!canRepairBarrier) {
          if (currentChannel) {
            scaffold.channelByPlayerId[p.id] = null;
            this.pushHud(true);
          }
        } else {
          let bestBarrier: (typeof scaffold.cabinBarriers)[number] | null = null;
          let bestDist = Infinity;
          for (const b of scaffold.cabinBarriers) {
            if (b.integrity >= b.maxIntegrity) continue;
            const d = Math.hypot(p.x - b.x, p.y - b.y);
            if (d <= 56 && d < bestDist) {
              bestDist = d;
              bestBarrier = b;
            }
          }

          if (!bestBarrier) {
            if (currentChannel) {
              scaffold.channelByPlayerId[p.id] = null;
              this.pushHud(true);
            }
          } else {
            if (
              !currentChannel ||
              currentChannel.targetKind !== 'barrier' ||
              currentChannel.targetId !== bestBarrier.id
            ) {
              currentChannel = {
                targetKind: 'barrier',
                targetId: bestBarrier.id,
                progress: 0,
                durationSeconds: 5,
              };
            }
            currentChannel.progress += dt;
            scaffold.channelByPlayerId[p.id] = currentChannel;

            if (this.dlc1ChannelSoundCooldown <= 0) {
              this.dlc1ChannelSoundCooldown = 0.42;
              soundEngine.playDlcHammerNail();
              for (let k = 0; k < 4; k++) {
                this.particles.push({
                  x: bestBarrier.x + (Math.random() - 0.5) * 18,
                  y: bestBarrier.y - 4,
                  z: 5 + Math.random() * 6,
                  vx: (Math.random() - 0.5) * 65,
                  vy: (Math.random() - 0.5) * 45,
                  vz: 36 + Math.random() * 28,
                  color: k % 2 === 0 ? '#dce4f2' : '#a86b3a',
                  size: 2,
                  life: 0.3,
                  maxLife: 0.3,
                  kind: k % 2 === 0 ? 'spark' : 'wood',
                });
              }
            }

            if (currentChannel.progress >= currentChannel.durationSeconds) {
              bestBarrier.integrity = bestBarrier.maxIntegrity;
              bestBarrier.state = 'closed';
              soundEngine.playDlcChannelComplete('barrier');
              scaffold.channelByPlayerId[p.id] = null;
              this.pushHud(true);
            }
          }
        }
      }

      const tutorialChopTap =
        this.tutorialActive &&
        this.tutorialPhase === 'chop' &&
        i === 0 &&
        (this.mouseDown || this.rightMouseDown);

      if ((wantAction || tutorialChopTap) && !isCarryingHeavy && !didDlc3CarInteract) {
        const pine = this.findNearestChoppablePine(p.x, p.y);

        if (pine) {
          p.aimAngle = Math.atan2(pine.y - p.y, pine.x - p.x);
          p.axeSwingTimer = 0.18;
          if (this.tutorialActive && i === 0) {
            this.markTutorialInputUsed('action');
          }
          p.chopTickTimer -= dt;
          if (p.chopTickTimer <= 0) {
            p.chopTickTimer = CHOP_HIT_INTERVAL;
            this.chopPineHit(pine, p);
          }
        } else if (actionJustPressed && p.meleeHitCooldown <= 0 && !p.torchActive) {
          this.swingAxeMelee(p);
        } else {
          p.chopTickTimer = 0.08;
        }
      } else {
        p.chopTickTimer = 0.08;
      }

      const gpShootDown = Boolean(gpState && gpBind && gpState.buttons[gpBind.shoot]);
      const autoClickActive =
        this.isAutoClickCheatActive() &&
        !p.isBot &&
        this.status === 'PLAYING' &&
        !cutsceneLocked &&
        !isRemoteLanGuest;
      const autoClickFireNow =
        autoClickActive &&
        (p.secondaryWeapon === 'bow' || p.secondaryWeapon === 'chainsaw' || this.autoClickPulse);
      const rawWantShoot = cutsceneLocked
        ? false
        : botCtrl
          ? botCtrl.wantShoot
          : isRemoteLanGuest
            ? Boolean(!remoteInputStale && remoteFrame?.shooting)
            : autoClickFireNow ||
              gpShootDown ||
              (allowKeyboard && this.keys.has(keysCfg.shoot)) ||
              (i === 0 && allowKeyboard && this.mouseDown && (!isCoop || !otherPlayersNeedKeyboard || this.isTouchMode || this.lanRole === 'host'));
      const wantShoot = rawWantShoot;
      const wasShoot = this.prevShootDown.get(p.id) ?? false;
      const shootJustPressed = wantShoot && !wasShoot;
      this.prevShootDown.set(p.id, wantShoot);

      if (this.tutorialActive && i === 0 && !botCtrl && !isRemoteLanGuest) {
        if (this.isTouchMode) {
          this.tutorialActiveDevice = 'touch';
        } else if (
          gpState &&
          (Math.abs(gpState.moveX) > 0.25 ||
            Math.abs(gpState.moveY) > 0.25 ||
            gpShootDown ||
            gpActionDown)
        ) {
          this.tutorialActiveDevice = 'gamepad';
        } else if (
          (allowKeyboard && (this.keys.size > 0 || this.mouseDown || this.rightMouseDown))
        ) {
          this.tutorialActiveDevice = 'keyboard';
        }
        if (inputMag > 0.15) this.markTutorialInputUsed('move');
        if (shootJustPressed || (wantShoot && this.tutorialPhase !== 'chop')) {
          this.markTutorialInputUsed('shoot');
        }
        if (actionJustPressed) this.markTutorialInputUsed('action');
      }

      const hasNoTorches = this.lastMatchSetup.modifiers?.includes('no_torches');
      void allowKeyboard;
      void shootJustPressed;
      p.shootHoldTimer = 0;
      p.shootSwitchTriggered = false;

      p.torchActive =
        !this.isDlc1Active() && !this.isDlc3Active() && !hasNoTorches && p.slots.includes('torch');

      const activeSecWeapon = p.secondaryWeapon;
      const canUsePrimaryWeapon =
        !isCarryingHeavy &&
        p.axeSwingTimer <= 0 &&
        p.torchSwingTimer <= 0 &&
        p.spearThrustTimer <= 0 &&
        p.panSwingTimer <= 0 &&
        p.nailgunBurstRemaining <= 0;

      if (activeSecWeapon !== 'chainsaw' && p.chainsawHeatTimer > 0) {
        p.chainsawHeatTimer = Math.max(0, p.chainsawHeatTimer - dt * 2.2);
      }

      if (p.activeWeaponSlot === 0 && p.slots[0] === 'axe') {
        p.weaponChargeTimer = 0;
        if (shootJustPressed && canUsePrimaryWeapon && p.meleeHitCooldown <= 0) {
          this.swingAxeMelee(p);
        }
      } else if (activeSecWeapon === null || activeSecWeapon === 'axe') {
        p.weaponChargeTimer = 0;
      } else if (activeSecWeapon === 'spear') {
        p.weaponChargeTimer = 0;
        if (wantShoot && canUsePrimaryWeapon && p.reloadTimer <= 0) {
          this.triggerSpearThrust(p);
        }
      } else if (activeSecWeapon === 'pan') {
        p.weaponChargeTimer = 0;
        if (wantShoot && canUsePrimaryWeapon && p.reloadTimer <= 0) {
          this.triggerPanSwing(p);
        }
      } else if (activeSecWeapon === 'chainsaw') {
        p.weaponChargeTimer = 0;
        if (wantShoot && canUsePrimaryWeapon && p.chainsawOverheatTimer <= 0) {
          this.updateChainsawActiveTick(p, dt, margin);
        } else {
          p.chainsawHeatTimer = Math.max(0, p.chainsawHeatTimer - dt * 2.2);
        }
      } else if (activeSecWeapon === 'bow') {
        if (wantShoot && canUsePrimaryWeapon && p.reloadTimer <= 0) {
          const chargeNeeded = getWeaponDefinition('bow').chargeSeconds ?? 0.35;
          p.weaponChargeTimer += dt;
          if (p.weaponChargeTimer >= chargeNeeded) {
            p.weaponChargeTimer = 0;
            this.fireWeapon(p);
          }
        } else {
          p.weaponChargeTimer = 0;
        }
      } else {
        p.weaponChargeTimer = 0;
        if (wantShoot && canUsePrimaryWeapon && p.reloadTimer <= 0) {
          this.fireWeapon(p);
        }
      }
    }
  }

  private updateChainsawActiveTick(p: Player, dt: number, margin: number) {
    const def = getWeaponDefinition('chainsaw');
    p.chainsawActive = true;
    this.recordWeaponUsedInRun(p, 'chainsaw');

    // Drags the player forward at 25 design px/s (50 canvas px/s) along aimAngle
    const dragSpeed = 25 * ARENA_RENDER_SCALE;
    p.x = Math.max(margin, Math.min(this.width - margin, p.x + Math.cos(p.aimAngle) * dragSpeed * dt));
    p.y = Math.max(margin + 8, Math.min(this.height - margin, p.y + Math.sin(p.aimAngle) * dragSpeed * dt));
    this.resolveSolidCollisions(p, 10, true);

    // Attracts zombies within a 180 design px (360 canvas px) radius
    const attractRadius = 180 * ARENA_RENDER_SCALE;
    const attractR2 = attractRadius * attractRadius;
    for (const z of this.zombies) {
      if (z.hp <= 0 || z.emergeTimer > 0 || z.kind === 'gnawer') continue;
      const dx = z.x - p.x;
      const dy = z.y - p.y;
      if (dx * dx + dy * dy <= attractR2) {
        z.alertTargetX = p.x;
        z.alertTargetY = p.y;
        z.alertTimer = 1.2;
      }
    }

    // Continuous tree cutting (fells trees in 1.0 s)
    let sawedTree = false;
    const bladeX = p.x + Math.cos(p.aimAngle) * 16;
    const bladeY = p.y + Math.sin(p.aimAngle) * 16;
    const pine =
      this.findNearestChoppablePine(bladeX, bladeY) ?? this.findNearestChoppablePine(p.x, p.y);
    if (pine) {
      sawedTree = true;
      pine.shakeTimer = 0.14;
      pine.chopProgress = (pine.chopProgress ?? 0) + dt * TREE_CHOP_DURATION;

      if (Math.random() < dt * 24) {
        this.particles.push({
          x: pine.x + (Math.random() - 0.5) * 12,
          y: pine.y - 10,
          z: 6 + Math.random() * 8,
          vx: (Math.random() - 0.5) * 130,
          vy: (Math.random() - 0.5) * 90,
          vz: 42 + Math.random() * 44,
          color: Math.random() < 0.5 ? '#a86b3a' : '#4a7a42',
          size: 3,
          life: 0.3,
          maxLife: 0.3,
          kind: 'wood',
        });
      }

      if (pine.chopProgress >= TREE_CHOP_DURATION) {
        pine.kind = 'stump';
        pine.radius = 10;
        pine.chopProgress = 0;
        pine.shakeTimer = 0;
        if (this.activeMatchMode === 'battle') {
          pine.regrowTimer = 15.0;
        }
        p.treesChopped += 1;
        this.lanObstacleRev += 1;
        soundEngine.playChop();
        this.rebuildActiveGroundCanvas();

        const allowTreeDrop =
          !this.isForestStage(6) &&
          (this.activeMatchMode === 'custom'
            ? this.activeSandboxRules.itemGeneration && this.activeSandboxRules.spawnTreeDrops
            : this.lastMatchSetup.itemGeneration && this.lastMatchSetup.spawnTreeDrops);
        if (allowTreeDrop) {
          this.items.push({
            id: this.nextEntityId++,
            x: Math.max(48, Math.min(this.width - 48, pine.x + (this.matchRng() - 0.5) * 16)),
            y: Math.max(48, Math.min(this.height - 48, pine.y + 16)),
            kind: 'trunk',
            bobPhase: this.matchRng() * Math.PI * 2,
            life: rollItemDespawnSeconds(this.matchRng),
          });
        }
      }
    }

    // 4 DPS (1 damage every 0.25s) + 10 px light push in forward blade arc
    let sawedFlesh = false;
    if (p.meleeHitCooldown <= 0) {
      p.meleeHitCooldown = 0.25;
      const cos = Math.cos(p.aimAngle);
      const sin = Math.sin(p.aimAngle);
      const pushForce = (def.knockbackDesignPx || 10) * ARENA_RENDER_SCALE * 5;

      for (const z of this.zombies) {
        if (z.hp <= 0 || z.emergeTimer > 0) continue;
        const dx = z.x - p.x;
        const dy = z.y - p.y;
        const dist = Math.hypot(dx, dy);
        const maxReach = 52 + (z.kind === 'brute' ? 6 : 0);
        const dot = dist > 0.001 ? (dx / dist) * cos + (dy / dist) * sin : 1;
        if (dist <= maxReach && (dist <= 26 || dot >= 0.05)) {
          const dirX = dist > 0.001 ? dx / dist : cos;
          const dirY = dist > 0.001 ? dy / dist : sin;
          this.hitZombie(z, 1, p.x, p.y, p.id, dirX * pushForce, dirY * pushForce, '#ffd15c');
          sawedFlesh = true;
        }
      }

      for (const other of this.players) {
        if (other.id === p.id || !other.alive || other.downed || other.eliminated) continue;
        const dx = other.x - p.x;
        const dy = other.y - p.y;
        const dist = Math.hypot(dx, dy);
        const dot = dist > 0.001 ? (dx / dist) * cos + (dy / dist) * sin : 1;
        if (dist <= 50 && (dist <= 26 || dot >= 0.05) && other.stunTimer <= 0) {
          this.applyPreparedWeaponFriendlyHit(p, other, def.knockbackDesignPx, false);
          other.feedFrames = 0;
          other.rekindleProgress = 0;
          other.sacrificeProgress = 0;
          this.spawnHitSparks(other.x, other.y - 16, '#ffe066');
          sawedFlesh = true;
          this.pushHud(true);
        }
      }
      for (let oi = this.obstacles.length - 1; oi >= 0; oi--) {
        const obs = this.obstacles[oi];
        if (obs.kind !== 'snowman' && obs.kind !== 'barrel') continue;
        const dx = obs.x - p.x;
        const dy = obs.y - p.y;
        const dist = Math.hypot(dx, dy);
        const dot = dist > 0.001 ? (dx / dist) * cos + (dy / dist) * sin : 1;
        if (dist <= 52 + obs.radius && (dist <= 28 || dot >= 0.05)) {
          if (obs.kind === 'barrel') {
            this.damageBarrel(oi, p.id);
          } else {
            this.damageSnowman(oi, p.x, p.y);
          }
          sawedFlesh = true;
        }
      }
    }

    if (Math.floor(this.time * 9) !== Math.floor((this.time - dt) * 9)) {
      soundEngine.playChainsawRev(sawedTree || sawedFlesh);
      const pSlotIdx = this.players.indexOf(p);
      if (pSlotIdx >= 0) {
        this.rumblePlayerSlot(pSlotIdx, 45, sawedTree || sawedFlesh ? 0.25 : 0.12, 0.14);
      }
    }

    // Overheats after 2.5s continuous use without releasing shoot button, enters 4s recharge
    const overheatLimit = def.overheatSeconds ?? 2.5;
    const rechargeSeconds = def.reloadSeconds ?? 4.0;
    p.chainsawHeatTimer += dt;
    if (p.chainsawHeatTimer >= overheatLimit) {
      p.chainsawHeatTimer = 0;
      p.chainsawOverheatTimer = rechargeSeconds;
      p.chainsawActive = false;
      p.reloadDuration = rechargeSeconds;
      p.reloadTimer = rechargeSeconds;
      soundEngine.playChainsawOverheat();
      this.spawnFloatingText(p.x, p.y - 34, tx('SOBREAQUECEU!', 'OVERHEATED!'), '#ff6b4a');
      this.pushHud(true);
      for (let s = 0; s < 10; s++) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 14,
          y: p.y - 14,
          z: 6 + Math.random() * 8,
          vx: (Math.random() - 0.5) * 70,
          vy: (Math.random() - 0.5) * 50,
          vz: 30 + Math.random() * 28,
          color: s % 2 === 0 ? '#dbe3ee' : '#ff8c42',
          size: 3,
          life: 0.42,
          maxLife: 0.42,
          kind: 'smoke',
        });
      }
    }
  }

  private applyMeleeHitToTeammates(attacker: Player, applyTorchBurn = false) {
    const range2 = 48 * 48;
    for (const other of this.players) {
      if (other.id === attacker.id || !other.alive || other.downed || other.eliminated) continue;
      const dx = other.x - attacker.x;
      const dy = other.y - attacker.y;
      if (dx * dx + dy * dy <= range2) {
        const dist = Math.hypot(dx, dy) || 1;
        other.knockVx = (dx / dist) * 290;
        other.knockVy = (dy / dist) * 290;
        other.stunTimer = MELEE_STUN_DURATION;
        other.feedFrames = 0;
        other.rekindleProgress = 0;
        other.sacrificeProgress = 0;
        this.spawnHitSparks(other.x, other.y - 16, applyTorchBurn ? '#ff9c33' : '#ffe675');
        soundEngine.playChop();

        if (this.isFriendlyFireActive()) {
          this.damagePlayerByAmount(other, 1, attacker.x, attacker.y, attacker.id);
        } else {
          this.pushHud(true);
        }
      }
    }
  }

  private hitZombie(
    z: Zombie,
    baseDamage: number,
    _srcX: number,
    _srcY: number,
    attackerPlayerId: number | null,
    knockVx: number,
    knockVy: number,
    sparkColor: string
  ) {
    const demolisherActive = this.isExtraCheatActive('demolidor');
    const churrascoActive = this.isExtraCheatActive('churrasco');
    const effectiveDamage = demolisherActive ? Math.max(baseDamage * 2, z.hp + 10) : baseDamage;
    z.hp -= effectiveDamage;
    if (churrascoActive) {
      z.burnTimer = Math.max(z.burnTimer, 4.0);
      z.burnTickTimer = Math.min(z.burnTickTimer || 0.5, 0.5);
      z.burnDamage = Math.max(z.burnDamage || 0, 1);
    }
    if (attackerPlayerId !== null) {
      z.lastHitByPlayerId = attackerPlayerId;
    }
    z.hitFlash = 0.09;
    const knockScale = (z.kind === 'brute' ? 0.35 : 1.0) * (churrascoActive ? 1.6 : 1.0);
    z.knockX = knockVx * knockScale;
    z.knockY = knockVy * knockScale;
    soundEngine.playZombieHit();
    this.spawnHitSparks(z.x, z.y - 12, churrascoActive ? '#ff8c29' : sparkColor);
  }

  private swingAxeMelee(p: Player) {
    p.meleeHitCooldown = 0.45;
    p.axeSwingTimer = 0.22;
    soundEngine.playChop();

    const range2 = 48 * 48;
    for (const z of this.zombies) {
      if (z.hp <= 0 || z.emergeTimer > 0) continue;
      const dx = z.x - p.x;
      const dy = z.y - p.y;
      const hitRadiusExtra = z.kind === 'brute' ? 6 : 0;
      if (dx * dx + dy * dy <= (48 + hitRadiusExtra) * (48 + hitRadiusExtra)) {
        const dist = Math.hypot(dx, dy) || 1;
        this.hitZombie(
          z,
          1,
          p.x,
          p.y,
          p.id,
          (dx / dist) * 230,
          (dy / dist) * 230,
          '#cfd7e6'
        );
      }
    }

    for (let oi = this.obstacles.length - 1; oi >= 0; oi--) {
      const obs = this.obstacles[oi];
      if (obs.kind !== 'snowman' && obs.kind !== 'barrel') continue;
      const dx = obs.x - p.x;
      const dy = obs.y - p.y;
      if (dx * dx + dy * dy <= (48 + obs.radius) * (48 + obs.radius)) {
        if (obs.kind === 'barrel') {
          this.damageBarrel(oi, p.id);
        } else {
          this.damageSnowman(oi, p.x, p.y);
        }
      }
    }

    void range2;

    if (this.isDlc1CabinInteriorPhase()) {
      const scaffold = this.getActiveDlc1Scaffold();
      const tvProp = scaffold?.decorProps.find((d) => d.kind === 'snow_tv');
      if (tvProp && Math.hypot(p.x - tvProp.x, p.y - tvProp.y) <= 64) {
        soundEngine.playDlcTvRadio();
        for (let k = 0; k < 6; k++) {
          this.particles.push({
            x: tvProp.x + (Math.random() - 0.5) * 18,
            y: tvProp.y - 12,
            z: 6 + Math.random() * 8,
            vx: (Math.random() - 0.5) * 70,
            vy: (Math.random() - 0.5) * 50,
            vz: 28 + Math.random() * 24,
            color: k % 2 === 0 ? '#cce6ff' : '#ffffff',
            size: 2,
            life: 0.32,
            maxLife: 0.32,
            kind: 'spark',
          });
        }
      }
    }

    this.applyMeleeHitToTeammates(p, false);
  }

  private swingTorchAttack(_p: Player) {
    // Torch is now strictly a passive light source (no melee attack).
    return;
  }

  private updateDownedAndRevive(dt: number) {
    for (const downed of this.players) {
      if (!downed.downed || downed.eliminated || downed.carriedByPlayerId !== null) {
        continue;
      }

      const helper = this.players.find(
        (p) =>
          p.alive &&
          p.stunTimer <= 0 &&
          p.id !== downed.id &&
          p.carryingPlayerId === null &&
          Math.hypot(p.x - downed.x, p.y - downed.y) <= 44
      );

      if (helper) {
        downed.reviveProgress += dt / REVIVE_DURATION;
        if (downed.reviveProgress >= 1.0) {
          downed.downed = false;
          downed.alive = true;
          downed.hp = Math.min(downed.maxHp, 3);
          downed.invulnTimer = 2.0;
          downed.reviveProgress = 0;
          downed.sacrificeProgress = 0;
          helper.revives += 1;
          this.awardScore(helper, 50);
          soundEngine.playRevive();
          const theme = PLAYER_COLORS[downed.colorId];
          this.spawnFloatingText(downed.x, downed.y - 32, tx(`P${downed.id} REVIVIDO`, `P${downed.id} REVIVED`), theme?.uiHex ?? '#78e08f');
          this.pushHud(true);
        }
      } else {
        downed.reviveProgress = Math.max(0, downed.reviveProgress - dt * 0.15);
      }
    }
  }

  private chopPineHit(pine: Obstacle, chopper: Player) {
    soundEngine.playChop();
    pine.shakeTimer = 0.22;
    pine.chopProgress = (pine.chopProgress ?? 0) + CHOP_HIT_INTERVAL;

    for (let i = 0; i < 6; i++) {
      this.particles.push({
        x: pine.x + (Math.random() - 0.5) * 12,
        y: pine.y - 10,
        z: 6 + Math.random() * 8,
        vx: (Math.random() - 0.5) * 120,
        vy: (Math.random() - 0.5) * 80,
        vz: 40 + Math.random() * 44,
        color: i % 2 === 0 ? '#a86b3a' : '#4a7a42',
        size: 3,
        life: 0.32,
        maxLife: 0.32,
        kind: 'wood',
      });
    }

    if (pine.chopProgress >= TREE_CHOP_DURATION) {
      pine.kind = 'stump';
      pine.radius = 10;
      pine.chopProgress = 0;
      pine.shakeTimer = 0;
      if (this.activeMatchMode === 'battle') {
        pine.regrowTimer = 15.0;
      }
      chopper.treesChopped += 1;
      this.lanObstacleRev += 1;
      this.rebuildActiveGroundCanvas();

      const allowTreeDrop =
        (this.tutorialActive && this.tutorialPhase === 'chop') ||
        (!this.isForestStage(6) &&
          !this.isDlc1Active() &&
          (this.activeMatchMode === 'custom'
            ? this.activeSandboxRules.itemGeneration && this.activeSandboxRules.spawnTreeDrops
            : this.lastMatchSetup.itemGeneration && this.lastMatchSetup.spawnTreeDrops));
      if (allowTreeDrop) {
        this.items.push({
          id: this.nextEntityId++,
          x: Math.max(48, Math.min(this.width - 48, pine.x + (this.matchRng() - 0.5) * 16)),
          y: Math.max(48, Math.min(this.height - 48, pine.y + 16)),
          kind: 'trunk',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: this.tutorialActive ? 9999 : rollItemDespawnSeconds(this.matchRng),
        });
      }
    }
  }

  private isPointOnCitySnow(x: number, y: number): boolean {
    for (const sp of this.citySnowPatches) {
      const dx = (x - sp.x) / Math.max(1, sp.rx);
      const dy = (y - sp.y) / Math.max(1, sp.ry);
      if (dx * dx + dy * dy <= 1.0) return true;
    }
    return false;
  }

  private getNearestLitCityStatue(x: number, y: number): CityStatueState | null {
    let best: CityStatueState | null = null;
    let bestD2 = Infinity;
    for (const st of this.cityStatues) {
      if (!st.lit || st.destroyed) continue;
      const d2 = (st.x - x) ** 2 + (st.y - y) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = st;
      }
    }
    return best;
  }

  private shatterCityStatue(st: CityStatueState) {
    st.lit = false;
    st.destroyed = true;
    st.lightFuel = 0;
    st.remainingSeconds = 0;
    st.igniteProgress = 0;
    soundEngine.playStatueShatter();
    if (this.settings.screenShake && this.activeMatchMode !== 'battle') {
      this.screenShake = Math.max(this.screenShake, 8.5);
    }
    this.spawnFloatingText(st.x, st.y - 34, tx('ESTÁTUA ESTILHAÇOU!', 'STATUE SHATTERED!'), '#cbd5e1');
    this.emitLanFx('statue_shatter', st.x, st.y, { power: 8.5 });
    for (let k = 0; k < 20; k++) {
      const ang = (k / 20) * Math.PI * 2 + Math.random() * 0.35;
      const spd = 48 + Math.random() * 115;
      this.particles.push({
        x: st.x + (Math.random() - 0.5) * 16,
        y: st.y - 6 + (Math.random() - 0.5) * 12,
        z: 6 + Math.random() * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.72,
        vz: 45 + Math.random() * 55,
        color: k % 3 === 0 ? '#9aa5ba' : k % 2 === 0 ? '#6a7485' : '#3a424f',
        size: k % 2 === 0 ? 4 : 3,
        life: 0.52 + Math.random() * 0.22,
        maxLife: 0.74,
        kind: k % 4 === 0 ? 'smoke' : 'wood',
      });
    }
    this.pushHud(true);
  }

  private updateCityStatueTimersAndIgnition(dt: number, infiniteFire: boolean) {
    let litCount = 0;
    let maxRatio = 0;
    let brightestStatue: CityStatueState | null = null;

    for (const st of this.cityStatues) {
      if (st.destroyed) continue;
      if (st.bounceTimer > 0) st.bounceTimer = Math.max(0, st.bounceTimer - dt);

      if (st.lit) {
        if (!infiniteFire && !this.isExtraCheatActive('estatua')) {
          // Lifetime runs down independently regardless of how much fuel/light was fed
          st.remainingSeconds = Math.max(0, st.remainingSeconds - dt);
          if (st.remainingSeconds <= 0) {
            this.shatterCityStatue(st);
            continue;
          }
          // Feeding keeps light level from decaying or going out before lifetime expires
          const playerMod = 1 + (this.activePlayerCount - 1) * 0.16;
          st.lightFuel = Math.max(0, (st.lightFuel ?? 100) - STATUE_LIGHT_DECAY_BASE * playerMod * dt);
          if (st.lightFuel <= 0) {
            st.lit = false;
            st.lightFuel = 0;
            st.igniteProgress = 0;
            st.bounceTimer = 0.45;
            soundEngine.playFireDecay();
            this.spawnFloatingText(st.x, st.y - 32, tx('APAGOU!', 'WENT OUT!'), '#94a3b8');
            this.pushHud(true);
            continue;
          }
        } else {
          st.lightFuel = 100;
        }

        litCount += 1;
        const r = Math.max(0, Math.min(1, (st.lightFuel ?? 100) / 100));
        if (r > maxRatio) {
          maxRatio = r;
          brightestStatue = st;
        }
        if (Math.random() < dt * 7) {
          const isRedLine = this.isGraveyardEscalationActive() && this.graveyardStarsEarned >= 7;
          const isBlue = !isRedLine && this.blueFlameTimer > 0;
          this.particles.push({
            x: st.x + (Math.random() - 0.5) * 32,
            y: st.y + (Math.random() - 0.5) * 14,
            z: 4,
            vx: (Math.random() - 0.5) * 20,
            vy: -16 - Math.random() * 18,
            vz: 26 + Math.random() * 24,
            color: isRedLine
              ? Math.random() < 0.5
                ? '#ff3333'
                : '#ff9999'
              : isBlue
                ? Math.random() < 0.5
                  ? '#38b6ff'
                  : '#c4f5ff'
                : Math.random() < 0.5
                  ? '#ff9d2e'
                  : '#fff08a',
            size: 2,
            life: 0.38,
            maxLife: 0.38,
            kind: 'ember',
          });
        }
      } else {
        // Standing beside an unlit statue lights it after 10 seconds (or instant with pocket ember)
        const igniter = this.players.find(
          (p) =>
            p.alive &&
            p.stunTimer <= 0 &&
            !p.downed &&
            Math.hypot(p.x - st.x, p.y - st.y) <= 64
        );
        if (igniter) {
          st.igniteProgress += dt;
          if (Math.random() < dt * 10) {
            this.particles.push({
              x: st.x + (Math.random() - 0.5) * 28,
              y: st.y + (Math.random() - 0.5) * 12,
              z: 4,
              vx: (Math.random() - 0.5) * 44,
              vy: (Math.random() - 0.5) * 28,
              vz: 32 + Math.random() * 28,
              color: '#ff9d2e',
              size: 2,
              life: 0.28,
              maxLife: 0.28,
              kind: 'spark',
            });
          }
          if (st.igniteProgress >= STATUE_IGNITE_DURATION) {
            st.lit = true;
            st.lightFuel = 100;
            if (st.remainingSeconds <= 0) {
              st.remainingSeconds = st.maxSeconds;
            }
            st.igniteProgress = 0;
            st.bounceTimer = 0.45;
            litCount += 1;
            maxRatio = 1;
            brightestStatue = st;
            igniter.rekindles += 1;
            this.awardScore(igniter, 150);
            soundEngine.playFireLevelUp();
            this.spawnFloatingText(st.x, st.y - 36, tx('ESTÁTUA ACESA!', 'STATUE LIT!'), '#ffcf70');
            this.emitLanFx('statue_ignite', st.x, st.y, { radius: 145, color: '#ffcf70' });
            this.emitLanFx('fire_burst', st.x, st.y, { radius: 110, color: '#ff8c29', count: 14 });
            for (let k = 0; k < 14; k++) {
              this.particles.push({
                x: st.x + (Math.random() - 0.5) * 26,
                y: st.y + (Math.random() - 0.5) * 12,
                z: 6,
                vx: (Math.random() - 0.5) * 90,
                vy: (Math.random() - 0.5) * 60,
                vz: 48 + Math.random() * 55,
                color: k % 2 === 0 ? '#fff08a' : '#ff8c29',
                size: 3,
                life: 0.45,
                maxLife: 0.45,
                kind: 'ember',
              });
            }
            this.pushHud(true);
          }
        } else if (st.igniteProgress > 0) {
          st.igniteProgress = Math.max(0, st.igniteProgress - dt * 1.4);
        }
      }
    }
    return { litCount, maxRatio, brightestStatue };
  }

  private updateBonusCityStatues(dt: number, infiniteFire: boolean) {
    this.updateCityStatueTimersAndIgnition(dt, infiniteFire);
  }

  private updateCityStatues(dt: number, infiniteFire: boolean, noDarknessDefeat: boolean) {
    const { litCount, maxRatio } = this.updateCityStatueTimersAndIgnition(
      dt,
      infiniteFire
    );

    if (litCount > 0) {
      this.fireFuel = Math.max(8, Math.round(maxRatio * 100));
      this.visualFireFuel += (this.fireFuel - this.visualFireFuel) * Math.min(1, dt * 10);
      this.extinguishedTimer = 0;
      this.darknessDefeatTimer = 0;
    } else {
      this.fireFuel = 0;
      this.visualFireFuel += (0 - this.visualFireFuel) * Math.min(1, dt * 10);
      this.extinguishedTimer += dt;
      if (!noDarknessDefeat) {
        const anyoneNearStatue = this.players.some(
          (p) =>
            p.alive &&
            this.cityStatues.some(
              (st) => !st.destroyed && Math.hypot(p.x - st.x, p.y - st.y) <= CAMPFIRE_GUARD_RADIUS
            )
        );
        if (!anyoneNearStatue) {
          this.darknessDefeatTimer += dt;
          if (this.darknessDefeatTimer >= DARKNESS_DEFEAT_LIMIT) {
            this.triggerGameOver('darkness');
          }
        }
      } else {
        this.darknessDefeatTimer = 0;
      }
    }
  }

  private activatePocketEmber(p: Player) {
    if (p.pocketEmbers <= 0) return;
    if (p.isBot) {
      const ai = this.botAiState.get(p.id);
      if (ai && ai.emberCooldownTimer > 0) return;
      if (ai) {
        ai.emberCooldownTimer = 4.5 + Math.random() * 2.5;
      }
    }
    if (!this.isExtraCheatActive('brasa') || p.isBot) {
      p.pocketEmbers -= 1;
    }
    if (this.tutorialActive && !p.isBot) {
      this.markTutorialInputUsed('ember');
    }

    if (this.isCityScenario() || this.cityStatues.length > 0) {
      const nearStatue = this.cityStatues.find(
        (st) => !st.destroyed && Math.hypot(p.x - st.x, p.y - st.y) <= 68
      );
      if (nearStatue) {
        if (!nearStatue.lit) {
          nearStatue.lit = true;
          nearStatue.lightFuel = 100;
          if (nearStatue.remainingSeconds <= 0) {
            nearStatue.remainingSeconds = nearStatue.maxSeconds;
          }
          nearStatue.igniteProgress = 0;
          nearStatue.bounceTimer = 0.45;
          p.rekindles += 1;
          this.awardScore(p, 150);
          this.spawnFloatingText(nearStatue.x, nearStatue.y - 34, tx('ACESA!', 'LIT!'), '#ffcf70');
        } else {
          nearStatue.lightFuel = Math.min(100, (nearStatue.lightFuel ?? 100) + 45);
          nearStatue.bounceTimer = 0.35;
          p.fuelDelivered += 25;
          this.awardScore(p, 45);
          this.spawnFloatingText(nearStatue.x, nearStatue.y - 32, tx('+LUZ!', '+LIGHT!'), '#ff9c33');
        }
        this.extinguishedTimer = 0;
        this.darknessDefeatTimer = 0;
        this.triggerEmberExplosion(nearStatue.x, nearStatue.y, 1, p.id);
        this.pushHud(true);
        return;
      }
      if (this.isCityScenario() && this.matchLightSources.length === 0) {
        this.triggerEmberExplosion(p.x, p.y, 1, p.id);
        this.pushHud(true);
        return;
      }
    }

    if (this.activeMatchMode === 'battle') {
      const ownBf = this.battleCampfires.find((c) => c.playerId === p.id);
      if (ownBf && Math.hypot(p.x - ownBf.x, p.y - ownBf.y) <= 68) {
        const amount = !ownBf.lit ? REKINDLE_EMBER_FUEL : EMBER_FUEL;
        ownBf.fuel = Math.min(ownBf.maxFuel, ownBf.fuel + amount);
        ownBf.lit = true;
        ownBf.darkDamageTimer = 0;
        ownBf.bounceTimer = 0.42;
        p.fuelDelivered += amount;
        this.awardScore(p, Math.round(amount * 2));
        this.triggerEmberExplosion(ownBf.x, ownBf.y, 1, p.id);
      } else {
        this.triggerEmberExplosion(p.x, p.y, 1, p.id);
      }
      this.pushHud(true);
      return;
    }

    const nearestLs = this.getNearestMatchLightSource(p.x, p.y);
    const fx = nearestLs ? nearestLs.x : this.editorCampfire.x;
    const fy = nearestLs ? nearestLs.y : this.editorCampfire.y;
    const distFire = Math.hypot(p.x - fx, p.y - fy);
    if (distFire <= 64) {
      const isLampPost = nearestLs
        ? nearestLs.kind === 'lamp_post'
        : this.activeMatchMode === 'graveyard';
      const curFuel = nearestLs ? nearestLs.fuel : this.fireFuel;
      const baseAmount = isLampPost
        ? TRUNK_FUEL
        : curFuel <= 0
          ? REKINDLE_EMBER_FUEL
          : EMBER_FUEL;
      this.addFuelToCampfire(baseAmount, fx, fy, p.id);
      this.extinguishedTimer = 0;
      this.darknessDefeatTimer = 0;
      this.autoTorchTriggered = false;
      this.triggerEmberExplosion(fx, fy, 1, p.id);
    } else {
      this.triggerEmberExplosion(p.x, p.y, 1, p.id);
    }
    this.pushHud(true);
  }

  private triggerEmberExplosion(ox: number, oy: number, multiplier: 1 | 2, actorPlayerId: number | null = null) {
    soundEngine.playEmberPulse();
    if (this.settings.screenShake && this.activeMatchMode !== 'battle') {
      this.screenShake = Math.max(this.screenShake, multiplier === 2 ? 18.0 : 10.0);
    }
    if (actorPlayerId !== null) {
      const idx = this.players.findIndex((pl) => pl.id === actorPlayerId);
      if (idx >= 0) this.rumblePlayerSlot(idx, 200, 0.55, 0.75);
    }

    const pulseRadius = EMBER_PULSE_RADIUS * multiplier;
    const isBlue = multiplier === 2;

    this.lightPulses.push({
      x: ox,
      y: oy,
      radius: 28,
      maxRadius: pulseRadius,
      life: isBlue ? 1.05 : 0.75,
      maxLife: isBlue ? 1.05 : 0.75,
      blue: isBlue,
    });
    this.emitLanFx('ember_pulse', ox, oy, {
      radius: pulseRadius,
      blue: isBlue,
      power: multiplier === 2 ? 18 : 10,
    });

    const count = isBlue ? 46 : 28;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.2;
      const spd = (90 + Math.random() * 190) * (isBlue ? 1.45 : 1);
      this.particles.push({
        x: ox,
        y: oy - 8,
        z: 6,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        vz: 36 + Math.random() * 50,
        color: isBlue ? (i % 2 === 0 ? '#c4f5ff' : '#38b6ff') : i % 2 === 0 ? '#fff08a' : '#ff7b24',
        size: 3,
        life: 0.55 + Math.random() * 0.25,
        maxLife: 0.8,
        kind: 'ember',
      });
    }

    const r2 = pulseRadius * pulseRadius;
    for (const z of this.zombies) {
      if (z.emergeTimer > 0) continue;
      const dx = z.x - ox;
      const dy = z.y - oy;
      if (dx * dx + dy * dy <= r2) {
        if (actorPlayerId !== null) z.lastHitByPlayerId = actorPlayerId;
        const isBrute = z.kind === 'brute';
        const isFullImpact = z.kind === 'normal';
        const impactScale = isBrute ? 0.22 : isFullImpact ? 1.0 : 0.35;
        const isReducedDamage = z.kind === 'runner' || z.kind === 'tracker' || isBrute;

        if (multiplier === 2) {
          z.hp -= isReducedDamage ? 1 : 2;
          z.hitFlash = 0.1;
        }
        if (isReducedDamage) {
          z.burnTimer = multiplier === 2 ? 2.0 : 1.1;
          z.burnTickTimer = 0.9;
          z.burnDamage = 1;
        } else {
          z.burnTimer = EMBER_BURN_DURATION;
          z.burnTickTimer = z.kind === 'extinguisher' && multiplier === 1 ? 1.05 : 0.2;
          z.burnDamage = multiplier;
        }
        z.repelTimer = EMBER_REPEL_DURATION * multiplier * impactScale;
        z.repelOriginX = ox;
        z.repelOriginY = oy;
        if (z.kind === 'extinguisher') {
          z.specialTimer = 0;
        }
        const dist = Math.hypot(dx, dy) || 1;
        z.knockX = (dx / dist) * 250 * multiplier * impactScale;
        z.knockY = (dy / dist) * 250 * multiplier * impactScale;
      }
    }

    // Affect opposing players or bots (Battle mode or friendly fire)
    if (actorPlayerId !== null && (this.activeMatchMode === 'battle' || this.lastMatchSetup.friendlyFire)) {
      const dmg = multiplier === 2 ? 2 : 1;
      for (const other of this.players) {
        if (other.id === actorPlayerId || !other.alive || other.downed || other.eliminated) continue;
        if (this.isInfiniteHealthCheatActive() && !other.isBot) continue;
        const dx = other.x - ox;
        const dy = other.y - oy;
        if (dx * dx + dy * dy <= r2) {
          const dist = Math.hypot(dx, dy) || 1;
          other.knockVx = (dx / dist) * 260 * multiplier;
          other.knockVy = (dy / dist) * 260 * multiplier;
          other.stunTimer = Math.max(other.stunTimer, 0.35);
          this.damagePlayerByAmount(other, dmg, ox, oy, actorPlayerId);
          this.spawnHitSparks(other.x, other.y - 12, isBlue ? '#7dd3fc' : '#ff9c33');
        }
      }
    }
  }

  private sacrificePlayerToFire(
    carrier: Player,
    downed: Player,
    fireX = this.editorCampfire.x,
    fireY = this.editorCampfire.y
  ) {
    const cx = fireX;
    const cy = fireY;

    if (carrier.carryingPlayerId === downed.id) {
      carrier.carryingPlayerId = null;
    }
    downed.carriedByPlayerId = null;
    downed.downed = false;
    downed.alive = false;
    downed.eliminated = true;
    downed.reviveProgress = 0;
    downed.sacrificeProgress = 0;
    downed.x = cx;
    downed.y = cy;

    carrier.sacrificedTeammates += 1;

    this.blueFlameTimer = BLUE_FLAME_DURATION;
    this.addFuelToCampfire(SACRIFICE_FUEL, cx, cy, carrier.id);
    this.extinguishedTimer = 0;
    this.darknessDefeatTimer = 0;
    this.autoTorchTriggered = false;

    this.triggerEmberExplosion(cx, cy, 2, carrier.id);
    this.spawnFloatingText(cx, cy - 44, tx(`SACRIFÍCIO P${downed.id}!`, `SACRIFICE P${downed.id}!`), '#47c8ff');
    this.pushHud(true);
  }

  private triggerSpearThrust(p: Player) {
    soundEngine.unlock();
    this.recordWeaponUsedInRun(p, 'spear');
    const def = getWeaponDefinition('spear');
    p.reloadDuration = def.reloadSeconds;
    p.reloadTimer = def.reloadSeconds;
    p.spearThrustTimer = 0.22;

    soundEngine.playSpearThrust();
    const pSlotIdx = this.players.indexOf(p);
    if (pSlotIdx >= 0) this.rumblePlayerSlot(pSlotIdx, 50, 0.22, 0.14);

    this.performPreparedSpearThrust(p);

    const cos = Math.cos(p.aimAngle);
    const sin = Math.sin(p.aimAngle);
    for (let i = 0; i < 6; i++) {
      const dist = 24 + i * 8;
      this.particles.push({
        x: p.x + cos * dist + (Math.random() - 0.5) * 8,
        y: p.y - 10 + sin * dist + (Math.random() - 0.5) * 8,
        z: 4,
        vx: cos * (95 + i * 15),
        vy: sin * (95 + i * 15),
        vz: 10 + Math.random() * 12,
        color: i % 2 === 0 ? '#e6f0ff' : '#9fb6d1',
        size: 2,
        life: 0.18,
        maxLife: 0.18,
        kind: 'spark',
      });
    }
  }

  private triggerPanSwing(p: Player) {
    soundEngine.unlock();
    this.recordWeaponUsedInRun(p, 'pan');
    const def = getWeaponDefinition('pan');
    p.reloadDuration = def.reloadSeconds;
    p.reloadTimer = def.reloadSeconds;
    p.panSwingTimer = 0.22;

    soundEngine.playPanSwing();
    const pSlotIdx = this.players.indexOf(p);
    if (pSlotIdx >= 0) this.rumblePlayerSlot(pSlotIdx, 45, 0.2, 0.12);

    let clangPlayed = false;
    const deflected = this.tryDeflectAcidSpitsInArc(p, 52);
    if (deflected > 0) {
      clangPlayed = true;
      soundEngine.playPanClang();
      this.spawnFloatingText(p.x, p.y - 32, tx('DEVOLVIDO!', 'DEFLECTED!'), '#ffe066');
      if (pSlotIdx >= 0) this.rumblePlayerSlot(pSlotIdx, 75, 0.35, 0.2);
    }

    const cos = Math.cos(p.aimAngle);
    const sin = Math.sin(p.aimAngle);
    const pushForce = def.knockbackDesignPx * ARENA_RENDER_SCALE * 8.5;

    for (const z of this.zombies) {
      if (z.hp <= 0 || z.emergeTimer > 0) continue;
      const dx = z.x - p.x;
      const dy = z.y - p.y;
      const dist = Math.hypot(dx, dy);
      const maxReach = 54 + (z.kind === 'brute' ? 6 : 0);
      const dot = dist > 0.001 ? (dx / dist) * cos + (dy / dist) * sin : 1;
      if (dist <= maxReach && (dist <= 26 || dot >= -0.2)) {
        const dirX = dist > 0.001 ? dx / dist : cos;
        const dirY = dist > 0.001 ? dy / dist : sin;
        this.hitZombie(
          z,
          def.damage,
          p.x,
          p.y,
          p.id,
          dirX * pushForce,
          dirY * pushForce,
          '#e2e8f0'
        );
        if (!clangPlayed) {
          clangPlayed = true;
          soundEngine.playPanClang();
        }
      }
    }

    for (let oi = this.obstacles.length - 1; oi >= 0; oi--) {
      const obs = this.obstacles[oi];
      if (obs.kind !== 'snowman' && obs.kind !== 'barrel') continue;
      const dx = obs.x - p.x;
      const dy = obs.y - p.y;
      const dist = Math.hypot(dx, dy);
      const dot = dist > 0.001 ? (dx / dist) * cos + (dy / dist) * sin : 1;
      if (dist <= 54 + obs.radius && (dist <= 28 || dot >= -0.2)) {
        if (obs.kind === 'barrel') {
          this.damageBarrel(oi, p.id);
        } else {
          this.damageSnowman(oi, p.x, p.y);
        }
      }
    }

    for (const other of this.players) {
      if (other.id === p.id || !other.alive || other.downed || other.eliminated) continue;
      const dx = other.x - p.x;
      const dy = other.y - p.y;
      const dist = Math.hypot(dx, dy);
      const dot = dist > 0.001 ? (dx / dist) * cos + (dy / dist) * sin : 1;
      if (dist <= 54 && (dist <= 26 || dot >= -0.2)) {
        this.applyPreparedWeaponFriendlyHit(p, other, def.knockbackDesignPx, false);
        other.feedFrames = 0;
        other.rekindleProgress = 0;
        other.sacrificeProgress = 0;
        this.spawnHitSparks(other.x, other.y - 16, '#ffe066');
        this.spawnFloatingText(other.x, other.y - 30, 'PLONK!', '#ffe066');
        if (!clangPlayed) {
          clangPlayed = true;
          soundEngine.playPanClang();
        }
        this.pushHud(true);
      }
    }
  }

  private spawnNailProjectile(p: Player) {
    const def = getWeaponDefinition('nailgun');
    soundEngine.playNailgunShot();
    p.recoilOffset = 3.0;
    const pSlotIdx = this.players.indexOf(p);
    if (pSlotIdx >= 0) this.rumblePlayerSlot(pSlotIdx, 35, 0.14, 0.08);

    const mx = p.x + Math.cos(p.aimAngle) * 23;
    const my = p.y - 14 + Math.sin(p.aimAngle) * 23;
    const bulletSpeed = WEAPON_PROJECTILE_SPEED_CANVAS_PX;

    this.bullets.push({
      ownerPlayerId: p.id,
      x: mx,
      y: my,
      prevX: mx,
      prevY: my,
      vx: Math.cos(p.aimAngle) * bulletSpeed,
      vy: Math.sin(p.aimAngle) * bulletSpeed,
      life: SHOOT_MAX_RANGE / bulletSpeed,
      weaponId: 'nailgun',
      isNail: true,
      damage: def.damage,
    });

    for (let i = 0; i < 3; i++) {
      const spread = p.aimAngle + (Math.random() - 0.5) * 0.45;
      const spd = 55 + Math.random() * 85;
      this.particles.push({
        x: mx,
        y: my,
        z: 2,
        vx: Math.cos(spread) * spd,
        vy: Math.sin(spread) * spd,
        vz: 10 + Math.random() * 14,
        color: i === 0 ? '#ffd15c' : '#dbe3ee',
        size: 2,
        life: 0.12,
        maxLife: 0.12,
        kind: 'spark',
      });
    }
  }

  private fireWeapon(p: Player) {
    soundEngine.unlock();
    const weaponId: WeaponId = p.secondaryWeapon ?? 'starter';
    this.recordWeaponUsedInRun(p, weaponId);
    const def = getWeaponDefinition(weaponId);

    if (
      weaponId === 'bow' ||
      this.isExtraCheatActive('metralha') ||
      (weaponId === 'dynamite' && this.isExtraCheatActive('pavio'))
    ) {
      p.reloadDuration = 0;
      p.reloadTimer = 0;
    } else {
      p.reloadDuration = def.reloadSeconds;
      p.reloadTimer = def.reloadSeconds;
    }
    const pSlotIdx = this.players.indexOf(p);

    const gunOriginY = p.y - 14;
    const muzzleDist = weaponId === 'bow' || weaponId === 'crossbow' || weaponId === 'slingshot' ? 22 : 24;
    const mx = p.x + Math.cos(p.aimAngle) * muzzleDist;
    const my = gunOriginY + Math.sin(p.aimAngle) * muzzleDist;
    const bulletSpeed = WEAPON_PROJECTILE_SPEED_CANVAS_PX;

    if (weaponId === 'nailgun') {
      this.spawnNailProjectile(p);
      p.nailgunBurstRemaining = Math.max(0, (def.burstCount ?? 3) - 1);
      p.nailgunBurstTick = 0.08;
      return;
    }

    if (weaponId === 'dynamite') {
      soundEngine.playDynamiteThrow();
      p.recoilOffset = 3.2;
      if (pSlotIdx >= 0) this.rumblePlayerSlot(pSlotIdx, 40, 0.16, 0.08);
      const throwSpeed = 215;
      this.thrownDynamites.push({
        id: this.nextEntityId++,
        ownerPlayerId: p.id,
        x: mx,
        y: p.y - 4,
        z: 14,
        vx: Math.cos(p.aimAngle) * throwSpeed,
        vy: Math.sin(p.aimAngle) * throwSpeed,
        vz: 132,
        fuseTimer: 2.0,
        maxFuse: 2.0,
        rot: p.aimAngle,
      });
      return;
    }

    if (weaponId === 'flaregun') {
      soundEngine.playFlaregunShoot();
      this.emitLanFx('muzzle', mx, my, { angle: p.aimAngle, weaponId: 'flaregun', count: 6, power: 2.5 });
      p.recoilOffset = 4.6;
      if (pSlotIdx >= 0) this.rumblePlayerSlot(pSlotIdx, 50, 0.22, 0.14);
      if (this.settings.screenShake && this.activeMatchMode !== 'battle') {
        this.screenShake = Math.max(this.screenShake, 2.5);
      }

      const flareSpeed = bulletSpeed * 0.72;
      const flareRange = SHOOT_MAX_RANGE * 0.56;
      this.bullets.push({
        ownerPlayerId: p.id,
        x: mx,
        y: my,
        prevX: mx,
        prevY: my,
        vx: Math.cos(p.aimAngle) * flareSpeed,
        vy: Math.sin(p.aimAngle) * flareSpeed,
        life: flareRange / flareSpeed,
        weaponId: 'flaregun',
        isFlare: true,
        damage: def.damage,
      });

      for (let i = 0; i < 6; i++) {
        const spread = p.aimAngle + (Math.random() - 0.5) * 0.65;
        const spd = 45 + Math.random() * 95;
        this.particles.push({
          x: mx,
          y: my,
          z: 2,
          vx: Math.cos(spread) * spd,
          vy: Math.sin(spread) * spd,
          vz: 12 + Math.random() * 18,
          color: i < 2 ? '#fff59c' : '#ff7a4d',
          size: i < 2 ? 3 : 2,
          life: 0.18,
          maxLife: 0.18,
          kind: 'muzzle',
        });
      }
      return;
    }

    if (weaponId === 'slingshot') {
      soundEngine.playSlingshotShoot();
      this.emitLanFx('muzzle', mx, my, { angle: p.aimAngle, weaponId: 'slingshot', count: 3 });
      p.recoilOffset = 2.6;
      if (pSlotIdx >= 0) this.rumblePlayerSlot(pSlotIdx, 25, 0.12, 0.05);

      const ricochets = this.rollPreparedSlingshotRicochets();
      this.bullets.push({
        ownerPlayerId: p.id,
        x: mx,
        y: my,
        prevX: mx,
        prevY: my,
        vx: Math.cos(p.aimAngle) * bulletSpeed,
        vy: Math.sin(p.aimAngle) * bulletSpeed,
        life: (SHOOT_MAX_RANGE * 0.9) / bulletSpeed,
        weaponId: 'slingshot',
        damage: def.damage,
        isInterrupt: true,
        ricochetsLeft: ricochets,
        ricochetVisitedIds: [],
      });

      for (let i = 0; i < 3; i++) {
        const spread = p.aimAngle + Math.PI + (Math.random() - 0.5) * 0.7;
        const spd = 30 + Math.random() * 45;
        this.particles.push({
          x: mx,
          y: my,
          z: 2,
          vx: Math.cos(spread) * spd,
          vy: Math.sin(spread) * spd,
          vz: 10 + Math.random() * 14,
          color: '#cbd5e1',
          size: 2,
          life: 0.12,
          maxLife: 0.12,
          kind: 'spark',
        });
      }
      return;
    }

    if (weaponId === 'bow') {
      soundEngine.playBowShoot();
      this.emitLanFx('muzzle', mx, my, { angle: p.aimAngle, weaponId: 'bow', count: 3 });
      p.recoilOffset = 3.2;
      if (pSlotIdx >= 0) this.rumblePlayerSlot(pSlotIdx, 35, 0.14, 0.06);

      this.bullets.push({
        ownerPlayerId: p.id,
        x: mx,
        y: my,
        prevX: mx,
        prevY: my,
        vx: Math.cos(p.aimAngle) * bulletSpeed,
        vy: Math.sin(p.aimAngle) * bulletSpeed,
        life: SHOOT_MAX_RANGE / bulletSpeed,
        weaponId: 'bow',
        damage: def.damage,
      });

      for (let i = 0; i < 3; i++) {
        const spread = p.aimAngle + Math.PI + (Math.random() - 0.5) * 0.65;
        const spd = 35 + Math.random() * 55;
        this.particles.push({
          x: mx,
          y: my,
          z: 2,
          vx: Math.cos(spread) * spd,
          vy: Math.sin(spread) * spd,
          vz: 12 + Math.random() * 14,
          color: '#e2ecff',
          size: 2,
          life: 0.14,
          maxLife: 0.14,
          kind: 'spark',
        });
      }
      return;
    }

    if (weaponId === 'crossbow') {
      soundEngine.playCrossbowShoot();
      this.emitLanFx('muzzle', mx, my, { angle: p.aimAngle, weaponId: 'crossbow', count: 4, power: 2.5 });
      p.recoilOffset = 6.0;
      this.applyPreparedWeaponRecoil(p, 'crossbow');
      if (pSlotIdx >= 0) this.rumblePlayerSlot(pSlotIdx, 70, 0.28, 0.18);
      if (this.settings.screenShake && this.activeMatchMode !== 'battle') {
        this.screenShake = Math.max(this.screenShake, 2.5);
      }

      this.bullets.push({
        ownerPlayerId: p.id,
        x: mx,
        y: my,
        prevX: mx,
        prevY: my,
        vx: Math.cos(p.aimAngle) * bulletSpeed,
        vy: Math.sin(p.aimAngle) * bulletSpeed,
        life: SHOOT_MAX_RANGE / bulletSpeed,
        weaponId: 'crossbow',
        isBolt: true,
        damage: def.damage,
      });

      for (let i = 0; i < 4; i++) {
        const spread = p.aimAngle + (Math.random() - 0.5) * 0.5;
        const spd = 45 + Math.random() * 75;
        this.particles.push({
          x: mx,
          y: my,
          z: 2,
          vx: Math.cos(spread) * spd,
          vy: Math.sin(spread) * spd,
          vz: 10 + Math.random() * 16,
          color: i % 2 === 0 ? '#9be8b4' : '#dbe6f5',
          size: 2,
          life: 0.15,
          maxLife: 0.15,
          kind: 'spark',
        });
      }
      return;
    }

    if (weaponId === 'shotgun') {
      soundEngine.playShotgunShoot();
      this.emitLanFx('muzzle', mx, my, { angle: p.aimAngle, weaponId: 'shotgun', count: 12, power: 7 });
      p.recoilOffset = 9.2;
      this.applyPreparedWeaponRecoil(p, 'shotgun');
      if (pSlotIdx >= 0) this.rumblePlayerSlot(pSlotIdx, 120, 0.45, 0.55);
      if (this.settings.screenShake && this.activeMatchMode !== 'battle') {
        this.screenShake = Math.max(this.screenShake, 8.0);
      }

      const spreadAngles = this.getPreparedShotgunSpreadAngles(
        p.aimAngle,
        def.pellets ?? 3,
        def.spreadConeDeg ?? 35
      );
      const shotgunRange = SHOOT_MAX_RANGE * 0.62;
      for (const ang of spreadAngles) {
        this.bullets.push({
          ownerPlayerId: p.id,
          x: mx,
          y: my,
          prevX: mx,
          prevY: my,
          vx: Math.cos(ang) * bulletSpeed,
          vy: Math.sin(ang) * bulletSpeed,
          life: shotgunRange / bulletSpeed,
          weaponId: 'shotgun',
          isPellet: true,
          damage: def.damage,
        });
      }

      this.attractNearbyZombiesOnGunshot(p.x, p.y, 'shotgun');

      const coneRad = ((def.spreadConeDeg ?? 35) * Math.PI) / 180;
      for (let i = 0; i < 12; i++) {
        const spread = p.aimAngle + (Math.random() - 0.5) * coneRad * 1.15;
        const spd = 90 + Math.random() * 170;
        this.particles.push({
          x: mx,
          y: my,
          z: 2,
          vx: Math.cos(spread) * spd,
          vy: Math.sin(spread) * spd,
          vz: Math.random() * 28,
          color: i < 4 ? '#fff4b0' : i < 9 ? '#ff9329' : '#c9d1de',
          size: i < 4 ? 4 : 2,
          life: 0.16 + Math.random() * 0.09,
          maxLife: 0.25,
          kind: i < 9 ? 'muzzle' : 'smoke',
        });
      }
      return;
    }

    soundEngine.playShot();
    this.emitLanFx('muzzle', mx, my, { angle: p.aimAngle, weaponId: 'starter', count: 6, power: 3.5 });
    p.recoilOffset = 6.4;
    if (pSlotIdx >= 0) this.rumblePlayerSlot(pSlotIdx, 55, 0.22, 0.12);
    if (this.settings.screenShake && this.activeMatchMode !== 'battle') {
      this.screenShake = Math.max(this.screenShake, 4.0);
    }

    this.bullets.push({
      ownerPlayerId: p.id,
      x: mx,
      y: my,
      prevX: mx,
      prevY: my,
      vx: Math.cos(p.aimAngle) * bulletSpeed,
      vy: Math.sin(p.aimAngle) * bulletSpeed,
      life: SHOOT_MAX_RANGE / bulletSpeed,
      weaponId: 'starter',
      damage: def.damage,
    });

    for (let i = 0; i < 6; i++) {
      const spread = p.aimAngle + (Math.random() - 0.5) * 0.7;
      const spd = 60 + Math.random() * 130;
      this.particles.push({
        x: mx,
        y: my,
        z: 2,
        vx: Math.cos(spread) * spd,
        vy: Math.sin(spread) * spd,
        vz: Math.random() * 24,
        color: i < 3 ? '#fff3a1' : '#ff8c2b',
        size: i < 2 ? 3 : 2,
        life: 0.14 + Math.random() * 0.08,
        maxLife: 0.22,
        kind: 'muzzle',
      });
    }
  }

  private updateBullets(dt: number) {
    const alive: Bullet[] = [];
    const ffActive = this.isFriendlyFireActive();

    const projDt = this.isExtraCheatActive('camera_lenta') ? dt * 0.5 : dt;
    for (const b of this.bullets) {
      b.prevX = b.x;
      b.prevY = b.y;
      b.x += b.vx * projDt;
      b.y += b.vy * projDt;
      b.life -= projDt;

      const isFlare = b.weaponId === 'flaregun' || Boolean(b.isFlare);
      if (isFlare && (b.life <= 0 || b.x < 36 || b.x > this.width - 36 || b.y < 40 || b.y > this.height - 36)) {
        const landX = Math.max(40, Math.min(this.width - 40, b.x));
        const landY = Math.max(44, Math.min(this.height - 40, b.y));
        this.spawnPreparedGroundFire(
          landX,
          landY,
          b.ownerPlayerId,
          getWeaponDefinition('flaregun').groundFireSeconds ?? 8.0
        );
        soundEngine.playFlareSizzle();
        this.spawnHitSparks(landX, landY, '#ff9d24');
        continue;
      }

      if (b.life <= 0 || b.x < -20 || b.x > this.width + 20 || b.y < -20 || b.y > this.height + 20) {
        continue;
      }

      let hitSolid = false;
      if (this.dlc1Statues.length > 0) {
        for (const st of this.dlc1Statues) {
          const dx = b.x - st.x;
          const dy = b.y - st.y;
          if (dx * dx + dy * dy <= 16 * 16) {
            hitSolid = true;
            this.spawnHitSparks(b.x, b.y, '#b0bac9');
            break;
          }
        }
      }
      if (!hitSolid && this.customDlcCabins.length > 0) {
        for (const cab of this.customDlcCabins) {
          if (
            Math.abs(b.x - cab.x) <= (cab.wallHalfW || 62) &&
            Math.abs(b.y - cab.y) <= (cab.wallHalfH || 28)
          ) {
            hitSolid = true;
            this.spawnHitSparks(b.x, b.y, '#855836');
            break;
          }
        }
      }
      if (!hitSolid && this.isDlc3Active() && this.dlc3State) {
        for (const car of this.dlc3State.cars) {
          if (car.state === 'wrecked') continue;
          const dx = b.x - car.x;
          const dy = b.y - car.y;
          const cos = Math.cos(-car.angle);
          const sin = Math.sin(-car.angle);
          const lx = dx * cos - dy * sin;
          const ly = dx * sin + dy * cos;
          if (Math.abs(lx) <= car.width * 0.5 && Math.abs(ly) <= car.height * 0.5) {
            hitSolid = true;
            this.damageDlc3Car(car, Math.max(1, b.damage ?? 1), b.x, b.y);
            break;
          }
        }
      }
      if (!hitSolid) {
        for (let oi = 0; oi < this.obstacles.length; oi++) {
          const obs = this.obstacles[oi];
          if (obs.kind === 'fallen_trunk') continue;
          const isRectProp =
            obs.kind === 'camp_van' ||
            obs.kind === 'camp_table' ||
            obs.kind === 'dlc_cabin_wall' ||
            obs.kind === 'dlc3_car';
          const hitObs = isRectProp
            ? Math.abs(b.x - obs.x) <= (obs.halfW ?? obs.radius) &&
              Math.abs(b.y - obs.y) <= (obs.halfH ?? 12)
            : (() => {
                const hitR = obs.kind === 'pine' ? 9 : obs.radius;
                const dx = b.x - obs.x;
                const dy = b.y - obs.y;
                return dx * dx + dy * dy <= hitR * hitR;
              })();
          if (hitObs) {
            hitSolid = true;
            if (obs.kind === 'snowman') {
              const shooter = this.players.find((pl) => pl.id === b.ownerPlayerId);
              this.damageSnowman(oi, shooter?.x ?? b.prevX, shooter?.y ?? b.prevY);
            } else if (obs.kind === 'barrel') {
              this.damageBarrel(oi, b.ownerPlayerId);
            } else {
              this.spawnHitSparks(
                b.x,
                b.y,
                isFlare
                  ? '#ff9d24'
                  : obs.kind === 'rock' ||
                      obs.kind === 'tombstone' ||
                      obs.kind === 'car' ||
                      obs.kind === 'moto' ||
                      obs.kind === 'camp_van' ||
                      obs.kind === 'camp_cooler' ||
                      obs.kind === 'dlc3_car' ||
                      obs.kind === 'dlc3_lamp' ||
                      obs.kind === 'dlc3_statue'
                    ? '#b0bac9'
                    : '#855836'
              );
            }
            break;
          }
        }
      }
      if (hitSolid) {
        if (isFlare) {
          const landX = Math.max(40, Math.min(this.width - 40, b.prevX));
          const landY = Math.max(44, Math.min(this.height - 40, b.prevY));
          this.spawnPreparedGroundFire(
            landX,
            landY,
            b.ownerPlayerId,
            getWeaponDefinition('flaregun').groundFireSeconds ?? 8.0
          );
          soundEngine.playFlareSizzle();
        }
        continue;
      }

      const isNail = b.weaponId === 'nailgun' || Boolean(b.isNail);
      const isWeaponRuleProjectile =
        b.weaponId === 'bow' ||
        b.weaponId === 'crossbow' ||
        b.weaponId === 'shotgun' ||
        b.weaponId === 'slingshot' ||
        isNail ||
        isFlare ||
        Boolean(b.isBolt) ||
        Boolean(b.isPellet);
      if (ffActive || isWeaponRuleProjectile) {
        let hitTeammate = false;
        for (const pl of this.players) {
          if (pl.id === b.ownerPlayerId || !pl.alive || pl.downed || pl.eliminated || pl.invulnTimer > 0) {
            continue;
          }
          const dx = b.x - pl.x;
          const dy = b.y - (pl.y - 12);
          if (dx * dx + dy * dy <= 15 * 15) {
            hitTeammate = true;
            const immuneCheat = this.isInfiniteHealthCheatActive() && !pl.isBot;
            if (isWeaponRuleProjectile) {
              if (!immuneCheat) {
                const attacker = this.players.find((att) => att.id === b.ownerPlayerId);
                if (attacker) {
                  const pushPx =
                    b.weaponId === 'shotgun' || b.isPellet
                      ? 36
                      : b.weaponId === 'slingshot' || isNail || isFlare
                        ? 16
                        : 18;
                  this.applyPreparedWeaponFriendlyHit(attacker, pl, pushPx, isFlare);
                } else if (isFlare) {
                  this.damagePlayerByAmount(pl, 1, b.prevX, b.prevY, b.ownerPlayerId);
                }
              }
              if (isFlare) {
                const landX = Math.max(40, Math.min(this.width - 40, b.x));
                const landY = Math.max(44, Math.min(this.height - 40, b.y));
                this.spawnPreparedGroundFire(
                  landX,
                  landY,
                  b.ownerPlayerId,
                  getWeaponDefinition('flaregun').groundFireSeconds ?? 8.0
                );
                soundEngine.playFlareSizzle();
                if (!immuneCheat) {
                  this.spawnFloatingText(pl.x, pl.y - 28, tx('QUEIMOU!', 'BURNED!'), '#ff7a4d');
                }
              }
            } else if (ffActive && !immuneCheat) {
              this.damagePlayerByAmount(pl, 1, b.prevX, b.prevY, b.ownerPlayerId);
            }
            break;
          }
        }
        if (hitTeammate) continue;
      }

      let hitZombie: Zombie | null = null;
      for (const z of this.zombies) {
        if (z.emergeTimer > 0 || z.hp <= 0) continue;
        if (b.ricochetVisitedIds?.includes(z.id)) continue;
        const dx = b.x - z.x;
        const dy = b.y - (z.y - 12);
        const hitR = z.kind === 'brute' ? 24 : 19;
        if (dx * dx + dy * dy <= hitR * hitR) {
          hitZombie = z;
          break;
        }
      }

      if (hitZombie) {
        const mag = Math.hypot(b.vx, b.vy) || 1;
        const bulletOriginX = hitZombie.x - (b.vx / mag) * 40;
        const bulletOriginY = hitZombie.y - (b.vy / mag) * 40;
        const dmg = b.damage ?? 1;
        let didPin = false;

        if (b.isBolt && this.hasObstacleBehindZombieForPin(hitZombie, b.vx, b.vy)) {
          didPin = true;
          hitZombie.pinnedTimer = getWeaponDefinition('crossbow').pinSeconds ?? 1.5;
          hitZombie.pinnedByNail = false;
          soundEngine.playBoltPin();
          this.spawnHitSparks(hitZombie.x, hitZombie.y - 14, '#8ee8ff');
          if (hitZombie.hp - dmg > 0) {
            this.spawnFloatingText(hitZombie.x, hitZombie.y - 28, tx('PREGADO!', 'PINNED!'), '#8ee8ff');
          }
        }

        if (isNail) {
          const nailDef = getWeaponDefinition('nailgun');
          const required = nailDef.pinRequiredHits ?? 3;
          hitZombie.nailHits = (hitZombie.nailHits ?? 0) + 1;
          if (hitZombie.nailHits >= required) {
            hitZombie.nailHits = 0;
            didPin = true;
            hitZombie.pinnedTimer = Math.max(
              hitZombie.pinnedTimer ?? 0,
              nailDef.pinSeconds ?? 1.0
            );
            hitZombie.pinnedByNail = true;
            soundEngine.playBoltPin();
            this.spawnHitSparks(hitZombie.x, hitZombie.y - 14, '#ffd15c');
            if (hitZombie.hp - dmg > 0) {
              this.spawnFloatingText(hitZombie.x, hitZombie.y - 28, tx('PREGADO!', 'PINNED!'), '#ffd15c');
            }
          }
        }

        if (isFlare) {
          const wasBurning = hitZombie.burnTimer > 0;
          hitZombie.burnTimer = Math.max(hitZombie.burnTimer, 3.0);
          if (!wasBurning) {
            hitZombie.burnTickTimer = 0.6;
          }
          hitZombie.burnDamage = Math.max(hitZombie.burnDamage || 0, 1);
        }

        const knockForce = didPin
          ? isNail
            ? 0
            : 45
          : isNail
            ? 40
            : isFlare
              ? 60
              : b.weaponId === 'shotgun' || b.isPellet
                ? getWeaponDefinition('shotgun').knockbackDesignPx * ARENA_RENDER_SCALE * 8.5
                : b.weaponId === 'slingshot'
                  ? 85
                  : 170;

        const wasChargingSpit =
          b.weaponId === 'slingshot' &&
          hitZombie.kind === 'spitter' &&
          (hitZombie.specialTimer ?? 0) > 0;

        this.hitZombie(
          hitZombie,
          dmg,
          bulletOriginX,
          bulletOriginY,
          b.ownerPlayerId,
          (b.vx / mag) * knockForce,
          (b.vy / mag) * knockForce,
          didPin
            ? isNail
              ? '#ffd15c'
              : '#8ee8ff'
            : isNail
              ? '#dbe3ee'
              : isFlare
                ? '#ff7a4d'
                : b.weaponId === 'slingshot'
                  ? '#cbd5e1'
                  : b.weaponId === 'shotgun' || b.isPellet
                    ? '#ffae42'
                    : b.weaponId === 'bow'
                      ? '#f5e2a8'
                      : hitZombie.kind === 'gnawer'
                        ? '#d9a45b'
                        : '#76b058'
        );

        if (isFlare) {
          const landX = Math.max(40, Math.min(this.width - 40, hitZombie.x));
          const landY = Math.max(44, Math.min(this.height - 40, hitZombie.y));
          this.spawnPreparedGroundFire(
            landX,
            landY,
            b.ownerPlayerId,
            getWeaponDefinition('flaregun').groundFireSeconds ?? 8.0
          );
          soundEngine.playFlareSizzle();
        }

        if (b.weaponId === 'slingshot') {
          const bounced = this.applyPreparedSlingshotHit(b, hitZombie);
          if (wasChargingSpit && hitZombie.hp > 0) {
            hitZombie.specialTimer = 0;
            hitZombie.attackCooldown = Math.max(hitZombie.attackCooldown ?? 0, 1.0);
            this.spawnFloatingText(hitZombie.x, hitZombie.y - 28, tx('INTERROMPIDO!', 'INTERRUPTED!'), '#e2e8f0');
          }
          if (bounced) {
            b.life = Math.min(Math.max(b.life, 0.14), 0.22);
            soundEngine.playSlingshotRicochet();
            this.spawnHitSparks(hitZombie.x, hitZombie.y - 12, '#e2e8f0');
            alive.push(b);
            continue;
          }
        }
        continue;
      }

      alive.push(b);
    }

    this.bullets = alive;
  }

  private recordWeaponUsedInRun(player: Player, weaponId: WeaponId | null | undefined) {
    if (!weaponId || player.isBot) return;
    if (weaponId === 'starter' || weaponId === 'axe' || weaponId === 'torch') return;
    this.usedWeaponsInCurrentRun.add(weaponId);
  }

  private spawnRandomRandomPoolWeapon(x: number, y: number): boolean {
    if (
      this.activeMatchMode === 'graveyard' ||
      Boolean(this.activeDlcId) ||
      this.activeMatchMode === 'solo' ||
      this.activeMatchMode === 'coop' ||
      this.activeMatchMode === 'city'
    ) {
      return false;
    }

    const meleeOnly = this.isMeleeOnlyModifierActive();

    const pool = getImplementedBuildWeapons().filter(
      (w) =>
        w.id !== 'axe' &&
        w.id !== 'torch' &&
        w.id !== 'starter' &&
        !(meleeOnly && w.removedByMeleeOnly)
    );
    if (pool.length === 0) return false;

    const chosen =
      pool.length > 0
        ? pool[Math.floor(this.matchRng() * pool.length)]
        : getWeaponDefinition('starter');
    this.groundWeapons.push({
      id: this.nextEntityId++,
      weaponId: chosen.id,
      x: Math.max(44, Math.min(this.width - 44, x)),
      y: Math.max(48, Math.min(this.height - 44, y)),
      bobPhase: this.matchRng() * Math.PI * 2,
      life: chosen.neverDespawnsOnGround ? null : rollItemDespawnSeconds(this.matchRng),
    });
    soundEngine.playPickup(2);
    this.spawnFloatingText(x, y - 26, chosen.name.toUpperCase(), '#7dd3fc');
    return true;
  }

  private shatterSnowman(x: number, y: number) {
    for (let i = 0; i < 16; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y - 10 + (Math.random() - 0.5) * 10,
        z: 4 + Math.random() * 12,
        vx: (Math.random() - 0.5) * 145,
        vy: (Math.random() - 0.5) * 110,
        vz: 42 + Math.random() * 64,
        color: i % 4 === 0 ? '#c93832' : i % 3 === 0 ? '#9bb5cf' : '#f2f8ff',
        size: i % 2 === 0 ? 4 : 3,
        life: 0.45 + Math.random() * 0.2,
        maxLife: 0.65,
        kind: 'wood',
      });
    }
    const droppedWeapon = this.spawnRandomRandomPoolWeapon(x, y);
    if (!droppedWeapon) {
      const fallbackKind: DropKind = this.matchRng() < 0.3 ? 'heart' : 'charcoal';
      this.items.push({
        id: this.nextEntityId++,
        x: Math.max(44, Math.min(this.width - 44, x)),
        y: Math.max(48, Math.min(this.height - 44, y)),
        kind: fallbackKind,
        bobPhase: this.matchRng() * Math.PI * 2,
        life: rollItemDespawnSeconds(this.matchRng),
      });
      soundEngine.playPickup(0);
    }
  }

  private breakBarrel(x: number, y: number, attackerPlayerId: number | null = null) {
    if (attackerPlayerId !== null) {
      const attacker = this.players.find((pl) => pl.id === attackerPlayerId);
      if (attacker) {
        attacker.barrelsBroken = (attacker.barrelsBroken ?? 0) + 1;
      }
    }
    for (let i = 0; i < 16; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y - 8 + (Math.random() - 0.5) * 10,
        z: 4 + Math.random() * 12,
        vx: (Math.random() - 0.5) * 155,
        vy: (Math.random() - 0.5) * 120,
        vz: 44 + Math.random() * 68,
        color: i % 4 === 0 ? '#7a8494' : i % 2 === 0 ? '#b47b48' : '#704724',
        size: i % 2 === 0 ? 4 : 3,
        life: 0.42 + Math.random() * 0.2,
        maxLife: 0.62,
        kind: 'wood',
      });
    }
    this.spawnRandomRandomPoolWeapon(x, y);
  }

  private damageBarrel(obsIndex: number, attackerPlayerId: number | null) {
    const obs = this.obstacles[obsIndex];
    if (!obs || obs.kind !== 'barrel') return;
    if ((obs.fleeHitCooldown ?? 0) > 0) return;
    obs.fleeHitCooldown = 0.06;
    obs.hp = (obs.hp ?? 2) - 1;
    obs.hitFlash = 0.16;
    soundEngine.playChop();
    this.spawnHitSparks(obs.x, obs.y - 12, '#d49a5d');
    if (obs.hp <= 0) {
      this.obstacles.splice(obsIndex, 1);
      this.lanObstacleRev += 1;
      this.breakBarrel(obs.x, obs.y, attackerPlayerId);
    }
  }

  private damageSnowman(obsIndex: number, attackerX: number, attackerY: number) {
    const obs = this.obstacles[obsIndex];
    if (!obs || obs.kind !== 'snowman') return;
    if ((obs.fleeHitCooldown ?? 0) > 0) return;
    obs.fleeHitCooldown = 0.08;
    obs.hp = (obs.hp ?? 3) - 1;
    obs.hitFlash = 0.18;
    soundEngine.playChop();
    this.spawnHitSparks(obs.x, obs.y - 16, '#e6f3ff');
    if (obs.hp <= 0) {
      this.obstacles.splice(obsIndex, 1);
      this.lanObstacleRev += 1;
      this.shatterSnowman(obs.x, obs.y);
    } else {
      obs.fleeTimer = 2.0;
      obs.fleeFromX = attackerX;
      obs.fleeFromY = attackerY;
    }
  }

  private getGameHourSeconds(): number {
    if (this.isEndlessMatch()) return 60;
    return Math.max(20, (this.roundDurationSeconds || 540) / 9);
  }

  private updateSnowmen(dt: number) {
    const runnerSpeed =
      (getZombieDefinition('runner').speedDesignPx ?? 62) * ARENA_RENDER_SCALE;
    const isCity = this.isCityScenario() || this.isBattleCityScenario();

    for (const obs of this.obstacles) {
      if (obs.kind !== 'snowman') continue;
      if (obs.fleeHitCooldown && obs.fleeHitCooldown > 0) {
        obs.fleeHitCooldown = Math.max(0, obs.fleeHitCooldown - dt);
      }
      if (!obs.fleeTimer || obs.fleeTimer <= 0) continue;

      obs.fleeTimer = Math.max(0, obs.fleeTimer - dt);
      const fx = obs.fleeFromX ?? obs.x;
      const fy = obs.fleeFromY ?? obs.y;
      let dx = obs.x - fx;
      let dy = obs.y - fy;
      let dist = Math.hypot(dx, dy);
      if (dist < 0.5) {
        const ang = (obs.variant % 8) * (Math.PI / 4);
        dx = Math.cos(ang);
        dy = Math.sin(ang);
        dist = 1;
      }
      obs.x = Math.max(40, Math.min(this.width - 40, obs.x + (dx / dist) * runnerSpeed * dt));
      obs.y = Math.max(46, Math.min(this.height - 40, obs.y + (dy / dist) * runnerSpeed * dt));

      // Keep fleeing snowman clear of statues, campfire, woodpiles, and other obstacles
      for (const st of this.cityStatues) {
        if (st.destroyed) continue;
        const sdx = obs.x - st.x;
        const sdy = obs.y - st.y;
        const sd2 = sdx * sdx + sdy * sdy;
        const minD = 19 + obs.radius;
        if (sd2 < minD * minD && sd2 > 0.001) {
          const sd = Math.sqrt(sd2);
          obs.x = st.x + (sdx / sd) * minD;
          obs.y = st.y + (sdy / sd) * minD;
        }
      }
      for (const bf of this.battleCampfires) {
        const cdx = obs.x - bf.x;
        const cdy = obs.y - bf.y;
        const cd2 = cdx * cdx + cdy * cdy;
        const minC = 23 + obs.radius;
        if (cd2 < minC * minC && cd2 > 0.001) {
          const cd = Math.sqrt(cd2);
          obs.x = bf.x + (cdx / cd) * minC;
          obs.y = bf.y + (cdy / cd) * minC;
        }
      }
      if (!isCity && this.activeMatchMode !== 'battle') {
        const cdx = obs.x - this.editorCampfire.x;
        const cdy = obs.y - this.editorCampfire.y;
        const cd2 = cdx * cdx + cdy * cdy;
        const minC = 23 + obs.radius;
        if (cd2 < minC * minC && cd2 > 0.001) {
          const cd = Math.sqrt(cd2);
          obs.x = this.editorCampfire.x + (cdx / cd) * minC;
          obs.y = this.editorCampfire.y + (cdy / cd) * minC;
        }
      }
      for (const other of this.obstacles) {
        if (other === obs) continue;
        const odx = obs.x - other.x;
        const ody = obs.y - other.y;
        const od2 = odx * odx + ody * ody;
        const minO = obs.radius + other.radius;
        if (od2 < minO * minO && od2 > 0.001) {
          const od = Math.sqrt(od2);
          obs.x = other.x + (odx / od) * minO;
          obs.y = other.y + (ody / od) * minO;
        }
      }
      obs.x = Math.max(40, Math.min(this.width - 40, obs.x));
      obs.y = Math.max(46, Math.min(this.height - 40, obs.y));
    }
  }

  private updateSnowstorm(dt: number) {
    const isCity = this.isCityScenario() || this.isBattleCityScenario();
    const showAmbientSnow = isCity || this.isExtraCheatActive('nevasca');
    if (showAmbientSnow && this.status === 'PLAYING') {
      if (this.cityAmbientSnowflakes.length === 0) {
        for (let i = 0; i < 64; i++) {
          this.cityAmbientSnowflakes.push({
            x: Math.random() * this.width,
            y: Math.random() * this.height,
            vx: -10 + Math.random() * 20,
            vy: 18 + Math.random() * 24,
            size: Math.random() < 0.7 ? 2 : 3,
            alpha: 0.42 + Math.random() * 0.45,
            swayPhase: Math.random() * Math.PI * 2,
          });
        }
      }
      for (const f of this.cityAmbientSnowflakes) {
        f.swayPhase += dt * 1.45;
        f.x += (f.vx + Math.sin(f.swayPhase) * 10) * dt;
        f.y += f.vy * dt;
        if (f.y > this.height + 6) {
          f.y = -6;
          f.x = Math.random() * this.width;
        }
        if (f.x < -8) f.x = this.width + 8;
        if (f.x > this.width + 8) f.x = -8;
      }
    } else if (!showAmbientSnow && this.cityAmbientSnowflakes.length > 0) {
      this.cityAmbientSnowflakes = [];
    }

    if (this.isCityStage(1)) {
      this.snowstormTimer = 0;
      this.snowstormIntensity = 0;
      return;
    }
    const enabled =
      isCity ||
      (this.activeMatchMode === 'custom' && Boolean(this.activeSandboxRules.allowSnowstorm));
    if (!enabled) {
      this.snowstormTimer = 0;
      this.snowstormIntensity = Math.max(0, this.snowstormIntensity - dt * 1.5);
      return;
    }

    const hourSec = this.getGameHourSeconds();
    if (this.snowstormTimer > 0) {
      this.snowstormTimer = Math.max(0, this.snowstormTimer - dt);
      this.snowstormIntensity = Math.min(1, this.snowstormIntensity + dt * 0.85);
      this.snowstormSoundTimer -= dt;
      if (this.snowstormSoundTimer <= 0) {
        this.snowstormSoundTimer = 6.5 + Math.random() * 4.5;
        soundEngine.playSnowstormGust();
      }
      if (this.snowstormTimer <= 0) {
        this.snowstormCooldownTimer = (2.0 + this.matchRng() * 1.6) * hourSec;
        this.spawnFloatingText(this.width / 2, 72, tx('NEVASCA PASSOU', 'BLIZZARD PASSED'), '#cfe6ff');
      }
    } else {
      this.snowstormIntensity = Math.max(0, this.snowstormIntensity - dt * 0.55);
      this.snowstormCooldownTimer -= dt;
      if (this.snowstormCooldownTimer <= 0) {
        if (this.matchRng() < 0.55) {
          const hours = this.matchRng() < 0.55 ? 1 : 2;
          this.snowstormTimer = hours * hourSec;
          this.snowstormSoundTimer = 0.2;
          soundEngine.playSnowstormGust();
          this.spawnFloatingText(this.width / 2, 72, tx(`CHUVA DE NEVE! (${hours}H)`, `SNOWSTORM! (${hours}H)`), '#bae6fd');
        } else {
          this.snowstormCooldownTimer = 28 + this.matchRng() * 22;
        }
      }
    }
  }

  private spawnRedImpala(forcedY?: number, forcedDir?: 1 | -1) {
    const dir: 1 | -1 = forcedDir ?? (this.matchRng() < 0.5 ? 1 : -1);
    let laneY = forcedY;
    if (laneY === undefined) {
      if (this.activeImpalaSpawns.length > 0) {
        const pick = this.activeImpalaSpawns[Math.floor(this.matchRng() * this.activeImpalaSpawns.length)];
        laneY = pick.y;
      } else if (this.isCityScenario() || this.isBattleCityScenario()) {
        // City maps reserve the center street divider as a guaranteed safe driving corridor for the Impala
        laneY = Math.round(this.height / 2);
      } else {
        laneY = 148 + this.matchRng() * (this.height - 296);
        for (let attempt = 0; attempt < 8; attempt++) {
          const candidate = Math.round(134 + this.matchRng() * (this.height - 268));
          if (!this.cityStatues.some((st) => Math.abs(st.y - candidate) < 50)) {
            laneY = candidate;
            break;
          }
        }
      }
    }
    const runnerSpeed = (getZombieDefinition('runner').speedDesignPx ?? 62) * ARENA_RENDER_SCALE;
    const citySpeedBoost = this.isCityScenario() || this.isBattleCityScenario() ? 3 : 1;
    const speedMult = (this.isCityStage(3) ? 2 : 1) * citySpeedBoost;
    const targetSpeed = (runnerSpeed + 5 * ARENA_RENDER_SCALE) * speedMult;
    const car: RedImpala = {
      id: this.nextEntityId++,
      x: dir === 1 ? -54 : this.width + 54,
      y: Math.round(laneY),
      dir,
      speed: 52 * speedMult,
      targetSpeed,
      warningTimer: 0.95,
      hitZombieIds: [],
      hitPlayerIds: [],
    };
    this.redImpalas.push(car);
    soundEngine.playCarHorn();
    this.spawnFloatingText(
      dir === 1 ? 82 : this.width - 82,
      Math.max(54, car.y - 26),
      'IMPALA!',
      '#ff5247'
    );
  }

  private updateRedImpalas(dt: number) {
    const isCity = this.isCityScenario() || this.isBattleCityScenario();
    const enabled =
      isCity ||
      (this.activeMatchMode === 'custom' && Boolean(this.activeSandboxRules.allowRedImpala)) ||
      this.activeImpalaSpawns.length > 0;
    if (enabled && !this.redImpalaDestroyedThisRun) {
      this.redImpalaCooldownTimer -= dt;
      if (this.redImpalaCooldownTimer <= 0) {
        if (this.redImpalas.length === 0 && (this.activeImpalaSpawns.length > 0 || this.matchRng() < 0.48)) {
          this.spawnRedImpala();
          this.redImpalaCooldownTimer = 34 + this.matchRng() * 28;
        } else {
          this.redImpalaCooldownTimer = 18 + this.matchRng() * 14;
        }
      }
    }

    if (this.redImpalas.length === 0) return;

    const remaining: RedImpala[] = [];
    let smashedStaticObstacle = false;
    const impalaAccel = (this.isCityStage(3) ? 390 : 195) * (isCity ? 3 : 1);

    for (const car of this.redImpalas) {
      if (car.warningTimer > 0) {
        car.warningTimer = Math.max(0, car.warningTimer - dt);
        remaining.push(car);
        continue;
      }

      car.speed = Math.min(car.targetSpeed, car.speed + impalaAccel * dt);
      car.x += car.dir * car.speed * dt;

      if (Math.random() < dt * 26) {
        this.particles.push({
          x: car.x - car.dir * 36,
          y: car.y + (Math.random() - 0.5) * 14,
          z: 3,
          vx: -car.dir * (30 + Math.random() * 40),
          vy: (Math.random() - 0.5) * 24,
          vz: 14 + Math.random() * 18,
          color: Math.random() < 0.5 ? '#dcebfa' : '#9aa5ba',
          size: 3,
          life: 0.3,
          maxLife: 0.3,
          kind: 'smoke',
        });
      }

      // Zombie roadkill: Brutamontes is the ONLY zombie not insta-killed
      for (const z of this.zombies) {
        if (z.hp <= 0 || z.emergeTimer > 0 || car.hitZombieIds.includes(z.id)) continue;
        const dx = Math.abs(z.x - car.x);
        const dy = Math.abs(z.y - car.y);
        const extra = z.kind === 'brute' ? 8 : 0;
        if (dx <= 36 + extra && dy <= 20 + extra) {
          car.hitZombieIds.push(z.id);
          if (z.kind === 'brute') {
            const nonLethal = Math.min(Math.max(0, z.hp - 1), 3);
            z.hp = Math.max(1, z.hp - nonLethal);
            z.hitFlash = 0.14;
            z.knockX = car.dir * 180;
            z.knockY = (z.y >= car.y ? 1 : -1) * 210;
            soundEngine.playPanClang();
            this.spawnHitSparks(z.x, z.y - 12, '#ffb74d');
            this.spawnFloatingText(z.x, z.y - 30, tx('RESISTIU!', 'RESISTED!'), '#ffb74d');
          } else {
            z.hp = 0;
            z.hitFlash = 0;
            z.knockX = car.dir * 260;
            z.knockY = (z.y >= car.y ? 1 : -1) * 140;
            soundEngine.playZombieHit();
            this.spawnHitSparks(z.x, z.y - 12, '#ff5247');
          }
          if (this.settings.screenShake && this.activeMatchMode !== 'battle') {
            this.screenShake = Math.max(this.screenShake, 6);
          }
        }
      }

      // Player hit: always loses half current HP; if only 1 heart left, dies
      for (const p of this.players) {
        if (!p.alive || p.downed || p.eliminated || car.hitPlayerIds.includes(p.id)) continue;
        const dx = Math.abs(p.x - car.x);
        const dy = Math.abs(p.y - car.y);
        if (dx <= 35 && dy <= 20) {
          car.hitPlayerIds.push(p.id);
          const dmg = Math.max(1, Math.ceil(p.hp / 2));
          this.damagePlayerByAmount(p, dmg, car.x, car.y - (p.y >= car.y ? -22 : 22), null);
          p.knockVx = car.dir * 145;
          p.knockVy = (p.y >= car.y ? 1 : -1) * 280;
        }
      }

      // Smash snowmen & any road obstacles in the Impala's lane (keep indestructible chests)
      let impalaExploded = false;
      for (let oi = this.obstacles.length - 1; oi >= 0; oi--) {
        const obs = this.obstacles[oi];
        if (obs.kind === 'chest') continue;
        const dx = Math.abs(obs.x - car.x);
        const dy = Math.abs(obs.y - car.y);
        if (dx <= 32 + obs.radius * 0.55 && dy <= 16 + obs.radius * 0.55) {
          this.obstacles.splice(oi, 1);
          this.lanObstacleRev += 1;
          if (
            !this.isExtraCheatActive('blindado') &&
            (obs.kind === 'car' || obs.kind === 'dlc3_car' || obs.kind === 'camp_van')
          ) {
            impalaExploded = true;
            this.redImpalaDestroyedThisRun = true;
            smashedStaticObstacle = true;
            const ex = Math.round((car.x + obs.x) * 0.5);
            const ey = Math.round((car.y + obs.y) * 0.5);
            soundEngine.playDynamiteExplode();
            if (this.settings.screenShake && this.activeMatchMode !== 'battle') {
              this.screenShake = Math.max(this.screenShake, 20);
            }
            this.spawnFloatingText(ex, ey - 32, tx('IMPALA EXPLODIU!', 'IMPALA EXPLODED!'), '#ff6b4a');
            this.emitLanFx('explosion', ex, ey, { radius: 165, power: 18, count: 30 });
            this.lightPulses.push({
              x: ex,
              y: ey,
              radius: 24,
              maxRadius: 135,
              life: 0.72,
              maxLife: 0.72,
              blue: false,
            });
            for (let k = 0; k < 32; k++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 65 + Math.random() * 195;
              this.particles.push({
                x: ex + (Math.random() - 0.5) * 18,
                y: ey + (Math.random() - 0.5) * 14,
                z: 8 + Math.random() * 14,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                vz: 50 + Math.random() * 85,
                color: k % 3 === 0 ? '#fff08a' : k % 3 === 1 ? '#ff7b24' : '#3a3f4b',
                size: k % 4 === 0 ? 5 : 3,
                life: 0.55 + Math.random() * 0.35,
                maxLife: 0.9,
                kind: k % 3 === 2 ? 'smoke' : 'ember',
              });
            }
            for (const z of this.zombies) {
              if (z.hp <= 0 || z.emergeTimer > 0) continue;
              const zd = Math.hypot(z.x - ex, z.y - ey);
              if (zd <= 96) {
                z.burnTimer = 3.0;
                z.burnDamage = 1;
                this.hitZombie(z, 6, ex, ey, null, ((z.x - ex) / (zd || 1)) * 280, ((z.y - ey) / (zd || 1)) * 280, '#ff8c33');
              }
            }
            for (const p of this.players) {
              if (!p.alive || p.downed || p.eliminated) continue;
              const pd = Math.hypot(p.x - ex, p.y - ey);
              if (pd <= 86) {
                this.damagePlayerByAmount(p, 2, ex, ey, null);
              }
            }
            break;
          } else if (obs.kind === 'snowman') {
            this.shatterSnowman(obs.x, obs.y);
          } else if (obs.kind === 'barrel') {
            this.breakBarrel(obs.x, obs.y, null);
          } else {
            smashedStaticObstacle = true;
            soundEngine.playChop();
            this.spawnHitSparks(obs.x, obs.y - 10, '#cfd7e6');
            for (let k = 0; k < 10; k++) {
              this.particles.push({
                x: obs.x + (Math.random() - 0.5) * 16,
                y: obs.y - 6,
                z: 6 + Math.random() * 10,
                vx: car.dir * (70 + Math.random() * 110),
                vy: (Math.random() - 0.5) * 120,
                vz: 38 + Math.random() * 52,
                color: k % 2 === 0 ? '#788496' : '#c93832',
                size: 3,
                life: 0.42,
                maxLife: 0.42,
                kind: 'wood',
              });
            }
          }
          if (this.settings.screenShake && this.activeMatchMode !== 'battle') {
            this.screenShake = Math.max(this.screenShake, 7.5);
          }
        }
      }

      if (!impalaExploded && ((car.dir === 1 && car.x <= this.width + 95) || (car.dir === -1 && car.x >= -95))) {
        remaining.push(car);
      }
    }

    this.redImpalas = remaining;

    if (smashedStaticObstacle) {
      this.rebuildActiveGroundCanvas();
    }
  }

  private updateGroundFireHazards(dt: number) {
    if (this.groundFireHazards.length === 0) return;
    const active: GroundFireHazard[] = [];

    for (const h of this.groundFireHazards) {
      h.life -= dt;
      if (h.life <= 0) continue;

      if (Math.random() < dt * 14) {
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.random() * h.radius * 0.75;
        this.particles.push({
          x: h.x + Math.cos(ang) * dist,
          y: h.y + Math.sin(ang) * dist * 0.72,
          z: 3 + Math.random() * 5,
          vx: (Math.random() - 0.5) * 18,
          vy: -14 - Math.random() * 18,
          vz: 24 + Math.random() * 28,
          color: Math.random() < 0.45 ? '#fff59c' : '#ff7a4d',
          size: Math.random() < 0.5 ? 3 : 2,
          life: 0.25 + Math.random() * 0.15,
          maxLife: 0.4,
          kind: 'ember',
        });
      }

      h.tickTimer -= dt;
      if (h.tickTimer <= 0) {
        h.tickTimer = 0.25;

        for (const z of this.zombies) {
          if (z.emergeTimer > 0 || z.hp <= 0) continue;
          const zr = h.radius + (z.kind === 'brute' ? 6 : 0);
          const dx = z.x - h.x;
          const dy = z.y - h.y;
          if (dx * dx + dy * dy <= zr * zr) {
            if (h.ownerPlayerId !== null) {
              z.lastHitByPlayerId = h.ownerPlayerId;
            }
            if (z.burnTimer <= 0) {
              z.burnTickTimer = 0.2;
            }
            z.burnTimer = Math.max(z.burnTimer, 3.0);
            z.burnDamage = Math.max(z.burnDamage || 0, 1);
          }
        }

        const r2 = h.radius * h.radius;
        for (const p of this.players) {
          if (!p.alive || p.downed || p.eliminated || p.invulnTimer > 0) continue;
          if (this.isInfiniteHealthCheatActive() && !p.isBot) continue;
          const dx = p.x - h.x;
          const dy = p.y - h.y;
          if (dx * dx + dy * dy <= r2) {
            this.damagePlayerByAmount(p, 1, h.x, h.y, h.ownerPlayerId);
            this.spawnFloatingText(p.x, p.y - 28, tx('QUEIMOU!', 'BURNED!'), '#ff7a4d');
          }
        }
      }

      active.push(h);
    }

    this.groundFireHazards = active;
  }

  private updateThrownDynamites(dt: number) {
    if (this.thrownDynamites.length === 0) return;
    const active: ThrownDynamite[] = [];
    const margin = 30;

    for (const d of this.thrownDynamites) {
      d.fuseTimer -= dt;
      if (d.fuseTimer <= 0) {
        this.explodeDynamite(d);
        continue;
      }

      d.x += d.vx * dt;
      d.y += d.vy * dt;

      if (d.x < margin) {
        d.x = margin;
        d.vx = Math.abs(d.vx) * 0.5;
      } else if (d.x > this.width - margin) {
        d.x = this.width - margin;
        d.vx = -Math.abs(d.vx) * 0.5;
      }
      if (d.y < margin + 8) {
        d.y = margin + 8;
        d.vy = Math.abs(d.vy) * 0.5;
      } else if (d.y > this.height - margin) {
        d.y = this.height - margin;
        d.vy = -Math.abs(d.vy) * 0.5;
      }

      for (const obs of this.obstacles) {
        if (obs.kind !== 'pine' && obs.kind !== 'rock' && obs.kind !== 'tombstone') continue;
        const dx = d.x - obs.x;
        const dy = d.y - obs.y;
        const minD = obs.radius + 7;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.001 && dist < minD) {
          const nx = dx / dist;
          const ny = dy / dist;
          d.x = obs.x + nx * minD;
          d.y = obs.y + ny * minD;
          const vn = d.vx * nx + d.vy * ny;
          if (vn < 0) {
            d.vx -= 1.45 * vn * nx;
            d.vy -= 1.45 * vn * ny;
          }
        }
      }

      if (d.z > 0 || d.vz > 0) {
        d.z += d.vz * dt;
        d.vz -= 420 * dt;
        d.vx *= Math.pow(0.68, dt);
        d.vy *= Math.pow(0.68, dt);
        d.rot += 7.5 * dt;
        if (d.z <= 0) {
          d.z = 0;
          if (Math.abs(d.vz) > 42) {
            d.vz = -d.vz * 0.36;
          } else {
            d.vz = 0;
          }
        }
      } else {
        d.vx *= Math.pow(0.04, dt);
        d.vy *= Math.pow(0.04, dt);
        const speed = Math.hypot(d.vx, d.vy);
        if (speed > 8) {
          d.rot += (speed * 0.04) * dt;
        }
      }

      if (Math.random() < dt * 18) {
        this.particles.push({
          x: d.x + Math.cos(d.rot - 0.35) * 10,
          y: d.y + Math.sin(d.rot - 0.35) * 10,
          z: d.z + 3,
          vx: (Math.random() - 0.5) * 54,
          vy: (Math.random() - 0.5) * 44,
          vz: 24 + Math.random() * 28,
          color: Math.random() < 0.5 ? '#fff59c' : '#ff9d24',
          size: 2,
          life: 0.16,
          maxLife: 0.16,
          kind: 'spark',
        });
      }

      active.push(d);
    }

    this.thrownDynamites = active;
  }

  private explodeDynamite(d: ThrownDynamite) {
    soundEngine.playDynamiteExplode();
    if (this.settings.screenShake && this.activeMatchMode !== 'battle') {
      this.screenShake = Math.max(this.screenShake, 12.0);
    }

    const def = getWeaponDefinition('dynamite');
    const radius =
      (def.explosionRadiusDesignPx ?? 50) *
      ARENA_RENDER_SCALE *
      (this.isExtraCheatActive('pavio') ? 1.75 : 1);

    this.triggerPreparedDynamiteExplosion(d.x, d.y, d.ownerPlayerId);

    if (this.matchLightSources.length > 0) {
      for (const ls of this.matchLightSources) {
        if (ls.fuel > 0 && Math.hypot(d.x - ls.x, d.y - ls.y) <= radius) {
          this.downgradeCampfireStages(2, 'blast', ls.x, ls.y);
        }
      }
    } else {
      const cx = this.editorCampfire.x;
      const cy = this.editorCampfire.y;
      if (this.fireFuel > 0 && Math.hypot(d.x - cx, d.y - cy) <= radius) {
        this.downgradeCampfireStages(2, 'blast', cx, cy);
      }
    }

    this.lightPulses.push({
      x: d.x,
      y: d.y,
      radius: 20,
      maxRadius: radius + 24,
      life: 0.38,
      maxLife: 0.38,
      blue: false,
    });
    this.emitLanFx('explosion', d.x, d.y, {
      radius: radius + 24,
      power: 12,
      count: 26,
    });

    for (let i = 0; i < 26; i++) {
      const ang = (i / 26) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 70 + Math.random() * 195;
      const isSmoke = i >= 18;
      this.particles.push({
        x: d.x + (Math.random() - 0.5) * 10,
        y: d.y + (Math.random() - 0.5) * 10,
        z: 4 + Math.random() * 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.85,
        vz: 36 + Math.random() * 68,
        color: isSmoke ? '#585f6b' : i % 3 === 0 ? '#fff59c' : i % 2 === 0 ? '#ff8c2b' : '#e04226',
        size: isSmoke ? 4 : i % 3 === 0 ? 3 : 2,
        life: isSmoke ? 0.45 : 0.28 + Math.random() * 0.14,
        maxLife: 0.45,
        kind: isSmoke ? 'smoke' : 'ember',
      });
    }
  }

  /**
   * Prepared reaction hook for future Frigideira ('pan') weapon:
   * reflects incoming AcidSpit back toward zombies/spitters.
   */
  public reflectAcidSpit(spit: AcidSpit, player: Player, aimAngleOverride?: number): void {
    const speed = (Math.hypot(spit.vx, spit.vy) || 270) * 1.45;
    if (aimAngleOverride !== undefined) {
      spit.vx = Math.cos(aimAngleOverride) * speed;
      spit.vy = Math.sin(aimAngleOverride) * speed;
    } else {
      const source = this.zombies.find((z) => z.id === spit.sourceZombieId && z.hp > 0);
      if (source) {
        const dx = source.x - spit.x;
        const dy = source.y - 12 - spit.y;
        const dist = Math.hypot(dx, dy) || 1;
        spit.vx = (dx / dist) * speed;
        spit.vy = (dy / dist) * speed;
      } else {
        const mag = Math.hypot(spit.vx, spit.vy) || 1;
        spit.vx = (-spit.vx / mag) * speed;
        spit.vy = (-spit.vy / mag) * speed;
      }
    }
    spit.reflected = true;
    spit.reflectedByPlayerId = player.id;
    spit.damage = 2;
    spit.life = 1.6;
    spit.maxLife = 1.6;
    this.spawnHitSparks(spit.x, spit.y, '#ffe066');
  }

  /**
   * Melee-arc deflection check for Frigideira ('pan').
   */
  public tryDeflectAcidSpitsInArc(player: Player, radius = 46): number {
    let deflected = 0;
    const r2 = radius * radius;
    const frontX = player.x + Math.cos(player.aimAngle) * 14;
    const frontY = player.y - 10 + Math.sin(player.aimAngle) * 14;
    for (const spit of this.acidSpits) {
      if (spit.reflected) continue;
      const dx = spit.x - player.x;
      const dy = spit.y - (player.y - 10);
      const fdx = spit.x - frontX;
      const fdy = spit.y - frontY;
      if (dx * dx + dy * dy <= r2 || fdx * fdx + fdy * fdy <= r2) {
        this.reflectAcidSpit(spit, player, player.aimAngle);
        deflected += 1;
      }
    }
    return deflected;
  }

  // ============================================================================
  // PREPARED WEAPON SYSTEM HELPERS (Catalog rules prepared in code; NOT applied
  // to live match combat yet until each weapon is activated)
  // ============================================================================

  /** Prepared check for 'melee_only' modifier: strips bow, shotgun and all ranged weapons; keeps axe + torch. */
  public isMeleeOnlyModifierActive(): boolean {
    return Boolean(this.lastMatchSetup.modifiers?.includes('melee_only'));
  }

  /** Prepared auto-aim range helper (240 design px -> 480 canvas px). */
  public getPreparedAutoAimRangeCanvasPx(): number {
    return WEAPON_AUTO_AIM_RANGE_CANVAS_PX;
  }

  /** Prepared projectile speed helper (380 design px/s -> 760 canvas px/s). */
  public getPreparedProjectileSpeedCanvasPx(): number {
    return WEAPON_PROJECTILE_SPEED_CANVAS_PX;
  }

  /** Prepared tree-chopping rule: only players carrying Axe or Chainsaw may chop pines. */
  public canPlayerChopWithEquippedWeapons(player: Player): boolean {
    return player.primaryWeapon === 'axe' || canWeaponChopTrees(player.secondaryWeapon);
  }

  /**
   * Prepared two-hand weapon handoff / drop helper:
   * - Within <= 34 design px (68 canvas px) of a teammate, passes directly.
   * - Otherwise drops on ground with 0.85s recollection delay for the dropper.
   * - Exclusive weapons never despawn on ground (life: null).
   */
  public handoffOrDropWeapon(player: Player, weaponId: WeaponId): boolean {
    const def = getWeaponDefinition(weaponId);
    let receiver: Player | null = null;
    let bestD2 = WEAPON_HANDOFF_RADIUS_CANVAS_PX * WEAPON_HANDOFF_RADIUS_CANVAS_PX;

    for (const other of this.players) {
      if (other.id === player.id || !other.alive) continue;
      const dx = other.x - player.x;
      const dy = other.y - player.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        receiver = other;
      }
    }

    if (receiver) {
      const previous = receiver.secondaryWeapon;
      receiver.secondaryWeapon = weaponId;
      if (previous && previous !== weaponId) {
        const prevDef = getWeaponDefinition(previous);
        this.groundWeapons.push({
          id: this.nextEntityId++,
          weaponId: previous,
          x: receiver.x,
          y: receiver.y + 10,
          bobPhase: this.matchRng() * Math.PI * 2,
          life: prevDef.neverDespawnsOnGround ? null : rollItemDespawnSeconds(this.matchRng),
          ignorePlayerId: receiver.id,
          ignoreTimer: WEAPON_DROP_RECOLLECT_DELAY_SECONDS,
        });
      }
      return true;
    }

    const dropX = Math.max(44, Math.min(this.width - 44, player.x + Math.cos(player.aimAngle) * 24));
    const dropY = Math.max(48, Math.min(this.height - 44, player.y + Math.sin(player.aimAngle) * 24));
    this.groundWeapons.push({
      id: this.nextEntityId++,
      weaponId,
      x: dropX,
      y: dropY,
      bobPhase: this.matchRng() * Math.PI * 2,
      life: def.neverDespawnsOnGround ? null : rollItemDespawnSeconds(this.matchRng),
      ignorePlayerId: player.id,
      ignoreTimer: WEAPON_DROP_RECOLLECT_DELAY_SECONDS,
    });
    return true;
  }

  /** Prepared pickup helper for swapping secondary weapon and leaving old one on ground. */
  public tryPickupGroundWeapon(player: Player, drop: GroundWeaponDrop): boolean {
    if (!player.alive || player.carriedTrunks > 0 || player.carryingPlayerId !== null) return false;
    if (drop.ignorePlayerId === player.id && (drop.ignoreTimer ?? 0) > 0) return false;
    if (player.isBot) {
      const ai = this.botAiState.get(player.id);
      if (ai && ai.weaponPickupLockTimer > 0) return false;
    }

    const oldWeapon = player.secondaryWeapon;
    player.chainsawActive = false;
    player.chainsawHeatTimer = 0;
    player.chainsawOverheatTimer = 0;
    player.secondaryWeapon = drop.weaponId;
    player.slots[2] = drop.weaponId;
    player.slots[3] = drop.weaponId;
    player.activeWeaponSlot = 2;
    player.activeSecondaryIndex = 0;
    if (oldWeapon) {
      const oldDef = getWeaponDefinition(oldWeapon);
      this.groundWeapons.push({
        id: this.nextEntityId++,
        weaponId: oldWeapon,
        x: drop.x,
        y: drop.y,
        bobPhase: this.matchRng() * Math.PI * 2,
        life: oldDef.neverDespawnsOnGround ? null : rollItemDespawnSeconds(this.matchRng),
        ignorePlayerId: player.id,
        ignoreTimer: WEAPON_DROP_RECOLLECT_DELAY_SECONDS,
      });
    }
    if (player.isBot) {
      const ai = this.botAiState.get(player.id);
      if (ai) {
        ai.weaponPickupLockTimer = 3.0 + Math.random() * 2.0;
      }
    }
    this.pushHud(true);
    return true;
  }

  /**
   * Prepared weapon recoil + target knockback helper:
   * Only Besta (8 px), Espingarda (28 px), and Motosserra (forward drag) apply player recoil.
   */
  public applyPreparedWeaponRecoil(player: Player, weaponId: WeaponId): void {
    const def = getWeaponDefinition(weaponId);
    if (def.recoilDesignPx <= 0) return;
    const jessicaRecoil = player.colorId === 'jessica' ? 2.4 : 1.0;
    const impulse = def.recoilDesignPx * ARENA_RENDER_SCALE * 7.5 * jessicaRecoil;
    const dir = def.recoilDragsForward ? 1 : -1;
    player.knockVx += Math.cos(player.aimAngle) * impulse * dir;
    player.knockVy += Math.sin(player.aimAngle) * impulse * dir;
  }

  /**
   * Prepared friendly-fire rule for weapon hits:
   * - Hits & projectiles push and stun teammates for 1.0s; Friendly Fire modifier adds +1 damage.
   * - Fire and explosions always hurt regardless of modifier.
   */
  public applyPreparedWeaponFriendlyHit(
    attacker: Player,
    target: Player,
    pushDesignPx: number,
    isFireOrExplosion = false
  ): void {
    if (target.id === attacker.id || !target.alive || target.downed || target.eliminated) return;
    if (this.isInfiniteHealthCheatActive() && !target.isBot) return;
    const dx = target.x - attacker.x;
    const dy = target.y - attacker.y;
    const dist = Math.hypot(dx, dy) || 1;
    const pushImpulse = Math.max(16, pushDesignPx) * ARENA_RENDER_SCALE * 6.5;
    target.knockVx = (dx / dist) * pushImpulse;
    target.knockVy = (dy / dist) * pushImpulse;
    target.stunTimer = WEAPON_FRIENDLY_FIRE_STUN_SECONDS;

    if (isFireOrExplosion || this.isFriendlyFireActive()) {
      this.damagePlayerByAmount(
        target,
        WEAPON_FRIENDLY_FIRE_EXTRA_DAMAGE,
        attacker.x,
        attacker.y,
        attacker.id
      );
    }
  }

  /** Prepared flaregun ground fire hazard spawner (8s ground fire). */
  public spawnPreparedGroundFire(
    x: number,
    y: number,
    ownerPlayerId: number | null,
    durationSeconds = 8.0
  ): void {
    this.groundFireHazards.push({
      id: this.nextEntityId++,
      ownerPlayerId,
      x,
      y,
      radius: 26 * ARENA_RENDER_SCALE,
      life: durationSeconds,
      tickTimer: 0.25,
    });
  }

  /** Prepared dynamite explosion helper (50 design px radius, 6 AoE damage, pushes all). */
  public triggerPreparedDynamiteExplosion(
    ox: number,
    oy: number,
    ownerPlayerId: number | null
  ): void {
    const def = getWeaponDefinition('dynamite');
    const pavioActive = this.isExtraCheatActive('pavio');
    const radius = (def.explosionRadiusDesignPx ?? 50) * ARENA_RENDER_SCALE * (pavioActive ? 1.75 : 1);
    const r2 = radius * radius;
    const pushForce = (def.knockbackDesignPx || 24) * ARENA_RENDER_SCALE * 9;

    for (const z of this.zombies) {
      if (z.emergeTimer > 0 || z.hp <= 0) continue;
      const dx = z.x - ox;
      const dy = z.y - oy;
      if (dx * dx + dy * dy <= r2) {
        const dist = Math.hypot(dx, dy) || 1;
        this.hitZombie(
          z,
          def.damage,
          ox,
          oy,
          ownerPlayerId,
          (dx / dist) * pushForce,
          (dy / dist) * pushForce,
          '#ff8c2b'
        );
      }
    }

    for (const pl of this.players) {
      if (!pl.alive || pl.downed || pl.eliminated) continue;
      const dx = pl.x - ox;
      const dy = pl.y - oy;
      if (dx * dx + dy * dy <= r2) {
        const rawDist = Math.hypot(dx, dy);
        const dirX = rawDist > 0.5 ? dx / rawDist : Math.cos(pl.aimAngle + Math.PI);
        const dirY = rawDist > 0.5 ? dy / rawDist : Math.sin(pl.aimAngle + Math.PI);
        pl.knockVx += dirX * pushForce;
        pl.knockVy += dirY * pushForce;
        if (
          pl.invulnTimer <= 0 &&
          !(this.isInfiniteHealthCheatActive() && !pl.isBot) &&
          !(pavioActive && !pl.isBot)
        ) {
          this.damagePlayerByAmount(pl, 1, ox, oy, ownerPlayerId);
        }
      }
    }

    for (let oi = this.obstacles.length - 1; oi >= 0; oi--) {
      const obs = this.obstacles[oi];
      if (obs.kind !== 'snowman' && obs.kind !== 'barrel') continue;
      const dx = obs.x - ox;
      const dy = obs.y - oy;
      if (dx * dx + dy * dy <= (radius + obs.radius) * (radius + obs.radius)) {
        if (obs.kind === 'barrel') {
          this.damageBarrel(oi, ownerPlayerId);
        } else {
          this.damageSnowman(oi, ox, oy);
        }
      }
    }
  }

  /**
   * Prepared Besta ('crossbow') check: bolt only pins zombie for 1.5s when a tree ('pine')
   * or rock ('rock') is positioned directly behind the zombie along the bolt trajectory.
   */
  public hasObstacleBehindZombieForPin(
    z: Zombie,
    dirX: number,
    dirY: number,
    maxDistDesignPx = 28
  ): boolean {
    const mag = Math.hypot(dirX, dirY) || 1;
    const nx = dirX / mag;
    const ny = dirY / mag;
    const maxDist = maxDistDesignPx * ARENA_RENDER_SCALE;

    for (const obs of this.obstacles) {
      if (
        obs.kind !== 'pine' &&
        obs.kind !== 'rock' &&
        obs.kind !== 'tombstone' &&
        obs.kind !== 'fallen_trunk'
      ) {
        continue;
      }
      if (obs.kind === 'fallen_trunk') {
        const hw = obs.halfW ?? 72;
        const hh = obs.halfH ?? 12;
        const px = z.x + nx * 24;
        const py = z.y + ny * 24;
        if (Math.abs(px - obs.x) <= hw + 14 && Math.abs(py - obs.y) <= hh + 14) {
          return true;
        }
        continue;
      }
      const dx = obs.x - z.x;
      const dy = obs.y - z.y;
      const forwardDot = dx * nx + dy * ny;
      if (forwardDot <= 0 || forwardDot > maxDist + obs.radius) continue;
      const perpDist = Math.abs(dx * -ny + dy * nx);
      if (perpDist <= obs.radius + 14) {
        return true;
      }
    }
    return false;
  }

  /**
   * Prepared Espingarda ('shotgun') cone distribution (3 pellets spread across 35 degrees).
   */
  public getPreparedShotgunSpreadAngles(
    aimAngle: number,
    pellets = 3,
    coneDeg = 35
  ): number[] {
    if (pellets <= 1) return [aimAngle];
    const coneRad = (coneDeg * Math.PI) / 180;
    const step = coneRad / (pellets - 1);
    const start = aimAngle - coneRad / 2;
    const angles: number[] = [];
    for (let i = 0; i < pellets; i++) {
      angles.push(start + step * i);
    }
    return angles;
  }

  /**
   * Prepared gunshot noise attraction:
   * - Silent weapons (Arco, Besta, Estilingue) attract 0 zombies.
   * - Espingarda attracts up to 4 nearest zombies within range toward the shooter.
   */
  public attractNearbyZombiesOnGunshot(
    originX: number,
    originY: number,
    weaponId: WeaponId,
    radiusDesignPx = 190
  ): number {
    const def = getWeaponDefinition(weaponId);
    if (def.silent || !def.attractsZombiesCount || def.attractsZombiesCount <= 0) {
      return 0;
    }

    const maxRadius2 = Math.pow(radiusDesignPx * ARENA_RENDER_SCALE, 2);
    const candidates = this.zombies
      .filter((z) => {
        if (z.hp <= 0 || z.emergeTimer > 0) return false;
        const dx = z.x - originX;
        const dy = z.y - originY;
        return dx * dx + dy * dy <= maxRadius2;
      })
      .sort((a, b) => {
        const da = (a.x - originX) ** 2 + (a.y - originY) ** 2;
        const db = (b.x - originX) ** 2 + (b.y - originY) ** 2;
        return da - db;
      })
      .slice(0, def.attractsZombiesCount);

    for (const z of candidates) {
      z.alertTargetX = originX;
      z.alertTargetY = originY;
      z.alertTimer = 2.6;
      z.facingAngle = Math.atan2(originY - z.y, originX - z.x);
    }
    return candidates.length;
  }

  /**
   * Prepared Lança ('spear') thrust:
   * Long linear thrust piercing up to 2 aligned zombies and knocking them back 30 design px.
   */
  public performPreparedSpearThrust(player: Player): number {
    const def = getWeaponDefinition('spear');
    const dirX = Math.cos(player.aimAngle);
    const dirY = Math.sin(player.aimAngle);
    const maxRange = 36 * ARENA_RENDER_SCALE;
    const halfWidth = 12 * ARENA_RENDER_SCALE;
    const pushForce = def.knockbackDesignPx * ARENA_RENDER_SCALE * 8.5;
    const maxPierce = def.pierceCount ?? 2;

    const alignedZombies = this.zombies
      .filter((z) => z.hp > 0 && z.emergeTimer <= 0)
      .map((z) => {
        const dx = z.x - player.x;
        const dy = z.y - (player.y - 8);
        const along = dx * dirX + dy * dirY;
        const perp = Math.abs(dx * -dirY + dy * dirX);
        return { z, along, perp };
      })
      .filter((entry) => entry.along >= -4 && entry.along <= maxRange && entry.perp <= halfWidth)
      .sort((a, b) => a.along - b.along)
      .slice(0, maxPierce);

    for (const { z } of alignedZombies) {
      this.hitZombie(
        z,
        def.damage,
        player.x,
        player.y,
        player.id,
        dirX * pushForce,
        dirY * pushForce,
        '#d9e6f2'
      );
    }

    for (const other of this.players) {
      if (other.id === player.id || !other.alive || other.downed || other.eliminated) continue;
      const dx = other.x - player.x;
      const dy = other.y - player.y;
      const along = dx * dirX + dy * dirY;
      const perp = Math.abs(dx * -dirY + dy * dirX);
      if (along >= 0 && along <= maxRange && perp <= halfWidth) {
        this.applyPreparedWeaponFriendlyHit(player, other, def.knockbackDesignPx, false);
      }
    }

    for (let oi = this.obstacles.length - 1; oi >= 0; oi--) {
      const obs = this.obstacles[oi];
      if (obs.kind !== 'snowman' && obs.kind !== 'barrel') continue;
      const dx = obs.x - player.x;
      const dy = obs.y - (player.y - 8);
      const along = dx * dirX + dy * dirY;
      const perp = Math.abs(dx * -dirY + dy * dirX);
      if (along >= -4 && along <= maxRange + obs.radius && perp <= halfWidth + obs.radius) {
        if (obs.kind === 'barrel') {
          this.damageBarrel(oi, player.id);
        } else {
          this.damageSnowman(oi, player.x, player.y);
        }
      }
    }

    return alignedZombies.length;
  }

  /**
   * Prepared Estilingue ('slingshot') ricochet roll:
   * 1 to 4 bounces total, where 3 or 4 bounces are rare.
   */
  public rollPreparedSlingshotRicochets(rng = this.matchRng): number {
    const r = rng();
    if (r < 0.45) return 1;
    if (r < 0.83) return 2;
    if (r < 0.96) return 3;
    return 4;
  }

  /**
   * Prepared Estilingue ('slingshot') bounce target finder & 0.3s action interrupt.
   */
  public findPreparedSlingshotRicochetTarget(
    b: Bullet,
    hitZombie: Zombie,
    maxBounceDesignPx = 70
  ): Zombie | null {
    const visited = b.ricochetVisitedIds ?? [];
    const maxD2 = Math.pow(maxBounceDesignPx * ARENA_RENDER_SCALE, 2);
    let best: Zombie | null = null;
    let bestD2 = maxD2;

    for (const candidate of this.zombies) {
      if (candidate.id === hitZombie.id || candidate.hp <= 0 || candidate.emergeTimer > 0) {
        continue;
      }
      if (visited.includes(candidate.id)) continue;
      const dx = candidate.x - hitZombie.x;
      const dy = candidate.y - hitZombie.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = candidate;
      }
    }
    return best;
  }

  /** Applies Estilingue 0.3s interrupt and redirects stone toward next zombie if bounces remain. */
  public applyPreparedSlingshotHit(b: Bullet, hitZombie: Zombie): boolean {
    const def = getWeaponDefinition('slingshot');
    hitZombie.interruptTimer = def.interruptSeconds ?? 0.3;
    if (!b.ricochetVisitedIds) b.ricochetVisitedIds = [];
    if (!b.ricochetVisitedIds.includes(hitZombie.id)) {
      b.ricochetVisitedIds.push(hitZombie.id);
    }

    const remaining = b.ricochetsLeft ?? 0;
    if (remaining <= 0) return false;
    const nextTarget = this.findPreparedSlingshotRicochetTarget(b, hitZombie);
    if (!nextTarget) return false;

    const speed = Math.hypot(b.vx, b.vy) || WEAPON_PROJECTILE_SPEED_CANVAS_PX;
    const dx = nextTarget.x - hitZombie.x;
    const dy = nextTarget.y - 10 - b.y;
    const dist = Math.hypot(dx, dy) || 1;
    b.x = hitZombie.x;
    b.y = hitZombie.y - 10;
    b.prevX = b.x;
    b.prevY = b.y;
    b.vx = (dx / dist) * speed;
    b.vy = (dy / dist) * speed;
    b.ricochetsLeft = remaining - 1;
    return true;
  }

  private downgradeCampfireStages(
    stages = 1,
    sourceKind: 'acid' | 'steam' | 'blast' = 'acid',
    targetX?: number,
    targetY?: number
  ) {
    const stepFuelDown = (cur: number): number => {
      if (cur > 80) return 75;
      if (cur > 70) return 64;
      if (cur > 50) return 46;
      if (cur > 40) return 32;
      if (cur > 15) return 12;
      return 0;
    };

    let fx = this.editorCampfire.x;
    let fy = this.editorCampfire.y;

    if (this.matchLightSources.length > 0) {
      const ls =
        targetX !== undefined && targetY !== undefined
          ? this.getNearestMatchLightSource(targetX, targetY, (s) => s.fuel > 0)
          : this.matchLightSources.find((s) => s.fuel > 0) ?? null;
      if (!ls || ls.fuel <= 0) return;
      for (let s = 0; s < stages; s++) {
        if (ls.fuel <= 0) break;
        ls.fuel = stepFuelDown(ls.fuel);
      }
      ls.prevStageId = getFireStage(ls.fuel).id;
      fx = ls.x;
      fy = ls.y;
      this.syncAggregateFireFuel();
    } else {
      if (this.fireFuel <= 0) return;
      for (let s = 0; s < stages; s++) {
        if (this.fireFuel <= 0) break;
        this.fireFuel = stepFuelDown(this.fireFuel);
      }
    }

    soundEngine.playFireDecay();
    const isSteam = sourceKind === 'steam';
    const isBlast = sourceKind === 'blast';
    this.floatingTexts.push({
      x: fx,
      y: fy - 34,
      text: stages > 1 ? tx(`-${stages} ESTÁGIOS`, `-${stages} STAGES`) : tx('-1 ESTÁGIO', '-1 STAGE'),
      color: isSteam ? '#7cc4ff' : isBlast ? '#ff8c2b' : '#9eff45',
      life: 1.15,
      maxLife: 1.15,
      icon: 'fire',
    });
    const particleCount = isSteam || isBlast ? 18 : 10;
    for (let i = 0; i < particleCount; i++) {
      this.particles.push({
        x: fx + (Math.random() - 0.5) * (isSteam || isBlast ? 28 : 18),
        y: fy - 8,
        z: 6 + Math.random() * 12,
        vx: (Math.random() - 0.5) * (isSteam || isBlast ? 120 : 90),
        vy: (Math.random() - 0.5) * (isSteam || isBlast ? 90 : 70),
        vz: 34 + Math.random() * 50,
        color: isSteam
          ? i % 2 === 0
            ? '#dbe9f5'
            : '#6f96b8'
          : isBlast
            ? i % 2 === 0
              ? '#ff8c2b'
              : '#686d78'
            : i % 2 === 0
              ? '#66ff33'
              : '#c4c9be',
        size: isSteam || isBlast ? 4 : 3,
        life: isSteam || isBlast ? 0.6 : 0.45,
        maxLife: isSteam || isBlast ? 0.6 : 0.45,
        kind: 'smoke',
      });
    }
    this.pushHud(true);
  }

  private spawnAcidSplash(x: number, y: number, color = '#66ff33') {
    this.emitLanFx('acid_splash', x, y, { color });
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x,
        y,
        z: 4 + Math.random() * 6,
        vx: (Math.random() - 0.5) * 120,
        vy: (Math.random() - 0.5) * 100,
        vz: 24 + Math.random() * 36,
        color: i % 2 === 0 ? color : '#b8ff4d',
        size: 3,
        life: 0.32 + Math.random() * 0.14,
        maxLife: 0.46,
        kind: 'blood',
      });
    }
  }

  private updateAcidSpits(dt: number) {
    const alive: AcidSpit[] = [];
    const cx = this.editorCampfire.x;
    const cy = this.editorCampfire.y;

    const spitDt = this.isExtraCheatActive('camera_lenta') ? dt * 0.5 : dt;
    for (const s of this.acidSpits) {
      s.prevX = s.x;
      s.prevY = s.y;
      s.x += s.vx * spitDt;
      s.y += s.vy * spitDt;
      s.life -= spitDt;

      if (s.life <= 0 || s.x < -24 || s.x > this.width + 24 || s.y < -24 || s.y > this.height + 24) {
        continue;
      }

      let hitSolid = false;
      for (const obs of this.obstacles) {
        const hitR = obs.kind === 'pine' ? 9 : obs.radius;
        const dx = s.x - obs.x;
        const dy = s.y - obs.y;
        if (dx * dx + dy * dy <= hitR * hitR) {
          hitSolid = true;
          this.spawnAcidSplash(s.x, s.y);
          soundEngine.playAcidSplash();
          break;
        }
      }
      if (hitSolid) continue;

      if (s.reflected) {
        let hitZ: Zombie | null = null;
        for (const z of this.zombies) {
          if (z.emergeTimer > 0 || z.hp <= 0) continue;
          const dx = s.x - z.x;
          const dy = s.y - (z.y - 12);
          const hitR = z.kind === 'brute' ? 24 : 20;
          if (dx * dx + dy * dy <= hitR * hitR) {
            hitZ = z;
            break;
          }
        }
        if (hitZ) {
          const mag = Math.hypot(s.vx, s.vy) || 1;
          this.hitZombie(
            hitZ,
            s.damage,
            s.prevX,
            s.prevY,
            s.reflectedByPlayerId,
            (s.vx / mag) * 160,
            (s.vy / mag) * 160,
            '#9eff45'
          );
          this.spawnAcidSplash(hitZ.x, hitZ.y - 12, '#ffe066');
          soundEngine.playAcidSplash();
          continue;
        }
      } else {
        let hitPlayer = false;
        for (const p of this.players) {
          if (!p.alive || p.invulnTimer > 0) continue;
          const dx = s.x - p.x;
          const dy = s.y - (p.y - 12);
          if (dx * dx + dy * dy <= 16 * 16) {
            hitPlayer = true;
            this.damagePlayerByAmount(p, s.damage, s.prevX, s.prevY, null);
            if (this.dlc1FinaleDirector || (this.isDlc1Active() && this.getActiveDlc1Phase() === 'epilogue')) {
              return;
            }
            this.spawnAcidSplash(s.x, s.y);
            soundEngine.playAcidSplash();
            break;
          }
        }
        if (hitPlayer) continue;

        if (this.isDlc2Active() && this.dlc2State && !this.dlc2CutsceneDirector) {
          const st = this.dlc2State;
          if (Math.abs(s.x - st.carX) <= 38 && Math.abs(s.y - st.carY) <= 18) {
            st.battery = Math.max(0, st.battery - 12);
            st.headlightFlickerTimer = 0.75;
            if (st.headlightsOn && st.battery <= 0) {
              st.headlightsOn = false;
              soundEngine.playHeadlightSwitch(false);
              this.spawnFloatingText(st.carX, st.carY - 30, tx('BATERIA CORROÍDA!', 'BATTERY CORRODED!'), '#9eff45');
            } else {
              this.spawnFloatingText(st.carX, st.carY - 28, tx('-12% BATERIA', '-12% BATTERY'), '#9eff45');
            }
            this.spawnAcidSplash(s.x, s.y);
            soundEngine.playAcidSplash();
            this.damageDlc2Impala(1, s.x, s.y, '#9eff45');
            continue;
          }
        }
      }

      alive.push(s);
    }

    this.acidSpits = alive;
  }

  private getEffectiveMaxConcurrent(milestone: NightMilestone): number {
    const campaignMode = this.isForestOrCityCampaignMode();
    const spawnScale = this.getCampaignSpawnScale();
    const minStageCap = campaignMode ? Math.max(8, milestone.maxConcurrent) : milestone.maxConcurrent;
    const baseCap = minStageCap + (this.activePlayerCount - 1) * 2;
    const campaignMultiplier = campaignMode ? 2 : 1;
    const durationCapExtra = this.is15MinuteMatchMode() ? 4 : 0;
    const totalCap =
      Math.max(4, Math.round(baseCap * campaignMultiplier * spawnScale.hordeMult)) +
      durationCapExtra;
    const dlc1Phase = this.isDlc1Active() ? this.getActiveDlc1Phase() : null;
    const isDlc1Act1 = dlc1Phase === 'act1_camp' || dlc1Phase === 'act1_door_open';
    const isDlc1Act3 = dlc1Phase === 'act3_breach';
    const baseCapScaled = this.isDlc1Active()
      ? Math.max(2, Math.round(totalCap * (isDlc1Act1 ? 0.45 : 0.5)))
      : totalCap;
    const apocScaled = this.isExtraCheatActive('apocalipse') ? Math.round(baseCapScaled * 2.2) : baseCapScaled;
    return isDlc1Act3 ? apocScaled * 2 : apocScaled;
  }

  private startHordeForMilestone(milestone: NightMilestone, progress: number, hourIndex: number) {
    const campaignMode = this.isForestOrCityCampaignMode();
    const spawnScale = this.getCampaignSpawnScale();
    const coopScale = 1 + (this.activePlayerCount - 1) * 0.28;
    const baseSize = (campaignMode ? 4 : 2) + Math.floor(progress * 4);
    const maxCap = this.getEffectiveMaxConcurrent(milestone);
    const campaignMultiplier = campaignMode ? 2 : 1;
    const durationHordeExtra = this.is15MinuteMatchMode() ? 4 : 0;
    const dlc1Phase = this.isDlc1Active() ? this.getActiveDlc1Phase() : null;
    const isDlc1Act1 = dlc1Phase === 'act1_camp' || dlc1Phase === 'act1_door_open';
    const isDlc1Act3 = dlc1Phase === 'act3_breach';
    const rawHorde = Math.min(
      maxCap,
      Math.max(
        2,
        Math.round(Math.max(2, Math.round(baseSize * coopScale)) * campaignMultiplier * spawnScale.hordeMult)
      ) + durationHordeExtra
    );
    const apocHordeMult = this.isExtraCheatActive('apocalipse') ? 2.2 : 1;
    const scaledRawHorde = Math.min(maxCap, Math.max(2, Math.round(rawHorde * apocHordeMult)));
    this.currentHordeRemainingToSpawn = this.isDlc1Active()
      ? isDlc1Act3
        ? Math.min(maxCap, Math.max(2, Math.round(scaledRawHorde)))
        : isDlc1Act1
          ? Math.max(1, Math.round(scaledRawHorde * 0.45))
          : Math.max(1, Math.round(scaledRawHorde * 0.5))
      : scaledRawHorde;
    const maxSpecialsBase = this.isDlc1Active()
      ? hourIndex < 4
        ? 2
        : 3
      : hourIndex < 2
        ? 0
        : hourIndex < 4
          ? 1
          : 2;
    const specialsScaled = Math.round(
      (maxSpecialsBase + (this.activePlayerCount >= 3 && (hourIndex >= 2 || this.isDlc1Active()) ? 1 : 0)) *
        campaignMultiplier *
        spawnScale.hordeMult
    );
    this.currentHordeSpecialsRemaining = Math.min(
      this.currentHordeRemainingToSpawn,
      this.isDlc1Active() ? Math.max(1, Math.round(specialsScaled * 0.44)) : specialsScaled
    );
    this.lastSpawnedSpecialKind = null;
    this.spawnTimer = 0.12;
  }

  private updateGraveyardPendingSpawns(dt: number) {
    for (let i = this.graveyardSpawns.length - 1; i >= 0; i--) {
      const gs = this.graveyardSpawns[i];
      gs.timer -= dt;
      if (gs.timer <= 0) {
        this.zombies.push(
          this.createPreparedZombie(gs.kind, gs.x, gs.y, true, 0, Boolean(gs.isRed))
        );
        for (let p = 0; p < 5; p++) {
          this.particles.push({
            x: gs.x + (Math.random() - 0.5) * 14,
            y: gs.y - 2,
            z: 2,
            vx: (Math.random() - 0.5) * 65,
            vy: (Math.random() - 0.5) * 45,
            vz: 42 + Math.random() * 35,
            color: '#4d3e35',
            size: 3,
            life: 0.4,
            maxLife: 0.4,
            kind: 'wood',
          });
        }
        this.graveyardSpawns.splice(i, 1);
      }
    }
  }

  private resetGraveyardEscalationState() {
    this.graveyardStarsEarned = 0;
    this.graveyardStarsVisible = false;
    this.graveyardStarRattleTimer = 0;
    this.graveyardStarsAllCompleteHoldTimer = 0;
    this.graveyardStarsDismissProgress = 0;
    this.dominantZombieKind = null;
    this.prevDominantZombieKind = null;
    this.descendingStars = [];
  }

  private isGraveyardEscalationActive(): boolean {
    return (
      this.activeMatchMode === 'graveyard' ||
      (this.activeMatchMode === 'custom' && this.activeSandboxRules.endlessSurvival)
    );
  }

  private computeEscalatedZombieStats(
    kind: EnemyKind,
    isRedRequested: boolean
  ): { hp: number; damage: number; isRed: boolean; isGreenGlowing: boolean } {
    const def = getZombieDefinition(kind);
    const baseHp = kind === 'normal' ? 1 : def.hp ?? 3;
    const baseDamage = def.damage ?? 1;

    if (!this.isGraveyardEscalationActive()) {
      return { hp: baseHp, damage: baseDamage, isRed: false, isGreenGlowing: false };
    }

    // Cemitério Níveis 5 e 6: já iniciam na Linha Vermelha (40% Vermelhos 2x, 60% Modo Verde 5 HP / 4 Dano)
    if (this.isRedLineGraveyardStage()) {
      if (isRedRequested) {
        return {
          hp: kind === 'brute' ? 22 : 10,
          damage: 8,
          isRed: true,
          isGreenGlowing: false,
        };
      }
      return { hp: 5, damage: 4, isRed: false, isGreenGlowing: true };
    }

    // 18+ min (7 stars): All zombies turn glowing bright green with 5 HP and 4 damage
    if (this.roundElapsed >= 1080) {
      return { hp: 5, damage: 4, isRed: false, isGreenGlowing: true };
    }

    // 10 min .. <18 min: +2 HP at 10m, then +1 HP & +1 damage every 2 min up to 5 HP / 4 damage
    if (this.roundElapsed >= 600) {
      const steps2Min = Math.floor((this.roundElapsed - 600) / 120); // 0 at 10m, 1 at 12m, 2 at 14m, 3 at 16m
      const hpBonus = 2 + steps2Min;
      const dmgBonus = steps2Min;
      const scaledHp = baseHp >= 5 ? baseHp + hpBonus : Math.min(5, baseHp + hpBonus);
      const scaledDmg = Math.min(4, baseDamage + dmgBonus);
      if (isRedRequested) {
        return {
          hp: scaledHp * 2,
          damage: scaledDmg * 2,
          isRed: true,
          isGreenGlowing: false,
        };
      }
      return { hp: scaledHp, damage: scaledDmg, isRed: false, isGreenGlowing: false };
    }

    // 7 min .. <10 min: Red variants appear with 2x HP & 2x damage
    if (isRedRequested && this.roundElapsed >= 420) {
      return {
        hp: baseHp * 2,
        damage: baseDamage * 2,
        isRed: true,
        isGreenGlowing: false,
      };
    }

    return { hp: baseHp, damage: baseDamage, isRed: false, isGreenGlowing: false };
  }

  private buildEscalatedHordeEntries(
    pool: EnemyKind[],
    totalCount: number
  ): Array<{ kind: EnemyKind; isRed: boolean }> {
    const safePool: EnemyKind[] = pool.length > 0 ? pool : ['normal'];
    const entries: Array<{ kind: EnemyKind; isRed: boolean }> = [];

    if (this.roundElapsed >= 300) {
      // Pick dominant zombie type defined by seed, alternating between hordes
      const altCandidates =
        safePool.length > 1 && this.prevDominantZombieKind
          ? safePool.filter((k) => k !== this.prevDominantZombieKind)
          : safePool;
      const domKind = altCandidates[Math.floor(this.matchRng() * altCandidates.length)] ?? safePool[0];
      this.prevDominantZombieKind = domKind;
      this.dominantZombieKind = domKind;

      const domCount = Math.max(1, Math.round(totalCount * 0.65));
      const nonDomPool = safePool.filter((k) => k !== domKind);
      for (let i = 0; i < totalCount; i++) {
        if (i < domCount) {
          entries.push({ kind: domKind, isRed: false });
        } else if (nonDomPool.length > 0) {
          entries.push({
            kind: pickSpawnerZombieKind(nonDomPool, this.matchRng),
            isRed: false,
          });
        } else {
          entries.push({ kind: domKind, isRed: false });
        }
      }
    } else {
      for (let i = 0; i < totalCount; i++) {
        entries.push({
          kind: pickSpawnerZombieKind(safePool, this.matchRng),
          isRed: false,
        });
      }
    }

    // Red zombie rolls (7m..10m: 40% for 1 random; 10m..18m: 30% for 3 different kinds)
    if (this.roundElapsed >= 420 && this.roundElapsed < 1080) {
      if (this.roundElapsed < 600) {
        if (this.matchRng() < 0.4) {
          const redKind = safePool[Math.floor(this.matchRng() * safePool.length)];
          if (entries.length > 0) {
            entries[entries.length - 1] = { kind: redKind, isRed: true };
          } else {
            entries.push({ kind: redKind, isRed: true });
          }
        }
      } else if (this.matchRng() < 0.3) {
        const shuffledKinds = [...safePool];
        for (let i = shuffledKinds.length - 1; i > 0; i--) {
          const j = Math.floor(this.matchRng() * (i + 1));
          const tmp = shuffledKinds[i];
          shuffledKinds[i] = shuffledKinds[j];
          shuffledKinds[j] = tmp;
        }
        const redCount = Math.min(3, shuffledKinds.length);
        for (let rIdx = 0; rIdx < redCount; rIdx++) {
          const redKind = shuffledKinds[rIdx];
          const replaceIdx = entries.length - 1 - rIdx;
          if (replaceIdx >= 0) {
            entries[replaceIdx] = { kind: redKind, isRed: true };
          } else {
            entries.push({ kind: redKind, isRed: true });
          }
        }
      }
    }

    // Shuffle horde order with matchRng
    for (let i = entries.length - 1; i > 0; i--) {
      const j = Math.floor(this.matchRng() * (i + 1));
      const tmp = entries[i];
      entries[i] = entries[j];
      entries[j] = tmp;
    }

    return entries;
  }

  private getStarDescentTarget(): { x: number; y: number; statueId?: number } {
    if (this.cityStatues.length > 0 && (this.isCityScenario() || this.matchLightSources.length === 0)) {
      const valid = this.cityStatues.filter((st) => !st.destroyed);
      if (valid.length > 0) {
        const litStatue = valid.find((st) => st.lit);
        const chosen =
          litStatue ??
          valid.reduce((best, cur) =>
            Math.hypot(cur.x - this.width / 2, cur.y - this.height / 2) <
            Math.hypot(best.x - this.width / 2, best.y - this.height / 2)
              ? cur
              : best
          );
        return { x: chosen.x, y: chosen.y - 18, statueId: chosen.id };
      }
    }
    const primaryLs = this.matchLightSources[0];
    const isLampPost = primaryLs
      ? primaryLs.kind === 'lamp_post'
      : this.activeMatchMode === 'graveyard';
    return {
      x: primaryLs ? primaryLs.x : this.editorCampfire.x,
      y: (primaryLs ? primaryLs.y : this.editorCampfire.y) - (isLampPost ? 42 : 8),
    };
  }

  private activateStarBlueFlameReward(targetX: number, targetY: number, statueId?: number) {
    const isRedLine = this.isGraveyardEscalationActive() && this.graveyardStarsEarned >= 7;
    if (!isRedLine) {
      this.blueFlameTimer = Math.max(this.blueFlameTimer, STAR_BLUE_FLAME_DURATION);
    }
    this.blueFlameNoDecayTimer = STAR_BLUE_FLAME_DURATION;
    this.fireFuel = MAX_FIRE_FUEL;
    this.extinguishedTimer = 0;
    this.darknessDefeatTimer = 0;
    this.fireBounceTimer = 0.55;

    if (statueId !== undefined) {
      const st = this.cityStatues.find((s) => s.id === statueId && !s.destroyed);
      if (st) {
        st.lit = true;
        st.lightFuel = 100;
        st.remainingSeconds = Math.max(st.remainingSeconds, STAR_BLUE_FLAME_DURATION);
        st.igniteProgress = 0;
        st.bounceTimer = 0.55;
      }
    }

    soundEngine.playFireLevelUp();
    this.emitLanFx('fire_burst', targetX, targetY, {
      radius: 215,
      blue: !isRedLine,
      color: isRedLine ? '#ff4a4a' : '#7ce8ff',
      count: 24,
      power: 6,
    });
    this.lightPulses.push({
      x: targetX,
      y: targetY,
      radius: 22,
      maxRadius: 215,
      life: 1.4,
      maxLife: 1.4,
      blue: !isRedLine,
      red: isRedLine,
    });
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 55 + Math.random() * 105;
      this.particles.push({
        x: targetX,
        y: targetY,
        z: 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 28 + Math.random() * 38,
        color: isRedLine
          ? i % 3 === 0
            ? '#ffd4d4'
            : i % 2 === 0
              ? '#ff3333'
              : '#ff7b7b'
          : i % 3 === 0
            ? '#fff5b8'
            : i % 2 === 0
              ? '#38b6ff'
              : '#c4f5ff',
        size: 3,
        life: 0.8 + Math.random() * 0.3,
        maxLife: 1.1,
        kind: 'ember',
      });
    }
    this.spawnFloatingText(
      targetX,
      targetY - 28,
      isRedLine ? tx('CHAMA VERMELHA 40s!', 'RED FLAME 40s!') : tx('CHAMA AZUL 40s!', 'BLUE FLAME 40s!'),
      isRedLine ? '#ff5959' : '#5ce1ff'
    );
    this.pushHud(true);
  }

  private updateDescendingStars(dt: number) {
    for (let i = this.descendingStars.length - 1; i >= 0; i--) {
      const ds = this.descendingStars[i];
      if (ds.rattleTimer > 0) {
        ds.rattleTimer = Math.max(0, ds.rattleTimer - dt);
        continue;
      }
      ds.progress = Math.min(1, ds.progress + dt / ds.duration);
      const t = ds.progress;
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const arcX = Math.sin(t * Math.PI) * 26;
      const cx = ds.startX + (ds.targetX - ds.startX) * ease + arcX;
      const cy = ds.startY + (ds.targetY - ds.startY) * ease;

      if (Math.random() < dt * 24) {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 8,
          y: cy + (Math.random() - 0.5) * 8,
          z: 6,
          vx: (Math.random() - 0.5) * 18,
          vy: -10 - Math.random() * 14,
          vz: 14 + Math.random() * 18,
          color:
            ds.starIndex === 6
              ? Math.random() < 0.5
                ? '#ff5959'
                : '#ffaa44'
              : Math.random() < 0.5
                ? '#ffdf5c'
                : '#5ce1ff',
          size: 2,
          life: 0.55,
          maxLife: 0.55,
          kind: 'spark',
        });
      }

      if (ds.progress >= 1) {
        this.activateStarBlueFlameReward(ds.targetX, ds.targetY, ds.statueId);
        this.descendingStars.splice(i, 1);
      }
    }
  }

  private triggerGraveyardStarMilestone(newStarCount: number) {
    this.graveyardStarsEarned = newStarCount;
    this.graveyardStarsVisible = true;
    this.graveyardStarRattleTimer = 1.15;
    if (this.activeMatchMode === 'graveyard') {
      const stage = this.getActiveCampaignStage();
      recordGraveyardStageStars(stage, newStarCount);
      recordGraveyardStageTime(stage, this.roundElapsed);
    }
    const isFinal = newStarCount >= 7;
    soundEngine.playStarMilestone(isFinal);

    if (this.settings.screenShake && this.activeMatchMode !== 'battle') {
      this.screenShake = Math.max(this.screenShake, isFinal ? 9.0 : 4.5);
    }

    const starIndex = newStarCount - 1;
    const target = this.getStarDescentTarget();
    this.descendingStars.push({
      id: this.nextEntityId++,
      starIndex,
      startX: 215 + starIndex * 22,
      startY: 28,
      targetX: target.x,
      targetY: target.y,
      rattleTimer: 0.65,
      progress: 0,
      duration: 2.2,
      statueId: target.statueId,
    });

    if (newStarCount >= 3 && newStarCount < 7) {
      // Scale existing live zombies to match the new 10/12/14/16m tier
      for (const z of this.zombies) {
        if (z.isGreenGlowing) continue;
        const stats = this.computeEscalatedZombieStats(z.kind, Boolean(z.isRed));
        const prevMax = z.maxHp ?? z.hp;
        if (stats.hp > prevMax) {
          z.hp += stats.hp - prevMax;
          z.maxHp = stats.hp;
        }
        z.damage = stats.damage;
      }
      if (newStarCount === 3) {
        this.spawnFloatingText(this.editorCampfire.x, this.editorCampfire.y - 54, tx('+2 HP ZUMBIS!', '+2 ZOMBIE HP!'), '#ff7b54');
      } else {
        this.spawnFloatingText(this.editorCampfire.x, this.editorCampfire.y - 54, tx('+1 HP / +1 DANO!', '+1 HP / +1 DMG!'), '#ff7b54');
      }
    } else if (newStarCount === 1) {
      this.spawnFloatingText(this.editorCampfire.x, this.editorCampfire.y - 54, tx('HORDAS DOMINANTES!', 'DOMINANT HORDES!'), '#ffcf70');
    } else if (newStarCount === 2) {
      this.spawnFloatingText(this.editorCampfire.x, this.editorCampfire.y - 54, tx('ZUMBIS VERMELHOS!', 'RED ZOMBIES!'), '#ff5959');
    } else if (isFinal) {
      // 7/7 Stars: Red Line! All zombies turn bright glowing green with 5 HP and 4 damage
      this.graveyardStarsAllCompleteHoldTimer = 3.2;
      if (!this.isRedLineGraveyardStage()) {
        for (const z of this.zombies) {
          z.isGreenGlowing = true;
          z.isRed = false;
          z.hp = 5;
          z.maxHp = 5;
          z.damage = 4;
          z.hitFlash = Math.max(z.hitFlash, 0.12);
        }
        for (const gs of this.graveyardSpawns) {
          gs.isRed = false;
        }
        for (const cq of this.customSpawnQueue) {
          cq.isRed = false;
        }
      }
      this.spawnFloatingText(
        this.editorCampfire.x,
        this.editorCampfire.y - 58,
        tx('LINHA VERMELHA! ZUMBIS VERDES!', 'RED LINE! GREEN ZOMBIES!'),
        '#7dff7a'
      );
    }

    this.pushHud(true);
  }

  private updateGraveyardEscalationAndStars(dt: number) {
    if (this.graveyardStarRattleTimer > 0) {
      this.graveyardStarRattleTimer = Math.max(0, this.graveyardStarRattleTimer - dt);
    }

    while (
      this.graveyardStarsEarned < GRAVEYARD_STAR_THRESHOLDS_SECONDS.length &&
      this.roundElapsed >= GRAVEYARD_STAR_THRESHOLDS_SECONDS[this.graveyardStarsEarned]
    ) {
      this.triggerGraveyardStarMilestone(this.graveyardStarsEarned + 1);
    }

    if (this.graveyardStarsEarned >= 7) {
      if (this.graveyardStarsAllCompleteHoldTimer > 0) {
        this.graveyardStarsAllCompleteHoldTimer = Math.max(
          0,
          this.graveyardStarsAllCompleteHoldTimer - dt
        );
      } else if (this.graveyardStarsDismissProgress < 1) {
        this.graveyardStarsDismissProgress = Math.min(
          1,
          this.graveyardStarsDismissProgress + dt / 0.65
        );
        if (this.graveyardStarsDismissProgress >= 1) {
          this.graveyardStarsVisible = false;
          this.pushHud(true);
        }
      }
    }

    if (this.descendingStars.length > 0) {
      this.updateDescendingStars(dt);
    }
  }

  private startCustomHorde() {
    this.customHordeNumber += 1;
    const rules = this.activeSandboxRules;
    const hourIndex = rules.endlessSurvival
      ? Math.min(8, (this.customHordeNumber - 1) * 2)
      : this.getCurrentHourIndex();

    const queue: Array<{ kind: EnemyKind; isRed?: boolean }> = [];
    const autoKinds: EnemyKind[] = [];
    const enabledKinds: EnemyKind[] = [];
    let hasAnyFixedCount = false;

    for (const def of ZOMBIE_LIST) {
      const zRule = rules.zombieRules[def.id];
      if (!zRule || !zRule.enabled) continue;
      enabledKinds.push(def.id);
      const available =
        zRule.startHorde !== null
          ? this.customHordeNumber >= zRule.startHorde
          : def.availableFromHour <= hourIndex;
      if (!available) continue;

      if (zRule.countPerHorde !== null) {
        hasAnyFixedCount = true;
        for (let i = 0; i < zRule.countPerHorde; i++) {
          queue.push({ kind: def.id, isRed: false });
        }
      } else {
        autoKinds.push(def.id);
      }
    }

    const is15MinExtra = this.is15MinuteMatchMode() ? 4 : 0;
    if (autoKinds.length > 0) {
      const baseAuto =
        Math.min(
          20,
          (hasAnyFixedCount ? 2 : 4) + this.completedHordes * 2 + (this.activePlayerCount - 1) * 2
        ) + is15MinExtra;
      if (rules.endlessSurvival && this.roundElapsed >= 300) {
        const escalated = this.buildEscalatedHordeEntries(autoKinds, baseAuto);
        queue.push(...escalated);
      } else {
        for (let i = 0; i < baseAuto; i++) {
          queue.push({ kind: pickSpawnerZombieKind(autoKinds, this.matchRng), isRed: false });
        }
        // Apply red zombie chance even in 7..18m if autoKinds is used
        if (rules.endlessSurvival && this.roundElapsed >= 420 && this.roundElapsed < 1080) {
          if (this.roundElapsed < 600 && this.matchRng() < 0.4 && queue.length > 0) {
            const rk = autoKinds[Math.floor(this.matchRng() * autoKinds.length)];
            queue[queue.length - 1] = { kind: rk, isRed: true };
          }
        }
      }
    } else {
      if (is15MinExtra > 0 && enabledKinds.length > 0) {
        for (let i = 0; i < is15MinExtra; i++) {
          queue.push({ kind: pickSpawnerZombieKind(enabledKinds, this.matchRng), isRed: false });
        }
      }
      if (
        rules.endlessSurvival &&
        queue.length > 0 &&
        enabledKinds.length > 0 &&
        this.roundElapsed >= 420 &&
        this.roundElapsed < 1080
      ) {
        if (this.roundElapsed < 600) {
          if (this.matchRng() < 0.4) {
            const rk = enabledKinds[Math.floor(this.matchRng() * enabledKinds.length)];
            queue[queue.length - 1] = { kind: rk, isRed: true };
          }
        } else if (this.matchRng() < 0.3) {
          const shuffled = [...enabledKinds];
          for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(this.matchRng() * (i + 1));
            const tmp = shuffled[i];
            shuffled[i] = shuffled[j];
            shuffled[j] = tmp;
          }
          const redCount = Math.min(3, shuffled.length);
          for (let rIdx = 0; rIdx < redCount; rIdx++) {
            const replaceIdx = queue.length - 1 - rIdx;
            if (replaceIdx >= 0) {
              queue[replaceIdx] = { kind: shuffled[rIdx], isRed: true };
            }
          }
        }
      }
    }

    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(this.matchRng() * (i + 1));
      const tmp = queue[i];
      queue[i] = queue[j];
      queue[j] = tmp;
    }

    this.customSpawnQueue = queue;
    this.spawnTimer = 0.12;
  }

  private pickEdgeSpawnCoords(): { sx: number; sy: number } {
    const pad = 20;
    const side = Math.floor(this.matchRng() * 4);
    if (side === 0) {
      return { sx: 64 + this.matchRng() * (this.width - 128), sy: -pad };
    }
    if (side === 1) {
      return { sx: 64 + this.matchRng() * (this.width - 128), sy: this.height + pad };
    }
    if (side === 2) {
      return { sx: -pad, sy: 64 + this.matchRng() * (this.height - 128) };
    }
    return { sx: this.width + pad, sy: 64 + this.matchRng() * (this.height - 128) };
  }

  private spawnCustomQueuedZombie(kind: EnemyKind, progress: number, isRed = false) {
    const matchingGraves = this.graves.filter(
      (g) => !g.allowedKinds || g.allowedKinds.length === 0 || g.allowedKinds.includes(kind)
    );
    const matchingNodes = this.editorZombieSpawns.filter(
      (n) => !n.allowedKinds || n.allowedKinds.length === 0 || n.allowedKinds.includes(kind)
    );

    const sources: Array<'grave' | 'node' | 'edge'> = [];
    if (matchingGraves.length > 0) sources.push('grave');
    if (matchingNodes.length > 0) sources.push('node');
    if (this.activeSandboxRules.spawnFromEdges) sources.push('edge');

    // If filters excluded everything, fall back to any available spawn point on the map
    if (sources.length === 0) {
      if (this.graves.length > 0) sources.push('grave');
      if (this.editorZombieSpawns.length > 0) sources.push('node');
    }
    if (sources.length === 0) return;

    const chosenSource = sources[Math.floor(this.matchRng() * sources.length)];
    if (chosenSource === 'grave') {
      const pool = matchingGraves.length > 0 ? matchingGraves : this.graves;
      const g = pool[Math.floor(this.matchRng() * pool.length)];
      if (g) {
        g.shakeTimer = 1.0;
        this.graveyardSpawns.push({
          x: g.x,
          y: Math.min(this.height - 44, g.y + 22),
          timer: 1.0,
          kind,
          isRed,
        });
      }
      return;
    }

    if (chosenSource === 'node') {
      const pool = matchingNodes.length > 0 ? matchingNodes : this.editorZombieSpawns;
      const node = pool[this.activeZombieSpawnIndex++ % pool.length];
      const sx = node.x + (this.matchRng() - 0.5) * 24;
      const sy = node.y + (this.matchRng() - 0.5) * 24;
      this.zombies.push(
        this.createPreparedZombie(kind, sx, sy, this.fireFuel <= 0, progress, isRed)
      );
      return;
    }

    const { sx, sy } = this.pickEdgeSpawnCoords();
    this.zombies.push(this.createPreparedZombie(kind, sx, sy, false, progress, isRed));
  }

  private updateCustomSpawner(dt: number) {
    this.updateGraveyardPendingSpawns(dt);

    const progress = this.activeSandboxRules.endlessSurvival
      ? Math.min(1, this.roundElapsed / 600)
      : Math.max(0, Math.min(1, this.roundElapsed / this.roundDurationSeconds));

    if (this.hordeGapTimer > 0) {
      this.hordeGapTimer = Math.max(0, this.hordeGapTimer - dt);
      if (this.hordeGapTimer === 0) {
        this.startCustomHorde();
        this.pushHud(true);
      }
      return;
    }

    const maxCap =
      (this.activeSandboxRules.maxConcurrentZombies ?? 20 + (this.activePlayerCount - 1) * 3) +
      (this.is15MinuteMatchMode() ? 4 : 0);
    if (this.customSpawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (
        this.spawnTimer <= 0 &&
        this.zombies.length + this.graveyardSpawns.length < maxCap
      ) {
        const nextEntry = this.customSpawnQueue.shift()!;
        this.spawnCustomQueuedZombie(nextEntry.kind, progress, Boolean(nextEntry.isRed));
        this.spawnTimer = 0.25 + this.matchRng() * 0.35;
      }
      return;
    }

    if (this.zombies.length === 0 && this.graveyardSpawns.length === 0) {
      this.completedHordes += 1;
      this.hordeGapTimer = Math.max(1, this.activeSandboxRules.hordeIntervalSeconds);
      this.pushHud(true);
    }
  }

  private updateSpawner(dt: number) {
    if (this.activeMatchMode === 'graveyard') {
      this.updateGraveyardPendingSpawns(dt);

      if (this.hordeGapTimer > 0) {
        this.hordeGapTimer = Math.max(0, this.hordeGapTimer - dt);
        if (this.hordeGapTimer === 0) {
          this.startGraveyardHorde();
          this.pushHud(true);
        }
      } else if (this.zombies.length === 0 && this.graveyardSpawns.length === 0) {
        this.completedHordes += 1;
        this.hordeGapTimer = 3.5;
        this.pushHud(true);
      }
      return;
    }

    if (this.activeMatchMode === 'custom') {
      this.updateCustomSpawner(dt);
      return;
    }

    if (this.activeMatchMode === 'battle') {
      // Modo Batalha: zumbis com 50% de spawn/limite em todos os cenários
      this.battleZombieSpawnTimer -= dt;
      const battleCap = Math.max(3, Math.round((6 + this.activePlayerCount * 2) * 0.5));
      if (this.battleZombieSpawnTimer <= 0) {
        this.battleZombieSpawnTimer = 4.6 + this.matchRng() * 1.4;
        if (this.zombies.length < battleCap) {
          const progress = Math.max(
            0,
            Math.min(1, this.roundElapsed / Math.max(1, this.roundDurationSeconds))
          );
          this.spawnZombie(progress);
        }
      }
      return;
    }

    if (this.isDlc2Active() && this.dlc2State) {
      if (this.dlc2CutsceneDirector) return;
      const st = this.dlc2State;
      const legCfg = getDlc2LegConfig(st.leg);
      const coopCapExtra = (this.activePlayerCount - 1) * 2;
      const stallExtra = st.stalledWaitingResources ? 3 : 0;
      const maxCap = legCfg.maxConcurrent + coopCapExtra + stallExtra;
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const baseRate =
          st.leg === 1 ? 2.15 : st.leg === 2 ? 1.65 : st.leg === 3 ? 1.35 : st.leg === 4 ? 1.0 : 0.8;
        const coopScale = 1 / (1 + (this.activePlayerCount - 1) * 0.22);
        this.spawnTimer = (baseRate + this.matchRng() * 0.55) * coopScale;
        if (this.zombies.length < maxCap) {
          const { sx, sy } = this.pickEdgeSpawnCoords();
          const kind = pickSpawnerZombieKind(legCfg.allowedEnemies, this.matchRng);
          const nightProgress = Math.min(1, (st.leg - 1) / 4);
          this.zombies.push(this.createPreparedZombie(kind, sx, sy, false, nightProgress));
        }
      }
      return;
    }

    if (this.isDlc3Active() && this.dlc3State) {
      if (this.dlc3CutsceneDirector) return;
      const st = this.dlc3State;
      const seg = st.segment;
      const maxCap = seg === 'forest_edge' ? 6 : seg === 'traffic_core' ? 11 : 14;
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const baseRate = seg === 'forest_edge' ? 3.2 : seg === 'traffic_core' ? 2.2 : 1.75;
        this.spawnTimer = baseRate + this.matchRng() * 0.65;
        if (this.zombies.length < maxCap) {
          this.spawnDlc3ZombieFromSide();
        }
      }
      return;
    }

    const progress = Math.max(0, Math.min(1, this.roundElapsed / this.roundDurationSeconds));
    const hourIndex = Math.min(8, Math.floor(progress * 9));
    const milestone = getNightMilestone(hourIndex);
    const phase = getNightPhase(hourIndex);
    const dlc1Phase = this.isDlc1Active() ? this.getActiveDlc1Phase() : null;
    const isDlc1Act1 = dlc1Phase === 'act1_camp' || dlc1Phase === 'act1_door_open';
    const isDlc1Rush =
      dlc1Phase === 'act1_door_open' || dlc1Phase === 'act3_breach';
    const rushExtra = dlc1Phase === 'act3_breach' ? 14 : dlc1Phase === 'act1_door_open' ? 3 : 0;
    const maxCap =
      this.getEffectiveMaxConcurrent(milestone) +
      (rushExtra > 0 ? rushExtra : dlc1Phase === 'act2_cabin' ? 1 : 0);

    if (this.waveBreakTimer > 0) {
      this.waveBreakTimer = isDlc1Rush ? 0 : Math.max(0, this.waveBreakTimer - dt);
      if (this.waveBreakTimer === 0) {
        this.currentWaveTotalHordes = phase === 'dusk' ? 2 : 3;
        this.currentWaveHordeIndex = 1;
        this.wavePostSpawnWait = 0;
        this.startHordeForMilestone(milestone, progress, hourIndex);
        this.pushHud(true);
      }
      return;
    }

    if (this.hordeGapTimer > 0) {
      this.hordeGapTimer = isDlc1Rush ? 0 : Math.max(0, this.hordeGapTimer - dt);
      if (this.hordeGapTimer === 0) {
        if (this.currentWaveHordeIndex === 0) {
          this.currentWaveTotalHordes = phase === 'dusk' ? 2 : 3;
          this.currentWaveHordeIndex = 1;
        } else {
          this.currentWaveHordeIndex += 1;
        }
        this.wavePostSpawnWait = 0;
        this.startHordeForMilestone(milestone, progress, hourIndex);
      }
      return;
    }

    if (this.currentHordeRemainingToSpawn > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const fastRate = phase === 'dawn_hours' ? 0.65 : phase === 'midnight' ? 0.85 : 1.05;
        const rateScale =
          dlc1Phase === 'act3_breach'
            ? 0.25
            : dlc1Phase === 'act1_door_open'
              ? 0.68
              : isDlc1Act1
                ? 0.9
                : this.isDlc1Active()
                  ? 1.05
                  : this.isForestOrCityCampaignMode()
                    ? 0.42 * this.getCampaignSpawnScale().rateMult
                    : 1;
        this.spawnTimer =
          (fastRate + this.matchRng() * 0.45) *
          rateScale *
          (this.isExtraCheatActive('apocalipse') ? 0.35 : 1);

        if (this.zombies.length < maxCap) {
          this.spawnZombie(progress);
          this.currentHordeRemainingToSpawn -= 1;
        }
      }
      return;
    }

    const gapScale =
      dlc1Phase === 'act3_breach'
        ? 0.3
        : dlc1Phase === 'act1_door_open'
          ? 0.4
          : isDlc1Act1
            ? 0.8
            : this.isDlc1Active()
              ? 0.7
              : this.isForestOrCityCampaignMode()
                ? 0.65
                : 1;
    if (this.currentWaveHordeIndex < this.currentWaveTotalHordes) {
      this.completedHordes += 1;
      this.hordeGapTimer = (phase === 'dusk' ? 4.8 : phase === 'midnight' ? 3.8 : 3.0) * gapScale;
      return;
    }

    this.wavePostSpawnWait += dt;
    if (isDlc1Rush || this.zombies.length === 0 || this.wavePostSpawnWait >= 9.0) {
      this.completedHordes += 1;
      this.waveBreakTimer = isDlc1Rush
        ? dlc1Phase === 'act1_door_open'
          ? 0.8
          : 0.4
        : (9.0 + this.matchRng() * 5.0) * gapScale;
      this.pushHud(true);
    }
  }

  private getZombieSpeedMultiplier(): number {
    const modMult = this.lastMatchSetup.modifiers?.includes('fast_zombies')
      ? FAST_ZOMBIES_SPEED_MULTIPLIER
      : 1;
    const sandboxMult =
      this.activeMatchMode === 'custom' ? this.activeSandboxRules.zombieSpeedMultiplier : 1;
    const apocMult = this.isExtraCheatActive('apocalipse') ? 1.45 : 1;
    const slowMult = this.isExtraCheatActive('camera_lenta') ? 0.5 : 1;
    return modMult * sandboxMult * apocMult * slowMult;
  }

  private createPreparedZombie(
    kind: EnemyKind,
    x: number,
    y: number,
    emergeFromGround: boolean,
    nightProgress: number,
    isRedRequested = false
  ): Zombie {
    const def = getZombieDefinition(kind);
    const speedMult = this.getZombieSpeedMultiplier();
    const baseDesignSpeed = def.speedDesignPx ?? 22;
    const speed =
      kind === 'normal'
        ? (44 + nightProgress * 24 + this.matchRng() * 6) * speedMult
        : baseDesignSpeed * ARENA_RENDER_SCALE * speedMult;
    const escalated = this.computeEscalatedZombieStats(kind, isRedRequested);

    return {
      id: this.nextEntityId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      hp: escalated.hp,
      maxHp: escalated.hp,
      speed,
      damage: escalated.damage,
      isRed: escalated.isRed,
      isGreenGlowing: escalated.isGreenGlowing,
      facingAngle: Math.atan2(this.editorCampfire.y - y, this.editorCampfire.x - x),
      walkPhase: this.matchRng() * Math.PI * 2,
      hitFlash: 0,
      knockX: 0,
      knockY: 0,
      variant: Math.floor(this.matchRng() * 4),
      burnTimer: 0,
      burnTickTimer: 0,
      burnDamage: 1,
      repelTimer: 0,
      repelOriginX: 0,
      repelOriginY: 0,
      stolenFuel: 0,
      emergeTimer: emergeFromGround ? 0.55 : 0,
      lastHitByPlayerId: null,
      attackCooldown: kind === 'spitter' ? 1.6 + this.matchRng() * 1.0 : 0,
      specialTimer: 0,
      targetFire: kind === 'extinguisher',
    };
  }

  private spawnZombie(nightProgress: number) {
    let sx = 0;
    let sy = 0;
    let emergeFromGround = false;
    let spawnAllowedKinds: EnemyKind[] | undefined;

    if (this.activeMatchMode === 'battle') {
      emergeFromGround = true;
      for (let attempt = 0; attempt < 20; attempt++) {
        const cx = 64 + this.matchRng() * (this.width - 128);
        const cy = 64 + this.matchRng() * (this.height - 128);
        const tooClosePlayer = this.players.some(
          (pl) => pl.alive && Math.hypot(cx - pl.x, cy - pl.y) < 175
        );
        const tooCloseCamp = this.battleCampfires.some(
          (bf) => Math.hypot(cx - bf.x, cy - bf.y) < 110
        );
        if (!tooClosePlayer && !tooCloseCamp) {
          sx = cx;
          sy = cy;
          break;
        }
      }
      if (sx === 0 && sy === 0) {
        sx = this.matchRng() < 0.5 ? 48 : this.width - 48;
        sy = 72 + this.matchRng() * (this.height - 144);
      }
      const battlePool: EnemyKind[] =
        nightProgress < 0.25
          ? ['normal', 'normal', 'runner']
          : ['normal', 'normal', 'runner', 'spitter', 'tracker', 'extinguisher', 'brute'];
      const chosenKind = battlePool[Math.floor(this.matchRng() * battlePool.length)];
      this.zombies.push(this.createPreparedZombie(chosenKind, sx, sy, emergeFromGround, nightProgress));
      return;
    } else if (this.activeMatchMode === 'custom') {
      // Build / Custom maps must strictly spawn ONLY at placed zombie spawns
      if (this.editorZombieSpawns.length === 0) {
        return;
      }
      const idx = this.activeZombieSpawnIndex++ % this.editorZombieSpawns.length;
      const node = this.editorZombieSpawns[idx];
      sx = node.x + (this.matchRng() - 0.5) * 24;
      sy = node.y + (this.matchRng() - 0.5) * 24;
      emergeFromGround = this.fireFuel <= 0;
      spawnAllowedKinds = node.allowedKinds;
    } else if (this.isDlc1CabinInteriorPhase()) {
      emergeFromGround = false;
      const edge = this.pickEdgeSpawnCoords();
      sx = edge.sx;
      sy = edge.sy;
    } else if (this.isDlc1Active()) {
      emergeFromGround = true;
      let picked = false;
      for (let attempt = 0; attempt < 24; attempt++) {
        const cx = Math.round(52 + this.matchRng() * (this.width - 104));
        const cy = Math.round(62 + this.matchRng() * (this.height - 114));
        const nearPlayer = this.players.some(
          (pl) => pl.alive && Math.hypot(cx - pl.x, cy - pl.y) < 92
        );
        const insideSolid = this.obstacles.some((o) => {
          if (
            o.kind === 'dlc_cabin_wall' ||
            o.kind === 'camp_van' ||
            o.kind === 'camp_table' ||
            o.kind === 'dlc3_car'
          ) {
            return (
              Math.abs(cx - o.x) < (o.halfW ?? o.radius) + 16 &&
              Math.abs(cy - o.y) < (o.halfH ?? 16) + 16
            );
          }
          return Math.hypot(cx - o.x, cy - o.y) < o.radius + 14;
        });
        if (!nearPlayer && !insideSolid) {
          sx = cx;
          sy = cy;
          picked = true;
          break;
        }
      }
      if (!picked) {
        const living = this.players.filter((p) => p.alive);
        const anchor = living[Math.floor(this.matchRng() * Math.max(1, living.length))] ?? {
          x: this.width / 2,
          y: this.height / 2,
        };
        const ang = this.matchRng() * Math.PI * 2;
        const dist = 110 + this.matchRng() * 110;
        sx = Math.max(48, Math.min(this.width - 48, anchor.x + Math.cos(ang) * dist));
        sy = Math.max(58, Math.min(this.height - 48, anchor.y + Math.sin(ang) * dist));
      }
    } else if (this.fireFuel <= 0 && !this.isDlc1Active()) {
      emergeFromGround = true;
      const living = this.players.filter((p) => p.alive);
      const anchor = living[Math.floor(this.matchRng() * Math.max(1, living.length))] ?? {
        x: this.editorCampfire.x,
        y: this.editorCampfire.y,
      };
      const ang = this.matchRng() * Math.PI * 2;
      const dist = 96 + this.matchRng() * 116;
      sx = Math.max(48, Math.min(this.width - 48, anchor.x + Math.cos(ang) * dist));
      sy = Math.max(48, Math.min(this.height - 48, anchor.y + Math.sin(ang) * dist));
    } else if (this.editorZombieSpawns.length > 0) {
      const idx = this.activeZombieSpawnIndex++ % this.editorZombieSpawns.length;
      const node = this.editorZombieSpawns[idx];
      sx = node.x + (this.matchRng() - 0.5) * 24;
      sy = node.y + (this.matchRng() - 0.5) * 24;
      spawnAllowedKinds = node.allowedKinds;
    } else {
      const cornerRoll = this.matchRng();
      const pad = 20;
      if (cornerRoll < 0.7) {
        const c = Math.floor(this.matchRng() * 4);
        const jitter = this.matchRng() * 96;
        if (c === 0) {
          sx = this.matchRng() < 0.5 ? -pad : jitter;
          sy = sx < 0 ? jitter : -pad;
        } else if (c === 1) {
          sx = this.matchRng() < 0.5 ? this.width + pad : this.width - jitter;
          sy = sx > this.width ? jitter : -pad;
        } else if (c === 2) {
          sx = this.matchRng() < 0.5 ? -pad : jitter;
          sy = sx < 0 ? this.height - jitter : this.height + pad;
        } else {
          sx = this.matchRng() < 0.5 ? this.width + pad : this.width - jitter;
          sy = sx > this.width ? this.height - jitter : this.height + pad;
        }
      } else {
        const side = Math.floor(this.matchRng() * 4);
        if (side === 0) {
          sx = this.width / 2 + (this.matchRng() - 0.5) * 88;
          sy = -pad;
        } else if (side === 1) {
          sx = this.width / 2 + (this.matchRng() - 0.5) * 88;
          sy = this.height + pad;
        } else if (side === 2) {
          sx = -pad;
          sy = this.height / 2 + (this.matchRng() - 0.5) * 88;
        } else {
          sx = this.width + pad;
          sy = this.height / 2 + (this.matchRng() - 0.5) * 88;
        }
      }
    }

    const hourIndex = this.getCurrentHourIndex();
    const dlc1AllExceptExtinguisher: EnemyKind[] = [
      'normal',
      'runner',
      'gnawer',
      'spitter',
      'tracker',
      'brute',
    ];
    const enabledPool = this.isDlc1Active()
      ? dlc1AllExceptExtinguisher.filter(
          (k) => !spawnAllowedKinds || spawnAllowedKinds.includes(k)
        )
      : getEnabledSpawnerZombieKindsAtHour(hourIndex, spawnAllowedKinds);
    let chosenKind: EnemyKind;

    if (spawnAllowedKinds && spawnAllowedKinds.length > 0) {
      chosenKind = pickSpawnerZombieKind(enabledPool, this.matchRng);
    } else if (this.currentHordeSpecialsRemaining <= 0) {
      chosenKind = enabledPool.includes('normal') ? 'normal' : pickSpawnerZombieKind(enabledPool, this.matchRng);
    } else {
      const perKindCap: Partial<Record<EnemyKind, number>> = {
        runner: this.activePlayerCount >= 3 ? 3 : 2,
        gnawer: this.activePlayerCount >= 2 ? 2 : 1,
        spitter: 2,
        tracker: this.activePlayerCount >= 3 ? 2 : 1,
        brute: this.activePlayerCount >= 3 ? 2 : 1,
        extinguisher: this.activePlayerCount >= 2 ? 2 : 1,
      };
      const counts = new Map<EnemyKind, number>();
      for (const z of this.zombies) {
        counts.set(z.kind, (counts.get(z.kind) ?? 0) + 1);
      }
      const filteredPool = enabledPool.filter((kind) => {
        if (kind === 'normal') return true;
        if (this.isDlc1Active() && kind === 'extinguisher') {
          return false;
        }
        const cap = perKindCap[kind] ?? 2;
        return (counts.get(kind) ?? 0) < cap;
      });
      const nonRepeatPool = filteredPool.filter(
        (kind) => kind === 'normal' || kind !== this.lastSpawnedSpecialKind
      );
      const finalPool =
        nonRepeatPool.some((k) => k !== 'normal')
          ? nonRepeatPool
          : filteredPool.length > 0
            ? filteredPool
            : (['normal'] as EnemyKind[]);
      chosenKind = pickSpawnerZombieKind(finalPool, this.matchRng);
      if (chosenKind !== 'normal') {
        this.currentHordeSpecialsRemaining = Math.max(0, this.currentHordeSpecialsRemaining - 1);
        this.lastSpawnedSpecialKind = chosenKind;
      }
    }
    if (this.isDlc1Active() && chosenKind === 'extinguisher') {
      chosenKind = 'normal';
    }

    this.zombies.push(
      this.createPreparedZombie(chosenKind, sx, sy, emergeFromGround, nightProgress)
    );
  }

  private findNearestLivingPlayer(zx: number, zy: number): Player | null {
    if (this.isExtraCheatActive('fantasma')) return null;
    let best: Player | null = null;
    let bestD2 = Infinity;
    for (const p of this.players) {
      if (!p.alive || this.isDlc2PlayerBoarded(p.id)) continue;
      const dx = p.x - zx;
      const dy = p.y - zy;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = p;
      }
    }
    return best;
  }

  private updateZombies(dt: number) {
    if (this.dlc1FinaleDirector || (this.isDlc1Active() && this.getActiveDlc1Phase() === 'epilogue')) {
      return;
    }
    const dlc2 = this.isDlc2Active() && this.dlc2State ? this.dlc2State : null;
    const survivors: Zombie[] = [];

    for (const z of this.zombies) {
      let attackPlayerFallback = false;
      if (z.hitFlash > 0) {
        z.hitFlash = Math.max(0, z.hitFlash - dt);
      }
      if (dlc2 && z.kind !== 'spitter' && (z.attackCooldown ?? 0) > 0) {
        z.attackCooldown = Math.max(0, (z.attackCooldown ?? 0) - dt);
      }

      if (z.emergeTimer > 0) {
        z.emergeTimer = Math.max(0, z.emergeTimer - dt);
        if (Math.random() < dt * 10) {
          this.particles.push({
            x: z.x + (Math.random() - 0.5) * 16,
            y: z.y,
            z: 2,
            vx: (Math.random() - 0.5) * 48,
            vy: (Math.random() - 0.5) * 36,
            vz: 28 + Math.random() * 28,
            color: '#4f3a28',
            size: 2,
            life: 0.3,
            maxLife: 0.3,
            kind: 'wood',
          });
        }
        survivors.push(z);
        continue;
      }

      if (z.burnTimer > 0) {
        z.burnTimer = Math.max(0, z.burnTimer - dt);
        z.burnTickTimer -= dt;
        if (z.burnTickTimer <= 0) {
          z.burnTickTimer = 1.0;
          z.hp -= z.burnDamage || 1;
          z.hitFlash = 0.08;
          this.spawnHitSparks(z.x, z.y - 12, '#ff8c29');
        }
      }

      if (z.hp <= 0 && z.hitFlash <= 0) {
        this.handleZombieDeath(z);
        continue;
      }

      if (z.pinnedTimer && z.pinnedTimer > 0) {
        z.pinnedTimer = Math.max(0, z.pinnedTimer - dt);
        if (z.pinnedTimer === 0) {
          z.pinnedByNail = false;
        }
      }
      if (z.interruptTimer && z.interruptTimer > 0) {
        z.interruptTimer = Math.max(0, z.interruptTimer - dt);
      }
      if (z.alertTimer && z.alertTimer > 0) {
        z.alertTimer = Math.max(0, z.alertTimer - dt);
      }

      if (this.isExtraCheatActive('estatua')) {
        z.vx = 0;
        z.vy = 0;
        z.x += z.knockX * dt;
        z.y += z.knockY * dt;
        z.knockX *= Math.pow(0.01, dt);
        z.knockY *= Math.pow(0.01, dt);
        this.resolveSolidCollisions(z, z.kind === 'brute' ? 14 : 10, false);
        z.x = Math.max(22, Math.min(this.width - 22, z.x));
        z.y = Math.max(26, Math.min(this.height - 22, z.y));
        survivors.push(z);
        continue;
      }

      if ((z.pinnedTimer ?? 0) > 0 || (z.interruptTimer ?? 0) > 0) {
        if ((z.interruptTimer ?? 0) > 0 && z.kind === 'spitter' && (z.specialTimer ?? 0) > 0) {
          z.specialTimer = 0;
          z.attackCooldown = Math.max(z.attackCooldown ?? 0, 1.0);
        }
        z.vx = 0;
        z.vy = 0;
      } else if (z.repelTimer > 0) {
        z.repelTimer = Math.max(0, z.repelTimer - dt);
        const rdx = z.x - z.repelOriginX;
        const rdy = z.y - z.repelOriginY;
        const rdist = Math.hypot(rdx, rdy) || 1;
        z.vx = (rdx / rdist) * z.speed * 1.45;
        z.vy = (rdy / rdist) * z.speed * 1.45;
      } else if (
        (z.alertTimer ?? 0) > 0 &&
        z.kind !== 'gnawer' &&
        z.alertTargetX !== undefined &&
        z.alertTargetY !== undefined
      ) {
        const adx = z.alertTargetX - z.x;
        const ady = z.alertTargetY - z.y;
        const adist = Math.hypot(adx, ady) || 1;
        if (adist <= 24) {
          z.alertTimer = 0;
          z.vx = 0;
          z.vy = 0;
        } else {
          z.vx = (adx / adist) * z.speed * 1.14;
          z.vy = (ady / adist) * z.speed * 1.14;
        }
      } else if (z.kind === 'gnawer') {
        const fleeToClosestBorder = (speedMult: number) => {
          const dLeft = z.x;
          const dRight = this.width - z.x;
          const dTop = z.y;
          const dBot = this.height - z.y;
          const minEdge = Math.min(dLeft, dRight, dTop, dBot);
          let edgeX = z.x;
          let edgeY = z.y;
          if (minEdge === dLeft) edgeX = -44;
          else if (minEdge === dRight) edgeX = this.width + 44;
          else if (minEdge === dTop) edgeY = -44;
          else edgeY = this.height + 44;
          const dx = edgeX - z.x;
          const dy = edgeY - z.y;
          const d = Math.hypot(dx, dy) || 1;
          z.vx = (dx / d) * z.speed * speedMult;
          z.vy = (dy / d) * z.speed * speedMult;
          return z.x < -28 || z.x > this.width + 28 || z.y < -28 || z.y > this.height + 28;
        };

        if (z.stolenFuel > 0 || this.isExtraCheatActive('ratoeira')) {
          if (fleeToClosestBorder(1.12)) {
            continue;
          }
        } else if (dlc2) {
          if (dlc2.gas > 0) {
            const targetX = dlc2.carX - 24;
            const targetY = dlc2.carY;
            const dx = targetX - z.x;
            const dy = targetY - z.y;
            const d = Math.hypot(dx, dy) || 1;
            if (d <= 30) {
              const steal = Math.min(dlc2.gas, 15);
              dlc2.gas = Math.max(0, dlc2.gas - steal);
              z.stolenFuel = Math.max(1, steal);
              z.specialTimer = 1;
              this.spawnFloatingText(z.x, z.y - 24, tx('ROUBOU GASOLINA!', 'STOLE GAS!'), '#ff9f43');
              soundEngine.playPickup(0);
              this.pushHud(true);
            } else {
              z.vx = (dx / d) * z.speed;
              z.vy = (dy / d) * z.speed;
            }
          } else {
            const gasIdx = this.items.findIndex((it) => it.kind === 'gas_can');
            if (gasIdx >= 0) {
              const targetItem = this.items[gasIdx];
              const dx = targetItem.x - z.x;
              const dy = targetItem.y - z.y;
              const d = Math.hypot(dx, dy) || 1;
              if (d <= 24) {
                this.items.splice(gasIdx, 1);
                z.stolenFuel = 15;
                z.specialTimer = 1;
                this.spawnFloatingText(z.x, z.y - 24, tx('ROUBOU GALÃO!', 'STOLE GAS CAN!'), '#ff9f43');
                soundEngine.playPickup(0);
              } else {
                z.vx = (dx / d) * z.speed;
                z.vy = (dy / d) * z.speed;
              }
            } else {
              attackPlayerFallback = true;
              const target = this.findNearestLivingPlayer(z.x, z.y);
              if (target) {
                const dx = target.x - z.x;
                const dy = target.y - z.y;
                const d = Math.hypot(dx, dy) || 1;
                z.vx = (dx / d) * z.speed;
                z.vy = (dy / d) * z.speed;
              } else {
                z.vx = 0;
                z.vy = 0;
              }
            }
          }
        } else {
          // Steal ANY item lying on the ground first (drop items or ground weapons)
          let bestItemIdx = -1;
          let bestItemDist = Infinity;
          for (let ii = 0; ii < this.items.length; ii++) {
            const d = Math.hypot(this.items[ii].x - z.x, this.items[ii].y - z.y);
            if (d < bestItemDist) {
              bestItemDist = d;
              bestItemIdx = ii;
            }
          }
          let bestWepIdx = -1;
          let bestWepDist = Infinity;
          for (let wi = 0; wi < this.groundWeapons.length; wi++) {
            const d = Math.hypot(this.groundWeapons[wi].x - z.x, this.groundWeapons[wi].y - z.y);
            if (d < bestWepDist) {
              bestWepDist = d;
              bestWepIdx = wi;
            }
          }

          if (bestItemIdx >= 0 && bestItemDist <= bestWepDist) {
            const targetItem = this.items[bestItemIdx];
            const dx = targetItem.x - z.x;
            const dy = targetItem.y - z.y;
            const d = Math.hypot(dx, dy) || 1;
            if (d <= 24) {
              this.items.splice(bestItemIdx, 1);
              z.stolenItemKind = targetItem.kind;
              z.stolenFuel =
                targetItem.kind === 'trunk'
                  ? TRUNK_FUEL
                  : targetItem.kind === 'branch'
                    ? BRANCH_FUEL
                    : 15;
              z.specialTimer = 1;
              this.spawnFloatingText(z.x, z.y - 22, tx('ROUBOU ITEM!', 'STOLE ITEM!'), '#ff9f43');
              soundEngine.playPickup(0);
            } else {
              z.vx = (dx / d) * z.speed;
              z.vy = (dy / d) * z.speed;
            }
          } else if (bestWepIdx >= 0) {
            const targetWep = this.groundWeapons[bestWepIdx];
            const dx = targetWep.x - z.x;
            const dy = targetWep.y - z.y;
            const d = Math.hypot(dx, dy) || 1;
            if (d <= 24) {
              this.groundWeapons.splice(bestWepIdx, 1);
              z.stolenWeaponId = targetWep.weaponId;
              z.stolenFuel = 15;
              z.specialTimer = 1;
              this.spawnFloatingText(z.x, z.y - 22, tx('ROUBOU ARMA!', 'STOLE WEAPON!'), '#ff9f43');
              soundEngine.playPickup(0);
            } else {
              z.vx = (dx / d) * z.speed;
              z.vy = (dy / d) * z.speed;
            }
          } else {
            let targetWoodpile: { x: number; y: number; fuel: number } | null = null;
            let bestWoodDist = Infinity;
            for (const wp of this.matchWoodpiles) {
              if (wp.fuel <= 0) continue;
              const wd = Math.hypot(wp.x - z.x, wp.y - z.y);
              if (wd < bestWoodDist) {
                bestWoodDist = wd;
                targetWoodpile = wp;
              }
            }
            if (targetWoodpile) {
              const dx = targetWoodpile.x - z.x;
              const dy = targetWoodpile.y - z.y;
              const d = Math.hypot(dx, dy) || 1;
              if (d <= 30) {
                const branchCount = 3 + Math.floor(this.matchRng() * 3);
                const take = Math.min(targetWoodpile.fuel, branchCount * BRANCH_FUEL);
                targetWoodpile.fuel -= take;
                z.stolenFuel = Math.max(1, take);
                z.specialTimer = branchCount;
                this.spawnFloatingText(z.x, z.y - 22, tx('ROUBOU LENHA!', 'STOLE WOOD!'), '#ff9f43');
                soundEngine.playPickup(0);
                this.pushHud(true);
              } else {
                z.vx = (dx / d) * z.speed;
                z.vy = (dy / d) * z.speed;
              }
            } else {
              // Sem itens ou lenha disponível: muda para atacar o jogador
              attackPlayerFallback = true;
              const target = this.findNearestLivingPlayer(z.x, z.y);
              if (target) {
                const dx = target.x - z.x;
                const dy = target.y - z.y;
                const d = Math.hypot(dx, dy) || 1;
                z.vx = (dx / d) * z.speed;
                z.vy = (dy / d) * z.speed;
              } else {
                z.vx = 0;
                z.vy = 0;
              }
            }
          }
        }
      } else if (z.kind === 'runner') {
        // Corredor: sprints straight at target and prioritizes distracted/slow players (carrying trunk/ally or still)
        let bestTarget: { x: number; y: number } | null = null;
        let bestScore = Infinity;
        for (const p of this.players) {
          if (!p.alive) continue;
          const dist = Math.hypot(p.x - z.x, p.y - z.y);
          const distracted =
            p.carriedTrunks > 0 ||
            p.carryingPlayerId !== null ||
            p.rekindleProgress > 0 ||
            p.sacrificeProgress > 0 ||
            p.axeSwingTimer > 0 ||
            Math.hypot(p.vx, p.vy) < 18;
          const score = dist * (distracted ? 0.72 : 1.0);
          if (score < bestScore) {
            bestScore = score;
            bestTarget = p;
          }
        }
        if (dlc2) {
          const carDist = Math.hypot(dlc2.carX - z.x, dlc2.carY - z.y);
          if (carDist * 0.92 < bestScore) {
            bestTarget = { x: dlc2.carX, y: dlc2.carY };
          }
        }
        if (bestTarget) {
          const dx = bestTarget.x - z.x;
          const dy = bestTarget.y - z.y;
          const dist = Math.hypot(dx, dy) || 1;
          z.vx = (dx / dist) * z.speed;
          z.vy = (dy / dist) * z.speed;
          if (Math.random() < dt * 9) {
            this.particles.push({
              x: z.x + (Math.random() - 0.5) * 8,
              y: z.y + 2,
              z: 1,
              vx: -z.vx * 0.16 + (Math.random() - 0.5) * 14,
              vy: -z.vy * 0.16 + (Math.random() - 0.5) * 10,
              vz: 10 + Math.random() * 14,
              color: '#7a7567',
              size: 2,
              life: 0.22,
              maxLife: 0.22,
              kind: 'smoke',
            });
          }
        } else {
          z.vx = 0;
          z.vy = 0;
        }
      } else if (z.kind === 'spitter') {
        // Cuspidor: mantém ~100 px (200 canvas px), recua se alguém se aproxima e avisa 0,8 s antes de cuspir
        if (z.attackCooldown && z.attackCooldown > 0) {
          z.attackCooldown = Math.max(0, z.attackCooldown - dt);
        }

        const nearestP = this.findNearestLivingPlayer(z.x, z.y);
        const distP = nearestP ? Math.hypot(nearestP.x - z.x, nearestP.y - z.y) : Infinity;
        const nearestLitLs = this.getNearestMatchLightSource(z.x, z.y, (ls) => ls.fuel > 0);
        const cx = dlc2 ? dlc2.carX : nearestLitLs ? nearestLitLs.x : this.editorCampfire.x;
        const cy = dlc2 ? dlc2.carY : nearestLitLs ? nearestLitLs.y : this.editorCampfire.y;
        const hasLitCampfire = dlc2
          ? true
          : this.matchLightSources.length > 0
            ? nearestLitLs !== null
            : this.fireFuel > 0;
        const distFire = Math.hypot(cx - z.x, cy - z.y);

        const retreatDist = 82 * ARENA_RENDER_SCALE; // 164 canvas px
        const panicDist = 56 * ARENA_RENDER_SCALE; // 112 canvas px
        const advanceDist = 112 * ARENA_RENDER_SCALE; // 224 canvas px
        const maxSpitRange = 155 * ARENA_RENDER_SCALE; // 310 canvas px

        if (nearestP && distP < retreatDist) {
          // Cobarde: recua quando alguém se aproxima
          const dx = z.x - nearestP.x;
          const dy = z.y - nearestP.y;
          const d = Math.hypot(dx, dy) || 1;
          const retreatMult = distP < panicDist ? 1.35 : 1.15;
          z.vx = (dx / d) * z.speed * retreatMult;
          z.vy = (dy / d) * z.speed * retreatMult;
        } else if (z.specialTimer && z.specialTimer > 0) {
          // Fica quase imóvel enquanto carrega o papo verde-ácido (aviso de 0,8 s)
          z.vx *= 0.65;
          z.vy *= 0.65;
        } else if (nearestP && distP > advanceDist) {
          const dx = nearestP.x - z.x;
          const dy = nearestP.y - z.y;
          const d = Math.hypot(dx, dy) || 1;
          z.vx = (dx / d) * z.speed;
          z.vy = (dy / d) * z.speed;
        } else if (nearestP) {
          // Mantém cerca de 100 px circulando suavemente
          const dx = nearestP.x - z.x;
          const dy = nearestP.y - z.y;
          const d = Math.hypot(dx, dy) || 1;
          const strafeDir = z.variant % 2 === 0 ? 1 : -1;
          z.vx = (-dy / d) * z.speed * 0.65 * strafeDir;
          z.vy = (dx / d) * z.speed * 0.65 * strafeDir;
        } else if (hasLitCampfire && distFire > advanceDist) {
          const dx = cx - z.x;
          const dy = cy - z.y;
          const d = Math.hypot(dx, dy) || 1;
          z.vx = (dx / d) * z.speed;
          z.vy = (dy / d) * z.speed;
        } else {
          z.vx = 0;
          z.vy = 0;
        }

        if (z.specialTimer && z.specialTimer > 0) {
          z.specialTimer = Math.max(0, z.specialTimer - dt);
          const aimX = z.targetFire && hasLitCampfire ? cx : nearestP ? nearestP.x : cx;
          const aimY = z.targetFire && hasLitCampfire ? cy : nearestP ? nearestP.y : cy;
          z.facingAngle = Math.atan2(aimY - z.y, aimX - z.x);
          if (Math.random() < dt * 9) {
            this.particles.push({
              x: z.x + Math.cos(z.facingAngle) * 6 + (Math.random() - 0.5) * 4,
              y: z.y - 12,
              z: 4,
              vx: (Math.random() - 0.5) * 24,
              vy: -14 - Math.random() * 14,
              vz: 12 + Math.random() * 16,
              color: '#9eff45',
              size: 2,
              life: 0.25,
              maxLife: 0.25,
              kind: 'spark',
            });
          }
          if (z.specialTimer === 0) {
            const targetIsFire = Boolean(z.targetFire && hasLitCampfire);
            const tx = targetIsFire ? cx : nearestP ? nearestP.x : hasLitCampfire ? cx : null;
            const ty = targetIsFire ? cy - 4 : nearestP ? nearestP.y - 10 : hasLitCampfire ? cy - 4 : null;
            if (tx !== null && ty !== null && Math.hypot(tx - z.x, ty - z.y) <= maxSpitRange + 40) {
              const sdx = tx - z.x;
              const sdy = ty - (z.y - 12);
              const sd = Math.hypot(sdx, sdy) || 1;
              const spitSpeed = 135 * ARENA_RENDER_SCALE;
              this.acidSpits.push({
                id: this.nextEntityId++,
                sourceZombieId: z.id,
                x: z.x + (sdx / sd) * 8,
                y: z.y - 12 + (sdy / sd) * 8,
                prevX: z.x,
                prevY: z.y - 12,
                vx: (sdx / sd) * spitSpeed,
                vy: (sdy / sd) * spitSpeed,
                life: 1.5,
                maxLife: 1.5,
                damage: z.damage ?? 1,
                targetFire: targetIsFire,
                reflected: false,
                reflectedByPlayerId: null,
              });
              soundEngine.playSpitterSpit();
            }
            z.attackCooldown = 4.4 + this.matchRng() * 1.0;
          }
        } else if ((z.attackCooldown ?? 0) <= 0) {
          const canHitFire =
            this.activeMatchMode !== 'battle' &&
            hasLitCampfire &&
            distFire <= maxSpitRange &&
            (!nearestP || distP > 130 * ARENA_RENDER_SCALE || this.matchRng() < 0.28);
          const canHitPlayer = Boolean(nearestP && distP <= maxSpitRange);
          if (canHitFire || canHitPlayer) {
            z.targetFire = canHitFire && (!canHitPlayer || this.matchRng() < 0.35 || distP > 130 * ARENA_RENDER_SCALE);
            z.specialTimer = 0.8; // Avisa 0,8 s antes de cuspir
          }
        }
      } else if (z.kind === 'brute') {
        // Brutamontes: teimoso e lento a virar-se, avança devagar na direção atual
        if (z.facingAngle === undefined) {
          z.facingAngle = Math.atan2(
            (dlc2 ? dlc2.carY : this.editorCampfire.y) - z.y,
            (dlc2 ? dlc2.carX : this.editorCampfire.x) - z.x
          );
        }
        const playerTarget = this.findNearestLivingPlayer(z.x, z.y);
        const playerDist = playerTarget ? Math.hypot(playerTarget.x - z.x, playerTarget.y - z.y) : Infinity;
        const carTarget =
          dlc2 && Math.hypot(dlc2.carX - z.x, dlc2.carY - z.y) < playerDist
            ? { x: dlc2.carX, y: dlc2.carY }
            : playerTarget;
        if (carTarget) {
          const desired = Math.atan2(carTarget.y - z.y, carTarget.x - z.x);
          const diff = Math.atan2(
            Math.sin(desired - z.facingAngle),
            Math.cos(desired - z.facingAngle)
          );
          const maxTurn = 0.85 * dt;
          z.facingAngle += Math.max(-maxTurn, Math.min(maxTurn, diff));
          z.vx = Math.cos(z.facingAngle) * z.speed;
          z.vy = Math.sin(z.facingAngle) * z.speed;
        } else {
          z.vx = 0;
          z.vy = 0;
        }
      } else if (z.kind === 'tracker') {
        // Rastreador: ignora a luz e persegue o jogador mais distante da fogueira (castiga quem se isola)
        const refStatue = this.cityStatues.length > 0 ? this.getNearestLitCityStatue(z.x, z.y) : null;
        const refMatchLs = this.matchLightSources.length > 0 ? this.getNearestMatchLightSource(z.x, z.y, (ls) => ls.fuel > 0) : null;
        let farthestTarget: Player | null = null;
        let maxFireDist = -1;
        for (const p of this.players) {
          if (!p.alive) continue;
          let cx = dlc2 ? dlc2.carX : refMatchLs ? refMatchLs.x : refStatue ? refStatue.x : this.editorCampfire.x;
          let cy = dlc2 ? dlc2.carY : refMatchLs ? refMatchLs.y : refStatue ? refStatue.y : this.editorCampfire.y;
          if (this.activeMatchMode === 'battle') {
            const ownBf = this.battleCampfires.find((c) => c.playerId === p.id);
            if (ownBf) {
              cx = ownBf.x;
              cy = ownBf.y;
            }
          }
          const dFire = Math.hypot(p.x - cx, p.y - cy);
          if (dFire > maxFireDist) {
            maxFireDist = dFire;
            farthestTarget = p;
          }
        }
        if (farthestTarget) {
          const dx = farthestTarget.x - z.x;
          const dy = farthestTarget.y - z.y;
          const dist = Math.hypot(dx, dy) || 1;
          // Se estiver em dupla ou próximo ao grupo, o caçador hesita e fica mais cauteloso
          const hasAllyNearby = this.players.some(
            (other) =>
              other.alive &&
              other.id !== farthestTarget!.id &&
              Math.hypot(other.x - farthestTarget!.x, other.y - farthestTarget!.y) <= 112
          );
          const speedScale = hasAllyNearby ? 0.76 : 1.0;
          z.vx = (dx / dist) * z.speed * speedScale;
          z.vy = (dy / dist) * z.speed * speedScale;
        } else {
          z.vx = 0;
          z.vy = 0;
        }
      } else if (z.kind === 'extinguisher') {
        // Apagador: solta vapor, contorna pelas sombras e na borda da luz corre para apagar 3 estágios da fogueira
        if (Math.random() < dt * 7) {
          this.particles.push({
            x: z.x + (Math.random() - 0.5) * 10,
            y: z.y - 20,
            z: 6 + Math.random() * 6,
            vx: (Math.random() - 0.5) * 18,
            vy: -10 - Math.random() * 14,
            vz: 20 + Math.random() * 18,
            color: Math.random() < 0.5 ? '#c6dced' : '#85a6bf',
            size: 2,
            life: 0.38,
            maxLife: 0.38,
            kind: 'smoke',
          });
        }

        if (dlc2) {
          const hx = dlc2.carX + 34;
          const hy = dlc2.carY;
          if (dlc2.headlightsOn && dlc2.battery > 0) {
            const dxH = hx - z.x;
            const dyH = hy - z.y;
            const distH = Math.hypot(dxH, dyH) || 1;
            if (distH <= 34) {
              dlc2.battery = Math.max(0, dlc2.battery - 18);
              dlc2.headlightsOn = false;
              dlc2.headlightFlickerTimer = 0.6;
              soundEngine.playHeadlightSwitch(false);
              this.spawnFloatingText(hx, hy - 30, tx('FAROL APAGADO!', 'HEADLIGHTS OUT!'), '#9cd3ff');
              soundEngine.playAcidSplash();
              for (let i = 0; i < 14; i++) {
                this.particles.push({
                  x: z.x + (Math.random() - 0.5) * 14,
                  y: z.y - 10,
                  z: 4 + Math.random() * 10,
                  vx: (Math.random() - 0.5) * 120,
                  vy: (Math.random() - 0.5) * 90,
                  vz: 30 + Math.random() * 48,
                  color: i % 2 === 0 ? '#d8eaf7' : '#587d9c',
                  size: 3,
                  life: 0.5,
                  maxLife: 0.5,
                  kind: 'smoke',
                });
              }
              this.pushHud(true);
              continue;
            }
            if (distH <= 210) {
              z.specialTimer = 1;
            }
            const spd = z.specialTimer === 1 ? z.speed * 1.42 : z.speed;
            z.vx = (dxH / distH) * spd;
            z.vy = (dyH / distH) * spd;
          } else {
            z.specialTimer = 0;
            attackPlayerFallback = true;
            const target = this.findNearestLivingPlayer(z.x, z.y);
            if (target) {
              const dx = target.x - z.x;
              const dy = target.y - z.y;
              const d = Math.hypot(dx, dy) || 1;
              z.vx = (dx / d) * z.speed;
              z.vy = (dy / d) * z.speed;
            } else {
              z.vx = 0;
              z.vy = 0;
            }
          }
        } else {
          const candStatue = this.cityStatues.length > 0 ? this.getNearestLitCityStatue(z.x, z.y) : null;
          const candLs = this.matchLightSources.length > 0
            ? this.getNearestMatchLightSource(z.x, z.y, (ls) => ls.fuel > 0)
            : null;
          let targetCityStatue: CityStatueState | null = null;
          let targetLightSource: (typeof this.matchLightSources)[number] | null = null;
          if (candStatue && candLs) {
            if (Math.hypot(candStatue.x - z.x, candStatue.y - z.y) < Math.hypot(candLs.x - z.x, candLs.y - z.y)) {
              targetCityStatue = candStatue;
            } else {
              targetLightSource = candLs;
            }
          } else {
            targetCityStatue = candStatue;
            targetLightSource = candLs;
          }

          let targetBattleBf: BattleCampfireState | null = null;
          if (this.activeMatchMode === 'battle') {
            let bestBfD = Infinity;
            for (const bf of this.battleCampfires) {
              if (!bf.lit || bf.fuel <= 0) continue;
              const d = Math.hypot(bf.x - z.x, bf.y - z.y);
              if (d < bestBfD) {
                bestBfD = d;
                targetBattleBf = bf;
              }
            }
          }
          const cx = targetBattleBf
            ? targetBattleBf.x
            : targetLightSource
              ? targetLightSource.x
              : targetCityStatue
                ? targetCityStatue.x
                : this.editorCampfire.x;
          const cy = targetBattleBf
            ? targetBattleBf.y
            : targetLightSource
              ? targetLightSource.y
              : targetCityStatue
                ? targetCityStatue.y
                : this.editorCampfire.y;
          const dxFire = cx - z.x;
          const dyFire = cy - z.y;
          const distFire = Math.hypot(dxFire, dyFire) || 1;
          const hasLitTarget =
            this.activeMatchMode === 'battle'
              ? targetBattleBf !== null
              : this.matchLightSources.length > 0 || this.cityStatues.length > 0
                ? targetLightSource !== null || targetCityStatue !== null
                : this.fireFuel > 0;

          if (hasLitTarget) {
            if (distFire <= 38) {
              if (targetBattleBf) {
                targetBattleBf.fuel = Math.max(0, targetBattleBf.fuel - 35);
                if (targetBattleBf.fuel <= 0) {
                  targetBattleBf.lit = false;
                  targetBattleBf.darkDamageTimer = 2.0;
                }
                this.spawnFloatingText(targetBattleBf.x, targetBattleBf.y - 30, tx('VAPOR!', 'STEAM!'), '#9cd3ff');
                this.zombies = this.zombies.filter((other) => other.id !== z.id);
              } else if (targetCityStatue) {
                targetCityStatue.lightFuel = Math.max(0, (targetCityStatue.lightFuel ?? 100) - 65);
                if (targetCityStatue.lightFuel <= 0) {
                  targetCityStatue.lit = false;
                  targetCityStatue.igniteProgress = 0;
                }
                this.spawnFloatingText(targetCityStatue.x, targetCityStatue.y - 30, tx('VAPOR!', 'STEAM!'), '#9cd3ff');
                this.zombies = this.zombies.filter((other) => other.id !== z.id);
              } else if (targetLightSource) {
                this.downgradeCampfireStages(3, 'steam', targetLightSource.x, targetLightSource.y);
              } else {
                this.downgradeCampfireStages(3, 'steam');
              }
              soundEngine.playAcidSplash();
              for (let i = 0; i < 14; i++) {
                this.particles.push({
                  x: z.x + (Math.random() - 0.5) * 14,
                  y: z.y - 10,
                  z: 4 + Math.random() * 10,
                  vx: (Math.random() - 0.5) * 120,
                  vy: (Math.random() - 0.5) * 90,
                  vz: 30 + Math.random() * 48,
                  color: i % 2 === 0 ? '#d8eaf7' : '#587d9c',
                  size: 3,
                  life: 0.5,
                  maxLife: 0.5,
                  kind: 'smoke',
                });
              }
              continue;
            }

            const targetFuel = targetBattleBf
              ? targetBattleBf.fuel
              : targetLightSource
                ? targetLightSource.fuel
                : targetCityStatue
                  ? targetCityStatue.lightFuel
                  : this.fireFuel;
            const fireStage = getFireStage(targetFuel);
            const lightEdgeDist = Math.max(92, Math.min(300, fireStage.radius * 0.88));
            if (distFire <= lightEdgeDist) {
              z.specialTimer = 1;
            }

            if (z.specialTimer === 1) {
              const rushSpeed = z.speed * 1.42;
              z.vx = (dxFire / distFire) * rushSpeed;
              z.vy = (dyFire / distFire) * rushSpeed;
            } else {
              const orbitDir = z.variant % 2 === 0 ? 1 : -1;
              const rx = dxFire / distFire;
              const ry = dyFire / distFire;
              const tx = -ry * orbitDir;
              const ty = rx * orbitDir;
              let steerX = rx * 0.52 + tx * 0.85;
              let steerY = ry * 0.52 + ty * 0.85;

              // Desvia suavemente da luz das tochas enquanto contorna pelas sombras
              for (const p of this.players) {
                if (!p.alive || !p.torchActive) continue;
                const px = z.x - p.x;
                const py = z.y - p.y;
                const pd = Math.hypot(px, py) || 1;
                const avoidR = TORCH_LIGHT_RADIUS + (this.activeMatchMode === 'battle' ? 10 : 0) + 20;
                if (pd < avoidR) {
                  const weight = (1 - pd / avoidR) * 1.3;
                  steerX += (px / pd) * weight;
                  steerY += (py / pd) * weight;
                }
              }

              const smag = Math.hypot(steerX, steerY) || 1;
              z.vx = (steerX / smag) * z.speed;
              z.vy = (steerY / smag) * z.speed;
            }
          } else {
            // Fonte de luz apagada: muda para atacar o jogador como atividade principal
            z.specialTimer = 0;
            attackPlayerFallback = true;
            const target = this.findNearestLivingPlayer(z.x, z.y);
            if (target) {
              const dx = target.x - z.x;
              const dy = target.y - z.y;
              const d = Math.hypot(dx, dy) || 1;
              z.vx = (dx / d) * z.speed;
              z.vy = (dy / d) * z.speed;
            } else {
              z.vx = 0;
              z.vy = 0;
            }
          }
        }
      } else {
        const playerTarget = this.findNearestLivingPlayer(z.x, z.y);
        const playerDist = playerTarget ? Math.hypot(playerTarget.x - z.x, playerTarget.y - z.y) : Infinity;
        const target =
          dlc2 && Math.hypot(dlc2.carX - z.x, dlc2.carY - z.y) <= playerDist * 1.15
            ? { x: dlc2.carX, y: dlc2.carY }
            : playerTarget;
        if (target) {
          const dx = target.x - z.x;
          const dy = target.y - z.y;
          const dist = Math.hypot(dx, dy) || 1;
          z.vx = (dx / dist) * z.speed;
          z.vy = (dy / dist) * z.speed;
        } else {
          z.vx = 0;
          z.vy = 0;
        }
      }

      // DLC 1 Cabin Interior: exterior zombies seek nearest broken gap or batter windows/door
      if (this.isDlc1CabinInteriorPhase() && this.dlcRuntime?.ato23Scaffold) {
        const isOutsideCabin = z.x < 94 || z.x > 866 || z.y < 78 || z.y > 462;
        if (isOutsideCabin) {
          const scaffold = this.dlcRuntime.ato23Scaffold;
          let targetBarrier: DlcCabinBarrierNode | null = null;
          let bestScore = Infinity;
          for (const b of scaffold.cabinBarriers) {
            const d = Math.hypot(b.x - z.x, b.y - z.y);
            const score = b.state === 'broken' ? d - 70 : d;
            if (score < bestScore) {
              bestScore = score;
              targetBarrier = b;
            }
          }
          if (targetBarrier) {
            const outOffX = targetBarrier.side === 'left' ? -18 : targetBarrier.side === 'right' ? 18 : 0;
            const outOffY = targetBarrier.side === 'top' ? -18 : targetBarrier.side === 'bottom' ? 18 : 0;
            if (targetBarrier.state === 'broken') {
              // Step straight through the shattered gap into the cabin
              const enterX = targetBarrier.x - outOffX * 1.4;
              const enterY = targetBarrier.y - outOffY * 1.4;
              const dx = enterX - z.x;
              const dy = enterY - z.y;
              const d = Math.hypot(dx, dy) || 1;
              z.vx = (dx / d) * z.speed;
              z.vy = (dy / d) * z.speed;
            } else {
              const appX = targetBarrier.x + outOffX;
              const appY = targetBarrier.y + outOffY;
              const dx = appX - z.x;
              const dy = appY - z.y;
              const d = Math.hypot(dx, dy) || 1;
              if (d <= 22 && Math.hypot(z.x - targetBarrier.x, z.y - targetBarrier.y) <= 34) {
                z.vx = 0;
                z.vy = 0;
                z.facingAngle = Math.atan2(targetBarrier.y - z.y, targetBarrier.x - z.x);
                z.attackCooldown = Math.max(0, (z.attackCooldown ?? 0) - dt);
                if (z.attackCooldown <= 0) {
                  z.attackCooldown = 0.9;
                  const bDmg = z.kind === 'brute' ? 24 : 13;
                  const prevState = targetBarrier.state;
                  targetBarrier.integrity = Math.max(0, targetBarrier.integrity - bDmg);
                  const nextState =
                    targetBarrier.integrity <= 0
                      ? 'broken'
                      : targetBarrier.integrity <= Math.round(targetBarrier.maxIntegrity * 0.55)
                        ? 'damaged'
                        : 'closed';
                  targetBarrier.state = nextState;
                  for (let k = 0; k < 4; k++) {
                    this.particles.push({
                      x: targetBarrier.x + (Math.random() - 0.5) * 14,
                      y: targetBarrier.y,
                      z: 6,
                      vx: (Math.random() - 0.5) * 90,
                      vy: (Math.random() - 0.5) * 90,
                      vz: 26 + Math.random() * 24,
                      color: '#855836',
                      size: 2,
                      life: 0.3,
                      maxLife: 0.3,
                      kind: 'wood',
                    });
                  }
                  if (nextState === 'broken') {
                    soundEngine.playDlcBarrierBreak();
                    if (this.settings.screenShake && this.activeMatchMode !== 'battle') {
                      this.screenShake = Math.max(this.screenShake, 5.5);
                    }
                    this.pushHud(true);
                  } else {
                    soundEngine.playChop();
                  }
                }
              } else {
                z.vx = (dx / d) * z.speed;
                z.vy = (dy / d) * z.speed;
              }
            }
          }
          this.steerAroundFallenTrunks(z, dt);
          if (Math.hypot(z.vx, z.vy) > 0.5) {
            z.facingAngle = Math.atan2(z.vy, z.vx);
          }
          z.walkPhase += dt * 7.5;
          z.x += (z.vx + z.knockX) * dt;
          z.y += (z.vy + z.knockY) * dt;
          z.knockX *= Math.pow(0.01, dt);
          z.knockY *= Math.pow(0.01, dt);
          this.resolveSolidCollisions(z, z.kind === 'brute' ? 14 : 10, false);
          z.x = Math.max(22, Math.min(this.width - 22, z.x));
          z.y = Math.max(26, Math.min(this.height - 22, z.y));
          survivors.push(z);
          continue;
        }
      }

      // Contorna troncos caídos (Fogueira Nível 3 / Arena) usando raycast preditivo e desvio pelos cantos
      this.steerAroundFallenTrunks(z, dt);

      if (
        z.kind !== 'brute' &&
        !(z.kind === 'spitter' && (z.specialTimer ?? 0) > 0) &&
        Math.hypot(z.vx, z.vy) > 0.5
      ) {
        z.facingAngle = Math.atan2(z.vy, z.vx);
      }

      if ((z.pinnedTimer ?? 0) <= 0 && (z.interruptTimer ?? 0) <= 0) {
        z.walkPhase +=
          dt *
          (z.kind === 'runner'
            ? 16
            : z.kind === 'gnawer'
              ? 12
              : z.kind === 'tracker'
                ? 9.5
                : z.kind === 'extinguisher'
                  ? z.specialTimer === 1
                    ? 13.5
                    : 8.0
                  : z.kind === 'brute'
                    ? 4.2
                    : z.kind === 'spitter'
                      ? 6.2
                      : 7.5);
      }
      z.x += (z.vx + z.knockX) * dt;
      z.y += (z.vy + z.knockY) * dt;

      z.knockX *= Math.pow(0.01, dt);
      z.knockY *= Math.pow(0.01, dt);

      for (const other of survivors) {
        if (other.emergeTimer > 0) continue;
        const sdx = z.x - other.x;
        const sdy = z.y - other.y;
        const sd2 = sdx * sdx + sdy * sdy;
        const minSep = z.kind === 'brute' || other.kind === 'brute' ? 28 : 20;
        if (sd2 > 0 && sd2 < minSep * minSep) {
          const sd = Math.sqrt(sd2);
          const push = (minSep - sd) * 0.35;
          z.x += (sdx / sd) * push;
          z.y += (sdy / sd) * push;
        }
      }

      // Zombie AI ignores scenic obstacles (trees, rocks, stumps, bushes) to path straight toward target
      this.resolveSolidCollisions(z, z.kind === 'brute' ? 14 : 10, false);
      if (!(z.kind === 'gnawer' && z.stolenFuel > 0)) {
        z.x = Math.max(22, Math.min(this.width - 22, z.x));
        z.y = Math.max(26, Math.min(this.height - 22, z.y));
      }

      const effectiveDamage = attackPlayerFallback
        ? Math.max(1, z.damage ?? 0)
        : (z.damage ?? 0);
      if (
        !this.isExtraCheatActive('fantasma') &&
        z.repelTimer <= 0 &&
        (z.pinnedTimer ?? 0) <= 0 &&
        (z.interruptTimer ?? 0) <= 0 &&
        z.kind !== 'spitter' &&
        effectiveDamage > 0
      ) {
        const hitR = z.kind === 'brute' ? 26 : 21;
        for (const p of this.players) {
          if (!p.alive || p.invulnTimer > 0 || z.hp <= 0 || this.isDlc2PlayerBoarded(p.id)) continue;
          const pdx = p.x - z.x;
          const pdy = p.y - z.y;
          if (pdx * pdx + pdy * pdy < hitR * hitR) {
            this.damagePlayer(p, z, effectiveDamage);
            if (this.dlc1FinaleDirector || (this.isDlc1Active() && this.getActiveDlc1Phase() === 'epilogue')) {
              return;
            }
            break;
          }
        }
      }

      if (
        dlc2 &&
        z.hp > 0 &&
        z.repelTimer <= 0 &&
        (z.pinnedTimer ?? 0) <= 0 &&
        (z.interruptTimer ?? 0) <= 0 &&
        z.kind !== 'spitter' &&
        z.kind !== 'gnawer' &&
        z.kind !== 'extinguisher' &&
        (z.attackCooldown ?? 0) <= 0
      ) {
        if (Math.abs(z.x - dlc2.carX) <= 46 && Math.abs(z.y - dlc2.carY) <= 24) {
          z.attackCooldown = z.kind === 'runner' ? 0.95 : 1.25;
          const carDmg = z.kind === 'brute' ? 2 : 1;
          const kdx = z.x - dlc2.carX;
          const kdy = z.y - dlc2.carY;
          const kd = Math.hypot(kdx, kdy) || 1;
          z.knockX = (kdx / kd) * 145;
          z.knockY = (kdy / kd) * 145;
          this.damageDlc2Impala(carDmg, z.x, z.y - 8);
          if ((this.status as GameStatus) !== 'PLAYING') {
            return;
          }
        }
      }

      survivors.push(z);
    }

    this.zombies = survivors;
  }

  private steerAroundFallenTrunks(z: Zombie, dt: number) {
    const vMag = Math.hypot(z.vx, z.vy);
    if (vMag <= 1) return;

    const trunks: Obstacle[] = [];
    for (const obs of this.obstacles) {
      if (obs.kind === 'fallen_trunk') trunks.push(obs);
    }
    if (trunks.length === 0) return;

    const zRad = z.kind === 'brute' ? 14 : 10;
    const dirX = z.vx / vMag;
    const dirY = z.vy / vMag;

    // Limita alcance da checagem se o alvo estiver perto (ex: jogador e zumbi dentro do quadrado)
    let lookDist = 175;
    if (z.kind === 'extinguisher' && !z.targetFire && this.fireFuel > 0) {
      lookDist = Math.min(lookDist, Math.hypot(this.editorCampfire.x - z.x, this.editorCampfire.y - z.y));
    } else if (z.kind !== 'gnawer') {
      const np = this.findNearestLivingPlayer(z.x, z.y);
      if (np) {
        lookDist = Math.min(lookDist, Math.max(24, Math.hypot(np.x - z.x, np.y - z.y)));
      }
    }
    const endX = z.x + dirX * lookDist;
    const endY = z.y + dirY * lookDist;

    let blocking: Obstacle | null = null;
    let bestT = Infinity;

    for (const obs of trunks) {
      const hw = (obs.halfW ?? 72) + zRad + 8;
      const hh = (obs.halfH ?? 12) + zRad + 8;
      const minX = obs.x - hw;
      const maxX = obs.x + hw;
      const minY = obs.y - hh;
      const maxY = obs.y + hh;

      // Teste de segmento vs AABB expandido (método slab)
      let tMin = 0;
      let tMax = 1;
      const segDx = endX - z.x;
      const segDy = endY - z.y;

      if (Math.abs(segDx) < 1e-6) {
        if (z.x < minX || z.x > maxX) continue;
      } else {
        const invX = 1 / segDx;
        let tx1 = (minX - z.x) * invX;
        let tx2 = (maxX - z.x) * invX;
        if (tx1 > tx2) {
          const tmp = tx1;
          tx1 = tx2;
          tx2 = tmp;
        }
        tMin = Math.max(tMin, tx1);
        tMax = Math.min(tMax, tx2);
        if (tMin > tMax) continue;
      }

      if (Math.abs(segDy) < 1e-6) {
        if (z.y < minY || z.y > maxY) continue;
      } else {
        const invY = 1 / segDy;
        let ty1 = (minY - z.y) * invY;
        let ty2 = (maxY - z.y) * invY;
        if (ty1 > ty2) {
          const tmp = ty1;
          ty1 = ty2;
          ty2 = tmp;
        }
        tMin = Math.max(tMin, ty1);
        tMax = Math.min(tMax, ty2);
        if (tMin > tMax) continue;
      }

      if (tMin >= 0 && tMin <= 1 && tMin < bestT) {
        bestT = tMin;
        blocking = obs;
      }
    }

    if (!blocking) return;

    const hw = blocking.halfW ?? 72;
    const hh = blocking.halfH ?? 12;
    const isHorizontal = hw >= hh;
    const clearance = zRad + 15;
    const goalX = z.x + dirX * Math.max(110, lookDist);
    const goalY = z.y + dirY * Math.max(110, lookDist);

    let wpX = blocking.x;
    let wpY = blocking.y;

    if (isHorizontal) {
      const leftEdgeX = blocking.x - (hw + clearance);
      const rightEdgeX = blocking.x + (hw + clearance);
      let costLeft =
        Math.hypot(leftEdgeX - z.x, blocking.y - z.y) +
        Math.hypot(goalX - leftEdgeX, goalY - blocking.y);
      let costRight =
        Math.hypot(rightEdgeX - z.x, blocking.y - z.y) +
        Math.hypot(goalX - rightEdgeX, goalY - blocking.y);

      // Desempate determinístico por zumbi + histerese evita oscilação no centro do tronco
      if (z.id % 2 === 0) {
        costLeft -= 16;
      } else {
        costRight -= 16;
      }
      if (z.vx < -0.2 * vMag) costLeft -= 14;
      else if (z.vx > 0.2 * vMag) costRight -= 14;

      const edgeX = costLeft <= costRight ? leftEdgeX : rightEdgeX;
      if (Math.abs(z.x - blocking.x) < hw + zRad + 9) {
        const outSignY = z.y <= blocking.y ? -1 : 1;
        wpX = edgeX;
        wpY = blocking.y + outSignY * (hh + zRad + 4);
      } else {
        const crossSignY = dirY >= 0 ? 1 : -1;
        wpX = edgeX;
        wpY = blocking.y + crossSignY * (hh + zRad + 16);
      }
    } else {
      const topEdgeY = blocking.y - (hh + clearance);
      const bottomEdgeY = blocking.y + (hh + clearance);
      let costTop =
        Math.hypot(blocking.x - z.x, topEdgeY - z.y) +
        Math.hypot(goalX - blocking.x, goalY - topEdgeY);
      let costBottom =
        Math.hypot(blocking.x - z.x, bottomEdgeY - z.y) +
        Math.hypot(goalX - blocking.x, goalY - bottomEdgeY);

      if (z.id % 2 === 0) {
        costTop -= 16;
      } else {
        costBottom -= 16;
      }
      if (z.vy < -0.2 * vMag) costTop -= 14;
      else if (z.vy > 0.2 * vMag) costBottom -= 14;

      const edgeY = costTop <= costBottom ? topEdgeY : bottomEdgeY;
      if (Math.abs(z.y - blocking.y) < hh + zRad + 9) {
        const outSignX = z.x <= blocking.x ? -1 : 1;
        wpX = blocking.x + outSignX * (hw + zRad + 4);
        wpY = edgeY;
      } else {
        const crossSignX = dirX >= 0 ? 1 : -1;
        wpX = blocking.x + crossSignX * (hw + zRad + 16);
        wpY = edgeY;
      }
    }

    const sdx = wpX - z.x;
    const sdy = wpY - z.y;
    const sd = Math.hypot(sdx, sdy) || 1;
    z.vx = (sdx / sd) * vMag;
    z.vy = (sdy / sd) * vMag;

    if (z.kind === 'brute' && z.facingAngle !== undefined) {
      const targetAng = Math.atan2(z.vy, z.vx);
      const diff = Math.atan2(Math.sin(targetAng - z.facingAngle), Math.cos(targetAng - z.facingAngle));
      const turn = Math.min(Math.abs(diff), 3.4 * dt) * Math.sign(diff);
      z.facingAngle += turn;
    }
  }

  private handleZombieDeath(z: Zombie) {
    this.kills += 1;
    if (z.lastHitByPlayerId !== null) {
      const killer = this.players.find((pl) => pl.id === z.lastHitByPlayerId);
      if (killer) {
        killer.kills += 1;
        const basePts = ZOMBIE_SCORE_VALUES[z.kind] ?? 10;
        this.awardScore(
          killer,
          z.isRed ? basePts * 2 : z.isGreenGlowing ? Math.round(basePts * 1.5) : basePts
        );
      }
    }

    const particleCount = z.kind === 'brute' ? 14 : 9;
    for (let i = 0; i < particleCount; i++) {
      this.particles.push({
        x: z.x + (Math.random() - 0.5) * (z.kind === 'brute' ? 16 : 8),
        y: z.y - 8,
        z: 4 + Math.random() * 12,
        vx: (Math.random() - 0.5) * 140,
        vy: (Math.random() - 0.5) * 110,
        vz: 36 + Math.random() * 60,
        color: z.isRed
          ? i % 2 === 0
            ? '#ff4d4d'
            : '#9e1922'
          : z.isGreenGlowing
            ? i % 2 === 0
              ? '#8cff66'
              : '#2bbf44'
            : z.kind === 'gnawer'
              ? '#b88754'
              : z.kind === 'runner'
                ? i % 3 === 0
                  ? '#9e433a'
                  : i % 2 === 0
                    ? '#87b874'
                    : '#4d6b6e'
                : z.kind === 'spitter'
                  ? i % 2 === 0
                    ? '#66ff33'
                    : '#3e523a'
                  : z.kind === 'brute'
                    ? i % 3 === 0
                      ? '#5a7d4a'
                      : i % 2 === 0
                        ? '#4f6b47'
                        : '#31496b'
                    : z.kind === 'tracker'
                      ? i % 3 === 0
                        ? '#ffe63b'
                        : i % 2 === 0
                          ? '#6e7351'
                          : '#4a4335'
                      : z.kind === 'extinguisher'
                        ? i % 3 === 0
                          ? '#a8cbe6'
                          : i % 2 === 0
                            ? '#2b3e52'
                            : '#141e29'
                        : i % 3 === 0
                          ? '#87b874'
                          : '#3a4a42',
        size: z.kind === 'brute' ? (i % 2 === 0 ? 5 : 3) : i % 2 === 0 ? 4 : 2,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        kind: 'blood',
      });
    }

    if (this.isDlc1Active()) {
      const ix = Math.max(44, Math.min(this.width - 44, z.x));
      const iy = Math.max(48, Math.min(this.height - 44, z.y));
      if (z.kind === 'runner') {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'heart',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      } else if (z.kind === 'tracker') {
        if (this.matchRng() < 0.2) {
          this.items.push({
            id: this.nextEntityId++,
            x: ix,
            y: iy,
            kind: 'heart',
            bobPhase: this.matchRng() * Math.PI * 2,
            life: rollItemDespawnSeconds(this.matchRng),
          });
        }
      } else if (z.kind === 'extinguisher') {
        if (this.matchRng() < 0.1) {
          this.items.push({
            id: this.nextEntityId++,
            x: ix,
            y: iy,
            kind: 'ember',
            bobPhase: this.matchRng() * Math.PI * 2,
            life: rollItemDespawnSeconds(this.matchRng),
          });
        }
      } else if (z.kind === 'brute') {
        if (this.matchRng() < 0.25) {
          this.items.push({
            id: this.nextEntityId++,
            x: Math.min(this.width - 44, ix + 8),
            y: iy,
            kind: 'ember',
            bobPhase: this.matchRng() * Math.PI * 2,
            life: rollItemDespawnSeconds(this.matchRng),
          });
        }
        if (this.matchRng() < 0.2) {
          this.items.push({
            id: this.nextEntityId++,
            x: Math.max(44, ix - 8),
            y: iy,
            kind: 'heart',
            bobPhase: this.matchRng() * Math.PI * 2,
            life: rollItemDespawnSeconds(this.matchRng),
          });
        }
      } else {
        const rollDlc1 = this.matchRng();
        if (rollDlc1 < 0.08) {
          this.items.push({
            id: this.nextEntityId++,
            x: ix,
            y: iy,
            kind: 'heart',
            bobPhase: this.matchRng() * Math.PI * 2,
            life: rollItemDespawnSeconds(this.matchRng),
          });
        } else if (rollDlc1 < 0.14) {
          this.items.push({
            id: this.nextEntityId++,
            x: ix,
            y: iy,
            kind: 'ember',
            bobPhase: this.matchRng() * Math.PI * 2,
            life: rollItemDespawnSeconds(this.matchRng),
          });
        }
      }
      return;
    }

    if (this.isDlc2Active() && this.dlc2State) {
      const ix = Math.max(44, Math.min(this.width - 44, z.x));
      const iy = Math.max(48, Math.min(this.height - 44, z.y));
      if (z.kind === 'gnawer') {
        if (z.stolenFuel > 0) {
          this.items.push({
            id: this.nextEntityId++,
            x: ix,
            y: iy,
            kind: 'gas_can',
            bobPhase: this.matchRng() * Math.PI * 2,
            life: rollItemDespawnSeconds(this.matchRng),
          });
        }
        return;
      }
      const roll = this.matchRng();
      let dropKind: DropKind | null = null;
      if (z.kind === 'brute') {
        if (roll < 0.35) dropKind = 'car_fuse';
        else if (roll < 0.6) dropKind = 'gas_can';
        else if (roll < 0.8) dropKind = 'heart';
      } else if (z.kind === 'spitter' || z.kind === 'extinguisher') {
        if (roll < 0.42) dropKind = 'battery_cell';
        else if (roll < 0.62) dropKind = 'car_fuse';
      } else if (z.kind === 'runner') {
        if (roll < 0.24) dropKind = 'gas_can';
        else if (roll < 0.42) dropKind = 'battery_cell';
        else if (roll < 0.56) dropKind = 'heart';
      } else {
        if (roll < 0.16) dropKind = 'gas_can';
        else if (roll < 0.3) dropKind = 'battery_cell';
        else if (roll < 0.37) dropKind = 'car_fuse';
        else if (roll < 0.44) dropKind = 'heart';
      }
      if (dropKind) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: dropKind,
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      }
      return;
    }

    if (this.isDlc3Active()) {
      return;
    }

    const allowZombieDrops =
      this.activeMatchMode === 'custom'
        ? this.activeSandboxRules.zombieDrops
        : this.lastMatchSetup.zombieDrops;
    if (!allowZombieDrops) return;

    const ix = Math.max(44, Math.min(this.width - 44, z.x));
    const iy = Math.max(48, Math.min(this.height - 44, z.y));

    if (z.kind === 'gnawer') {
      if (z.stolenWeaponId) {
        this.groundWeapons.push({
          id: this.nextEntityId++,
          weaponId: z.stolenWeaponId,
          x: ix,
          y: iy,
          bobPhase: this.matchRng() * Math.PI * 2,
          life: null,
        });
      } else if (z.stolenItemKind) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: z.stolenItemKind,
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      } else if (z.stolenFuel > 0) {
        const dropCount =
          z.specialTimer && z.specialTimer >= 3
            ? Math.min(5, Math.max(3, Math.round(z.specialTimer)))
            : 3 + Math.floor(this.matchRng() * 3);
        for (let i = 0; i < dropCount; i++) {
          const ang = (i / dropCount) * Math.PI * 2 + this.matchRng() * 0.5;
          const dist = 6 + this.matchRng() * 10;
          this.items.push({
            id: this.nextEntityId++,
            x: Math.max(44, Math.min(this.width - 44, ix + Math.cos(ang) * dist)),
            y: Math.max(48, Math.min(this.height - 44, iy + Math.sin(ang) * dist)),
            kind: 'branch',
            bobPhase: this.matchRng() * Math.PI * 2,
            life: rollItemDespawnSeconds(this.matchRng),
          });
        }
      }
      return;
    }

    if (
      this.activeMatchMode === 'graveyard' ||
      (this.activeMatchMode === 'custom' && this.activeSandboxRules.scenario === 'graveyard')
    ) {
      const canCharcoal =
        this.activeMatchMode === 'graveyard' || this.activeSandboxRules.spawnCharcoal;
      const canEmber =
        this.activeMatchMode === 'graveyard' || this.activeSandboxRules.spawnEmbers;
      const canHeart =
        this.activeMatchMode === 'graveyard' || this.activeSandboxRules.spawnHearts;

      if (z.kind === 'brute') {
        if (canCharcoal) {
          this.items.push({
            id: this.nextEntityId++,
            x: Math.max(44, ix - 8),
            y: iy,
            kind: 'charcoal',
            bobPhase: this.matchRng() * Math.PI * 2,
            life: rollItemDespawnSeconds(this.matchRng),
          });
        }
        if (canEmber && this.matchRng() < 0.25) {
          this.items.push({
            id: this.nextEntityId++,
            x: Math.min(this.width - 44, ix + 10),
            y: Math.min(this.height - 44, iy + 4),
            kind: 'ember',
            bobPhase: this.matchRng() * Math.PI * 2,
            life: rollItemDespawnSeconds(this.matchRng),
          });
        }
        if (canHeart && this.matchRng() < 0.24) {
          this.items.push({
            id: this.nextEntityId++,
            x: ix,
            y: Math.min(this.height - 44, iy + 10),
            kind: 'heart',
            bobPhase: this.matchRng() * Math.PI * 2,
            life: rollItemDespawnSeconds(this.matchRng),
          });
        }
        return;
      }

      const rollG = this.matchRng();
      if (canHeart && rollG < 0.12) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'heart',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      } else if (canEmber && rollG < 0.23) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'ember',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      } else if (canCharcoal && rollG < 0.51) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'charcoal',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      }
      return;
    }

    if (this.isCityScenario()) {
      const canCharcoal =
        this.activeMatchMode === 'city' || this.activeSandboxRules.spawnCharcoal;
      const canEmber =
        this.activeMatchMode === 'city' || this.activeSandboxRules.spawnEmbers;
      const canHeart =
        this.activeMatchMode === 'city' || this.activeSandboxRules.spawnHearts;

      if (z.kind === 'brute') {
        this.items.push({
          id: this.nextEntityId++,
          x: Math.max(44, ix - 8),
          y: iy,
          kind: 'moto_part',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
        if (canCharcoal && this.matchRng() < 0.55) {
          this.items.push({
            id: this.nextEntityId++,
            x: Math.min(this.width - 44, ix + 10),
            y: iy,
            kind: 'charcoal',
            bobPhase: this.matchRng() * Math.PI * 2,
            life: rollItemDespawnSeconds(this.matchRng),
          });
        }
        if (canHeart && this.matchRng() < 0.25) {
          this.items.push({
            id: this.nextEntityId++,
            x: ix,
            y: Math.min(this.height - 44, iy + 10),
            kind: 'heart',
            bobPhase: this.matchRng() * Math.PI * 2,
            life: rollItemDespawnSeconds(this.matchRng),
          });
        }
        return;
      }

      const rollC = this.matchRng();
      if (canHeart && rollC < 0.1) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'heart',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      } else if (canEmber && rollC < 0.18) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'ember',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      } else if (rollC < 0.36) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'moto_part',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      } else if (canCharcoal && rollC < 0.56) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'charcoal',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      } else if (rollC < 0.78) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'drop',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      }
      return;
    }

    const itemGenEnabled =
      this.activeMatchMode === 'custom'
        ? this.activeSandboxRules.itemGeneration
        : this.lastMatchSetup.itemGeneration;
    if (!itemGenEnabled) return;

    const allowRemnants =
      this.activeMatchMode === 'custom'
        ? this.activeSandboxRules.spawnZombieRemnants
        : this.lastMatchSetup.spawnZombieRemnants;
    const allowEmbers =
      this.activeMatchMode === 'custom'
        ? this.activeSandboxRules.spawnEmbers
        : this.lastMatchSetup.spawnEmbers;
    const allowHearts =
      this.activeMatchMode === 'custom' && this.activeSandboxRules.spawnHearts;

    if (z.kind === 'runner') {
      if (allowRemnants && this.matchRng() < 0.15) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'drop',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      }
      return;
    }

    if (z.kind === 'spitter') {
      if (allowRemnants && this.matchRng() < 0.4) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'drop',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      }
      return;
    }

    if (z.kind === 'tracker') {
      if (allowHearts && this.matchRng() < 0.2) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'heart',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      }
      return;
    }

    if (z.kind === 'extinguisher') {
      if (allowEmbers && this.matchRng() < 0.05) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'ember',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      }
      return;
    }

    if (z.kind === 'brute') {
      const allowTrunks =
        this.activeMatchMode !== 'custom' || this.activeSandboxRules.spawnTrunks;
      if (allowTrunks) {
        this.items.push({
          id: this.nextEntityId++,
          x: Math.max(44, ix - 8),
          y: iy,
          kind: 'trunk',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      }
      if (this.matchRng() < 0.2) {
        const isCampaignOrDlc =
          Boolean(this.activeDlcId) ||
          this.activeMatchMode === 'solo' ||
          this.activeMatchMode === 'coop' ||
          this.activeMatchMode === 'city';
        const shotgunAllowed = !isCampaignOrDlc;
        const canDropShotgun =
          shotgunAllowed &&
          !this.isMeleeOnlyModifierActive() &&
          !this.groundWeapons.some((gw) => gw.weaponId === 'shotgun');
        if (canDropShotgun && this.matchRng() < 0.35) {
          this.groundWeapons.push({
            id: this.nextEntityId++,
            weaponId: 'shotgun',
            x: Math.min(this.width - 44, ix + 10),
            y: Math.min(this.height - 44, iy + 4),
            bobPhase: this.matchRng() * Math.PI * 2,
            life: rollItemDespawnSeconds(this.matchRng),
          });
        } else if (allowEmbers) {
          this.items.push({
            id: this.nextEntityId++,
            x: Math.min(this.width - 44, ix + 10),
            y: Math.min(this.height - 44, iy + 4),
            kind: 'ember',
            bobPhase: this.matchRng() * Math.PI * 2,
            life: rollItemDespawnSeconds(this.matchRng),
          });
        }
      }
      return;
    }

    const roll = this.matchRng();
    if (allowHearts && roll < 0.1) {
      this.items.push({
        id: this.nextEntityId++,
        x: ix,
        y: iy,
        kind: 'heart',
        bobPhase: this.matchRng() * Math.PI * 2,
        life: rollItemDespawnSeconds(this.matchRng),
      });
    } else if (roll < 0.13) {
      if (allowEmbers) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'ember',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      }
    } else if (roll < 0.41) {
      if (allowRemnants) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'drop',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: rollItemDespawnSeconds(this.matchRng),
        });
      }
    }
  }

  private damagePlayerByAmount(
    p: Player,
    amount: number,
    srcX: number,
    srcY: number,
    attackerPlayerId: number | null = null,
    skipHurtSound = false
  ) {
    if (this.isDlc1Active()) {
      const ph = this.getActiveDlc1Phase();
      if (ph === 'act1_complete' || ph === 'epilogue') {
        return;
      }
    }
    if (this.isDlc2Active() && this.dlc2CutsceneDirector) {
      return;
    }
    const isAct3Breach = this.isDlc1Active() && this.getActiveDlc1Phase() === 'act3_breach';
    if (this.isInfiniteHealthCheatActive() && !p.isBot && !isAct3Breach) {
      p.hp = p.maxHp;
      p.invulnTimer = 0.25;
      return;
    }
    const willEndAct3Breach =
      isAct3Breach &&
      p.hp - amount <= 0 &&
      (this.players.length <= 1 || !this.players.some((pl) => pl !== p && pl.alive));
    p.hp = Math.max(0, p.hp - amount);
    p.invulnTimer = PLAYER_INVULN_SECONDS;
    if (amount > 0) {
      if (p.carryingPlayerId !== null) {
        const carried = this.players.find((pl) => pl.id === p.carryingPlayerId);
        if (carried) {
          carried.carriedByPlayerId = null;
          carried.x = Math.max(40, Math.min(this.width - 40, p.x));
          carried.y = Math.max(46, Math.min(this.height - 40, p.y + 16));
        }
        p.carryingPlayerId = null;
      }
      if (p.carriedTrunks > 0) {
        const trunkCount = p.carriedTrunks;
        p.carriedTrunks = 0;
        const baseDx = p.x - srcX;
        const baseDy = p.y - srcY;
        const baseAng =
          Math.hypot(baseDx, baseDy) > 0.5 ? Math.atan2(baseDy, baseDx) : p.aimAngle + Math.PI;
        for (let t = 0; t < trunkCount; t++) {
          const ang = baseAng + (t - (trunkCount - 1) / 2) * 0.55;
          this.items.push({
            id: this.nextEntityId++,
            x: Math.max(44, Math.min(this.width - 44, Math.round(p.x + Math.cos(ang) * 22))),
            y: Math.max(48, Math.min(this.height - 44, Math.round(p.y + Math.sin(ang) * 20))),
            kind: 'trunk',
            bobPhase: Math.random() * Math.PI * 2,
            life: 55,
            ignorePlayerId: p.id,
            ignoreTimer: 0.85,
          });
        }
      }
    }
    const hurtIdx = this.players.indexOf(p);
    if (!willEndAct3Breach && hurtIdx >= 0) this.rumblePlayerSlot(hurtIdx, 160, 0.5, 0.7);
    const isLocalHurt =
      this.lanRole === 'client'
        ? p.id === this.lanLocalPlayerId
        : this.lanRole === 'host'
          ? p.id === 1
          : !p.isBot;
    if (!willEndAct3Breach && this.settings.screenShake && isLocalHurt) {
      this.screenShake = 9.0;
    }
    if (!willEndAct3Breach && !skipHurtSound) {
      soundEngine.playPlayerHurt();
    }

    if (attackerPlayerId !== null && attackerPlayerId !== p.id) {
      p.lastFriendlyHitByPlayerId = attackerPlayerId;
      const attacker = this.players.find((pl) => pl.id === attackerPlayerId);
      if (attacker) {
        if (this.activeMatchMode === 'battle') {
          attacker.pvpDamageDealt = (attacker.pvpDamageDealt ?? 0) + amount;
        } else {
          attacker.friendlyFireDamage += amount;
        }
      }
    }

    const dx = p.x - srcX;
    const dy = p.y - srcY;
    const dist = Math.hypot(dx, dy) || 1;
    p.knockVx = (dx / dist) * 180;
    p.knockVy = (dy / dist) * 180;

    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: p.x,
        y: p.y - 12,
        z: 8,
        vx: (Math.random() - 0.5) * 160,
        vy: (Math.random() - 0.5) * 160,
        vz: 40 + Math.random() * 40,
        color: '#ff5247',
        size: 3,
        life: 0.4,
        maxLife: 0.4,
        kind: 'blood',
      });
    }

    if (p.hp <= 0) {
      p.downedCount += 1;
      p.score -= 20;

      if (attackerPlayerId !== null && attackerPlayerId !== p.id) {
        const attacker = this.players.find((pl) => pl.id === attackerPlayerId);
        if (attacker) {
          if (this.activeMatchMode === 'battle') {
            attacker.pvpKills = (attacker.pvpKills ?? 0) + 1;
            this.awardScore(attacker, 100);
          } else {
            attacker.friendlyFireKills += 1;
            attacker.score -= 50;
          }
        }
      }

      if (p.carryingPlayerId !== null) {
        const carried = this.players.find((pl) => pl.id === p.carryingPlayerId);
        if (carried) {
          carried.carriedByPlayerId = null;
          carried.x = p.x;
          carried.y = p.y + 16;
        }
        p.carryingPlayerId = null;
      }

      p.alive = false;
      p.feedFrames = 0;
      p.rekindleProgress = 0;
      p.sacrificeProgress = 0;
      p.torchActive = false;

      if (this.activeMatchMode === 'battle') {
        p.pvpDeaths = (p.pvpDeaths ?? 0) + 1;

        const dropsToSpawn: DropKind[] = [];
        const battleBranchDrop: DropKind =
          this.battleScenario === 'graveyard'
            ? 'match'
            : this.battleScenario === 'city'
              ? 'drop'
              : 'branch';
        for (let k = 0; k < p.carriedBranches; k++) dropsToSpawn.push(battleBranchDrop);
        for (let k = 0; k < p.carriedCharcoal; k++) dropsToSpawn.push('charcoal');
        for (let k = 0; k < p.carriedMotoParts; k++) dropsToSpawn.push('moto_part');
        for (let k = 0; k < p.carriedTrunks; k++) dropsToSpawn.push('trunk');
        for (let k = 0; k < p.pocketEmbers; k++) dropsToSpawn.push('ember');
        p.carriedBranches = 0;
        p.carriedCharcoal = 0;
        p.carriedMotoParts = 0;
        p.carriedTrunks = 0;
        p.pocketEmbers = 0;
        dropsToSpawn.forEach((kind, idx) => {
          const ang = (idx / Math.max(1, dropsToSpawn.length)) * Math.PI * 2;
          this.items.push({
            id: this.nextEntityId++,
            x: Math.max(40, Math.min(this.width - 40, Math.round(p.x + Math.cos(ang) * 28))),
            y: Math.max(46, Math.min(this.height - 40, Math.round(p.y + Math.sin(ang) * 24))),
            kind,
            bobPhase: Math.random() * Math.PI * 2,
            life: 45,
          });
        });
        if (p.secondaryWeapon && p.secondaryWeapon !== 'starter' && p.secondaryWeapon !== 'axe') {
          const def = getWeaponDefinition(p.secondaryWeapon);
          this.groundWeapons.push({
            id: this.nextEntityId++,
            weaponId: p.secondaryWeapon,
            x: Math.max(40, Math.min(this.width - 40, Math.round(p.x + 22))),
            y: Math.max(46, Math.min(this.height - 40, Math.round(p.y + 14))),
            bobPhase: 0,
            life: def.neverDespawnsOnGround ? null : 45,
          });
        }

        const theme = PLAYER_COLORS[p.colorId];
        if (this.battleWinRule === 'timed') {
          p.downed = false;
          p.eliminated = false;
          p.respawnTimer = 4.0;
          this.spawnFloatingText(
            p.x,
            p.y - 32,
            tx(`P${p.id} ABATIDO! (4S)`, `P${p.id} DOWN! (4S)`),
            theme?.uiHex ?? '#ff6b6b'
          );
        } else {
          p.downed = false;
          p.eliminated = true;
          this.spawnPlayerDeathBones(p);
          this.spawnFloatingText(
            p.x,
            p.y - 32,
            tx(`P${p.id} ELIMINADO!`, `P${p.id} ELIMINATED!`),
            theme?.uiHex ?? '#ff6b6b'
          );
          const remainingSurvivors = this.players.filter((pl) => !pl.eliminated);
          if (remainingSurvivors.length <= 1) {
            this.battleWinnerPlayerId = remainingSurvivors[0]?.id ?? attackerPlayerId ?? null;
            this.completeRound();
            return;
          }
        }
      } else if (this.players.length > 1) {
        const anyAlive = this.players.some((pl) => pl.alive);
        if (!anyAlive) {
          if (this.isDlc1Active() && this.getActiveDlc1Phase() === 'act2_cabin') {
            this.restartDlc1Act2CabinCheckpoint();
            return;
          }
          if (this.isDlc1Active() && this.getActiveDlc1Phase() === 'act3_breach') {
            this.enterDlc1DawnEpilogue();
            return;
          }
          p.downed = true;
          this.triggerGameOver('fallen');
          return;
        } else {
          p.downed = true;
          const theme = PLAYER_COLORS[p.colorId];
          this.spawnFloatingText(p.x, p.y - 32, tx(`P${p.id} CAIU`, `P${p.id} FELL`), theme?.uiHex ?? '#ff6b6b');
        }
      } else {
        if (this.isDlc1Active() && this.getActiveDlc1Phase() === 'act2_cabin') {
          this.restartDlc1Act2CabinCheckpoint();
          return;
        }
        if (this.isDlc1Active() && this.getActiveDlc1Phase() === 'act3_breach') {
          this.enterDlc1DawnEpilogue();
          return;
        }
        p.eliminated = true;
        this.spawnPlayerDeathBones(p);
        this.triggerGameOver('fallen');
        return;
      }
    }
    this.pushHud(true);
  }

  private spawnCityStatueFromDeadPlayer(p: Player) {
    const sx = Math.max(48, Math.min(this.width - 48, Math.round(p.x)));
    const sy = Math.max(48, Math.min(this.height - 48, Math.round(p.y)));
    const maxSec = this.getCityStatueMaxSeconds(this.roundDurationSeconds);

    // Drop any carried fuel/weapon slightly offset so remaining survivors can still pick them up
    const dropsToSpawn: DropKind[] = [];
    for (let k = 0; k < p.carriedBranches; k++) dropsToSpawn.push('drop');
    for (let k = 0; k < p.carriedCharcoal; k++) dropsToSpawn.push('charcoal');
    for (let k = 0; k < p.carriedMotoParts; k++) dropsToSpawn.push('moto_part');
    for (let k = 0; k < p.carriedTrunks; k++) dropsToSpawn.push('trunk');
    for (let k = 0; k < p.pocketEmbers; k++) dropsToSpawn.push('ember');
    p.carriedBranches = 0;
    p.carriedCharcoal = 0;
    p.carriedMotoParts = 0;
    p.carriedTrunks = 0;
    p.pocketEmbers = 0;

    dropsToSpawn.forEach((kind, idx) => {
      const ang = (idx / Math.max(1, dropsToSpawn.length)) * Math.PI * 2;
      this.items.push({
        id: this.nextEntityId++,
        x: Math.max(36, Math.min(this.width - 36, Math.round(sx + Math.cos(ang) * 30))),
        y: Math.max(36, Math.min(this.height - 36, Math.round(sy + Math.sin(ang) * 26))),
        kind,
        bobPhase: Math.random() * Math.PI * 2,
        life: 55,
      });
    });

    if (p.secondaryWeapon && p.secondaryWeapon !== 'starter' && p.secondaryWeapon !== 'axe') {
      const def = getWeaponDefinition(p.secondaryWeapon);
      this.groundWeapons.push({
        id: this.nextEntityId++,
        weaponId: p.secondaryWeapon,
        x: Math.max(36, Math.min(this.width - 36, sx + 28)),
        y: Math.max(36, Math.min(this.height - 36, sy + 18)),
        bobPhase: 0,
        life: def.neverDespawnsOnGround ? null : 55,
      });
    }

    const newStatue: CityStatueState = {
      id: this.nextEntityId++,
      corner: 'memorial',
      x: sx,
      y: sy,
      lit: false,
      lightFuel: 0,
      remainingSeconds: maxSec,
      maxSeconds: maxSec,
      igniteProgress: 0,
      bounceTimer: 0.45,
      destroyed: false,
    };
    this.cityStatues.push(newStatue);

    for (const pl of this.players) {
      if (pl.alive) this.resolveSolidCollisions(pl, 10, false);
    }
    for (const z of this.zombies) {
      this.resolveSolidCollisions(z, z.kind === 'brute' ? 14 : 10, false);
    }

    this.rebuildActiveGroundCanvas();
    soundEngine.playFireDecay();
    for (let k = 0; k < 16; k++) {
      this.particles.push({
        x: sx + (Math.random() - 0.5) * 24,
        y: sy - 8 + (Math.random() - 0.5) * 14,
        z: 6 + Math.random() * 10,
        vx: (Math.random() - 0.5) * 85,
        vy: (Math.random() - 0.5) * 65,
        vz: 36 + Math.random() * 44,
        color: k % 2 === 0 ? '#b2bed4' : '#dcebfa',
        size: 3,
        life: 0.5,
        maxLife: 0.5,
        kind: 'smoke',
      });
    }
    const theme = PLAYER_COLORS[p.colorId];
    this.spawnFloatingText(sx, sy - 38, tx(`P${p.id} VIROU ESTÁTUA!`, `P${p.id} TURNED TO STATUE!`), theme?.uiHex ?? '#cfe2f5');
  }

  private damagePlayer(p: Player, attacker: Zombie, damageOverride?: number) {
    const dmg = damageOverride ?? attacker.damage ?? 1;
    if (dmg <= 0) return;
    const dx = attacker.x - p.x;
    const dy = attacker.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    const attackerKnock = attacker.kind === 'brute' ? 65 : 220;
    attacker.knockX = (dx / dist) * attackerKnock;
    attacker.knockY = (dy / dist) * attackerKnock;
    this.damagePlayerByAmount(p, dmg, attacker.x, attacker.y, null);
  }

  private canPlayerCarryKind(p: Player, kind: DropKind): boolean {
    if (!p.alive) return false;
    if (kind === 'inhaler') return this.isDlc3Active();
    if (kind === 'heart') return p.hp < p.maxHp;
    if (kind === 'battery_cell' && this.isDlc3Active()) {
      return Boolean(this.dlc3State && this.dlc3State.battery < this.dlc3State.maxBattery);
    }
    if (kind === 'gas_can' || kind === 'battery_cell' || kind === 'car_fuse') {
      const total =
        (p.carriedGasCans ?? 0) + (p.carriedBatteries ?? 0) + (p.carriedFuses ?? 0);
      return total < MAX_CAR_ITEMS;
    }
    if (kind === 'branch' || kind === 'drop' || kind === 'match') return p.carriedBranches < MAX_BRANCHES;
    if (kind === 'charcoal') return p.carriedCharcoal < MAX_CHARCOAL;
    if (kind === 'moto_part') return p.carriedMotoParts < MAX_MOTO_PARTS;
    if (kind === 'ember') return p.pocketEmbers < MAX_EMBERS;
    if (kind === 'trunk') return p.carriedTrunks < 1 && p.carryingPlayerId === null;
    return true;
  }

  private giveKindToPlayer(p: Player, kind: DropKind) {
    let feedbackText = '+1';
    if (kind === 'inhaler') {
      if (this.dlc3State) {
        this.dlc3State.breathSeconds = Math.min(
          this.dlc3State.maxBreathSeconds,
          this.dlc3State.breathSeconds + 20
        );
      }
      soundEngine.playDlc3InhalerPuff();
      feedbackText = tx('+20s BOMBINHA', '+20s INHALER');
    } else if (kind === 'heart') {
      p.hp = Math.min(p.maxHp, p.hp + 1);
      soundEngine.playFireLevelUp();
      feedbackText = tx('+1 VIDA', '+1 HEART');
    } else if (kind === 'gas_can') {
      p.carriedGasCans = (p.carriedGasCans ?? 0) + 1;
      soundEngine.playPickup(1);
      feedbackText = tx('+1 GALÃO', '+1 GAS CAN');
    } else if (kind === 'battery_cell') {
      if (this.isDlc3Active() && this.dlc3State) {
        this.dlc3State.battery = Math.min(
          this.dlc3State.maxBattery,
          this.dlc3State.battery + 45
        );
        soundEngine.playPickup(1);
        feedbackText = tx('+45% LANTERNA', '+45% FLASHLIGHT');
      } else {
        p.carriedBatteries = (p.carriedBatteries ?? 0) + 1;
        soundEngine.playPickup(1);
        feedbackText = tx('+1 PILHA', '+1 BATTERY');
      }
    } else if (kind === 'car_fuse') {
      p.carriedFuses = (p.carriedFuses ?? 0) + 1;
      soundEngine.playPickup(2);
      feedbackText = tx('+1 FUSÍVEL', '+1 FUSE');
    } else if (kind === 'trunk') {
      p.carriedTrunks += 1;
      soundEngine.playPickup(2);
      feedbackText = `+1 (${p.carriedTrunks}/1)`;
    } else if (kind === 'charcoal') {
      p.carriedCharcoal = Math.min(MAX_CHARCOAL, p.carriedCharcoal + 1);
      soundEngine.playPickup(1);
      feedbackText = `+1 (${p.carriedCharcoal}/${MAX_CHARCOAL})`;
    } else if (kind === 'moto_part') {
      p.carriedMotoParts = Math.min(MAX_MOTO_PARTS, p.carriedMotoParts + 1);
      soundEngine.playPickup(1);
      feedbackText = `+1 (${p.carriedMotoParts}/${MAX_MOTO_PARTS})`;
    } else if (kind === 'ember') {
      p.pocketEmbers = Math.min(MAX_EMBERS, p.pocketEmbers + 1);
      soundEngine.playFireLevelUp();
      feedbackText = `+1 (${p.pocketEmbers}/${MAX_EMBERS})`;
    } else {
      p.carriedBranches = Math.min(MAX_BRANCHES, p.carriedBranches + 1);
      soundEngine.playPickup(p.carriedBranches - 1);
      feedbackText = `+1 (${p.carriedBranches}/${MAX_BRANCHES})`;
    }
    this.floatingTexts.push({
      x: p.x,
      y: p.y - 24,
      text: feedbackText,
      color:
        kind === 'inhaler'
          ? '#5ce1ff'
          : kind === 'heart'
            ? '#ff5964'
            : kind === 'gas_can'
              ? '#ff6b52'
              : kind === 'battery_cell'
                ? '#7ee8fa'
                : kind === 'car_fuse'
                  ? '#ffe066'
                  : kind === 'ember'
                    ? '#ffae42'
                    : kind === 'charcoal'
                      ? '#9ca3af'
                      : kind === 'moto_part'
                        ? '#f59e0b'
                        : kind === 'drop'
                          ? '#ebe4ce'
                          : '#52e07c',
      life: 0.9,
      maxLife: 0.9,
      icon: kind,
    });
  }

  private pickRandomChestWeaponId(exclude?: WeaponId): WeaponId | null {
    const meleeOnly = this.isMeleeOnlyModifierActive();
    const pool = getImplementedBuildWeapons().filter(
      (w) =>
        w.id !== 'axe' &&
        w.id !== 'torch' &&
        w.id !== 'starter' &&
        !(meleeOnly && w.removedByMeleeOnly)
    );
    if (pool.length === 0) return null;
    const filtered = exclude ? pool.filter((w) => w.id !== exclude) : pool;
    const candidates = filtered.length > 0 ? filtered : pool;
    return candidates[Math.floor(this.matchRng() * candidates.length)]?.id ?? null;
  }

  private resolveChestsAtMatchStart() {
    this.chestSwapTimers.clear();
    this.chestRelockKeys.clear();
    const meleeOnly = this.isMeleeOnlyModifierActive();
    let changed = false;
    for (const obs of this.obstacles) {
      if (obs.kind !== 'chest') continue;
      obs.chestSwapProgress = 0;
      const mode = obs.chestMode ?? (obs.chestWeaponId ? 'specific' : 'random');
      obs.chestMode = mode;
      if (mode === 'empty') {
        obs.chestWeaponId = undefined;
      } else if (mode === 'random' || !obs.chestWeaponId) {
        obs.chestWeaponId = this.pickRandomChestWeaponId() ?? undefined;
        changed = true;
      } else if (meleeOnly && getWeaponDefinition(obs.chestWeaponId).removedByMeleeOnly) {
        obs.chestWeaponId = this.pickRandomChestWeaponId() ?? undefined;
        changed = true;
      }
    }
    if (changed) {
      this.lanObstacleRev += 1;
    }
  }

  private updateChests(dt: number) {
    const CHEST_SWAP_SECONDS = 1.2;
    for (let oi = 0; oi < this.obstacles.length; oi++) {
      const obs = this.obstacles[oi];
      if (obs.kind !== 'chest') continue;

      const swapRange = obs.radius + 24;
      const releaseRange = obs.radius + 34;

      for (const pl of this.players) {
        const lockKey = `${oi}:${pl.id}`;
        if (!this.chestRelockKeys.has(lockKey)) continue;
        if (!pl.alive || pl.downed || pl.eliminated || Math.hypot(pl.x - obs.x, pl.y - obs.y) > releaseRange) {
          this.chestRelockKeys.delete(lockKey);
        }
      }

      if (!obs.chestWeaponId) {
        this.chestSwapTimers.delete(oi);
        obs.chestSwapProgress = 0;
        continue;
      }

      let candidate: Player | null = null;
      let bestDist = swapRange;
      for (const pl of this.players) {
        if (!pl.alive || pl.downed || pl.eliminated || pl.stunTimer > 0) continue;
        if (pl.carriedTrunks > 0 || pl.carryingPlayerId !== null) continue;
        if (this.chestRelockKeys.has(`${oi}:${pl.id}`)) continue;
        const d = Math.hypot(pl.x - obs.x, pl.y - obs.y);
        if (d <= bestDist) {
          bestDist = d;
          candidate = pl;
        }
      }

      if (!candidate) {
        this.chestSwapTimers.delete(oi);
        obs.chestSwapProgress = 0;
        continue;
      }

      const prevState = this.chestSwapTimers.get(oi);
      const elapsed =
        prevState && prevState.playerId === candidate.id ? prevState.elapsed + dt : dt;
      if (elapsed < CHEST_SWAP_SECONDS) {
        this.chestSwapTimers.set(oi, { playerId: candidate.id, elapsed });
        obs.chestSwapProgress = Math.min(1, elapsed / CHEST_SWAP_SECONDS);
        continue;
      }

      const incoming = obs.chestWeaponId;
      const previous = candidate.secondaryWeapon ?? 'starter';
      candidate.chainsawActive = false;
      candidate.chainsawHeatTimer = 0;
      candidate.chainsawOverheatTimer = 0;
      candidate.weaponChargeTimer = 0;
      candidate.shootHoldTimer = 0;
      candidate.secondaryWeapon = incoming;
      candidate.slots[2] = incoming;
      candidate.slots[3] = incoming;
      candidate.activeWeaponSlot = 2;
      candidate.activeSecondaryIndex = 0;
      candidate.reloadDuration = getWeaponDefinition(incoming).reloadSeconds;
      candidate.reloadTimer = 0;

      obs.chestWeaponId = previous;
      obs.chestMode = 'specific';
      obs.chestSwapProgress = 0;
      this.chestSwapTimers.delete(oi);
      this.chestRelockKeys.add(`${oi}:${candidate.id}`);
      this.lanObstacleRev += 1;

      this.recordWeaponUsedInRun(candidate, incoming);
      soundEngine.playPickup(2);
      const def = getWeaponDefinition(incoming);
      this.spawnFloatingText(obs.x, obs.y - 30, def.name.toUpperCase(), '#ffcf70');
      this.pushHud(true);
    }
  }

  private updateItems(dt: number) {
    if (this.activeMatchMode === 'city') {
      this.branchSpawnTimer -= dt;
      const groundCityFuel = this.items.filter(
        (i) => i.kind === 'charcoal' || i.kind === 'drop' || i.kind === 'moto_part'
      ).length;
      if (this.branchSpawnTimer <= 0 && groundCityFuel < MAX_GROUND_BRANCHES + 2) {
        this.branchSpawnTimer = 7.5;
        const r = this.matchRng();
        const kind: DropKind = r < 0.36 ? 'charcoal' : r < 0.72 ? 'drop' : 'moto_part';
        this.spawnRandomItem(kind);
      }

      this.rareEmberTimer -= dt;
      if (this.rareEmberTimer <= 0) {
        this.rareEmberTimer = 34.0;
        const hasEmberOnGround = this.items.some((i) => i.kind === 'ember');
        if (!hasEmberOnGround) {
          this.spawnRandomItem('ember');
        }
      }
    } else if (this.activeMatchMode === 'graveyard') {
      this.branchSpawnTimer -= dt;
      const groundKindling = this.items.filter(
        (i) => i.kind === 'match' || i.kind === 'charcoal'
      ).length;
      if (this.branchSpawnTimer <= 0 && groundKindling < MAX_GROUND_BRANCHES) {
        this.branchSpawnTimer = 8.0;
        this.spawnRandomItem(this.matchRng() < 0.35 ? 'charcoal' : 'match');
      }

      this.rareEmberTimer -= dt;
      if (this.rareEmberTimer <= 0) {
        this.rareEmberTimer = 32.0;
        const hasEmberOnGround = this.items.some((i) => i.kind === 'ember');
        if (!hasEmberOnGround) {
          this.spawnRandomItem('ember');
        }
      }
    } else if (this.activeMatchMode === 'custom') {
      const r = this.activeSandboxRules;
      if (r.itemGeneration) {
        const fuelPool: DropKind[] = [];
        if (r.scenario === 'city') {
          fuelPool.push('drop', 'moto_part');
        }
        if (r.spawnBranches) fuelPool.push('branch');
        if (r.spawnMatches) fuelPool.push('match');
        if (r.spawnCharcoal) fuelPool.push('charcoal');
        if (fuelPool.length > 0) {
          this.branchSpawnTimer -= dt;
          const groundFuelCount = this.items.filter(
            (i) =>
              i.kind === 'branch' ||
              i.kind === 'match' ||
              i.kind === 'charcoal' ||
              i.kind === 'drop' ||
              i.kind === 'moto_part'
          ).length;
          if (this.branchSpawnTimer <= 0 && groundFuelCount < MAX_GROUND_BRANCHES) {
            this.branchSpawnTimer =
              r.scenario === 'graveyard' || r.scenario === 'city' ? 8.0 : BRANCH_SPAWN_INTERVAL;
            this.spawnRandomItem(fuelPool[Math.floor(this.matchRng() * fuelPool.length)]);
          }
        }

        if (r.spawnEmbers) {
          this.rareEmberTimer -= dt;
          if (this.rareEmberTimer <= 0) {
            this.rareEmberTimer = r.scenario === 'graveyard' ? 32.0 : RARE_EMBER_SPAWN_INTERVAL;
            const hasEmberOnGround = this.items.some((i) => i.kind === 'ember');
            if (!hasEmberOnGround) {
              this.spawnRandomItem('ember');
            }
          }
        }

        if (r.spawnTrunks || r.spawnHearts) {
          this.customExtraItemTimer -= dt;
          if (this.customExtraItemTimer <= 0) {
            this.customExtraItemTimer = 26.0;
            const extraPool: DropKind[] = [];
            if (r.spawnTrunks && this.items.filter((i) => i.kind === 'trunk').length < 2) {
              extraPool.push('trunk');
            }
            if (r.spawnHearts && this.items.filter((i) => i.kind === 'heart').length < 2) {
              extraPool.push('heart');
            }
            if (extraPool.length > 0) {
              this.spawnRandomItem(extraPool[Math.floor(this.matchRng() * extraPool.length)]);
            }
          }
        }
      }
      if (this.activeBarrelSpawns.length > 0) {
        this.customBarrelRespawnTimer -= dt;
        if (this.customBarrelRespawnTimer <= 0) {
          this.customBarrelRespawnTimer = 11.0;
          const targetBarrels = Math.min(16, this.activeBarrelSpawns.length * 2);
          const barrelCount = this.obstacles.filter((o) => o.kind === 'barrel').length;
          if (barrelCount < targetBarrels) {
            const lights =
              this.matchLightSources.length > 0
                ? this.matchLightSources.map((ls) => ({ x: ls.x, y: ls.y }))
                : [{ x: this.editorCampfire.x, y: this.editorCampfire.y }];
            this.spawnRandomBarrelOnMap(lights, r.scenario === 'graveyard');
          }
        }
      }
    } else if (this.isDlc1Active()) {
      const phase = this.getActiveDlc1Phase();
      if (phase === 'act1_camp' || phase === 'act1_door_open' || phase === 'act2_cabin') {
        this.branchSpawnTimer -= dt;
        if (this.branchSpawnTimer <= 0) {
          this.branchSpawnTimer = 26.0;
          const groundHearts = this.items.filter((i) => i.kind === 'heart').length;
          const groundEmbers = this.items.filter((i) => i.kind === 'ember').length;
          if (groundHearts < 1) {
            this.spawnRandomItem('heart');
          } else if (groundEmbers < 1) {
            this.spawnRandomItem('ember');
          }
        }
      }
    } else if (this.isDlc2Active() && this.dlc2State) {
      if (!this.dlc2CutsceneDirector) {
        const st = this.dlc2State;
        this.branchSpawnTimer -= dt;
        const groundCarItems = this.items.filter(
          (i) => i.kind === 'gas_can' || i.kind === 'battery_cell' || i.kind === 'car_fuse'
        ).length;
        if (this.branchSpawnTimer <= 0 && groundCarItems < 7) {
          this.branchSpawnTimer = st.leg >= 4 ? 4.4 : 5.2;
          const r = this.matchRng();
          const needGasBias = st.gas < st.requiredGas ? 0.54 : 0.45;
          const kind: DropKind =
            r < needGasBias ? 'gas_can' : r < 0.85 ? 'battery_cell' : 'car_fuse';
          this.spawnDlc2RoadPickup(kind);
        }
      }
    } else if (
      !this.tutorialActive &&
      this.activeMatchMode !== 'battle' &&
      this.lastMatchSetup.itemGeneration &&
      !this.isDlc1Active() &&
      !this.isDlc3Active()
    ) {
      if (this.lastMatchSetup.spawnBranches) {
        this.branchSpawnTimer -= dt;
        const groundBranches = this.items.filter((i) => i.kind === 'branch').length;
        if (this.branchSpawnTimer <= 0 && groundBranches < MAX_GROUND_BRANCHES) {
          this.branchSpawnTimer = BRANCH_SPAWN_INTERVAL;
          this.spawnRandomItem('branch');
        }
      }

      if (this.lastMatchSetup.spawnEmbers) {
        this.rareEmberTimer -= dt;
        if (this.rareEmberTimer <= 0) {
          this.rareEmberTimer = RARE_EMBER_SPAWN_INTERVAL;
          const hasEmberOnGround = this.items.some((i) => i.kind === 'ember');
          if (!hasEmberOnGround) {
            this.spawnRandomItem('ember');
          }
        }
      }
    }

    const pullDlc1Act1ToStatues =
      this.isDlc1Active() &&
      (this.getActiveDlc1Phase() === 'act1_camp' || this.getActiveDlc1Phase() === 'act1_door_open') &&
      this.dlc1Statues.length > 0;

    const remaining: DropItem[] = [];

    for (const item of this.items) {
      if (!this.tutorialActive) {
        item.life -= dt;
        if (item.life <= 0) continue;
      }

      if (item.ignoreTimer && item.ignoreTimer > 0) {
        item.ignoreTimer = Math.max(0, item.ignoreTimer - dt);
        if (item.ignoreTimer === 0) item.ignorePlayerId = undefined;
      }

      if (pullDlc1Act1ToStatues) {
        let nearestStatue = this.dlc1Statues[0];
        let nearestDistSq = Infinity;
        for (const st of this.dlc1Statues) {
          const dSq = (st.x - item.x) * (st.x - item.x) + (st.y - item.y) * (st.y - item.y);
          if (dSq < nearestDistSq) {
            nearestDistSq = dSq;
            nearestStatue = st;
          }
        }
        const dist = Math.sqrt(nearestDistSq);
        const targetDist = Math.max(36, nearestStatue.lightRadius * 0.56);
        if (dist > targetDist && dist > 0.001) {
          const step = Math.min(dist - targetDist, 145 * dt);
          item.x = Math.max(36, Math.min(this.width - 36, item.x + ((nearestStatue.x - item.x) / dist) * step));
          item.y = Math.max(40, Math.min(this.height - 36, item.y + ((nearestStatue.y - item.y) / dist) * step));
        }
      }

      if (this.isExtraCheatActive('ima')) {
        let bestP: Player | null = null;
        let bestD2 = 220 * 220;
        for (const p of this.players) {
          if (!p.alive || p.isBot) continue;
          if (item.ignorePlayerId === p.id && item.ignoreTimer && item.ignoreTimer > 0) continue;
          if (!this.canPlayerCarryKind(p, item.kind)) continue;
          const dx = p.x - item.x;
          const dy = p.y - item.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestD2) {
            bestD2 = d2;
            bestP = p;
          }
        }
        if (bestP && bestD2 > 1) {
          const d = Math.sqrt(bestD2);
          const step = Math.min(d, 280 * dt);
          item.x += ((bestP.x - item.x) / d) * step;
          item.y += ((bestP.y - item.y) / d) * step;
        }
      }

      let collector: Player | null = null;
      for (const p of this.players) {
        if (!p.alive) continue;
        if (item.ignorePlayerId === p.id && item.ignoreTimer && item.ignoreTimer > 0) continue;
        if (!this.canPlayerCarryKind(p, item.kind)) continue;

        const dx = p.x - item.x;
        const dy = p.y - item.y;
        if (dx * dx + dy * dy <= 28 * 28) {
          collector = p;
          break;
        }
      }

      if (collector) {
        this.collectItem(collector, item);
        continue;
      }
      remaining.push(item);
    }

    this.items = remaining;
    this.updateGroundWeapons(dt);
  }

  private updateGroundWeapons(dt: number) {


    const meleeOnly = this.isMeleeOnlyModifierActive();
    const keptWeapons: GroundWeaponDrop[] = [];

    for (const gw of this.groundWeapons) {
      if (gw.life !== null) {
        gw.life -= dt;
        if (gw.life <= 0) continue;
      }

      if (gw.ignoreTimer && gw.ignoreTimer > 0) {
        gw.ignoreTimer = Math.max(0, gw.ignoreTimer - dt);
        if (gw.ignoreTimer === 0) gw.ignorePlayerId = undefined;
      }

      const def = getWeaponDefinition(gw.weaponId);
      if (meleeOnly && def.removedByMeleeOnly) continue;

      let picked = false;
      for (const p of this.players) {
        if (!p.alive || p.downed || p.eliminated || p.stunTimer > 0) continue;
        if (p.secondaryWeapon === gw.weaponId) continue;
        if (p.isBot && (this.botAiState.get(p.id)?.weaponPickupLockTimer ?? 0) > 0) continue;
        const dx = p.x - gw.x;
        const dy = p.y - gw.y;
        if (dx * dx + dy * dy <= 28 * 28) {
          if (this.tryPickupGroundWeapon(p, gw)) {
            p.reloadDuration = def.reloadSeconds;
            p.reloadTimer = 0;
            p.weaponChargeTimer = 0;
            soundEngine.playWeaponSwap(gw.weaponId);
            this.spawnFloatingText(p.x, p.y - 26, def.name.toUpperCase(), '#ffcf70');
            picked = true;
            break;
          }
        }
      }

      if (!picked) {
        keptWeapons.push(gw);
      }
    }

    this.groundWeapons = keptWeapons;
  }

  private spawnRandomGroundWeapon(weaponId: WeaponId) {
    const cx = this.editorCampfire.x;
    const cy = this.editorCampfire.y;
    const def = getWeaponDefinition(weaponId);

    for (let attempt = 0; attempt < 14; attempt++) {
      const angle = this.matchRng() * Math.PI * 2;
      const dist = 104 + this.matchRng() * Math.min(this.width * 0.34, this.height * 0.34);
      const lx = Math.max(56, Math.min(this.width - 56, cx + Math.cos(angle) * dist));
      const ly = Math.max(56, Math.min(this.height - 56, cy + Math.sin(angle) * dist));

      const blocked = this.obstacles.some((o) => {
        if (o.kind === 'fallen_trunk') {
          const hw = (o.halfW ?? 72) + 18;
          const hh = (o.halfH ?? 12) + 18;
          return Math.abs(lx - o.x) < hw && Math.abs(ly - o.y) < hh;
        }
        const dx = lx - o.x;
        const dy = ly - o.y;
        return dx * dx + dy * dy < (o.radius + 18) * (o.radius + 18);
      });

      if (!blocked) {
        this.groundWeapons.push({
          id: this.nextEntityId++,
          weaponId,
          x: lx,
          y: ly,
          bobPhase: this.matchRng() * Math.PI * 2,
          life: def.neverDespawnsOnGround ? null : rollItemDespawnSeconds(this.matchRng),
        });
        return;
      }
    }
  }

  private spawnRandomItem(kind: DropKind) {
    const cx = this.editorCampfire.x;
    const cy = this.editorCampfire.y;

    for (let attempt = 0; attempt < 14; attempt++) {
      const angle = this.matchRng() * Math.PI * 2;
      const dist = 92 + this.matchRng() * Math.min(this.width * 0.36, this.height * 0.36);
      const isCabin = this.isDlc1CabinInteriorPhase();
      const lx = isCabin
        ? Math.max(118, Math.min(this.width - 118, cx + Math.cos(angle) * dist))
        : Math.max(56, Math.min(this.width - 56, cx + Math.cos(angle) * dist));
      const ly = isCabin
        ? Math.max(102, Math.min(this.height - 102, cy + Math.sin(angle) * dist))
        : Math.max(56, Math.min(this.height - 56, cy + Math.sin(angle) * dist));

      const blocked = this.obstacles.some((o) => {
        if (o.kind === 'fallen_trunk') {
          const hw = (o.halfW ?? 72) + 16;
          const hh = (o.halfH ?? 12) + 16;
          return Math.abs(lx - o.x) < hw && Math.abs(ly - o.y) < hh;
        }
        const dx = lx - o.x;
        const dy = ly - o.y;
        return dx * dx + dy * dy < (o.radius + 16) * (o.radius + 16);
      });

      if (!blocked) {
        this.items.push({
          id: this.nextEntityId++,
          x: lx,
          y: ly,
          kind,
          bobPhase: this.matchRng() * Math.PI * 2,
          life: kind === 'ember' ? 50 : 45,
        });
        return;
      }
    }
  }

  private spawnRandomBarrelOnMap(
    avoidLights: Array<{ x: number; y: number }>,
    checkGraveyardPaths: boolean
  ) {
    const mainLight = avoidLights[0] ?? { x: this.width / 2, y: this.height / 2 };
    const extraLights = avoidLights.length > 1 ? avoidLights.slice(1) : undefined;
    for (let attempt = 0; attempt < 28; attempt++) {
      const bx = Math.round(72 + this.matchRng() * Math.max(40, this.width - 144));
      const by = Math.round(72 + this.matchRng() * Math.max(40, this.height - 144));
      const nearLight = avoidLights.some((l) => Math.hypot(bx - l.x, by - l.y) < 84);
      if (nearLight) continue;
      const nearPlayer = this.players.some(
        (pl) => pl.alive && Math.hypot(bx - pl.x, by - pl.y) < 48
      );
      if (nearPlayer) continue;
      if (
        checkGraveyardPaths &&
        isPointOnGraveyardTrail(bx, by, mainLight.x, mainLight.y, extraLights, 18)
      ) {
        continue;
      }
      const nearObs = this.obstacles.some((o) => {
        if (o.kind === 'fallen_trunk') {
          const hw = (o.halfW ?? 72) + 24;
          const hh = (o.halfH ?? 12) + 24;
          return Math.abs(bx - o.x) < hw && Math.abs(by - o.y) < hh;
        }
        return Math.hypot(bx - o.x, by - o.y) < o.radius + 26;
      });
      if (nearObs) continue;

      this.obstacles.push({
        x: bx,
        y: by,
        radius: 12,
        kind: 'barrel',
        variant: Math.floor(this.matchRng() * 4),
        hp: 2,
        hitFlash: 0,
        chopProgress: 0,
        shakeTimer: 0,
      });
      this.lanObstacleRev += 1;
      return;
    }
  }

  private collectItem(p: Player, item: DropItem) {
    this.itemsCollected += 1;
    this.giveKindToPlayer(p, item.kind);

    for (let i = 0; i < 6; i++) {
      this.particles.push({
        x: item.x,
        y: item.y - 4,
        z: 4,
        vx: (Math.random() - 0.5) * 80,
        vy: (Math.random() - 0.5) * 60,
        vz: 48 + Math.random() * 40,
        color:
          item.kind === 'heart'
            ? '#ff6b78'
            : item.kind === 'ember'
              ? '#ff9d2e'
              : item.kind === 'drop'
                ? '#96cc78'
                : '#ffd269',
        size: 2,
        life: 0.35,
        maxLife: 0.35,
        kind: 'spark',
      });
    }

    this.pushHud(true);
  }

  private updateCampfireAndWoodpile(dt: number) {
    if (this.activeMatchMode === 'battle') return;

    if (this.isDlc2Active() && this.dlc2State) {
      const st = this.dlc2State;
      for (const p of this.players) {
        if (!p.alive) {
          p.feedFrames = 0;
          continue;
        }
        const nearCar = Math.abs(p.x - st.carX) <= 68 && Math.abs(p.y - st.carY) <= 46;
        const totalCarItems =
          (p.carriedGasCans ?? 0) + (p.carriedBatteries ?? 0) + (p.carriedFuses ?? 0);
        if (!nearCar || totalCarItems <= 0) {
          p.feedFrames = 0;
          continue;
        }
        p.feedFrames += dt * 60;
        while (
          p.feedFrames >= FEED_FRAMES_PER_ITEM &&
          ((p.carriedGasCans ?? 0) > 0 || (p.carriedBatteries ?? 0) > 0 || (p.carriedFuses ?? 0) > 0)
        ) {
          p.feedFrames -= FEED_FRAMES_PER_ITEM;
          if ((p.carriedGasCans ?? 0) > 0) {
            p.carriedGasCans = (p.carriedGasCans ?? 1) - 1;
            const prevGas = st.gas;
            st.gas = Math.min(st.maxGas, st.gas + 25);
            const added = Math.max(0, Math.round(st.gas - prevGas));
            p.fuelDelivered += 25;
            this.awardScore(p, 50);
            soundEngine.playPickup(2);
            this.spawnFloatingText(
              st.carX - 18,
              st.carY - 30,
              st.gas >= st.maxGas && added === 0 ? tx('TANQUE CHEIO', 'TANK FULL') : '+25% GAS',
              '#ff8f52'
            );
          } else if ((p.carriedFuses ?? 0) > 0) {
            p.carriedFuses = (p.carriedFuses ?? 1) - 1;
            const prevBat = st.battery;
            st.battery = Math.min(st.maxBattery, st.battery + 32);
            const added = Math.max(0, Math.round(st.battery - prevBat));
            p.fuelDelivered += 32;
            this.awardScore(p, 65);
            soundEngine.playFireLevelUp();
            this.spawnFloatingText(
              st.carX + 18,
              st.carY - 30,
              st.battery >= st.maxBattery && added === 0 ? tx('BATERIA MAX', 'MAX BATTERY') : '+32% BAT',
              '#ffe066'
            );
          } else if ((p.carriedBatteries ?? 0) > 0) {
            p.carriedBatteries = (p.carriedBatteries ?? 1) - 1;
            const prevBat = st.battery;
            st.battery = Math.min(st.maxBattery, st.battery + 16);
            const added = Math.max(0, Math.round(st.battery - prevBat));
            p.fuelDelivered += 16;
            this.awardScore(p, 35);
            soundEngine.playPickup(2);
            this.spawnFloatingText(
              st.carX + 18,
              st.carY - 30,
              st.battery >= st.maxBattery && added === 0 ? tx('BATERIA MAX', 'MAX BATTERY') : '+16% BAT',
              '#7ee8fa'
            );
          }
          if (st.gas >= st.requiredGas && st.battery >= st.requiredBattery) {
            st.stalledWaitingResources = false;
          }
          this.pushHud(true);
        }
        if (
          (p.carriedGasCans ?? 0) <= 0 &&
          (p.carriedBatteries ?? 0) <= 0 &&
          (p.carriedFuses ?? 0) <= 0
        ) {
          p.feedFrames = 0;
        }
      }
      return;
    }

    for (const p of this.players) {
      if (!p.alive) {
        p.feedFrames = 0;
        continue;
      }

      for (const wp of this.matchWoodpiles) {
        const nearWoodpile = Math.hypot(p.x - wp.x, p.y - wp.y) <= 40;
        if (nearWoodpile && p.woodpileCooldown <= 0) {
          if (p.carriedTrunks > 0 || p.carriedBranches > 0) {
            if (wp.fuel < WOODPILE_MAX) {
              if (p.carriedTrunks > 0) {
                p.carriedTrunks -= 1;
                wp.fuel = Math.min(WOODPILE_MAX, wp.fuel + TRUNK_FUEL);
              } else if (p.carriedBranches > 0) {
                p.carriedBranches -= 1;
                wp.fuel = Math.min(WOODPILE_MAX, wp.fuel + BRANCH_FUEL);
              }
              p.woodpileCooldown = 0.45;
              soundEngine.playPickup(1);
              this.pushHud(true);
              break;
            }
          } else if (wp.fuel > 0 && p.carriedBranches < MAX_BRANCHES) {
            const take = Math.min(BRANCH_FUEL, wp.fuel);
            wp.fuel -= take;
            p.carriedBranches = Math.min(MAX_BRANCHES, p.carriedBranches + 1);
            p.woodpileCooldown = 0.5;
            soundEngine.playPickup(0);
            this.floatingTexts.push({
              x: p.x,
              y: p.y - 24,
              text: `+1 (${p.carriedBranches}/${MAX_BRANCHES})`,
              color: '#52e07c',
              life: 0.9,
              maxLife: 0.9,
              icon: 'branch',
            });
            this.pushHud(true);
            break;
          }
        }
      }

      const nearStatue =
        this.cityStatues.length > 0
          ? this.cityStatues.find(
              (st) => st.lit && !st.destroyed && Math.hypot(p.x - st.x, p.y - st.y) <= 52
            ) ?? null
          : null;

      if (nearStatue) {
        const hasStatueFuel =
          p.carriedMotoParts > 0 ||
          p.carriedCharcoal > 0 ||
          p.carriedBranches > 0 ||
          p.carriedTrunks > 0;
        if (!hasStatueFuel) {
          p.feedFrames = 0;
          continue;
        }

        p.feedFrames += dt * 60;
        while (
          p.feedFrames >= FEED_FRAMES_PER_ITEM &&
          (p.carriedMotoParts > 0 ||
            p.carriedCharcoal > 0 ||
            p.carriedBranches > 0 ||
            p.carriedTrunks > 0)
        ) {
          p.feedFrames -= FEED_FRAMES_PER_ITEM;
          let fuelVal = 0;
          if (p.carriedMotoParts > 0) {
            p.carriedMotoParts -= 1;
            fuelVal = 25;
          } else if (p.carriedTrunks > 0) {
            p.carriedTrunks -= 1;
            fuelVal = TRUNK_FUEL;
          } else if (p.carriedCharcoal > 0) {
            p.carriedCharcoal -= 1;
            fuelVal = CHARCOAL_FUEL;
          } else if (p.carriedBranches > 0) {
            p.carriedBranches -= 1;
            fuelVal = 12;
          }
          const prevLight = nearStatue.lightFuel ?? 100;
          nearStatue.lightFuel = Math.min(100, prevLight + fuelVal);
          const reachedMax = nearStatue.lightFuel >= 100;
          nearStatue.bounceTimer = 0.35;
          p.fuelDelivered += fuelVal;
          this.awardScore(p, Math.round(fuelVal * 2));
          soundEngine.playPickup(2);
          this.floatingTexts.push({
            x: nearStatue.x,
            y: nearStatue.y - 30,
            text: reachedMax ? 'MAX' : `+${fuelVal}`,
            color: reachedMax ? '#ffcf70' : '#ff9c33',
            life: 0.9,
            maxLife: 0.9,
            icon: 'fire',
          });
          this.pushHud(true);
        }
        continue;
      }

      if (this.isCityScenario() && this.matchLightSources.length === 0) {
        p.feedFrames = 0;
        continue;
      }

      const nearestLs =
        this.matchLightSources.length > 0 ? this.getNearestMatchLightSource(p.x, p.y) : null;
      const cx = nearestLs ? nearestLs.x : this.editorCampfire.x;
      const cy = nearestLs ? nearestLs.y : this.editorCampfire.y;
      const dxC = p.x - cx;
      const dyC = p.y - cy;
      const isCollidingCampfire =
        (this.matchLightSources.length > 0 ? nearestLs !== null : true) &&
        dxC * dxC + dyC * dyC <= 45 * 45;

      if (!isCollidingCampfire) {
        p.feedFrames = 0;
        continue;
      }

      const targetFuel = nearestLs ? nearestLs.fuel : this.fireFuel;
      if (
        targetFuel <= 0 &&
        p.pocketEmbers > 0 &&
        (!p.isBot || (this.botAiState.get(p.id)?.emberCooldownTimer ?? 0) <= 0)
      ) {
        this.activatePocketEmber(p);
        continue;
      }

      if (p.carriedTrunks <= 0 && p.carriedBranches <= 0 && p.carriedCharcoal <= 0) {
        p.feedFrames = 0;
        continue;
      }

      p.feedFrames += dt * 60;
      while (
        p.feedFrames >= FEED_FRAMES_PER_ITEM &&
        (p.carriedTrunks > 0 || p.carriedBranches > 0 || p.carriedCharcoal > 0)
      ) {
        p.feedFrames -= FEED_FRAMES_PER_ITEM;
        if (p.carriedTrunks > 0) {
          p.carriedTrunks -= 1;
          this.addFuelToCampfire(TRUNK_FUEL, cx, cy, p.id);
        } else if (p.carriedCharcoal > 0) {
          p.carriedCharcoal -= 1;
          this.addFuelToCampfire(CHARCOAL_FUEL, cx, cy, p.id);
        } else if (p.carriedBranches > 0) {
          p.carriedBranches -= 1;
          this.addFuelToCampfire(BRANCH_FUEL, cx, cy, p.id);
        }
      }

      if (p.carriedTrunks <= 0 && p.carriedBranches <= 0 && p.carriedCharcoal <= 0) {
        p.feedFrames = 0;
      }
    }
  }

  private addFuelToCampfire(amount: number, cx: number, cy: number, actorPlayerId: number | null = null) {
    const ls =
      this.matchLightSources.length > 0 ? this.getNearestMatchLightSource(cx, cy) : null;
    const prevFuel = ls ? ls.fuel : this.fireFuel;
    const prevStage = getFireStage(prevFuel);
    const wasExtinguished = prevFuel <= 0;
    const effectiveAmount =
      this.tutorialActive && this.tutorialPhase === 'chop' && amount >= TRUNK_FUEL - 1
        ? 36
        : amount;
    const newFuel = Math.min(MAX_FIRE_FUEL, prevFuel + effectiveAmount);
    if (ls) {
      ls.fuel = newFuel;
      ls.prevStageId = getFireStage(newFuel).id;
    } else {
      this.fireFuel = newFuel;
    }
    this.syncAggregateFireFuel();
    if (!ls) {
      this.fireFuel = newFuel;
    }
    const nextStage = getFireStage(newFuel);
    const reachedMax = newFuel >= MAX_FIRE_FUEL;
    const added = Math.max(0, Math.round(newFuel - prevFuel));

    this.floatingTexts.push({
      x: cx,
      y: cy - 28,
      text: reachedMax ? 'MAX' : `+${added > 0 ? added : amount}`,
      color: reachedMax ? '#ffcf70' : '#ff9c33',
      life: 0.95,
      maxLife: 0.95,
      icon: 'fire',
    });

    if (actorPlayerId !== null) {
      const actor = this.players.find((pl) => pl.id === actorPlayerId);
      if (actor) {
        actor.fuelDelivered += amount;
        this.awardScore(actor, Math.round(amount * 2));
        if (wasExtinguished && newFuel > 0) {
          actor.rekindles += 1;
          this.awardScore(actor, 150);
        }
      }
    }

    if (nextStage.id !== prevStage.id) {
      if (ls) ls.bounceTimer = 0.45;
      this.fireBounceTimer = 0.45;
      this.prevFireStageId = nextStage.id;
    }
    if (nextStage.id !== prevStage.id && newFuel > prevFuel) {
      soundEngine.playFireLevelUp();
    } else {
      soundEngine.playPickup(2);
    }

    const isRedLine = this.isGraveyardEscalationActive() && this.graveyardStarsEarned >= 7;
    for (let i = 0; i < 10; i++) {
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 16,
        y: cy - 6,
        z: 6,
        vx: (Math.random() - 0.5) * 84,
        vy: (Math.random() - 0.5) * 52,
        vz: 52 + Math.random() * 60,
        color: isRedLine
          ? i % 2 === 0
            ? '#ff9999'
            : '#ff3333'
          : this.blueFlameTimer > 0
            ? i % 2 === 0
              ? '#c4f5ff'
              : '#38b6ff'
            : i % 2 === 0
              ? '#fff08a'
              : '#ff8c29',
        size: 3,
        life: 0.45,
        maxLife: 0.45,
        kind: 'ember',
      });
    }

    this.pushHud(true);
  }

  private pushCircleOutOfRect(
    entity: { x: number; y: number },
    radius: number,
    cx: number,
    cy: number,
    halfW: number,
    halfH: number
  ) {
    const closestX = Math.max(cx - halfW, Math.min(cx + halfW, entity.x));
    const closestY = Math.max(cy - halfH, Math.min(cy + halfH, entity.y));
    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const d2 = dx * dx + dy * dy;
    if (d2 >= radius * radius) return;
    if (d2 > 0.0001) {
      const d = Math.sqrt(d2);
      entity.x = closestX + (dx / d) * radius;
      entity.y = closestY + (dy / d) * radius;
    } else {
      // Centro dentro do retângulo: empurra pela menor saída
      const penLeft = Math.abs(entity.x - (cx - halfW));
      const penRight = Math.abs(cx + halfW - entity.x);
      const penTop = Math.abs(entity.y - (cy - halfH));
      const penBottom = Math.abs(cy + halfH - entity.y);
      const minPen = Math.min(penLeft, penRight, penTop, penBottom);
      if (minPen === penLeft) entity.x = cx - halfW - radius;
      else if (minPen === penRight) entity.x = cx + halfW + radius;
      else if (minPen === penTop) entity.y = cy - halfH - radius;
      else entity.y = cy + halfH + radius;
    }
  }

  private resolveSolidCollisions(entity: { x: number; y: number }, radius: number, includeObstacles = true) {
    let dx = 0;
    let dy = 0;
    let d2 = 0;

    const isCity = this.isCityScenario() || (this.status === 'EDITOR' && this.editorScenario === 'city');
    if (this.cityStatues.length > 0) {
      for (const st of this.cityStatues) {
        if (st.destroyed) continue;
        const stR = 19;
        dx = entity.x - st.x;
        dy = entity.y - st.y;
        d2 = dx * dx + dy * dy;
        const minSt = stR + radius;
        if (d2 < minSt * minSt && d2 > 0.001) {
          const d = Math.sqrt(d2);
          entity.x = st.x + (dx / d) * minSt;
          entity.y = st.y + (dy / d) * minSt;
        }
      }
    }
    for (const bf of this.battleCampfires) {
      const fireR = 23;
      dx = entity.x - bf.x;
      dy = entity.y - bf.y;
      d2 = dx * dx + dy * dy;
      const minFire = fireR + radius;
      if (d2 < minFire * minFire && d2 > 0.001) {
        const d = Math.sqrt(d2);
        entity.x = bf.x + (dx / d) * minFire;
        entity.y = bf.y + (dy / d) * minFire;
      }
    }
    if (this.dlc1Statues.length > 0) {
      for (const st of this.dlc1Statues) {
        const stR = 17;
        dx = entity.x - st.x;
        dy = entity.y - st.y;
        d2 = dx * dx + dy * dy;
        const minSt = stR + radius;
        if (d2 < minSt * minSt && d2 > 0.001) {
          const d = Math.sqrt(d2);
          entity.x = st.x + (dx / d) * minSt;
          entity.y = st.y + (dy / d) * minSt;
        }
      }
    }
    if (this.customDlcCabins.length > 0) {
      for (const cab of this.customDlcCabins) {
        this.pushCircleOutOfRect(
          entity,
          radius,
          cab.x,
          cab.y,
          cab.wallHalfW || 62,
          cab.wallHalfH || 28
        );
      }
    }
    if (this.activeMatchMode !== 'battle' && !this.isDlc1Active() && !this.isDlc2Active()) {
      const lightsForCollision =
        this.status === 'EDITOR' || this.status === 'TITLE' || this.controlsPreviewActive
          ? this.editorLightSources
          : this.matchLightSources.length > 0
            ? this.matchLightSources
            : !isCity
              ? [{ x: this.editorCampfire.x, y: this.editorCampfire.y }]
              : [];
      for (const ls of lightsForCollision) {
        const fireR = 23;
        dx = entity.x - ls.x;
        dy = entity.y - ls.y;
        d2 = dx * dx + dy * dy;
        const minFire = fireR + radius;
        if (d2 < minFire * minFire && d2 > 0.001) {
          const d = Math.sqrt(d2);
          entity.x = ls.x + (dx / d) * minFire;
          entity.y = ls.y + (dy / d) * minFire;
        }
      }
    }

    if (this.isDlc2Active() && this.dlc2State) {
      const st = this.dlc2State;
      this.pushCircleOutOfRect(entity, radius, st.carX, st.carY, 39, 15);
      for (const pump of st.gasPumps) {
        this.pushCircleOutOfRect(entity, radius, pump.x, pump.y, 13, 9);
      }
      if (st.roadsideStatue) {
        this.pushCircleOutOfRect(entity, radius, st.roadsideStatue.x, st.roadsideStatue.y, 13, 8);
      }
      if (st.exitArchway) {
        this.pushCircleOutOfRect(entity, radius, st.exitArchway.x - 6, st.exitArchway.y - 70, 9, 9);
        this.pushCircleOutOfRect(entity, radius, st.exitArchway.x - 6, st.exitArchway.y + 62, 9, 9);
      }
      if (includeObstacles) {
        for (const h of st.christmasHouses) {
          if (h.roofOnly) continue;
          this.pushCircleOutOfRect(entity, radius, h.x, h.y - 4, h.width * 0.48, h.height * 0.34);
        }
      }
    }

    if (this.isDlc3Active() && this.dlc3State) {
      const st = this.dlc3State;
      if (entity.x >= DLC3_SEG1_END && entity.x <= DLC3_SEG2_END) {
        if (entity.y < 86 + radius) entity.y = 86 + radius;
        if (entity.y > this.height - 86 - radius) entity.y = this.height - 86 - radius;
      }
      for (const car of st.cars) {
        if (car.state === 'wrecked') continue;
        if (Math.abs(car.angle) <= 0.02) {
          this.pushCircleOutOfRect(
            entity,
            radius,
            car.x,
            car.y,
            car.width * 0.5 - 2,
            car.height * 0.5 - 2
          );
        } else {
          const cos = Math.cos(-car.angle);
          const sin = Math.sin(-car.angle);
          const relX = entity.x - car.x;
          const relY = entity.y - car.y;
          const localEntity = {
            x: relX * cos - relY * sin,
            y: relX * sin + relY * cos,
          };
          const prevLx = localEntity.x;
          const prevLy = localEntity.y;
          this.pushCircleOutOfRect(
            localEntity,
            radius,
            0,
            0,
            car.width * 0.5 - 2,
            car.height * 0.5 - 2
          );
          if (localEntity.x !== prevLx || localEntity.y !== prevLy) {
            const wCos = Math.cos(car.angle);
            const wSin = Math.sin(car.angle);
            entity.x = car.x + localEntity.x * wCos - localEntity.y * wSin;
            entity.y = car.y + localEntity.x * wSin + localEntity.y * wCos;
          }
        }
      }
    }

    if (this.isDlc1CabinInteriorPhase()) {
      const scaffold = this.getActiveDlc1Scaffold();
      if (scaffold) {
        // Intact/damaged barriers block zombies & players at the wall gap
        for (const b of scaffold.cabinBarriers) {
          if (b.state === 'broken') continue;
          const hw = b.side === 'top' || b.side === 'bottom' ? 28 : 10;
          const hh = b.side === 'top' || b.side === 'bottom' ? 10 : 28;
          this.pushCircleOutOfRect(entity, radius, b.x, b.y, hw, hh);
        }
        // Indoor furniture solids (table_cake, snow_tv, fireplace)
        const tableProp = scaffold.decorProps.find((d) => d.kind === 'table_cake');
        if (tableProp) {
          this.pushCircleOutOfRect(entity, radius, tableProp.x, tableProp.y, 26, 13);
        }
        const tvProp = scaffold.decorProps.find((d) => d.kind === 'snow_tv');
        if (tvProp) {
          this.pushCircleOutOfRect(entity, radius, tvProp.x, tvProp.y, 15, 9);
        }
        const hearth = scaffold.cabinLights.find((l) => l.kind === 'fireplace');
        if (hearth) {
          this.pushCircleOutOfRect(entity, radius, hearth.x, hearth.y - 6, 22, 10);
        }
      }
    }

    // Troncos caídos e fachada da cabana bloqueiam jogadores e mobs
    for (const obs of this.obstacles) {
      if (obs.kind !== 'fallen_trunk' && obs.kind !== 'dlc_cabin_wall') continue;
      this.pushCircleOutOfRect(entity, radius, obs.x, obs.y, obs.halfW ?? 72, obs.halfH ?? 12);
    }

    if (includeObstacles) {
      for (const wp of this.editorWoodpiles) {
        const woodR = 18;
        dx = entity.x - wp.x;
        dy = entity.y - wp.y;
        d2 = dx * dx + dy * dy;
        const minW = woodR + radius;
        if (d2 < minW * minW && d2 > 0.001) {
          const d = Math.sqrt(d2);
          entity.x = wp.x + (dx / d) * minW;
          entity.y = wp.y + (dy / d) * minW;
        }
      }

      for (const obs of this.obstacles) {
        if (obs.kind === 'fallen_trunk' || obs.kind === 'dlc_cabin_wall') continue;
        if (obs.kind === 'camp_van' || obs.kind === 'camp_table' || obs.kind === 'dlc3_car') {
          this.pushCircleOutOfRect(
            entity,
            radius,
            obs.x,
            obs.y,
            obs.halfW ?? obs.radius,
            obs.halfH ?? 12
          );
          continue;
        }
        dx = entity.x - obs.x;
        dy = entity.y - obs.y;
        d2 = dx * dx + dy * dy;
        const minD = obs.radius + radius;
        if (d2 < minD * minD && d2 > 0.001) {
          const d = Math.sqrt(d2);
          entity.x = obs.x + (dx / d) * minD;
          entity.y = obs.y + (dy / d) * minD;
        }
      }
    }
  }

  private spawnHitSparks(x: number, y: number, color: string) {
    this.emitLanFx('hit_spark', x, y, { color });
    for (let i = 0; i < 5; i++) {
      this.particles.push({
        x,
        y,
        z: 6,
        vx: (Math.random() - 0.5) * 120,
        vy: (Math.random() - 0.5) * 120,
        vz: 28 + Math.random() * 40,
        color,
        size: 2,
        life: 0.25 + Math.random() * 0.15,
        maxLife: 0.4,
        kind: 'spark',
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string) {
    this.emitLanFx('floating_text', x, y, { text, color });
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 1.0,
      maxLife: 1.0,
    });
  }

  private updateLightPulses(dt: number) {
    const active: LightPulse[] = [];
    for (const pu of this.lightPulses) {
      pu.life -= dt;
      if (pu.life <= 0) continue;
      const t = 1 - pu.life / pu.maxLife;
      pu.radius = 24 + (pu.maxRadius - 24) * Math.min(1, t * 2.2);
      active.push(pu);
    }
    this.lightPulses = active;
  }

  private spawnPlayerDeathBones(p: Player) {
    this.emitLanFx('death_bones', p.x, p.y);
    const pieces: Array<{ kind: BonePieceKind; minSpd: number; maxSpd: number; vz: number }> = [
      { kind: 'skull', minSpd: 65, maxSpd: 120, vz: 95 },
      { kind: 'thorax', minSpd: 45, maxSpd: 90, vz: 75 },
      { kind: 'arm', minSpd: 85, maxSpd: 155, vz: 85 },
      { kind: 'arm', minSpd: 85, maxSpd: 155, vz: 85 },
      { kind: 'leg', minSpd: 70, maxSpd: 140, vz: 80 },
      { kind: 'leg', minSpd: 70, maxSpd: 140, vz: 80 },
      { kind: 'splinter', minSpd: 100, maxSpd: 185, vz: 105 },
      { kind: 'splinter', minSpd: 100, maxSpd: 185, vz: 105 },
      { kind: 'splinter', minSpd: 100, maxSpd: 185, vz: 105 },
      { kind: 'splinter', minSpd: 100, maxSpd: 185, vz: 105 },
      { kind: 'splinter', minSpd: 100, maxSpd: 185, vz: 105 },
    ];

    const baseAng = Math.random() * Math.PI * 2;
    pieces.forEach((spec, idx) => {
      const ang = baseAng + (idx / pieces.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const spd = spec.minSpd + Math.random() * (spec.maxSpd - spec.minSpd);
      this.boneDebris.push({
        x: p.x + Math.cos(ang) * 4,
        y: p.y - 6 + Math.sin(ang) * 4,
        z: 6 + Math.random() * 6,
        vx: Math.cos(ang) * spd + p.knockVx * 0.35,
        vy: Math.sin(ang) * spd + p.knockVy * 0.35,
        vz: spec.vz + Math.random() * 28,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        kind: spec.kind,
        life: 32,
        maxLife: 32,
      });
    });
  }

  private updateBoneDebris(dt: number) {
    const alive: BoneDebris[] = [];
    for (const b of this.boneDebris) {
      b.life -= dt;
      if (b.life <= 0) continue;
      b.x = Math.max(24, Math.min(this.width - 24, b.x + b.vx * dt));
      b.y = Math.max(28, Math.min(this.height - 24, b.y + b.vy * dt));
      b.rot += b.vrot * dt;

      if (b.z > 0 || b.vz > 0) {
        b.z += b.vz * dt;
        b.vz -= 260 * dt;
        if (b.z <= 0) {
          b.z = 0;
          if (Math.abs(b.vz) > 34) {
            b.vz = -b.vz * 0.32;
          } else {
            b.vz = 0;
          }
        }
      } else {
        // Smooth ground sliding friction
        b.vx *= Math.pow(0.035, dt);
        b.vy *= Math.pow(0.035, dt);
        b.vrot *= Math.pow(0.02, dt);
      }

      alive.push(b);
    }
    this.boneDebris = alive;
  }

  private updateParticles(dt: number) {
    const alive: Particle[] = [];
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.vz -= 130 * dt;
      if (p.z === 0) {
        p.vx *= 0.6;
        p.vy *= 0.6;
      }
      alive.push(p);
    }
    this.particles = alive;
  }

  private updateFloatingTexts(dt: number) {
    const alive: FloatingText[] = [];
    for (const ft of this.floatingTexts) {
      ft.life -= dt;
      if (ft.life <= 0) continue;
      ft.y -= 18 * dt;
      alive.push(ft);
    }
    this.floatingTexts = alive;
  }

  public render(ctx: CanvasRenderingContext2D) {
    ctx.imageSmoothingEnabled = false;
    ctx.save();

    if (
      this.status !== 'TITLE' &&
      this.status !== 'EDITOR' &&
      !this.isStandaloneCutscenePlayback &&
      this.isDlc1Active() &&
      this.getActiveDlc1Phase() === 'epilogue'
    ) {
      const { width: fViewW, height: fViewH } = this.getActiveViewportSize();
      if (this.dlc1EpilogueBlackoutTimer < 3.0 || !this.dlc1FinaleDirector) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, fViewW, fViewH);
        ctx.restore();
        return;
      }
      this.dlc1FinaleDirector.render(ctx, fViewW, fViewH);
      if (this.dlc1EpilogueBlackoutTimer < 4.0) {
        const blackAlpha = Math.max(0, Math.min(1, 1 - (this.dlc1EpilogueBlackoutTimer - 3.0)));
        if (blackAlpha > 0.005) {
          ctx.fillStyle = `rgba(0, 0, 0, ${blackAlpha.toFixed(3)})`;
          ctx.fillRect(0, 0, fViewW, fViewH);
        }
      }
      ctx.restore();
      return;
    }

    if (
      this.status !== 'TITLE' &&
      this.status !== 'EDITOR' &&
      this.dlc1FinaleDirector &&
      this.isStandaloneCutscenePlayback
    ) {
      const { width: fViewW, height: fViewH } = this.getActiveViewportSize();
      this.dlc1FinaleDirector.render(ctx, fViewW, fViewH);
      ctx.restore();
      return;
    }

    if (this.status !== 'TITLE' && this.status !== 'EDITOR' && this.dlc2CutsceneDirector) {
      const { width: d2W, height: d2H } = this.getActiveViewportSize();
      this.dlc2CutsceneDirector.render(ctx, d2W, d2H);
      ctx.restore();
      return;
    }

    if (this.status !== 'TITLE' && this.status !== 'EDITOR' && this.dlc3CutsceneDirector) {
      const { width: d3W, height: d3H } = this.getActiveViewportSize();
      this.dlc3CutsceneDirector.render(ctx, d3W, d3H);
      ctx.restore();
      return;
    }

    if (this.settings.screenShake && this.screenShake > 0.1) {
      const sx = Math.round((Math.random() - 0.5) * this.screenShake);
      const sy = Math.round((Math.random() - 0.5) * this.screenShake);
      ctx.translate(sx, sy);
    }

    const isBattle =
      this.activeMatchMode === 'battle' &&
      this.status !== 'EDITOR' &&
      this.status !== 'TITLE';
    const isEditorExpandedCamera =
      this.status === 'EDITOR' && (this.width > ARENA_WIDTH || this.height > ARENA_HEIGHT);
    const useWorldCamera = isBattle || isEditorExpandedCamera || this.isDlc3Active();
    const { width: viewW, height: viewH } = this.getActiveViewportSize();
    const camX = useWorldCamera ? Math.round(this.cameraX) : 0;
    const camY = useWorldCamera ? Math.round(this.cameraY) : 0;

    ctx.save();
    if (isBattle && (viewW !== ARENA_WIDTH || viewH !== ARENA_HEIGHT)) {
      ctx.scale(ARENA_WIDTH / viewW, ARENA_HEIGHT / viewH);
    }
    if (
      this.activeCutscene &&
      (Math.abs(this.cutsceneCameraZoom - 1) > 0.002 ||
        this.cutsceneFocusX !== null ||
        this.cutsceneFocusY !== null)
    ) {
      const targetScreenX = (this.cutsceneFocusX ?? viewW / 2 + camX) - camX;
      const targetScreenY = (this.cutsceneFocusY ?? viewH / 2 + camY) - camY;
      ctx.translate(viewW / 2, viewH / 2);
      ctx.scale(this.cutsceneCameraZoom, this.cutsceneCameraZoom);
      ctx.translate(-targetScreenX, -targetScreenY);
    } else if (
      this.isDlc3Active() &&
      this.dlc3State &&
      this.dlc3State.breathSeconds <= 10 &&
      this.status === 'PLAYING'
    ) {
      const focusP = this.players.find((pl) => pl.alive && !pl.eliminated) ?? this.players[0];
      if (focusP) {
        const panicZoom = 1 + 0.045 + Math.sin(this.time * 7.5) * 0.035;
        const px = focusP.x - camX;
        const py = focusP.y - camY;
        ctx.translate(px, py);
        ctx.scale(panicZoom, panicZoom);
        ctx.translate(-px, -py);
      }
    }

    const isCityGround =
      this.status === 'EDITOR'
        ? this.editorScenario === 'city'
        : this.isCityScenario() || this.isBattleCityScenario();

    if (this.isDlc3Active() && this.dlc3GroundChunks.length > 0 && useWorldCamera) {
      const startChunk = Math.max(0, Math.floor(camX / this.dlc3ChunkWidth));
      const endChunk = Math.min(
        this.dlc3GroundChunks.length - 1,
        Math.floor((camX + viewW) / this.dlc3ChunkWidth)
      );
      for (let ci = startChunk; ci <= endChunk; ci++) {
        const chunk = this.dlc3GroundChunks[ci];
        const chunkWorldX = ci * this.dlc3ChunkWidth;
        const srcX = Math.max(0, camX - chunkWorldX);
        const dstX = Math.max(0, chunkWorldX - camX);
        const copyW = Math.min(chunk.width - srcX, viewW - dstX);
        if (copyW <= 0) continue;
        ctx.drawImage(chunk, srcX, camY, copyW, viewH, dstX, 0, copyW, viewH);
      }
    } else if (this.groundCanvas) {
      if (useWorldCamera) {
        ctx.drawImage(
          this.groundCanvas,
          camX,
          camY,
          viewW,
          viewH,
          0,
          0,
          viewW,
          viewH
        );
      } else {
        ctx.drawImage(this.groundCanvas, 0, 0);
      }
    }

    ctx.save();
    if (useWorldCamera) {
      ctx.translate(-camX, -camY);
    }

    if (!isCityGround) {
      for (let si = 0; si < this.citySnowPatches.length; si++) {
        drawCitySnowPatch(ctx, this.citySnowPatches[si], this.mapSeed || 303, si);
      }
      for (const b of this.cityBones) {
        drawCityBoneDecal(ctx, b.x, b.y, b.variant, b.angle ?? 0);
      }
    }

    if (this.status === 'PLAYING' && this.fireFuel > 0 && this.editorZombieSpawns.length > 0) {
      ctx.save();
      const pulse = 0.28 + Math.sin(this.time * 4) * 0.08;
      ctx.strokeStyle = `rgba(170, 58, 72, ${pulse})`;
      ctx.lineWidth = 2.5;
      for (const zs of this.editorZombieSpawns) {
        ctx.beginPath();
        ctx.arc(Math.round(zs.x), Math.round(zs.y), 16, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const item of this.items) {
      drawDropItem(ctx, item, this.time);
    }

    for (const gw of this.groundWeapons) {
      drawGroundWeapon(ctx, gw.weaponId, gw.x, gw.y, this.time, gw.bobPhase, gw.angle ?? 0);
    }

    for (const hazard of this.groundFireHazards) {
      drawGroundFireHazard(ctx, hazard, this.time);
    }

    for (const dyn of this.thrownDynamites) {
      drawThrownDynamite(ctx, dyn, this.time);
    }

    for (const bone of this.boneDebris) {
      drawBoneDebris(ctx, bone);
    }

    if (this.status === 'EDITOR') {
      for (const it of this.editorItems) {
        drawDropItem(
          ctx,
          { id: 999, x: it.x, y: it.y, kind: it.kind, bobPhase: 0, life: 99 },
          this.time
        );
      }
      for (const wd of this.editorWeaponDrops) {
        drawGroundWeapon(ctx, wd.weaponId, wd.x, wd.y, this.time, 0, wd.angle ?? 0);
      }
    }

    const cx = this.editorCampfire.x;
    const cy = this.editorCampfire.y;
    const isCoop = this.isCoopSession();
    const isRedFlame =
      !this.controlsPreviewActive &&
      this.isGraveyardEscalationActive() &&
      this.graveyardStarsEarned >= 7 &&
      this.status !== 'EDITOR' &&
      this.status !== 'TITLE';
    const isBlueFlame =
      !this.controlsPreviewActive &&
      !isRedFlame &&
      this.blueFlameTimer > 0 &&
      this.status !== 'EDITOR' &&
      this.status !== 'TITLE';

    type DrawEntry = { y: number; draw: () => void };
    const drawList: DrawEntry[] = [];

    const isCity =
      this.status === 'EDITOR' || this.status === 'TITLE'
        ? this.editorScenario === 'city'
        : this.isCityScenario();
    const useLampPost =
      this.status === 'EDITOR' || this.status === 'TITLE'
        ? this.editorLightSourceKind === 'lamp_post'
        : this.activeMatchMode === 'graveyard' ||
          (this.activeMatchMode === 'battle' && this.battleScenario === 'graveyard') ||
          (this.activeMatchMode === 'custom' && this.activeSandboxRules.lightSourceKind === 'lamp_post');

    if (this.cityStatues.length > 0) {
      for (const st of this.cityStatues) {
        drawList.push({
          y: st.y,
          draw: () => drawCityStatue(ctx, st, this.time, isBlueFlame, isRedFlame),
        });
      }
    }
    if (isBattle) {
      for (const bf of this.battleCampfires) {
        drawList.push({
          y: bf.y,
          draw: () => {
            if (useLampPost) {
              drawLampPost(
                ctx,
                bf.x,
                bf.y,
                bf.lit ? bf.fuel : 0,
                this.time,
                false,
                bf.bounceTimer ?? 0,
                false
              );
            } else {
              drawCampfire(
                ctx,
                bf.x,
                bf.y,
                bf.lit ? bf.fuel : 0,
                this.time,
                false,
                bf.bounceTimer ?? 0,
                false
              );
            }
          },
        });
      }
    } else {
      if (this.dlc1Statues.length > 0) {
        for (const st of this.dlc1Statues) {
          drawList.push({
            y: st.y,
            draw: () => drawDlc1Statue(ctx, st, this.time),
          });
        }
      }
      if (this.dlc1CabinExterior) {
        const cab = this.dlc1CabinExterior;
        drawList.push({
          y: cab.y,
          draw: () => drawDlc1CabinExterior(ctx, cab, this.time),
        });
      }
      for (const cab of this.customDlcCabins) {
        drawList.push({
          y: cab.y,
          draw: () => drawDlc1CabinExterior(ctx, cab, this.time),
        });
      }
      if (this.isDlc2Active() && this.dlc2State) {
        const d2 = this.dlc2State;
        for (const h of d2.christmasHouses) {
          drawList.push({
            y: h.roofOnly ? this.height + 40 : h.y,
            draw: () => drawDlc2ChristmasHouse(ctx, h, this.time),
          });
        }
        for (const pump of d2.gasPumps) {
          drawList.push({
            y: pump.y,
            draw: () => drawDlc2GasPump(ctx, pump, this.time),
          });
        }
        if (d2.roadsideStatue) {
          const rStat = d2.roadsideStatue;
          drawList.push({
            y: rStat.y,
            draw: () => drawDlc2RoadsideStatue(ctx, rStat, this.time),
          });
        }
        if (d2.exitArchway) {
          const arch = d2.exitArchway;
          drawList.push({
            y: arch.y + 12,
            draw: () => drawDlc2ExitArchway(ctx, arch.x, arch.y, this.dawnFactor),
          });
        }
        drawList.push({
          y: d2.carY,
          draw: () => {
            drawDlc2ImpalaParked(
              ctx,
              d2.carX,
              d2.carY,
              d2.carAngle,
              d2.carDamageTier,
              d2.headlightsOn,
              d2.battery / Math.max(1, d2.maxBattery),
              d2.carHitFlash,
              d2.headlightFlickerTimer,
              this.time,
              0
            );
            if (d2.readyToBoard) {
              const bob = Math.round(Math.sin(this.time * 7) * 3);
              const bx = Math.round(d2.carX);
              const by = Math.round(d2.carY - 28 + bob);
              ctx.save();
              ctx.fillStyle = '#090b10';
              ctx.beginPath();
              ctx.moveTo(bx - 7, by - 8);
              ctx.lineTo(bx + 7, by - 8);
              ctx.lineTo(bx, by + 1);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = '#9ef0b6';
              ctx.beginPath();
              ctx.moveTo(bx - 5, by - 7);
              ctx.lineTo(bx + 5, by - 7);
              ctx.lineTo(bx, by - 1);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
          },
        });
      }
      if (this.isDlc3Active() && this.dlc3State) {
        const d3 = this.dlc3State;
        const focusP = this.players.find((pl) => pl.alive && !pl.eliminated) ?? this.players[0];
        const nearLootCar = focusP ? this.getNearestLootableDlc3Car(focusP) : null;
        for (const lamp of d3.streetLamps) {
          if (lamp.x < camX - 64 || lamp.x > camX + viewW + 64) continue;
          drawList.push({
            y: lamp.y,
            draw: () => drawDlc3StreetLamp(ctx, lamp, this.time),
          });
        }
        if (d3.borderSignX >= camX - 80 && d3.borderSignX <= camX + viewW + 80) {
          drawList.push({
            y: 118,
            draw: () => drawDlc3BorderSign(ctx, d3.borderSignX, 118),
          });
        }
        for (const car of d3.cars) {
          if (car.x < camX - 90 || car.x > camX + viewW + 90) continue;
          const showPrompt = Boolean(nearLootCar && nearLootCar.id === car.id);
          drawList.push({
            y: car.state === 'wrecked' ? car.y - 40 : car.y,
            draw: () => drawDlc3TrafficCar(ctx, car, this.time, showPrompt),
          });
        }
        if (focusP && focusP.alive && !focusP.eliminated && this.status === 'PLAYING') {
          drawList.push({
            y: focusP.y - 25,
            draw: () =>
              drawDlc3BreathRing(
                ctx,
                focusP.x,
                focusP.y,
                d3.breathSeconds,
                d3.maxBreathSeconds,
                this.time
              ),
          });
        }
      }
      if (this.isDlc1CabinInteriorPhase()) {
        const scaffold = this.getActiveDlc1Scaffold();
        if (scaffold) {
          const showIntroClues =
            this.getActiveDlc1Phase() === 'act2_cabin' &&
            (this.dlcRuntime?.phaseTimer ?? 0) < 16;
          const livingPlayers = this.players.filter((pl) => pl.alive && !pl.downed && !pl.eliminated);
          const nearBarrierIds = new Set<string>();
          for (const b of scaffold.cabinBarriers) {
            if (livingPlayers.some((pl) => Math.hypot(pl.x - b.x, pl.y - b.y) <= 56)) {
              nearBarrierIds.add(b.id);
            }
          }
          drawList.push({
            y: -50,
            draw: () =>
              drawDlc1CabinInteriorWallsAndBarriers(
                ctx,
                scaffold,
                this.time,
                showIntroClues,
                nearBarrierIds
              ),
          });
          for (const light of scaffold.cabinLights) {
            drawList.push({
              y: light.y,
              draw: () => drawDlc1CabinLightNode(ctx, light, this.time, false, false),
            });
          }
          for (const prop of scaffold.decorProps) {
            if (prop.kind === 'table_cake' || prop.kind === 'snow_tv') {
              const kind = prop.kind;
              const tvNearPlayer =
                kind === 'snow_tv' &&
                livingPlayers.some((pl) => Math.hypot(pl.x - prop.x, pl.y - prop.y) <= 58);
              drawList.push({
                y: prop.y,
                draw: () => drawDlc1CabinDecorProp(ctx, kind, prop.x, prop.y, this.time, tvNearPlayer),
              });
            }
          }
        }
      }
      const useStaticPreviewLights =
        this.controlsPreviewActive || this.status === 'EDITOR' || this.status === 'TITLE';
      const sourcesToDraw = this.isDlc1Active() || this.isDlc2Active() || this.isDlc3Active()
        ? []
        : useStaticPreviewLights
        ? this.editorLightSources.length > 0
          ? this.editorLightSources.map((ls) => ({
              x: ls.x,
              y: ls.y,
              kind: ls.kind,
              fuel: MAX_FIRE_FUEL,
              bounceTimer: 0,
            }))
          : !isCity
            ? [
                {
                  x: cx,
                  y: cy,
                  kind: useLampPost ? ('lamp_post' as LightSourceKind) : ('campfire' as LightSourceKind),
                  fuel: MAX_FIRE_FUEL,
                  bounceTimer: 0,
                },
              ]
            : []
        : this.matchLightSources.length > 0
          ? this.matchLightSources.map((ls) => ({
              x: ls.x,
              y: ls.y,
              kind: ls.kind,
              fuel: this.matchLightSources.length === 1 ? this.visualFireFuel : ls.fuel,
              bounceTimer:
                this.matchLightSources.length === 1
                  ? Math.max(ls.bounceTimer, this.fireBounceTimer)
                  : ls.bounceTimer,
            }))
          : !isCity
            ? [
                {
                  x: cx,
                  y: cy,
                  kind: useLampPost ? ('lamp_post' as LightSourceKind) : ('campfire' as LightSourceKind),
                  fuel: this.visualFireFuel,
                  bounceTimer: this.fireBounceTimer,
                },
              ]
            : [];

      for (const ls of sourcesToDraw) {
        drawList.push({
          y: ls.y,
          draw: () =>
            ls.kind === 'lamp_post'
              ? drawLampPost(
                  ctx,
                  ls.x,
                  ls.y,
                  ls.fuel,
                  this.time,
                  isBlueFlame,
                  ls.bounceTimer,
                  isRedFlame
                )
              : drawCampfire(
                  ctx,
                  ls.x,
                  ls.y,
                  ls.fuel,
                  this.time,
                  isBlueFlame,
                  ls.bounceTimer,
                  isRedFlame
                ),
        });
      }
    }

    const woodpilesToDraw =
      this.controlsPreviewActive || this.status === 'EDITOR' || this.status === 'TITLE'
        ? this.editorWoodpiles.map((w) => ({ x: w.x, y: w.y, fuel: 36 }))
        : this.matchWoodpiles;
    for (const wp of woodpilesToDraw) {
      drawList.push({
        y: wp.y,
        draw: () => drawWoodpile(ctx, wp.x, wp.y, wp.fuel),
      });
    }

    for (const obs of this.obstacles) {
      if (
        useWorldCamera &&
        (obs.x < camX - 64 ||
          obs.x > camX + viewW + 64 ||
          obs.y < camY - 64 ||
          obs.y > camY + viewH + 64)
      ) {
        continue;
      }
      drawList.push({
        y: obs.y,
        draw: () => {
          drawObstacle(ctx, obs);
          if (this.status === 'EDITOR' && obs.kind === 'tombstone' && obs.isGraveSpawner) {
            ctx.save();
            ctx.strokeStyle = '#6fe388';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(Math.round(obs.x), Math.round(obs.y + 4), 19, 0, Math.PI * 2);
            ctx.stroke();
            ctx.font = 'bold 9px "Press Start 2P", monospace';
            ctx.fillStyle = '#6fe388';
            ctx.textAlign = 'center';
            const tag =
              obs.allowedKinds && obs.allowedKinds.length > 0
                ? `Z(${obs.allowedKinds.length})`
                : 'Z';
            ctx.fillText(tag, Math.round(obs.x), Math.round(obs.y) - 20);
            ctx.restore();
          }
        },
      });
    }

    if (this.status === 'EDITOR') {
      for (const ps of this.editorPlayerSpawns) {
        drawList.push({
          y: ps.y,
          draw: () => {
            ctx.fillStyle = '#ffaa33';
            ctx.fillRect(Math.round(ps.x) - 10, Math.round(ps.y) - 10, 20, 20);
            ctx.font = 'bold 11px "Press Start 2P", monospace';
            ctx.fillStyle = '#fff';
            ctx.textAlign = 'center';
            ctx.fillText(`P${ps.id}`, Math.round(ps.x), Math.round(ps.y) - 14);
          },
        });
      }
      for (const zs of this.editorZombieSpawns) {
        drawList.push({
          y: zs.y,
          draw: () => {
            ctx.fillStyle = '#e05248';
            ctx.fillRect(Math.round(zs.x) - 12, Math.round(zs.y) - 12, 24, 24);
            ctx.font = 'bold 11px "Press Start 2P", monospace';
            ctx.fillStyle = '#fff';
            ctx.textAlign = 'center';
            const tag =
              zs.allowedKinds && zs.allowedKinds.length > 0
                ? `Z(${zs.allowedKinds.length})`
                : 'Z';
            ctx.fillText(tag, Math.round(zs.x), Math.round(zs.y) - 16);
          },
        });
      }
      for (const g of this.editorGnawers) {
        drawList.push({
          y: g.y,
          draw: () => {
            drawZombie(
              ctx,
              {
                id: 0,
                kind: 'gnawer',
                x: g.x,
                y: g.y,
                vx: 1,
                vy: 0,
                hp: getZombieDefinition('gnawer').hp ?? 3,
                maxHp: getZombieDefinition('gnawer').hp ?? 3,
                speed: 122,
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
                stolenFuel: 24,
                emergeTimer: 0,
                lastHitByPlayerId: null,
              },
              this.time
            );
          },
        });
      }
      for (const pz of this.editorPlacedZombies) {
        drawList.push({
          y: pz.y,
          draw: () => {
            drawZombie(
              ctx,
              {
                id: 0,
                kind: pz.kind,
                x: pz.x,
                y: pz.y,
                vx: 1,
                vy: 0,
                hp: getZombieDefinition(pz.kind).hp ?? 3,
                maxHp: getZombieDefinition(pz.kind).hp ?? 3,
                speed: 60,
                facingAngle: pz.kind === 'brute' ? 0.4 : 0,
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
                stolenFuel: pz.kind === 'gnawer' ? 24 : 0,
                emergeTimer: 0,
                lastHitByPlayerId: null,
              },
              this.time
            );
          },
        });
      }
    }

    if (this.controlsPreviewActive && this.previewPlayer) {
      const pp = this.previewPlayer;
      drawList.push({
        y: pp.y,
        draw: () => drawPlayer(ctx, pp, this.time, false, undefined),
      });
    } else {
      if (
        this.status !== 'TITLE' &&
        this.status !== 'EDITOR' &&
        !(this.isDlc1Active() && this.getActiveDlc1Phase() === 'epilogue')
      ) {
        const activeScaffold = this.isDlc1CabinInteriorPhase() ? this.getActiveDlc1Scaffold() : null;
        const cabecaoActive = this.isExtraCheatActive('cabecao');
        for (const p of this.players) {
          if (this.isDlc2PlayerBoarded(p.id)) continue;
          const carried =
            p.carryingPlayerId !== null
              ? this.players.find((pl) => pl.id === p.carryingPlayerId)?.colorId
              : undefined;
          const channel = activeScaffold?.channelByPlayerId?.[p.id] ?? null;
          drawList.push({
            y: p.y,
            draw: () => {
              if (cabecaoActive) {
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.scale(1.38, 1.38);
                ctx.translate(-p.x, -p.y);
              }
              drawPlayer(ctx, p, this.time, isCoop, carried);
              if (cabecaoActive) {
                ctx.restore();
              }
              if (this.isDlc1Active()) {
                drawPlayerRootVines(ctx, p, this.time);
                if (channel) {
                  drawDlc1ChannelBar(ctx, p, channel);
                }
              }
            },
          });
        }
      }

      const cabecaoZombies = this.isExtraCheatActive('cabecao');
      for (const z of this.zombies) {
        drawList.push({
          y: z.y,
          draw: () => {
            if (cabecaoZombies) {
              ctx.save();
              ctx.translate(z.x, z.y);
              ctx.scale(1.38, 1.38);
              ctx.translate(-z.x, -z.y);
            }
            drawZombie(ctx, z, this.time);
            if (cabecaoZombies) {
              ctx.restore();
            }
          },
        });
      }

      for (const car of this.redImpalas) {
        drawList.push({
          y: car.y,
          draw: () => drawRedImpala(ctx, car, this.time, this.width),
        });
      }
    }

    if (this.status === 'EDITOR') {
      for (const bs of this.editorBarrelSpawns) {
        drawList.push({
          y: bs.y,
          draw: () => {
            const bx = Math.round(bs.x);
            const by = Math.round(bs.y);
            ctx.save();
            ctx.fillStyle = 'rgba(255, 174, 66, 0.22)';
            ctx.fillRect(bx - 16, by - 16, 32, 32);
            ctx.strokeStyle = '#ffae42';
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 3]);
            ctx.strokeRect(bx - 16, by - 16, 32, 32);
            ctx.setLineDash([]);
            drawObstacle(ctx, {
              x: bx,
              y: by,
              radius: 12,
              kind: 'barrel',
              variant: 0,
              hp: 2,
            });
            ctx.font = 'bold 9px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#090b10';
            ctx.fillText('B?', bx + 1, by - 19);
            ctx.fillStyle = '#ffcf70';
            ctx.fillText('B?', bx, by - 20);
            ctx.restore();
          },
        });
      }
      for (const imp of this.editorImpalaSpawns) {
        drawList.push({
          y: imp.y,
          draw: () => {
            ctx.save();
            ctx.fillStyle = 'rgba(220, 48, 38, 0.22)';
            ctx.fillRect(0, Math.round(imp.y - 14), this.width, 28);
            ctx.strokeStyle = 'rgba(255, 107, 87, 0.7)';
            ctx.setLineDash([8, 6]);
            ctx.beginPath();
            ctx.moveTo(0, Math.round(imp.y));
            ctx.lineTo(this.width, Math.round(imp.y));
            ctx.stroke();
            ctx.setLineDash([]);
            drawRedImpala(
              ctx,
              {
                id: 0,
                x: this.width * 0.5,
                y: imp.y,
                dir: 1,
                speed: 134,
                targetSpeed: 134,
                warningTimer: 0,
                hitZombieIds: [],
                hitPlayerIds: [],
              },
              this.time,
              this.width
            );
            ctx.restore();
          },
        });
      }
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const entry of drawList) {
      entry.draw();
    }

    for (const b of this.controlsPreviewActive ? this.previewBullets : this.bullets) {
      drawBullet(ctx, b);
    }
    if (!this.controlsPreviewActive) {
      for (const s of this.acidSpits) {
        drawAcidSpit(ctx, s, this.time);
      }
    }
    for (const p of this.particles) {
      drawParticle(ctx, p);
    }
    drawLightPulses(ctx, this.lightPulses);

    ctx.restore();

    const torchLightR = TORCH_LIGHT_RADIUS + (isBattle ? 10 : 0);
    const localFocusId = this.lanRole === 'client' ? this.lanLocalPlayerId : 1;
    const ownBattleCampfire = isBattle
      ? this.battleCampfires.find((c) => c.playerId === localFocusId) ?? this.battleCampfires[0]
      : undefined;

    const lightPlayers =
      this.controlsPreviewActive && this.previewPlayer
        ? [
            {
              x: this.previewPlayer.x,
              y: this.previewPlayer.y,
              radius: this.previewPlayer.torchActive
                ? TORCH_LIGHT_RADIUS
                : LIT_FIRE_PLAYER_RADIUS,
            },
          ]
        : this.status === 'EDITOR'
        ? [
            ...this.editorLightSources.map((ls) => ({ x: ls.x - camX, y: ls.y - camY, radius: 120 })),
            ...this.editorWoodpiles.map((w) => ({ x: w.x - camX, y: w.y - camY, radius: 68 })),
            ...this.editorPlayerSpawns.map((p) => ({ x: p.x - camX, y: p.y - camY, radius: 72 })),
            ...this.editorZombieSpawns.map((z) => ({ x: z.x - camX, y: z.y - camY, radius: 60 })),
            ...this.editorGnawers.map((g) => ({ x: g.x - camX, y: g.y - camY, radius: 52 })),
            ...this.editorPlacedZombies.map((pz) => ({ x: pz.x - camX, y: pz.y - camY, radius: 52 })),
            ...this.editorBarrelSpawns.map((bs) => ({ x: bs.x - camX, y: bs.y - camY, radius: 52 })),
            ...this.editorDlcStatues.map((st) => ({ x: st.x - camX, y: st.y - camY, radius: 88 })),
            ...this.editorDlcCabins.map((cab) => ({ x: cab.x - camX, y: cab.y - camY, radius: 112 })),
          ]
        : [
            ...this.players
              .filter((p) => p.alive && !this.isDlc2PlayerBoarded(p.id))
              .map((p) => {
                const ownerFuel = isBattle
                  ? (this.battleCampfires.find((bf) => bf.playerId === p.id)?.fuel ?? 0)
                  : this.fireFuel;
                const nearDlc1Barricade =
                  this.isDlc1Active() &&
                  this.isDlc1CabinInteriorPhase() &&
                  Boolean(
                    this.dlcRuntime?.ato23Scaffold?.cabinBarriers?.some(
                      (b) => Math.hypot(p.x - b.x, p.y - b.y) <= 86
                    )
                  );
                const baseR = this.isDlc1Active()
                  ? nearDlc1Barricade
                    ? 64
                    : 32
                  : this.isDlc3Active() || p.colorId === 'jessica'
                    ? 192
                    : this.isDlc2Active()
                      ? p.torchActive
                        ? TORCH_LIGHT_RADIUS * 2
                        : DARK_UNLIT_PLAYER_RADIUS * 2
                      : p.torchActive
                        ? torchLightR
                        : ownerFuel <= 0
                          ? DARK_UNLIT_PLAYER_RADIUS
                          : LIT_FIRE_PLAYER_RADIUS;
                return {
                  x: p.x - camX,
                  y: p.y - camY,
                  radius: Math.max(16, baseR) * (this.isExtraCheatActive('vagalume') ? 2 : 1),
                };
              }),
            ...this.zombies
              .filter((z) => z.kind === 'spitter' && (z.specialTimer ?? 0) > 0 && z.emergeTimer <= 0)
              .map((z) => ({ x: z.x - camX, y: z.y - 10 - camY, radius: 28 })),
            ...this.acidSpits.map((s) => ({ x: s.x - camX, y: s.y - camY, radius: 18 })),
            ...this.bullets
              .filter((b) => b.isFlare || b.weaponId === 'flaregun')
              .map((b) => ({ x: b.x - camX, y: b.y - camY, radius: 28 })),
            ...this.groundFireHazards.map((h) => ({
              x: h.x - camX,
              y: h.y - camY,
              radius: 60 * ARENA_RENDER_SCALE + Math.sin(this.time * 16 + h.id) * 4,
            })),
            ...this.thrownDynamites.map((d) => ({
              x: d.x - camX,
              y: d.y - camY,
              radius: 26 + Math.sin(this.time * 24 + d.id) * 3,
            })),
            ...this.redImpalas
              .filter((c) => c.warningTimer <= 0)
              .map((c) => ({ x: c.x + c.dir * 52 - camX, y: c.y - camY, radius: 74 })),
          ];

    const useEditorLightsPreview =
      this.controlsPreviewActive || this.status === 'EDITOR' || this.status === 'TITLE';
    const editorCamShiftX = this.status === 'EDITOR' ? camX : 0;
    const editorCamShiftY = this.status === 'EDITOR' ? camY : 0;
    const renderLightSources = isBattle || this.isDlc1Active() || this.isDlc2Active() || this.isDlc3Active()
      ? []
      : useEditorLightsPreview
        ? this.editorLightSources.length > 0
          ? this.editorLightSources.map((ls) => ({
              x: ls.x - editorCamShiftX,
              y: ls.y - editorCamShiftY,
              fuel: MAX_FIRE_FUEL,
            }))
          : !isCity
            ? [{ x: cx - editorCamShiftX, y: cy - editorCamShiftY, fuel: MAX_FIRE_FUEL }]
            : []
        : this.matchLightSources.length > 0
          ? this.matchLightSources.map((ls) => ({
              x: ls.x,
              y: ls.y,
              fuel: this.matchLightSources.length === 1 ? this.visualFireFuel : ls.fuel,
            }))
          : !isCity
            ? [{ x: cx, y: cy, fuel: this.fireFuel }]
            : [];

    const primaryLight = renderLightSources[0];
    const activeFuel = this.isDlc1Active()
      ? 48
      : this.isDlc2Active() || this.isDlc3Active()
        ? 0
        : useEditorLightsPreview
          ? MAX_FIRE_FUEL
          : isBattle
            ? (ownBattleCampfire?.lit ? ownBattleCampfire.fuel : 0)
            : (primaryLight ? primaryLight.fuel : this.fireFuel);
    const activeStage = getFireStage(activeFuel);

    const nowLightMs = performance.now();
    const rawLightDt =
      this.lastLightAnimMs === null
        ? 0
        : Math.min(0.05, Math.max(0, (nowLightMs - this.lastLightAnimMs) / 1000));
    this.lastLightAnimMs = nowLightMs;
    const lightAnimDt = this.status === 'PAUSED' ? 0 : rawLightDt;

    const stormRadiusScale = 1 - 0.58 * this.snowstormIntensity;
    const stormIntensityScale = 1 - 0.38 * this.snowstormIntensity;

    const primaryLightRadius = isBattle
      ? 0
      : primaryLight
        ? this.resolveAnimatedLightRadius(
            'primary',
            activeStage.radius,
            lightAnimDt,
            activeStage.id
          )
        : 0;

    const multiExtraFires: Array<{ x: number; y: number; radius: number; intensity?: number }> = [];
    if (!isBattle && renderLightSources.length > 1) {
      renderLightSources.slice(1).forEach((s, idx) => {
        const stg = getFireStage(s.fuel);
        const targetR = s.fuel > 0 ? Math.max(48, stg.radius * stormRadiusScale) : 0;
        const animR = this.resolveAnimatedLightRadius(
          `multi_${idx}`,
          targetR,
          lightAnimDt,
          s.fuel > 0 ? stg.id : 'out'
        );
        if (animR > 1) {
          multiExtraFires.push({
            x: s.x,
            y: s.y,
            radius: animR,
            intensity:
              s.fuel > 0
                ? stormIntensityScale
                : Math.max(0.08, Math.min(0.65, animR / 80) * stormIntensityScale),
          });
        }
      });
    }

    const battleExtraFires: Array<{ x: number; y: number; radius: number; intensity?: number }> = [];
    if (isBattle) {
      for (const bf of this.battleCampfires) {
        const active = bf.lit && bf.fuel > 0;
        const stg = getFireStage(bf.fuel);
        const targetR = active ? Math.max(48, stg.radius * stormRadiusScale) : 0;
        const animR = this.resolveAnimatedLightRadius(
          `battle_${bf.playerId}`,
          targetR,
          lightAnimDt,
          active ? stg.id : 'out'
        );
        if (animR > 1) {
          battleExtraFires.push({
            x: bf.x - camX,
            y: bf.y - camY,
            radius: animR,
            intensity: active
              ? stormIntensityScale
              : Math.max(0.08, Math.min(0.65, animR / 80) * stormIntensityScale),
          });
        }
      }
    }

    const cityExtraFires: Array<{ x: number; y: number; radius: number; intensity?: number }> = [];
    if (this.cityStatues.length > 0) {
      for (const st of this.cityStatues) {
        if (st.destroyed) continue;
        const isLit = st.lit || this.status === 'EDITOR';
        const ratio = Math.max(0, Math.min(1, (st.lightFuel ?? 100) / 100));
        const targetR = !isLit
          ? 0
          : this.status === 'EDITOR'
            ? 240
            : this.status === 'TITLE'
              ? 260
              : Math.max(48, (115 + ratio * 225) * stormRadiusScale);
        const key = `city_${st.id}`;
        if (!isLit && !this.lightRadiusAnim.has(key)) continue;
        const animR =
          this.status === 'EDITOR' || this.status === 'TITLE'
            ? targetR
            : this.resolveAnimatedLightRadius(key, targetR, lightAnimDt, isLit ? 'lit' : 'out');
        if (animR > 1) {
          cityExtraFires.push({
            x: st.x - camX,
            y: st.y - camY,
            radius: animR,
            intensity:
              this.status === 'EDITOR' || this.status === 'TITLE'
                ? 1
                : isLit
                  ? (0.56 + ratio * 0.44) * stormIntensityScale
                  : Math.max(0.08, Math.min(0.65, animR / 115) * stormIntensityScale),
          });
        }
      }
    }

    const zombieLights =
      this.status !== 'EDITOR' && this.status !== 'TITLE'
        ? this.zombies
            .filter((z) => z.isGreenGlowing || z.isRed)
            .map((z) => ({
              x: z.x - camX,
              y: z.y - camY,
              radius: z.isGreenGlowing ? (z.kind === 'brute' ? 54 : 42) : 24,
              tint: (z.isGreenGlowing ? 'green' : 'red') as 'green' | 'red',
            }))
        : [];

    const shiftedPulses = isBattle
      ? this.lightPulses.map((pu) => ({ ...pu, x: pu.x - camX, y: pu.y - camY }))
      : this.lightPulses;

    const dlc1ExtraFires: Array<{ x: number; y: number; radius: number; intensity?: number }> = [];
    if (this.dlc1Statues.length > 0) {
      for (const st of this.dlc1Statues) {
        dlc1ExtraFires.push({
          x: st.x - camX,
          y: st.y - camY,
          radius: Math.round((st.lightRadius + 24) * 1.1),
          intensity: 0.78,
        });
      }
    }
    if (this.isDlc1Active()) {
      if (this.dlc1CabinExterior) {
        const cab = this.dlc1CabinExterior;
        if (cab.doorState === 'open' || cab.doorState === 'opening') {
          dlc1ExtraFires.push({
            x: cab.doorX - camX,
            y: cab.doorY - camY,
            radius: 145,
            intensity: 0.98,
          });
        }
        if (cab.overgrown) {
          const winX = cab.x - cab.wallHalfW + 21;
          const winY = cab.side === 'bottom' ? cab.y - cab.wallHalfH - 5 : cab.y + cab.wallHalfH - 9;
          dlc1ExtraFires.push({
            x: winX - camX,
            y: winY - camY,
            radius: 128,
            intensity: 0.92,
          });
        }
      }
      if (this.isDlc1CabinInteriorPhase()) {
        const scaffold = this.getActiveDlc1Scaffold();
        if (scaffold) {
          for (const light of scaffold.cabinLights) {
            if (light.lit && light.intensity > 0.02) {
              dlc1ExtraFires.push({
                x: light.x - camX,
                y: light.y - camY,
                radius: 44 + light.intensity * 196,
                intensity: 0.25 + light.intensity * 0.72,
              });
            }
          }
          const cakeProp = scaffold.decorProps.find((d) => d.kind === 'table_cake');
          if (cakeProp) {
            dlc1ExtraFires.push({
              x: cakeProp.x - camX,
              y: cakeProp.y - camY,
              radius: 276,
              intensity: 1.06,
            });
          }
          const tvProp = scaffold.decorProps.find((d) => d.kind === 'snow_tv');
          if (tvProp) {
            const tvNearPlayer = this.players.some(
              (pl) =>
                pl.alive &&
                !pl.downed &&
                !pl.eliminated &&
                Math.hypot(pl.x - tvProp.x, pl.y - tvProp.y) <= 58
            );
            dlc1ExtraFires.push({
              x: tvProp.x - camX,
              y: tvProp.y - camY,
              radius: tvNearPlayer ? 74 : 34,
              intensity: tvNearPlayer ? 0.46 : 0.14,
            });
          }
        }
      }
    }

    const dlc2ExtraFires: Array<{ x: number; y: number; radius: number; intensity?: number }> = [];
    const dlc2Cones: Array<{
      x: number;
      y: number;
      angle: number;
      halfFovRad: number;
      rangePx: number;
      intensity: number;
    }> = [];
    if (this.isDlc2Active() && this.dlc2State) {
      const d2 = this.dlc2State;
      const batRatio = Math.max(0, Math.min(1, d2.battery / Math.max(1, d2.maxBattery)));
      const flickerOff = d2.headlightFlickerTimer > 0 && Math.sin(this.time * 42) > 0.25;
      dlc2ExtraFires.push({
        x: d2.carX - camX - 6,
        y: d2.carY - camY,
        radius: 74,
        intensity: 0.45,
      });
      for (const h of d2.christmasHouses) {
        if (!h.roofOnly) {
          dlc2ExtraFires.push({
            x: h.x - camX,
            y: h.y - camY - 6,
            radius: 96,
            intensity: 0.54,
          });
        }
      }
      for (const pump of d2.gasPumps) {
        if (pump.variant === 0) {
          dlc2ExtraFires.push({
            x: pump.x - camX,
            y: pump.y - camY - 14,
            radius: 56,
            intensity: 0.34,
          });
        }
      }
      if (d2.roadsideStatue) {
        dlc2ExtraFires.push({
          x: d2.roadsideStatue.x - camX,
          y: d2.roadsideStatue.y - camY - 10,
          radius: 66,
          intensity: 0.4,
        });
      }
      if (d2.headlightsOn && batRatio > 0 && !flickerOff) {
        dlc2Cones.push({
          x: d2.carX - camX + 34,
          y: d2.carY - camY,
          angle: d2.carAngle,
          halfFovRad: ((20 + batRatio * 24) * Math.PI) / 180,
          rangePx: 120 + batRatio * 235,
          intensity: 0.58 + batRatio * 0.42,
        });
      }
    }

    const dlc3ExtraFires: Array<{ x: number; y: number; radius: number; intensity?: number }> = [];
    const dlc3Cones: Array<{
      x: number;
      y: number;
      angle: number;
      halfFovRad: number;
      rangePx: number;
      intensity: number;
    }> = [];
    if (this.isDlc3Active() && this.dlc3State) {
      const d3 = this.dlc3State;
      const batRatio = Math.max(0, Math.min(1, d3.battery / Math.max(1, d3.maxBattery)));
      for (const lamp of d3.streetLamps) {
        if (lamp.x < camX - 160 || lamp.x > camX + viewW + 160) continue;
        const flickerOn = lamp.lit && Math.sin(this.time * 13 + lamp.flickerSeed) > -0.55;
        if (flickerOn) {
          dlc3ExtraFires.push({
            x: lamp.x - camX + 6,
            y: lamp.y - camY - 22,
            radius: 112,
            intensity: 0.62,
          });
        }
      }
      for (const car of d3.cars) {
        if (car.x < camX - 140 || car.x > camX + viewW + 140) continue;
        if (car.state === 'burning') {
          dlc3ExtraFires.push({
            x: car.x - camX,
            y: car.y - camY - 4,
            radius: 95 + Math.sin(this.time * 22 + car.id) * 6,
            intensity: 0.72,
          });
        } else if (car.alarmActiveTimer > 0 && Math.sin(this.time * 26) > 0) {
          dlc3ExtraFires.push({
            x: car.x - camX,
            y: car.y - camY,
            radius: 52,
            intensity: 0.35,
          });
        }
      }
      for (const p of this.players) {
        if (!p.alive || p.eliminated) continue;
        if (batRatio > 0) {
          dlc3Cones.push({
            x: p.x - camX,
            y: p.y - camY - 10,
            angle: p.aimAngle,
            halfFovRad: ((22 + batRatio * 11) * Math.PI) / 180,
            rangePx: 145 + batRatio * 150,
            intensity: 0.58 + batRatio * 0.42,
          });
        } else {
          // Emergency weak light when flashlight battery hits 0%
          dlc3Cones.push({
            x: p.x - camX,
            y: p.y - camY - 10,
            angle: p.aimAngle,
            halfFovRad: (20 * Math.PI) / 180,
            rangePx: 108,
            intensity: 0.42,
          });
        }
      }
    }

    // Lighting for DLC 3 street lamps & Jessica statues placed in the map editor
    const editorOrCustomObs = this.status === 'EDITOR' ? this.editorObstacles : this.obstacles;
    for (const obs of editorOrCustomObs) {
      if (obs.kind !== 'dlc3_lamp' && obs.kind !== 'dlc3_statue') continue;
      if (obs.x < camX - 180 || obs.x > camX + viewW + 180) continue;
      if (obs.kind === 'dlc3_lamp') {
        const flickerOn =
          this.status === 'EDITOR' || Math.sin(this.time * 13 + (obs.variant ?? 0) * 1.37) > -0.55;
        if (flickerOn) {
          dlc3ExtraFires.push({
            x: obs.x - camX + 6,
            y: obs.y - camY - 22,
            radius: 112,
            intensity: 0.62,
          });
        }
      } else {
        dlc3ExtraFires.push({
          x: obs.x - camX,
          y: obs.y - camY - 8,
          radius: 74,
          intensity: 0.45,
        });
        dlc3Cones.push({
          x: obs.x - 52 - camX,
          y: obs.y + 14 - camY,
          angle: Math.atan2(-14, 52),
          halfFovRad: (24 * Math.PI) / 180,
          rangePx: 125,
          intensity: 0.68,
        });
      }
    }

    const tutorialExtraFires: Array<{ x: number; y: number; radius: number; intensity?: number }> = [];
    if (this.tutorialActive && this.tutorialPhase === 'chop' && this.status === 'PLAYING') {
      for (let tIdx = 0; tIdx < this.tutorialTreeRefs.length; tIdx++) {
        const obs = this.tutorialTreeRefs[tIdx];
        if (obs.kind !== 'pine' || !this.obstacles.includes(obs)) continue;
        tutorialExtraFires.push({
          x: obs.x - camX,
          y: obs.y - camY - 12,
          radius: 56 + Math.sin(this.time * 4 + tIdx * 1.4) * 6,
          intensity: 0.52,
        });
      }
      for (const it of this.items) {
        if (it.kind === 'trunk') {
          tutorialExtraFires.push({
            x: it.x - camX,
            y: it.y - camY,
            radius: 44 + Math.sin(this.time * 6) * 5,
            intensity: 0.58,
          });
        }
      }
    }

    this.lightRenderer.render(
      ctx,
      viewW,
      viewH,
      isBattle ? (ownBattleCampfire?.x ?? 480) - camX : (primaryLight?.x ?? cx),
      isBattle ? (ownBattleCampfire?.y ?? 270) - camY : (primaryLight?.y ?? cy),
      lightPlayers,
      primaryLightRadius,
      activeFuel,
      shiftedPulses,
      this.time,
      this.dawnFactor,
      isBlueFlame,
      isBattle
        ? [...battleExtraFires, ...cityExtraFires, ...dlc1ExtraFires]
        : [
            ...multiExtraFires,
            ...cityExtraFires,
            ...dlc1ExtraFires,
            ...dlc2ExtraFires,
            ...dlc3ExtraFires,
            ...tutorialExtraFires,
          ],
      zombieLights,
      isRedFlame,
      [...dlc2Cones, ...dlc3Cones],
      this.isExtraCheatActive('manha'),
      this.isExtraCheatActive('disco')
    );

    if (this.descendingStars.length > 0 && this.status !== 'EDITOR' && this.status !== 'TITLE') {
      for (const ds of this.descendingStars) {
        let sx = ds.startX;
        let sy = ds.startY;
        if (ds.rattleTimer > 0) {
          sx += Math.sin(this.time * 36 + ds.id) * 4;
          sy += Math.cos(this.time * 32 + ds.id) * 2.5;
        } else {
          const t = ds.progress;
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          sx = ds.startX + (ds.targetX - ds.startX) * ease + Math.sin(t * Math.PI) * 26;
          sy = ds.startY + (ds.targetY - ds.startY) * ease;
        }
        drawDescendingStar(
          ctx,
          sx - camX,
          sy - camY,
          this.time,
          ds.starIndex === 6 ? 1.55 : 1.35,
          ds.starIndex === 6
        );
      }
    }

    if (this.snowstormIntensity > 0.01 && this.status !== 'EDITOR' && this.status !== 'TITLE') {
      drawSnowstormOverlay(ctx, viewW, viewH, this.snowstormIntensity, this.time);
    }

    if (
      (this.status === 'TITLE' && this.titleBbCityLocked && this.titleSnowflakes.length > 0) ||
      ((this.isCityScenario() || this.isBattleCityScenario() || this.isExtraCheatActive('nevasca')) &&
        this.status !== 'EDITOR' &&
        this.status !== 'TITLE' &&
        this.cityAmbientSnowflakes.length > 0)
    ) {
      const flakes =
        this.status === 'TITLE' && this.titleBbCityLocked
          ? this.titleSnowflakes
          : this.cityAmbientSnowflakes;
      ctx.save();
      for (const f of flakes) {
        ctx.fillStyle = `rgba(235, 245, 255, ${f.alpha.toFixed(2)})`;
        ctx.fillRect(Math.round(f.x - camX), Math.round(f.y - camY), f.size, f.size);
      }
      ctx.restore();
    }

    if (this.status === 'EDITOR' && this.editorLightSources.length > 0) {
      if (this.editorSandboxRules.gameMode === 'battle') {
        const palette: PlayerColorId[] = ['red', 'blue', 'green', 'gold'];
        this.editorLightSources.forEach((ls, idx) => {
          const lx = Math.round(ls.x - camX);
          const ly = Math.round(ls.y - camY);
          if (lx < -48 || lx > viewW + 48 || ly < -48 || ly > viewH + 48) return;
          const theme = PLAYER_COLORS[palette[idx % palette.length]];
          ctx.save();
          ctx.font = 'bold 8px "Press Start 2P", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#090b10';
          ctx.fillText(`P${idx + 1}`, lx + 1, ly + 23);
          ctx.fillStyle = theme?.uiHex ?? '#ffcf70';
          ctx.fillText(`P${idx + 1}`, lx, ly + 22);
          ctx.restore();
        });
      }
      const primary = this.editorLightSources[0];
      const px = Math.round(primary.x - camX);
      const py = Math.round(primary.y - camY);
      if (px >= -48 && px <= viewW + 48 && py >= -48 && py <= viewH + 48) {
        ctx.save();
        ctx.strokeStyle = '#ffcf70';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(px, py, 32, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (this.status === 'PLAYING' && isBattle) {
      for (const bf of this.battleCampfires) {
        const bx = Math.round(bf.x - camX);
        const by = Math.round(bf.y - camY);
        if (bx < -48 || bx > viewW + 48 || by < -48 || by > viewH + 48) {
          continue;
        }
        const owner = this.players.find((pl) => pl.id === bf.playerId);
        const theme = PLAYER_COLORS[bf.colorId];
        ctx.save();
        ctx.font = 'bold 8px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090b10';
        ctx.fillText(`P${bf.playerId}`, bx + 1, by + 23);
        ctx.fillStyle = theme?.uiHex ?? '#ffcf70';
        ctx.fillText(`P${bf.playerId}`, bx, by + 22);
        ctx.restore();

        if (owner && owner.alive && !owner.eliminated) {
          const isRekindling = !bf.lit || bf.fuel <= 0;
          let progress = 0;
          let hasItems = false;
          if (isRekindling) {
            progress = Math.min(1, owner.rekindleProgress / 2.0);
            hasItems = owner.rekindleProgress > 0;
          } else if (
            (owner.carriedTrunks > 0 ||
              owner.carriedBranches > 0 ||
              owner.carriedCharcoal > 0 ||
              owner.carriedMotoParts > 0) &&
            owner.feedFrames > 0
          ) {
            progress = owner.feedFrames / FEED_FRAMES_PER_ITEM;
            hasItems = true;
          }
          if (hasItems || isRekindling) {
            drawCampfireFeedBar(ctx, bx, by, progress, hasItems, isRekindling);
          }
        }
      }

      // Lightweight directional indicator toward own campfire when far or offscreen
      const localP = this.players.find((pl) => pl.id === localFocusId);
      if (ownBattleCampfire && localP && localP.alive && !localP.eliminated) {
        const bScreenX = ownBattleCampfire.x - camX;
        const bScreenY = ownBattleCampfire.y - camY;
        const distFire = Math.hypot(ownBattleCampfire.x - localP.x, ownBattleCampfire.y - localP.y);
        const offScreen =
          bScreenX < 24 || bScreenX > viewW - 24 || bScreenY < 36 || bScreenY > viewH - 24;
        if (offScreen || distFire > 190) {
          const ang = Math.atan2(bScreenY - viewH / 2, bScreenX - viewW / 2);
          const marginX = viewW / 2 - 34;
          const marginY = viewH / 2 - 44;
          const cos = Math.cos(ang);
          const sin = Math.sin(ang);
          const scaleX = Math.abs(cos) > 0.001 ? marginX / Math.abs(cos) : Infinity;
          const scaleY = Math.abs(sin) > 0.001 ? marginY / Math.abs(sin) : Infinity;
          const edgeDist = Math.min(scaleX, scaleY);
          const ix = Math.round(viewW / 2 + cos * edgeDist);
          const iy = Math.round(viewH / 2 + sin * edgeDist);
          const isFireOut = !ownBattleCampfire.lit || ownBattleCampfire.fuel <= 0;
          const blink = isFireOut ? 0.55 + Math.sin(this.time * 10) * 0.35 : 0.9;
          const accent = isFireOut ? '#ff5247' : '#ffaa33';

          ctx.save();
          ctx.globalAlpha = blink;
          ctx.translate(ix, iy);
          ctx.save();
          ctx.rotate(ang);
          ctx.fillStyle = '#090b10';
          ctx.beginPath();
          ctx.moveTo(13, 0);
          ctx.lineTo(-7, -8);
          ctx.lineTo(-4, 0);
          ctx.lineTo(-7, 8);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.moveTo(10, 0);
          ctx.lineTo(-5, -5);
          ctx.lineTo(-3, 0);
          ctx.lineTo(-5, 5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          ctx.font = 'bold 8px "Press Start 2P", monospace';
          ctx.textAlign = 'center';
          const meters = `${Math.max(1, Math.round(distFire / 16))}M`;
          ctx.fillStyle = '#090b10';
          ctx.fillText(meters, 1, 17);
          ctx.fillStyle = isFireOut ? '#ff8b80' : '#ffdf9e';
          ctx.fillText(meters, 0, 16);
          ctx.restore();
        }
      }
    } else if (
      this.status === 'PLAYING' &&
      !this.isDlc1Active() &&
      !this.activeDlcId &&
      (!isCity || this.matchLightSources.length > 0)
    ) {
      const lightsForBar =
        this.matchLightSources.length > 0
          ? this.matchLightSources
          : [{ x: cx, y: cy, fuel: this.fireFuel }];
      for (const ls of lightsForBar) {
        const isRekindling = ls.fuel <= 0;
        let activeFeedProgress = 0;
        let activeHasItems = false;
        for (const p of this.players) {
          if (!p.alive) continue;
          if (Math.hypot(p.x - ls.x, p.y - ls.y) > 58) continue;
          if (isRekindling) {
            if (p.rekindleProgress > 0) {
              activeFeedProgress = Math.max(
                activeFeedProgress,
                Math.min(1, p.rekindleProgress / REKINDLE_TORCH_DURATION)
              );
              activeHasItems = true;
            }
          } else if (
            (p.carriedTrunks > 0 || p.carriedBranches > 0 || p.carriedCharcoal > 0) &&
            p.feedFrames > activeFeedProgress * FEED_FRAMES_PER_ITEM
          ) {
            activeFeedProgress = p.feedFrames / FEED_FRAMES_PER_ITEM;
            activeHasItems = true;
          }
        }
        if (activeHasItems || isRekindling) {
          drawCampfireFeedBar(ctx, ls.x, ls.y, activeFeedProgress, activeHasItems, isRekindling);
        }
      }
    } else if (this.status === 'PLAYING' && this.isDlc2Active() && this.dlc2State) {
      const d2 = this.dlc2State;
      let maxFeedProgress = 0;
      let hasCarItems = false;
      for (const p of this.players) {
        if (!p.alive) continue;
        if (Math.abs(p.x - d2.carX) > 68 || Math.abs(p.y - d2.carY) > 46) continue;
        const totalCar =
          (p.carriedGasCans ?? 0) + (p.carriedBatteries ?? 0) + (p.carriedFuses ?? 0);
        if (totalCar > 0 && p.feedFrames > maxFeedProgress * FEED_FRAMES_PER_ITEM) {
          maxFeedProgress = p.feedFrames / FEED_FRAMES_PER_ITEM;
          hasCarItems = true;
        }
      }
      if (hasCarItems) {
        drawCampfireFeedBar(ctx, d2.carX, d2.carY - 12, maxFeedProgress, true, false);
      }
    }

    ctx.restore();

    if (this.status === 'EDITOR' && this.selectedEditorEntity) {
      let sx = 0;
      let sy = 0;
      let sr = 20;
      let rectHalfW = 0;
      let rectHalfH = 0;
      let validSel = false;
      const sel = this.selectedEditorEntity;
      if (sel.type === 'campfire' && this.editorLightSources[sel.index]) {
        const ls = this.editorLightSources[sel.index];
        sx = ls.x;
        sy = ls.y;
        sr = 36;
        validSel = true;
      } else if (sel.type === 'player' && this.editorPlayerSpawns[sel.index]) {
        const ps = this.editorPlayerSpawns[sel.index];
        sx = ps.x;
        sy = ps.y;
        sr = 22;
        validSel = true;
      } else if (sel.type === 'woodpile' && this.editorWoodpiles[sel.index]) {
        const w = this.editorWoodpiles[sel.index];
        sx = w.x;
        sy = w.y;
        sr = 28;
        validSel = true;
      } else if (sel.type === 'obstacle' && this.editorObstacles[sel.index]) {
        const o = this.editorObstacles[sel.index];
        sx = o.x;
        sy = o.y;
        if (
          o.kind === 'fallen_trunk' ||
          o.kind === 'camp_van' ||
          o.kind === 'camp_table' ||
          o.kind === 'dlc3_car'
        ) {
          rectHalfW = (o.halfW ?? o.radius ?? 30) + 8;
          rectHalfH = (o.halfH ?? 12) + 8;
        } else {
          sr = Math.max(20, o.radius + 8);
        }
        validSel = true;
      } else if (sel.type === 'snowPatch' && this.editorSnowPatches[sel.index]) {
        const sp = this.editorSnowPatches[sel.index];
        sx = sp.x;
        sy = sp.y;
        sr = Math.max(sp.rx, sp.ry) + 6;
        validSel = true;
      } else if (sel.type === 'cityBone' && this.editorCityBones[sel.index]) {
        sx = this.editorCityBones[sel.index].x;
        sy = this.editorCityBones[sel.index].y;
        sr = 18;
        validSel = true;
      } else if (sel.type === 'weaponDrop' && this.editorWeaponDrops[sel.index]) {
        sx = this.editorWeaponDrops[sel.index].x;
        sy = this.editorWeaponDrops[sel.index].y;
        sr = 20;
        validSel = true;
      } else if (sel.type === 'barrelSpawn' && this.editorBarrelSpawns[sel.index]) {
        sx = this.editorBarrelSpawns[sel.index].x;
        sy = this.editorBarrelSpawns[sel.index].y;
        sr = 22;
        validSel = true;
      } else if (sel.type === 'dlcStatue' && this.editorDlcStatues[sel.index]) {
        sx = this.editorDlcStatues[sel.index].x;
        sy = this.editorDlcStatues[sel.index].y;
        sr = 26;
        validSel = true;
      } else if (sel.type === 'dlcCabin' && this.editorDlcCabins[sel.index]) {
        const cab = this.editorDlcCabins[sel.index];
        sx = cab.x;
        sy = cab.y;
        rectHalfW = (cab.wallHalfW || 62) + 8;
        rectHalfH = (cab.wallHalfH || 28) + 14;
        validSel = true;
      }
      if (validSel) {
        const screenSelX = sx - camX;
        const screenSelY = sy - camY;
        ctx.save();
        ctx.strokeStyle = '#ffcf70';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        if (rectHalfW > 0 && rectHalfH > 0) {
          ctx.strokeRect(
            Math.round(screenSelX - rectHalfW),
            Math.round(screenSelY - rectHalfH),
            Math.round(rectHalfW * 2),
            Math.round(rectHalfH * 2)
          );
        } else {
          ctx.beginPath();
          ctx.arc(Math.round(screenSelX), Math.round(screenSelY), sr, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    if (
      this.status === 'EDITOR' &&
      this.activeEditorTool !== 'select' &&
      this.editorPointerOver
    ) {
      this.drawEditorCursorPreview(ctx, this.activeEditorTool, this.mouseX, this.mouseY);
    }

    if (!this.isTouchMode && !this.isCutsceneInputLocked() && this.isLocalPlayerUsingMouseAim()) {
      const targetPlayer =
        this.lanRole === 'client'
          ? this.players.find((pl) => pl.id === this.lanLocalPlayerId)
          : this.players[0];
      if (targetPlayer && targetPlayer.alive) {
        drawCrosshair(
          ctx,
          this.mouseX,
          this.mouseY,
          targetPlayer.reloadTimer,
          targetPlayer.reloadDuration,
          targetPlayer.colorId
        );
      }
    }

    if (this.cutsceneLetterbox > 0.005) {
      const barH = Math.round(ARENA_HEIGHT * 0.125 * Math.max(0, Math.min(1, this.cutsceneLetterbox)));
      if (barH > 0) {
        ctx.fillStyle = '#030407';
        ctx.fillRect(0, 0, ARENA_WIDTH, barH);
        ctx.fillRect(0, ARENA_HEIGHT - barH, ARENA_WIDTH, barH);
      }
    }
    if (
      this.isDlc3Active() &&
      this.dlc3State &&
      this.dlc3State.breathSeconds <= 10 &&
      this.status === 'PLAYING'
    ) {
      const pulse = 0.24 + Math.max(0, Math.sin(this.time * 9.5)) * 0.28;
      const urgency = 1 - Math.max(0, Math.min(1, this.dlc3State.breathSeconds / 10));
      const alpha = Math.min(0.68, pulse + urgency * 0.25);
      const grad = ctx.createRadialGradient(
        ARENA_WIDTH * 0.5,
        ARENA_HEIGHT * 0.5,
        ARENA_HEIGHT * 0.28,
        ARENA_WIDTH * 0.5,
        ARENA_HEIGHT * 0.5,
        ARENA_WIDTH * 0.65
      );
      grad.addColorStop(0, 'rgba(180, 14, 24, 0)');
      grad.addColorStop(1, `rgba(185, 16, 26, ${alpha.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    }

    const dlc3PromptCar =
      this.isDlc3Active() &&
      this.dlc3State &&
      !this.dlc3CutsceneDirector &&
      this.status === 'PLAYING'
        ? (() => {
            const focusP =
              this.players.find((pl) => pl.alive && !pl.downed && !pl.eliminated && !pl.isBot) ??
              null;
            return focusP ? this.getNearestLootableDlc3Car(focusP) : null;
          })()
        : null;

    if (this.floatingTexts.length > 0 || dlc3PromptCar) {
      ctx.save();
      if (isBattle && (viewW !== ARENA_WIDTH || viewH !== ARENA_HEIGHT)) {
        ctx.scale(ARENA_WIDTH / viewW, ARENA_HEIGHT / viewH);
      }
      if (
        this.activeCutscene &&
        (Math.abs(this.cutsceneCameraZoom - 1) > 0.002 ||
          this.cutsceneFocusX !== null ||
          this.cutsceneFocusY !== null)
      ) {
        const targetScreenX = (this.cutsceneFocusX ?? viewW / 2 + camX) - camX;
        const targetScreenY = (this.cutsceneFocusY ?? viewH / 2 + camY) - camY;
        ctx.translate(viewW / 2, viewH / 2);
        ctx.scale(this.cutsceneCameraZoom, this.cutsceneCameraZoom);
        ctx.translate(-targetScreenX, -targetScreenY);
      } else if (
        this.isDlc3Active() &&
        this.dlc3State &&
        this.dlc3State.breathSeconds <= 10 &&
        this.status === 'PLAYING'
      ) {
        const focusP = this.players.find((pl) => pl.alive && !pl.eliminated) ?? this.players[0];
        if (focusP) {
          const panicZoom = 1 + 0.045 + Math.sin(this.time * 7.5) * 0.035;
          const px = focusP.x - camX;
          const py = focusP.y - camY;
          ctx.translate(px, py);
          ctx.scale(panicZoom, panicZoom);
          ctx.translate(-px, -py);
        }
      }
      ctx.font = 'bold 10px "Press Start 2P", monospace';
      ctx.textBaseline = 'middle';
      if (dlc3PromptCar) {
        const prx = Math.round(dlc3PromptCar.x - camX);
        const pry = Math.round(dlc3PromptCar.y - 34 - camY + Math.sin(this.time * 6) * 2);
        const promptLabel = dlc3PromptCar.hasAlarm
          ? tx('[AÇÃO] ALARME!', '[ACTION] ALARM!')
          : tx('[AÇÃO] PRESENTE', '[ACTION] GIFT');
        const promptColor = dlc3PromptCar.hasAlarm ? '#ff9357' : '#ffe075';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090b10';
        ctx.fillText(promptLabel, prx + 2, pry + 2);
        ctx.fillText(promptLabel, prx - 1, pry);
        ctx.fillText(promptLabel, prx + 1, pry);
        ctx.fillText(promptLabel, prx, pry - 1);
        ctx.fillText(promptLabel, prx, pry + 1);
        ctx.fillStyle = promptColor;
        ctx.fillText(promptLabel, prx, pry);
      }
      for (const ft of this.floatingTexts) {
        const progress = 1 - Math.max(0, Math.min(1, ft.life / ft.maxLife));
        const alpha = progress < 0.15 ? 1 : Math.max(0, 1 - (progress - 0.15) / 0.85);
        ctx.globalAlpha = alpha;
        const rx = Math.round(ft.x - camX);
        const ry = Math.round(ft.y - camY);
        if (ft.icon) {
          const textW = ctx.measureText(ft.text).width;
          const iconSize = 14;
          const gap = 4;
          const totalW = iconSize + gap + textW;
          const startX = Math.round(rx - totalW / 2);
          const iconCenterX = ft.iconAfterText
            ? startX + textW + gap + iconSize / 2
            : startX + iconSize / 2;
          const tx = ft.iconAfterText ? startX : startX + iconSize + gap;
          drawFloatingIcon(ctx, ft.icon, iconCenterX, ry - 1);
          ctx.textAlign = 'left';
          ctx.fillStyle = '#090b10';
          ctx.fillText(ft.text, tx + 2, ry + 2);
          ctx.fillText(ft.text, tx - 1, ry);
          ctx.fillText(ft.text, tx + 1, ry);
          ctx.fillText(ft.text, tx, ry - 1);
          ctx.fillText(ft.text, tx, ry + 1);
          ctx.fillStyle = ft.color;
          ctx.fillText(ft.text, tx, ry);
        } else {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#090b10';
          ctx.fillText(ft.text, rx + 2, ry + 2);
          ctx.fillText(ft.text, rx - 1, ry);
          ctx.fillText(ft.text, rx + 1, ry);
          ctx.fillText(ft.text, rx, ry - 1);
          ctx.fillText(ft.text, rx, ry + 1);
          ctx.fillStyle = ft.color;
          ctx.fillText(ft.text, rx, ry);
        }
        ctx.globalAlpha = 1;
      }
      ctx.textBaseline = 'alphabetic';
      ctx.restore();
    }

    if (this.tutorialActive && this.status === 'PLAYING') {
      this.drawTutorialWorldOverlays(ctx, camX, camY, viewW, viewH);
    }

    if (this.cutsceneFadeAlpha > 0.005) {
      ctx.fillStyle = `rgba(3, 4, 7, ${Math.max(0, Math.min(1, this.cutsceneFadeAlpha))})`;
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    }

    ctx.restore();
  }

  private drawEditorCursorPreview(
    ctx: CanvasRenderingContext2D,
    tool: EditorTool,
    x: number,
    y: number
  ) {
    const mx = Math.round(x);
    const my = Math.round(y);
    ctx.save();

    // Subtle placement reticle under the held element so exact spot is clear
    ctx.strokeStyle = 'rgba(255, 207, 112, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mx, my, 7, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.86;
    if (tool === 'campfire') {
      drawCampfire(ctx, mx, my, MAX_FIRE_FUEL, this.time, false);
    } else if (tool === 'lamp_post') {
      drawLampPost(ctx, mx, my, MAX_FIRE_FUEL, this.time, false);
    } else if (tool === 'woodpile') {
      drawWoodpile(ctx, mx, my, 36);
    } else if (tool === 'player') {
      ctx.fillStyle = '#ffaa33';
      ctx.fillRect(mx - 10, my - 10, 20, 20);
      ctx.strokeStyle = '#12151e';
      ctx.lineWidth = 2;
      ctx.strokeRect(mx - 10, my - 10, 20, 20);
      ctx.font = 'bold 10px "Press Start 2P", monospace';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText('P', mx, my - 14);
    } else if (tool === 'zombie_spawn') {
      ctx.fillStyle = '#e05248';
      ctx.fillRect(mx - 12, my - 12, 24, 24);
      ctx.strokeStyle = '#12151e';
      ctx.lineWidth = 2;
      ctx.strokeRect(mx - 12, my - 12, 24, 24);
      ctx.font = 'bold 11px "Press Start 2P", monospace';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      const spawnTag =
        this.activeEditorSpawnKinds.length > 0 ? `Z(${this.activeEditorSpawnKinds.length})` : 'Z';
      ctx.fillText(spawnTag, mx, my - 16);
    } else if (tool === 'grave_spawn') {
      drawObstacle(ctx, { x: mx, y: my, radius: 15, kind: 'tombstone', variant: 0 });
      ctx.strokeStyle = '#6fe388';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my + 4, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = 'bold 10px "Press Start 2P", monospace';
      ctx.fillStyle = '#6fe388';
      ctx.textAlign = 'center';
      const spawnTag =
        this.activeEditorSpawnKinds.length > 0 ? `Z(${this.activeEditorSpawnKinds.length})` : 'Z';
      ctx.fillText(spawnTag, mx, my - 20);
    } else if (tool === 'gnawer' || tool === 'zombie_unit') {
      const previewKind = tool === 'gnawer' ? 'gnawer' : this.activeEditorZombieKind;
      drawZombie(
        ctx,
        {
          id: 0,
          kind: previewKind,
          x: mx,
          y: my,
          vx: 1,
          vy: 0,
          hp: previewKind === 'brute' ? 6 : previewKind === 'gnawer' ? 1 : 3,
          maxHp: previewKind === 'brute' ? 6 : previewKind === 'gnawer' ? 1 : 3,
          speed: 76,
          facingAngle: previewKind === 'brute' ? 0.4 : 0,
          walkPhase: this.time * (previewKind === 'runner' ? 8 : previewKind === 'brute' ? 2.5 : 4),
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
        this.time
      );
    } else if (tool === 'city_statue') {
      drawCityStatue(
        ctx,
        {
          id: 0,
          corner: 'custom',
          x: mx,
          y: my,
          lit: !this.editorCityStatues.some((s) => s.lit),
          lightFuel: !this.editorCityStatues.some((s) => s.lit) ? 100 : 0,
          remainingSeconds: 180,
          maxSeconds: 180,
          igniteProgress: 0,
          bounceTimer: 0,
        },
        this.time
      );
    } else if (tool === 'snow_patch') {
      drawCitySnowPatch(
        ctx,
        {
          x: mx,
          y: my,
          rx: 58,
          ry: 34,
        },
        303,
        0
      );
    } else if (tool === 'city_bones') {
      drawCityBoneDecal(ctx, mx, my, 0, 0);
    } else if (tool === 'fallen_trunk') {
      drawObstacle(ctx, {
        x: mx,
        y: my,
        radius: 72,
        halfW: 72,
        halfH: 12,
        kind: 'fallen_trunk',
        variant: 0,
      });
    } else if (tool === 'impala_spawn') {
      ctx.fillStyle = 'rgba(220, 48, 38, 0.24)';
      ctx.fillRect(0, my - 14, this.width, 28);
      drawRedImpala(
        ctx,
        {
          id: 0,
          x: mx,
          y: my,
          dir: 1,
          speed: 134,
          targetSpeed: 134,
          warningTimer: 0,
          hitZombieIds: [],
          hitPlayerIds: [],
        },
        this.time,
        this.width
      );
    } else if (tool === 'barrel_spawn') {
      ctx.fillStyle = 'rgba(255, 174, 66, 0.25)';
      ctx.fillRect(mx - 16, my - 16, 32, 32);
      ctx.strokeStyle = '#ffae42';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(mx - 16, my - 16, 32, 32);
      ctx.setLineDash([]);
      drawObstacle(ctx, {
        x: mx,
        y: my,
        radius: 12,
        kind: 'barrel',
        variant: 0,
        hp: 2,
      });
      ctx.font = 'bold 9px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffcf70';
      ctx.fillText('B?', mx, my - 20);
    } else if (
      tool === 'pine' ||
      tool === 'rock' ||
      tool === 'stump' ||
      tool === 'bush' ||
      tool === 'barrel' ||
      tool === 'chest' ||
      tool === 'tombstone' ||
      tool === 'car' ||
      tool === 'car_wreck' ||
      tool === 'moto' ||
      tool === 'moto_wreck' ||
      tool === 'snowman' ||
      tool === 'camp_van' ||
      tool === 'camp_tent' ||
      tool === 'camp_table' ||
      tool === 'camp_cooler' ||
      tool === 'dlc3_car' ||
      tool === 'dlc3_lamp' ||
      tool === 'dlc3_border_sign' ||
      tool === 'dlc3_statue'
    ) {
      const obsKind = tool === 'car_wreck' ? 'car' : tool === 'moto_wreck' ? 'moto' : tool;
      const r =
        obsKind === 'dlc3_car'
          ? 34
          : obsKind === 'camp_van'
            ? 30
            : obsKind === 'car' || obsKind === 'dlc3_border_sign'
              ? 22
              : obsKind === 'camp_table'
                ? 20
                : obsKind === 'pine'
                  ? 18
                  : obsKind === 'camp_tent'
                    ? 17
                    : obsKind === 'dlc3_statue'
                      ? 16
                      : obsKind === 'tombstone'
                        ? 15
                        : obsKind === 'rock' || obsKind === 'snowman'
                          ? 14
                          : obsKind === 'moto' || obsKind === 'chest'
                            ? 13
                            : obsKind === 'bush' || obsKind === 'barrel'
                              ? 12
                              : 10;
      drawObstacle(ctx, {
        x: mx,
        y: my,
        radius: r,
        halfW:
          obsKind === 'dlc3_car'
            ? 34
            : obsKind === 'camp_van'
              ? 30
              : obsKind === 'camp_table'
                ? 20
                : obsKind === 'dlc3_border_sign'
                  ? 26
                  : obsKind === 'dlc3_statue'
                    ? 16
                    : undefined,
        halfH:
          obsKind === 'dlc3_car' || obsKind === 'camp_van'
            ? 15
            : obsKind === 'camp_table' || obsKind === 'dlc3_border_sign'
              ? 10
              : obsKind === 'dlc3_statue'
                ? 11
                : undefined,
        kind: obsKind,
        variant: this.getEditorToolVariant(tool),
        hp: obsKind === 'barrel' ? 2 : 3,
        isWreck: tool === 'car_wreck' || tool === 'moto_wreck',
        angle: obsKind === 'dlc3_car' && this.editorOrientation === 'vertical' ? Math.PI / 2 : 0,
        chestMode: obsKind === 'chest' ? this.activeEditorChestMode : undefined,
        chestWeaponId:
          obsKind === 'chest' && this.activeEditorChestMode === 'specific'
            ? this.activeEditorChestWeaponId
            : undefined,
      });
    } else if (tool === 'dlc1_statue') {
      drawDlc1Statue(
        ctx,
        {
          id: 0,
          pose: 'pointing',
          x: mx,
          y: my,
          lightRadius: 104,
          pointingAngle: -Math.PI / 2,
          lootHintKind: 'branch',
          lootRespawnTimer: 0,
        },
        this.time
      );
    } else if (tool === 'dlc1_cabin') {
      drawDlc1CabinExterior(
        ctx,
        {
          side: 'top',
          x: mx,
          y: my,
          doorX: mx,
          doorY: my + 34,
          wallHalfW: 62,
          wallHalfH: 28,
          doorState: 'closed',
          doorOpenProgress: 0,
        },
        this.time
      );
    } else if (
      tool === 'branch' ||
      tool === 'trunk' ||
      tool === 'ember' ||
      tool === 'match' ||
      tool === 'charcoal' ||
      tool === 'moto_part' ||
      tool === 'bone_fuel' ||
      tool === 'heart'
    ) {
      drawDropItem(
        ctx,
        { id: 0, x: mx, y: my, kind: tool === 'bone_fuel' ? 'drop' : tool, bobPhase: 0, life: 99 },
        this.time
      );
    } else if (tool === 'weapon_drop') {
      drawGroundWeapon(
        ctx,
        this.activeEditorWeaponId,
        mx,
        my,
        this.time,
        0,
        0
      );
    }

    ctx.restore();
  }
}
