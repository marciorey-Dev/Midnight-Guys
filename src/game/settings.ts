import {
  BotDifficulty,
  CustomSandboxRules,
  CustomZombieRule,
  EnemyKind,
  GamepadBindings,
  GameSettings,
  MatchModifierId,
  MatchSetupConfig,
  MobileControlId,
  MobileControlsConfig,
  MobileControlSlotLayout,
  PlayerColorId,
  PlayerColorTheme,
  PlayerInputMode,
  PlayerKeybinds,
  WeaponId,
} from './types';
import { isEnglish, normalizeLanguage, setLanguage, tx } from './i18n';
import { isValidWeaponId, normalizeInitialArmoryWeapon } from './weapons';
import { ZOMBIE_CATALOG } from './zombies';

export const PLAYER_COLORS: Record<PlayerColorId, PlayerColorTheme> = {
  red: {
    id: 'red',
    name: 'JEAN',
    archetype: 'GUARDA',
    hatStyle: 'cap',
    top: '#d64533',
    front: '#8c261b',
    highlight: '#f0715b',
    hatTop: '#9c4b28',
    hatFront: '#592410',
    hatHighlight: '#c46a3f',
    uiHex: '#e0533c',
  },
  blue: {
    id: 'blue',
    name: 'ELLEN',
    archetype: 'VIGIA',
    hatStyle: 'beanie',
    top: '#3878d6',
    front: '#1e4685',
    highlight: '#5d9af0',
    hatTop: '#c97d36',
    hatFront: '#6e3916',
    hatHighlight: '#ebb264',
    uiHex: '#4f94f0',
  },
  green: {
    id: 'green',
    name: 'STEVE',
    archetype: 'ATLETA',
    hatStyle: 'hood',
    top: '#5ea619',
    front: '#17660e',
    highlight: '#ffd926',
    hatTop: '#a6532c',
    hatFront: '#5c2812',
    hatHighlight: '#cc7346',
    uiHex: '#4ec472',
  },
  gold: {
    id: 'gold',
    name: 'TOBI',
    archetype: 'LENHADOR',
    hatStyle: 'ranger',
    top: '#d69b27',
    front: '#875c0f',
    highlight: '#f2c14e',
    hatTop: '#2a2e3b',
    hatFront: '#14171f',
    hatHighlight: '#474f66',
    uiHex: '#f0b848',
  },
  jessica: {
    id: 'jessica',
    name: 'JESSICA',
    archetype: 'CORREDORA',
    hatStyle: 'cap',
    top: '#cf4826',
    front: '#85250e',
    highlight: '#ff8a5c',
    hatTop: '#b5381b',
    hatFront: '#631909',
    hatHighlight: '#e85d35',
    uiHex: '#ff7648',
  },
  asriel: {
    id: 'asriel',
    name: 'ASRIEL',
    archetype: 'REBELDE',
    hatStyle: 'cap',
    top: '#2b394d',
    front: '#17202e',
    highlight: '#e3cf86',
    hatTop: '#e3cf86',
    hatFront: '#a8924d',
    hatHighlight: '#fff1b8',
    uiHex: '#9fb8d4',
  },
  couda: {
    id: 'couda',
    name: 'COUDA',
    archetype: 'TÁTICO',
    hatStyle: 'hood',
    top: '#24b8a6',
    front: '#136b61',
    highlight: '#5cf2df',
    hatTop: '#242933',
    hatFront: '#14171f',
    hatHighlight: '#3f4759',
    uiHex: '#2ee0c5',
  },
  mike: {
    id: 'mike',
    name: 'MIKE',
    archetype: 'EXPLORADOR',
    hatStyle: 'cap',
    top: '#cfa028',
    front: '#856010',
    highlight: '#f2c952',
    hatTop: '#d45824',
    hatFront: '#87310f',
    hatHighlight: '#f57e42',
    uiHex: '#f08224',
  },
  jade: {
    id: 'jade',
    name: 'JADE',
    archetype: 'BATEDORA',
    hatStyle: 'hood',
    top: '#9d3dc7',
    front: '#5c1d78',
    highlight: '#d678ff',
    hatTop: '#c95628',
    hatFront: '#7d2f12',
    hatHighlight: '#f07846',
    uiHex: '#b954eb',
  },
  rin: {
    id: 'rin',
    name: 'RIN',
    archetype: 'SOMBRA',
    hatStyle: 'hood',
    top: '#343945',
    front: '#1c2029',
    highlight: '#525b6e',
    hatTop: '#9c2235',
    hatFront: '#59101c',
    hatHighlight: '#d93852',
    uiHex: '#d9344f',
  },
};

