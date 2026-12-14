import { tx } from './i18n';
import {
  ArenaPreset,
  ArenaPresetLayout,
  CampaignAreaId,
  DlcId,
  DlcSlotNumber,
  PersistedGameData,
  PlayerColorId,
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

interface TauriInvokeInternals {
  invoke?: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

interface BrowserWritableFileStream {
  write: (data: string) => Promise<void>;
  close: () => Promise<void>;
}

interface BrowserFileHandle {
  kind: 'file';
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<BrowserWritableFileStream>;
}

interface BrowserDirectoryHandle {
  kind: 'directory';
  name: string;
  getFileHandle: (name: string, options?: { create?: boolean }) => Promise<BrowserFileHandle>;
  removeEntry: (name: string) => Promise<void>;
  values: () => AsyncIterable<BrowserFileHandle | BrowserDirectoryHandle>;
}

let linkedBrowserDirHandle: BrowserDirectoryHandle | null = null;

function getTauriInvoke(): TauriInvokeInternals['invoke'] | null {
  if (typeof window === 'undefined') return null;
  const internals = (window as unknown as { __TAURI_INTERNALS__?: TauriInvokeInternals })
    .__TAURI_INTERNALS__;
  return typeof internals?.invoke === 'function' ? internals.invoke : null;
}

function isTauriDesktop(): boolean {
  if (!getTauriInvoke()) return false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return !/android|iphone|ipad/i.test(ua);
}

function sanitizePresetFileId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 96);
  return cleaned || `arena_${Date.now()}`;
}

function isValidPresetObject(item: unknown): item is ArenaPreset {
  return Boolean(
    item &&
      typeof item === 'object' &&
      typeof (item as ArenaPreset).name === 'string' &&
      (item as ArenaPreset).layout?.campfire
  );
}

function mirrorPresetToStorageTargets(preset: ArenaPreset): void {
  const content = JSON.stringify(preset, null, 2);
  const safeId = sanitizePresetFileId(preset.id);

  const invoke = getTauriInvoke();
  if (invoke && isTauriDesktop()) {
    void invoke('save_arena_file', { id: safeId, content }).catch(() => {
      // ignore disk write error; local cache still holds preset
    });
  }

  if (linkedBrowserDirHandle) {
    void (async () => {
      try {
        const fileHandle = await linkedBrowserDirHandle!.getFileHandle(`${safeId}.json`, {
          create: true,
        });
        const writable = await fileHandle.createWritable();
        await writable.write(content);
        await writable.close();
      } catch {
        // ignore if permission revoked
      }
    })();
  }
}

function removePresetFromStorageTargets(presetId: string): void {
  const safeId = sanitizePresetFileId(presetId);

  const invoke = getTauriInvoke();
  if (invoke && isTauriDesktop()) {
    void invoke('delete_arena_file', { id: safeId }).catch(() => {
      // ignore delete error
    });
  }

  if (linkedBrowserDirHandle) {
    void linkedBrowserDirHandle.removeEntry(`${safeId}.json`).catch(() => {
      // ignore missing file
    });
  }
}

