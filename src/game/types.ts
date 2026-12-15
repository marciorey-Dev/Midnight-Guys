import { WeaponId } from './weapons';

export type { WeaponId } from './weapons';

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
    | 'him_again'
    | 'arena_king'
    | 'sharpshooter'
    | 'untouchable'
    | 'barrel_hunter'
    | 'flame_keeper';
  label: string;
  playerId: number;
  detail: string;
}

export interface PlayerMatchSummary {
  id: number;
  colorId: PlayerColorId;
  name?: string;
  score: number;
  kills: number;
  fuelDelivered: number;
  revives: number;
  rekindles: number;
  downedCount: number;
  friendlyFireKills: number;
  sacrificedTeammates: number;
  deaths?: number;
  pvpDamage?: number;
  barrelsBroken?: number;
  campfireLitSeconds?: number;
  isBot?: boolean;
}

export type EditorTool =
  | 'select'
  | 'campfire'
  | 'lamp_post'
  | 'woodpile'
  | 'player'
  | 'zombie_spawn'
  | 'grave_spawn'
  | 'zombie_unit'
  | 'gnawer'
  | 'tombstone'
  | 'pine'
  | 'rock'
  | 'stump'
  | 'bush'
  | 'barrel'
  | 'chest'
  | 'barrel_spawn'
  | 'branch'
  | 'trunk'
  | 'fallen_trunk'
  | 'ember'
  | 'match'
  | 'charcoal'
  | 'moto_part'
  | 'bone_fuel'
  | 'city_bones'
  | 'snow_patch'
  | 'city_statue'
  | 'heart'
  | 'car'
  | 'car_wreck'
  | 'moto'
  | 'moto_wreck'
  | 'snowman'
  | 'impala_spawn'
  | 'weapon_drop'
  | 'camp_van'
  | 'camp_tent'
  | 'camp_table'
  | 'camp_cooler'
  | 'dlc1_statue'
  | 'dlc1_cabin'
  | 'dlc3_car'
  | 'dlc3_lamp'
  | 'dlc3_border_sign'
  | 'dlc3_statue';

export type EditorScenario = 'forest' | 'graveyard' | 'city';
export type LightSourceKind = 'campfire' | 'lamp_post';

export interface CustomZombieRule {
  enabled: boolean;
  startHorde: number | null; // null = padrão por horário/onda; >= 1 = horda específica
  countPerHorde: number | null; // null = automático; 0..25 = quantidade exata por horda
}

export interface CustomSandboxRules {
  scenario: EditorScenario;
  lightSourceKind: LightSourceKind;
  endlessSurvival: boolean;
  infiniteFire: boolean;
  noDarknessDefeat: boolean;
  spawnFromGraves: boolean;
  spawnFromEdges: boolean;
  hordeIntervalSeconds: number;
  maxConcurrentZombies: number | null;
  playerMaxHp: number;
  playerSpeedMultiplier: number;
  zombieSpeedMultiplier: number;
  zombieDrops: boolean;
  itemGeneration: boolean;
  spawnEmbers: boolean;
  spawnZombieRemnants: boolean;
  spawnBranches: boolean;
  spawnTrunks: boolean;
  spawnTreeDrops: boolean;
  spawnMatches: boolean;
  spawnCharcoal: boolean;
  spawnHearts: boolean;
  allowSnowstorm?: boolean;
  allowRedImpala?: boolean;
  gameMode?: 'survival' | 'battle';
  battleAimPolicy?: BattleAimPolicy;
  battleWinRule?: BattleWinRule;
  battleBotCount?: 1 | 2 | 3;
  coopBotCount?: 0 | 1 | 2 | 3;
  botDifficulty?: BotDifficulty;
  zombieRules: Record<EnemyKind, CustomZombieRule>;
}

export type FireStageId =
  | 'extinguished'
  | 'ember'
  | 'small'
  | 'light'
  | 'medium'
  | 'sustainable'
  | 'large';

export interface ZombieSpawnNode {
  x: number;
  y: number;
  allowedKinds?: EnemyKind[];
}

export interface PlacedZombieUnit {
  kind: EnemyKind;
  x: number;
  y: number;
}

export interface PlacedWeaponDrop {
  weaponId: WeaponId;
  x: number;
  y: number;
  angle?: number;
}

