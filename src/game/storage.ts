import {
  ArenaPreset,
  ArenaPresetLayout,
  CampaignAreaId,
  DlcId,
  DlcSlotNumber,
  PersistedGameData,
  StageProgressData,
} from './types';

const PRESETS_KEY = 'midnight_guys_arena_presets_v1';
const GAME_DATA_KEY = 'midnight_guys_game_data_v1';
const STAGE_PROGRESS_KEY = 'midnight_guys_stage_progress_v1';

/**
 * Enquanto os níveis estão em teste, todos os 6 estágios de cada mapa ficam liberados.
 * Basta alterar para `false` quando quiser ativar o bloqueio progressivo cinzento.
 */
export const UNLOCK_ALL_STAGES_FOR_NOW = false;
export const CEMETERY_UNLOCK_STARS_REQUIRED = 3;
export const CEMETERY_MAX_STARS = 7;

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

function getDefaultStageProgress(): StageProgressData {
  return {
    clearedStages: {
      clearing_1: [],
      pines_2: [],
      heart_3: [],
    },
    clearedDlcs: {
      clearing_1: [],
      pines_2: [],
      heart_3: [],
    },
    playedDlcs: {
      clearing_1: [],
      pines_2: [],
      heart_3: [],
    },
    graveyardBestStars: {},
    graveyardBestTimeSeconds: {},
  };
}

export function loadStageProgress(): StageProgressData {
  const fallback = getDefaultStageProgress();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STAGE_PROGRESS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StageProgressData>;
    const sanitizeStageArray = (arr: unknown): number[] =>
      Array.isArray(arr)
        ? Array.from(
            new Set(
              arr.filter(
                (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 6
              )
            )
          ).sort((a, b) => a - b)
        : [];
    const sanitizeDlcArray = (arr: unknown): number[] =>
      Array.isArray(arr)
        ? Array.from(
            new Set(
              arr.filter(
                (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 3
              )
            )
          ).sort((a, b) => a - b)
        : [];
    const graveyardBestStars: Record<number, number> = {};
    if (parsed.graveyardBestStars && typeof parsed.graveyardBestStars === 'object') {
      for (let s = 1; s <= 6; s++) {
        const val = (parsed.graveyardBestStars as Record<string, unknown>)[String(s)];
        if (typeof val === 'number' && Number.isFinite(val)) {
          graveyardBestStars[s] = Math.max(0, Math.min(CEMETERY_MAX_STARS, Math.floor(val)));
        }
      }
    }
    const graveyardBestTimeSeconds: Record<number, number> = {};
    if (parsed.graveyardBestTimeSeconds && typeof parsed.graveyardBestTimeSeconds === 'object') {
      for (let s = 1; s <= 6; s++) {
        const val = (parsed.graveyardBestTimeSeconds as Record<string, unknown>)[String(s)];
        if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
          graveyardBestTimeSeconds[s] = Math.max(0, Math.floor(val));
        }
      }
    }
    return {
      clearedStages: {
        clearing_1: sanitizeStageArray(parsed.clearedStages?.clearing_1),
        pines_2: sanitizeStageArray(parsed.clearedStages?.pines_2),
        heart_3: sanitizeStageArray(parsed.clearedStages?.heart_3),
      },
      clearedDlcs: {
        clearing_1: sanitizeDlcArray(parsed.clearedDlcs?.clearing_1),
        pines_2: sanitizeDlcArray(parsed.clearedDlcs?.pines_2),
        heart_3: sanitizeDlcArray(parsed.clearedDlcs?.heart_3),
      },
      playedDlcs: {
        clearing_1: sanitizeDlcArray(parsed.playedDlcs?.clearing_1),
        pines_2: sanitizeDlcArray(parsed.playedDlcs?.pines_2),
        heart_3: sanitizeDlcArray(parsed.playedDlcs?.heart_3),
      },
      graveyardBestStars,
      graveyardBestTimeSeconds,
      allUnlocked: Boolean(parsed.allUnlocked),
    };
  } catch {
    return fallback;
  }
}

