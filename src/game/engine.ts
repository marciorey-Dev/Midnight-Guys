import { soundEngine } from './audio';
import { NormalizedGamepadState, readNormalizedGamepad, triggerGamepadRumble } from './gamepad';
import {
  generateRandomSeed,
  getDefaultMatchSetup,
  hashSeedString,
  PLAYER_COLORS,
  ZOMBIE_SCORE_VALUES,
} from './settings';
import {
  buildGroundCanvas,
  drawBoneDebris,
  drawBullet,
  drawCampfire,
  drawCampfireFeedBar,
  drawCrosshair,
  drawDropItem,
  drawFloatingIcon,
  drawLightPulses,
  drawObstacle,
  drawParticle,
  drawPlayer,
  drawWoodpile,
  drawZombie,
  PixelLightRenderer,
} from './sprites';
import { recordMatchData } from './storage';
import {
  ArenaPreset,
  ArenaPresetLayout,
  BoneDebris,
  BonePieceKind,
  Bullet,
  DropItem,
  DropKind,
  EditorTool,
  EnemyKind,
  FireStageId,
  FloatingText,
  GameSettings,
  GameStatus,
  HudSnapshot,
  LightPulse,
  MatchAward,
  MatchSetupConfig,
  NightPhaseId,
  Obstacle,
  Particle,
  Player,
  PlayerColorId,
  PlayerMatchSummary,
  Zombie,
} from './types';

export const ARENA_WIDTH = 960;
export const ARENA_HEIGHT = 540;

const MAX_FIRE_FUEL = 100;
const BASE_FUEL_CONSUMPTION = 1.0;
const FEED_FRAMES_PER_ITEM = 20;

const WOODPILE_MAX = 60;
const BRANCH_FUEL = 8;
const TRUNK_FUEL = 30;
const EMBER_FUEL = 15;
const REKINDLE_EMBER_FUEL = 25;
const REKINDLE_TORCH_FUEL = 15;
const SACRIFICE_FUEL = 30;
const MAX_BRANCHES = 3;

const TREE_CHOP_DURATION = 2.5;
const CHOP_HIT_INTERVAL = 0.5;
const TRUNK_SPEED_PENALTY = 0.23; // ~40.5 px/s: slightly slower than a 44-74 px/s zombie
const RESCUE_CARRY_SPEED_FACTOR = 0.7;

const EMBER_PULSE_RADIUS = 240;
const EMBER_BURN_DURATION = 3.0;
const EMBER_REPEL_DURATION = 4.0;
const BLUE_FLAME_DURATION = 15.0;

const TORCH_DURATION = 45.0;
const TORCH_LIGHT_RADIUS = 120; // Increased by +60px from 60px
const LIT_FIRE_PLAYER_RADIUS = 44;
const DARK_UNLIT_PLAYER_RADIUS = 28;
const AUTO_TORCH_DELAY = 0.7;
const REKINDLE_TORCH_DURATION = 5.0;
const REVIVE_DURATION = 5.0;
const SACRIFICE_HOLD_DURATION = 1.5;
const MELEE_STUN_DURATION = 1.0;
const DARKNESS_DEFEAT_LIMIT = 90.0;
const CAMPFIRE_GUARD_RADIUS = 112;
const DEATH_DELAY_SECONDS = 5.0;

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
  { startHourIndex: 0, label: '21h', maxConcurrent: 12, reservedPool: ['normal'] },
  { startHourIndex: 2, label: '23h', maxConcurrent: 18, reservedPool: ['normal', 'runner'] },
  { startHourIndex: 4, label: '01h', maxConcurrent: 26, reservedPool: ['normal', 'runner', 'spitter', 'gnawer'] },
  { startHourIndex: 6, label: '03h', maxConcurrent: 36, reservedPool: ['normal', 'runner', 'spitter', 'gnawer', 'brute', 'tracker'] },
  { startHourIndex: 8, label: '05h', maxConcurrent: 50, reservedPool: ['normal', 'runner', 'spitter', 'gnawer', 'brute', 'tracker', 'extinguisher', 'moth'] },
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
  if (fuel <= 0) return { id: 'extinguished', label: 'APAGADA', radius: 36 };
  if (fuel <= 15) return { id: 'ember', label: 'BRASA', radius: 80 };
  if (fuel <= 40) return { id: 'small', label: 'FOGO PEQUENO', radius: 196 };
  if (fuel <= 50) return { id: 'light', label: 'FOGO LIGEIRO', radius: 260 };
  if (fuel <= 70) return { id: 'medium', label: 'FOGO MÉDIO', radius: 336 };
  if (fuel <= 80) return { id: 'sustainable', label: 'SUSTENTÁVEL', radius: 350 };
  return { id: 'large', label: 'FOGO GRANDE', radius: 700 };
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
  woodpiles: Array<{ x: number; y: number }>;
  woodpile?: { x: number; y: number } | null;
  playerSpawns: Array<{ id: number; x: number; y: number }>;
  zombieSpawns: Array<{ x: number; y: number }>;
  gnawers: Array<{ x: number; y: number }>;
  obstacles: Obstacle[];
  items: Array<{ kind: DropKind; x: number; y: number }>;
  seedText: string;
  mapSeed: number;
}

export class GameEngine {
  public width = ARENA_WIDTH;
  public height = ARENA_HEIGHT;

  private settings: GameSettings;
  private lastMatchSetup: MatchSetupConfig = getDefaultMatchSetup();
  private status: GameStatus = 'TITLE';
  private activePlayerCount: 1 | 2 | 3 | 4 = 1;
  private activeFriendlyFire = false;
  private activeMatchMode: 'solo' | 'coop' | 'custom' = 'solo';

  private players: Player[] = [];
  private zombies: Zombie[] = [];
  private bullets: Bullet[] = [];
  private items: DropItem[] = [];
  private particles: Particle[] = [];
  private boneDebris: BoneDebris[] = [];
  private obstacles: Obstacle[] = [];
  private floatingTexts: FloatingText[] = [];
  private lightPulses: LightPulse[] = [];

  private groundCanvas: HTMLCanvasElement | null = null;
  private lastCampfireBakeTime = 0;
  private lightRenderer = new PixelLightRenderer();

  private time = 0;
  private roundElapsed = 0;
  private roundDurationSeconds = 540;
  private dawnFactor = 0;

  private fireFuel = MAX_FIRE_FUEL;
  private matchWoodpiles: Array<{ x: number; y: number; fuel: number }> = [];
  private blueFlameTimer = 0;
  private extinguishedTimer = 0;
  private darknessDefeatTimer = 0;
  private autoTorchTriggered = false;
  private gameOverReason: 'fallen' | 'darkness' | null = null;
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
  private runRecorded = false;

  private spawnTimer = 1.6;
  private branchSpawnTimer = 9.0;
  private rareEmberTimer = 38.0;
  private torchSpawnTimer = 28.0;
  private completedHordes = 0;
  private waveBreakTimer = 0;
  private currentWaveHordeIndex = 0;
  private currentWaveTotalHordes = 3;
  private currentHordeRemainingToSpawn = 0;
  private hordeGapTimer = 1.4;
  private wavePostSpawnWait = 0;
  private nextEntityId = 1;
  private screenShake = 0;

  // Level Editor / Map Layout State
  public editorCampfire = { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
  public editorWoodpiles: Array<{ x: number; y: number }> = [{ x: ARENA_WIDTH / 2 + 54, y: ARENA_HEIGHT / 2 - 48 }];
  public editorPlayerSpawns: Array<{ id: number; x: number; y: number }> = getCardinalSpawnsAround(
    ARENA_WIDTH / 2,
    ARENA_HEIGHT / 2
  );
  public editorZombieSpawns: Array<{ x: number; y: number }> = [];
  public editorGnawers: Array<{ x: number; y: number }> = [];
  public editorObstacles: Obstacle[] = [];
  public editorItems: Array<{ kind: DropKind; x: number; y: number }> = [];
  private activeZombieSpawnIndex = 0;

  private editorUndoStack: EditorSnapshot[] = [];
  private editorRedoStack: EditorSnapshot[] = [];
  private pendingDragSnapshot: EditorSnapshot | null = null;
  private dragDidMove = false;

  // Dragging state for editor
  private draggedEntity: {
    type: 'campfire' | 'woodpile' | 'player' | 'zombieSpawn' | 'gnawer' | 'obstacle' | 'item';
    index: number;
  } | null = null;

  // Input state
  private keys = new Set<string>();
  private prevActionDown = new Map<number, boolean>();
  private prevGamepadButtons = new Map<number, boolean[]>();
  private activeGamepadStates: Array<NormalizedGamepadState | null> = [null, null, null, null];
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualActionDown = false;
  public isTouchMode = false;
  public mouseX = ARENA_WIDTH / 2;
  public mouseY = ARENA_HEIGHT / 2;
  public mouseDown = false;
  public rightMouseDown = false;
  public activeEditorTool: EditorTool = 'select';
  public editorPointerOver = false;

  private onHudUpdate: (hud: HudSnapshot) => void;
  private lastHudPush = 0;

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
    this.generateProceduralEditorMap(this.seedText, false);
    this.pushHud(true);
  }

  private isFriendlyFireActive(): boolean {
    return this.activePlayerCount > 1 && this.activeFriendlyFire;
  }

  private isCoopSession(): boolean {
    return this.activePlayerCount > 1;
  }

  public getCurrentSeed(): string {
    return this.seedText;
  }

  public applySettings(next: GameSettings) {
    this.settings = next;
    soundEngine.setAudioConfig({
      muted: next.muted,
      sfxVolume: next.sfxVolume,
      musicVolume: next.musicVolume,
    });
    if (!next.screenShake) {
      this.screenShake = 0;
    }
    this.pushHud(true);
  }

  public setMatchSetup(setup: MatchSetupConfig) {
    this.lastMatchSetup = { ...setup, coopCharacters: [...setup.coopCharacters] };
  }

  private captureEditorSnapshot(): EditorSnapshot {
    return {
      campfire: { ...this.editorCampfire },
      woodpiles: this.editorWoodpiles.map((w) => ({ ...w })),
      playerSpawns: this.editorPlayerSpawns.map((p) => ({ ...p })),
      zombieSpawns: this.editorZombieSpawns.map((z) => ({ ...z })),
      gnawers: this.editorGnawers.map((g) => ({ ...g })),
      obstacles: this.editorObstacles.map((o) => ({ ...o })),
      items: this.editorItems.map((it) => ({ ...it })),
      seedText: this.seedText,
      mapSeed: this.mapSeed,
    };
  }

  private restoreEditorSnapshot(snap: EditorSnapshot) {
    this.editorCampfire = { ...snap.campfire };
    this.editorWoodpiles = snap.woodpiles
      ? snap.woodpiles.map((w) => ({ ...w }))
      : snap.woodpile
        ? [{ ...snap.woodpile }]
        : [];
    this.editorPlayerSpawns = snap.playerSpawns.map((p) => ({ ...p }));
    this.editorZombieSpawns = snap.zombieSpawns.map((z) => ({ ...z }));
    this.editorGnawers = snap.gnawers.map((g) => ({ ...g }));
    this.editorObstacles = snap.obstacles.map((o) => ({ ...o }));
    this.editorItems = snap.items.map((it) => ({ ...it }));
    this.seedText = snap.seedText;
    this.mapSeed = snap.mapSeed;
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
    this.removeEditorEntityAt(this.mouseX, this.mouseY);
  }

