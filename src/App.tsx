import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './game/audio';
import { ARENA_HEIGHT, ARENA_WIDTH, GameEngine } from './game/engine';
import {
  CharacterPortrait,
  EditorSpritePreview,
  PixelArrow,
  PixelCopyIcon,
  PixelDiceIcon,
  PixelEmberIcon,
  PixelFlame,
  PixelFolderIcon,
  PixelGearIcon,
  PixelHeart,
  PixelLogIcon,
  PixelMoveIcon,
  PixelPlayIcon,
  PixelRedoIcon,
  PixelSaveIcon,
  PixelSkullIcon,
  PixelTorchIcon,
  PixelTrashIcon,
  PixelUndoIcon,
  WeaponIconPreview,
} from './game/pixelIcons';
import {
  ConnectedGamepadInfo,
  GAMEPAD_ACTION_FIELDS,
  getConnectedGamepads,
  getGamepadButtonLabel,
  readNormalizedGamepad,
} from './game/gamepad';
import {
  CHARACTER_LIST,
  DURATION_OPTIONS,
  formatKeyCode,
  generateRandomSeed,
  getDefaultSettings,
  loadMatchSetup,
  loadSettings,
  PLAYER_COLORS,
  saveMatchSetup,
  saveSettings,
} from './game/settings';
import {
  buildGroundCanvas,
  drawCampfire,
  drawObstacle,
  renderArenaThumbnail,
} from './game/sprites';
import { deleteArenaPreset, loadArenaPresets, saveArenaPreset } from './game/storage';
import {
  AimMode,
  ArenaPreset,
  ArenaPresetLayout,
  EditorTool,
  EnemyKind,
  GamepadBindings,
  GamepadProfile,
  GameSettings,
  HudPlayerState,
  HudSnapshot,
  MatchSetupConfig,
  PlayerColorId,
  PlayerInputMode,
  PlayerKeybinds,
  WeaponId,
} from './game/types';
import {
  getImplementedBuildWeapons,
  getReadyArmoryWeapons,
  getWeaponDefinition,
} from './game/weapons';
import { getImplementedBuildZombies } from './game/zombies';
import { ControllerDiagram, KeyboardDiagram } from './game/InputDiagrams';
import { focusDefaultInActiveScope, moveSpatialFocus } from './game/uiNav';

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

const KEY_ACTION_LABELS: Array<{ field: keyof PlayerKeybinds; label: string }> = [
  { field: 'up', label: 'Cima' },
  { field: 'down', label: 'Baixo' },
  { field: 'left', label: 'Esq' },
  { field: 'right', label: 'Dir' },
  { field: 'shoot', label: 'Atirar' },
  { field: 'action', label: 'Ação' },
  { field: 'useEmber', label: 'Brasa' },
  { field: 'dropItem', label: 'Soltar' },
];

const EDITOR_TOOLS: Array<{ tool: EditorTool; shortLabel: string; label: string }> = [
  { tool: 'select', shortLabel: 'Mover', label: 'Selecionar / Mover / Apagar' },
  { tool: 'campfire', shortLabel: 'Fogueira', label: 'Fogueira' },
  { tool: 'woodpile', shortLabel: 'Pilha', label: 'Pilha de Lenha' },
  { tool: 'player', shortLabel: 'Jogador', label: 'Posição de Jogador' },
  { tool: 'zombie_spawn', shortLabel: 'Spawn Z', label: 'Spawn de Zumbi' },
  { tool: 'zombie_unit', shortLabel: 'Zumbis', label: 'Colocar Zumbi' },
  { tool: 'pine', shortLabel: 'Pinheiro', label: 'Árvore (Pinheiro)' },
  { tool: 'rock', shortLabel: 'Rocha', label: 'Rocha' },
  { tool: 'stump', shortLabel: 'Toco', label: 'Toco' },
  { tool: 'bush', shortLabel: 'Arbusto', label: 'Arbusto' },
  { tool: 'branch', shortLabel: 'Galho', label: 'Galho (+8 lenha)' },
  { tool: 'trunk', shortLabel: 'Tronco', label: 'Tronco (+30 lenha)' },
  { tool: 'ember', shortLabel: 'Brasa', label: 'Brasa Rara (+15)' },
  { tool: 'weapon_drop', shortLabel: 'Armas', label: 'Colocar Arma no Chão' },
];

