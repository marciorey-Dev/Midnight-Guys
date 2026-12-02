import { AchievementId, ArenaPreset, ArenaPresetLayout, MetaProgression, RecentRunRecord } from './types';

const PRESETS_KEY = 'midnight_guys_arena_presets_v1';
const RUNS_KEY = 'midnight_guys_recent_runs_v1';
const META_KEY = 'midnight_guys_meta_v1';
const MAX_RECENT_RUNS = 25;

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
  existingId?: string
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

export function loadRecentRuns(): RecentRunRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RUNS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is RecentRunRecord => Boolean(r && typeof r.id === 'string' && typeof r.timestamp === 'number')
    );
  } catch {
    return [];
  }
}

export function appendRecentRun(record: Omit<RecentRunRecord, 'id' | 'timestamp'>): RecentRunRecord[] {
  const now = Date.now();
  const next: RecentRunRecord = {
    ...record,
    id: `run_${now}_${Math.floor(Math.random() * 1000)}`,
    timestamp: now,
  };
  const current = loadRecentRuns();
  const updated = [next, ...current].slice(0, MAX_RECENT_RUNS);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RUNS_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage errors
    }
  }
  return updated;
}

export function clearRecentRuns(): RecentRunRecord[] {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(RUNS_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}

export function loadMetaProgression(): MetaProgression {
  const fallback: MetaProgression = { totalAshes: 0, unlockedAchievements: {} };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(META_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<MetaProgression>;
    return {
      totalAshes: typeof parsed.totalAshes === 'number' && parsed.totalAshes >= 0 ? Math.floor(parsed.totalAshes) : 0,
      unlockedAchievements:
        parsed.unlockedAchievements && typeof parsed.unlockedAchievements === 'object'
          ? parsed.unlockedAchievements
          : {},
    };
  } catch {
    return fallback;
  }
}

export function recordMetaProgression(
  ashesGained: number,
  candidateAchievements: AchievementId[]
): { meta: MetaProgression; newlyUnlocked: AchievementId[] } {
  const current = loadMetaProgression();
  const now = Date.now();
  const newlyUnlocked: AchievementId[] = [];
  const nextUnlocked = { ...current.unlockedAchievements };

  for (const id of candidateAchievements) {
    if (!nextUnlocked[id]) {
      nextUnlocked[id] = now;
      newlyUnlocked.push(id);
    }
  }

  const meta: MetaProgression = {
    totalAshes: current.totalAshes + Math.max(0, Math.floor(ashesGained)),
    unlockedAchievements: nextUnlocked,
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(META_KEY, JSON.stringify(meta));
    } catch {
      // ignore storage errors
    }
  }

  return { meta, newlyUnlocked };
}