function persistStageProgress(data: StageProgressData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STAGE_PROGRESS_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export function recordCampaignStageClear(areaId: CampaignAreaId, stage: number): StageProgressData {
  const cleanStage = Math.max(1, Math.min(6, Math.floor(stage)));
  const current = loadStageProgress();
  const existing = current.clearedStages[areaId] ?? [];
  if (!existing.includes(cleanStage)) {
    current.clearedStages[areaId] = [...existing, cleanStage].sort((a, b) => a - b);
    persistStageProgress(current);
  }
  return current;
}

export function recordCampaignDlcClear(
  areaId: CampaignAreaId,
  slot: DlcSlotNumber
): StageProgressData {
  const cleanSlot = Math.max(1, Math.min(3, Math.floor(slot))) as DlcSlotNumber;
  const current = loadStageProgress();
  const clearedDlcs = current.clearedDlcs ?? {
    clearing_1: [],
    pines_2: [],
    heart_3: [],
  };
  const existing = clearedDlcs[areaId] ?? [];
  if (!existing.includes(cleanSlot)) {
    current.clearedDlcs = {
      ...clearedDlcs,
      [areaId]: [...existing, cleanSlot].sort((a, b) => a - b),
    };
    persistStageProgress(current);
  }
  return current;
}

export function recordCampaignDlcPlayed(
  areaId: CampaignAreaId,
  slot: DlcSlotNumber
): StageProgressData {
  const cleanSlot = Math.max(1, Math.min(3, Math.floor(slot))) as DlcSlotNumber;
  const current = loadStageProgress();
  const playedDlcs = current.playedDlcs ?? {
    clearing_1: [],
    pines_2: [],
    heart_3: [],
  };
  const existing = playedDlcs[areaId] ?? [];
  if (!existing.includes(cleanSlot)) {
    current.playedDlcs = {
      ...playedDlcs,
      [areaId]: [...existing, cleanSlot].sort((a, b) => a - b),
    };
    persistStageProgress(current);
  }
  return current;
}

export function recordGraveyardStageStars(stage: number, starsEarned: number): StageProgressData {
  const cleanStage = Math.max(1, Math.min(6, Math.floor(stage)));
  const cleanStars = Math.max(0, Math.min(CEMETERY_MAX_STARS, Math.floor(starsEarned)));
  const current = loadStageProgress();
  const prevStars = current.graveyardBestStars[cleanStage] ?? 0;
  let changed = false;
  if (cleanStars > prevStars) {
    current.graveyardBestStars[cleanStage] = cleanStars;
    changed = true;
  }
  if (
    cleanStars >= CEMETERY_UNLOCK_STARS_REQUIRED &&
    !current.clearedStages.clearing_1.includes(cleanStage)
  ) {
    current.clearedStages.clearing_1 = [...current.clearedStages.clearing_1, cleanStage].sort(
      (a, b) => a - b
    );
    changed = true;
  }
  if (changed) {
    persistStageProgress(current);
  }
  return current;
}

export function recordGraveyardStageTime(stage: number, elapsedSeconds: number): StageProgressData {
  const cleanStage = Math.max(1, Math.min(6, Math.floor(stage)));
  const cleanSeconds = Math.max(0, Math.floor(elapsedSeconds));
  const current = loadStageProgress();
  if (cleanSeconds <= 0) return current;
  const bestMap = current.graveyardBestTimeSeconds ?? {};
  const prevSeconds = bestMap[cleanStage] ?? 0;
  if (cleanSeconds > prevSeconds) {
    current.graveyardBestTimeSeconds = {
      ...bestMap,
      [cleanStage]: cleanSeconds,
    };
    persistStageProgress(current);
  }
  return current;
}

export function isCampaignStageNaturallyUnlocked(
  areaId: CampaignAreaId,
  stage: number,
  progress: StageProgressData
): boolean {
  if (stage <= 1) return true;
  const prevStage = stage - 1;
  if (areaId === 'clearing_1') {
    return (
      (progress.graveyardBestStars[prevStage] ?? 0) >= CEMETERY_UNLOCK_STARS_REQUIRED ||
      progress.clearedStages.clearing_1.includes(prevStage)
    );
  }
  return (progress.clearedStages[areaId] ?? []).includes(prevStage);
}

export function isAreaCompleted(
  areaId: CampaignAreaId,
  progress: StageProgressData
): boolean {
  const cleared = progress.clearedStages[areaId] ?? [];
  return [1, 2, 3, 4, 5, 6].every((s) => cleared.includes(s));
}

export function isAreaUnlocked(
  areaId: CampaignAreaId,
  progress: StageProgressData
): boolean {
  if (UNLOCK_ALL_STAGES_FOR_NOW || progress.allUnlocked) return true;
  if (areaId === 'pines_2') return true;
  if (areaId === 'heart_3') {
    return isAreaCompleted('pines_2', progress);
  }
  return isAreaCompleted('heart_3', progress);
}

export function isCampaignStageUnlocked(
  areaId: CampaignAreaId,
  stage: number,
  progress: StageProgressData
): boolean {
  if (UNLOCK_ALL_STAGES_FOR_NOW || progress.allUnlocked) return true;
  if (!isAreaUnlocked(areaId, progress)) return false;
  return isCampaignStageNaturallyUnlocked(areaId, stage, progress);
}

export function isDurationChangeUnlocked(progress: StageProgressData): boolean {
  if (UNLOCK_ALL_STAGES_FOR_NOW || progress.allUnlocked) return true;
  return isAreaCompleted('heart_3', progress);
}

export function isJessicaUnlocked(progress: StageProgressData): boolean {
  if (progress.allUnlocked) return true;
  return Boolean(progress.clearedDlcs?.pines_2?.includes(3));
}

export function setAllCampaignStagesUnlocked(enabled: boolean): StageProgressData {
  const current = loadStageProgress();
  current.allUnlocked = Boolean(enabled);
  persistStageProgress(current);
  return current;
}

export function unlockAllCampaignStages(): StageProgressData {
  return setAllCampaignStagesUnlocked(true);
}

const WORLD_MAP_LIT_AREAS_KEY = 'midnight_guys_world_map_lit_areas_v1';

export function loadWorldMapLitAreas(): CampaignAreaId[] {
  if (typeof window === 'undefined') return ['pines_2'];
  try {
    const raw = window.localStorage.getItem(WORLD_MAP_LIT_AREAS_KEY);
    if (!raw) return ['pines_2'];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return ['pines_2'];
    const valid = parsed.filter(
      (id): id is CampaignAreaId => id === 'pines_2' || id === 'heart_3' || id === 'clearing_1'
    );
    if (!valid.includes('pines_2')) valid.unshift('pines_2');
    return Array.from(new Set(valid));
  } catch {
    return ['pines_2'];
  }
}

export function markWorldMapAreaLit(areaId: CampaignAreaId): CampaignAreaId[] {
  const current = loadWorldMapLitAreas();
  if (!current.includes(areaId)) {
    const next = [...current, areaId];
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(WORLD_MAP_LIT_AREAS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
    }
    return next;
  }
  return current;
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

const SEEN_UNLOCKED_DLCS_KEY = 'midnight_guys_seen_unlocked_dlcs_v1';

export function loadSeenUnlockedDlcs(): DlcId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SEEN_UNLOCKED_DLCS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(parsed.filter((id): id is DlcId => typeof id === 'string' && id.includes('_dlc_')))
    );
  } catch {
    return [];
  }
}

export function markDlcsSeenUnlocked(dlcIds: DlcId[]): DlcId[] {
  const current = loadSeenUnlockedDlcs();
  const next = Array.from(new Set([...current, ...dlcIds]));
  if (next.length !== current.length && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SEEN_UNLOCKED_DLCS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}
