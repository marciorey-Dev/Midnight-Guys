import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './game/audio';
import { ARENA_HEIGHT, ARENA_WIDTH, GameEngine } from './game/engine';
import {
  CharacterPortrait,
  EditorSpritePreview,
  PixelBatteryIcon,
  PixelBoneFuelIcon,
  PixelCharcoalIcon,
  PixelCopyIcon,
  PixelCrosshairIcon,
  PixelDiceIcon,
  PixelEmberIcon,
  PixelFlame,
  PixelFolderIcon,
  PixelFpsIcon,
  PixelFuseIcon,
  PixelGamepadIcon,
  PixelGasCanIcon,
  PixelGearIcon,
  PixelHeadlightIcon,
  PixelHeart,
  PixelInhalerIcon,
  PixelKeyboardIcon,
  PixelLogIcon,
  PixelMatchIcon,
  PixelMotoPartIcon,
  PixelMouseIcon,
  PixelMoveIcon,
  PixelMusicNoteIcon,
  PixelPauseIcon,
  PixelPlayIcon,
  PixelRedoIcon,
  PixelResetIcon,
  PixelSaveIcon,
  PixelScaleIcon,
  PixelScreenFrameIcon,
  PixelSfxBoltIcon,
  PixelShakeIcon,
  PixelSkullIcon,
  PixelSpeakerIcon,
  PixelStarIcon,
  PixelTorchIcon,
  PixelTouchIcon,
  PixelTrashIcon,
  PixelUndoIcon,
  PixelVibrateIcon,
  WeaponIconPreview,
} from './game/pixelIcons';
import {
  ComicMeterBar,
  ComicScalePreview,
  ComicSwitchCard,
} from './components/ComicSettingsControls';
import { HalftoneWipeOverlay } from './components/HalftoneWipeOverlay';
import { LanguageToggleButtons } from './components/LanguageToggleButtons';
import { TutorialOverlay } from './components/TutorialOverlay';
import {
  ConnectedGamepadInfo,
  getConnectedGamepads,
  getGamepadActionFields,
  getGamepadButtonLabel,
  readNormalizedGamepad,
} from './game/gamepad';
import { GameLanguage, setLanguage, tx } from './game/i18n';
import {
  CHARACTER_LIST,
  clampUiScale,
  computeAutoUiScale,
  DURATION_OPTIONS,
  formatKeyCode,
  generateRandomSeed,
  getDefaultGamepadBindings,
  getDefaultMobileControls,
  getDefaultPlayerKeybinds,
  getDefaultSandboxRules,
  getDefaultSettings,
  getUiScaleBounds,
  loadMatchSetup,
  loadSettings,
  normalizeMobileControls,
  normalizeSandboxRules,
  PLAYER_COLORS,
  saveMatchSetup,
  saveSettings,
} from './game/settings';
import {
  buildGroundCanvas,
  buildWorldMapGroundCanvas,
  drawCampfire,
  drawObstacle,
  drawWoodpile,
  drawWorldMapCity,
  drawWorldMapGraveyard,
  PixelLightRenderer,
  renderArenaThumbnail,
} from './game/sprites';
import {
  CEMETERY_MAX_STARS,
  CEMETERY_UNLOCK_STARS_REQUIRED,
  deleteArenaPreset,
  exportArenaPresetsJson,
  importArenaPresetsFromJson,
  isAreaUnlocked,
  isCampaignStageUnlocked,
  isCharacterUnlocked,
  isDurationChangeUnlocked,
  loadArenaPresets,
  loadSeenUnlockedDlcs,
  loadStageProgress,
  loadVanguardaCheat,
  loadWorldMapLitAreas,
  markDlcsSeenUnlocked,
  markWorldMapAreaLit,
  openArenasFolder,
  saveArenaPreset,
  setAllCampaignStagesUnlocked,
  syncArenasFromFolder,
  VANGUARDA_CHEAT_STORAGE_KEY,
} from './game/storage';
import emConstrucaoImg from './assets/images/em_construcao_loja_1797247808113.jpg';
import {
  areAreaDlcsVisible,
  getCutsceneCatalog,
  getDlcDefinition,
  getDlcId,
  isDlcUnlocked,
} from './game/dlc';
import {
  AimMode,
  ArenaPreset,
  ArenaPresetLayout,
  BattleAimPolicy,
  BattleWinRule,
  BotDifficulty,
  CampaignAreaId,
  CustomSandboxRules,
  DlcBookTheme,
  DlcId,
  DlcSlotNumber,
  EditorScenario,
  EditorTool,
  EnemyKind,
  GamepadBindings,
  GameSettings,
  HudPlayerState,
  HudSnapshot,
  MatchSetupConfig,
  MobileControlId,
  MobileControlsConfig,
  Obstacle,
  PlayerColorId,
  PlayerKeybinds,
  WeaponId,
} from './game/types';
import {
  getImplementedBuildWeapons,
  getReadyArmoryWeapons,
  getWeaponDefinition,
  isArmoryWeaponUnlocked,
  loadUnlockedWeapons,
  normalizeInitialArmoryWeapon,
  WEAPON_CHEAT_STORAGE_KEY,
} from './game/weapons';
import {
  EXTRA_CHEAT_LIST,
  ExtraCheatId,
  ExtraCheatsState,
  loadExtraCheats,
  saveExtraCheats,
} from './game/cheats';
import { getBuildModeZombieCatalog, getImplementedBuildZombies } from './game/zombies';
import { ControllerDiagram, KeyboardDiagram, MobileScreenDiagram } from './game/InputDiagrams';
import { focusDefaultInActiveScope, moveSpatialFocus } from './game/uiNav';
import {
  createInitialLanSlots,
  discoverLanHosts,
  generateOnlineRoomCode,
  getSavedPlayerNickname,
  isNativeLanSupported,
  LanClientSession,
  LanHostSession,
  loadLanReconnectInfo,
  normalizeOnlineRoomCode,
  SavedLanReconnectInfo,
  saveLanReconnectInfo,
  savePlayerNickname,
} from './game/lan';
import type {
  DiscoveredLanRoom,
  LanConnectionQuality,
  LanMapSelection,
  LanRoomState,
  MultiplayerTransport,
} from './game/types';

function PixelWifiIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="3" y="3" width="10" height="2" fill="currentColor" />
      <rect x="1" y="5" width="2" height="2" fill="currentColor" />
      <rect x="13" y="5" width="2" height="2" fill="currentColor" />
      <rect x="4" y="7" width="8" height="2" fill="currentColor" />
      <rect x="3" y="9" width="2" height="1" fill="currentColor" />
      <rect x="11" y="9" width="2" height="1" fill="currentColor" />
      <rect x="6" y="10" width="4" height="2" fill="currentColor" />
      <rect x="7" y="13" width="2" height="2" fill="currentColor" />
    </svg>
  );
}

function PixelLockIcon({ size = 12 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="4" y="1" width="4" height="1" fill="currentColor" />
      <rect x="3" y="2" width="1" height="3" fill="currentColor" />
      <rect x="8" y="2" width="1" height="3" fill="currentColor" />
      <rect x="2" y="5" width="8" height="6" fill="currentColor" />
      <rect x="5" y="7" width="2" height="2" fill="#0e1118" />
    </svg>
  );
}

function PixelChevronIcon({
  dir = 'up',
  size = 12,
}: {
  dir?: 'up' | 'down' | 'left' | 'right';
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="shrink-0"
    >
      {dir === 'up' && (
        <>
          <rect x="5" y="3" width="2" height="2" fill="currentColor" />
          <rect x="3" y="5" width="2" height="2" fill="currentColor" />
          <rect x="7" y="5" width="2" height="2" fill="currentColor" />
          <rect x="1" y="7" width="2" height="2" fill="currentColor" />
          <rect x="9" y="7" width="2" height="2" fill="currentColor" />
        </>
      )}
      {dir === 'down' && (
        <>
          <rect x="1" y="3" width="2" height="2" fill="currentColor" />
          <rect x="9" y="3" width="2" height="2" fill="currentColor" />
          <rect x="3" y="5" width="2" height="2" fill="currentColor" />
          <rect x="7" y="5" width="2" height="2" fill="currentColor" />
          <rect x="5" y="7" width="2" height="2" fill="currentColor" />
        </>
      )}
      {dir === 'left' && (
        <>
          <rect x="3" y="5" width="2" height="2" fill="currentColor" />
          <rect x="5" y="3" width="2" height="2" fill="currentColor" />
          <rect x="5" y="7" width="2" height="2" fill="currentColor" />
          <rect x="7" y="1" width="2" height="2" fill="currentColor" />
          <rect x="7" y="9" width="2" height="2" fill="currentColor" />
        </>
      )}
      {dir === 'right' && (
        <>
          <rect x="7" y="5" width="2" height="2" fill="currentColor" />
          <rect x="5" y="3" width="2" height="2" fill="currentColor" />
          <rect x="5" y="7" width="2" height="2" fill="currentColor" />
          <rect x="3" y="1" width="2" height="2" fill="currentColor" />
          <rect x="3" y="9" width="2" height="2" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

function detectMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  const hasTouch = (navigator.maxTouchPoints ?? 0) > 0;
  const narrow = window.innerWidth <= 840;
  return coarse || (hasTouch && narrow);
}

async function applyFullscreenSetting(enabled: boolean): Promise<void> {
  try {
    const tauri = (window as unknown as {
      __TAURI_INTERNALS__?: {
        invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
      };
    }).__TAURI_INTERNALS__;
    if (tauri?.invoke) {
      await tauri.invoke('plugin:window|set_fullscreen', { label: 'main', value: enabled });
      return;
    }
  } catch {
    // Fallback to browser Fullscreen API
  }
  try {
    if (enabled && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else if (!enabled && document.fullscreenElement) {
      await document.exitFullscreen();
    }
  } catch {
    // Ignore iframe fullscreen restrictions gracefully
  }
}

async function quitDesktopApp(): Promise<void> {
  soundEngine.setAppSuspended(true);
  const tauri = (
    window as unknown as {
      __TAURI_INTERNALS__?: {
        invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
      };
    }
  ).__TAURI_INTERNALS__;
  if (tauri?.invoke) {
    for (const [cmd, args] of [
      ['quit_app', undefined],
      ['plugin:window|close', { label: 'main' }],
      ['plugin:window|destroy', { label: 'main' }],
      ['plugin:app|exit', { code: 0 }],
    ] as const) {
      try {
        await tauri.invoke(cmd, args);
      } catch {
        // Try next shutdown mechanism
      }
    }
  }
  try {
    window.open('', '_self');
  } catch {}
  try {
    window.close();
  } catch {}
}

function getKeyActionLabels(): Array<{ field: keyof PlayerKeybinds; label: string }> {
  return [
    { field: 'up', label: tx('Cima', 'Up') },
    { field: 'down', label: tx('Baixo', 'Down') },
    { field: 'left', label: tx('Esq', 'Left') },
    { field: 'right', label: tx('Dir', 'Right') },
    { field: 'shoot', label: tx('Atirar', 'Shoot') },
    { field: 'action', label: tx('Ação', 'Action') },
    { field: 'useEmber', label: tx('Brasa', 'Ember') },
  ];
}

function getMobileControlLabels(): Record<MobileControlId, string> {
  return {
    move: tx('Movimento', 'Movement'),
    shoot: tx('Atirar', 'Shoot'),
    action: tx('Machado / Ação', 'Axe / Action'),
    ember: tx('Usar Brasa', 'Use Ember'),
    pause: tx('Pausar', 'Pause'),
  };
}

const MOBILE_CONTROL_ORDER: MobileControlId[] = [
  'move',
  'shoot',
  'action',
  'ember',
  'pause',
];

function getEditorTools(): Array<{ tool: EditorTool; shortLabel: string; label: string }> {
  return [
    { tool: 'select', shortLabel: tx('Mover', 'Move'), label: tx('Selecionar / Mover / Apagar', 'Select / Move / Delete') },
    { tool: 'campfire', shortLabel: tx('Fogueira', 'Campfire'), label: tx('Fogueira', 'Campfire') },
    { tool: 'lamp_post', shortLabel: tx('Poste', 'Lamp'), label: tx('Poste com Lamparina', 'Lantern Post') },
    { tool: 'woodpile', shortLabel: tx('Pilha', 'Woodpile'), label: tx('Pilha de Lenha', 'Woodpile') },
    { tool: 'player', shortLabel: tx('Jogador', 'Player'), label: tx('Posição de Jogador', 'Player Spawn') },
    { tool: 'zombie_spawn', shortLabel: tx('Spawn Z', 'Z Spawn'), label: tx('Spawn de Zumbi', 'Zombie Spawn') },
    { tool: 'grave_spawn', shortLabel: tx('Spawn Cova', 'Grave Spawn'), label: tx('Cova com Spawn de Zumbi (1s tremor)', 'Grave Zombie Spawn (1s shake)') },
    { tool: 'zombie_unit', shortLabel: tx('Zumbis', 'Zombies'), label: tx('Colocar Zumbi', 'Place Zombie') },
    { tool: 'tombstone', shortLabel: tx('Cova', 'Grave'), label: tx('Cova Decorativa (Lápide)', 'Decorative Grave (Tombstone)') },
    { tool: 'pine', shortLabel: tx('Pinheiro', 'Pine'), label: tx('Árvore (Pinheiro)', 'Tree (Pine)') },
    { tool: 'rock', shortLabel: tx('Rocha', 'Rock'), label: tx('Rocha', 'Rock') },
    { tool: 'stump', shortLabel: tx('Toco', 'Stump'), label: tx('Toco', 'Stump') },
    { tool: 'bush', shortLabel: tx('Arbusto', 'Bush'), label: tx('Arbusto', 'Bush') },
    { tool: 'barrel', shortLabel: tx('Barril', 'Barrel'), label: tx('Barril (2 HP -> arma aleatória)', 'Barrel (2 HP -> random weapon)') },
    { tool: 'barrel_spawn', shortLabel: tx('Sp. Barril', 'Barrel Sp.'), label: tx('Gerador de Barril (aleatório no mapa)', 'Barrel Spawner (random on map)') },
    { tool: 'chest', shortLabel: tx('Baú', 'Chest'), label: tx('Baú (troca arma em 1.2s)', 'Chest (swaps weapon in 1.2s)') },
    { tool: 'branch', shortLabel: tx('Galho', 'Branch'), label: tx('Galho (+8 lenha)', 'Branch (+8 wood)') },
    { tool: 'trunk', shortLabel: tx('Tronco', 'Log'), label: tx('Tronco (+30 lenha)', 'Log (+30 wood)') },
    { tool: 'fallen_trunk', shortLabel: tx('Tronco L.', 'Large Log'), label: tx('Tronco Caído (Estágio 3)', 'Fallen Log (Stage 3)') },
    { tool: 'ember', shortLabel: tx('Brasa', 'Ember'), label: tx('Brasa Rara (+15)', 'Rare Ember (+15)') },
    { tool: 'match', shortLabel: tx('Fósforo', 'Match'), label: tx('Fósforo (+8 fogo)', 'Match (+8 fire)') },
    { tool: 'charcoal', shortLabel: tx('Carvão', 'Charcoal'), label: tx('Carvão (+30 fogo)', 'Charcoal (+30 fire)') },
    { tool: 'bone_fuel', shortLabel: tx('Osso Fogo', 'Bone Fuel'), label: tx('Ossos Humanos (+12 fogo)', 'Human Bones (+12 fire)') },
    { tool: 'moto_part', shortLabel: tx('Peça Moto', 'Moto Part'), label: tx('Peça de Moto (+25 fogo)', 'Motorcycle Part (+25 fire)') },
    { tool: 'city_statue', shortLabel: tx('Estátua', 'Statue'), label: tx('Estátua Humana (10s ou Brasa)', 'Human Statue (10s or Ember)') },
    { tool: 'snow_patch', shortLabel: tx('Neve', 'Snow'), label: tx('Neve Escorregadia (Chão)', 'Slippery Snow (Ground)') },
    { tool: 'city_bones', shortLabel: tx('Ossos Deco', 'Deco Bones'), label: tx('Ossos no Chão (Enfeite)', 'Ground Bones (Decor)') },
    { tool: 'car', shortLabel: tx('Carro', 'Car'), label: tx('Carro Inteiro (Obstáculo)', 'Intact Car (Obstacle)') },
    { tool: 'car_wreck', shortLabel: tx('Sucata', 'Wreck'), label: tx('Carro Destruído (Obstáculo)', 'Wrecked Car (Obstacle)') },
    { tool: 'moto', shortLabel: tx('Moto', 'Moto'), label: tx('Moto Inteira (Obstáculo)', 'Intact Motorcycle (Obstacle)') },
    { tool: 'moto_wreck', shortLabel: tx('Moto Queb.', 'Broken Moto'), label: tx('Moto Destruída (Obstáculo)', 'Wrecked Motorcycle (Obstacle)') },
    { tool: 'snowman', shortLabel: tx('Boneco', 'Snowman'), label: tx('Boneco de Neve (3 tiros -> arma)', 'Snowman (3 shots -> weapon)') },
    { tool: 'impala_spawn', shortLabel: tx('Impala', 'Impala'), label: tx('Faixa do Impala Vermelho (Carro)', 'Red Impala Lane (Car)') },
    { tool: 'heart', shortLabel: tx('Coração', 'Heart'), label: tx('Coração (+1 Vida)', 'Heart (+1 HP)') },
    { tool: 'weapon_drop', shortLabel: tx('Armas', 'Weapons'), label: tx('Colocar Arma no Chão', 'Place Weapon Drop') },
    { tool: 'camp_van', shortLabel: tx('Van', 'Camp Van'), label: tx('Van de Acampamento (Obstáculo)', 'Camper Van (Obstacle)') },
    { tool: 'camp_tent', shortLabel: tx('Barraca', 'Tent'), label: tx('Barraca de Acampamento (Obstáculo)', 'Camp Tent (Obstacle)') },
    { tool: 'camp_table', shortLabel: tx('Mesa', 'Table'), label: tx('Mesa de Piquenique (Obstáculo)', 'Picnic Table (Obstacle)') },
    { tool: 'camp_cooler', shortLabel: tx('Cooler', 'Cooler'), label: tx('Cooler Portátil (Obstáculo)', 'Portable Cooler (Obstacle)') },
    { tool: 'dlc1_statue', shortLabel: tx('Estátua D1', 'D1 Statue'), label: tx('Estátua da DLC 1 (Luz e Raízes)', 'DLC 1 Statue (Light & Roots)') },
    { tool: 'dlc1_cabin', shortLabel: tx('Cabana D1', 'D1 Cabin'), label: tx('Cabana da DLC 1 (Exclusivo DLC)', 'DLC 1 Cabin (DLC Exclusive)') },
    { tool: 'dlc3_car', shortLabel: tx('Carro D3', 'D3 Car'), label: tx('Carro Engarrafamento (DLC 3)', 'Traffic Jam Car (DLC 3)') },
    { tool: 'dlc3_lamp', shortLabel: tx('Poste D3', 'D3 Lamp'), label: tx('Poste Urbano (DLC 3)', 'Street Lamp (DLC 3)') },
    { tool: 'dlc3_border_sign', shortLabel: tx('Placa D3', 'D3 Sign'), label: tx('Placa de Fronteira (DLC 3)', 'Border Sign (DLC 3)') },
    { tool: 'dlc3_statue', shortLabel: tx('Estátua D3', 'D3 Statue'), label: tx('Estátua da Jessica (DLC 3)', 'Jessica Statue (DLC 3)') },
  ];
}

function getEditorToolMeta() {
  return new Map(getEditorTools().map((item) => [item.tool, item]));
}

function getEditorAreaGroups(): Array<{
  areaId: CampaignAreaId;
  scenario: EditorScenario;
  title: string;
  accentBorder: string;
  accentText: string;
  tools: EditorTool[];
}> {
  return [
    {
      areaId: 'pines_2',
      scenario: 'forest',
      title: tx('Fogueira', 'Campfire'),
      accentBorder: 'border-[#3b664d]',
      accentText: 'text-[#9ef0b6]',
      tools: [
        'campfire',
        'woodpile',
        'player',
        'zombie_spawn',
        'zombie_unit',
        'pine',
        'rock',
        'stump',
        'bush',
        'barrel',
        'barrel_spawn',
        'chest',
        'branch',
        'trunk',
        'fallen_trunk',
        'ember',
        'match',
        'heart',
        'weapon_drop',
      ],
    },
    {
      areaId: 'heart_3',
      scenario: 'city',
      title: tx('Cidade', 'City'),
      accentBorder: 'border-[#3a618c]',
      accentText: 'text-[#89c9ff]',
      tools: [
        'city_statue',
        'snow_patch',
        'city_bones',
        'car',
        'car_wreck',
        'moto',
        'moto_wreck',
        'snowman',
        'impala_spawn',
        'charcoal',
        'moto_part',
      ],
    },
    {
      areaId: 'clearing_1',
      scenario: 'graveyard',
      title: tx('Cemitério', 'Cemetery'),
      accentBorder: 'border-[#673e8a]',
      accentText: 'text-[#e0a8ff]',
      tools: ['lamp_post', 'grave_spawn', 'tombstone', 'bone_fuel'],
    },
  ];
}

type EditorDlcGroupId = 'dlc1_act1' | 'dlc_exclusive';

function getEditorDlcGroups(): Array<{
  id: EditorDlcGroupId;
  title: string;
  accentBorder: string;
  accentText: string;
  tools: EditorTool[];
}> {
  return [
    {
      id: 'dlc1_act1',
      title: 'DLC',
      accentBorder: 'border-[#2f6e49]',
      accentText: 'text-[#8ef2b5]',
      tools: [
        'camp_van',
        'camp_tent',
        'camp_table',
        'camp_cooler',
        'dlc1_statue',
        'dlc3_car',
        'dlc3_lamp',
        'dlc3_border_sign',
        'dlc3_statue',
      ],
    },
    {
      id: 'dlc_exclusive',
      title: tx('Exclusivos DLC', 'DLC Exclusives'),
      accentBorder: 'border-[#8a5b24]',
      accentText: 'text-[#ffd07a]',
      tools: ['dlc1_cabin'],
    },
  ];
}

const EDITOR_TOOL_TO_AREA = new Map<EditorTool, CampaignAreaId>(
  getEditorAreaGroups().flatMap((group) =>
    group.tools.map((tool) => [tool, group.areaId] as [EditorTool, CampaignAreaId])
  )
);

const EDITOR_TOOL_TO_DLC_GROUP = new Map<EditorTool, EditorDlcGroupId>(
  getEditorDlcGroups().flatMap((group) =>
    group.tools.map((tool) => [tool, group.id] as [EditorTool, EditorDlcGroupId])
  )
);

function getScenarioAreaId(scenario: EditorScenario): CampaignAreaId {
  if (scenario === 'city') return 'heart_3';
  if (scenario === 'graveyard') return 'clearing_1';
  return 'pines_2';
}

type CheatId =
  | 'fogueira'
  | 'cardio'
  | 'arquiteto'
  | 'boneco_de_neve'
  | 'esquadrao'
  | 'ampulheta'
  | 'filme'
  | 'arsenal'
  | 'autoclick'
  | 'vanguarda'
  | ExtraCheatId
  | 'nao_sei';

const CHEAT_CATALOG: Array<{
  id: CheatId;
  code: string;
  title: string;
  hasToggle: boolean;
}> = [
  { id: 'fogueira', code: 'fogueira', title: 'Liberar Tudo', hasToggle: true },
  { id: 'cardio', code: 'cárdio', title: 'Vida Infinita', hasToggle: true },
  { id: 'arquiteto', code: 'arquiteto', title: 'Editor Total', hasToggle: true },
  { id: 'boneco_de_neve', code: 'BB', title: 'Música BB', hasToggle: true },
  { id: 'esquadrao', code: 'esquadrão', title: 'Bots Níveis', hasToggle: true },
  { id: 'ampulheta', code: 'ampulheta', title: 'Tempo DLC', hasToggle: true },
  { id: 'filme', code: 'filme', title: 'Cutscenes', hasToggle: true },
  { id: 'arsenal', code: 'arsenal', title: 'Todas Armas', hasToggle: true },
  { id: 'autoclick', code: 'autoclick', title: 'Auto Click', hasToggle: true },
  { id: 'vanguarda', code: 'vanguarda', title: 'Personagens', hasToggle: true },
  ...EXTRA_CHEAT_LIST.map((c) => ({
    id: c.id,
    code: c.code,
    title: c.title,
    hasToggle: true,
  })),
  { id: 'nao_sei', code: 'não sei', title: 'Lista Cheats', hasToggle: false },
];

function normalizeCheatInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function PresetThumbnail({ preset }: { preset: ArenaPreset }) {
  const src = useMemo(() => {
    return renderArenaThumbnail(preset.layout, ARENA_WIDTH, ARENA_HEIGHT) || preset.previewDataUrl || '';
  }, [preset]);

  return (
    <div className="w-[196px] h-[110px] sm:w-[232px] sm:h-[130px] shrink-0 bg-[#070a0f] border-2 border-[#2a3040] overflow-hidden">
      {src && (
        <img
          src={src}
          alt={preset.name}
          className="w-full h-full object-cover pixel-canvas block"
        />
      )}
    </div>
  );
}

function getWorldMapNodes() {
  return [
    { id: 'clearing_1' as const, type: 'graveyard' as const, x: 335, y: 270, name: tx('Cemitério', 'Cemetery'), enabled: true },
    { id: 'pines_2' as const, type: 'campfire' as const, x: 585, y: 195, name: tx('Fogueira', 'Campfire'), enabled: true },
    { id: 'heart_3' as const, type: 'city' as const, x: 585, y: 345, name: tx('Cidade', 'City'), enabled: true },
  ];
}

function worldMapHash(ix: number, iy: number, salt: number): number {
  let n = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(salt, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function buildWorldMapObstacles(
  cemeteryPos: { x: number; y: number },
  campfirePos: { x: number; y: number },
  cityPos: { x: number; y: number }
): Obstacle[] {
  const obstacles: Obstacle[] = [];
  const fork = {
    x: (cemeteryPos.x + campfirePos.x) * 0.5 - 8,
    y: (cemeteryPos.y + (campfirePos.y + cityPos.y) * 0.5) * 0.5,
  };

  const distSeg = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq)) : 0;
    return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
  };

  // Visible camera area at 2x zoom centered at (480, 270) spans x: 240..720, y: 135..405.
  // Pack dense forest + rocks + bushes + stumps across x: 205..755, y: 112..432.
  let idx = 0;
  for (let gy = 114; gy <= 430; gy += 19) {
    for (let gx = 208; gx <= 752; gx += 22) {
      idx++;
      const jx = (worldMapHash(gx, gy, 11) - 0.5) * 14;
      const jy = (worldMapHash(gx, gy, 23) - 0.5) * 11;
      const x = Math.round(gx + jx);
      const y = Math.round(gy + jy);

      // Keep clearings tight around the 3 illuminated points & narrow trail breathing space
      if (Math.hypot(x - cemeteryPos.x, (y - cemeteryPos.y) * 1.1) < 62) continue;
      if (Math.hypot(x - campfirePos.x, (y - campfirePos.y) * 1.12) < 46) continue;
      if (Math.hypot(x - cityPos.x, (y - cityPos.y) * 1.08) < 64) continue;

      const dTrail = Math.min(
        distSeg(x, y, cemeteryPos.x + 28, cemeteryPos.y, fork.x, fork.y),
        distSeg(x, y, fork.x, fork.y, campfirePos.x - 16, campfirePos.y + 8),
        distSeg(x, y, fork.x, fork.y, cityPos.x - 28, cityPos.y - 6)
      );
      if (dTrail < 14) continue;

      const roll = worldMapHash(gx, gy, 37);
      const variant = Math.floor(worldMapHash(gx, gy, 53) * 5);

      let kind: Obstacle['kind'];
      let radius = 14;
      if (roll < 0.62) {
        kind = 'pine';
        radius = 16;
      } else if (roll < 0.77) {
        kind = 'bush';
        radius = 11;
      } else if (roll < 0.91) {
        kind = 'rock';
        radius = 13;
      } else {
        kind = 'stump';
        radius = 11;
      }

      // Thin the outer trail edges to favor smaller bushes/rocks/stumps over giant pines
      if (dTrail < 22 && kind === 'pine' && worldMapHash(gx, gy, 71) > 0.35) {
        kind = idx % 2 === 0 ? 'bush' : 'stump';
      }

      obstacles.push({ kind, x, y, radius, variant });
    }
  }

  // Campfire clearing detail stumps & rocks around the perimeter
  obstacles.push(
    { kind: 'stump', x: campfirePos.x - 24, y: campfirePos.y + 18, radius: 11, variant: 0 },
    { kind: 'stump', x: campfirePos.x + 26, y: campfirePos.y - 16, radius: 11, variant: 1 },
    { kind: 'rock', x: campfirePos.x - 32, y: campfirePos.y - 18, radius: 12, variant: 2 }
  );

  return obstacles;
}

function StageNodeButton({
  stageNum,
  areaType,
  unlocked,
  defaultFocus,
  shaking,
  shakeTick,
  starProgress,
  bestTimeText,
  onClick,
}: {
  stageNum: number;
  areaType: 'graveyard' | 'campfire' | 'city';
  unlocked: boolean;
  defaultFocus?: boolean;
  shaking?: boolean;
  shakeTick?: number;
  starProgress?: {
    earned: number;
    total: number;
    unlockThreshold?: number;
  };
  bestTimeText?: string | null;
  onClick: () => void;
}) {
  const lockedVisualClass = !unlocked ? 'grayscale brightness-75' : '';
  const hasStars = Boolean(starProgress && starProgress.total > 0);
  const earnedCount = starProgress?.earned ?? 0;
  const totalCount = starProgress?.total ?? 0;

  return (
    <button
      type="button"
      data-default-focus={defaultFocus ? 'true' : undefined}
      data-no-ui-click={!unlocked ? 'true' : undefined}
      onClick={onClick}
      aria-label={
        unlocked
          ? hasStars
            ? tx(
                `Nível ${stageNum} (${earnedCount} de ${totalCount} estrelas)`,
                `Stage ${stageNum} (${earnedCount} of ${totalCount} stars)`
              )
            : tx(`Nível ${stageNum}`, `Stage ${stageNum}`)
          : tx(`Nível ${stageNum} trancado`, `Stage ${stageNum} locked`)
      }
      className={`ui-focusable group relative flex flex-col items-center justify-center cursor-pointer transition-all duration-300 ease-out ${
        unlocked
          ? 'brightness-90 hover:brightness-115 hover:scale-110 focus:scale-110 active:scale-95'
          : 'hover:scale-105 opacity-85'
      }`}
    >
      <div
        key={shakeTick ? `shake-${shakeTick}` : 'idle'}
        className={`flex flex-col items-center ${shaking ? 'animate-locked-shake' : ''}`}
      >
      <div className="relative w-[clamp(58px,min(18dvh,23vw),96px)] h-[clamp(58px,min(18dvh,23vw),96px)] flex items-center justify-center">
        {areaType === 'graveyard' ? (
          <svg
            viewBox="0 0 64 64"
            className={`w-full h-full drop-shadow-[0_5px_0_rgba(0,0,0,0.85)] ${lockedVisualClass}`}
            shapeRendering="crispEdges"
          >
            {/* Dirt grave mound */}
            <rect x="8" y="48" width="48" height="10" fill="#2a1f1a" stroke="#120c09" strokeWidth="2" />
            <rect x="12" y="45" width="40" height="6" fill="#423026" />
            <rect x="18" y="47" width="28" height="4" fill="#574033" />
            {/* Tombstone arch */}
            <path
              d="M16 47 V20 L22 12 H42 L48 20 V47 Z"
              fill={unlocked ? '#6e7787' : '#434954'}
              stroke="#161922"
              strokeWidth="2.5"
            />
            <path
              d="M20 45 V21 L24 15 H40 L44 21 V45 Z"
              fill={unlocked ? '#8792a6' : '#525966'}
            />
            <rect x="20" y="18" width="4" height="22" fill={unlocked ? '#a4b0c7' : '#636b7a'} opacity="0.55" />
            {/* Chiseled stone border & cracks */}
            <rect x="21" y="21" width="22" height="20" fill={unlocked ? '#555e6e' : '#3a404a'} />
            <rect x="38" y="13" width="3" height="5" fill="#161922" opacity="0.5" />
            <rect x="17" y="34" width="5" height="2" fill="#2d4a35" opacity="0.7" />
          </svg>
        ) : areaType === 'city' ? (
          <svg
            viewBox="0 0 64 64"
            className={`w-full h-full drop-shadow-[0_5px_0_rgba(0,0,0,0.85)] ${lockedVisualClass}`}
            shapeRendering="crispEdges"
          >
            {/* Building silhouette */}
            <rect
              x="12"
              y="14"
              width="40"
              height="44"
              fill={unlocked ? '#394357' : '#282e3b'}
              stroke="#11151f"
              strokeWidth="2.5"
            />
            {/* Right shadow side */}
            <rect x="44" y="15" width="7" height="42" fill={unlocked ? '#252c3b' : '#1b2029'} />
            {/* Rooftop parapet & snow */}
            <rect x="10" y="10" width="44" height="6" fill={unlocked ? '#505e78' : '#363e4f'} stroke="#11151f" strokeWidth="2" />
            <rect x="11" y="8" width="42" height="4" fill={unlocked ? '#dcebfa' : '#8592a3'} />
            {/* Upper lit windows */}
            <rect x="17" y="19" width="6" height="6" fill={unlocked ? '#f5b951' : '#2b3240'} />
            <rect x="29" y="19" width="6" height="6" fill={unlocked ? '#ffe082' : '#2b3240'} />
            <rect x="41" y="19" width="2" height="6" fill={unlocked ? '#f5b951' : '#2b3240'} />
            {/* Lower windows & door */}
            <rect x="17" y="44" width="6" height="6" fill={unlocked ? '#ffe082' : '#2b3240'} />
            <rect x="28" y="47" width="8" height="10" fill="#1a1e29" />
            <rect x="41" y="44" width="2" height="6" fill={unlocked ? '#252c3b' : '#1b2029'} />
            {/* Center number plaque */}
            <rect x="16" y="27" width="28" height="15" fill="#141824" stroke={unlocked ? '#6ea8f0' : '#3a4254'} strokeWidth="1.5" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 64 64"
            className={`w-full h-full drop-shadow-[0_5px_0_rgba(0,0,0,0.85)] ${lockedVisualClass}`}
            shapeRendering="crispEdges"
          >
            {/* Jagged outer bark silhouette */}
            <path
              d="M20 4 h24 l6 4 l4 6 l4 8 v20 l-4 8 l-5 6 l-7 4 H22 l-7 -4 l-5 -6 l-4 -8 V22 l4 -8 l4 -6 z"
              fill={unlocked ? '#4e2b15' : '#32363f'}
              stroke="#140c06"
              strokeWidth="2.5"
            />
            <path
              d="M22 7 h20 l6 5 l4 7 v22 l-4 8 l-6 5 H22 l-6 -5 l-4 -8 V19 l4 -7 z"
              fill={unlocked ? '#6e3d1e' : '#454b57'}
            />
            {/* Cut wood face */}
            <path
              d="M22 10 h20 l6 6 l2 6 v18 l-3 7 l-5 5 H22 l-5 -5 l-3 -7 V22 l2 -6 z"
              fill={unlocked ? '#cfa06b' : '#737a87'}
            />
            {/* Annual growth rings */}
            <ellipse cx="32" cy="31" rx="16" ry="15" fill="none" stroke={unlocked ? '#b8824d' : '#5e6470'} strokeWidth="1.5" />
            <ellipse cx="32" cy="31" rx="12" ry="11.5" fill={unlocked ? '#e5be8a' : '#8e95a3'} stroke={unlocked ? '#b8824d' : '#5e6470'} strokeWidth="1.2" />
            <ellipse cx="32" cy="31" rx="8" ry="7.5" fill="none" stroke={unlocked ? '#b8824d' : '#5e6470'} strokeWidth="1.2" />
            <circle cx="32" cy="31" r="3.5" fill={unlocked ? '#945f32' : '#4a4f59'} opacity="0.55" />
            {/* Natural wood radial check / crack */}
            <path d="M32 31 L42 44 M32 31 L20 18" stroke={unlocked ? '#4e2b15' : '#32363f'} strokeWidth="1.4" opacity="0.55" />
          </svg>
        )}

        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span
            className={`font-pixel-display text-[17px] sm:text-[19px] leading-none drop-shadow-[0_2px_0_#000] ${
              areaType === 'city' ? 'mt-0.5 ' : areaType === 'graveyard' ? '-mt-1 ' : ''
            }${
              unlocked
                ? 'text-[#fff7e2] group-hover:text-[#ffcf70] group-focus:text-[#ffcf70]'
                : 'text-[#9aa3b2]'
            }`}
          >
            {stageNum}
          </span>
          {!unlocked && (
            <svg
              viewBox="0 0 12 14"
              className="w-3.5 h-3.5 mt-1 drop-shadow-[0_1px_0_#000]"
              shapeRendering="crispEdges"
            >
              <path d="M3 6 V4 a3 3 0 0 1 6 0 V6" fill="none" stroke="#c8ced9" strokeWidth="1.8" />
              <rect x="1.5" y="6" width="9" height="6.5" fill="#707885" stroke="#181c24" strokeWidth="1" />
              <rect x="5" y="8" width="2" height="2.5" fill="#181c24" />
            </svg>
          )}
        </div>
      </div>

      {hasStars && (
        <div
          className={`mt-1 px-1.5 py-0.5 bg-[#0a0d14]/90 border border-[#2c3448] flex items-center gap-[2px] shadow-[0_2px_0_rgba(0,0,0,0.8)] ${lockedVisualClass}`}
          title={tx(`${earnedCount}/${totalCount} estrelas`, `${earnedCount}/${totalCount} stars`)}
        >
          {Array.from({ length: totalCount }, (_, i) => {
            const idx = i + 1;
            const filled = idx <= earnedCount;
            const isRedSeventh = idx === totalCount && earnedCount >= totalCount;
            const afterThreshold =
              starProgress?.unlockThreshold !== undefined && idx === starProgress.unlockThreshold + 1;
            return (
              <span
                key={idx}
                className={`inline-flex items-center ${afterThreshold ? 'ml-[2px] pl-[2px] border-l border-[#404b66]' : ''}`}
              >
                <PixelStarIcon filled={filled} size={8} redLine={isRedSeventh} />
              </span>
            );
          })}
        </div>
      )}
      {bestTimeText && (
        <div
          className={`mt-1 px-1.5 py-0.5 bg-[#0a0d14]/90 border border-[#2c3448] font-pixel-ui text-[7.5px] leading-none text-[#7dd3fc] tabular-nums shadow-[0_2px_0_rgba(0,0,0,0.8)] ${lockedVisualClass}`}
        >
          {bestTimeText}
        </div>
      )}
      </div>
    </button>
  );
}

function PixelBookDlcIcon({ bookTheme = 'green' }: { bookTheme?: DlcBookTheme }) {
  const palette =
    bookTheme === 'black'
      ? {
          cover: '#111318',
          stroke: '#040507',
          spine: '#1c2029',
          clasp: '#8e97ad',
          front: '#222733',
          inner: '#161922',
          innerStroke: '#767f94',
          pages: '#c4cad6',
          pagesShade: '#7d8596',
          ribbon: '#525a6b',
          emblem: '#cfd6e6',
        }
      : bookTheme === 'cyan'
        ? {
            cover: '#0c242b',
            stroke: '#040d10',
            spine: '#144452',
            clasp: '#74e8ff',
            front: '#1b5e70',
            inner: '#113f4d',
            innerStroke: '#74e8ff',
            pages: '#d2f4fa',
            pagesShade: '#81bfcc',
            ribbon: '#25b7d4',
            emblem: '#9ef3ff',
          }
        : bookTheme === 'green'
          ? {
              cover: '#0c1c12',
              stroke: '#040a06',
              spine: '#1b3d26',
              clasp: '#78c98e',
              front: '#235232',
              inner: '#173822',
              innerStroke: '#78c98e',
              pages: '#cfe6d5',
              pagesShade: '#7fa88b',
              ribbon: '#388e52',
              emblem: '#a8e6b9',
            }
          : {
              cover: '#2c1d18',
              stroke: '#0d0806',
              spine: '#4f2f21',
              clasp: '#c79546',
              front: '#6b3d28',
              inner: '#522c1c',
              innerStroke: '#c79546',
              pages: '#dfd2b5',
              pagesShade: '#a8997a',
              ribbon: '#b8382c',
              emblem: '#e8b85b',
            };
  return (
    <svg
      viewBox="0 0 64 64"
      className="w-full h-full drop-shadow-[0_5px_0_rgba(0,0,0,0.85)]"
      shapeRendering="crispEdges"
    >
      {/* Book cover & shadow */}
      <rect
        x="12"
        y="10"
        width="40"
        height="44"
        fill={palette.cover}
        stroke={palette.stroke}
        strokeWidth="2.5"
      />
      {/* Spine */}
      <rect x="12" y="10" width="9" height="44" fill={palette.spine} />
      <rect x="14" y="15" width="5" height="3" fill={palette.clasp} />
      <rect x="14" y="29" width="5" height="3" fill={palette.clasp} />
      <rect x="14" y="44" width="5" height="3" fill={palette.clasp} />
      {/* Cover front */}
      <rect x="21" y="12" width="29" height="40" fill={palette.front} />
      <rect
        x="25"
        y="17"
        width="20"
        height="24"
        fill={palette.inner}
        stroke={palette.innerStroke}
        strokeWidth="1.5"
      />
      {/* Pages bottom edge */}
      <rect x="21" y="48" width="28" height="4" fill={palette.pages} />
      <rect x="21" y="50" width="28" height="1.5" fill={palette.pagesShade} />
      {/* Bookmark ribbon */}
      <rect x="33" y="51" width="5" height="7" fill={palette.ribbon} />
      {/* Emblem */}
      <rect x="32" y="24" width="6" height="8" fill={palette.emblem} />
      <rect x="30" y="26" width="10" height="4" fill={palette.emblem} />
    </svg>
  );
}

function PixelSkullDlcIcon() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="w-full h-full drop-shadow-[0_5px_0_rgba(0,0,0,0.85)]"
      shapeRendering="crispEdges"
    >
      {/* Skull cranium */}
      <path
        d="M16 14 H48 L52 22 V36 L44 43 V52 H20 V43 L12 36 V22 Z"
        fill="#a3a8b3"
        stroke="#12141a"
        strokeWidth="2.5"
      />
      <rect x="18" y="16" width="28" height="12" fill="#d0d5df" />
      {/* Cheek shading */}
      <rect x="15" y="28" width="5" height="9" fill="#777e8c" />
      <rect x="44" y="28" width="5" height="9" fill="#777e8c" />
      {/* Eye sockets */}
      <rect x="19" y="24" width="9" height="9" fill="#141821" />
      <rect x="36" y="24" width="9" height="9" fill="#141821" />
      <rect x="22" y="27" width="3" height="3" fill="#ff5959" opacity="0.7" />
      <rect x="39" y="27" width="3" height="3" fill="#ff5959" opacity="0.7" />
      {/* Nasal cavity */}
      <rect x="29" y="34" width="6" height="6" fill="#141821" />
      {/* Jaw & teeth */}
      <rect x="23" y="43" width="18" height="7" fill="#7d8491" />
      <rect x="25" y="44" width="3" height="5" fill="#d7dce6" />
      <rect x="30.5" y="44" width="3" height="5" fill="#d7dce6" />
      <rect x="36" y="44" width="3" height="5" fill="#d7dce6" />
    </svg>
  );
}

function DlcStageNodeButton({
  kind,
  bookTheme = 'green',
  title,
  unlocked,
  implemented,
  animateUnlock = false,
  onClick,
}: {
  kind: 'book' | 'skull';
  bookTheme?: DlcBookTheme;
  title: string;
  unlocked: boolean;
  implemented: boolean;
  animateUnlock?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={!unlocked}
      aria-disabled={!unlocked}
      onClick={unlocked ? onClick : undefined}
      aria-label={
        unlocked
          ? implemented
            ? title
            : tx(`${title} (em breve)`, `${title} (coming soon)`)
          : tx(`${title} (bloqueado)`, `${title} (locked)`)
      }
      className={`group relative flex flex-col items-center justify-center transition-all duration-300 ease-out ${
        unlocked
          ? 'ui-focusable cursor-pointer hover:scale-105'
          : 'cursor-not-allowed opacity-45 grayscale'
      }`}
    >
      <div
        className={`relative w-[clamp(58px,min(18dvh,23vw),96px)] h-[clamp(58px,min(18dvh,23vw),96px)] flex items-center justify-center transition-all duration-300 ease-out ${
          unlocked ? 'brightness-90 group-hover:brightness-120' : 'brightness-75'
        } ${animateUnlock ? 'animate-dlc-unlock' : ''}`}
      >
        {kind === 'skull' ? <PixelSkullDlcIcon /> : <PixelBookDlcIcon bookTheme={bookTheme} />}
      </div>
    </button>
  );
}

const WORLD_MAP_INTRO_SEEN_KEY = 'midnight_guys_world_map_intro_seen_v1';

function useAnimatedMount<T>(value: T, exitMs = 175): {
  rendered: boolean;
  closing: boolean;
  lastValue: T;
} {
  const isOpen = Boolean(value);
  const [rendered, setRendered] = useState<boolean>(isOpen);
  const [closing, setClosing] = useState<boolean>(false);
  const lastValueRef = useRef<T>(value);
  if (isOpen) {
    lastValueRef.current = value;
  }

  useEffect(() => {
    if (isOpen) {
      setRendered(true);
      setClosing(false);
      return;
    }
    if (!rendered) return;
    setClosing(true);
    const t = window.setTimeout(() => {
      setRendered(false);
      setClosing(false);
    }, exitMs);
    return () => window.clearTimeout(t);
  }, [isOpen, rendered, exitMs]);

  return { rendered, closing, lastValue: isOpen ? value : lastValueRef.current };
}

function DirectArenaLevelSelector({
  matchSetup,
  progressRev = 0,
  isMobile = false,
  language = 'pt-BR',
  onSelectStage,
  onSelectDlc,
  onBack,
}: {
  matchSetup: MatchSetupConfig;
  progressRev?: number;
  isMobile?: boolean;
  language?: GameLanguage;
  onSelectStage: (areaId: 'clearing_1' | 'pines_2' | 'heart_3', stageNum: number) => void;
  onSelectDlc?: (areaId: 'clearing_1' | 'pines_2' | 'heart_3', dlcId: DlcId) => void;
  onBack: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [alertMsg, setAlertMsg] = useState<string | null>(null);
  const shakingAreaRef = useRef<{ id: string; untilMs: number } | null>(null);
  const [shakingStage, setShakingStage] = useState<{ num: number; tick: number } | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const alertTimerRef = useRef<number | null>(null);
  const stageProgress = useMemo(() => loadStageProgress(), [progressRev]);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      if (alertTimerRef.current !== null) window.clearTimeout(alertTimerRef.current);
    };
  }, []);

  const levelNodes = useMemo(
    () =>
      getWorldMapNodes().map((node) => ({
        ...node,
        enabled: isAreaUnlocked(node.id, stageProgress),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stageProgress, language]
  );

  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const hoveredNodeRef = useRef<string | null>(null);
  const hoverBlendRef = useRef<Map<string, number>>(new Map());
  const showKeyboardBracketRef = useRef<boolean>(false);
  const selectionInputModeRef = useRef<'pointer' | 'keyboard'>('pointer');
  const [showKeyboardBracket, setShowKeyboardBracket] = useState(false);

  useEffect(() => {
    hoveredNodeRef.current = hoveredNode;
  }, [hoveredNode]);

  useEffect(() => {
    showKeyboardBracketRef.current = showKeyboardBracket;
  }, [showKeyboardBracket]);

  const [introDone, setIntroDone] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(WORLD_MAP_INTRO_SEEN_KEY) === '1';
    } catch {
      return true;
    }
  });
  const introStartMsRef = useRef<number | null>(null);
  const lastFrameMsRef = useRef<number | null>(null);
  const timeRef = useRef<number>(0);
  const litAreasRef = useRef<Set<CampaignAreaId>>(new Set(loadWorldMapLitAreas()));
  const areaLightAnimRef = useRef<Map<CampaignAreaId, { startMs: number; done: boolean }>>(
    new Map()
  );

  useEffect(() => {
    if (!introDone) return;
    const now = performance.now();
    for (const node of levelNodes) {
      if (node.id === 'pines_2') continue;
      if (node.enabled && !litAreasRef.current.has(node.id)) {
        if (!areaLightAnimRef.current.has(node.id)) {
          areaLightAnimRef.current.set(node.id, { startMs: now, done: false });
        }
      }
    }
  }, [introDone, levelNodes]);

  const [selectedNodeForStages, setSelectedNodeForStages] = useState<{
    id: 'clearing_1' | 'pines_2' | 'heart_3';
    type: 'graveyard' | 'campfire' | 'city';
    name: string;
    enabled: boolean;
  } | null>(null);
  const stageModalAnim = useAnimatedMount(selectedNodeForStages, 175);
  const stageModalNode = stageModalAnim.lastValue;
  const selectedNodeForStagesRef = useRef(selectedNodeForStages);
  useEffect(() => {
    selectedNodeForStagesRef.current = selectedNodeForStages;
    selectionInputModeRef.current = 'pointer';
    setShowKeyboardBracket(false);
    document.documentElement.dataset.kbdNav = 'false';
  }, [selectedNodeForStages]);
  const [seenUnlockedDlcs, setSeenUnlockedDlcs] = useState<Set<DlcId>>(
    () => new Set(loadSeenUnlockedDlcs())
  );
  const [animatingDlcIds, setAnimatingDlcIds] = useState<Set<DlcId>>(() => new Set());
  const dlcUnlockAnimTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (dlcUnlockAnimTimerRef.current !== null) {
      window.clearTimeout(dlcUnlockAnimTimerRef.current);
      dlcUnlockAnimTimerRef.current = null;
    }
    if (!selectedNodeForStages || !areAreaDlcsVisible(selectedNodeForStages.id, stageProgress)) {
      setAnimatingDlcIds(new Set());
      return;
    }
    const newlyUnlocked: DlcId[] = [];
    for (const dlcSlot of [1, 2, 3] as DlcSlotNumber[]) {
      const dlcId = getDlcId(selectedNodeForStages.id, dlcSlot);
      if (
        selectedNodeForStages.enabled &&
        isDlcUnlocked(dlcId, stageProgress) &&
        !seenUnlockedDlcs.has(dlcId)
      ) {
        newlyUnlocked.push(dlcId);
      }
    }
    if (newlyUnlocked.length > 0) {
      setAnimatingDlcIds(new Set(newlyUnlocked));
      dlcUnlockAnimTimerRef.current = window.setTimeout(() => {
        markDlcsSeenUnlocked(newlyUnlocked);
        setSeenUnlockedDlcs((prev) => new Set([...prev, ...newlyUnlocked]));
        setAnimatingDlcIds(new Set());
        dlcUnlockAnimTimerRef.current = null;
      }, 450);
    } else {
      setAnimatingDlcIds(new Set());
    }
    return () => {
      if (dlcUnlockAnimTimerRef.current !== null) {
        window.clearTimeout(dlcUnlockAnimTimerRef.current);
        dlcUnlockAnimTimerRef.current = null;
      }
    };
  }, [selectedNodeForStages, stageProgress, seenUnlockedDlcs]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      focusDefaultInActiveScope();
    }, 25);
    return () => window.clearTimeout(timer);
  }, [selectedNodeForStages]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (selectedNodeForStages) {
          setSelectedNodeForStages(null);
        } else {
          onBack();
        }
        return;
      }
      if (
        !isMobile &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)
      ) {
        selectionInputModeRef.current = 'keyboard';
        setShowKeyboardBracket(true);
      }
      if (e.code === 'KeyW') {
        e.preventDefault();
        moveSpatialFocus('up');
      } else if (e.code === 'KeyS') {
        e.preventDefault();
        moveSpatialFocus('down');
      } else if (e.code === 'KeyA') {
        e.preventDefault();
        moveSpatialFocus('left');
      } else if (e.code === 'KeyD') {
        e.preventDefault();
        moveSpatialFocus('right');
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [selectedNodeForStages, onBack, isMobile]);

  const mapScene = useMemo(() => {
    const cemeteryPos = levelNodes[0];
    const campfirePos = levelNodes[1];
    const cityPos = levelNodes[2];
    const obstacles = buildWorldMapObstacles(cemeteryPos, campfirePos, cityPos);
    const ground = buildWorldMapGroundCanvas(960, 540, obstacles, cemeteryPos, campfirePos, cityPos);
    const sortedObstacles = [...obstacles].sort((a, b) => a.y - b.y);
    return { ground, sortedObstacles, lightRenderer: new PixelLightRenderer() };
  }, [levelNodes]);

  useEffect(() => {
    let animId: number;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const smooth01 = (v: number) => {
      const c = Math.max(0, Math.min(1, v));
      return c * c * (3 - 2 * c);
    };

    const render = () => {
      timeRef.current += 0.02;
      const time = timeRef.current;
      const nowMs = performance.now();

      let campfireT = 1;
      let revealRestT = 1;
      if (!introDone) {
        if (introStartMsRef.current === null) {
          introStartMsRef.current = nowMs;
        }
        const elapsed = Math.max(0, nowMs - introStartMsRef.current);
        campfireT = smooth01(elapsed / 2000);
        revealRestT = smooth01((elapsed - 2000) / 1000);
        if (elapsed >= 3000) {
          try {
            window.localStorage.setItem(WORLD_MAP_INTRO_SEEN_KEY, '1');
          } catch {
            // Ignore storage errors
          }
          setIntroDone(true);
        }
      }

      ctx.clearRect(0, 0, 960, 540);
      ctx.imageSmoothingEnabled = false;

      ctx.save();
      // Camera zoomed 2.0x centered at (480, 270) -> visible world rect is x: 240..720, y: 135..405
      ctx.translate(480, 270);
      ctx.scale(2.0, 2.0);
      ctx.translate(-480, -270);

      ctx.drawImage(mapScene.ground, 0, 0);

      // Build Y-sorted draw queue combining dense trees/rocks/bushes and the 3 location scenes
      const drawables: Array<{ sortY: number; draw: () => void }> = mapScene.sortedObstacles.map(
        (obs) => ({
          sortY: obs.y,
          draw: () => drawObstacle(ctx, obs),
        })
      );

      const activeAreaShake = shakingAreaRef.current;
      const getAreaShake = (nodeId: string): { ox: number; oy: number } => {
        if (!activeAreaShake || activeAreaShake.id !== nodeId || nowMs >= activeAreaShake.untilMs) {
          return { ox: 0, oy: 0 };
        }
        const progress = Math.max(0, (activeAreaShake.untilMs - nowMs) / 460);
        return {
          ox: Math.round(Math.sin(nowMs * 0.09) * 4.5 * progress),
          oy: Math.round(Math.cos(nowMs * 0.125) * 2.2 * progress),
        };
      };

      const getAreaRevealT = (node: (typeof levelNodes)[number]): number => {
        if (node.id === 'pines_2') return 1;
        if (!node.enabled) return 0;
        if (litAreasRef.current.has(node.id)) return 1;
        if (!introDone) return 0;
        let anim = areaLightAnimRef.current.get(node.id);
        if (!anim) {
          anim = { startMs: nowMs, done: false };
          areaLightAnimRef.current.set(node.id, anim);
        }
        const elapsed = Math.max(0, nowMs - anim.startMs);
        const t = smooth01(elapsed / 300);
        if (elapsed >= 300 && !anim.done) {
          anim.done = true;
          litAreasRef.current.add(node.id);
          markWorldMapAreaLit(node.id);
        }
        return t;
      };

      const lerpVal = (a: number, b: number, t: number) => a + (b - a) * t;
      const areaRevealByNodeId = new Map<string, number>();
      for (const node of levelNodes) {
        areaRevealByNodeId.set(node.id, getAreaRevealT(node));
      }

      const prevMs = lastFrameMsRef.current ?? nowMs;
      const frameDt = Math.min(0.1, Math.max(0.001, (nowMs - prevMs) / 1000));
      lastFrameMsRef.current = nowMs;
      const hoverStep = frameDt / 0.3;

      const hoverBlendByNodeId = new Map<string, number>();
      for (const node of levelNodes) {
        const target = introDone && !isMobile && hoveredNodeRef.current === node.id ? 1 : 0;
        const cur = hoverBlendRef.current.get(node.id) ?? 0;
        const next =
          target > cur ? Math.min(1, cur + hoverStep) : Math.max(0, cur - hoverStep);
        hoverBlendRef.current.set(node.id, next);
        hoverBlendByNodeId.set(node.id, smooth01(next));
      }

      for (const node of levelNodes) {
        const hT = hoverBlendByNodeId.get(node.id) ?? 0;
        const isHover = hT > 0.35;
        const { ox, oy } = getAreaShake(node.id);
        const areaReveal = areaRevealByNodeId.get(node.id) ?? 0;
        if (node.type === 'graveyard') {
          drawables.push({
            sortY: node.y,
            draw: () =>
              drawWorldMapGraveyard(
                ctx,
                node.x + ox,
                node.y + oy,
                time,
                isHover,
                (introDone || revealRestT > 0.35) && node.enabled && areaReveal > 0.25
              ),
          });
        } else if (node.type === 'city') {
          drawables.push({
            sortY: node.y,
            draw: () =>
              drawWorldMapCity(
                ctx,
                node.x + ox,
                node.y + oy,
                time,
                isHover,
                (introDone || revealRestT > 0.35) && node.enabled && areaReveal > 0.25
              ),
          });
        } else {
          const fuel = campfireT < 0.04 ? 0 : Math.max(1, Math.round(32 * campfireT));
          drawables.push({
            sortY: node.y,
            draw: () => {
              drawWoodpile(ctx, node.x + ox + 28, node.y + oy - 6, 48);
              drawCampfire(
                ctx,
                node.x + ox,
                node.y + oy,
                fuel,
                time,
                false,
                0.3 * hT
              );
            },
          });
        }
      }

      drawables.sort((a, b) => a.sortY - b.sortY);
      for (const item of drawables) {
        item.draw();
      }

      ctx.restore();

      const lights: Array<{
        x: number;
        y: number;
        radius: number;
        tint: string;
        glowAlpha: number;
        glowRadius: number;
        maxIntensity: number;
      }> = [];

      for (const node of levelNodes) {
        const sx = (node.x - 480) * 2.0 + 480;
        const sy = (node.y - 270) * 2.0 + 270;
        const hT = hoverBlendByNodeId.get(node.id) ?? 0;
        const areaReveal = areaRevealByNodeId.get(node.id) ?? 0;
        if (node.type === 'graveyard') {
          if (revealRestT <= 0.01) continue;
          const tLit = node.enabled ? areaReveal : 0;
          const bloom = tLit > 0 && tLit < 1 ? Math.sin(tLit * Math.PI) * 18 : 0;
          const lockedRadius = lerpVal(112, 168, hT);
          const unlockedRadius = lerpVal(158, 214, hT);
          const lockedGlowA = lerpVal(0, 0.08, hT);
          const unlockedGlowA = lerpVal(0.09, 0.2, hT);
          const lockedGlowR = lerpVal(56, 86, hT);
          const unlockedGlowR = lerpVal(78, 116, hT);
          const lockedMax = lerpVal(0.34, 0.68, hT);
          const unlockedMax = 1.0;
          const tintAlpha = tLit > 0.15 ? lerpVal(0.02, lerpVal(0.09, 0.14, hT), tLit) : lerpVal(0.01, 0.05, hT);
          const rCol = Math.round(lerpVal(90, 110, hT));
          const gCol = Math.round(lerpVal(125, 170, hT));
          const bCol = Math.round(lerpVal(115, 155, hT));
          lights.push({
            x: sx,
            y: sy - 16,
            radius: (lerpVal(lockedRadius, unlockedRadius, tLit) + bloom) * (0.35 + 0.65 * revealRestT),
            tint:
              tLit > 0.15
                ? `rgba(135, 240, 200, ${tintAlpha.toFixed(3)})`
                : `rgba(${rCol}, ${gCol}, ${bCol}, ${lerpVal(0.01, 0.05, hT).toFixed(3)})`,
            glowAlpha: lerpVal(lockedGlowA, unlockedGlowA, tLit) * revealRestT,
            glowRadius: (lerpVal(lockedGlowR, unlockedGlowR, tLit) + bloom * 0.5) * (0.4 + 0.6 * revealRestT),
            maxIntensity: lerpVal(lockedMax, unlockedMax, tLit) * revealRestT,
          });
        } else if (node.type === 'city') {
          if (revealRestT <= 0.01) continue;
          const tLit = node.enabled ? areaReveal : 0;
          const bloom = tLit > 0 && tLit < 1 ? Math.sin(tLit * Math.PI) * 18 : 0;
          const lockedRadius = lerpVal(144, 196, hT);
          const unlockedRadius = lerpVal(166, 222, hT);
          const lockedGlowA = lerpVal(0.015, 0.09, hT);
          const unlockedGlowA = lerpVal(0.11, 0.21, hT);
          const lockedGlowR = lerpVal(68, 96, hT);
          const unlockedGlowR = lerpVal(82, 118, hT);
          const lockedMax = lerpVal(0.62, 0.88, hT);
          const unlockedMax = 1.0;
          const tintAlpha = tLit > 0.15 ? lerpVal(0.03, lerpVal(0.11, 0.16, hT), tLit) : lerpVal(0.02, 0.07, hT);
          const rCol = Math.round(lerpVal(130, 135, hT));
          const gCol = Math.round(lerpVal(175, 190, hT));
          const bCol = Math.round(lerpVal(230, 245, hT));
          lights.push({
            x: sx - 10,
            y: sy - 10,
            radius: (lerpVal(lockedRadius, unlockedRadius, tLit) + bloom) * (0.35 + 0.65 * revealRestT),
            tint:
              tLit > 0.15
                ? `rgba(135, 200, 255, ${tintAlpha.toFixed(3)})`
                : `rgba(${rCol}, ${gCol}, ${bCol}, ${lerpVal(0.02, 0.07, hT).toFixed(3)})`,
            glowAlpha: lerpVal(lockedGlowA, unlockedGlowA, tLit) * revealRestT,
            glowRadius: (lerpVal(lockedGlowR, unlockedGlowR, tLit) + bloom * 0.5) * (0.4 + 0.6 * revealRestT),
            maxIntensity: lerpVal(lockedMax, unlockedMax, tLit) * revealRestT,
          });
        } else {
          if (campfireT <= 0.01) continue;
          lights.push({
            x: sx,
            y: sy - 8,
            radius: lerpVal(162, 216, hT) * (0.28 + 0.72 * campfireT),
            tint: `rgba(255, ${Math.round(lerpVal(145, 165, hT))}, ${Math.round(lerpVal(45, 65, hT))}, ${lerpVal(0.11, 0.17, hT).toFixed(3)})`,
            glowAlpha: lerpVal(0.11, 0.21, hT) * campfireT,
            glowRadius: lerpVal(80, 118, hT) * (0.35 + 0.65 * campfireT),
            maxIntensity: campfireT,
          });
        }
      }

      const ambientAlpha = 255 - Math.round(4 * campfireT);
      mapScene.lightRenderer.renderMultiLights(ctx, 960, 540, lights, time, ambientAlpha);

      // Show keyboard corner selector brackets ONLY when navigating via arrows/Tab on desktop
      if (introDone && !isMobile && showKeyboardBracketRef.current && !selectedNodeForStagesRef.current) {
        ctx.save();
        for (const node of levelNodes) {
          if (hoveredNodeRef.current !== node.id) continue;
          const { ox, oy } = getAreaShake(node.id);
          const sx = Math.round((node.x + ox - 480) * 2.0 + 480);
          const sy = Math.round((node.y + oy - 270) * 2.0 + 270);
          const pulse = Math.round(Math.sin(time * 5) * 2);
          const bx = sx - 58 - pulse;
          const bw = 116 + pulse * 2;
          const by = sy - 64 - pulse;
          const bh = 128 + pulse * 2;
          ctx.fillStyle = node.enabled ? '#ffcf70' : '#7b8599';
          ctx.fillRect(bx, by, 14, 3);
          ctx.fillRect(bx, by, 3, 14);
          ctx.fillRect(bx + bw - 14, by, 14, 3);
          ctx.fillRect(bx + bw - 3, by, 3, 14);
          ctx.fillRect(bx, by + bh - 3, 14, 3);
          ctx.fillRect(bx, by + bh - 14, 3, 14);
          ctx.fillRect(bx + bw - 14, by + bh - 3, 14, 3);
          ctx.fillRect(bx + bw - 3, by + bh - 14, 3, 14);
        }
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [levelNodes, mapScene, introDone, isMobile]);

  const getCanvasWorldCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const viewX = (clientX - rect.left) * (960 / rect.width);
    const viewY = (clientY - rect.top) * (540 / rect.height);
    const worldX = (viewX - 480) / 2.0 + 480;
    const worldY = (viewY - 270) / 2.0 + 270;
    return { x: worldX, y: worldY };
  };

  const openAreaNode = (node: (typeof levelNodes)[number]) => {
    if (!introDone) return;
    if (!isMobile && selectionInputModeRef.current === 'keyboard') {
      setHoveredNode(node.id);
    }
    if (!node.enabled) {
      soundEngine.playLockedRattle();
      shakingAreaRef.current = {
        id: node.id,
        untilMs: performance.now() + 460,
      };
      return;
    }
    setSelectedNodeForStages({
      id: node.id,
      type: node.type,
      name: node.name,
      enabled: node.enabled,
    });
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x: clickX, y: clickY } = getCanvasWorldCoords(e.clientX, e.clientY);

    for (const node of levelNodes) {
      const dist = Math.hypot(clickX - node.x, clickY - node.y);
      if (dist <= 62) {
        openAreaNode(node);
        return;
      }
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!introDone || isMobile) return;
    selectionInputModeRef.current = 'pointer';
    setShowKeyboardBracket(false);
    const { x: mouseX, y: mouseY } = getCanvasWorldCoords(e.clientX, e.clientY);

    let found: string | null = null;
    for (const node of levelNodes) {
      const dist = Math.hypot(mouseX - node.x, mouseY - node.y);
      if (dist <= 62) {
        found = node.id;
        break;
      }
    }
    setHoveredNode(found);
  };

  return (
    <div
      data-nav-scope={!selectedNodeForStages ? 'active' : undefined}
      onPointerMove={() => {
        selectionInputModeRef.current = 'pointer';
        if (showKeyboardBracket) setShowKeyboardBracket(false);
      }}
      onPointerDown={() => {
        selectionInputModeRef.current = 'pointer';
        if (showKeyboardBracket) setShowKeyboardBracket(false);
      }}
      className="absolute inset-0 flex flex-col items-center justify-center bg-[#030508] z-50 overflow-hidden select-none"
    >
      {/* Top-left Back Button */}
      <button
        type="button"
        onClick={onBack}
        className={`ui-focusable comic-btn absolute z-40 bg-[#191d2b] text-[#f7ebd0] hover:text-white font-pixel-display cursor-pointer flex items-center gap-2 -rotate-1 hover:rotate-0 ${
          isMobile
            ? 'top-2.5 left-2.5 px-3 py-1.5 text-[10px]'
            : 'top-4 left-4 px-4 py-2.5 text-[11px]'
        }`}
      >
        <span>&larr; {tx('VOLTAR', 'BACK')}</span>
      </button>

      {alertMsg && (
        <div className="comic-caption comic-halftone-paper absolute top-14 sm:top-16 left-1/2 -translate-x-1/2 px-4 sm:px-5 py-1.5 sm:py-2 z-[70] font-pixel-ui text-[10px] sm:text-[11px] -rotate-1 text-center">
          {alertMsg}
        </div>
      )}

      {/* Inline Floating Stage Icon Grid (Tombstones / Cut Logs / Buildings + 3 DLC nodes) */}
      {stageModalAnim.rendered && stageModalNode && (
        <div
          data-nav-scope={!stageModalAnim.closing ? 'active' : undefined}
          onClick={() => setSelectedNodeForStages(null)}
          className={`absolute inset-0 flex flex-col items-center justify-center bg-[#050608]/68 z-50 overflow-y-auto ${
            isMobile ? 'p-2' : 'p-4'
          } ${
            stageModalAnim.closing ? 'comic-backdrop-out' : 'comic-backdrop-in'
          }`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`flex flex-col items-center ${
              isMobile ? 'px-2.5 py-1.5 gap-2.5' : 'px-4 py-3 gap-5'
            } ${
              stageModalAnim.closing ? 'comic-modal-out' : 'comic-modal-pop'
            }`}
          >
            <span
              className={`comic-caption leading-none tracking-wider uppercase -rotate-1 font-comic-display ${
                isMobile ? 'px-2.5 py-0.5 text-[21px]' : 'px-3 py-1 text-[26px] sm:text-[30px]'
              }`}
            >
              {stageModalNode.name}
            </span>

            <div
              className={`grid grid-cols-3 ${
                isMobile
                  ? 'gap-x-3 gap-y-2'
                  : 'gap-x-5 gap-y-4 sm:gap-x-7 sm:gap-y-5'
              }`}
            >
              {Array.from({ length: 6 }, (_, i) => i + 1).map((stageNum) => {
                const isStageUnlocked =
                  stageModalNode.enabled &&
                  isCampaignStageUnlocked(stageModalNode.id, stageNum, stageProgress);
                const graveyardStars =
                  stageModalNode.id === 'clearing_1'
                    ? {
                        earned: stageProgress.graveyardBestStars[stageNum] ?? 0,
                        total: CEMETERY_MAX_STARS,
                        unlockThreshold: CEMETERY_UNLOCK_STARS_REQUIRED,
                      }
                    : undefined;
                const bestSec = stageProgress.graveyardBestTimeSeconds?.[stageNum] ?? 0;
                const graveyardBestTimeText =
                  stageModalNode.id === 'clearing_1' && bestSec > 0
                    ? `REC ${String(Math.floor(bestSec / 60)).padStart(2, '0')}:${String(Math.floor(bestSec % 60)).padStart(2, '0')}`
                    : null;
                return (
                  <StageNodeButton
                    key={stageNum}
                    stageNum={stageNum}
                    areaType={stageModalNode.type}
                    unlocked={isStageUnlocked}
                    defaultFocus={stageNum === (matchSetup.selectedStage || 1)}
                    shaking={shakingStage?.num === stageNum}
                    shakeTick={shakingStage?.num === stageNum ? shakingStage.tick : 0}
                    starProgress={graveyardStars}
                    bestTimeText={graveyardBestTimeText}
                    onClick={() => {
                      if (!stageModalNode.enabled || !isStageUnlocked) {
                        soundEngine.playLockedRattle();
                        setShakingStage((prev) => ({
                          num: stageNum,
                          tick: (prev?.num === stageNum ? prev.tick : 0) + 1,
                        }));
                        if (shakeTimerRef.current !== null) {
                          window.clearTimeout(shakeTimerRef.current);
                        }
                        shakeTimerRef.current = window.setTimeout(() => {
                          setShakingStage(null);
                        }, 440);
                        return;
                      }
                      const chosenId = stageModalNode.id;
                      setSelectedNodeForStages(null);
                      onSelectStage(chosenId, stageNum);
                    }}
                  />
                );
              })}

              {areAreaDlcsVisible(stageModalNode.id, stageProgress) &&
                ([1, 2, 3] as DlcSlotNumber[]).map((dlcSlot) => {
                  const dlcId = getDlcId(stageModalNode.id, dlcSlot);
                  const dlcDef = getDlcDefinition(dlcId);
                  const dlcUnlocked =
                    stageModalNode.enabled && isDlcUnlocked(dlcId, stageProgress);
                  return (
                    <DlcStageNodeButton
                      key={`dlc-${dlcSlot}`}
                      title={dlcDef.title}
                      bookTheme={dlcDef.bookTheme}
                      unlocked={dlcUnlocked}
                      implemented={dlcDef.implemented}
                      animateUnlock={animatingDlcIds.has(dlcId)}
                      kind={stageModalNode.type === 'graveyard' ? 'skull' : 'book'}
                      onClick={() => {
                        if (!dlcUnlocked) {
                          return;
                        }
                        if (!dlcDef.implemented || !onSelectDlc) {
                          setAlertMsg(
                            tx(
                              'DLC ainda não está pronta! Este conteúdo extra chegará em breve.',
                              'DLC is not ready yet! This extra content is coming soon.'
                            )
                          );
                          if (alertTimerRef.current !== null) {
                            window.clearTimeout(alertTimerRef.current);
                          }
                          alertTimerRef.current = window.setTimeout(() => setAlertMsg(null), 2800);
                          return;
                        }
                        const chosenArea = stageModalNode.id;
                        setSelectedNodeForStages(null);
                        onSelectDlc(chosenArea, dlcId);
                      }}
                    />
                  );
                })}
            </div>
          </div>
        </div>
      )}

      <div
        className={`relative aspect-video w-full max-w-full max-h-full flex items-center justify-center ${
          hoveredNode && !isMobile ? 'cursor-pointer' : 'cursor-default'
        }`}
      >
        <canvas
          ref={canvasRef}
          width={960}
          height={540}
          onClick={handleCanvasClick}
          onMouseMove={handleCanvasMouseMove}
          onMouseLeave={() => {
            if (selectionInputModeRef.current === 'pointer') {
              setHoveredNode(null);
            }
          }}
          className="w-full h-full object-contain pixel-canvas block"
        />

        {/* Keyboard & Gamepad focusable targets over the 3 world map level nodes */}
        {!selectedNodeForStages &&
          levelNodes.map((node) => {
            const sxPct = (((node.x - 480) * 2.0 + 480) / 960) * 100;
            const syPct = (((node.y - 270) * 2.0 + 270) / 540) * 100;
            const isDefault = node.id === (hoveredNode ?? matchSetup.selectedAreaId ?? 'pines_2');
            return (
              <button
                key={node.id}
                type="button"
                data-default-focus={isDefault ? 'true' : undefined}
                data-no-ui-click={!node.enabled ? 'true' : undefined}
                aria-label={node.name}
                style={{
                  left: `${sxPct}%`,
                  top: `${syPct}%`,
                }}
                onFocus={() => {
                  if (!isMobile && selectionInputModeRef.current === 'keyboard') {
                    setHoveredNode(node.id);
                  }
                }}
                onMouseEnter={() => {
                  if (!isMobile) {
                    selectionInputModeRef.current = 'pointer';
                    setShowKeyboardBracket(false);
                    setHoveredNode(node.id);
                  }
                }}
                onMouseLeave={() => {
                  if (!isMobile && selectionInputModeRef.current === 'pointer') {
                    setHoveredNode(null);
                  }
                }}
                onClick={() => openAreaNode(node)}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-[14%] h-[25%] bg-transparent border-0 outline-none focus:outline-none focus-visible:outline-none cursor-pointer z-20"
              />
            );
          })}
      </div>
    </div>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const canvasTouchPointerIdRef = useRef<number | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => {
    const loaded = loadSettings();
    setLanguage(loaded.language);
    return loaded;
  });
  const handleLanguageChange = useCallback((lang: GameLanguage) => {
    setLanguage(lang);
    setSettings((prev) => (prev.language === lang ? prev : { ...prev, language: lang }));
  }, []);
  const [matchSetup, setMatchSetup] = useState<MatchSetupConfig>(() => loadMatchSetup());
  const [setupModalMode, setSetupModalMode] = useState<'solo' | 'coop' | 'custom' | 'level_map' | null>(null);
  const [activeCoopSlot, setActiveCoopSlot] = useState<number>(0);
  const [charCarouselDir, setCharCarouselDir] = useState<'left' | 'right' | 'none'>('none');
  const [weaponSwapDir, setWeaponSwapDir] = useState<'left' | 'right' | 'none'>('none');
  const [battleCharDir, setBattleCharDir] = useState<'left' | 'right' | 'none'>('none');
  const [campaignProgressRev, setCampaignProgressRev] = useState(0);
  const [titleUnlockToast, setTitleUnlockToast] = useState<string | null>(null);
  const cheatToastTimerRef = useRef<number | null>(null);
  const showCheatToast = useCallback((msg: string) => {
    setTitleUnlockToast(msg);
    if (cheatToastTimerRef.current !== null) {
      window.clearTimeout(cheatToastTimerRef.current);
    }
    cheatToastTimerRef.current = window.setTimeout(() => setTitleUnlockToast(null), 2800);
  }, []);
  const cheatBufferRef = useRef('');
  const [secretCheatOpen, setSecretCheatOpen] = useState(false);
  const [secretCheatInput, setSecretCheatInput] = useState('');
  const [cheatsListOpen, setCheatsListOpen] = useState(false);
  const [cutsceneGalleryOpen, setCutsceneGalleryOpen] = useState(false);
  const [infiniteHealthCheat, setInfiniteHealthCheat] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('mg_cheat_cardio') === '1';
    } catch {
      return false;
    }
  });
  const [editorAllItemsCheat, setEditorAllItemsCheat] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('mg_cheat_editor') === '1';
    } catch {
      return false;
    }
  });
  const [snowmanMusicCheat, setSnowmanMusicCheat] = useState<boolean>(() => {
    try {
      return (
        window.localStorage.getItem('mg_cheat_bb') === '1' ||
        window.localStorage.getItem('mg_cheat_boneco_de_neve') === '1'
      );
    } catch {
      return false;
    }
  });
  const [campaignBotsCheat, setCampaignBotsCheat] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('mg_cheat_bots') === '1';
    } catch {
      return false;
    }
  });
  const [dlcTimeCheat, setDlcTimeCheat] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('mg_cheat_dlc_tempo') === '1';
    } catch {
      return false;
    }
  });
  const [filmeCheat, setFilmeCheat] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('mg_cheat_filme') === '1';
    } catch {
      return false;
    }
  });
  const [allWeaponsCheat, setAllWeaponsCheat] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(WEAPON_CHEAT_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [autoClickCheat, setAutoClickCheat] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('mg_cheat_autoclick') === '1';
    } catch {
      return false;
    }
  });
  const [vanguardaCheat, setVanguardaCheat] = useState<boolean>(() => loadVanguardaCheat());
  const [extraCheats, setExtraCheats] = useState<ExtraCheatsState>(() => loadExtraCheats());
  const [weaponUnlockRev, setWeaponUnlockRev] = useState(0);
  const [soloBattleModalOpen, setSoloBattleModalOpen] = useState(false);
  const [soloBattleConfig, setSoloBattleConfig] = useState<{
    soloCharacter: PlayerColorId;
    scenario: EditorScenario;
    aimPolicy: BattleAimPolicy;
    winRule: BattleWinRule;
    durationMinutes: number;
    botCount: 1 | 2 | 3;
    botDifficulty: BotDifficulty;
    seedText: string;
  }>(() => ({
    soloCharacter: matchSetup.soloCharacter,
    scenario: 'forest',
    aimPolicy: 'nearest',
    winRule: 'timed',
    durationMinutes: 5,
    botCount: 3,
    botDifficulty: matchSetup.botDifficulty ?? 'medium',
    seedText: '',
  }));

  const toggleAllUnlockedCheat = useCallback(() => {
    const current = Boolean(loadStageProgress().allUnlocked);
    const next = !current;
    setAllCampaignStagesUnlocked(next);
    setCampaignProgressRev((v) => v + 1);
    if (next) {
      soundEngine.playFireLevelUp();
      showCheatToast('Liberar Tudo ativado: áreas e níveis liberados!');
    } else {
      soundEngine.playUiClick();
      showCheatToast('Liberar Tudo desativado.');
    }
  }, [showCheatToast]);

  const toggleInfiniteHealthCheat = useCallback(() => {
    setInfiniteHealthCheat((prev) => {
      const next = !prev;
      engineRef.current?.setInfiniteHealthCheat(next);
      try {
        window.localStorage.setItem('mg_cheat_cardio', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      if (next) {
        soundEngine.playFireLevelUp();
        showCheatToast('Cheat Cárdio ativado: Vida infinita!');
      } else {
        soundEngine.playUiClick();
        showCheatToast('Cheat Cárdio desativado.');
      }
      return next;
    });
  }, [showCheatToast]);

  const toggleEditorAllItemsCheat = useCallback(() => {
    setEditorAllItemsCheat((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('mg_cheat_editor', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      if (next) {
        soundEngine.playFireLevelUp();
        showCheatToast('Cheat Arquiteto ativado: todos os itens do editor liberados!');
      } else {
        soundEngine.playUiClick();
        showCheatToast('Cheat Arquiteto desativado.');
      }
      return next;
    });
  }, [showCheatToast]);

  const toggleSnowmanMusicCheat = useCallback(() => {
    setSnowmanMusicCheat((prev) => {
      const next = !prev;
      soundEngine.setTitleMusicUseBbSound(next);
      engineRef.current?.setTitleBbCityLocked(next);
      try {
        window.localStorage.setItem('mg_cheat_bb', next ? '1' : '0');
        window.localStorage.setItem('mg_cheat_boneco_de_neve', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      if (next) {
        soundEngine.playFireLevelUp();
        showCheatToast('Cheat BB ativado: Cidade nevada e música BB Sound!');
      } else {
        soundEngine.playUiClick();
        showCheatToast('Cheat BB desativado.');
      }
      return next;
    });
  }, [showCheatToast]);

  const toggleCampaignBotsCheat = useCallback(() => {
    setCampaignBotsCheat((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('mg_cheat_bots', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      if (!next) {
        setMatchSetup((ms) => ({ ...ms, coopBotCount: 0 }));
      }
      if (next) {
        soundEngine.playFireLevelUp();
        showCheatToast('Cheat Esquadrão ativado: bots liberados nos níveis!');
      } else {
        soundEngine.playUiClick();
        showCheatToast('Cheat Esquadrão desativado.');
      }
      return next;
    });
  }, [showCheatToast]);

  const toggleDlcTimeCheat = useCallback(() => {
    setDlcTimeCheat((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('mg_cheat_dlc_tempo', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      if (next) {
        soundEngine.playFireLevelUp();
        showCheatToast('Cheat Ampulheta ativado: duração liberada nas DLCs!');
      } else {
        soundEngine.playUiClick();
        showCheatToast('Cheat Ampulheta desativado.');
      }
      return next;
    });
  }, [showCheatToast]);

  const toggleFilmeCheat = useCallback(
    (openPanelOnEnable = false) => {
      setFilmeCheat((prev) => {
        const next = !prev;
        try {
          window.localStorage.setItem('mg_cheat_filme', next ? '1' : '0');
        } catch {
          // ignore storage errors
        }
        if (next) {
          soundEngine.playFireLevelUp();
          showCheatToast('Cheat Filme ativado: painel de cutscenes liberado!');
          if (openPanelOnEnable) {
            setCutsceneGalleryOpen(true);
          }
        } else {
          soundEngine.playUiClick();
          setCutsceneGalleryOpen(false);
          showCheatToast('Cheat Filme desativado.');
        }
        return next;
      });
    },
    [showCheatToast]
  );

  const toggleAllWeaponsCheat = useCallback(() => {
    setAllWeaponsCheat((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(WEAPON_CHEAT_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      setWeaponUnlockRev((v) => v + 1);
      if (!next) {
        setMatchSetup((ms) => ({
          ...ms,
          soloWeapon: normalizeInitialArmoryWeapon(ms.soloWeapon, 'starter'),
          coopWeapons: ms.coopWeapons
            ? [
                normalizeInitialArmoryWeapon(ms.coopWeapons[0], 'starter'),
                normalizeInitialArmoryWeapon(ms.coopWeapons[1], 'starter'),
                normalizeInitialArmoryWeapon(ms.coopWeapons[2], 'starter'),
                normalizeInitialArmoryWeapon(ms.coopWeapons[3], 'starter'),
              ]
            : ['starter', 'starter', 'starter', 'starter'],
        }));
      }
      if (next) {
        soundEngine.playFireLevelUp();
        showCheatToast('Cheat Arsenal ativado: todas as armas liberadas!');
      } else {
        soundEngine.playUiClick();
        showCheatToast('Cheat Arsenal desativado.');
      }
      return next;
    });
  }, [showCheatToast]);

  const toggleAutoClickCheat = useCallback(() => {
    setAutoClickCheat((prev) => {
      const next = !prev;
      engineRef.current?.setAutoClickCheat(next);
      try {
        window.localStorage.setItem('mg_cheat_autoclick', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      if (next) {
        soundEngine.playFireLevelUp();
        showCheatToast('Cheat Auto Click ativado!');
      } else {
        soundEngine.playUiClick();
        showCheatToast('Cheat Auto Click desativado.');
      }
      return next;
    });
  }, [showCheatToast]);

  const toggleVanguardaCheat = useCallback(() => {
    setVanguardaCheat((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(VANGUARDA_CHEAT_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      if (!next) {
        const progress = loadStageProgress();
        const fallbackPool: PlayerColorId[] = ['red', 'blue', 'green', 'gold'];
        setMatchSetup((setupPrev) => {
          const safeSolo: PlayerColorId = isCharacterUnlocked(
            setupPrev.soloCharacter,
            progress,
            false
          )
            ? setupPrev.soloCharacter
            : 'red';
          const safeCoop = [...setupPrev.coopCharacters] as [
            PlayerColorId,
            PlayerColorId,
            PlayerColorId,
            PlayerColorId,
          ];
          let changed = safeSolo !== setupPrev.soloCharacter;
          for (let i = 0; i < 4; i++) {
            if (!isCharacterUnlocked(safeCoop[i], progress, false)) {
              safeCoop[i] = fallbackPool.find((c) => !safeCoop.includes(c)) ?? 'red';
              changed = true;
            }
          }
          return changed ? { ...setupPrev, soloCharacter: safeSolo, coopCharacters: safeCoop } : setupPrev;
        });
        setSoloBattleConfig((battlePrev) =>
          isCharacterUnlocked(battlePrev.soloCharacter, progress, false)
            ? battlePrev
            : { ...battlePrev, soloCharacter: 'red' }
        );
      }
      if (next) {
        soundEngine.playFireLevelUp();
        showCheatToast('Vanguarda ativado: todos os personagens liberados!');
      } else {
        soundEngine.playUiClick();
        showCheatToast('Vanguarda desativado.');
      }
      return next;
    });
  }, [showCheatToast]);

  const toggleExtraCheat = useCallback(
    (id: ExtraCheatId) => {
      const meta = EXTRA_CHEAT_LIST.find((c) => c.id === id);
      setExtraCheats((prev) => {
        const next: ExtraCheatsState = { ...prev, [id]: !prev[id] };
        saveExtraCheats(next);
        engineRef.current?.setExtraCheats(next);
        if (next[id]) {
          soundEngine.playFireLevelUp();
          showCheatToast(meta?.toastOn ?? `Cheat ${id} ativado!`);
        } else {
          soundEngine.playUiClick();
          showCheatToast(meta?.toastOff ?? `Cheat ${id} desativado.`);
        }
        return next;
      });
    },
    [showCheatToast]
  );

  const toggleCheatById = useCallback(
    (id: CheatId, fromMenu = false) => {
      if (engineRef.current?.areCheatsLockedForMatch()) {
        showCheatToast('Cheats desabilitados em partidas LAN / multiplayer online.');
        return;
      }
      if (id === 'fogueira') toggleAllUnlockedCheat();
      else if (id === 'cardio') toggleInfiniteHealthCheat();
      else if (id === 'arquiteto') toggleEditorAllItemsCheat();
      else if (id === 'boneco_de_neve') toggleSnowmanMusicCheat();
      else if (id === 'esquadrao') toggleCampaignBotsCheat();
      else if (id === 'ampulheta') toggleDlcTimeCheat();
      else if (id === 'filme') toggleFilmeCheat(!fromMenu);
      else if (id === 'arsenal') toggleAllWeaponsCheat();
      else if (id === 'autoclick') toggleAutoClickCheat();
      else if (id === 'vanguarda') toggleVanguardaCheat();
      else if (id !== 'nao_sei') toggleExtraCheat(id);
    },
    [
      showCheatToast,
      toggleAllUnlockedCheat,
      toggleAllWeaponsCheat,
      toggleAutoClickCheat,
      toggleCampaignBotsCheat,
      toggleDlcTimeCheat,
      toggleEditorAllItemsCheat,
      toggleExtraCheat,
      toggleFilmeCheat,
      toggleInfiniteHealthCheat,
      toggleSnowmanMusicCheat,
      toggleVanguardaCheat,
    ]
  );

  const [showSettings, setShowSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'game_audio' | 'controls'>('game_audio');
  const [controlsSubTab, setControlsSubTab] = useState<'keyboard' | 'gamepad' | 'mobile'>(() =>
    detectMobileDevice() ? 'mobile' : 'keyboard'
  );
  const [mobileLayoutEditorOpen, setMobileLayoutEditorOpen] = useState(false);
  const [mobileArenaPreviewOpen, setMobileArenaPreviewOpen] = useState(false);
  const [selectedMobileControl, setSelectedMobileControl] = useState<MobileControlId>('shoot');
  const [mobileEditorDockTop, setMobileEditorDockTop] = useState(false);
  const [draggingMobileControl, setDraggingMobileControl] = useState<MobileControlId | null>(null);
  const mobileEditorCanvasRef = useRef<HTMLDivElement | null>(null);
  const mobileDragRef = useRef<{
    controlId: MobileControlId;
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const dpadRef = useRef<HTMLDivElement | null>(null);
  const dpadPointerIdRef = useRef<number | null>(null);
  const [dpadDirs, setDpadDirs] = useState<{
    up: boolean;
    down: boolean;
    left: boolean;
    right: boolean;
  }>({ up: false, down: false, left: false, right: false });
  const [showSavedArenas, setShowSavedArenas] = useState(false);
  const [savedArenasNotice, setSavedArenasNotice] = useState<string | null>(null);
  const [storeNotice, setStoreNotice] = useState<'steam' | 'itch' | null>(null);
  const importArenaInputRef = useRef<HTMLInputElement | null>(null);
  const [showSandboxModal, setShowSandboxModal] = useState(false);
  const [sandboxModalTab, setSandboxModalTab] = useState<'zombies' | 'rules'>('zombies');
  const [sandboxRules, setSandboxRules] = useState<CustomSandboxRules>(() =>
    getDefaultSandboxRules('forest')
  );
  const [presets, setPresets] = useState<ArenaPreset[]>(() => loadArenaPresets());
  const [presetNameInput, setPresetNameInput] = useState('');
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [editorSeedInput, setEditorSeedInput] = useState(() => matchSetup.seedText);
  const [presetNotice, setPresetNotice] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [selectedConfigPlayer, setSelectedConfigPlayer] = useState(0);
  const [activeEditorTool, setActiveEditorTool] = useState<EditorTool>('select');
  const [editorEraseMode, setEditorEraseMode] = useState(false);
  const [mobileEditorDrawerOpen, setMobileEditorDrawerOpen] = useState(false);
  const [desktopEditorSidebarOpen, setDesktopEditorSidebarOpen] = useState(true);
  const [editorToolbarOpen, setEditorToolbarOpen] = useState(true);
  const [editorPadPanMode, setEditorPadPanMode] = useState(false);
  const editorPadPanModeRef = useRef(false);
  editorPadPanModeRef.current = editorPadPanMode;
  const [editorExpandedAreas, setEditorExpandedAreas] = useState<Record<CampaignAreaId, boolean>>({
    pines_2: false,
    heart_3: false,
    clearing_1: false,
  });
  const [editorExpandedDlcGroups, setEditorExpandedDlcGroups] = useState<
    Record<EditorDlcGroupId, boolean>
  >({
    dlc1_act1: false,
    dlc_exclusive: false,
  });
  const [selectedEditorZombieKind, setSelectedEditorZombieKind] = useState<EnemyKind>('normal');
  const [selectedEditorSpawnKinds, setSelectedEditorSpawnKinds] = useState<EnemyKind[]>([]);
  const [selectedEditorWeaponId, setSelectedEditorWeaponId] = useState<WeaponId>('starter');
  const [editorChestMode, setEditorChestMode] = useState<'empty' | 'random' | 'specific'>('random');
  const [editorChestWeaponId, setEditorChestWeaponId] = useState<WeaponId>('shotgun');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const implementedBuildZombies = useMemo(() => getImplementedBuildZombies(), [settings.language]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const implementedBuildWeapons = useMemo(() => getImplementedBuildWeapons(), [settings.language]);
  const chestBuildWeapons = useMemo(
    () => implementedBuildWeapons.filter((w) => w.id !== 'axe' && w.id !== 'torch'),
    [implementedBuildWeapons]
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const readyArmoryWeapons = useMemo(() => getReadyArmoryWeapons(), [settings.language]);

  const updateSandboxRules = useCallback(
    (updater: (prev: CustomSandboxRules) => CustomSandboxRules) => {
      setSandboxRules((prev) => {
        const next = normalizeSandboxRules(updater(prev), prev.scenario);
        engineRef.current?.setEditorSandboxRules(next);
        return next;
      });
    },
    []
  );

  const duplicateCodes = useMemo(() => {
    const counts = new Map<string, number>();
    const activeCount = matchSetup.mode === 'solo' ? 1 : matchSetup.coopPlayerCount;
    const fields: Array<keyof PlayerKeybinds> = [
      'up', 'down', 'left', 'right', 'shoot', 'action', 'useEmber'
    ];
    for (let p = 0; p < activeCount; p++) {
      const pk = settings.playerKeys[p];
      if (!pk) continue;
      for (const f of fields) {
        const c = pk[f];
        if (c) counts.set(c, (counts.get(c) || 0) + 1);
      }
    }
    const dup = new Set<string>();
    for (const [c, cnt] of counts.entries()) {
      if (cnt > 1) dup.add(c);
    }
    return dup;
  }, [settings.playerKeys, matchSetup.mode, matchSetup.coopPlayerCount]);

  const [seedCopied, setSeedCopied] = useState(false);
  const [setupSeedNote, setSetupSeedNote] = useState<string | null>(null);
  const [fpsValue, setFpsValue] = useState(60);

  const [listeningKey, setListeningKey] = useState<{
    playerIndex: number;
    field: keyof PlayerKeybinds;
  } | null>(null);
  const [keyConflictMsg, setKeyConflictMsg] = useState<string | null>(null);
  const [listeningGamepad, setListeningGamepad] = useState<{
    playerIndex: number;
    field: keyof GamepadBindings;
  } | null>(null);
  const [gamepadConflictMsg, setGamepadConflictMsg] = useState<string | null>(null);
  const [connectedGamepads, setConnectedGamepads] = useState<ConnectedGamepadInfo[]>(() =>
    getConnectedGamepads()
  );

  const [isMobile, setIsMobile] = useState<boolean>(() => detectMobileDevice());
  const desktopMobileTestRef = useRef(false);
  const [mobileToggleToast, setMobileToggleToast] = useState<string | null>(null);
  const mobileToggleToastTimerRef = useRef<number | null>(null);
  const toggleDesktopMobileTestRef = useRef<() => void>(() => {});
  const [bootLoading, setBootLoading] = useState(true);
  const [matchLoading, setMatchLoading] = useState(false);
  const matchLoadingTimerRef = useRef<number | null>(null);
  const [halftoneWipe, setHalftoneWipe] = useState<'idle' | 'covering' | 'revealing'>('idle');
  const halftoneCoverTimerRef = useRef<number | null>(null);
  const halftoneRevealTimerRef = useRef<number | null>(null);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>(() =>
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1280, height: 720 }
  );
  const [stickState, setStickState] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const [shootHeld, setShootHeld] = useState(false);
  const [actionHeld, setActionHeld] = useState(false);
  const [emberHeld, setEmberHeld] = useState(false);
  const [pauseHeld, setPauseHeld] = useState(false);
  const [shootPopTick, setShootPopTick] = useState(0);
  const [actionPopTick, setActionPopTick] = useState(0);
  const [emberPopTick, setEmberPopTick] = useState(0);
  const [pausePopTick, setPausePopTick] = useState(0);
  const [reloadReadyPopTick, setReloadReadyPopTick] = useState(0);
  const wasReloadingRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot>({
    status: 'TITLE',
    activeMatchMode: 'solo',
    players: [
      {
        id: 1,
        colorId: 'red',
        hp: 5,
        maxHp: 5,
        alive: true,
        downed: false,
        eliminated: false,
        stunned: false,
        score: 0,
        carryingPlayerId: null,
        carriedBranches: 0,
        carriedTrunks: 0,
        carriedCharcoal: 0,
        carriedMotoParts: 0,
        pocketEmbers: 0,
        torchActive: false,
        activeWeaponSlot: 2,
        activeWeaponId: 'starter',
        secondaryWeapon: 'starter',
        shootHoldProgress: 0,
        isReloading: false,
        reloadProgress: 0,
        reloadRemainingSeconds: 0,
        bowChargeProgress: 0,
        slots: ['axe', 'torch', 'starter', 'starter'],
      },
    ],
    fireFuel: 100,
    fireStageId: 'large',
    fireStageLabel: tx('FOGO GRANDE', 'BIG FIRE'),
    blueFlameSeconds: 0,
    darknessSecondsLeft: null,
    hasWoodpile: true,
    woodpileFuel: 16,
    woodpileMaxFuel: 60,
    gameOverReason: null,
    showGameOverOverlay: false,
    clockText: '21:00',
    isEndlessClock: false,
    activeScenario: 'forest',
    activeLightSourceKind: 'campfire',
    editorScenario: 'forest',
    editorLightSourceKind: 'campfire',
    editorGameMode: 'survival',
    editorCameraQuadrant: 0,
    editorIsExpandedWorld: false,
    nightPhase: 'dusk',
    completedHordes: 0,
    waveBreakActive: false,
    friendlyFire: false,
    activeArenaName: null,
    activeSeed: matchSetup.seedText,
    kills: 0,
    itemsCollected: 0,
    muted: false,
    canUndoEditor: false,
    canRedoEditor: false,
    editorOrientation: 'horizontal',
    editorSelectedRotatable: false,
    graveyardStarsEarned: 0,
    graveyardStarsVisible: false,
    graveyardStarRattleActive: false,
    graveyardStarsDismissProgress: 0,
    graveyardRedLineActive: false,
    lastMatchSummary: null,
  });

  const editorStageProgress = useMemo(
    () => loadStageProgress(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [campaignProgressRev, hud.status]
  );

  // LAN Wi-Fi / Hotspot Multiplayer state
  const [lanModalOpen, setLanModalOpen] = useState(false);
  const [lanBrowserNoticeOpen, setLanBrowserNoticeOpen] = useState(false);
  const [lanPickingMode, setLanPickingMode] = useState<'none' | 'world_map' | 'saved_arenas'>('none');
  const [lanTab, setLanTab] = useState<'menu' | 'host' | 'guest'>('menu');
  const [lanMenuSection, setLanMenuSection] = useState<'choose' | 'lan' | 'online_bots'>('choose');
  const [lanRoom, setLanRoom] = useState<LanRoomState | null>(null);
  const [lanLocalPlayerId, setLanLocalPlayerId] = useState<number>(1);
  const lanLocalPlayerIdRef = useRef<number>(1);
  const [lanNickname, setLanNickname] = useState<string>(() => getSavedPlayerNickname());
  const [lanDiscoveredRooms, setLanDiscoveredRooms] = useState<DiscoveredLanRoom[]>([]);
  const [lanScanning, setLanScanning] = useState(false);
  const [lanManualIp, setLanManualIp] = useState('192.168.43.1');
  const [lanManualPort, setLanManualPort] = useState('7777');
  const [lanOnlineCodeInput, setLanOnlineCodeInput] = useState('');
  const [lanPendingMap, setLanPendingMap] = useState<LanMapSelection | null>(null);
  const [lanConnecting, setLanConnecting] = useState(false);
  const [lanError, setLanError] = useState<string | null>(null);
  const [lanNotice, setLanNotice] = useState<string | null>(null);
  const [lanPingMs, setLanPingMs] = useState<number | null>(null);
  const [lanConnectionQuality, setLanConnectionQuality] = useState<LanConnectionQuality | null>(null);
  const [lanClientMenuOpen, setLanClientMenuOpen] = useState(false);
  const [lanGuestDroppedModal, setLanGuestDroppedModal] = useState<string | null>(null);
  const [lanSavedReconnect, setLanSavedReconnect] = useState<SavedLanReconnectInfo | null>(() =>
    loadLanReconnectInfo()
  );
  const lanHostRef = useRef<LanHostSession | null>(null);
  const lanClientRef = useRef<LanClientSession | null>(null);
  const lanReconnectTargetRef = useRef<
    | { transport: 'lan'; hostIp: string; wsPort: number; token: string }
    | { transport: 'online'; roomCode: string; token: string }
    | null
  >(null);

  useEffect(() => {
    lanLocalPlayerIdRef.current = lanLocalPlayerId;
  }, [lanLocalPlayerId]);

  useEffect(() => {
    saveSettings(settings);
    engineRef.current?.applySettings(settings);
  }, [settings]);

  useEffect(() => {
    saveMatchSetup(matchSetup);
    engineRef.current?.setMatchSetup(matchSetup);
  }, [matchSetup]);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.activeEditorTool = activeEditorTool;
    }
  }, [activeEditorTool]);

  useEffect(() => {
    if (
      hud.status === 'TITLE' ||
      hud.status === 'GAME_OVER' ||
      hud.status === 'ROUND_CLEAR' ||
      setupModalMode === 'level_map'
    ) {
      setCampaignProgressRev((v) => v + 1);
    }
    if (hud.status === 'EDITOR') {
      setEditorExpandedAreas({
        pines_2: false,
        heart_3: false,
        clearing_1: false,
      });
      setEditorExpandedDlcGroups({
        dlc1_act1: false,
        dlc_exclusive: false,
      });
    }
  }, [hud.status, setupModalMode]);

  useEffect(() => {
    if (lanHostRef.current) {
      lanHostRef.current.updateHostLobbyConfig({ hostIsMobile: isMobile });
    } else if (lanClientRef.current) {
      lanClientRef.current.sendSlotUpdate({ isMobile });
    }
  }, [isMobile]);

  const dlc1Act1EditorUnlocked = useMemo(
    () =>
      Boolean(
        editorAllItemsCheat ||
          editorStageProgress.allUnlocked ||
          editorStageProgress.playedDlcs?.pines_2?.includes(1) ||
          editorStageProgress.clearedDlcs?.pines_2?.includes(1)
      ),
    [editorAllItemsCheat, editorStageProgress]
  );

  useEffect(() => {
    if (activeEditorTool === 'select') return;
    if (editorAllItemsCheat) return;
    const dlcGroup = EDITOR_TOOL_TO_DLC_GROUP.get(activeEditorTool);
    if (dlcGroup) {
      if (dlcGroup === 'dlc_exclusive' || !dlc1Act1EditorUnlocked) {
        setActiveEditorTool('select');
      }
      return;
    }
    const areaId = EDITOR_TOOL_TO_AREA.get(activeEditorTool);
    if (areaId && !isAreaUnlocked(areaId, editorStageProgress)) {
      setActiveEditorTool('select');
    }
  }, [activeEditorTool, dlc1Act1EditorUnlocked, editorAllItemsCheat, editorStageProgress]);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.activeEditorZombieKind = selectedEditorZombieKind;
    }
  }, [selectedEditorZombieKind]);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.activeEditorSpawnKinds = selectedEditorSpawnKinds;
    }
  }, [selectedEditorSpawnKinds]);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.activeEditorWeaponId = selectedEditorWeaponId;
    }
  }, [selectedEditorWeaponId]);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.activeEditorChestMode = editorChestMode;
      engineRef.current.activeEditorChestWeaponId = editorChestWeaponId;
    }
  }, [editorChestMode, editorChestWeaponId]);

  useEffect(() => {
    if (settings.fullscreen) {
      applyFullscreenSetting(true);
    }
    // Only run on mount if user saved fullscreen enabled
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setSeedCopied(false);
  }, [hud.status, hud.showGameOverOverlay, hud.activeSeed]);

  useEffect(() => {
    const timer = window.setTimeout(() => setBootLoading(false), 820);
    return () => {
      window.clearTimeout(timer);
      if (matchLoadingTimerRef.current !== null) {
        window.clearTimeout(matchLoadingTimerRef.current);
      }
      if (halftoneCoverTimerRef.current !== null) {
        window.clearTimeout(halftoneCoverTimerRef.current);
      }
      if (halftoneRevealTimerRef.current !== null) {
        window.clearTimeout(halftoneRevealTimerRef.current);
      }
    };
  }, []);

  const runHalftoneTransition = useCallback(
    (onMidpoint?: () => void, coverMs = 380, revealMs = 420) => {
      if (halftoneCoverTimerRef.current !== null) {
        window.clearTimeout(halftoneCoverTimerRef.current);
        halftoneCoverTimerRef.current = null;
      }
      if (halftoneRevealTimerRef.current !== null) {
        window.clearTimeout(halftoneRevealTimerRef.current);
        halftoneRevealTimerRef.current = null;
      }
      if (
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ) {
        onMidpoint?.();
        setHalftoneWipe('idle');
        return;
      }
      setHalftoneWipe('covering');
      halftoneCoverTimerRef.current = window.setTimeout(() => {
        halftoneCoverTimerRef.current = null;
        onMidpoint?.();
        setHalftoneWipe('revealing');
        halftoneRevealTimerRef.current = window.setTimeout(() => {
          halftoneRevealTimerRef.current = null;
          setHalftoneWipe('idle');
        }, revealMs + 40);
      }, coverMs);
    },
    []
  );

  const triggerMatchLoadingTransition = useCallback(
    (durationMs = 460) => {
      if (matchLoadingTimerRef.current !== null) {
        window.clearTimeout(matchLoadingTimerRef.current);
        matchLoadingTimerRef.current = null;
      }
      setMatchLoading(false);
      const half = Math.max(240, Math.round(durationMs * 0.65));
      runHalftoneTransition(undefined, half, half + 40);
    },
    [runHalftoneTransition]
  );

  useEffect(() => {
    const preventContextMenu = (e: Event) => {
      e.preventDefault();
    };
    const preventDrag = (e: Event) => {
      e.preventDefault();
    };
    const preventSelect = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
    };
    const preventMiddleClick = (e: MouseEvent) => {
      if (e.button === 1) {
        e.preventDefault();
      }
    };
    const preventZoomWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
    };
    const preventBrowserShortcuts = (e: KeyboardEvent) => {
      const altHeld = e.altKey || e.getModifierState?.('Alt');
      if (altHeld && (e.code === 'F4' || e.key === 'F4')) {
        if (!e.repeat && e.currentTarget === window) {
          void engineRef.current?.stopLanSession();
          void quitDesktopApp();
        }
        return;
      }

      if (e.shiftKey && e.code === 'F12') {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat && e.currentTarget === window) {
          toggleDesktopMobileTestRef.current();
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTextInput =
        (target instanceof HTMLInputElement && target.type !== 'range' && target.type !== 'checkbox') ||
        target instanceof HTMLTextAreaElement;
      const lower = e.key.toLowerCase();
      const ctrlOrCmd = e.ctrlKey || e.metaKey;

      const isBlockedFunctionKey =
        e.code === 'F1' ||
        e.code === 'F3' ||
        e.code === 'F5' ||
        e.code === 'F6' ||
        e.code === 'F7' ||
        e.code === 'F12';
      const isBlockedCtrlShortcut =
        ctrlOrCmd &&
        (lower === 'r' ||
          lower === 'p' ||
          lower === 'u' ||
          lower === 'f' ||
          lower === 'g' ||
          lower === 'h' ||
          lower === 'j' ||
          lower === '=' ||
          lower === '+' ||
          lower === '-' ||
          lower === '0' ||
          (lower === 's' && hud.status !== 'EDITOR') ||
          (e.shiftKey && (lower === 'i' || lower === 'j' || lower === 'c')));
      const isBrowserHistoryNav =
        (e.altKey && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) ||
        (e.code === 'Backspace' && !isTextInput && hud.status !== 'EDITOR');

      if (isBlockedFunctionKey || isBlockedCtrlShortcut || isBrowserHistoryNav) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    window.addEventListener('contextmenu', preventContextMenu, { capture: true });
    document.addEventListener('contextmenu', preventContextMenu, { capture: true });
    window.addEventListener('dragstart', preventDrag, { capture: true });
    document.addEventListener('selectstart', preventSelect, { capture: true });
    window.addEventListener('mousedown', preventMiddleClick, { capture: true });
    window.addEventListener('auxclick', preventMiddleClick, { capture: true });
    window.addEventListener('wheel', preventZoomWheel, { passive: false, capture: true });
    window.addEventListener('keydown', preventBrowserShortcuts, { capture: true });
    document.addEventListener('keydown', preventBrowserShortcuts, { capture: true });
    return () => {
      window.removeEventListener('contextmenu', preventContextMenu, { capture: true });
      document.removeEventListener('contextmenu', preventContextMenu, { capture: true });
      window.removeEventListener('dragstart', preventDrag, { capture: true });
      document.removeEventListener('selectstart', preventSelect, { capture: true });
      window.removeEventListener('mousedown', preventMiddleClick, { capture: true });
      window.removeEventListener('auxclick', preventMiddleClick, { capture: true });
      window.removeEventListener('wheel', preventZoomWheel, { capture: true });
      window.removeEventListener('keydown', preventBrowserShortcuts, { capture: true });
      document.removeEventListener('keydown', preventBrowserShortcuts, { capture: true });
    };
  }, [hud.status]);

  useEffect(() => {
    if (
      hud.dlc1Hud?.epilogueActive ||
      hud.dlc2Hud?.endingBlackoutActive ||
      hud.dlc3Hud?.endingBlackoutActive ||
      (hud.cutscene?.active && hud.cutscene.hideHud)
    ) {
      return;
    }
    soundEngine.setTitleMusicActive(hud.status === 'TITLE' && !mobileArenaPreviewOpen);
  }, [
    hud.status,
    hud.dlc1Hud?.epilogueActive,
    hud.dlc2Hud?.endingBlackoutActive,
    hud.dlc3Hud?.endingBlackoutActive,
    hud.cutscene?.active,
    hud.cutscene?.hideHud,
    mobileArenaPreviewOpen,
  ]);

  useEffect(() => {
    engineRef.current?.setInfiniteHealthCheat(infiniteHealthCheat);
  }, [infiniteHealthCheat]);

  useEffect(() => {
    soundEngine.setTitleMusicUseBbSound(snowmanMusicCheat);
    engineRef.current?.setTitleBbCityLocked(snowmanMusicCheat);
  }, [snowmanMusicCheat]);

  useEffect(() => {
    engineRef.current?.setAutoClickCheat(autoClickCheat);
  }, [autoClickCheat]);

  useEffect(() => {
    engineRef.current?.setExtraCheats(extraCheats);
  }, [extraCheats]);

  // Track connected controllers (Xbox, PlayStation, generic)
  useEffect(() => {
    const syncPads = () => setConnectedGamepads(getConnectedGamepads());
    syncPads();
    window.addEventListener('gamepadconnected', syncPads);
    window.addEventListener('gamepaddisconnected', syncPads);
    const shouldPoll = showSettings || hud.status === 'TITLE' || setupModalMode !== null;
    const interval = shouldPoll ? window.setInterval(syncPads, 700) : null;
    return () => {
      window.removeEventListener('gamepadconnected', syncPads);
      window.removeEventListener('gamepaddisconnected', syncPads);
      if (interval !== null) window.clearInterval(interval);
    };
  }, [showSettings, hud.status, setupModalMode]);

  useEffect(() => {
    if (isMobile && controlsSubTab === 'keyboard') {
      setControlsSubTab('mobile');
    } else if (!isMobile && controlsSubTab === 'mobile') {
      setControlsSubTab('keyboard');
    }
  }, [isMobile, controlsSubTab]);

  // Capture keybind rebinding (steals key from previous player/action with warning, without blocking)
  useEffect(() => {
    if (!listeningKey) return;

    const handleCapture = (e: KeyboardEvent) => {
      if ((e.altKey || e.getModifierState?.('Alt')) && (e.code === 'F4' || e.key === 'F4')) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();

      if (e.code === 'Escape') {
        setListeningKey(null);
        setKeyConflictMsg(null);
        return;
      }

      const fields: Array<keyof PlayerKeybinds> = [
        'up',
        'down',
        'left',
        'right',
        'shoot',
        'action',
        'useEmber',
      ];

      const clearedOwners: Array<{ playerIdx: number; label: string }> = [];
      for (let pIdx = 0; pIdx < settings.playerKeys.length; pIdx++) {
        const pKeys = settings.playerKeys[pIdx];
        if (!pKeys) continue;
        for (const f of fields) {
          if (pIdx === listeningKey.playerIndex && f === listeningKey.field) continue;
          if (pKeys[f] === e.code) {
            const labelMeta = getKeyActionLabels().find((k) => k.field === f);
            clearedOwners.push({ playerIdx: pIdx, label: labelMeta?.label ?? f });
          }
        }
      }

      if (clearedOwners.length > 0) {
        const desc = clearedOwners
          .map((o) => `P${o.playerIdx + 1} (${o.label})`)
          .join(', ');
        setKeyConflictMsg(
          tx(
            `Aviso: tecla ${formatKeyCode(e.code)} removida de ${desc} — botão ficou sem ação.`,
            `Notice: key ${formatKeyCode(e.code)} removed from ${desc} — button now has no action.`
          )
        );
      } else {
        setKeyConflictMsg(null);
      }

      setSettings((prev) => {
        const nextPlayerKeys = prev.playerKeys.map((keys, idx) => {
          const updated: PlayerKeybinds = { ...keys };
          for (const f of fields) {
            if (idx === listeningKey.playerIndex && f === listeningKey.field) {
              updated[f] = e.code;
            } else if (updated[f] === e.code) {
              updated[f] = '';
            }
          }
          return updated;
        });
        return { ...prev, playerKeys: nextPlayerKeys };
      });
      setListeningKey(null);
    };

    window.addEventListener('keydown', handleCapture, { capture: true });
    return () => window.removeEventListener('keydown', handleCapture, { capture: true });
  }, [listeningKey, settings.playerKeys]);

  // Capture Gamepad button rebinding
  useEffect(() => {
    if (!listeningGamepad) return;

    let rafId = 0;
    let baselineSet = false;
    const prevPressed = new Map<number, boolean[]>();

    const onEsc = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        setListeningGamepad(null);
        setGamepadConflictMsg(null);
      }
    };
    window.addEventListener('keydown', onEsc, { capture: true });

    const tick = () => {
      const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
      const connectedPads = pads.filter((gp): gp is Gamepad => Boolean(gp && gp.connected));
      const padToRead =
        connectedPads[listeningGamepad.playerIndex] ?? connectedPads[0] ?? null;

      if (padToRead && padToRead.connected) {
        const norm = readNormalizedGamepad(padToRead, 0.2, 'auto');
        const prev = prevPressed.get(padToRead.index) ?? [];

        if (!baselineSet) {
          prevPressed.set(padToRead.index, [...norm.buttons]);
          baselineSet = true;
        } else {
          // Ignore D-pad indices 12..15 for action remapping unless pressed explicitly; check 0..11 + 16+
          for (let btnIdx = 0; btnIdx < norm.buttons.length; btnIdx++) {
            if (btnIdx >= 12 && btnIdx <= 15) continue;
            if (norm.buttons[btnIdx] && !prev[btnIdx]) {
              const curBindings = settings.gamepadBindings[listeningGamepad.playerIndex];
              let conflictField: string | null = null;
              if (curBindings) {
                for (const meta of getGamepadActionFields()) {
                  if (meta.field === listeningGamepad.field) continue;
                  if (curBindings[meta.field] === btnIdx) {
                    conflictField = meta.label;
                    break;
                  }
                }
              }

              if (conflictField) {
                const lbl = getGamepadButtonLabel(btnIdx, 'xbox', 'xbox');
                setGamepadConflictMsg(
                  tx(
                    `Botão ${lbl} já usado em "${conflictField}". Escolha outro!`,
                    `Button ${lbl} is already used for "${conflictField}". Pick another!`
                  )
                );
              } else {
                setGamepadConflictMsg(null);
                setSettings((prevSet) => {
                  const nextGp = prevSet.gamepadBindings.map((b, idx) =>
                    idx === listeningGamepad.playerIndex
                      ? { ...b, [listeningGamepad.field]: btnIdx }
                      : b
                  );
                  return { ...prevSet, gamepadBindings: nextGp };
                });
                setListeningGamepad(null);
                return;
              }
            }
          }
          prevPressed.set(padToRead.index, [...norm.buttons]);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onEsc, { capture: true });
    };
  }, [listeningGamepad, settings.gamepadBindings]);

  // Main Canvas + GameEngine loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(ARENA_WIDTH, ARENA_HEIGHT, loadSettings(), setHud);
    engine.isTouchMode = desktopMobileTestRef.current || detectMobileDevice();
    engine.setMatchSetup(loadMatchSetup());
    engine.activeEditorTool = activeEditorTool;
    engine.activeEditorZombieKind = selectedEditorZombieKind;
    engine.activeEditorSpawnKinds = selectedEditorSpawnKinds;
    engine.activeEditorWeaponId = selectedEditorWeaponId;
    engine.activeEditorChestMode = editorChestMode;
    engine.activeEditorChestWeaponId = editorChestWeaponId;
    engine.setInfiniteHealthCheat(infiniteHealthCheat);
    engine.setAutoClickCheat(autoClickCheat);
    engine.setExtraCheats(extraCheats);
    engine.setTitleBbCityLocked(snowmanMusicCheat);
    engineRef.current = engine;

    const handleResize = () => {
      const mobile = desktopMobileTestRef.current || detectMobileDevice();
      setIsMobile(mobile);
      setViewportSize({ width: window.innerWidth, height: window.innerHeight });
      engine.isTouchMode = mobile;
    };

    const handleFirstTouch = () => {
      setIsMobile(true);
      engine.isTouchMode = true;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target instanceof HTMLInputElement &&
        target.type !== 'range' &&
        target.type !== 'checkbox';
      if (!isTyping && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'].includes(e.code)) {
        // Prevent viewport scroll / focused button re-trigger during gameplay & cutscenes
        if (engine.getStatus() === 'PLAYING') {
          if (e.code !== 'Enter' || engine.isSkippableCutsceneActive()) {
            e.preventDefault();
          }
        }
      }
      if (!isTyping && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.code === 'Escape' && engine.getStatus() !== 'PLAYING') {
          return;
        }
        if (
          e.repeat &&
          engine.isSkippableCutsceneActive() &&
          (e.code === 'Space' || e.code === 'Enter')
        ) {
          return;
        }
        engine.setKey(e.code, true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      engine.setKey(e.code, false);
    };

    const handleBlur = () => {
      engine.clearInputs();
      stickPointerIdRef.current = null;
      canvasTouchPointerIdRef.current = null;
      engine.touchAimActive = false;
      setStickState({ x: 0, y: 0, active: false });
      setShootHeld(false);
      setActionHeld(false);
      engine.releaseEditorEntity();
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('touchstart', handleFirstTouch, { passive: true, once: true });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    const ctx = canvas.getContext('2d')!;
    let lastTime = performance.now();
    let fpsAccumulator = 0;
    let fpsFrames = 0;
    let rafId = 0;

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      engine.update(dt);
      engine.render(ctx);

      fpsAccumulator += dt;
      fpsFrames += 1;
      if (fpsAccumulator >= 0.4) {
        setFpsValue(Math.round(fpsFrames / fpsAccumulator));
        fpsAccumulator = 0;
        fpsFrames = 0;
      }

      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('touchstart', handleFirstTouch);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  // Host snapshot broadcast & Client change-driven input streaming
  useEffect(() => {
    const isHostInMatch = Boolean(lanHostRef.current && lanRoom?.inMatch && hud.lanRole === 'host');
    const isClientInMatch = Boolean(lanClientRef.current && hud.lanRole === 'client');
    if (!isHostInMatch && !isClientInMatch) return;

    const isOnlineTransport = isHostInMatch
      ? (lanRoom?.transport ?? 'lan') === 'online'
      : lanClientRef.current?.getTransport() === 'online';
    const intervalMs = isHostInMatch
      ? isOnlineTransport
        ? 55
        : 42
      : isOnlineTransport
        ? 32
        : 22;
    const heartbeatMs = isOnlineTransport ? 110 : 48;

    let lastSig = '';
    let lastSendAt = 0;
    let prevShooting = false;
    let prevEmber = 0;
    const lastObsPushByConn = new Map<number, { rev: number; at: number }>();

    const timer = window.setInterval(() => {
      const engine = engineRef.current;
      if (!engine) return;
      if (isHostInMatch && lanHostRef.current) {
        const host = lanHostRef.current;
        const snap = engine.exportLanSnapshot(false);
        host.broadcastWorldSnapshot(snap);

        // Reliably deliver FX events, sounds, and DLC 2/3 state updates off the fast snapshot path
        const reliable = engine.drainLanReliableEvents(false);
        if (reliable.fxEvents.length > 0) {
          host.sendFxBatch(reliable.fxEvents);
        }
        if (reliable.sounds.length > 0) {
          host.sendSoundBatch(reliable.sounds);
        }
        if (reliable.hasDlcPatch) {
          host.sendDlcState({
            dlc2State: reliable.dlc2State,
            dlc3State: reliable.dlc3State,
          });
        }

        // Guarantee obstacle sync per client via explicit revision ACK
        const currentRev = engine.getLanObstacleRev();
        const nowMs = performance.now();
        let cachedFullPayload: ReturnType<typeof engine.getLanObstacleFullPayload> | null = null;
        for (const c of host.getConnectedClientAcks()) {
          if (c.ackObstacleRev < currentRev) {
            const last = lastObsPushByConn.get(c.connId);
            if (!last || last.rev < currentRev || nowMs - last.at >= 520) {
              if (!cachedFullPayload) {
                cachedFullPayload = engine.getLanObstacleFullPayload();
              }
              host.sendObstacleSync(cachedFullPayload, c.connId);
              lastObsPushByConn.set(c.connId, { rev: currentRev, at: nowMs });
            }
          }
        }
      } else if (isClientInMatch && lanClientRef.current && engine.getStatus() === 'PLAYING') {
        const preview = engine.sampleLocalLanClientInput(false);
        const aimQ = preview.shooting
          ? Math.round(preview.aimAngle * 33) / 33
          : Math.round(preview.aimAngle * 10) / 10;
        const emberCount = preview.useEmberCount ?? 0;
        const sig = `${preview.moveX},${preview.moveY},${aimQ},${preview.shooting ? 1 : 0},${preview.actionDown ? 1 : 0},${emberCount}`;
        const now = performance.now();
        const changed = sig !== lastSig;
        const shootRisingEdge = preview.shooting && !prevShooting;
        const emberTriggered = emberCount !== prevEmber;
        const heartbeatDue =
          now - lastSendAt >= heartbeatMs && !lanClientRef.current.isInputCongested();
        if (changed || heartbeatDue) {
          const frame = engine.sampleLocalLanClientInput(true);
          const forceReliable = shootRisingEdge || emberTriggered || Boolean(frame.requestResync);
          lanClientRef.current.sendInput(frame, !changed && !forceReliable, forceReliable);
          lastSig = sig;
          lastSendAt = now;
          prevShooting = preview.shooting;
          prevEmber = emberCount;
        }
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [hud.lanRole, lanRoom?.inMatch, lanRoom?.transport]);

  useEffect(() => {
    return () => {
      void lanHostRef.current?.close();
      lanClientRef.current?.disconnect(false);
    };
  }, []);

  const handleSavePreset = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const check = engine.canStartCustomGame();
    if (!check.valid) {
      setEditorError(check.error || tx('Nível inválido.', 'Invalid level.'));
      return;
    }
    setEditorError(null);
    const layout = engine.exportPresetLayout();
    const previewDataUrl = renderArenaThumbnail(layout, ARENA_WIDTH, ARENA_HEIGHT);
    const updated = saveArenaPreset(
      presetNameInput || `Arena ${presets.length + 1}`,
      layout,
      editingPresetId ?? undefined,
      previewDataUrl
    );
    setPresets(updated);
    const saved = editingPresetId
      ? updated.find((p) => p.id === editingPresetId) ?? updated[0]
      : updated[0];
    if (saved) {
      setEditingPresetId(saved.id);
      setPresetNameInput(saved.name);
      engine.loadPresetLayout(saved);
    }
    setPresetNotice(tx('Arena salva!', 'Arena saved!'));
    window.setTimeout(() => setPresetNotice(null), 2200);
  }, [editingPresetId, presetNameInput, presets.length]);

  useEffect(() => {
    let active = true;
    void syncArenasFromFolder().then((res) => {
      if (active) {
        setPresets(res.presets);
      }
    });
    return () => {
      active = false;
    };
  }, [showSavedArenas]);

  const activeScopeKey = useMemo(() => {
    if (mobileArenaPreviewOpen || mobileLayoutEditorOpen) return 'none';
    if (cutsceneGalleryOpen) return 'cutscene_gallery';
    if (cheatsListOpen) return 'cheats_list';
    if (secretCheatOpen) return 'secret_cheat';
    if (soloBattleModalOpen) return 'solo_battle';
    if (lanBrowserNoticeOpen) return 'lan_browser_notice';
    if (lanGuestDroppedModal) return 'lan_dropped';
    if (lanClientMenuOpen) return 'lan_client_menu';
    if (showSandboxModal) return 'sandbox';
    if (showSavedArenas) return 'arenas';
    if (showSettings) return 'settings';
    if (lanModalOpen && lanPickingMode === 'none') return `lan_${lanTab}`;
    if (lanModalOpen && lanPickingMode !== 'none') return 'lan_picker';
    if (setupModalMode) return `setup_${setupModalMode}`;
    if (hud.status === 'PAUSED') return 'paused';
    if (hud.status === 'ROUND_CLEAR' && hud.showGameOverOverlay) return 'victory';
    if (hud.status === 'GAME_OVER' && hud.showGameOverOverlay) return 'gameover';
    if (hud.status === 'TITLE') return 'title';
    return 'none';
  }, [
    mobileArenaPreviewOpen,
    mobileLayoutEditorOpen,
    cutsceneGalleryOpen,
    cheatsListOpen,
    secretCheatOpen,
    soloBattleModalOpen,
    lanBrowserNoticeOpen,
    lanGuestDroppedModal,
    lanClientMenuOpen,
    showSandboxModal,
    showSavedArenas,
    showSettings,
    lanModalOpen,
    lanPickingMode,
    lanTab,
    setupModalMode,
    hud.status,
    hud.showGameOverOverlay,
  ]);

  useEffect(() => {
    document.documentElement.dataset.kbdNav = 'false';
    if (activeScopeKey === 'none') return;
    const timer = window.setTimeout(() => {
      focusDefaultInActiveScope();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [activeScopeKey]);

  // Show keyboard focus outline ONLY after Arrow keys or Tab are pressed on the current screen
  useEffect(() => {
    document.documentElement.dataset.kbdNav = 'false';
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
        document.documentElement.dataset.kbdNav = 'true';
      }
    };
    const onPointerDown = () => {
      document.documentElement.dataset.kbdNav = 'false';
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, []);

  // Gamepad UI Navigation when menus/modals/pause are open
  useEffect(() => {
    if (activeScopeKey === 'none' || listeningKey || listeningGamepad) return;
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;

    let rafId = 0;
    let lastNavAt = 0;
    let prevConfirm = false;
    let prevBack = false;
    let prevStart = false;
    let prevLb = false;
    let prevRb = false;
    let initialized = false;

    const step = (now: number) => {
      const pads = Array.from(navigator.getGamepads());
      const gp = pads.find((p) => Boolean(p && p.connected)) ?? null;

      if (gp && gp.connected) {
        const state = readNormalizedGamepad(gp, 0.28, 'auto');
        const confirmDown = Boolean(state.buttons[0]);
        const backDown = Boolean(state.buttons[1]);
        const lbDown = Boolean(state.buttons[4]);
        const rbDown = Boolean(state.buttons[5]);
        const startDown = Boolean(state.buttons[9]);

        if (!initialized) {
          prevConfirm = confirmDown;
          prevBack = backDown;
          prevStart = startDown;
          prevLb = lbDown;
          prevRb = rbDown;
          initialized = true;
        } else {
          if (showSettings && ((lbDown && !prevLb) || (rbDown && !prevRb))) {
            setSettingsTab((prev) => (prev === 'game_audio' ? 'controls' : 'game_audio'));
            lastNavAt = now;
          }

          if (now - lastNavAt > 180) {
            let moved = false;
            if (state.moveY < -0.55 || state.buttons[12]) moved = moveSpatialFocus('up');
            else if (state.moveY > 0.55 || state.buttons[13]) moved = moveSpatialFocus('down');
            else if (state.moveX < -0.55 || state.buttons[14]) moved = moveSpatialFocus('left');
            else if (state.moveX > 0.55 || state.buttons[15]) moved = moveSpatialFocus('right');
            if (moved) lastNavAt = now;
          }

          if (confirmDown && !prevConfirm) {
            const activeEl = document.activeElement as HTMLElement | null;
            if (activeEl && typeof activeEl.click === 'function') {
              activeEl.click();
            }
          }

          if ((backDown && !prevBack) || (startDown && !prevStart && hud.status === 'PAUSED' && !showSettings)) {
            if (cutsceneGalleryOpen) {
              setCutsceneGalleryOpen(false);
            } else if (cheatsListOpen) {
              setCheatsListOpen(false);
            } else if (secretCheatOpen) {
              setSecretCheatOpen(false);
              setSecretCheatInput('');
            } else if (soloBattleModalOpen) {
              setSoloBattleModalOpen(false);
            } else if (showSandboxModal) setShowSandboxModal(false);
            else if (showSavedArenas) {
              setShowSavedArenas(false);
              if (lanPickingMode === 'saved_arenas') setLanPickingMode('none');
            } else if (showSettings) setShowSettings(false);
            else if (lanPickingMode === 'world_map') {
              setLanPickingMode('none');
            } else if (setupModalMode === 'level_map') {
              setSetupModalMode(matchSetup.mode);
            } else if (setupModalMode) {
              setSetupModalMode(null);
            } else if (hud.status === 'PAUSED') engineRef.current?.togglePause();
          }

          prevConfirm = confirmDown;
          prevBack = backDown;
          prevStart = startDown;
          prevLb = lbDown;
          prevRb = rbDown;
        }
      } else {
        initialized = false;
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [
    activeScopeKey,
    cheatsListOpen,
    cutsceneGalleryOpen,
    hud.status,
    listeningGamepad,
    listeningKey,
    matchSetup.mode,
    setupModalMode,
    secretCheatOpen,
    soloBattleModalOpen,
    showSandboxModal,
    showSavedArenas,
    showSettings,
    lanPickingMode,
  ]);

  // Editor gamepad navigation: pressing R3 toggles camera pan mode; sticks/D-pad pan the expanded arena
  useEffect(() => {
    if (
      hud.status !== 'EDITOR' ||
      activeScopeKey !== 'none' ||
      listeningKey ||
      listeningGamepad
    ) {
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;

    let rafId = 0;
    let lastTime = performance.now();
    let prevR3 = false;
    let initialized = false;

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const engine = engineRef.current;
      const pads = Array.from(navigator.getGamepads());
      const gp = pads.find((p) => Boolean(p && p.connected)) ?? null;

      if (gp && gp.connected && engine && engine.isEditorExpandedWorld()) {
        const state = readNormalizedGamepad(gp, 0.24, 'auto');
        const r3Down = Boolean(state.buttons[11]);

        if (!initialized) {
          prevR3 = r3Down;
          initialized = true;
        } else {
          if (r3Down && !prevR3) {
            const next = !editorPadPanModeRef.current;
            editorPadPanModeRef.current = next;
            setEditorPadPanMode(next);
          }
          if (editorPadPanModeRef.current) {
            const panX = Math.abs(state.aimX) > Math.abs(state.moveX) ? state.aimX : state.moveX;
            const panY = Math.abs(state.aimY) > Math.abs(state.moveY) ? state.aimY : state.moveY;
            if (Math.abs(panX) > 0.08 || Math.abs(panY) > 0.08) {
              const speed = 560;
              engine.panEditorCamera(panX * speed * dt, panY * speed * dt);
            }
          }
          prevR3 = r3Down;
        }
      } else {
        initialized = false;
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [activeScopeKey, hud.status, listeningGamepad, listeningKey]);

  // Editor keyboard shortcuts + UI keyboard navigation
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (listeningKey) return;

      const target = e.target as HTMLElement | null;
      const isTextInput =
        target instanceof HTMLInputElement &&
        target.type !== 'range' &&
        target.type !== 'checkbox';
      const isRangeInput = target instanceof HTMLInputElement && target.type === 'range';
      const keyLower = e.key.toLowerCase();

      // Editor shortcuts when in Editor and no modal is open
      if (
        hud.status === 'EDITOR' &&
        !showSandboxModal &&
        !showSavedArenas &&
        !showSettings &&
        !setupModalMode
      ) {
        if ((e.ctrlKey || e.metaKey) && keyLower === 'z' && !e.shiftKey) {
          e.preventDefault();
          engineRef.current?.undoEditor();
          return;
        }
        if ((e.ctrlKey || e.metaKey) && (keyLower === 'y' || (keyLower === 'z' && e.shiftKey))) {
          e.preventDefault();
          engineRef.current?.redoEditor();
          return;
        }
        if ((e.ctrlKey || e.metaKey) && keyLower === 's') {
          e.preventDefault();
          handleSavePreset();
          return;
        }
        if (!isTextInput && (e.code === 'Delete' || e.code === 'Backspace')) {
          e.preventDefault();
          engineRef.current?.removeNearestHoveredEntity();
          return;
        }
        if (!isTextInput && e.code === 'Space' && !e.repeat) {
          e.preventDefault();
          engineRef.current?.cycleEditorToolVariant();
          return;
        }
        if (e.code === 'Escape') {
          e.preventDefault();
          if (isTextInput) {
            target.blur();
            return;
          }
          if (activeEditorTool !== 'select') {
            setActiveEditorTool('select');
          } else {
            engineRef.current?.returnToTitle();
          }
          return;
        }
      }

      // Secret cheat codes on Title Screen (repeating an active cheat disables it)
      if (
        hud.status === 'TITLE' &&
        !showSettings &&
        !secretCheatOpen &&
        !cheatsListOpen &&
        !cutsceneGalleryOpen &&
        !soloBattleModalOpen &&
        !mobileLayoutEditorOpen &&
        !mobileArenaPreviewOpen &&
        !setupModalMode &&
        !showSavedArenas &&
        !lanModalOpen &&
        !lanBrowserNoticeOpen &&
        !showSandboxModal &&
        !isTextInput &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        e.key.length === 1
      ) {
        const cleanChar = keyLower.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const nextBuf = `${cheatBufferRef.current}${cleanChar}`.slice(-24);
        cheatBufferRef.current = nextBuf;
        if (nextBuf.endsWith('fogueira')) {
          cheatBufferRef.current = '';
          toggleAllUnlockedCheat();
        } else if (nextBuf.endsWith('cardio')) {
          cheatBufferRef.current = '';
          toggleInfiniteHealthCheat();
        } else if (nextBuf.endsWith('arquiteto')) {
          cheatBufferRef.current = '';
          toggleEditorAllItemsCheat();
        } else if (nextBuf.endsWith('bb')) {
          cheatBufferRef.current = '';
          toggleSnowmanMusicCheat();
        } else if (nextBuf.endsWith('esquadrao')) {
          cheatBufferRef.current = '';
          toggleCampaignBotsCheat();
        } else if (nextBuf.endsWith('ampulheta')) {
          cheatBufferRef.current = '';
          toggleDlcTimeCheat();
        } else if (nextBuf.endsWith('filme')) {
          cheatBufferRef.current = '';
          toggleFilmeCheat(true);
        } else if (nextBuf.endsWith('arsenal')) {
          cheatBufferRef.current = '';
          toggleAllWeaponsCheat();
        } else if (nextBuf.endsWith('autoclick')) {
          cheatBufferRef.current = '';
          toggleAutoClickCheat();
        } else if (nextBuf.endsWith('vanguarda')) {
          cheatBufferRef.current = '';
          toggleVanguardaCheat();
        } else if (
          nextBuf.endsWith('nao sei') ||
          nextBuf.endsWith('naosei') ||
          nextBuf.endsWith('cheat')
        ) {
          cheatBufferRef.current = '';
          soundEngine.playUiClick();
          setCheatsListOpen(true);
        }
      }

      // Allow exiting live mobile arena preview or touch layout editor with Escape
      if (e.code === 'Escape' && mobileArenaPreviewOpen) {
        e.preventDefault();
        engineRef.current?.stopControlsPreview();
        if (engineRef.current) {
          engineRef.current.isTouchMode = isMobile;
        }
        setMobileArenaPreviewOpen(false);
        return;
      }
      if (e.code === 'Escape' && mobileLayoutEditorOpen) {
        e.preventDefault();
        setMobileLayoutEditorOpen(false);
        return;
      }

      // Allow LAN client ESC to open/close client menu during match
      if (e.code === 'Escape' && hud.lanRole === 'client' && hud.status === 'PLAYING' && !showSettings) {
        e.preventDefault();
        setLanClientMenuOpen((prev) => !prev);
        return;
      }

      // Close Steam / itch.io coming-soon modal on Escape
      if (e.code === 'Escape' && storeNotice) {
        e.preventDefault();
        setStoreNotice(null);
        return;
      }

      // If no UI navigation scope is active (e.g., active gameplay or editor canvas), stop here
      if (activeScopeKey === 'none') return;

      if (e.code === 'Escape') {
        e.preventDefault();
        if (cutsceneGalleryOpen) {
          setCutsceneGalleryOpen(false);
        } else if (cheatsListOpen) {
          setCheatsListOpen(false);
        } else if (secretCheatOpen) {
          setSecretCheatOpen(false);
          setSecretCheatInput('');
        } else if (soloBattleModalOpen) {
          setSoloBattleModalOpen(false);
        } else if (lanBrowserNoticeOpen) {
          setLanBrowserNoticeOpen(false);
        } else if (lanClientMenuOpen) {
          setLanClientMenuOpen(false);
        } else if (showSandboxModal) {
          setShowSandboxModal(false);
        } else if (showSavedArenas) {
          setShowSavedArenas(false);
          if (lanPickingMode === 'saved_arenas') setLanPickingMode('none');
        } else if (showSettings) {
          setListeningKey(null);
          setKeyConflictMsg(null);
          setListeningGamepad(null);
          setGamepadConflictMsg(null);
          setShowSettings(false);
        } else if (lanPickingMode === 'world_map') {
          setLanPickingMode('none');
        } else if (lanModalOpen) {
          if (lanTab === 'menu' && lanMenuSection !== 'choose') {
            setLanMenuSection('choose');
          } else {
            setLanPendingMap(null);
            setLanModalOpen(false);
          }
        } else if (setupModalMode === 'level_map') {
          setSetupModalMode(null);
        } else if (setupModalMode) {
          if (setupModalMode === 'solo' || setupModalMode === 'coop') {
            setSetupModalMode('level_map');
          } else {
            setSetupModalMode(null);
          }
        } else if ((hud.status === 'GAME_OVER' || hud.status === 'ROUND_CLEAR') && hud.showGameOverOverlay) {
          if (hud.activeMatchMode === 'battle') {
            engineRef.current?.returnToTitle();
            setSoloBattleModalOpen(true);
          } else if (hud.activeMatchMode === 'coop') {
            engineRef.current?.returnToTitle();
            openMatchSetup('coop');
          } else if (hud.activeMatchMode === 'custom') {
            engineRef.current?.returnToTitle();
          } else {
            engineRef.current?.returnToTitle();
            openLevelMap(matchSetup.mode);
          }
        } else if (hud.status === 'PAUSED') {
          engineRef.current?.togglePause();
        }
        return;
      }

      if (isTextInput) {
        if (e.code === 'ArrowUp') {
          e.preventDefault();
          moveSpatialFocus('up');
        } else if (e.code === 'ArrowDown') {
          e.preventDefault();
          moveSpatialFocus('down');
        }
        return;
      }

      if (isRangeInput && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
        // Let native slider adjust volume left/right
        return;
      }

      if (e.code === 'ArrowUp') {
        e.preventDefault();
        moveSpatialFocus('up');
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        moveSpatialFocus('down');
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        moveSpatialFocus('left');
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        moveSpatialFocus('right');
      }
    };

    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [
    activeEditorTool,
    activeScopeKey,
    cheatsListOpen,
    cutsceneGalleryOpen,
    handleSavePreset,
    hud.lanRole,
    hud.status,
    isMobile,
    storeNotice,
    lanBrowserNoticeOpen,
    lanClientMenuOpen,
    lanModalOpen,
    lanPickingMode,
    lanTab,
    listeningKey,
    matchSetup.mode,
    mobileArenaPreviewOpen,
    mobileLayoutEditorOpen,
    secretCheatOpen,
    setupModalMode,
    showSandboxModal,
    showSavedArenas,
    showSettings,
    soloBattleModalOpen,
    toggleAllUnlockedCheat,
    toggleCampaignBotsCheat,
    toggleDlcTimeCheat,
    toggleEditorAllItemsCheat,
    toggleFilmeCheat,
    toggleInfiniteHealthCheat,
    toggleSnowmanMusicCheat,
  ]);

  const shiftHeldRef = useRef(false);
  const lastShiftMouseRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        shiftHeldRef.current = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        shiftHeldRef.current = false;
        lastShiftMouseRef.current = null;
      }
    };
    const onBlur = () => {
      shiftHeldRef.current = false;
      lastShiftMouseRef.current = null;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      const engine = engineRef.current;
      if (!engine || engine.getStatus() !== 'EDITOR') return;
      if (!engine.isEditorExpandedWorld()) return;
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const scale = Math.max(
        0.01,
        Math.min(rect.width / canvas.width, rect.height / canvas.height)
      );
      const unitScale =
        e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? Math.max(1, rect.height) : 1;
      let dx = e.deltaX * unitScale;
      let dy = e.deltaY * unitScale;
      if (e.shiftKey && dx === 0 && dy !== 0) {
        dx = dy;
        dy = 0;
      }
      engine.panEditorCamera(dx / scale, dy / scale);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      canvas.removeEventListener('wheel', onWheel);
    };
  }, []);

  const editorPanRef = useRef<{
    active: boolean;
    pointerId: number | null;
    lastClientX: number;
    lastClientY: number;
    lastTapAt: number;
    lastTapX: number;
    lastTapY: number;
    tap1PlacedEntity: boolean;
    movedDuringPan: boolean;
    armedUntil: number;
  }>({
    active: false,
    pointerId: null,
    lastClientX: 0,
    lastClientY: 0,
    lastTapAt: 0,
    lastTapX: 0,
    lastTapY: 0,
    tap1PlacedEntity: false,
    movedDuringPan: false,
    armedUntil: 0,
  });

  const getCanvasCoords = (clientX: number, clientY: number): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / canvas.width, rect.height / canvas.height);
    const drawW = canvas.width * scale;
    const drawH = canvas.height * scale;
    const offsetX = rect.left + (rect.width - drawW) / 2;
    const offsetY = rect.top + (rect.height - drawH) / 2;
    const x = ((clientX - offsetX) / Math.max(1, drawW)) * canvas.width;
    const y = ((clientY - offsetY) / Math.max(1, drawH)) * canvas.height;
    return { x, y };
  };

  const updatePointerPos = (
    clientX: number,
    clientY: number,
    pointerId?: number,
    shiftKeyHint?: boolean
  ) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (shiftKeyHint !== undefined) {
      shiftHeldRef.current = shiftKeyHint;
      if (!shiftKeyHint) {
        lastShiftMouseRef.current = null;
      }
    }
    const now = performance.now();
    const isEditorExpanded = engine.getStatus() === 'EDITOR' && engine.isEditorExpandedWorld();
    if (isEditorExpanded && shiftHeldRef.current) {
      const canvas = canvasRef.current;
      const prev = lastShiftMouseRef.current;
      lastShiftMouseRef.current = { x: clientX, y: clientY };
      if (prev && canvas) {
        const dxClient = clientX - prev.x;
        const dyClient = clientY - prev.y;
        const rect = canvas.getBoundingClientRect();
        const scale = Math.max(
          0.01,
          Math.min(rect.width / canvas.width, rect.height / canvas.height)
        );
        engine.panEditorCamera(-dxClient / scale, -dyClient / scale);
      }
      return;
    }
    if (!shiftHeldRef.current) {
      lastShiftMouseRef.current = null;
    }
    const isHoverArmedPan =
      isEditorExpanded &&
      !editorPanRef.current.active &&
      !editorPadPanModeRef.current &&
      now <= editorPanRef.current.armedUntil;
    if (isHoverArmedPan) {
      const canvas = canvasRef.current;
      const dxClient = clientX - editorPanRef.current.lastClientX;
      const dyClient = clientY - editorPanRef.current.lastClientY;
      editorPanRef.current.lastClientX = clientX;
      editorPanRef.current.lastClientY = clientY;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const scale = Math.max(
          0.01,
          Math.min(rect.width / canvas.width, rect.height / canvas.height)
        );
        engine.panEditorCamera(-dxClient / scale, -dyClient / scale);
      }
      return;
    }
    if (
      engine.getStatus() === 'EDITOR' &&
      editorPanRef.current.active &&
      (pointerId === undefined || editorPanRef.current.pointerId === pointerId)
    ) {
      const canvas = canvasRef.current;
      const dxClient = clientX - editorPanRef.current.lastClientX;
      const dyClient = clientY - editorPanRef.current.lastClientY;
      if (Math.hypot(dxClient, dyClient) > 2) {
        editorPanRef.current.movedDuringPan = true;
      }
      editorPanRef.current.lastClientX = clientX;
      editorPanRef.current.lastClientY = clientY;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const scale = Math.max(
          0.01,
          Math.min(rect.width / canvas.width, rect.height / canvas.height)
        );
        engine.panEditorCamera(-dxClient / scale, -dyClient / scale);
      }
      return;
    }
    const { x, y } = getCanvasCoords(clientX, clientY);
    engine.mouseX = x;
    engine.mouseY = y;
    engine.editorPointerOver = true;
    if (engine.getStatus() === 'EDITOR') {
      const cam = engine.getEditorCameraOffset();
      engine.dragEditorEntity(x + cam.x, y + cam.y);
    }
  };

  const handleCanvasMouseDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine || engine.getStatus() !== 'EDITOR') return;
    const { x, y } = getCanvasCoords(e.clientX, e.clientY);
    const cam = engine.getEditorCameraOffset();
    const wx = x + cam.x;
    const wy = y + cam.y;

    if (e.button === 2 || editorEraseMode) {
      engine.removeEditorEntityAt(wx, wy);
      return;
    }

    if (e.button === 0) {
      const canPanBattleWorld = engine.isEditorExpandedWorld();
      const now = performance.now();
      const pan = editorPanRef.current;
      if (canPanBattleWorld && e.shiftKey) {
        shiftHeldRef.current = true;
        lastShiftMouseRef.current = { x: e.clientX, y: e.clientY };
        engine.releaseEditorEntity();
        pan.active = true;
        pan.movedDuringPan = true;
        pan.pointerId = e.pointerId;
        pan.lastClientX = e.clientX;
        pan.lastClientY = e.clientY;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
        return;
      }
      // If user clicked again after double-click hover-pan, exit armed pan and resume normal editing
      if (canPanBattleWorld && !editorPadPanModeRef.current && now <= pan.armedUntil) {
        pan.armedUntil = 0;
        pan.lastTapAt = 0;
        return;
      }
      const isDoubleTap =
        canPanBattleWorld &&
        now - pan.lastTapAt <= 600 &&
        Math.hypot(e.clientX - pan.lastTapX, e.clientY - pan.lastTapY) <= 64;
      const isPadPan = canPanBattleWorld && editorPadPanModeRef.current;

      if (isDoubleTap || isPadPan) {
        if (isDoubleTap && pan.tap1PlacedEntity) {
          engine.undoEditor();
          pan.tap1PlacedEntity = false;
        }
        engine.releaseEditorEntity();
        pan.active = true;
        pan.movedDuringPan = false;
        pan.pointerId = e.pointerId;
        pan.lastClientX = e.clientX;
        pan.lastClientY = e.clientY;
        pan.lastTapAt = 0;
        pan.armedUntil = 0;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
        return;
      }

      pan.lastTapAt = now;
      pan.lastTapX = e.clientX;
      pan.lastTapY = e.clientY;

      if (activeEditorTool === 'select') {
        pan.tap1PlacedEntity = false;
        engine.tryPickEditorEntity(wx, wy);
      } else {
        pan.tap1PlacedEntity = true;
        engine.addEditorEntity(activeEditorTool, wx, wy);
      }
    }
  };

  const handleCanvasMouseUp = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    const pan = editorPanRef.current;
    if (pan.active) {
      if (!e || pan.pointerId === e.pointerId) {
        if (e && pan.pointerId !== null) {
          try {
            if (e.currentTarget.hasPointerCapture(pan.pointerId)) {
              e.currentTarget.releasePointerCapture(pan.pointerId);
            }
          } catch {}
        }
        // Double-click without dragging immediately arms hover-pan so moving slides the map (2 clicks total)
        if (!pan.movedDuringPan && !editorPadPanModeRef.current) {
          if (e) {
            pan.lastClientX = e.clientX;
            pan.lastClientY = e.clientY;
          }
          pan.armedUntil = performance.now() + 4500;
        }
        pan.active = false;
        pan.pointerId = null;
        pan.movedDuringPan = false;
      }
    }
    const engine = engineRef.current;
    if (!engine || engine.getStatus() !== 'EDITOR') return;
    engine.releaseEditorEntity();
  };

  const updateStickFromPointer = (clientX: number, clientY: number) => {
    const pad = stickRef.current;
    const engine = engineRef.current;
    if (!pad || !engine) return;

    const rect = pad.getBoundingClientRect();
    const visualScale = Math.max(0.5, rect.width / Math.max(1, pad.offsetWidth || rect.width));
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = Math.max(24, rect.width * 0.34);

    const rawX = clientX - cx;
    const rawY = clientY - cy;
    const dist = Math.hypot(rawX, rawY);
    const clampedDist = Math.min(dist, maxRadius);
    const angle = Math.atan2(rawY, rawX);

    const knobX = dist > 0.001 ? (Math.cos(angle) * clampedDist) / visualScale : 0;
    const knobY = dist > 0.001 ? (Math.sin(angle) * clampedDist) / visualScale : 0;

    const normMag = clampedDist / maxRadius;
    const deadzone = 0.12;
    let dx = 0;
    let dy = 0;
    if (normMag > deadzone) {
      const scaledMag = (normMag - deadzone) / (1 - deadzone);
      dx = Math.cos(angle) * scaledMag;
      dy = Math.sin(angle) * scaledMag;
    }

    engine.setVirtualMove(dx, dy);
    setStickState({ x: knobX, y: knobY, active: true });
  };

  const releaseStick = () => {
    stickPointerIdRef.current = null;
    engineRef.current?.setVirtualMove(0, 0);
    setStickState({ x: 0, y: 0, active: false });
  };

  const updateDpadFromPointer = (clientX: number, clientY: number) => {
    const pad = dpadRef.current;
    const engine = engineRef.current;
    if (!pad || !engine) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rawX = clientX - cx;
    const rawY = clientY - cy;
    const dead = Math.max(10, rect.width * 0.11);
    const up = rawY < -dead && Math.abs(rawY) > Math.abs(rawX) * 0.36;
    const down = rawY > dead && Math.abs(rawY) > Math.abs(rawX) * 0.36;
    const left = rawX < -dead && Math.abs(rawX) > Math.abs(rawY) * 0.36;
    const right = rawX > dead && Math.abs(rawX) > Math.abs(rawY) * 0.36;

    let dx = (right ? 1 : 0) - (left ? 1 : 0);
    let dy = (down ? 1 : 0) - (up ? 1 : 0);
    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }
    engine.setVirtualMove(dx, dy);
    setDpadDirs({ up, down, left, right });
  };

  const releaseDpad = () => {
    dpadPointerIdRef.current = null;
    engineRef.current?.setVirtualMove(0, 0);
    setDpadDirs({ up: false, down: false, left: false, right: false });
  };

  const triggerButtonHaptic = useCallback(
    (ms = 10) => {
      if (!settings.vibration) return;
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(ms);
        } catch {
          // Ignore unsupported haptic calls
        }
      }
    },
    [settings.vibration]
  );

  const updateMobileControls = useCallback(
    (updater: (prev: MobileControlsConfig) => MobileControlsConfig) => {
      setSettings((prev) => {
        const current = normalizeMobileControls(prev.mobileControls);
        return {
          ...prev,
          mobileControls: normalizeMobileControls(updater(current)),
        };
      });
    },
    []
  );

  const openMobileArenaPreview = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setMobileLayoutEditorOpen(false);
    setMobileArenaPreviewOpen(true);
    engine.isTouchMode = true;
    engine.startControlsPreview(matchSetup);
  }, [matchSetup]);

  const closeMobileArenaPreview = useCallback(
    (reopenLayoutEditor = false) => {
      engineRef.current?.stopControlsPreview();
      if (engineRef.current) {
        engineRef.current.isTouchMode = isMobile;
      }
      setMobileArenaPreviewOpen(false);
      if (reopenLayoutEditor) {
        setMobileLayoutEditorOpen(true);
      }
    },
    [isMobile]
  );

  const handleAimModeChange = (mode: AimMode) => {
    setSettings((prev) => ({ ...prev, aimMode: mode }));
  };

  const handleResetDefaults = () => {
    setListeningKey(null);
    setKeyConflictMsg(null);
    setListeningGamepad(null);
    setGamepadConflictMsg(null);
    setSelectedConfigPlayer(0);
    const def = getDefaultSettings();
    setLanguage(def.language);
    setSettings(def);
    applyFullscreenSetting(def.fullscreen);
  };

  const handleResetControlsDefaults = () => {
    setListeningKey(null);
    setKeyConflictMsg(null);
    setListeningGamepad(null);
    setGamepadConflictMsg(null);
    setSettings((prev) => ({
      ...prev,
      playerKeys: getDefaultPlayerKeybinds(),
      gamepadBindings: getDefaultGamepadBindings(),
      mobileControls: getDefaultMobileControls(),
    }));
  };

  const openLevelMap = (mode: 'solo' | 'coop') => {
    setSetupSeedNote(null);
    setMatchSetup((prev) => ({
      ...prev,
      mode,
      coopBotCount: campaignBotsCheat ? (prev.coopBotCount ?? 0) : 0,
      selectedDlcId: undefined,
      seedText: generateRandomSeed(),
    }));
    setSetupModalMode('level_map');
  };

  const openMatchSetup = (mode: 'solo' | 'coop' | 'custom', preserveDlcId?: DlcId | null) => {
    setSetupSeedNote(null);
    setActiveCoopSlot(0);
    const progress = loadStageProgress();
    const fallbackPool: PlayerColorId[] = ['red', 'blue', 'green', 'gold'];
    const sanitizeSetupChars = (prev: MatchSetupConfig, forceDlc3P1: boolean) => {
      const safeSolo: PlayerColorId =
        forceDlc3P1 || !isCharacterUnlocked(prev.soloCharacter, progress, vanguardaCheat)
          ? forceDlc3P1
            ? 'red'
            : isCharacterUnlocked(prev.soloCharacter, progress, vanguardaCheat)
              ? prev.soloCharacter
              : 'red'
          : prev.soloCharacter;
      const safeCoop = [...prev.coopCharacters] as [
        PlayerColorId,
        PlayerColorId,
        PlayerColorId,
        PlayerColorId,
      ];
      if (forceDlc3P1) {
        safeCoop[0] = 'red';
      }
      for (let i = 0; i < 4; i++) {
        if (!isCharacterUnlocked(safeCoop[i], progress, vanguardaCheat)) {
          safeCoop[i] = fallbackPool.find((c) => !safeCoop.includes(c)) ?? 'red';
        }
      }
      return { safeSolo, safeCoop };
    };
    if (mode === 'solo' || mode === 'coop') {
      const durationUnlocked = isDurationChangeUnlocked(progress);
      setMatchSetup((prev) => {
        const areaDefaultDuration = prev.selectedAreaId === 'heart_3' ? 6 : 3;
        const { safeSolo, safeCoop } = sanitizeSetupChars(
          prev,
          preserveDlcId === 'pines_2_dlc_3'
        );
        return {
          ...prev,
          mode,
          soloCharacter: safeSolo,
          coopCharacters: safeCoop,
          coopBotCount:
            campaignBotsCheat && !preserveDlcId
              ? mode === 'coop'
                ? (Math.min(prev.coopBotCount ?? 0, Math.max(1, prev.coopPlayerCount - 1)) as 0 | 1 | 2 | 3)
                : (prev.coopBotCount ?? 0)
              : 0,
          selectedDlcId: preserveDlcId ?? undefined,
          durationMinutes: preserveDlcId
            ? dlcTimeCheat
              ? prev.durationMinutes
              : 7
            : !durationUnlocked || prev.durationMinutes === 7
              ? areaDefaultDuration
              : prev.durationMinutes,
          coopPlayerCount:
            mode === 'coop'
              ? (Math.max(2, prev.coopPlayerCount) as 2 | 3 | 4)
              : prev.coopPlayerCount,
          seedText: generateRandomSeed(),
        };
      });
    } else if (mode === 'custom') {
      const editorBots = sandboxRules.coopBotCount ?? 0;
      if (editorBots > 0 && sandboxRules.gameMode !== 'battle') {
        setMatchSetup((prev) => {
          const { safeSolo, safeCoop } = sanitizeSetupChars(prev, false);
          return {
            ...prev,
            mode: 'coop',
            soloCharacter: safeSolo,
            coopCharacters: safeCoop,
            coopBotCount: editorBots,
            selectedDlcId: undefined,
            coopPlayerCount: Math.max(prev.coopPlayerCount, Math.min(4, 1 + editorBots)) as 2 | 3 | 4,
            botDifficulty: sandboxRules.botDifficulty ?? prev.botDifficulty ?? 'medium',
            seedText: generateRandomSeed(),
          };
        });
      } else {
        setMatchSetup((prev) => {
          const { safeSolo, safeCoop } = sanitizeSetupChars(prev, false);
          return {
            ...prev,
            soloCharacter: safeSolo,
            coopCharacters: safeCoop,
            selectedDlcId: undefined,
          };
        });
      }
    }
    setSetupModalMode(mode);
  };

  const handleCycleSlotWeapon = (delta: -1 | 1) => {
    const armoryList = readyArmoryWeapons.filter(
      (w) => w.id !== 'axe' && w.id !== 'torch' && isArmoryWeaponUnlocked(w.id)
    );
    if (armoryList.length <= 1) return;
    setWeaponSwapDir(delta < 0 ? 'left' : 'right');

    setMatchSetup((prev) => {
      const currentId: WeaponId =
        prev.mode === 'solo'
          ? prev.soloWeapon ?? 'starter'
          : prev.coopWeapons?.[activeCoopSlot] ?? 'starter';
      const curIdx = armoryList.findIndex((w) => w.id === currentId);
      const safeIdx = curIdx >= 0 ? curIdx : 0;
      const nextWeaponId = armoryList[(safeIdx + delta + armoryList.length) % armoryList.length].id;

      if (prev.mode === 'solo') {
        return {
          ...prev,
          soloWeapon: nextWeaponId,
        };
      }
      const base: [WeaponId, WeaponId, WeaponId, WeaponId] = prev.coopWeapons
        ? [...prev.coopWeapons]
        : ['starter', 'starter', 'starter', 'starter'];
      base[activeCoopSlot] = nextWeaponId;
      return { ...prev, coopWeapons: base };
    });
  };

  const handleSelectCharacter = (charId: PlayerColorId) => {
    if (
      matchSetup.selectedDlcId === 'pines_2_dlc_3' &&
      setupModalMode !== 'custom' &&
      (matchSetup.mode === 'solo' || activeCoopSlot === 0) &&
      charId !== 'red'
    ) {
      return;
    }
    if (matchSetup.mode === 'solo') {
      setMatchSetup((prev) => ({ ...prev, soloCharacter: charId }));
      return;
    }

    setMatchSetup((prev) => {
      const botsEnabled =
        setupModalMode === 'custom' || (campaignBotsCheat && !prev.selectedDlcId);
      const activeBots = botsEnabled
        ? Math.max(0, Math.min(prev.coopPlayerCount - 1, prev.coopBotCount ?? 0))
        : 0;
      const humanCoopCount = Math.max(1, prev.coopPlayerCount - activeBots);
      if (activeCoopSlot >= humanCoopCount) {
        return prev;
      }
      const currentOwner = prev.coopCharacters
        .slice(0, humanCoopCount)
        .findIndex((c) => c === charId);
      if (currentOwner !== -1 && currentOwner !== activeCoopSlot) {
        return prev; // Locked by another human co-op player
      }
      const nextChars: [PlayerColorId, PlayerColorId, PlayerColorId, PlayerColorId] = [
        ...prev.coopCharacters,
      ];
      // Swap out if slot beyond active human slots also held it to keep 4 distinct
      const hiddenDupIdx = nextChars.findIndex((c, i) => i >= humanCoopCount && c === charId);
      if (hiddenDupIdx >= 0) {
        nextChars[hiddenDupIdx] = nextChars[activeCoopSlot];
      }
      nextChars[activeCoopSlot] = charId;
      return { ...prev, coopCharacters: nextChars };
    });
  };

  const handleCoopPlayerCountChange = (count: 2 | 3 | 4) => {
    setMatchSetup((prev) => {
      const clampedBots = Math.min(prev.coopBotCount ?? 0, count - 1) as 0 | 1 | 2 | 3;
      return { ...prev, coopPlayerCount: count, coopBotCount: clampedBots };
    });
    if (activeCoopSlot >= count) {
      setActiveCoopSlot(count - 1);
    }
  };

  const handleCoopBotCountChange = (bots: 0 | 1 | 2 | 3) => {
    const isCustomTouchOnly =
      setupModalMode === 'custom' && isMobile && connectedGamepads.length === 0;
    const effectiveBots = isCustomTouchOnly ? (Math.max(1, bots) as 0 | 1 | 2 | 3) : bots;
    const minPlayers = Math.max(2, Math.min(4, 1 + effectiveBots)) as 2 | 3 | 4;
    const nextCount = isCustomTouchOnly
      ? minPlayers
      : (Math.max(matchSetup.coopPlayerCount, minPlayers) as 2 | 3 | 4);
    const nextHumanCount = Math.max(1, nextCount - effectiveBots);
    setMatchSetup((prev) => ({
      ...prev,
      coopBotCount: effectiveBots,
      coopPlayerCount: isCustomTouchOnly
        ? minPlayers
        : (Math.max(prev.coopPlayerCount, minPlayers) as 2 | 3 | 4),
    }));
    if (setupModalMode === 'custom') {
      updateSandboxRules((prev) => ({ ...prev, coopBotCount: effectiveBots }));
    }
    if (activeCoopSlot >= nextHumanCount) {
      setActiveCoopSlot(0);
    }
  };

  const handlePasteSetupSeed = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const cleaned = text.trim().slice(0, 24);
      if (cleaned) {
        setMatchSetup((prev) => ({ ...prev, seedText: cleaned }));
        setSetupSeedNote(tx('Seed colada', 'Seed pasted'));
      } else {
        setSetupSeedNote(tx('Área vazia', 'Clipboard empty'));
      }
    } catch {
      setSetupSeedNote(tx('Cole manualmente no campo', 'Paste manually in the field'));
    }
    window.setTimeout(() => setSetupSeedNote(null), 1800);
  };

  const handleStartFromSetupModal = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const progress = loadStageProgress();
    const activeDlc = matchSetup.selectedDlcId;
    const isDlc3Setup = setupModalMode !== 'custom' && activeDlc === 'pines_2_dlc_3';
    const isCoopStart =
      matchSetup.mode === 'coop' && !(setupModalMode === 'custom' && sandboxRules.gameMode === 'battle');
    const coopCount = Math.max(2, Math.min(4, matchSetup.coopPlayerCount));
    const allowBotsForCheck = setupModalMode === 'custom' || (campaignBotsCheat && !activeDlc);
    const activeCoopBots = isCoopStart && allowBotsForCheck
      ? Math.max(0, Math.min(coopCount - 1, matchSetup.coopBotCount ?? 0))
      : 0;
    const humanCoopCount = isCoopStart ? Math.max(1, coopCount - activeCoopBots) : 1;
    const hasLockedSelection = isCoopStart
      ? matchSetup.coopCharacters
          .slice(0, humanCoopCount)
          .some(
            (charId, idx) =>
              !(isDlc3Setup && idx === 0 && charId === 'red') &&
              !isCharacterUnlocked(charId, progress, vanguardaCheat)
          )
      : !(isDlc3Setup && matchSetup.soloCharacter === 'red') &&
        !isCharacterUnlocked(matchSetup.soloCharacter, progress, vanguardaCheat);
    if (hasLockedSelection) {
      soundEngine.playLockedRattle();
      showCheatToast(
        tx(
          'Conclua o Nível 6 da Cidade para liberar este personagem!',
          'Complete City Stage 6 to unlock this character!'
        )
      );
      return;
    }
    const durationUnlocked = isDurationChangeUnlocked(progress);
    const hasDlcDurationCheat = dlcTimeCheat;
    const areaDefaultDuration = matchSetup.selectedAreaId === 'heart_3' ? 6 : 3;
    const allowBotsNow = setupModalMode === 'custom' || (campaignBotsCheat && !activeDlc);
    const preparedSetup: MatchSetupConfig = {
      ...matchSetup,
      coopBotCount: allowBotsNow ? (matchSetup.coopBotCount ?? 0) : 0,
      durationMinutes:
        setupModalMode !== 'custom' && activeDlc
          ? hasDlcDurationCheat
            ? matchSetup.durationMinutes
            : 7
          : setupModalMode !== 'custom' && !activeDlc && !durationUnlocked
            ? areaDefaultDuration
            : matchSetup.durationMinutes,
      selectedDlcId: setupModalMode === 'custom' ? undefined : activeDlc,
      seedText: matchSetup.seedText.trim() || generateRandomSeed(),
    };
    const isMultiPlayerStart =
      preparedSetup.mode === 'coop' ||
      (preparedSetup.coopBotCount ?? 0) > 0 ||
      (setupModalMode === 'custom' && sandboxRules.gameMode === 'battle');
    const safePreparedSetup: MatchSetupConfig =
      isMultiPlayerStart && setupModalMode !== 'custom' && activeDlc && !hasDlcDurationCheat
        ? { ...preparedSetup, durationMinutes: activeDlc === 'pines_2_dlc_2' ? 9 : 7 }
        : preparedSetup;
    setMatchSetup(safePreparedSetup);
    const launchMode = setupModalMode;
    runHalftoneTransition(() => {
      setSetupModalMode(null);
      if (launchMode === 'custom') {
        engine.startCustomMatch(safePreparedSetup);
      } else if (activeDlc) {
        engine.startDlcMatch(safePreparedSetup, activeDlc);
      } else if (safePreparedSetup.selectedAreaId === 'clearing_1') {
        engine.startGraveyardMatch(safePreparedSetup);
      } else {
        engine.startMatchFromSetup(safePreparedSetup);
      }
    });
  };

  const handleSelectStageForSetup = (
    areaId: 'clearing_1' | 'pines_2' | 'heart_3',
    stageNum: number
  ) => {
    const progress = loadStageProgress();
    const durationUnlocked = isDurationChangeUnlocked(progress);
    const areaDefaultDuration = areaId === 'heart_3' ? 6 : 3;
    setSetupSeedNote(null);
    setActiveCoopSlot(0);
    setMatchSetup((prev) => {
      const safeSoloChar: PlayerColorId = isCharacterUnlocked(
        prev.soloCharacter,
        progress,
        vanguardaCheat
      )
        ? prev.soloCharacter
        : 'red';
      const safeCoopChars = [...prev.coopCharacters] as [
        PlayerColorId,
        PlayerColorId,
        PlayerColorId,
        PlayerColorId,
      ];
      const defaults: PlayerColorId[] = ['red', 'blue', 'green', 'gold'];
      for (let i = 0; i < safeCoopChars.length; i++) {
        if (!isCharacterUnlocked(safeCoopChars[i], progress, vanguardaCheat)) {
          safeCoopChars[i] =
            defaults.find((c, di) => di === i || !safeCoopChars.includes(c)) ?? 'red';
        }
      }
      return {
        ...prev,
        soloCharacter: safeSoloChar,
        coopCharacters: safeCoopChars,
        coopBotCount: campaignBotsCheat ? (prev.coopBotCount ?? 0) : 0,
        selectedAreaId: areaId,
        selectedStage: stageNum,
        selectedDlcId: undefined,
        durationMinutes:
          !durationUnlocked || prev.selectedAreaId !== areaId || prev.durationMinutes === 7
            ? areaDefaultDuration
            : prev.durationMinutes,
        seedText: generateRandomSeed(),
      };
    });
    setSetupModalMode(matchSetup.mode);
  };

  const handleSelectDlcForSetup = (
    areaId: 'clearing_1' | 'pines_2' | 'heart_3',
    dlcId: DlcId
  ) => {
    const progress = loadStageProgress();
    setSetupSeedNote(null);
    setActiveCoopSlot(0);
    setMatchSetup((prev) => {
      const nextSoloChar: PlayerColorId =
        dlcId === 'pines_2_dlc_3' || !isCharacterUnlocked(prev.soloCharacter, progress, vanguardaCheat)
          ? 'red'
          : prev.soloCharacter;
      const nextCoopChars = [...prev.coopCharacters] as [
        PlayerColorId,
        PlayerColorId,
        PlayerColorId,
        PlayerColorId,
      ];
      const fallbackPool: PlayerColorId[] = ['red', 'blue', 'green', 'gold'];
      if (dlcId === 'pines_2_dlc_3') {
        nextCoopChars[0] = 'red';
      }
      for (let i = 0; i < 4; i++) {
        if (!isCharacterUnlocked(nextCoopChars[i], progress, vanguardaCheat)) {
          nextCoopChars[i] = fallbackPool.find((c) => !nextCoopChars.includes(c)) ?? 'red';
        }
      }
      return {
        ...prev,
        soloCharacter: nextSoloChar,
        soloWeapon: dlcId === 'pines_2_dlc_3' ? 'starter' : prev.soloWeapon,
        coopCharacters: nextCoopChars,
        coopBotCount: 0,
        selectedAreaId: areaId,
        selectedStage: 1,
        selectedDlcId: dlcId,
        durationMinutes: dlcTimeCheat ? prev.durationMinutes : 7,
        seedText: generateRandomSeed(),
      };
    });
    setSetupModalMode(matchSetup.mode);
  };

  const handleLoadPresetInEditor = (preset: ArenaPreset) => {
    engineRef.current?.enterEditorMode(preset);
    if (engineRef.current) {
      setSandboxRules(engineRef.current.getEditorSandboxRules());
    }
    setEditingPresetId(preset.id);
    setPresetNameInput(preset.name);
    setEditorSeedInput(preset.layout.seedText || String(preset.layout.mapSeed || ''));
    setShowSavedArenas(false);
    setPresetNotice(tx(`Carregado: ${preset.name}`, `Loaded: ${preset.name}`));
    window.setTimeout(() => setPresetNotice(null), 1800);
  };

  const handleDeletePreset = (presetId: string) => {
    const updated = deleteArenaPreset(presetId);
    setPresets(updated);
    if (editingPresetId === presetId) {
      setEditingPresetId(null);
    }
  };

  const handlePlayPreset = (preset: ArenaPreset) => {
    setShowSavedArenas(false);
    if (lanPickingMode === 'saved_arenas') {
      setLanPickingMode('none');
      const scenario = preset.layout.scenario ?? preset.layout.sandboxRules?.scenario ?? 'forest';
      const nextMap: LanMapSelection = {
        source: 'preset',
        presetId: preset.id,
        title: preset.name,
        scenario,
        layout: preset.layout,
      };
      lanHostRef.current?.updateHostLobbyConfig({ map: nextMap });
      setLanModalOpen(true);
      setLanTab('host');
      return;
    }
    if (preset.layout.sandboxRules) {
      setSandboxRules(
        normalizeSandboxRules(
          preset.layout.sandboxRules,
          preset.layout.scenario ?? preset.layout.sandboxRules.scenario
        )
      );
    }
    runHalftoneTransition(() => {
      engineRef.current?.startPresetMatch(preset, matchSetup);
    });
  };

  const handlePlayLevelClick = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const check = engine.canStartCustomGame();
    if (!check.valid) {
      setEditorError(check.error || tx('Nível inválido.', 'Invalid level.'));
      return;
    }
    setEditorError(null);
    openMatchSetup('custom');
  };

  const cleanupLanSession = useCallback(async (returnEngineToTitle = false) => {
    if (lanHostRef.current) {
      await lanHostRef.current.close();
      lanHostRef.current = null;
    }
    if (lanClientRef.current) {
      lanClientRef.current.disconnect(true);
      lanClientRef.current = null;
    }
    saveLanReconnectInfo(null);
    setLanSavedReconnect(null);
    setLanPendingMap(null);
    setLanRoom(null);
    setLanPingMs(null);
    setLanGuestDroppedModal(null);
    setLanClientMenuOpen(false);
    setLanPickingMode('none');
    setLanTab('menu');
    setLanError(null);
    if (returnEngineToTitle) {
      engineRef.current?.returnToTitle();
    } else {
      engineRef.current?.stopLanSession();
    }
  }, []);

  const handleScanLanHosts = useCallback(async () => {
    if (!isNativeLanSupported()) return;
    setLanScanning(true);
    setLanError(null);
    const found = await discoverLanHosts(850);
    setLanDiscoveredRooms(found);
    setLanScanning(false);
  }, []);

  const buildDefaultCampaignMapSelection = useCallback(
    (
      areaId: 'clearing_1' | 'pines_2' | 'heart_3' = matchSetup.selectedAreaId ?? 'pines_2',
      stage = matchSetup.selectedStage ?? 1
    ): LanMapSelection => {
      const scenario: EditorScenario =
        areaId === 'clearing_1' ? 'graveyard' : areaId === 'heart_3' ? 'city' : 'forest';
      const baseTitle =
        areaId === 'clearing_1'
          ? tx('Cemitério', 'Cemetery')
          : areaId === 'heart_3'
            ? tx('Cidade', 'City')
            : tx('Fogueira', 'Campfire');
      return {
        source: 'campaign',
        areaId,
        stage,
        title: tx(`${baseTitle} · Fase ${stage}`, `${baseTitle} · Stage ${stage}`),
        scenario,
      };
    },
    [matchSetup.selectedAreaId, matchSetup.selectedStage]
  );

  const handleCreateLanRoom = useCallback(
    async (initialMap?: LanMapSelection, transport: MultiplayerTransport = 'lan') => {
      if (transport === 'lan' && !isNativeLanSupported()) {
        setLanBrowserNoticeOpen(true);
        return;
      }
      setLanConnecting(true);
      setLanError(null);
      setLanNotice(null);
      await cleanupLanSession(false);

      const cleanNick = savePlayerNickname(lanNickname);
      setLanNickname(cleanNick);
      const mapSelection = initialMap ?? buildDefaultCampaignMapSelection();
      const stageProgress = loadStageProgress();
      const defaultLanDuration =
        mapSelection.source === 'campaign'
          ? !isDurationChangeUnlocked(stageProgress)
            ? mapSelection.areaId === 'heart_3'
              ? 6
              : 3
            : mapSelection.areaId === 'heart_3'
              ? 6
              : matchSetup.durationMinutes
          : matchSetup.durationMinutes;
      const seedText =
        mapSelection.source === 'campaign'
          ? generateRandomSeed()
          : mapSelection.layout.seedText || String(mapSelection.layout.mapSeed || generateRandomSeed());

      const onlineCode = transport === 'online' ? generateOnlineRoomCode() : undefined;
      const roomId =
        onlineCode ?? `MG-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const safeHostColor: PlayerColorId = isCharacterUnlocked(
        matchSetup.soloCharacter,
        stageProgress,
        vanguardaCheat
      )
        ? matchSetup.soloCharacter
        : 'red';
      const slots = createInitialLanSlots(
        cleanNick,
        safeHostColor,
        matchSetup.soloWeapon ?? 'starter',
        isMobile
      );

      const initialRoom: LanRoomState = {
        roomId,
        transport,
        onlineCode,
        hostName: cleanNick,
        hostIps: [],
        wsPort: transport === 'lan' ? 7777 : 0,
        gameMode: 'coop',
        battleAimPolicy: 'nearest',
        battleWinRule: 'timed',
        battleScenario: 'forest',
        map: mapSelection,
        durationMinutes: defaultLanDuration,
        seedText,
        friendlyFire: matchSetup.friendlyFire,
        modifiers: [...(matchSetup.modifiers ?? [])],
        inMatch: false,
        slots,
      };

      const session = new LanHostSession(initialRoom, {
        onRoomChange: (nextRoom) => {
          setLanRoom(nextRoom);
        },
        onClientInput: (playerId, frame) => {
          engineRef.current?.applyLanClientInput(playerId, frame);
        },
        onPlayerDisconnected: (playerId) => {
          engineRef.current?.setLanPlayerDisconnected(playerId, true);
        },
        onPlayerReconnected: (playerId) => {
          engineRef.current?.setLanPlayerDisconnected(playerId, false);
        },
        onRequestSyncToConn: (connId) => {
          const eng = engineRef.current;
          const host = lanHostRef.current;
          if (!eng || !host) return;
          const snap = eng.exportLanSnapshot(true);
          host.broadcastWorldSnapshot(snap, connId);
          host.sendObstacleSync(eng.getLanObstacleFullPayload(), connId);
          const dlc = eng.drainLanReliableEvents(true);
          if (dlc.hasDlcPatch) {
            host.sendDlcState({ dlc2State: dlc.dlc2State, dlc3State: dlc.dlc3State }, connId);
          }
        },
        onError: (msg) => {
          setLanError(msg);
        },
      });

      try {
        const started = await session.start();
        lanHostRef.current = session;
        setLanPendingMap(null);
        setLanRoom(started);
        setLanLocalPlayerId(1);
        lanLocalPlayerIdRef.current = 1;
        setLanTab('host');
        setLanModalOpen(true);
      } catch (err) {
        setLanError(
          err instanceof Error
            ? err.message
            : transport === 'online'
              ? tx('Falha ao abrir sala online.', 'Failed to open online room.')
              : tx('Falha ao abrir sala LAN.', 'Failed to open LAN room.')
        );
        setLanTab('menu');
        setLanModalOpen(true);
      } finally {
        setLanConnecting(false);
      }
    },
    [
      buildDefaultCampaignMapSelection,
      cleanupLanSession,
      isMobile,
      lanNickname,
      matchSetup.durationMinutes,
      matchSetup.friendlyFire,
      matchSetup.modifiers,
      matchSetup.seedText,
      matchSetup.soloCharacter,
      matchSetup.soloWeapon,
      vanguardaCheat,
    ]
  );

  const connectMultiplayerClient = useCallback(
    async (
      target:
        | { transport: 'lan'; hostIp: string; wsPort: number }
        | { transport: 'online'; roomCode: string },
      reconnectToken?: string
    ) => {
      setLanConnecting(true);
      setLanError(null);
      setLanNotice(null);

      if (lanHostRef.current) {
        await lanHostRef.current.close();
        lanHostRef.current = null;
      }
      if (lanClientRef.current) {
        lanClientRef.current.disconnect(false);
        lanClientRef.current = null;
      }

      const cleanNick = savePlayerNickname(lanNickname);
      setLanNickname(cleanNick);

      const client = new LanClientSession(target, {
        onWelcome: (room, assignedPlayerId, token) => {
          lanReconnectTargetRef.current =
            target.transport === 'online'
              ? {
                  transport: 'online',
                  roomCode: room.onlineCode ?? target.roomCode,
                  token,
                }
              : {
                  transport: 'lan',
                  hostIp: target.hostIp,
                  wsPort: target.wsPort,
                  token,
                };
          setLanSavedReconnect(loadLanReconnectInfo());
          setLanPendingMap(null);
          setLanRoom(room);
          setLanLocalPlayerId(assignedPlayerId);
          lanLocalPlayerIdRef.current = assignedPlayerId;
          setLanTab('guest');
          setLanGuestDroppedModal(null);
          setLanModalOpen(true);
        },
        onRoomUpdate: (room) => {
          setLanRoom(room);
        },
        onMatchStart: (room) => {
          setLanRoom(room);
          setLanModalOpen(false);
          setLanGuestDroppedModal(null);
          setLanClientMenuOpen(false);
          setShowSavedArenas(false);
          setShowSettings(false);
          engineRef.current?.startLanClientMatch(room, lanLocalPlayerIdRef.current);
        },
        onSnapshot: (snap) => {
          engineRef.current?.applyLanWorldSnapshot(snap);
        },
        onObstacleSync: (delta) => {
          engineRef.current?.applyLanObstacleSync(delta);
        },
        onFxBatch: (events) => {
          engineRef.current?.applyLanFxBatch(events);
        },
        onSoundBatch: (sounds) => {
          engineRef.current?.applyLanSoundBatch(sounds);
        },
        onDlcState: (patch) => {
          engineRef.current?.applyLanDlcState(patch);
        },
        onReturnLobby: (room) => {
          setLanRoom(room);
          setLanClientMenuOpen(false);
          setLanGuestDroppedModal(null);
          engineRef.current?.returnToTitle();
          setLanModalOpen(true);
          setLanTab('guest');
        },
        onPingUpdate: (ms) => {
          setLanPingMs(ms);
        },
        onConnectionQuality: (q) => {
          setLanConnectionQuality(q);
          engineRef.current?.setLanConnectionQuality(q);
        },
        onDisconnected: (reason) => {
          const eng = engineRef.current;
          if (eng && eng.getLanRole() === 'client' && eng.getStatus() !== 'TITLE') {
            setLanGuestDroppedModal(reason);
          } else {
            lanClientRef.current = null;
            setLanRoom(null);
            setLanTab('menu');
            setLanError(reason);
            setLanModalOpen(true);
          }
        },
      });

      try {
        const stageProgress = loadStageProgress();
        const safePreferredColor: PlayerColorId = isCharacterUnlocked(
          matchSetup.soloCharacter,
          stageProgress,
          vanguardaCheat
        )
          ? matchSetup.soloCharacter
          : 'red';
        await client.connect({
          name: cleanNick,
          sessionToken: reconnectToken,
          preferredColor: safePreferredColor,
          weapon1: matchSetup.soloWeapon ?? 'starter',
          isMobile,
        });
        lanClientRef.current = client;
      } catch (err) {
        setLanError(
          err instanceof Error
            ? err.message
            : tx('Não foi possível conectar.', 'Could not connect.')
        );
        setLanSavedReconnect(loadLanReconnectInfo());
      } finally {
        setLanConnecting(false);
      }
    },
    [isMobile, lanNickname, matchSetup.soloCharacter, matchSetup.soloWeapon, vanguardaCheat]
  );

  const handleJoinLanRoom = useCallback(
    async (hostIp: string, wsPort: number, reconnectToken?: string) => {
      if (!isNativeLanSupported()) {
        setLanBrowserNoticeOpen(true);
        return;
      }
      const cleanIp = hostIp.trim();
      const portNum = Math.max(1024, Math.min(65535, Number(wsPort) || 7777));
      if (!cleanIp) {
        setLanError(tx('Informe o IP do anfitrião.', 'Enter the host IP.'));
        return;
      }
      await connectMultiplayerClient(
        { transport: 'lan', hostIp: cleanIp, wsPort: portNum },
        reconnectToken
      );
    },
    [connectMultiplayerClient]
  );

  const handleJoinOnlineRoom = useCallback(
    async (roomCode: string, reconnectToken?: string) => {
      const normalized = normalizeOnlineRoomCode(roomCode);
      if (!normalized) {
        setLanError(
          tx(
            'Informe o código da sala online (ex.: MG-4829A).',
            'Enter the online room code (e.g., MG-4829A).'
          )
        );
        return;
      }
      setLanOnlineCodeInput(normalized);
      await connectMultiplayerClient(
        { transport: 'online', roomCode: normalized },
        reconnectToken
      );
    },
    [connectMultiplayerClient]
  );

  const handleOpenLanCentral = useCallback(() => {
    setLanError(null);
    setLanNotice(null);
    setLanSavedReconnect(loadLanReconnectInfo());
    if (lanHostRef.current) {
      setLanTab('host');
    } else if (lanClientRef.current) {
      setLanTab('guest');
    } else {
      setLanTab('menu');
      setLanMenuSection('choose');
    }
    setLanModalOpen(true);
  }, []);

  const handleStartLanMatch = useCallback(() => {
    const host = lanHostRef.current;
    const engine = engineRef.current;
    if (!host || !engine) return;
    const occupied = host.room.slots.filter((s) => s.occupied);
    if (occupied.length < 2) {
      setLanError(
        tx(
          'É preciso pelo menos 2 jogadores conectados na sala.',
          'At least 2 connected players are required in the room.'
        )
      );
      return;
    }
    setLanError(null);
    setLanModalOpen(false);
    setShowSavedArenas(false);
    setLanPickingMode('none');
    if (
      infiniteHealthCheat ||
      autoClickCheat ||
      Object.values(extraCheats).some(Boolean)
    ) {
      showCheatToast('Cheats desabilitados durante partidas LAN / multiplayer online.');
    }
    engine.startLanHostMatch(host.room);
    host.beginMatchBroadcast();
    const initialSnap = engine.exportLanSnapshot(true);
    host.broadcastWorldSnapshot(initialSnap);
    host.sendObstacleSync(engine.getLanObstacleFullPayload());
    const initDlc = engine.drainLanReliableEvents(true);
    if (initDlc.hasDlcPatch) {
      host.sendDlcState({ dlc2State: initDlc.dlc2State, dlc3State: initDlc.dlc3State });
    }
  }, [autoClickCheat, extraCheats, infiniteHealthCheat, showCheatToast]);

  const handleReturnLanLobby = useCallback(() => {
    const host = lanHostRef.current;
    const engine = engineRef.current;
    if (!host || !engine) return;
    engine.returnToTitle();
    host.returnToLobbyBroadcast();
    setLanModalOpen(true);
    setLanTab('host');
  }, []);

  const handleOpenPresetMultiplayer = useCallback(
    (preset: ArenaPreset) => {
      setShowSavedArenas(false);
      setLanPickingMode('none');
      const scenario = preset.layout.scenario ?? preset.layout.sandboxRules?.scenario ?? 'forest';
      const nextMap: LanMapSelection = {
        source: 'preset',
        presetId: preset.id,
        title: preset.name,
        scenario,
        layout: preset.layout,
      };
      if (lanHostRef.current) {
        lanHostRef.current.updateHostLobbyConfig({ map: nextMap });
        setLanTab('host');
        setLanModalOpen(true);
      } else if (!isNativeLanSupported()) {
        void handleCreateLanRoom(nextMap, 'online');
      } else {
        setLanPendingMap(nextMap);
        setLanError(null);
        setLanTab('menu');
        setLanMenuSection('choose');
        setLanModalOpen(true);
      }
    },
    [handleCreateLanRoom]
  );

  const handleOpenEditorMultiplayer = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const check = engine.canStartCustomGame();
    if (!check.valid) {
      setEditorError(check.error || tx('Nível inválido.', 'Invalid level.'));
      return;
    }
    setEditorError(null);
    const layout = engine.exportPresetLayout();
    const scenario = layout.scenario ?? layout.sandboxRules?.scenario ?? 'forest';
    const nextMap: LanMapSelection = {
      source: 'editor',
      title: presetNameInput.trim() || tx('Arena do Editor', 'Editor Arena'),
      scenario,
      layout,
    };
    engine.returnToTitle();
    if (!isNativeLanSupported()) {
      void handleCreateLanRoom(nextMap, 'online');
    } else {
      setLanPendingMap(nextMap);
      setLanError(null);
      setLanTab('menu');
      setLanMenuSection('choose');
      setLanModalOpen(true);
    }
  }, [handleCreateLanRoom, presetNameInput]);

  const handleCopyDeathSeed = async () => {
    if (!hud.activeSeed) return;
    try {
      await navigator.clipboard.writeText(hud.activeSeed);
      setSeedCopied(true);
      window.setTimeout(() => setSeedCopied(false), 2000);
    } catch {
      setSeedCopied(true);
      window.setTimeout(() => setSeedCopied(false), 2000);
    }
  };

  const isPlaying = hud.status === 'PLAYING';
  const hideHudForCutscene = Boolean(hud.cutscene?.active && hud.cutscene.hideHud);
  const showMobileHudControls =
    ((isMobile && isPlaying) || mobileArenaPreviewOpen) && !hideHudForCutscene;
  const mobileControlsCfg = useMemo(
    () => normalizeMobileControls(settings.mobileControls),
    [settings.mobileControls]
  );
  const localMobilePlayer =
    hud.lanRole === 'client'
      ? hud.players.find((pl) => pl.id === hud.lanLocalPlayerId) ?? hud.players[0]
      : hud.players[0];

  useEffect(() => {
    const isRel = Boolean(localMobilePlayer?.isReloading);
    if (wasReloadingRef.current && !isRel && showMobileHudControls) {
      setReloadReadyPopTick((t) => t + 1);
      triggerButtonHaptic(14);
    }
    wasReloadingRef.current = isRel;
  }, [localMobilePlayer?.isReloading, showMobileHudControls, triggerButtonHaptic]);

  toggleDesktopMobileTestRef.current = () => {
    const nextSimulated = !desktopMobileTestRef.current;
    desktopMobileTestRef.current = nextSimulated;
    const nextMobile = nextSimulated || detectMobileDevice();
    setIsMobile(nextMobile);
    setControlsSubTab(nextMobile ? 'mobile' : 'keyboard');
    stickPointerIdRef.current = null;
    dpadPointerIdRef.current = null;
    setStickState({ x: 0, y: 0, active: false });
    setDpadDirs({ up: false, down: false, left: false, right: false });
    setShootHeld(false);
    setActionHeld(false);
    setEmberHeld(false);
    setPauseHeld(false);
    if (engineRef.current) {
      engineRef.current.isTouchMode = mobileArenaPreviewOpen ? true : nextMobile;
      engineRef.current.setVirtualMove(0, 0);
      engineRef.current.setVirtualAction(false);
      engineRef.current.mouseDown = false;
      engineRef.current.rightMouseDown = false;
    }
    if (mobileToggleToastTimerRef.current !== null) {
      window.clearTimeout(mobileToggleToastTimerRef.current);
    }
    setMobileToggleToast(
      nextSimulated
        ? tx('MODO CELULAR (TESTE) ATIVADO', 'MOBILE MODE (TEST) ENABLED')
        : tx('MODO DESKTOP RESTAURADO', 'DESKTOP MODE RESTORED')
    );
    mobileToggleToastTimerRef.current = window.setTimeout(() => {
      setMobileToggleToast(null);
      mobileToggleToastTimerRef.current = null;
    }, 2200);
  };

  useEffect(() => {
    if (!isPlaying && !mobileArenaPreviewOpen) {
      stickPointerIdRef.current = null;
      dpadPointerIdRef.current = null;
      setStickState({ x: 0, y: 0, active: false });
      setDpadDirs({ up: false, down: false, left: false, right: false });
      setShootHeld(false);
      setActionHeld(false);
      setEmberHeld(false);
      setPauseHeld(false);
      if (engineRef.current) {
        engineRef.current.setVirtualMove(0, 0);
        engineRef.current.setVirtualAction(false);
        engineRef.current.mouseDown = false;
      }
    }
  }, [isPlaying, mobileArenaPreviewOpen]);
  const isEditor = hud.status === 'EDITOR';
  const isCoop = hud.players.length > 1;
  const activePlayerKeys = settings.playerKeys[selectedConfigPlayer] ?? settings.playerKeys[0];
  const showEndOverlay =
    (hud.status === 'ROUND_CLEAR' || hud.status === 'GAME_OVER') && hud.showGameOverOverlay;
  const isLevelMapOpen =
    (setupModalMode === 'level_map' || lanPickingMode === 'world_map') &&
    !showSettings &&
    !showSavedArenas;
  const levelMapAnim = useAnimatedMount(isLevelMapOpen, 220);
  const desktopSidebarAnim = useAnimatedMount(isEditor && !isMobile && desktopEditorSidebarOpen, 180);
  const mobileDrawerAnim = useAnimatedMount(isEditor && isMobile && mobileEditorDrawerOpen, 180);
  const storeNoticeAnim = useAnimatedMount(hud.status === 'TITLE' ? storeNotice : null, 170);
  const secretCheatAnim = useAnimatedMount(secretCheatOpen && hud.status === 'TITLE', 170);
  const cheatsListAnim = useAnimatedMount(cheatsListOpen && hud.status === 'TITLE', 170);
  const cutsceneGalleryAnim = useAnimatedMount(cutsceneGalleryOpen && hud.status === 'TITLE', 170);
  const activeSetupModalMode =
    setupModalMode && setupModalMode !== 'level_map' && !showSettings && !showSavedArenas
      ? setupModalMode
      : null;
  const setupModalAnim = useAnimatedMount(activeSetupModalMode, 170);
  const savedArenasAnim = useAnimatedMount(showSavedArenas, 170);
  const settingsAnim = useAnimatedMount(
    showSettings && !mobileLayoutEditorOpen && !mobileArenaPreviewOpen,
    170
  );
  const pauseAnim = useAnimatedMount(
    hud.status === 'PAUSED' && !showSettings && !mobileLayoutEditorOpen && !mobileArenaPreviewOpen,
    170
  );
  const sandboxAnim = useAnimatedMount(showSandboxModal, 170);
  const lanModalAnim = useAnimatedMount(
    lanModalOpen && lanPickingMode === 'none' && !showSavedArenas && !showSettings,
    170
  );
  const soloBattleAnim = useAnimatedMount(soloBattleModalOpen, 170);
  const lanBrowserNoticeAnim = useAnimatedMount(lanBrowserNoticeOpen, 170);
  const lanClientMenuAnim = useAnimatedMount(lanClientMenuOpen && hud.lanRole === 'client', 170);
  const lanGuestDroppedAnim = useAnimatedMount(lanGuestDroppedModal, 170);
  const uiScaleBounds = getUiScaleBounds(isMobile);
  const autoUiScale = computeAutoUiScale(viewportSize.width, viewportSize.height, isMobile);
  const effectiveUiScale =
    (settings.uiScaleMode ?? 'auto') === 'auto'
      ? autoUiScale
      : clampUiScale(settings.uiScale ?? 1, isMobile);
  const isMobileLandscape = isMobile && viewportSize.width >= viewportSize.height;
  const isShortMobile = isMobile && viewportSize.height <= 460;
  const desktopSidebarBaseWidth = 244;
  const mobileRightSafe = isMobile ? 'calc(max(env(safe-area-inset-right, 0px), 34px) + 14px)' : undefined;
  const mobileLeftSafe = isMobile ? 'calc(max(env(safe-area-inset-left, 0px), 12px) + 10px)' : undefined;
  const mobileBottomSafe = isMobile ? 'calc(max(env(safe-area-inset-bottom, 0px), 10px) + 12px)' : undefined;
  const mobileTopSafe = isMobile ? 'calc(max(env(safe-area-inset-top, 0px), 6px) + 8px)' : undefined;

  return (
    <main
      onClickCapture={(e) => {
        soundEngine.unlock();
        const target = e.target;
        if (target instanceof Element && !target.closest('[data-no-ui-click="true"]')) {
          const clickable = target.closest(
            'button:not(:disabled), [role="button"], select:not(:disabled), input[type="checkbox"]:not(:disabled), input[type="radio"]:not(:disabled), a[href]'
          );
          if (clickable) {
            soundEngine.playUiClick();
          }
        }
      }}
      onPointerUpCapture={() => soundEngine.unlock()}
      onKeyDownCapture={() => soundEngine.unlock()}
      className="relative w-screen h-screen overflow-hidden bg-[#05070a] touch-none select-none flex"
    >
      {/* Level Editor Left Sidebar (Desktop — Collapsible) */}
      {desktopSidebarAnim.rendered && (
        <aside
          style={{ width: `${Math.round(desktopSidebarBaseWidth * effectiveUiScale)}px` }}
          className={`comic-scope comic-halftone-dark ${
            desktopSidebarAnim.closing ? 'comic-drawer-out' : 'comic-drawer-in'
          } relative bg-[#141722] border-r-[3px] border-[#050608] z-20 shrink-0 overflow-hidden shadow-[4px_0_0_#050608]`}
        >
          <div
            style={{
              width: `${desktopSidebarBaseWidth}px`,
              height: `${100 / effectiveUiScale}%`,
              transform: `scale(${effectiveUiScale})`,
              transformOrigin: 'top left',
            }}
            className="flex flex-col overflow-y-auto"
          >
            <div className="p-2.5 border-b-[3px] border-[#050608] bg-[#1a1f2e] flex items-center justify-between gap-1.5">
              <span className="font-comic-display text-[20px] leading-none text-[#ffd466] drop-shadow-[2px_2px_0_#050608] truncate">
                BUILD
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setDesktopEditorSidebarOpen(false)}
                  title={tx('Ocultar menu lateral', 'Hide sidebar')}
                  aria-label={tx('Ocultar menu lateral', 'Hide sidebar')}
                  className="p-1.5 bg-[#24293b] border-2 border-[#050608] text-[#f7ebd0] hover:text-white cursor-pointer flex items-center justify-center"
                >
                  <PixelChevronIcon dir="left" size={11} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileEditorDrawerOpen(false);
                    setShowSandboxModal(false);
                    setShowSavedArenas(false);
                    setEditorError(null);
                    setDesktopEditorSidebarOpen(true);
                    engineRef.current?.returnToTitle();
                  }}
                  className="px-2 py-1 bg-[#4a161c] border-2 border-[#050608] font-pixel-ui text-[9px] text-[#ffc2c7] hover:text-white cursor-pointer"
                >
                  {tx('SAIR', 'EXIT')}
                </button>
              </div>
            </div>

          <div className="p-2 flex flex-col gap-2 flex-1">
            <button
              type="button"
              onClick={() => {
                setPresets(loadArenaPresets());
                setShowSavedArenas(true);
              }}
              className="py-2 px-2 bg-[#202638] border-2 border-[#4e5f8a] text-[#ffcf70] hover:text-white font-pixel-ui text-[10px] cursor-pointer whitespace-nowrap flex items-center justify-center gap-2"
            >
              <PixelFolderIcon size={13} />
              <span>{tx('ARENAS SALVAS', 'SAVED ARENAS')} ({presets.length})</span>
            </button>

            {/* Seed & Centralized Rules/Hordes above Scenario */}
            <div className="bg-[#0e1118] border border-[#262c3d] p-2 flex flex-col gap-2">
              <div className="flex flex-col gap-1">
                <span className="font-pixel-ui text-[9px] text-[#86d49c]">SEED</span>
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={editorSeedInput}
                    onChange={(e) => setEditorSeedInput(e.target.value)}
                    placeholder="Seed..."
                    maxLength={24}
                    className="flex-1 min-w-0 px-2 py-1.5 bg-[#0a0c12] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] outline-none focus:border-[#ffcf70]"
                  />
                  <button
                    type="button"
                    title={tx('Gerar nova seed', 'Generate new seed')}
                    onClick={() => {
                      const nextSeed = generateRandomSeed();
                      setEditorSeedInput(nextSeed);
                      setEditingPresetId(null);
                      engineRef.current?.generateProceduralEditorMap(nextSeed);
                    }}
                    className="px-2 py-1.5 bg-[#1b2b22] border border-[#2b4737] text-[#86d49c] hover:text-white font-pixel-ui text-[9px] cursor-pointer flex items-center gap-1 shrink-0"
                  >
                    <PixelDiceIcon size={13} />
                    <span>{tx('GERAR', 'ROLL')}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <span className="font-pixel-ui text-[8.5px] text-[#ffcf70]">{tx('MODO DA ARENA', 'ARENA MODE')}</span>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => updateSandboxRules((prev) => ({ ...prev, gameMode: 'survival' }))}
                    className={`py-1.5 font-pixel-ui text-[8px] border cursor-pointer ${
                      (sandboxRules.gameMode ?? 'survival') === 'survival'
                        ? 'bg-[#1b3556] border-[#6ea8f0] text-white'
                        : 'bg-[#151923] border-[#2c3345] text-[#858d9e] hover:text-white'
                    }`}
                  >
                    {tx('SOBREVIVÊNCIA', 'SURVIVAL')}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSandboxRules((prev) => ({ ...prev, gameMode: 'battle' }))}
                    className={`py-1.5 font-pixel-ui text-[8px] border cursor-pointer ${
                      sandboxRules.gameMode === 'battle'
                        ? 'bg-[#6b1d1d] border-[#ff6b6b] text-white'
                        : 'bg-[#151923] border-[#2c3345] text-[#858d9e] hover:text-white'
                    }`}
                  >
                    {tx('BATALHA (PVP)', 'BATTLE (PVP)')}
                  </button>
                </div>
                {sandboxRules.gameMode === 'battle' && (
                  <span className="font-pixel-ui text-[7.5px] text-[#ffb8b8] leading-tight">
                    {tx('Batalha: requer 1+ fogueira/poste e 1+ jogador', 'Battle: requires 1+ campfire/lamp and 1+ player')}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setSandboxModalTab(sandboxRules.gameMode === 'battle' ? 'rules' : 'zombies');
                  setShowSandboxModal(true);
                }}
                className="w-full py-2 px-2 bg-[#361c38] border-2 border-[#a85ce6] text-[#f4dcff] hover:text-white font-pixel-display text-[8.5px] cursor-pointer flex items-center justify-center gap-1.5"
              >
                <PixelGearIcon size={12} />
                <span>{sandboxRules.gameMode === 'battle' ? tx('REGRAS & BOTS', 'RULES & BOTS') : tx('REGRAS & HORDAS', 'RULES & HORDES')}</span>
              </button>
            </div>

            {/* Scenario Switcher */}
            <div className="bg-[#0e1118] border border-[#262c3d] p-2 flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-pixel-ui text-[8.5px] text-[#ffcf70]">{tx('CENÁRIO', 'SCENARIO')}</span>
                <button
                  type="button"
                  title={tx('Aplicar layout base', 'Apply base layout')}
                  onClick={() => {
                    const seed = editorSeedInput || generateRandomSeed();
                    setEditorSeedInput(seed);
                    engineRef.current?.generateProceduralEditorMap(seed);
                  }}
                  className="px-1.5 py-0.5 bg-[#1b2b22] border border-[#2b4737] text-[#86d49c] hover:text-white font-pixel-ui text-[7.5px] cursor-pointer"
                >
                  {tx('APLICAR BASE', 'APPLY BASE')}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'forest', label: tx('FLORESTA', 'FOREST') },
                    { id: 'graveyard', label: tx('CEMITÉRIO', 'GRAVEYARD') },
                    { id: 'city', label: tx('CIDADE', 'CITY') },
                  ] as Array<{ id: EditorScenario; label: string }>
                ).map((sc) => {
                  const active = hud.editorScenario === sc.id;
                  const unlocked =
                    editorAllItemsCheat ||
                    isAreaUnlocked(getScenarioAreaId(sc.id), editorStageProgress);
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      title={
                        unlocked
                          ? sc.label
                          : tx(`${sc.label} — bloqueado (libere esta área na campanha)`, `${sc.label} — locked (unlock this area in campaign)`)
                      }
                      onClick={() => {
                        if (!unlocked) {
                          soundEngine.playLockedRattle();
                          return;
                        }
                        engineRef.current?.setEditorScenario(sc.id, false);
                        if (engineRef.current) {
                          setSandboxRules(engineRef.current.getEditorSandboxRules());
                        }
                      }}
                      className={`py-1.5 px-1 font-pixel-ui text-[8px] border flex items-center justify-center gap-1 ${
                        !unlocked
                          ? 'bg-[#11141c] border-[#242938] text-[#5c6375] opacity-65 cursor-not-allowed'
                          : active
                            ? sc.id === 'graveyard'
                              ? 'bg-[#2c192b] border-[#d478ff] text-white cursor-pointer'
                              : sc.id === 'city'
                                ? 'bg-[#192838] border-[#66b8ff] text-white cursor-pointer'
                                : 'bg-[#1a2e21] border-[#86d49c] text-white cursor-pointer'
                            : 'bg-[#151923] border-[#2c3345] text-[#858d9e] hover:text-white cursor-pointer'
                      }`}
                    >
                      {!unlocked && <PixelLockIcon size={9} />}
                      <span className="truncate">{sc.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <span className="font-pixel-ui text-[9px] text-[#858d9e] px-0.5">{tx('ELEMENTOS POR ÁREA', 'ELEMENTS BY AREA')}</span>

            {/* Collapsible Area-Grouped Editor Tool Accordions (start closed) */}
            <div className="flex flex-col gap-1.5">
              {getEditorAreaGroups().map((group) => {
                const areaUnlocked =
                  editorAllItemsCheat || isAreaUnlocked(group.areaId, editorStageProgress);
                const isOpen = editorExpandedAreas[group.areaId];
                return (
                  <div
                    key={group.areaId}
                    className={`bg-[#0e1118] border ${
                      areaUnlocked ? group.accentBorder : 'border-[#252a38]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setEditorExpandedAreas((prev) => ({
                          ...prev,
                          [group.areaId]: !prev[group.areaId],
                        }))
                      }
                      className="w-full px-2 py-1.5 flex items-center justify-between gap-1.5 cursor-pointer hover:bg-[#171c28] text-left"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {!areaUnlocked && (
                          <span className="text-[#858d9e] shrink-0">
                            <PixelLockIcon size={11} />
                          </span>
                        )}
                        <span
                          className={`font-pixel-ui text-[8.5px] truncate ${
                            areaUnlocked ? group.accentText : 'text-[#737b8e]'
                          }`}
                        >
                          {group.title}
                        </span>
                      </div>
                      <span className="text-[#9fa6b8] shrink-0">
                        <PixelChevronIcon dir={isOpen ? 'down' : 'right'} size={10} />
                      </span>
                    </button>

                    {isOpen && (
                      <div className="p-1.5 pt-1 border-t border-[#1e2433] grid grid-cols-3 gap-1.5">
                        {group.tools.map((toolId) => {
                          const t = getEditorToolMeta().get(toolId);
                          if (!t) return null;
                          const selected =
                            areaUnlocked && !editorEraseMode && activeEditorTool === t.tool;
                          return (
                            <button
                              key={t.tool}
                              type="button"
                              aria-disabled={!areaUnlocked}
                              title={
                                areaUnlocked
                                  ? t.label
                                  : tx(`${t.label} (Bloqueado: libere ${group.title})`, `${t.label} (Locked: unlock ${group.title})`)
                              }
                              onClick={() => {
                                if (!areaUnlocked) {
                                  soundEngine.playLockedRattle();
                                  return;
                                }
                                setEditorEraseMode(false);
                                setActiveEditorTool(t.tool);
                              }}
                              className={`relative aspect-square p-1 border-2 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                                !areaUnlocked
                                  ? 'bg-[#12151d] border-[#232836] text-[#5e6678] opacity-55 cursor-not-allowed'
                                  : selected
                                    ? 'bg-[#381d14] border-[#ffaa5e] text-white cursor-pointer'
                                    : 'bg-[#181c26] border-[#2c3345] text-[#b8b2a2] hover:border-[#556182] hover:text-white cursor-pointer'
                              }`}
                            >
                              {!areaUnlocked && (
                                <span className="absolute top-1 right-1 text-[#9fa6b8]">
                                  <PixelLockIcon size={9} />
                                </span>
                              )}
                              <div className={!areaUnlocked ? 'grayscale opacity-50' : ''}>
                                <EditorSpritePreview
                                  tool={t.tool}
                                  zombieKind={
                                    t.tool === 'zombie_unit' ? selectedEditorZombieKind : undefined
                                  }
                                  weaponId={
                                    t.tool === 'weapon_drop'
                                      ? selectedEditorWeaponId
                                      : t.tool === 'chest' && editorChestMode === 'specific'
                                        ? editorChestWeaponId
                                        : undefined
                                  }
                                  chestMode={t.tool === 'chest' ? editorChestMode : undefined}
                                />
                              </div>
                              <span className="font-pixel-ui text-[8px] leading-none truncate w-full text-center">
                                {t.shortLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {getEditorDlcGroups().filter(
                (group) => group.id !== 'dlc_exclusive' || editorAllItemsCheat
              ).map((group) => {
                const groupUnlocked =
                  group.id === 'dlc1_act1' ? dlc1Act1EditorUnlocked : editorAllItemsCheat;
                const isOpen = editorExpandedDlcGroups[group.id];
                return (
                  <div
                    key={group.id}
                    className={`bg-[#0e1118] border ${
                      groupUnlocked ? group.accentBorder : 'border-[#252a38]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setEditorExpandedDlcGroups((prev) => ({
                          ...prev,
                          [group.id]: !prev[group.id],
                        }))
                      }
                      className="w-full px-2 py-1.5 flex items-center justify-between gap-1.5 cursor-pointer hover:bg-[#171c28] text-left"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {!groupUnlocked && (
                          <span className="text-[#858d9e] shrink-0">
                            <PixelLockIcon size={11} />
                          </span>
                        )}
                        <span
                          className={`font-pixel-ui text-[8.5px] truncate ${
                            groupUnlocked ? group.accentText : 'text-[#737b8e]'
                          }`}
                        >
                          {group.title}
                        </span>
                      </div>
                      <span className="text-[#9fa6b8] shrink-0">
                        <PixelChevronIcon dir={isOpen ? 'down' : 'right'} size={10} />
                      </span>
                    </button>

                    {isOpen && (
                      <div className="p-1.5 pt-1 border-t border-[#1e2433] grid grid-cols-3 gap-1.5">
                        {group.tools.map((toolId) => {
                          const t = getEditorToolMeta().get(toolId);
                          if (!t) return null;
                          const selected =
                            groupUnlocked && !editorEraseMode && activeEditorTool === t.tool;
                          return (
                            <button
                              key={t.tool}
                              type="button"
                              aria-disabled={!groupUnlocked}
                              title={
                                groupUnlocked
                                  ? t.label
                                  : tx(`${t.label} (Jogue a DLC 1 para liberar)`, `${t.label} (Play DLC 1 to unlock)`)
                              }
                              onClick={() => {
                                if (!groupUnlocked) {
                                  soundEngine.playLockedRattle();
                                  return;
                                }
                                setEditorEraseMode(false);
                                setActiveEditorTool(t.tool);
                              }}
                              className={`relative aspect-square p-1 border-2 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                                !groupUnlocked
                                  ? 'bg-[#12151d] border-[#232836] text-[#5e6678] opacity-55 cursor-not-allowed'
                                  : selected
                                    ? 'bg-[#381d14] border-[#ffaa5e] text-white cursor-pointer'
                                    : 'bg-[#181c26] border-[#2c3345] text-[#b8b2a2] hover:border-[#556182] hover:text-white cursor-pointer'
                              }`}
                            >
                              {!groupUnlocked && (
                                <span className="absolute top-1 right-1 text-[#9fa6b8]">
                                  <PixelLockIcon size={9} />
                                </span>
                              )}
                              <div className={!groupUnlocked ? 'grayscale opacity-50' : ''}>
                                <EditorSpritePreview tool={t.tool} />
                              </div>
                              <span className="font-pixel-ui text-[8px] leading-none truncate w-full text-center">
                                {t.shortLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {(activeEditorTool === 'zombie_spawn' || activeEditorTool === 'grave_spawn') && (
              <div className="bg-[#0e1118] border border-[#3a262c] p-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-pixel-ui text-[8px] text-[#ff9b8e]">
                    {activeEditorTool === 'grave_spawn' ? tx('ZUMBIS NA COVA', 'GRAVE ZOMBIES') : tx('ZUMBIS NO SPAWN', 'SPAWN ZOMBIES')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedEditorSpawnKinds([])}
                    className={`px-1.5 py-0.5 border font-pixel-ui text-[8px] cursor-pointer ${
                      selectedEditorSpawnKinds.length === 0
                        ? 'bg-[#381d14] border-[#ffaa5e] text-[#ffcf70]'
                        : 'bg-[#181c26] border-[#2c3345] text-[#858d9e] hover:text-white'
                    }`}
                  >
                    {tx('TODOS', 'ALL')}
                  </button>
                </div>
                <div className="flex flex-col gap-1">
                  {implementedBuildZombies.map((def) => {
                    const active = selectedEditorSpawnKinds.includes(def.id);
                    return (
                      <button
                        key={def.id}
                        type="button"
                        onClick={() =>
                          setSelectedEditorSpawnKinds((prev) =>
                            prev.includes(def.id)
                              ? prev.filter((k) => k !== def.id)
                              : [...prev, def.id]
                          )
                        }
                        className={`px-1.5 py-1 border flex items-center justify-between gap-1.5 cursor-pointer text-left ${
                          active
                            ? 'bg-[#381d14] border-[#ffaa5e] text-white'
                            : 'bg-[#151923] border-[#262c3d] text-[#b8b2a2] hover:border-[#556182] hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div className="w-5 h-5 shrink-0 flex items-center justify-center">
                            <EditorSpritePreview tool="zombie_unit" zombieKind={def.id} />
                          </div>
                          <span className="font-pixel-ui text-[8px] truncate">{def.name}</span>
                        </div>
                        <span className="font-pixel-ui text-[7px] text-[#858d9e] shrink-0">
                          {def.availableFromLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeEditorTool === 'zombie_unit' && (
              <div className="bg-[#0e1118] border border-[#3a262c] p-2 flex flex-col gap-1.5">
                <span className="font-pixel-ui text-[8px] text-[#ffcf70]">{tx('ZUMBI', 'ZOMBIE')}</span>
                <div className="flex flex-col gap-1">
                  {implementedBuildZombies.map((def) => {
                    const active = selectedEditorZombieKind === def.id;
                    return (
                      <button
                        key={def.id}
                        type="button"
                        onClick={() => setSelectedEditorZombieKind(def.id)}
                        className={`px-1.5 py-1 border flex items-center justify-between gap-1.5 cursor-pointer text-left ${
                          active
                            ? 'bg-[#381d14] border-[#ffaa5e] text-white'
                            : 'bg-[#151923] border-[#262c3d] text-[#b8b2a2] hover:border-[#556182] hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div className="w-5 h-5 shrink-0 flex items-center justify-center">
                            <EditorSpritePreview tool="zombie_unit" zombieKind={def.id} />
                          </div>
                          <span className="font-pixel-ui text-[8px] truncate">{def.name}</span>
                        </div>
                        <span className="font-pixel-ui text-[7px] text-[#858d9e] shrink-0">
                          {def.hp ?? '—'}HP
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeEditorTool === 'weapon_drop' && (
              <div className="bg-[#0e1118] border border-[#3a2e22] p-2 flex flex-col gap-1.5">
                <span className="font-pixel-ui text-[8px] text-[#ffcf70]">{tx('ARMA (CHÃO)', 'WEAPON (GROUND)')}</span>
                <div className="flex flex-col gap-1">
                  {implementedBuildWeapons.map((def) => {
                    const active = selectedEditorWeaponId === def.id;
                    return (
                      <button
                        key={def.id}
                        type="button"
                        onClick={() => setSelectedEditorWeaponId(def.id)}
                        className={`px-1.5 py-1 border flex items-center justify-between gap-1.5 cursor-pointer text-left ${
                          active
                            ? 'bg-[#381d14] border-[#ffaa5e] text-white'
                            : 'bg-[#151923] border-[#262c3d] text-[#b8b2a2] hover:border-[#556182] hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div className="w-6 h-5 shrink-0 flex items-center justify-center">
                            <WeaponIconPreview weaponId={def.id} size={24} />
                          </div>
                          <span className="font-pixel-ui text-[8px] truncate">{def.name}</span>
                        </div>
                        <span className="font-pixel-ui text-[7px] text-[#858d9e] shrink-0">
                          {def.damage}D
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeEditorTool === 'chest' && (
              <div className="bg-[#0e1118] border border-[#594126] p-2 flex flex-col gap-1.5">
                <span className="font-pixel-ui text-[8px] text-[#ffcf70]">{tx('CONTEÚDO DO BAÚ', 'CHEST CONTENTS')}</span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'empty', label: tx('VAZIO', 'EMPTY') },
                      { id: 'random', label: tx('ALEAT.', 'RANDOM') },
                      { id: 'specific', label: tx('ARMA', 'WEAPON') },
                    ] as const
                  ).map((modeOpt) => {
                    const active = editorChestMode === modeOpt.id;
                    return (
                      <button
                        key={modeOpt.id}
                        type="button"
                        onClick={() => setEditorChestMode(modeOpt.id)}
                        className={`px-1 py-1 border font-pixel-ui text-[7.5px] cursor-pointer text-center ${
                          active
                            ? 'bg-[#381d14] border-[#ffaa5e] text-[#ffcf70]'
                            : 'bg-[#151923] border-[#262c3d] text-[#858d9e] hover:text-white'
                        }`}
                      >
                        {modeOpt.label}
                      </button>
                    );
                  })}
                </div>
                {editorChestMode === 'specific' && (
                  <div className="flex flex-col gap-1">
                    {chestBuildWeapons.map((def) => {
                      const active = editorChestWeaponId === def.id;
                      return (
                        <button
                          key={def.id}
                          type="button"
                          onClick={() => setEditorChestWeaponId(def.id)}
                          className={`px-1.5 py-1 border flex items-center justify-between gap-1.5 cursor-pointer text-left ${
                            active
                              ? 'bg-[#381d14] border-[#ffaa5e] text-white'
                              : 'bg-[#151923] border-[#262c3d] text-[#b8b2a2] hover:border-[#556182] hover:text-white'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <div className="w-6 h-5 shrink-0 flex items-center justify-center">
                              <WeaponIconPreview weaponId={def.id} size={24} />
                            </div>
                            <span className="font-pixel-ui text-[8px] truncate">{def.name}</span>
                          </div>
                          <span className="font-pixel-ui text-[7px] text-[#858d9e] shrink-0">
                            {def.damage}D
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
          </div>
        </aside>
      )}

      {/* Canvas Area */}
      <div className="relative flex-1 h-full overflow-hidden flex items-center justify-center bg-[#030406]">
        <canvas
          ref={canvasRef}
          width={ARENA_WIDTH}
          height={ARENA_HEIGHT}
          onPointerDown={(e) => {
            updatePointerPos(e.clientX, e.clientY, e.pointerId, e.shiftKey);
            if (isEditor) {
              handleCanvasMouseDown(e);
            } else if (e.pointerType === 'touch' && engineRef.current) {
              if (isPlaying || mobileArenaPreviewOpen) {
                if (canvasTouchPointerIdRef.current === null) {
                  canvasTouchPointerIdRef.current = e.pointerId;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {}
                }
                engineRef.current.isTouchMode = true;
                engineRef.current.touchAimActive = false;
                if (mobileControlsCfg.tapAnywhereShoot) {
                  engineRef.current.mouseDown = true;
                }
              }
            } else if (e.pointerType !== 'touch' && !isMobile && engineRef.current) {
              if (e.button === 2) {
                engineRef.current.rightMouseDown = true;
              } else if (e.button === 0) {
                engineRef.current.mouseDown = true;
              }
            }
          }}
          onPointerEnter={(e) => {
            if (e.pointerType !== 'touch') {
              updatePointerPos(e.clientX, e.clientY, e.pointerId, e.shiftKey);
            }
          }}
          onPointerMove={(e) => {
            if (e.pointerType === 'touch') {
              if (isEditor || canvasTouchPointerIdRef.current === e.pointerId) {
                updatePointerPos(e.clientX, e.clientY, e.pointerId);
              }
            } else {
              updatePointerPos(e.clientX, e.clientY, e.pointerId, e.shiftKey);
            }
          }}
          onPointerLeave={() => {
            lastShiftMouseRef.current = null;
            if (engineRef.current) {
              engineRef.current.editorPointerOver = false;
            }
          }}
          onPointerUp={(e) => {
            handleCanvasMouseUp(e);
            if (e.pointerType === 'touch' && engineRef.current) {
              if (canvasTouchPointerIdRef.current === e.pointerId) {
                canvasTouchPointerIdRef.current = null;
                engineRef.current.touchAimActive = false;
                if (mobileControlsCfg.tapAnywhereShoot) {
                  engineRef.current.mouseDown = false;
                }
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {}
              }
            } else if (e.pointerType !== 'touch' && !isMobile && engineRef.current) {
              if (e.button === 2) {
                engineRef.current.rightMouseDown = false;
              } else if (e.button === 0) {
                engineRef.current.mouseDown = false;
              } else {
                engineRef.current.mouseDown = false;
                engineRef.current.rightMouseDown = false;
              }
            }
          }}
          onPointerCancel={(e) => {
            handleCanvasMouseUp(e);
            if (e.pointerType === 'touch' && canvasTouchPointerIdRef.current === e.pointerId) {
              canvasTouchPointerIdRef.current = null;
            }
            if (engineRef.current) {
              engineRef.current.touchAimActive = false;
              engineRef.current.mouseDown = false;
              engineRef.current.rightMouseDown = false;
              engineRef.current.editorPointerOver = false;
            }
          }}
          onMouseLeave={() => {
            handleCanvasMouseUp();
            if (engineRef.current) {
              engineRef.current.editorPointerOver = false;
              if (!isMobile) {
                engineRef.current.mouseDown = false;
                engineRef.current.rightMouseDown = false;
              }
            }
          }}
          onContextMenu={(e) => e.preventDefault()}
          className={`pixel-canvas block w-full h-full object-contain touch-none ${
            isPlaying && !isMobile && hud.localMouseAimActive
              ? 'cursor-none'
              : isEditor
                ? activeEditorTool === 'select'
                  ? 'cursor-grab'
                  : 'cursor-none'
                : 'cursor-default'
          }`}
        />

        {/* Expanded Battle Arena Quadrant Directional Navigation (Editor Mode) */}
        {isEditor &&
          hud.editorIsExpandedWorld &&
          !showSandboxModal &&
          !showSavedArenas &&
          !setupModalMode &&
          !showSettings &&
          !mobileEditorDrawerOpen &&
          !lanModalOpen &&
          !lanBrowserNoticeOpen &&
          !soloBattleModalOpen &&
          (() => {
            const activeQ = hud.editorCameraQuadrant ?? 0;
            const qCol = activeQ % 2;
            const qRow = Math.floor(activeQ / 2);
            const battlePlayerCount = Math.max(2, Math.min(4, 1 + (sandboxRules.battleBotCount ?? 3)));
            const btnBase =
              'pointer-events-auto comic-btn bg-[#141722]/95 hover:bg-[#24293b] text-[#ffd466] hover:text-white font-pixel-ui text-[9px] flex items-center justify-center gap-1 cursor-pointer select-none';
            const northTopStyle = isMobile
              ? {
                  top: `calc(${mobileTopSafe} + ${Math.round(
                    (editorToolbarOpen ? 108 : 48) * effectiveUiScale
                  )}px)`,
                }
              : {
                  top: `${Math.round((editorToolbarOpen ? 88 : 12) * effectiveUiScale)}px`,
                };
            return (
              <div className="pointer-events-none absolute inset-0 z-[5]">
                {qRow === 1 && (
                  <button
                    type="button"
                    title={tx('Mover câmera para o quadrante superior', 'Move camera to upper quadrant')}
                    aria-label={tx('Mover câmera para cima', 'Move camera up')}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      engineRef.current?.moveEditorQuadrant(0, -1);
                    }}
                    style={northTopStyle}
                    className={`absolute left-1/2 -translate-x-1/2 ${
                      isMobile ? 'min-w-[44px] min-h-[40px] px-3' : 'px-3 py-1.5'
                    } ${btnBase}`}
                  >
                    <PixelChevronIcon dir="up" size={13} />
                    <span>{tx('NORTE', 'NORTH')}</span>
                  </button>
                )}

                {qRow === 0 && (
                  <button
                    type="button"
                    title={tx('Mover câmera para o quadrante inferior', 'Move camera to lower quadrant')}
                    aria-label={tx('Mover câmera para baixo', 'Move camera down')}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      engineRef.current?.moveEditorQuadrant(0, 1);
                    }}
                    style={isMobile ? { bottom: mobileBottomSafe } : undefined}
                    className={`absolute left-1/2 -translate-x-1/2 ${
                      isMobile ? 'min-w-[44px] min-h-[40px] px-3' : 'bottom-3 px-3 py-1.5'
                    } ${btnBase}`}
                  >
                    <PixelChevronIcon dir="down" size={13} />
                    <span>{tx('SUL', 'SOUTH')}</span>
                  </button>
                )}

                {qCol === 1 && (
                  <button
                    type="button"
                    title={tx('Mover câmera para o quadrante esquerdo', 'Move camera to left quadrant')}
                    aria-label={tx('Mover câmera para esquerda', 'Move camera left')}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      engineRef.current?.moveEditorQuadrant(-1, 0);
                    }}
                    style={isMobile ? { left: mobileLeftSafe, top: '34%' } : undefined}
                    className={`absolute ${
                      isMobile
                        ? 'min-w-[44px] min-h-[44px] px-2.5 flex-col py-1.5'
                        : 'left-3 top-1/2 -translate-y-1/2 px-2.5 py-2 flex-col'
                    } ${btnBase}`}
                  >
                    <PixelChevronIcon dir="left" size={13} />
                    <span>{tx('OESTE', 'WEST')}</span>
                  </button>
                )}

                {qCol === 0 && (
                  <button
                    type="button"
                    title={tx('Mover câmera para o quadrante direito', 'Move camera to right quadrant')}
                    aria-label={tx('Mover câmera para direita', 'Move camera right')}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      engineRef.current?.moveEditorQuadrant(1, 0);
                    }}
                    style={isMobile ? { right: mobileRightSafe, top: '34%' } : undefined}
                    className={`absolute ${
                      isMobile
                        ? 'min-w-[44px] min-h-[44px] px-2.5 flex-col py-1.5'
                        : 'right-3 top-1/2 -translate-y-1/2 px-2.5 py-2 flex-col'
                    } ${btnBase}`}
                  >
                    <PixelChevronIcon dir="right" size={13} />
                    <span>{tx('LESTE', 'EAST')}</span>
                  </button>
                )}

                {/* Compact 2x2 Quadrant Selector */}
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  style={isMobile ? { bottom: mobileBottomSafe, right: mobileRightSafe } : undefined}
                  className="pointer-events-auto absolute bottom-3 right-3 bg-[#10131c]/92 border-2 border-[#3a435c] p-1.5 flex flex-col gap-1 shadow-xl"
                >
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <span className="font-pixel-ui text-[7.5px] text-[#9fa6b8]">ARENA 4X</span>
                    <span className="font-pixel-ui text-[7.5px] text-[#ffcf70]">Q{activeQ + 1}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {([0, 1, 2, 3] as const).map((qIdx) => {
                      const selected = activeQ === qIdx;
                      const hasFighter = qIdx < battlePlayerCount;
                      return (
                        <button
                          key={qIdx}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            engineRef.current?.setEditorQuadrant(qIdx);
                          }}
                          title={`${tx(`Ir para quadrante ${qIdx + 1}`, `Go to quadrant ${qIdx + 1}`)}${hasFighter ? ` (P${qIdx + 1})` : ''}`}
                          className={`${
                            isMobile ? 'w-[34px] h-[28px]' : 'w-[30px] h-[24px]'
                          } border font-pixel-ui text-[8px] cursor-pointer flex items-center justify-center ${
                            selected
                              ? 'bg-[#d9531e] border-[#ffcf70] text-white'
                              : hasFighter
                                ? 'bg-[#1a2232] border-[#4e5f8a] text-[#ded6c3] hover:text-white'
                                : 'bg-[#121620] border-[#293042] text-[#757d91] hover:text-white'
                          }`}
                        >
                          {hasFighter ? `P${qIdx + 1}` : `Q${qIdx + 1}`}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const next = !editorPadPanModeRef.current;
                      editorPadPanModeRef.current = next;
                      setEditorPadPanMode(next);
                    }}
                    title={tx(
                      'Alternar modo mover câmera (R3 no controle, scroll/2 dedos, 2 cliques ou SHIFT + mouse)',
                      'Toggle camera pan mode (R3 on gamepad, scroll/2 fingers, double-click, or SHIFT + mouse)'
                    )}
                    className={`mt-0.5 px-1 py-0.5 border font-pixel-ui text-[7px] cursor-pointer flex items-center justify-center gap-1 ${
                      editorPadPanMode
                        ? 'bg-[#381d14] border-[#ffcf70] text-[#ffcf70]'
                        : 'bg-[#121620] border-[#293042] text-[#9fa6b8] hover:text-white'
                    }`}
                  >
                    <span>{editorPadPanMode ? tx('MOVER: ON', 'PAN: ON') : tx('R3 / 2X MOVER', 'R3 / 2X PAN')}</span>
                  </button>
                </div>
              </div>
            );
          })()}

        {/* World Map Level Selector (Fade in / out transition from Title) */}
        {levelMapAnim.rendered && (
            <div
              className={`pointer-events-auto absolute inset-0 z-50 ${
                levelMapAnim.closing ? 'comic-fade-out' : 'comic-fade-in'
              }`}
            >
              <DirectArenaLevelSelector
                matchSetup={matchSetup}
                progressRev={campaignProgressRev}
                isMobile={isMobile}
                language={settings.language}
                onSelectStage={(areaId, stageNum) => {
                  if (lanPickingMode === 'world_map') {
                    const nextMap = buildDefaultCampaignMapSelection(areaId, stageNum);
                    lanHostRef.current?.updateHostLobbyConfig({
                      map: nextMap,
                      durationMinutes: areaId === 'heart_3' ? 6 : 3,
                    });
                    setLanPickingMode('none');
                    setLanModalOpen(true);
                    setLanTab('host');
                  } else {
                    handleSelectStageForSetup(areaId, stageNum);
                  }
                }}
                onSelectDlc={
                  lanPickingMode === 'world_map'
                    ? undefined
                    : (areaId, dlcId) => handleSelectDlcForSetup(areaId, dlcId)
                }
                onBack={() => {
                  if (lanPickingMode === 'world_map') {
                    setLanPickingMode('none');
                  } else {
                    setSetupModalMode(null);
                  }
                }}
              />
            </div>
          )}

        {/* Scaled UI & HUD Layer */}
        <div
          style={{
            width: `${100 / effectiveUiScale}%`,
            height: `${100 / effectiveUiScale}%`,
            transform: `scale(${effectiveUiScale})`,
            transformOrigin: 'top left',
          }}
          className="pointer-events-none absolute top-0 left-0 z-20"
        >
        {/* Desktop Collapsed Editor Sidebar Restore Button */}
        {isEditor && !isMobile && !desktopEditorSidebarOpen && (
          <button
            type="button"
            onClick={() => setDesktopEditorSidebarOpen(true)}
            title={tx('Mostrar menu lateral', 'Show sidebar')}
            aria-label={tx('Mostrar menu lateral', 'Show sidebar')}
            className="pointer-events-auto comic-btn absolute top-3 left-3 z-30 px-2.5 py-2 bg-[#141722]/95 text-[#ffd466] hover:text-white font-pixel-ui text-[10px] flex items-center gap-1.5 cursor-pointer"
          >
            <PixelChevronIcon dir="right" size={11} />
            <span>MENU</span>
          </button>
        )}

        {/* Mobile Collapsible Editor Icon Palette Drawer */}
        {isEditor && isMobile && (
          <>
            {!mobileEditorDrawerOpen && (
              <button
                type="button"
                onClick={() => setMobileEditorDrawerOpen(true)}
                aria-label={tx('Abrir paleta de elementos', 'Open elements palette')}
                style={{ left: mobileLeftSafe }}
                className="pointer-events-auto comic-btn absolute top-1/2 -translate-y-1/2 z-30 min-w-[46px] min-h-[56px] p-1.5 bg-[#141722]/95 text-[#ffd466] flex flex-col items-center justify-center gap-1 cursor-pointer"
              >
                {editorEraseMode ? (
                  <PixelTrashIcon size={18} />
                ) : activeEditorTool === 'select' ? (
                  <PixelMoveIcon size={18} />
                ) : (
                  <div className="w-7 h-7 flex items-center justify-center">
                    <EditorSpritePreview
                      tool={activeEditorTool}
                      zombieKind={activeEditorTool === 'zombie_unit' ? selectedEditorZombieKind : undefined}
                      weaponId={
                        activeEditorTool === 'weapon_drop'
                          ? selectedEditorWeaponId
                          : activeEditorTool === 'chest' && editorChestMode === 'specific'
                            ? editorChestWeaponId
                            : undefined
                      }
                      chestMode={activeEditorTool === 'chest' ? editorChestMode : undefined}
                    />
                  </div>
                )}
                <span className="font-pixel-ui text-[8px] leading-none">{tx('ITENS', 'ITEMS')}</span>
              </button>
            )}

            {mobileDrawerAnim.rendered && (
              <div
                onClick={() => setMobileEditorDrawerOpen(false)}
                className={`pointer-events-auto absolute inset-0 bg-black/45 z-35 flex ${
                  mobileDrawerAnim.closing ? 'comic-backdrop-out' : 'comic-backdrop-in'
                }`}
              >
                <aside
                  onClick={(e) => e.stopPropagation()}
                  className={`comic-scope comic-halftone-dark ${
                    mobileDrawerAnim.closing ? 'comic-drawer-out' : 'comic-drawer-in'
                  } w-[236px] max-w-[78%] h-full bg-[#141722]/98 border-r-[3px] border-[#050608] flex flex-col overflow-y-auto p-2 gap-2 shadow-[6px_0_0_#050608]`}
                >
                  <div className="flex items-center justify-between gap-1 border-b border-[#262c3d] pb-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileEditorDrawerOpen(false);
                        setShowSandboxModal(false);
                        setShowSavedArenas(false);
                        setEditorError(null);
                        engineRef.current?.returnToTitle();
                      }}
                      className="min-h-[44px] px-3 bg-[#1b202e] border border-[#32384b] font-pixel-ui text-[10px] text-[#ded6c3] cursor-pointer"
                    >
                      {tx('SAIR', 'EXIT')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPresets(loadArenaPresets());
                        setShowSavedArenas(true);
                      }}
                      className="min-h-[44px] px-2.5 bg-[#202638] border border-[#4e5f8a] text-[#ffcf70] flex items-center gap-1.5 font-pixel-ui text-[10px] cursor-pointer"
                    >
                      <PixelFolderIcon size={14} />
                      <span>({presets.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileEditorDrawerOpen(false)}
                      aria-label={tx('Fechar paleta', 'Close palette')}
                      className="min-w-[44px] min-h-[44px] bg-[#26181c] border border-[#572e35] text-[#f08585] font-pixel-display text-[11px] cursor-pointer"
                    >
                      X
                    </button>
                  </div>

                  {/* Game Mode Switch */}
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => updateSandboxRules((prev) => ({ ...prev, gameMode: 'survival' }))}
                      className={`min-h-[38px] px-1 font-pixel-ui text-[8.5px] border cursor-pointer ${
                        (sandboxRules.gameMode ?? 'survival') === 'survival'
                          ? 'bg-[#1b3556] border-[#6ea8f0] text-white'
                          : 'bg-[#151923] border-[#2c3345] text-[#9fa6b8]'
                      }`}
                    >
                      {tx('SOBREV.', 'SURVIVAL')}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSandboxRules((prev) => ({ ...prev, gameMode: 'battle' }))}
                      className={`min-h-[38px] px-1 font-pixel-ui text-[8.5px] border cursor-pointer ${
                        sandboxRules.gameMode === 'battle'
                          ? 'bg-[#6b1d1d] border-[#ff6b6b] text-white'
                          : 'bg-[#151923] border-[#2c3345] text-[#9fa6b8]'
                      }`}
                    >
                      {tx('BATALHA', 'BATTLE')}
                    </button>
                  </div>

                  {/* Biome + Light + Base */}
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'forest', label: tx('FLOR.', 'FOREST') },
                        { id: 'graveyard', label: tx('CEMIT.', 'GRAVEY.') },
                        { id: 'city', label: tx('CIDADE', 'CITY') },
                      ] as Array<{ id: EditorScenario; label: string }>
                    ).map((sc) => {
                      const active = hud.editorScenario === sc.id;
                      const unlocked =
                        editorAllItemsCheat ||
                        isAreaUnlocked(getScenarioAreaId(sc.id), editorStageProgress);
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => {
                            if (!unlocked) {
                              soundEngine.playLockedRattle();
                              return;
                            }
                            engineRef.current?.setEditorScenario(sc.id, false);
                            if (engineRef.current) {
                              setSandboxRules(engineRef.current.getEditorSandboxRules());
                            }
                          }}
                          className={`min-h-[40px] px-1 font-pixel-ui text-[9px] border flex items-center justify-center gap-1 ${
                            !unlocked
                              ? 'bg-[#11141c] border-[#242938] text-[#5c6375] opacity-65 cursor-not-allowed'
                              : active
                                ? sc.id === 'graveyard'
                                  ? 'bg-[#2c192b] border-[#d478ff] text-white cursor-pointer'
                                  : sc.id === 'city'
                                    ? 'bg-[#192838] border-[#66b8ff] text-white cursor-pointer'
                                    : 'bg-[#1a2e21] border-[#86d49c] text-white cursor-pointer'
                                : 'bg-[#151923] border-[#2c3345] text-[#9fa6b8] cursor-pointer'
                          }`}
                        >
                          {!unlocked && <PixelLockIcon size={9} />}
                          <span className="truncate">{sc.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const seed = editorSeedInput || generateRandomSeed();
                      setEditorSeedInput(seed);
                      engineRef.current?.generateProceduralEditorMap(seed);
                    }}
                    className="min-h-[40px] w-full bg-[#1b2b22] border border-[#2b4737] text-[#86d49c] font-pixel-ui text-[9px] cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <PixelDiceIcon size={13} />
                    <span>{tx('APLICAR BASE', 'APPLY BASE')}</span>
                  </button>

                  {/* Collapsible Area-Grouped Mobile Icon Palette (starts closed) */}
                  <div className="flex flex-col gap-1.5">
                    {getEditorAreaGroups().map((group) => {
                      const areaUnlocked =
                        editorAllItemsCheat || isAreaUnlocked(group.areaId, editorStageProgress);
                      const isOpen = editorExpandedAreas[group.areaId];
                      return (
                        <div
                          key={group.areaId}
                          className={`bg-[#0e1118] border ${
                            areaUnlocked ? group.accentBorder : 'border-[#252a38]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setEditorExpandedAreas((prev) => ({
                                ...prev,
                                [group.areaId]: !prev[group.areaId],
                              }))
                            }
                            className="w-full min-h-[38px] px-2 py-1.5 flex items-center justify-between gap-1.5 cursor-pointer text-left"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              {!areaUnlocked && (
                                <span className="text-[#858d9e] shrink-0">
                                  <PixelLockIcon size={11} />
                                </span>
                              )}
                              <span
                                className={`font-pixel-ui text-[9px] truncate ${
                                  areaUnlocked ? group.accentText : 'text-[#737b8e]'
                                }`}
                              >
                                {group.title}
                              </span>
                            </div>
                            <span className="text-[#9fa6b8] shrink-0">
                              <PixelChevronIcon dir={isOpen ? 'down' : 'right'} size={10} />
                            </span>
                          </button>

                          {isOpen && (
                            <div className="p-1.5 pt-1 border-t border-[#1e2433] grid grid-cols-3 gap-1.5">
                              {group.tools.map((toolId) => {
                                const t = getEditorToolMeta().get(toolId);
                                if (!t) return null;
                                const selected =
                                  areaUnlocked && !editorEraseMode && activeEditorTool === t.tool;
                                const needsSubPicker =
                                  t.tool === 'zombie_spawn' ||
                                  t.tool === 'grave_spawn' ||
                                  t.tool === 'zombie_unit' ||
                                  t.tool === 'weapon_drop' ||
                                  t.tool === 'chest';
                                return (
                                  <button
                                    key={t.tool}
                                    type="button"
                                    aria-disabled={!areaUnlocked}
                                    title={
                                      areaUnlocked
                                        ? t.label
                                        : tx(`${t.label} (Bloqueado: libere ${group.title})`, `${t.label} (Locked: unlock ${group.title})`)
                                    }
                                    onClick={() => {
                                      if (!areaUnlocked) {
                                        soundEngine.playLockedRattle();
                                        return;
                                      }
                                      setEditorEraseMode(false);
                                      setActiveEditorTool(t.tool);
                                      if (!needsSubPicker) {
                                        setMobileEditorDrawerOpen(false);
                                      }
                                    }}
                                    className={`relative min-h-[54px] p-1 border-2 flex flex-col items-center justify-center gap-0.5 ${
                                      !areaUnlocked
                                        ? 'bg-[#12151d] border-[#232836] text-[#5e6678] opacity-55 cursor-not-allowed'
                                        : selected
                                          ? 'bg-[#381d14] border-[#ffaa5e] text-white cursor-pointer'
                                          : 'bg-[#181c26] border-[#2c3345] text-[#b8b2a2] cursor-pointer'
                                    }`}
                                  >
                                    {!areaUnlocked && (
                                      <span className="absolute top-1 right-1 text-[#9fa6b8]">
                                        <PixelLockIcon size={9} />
                                      </span>
                                    )}
                                    <div className={!areaUnlocked ? 'grayscale opacity-50' : ''}>
                                      <EditorSpritePreview
                                        tool={t.tool}
                                        zombieKind={
                                          t.tool === 'zombie_unit'
                                            ? selectedEditorZombieKind
                                            : undefined
                                        }
                                        weaponId={
                                          t.tool === 'weapon_drop'
                                            ? selectedEditorWeaponId
                                            : t.tool === 'chest' && editorChestMode === 'specific'
                                              ? editorChestWeaponId
                                              : undefined
                                        }
                                        chestMode={t.tool === 'chest' ? editorChestMode : undefined}
                                      />
                                    </div>
                                    <span className="font-pixel-ui text-[8px] leading-none truncate w-full text-center">
                                      {t.shortLabel}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {getEditorDlcGroups().filter(
                      (group) => group.id !== 'dlc_exclusive' || editorAllItemsCheat
                    ).map((group) => {
                      const groupUnlocked =
                        group.id === 'dlc1_act1' ? dlc1Act1EditorUnlocked : editorAllItemsCheat;
                      const isOpen = editorExpandedDlcGroups[group.id];
                      return (
                        <div
                          key={group.id}
                          className={`bg-[#0e1118] border ${
                            groupUnlocked ? group.accentBorder : 'border-[#252a38]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setEditorExpandedDlcGroups((prev) => ({
                                ...prev,
                                [group.id]: !prev[group.id],
                              }))
                            }
                            className="w-full min-h-[38px] px-2 py-1.5 flex items-center justify-between gap-1.5 cursor-pointer text-left"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              {!groupUnlocked && (
                                <span className="text-[#858d9e] shrink-0">
                                  <PixelLockIcon size={11} />
                                </span>
                              )}
                              <span
                                className={`font-pixel-ui text-[9px] truncate ${
                                  groupUnlocked ? group.accentText : 'text-[#737b8e]'
                                }`}
                              >
                                {group.title}
                              </span>
                            </div>
                            <span className="text-[#9fa6b8] shrink-0">
                              <PixelChevronIcon dir={isOpen ? 'down' : 'right'} size={10} />
                            </span>
                          </button>

                          {isOpen && (
                            <div className="p-1.5 pt-1 border-t border-[#1e2433] grid grid-cols-3 gap-1.5">
                              {group.tools.map((toolId) => {
                                const t = getEditorToolMeta().get(toolId);
                                if (!t) return null;
                                const selected =
                                  groupUnlocked && !editorEraseMode && activeEditorTool === t.tool;
                                return (
                                  <button
                                    key={t.tool}
                                    type="button"
                                    aria-disabled={!groupUnlocked}
                                    title={
                                      groupUnlocked
                                        ? t.label
                                        : tx(`${t.label} (Jogue a DLC 1 para liberar)`, `${t.label} (Play DLC 1 to unlock)`)
                                    }
                                    onClick={() => {
                                      if (!groupUnlocked) {
                                        soundEngine.playLockedRattle();
                                        return;
                                      }
                                      setEditorEraseMode(false);
                                      setActiveEditorTool(t.tool);
                                      setMobileEditorDrawerOpen(false);
                                    }}
                                    className={`relative min-h-[54px] p-1 border-2 flex flex-col items-center justify-center gap-0.5 ${
                                      !groupUnlocked
                                        ? 'bg-[#12151d] border-[#232836] text-[#5e6678] opacity-55 cursor-not-allowed'
                                        : selected
                                          ? 'bg-[#381d14] border-[#ffaa5e] text-white cursor-pointer'
                                          : 'bg-[#181c26] border-[#2c3345] text-[#b8b2a2] cursor-pointer'
                                    }`}
                                  >
                                    {!groupUnlocked && (
                                      <span className="absolute top-1 right-1 text-[#9fa6b8]">
                                        <PixelLockIcon size={9} />
                                      </span>
                                    )}
                                    <div className={!groupUnlocked ? 'grayscale opacity-50' : ''}>
                                      <EditorSpritePreview tool={t.tool} />
                                    </div>
                                    <span className="font-pixel-ui text-[8px] leading-none truncate w-full text-center">
                                      {t.shortLabel}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Mobile Contextual Sub-pickers */}
                  {(activeEditorTool === 'zombie_spawn' || activeEditorTool === 'grave_spawn') && (
                    <div className="bg-[#0e1118] border border-[#3a262c] p-1.5 flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedEditorSpawnKinds([])}
                        className={`min-h-[36px] px-2 border font-pixel-ui text-[9px] cursor-pointer ${
                          selectedEditorSpawnKinds.length === 0
                            ? 'bg-[#381d14] border-[#ffaa5e] text-[#ffcf70]'
                            : 'bg-[#181c26] border-[#2c3345] text-[#858d9e]'
                        }`}
                      >
                        {tx('TODOS', 'ALL')}
                      </button>
                      <div className="grid grid-cols-3 gap-1">
                        {implementedBuildZombies.map((def) => {
                          const active = selectedEditorSpawnKinds.includes(def.id);
                          return (
                            <button
                              key={def.id}
                              type="button"
                              onClick={() =>
                                setSelectedEditorSpawnKinds((prev) =>
                                  prev.includes(def.id)
                                    ? prev.filter((k) => k !== def.id)
                                    : [...prev, def.id]
                                )
                              }
                              className={`min-h-[44px] p-1 border flex items-center justify-center cursor-pointer ${
                                active
                                  ? 'bg-[#381d14] border-[#ffaa5e]'
                                  : 'bg-[#151923] border-[#262c3d]'
                              }`}
                            >
                              <EditorSpritePreview tool="zombie_unit" zombieKind={def.id} />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {activeEditorTool === 'zombie_unit' && (
                    <div className="bg-[#0e1118] border border-[#3a262c] p-1.5 grid grid-cols-3 gap-1">
                      {implementedBuildZombies.map((def) => (
                        <button
                          key={def.id}
                          type="button"
                          onClick={() => {
                            setSelectedEditorZombieKind(def.id);
                            setMobileEditorDrawerOpen(false);
                          }}
                          className={`min-h-[44px] p-1 border flex items-center justify-center cursor-pointer ${
                            selectedEditorZombieKind === def.id
                              ? 'bg-[#381d14] border-[#ffaa5e]'
                              : 'bg-[#151923] border-[#262c3d]'
                          }`}
                        >
                          <EditorSpritePreview tool="zombie_unit" zombieKind={def.id} />
                        </button>
                      ))}
                    </div>
                  )}

                  {activeEditorTool === 'weapon_drop' && (
                    <div className="bg-[#0e1118] border border-[#3a2e22] p-1.5 grid grid-cols-2 gap-1">
                      {implementedBuildWeapons.map((def) => (
                        <button
                          key={def.id}
                          type="button"
                          onClick={() => {
                            setSelectedEditorWeaponId(def.id);
                            setMobileEditorDrawerOpen(false);
                          }}
                          className={`min-h-[44px] p-1 border flex items-center justify-center cursor-pointer ${
                            selectedEditorWeaponId === def.id
                              ? 'bg-[#381d14] border-[#ffaa5e]'
                              : 'bg-[#151923] border-[#262c3d]'
                          }`}
                        >
                          <WeaponIconPreview weaponId={def.id} size={26} />
                        </button>
                      ))}
                    </div>
                  )}

                  {activeEditorTool === 'chest' && (
                    <div className="bg-[#0e1118] border border-[#594126] p-1.5 flex flex-col gap-1.5">
                      <div className="grid grid-cols-3 gap-1">
                        {(
                          [
                            { id: 'empty', label: tx('VAZIO', 'EMPTY') },
                            { id: 'random', label: tx('ALEAT.', 'RANDOM') },
                            { id: 'specific', label: tx('ARMA', 'WEAPON') },
                          ] as const
                        ).map((modeOpt) => {
                          const active = editorChestMode === modeOpt.id;
                          return (
                            <button
                              key={modeOpt.id}
                              type="button"
                              onClick={() => {
                                setEditorChestMode(modeOpt.id);
                                if (modeOpt.id !== 'specific') {
                                  setMobileEditorDrawerOpen(false);
                                }
                              }}
                              className={`min-h-[36px] px-1 border font-pixel-ui text-[8px] cursor-pointer ${
                                active
                                  ? 'bg-[#381d14] border-[#ffaa5e] text-[#ffcf70]'
                                  : 'bg-[#151923] border-[#262c3d] text-[#858d9e]'
                              }`}
                            >
                              {modeOpt.label}
                            </button>
                          );
                        })}
                      </div>
                      {editorChestMode === 'specific' && (
                        <div className="grid grid-cols-2 gap-1">
                          {chestBuildWeapons.map((def) => (
                            <button
                              key={def.id}
                              type="button"
                              onClick={() => {
                                setEditorChestWeaponId(def.id);
                                setMobileEditorDrawerOpen(false);
                              }}
                              className={`min-h-[44px] p-1 border flex items-center justify-center cursor-pointer ${
                                editorChestWeaponId === def.id
                                  ? 'bg-[#381d14] border-[#ffaa5e]'
                                  : 'bg-[#151923] border-[#262c3d]'
                              }`}
                            >
                              <WeaponIconPreview weaponId={def.id} size={26} />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMobileEditorDrawerOpen(false);
                      setSandboxModalTab('zombies');
                      setShowSandboxModal(true);
                    }}
                    className="min-h-[44px] w-full px-2 bg-[#361c38] border-2 border-[#a85ce6] text-[#f4dcff] font-pixel-display text-[9px] cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <PixelGearIcon size={13} />
                    <span>{tx('REGRAS & HORDAS', 'RULES & HORDES')}</span>
                  </button>
                </aside>
              </div>
            )}
          </>
        )}

        {/* Editor Top Action Bar (Collapsible on Desktop & Mobile + Safe Area Margin on Mobile) */}
        {isEditor && (
          <div
            style={
              isMobile
                ? {
                    top: mobileTopSafe,
                    left: mobileLeftSafe,
                    right: mobileRightSafe,
                  }
                : undefined
            }
            className={`absolute z-30 pointer-events-none flex flex-col items-center gap-1 ${
              isMobile ? '' : 'top-2 left-1/2 -translate-x-1/2 max-w-[96%]'
            }`}
          >
            {editorToolbarOpen ? (
              <div className="pointer-events-auto comic-panel comic-scope comic-halftone-dark bg-[#141722]/96 px-2 py-1 flex items-center gap-1.5 flex-wrap justify-center max-w-full">
                <input
                  type="text"
                  value={presetNameInput}
                  onChange={(e) => setPresetNameInput(e.target.value)}
                  placeholder={tx('Nome...', 'Name...')}
                  maxLength={28}
                  className={`${
                    isMobile ? 'w-[96px] min-h-[44px]' : 'w-[140px]'
                  } px-2 py-1.5 bg-[#0a0c12] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] outline-none focus:border-[#ffcf70]`}
                />

                <button
                  type="button"
                  onClick={handleSavePreset}
                  title={editingPresetId ? tx('Atualizar Arena', 'Update Arena') : tx('Salvar Arena', 'Save Arena')}
                  aria-label={tx('Salvar Arena', 'Save Arena')}
                  className={`${
                    isMobile ? 'min-w-[44px] min-h-[44px] px-2.5' : 'px-2.5 py-1.5'
                  } bg-[#2d3852] border-2 border-[#566994] text-[#fff8e7] hover:bg-[#3a4869] font-pixel-ui text-[10px] cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap`}
                >
                  <PixelSaveIcon size={14} />
                  {!isMobile && <span>{editingPresetId ? tx('ATUALIZAR', 'UPDATE') : tx('SALVAR', 'SAVE')}</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditorEraseMode(false);
                    setActiveEditorTool('select');
                  }}
                  title={tx('Mover', 'Move')}
                  aria-label={tx('Mover', 'Move')}
                  className={`${
                    isMobile ? 'min-w-[44px] min-h-[44px] px-2.5' : 'px-2.5 py-1.5'
                  } border-2 font-pixel-ui text-[10px] cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    !editorEraseMode && activeEditorTool === 'select'
                      ? 'bg-[#381d14] border-[#ffaa5e] text-white'
                      : 'bg-[#181c26] border-[#3c4459] text-[#ded6c3] hover:text-white'
                  }`}
                >
                  <PixelMoveIcon size={14} />
                  {!isMobile && <span>{tx('MOVER', 'MOVE')}</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveEditorTool('select');
                    setEditorEraseMode((prev) => !prev);
                  }}
                  title={tx('Apagar elemento ao tocar', 'Erase element on tap')}
                  aria-label={tx('Apagar elemento', 'Erase element')}
                  className={`${
                    isMobile ? 'min-w-[44px] min-h-[44px] px-2.5' : 'px-2.5 py-1.5'
                  } border-2 font-pixel-ui text-[10px] cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    editorEraseMode
                      ? 'bg-[#5c1c24] border-[#ff6b6b] text-white'
                      : 'bg-[#181c26] border-[#3c4459] text-[#ded6c3] hover:text-white'
                  }`}
                >
                  <PixelTrashIcon size={14} />
                  {!isMobile && <span>{tx('APAGAR', 'ERASE')}</span>}
                </button>

                <button
                  type="button"
                  disabled={!hud.canUndoEditor}
                  onClick={() => engineRef.current?.undoEditor()}
                  title={tx('Desfazer', 'Undo')}
                  aria-label={tx('Desfazer', 'Undo')}
                  className={`${
                    isMobile ? 'min-w-[44px] min-h-[44px] px-2.5' : 'p-1.5'
                  } border-2 flex items-center justify-center ${
                    hud.canUndoEditor
                      ? 'bg-[#181c26] border-[#3c4459] text-[#ded6c3] hover:text-white cursor-pointer'
                      : 'bg-[#10131a] border-[#222633] text-[#454b5c] cursor-not-allowed'
                  }`}
                >
                  <PixelUndoIcon size={14} />
                </button>

                <button
                  type="button"
                  disabled={!hud.canRedoEditor}
                  onClick={() => engineRef.current?.redoEditor()}
                  title={tx('Refazer', 'Redo')}
                  aria-label={tx('Refazer', 'Redo')}
                  className={`${
                    isMobile ? 'min-w-[44px] min-h-[44px] px-2.5' : 'p-1.5'
                  } border-2 flex items-center justify-center ${
                    hud.canRedoEditor
                      ? 'bg-[#181c26] border-[#3c4459] text-[#ded6c3] hover:text-white cursor-pointer'
                      : 'bg-[#10131a] border-[#222633] text-[#454b5c] cursor-not-allowed'
                  }`}
                >
                  <PixelRedoIcon size={14} />
                </button>

                {isMobile && (
                  <button
                    type="button"
                    onClick={() => {
                      setSandboxModalTab(sandboxRules.gameMode === 'battle' ? 'rules' : 'zombies');
                      setShowSandboxModal(true);
                    }}
                    title={sandboxRules.gameMode === 'battle' ? tx('Regras e Bots', 'Rules & Bots') : tx('Regras e Hordas', 'Rules & Hordes')}
                    aria-label={sandboxRules.gameMode === 'battle' ? tx('Regras e Bots', 'Rules & Bots') : tx('Regras e Hordas', 'Rules & Hordes')}
                    className="min-w-[44px] min-h-[44px] px-2.5 bg-[#361c38] border-2 border-[#a85ce6] text-[#f4dcff] flex items-center justify-center cursor-pointer"
                  >
                    <PixelGearIcon size={15} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setEditingPresetId(null);
                    engineRef.current?.clearEditorMap();
                  }}
                  title={tx('Limpar Arena', 'Clear Arena')}
                  aria-label={tx('Limpar Arena', 'Clear Arena')}
                  className={`${
                    isMobile ? 'min-w-[44px] min-h-[44px] px-2.5' : 'px-2 py-1.5'
                  } bg-[#26181c] border-2 border-[#572e35] text-[#f08585] hover:text-white font-pixel-ui text-[9px] cursor-pointer flex items-center justify-center gap-1`}
                >
                  <span>{tx('LIMPAR', 'CLEAR')}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePlayLevelClick}
                  aria-label={tx('Jogar Nível', 'Play Level')}
                  className={`${
                    isMobile ? 'min-w-[48px] min-h-[44px] px-3' : 'px-4 py-1.5'
                  } bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[10px] pixel-btn cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5`}
                >
                  <PixelPlayIcon size={11} />
                  {!isMobile && <span>{tx('JOGAR NÍVEL', 'PLAY LEVEL')}</span>}
                </button>

                <button
                  type="button"
                  onClick={handleOpenEditorMultiplayer}
                  aria-label={tx('Multiplayer Online ou LAN', 'Online or LAN Multiplayer')}
                  title={tx('Criar sala Multiplayer Online ou LAN com esta arena', 'Create Online or LAN Multiplayer room with this arena')}
                  className={`${
                    isMobile ? 'min-w-[44px] min-h-[44px] px-2.5' : 'px-3 py-1.5'
                  } bg-[#1b3556] border-2 border-[#6ea8f0] text-[#fff8e7] hover:bg-[#244670] font-pixel-display text-[9px] cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5`}
                >
                  <span>{isMobile ? 'MP' : 'MULTIPLAYER'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditorToolbarOpen(false)}
                  title={tx('Ocultar barra de ferramentas', 'Hide toolbar')}
                  aria-label={tx('Ocultar barra de ferramentas', 'Hide toolbar')}
                  className={`${
                    isMobile ? 'min-w-[44px] min-h-[44px] px-2.5' : 'p-1.5'
                  } bg-[#181c26] border-2 border-[#3c4459] text-[#9fa6b8] hover:text-white cursor-pointer flex items-center justify-center`}
                >
                  <PixelChevronIcon dir="up" size={12} />
                </button>
              </div>
            ) : (
              <div className="pointer-events-auto flex items-center justify-end w-full">
                <button
                  type="button"
                  onClick={() => setEditorToolbarOpen(true)}
                  title={tx('Mostrar barra de ferramentas', 'Show toolbar')}
                  aria-label={tx('Mostrar barra de ferramentas', 'Show toolbar')}
                  className={`${
                    isMobile ? 'min-h-[42px] px-3' : 'px-3 py-1.5'
                  } bg-[#12151e]/95 border-2 border-[#ffaa5e] text-[#ffcf70] hover:text-white font-pixel-ui text-[10px] cursor-pointer flex items-center gap-1.5 shadow-lg`}
                >
                  <PixelChevronIcon dir="down" size={11} />
                  <span>{tx('BARRA', 'BAR')}</span>
                </button>
              </div>
            )}

            {editorError && (
              <span className="pointer-events-auto font-pixel-ui text-[10px] text-[#ff6b6b] bg-[#12151e]/95 px-2.5 py-1 border border-[#ff6b6b]">
                {editorError}
              </span>
            )}
            {presetNotice && (
              <span className="pointer-events-auto font-pixel-ui text-[10px] text-[#86d49c] bg-[#12151e]/95 px-2.5 py-1 border border-[#2b4737]">
                {presetNotice}
              </span>
            )}
          </div>
        )}

        {/* Top-Left HUD (Icon + Quantity only: Campfire level, Hearts, Embers, Branches, Trunks) */}
        {hud.status !== 'TITLE' &&
          hud.status !== 'EDITOR' &&
          !hideHudForCutscene &&
          !mobileLayoutEditorOpen &&
          !mobileArenaPreviewOpen && (
          <div
            style={isMobile ? { top: mobileTopSafe, left: mobileLeftSafe } : undefined}
            className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1.5 z-20"
          >
            {/* Campfire / Statues Fire Level OR DLC 1 / DLC 2 / DLC 3 Dashboard */}
            {hud.dlc3Hud?.active ? (
              hud.dlc3Hud.endingBlackoutActive ||
              hud.dlc3Hud.phase.startsWith('cutscene_') ? null : (
                <div
                  className={`flex flex-col gap-1.5 bg-[#0e1118]/92 px-2.5 py-1.5 border w-max max-w-[275px] ${
                    hud.dlc3Hud.panicActive
                      ? 'border-[#ff4757] shadow-[0_0_14px_rgba(255,71,87,0.45)]'
                      : hud.dlc3Hud.activeAlarmLabel
                        ? 'border-[#ff9f43]'
                        : 'border-[#3a4258]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-pixel-display text-[8px] text-[#5ce1ff] tracking-wide truncate">
                      {hud.dlc3Hud.segmentTitle.toUpperCase()}
                    </span>
                    <span className="font-pixel-ui text-[8px] text-[#cbd5e1] tabular-nums shrink-0">
                      {Math.round(hud.dlc3Hud.distanceProgress * 100)}%
                    </span>
                  </div>

                  {/* 3-Segment Corridor Progress Bar */}
                  <div className="w-full h-1.5 bg-[#151821] border border-[#2a3040] overflow-hidden relative">
                    <div
                      className="h-full transition-[width] duration-100 bg-[#5ce1ff]"
                      style={{
                        width: `${Math.max(0, Math.min(100, hud.dlc3Hud.distanceProgress * 100))}%`,
                      }}
                    />
                    <div className="absolute top-0 bottom-0 left-[33%] w-[1px] bg-[#4b556b]" />
                    <div className="absolute top-0 bottom-0 left-[69%] w-[1px] bg-[#4b556b]" />
                  </div>

                  {/* Respirador (Tempo / Asma) */}
                  <div className="flex items-center gap-1.5">
                    <span className={hud.dlc3Hud.panicActive ? 'animate-pulse inline-flex' : 'inline-flex'}>
                      <PixelInhalerIcon size={14} />
                    </span>
                    <div className="w-24 h-2 bg-[#151821] border border-[#2a3040] overflow-hidden">
                      <div
                        className={`h-full transition-[width] duration-100 ${
                          hud.dlc3Hud.panicActive
                            ? 'bg-[#ff4757]'
                            : hud.dlc3Hud.breathSeconds <= 18
                              ? 'bg-[#ffcf5c]'
                              : 'bg-[#5ce1ff]'
                        }`}
                        style={{
                          width: `${Math.max(
                            0,
                            Math.min(
                              100,
                              (hud.dlc3Hud.breathSeconds / Math.max(1, hud.dlc3Hud.maxBreathSeconds)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                    <span
                      className={`font-pixel-display text-[8.5px] tabular-nums ${
                        hud.dlc3Hud.panicActive
                          ? 'text-[#ff6b6b] animate-pulse'
                          : 'text-[#a6f0ff]'
                      }`}
                    >
                      {Math.ceil(hud.dlc3Hud.breathSeconds)}S
                    </span>
                  </div>

                  {/* Lanterna Direcional */}
                  <div className="flex items-center gap-1.5">
                    <PixelBatteryIcon size={13} />
                    <div className="w-24 h-2 bg-[#151821] border border-[#2a3040] overflow-hidden">
                      <div
                        className={`h-full transition-[width] duration-100 ${
                          hud.dlc3Hud.battery <= 0
                            ? 'bg-[#8d6b2f]'
                            : hud.dlc3Hud.battery <= 20
                              ? 'bg-[#ffcf5c]'
                              : 'bg-[#7ee8fa]'
                        }`}
                        style={{
                          width: `${Math.max(
                            0,
                            Math.min(
                              100,
                              (hud.dlc3Hud.battery / Math.max(1, hud.dlc3Hud.maxBattery)) * 100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                    <span
                      className={`font-pixel-ui text-[8px] tabular-nums ${
                        hud.dlc3Hud.battery <= 0
                          ? 'text-[#ffcf70]'
                          : 'text-[#a6f0ff]'
                      }`}
                    >
                      {hud.dlc3Hud.battery <= 0 ? tx('FRACA', 'LOW') : `${Math.round(hud.dlc3Hud.battery)}%`}
                    </span>
                  </div>

                  {hud.dlc3Hud.activeAlarmLabel ? (
                    <span className="font-pixel-ui text-[7.5px] text-[#ff9f43] animate-pulse">
                      {hud.dlc3Hud.activeAlarmLabel}
                    </span>
                  ) : null}
                </div>
              )
            ) : hud.dlc2Hud?.active ? (
              hud.dlc2Hud.endingBlackoutActive ||
              hud.dlc2Hud.phase.startsWith('cutscene_') ? null : (
                <div
                  className={`flex flex-col gap-1.5 bg-[#0e1118]/92 px-2.5 py-1.5 border w-max max-w-[270px] ${
                    hud.dlc2Hud.stalledWaitingResources || hud.dlc2Hud.carHp <= 6
                      ? 'border-[#ff5247]'
                      : hud.dlc2Hud.readyToBoard
                        ? 'border-[#86d49c]'
                        : hud.dlc2Hud.gas < hud.dlc2Hud.requiredGas ||
                            hud.dlc2Hud.battery < hud.dlc2Hud.requiredBattery
                          ? 'border-[#e6b84d]'
                          : 'border-[#3a4258]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-pixel-display text-[8.5px] text-[#ffe07d] tracking-wide">
                      IMPALA
                    </span>
                    <span
                      className={`font-pixel-ui text-[8px] tabular-nums ${
                        hud.dlc2Hud.carHp <= 6 ? 'text-[#ff6b6b]' : 'text-[#cbd5e1]'
                      }`}
                    >
                      {tx('CARRO', 'CAR')} {hud.dlc2Hud.carHp}/{hud.dlc2Hud.carMaxHp}
                    </span>
                  </div>

                  {/* Car Hull Bar */}
                  <div className="w-full h-1.5 bg-[#151821] border border-[#2a3040] overflow-hidden">
                    <div
                      className={`h-full transition-[width] duration-100 ${
                        hud.dlc2Hud.carHp <= 6
                          ? 'bg-[#ff5247]'
                          : hud.dlc2Hud.carHp <= 14
                            ? 'bg-[#e6b84d]'
                            : 'bg-[#d9413b]'
                      }`}
                      style={{
                        width: `${Math.max(
                          0,
                          Math.min(100, (hud.dlc2Hud.carHp / Math.max(1, hud.dlc2Hud.carMaxHp)) * 100)
                        )}%`,
                      }}
                    />
                  </div>

                  {/* Gasolina Gauge */}
                  <div className="flex items-center gap-1.5">
                    <PixelGasCanIcon size={13} />
                    <div className="relative w-24 h-2 bg-[#151821] border border-[#2a3040] overflow-hidden">
                      <div
                        className={`h-full transition-[width] duration-100 ${
                          hud.dlc2Hud.gas < hud.dlc2Hud.requiredGas ? 'bg-[#ff7340]' : 'bg-[#ff9f43]'
                        }`}
                        style={{
                          width: `${Math.max(
                            0,
                            Math.min(100, (hud.dlc2Hud.gas / Math.max(1, hud.dlc2Hud.maxGas)) * 100)
                          )}%`,
                        }}
                      />
                      {hud.dlc2Hud.requiredGas > 0 && (
                        <div
                          className="absolute top-0 bottom-0 w-[2px] bg-white/90"
                          style={{
                            left: `${Math.min(99, (hud.dlc2Hud.requiredGas / Math.max(1, hud.dlc2Hud.maxGas)) * 100)}%`,
                          }}
                        />
                      )}
                    </div>
                    <span
                      className={`font-pixel-ui text-[8px] tabular-nums ${
                        hud.dlc2Hud.gas < hud.dlc2Hud.requiredGas ? 'text-[#ff9c66]' : 'text-[#ffd099]'
                      }`}
                    >
                      {Math.round(hud.dlc2Hud.gas)}%
                      {hud.dlc2Hud.requiredGas > 0 ? `/${hud.dlc2Hud.requiredGas}` : ''}
                    </span>
                  </div>

                  {/* Bateria Gauge + Faróis Toggle */}
                  <div className="flex items-center gap-1.5">
                    <PixelBatteryIcon size={13} />
                    <div className="relative w-24 h-2 bg-[#151821] border border-[#2a3040] overflow-hidden">
                      <div
                        className={`h-full transition-[width] duration-100 ${
                          hud.dlc2Hud.battery <= 15
                            ? 'bg-[#ff5247]'
                            : hud.dlc2Hud.battery < hud.dlc2Hud.requiredBattery
                              ? 'bg-[#48c9f0]'
                              : 'bg-[#7ee8fa]'
                        }`}
                        style={{
                          width: `${Math.max(
                            0,
                            Math.min(100, (hud.dlc2Hud.battery / Math.max(1, hud.dlc2Hud.maxBattery)) * 100)
                          )}%`,
                        }}
                      />
                      {hud.dlc2Hud.requiredBattery > 0 && (
                        <div
                          className="absolute top-0 bottom-0 w-[2px] bg-white/90"
                          style={{
                            left: `${Math.min(
                              99,
                              (hud.dlc2Hud.requiredBattery / Math.max(1, hud.dlc2Hud.maxBattery)) * 100
                            )}%`,
                          }}
                        />
                      )}
                    </div>
                    <span
                      className={`font-pixel-ui text-[8px] tabular-nums ${
                        hud.dlc2Hud.battery < hud.dlc2Hud.requiredBattery
                          ? 'text-[#ffcf70]'
                          : 'text-[#a6f0ff]'
                      }`}
                    >
                      {Math.round(hud.dlc2Hud.battery)}%
                      {hud.dlc2Hud.requiredBattery > 0 ? `/${hud.dlc2Hud.requiredBattery}` : ''}
                    </span>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => engineRef.current?.toggleDlc2Headlights()}
                      className={`pointer-events-auto ml-1 px-1.5 py-0.5 border font-pixel-ui text-[7.5px] flex items-center gap-1 cursor-pointer ${
                        hud.dlc2Hud.headlightsOn
                          ? 'bg-[#2c2510] border-[#ffe066] text-[#fff1a8]'
                          : 'bg-[#141822] border-[#4b5670] text-[#9aa5b8]'
                      }`}
                      title={tx('Ligar / desligar faróis do Impala', 'Toggle Impala headlights')}
                    >
                      <PixelHeadlightIcon on={hud.dlc2Hud.headlightsOn} size={11} />
                      <span>{hud.dlc2Hud.headlightsOn ? 'ON' : 'OFF'}</span>
                    </button>
                  </div>

                  {hud.dlc2Hud.readyToBoard ? (
                    <span className="font-pixel-ui text-[7.5px] text-[#86d49c] animate-pulse">
                      {tx('ENTRE NO CARRO PARA PARTIR!', 'GET IN THE CAR TO LEAVE!')}
                    </span>
                  ) : hud.dlc2Hud.stalledWaitingResources ? (
                    <span className="font-pixel-ui text-[7.5px] text-[#ff8f4a] animate-pulse">
                      {tx('ABASTEÇA GASOLINA E BATERIA PARA PARTIR!', 'REFUEL GAS AND BATTERY TO LEAVE!')}
                    </span>
                  ) : null}
                </div>
              )
            ) : hud.dlc1Hud?.active ? (
              hud.dlc1Hud.epilogueActive ? null : hud.dlc1Hud.phase === 'act2_cabin' ||
                hud.dlc1Hud.phase === 'act3_breach' ? (
                <div
                  className={`flex flex-col gap-1 bg-[#0e1118]/90 px-2.5 py-1.5 border w-max ${
                    hud.dlc1Hud.phase === 'act3_breach' || hud.dlc1Hud.brokenBarriersCount > 0
                      ? 'border-[#ff5247]'
                      : hud.dlc1Hud.damagedBarriersCount > 0
                        ? 'border-[#e6b84d]'
                        : 'border-[#4b5670]'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <svg width="14" height="14" viewBox="0 0 14 14" shapeRendering="crispEdges" aria-hidden="true">
                      <rect x="2" y="3" width="10" height="3" fill={hud.dlc1Hud.brokenBarriersCount > 0 ? '#ff6b6b' : '#9c663b'} />
                      <rect x="2" y="8" width="10" height="3" fill={hud.dlc1Hud.brokenBarriersCount > 0 ? '#c93b3b' : '#855836'} />
                      <rect x="3" y="4" width="1" height="1" fill="#d8e0eb" />
                      <rect x="10" y="9" width="1" height="1" fill="#d8e0eb" />
                    </svg>
                    <span
                      className={`font-pixel-ui text-[9px] tabular-nums drop-shadow-[0_2px_0_rgba(0,0,0,0.95)] ${
                        hud.dlc1Hud.brokenBarriersCount > 0
                          ? 'text-[#ff6b6b]'
                          : hud.dlc1Hud.damagedBarriersCount > 0
                            ? 'text-[#ffd466]'
                            : 'text-[#86d49c]'
                      }`}
                    >
                      {Math.max(0, 5 - hud.dlc1Hud.brokenBarriersCount)}/5
                    </span>
                  </div>
                  {hud.dlc1Hud.channelProgress > 0 && (
                    <div className="w-28 h-1.5 bg-[#151821] border border-[#2a3040] overflow-hidden">
                      <div
                        className="h-full transition-[width] duration-75 bg-[#6fe388]"
                        style={{
                          width: `${Math.max(0, Math.min(100, hud.dlc1Hud.channelProgress * 100))}%`,
                        }}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className={`flex items-center gap-2 bg-[#0e1118]/88 px-2.5 py-1 border w-max ${
                    hud.dlc1Hud.rooted
                      ? 'border-[#ff5247]'
                      : hud.dlc1Hud.rootMeter >= 45
                        ? 'border-[#e6b84d]'
                        : 'border-[#2f4534]'
                  }`}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    shapeRendering="crispEdges"
                    aria-hidden="true"
                  >
                    <rect x="7" y="2" width="2" height="6" fill="#4f8c4a" />
                    <rect x="5" y="4" width="2" height="3" fill="#3a6b36" />
                    <rect x="9" y="5" width="2" height="3" fill="#3a6b36" />
                    <rect x="4" y="8" width="8" height="2" fill="#6b4b30" />
                    <rect x="2" y="10" width="3" height="4" fill="#523722" />
                    <rect x="7" y="10" width="2" height="5" fill="#523722" />
                    <rect x="11" y="10" width="3" height="4" fill="#523722" />
                  </svg>
                  <div className="w-28 h-2 bg-[#151821] border border-[#2a3040] overflow-hidden">
                    <div
                      className={`h-full transition-[width] duration-75 ${
                        hud.dlc1Hud.rooted
                          ? 'bg-[#ff5247]'
                          : hud.dlc1Hud.rootMeter >= 45
                            ? 'bg-[#e6b84d]'
                            : 'bg-[#5ab868]'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, hud.dlc1Hud.rootMeter))}%` }}
                    />
                  </div>
                </div>
              )
            ) : (
              (!hud.tutorial?.active || hud.tutorial.showFireFuel) && (
                <div
                  className={`comic-hud-chip flex items-center gap-1.5 bg-[#0f131d]/92 px-2 py-0.5 w-max -rotate-1 transition-all duration-300 ${
                    hud.activeMatchMode === 'battle' && hud.fireFuel <= 0
                      ? '!border-[#ff4757] bg-[#2e1015]/95 comic-critical-pulse'
                      : hud.fireFuel <= 22
                        ? 'comic-critical-pulse'
                        : ''
                  }`}
                >
                  <PixelFlame level={hud.fireFuel <= 0 ? 0 : Math.ceil((hud.fireFuel / 100) * 6)} size={16} />
                  <span
                    className={`font-pixel-ui text-[10px] tabular-nums ${
                      hud.activeMatchMode === 'battle' && hud.fireFuel <= 0
                        ? 'text-[#ff7878]'
                        : 'text-[#ffd466]'
                    }`}
                  >
                    {hud.activeMatchMode === 'battle' && hud.fireFuel <= 0
                      ? tx('APAGADA!', 'OUT!')
                      : `${Math.round(hud.fireFuel)}%`}
                  </span>
                </div>
              )
            )}

            {/* Solo Player HUD — Compact Corner Cluster */}
            {!isCoop && hud.players[0] && (
              <div className="flex flex-col gap-1 items-start">
                {(!hud.tutorial?.active || hud.tutorial.showHearts || hud.tutorial.showWeapon) && (
                  <div
                    className="comic-hud-chip bg-[#0f131d]/92 px-1.5 py-1 flex items-center gap-1"
                    aria-label={tx(`Vida ${hud.players[0].hp} de ${hud.players[0].maxHp}`, `Health ${hud.players[0].hp} of ${hud.players[0].maxHp}`)}
                  >
                    {(!hud.tutorial?.active || hud.tutorial.showHearts) && (
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: hud.players[0].maxHp }).map((_, i) => {
                          const heartVisible =
                            !hud.tutorial?.active || hud.tutorial.heartsRevealAge >= i * 0.3;
                          const heartFresh =
                            Boolean(hud.tutorial?.active) &&
                            hud.tutorial!.heartsRevealAge >= i * 0.3 &&
                            hud.tutorial!.heartsRevealAge < i * 0.3 + 0.22;
                          return (
                            <span
                              key={i}
                              style={{
                                opacity: heartVisible ? 1 : 0,
                                transform: heartVisible
                                  ? heartFresh
                                    ? 'scale(1.28)'
                                    : 'scale(1)'
                                  : 'scale(0.35)',
                                transition: 'opacity 180ms ease-out, transform 200ms cubic-bezier(0.16, 1, 0.3, 1)',
                              }}
                              className={
                                i < hud.players[0].hp && hud.players[0].hp === 1
                                  ? 'inline-flex comic-hp-pulse'
                                  : 'inline-flex'
                              }
                            >
                              <PixelHeart filled={i < hud.players[0].hp} colorId={hud.players[0].colorId} />
                            </span>
                          );
                        })}
                      </div>
                    )}
                    {(!hud.tutorial?.active || hud.tutorial.showWeapon) && (
                      <div
                        className="ml-1 pl-1.5 border-l-2 border-[#050608] flex items-center justify-center"
                        title={getWeaponDefinition(hud.players[0].activeWeaponId).name}
                      >
                        <WeaponIconPreview weaponId={hud.players[0].activeWeaponId} size={22} />
                      </div>
                    )}
                  </div>
                )}
                {(!hud.tutorial?.active || hud.tutorial.showItems) && (
                <div className="flex items-center gap-2 font-pixel-ui text-[9.5px] text-[#f7ebd0] drop-shadow-[1px_1px_0_#050608] flex-wrap">
                  {hud.players[0].pocketEmbers > 0 && (
                    <div className="flex items-center gap-1 text-[#ffae42]">
                      <PixelEmberIcon size={14} />
                      <span>{hud.players[0].pocketEmbers}</span>
                    </div>
                  )}
                  {(hud.players[0].carriedGasCans ?? 0) > 0 && (
                    <div className="flex items-center gap-1 text-[#ff8f52]">
                      <PixelGasCanIcon size={15} />
                      <span>{hud.players[0].carriedGasCans}</span>
                    </div>
                  )}
                  {(hud.players[0].carriedBatteries ?? 0) > 0 && (
                    <div className="flex items-center gap-1 text-[#7ee8fa]">
                      <PixelBatteryIcon size={15} />
                      <span>{hud.players[0].carriedBatteries}</span>
                    </div>
                  )}
                  {(hud.players[0].carriedFuses ?? 0) > 0 && (
                    <div className="flex items-center gap-1 text-[#ffe066]">
                      <PixelFuseIcon size={15} />
                      <span>{hud.players[0].carriedFuses}</span>
                    </div>
                  )}
                  {hud.players[0].carriedBranches > 0 && (
                    <div className="flex items-center gap-1 text-[#f2d08a]">
                      {hud.activeScenario === 'graveyard' ? (
                        <PixelMatchIcon size={16} />
                      ) : hud.activeScenario === 'city' ? (
                        <PixelBoneFuelIcon size={16} />
                      ) : (
                        <PixelLogIcon size={16} />
                      )}
                      <span>{hud.players[0].carriedBranches}</span>
                    </div>
                  )}
                  {hud.players[0].carriedMotoParts > 0 && (
                    <div className="flex items-center gap-1 text-[#b7c5d9]">
                      <PixelMotoPartIcon size={16} />
                      <span>{hud.players[0].carriedMotoParts}</span>
                    </div>
                  )}
                  {hud.players[0].carriedCharcoal > 0 && (
                    <div className="flex items-center gap-1 text-[#c2cad6]">
                      <PixelCharcoalIcon size={16} />
                      <span>{hud.players[0].carriedCharcoal}</span>
                    </div>
                  )}
                  {hud.players[0].carriedTrunks > 0 && (
                    <div className="flex items-center gap-1 text-[#e8bd82]">
                      <PixelLogIcon size={18} />
                      <span>{hud.players[0].carriedTrunks}</span>
                    </div>
                  )}
                </div>
                )}
              </div>
            )}

            {/* Co-op / LAN Players HUD — Compact Corner Chips */}
            {isCoop && (
              <div className="flex flex-col gap-1.5">
                {hud.players.map((pl) => {
                  const theme = PLAYER_COLORS[pl.colorId] ?? PLAYER_COLORS.red;
                  const isYou = hud.lanRole !== 'none' && pl.id === hud.lanLocalPlayerId;
                  const isSignalLost =
                    hud.lanRole !== 'none' && (hud.lanDisconnectedPlayerIds?.includes(pl.id) ?? false);
                  return (
                    <div
                      key={pl.id}
                      className={`comic-hud-chip bg-[#0f131d]/92 px-1.5 py-1 flex flex-col gap-0.5 w-max ${pl.alive ? '' : 'opacity-60'}`}
                    >
                      <div className="flex items-center gap-1">
                        <span
                          className="font-pixel-display text-[9px] leading-none px-1 py-0.5 border border-[#050608] text-[#050608]"
                          style={{ backgroundColor: theme.uiHex }}
                        >
                          P{pl.id}
                        </span>
                        {pl.isBot && (
                          <span className="px-1 py-0.5 bg-[#361c38] border border-[#050608] font-pixel-ui text-[6.5px] leading-none text-[#f4dcff]">
                            BOT
                          </span>
                        )}
                        {isYou && (
                          <span className="px-1 py-0.5 bg-[#215999] border border-[#050608] font-pixel-ui text-[6.5px] leading-none text-[#f5fbff]">
                            {tx('VOCÊ', 'YOU')}
                          </span>
                        )}
                        {isSignalLost && (
                          <span className="px-1 py-0.5 bg-[#522f0f] border border-[#050608] font-pixel-ui text-[6.5px] leading-none text-[#ffd480]">
                            OFF
                          </span>
                        )}
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: pl.maxHp }).map((_, i) => (
                            <PixelHeart key={i} filled={i < pl.hp} small colorId={pl.colorId} />
                          ))}
                          <div
                            className="ml-0.5 pl-1 border-l-2 border-[#050608] flex items-center justify-center"
                            title={getWeaponDefinition(pl.activeWeaponId).name}
                          >
                            <WeaponIconPreview weaponId={pl.activeWeaponId} size={17} />
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 font-pixel-ui text-[9px] text-[#f5efe0] ml-4 drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                        {pl.pocketEmbers > 0 && (
                          <div className="flex items-center gap-0.5 text-[#ffae42]">
                            <PixelEmberIcon size={12} />
                            <span>{pl.pocketEmbers}</span>
                          </div>
                        )}
                        {(pl.carriedGasCans ?? 0) > 0 && (
                          <div className="flex items-center gap-0.5 text-[#ff8f52]">
                            <PixelGasCanIcon size={13} />
                            <span>{pl.carriedGasCans}</span>
                          </div>
                        )}
                        {(pl.carriedBatteries ?? 0) > 0 && (
                          <div className="flex items-center gap-0.5 text-[#7ee8fa]">
                            <PixelBatteryIcon size={13} />
                            <span>{pl.carriedBatteries}</span>
                          </div>
                        )}
                        {(pl.carriedFuses ?? 0) > 0 && (
                          <div className="flex items-center gap-0.5 text-[#ffe066]">
                            <PixelFuseIcon size={13} />
                            <span>{pl.carriedFuses}</span>
                          </div>
                        )}
                        {pl.carriedBranches > 0 && (
                          <div className="flex items-center gap-0.5 text-[#f2d08a]">
                            {hud.activeScenario === 'graveyard' ? (
                              <PixelMatchIcon size={14} />
                            ) : hud.activeScenario === 'city' ? (
                              <PixelBoneFuelIcon size={14} />
                            ) : (
                              <PixelLogIcon size={14} />
                            )}
                            <span>{pl.carriedBranches}</span>
                          </div>
                        )}
                        {pl.carriedMotoParts > 0 && (
                          <div className="flex items-center gap-0.5 text-[#b7c5d9]">
                            <PixelMotoPartIcon size={14} />
                            <span>{pl.carriedMotoParts}</span>
                          </div>
                        )}
                        {pl.carriedCharcoal > 0 && (
                          <div className="flex items-center gap-0.5 text-[#c2cad6]">
                            <PixelCharcoalIcon size={14} />
                            <span>{pl.carriedCharcoal}</span>
                          </div>
                        )}
                        {pl.carriedTrunks > 0 && (
                          <div className="flex items-center gap-0.5 text-[#e8bd82]">
                            <PixelLogIcon size={16} />
                            <span>{pl.carriedTrunks}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Upper-Left-Center 7-Star Milestone Counter (5m..18m in Graveyard & Endless Editor maps) */}
        {hud.status !== 'TITLE' &&
          hud.status !== 'EDITOR' &&
          !hideHudForCutscene &&
          hud.graveyardStarsVisible && (
          <div
            style={{
              transform: `translateY(-${Math.round(hud.graveyardStarsDismissProgress * 92)}px)`,
              opacity: Math.max(0, 1 - hud.graveyardStarsDismissProgress),
            }}
            className={`pointer-events-none comic-hud-chip absolute top-3 left-[170px] sm:left-[195px] z-20 flex items-center gap-1 px-2 py-1 bg-[#0f131d]/92 ${
              hud.graveyardRedLineActive
                ? '!border-[#ff4757] shadow-[0_0_12px_rgba(255,89,89,0.45)]'
                : ''
            } ${hud.graveyardStarRattleActive ? 'animate-star-rattle' : ''}`}
            aria-label={tx(
              `Estrelas de sobrevivência: ${hud.graveyardStarsEarned} de 7`,
              `Survival stars: ${hud.graveyardStarsEarned} of 7`
            )}
          >
            {Array.from({ length: 7 }).map((_, idx) => {
              const filled = idx < hud.graveyardStarsEarned;
              const isNewest = hud.graveyardStarRattleActive && idx === hud.graveyardStarsEarned - 1;
              return (
                <div
                  key={idx}
                  className={isNewest ? 'scale-125 transition-transform duration-150' : ''}
                >
                  <PixelStarIcon
                    filled={filled}
                    size={16}
                    redLine={filled && hud.graveyardRedLineActive}
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* Top-Right Clock, LAN Ping & Optional FPS */}
        {!mobileArenaPreviewOpen && !hideHudForCutscene && (
          <div
            style={isMobile ? { top: mobileTopSafe, right: mobileRightSafe } : undefined}
            className="absolute top-3 right-3 flex items-center gap-2 z-20 pointer-events-auto"
          >
            {hud.lanRole === 'client' && lanPingMs !== null && isPlaying && (() => {
              const q = lanConnectionQuality ?? hud.lanConnection;
              const routeLabel =
                q?.route === 'lan'
                  ? 'LAN'
                  : q?.route === 'relay'
                    ? 'TURN'
                    : q?.route === 'direct'
                      ? 'P2P'
                      : null;
              const toneClass =
                (q?.lossPct ?? 0) >= 12 || lanPingMs >= 220
                  ? 'text-[#ff6b6b]'
                  : (q?.degraded || lanPingMs >= 130)
                    ? 'text-[#ffcf70]'
                    : 'text-[#5ce1ff]';
              return (
                <span
                  className={`comic-hud-chip px-1.5 py-0.5 bg-[#0f131d]/92 font-pixel-ui text-[8.5px] tabular-nums flex items-center gap-1 ${toneClass}`}
                  title={
                    q
                      ? `RTT ${lanPingMs}ms | Jitter ${q.jitterMs}ms | Loss ${q.lossPct}%`
                      : `${lanPingMs}ms`
                  }
                >
                  {routeLabel && <span className="opacity-75 text-[7px]">{routeLabel}</span>}
                  <span>{lanPingMs}ms</span>
                  {q && q.lossPct >= 5 && (
                    <span className="text-[7px] text-[#ff8f4a]">-{q.lossPct}%</span>
                  )}
                </span>
              );
            })()}

            {settings.showFps && (
              <span className="comic-hud-chip px-1.5 py-0.5 bg-[#0f131d]/92 font-pixel-ui text-[8.5px] text-[#86d49c]">
                {fpsValue} FPS
              </span>
            )}

            {hud.status !== 'TITLE' &&
              hud.status !== 'EDITOR' &&
              (!hud.tutorial?.active || hud.tutorial.showClock) && (
              <div
                className={`comic-hud-chip px-2.5 py-0.5 rotate-1 font-comic-display text-[20px] sm:text-[23px] leading-none tracking-wider ${
                  hud.dlc3Hud?.active
                    ? hud.dlc3Hud.panicActive
                      ? 'bg-[#e63946] text-[#fff8e7] animate-pulse'
                      : 'bg-[#0f131d]/95 text-[#7ce0ff]'
                    : hud.isEndlessClock
                      ? 'bg-[#e63946] text-[#fff8e7]'
                      : 'bg-[#f7ebd0] text-[#050608]'
                }`}
                aria-live="off"
              >
                {hud.clockText}
              </div>
            )}
          </div>
        )}

        {/* Fullscreen Live Arena Preview Top Bar */}
        {mobileArenaPreviewOpen && (
          <div className="pointer-events-auto comic-panel comic-scope comic-halftone-dark absolute top-2.5 left-1/2 -translate-x-1/2 z-40 max-w-[94%] bg-[#141722]/96 px-3 py-1.5 flex items-center gap-2 flex-wrap justify-center">
            <div className="flex flex-col leading-tight pr-1">
              <span className="font-comic-display text-[17px] leading-none text-[#ffd466]">
                {tx('PRÉVIA NA ARENA', 'ARENA PREVIEW')}
              </span>
              <span className="font-pixel-ui text-[8px] text-[#e8dcc2]">
                {tx('Teste mover, atirar e recarregar', 'Test move, shoot, and reload')}
              </span>
            </div>

            <button
              type="button"
              onClick={() => closeMobileArenaPreview(true)}
              className="comic-btn px-2.5 py-1.5 bg-[#215999] text-[#f5fbff] hover:text-white font-pixel-display text-[8px] cursor-pointer"
            >
              {tx('EDITAR LAYOUT', 'EDIT LAYOUT')}
            </button>
            <button
              type="button"
              onClick={() => closeMobileArenaPreview(false)}
              className="comic-btn px-2.5 py-1.5 bg-[#ff6b21] text-[#fff8e7] font-pixel-display text-[8px] cursor-pointer"
            >
              {tx('SAIR', 'EXIT')}
            </button>
          </div>
        )}

        {/* Wave-break Horde Counter (Non-Battle) */}
        {isPlaying &&
          !mobileArenaPreviewOpen &&
          !hideHudForCutscene &&
          !hud.dlc1Hud?.active &&
          !hud.dlc2Hud?.active &&
          !hud.dlc3Hud?.active &&
          hud.activeMatchMode !== 'battle' && (
          <div
            className={`pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 transition-opacity duration-700 ${
              hud.waveBreakActive && hud.completedHordes > 0 ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <span
              key={hud.completedHordes}
              className={`comic-caption px-3 py-0.5 font-comic-display text-[18px] sm:text-[20px] leading-none tracking-wider -rotate-1 inline-block ${
                hud.waveBreakActive && hud.completedHordes > 0 ? 'comic-badge-pop' : ''
              }`}
            >
              {hud.completedHordes === 1
                ? tx('1 ORDA CONCLUÍDA', '1 HORDE CLEARED')
                : tx(`${hud.completedHordes} ORDAS CONCLUÍDAS`, `${hud.completedHordes} HORDES CLEARED`)}
            </span>
          </div>
        )}

        {/* Optional Cutscene Skip Button (zero-dialogue cinematic mode) */}
        {isPlaying &&
          hud.cutscene?.active &&
          hud.cutscene.skippable &&
          !hud.dlc1Hud?.epilogueBlackoutActive &&
          !hud.dlc2Hud?.endingBlackoutActive &&
          !hud.dlc3Hud?.endingBlackoutActive && (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => engineRef.current?.skipActiveCutscene()}
            style={isMobile ? { bottom: mobileBottomSafe, right: mobileRightSafe } : undefined}
            className="pointer-events-auto comic-btn absolute bottom-5 right-5 z-30 px-3 py-1.5 bg-[#141722]/95 text-[#f7ebd0] hover:text-white font-pixel-ui text-[9px] cursor-pointer"
          >
            {isMobile ? tx('PULAR >>', 'SKIP >>') : tx('PULAR [ESPAÇO] >>', 'SKIP [SPACE] >>')}
          </button>
        )}

        {/* Battle Mode Compact Top-Center Leader Strip */}
        {isPlaying &&
          !mobileArenaPreviewOpen &&
          !hideHudForCutscene &&
          hud.activeMatchMode === 'battle' &&
          !(hud.battleLocalRespawnTimer && hud.battleLocalRespawnTimer > 0) &&
          hud.battleLeaderboard &&
          hud.battleLeaderboard.length > 0 && (() => {
            const leader = hud.battleLeaderboard[0];
            const leaderTheme = PLAYER_COLORS[leader.colorId] ?? PLAYER_COLORS.red;
            const localId = hud.lanRole === 'client' ? hud.lanLocalPlayerId : 1;
            const localEntry = hud.battleLeaderboard.find((e) => e.playerId === localId);
            return (
              <div className="pointer-events-none absolute top-3.5 left-1/2 -translate-x-1/2 z-20 bg-[#0e1118]/88 border border-[#3a4056] px-3 py-1 flex items-center gap-3 shadow-[0_3px_0_rgba(0,0,0,0.85)]">
                <span className="font-pixel-ui text-[8.5px] text-[#ffcf70]">
                  {hud.battleConfig?.winRule === 'hardcore' ? 'HARDCORE' : tx('BATALHA', 'BATTLE')}
                </span>
                <span className="font-pixel-display text-[9.5px] tabular-nums" style={{ color: leaderTheme.uiHex }}>
                  {tx('1º', '#1')} {leader.name} ({leader.kills})
                </span>
                {localEntry && localEntry.playerId !== leader.playerId && (
                  <span className="font-pixel-ui text-[8.5px] text-[#cbd5e1] tabular-nums">
                    {tx('VOCÊ', 'YOU')}: {localEntry.kills}
                  </span>
                )}
              </div>
            );
          })()}

        {/* Battle Mode 4-Second Respawn Quick Ranking Overlay */}
        {isPlaying &&
          !mobileArenaPreviewOpen &&
          hud.activeMatchMode === 'battle' &&
          (hud.battleLocalRespawnTimer ?? 0) > 0 &&
          hud.battleLeaderboard &&
          hud.battleLeaderboard.length > 0 && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#06080d]/65 px-4">
            <div className="comic-panel comic-scope comic-halftone-dark comic-modal-pop w-full max-w-[420px] bg-[#141722]/96 px-4 py-3.5 flex flex-col gap-2.5 -rotate-1">
              <div className="flex items-center justify-between gap-2 border-b-[3px] border-[#050608] pb-2">
                <div className="flex items-center gap-2">
                  <PixelSkullIcon size={16} />
                  <span className="font-comic-display text-[22px] leading-none text-[#ff5c66] drop-shadow-[2px_2px_0_#050608]">
                    {tx('ABATIDO!', 'DOWNED!')}
                  </span>
                </div>
                <span className="comic-caption px-2 py-0.5 font-pixel-display text-[9px] tabular-nums rotate-1">
                  {(hud.battleLocalRespawnTimer ?? 0).toFixed(1)}S
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                {hud.battleLeaderboard.map((entry, idx) => {
                  const theme = PLAYER_COLORS[entry.colorId] ?? PLAYER_COLORS.red;
                  const localId = hud.lanRole === 'client' ? hud.lanLocalPlayerId : 1;
                  const isMine = entry.playerId === localId;
                  return (
                    <div
                      key={entry.playerId}
                      className={`px-2.5 py-1.5 border flex items-center justify-between gap-2 ${
                        idx === 0
                          ? 'bg-[#261f12] border-[#ffcf70]'
                          : isMine
                            ? 'bg-[#172133] border-[#6ea8f0]'
                            : 'bg-[#0e1118] border-[#2a3040]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`font-pixel-display text-[10px] w-6 tabular-nums ${
                            idx === 0 ? 'text-[#ffd466]' : 'text-[#9fa6b8]'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <div className="w-10 h-10 sm:w-12 sm:h-12 overflow-hidden bg-[#12151e] border border-[#2e3548] flex items-end justify-center shrink-0">
                          <CharacterPortrait colorId={entry.colorId} className="w-full h-full" />
                        </div>
                        <span
                          className="font-pixel-display text-[10px] truncate"
                          style={{ color: theme.uiHex }}
                        >
                          {entry.name}
                        </span>
                        {entry.isBot && (
                          <span className="px-1 py-0.5 bg-[#2a1f36] border border-[#a85ce6] font-pixel-ui text-[7px] text-[#ebd1ff]">
                            BOT
                          </span>
                        )}
                        {isMine && (
                          <span className="px-1 py-0.5 bg-[#1b3556] border border-[#6ea8f0] font-pixel-ui text-[7px] text-[#dbeeff]">
                            {tx('VOCÊ', 'YOU')}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 font-pixel-ui text-[9.5px] tabular-nums shrink-0">
                        <span className="text-[#ffcf70]">{entry.kills} {tx('AB', 'K')}</span>
                        <span className="text-[#ff8b80]">{entry.deaths} {tx('M', 'D')}</span>
                        <span className="text-[#9fa6b8]">{entry.damage} {tx('DN', 'DMG')}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Mobile Touch Controls (Customizable Position, Scale, Style, Tactile Feedback & Reload Sweep) */}
        {showMobileHudControls &&
          !mobileLayoutEditorOpen &&
          (() => {
            const slots = mobileControlsCfg.controls;
            const moveSlot = slots.move;
            const shootSlot = slots.shoot;
            const actionSlot = slots.action;
            const emberSlot = slots.ember;
            const pauseSlot = slots.pause;
            const tapAnywhereShoot = Boolean(mobileControlsCfg.tapAnywhereShoot);
            const hasEmbers = Boolean(localMobilePlayer && localMobilePlayer.pocketEmbers > 0);
            const reloadProg = localMobilePlayer?.reloadProgress ?? 0;
            const isReloading = Boolean(localMobilePlayer?.isReloading);
            const bowProg = localMobilePlayer?.bowChargeProgress ?? 0;
            const ringRadius = 35;
            const ringCircumference = 2 * Math.PI * ringRadius;
            const ringActiveProgress = isReloading ? reloadProg : bowProg > 0 ? bowProg : 0;
            const ringDashOffset = ringCircumference * (1 - Math.max(0, Math.min(1, ringActiveProgress)));

            return (
              <div data-no-ui-click="true" className="contents">
                {/* MOVE: Analog Stick OR Directional D-Pad Arrows */}
                <div
                  style={{
                    left: `${moveSlot.x}%`,
                    top: `${moveSlot.y}%`,
                    opacity: mobileControlsCfg.opacity,
                    transform: `translate(-50%, -50%) scale(${moveSlot.scale})`,
                  }}
                  className="pointer-events-auto absolute z-20 touch-none select-none"
                >
                  {mobileControlsCfg.moveStyle === 'joystick' ? (
                    <div
                      ref={stickRef}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        if (
                          stickPointerIdRef.current !== null &&
                          stickPointerIdRef.current !== e.pointerId
                        ) {
                          return;
                        }
                        stickPointerIdRef.current = e.pointerId;
                        try {
                          e.currentTarget.setPointerCapture(e.pointerId);
                        } catch {}
                        updateStickFromPointer(e.clientX, e.clientY);
                      }}
                      onPointerMove={(e) => {
                        if (stickPointerIdRef.current !== e.pointerId) return;
                        e.stopPropagation();
                        updateStickFromPointer(e.clientX, e.clientY);
                      }}
                      onPointerUp={(e) => {
                        if (
                          stickPointerIdRef.current !== null &&
                          stickPointerIdRef.current !== e.pointerId
                        ) {
                          return;
                        }
                        e.stopPropagation();
                        releaseStick();
                      }}
                      onPointerCancel={(e) => {
                        if (
                          stickPointerIdRef.current !== null &&
                          stickPointerIdRef.current !== e.pointerId
                        ) {
                          return;
                        }
                        e.stopPropagation();
                        releaseStick();
                      }}
                      className={`relative w-[138px] h-[138px] rounded-full border-2 flex items-center justify-center touch-none select-none transition-colors ${
                        stickState.active
                          ? 'bg-[#151923]/85 border-[#d9531e]/85 shadow-[0_0_18px_rgba(217,83,30,0.32),0_4px_0_#0b0e14]'
                          : 'bg-[#12161f]/75 border-[#3a4056] shadow-[0_4px_0_#0b0e14]'
                      }`}
                      aria-label={tx('Analógico de movimento', 'Movement analog stick')}
                    >
                      <div className="w-[82px] h-[82px] rounded-full border border-[#2f364b]/80 pointer-events-none relative flex items-center justify-center">
                        <span className="absolute top-1.5 w-1.5 h-1.5 rounded-full bg-[#4a536e]/80" />
                        <span className="absolute bottom-1.5 w-1.5 h-1.5 rounded-full bg-[#4a536e]/80" />
                        <span className="absolute left-1.5 w-1.5 h-1.5 rounded-full bg-[#4a536e]/80" />
                        <span className="absolute right-1.5 w-1.5 h-1.5 rounded-full bg-[#4a536e]/80" />
                      </div>

                      <div
                        style={{
                          transform: `translate3d(${stickState.x.toFixed(1)}px, ${stickState.y.toFixed(1)}px, 0) scale(${
                            stickState.active ? 1.07 : 1
                          })`,
                        }}
                        className={`absolute w-[54px] h-[54px] rounded-full border-2 pointer-events-none flex items-center justify-center transition-transform duration-75 ${
                          stickState.active
                            ? 'bg-[#d9531e] border-[#ffcf70] shadow-[0_0_14px_rgba(255,170,94,0.45)]'
                            : 'bg-[#252b3b]/95 border-[#6c7894] shadow-[0_3px_0_#0f1219]'
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded-full ${
                            stickState.active ? 'bg-[#ffe4ad]/90' : 'bg-[#46506b]'
                          }`}
                        />
                      </div>
                    </div>
                  ) : (
                    <div
                      ref={dpadRef}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        if (
                          dpadPointerIdRef.current !== null &&
                          dpadPointerIdRef.current !== e.pointerId
                        ) {
                          return;
                        }
                        dpadPointerIdRef.current = e.pointerId;
                        try {
                          e.currentTarget.setPointerCapture(e.pointerId);
                        } catch {}
                        triggerButtonHaptic(8);
                        updateDpadFromPointer(e.clientX, e.clientY);
                      }}
                      onPointerMove={(e) => {
                        if (dpadPointerIdRef.current !== e.pointerId) return;
                        e.stopPropagation();
                        updateDpadFromPointer(e.clientX, e.clientY);
                      }}
                      onPointerUp={(e) => {
                        if (
                          dpadPointerIdRef.current !== null &&
                          dpadPointerIdRef.current !== e.pointerId
                        ) {
                          return;
                        }
                        e.stopPropagation();
                        releaseDpad();
                      }}
                      onPointerCancel={(e) => {
                        if (
                          dpadPointerIdRef.current !== null &&
                          dpadPointerIdRef.current !== e.pointerId
                        ) {
                          return;
                        }
                        e.stopPropagation();
                        releaseDpad();
                      }}
                      aria-label={tx('Setas direcionais de movimento', 'Directional movement pad')}
                      className="relative w-[142px] h-[142px] rounded-full bg-[#0e121b]/60 border border-[#2f364b]/80 flex items-center justify-center touch-none select-none shadow-[0_4px_0_#0b0e14]"
                    >
                      {/* Center Hub */}
                      <div className="w-[38px] h-[38px] bg-[#191f2d] border-2 border-[#3d465e] flex items-center justify-center pointer-events-none">
                        <div className="w-2.5 h-2.5 rounded-full bg-[#4b5673]" />
                      </div>
                      {/* UP */}
                      <div
                        className={`absolute top-[7px] left-1/2 -translate-x-1/2 w-[42px] h-[42px] border-2 flex items-center justify-center pointer-events-none transition-transform duration-75 ${
                          dpadDirs.up
                            ? 'bg-[#d9531e] border-[#ffcf70] text-white scale-90 shadow-[0_0_12px_rgba(255,170,94,0.45)]'
                            : 'bg-[#202636]/95 border-[#5a6582] text-[#ded6c3]'
                        }`}
                      >
                        <PixelChevronIcon dir="up" size={16} />
                      </div>
                      {/* DOWN */}
                      <div
                        className={`absolute bottom-[7px] left-1/2 -translate-x-1/2 w-[42px] h-[42px] border-2 flex items-center justify-center pointer-events-none transition-transform duration-75 ${
                          dpadDirs.down
                            ? 'bg-[#d9531e] border-[#ffcf70] text-white scale-90 shadow-[0_0_12px_rgba(255,170,94,0.45)]'
                            : 'bg-[#202636]/95 border-[#5a6582] text-[#ded6c3]'
                        }`}
                      >
                        <PixelChevronIcon dir="down" size={16} />
                      </div>
                      {/* LEFT */}
                      <div
                        className={`absolute left-[7px] top-1/2 -translate-y-1/2 w-[42px] h-[42px] border-2 flex items-center justify-center pointer-events-none transition-transform duration-75 ${
                          dpadDirs.left
                            ? 'bg-[#d9531e] border-[#ffcf70] text-white scale-90 shadow-[0_0_12px_rgba(255,170,94,0.45)]'
                            : 'bg-[#202636]/95 border-[#5a6582] text-[#ded6c3]'
                        }`}
                      >
                        <PixelChevronIcon dir="left" size={16} />
                      </div>
                      {/* RIGHT */}
                      <div
                        className={`absolute right-[7px] top-1/2 -translate-y-1/2 w-[42px] h-[42px] border-2 flex items-center justify-center pointer-events-none transition-transform duration-75 ${
                          dpadDirs.right
                            ? 'bg-[#d9531e] border-[#ffcf70] text-white scale-90 shadow-[0_0_12px_rgba(255,170,94,0.45)]'
                            : 'bg-[#202636]/95 border-[#5a6582] text-[#ded6c3]'
                        }`}
                      >
                        <PixelChevronIcon dir="right" size={16} />
                      </div>
                    </div>
                  )}
                </div>

                {/* PAUSE */}
                <div
                  style={{
                    left: `${pauseSlot.x}%`,
                    top: `${pauseSlot.y}%`,
                    opacity: mobileControlsCfg.opacity,
                    transform: `translate(-50%, -50%) scale(${pauseSlot.scale})`,
                  }}
                  className="pointer-events-auto absolute z-20"
                >
                  <button
                    type="button"
                    aria-label={tx('Pausar jogo', 'Pause game')}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {}
                      setPauseHeld(true);
                      triggerButtonHaptic(8);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      setPauseHeld(false);
                      setPausePopTick((t) => t + 1);
                      if (mobileArenaPreviewOpen) return;
                      if (hud.lanRole === 'client') {
                        setLanClientMenuOpen((prev) => !prev);
                      } else {
                        engineRef.current?.togglePause();
                      }
                    }}
                    onPointerCancel={() => {
                      setPauseHeld(false);
                    }}
                    className="w-[46px] h-[46px] cursor-pointer touch-none select-none bg-transparent border-0 p-0 flex items-center justify-center"
                  >
                    <div
                      key={pausePopTick}
                      className={`mobile-btn-tactile w-full h-full rounded-full bg-[#181c26]/90 border-2 border-[#5a6582] text-[#f5efe0] flex items-center justify-center shadow-[0_3px_0_#0b0e14] ${
                        pauseHeld
                          ? 'mobile-btn-pressed border-[#ffcf70]'
                          : pausePopTick > 0
                            ? 'mobile-btn-rebound'
                            : ''
                      }`}
                    >
                      <PixelPauseIcon size={16} />
                    </div>
                  </button>
                </div>

                {/* USE EMBER / DLC 2 HEADLIGHTS */}
                {(hasEmbers || hud.dlc2Hud?.active || mobileArenaPreviewOpen) && (
                  <div
                    style={{
                      left: `${emberSlot.x}%`,
                      top: `${emberSlot.y}%`,
                      opacity:
                        mobileControlsCfg.opacity *
                        (hasEmbers || hud.dlc2Hud?.active ? 1 : 0.45),
                      transform: `translate(-50%, -50%) scale(${emberSlot.scale})`,
                    }}
                    className="pointer-events-auto absolute z-20"
                  >
                    <button
                      type="button"
                      aria-label={hud.dlc2Hud?.active ? tx('Alternar faróis do Impala', 'Toggle Impala headlights') : tx('Usar brasa', 'Use ember')}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        try {
                          e.currentTarget.setPointerCapture(e.pointerId);
                        } catch {}
                        setEmberHeld(true);
                        triggerButtonHaptic(12);
                        engineRef.current?.triggerMobileEmber();
                      }}
                      onPointerUp={() => {
                        setEmberHeld(false);
                        setEmberPopTick((t) => t + 1);
                      }}
                      onPointerCancel={() => {
                        setEmberHeld(false);
                      }}
                      className="relative w-[56px] h-[56px] cursor-pointer touch-none select-none bg-transparent border-0 p-0 flex items-center justify-center"
                    >
                      <div
                        key={emberPopTick}
                        className={`mobile-btn-tactile relative w-full h-full rounded-full border-2 flex items-center justify-center shadow-[0_4px_0_#260d04] ${
                          hud.dlc2Hud?.active
                            ? hud.dlc2Hud.headlightsOn
                              ? 'bg-[#b38f1c]/92 border-[#fff2a8] text-[#fff8e7]'
                              : 'bg-[#1c2333]/92 border-[#6a7691] text-[#b8c4d9]'
                            : emberHeld
                              ? 'mobile-btn-pressed bg-[#eb861f] border-[#fff1b5] text-white shadow-[0_0_14px_rgba(255,200,90,0.55),0_2px_0_#260d04]'
                              : 'bg-[#c96f16]/92 border-[#ffe075] text-[#fff8e7]'
                        }`}
                      >
                        {hud.dlc2Hud?.active ? (
                          <>
                            <PixelHeadlightIcon on={hud.dlc2Hud.headlightsOn} size={24} />
                            <span className="absolute -bottom-1 -right-0.5 min-w-[22px] h-[18px] px-1 rounded-full bg-[#121620] border border-[#ffe075] font-pixel-display text-[7px] text-[#ffe075] flex items-center justify-center">
                              {hud.dlc2Hud.headlightsOn ? 'ON' : 'OFF'}
                            </span>
                          </>
                        ) : (
                          <>
                            <PixelEmberIcon size={26} />
                            <span className="absolute -bottom-1 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#1b120b] border border-[#ffe075] font-pixel-display text-[8px] text-[#ffe075] flex items-center justify-center tabular-nums">
                              {localMobilePlayer?.pocketEmbers ?? 0}
                            </span>
                          </>
                        )}
                      </div>
                    </button>
                  </div>
                )}

                {/* ACTION / AXE */}
                <div
                  style={{
                    left: `${actionSlot.x}%`,
                    top: `${actionSlot.y}%`,
                    opacity: mobileControlsCfg.opacity,
                    transform: `translate(-50%, -50%) scale(${actionSlot.scale})`,
                  }}
                  className="pointer-events-auto absolute z-20"
                >
                  <button
                    type="button"
                    aria-label={hud.dlc3Hud?.active ? tx('Interagir / Machado', 'Interact / Axe') : tx('Machado e ação', 'Axe and action')}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {}
                      setActionHeld(true);
                      triggerButtonHaptic(11);
                      engineRef.current?.setVirtualAction(true);
                    }}
                    onPointerUp={() => {
                      setActionHeld(false);
                      setActionPopTick((t) => t + 1);
                      engineRef.current?.setVirtualAction(false);
                    }}
                    onPointerCancel={() => {
                      setActionHeld(false);
                      engineRef.current?.setVirtualAction(false);
                    }}
                    className="relative w-[62px] h-[62px] cursor-pointer touch-none select-none bg-transparent border-0 p-0 flex items-center justify-center"
                  >
                    <div
                      key={actionPopTick}
                      className={`mobile-btn-tactile relative w-full h-full rounded-full border-2 flex items-center justify-center shadow-[0_4px_0_#10131a] ${
                        actionHeld
                          ? 'mobile-btn-pressed bg-[#9e7440] border-[#ffcf70] text-white shadow-[0_0_12px_rgba(255,207,112,0.35),0_2px_0_#10131a]'
                          : hud.dlc3Hud?.active && hud.dlc3Hud.nearCarCanLoot
                            ? 'bg-[#6e5224]/95 border-[#ffe075] text-[#fff8e7] shadow-[0_0_14px_rgba(255,224,117,0.45),0_4px_0_#10131a]'
                            : actionPopTick > 0
                              ? 'mobile-btn-rebound bg-[#2a3142]/92 border-[#6c7894] text-[#f5efe0]'
                              : 'bg-[#2a3142]/92 border-[#6c7894] text-[#f5efe0]'
                      }`}
                    >
                      <WeaponIconPreview weaponId="axe" size={36} />
                      {hud.dlc3Hud?.active && hud.dlc3Hud.nearCarCanLoot && (
                        <span className="absolute -bottom-1 -right-0.5 px-1.5 h-[17px] rounded-full bg-[#121620] border border-[#ffe075] font-pixel-display text-[7px] text-[#ffe075] flex items-center justify-center">
                          {tx('AÇÃO', 'ACT')}
                        </span>
                      )}
                    </div>
                  </button>
                </div>

                {/* RELOAD INDICATOR WHEN TAP-ANYWHERE IS ENABLED */}
                {tapAnywhereShoot && (isReloading || bowProg > 0 || reloadReadyPopTick > 0) && (
                  <div
                    style={{
                      left: `${shootSlot.x}%`,
                      top: `${shootSlot.y}%`,
                      opacity: mobileControlsCfg.opacity,
                      transform: `translate(-50%, -50%) scale(${shootSlot.scale})`,
                    }}
                    className="pointer-events-none absolute z-20 w-[70px] h-[70px] flex items-center justify-center"
                  >
                    <div className="relative w-full h-full rounded-full border-2 border-[#f59e0b] bg-[#1b2a3e]/80 flex items-center justify-center">
                      {isReloading && (
                        <div
                          className="absolute inset-0 rounded-full pointer-events-none"
                          style={{
                            background: `conic-gradient(rgba(10, 14, 22, 0.55) ${(
                              (1 - reloadProg) *
                              360
                            ).toFixed(1)}deg, rgba(255, 212, 128, 0.14) 0deg)`,
                          }}
                        />
                      )}
                      {reloadReadyPopTick > 0 && (
                        <div
                          key={reloadReadyPopTick}
                          className="mobile-reload-pop absolute -inset-1 rounded-full border-2 border-[#6ee7b7] pointer-events-none"
                        />
                      )}
                      {(isReloading || bowProg > 0) && (
                        <svg
                          viewBox="0 0 84 84"
                          className="absolute -inset-[3px] w-[calc(100%+6px)] h-[calc(100%+6px)] -rotate-90 pointer-events-none"
                        >
                          <circle
                            cx="42"
                            cy="42"
                            r={ringRadius}
                            fill="none"
                            stroke="rgba(12, 16, 26, 0.55)"
                            strokeWidth="5"
                          />
                          <circle
                            cx="42"
                            cy="42"
                            r={ringRadius}
                            fill="none"
                            stroke={
                              bowProg > 0 ? '#7dd3fc' : reloadProg > 0.8 ? '#6ee7b7' : '#fbbf24'
                            }
                            strokeWidth="5"
                            strokeLinecap="round"
                            strokeDasharray={ringCircumference}
                            strokeDashoffset={ringDashOffset}
                          />
                        </svg>
                      )}
                      <div className="relative z-10 flex items-center justify-center">
                        <WeaponIconPreview
                          weaponId={localMobilePlayer?.activeWeaponId ?? 'starter'}
                          size={34}
                        />
                      </div>
                      {isReloading && (localMobilePlayer?.reloadRemainingSeconds ?? 0) > 0.05 && (
                        <span className="absolute -bottom-2 px-1.5 py-0.5 rounded-full bg-[#121622] border border-[#fbbf24] font-pixel-display text-[8px] text-[#fde68a] tabular-nums shadow-md pointer-events-none">
                          {(localMobilePlayer?.reloadRemainingSeconds ?? 0).toFixed(1)}s
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* SHOOT (Independent button when Tap Anywhere is disabled) */}
                {!tapAnywhereShoot && (
                  <div
                    style={{
                      left: `${shootSlot.x}%`,
                      top: `${shootSlot.y}%`,
                      opacity: mobileControlsCfg.opacity,
                      transform: `translate(-50%, -50%) scale(${shootSlot.scale})`,
                    }}
                    className="pointer-events-auto absolute z-20"
                  >
                    <button
                      type="button"
                      aria-label={tx('Atirar', 'Shoot')}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        try {
                          e.currentTarget.setPointerCapture(e.pointerId);
                        } catch {}
                        setShootHeld(true);
                        triggerButtonHaptic(12);
                        if (engineRef.current) {
                          engineRef.current.mouseDown = true;
                        }
                      }}
                      onPointerUp={() => {
                        setShootHeld(false);
                        setShootPopTick((t) => t + 1);
                        if (engineRef.current) {
                          engineRef.current.mouseDown = false;
                        }
                      }}
                      onPointerCancel={() => {
                        setShootHeld(false);
                        if (engineRef.current) {
                          engineRef.current.mouseDown = false;
                        }
                      }}
                      className="relative w-[82px] h-[82px] cursor-pointer touch-none select-none bg-transparent border-0 p-0 flex items-center justify-center"
                    >
                      <div
                        key={shootPopTick}
                        className={`mobile-btn-tactile relative w-full h-full rounded-full border-2 flex items-center justify-center overflow-visible ${
                          shootHeld
                            ? 'mobile-btn-pressed bg-[#ff7235] border-[#ffd480] text-white shadow-[0_0_18px_rgba(255,170,94,0.5),0_2px_0_#260d04]'
                            : isReloading
                              ? 'bg-[#7d3618]/92 border-[#f59e0b] text-[#fff8e7] shadow-[0_4px_0_#260d04]'
                              : shootPopTick > 0
                                ? 'mobile-btn-rebound bg-[#d9531e]/92 border-[#ffaa5e] text-[#fff8e7] shadow-[0_4px_0_#260d04]'
                                : 'bg-[#d9531e]/92 border-[#ffaa5e] text-[#fff8e7] shadow-[0_4px_0_#260d04]'
                        }`}
                      >
                        {/* Radial reload clock sweep overlay */}
                        {isReloading && (
                          <div
                            className="absolute inset-0 rounded-full pointer-events-none"
                            style={{
                              background: `conic-gradient(rgba(10, 14, 22, 0.55) ${(
                                (1 - reloadProg) *
                                360
                              ).toFixed(1)}deg, rgba(255, 212, 128, 0.14) 0deg)`,
                            }}
                          />
                        )}

                        {/* Reload-complete flash ring */}
                        {reloadReadyPopTick > 0 && (
                          <div
                            key={reloadReadyPopTick}
                            className="mobile-reload-pop absolute -inset-1 rounded-full border-2 border-[#6ee7b7] pointer-events-none"
                          />
                        )}

                        {/* Circular SVG Progress Ring (Reload / Bow Draw) */}
                        {(isReloading || bowProg > 0) && (
                          <svg
                            viewBox="0 0 84 84"
                            className="absolute -inset-[3px] w-[calc(100%+6px)] h-[calc(100%+6px)] -rotate-90 pointer-events-none"
                          >
                            <circle
                              cx="42"
                              cy="42"
                              r={ringRadius}
                              fill="none"
                              stroke="rgba(12, 16, 26, 0.55)"
                              strokeWidth="5"
                            />
                            <circle
                              cx="42"
                              cy="42"
                              r={ringRadius}
                              fill="none"
                              stroke={
                                bowProg > 0
                                  ? '#7dd3fc'
                                  : reloadProg > 0.8
                                    ? '#6ee7b7'
                                    : '#fbbf24'
                              }
                              strokeWidth="5"
                              strokeLinecap="round"
                              strokeDasharray={ringCircumference}
                              strokeDashoffset={ringDashOffset}
                            />
                          </svg>
                        )}

                        <div className="relative z-10 flex items-center justify-center text-[#fff8e7]">
                          <PixelCrosshairIcon size={46} />
                        </div>

                        {/* Reload Remaining Timer Badge */}
                        {isReloading && (localMobilePlayer?.reloadRemainingSeconds ?? 0) > 0.05 && (
                          <span className="absolute -bottom-2 px-1.5 py-0.5 rounded-full bg-[#121622] border border-[#fbbf24] font-pixel-display text-[8px] text-[#fde68a] tabular-nums shadow-md pointer-events-none">
                            {(localMobilePlayer?.reloadRemainingSeconds ?? 0).toFixed(1)}s
                          </span>
                        )}
                      </div>
                    </button>
                  </div>
                )}
              </div>
            );
          })()}

        {/* Title Screen Overlay — Clean Side-Aligned Horror Comic Menu */}
        {hud.status === 'TITLE' &&
          !showSettings &&
          !mobileLayoutEditorOpen &&
          !mobileArenaPreviewOpen &&
          (!setupModalMode || setupModalMode === 'level_map') &&
          !showSavedArenas &&
          !lanModalOpen &&
          !lanBrowserNoticeOpen && (
          <div
            data-nav-scope={!isLevelMapOpen ? 'active' : undefined}
            className={`pointer-events-auto absolute inset-0 flex items-center justify-start bg-gradient-to-r from-[#050608]/82 via-[#050608]/28 to-transparent z-25 overflow-y-auto transition-opacity duration-200 ${
              isShortMobile ? 'py-2 pb-10' : 'py-4'
            } ${
              isLevelMapOpen ? 'opacity-0 pointer-events-none' : 'opacity-100 comic-fade-in'
            }`}
          >
            <div
              style={isMobile ? { paddingLeft: mobileLeftSafe } : undefined}
              className={`flex flex-col items-start text-left w-full ${
                isMobile
                  ? 'max-w-[440px] pl-5 pr-4'
                  : 'max-w-[540px] pl-10 sm:pl-14 md:pl-20 pr-6'
              }`}
            >
              <div className="comic-title-pop">
                <h1
                  className={`font-pixel-display pixel-title-ink comic-cover-float flex flex-col leading-[1.15] text-[#ffd466] -rotate-2 select-none ${
                    isMobile
                      ? isShortMobile
                        ? 'gap-1.5 text-[clamp(1.6rem,4.8vw,2.25rem)]'
                        : 'gap-2 text-[clamp(1.7rem,6.8vw,2.45rem)]'
                      : 'gap-2 sm:gap-2.5 text-[32px] sm:text-[42px] md:text-[50px]'
                  }`}
                >
                  <span>MIDNIGHT</span>
                  <span>GUYS</span>
                </h1>
              </div>

              <div
                className={`${
                  isMobile
                    ? isShortMobile
                      ? 'mt-3.5 gap-2 max-w-[228px]'
                      : 'mt-5 gap-2.5 max-w-[240px]'
                    : 'mt-7 gap-3 max-w-[265px]'
                } flex flex-col items-stretch w-full`}
              >
                <button
                  type="button"
                  data-default-focus="true"
                  onClick={() => openLevelMap('solo')}
                  className={`ui-focusable comic-btn comic-menu-tilt comic-stagger-in comic-d-1 w-full px-5 sm:px-6 bg-[#ff6b21] hover:bg-[#ff7f36] text-[#fff8e7] font-pixel-display tracking-wide cursor-pointer whitespace-nowrap text-left flex items-center justify-between ${
                    isMobile
                      ? isShortMobile
                        ? 'min-h-[40px] py-2 text-[11px]'
                        : 'min-h-[46px] py-2.5 text-[12px]'
                      : 'py-3.5 text-[13px]'
                  }`}
                >
                  <span>{tx('JOGAR SOLO', 'PLAY SOLO')}</span>
                  <PixelPlayIcon size={10} />
                </button>

                {!isMobile && (
                  <button
                    type="button"
                    onClick={() => openLevelMap('coop')}
                    className="ui-focusable comic-btn comic-menu-tilt comic-stagger-in comic-d-2 w-full px-6 py-3 text-[12px] bg-[#215999] hover:bg-[#2a6cb8] text-[#f5fbff] font-pixel-display tracking-wide cursor-pointer whitespace-nowrap text-left flex items-center justify-between"
                  >
                    <span>{tx('JOGAR CO-OP', 'PLAY CO-OP')}</span>
                    <span className="font-pixel-ui text-[9px] text-[#b8deff]">2–4P</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleOpenLanCentral}
                  className={`ui-focusable comic-btn comic-menu-tilt comic-stagger-in comic-d-3 w-full px-5 sm:px-6 bg-[#172336] hover:bg-[#21334d] text-[#d6eeff] font-pixel-display tracking-wide cursor-pointer whitespace-nowrap text-left flex items-center justify-between ${
                    isMobile
                      ? isShortMobile
                        ? 'min-h-[38px] py-2 text-[10.5px]'
                        : 'min-h-[44px] py-2.5 text-[11px]'
                      : 'py-3 text-[11px]'
                  }`}
                >
                  <span>MULTIPLAYER</span>
                  <span className="font-pixel-ui text-[9px] text-[#5ce1ff]">LAN</span>
                </button>

                {filmeCheat && (
                  <button
                    type="button"
                    onClick={() => setCutsceneGalleryOpen(true)}
                    className={`ui-focusable comic-btn comic-menu-tilt comic-stagger-in comic-d-4 w-full px-5 sm:px-6 bg-[#311c48] hover:bg-[#412661] text-[#f4ddff] font-pixel-display tracking-wide cursor-pointer whitespace-nowrap text-left flex items-center justify-between ${
                      isMobile
                        ? isShortMobile
                          ? 'min-h-[36px] py-1.5 text-[10px]'
                          : 'min-h-[42px] py-2 text-[11px]'
                        : 'py-2.5 text-[11px]'
                    }`}
                  >
                    <span>{tx('FILME', 'MOVIE')}</span>
                    <PixelPlayIcon size={9} />
                  </button>
                )}

                <div className={`${isShortMobile ? 'mt-0.5' : 'mt-1.5'} flex items-center gap-2.5 w-full comic-stagger-in comic-d-5`}>
                  <button
                    type="button"
                    onClick={() => setShowSettings(true)}
                    className={`ui-focusable comic-btn flex-1 px-4 bg-[#191d2b]/95 hover:bg-[#262c42] text-[#f7ebd0] font-pixel-ui cursor-pointer whitespace-nowrap text-center ${
                      isMobile
                        ? isShortMobile
                          ? 'min-h-[36px] py-1.5 text-[10.5px]'
                          : 'min-h-[42px] py-2 text-[11px]'
                        : 'py-2.5 text-[11px]'
                    }`}
                  >
                    {tx('OPÇÕES', 'OPTIONS')}
                  </button>
                  {!isMobile && (
                    <button
                      type="button"
                      onClick={async () => {
                        void engineRef.current?.stopLanSession();
                        await quitDesktopApp();
                      }}
                      className="ui-focusable comic-btn px-4 py-2.5 bg-[#4a161c] hover:bg-[#661e26] text-[#ffb8be] font-pixel-ui text-[11px] cursor-pointer whitespace-nowrap"
                    >
                      {tx('SAIR', 'QUIT')}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {titleUnlockToast && (
              <div className="pointer-events-none absolute top-5 left-1/2 -translate-x-1/2 comic-caption comic-halftone-paper comic-toast-in px-5 py-2 z-30 font-pixel-display text-[10px] -rotate-1">
                {titleUnlockToast}
              </div>
            )}

            {/* Bottom-left creator credit & version (secret cheat dialog button) + dev links */}
            <div
              style={isMobile ? { bottom: isShortMobile ? 'calc(max(env(safe-area-inset-bottom, 0px), 4px) + 6px)' : mobileBottomSafe, left: mobileLeftSafe } : undefined}
              className="pointer-events-auto absolute bottom-4 left-4 flex items-center gap-1.5 flex-wrap max-w-[70vw]"
            >
              <button
                type="button"
                onClick={() => {
                  setSecretCheatInput('');
                  setSecretCheatOpen(true);
                }}
                className="text-left font-pixel-ui text-[9.5px] text-[#9aa5bf]/85 hover:text-[#f7ebd0] cursor-pointer bg-[#050608]/65 px-2 py-1 border border-transparent hover:border-[#f7ebd0]/30 transition-colors"
              >
                V1.2.0 &bull; Márcio Rey &copy; 2026
              </button>
              <a
                href="https://github.com/marciorey-Dev/Midnight-Guys"
                target="_blank"
                rel="noopener noreferrer"
                title={tx('GitHub do Midnight Guys', 'Midnight Guys GitHub')}
                aria-label={tx('Abrir GitHub do Midnight Guys', 'Open Midnight Guys GitHub')}
                className="ui-focusable comic-panel-sm px-2 py-1 bg-[#161b24] hover:bg-[#242c3c] text-[#f7ebd0] hover:text-white font-pixel-ui text-[8.5px] flex items-center gap-1 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5"
              >
                <svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <path d="M8 0C3.58 0 0 3.58 0 8a8 8 0 005.47 7.59c.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.6 7.6 0 018 3.87c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0016 8c0-4.42-3.58-8-8-8z" />
                </svg>
                <span>GitHub</span>
              </a>
              <button
                type="button"
                onClick={() => setStoreNotice('steam')}
                title={tx('Steam (em breve)', 'Steam (coming soon)')}
                aria-label={tx('Steam em construção', 'Steam under construction')}
                className="ui-focusable comic-panel-sm px-2 py-1 bg-[#142038] hover:bg-[#1e3154] text-[#c7dcff] hover:text-white font-pixel-ui text-[8.5px] flex items-center gap-1 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5"
              >
                <svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <path d="M8 0a8 8 0 00-7.95 7.12l4.28 1.77a2.24 2.24 0 011.27-.39l1.92-2.78v-.04A3.01 3.01 0 1110.53 8.7h-.07l-2.74 1.96c0 .05.01.1.01.15a2.26 2.26 0 01-4.47.46L.17 9.99A8 8 0 108 0zm-2.4 12.1a1.7 1.7 0 002.27-.86 1.7 1.7 0 00-.85-2.25l-.95-.39a1.28 1.28 0 01.91 2.38 1.27 1.27 0 01-.99-.06l-.39.18zm4.93-5.41a2.01 2.01 0 100-4.02 2.01 2.01 0 000 4.02zm0-.5a1.51 1.51 0 110-3.02 1.51 1.51 0 010 3.02z" />
                </svg>
                <span>Steam</span>
              </button>
              <button
                type="button"
                onClick={() => setStoreNotice('itch')}
                title={tx('itch.io (em breve)', 'itch.io (coming soon)')}
                aria-label={tx('itch.io em construção', 'itch.io under construction')}
                className="ui-focusable comic-panel-sm px-2 py-1 bg-[#3a161b] hover:bg-[#522027] text-[#ffb8be] hover:text-white font-pixel-ui text-[8.5px] flex items-center gap-1 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5"
              >
                <svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <path d="M2.2 2L1 4.4v1.1c0 .9.7 1.6 1.6 1.6.7 0 1.4-.5 1.5-1.2.2.7.8 1.2 1.5 1.2s1.3-.5 1.5-1.2c.2.7.8 1.2 1.5 1.2s1.3-.5 1.5-1.2c.2.7.8 1.2 1.5 1.2.9 0 1.6-.7 1.6-1.6V4.4L13.8 2H2.2zm.7 6.3V14h10.2V8.3c-.4.2-.8.3-1.2.3-.7 0-1.3-.3-1.8-.8-.4.5-1 .8-1.8.8-.7 0-1.4-.3-1.8-.8-.4.5-1.1.8-1.8.8-.4 0-.8-.1-1.2-.3z" />
                </svg>
                <span>itch.io</span>
              </button>
            </div>

            {/* Bottom-right Editor button styled as a crisp comic corner badge */}
            <button
              type="button"
              onClick={() => {
                const nextSeed = generateRandomSeed();
                setEditingPresetId(null);
                setPresetNameInput('');
                setPresets(loadArenaPresets());
                setEditorSeedInput(nextSeed);
                setEditorEraseMode(false);
                setMobileEditorDrawerOpen(false);
                setEditorToolbarOpen(true);
                engineRef.current?.enterEditorMode(undefined, nextSeed);
                setSandboxRules(
                  engineRef.current?.getEditorSandboxRules() ?? getDefaultSandboxRules('forest')
                );
              }}
              style={isMobile ? { bottom: mobileBottomSafe, right: mobileRightSafe } : undefined}
              className={`ui-focusable comic-btn comic-wiggle-hover comic-stagger-in comic-d-4 absolute bottom-4 right-4 px-5 bg-[#1b3629] hover:bg-[#244a38] text-[#a7f7c2] font-pixel-display text-[12px] cursor-pointer whitespace-nowrap flex items-center gap-2.5 rotate-1 hover:rotate-0 ${
                isMobile ? 'min-h-[48px] py-2.5' : 'min-h-[46px] py-2.5'
              }`}
            >
              <PixelGearIcon size={18} />
              <span>EDITOR</span>
            </button>
          </div>
        )}

        {/* Steam / itch.io Coming-Soon Comic Image Modal */}
        {storeNoticeAnim.rendered && storeNoticeAnim.lastValue && hud.status === 'TITLE' && (
          <div
            data-nav-scope={!storeNoticeAnim.closing ? 'active' : undefined}
            onClick={() => setStoreNotice(null)}
            className={`pointer-events-auto absolute inset-0 z-[82] flex items-center justify-center bg-[#04060a]/88 px-4 py-4 ${
              storeNoticeAnim.closing ? 'comic-backdrop-out' : 'comic-backdrop-in'
            }`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`comic-panel comic-halftone-dark ${
                storeNoticeAnim.closing ? 'comic-modal-out' : 'comic-modal-pop'
              } bg-[#141722] px-4 sm:px-5 py-4 w-full max-w-[560px] flex flex-col items-center gap-3 -rotate-1`}
            >
              <div className="w-full flex items-center justify-between gap-2 border-b-[3px] border-[#050608] pb-2">
                <span className="font-comic-display text-[24px] leading-none text-[#ffd466] drop-shadow-[2px_2px_0_#050608]">
                  {storeNoticeAnim.lastValue === 'steam'
                    ? tx('STEAM · EM BREVE', 'STEAM · COMING SOON')
                    : tx('ITCH.IO · EM BREVE', 'ITCH.IO · COMING SOON')}
                </span>
                <button
                  type="button"
                  data-default-focus="true"
                  onClick={() => setStoreNotice(null)}
                  className="ui-focusable comic-carousel-btn px-2.5 py-1 bg-[#e63946] text-[#fff8e7] font-pixel-display text-[10px] cursor-pointer"
                >
                  X
                </button>
              </div>
              <div className="w-full overflow-hidden border-[3px] border-[#050608] shadow-[4px_4px_0_#050608] bg-[#090b10]">
                <img
                  src={emConstrucaoImg}
                  alt={tx('Ainda estamos trabalhando nesta página', 'We are still working on this page')}
                  className="w-full h-auto block object-cover"
                />
              </div>
              <span className="comic-caption px-3 py-1 font-pixel-ui text-[9px] text-center rotate-1">
                {storeNoticeAnim.lastValue === 'steam'
                  ? tx('Página da Steam em desenvolvimento!', 'Steam page in development!')
                  : tx('Página do itch.io em desenvolvimento!', 'itch.io page in development!')}
              </span>
            </div>
          </div>
        )}

        {/* Secret Cheat Input Dialog on Title Screen */}
        {secretCheatAnim.rendered && hud.status === 'TITLE' && (
          <div
            data-nav-scope={!secretCheatAnim.closing ? 'active' : undefined}
            onClick={() => {
              setSecretCheatOpen(false);
              setSecretCheatInput('');
            }}
            className={`pointer-events-auto absolute inset-0 z-[80] flex items-center justify-center bg-[#04060a]/85 px-4 ${
              secretCheatAnim.closing ? 'comic-backdrop-out' : 'comic-backdrop-in'
            }`}
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault();
                const normalized = normalizeCheatInput(secretCheatInput);
                if (normalized === 'fogueira') {
                  toggleAllUnlockedCheat();
                } else if (normalized === 'cardio') {
                  toggleInfiniteHealthCheat();
                } else if (normalized === 'arquiteto') {
                  toggleEditorAllItemsCheat();
                } else if (normalized === 'bb') {
                  toggleSnowmanMusicCheat();
                } else if (normalized === 'esquadrao') {
                  toggleCampaignBotsCheat();
                } else if (normalized === 'ampulheta') {
                  toggleDlcTimeCheat();
                } else if (normalized === 'filme') {
                  toggleFilmeCheat(true);
                } else if (normalized === 'arsenal') {
                  toggleAllWeaponsCheat();
                } else if (normalized === 'autoclick' || normalized === 'auto click') {
                  toggleAutoClickCheat();
                } else if (normalized === 'vanguarda') {
                  toggleVanguardaCheat();
                } else if (
                  normalized === 'nao sei' ||
                  normalized === 'naosei' ||
                  normalized === 'cheat'
                ) {
                  soundEngine.playUiClick();
                  setCheatsListOpen(true);
                } else {
                  const matchedExtra = EXTRA_CHEAT_LIST.find(
                    (c) =>
                      normalizeCheatInput(c.code) === normalized ||
                      normalizeCheatInput(c.code).replace(/\s+/g, '') === normalized.replace(/\s+/g, '')
                  );
                  if (matchedExtra) {
                    toggleExtraCheat(matchedExtra.id);
                  }
                }
                setSecretCheatInput('');
                setSecretCheatOpen(false);
              }}
              className={`comic-panel comic-halftone-dark ${
                secretCheatAnim.closing ? 'comic-modal-out' : 'comic-modal-pop'
              } bg-[#141722] px-5 py-4 w-full max-w-[360px] flex flex-col gap-3 -rotate-1`}
            >
              <span className="font-comic-display text-[22px] text-[#ffd466] text-center drop-shadow-[2px_2px_0_#050608]">
                O QUE VOCÊ TEM A DIZER?
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  autoFocus
                  data-default-focus="true"
                  value={secretCheatInput}
                  onChange={(e) => setSecretCheatInput(e.target.value)}
                  maxLength={32}
                  enterKeyHint="done"
                  className="flex-1 min-w-0 px-3 py-2 bg-[#0a0c12] border-[2.5px] border-[#050608] text-[#f7ebd0] font-pixel-ui text-[11px] outline-none focus:border-[#ffd466]"
                />
                <button
                  type="submit"
                  aria-label="Confirmar"
                  className="comic-carousel-btn px-3 py-2 bg-[#ff6b21] text-[#fff8e7] cursor-pointer flex items-center justify-center"
                >
                  <PixelPlayIcon size={10} />
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Full Cheats Directory Modal (opened by typing "não sei" / "nao sei") */}
        {cheatsListAnim.rendered && hud.status === 'TITLE' && (
          <div
            data-nav-scope={!cheatsListAnim.closing ? 'active' : undefined}
            onClick={() => setCheatsListOpen(false)}
            className={`pointer-events-auto absolute inset-0 z-[82] flex items-center justify-center bg-[#04060a]/88 px-4 ${
              cheatsListAnim.closing ? 'comic-backdrop-out' : 'comic-backdrop-in'
            }`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`comic-panel comic-halftone-dark ${
                cheatsListAnim.closing ? 'comic-modal-out' : 'comic-modal-pop'
              } bg-[#141722] px-4 py-4 w-full max-w-[680px] flex flex-col gap-3`}
            >
              <div className="flex items-center justify-between gap-2 border-b-[3px] border-[#050608] pb-2">
                <span className="font-comic-display text-[24px] leading-none text-[#ffd466] drop-shadow-[2px_2px_0_#050608]">
                  ARQUIVO DE CHEATS
                </span>
                <button
                  type="button"
                  data-default-focus="true"
                  onClick={() => setCheatsListOpen(false)}
                  aria-label="Fechar lista de cheats"
                  className="ui-focusable comic-carousel-btn px-2.5 py-1 bg-[#e63946] text-[#fff8e7] font-pixel-display text-[10px] cursor-pointer"
                >
                  X
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 max-h-[64vh] overflow-y-auto pr-0.5">
                {CHEAT_CATALOG.map((cheat) => {
                  const isActive =
                    cheat.id === 'fogueira'
                      ? Boolean(editorStageProgress.allUnlocked)
                      : cheat.id === 'cardio'
                        ? infiniteHealthCheat
                        : cheat.id === 'arquiteto'
                          ? editorAllItemsCheat
                          : cheat.id === 'boneco_de_neve'
                            ? snowmanMusicCheat
                            : cheat.id === 'esquadrao'
                              ? campaignBotsCheat
                              : cheat.id === 'ampulheta'
                                ? dlcTimeCheat
                                : cheat.id === 'filme'
                                  ? filmeCheat
                                  : cheat.id === 'arsenal'
                                    ? allWeaponsCheat
                                    : cheat.id === 'autoclick'
                                      ? autoClickCheat
                                      : cheat.id === 'vanguarda'
                                        ? vanguardaCheat
                                        : cheat.id !== 'nao_sei'
                                          ? Boolean(extraCheats[cheat.id])
                                          : false;
                  return (
                    <div
                      key={cheat.id}
                      className={`comic-card-reveal aspect-square bg-[#0e111a] border-[2.5px] border-[#050608] shadow-[3px_3px_0_#050608] p-2 flex flex-col items-center justify-between text-center gap-1 transition-transform duration-150 hover:-translate-y-0.5 ${
                        isActive ? 'ring-2 ring-[#5ce085] bg-[#112018]' : ''
                      }`}
                    >
                      <span className="comic-caption px-1.5 py-0.5 font-pixel-display text-[7px] max-w-full truncate -rotate-1">
                        {cheat.code}
                      </span>
                      <span className="font-pixel-ui text-[9px] text-[#f7ebd0] leading-tight px-0.5">
                        {cheat.title}
                      </span>
                      {cheat.hasToggle ? (
                        <button
                          type="button"
                          onClick={() => toggleCheatById(cheat.id, true)}
                          className={`ui-focusable comic-panel-sm w-full py-1.5 font-pixel-display text-[7.5px] cursor-pointer transition-colors ${
                            isActive
                              ? 'bg-[#1f5c35] text-[#d6ffe3]'
                              : 'bg-[#1c2131] text-[#b8bfd4] hover:text-white'
                          }`}
                        >
                          {isActive ? 'LIGADO' : 'DESLIGADO'}
                        </button>
                      ) : (
                        <span className="w-full py-1.5 border-2 border-[#050608] bg-[#1a1f2e] font-pixel-display text-[7.5px] text-[#b8bfd4]">
                          MENU
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setCheatsListOpen(false)}
                className="ui-focusable comic-btn w-full py-2.5 bg-[#24293b] text-[#f7ebd0] hover:text-white font-pixel-display text-[10px] cursor-pointer"
              >
                FECHAR
              </button>
            </div>
          </div>
        )}

        {/* Cutscene Gallery Modal (unlocked by "filme" cheat) */}
        {cutsceneGalleryAnim.rendered && hud.status === 'TITLE' && (
          <div
            data-nav-scope={!cutsceneGalleryAnim.closing ? 'active' : undefined}
            onClick={() => setCutsceneGalleryOpen(false)}
            className={`pointer-events-auto absolute inset-0 z-[84] flex items-center justify-center bg-[#04060a]/88 px-4 ${
              cutsceneGalleryAnim.closing ? 'comic-backdrop-out' : 'comic-backdrop-in'
            }`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`comic-panel comic-scope comic-halftone-dark ${
                cutsceneGalleryAnim.closing ? 'comic-modal-out' : 'comic-modal-pop'
              } bg-[#141722] px-5 py-4 w-full max-w-[560px] flex flex-col gap-3`}
            >
              <div className="flex items-center justify-between gap-2 border-b-[3px] border-[#050608] pb-2">
                <div className="flex items-center gap-2">
                  <span className="comic-caption !bg-[#b873ff] px-2 py-0.5 font-pixel-display text-[7.5px] -rotate-2">
                    {tx('CINE', 'CINEMA')}
                  </span>
                  <span className="font-comic-display text-[26px] leading-none text-[#f3dcff] drop-shadow-[2px_2px_0_#050608]">
                    {tx('CUTSCENES', 'CUTSCENES')}
                  </span>
                </div>
                <button
                  type="button"
                  data-default-focus="true"
                  onClick={() => setCutsceneGalleryOpen(false)}
                  aria-label={tx('Fechar cutscenes', 'Close cutscenes')}
                  className="ui-focusable comic-carousel-btn px-2.5 py-1 bg-[#e63946] text-[#fff8e7] font-pixel-display text-[10px] cursor-pointer"
                >
                  X
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[60vh] overflow-y-auto pr-0.5">
                {getCutsceneCatalog().map((entry) => (
                  <div
                    key={entry.id}
                    className={`comic-card-reveal border-[2.5px] border-[#050608] shadow-[3px_3px_0_#050608] p-2.5 flex items-center justify-between gap-2 transition-transform duration-150 hover:-translate-y-0.5 ${
                      entry.implemented
                        ? 'bg-[#221833]'
                        : 'bg-[#0e111a] opacity-60'
                    }`}
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span
                        className={`font-pixel-display text-[9px] truncate ${
                          entry.implemented ? 'text-[#f7ebd0]' : 'text-[#858d9e]'
                        }`}
                      >
                        {entry.title}
                      </span>
                      <span className="font-pixel-ui text-[8.5px] text-[#c7b3de] truncate">
                        {entry.subtitle}
                      </span>
                    </div>
                    {entry.implemented ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCutsceneGalleryOpen(false);
                          engineRef.current?.playStandaloneCutscene(entry.id);
                        }}
                        className="ui-focusable comic-btn shrink-0 px-2.5 py-1.5 bg-[#6c34a6] text-[#fff8e7] hover:bg-[#8242c4] font-pixel-display text-[8px] cursor-pointer flex items-center gap-1"
                      >
                        <PixelPlayIcon size={8} />
                        <span>{tx('ASSISTIR', 'WATCH')}</span>
                      </button>
                    ) : (
                      <span className="shrink-0 px-2 py-1 border-2 border-[#050608] bg-[#171b26] font-pixel-ui text-[8px] text-[#9aa5bf] flex items-center gap-1">
                        <PixelLockIcon size={9} />
                        <span>{tx('BLOQ.', 'LOCKED')}</span>
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setCutsceneGalleryOpen(false)}
                className="ui-focusable comic-btn w-full py-2.5 bg-[#24293b] text-[#f7ebd0] hover:text-white font-pixel-display text-[10px] cursor-pointer"
              >
                {tx('FECHAR', 'CLOSE')}
              </button>
            </div>
          </div>
        )}

        {/* Unified Match Setup Modal (Solo, Co-op & Custom Level — World Map remains separate) */}
        {setupModalAnim.rendered && (() => {
          const setupModalMode = setupModalAnim.lastValue;
          const isCustomBattle =
            setupModalMode === 'custom' && sandboxRules.gameMode === 'battle';
          const effectiveCoop = !isCustomBattle && matchSetup.mode === 'coop';
          const selectedDlcDef = matchSetup.selectedDlcId
            ? getDlcDefinition(matchSetup.selectedDlcId)
            : null;
          const isDlcSetup = Boolean(selectedDlcDef);
          const allowCoopBots =
            (setupModalMode === 'custom' || (campaignBotsCheat && !isDlcSetup)) && effectiveCoop;
          const allowSoloBots =
            campaignBotsCheat && setupModalMode === 'solo' && !isDlcSetup && !isCustomBattle;
          const touchOnlyCoop = allowCoopBots && isMobile && connectedGamepads.length === 0;
          const coopBots = allowCoopBots
            ? touchOnlyCoop
              ? Math.max(1, matchSetup.coopBotCount ?? 1)
              : (matchSetup.coopBotCount ?? 0)
            : 0;
          const soloBots = allowSoloBots ? (matchSetup.coopBotCount ?? 0) : 0;
          const effectiveCoopCount = effectiveCoop
            ? Math.max(2, Math.min(4, matchSetup.coopPlayerCount))
            : 1;
          const isBotSlotIdx = (idx: number) =>
            allowCoopBots && coopBots > 0 && idx >= effectiveCoopCount - coopBots;
          const battleBotCount = Math.max(1, Math.min(3, sandboxRules.battleBotCount ?? 3)) as 1 | 2 | 3;
          const battleBotDiff: BotDifficulty = sandboxRules.botDifficulty ?? 'medium';
          const hasDlcDurationCheat = dlcTimeCheat;
          const durationChangeUnlocked = isDlcSetup
            ? hasDlcDurationCheat
            : setupModalMode === 'custom' || isDurationChangeUnlocked(editorStageProgress);
          const isGraveyardSetup =
            !isDlcSetup &&
            setupModalMode !== 'custom' &&
            matchSetup.selectedAreaId === 'clearing_1';
          const showDurationButtons = !isGraveyardSetup && (!isDlcSetup || hasDlcDurationCheat);
          const modalDurationOptions = isDlcSetup ? [3, 6, 7, 9, 12, 15] : DURATION_OPTIONS;
          const selectedAreaLabel = selectedDlcDef
            ? selectedDlcDef.title
            : matchSetup.selectedAreaId === 'clearing_1'
              ? `${tx('Cemitério', 'Graveyard')} · ${tx('Nível', 'Level')} ${matchSetup.selectedStage ?? 1}`
              : matchSetup.selectedAreaId === 'heart_3'
                ? `${tx('Cidade', 'City')} · ${tx('Nível', 'Level')} ${matchSetup.selectedStage ?? 1}`
                : `${tx('Fogueira', 'Campfire')} · ${tx('Nível', 'Level')} ${matchSetup.selectedStage ?? 1}`;
          const displayedDurationMinutes = isDlcSetup
            ? hasDlcDurationCheat
              ? matchSetup.durationMinutes
              : matchSetup.selectedDlcId === 'pines_2_dlc_2'
                ? 9
                : 7
            : !durationChangeUnlocked
              ? matchSetup.selectedAreaId === 'heart_3'
                ? 6
                : 3
              : matchSetup.durationMinutes;
          const isDlc3LockedFlowGlobal =
            matchSetup.selectedDlcId === 'pines_2_dlc_3' && setupModalMode !== 'custom';
          const humanCoopCountGlobal = effectiveCoop
            ? Math.max(1, effectiveCoopCount - coopBots)
            : 1;
          const hasLockedCharSelected = effectiveCoop
            ? matchSetup.coopCharacters
                .slice(0, humanCoopCountGlobal)
                .some(
                  (charId, idx) =>
                    !(isDlc3LockedFlowGlobal && idx === 0 && charId === 'red') &&
                    !isCharacterUnlocked(charId, editorStageProgress, vanguardaCheat)
                )
            : !(isDlc3LockedFlowGlobal && matchSetup.soloCharacter === 'red') &&
              !isCharacterUnlocked(matchSetup.soloCharacter, editorStageProgress, vanguardaCheat);

          return (
          <div
            data-nav-scope={!setupModalAnim.closing ? 'active' : undefined}
            className={`pointer-events-auto fixed inset-0 flex items-center justify-center bg-[#050608]/86 backdrop-blur-[2px] z-50 overflow-y-auto ${
              isMobile ? 'px-2 py-1' : 'px-3 sm:px-5 py-3 sm:py-5'
            } ${
              setupModalAnim.closing ? 'comic-backdrop-out' : 'comic-backdrop-in'
            }`}
          >
            <div
              className={`comic-panel comic-halftone-dark ${
                setupModalAnim.closing ? 'comic-modal-out' : 'comic-modal-pop'
              } w-full bg-[#141722] flex flex-col min-h-0 ${
                isMobile
                  ? 'max-w-[760px] max-h-[calc(100%-8px)] px-2.5 py-2 gap-1.5'
                  : 'max-w-[780px] max-h-[calc(100%-32px)] px-3.5 sm:px-5 py-3 sm:py-3.5 gap-2.5'
              }`}
            >
              {/* Clean Comic Header */}
              <div className={`flex items-center justify-between gap-2 border-b-[3px] border-[#050608] shrink-0 ${isMobile ? 'pb-1.5' : 'pb-2'}`}>
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`comic-caption font-pixel-display -rotate-2 shrink-0 ${
                      isMobile ? 'px-1.5 py-0.5 text-[7px]' : 'px-2 py-0.5 text-[8px]'
                    } ${
                      isCustomBattle
                        ? '!bg-[#e63946] !text-[#fff8e7]'
                        : effectiveCoop
                          ? '!bg-[#5ce1ff] !text-[#050608]'
                          : '!bg-[#ffcf70] !text-[#050608]'
                    }`}
                  >
                    {isCustomBattle ? 'PVP' : effectiveCoop ? 'CO-OP' : 'SOLO'}
                  </span>
                  <div className={`flex min-w-0 ${isMobileLandscape ? 'items-baseline gap-2' : 'flex-col'}`}>
                    <h2
                      className={`font-comic-display leading-none tracking-wide truncate ${
                        isMobile ? 'text-[19px]' : 'text-[22px] sm:text-[26px]'
                      } ${
                        isCustomBattle
                          ? 'text-[#ff7878]'
                          : effectiveCoop
                            ? 'text-[#7ce0ff]'
                            : 'text-[#ffd466]'
                      } drop-shadow-[2px_2px_0_#050608]`}
                    >
                      {isCustomBattle
                        ? tx('BATALHA PERSONALIZADA', 'CUSTOM BATTLE')
                        : setupModalMode === 'custom'
                          ? tx('NÍVEL PERSONALIZADO', 'CUSTOM LEVEL')
                          : effectiveCoop
                            ? tx('ESCOLHA SEU ESQUADRÃO', 'CHOOSE YOUR SQUAD')
                            : tx('SELEÇÃO DE PARTIDA', 'MATCH SETUP')}
                    </h2>
                    {setupModalMode !== 'custom' && (
                      <span className={`font-pixel-ui text-[#e8dcc2] truncate ${isMobile ? 'text-[8px]' : 'text-[8.5px] mt-0.5'}`}>
                        {selectedAreaLabel}
                      </span>
                    )}
                  </div>
                </div>
                {setupModalMode === 'custom' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSandboxModalTab(isCustomBattle ? 'rules' : 'zombies');
                      setShowSandboxModal(true);
                    }}
                    className={`comic-btn bg-[#361c38] text-[#f4dcff] hover:text-white font-pixel-ui cursor-pointer flex items-center gap-1 shrink-0 ${
                      isMobile ? 'px-2 py-1 text-[8px]' : 'px-2.5 py-1.5 text-[8.5px]'
                    }`}
                  >
                    <PixelGearIcon size={11} />
                    <span>{isCustomBattle ? tx('REGRAS & BOTS', 'RULES & BOTS') : tx('REGRAS & HORDAS', 'RULES & HORDES')}</span>
                  </button>
                )}
              </div>

              {/* Compact Centered Body */}
              <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 flex flex-col justify-center">
              <div className={`w-full flex flex-col ${isMobile ? 'gap-1.5 py-0' : 'gap-3 py-0.5'}`}>
              <div
                className={`grid items-center ${
                  isMobileLandscape
                    ? 'grid-cols-[minmax(0,1.28fr)_minmax(185px,1fr)] gap-2.5'
                    : isMobile
                      ? 'grid-cols-1 gap-2'
                      : 'grid-cols-1 md:grid-cols-[minmax(0,1.5fr)_minmax(220px,1fr)] gap-3 sm:gap-4'
                }`}
              >
                {/* Left Column: Team & Character Carousel */}
                <div className={`flex flex-col min-w-0 ${isMobile ? 'gap-1.5' : 'gap-2.5'}`}>
                  {/* Custom Mode Sub-toggle */}
                  {setupModalMode === 'custom' && !isCustomBattle && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMatchSetup((prev) => ({ ...prev, mode: 'solo', coopBotCount: 0 }));
                          updateSandboxRules((prev) => ({ ...prev, coopBotCount: 0 }));
                        }}
                        className={`ui-focusable comic-panel-sm ${isMobile ? 'min-h-[34px] py-1' : 'py-1.5'} font-pixel-display text-[9px] cursor-pointer ${
                          matchSetup.mode === 'solo'
                            ? 'bg-[#ff6b21] text-white'
                            : 'bg-[#1c2030] text-[#b8bfd4] hover:text-white'
                        }`}
                      >
                        SOLO (1P)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const nextBots =
                            isMobile && connectedGamepads.length === 0
                              ? (Math.max(1, matchSetup.coopBotCount ?? 1) as 0 | 1 | 2 | 3)
                              : (matchSetup.coopBotCount ?? 0);
                          setMatchSetup((prev) => {
                            const minCount = nextBots > 0 ? Math.min(4, 1 + nextBots) : 2;
                            return {
                              ...prev,
                              mode: 'coop',
                              coopBotCount: nextBots,
                              coopPlayerCount: Math.max(prev.coopPlayerCount, minCount) as 2 | 3 | 4,
                            };
                          });
                          updateSandboxRules((prev) => ({ ...prev, coopBotCount: nextBots }));
                        }}
                        className={`ui-focusable comic-panel-sm ${isMobile ? 'min-h-[34px] py-1' : 'py-1.5'} font-pixel-display text-[9px] cursor-pointer ${
                          matchSetup.mode === 'coop'
                            ? 'bg-[#215999] text-white'
                            : 'bg-[#1c2030] text-[#b8bfd4] hover:text-white'
                        }`}
                      >
                        CO-OP (2–4P)
                      </button>
                    </div>
                  )}

                  {/* Custom Battle Bots Row */}
                  {isCustomBattle && (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex flex-col gap-1">
                        <span className="font-pixel-ui text-[9px] text-[#e8dcc2]">{tx('BOTS ADVERSÁRIOS', 'OPPONENT BOTS')}</span>
                        <div className="grid grid-cols-3 gap-1">
                          {([1, 2, 3] as const).map((cnt) => (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() =>
                                updateSandboxRules((prev) => ({ ...prev, battleBotCount: cnt }))
                              }
                              className={`ui-focusable comic-panel-sm ${isMobile ? 'min-h-[40px]' : 'py-1.5'} font-pixel-display text-[9px] cursor-pointer ${
                                battleBotCount === cnt
                                  ? 'bg-[#b82532] text-white'
                                  : 'bg-[#1c2030] text-[#b8bfd4] hover:text-white'
                              }`}
                            >
                              {cnt} {cnt === 1 ? 'BOT' : 'BOTS'}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="font-pixel-ui text-[9px] text-[#e8dcc2]">
                          {tx('PERFORMANCE DOS BOTS', 'BOT PERFORMANCE')}
                        </span>
                        <div className="grid grid-cols-4 gap-1">
                          {(
                            [
                              { id: 'easy', label: tx('FÁCIL', 'EASY') },
                              { id: 'medium', label: tx('MÉDIO', 'MEDIUM') },
                              { id: 'hard', label: tx('DIFÍCIL', 'HARD') },
                              { id: 'extreme', label: tx('EXTREMO', 'EXTREME') },
                            ] as const
                          ).map((lvl) => (
                            <button
                              key={lvl.id}
                              type="button"
                              onClick={() =>
                                updateSandboxRules((prev) => ({ ...prev, botDifficulty: lvl.id }))
                              }
                              className={`ui-focusable comic-panel-sm ${isMobile ? 'min-h-[38px]' : 'py-1.5'} px-1 font-pixel-ui text-[8px] cursor-pointer ${
                                battleBotDiff === lvl.id
                                  ? 'bg-[#5d2666] text-white'
                                  : 'bg-[#1c2030] text-[#b8bfd4] hover:text-white'
                              }`}
                            >
                              {lvl.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Co-op Exclusive Row: Player Count, Bots & Friendly Fire */}
                  {effectiveCoop && (
                    <div className="flex flex-col gap-1.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        <div className="flex flex-col gap-1">
                          <span className="font-pixel-ui text-[9px] text-[#e8dcc2]">{tx('JOGADORES', 'PLAYERS')}</span>
                          <div className="grid grid-cols-3 gap-1">
                            {([2, 3, 4] as const).map((count) => {
                              const disabledOnTouch = touchOnlyCoop && count !== 1 + coopBots;
                              return (
                                <button
                                  key={count}
                                  type="button"
                                  disabled={disabledOnTouch}
                                  onClick={() => handleCoopPlayerCountChange(count)}
                                  className={`ui-focusable comic-panel-sm ${isMobile ? 'min-h-[40px]' : 'py-1.5'} font-pixel-display text-[9px] ${
                                    disabledOnTouch
                                      ? 'bg-[#0e1017] text-[#555c6e] cursor-not-allowed opacity-60'
                                      : effectiveCoopCount === count
                                        ? 'bg-[#215999] text-white cursor-pointer'
                                        : 'bg-[#1c2030] text-[#b8bfd4] hover:text-white cursor-pointer'
                                  }`}
                                >
                                  {count}P
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex flex-col gap-1">
                          <span className="font-pixel-ui text-[9px] text-[#e8dcc2]">{tx('FOGO AMIGO', 'FRIENDLY FIRE')}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setMatchSetup((prev) => ({ ...prev, friendlyFire: !prev.friendlyFire }))
                            }
                            className={`ui-focusable comic-panel-sm ${isMobile ? 'min-h-[40px]' : 'py-1.5'} px-2 font-pixel-ui text-[9px] cursor-pointer ${
                              matchSetup.friendlyFire
                                ? 'bg-[#b82532] text-white'
                                : 'bg-[#1c2030] text-[#b8bfd4] hover:text-white'
                            }`}
                          >
                            {matchSetup.friendlyFire ? tx('LIGADO', 'ON') : tx('DESLIGADO', 'OFF')}
                          </button>
                        </div>
                      </div>

                      {allowCoopBots && (
                        <div className="grid grid-cols-1 gap-1.5 bg-[#0e111a] border-2 border-[#050608] p-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-pixel-ui text-[8.5px] text-[#e9c8ff]">
                              {tx('BOTS ALIADOS', 'ALLY BOTS')}
                            </span>
                            <div className="flex items-center gap-1">
                              {(touchOnlyCoop ? ([1, 2, 3] as const) : ([0, 1, 2, 3] as const)).map(
                                (cnt) => (
                                  <button
                                    key={cnt}
                                    type="button"
                                    onClick={() => handleCoopBotCountChange(cnt)}
                                    className={`ui-focusable px-2 py-1 font-pixel-display text-[8px] border-2 border-[#050608] cursor-pointer ${
                                      coopBots === cnt
                                        ? 'bg-[#6b2f78] text-white'
                                        : 'bg-[#1c2030] text-[#9fa6b8] hover:text-white'
                                    }`}
                                  >
                                    {cnt === 0 ? 'OFF' : cnt}
                                  </button>
                                )
                              )}
                            </div>
                          </div>

                          {coopBots > 0 && (
                            <div className="grid grid-cols-4 gap-1">
                              {(
                                [
                                  { id: 'easy', label: tx('FÁCIL', 'EASY') },
                                  { id: 'medium', label: tx('MÉDIO', 'MEDIUM') },
                                  { id: 'hard', label: tx('DIFÍCIL', 'HARD') },
                                  { id: 'extreme', label: tx('EXTREMO', 'EXTREME') },
                                ] as const
                              ).map((lvl) => (
                                <button
                                  key={lvl.id}
                                  type="button"
                                  onClick={() => {
                                    setMatchSetup((prev) => ({ ...prev, botDifficulty: lvl.id }));
                                    if (setupModalMode === 'custom') {
                                      updateSandboxRules((prev) => ({ ...prev, botDifficulty: lvl.id }));
                                    }
                                  }}
                                  className={`ui-focusable py-1 px-1 font-pixel-ui text-[7.5px] border-2 border-[#050608] cursor-pointer ${
                                    (matchSetup.botDifficulty ?? 'medium') === lvl.id
                                      ? 'bg-[#4f2661] text-[#f4dcff]'
                                      : 'bg-[#1c2030] text-[#8d94a6] hover:text-white'
                                  }`}
                                >
                                  {lvl.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {allowSoloBots && (
                    <div className="grid grid-cols-1 gap-1.5 bg-[#0e111a] border-2 border-[#050608] p-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-pixel-ui text-[8.5px] text-[#e9c8ff]">
                          {tx('BOTS ALIADOS', 'ALLY BOTS')}
                        </span>
                        <div className="flex items-center gap-1">
                          {([0, 1, 2, 3] as const).map((cnt) => (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() =>
                                setMatchSetup((prev) => ({ ...prev, coopBotCount: cnt }))
                              }
                              className={`ui-focusable px-2 py-1 font-pixel-display text-[8px] border-2 border-[#050608] cursor-pointer ${
                                soloBots === cnt
                                  ? 'bg-[#6b2f78] text-white'
                                  : 'bg-[#1c2030] text-[#9fa6b8] hover:text-white'
                              }`}
                            >
                              {cnt === 0 ? 'OFF' : cnt}
                            </button>
                          ))}
                        </div>
                      </div>

                      {soloBots > 0 && (
                        <div className="grid grid-cols-4 gap-1">
                          {(
                            [
                              { id: 'easy', label: tx('FÁCIL', 'EASY') },
                              { id: 'medium', label: tx('MÉDIO', 'MEDIUM') },
                              { id: 'hard', label: tx('DIFÍCIL', 'HARD') },
                              { id: 'extreme', label: tx('EXTREMO', 'EXTREME') },
                            ] as const
                          ).map((lvl) => (
                            <button
                              key={lvl.id}
                              type="button"
                              onClick={() =>
                                setMatchSetup((prev) => ({ ...prev, botDifficulty: lvl.id }))
                              }
                              className={`ui-focusable py-1 px-1 font-pixel-ui text-[7.5px] border-2 border-[#050608] cursor-pointer ${
                                (matchSetup.botDifficulty ?? 'medium') === lvl.id
                                  ? 'bg-[#4f2661] text-[#f4dcff]'
                                  : 'bg-[#1c2030] text-[#8d94a6] hover:text-white'
                              }`}
                            >
                              {lvl.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Character Selection — Horror Comic Horizontal Carousel */}
                  {(() => {
                    const isDlc3LockedFlow =
                      matchSetup.selectedDlcId === 'pines_2_dlc_3' && setupModalMode !== 'custom';
                    const isDlc3ForcedSlot =
                      isDlc3LockedFlow && (!effectiveCoop || activeCoopSlot === 0);
                    const totalChars = CHARACTER_LIST.length;
                    const activeCharIdForCarousel = effectiveCoop
                      ? matchSetup.coopCharacters[activeCoopSlot] ?? matchSetup.soloCharacter
                      : matchSetup.soloCharacter;
                    const currentIdx = Math.max(
                      0,
                      CHARACTER_LIST.findIndex((c) => c.id === activeCharIdForCarousel)
                    );
                    const prevIdx = (currentIdx - 1 + totalChars) % totalChars;
                    const nextIdx = (currentIdx + 1) % totalChars;

                    const isBotSlotActive = effectiveCoop && isBotSlotIdx(activeCoopSlot);
                    const humanCoopCount = effectiveCoop
                      ? Math.max(1, effectiveCoopCount - coopBots)
                      : 1;

                    const getCharMeta = (char: (typeof CHARACTER_LIST)[number]) => {
                      const displayChar =
                        isDlc3LockedFlow && char.id === 'red' ? PLAYER_COLORS.jessica : char;
                      const soloSelected = !effectiveCoop && matchSetup.soloCharacter === char.id;
                      const coopOwnerIdx = effectiveCoop
                        ? matchSetup.coopCharacters
                            .slice(0, humanCoopCount)
                            .findIndex((c) => c === char.id)
                        : -1;
                      const isUnlocked =
                        (isDlc3LockedFlow && char.id === 'red') ||
                        isCharacterUnlocked(char.id, editorStageProgress, vanguardaCheat);
                      const isLockedByOtherCoop =
                        effectiveCoop &&
                        !isBotSlotActive &&
                        coopOwnerIdx !== -1 &&
                        coopOwnerIdx !== activeCoopSlot;
                      const isDlc3ForcedP1 = isDlc3ForcedSlot && char.id !== 'red';
                      const isDisabled = isBotSlotActive || isLockedByOtherCoop || isDlc3ForcedP1;
                      const badgeLabel = !effectiveCoop
                        ? soloSelected
                          ? 'P1'
                          : null
                        : coopOwnerIdx !== -1
                          ? `P${coopOwnerIdx + 1}`
                          : null;
                      return {
                        displayChar,
                        isDisabled,
                        isUnlocked,
                        badgeLabel,
                        coopOwnerIdx,
                        soloSelected,
                      };
                    };

                    const selectChar = (charId: PlayerColorId) => {
                      if (isBotSlotActive) return;
                      if (isCustomBattle) {
                        setMatchSetup((prev) => ({ ...prev, soloCharacter: charId }));
                      } else {
                        handleSelectCharacter(charId);
                      }
                    };

                    const cycleCharacter = (dir: -1 | 1) => {
                      if (isDlc3ForcedSlot || isBotSlotActive) return;
                      for (let step = 1; step < totalChars; step += 1) {
                        const candidate =
                          CHARACTER_LIST[(currentIdx + dir * step + totalChars * 2) % totalChars];
                        if (!getCharMeta(candidate).isDisabled) {
                          setCharCarouselDir(dir < 0 ? 'right' : 'left');
                          selectChar(candidate.id);
                          return;
                        }
                      }
                    };

                    const currChar = CHARACTER_LIST[currentIdx];
                    const prevChar = CHARACTER_LIST[prevIdx];
                    const nextChar = CHARACTER_LIST[nextIdx];
                    const currMeta = getCharMeta(currChar);
                    const prevMeta = getCharMeta(prevChar);
                    const nextMeta = getCharMeta(nextChar);

                    const showMobilePeeks = !isMobile || (isMobileLandscape && viewportSize.width >= 700);
                    return (
                      <div className={`flex flex-col ${isMobile ? 'gap-1' : 'gap-2'}`}>
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className={`font-pixel-ui text-[#ffd466] ${isMobile ? 'text-[8px]' : 'text-[9px]'}`}>
                            {effectiveCoop
                              ? `${tx('PERSONAGEM', 'CHARACTER')} · ${
                                  isBotSlotActive
                                    ? `B${activeCoopSlot + 1} (${tx('ALEATÓRIO', 'RANDOM')})`
                                    : `P${activeCoopSlot + 1}`
                                }`
                              : tx('PERSONAGEM', 'CHARACTER')}
                          </span>

                          {effectiveCoop && (
                            <div className="flex items-center gap-1">
                              {Array.from({ length: effectiveCoopCount }).map((_, idx) => {
                                const charColor = PLAYER_COLORS[matchSetup.coopCharacters[idx]]?.uiHex;
                                const activeSlot = activeCoopSlot === idx;
                                const slotIsBot = isBotSlotIdx(idx);
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    title={
                                      slotIsBot
                                        ? tx(
                                            `Bot B${idx + 1}: escolhe personagem aleatório no início da partida`,
                                            `Bot B${idx + 1}: picks a random character at match start`
                                          )
                                        : tx(`Jogador P${idx + 1}`, `Player P${idx + 1}`)
                                    }
                                    onClick={() => setActiveCoopSlot(idx)}
                                    className={`ui-focusable px-2 py-0.5 font-pixel-display text-[9px] border-2 border-[#050608] cursor-pointer flex items-center gap-1 ${
                                      activeSlot
                                        ? slotIsBot
                                          ? 'bg-[#c084fc] text-[#050608] shadow-[2px_2px_0_#050608]'
                                          : 'bg-[#ffcf70] text-[#050608] shadow-[2px_2px_0_#050608]'
                                        : slotIsBot
                                          ? 'bg-[#2a1936] text-[#e9c8ff] hover:text-white'
                                          : 'bg-[#1c2030] text-[#c7cedf] hover:text-white'
                                    }`}
                                  >
                                    {slotIsBot ? (
                                      <PixelDiceIcon size={9} />
                                    ) : (
                                      <span
                                        className="inline-block w-2 h-2 border border-[#050608]"
                                        style={{ backgroundColor: charColor }}
                                      />
                                    )}
                                    {slotIsBot ? `B${idx + 1}` : `P${idx + 1}`}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Carousel Stage */}
                        {isBotSlotActive ? (
                          <div className={`relative flex items-center justify-center select-none ${isMobile ? 'py-0.5' : 'py-1.5'}`}>
                            <div
                              className={`comic-panel comic-halftone-dark relative flex flex-col items-center bg-[#1c2131] -rotate-1 ${
                                isMobile
                                  ? isMobileLandscape
                                    ? 'p-1.5 w-[118px]'
                                    : 'p-2 w-[136px]'
                                  : 'p-2.5 w-[178px]'
                              }`}
                              style={{
                                boxShadow: '5px 5px 0 #050608, 0 0 0 2px #c084fc',
                              }}
                            >
                              <div className="absolute top-0 left-0 right-0 h-1.5 border-b-2 border-[#050608] bg-[#c084fc]" />
                              <span className="comic-badge-pop absolute -top-2.5 -left-2 z-10 px-2 py-0.5 font-pixel-display text-[8px] leading-none text-[#050608] border-2 border-[#050608] shadow-[2px_2px_0_#050608] bg-[#c084fc] -rotate-6">
                                B{activeCoopSlot + 1}
                              </span>
                              <div className="w-full aspect-square bg-[#0b0e16]/85 border-2 border-[#050608] flex flex-col items-center justify-center gap-1.5 px-1.5 text-center mt-1">
                                <div className={`${isMobile ? 'p-1.5' : 'p-2.5'} bg-[#2a1936] border-2 border-[#050608] text-[#e9c8ff] shadow-[2px_2px_0_#050608]`}>
                                  <PixelDiceIcon size={isMobile ? 20 : 26} />
                                </div>
                                <span className={`font-pixel-ui text-[#e9c8ff] leading-tight ${isMobile ? 'text-[6.5px]' : 'text-[7.5px]'}`}>
                                  {tx('ALEATÓRIO AO INICIAR', 'RANDOM ON START')}
                                </span>
                              </div>
                              <div className={`comic-caption w-[108%] -mb-1 text-center rotate-1 ${isMobile ? 'mt-1 py-0.5 px-1.5' : 'mt-1.5 py-1 px-2'}`}>
                                <span className={`font-comic-display leading-none tracking-wide block truncate text-[#050608] ${isMobile ? 'text-[15px]' : 'text-[20px] sm:text-[22px]'}`}>
                                  {tx('ALEATÓRIO', 'RANDOM')}
                                </span>
                              </div>
                            </div>
                          </div>
                        ) : (
                        <div
                          onKeyDown={(e) => {
                            if (e.key === 'ArrowLeft') {
                              e.preventDefault();
                              cycleCharacter(-1);
                            } else if (e.key === 'ArrowRight') {
                              e.preventDefault();
                              cycleCharacter(1);
                            }
                          }}
                          className={`relative flex items-center justify-center select-none ${isMobile ? 'gap-1.5 py-0.5' : 'gap-1.5 sm:gap-2.5 py-1.5'}`}
                        >
                          {/* Previous Arrow */}
                          <button
                            type="button"
                            disabled={isDlc3ForcedSlot}
                            onClick={() => cycleCharacter(-1)}
                            aria-label={tx('Personagem anterior', 'Previous character')}
                            className={`ui-focusable comic-carousel-btn shrink-0 flex items-center justify-center font-comic-display leading-none ${
                              isDlc3ForcedSlot
                                ? 'bg-[#141722] text-[#4b5368] cursor-not-allowed opacity-50'
                                : 'bg-[#f7ebd0] hover:bg-[#ffd466] text-[#050608] cursor-pointer'
                            } ${isMobile ? 'w-9 h-11 text-[22px]' : 'w-9 h-14 text-[26px]'}`}
                          >
                            &lsaquo;
                          </button>

                          {/* Left Peek Card */}
                          {showMobilePeeks && (
                          <button
                            type="button"
                            disabled={prevMeta.isDisabled}
                            onClick={() => {
                              if (!prevMeta.isDisabled) {
                                setCharCarouselDir('right');
                                selectChar(prevChar.id);
                              }
                            }}
                            aria-label={tx(`Selecionar ${prevMeta.displayChar.name}`, `Select ${prevMeta.displayChar.name}`)}
                            className={`hidden sm:flex relative flex-col items-center justify-center aspect-[4/4.4] bg-[#0e111a] border-2 border-[#050608] shadow-[3px_3px_0_#050608] p-1 -rotate-6 comic-peek-card overflow-hidden shrink-0 ${
                              isMobile ? 'w-[58px]' : 'w-[76px] md:w-[84px]'
                            } ${
                              prevMeta.isDisabled
                                ? 'opacity-30 grayscale cursor-not-allowed'
                                : !prevMeta.isUnlocked
                                  ? 'opacity-45 grayscale hover:opacity-75 hover:-rotate-2 cursor-pointer'
                                  : 'opacity-60 grayscale hover:grayscale-0 hover:-rotate-2 cursor-pointer'
                            }`}
                          >
                            <div className="w-full flex-1 min-h-0 flex items-end justify-center overflow-hidden">
                              <CharacterPortrait
                                colorId={prevMeta.displayChar.id}
                                className="w-full h-full"
                              />
                            </div>
                            {!prevMeta.isUnlocked && (
                              <span className="absolute top-0.5 left-0.5 p-0.5 bg-[#0e111a]/90 text-[#ffd466] border border-[#050608]">
                                <PixelLockIcon size={8} />
                              </span>
                            )}
                            {prevMeta.badgeLabel && (
                              <span
                                className="absolute top-0.5 right-0.5 px-1 font-pixel-display text-[6.5px] leading-tight text-[#050608] border border-[#050608]"
                                style={{ backgroundColor: prevMeta.displayChar.uiHex }}
                              >
                                {prevMeta.badgeLabel}
                              </span>
                            )}
                          </button>
                          )}

                          {/* Active Featured Comic Poster Card */}
                          <div
                            key={`${activeCoopSlot}-${currMeta.displayChar.id}`}
                            className={`comic-panel comic-halftone-warm relative flex flex-col items-center bg-[#1c2131] shrink-0 -rotate-1 ${
                              isMobile
                                ? isMobileLandscape
                                  ? 'p-1.5 w-[118px]'
                                  : 'p-1.5 w-[138px]'
                                : 'p-2 sm:p-2.5 w-[158px] sm:w-[178px]'
                            } ${
                              charCarouselDir === 'left'
                                ? 'comic-carousel-in-left'
                                : charCarouselDir === 'right'
                                  ? 'comic-carousel-in-right'
                                  : ''
                            }`}
                            style={{
                              boxShadow: `5px 5px 0 #050608, 0 0 0 2px ${
                                currMeta.isUnlocked ? currMeta.displayChar.uiHex : '#4b5368'
                              }`,
                            }}
                          >
                            {/* Top Player Accent Strip */}
                            <div
                              className="absolute top-0 left-0 right-0 h-1.5 border-b-2 border-[#050608]"
                              style={{ backgroundColor: currMeta.displayChar.uiHex }}
                            />

                            {currMeta.badgeLabel && (
                              <span
                                className="comic-badge-pop absolute -top-2.5 -left-2 z-10 px-2 py-0.5 font-pixel-display text-[8px] leading-none text-[#050608] border-2 border-[#050608] shadow-[2px_2px_0_#050608] -rotate-6"
                                style={{ backgroundColor: currMeta.displayChar.uiHex }}
                              >
                                {currMeta.badgeLabel}
                              </span>
                            )}

                            <div className="relative w-full aspect-square bg-[#0b0e16]/85 border-2 border-[#050608] overflow-hidden flex items-end justify-center mt-1">
                              <CharacterPortrait
                                colorId={currMeta.displayChar.id}
                                className={`w-full h-full ${
                                  currMeta.isUnlocked ? '' : 'grayscale brightness-75 opacity-75'
                                }`}
                              />
                              {!currMeta.isUnlocked && (
                                <div className="absolute inset-0 bg-[#050608]/45 flex flex-col items-center justify-center gap-1 px-1.5 text-center">
                                  <div className="p-1 bg-[#141722]/95 border-2 border-[#050608] text-[#ffd466] shadow-[2px_2px_0_#050608]">
                                    <PixelLockIcon size={isMobile ? 12 : 14} />
                                  </div>
                                  <span className="px-1 py-0.5 bg-[#050608]/90 text-[#ffd466] font-pixel-display text-[6.5px] leading-tight">
                                    {tx('BLOQUEADO', 'LOCKED')}
                                  </span>
                                  <span className="px-1 py-0.5 bg-[#141722]/90 border border-[#050608] text-[#e8dcc2] font-pixel-ui text-[6px] leading-tight">
                                    {tx('CIDADE NV. 6', 'CITY LV. 6')}
                                  </span>
                                </div>
                              )}
                            </div>

                            <div className={`comic-caption w-[108%] -mb-1 text-center rotate-1 ${isMobile ? 'mt-1 py-0.5 px-1.5' : 'mt-1.5 py-1 px-2'}`}>
                              <span
                                className={`font-comic-display leading-none tracking-wide block truncate text-[#050608] ${
                                  isMobile ? 'text-[16px]' : 'text-[20px] sm:text-[22px]'
                                }`}
                              >
                                {currMeta.displayChar.name}
                              </span>
                            </div>
                          </div>

                          {/* Right Peek Card */}
                          {showMobilePeeks && (
                          <button
                            type="button"
                            disabled={nextMeta.isDisabled}
                            onClick={() => {
                              if (!nextMeta.isDisabled) {
                                setCharCarouselDir('left');
                                selectChar(nextChar.id);
                              }
                            }}
                            aria-label={tx(`Selecionar ${nextMeta.displayChar.name}`, `Select ${nextMeta.displayChar.name}`)}
                            className={`hidden sm:flex relative flex-col items-center justify-center aspect-[4/4.4] bg-[#0e111a] border-2 border-[#050608] shadow-[3px_3px_0_#050608] p-1 rotate-6 comic-peek-card overflow-hidden shrink-0 ${
                              isMobile ? 'w-[58px]' : 'w-[76px] md:w-[84px]'
                            } ${
                              nextMeta.isDisabled
                                ? 'opacity-30 grayscale cursor-not-allowed'
                                : !nextMeta.isUnlocked
                                  ? 'opacity-45 grayscale hover:opacity-75 hover:rotate-2 cursor-pointer'
                                  : 'opacity-60 grayscale hover:grayscale-0 hover:rotate-2 cursor-pointer'
                            }`}
                          >
                            <div className="w-full flex-1 min-h-0 flex items-end justify-center overflow-hidden">
                              <CharacterPortrait
                                colorId={nextMeta.displayChar.id}
                                className="w-full h-full"
                              />
                            </div>
                            {!nextMeta.isUnlocked && (
                              <span className="absolute top-0.5 left-0.5 p-0.5 bg-[#0e111a]/90 text-[#ffd466] border border-[#050608]">
                                <PixelLockIcon size={8} />
                              </span>
                            )}
                            {nextMeta.badgeLabel && (
                              <span
                                className="absolute top-0.5 right-0.5 px-1 font-pixel-display text-[6.5px] leading-tight text-[#050608] border border-[#050608]"
                                style={{ backgroundColor: nextMeta.displayChar.uiHex }}
                              >
                                {nextMeta.badgeLabel}
                              </span>
                            )}
                          </button>
                          )}

                          {/* Next Arrow */}
                          <button
                            type="button"
                            disabled={isDlc3ForcedSlot}
                            onClick={() => cycleCharacter(1)}
                            aria-label={tx('Próximo personagem', 'Next character')}
                            className={`ui-focusable comic-carousel-btn shrink-0 flex items-center justify-center font-comic-display leading-none ${
                              isDlc3ForcedSlot
                                ? 'bg-[#141722] text-[#4b5368] cursor-not-allowed opacity-50'
                                : 'bg-[#f7ebd0] hover:bg-[#ffd466] text-[#050608] cursor-pointer'
                            } ${isMobile ? 'w-9 h-11 text-[22px]' : 'w-9 h-14 text-[26px]'}`}
                          >
                            &rsaquo;
                          </button>
                        </div>
                        )}

                        {/* Quick-jump Character Indicator Strip */}
                        {!isBotSlotActive && (
                        <div className={`flex items-center justify-center flex-wrap ${isMobile ? 'gap-1 pt-0' : 'gap-1.5 pt-0.5'}`}>
                          {CHARACTER_LIST.map((char, charIdx) => {
                            const meta = getCharMeta(char);
                            const isCurrent = char.id === currChar.id;
                            return (
                              <button
                                key={char.id}
                                type="button"
                                disabled={meta.isDisabled}
                                title={
                                  meta.isUnlocked
                                    ? meta.displayChar.name
                                    : tx(`${meta.displayChar.name} (Bloqueado — Cidade Nv. 6)`, `${meta.displayChar.name} (Locked — City Lv. 6)`)
                                }
                                aria-label={meta.displayChar.name}
                                onClick={() => {
                                  if (!meta.isDisabled && charIdx !== currentIdx) {
                                    setCharCarouselDir(charIdx > currentIdx ? 'left' : 'right');
                                    selectChar(char.id);
                                  }
                                }}
                                className={`ui-focusable relative border-2 border-[#050608] transition-all flex items-center justify-center font-pixel-display text-[7px] ${
                                  isCurrent
                                    ? isMobile
                                      ? 'w-7 h-4 shadow-[2px_2px_0_#050608] -translate-y-0.5 text-[#050608]'
                                      : 'w-9 h-5 shadow-[2px_2px_0_#050608] -translate-y-0.5 text-[#050608]'
                                    : meta.isDisabled
                                      ? isMobile
                                        ? 'w-4 h-3.5 opacity-35 grayscale cursor-not-allowed'
                                        : 'w-5 h-4 opacity-35 grayscale cursor-not-allowed'
                                      : !meta.isUnlocked
                                        ? isMobile
                                          ? 'w-4 h-3.5 opacity-50 grayscale hover:opacity-80 cursor-pointer text-[#050608]'
                                          : 'w-5 h-4 opacity-50 grayscale hover:opacity-80 cursor-pointer text-[#050608]'
                                        : isMobile
                                          ? 'w-5 h-3.5 opacity-80 hover:opacity-100 cursor-pointer'
                                          : 'w-6 h-4 opacity-80 hover:opacity-100 cursor-pointer'
                                }`}
                                style={{ backgroundColor: meta.displayChar.uiHex }}
                              >
                                {!meta.isUnlocked && !isCurrent ? (
                                  <PixelLockIcon size={8} />
                                ) : meta.badgeLabel ? (
                                  meta.badgeLabel
                                ) : isCurrent ? (
                                  '•'
                                ) : (
                                  ''
                                )}
                              </button>
                            );
                          })}
                        </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Right Column: Weapons or Battle Rules */}
                <div className="flex flex-col gap-2 min-w-0">
                  {isCustomBattle ? (
                    <>
                      <div className="flex flex-col gap-1">
                        <span className="font-pixel-ui text-[9px] text-[#ffd466]">{tx('REGRA DA BATALHA', 'BATTLE RULE')}</span>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateSandboxRules((prev) => ({ ...prev, battleWinRule: 'timed' }))
                            }
                            className={`ui-focusable comic-panel-sm ${isMobile ? 'min-h-[42px]' : 'py-2'} px-2 font-pixel-display text-[8.5px] cursor-pointer ${
                              (sandboxRules.battleWinRule ?? 'timed') === 'timed'
                                ? 'bg-[#ff6b21] text-white'
                                : 'bg-[#1c2030] text-[#b8bfd4] hover:text-white'
                            }`}
                          >
                            {tx('POR TEMPO (4S)', 'TIMED (4S)')}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateSandboxRules((prev) => ({ ...prev, battleWinRule: 'hardcore' }))
                            }
                            className={`ui-focusable ${isMobile ? 'min-h-[42px]' : 'py-2'} px-2 font-pixel-display text-[8.5px] border-2 cursor-pointer ${
                              sandboxRules.battleWinRule === 'hardcore'
                                ? 'bg-[#6b1d1d] border-[#ff6b6b] text-white'
                                : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                            }`}
                          >
                            HARDCORE
                          </button>
                        </div>
                      </div>

                      {!isMobile && (
                        <div className="flex flex-col gap-1">
                          <span className="font-pixel-ui text-[9px] text-[#ffcf70]">{tx('PONTARIA', 'AIMING')}</span>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                updateSandboxRules((prev) => ({ ...prev, battleAimPolicy: 'manual' }))
                              }
                              className={`ui-focusable py-2 px-2 font-pixel-ui text-[8.5px] border-2 cursor-pointer ${
                                (sandboxRules.battleAimPolicy ?? 'nearest') === 'manual'
                                  ? 'bg-[#202638] border-[#7dd3fc] text-white'
                                  : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                              }`}
                            >
                              {tx('PONTARIA MANUAL', 'MANUAL AIM')}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateSandboxRules((prev) => ({ ...prev, battleAimPolicy: 'nearest' }))
                              }
                              className={`ui-focusable py-2 px-2 font-pixel-ui text-[8.5px] border-2 cursor-pointer ${
                                (sandboxRules.battleAimPolicy ?? 'nearest') === 'nearest'
                                  ? 'bg-[#202638] border-[#7dd3fc] text-white'
                                  : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                              }`}
                            >
                              {tx('ALVO MAIS PRÓXIMO', 'NEAREST TARGET')}
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="bg-[#12151e] border border-[#2a3040] px-2.5 py-2 font-pixel-ui text-[8.5px] text-[#9fa6b8] leading-relaxed">
                        {tx(
                          'Todos começam com Pistola Inicial + Machado e evoluem quebrando os barris da sua arena.',
                          'Everyone starts with Starter Pistol + Axe and upgrades by breaking barrels in their arena.'
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                  {(() => {
                    const isDlc3FixedWeapon =
                      matchSetup.selectedDlcId === 'pines_2_dlc_3' && setupModalMode !== 'custom';
                    const selectedW1: WeaponId = isDlc3FixedWeapon
                      ? 'starter'
                      : effectiveCoop
                        ? matchSetup.coopWeapons?.[activeCoopSlot] ?? 'starter'
                        : matchSetup.soloWeapon ?? 'starter';
                    const activeCharId = effectiveCoop
                      ? matchSetup.coopCharacters[activeCoopSlot] ?? matchSetup.soloCharacter
                      : matchSetup.soloCharacter;
                    const isBotWeaponSlot = effectiveCoop && isBotSlotIdx(activeCoopSlot);
                    const p1ColorHex = isBotWeaponSlot
                      ? '#c084fc'
                      : PLAYER_COLORS[activeCharId]?.uiHex ?? '#e0533c';

                    void weaponUnlockRev;
                    const safeWeaponId = isArmoryWeaponUnlocked(selectedW1)
                      ? selectedW1
                      : 'starter';
                    const def = getWeaponDefinition(safeWeaponId);

                    return (
                      <div className={`flex flex-col ${isMobile ? 'gap-1' : 'gap-2'}`}>
                        <div className="flex items-center justify-between gap-2 shrink-0">
                          <span className={`font-pixel-ui text-[#ffcf70] ${isMobile ? 'text-[8px]' : 'text-[9px]'}`}>
                            {effectiveCoop
                              ? `${tx('ARMA', 'WEAPON')} · ${isBotWeaponSlot ? `B${activeCoopSlot + 1}` : `P${activeCoopSlot + 1}`}`
                              : tx('ARMA', 'WEAPON')}
                          </span>
                          {isDlc3FixedWeapon && (
                            <span className="font-pixel-ui text-[7px] text-[#5ce1ff]">
                              {tx('ARMAS NOS CARROS', 'WEAPONS IN CARS')}
                            </span>
                          )}
                        </div>

                        <div
                          className={`comic-panel comic-halftone-dark relative bg-[#1c2131] flex items-center rotate-1 ${
                            isMobile
                              ? 'px-2 py-2 gap-1.5'
                              : 'px-2 sm:px-3 py-2.5 sm:py-3 gap-2 sm:gap-2.5'
                          }`}
                          style={{
                            boxShadow: `5px 5px 0 #050608, 0 0 0 2px ${p1ColorHex}`,
                          }}
                        >
                          <div
                            className="absolute top-0 left-0 right-0 h-1.5 border-b-2 border-[#050608]"
                            style={{ backgroundColor: p1ColorHex }}
                          />

                          <button
                            type="button"
                            disabled={isDlc3FixedWeapon}
                            onClick={() => handleCycleSlotWeapon(-1)}
                            aria-label={tx('Arma anterior', 'Previous weapon')}
                            className={`ui-focusable comic-carousel-btn font-comic-display text-[22px] leading-none shrink-0 flex items-center justify-center ${
                              isDlc3FixedWeapon
                                ? 'bg-[#141722] text-[#4b5368] cursor-not-allowed opacity-50'
                                : 'bg-[#f7ebd0] hover:bg-[#ffd466] text-[#050608] cursor-pointer'
                            } ${isMobile ? 'w-8 h-11' : 'w-8 h-[56px]'}`}
                          >
                            &lsaquo;
                          </button>

                          <div
                            key={`${activeCoopSlot}-${safeWeaponId}`}
                            className={`flex flex-col items-center justify-center flex-1 min-w-0 pt-1 ${
                              isMobile ? 'gap-1' : 'gap-1.5'
                            } ${
                              weaponSwapDir !== 'none' ? 'comic-weapon-pop' : ''
                            }`}
                          >
                            <div
                              className={`w-full aspect-[64/44] flex items-center justify-center bg-[#0b0e16]/75 border-2 border-[#050608] p-1 ${
                                isMobile ? 'max-w-[96px]' : 'max-w-[116px] sm:max-w-[138px]'
                              }`}
                            >
                              <WeaponIconPreview
                                weaponId={safeWeaponId}
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <span
                              className={`comic-caption px-2 py-0.5 font-comic-display leading-none truncate max-w-full tracking-wide -rotate-1 ${
                                isMobile ? 'text-[14px]' : 'text-[17px] sm:text-[18px]'
                              }`}
                            >
                              {def.name}
                            </span>
                          </div>

                          <button
                            type="button"
                            disabled={isDlc3FixedWeapon}
                            onClick={() => handleCycleSlotWeapon(1)}
                            aria-label={tx('Próxima arma', 'Next weapon')}
                            className={`ui-focusable comic-carousel-btn font-comic-display text-[22px] leading-none shrink-0 flex items-center justify-center ${
                              isDlc3FixedWeapon
                                ? 'bg-[#141722] text-[#4b5368] cursor-not-allowed opacity-50'
                                : 'bg-[#f7ebd0] hover:bg-[#ffd466] text-[#050608] cursor-pointer'
                            } ${isMobile ? 'w-8 h-11' : 'w-8 h-[56px]'}`}
                          >
                            &rsaquo;
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                    </>
                  )}
                </div>
              </div>

              {/* Same-Line Duration & Seed Row */}
              {!isCustomBattle && (
                <div
                  className={`grid items-end border-t border-[#262c3d] ${
                    isMobileLandscape
                      ? `${setupModalMode !== 'custom' && showDurationButtons ? 'grid-cols-2' : 'grid-cols-1'} gap-2 pt-1.5`
                      : `grid-cols-1 ${
                          setupModalMode !== 'custom' && showDurationButtons ? 'sm:grid-cols-2' : ''
                        } ${isMobile ? 'gap-2 pt-1.5' : 'gap-3 pt-2.5'}`
                  }`}
                >
                  {/* Duration Selector */}
                  {showDurationButtons && (
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-pixel-ui text-[9px] text-[#b8b2a2]">{tx('DURAÇÃO', 'DURATION')}</span>
                        {!durationChangeUnlocked && (
                          <span className="font-pixel-ui text-[7.5px] text-[#ffcf70]">
                            {tx('Termine a Cidade para alterar', 'Finish the City to change')}
                          </span>
                        )}
                      </div>
                      {setupModalMode === 'custom' && sandboxRules.endlessSurvival ? (
                        <button
                          type="button"
                          onClick={() =>
                            updateSandboxRules((prev) => ({ ...prev, endlessSurvival: false }))
                          }
                          className={`ui-focusable ${isMobile ? 'min-h-[34px] py-1' : 'py-1.5'} px-2.5 bg-[#38181b] border-2 border-[#ff5959] text-[#ffcf70] font-pixel-ui text-[9px] flex items-center justify-between cursor-pointer`}
                        >
                          <span>{tx('MODO INFINITO', 'ENDLESS MODE')}</span>
                          <span className="text-[8px] text-[#ded6c3]">{tx('TROCAR', 'SWITCH')}</span>
                        </button>
                      ) : (
                        <div
                          className={`grid ${
                            setupModalMode === 'custom' || modalDurationOptions.length === 6
                              ? 'grid-cols-6'
                              : 'grid-cols-5'
                          } gap-1`}
                        >
                          {modalDurationOptions.map((mins) => {
                            const isActiveDuration = displayedDurationMinutes === mins;
                            const isLockedDuration = !durationChangeUnlocked;
                            return (
                              <button
                                key={mins}
                                type="button"
                                disabled={isLockedDuration}
                                title={
                                  isLockedDuration
                                    ? tx('Termine a Cidade para liberar a alteração de duração', 'Finish the City to unlock duration change')
                                    : tx(`Duração de ${mins} minutos`, `${mins}-minute duration`)
                                }
                                onClick={() => {
                                  if (isLockedDuration) return;
                                  setMatchSetup((prev) => ({ ...prev, durationMinutes: mins }));
                                }}
                                className={`ui-focusable ${isMobile ? 'min-h-[34px] py-1' : 'py-1.5'} font-pixel-ui text-[9px] border-2 tabular-nums ${
                                  isActiveDuration
                                    ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                                    : isLockedDuration
                                      ? 'bg-[#0f1219] border-[#252a38] text-[#5c6375] opacity-65 cursor-not-allowed'
                                      : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white cursor-pointer'
                                }`}
                              >
                                {mins}m
                              </button>
                            );
                          })}
                          {setupModalMode === 'custom' && (
                            <button
                              type="button"
                              title={tx('Modo Infinito', 'Endless Mode')}
                              onClick={() =>
                                updateSandboxRules((prev) => ({ ...prev, endlessSurvival: true }))
                              }
                              className={`ui-focusable ${isMobile ? 'min-h-[34px] py-1' : 'py-1.5'} font-pixel-ui text-[10px] border-2 cursor-pointer bg-[#12151e] border-[#32384b] text-[#ff8585] hover:border-[#ff5959] hover:text-white`}
                            >
                              &infin;
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Seed Input + Paste + Generate (Same Horizontal Row as Duration) */}
                  {setupModalMode !== 'custom' && (
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between">
                        <span className="font-pixel-ui text-[9px] text-[#b8b2a2]">SEED</span>
                        {setupSeedNote && (
                          <span className="font-pixel-ui text-[8px] text-[#86d49c]">
                            {setupSeedNote}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={matchSetup.seedText}
                          onChange={(e) =>
                            setMatchSetup((prev) => ({ ...prev, seedText: e.target.value }))
                          }
                          placeholder="Seed..."
                          maxLength={24}
                          className={`ui-focusable flex-1 min-w-0 px-2.5 bg-[#0e1017] border-2 border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] outline-none focus:border-[#ffcf70] ${
                            isMobile ? 'min-h-[34px] py-1' : 'py-1.5'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={handlePasteSetupSeed}
                          title={tx('Colar seed', 'Paste seed')}
                          aria-label={tx('Colar seed', 'Paste seed')}
                          className={`ui-focusable bg-[#1c2230] border-2 border-[#3a435c] text-[#ded6c3] hover:text-white font-pixel-ui text-[9px] cursor-pointer flex items-center justify-center gap-1 ${
                            isMobile ? 'min-w-[36px] min-h-[34px]' : 'px-2 py-1.5'
                          }`}
                        >
                          <PixelCopyIcon size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setMatchSetup((prev) => ({ ...prev, seedText: generateRandomSeed() }))
                          }
                          title={tx('Gerar seed', 'Generate seed')}
                          aria-label={tx('Gerar seed', 'Generate seed')}
                          className={`ui-focusable bg-[#18261e] border-2 border-[#2b4737] text-[#86d49c] hover:text-white font-pixel-ui text-[9px] cursor-pointer flex items-center justify-center gap-1 ${
                            isMobile ? 'min-w-[36px] min-h-[34px]' : 'px-2 py-1.5'
                          }`}
                        >
                          <PixelDiceIcon size={12} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
              </div>
              </div>

              {/* Fixed Bottom Footer for Thumb Access */}
              <div className={`shrink-0 border-t-[3px] border-[#050608] grid grid-cols-2 ${isMobile ? 'pt-1.5 gap-2' : 'pt-2 gap-2.5'}`}>
                <button
                  type="button"
                  onClick={() => {
                    if (setupModalMode === 'solo' || setupModalMode === 'coop') {
                      setSetupModalMode('level_map');
                    } else {
                      setSetupModalMode(null);
                    }
                  }}
                  className={`ui-focusable comic-btn w-full bg-[#24293b] font-pixel-display text-[10px] text-[#f7ebd0] hover:text-white cursor-pointer ${
                    isMobile ? 'min-h-[38px] py-1.5' : 'py-2.5'
                  }`}
                >
                  {tx('VOLTAR', 'BACK')}
                </button>
                <button
                  type="button"
                  data-default-focus="true"
                  onClick={handleStartFromSetupModal}
                  className={`ui-focusable w-full font-pixel-display text-[11px] flex items-center justify-center gap-2 whitespace-nowrap ${
                    hasLockedCharSelected
                      ? 'bg-[#262b3b] border-2 border-[#050608] text-[#9fa6b8] cursor-not-allowed'
                      : 'bg-[#ff6b21] text-[#fff8e7] pixel-btn cursor-pointer'
                  } ${isMobile ? 'min-h-[38px] py-1.5' : 'py-2.5'}`}
                >
                  {hasLockedCharSelected ? (
                    <>
                      <PixelLockIcon size={10} />
                      <span>{tx('BLOQUEADO', 'LOCKED')}</span>
                    </>
                  ) : (
                    <>
                      <PixelPlayIcon size={10} />
                      <span>{tx('JOGAR', 'PLAY')}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
          );
        })()}

        {/* Saved Arenas Modal inside Level Builder (Icon-Based Counts & Touch Targets) */}
        {savedArenasAnim.rendered && (
          <div
            data-nav-scope={!savedArenasAnim.closing ? 'active' : undefined}
            className={`pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#06080d]/92 px-3 sm:px-4 py-3 sm:py-5 z-50 ${
              savedArenasAnim.closing ? 'comic-backdrop-out' : 'comic-backdrop-in'
            }`}
          >
            <div
              className={`comic-panel comic-scope comic-halftone-dark ${
                savedArenasAnim.closing ? 'comic-modal-out' : 'comic-modal-pop'
              } bg-[#141722] px-4 sm:px-6 py-4 w-full max-w-[840px] max-h-[92%] flex flex-col gap-3`}
            >
              <div className="flex items-center justify-between border-b-[3px] border-[#050608] pb-2.5 gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="comic-caption px-2 py-0.5 font-pixel-display text-[7.5px] -rotate-2">
                    EDITOR
                  </span>
                  <h2 className="font-comic-display text-[26px] sm:text-[30px] leading-none text-[#ffd466] drop-shadow-[2px_2px_0_#050608]">
                    {tx('ARENAS SALVAS', 'SAVED ARENAS')} ({presets.length})
                  </h2>
                </div>
                <button
                  type="button"
                  data-default-focus={presets.length === 0 ? 'true' : undefined}
                  onClick={() => {
                    setShowSavedArenas(false);
                    setSavedArenasNotice(null);
                    if (lanPickingMode === 'saved_arenas') setLanPickingMode('none');
                  }}
                  className={`ui-focusable comic-btn px-3 bg-[#24293b] font-pixel-ui text-[10px] text-[#f7ebd0] hover:text-white cursor-pointer ${
                    isMobile ? 'min-h-[44px]' : 'py-1.5'
                  }`}
                >
                  {tx('VOLTAR', 'BACK')}
                </button>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      void openArenasFolder(presets).then((res) => {
                        if (res.presets) setPresets(res.presets);
                        if (res.message) {
                          setSavedArenasNotice(res.message);
                          window.setTimeout(() => setSavedArenasNotice(null), 3200);
                        }
                      });
                    }}
                    className={`ui-focusable px-3 border-2 border-[#050608] shadow-[2px_2px_0_#050608] font-pixel-ui text-[9px] bg-[#2a3146] hover:bg-[#36405c] text-[#ffd466] cursor-pointer ${
                      isMobile ? 'min-h-[40px]' : 'py-1.5'
                    }`}
                  >
                    {tx('ABRIR PASTA', 'OPEN FOLDER')}
                  </button>
                  <button
                    type="button"
                    disabled={presets.length === 0}
                    onClick={() => {
                      const json = exportArenaPresetsJson(presets);
                      const blob = new Blob([json], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `midnight-guys-arenas-${presets.length}.json`;
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      URL.revokeObjectURL(url);
                      setSavedArenasNotice(
                        tx(`Exportado ${presets.length} arena(s)!`, `Exported ${presets.length} arena(s)!`)
                      );
                      window.setTimeout(() => setSavedArenasNotice(null), 2600);
                    }}
                    className={`ui-focusable px-3 border-2 border-[#050608] shadow-[2px_2px_0_#050608] font-pixel-ui text-[9px] ${
                      isMobile ? 'min-h-[40px]' : 'py-1.5'
                    } ${
                      presets.length === 0
                        ? 'bg-[#171a24] text-[#5c6478] cursor-not-allowed'
                        : 'bg-[#1b4d35] hover:bg-[#236646] text-[#a7f7c2] cursor-pointer'
                    }`}
                  >
                    {tx('EXPORTAR .JSON', 'EXPORT .JSON')}
                  </button>
                  <button
                    type="button"
                    onClick={() => importArenaInputRef.current?.click()}
                    className={`ui-focusable px-3 bg-[#214570] hover:bg-[#2c5c94] border-2 border-[#050608] shadow-[2px_2px_0_#050608] font-pixel-ui text-[9px] text-[#d6eeff] cursor-pointer ${
                      isMobile ? 'min-h-[40px]' : 'py-1.5'
                    }`}
                  >
                    {tx('IMPORTAR .JSON', 'IMPORT .JSON')}
                  </button>
                  <input
                    ref={importArenaInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        try {
                          const res = importArenaPresetsFromJson(String(reader.result ?? ''));
                          setPresets(res.presets);
                          setSavedArenasNotice(
                            tx(`${res.added} arena(s) importada(s)!`, `${res.added} arena(s) imported!`)
                          );
                        } catch {
                          setSavedArenasNotice(tx('Arquivo de arena inválido.', 'Invalid arena file.'));
                        }
                        window.setTimeout(() => setSavedArenasNotice(null), 2800);
                      };
                      reader.readAsText(file);
                    }}
                  />
                </div>
                {savedArenasNotice && (
                  <span className="font-pixel-ui text-[8.5px] text-[#86d49c]">
                    {savedArenasNotice}
                  </span>
                )}
              </div>

              <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1">
                {presets.length === 0 ? (
                  <div className="py-10 text-center font-pixel-ui text-[11px] text-[#858d9e]">
                    {tx('Nenhuma arena salva neste dispositivo.', 'No arenas saved on this device.')}
                  </div>
                ) : (
                  presets.map((pr, idx) => {
                    const scenario = pr.layout.scenario ?? pr.layout.sandboxRules?.scenario ?? 'forest';
                    const spawnTotal =
                      pr.layout.zombieSpawns.length +
                      pr.layout.obstacles.filter((o) => o.kind === 'tombstone' && o.isGraveSpawner)
                        .length;
                    return (
                      <div
                        key={pr.id}
                        className="bg-[#12151e] border-2 border-[#2a3040] px-3 py-2 flex items-center justify-between gap-2.5 flex-wrap sm:flex-nowrap"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <PresetThumbnail preset={pr} />
                          <div className="flex flex-col gap-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-pixel-display text-[11px] text-[#ffcf70] truncate">
                                {pr.name}
                              </span>
                              {pr.layout.sandboxRules?.gameMode === 'battle' && (
                                <span className="px-1.5 py-0.5 font-pixel-ui text-[8px] border bg-[#45171b] border-[#ff6b6b] text-[#ffd4d4] shrink-0">
                                  {tx('BATALHA', 'BATTLE')}
                                </span>
                              )}
                              <span
                                className={`px-1.5 py-0.5 font-pixel-ui text-[8px] border shrink-0 flex items-center gap-1 ${
                                  scenario === 'graveyard'
                                    ? 'bg-[#2c192b] border-[#a85ce6] text-[#e9c8ff]'
                                    : scenario === 'city'
                                      ? 'bg-[#192838] border-[#66b8ff] text-[#b8e2ff]'
                                      : 'bg-[#18291f] border-[#2b4737] text-[#86d49c]'
                                }`}
                              >
                                {scenario === 'graveyard' ? (
                                  <PixelSkullIcon size={10} />
                                ) : scenario === 'city' ? (
                                  <PixelTorchIcon size={8} />
                                ) : (
                                  <PixelFlame level={4} size={9} />
                                )}
                                <span>
                                  {scenario === 'graveyard'
                                    ? tx('CEMITÉRIO', 'GRAVEYARD')
                                    : scenario === 'city'
                                      ? tx('CIDADE', 'CITY')
                                      : tx('FLORESTA', 'FOREST')}
                                </span>
                              </span>
                            </div>
                            <div className="flex items-center gap-3 font-pixel-ui text-[9px] text-[#9fa6b8] tabular-nums">
                              <span className="inline-flex items-center gap-1" title={tx('Obstáculos', 'Obstacles')}>
                                <PixelLogIcon size={11} />
                                {pr.layout.obstacles.length}
                              </span>
                              <span className="inline-flex items-center gap-1" title={tx('Itens', 'Items')}>
                                <PixelEmberIcon size={11} />
                                {pr.layout.items.length}
                              </span>
                              <span className="inline-flex items-center gap-1" title="Spawns">
                                <PixelSkullIcon size={11} />
                                {spawnTotal}
                              </span>
                            </div>
                            <span className="font-pixel-ui text-[8.5px] text-[#6d7487] truncate">
                              {pr.layout.seedText || pr.layout.mapSeed}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                          <button
                            type="button"
                            data-default-focus={idx === 0 ? 'true' : undefined}
                            onClick={() => handlePlayPreset(pr)}
                            className={`ui-focusable px-3 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[9px] pixel-btn cursor-pointer flex items-center gap-1 ${
                              isMobile ? 'min-h-[44px]' : 'py-1.5'
                            }`}
                          >
                            <PixelPlayIcon size={9} />
                            <span>{lanPickingMode === 'saved_arenas' ? tx('ESCOLHER', 'CHOOSE') : tx('JOGAR', 'PLAY')}</span>
                          </button>
                          {lanPickingMode !== 'saved_arenas' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleOpenPresetMultiplayer(pr)}
                                className={`ui-focusable px-2.5 bg-[#1b3556] border border-[#6ea8f0] text-[#dbeeff] hover:text-white font-pixel-ui text-[10px] cursor-pointer flex items-center gap-1 ${
                                  isMobile ? 'min-h-[44px]' : 'py-1.5'
                                }`}
                              >
                                <PixelWifiIcon size={11} />
                                <span>MULTIPLAYER</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleLoadPresetInEditor(pr)}
                                className={`ui-focusable px-2.5 bg-[#18261e] border border-[#2b4737] text-[#86d49c] hover:text-white font-pixel-ui text-[10px] cursor-pointer ${
                                  isMobile ? 'min-h-[44px]' : 'py-1.5'
                                }`}
                              >
                                {tx('EDITAR', 'EDIT')}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeletePreset(pr.id)}
                                className={`ui-focusable px-2 bg-[#26181c] border border-[#572e35] text-[#f08585] hover:text-white cursor-pointer flex items-center justify-center ${
                                  isMobile ? 'min-w-[44px] min-h-[44px]' : 'p-1.5'
                                }`}
                                aria-label={tx(`Excluir ${pr.name}`, `Delete ${pr.name}`)}
                                title={tx(`Excluir ${pr.name}`, `Delete ${pr.name}`)}
                              >
                                <PixelTrashIcon size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* Settings Screen Modal (2 Tabs on both Desktop & Mobile: Jogo & Áudio + Controles) */}
        {settingsAnim.rendered && (
          <div
            data-nav-scope={!settingsAnim.closing ? 'active' : undefined}
            className={`pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#040509]/82 overflow-y-auto z-50 ${
              isMobile ? 'px-2 py-1.5' : 'px-3 sm:px-4 py-2 sm:py-3'
            } ${
              settingsAnim.closing ? 'comic-backdrop-out' : 'comic-backdrop-in'
            }`}
          >
            <div
              className={`comic-panel comic-scope comic-halftone-dark ${
                settingsAnim.closing ? 'comic-modal-out' : 'comic-modal-pop'
              } bg-[#141722] w-full max-h-[97%] flex flex-col ${
                isMobile ? 'max-w-[680px] px-3 py-2 gap-1.5' : 'max-w-[880px] px-3.5 sm:px-5 py-3 sm:py-3.5 gap-2.5'
              }`}
            >
              {/* HQ Issue Header */}
              <div className={`flex items-center justify-between border-b-[3px] border-[#050608] shrink-0 gap-2 ${isMobile ? 'pb-1.5' : 'pb-2'}`}>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="comic-caption comic-halftone-paper px-2 py-0.5 font-pixel-display text-[7px] -rotate-2 shrink-0">
                    MANUAL
                  </span>
                  <h2 className={`font-comic-display leading-none text-[#ffd466] drop-shadow-[2px_2px_0_#050608] truncate ${isMobile ? 'text-[22px]' : 'text-[26px] sm:text-[32px]'}`}>
                    {tx('CONFIGURAÇÕES', 'SETTINGS')}
                  </h2>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {settingsTab === 'controls' && controlsSubTab !== 'mobile' && (
                    <button
                      type="button"
                      title={tx('Restaurar apenas os controles padrão', 'Reset controls only to defaults')}
                      onClick={handleResetControlsDefaults}
                      className={`ui-focusable comic-btn px-2.5 bg-[#36171d] font-pixel-ui text-[9px] text-[#ffb0b0] hover:text-white cursor-pointer flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                        isMobile ? 'min-h-[40px]' : 'py-1.5'
                      }`}
                    >
                      <PixelResetIcon size={12} />
                      <span>{tx('RESTAURAR CONTROLES', 'RESET CONTROLS')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    title={tx('Restaurar todas as configurações padrão', 'Restore all default settings')}
                    onClick={handleResetDefaults}
                    className={`ui-focusable comic-btn px-2.5 bg-[#24293b] font-pixel-ui text-[9px] text-[#f7ebd0] hover:text-white cursor-pointer flex items-center gap-1.5 shrink-0 ${
                      isMobile ? 'min-h-[40px]' : 'py-1.5'
                    }`}
                  >
                    <PixelResetIcon size={12} />
                    <span>{tx('PADRÃO', 'DEFAULTS')}</span>
                  </button>
                </div>
              </div>

              {/* Folder Bookmark Tabs + Gamepad LB/RB Hint */}
              <div className="flex items-end justify-between gap-2 shrink-0 -mb-2.5 z-10 px-1">
                <div className="flex items-end gap-1.5">
                  {(
                    [
                      {
                        id: 'game_audio',
                        label: tx('JOGO & ÁUDIO', 'GAME & AUDIO'),
                        icon: <PixelSpeakerIcon muted={settings.muted} size={13} />,
                      },
                      {
                        id: 'controls',
                        label: tx('CONTROLES', 'CONTROLS'),
                        icon: <PixelGamepadIcon size={13} />,
                      },
                    ] as const
                  ).map((tab) => {
                    const active = settingsTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setListeningKey(null);
                          setKeyConflictMsg(null);
                          setListeningGamepad(null);
                          setGamepadConflictMsg(null);
                          setSettingsTab(tab.id);
                        }}
                        className={`ui-focusable comic-bookmark-tab flex items-center gap-1.5 px-3 sm:px-4 ${
                          isMobile ? 'min-h-[40px]' : 'py-2'
                        } font-pixel-display text-[9px] sm:text-[9.5px] cursor-pointer ${
                          active
                            ? 'comic-bookmark-tab-active bg-[#ff6b21] text-[#fff8e7]'
                            : 'bg-[#1b2030] text-[#9fa8be] hover:text-white'
                        }`}
                      >
                        {tab.icon}
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
                {!isMobile && connectedGamepads.length > 0 && (
                  <span className="pb-1 font-pixel-ui text-[7.5px] text-[#9fa8be] whitespace-nowrap">
                    LB / RB
                  </span>
                )}
              </div>

              {/* Comic Page Body */}
              <div className="flex-1 min-h-0 overflow-y-auto border-[3px] border-[#050608] bg-[#0c0f18]/85 p-2.5 sm:p-3 flex flex-col gap-2.5">
                {/* TAB 1: JOGO & ÁUDIO — Asymmetrical 2×2 Comic Page */}
                {settingsTab === 'game_audio' && (
                  <div key="settings-game-audio" className="comic-tab-enter flex flex-col gap-2.5">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                      {/* Panel A: Rádio & Som (Dark Halftone) */}
                      <section className="comic-ink-panel p-3 flex flex-col justify-between gap-2.5 md:col-span-6">
                        <div className="flex items-center justify-between gap-2">
                          <span className="comic-caption px-2 py-0.5 font-pixel-display text-[7.5px] -rotate-1 inline-flex items-center gap-1.5">
                            <PixelSpeakerIcon muted={settings.muted} size={11} />
                            <span>{tx('RÁDIO & SOM', 'RADIO & SOUND')}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setSettings((prev) => ({ ...prev, muted: !prev.muted }))}
                            className={`ui-focusable px-2.5 border-2 border-[#050608] shadow-[2px_2px_0_#050608] font-pixel-display text-[8px] cursor-pointer flex items-center gap-1.5 ${
                              isMobile ? 'min-h-[38px]' : 'py-1'
                            } ${
                              settings.muted
                                ? 'bg-[#b3262e] text-[#ffe5e5] -rotate-2'
                                : 'bg-[#1a3a28] text-[#9ef0bc]'
                            }`}
                          >
                            <PixelSpeakerIcon muted={settings.muted} size={11} />
                            <span>{settings.muted ? tx('MUDO!', 'MUTED!') : tx('ATIVO', 'ACTIVE')}</span>
                          </button>
                        </div>

                        <div className="flex flex-col gap-2">
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center justify-between text-[#f7ebd0]">
                              <span className="font-pixel-ui text-[9px] flex items-center gap-1.5">
                                <PixelMusicNoteIcon size={12} />
                                <span>{tx('MÚSICA', 'MUSIC')}</span>
                              </span>
                              <span className="font-pixel-display text-[9px] text-[#ffd466] tabular-nums">
                                {settings.muted ? '--' : `${Math.round(settings.musicVolume * 100)}%`}
                              </span>
                            </div>
                            <ComicMeterBar
                              ariaLabel={tx('Volume da música', 'Music volume')}
                              value={Math.round(settings.musicVolume * 100)}
                              min={0}
                              max={100}
                              step={5}
                              segments={12}
                              muted={settings.muted}
                              onChange={(val) =>
                                setSettings((prev) => ({
                                  ...prev,
                                  musicVolume: val / 100,
                                  muted: false,
                                }))
                              }
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <div className="flex items-center justify-between text-[#f7ebd0]">
                              <span className="font-pixel-ui text-[9px] flex items-center gap-1.5">
                                <PixelSfxBoltIcon size={12} />
                                <span>{tx('EFEITOS', 'SFX')}</span>
                              </span>
                              <span className="font-pixel-display text-[9px] text-[#ffd466] tabular-nums">
                                {settings.muted ? '--' : `${Math.round(settings.sfxVolume * 100)}%`}
                              </span>
                            </div>
                            <ComicMeterBar
                              ariaLabel={tx('Volume dos efeitos', 'SFX volume')}
                              value={Math.round(settings.sfxVolume * 100)}
                              min={0}
                              max={100}
                              step={5}
                              segments={12}
                              muted={settings.muted}
                              onChange={(val) =>
                                setSettings((prev) => ({
                                  ...prev,
                                  sfxVolume: val / 100,
                                  muted: false,
                                }))
                              }
                            />
                          </div>
                        </div>
                      </section>

                      {/* Panel B: Escala & Mira (Matching Dark Halftone Tone) */}
                      <section className="comic-ink-panel p-3 flex flex-col justify-between gap-2.5 md:col-span-6">
                        <div className="flex items-center justify-between gap-2">
                          <span className="comic-caption px-2 py-0.5 font-pixel-display text-[7.5px] -rotate-1 inline-flex items-center gap-1.5">
                            <PixelScaleIcon size={11} />
                            <span>{tx('ESCALA & HUD', 'SCALE & HUD')}</span>
                          </span>
                          <span className="font-pixel-display text-[10px] text-[#ffd466] tabular-nums">
                            {Math.round(effectiveUiScale * 100)}%
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <ComicScalePreview scale={effectiveUiScale} />
                          <div className="flex-1 flex flex-col gap-1.5">
                            <div className="grid grid-cols-4 gap-1">
                              {(
                                [
                                  { id: 'auto', label: 'AUTO', val: autoUiScale },
                                  { id: 'p', label: 'P', val: clampUiScale(isMobile ? 0.8 : 0.85, isMobile) },
                                  { id: 'm', label: 'M', val: clampUiScale(1.0, isMobile) },
                                  { id: 'g', label: 'G', val: clampUiScale(isMobile ? 1.2 : 1.15, isMobile) },
                                ] as const
                              ).map((preset) => {
                                const isAuto = (settings.uiScaleMode ?? 'auto') === 'auto';
                                const isSel =
                                  preset.id === 'auto'
                                    ? isAuto
                                    : !isAuto && Math.abs(effectiveUiScale - preset.val) < 0.03;
                                return (
                                  <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() =>
                                      setSettings((prev) => ({
                                        ...prev,
                                        uiScaleMode: preset.id === 'auto' ? 'auto' : 'manual',
                                        uiScale: preset.val,
                                      }))
                                    }
                                    className={`ui-focusable border-2 border-[#050608] font-pixel-display text-[7.5px] cursor-pointer ${
                                      isMobile ? 'min-h-[34px]' : 'py-1'
                                    } ${
                                      isSel
                                        ? 'bg-[#ff6b21] text-[#fff8e7] shadow-[2px_2px_0_#050608]'
                                        : 'bg-[#1b2030] text-[#b8bfd4] hover:bg-[#272e45] hover:text-white'
                                    }`}
                                  >
                                    {preset.label}
                                  </button>
                                );
                              })}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-label={tx('Diminuir interface', 'Decrease UI scale')}
                                onClick={() =>
                                  setSettings((prev) => ({
                                    ...prev,
                                    uiScaleMode: 'manual',
                                    uiScale: clampUiScale(effectiveUiScale - 0.05, isMobile),
                                  }))
                                }
                                className={`ui-focusable ${
                                  isMobile ? 'min-w-[38px] min-h-[34px]' : 'px-2.5 py-0.5'
                                } bg-[#1b2030] border-2 border-[#050608] text-[#ffd466] hover:bg-[#272e45] font-pixel-display text-[10px] cursor-pointer`}
                              >
                                -
                              </button>
                              <div className="flex-1">
                                <ComicMeterBar
                                  ariaLabel={tx('Escala da interface', 'UI scale')}
                                  value={Math.round(effectiveUiScale * 100)}
                                  min={Math.round(uiScaleBounds.min * 100)}
                                  max={Math.round(uiScaleBounds.max * 100)}
                                  step={5}
                                  segments={10}
                                  onChange={(val) =>
                                    setSettings((prev) => ({
                                      ...prev,
                                      uiScaleMode: 'manual',
                                      uiScale: clampUiScale(val / 100, isMobile),
                                    }))
                                  }
                                />
                              </div>
                              <button
                                type="button"
                                aria-label={tx('Aumentar interface', 'Increase UI scale')}
                                onClick={() =>
                                  setSettings((prev) => ({
                                    ...prev,
                                    uiScaleMode: 'manual',
                                    uiScale: clampUiScale(effectiveUiScale + 0.05, isMobile),
                                  }))
                                }
                                className={`ui-focusable ${
                                  isMobile ? 'min-w-[38px] min-h-[34px]' : 'px-2.5 py-0.5'
                                } bg-[#1b2030] border-2 border-[#050608] text-[#ffd466] hover:bg-[#272e45] font-pixel-display text-[10px] cursor-pointer`}
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Desktop Aim Cards */}
                        {!isMobile && (
                          <div className="pt-2 border-t-2 border-dashed border-[#262c3d] flex items-center gap-2">
                            <span className="font-pixel-ui text-[8.5px] text-[#f7ebd0] shrink-0">
                              {tx('MIRA:', 'AIM:')}
                            </span>
                            <div className="grid grid-cols-2 gap-1.5 flex-1">
                              <button
                                type="button"
                                onClick={() => handleAimModeChange('mouse')}
                                className={`ui-focusable py-1.5 px-2 border-2 border-[#050608] font-pixel-display text-[8px] cursor-pointer flex items-center justify-center gap-1.5 ${
                                  settings.aimMode === 'mouse'
                                    ? 'bg-[#ff6b21] text-[#fff8e7] shadow-[2px_2px_0_#050608]'
                                    : 'bg-[#1b2030] text-[#b8bfd4] hover:bg-[#272e45] hover:text-white'
                                }`}
                              >
                                <PixelMouseIcon size={12} />
                                <span>MOUSE</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAimModeChange('nearest')}
                                className={`ui-focusable py-1.5 px-2 border-2 border-[#050608] font-pixel-display text-[8px] cursor-pointer flex items-center justify-center gap-1.5 ${
                                  settings.aimMode === 'nearest'
                                    ? 'bg-[#ff6b21] text-[#fff8e7] shadow-[2px_2px_0_#050608]'
                                    : 'bg-[#1b2030] text-[#b8bfd4] hover:bg-[#272e45] hover:text-white'
                                }`}
                              >
                                <PixelCrosshairIcon size={12} />
                                <span>AUTO</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </section>
                    </div>

                    {/* Panel C: Interruptores de Campo (Tactile Stamp Cards) + Language Flag Switcher */}
                    <section className="comic-ink-panel p-2.5 sm:p-3 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="comic-caption px-2 py-0.5 font-pixel-display text-[7px] rotate-1">
                          {tx('EFEITOS & TELA', 'EFFECTS & DISPLAY')}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-pixel-display text-[7.5px] text-[#ffd466] tracking-wider">
                            {tx('IDIOMA', 'LANGUAGE')}
                          </span>
                          <LanguageToggleButtons
                            language={settings.language}
                            onSelect={handleLanguageChange}
                            compact={isMobile}
                          />
                        </div>
                      </div>
                      <div className={`grid gap-2 ${isMobile ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
                        {!isMobile && (
                          <ComicSwitchCard
                            compact
                            label={tx('TELA CHEIA', 'FULLSCREEN')}
                            active={settings.fullscreen}
                            accentHex="#ffd466"
                            icon={<PixelScreenFrameIcon active={settings.fullscreen} size={18} />}
                            onToggle={() => {
                              const nextVal = !settings.fullscreen;
                              setSettings((prev) => ({ ...prev, fullscreen: nextVal }));
                              applyFullscreenSetting(nextVal);
                            }}
                          />
                        )}
                        <ComicSwitchCard
                          compact
                          label="FPS"
                          active={settings.showFps}
                          accentHex="#7ef0a8"
                          effect="fps"
                          icon={<PixelFpsIcon size={18} />}
                          onToggle={() => setSettings((prev) => ({ ...prev, showFps: !prev.showFps }))}
                        />
                        <ComicSwitchCard
                          compact
                          label={tx('TREMOR', 'SCREEN SHAKE')}
                          active={settings.screenShake}
                          accentHex="#ff9f43"
                          effect="shake"
                          icon={<PixelShakeIcon size={18} />}
                          onToggle={() =>
                            setSettings((prev) => ({ ...prev, screenShake: !prev.screenShake }))
                          }
                        />
                        <ComicSwitchCard
                          compact
                          label={tx('VIBRAÇÃO', 'VIBRATION')}
                          active={settings.vibration}
                          accentHex="#5ce1ff"
                          effect="pulse"
                          icon={<PixelVibrateIcon size={18} />}
                          onToggle={() =>
                            setSettings((prev) => ({ ...prev, vibration: !prev.vibration }))
                          }
                        />
                      </div>
                    </section>
                  </div>
                )}

                {/* TAB 2: CONTROLES — "MANUAL DE SOBREVIVÊNCIA" */}
                {settingsTab === 'controls' && (
                  <div key="settings-controls" className="comic-tab-enter flex flex-col gap-2.5">
                    {/* Sub-tabs with Pixel Icons + Connected Status */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        {!isMobile && (
                          <button
                            type="button"
                            onClick={() => {
                              setListeningGamepad(null);
                              setGamepadConflictMsg(null);
                              setControlsSubTab('keyboard');
                            }}
                            className={`ui-focusable px-3 py-1.5 font-pixel-display text-[8.5px] border-2 border-[#050608] cursor-pointer flex items-center gap-1.5 ${
                              controlsSubTab === 'keyboard'
                                ? 'bg-[#ffd466] text-[#050608] shadow-[2px_2px_0_#050608]'
                                : 'bg-[#171c29] text-[#9fa8be] hover:text-white'
                            }`}
                          >
                            <PixelKeyboardIcon size={13} />
                            <span>{tx('TECLADO', 'KEYBOARD')}</span>
                          </button>
                        )}
                        {isMobile && (
                          <button
                            type="button"
                            onClick={() => {
                              setListeningKey(null);
                              setKeyConflictMsg(null);
                              setListeningGamepad(null);
                              setGamepadConflictMsg(null);
                              setControlsSubTab('mobile');
                            }}
                            className={`ui-focusable min-h-[40px] px-3 font-pixel-display text-[8.5px] border-2 border-[#050608] cursor-pointer flex items-center gap-1.5 ${
                              controlsSubTab === 'mobile'
                                ? 'bg-[#ffd466] text-[#050608] shadow-[2px_2px_0_#050608]'
                                : 'bg-[#171c29] text-[#9fa8be] hover:text-white'
                            }`}
                          >
                            <PixelTouchIcon size={13} />
                            <span>{tx('TOQUE', 'TOUCH')}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setListeningKey(null);
                            setKeyConflictMsg(null);
                            setControlsSubTab('gamepad');
                          }}
                          className={`ui-focusable ${
                            isMobile ? 'min-h-[40px]' : 'py-1.5'
                          } px-3 font-pixel-display text-[8.5px] border-2 border-[#050608] cursor-pointer flex items-center gap-1.5 ${
                            controlsSubTab === 'gamepad'
                              ? 'bg-[#ffd466] text-[#050608] shadow-[2px_2px_0_#050608]'
                              : 'bg-[#171c29] text-[#9fa8be] hover:text-white'
                          }`}
                        >
                          <PixelGamepadIcon size={13} />
                          <span>{tx('CONTROLE', 'GAMEPAD')}</span>
                        </button>
                      </div>

                      {controlsSubTab !== 'mobile' && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 border-2 border-[#050608] font-pixel-ui text-[7.5px] inline-flex items-center gap-1 ${
                              connectedGamepads.length > 0
                                ? 'bg-[#1a3a28] text-[#9ef0bc]'
                                : 'bg-[#171c29] text-[#8d96aa]'
                            }`}
                          >
                            <PixelGamepadIcon size={11} />
                            <span>
                              {connectedGamepads.length > 0
                                ? tx(`${connectedGamepads.length} ATIVO(S)`, `${connectedGamepads.length} ACTIVE`)
                                : tx('SEM CONTROLE', 'NO GAMEPAD')}
                            </span>
                          </span>
                          {connectedGamepads.map((gp) => (
                            <span
                              key={gp.index}
                              className="px-1.5 py-0.5 bg-[#0e131e] border border-[#2b4737] font-pixel-ui text-[7.5px] text-[#9ef0bc]"
                            >
                              C{gp.index + 1}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* SUB-TAB: MOBILE TOUCH MANUAL */}
                    {controlsSubTab === 'mobile' && (
                      <div className="comic-ink-panel p-2.5 flex flex-col gap-2.5">
                        <MobileScreenDiagram
                          config={mobileControlsCfg}
                          selectedControl={selectedMobileControl}
                          onSelectControl={setSelectedMobileControl}
                          playerColorId={matchSetup.soloCharacter}
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="bg-[#151a27] border-2 border-[#050608] p-2 flex flex-col gap-1.5">
                            <span className="font-pixel-ui text-[8.5px] text-[#ffd466]">
                              {tx('MOVIMENTO', 'MOVEMENT')}
                            </span>
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updateMobileControls((prev) => ({ ...prev, moveStyle: 'joystick' }))
                                }
                                className={`ui-focusable comic-keycap min-h-[38px] font-pixel-display text-[8px] cursor-pointer ${
                                  mobileControlsCfg.moveStyle === 'joystick'
                                    ? 'bg-[#ff6b21] text-white'
                                    : 'bg-[#1b2030] text-[#9fa6b8] hover:text-white'
                                }`}
                              >
                                {tx('ANALÓGICO', 'JOYSTICK')}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateMobileControls((prev) => ({ ...prev, moveStyle: 'dpad' }))
                                }
                                className={`ui-focusable comic-keycap min-h-[38px] font-pixel-display text-[8px] cursor-pointer ${
                                  mobileControlsCfg.moveStyle === 'dpad'
                                    ? 'bg-[#ff6b21] text-white'
                                    : 'bg-[#1b2030] text-[#9fa6b8] hover:text-white'
                                }`}
                              >
                                D-PAD
                              </button>
                            </div>
                          </div>

                          <div className="bg-[#151a27] border-2 border-[#050608] p-2 flex flex-col gap-1.5 justify-center">
                            <div className="flex items-center justify-between">
                              <span className="font-pixel-ui text-[8.5px] text-[#ffd466]">
                                {tx('OPACIDADE', 'OPACITY')}
                              </span>
                              <span className="font-pixel-display text-[8.5px] text-[#fff8e7] tabular-nums">
                                {Math.round(mobileControlsCfg.opacity * 100)}%
                              </span>
                            </div>
                            <ComicMeterBar
                              ariaLabel={tx('Opacidade dos botões', 'Button opacity')}
                              value={Math.round(mobileControlsCfg.opacity * 100)}
                              min={40}
                              max={100}
                              step={5}
                              segments={10}
                              onChange={(val) =>
                                updateMobileControls((prev) => ({
                                  ...prev,
                                  opacity: val / 100,
                                }))
                              }
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <ComicSwitchCard
                            label={tx('TOCAR P/ ATIRAR', 'TAP TO SHOOT')}
                            active={Boolean(mobileControlsCfg.tapAnywhereShoot)}
                            accentHex="#ff9f43"
                            icon={<PixelTouchIcon size={16} />}
                            onToggle={() =>
                              updateMobileControls((prev) => ({
                                ...prev,
                                tapAnywhereShoot: !prev.tapAnywhereShoot,
                              }))
                            }
                          />

                          {(() => {
                            const selSlot = mobileControlsCfg.controls[selectedMobileControl];
                            return (
                              <div className="bg-[#151a27] border-2 border-[#050608] px-2.5 py-2 flex items-center justify-between gap-2">
                                <div className="flex flex-col min-w-0">
                                  <span className="font-pixel-ui text-[8px] text-[#ffd466] truncate">
                                    {getMobileControlLabels()[selectedMobileControl].toUpperCase()}
                                  </span>
                                  <span className="font-pixel-display text-[8px] text-[#cbd5e1] tabular-nums">
                                    {Math.round(selSlot.scale * 100)}%
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    aria-label={tx('Diminuir botão selecionado', 'Shrink selected button')}
                                    onClick={() =>
                                      updateMobileControls((prev) => ({
                                        ...prev,
                                        controls: {
                                          ...prev.controls,
                                          [selectedMobileControl]: {
                                            ...prev.controls[selectedMobileControl],
                                            scale: prev.controls[selectedMobileControl].scale - 0.1,
                                          },
                                        },
                                      }))
                                    }
                                    className="ui-focusable comic-keycap min-w-[36px] min-h-[34px] bg-[#1e2433] text-[#f5efe0] font-pixel-display text-[11px] cursor-pointer"
                                  >
                                    -
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={tx('Aumentar botão selecionado', 'Enlarge selected button')}
                                    onClick={() =>
                                      updateMobileControls((prev) => ({
                                        ...prev,
                                        controls: {
                                          ...prev.controls,
                                          [selectedMobileControl]: {
                                            ...prev.controls[selectedMobileControl],
                                            scale: prev.controls[selectedMobileControl].scale + 0.1,
                                          },
                                        },
                                      }))
                                    }
                                    className="ui-focusable comic-keycap min-w-[36px] min-h-[34px] bg-[#1e2433] text-[#f5efe0] font-pixel-display text-[11px] cursor-pointer"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            );
                          })()}
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => setMobileLayoutEditorOpen(true)}
                            className="ui-focusable comic-keycap min-h-[42px] px-2 bg-[#1b3a61] text-[#fff8e7] hover:bg-[#234a7a] font-pixel-display text-[8px] cursor-pointer flex items-center justify-center gap-1"
                          >
                            <PixelMoveIcon size={12} />
                            <span>{tx('EDITAR', 'EDIT')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={openMobileArenaPreview}
                            className="ui-focusable comic-keycap min-h-[42px] px-2 bg-[#183825] text-[#e9fff1] hover:bg-[#204a31] font-pixel-display text-[8px] cursor-pointer flex items-center justify-center gap-1"
                          >
                            <PixelPlayIcon size={10} />
                            <span>{tx('TESTAR', 'TEST')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSettings((prev) => ({
                                ...prev,
                                mobileControls: getDefaultMobileControls(),
                              }))
                            }
                            className="ui-focusable comic-keycap min-h-[42px] px-2 bg-[#36171d] text-[#ffb0b0] hover:text-white font-pixel-display text-[8px] cursor-pointer flex items-center justify-center gap-1"
                          >
                            <PixelResetIcon size={11} />
                            <span>{tx('PADRÃO', 'DEFAULT')}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Keyboard & Gamepad Survival Manual */}
                    {controlsSubTab !== 'mobile' && (
                      <div className="comic-ink-panel p-2.5 sm:p-3 flex flex-col gap-2">
                        {/* Player Issue Tabs (P1..P4) — compact inline strip */}
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          {[0, 1, 2, 3].map((idx) => {
                            const charId = matchSetup.coopCharacters[idx] ?? CHARACTER_LIST[idx].id;
                            const charMeta = PLAYER_COLORS[charId] ?? PLAYER_COLORS.red;
                            const hasPad = idx < connectedGamepads.length;
                            const isSel = selectedConfigPlayer === idx;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  setListeningKey(null);
                                  setKeyConflictMsg(null);
                                  setListeningGamepad(null);
                                  setGamepadConflictMsg(null);
                                  setSelectedConfigPlayer(idx);
                                }}
                                className={`ui-focusable px-2.5 ${
                                  isMobile ? 'min-h-[34px]' : 'py-1'
                                } border-2 flex items-center justify-center gap-1 cursor-pointer shrink-0 ${
                                  isSel
                                    ? 'bg-[#22293c] text-white shadow-[2px_2px_0_#050608]'
                                    : 'bg-[#0f131d] border-[#050608] text-[#8d96aa] hover:text-white'
                                }`}
                                style={{
                                  borderColor: isSel ? charMeta.uiHex : '#050608',
                                }}
                              >
                                <span
                                  className="inline-block w-2 h-2 border border-[#050608] shrink-0"
                                  style={{ backgroundColor: charMeta.uiHex }}
                                />
                                <span className="font-pixel-display text-[8px]">P{idx + 1}</span>
                                <span className="opacity-80">
                                  {hasPad ? (
                                    <PixelGamepadIcon size={10} />
                                  ) : isMobile ? (
                                    <PixelTouchIcon size={10} />
                                  ) : (
                                    <PixelKeyboardIcon size={10} />
                                  )}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {/* SUB-TAB A (Desktop): Keycap Remapping + Visual Diagram */}
                        {!isMobile && controlsSubTab === 'keyboard' && (
                          <div className="flex flex-col gap-2">
                            <div className="flex flex-wrap items-stretch justify-center gap-1.5">
                              {getKeyActionLabels().map(({ field, label }) => {
                                const isListening =
                                  listeningKey?.playerIndex === selectedConfigPlayer &&
                                  listeningKey?.field === field;
                                const code = activePlayerKeys[field];
                                const isDup = code ? duplicateCodes.has(code) : false;
                                const isUnassigned = !code;

                                return (
                                  <button
                                    key={field}
                                    type="button"
                                    onClick={() => {
                                      setListeningGamepad(null);
                                      setGamepadConflictMsg(null);
                                      setKeyConflictMsg(null);
                                      setListeningKey({ playerIndex: selectedConfigPlayer, field });
                                    }}
                                    className={`ui-focusable comic-keycap min-w-[66px] max-w-[92px] py-1 px-2 flex flex-col items-center gap-0.5 cursor-pointer shrink-0 ${
                                      isListening
                                        ? 'bg-[#ff6b21] text-white'
                                        : isUnassigned
                                          ? 'bg-[#3b2618] text-[#ffd480]'
                                          : isDup
                                            ? 'bg-[#451717] text-[#ffb0b0]'
                                            : 'bg-[#202638] text-[#f7ebd0] hover:bg-[#2a334a]'
                                    }`}
                                  >
                                    <span className="font-pixel-ui text-[6.5px] opacity-80 truncate max-w-full">
                                      {label}
                                    </span>
                                    <span className="font-pixel-display text-[8px] leading-none truncate max-w-full">
                                      {isListening
                                        ? '...'
                                        : isUnassigned
                                          ? tx('VAZIO', 'NONE')
                                          : formatKeyCode(code)}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                            {listeningKey && (
                              <p className="font-pixel-ui text-[9px] text-[#ffd466] text-center">
                                {tx('Pressione uma tecla (ESC cancela)', 'Press a key (ESC cancels)')}
                              </p>
                            )}
                            {keyConflictMsg && (
                              <p className="font-pixel-ui text-[9px] text-[#ff7070] text-center font-bold">
                                {keyConflictMsg}
                              </p>
                            )}

                            <KeyboardDiagram
                              playerKeys={settings.playerKeys}
                              selectedPlayer={selectedConfigPlayer}
                              playerColors={matchSetup.coopCharacters}
                            />
                          </div>
                        )}

                        {/* SUB-TAB B: Gamepad Keycap Chips + Visual Controller Diagram */}
                        {controlsSubTab === 'gamepad' && (
                          <div className="flex flex-col gap-2">
                            <div className="flex flex-wrap items-stretch justify-center gap-1.5">
                              {getGamepadActionFields().map(({ field, label }) => {
                                const gpBindings =
                                  settings.gamepadBindings[selectedConfigPlayer] ??
                                  settings.gamepadBindings[0];
                                const btnIdx = gpBindings?.[field] ?? 0;
                                const isListeningGp =
                                  listeningGamepad?.playerIndex === selectedConfigPlayer &&
                                  listeningGamepad?.field === field;

                                return (
                                  <button
                                    key={field}
                                    type="button"
                                    onClick={() => {
                                      setListeningKey(null);
                                      setKeyConflictMsg(null);
                                      setGamepadConflictMsg(null);
                                      setListeningGamepad({
                                        playerIndex: selectedConfigPlayer,
                                        field,
                                      });
                                    }}
                                    className={`ui-focusable comic-keycap min-w-[66px] max-w-[92px] ${
                                      isMobile ? 'min-h-[38px]' : 'py-1'
                                    } px-2 flex flex-col items-center justify-center gap-0.5 cursor-pointer shrink-0 ${
                                      isListeningGp
                                        ? 'bg-[#ff6b21] text-white'
                                        : 'bg-[#202638] text-[#f7ebd0] hover:bg-[#2a334a]'
                                    }`}
                                  >
                                    <span className="font-pixel-ui text-[6.5px] opacity-80 truncate max-w-full">
                                      {label}
                                    </span>
                                    <span className="font-pixel-display text-[8px] leading-none truncate max-w-full">
                                      {isListeningGp
                                        ? '...'
                                        : getGamepadButtonLabel(btnIdx, 'xbox', 'xbox')}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                            {listeningGamepad && (
                              <p className="font-pixel-ui text-[9px] text-[#ffd466] text-center">
                                {tx('Pressione um botão no controle (ESC cancela)', 'Press a gamepad button (ESC cancels)')}
                              </p>
                            )}
                            {gamepadConflictMsg && (
                              <p className="font-pixel-ui text-[9px] text-[#ff7070] text-center">
                                {gamepadConflictMsg}
                              </p>
                            )}

                            {(() => {
                              const gpBindings =
                                settings.gamepadBindings[selectedConfigPlayer] ??
                                settings.gamepadBindings[0];
                              const charId =
                                matchSetup.coopCharacters[selectedConfigPlayer] ??
                                CHARACTER_LIST[selectedConfigPlayer]?.id ??
                                'red';
                              return (
                                <ControllerDiagram
                                  bindings={gpBindings}
                                  selectedPlayer={selectedConfigPlayer}
                                  playerColorId={charId}
                                  family="xbox"
                                  profile="xbox"
                                />
                              );
                            })()}
                          </div>
                        )}

                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Signature Done CTA */}
              <button
                type="button"
                data-default-focus="true"
                onClick={() => {
                  setListeningKey(null);
                  setKeyConflictMsg(null);
                  setListeningGamepad(null);
                  setGamepadConflictMsg(null);
                  setShowSettings(false);
                }}
                className={`ui-focusable shrink-0 w-full bg-[#ff6b21] text-[#fff8e7] font-pixel-display text-[12px] pixel-btn cursor-pointer whitespace-nowrap ${
                  isMobile ? 'min-h-[44px]' : 'py-2.5'
                }`}
              >
                {tx('PRONTO', 'DONE')}
              </button>
            </div>
          </div>
        )}

        {/* Fullscreen Interactive Touch Controls Layout Editor */}
        {mobileLayoutEditorOpen && (
          <div
            ref={mobileEditorCanvasRef}
            onPointerMove={(e) => {
              const drag = mobileDragRef.current;
              const container = mobileEditorCanvasRef.current;
              if (!drag || !container || drag.pointerId !== e.pointerId) return;
              const rect = container.getBoundingClientRect();
              const xPct = ((e.clientX - drag.offsetX - rect.left) / Math.max(1, rect.width)) * 100;
              const yPct = ((e.clientY - drag.offsetY - rect.top) / Math.max(1, rect.height)) * 100;
              updateMobileControls((prev) => ({
                ...prev,
                controls: {
                  ...prev.controls,
                  [drag.controlId]: {
                    ...prev.controls[drag.controlId],
                    x: xPct,
                    y: yPct,
                  },
                },
              }));
            }}
            onPointerUp={(e) => {
              if (mobileDragRef.current?.pointerId === e.pointerId) {
                mobileDragRef.current = null;
                setDraggingMobileControl(null);
              }
            }}
            onPointerCancel={(e) => {
              if (mobileDragRef.current?.pointerId === e.pointerId) {
                mobileDragRef.current = null;
                setDraggingMobileControl(null);
              }
            }}
            className="pointer-events-auto absolute inset-0 z-[75] bg-[#06090f]/78 overflow-hidden select-none touch-none"
          >
            {/* Subtle alignment grid */}
            <div
              className="absolute inset-0 pointer-events-none opacity-20"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #3a4460 1px, transparent 1px), linear-gradient(to bottom, #3a4460 1px, transparent 1px)',
                backgroundSize: '48px 48px',
              }}
            />

            {/* Draggable Visual Controls */}
            {MOBILE_CONTROL_ORDER.map((id) => {
              const slot = mobileControlsCfg.controls[id];
              const isSelected = selectedMobileControl === id;
              const isDragging = draggingMobileControl === id;

              return (
                <div
                  key={id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const container = mobileEditorCanvasRef.current;
                    if (!container) return;
                    const rect = container.getBoundingClientRect();
                    const curPxX = rect.left + (slot.x / 100) * rect.width;
                    const curPxY = rect.top + (slot.y / 100) * rect.height;
                    mobileDragRef.current = {
                      controlId: id,
                      pointerId: e.pointerId,
                      offsetX: e.clientX - curPxX,
                      offsetY: e.clientY - curPxY,
                    };
                    setSelectedMobileControl(id);
                    setDraggingMobileControl(id);
                    triggerButtonHaptic(8);
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {}
                  }}
                  style={{
                    left: `${slot.x}%`,
                    top: `${slot.y}%`,
                    opacity: mobileControlsCfg.opacity,
                    transform: `translate(-50%, -50%) scale(${slot.scale})`,
                  }}
                  className={`absolute cursor-grab active:cursor-grabbing touch-none ${
                    isSelected ? 'z-30' : 'z-20'
                  }`}
                >
                  {isSelected && (
                    <div
                      className={`absolute -inset-2 rounded-full border-2 border-dashed pointer-events-none ${
                        isDragging ? 'border-[#ffcf70] bg-[#ffcf70]/10' : 'border-[#7dd3fc]'
                      }`}
                    />
                  )}

                  {id === 'move' &&
                    (mobileControlsCfg.moveStyle === 'joystick' ? (
                      <div className="relative w-[138px] h-[138px] rounded-full border-2 bg-[#12161f]/80 border-[#4d5670] flex items-center justify-center shadow-lg">
                        <div className="w-[82px] h-[82px] rounded-full border border-[#2f364b]" />
                        <div className="absolute w-[54px] h-[54px] rounded-full border-2 bg-[#252b3b] border-[#6c7894]" />
                      </div>
                    ) : (
                      <div className="relative w-[142px] h-[142px] rounded-full bg-[#0e121b]/70 border border-[#3a435c] flex items-center justify-center shadow-lg">
                        <div className="w-[38px] h-[38px] bg-[#191f2d] border-2 border-[#3d465e]" />
                        <div className="absolute top-[7px] left-1/2 -translate-x-1/2 w-[42px] h-[42px] border-2 bg-[#202636] border-[#5a6582] text-[#ded6c3] flex items-center justify-center">
                          <PixelChevronIcon dir="up" size={16} />
                        </div>
                        <div className="absolute bottom-[7px] left-1/2 -translate-x-1/2 w-[42px] h-[42px] border-2 bg-[#202636] border-[#5a6582] text-[#ded6c3] flex items-center justify-center">
                          <PixelChevronIcon dir="down" size={16} />
                        </div>
                        <div className="absolute left-[7px] top-1/2 -translate-y-1/2 w-[42px] h-[42px] border-2 bg-[#202636] border-[#5a6582] text-[#ded6c3] flex items-center justify-center">
                          <PixelChevronIcon dir="left" size={16} />
                        </div>
                        <div className="absolute right-[7px] top-1/2 -translate-y-1/2 w-[42px] h-[42px] border-2 bg-[#202636] border-[#5a6582] text-[#ded6c3] flex items-center justify-center">
                          <PixelChevronIcon dir="right" size={16} />
                        </div>
                      </div>
                    ))}

                  {id === 'shoot' && (
                    <div
                      className={`relative w-[82px] h-[82px] rounded-full border-2 flex items-center justify-center shadow-lg ${
                        mobileControlsCfg.tapAnywhereShoot
                          ? 'bg-[#7d3618]/50 border-dashed border-[#ffaa5e]/60 text-[#fff8e7]/55'
                          : 'bg-[#d9531e]/92 border-[#ffaa5e] text-[#fff8e7]'
                      }`}
                    >
                      <PixelCrosshairIcon size={46} />
                      {mobileControlsCfg.tapAnywhereShoot && (
                        <span className="absolute -bottom-2 px-1.5 py-0.5 bg-[#0e1726] border border-[#ffaa5e]/70 font-pixel-ui text-[7px] text-[#ffcf70]">
                          {tx('OCULTO', 'HIDDEN')}
                        </span>
                      )}
                    </div>
                  )}

                  {id === 'action' && (
                    <div className="w-[62px] h-[62px] rounded-full border-2 bg-[#2a3142]/92 border-[#6c7894] text-[#f5efe0] flex items-center justify-center shadow-lg">
                      <WeaponIconPreview weaponId="axe" size={36} />
                    </div>
                  )}

                  {id === 'ember' && (
                    <div className="w-[56px] h-[56px] rounded-full border-2 bg-[#c96f16]/92 border-[#ffe075] text-[#fff8e7] flex items-center justify-center shadow-lg">
                      <PixelEmberIcon size={26} />
                    </div>
                  )}

                  {id === 'pause' && (
                    <div className="w-[46px] h-[46px] rounded-full border-2 bg-[#181c26]/92 border-[#5a6582] text-[#f5efe0] flex items-center justify-center shadow-lg">
                      <PixelPauseIcon size={16} />
                    </div>
                  )}
                </div>
              );
            })}

            {/* Dockable Compact Layout Editor Toolbar */}
            {(() => {
              const selSlot = mobileControlsCfg.controls[selectedMobileControl];
              return (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className={`comic-panel comic-scope comic-halftone-dark absolute left-1/2 -translate-x-1/2 z-40 w-[95%] max-w-[660px] bg-[#141722]/96 p-2.5 flex flex-col gap-2 ${
                    mobileEditorDockTop ? 'top-2.5' : 'bottom-2.5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex flex-col">
                      <span className="font-pixel-display text-[10px] text-[#ffcf70]">
                        {getMobileControlLabels()[selectedMobileControl].toUpperCase()}
                      </span>
                      <span className="font-pixel-ui text-[8px] text-[#9fa6b8] tabular-nums">
                        {tx('Arraste na tela', 'Drag on screen')} · X:{Math.round(selSlot.x)}% Y:{Math.round(selSlot.y)}% ·{' '}
                        {Math.round(selSlot.scale * 100)}%
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() =>
                          updateMobileControls((prev) => ({
                            ...prev,
                            tapAnywhereShoot: !prev.tapAnywhereShoot,
                          }))
                        }
                        className={`px-2 py-1.5 border font-pixel-ui text-[8px] cursor-pointer ${
                          mobileControlsCfg.tapAnywhereShoot
                            ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                            : 'bg-[#1b202e] border-[#3a435c] text-[#cbd5e1] hover:text-white'
                        }`}
                      >
                        {tx('TOQUE TELA', 'TAP SCREEN')}: {mobileControlsCfg.tapAnywhereShoot ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMobileEditorDockTop((v) => !v)}
                        className="px-2 py-1.5 bg-[#1b202e] border border-[#3a435c] text-[#cbd5e1] hover:text-white font-pixel-ui text-[8px] cursor-pointer"
                      >
                        {mobileEditorDockTop ? tx('DESCE PAINEL', 'DOCK BOTTOM') : tx('SOBE PAINEL', 'DOCK TOP')}
                      </button>
                      <button
                        type="button"
                        onClick={openMobileArenaPreview}
                        className="px-2.5 py-1.5 bg-[#183825] border border-[#52b878] text-[#9ef0bc] hover:text-white font-pixel-display text-[8px] cursor-pointer flex items-center gap-1"
                      >
                        <PixelPlayIcon size={9} />
                        <span>ARENA</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSettings((prev) => ({
                            ...prev,
                            mobileControls: getDefaultMobileControls(),
                          }))
                        }
                        className="px-2 py-1.5 bg-[#26181c] border border-[#572e35] text-[#f08585] hover:text-white font-pixel-ui text-[8px] cursor-pointer"
                      >
                        {tx('RESETAR', 'RESET')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMobileLayoutEditorOpen(false)}
                        className="px-3 py-1.5 bg-[#d9531e] border border-[#ffaa5e] text-[#fff8e7] font-pixel-display text-[9px] cursor-pointer"
                      >
                        {tx('PRONTO', 'DONE')}
                      </button>
                    </div>
                  </div>

                  {/* Quick Control Selector Chips */}
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1">
                    {MOBILE_CONTROL_ORDER.map((cid) => (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => setSelectedMobileControl(cid)}
                        className={`py-1 px-1.5 font-pixel-ui text-[8px] border cursor-pointer truncate ${
                          selectedMobileControl === cid
                            ? 'bg-[#262e42] border-[#7dd3fc] text-white'
                            : 'bg-[#10141c] border-[#293042] text-[#9fa6b8] hover:text-white'
                        }`}
                      >
                        {getMobileControlLabels()[cid]}
                      </button>
                    ))}
                  </div>

                  {/* Selected Control Size + Opacity + Move Style */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                    <div className="flex items-center gap-1.5 bg-[#10141c] border border-[#293042] px-2 py-1">
                      <span className="font-pixel-ui text-[8px] text-[#b8b2a2] shrink-0">
                        {tx('TAMANHO', 'SIZE')}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateMobileControls((prev) => ({
                            ...prev,
                            controls: {
                              ...prev.controls,
                              [selectedMobileControl]: {
                                ...prev.controls[selectedMobileControl],
                                scale: prev.controls[selectedMobileControl].scale - 0.05,
                              },
                            },
                          }))
                        }
                        className="min-w-[28px] min-h-[28px] bg-[#1e2433] border border-[#3c4459] text-white font-pixel-display text-[10px] cursor-pointer"
                      >
                        -
                      </button>
                      <input
                        type="range"
                        min={65}
                        max={150}
                        step={5}
                        value={Math.round(selSlot.scale * 100)}
                        onChange={(e) =>
                          updateMobileControls((prev) => ({
                            ...prev,
                            controls: {
                              ...prev.controls,
                              [selectedMobileControl]: {
                                ...prev.controls[selectedMobileControl],
                                scale: Number(e.target.value) / 100,
                              },
                            },
                          }))
                        }
                        className="flex-1 accent-[#d9531e] cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateMobileControls((prev) => ({
                            ...prev,
                            controls: {
                              ...prev.controls,
                              [selectedMobileControl]: {
                                ...prev.controls[selectedMobileControl],
                                scale: prev.controls[selectedMobileControl].scale + 0.05,
                              },
                            },
                          }))
                        }
                        className="min-w-[28px] min-h-[28px] bg-[#1e2433] border border-[#3c4459] text-white font-pixel-display text-[10px] cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    {selectedMobileControl === 'move' ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateMobileControls((prev) => ({ ...prev, moveStyle: 'joystick' }))
                          }
                          className={`py-1.5 font-pixel-ui text-[8px] border cursor-pointer ${
                            mobileControlsCfg.moveStyle === 'joystick'
                              ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                              : 'bg-[#10141c] border-[#293042] text-[#9fa6b8]'
                          }`}
                        >
                          {tx('ANALÓGICO', 'JOYSTICK')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateMobileControls((prev) => ({ ...prev, moveStyle: 'dpad' }))
                          }
                          className={`py-1.5 font-pixel-ui text-[8px] border cursor-pointer ${
                            mobileControlsCfg.moveStyle === 'dpad'
                              ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                              : 'bg-[#10141c] border-[#293042] text-[#9fa6b8]'
                          }`}
                        >
                          {tx('SETAS (D-PAD)', 'ARROWS (D-PAD)')}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 bg-[#10141c] border border-[#293042] px-2 py-1">
                        <span className="font-pixel-ui text-[8px] text-[#b8b2a2] shrink-0">
                          {tx('OPACIDADE', 'OPACITY')} {Math.round(mobileControlsCfg.opacity * 100)}%
                        </span>
                        <input
                          type="range"
                          min={40}
                          max={100}
                          step={5}
                          value={Math.round(mobileControlsCfg.opacity * 100)}
                          onChange={(e) =>
                            updateMobileControls((prev) => ({
                              ...prev,
                              opacity: Number(e.target.value) / 100,
                            }))
                          }
                          className="flex-1 accent-[#d9531e] cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Pause Overlay */}
        {pauseAnim.rendered && (
          <div
            data-nav-scope={!pauseAnim.closing ? 'active' : undefined}
            className={`pointer-events-auto absolute inset-0 flex items-center justify-center bg-black/60 px-4 z-25 ${
              pauseAnim.closing ? 'comic-backdrop-out' : 'comic-backdrop-in'
            }`}
          >
            <div
              className={`comic-panel comic-scope comic-halftone-dark ${
                pauseAnim.closing ? 'comic-modal-out' : 'comic-modal-pop'
              } bg-[#141722] px-6 sm:px-8 py-5 sm:py-6 flex flex-col items-center text-center min-w-[275px] -rotate-1`}
            >
              <span className="comic-caption px-2 py-0.5 font-pixel-display text-[7.5px] mb-1.5 rotate-2">
                {tx('INTERVALO', 'BREAK')}
              </span>
              <h2 className="font-comic-display comic-title-ink text-[38px] sm:text-[44px] leading-none text-[#ffd466]">
                {tx('PAUSADO', 'PAUSED')}
              </h2>
              <div className="mt-4 sm:mt-5 flex flex-col gap-2.5 w-full">
                <button
                  type="button"
                  data-default-focus="true"
                  onClick={() => engineRef.current?.togglePause()}
                  className="ui-focusable w-full min-h-[44px] px-6 py-2.5 bg-[#ff6b21] text-[#fff8e7] font-pixel-display text-[12px] pixel-btn cursor-pointer whitespace-nowrap"
                >
                  {tx('CONTINUAR', 'RESUME')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowSettings(true)}
                  className="ui-focusable w-full min-h-[44px] px-6 py-2.5 bg-[#282e3d] text-[#d6d0c0] hover:text-white font-pixel-ui text-[12px] border-2 border-[#3c4459] cursor-pointer whitespace-nowrap"
                >
                  {tx('CONFIGURAÇÕES', 'SETTINGS')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (hud.lanRole === 'host') {
                      handleStartLanMatch();
                    } else {
                      engineRef.current?.restartCurrentMode();
                    }
                  }}
                  className="ui-focusable w-full min-h-[44px] px-6 py-2.5 bg-[#282e3d] text-[#d6d0c0] hover:text-white font-pixel-ui text-[12px] border-2 border-[#3c4459] cursor-pointer whitespace-nowrap"
                >
                  {tx('REINICIAR', 'RESTART')}
                </button>
                {hud.lanRole === 'host' ? (
                  <>
                    <button
                      type="button"
                      onClick={handleReturnLanLobby}
                      className="ui-focusable w-full min-h-[44px] px-6 py-2.5 bg-[#1b3556] text-[#dbeeff] hover:text-white font-pixel-ui text-[11px] border-2 border-[#5fa3e6] cursor-pointer whitespace-nowrap"
                    >
                      {lanRoom?.transport === 'online'
                        ? tx('VOLTAR AO LOBBY ONLINE', 'RETURN TO ONLINE LOBBY')
                        : tx('VOLTAR AO LOBBY LAN', 'RETURN TO LAN LOBBY')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void cleanupLanSession(true)}
                      className="ui-focusable w-full min-h-[44px] px-6 py-2 bg-[#36161b] text-[#ff8a8a] hover:text-white font-pixel-ui text-[11px] border-2 border-[#7a2e38] cursor-pointer whitespace-nowrap"
                    >
                      {tx('ENCERRAR SALA', 'CLOSE ROOM')}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.returnToTitle()}
                    className="ui-focusable w-full min-h-[44px] px-6 py-2 bg-[#141720] text-[#9fa6b8] hover:text-white font-pixel-ui text-[11px] border-2 border-[#2a3040] cursor-pointer whitespace-nowrap"
                  >
                    {hud.activeMatchMode === 'custom'
                      ? tx('VOLTAR AO EDITOR', 'RETURN TO EDITOR')
                      : tx('MENU INICIAL', 'MAIN MENU')}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Round Clear & Game Over Screen — Compact Two-Column Card (Content Left, Actions + Seed Right) */}
        {showEndOverlay && (
          <div
            data-nav-scope="active"
            className="pointer-events-auto animate-darken-backdrop absolute inset-0 flex items-center justify-center px-3 sm:px-4 py-2 sm:py-4 z-30 overflow-y-auto"
          >
            <div
              className={`comic-panel comic-scope comic-halftone-dark comic-modal-pop bg-[#141722] px-4 sm:px-5 py-4 flex flex-col sm:flex-row items-stretch gap-3 sm:gap-4 w-full max-h-[95%] overflow-y-auto ${
                hud.activeMatchMode === 'battle' ? 'max-w-[760px]' : 'max-w-[590px]'
              }`}
            >
              {/* Left Column: Result Summary, Portraits, Stats */}
              <div className="flex-1 min-w-0 flex flex-col items-center justify-center text-center gap-2.5">
                {hud.activeMatchMode === 'battle' ? (() => {
                  const board = hud.battleLeaderboard ?? [];
                  const winnerEntry =
                    board.find((e) => e.playerId === hud.battleWinnerPlayerId) ?? board[0];
                  const winnerTheme = winnerEntry
                    ? PLAYER_COLORS[winnerEntry.colorId] ?? PLAYER_COLORS.red
                    : PLAYER_COLORS.red;
                  const scenarioLabel =
                    hud.battleConfig?.scenario === 'graveyard'
                      ? tx('CEMITÉRIO', 'GRAVEYARD')
                      : hud.battleConfig?.scenario === 'city'
                        ? tx('CIDADE', 'CITY')
                        : tx('FOGUEIRA', 'CAMPFIRE');
                  const ruleLabel =
                    hud.battleConfig?.winRule === 'hardcore'
                      ? 'HARDCORE'
                      : `${tx('TEMPO', 'TIMED')} (${hud.battleConfig?.durationMinutes ?? 6}M)`;
                  const aimLabel =
                    hud.battleConfig?.aimPolicy === 'nearest'
                      ? tx('ALVO PRÓXIMO', 'NEAREST TARGET')
                      : tx('PONTARIA MANUAL', 'MANUAL AIM');
                  return (
                    <div className="flex flex-col items-center gap-1">
                      <h2
                        className="font-comic-display comic-title-ink text-[30px] sm:text-[38px] leading-none"
                        style={{ color: winnerEntry ? winnerTheme.uiHex : '#ffd466' }}
                      >
                        {winnerEntry
                          ? tx(`${winnerEntry.name.toUpperCase()} VENCEU!`, `${winnerEntry.name.toUpperCase()} WINS!`)
                          : tx('FIM DA BATALHA', 'BATTLE OVER')}
                      </h2>
                      <span className="comic-caption px-2 py-0.5 font-pixel-ui text-[8px] -rotate-1">
                        {scenarioLabel} · {ruleLabel} · {aimLabel}
                      </span>
                    </div>
                  );
                })() : hud.status === 'ROUND_CLEAR' || hud.graveyardRedLineActive ? (
                  hud.graveyardRedLineActive && !hud.activeDlcId ? (
                    <h2 className="font-comic-display comic-title-ink text-[30px] sm:text-[36px] leading-none text-[#ffd466]">
                      {tx('LINHA VERMELHA · VITÓRIA!', 'RED LINE · VICTORY!')}
                    </h2>
                  ) : null
                ) : (
                  <div className="flex flex-col items-center gap-1">
                    <h2 className="font-comic-display comic-title-ink text-[34px] sm:text-[42px] leading-none text-[#ff5c66]">
                      {tx('FIM DE JOGO', 'GAME OVER')}
                    </h2>
                    {hud.gameOverReason === 'asthma_attack' && (
                      <span className="font-pixel-ui text-[9px] text-[#5ce1ff]">
                        {tx('ATAQUE DE ASMA · FALTAVA O RESPIRADOR', 'ASTHMA ATTACK · MISSING INHALER')}
                      </span>
                    )}
                    {hud.gameOverReason === 'car_explosion' && (
                      <span className="font-pixel-ui text-[9px] text-[#ff9f43]">
                        {tx('EXPLOSÃO DE CARRO', 'CAR EXPLOSION')}
                      </span>
                    )}
                    {hud.gameOverReason === 'darkness' && (
                      <span className="font-pixel-ui text-[9px] text-[#ff8b80]">
                        {tx('CONSUMIDO PELA ESCURIDÃO', 'CONSUMED BY DARKNESS')}
                      </span>
                    )}
                  </div>
                )}

                {hud.isEndlessClock && hud.graveyardStarsEarned > 0 && (
                  <div className="flex items-center gap-1.5 bg-[#12151e] border border-[#3a4056] px-2.5 py-1">
                    {Array.from({ length: 7 }).map((_, idx) => (
                      <PixelStarIcon
                        key={idx}
                        filled={idx < hud.graveyardStarsEarned}
                        size={14}
                        redLine={idx < hud.graveyardStarsEarned && hud.graveyardRedLineActive}
                      />
                    ))}
                  </div>
                )}

                {/* Battle Mode Final Ranking & Awards */}
                {hud.activeMatchMode === 'battle' && (
                  <div className="w-full flex flex-col gap-2 text-left">
                    <div className="bg-[#12151e] border-2 border-[#2a3040] p-2 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-pixel-display text-[9px] text-[#ffcf70]">
                          RANKING
                        </span>
                        <span className="font-pixel-ui text-[8px] text-[#9fa6b8] tabular-nums">
                          {hud.clockText}
                        </span>
                      </div>
                      {(hud.battleLeaderboard ?? []).map((entry, rankIdx) => {
                        const theme = PLAYER_COLORS[entry.colorId] ?? PLAYER_COLORS.red;
                        const isWinner =
                          hud.battleWinnerPlayerId !== null && hud.battleWinnerPlayerId !== undefined
                            ? entry.playerId === hud.battleWinnerPlayerId
                            : rankIdx === 0;
                        return (
                          <div
                            key={entry.playerId}
                            className={`border px-2 py-1 flex items-center justify-between gap-2 ${
                              isWinner
                                ? 'bg-[#261f12] border-[#ffcf70]'
                                : 'bg-[#181c26] border-[#2a3040]'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`font-pixel-display text-[9.5px] w-5 tabular-nums ${
                                  isWinner ? 'text-[#ffd466]' : 'text-[#9fa6b8]'
                                }`}
                              >
                                #{rankIdx + 1}
                              </span>
                              <div className="w-12 h-12 sm:w-14 sm:h-14 overflow-hidden bg-[#12151e] border-2 border-[#2e3548] flex items-end justify-center shrink-0">
                                <CharacterPortrait colorId={entry.colorId} className="w-full h-full" />
                              </div>
                              <div className="flex flex-col min-w-0">
                                <div className="flex items-center gap-1">
                                  <span
                                    style={{ color: theme.uiHex }}
                                    className="font-pixel-display text-[9px] truncate"
                                  >
                                    P{entry.playerId} · {entry.name}
                                  </span>
                                  {entry.isBot && (
                                    <span className="px-1 py-0.5 bg-[#2a1f36] border border-[#a85ce6] font-pixel-ui text-[6.5px] text-[#ebd1ff]">
                                      BOT
                                    </span>
                                  )}
                                  {entry.eliminated && (
                                    <span className="px-1 py-0.5 bg-[#36161b] border border-[#7a2e38] font-pixel-ui text-[6.5px] text-[#ff9b9b]">
                                      {tx('FORA', 'OUT')}
                                    </span>
                                  )}
                                </div>
                                <span className="font-pixel-ui text-[7.5px] text-[#9fa6b8] tabular-nums">
                                  {entry.damage} {tx('dano', 'dmg')} · {entry.barrelsBroken} {tx('barris', 'barrels')} · {entry.campfireLitSeconds}s
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 font-pixel-display text-[9px] tabular-nums shrink-0">
                              <span className="text-[#ffd466]">{entry.kills} {tx('AB', 'K')}</span>
                              <span className="text-[#ff8b80]">{entry.deaths} {tx('M', 'D')}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {hud.lastMatchSummary && hud.lastMatchSummary.awards.length > 0 && (
                      <div className="bg-[#12151e] border-2 border-[#2a3040] p-2 flex flex-col gap-1">
                        <span className="font-pixel-display text-[9px] text-[#86d49c]">
                          {tx('PREMIAÇÕES', 'AWARDS')}
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {hud.lastMatchSummary.awards.map((award) => {
                            const recipient = (hud.battleLeaderboard ?? []).find(
                              (e) => e.playerId === award.playerId
                            );
                            const theme = recipient
                              ? PLAYER_COLORS[recipient.colorId] ?? PLAYER_COLORS.red
                              : PLAYER_COLORS.red;
                            return (
                              <div
                                key={award.id}
                                className="bg-[#181c26] border border-[#2e3548] px-2 py-1 flex items-center justify-between gap-2"
                              >
                                <div className="flex flex-col min-w-0">
                                  <span className="font-pixel-display text-[8px] text-[#ffcf70] truncate">
                                    {award.label}
                                  </span>
                                  <span
                                    className="font-pixel-ui text-[8px] truncate"
                                    style={{ color: theme.uiHex }}
                                  >
                                    P{award.playerId} · {recipient?.name ?? theme.name}
                                  </span>
                                </div>
                                <span className="font-pixel-ui text-[7.5px] text-[#cbd5e1] tabular-nums shrink-0">
                                  {award.detail}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Large Character Portraits & Compact Stats on Standard / DLC / Co-op / Graveyard Post-Game Screen */}
                {hud.activeMatchMode !== 'battle' && (
                  <>
                    <div className="w-full flex items-center justify-center gap-3 flex-wrap">
                      {(hud.players.length > 0
                        ? hud.players.map((p) => p.colorId)
                        : [matchSetup.soloCharacter]
                      ).map((cId, idx) => {
                        const theme = PLAYER_COLORS[cId] ?? PLAYER_COLORS.red;
                        return (
                          <div
                            key={`${cId}-${idx}`}
                            className="flex flex-col items-center gap-1"
                          >
                            <div
                              style={{ borderColor: theme.uiHex }}
                              className="w-20 h-20 sm:w-24 sm:h-24 bg-[#12151e] border-2 overflow-hidden flex items-end justify-center shadow-[3px_3px_0_#050608]"
                            >
                              <CharacterPortrait colorId={cId} className="w-full h-full" />
                            </div>
                            <span
                              className="font-pixel-display text-[8.5px] leading-none"
                              style={{ color: theme.uiHex }}
                            >
                              P{idx + 1} · {theme.name}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="w-fit flex items-center justify-center gap-2 flex-wrap">
                      <div className="bg-[#12151e] border-2 border-[#2a3040] px-3 py-1.5 flex items-center gap-2 w-fit">
                        <PixelSkullIcon size={16} />
                        <div className="flex flex-col items-start leading-tight">
                          <span className="font-pixel-display text-[13px] sm:text-[15px] text-[#f5efe0] tabular-nums">
                            {hud.kills}
                          </span>
                          <span className="font-pixel-ui text-[8px] text-[#9fa6b8]">{tx('ZUMBIS', 'ZOMBIES')}</span>
                        </div>
                      </div>
                      <div className="bg-[#12151e] border-2 border-[#2a3040] px-3 py-1.5 flex items-center gap-2 w-fit">
                        <PixelTorchIcon size={13} />
                        <div className="flex flex-col items-start leading-tight">
                          <span
                            className={`font-pixel-display text-[13px] sm:text-[15px] tabular-nums ${
                              hud.isEndlessClock ? 'text-[#ff5959]' : 'text-[#7ce0ff]'
                            }`}
                          >
                            {hud.clockText}
                          </span>
                          <span className="font-pixel-ui text-[8px] text-[#9fa6b8]">
                            {hud.activeDlcId === 'pines_2_dlc_3'
                              ? tx('FÔLEGO', 'BREATH')
                              : hud.isEndlessClock
                                ? tx('TEMPO', 'TIME')
                                : tx('HORÁRIO', 'CLOCK')}
                          </span>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Right Column: Vertical Stack of Actions (Reiniciar, Mapa, Menu Inicial, Seed) */}
              <div className="sm:w-[186px] shrink-0 flex flex-col justify-center gap-2 pt-3 border-t-[3px] border-[#050608] sm:pt-0 sm:border-t-0 sm:pl-4 sm:border-l-[3px] sm:border-[#050608]">
                {hud.lanRole === 'client' ? (
                  <>
                    <div className="min-h-[42px] px-3 py-2 bg-[#12151e] border-2 border-[#2a3040] font-pixel-ui text-[9px] text-[#7dd3fc] flex items-center justify-center text-center">
                      {tx('Aguardando anfitrião...', 'Waiting for host...')}
                    </div>
                    <button
                      type="button"
                      data-default-focus="true"
                      onClick={() => void cleanupLanSession(true)}
                      className="ui-focusable w-full min-h-[42px] px-3 py-2 bg-[#36161b] text-[#ffb4b4] hover:text-white font-pixel-display text-[10px] border-2 border-[#7a2e38] cursor-pointer whitespace-nowrap"
                    >
                      {tx('SAIR DA SALA', 'LEAVE ROOM')}
                    </button>
                  </>
                ) : hud.lanRole === 'host' ? (
                  <>
                    <button
                      type="button"
                      data-default-focus="true"
                      onClick={handleStartLanMatch}
                      className="ui-focusable w-full min-h-[42px] px-3 py-2 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[10px] pixel-btn cursor-pointer whitespace-nowrap"
                    >
                      {tx('REINICIAR', 'RESTART')}
                    </button>
                    <button
                      type="button"
                      onClick={handleReturnLanLobby}
                      className="ui-focusable w-full min-h-[42px] px-3 py-2 bg-[#1b3556] text-[#dbeeff] hover:text-white font-pixel-display text-[10px] border-2 border-[#5fa3e6] cursor-pointer whitespace-nowrap"
                    >
                      {tx('NOVA PARTIDA', 'NEW MATCH')}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      data-default-focus="true"
                      onClick={() => engineRef.current?.restartCurrentMode()}
                      className="ui-focusable w-full min-h-[42px] px-3 py-2 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[10px] pixel-btn cursor-pointer whitespace-nowrap"
                    >
                      {tx('REINICIAR', 'RESTART')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        engineRef.current?.returnToTitle();
                        if (hud.activeMatchMode === 'battle') {
                          const progress = loadStageProgress();
                          setSoloBattleConfig((prev) =>
                            isCharacterUnlocked(prev.soloCharacter, progress, vanguardaCheat)
                              ? prev
                              : { ...prev, soloCharacter: 'red' }
                          );
                          setSoloBattleModalOpen(true);
                        } else if (hud.activeMatchMode === 'coop') {
                          openMatchSetup('coop');
                        } else {
                          openLevelMap(matchSetup.mode);
                        }
                      }}
                      className="ui-focusable w-full min-h-[42px] px-3 py-2 bg-[#1b3556] text-[#dbeeff] hover:text-white font-pixel-display text-[10px] border-2 border-[#5fa3e6] cursor-pointer whitespace-nowrap"
                    >
                      {hud.activeMatchMode === 'battle' || hud.activeMatchMode === 'coop'
                        ? tx('NOVA PARTIDA', 'NEW MATCH')
                        : tx('MAPA', 'MAP')}
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.returnToTitle()}
                      className="ui-focusable w-full min-h-[42px] px-3 py-2 bg-[#282e3d] text-[#d6d0c0] hover:text-white font-pixel-display text-[10px] border-2 border-[#3c4459] cursor-pointer whitespace-nowrap"
                    >
                      {hud.activeMatchMode === 'custom' ? 'EDITOR' : tx('MENU INICIAL', 'MAIN MENU')}
                    </button>
                  </>
                )}

                {hud.activeSeed && (
                  <div className="bg-[#12151e] border-2 border-[#2a3040] px-2.5 py-1.5 flex items-center justify-between gap-1.5">
                    <span className="font-pixel-ui text-[9px] text-[#ffcf70] truncate min-w-0 flex-1">
                      {hud.activeSeed}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyDeathSeed}
                      title={tx('Copiar seed', 'Copy seed')}
                      aria-label={tx('Copiar seed', 'Copy seed')}
                      className={`ui-focusable px-2 py-1 border font-pixel-ui text-[8.5px] cursor-pointer flex items-center gap-1 shrink-0 ${
                        seedCopied
                          ? 'bg-[#183825] border-[#52b878] text-[#9ef0bc]'
                          : 'bg-[#1c2230] border-[#3a435c] text-[#ded6c3] hover:text-white'
                      }`}
                    >
                      <PixelCopyIcon size={10} />
                      <span>{seedCopied ? 'OK' : 'SEED'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Unified Rules & Hordes Modal (Icon-Driven Grids) */}
        {sandboxAnim.rendered && (
          <div
            data-nav-scope={!sandboxAnim.closing ? 'active' : undefined}
            className={`pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#06080d]/92 px-3 sm:px-5 py-3 z-[60] overflow-y-auto ${
              sandboxAnim.closing ? 'comic-backdrop-out' : 'comic-backdrop-in'
            }`}
          >
            <div
              className={`comic-panel comic-scope comic-halftone-dark ${
                sandboxAnim.closing ? 'comic-modal-out' : 'comic-modal-pop'
              } bg-[#141722] px-4 sm:px-6 py-3.5 w-full max-w-[740px] max-h-[94%] flex flex-col gap-2.5`}
            >
              <div className="flex items-center justify-between border-b-[3px] border-[#050608] pb-2 gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="comic-caption !bg-[#e9c8ff] px-2 py-0.5 font-pixel-display text-[7.5px] -rotate-2">
                    {tx('BOTS & MAPA', 'BOTS & MAP')}
                  </span>
                  <h2 className="font-comic-display text-[26px] sm:text-[30px] leading-none text-[#f3dcff] drop-shadow-[2px_2px_0_#050608]">
                    {tx('REGRAS & HORDAS', 'RULES & HORDES')}
                  </h2>
                </div>
                <button
                  type="button"
                  data-default-focus="true"
                  onClick={() => setShowSandboxModal(false)}
                  className={`ui-focusable comic-btn px-3.5 bg-[#e63946] font-pixel-display text-[10px] text-[#fff8e7] cursor-pointer ${
                    isMobile ? 'min-h-[44px]' : 'py-1.5'
                  }`}
                >
                  {tx('FECHAR', 'CLOSE')}
                </button>
              </div>

              {/* Modal Tabs */}
              <div className="grid grid-cols-2 gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSandboxModalTab('zombies')}
                  className={`ui-focusable comic-btn ${isMobile ? 'min-h-[44px]' : 'py-2'} font-pixel-display text-[10px] cursor-pointer ${
                    sandboxModalTab === 'zombies'
                      ? 'bg-[#6b2f78] text-white'
                      : 'bg-[#1c2131] text-[#b8bfd4] hover:text-white'
                  }`}
                >
                  {tx('ZUMBIS & HORDAS', 'ZOMBIES & HORDES')}
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxModalTab('rules')}
                  className={`ui-focusable comic-btn ${isMobile ? 'min-h-[44px]' : 'py-2'} font-pixel-display text-[10px] cursor-pointer ${
                    sandboxModalTab === 'rules'
                      ? 'bg-[#ff6b21] text-white'
                      : 'bg-[#1c2131] text-[#b8bfd4] hover:text-white'
                  }`}
                >
                  {tx('REGRAS & ITENS', 'RULES & ITEMS')}
                </button>
              </div>

              {sandboxModalTab === 'zombies' && (
                <div key="sandbox-zombies" className="comic-tab-enter flex-1 overflow-y-auto flex flex-col gap-2.5 pr-1">
                  {/* Quick Presets */}
                  <div className="grid grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateSandboxRules((prev) => ({
                          ...getDefaultSandboxRules(prev.scenario),
                          scenario: prev.scenario,
                          lightSourceKind: prev.lightSourceKind,
                        }))
                      }
                      className={`${isMobile ? 'min-h-[40px]' : 'py-1.5'} px-2 bg-[#1c2230] border border-[#3a435c] text-[#ded6c3] hover:text-white font-pixel-ui text-[8.5px] cursor-pointer`}
                    >
                      {tx('Padrão', 'Default')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSandboxRules((prev) => {
                          const nextRules = { ...prev.zombieRules };
                          for (const def of getBuildModeZombieCatalog()) {
                            nextRules[def.id] = {
                              ...nextRules[def.id],
                              enabled: true,
                              startHorde: 1,
                            };
                          }
                          return { ...prev, zombieRules: nextRules };
                        })
                      }
                      className={`${isMobile ? 'min-h-[40px]' : 'py-1.5'} px-2 bg-[#2c192b] border border-[#a85ce6] text-[#f4dcff] hover:text-white font-pixel-ui text-[8.5px] cursor-pointer`}
                    >
                      {tx('Todos Horda 1', 'All Horde 1')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSandboxRules((prev) => {
                          const nextRules = { ...prev.zombieRules };
                          for (const def of getBuildModeZombieCatalog()) {
                            nextRules[def.id] = {
                              enabled: def.id === 'normal',
                              startHorde: def.id === 'normal' ? 1 : null,
                              countPerHorde: def.id === 'normal' ? 6 : 0,
                            };
                          }
                          return { ...prev, zombieRules: nextRules };
                        })
                      }
                      className={`${isMobile ? 'min-h-[40px]' : 'py-1.5'} px-2 bg-[#18261e] border border-[#2b4737] text-[#86d49c] hover:text-white font-pixel-ui text-[8.5px] cursor-pointer`}
                    >
                      {tx('Só Comuns', 'Commons Only')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSandboxRules((prev) => {
                          const nextRules = { ...prev.zombieRules };
                          for (const def of getBuildModeZombieCatalog()) {
                            nextRules[def.id] = {
                              enabled: true,
                              startHorde: 1,
                              countPerHorde: def.id === 'normal' ? 10 : 3,
                            };
                          }
                          return {
                            ...prev,
                            hordeIntervalSeconds: 3,
                            maxConcurrentZombies: 50,
                            zombieRules: nextRules,
                          };
                        })
                      }
                      className={`${isMobile ? 'min-h-[40px]' : 'py-1.5'} px-2 bg-[#38181b] border border-[#ff5959] text-[#ffcf70] hover:text-white font-pixel-ui text-[8.5px] cursor-pointer`}
                    >
                      {tx('Caos Máximo', 'Max Chaos')}
                    </button>
                  </div>

                  {/* Global Horde Parameters */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-[#12151e] border border-[#2a3040] p-2 flex flex-col gap-1">
                      <span className="font-pixel-ui text-[8px] text-[#9fa6b8]">{tx('INTERVALO', 'INTERVAL')}</span>
                      <select
                        value={sandboxRules.hordeIntervalSeconds}
                        onChange={(e) =>
                          updateSandboxRules((prev) => ({
                            ...prev,
                            hordeIntervalSeconds: Number(e.target.value),
                          }))
                        }
                        className="bg-[#0a0c12] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] px-2 py-1.5 outline-none"
                      >
                        {[2, 4, 6, 8, 12, 16].map((sec) => (
                          <option key={sec} value={sec}>
                            {sec}s
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="bg-[#12151e] border border-[#2a3040] p-2 flex flex-col gap-1">
                      <span className="font-pixel-ui text-[8px] text-[#9fa6b8]">{tx('MÁX. ZUMBIS', 'MAX ZOMBIES')}</span>
                      <select
                        value={sandboxRules.maxConcurrentZombies ?? 'auto'}
                        onChange={(e) =>
                          updateSandboxRules((prev) => ({
                            ...prev,
                            maxConcurrentZombies:
                              e.target.value === 'auto' ? null : Number(e.target.value),
                          }))
                        }
                        className="bg-[#0a0c12] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] px-2 py-1.5 outline-none"
                      >
                        <option value="auto">Auto</option>
                        {[8, 15, 24, 35, 50, 75].map((cap) => (
                          <option key={cap} value={cap}>
                            {cap}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="bg-[#12151e] border border-[#2a3040] p-2 flex flex-col gap-1">
                      <span className="font-pixel-ui text-[8px] text-[#9fa6b8]">{tx('VELOCIDADE', 'SPEED')}</span>
                      <select
                        value={sandboxRules.zombieSpeedMultiplier}
                        onChange={(e) =>
                          updateSandboxRules((prev) => ({
                            ...prev,
                            zombieSpeedMultiplier: Number(e.target.value),
                          }))
                        }
                        className="bg-[#0a0c12] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] px-2 py-1.5 outline-none"
                      >
                        {[0.6, 0.8, 1.0, 1.25, 1.5, 2.0].map((mult) => (
                          <option key={mult} value={mult}>
                            {mult}x
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Per-Zombie Horde Rows */}
                  <div className="flex flex-col gap-1.5">
                    {getBuildModeZombieCatalog().map((def) => {
                      const zRule = sandboxRules.zombieRules[def.id];
                      return (
                        <div
                          key={def.id}
                          className={`border p-2 flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap ${
                            zRule.enabled
                              ? 'bg-[#12151e] border-[#2e354a]'
                              : 'bg-[#0c0e14] border-[#1f2433] opacity-60'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              onClick={() =>
                                updateSandboxRules((prev) => ({
                                  ...prev,
                                  zombieRules: {
                                    ...prev.zombieRules,
                                    [def.id]: {
                                      ...prev.zombieRules[def.id],
                                      enabled: !prev.zombieRules[def.id].enabled,
                                    },
                                  },
                                }))
                              }
                              className={`${isMobile ? 'min-w-[44px] min-h-[40px]' : 'px-2 py-1'} font-pixel-display text-[8px] border cursor-pointer shrink-0 ${
                                zRule.enabled
                                  ? 'bg-[#1b2b22] border-[#86d49c] text-[#86d49c]'
                                  : 'bg-[#26181c] border-[#572e35] text-[#f08585]'
                              }`}
                            >
                              {zRule.enabled ? 'ON' : 'OFF'}
                            </button>
                            <div className="w-7 h-7 bg-[#0a0c12] border border-[#262c3d] flex items-center justify-center shrink-0">
                              <EditorSpritePreview tool="zombie_unit" zombieKind={def.id} />
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-pixel-ui text-[10px] text-[#f5efe0] truncate">
                                {def.name}
                              </span>
                              <span className="font-pixel-ui text-[8px] text-[#858d9e] tabular-nums">
                                {def.availableFromLabel} · {def.hp ?? '—'}HP
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <select
                              disabled={!zRule.enabled}
                              aria-label={tx(`Horda inicial ${def.name}`, `Start horde ${def.name}`)}
                              value={zRule.startHorde ?? 'auto'}
                              onChange={(e) => {
                                const val =
                                  e.target.value === 'auto' ? null : Number(e.target.value);
                                updateSandboxRules((prev) => ({
                                  ...prev,
                                  zombieRules: {
                                    ...prev.zombieRules,
                                    [def.id]: {
                                      ...prev.zombieRules[def.id],
                                      startHorde: val,
                                    },
                                  },
                                }));
                              }}
                              className="bg-[#0a0c12] border border-[#32384b] text-[#ffcf70] font-pixel-ui text-[9px] px-1.5 py-1.5 outline-none"
                            >
                              <option value="auto">{tx('Horda: Auto', 'Horde: Auto')}</option>
                              {Array.from({ length: 20 }, (_, i) => i + 1).map((h) => (
                                <option key={h} value={h}>
                                  {tx(`Horda ${h}`, `Horde ${h}`)}
                                </option>
                              ))}
                            </select>

                            <select
                              disabled={!zRule.enabled}
                              aria-label={tx(`Quantidade por horda ${def.name}`, `Count per horde ${def.name}`)}
                              value={zRule.countPerHorde ?? 'auto'}
                              onChange={(e) => {
                                const val =
                                  e.target.value === 'auto' ? null : Number(e.target.value);
                                updateSandboxRules((prev) => ({
                                  ...prev,
                                  zombieRules: {
                                    ...prev.zombieRules,
                                    [def.id]: {
                                      ...prev.zombieRules[def.id],
                                      countPerHorde: val,
                                    },
                                  },
                                }));
                              }}
                              className="bg-[#0a0c12] border border-[#32384b] text-[#86d49c] font-pixel-ui text-[9px] px-1.5 py-1.5 outline-none"
                            >
                              <option value="auto">{tx('Qtd: Auto', 'Qty: Auto')}</option>
                              {[0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25].map((cnt) => (
                                <option key={cnt} value={cnt}>
                                  {cnt}x
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {sandboxModalTab === 'rules' && (
                <div key="sandbox-rules" className="comic-tab-enter flex-1 overflow-y-auto flex flex-col gap-2.5 pr-1">
                  {/* Arena Mode Toggle */}
                  <div className="bg-[#12151e] border border-[#2a3040] p-2 flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-pixel-ui text-[8.5px] text-[#ffcf70]">{tx('MODO DA ARENA', 'ARENA MODE')}</span>
                    <div className="grid grid-cols-2 gap-1.5 w-full sm:w-[290px]">
                      <button
                        type="button"
                        onClick={() => updateSandboxRules((prev) => ({ ...prev, gameMode: 'survival' }))}
                        className={`py-1.5 px-2 font-pixel-display text-[8px] border-2 cursor-pointer ${
                          (sandboxRules.gameMode ?? 'survival') === 'survival'
                            ? 'bg-[#1b3556] border-[#6ea8f0] text-white'
                            : 'bg-[#0e1118] border-[#2c3345] text-[#9fa6b8]'
                        }`}
                      >
                        {tx('SOBREVIVÊNCIA', 'SURVIVAL')}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSandboxRules((prev) => ({ ...prev, gameMode: 'battle' }))}
                        className={`py-1.5 px-2 font-pixel-display text-[8px] border-2 cursor-pointer ${
                          sandboxRules.gameMode === 'battle'
                            ? 'bg-[#6b1d1d] border-[#ff6b6b] text-white'
                            : 'bg-[#0e1118] border-[#2c3345] text-[#9fa6b8]'
                        }`}
                      >
                        {tx('BATALHA (PVP)', 'BATTLE (PVP)')}
                      </button>
                    </div>
                  </div>

                  {/* Scenario, Light Source & Player Tuning */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="bg-[#12151e] border border-[#2a3040] p-2 flex flex-col gap-1.5">
                      <span className="font-pixel-ui text-[8.5px] text-[#ffcf70]">{tx('CENÁRIO', 'BIOME')}</span>
                      <div className="grid grid-cols-3 gap-1">
                        {(
                          [
                            { id: 'forest', label: tx('FLORESTA', 'FOREST'), cls: 'bg-[#1a2e21] border-[#86d49c] text-white' },
                            { id: 'graveyard', label: tx('CEMITÉRIO', 'GRAVEYARD'), cls: 'bg-[#2c192b] border-[#d478ff] text-white' },
                            { id: 'city', label: tx('CIDADE', 'CITY'), cls: 'bg-[#192838] border-[#66b8ff] text-white' },
                          ] as const
                        ).map((sc) => {
                          const unlocked = isAreaUnlocked(
                            getScenarioAreaId(sc.id),
                            editorStageProgress
                          );
                          return (
                            <button
                              key={sc.id}
                              type="button"
                              onClick={() => {
                                if (!unlocked) {
                                  soundEngine.playLockedRattle();
                                  return;
                                }
                                engineRef.current?.setEditorScenario(sc.id, false);
                                if (engineRef.current) {
                                  setSandboxRules(engineRef.current.getEditorSandboxRules());
                                }
                              }}
                              className={`py-1.5 font-pixel-ui text-[8px] border flex items-center justify-center gap-1 ${
                                !unlocked
                                  ? 'bg-[#0c0e14] border-[#242938] text-[#5c6375] opacity-65 cursor-not-allowed'
                                  : sandboxRules.scenario === sc.id
                                    ? `${sc.cls} cursor-pointer`
                                    : 'bg-[#0e1118] border-[#2c3345] text-[#9fa6b8] cursor-pointer'
                              }`}
                            >
                              {!unlocked && <PixelLockIcon size={9} />}
                              <span>{sc.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="bg-[#12151e] border border-[#2a3040] p-2 grid grid-cols-2 gap-2 items-center">
                      <div className="flex flex-col gap-1">
                        <span className="font-pixel-ui text-[8.5px] text-[#9fa6b8] flex items-center gap-1">
                          <PixelHeart filled size={11} />
                          <span>{tx('VIDA', 'HP')}</span>
                        </span>
                        <select
                          value={sandboxRules.playerMaxHp}
                          onChange={(e) =>
                            updateSandboxRules((prev) => ({
                              ...prev,
                              playerMaxHp: Number(e.target.value),
                            }))
                          }
                          className="bg-[#0a0c12] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] px-2 py-1.5 outline-none"
                        >
                          {[1, 2, 3, 5, 7, 10].map((hp) => (
                            <option key={hp} value={hp}>
                              {hp} HP
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-col gap-1">
                        <span className="font-pixel-ui text-[8.5px] text-[#9fa6b8]">{tx('VELOCIDADE', 'SPEED')}</span>
                        <select
                          value={sandboxRules.playerSpeedMultiplier}
                          onChange={(e) =>
                            updateSandboxRules((prev) => ({
                              ...prev,
                              playerSpeedMultiplier: Number(e.target.value),
                            }))
                          }
                          className="bg-[#0a0c12] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] px-2 py-1.5 outline-none"
                        >
                          {[0.7, 0.85, 1.0, 1.25, 1.5, 1.8].map((mult) => (
                            <option key={mult} value={mult}>
                              {mult}x
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {(sandboxRules.gameMode ?? 'survival') !== 'battle' && (
                    <div className="bg-[#151a28] border border-[#32466e] p-2.5 flex flex-col gap-2">
                      <span className="font-pixel-display text-[9px] text-[#90c4ff]">
                        {tx('CO-OP COM BOTS ALIADOS', 'CO-OP WITH ALLY BOTS')}
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="flex flex-col gap-1">
                          <span className="font-pixel-ui text-[8px] text-[#cbd5e1]">
                            {tx('BOTS ALIADOS NA PARTIDA', 'ALLY BOTS IN MATCH')}
                          </span>
                          <div className="grid grid-cols-4 gap-1">
                            {([0, 1, 2, 3] as const).map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() => {
                                  updateSandboxRules((prev) => ({ ...prev, coopBotCount: cnt }));
                                  setMatchSetup((prev) => ({
                                    ...prev,
                                    mode: cnt > 0 ? 'coop' : prev.mode,
                                    coopBotCount: cnt,
                                    coopPlayerCount:
                                      cnt > 0
                                        ? (Math.max(prev.coopPlayerCount, Math.min(4, 1 + cnt)) as
                                            | 2
                                            | 3
                                            | 4)
                                        : prev.coopPlayerCount,
                                  }));
                                }}
                                className={`py-1.5 font-pixel-display text-[8px] border cursor-pointer ${
                                  (sandboxRules.coopBotCount ?? 0) === cnt
                                    ? 'bg-[#244c7a] border-[#6ea8f0] text-white'
                                    : 'bg-[#0e1118] border-[#2c3345] text-[#9fa6b8]'
                                }`}
                              >
                                {cnt === 0 ? 'OFF' : `${cnt} ${cnt === 1 ? 'BOT' : 'BOTS'}`}
                              </button>
                            ))}
                          </div>
                        </div>

                        {(sandboxRules.coopBotCount ?? 0) > 0 && (
                          <div className="flex flex-col gap-1">
                            <span className="font-pixel-ui text-[8px] text-[#cbd5e1]">
                              {tx('PERFORMANCE BOTS', 'BOT DIFFICULTY')}
                            </span>
                            <div className="grid grid-cols-4 gap-1">
                              {(
                                [
                                  { id: 'easy', label: tx('FÁCIL', 'EASY') },
                                  { id: 'medium', label: tx('MÉDIO', 'MED') },
                                  { id: 'hard', label: tx('DIF.', 'HARD') },
                                  { id: 'extreme', label: tx('EXTR.', 'EXT.') },
                                ] as const
                              ).map((lvl) => (
                                <button
                                  key={lvl.id}
                                  type="button"
                                  onClick={() => {
                                    updateSandboxRules((prev) => ({ ...prev, botDifficulty: lvl.id }));
                                    setMatchSetup((prev) => ({ ...prev, botDifficulty: lvl.id }));
                                  }}
                                  className={`py-1.5 px-1 font-pixel-ui text-[7.5px] border cursor-pointer ${
                                    (sandboxRules.botDifficulty ?? 'medium') === lvl.id
                                      ? 'bg-[#361c38] border-[#d478ff] text-white'
                                      : 'bg-[#0e1118] border-[#2c3345] text-[#9fa6b8]'
                                  }`}
                                >
                                  {lvl.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {sandboxRules.gameMode === 'battle' && (
                    <div className="bg-[#1b1218] border border-[#6b2d3c] p-2.5 flex flex-col gap-2">
                      <span className="font-pixel-display text-[9px] text-[#ff9b9b]">
                        {tx('REGRAS DE BATALHA & BOTS', 'BATTLE RULES & BOTS')}
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="flex flex-col gap-1">
                          <span className="font-pixel-ui text-[8px] text-[#cbd5e1]">{tx('BOTS NA ARENA', 'BOTS IN ARENA')}</span>
                          <div className="grid grid-cols-3 gap-1">
                            {([1, 2, 3] as const).map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() =>
                                  updateSandboxRules((prev) => ({ ...prev, battleBotCount: cnt }))
                                }
                                className={`py-1.5 font-pixel-display text-[8px] border cursor-pointer ${
                                  (sandboxRules.battleBotCount ?? 3) === cnt
                                    ? 'bg-[#6b1d1d] border-[#ff6b6b] text-white'
                                    : 'bg-[#0e1118] border-[#2c3345] text-[#9fa6b8]'
                                }`}
                              >
                                {cnt} {cnt === 1 ? 'BOT' : 'BOTS'}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-col gap-1">
                          <span className="font-pixel-ui text-[8px] text-[#cbd5e1]">{tx('PERFORMANCE BOTS', 'BOT DIFFICULTY')}</span>
                          <div className="grid grid-cols-4 gap-1">
                            {(
                              [
                                { id: 'easy', label: tx('FÁCIL', 'EASY') },
                                { id: 'medium', label: tx('MÉDIO', 'MED') },
                                { id: 'hard', label: tx('DIF.', 'HARD') },
                                { id: 'extreme', label: tx('EXTR.', 'EXT.') },
                              ] as const
                            ).map((lvl) => (
                              <button
                                key={lvl.id}
                                type="button"
                                onClick={() =>
                                  updateSandboxRules((prev) => ({ ...prev, botDifficulty: lvl.id }))
                                }
                                className={`py-1.5 px-1 font-pixel-ui text-[7.5px] border cursor-pointer ${
                                  (sandboxRules.botDifficulty ?? 'medium') === lvl.id
                                    ? 'bg-[#361c38] border-[#d478ff] text-white'
                                    : 'bg-[#0e1118] border-[#2c3345] text-[#9fa6b8]'
                                }`}
                              >
                                {lvl.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-col gap-1">
                          <span className="font-pixel-ui text-[8px] text-[#cbd5e1]">{tx('REGRA', 'RULE')}</span>
                          <div className="grid grid-cols-2 gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                updateSandboxRules((prev) => ({ ...prev, battleWinRule: 'timed' }))
                              }
                              className={`py-1.5 px-1 font-pixel-ui text-[8px] border cursor-pointer ${
                                (sandboxRules.battleWinRule ?? 'timed') === 'timed'
                                  ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                                  : 'bg-[#0e1118] border-[#2c3345] text-[#9fa6b8]'
                              }`}
                            >
                              {tx('POR TEMPO (4S)', 'TIMED (4S)')}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateSandboxRules((prev) => ({ ...prev, battleWinRule: 'hardcore' }))
                              }
                              className={`py-1.5 px-1 font-pixel-ui text-[8px] border cursor-pointer ${
                                sandboxRules.battleWinRule === 'hardcore'
                                  ? 'bg-[#6b1d1d] border-[#ff6b6b] text-white'
                                  : 'bg-[#0e1118] border-[#2c3345] text-[#9fa6b8]'
                              }`}
                            >
                              HARDCORE
                            </button>
                          </div>
                        </div>

                        {!isMobile && (
                          <div className="flex flex-col gap-1">
                            <span className="font-pixel-ui text-[8px] text-[#cbd5e1]">{tx('PONTARIA', 'AIM')}</span>
                            <div className="grid grid-cols-2 gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  updateSandboxRules((prev) => ({ ...prev, battleAimPolicy: 'manual' }))
                                }
                                className={`py-1.5 px-1 font-pixel-ui text-[8px] border cursor-pointer ${
                                  (sandboxRules.battleAimPolicy ?? 'nearest') === 'manual'
                                    ? 'bg-[#202638] border-[#7dd3fc] text-white'
                                    : 'bg-[#0e1118] border-[#2c3345] text-[#9fa6b8]'
                                }`}
                              >
                                MANUAL
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSandboxRules((prev) => ({ ...prev, battleAimPolicy: 'nearest' }))
                                }
                                className={`py-1.5 px-1 font-pixel-ui text-[8px] border cursor-pointer ${
                                  (sandboxRules.battleAimPolicy ?? 'nearest') === 'nearest'
                                    ? 'bg-[#202638] border-[#7dd3fc] text-white'
                                    : 'bg-[#0e1118] border-[#2c3345] text-[#9fa6b8]'
                                }`}
                              >
                                {tx('MAIS PRÓXIMO', 'NEAREST')}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Visual Sandbox Rules Grid (Unified from Editor Sidebar + Modal) */}
                  <div className="bg-[#12151e] border border-[#2a3040] p-2.5 flex flex-col gap-2">
                    <span className="font-pixel-ui text-[9px] text-[#ffcf70]">{tx('REGRAS DO MAPA', 'MAP RULES')}</span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {(
                        [
                          {
                            key: 'endlessSurvival',
                            label: tx('Modo Infinito', 'Endless Mode'),
                            icon: <PixelStarIcon filled size={14} redLine />,
                          },
                          {
                            key: 'infiniteFire',
                            label: tx('Fogo Infinito', 'Infinite Fire'),
                            icon: <PixelFlame level={6} size={14} />,
                          },
                          {
                            key: 'noDarknessDefeat',
                            label: tx('Sem Escuridão', 'No Darkness'),
                            icon: <PixelTorchIcon size={12} />,
                          },
                          {
                            key: 'spawnFromGraves',
                            label: tx('Covas Spawnam', 'Graves Spawn'),
                            icon: <PixelSkullIcon size={14} />,
                          },
                          {
                            key: 'spawnFromEdges',
                            label: tx('Spawn Bordas', 'Edge Spawns'),
                            icon: <PixelMoveIcon size={13} />,
                          },
                          {
                            key: 'zombieDrops',
                            label: tx('Drop Zumbis', 'Zombie Drops'),
                            icon: <PixelBoneFuelIcon size={14} />,
                          },
                          {
                            key: 'allowSnowstorm',
                            label: tx('Chuva Neve', 'Snowstorm'),
                            icon: <PixelTorchIcon size={12} />,
                          },
                          {
                            key: 'allowRedImpala',
                            label: tx('Impala Verm.', 'Red Impala'),
                            icon: <PixelFlame level={3} size={14} />,
                          },
                        ] as const
                      ).map((flag) => {
                        const active = Boolean(sandboxRules[flag.key]);
                        return (
                          <button
                            key={flag.key}
                            type="button"
                            onClick={() =>
                              updateSandboxRules((prev) => ({
                                ...prev,
                                [flag.key]: !prev[flag.key],
                              }))
                            }
                            className={`min-h-[44px] px-2 py-1.5 border-2 flex items-center gap-2 cursor-pointer text-left ${
                              active
                                ? 'bg-[#183825] border-[#52b878] text-[#e9fff1]'
                                : 'bg-[#0e1118] border-[#262c3d] text-[#858d9e] hover:text-white'
                            }`}
                          >
                            <span className="shrink-0">{flag.icon}</span>
                            <span className="font-pixel-ui text-[8.5px] leading-tight">
                              {flag.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Item Generation Visual Icon Grid */}
                  <div className="bg-[#12151e] border border-[#2a3040] p-2.5 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-pixel-ui text-[9px] text-[#86d49c]">
                        {tx('GERAÇÃO DE ITENS', 'ITEM GENERATION')}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const enabled = !sandboxRules.itemGeneration;
                          updateSandboxRules((prev) => ({
                            ...prev,
                            itemGeneration: enabled,
                            spawnEmbers: enabled,
                            spawnZombieRemnants: enabled,
                            spawnBranches: enabled,
                            spawnTrunks: enabled,
                            spawnTreeDrops: enabled,
                            spawnMatches: enabled,
                            spawnCharcoal: enabled,
                            spawnHearts: enabled,
                          }));
                        }}
                        className={`px-2.5 py-1 border font-pixel-display text-[8px] cursor-pointer ${
                          sandboxRules.itemGeneration
                            ? 'bg-[#183825] border-[#52b878] text-[#9ef0bc]'
                            : 'bg-[#26181c] border-[#572e35] text-[#f08585]'
                        }`}
                      >
                        {sandboxRules.itemGeneration ? tx('TODOS ON', 'ALL ON') : tx('TODOS OFF', 'ALL OFF')}
                      </button>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          {
                            key: 'spawnBranches',
                            label: tx('Galhos', 'Branches'),
                            icon: <EditorSpritePreview tool="branch" />,
                          },
                          {
                            key: 'spawnTrunks',
                            label: tx('Troncos', 'Trunks'),
                            icon: <EditorSpritePreview tool="trunk" />,
                          },
                          {
                            key: 'spawnEmbers',
                            label: tx('Brasas', 'Embers'),
                            icon: <PixelEmberIcon size={20} />,
                          },
                          {
                            key: 'spawnZombieRemnants',
                            label: tx('Restos', 'Remnants'),
                            icon: <PixelBoneFuelIcon size={20} />,
                          },
                          {
                            key: 'spawnTreeDrops',
                            label: tx('Árvores', 'Trees'),
                            icon: <EditorSpritePreview tool="pine" />,
                          },
                          {
                            key: 'spawnMatches',
                            label: tx('Fósforos', 'Matches'),
                            icon: <PixelMatchIcon size={20} />,
                          },
                          {
                            key: 'spawnCharcoal',
                            label: tx('Carvão', 'Charcoal'),
                            icon: <PixelCharcoalIcon size={20} />,
                          },
                          {
                            key: 'spawnHearts',
                            label: tx('Corações', 'Hearts'),
                            icon: <PixelHeart filled size={20} />,
                          },
                        ] as const
                      ).map((itemFlag) => {
                        const active = sandboxRules[itemFlag.key];
                        return (
                          <button
                            key={itemFlag.key}
                            type="button"
                            onClick={() => {
                              const checked = !sandboxRules[itemFlag.key];
                              updateSandboxRules((prev) => {
                                const next = { ...prev, [itemFlag.key]: checked };
                                const anyOn =
                                  next.spawnEmbers ||
                                  next.spawnZombieRemnants ||
                                  next.spawnBranches ||
                                  next.spawnTrunks ||
                                  next.spawnTreeDrops ||
                                  next.spawnMatches ||
                                  next.spawnCharcoal ||
                                  next.spawnHearts;
                                return { ...next, itemGeneration: anyOn };
                              });
                            }}
                            className={`min-h-[54px] p-1.5 border-2 flex flex-col items-center justify-center gap-1 cursor-pointer ${
                              active
                                ? 'bg-[#2b1f14] border-[#ffaa5e] text-white'
                                : 'bg-[#0e1118] border-[#262c3d] text-[#6d7487] opacity-60 hover:opacity-90'
                            }`}
                          >
                            <div className="w-7 h-7 flex items-center justify-center">
                              {itemFlag.icon}
                            </div>
                            <span className="font-pixel-ui text-[8px] leading-none truncate w-full text-center">
                              {itemFlag.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* LAN Lobby Modal (Create / Auto-Scan / Manual IP / Host & Guest Room) */}
        {lanModalAnim.rendered && (
          <div
            data-nav-scope={!lanModalAnim.closing ? 'active' : undefined}
            className={`pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#06080d]/92 z-[55] overflow-y-auto ${
              isMobile ? 'px-2 py-1.5' : 'px-3 sm:px-5 py-3'
            } ${
              lanModalAnim.closing ? 'comic-backdrop-out' : 'comic-backdrop-in'
            }`}
          >
            <div
              className={`comic-panel comic-scope comic-halftone-dark ${
                lanModalAnim.closing ? 'comic-modal-out' : 'comic-modal-pop'
              } bg-[#141722] w-full max-w-[740px] flex flex-col ${
                isMobile ? 'px-3 py-2.5 max-h-[97%] gap-2' : 'px-4 sm:px-6 py-4 max-h-[94%] gap-3'
              }`}
            >
              {/* Header */}
              <div className={`flex items-center justify-between gap-2 border-b-[3px] border-[#050608] shrink-0 ${isMobile ? 'pb-1.5' : 'pb-2.5'}`}>
                <div className="flex items-center gap-2.5">
                  <span
                    className={`comic-caption px-2 py-0.5 font-pixel-display text-[7.5px] -rotate-2 ${
                      lanRoom?.transport === 'online' || lanMenuSection === 'online_bots'
                        ? '!bg-[#9ef0bc]'
                        : '!bg-[#5ce1ff]'
                    }`}
                  >
                    {lanRoom?.transport === 'online' ? 'ONLINE' : lanMenuSection === 'lan' ? 'LAN' : 'MP'}
                  </span>
                  {(lanTab !== 'menu' || lanMenuSection === 'lan') && (
                    <span className={lanRoom?.transport === 'online' ? 'text-[#86d49c]' : 'text-[#5ce1ff]'}>
                      <PixelWifiIcon size={16} />
                    </span>
                  )}
                  <h2 className="font-comic-display text-[25px] sm:text-[30px] leading-none text-[#dbeeff] drop-shadow-[2px_2px_0_#050608]">
                    {lanTab === 'host'
                      ? lanRoom?.transport === 'online'
                        ? tx('SALA ONLINE · ANFITRIÃO', 'ONLINE ROOM · HOST')
                        : tx('SALA LAN · ANFITRIÃO', 'LAN ROOM · HOST')
                      : lanTab === 'guest'
                        ? lanRoom?.transport === 'online'
                          ? tx('SALA ONLINE · CONVIDADO', 'ONLINE ROOM · GUEST')
                          : tx('SALA LAN · CONVIDADO', 'LAN ROOM · GUEST')
                        : lanMenuSection === 'lan'
                          ? tx('MULTIPLAYER LAN', 'LAN MULTIPLAYER')
                          : lanMenuSection === 'online_bots'
                            ? tx('MULTIPLAYER ONLINE / BOTS', 'ONLINE / BOTS MULTIPLAYER')
                            : 'MULTIPLAYER'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (lanTab === 'menu') {
                      if (lanMenuSection !== 'choose') {
                        setLanMenuSection('choose');
                      } else {
                        setLanPendingMap(null);
                        setLanModalOpen(false);
                      }
                    } else {
                      void cleanupLanSession(false);
                      setLanModalOpen(false);
                    }
                  }}
                  className={`ui-focusable comic-btn px-3 bg-[#24293b] font-pixel-ui text-[10px] text-[#f7ebd0] hover:text-white cursor-pointer ${
                    isMobile ? 'min-h-[44px]' : 'py-1.5'
                  }`}
                >
                  {lanTab === 'menu' ? tx('VOLTAR', 'BACK') : tx('SAIR DA SALA', 'LEAVE ROOM')}
                </button>
              </div>

              {lanError && (
                <div className="bg-[#36161b] border border-[#ff6b6b] px-3 py-1.5 font-pixel-ui text-[10px] text-[#ffb8b8]">
                  {lanError}
                </div>
              )}
              {lanNotice && (
                <div className="bg-[#183825] border border-[#52b878] px-3 py-1.5 font-pixel-ui text-[10px] text-[#b8ffd2]">
                  {lanNotice}
                </div>
              )}

              {/* TAB 1: MENU (Split into 2 extreme sections: LAN vs Online/Bots) */}
              {lanTab === 'menu' && (
                <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3 pr-0.5">
                  {lanPendingMap && (
                    <div className="bg-[#172133] border border-[#6ea8f0] px-3 py-2 flex items-center justify-between gap-2">
                      <div className="flex flex-col min-w-0">
                        <span className="font-pixel-display text-[8.5px] text-[#7dd3fc]">
                          {tx('ARENA SELECIONADA PARA CRIAR SALA', 'ARENA SELECTED TO HOST ROOM')}
                        </span>
                        <span className="font-pixel-ui text-[10px] text-white truncate">
                          {lanPendingMap.title}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLanPendingMap(null)}
                        className="ui-focusable px-2 py-1 bg-[#1e2636] border border-[#3c4459] font-pixel-ui text-[8.5px] text-[#cbd5e1] cursor-pointer shrink-0"
                      >
                        {tx('LIMPAR', 'CLEAR')}
                      </button>
                    </div>
                  )}

                  {/* Reconnect Banner if previous mid-match drop token exists */}
                  {lanSavedReconnect && (
                    <div className="bg-[#232012] border-2 border-[#ffcf70] px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex flex-col">
                        <span className="font-pixel-display text-[9px] text-[#ffcf70]">
                          {tx('PARTIDA RECENTE ENCONTRADA', 'RECENT MATCH FOUND')}
                        </span>
                        <span className="font-pixel-ui text-[9px] text-[#ded6c3] tabular-nums">
                          {lanSavedReconnect.hostName} ·{' '}
                          {lanSavedReconnect.transport === 'online'
                            ? `Online (${lanSavedReconnect.onlineCode})`
                            : `${lanSavedReconnect.hostIp}:${lanSavedReconnect.wsPort}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={lanConnecting}
                          onClick={() => {
                            if (lanSavedReconnect.transport === 'online' && lanSavedReconnect.onlineCode) {
                              void handleJoinOnlineRoom(
                                lanSavedReconnect.onlineCode,
                                lanSavedReconnect.sessionToken
                              );
                            } else {
                              void handleJoinLanRoom(
                                lanSavedReconnect.hostIp,
                                lanSavedReconnect.wsPort,
                                lanSavedReconnect.sessionToken
                              );
                            }
                          }}
                          className="ui-focusable min-h-[40px] px-3 bg-[#d9531e] text-white font-pixel-display text-[9px] pixel-btn cursor-pointer"
                        >
                          {tx('RECONECTAR', 'RECONNECT')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            saveLanReconnectInfo(null);
                            setLanSavedReconnect(null);
                          }}
                          className="ui-focusable min-h-[40px] px-2.5 bg-[#26181c] border border-[#572e35] text-[#f08585] font-pixel-ui text-[9px] cursor-pointer"
                        >
                          {tx('LIMPAR', 'CLEAR')}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Nickname */}
                  <div className="bg-[#12151e] border border-[#2a3040] p-3 flex flex-col gap-1">
                    <span className="font-pixel-ui text-[9px] text-[#b8b2a2]">{tx('SEU APELIDO NAS SALAS', 'YOUR ROOM NICKNAME')}</span>
                    <input
                      type="text"
                      value={lanNickname}
                      maxLength={14}
                      onChange={(e) => setLanNickname(e.target.value)}
                      placeholder={tx('Sobrevivente', 'Survivor')}
                      className={`ui-focusable px-2.5 bg-[#0a0c12] border-2 border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] outline-none focus:border-[#6ea8f0] ${
                        isMobile ? 'min-h-[44px]' : 'py-2'
                      }`}
                    />
                  </div>

                  {/* Choice View: 2 Separated Buttons at Opposite Extremes */}
                  {lanMenuSection === 'choose' && (
                    <div key="lan-choose" className="comic-tab-enter flex flex-col sm:flex-row items-stretch justify-between gap-4 pt-1">
                      <button
                        type="button"
                        data-default-focus="true"
                        onClick={() => {
                          setLanMenuSection('lan');
                          if (isNativeLanSupported()) {
                            void handleScanLanHosts();
                          }
                        }}
                        className="ui-focusable comic-choice-card comic-halftone-dark flex-1 bg-[#182840] hover:bg-[#203657] p-4 flex flex-col items-start justify-between gap-2 text-left cursor-pointer min-h-[128px] -rotate-1"
                      >
                        <span className="comic-caption !bg-[#5ce1ff] px-2 py-0.5 font-pixel-display text-[8px]">
                          WI-FI · LOCAL
                        </span>
                        <span className="font-comic-display text-[26px] leading-none text-[#d6eeff] drop-shadow-[2px_2px_0_#050608]">
                          {tx('MULTIPLAYER LAN', 'LAN MULTIPLAYER')}
                        </span>
                        <span className="font-pixel-ui text-[9px] text-[#c7dcf2] leading-relaxed">
                          {tx(
                            'Criar salas no LAN (Wi-Fi / Hotspot), busca automática e conexão manual por IP.',
                            'Create LAN rooms (Wi-Fi / Hotspot), auto-scan, and direct IP join.'
                          )}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setLanMenuSection('online_bots')}
                        className="ui-focusable comic-choice-card comic-halftone-dark flex-1 bg-[#163026] hover:bg-[#1e4234] p-4 flex flex-col items-end justify-between gap-2 text-right cursor-pointer min-h-[128px] rotate-1"
                      >
                        <span className="comic-caption !bg-[#9ef0bc] px-2 py-0.5 font-pixel-display text-[8px]">
                          WEB · OFFLINE
                        </span>
                        <span className="font-comic-display text-[26px] leading-none text-[#d9ffe7] drop-shadow-[2px_2px_0_#050608]">
                          ONLINE / BOTS
                        </span>
                        <span className="font-pixel-ui text-[9px] text-[#cbe6d6] leading-relaxed">
                          {tx(
                            'Criar ou entrar em sala online por código privado e jogar Batalha Solo com bots.',
                            'Create or join an online room by private code and play Solo Battle with bots.'
                          )}
                        </span>
                      </button>
                    </div>
                  )}

                  {/* Section Switcher when inside LAN or Online/Bots */}
                  {lanMenuSection !== 'choose' && (
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setLanMenuSection('choose')}
                        className="ui-focusable px-3 py-1.5 bg-[#1b202e] border border-[#3a435c] text-[#ded6c3] hover:text-white font-pixel-ui text-[8.5px] cursor-pointer"
                      >
                        &larr; {tx('ESCOLHER MODO', 'CHOOSE MODE')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (lanMenuSection === 'lan') {
                            setLanMenuSection('online_bots');
                          } else {
                            setLanMenuSection('lan');
                            if (isNativeLanSupported()) {
                              void handleScanLanHosts();
                            }
                          }
                        }}
                        className="ui-focusable px-3 py-1.5 bg-[#172133] border border-[#4e6b99] text-[#bae6fd] hover:text-white font-pixel-ui text-[8.5px] cursor-pointer"
                      >
                        {lanMenuSection === 'lan' ? tx('IR PARA ONLINE / BOTS', 'GO TO ONLINE / BOTS') : tx('IR PARA LAN', 'GO TO LAN')}
                      </button>
                    </div>
                  )}

                  {/* Online Private Rooms + Solo Battle vs Bots */}
                  {lanMenuSection === 'online_bots' && (
                    <div key="lan-online-bots" className="comic-tab-enter flex flex-col gap-3">
                      <div className="bg-[#11191d] border-2 border-[#357a62] p-3 flex flex-col gap-2.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-pixel-display text-[9.5px] text-[#9ef0bc]">
                            {tx('SALA PRIVADA ONLINE (CÓDIGO)', 'ONLINE PRIVATE ROOM (CODE)')}
                          </span>
                          <span className="font-pixel-ui text-[8px] text-[#86d49c]/90">
                            {tx('PC · ANDROID · NAVEGADOR', 'PC · ANDROID · BROWSER')}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            data-default-focus="true"
                            disabled={lanConnecting}
                            onClick={() =>
                              void handleCreateLanRoom(lanPendingMap ?? undefined, 'online')
                            }
                            className={`ui-focusable w-full bg-[#1e6b4a] hover:bg-[#25855c] border-2 border-[#52b878] text-[#fff8e7] font-pixel-display text-[10px] cursor-pointer flex items-center justify-center shadow-[0_3px_0_#0d3323] ${
                              isMobile ? 'min-h-[46px]' : 'py-2.5'
                            }`}
                          >
                            <span>{lanConnecting ? tx('ABRINDO...', 'OPENING...') : tx('CRIAR SALA ONLINE', 'CREATE ONLINE ROOM')}</span>
                          </button>

                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={lanOnlineCodeInput}
                              maxLength={12}
                              onChange={(e) => setLanOnlineCodeInput(e.target.value.toUpperCase())}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && !lanConnecting) {
                                  e.preventDefault();
                                  void handleJoinOnlineRoom(lanOnlineCodeInput);
                                }
                              }}
                              placeholder={tx('CÓDIGO (EX: MG-4829A)', 'CODE (E.G. MG-4829A)')}
                              className={`flex-1 min-w-0 px-2.5 bg-[#0a0c12] border-2 border-[#2f5246] text-[#f5efe0] font-pixel-display text-[10px] tracking-wider uppercase outline-none focus:border-[#86d49c] tabular-nums ${
                                isMobile ? 'min-h-[46px]' : 'py-2'
                              }`}
                            />
                            <button
                              type="button"
                              disabled={lanConnecting}
                              onClick={() => void handleJoinOnlineRoom(lanOnlineCodeInput)}
                              className={`ui-focusable px-3 bg-[#1b3556] border-2 border-[#6ea8f0] text-white hover:bg-[#244670] font-pixel-display text-[9.5px] cursor-pointer shrink-0 ${
                                isMobile ? 'min-h-[46px]' : 'py-2.5'
                              }`}
                            >
                              {lanConnecting ? '...' : tx('ENTRAR', 'JOIN')}
                            </button>
                          </div>
                        </div>

                        <span className="font-pixel-ui text-[8.5px] text-[#9eb5b0] leading-relaxed">
                          {tx(
                            'Crie uma sala para gerar um código privado e jogar à distância com amigos via WebRTC P2P. Sem precisar de conta.',
                            'Create a room to generate a private code and play remotely with friends over WebRTC P2P. No account required.'
                          )}
                        </span>
                      </div>

                      {/* Solo Battle vs Bots (Offline) */}
                      <div className="bg-[#1b1218] border-2 border-[#6b2d3c] p-3 flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="font-pixel-display text-[9.5px] text-[#ff9b9b]">
                            {tx('MODO BATALHA SOLO VS BOTS (OFFLINE)', 'SOLO BATTLE VS BOTS MODE (OFFLINE)')}
                          </span>
                          <span className="font-pixel-ui text-[8.5px] text-[#cbd5e1]">
                            {tx(
                              'Enfrente 1 a 3 bots em arena 4x com nível de dificuldade e regras próprias.',
                              'Face 1 to 3 bots in a 4x arena with custom difficulty and rules.'
                            )}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const progress = loadStageProgress();
                            setSoloBattleConfig((prev) => ({
                              ...prev,
                              soloCharacter: isCharacterUnlocked(
                                prev.soloCharacter,
                                progress,
                                vanguardaCheat
                              )
                                ? prev.soloCharacter
                                : 'red',
                              seedText: generateRandomSeed(),
                            }));
                            setSoloBattleModalOpen(true);
                          }}
                          className={`ui-focusable px-4 bg-[#6b1d1d] hover:bg-[#822626] border-2 border-[#ff6b6b] text-white font-pixel-display text-[9.5px] cursor-pointer shrink-0 ${
                            isMobile ? 'min-h-[44px]' : 'py-2.5'
                          }`}
                        >
                          {tx('BATALHA SOLO', 'SOLO BATTLE')}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Rede Local (LAN Wi-Fi / Hotspot) */}
                  {lanMenuSection === 'lan' && (
                    <div key="lan-local" className="comic-tab-enter">
                    {isNativeLanSupported() ? (
                      <div className="bg-[#12151e] border border-[#2a3040] p-3 flex flex-col gap-2.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[#6ea8f0]">
                              <PixelWifiIcon size={13} />
                            </span>
                            <span className="font-pixel-display text-[9.5px] text-[#7dd3fc]">
                              {tx('REDE LOCAL (WI-FI / HOTSPOT)', 'LOCAL NETWORK (WI-FI / HOTSPOT)')}
                            </span>
                          </div>
                          <button
                            type="button"
                            data-default-focus="true"
                            disabled={lanConnecting}
                            onClick={() =>
                              void handleCreateLanRoom(lanPendingMap ?? undefined, 'lan')
                            }
                            className={`ui-focusable px-3 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[9px] pixel-btn cursor-pointer flex items-center gap-1.5 ${
                              isMobile ? 'min-h-[40px]' : 'py-1.5'
                            }`}
                          >
                            <PixelWifiIcon size={11} />
                            <span>{tx('CRIAR SALA LAN', 'CREATE LAN ROOM')}</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="bg-[#0e1118] border border-[#232938] p-2.5 flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-pixel-display text-[8.5px] text-[#ffcf70]">
                                {tx('SALAS NO WI-FI / HOTSPOT', 'WI-FI / HOTSPOT ROOMS')}
                              </span>
                              <button
                                type="button"
                                disabled={lanScanning}
                                onClick={() => void handleScanLanHosts()}
                                className={`ui-focusable px-2 bg-[#1b3556] border border-[#6ea8f0] text-[#dbeeff] font-pixel-ui text-[8.5px] cursor-pointer ${
                                  isMobile ? 'min-h-[36px]' : 'py-1'
                                }`}
                              >
                                {lanScanning ? tx('BUSCANDO...', 'SCANNING...') : tx('ATUALIZAR', 'REFRESH')}
                              </button>
                            </div>

                            <div className="flex flex-col gap-1.5 max-h-[150px] overflow-y-auto">
                              {lanDiscoveredRooms.length === 0 ? (
                                <div className="py-4 text-center font-pixel-ui text-[8.5px] text-[#7a8299]">
                                  {lanScanning
                                    ? tx('Procurando anfitrião na rede local...', 'Searching for host on local network...')
                                    : tx('Nenhuma sala encontrada automaticamente. Use o IP ao lado ou clique em Atualizar.', 'No rooms found automatically. Use the IP field or click Refresh.')}
                                </div>
                              ) : (
                                lanDiscoveredRooms.map((r) => (
                                  <button
                                    key={`${r.roomId}-${r.hostIp}:${r.wsPort}`}
                                    type="button"
                                    disabled={lanConnecting}
                                    onClick={() => void handleJoinLanRoom(r.hostIp, r.wsPort)}
                                    className="ui-focusable bg-[#181c26] hover:bg-[#222938] border-2 border-[#3c4a6b] hover:border-[#6ea8f0] px-2.5 py-2 flex items-center justify-between gap-2 text-left cursor-pointer min-h-[44px]"
                                  >
                                    <div className="flex flex-col min-w-0">
                                      <span className="font-pixel-display text-[9.5px] text-[#fff8e7] truncate">
                                        {r.hostName}
                                      </span>
                                      <span className="font-pixel-ui text-[8.5px] text-[#9fa6b8] truncate">
                                        {r.mapTitle} · {r.hostIp}
                                      </span>
                                    </div>
                                    <span className="px-2 py-0.5 bg-[#1b3556] border border-[#6ea8f0] font-pixel-display text-[8.5px] text-[#dbeeff] shrink-0 tabular-nums">
                                      {r.playerCount}/{r.maxPlayers}
                                    </span>
                                  </button>
                                ))
                              )}
                            </div>
                          </div>

                          <div className="bg-[#0e1118] border border-[#232938] p-2.5 flex flex-col gap-2 justify-between">
                            <div className="flex flex-col gap-2">
                              <span className="font-pixel-display text-[8.5px] text-[#86d49c]">
                                {tx('CONEXÃO MANUAL POR IP', 'MANUAL IP CONNECTION')}
                              </span>
                              <div className="grid grid-cols-3 gap-1.5">
                                <input
                                  type="text"
                                  value={lanManualIp}
                                  onChange={(e) => setLanManualIp(e.target.value)}
                                  placeholder="192.168.43.1"
                                  className={`col-span-2 px-2 bg-[#0a0c12] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] outline-none focus:border-[#86d49c] tabular-nums ${
                                    isMobile ? 'min-h-[42px]' : 'py-1.5'
                                  }`}
                                />
                                <input
                                  type="text"
                                  value={lanManualPort}
                                  onChange={(e) => setLanManualPort(e.target.value)}
                                  placeholder="7777"
                                  className={`px-2 bg-[#0a0c12] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] outline-none focus:border-[#86d49c] tabular-nums ${
                                    isMobile ? 'min-h-[42px]' : 'py-1.5'
                                  }`}
                                />
                              </div>
                              <span className="font-pixel-ui text-[8px] text-[#7a8299] leading-relaxed">
                                {tx('Hotspot Android: geralmente 192.168.43.1.', 'Android Hotspot: usually 192.168.43.1.')}
                              </span>
                            </div>

                            <button
                              type="button"
                              disabled={lanConnecting}
                              onClick={() => void handleJoinLanRoom(lanManualIp, Number(lanManualPort))}
                              className={`ui-focusable w-full bg-[#1b3556] border-2 border-[#6ea8f0] text-white hover:bg-[#244670] font-pixel-display text-[9.5px] cursor-pointer ${
                                isMobile ? 'min-h-[42px]' : 'py-2'
                              }`}
                            >
                              {lanConnecting ? tx('CONECTANDO...', 'CONNECTING...') : tx('ENTRAR POR IP', 'JOIN BY IP')}
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-[#12151e] border border-[#2a3040] px-3 py-3 flex items-center gap-2">
                        <span className="text-[#6ea8f0]">
                          <PixelWifiIcon size={13} />
                        </span>
                        <span className="font-pixel-ui text-[8.5px] text-[#8d94a6]">
                          {tx(
                            'Modo Rede Local (Wi-Fi direto por IP) disponível nos aplicativos PC (.exe) e Android (.apk). No navegador, use a opção Multiplayer Online / Bots.',
                            'Local Network Mode (Direct Wi-Fi by IP) is available in the PC (.exe) and Android (.apk) apps. In the browser, use Online / Bots Multiplayer.'
                          )}
                        </span>
                      </div>
                    )}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2 & 3: HOST OR GUEST LOBBY */}
              {(lanTab === 'host' || lanTab === 'guest') && lanRoom && (() => {
                const isHost = lanTab === 'host';
                const isOnlineRoom = lanRoom.transport === 'online';
                const occupiedCount = lanRoom.slots.filter((s) => s.occupied).length;
                const localSlot =
                  lanRoom.slots.find((s) => s.playerId === lanLocalPlayerId) ?? lanRoom.slots[0];
                const armoryList = readyArmoryWeapons.filter(
                  (w) => w.id !== 'axe' && w.id !== 'torch' && isArmoryWeaponUnlocked(w.id)
                );
                const cycleWeapon = (cur: WeaponId, delta: -1 | 1): WeaponId => {
                  if (armoryList.length <= 1) return cur;
                  const idx = armoryList.findIndex((w) => w.id === cur);
                  const safe = idx >= 0 ? idx : 0;
                  return armoryList[(safe + delta + armoryList.length) % armoryList.length]?.id ?? cur;
                };
                const roomShareValue = isOnlineRoom
                  ? lanRoom.onlineCode || lanRoom.roomId
                  : lanRoom.hostIps.length > 0
                    ? `${lanRoom.hostIps[0]}:${lanRoom.wsPort}`
                    : `192.168.43.1:${lanRoom.wsPort}`;

                return (
                  <div key={`lan-lobby-${lanTab}`} className="comic-tab-enter flex-1 min-h-0 overflow-y-auto flex flex-col gap-2.5 pr-0.5">
                    {/* Top Connection & Map Strip */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="bg-[#12151e] border border-[#2a3040] px-3 py-2 flex items-center justify-between gap-2">
                        <div className="flex flex-col min-w-0">
                          <span className="font-pixel-ui text-[8px] text-[#8d94a6]">
                            {isOnlineRoom
                              ? tx('CÓDIGO DA SALA ONLINE', 'ONLINE ROOM CODE')
                              : tx(`ENDEREÇO NA REDE (${lanRoom.roomId})`, `NETWORK ADDRESS (${lanRoom.roomId})`)}
                          </span>
                          <span
                            className={`font-pixel-display tabular-nums truncate select-all ${
                              isOnlineRoom ? 'text-[14px] text-[#86d49c] tracking-wider' : 'text-[11px] text-[#7dd3fc]'
                            }`}
                          >
                            {roomShareValue}
                          </span>
                          {isOnlineRoom ? (
                            <span className="font-pixel-ui text-[7.5px] text-[#7b968e] truncate">
                              {tx('Envie este código para amigos entrarem à distância', 'Share this code so friends can join remotely')}
                            </span>
                          ) : (
                            lanRoom.hostIps.length > 1 && (
                              <span className="font-pixel-ui text-[7.5px] text-[#6d7487] tabular-nums truncate">
                                Alt: {lanRoom.hostIps.slice(1, 3).join(', ')}
                              </span>
                            )
                          )}
                        </div>
                        {isHost && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(roomShareValue);
                                setLanNotice(tx(`Copiado: ${roomShareValue}`, `Copied: ${roomShareValue}`));
                                window.setTimeout(() => setLanNotice(null), 1800);
                              } catch {
                                setLanNotice(
                                  isOnlineRoom ? tx(`Código: ${roomShareValue}`, `Code: ${roomShareValue}`) : `IP: ${roomShareValue}`
                                );
                              }
                            }}
                            className="ui-focusable min-h-[38px] px-2.5 bg-[#1c2230] border border-[#3a435c] text-[#ded6c3] hover:text-white font-pixel-ui text-[8.5px] cursor-pointer flex items-center gap-1 shrink-0"
                          >
                            <PixelCopyIcon size={11} />
                            <span>{tx('COPIAR', 'COPY')}</span>
                          </button>
                        )}
                      </div>

                      {/* Mode, Map & Rules Block */}
                      {(() => {
                        const isBattleRoom = (lanRoom.gameMode ?? 'coop') === 'battle';
                        const battleScenario = lanRoom.battleScenario ?? 'forest';
                        const roomHasMobilePlayer = lanRoom.slots.some(
                          (s) => s.occupied && Boolean(s.isMobile)
                        );
                        const battleAim = roomHasMobilePlayer
                          ? 'nearest'
                          : (lanRoom.battleAimPolicy ?? 'nearest');
                        const battleWin = lanRoom.battleWinRule ?? 'timed';
                        const scenarioTitle =
                          battleScenario === 'graveyard'
                            ? tx('Cemitério', 'Graveyard')
                            : battleScenario === 'city'
                              ? tx('Cidade', 'City')
                              : tx('Fogueira', 'Campfire');

                        return (
                          <div className="bg-[#12151e] border border-[#2a3040] px-3 py-2 flex flex-col gap-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-pixel-display text-[9.5px] text-[#ffcf70] truncate">
                                {isBattleRoom ? `${tx('BATALHA', 'BATTLE')} · ${scenarioTitle.toUpperCase()}` : lanRoom.map.title}
                              </span>
                              <span className="font-pixel-ui text-[8px] text-[#86d49c] shrink-0 tabular-nums">
                                {isBattleRoom
                                  ? `${battleWin === 'hardcore' ? 'HARDCORE' : `${lanRoom.durationMinutes}m`} · ${battleAim === 'nearest' ? 'AUTO' : 'MANUAL'}`
                                  : `${lanRoom.durationMinutes}m · ${lanRoom.friendlyFire ? 'FF ON' : 'FF OFF'}`}
                              </span>
                            </div>
                            {isHost ? (
                              <div className="flex flex-col gap-1.5">
                                <div className="grid grid-cols-2 gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      lanHostRef.current?.updateHostLobbyConfig({ gameMode: 'coop' })
                                    }
                                    className={`ui-focusable min-h-[30px] px-2 border font-pixel-ui text-[8px] cursor-pointer ${
                                      !isBattleRoom
                                        ? 'bg-[#1b3556] border-[#6ea8f0] text-white'
                                        : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8]'
                                    }`}
                                  >
                                    {tx('SOBREVIVÊNCIA', 'SURVIVAL')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      lanHostRef.current?.updateHostLobbyConfig({ gameMode: 'battle' })
                                    }
                                    className={`ui-focusable min-h-[30px] px-2 border font-pixel-ui text-[8px] cursor-pointer ${
                                      isBattleRoom
                                        ? 'bg-[#6b1d1d] border-[#ff6b6b] text-white'
                                        : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8]'
                                    }`}
                                  >
                                    {tx('MODO BATALHA', 'BATTLE MODE')}
                                  </button>
                                </div>

                                {isBattleRoom ? (
                                  <div className="flex flex-col gap-1">
                                    <div className="grid grid-cols-3 gap-1">
                                      {(
                                        [
                                          { id: 'forest', label: tx('FOGUEIRA', 'CAMPFIRE') },
                                          { id: 'graveyard', label: tx('CEMITÉRIO', 'GRAVEYARD') },
                                          { id: 'city', label: tx('CIDADE', 'CITY') },
                                        ] as const
                                      ).map((sc) => (
                                        <button
                                          key={sc.id}
                                          type="button"
                                          onClick={() =>
                                            lanHostRef.current?.updateHostLobbyConfig({
                                              battleScenario: sc.id,
                                            })
                                          }
                                          className={`ui-focusable min-h-[30px] px-1 border font-pixel-ui text-[7.5px] cursor-pointer ${
                                            battleScenario === sc.id
                                              ? 'bg-[#381d14] border-[#ffaa5e] text-[#ffcf70]'
                                              : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8]'
                                          }`}
                                        >
                                          {sc.label}
                                        </button>
                                      ))}
                                    </div>
                                    <div className="grid grid-cols-2 gap-1">
                                      <button
                                        type="button"
                                        data-no-ui-click={roomHasMobilePlayer ? 'true' : undefined}
                                        onClick={() => {
                                          if (roomHasMobilePlayer) {
                                            soundEngine.playLockedRattle();
                                            setLanError(tx('Jogadores mobile não possuem mira livre.', 'Mobile players do not have free aim.'));
                                            return;
                                          }
                                          setLanError(null);
                                          lanHostRef.current?.updateHostLobbyConfig({
                                            battleAimPolicy: 'manual',
                                          });
                                        }}
                                        className={`ui-focusable min-h-[30px] px-1.5 border font-pixel-ui text-[7.5px] ${
                                          roomHasMobilePlayer
                                            ? 'bg-[#10131b] border-[#252b3b] text-[#5c657a] opacity-60 cursor-not-allowed'
                                            : battleAim === 'manual'
                                              ? 'bg-[#202638] border-[#7dd3fc] text-white cursor-pointer'
                                              : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8] cursor-pointer'
                                        }`}
                                      >
                                        {tx('PONTARIA MANUAL', 'MANUAL AIM')}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setLanError(null);
                                          lanHostRef.current?.updateHostLobbyConfig({
                                            battleAimPolicy: 'nearest',
                                          });
                                        }}
                                        className={`ui-focusable min-h-[30px] px-1.5 border font-pixel-ui text-[7.5px] cursor-pointer ${
                                          battleAim === 'nearest'
                                            ? 'bg-[#202638] border-[#7dd3fc] text-white'
                                            : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8]'
                                        }`}
                                      >
                                        {tx('ALVO MAIS PRÓXIMO', 'NEAREST TARGET')}
                                      </button>
                                    </div>
                                    <div className="flex items-center gap-1 flex-wrap">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          lanHostRef.current?.updateHostLobbyConfig({
                                            battleWinRule: 'timed',
                                          })
                                        }
                                        className={`ui-focusable min-h-[30px] px-2 border font-pixel-ui text-[7.5px] cursor-pointer ${
                                          battleWin === 'timed'
                                            ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                                            : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8]'
                                        }`}
                                      >
                                        {tx('POR TEMPO', 'TIMED')}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          lanHostRef.current?.updateHostLobbyConfig({
                                            battleWinRule: 'hardcore',
                                          })
                                        }
                                        className={`ui-focusable min-h-[30px] px-2 border font-pixel-ui text-[7.5px] cursor-pointer ${
                                          battleWin === 'hardcore'
                                            ? 'bg-[#6b1d1d] border-[#ff6b6b] text-white'
                                            : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8]'
                                        }`}
                                      >
                                        HARDCORE
                                      </button>
                                      {battleWin === 'timed' &&
                                        DURATION_OPTIONS.map((mins) => (
                                          <button
                                            key={mins}
                                            type="button"
                                            onClick={() =>
                                              lanHostRef.current?.updateHostLobbyConfig({
                                                durationMinutes: mins,
                                              })
                                            }
                                            className={`ui-focusable min-h-[30px] px-1.5 border font-pixel-ui text-[7.5px] cursor-pointer tabular-nums ${
                                              lanRoom.durationMinutes === mins
                                                ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                                                : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8]'
                                            }`}
                                          >
                                            {mins}m
                                          </button>
                                        ))}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-1 flex-wrap">
                                    <button
                                      type="button"
                                      onClick={() => setLanPickingMode('world_map')}
                                      className="ui-focusable min-h-[34px] px-2 bg-[#244c7a] border border-[#6ea8f0] text-white font-pixel-ui text-[8px] cursor-pointer"
                                    >
                                      {tx('MAPA MUNDI', 'WORLD MAP')}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPresets(loadArenaPresets());
                                        setLanPickingMode('saved_arenas');
                                        setShowSavedArenas(true);
                                      }}
                                      className="ui-focusable min-h-[34px] px-2 bg-[#202638] border border-[#4e5f8a] text-[#ffcf70] font-pixel-ui text-[8px] cursor-pointer"
                                    >
                                      {tx('ARENAS SALVAS', 'SAVED ARENAS')}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        lanHostRef.current?.updateHostLobbyConfig({
                                          friendlyFire: !lanRoom.friendlyFire,
                                        })
                                      }
                                      className={`ui-focusable min-h-[34px] px-2 border font-pixel-ui text-[8px] cursor-pointer ${
                                        lanRoom.friendlyFire
                                          ? 'bg-[#6b1d1d] border-[#ff6b6b] text-white'
                                          : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8]'
                                      }`}
                                    >
                                      {tx('FOGO AMIGO', 'FRIENDLY FIRE')}
                                    </button>
                                    {DURATION_OPTIONS.map((mins) => {
                                      const isCampaignDurLocked =
                                        lanRoom.map.source === 'campaign' &&
                                        !isDurationChangeUnlocked(editorStageProgress);
                                      const effectiveLanDur =
                                        lanRoom.map.source === 'campaign' &&
                                        !isDurationChangeUnlocked(editorStageProgress)
                                          ? lanRoom.map.areaId === 'heart_3'
                                            ? 6
                                            : 3
                                          : lanRoom.durationMinutes;
                                      const isSel = effectiveLanDur === mins;
                                      return (
                                        <button
                                          key={mins}
                                          type="button"
                                          disabled={isCampaignDurLocked && !isSel}
                                          onClick={() => {
                                            if (isCampaignDurLocked) {
                                              soundEngine.playLockedRattle();
                                              return;
                                            }
                                            lanHostRef.current?.updateHostLobbyConfig({
                                              durationMinutes: mins,
                                            });
                                          }}
                                          className={`ui-focusable min-h-[34px] px-1.5 border font-pixel-ui text-[8px] tabular-nums ${
                                            isCampaignDurLocked
                                              ? isSel
                                                ? 'bg-[#6b341b] border-[#a87544] text-[#f5efe0] cursor-not-allowed'
                                                : 'bg-[#10131b] border-[#222736] text-[#555c6e] opacity-60 cursor-not-allowed'
                                              : isSel
                                                ? 'bg-[#d9531e] border-[#ffaa5e] text-white cursor-pointer'
                                                : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8] cursor-pointer'
                                          }`}
                                        >
                                          {mins}m
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="font-pixel-ui text-[8px] text-[#9fa6b8]">
                                {isBattleRoom
                                  ? tx(
                                      `Batalha 4x · ${scenarioTitle} · ${battleAim === 'nearest' ? 'Alvo mais próximo' : 'Pontaria manual'} · ${battleWin === 'hardcore' ? 'Hardcore (último de pé vence)' : `Tempo (${lanRoom.durationMinutes}m, respawn 4s)`}`,
                                      `Battle 4x · ${scenarioTitle} · ${battleAim === 'nearest' ? 'Nearest target' : 'Manual aim'} · ${battleWin === 'hardcore' ? 'Hardcore (last standing wins)' : `Timed (${lanRoom.durationMinutes}m, 4s respawn)`}`
                                    )
                                  : tx(
                                      'O anfitrião escolhe o mapa e as regras da partida.',
                                      'The host chooses the map and match rules.'
                                    )}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    {/* 4 Slots Roster */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {lanRoom.slots.map((slot) => {
                        const isMine = slot.playerId === lanLocalPlayerId;
                        const theme = PLAYER_COLORS[slot.colorId] ?? PLAYER_COLORS.red;
                        return (
                          <div
                            key={slot.slotIndex}
                            style={{ borderColor: slot.occupied ? theme.uiHex : '#2a3040' }}
                            className={`bg-[#12151e] border-2 px-2.5 py-2 flex items-center justify-between gap-2 ${
                              slot.occupied ? '' : 'opacity-45'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-12 h-12 sm:w-14 sm:h-14 bg-[#0b0d14] border border-[#2a3040] flex items-end justify-center shrink-0 overflow-hidden">
                                <CharacterPortrait colorId={slot.colorId} className="w-full h-full" />
                              </div>
                              <div className="flex flex-col min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className="font-pixel-display text-[9.5px] truncate"
                                    style={{ color: theme.uiHex }}
                                  >
                                    P{slot.playerId} · {slot.occupied ? slot.name : tx('Vaga Livre', 'Open Slot')}
                                  </span>
                                  {isMine && (
                                    <span className="px-1 py-0.5 bg-[#1b3556] border border-[#6ea8f0] font-pixel-ui text-[7px] text-[#dbeeff]">
                                      {tx('VOCÊ', 'YOU')}
                                    </span>
                                  )}
                                </div>
                                <span className="font-pixel-ui text-[8px] text-[#9fa6b8] truncate">
                                  {slot.occupied
                                    ? getWeaponDefinition(slot.weapon1).name
                                    : isOnlineRoom
                                      ? tx('Aguardando amigo pelo código...', 'Waiting for a friend with the code...')
                                      : tx('Aguardando jogador na mesma rede...', 'Waiting for a player on the same network...')}
                                </span>
                                {slot.occupied && (
                                  <span
                                    className={`font-pixel-display text-[8px] mt-0.5 ${
                                      slot.isHost
                                        ? 'text-[#ffcf70]'
                                        : !slot.connected
                                          ? 'text-[#ffb74d]'
                                          : slot.ready
                                            ? 'text-[#86d49c]'
                                            : 'text-[#858d9e]'
                                    }`}
                                  >
                                    {slot.isHost
                                      ? tx('ANFITRIÃO', 'HOST')
                                      : !slot.connected
                                        ? tx('RECONECTANDO...', 'RECONNECTING...')
                                        : slot.ready
                                          ? tx('PRONTO', 'READY')
                                          : tx('ESCOLHENDO', 'PICKING')}
                                  </span>
                                )}
                              </div>
                            </div>

                            {isHost && !slot.isHost && slot.occupied && (
                              <button
                                type="button"
                                onClick={() => lanHostRef.current?.kickSlot(slot.slotIndex)}
                                className="ui-focusable min-h-[36px] px-2 bg-[#36161b] border border-[#7a2e38] text-[#ff9b9b] font-pixel-ui text-[8px] cursor-pointer shrink-0"
                              >
                                {tx('REMOVER', 'KICK')}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Local Player Customization (Color + 2 Weapons + Ready / Start) */}
                    {localSlot && (
                      <div className="bg-[#12151e] border border-[#2a3040] p-2.5 flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-pixel-ui text-[9px] text-[#ffcf70]">
                            {tx(`SEU PERSONAGEM E ARMA (P${localSlot.playerId})`, `YOUR CHARACTER & WEAPON (P${localSlot.playerId})`)}
                          </span>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {CHARACTER_LIST.map((char) => {
                              const takenByOther = lanRoom.slots.some(
                                (s) =>
                                  s.occupied &&
                                  s.playerId !== localSlot.playerId &&
                                  s.colorId === char.id
                              );
                              const isUnlocked = isCharacterUnlocked(
                                char.id,
                                editorStageProgress,
                                vanguardaCheat
                              );
                              const isDisabled = !isUnlocked || (takenByOther && !isHost);
                              const active = localSlot.colorId === char.id;
                              return (
                                <button
                                  key={char.id}
                                  type="button"
                                  disabled={isDisabled}
                                  onClick={() => {
                                    if (!isUnlocked) return;
                                    if (isHost) {
                                      lanHostRef.current?.updateHostLobbyConfig({
                                        hostColorId: char.id,
                                      });
                                    } else {
                                      lanClientRef.current?.sendSlotUpdate({ colorId: char.id });
                                    }
                                  }}
                                  style={{ backgroundColor: char.uiHex }}
                                  className={`w-7 h-7 border-2 flex items-center justify-center ${
                                    active
                                      ? 'border-white scale-110 cursor-pointer'
                                      : isDisabled
                                        ? 'border-black opacity-25 grayscale cursor-not-allowed text-[#050608]'
                                        : 'border-black opacity-75 hover:opacity-100 cursor-pointer'
                                  }`}
                                  title={
                                    isUnlocked
                                      ? char.name
                                      : tx(`${char.name} (Bloqueado — Cidade Nv. 6)`, `${char.name} (Locked — City Lv. 6)`)
                                  }
                                >
                                  {!isUnlocked && <PixelLockIcon size={9} />}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {(lanRoom.gameMode ?? 'coop') === 'battle' ? (
                          <div className="bg-[#0e1017] border border-[#32384b] px-2.5 py-1.5 font-pixel-ui text-[8.5px] text-[#cbd5e1]">
                            {tx(
                              'No Modo Batalha todos começam com Arma Inicial + Machado e evoluem quebrando barris pela arena.',
                              'In Battle Mode everyone starts with Starter + Axe and upgrades by smashing barrels around the arena.'
                            )}
                          </div>
                        ) : (() => {
                          const curWeapon = localSlot.weapon1;
                          const isLockedArmory = armoryList.length <= 1;
                          const updateW = (nextId: WeaponId) => {
                            if (isLockedArmory) return;
                            if (isHost) {
                              lanHostRef.current?.updateHostLobbyConfig({ hostWeapon1: nextId });
                            } else {
                              lanClientRef.current?.sendSlotUpdate({ weapon1: nextId });
                            }
                          };
                          return (
                            <div className="bg-[#0e1017] border border-[#32384b] px-2 py-1 flex items-center justify-between gap-1.5">
                              <button
                                type="button"
                                disabled={isLockedArmory}
                                onClick={() => updateW(cycleWeapon(curWeapon, -1))}
                                className={`ui-focusable min-w-[36px] min-h-[36px] border font-pixel-display text-[10px] ${
                                  isLockedArmory
                                    ? 'bg-[#12151e] border-[#262c3d] text-[#4b5368] cursor-not-allowed'
                                    : 'bg-[#1b202e] border-[#3a435c] text-[#ffcf70] cursor-pointer'
                                }`}
                              >
                                &lt;
                              </button>
                              <div className="flex items-center gap-1.5 min-w-0">
                                <WeaponIconPreview weaponId={curWeapon} size={22} />
                                <span className="font-pixel-ui text-[9px] text-white truncate">
                                  {getWeaponDefinition(curWeapon).name}
                                </span>
                              </div>
                              <button
                                type="button"
                                disabled={isLockedArmory}
                                onClick={() => updateW(cycleWeapon(curWeapon, 1))}
                                className={`ui-focusable min-w-[36px] min-h-[36px] border font-pixel-display text-[10px] ${
                                  isLockedArmory
                                    ? 'bg-[#12151e] border-[#262c3d] text-[#4b5368] cursor-not-allowed'
                                    : 'bg-[#1b202e] border-[#3a435c] text-[#ffcf70] cursor-pointer'
                                }`}
                              >
                                &gt;
                              </button>
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {/* Lobby Footer */}
                    <div className="shrink-0 pt-1 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => void cleanupLanSession(false)}
                        className="ui-focusable min-h-[44px] bg-[#282e3d] border-2 border-[#3c4459] font-pixel-display text-[10px] text-[#ded6c3] hover:text-white cursor-pointer"
                      >
                        {tx('ENCERRAR / SAIR', 'CLOSE / LEAVE')}
                      </button>
                      {isHost ? (
                        <button
                          type="button"
                          data-default-focus="true"
                          disabled={occupiedCount < 2}
                          onClick={handleStartLanMatch}
                          className={`ui-focusable min-h-[44px] font-pixel-display text-[10px] flex items-center justify-center gap-2 ${
                            occupiedCount >= 2
                              ? 'bg-[#d9531e] text-[#fff8e7] pixel-btn cursor-pointer'
                              : 'bg-[#1a1d26] border-2 border-[#2a3040] text-[#6d7487] cursor-not-allowed'
                          }`}
                        >
                          <PixelPlayIcon size={10} />
                          <span>
                            {occupiedCount >= 2
                              ? tx(`INICIAR (${occupiedCount}P)`, `START (${occupiedCount}P)`)
                              : tx('AGUARDANDO AMIGOS (1/4)', 'WAITING FOR FRIENDS (1/4)')}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-default-focus="true"
                          onClick={() =>
                            lanClientRef.current?.sendSlotUpdate({ ready: !localSlot?.ready })
                          }
                          className={`ui-focusable min-h-[44px] font-pixel-display text-[10px] border-2 cursor-pointer ${
                            localSlot?.ready
                              ? 'bg-[#183825] border-[#52b878] text-[#9ef0bc]'
                              : 'bg-[#d9531e] border-[#ffaa5e] text-white'
                          }`}
                        >
                          {localSlot?.ready ? tx('PRONTO (AGUARDANDO...)', 'READY (WAITING...)') : tx('ESTOU PRONTO', 'READY UP')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* Solo Battle vs Bots Config Modal */}
        {soloBattleAnim.rendered && (
          <div
            data-nav-scope={!soloBattleAnim.closing ? 'active' : undefined}
            className={`pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#06080d]/92 px-3 sm:px-5 py-3 z-[62] overflow-y-auto ${
              soloBattleAnim.closing ? 'comic-backdrop-out' : 'comic-backdrop-in'
            }`}
          >
            <div
              className={`comic-panel comic-scope comic-halftone-dark ${
                soloBattleAnim.closing ? 'comic-modal-out' : 'comic-modal-pop'
              } bg-[#141722] px-4 sm:px-6 py-4 w-full max-w-[680px] max-h-[94%] flex flex-col gap-3`}
            >
              <div className="flex items-center justify-between gap-2 border-b-[3px] border-[#050608] pb-2 shrink-0">
                <h2 className="font-comic-display text-[24px] sm:text-[28px] leading-none text-[#ff7878] drop-shadow-[2px_2px_0_#050608]">
                  {tx('BATALHA SOLO · VS BOTS', 'SOLO BATTLE · VS BOTS')}
                </h2>
                <button
                  type="button"
                  onClick={() => setSoloBattleModalOpen(false)}
                  className={`ui-focusable comic-btn px-3 bg-[#24293b] font-pixel-ui text-[10px] text-[#f7ebd0] hover:text-white cursor-pointer ${
                    isMobile ? 'min-h-[42px]' : 'py-1.5'
                  }`}
                >
                  {tx('VOLTAR', 'BACK')}
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 pr-0.5">
                <div className="flex flex-col gap-2">
                  {(() => {
                    const totalChars = CHARACTER_LIST.length;
                    const currIdx = Math.max(
                      0,
                      CHARACTER_LIST.findIndex((c) => c.id === soloBattleConfig.soloCharacter)
                    );
                    const currChar = CHARACTER_LIST[currIdx];
                    const isCurrUnlocked = isCharacterUnlocked(
                      currChar.id,
                      editorStageProgress,
                      vanguardaCheat
                    );
                    const stepBattleChar = (dir: -1 | 1) => {
                      setBattleCharDir(dir < 0 ? 'right' : 'left');
                      const next = CHARACTER_LIST[(currIdx + dir + totalChars) % totalChars];
                      setSoloBattleConfig((prev) => ({ ...prev, soloCharacter: next.id }));
                    };
                    return (
                      <div className="flex flex-col gap-1.5">
                        <span className="font-pixel-ui text-[9px] text-[#ffd466]">{tx('SEU PERSONAGEM', 'YOUR CHARACTER')}</span>
                        <div className="flex items-center justify-center gap-2 py-1">
                          <button
                            type="button"
                            onClick={() => stepBattleChar(-1)}
                            aria-label={tx('Personagem anterior', 'Previous character')}
                            className="ui-focusable comic-carousel-btn w-9 h-14 bg-[#f7ebd0] hover:bg-[#ffd466] text-[#050608] font-comic-display text-[26px] leading-none flex items-center justify-center cursor-pointer"
                          >
                            &lsaquo;
                          </button>
                          <div
                            key={currChar.id}
                            className={`comic-panel comic-halftone-warm relative flex flex-col items-center bg-[#1c2131] p-2 w-[142px] -rotate-1 ${
                              battleCharDir === 'left'
                                ? 'comic-carousel-in-left'
                                : battleCharDir === 'right'
                                  ? 'comic-carousel-in-right'
                                  : ''
                            }`}
                            style={{
                              boxShadow: `5px 5px 0 #050608, 0 0 0 2px ${
                                isCurrUnlocked ? currChar.uiHex : '#4b5368'
                              }`,
                            }}
                          >
                            <div
                              className="absolute top-0 left-0 right-0 h-1.5 border-b-2 border-[#050608]"
                              style={{ backgroundColor: currChar.uiHex }}
                            />
                            <div className="relative w-full aspect-square bg-[#0b0e16]/85 border-2 border-[#050608] overflow-hidden flex items-end justify-center mt-1">
                              <CharacterPortrait
                                colorId={currChar.id}
                                className={`w-full h-full ${
                                  isCurrUnlocked ? '' : 'grayscale brightness-75 opacity-75'
                                }`}
                              />
                              {!isCurrUnlocked && (
                                <div className="absolute inset-0 bg-[#050608]/45 flex flex-col items-center justify-center gap-1 px-1.5 text-center">
                                  <div className="p-1 bg-[#141722]/95 border-2 border-[#050608] text-[#ffd466] shadow-[2px_2px_0_#050608]">
                                    <PixelLockIcon size={12} />
                                  </div>
                                  <span className="px-1.5 py-0.5 bg-[#050608]/90 text-[#ffd466] font-pixel-display text-[6.5px] leading-tight">
                                    {tx('BLOQUEADO', 'LOCKED')}
                                  </span>
                                  <span className="px-1 py-0.5 bg-[#141722]/90 border border-[#050608] text-[#e8dcc2] font-pixel-ui text-[6px] leading-tight">
                                    {tx('CIDADE NV. 6', 'CITY LV. 6')}
                                  </span>
                                </div>
                              )}
                            </div>
                            <div className="comic-caption w-[108%] -mb-1 mt-1 py-0.5 px-2 text-center rotate-1">
                              <span className="font-comic-display text-[19px] leading-none block truncate text-[#050608]">
                                {currChar.name}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => stepBattleChar(1)}
                            aria-label={tx('Próximo personagem', 'Next character')}
                            className="ui-focusable comic-carousel-btn w-9 h-14 bg-[#f7ebd0] hover:bg-[#ffd466] text-[#050608] font-comic-display text-[26px] leading-none flex items-center justify-center cursor-pointer"
                          >
                            &rsaquo;
                          </button>
                        </div>
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          {CHARACTER_LIST.map((c, cIdx) => {
                            const active = c.id === currChar.id;
                            const cUnlocked = isCharacterUnlocked(
                              c.id,
                              editorStageProgress,
                              vanguardaCheat
                            );
                            return (
                              <button
                                key={c.id}
                                type="button"
                                aria-label={c.name}
                                title={
                                  cUnlocked
                                    ? c.name
                                    : tx(`${c.name} (Bloqueado — Cidade Nv. 6)`, `${c.name} (Locked — City Lv. 6)`)
                                }
                                onClick={() => {
                                  if (cIdx !== currIdx) {
                                    setBattleCharDir(cIdx > currIdx ? 'left' : 'right');
                                    setSoloBattleConfig((prev) => ({ ...prev, soloCharacter: c.id }));
                                  }
                                }}
                                className={`ui-focusable border-2 border-[#050608] cursor-pointer transition-all flex items-center justify-center ${
                                  active
                                    ? 'w-7 h-4 shadow-[2px_2px_0_#050608] -translate-y-0.5'
                                    : cUnlocked
                                      ? 'w-4 h-3.5 opacity-70 hover:opacity-100'
                                      : 'w-4 h-3.5 opacity-45 grayscale hover:opacity-80 text-[#050608]'
                                }`}
                                style={{ backgroundColor: c.uiHex }}
                              >
                                {!cUnlocked && !active && <PixelLockIcon size={7} />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  <div className="flex flex-col gap-1">
                    <span className="font-pixel-ui text-[9px] text-[#b8b2a2]">ARENA</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'forest', label: tx('FOGUEIRA', 'CAMPFIRE') },
                          { id: 'graveyard', label: tx('CEMITÉRIO', 'GRAVEYARD') },
                          { id: 'city', label: tx('CIDADE', 'CITY') },
                        ] as const
                      ).map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() =>
                            setSoloBattleConfig((prev) => ({ ...prev, scenario: sc.id }))
                          }
                          className={`ui-focusable ${isMobile ? 'min-h-[40px]' : 'py-2'} px-1 font-pixel-ui text-[8.5px] border-2 cursor-pointer ${
                            soloBattleConfig.scenario === sc.id
                              ? 'bg-[#381d14] border-[#ffaa5e] text-[#ffcf70]'
                              : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                          }`}
                        >
                          {sc.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex flex-col gap-1">
                    <span className="font-pixel-ui text-[9px] text-[#b8b2a2]">{tx('BOTS ADVERSÁRIOS', 'RIVAL BOTS')}</span>
                    <div className="grid grid-cols-3 gap-1">
                      {([1, 2, 3] as const).map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() =>
                            setSoloBattleConfig((prev) => ({ ...prev, botCount: cnt }))
                          }
                          className={`ui-focusable ${isMobile ? 'min-h-[40px]' : 'py-1.5'} font-pixel-display text-[9px] border-2 cursor-pointer ${
                            soloBattleConfig.botCount === cnt
                              ? 'bg-[#6b1d1d] border-[#ff6b6b] text-white'
                              : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                          }`}
                        >
                          {cnt} {cnt === 1 ? 'BOT' : 'BOTS'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="font-pixel-ui text-[9px] text-[#b8b2a2]">
                      {tx('PERFORMANCE DOS BOTS', 'BOT DIFFICULTY')}
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { id: 'easy', label: tx('FÁCIL', 'EASY') },
                          { id: 'medium', label: tx('MÉDIO', 'MEDIUM') },
                          { id: 'hard', label: tx('DIFÍCIL', 'HARD') },
                          { id: 'extreme', label: tx('EXTREMO', 'EXTREME') },
                        ] as const
                      ).map((lvl) => (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() =>
                            setSoloBattleConfig((prev) => ({ ...prev, botDifficulty: lvl.id }))
                          }
                          className={`ui-focusable ${isMobile ? 'min-h-[38px]' : 'py-1.5'} px-1 font-pixel-ui text-[8px] border-2 cursor-pointer ${
                            soloBattleConfig.botDifficulty === lvl.id
                              ? 'bg-[#361c38] border-[#d478ff] text-white'
                              : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                          }`}
                        >
                          {lvl.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setSoloBattleConfig((prev) => ({ ...prev, winRule: 'timed' }))
                      }
                      className={`ui-focusable ${isMobile ? 'min-h-[40px]' : 'py-1.5'} px-2 font-pixel-ui text-[8.5px] border-2 cursor-pointer ${
                        soloBattleConfig.winRule === 'timed'
                          ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                          : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                      }`}
                    >
                      {tx('POR TEMPO (4S)', 'TIMED (4S)')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSoloBattleConfig((prev) => ({ ...prev, winRule: 'hardcore' }))
                      }
                      className={`ui-focusable ${isMobile ? 'min-h-[40px]' : 'py-1.5'} px-2 font-pixel-ui text-[8.5px] border-2 cursor-pointer ${
                        soloBattleConfig.winRule === 'hardcore'
                          ? 'bg-[#6b1d1d] border-[#ff6b6b] text-white'
                          : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                      }`}
                    >
                      HARDCORE
                    </button>
                  </div>

                  {soloBattleConfig.winRule === 'timed' && (
                    <div className="grid grid-cols-5 gap-1">
                      {DURATION_OPTIONS.map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() =>
                            setSoloBattleConfig((prev) => ({ ...prev, durationMinutes: mins }))
                          }
                          className={`ui-focusable ${isMobile ? 'min-h-[38px]' : 'py-1.5'} font-pixel-ui text-[9px] border-2 cursor-pointer tabular-nums ${
                            soloBattleConfig.durationMinutes === mins
                              ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                              : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                          }`}
                        >
                          {mins}m
                        </button>
                      ))}
                    </div>
                  )}

                  {!isMobile && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setSoloBattleConfig((prev) => ({ ...prev, aimPolicy: 'manual' }))
                        }
                        className={`ui-focusable py-1.5 px-2 font-pixel-ui text-[8px] border-2 cursor-pointer ${
                          soloBattleConfig.aimPolicy === 'manual'
                            ? 'bg-[#202638] border-[#7dd3fc] text-white'
                            : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                        }`}
                      >
                        {tx('PONTARIA MANUAL', 'MANUAL AIM')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSoloBattleConfig((prev) => ({ ...prev, aimPolicy: 'nearest' }))
                        }
                        className={`ui-focusable py-1.5 px-2 font-pixel-ui text-[8px] border-2 cursor-pointer ${
                          soloBattleConfig.aimPolicy === 'nearest'
                            ? 'bg-[#202638] border-[#7dd3fc] text-white'
                            : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                        }`}
                      >
                        {tx('ALVO MAIS PRÓXIMO', 'NEAREST TARGET')}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="shrink-0 pt-2 border-t-2 border-[#2a3040] grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSoloBattleModalOpen(false)}
                  className={`ui-focusable bg-[#282e3d] border-2 border-[#3c4459] font-pixel-display text-[10px] text-[#ded6c3] hover:text-white cursor-pointer ${
                    isMobile ? 'min-h-[44px]' : 'py-2.5'
                  }`}
                >
                  {tx('VOLTAR', 'BACK')}
                </button>
                {(() => {
                  const battleCharLocked = !isCharacterUnlocked(
                    soloBattleConfig.soloCharacter,
                    editorStageProgress,
                    vanguardaCheat
                  );
                  return (
                    <button
                      type="button"
                      data-default-focus="true"
                      onClick={() => {
                        if (battleCharLocked) {
                          soundEngine.playLockedRattle();
                          showCheatToast(tx('Conclua o Nível 6 da Cidade para liberar este personagem!', 'Clear City Level 6 to unlock this character!'));
                          return;
                        }
                        const seed = soloBattleConfig.seedText.trim() || generateRandomSeed();
                        setSoloBattleConfig((prev) => ({ ...prev, seedText: seed }));
                        const nextCfg = {
                          ...soloBattleConfig,
                          aimPolicy: isMobile ? 'nearest' : soloBattleConfig.aimPolicy,
                          seedText: seed,
                        };
                        runHalftoneTransition(() => {
                          setSoloBattleModalOpen(false);
                          setLanModalOpen(false);
                          engineRef.current?.startSoloBattleMatch(nextCfg);
                        });
                      }}
                      className={`ui-focusable font-pixel-display text-[10px] flex items-center justify-center gap-2 ${
                        battleCharLocked
                          ? 'bg-[#262b3b] border-2 border-[#050608] text-[#9fa6b8] cursor-not-allowed'
                          : 'bg-[#d9531e] text-[#fff8e7] pixel-btn cursor-pointer'
                      } ${isMobile ? 'min-h-[44px]' : 'py-2.5'}`}
                    >
                      {battleCharLocked ? (
                        <>
                          <PixelLockIcon size={10} />
                          <span>{tx('BLOQUEADO', 'LOCKED')}</span>
                        </>
                      ) : (
                        <>
                          <PixelPlayIcon size={10} />
                          <span>{tx('INICIAR BATALHA', 'START BATTLE')}</span>
                        </>
                      )}
                    </button>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {/* Web Browser Guard Modal (when clicking Multiplayer LAN without native app) */}
        {lanBrowserNoticeAnim.rendered && (
          <div
            data-nav-scope={!lanBrowserNoticeAnim.closing ? 'active' : undefined}
            className={`pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#06080d]/90 px-4 z-[65] ${
              lanBrowserNoticeAnim.closing ? 'comic-backdrop-out' : 'comic-backdrop-in'
            }`}
          >
            <div
              className={`comic-panel comic-scope comic-halftone-dark ${
                lanBrowserNoticeAnim.closing ? 'comic-modal-out' : 'comic-modal-pop'
              } bg-[#141722] px-5 py-5 max-w-[440px] w-full flex flex-col items-center text-center gap-3 -rotate-1`}
            >
              <div className="comic-panel-sm p-2.5 bg-[#215999] text-[#f5fbff] rotate-2">
                <PixelWifiIcon size={22} />
              </div>
              <h2 className="font-comic-display text-[26px] leading-none text-[#ffd466] drop-shadow-[2px_2px_0_#050608]">
                {tx('REQUER APLICATIVO PC OU ANDROID', 'REQUIRES PC OR ANDROID APP')}
              </h2>
              <p className="font-pixel-ui text-[10px] text-[#e8dcc2] leading-relaxed">
                {tx(
                  'O Multiplayer LAN usa conexão direta pelo Wi-Fi ou Ponto de Acesso sem internet ou servidores externos. Para hospedar ou descobrir salas na rede local, abra a versão PC (.exe) ou Android (.apk) do jogo.',
                  'LAN Multiplayer uses a direct Wi-Fi or Hotspot connection with no internet or external servers. To host or discover rooms on your local network, open the PC (.exe) or Android (.apk) version of the game.'
                )}
              </p>
              <button
                type="button"
                data-default-focus="true"
                onClick={() => setLanBrowserNoticeOpen(false)}
                className="ui-focusable w-full min-h-[44px] bg-[#ff6b21] text-[#fff8e7] font-pixel-display text-[11px] pixel-btn cursor-pointer"
              >
                {tx('ENTENDI', 'GOT IT')}
              </button>
            </div>
          </div>
        )}

        {/* Client Local Menu Overlay (ESC / Mobile Pause during LAN Match) */}
        {lanClientMenuAnim.rendered && (
          <div
            data-nav-scope={!lanClientMenuAnim.closing ? 'active' : undefined}
            className={`pointer-events-auto absolute inset-0 flex items-center justify-center bg-black/68 px-4 z-[60] ${
              lanClientMenuAnim.closing ? 'comic-backdrop-out' : 'comic-backdrop-in'
            }`}
          >
            <div
              className={`comic-panel comic-scope comic-halftone-dark ${
                lanClientMenuAnim.closing ? 'comic-modal-out' : 'comic-modal-pop'
              } bg-[#141722] px-6 py-5 flex flex-col items-center text-center min-w-[270px] gap-3 -rotate-1`}
            >
              <h2 className="font-comic-display text-[30px] leading-none text-[#dbeeff] drop-shadow-[2px_2px_0_#050608]">
                {lanRoom?.transport === 'online' ? tx('PARTIDA ONLINE', 'ONLINE MATCH') : tx('PARTIDA LAN', 'LAN MATCH')}
              </h2>
              {lanPingMs !== null && (
                <span className="comic-caption !bg-[#5ce1ff] px-2 py-0.5 font-pixel-ui text-[9px] tabular-nums rotate-1">
                  {lanRoom?.transport === 'online' ? tx('Sinal Online', 'Online Ping') : tx('Sinal Wi-Fi', 'Wi-Fi Ping')}: {lanPingMs} ms
                </span>
              )}
              <div className="flex flex-col gap-2 w-full">
                <button
                  type="button"
                  data-default-focus="true"
                  onClick={() => setLanClientMenuOpen(false)}
                  className="ui-focusable min-h-[44px] bg-[#ff6b21] text-[#fff8e7] font-pixel-display text-[11px] pixel-btn cursor-pointer"
                >
                  {tx('VOLTAR AO JOGO', 'RESUME GAME')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowSettings(true)}
                  className="ui-focusable comic-btn min-h-[44px] bg-[#24293b] text-[#f7ebd0] font-pixel-ui text-[11px] cursor-pointer"
                >
                  {tx('CONFIGURAÇÕES', 'SETTINGS')}
                </button>
                <button
                  type="button"
                  onClick={() => void cleanupLanSession(true)}
                  className="ui-focusable comic-btn min-h-[44px] bg-[#4a161c] text-[#ffb8be] font-pixel-ui text-[11px] cursor-pointer"
                >
                  {tx('SAIR DA SALA', 'LEAVE ROOM')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Guest Mid-Match Disconnect & Reconnect Modal */}
        {lanGuestDroppedAnim.rendered && (
          <div
            data-nav-scope={!lanGuestDroppedAnim.closing ? 'active' : undefined}
            className={`pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#050608]/90 px-4 z-[70] ${
              lanGuestDroppedAnim.closing ? 'comic-backdrop-out' : 'comic-backdrop-in'
            }`}
          >
            <div
              className={`comic-panel comic-scope comic-halftone-dark ${
                lanGuestDroppedAnim.closing ? 'comic-modal-out' : 'comic-modal-pop'
              } bg-[#141722] px-5 py-5 max-w-[420px] w-full flex flex-col items-center text-center gap-3 -rotate-1`}
            >
              <span className="comic-caption !bg-[#ffb74d] px-2 py-0.5 font-pixel-display text-[7.5px] rotate-2">
                {tx('SINAL CAÍDO', 'SIGNAL LOST')}
              </span>
              <h2 className="font-comic-display text-[30px] leading-none text-[#ffb74d] drop-shadow-[2px_2px_0_#050608]">
                {tx('CONEXÃO PERDIDA', 'CONNECTION LOST')}
              </h2>
              <p className="font-pixel-ui text-[10px] text-[#e8dcc2] leading-relaxed">
                {lanGuestDroppedAnim.lastValue} {tx('Seu personagem permaneceu caído na arena aguardando sua volta.', 'Your character stayed downed in the arena waiting for your return.')}
              </p>
              <div className="grid grid-cols-2 gap-2.5 w-full">
                <button
                  type="button"
                  onClick={() => void cleanupLanSession(true)}
                  className="ui-focusable comic-btn min-h-[44px] bg-[#24293b] text-[#f7ebd0] font-pixel-display text-[10px] cursor-pointer"
                >
                  {tx('SAIR', 'LEAVE')}
                </button>
                <button
                  type="button"
                  data-default-focus="true"
                  disabled={lanConnecting || !lanReconnectTargetRef.current}
                  onClick={() => {
                    const target = lanReconnectTargetRef.current;
                    if (!target) return;
                    if (target.transport === 'online') {
                      void handleJoinOnlineRoom(target.roomCode, target.token);
                    } else {
                      void handleJoinLanRoom(target.hostIp, target.wsPort, target.token);
                    }
                  }}
                  className="ui-focusable min-h-[44px] bg-[#ff6b21] text-[#fff8e7] font-pixel-display text-[10px] pixel-btn cursor-pointer"
                >
                  {lanConnecting ? tx('VOLTANDO...', 'REJOINING...') : tx('RECONECTAR', 'RECONNECT')}
                </button>
              </div>
            </div>
          </div>
        )}
        {mobileToggleToast && (
          <div className="pointer-events-none comic-caption comic-halftone-paper comic-toast-in absolute top-3 left-1/2 -translate-x-1/2 z-[120] px-3.5 py-1.5 -rotate-1">
            <span className="font-pixel-display text-[9px] sm:text-[10px] tracking-wider whitespace-nowrap">
              {mobileToggleToast}
            </span>
          </div>
        )}
        {hud.status === 'PLAYING' && hud.tutorial?.active && (
          <TutorialOverlay
            tutorial={hud.tutorial}
            settings={settings}
            isMobile={isMobile}
            clockText={hud.clockText}
          />
        )}

        <HalftoneWipeOverlay phase={halftoneWipe} />
        {(bootLoading || matchLoading || lanConnecting) && (
          <div
            data-no-ui-click="true"
            className="pointer-events-auto absolute inset-0 z-[130] bg-black flex flex-col items-center justify-center px-4"
          >
            <img
              src="./assets/aistudio/LOADING_SCREEN_9d6790de.gif"
              alt={tx('Carregando o jogo', 'Loading game')}
              className="pixel-canvas w-[248px] sm:w-[372px] h-auto select-none pointer-events-none"
            />
          </div>
        )}
        </div>
      </div>
    </main>
  );
}
