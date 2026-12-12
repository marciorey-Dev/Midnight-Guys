import { isAreaCompleted, UNLOCK_ALL_STAGES_FOR_NOW } from './storage';
import {
  CampaignAreaId,
  Dlc1Ato23ScaffoldState,
  DlcBookTheme,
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
  title: string,
  bookTheme: DlcBookTheme = 'green'
): DlcDefinition {
  const id = `${areaId}_dlc_${slot}` as DlcId;
  return {
    id,
    areaId,
    slot,
    scenario,
    implemented: false,
    title,
    bookTheme,
    mechanicTags: [],
    cutscenes: {},
  };
}

export const DLC_CATALOG: Record<DlcId, DlcDefinition> = {
  pines_2_dlc_1: {
    id: 'pines_2_dlc_1',
    areaId: 'pines_2',
    slot: 1,
    scenario: 'forest',
    implemented: true,
    title: 'DLC 1',
    bookTheme: 'green',
    mechanicTags: [
      'no_campfire',
      'statue_light_islands',
      'root_meter',
      'pointing_statue',
      'cabin_door_turn',
    ],
    cutscenes: {
      intro: {
        id: 'dlc1_intro',
        duration: 2.5,
        lockPlayerInput: true,
        hideHud: true,
        skippable: true,
        keyframes: [
          { t: 0, cameraZoom: 1.18, letterbox: 1, fadeAlpha: 0.9 },
          { t: 0.35, cameraZoom: 1.12, letterbox: 1, fadeAlpha: 0.15 },
          { t: 0.78, cameraZoom: 1.04, letterbox: 0.85, fadeAlpha: 0 },
          { t: 1, cameraZoom: 1, letterbox: 0, fadeAlpha: 0 },
        ],
      },
      act1_door_enter: {
        id: 'dlc1_act1_door_enter',
        duration: 2.2,
        lockPlayerInput: true,
        hideHud: true,
        skippable: false,
        keyframes: [
          { t: 0, cameraZoom: 1.02, letterbox: 0.25, fadeAlpha: 0 },
          { t: 0.35, cameraZoom: 1.24, letterbox: 1, fadeAlpha: 0.08 },
          { t: 0.72, cameraZoom: 1.32, letterbox: 1, fadeAlpha: 0.45 },
          { t: 1, cameraZoom: 1.36, letterbox: 1, fadeAlpha: 1 },
        ],
        events: [
          { atSeconds: 0.55, kind: 'sound', soundMethod: 'playDlcDoorSlam' },
          { atSeconds: 0.58, kind: 'shake', shakeStrength: 7 },
        ],
      },
      act2_cabin_enter: {
        id: 'dlc1_act2_cabin_enter',
        duration: 0.9,
        lockPlayerInput: false,
        hideHud: false,
        skippable: false,
        keyframes: [
          { t: 0, cameraZoom: 1.06, letterbox: 0.35, fadeAlpha: 1 },
          { t: 0.5, cameraZoom: 1.02, letterbox: 0.15, fadeAlpha: 0.3 },
          { t: 1, cameraZoom: 1, letterbox: 0, fadeAlpha: 0 },
        ],
      },
      act3_dawn_epilogue: {
        id: 'dlc1_act3_dawn_epilogue',
        duration: 60.0,
        lockPlayerInput: true,
        hideHud: true,
        skippable: true,
        keyframes: [
          { t: 0, cameraZoom: 1, letterbox: 1, fadeAlpha: 1 },
          { t: 0.008, cameraZoom: 1, letterbox: 1, fadeAlpha: 0 },
          { t: 0.566, cameraZoom: 1, letterbox: 1, fadeAlpha: 0 },
          { t: 0.59, cameraZoom: 1, letterbox: 1, fadeAlpha: 1 },
          { t: 1, cameraZoom: 1, letterbox: 1, fadeAlpha: 1 },
        ],
      },
    },
  },
  pines_2_dlc_2: {
    id: 'pines_2_dlc_2',
    areaId: 'pines_2',
    slot: 2,
    scenario: 'forest',
    implemented: true,
    title: 'DLC 2',
    bookTheme: 'black',
    mechanicTags: [
      'impala_headlights',
      'gas_and_battery',
      'car_hull_damage',
      'five_road_legs',
      'four_silent_cutscenes',
    ],
    cutscenes: {
      intro: {
        id: 'dlc2_intro_departure',
        duration: 2.8,
        lockPlayerInput: true,
        hideHud: true,
        skippable: true,
        keyframes: [
          { t: 0, cameraZoom: 1.15, letterbox: 1, fadeAlpha: 1 },
          { t: 0.2, cameraZoom: 1.12, letterbox: 1, fadeAlpha: 0.1 },
          { t: 0.8, cameraZoom: 1.04, letterbox: 0.9, fadeAlpha: 0 },
          { t: 1, cameraZoom: 1, letterbox: 0, fadeAlpha: 0 },
        ],
      },
      statue_pass: {
        id: 'dlc2_statue_pass',
        duration: 4.0,
        lockPlayerInput: true,
        hideHud: true,
        skippable: true,
        keyframes: [
          { t: 0, cameraZoom: 1.02, letterbox: 0.4, fadeAlpha: 0.9 },
          { t: 0.12, cameraZoom: 1.08, letterbox: 1, fadeAlpha: 0 },
          { t: 0.52, cameraZoom: 1.14, letterbox: 1, fadeAlpha: 0 },
          { t: 0.88, cameraZoom: 1.06, letterbox: 1, fadeAlpha: 0.15 },
          { t: 1, cameraZoom: 1.0, letterbox: 0.3, fadeAlpha: 0.95 },
        ],
      },
      prefinal_dawn: {
        id: 'dlc2_prefinal_dawn',
        duration: 3.6,
        lockPlayerInput: true,
        hideHud: true,
        skippable: false,
        keyframes: [
          { t: 0, cameraZoom: 1.0, letterbox: 0.2, fadeAlpha: 0.85 },
          { t: 0.16, cameraZoom: 1.08, letterbox: 1, fadeAlpha: 0 },
          { t: 0.82, cameraZoom: 1.12, letterbox: 1, fadeAlpha: 0 },
          { t: 1, cameraZoom: 1.14, letterbox: 1, fadeAlpha: 0.15 },
        ],
      },
      final_impact: {
        id: 'dlc2_final_impact',
        duration: 9.1,
        lockPlayerInput: true,
        hideHud: true,
        skippable: true,
        keyframes: [
          { t: 0, cameraZoom: 1.14, letterbox: 1, fadeAlpha: 0 },
          { t: 0.236, cameraZoom: 1.2, letterbox: 1, fadeAlpha: 0 },
          { t: 0.302, cameraZoom: 1.26, letterbox: 1, fadeAlpha: 1 },
          { t: 1, cameraZoom: 1.26, letterbox: 1, fadeAlpha: 1 },
        ],
      },
    },
  },
  pines_2_dlc_3: createDlcStub('pines_2', 3, 'forest', 'Fogueira · DLC 3', 'cyan'),
  clearing_1_dlc_1: createDlcStub('clearing_1', 1, 'graveyard', 'Cemitério · DLC 1'),
  clearing_1_dlc_2: createDlcStub('clearing_1', 2, 'graveyard', 'Cemitério · DLC 2'),
  clearing_1_dlc_3: createDlcStub('clearing_1', 3, 'graveyard', 'Cemitério · DLC 3'),
  heart_3_dlc_1: createDlcStub('heart_3', 1, 'city', 'Cidade · DLC 1'),
  heart_3_dlc_2: createDlcStub('heart_3', 2, 'city', 'Cidade · DLC 2'),
  heart_3_dlc_3: createDlcStub('heart_3', 3, 'city', 'Cidade · DLC 3'),
};