export const CHARACTER_LIST: PlayerColorTheme[] = [
  PLAYER_COLORS.red,
  PLAYER_COLORS.blue,
  PLAYER_COLORS.green,
  PLAYER_COLORS.gold,
  PLAYER_COLORS.jessica,
  PLAYER_COLORS.asriel,
  PLAYER_COLORS.couda,
  PLAYER_COLORS.mike,
  PLAYER_COLORS.jade,
  PLAYER_COLORS.rin,
];

const EN_ARCHETYPES: Record<PlayerColorId, string> = {
  red: 'WARDEN',
  blue: 'WATCHER',
  green: 'ATHLETE',
  gold: 'LUMBERJACK',
  jessica: 'RUNNER',
  asriel: 'REBEL',
  couda: 'TACTICAL',
  mike: 'EXPLORER',
  jade: 'SCOUT',
  rin: 'SHADOW',
};

export function getPlayerArchetype(colorId: PlayerColorId): string {
  if (isEnglish()) {
    return EN_ARCHETYPES[colorId] ?? PLAYER_COLORS[colorId]?.archetype ?? '';
  }
  return PLAYER_COLORS[colorId]?.archetype ?? '';
}

export const ZOMBIE_SCORE_VALUES: Record<EnemyKind, number> = {
  normal: ZOMBIE_CATALOG.normal.points,
  runner: ZOMBIE_CATALOG.runner.points,
  gnawer: ZOMBIE_CATALOG.gnawer.points,
  spitter: ZOMBIE_CATALOG.spitter.points,
  tracker: ZOMBIE_CATALOG.tracker.points,
  brute: ZOMBIE_CATALOG.brute.points,
  extinguisher: ZOMBIE_CATALOG.extinguisher.points,
};

export const DURATION_OPTIONS = [3, 6, 9, 12, 15];

const SETTINGS_STORAGE_KEY = 'midnight_guys_settings_v10';
const MATCH_SETUP_STORAGE_KEY = 'midnight_guys_match_setup_v1';

export function generateRandomSeed(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return String(num);
}