export interface ArenaPresetLayout {
  campfire: { x: number; y: number };
  lightSources?: Array<{ x: number; y: number; kind: LightSourceKind }>;
  woodpiles: Array<{ x: number; y: number }>;
  woodpile?: { x: number; y: number } | null;
  playerSpawns: Array<{ id: number; x: number; y: number }>;
  zombieSpawns: ZombieSpawnNode[];
  gnawers: Array<{ x: number; y: number }>;
  placedZombies?: PlacedZombieUnit[];
  obstacles: Obstacle[];
  items: Array<{ kind: DropKind; x: number; y: number }>;
  barrelSpawns?: Array<{ x: number; y: number }>;
  weaponDrops?: PlacedWeaponDrop[];
  mapSeed: number;
  seedText?: string;
  arenaWidth?: number;
  scenario?: EditorScenario;
  lightSourceKind?: LightSourceKind;
  sandboxRules?: CustomSandboxRules;
  cityStatues?: Array<{ x: number; y: number; lit?: boolean; corner?: CityStatueState['corner'] }>;
  snowPatches?: CitySnowPatch[];
  cityBones?: CityBoneDecal[];
  impalaSpawns?: Array<{ y: number }>;
  dlcStatues?: Dlc1StatueState[];
  dlcCabins?: Dlc1CabinExteriorState[];
}

export interface ArenaPreset {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  previewDataUrl?: string;
  layout: ArenaPresetLayout;
}

export type PlayerColorId =
  | 'red'
  | 'blue'
  | 'green'
  | 'gold'
  | 'jessica'
  | 'asriel'
  | 'couda'
  | 'mike'
  | 'jade'
  | 'rin';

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
}

export type PlayerInputMode = 'auto' | 'keyboard' | 'gamepad';
export type GamepadFamily = 'xbox' | 'playstation' | 'generic';
export type GamepadProfile = 'auto' | GamepadFamily;

export interface GamepadBindings {
  shoot: number;
  action: number;
  useEmber: number;
  pause: number;
}

export type MobileMoveStyle = 'joystick' | 'dpad';

export type MobileControlId = 'move' | 'shoot' | 'action' | 'ember' | 'pause';

export interface MobileControlSlotLayout {
  x: number; // percentage 0..100 (center X)
  y: number; // percentage 0..100 (center Y)
  scale: number; // 0.65..1.5
}

export interface MobileControlsConfig {
  moveStyle: MobileMoveStyle;
  opacity: number; // 0.4..1.0
  tapAnywhereShoot?: boolean;
  controls: Record<MobileControlId, MobileControlSlotLayout>;
}

import { GameLanguage } from './i18n';

export interface GameSettings {
  language: GameLanguage;
  aimMode: AimMode;
  fullscreen: boolean;
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  muted: boolean;
  screenShake: boolean;
  showFps: boolean;
  showFullHud: boolean;
  pixelOutline: boolean; // prepared option
  vsync: boolean; // prepared option
  vibration: boolean;
  playerKeys: PlayerKeybinds[]; // P1..P4 keybinds
  playerInputTypes: PlayerInputMode[]; // P1..P4 input device type
  gamepadIndices: number[]; // P1..P4 connected gamepad index
  gamepadBindings: GamepadBindings[]; // P1..P4 gamepad button mappings
  gamepadProfile: GamepadProfile;
  gamepadDeadzone: number;
  uiScaleMode: 'auto' | 'manual';
  uiScale: number;
  mobileControls: MobileControlsConfig;
}

export type MatchModifierId =
  | 'long_night'
  | 'fast_zombies'
  | 'friendly_fire'
  | 'melee_only'
  | 'deep_darkness'
  | 'single_spawn'
  | 'no_torches';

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
  modifiers?: MatchModifierId[];
  soloWeapon?: WeaponId;
  coopWeapons?: [WeaponId, WeaponId, WeaponId, WeaponId];
  selectedAreaId?: 'clearing_1' | 'pines_2' | 'heart_3';
  selectedStage?: number;
  selectedDlcId?: DlcId | null;
  coopBotCount?: 0 | 1 | 2 | 3;
  botDifficulty?: BotDifficulty;
}

export interface PersistedGameData {
  totalMatchesPlayed: number;
  totalWins: number;
  totalKills: number;
  lastPlayedAt: number;
}

export type CampaignAreaId = 'clearing_1' | 'pines_2' | 'heart_3';

export type DlcSlotNumber = 1 | 2 | 3;

export type DlcId = `${CampaignAreaId}_dlc_${DlcSlotNumber}`;

export interface DlcCutsceneEvent {
  atSeconds: number;
  kind: 'sound' | 'shake' | 'light_pulse' | 'custom';
  soundMethod?: string;
  shakeStrength?: number;
  x?: number;
  y?: number;
  key?: string;
}

export interface DlcCutsceneKeyframe {
  t: number; // normalized 0..1 of sequence duration
  cameraX?: number;
  cameraY?: number;
  cameraZoom?: number;
  letterbox?: number; // 0..1 black bars
  fadeAlpha?: number; // 0..1 screen fade
}

export interface DlcCutsceneSequence {
  id: string;
  duration: number;
  lockPlayerInput: boolean;
  hideHud: boolean;
  skippable: boolean;
  keyframes: DlcCutsceneKeyframe[];
  events?: DlcCutsceneEvent[];
}

export type DlcBookTheme = 'default' | 'green' | 'black' | 'cyan';