export interface Dlc2LegConfig {
  leg: 1 | 2 | 3 | 4 | 5;
  title: string;
  timeWindowLabel: string;
  durationSeconds: number;
  requiredGas: number;
  requiredBattery: number;
  travelGasCost: number;
  travelBatteryCost: number;
  maxConcurrent: number;
  allowedEnemies: Array<'normal' | 'runner' | 'gnawer' | 'spitter' | 'tracker' | 'brute' | 'extinguisher'>;
}

export const DLC2_LEGS: readonly Dlc2LegConfig[] = [
  {
    leg: 1,
    title: 'Bairro',
    timeWindowLabel: '21:00 – 23:00',
    durationSeconds: 120,
    requiredGas: 30,
    requiredBattery: 25,
    travelGasCost: 20,
    travelBatteryCost: 15,
    maxConcurrent: 6,
    allowedEnemies: ['normal'],
  },
  {
    leg: 2,
    title: 'Posto Abandonado',
    timeWindowLabel: '23:00 – 01:00',
    durationSeconds: 120,
    requiredGas: 45,
    requiredBattery: 40,
    travelGasCost: 22,
    travelBatteryCost: 18,
    maxConcurrent: 9,
    allowedEnemies: ['normal', 'runner', 'gnawer'],
  },
  {
    leg: 3,
    title: 'Beira da Estrada',
    timeWindowLabel: '01:00 – 03:00',
    durationSeconds: 120,
    requiredGas: 60,
    requiredBattery: 55,
    travelGasCost: 25,
    travelBatteryCost: 20,
    maxConcurrent: 13,
    allowedEnemies: ['normal', 'runner', 'gnawer', 'spitter'],
  },
  {
    leg: 4,
    title: 'Floresta',
    timeWindowLabel: '03:00 – 05:00',
    durationSeconds: 120,
    requiredGas: 75,
    requiredBattery: 70,
    travelGasCost: 25,
    travelBatteryCost: 22,
    maxConcurrent: 17,
    allowedEnemies: ['normal', 'runner', 'gnawer', 'spitter', 'tracker', 'brute', 'extinguisher'],
  },
  {
    leg: 5,
    title: 'Pórtico de Saída',
    timeWindowLabel: '05:00 – 05:58',
    durationSeconds: 54,
    requiredGas: 0,
    requiredBattery: 0,
    travelGasCost: 0,
    travelBatteryCost: 0,
    maxConcurrent: 22,
    allowedEnemies: ['normal', 'runner', 'gnawer', 'spitter', 'tracker', 'brute', 'extinguisher'],
  },
] as const;

