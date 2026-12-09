import { isAreaUnlocked } from './storage';
import {
  CampaignAreaId,
  DlcCutsceneKeyframe,
  DlcCutsceneSequence,
  DlcDefinition,
  DlcId,
  DlcSlotNumber,
  StageProgressData,
} from './types';

function createDlcStub(
  areaId: CampaignAreaId,
  slot: DlcSlotNumber,
  scenario: 'forest' | 'graveyard' | 'city',
  title: string
): DlcDefinition {
  const id = `${areaId}_dlc_${slot}` as DlcId;
  return {
    id,
    areaId,
    slot,
    scenario,
    implemented: false,
    title,
    mechanicTags: [],
    cutscenes: {},
  };
}

export const DLC_CATALOG: Record<DlcId, DlcDefinition> = {
  pines_2_dlc_1: createDlcStub('pines_2', 1, 'forest', 'Fogueira · DLC 1'),
  pines_2_dlc_2: createDlcStub('pines_2', 2, 'forest', 'Fogueira · DLC 2'),
  pines_2_dlc_3: createDlcStub('pines_2', 3, 'forest', 'Fogueira · DLC 3'),
  clearing_1_dlc_1: createDlcStub('clearing_1', 1, 'graveyard', 'Cemitério · DLC 1'),
  clearing_1_dlc_2: createDlcStub('clearing_1', 2, 'graveyard', 'Cemitério · DLC 2'),
  clearing_1_dlc_3: createDlcStub('clearing_1', 3, 'graveyard', 'Cemitério · DLC 3'),
  heart_3_dlc_1: createDlcStub('heart_3', 1, 'city', 'Cidade · DLC 1'),
  heart_3_dlc_2: createDlcStub('heart_3', 2, 'city', 'Cidade · DLC 2'),
  heart_3_dlc_3: createDlcStub('heart_3', 3, 'city', 'Cidade · DLC 3'),
};

export function getDlcId(areaId: CampaignAreaId, slot: DlcSlotNumber): DlcId {
  return `${areaId}_dlc_${slot}`;
}

export function getDlcDefinition(dlcId: DlcId): DlcDefinition {
  return DLC_CATALOG[dlcId];
}

export function getAreaDlcs(areaId: CampaignAreaId): DlcDefinition[] {
  return ([1, 2, 3] as DlcSlotNumber[]).map((slot) => DLC_CATALOG[getDlcId(areaId, slot)]);
}

export function isDlcUnlocked(dlcId: DlcId, progress: StageProgressData): boolean {
  const def = DLC_CATALOG[dlcId];
  return isAreaUnlocked(def.areaId, progress);
}

export interface CutsceneSample {
  cameraX?: number;
  cameraY?: number;
  cameraZoom: number;
  letterboxProgress: number;
  fadeAlpha: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function evaluateCutsceneAt(seq: DlcCutsceneSequence, elapsed: number): CutsceneSample {
  const duration = Math.max(0.05, seq.duration);
  const norm = Math.max(0, Math.min(1, elapsed / duration));
  const frames = [...seq.keyframes].sort((a, b) => a.t - b.t);
  if (frames.length === 0) {
    return { cameraZoom: 1, letterboxProgress: 0, fadeAlpha: 0 };
  }
  if (frames.length === 1) {
    const f = frames[0];
    return {
      cameraX: f.cameraX,
      cameraY: f.cameraY,
      cameraZoom: f.cameraZoom ?? 1,
      letterboxProgress: f.letterbox ?? 0,
      fadeAlpha: f.fadeAlpha ?? 0,
    };
  }

  let prev: DlcCutsceneKeyframe = frames[0];
  let next: DlcCutsceneKeyframe = frames[frames.length - 1];
  for (let i = 0; i < frames.length - 1; i++) {
    if (norm >= frames[i].t && norm <= frames[i + 1].t) {
      prev = frames[i];
      next = frames[i + 1];
      break;
    }
  }
  if (norm < frames[0].t) {
    prev = frames[0];
    next = frames[0];
  } else if (norm > frames[frames.length - 1].t) {
    prev = frames[frames.length - 1];
    next = frames[frames.length - 1];
  }

  const span = Math.max(0.0001, next.t - prev.t);
  const localT = next === prev ? 0 : smoothstep((norm - prev.t) / span);

  const cameraX =
    prev.cameraX !== undefined && next.cameraX !== undefined
      ? lerp(prev.cameraX, next.cameraX, localT)
      : (prev.cameraX ?? next.cameraX);
  const cameraY =
    prev.cameraY !== undefined && next.cameraY !== undefined
      ? lerp(prev.cameraY, next.cameraY, localT)
      : (prev.cameraY ?? next.cameraY);

  return {
    cameraX,
    cameraY,
    cameraZoom: lerp(prev.cameraZoom ?? 1, next.cameraZoom ?? 1, localT),
    letterboxProgress: lerp(prev.letterbox ?? 0, next.letterbox ?? 0, localT),
    fadeAlpha: lerp(prev.fadeAlpha ?? 0, next.fadeAlpha ?? 0, localT),
  };
}
