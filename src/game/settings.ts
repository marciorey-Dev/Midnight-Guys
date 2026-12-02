import {
  AchievementDef,
  AchievementId,
  EnemyKind,
  GameSettings,
  ModifierId,
  ModifierMeta,
  PlayerColorId,
  PlayerColorTheme,
  TalentChoice,
  TalentId,
} from './types';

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

export interface TalentMeta {
  id: TalentId;
  label: string;
  shortTag: string;
  icon: string;
  desc: string;
}

export const TALENT_LIST: TalentMeta[] = [
  {
    id: 'lumberjack',
    label: 'Lenhador',
    shortTag: 'LENH',
    icon: '🪓',
    desc: 'Corta 40% mais rápido e carrega até 2 troncos (lento com 2)',
  },
  {
    id: 'igniter',
    label: 'Acendedor',
    shortTag: 'ACEN',
    icon: '🔥',
    desc: 'Combustível dá +15% de fogo e tocha dura +30%',
  },
  {
    id: 'scout',
    label: 'Batedor',
    shortTag: 'BATE',
    icon: '👁️',
    desc: '+10% velocidade e vê zumbis +20 px no escuro',
  },
  {
    id: 'squire',
    label: 'Escudeiro',
    shortTag: 'ESCU',
    icon: '🛡️',
    desc: 'Revive em 1,5s e começa com +1 coração máximo',
  },
];

export const TALENT_BY_ID: Record<TalentId, TalentMeta> = {
  lumberjack: TALENT_LIST[0],
  igniter: TALENT_LIST[1],
  scout: TALENT_LIST[2],
  squire: TALENT_LIST[3],
};

export const TALENT_CHOICES: Array<{ id: TalentChoice; label: string; icon: string }> = [
  { id: 'random', label: 'Aleatório', icon: '🎲' },
  ...TALENT_LIST.map((t) => ({ id: t.id, label: t.label, icon: t.icon })),
];

export const MODIFIERS_LIST: ModifierMeta[] = [
  {
    id: 'long_night',
    label: 'Noite longa',
    desc: '90s reais por hora de jogo.',
    ashesBonus: 0.2,
  },
  {
    id: 'fast_zombies',
    label: 'Zumbis rápidos',
    desc: '+25% de velocidade dos zumbis.',
    ashesBonus: 0.2,
  },
  {
    id: 'friendly_fire',
    label: 'Fogo amigo',
    desc: 'Ataques diretos machucam aliados.',
    ashesBonus: 0.25,
  },
  {
    id: 'melee_only',
    label: 'Só corpo a corpo',
    desc: 'Sem arco/tiro; apenas machado e tocha.',
    ashesBonus: 0.35,
  },
  {
    id: 'deep_darkness',
    label: 'Escuridão profunda',
    desc: 'Raios de luz reduzidos em 40%.',
    ashesBonus: 0.25,
  },
  {
    id: 'single_spawn',
    label: 'Spawn único',
    desc: 'Apenas 1 portão ativo com hordas enormes.',
    ashesBonus: 0.2,
  },
  {
    id: 'no_torches',
    label: 'Sem tochas',
    desc: 'Tochas não existem; reacenda só com Brasa rara.',
    ashesBonus: 0.4,
  },
];

export const MODIFIER_BY_ID: Record<ModifierId, ModifierMeta> = Object.fromEntries(
  MODIFIERS_LIST.map((m) => [m.id, m])
) as Record<ModifierId, ModifierMeta>;

export const MAX_ACTIVE_MODIFIERS = 3;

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

export const ACHIEVEMENTS_LIST: AchievementDef[] = [
  {
    id: 'pyromaniac',
    label: 'Pirômano',
    desc: 'Sobreviver ao amanhecer sem nunca alimentar a fogueira acima do estágio pequeno.',
    icon: '🔥',
  },
  {
    id: 'in_the_dark',
    label: 'No escuro',
    desc: 'Vencer com a fogueira apagada por mais de 2 horas de jogo.',
    icon: '🌑',
  },
  {
    id: 'necessary_sacrifice',
    label: 'Sacrifício necessário',
    desc: 'Salvar a partida jogando um colega na fogueira.',
    icon: '💙',
  },
  {
    id: 'arrow_collector',
    label: 'Colecionador de flechas',
    desc: 'Terminar vitorioso mantendo os 6 disparos iniciais (0 tiros dados).',
    icon: '🏹',
  },
  {
    id: 'solidarity_wood',
    label: 'Madeira solidária',
    desc: 'Entregar 100 unidades de combustível numa partida.',
    icon: '🪵',
  },
  {
    id: 'no_axe',
    label: 'Sem machado',
    desc: 'Vencer sem cortar nenhuma árvore.',
    icon: '🌲',
  },
];