export function getDlc2LegConfig(leg: 1 | 2 | 3 | 4 | 5): Dlc2LegConfig {
  return DLC2_LEGS[leg - 1] ?? DLC2_LEGS[0];
}

export function createDefaultDlc1Ato23Scaffold(): Dlc1Ato23ScaffoldState {
  return {
    cabinLights: [
      { id: 'fireplace', kind: 'fireplace', x: 480, y: 108, intensity: 1, decayRate: 0.022, lit: true },
      { id: 'lamp', kind: 'lamp', x: 220, y: 168, intensity: 1, decayRate: 0.026, lit: true },
      { id: 'lantern', kind: 'lantern', x: 740, y: 176, intensity: 1, decayRate: 0.026, lit: true },
      { id: 'fixture', kind: 'fixture', x: 480, y: 392, intensity: 1, decayRate: 0.024, lit: true },
    ],
    cabinBarriers: [
      { id: 'win_nw', kind: 'window', side: 'top', x: 260, y: 68, integrity: 1920, maxIntegrity: 1920, state: 'closed' },
      { id: 'win_ne', kind: 'window', side: 'top', x: 700, y: 68, integrity: 1920, maxIntegrity: 1920, state: 'closed' },
      { id: 'win_w', kind: 'window', side: 'left', x: 84, y: 270, integrity: 1920, maxIntegrity: 1920, state: 'closed' },
      { id: 'win_e', kind: 'window', side: 'right', x: 876, y: 270, integrity: 1920, maxIntegrity: 1920, state: 'closed' },
      { id: 'door_s', kind: 'door', side: 'bottom', x: 480, y: 472, integrity: 1920, maxIntegrity: 1920, state: 'closed' },
    ],
    channelByPlayerId: {},
    decorProps: [
      { kind: 'vacation_photos', x: 350, y: 82 },
      { kind: 'table_cake', x: 480, y: 274 },
      { kind: 'snow_tv', x: 650, y: 120 },
      { kind: 'overgrown_cabin', x: 480, y: 270 },
    ],
    act3BreachGraceByLitCount: [1.5, 3.5, 6.0, 8.5, 11.5],
  };
}