export function hashSeedString(seedText: string): number {
  const clean = seedText.trim();
  if (/^\d+$/.test(clean)) {
    const parsed = parseInt(clean, 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed >>> 0;
  }
  let h = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
}

export function getDefaultPlayerKeybinds(): PlayerKeybinds[] {
  return [
    {
      up: 'KeyW',
      down: 'KeyS',
      left: 'KeyA',
      right: 'KeyD',
      shoot: 'KeyF',
      action: 'KeyG',
      useEmber: 'KeyR',
    },
    {
      up: 'ArrowUp',
      down: 'ArrowDown',
      left: 'ArrowLeft',
      right: 'ArrowRight',
      shoot: 'Numpad1',
      action: 'Numpad2',
      useEmber: 'Numpad3',
    },
    {
      up: 'KeyI',
      down: 'KeyK',
      left: 'KeyJ',
      right: 'KeyL',
      shoot: 'KeyU',
      action: 'KeyO',
      useEmber: 'KeyP',
    },
    {
      up: 'Numpad8',
      down: 'Numpad5',
      left: 'Numpad4',
      right: 'Numpad6',
      shoot: 'Numpad7',
      action: 'Numpad9',
      useEmber: 'NumpadAdd',
    },
  ];
}

export function getDefaultGamepadBindings(): GamepadBindings[] {
  const base = (): GamepadBindings => ({
    shoot: 7,      // RT / R2
    action: 0,     // A / Cross
    useEmber: 3,   // Y / Triangle
    pause: 9,      // Start / Options
  });
  return [base(), base(), base(), base()];
}

export function getDefaultMobileControls(): MobileControlsConfig {
  return {
    moveStyle: 'joystick',
    opacity: 0.92,
    tapAnywhereShoot: false,
    controls: {
      move: { x: 14, y: 74, scale: 1 },
      shoot: { x: 86, y: 76, scale: 1 },
      action: { x: 68, y: 81, scale: 1 },
      ember: { x: 54, y: 83, scale: 1 },
      pause: { x: 92, y: 11, scale: 1 },
    },
  };
}

export function normalizeMobileControls(
  raw?: Partial<MobileControlsConfig> | null
): MobileControlsConfig {
  const def = getDefaultMobileControls();
  const ids: MobileControlId[] = ['move', 'shoot', 'action', 'ember', 'pause'];
  const controls = { ...def.controls };
  for (const id of ids) {
    const src = raw?.controls?.[id];
    const base = def.controls[id];
    const x =
      typeof src?.x === 'number' && Number.isFinite(src.x)
        ? Math.max(6, Math.min(94, Math.round(src.x * 10) / 10))
        : base.x;
    const y =
      typeof src?.y === 'number' && Number.isFinite(src.y)
        ? Math.max(8, Math.min(92, Math.round(src.y * 10) / 10))
        : base.y;
    const scale =
      typeof src?.scale === 'number' && Number.isFinite(src.scale)
        ? Math.max(0.65, Math.min(1.5, Math.round(src.scale * 100) / 100))
        : base.scale;
    controls[id] = { x, y, scale } as MobileControlSlotLayout;
  }
  return {
    moveStyle: raw?.moveStyle === 'dpad' ? 'dpad' : 'joystick',
    opacity:
      typeof raw?.opacity === 'number' && Number.isFinite(raw.opacity)
        ? Math.max(0.4, Math.min(1, Math.round(raw.opacity * 100) / 100))
        : def.opacity,
    tapAnywhereShoot: typeof raw?.tapAnywhereShoot === 'boolean' ? raw.tapAnywhereShoot : false,
    controls,
  };
}

export function getDefaultSettings(): GameSettings {
  return {
    language: 'pt-BR',
    aimMode: 'nearest',
    fullscreen: false,
    sfxVolume: 0.8,
    musicVolume: 1,
    muted: false,
    screenShake: true,
    showFps: false,
    showFullHud: false,
    pixelOutline: false,
    vsync: true,
    vibration: true,
    playerKeys: getDefaultPlayerKeybinds(),
    playerInputTypes: ['auto', 'auto', 'auto', 'auto'],
    gamepadIndices: [0, 1, 2, 3],
    gamepadBindings: getDefaultGamepadBindings(),
    gamepadProfile: 'auto',
    gamepadDeadzone: 0.2,
    uiScaleMode: 'auto',
    uiScale: 1,
    mobileControls: getDefaultMobileControls(),
  };
}

export function getUiScaleBounds(isMobile: boolean): { min: number; max: number } {
  return isMobile ? { min: 0.7, max: 1.25 } : { min: 0.75, max: 1.45 };
}

export function clampUiScale(value: number, isMobile: boolean): number {
  const { min, max } = getUiScaleBounds(isMobile);
  const clamped = Math.max(min, Math.min(max, value));
  return Math.round(clamped * 100) / 100;
}

export function computeAutoUiScale(
  viewportWidth: number,
  viewportHeight: number,
  isMobile: boolean
): number {
  const w = Math.max(320, viewportWidth || 1280);
  const h = Math.max(240, viewportHeight || 720);
  if (isMobile) {
    const raw = Math.min((h / 430) * 0.96, (w / 820) * 1.04);
    const clamped = Math.max(0.75, Math.min(1.15, raw));
    return Math.round(clamped * 100) / 100;
  }
  const ratio = Math.min(w / 1280, h / 720);
  const raw = ratio < 1 ? 1 - (1 - ratio) * 0.65 : 1 + (ratio - 1) * 0.35;
  const clamped = Math.max(0.8, Math.min(1.4, raw));
  return Math.round(clamped * 100) / 100;
}

export function getDefaultMatchSetup(): MatchSetupConfig {
  return {
    mode: 'solo',
    soloCharacter: 'red',
    coopPlayerCount: 2,
    coopCharacters: ['red', 'blue', 'green', 'gold'],
    friendlyFire: false,
    durationMinutes: 3,
    seedText: generateRandomSeed(),
    zombieDrops: true,
    itemGeneration: true,
    spawnEmbers: true,
    spawnZombieRemnants: true,
    spawnBranches: true,
    spawnTrunks: true,
    spawnTreeDrops: true,
    modifiers: [],
    soloWeapon: 'starter',
    coopWeapons: ['starter', 'starter', 'starter', 'starter'],
    selectedAreaId: 'pines_2',
    selectedStage: 1,
    coopBotCount: 0,
    botDifficulty: 'medium',
  };
}

export function getDefaultSandboxRules(
  scenario: 'forest' | 'graveyard' | 'city' = 'forest'
): CustomSandboxRules {
  const defaultZombieRule = (): CustomZombieRule => ({
    enabled: true,
    startHorde: null,
    countPerHorde: null,
  });

  const isGraveyard = scenario === 'graveyard';
  const isCity = scenario === 'city';
  return {
    scenario,
    lightSourceKind: isGraveyard ? 'lamp_post' : 'campfire',
    endlessSurvival: isGraveyard,
    infiniteFire: false,
    noDarknessDefeat: false,
    spawnFromGraves: isGraveyard,
    spawnFromEdges: isCity,
    hordeIntervalSeconds: 4,
    maxConcurrentZombies: null,
    playerMaxHp: 5,
    playerSpeedMultiplier: 1,
    zombieSpeedMultiplier: 1,
    zombieDrops: true,
    itemGeneration: true,
    spawnEmbers: true,
    spawnZombieRemnants: !isGraveyard,
    spawnBranches: !isGraveyard && !isCity,
    spawnTrunks: !isGraveyard && !isCity,
    spawnTreeDrops: !isGraveyard && !isCity,
    spawnMatches: isGraveyard,
    spawnCharcoal: isGraveyard || isCity,
    spawnHearts: isGraveyard,
    allowSnowstorm: isCity,
    allowRedImpala: isCity,
    gameMode: 'survival',
    battleAimPolicy: 'nearest',
    battleWinRule: 'timed',
    battleBotCount: 3,
    coopBotCount: 0,
    botDifficulty: 'medium',
    zombieRules: {
      normal: defaultZombieRule(),
      runner: defaultZombieRule(),
      gnawer: defaultZombieRule(),
      spitter: defaultZombieRule(),
      tracker: defaultZombieRule(),
      brute: defaultZombieRule(),
      extinguisher: defaultZombieRule(),
    },
  };
}

export function normalizeSandboxRules(
  partial?: Partial<CustomSandboxRules> | null,
  fallbackScenario: 'forest' | 'graveyard' | 'city' = 'forest'
): CustomSandboxRules {
  const scenario =
    partial?.scenario === 'graveyard'
      ? 'graveyard'
      : partial?.scenario === 'city'
        ? 'city'
        : partial?.scenario === 'forest'
          ? 'forest'
          : fallbackScenario;
  const def = getDefaultSandboxRules(scenario);
  const zombieKinds: EnemyKind[] = [
    'normal',
    'runner',
    'gnawer',
    'spitter',
    'tracker',
    'brute',
    'extinguisher',
  ];
  const zombieRules = { ...def.zombieRules };
  for (const kind of zombieKinds) {
    const rawRule = partial?.zombieRules?.[kind];
    if (rawRule) {
      zombieRules[kind] = {
        enabled: typeof rawRule.enabled === 'boolean' ? rawRule.enabled : true,
        startHorde:
          typeof rawRule.startHorde === 'number' && Number.isFinite(rawRule.startHorde)
            ? Math.max(1, Math.min(20, Math.round(rawRule.startHorde)))
            : null,
        countPerHorde:
          typeof rawRule.countPerHorde === 'number' && Number.isFinite(rawRule.countPerHorde)
            ? Math.max(0, Math.min(30, Math.round(rawRule.countPerHorde)))
            : null,
      };
    }
  }

  return {
    scenario,
    lightSourceKind:
      partial?.lightSourceKind === 'lamp_post' || partial?.lightSourceKind === 'campfire'
        ? partial.lightSourceKind
        : def.lightSourceKind,
    endlessSurvival:
      typeof partial?.endlessSurvival === 'boolean' ? partial.endlessSurvival : def.endlessSurvival,
    infiniteFire:
      typeof partial?.infiniteFire === 'boolean' ? partial.infiniteFire : def.infiniteFire,
    noDarknessDefeat:
      typeof partial?.noDarknessDefeat === 'boolean' ? partial.noDarknessDefeat : def.noDarknessDefeat,
    spawnFromGraves:
      typeof partial?.spawnFromGraves === 'boolean' ? partial.spawnFromGraves : def.spawnFromGraves,
    spawnFromEdges:
      typeof partial?.spawnFromEdges === 'boolean' ? partial.spawnFromEdges : def.spawnFromEdges,
    hordeIntervalSeconds:
      typeof partial?.hordeIntervalSeconds === 'number' && Number.isFinite(partial.hordeIntervalSeconds)
        ? Math.max(1, Math.min(20, Math.round(partial.hordeIntervalSeconds)))
        : def.hordeIntervalSeconds,
    maxConcurrentZombies:
      typeof partial?.maxConcurrentZombies === 'number' && Number.isFinite(partial.maxConcurrentZombies)
        ? Math.max(4, Math.min(60, Math.round(partial.maxConcurrentZombies)))
        : null,
    playerMaxHp:
      typeof partial?.playerMaxHp === 'number' && Number.isFinite(partial.playerMaxHp)
        ? Math.max(1, Math.min(10, Math.round(partial.playerMaxHp)))
        : def.playerMaxHp,
    playerSpeedMultiplier:
      typeof partial?.playerSpeedMultiplier === 'number' &&
      partial.playerSpeedMultiplier >= 0.5 &&
      partial.playerSpeedMultiplier <= 2
        ? partial.playerSpeedMultiplier
        : def.playerSpeedMultiplier,
    zombieSpeedMultiplier:
      typeof partial?.zombieSpeedMultiplier === 'number' &&
      partial.zombieSpeedMultiplier >= 0.5 &&
      partial.zombieSpeedMultiplier <= 2
        ? partial.zombieSpeedMultiplier
        : def.zombieSpeedMultiplier,
    zombieDrops: typeof partial?.zombieDrops === 'boolean' ? partial.zombieDrops : def.zombieDrops,
    itemGeneration:
      typeof partial?.itemGeneration === 'boolean' ? partial.itemGeneration : def.itemGeneration,
    spawnEmbers: typeof partial?.spawnEmbers === 'boolean' ? partial.spawnEmbers : def.spawnEmbers,
    spawnZombieRemnants:
      typeof partial?.spawnZombieRemnants === 'boolean'
        ? partial.spawnZombieRemnants
        : def.spawnZombieRemnants,
    spawnBranches:
      typeof partial?.spawnBranches === 'boolean' ? partial.spawnBranches : def.spawnBranches,
    spawnTrunks: typeof partial?.spawnTrunks === 'boolean' ? partial.spawnTrunks : def.spawnTrunks,
    spawnTreeDrops:
      typeof partial?.spawnTreeDrops === 'boolean' ? partial.spawnTreeDrops : def.spawnTreeDrops,
    spawnMatches:
      typeof partial?.spawnMatches === 'boolean' ? partial.spawnMatches : def.spawnMatches,
    spawnCharcoal:
      typeof partial?.spawnCharcoal === 'boolean' ? partial.spawnCharcoal : def.spawnCharcoal,
    spawnHearts: typeof partial?.spawnHearts === 'boolean' ? partial.spawnHearts : def.spawnHearts,
    allowSnowstorm:
      typeof partial?.allowSnowstorm === 'boolean' ? partial.allowSnowstorm : def.allowSnowstorm,
    allowRedImpala:
      typeof partial?.allowRedImpala === 'boolean' ? partial.allowRedImpala : def.allowRedImpala,
    gameMode: partial?.gameMode === 'battle' ? 'battle' : 'survival',
    battleAimPolicy: partial?.battleAimPolicy === 'nearest' ? 'nearest' : 'manual',
    battleWinRule: partial?.battleWinRule === 'hardcore' ? 'hardcore' : 'timed',
    battleBotCount:
      partial?.battleBotCount === 1 || partial?.battleBotCount === 2 || partial?.battleBotCount === 3
        ? partial.battleBotCount
        : 3,
    coopBotCount:
      partial?.coopBotCount === 0 ||
      partial?.coopBotCount === 1 ||
      partial?.coopBotCount === 2 ||
      partial?.coopBotCount === 3
        ? partial.coopBotCount
        : 0,
    botDifficulty:
      partial?.botDifficulty === 'easy' ||
      partial?.botDifficulty === 'medium' ||
      partial?.botDifficulty === 'hard' ||
      partial?.botDifficulty === 'extreme'
        ? partial.botDifficulty
        : 'medium',
    zombieRules,
  };
}

export function loadSettings(): GameSettings {
  const defaults = getDefaultSettings();
  if (typeof window === 'undefined') {
    setLanguage(defaults.language);
    return defaults;
  }
  try {
    const rawCurrent = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    const rawV9 = !rawCurrent ? window.localStorage.getItem('midnight_guys_settings_v9') : null;
    const rawLegacy =
      !rawCurrent && !rawV9
        ? window.localStorage.getItem('midnight_guys_settings_v7') ||
          window.localStorage.getItem('midnight_guys_settings_v6')
        : null;
    const raw = rawCurrent || rawV9 || rawLegacy;
    if (!raw) {
      setLanguage(defaults.language);
      return defaults;
    }
    const parsed = JSON.parse(raw) as Partial<GameSettings> & {
      players?: Array<{ keys?: Partial<PlayerKeybinds> }>;
    };

    const defaultKeys = getDefaultPlayerKeybinds();
    let playerKeys = defaultKeys;
    if ((rawCurrent || rawV9) && Array.isArray(parsed.playerKeys)) {
      const usedCodes = new Set<string>();
      playerKeys = defaultKeys.map((def, idx) => {
        const saved = parsed.playerKeys?.[idx];
        if (!saved) return def;
        const fields: Array<keyof PlayerKeybinds> = [
          'up',
          'down',
          'left',
          'right',
          'shoot',
          'action',
          'useEmber',
        ];
        const out = { ...def };
        for (const f of fields) {
          const candidate = saved[f];
          if (typeof candidate === 'string' && candidate && !usedCodes.has(candidate)) {
            out[f] = candidate;
            usedCodes.add(candidate);
          } else if (!usedCodes.has(def[f])) {
            out[f] = def[f];
            usedCodes.add(def[f]);
          }
        }
        return out;
      });
    }

    const defaultGpBindings = getDefaultGamepadBindings();
    const gamepadBindings = defaultGpBindings.map((def, idx) => {
      const saved = Array.isArray(parsed.gamepadBindings) ? parsed.gamepadBindings[idx] : undefined;
      if (!saved) return def;
      const shootBtn = typeof saved.shoot === 'number' ? saved.shoot : def.shoot;
      const actionBtn = typeof saved.action === 'number' ? saved.action : def.action;
      const useEmberBtn = typeof saved.useEmber === 'number' ? saved.useEmber : def.useEmber;
      const pauseBtn = typeof saved.pause === 'number' ? saved.pause : def.pause;
      return {
        shoot: shootBtn,
        action: actionBtn,
        useEmber: useEmberBtn,
        pause: pauseBtn,
      };
    });

    const playerInputTypes: PlayerInputMode[] = [0, 1, 2, 3].map((idx) => {
      const val = Array.isArray(parsed.playerInputTypes) ? parsed.playerInputTypes[idx] : undefined;
      return val === 'keyboard' || val === 'gamepad' || val === 'auto' ? val : 'auto';
    });

    const gamepadIndices = [0, 1, 2, 3].map((idx) => {
      const val = Array.isArray(parsed.gamepadIndices) ? parsed.gamepadIndices[idx] : undefined;
      return typeof val === 'number' && val >= 0 && val <= 7 ? val : idx;
    });

    const language = normalizeLanguage(parsed.language);
    setLanguage(language);

    return {
      language,
      aimMode:
        rawCurrent && (parsed.aimMode === 'mouse' || parsed.aimMode === 'nearest')
          ? parsed.aimMode
          : defaults.aimMode,
      fullscreen: typeof parsed.fullscreen === 'boolean' ? parsed.fullscreen : defaults.fullscreen,
      sfxVolume:
        typeof parsed.sfxVolume === 'number' && parsed.sfxVolume >= 0 && parsed.sfxVolume <= 1
          ? parsed.sfxVolume
          : defaults.sfxVolume,
      musicVolume:
        typeof parsed.musicVolume === 'number' && parsed.musicVolume >= 0 && parsed.musicVolume <= 1
          ? parsed.musicVolume
          : defaults.musicVolume,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : defaults.muted,
      screenShake: typeof parsed.screenShake === 'boolean' ? parsed.screenShake : defaults.screenShake,
      showFps: typeof parsed.showFps === 'boolean' ? parsed.showFps : defaults.showFps,
      showFullHud: typeof parsed.showFullHud === 'boolean' ? parsed.showFullHud : defaults.showFullHud,

      pixelOutline: typeof parsed.pixelOutline === 'boolean' ? parsed.pixelOutline : defaults.pixelOutline,
      vsync: typeof parsed.vsync === 'boolean' ? parsed.vsync : defaults.vsync,
      vibration: typeof parsed.vibration === 'boolean' ? parsed.vibration : defaults.vibration,
      playerKeys,
      playerInputTypes,
      gamepadIndices,
      gamepadBindings,
      gamepadProfile:
        parsed.gamepadProfile === 'xbox' ||
        parsed.gamepadProfile === 'playstation' ||
        parsed.gamepadProfile === 'generic' ||
        parsed.gamepadProfile === 'auto'
          ? parsed.gamepadProfile
          : defaults.gamepadProfile,
      gamepadDeadzone:
        typeof parsed.gamepadDeadzone === 'number' &&
        parsed.gamepadDeadzone >= 0.05 &&
        parsed.gamepadDeadzone <= 0.45
          ? parsed.gamepadDeadzone
          : defaults.gamepadDeadzone,
      uiScaleMode:
        parsed.uiScaleMode === 'manual' || parsed.uiScaleMode === 'auto'
          ? parsed.uiScaleMode
          : defaults.uiScaleMode,
      uiScale:
        typeof parsed.uiScale === 'number' &&
        Number.isFinite(parsed.uiScale) &&
        parsed.uiScale >= 0.65 &&
        parsed.uiScale <= 1.6
          ? Math.round(parsed.uiScale * 100) / 100
          : defaults.uiScale,
      mobileControls: normalizeMobileControls(parsed.mobileControls),
    };
  } catch {
    setLanguage(defaults.language);
    return defaults;
  }
}

export function saveSettings(settings: GameSettings): void {
  setLanguage(settings.language);
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

function isValidCharId(val: unknown): val is PlayerColorId {
  return (
    val === 'red' ||
    val === 'blue' ||
    val === 'green' ||
    val === 'gold' ||
    val === 'jessica' ||
    val === 'asriel' ||
    val === 'couda' ||
    val === 'mike' ||
    val === 'jade' ||
    val === 'rin'
  );
}

export function loadMatchSetup(): MatchSetupConfig {
  const defaults = getDefaultMatchSetup();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(MATCH_SETUP_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<MatchSetupConfig>;

    const coopChars: [PlayerColorId, PlayerColorId, PlayerColorId, PlayerColorId] = [
      'red',
      'blue',
      'green',
      'gold',
    ];
    if (Array.isArray(parsed.coopCharacters)) {
      const used = new Set<PlayerColorId>();
      const allIds: PlayerColorId[] = ['red', 'blue', 'green', 'gold'];
      for (let i = 0; i < 4; i++) {
        const candidate = parsed.coopCharacters[i];
        if (isValidCharId(candidate) && !used.has(candidate)) {
          coopChars[i] = candidate;
          used.add(candidate);
        } else {
          const nextAvail = allIds.find((c) => !used.has(c)) ?? 'red';
          coopChars[i] = nextAvail;
          used.add(nextAvail);
        }
      }
    }

    return {
      mode: parsed.mode === 'coop' ? 'coop' : 'solo',
      soloCharacter: isValidCharId(parsed.soloCharacter) ? parsed.soloCharacter : defaults.soloCharacter,
      coopPlayerCount:
        parsed.coopPlayerCount === 2 || parsed.coopPlayerCount === 3 || parsed.coopPlayerCount === 4
          ? parsed.coopPlayerCount
          : defaults.coopPlayerCount,
      coopCharacters: coopChars,
      friendlyFire: typeof parsed.friendlyFire === 'boolean' ? parsed.friendlyFire : defaults.friendlyFire,
      durationMinutes:
        typeof parsed.durationMinutes === 'number' &&
        (DURATION_OPTIONS.includes(parsed.durationMinutes) || parsed.durationMinutes === 7)
          ? parsed.durationMinutes
          : defaults.durationMinutes,
      seedText: generateRandomSeed(),
      zombieDrops: typeof parsed.zombieDrops === 'boolean' ? parsed.zombieDrops : defaults.zombieDrops,
      itemGeneration: typeof parsed.itemGeneration === 'boolean' ? parsed.itemGeneration : defaults.itemGeneration,
      spawnEmbers: typeof parsed.spawnEmbers === 'boolean' ? parsed.spawnEmbers : defaults.spawnEmbers,
      spawnZombieRemnants: typeof parsed.spawnZombieRemnants === 'boolean' ? parsed.spawnZombieRemnants : defaults.spawnZombieRemnants,
      spawnBranches: typeof parsed.spawnBranches === 'boolean' ? parsed.spawnBranches : defaults.spawnBranches,
      spawnTrunks: typeof parsed.spawnTrunks === 'boolean' ? parsed.spawnTrunks : defaults.spawnTrunks,
      spawnTreeDrops: typeof parsed.spawnTreeDrops === 'boolean' ? parsed.spawnTreeDrops : defaults.spawnTreeDrops,
      modifiers: Array.isArray(parsed.modifiers)
        ? parsed.modifiers.filter(
            (m): m is MatchModifierId =>
              m === 'long_night' ||
              m === 'fast_zombies' ||
              m === 'friendly_fire' ||
              m === 'melee_only' ||
              m === 'deep_darkness' ||
              m === 'single_spawn' ||
              m === 'no_torches'
          )
        : [],
      soloWeapon: normalizeInitialArmoryWeapon(parsed.soloWeapon, 'starter'),
      coopWeapons: Array.isArray(parsed.coopWeapons)
        ? ([0, 1, 2, 3].map((idx) =>
            normalizeInitialArmoryWeapon(parsed.coopWeapons?.[idx], 'starter')
          ) as [WeaponId, WeaponId, WeaponId, WeaponId])
        : ['starter', 'starter', 'starter', 'starter'],
      selectedAreaId:
        parsed.selectedAreaId === 'clearing_1' ||
        parsed.selectedAreaId === 'pines_2' ||
        parsed.selectedAreaId === 'heart_3'
          ? parsed.selectedAreaId
          : 'pines_2',
      selectedStage:
        typeof parsed.selectedStage === 'number' &&
        Number.isInteger(parsed.selectedStage) &&
        parsed.selectedStage >= 1 &&
        parsed.selectedStage <= 6
          ? parsed.selectedStage
          : 1,
      coopBotCount:
        parsed.coopBotCount === 0 ||
        parsed.coopBotCount === 1 ||
        parsed.coopBotCount === 2 ||
        parsed.coopBotCount === 3
          ? parsed.coopBotCount
          : 0,
      botDifficulty: (
        parsed.botDifficulty === 'easy' ||
        parsed.botDifficulty === 'medium' ||
        parsed.botDifficulty === 'hard' ||
        parsed.botDifficulty === 'extreme'
          ? parsed.botDifficulty
          : 'medium'
      ) as BotDifficulty,
    };
  } catch {
    return defaults;
  }
}

export function saveMatchSetup(setup: MatchSetupConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MATCH_SETUP_STORAGE_KEY, JSON.stringify(setup));
  } catch {
    // ignore storage errors
  }
}

export function formatKeyCode(code: string): string {
  if (!code) return tx('SEM TECLA', 'UNBOUND');
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM${code.slice(6)}`;
  const map: Record<string, string> = {
    ArrowUp: tx('CIMA', 'UP'),
    ArrowDown: tx('BAIXO', 'DOWN'),
    ArrowLeft: tx('ESQ', 'LEFT'),
    ArrowRight: tx('DIR', 'RIGHT'),
    Space: tx('ESPAÇO', 'SPACE'),
    Enter: 'ENTER',
    ShiftLeft: 'L-SHIFT',
    ShiftRight: 'R-SHIFT',
    ControlLeft: 'L-CTRL',
    ControlRight: 'R-CTRL',
    AltLeft: 'L-ALT',
    AltRight: 'R-ALT',
    Slash: '/',
    Period: '.',
    Comma: ',',
    Semicolon: ';',
    Tab: 'TAB',
    Backspace: 'BACK',
  };
  return map[code] ?? code.toUpperCase().slice(0, 7);
}
