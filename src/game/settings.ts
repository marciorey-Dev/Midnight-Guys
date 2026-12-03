import {
  EnemyKind,
  GameSettings,
  MatchSetupConfig,
  PlayerColorId,
  PlayerColorTheme,
  PlayerKeybinds,
} from './types';

export const PLAYER_COLORS: Record<PlayerColorId, PlayerColorTheme> = {
  red: {
    id: 'red',
    name: 'MATEUS',
    archetype: 'GUARDA',
    hatStyle: 'cap',
    top: '#d64533',
    front: '#8c261b',
    highlight: '#eb6752',
    hatTop: '#4a6b3b',
    hatFront: '#2f4725',
    hatHighlight: '#689154',
    uiHex: '#e0533c',
  },
  blue: {
    id: 'blue',
    name: 'LUCAS',
    archetype: 'VIGIA',
    hatStyle: 'beanie',
    top: '#3878d6',
    front: '#1e4685',
    highlight: '#5d9af0',
    hatTop: '#335280',
    hatFront: '#1e3252',
    hatHighlight: '#4b73ad',
    uiHex: '#4f94f0',
  },
  green: {
    id: 'green',
    name: 'CLARA',
    archetype: 'EXPLORADORA',
    hatStyle: 'hood',
    top: '#3ca35c',
    front: '#1f6134',
    highlight: '#5bc47b',
    hatTop: '#6b5335',
    hatFront: '#453420',
    hatHighlight: '#8c6e49',
    uiHex: '#4ec472',
  },
  gold: {
    id: 'gold',
    name: 'BRUNO',
    archetype: 'LENHADOR',
    hatStyle: 'ranger',
    top: '#d69b27',
    front: '#875c0f',
    highlight: '#f0b848',
    hatTop: '#544639',
    hatFront: '#332a22',
    hatHighlight: '#7a6653',
    uiHex: '#f0b848',
  },
};

export const CHARACTER_LIST: PlayerColorTheme[] = [
  PLAYER_COLORS.red,
  PLAYER_COLORS.blue,
  PLAYER_COLORS.green,
  PLAYER_COLORS.gold,
];

export const ZOMBIE_SCORE_VALUES: Record<EnemyKind, number> = {
  normal: 10,
  runner: 15,
  spitter: 20,
  gnawer: 20,
  tracker: 25,
  moth: 25,
  extinguisher: 30,
  brute: 60,
  alpha: 300,
};

export const DURATION_OPTIONS = [3, 6, 9, 12, 15];

const SETTINGS_STORAGE_KEY = 'midnight_guys_settings_v7';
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
      shoot: 'KeyJ',
      action: 'KeyK',
      useEmber: 'KeyL',
      useTorch: 'KeyI',
      dropItem: 'KeyU',
    },
    {
      up: 'ArrowUp',
      down: 'ArrowDown',
      left: 'ArrowLeft',
      right: 'ArrowRight',
      shoot: 'Enter',
      action: 'ShiftRight',
      useEmber: 'Slash',
      useTorch: 'Period',
      dropItem: 'Comma',
    },
    {
      up: 'KeyT',
      down: 'KeyG',
      left: 'KeyF',
      right: 'KeyH',
      shoot: 'KeyY',
      action: 'KeyH',
      useEmber: 'KeyV',
      useTorch: 'KeyB',
      dropItem: 'KeyZ',
    },
    {
      up: 'KeyI',
      down: 'KeyK',
      left: 'KeyJ',
      right: 'KeyL',
      shoot: 'KeyO',
      action: 'KeyU',
      useEmber: 'KeyP',
      useTorch: 'KeyM',
      dropItem: 'KeyN',
    },
  ];
}

export function getDefaultSettings(): GameSettings {
  return {
    aimMode: 'mouse',
    fullscreen: false,
    sfxVolume: 0.8,
    musicVolume: 0.55,
    muted: false,
    screenShake: true,
    showFps: false,
    showFullHud: false,
    pixelOutline: false,
    vsync: true,
    vibration: true,
    playerKeys: getDefaultPlayerKeybinds(),
    playerInputTypes: ['keyboard', 'keyboard', 'keyboard', 'keyboard'],
    gamepadIndices: [0, 1, 2, 3],
  };
}