  public enterEditorMode(preset?: ArenaPreset) {
    this.status = 'EDITOR';
    this.clearInputs();
    this.editorUndoStack = [];
    this.editorRedoStack = [];
    if (preset) {
      this.loadPresetLayout(preset);
    } else {
      this.generateProceduralEditorMap(this.seedText || generateRandomSeed(), false);
    }
    this.pushHud(true);
  }

  private getTotalWoodpileFuel(): number {
    return this.matchWoodpiles.reduce((sum, w) => sum + w.fuel, 0);
  }

  public exportPresetLayout(): ArenaPresetLayout {
    return {
      campfire: { ...this.editorCampfire },
      woodpiles: this.editorWoodpiles.map((w) => ({ ...w })),
      woodpile: this.editorWoodpiles[0] ? { ...this.editorWoodpiles[0] } : null,
      playerSpawns: this.editorPlayerSpawns.map((p) => ({ ...p })),
      zombieSpawns: this.editorZombieSpawns.map((z) => ({ ...z })),
      gnawers: this.editorGnawers.map((g) => ({ ...g })),
      obstacles: this.editorObstacles.map((o) => ({ ...o })),
      items: this.editorItems.map((it) => ({ ...it })),
      mapSeed: this.mapSeed,
      seedText: this.seedText,
      arenaWidth: this.width,
    };
  }

  public loadPresetLayout(preset: ArenaPreset) {
    const l = preset.layout;
    const scale = l.arenaWidth ? this.width / l.arenaWidth : 2;
    this.mapSeed = l.mapSeed || 1;
    this.seedText = l.seedText || String(this.mapSeed);
    this.activePresetId = preset.id;
    this.activeArenaName = preset.name;
    this.editorCampfire = { x: l.campfire.x * scale, y: l.campfire.y * scale };
    this.editorWoodpiles = Array.isArray(l.woodpiles)
      ? l.woodpiles.map((w) => ({ x: w.x * scale, y: w.y * scale }))
      : l.woodpile
        ? [{ x: l.woodpile.x * scale, y: l.woodpile.y * scale }]
        : [];
    this.editorPlayerSpawns =
      l.playerSpawns.length > 0
        ? l.playerSpawns.map((p) => ({ id: p.id, x: p.x * scale, y: p.y * scale }))
        : getCardinalSpawnsAround(this.editorCampfire.x, this.editorCampfire.y);
    this.editorZombieSpawns = (l.zombieSpawns || []).map((z) => ({ x: z.x * scale, y: z.y * scale }));
    this.editorGnawers = (l.gnawers || []).map((g) => ({ x: g.x * scale, y: g.y * scale }));
    this.editorObstacles = (l.obstacles || []).map((o) => ({
      ...o,
      x: o.x * scale,
      y: o.y * scale,
      radius: o.radius * scale,
    }));
    this.editorItems = (l.items || []).map((it) => ({ ...it, x: it.x * scale, y: it.y * scale }));
    this.buildArenaFromEditor();
  }

  public startPresetMatch(preset: ArenaPreset, setup?: MatchSetupConfig) {
    this.loadPresetLayout(preset);
    this.startCustomMatch(setup ?? this.lastMatchSetup, preset.id, preset.name);
  }