function PresetThumbnail({ preset }: { preset: ArenaPreset }) {
  const src = useMemo(() => {
    if (preset.previewDataUrl) return preset.previewDataUrl;
    return renderArenaThumbnail(preset.layout, ARENA_WIDTH, ARENA_HEIGHT);
  }, [preset]);

  return (
    <div className="w-[120px] h-[68px] shrink-0 bg-[#070a0f] border-2 border-[#2a3040] overflow-hidden">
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

function drawGraveyard(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, isHover: boolean) {
  // Ethereal green/cyan pulsing light glow emitting from the cemetery
  ctx.save();
  const pulse = Math.sin(time * 3) * 8;
  ctx.beginPath();
  ctx.arc(x, y, 36 + pulse, 0, Math.PI * 2);
  ctx.fillStyle = isHover ? 'rgba(80, 255, 180, 0.5)' : 'rgba(50, 220, 160, 0.32)';
  ctx.fill();

  // Draw voxel tombstones / crosses
  ctx.fillStyle = '#6e7a8a';
  ctx.fillRect(x - 6, y - 10, 12, 16);
  ctx.fillStyle = '#4a5568';
  ctx.fillRect(x - 6, y + 2, 12, 3);
  ctx.fillStyle = '#2d3748';
  ctx.fillRect(x - 2, y - 6, 4, 10);
  ctx.fillRect(x - 5, y - 4, 10, 3);

  ctx.fillStyle = '#5c6775';
  ctx.fillRect(x - 18, y - 2, 10, 12);
  ctx.fillStyle = '#3a4452';
  ctx.fillRect(x - 18, y + 8, 10, 2);

  ctx.fillStyle = '#5c6775';
  ctx.fillRect(x + 10, y + 2, 9, 10);
  ctx.fillStyle = '#3a4452';
  ctx.fillRect(x + 10, y + 10, 9, 2);

  // Floating spectral wisps ascending from graveyard
  for (let i = 0; i < 4; i++) {
    const tOffset = time * 2.2 + i * 1.8;
    const wy = y - 10 - ((tOffset * 18) % 40);
    const wx = x + Math.sin(tOffset * 2) * 14;
    const alpha = Math.max(0, 1 - ((y - wy) / 40));
    ctx.fillStyle = `rgba(100, 255, 200, ${alpha * 0.9})`;
    ctx.fillRect(wx, wy, 3, 3);
  }

  ctx.restore();
}

const DENSE_ARENA_LAYOUT: ArenaPresetLayout = {
  mapSeed: 999,
  campfire: { x: 480, y: 270 },
  woodpiles: [{ x: 480, y: 270 }],
  obstacles: [
    // 3x Ultra-Dense forest obstacles (fully packed canopy across all sectors)
    { kind: 'pine', x: 30, y: 20, radius: 28, variant: 0 },
    { kind: 'pine', x: 65, y: 35, radius: 30, variant: 1 },
    { kind: 'pine', x: 100, y: 15, radius: 28, variant: 2 },
    { kind: 'pine', x: 135, y: 40, radius: 28, variant: 3 },
    { kind: 'pine', x: 170, y: 20, radius: 30, variant: 4 },
    { kind: 'pine', x: 205, y: 45, radius: 28, variant: 0 },
    { kind: 'pine', x: 240, y: 20, radius: 28, variant: 1 },
    { kind: 'pine', x: 275, y: 35, radius: 30, variant: 2 },
    { kind: 'pine', x: 310, y: 15, radius: 28, variant: 3 },
    { kind: 'pine', x: 345, y: 40, radius: 28, variant: 4 },
    { kind: 'pine', x: 380, y: 20, radius: 30, variant: 0 },
    { kind: 'pine', x: 415, y: 35, radius: 28, variant: 1 },
    { kind: 'pine', x: 450, y: 15, radius: 30, variant: 2 },
    { kind: 'rock', x: 50, y: 85, radius: 22, variant: 1 },
    { kind: 'bush', x: 90, y: 95, radius: 16, variant: 0 },
    { kind: 'stump', x: 130, y: 80, radius: 18, variant: 1 },
    { kind: 'bush', x: 170, y: 95, radius: 16, variant: 1 },
    { kind: 'rock', x: 210, y: 85, radius: 22, variant: 2 },
    { kind: 'stump', x: 250, y: 90, radius: 18, variant: 0 },
    { kind: 'bush', x: 290, y: 85, radius: 16, variant: 0 },
    { kind: 'rock', x: 340, y: 90, radius: 22, variant: 1 },
    { kind: 'pine', x: 485, y: 20, radius: 28, variant: 3 },
    { kind: 'pine', x: 520, y: 35, radius: 30, variant: 4 },
    { kind: 'pine', x: 555, y: 15, radius: 28, variant: 0 },
    { kind: 'pine', x: 590, y: 40, radius: 28, variant: 1 },
    { kind: 'pine', x: 625, y: 20, radius: 30, variant: 2 },
    { kind: 'pine', x: 660, y: 35, radius: 28, variant: 3 },
    { kind: 'pine', x: 695, y: 15, radius: 28, variant: 4 },
    { kind: 'pine', x: 730, y: 40, radius: 30, variant: 0 },
    { kind: 'pine', x: 765, y: 20, radius: 28, variant: 1 },
    { kind: 'pine', x: 800, y: 35, radius: 30, variant: 2 },
    { kind: 'pine', x: 835, y: 15, radius: 28, variant: 3 },
    { kind: 'pine', x: 870, y: 40, radius: 28, variant: 4 },
    { kind: 'pine', x: 905, y: 20, radius: 30, variant: 0 },
    { kind: 'pine', x: 935, y: 45, radius: 28, variant: 1 },
    { kind: 'rock', x: 510, y: 85, radius: 22, variant: 0 },
    { kind: 'bush', x: 560, y: 80, radius: 16, variant: 1 },
    { kind: 'stump', x: 610, y: 90, radius: 18, variant: 0 },
    { kind: 'rock', x: 670, y: 85, radius: 22, variant: 1 },
    { kind: 'bush', x: 720, y: 90, radius: 16, variant: 0 },
    { kind: 'stump', x: 780, y: 85, radius: 18, variant: 1 },
    { kind: 'rock', x: 840, y: 90, radius: 22, variant: 2 },

    // Left isolated graveyard zone (x:360, y:270) — ultra-dense framing
    { kind: 'pine', x: 30, y: 130, radius: 28, variant: 1 },
    { kind: 'pine', x: 70, y: 160, radius: 30, variant: 2 },
    { kind: 'pine', x: 30, y: 200, radius: 28, variant: 3 },
    { kind: 'pine', x: 75, y: 240, radius: 28, variant: 4 },
    { kind: 'pine', x: 35, y: 280, radius: 30, variant: 0 },
    { kind: 'pine', x: 80, y: 320, radius: 28, variant: 1 },
    { kind: 'pine', x: 35, y: 360, radius: 28, variant: 2 },
    { kind: 'pine', x: 75, y: 400, radius: 30, variant: 3 },
    { kind: 'pine', x: 30, y: 440, radius: 28, variant: 4 },
    { kind: 'rock', x: 60, y: 210, radius: 22, variant: 2 },
    { kind: 'bush', x: 110, y: 190, radius: 16, variant: 0 },
    { kind: 'stump', x: 120, y: 280, radius: 18, variant: 1 },
    { kind: 'rock', x: 65, y: 340, radius: 22, variant: 0 },
    { kind: 'pine', x: 120, y: 130, radius: 28, variant: 3 },
    { kind: 'pine', x: 165, y: 160, radius: 30, variant: 4 },
    { kind: 'pine', x: 210, y: 135, radius: 28, variant: 0 },
    { kind: 'pine', x: 255, y: 165, radius: 28, variant: 1 },
    { kind: 'pine', x: 160, y: 210, radius: 30, variant: 2 },
    { kind: 'pine', x: 215, y: 235, radius: 28, variant: 3 },
    { kind: 'rock', x: 150, y: 115, radius: 22, variant: 1 },
    { kind: 'bush', x: 195, y: 110, radius: 16, variant: 1 },
    { kind: 'stump', x: 255, y: 140, radius: 18, variant: 0 },
    { kind: 'pine', x: 120, y: 350, radius: 28, variant: 3 },
    { kind: 'pine', x: 165, y: 330, radius: 30, variant: 4 },
    { kind: 'pine', x: 210, y: 355, radius: 28, variant: 0 },
    { kind: 'pine', x: 255, y: 330, radius: 28, variant: 1 },
    { kind: 'pine', x: 160, y: 395, radius: 30, variant: 2 },
    { kind: 'pine', x: 215, y: 415, radius: 28, variant: 3 },
    { kind: 'rock', x: 140, y: 380, radius: 22, variant: 2 },
    { kind: 'bush', x: 195, y: 375, radius: 16, variant: 0 },
    { kind: 'stump', x: 255, y: 360, radius: 18, variant: 1 },

    // Bottom-left ultra-dense sector
    { kind: 'pine', x: 20, y: 470, radius: 28, variant: 3 },
    { kind: 'pine', x: 70, y: 500, radius: 30, variant: 4 },
    { kind: 'pine', x: 120, y: 480, radius: 28, variant: 0 },
    { kind: 'pine', x: 170, y: 510, radius: 28, variant: 1 },
    { kind: 'pine', x: 220, y: 485, radius: 30, variant: 2 },
    { kind: 'pine', x: 270, y: 510, radius: 28, variant: 3 },
    { kind: 'pine', x: 320, y: 490, radius: 30, variant: 4 },
    { kind: 'rock', x: 95, y: 445, radius: 22, variant: 1 },
    { kind: 'bush', x: 145, y: 455, radius: 16, variant: 0 },
    { kind: 'stump', x: 195, y: 440, radius: 18, variant: 0 },
    { kind: 'rock', x: 245, y: 460, radius: 22, variant: 2 },
    { kind: 'bush', x: 295, y: 450, radius: 16, variant: 1 },

    // Right side upper/lower campfires zone (x:540, y:180 and x:540, y:360) — ultra-dense framing
    { kind: 'pine', x: 870, y: 120, radius: 28, variant: 4 },
    { kind: 'pine', x: 915, y: 165, radius: 30, variant: 0 },
    { kind: 'pine', x: 865, y: 210, radius: 28, variant: 1 },
    { kind: 'pine', x: 910, y: 255, radius: 28, variant: 2 },
    { kind: 'pine', x: 865, y: 305, radius: 30, variant: 3 },
    { kind: 'pine', x: 915, y: 350, radius: 28, variant: 4 },
    { kind: 'pine', x: 865, y: 400, radius: 28, variant: 0 },
    { kind: 'pine', x: 915, y: 445, radius: 30, variant: 1 },
    { kind: 'pine', x: 865, y: 495, radius: 28, variant: 2 },
    { kind: 'rock', x: 825, y: 155, radius: 22, variant: 0 },
    { kind: 'bush', x: 860, y: 165, radius: 16, variant: 1 },
    { kind: 'stump', x: 815, y: 215, radius: 18, variant: 1 },
    { kind: 'rock', x: 820, y: 305, radius: 22, variant: 1 },
    { kind: 'bush', x: 860, y: 295, radius: 16, variant: 0 },
    { kind: 'stump', x: 810, y: 375, radius: 18, variant: 0 },
    { kind: 'rock', x: 820, y: 440, radius: 22, variant: 2 },
    { kind: 'bush', x: 860, y: 430, radius: 16, variant: 1 },

    // Bottom-right ultra-dense sector
    { kind: 'pine', x: 370, y: 500, radius: 30, variant: 4 },
    { kind: 'pine', x: 420, y: 515, radius: 28, variant: 0 },
    { kind: 'pine', x: 470, y: 495, radius: 28, variant: 1 },
    { kind: 'pine', x: 520, y: 520, radius: 30, variant: 2 },
    { kind: 'pine', x: 570, y: 500, radius: 28, variant: 3 },
    { kind: 'pine', x: 620, y: 520, radius: 28, variant: 4 },
    { kind: 'pine', x: 670, y: 500, radius: 30, variant: 0 },
    { kind: 'pine', x: 720, y: 520, radius: 28, variant: 1 },
    { kind: 'pine', x: 770, y: 505, radius: 30, variant: 2 },
    { kind: 'rock', x: 400, y: 450, radius: 22, variant: 2 },
    { kind: 'bush', x: 450, y: 460, radius: 16, variant: 0 },
    { kind: 'stump', x: 500, y: 455, radius: 18, variant: 1 },
    { kind: 'rock', x: 550, y: 470, radius: 22, variant: 0 },
    { kind: 'bush', x: 600, y: 460, radius: 16, variant: 1 },
    { kind: 'stump', x: 650, y: 455, radius: 18, variant: 0 },
    { kind: 'rock', x: 700, y: 470, radius: 22, variant: 1 },
    { kind: 'bush', x: 750, y: 460, radius: 16, variant: 0 },

    // Center transitional ultra-dense forest packs
    { kind: 'pine', x: 430, y: 110, radius: 28, variant: 2 },
    { kind: 'pine', x: 430, y: 195, radius: 30, variant: 3 },
    { kind: 'pine', x: 420, y: 280, radius: 28, variant: 4 },
    { kind: 'pine', x: 430, y: 365, radius: 28, variant: 0 },
    { kind: 'pine', x: 430, y: 445, radius: 30, variant: 1 },
    { kind: 'rock', x: 390, y: 165, radius: 22, variant: 1 },
    { kind: 'stump', x: 400, y: 245, radius: 18, variant: 1 },
    { kind: 'bush', x: 390, y: 330, radius: 16, variant: 0 },
    { kind: 'rock', x: 390, y: 410, radius: 22, variant: 2 },
    { kind: 'pine', x: 650, y: 130, radius: 28, variant: 1 },
    { kind: 'pine', x: 640, y: 215, radius: 30, variant: 2 },
    { kind: 'pine', x: 650, y: 300, radius: 28, variant: 3 },
    { kind: 'pine', x: 640, y: 385, radius: 28, variant: 4 },
    { kind: 'rock', x: 690, y: 175, radius: 22, variant: 2 },
    { kind: 'stump', x: 680, y: 255, radius: 18, variant: 0 },
    { kind: 'bush', x: 690, y: 340, radius: 16, variant: 1 },
    { kind: 'pine', x: 740, y: 115, radius: 30, variant: 0 },
    { kind: 'pine', x: 750, y: 195, radius: 28, variant: 1 },
    { kind: 'pine', x: 740, y: 280, radius: 28, variant: 2 },
    { kind: 'pine', x: 750, y: 365, radius: 30, variant: 3 },
  ],
  playerSpawns: [{ id: 1, x: 360, y: 340 }],
  zombieSpawns: [],
  gnawers: [],
  items: [],
};

function drawCity(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, isHover: boolean) {
  ctx.save();
  const pulse = Math.sin(time * 3) * 6;
  ctx.beginPath();
  ctx.arc(x, y, 40 + pulse, 0, Math.PI * 2);
  ctx.fillStyle = isHover ? 'rgba(120, 160, 220, 0.45)' : 'rgba(70, 100, 150, 0.28)';
  ctx.fill();

  // Draw voxel buildings & houses representing a city
  ctx.fillStyle = '#2b313d';
  ctx.fillRect(x - 14, y - 24, 28, 36);
  ctx.fillStyle = '#181c24';
  ctx.fillRect(x - 14, y + 12, 28, 4);

  // Lit windows
  ctx.fillStyle = '#ffcf70';
  for (let wy = y - 20; wy < y + 8; wy += 8) {
    ctx.fillRect(x - 9, wy, 5, 5);
    ctx.fillRect(x + 4, wy, 5, 5);
  }

  // House left
  ctx.fillStyle = '#4a3832';
  ctx.fillRect(x - 30, y - 6, 18, 20);
  ctx.fillStyle = '#7a3131';
  ctx.fillRect(x - 32, y - 11, 22, 6);
  ctx.fillStyle = '#ffd15c';
  ctx.fillRect(x - 24, y, 5, 6);

  // House right
  ctx.fillStyle = '#3a4452';
  ctx.fillRect(x + 12, y - 4, 18, 18);
  ctx.fillStyle = '#222830';
  ctx.fillRect(x + 10, y - 9, 22, 5);
  ctx.fillStyle = '#ffd15c';
  ctx.fillRect(x + 18, y + 2, 5, 6);

  ctx.restore();
}

function drawWoodLog(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  num: number,
  unlocked: boolean,
  isHover: boolean
) {
  ctx.save();
  const baseCol = unlocked ? (isHover ? '#a84414' : '#8f3410') : '#3a3f4a';
  const topCol = unlocked ? (isHover ? '#ffaa5e' : '#df8030') : '#525a6b';
  const shadowCol = unlocked ? '#4d1a08' : '#232730';

  ctx.fillStyle = shadowCol;
  ctx.fillRect(x, y + h - 4, w, 4);

  ctx.fillStyle = baseCol;
  ctx.fillRect(x, y + 2, w, h - 4);

  ctx.fillStyle = topCol;
  ctx.fillRect(x, y, w, 3);

  ctx.fillStyle = unlocked ? '#d49655' : '#6b7385';
  ctx.fillRect(x - 3, y + 2, 3, h - 4);
  ctx.fillRect(x + w, y + 2, 3, h - 4);

  ctx.font = '7px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = unlocked ? (isHover ? '#ffffff' : '#ffcf70') : '#949ea8';
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 3;
  ctx.fillText(`LVL ${num}`, x + w / 2, y + h / 2);

  if (!unlocked) {
    ctx.font = '6px "Silkscreen", monospace';
    ctx.fillStyle = '#ff7043';
    ctx.fillText('🔒', x + 8, y + h / 2);
  }

  ctx.restore();
}

function DirectArenaLevelSelector({
  matchSetup,
  onSelectAndStart,
  onBack,
}: {
  matchSetup: MatchSetupConfig;
  onSelectAndStart: (areaId: 'clearing_1' | 'pines_2' | 'heart_3') => void;
  onBack: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const [hoveredLogId, setHoveredLogId] = useState<string | null>(null);
  const [alertMsg, setAlertMsg] = useState<string | null>(null);

  const levelNodes = useMemo(() => [
    { id: 'clearing_1', type: 'graveyard', x: 360, y: 270, name: 'Cemitério Abandonado', enabled: false },
    { id: 'pines_2', type: 'campfire', x: 540, y: 180, name: 'Fogueira Pinhal', enabled: true },
    { id: 'heart_3', type: 'city', x: 540, y: 360, name: 'Cidade Ruinada', enabled: false },
  ], []);

  const [selectedNodeForStages, setSelectedNodeForStages] = useState<{ id: string; name: string; enabled: boolean } | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (selectedNodeForStages) {
          setSelectedNodeForStages(null);
        } else {
          onBack();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNodeForStages, onBack]);

  useEffect(() => {
    let animId: number;
    let time = 0;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const layout = DENSE_ARENA_LAYOUT;
    const ground = buildGroundCanvas(960, 540, layout.obstacles, layout.mapSeed, 480, 270);

    const render = () => {
      time += 0.02;
      ctx.clearRect(0, 0, 960, 540);

      ctx.save();
      // Camera zoomed in 2x, centered on nodes group (camX: 480, camY: 270)
      ctx.translate(480, 270);
      ctx.scale(2.0, 2.0);
      ctx.translate(-480, -270);

      ctx.drawImage(ground, 0, 0);

      const sortedObs = [...layout.obstacles].sort((a, b) => a.y - b.y);
      for (const obs of sortedObs) {
        drawObstacle(ctx, obs);
      }

      for (const node of levelNodes) {
        const isHover = hoveredNode === node.id;
        if (node.type === 'graveyard') {
          drawGraveyard(ctx, node.x, node.y, time, isHover);
        } else if (node.type === 'city') {
          drawCity(ctx, node.x, node.y, time, isHover);
        } else {
          drawCampfire(ctx, node.x, node.y, 100, time, false, isHover ? 0.2 : 0);
        }
      }

      ctx.restore(); // restore camera transform

      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [levelNodes, hoveredNode]);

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

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x: clickX, y: clickY } = getCanvasWorldCoords(e.clientX, e.clientY);

    for (const node of levelNodes) {
      const dist = Math.hypot(clickX - node.x, clickY - node.y);
      if (dist <= 55) {
        setSelectedNodeForStages({ id: node.id, name: node.name, enabled: node.enabled });
        return;
      }
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x: mouseX, y: mouseY } = getCanvasWorldCoords(e.clientX, e.clientY);

    let found: string | null = null;
    for (const node of levelNodes) {
      const dist = Math.hypot(mouseX - node.x, mouseY - node.y);
      if (dist <= 55) {
        found = node.id;
        break;
      }
    }
    setHoveredNode(found);
  };

  return (
    <div
      data-nav-scope="active"
      className="absolute inset-0 flex flex-col items-center justify-center bg-[#030508] z-50 overflow-hidden select-none"
    >
      {/* Top-left Back to Menu Button */}
      <button
        type="button"
        onClick={onBack}
        className="ui-focusable absolute top-4 left-4 z-40 px-4 py-2.5 bg-[#1c2230] text-[#ded6c3] hover:text-white font-pixel-display text-[11px] border-2 border-[#3a435c] cursor-pointer shadow-lg flex items-center gap-2"
      >
        <span>&larr; VOLTAR AO MENU</span>
      </button>
      {alertMsg && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 bg-[#381914] border-2 border-[#ff7043] px-6 py-2.5 z-40 font-pixel-ui text-[11px] text-[#ffcf70] shadow-2xl animate-bounce">
          {alertMsg}
        </div>
      )}

      {/* 6 Numbered Logs Stage Selection Modal in center of screen */}
      {selectedNodeForStages && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#000]/80 z-50 p-4">
          <div className="bg-[#181c26] border-2 border-[#3b445e] p-6 pixel-box max-w-md w-full flex flex-col gap-4 animate-slide-up">
            <div className="flex items-center justify-between border-b-2 border-[#2a3040] pb-3">
              <div className="flex flex-col">
                <h3 className="font-pixel-display text-[12px] text-[#ffcf70]">
                  {selectedNodeForStages.name}
                </h3>
                <span className="font-pixel-ui text-[9px] text-[#9fa6b8]">
                  {selectedNodeForStages.enabled ? 'Selecione um Estágio (1 a 6)' : 'Nível Trancado'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNodeForStages(null)}
                className="ui-focusable px-3 py-1 bg-[#282e3d] text-[#f5efe0] font-pixel-ui text-[10px] border border-[#3c4459] cursor-pointer"
              >
                X
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 py-2">
              {Array.from({ length: 6 }, (_, i) => i + 1).map((stageNum) => (
                <button
                  key={stageNum}
                  type="button"
                  onClick={() => {
                    if (!selectedNodeForStages.enabled) {
                      setAlertMsg(`${selectedNodeForStages.name} está trancado!`);
                      setTimeout(() => setAlertMsg(null), 3000);
                      return;
                    }
                    setSelectedNodeForStages(null);
                    onSelectAndStart(selectedNodeForStages.id as any);
                  }}
                  className={`ui-focusable pixel-btn p-3 flex items-center justify-between cursor-pointer border-2 ${
                    selectedNodeForStages.enabled
                      ? 'bg-[#3b2214] border-[#8f3410] text-[#ffcf70] hover:bg-[#4d2d1b]'
                      : 'bg-[#232730] border-[#3a3f4a] text-[#707c96] opacity-90'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <PixelLogIcon size={18} />
                    <span className="font-pixel-display text-[11px]">NÍVEL {stageNum}</span>
                  </div>
                  {!selectedNodeForStages.enabled && (
                    <span className="font-pixel-ui text-[10px] text-[#ff7043]">🔒 TRANCADO</span>
                  )}
                </button>
              ))}
            </div>

            <div className="text-center font-pixel-ui text-[8px] text-[#8c96af] pt-2">
              {selectedNodeForStages.enabled ? 'Escolha um estágio para iniciar' : 'Todos os níveis deste local estão trancados'}
            </div>
          </div>
        </div>
      )}

      <div className="relative w-full h-full flex items-center justify-center cursor-pointer">
        <canvas
          ref={canvasRef}
          width={960}
          height={540}
          onClick={handleCanvasClick}
          onMouseMove={handleCanvasMouseMove}
          className="w-full h-full object-contain pixel-canvas block"
        />
      </div>

      <div className="absolute bottom-3 left-0 right-0 text-center font-pixel-ui text-[8px] text-[#8c96af] pointer-events-none">
        Clique em qualquer fogueira iluminada para entrar imediatamente na partida
      </div>
    </div>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const dpadRef = useRef<HTMLDivElement | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [matchSetup, setMatchSetup] = useState<MatchSetupConfig>(() => loadMatchSetup());
  const [setupModalMode, setSetupModalMode] = useState<'solo' | 'coop' | 'custom' | 'level_map' | null>(null);
  const [activeCoopSlot, setActiveCoopSlot] = useState<number>(0);
  const [scenarioNotice, setScenarioNotice] = useState(false);

  const [showSettings, setShowSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'general' | 'video' | 'audio' | 'controls'>('general');
  const [controlsSubTab, setControlsSubTab] = useState<'keyboard' | 'gamepad'>('keyboard');
  const [showSavedArenas, setShowSavedArenas] = useState(false);
  const [presets, setPresets] = useState<ArenaPreset[]>(() => loadArenaPresets());
  const [presetNameInput, setPresetNameInput] = useState('');
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [editorSeedInput, setEditorSeedInput] = useState(() => matchSetup.seedText);
  const [presetNotice, setPresetNotice] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [selectedConfigPlayer, setSelectedConfigPlayer] = useState(0);
  const [activeEditorTool, setActiveEditorTool] = useState<EditorTool>('select');
  const [selectedEditorZombieKind, setSelectedEditorZombieKind] = useState<EnemyKind>('normal');
  const [selectedEditorSpawnKinds, setSelectedEditorSpawnKinds] = useState<EnemyKind[]>([]);
  const [selectedEditorWeaponId, setSelectedEditorWeaponId] = useState<WeaponId>('starter');
  const implementedBuildZombies = useMemo(() => getImplementedBuildZombies(), []);
  const implementedBuildWeapons = useMemo(() => getImplementedBuildWeapons(), []);
  const readyArmoryWeapons = useMemo(() => getReadyArmoryWeapons(), []);

  const duplicateCodes = useMemo(() => {
    const counts = new Map<string, number>();
    const activeCount = matchSetup.mode === 'solo' ? 1 : matchSetup.coopPlayerCount;
    const fields: Array<keyof PlayerKeybinds> = [
      'up', 'down', 'left', 'right', 'shoot', 'action', 'useEmber', 'dropItem'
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
  const [activeDir, setActiveDir] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [shootHeld, setShootHeld] = useState(false);
  const [actionHeld, setActionHeld] = useState(false);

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
        pocketEmbers: 0,
        torchActive: false,
        activeWeaponSlot: 2,
        secondaryWeapon: 'starter',
        shootHoldProgress: 0,
        slots: ['axe', 'torch', 'starter', 'shotgun'],
      },
    ],
    fireFuel: 100,
    fireStageId: 'large',
    fireStageLabel: 'FOGO GRANDE',
    blueFlameSeconds: 0,
    darknessSecondsLeft: null,
    hasWoodpile: true,
    woodpileFuel: 16,
    woodpileMaxFuel: 60,
    gameOverReason: null,
    showGameOverOverlay: false,
    clockText: '21:00',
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
    lastMatchSummary: null,
  });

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
    const preventReload = (e: KeyboardEvent) => {
      const isCtrlOrCmdR = (e.ctrlKey || e.metaKey) && (e.code === 'KeyR' || e.key.toLowerCase() === 'r');
      const isF5 = e.code === 'F5' || e.key === 'F5';
      if (isCtrlOrCmdR || isF5) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', preventReload, { capture: true });
    document.addEventListener('keydown', preventReload, { capture: true });
    return () => {
      window.removeEventListener('keydown', preventReload, { capture: true });
      document.removeEventListener('keydown', preventReload, { capture: true });
    };
  }, []);

  useEffect(() => {
    soundEngine.setTitleMusicActive(hud.status === 'TITLE');
  }, [hud.status]);

  // Track connected controllers (Xbox, PlayStation, generic)
  useEffect(() => {
    const syncPads = () => setConnectedGamepads(getConnectedGamepads());
    syncPads();
    window.addEventListener('gamepadconnected', syncPads);
    window.addEventListener('gamepaddisconnected', syncPads);
    const interval = showSettings ? window.setInterval(syncPads, 700) : null;
    return () => {
      window.removeEventListener('gamepadconnected', syncPads);
      window.removeEventListener('gamepaddisconnected', syncPads);
      if (interval !== null) window.clearInterval(interval);
    };
  }, [showSettings]);

  // Capture keybind rebinding (strictly disallow duplicate keys across all players/actions)
  useEffect(() => {
    if (!listeningKey) return;

    const handleCapture = (e: KeyboardEvent) => {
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
        'dropItem',
      ];

      let conflictOwner: { playerIdx: number; label: string } | null = null;
      for (let pIdx = 0; pIdx < settings.playerKeys.length; pIdx++) {
        const pKeys = settings.playerKeys[pIdx];
        if (!pKeys) continue;
        for (const f of fields) {
          if (pIdx === listeningKey.playerIndex && f === listeningKey.field) continue;
          if (pKeys[f] === e.code) {
            const labelMeta = KEY_ACTION_LABELS.find((k) => k.field === f);
            conflictOwner = { playerIdx: pIdx, label: labelMeta?.label ?? f };
            break;
          }
        }
        if (conflictOwner) break;
      }

      if (conflictOwner) {
        setKeyConflictMsg(
          `Tecla ${formatKeyCode(e.code)} já usada em P${conflictOwner.playerIdx + 1} (${conflictOwner.label}). Escolha outra!`
        );
        return;
      }

      setKeyConflictMsg(null);
      setSettings((prev) => {
        const nextPlayerKeys = prev.playerKeys.map((keys, idx) =>
          idx === listeningKey.playerIndex
            ? {
                ...keys,
                [listeningKey.field]: e.code,
              }
            : keys
        );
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
      const targetPadIdx = settings.gamepadIndices[listeningGamepad.playerIndex] ?? listeningGamepad.playerIndex;
      const targetPad = pads[targetPadIdx];
      const padToRead =
        targetPad && targetPad.connected
          ? targetPad
          : pads.find((gp) => Boolean(gp && gp.connected)) ?? null;

      if (padToRead && padToRead.connected) {
        const norm = readNormalizedGamepad(
          padToRead,
          settings.gamepadDeadzone ?? 0.2,
          settings.gamepadProfile ?? 'auto'
        );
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
                for (const meta of GAMEPAD_ACTION_FIELDS) {
                  if (meta.field === listeningGamepad.field) continue;
                  if (curBindings[meta.field] === btnIdx) {
                    conflictField = meta.label;
                    break;
                  }
                }
              }

              if (conflictField) {
                const lbl = getGamepadButtonLabel(
                  btnIdx,
                  norm.family,
                  settings.gamepadProfile ?? 'auto'
                );
                setGamepadConflictMsg(`Botão ${lbl} já usado em "${conflictField}". Escolha outro!`);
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
  }, [
    listeningGamepad,
    settings.gamepadBindings,
    settings.gamepadDeadzone,
    settings.gamepadIndices,
    settings.gamepadProfile,
  ]);

  // Main Canvas + GameEngine loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(ARENA_WIDTH, ARENA_HEIGHT, loadSettings(), setHud);
    engine.isTouchMode = detectMobileDevice();
    engine.setMatchSetup(loadMatchSetup());
    engine.activeEditorTool = activeEditorTool;
    engine.activeEditorZombieKind = selectedEditorZombieKind;
    engine.activeEditorSpawnKinds = selectedEditorSpawnKinds;
    engineRef.current = engine;

    const handleResize = () => {
      const mobile = detectMobileDevice();
      setIsMobile(mobile);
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
      if (!isTyping && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        // Prevent viewport scroll; UI nav handles arrows separately when menus are open
        if (engine.getStatus() === 'PLAYING') {
          e.preventDefault();
        }
      }
      if (!isTyping && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.code === 'Escape' && engine.getStatus() !== 'PLAYING') {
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
      setActiveDir({ dx: 0, dy: 0 });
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

  const handleSavePreset = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const check = engine.canStartCustomGame();
    if (!check.valid) {
      setEditorError(check.error || 'Nível inválido.');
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
    setPresetNotice('Arena salva no dispositivo!');
    window.setTimeout(() => setPresetNotice(null), 2200);
  }, [editingPresetId, presetNameInput, presets.length]);

  const activeScopeKey = useMemo(() => {
    if (showSavedArenas) return 'arenas';
    if (showSettings) return 'settings';
    if (setupModalMode) return `setup_${setupModalMode}`;
    if (hud.status === 'PAUSED') return 'paused';
    if (hud.status === 'ROUND_CLEAR') return 'victory';
    if (hud.status === 'GAME_OVER' && hud.showGameOverOverlay) return 'gameover';
    if (hud.status === 'TITLE') return 'title';
    return 'none';
  }, [showSavedArenas, showSettings, setupModalMode, hud.status, hud.showGameOverOverlay]);

  useEffect(() => {
    if (activeScopeKey === 'none') return;
    const timer = window.setTimeout(() => {
      focusDefaultInActiveScope();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [activeScopeKey]);

  // Gamepad UI Navigation when menus/modals/pause are open
  useEffect(() => {
    if (activeScopeKey === 'none' || listeningKey || listeningGamepad) return;
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;

    let rafId = 0;
    let lastNavAt = 0;
    let prevConfirm = false;
    let prevBack = false;
    let prevStart = false;
    let initialized = false;

    const step = (now: number) => {
      const pads = Array.from(navigator.getGamepads());
      const assignedIdx = settings.gamepadIndices[0] ?? 0;
      const gp =
        (pads[assignedIdx]?.connected ? pads[assignedIdx] : null) ??
        pads.find((p) => Boolean(p && p.connected)) ??
        null;

      if (gp && gp.connected) {
        const state = readNormalizedGamepad(
          gp,
          Math.max(0.28, settings.gamepadDeadzone ?? 0.2),
          settings.gamepadProfile ?? 'auto'
        );
        const confirmDown = Boolean(state.buttons[0]);
        const backDown = Boolean(state.buttons[1]);
        const startDown = Boolean(state.buttons[9]);

        if (!initialized) {
          prevConfirm = confirmDown;
          prevBack = backDown;
          prevStart = startDown;
          initialized = true;
        } else {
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
            if (showSavedArenas) setShowSavedArenas(false);
            else if (showSettings) setShowSettings(false);
            else if (setupModalMode) setSetupModalMode(null);
            else if (hud.status === 'PAUSED') engineRef.current?.togglePause();
          }

          prevConfirm = confirmDown;
          prevBack = backDown;
          prevStart = startDown;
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
    hud.status,
    listeningGamepad,
    listeningKey,
    settings.gamepadDeadzone,
    settings.gamepadIndices,
    settings.gamepadProfile,
    setupModalMode,
    showSavedArenas,
    showSettings,
  ]);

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

      // If no UI navigation scope is active (e.g., active gameplay or editor canvas), stop here
      if (activeScopeKey === 'none') return;

      if (e.code === 'Escape') {
        e.preventDefault();
        if (showSavedArenas) {
          setShowSavedArenas(false);
        } else if (showSettings) {
          setListeningKey(null);
          setKeyConflictMsg(null);
          setListeningGamepad(null);
          setGamepadConflictMsg(null);
          setShowSettings(false);
        } else if (setupModalMode) {
          setSetupModalMode(null);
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
    handleSavePreset,
    hud.status,
    listeningKey,
    setupModalMode,
    showSavedArenas,
    showSettings,
  ]);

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

  const updatePointerPos = (clientX: number, clientY: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    const { x, y } = getCanvasCoords(clientX, clientY);
    engine.mouseX = x;
    engine.mouseY = y;
    engine.editorPointerOver = true;
    if (engine.getStatus() === 'EDITOR') {
      engine.dragEditorEntity(x, y);
    }
  };

  const handleCanvasMouseDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine || engine.getStatus() !== 'EDITOR') return;
    const { x, y } = getCanvasCoords(e.clientX, e.clientY);

    if (e.button === 2) {
      engine.removeEditorEntityAt(x, y);
      return;
    }

    if (e.button === 0) {
      if (activeEditorTool === 'select') {
        engine.tryPickEditorEntity(x, y);
      } else {
        engine.addEditorEntity(activeEditorTool, x, y);
      }
    }
  };

  const handleCanvasMouseUp = () => {
    const engine = engineRef.current;
    if (!engine || engine.getStatus() !== 'EDITOR') return;
    engine.releaseEditorEntity();
  };

  const updateDpadFromPointer = (clientX: number, clientY: number) => {
    const pad = dpadRef.current;
    const engine = engineRef.current;
    if (!pad || !engine) return;

    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const relX = (clientX - cx) / (rect.width / 2);
    const relY = (clientY - cy) / (rect.height / 2);

    const deadzone = 0.22;
    const dx = Math.abs(relX) > deadzone ? Math.sign(relX) : 0;
    const dy = Math.abs(relY) > deadzone ? Math.sign(relY) : 0;

    engine.setVirtualMove(dx, dy);
    setActiveDir({ dx, dy });
  };

  const releaseDpad = () => {
    engineRef.current?.setVirtualMove(0, 0);
    setActiveDir({ dx: 0, dy: 0 });
  };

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
    setSettings(def);
    applyFullscreenSetting(def.fullscreen);
  };

  const openMatchSetup = (mode: 'solo' | 'coop' | 'custom') => {
    setScenarioNotice(false);
    setSetupSeedNote(null);
    setActiveCoopSlot(0);
    if (mode === 'solo' || mode === 'coop') {
      setMatchSetup((prev) => ({
        ...prev,
        mode,
        seedText: prev.seedText.trim() || generateRandomSeed(),
      }));
    }
    setSetupModalMode(mode);
  };

  const handleSelectWeapon = (weaponId: WeaponId) => {
    if (weaponId === 'axe' || weaponId === 'torch') return;
    if (matchSetup.mode === 'solo') {
      setMatchSetup((prev) => ({ ...prev, soloWeapon: weaponId }));
      return;
    }
    setMatchSetup((prev) => {
      const base: [WeaponId, WeaponId, WeaponId, WeaponId] = prev.coopWeapons
        ? [...prev.coopWeapons]
        : ['starter', 'starter', 'starter', 'starter'];
      base[activeCoopSlot] = weaponId;
      return { ...prev, coopWeapons: base };
    });
  };

  const handleSelectCharacter = (charId: PlayerColorId) => {
    if (matchSetup.mode === 'solo') {
      setMatchSetup((prev) => ({ ...prev, soloCharacter: charId }));
      return;
    }

    setMatchSetup((prev) => {
      const currentOwner = prev.coopCharacters
        .slice(0, prev.coopPlayerCount)
        .findIndex((c) => c === charId);
      if (currentOwner !== -1 && currentOwner !== activeCoopSlot) {
        return prev; // Locked by another co-op player
      }
      const nextChars: [PlayerColorId, PlayerColorId, PlayerColorId, PlayerColorId] = [
        ...prev.coopCharacters,
      ];
      // Swap out if slot > activeCoopSlot (beyond active count) also held it to keep 4 distinct
      const hiddenDupIdx = nextChars.findIndex((c, i) => i >= prev.coopPlayerCount && c === charId);
      if (hiddenDupIdx >= 0) {
        nextChars[hiddenDupIdx] = nextChars[activeCoopSlot];
      }
      nextChars[activeCoopSlot] = charId;
      return { ...prev, coopCharacters: nextChars };
    });
  };

  const handleCoopPlayerCountChange = (count: 2 | 3 | 4) => {
    setMatchSetup((prev) => ({ ...prev, coopPlayerCount: count }));
    if (activeCoopSlot >= count) {
      setActiveCoopSlot(count - 1);
    }
  };

  const handlePasteSetupSeed = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const cleaned = text.trim().slice(0, 24);
      if (cleaned) {
        setMatchSetup((prev) => ({ ...prev, seedText: cleaned }));
        setSetupSeedNote('Seed colada');
      } else {
        setSetupSeedNote('Área vazia');
      }
    } catch {
      setSetupSeedNote('Cole manualmente no campo');
    }
    window.setTimeout(() => setSetupSeedNote(null), 1800);
  };

  const handleStartFromSetupModal = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const preparedSetup: MatchSetupConfig = {
      ...matchSetup,
      seedText: matchSetup.seedText.trim() || generateRandomSeed(),
    };
    setMatchSetup(preparedSetup);
    if (setupModalMode === 'custom') {
      setSetupModalMode(null);
      engine.startCustomMatch(preparedSetup);
    } else {
      setSetupModalMode('level_map');
    }
  };

  const handleSelectAndStartDirectArena = (areaId: 'clearing_1' | 'pines_2' | 'heart_3') => {
    const engine = engineRef.current;
    if (!engine) return;
    setMatchSetup((prev) => {
      const updated = { ...prev, selectedAreaId: areaId };
      engine.startMatchFromSetup(updated);
      return updated;
    });
    setSetupModalMode(null);
  };

  const handleLoadPresetInEditor = (preset: ArenaPreset) => {
    engineRef.current?.enterEditorMode(preset);
    setEditingPresetId(preset.id);
    setPresetNameInput(preset.name);
    setEditorSeedInput(preset.layout.seedText || String(preset.layout.mapSeed || ''));
    setShowSavedArenas(false);
    setPresetNotice(`Carregado: ${preset.name}`);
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
    engineRef.current?.startPresetMatch(preset, matchSetup);
  };

  const handlePlayLevelClick = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const check = engine.canStartCustomGame();
    if (!check.valid) {
      setEditorError(check.error || 'Nível inválido.');
      return;
    }
    setEditorError(null);
    openMatchSetup('custom');
  };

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
  const isEditor = hud.status === 'EDITOR';
  const isCoop = hud.players.length > 1;
  const activePlayerKeys = settings.playerKeys[selectedConfigPlayer] ?? settings.playerKeys[0];
  const activeToolMeta = EDITOR_TOOLS.find((t) => t.tool === activeEditorTool) ?? EDITOR_TOOLS[0];
  const showEndOverlay =
    hud.status === 'ROUND_CLEAR' || (hud.status === 'GAME_OVER' && hud.showGameOverOverlay);

  return (
    <main
      onClickCapture={() => soundEngine.unlock()}
      onPointerUpCapture={() => soundEngine.unlock()}
      onKeyDownCapture={() => soundEngine.unlock()}
      className="relative w-screen h-screen overflow-hidden bg-[#05070a] touch-none select-none flex"
    >
      {/* Level Editor Left Sidebar */}
      {isEditor && (
        <aside className="w-[228px] sm:w-[248px] bg-[#12151e] border-r-2 border-[#262c3d] flex flex-col z-20 shrink-0 overflow-y-auto">
          <div className="p-2.5 border-b border-[#262c3d] flex items-center justify-between">
            <span className="font-pixel-display text-[10px] text-[#ffcf70]">CONSTRUTOR</span>
            <button
              type="button"
              onClick={() => engineRef.current?.returnToTitle()}
              className="px-2 py-1 bg-[#1b202e] border border-[#32384b] font-pixel-ui text-[9px] text-[#9fa6b8] hover:text-white cursor-pointer"
            >
              SAIR
            </button>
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
              <span>ARENAS SALVAS ({presets.length})</span>
            </button>

            <div className="flex items-center justify-between px-0.5">
              <span className="font-pixel-ui text-[9px] text-[#858d9e]">ELEMENTOS (3 COLUNAS)</span>
            </div>

            {/* 3-Column Pixel Sprite Palette */}
            <div className="grid grid-cols-3 gap-1.5">
              {EDITOR_TOOLS.filter((t) => t.tool !== 'select').map((t) => {
                const selected = activeEditorTool === t.tool;
                return (
                  <button
                    key={t.tool}
                    type="button"
                    title={t.label}
                    onClick={() => setActiveEditorTool(t.tool)}
                    className={`aspect-square p-1 border-2 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#381d14] border-[#ffaa5e] text-white'
                        : 'bg-[#181c26] border-[#2c3345] text-[#b8b2a2] hover:border-[#556182] hover:text-white'
                    }`}
                  >
                    <EditorSpritePreview
                      tool={t.tool}
                      zombieKind={t.tool === 'zombie_unit' ? selectedEditorZombieKind : undefined}
                      weaponId={t.tool === 'weapon_drop' ? selectedEditorWeaponId : undefined}
                    />
                    <span className="font-pixel-ui text-[8px] leading-none truncate w-full text-center">
                      {t.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {activeEditorTool === 'zombie_spawn' && (
              <div className="bg-[#0e1118] border border-[#3a262c] p-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-pixel-ui text-[8px] text-[#ff9b8e]">
                    ZUMBIS NO SPAWN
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
                    TODOS (HORA)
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
                <span className="font-pixel-ui text-[8px] text-[#ffcf70]">
                  ESCOLHER ZUMBI
                </span>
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
                          {def.hp ?? '—'}HP · {def.speedDesignPx ?? '—'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeEditorTool === 'weapon_drop' && (
              <div className="bg-[#0e1118] border border-[#3a2e22] p-2 flex flex-col gap-1.5">
                <span className="font-pixel-ui text-[8px] text-[#ffcf70]">
                  ESCOLHER ARMA (CHÃO)
                </span>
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
                          {def.damage}D · {def.reloadSeconds.toFixed(1)}s
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="bg-[#0e1118] border border-[#262c3d] px-2 py-1.5 flex flex-col gap-0.5">
              <span className="font-pixel-ui text-[9px] text-[#ffcf70] truncate">
                {activeToolMeta.label}
              </span>
              <span className="font-pixel-ui text-[8px] text-[#858d9e]">
                Esq: coloca/arrasta · Dir/Del: apaga
              </span>
            </div>

            <div className="border-t border-[#262c3d] pt-2 flex flex-col gap-1.5">
              <span className="font-pixel-ui text-[9px] text-[#86d49c]">SEED DO MAPA</span>
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={editorSeedInput}
                  onChange={(e) => setEditorSeedInput(e.target.value)}
                  placeholder="Seed..."
                  maxLength={24}
                  className="flex-1 min-w-0 px-2 py-1.5 bg-[#0e1017] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] outline-none focus:border-[#ffcf70]"
                />
                <button
                  type="button"
                  title="Gerar nova seed aleatória"
                  onClick={() => {
                    const nextSeed = generateRandomSeed();
                    setEditorSeedInput(nextSeed);
                    setEditingPresetId(null);
                    engineRef.current?.generateProceduralEditorMap(nextSeed);
                  }}
                  className="px-2 py-1.5 bg-[#1b2b22] border border-[#2b4737] text-[#86d49c] hover:text-white font-pixel-ui text-[9px] cursor-pointer flex items-center gap-1 shrink-0"
                >
                  <PixelDiceIcon size={13} />
                  <span>GERAR</span>
                </button>
              </div>
            </div>

            {/* Match Rules / Drops & Item Generation Checkboxes */}
            <div className="border-t border-[#262c3d] pt-2 flex flex-col gap-1.5">
              <span className="font-pixel-ui text-[9px] text-[#ffcf70]">
                MODOS PADRÃO NO JOGO
              </span>

              <label className="flex items-center gap-2 cursor-pointer font-pixel-ui text-[9px] text-[#ded6c3] hover:text-white select-none">
                <input
                  type="checkbox"
                  checked={matchSetup.zombieDrops}
                  onChange={(e) =>
                    setMatchSetup((prev) => ({ ...prev, zombieDrops: e.target.checked }))
                  }
                  className="w-3.5 h-3.5 accent-[#ffaa5e] cursor-pointer"
                />
                <span>Drop de zumbis</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-pixel-ui text-[9px] text-[#ded6c3] hover:text-white select-none">
                <input
                  type="checkbox"
                  checked={matchSetup.itemGeneration}
                  onChange={(e) => {
                    const enabled = e.target.checked;
                    setMatchSetup((prev) => ({
                      ...prev,
                      itemGeneration: enabled,
                      spawnEmbers: enabled,
                      spawnZombieRemnants: enabled,
                      spawnBranches: enabled,
                      spawnTrunks: enabled,
                      spawnTreeDrops: enabled,
                    }));
                  }}
                  className="w-3.5 h-3.5 accent-[#86d49c] cursor-pointer"
                />
                <span>Geração de itens (todos)</span>
              </label>

              <div className="pl-4 flex flex-col gap-1 border-l border-[#262c3d] ml-1.5">
                {(
                  [
                    { key: 'spawnEmbers', label: 'Brasas' },
                    { key: 'spawnZombieRemnants', label: 'Resto de zumbi' },
                    { key: 'spawnBranches', label: 'Galho' },
                    { key: 'spawnTrunks', label: 'Tronco' },
                    { key: 'spawnTreeDrops', label: 'Drop das árvores' },
                  ] as const
                ).map((itemFlag) => (
                  <label
                    key={itemFlag.key}
                    className={`flex items-center gap-2 cursor-pointer font-pixel-ui text-[8.5px] select-none ${
                      matchSetup.itemGeneration
                        ? 'text-[#b8b2a2] hover:text-white'
                        : 'text-[#6d7487] hover:text-[#9fa6b8]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={matchSetup[itemFlag.key]}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setMatchSetup((prev) => {
                          const next = { ...prev, [itemFlag.key]: checked };
                          const anyOn =
                            next.spawnEmbers ||
                            next.spawnZombieRemnants ||
                            next.spawnBranches ||
                            next.spawnTrunks ||
                            next.spawnTreeDrops;
                          return { ...next, itemGeneration: anyOn };
                        });
                      }}
                      className="w-3 h-3 accent-[#ffaa5e] cursor-pointer"
                    />
                    <span>{itemFlag.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-auto pt-2 border-t border-[#262c3d] font-pixel-ui text-[8px] text-[#6d7487] leading-relaxed">
              Ctrl+Z Desfazer · Ctrl+Y Refazer · Ctrl+S Salvar · Del Apagar
            </div>
          </div>
        </aside>
      )}

      {/* Canvas Area */}
      <div className="relative flex-1 h-full overflow-hidden flex items-center justify-center bg-[#030406]">
        {/* Editor Top Action Bar */}
        {isEditor && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex flex-col items-center gap-1.5 max-w-[96%]">
            <div className="bg-[#12151e]/95 border-2 border-[#2e354a] px-2.5 py-1.5 flex items-center gap-1.5 flex-wrap justify-center shadow-lg">
              <input
                type="text"
                value={presetNameInput}
                onChange={(e) => setPresetNameInput(e.target.value)}
                placeholder="Nome da arena..."
                maxLength={28}
                className="w-[130px] sm:w-[155px] px-2 py-1.5 bg-[#0a0c12] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] outline-none focus:border-[#ffcf70]"
              />
              <button
                type="button"
                onClick={handleSavePreset}
                title={editingPresetId ? 'Atualizar Arena (Ctrl+S)' : 'Salvar Arena (Ctrl+S)'}
                className="px-2.5 py-1.5 bg-[#2d3852] border-2 border-[#566994] text-[#fff8e7] hover:bg-[#3a4869] font-pixel-ui text-[10px] cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                <PixelSaveIcon size={12} />
                <span>{editingPresetId ? 'ATUALIZAR' : 'SALVAR'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveEditorTool('select')}
                title="Selecionar / Mover / Apagar"
                className={`px-2.5 py-1.5 border-2 font-pixel-ui text-[10px] cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  activeEditorTool === 'select'
                    ? 'bg-[#381d14] border-[#ffaa5e] text-white'
                    : 'bg-[#181c26] border-[#3c4459] text-[#ded6c3] hover:text-white'
                }`}
              >
                <PixelMoveIcon size={12} />
                <span>MOVER</span>
              </button>

              <button
                type="button"
                disabled={!hud.canUndoEditor}
                onClick={() => engineRef.current?.undoEditor()}
                title="Desfazer (Ctrl+Z)"
                aria-label="Desfazer"
                className={`p-1.5 border-2 ${
                  hud.canUndoEditor
                    ? 'bg-[#181c26] border-[#3c4459] text-[#ded6c3] hover:text-white cursor-pointer'
                    : 'bg-[#10131a] border-[#222633] text-[#454b5c] cursor-not-allowed'
                }`}
              >
                <PixelUndoIcon size={13} />
              </button>

              <button
                type="button"
                disabled={!hud.canRedoEditor}
                onClick={() => engineRef.current?.redoEditor()}
                title="Refazer (Ctrl+Y)"
                aria-label="Refazer"
                className={`p-1.5 border-2 ${
                  hud.canRedoEditor
                    ? 'bg-[#181c26] border-[#3c4459] text-[#ded6c3] hover:text-white cursor-pointer'
                    : 'bg-[#10131a] border-[#222633] text-[#454b5c] cursor-not-allowed'
                }`}
              >
                <PixelRedoIcon size={13} />
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingPresetId(null);
                  engineRef.current?.clearEditorMap();
                }}
                title="Limpar Tudo"
                aria-label="Limpar Tudo"
                className="px-2 py-1.5 bg-[#26181c] border-2 border-[#572e35] text-[#f08585] hover:text-white font-pixel-ui text-[10px] cursor-pointer flex items-center gap-1"
              >
                <PixelTrashIcon size={13} />
              </button>

              <button
                type="button"
                onClick={handlePlayLevelClick}
                className="px-4 py-1.5 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[10px] pixel-btn cursor-pointer whitespace-nowrap flex items-center gap-1.5"
              >
                <PixelPlayIcon size={9} />
                <span>JOGAR NÍVEL</span>
              </button>
            </div>

            {editorError && (
              <span className="font-pixel-ui text-[10px] text-[#ff6b6b] bg-[#12151e]/95 px-2.5 py-1 border border-[#ff6b6b]">
                {editorError}
              </span>
            )}
            {presetNotice && (
              <span className="font-pixel-ui text-[10px] text-[#86d49c] bg-[#12151e]/95 px-2.5 py-1 border border-[#2b4737]">
                {presetNotice}
              </span>
            )}
          </div>
        )}

        <canvas
          ref={canvasRef}
          width={ARENA_WIDTH}
          height={ARENA_HEIGHT}
          onPointerDown={(e) => {
            updatePointerPos(e.clientX, e.clientY);
            if (isEditor) {
              handleCanvasMouseDown(e);
            } else if (e.pointerType !== 'touch' && engineRef.current) {
              if (e.button === 2) {
                engineRef.current.rightMouseDown = true;
              } else if (e.button === 0) {
                engineRef.current.mouseDown = true;
              }
            }
          }}
          onPointerEnter={(e) => {
            updatePointerPos(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            updatePointerPos(e.clientX, e.clientY);
          }}
          onPointerLeave={() => {
            if (engineRef.current) {
              engineRef.current.editorPointerOver = false;
            }
          }}
          onPointerUp={(e) => {
            handleCanvasMouseUp();
            if (e.pointerType !== 'touch' && engineRef.current) {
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
          onPointerCancel={() => {
            handleCanvasMouseUp();
            if (engineRef.current) {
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
            isPlaying && !isMobile && settings.aimMode === 'mouse' && !isCoop
              ? 'cursor-none'
              : isEditor
                ? activeEditorTool === 'select'
                  ? 'cursor-grab'
                  : 'cursor-none'
                : 'cursor-default'
          }`}
        />

        {/* Top-Left HUD (Icon + Quantity only: Campfire level, Hearts, Embers, Branches, Trunks) */}
        {hud.status !== 'TITLE' && hud.status !== 'EDITOR' && (
          <div className="pointer-events-none absolute top-4 left-5 flex flex-col gap-2.5">
            {/* Campfire Level: Icon + Quantity */}
            <div className="flex items-center gap-1.5 bg-[#0e1118]/85 px-2 py-1 border border-[#2a3040] w-max">
              <PixelFlame level={hud.fireFuel <= 0 ? 0 : Math.ceil((hud.fireFuel / 100) * 6)} size={18} />
              <span className="font-pixel-ui text-[11px] text-[#ffcf70] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                {Math.round(hud.fireFuel)}%
              </span>
            </div>

            {/* Solo Player HUD */}
            {!isCoop && hud.players[0] && (
              <div className="flex flex-col gap-1 items-start">
                <div
                  className="flex items-center gap-1.5"
                  aria-label={`Vida ${hud.players[0].hp} de ${hud.players[0].maxHp}`}
                >
                  {Array.from({ length: hud.players[0].maxHp }).map((_, i) => (
                    <PixelHeart key={i} filled={i < hud.players[0].hp} colorId={hud.players[0].colorId} />
                  ))}
                </div>
                <div className="flex items-center gap-2.5 font-pixel-ui text-[10px] text-[#f5efe0] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)] mt-0.5">
                  {hud.players[0].pocketEmbers > 0 && (
                    <div className="flex items-center gap-1 text-[#ffae42]">
                      <PixelEmberIcon size={14} />
                      <span>{hud.players[0].pocketEmbers}</span>
                    </div>
                  )}
                  {hud.players[0].carriedBranches > 0 && (
                    <div className="flex items-center gap-1 text-[#f2d08a]">
                      <PixelLogIcon size={16} />
                      <span>{hud.players[0].carriedBranches}</span>
                    </div>
                  )}
                  {hud.players[0].carriedTrunks > 0 && (
                    <div className="flex items-center gap-1 text-[#e8bd82]">
                      <PixelLogIcon size={18} />
                      <span>{hud.players[0].carriedTrunks}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Co-op Players HUD */}
            {isCoop && (
              <div className="flex flex-col gap-2">
                {hud.players.map((pl) => {
                  const theme = PLAYER_COLORS[pl.colorId] ?? PLAYER_COLORS.red;
                  return (
                    <div
                      key={pl.id}
                      className={`flex flex-col gap-0.5 ${pl.alive ? '' : 'opacity-55'}`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="font-pixel-display text-[10px] leading-none drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]"
                          style={{ color: theme.uiHex }}
                        >
                          P{pl.id}
                        </span>
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: pl.maxHp }).map((_, i) => (
                            <PixelHeart key={i} filled={i < pl.hp} small colorId={pl.colorId} />
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 font-pixel-ui text-[9px] text-[#f5efe0] ml-4 drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                        {pl.pocketEmbers > 0 && (
                          <div className="flex items-center gap-0.5 text-[#ffae42]">
                            <PixelEmberIcon size={12} />
                            <span>{pl.pocketEmbers}</span>
                          </div>
                        )}
                        {pl.carriedBranches > 0 && (
                          <div className="flex items-center gap-0.5 text-[#f2d08a]">
                            <PixelLogIcon size={14} />
                            <span>{pl.carriedBranches}</span>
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

        {/* Top-Right Clock, Optional FPS & Mobile Pause (NO Volume button) */}
        <div className="absolute top-4 right-5 flex items-center gap-3 z-20 pointer-events-auto">
          {settings.showFps && (
            <span className="px-2 py-0.5 bg-[#0e1118]/80 border border-[#2a3040] font-pixel-ui text-[10px] text-[#86d49c]">
              {fpsValue} FPS
            </span>
          )}

          {hud.status !== 'TITLE' && hud.status !== 'EDITOR' && (
            <div
              className="font-pixel-display text-[15px] sm:text-[18px] tracking-wider text-[#f5efe0] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]"
              aria-live="off"
            >
              {hud.clockText}
            </div>
          )}

          {isMobile && isPlaying && (
            <button
              type="button"
              onClick={() => engineRef.current?.togglePause()}
              aria-label="Pausar jogo"
              className="px-2.5 py-1.5 bg-[#181c26]/85 border-2 border-[#3c4459] text-[#f5efe0] font-pixel-display text-[10px] leading-none cursor-pointer"
            >
              II
            </button>
          )}
        </div>

        {/* Wave-break Horde Counter */}
        {isPlaying && (
          <div
            className={`pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 transition-opacity duration-700 ${
              hud.waveBreakActive && hud.completedHordes > 0 ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <span className="font-pixel-display text-[10px] sm:text-[11px] tracking-wider text-[#ffcf70] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
              {hud.completedHordes === 1
                ? '1 ORDA CONCLUÍDA'
                : `${hud.completedHordes} ORDAS CONCLUÍDAS`}
            </span>
          </div>
        )}

        {/* Mobile Touch Controls */}
        {isMobile && isPlaying && (
          <>
            <div
              ref={dpadRef}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                updateDpadFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (e.buttons === 0 && e.pressure === 0) return;
                updateDpadFromPointer(e.clientX, e.clientY);
              }}
              onPointerUp={releaseDpad}
              onPointerCancel={releaseDpad}
              className="absolute bottom-5 left-5 grid grid-cols-3 grid-rows-3 gap-1 w-[142px] h-[142px] touch-none opacity-85 z-20"
              aria-label="Controles direcionais"
            >
              <div />
              <div
                className={`flex items-center justify-center border-2 border-[#3a4056] ${
                  activeDir.dy < 0 ? 'bg-[#d9531e] text-white' : 'bg-[#181c26]/85 text-[#d6d0c0]'
                }`}
              >
                <PixelArrow dir="up" />
              </div>
              <div />
              <div
                className={`flex items-center justify-center border-2 border-[#3a4056] ${
                  activeDir.dx < 0 ? 'bg-[#d9531e] text-white' : 'bg-[#181c26]/85 text-[#d6d0c0]'
                }`}
              >
                <PixelArrow dir="left" />
              </div>
              <div className="bg-[#12151e]/70 border-2 border-[#2a3040]" />
              <div
                className={`flex items-center justify-center border-2 border-[#3a4056] ${
                  activeDir.dx > 0 ? 'bg-[#d9531e] text-white' : 'bg-[#181c26]/85 text-[#d6d0c0]'
                }`}
              >
                <PixelArrow dir="right" />
              </div>
              <div />
              <div
                className={`flex items-center justify-center border-2 border-[#3a4056] ${
                  activeDir.dy > 0 ? 'bg-[#d9531e] text-white' : 'bg-[#181c26]/85 text-[#d6d0c0]'
                }`}
              >
                <PixelArrow dir="down" />
              </div>
              <div />
            </div>

            <div className="absolute bottom-6 right-5 flex items-end gap-2.5 z-20">
              {hud.players[0] &&
                (hud.players[0].carriedTrunks > 0 ||
                  hud.players[0].carriedBranches > 0 ||
                  hud.players[0].pocketEmbers > 0) && (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      engineRef.current?.triggerMobileDrop();
                    }}
                    className="w-[52px] h-[52px] border-2 bg-[#232938]/90 border-[#6c7894] text-[#f2d08a] font-pixel-display text-[8px] touch-none select-none shadow-[0_4px_0_#10131a]"
                  >
                    SOLTAR
                  </button>
                )}



              {hud.players[0] && hud.players[0].pocketEmbers > 0 && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.triggerMobileEmber();
                  }}
                  className="w-[54px] h-[54px] border-2 bg-[#c96f16]/90 border-[#ffe075] text-[#fff8e7] font-pixel-display text-[8px] touch-none select-none shadow-[0_4px_0_#260d04]"
                >
                  BRASA
                </button>
              )}

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setActionHeld(true);
                  engineRef.current?.setVirtualAction(true);
                }}
                onPointerUp={() => {
                  setActionHeld(false);
                  engineRef.current?.setVirtualAction(false);
                }}
                onPointerCancel={() => {
                  setActionHeld(false);
                  engineRef.current?.setVirtualAction(false);
                }}
                className={`w-[58px] h-[58px] border-2 font-pixel-display text-[8px] tracking-tight touch-none select-none ${
                  actionHeld
                    ? 'bg-[#8f6a3b] border-[#ffcf70] text-white translate-y-0.5'
                    : 'bg-[#363d4f]/90 border-[#6c7894] text-[#f5efe0]'
                } shadow-[0_4px_0_#10131a]`}
              >
                MACHADO
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setShootHeld(true);
                  if (engineRef.current) {
                    engineRef.current.mouseDown = true;
                  }
                }}
                onPointerUp={() => {
                  setShootHeld(false);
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
                className={`w-[74px] h-[74px] border-2 font-pixel-display text-[10px] tracking-tight touch-none select-none ${
                  shootHeld
                    ? 'bg-[#ff7235] border-[#ffd480] text-white translate-y-0.5'
                    : 'bg-[#d9531e]/90 border-[#ffaa5e] text-[#fff8e7]'
                } shadow-[0_4px_0_#260d04]`}
              >
                ATIRAR
              </button>
            </div>
          </>
        )}

        {/* Title Screen Overlay */}
        {hud.status === 'TITLE' && !showSettings && !setupModalMode && !showSavedArenas && (
          <div
            data-nav-scope="active"
            className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center bg-black/25 z-25 overflow-y-auto py-4"
          >
            <div className="flex flex-col items-center max-w-lg w-full">
              <h1 className="font-pixel-display text-[28px] sm:text-[42px] leading-tight text-[#ffcf70] drop-shadow-[0_4px_0_#240e04] animate-float">
                MIDNIGHT GUYS
              </h1>

              <div className="mt-8 flex flex-col items-center gap-3.5 w-full max-w-[310px]">
                <button
                  type="button"
                  data-default-focus="true"
                  onClick={() => openMatchSetup('solo')}
                  className="ui-focusable w-full px-8 py-4 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[14px] sm:text-[15px] tracking-wide pixel-btn cursor-pointer whitespace-nowrap"
                >
                  JOGAR SOLO
                </button>
                <button
                  type="button"
                  onClick={() => openMatchSetup('coop')}
                  className="ui-focusable w-full px-8 py-3.5 bg-[#244c7a] text-[#fff8e7] hover:bg-[#2d5f99] font-pixel-display text-[13px] sm:text-[14px] tracking-wide border-2 border-[#6ea8f0] cursor-pointer whitespace-nowrap shadow-[0_4px_0_#10233b]"
                >
                  JOGAR CO-OP
                </button>

                <div className="mt-1 flex flex-col gap-2 w-full max-w-[215px]">
                  <button
                    type="button"
                    onClick={() => setShowSettings(true)}
                    className="ui-focusable w-full px-5 py-2 bg-[#181c26]/90 text-[#d6d0c0] hover:text-white font-pixel-ui text-[11px] border-2 border-[#3c4459] cursor-pointer whitespace-nowrap"
                  >
                    Opções
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const tauri = (window as unknown as { __TAURI_INTERNALS__?: { invoke?: (cmd: string) => Promise<unknown> } }).__TAURI_INTERNALS__;
                        if (tauri?.invoke) {
                          await tauri.invoke('plugin:window|close');
                          return;
                        }
                      } catch {}
                      try {
                        window.close();
                      } catch {}
                    }}
                    className="ui-focusable w-full px-5 py-2 bg-[#381914] text-[#ffaa55] hover:bg-[#4a221a] font-pixel-ui text-[11px] border-2 border-[#8f3410] cursor-pointer whitespace-nowrap"
                  >
                    SAIR
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom-left creator credit & version */}
            <div className="absolute bottom-4 left-4 text-left font-pixel-ui text-[10px] text-[#707c96] pointer-events-none">
              V1.0.0 &bull; Márcio Rey &copy; 2026
            </div>

            {/* Bottom-right Editor button with pixel gear icon */}
            <button
              type="button"
              onClick={() => {
                setEditingPresetId(null);
                setPresetNameInput('');
                setPresets(loadArenaPresets());
                setEditorSeedInput(matchSetup.seedText);
                engineRef.current?.enterEditorMode();
              }}
              className="ui-focusable absolute bottom-4 right-4 px-3.5 py-2 bg-[#18261e]/95 text-[#86d49c] hover:text-white hover:border-[#86d49c] font-pixel-ui text-[12px] border-2 border-[#2b4737] cursor-pointer whitespace-nowrap flex items-center gap-2 shadow-[0_3px_0_#0b140f]"
            >
              <PixelGearIcon size={15} />
              <span>Editor</span>
            </button>
          </div>
        )}

        {/* Direct Arena Level Selector with Live Campfire Nodes */}
        {setupModalMode === 'level_map' && !showSettings && !showSavedArenas && (
          <DirectArenaLevelSelector
            matchSetup={matchSetup}
            onSelectAndStart={handleSelectAndStartDirectArena}
            onBack={() => setSetupModalMode(matchSetup.mode)}
          />
        )}

        {/* Unified Match Setup Modal (Solo, Co-op & Custom Level) */}
        {setupModalMode && setupModalMode !== 'level_map' && !showSettings && !showSavedArenas && (
          <div
            data-nav-scope="active"
            className="absolute inset-0 flex items-center justify-center bg-[#06080d]/88 px-4 py-4 z-50 overflow-y-auto"
          >
            <div className="bg-[#181c26] px-5 sm:px-7 py-5 pixel-box w-full max-w-[610px] max-h-[94vh] overflow-y-auto flex flex-col gap-4">
              {/* Top Header with Prominent JOGAR Button */}
              <div className="flex items-center justify-between gap-3 border-b-2 border-[#2a3040] pb-3 flex-wrap">
                <div className="flex flex-col gap-0.5">
                  <h2
                    className={`font-pixel-display text-[13px] sm:text-[15px] ${
                      matchSetup.mode === 'coop' ? 'text-[#6ea8f0]' : 'text-[#ffcf70]'
                    }`}
                  >
                    {setupModalMode === 'custom'
                      ? 'JOGAR NÍVEL PERSONALIZADO'
                      : matchSetup.mode === 'coop'
                        ? 'NOVA PARTIDA · CO-OP'
                        : 'NOVA PARTIDA · SOLO'}
                  </h2>
                  <span className="font-pixel-ui text-[9px] text-[#9fa6b8]">
                    Escolha seu personagem ou clique direto em JOGAR
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSetupModalMode(null)}
                    className="ui-focusable px-3 py-2 bg-[#282e3d] border border-[#3c4459] font-pixel-ui text-[10px] text-[#ded6c3] hover:text-white cursor-pointer"
                  >
                    VOLTAR
                  </button>
                  <button
                    type="button"
                    data-default-focus="true"
                    onClick={handleStartFromSetupModal}
                    className="ui-focusable px-5 py-2 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[11px] pixel-btn cursor-pointer flex items-center gap-2 whitespace-nowrap"
                  >
                    <PixelPlayIcon size={10} />
                    <span>JOGAR</span>
                  </button>
                </div>
              </div>

              {/* Custom Mode Sub-toggle (Solo / Co-op) */}
              {setupModalMode === 'custom' && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMatchSetup((prev) => ({ ...prev, mode: 'solo' }))}
                    className={`ui-focusable py-2 font-pixel-display text-[10px] border-2 cursor-pointer ${
                      matchSetup.mode === 'solo'
                        ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                        : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                    }`}
                  >
                    MODO SOLO (1P)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatchSetup((prev) => ({ ...prev, mode: 'coop' }))}
                    className={`ui-focusable py-2 font-pixel-display text-[10px] border-2 cursor-pointer ${
                      matchSetup.mode === 'coop'
                        ? 'bg-[#244c7a] border-[#6ea8f0] text-white'
                        : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                    }`}
                  >
                    MODO CO-OP (2–4P)
                  </button>
                </div>
              )}

              {/* Co-op Exclusive Row: Player Count & Friendly Fire */}
              {matchSetup.mode === 'coop' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <span className="font-pixel-ui text-[10px] text-[#b8b2a2]">JOGADORES</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([2, 3, 4] as const).map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => handleCoopPlayerCountChange(count)}
                          className={`ui-focusable py-2 font-pixel-display text-[10px] border-2 cursor-pointer ${
                            matchSetup.coopPlayerCount === count
                              ? 'bg-[#244c7a] border-[#6ea8f0] text-white'
                              : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                          }`}
                        >
                          {count}P
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="font-pixel-ui text-[10px] text-[#b8b2a2]">FOGO AMIGO</span>
                    <button
                      type="button"
                      onClick={() =>
                        setMatchSetup((prev) => ({ ...prev, friendlyFire: !prev.friendlyFire }))
                      }
                      className={`ui-focusable py-2 px-2 font-pixel-ui text-[10px] border-2 cursor-pointer ${
                        matchSetup.friendlyFire
                          ? 'bg-[#9c2a2a] border-[#ff6b6b] text-white'
                          : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                      }`}
                    >
                      {matchSetup.friendlyFire ? 'LIGADO (DANO + TONTURA)' : 'DESLIGADO'}
                    </button>
                  </div>
                </div>
              )}

              {/* 4 Vertical Character Bars */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-pixel-ui text-[10px] text-[#ffcf70]">
                    {matchSetup.mode === 'coop'
                      ? `SELECIONAR PERSONAGEM · EDITANDO P${activeCoopSlot + 1}`
                      : 'SELECIONAR PERSONAGEM'}
                  </span>

                  {matchSetup.mode === 'coop' && (
                    <div className="flex items-center gap-1">
                      {Array.from({ length: matchSetup.coopPlayerCount }).map((_, idx) => {
                        const charColor = PLAYER_COLORS[matchSetup.coopCharacters[idx]]?.uiHex;
                        const activeSlot = activeCoopSlot === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setActiveCoopSlot(idx)}
                            className={`ui-focusable px-2.5 py-1 font-pixel-display text-[9px] border-2 cursor-pointer flex items-center gap-1 ${
                              activeSlot
                                ? 'bg-[#262c3d] border-[#ffcf70] text-white'
                                : 'bg-[#12151e] border-[#2e3447] text-[#9fa6b8] hover:text-white'
                            }`}
                          >
                            <span
                              className="inline-block w-2 h-2 border border-black"
                              style={{ backgroundColor: charColor }}
                            />
                            P{idx + 1}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {CHARACTER_LIST.map((char) => {
                    const soloSelected =
                      matchSetup.mode === 'solo' && matchSetup.soloCharacter === char.id;
                    const coopOwnerIdx =
                      matchSetup.mode === 'coop'
                        ? matchSetup.coopCharacters
                            .slice(0, matchSetup.coopPlayerCount)
                            .findIndex((c) => c === char.id)
                        : -1;
                    const isOwnedByActiveCoop =
                      matchSetup.mode === 'coop' && coopOwnerIdx === activeCoopSlot;
                    const isLockedByOtherCoop =
                      matchSetup.mode === 'coop' &&
                      coopOwnerIdx !== -1 &&
                      coopOwnerIdx !== activeCoopSlot;
                    const isGrayedSolo = matchSetup.mode === 'solo' && !soloSelected;

                    const badgeLabel =
                      matchSetup.mode === 'solo'
                        ? soloSelected
                          ? 'P1'
                          : null
                        : coopOwnerIdx !== -1
                          ? `P${coopOwnerIdx + 1}`
                          : null;

                    return (
                      <button
                        key={char.id}
                        type="button"
                        disabled={isLockedByOtherCoop}
                        onClick={() => handleSelectCharacter(char.id)}
                        className={`ui-focusable relative py-3 px-1.5 border-2 flex flex-col items-center justify-between gap-2 min-h-[152px] transition-all ${
                          soloSelected || isOwnedByActiveCoop
                            ? 'bg-[#202533] border-[#ffcf70] text-white cursor-pointer shadow-[0_0_0_1px_rgba(255,207,112,0.45)]'
                            : isLockedByOtherCoop
                              ? 'bg-[#0f1219] border-[#262b38] text-[#6d7487] opacity-60 grayscale cursor-not-allowed'
                              : isGrayedSolo
                                ? 'bg-[#11141c] border-[#262b38] text-[#7a8194] opacity-50 grayscale hover:opacity-80 hover:grayscale-0 cursor-pointer'
                                : 'bg-[#141822] border-[#32384b] text-[#ded6c3] hover:border-[#6e7ba0] cursor-pointer'
                        }`}
                      >
                        <div className="h-5 flex items-center justify-center w-full">
                          {badgeLabel && (
                            <span
                              className="px-2 py-0.5 font-pixel-display text-[9px] text-[#0b0d12] border border-black"
                              style={{ backgroundColor: char.uiHex }}
                            >
                              {badgeLabel}
                            </span>
                          )}
                        </div>

                        <CharacterPortrait colorId={char.id} />

                        <div className="flex flex-col items-center gap-0.5 w-full">
                          <span
                            className="font-pixel-display text-[9px] truncate max-w-full"
                            style={{
                              color:
                                soloSelected || coopOwnerIdx !== -1 ? char.uiHex : '#9fa6b8',
                            }}
                          >
                            {char.name}
                          </span>
                          <span className="font-pixel-ui text-[8px] text-[#8d94a6] truncate max-w-full">
                            {char.archetype}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Single Weapon Selection for Secondary Weapon */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-pixel-ui text-[10px] text-[#ffcf70]">
                    {matchSetup.mode === 'coop'
                      ? `ARMA ADICIONAL / SECUNDÁRIA (P${activeCoopSlot + 1})`
                      : 'ARMA ADICIONAL / SECUNDÁRIA'}
                  </span>
                  <span className="font-pixel-ui text-[8px] text-[#8d94a6]">
                    Machado e Tocha inclusos por padrão
                  </span>
                </div>

                <div className="bg-[#0e1017] p-2 border-2 border-[#2a3040] flex items-center gap-3">
                  <div className="flex items-center gap-2 px-2.5 py-1.5 bg-[#141822] border border-[#2a3040]">
                    <WeaponIconPreview weaponId="axe" size={24} />
                    <span className="font-pixel-ui text-[8px] text-[#cfc8b8]">MACHADO (Padrão)</span>
                  </div>
                  <div className="flex items-center gap-2 px-2.5 py-1.5 bg-[#141822] border border-[#2a3040]">
                    <PixelTorchIcon size={24} />
                    <span className="font-pixel-ui text-[8px] text-[#cfc8b8]">TOCHA (Padrão)</span>
                  </div>
                </div>

                <div className="font-pixel-ui text-[8px] text-[#9fa6b8] mt-1">
                  Selecione 1 arma principal/especial:
                </div>

                <div className="bg-[#0e1017] border-2 border-[#2a3040] p-2 grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {readyArmoryWeapons
                    .filter((w) => w.id !== 'axe' && w.id !== 'torch')
                    .map((w) => {
                      const currentSelectedWeapon =
                        matchSetup.mode === 'coop'
                          ? matchSetup.coopWeapons?.[activeCoopSlot] ?? 'starter'
                          : matchSetup.soloWeapon ?? 'starter';
                      const isSelected = currentSelectedWeapon === w.id;

                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => handleSelectWeapon(w.id)}
                          className={`ui-focusable p-2 border-2 flex items-center gap-2 text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#381d14] border-[#ffaa5e] text-white'
                              : 'bg-[#141822] border-[#2c3345] text-[#cfc8b8] hover:border-[#6e7ba0] hover:text-white'
                          }`}
                        >
                          <div className="w-8 h-8 bg-[#0a0c12] border border-[#262c3d] flex items-center justify-center shrink-0">
                            <WeaponIconPreview weaponId={w.id} size={28} />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-pixel-display text-[7px] truncate">
                              {w.name}
                            </span>
                            <span className="font-pixel-ui text-[6px] text-[#8d94a6] truncate">
                              {w.damage}D · {w.reloadSeconds.toFixed(1)}s
                            </span>
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Scenario Selector (Placeholder non-functional) + Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <span className="font-pixel-ui text-[10px] text-[#b8b2a2]">CENÁRIO</span>
                  <button
                    type="button"
                    onClick={() => {
                      setScenarioNotice(true);
                      window.setTimeout(() => setScenarioNotice(false), 2000);
                    }}
                    className="ui-focusable py-2 px-2.5 bg-[#12151e] border-2 border-[#32384b] text-[#cfc8b8] hover:border-[#5b6685] font-pixel-ui text-[10px] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="truncate">FLORESTA NOTURNA</span>
                    <span className="px-1.5 py-0.5 bg-[#262b38] text-[#9fa6b8] text-[8px] shrink-0">
                      EM BREVE
                    </span>
                  </button>
                  {scenarioNotice && (
                    <span className="font-pixel-ui text-[8px] text-[#ffcf70]">
                      Novos cenários em desenvolvimento
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <span className="font-pixel-ui text-[10px] text-[#b8b2a2]">DURAÇÃO</span>
                  <div className="grid grid-cols-5 gap-1">
                    {DURATION_OPTIONS.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setMatchSetup((prev) => ({ ...prev, durationMinutes: mins }))}
                        className={`ui-focusable py-2 font-pixel-ui text-[10px] border-2 cursor-pointer ${
                          matchSetup.durationMinutes === mins
                            ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                            : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                        }`}
                      >
                        {mins}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Seed Input + Paste + Generate */}
              {setupModalMode !== 'custom' && (
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-pixel-ui text-[10px] text-[#b8b2a2]">
                      SEED DO MAPA (ELEMENTOS E ITENS PROCEDURAIS)
                    </span>
                    {setupSeedNote && (
                      <span className="font-pixel-ui text-[9px] text-[#86d49c]">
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
                      placeholder="Digite ou cole uma seed..."
                      maxLength={24}
                      className="ui-focusable flex-1 min-w-0 px-3 py-2 bg-[#0e1017] border-2 border-[#32384b] text-[#f5efe0] font-pixel-ui text-[11px] outline-none focus:border-[#ffcf70]"
                    />
                    <button
                      type="button"
                      onClick={handlePasteSetupSeed}
                      title="Colar seed da área de transferência"
                      className="ui-focusable px-2.5 py-2 bg-[#1c2230] border-2 border-[#3a435c] text-[#ded6c3] hover:text-white font-pixel-ui text-[10px] cursor-pointer flex items-center gap-1 whitespace-nowrap"
                    >
                      <PixelCopyIcon size={12} />
                      <span>COLAR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setMatchSetup((prev) => ({ ...prev, seedText: generateRandomSeed() }))
                      }
                      title="Gerar nova seed aleatória"
                      className="ui-focusable px-2.5 py-2 bg-[#18261e] border-2 border-[#2b4737] text-[#86d49c] hover:text-white font-pixel-ui text-[10px] cursor-pointer flex items-center gap-1 whitespace-nowrap"
                    >
                      <PixelDiceIcon size={12} />
                      <span>GERAR</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Bottom Highlighted Play Button */}
              <button
                type="button"
                onClick={handleStartFromSetupModal}
                className="ui-focusable w-full py-3 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[12px] pixel-btn cursor-pointer flex items-center justify-center gap-2"
              >
                <PixelPlayIcon size={11} />
                <span>JOGAR AGORA</span>
              </button>
            </div>
          </div>
        )}

        {/* Saved Arenas Modal inside Level Builder (NO Runs Tab) */}
        {showSavedArenas && (
          <div
            data-nav-scope="active"
            className="absolute inset-0 flex items-center justify-center bg-[#06080d]/92 px-4 py-5 z-50"
          >
            <div className="bg-[#181c26] px-5 sm:px-7 py-5 pixel-box w-full max-w-[660px] max-h-[90vh] flex flex-col gap-4">
              <div className="flex items-center justify-between border-b-2 border-[#2a3040] pb-3">
                <h2 className="font-pixel-display text-[14px] sm:text-[16px] text-[#ffcf70]">
                  ARENAS SALVAS ({presets.length})
                </h2>
                <button
                  type="button"
                  data-default-focus={presets.length === 0 ? 'true' : undefined}
                  onClick={() => setShowSavedArenas(false)}
                  className="ui-focusable px-3 py-1.5 bg-[#282e3d] border border-[#3c4459] font-pixel-ui text-[11px] text-[#ded6c3] hover:text-white cursor-pointer"
                >
                  VOLTAR
                </button>
              </div>

              <div className="flex-1 overflow-y-auto flex flex-col gap-2.5 pr-1">
                {presets.length === 0 ? (
                  <div className="py-12 text-center font-pixel-ui text-[12px] text-[#858d9e]">
                    Nenhuma arena salva neste dispositivo. Crie no Construtor e clique em SALVAR!
                  </div>
                ) : (
                  presets.map((pr, idx) => (
                    <div
                      key={pr.id}
                      className="bg-[#12151e] border-2 border-[#2a3040] px-3 py-2.5 flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <PresetThumbnail preset={pr} />
                        <div className="flex flex-col gap-1 min-w-0">
                          <span className="font-pixel-display text-[11px] text-[#ffcf70] truncate">
                            {pr.name}
                          </span>
                          <span className="font-pixel-ui text-[9px] text-[#9fa6b8]">
                            {pr.layout.obstacles.length} obstáculos · {pr.layout.items.length} itens ·{' '}
                            {pr.layout.zombieSpawns.length} spawns
                          </span>
                          <span className="font-pixel-ui text-[9px] text-[#6d7487]">
                            SEED: {pr.layout.seedText || pr.layout.mapSeed}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          data-default-focus={idx === 0 ? 'true' : undefined}
                          onClick={() => handlePlayPreset(pr)}
                          className="ui-focusable px-3 py-1.5 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[9px] pixel-btn cursor-pointer flex items-center gap-1"
                        >
                          <PixelPlayIcon size={8} />
                          <span>JOGAR</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLoadPresetInEditor(pr)}
                          className="ui-focusable px-2.5 py-1.5 bg-[#18261e] border border-[#2b4737] text-[#86d49c] hover:text-white font-pixel-ui text-[10px] cursor-pointer"
                        >
                          EDITAR
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePreset(pr.id)}
                          className="ui-focusable p-1.5 bg-[#26181c] border border-[#572e35] text-[#f08585] hover:text-white cursor-pointer"
                          aria-label={`Excluir ${pr.name}`}
                          title={`Excluir ${pr.name}`}
                        >
                          <PixelTrashIcon size={12} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Settings Screen Modal (4 Modern Tabs: Geral, Vídeo, Áudio, Controles + Read-Only Input Diagrams) */}
        {showSettings && (
          <div
            data-nav-scope="active"
            className="absolute inset-0 flex items-center justify-center bg-black/80 px-3 sm:px-4 py-3 sm:py-4 overflow-y-auto z-50"
          >
            <div className="bg-[#181c26] px-4 sm:px-6 py-4 sm:py-5 pixel-box w-full max-w-[760px] max-h-[94vh] flex flex-col gap-3">
              {/* Top Header */}
              <div className="flex items-center justify-between border-b-2 border-[#2a3040] pb-2.5 shrink-0">
                <h2 className="font-pixel-display text-[13px] sm:text-[15px] text-[#ffcf70]">
                  CONFIGURAÇÕES
                </h2>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="ui-focusable px-2.5 py-1 bg-[#12151e] border border-[#32384b] font-pixel-ui text-[10px] text-[#9fa6b8] hover:text-white cursor-pointer whitespace-nowrap"
                >
                  RESTAURAR PADRÃO
                </button>
              </div>

              {/* 4 Main Settings Tabs */}
              <div className="grid grid-cols-4 gap-1.5 shrink-0">
                {(
                  [
                    { id: 'general', label: 'GERAL' },
                    { id: 'video', label: 'VÍDEO' },
                    { id: 'audio', label: 'ÁUDIO' },
                    { id: 'controls', label: 'CONTROLES' },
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
                      className={`ui-focusable py-2 px-1.5 font-pixel-display text-[9px] sm:text-[10px] border-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#d9531e] border-[#ffaa5e] text-[#fff8e7]'
                          : 'bg-[#12151e] border-[#2d3346] text-[#9fa6b8] hover:text-white hover:border-[#4b5573]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Scrollable Tab Body */}
              <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-3">
                {/* TAB 1: GERAL */}
                {settingsTab === 'general' && (
                  <div className="flex flex-col gap-3">


                    {/* Aim Mode */}
                    <div className="bg-[#12151e] border border-[#2a3040] p-3 flex flex-col gap-2">
                      <div className="flex items-center justify-between flex-wrap gap-1">
                        <span className="font-pixel-ui text-[11px] text-[#ffcf70]">
                          MIRA (SOLO / 1P NO TECLADO)
                        </span>
                        <span className="font-pixel-ui text-[9px] text-[#8d94a6]">
                          No co-op Teclado + Controle, o P1 também usa esta mira
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleAimModeChange('mouse')}
                          className={`ui-focusable py-2.5 px-3 font-pixel-ui text-[10px] border-2 cursor-pointer flex flex-col items-center gap-0.5 ${
                            settings.aimMode === 'mouse'
                              ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                              : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8] hover:text-white'
                          }`}
                        >
                          <span className="font-pixel-display text-[10px]">MOUSE</span>
                          <span className="text-[8px] opacity-80">Aponta para o cursor</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAimModeChange('nearest')}
                          className={`ui-focusable py-2.5 px-3 font-pixel-ui text-[10px] border-2 cursor-pointer flex flex-col items-center gap-0.5 ${
                            settings.aimMode === 'nearest'
                              ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                              : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8] hover:text-white'
                          }`}
                        >
                          <span className="font-pixel-display text-[10px]">ALVO PRÓXIMO</span>
                          <span className="text-[8px] opacity-80">Mira automática no zumbi</span>
                        </button>
                      </div>
                    </div>

                    {/* Feedback Options */}
                    <div className="bg-[#12151e] border border-[#2a3040] p-3 flex flex-col gap-2">
                      <span className="font-pixel-ui text-[11px] text-[#ffcf70]">SENSAÇÃO E RESPOSTA</span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSettings((prev) => ({ ...prev, screenShake: !prev.screenShake }))
                          }
                          className={`ui-focusable py-2.5 px-3 border-2 font-pixel-ui text-[10px] cursor-pointer flex flex-col items-center gap-0.5 ${
                            settings.screenShake
                              ? 'bg-[#183825] border-[#52b878] text-[#9ef0bc]'
                              : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8] hover:text-white'
                          }`}
                        >
                          <span>TREMOR DE TELA</span>
                          <span className="text-[9px] opacity-85">
                            {settings.screenShake ? 'LIGADO' : 'DESLIGADO'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setSettings((prev) => ({ ...prev, vibration: !prev.vibration }))
                          }
                          className={`ui-focusable py-2.5 px-3 border-2 font-pixel-ui text-[10px] cursor-pointer flex flex-col items-center gap-0.5 ${
                            settings.vibration
                              ? 'bg-[#183825] border-[#52b878] text-[#9ef0bc]'
                              : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8] hover:text-white'
                          }`}
                        >
                          <span>VIBRAÇÃO (CONTROLE)</span>
                          <span className="text-[9px] opacity-85">
                            {settings.vibration ? 'LIGADA' : 'DESLIGADA'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: VÍDEO */}
                {settingsTab === 'video' && (
                  <div className="flex flex-col gap-3">
                    <div className="bg-[#12151e] border border-[#2a3040] p-3 flex flex-col gap-2.5">
                      <span className="font-pixel-ui text-[11px] text-[#ffcf70]">TELA E EXIBIÇÃO</span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            const nextVal = !settings.fullscreen;
                            setSettings((prev) => ({ ...prev, fullscreen: nextVal }));
                            applyFullscreenSetting(nextVal);
                          }}
                          className={`ui-focusable py-3 px-3 border-2 font-pixel-ui text-[10px] cursor-pointer flex items-center justify-between ${
                            settings.fullscreen
                              ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                              : 'bg-[#181c26] border-[#32384b] text-[#b8b2a2] hover:text-white'
                          }`}
                        >
                          <div className="flex flex-col items-start gap-0.5">
                            <span className="font-pixel-display text-[10px]">TELA CHEIA</span>
                            <span className="text-[8px] opacity-80">Alternar janela / fullscreen</span>
                          </div>
                          <span className="font-pixel-display text-[9px]">
                            {settings.fullscreen ? 'LIGADA' : 'JANELA'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSettings((prev) => ({ ...prev, showFps: !prev.showFps }))}
                          className={`ui-focusable py-3 px-3 border-2 font-pixel-ui text-[10px] cursor-pointer flex items-center justify-between ${
                            settings.showFps
                              ? 'bg-[#183825] border-[#52b878] text-[#9ef0bc]'
                              : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8] hover:text-white'
                          }`}
                        >
                          <div className="flex flex-col items-start gap-0.5">
                            <span className="font-pixel-display text-[10px]">CONTADOR FPS</span>
                            <span className="text-[8px] opacity-80">Exibe taxa de quadros</span>
                          </div>
                          <span className="font-pixel-display text-[9px]">
                            {settings.showFps ? 'VISÍVEL' : 'OCULTO'}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="bg-[#12151e] border border-[#2a3040] p-3 flex flex-col gap-2.5">
                      <span className="font-pixel-ui text-[11px] text-[#b8b2a2]">
                        OPÇÕES GRÁFICAS EXPERIMENTAIS
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setSettings((prev) => ({ ...prev, pixelOutline: !prev.pixelOutline }))
                          }
                          className={`ui-focusable py-2.5 px-3 border-2 font-pixel-ui text-[10px] cursor-pointer flex items-center justify-between ${
                            settings.pixelOutline
                              ? 'bg-[#202638] border-[#5c72ad] text-[#c7d6ff]'
                              : 'bg-[#181c26] border-[#2c3345] text-[#858d9e] hover:text-white'
                          }`}
                        >
                          <span>CONTORNO PIXEL</span>
                          <span className="text-[9px] opacity-80">
                            {settings.pixelOutline ? 'ON (EM BREVE)' : 'OFF (EM BREVE)'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSettings((prev) => ({ ...prev, vsync: !prev.vsync }))}
                          className={`ui-focusable py-2.5 px-3 border-2 font-pixel-ui text-[10px] cursor-pointer flex items-center justify-between ${
                            settings.vsync
                              ? 'bg-[#202638] border-[#5c72ad] text-[#c7d6ff]'
                              : 'bg-[#181c26] border-[#2c3345] text-[#858d9e] hover:text-white'
                          }`}
                        >
                          <span>V-SYNC</span>
                          <span className="text-[9px] opacity-80">
                            {settings.vsync ? 'ON (EM BREVE)' : 'OFF (EM BREVE)'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: ÁUDIO */}
                {settingsTab === 'audio' && (
                  <div className="flex flex-col gap-3">
                    <div className="bg-[#12151e] border border-[#2a3040] p-3.5 flex flex-col gap-3.5">
                      <div className="flex items-center justify-between">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-pixel-ui text-[11px] text-[#ffcf70]">MIXAGEM DE ÁUDIO</span>
                          <span className="font-pixel-ui text-[9px] text-[#8d94a6]">
                            Controle independente de música e efeitos sonoros
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSettings((prev) => ({ ...prev, muted: !prev.muted }))}
                          className={`ui-focusable px-3 py-1.5 border-2 font-pixel-display text-[9px] cursor-pointer ${
                            settings.muted
                              ? 'bg-[#9c2a2a] border-[#ff6b6b] text-white'
                              : 'bg-[#18261e] border-[#2b4737] text-[#86d49c]'
                          }`}
                        >
                          {settings.muted ? 'SOM: MUDO' : 'SOM: ATIVO'}
                        </button>
                      </div>

                      <div className="flex flex-col gap-1.5 bg-[#161a26] border border-[#283044] p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-pixel-ui text-[10px] text-[#ded6c3]">MÚSICA DO JOGO</span>
                          <span className="font-pixel-display text-[10px] text-[#ffcf70]">
                            {Math.round(settings.musicVolume * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={Math.round(settings.musicVolume * 100)}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              musicVolume: Number(e.target.value) / 100,
                              muted: false,
                            }))
                          }
                          className="ui-focusable w-full accent-[#d9531e] cursor-pointer"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5 bg-[#161a26] border border-[#283044] p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-pixel-ui text-[10px] text-[#ded6c3]">EFEITOS SONOROS</span>
                          <span className="font-pixel-display text-[10px] text-[#ffcf70]">
                            {Math.round(settings.sfxVolume * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={Math.round(settings.sfxVolume * 100)}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              sfxVolume: Number(e.target.value) / 100,
                              muted: false,
                            }))
                          }
                          className="ui-focusable w-full accent-[#d9531e] cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 4: CONTROLES (Teclado + Controle + Prévia Visual Somente Leitura) */}
                {settingsTab === 'controls' && (
                  <div className="flex flex-col gap-2.5">
                    {/* Connected Gamepads & Quick Multi-Device Presets */}
                    <div className="bg-[#12151e] border border-[#2a3040] p-2.5 flex flex-col gap-2">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="font-pixel-ui text-[10px] text-[#86d49c]">
                          {connectedGamepads.length > 0
                            ? `${connectedGamepads.length} CONTROLE(S) CONECTADO(S)`
                            : 'NENHUM CONTROLE DETECTADO (APERTE UM BOTÃO NO CONTROLE)'}
                        </span>
                        <div className="flex items-center gap-1 flex-wrap">
                          <button
                            type="button"
                            onClick={() =>
                              setSettings((prev) => ({
                                ...prev,
                                playerInputTypes: ['keyboard', 'gamepad', 'gamepad', 'gamepad'],
                                gamepadIndices: [0, 0, 1, 2],
                              }))
                            }
                            className="ui-focusable px-2 py-1 bg-[#182230] border border-[#3a4b69] text-[#c7d6ff] hover:text-white font-pixel-ui text-[8px] cursor-pointer"
                            title="P1 no teclado + P2..P4 nos controles conectados"
                          >
                            TECLADO + CONTROLES
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSettings((prev) => ({
                                ...prev,
                                playerInputTypes: ['gamepad', 'gamepad', 'gamepad', 'gamepad'],
                                gamepadIndices: [0, 1, 2, 3],
                              }))
                            }
                            className="ui-focusable px-2 py-1 bg-[#18261e] border border-[#2b4737] text-[#9ef0bc] hover:text-white font-pixel-ui text-[8px] cursor-pointer"
                            title="Todos os jogadores usando controles separados"
                          >
                            SÓ CONTROLES
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSettings((prev) => ({
                                ...prev,
                                playerInputTypes: ['auto', 'auto', 'auto', 'auto'],
                                gamepadIndices: [0, 1, 2, 3],
                              }))
                            }
                            className="ui-focusable px-2 py-1 bg-[#1b202e] border border-[#32384b] text-[#cfc8b8] hover:text-white font-pixel-ui text-[8px] cursor-pointer"
                            title="Teclado e controles funcionam juntos"
                          >
                            AMBOS (AUTO)
                          </button>
                        </div>
                      </div>

                      {connectedGamepads.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {connectedGamepads.map((gp) => (
                            <span
                              key={gp.index}
                              className="px-2 py-0.5 bg-[#18261e] border border-[#2b4737] font-pixel-ui text-[8px] text-[#9ef0bc]"
                            >
                              C{gp.index + 1}: {gp.shortName} (
                              {gp.family === 'xbox'
                                ? 'Xbox'
                                : gp.family === 'playstation'
                                  ? 'PlayStation'
                                  : 'Genérico'}
                              )
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Player Selector Cards (P1..P4) with Color & Current Input Mode */}
                    <div className="grid grid-cols-4 gap-1.5">
                      {[0, 1, 2, 3].map((idx) => {
                        const charId = matchSetup.coopCharacters[idx] ?? CHARACTER_LIST[idx].id;
                        const charMeta = PLAYER_COLORS[charId] ?? PLAYER_COLORS.red;
                        const mode = settings.playerInputTypes[idx] ?? 'auto';
                        const port = (settings.gamepadIndices[idx] ?? idx) + 1;
                        const isSel = selectedConfigPlayer === idx;
                        const modeLabel =
                          mode === 'keyboard'
                            ? 'TECLADO'
                            : mode === 'gamepad'
                              ? `CONTR. C${port}`
                              : `AMBOS · C${port}`;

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
                            className={`ui-focusable py-1.5 px-2 border-2 flex flex-col items-center gap-0.5 cursor-pointer ${
                              isSel
                                ? 'bg-[#23293a] text-white'
                                : 'bg-[#12151e] border-[#2c3345] text-[#9fa6b8] hover:text-white'
                            }`}
                            style={{
                              borderColor: isSel ? charMeta.uiHex : undefined,
                            }}
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                className="inline-block w-2.5 h-2.5 border border-black/40"
                                style={{ backgroundColor: charMeta.uiHex }}
                              />
                              <span className="font-pixel-display text-[9px]">P{idx + 1}</span>
                            </div>
                            <span className="font-pixel-ui text-[8px] opacity-85 truncate max-w-full">
                              {modeLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected Player Device & Port + Sub-tab Switch (Teclado / Controle) */}
                    <div className="bg-[#12151e] border border-[#2a3040] p-2.5 flex flex-col gap-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="flex flex-col gap-1">
                          <span className="font-pixel-ui text-[9px] text-[#b8b2a2]">
                            DISPOSITIVO DO P{selectedConfigPlayer + 1}
                          </span>
                          <div className="grid grid-cols-3 gap-1">
                            {(
                              [
                                { id: 'auto', label: 'AMBOS' },
                                { id: 'keyboard', label: 'TECLADO' },
                                { id: 'gamepad', label: 'CONTROLE' },
                              ] as Array<{ id: PlayerInputMode; label: string }>
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  setSettings((prev) => {
                                    const next = [...prev.playerInputTypes];
                                    next[selectedConfigPlayer] = opt.id;
                                    return { ...prev, playerInputTypes: next };
                                  });
                                  if (opt.id === 'keyboard') setControlsSubTab('keyboard');
                                  if (opt.id === 'gamepad') setControlsSubTab('gamepad');
                                }}
                                className={`ui-focusable py-1.5 font-pixel-ui text-[8px] border cursor-pointer ${
                                  (settings.playerInputTypes[selectedConfigPlayer] ?? 'auto') === opt.id
                                    ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                                    : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8] hover:text-white'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-col gap-1">
                          <span className="font-pixel-ui text-[9px] text-[#b8b2a2]">
                            PORTA DO CONTROLE P{selectedConfigPlayer + 1}
                          </span>
                          <div className="grid grid-cols-4 gap-1">
                            {[0, 1, 2, 3].map((slot) => {
                              const assigned =
                                (settings.gamepadIndices[selectedConfigPlayer] ?? selectedConfigPlayer) ===
                                slot;
                              const isOnline = connectedGamepads.some((g) => g.index === slot);
                              return (
                                <button
                                  key={slot}
                                  type="button"
                                  onClick={() =>
                                    setSettings((prev) => {
                                      const next = [...prev.gamepadIndices];
                                      next[selectedConfigPlayer] = slot;
                                      return { ...prev, gamepadIndices: next };
                                    })
                                  }
                                  className={`ui-focusable py-1.5 font-pixel-ui text-[8px] border cursor-pointer ${
                                    assigned
                                      ? 'bg-[#183825] border-[#52b878] text-[#9ef0bc]'
                                      : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8] hover:text-white'
                                  }`}
                                >
                                  C{slot + 1}
                                  {isOnline ? '●' : ''}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Sub-tabs: Remapear Teclado vs Remapear Controle */}
                      <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#222838]">
                        <button
                          type="button"
                          onClick={() => {
                            setListeningGamepad(null);
                            setGamepadConflictMsg(null);
                            setControlsSubTab('keyboard');
                          }}
                          className={`ui-focusable py-1.5 font-pixel-display text-[9px] border cursor-pointer ${
                            controlsSubTab === 'keyboard'
                              ? 'bg-[#262c3d] border-[#ffcf70] text-[#fff8e7]'
                              : 'bg-[#161a24] border-[#2d3346] text-[#9fa6b8] hover:text-white'
                          }`}
                        >
                          TECLAS (TECLADO)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setListeningKey(null);
                            setKeyConflictMsg(null);
                            setControlsSubTab('gamepad');
                          }}
                          className={`ui-focusable py-1.5 font-pixel-display text-[9px] border cursor-pointer ${
                            controlsSubTab === 'gamepad'
                              ? 'bg-[#262c3d] border-[#ffcf70] text-[#fff8e7]'
                              : 'bg-[#161a24] border-[#2d3346] text-[#9fa6b8] hover:text-white'
                          }`}
                        >
                          BOTÕES (CONTROLE)
                        </button>
                      </div>

                      {/* SUB-TAB A: KEYBOARD REMAPPING + READ-ONLY KEYBOARD DIAGRAM */}
                      {controlsSubTab === 'keyboard' && (
                        <div className="flex flex-col gap-2">
                          {matchSetup.mode === 'solo' && selectedConfigPlayer === 0 && (
                            <div className="flex flex-col gap-1 bg-[#12151e] border border-[#2a3040] p-2">
                              <span className="font-pixel-ui text-[9px] text-[#ffcf70]">
                                MOVIMENTAÇÃO P1 (MODO SOLO)
                              </span>
                              <div className="grid grid-cols-2 gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSettings((prev) => ({ ...prev, soloMovementProfile: 'wasd' }));
                                  }}
                                  className={`ui-focusable py-1.5 font-pixel-ui text-[8px] border cursor-pointer ${
                                    (settings.soloMovementProfile ?? 'wasd') === 'wasd'
                                      ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                                      : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8] hover:text-white'
                                  }`}
                                >
                                  WASD (W, A, S, D)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSettings((prev) => ({ ...prev, soloMovementProfile: 'arrows' }));
                                  }}
                                  className={`ui-focusable py-1.5 font-pixel-ui text-[8px] border cursor-pointer ${
                                    (settings.soloMovementProfile ?? 'wasd') === 'arrows'
                                      ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                                      : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8] hover:text-white'
                                  }`}
                                >
                                  SETAS (↑, ←, ↓, →)
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="flex items-center justify-between">
                            <span className="font-pixel-ui text-[9px] text-[#b8b2a2]">
                              CLIQUE PARA REMAPEAR P{selectedConfigPlayer + 1} (DUPLICADAS EM VERMELHO)
                            </span>
                          </div>
                          <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5">
                            {KEY_ACTION_LABELS.map(({ field, label }) => {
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
                                  className={`ui-focusable py-2 px-1 flex flex-col items-center gap-1 border-2 cursor-pointer ${
                                    isListening
                                      ? 'bg-[#d9531e] border-[#ffd480] text-white'
                                      : isDup || isUnassigned
                                        ? 'bg-[#3d1616] border-[#ff5252] text-[#ffb0b0]'
                                        : 'bg-[#181c26] border-[#32384b] text-[#ded6c3] hover:border-[#626d8a]'
                                  }`}
                                >
                                  <span className="font-pixel-ui text-[8px] text-[#9fa6b8] truncate max-w-full">
                                    {label}
                                  </span>
                                  <span className="font-pixel-display text-[8px] leading-none truncate max-w-full">
                                    {isListening ? '...' : isUnassigned ? 'POR DEFINIR' : formatKeyCode(code)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          {listeningKey && (
                            <p className="font-pixel-ui text-[10px] text-[#ffcf70] text-center">
                              Pressione uma tecla no teclado (ESC cancela)
                            </p>
                          )}
                          {keyConflictMsg && (
                            <p className="font-pixel-ui text-[10px] text-[#ff7070] text-center font-bold">
                              {keyConflictMsg}
                            </p>
                          )}

                          <KeyboardDiagram
                            playerKeys={settings.playerKeys}
                            selectedPlayer={selectedConfigPlayer}
                            playerColors={matchSetup.coopCharacters}
                            soloMovementProfile={settings.soloMovementProfile}
                            isSolo={matchSetup.mode === 'solo'}
                          />
                        </div>
                      )}

                      {/* SUB-TAB B: GAMEPAD REMAPPING + READ-ONLY CONTROLLER DIAGRAM */}
                      {controlsSubTab === 'gamepad' && (
                        <div className="flex flex-col gap-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div className="flex flex-col gap-1">
                              <span className="font-pixel-ui text-[9px] text-[#b8b2a2]">
                                PADRÃO DE ÍCONES
                              </span>
                              <div className="grid grid-cols-4 gap-1">
                                {(
                                  [
                                    { id: 'auto', label: 'AUTO' },
                                    { id: 'xbox', label: 'XBOX' },
                                    { id: 'playstation', label: 'PS' },
                                    { id: 'generic', label: 'GEN' },
                                  ] as Array<{ id: GamepadProfile; label: string }>
                                ).map((prof) => (
                                  <button
                                    key={prof.id}
                                    type="button"
                                    onClick={() =>
                                      setSettings((prev) => ({ ...prev, gamepadProfile: prof.id }))
                                    }
                                    className={`ui-focusable py-1.5 font-pixel-ui text-[8px] border cursor-pointer ${
                                      settings.gamepadProfile === prof.id
                                        ? 'bg-[#262c3d] border-[#ffcf70] text-white'
                                        : 'bg-[#181c26] border-[#32384b] text-[#9fa6b8] hover:text-white'
                                    }`}
                                  >
                                    {prof.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="flex flex-col gap-1">
                              <div className="flex items-center justify-between">
                                <span className="font-pixel-ui text-[9px] text-[#b8b2a2]">
                                  ZONA MORTA ANALÓGICO
                                </span>
                                <span className="font-pixel-ui text-[9px] text-[#ffcf70]">
                                  {Math.round((settings.gamepadDeadzone ?? 0.2) * 100)}%
                                </span>
                              </div>
                              <input
                                type="range"
                                min={8}
                                max={42}
                                value={Math.round((settings.gamepadDeadzone ?? 0.2) * 100)}
                                onChange={(e) =>
                                  setSettings((prev) => ({
                                    ...prev,
                                    gamepadDeadzone: Number(e.target.value) / 100,
                                  }))
                                }
                                className="ui-focusable w-full accent-[#d9531e] cursor-pointer"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                            {GAMEPAD_ACTION_FIELDS.map(({ field, label }) => {
                              const gpSlot =
                                settings.gamepadIndices[selectedConfigPlayer] ?? selectedConfigPlayer;
                              const gpInfo =
                                connectedGamepads.find((g) => g.index === gpSlot) ??
                                connectedGamepads[0];
                              const activeFamily = gpInfo?.family ?? 'xbox';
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
                                  className={`ui-focusable py-1.5 px-1 flex flex-col items-center gap-0.5 border cursor-pointer ${
                                    isListeningGp
                                      ? 'bg-[#d9531e] border-[#ffd480] text-white'
                                      : 'bg-[#181c26] border-[#32384b] text-[#ded6c3] hover:border-[#626d8a]'
                                  }`}
                                >
                                  <span className="font-pixel-ui text-[8px] text-[#9fa6b8] truncate max-w-full">
                                    {label}
                                  </span>
                                  <span className="font-pixel-display text-[9px] leading-none truncate max-w-full">
                                    {isListeningGp
                                      ? '...'
                                      : getGamepadButtonLabel(
                                          btnIdx,
                                          activeFamily,
                                          settings.gamepadProfile
                                        )}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          {listeningGamepad && (
                            <p className="font-pixel-ui text-[9px] text-[#ffcf70] text-center">
                              Pressione um botão no controle (ESC cancela)
                            </p>
                          )}
                          {gamepadConflictMsg && (
                            <p className="font-pixel-ui text-[9px] text-[#ff7070] text-center">
                              {gamepadConflictMsg}
                            </p>
                          )}

                          {(() => {
                            const gpSlot =
                              settings.gamepadIndices[selectedConfigPlayer] ?? selectedConfigPlayer;
                            const gpInfo =
                              connectedGamepads.find((g) => g.index === gpSlot) ??
                              connectedGamepads[0];
                            const activeFamily = gpInfo?.family ?? 'xbox';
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
                                family={activeFamily}
                                profile={settings.gamepadProfile}
                              />
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Done Button */}
              <button
                type="button"
                data-default-focus="true"
                onClick={() => {
                  const fields: Array<keyof PlayerKeybinds> = [
                    'up', 'down', 'left', 'right', 'shoot', 'action', 'useEmber', 'dropItem'
                  ];
                  const activeCount = matchSetup.mode === 'solo' ? 1 : matchSetup.coopPlayerCount;
                  let unassignedFound = false;
                  for (let p = 0; p < activeCount; p++) {
                    const pk = settings.playerKeys[p];
                    if (!pk) continue;
                    for (const f of fields) {
                      if (!pk[f]) {
                        unassignedFound = true;
                        break;
                      }
                    }
                    if (unassignedFound) break;
                  }

                  if (unassignedFound) {
                    setKeyConflictMsg('Existem ações sem tecla (Por definir). Atribua todas antes de concluir!');
                    setSettingsTab('controls');
                    return;
                  }

                  if (duplicateCodes.size > 0) {
                    setKeyConflictMsg('Existem conflitos de teclas duplicadas (em vermelho). Resolva antes de concluir!');
                    setSettingsTab('controls');
                    return;
                  }

                  setListeningKey(null);
                  setKeyConflictMsg(null);
                  setListeningGamepad(null);
                  setGamepadConflictMsg(null);
                  setShowSettings(false);
                }}
                className="ui-focusable shrink-0 w-full py-3 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[12px] pixel-btn cursor-pointer whitespace-nowrap"
              >
                PRONTO
              </button>
            </div>
          </div>
        )}

        {/* Pause Overlay */}
        {hud.status === 'PAUSED' && !showSettings && (
          <div
            data-nav-scope="active"
            className="absolute inset-0 flex items-center justify-center bg-black/60 px-6 z-25"
          >
            <div className="bg-[#181c26] px-8 py-7 pixel-box flex flex-col items-center text-center min-w-[270px]">
              <h2 className="font-pixel-display text-[18px] text-[#f5efe0]">PAUSADO</h2>
              <div className="mt-6 flex flex-col gap-3 w-full">
                <button
                  type="button"
                  data-default-focus="true"
                  onClick={() => engineRef.current?.togglePause()}
                  className="ui-focusable w-full px-6 py-3 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[12px] pixel-btn cursor-pointer whitespace-nowrap"
                >
                  CONTINUAR
                </button>
                <button
                  type="button"
                  onClick={() => setShowSettings(true)}
                  className="ui-focusable w-full px-6 py-2.5 bg-[#282e3d] text-[#d6d0c0] hover:text-white font-pixel-ui text-[12px] border-2 border-[#3c4459] cursor-pointer whitespace-nowrap"
                >
                  CONFIGURAÇÕES
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.restartCurrentMode()}
                  className="ui-focusable w-full px-6 py-2.5 bg-[#282e3d] text-[#d6d0c0] hover:text-white font-pixel-ui text-[12px] border-2 border-[#3c4459] cursor-pointer whitespace-nowrap"
                >
                  REINICIAR
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToTitle()}
                  className="ui-focusable w-full px-6 py-2 bg-[#141720] text-[#9fa6b8] hover:text-white font-pixel-ui text-[11px] border-2 border-[#2a3040] cursor-pointer whitespace-nowrap"
                >
                  {hud.activeMatchMode === 'custom' ? 'VOLTAR AO EDITOR' : 'MENU INICIAL'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Round Clear (06:00) & Delayed Slide-Up Game Over Screen — Visual Summary for Solo & Multiplayer */}
        {showEndOverlay && (
          <div
            data-nav-scope="active"
            className="animate-darken-backdrop absolute inset-0 flex items-center justify-center px-4 py-4 z-30 overflow-y-auto"
          >
            <div className="animate-slide-up bg-[#181c26] px-6 sm:px-9 py-6 sm:py-7 pixel-box flex flex-col items-center text-center w-full max-w-[660px] max-h-[93vh] overflow-y-auto">
              {/* Visual Hero Header */}
              <div className="flex flex-col items-center gap-2">
                <div
                  className={`p-3 border-2 ${
                    hud.status === 'ROUND_CLEAR'
                      ? 'bg-[#2b2010] border-[#ffcf70] shadow-[0_0_24px_rgba(255,207,112,0.28)]'
                      : 'bg-[#291215] border-[#e05248] shadow-[0_0_24px_rgba(224,82,72,0.28)]'
                  }`}
                >
                  {hud.status === 'ROUND_CLEAR' ? (
                    <PixelFlame level={6} size={34} />
                  ) : (
                    <PixelSkullIcon size={34} />
                  )}
                </div>

                {hud.status === 'ROUND_CLEAR' ? (
                  <>
                    <h2 className="font-pixel-display text-[22px] sm:text-[26px] text-[#ffd466] drop-shadow-[0_3px_0_rgba(0,0,0,0.9)]">
                      06:00 · AMANHECEU!
                    </h2>
                    <p className="font-pixel-ui text-[14px] sm:text-[15px] text-[#ded6c3]">
                      {isCoop ? 'O grupo sobreviveu até o amanhecer!' : 'Você sobreviveu até o amanhecer!'}
                    </p>
                  </>
                ) : (
                  <>
                    <h2 className="font-pixel-display text-[22px] sm:text-[26px] text-[#e05248] drop-shadow-[0_3px_0_rgba(0,0,0,0.9)]">
                      FIM DE JOGO
                    </h2>
                    <p className="font-pixel-ui text-[14px] sm:text-[15px] text-[#ded6c3]">
                      {hud.gameOverReason === 'darkness'
                        ? `A escuridão venceu às ${hud.clockText}`
                        : `Caiu às ${hud.clockText}`}
                    </p>
                  </>
                )}
              </div>

              {/* 4 Big Visual Match Stat Tiles */}
              <div className="mt-4 w-full grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-[#12151e] border-2 border-[#2a3040] px-3 py-2.5 flex flex-col items-center gap-1">
                  <PixelSkullIcon size={20} />
                  <span className="font-pixel-display text-[16px] sm:text-[18px] text-[#f5efe0]">
                    {hud.kills}
                  </span>
                  <span className="font-pixel-ui text-[10px] text-[#9fa6b8]">ZUMBIS</span>
                </div>
                <div className="bg-[#12151e] border-2 border-[#2a3040] px-3 py-2.5 flex flex-col items-center gap-1">
                  <PixelLogIcon size={22} />
                  <span className="font-pixel-display text-[16px] sm:text-[18px] text-[#f2d08a]">
                    {hud.itemsCollected}
                  </span>
                  <span className="font-pixel-ui text-[10px] text-[#9fa6b8]">ITENS</span>
                </div>
                <div className="bg-[#12151e] border-2 border-[#2a3040] px-3 py-2.5 flex flex-col items-center gap-1">
                  <PixelFlame level={5} size={20} />
                  <span className="font-pixel-display text-[16px] sm:text-[18px] text-[#ffaa33]">
                    {hud.completedHordes}
                  </span>
                  <span className="font-pixel-ui text-[10px] text-[#9fa6b8]">HORDAS</span>
                </div>
                <div className="bg-[#12151e] border-2 border-[#2a3040] px-3 py-2.5 flex flex-col items-center gap-1">
                  <PixelTorchIcon size={15} />
                  <span className="font-pixel-display text-[16px] sm:text-[18px] text-[#7ce0ff]">
                    {hud.clockText}
                  </span>
                  <span className="font-pixel-ui text-[10px] text-[#9fa6b8]">HORÁRIO</span>
                </div>
              </div>

              {/* Solo Player Visual Card */}
              {hud.lastMatchSummary && !isCoop && hud.lastMatchSummary.players[0] && (() => {
                const soloPl = hud.lastMatchSummary.players[0];
                const theme = PLAYER_COLORS[soloPl.colorId] ?? PLAYER_COLORS.red;
                return (
                  <div className="mt-3.5 w-full bg-[#12151e] border-2 border-[#2e3548] px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="bg-[#181c26] border-2 border-[#2a3040] p-1">
                        <CharacterPortrait colorId={soloPl.colorId} />
                      </div>
                      <div className="flex flex-col items-start text-left gap-0.5">
                        <span
                          className="font-pixel-display text-[13px]"
                          style={{ color: theme.uiHex }}
                        >
                          {theme.name}
                        </span>
                        <span className="font-pixel-ui text-[11px] text-[#9fa6b8]">
                          {theme.archetype}
                        </span>
                        <span className="font-pixel-display text-[15px] text-[#ffd466] mt-0.5">
                          {soloPl.score} PTS
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 font-pixel-ui text-[12px]">
                      <div className="flex flex-col items-center gap-1">
                        <PixelLogIcon size={18} />
                        <span className="text-[#f2d08a]">{soloPl.fuelDelivered} lenha</span>
                      </div>
                      <div className="flex flex-col items-center gap-1">
                        <PixelEmberIcon size={16} />
                        <span className="text-[#ffae42]">{soloPl.rekindles} reac.</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Co-op Individual Scoreboard & Awards with Portraits and Bigger Icons */}
              {hud.lastMatchSummary && isCoop && (
                <div className="mt-4 w-full flex flex-col gap-3 text-left">
                  <div className="bg-[#12151e] border-2 border-[#2a3040] p-3 flex flex-col gap-2">
                    <span className="font-pixel-display text-[11px] text-[#ffcf70]">PLACAR CO-OP</span>
                    {[...hud.lastMatchSummary.players]
                      .sort((a, b) => b.score - a.score || b.kills - a.kills || a.id - b.id)
                      .map((pl, rankIdx) => {
                        const theme = PLAYER_COLORS[pl.colorId] ?? PLAYER_COLORS.red;
                        return (
                          <div
                            key={pl.id}
                            className="bg-[#181c26] border border-[#2a3040] px-3 py-2 flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="font-pixel-display text-[11px] text-[#9fa6b8] w-6">
                                #{rankIdx + 1}
                              </span>
                              <div className="w-9 h-10 overflow-hidden bg-[#12151e] border border-[#2e3548] flex items-center justify-center shrink-0">
                                <div className="scale-[0.58] origin-center">
                                  <CharacterPortrait colorId={pl.colorId} />
                                </div>
                              </div>
                              <div className="flex flex-col">
                                <span
                                  style={{ color: theme.uiHex }}
                                  className="font-pixel-display text-[11px]"
                                >
                                  P{pl.id} · {theme.name}
                                </span>
                                <span className="font-pixel-display text-[12px] text-[#ffd466]">
                                  {pl.score} PTS
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-3.5 font-pixel-ui text-[12px] text-[#ded6c3]">
                              <span className="inline-flex items-center gap-1.5" title="Zumbis eliminados">
                                <PixelSkullIcon size={16} />
                                {pl.kills}
                              </span>
                              <span className="inline-flex items-center gap-1.5" title="Lenha entregue">
                                <PixelLogIcon size={18} />
                                {pl.fuelDelivered}
                              </span>
                              <span className="inline-flex items-center gap-1.5" title="Aliados revividos">
                                <PixelHeart size={16} filled />
                                {pl.revives}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                  </div>

                  {hud.lastMatchSummary.awards.length > 0 && (
                    <div className="bg-[#12151e] border-2 border-[#2a3040] p-3 flex flex-col gap-2">
                      <span className="font-pixel-display text-[11px] text-[#ffcf70]">
                        PREMIAÇÕES DA PARTIDA
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {hud.lastMatchSummary.awards.map((aw) => {
                          const pInfo = hud.lastMatchSummary?.players.find(
                            (p) => p.id === aw.playerId
                          );
                          const theme = pInfo ? PLAYER_COLORS[pInfo.colorId] : PLAYER_COLORS.red;
                          return (
                            <div
                              key={aw.id}
                              className="bg-[#181c26] border border-[#2c3345] px-3 py-2 flex items-center justify-between gap-2"
                            >
                              <div className="flex flex-col">
                                <span className="font-pixel-display text-[10px] text-[#ffcf70]">
                                  {aw.label}
                                </span>
                                <span className="font-pixel-ui text-[10px] text-[#9fa6b8]">
                                  {aw.detail}
                                </span>
                              </div>
                              <span
                                className="font-pixel-display text-[11px] shrink-0"
                                style={{ color: theme.uiHex }}
                              >
                                P{aw.playerId}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Active Map Seed + Copy Button */}
              {hud.activeSeed && (
                <div className="mt-3.5 w-full max-w-[380px] bg-[#12151e] border border-[#2a3040] px-3 py-2 flex items-center justify-between gap-2">
                  <span className="font-pixel-ui text-[11px] text-[#ded6c3] truncate">
                    SEED: <span className="text-[#ffcf70]">{hud.activeSeed}</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyDeathSeed}
                    className={`ui-focusable px-3 py-1.5 border font-pixel-ui text-[10px] cursor-pointer flex items-center gap-1.5 shrink-0 ${
                      seedCopied
                        ? 'bg-[#183825] border-[#52b878] text-[#9ef0bc]'
                        : 'bg-[#1c2230] border-[#3a435c] text-[#ded6c3] hover:text-white'
                    }`}
                  >
                    <PixelCopyIcon size={12} />
                    <span>{seedCopied ? 'COPIADA!' : 'COPIAR'}</span>
                  </button>
                </div>
              )}

              <div className="mt-5 flex flex-col sm:flex-row gap-3 w-full max-w-[420px]">
                <button
                  type="button"
                  data-default-focus="true"
                  onClick={() => engineRef.current?.restartCurrentMode()}
                  className="ui-focusable flex-1 px-6 py-3.5 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[13px] pixel-btn cursor-pointer whitespace-nowrap"
                >
                  JOGAR NOVAMENTE
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToTitle()}
                  className="ui-focusable flex-1 px-6 py-3 bg-[#282e3d] text-[#d6d0c0] hover:text-white font-pixel-display text-[11px] border-2 border-[#3c4459] cursor-pointer whitespace-nowrap"
                >
                  {hud.activeMatchMode === 'custom' ? 'VOLTAR AO EDITOR' : 'MENU INICIAL'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