export function getDefaultMatchSetup(): MatchSetupConfig {
  return {
    mode: 'solo',
    soloCharacter: 'red',
    coopPlayerCount: 2,
    coopCharacters: ['red', 'blue', 'green', 'gold'],
    friendlyFire: false,
    durationMinutes: 9,
    seedText: generateRandomSeed(),
    zombieDrops: true,
    itemGeneration: true,
    spawnEmbers: true,
    spawnZombieRemnants: true,
    spawnBranches: true,
    spawnTrunks: true,
    spawnTreeDrops: true,
  };
}

export function loadSettings(): GameSettings {
  const defaults = getDefaultSettings();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw =
      window.localStorage.getItem(SETTINGS_STORAGE_KEY) ||
      window.localStorage.getItem('midnight_guys_settings_v6');
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<GameSettings> & {
      players?: Array<{ keys?: Partial<PlayerKeybinds> }>;
    };

    const defaultKeys = getDefaultPlayerKeybinds();
    const rawKeysSource = Array.isArray(parsed.playerKeys)
      ? parsed.playerKeys
      : Array.isArray(parsed.players)
        ? parsed.players.map((p) => p?.keys)
        : [];

    const playerKeys = defaultKeys.map((def, idx) => {
      const saved = rawKeysSource[idx];
      if (!saved) return def;
      return {
        up: saved.up || def.up,
        down: saved.down || def.down,
        left: saved.left || def.left,
        right: saved.right || def.right,
        shoot: saved.shoot || def.shoot,
        action: saved.action || def.action,
        useEmber: saved.useEmber || def.useEmber,
        useTorch: saved.useTorch || def.useTorch,
        dropItem: saved.dropItem || def.dropItem,
      };
    });

    return {
      aimMode: parsed.aimMode === 'mouse' || parsed.aimMode === 'nearest' ? parsed.aimMode : defaults.aimMode,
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
      playerInputTypes: Array.isArray(parsed.playerInputTypes) ? parsed.playerInputTypes : defaults.playerInputTypes,
      gamepadIndices: Array.isArray(parsed.gamepadIndices) ? parsed.gamepadIndices : defaults.gamepadIndices,
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings: GameSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

function isValidCharId(val: unknown): val is PlayerColorId {
  return val === 'red' || val === 'blue' || val === 'green' || val === 'gold';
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
        typeof parsed.durationMinutes === 'number' && DURATION_OPTIONS.includes(parsed.durationMinutes)
          ? parsed.durationMinutes
          : defaults.durationMinutes,
      seedText:
        typeof parsed.seedText === 'string' && parsed.seedText.trim().length > 0
          ? parsed.seedText.trim()
          : generateRandomSeed(),
      zombieDrops: typeof parsed.zombieDrops === 'boolean' ? parsed.zombieDrops : defaults.zombieDrops,
      itemGeneration: typeof parsed.itemGeneration === 'boolean' ? parsed.itemGeneration : defaults.itemGeneration,
      spawnEmbers: typeof parsed.spawnEmbers === 'boolean' ? parsed.spawnEmbers : defaults.spawnEmbers,
      spawnZombieRemnants: typeof parsed.spawnZombieRemnants === 'boolean' ? parsed.spawnZombieRemnants : defaults.spawnZombieRemnants,
      spawnBranches: typeof parsed.spawnBranches === 'boolean' ? parsed.spawnBranches : defaults.spawnBranches,
      spawnTrunks: typeof parsed.spawnTrunks === 'boolean' ? parsed.spawnTrunks : defaults.spawnTrunks,
      spawnTreeDrops: typeof parsed.spawnTreeDrops === 'boolean' ? parsed.spawnTreeDrops : defaults.spawnTreeDrops,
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
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM${code.slice(6)}`;
  const map: Record<string, string> = {
    ArrowUp: 'CIMA',
    ArrowDown: 'BAIXO',
    ArrowLeft: 'ESQ',
    ArrowRight: 'DIR',
    Space: 'ESPAÇO',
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
    Tab: 'TAB',
    Backspace: 'BACK',
  };
  return map[code] ?? code.toUpperCase().slice(0, 7);
}