export type Dlc1Phase =
  | 'act1_camp'
  | 'act1_door_open'
  | 'act1_complete'
  | 'act2_cabin'
  | 'act3_breach'
  | 'epilogue';

export type Dlc1StatuePose =
  | 'couple_fire'
  | 'lantern_man'
  | 'van_sitter'
  | 'can_holder'
  | 'pointing';

export interface Dlc1StatueState {
  id: number;
  x: number;
  y: number;
  pose: Dlc1StatuePose;
  lightRadius: number;
  pointingAngle: number;
  lootHintKind: DropKind | 'weapon';
  lootRespawnTimer: number;
}

export interface Dlc1CabinExteriorState {
  x: number;
  y: number;
  wallHalfW: number;
  wallHalfH: number;
  doorX: number;
  doorY: number;
  side: 'top' | 'left' | 'right' | 'bottom';
  doorState: 'locked' | 'opening' | 'open' | 'closed';
  doorOpenProgress: number;
  overgrown?: boolean;
  litWindowIndex?: number;
}

// Reserved structural scaffolding for Ato 2 & Ato 3 (inactive during Ato 1 cut)
export type DlcCabinLightKind = 'fireplace' | 'lamp' | 'lantern' | 'fixture';

export interface DlcCabinLightNode {
  id: string;
  kind: DlcCabinLightKind;
  x: number;
  y: number;
  intensity: number; // 0..1
  decayRate: number;
  lit: boolean;
}

export type DlcCabinBarrierKind = 'window' | 'door';

export interface DlcCabinBarrierNode {
  id: string;
  kind: DlcCabinBarrierKind;
  side: 'top' | 'bottom' | 'left' | 'right';
  x: number;
  y: number;
  integrity: number;
  maxIntegrity: number;
  state: 'closed' | 'damaged' | 'broken';
}

export interface DlcChannelActionState {
  targetKind: 'light' | 'barrier';
  targetId: string;
  progress: number;
  durationSeconds: number;
}

export type DlcDecorPropKind =
  | 'vacation_photos'
  | 'table_cake'
  | 'snow_tv'
  | 'overgrown_cabin';

export interface Dlc1Ato23ScaffoldState {
  cabinLights: DlcCabinLightNode[];
  cabinBarriers: DlcCabinBarrierNode[];
  channelByPlayerId: Record<number, DlcChannelActionState | null>;
  decorProps: Array<{ kind: DlcDecorPropKind; x: number; y: number }>;
  act3BreachGraceByLitCount: [number, number, number, number, number];
}

export interface DlcDefinition {
  id: DlcId;
  areaId: CampaignAreaId;
  slot: DlcSlotNumber;
  scenario: EditorScenario;
  implemented: boolean;
  title: string;
  bookTheme?: DlcBookTheme;
  mechanicTags: string[];
  cutscenes: Record<string, DlcCutsceneSequence>;
}

export interface DlcRuntimeState {
  dlcId: DlcId;
  phase: string;
  phaseTimer: number;
  flags: Record<string, boolean>;
  counters: Record<string, number>;
  triggeredCutscenes: string[];
  ato23Scaffold?: Dlc1Ato23ScaffoldState;
}

export type Dlc2LegId = 1 | 2 | 3 | 4 | 5;

export type Dlc2Phase =
  | 'cutscene_intro'
  | 'leg1_bairro'
  | 'leg2_posto'
  | 'leg3_estrada'
  | 'cutscene_statue'
  | 'leg4_floresta'
  | 'leg5_portico'
  | 'cutscene_prefinal'
  | 'cutscene_final';

export interface Dlc2RoadsideStatue {
  x: number;
  y: number;
  angle?: number;
  leg?: Dlc2LegId;
}

export interface Dlc2ChristmasHouse {
  id?: number;
  x: number;
  y: number;
  width: number;
  height: number;
  corner?: 'tl' | 'tr' | 'bl' | 'br';
  roofOnly: boolean;
  variant: number;
}

export interface Dlc2GasPumpProp {
  x: number;
  y: number;
  variant: number;
}

export interface Dlc2State {
  leg: Dlc2LegId;
  phase: Dlc2Phase;
  carX: number;
  carY: number;
  carAngle: number;
  carHp: number;
  carMaxHp: number;
  carHitFlash: number;
  carDamageTier: 0 | 1 | 2 | 3;
  gas: number;
  maxGas: number;
  battery: number;
  maxBattery: number;
  requiredGas: number;
  requiredBattery: number;
  headlightsOn: boolean;
  headlightFlickerTimer: number;
  legTimer: number;
  legDuration: number;
  stalledWaitingResources: boolean;
  stallAlertTimer: number;
  readyToBoard: boolean;
  boardedPlayerIds: number[];
  roadsideStatue: Dlc2RoadsideStatue | null;
  christmasHouses: Dlc2ChristmasHouse[];
  gasPumps: Dlc2GasPumpProp[];
  exitArchway: { x: number; y: number } | null;
  endingFrozenClock: string | null;
  endingBlackoutTimer: number;
  endingQuoteAlpha: number;
}

