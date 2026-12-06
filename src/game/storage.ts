import { ArenaPreset, ArenaPresetLayout, PersistedGameData } from './types';

const PRESETS_KEY = 'midnight_guys_arena_presets_v1';
const GAME_DATA_KEY = 'midnight_guys_game_data_v1';

export function loadArenaPresets(): ArenaPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ArenaPreset =>
        Boolean(item && typeof item.id === 'string' && typeof item.name === 'string' && item.layout?.campfire)
    );
  } catch {
    return [];
  }
}

export function saveArenaPreset(
  name: string,
  layout: ArenaPresetLayout,
  existingId?: string,
  previewDataUrl?: string
): ArenaPreset[] {
  const trimmed = name.trim() || 'Arena Personalizada';
  const current = loadArenaPresets();
  const now = Date.now();

  if (existingId) {
    const idx = current.findIndex((p) => p.id === existingId);
    if (idx >= 0) {
      current[idx] = {
        ...current[idx],
        name: trimmed,
        updatedAt: now,
        previewDataUrl: previewDataUrl ?? current[idx].previewDataUrl,
        layout: structuredClone(layout),
      };
      persistPresets(current);
      return current;
    }
  }

  const preset: ArenaPreset = {
    id: `preset_${now}_${Math.floor(Math.random() * 1000)}`,
    name: trimmed,
    createdAt: now,
    updatedAt: now,
    previewDataUrl,
    layout: structuredClone(layout),
  };
  const updated = [preset, ...current];
  persistPresets(updated);
  return updated;
}

export function deleteArenaPreset(presetId: string): ArenaPreset[] {
  const updated = loadArenaPresets().filter((p) => p.id !== presetId);
  persistPresets(updated);
  return updated;
}

function persistPresets(presets: ArenaPreset[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // ignore storage quota errors
  }
}

export function loadPersistedGameData(): PersistedGameData {
  const fallback: PersistedGameData = {
    totalMatchesPlayed: 0,
    totalWins: 0,
    totalKills: 0,
    lastPlayedAt: 0,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(GAME_DATA_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedGameData>;
    return {
      totalMatchesPlayed:
        typeof parsed.totalMatchesPlayed === 'number' && parsed.totalMatchesPlayed >= 0
          ? parsed.totalMatchesPlayed
          : 0,
      totalWins:
        typeof parsed.totalWins === 'number' && parsed.totalWins >= 0 ? parsed.totalWins : 0,
      totalKills:
        typeof parsed.totalKills === 'number' && parsed.totalKills >= 0 ? parsed.totalKills : 0,
      lastPlayedAt:
        typeof parsed.lastPlayedAt === 'number' && parsed.lastPlayedAt >= 0 ? parsed.lastPlayedAt : 0,
    };
  } catch {
    return fallback;
  }
}

export function recordMatchData(won: boolean, kills: number): PersistedGameData {
  const current = loadPersistedGameData();
  const next: PersistedGameData = {
    totalMatchesPlayed: current.totalMatchesPlayed + 1,
    totalWins: current.totalWins + (won ? 1 : 0),
    totalKills: current.totalKills + Math.max(0, Math.floor(kills)),
    lastPlayedAt: Date.now(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(GAME_DATA_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

const LAST_TITLE_ARENA_KEY = 'midnight_guys_last_title_arena_v1';

export interface LastTitleArena {
  kind: 'forest' | 'graveyard' | 'city' | 'custom';
  seedText: string;
  layout?: ArenaPresetLayout;
}

export function loadLastTitleArena(): LastTitleArena | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_TITLE_ARENA_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastTitleArena>;
    if (
      parsed.kind !== 'forest' &&
      parsed.kind !== 'graveyard' &&
      parsed.kind !== 'city' &&
      parsed.kind !== 'custom'
    ) {
      return null;
    }
    return {
      kind: parsed.kind,
      seedText: typeof parsed.seedText === 'string' ? parsed.seedText : '',
      layout: parsed.layout,
    };
  } catch {
    return null;
  }
}

export function saveLastTitleArena(arena: LastTitleArena): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_TITLE_ARENA_KEY, JSON.stringify(arena));
  } catch {
    // ignore storage errors
  }
}

