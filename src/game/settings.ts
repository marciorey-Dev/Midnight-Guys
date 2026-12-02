import { GameSettings, PlayerColorId, PlayerColorTheme } from './types';

export const PLAYER_COLORS: Record<PlayerColorId, PlayerColorTheme> = {
  red: {
    id: 'red',
    label: 'Vermelho',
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
    label: 'Azul',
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
    label: 'Verde',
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
    label: 'Amarelo',
    top: '#d69b27',
    front: '#875c0f',
    highlight: '#f0b848',
    hatTop: '#4d443c',
    hatFront: '#2e2823',
    hatHighlight: '#6e6257',
    uiHex: '#f0b848',
  },
  purple: {
    id: 'purple',
    label: 'Roxo',
    top: '#8c4ed6',
    front: '#502685',
    highlight: '#ab73f0',
    hatTop: '#3a324d',
    hatFront: '#231d30',
    hatHighlight: '#554970',
    uiHex: '#a56ef0',
  },
  cyan: {
    id: 'cyan',
    label: 'Ciano',
    top: '#2ea8b5',
    front: '#18636b',
    highlight: '#4ec7d4',
    hatTop: '#2e4e59',
    hatFront: '#1b3038',
    hatHighlight: '#467382',
    uiHex: '#4ec7d4',
  },
};

export const PLAYER_COLOR_LIST: PlayerColorTheme[] = Object.values(PLAYER_COLORS);

export const DURATION_OPTIONS = [3, 6, 9, 12, 15];

const STORAGE_KEY = 'midnight_guys_settings_v4';

export function getDefaultSettings(): GameSettings {
  return {
    playerCount: 1,
    aimMode: 'mouse',
    durationMinutes: 9,
    players: [
      {
        id: 1,
        colorId: 'red',
        keys: {
          up: 'KeyW',
          down: 'KeyS',
          left: 'KeyA',
          right: 'KeyD',
          shoot: 'Space',
          action: 'KeyC',
          useEmber: 'KeyQ',
          useTorch: 'KeyE',
        },
      },
      {
        id: 2,
        colorId: 'blue',
        keys: {
          up: 'ArrowUp',
          down: 'ArrowDown',
          left: 'ArrowLeft',
          right: 'ArrowRight',
          shoot: 'Enter',
          action: 'ShiftRight',
          useEmber: 'Slash',
          useTorch: 'Period',
        },
      },
      {
        id: 3,
        colorId: 'green',
        keys: {
          up: 'KeyI',
          down: 'KeyK',
          left: 'KeyJ',
          right: 'KeyL',
          shoot: 'KeyO',
          action: 'KeyU',
          useEmber: 'KeyP',
          useTorch: 'KeyM',
        },
      },
      {
        id: 4,
        colorId: 'gold',
        keys: {
          up: 'KeyT',
          down: 'KeyG',
          left: 'KeyF',
          right: 'KeyH',
          shoot: 'KeyR',
          action: 'KeyY',
          useEmber: 'KeyV',
          useTorch: 'KeyB',
        },
      },
    ],
  };
}

export function loadSettings(): GameSettings {
  const defaults = getDefaultSettings();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem('midnight_guys_settings_v3');
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const playerCount =
      parsed.playerCount && [1, 2, 3, 4].includes(parsed.playerCount)
        ? parsed.playerCount
        : defaults.playerCount;
    const aimMode =
      parsed.aimMode === 'mouse' || parsed.aimMode === 'nearest'
        ? parsed.aimMode
        : playerCount > 1
          ? 'nearest'
          : 'mouse';
    const durationMinutes =
      typeof parsed.durationMinutes === 'number' && parsed.durationMinutes >= 1 && parsed.durationMinutes <= 30
        ? parsed.durationMinutes
        : defaults.durationMinutes;

    const players = defaults.players.map((def, idx) => {
      const saved = parsed.players?.[idx];
      if (!saved) return def;
      return {
        id: def.id,
        colorId: saved.colorId && PLAYER_COLORS[saved.colorId] ? saved.colorId : def.colorId,
        keys: {
          up: saved.keys?.up || def.keys.up,
          down: saved.keys?.down || def.keys.down,
          left: saved.keys?.left || def.keys.left,
          right: saved.keys?.right || def.keys.right,
          shoot: saved.keys?.shoot || def.keys.shoot,
          action: saved.keys?.action || def.keys.action,
          useEmber: saved.keys?.useEmber || def.keys.useEmber,
          useTorch: saved.keys?.useTorch || def.keys.useTorch,
        },
      };
    });

    return { playerCount, aimMode, durationMinutes, players };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings: GameSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function formatKeyCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM${code.slice(6)}`;
  const map: Record<string, string> = {
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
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
    Tab: 'TAB',
    Backspace: 'BACK',
  };
  return map[code] ?? code.toUpperCase().slice(0, 7);
}