  public generateProceduralEditorMap(customSeed?: string, recordUndo = true) {
    if (recordUndo && this.status === 'EDITOR') {
      this.pushEditorUndoSnapshot();
    }
    this.activePresetId = null;
    this.activeArenaName = 'Mapa Procedural';
    const cleanSeed = customSeed && customSeed.trim().length > 0 ? customSeed.trim() : generateRandomSeed();
    this.seedText = cleanSeed;
    this.mapSeed = hashSeedString(cleanSeed);

    const cx = this.width / 2;
    const cy = this.height / 2;
    const rng = createSeededRng(this.mapSeed);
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

    const interiorSpecs: Array<{ kind: Obstacle['kind']; r: number }> = [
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

    const edgePad = 72;
    interiorSpecs.forEach((spec, idx) => {
      for (let attempt = 0; attempt < 40; attempt++) {
        const px = edgePad + rng() * Math.max(40, this.width - edgePad * 2);
        const py = edgePad + rng() * Math.max(40, this.height - edgePad * 2);

        if (Math.hypot(px - cx, py - cy) < 116 + spec.r) continue;

        const tooClose = obs.some((other) => {
          const minGap = other.radius + spec.r + 36;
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

    this.editorCampfire = { x: cx, y: cy };
    this.editorWoodpiles = [{ x: cx + 54, y: cy - 48 }];
    this.editorPlayerSpawns = getCardinalSpawnsAround(cx, cy);
    this.editorZombieSpawns = [
      { x: 64, y: 64 },
      { x: this.width - 64, y: 64 },
      { x: 64, y: this.height - 64 },
      { x: this.width - 64, y: this.height - 64 },
    ];
    this.editorGnawers = [];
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

    this.buildArenaFromEditor();
    this.pushHud(true);
  }

  public clearEditorMap() {
    this.pushEditorUndoSnapshot();
    this.activePresetId = null;
    this.activeArenaName = 'Arena Personalizada';
    const cx = this.width / 2;
    const cy = this.height / 2;
    this.editorCampfire = { x: cx, y: cy };
    this.editorWoodpiles = [];
    this.editorPlayerSpawns = getCardinalSpawnsAround(cx, cy);
    this.editorZombieSpawns = [];
    this.editorGnawers = [];
    this.editorObstacles = [];
    this.editorItems = [];
    this.buildArenaFromEditor();
    this.pushHud(true);
  }

  public addEditorEntity(tool: EditorTool, x: number, y: number) {
    if (tool === 'select') return;
    this.pushEditorUndoSnapshot();
    const nx = Math.max(36, Math.min(this.width - 36, Math.round(x)));
    const ny = Math.max(36, Math.min(this.height - 36, Math.round(y)));

    if (tool === 'campfire') {
      this.editorCampfire = { x: nx, y: ny };
    } else if (tool === 'woodpile') {
      this.editorWoodpiles.push({ x: nx, y: ny });
    } else if (tool === 'player') {
      const nextId = this.editorPlayerSpawns.length + 1;
      if (nextId <= 4) {
        this.editorPlayerSpawns.push({ id: nextId, x: nx, y: ny });
      }
    } else if (tool === 'zombie_spawn') {
      this.editorZombieSpawns.push({ x: nx, y: ny });
    } else if (tool === 'gnawer') {
      this.editorGnawers.push({ x: nx, y: ny });
    } else if (tool === 'pine') {
      this.editorObstacles.push({ x: nx, y: ny, radius: 18, kind: 'pine', variant: Math.floor(Math.random() * 50) });
    } else if (tool === 'rock') {
      this.editorObstacles.push({ x: nx, y: ny, radius: 14, kind: 'rock', variant: Math.floor(Math.random() * 50) });
    } else if (tool === 'stump') {
      this.editorObstacles.push({ x: nx, y: ny, radius: 10, kind: 'stump', variant: Math.floor(Math.random() * 50) });
    } else if (tool === 'bush') {
      this.editorObstacles.push({ x: nx, y: ny, radius: 12, kind: 'bush', variant: Math.floor(Math.random() * 50) });
    } else if (tool === 'branch') {
      this.editorItems.push({ kind: 'branch', x: nx, y: ny });
    } else if (tool === 'trunk') {
      this.editorItems.push({ kind: 'trunk', x: nx, y: ny });
    } else if (tool === 'ember') {
      this.editorItems.push({ kind: 'ember', x: nx, y: ny });
    } else if (tool === 'torch') {
      this.editorItems.push({ kind: 'torch', x: nx, y: ny });
    }
    this.buildArenaFromEditor();
    this.pushHud(true);
  }

  public removeEditorEntityAt(x: number, y: number) {
    const woodIdx = this.editorWoodpiles.findIndex((w) => Math.hypot(w.x - x, w.y - y) < 40);
    if (woodIdx >= 0) {
      this.pushEditorUndoSnapshot();
      this.editorWoodpiles.splice(woodIdx, 1);
      this.buildArenaFromEditor();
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
    const obsIdx = this.editorObstacles.findIndex((o) => Math.hypot(o.x - x, o.y - y) < o.radius + 16);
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
      }
    }
  }

  public tryPickEditorEntity(x: number, y: number): boolean {
    const startSnap = this.captureEditorSnapshot();
    const pick = (type: NonNullable<typeof this.draggedEntity>['type'], index: number) => {
      this.draggedEntity = { type, index };
      this.pendingDragSnapshot = startSnap;
      this.dragDidMove = false;
      return true;
    };

    if (Math.hypot(this.editorCampfire.x - x, this.editorCampfire.y - y) < 44) {
      return pick('campfire', 0);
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
    for (let i = 0; i < this.editorZombieSpawns.length; i++) {
      const zs = this.editorZombieSpawns[i];
      if (Math.hypot(zs.x - x, zs.y - y) < 36) {
        return pick('zombieSpawn', i);
      }
    }
    for (let i = 0; i < this.editorObstacles.length; i++) {
      const o = this.editorObstacles[i];
      if (Math.hypot(o.x - x, o.y - y) < o.radius + 12) {
        return pick('obstacle', i);
      }
    }
    for (let i = 0; i < this.editorItems.length; i++) {
      const it = this.editorItems[i];
      if (Math.hypot(it.x - x, it.y - y) < 32) {
        return pick('item', i);
      }
    }
    return false;
  }

  public dragEditorEntity(x: number, y: number) {
    if (!this.draggedEntity) return;
    const nx = Math.max(40, Math.min(this.width - 40, Math.round(x)));
    const ny = Math.max(40, Math.min(this.height - 40, Math.round(y)));
    this.dragDidMove = true;

    if (this.draggedEntity.type === 'campfire') {
      this.editorCampfire = { x: nx, y: ny };
      const now = performance.now();
      if (now - this.lastCampfireBakeTime >= 28) {
        this.lastCampfireBakeTime = now;
        this.buildArenaFromEditor();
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
    } else if (this.draggedEntity.type === 'item') {
      const it = this.editorItems[this.draggedEntity.index];
      if (it) {
        it.x = nx;
        it.y = ny;
      }
    }
  }

  public releaseEditorEntity() {
    if (this.draggedEntity?.type === 'campfire') {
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

  public canStartCustomGame(): { valid: boolean; error?: string } {
    if (!this.editorCampfire) {
      return { valid: false, error: 'O nível precisa ter pelo menos 1 fogueira!' };
    }
    if (this.editorPlayerSpawns.length === 0) {
      return { valid: false, error: 'O nível precisa ter pelo menos 1 posição de jogador!' };
    }
    if (this.editorZombieSpawns.length === 0) {
      return { valid: false, error: 'O nível precisa ter pelo menos 1 spawn de zumbi!' };
    }
    return { valid: true };
  }

  private buildArenaFromEditor() {
    this.obstacles = this.editorObstacles.map((o) => ({
      ...o,
      chopProgress: 0,
      shakeTimer: 0,
    }));
    this.groundCanvas = buildGroundCanvas(
      this.width,
      this.height,
      this.obstacles,
      this.mapSeed,
      this.editorCampfire.x,
      this.editorCampfire.y
    );
  }

  public startMatchFromSetup(setup: MatchSetupConfig) {
    this.lastMatchSetup = { ...setup, coopCharacters: [...setup.coopCharacters] };
    const cleanSeed = setup.seedText.trim() || generateRandomSeed();
    this.generateProceduralEditorMap(cleanSeed, false);

    if (setup.mode === 'solo') {
      this.activeMatchMode = 'solo';
      this.startMatchInternal(
        null,
        'Mapa Procedural (Solo)',
        1,
        [setup.soloCharacter],
        false,
        setup.durationMinutes,
        cleanSeed
      );
    } else {
      const count = setup.coopPlayerCount;
      this.activeMatchMode = 'coop';
      this.startMatchInternal(
        null,
        `Mapa Procedural (${count}P Co-op)`,
        count,
        setup.coopCharacters.slice(0, count),
        setup.friendlyFire,
        setup.durationMinutes,
        cleanSeed
      );
    }
  }

  public startCustomMatch(
    setup: MatchSetupConfig,
    presetId: string | null = this.activePresetId,
    arenaName: string | null = this.activeArenaName
  ) {
    this.lastMatchSetup = { ...setup, coopCharacters: [...setup.coopCharacters] };
    this.activeMatchMode = 'custom';
    const count = setup.mode === 'coop' ? setup.coopPlayerCount : 1;
    const chars =
      setup.mode === 'coop'
        ? setup.coopCharacters.slice(0, count)
        : [setup.soloCharacter];
    this.startMatchInternal(
      presetId,
      arenaName ?? 'Arena Personalizada',
      count,
      chars,
      setup.mode === 'coop' ? setup.friendlyFire : false,
      setup.durationMinutes,
      this.seedText
    );
  }

  public restartCurrentMode() {
    if (this.activeMatchMode === 'custom') {
      this.startCustomMatch(this.lastMatchSetup, this.activePresetId, this.activeArenaName);
    } else {
      this.startMatchFromSetup(this.lastMatchSetup);
    }
  }

  private startMatchInternal(
    presetId: string | null,
    arenaName: string,
    playerCount: 1 | 2 | 3 | 4,
    characterIds: PlayerColorId[],
    friendlyFire: boolean,
    durationMinutes: number,
    seedText: string
  ) {
    soundEngine.unlock();
    this.activePresetId = presetId;
    this.activeArenaName = arenaName;
    this.activePlayerCount = playerCount;
    this.activeFriendlyFire = friendlyFire;
    this.seedText = seedText;
    this.mapSeed = hashSeedString(seedText);
    this.matchRng = createSeededRng(this.mapSeed ^ 0x9e3779b9);

    this.runRecorded = false;
    this.lastMatchSummary = null;
    this.defeatDelayTimer = 0;
    this.showGameOverOverlay = false;

    this.roundDurationSeconds = Math.max(60, durationMinutes * 60);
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
    this.prevActionDown.clear();

    this.zombies = this.editorGnawers.map((g) => ({
      id: this.nextEntityId++,
      kind: 'gnawer',
      x: g.x,
      y: g.y,
      vx: 0,
      vy: 0,
      hp: 2,
      speed: 76,
      walkPhase: this.matchRng() * Math.PI * 2,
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
    }));

    this.bullets = [];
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

    this.roundElapsed = 0;
    this.dawnFactor = 0;
    this.fireFuel = MAX_FIRE_FUEL;
    this.matchWoodpiles = this.editorWoodpiles.map((w) => ({ x: w.x, y: w.y, fuel: 16 }));
    this.blueFlameTimer = 0;
    this.extinguishedTimer = 0;
    this.darknessDefeatTimer = 0;
    this.autoTorchTriggered = false;

    this.itemsCollected = 0;
    this.kills = 0;
    this.lastFireOutBlamePlayerId = null;

    this.completedHordes = 0;
    this.waveBreakTimer = 0;
    this.currentWaveHordeIndex = 0;
    this.currentWaveTotalHordes = 3;
    this.currentHordeRemainingToSpawn = 0;
    this.hordeGapTimer = 1.4;
    this.wavePostSpawnWait = 0;
    this.spawnTimer = 0.2;
    this.branchSpawnTimer = 8.0;
    this.rareEmberTimer = 36.0;
    this.torchSpawnTimer = 26.0;
    this.screenShake = 0;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualActionDown = false;
    this.activeZombieSpawnIndex = 0;

    this.buildArenaFromEditor();
    this.pushHud(true);
  }

  private createPlayerInstance(
    id: number,
    colorId: PlayerColorId,
    x: number,
    y: number
  ): Player {
    const maxHp = 5;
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
      reloadDuration: 1.0,
      invulnTimer: 0,
      walkPhase: 0,
      recoilOffset: 0,
      carriedBranches: 0,
      carriedTrunks: 0,
      pocketEmbers: 0,
      pocketTorches: 1,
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
  }

  private createInitialPlayers(chars: PlayerColorId[]): Player[] {
    const spawns = getCardinalSpawnsAround(this.width / 2, this.height / 2);
    return chars.map((charId, i) => {
      const sp = spawns[i] ?? spawns[0];
      return this.createPlayerInstance(i + 1, charId, sp.x, sp.y);
    });
  }

  public returnToTitle() {
    this.status = 'TITLE';
    this.activePlayerCount = 1;
    this.zombies = [];
    this.bullets = [];
    this.items = [];
    this.floatingTexts = [];
    this.lightPulses = [];
    this.dawnFactor = 0;
    this.fireFuel = MAX_FIRE_FUEL;
    this.blueFlameTimer = 0;
    this.extinguishedTimer = 0;
    this.darknessDefeatTimer = 0;
    this.defeatDelayTimer = 0;
    this.showGameOverOverlay = false;
    this.gameOverReason = null;
    this.players = this.createInitialPlayers([this.lastMatchSetup.soloCharacter]);
    this.clearInputs();
    this.pushHud(true);
  }

  public togglePause() {
    if (this.status === 'PLAYING') {
      this.status = 'PAUSED';
      this.keys.clear();
      this.mouseDown = false;
      this.rightMouseDown = false;
      this.virtualActionDown = false;
      this.pushHud(true);
    } else if (this.status === 'PAUSED') {
      this.status = 'PLAYING';
      this.pushHud(true);
    }
  }

  public setVirtualAction(down: boolean) {
    this.virtualActionDown = down;
  }

  public triggerMobileEmber() {
    const p1 = this.players[0];
    if (p1 && p1.alive && p1.pocketEmbers > 0 && this.status === 'PLAYING') {
      this.activatePocketEmber(p1);
    }
  }

  public triggerMobileTorch() {
    const p1 = this.players[0];
    if (p1 && p1.alive && this.status === 'PLAYING') {
      this.togglePlayerTorch(p1);
    }
  }

  public triggerMobileDropItem() {
    const p1 = this.players[0];
    if (p1 && p1.alive && p1.stunTimer <= 0 && this.status === 'PLAYING') {
      this.dropOrPassItem(p1);
    }
  }

  private togglePlayerTorch(p: Player) {
    if (p.torchActive) {
      p.torchActive = false;
      p.rekindleProgress = 0;
      this.pushHud(true);
      return;
    }

    if (p.torchTimer > 0) {
      p.torchActive = true;
      soundEngine.playPickup(1);
      this.pushHud(true);
    } else if (p.pocketTorches > 0) {
      p.pocketTorches -= 1;
      p.torchTimer = TORCH_DURATION;
      p.torchActive = true;
      soundEngine.playPickup(2);
      this.pushHud(true);
    }
  }

  public setKey(code: string, down: boolean) {
    if (down) {
      if (code === 'Escape') {
        if (this.status === 'PLAYING' || this.status === 'PAUSED') {
          this.togglePause();
        }
        return;
      }

      if (!this.keys.has(code) && this.status === 'PLAYING') {
        for (let i = 0; i < this.players.length; i++) {
          const p = this.players[i];
          const keysCfg = this.settings.playerKeys[i];
          if (!p.alive || p.stunTimer > 0 || !keysCfg) continue;

          if (keysCfg.useEmber === code && p.pocketEmbers > 0) {
            this.activatePocketEmber(p);
          }
          if (keysCfg.useTorch === code) {
            this.togglePlayerTorch(p);
          }
          if (keysCfg.dropItem === code) {
            this.dropOrPassItem(p);
          }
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
    this.prevGamepadButtons.clear();
    this.activeGamepadStates = [null, null, null, null];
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
    const deadzone = this.settings.gamepadDeadzone ?? 0.2;
    const profile = this.settings.gamepadProfile ?? 'auto';
    const activeSlotCount = this.status === 'PLAYING' ? Math.max(1, this.players.length) : 4;

    // Resolve physical gamepad index per player slot:
    // 1. Honor explicit connected ports for non-keyboard slots without duplicating a pad.
    // 2. Any remaining non-keyboard slot falls back to the first unclaimed connected pad
    //    (so P1=Keyboard + P2=Controller works immediately even if only 1 controller is plugged in).
    const resolvedPadBySlot: Array<Gamepad | null> = [null, null, null, null];
    const claimedPadIndices = new Set<number>();

    for (let i = 0; i < activeSlotCount; i++) {
      const inputType = this.settings.playerInputTypes[i] ?? 'auto';
      if (inputType === 'keyboard') continue;
      const assignedIdx = this.settings.gamepadIndices[i] ?? i;
      const candidate = pads[assignedIdx] ?? null;
      if (candidate && candidate.connected && !claimedPadIndices.has(candidate.index)) {
        resolvedPadBySlot[i] = candidate;
        claimedPadIndices.add(candidate.index);
      }
    }

    for (let i = 0; i < activeSlotCount; i++) {
      const inputType = this.settings.playerInputTypes[i] ?? 'auto';
      if (inputType === 'keyboard' || resolvedPadBySlot[i]) continue;
      if (!isCoop && i > 0) continue;
      const unclaimed = pads.find((pad) => Boolean(pad && pad.connected && !claimedPadIndices.has(pad.index))) ?? null;
      if (unclaimed) {
        resolvedPadBySlot[i] = unclaimed;
        claimedPadIndices.add(unclaimed.index);
      }
    }

    for (let i = 0; i < 4; i++) {
      const inputType = this.settings.playerInputTypes[i] ?? 'auto';
      if (inputType === 'keyboard') {
        this.activeGamepadStates[i] = null;
        this.prevGamepadButtons.delete(i);
        continue;
      }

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

        if (this.status === 'PLAYING' && justPressed(gpBind.pause)) {
          this.prevGamepadButtons.set(i, [...state.buttons]);
          this.togglePause();
          return;
        }

        if (this.status === 'PLAYING') {
          const p = this.players[i];
          if (p && p.alive && p.stunTimer <= 0) {
            if (justPressed(gpBind.useEmber) && p.pocketEmbers > 0) {
              this.activatePocketEmber(p);
            }
            if (justPressed(gpBind.useTorch)) {
              this.togglePlayerTorch(p);
            }
            if (justPressed(gpBind.dropItem)) {
              this.dropOrPassItem(p);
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

  public formatClockText(): string {
    const hourOffset = this.getCurrentHourIndex();
    const hour24 = (21 + hourOffset) % 24;
    return `${hour24.toString().padStart(2, '0')}:00`;
  }

  private pushHud(force = false) {
    if (!force && this.time - this.lastHudPush < 0.08) return;
    this.lastHudPush = this.time;
    soundEngine.setTitleMusicActive(this.status === 'TITLE');
    const stage = getFireStage(this.fireFuel);
    const hourIdx = this.getCurrentHourIndex();
    this.onHudUpdate({
      status: this.status,
      players: this.players.map((p) => ({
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
        pocketEmbers: p.pocketEmbers,
        pocketTorches: p.pocketTorches,
        torchActive: p.torchActive,
        torchSeconds: Math.ceil(p.torchTimer),
      })),
      fireFuel: Math.ceil(this.fireFuel),
      fireStageId: stage.id,
      fireStageLabel: stage.label,
      blueFlameSeconds: Math.ceil(this.blueFlameTimer),
      darknessSecondsLeft:
        this.fireFuel <= 0 ? Math.max(0, Math.ceil(DARKNESS_DEFEAT_LIMIT - this.darknessDefeatTimer)) : null,
      hasWoodpile: this.editorWoodpiles.length > 0,
      woodpileFuel: Math.round(this.getTotalWoodpileFuel()),
      woodpileMaxFuel:
        (this.status === 'EDITOR' || this.status === 'TITLE'
          ? this.editorWoodpiles.length
          : this.matchWoodpiles.length) * WOODPILE_MAX,
      gameOverReason: this.gameOverReason,
      showGameOverOverlay: this.showGameOverOverlay,
      clockText: this.formatClockText(),
      nightPhase: getNightPhase(hourIdx),
      completedHordes: this.completedHordes,
      waveBreakActive: this.waveBreakTimer > 0,
      friendlyFire: this.isFriendlyFireActive(),
      activeArenaName: this.activeArenaName,
      activeSeed: this.seedText,
      kills: this.kills,
      itemsCollected: this.itemsCollected,
      muted: soundEngine.muted,
      canUndoEditor: this.editorUndoStack.length > 0,
      canRedoEditor: this.editorRedoStack.length > 0,
      lastMatchSummary: this.lastMatchSummary,
    });
  }

  public update(dt: number) {
    const clampedDt = Math.min(0.05, Math.max(0, dt));

    if (this.status === 'GAME_OVER') {
      // Slow-motion death effect for 1.3s before sliding up the Game Over overlay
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

    if (this.status === 'TITLE' || this.status === 'EDITOR') {
      this.updateParticles(clampedDt);
      return;
    }

    if (this.status === 'ROUND_CLEAR') {
      const slowScale = 0.28;
      const slowDt = clampedDt * slowScale;
      this.time += slowDt;
      this.dawnFactor = Math.min(1, this.dawnFactor + slowDt * 0.85);
      this.defeatDelayTimer += clampedDt;
      this.updateParticles(slowDt);
      this.updateBoneDebris(slowDt);
      this.updateFloatingTexts(slowDt);
      this.updateLightPulses(slowDt);
      for (const z of this.zombies) {
        z.hp = 0;
      }
      if (!this.showGameOverOverlay && this.defeatDelayTimer >= DEATH_DELAY_SECONDS) {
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

    this.roundElapsed += clampedDt;
    if (this.roundElapsed >= this.roundDurationSeconds) {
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

    const progress = Math.max(0, Math.min(1, this.roundElapsed / this.roundDurationSeconds));
    const prevStage = getFireStage(this.fireFuel).id;
    const prevFuel = this.fireFuel;
    const timeBurnMod = 1 + progress * 0.75;
    const playerMod = 1 + (this.activePlayerCount - 1) * 0.25;
    const consumptionRate = BASE_FUEL_CONSUMPTION * timeBurnMod * playerMod;

    if (this.fireFuel > 0) {
      this.fireFuel = Math.max(0, this.fireFuel - consumptionRate * clampedDt);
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
      this.autoTorchTriggered = false;
    } else {
      this.extinguishedTimer += clampedDt;

      if (!this.autoTorchTriggered && this.extinguishedTimer >= AUTO_TORCH_DELAY) {
        this.autoTorchTriggered = true;
        for (const p of this.players) {
          if (p.alive && !p.torchActive && (p.torchTimer > 0 || p.pocketTorches > 0)) {
            if (p.torchTimer <= 0) {
              p.pocketTorches -= 1;
              p.torchTimer = TORCH_DURATION;
            }
            p.torchActive = true;
          }
        }
        this.pushHud(true);
      }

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
    }

    for (const obs of this.obstacles) {
      if (obs.shakeTimer && obs.shakeTimer > 0) {
        obs.shakeTimer = Math.max(0, obs.shakeTimer - clampedDt);
      }
    }

    this.updatePlayers(clampedDt);
    this.updateDownedAndRevive(clampedDt);
    this.updateCampfireAndWoodpile(clampedDt);
    this.updateBullets(clampedDt);
    this.updateSpawner(clampedDt);
    this.updateZombies(clampedDt);
    this.updateItems(clampedDt);
    this.updateLightPulses(clampedDt);
    this.updateParticles(clampedDt);
    this.updateBoneDebris(clampedDt);
    this.updateFloatingTexts(clampedDt);

    this.pushHud(false);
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
        label: 'Lenhador do ano',
        playerId: lumberjack.id,
        detail: `${Math.round(lumberjack.fuelDelivered)} comb.`,
      });
    }

    const reaper = [...this.players].filter((p) => p.kills > 0).sort((a, b) => b.kills - a.kills)[0];
    if (reaper) {
      awards.push({
        id: 'reaper',
        label: 'Ceifador',
        playerId: reaper.id,
        detail: `${reaper.kills} zumbis`,
      });
    }

    const angel = [...this.players].filter((p) => p.revives > 0).sort((a, b) => b.revives - a.revives)[0];
    if (angel) {
      awards.push({
        id: 'guardian_angel',
        label: 'Anjo da guarda',
        playerId: angel.id,
        detail: `${angel.revives} revives`,
      });
    }

    if (this.lastFireOutBlamePlayerId !== null) {
      awards.push({
        id: 'short_fuse',
        label: 'Pavio curto',
        playerId: this.lastFireOutBlamePlayerId,
        detail: 'Perto quando apagou',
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
        label: 'Traidor',
        playerId: traitor.id,
        detail:
          traitor.sacrificedTeammates > 0
            ? `${traitor.sacrificedTeammates} sacrifício(s)`
            : `${traitor.friendlyFireDamage} dano aliado`,
      });
    }

    const coward = [...this.players]
      .filter((p) => p.idleNearFireSeconds >= 12)
      .sort((a, b) => b.idleNearFireSeconds - a.idleNearFireSeconds)[0];
    if (coward) {
      awards.push({
        id: 'coward',
        label: 'Covarde',
        playerId: coward.id,
        detail: `${Math.round(coward.idleNearFireSeconds)}s parado no fogo`,
      });
    }

    const himAgain = [...this.players]
      .filter((p) => p.downedCount > 0)
      .sort((a, b) => b.downedCount - a.downedCount)[0];
    if (himAgain) {
      awards.push({
        id: 'him_again',
        label: 'Ele de novo?',
        playerId: himAgain.id,
        detail: `${himAgain.downedCount} queda(s)`,
      });
    }

    return awards;
  }

  private finalizeMatchResults(victory: boolean) {
    recordMatchData(victory, this.kills);

    const playerSummaries: PlayerMatchSummary[] = this.players.map((p) => ({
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
    }));

    this.lastMatchSummary = {
      players: playerSummaries,
      awards: this.computeMatchAwards(),
    };
  }

  private triggerGameOver(reason: 'fallen' | 'darkness') {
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
      this.finalizeMatchResults(false);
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
      this.finalizeMatchResults(true);
    }
    soundEngine.playDawn();
    for (const z of this.zombies) {
      for (let i = 0; i < 8; i++) {
        this.particles.push({
          x: z.x + (Math.random() - 0.5) * 12,
          y: z.y - 8,
          z: 8 + Math.random() * 12,
          vx: (Math.random() - 0.5) * 70,
          vy: (Math.random() - 0.5) * 40,
          vz: 36 + Math.random() * 50,
          color: i % 2 === 0 ? '#ffd875' : '#85a676',
          size: 4,
          life: 0.65,
          maxLife: 0.65,
          kind: 'ember',
        });
      }
    }
    this.zombies = [];
    this.bullets = [];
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

  private updatePlayers(dt: number) {
    const isCoop = this.isCoopSession();
    const baseSpeed = 176;
    const margin = 36;
    const cx = this.editorCampfire.x;
    const cy = this.editorCampfire.y;

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (!p.alive) continue;

      const keysCfg = this.settings.playerKeys[i];
      if (!keysCfg) continue;

      if (p.torchActive) {
        p.torchTimer = Math.max(0, p.torchTimer - dt);
        if (p.torchTimer <= 0) {
          p.torchActive = false;
          p.rekindleProgress = 0;
        }
      }

      if (p.torchAttackCooldown > 0) p.torchAttackCooldown = Math.max(0, p.torchAttackCooldown - dt);
      if (p.torchSwingTimer > 0) p.torchSwingTimer = Math.max(0, p.torchSwingTimer - dt);
      if (p.meleeHitCooldown > 0) p.meleeHitCooldown = Math.max(0, p.meleeHitCooldown - dt);
      if (p.woodpileCooldown > 0) p.woodpileCooldown = Math.max(0, p.woodpileCooldown - dt);
      if (p.reloadTimer > 0) {
        p.reloadTimer = Math.max(0, p.reloadTimer - dt);
        if (p.reloadTimer === 0) soundEngine.playReloadReady();
      }
      if (p.recoilOffset > 0) p.recoilOffset = Math.max(0, p.recoilOffset - dt * 32);
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.axeSwingTimer > 0) p.axeSwingTimer = Math.max(0, p.axeSwingTimer - dt);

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
        continue;
      }

      const inputType = this.settings.playerInputTypes[i] ?? 'auto';
      const allowKeyboard = inputType !== 'gamepad';
      const gpState = inputType !== 'keyboard' ? this.activeGamepadStates[i] : null;
      const gpBind = this.settings.gamepadBindings[i] ?? this.settings.gamepadBindings[0];

      let ix = i === 0 ? this.virtualMoveX : 0;
      let iy = i === 0 ? this.virtualMoveY : 0;

      if (allowKeyboard) {
        if (this.keys.has(keysCfg.up)) iy -= 1;
        if (this.keys.has(keysCfg.down)) iy += 1;
        if (this.keys.has(keysCfg.left)) ix -= 1;
        if (this.keys.has(keysCfg.right)) ix += 1;

        if (!isCoop && i === 0) {
          const boundSet = new Set(Object.values(keysCfg));
          if (!boundSet.has('ArrowUp') && this.keys.has('ArrowUp')) iy -= 1;
          if (!boundSet.has('ArrowDown') && this.keys.has('ArrowDown')) iy += 1;
          if (!boundSet.has('ArrowLeft') && this.keys.has('ArrowLeft')) ix -= 1;
          if (!boundSet.has('ArrowRight') && this.keys.has('ArrowRight')) ix += 1;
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
      const speed = baseSpeed * carryFactor;
      p.vx = ix * speed;
      p.vy = iy * speed;

      if (Math.abs(ix) > 0.05 || Math.abs(iy) > 0.05) {
        p.walkPhase += dt * (isCarryingHeavy ? 10 : 14);
        p.lastMoveAngle = Math.atan2(iy, ix);
      } else if (
        Math.hypot(p.x - cx, p.y - cy) <= 88 &&
        p.carriedBranches === 0 &&
        p.carriedTrunks === 0 &&
        p.axeSwingTimer <= 0 &&
        p.torchSwingTimer <= 0
      ) {
        p.idleNearFireSeconds += dt;
      }

      p.x += (p.vx + p.knockVx) * dt;
      p.y += (p.vy + p.knockVy) * dt;

      p.x = Math.max(margin, Math.min(this.width - margin, p.x));
      p.y = Math.max(margin + 8, Math.min(this.height - margin, p.y));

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
        isCoop &&
        this.players.some(
          (pl, idx) =>
            idx !== i &&
            pl.alive &&
            (this.settings.playerInputTypes[idx] ?? 'auto') !== 'gamepad' &&
            !this.activeGamepadStates[idx]
        );
      const useMouseAim =
        this.settings.aimMode === 'mouse' &&
        i === 0 &&
        allowKeyboard &&
        (!isCoop || !otherPlayersNeedKeyboard);
      if (gpState && Math.hypot(gpState.aimX, gpState.aimY) > 0.15) {
        p.aimAngle = Math.atan2(gpState.aimY, gpState.aimX);
      } else if (useMouseAim) {
        p.aimAngle = Math.atan2(this.mouseY - (p.y - 14), this.mouseX - p.x);
      } else {
        const nearest = this.findNearestZombieInRange(p.x, p.y - 12, SHOOT_MAX_RANGE);
        if (nearest) {
          p.aimAngle = Math.atan2(nearest.y - 12 - (p.y - 14), nearest.x - p.x);
        } else {
          p.aimAngle = p.lastMoveAngle;
        }
      }

      const gpActionDown = Boolean(gpState && gpBind && gpState.buttons[gpBind.action]);
      const wantAction =
        gpActionDown ||
        (allowKeyboard && useMouseAim && !this.isTouchMode
          ? this.rightMouseDown || this.keys.has(keysCfg.action)
          : (allowKeyboard && this.keys.has(keysCfg.action)) || (i === 0 && this.virtualActionDown));
      const wasAction = this.prevActionDown.get(p.id) ?? false;
      const actionJustPressed = wantAction && !wasAction;
      this.prevActionDown.set(p.id, wantAction);

      const distFire = Math.hypot(p.x - cx, p.y - cy);

      const carriedDowned =
        p.carryingPlayerId !== null
          ? this.players.find((pl) => pl.id === p.carryingPlayerId && pl.downed && !pl.eliminated) ?? null
          : null;
      const nearbyDowned = !carriedDowned ? this.findNearestDownedTeammate(p) : null;
      const sacrificeTarget = carriedDowned ?? nearbyDowned;
      const nearFireForSacrifice =
        sacrificeTarget !== null &&
        (distFire <= 68 || Math.hypot(sacrificeTarget.x - cx, sacrificeTarget.y - cy) <= 68);

      if (wantAction && sacrificeTarget && nearFireForSacrifice) {
        p.sacrificeProgress += dt;
        sacrificeTarget.sacrificeProgress = p.sacrificeProgress;
        if (Math.random() < dt * 9) {
          this.particles.push({
            x: cx + (Math.random() - 0.5) * 16,
            y: cy - 6,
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
          this.sacrificePlayerToFire(p, sacrificeTarget);
        }
        continue;
      } else {
        p.sacrificeProgress = 0;
        if (sacrificeTarget) {
          sacrificeTarget.sacrificeProgress = 0;
        }
      }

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
        }
      }

      if (
        wantAction &&
        !isCarryingHeavy &&
        this.fireFuel <= 0 &&
        p.torchActive &&
        p.torchTimer > 0 &&
        distFire <= 52
      ) {
        p.rekindleProgress += dt;
        if (Math.random() < dt * 8) {
          this.particles.push({
            x: cx + (Math.random() - 0.5) * 12,
            y: cy - 4,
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
          p.rekindleProgress = 0;
          this.addFuelToCampfire(REKINDLE_TORCH_FUEL, cx, cy, p.id);
          this.extinguishedTimer = 0;
          this.darknessDefeatTimer = 0;
          this.autoTorchTriggered = false;
        }
        continue;
      } else {
        p.rekindleProgress = 0;
      }

      if (wantAction && !isCarryingHeavy) {
        const pine = this.findNearestChoppablePine(p.x, p.y);
        const nearbyEnemy =
          p.torchActive && p.torchTimer > 0 ? this.findNearestZombieInRange(p.x, p.y - 8, 48) : null;

        if (nearbyEnemy && p.torchAttackCooldown <= 0) {
          this.swingTorchAttack(p);
        } else if (pine) {
          p.aimAngle = Math.atan2(pine.y - p.y, pine.x - p.x);
          p.axeSwingTimer = 0.18;
          p.chopTickTimer -= dt;
          if (p.chopTickTimer <= 0) {
            p.chopTickTimer = CHOP_HIT_INTERVAL;
            this.chopPineHit(pine, p);
          }
        } else if (p.torchActive && p.torchTimer > 0 && p.torchAttackCooldown <= 0) {
          this.swingTorchAttack(p);
        } else if (actionJustPressed && p.meleeHitCooldown <= 0) {
          this.swingAxeMelee(p);
        } else {
          p.chopTickTimer = 0.08;
        }
      } else {
        p.chopTickTimer = 0.08;
      }

      const gpShootDown = Boolean(gpState && gpBind && gpState.buttons[gpBind.shoot]);
      const wantShoot =
        gpShootDown ||
        (allowKeyboard && this.keys.has(keysCfg.shoot)) ||
        (i === 0 && allowKeyboard && this.mouseDown && (!isCoop || !otherPlayersNeedKeyboard || this.isTouchMode));

      if (
        wantShoot &&
        !isCarryingHeavy &&
        p.axeSwingTimer <= 0 &&
        p.torchSwingTimer <= 0 &&
        p.reloadTimer <= 0
      ) {
        this.fireWeapon(p);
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

  private swingAxeMelee(p: Player) {
    p.meleeHitCooldown = 0.45;
    p.axeSwingTimer = 0.22;
    soundEngine.playChop();

    const range2 = 48 * 48;
    for (const z of this.zombies) {
      if (z.hp <= 0 || z.emergeTimer > 0) continue;
      const dx = z.x - p.x;
      const dy = z.y - p.y;
      if (dx * dx + dy * dy <= range2) {
        z.hp -= 1;
        z.lastHitByPlayerId = p.id;
        z.hitFlash = 0.1;
        const dist = Math.hypot(dx, dy) || 1;
        z.knockX = (dx / dist) * 230;
        z.knockY = (dy / dist) * 230;
        soundEngine.playZombieHit();
        this.spawnHitSparks(z.x, z.y - 12, '#cfd7e6');
      }
    }

    this.applyMeleeHitToTeammates(p, false);
  }

  private swingTorchAttack(p: Player) {
    p.torchAttackCooldown = 0.48;
    p.torchSwingTimer = 0.22;
    soundEngine.playChop();

    const range2 = 52 * 52;
    for (const z of this.zombies) {
      if (z.hp <= 0 || z.emergeTimer > 0) continue;
      const dx = z.x - p.x;
      const dy = z.y - p.y;
      if (dx * dx + dy * dy <= range2) {
        z.hp -= 1;
        z.lastHitByPlayerId = p.id;
        z.hitFlash = 0.1;
        z.burnTimer = 3.0;
        z.burnTickTimer = 1.0;
        z.burnDamage = 1;
        const dist = Math.hypot(dx, dy) || 1;
        z.knockX = (dx / dist) * 210;
        z.knockY = (dy / dist) * 210;
        soundEngine.playZombieHit();
        this.spawnHitSparks(z.x, z.y - 12, '#ff9c33');
      }
    }

    this.applyMeleeHitToTeammates(p, true);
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
          helper.score += 50;
          soundEngine.playRevive();
          const theme = PLAYER_COLORS[downed.colorId];
          this.spawnFloatingText(downed.x, downed.y - 32, `P${downed.id} REVIVIDO`, theme?.uiHex ?? '#78e08f');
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
      chopper.treesChopped += 1;
      this.groundCanvas = buildGroundCanvas(
        this.width,
        this.height,
        this.obstacles,
        this.mapSeed,
        this.editorCampfire.x,
        this.editorCampfire.y
      );

      if (this.lastMatchSetup.itemGeneration && this.lastMatchSetup.spawnTreeDrops) {
        this.items.push({
          id: this.nextEntityId++,
          x: Math.max(48, Math.min(this.width - 48, pine.x + (this.matchRng() - 0.5) * 16)),
          y: Math.max(48, Math.min(this.height - 48, pine.y + 16)),
          kind: 'trunk',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: 60,
        });
      }
    }
  }

  private activatePocketEmber(p: Player) {
    if (p.pocketEmbers <= 0) return;
    p.pocketEmbers -= 1;

    const distFire = Math.hypot(p.x - this.editorCampfire.x, p.y - this.editorCampfire.y);
    if (distFire <= 64) {
      const baseAmount = this.fireFuel <= 0 ? REKINDLE_EMBER_FUEL : EMBER_FUEL;
      this.addFuelToCampfire(baseAmount, this.editorCampfire.x, this.editorCampfire.y, p.id);
      this.extinguishedTimer = 0;
      this.darknessDefeatTimer = 0;
      this.autoTorchTriggered = false;
      this.triggerEmberExplosion(this.editorCampfire.x, this.editorCampfire.y, 1, p.id);
    } else {
      this.triggerEmberExplosion(p.x, p.y, 1, p.id);
    }
    this.pushHud(true);
  }

  private triggerEmberExplosion(ox: number, oy: number, multiplier: 1 | 2, actorPlayerId: number | null = null) {
    soundEngine.playEmberPulse();
    if (this.settings.screenShake) {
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
        if (multiplier === 2) {
          z.hp -= 2;
          z.hitFlash = 0.1;
        }
        z.burnTimer = EMBER_BURN_DURATION;
        z.burnTickTimer = 0.2;
        z.burnDamage = multiplier;
        z.repelTimer = EMBER_REPEL_DURATION * multiplier;
        z.repelOriginX = ox;
        z.repelOriginY = oy;
        const dist = Math.hypot(dx, dy) || 1;
        z.knockX = (dx / dist) * 250 * multiplier;
        z.knockY = (dy / dist) * 250 * multiplier;
      }
    }
  }

  private sacrificePlayerToFire(carrier: Player, downed: Player) {
    const cx = this.editorCampfire.x;
    const cy = this.editorCampfire.y;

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
    this.spawnFloatingText(cx, cy - 44, `SACRIFÍCIO P${downed.id}!`, '#47c8ff');
    this.pushHud(true);
  }

  private fireWeapon(p: Player) {
    soundEngine.unlock();
    soundEngine.playShot();

    p.reloadTimer = p.reloadDuration;
    p.recoilOffset = 6.4;
    const pSlotIdx = this.players.indexOf(p);
    if (pSlotIdx >= 0) this.rumblePlayerSlot(pSlotIdx, 55, 0.22, 0.12);
    if (this.settings.screenShake) {
      this.screenShake = Math.max(this.screenShake, 4.0);
    }

    const gunOriginY = p.y - 14;
    const muzzleDist = 24;
    const mx = p.x + Math.cos(p.aimAngle) * muzzleDist;
    const my = gunOriginY + Math.sin(p.aimAngle) * muzzleDist;
    const bulletSpeed = 760;

    this.bullets.push({
      ownerPlayerId: p.id,
      x: mx,
      y: my,
      prevX: mx,
      prevY: my,
      vx: Math.cos(p.aimAngle) * bulletSpeed,
      vy: Math.sin(p.aimAngle) * bulletSpeed,
      life: SHOOT_MAX_RANGE / bulletSpeed,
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

    for (const b of this.bullets) {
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
          this.spawnHitSparks(b.x, b.y, obs.kind === 'rock' ? '#b0bac9' : '#855836');
          break;
        }
      }
      if (hitSolid) continue;

      if (ffActive) {
        let hitTeammate = false;
        for (const pl of this.players) {
          if (pl.id === b.ownerPlayerId || !pl.alive || pl.invulnTimer > 0) continue;
          const dx = b.x - pl.x;
          const dy = b.y - (pl.y - 12);
          if (dx * dx + dy * dy <= 15 * 15) {
            hitTeammate = true;
            this.damagePlayerByAmount(pl, 1, b.prevX, b.prevY, b.ownerPlayerId);
            break;
          }
        }
        if (hitTeammate) continue;
      }

      let hitZombie: Zombie | null = null;
      for (const z of this.zombies) {
        if (z.emergeTimer > 0) continue;
        const dx = b.x - z.x;
        const dy = b.y - (z.y - 12);
        if (dx * dx + dy * dy <= 19 * 19) {
          hitZombie = z;
          break;
        }
      }

      if (hitZombie) {
        hitZombie.hp -= 1;
        hitZombie.lastHitByPlayerId = b.ownerPlayerId;
        hitZombie.hitFlash = 0.09;
        const mag = Math.hypot(b.vx, b.vy) || 1;
        hitZombie.knockX = (b.vx / mag) * 170;
        hitZombie.knockY = (b.vy / mag) * 170;
        soundEngine.playZombieHit();
        this.spawnHitSparks(hitZombie.x, hitZombie.y - 12, hitZombie.kind === 'gnawer' ? '#d9a45b' : '#76b058');
        continue;
      }

      alive.push(b);
    }

    this.bullets = alive;
  }

  private startHordeForMilestone(milestone: NightMilestone, progress: number) {
    const coopScale = 1 + (this.activePlayerCount - 1) * 0.35;
    const baseSize = 3 + Math.floor(progress * 8);
    this.currentHordeRemainingToSpawn = Math.min(
      milestone.maxConcurrent,
      Math.max(3, Math.round(baseSize * coopScale))
    );
    this.spawnTimer = 0.08;
  }

  private updateSpawner(dt: number) {
    const progress = Math.max(0, Math.min(1, this.roundElapsed / this.roundDurationSeconds));
    const hourIndex = Math.min(8, Math.floor(progress * 9));
    const milestone = getNightMilestone(hourIndex);
    const phase = getNightPhase(hourIndex);

    if (this.waveBreakTimer > 0) {
      this.waveBreakTimer = Math.max(0, this.waveBreakTimer - dt);
      if (this.waveBreakTimer === 0) {
        this.currentWaveTotalHordes =
          phase === 'dusk' ? 3 : phase === 'midnight' ? (this.matchRng() < 0.5 ? 3 : 4) : 4;
        this.currentWaveHordeIndex = 1;
        this.wavePostSpawnWait = 0;
        this.startHordeForMilestone(milestone, progress);
        this.pushHud(true);
      }
      return;
    }

    if (this.hordeGapTimer > 0) {
      this.hordeGapTimer = Math.max(0, this.hordeGapTimer - dt);
      if (this.hordeGapTimer === 0) {
        if (this.currentWaveHordeIndex === 0) {
          this.currentWaveTotalHordes = phase === 'dusk' ? 3 : 4;
          this.currentWaveHordeIndex = 1;
        } else {
          this.currentWaveHordeIndex += 1;
        }
        this.wavePostSpawnWait = 0;
        this.startHordeForMilestone(milestone, progress);
      }
      return;
    }

    if (this.currentHordeRemainingToSpawn > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const fastRate = phase === 'dawn_hours' ? 0.38 : phase === 'midnight' ? 0.55 : 0.85;
        this.spawnTimer = fastRate + this.matchRng() * 0.35;

        if (this.zombies.length < milestone.maxConcurrent) {
          const burst =
            phase === 'dawn_hours' && this.currentHordeRemainingToSpawn > 1 && this.zombies.length + 1 < milestone.maxConcurrent
              ? 2
              : 1;
          for (let i = 0; i < burst; i++) {
            if (this.currentHordeRemainingToSpawn > 0 && this.zombies.length < milestone.maxConcurrent) {
              this.spawnZombie(progress);
              this.currentHordeRemainingToSpawn -= 1;
            }
          }
        }
      }
      return;
    }

    if (this.currentWaveHordeIndex < this.currentWaveTotalHordes) {
      this.completedHordes += 1;
      this.hordeGapTimer = phase === 'dusk' ? 3.8 : phase === 'midnight' ? 2.8 : 1.9;
      return;
    }

    this.wavePostSpawnWait += dt;
    if (this.zombies.length === 0 || this.wavePostSpawnWait >= 8.0) {
      this.completedHordes += 1;
      this.waveBreakTimer = 8.0 + this.matchRng() * 7.0;
      this.pushHud(true);
    }
  }

  private spawnZombie(nightProgress: number) {
    let sx = 0;
    let sy = 0;
    let emergeFromGround = false;

    if (this.activeMatchMode === 'custom') {
      // Build / Custom maps must strictly spawn ONLY at placed zombie spawns
      if (this.editorZombieSpawns.length === 0) {
        return;
      }
      const idx = this.activeZombieSpawnIndex++ % this.editorZombieSpawns.length;
      const node = this.editorZombieSpawns[idx];
      sx = node.x + (this.matchRng() - 0.5) * 24;
      sy = node.y + (this.matchRng() - 0.5) * 24;
      emergeFromGround = this.fireFuel <= 0;
    } else if (this.fireFuel <= 0) {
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

    const baseSpeed = 44 + nightProgress * 24 + this.matchRng() * 6;
    this.zombies.push({
      id: this.nextEntityId++,
      kind: 'normal',
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      hp: 1,
      speed: baseSpeed,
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
    });
  }

  private findNearestLivingPlayer(zx: number, zy: number): Player | null {
    let best: Player | null = null;
    let bestD2 = Infinity;
    for (const p of this.players) {
      if (!p.alive) continue;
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
    const survivors: Zombie[] = [];

    for (const z of this.zombies) {
      if (z.hitFlash > 0) {
        z.hitFlash = Math.max(0, z.hitFlash - dt);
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

      if (z.repelTimer > 0) {
        z.repelTimer = Math.max(0, z.repelTimer - dt);
        const rdx = z.x - z.repelOriginX;
        const rdy = z.y - z.repelOriginY;
        const rdist = Math.hypot(rdx, rdy) || 1;
        z.vx = (rdx / rdist) * z.speed * 1.45;
        z.vy = (rdy / rdist) * z.speed * 1.45;
      } else if (z.kind === 'gnawer') {
        if (z.stolenFuel > 0) {
          const edgeX = z.x < this.width / 2 ? -44 : this.width + 44;
          const edgeY = z.y < this.height / 2 ? -44 : this.height + 44;
          const dx = edgeX - z.x;
          const dy = edgeY - z.y;
          const d = Math.hypot(dx, dy) || 1;
          z.vx = (dx / d) * z.speed * 1.15;
          z.vy = (dy / d) * z.speed * 1.15;
          if (z.x < -28 || z.x > this.width + 28 || z.y < -28 || z.y > this.height + 28) {
            continue;
          }
        } else {
          let targetWoodpile: { x: number; y: number; fuel: number } | null = null;
          let bestWoodDist = Infinity;
          for (const wp of this.matchWoodpiles) {
            if (wp.fuel < BRANCH_FUEL) continue;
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
              const take = Math.min(targetWoodpile.fuel, BRANCH_FUEL);
              targetWoodpile.fuel -= take;
              z.stolenFuel = take;
              this.pushHud(true);
            } else {
              z.vx = (dx / d) * z.speed;
              z.vy = (dy / d) * z.speed;
            }
          } else {
            const fuelIdx = this.items.findIndex((it) => it.kind === 'branch' || it.kind === 'trunk');
            if (fuelIdx >= 0) {
              const targetItem = this.items[fuelIdx];
              const dx = targetItem.x - z.x;
              const dy = targetItem.y - z.y;
              const d = Math.hypot(dx, dy) || 1;
              if (d <= 24) {
                this.items.splice(fuelIdx, 1);
                z.stolenFuel = targetItem.kind === 'trunk' ? TRUNK_FUEL : BRANCH_FUEL;
              } else {
                z.vx = (dx / d) * z.speed;
                z.vy = (dy / d) * z.speed;
              }
            } else {
              const target = this.findNearestLivingPlayer(z.x, z.y);
              if (target) {
                const dx = target.x - z.x;
                const dy = target.y - z.y;
                const d = Math.hypot(dx, dy) || 1;
                z.vx = (dx / d) * z.speed;
                z.vy = (dy / d) * z.speed;
              }
            }
          }
        }
      } else {
        const target = this.findNearestLivingPlayer(z.x, z.y);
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

      z.walkPhase += dt * (z.kind === 'gnawer' ? 12 : 7.5);
      z.x += (z.vx + z.knockX) * dt;
      z.y += (z.vy + z.knockY) * dt;

      z.knockX *= Math.pow(0.01, dt);
      z.knockY *= Math.pow(0.01, dt);

      for (const other of survivors) {
        if (other.emergeTimer > 0) continue;
        const sdx = z.x - other.x;
        const sdy = z.y - other.y;
        const sd2 = sdx * sdx + sdy * sdy;
        if (sd2 > 0 && sd2 < 400) {
          const sd = Math.sqrt(sd2);
          const push = (20 - sd) * 0.35;
          z.x += (sdx / sd) * push;
          z.y += (sdy / sd) * push;
        }
      }

      // Zombie AI ignores scenic obstacles (trees, rocks, stumps, bushes) to path straight toward target
      this.resolveSolidCollisions(z, 10, false);

      if (z.repelTimer <= 0 && (z.kind === 'normal' || z.stolenFuel === 0)) {
        for (const p of this.players) {
          if (!p.alive || p.invulnTimer > 0 || z.hp <= 0) continue;
          const pdx = p.x - z.x;
          const pdy = p.y - z.y;
          if (pdx * pdx + pdy * pdy < 21 * 21) {
            this.damagePlayer(p, z);
            break;
          }
        }
      }

      survivors.push(z);
    }

    this.zombies = survivors;
  }

  private handleZombieDeath(z: Zombie) {
    this.kills += 1;
    if (z.lastHitByPlayerId !== null) {
      const killer = this.players.find((pl) => pl.id === z.lastHitByPlayerId);
      if (killer) {
        killer.kills += 1;
        killer.score += ZOMBIE_SCORE_VALUES[z.kind] ?? 10;
      }
    }

    for (let i = 0; i < 9; i++) {
      this.particles.push({
        x: z.x + (Math.random() - 0.5) * 8,
        y: z.y - 8,
        z: 4 + Math.random() * 12,
        vx: (Math.random() - 0.5) * 140,
        vy: (Math.random() - 0.5) * 110,
        vz: 36 + Math.random() * 60,
        color: z.kind === 'gnawer' ? '#b88754' : i % 3 === 0 ? '#87b874' : '#3a4a42',
        size: i % 2 === 0 ? 4 : 2,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        kind: 'blood',
      });
    }

    if (!this.lastMatchSetup.zombieDrops) return;

    const ix = Math.max(44, Math.min(this.width - 44, z.x));
    const iy = Math.max(48, Math.min(this.height - 44, z.y));

    if (z.kind === 'gnawer' && z.stolenFuel > 0) {
      this.items.push({
        id: this.nextEntityId++,
        x: ix,
        y: iy,
        kind: z.stolenFuel >= TRUNK_FUEL ? 'trunk' : 'branch',
        bobPhase: this.matchRng() * Math.PI * 2,
        life: 45,
      });
      return;
    }

    if (!this.lastMatchSetup.itemGeneration) return;

    const roll = this.matchRng();
    if (roll < 0.08) {
      if (this.lastMatchSetup.spawnEmbers) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'ember',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: 40,
        });
      }
    } else if (roll < 0.14) {
      this.items.push({
        id: this.nextEntityId++,
        x: ix,
        y: iy,
        kind: 'torch',
        bobPhase: this.matchRng() * Math.PI * 2,
        life: 40,
      });
    } else if (roll < 0.44) {
      if (this.lastMatchSetup.spawnZombieRemnants) {
        this.items.push({
          id: this.nextEntityId++,
          x: ix,
          y: iy,
          kind: 'drop',
          bobPhase: this.matchRng() * Math.PI * 2,
          life: 30,
        });
      }
    }
  }

  private damagePlayerByAmount(
    p: Player,
    amount: number,
    srcX: number,
    srcY: number,
    attackerPlayerId: number | null = null
  ) {
    p.hp = Math.max(0, p.hp - amount);
    p.invulnTimer = 1.1;
    const hurtIdx = this.players.indexOf(p);
    if (hurtIdx >= 0) this.rumblePlayerSlot(hurtIdx, 160, 0.5, 0.7);
    if (this.settings.screenShake) {
      this.screenShake = 9.0;
    }
    soundEngine.playPlayerHurt();

    if (attackerPlayerId !== null && attackerPlayerId !== p.id) {
      p.lastFriendlyHitByPlayerId = attackerPlayerId;
      const attacker = this.players.find((pl) => pl.id === attackerPlayerId);
      if (attacker) {
        attacker.friendlyFireDamage += amount;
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
          attacker.friendlyFireKills += 1;
          attacker.score -= 50;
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

      if (this.players.length > 1) {
        p.downed = true;
        const anyAlive = this.players.some((pl) => pl.alive);
        if (!anyAlive) {
          this.triggerGameOver('fallen');
          return;
        } else {
          const theme = PLAYER_COLORS[p.colorId];
          this.spawnFloatingText(p.x, p.y - 32, `P${p.id} CAIU`, theme?.uiHex ?? '#ff6b6b');
        }
      } else {
        p.eliminated = true;
        this.spawnPlayerDeathBones(p);
        this.triggerGameOver('fallen');
        return;
      }
    }
    this.pushHud(true);
  }

  private damagePlayer(p: Player, attacker: Zombie) {
    const dx = attacker.x - p.x;
    const dy = attacker.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    attacker.knockX = (dx / dist) * 220;
    attacker.knockY = (dy / dist) * 220;
    this.damagePlayerByAmount(p, 1, attacker.x, attacker.y, null);
  }

  private canPlayerCarryKind(p: Player, kind: DropKind): boolean {
    if (!p.alive) return false;
    if (kind === 'branch' || kind === 'drop') return p.carriedBranches < MAX_BRANCHES;
    if (kind === 'trunk') return p.carriedTrunks < 1 && p.carryingPlayerId === null;
    if (kind === 'torch') return p.pocketTorches < 2;
    return true;
  }

  private giveKindToPlayer(p: Player, kind: DropKind) {
    let feedbackText = '+1';
    if (kind === 'trunk') {
      p.carriedTrunks += 1;
      soundEngine.playPickup(2);
      feedbackText = `+1 (${p.carriedTrunks}/1)`;
    } else if (kind === 'ember') {
      p.pocketEmbers += 1;
      soundEngine.playFireLevelUp();
      feedbackText = `+1`;
    } else if (kind === 'torch') {
      p.pocketTorches += 1;
      soundEngine.playPickup(1);
      feedbackText = `+1 (${p.pocketTorches}/2)`;
    } else {
      p.carriedBranches = Math.min(MAX_BRANCHES, p.carriedBranches + 1);
      soundEngine.playPickup(p.carriedBranches - 1);
      feedbackText = `+1 (${p.carriedBranches}/${MAX_BRANCHES})`;
    }
    this.floatingTexts.push({
      x: p.x,
      y: p.y - 24,
      text: feedbackText,
      color: kind === 'ember' ? '#ffae42' : kind === 'torch' ? '#ffe066' : '#52e07c',
      life: 0.9,
      maxLife: 0.9,
      icon: kind,
    });
  }

  private dropOrPassItem(p: Player) {
    let dropKind: DropKind | null = null;
    if (p.carriedTrunks > 0) {
      p.carriedTrunks -= 1;
      dropKind = 'trunk';
    } else if (p.carriedBranches > 0) {
      p.carriedBranches -= 1;
      dropKind = 'branch';
    } else if (p.pocketEmbers > 0) {
      p.pocketEmbers -= 1;
      dropKind = 'ember';
    } else if (p.pocketTorches > 0) {
      p.pocketTorches -= 1;
      dropKind = 'torch';
    }
    if (!dropKind) return;

    let receiver: Player | null = null;
    let bestD2 = 68 * 68;
    for (const other of this.players) {
      if (other.id === p.id || !this.canPlayerCarryKind(other, dropKind)) continue;
      const dx = other.x - p.x;
      const dy = other.y - p.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        receiver = other;
      }
    }

    if (receiver) {
      this.giveKindToPlayer(receiver, dropKind);
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        this.particles.push({
          x: p.x + (receiver.x - p.x) * t,
          y: p.y - 12 + (receiver.y - p.y) * t,
          z: 8,
          vx: (Math.random() - 0.5) * 32,
          vy: (Math.random() - 0.5) * 32,
          vz: 36,
          color: '#ffd269',
          size: 2,
          life: 0.3,
          maxLife: 0.3,
          kind: 'spark',
        });
      }
      this.pushHud(true);
      return;
    }

    const dx = Math.cos(p.aimAngle) * 24;
    const dy = Math.sin(p.aimAngle) * 24;
    this.items.push({
      id: this.nextEntityId++,
      x: Math.max(44, Math.min(this.width - 44, p.x + dx)),
      y: Math.max(48, Math.min(this.height - 44, p.y + dy)),
      kind: dropKind,
      bobPhase: Math.random() * Math.PI * 2,
      life: 45,
      ignorePlayerId: p.id,
      ignoreTimer: 0.85,
    });
    soundEngine.playPickup(0);
    this.pushHud(true);
  }

  private updateItems(dt: number) {
    if (this.lastMatchSetup.itemGeneration) {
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

      this.torchSpawnTimer -= dt;
      if (this.torchSpawnTimer <= 0) {
        this.torchSpawnTimer = TORCH_SPAWN_INTERVAL;
        const hasTorchOnGround = this.items.some((i) => i.kind === 'torch');
        if (!hasTorchOnGround) {
          this.spawnRandomItem('torch');
        }
      }
    }

    const remaining: DropItem[] = [];

    for (const item of this.items) {
      item.life -= dt;
      if (item.life <= 0) continue;

      if (item.ignoreTimer && item.ignoreTimer > 0) {
        item.ignoreTimer = Math.max(0, item.ignoreTimer - dt);
        if (item.ignoreTimer === 0) item.ignorePlayerId = undefined;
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
  }

  private spawnRandomItem(kind: DropKind) {
    const cx = this.editorCampfire.x;
    const cy = this.editorCampfire.y;

    for (let attempt = 0; attempt < 14; attempt++) {
      const angle = this.matchRng() * Math.PI * 2;
      const dist = 92 + this.matchRng() * Math.min(this.width * 0.36, this.height * 0.36);
      const lx = Math.max(56, Math.min(this.width - 56, cx + Math.cos(angle) * dist));
      const ly = Math.max(56, Math.min(this.height - 56, cy + Math.sin(angle) * dist));

      const blocked = this.obstacles.some((o) => {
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
          life: kind === 'ember' || kind === 'torch' ? 50 : 45,
        });
        return;
      }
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
          item.kind === 'ember' || item.kind === 'torch'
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
    const cx = this.editorCampfire.x;
    const cy = this.editorCampfire.y;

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

      const dxC = p.x - cx;
      const dyC = p.y - cy;
      const isCollidingCampfire = dxC * dxC + dyC * dyC <= 45 * 45;

      if (!isCollidingCampfire) {
        p.feedFrames = 0;
        continue;
      }

      if (this.fireFuel <= 0 && p.pocketEmbers > 0) {
        this.activatePocketEmber(p);
        continue;
      }

      if (p.carriedTrunks <= 0 && p.carriedBranches <= 0) {
        p.feedFrames = 0;
        continue;
      }

      p.feedFrames += dt * 60;
      while (p.feedFrames >= FEED_FRAMES_PER_ITEM && (p.carriedTrunks > 0 || p.carriedBranches > 0)) {
        p.feedFrames -= FEED_FRAMES_PER_ITEM;
        if (p.carriedTrunks > 0) {
          p.carriedTrunks -= 1;
          this.addFuelToCampfire(TRUNK_FUEL, cx, cy, p.id);
        } else if (p.carriedBranches > 0) {
          p.carriedBranches -= 1;
          this.addFuelToCampfire(BRANCH_FUEL, cx, cy, p.id);
        }
      }

      if (p.carriedTrunks <= 0 && p.carriedBranches <= 0) {
        p.feedFrames = 0;
      }
    }
  }

  private addFuelToCampfire(amount: number, cx: number, cy: number, actorPlayerId: number | null = null) {
    const prevStage = getFireStage(this.fireFuel);
    const prevFuel = this.fireFuel;
    const wasExtinguished = prevFuel <= 0;
    this.fireFuel = Math.min(MAX_FIRE_FUEL, prevFuel + amount);
    const nextStage = getFireStage(this.fireFuel);
    const reachedMax = this.fireFuel >= MAX_FIRE_FUEL;
    const added = Math.max(0, Math.round(this.fireFuel - prevFuel));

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
        actor.score += Math.round(amount * 2);
        if (wasExtinguished && this.fireFuel > 0) {
          actor.rekindles += 1;
          actor.score += 150;
        }
      }
    }

    if (nextStage.id !== prevStage.id && this.fireFuel > prevFuel) {
      soundEngine.playFireLevelUp();
    } else {
      soundEngine.playPickup(2);
    }

    for (let i = 0; i < 10; i++) {
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 16,
        y: cy - 6,
        z: 6,
        vx: (Math.random() - 0.5) * 84,
        vy: (Math.random() - 0.5) * 52,
        vz: 52 + Math.random() * 60,
        color: this.blueFlameTimer > 0 ? (i % 2 === 0 ? '#c4f5ff' : '#38b6ff') : i % 2 === 0 ? '#fff08a' : '#ff8c29',
        size: 3,
        life: 0.45,
        maxLife: 0.45,
        kind: 'ember',
      });
    }

    this.pushHud(true);
  }

  private resolveSolidCollisions(entity: { x: number; y: number }, radius: number, includeObstacles = true) {
    const cx = this.editorCampfire.x;
    const cy = this.editorCampfire.y;
    const fireR = 23;
    let dx = entity.x - cx;
    let dy = entity.y - cy;
    let d2 = dx * dx + dy * dy;
    const minFire = fireR + radius;
    if (d2 < minFire * minFire && d2 > 0.001) {
      const d = Math.sqrt(d2);
      entity.x = cx + (dx / d) * minFire;
      entity.y = cy + (dy / d) * minFire;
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

    if (this.settings.screenShake && this.screenShake > 0.1) {
      const sx = Math.round((Math.random() - 0.5) * this.screenShake);
      const sy = Math.round((Math.random() - 0.5) * this.screenShake);
      ctx.translate(sx, sy);
    }

    if (this.groundCanvas) {
      ctx.drawImage(this.groundCanvas, 0, 0);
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
    }

    const cx = this.editorCampfire.x;
    const cy = this.editorCampfire.y;
    const isCoop = this.isCoopSession();
    const isBlueFlame = this.blueFlameTimer > 0 && this.status !== 'EDITOR' && this.status !== 'TITLE';

    type DrawEntry = { y: number; draw: () => void };
    const drawList: DrawEntry[] = [];

    drawList.push({
      y: cy,
      draw: () =>
        drawCampfire(
          ctx,
          cx,
          cy,
          this.status === 'EDITOR' || this.status === 'TITLE' ? MAX_FIRE_FUEL : this.fireFuel,
          this.time,
          isBlueFlame
        ),
    });

    const woodpilesToDraw =
      this.status === 'EDITOR' || this.status === 'TITLE'
        ? this.editorWoodpiles.map((w) => ({ x: w.x, y: w.y, fuel: 36 }))
        : this.matchWoodpiles;
    for (const wp of woodpilesToDraw) {
      drawList.push({
        y: wp.y,
        draw: () => drawWoodpile(ctx, wp.x, wp.y, wp.fuel),
      });
    }

    for (const obs of this.obstacles) {
      drawList.push({
        y: obs.y,
        draw: () => drawObstacle(ctx, obs),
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
            ctx.fillText('Z', Math.round(zs.x), Math.round(zs.y) - 16);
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
              this.time
            );
          },
        });
      }
    }

    if (this.status !== 'TITLE' && this.status !== 'EDITOR') {
      for (const p of this.players) {
        const carried =
          p.carryingPlayerId !== null
            ? this.players.find((pl) => pl.id === p.carryingPlayerId)?.colorId
            : undefined;
        drawList.push({
          y: p.y,
          draw: () => drawPlayer(ctx, p, this.time, isCoop, carried),
        });
      }
    }

    for (const z of this.zombies) {
      drawList.push({
        y: z.y,
        draw: () => drawZombie(ctx, z, this.time),
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const entry of drawList) {
      entry.draw();
    }

    for (const b of this.bullets) {
      drawBullet(ctx, b);
    }
    for (const p of this.particles) {
      drawParticle(ctx, p);
    }
    drawLightPulses(ctx, this.lightPulses);

    const lightPlayers =
      this.status === 'EDITOR'
        ? [
            { x: cx, y: cy, radius: 120 },
            ...this.editorWoodpiles.map((w) => ({ x: w.x, y: w.y, radius: 68 })),
            ...this.editorPlayerSpawns.map((p) => ({ x: p.x, y: p.y, radius: 72 })),
            ...this.editorZombieSpawns.map((z) => ({ x: z.x, y: z.y, radius: 60 })),
            ...this.editorGnawers.map((g) => ({ x: g.x, y: g.y, radius: 52 })),
          ]
        : this.players
            .filter((p) => p.alive)
            .map((p) => {
              const baseR =
                p.torchActive && p.torchTimer > 0
                  ? TORCH_LIGHT_RADIUS
                  : this.fireFuel <= 0
                    ? DARK_UNLIT_PLAYER_RADIUS
                    : LIT_FIRE_PLAYER_RADIUS;
              return {
                x: p.x,
                y: p.y,
                radius: Math.max(16, baseR),
              };
            });

    const activeFuel =
      this.status === 'EDITOR' || this.status === 'TITLE' ? MAX_FIRE_FUEL : this.fireFuel;
    const activeStage = getFireStage(activeFuel);

    this.lightRenderer.render(
      ctx,
      this.width,
      this.height,
      cx,
      cy,
      lightPlayers,
      activeStage.radius,
      activeFuel,
      this.lightPulses,
      this.time,
      this.dawnFactor,
      isBlueFlame
    );

    if (this.status === 'EDITOR') {
      ctx.save();
      ctx.strokeStyle = '#ffcf70';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.status === 'PLAYING') {
      let activeFeedProgress = 0;
      let activeHasItems = false;
      for (const p of this.players) {
        if (!p.alive) continue;
        if (this.fireFuel <= 0 && p.rekindleProgress > 0) {
          activeFeedProgress = Math.max(activeFeedProgress, p.rekindleProgress / REKINDLE_TORCH_DURATION);
          activeHasItems = true;
        } else if ((p.carriedTrunks > 0 || p.carriedBranches > 0) && p.feedFrames > activeFeedProgress * FEED_FRAMES_PER_ITEM) {
          activeFeedProgress = p.feedFrames / FEED_FRAMES_PER_ITEM;
          activeHasItems = true;
        }
      }
      drawCampfireFeedBar(ctx, cx, cy, activeFeedProgress, activeHasItems);
    }

    if (this.settings.hudDisplayMode !== 'clean') {
      ctx.font = 'bold 10px "Press Start 2P", monospace';
      ctx.textBaseline = 'middle';
      for (const ft of this.floatingTexts) {
        const progress = 1 - Math.max(0, Math.min(1, ft.life / ft.maxLife));
        // Quick full-opacity appear (first 15%), smooth fade out afterwards
        const alpha = progress < 0.15 ? 1 : Math.max(0, 1 - (progress - 0.15) / 0.85);
        ctx.globalAlpha = alpha;
        const rx = Math.round(ft.x);
        const ry = Math.round(ft.y);
        if (ft.icon) {
          const textW = ctx.measureText(ft.text).width;
          const iconSize = 14;
          const gap = 4;
          const totalW = iconSize + gap + textW;
          const startX = Math.round(rx - totalW / 2);
          drawFloatingIcon(ctx, ft.icon, startX + iconSize / 2, ry - 1);
          ctx.textAlign = 'left';
          const tx = startX + iconSize + gap;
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
          ctx.fillStyle = ft.color;
          ctx.fillText(ft.text, rx, ry);
        }
        ctx.globalAlpha = 1;
      }
      ctx.textBaseline = 'alphabetic';
    }

    if (
      this.status === 'EDITOR' &&
      this.activeEditorTool !== 'select' &&
      this.editorPointerOver
    ) {
      this.drawEditorCursorPreview(ctx, this.activeEditorTool, this.mouseX, this.mouseY);
    }

    if (
      this.status === 'PLAYING' &&
      !this.isTouchMode &&
      this.settings.aimMode === 'mouse' &&
      this.activePlayerCount === 1
    ) {
      const p1 = this.players[0];
      if (p1 && p1.alive && p1.carriedTrunks === 0) {
        drawCrosshair(ctx, this.mouseX, this.mouseY, p1.reloadTimer, p1.reloadDuration);
      }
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
      ctx.fillText('Z', mx, my - 16);
    } else if (tool === 'gnawer') {
      drawZombie(
        ctx,
        {
          id: 0,
          kind: 'gnawer',
          x: mx,
          y: my,
          vx: 1,
          vy: 0,
          hp: 2,
          speed: 76,
          walkPhase: this.time * 4,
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
        this.time
      );
    } else if (tool === 'pine' || tool === 'rock' || tool === 'stump' || tool === 'bush') {
      const r = tool === 'pine' ? 18 : tool === 'rock' ? 14 : tool === 'bush' ? 12 : 10;
      drawObstacle(ctx, { x: mx, y: my, radius: r, kind: tool, variant: 0 });
    } else if (tool === 'branch' || tool === 'trunk' || tool === 'ember' || tool === 'torch') {
      drawDropItem(
        ctx,
        { id: 0, x: mx, y: my, kind: tool, bobPhase: 0, life: 99 },
        this.time
      );
    }

    ctx.restore();
  }
}