export const ACHIEVEMENT_BY_ID: Record<AchievementId, AchievementDef> = Object.fromEntries(
  ACHIEVEMENTS_LIST.map((a) => [a.id, a])
) as Record<AchievementId, AchievementDef>;

export const DURATION_OPTIONS = [3, 6, 9, 12, 15];

const STORAGE_KEY = 'midnight_guys_settings_v6';

export function getDefaultSettings(): GameSettings {
  return {
    playerCount: 2,
    aimMode: 'mouse',
    durationMinutes: 9,
    friendlyFire: false,
    talentsEnabled: true,
    selectedModifiers: [],
    players: [
      {
        id: 1,
        colorId: 'red',
        talent: 'random',
        keys: {
          up: 'KeyW',
          down: 'KeyS',
          left: 'KeyA',
          right: 'KeyD',
          shoot: 'Space',
          action: 'KeyC',
          useEmber: 'KeyQ',
          useTorch: 'KeyE',
          dropItem: 'KeyX',
        },
      },
      {
        id: 2,
        colorId: 'blue',
        talent: 'random',
        keys: {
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
      },
      {
        id: 3,
        colorId: 'green',
        talent: 'random',
        keys: {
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
      },
      {
        id: 4,
        colorId: 'gold',
        talent: 'random',
        keys: {
          up: 'KeyT',
          down: 'KeyG',
          left: 'KeyF',
          right: 'KeyH',
          shoot: 'KeyR',
          action: 'KeyY',
          useEmber: 'KeyV',
          useTorch: 'KeyB',
          dropItem: 'KeyZ',
        },
      },
    ],
  };
}

function isValidTalentChoice(val: unknown): val is TalentChoice {
  return val === 'random' || val === 'lumberjack' || val === 'igniter' || val === 'scout' || val === 'squire';
}

export function loadSettings(): GameSettings {
  const defaults = getDefaultSettings();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem('midnight_guys_settings_v5') ||
      window.localStorage.getItem('midnight_guys_settings_v4');
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const playerCount =
      parsed.playerCount && [1, 2, 3, 4].includes(parsed.playerCount)
        ? parsed.playerCount
        : defaults.playerCount;
    const aimMode =
      parsed.aimMode === 'mouse' || parsed.aimMode === 'nearest'
        ? parsed.aimMode
        : 'mouse';
    const durationMinutes =
      typeof parsed.durationMinutes === 'number' && parsed.durationMinutes >= 1 && parsed.durationMinutes <= 30
        ? parsed.durationMinutes
        : defaults.durationMinutes;
    const friendlyFire = typeof parsed.friendlyFire === 'boolean' ? parsed.friendlyFire : defaults.friendlyFire;
    const talentsEnabled = typeof parsed.talentsEnabled === 'boolean' ? parsed.talentsEnabled : defaults.talentsEnabled;
    const selectedModifiers: ModifierId[] = Array.isArray(parsed.selectedModifiers)
      ? parsed.selectedModifiers
          .filter((id): id is ModifierId => Boolean(MODIFIER_BY_ID[id as ModifierId]))
          .slice(0, MAX_ACTIVE_MODIFIERS)
      : [];

    const players = defaults.players.map((def, idx) => {
      const saved = parsed.players?.[idx];
      if (!saved) return def;
      return {
        id: def.id,
        colorId: saved.colorId && PLAYER_COLORS[saved.colorId] ? saved.colorId : def.colorId,
        talent: isValidTalentChoice(saved.talent) ? saved.talent : def.talent,
        keys: {
          up: saved.keys?.up || def.keys.up,
          down: saved.keys?.down || def.keys.down,
          left: saved.keys?.left || def.keys.left,
          right: saved.keys?.right || def.keys.right,
          shoot: saved.keys?.shoot || def.keys.shoot,
          action: saved.keys?.action || def.keys.action,
          useEmber: saved.keys?.useEmber || def.keys.useEmber,
          useTorch: saved.keys?.useTorch || def.keys.useTorch,
          dropItem: saved.keys?.dropItem || def.keys.dropItem,
        },
      };
    });

    return {
      playerCount,
      aimMode,
      durationMinutes,
      friendlyFire,
      talentsEnabled,
      selectedModifiers,
      players,
    };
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
    Comma: ',',
    Tab: 'TAB',
    Backspace: 'BACK',
  };
  return map[code] ?? code.toUpperCase().slice(0, 7);
}