export function getDlcId(areaId: CampaignAreaId, slot: DlcSlotNumber): DlcId {
  return `${areaId}_dlc_${slot}`;
}

export function getDlcDefinition(dlcId: DlcId): DlcDefinition {
  return DLC_CATALOG[dlcId];
}

export function getAreaDlcs(areaId: CampaignAreaId): DlcDefinition[] {
  return ([1, 2, 3] as DlcSlotNumber[]).map((slot) => DLC_CATALOG[getDlcId(areaId, slot)]);
}

export function areAreaDlcsVisible(_areaId: CampaignAreaId, progress: StageProgressData): boolean {
  return Boolean(progress.allUnlocked || UNLOCK_ALL_STAGES_FOR_NOW || isAreaCompleted('heart_3', progress));
}

export function isDlcUnlocked(dlcId: DlcId, progress: StageProgressData): boolean {
  if (UNLOCK_ALL_STAGES_FOR_NOW || progress.allUnlocked) return true;
  const def = DLC_CATALOG[dlcId];
  if (!areAreaDlcsVisible(def.areaId, progress)) return false;
  if (def.slot === 1) return true;
  const clearedDlcs = progress.clearedDlcs?.[def.areaId] ?? [];
  return clearedDlcs.includes(def.slot - 1);
}

export interface CutsceneGalleryEntry {
  id: string;
  dlcId: DlcId;
  areaId: CampaignAreaId;
  title: string;
  subtitle: string;
  implemented: boolean;
}

export const CUTSCENE_CATALOG: CutsceneGalleryEntry[] = [
  {
    id: 'dlc1_finale',
    dlcId: 'pines_2_dlc_1',
    areaId: 'pines_2',
    title: 'DLC 01 · Fogueira',
    subtitle: 'Epílogo · O Amanhecer',
    implemented: true,
  },
  {
    id: 'dlc2_fogueira',
    dlcId: 'pines_2_dlc_2',
    areaId: 'pines_2',
    title: 'DLC 02 · Fogueira',
    subtitle: 'A Estrada do Impala · 05:58',
    implemented: true,
  },
  {
    id: 'dlc3_fogueira',
    dlcId: 'pines_2_dlc_3',
    areaId: 'pines_2',
    title: 'DLC 03 · Fogueira',
    subtitle: 'Em breve',
    implemented: false,
  },
  {
    id: 'dlc1_cemiterio',
    dlcId: 'clearing_1_dlc_1',
    areaId: 'clearing_1',
    title: 'DLC 01 · Cemitério',
    subtitle: 'Em breve',
    implemented: false,
  },
  {
    id: 'dlc2_cemiterio',
    dlcId: 'clearing_1_dlc_2',
    areaId: 'clearing_1',
    title: 'DLC 02 · Cemitério',
    subtitle: 'Em breve',
    implemented: false,
  },
  {
    id: 'dlc3_cemiterio',
    dlcId: 'clearing_1_dlc_3',
    areaId: 'clearing_1',
    title: 'DLC 03 · Cemitério',
    subtitle: 'Em breve',
    implemented: false,
  },
  {
    id: 'dlc1_cidade',
    dlcId: 'heart_3_dlc_1',
    areaId: 'heart_3',
    title: 'DLC 01 · Cidade',
    subtitle: 'Em breve',
    implemented: false,
  },
  {
    id: 'dlc2_cidade',
    dlcId: 'heart_3_dlc_2',
    areaId: 'heart_3',
    title: 'DLC 02 · Cidade',
    subtitle: 'Em breve',
    implemented: false,
  },
  {
    id: 'dlc3_cidade',
    dlcId: 'heart_3_dlc_3',
    areaId: 'heart_3',
    title: 'DLC 03 · Cidade',
    subtitle: 'Em breve',
    implemented: false,
  },
];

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