export type Dlc3SegmentId = 'forest_edge' | 'traffic_core' | 'city_entrance';

export type Dlc3Phase =
  | 'cutscene_intro'
  | 'segment_1_forest'
  | 'segment_2_traffic'
  | 'cutscene_border'
  | 'segment_3_city'
  | 'cutscene_final';

export type Dlc3LootKind = 'inhaler' | 'heart' | 'battery_cell' | 'weapon';

export type Dlc3AlarmSide = 'left' | 'right' | 'top' | 'bottom';

export interface Dlc3TrafficCar {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  variant: number;
  colorVariant: number;
  segment: Dlc3SegmentId;
  state: 'intact' | 'looted' | 'burning' | 'wrecked';
  hp: number;
  maxHp: number;
  hitFlash: number;
  hasAlarm: boolean;
  alarmActiveTimer: number;
  alarmSide: Dlc3AlarmSide;
  hasPresent: boolean;
  presentColor: number;
  lootKind: Dlc3LootKind;
  lootWeaponId?: WeaponId;
  lootProgress: number;
  burnTimer: number;
  maxBurnTimer: number;
  isStarterCar?: boolean;
}

export interface Dlc3StreetLamp {
  x: number;
  y: number;
  lit: boolean;
  flickerSeed: number;
}

export interface Dlc3State {
  phase: Dlc3Phase;
  segment: Dlc3SegmentId;
  breathSeconds: number;
  maxBreathSeconds: number;
  battery: number;
  maxBattery: number;
  cars: Dlc3TrafficCar[];
  streetLamps: Dlc3StreetLamp[];
  borderSignX: number;
  goalX: number;
  foreshadowStatue: {
    x: number;
    y: number;
    flashlightX: number;
    flashlightY: number;
  };
  endingBlackoutTimer: number;
  endingLanternLit: boolean;
  visitorAlpha: number;
  distanceProgress: number;
  activeAlarmLabel: string | null;
  activeAlarmTimer: number;
  hordeSideBias: Dlc3AlarmSide | null;
  hordeSideBiasTimer: number;
  defeatDetail: 'asthma_attack' | 'car_explosion' | 'fallen' | null;
}

export interface StageProgressData {
  clearedStages: Record<CampaignAreaId, number[]>;
  clearedDlcs?: Record<CampaignAreaId, number[]>;
  playedDlcs?: Record<CampaignAreaId, number[]>;
  graveyardBestStars: Record<number, number>;
  graveyardBestTimeSeconds?: Record<number, number>;
  allUnlocked?: boolean;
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
  carriedCharcoal: number;
  carriedMotoParts: number;
  carriedGasCans?: number;
  carriedBatteries?: number;
  carriedFuses?: number;
  pocketEmbers: number;
  torchActive: boolean;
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
  // Prepared weapon loadout & state (two-hand system: primary Axe + secondary Armory weapon)
  primaryWeapon: 'axe' | null;
  secondaryWeapon: WeaponId | null;
  weaponChargeTimer: number;
  spearThrustTimer: number;
  panSwingTimer: number;
  chainsawHeatTimer: number;
  chainsawOverheatTimer: number;
  chainsawActive: boolean;
  nailgunBurstRemaining: number;
  nailgunBurstTick: number;
  activeWeaponSlot: number;
  shootHoldTimer: number;
  shootSwitchTriggered: boolean;
  slots: [WeaponId, WeaponId, WeaponId, WeaponId];
  activeSecondaryIndex: number;
  pvpKills?: number;
  pvpDeaths?: number;
  pvpDamageDealt?: number;
  barrelsBroken?: number;
  campfireLitSeconds?: number;
  respawnTimer?: number;
  rattleTimer?: number;
  rootMeter?: number;
  rootedTimer?: number;
  rootBreakoutCooldown?: number;
  isBot?: boolean;
  botDifficulty?: BotDifficulty;
}

export type EnemyKind =
  | 'normal'
  | 'runner'
  | 'spitter'
  | 'gnawer'
  | 'brute'
  | 'tracker'
  | 'extinguisher';

export type PreparedLootDropKind =
  | DropKind
  | 'ammo'
  | 'bandage'
  | 'rare_item'
  | 'stolen_fuel';

export type PreparedWeaponKind = 'default' | 'bow' | 'pan';

export interface ZombieDropRule {
  kind: PreparedLootDropKind;
  chance: number; // 0..1
  label: string;
  conditionalNote?: string;
}

