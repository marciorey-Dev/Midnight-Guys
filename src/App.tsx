import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './game/audio';
import { ARENA_HEIGHT, ARENA_WIDTH, GameEngine } from './game/engine';
import {
  CharacterPortrait,
  EditorSpritePreview,
  PixelBoneFuelIcon,
  PixelCharcoalIcon,
  PixelCopyIcon,
  PixelDiceIcon,
  PixelEmberIcon,
  PixelFlame,
  PixelFolderIcon,
  PixelGearIcon,
  PixelHeart,
  PixelLogIcon,
  PixelMatchIcon,
  PixelMotoPartIcon,
  PixelMoveIcon,
  PixelPlayIcon,
  PixelRedoIcon,
  PixelSaveIcon,
  PixelSkullIcon,
  PixelStarIcon,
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
  getDefaultSandboxRules,
  getDefaultSettings,
  loadMatchSetup,
  loadSettings,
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
import { deleteArenaPreset, loadArenaPresets, saveArenaPreset } from './game/storage';
import {
  AimMode,
  ArenaPreset,
  ArenaPresetLayout,
  CustomSandboxRules,
  EditorScenario,
  EditorTool,
  EnemyKind,
  GamepadBindings,
  GamepadProfile,
  GameSettings,
  HudPlayerState,
  HudSnapshot,
  LightSourceKind,
  MatchSetupConfig,
  Obstacle,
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
import { getImplementedBuildZombies, ZOMBIE_LIST } from './game/zombies';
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
  { tool: 'lamp_post', shortLabel: 'Poste', label: 'Poste com Lamparina' },
  { tool: 'woodpile', shortLabel: 'Pilha', label: 'Pilha de Lenha' },
  { tool: 'player', shortLabel: 'Jogador', label: 'Posição de Jogador' },
  { tool: 'zombie_spawn', shortLabel: 'Spawn Z', label: 'Spawn de Zumbi' },
  { tool: 'grave_spawn', shortLabel: 'Spawn Cova', label: 'Cova com Spawn de Zumbi (1s tremor)' },
  { tool: 'zombie_unit', shortLabel: 'Zumbis', label: 'Colocar Zumbi' },
  { tool: 'tombstone', shortLabel: 'Cova', label: 'Cova Decorativa (Lápide)' },
  { tool: 'pine', shortLabel: 'Pinheiro', label: 'Árvore (Pinheiro)' },
  { tool: 'rock', shortLabel: 'Rocha', label: 'Rocha' },
  { tool: 'stump', shortLabel: 'Toco', label: 'Toco' },
  { tool: 'bush', shortLabel: 'Arbusto', label: 'Arbusto' },
  { tool: 'branch', shortLabel: 'Galho', label: 'Galho (+8 lenha)' },
  { tool: 'trunk', shortLabel: 'Tronco', label: 'Tronco (+30 lenha)' },
  { tool: 'ember', shortLabel: 'Brasa', label: 'Brasa Rara (+15)' },
  { tool: 'match', shortLabel: 'Fósforo', label: 'Fósforo (+8 fogo)' },
  { tool: 'charcoal', shortLabel: 'Carvão', label: 'Carvão (+30 fogo)' },
  { tool: 'bone_fuel', shortLabel: 'Osso Fogo', label: 'Ossos Humanos (+12 fogo)' },
  { tool: 'moto_part', shortLabel: 'Peça Moto', label: 'Peça de Moto (+25 fogo)' },
  { tool: 'city_statue', shortLabel: 'Estátua', label: 'Estátua Humana (10s ou Brasa)' },
  { tool: 'snow_patch', shortLabel: 'Neve', label: 'Neve Escorregadia (Chão)' },
  { tool: 'city_bones', shortLabel: 'Ossos Deco', label: 'Ossos no Chão (Enfeite)' },
  { tool: 'car', shortLabel: 'Carro', label: 'Carro Inteiro (Obstáculo)' },
  { tool: 'car_wreck', shortLabel: 'Sucata', label: 'Carro Destruído (Obstáculo)' },
  { tool: 'moto', shortLabel: 'Moto', label: 'Moto Inteira (Obstáculo)' },
  { tool: 'moto_wreck', shortLabel: 'Moto Queb.', label: 'Moto Destruída (Obstáculo)' },
  { tool: 'snowman', shortLabel: 'Boneco', label: 'Boneco de Neve (3 tiros -> arma)' },
  { tool: 'impala_spawn', shortLabel: 'Impala', label: 'Faixa do Impala Vermelho (Carro)' },
  { tool: 'heart', shortLabel: 'Coração', label: 'Coração (+1 Vida)' },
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

const WORLD_MAP_NODES = [
  { id: 'clearing_1' as const, type: 'graveyard' as const, x: 335, y: 270, name: 'Cemitério', enabled: true },
  { id: 'pines_2' as const, type: 'campfire' as const, x: 585, y: 195, name: 'Fogueira Pinhal', enabled: true },
  { id: 'heart_3' as const, type: 'city' as const, x: 585, y: 345, name: 'Cidade Nevada', enabled: true },
];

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
  onClick,
}: {
  stageNum: number;
  areaType: 'graveyard' | 'campfire' | 'city';
  unlocked: boolean;
  defaultFocus?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-default-focus={defaultFocus ? 'true' : undefined}
      onClick={onClick}
      aria-label={unlocked ? `Nível ${stageNum}` : `Nível ${stageNum} trancado`}
      className={`ui-focusable group relative w-[86px] h-[86px] sm:w-[96px] sm:h-[96px] flex items-center justify-center cursor-pointer transition-transform duration-150 ${
        unlocked ? 'hover:scale-110 focus:scale-110 active:scale-95' : 'hover:scale-105 opacity-90'
      }`}
    >
      {areaType === 'graveyard' ? (
        <svg
          viewBox="0 0 64 64"
          className="w-full h-full drop-shadow-[0_5px_0_rgba(0,0,0,0.85)]"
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
          className="w-full h-full drop-shadow-[0_5px_0_rgba(0,0,0,0.85)]"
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
          className="w-full h-full drop-shadow-[0_5px_0_rgba(0,0,0,0.85)]"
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
              : 'text-[#d4d8e0]'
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
    </button>
  );
}

function DirectArenaLevelSelector({
  matchSetup,
  onSelectStage,
  onBack,
}: {
  matchSetup: MatchSetupConfig;
  onSelectStage: (areaId: 'clearing_1' | 'pines_2' | 'heart_3', stageNum: number) => void;
  onBack: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(matchSetup.selectedAreaId ?? 'clearing_1');
  const [alertMsg, setAlertMsg] = useState<string | null>(null);

  const levelNodes = WORLD_MAP_NODES;

  const [selectedNodeForStages, setSelectedNodeForStages] = useState<{
    id: 'clearing_1' | 'pines_2' | 'heart_3';
    type: 'graveyard' | 'campfire' | 'city';
    name: string;
    enabled: boolean;
  } | null>(null);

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
  }, [selectedNodeForStages, onBack]);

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
    let time = 0;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      time += 0.02;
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

      for (const node of levelNodes) {
        const isHover = hoveredNode === node.id;
        if (node.type === 'graveyard') {
          drawables.push({
            sortY: node.y,
            draw: () => drawWorldMapGraveyard(ctx, node.x, node.y, time, isHover),
          });
        } else if (node.type === 'city') {
          drawables.push({
            sortY: node.y,
            draw: () => drawWorldMapCity(ctx, node.x, node.y, time, isHover),
          });
        } else {
          drawables.push({
            sortY: node.y,
            draw: () => {
              drawWoodpile(ctx, node.x + 28, node.y - 6, 48);
              // Fuel 32 = Stage 2 fire ('small' / level 2)
              drawCampfire(ctx, node.x, node.y, 32, time, false, isHover ? 0.16 : 0);
            },
          });
        }
      }

      drawables.sort((a, b) => a.sortY - b.sortY);
      for (const item of drawables) {
        item.draw();
      }

      ctx.restore();

      // Obscure entire viewport with pitch-dark dithered mask except 3 small Level-2 light pools
      const lights = levelNodes.map((node) => {
        const sx = (node.x - 480) * 2.0 + 480;
        const sy = (node.y - 270) * 2.0 + 270;
        const isHover = hoveredNode === node.id;
        if (node.type === 'graveyard') {
          return {
            x: sx,
            y: sy - 16,
            radius: isHover ? 174 : 158,
            tint: 'rgba(130, 235, 195, 0.09)',
            glowAlpha: 0.09,
            glowRadius: 78,
          };
        }
        if (node.type === 'city') {
          return {
            x: sx - 10,
            y: sy - 10,
            radius: isHover ? 182 : 166,
            tint: 'rgba(130, 195, 255, 0.11)',
            glowAlpha: 0.11,
            glowRadius: 82,
          };
        }
        return {
          x: sx,
          y: sy - 8,
          radius: isHover ? 178 : 162,
          tint: 'rgba(255, 145, 45, 0.11)',
          glowAlpha: 0.11,
          glowRadius: 80,
        };
      });

      mapScene.lightRenderer.renderMultiLights(ctx, 960, 540, lights, time, 251);

      // Draw crisp area labels & keyboard/hover selector brackets above each level-2 light pool
      ctx.save();
      ctx.textAlign = 'center';
      for (const node of levelNodes) {
        const sx = Math.round((node.x - 480) * 2.0 + 480);
        const sy = Math.round((node.y - 270) * 2.0 + 270);
        const isHover = hoveredNode === node.id;
        const labelY = node.type === 'city' ? sy - 122 : sy - 104;

        ctx.font = '10px "Press Start 2P", monospace';
        ctx.fillStyle = '#07080d';
        ctx.fillText(node.name.toUpperCase(), sx + 2, labelY + 2);
        ctx.fillStyle = !node.enabled
          ? isHover
            ? '#cbd5e1'
            : '#8d96aa'
          : isHover
            ? '#ffffff'
            : '#ffcf70';
        ctx.fillText(node.name.toUpperCase(), sx, labelY);

        if (isHover && !selectedNodeForStages) {
          const pulse = Math.round(Math.sin(time * 5) * 2);
          const bx = sx - 58 - pulse;
          const bw = 116 + pulse * 2;
          const by = sy - 64 - pulse;
          const bh = 128 + pulse * 2;
          ctx.fillStyle = '#ffcf70';
          // Top-left bracket
          ctx.fillRect(bx, by, 14, 3);
          ctx.fillRect(bx, by, 3, 14);
          // Top-right bracket
          ctx.fillRect(bx + bw - 14, by, 14, 3);
          ctx.fillRect(bx + bw - 3, by, 3, 14);
          // Bottom-left bracket
          ctx.fillRect(bx, by + bh - 3, 14, 3);
          ctx.fillRect(bx, by + bh - 14, 3, 14);
          // Bottom-right bracket
          ctx.fillRect(bx + bw - 14, by + bh - 3, 14, 3);
          ctx.fillRect(bx + bw - 3, by + bh - 14, 3, 14);
        }

        if (!node.enabled) {
          ctx.font = '7px "Silkscreen", monospace';
          ctx.fillStyle = '#07080d';
          ctx.fillText('TRANCADO', sx + 1, labelY + 13);
          ctx.fillStyle = '#9aa3b8';
          ctx.fillText('TRANCADO', sx, labelY + 12);
        }
      }
      ctx.restore();

      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [levelNodes, hoveredNode, mapScene, selectedNodeForStages]);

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
      if (dist <= 62) {
        setHoveredNode(node.id);
        setSelectedNodeForStages({ id: node.id, type: node.type, name: node.name, enabled: node.enabled });
        return;
      }
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x: mouseX, y: mouseY } = getCanvasWorldCoords(e.clientX, e.clientY);

    let found: string | null = null;
    for (const node of levelNodes) {
      const dist = Math.hypot(mouseX - node.x, mouseY - node.y);
      if (dist <= 62) {
        found = node.id;
        break;
      }
    }
    if (found) {
      setHoveredNode(found);
    }
  };

  return (
    <div
      data-nav-scope={!selectedNodeForStages ? 'active' : undefined}
      className="absolute inset-0 flex flex-col items-center justify-center bg-[#030508] z-50 overflow-hidden select-none"
    >
      {/* Top-left Back Button */}
      <button
        type="button"
        onClick={onBack}
        className="ui-focusable absolute top-4 left-4 z-40 px-4 py-2.5 bg-[#1c2230] text-[#ded6c3] hover:text-white font-pixel-display text-[11px] border-2 border-[#3a435c] cursor-pointer shadow-lg flex items-center gap-2"
      >
        <span>&larr; VOLTAR</span>
      </button>

      {alertMsg && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 bg-[#232730] border-2 border-[#8d96aa] px-5 py-2 z-[60] font-pixel-ui text-[11px] text-[#e2e8f0] shadow-2xl">
          {alertMsg}
        </div>
      )}

      {/* Inline Floating Stage Icon Grid (Tombstones / Cut Logs / Buildings) */}
      {selectedNodeForStages && (
        <div
          data-nav-scope="active"
          onClick={() => setSelectedNodeForStages(null)}
          className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 z-50 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col items-center gap-5 animate-slide-up"
          >
            <span className="font-pixel-display text-[14px] sm:text-[16px] text-[#ffcf70] drop-shadow-[0_3px_0_#000] tracking-wider uppercase">
              {selectedNodeForStages.name}
            </span>

            <div className="grid grid-cols-3 gap-5 sm:gap-7">
              {Array.from({ length: 6 }, (_, i) => i + 1).map((stageNum) => (
                <StageNodeButton
                  key={stageNum}
                  stageNum={stageNum}
                  areaType={selectedNodeForStages.type}
                  unlocked={selectedNodeForStages.enabled}
                  defaultFocus={stageNum === (matchSetup.selectedStage || 1)}
                  onClick={() => {
                    if (!selectedNodeForStages.enabled) {
                      setAlertMsg(`${selectedNodeForStages.name} está trancado!`);
                      window.setTimeout(() => setAlertMsg(null), 2600);
                      return;
                    }
                    const chosenId = selectedNodeForStages.id;
                    setSelectedNodeForStages(null);
                    onSelectStage(chosenId, stageNum);
                  }}
                />
              ))}
            </div>

            <span className="font-pixel-ui text-[9px] text-[#cbd5e1] drop-shadow-[0_2px_0_#000]">
              {selectedNodeForStages.enabled
                ? 'Escolha um estágio ou pressione ESC para voltar'
                : 'Área bloqueada — pressione ESC para fechar'}
            </span>
          </div>
        </div>
      )}

      <div
        className={`relative aspect-video w-full max-w-full max-h-full flex items-center justify-center ${
          hoveredNode ? 'cursor-pointer' : 'cursor-default'
        }`}
      >
        <canvas
          ref={canvasRef}
          width={960}
          height={540}
          onClick={handleCanvasClick}
          onMouseMove={handleCanvasMouseMove}
          className="w-full h-full object-contain pixel-canvas block"
        />

        {/* Keyboard & Gamepad focusable targets over the 3 world map level nodes */}
        {!selectedNodeForStages &&
          levelNodes.map((node) => {
            const sxPct = (((node.x - 480) * 2.0 + 480) / 960) * 100;
            const syPct = (((node.y - 270) * 2.0 + 270) / 540) * 100;
            const isDefault =
              node.id === (matchSetup.selectedAreaId ?? 'clearing_1');
            return (
              <button
                key={node.id}
                type="button"
                data-default-focus={isDefault ? 'true' : undefined}
                aria-label={node.name}
                style={{
                  left: `${sxPct}%`,
                  top: `${syPct}%`,
                }}
                onFocus={() => setHoveredNode(node.id)}
                onMouseEnter={() => setHoveredNode(node.id)}
                onClick={() => {
                  setHoveredNode(node.id);
                  setSelectedNodeForStages({
                    id: node.id,
                    type: node.type,
                    name: node.name,
                    enabled: node.enabled,
                  });
                }}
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

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [matchSetup, setMatchSetup] = useState<MatchSetupConfig>(() => loadMatchSetup());
  const [setupModalMode, setSetupModalMode] = useState<'solo' | 'coop' | 'custom' | 'level_map' | null>(null);
  const [activeCoopSlot, setActiveCoopSlot] = useState<number>(0);

  const [showSettings, setShowSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'general' | 'video' | 'audio' | 'controls'>('general');
  const [controlsSubTab, setControlsSubTab] = useState<'keyboard' | 'gamepad'>('keyboard');
  const [showSavedArenas, setShowSavedArenas] = useState(false);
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
  const [selectedEditorZombieKind, setSelectedEditorZombieKind] = useState<EnemyKind>('normal');
  const [selectedEditorSpawnKinds, setSelectedEditorSpawnKinds] = useState<EnemyKind[]>([]);
  const [selectedEditorWeaponId, setSelectedEditorWeaponId] = useState<WeaponId>('starter');
  const implementedBuildZombies = useMemo(() => getImplementedBuildZombies(), []);
  const implementedBuildWeapons = useMemo(() => getImplementedBuildWeapons(), []);
  const readyArmoryWeapons = useMemo(() => getReadyArmoryWeapons(), []);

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
  const [stickState, setStickState] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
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
        carriedCharcoal: 0,
        carriedMotoParts: 0,
        pocketEmbers: 0,
        torchActive: false,
        activeWeaponSlot: 2,
        activeWeaponId: 'starter',
        secondaryWeapon: 'starter',
        shootHoldProgress: 0,
        slots: ['axe', 'torch', 'starter', 'starter'],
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
    isEndlessClock: false,
    activeScenario: 'forest',
    activeLightSourceKind: 'campfire',
    editorScenario: 'forest',
    editorLightSourceKind: 'campfire',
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
    graveyardStarsEarned: 0,
    graveyardStarsVisible: false,
    graveyardStarRattleActive: false,
    graveyardStarsDismissProgress: 0,
    graveyardRedLineActive: false,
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

  // Capture keybind rebinding (steals key from previous player/action with warning, without blocking)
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

      const clearedOwners: Array<{ playerIdx: number; label: string }> = [];
      for (let pIdx = 0; pIdx < settings.playerKeys.length; pIdx++) {
        const pKeys = settings.playerKeys[pIdx];
        if (!pKeys) continue;
        for (const f of fields) {
          if (pIdx === listeningKey.playerIndex && f === listeningKey.field) continue;
          if (pKeys[f] === e.code) {
            const labelMeta = KEY_ACTION_LABELS.find((k) => k.field === f);
            clearedOwners.push({ playerIdx: pIdx, label: labelMeta?.label ?? f });
          }
        }
      }

      if (clearedOwners.length > 0) {
        const desc = clearedOwners
          .map((o) => `P${o.playerIdx + 1} (${o.label})`)
          .join(', ');
        setKeyConflictMsg(
          `Aviso: tecla ${formatKeyCode(e.code)} removida de ${desc} — botão ficou sem ação.`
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
      stickPointerIdRef.current = null;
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
    if (showSandboxModal) return 'sandbox';
    if (showSavedArenas) return 'arenas';
    if (showSettings) return 'settings';
    if (setupModalMode) return `setup_${setupModalMode}`;
    if (hud.status === 'PAUSED') return 'paused';
    if (hud.status === 'ROUND_CLEAR') return 'victory';
    if (hud.status === 'GAME_OVER' && hud.showGameOverOverlay) return 'gameover';
    if (hud.status === 'TITLE') return 'title';
    return 'none';
  }, [showSandboxModal, showSavedArenas, showSettings, setupModalMode, hud.status, hud.showGameOverOverlay]);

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
            if (showSandboxModal) setShowSandboxModal(false);
            else if (showSavedArenas) setShowSavedArenas(false);
            else if (showSettings) setShowSettings(false);
            else if (setupModalMode === 'level_map') {
              setSetupModalMode(matchSetup.mode);
            } else if (setupModalMode) {
              setSetupModalMode(null);
            }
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
    showSandboxModal,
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
        if (showSandboxModal) {
          setShowSandboxModal(false);
        } else if (showSavedArenas) {
          setShowSavedArenas(false);
        } else if (showSettings) {
          setListeningKey(null);
          setKeyConflictMsg(null);
          setListeningGamepad(null);
          setGamepadConflictMsg(null);
          setShowSettings(false);
        } else if (setupModalMode === 'level_map') {
          setSetupModalMode(matchSetup.mode);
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
    showSandboxModal,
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

  const updateStickFromPointer = (clientX: number, clientY: number) => {
    const pad = stickRef.current;
    const engine = engineRef.current;
    if (!pad || !engine) return;

    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = Math.max(24, rect.width * 0.34);

    const rawX = clientX - cx;
    const rawY = clientY - cy;
    const dist = Math.hypot(rawX, rawY);
    const clampedDist = Math.min(dist, maxRadius);
    const angle = Math.atan2(rawY, rawX);

    const knobX = dist > 0.001 ? Math.cos(angle) * clampedDist : 0;
    const knobY = dist > 0.001 ? Math.sin(angle) * clampedDist : 0;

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

  const openLevelMap = (mode: 'solo' | 'coop') => {
    setSetupSeedNote(null);
    setMatchSetup((prev) => ({
      ...prev,
      mode,
      seedText: prev.seedText.trim() || generateRandomSeed(),
    }));
    setSetupModalMode('level_map');
  };

  const openMatchSetup = (mode: 'solo' | 'coop' | 'custom') => {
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

  const handlePlayAgainToSelection = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const prevMode = hud.activeMatchMode;
    engine.returnToTitle();
    if (prevMode === 'custom') {
      openMatchSetup('custom');
    } else {
      openLevelMap(matchSetup.mode);
    }
  };

  const handleCycleSlotWeapon = (slot: 1 | 2, delta: -1 | 1) => {
    const armoryList = readyArmoryWeapons.filter((w) => w.id !== 'axe' && w.id !== 'torch');
    if (armoryList.length === 0) return;

    setMatchSetup((prev) => {
      const currentId: WeaponId =
        prev.mode === 'solo'
          ? (slot === 1 ? prev.soloWeapon : prev.soloWeapon2) ?? 'starter'
          : (slot === 1 ? prev.coopWeapons?.[activeCoopSlot] : prev.coopWeapons2?.[activeCoopSlot]) ?? 'starter';
      const curIdx = armoryList.findIndex((w) => w.id === currentId);
      const safeIdx = curIdx >= 0 ? curIdx : 0;
      const nextWeaponId = armoryList[(safeIdx + delta + armoryList.length) % armoryList.length].id;

      if (prev.mode === 'solo') {
        return {
          ...prev,
          ...(slot === 1 ? { soloWeapon: nextWeaponId } : { soloWeapon2: nextWeaponId }),
        };
      }
      if (slot === 1) {
        const base: [WeaponId, WeaponId, WeaponId, WeaponId] = prev.coopWeapons
          ? [...prev.coopWeapons]
          : ['starter', 'starter', 'starter', 'starter'];
        base[activeCoopSlot] = nextWeaponId;
        return { ...prev, coopWeapons: base };
      }
      const base2: [WeaponId, WeaponId, WeaponId, WeaponId] = prev.coopWeapons2
        ? [...prev.coopWeapons2]
        : ['starter', 'starter', 'starter', 'starter'];
      base2[activeCoopSlot] = nextWeaponId;
      return { ...prev, coopWeapons2: base2 };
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

  const handleSelectStageForSetup = (
    areaId: 'clearing_1' | 'pines_2' | 'heart_3',
    stageNum: number
  ) => {
    const engine = engineRef.current;
    const nextSetup: MatchSetupConfig = {
      ...matchSetup,
      selectedAreaId: areaId,
      selectedStage: stageNum,
      seedText: matchSetup.seedText.trim() || generateRandomSeed(),
    };
    setMatchSetup(nextSetup);
    setSetupModalMode(null);
    if (!engine) return;
    if (areaId === 'clearing_1') {
      engine.startGraveyardMatch(nextSetup);
    } else {
      engine.startMatchFromSetup(nextSetup);
    }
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

  useEffect(() => {
    if (!isPlaying) {
      stickPointerIdRef.current = null;
      setStickState({ x: 0, y: 0, active: false });
      setShootHeld(false);
      setActionHeld(false);
      if (engineRef.current) {
        engineRef.current.setVirtualMove(0, 0);
        engineRef.current.setVirtualAction(false);
        engineRef.current.mouseDown = false;
      }
    }
  }, [isPlaying]);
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

            {/* Scenario & Central Light Source Switchers */}
            <div className="bg-[#0e1118] border border-[#262c3d] p-2 flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-pixel-ui text-[8.5px] text-[#ffcf70]">CENÁRIO DA ARENA</span>
                <button
                  type="button"
                  title="Gerar layout base para o cenário selecionado"
                  onClick={() => {
                    const seed = editorSeedInput || generateRandomSeed();
                    setEditorSeedInput(seed);
                    engineRef.current?.generateProceduralEditorMap(seed);
                  }}
                  className="px-1.5 py-0.5 bg-[#1b2b22] border border-[#2b4737] text-[#86d49c] hover:text-white font-pixel-ui text-[7.5px] cursor-pointer"
                >
                  APLICAR BASE
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'forest', label: 'FLORESTA' },
                    { id: 'graveyard', label: 'CEMITÉRIO' },
                    { id: 'city', label: 'CIDADE' },
                  ] as Array<{ id: EditorScenario; label: string }>
                ).map((sc) => {
                  const active = hud.editorScenario === sc.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        engineRef.current?.setEditorScenario(sc.id, false);
                        if (engineRef.current) {
                          setSandboxRules(engineRef.current.getEditorSandboxRules());
                        }
                      }}
                      className={`py-1.5 px-1 font-pixel-ui text-[8px] border cursor-pointer ${
                        active
                          ? sc.id === 'graveyard'
                            ? 'bg-[#2c192b] border-[#d478ff] text-white'
                            : sc.id === 'city'
                              ? 'bg-[#192838] border-[#66b8ff] text-white'
                              : 'bg-[#1a2e21] border-[#86d49c] text-white'
                          : 'bg-[#151923] border-[#2c3345] text-[#858d9e] hover:text-white'
                      }`}
                    >
                      {sc.label}
                    </button>
                  );
                })}
              </div>

              <span className="font-pixel-ui text-[8px] text-[#9fa6b8] mt-0.5">LUZ CENTRAL</span>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { id: 'campfire', label: 'FOGUEIRA' },
                    { id: 'lamp_post', label: 'POSTE' },
                  ] as Array<{ id: LightSourceKind; label: string }>
                ).map((ls) => {
                  const active = hud.editorLightSourceKind === ls.id;
                  return (
                    <button
                      key={ls.id}
                      type="button"
                      onClick={() => {
                        engineRef.current?.setEditorLightSourceKind(ls.id);
                        if (engineRef.current) {
                          setSandboxRules(engineRef.current.getEditorSandboxRules());
                        }
                      }}
                      className={`py-1 px-1 font-pixel-ui text-[8.5px] border cursor-pointer ${
                        active
                          ? 'bg-[#381d14] border-[#ffaa5e] text-[#ffcf70]'
                          : 'bg-[#151923] border-[#2c3345] text-[#858d9e] hover:text-white'
                      }`}
                    >
                      {ls.label}
                    </button>
                  );
                })}
              </div>
            </div>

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

            {(activeEditorTool === 'zombie_spawn' || activeEditorTool === 'grave_spawn') && (
              <div className="bg-[#0e1118] border border-[#3a262c] p-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-pixel-ui text-[8px] text-[#ff9b8e]">
                    {activeEditorTool === 'grave_spawn' ? 'ZUMBIS NA COVA' : 'ZUMBIS NO SPAWN'}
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

            {/* Sandbox & Match Rules Quick Controls */}
            <div className="border-t border-[#262c3d] pt-2 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSandboxModalTab('zombies');
                  setShowSandboxModal(true);
                }}
                className="py-2 px-2 bg-[#361c38] border-2 border-[#a85ce6] text-[#f4dcff] hover:text-white font-pixel-display text-[8.5px] cursor-pointer flex items-center justify-center gap-1.5"
              >
                <PixelGearIcon size={12} />
                <span>HORDAS & SANDBOX</span>
              </button>

              <span className="font-pixel-ui text-[9px] text-[#ffcf70] mt-0.5">
                MODO SANDBOX NO NÍVEL
              </span>

              <label className="flex items-center gap-2 cursor-pointer font-pixel-ui text-[9px] text-[#ded6c3] hover:text-white select-none">
                <input
                  type="checkbox"
                  checked={sandboxRules.endlessSurvival}
                  onChange={(e) =>
                    updateSandboxRules((prev) => ({ ...prev, endlessSurvival: e.target.checked }))
                  }
                  className="w-3.5 h-3.5 accent-[#ff5959] cursor-pointer"
                />
                <span>Sobrevivência infinita</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-pixel-ui text-[9px] text-[#ded6c3] hover:text-white select-none">
                <input
                  type="checkbox"
                  checked={sandboxRules.infiniteFire}
                  onChange={(e) =>
                    updateSandboxRules((prev) => ({ ...prev, infiniteFire: e.target.checked }))
                  }
                  className="w-3.5 h-3.5 accent-[#ffaa5e] cursor-pointer"
                />
                <span>Fogo infinito</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-pixel-ui text-[9px] text-[#ded6c3] hover:text-white select-none">
                <input
                  type="checkbox"
                  checked={sandboxRules.spawnFromGraves}
                  onChange={(e) =>
                    updateSandboxRules((prev) => ({ ...prev, spawnFromGraves: e.target.checked }))
                  }
                  className="w-3.5 h-3.5 accent-[#c084fc] cursor-pointer"
                />
                <span>Todas covas spawnam</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-pixel-ui text-[9px] text-[#ded6c3] hover:text-white select-none">
                <input
                  type="checkbox"
                  checked={sandboxRules.spawnFromEdges}
                  onChange={(e) =>
                    updateSandboxRules((prev) => ({ ...prev, spawnFromEdges: e.target.checked }))
                  }
                  className="w-3.5 h-3.5 accent-[#86d49c] cursor-pointer"
                />
                <span>Spawn pelas bordas</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-pixel-ui text-[9px] text-[#ded6c3] hover:text-white select-none">
                <input
                  type="checkbox"
                  checked={sandboxRules.zombieDrops}
                  onChange={(e) =>
                    updateSandboxRules((prev) => ({ ...prev, zombieDrops: e.target.checked }))
                  }
                  className="w-3.5 h-3.5 accent-[#ffaa5e] cursor-pointer"
                />
                <span>Drop de zumbis</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-pixel-ui text-[9px] text-[#ded6c3] hover:text-white select-none">
                <input
                  type="checkbox"
                  checked={sandboxRules.itemGeneration}
                  onChange={(e) => {
                    const enabled = e.target.checked;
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
                    { key: 'spawnMatches', label: 'Fósforos' },
                    { key: 'spawnCharcoal', label: 'Carvão' },
                    { key: 'spawnHearts', label: 'Corações' },
                  ] as const
                ).map((itemFlag) => (
                  <label
                    key={itemFlag.key}
                    className={`flex items-center gap-2 cursor-pointer font-pixel-ui text-[8.5px] select-none ${
                      sandboxRules.itemGeneration
                        ? 'text-[#b8b2a2] hover:text-white'
                        : 'text-[#6d7487] hover:text-[#9fa6b8]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={sandboxRules[itemFlag.key]}
                      onChange={(e) => {
                        const checked = e.target.checked;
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
                      className="w-3 h-3 accent-[#ffaa5e] cursor-pointer"
                    />
                    <span>{itemFlag.label}</span>
                  </label>
                ))}
              </div>

              <label className="flex items-center gap-2 cursor-pointer font-pixel-ui text-[9px] text-[#ded6c3] hover:text-white select-none pt-1">
                <input
                  type="checkbox"
                  checked={Boolean(sandboxRules.allowSnowstorm)}
                  onChange={(e) =>
                    updateSandboxRules((prev) => ({ ...prev, allowSnowstorm: e.target.checked }))
                  }
                  className="w-3.5 h-3.5 accent-[#7dd3fc] cursor-pointer"
                />
                <span>Chuva de neve (1–2h)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-pixel-ui text-[9px] text-[#ded6c3] hover:text-white select-none">
                <input
                  type="checkbox"
                  checked={Boolean(sandboxRules.allowRedImpala)}
                  onChange={(e) =>
                    updateSandboxRules((prev) => ({ ...prev, allowRedImpala: e.target.checked }))
                  }
                  className="w-3.5 h-3.5 accent-[#ff5247] cursor-pointer"
                />
                <span>Impala Vermelho (carro)</span>
              </label>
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
            {/* Campfire / Statues Fire Level: Icon + Quantity */}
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
                  <div
                    className="ml-1 bg-[#0e1118]/85 border border-[#2a3040] px-1.5 py-0.5 flex items-center justify-center"
                    title={getWeaponDefinition(hud.players[0].activeWeaponId).name}
                  >
                    <WeaponIconPreview weaponId={hud.players[0].activeWeaponId} size={24} />
                  </div>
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
                          <div
                            className="ml-1 bg-[#0e1118]/85 border border-[#2a3040] px-1 py-0.5 flex items-center justify-center"
                            title={getWeaponDefinition(pl.activeWeaponId).name}
                          >
                            <WeaponIconPreview weaponId={pl.activeWeaponId} size={18} />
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
        {hud.status !== 'TITLE' && hud.status !== 'EDITOR' && hud.graveyardStarsVisible && (
          <div
            style={{
              transform: `translateY(-${Math.round(hud.graveyardStarsDismissProgress * 92)}px)`,
              opacity: Math.max(0, 1 - hud.graveyardStarsDismissProgress),
            }}
            className={`pointer-events-none absolute top-4 left-[200px] sm:left-[225px] z-20 flex items-center gap-1 px-2 py-1 border bg-[#0e1118]/85 shadow-[0_3px_0_rgba(0,0,0,0.85)] ${
              hud.graveyardRedLineActive
                ? 'border-[#ff5959] shadow-[0_0_12px_rgba(255,89,89,0.45)]'
                : 'border-[#3a4056]'
            } ${hud.graveyardStarRattleActive ? 'animate-star-rattle' : ''}`}
            aria-label={`Estrelas de sobrevivência: ${hud.graveyardStarsEarned} de 7`}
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

        {/* Top-Right Clock, Optional FPS & Mobile Pause (NO Volume button) */}
        <div className="absolute top-4 right-5 flex items-center gap-3 z-20 pointer-events-auto">
          {settings.showFps && (
            <span className="px-2 py-0.5 bg-[#0e1118]/80 border border-[#2a3040] font-pixel-ui text-[10px] text-[#86d49c]">
              {fpsValue} FPS
            </span>
          )}

          {hud.status !== 'TITLE' && hud.status !== 'EDITOR' && (
            <div
              className={`font-pixel-display text-[15px] sm:text-[18px] tracking-wider drop-shadow-[0_2px_0_rgba(0,0,0,0.95)] ${
                hud.isEndlessClock ? 'text-[#ff4d4d]' : 'text-[#f5efe0]'
              }`}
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
              ref={stickRef}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (stickPointerIdRef.current !== null && stickPointerIdRef.current !== e.pointerId) {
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
                if (stickPointerIdRef.current !== null && stickPointerIdRef.current !== e.pointerId) {
                  return;
                }
                e.stopPropagation();
                releaseStick();
              }}
              onPointerCancel={(e) => {
                if (stickPointerIdRef.current !== null && stickPointerIdRef.current !== e.pointerId) {
                  return;
                }
                e.stopPropagation();
                releaseStick();
              }}
              className={`absolute bottom-5 left-5 w-[138px] h-[138px] rounded-full border-2 flex items-center justify-center touch-none select-none z-20 transition-colors ${
                stickState.active
                  ? 'bg-[#151923]/85 border-[#d9531e]/80 shadow-[0_0_18px_rgba(217,83,30,0.28),0_4px_0_#0b0e14]'
                  : 'bg-[#12161f]/75 border-[#3a4056] shadow-[0_4px_0_#0b0e14]'
              }`}
              aria-label="Analógico de movimento"
            >
              <div className="w-[82px] h-[82px] rounded-full border border-[#2f364b]/80 pointer-events-none relative flex items-center justify-center">
                <span className="absolute top-1.5 w-1.5 h-1.5 rounded-full bg-[#4a536e]/80" />
                <span className="absolute bottom-1.5 w-1.5 h-1.5 rounded-full bg-[#4a536e]/80" />
                <span className="absolute left-1.5 w-1.5 h-1.5 rounded-full bg-[#4a536e]/80" />
                <span className="absolute right-1.5 w-1.5 h-1.5 rounded-full bg-[#4a536e]/80" />
              </div>

              <div
                style={{
                  transform: `translate3d(${stickState.x.toFixed(1)}px, ${stickState.y.toFixed(1)}px, 0)`,
                }}
                className={`absolute w-[54px] h-[54px] rounded-full border-2 pointer-events-none flex items-center justify-center ${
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

            <div className="absolute bottom-6 right-5 flex items-end gap-2.5 z-20">
              {hud.players[0] &&
                (hud.players[0].carriedTrunks > 0 ||
                  hud.players[0].carriedBranches > 0 ||
                  hud.players[0].carriedCharcoal > 0 ||
                  hud.players[0].carriedMotoParts > 0 ||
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
                setSandboxRules(
                  engineRef.current?.getEditorSandboxRules() ?? getDefaultSandboxRules('forest')
                );
              }}
              className="ui-focusable absolute bottom-4 right-4 px-3.5 py-2 bg-[#18261e]/95 text-[#86d49c] hover:text-white hover:border-[#86d49c] font-pixel-ui text-[12px] border-2 border-[#2b4737] cursor-pointer whitespace-nowrap flex items-center gap-2 shadow-[0_3px_0_#0b140f]"
            >
              <PixelGearIcon size={15} />
              <span>Editor</span>
            </button>
          </div>
        )}

        {/* World Map Level Selector */}
        {setupModalMode === 'level_map' && !showSettings && !showSavedArenas && (
          <DirectArenaLevelSelector
            matchSetup={matchSetup}
            onSelectStage={handleSelectStageForSetup}
            onBack={() => setSetupModalMode(matchSetup.mode)}
          />
        )}

        {/* Unified Match Setup Modal (Solo, Co-op & Custom Level) */}
        {setupModalMode && setupModalMode !== 'level_map' && !showSettings && !showSavedArenas && (
          <div
            data-nav-scope="active"
            className="absolute inset-0 flex items-center justify-center bg-[#06080d]/88 px-4 py-3 z-50 overflow-y-auto"
          >
            <div className="bg-[#181c26] px-4 sm:px-5 py-3.5 pixel-box w-full max-w-[540px] max-h-[94vh] overflow-y-auto flex flex-col gap-2.5">
              {/* Top Header with Prominent JOGAR Button */}
              <div className="flex items-center justify-between gap-2 border-b-2 border-[#2a3040] pb-2.5 flex-wrap">
                <h2
                  className={`font-pixel-display text-[13px] sm:text-[14px] ${
                    matchSetup.mode === 'coop' ? 'text-[#6ea8f0]' : 'text-[#ffcf70]'
                  }`}
                >
                  {setupModalMode === 'custom'
                    ? 'JOGAR NÍVEL PERSONALIZADO'
                    : matchSetup.mode === 'coop'
                      ? 'NOVA PARTIDA · CO-OP'
                      : 'NOVA PARTIDA · SOLO'}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSetupModalMode(null)}
                    className="ui-focusable px-3 py-1.5 bg-[#282e3d] border border-[#3c4459] font-pixel-ui text-[10px] text-[#ded6c3] hover:text-white cursor-pointer"
                  >
                    VOLTAR
                  </button>
                  <button
                    type="button"
                    data-default-focus="true"
                    onClick={handleStartFromSetupModal}
                    className="ui-focusable px-4 py-1.5 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[10px] pixel-btn cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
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
                    className={`ui-focusable py-1.5 font-pixel-display text-[10px] border-2 cursor-pointer ${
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
                    className={`ui-focusable py-1.5 font-pixel-display text-[10px] border-2 cursor-pointer ${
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <span className="font-pixel-ui text-[9px] text-[#b8b2a2]">JOGADORES</span>
                    <div className="grid grid-cols-3 gap-1">
                      {([2, 3, 4] as const).map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => handleCoopPlayerCountChange(count)}
                          className={`ui-focusable py-1.5 font-pixel-display text-[10px] border-2 cursor-pointer ${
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
                    <span className="font-pixel-ui text-[9px] text-[#b8b2a2]">FOGO AMIGO</span>
                    <button
                      type="button"
                      onClick={() =>
                        setMatchSetup((prev) => ({ ...prev, friendlyFire: !prev.friendlyFire }))
                      }
                      className={`ui-focusable py-1.5 px-2 font-pixel-ui text-[9px] border-2 cursor-pointer ${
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
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-pixel-ui text-[9px] text-[#ffcf70]">
                    {matchSetup.mode === 'coop'
                      ? `PERSONAGEM · EDITANDO P${activeCoopSlot + 1}`
                      : 'PERSONAGEM'}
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
                            className={`ui-focusable px-2 py-0.5 font-pixel-display text-[9px] border-2 cursor-pointer flex items-center gap-1 ${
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

                <div className="grid grid-cols-4 gap-1.5">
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
                        className={`ui-focusable relative py-2 px-1 border-2 flex flex-col items-center justify-between gap-1 min-h-[118px] transition-all ${
                          soloSelected || isOwnedByActiveCoop
                            ? 'bg-[#202533] border-[#ffcf70] text-white cursor-pointer shadow-[0_0_0_1px_rgba(255,207,112,0.45)]'
                            : isLockedByOtherCoop
                              ? 'bg-[#0f1219] border-[#262b38] text-[#6d7487] opacity-60 grayscale cursor-not-allowed'
                              : isGrayedSolo
                                ? 'bg-[#11141c] border-[#262b38] text-[#7a8194] opacity-50 grayscale hover:opacity-80 hover:grayscale-0 cursor-pointer'
                                : 'bg-[#141822] border-[#32384b] text-[#ded6c3] hover:border-[#6e7ba0] cursor-pointer'
                        }`}
                      >
                        <div className="h-4 flex items-center justify-center w-full">
                          {badgeLabel && (
                            <span
                              className="px-1.5 py-0.5 font-pixel-display text-[8px] leading-none text-[#0b0d12] border border-black"
                              style={{ backgroundColor: char.uiHex }}
                            >
                              {badgeLabel}
                            </span>
                          )}
                        </div>

                        <CharacterPortrait colorId={char.id} />

                        <div className="flex flex-col items-center gap-0.5 w-full">
                          <span
                            className="font-pixel-display text-[8px] truncate max-w-full"
                            style={{
                              color:
                                soloSelected || coopOwnerIdx !== -1 ? char.uiHex : '#9fa6b8',
                            }}
                          >
                            {char.name}
                          </span>
                          <span className="font-pixel-ui text-[7px] text-[#8d94a6] truncate max-w-full">
                            {char.archetype}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Compact 2-Slot Weapon Switcher (< prev / > next) */}
              {(() => {
                const selectedW1: WeaponId =
                  matchSetup.mode === 'coop'
                    ? matchSetup.coopWeapons?.[activeCoopSlot] ?? 'starter'
                    : matchSetup.soloWeapon ?? 'starter';
                const selectedW2: WeaponId =
                  matchSetup.mode === 'coop'
                    ? matchSetup.coopWeapons2?.[activeCoopSlot] ?? 'starter'
                    : matchSetup.soloWeapon2 ?? 'starter';
                const activeCharId =
                  matchSetup.mode === 'coop'
                    ? matchSetup.coopCharacters[activeCoopSlot] ?? matchSetup.soloCharacter
                    : matchSetup.soloCharacter;
                const p1ColorHex = PLAYER_COLORS[activeCharId]?.uiHex ?? '#e0533c';

                const slotCards: Array<{ slot: 1 | 2; weaponId: WeaponId }> = [
                  { slot: 1, weaponId: selectedW1 },
                  { slot: 2, weaponId: selectedW2 },
                ];

                return (
                  <div className="flex flex-col gap-1">
                    <span className="font-pixel-ui text-[9px] text-[#ffcf70]">
                      {matchSetup.mode === 'coop'
                        ? `ARMAS (P${activeCoopSlot + 1})`
                        : 'ARMAS'}
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {slotCards.map(({ slot, weaponId }) => {
                        const def = getWeaponDefinition(weaponId);
                        return (
                          <div
                            key={slot}
                            style={{
                              borderColor: p1ColorHex,
                              outline: `2px solid ${p1ColorHex}`,
                              outlineOffset: '-2px',
                            }}
                            className="bg-[#12151e] border-2 px-1.5 py-1.5 flex items-center gap-1.5"
                          >
                            <span
                              className="w-4 h-4 flex items-center justify-center font-pixel-display text-[8px] text-[#0b0d12] border border-black shrink-0"
                              style={{ backgroundColor: p1ColorHex }}
                            >
                              {slot}
                            </span>

                            <button
                              type="button"
                              onClick={() => handleCycleSlotWeapon(slot, -1)}
                              aria-label={`Arma anterior do slot ${slot}`}
                              className="ui-focusable px-1.5 py-1 bg-[#1b202e] hover:bg-[#2a3247] border border-[#3a435c] text-[#ffcf70] font-pixel-display text-[10px] leading-none cursor-pointer shrink-0"
                            >
                              &lt;
                            </button>

                            <div className="flex items-center gap-1.5 flex-1 min-w-0">
                              <div className="w-7 h-7 bg-[#0a0c12] border border-[#262c3d] flex items-center justify-center shrink-0">
                                <WeaponIconPreview weaponId={weaponId} size={24} />
                              </div>
                              <div className="flex flex-col min-w-0">
                                <span className="font-pixel-ui text-[9px] text-white truncate">
                                  {def.name}
                                </span>
                                <span className="font-pixel-ui text-[7px] text-[#8d94a6] truncate">
                                  {def.damage}D · {def.reloadSeconds.toFixed(1)}s
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleCycleSlotWeapon(slot, 1)}
                              aria-label={`Próxima arma do slot ${slot}`}
                              className="ui-focusable px-1.5 py-1 bg-[#1b202e] hover:bg-[#2a3247] border border-[#3a435c] text-[#ffcf70] font-pixel-display text-[10px] leading-none cursor-pointer shrink-0"
                            >
                              &gt;
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Duration Selector */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="font-pixel-ui text-[9px] text-[#b8b2a2]">DURAÇÃO</span>
                  {setupModalMode === 'custom' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSandboxModalTab('zombies');
                        setShowSandboxModal(true);
                      }}
                      className="px-2 py-0.5 bg-[#361c38] border border-[#a85ce6] text-[#f4dcff] hover:text-white font-pixel-ui text-[8px] cursor-pointer"
                    >
                      HORDAS & SANDBOX
                    </button>
                  )}
                </div>
                {setupModalMode === 'custom' && sandboxRules.endlessSurvival ? (
                  <button
                    type="button"
                    onClick={() =>
                      updateSandboxRules((prev) => ({ ...prev, endlessSurvival: false }))
                    }
                    className="ui-focusable py-1.5 px-2.5 bg-[#38181b] border-2 border-[#ff5959] text-[#ffcf70] font-pixel-ui text-[9px] flex items-center justify-between cursor-pointer"
                  >
                    <span>MODO INFINITO (ATÉ MORRER)</span>
                    <span className="text-[8px] text-[#ded6c3]">TROCAR</span>
                  </button>
                ) : (
                  <div className={`grid ${setupModalMode === 'custom' ? 'grid-cols-6' : 'grid-cols-5'} gap-1`}>
                    {DURATION_OPTIONS.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setMatchSetup((prev) => ({ ...prev, durationMinutes: mins }))}
                        className={`ui-focusable py-1.5 font-pixel-ui text-[9px] border-2 cursor-pointer ${
                          matchSetup.durationMinutes === mins
                            ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                            : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                        }`}
                      >
                        {mins}m
                      </button>
                    ))}
                    {setupModalMode === 'custom' && (
                      <button
                        type="button"
                        title="Modo Infinito (até morrer)"
                        onClick={() =>
                          updateSandboxRules((prev) => ({ ...prev, endlessSurvival: true }))
                        }
                        className="ui-focusable py-1.5 font-pixel-ui text-[9px] border-2 cursor-pointer bg-[#12151e] border-[#32384b] text-[#ff8585] hover:border-[#ff5959] hover:text-white"
                      >
                        ∞
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Seed Input + Paste + Generate */}
              {setupModalMode !== 'custom' && (
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-pixel-ui text-[9px] text-[#b8b2a2]">
                      SEED DO MAPA
                    </span>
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
                      placeholder="Digite ou cole uma seed..."
                      maxLength={24}
                      className="ui-focusable flex-1 min-w-0 px-2.5 py-1.5 bg-[#0e1017] border-2 border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] outline-none focus:border-[#ffcf70]"
                    />
                    <button
                      type="button"
                      onClick={handlePasteSetupSeed}
                      title="Colar seed da área de transferência"
                      className="ui-focusable px-2 py-1.5 bg-[#1c2230] border-2 border-[#3a435c] text-[#ded6c3] hover:text-white font-pixel-ui text-[9px] cursor-pointer flex items-center gap-1 whitespace-nowrap"
                    >
                      <PixelCopyIcon size={11} />
                      <span>COLAR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setMatchSetup((prev) => ({ ...prev, seedText: generateRandomSeed() }))
                      }
                      title="Gerar nova seed aleatória"
                      className="ui-focusable px-2 py-1.5 bg-[#18261e] border-2 border-[#2b4737] text-[#86d49c] hover:text-white font-pixel-ui text-[9px] cursor-pointer flex items-center gap-1 whitespace-nowrap"
                    >
                      <PixelDiceIcon size={11} />
                      <span>GERAR</span>
                    </button>
                  </div>
                </div>
              )}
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
                          <div className="flex items-center gap-1.5">
                            <span className="font-pixel-display text-[11px] text-[#ffcf70] truncate">
                              {pr.name}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 font-pixel-ui text-[7.5px] border shrink-0 ${
                                (pr.layout.scenario ?? pr.layout.sandboxRules?.scenario) === 'graveyard'
                                  ? 'bg-[#2c192b] border-[#a85ce6] text-[#e9c8ff]'
                                  : (pr.layout.scenario ?? pr.layout.sandboxRules?.scenario) === 'city'
                                    ? 'bg-[#192838] border-[#66b8ff] text-[#b8e2ff]'
                                    : 'bg-[#18291f] border-[#2b4737] text-[#86d49c]'
                              }`}
                            >
                              {(pr.layout.scenario ?? pr.layout.sandboxRules?.scenario) === 'graveyard'
                                ? 'CEMITÉRIO'
                                : (pr.layout.scenario ?? pr.layout.sandboxRules?.scenario) === 'city'
                                  ? 'CIDADE NEVADA'
                                  : 'FLORESTA'}
                            </span>
                          </div>
                          <span className="font-pixel-ui text-[9px] text-[#9fa6b8]">
                            {pr.layout.obstacles.length} obstáculos · {pr.layout.items.length} itens ·{' '}
                            {pr.layout.zombieSpawns.length +
                              pr.layout.obstacles.filter((o) => o.kind === 'tombstone' && o.isGraveSpawner)
                                .length}{' '}
                            spawns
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
                              CLIQUE PARA REMAPEAR P{selectedConfigPlayer + 1} (TECLA EM USO REMOVE DO OUTRO JOGADOR)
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
                                      : isUnassigned
                                        ? 'bg-[#332018] border-[#d97706] text-[#ffd480]'
                                        : isDup
                                          ? 'bg-[#3d1616] border-[#ff5252] text-[#ffb0b0]'
                                          : 'bg-[#181c26] border-[#32384b] text-[#ded6c3] hover:border-[#626d8a]'
                                  }`}
                                >
                                  <span className="font-pixel-ui text-[8px] text-[#9fa6b8] truncate max-w-full">
                                    {label}
                                  </span>
                                  <span className="font-pixel-display text-[8px] leading-none truncate max-w-full">
                                    {isListening ? '...' : isUnassigned ? 'SEM TECLA' : formatKeyCode(code)}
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
                    <h2
                      className={`font-pixel-display text-[22px] sm:text-[26px] drop-shadow-[0_3px_0_rgba(0,0,0,0.9)] ${
                        hud.graveyardRedLineActive ? 'text-[#ffd466]' : 'text-[#e05248]'
                      }`}
                    >
                      {hud.graveyardRedLineActive ? 'LINHA VERMELHA · VITORIA!' : 'FIM DE JOGO'}
                    </h2>
                    <p className="font-pixel-ui text-[14px] sm:text-[15px] text-[#ded6c3]">
                      {hud.isEndlessClock
                        ? hud.gameOverReason === 'darkness'
                          ? `A escuridão venceu após ${hud.clockText}`
                          : `Sobreviveu por ${hud.clockText}`
                        : hud.gameOverReason === 'darkness'
                          ? `A escuridão venceu às ${hud.clockText}`
                          : `Caiu às ${hud.clockText}`}
                    </p>
                    {hud.isEndlessClock && hud.graveyardStarsEarned > 0 && (
                      <div className="mt-1 flex items-center gap-1.5 bg-[#12151e] border border-[#3a4056] px-3 py-1.5">
                        {Array.from({ length: 7 }).map((_, idx) => (
                          <PixelStarIcon
                            key={idx}
                            filled={idx < hud.graveyardStarsEarned}
                            size={15}
                            redLine={idx < hud.graveyardStarsEarned && hud.graveyardRedLineActive}
                          />
                        ))}
                        {hud.graveyardRedLineActive && (
                          <span className="ml-1.5 font-pixel-display text-[10px] text-[#7dff7a]">
                            CEMITÉRIO VENCIDO
                          </span>
                        )}
                      </div>
                    )}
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
                  {hud.activeScenario === 'graveyard' ? (
                    <PixelCharcoalIcon size={22} />
                  ) : hud.activeScenario === 'city' ? (
                    <PixelBoneFuelIcon size={22} />
                  ) : (
                    <PixelLogIcon size={22} />
                  )}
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
                  <span
                    className={`font-pixel-display text-[16px] sm:text-[18px] ${
                      hud.isEndlessClock ? 'text-[#ff5959]' : 'text-[#7ce0ff]'
                    }`}
                  >
                    {hud.clockText}
                  </span>
                  <span className="font-pixel-ui text-[10px] text-[#9fa6b8]">
                    {hud.isEndlessClock ? 'SOBREVIVEU' : 'HORÁRIO'}
                  </span>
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
                        {hud.activeScenario === 'graveyard' ? (
                          <PixelCharcoalIcon size={18} />
                        ) : hud.activeScenario === 'city' ? (
                          <PixelBoneFuelIcon size={18} />
                        ) : (
                          <PixelLogIcon size={18} />
                        )}
                        <span className="text-[#f2d08a]">
                          {soloPl.fuelDelivered}{' '}
                          {hud.activeScenario === 'graveyard' || hud.activeScenario === 'city'
                            ? 'fogo'
                            : 'lenha'}
                        </span>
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
                              <span
                                className="inline-flex items-center gap-1.5"
                                title={
                                  hud.activeScenario === 'graveyard' || hud.activeScenario === 'city'
                                    ? 'Fogo alimentado'
                                    : 'Lenha entregue'
                                }
                              >
                                {hud.activeScenario === 'graveyard' ? (
                                  <PixelCharcoalIcon size={18} />
                                ) : hud.activeScenario === 'city' ? (
                                  <PixelBoneFuelIcon size={18} />
                                ) : (
                                  <PixelLogIcon size={18} />
                                )}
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
                  onClick={handlePlayAgainToSelection}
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

        {/* Sandbox & Per-Zombie Horde Configurator Modal */}
        {showSandboxModal && (
          <div
            data-nav-scope="active"
            className="absolute inset-0 flex items-center justify-center bg-[#06080d]/92 px-3 sm:px-5 py-4 z-[60] overflow-y-auto"
          >
            <div className="bg-[#181c26] px-4 sm:px-6 py-4 pixel-box w-full max-w-[740px] max-h-[94vh] flex flex-col gap-3">
              <div className="flex items-center justify-between border-b-2 border-[#2a3040] pb-2.5">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-pixel-display text-[13px] sm:text-[15px] text-[#e9c8ff]">
                    SANDBOX & CONTROLE DE HORDAS
                  </h2>
                  <span className="font-pixel-ui text-[9px] text-[#9fa6b8]">
                    Configure exatamente quais zumbis surgem, em qual horda, quantidade e regras livres
                  </span>
                </div>
                <button
                  type="button"
                  data-default-focus="true"
                  onClick={() => setShowSandboxModal(false)}
                  className="ui-focusable px-3.5 py-1.5 bg-[#2d3852] border-2 border-[#566994] font-pixel-display text-[10px] text-white cursor-pointer"
                >
                  FECHAR
                </button>
              </div>

              {/* Modal Tabs */}
              <div className="grid grid-cols-2 gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSandboxModalTab('zombies')}
                  className={`ui-focusable py-2 font-pixel-display text-[10px] border-2 cursor-pointer ${
                    sandboxModalTab === 'zombies'
                      ? 'bg-[#361c38] border-[#d478ff] text-white'
                      : 'bg-[#12151e] border-[#2e354a] text-[#9fa6b8] hover:text-white'
                  }`}
                >
                  ZUMBIS & HORDAS
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxModalTab('rules')}
                  className={`ui-focusable py-2 font-pixel-display text-[10px] border-2 cursor-pointer ${
                    sandboxModalTab === 'rules'
                      ? 'bg-[#381d14] border-[#ffaa5e] text-white'
                      : 'bg-[#12151e] border-[#2e354a] text-[#9fa6b8] hover:text-white'
                  }`}
                >
                  REGRAS LIVRES & ITENS
                </button>
              </div>

              {sandboxModalTab === 'zombies' && (
                <div className="flex-1 overflow-y-auto flex flex-col gap-3 pr-1">
                  {/* Quick Presets */}
                  <div className="flex items-center justify-between gap-2 flex-wrap bg-[#12151e] border border-[#2a3040] p-2">
                    <span className="font-pixel-ui text-[9px] text-[#ffcf70]">ATALHOS:</span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() =>
                          updateSandboxRules((prev) => ({
                            ...getDefaultSandboxRules(prev.scenario),
                            scenario: prev.scenario,
                            lightSourceKind: prev.lightSourceKind,
                          }))
                        }
                        className="px-2 py-1 bg-[#1c2230] border border-[#3a435c] text-[#ded6c3] hover:text-white font-pixel-ui text-[8.5px] cursor-pointer"
                      >
                        Padrão
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSandboxRules((prev) => {
                            const nextRules = { ...prev.zombieRules };
                            for (const def of ZOMBIE_LIST) {
                              nextRules[def.id] = {
                                ...nextRules[def.id],
                                enabled: true,
                                startHorde: 1,
                              };
                            }
                            return { ...prev, zombieRules: nextRules };
                          })
                        }
                        className="px-2 py-1 bg-[#2c192b] border border-[#a85ce6] text-[#f4dcff] hover:text-white font-pixel-ui text-[8.5px] cursor-pointer"
                      >
                        Todos na Horda 1
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSandboxRules((prev) => {
                            const nextRules = { ...prev.zombieRules };
                            for (const def of ZOMBIE_LIST) {
                              nextRules[def.id] = {
                                enabled: def.id === 'normal',
                                startHorde: def.id === 'normal' ? 1 : null,
                                countPerHorde: def.id === 'normal' ? 6 : 0,
                              };
                            }
                            return { ...prev, zombieRules: nextRules };
                          })
                        }
                        className="px-2 py-1 bg-[#18261e] border border-[#2b4737] text-[#86d49c] hover:text-white font-pixel-ui text-[8.5px] cursor-pointer"
                      >
                        Só Comuns
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSandboxRules((prev) => {
                            const nextRules = { ...prev.zombieRules };
                            for (const def of ZOMBIE_LIST) {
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
                        className="px-2 py-1 bg-[#38181b] border border-[#ff5959] text-[#ffcf70] hover:text-white font-pixel-ui text-[8.5px] cursor-pointer"
                      >
                        Caos Máximo
                      </button>
                    </div>
                  </div>

                  {/* Global Horde Parameters */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="bg-[#12151e] border border-[#2a3040] p-2 flex flex-col gap-1">
                      <span className="font-pixel-ui text-[8.5px] text-[#9fa6b8]">INTERVALO HORDAS</span>
                      <select
                        value={sandboxRules.hordeIntervalSeconds}
                        onChange={(e) =>
                          updateSandboxRules((prev) => ({
                            ...prev,
                            hordeIntervalSeconds: Number(e.target.value),
                          }))
                        }
                        className="bg-[#0a0c12] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] px-2 py-1 outline-none"
                      >
                        {[2, 4, 6, 8, 12, 16].map((sec) => (
                          <option key={sec} value={sec}>
                            {sec} segundos
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="bg-[#12151e] border border-[#2a3040] p-2 flex flex-col gap-1">
                      <span className="font-pixel-ui text-[8.5px] text-[#9fa6b8]">MÁX. SIMULTÂNEOS</span>
                      <select
                        value={sandboxRules.maxConcurrentZombies ?? 'auto'}
                        onChange={(e) =>
                          updateSandboxRules((prev) => ({
                            ...prev,
                            maxConcurrentZombies:
                              e.target.value === 'auto' ? null : Number(e.target.value),
                          }))
                        }
                        className="bg-[#0a0c12] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] px-2 py-1 outline-none"
                      >
                        <option value="auto">Auto (por cenário)</option>
                        {[8, 15, 24, 35, 50, 75].map((cap) => (
                          <option key={cap} value={cap}>
                            Até {cap} zumbis
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="bg-[#12151e] border border-[#2a3040] p-2 flex flex-col gap-1">
                      <span className="font-pixel-ui text-[8.5px] text-[#9fa6b8]">VELOC. ZUMBIS</span>
                      <select
                        value={sandboxRules.zombieSpeedMultiplier}
                        onChange={(e) =>
                          updateSandboxRules((prev) => ({
                            ...prev,
                            zombieSpeedMultiplier: Number(e.target.value),
                          }))
                        }
                        className="bg-[#0a0c12] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] px-2 py-1 outline-none"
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
                    {ZOMBIE_LIST.map((def) => {
                      const zRule = sandboxRules.zombieRules[def.id];
                      return (
                        <div
                          key={def.id}
                          className={`border p-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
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
                              className={`px-2 py-1 font-pixel-display text-[8px] border cursor-pointer shrink-0 ${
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
                              <span className="font-pixel-ui text-[8px] text-[#858d9e]">
                                Padrão: {def.availableFromLabel} · {def.hp ?? '—'}HP
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 flex-wrap">
                            <label className="flex items-center gap-1 font-pixel-ui text-[8.5px] text-[#b8b2a2]">
                              <span>Aparece:</span>
                              <select
                                disabled={!zRule.enabled}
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
                                className="bg-[#0a0c12] border border-[#32384b] text-[#ffcf70] font-pixel-ui text-[9px] px-1.5 py-1 outline-none"
                              >
                                <option value="auto">Auto (Hora)</option>
                                {Array.from({ length: 20 }, (_, i) => i + 1).map((h) => (
                                  <option key={h} value={h}>
                                    Horda {h}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label className="flex items-center gap-1 font-pixel-ui text-[8.5px] text-[#b8b2a2]">
                              <span>Qtd/Horda:</span>
                              <select
                                disabled={!zRule.enabled}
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
                                className="bg-[#0a0c12] border border-[#32384b] text-[#86d49c] font-pixel-ui text-[9px] px-1.5 py-1 outline-none"
                              >
                                <option value="auto">Auto</option>
                                {[0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25].map((cnt) => (
                                  <option key={cnt} value={cnt}>
                                    {cnt}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {sandboxModalTab === 'rules' && (
                <div className="flex-1 overflow-y-auto flex flex-col gap-3 pr-1">
                  {/* Scenario & Light Source */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="bg-[#12151e] border border-[#2a3040] p-2.5 flex flex-col gap-1.5">
                      <span className="font-pixel-ui text-[9px] text-[#ffcf70]">CENÁRIO DA ARENA</span>
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            engineRef.current?.setEditorScenario('forest', false);
                            if (engineRef.current) {
                              setSandboxRules(engineRef.current.getEditorSandboxRules());
                            }
                          }}
                          className={`py-1.5 font-pixel-ui text-[8.5px] border cursor-pointer ${
                            sandboxRules.scenario === 'forest'
                              ? 'bg-[#1a2e21] border-[#86d49c] text-white'
                              : 'bg-[#0e1118] border-[#2c3345] text-[#9fa6b8]'
                          }`}
                        >
                          FLORESTA
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            engineRef.current?.setEditorScenario('graveyard', false);
                            if (engineRef.current) {
                              setSandboxRules(engineRef.current.getEditorSandboxRules());
                            }
                          }}
                          className={`py-1.5 font-pixel-ui text-[8.5px] border cursor-pointer ${
                            sandboxRules.scenario === 'graveyard'
                              ? 'bg-[#2c192b] border-[#d478ff] text-white'
                              : 'bg-[#0e1118] border-[#2c3345] text-[#9fa6b8]'
                          }`}
                        >
                          CEMITÉRIO
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            engineRef.current?.setEditorScenario('city', false);
                            if (engineRef.current) {
                              setSandboxRules(engineRef.current.getEditorSandboxRules());
                            }
                          }}
                          className={`py-1.5 font-pixel-ui text-[8.5px] border cursor-pointer ${
                            sandboxRules.scenario === 'city'
                              ? 'bg-[#192838] border-[#66b8ff] text-white'
                              : 'bg-[#0e1118] border-[#2c3345] text-[#9fa6b8]'
                          }`}
                        >
                          CIDADE NEVADA
                        </button>
                      </div>
                    </div>

                    <div className="bg-[#12151e] border border-[#2a3040] p-2.5 flex flex-col gap-1.5">
                      <span className="font-pixel-ui text-[9px] text-[#ffcf70]">LUZ CENTRAL</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            engineRef.current?.setEditorLightSourceKind('campfire');
                            if (engineRef.current) {
                              setSandboxRules(engineRef.current.getEditorSandboxRules());
                            }
                          }}
                          className={`py-1.5 font-pixel-ui text-[9px] border cursor-pointer ${
                            sandboxRules.lightSourceKind === 'campfire'
                              ? 'bg-[#381d14] border-[#ffaa5e] text-white'
                              : 'bg-[#0e1118] border-[#2c3345] text-[#9fa6b8]'
                          }`}
                        >
                          FOGUEIRA
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            engineRef.current?.setEditorLightSourceKind('lamp_post');
                            if (engineRef.current) {
                              setSandboxRules(engineRef.current.getEditorSandboxRules());
                            }
                          }}
                          className={`py-1.5 font-pixel-ui text-[9px] border cursor-pointer ${
                            sandboxRules.lightSourceKind === 'lamp_post'
                              ? 'bg-[#381d14] border-[#ffaa5e] text-white'
                              : 'bg-[#0e1118] border-[#2c3345] text-[#9fa6b8]'
                          }`}
                        >
                          POSTE
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Player Tuning */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="bg-[#12151e] border border-[#2a3040] p-2.5 flex flex-col gap-1">
                      <span className="font-pixel-ui text-[9px] text-[#9fa6b8]">VIDA INICIAL JOGADOR</span>
                      <select
                        value={sandboxRules.playerMaxHp}
                        onChange={(e) =>
                          updateSandboxRules((prev) => ({
                            ...prev,
                            playerMaxHp: Number(e.target.value),
                          }))
                        }
                        className="bg-[#0a0c12] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] px-2 py-1 outline-none"
                      >
                        {[1, 2, 3, 5, 7, 10].map((hp) => (
                          <option key={hp} value={hp}>
                            {hp} {hp === 1 ? 'Coração' : 'Corações'}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="bg-[#12151e] border border-[#2a3040] p-2.5 flex flex-col gap-1">
                      <span className="font-pixel-ui text-[9px] text-[#9fa6b8]">VELOCIDADE JOGADOR</span>
                      <select
                        value={sandboxRules.playerSpeedMultiplier}
                        onChange={(e) =>
                          updateSandboxRules((prev) => ({
                            ...prev,
                            playerSpeedMultiplier: Number(e.target.value),
                          }))
                        }
                        className="bg-[#0a0c12] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] px-2 py-1 outline-none"
                      >
                        {[0.7, 0.85, 1.0, 1.25, 1.5, 1.8].map((mult) => (
                          <option key={mult} value={mult}>
                            {mult}x
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Boolean Sandbox Mechanics */}
                  <div className="bg-[#12151e] border border-[#2a3040] p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(
                      [
                        {
                          key: 'endlessSurvival',
                          label: 'Sobrevivência Infinita (relógio vermelho até morrer)',
                        },
                        { key: 'infiniteFire', label: 'Fogo Infinito (não consome lenha)' },
                        { key: 'noDarknessDefeat', label: 'Sem derrota por escuridão' },
                        {
                          key: 'spawnFromGraves',
                          label: 'Todas as covas spawnam zumbis (1s tremor)',
                        },
                        { key: 'spawnFromEdges', label: 'Zumbis também nascem nas bordas' },
                        { key: 'zombieDrops', label: 'Drop de zumbis habilitado' },
                      ] as const
                    ).map((flag) => (
                      <label
                        key={flag.key}
                        className="flex items-center gap-2 cursor-pointer font-pixel-ui text-[9px] text-[#ded6c3] hover:text-white select-none"
                      >
                        <input
                          type="checkbox"
                          checked={sandboxRules[flag.key]}
                          onChange={(e) =>
                            updateSandboxRules((prev) => ({
                              ...prev,
                              [flag.key]: e.target.checked,
                            }))
                          }
                          className="w-3.5 h-3.5 accent-[#ffaa5e] cursor-pointer shrink-0"
                        />
                        <span>{flag.label}</span>
                      </label>
                    ))}
                  </div>

                  {/* Item Generation Checkboxes */}
                  <div className="bg-[#12151e] border border-[#2a3040] p-2.5 flex flex-col gap-2">
                    <label className="flex items-center gap-2 cursor-pointer font-pixel-ui text-[9.5px] text-[#86d49c] select-none">
                      <input
                        type="checkbox"
                        checked={sandboxRules.itemGeneration}
                        onChange={(e) => {
                          const enabled = e.target.checked;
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
                        className="w-3.5 h-3.5 accent-[#86d49c] cursor-pointer"
                      />
                      <span>GERAÇÃO AUTOMÁTICA DE ITENS E DROPS</span>
                    </label>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(
                        [
                          { key: 'spawnBranches', label: 'Galhos' },
                          { key: 'spawnTrunks', label: 'Troncos' },
                          { key: 'spawnEmbers', label: 'Brasas' },
                          { key: 'spawnZombieRemnants', label: 'Restos Zumbi' },
                          { key: 'spawnTreeDrops', label: 'Drop Árvores' },
                          { key: 'spawnMatches', label: 'Fósforos' },
                          { key: 'spawnCharcoal', label: 'Carvão' },
                          { key: 'spawnHearts', label: 'Corações' },
                        ] as const
                      ).map((itemFlag) => (
                        <label
                          key={itemFlag.key}
                          className="flex items-center gap-1.5 cursor-pointer font-pixel-ui text-[8.5px] text-[#cfc8b8] hover:text-white select-none"
                        >
                          <input
                            type="checkbox"
                            checked={sandboxRules[itemFlag.key]}
                            onChange={(e) => {
                              const checked = e.target.checked;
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
                            className="w-3 h-3 accent-[#ffaa5e] cursor-pointer"
                          />
                          <span>{itemFlag.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