function parseArenaPresetsFromJsonText(rawJson: string): ArenaPreset[] {
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    const candidateList: unknown[] = Array.isArray(parsed)
      ? parsed
      : parsed &&
          typeof parsed === 'object' &&
          Array.isArray((parsed as { arenas?: unknown[] }).arenas)
        ? (parsed as { arenas: unknown[] }).arenas
        : parsed && typeof parsed === 'object' && (parsed as ArenaPreset).layout?.campfire
          ? [parsed]
          : [];
    return candidateList.filter(isValidPresetObject).map((item) => ({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim()
          : `preset_disk_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: item.name.trim() || tx('Arena Salva', 'Saved Arena'),
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
      previewDataUrl: typeof item.previewDataUrl === 'string' ? item.previewDataUrl : undefined,
      layout: structuredClone(item.layout),
    }));
  } catch {
    return [];
  }
}

function mergePresetsById(primary: ArenaPreset[], fromDisk: ArenaPreset[]): {
  merged: ArenaPreset[];
  addedFromDisk: number;
} {
  const byId = new Map<string, ArenaPreset>();
  for (const p of primary) {
    byId.set(p.id, p);
  }
  let addedFromDisk = 0;
  for (const d of fromDisk) {
    const existing = byId.get(d.id);
    if (!existing) {
      byId.set(d.id, d);
      addedFromDisk += 1;
    } else if ((d.updatedAt ?? 0) > (existing.updatedAt ?? 0)) {
      byId.set(d.id, d);
    }
  }
  const merged = Array.from(byId.values()).sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  return { merged, addedFromDisk };
}

export async function syncArenasFromFolder(): Promise<{
  presets: ArenaPreset[];
  addedFromDisk: number;
}> {
  const local = loadArenaPresets();
  const invoke = getTauriInvoke();

  if (invoke && isTauriDesktop()) {
    try {
      const files = await invoke<string[]>('list_arena_files');
      const diskPresets = files.flatMap((raw) => parseArenaPresetsFromJsonText(raw));
      const { merged, addedFromDisk } = mergePresetsById(local, diskPresets);
      persistPresets(merged);
      const diskIds = new Set(diskPresets.map((p) => p.id));
      for (const preset of merged) {
        if (!diskIds.has(preset.id)) {
          mirrorPresetToStorageTargets(preset);
        }
      }
      return { presets: merged, addedFromDisk };
    } catch {
      return { presets: local, addedFromDisk: 0 };
    }
  }

  if (linkedBrowserDirHandle) {
    try {
      const diskPresets: ArenaPreset[] = [];
      for await (const entry of linkedBrowserDirHandle.values()) {
        if (entry.kind === 'file' && entry.name.toLowerCase().endsWith('.json')) {
          const file = await entry.getFile();
          const text = await file.text();
          diskPresets.push(...parseArenaPresetsFromJsonText(text));
        }
      }
      const { merged, addedFromDisk } = mergePresetsById(local, diskPresets);
      persistPresets(merged);
      const diskIds = new Set(diskPresets.map((p) => p.id));
      for (const preset of merged) {
        if (!diskIds.has(preset.id)) {
          mirrorPresetToStorageTargets(preset);
        }
      }
      return { presets: merged, addedFromDisk };
    } catch {
      return { presets: local, addedFromDisk: 0 };
    }
  }

  return { presets: local, addedFromDisk: 0 };
}

export async function openArenasFolder(currentPresets?: ArenaPreset[]): Promise<{
  ok: boolean;
  message: string;
  presets?: ArenaPreset[];
}> {
  const presetsToSync = currentPresets ?? loadArenaPresets();
  const invoke = getTauriInvoke();

  if (invoke && isTauriDesktop()) {
    try {
      for (const preset of presetsToSync) {
        await invoke('save_arena_file', {
          id: sanitizePresetFileId(preset.id),
          content: JSON.stringify(preset, null, 2),
        });
      }
      const synced = await syncArenasFromFolder();
      await invoke('open_arenas_folder');
      return {
        ok: true,
        message: tx('Pasta de arenas aberta!', 'Arenas folder opened!'),
        presets: synced.presets,
      };
    } catch {
      return {
        ok: false,
        message: tx('Não foi possível abrir a pasta de arenas.', 'Could not open the arenas folder.'),
      };
    }
  }

  const picker = (
    window as unknown as {
      showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<BrowserDirectoryHandle>;
    }
  ).showDirectoryPicker;

  if (typeof picker === 'function') {
    try {
      const dirHandle = await picker({ mode: 'readwrite' });
      linkedBrowserDirHandle = dirHandle;
      for (const preset of presetsToSync) {
        const fileHandle = await dirHandle.getFileHandle(
          `${sanitizePresetFileId(preset.id)}.json`,
          { create: true }
        );
        const writable = await fileHandle.createWritable();
        await writable.write(JSON.stringify(preset, null, 2));
        await writable.close();
      }
      const synced = await syncArenasFromFolder();
      return {
        ok: true,
        message: tx(`Pasta vinculada: ${dirHandle.name}`, `Linked folder: ${dirHandle.name}`),
        presets: synced.presets,
      };
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'AbortError') {
        return { ok: false, message: '' };
      }
      return {
        ok: false,
        message: tx(
          'Use EXPORTAR .JSON / IMPORTAR .JSON para gerenciar arquivos aqui.',
          'Use EXPORT .JSON / IMPORT .JSON to manage files here.'
        ),
      };
    }
  }

  return {
    ok: false,
    message: tx(
      'Use EXPORTAR .JSON / IMPORTAR .JSON (ou a versão PC para abrir a pasta).',
      'Use EXPORT .JSON / IMPORT .JSON (or the PC version to open the folder).'
    ),
  };
}

export function saveArenaPreset(
  name: string,
  layout: ArenaPresetLayout,
  existingId?: string,
  previewDataUrl?: string
): ArenaPreset[] {
  const trimmed = name.trim() || tx('Arena Personalizada', 'Custom Arena');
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
      mirrorPresetToStorageTargets(current[idx]);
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
  mirrorPresetToStorageTargets(preset);
  return updated;
}

export function deleteArenaPreset(presetId: string): ArenaPreset[] {
  const updated = loadArenaPresets().filter((p) => p.id !== presetId);
  persistPresets(updated);
  removePresetFromStorageTargets(presetId);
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

export function exportArenaPresetsJson(presets?: ArenaPreset[]): string {
  const list = presets ?? loadArenaPresets();
  return JSON.stringify(
    {
      format: 'midnight_guys_arenas_v1',
      exportedAt: Date.now(),
      arenas: list,
    },
    null,
    2
  );
}

export function importArenaPresetsFromJson(rawJson: string): {
  added: number;
  presets: ArenaPreset[];
} {
  const parsed = JSON.parse(rawJson) as unknown;
  const candidateList: unknown[] = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { arenas?: unknown[] }).arenas)
      ? (parsed as { arenas: unknown[] }).arenas
      : parsed && typeof parsed === 'object' && (parsed as ArenaPreset).layout?.campfire
        ? [parsed]
        : [];

  const valid = candidateList.filter(
    (item): item is ArenaPreset =>
      Boolean(
        item &&
          typeof item === 'object' &&
          typeof (item as ArenaPreset).name === 'string' &&
          (item as ArenaPreset).layout?.campfire
      )
  );
  if (valid.length === 0) {
    throw new Error(tx('Nenhuma arena válida encontrada no arquivo.', 'No valid arena found in file.'));
  }

  const current = loadArenaPresets();
  const existingIds = new Set(current.map((p) => p.id));
  const now = Date.now();
  const imported: ArenaPreset[] = valid.map((item, idx) => {
    const safeId =
      typeof item.id === 'string' && item.id.trim() && !existingIds.has(item.id)
        ? item.id.trim()
        : `preset_imp_${now}_${idx}_${Math.floor(Math.random() * 1000)}`;
    existingIds.add(safeId);
    return {
      id: safeId,
      name: item.name.trim() || tx('Arena Importada', 'Imported Arena'),
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : now,
      updatedAt: now,
      previewDataUrl: typeof item.previewDataUrl === 'string' ? item.previewDataUrl : undefined,
      layout: structuredClone(item.layout),
    };
  });

  const merged = [...imported, ...current];
  persistPresets(merged);
  for (const preset of imported) {
    mirrorPresetToStorageTargets(preset);
  }
  return { added: imported.length, presets: merged };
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

export const VANGUARDA_CHEAT_STORAGE_KEY = 'mg_cheat_vanguarda';

export function loadVanguardaCheat(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(VANGUARDA_CHEAT_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function isVanguardRosterUnlocked(
  progress: StageProgressData,
  vanguardaCheat = loadVanguardaCheat()
): boolean {
  if (vanguardaCheat) return true;
  return Boolean(progress.clearedStages?.heart_3?.includes(6));
}

export function isCharacterUnlocked(
  colorId: PlayerColorId,
  progress: StageProgressData,
  vanguardaCheat = loadVanguardaCheat()
): boolean {
  if (colorId === 'red' || colorId === 'blue' || colorId === 'green' || colorId === 'gold') {
    return true;
  }
  return isVanguardRosterUnlocked(progress, vanguardaCheat);
}

export function isJessicaUnlocked(progress: StageProgressData): boolean {
  return isVanguardRosterUnlocked(progress);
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