export interface ZombieDefinition {
  id: EnemyKind;
  slotNumber: number; // 1..7
  name: string;
  availableFromHour: number; // 0=21h, 2=23h, 4=01h, 6=03h, 8=05h
  availableFromLabel: string;
  hp: number | null;
  speedDesignPx: number | null; // px/s in 480x270 design space
  damage: number | null;
  damageNote?: string;
  drops: ZombieDropRule[];
  points: number;
  category: 'standard';
  behaviorNote: string;
  enabledInSpawner: boolean;
  hasSpriteImplemented: boolean;
  availableInBuildMode: boolean;
}

export interface Zombie {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp?: number;
  speed: number;
  damage?: number;
  facingAngle?: number;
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
  stolenItemKind?: DropKind;
  stolenWeaponId?: WeaponId;
  emergeTimer: number;
  lastHitByPlayerId: number | null;
  attackCooldown?: number;
  specialTimer?: number;
  targetFire?: boolean;
  pinnedTimer?: number;
  pinnedByNail?: boolean;
  nailHits?: number;
  interruptTimer?: number;
  alertTargetX?: number;
  alertTargetY?: number;
  alertTimer?: number;
  isRed?: boolean;
  isGreenGlowing?: boolean;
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
  weaponId?: WeaponId;
  damage?: number;
  pierceLeft?: number;
  hitZombieIds?: number[];
  isExplosive?: boolean;
  isFlare?: boolean;
  isNail?: boolean;
  isBolt?: boolean;
  isPellet?: boolean;
  isInterrupt?: boolean;
  ricochetsLeft?: number;
  ricochetVisitedIds?: number[];
}

export interface GroundWeaponDrop {
  id: number;
  weaponId: WeaponId;
  x: number;
  y: number;
  bobPhase: number;
  life: number | null; // null = never despawns (exclusive weapons)
  angle?: number;
  ignorePlayerId?: number;
  ignoreTimer?: number;
}

export interface GroundFireHazard {
  id: number;
  ownerPlayerId: number | null;
  x: number;
  y: number;
  radius: number;
  life: number;
  tickTimer: number;
}

export interface ThrownDynamite {
  id: number;
  ownerPlayerId: number | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuseTimer: number;
  maxFuse: number;
  rot: number;
}

export interface AcidSpit {
  id: number;
  sourceZombieId: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  damage: number;
  targetFire: boolean;
  reflected: boolean;
  reflectedByPlayerId: number | null;
}

export type DropKind =
  | 'branch'
  | 'trunk'
  | 'ember'
  | 'match'
  | 'charcoal'
  | 'moto_part'
  | 'gas_can'
  | 'battery_cell'
  | 'car_fuse'
  | 'drop'
  | 'heart'
  | 'inhaler';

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
  red?: boolean;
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

export type ObstacleKind =
  | 'pine'
  | 'rock'
  | 'stump'
  | 'bush'
  | 'barrel'
  | 'chest'
  | 'tombstone'
  | 'car'
  | 'moto'
  | 'snowman'
  | 'fallen_trunk'
  | 'camp_van'
  | 'camp_tent'
  | 'camp_table'
  | 'camp_cooler'
  | 'dlc_cabin_wall'
  | 'dlc3_car'
  | 'dlc3_lamp'
  | 'dlc3_border_sign'
  | 'dlc3_statue';

export interface Obstacle {
  x: number;
  y: number;
  radius: number;
  kind: ObstacleKind;
  variant: number;
  halfW?: number;
  halfH?: number;
  angle?: number;
  isWreck?: boolean;
  hp?: number;
  hitFlash?: number;
  chopProgress?: number;
  shakeTimer?: number;
  isGraveSpawner?: boolean;
  allowedKinds?: EnemyKind[];
  fleeTimer?: number;
  fleeFromX?: number;
  fleeFromY?: number;
  fleeHitCooldown?: number;
  regrowTimer?: number;
  chestMode?: 'empty' | 'random' | 'specific';
  chestWeaponId?: WeaponId;
  chestSwapProgress?: number;
}

export interface CitySnowPatch {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

export interface CityBoneDecal {
  x: number;
  y: number;
  variant: number;
  angle?: number;
}

export interface CityStatueState {
  id: number;
  corner: 'tl' | 'tr' | 'bl' | 'br' | 'memorial' | 'custom';
  x: number;
  y: number;
  lit: boolean;
  lightFuel: number;
  destroyed?: boolean;
  remainingSeconds: number;
  maxSeconds: number;
  igniteProgress: number;
  bounceTimer: number;
}

export interface RedImpala {
  id: number;
  x: number;
  y: number;
  dir: 1 | -1;
  speed: number;
  targetSpeed: number;
  warningTimer: number;
  hitZombieIds: number[];
  hitPlayerIds: number[];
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
  iconAfterText?: boolean;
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
  carriedCharcoal: number;
  carriedMotoParts: number;
  carriedGasCans?: number;
  carriedBatteries?: number;
  carriedFuses?: number;
  pocketEmbers: number;
  torchActive: boolean;
  activeWeaponSlot: number;
  activeWeaponId: WeaponId;
  secondaryWeapon: WeaponId | null;
  shootHoldProgress: number;
  isReloading: boolean;
  reloadProgress: number;
  reloadRemainingSeconds: number;
  bowChargeProgress: number;
  slots: [WeaponId, WeaponId, WeaponId, WeaponId];
  rootMeter?: number;
  rooted?: boolean;
  isBot?: boolean;
}

export type BotDifficulty = 'easy' | 'medium' | 'hard' | 'extreme';
export type LanGameMode = 'coop' | 'battle';
export type BattleAimPolicy = 'manual' | 'nearest';
export type BattleWinRule = 'timed' | 'hardcore';

export interface BattleCampfireState {
  playerId: number;
  colorId: PlayerColorId;
  x: number;
  y: number;
  fuel: number;
  maxFuel: number;
  lit: boolean;
  darkDamageTimer?: number;
  bounceTimer?: number;
}

export interface BattleLeaderboardEntry {
  playerId: number;
  colorId: PlayerColorId;
  name: string;
  kills: number;
  deaths: number;
  damage: number;
  barrelsBroken: number;
  campfireLitSeconds: number;
  alive: boolean;
  eliminated: boolean;
  respawnTimer: number;
  isBot?: boolean;
  botDifficulty?: BotDifficulty;
}

export interface HudSnapshot {
  status: GameStatus;
  controlsPreviewActive?: boolean;
  activeMatchMode: 'solo' | 'coop' | 'custom' | 'graveyard' | 'city' | 'battle';
  players: HudPlayerState[];
  fireFuel: number;
  fireStageId: FireStageId;
  fireStageLabel: string;
  blueFlameSeconds: number;
  darknessSecondsLeft: number | null;
  cityStatues?: Array<{
    id: number;
    corner: 'tl' | 'tr' | 'bl' | 'br' | 'memorial' | 'custom';
    lit: boolean;
    remainingSeconds: number;
    maxSeconds: number;
    igniteProgress: number;
  }>;
  hasWoodpile: boolean;
  woodpileFuel: number;
  woodpileMaxFuel: number;
  gameOverReason: 'fallen' | 'darkness' | 'asthma_attack' | 'car_explosion' | null;
  showGameOverOverlay: boolean;
  clockText: string;
  isEndlessClock: boolean;
  activeScenario: EditorScenario;
  activeLightSourceKind: LightSourceKind;
  editorScenario: EditorScenario;
  editorLightSourceKind: LightSourceKind;
  editorGameMode?: 'survival' | 'battle';
  editorCameraQuadrant?: 0 | 1 | 2 | 3;
  editorIsExpandedWorld?: boolean;
  nightPhase: NightPhaseId;
  completedHordes: number;
  waveBreakActive: boolean;
  friendlyFire: boolean;
  activeArenaName: string | null;
  activeStage?: number;
  activeSeed: string;
  kills: number;
  itemsCollected: number;
  muted: boolean;
  canUndoEditor: boolean;
  canRedoEditor: boolean;
  editorOrientation: 'horizontal' | 'vertical';
  editorSelectedRotatable: boolean;
  lastMatchSummary: {
    players: PlayerMatchSummary[];
    awards: MatchAward[];
  } | null;
  graveyardStarsEarned: number;
  graveyardStarsVisible: boolean;
  graveyardStarRattleActive: boolean;
  graveyardStarsDismissProgress: number;
  graveyardRedLineActive: boolean;
  lanRole?: LanRole;
  lanLocalPlayerId?: number;
  lanDisconnectedPlayerIds?: number[];
  lanConnection?: LanConnectionQuality;
  battleConfig?: {
    aimPolicy: BattleAimPolicy;
    winRule: BattleWinRule;
    scenario: EditorScenario;
    durationMinutes: number;
    botDifficulty?: BotDifficulty;
  };
  battleLeaderboard?: BattleLeaderboardEntry[];
  battleLocalRespawnTimer?: number;
  battleWinnerPlayerId?: number | null;
  battleCampfires?: BattleCampfireState[];
  localMouseAimActive?: boolean;
  activeDlcId?: DlcId | null;
  dlc1Hud?: {
    active: boolean;
    phase: Dlc1Phase;
    doorOpen: boolean;
    rootMeter: number;
    rooted: boolean;
    doorAlertTimer: number;
    completedAct1: boolean;
    reservedLightsCount: number;
    litLightsCount: number;
    totalLightsCount: number;
    damagedBarriersCount: number;
    brokenBarriersCount: number;
    channelProgress: number;
    channelTargetKind: 'light' | 'barrier' | null;
    canChannelNearby: boolean;
    breachSecondsLeft: number | null;
    epilogueActive: boolean;
    epilogueBlackoutActive?: boolean;
  } | null;
  dlc2Hud?: {
    active: boolean;
    leg: Dlc2LegId;
    legTitle: string;
    phase: Dlc2Phase;
    carHp: number;
    carMaxHp: number;
    carDamageTier: 0 | 1 | 2 | 3;
    gas: number;
    maxGas: number;
    battery: number;
    maxBattery: number;
    requiredGas: number;
    requiredBattery: number;
    headlightsOn: boolean;
    stalledWaitingResources: boolean;
    readyToBoard: boolean;
    nearCarCanDeposit: boolean;
    nearCarCanToggleLights: boolean;
    endingBlackoutActive: boolean;
    endingQuoteText: string | null;
  } | null;
  dlc3Hud?: {
    active: boolean;
    phase: Dlc3Phase;
    segment: Dlc3SegmentId;
    segmentTitle: string;
    breathSeconds: number;
    maxBreathSeconds: number;
    battery: number;
    maxBattery: number;
    panicActive: boolean;
    distanceProgress: number;
    nearCarCanLoot: boolean;
    lootProgress: number;
    activeAlarmLabel: string | null;
    activeAlarmTimer: number;
    endingBlackoutActive: boolean;
    defeatDetail: 'asthma_attack' | 'car_explosion' | 'fallen' | null;
  } | null;
  cutscene?: {
    active: boolean;
    hideHud: boolean;
    letterboxProgress: number;
    fadeAlpha: number;
    skippable: boolean;
  } | null;
  tutorial?: TutorialHudState | null;
}

export type TutorialPhase =
  | 'awake'
  | 'branches'
  | 'refuel'
  | 'combat'
  | 'chop'
  | 'ember'
  | 'clock_intro'
  | 'done';

export type TutorialInputAction = 'move' | 'shoot' | 'action' | 'ember';
export type TutorialInputDevice = 'keyboard' | 'gamepad' | 'touch';
export type TutorialClockIntroPhase = 'hidden' | 'center' | 'flying' | 'docked';

export interface TutorialHudState {
  active: boolean;
  phase: TutorialPhase;
  showItems: boolean;
  showHearts: boolean;
  showWeapon: boolean;
  showFireFuel: boolean;
  showClock: boolean;
  showControlsCard: boolean;
  usedInputs: {
    move: boolean;
    shoot: boolean;
    action: boolean;
    ember: boolean;
  };
  activeInputDevice: TutorialInputDevice;
  heartsRevealAge: number;
  clockIntroPhase: TutorialClockIntroPhase;
  clockIntroProgress: number;
  emberPromptActive: boolean;
  actionButtonLabel: string;
  emberButtonLabel: string;
}

export type LanRole = 'none' | 'host' | 'client';
export type MultiplayerTransport = 'lan' | 'online';

export type LanMapSelection =
  | {
      source: 'campaign';
      areaId: 'clearing_1' | 'pines_2' | 'heart_3';
      stage: number;
      title: string;
      scenario: EditorScenario;
    }
  | {
      source: 'preset';
      presetId: string;
      title: string;
      scenario: EditorScenario;
      layout: ArenaPresetLayout;
    }
  | {
      source: 'editor';
      title: string;
      scenario: EditorScenario;
      layout: ArenaPresetLayout;
    };

export interface LanLobbySlot {
  slotIndex: 0 | 1 | 2 | 3;
  playerId: number;
  occupied: boolean;
  connected: boolean;
  ready: boolean;
  sessionToken: string;
  name: string;
  colorId: PlayerColorId;
  weapon1: WeaponId;
  isHost: boolean;
  isMobile?: boolean;
}

export interface LanRoomState {
  roomId: string;
  transport?: MultiplayerTransport;
  onlineCode?: string;
  hostName: string;
  hostIps: string[];
  wsPort: number;
  gameMode?: LanGameMode;
  battleAimPolicy?: BattleAimPolicy;
  battleWinRule?: BattleWinRule;
  battleScenario?: EditorScenario;
  map: LanMapSelection;
  durationMinutes: number;
  seedText: string;
  friendlyFire: boolean;
  modifiers: MatchModifierId[];
  inMatch: boolean;
  slots: LanLobbySlot[];
}

export interface DiscoveredLanRoom {
  roomId: string;
  hostName: string;
  hostIp: string;
  wsPort: number;
  mapTitle: string;
  scenario: EditorScenario;
  playerCount: number;
  maxPlayers: number;
  inMatch: boolean;
}

export interface LanClientInputFrame {
  seq: number;
  moveX: number;
  moveY: number;
  aimAngle: number;
  hasExplicitAim: boolean;
  shooting: boolean;
  actionDown: boolean;
  useEmberCount?: number;
  selectSlot?: number | null;
  ackObstacleRev?: number;
  ackFxId?: number;
  requestResync?: boolean;
  clientTs?: number;
}

export interface LanSoundEvent {
  method: string;
  args: unknown[];
}

export type LanFxKind =
  | 'muzzle'
  | 'explosion'
  | 'ember_pulse'
  | 'fire_burst'
  | 'hit_spark'
  | 'acid_splash'
  | 'statue_shatter'
  | 'statue_ignite'
  | 'boss_fx'
  | 'dlc_fx'
  | 'screen_shake'
  | 'death_bones'
  | 'floating_text';

export interface LanFxEvent {
  id: number;
  kind: LanFxKind;
  x: number;
  y: number;
  angle?: number;
  radius?: number;
  color?: string;
  weaponId?: WeaponId;
  power?: number;
  blue?: boolean;
  text?: string;
  count?: number;
}

export interface LanObstacleDelta {
  rev: number;
  mode: 'full' | 'delta';
  obstacles?: Obstacle[];
  upserted?: Obstacle[];
  removedIndices?: number[];
}

export type LanConnectionRoute = 'lan' | 'direct' | 'relay' | 'unknown';

export interface LanConnectionQuality {
  transport: MultiplayerTransport;
  route: LanConnectionRoute;
  pingMs: number | null;
  jitterMs: number;
  lossPct: number;
  resyncing: boolean;
  degraded: boolean;
}

export interface LanMatchInitPayload {
  room: LanRoomState;
  assignedPlayerId: number;
}

export interface LanSnapshotZombie {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp?: number;
  facingAngle?: number;
  walkPhase: number;
  hitFlash: number;
  burnTimer: number;
  emergeTimer: number;
  isRed?: boolean;
  isGreenGlowing?: boolean;
  specialTimer?: number;
  stolenFuel: number;
  pinnedTimer?: number;
}

export interface LanSnapshotBullet {
  ownerPlayerId: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  weaponId?: WeaponId;
  isExplosive?: boolean;
  isFlare?: boolean;
  isNail?: boolean;
  isBolt?: boolean;
  isPellet?: boolean;
}

export interface LanWorldSnapshot {
  seq: number;
  status: GameStatus;
  activeMatchMode: HudSnapshot['activeMatchMode'];
  activeScenario: EditorScenario;
  activeLightSourceKind: LightSourceKind;
  activeArenaName: string | null;
  activeSeed: string;
  roundElapsed: number;
  roundDurationSeconds: number;
  dawnFactor: number;
  fireFuel: number;
  blueFlameTimer: number;
  darknessSecondsLeft: number | null;
  completedHordes: number;
  waveBreakActive: boolean;
  friendlyFire: boolean;
  kills: number;
  itemsCollected: number;
  gameOverReason: 'fallen' | 'darkness' | 'asthma_attack' | 'car_explosion' | null;
  showGameOverOverlay: boolean;
  clockText: string;
  isEndlessClock: boolean;
  graveyardStarsEarned: number;
  graveyardStarsVisible: boolean;
  graveyardStarRattleActive: boolean;
  graveyardStarsDismissProgress: number;
  graveyardRedLineActive: boolean;
  snowstormIntensity: number;
  woodpiles?: Array<{ x: number; y: number; fuel: number }>;
  lightSources?: Array<{ x: number; y: number; kind: LightSourceKind; fuel: number }>;
  cityStatues?: CityStatueState[];
  players: Player[];
  zombies: LanSnapshotZombie[];
  bullets: LanSnapshotBullet[];
  acidSpits: AcidSpit[];
  items: DropItem[];
  groundWeapons: GroundWeaponDrop[];
  groundFireHazards: GroundFireHazard[];
  thrownDynamites: ThrownDynamite[];
  redImpalas: RedImpala[];
  descendingStars: Array<{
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
  }>;
  lightPulses: LightPulse[];
  floatingTexts: FloatingText[];
  obstacleRev: number;
  obstacles?: Obstacle[];
  lastMatchSummary: HudSnapshot['lastMatchSummary'];
  sounds?: LanSoundEvent[];
  disconnectedPlayerIds?: number[];
  worldWidth?: number;
  worldHeight?: number;
  battleConfig?: {
    aimPolicy: BattleAimPolicy;
    winRule: BattleWinRule;
    botDifficulty?: BotDifficulty;
  };
  battleCampfires?: BattleCampfireState[];
  battleLeaderboard?: BattleLeaderboardEntry[];
  battleWinnerPlayerId?: number | null;
  dlc1State?: {
    phase: Dlc1Phase;
    statues: Dlc1StatueState[];
    cabinExterior: Dlc1CabinExteriorState | null;
    doorAlertTimer: number;
    completedAct1: boolean;
    ato23Scaffold?: Dlc1Ato23ScaffoldState | null;
    breachSecondsLeft?: number | null;
    finaleElapsed?: number;
    epilogueBlackoutTimer?: number;
  } | null;
  dlc2State?: Dlc2State | null;
  dlc3State?: Dlc3State | null;
  hostTime?: number;
  ackInputByPlayer?: Record<number, number>;
  lastFxId?: number;
  fxEvents?: LanFxEvent[];
  obstacleDelta?: LanObstacleDelta;
}
