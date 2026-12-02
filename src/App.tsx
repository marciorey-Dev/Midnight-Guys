import { useEffect, useRef, useState } from 'react';
import { ARENA_HEIGHT, ARENA_WIDTH, GameEngine } from './game/engine';
import {
  ACHIEVEMENT_BY_ID,
  ACHIEVEMENTS_LIST,
  DURATION_OPTIONS,
  formatKeyCode,
  getDefaultSettings,
  loadSettings,
  MAX_ACTIVE_MODIFIERS,
  MODIFIER_BY_ID,
  MODIFIERS_LIST,
  PLAYER_COLOR_LIST,
  PLAYER_COLORS,
  saveSettings,
  TALENT_BY_ID,
  TALENT_CHOICES,
} from './game/settings';
import {
  clearRecentRuns,
  deleteArenaPreset,
  loadArenaPresets,
  loadMetaProgression,
  loadRecentRuns,
  saveArenaPreset,
} from './game/storage';
import {
  AimMode,
  ArenaPreset,
  EditorTool,
  GameSettings,
  HudSnapshot,
  MetaProgression,
  ModifierId,
  PlayerColorId,
  PlayerKeybinds,
  RecentRunRecord,
  TalentChoice,
} from './game/types';

function PixelHeart({ filled, small = false }: { filled: boolean; small?: boolean }) {
  return (
    <svg
      width={small ? 13 : 18}
      height={small ? 12 : 16}
      viewBox="0 0 9 8"
      className="shrink-0 drop-shadow-[0_2px_0_rgba(0,0,0,0.85)]"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path
        d="M1 0h2v1h1v1h1V1h1V0h2v1h1v3H8v1H7v1H6v1H5v1H4V7H3V6H2V5H1V4H0V1h1V0z"
        fill={filled ? '#1a0a0c' : '#12151e'}
      />
      {filled ? (
        <>
          <path
            d="M1 1h2v1h1v1h1V2h1V1h2v3H7v1H6v1H5v1H4V6H3V5H2V4H1V1z"
            fill="#d9383a"
          />
          <rect x="2" y="2" width="1" height="1" fill="#ff9494" />
        </>
      ) : (
        <path
          d="M1 1h2v1h1v1h1V2h1V1h2v3H7v1H6v1H5v1H4V6H3V5H2V4H1V1z"
          fill="#2a3040"
        />
      )}
    </svg>
  );
}

function PixelFlame({ level }: { level: number }) {
  const hot = level >= 4;
  const low = level <= 2;
  return (
    <svg
      width="16"
      height="18"
      viewBox="0 0 8 9"
      className="shrink-0 drop-shadow-[0_2px_0_rgba(0,0,0,0.85)]"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path
        d="M4 0h1v2h1v1h1v2h1v2H7v1H6v1H2V8H1V7H0V5h1V3h1V2h1V1h1V0z"
        fill={low ? '#a63317' : '#e05319'}
      />
      <path
        d="M3 3h2v1h1v3H5v1H3V7H2V4h1V3z"
        fill={low ? '#e06c24' : '#ffa726'}
      />
      {!low && <rect x="3" y="5" width="2" height="2" fill={hot ? '#fff7ad' : '#ffe066'} />}
    </svg>
  );
}

function PixelLogIcon() {
  return (
    <svg
      width="14"
      height="12"
      viewBox="0 0 7 6"
      className="shrink-0 drop-shadow-[0_2px_0_rgba(0,0,0,0.85)]"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="0" y="1" width="7" height="4" fill="#4a2813" />
      <rect x="0" y="1" width="5" height="2" fill="#8c532b" />
      <rect x="5" y="1" width="2" height="3" fill="#e0b379" />
    </svg>
  );
}

function PixelSoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 8 8"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path d="M1 3h2l2-2v6L3 5H1V3z" fill="currentColor" />
      {muted ? (
        <path d="M6 2h1v1H6V2zm1 1h1v2H7V3zm-1 2h1v1H6V5zm0-1h1v1H6V4z" fill="#e05347" />
      ) : (
        <>
          <rect x="6" y="3" width="1" height="2" fill="currentColor" />
          <rect x="7" y="2" width="1" height="4" fill="currentColor" />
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

const KEY_ACTION_LABELS: Array<{ field: keyof PlayerKeybinds; label: string }> = [
  { field: 'up', label: 'Cima' },
  { field: 'down', label: 'Baixo' },
  { field: 'left', label: 'Esq' },
  { field: 'right', label: 'Dir' },
  { field: 'shoot', label: 'Atirar' },
  { field: 'action', label: 'Ação' },
  { field: 'useEmber', label: 'Brasa' },
  { field: 'useTorch', label: 'Tocha' },
  { field: 'dropItem', label: 'Soltar' },
];

const EDITOR_TOOLS: Array<{ tool: EditorTool; label: string; icon: string }> = [
  { tool: 'select', label: 'Selecionar / Mover / Apagar', icon: '🖐️' },
  { tool: 'campfire', label: 'Fogueira', icon: '🔥' },
  { tool: 'woodpile', label: 'Pilha de Lenha', icon: '🪵' },
  { tool: 'player', label: 'Player Start', icon: '🧑' },
  { tool: 'zombie_spawn', label: 'Spawn Zumbi', icon: '🧟' },
  { tool: 'gnawer', label: 'Roedor de Lenha', icon: '🐀' },
  { tool: 'pine', label: 'Árvore (Pinheiro)', icon: '🌲' },
  { tool: 'rock', label: 'Rocha', icon: '🪨' },
  { tool: 'stump', label: 'Toco', icon: '🪵' },
  { tool: 'bush', label: 'Arbusto', icon: '🌿' },
  { tool: 'branch', label: 'Galho (+8)', icon: '🌱' },
  { tool: 'trunk', label: 'Tronco (+30)', icon: '🪵' },
  { tool: 'ember', label: 'Brasa Rara (+15)', icon: '✨' },
  { tool: 'torch', label: 'Tocha Portátil', icon: '🔦' },
];

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const dpadRef = useRef<HTMLDivElement | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [showSettings, setShowSettings] = useState(false);
  const [showPlayModal, setShowPlayModal] = useState(false);
  const [showCoopModal, setShowCoopModal] = useState(false);
  const [showMetaModal, setShowMetaModal] = useState(false);
  const [showHistoryScreen, setShowHistoryScreen] = useState(false);
  const [historyTab, setHistoryTab] = useState<'runs' | 'presets'>('presets');
  const [presets, setPresets] = useState<ArenaPreset[]>(() => loadArenaPresets());
  const [recentRuns, setRecentRuns] = useState<RecentRunRecord[]>(() => loadRecentRuns());
  const [metaProgression, setMetaProgression] = useState<MetaProgression>(() => loadMetaProgression());
  const [presetNameInput, setPresetNameInput] = useState('');
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [presetNotice, setPresetNotice] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [selectedConfigPlayer, setSelectedConfigPlayer] = useState(0);
  const [activeEditorTool, setActiveEditorTool] = useState<EditorTool>('select');

  const [listeningKey, setListeningKey] = useState<{
    playerIndex: number;
    field: keyof PlayerKeybinds;
  } | null>(null);

  const [isMobile, setIsMobile] = useState<boolean>(() => detectMobileDevice());
  const [activeDir, setActiveDir] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [shootHeld, setShootHeld] = useState(false);
  const [actionHeld, setActionHeld] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>({
    status: 'TITLE',
    players: [
      {
        id: 1,
        colorId: 'red',
        activeTalent: null,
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
        pocketTorches: 1,
        torchActive: false,
        torchSeconds: 0,
      },
    ],
    fireFuel: 100,
    fireStageId: 'large',
    fireStageLabel: 'FOGO GRANDE',
    blueFlameSeconds: 0,
    darknessSecondsLeft: null,
    hasWoodpile: true,
    woodpileFuel: 16,
    gameOverReason: null,
    clockText: '21:00',
    nightPhase: 'dusk',
    completedHordes: 0,
    waveBreakActive: false,
    talentsEnabled: true,
    friendlyFire: false,
    activeModifiers: [],
    activeArenaName: null,
    kills: 0,
    itemsCollected: 0,
    muted: false,
    totalAshes: loadMetaProgression().totalAshes,
    lastMatchSummary: null,
  });

  useEffect(() => {
    saveSettings(settings);
    engineRef.current?.applySettings(settings);
  }, [settings]);

  useEffect(() => {
    if (hud.status === 'ROUND_CLEAR' || hud.status === 'GAME_OVER') {
      setRecentRuns(loadRecentRuns());
      setMetaProgression(loadMetaProgression());
    }
  }, [hud.status]);

  useEffect(() => {
    if (!listeningKey) return;

    const handleCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.code === 'Escape') {
        setListeningKey(null);
        return;
      }

      setSettings((prev) => {
        const nextPlayers = prev.players.map((p, idx) =>
          idx === listeningKey.playerIndex
            ? {
                ...p,
                keys: {
                  ...p.keys,
                  [listeningKey.field]: e.code,
                },
              }
            : p
        );
        return { ...prev, players: nextPlayers };
      });
      setListeningKey(null);
    };

    window.addEventListener('keydown', handleCapture, { capture: true });
    return () => window.removeEventListener('keydown', handleCapture, { capture: true });
  }, [listeningKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(ARENA_WIDTH, ARENA_HEIGHT, loadSettings(), setHud);
    engine.isTouchMode = detectMobileDevice();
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
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      engine.setKey(e.code, true);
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
    let rafId = 0;

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      engine.update(dt);
      engine.render(ctx);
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
    if (engine.getStatus() === 'EDITOR') {
      engine.dragEditorEntity(x, y);
    }
  };

  const handleCanvasMouseDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine || engine.getStatus() !== 'EDITOR') return;
    const { x, y } = getCanvasCoords(e.clientX, e.clientY);

    if (e.button === 2) {
      // Right click: erase entity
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

  const handlePlayerCountChange = (count: 1 | 2 | 3 | 4) => {
    setSettings((prev) => ({
      ...prev,
      playerCount: count,
      aimMode: count > 1 ? 'nearest' : prev.aimMode,
    }));
    if (selectedConfigPlayer >= count) {
      setSelectedConfigPlayer(0);
    }
  };

  const handleAimModeChange = (mode: AimMode) => {
    setSettings((prev) => ({
      ...prev,
      aimMode: mode,
    }));
  };

  const handleDurationChange = (minutes: number) => {
    setSettings((prev) => ({
      ...prev,
      durationMinutes: minutes,
    }));
  };

  const handlePlayerColorChange = (playerIndex: number, colorId: PlayerColorId) => {
    setSettings((prev) => ({
      ...prev,
      players: prev.players.map((p, idx) =>
        idx === playerIndex ? { ...p, colorId } : p
      ),
    }));
  };

  const handlePlayerTalentChange = (playerIndex: number, talent: TalentChoice) => {
    setSettings((prev) => ({
      ...prev,
      players: prev.players.map((p, idx) =>
        idx === playerIndex ? { ...p, talent } : p
      ),
    }));
  };

  const handleToggleModifier = (id: ModifierId) => {
    setSettings((prev) => {
      const exists = prev.selectedModifiers.includes(id);
      if (exists) {
        return {
          ...prev,
          selectedModifiers: prev.selectedModifiers.filter((m) => m !== id),
        };
      }
      if (prev.selectedModifiers.length >= MAX_ACTIVE_MODIFIERS) {
        return prev;
      }
      return {
        ...prev,
        selectedModifiers: [...prev.selectedModifiers, id],
      };
    });
  };

  const handleResetDefaults = () => {
    setListeningKey(null);
    setSelectedConfigPlayer(0);
    setSettings(getDefaultSettings());
  };

  const handleSavePreset = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const check = engine.canStartCustomGame();
    if (!check.valid) {
      setEditorError(check.error || 'Nível inválido.');
      return;
    }
    setEditorError(null);
    const layout = engine.exportPresetLayout();
    const updated = saveArenaPreset(
      presetNameInput || `Arena ${presets.length + 1}`,
      layout,
      editingPresetId ?? undefined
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
    setPresetNotice('Preset salvo no dispositivo!');
    window.setTimeout(() => setPresetNotice(null), 2200);
  };

  const handleLoadPresetInEditor = (preset: ArenaPreset) => {
    engineRef.current?.enterEditorMode(preset);
    setEditingPresetId(preset.id);
    setPresetNameInput(preset.name);
    setShowHistoryScreen(false);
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
    setShowHistoryScreen(false);
    engineRef.current?.startPresetMatch(preset);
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
    setShowPlayModal(true);
  };

  const isPlaying = hud.status === 'PLAYING';
  const isEditor = hud.status === 'EDITOR';
  const isCoop = hud.players.length > 1;
  const activePlayerConfig = settings.players[selectedConfigPlayer] ?? settings.players[0];

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#05070a] touch-none select-none flex">
      {/* Level Editor Left Sidebar */}
      {isEditor && (
        <aside className="w-[210px] sm:w-[230px] bg-[#12151e] border-r-2 border-[#262c3d] flex flex-col z-20 shrink-0 overflow-y-auto">
          <div className="p-3 border-b border-[#262c3d] flex items-center justify-between">
            <span className="font-pixel-display text-[10px] text-[#ffcf70]">CONSTRUTOR</span>
            <button
              type="button"
              onClick={() => engineRef.current?.returnToTitle()}
              className="font-pixel-ui text-[9px] text-[#9fa6b8] hover:text-white cursor-pointer"
            >
              SAIR
            </button>
          </div>

          <div className="p-2 flex flex-col gap-1.5 flex-1">
            <button
              type="button"
              onClick={() => {
                setRecentRuns(loadRecentRuns());
                setPresets(loadArenaPresets());
                setShowHistoryScreen(true);
              }}
              className="py-2 bg-[#202638] border-2 border-[#4e5f8a] text-[#ffcf70] hover:text-white font-pixel-ui text-[10px] cursor-pointer whitespace-nowrap mb-1"
            >
              📂 ARENAS & RUNS ({presets.length + recentRuns.length})
            </button>

            <span className="font-pixel-ui text-[9px] text-[#858d9e] px-1">FERRAMENTAS</span>
            {EDITOR_TOOLS.map((t) => (
              <button
                key={t.tool}
                type="button"
                onClick={() => setActiveEditorTool(t.tool)}
                className={`flex items-center gap-2 px-2.5 py-2 border-2 font-pixel-ui text-[10px] cursor-pointer whitespace-nowrap ${
                  activeEditorTool === t.tool
                    ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                    : 'bg-[#181c26] border-[#2c3345] text-[#b8b2a2] hover:text-white'
                }`}
              >
                <span>{t.icon}</span>
                <span className="truncate">{t.label}</span>
              </button>
            ))}

            <p className="font-pixel-ui text-[9px] text-[#858d9e] px-1 mt-1">
              Esquerdo: arrasta/coloca<br/>Direito: apaga
            </p>

            <div className="my-2 border-t border-[#262c3d]" />

            <button
              type="button"
              onClick={() => {
                setEditingPresetId(null);
                engineRef.current?.generateProceduralEditorMap();
              }}
              className="py-2 bg-[#18261e] border-2 border-[#2b4737] text-[#86d49c] hover:text-white font-pixel-ui text-[10px] cursor-pointer whitespace-nowrap"
            >
              🔄 GERAR PROCEDURAL
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingPresetId(null);
                engineRef.current?.loadDefaultEditorMap();
              }}
              className="py-2 bg-[#202636] border-2 border-[#3c4459] text-[#d6d0c0] hover:text-white font-pixel-ui text-[10px] cursor-pointer whitespace-nowrap"
            >
              MAPA PADRÃO
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingPresetId(null);
                engineRef.current?.clearEditorMap();
              }}
              className="py-2 bg-[#26181c] border-2 border-[#572e35] text-[#f08585] hover:text-white font-pixel-ui text-[10px] cursor-pointer whitespace-nowrap"
            >
              LIMPAR TUDO
            </button>

            <div className="my-2 border-t border-[#262c3d]" />

            <span className="font-pixel-ui text-[9px] text-[#ffcf70] px-1">PRESETS NO DISPOSITIVO</span>
            <input
              type="text"
              value={presetNameInput}
              onChange={(e) => setPresetNameInput(e.target.value)}
              placeholder="Nome da arena..."
              maxLength={28}
              className="px-2 py-1.5 bg-[#0e1017] border border-[#32384b] text-[#f5efe0] font-pixel-ui text-[10px] outline-none focus:border-[#ffcf70]"
            />
            <button
              type="button"
              onClick={handleSavePreset}
              className="py-2 bg-[#2d3852] border-2 border-[#566994] text-[#fff8e7] hover:bg-[#3a4869] font-pixel-ui text-[10px] cursor-pointer whitespace-nowrap"
            >
              💾 {editingPresetId ? 'ATUALIZAR PRESET' : 'SALVAR PRESET'}
            </button>
            {presetNotice && (
              <span className="font-pixel-ui text-[9px] text-[#86d49c] px-1">{presetNotice}</span>
            )}
            {presets.length > 0 && (
              <div className="flex flex-col gap-1 mt-1 max-h-[150px] overflow-y-auto">
                {presets.slice(0, 6).map((pr) => (
                  <div
                    key={pr.id}
                    className={`flex items-center justify-between gap-1 px-2 py-1 border ${
                      editingPresetId === pr.id
                        ? 'bg-[#262c3d] border-[#ffcf70]'
                        : 'bg-[#181c26] border-[#2c3345]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleLoadPresetInEditor(pr)}
                      className="flex-1 text-left font-pixel-ui text-[9px] text-[#ded6c3] hover:text-white truncate cursor-pointer"
                      title={pr.name}
                    >
                      {pr.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePreset(pr.id)}
                      className="font-pixel-ui text-[9px] text-[#e06c6c] hover:text-[#ff9c9c] cursor-pointer px-1"
                      aria-label={`Excluir ${pr.name}`}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Center Top Play Button in Editor Mode */}
      {isEditor && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={handlePlayLevelClick}
            className="px-6 py-2.5 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[12px] pixel-btn cursor-pointer whitespace-nowrap shadow-lg"
          >
            ▶ JOGAR NÍVEL
          </button>
          {editorError && (
            <span className="font-pixel-ui text-[10px] text-[#ff6b6b] bg-[#12151e]/90 px-2.5 py-1 border border-[#ff6b6b] rounded">
              {editorError}
            </span>
          )}
        </div>
      )}

      {/* Canvas Area */}
      <div className="relative flex-1 h-full overflow-hidden flex items-center justify-center bg-[#030406]">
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
          onPointerMove={(e) => {
            updatePointerPos(e.clientX, e.clientY);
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
            }
          }}
          onMouseLeave={() => {
            handleCanvasMouseUp();
            if (!isMobile && engineRef.current) {
              engineRef.current.mouseDown = false;
              engineRef.current.rightMouseDown = false;
            }
          }}
          onContextMenu={(e) => e.preventDefault()}
          className={`pixel-canvas block w-full h-full object-contain touch-none ${
            isPlaying &&
            !isMobile &&
            settings.aimMode === 'mouse' &&
            !isCoop &&
            !hud.activeModifiers.includes('melee_only')
              ? 'cursor-none'
              : isEditor
                ? 'cursor-crosshair'
                : 'cursor-default'
          }`}
        />

        {/* Minimalist Top-Left HUD */}
        {hud.status !== 'TITLE' && hud.status !== 'EDITOR' && (
          <div className="pointer-events-none absolute top-4 left-5 flex flex-col gap-2">
            {!isCoop && hud.players[0] && (
              <div className="flex items-center gap-1.5" aria-label={`Vida ${hud.players[0].hp} de ${hud.players[0].maxHp}`}>
                {Array.from({ length: hud.players[0].maxHp }).map((_, i) => (
                  <PixelHeart key={i} filled={i < hud.players[0].hp} />
                ))}
              </div>
            )}

            {isCoop && (
              <div className="flex flex-col gap-1">
                {hud.players.map((pl) => {
                  const theme = PLAYER_COLORS[pl.colorId] ?? PLAYER_COLORS.red;
                  const talentMeta = hud.talentsEnabled && pl.activeTalent ? TALENT_BY_ID[pl.activeTalent] : null;
                  return (
                    <div
                      key={pl.id}
                      className={`flex items-center gap-1.5 ${pl.alive ? '' : 'opacity-55'}`}
                    >
                      <span
                        className="font-pixel-display text-[9px] leading-none drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]"
                        style={{ color: theme.uiHex }}
                      >
                        J{pl.id}
                      </span>
                      {talentMeta && (
                        <span className="font-pixel-ui text-[8px] leading-none text-[#d6d0c0]" title={talentMeta.label}>
                          {talentMeta.icon}
                        </span>
                      )}
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: pl.maxHp }).map((_, i) => (
                          <PixelHeart key={i} filled={i < pl.hp} small />
                        ))}
                      </div>
                      <span className="font-pixel-ui text-[9px] leading-none text-[#c4d0e6] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                        {pl.score}p
                      </span>
                      {pl.stunned && pl.alive && (
                        <span className="font-pixel-ui text-[9px] leading-none text-[#fff275] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                          TONTO
                        </span>
                      )}
                      {pl.downed && !pl.eliminated && (
                        <span className="font-pixel-ui text-[9px] leading-none text-[#ff6655] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                          CAÍDO
                        </span>
                      )}
                      {pl.eliminated && (
                        <span className="font-pixel-ui text-[9px] leading-none text-[#8b919e] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                          ELIM
                        </span>
                      )}
                      {pl.alive && pl.carriedBranches > 0 && (
                        <span className="font-pixel-ui text-[10px] leading-none text-[#f2d08a] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)] ml-1">
                          {pl.carriedBranches}/3
                        </span>
                      )}
                      {pl.alive && pl.carriedTrunks > 0 && (
                        <span className="font-pixel-ui text-[9px] leading-none text-[#e8bd82] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                          {pl.carriedTrunks > 1 ? `TRONCOS ${pl.carriedTrunks}/2` : 'TRONCO'}
                        </span>
                      )}
                      {pl.alive && pl.carryingPlayerId !== null && (
                        <span className="font-pixel-ui text-[9px] leading-none text-[#ffd480] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                          CARREG. J{pl.carryingPlayerId}
                        </span>
                      )}
                      {pl.alive && pl.pocketEmbers > 0 && (
                        <span className="font-pixel-ui text-[9px] leading-none text-[#ffae42] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                          ✨{pl.pocketEmbers}
                        </span>
                      )}
                      {pl.alive && (pl.torchActive || pl.pocketTorches > 0) && (
                        <span className="font-pixel-ui text-[9px] leading-none text-[#ffcf70] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                          {pl.torchActive ? `🔦${pl.torchSeconds}s` : `🔦×${pl.pocketTorches}`}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Fuel 0..100 + Stage (+ optional Woodpile & Darkness timer) */}
            <div className="flex items-center gap-2.5 mt-0.5">
              <div className="flex items-center gap-1.5" aria-label={`Fogueira ${hud.fireFuel} de 100`}>
                <PixelFlame level={hud.fireFuel <= 0 ? 0 : Math.ceil((hud.fireFuel / 100) * 6)} />
                <div className="flex flex-col gap-0.5">
                  <div className="w-[74px] h-2.5 bg-[#12151f] border border-[#32384b] p-[1px] shadow-[0_2px_0_rgba(0,0,0,0.85)]">
                    <div
                      className={`h-full transition-all duration-150 ${
                        hud.blueFlameSeconds > 0
                          ? 'bg-[#47c8ff]'
                          : hud.fireFuel > 70
                            ? 'bg-[#ffaa33]'
                            : hud.fireFuel > 40
                              ? 'bg-[#e07022]'
                              : hud.fireFuel > 0
                                ? 'bg-[#c9331c]'
                                : 'bg-[#333]'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, hud.fireFuel))}%` }}
                    />
                  </div>
                  <span
                    className={`font-pixel-ui text-[8px] leading-none drop-shadow-[0_1px_0_rgba(0,0,0,0.95)] ${
                      hud.blueFlameSeconds > 0 ? 'text-[#7ce0ff]' : 'text-[#ffcf70]'
                    }`}
                  >
                    {hud.blueFlameSeconds > 0
                      ? `CHAMA AZUL ${hud.blueFlameSeconds}s`
                      : `${hud.fireFuel}% · ${hud.fireStageLabel}`}
                  </span>
                </div>
              </div>

              {hud.hasWoodpile && (
                <div className="flex items-center gap-1" title="Reserva na Pilha de Lenha (máx 60)">
                  <PixelLogIcon />
                  <span className="font-pixel-ui text-[10px] leading-none text-[#d9b882] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                    {hud.woodpileFuel}/60
                  </span>
                </div>
              )}

              {hud.darknessSecondsLeft !== null && (
                <span className="font-pixel-ui text-[9px] leading-none text-[#ff5c5c] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                  ESCURIDÃO {hud.darknessSecondsLeft}s
                </span>
              )}
            </div>

            {!isCoop && hud.players[0] && (
              <div className="flex items-center flex-wrap gap-2.5 font-pixel-ui text-[10px] leading-none drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                {hud.players[0].carriedBranches > 0 && (
                  <span className="text-[#f2d08a]">GALHO {hud.players[0].carriedBranches}/3</span>
                )}
                {hud.players[0].carriedTrunks > 0 && (
                  <span className="text-[#e8bd82]">
                    {hud.players[0].carriedTrunks > 1
                      ? `TRONCOS ${hud.players[0].carriedTrunks}/2 (LENTO)`
                      : 'TRONCO (-30% VEL)'}
                  </span>
                )}
                {hud.players[0].pocketEmbers > 0 && (
                  <span className="text-[#ffae42]">BRASA ×{hud.players[0].pocketEmbers} [{formatKeyCode(settings.players[0]?.keys.useEmber ?? 'KeyQ')}]</span>
                )}
                {(hud.players[0].torchActive || hud.players[0].torchSeconds > 0 || hud.players[0].pocketTorches > 0) && (
                  <span className={hud.players[0].torchActive ? 'text-[#ffe066]' : 'text-[#c9b896]'}>
                    {hud.players[0].torchActive
                      ? `TOCHA ${hud.players[0].torchSeconds}s [${formatKeyCode(settings.players[0]?.keys.useTorch ?? 'KeyE')}]`
                      : hud.players[0].torchSeconds > 0
                        ? `TOCHA ${hud.players[0].torchSeconds}s [${formatKeyCode(settings.players[0]?.keys.useTorch ?? 'KeyE')}]`
                        : `TOCHA ×${hud.players[0].pocketTorches} [${formatKeyCode(settings.players[0]?.keys.useTorch ?? 'KeyE')}]`}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Minimalist Top-Right HUD */}
        <div className="absolute top-4 right-5 flex items-center gap-2.5 z-20">
          {hud.status !== 'TITLE' && hud.status !== 'EDITOR' && (
            <div
              className="font-pixel-display text-[13px] sm:text-[16px] tracking-wider text-[#f5efe0] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]"
              aria-live="off"
            >
              {hud.clockText}
            </div>
          )}

          <button
            type="button"
            onClick={() => engineRef.current?.toggleMute()}
            aria-label={hud.muted ? 'Ativar som' : 'Silenciar som'}
            className="p-2 text-[#c9c2b2] hover:text-[#fff6db] transition-colors cursor-pointer drop-shadow-[0_2px_0_rgba(0,0,0,0.9)]"
          >
            <PixelSoundIcon muted={hud.muted} />
          </button>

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

        {/* Wave-break Horde Counter (fade-in at end of wave, fades out on next wave) */}
        {isPlaying && (
          <div
            className={`pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 transition-opacity duration-700 ${
              hud.waveBreakActive && hud.completedHordes > 0 ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <span className="font-pixel-display text-[10px] sm:text-[11px] tracking-wider text-[#ffcf70] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
              {hud.completedHordes === 1 ? '1 ORDA CONCLUÍDA' : `${hud.completedHordes} ORDAS CONCLUÍDAS`}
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
                className={`flex items-center justify-center border-2 border-[#3a4056] font-pixel-display text-[12px] ${
                  activeDir.dy < 0 ? 'bg-[#d9531e] text-white' : 'bg-[#181c26]/85 text-[#d6d0c0]'
                }`}
              >
                ▲
              </div>
              <div />
              <div
                className={`flex items-center justify-center border-2 border-[#3a4056] font-pixel-display text-[12px] ${
                  activeDir.dx < 0 ? 'bg-[#d9531e] text-white' : 'bg-[#181c26]/85 text-[#d6d0c0]'
                }`}
              >
                ◀
              </div>
              <div className="bg-[#12151e]/70 border-2 border-[#2a3040]" />
              <div
                className={`flex items-center justify-center border-2 border-[#3a4056] font-pixel-display text-[12px] ${
                  activeDir.dx > 0 ? 'bg-[#d9531e] text-white' : 'bg-[#181c26]/85 text-[#d6d0c0]'
                }`}
              >
                ▶
              </div>
              <div />
              <div
                className={`flex items-center justify-center border-2 border-[#3a4056] font-pixel-display text-[12px] ${
                  activeDir.dy > 0 ? 'bg-[#d9531e] text-white' : 'bg-[#181c26]/85 text-[#d6d0c0]'
                }`}
              >
                ▼
              </div>
              <div />
            </div>

            <div className="absolute bottom-6 right-5 flex items-end gap-2.5 z-20">
              {hud.players[0] &&
                (hud.players[0].carriedTrunks > 0 ||
                  hud.players[0].carriedBranches > 0 ||
                  hud.players[0].pocketEmbers > 0 ||
                  hud.players[0].pocketTorches > 0) && (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      engineRef.current?.triggerMobileDropItem();
                    }}
                    className="w-[52px] h-[52px] border-2 bg-[#232938]/90 border-[#6c7894] text-[#f2d08a] font-pixel-display text-[8px] touch-none select-none shadow-[0_4px_0_#10131a]"
                  >
                    SOLTAR
                  </button>
                )}

              {hud.players[0] && (hud.players[0].pocketTorches > 0 || hud.players[0].torchSeconds > 0) && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.triggerMobileTorch();
                  }}
                  className={`w-[54px] h-[54px] border-2 font-pixel-display text-[8px] touch-none select-none shadow-[0_4px_0_#260d04] ${
                    hud.players[0].torchActive
                      ? 'bg-[#e08819] border-[#fff08a] text-white'
                      : 'bg-[#2a2f3d]/90 border-[#6c7894] text-[#ded6c3]'
                  }`}
                >
                  TOCHA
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

              {!hud.activeModifiers.includes('melee_only') && (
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
              )}
            </div>
          </>
        )}

        {/* Title Screen Overlay (Lobby) */}
        {hud.status === 'TITLE' && !showSettings && !showCoopModal && !showMetaModal && (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center bg-black/25 z-25 overflow-y-auto py-4">
            <div className="flex flex-col items-center max-w-lg w-full">
              <div className="mb-2 px-3 py-1 bg-[#12151e]/85 border border-[#3a4056] flex items-center gap-2">
                <span className="font-pixel-ui text-[10px] text-[#ffcf70]">🔥 {hud.totalAshes} CINZAS</span>
                <span className="font-pixel-ui text-[10px] text-[#6d7487]">·</span>
                <span className="font-pixel-ui text-[10px] text-[#86d49c]">
                  🏆 {Object.keys(metaProgression.unlockedAchievements).length}/{ACHIEVEMENTS_LIST.length}
                </span>
              </div>

              <h1 className="font-pixel-display text-[26px] sm:text-[36px] leading-tight text-[#ffcf70] drop-shadow-[0_4px_0_#240e04]">
                MIDNIGHT GUYS
              </h1>
              <p className="mt-3 font-pixel-ui text-[13px] sm:text-[14px] text-[#ded6c3] drop-shadow-[0_2px_0_rgba(0,0,0,0.9)]">
                Alimente a fogueira com galhos, troncos e brasas até as 06h
              </p>

              <div className="mt-6 flex flex-col gap-2.5 w-full max-w-[270px]">
                <button
                  type="button"
                  onClick={() => engineRef.current?.startSoloGame()}
                  className="w-full px-8 py-3.5 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[13px] tracking-wide pixel-btn cursor-pointer whitespace-nowrap"
                >
                  JOGAR SOLO (1P)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (settings.playerCount < 2) {
                      handlePlayerCountChange(2);
                    }
                    setShowCoopModal(true);
                  }}
                  className="w-full px-8 py-3 bg-[#244c7a] text-[#fff8e7] hover:bg-[#2d5f99] font-pixel-display text-[12px] tracking-wide border-2 border-[#6ea8f0] cursor-pointer whitespace-nowrap shadow-[0_4px_0_#10233b]"
                >
                  JOGAR CO-OP (2–4P)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPresetId(null);
                    setPresetNameInput('');
                    setRecentRuns(loadRecentRuns());
                    setPresets(loadArenaPresets());
                    engineRef.current?.enterEditorMode();
                  }}
                  className="w-full px-6 py-2.5 bg-[#18261e] text-[#86d49c] hover:text-white font-pixel-ui text-[12px] border-2 border-[#2b4737] cursor-pointer whitespace-nowrap"
                >
                  CONSTRUTOR DE NÍVEL
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMetaProgression(loadMetaProgression());
                    setShowMetaModal(true);
                  }}
                  className="w-full px-6 py-2.5 bg-[#241c1a] text-[#ffcf70] hover:text-white font-pixel-ui text-[12px] border-2 border-[#594132] cursor-pointer whitespace-nowrap"
                >
                  CINZAS & CONQUISTAS
                </button>
                <button
                  type="button"
                  onClick={() => setShowSettings(true)}
                  className="w-full px-6 py-2.5 bg-[#181c26]/90 text-[#d6d0c0] hover:text-white font-pixel-ui text-[12px] border-2 border-[#3c4459] cursor-pointer whitespace-nowrap"
                >
                  CONFIGURAÇÕES
                </button>
              </div>

              <p className="mt-4 font-pixel-ui text-[11px] text-[#9b9589] tracking-wide drop-shadow-[0_2px_0_rgba(0,0,0,0.9)]">
                {isMobile
                  ? `SOLO: D-PAD · MACHADO · TOCHA · ATIRAR · ${settings.durationMinutes} MIN`
                  : settings.aimMode === 'mouse'
                    ? `MOUSE: ESQ ATIRA · DIR AÇÃO · [${formatKeyCode(settings.players[0]?.keys.useTorch ?? 'KeyE')}] TOCHA · [${formatKeyCode(settings.players[0]?.keys.useEmber ?? 'KeyQ')}] BRASA`
                    : `ALVO PRÓXIMO · [${formatKeyCode(settings.players[0]?.keys.action ?? 'KeyC')}] AÇÃO · [${formatKeyCode(settings.players[0]?.keys.useTorch ?? 'KeyE')}] TOCHA · [${formatKeyCode(settings.players[0]?.keys.useEmber ?? 'KeyQ')}] BRASA`}
              </p>
            </div>
          </div>
        )}

        {/* Co-op Local Setup Modal (Players, Modifiers up to 3, Talents) */}
        {showCoopModal && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#06080d]/88 px-4 py-4 z-50 overflow-y-auto">
            <div className="bg-[#181c26] px-5 sm:px-7 py-5 pixel-box w-full max-w-[560px] max-h-[92vh] overflow-y-auto flex flex-col gap-4">
              <div className="flex items-center justify-between border-b-2 border-[#2a3040] pb-2.5">
                <h2 className="font-pixel-display text-[14px] sm:text-[16px] text-[#6ea8f0]">
                  CO-OP LOCAL (MODO PRINCIPAL)
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCoopModal(false)}
                  className="px-3 py-1 bg-[#282e3d] border border-[#3c4459] font-pixel-ui text-[10px] text-[#ded6c3] hover:text-white cursor-pointer"
                >
                  VOLTAR
                </button>
              </div>

              {/* Player Count (2..4) */}
              <div className="flex flex-col gap-1.5">
                <span className="font-pixel-ui text-[11px] text-[#b8b2a2]">NÚMERO DE JOGADORES</span>
                <div className="grid grid-cols-3 gap-2">
                  {([2, 3, 4] as const).map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => handlePlayerCountChange(count)}
                      className={`py-2 font-pixel-display text-[11px] border-2 cursor-pointer ${
                        settings.playerCount === count
                          ? 'bg-[#244c7a] border-[#6ea8f0] text-white'
                          : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                      }`}
                    >
                      {count} JOGADORES
                    </button>
                  ))}
                </div>
              </div>

              {/* Match Modifiers (up to 3 combinable) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between flex-wrap gap-1">
                  <span className="font-pixel-ui text-[11px] text-[#ffcf70]">
                    MODIFICADORES ({settings.selectedModifiers.length}/{MAX_ACTIVE_MODIFIERS})
                  </span>
                  <span className="font-pixel-ui text-[10px] text-[#86d49c]">
                    Cinzas: x
                    {(
                      1 +
                      settings.selectedModifiers.reduce((acc, id) => acc + (MODIFIER_BY_ID[id]?.ashesBonus ?? 0), 0)
                    ).toFixed(2)}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {MODIFIERS_LIST.map((mod) => {
                    const active = settings.selectedModifiers.includes(mod.id);
                    const disabled = !active && settings.selectedModifiers.length >= MAX_ACTIVE_MODIFIERS;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleToggleModifier(mod.id)}
                        className={`text-left px-2.5 py-2 border-2 flex flex-col gap-0.5 ${
                          active
                            ? 'bg-[#362018] border-[#ffaa5e] text-white cursor-pointer'
                            : disabled
                              ? 'bg-[#10131a] border-[#202432] text-[#555c70] cursor-not-allowed'
                              : 'bg-[#12151e] border-[#2c3345] text-[#cfc8b8] hover:border-[#626d8a] cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-pixel-ui text-[10px] text-[#ffcf70]">{mod.label}</span>
                          <span className="font-pixel-ui text-[9px] text-[#86d49c]">
                            +{Math.round(mod.ashesBonus * 100)}% Cinzas
                          </span>
                        </div>
                        <span className="font-pixel-ui text-[9px] text-[#9fa6b8] leading-snug">{mod.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Talents Optional Picker */}
              <div className="flex flex-col gap-1.5 border-t border-[#2a3040] pt-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-pixel-ui text-[11px] text-[#b8b2a2]">TALENTOS PASSIVOS</span>
                  <button
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, talentsEnabled: !prev.talentsEnabled }))}
                    className={`px-2 py-1 border font-pixel-ui text-[9px] cursor-pointer ${
                      settings.talentsEnabled
                        ? 'bg-[#183825] border-[#52b878] text-[#9ef0bc]'
                        : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8]'
                    }`}
                  >
                    {settings.talentsEnabled ? 'ATIVADO' : 'DESATIVADO'}
                  </button>
                </div>
                {settings.talentsEnabled && (
                  <div className="flex flex-col gap-1">
                    {Array.from({ length: Math.max(2, settings.playerCount) }).map((_, idx) => {
                      const cfg = settings.players[idx];
                      const theme = PLAYER_COLORS[cfg.colorId] ?? PLAYER_COLORS.red;
                      return (
                        <div key={cfg.id} className="flex items-center gap-1.5">
                          <span className="font-pixel-display text-[9px] w-7" style={{ color: theme.uiHex }}>
                            J{cfg.id}
                          </span>
                          <div className="flex-1 grid grid-cols-5 gap-1">
                            {TALENT_CHOICES.map((tc) => (
                              <button
                                key={tc.id}
                                type="button"
                                onClick={() => handlePlayerTalentChange(idx, tc.id)}
                                title={tc.id === 'random' ? 'Sorteia 1 talento ao iniciar' : TALENT_BY_ID[tc.id].desc}
                                className={`py-1 px-1 border font-pixel-ui text-[9px] truncate cursor-pointer ${
                                  cfg.talent === tc.id
                                    ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                                    : 'bg-[#12151e] border-[#2c3345] text-[#b8b2a2] hover:text-white'
                                }`}
                              >
                                {tc.icon} {tc.label.slice(0, 6)}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 mt-1">
                <button
                  type="button"
                  onClick={() => setShowCoopModal(false)}
                  className="flex-1 py-2.5 bg-[#282e3d] text-[#d6d0c0] font-pixel-ui text-[11px] border-2 border-[#3c4459] cursor-pointer"
                >
                  CANCELAR
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const count = (settings.playerCount >= 2 ? settings.playerCount : 2) as 2 | 3 | 4;
                    setShowCoopModal(false);
                    engineRef.current?.startCoopGame(count);
                  }}
                  className="flex-1 py-2.5 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[11px] pixel-btn cursor-pointer"
                >
                  ▶ INICIAR CO-OP
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Cinzas & Conquistas Screen */}
        {showMetaModal && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#06080d]/92 px-4 py-5 z-50">
            <div className="bg-[#181c26] px-5 sm:px-7 py-5 pixel-box w-full max-w-[600px] max-h-[90vh] flex flex-col gap-4">
              <div className="flex items-center justify-between border-b-2 border-[#2a3040] pb-3">
                <h2 className="font-pixel-display text-[14px] sm:text-[16px] text-[#ffcf70]">
                  CINZAS & CONQUISTAS
                </h2>
                <button
                  type="button"
                  onClick={() => setShowMetaModal(false)}
                  className="px-3 py-1 bg-[#282e3d] border border-[#3c4459] font-pixel-ui text-[11px] text-[#ded6c3] hover:text-white cursor-pointer"
                >
                  VOLTAR
                </button>
              </div>

              <div className="bg-[#12151e] border-2 border-[#473326] px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5">
                  <span className="font-pixel-display text-[14px] text-[#ffcf70]">
                    🔥 {metaProgression.totalAshes} CINZAS ACUMULADAS
                  </span>
                  <span className="font-pixel-ui text-[10px] text-[#9fa6b8]">
                    Moeda para desbloqueios horizontais futuros (cosméticos, armas, biomas, modificadores). Sem upgrades de poder.
                  </span>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1">
                {ACHIEVEMENTS_LIST.map((ach) => {
                  const unlockedAt = metaProgression.unlockedAchievements[ach.id];
                  return (
                    <div
                      key={ach.id}
                      className={`px-3.5 py-2.5 border-2 flex items-center justify-between gap-3 ${
                        unlockedAt
                          ? 'bg-[#18261e] border-[#437855]'
                          : 'bg-[#12151e] border-[#2a3040] opacity-75'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="text-[18px] leading-none mt-0.5">{ach.icon}</span>
                        <div className="flex flex-col gap-0.5">
                          <span
                            className={`font-pixel-display text-[10px] ${
                              unlockedAt ? 'text-[#86d49c]' : 'text-[#ded6c3]'
                            }`}
                          >
                            {ach.label}
                          </span>
                          <span className="font-pixel-ui text-[10px] text-[#9fa6b8]">{ach.desc}</span>
                        </div>
                      </div>
                      <span
                        className={`font-pixel-ui text-[9px] shrink-0 ${
                          unlockedAt ? 'text-[#ffd466]' : 'text-[#6d7487]'
                        }`}
                      >
                        {unlockedAt ? 'DESBLOQUEADA' : 'BLOQUEADA'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Dedicated Screen inside Construtor de Nível: Saved Arena Presets & Recent Runs */}
        {showHistoryScreen && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#06080d]/92 px-4 py-5 z-45">
            <div className="bg-[#181c26] px-5 sm:px-7 py-5 pixel-box w-full max-w-[660px] max-h-[90vh] flex flex-col gap-4">
              <div className="flex items-center justify-between border-b-2 border-[#2a3040] pb-3">
                <h2 className="font-pixel-display text-[14px] sm:text-[16px] text-[#ffcf70]">
                  ARENAS SALVAS & RUNS RECENTES
                </h2>
                <button
                  type="button"
                  onClick={() => setShowHistoryScreen(false)}
                  className="px-3 py-1 bg-[#282e3d] border border-[#3c4459] font-pixel-ui text-[11px] text-[#ded6c3] hover:text-white cursor-pointer"
                >
                  VOLTAR
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setHistoryTab('presets')}
                  className={`py-2 font-pixel-display text-[10px] border-2 cursor-pointer ${
                    historyTab === 'presets'
                      ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                      : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                  }`}
                >
                  ARENAS SALVAS ({presets.length})
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryTab('runs')}
                  className={`py-2 font-pixel-display text-[10px] border-2 cursor-pointer ${
                    historyTab === 'runs'
                      ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                      : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                  }`}
                >
                  RUNS RECENTES ({recentRuns.length})
                </button>
              </div>

              {historyTab === 'runs' && (
                <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1">
                  {recentRuns.length === 0 ? (
                    <div className="py-10 text-center font-pixel-ui text-[12px] text-[#858d9e]">
                      Nenhuma run registrada ainda neste dispositivo. Jogue uma partida para ver o histórico!
                    </div>
                  ) : (
                    recentRuns.map((run) => {
                      const matchedPreset = run.presetId ? presets.find((p) => p.id === run.presetId) : null;
                      return (
                        <div
                          key={run.id}
                          className="bg-[#12151e] border-2 border-[#2a3040] px-3.5 py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex flex-col gap-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`font-pixel-display text-[10px] ${
                                  run.outcome === 'victory' ? 'text-[#ffd466]' : 'text-[#e05248]'
                                }`}
                              >
                                {run.outcome === 'victory' ? 'VITÓRIA 06:00' : `DERROTA ${run.clockText}`}
                              </span>
                              <span className="font-pixel-ui text-[11px] text-[#f5efe0] truncate">
                                · {run.arenaName}
                              </span>
                              {typeof run.ashesEarned === 'number' && (
                                <span className="font-pixel-ui text-[10px] text-[#ffcf70]">
                                  · +{run.ashesEarned} Cinzas
                                </span>
                              )}
                            </div>
                            <div className="font-pixel-ui text-[10px] text-[#9fa6b8] flex flex-wrap gap-2">
                              <span>{run.playerCount}P</span>
                              <span>· {run.durationMinutes}m</span>
                              <span>· {run.kills} zumbis</span>
                              <span>· {run.itemsCollected} itens</span>
                              <span>· {run.completedHordes} hordas</span>
                              {run.modifiers && run.modifiers.length > 0 && (
                                <span className="text-[#ffaa5e]">
                                  · {run.modifiers.map((m) => MODIFIER_BY_ID[m]?.label ?? m).join(', ')}
                                </span>
                              )}
                              {run.talents.some((t) => t.talent !== null) && (
                                <span className="text-[#ffcf70]">
                                  ·{' '}
                                  {run.talents
                                    .filter((t) => t.talent !== null)
                                    .map((t) => `J${t.playerId}:${TALENT_BY_ID[t.talent!].icon}`)
                                    .join(' ')}
                                </span>
                              )}
                            </div>
                            <span className="font-pixel-ui text-[9px] text-[#6d7487]">
                              {new Date(run.timestamp).toLocaleString('pt-BR')}
                              {run.gameOverReason === 'darkness' ? ' · Escuridão prolongada' : ''}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setShowHistoryScreen(false);
                              if (matchedPreset) {
                                handlePlayPreset(matchedPreset);
                              } else if (run.playerCount > 1) {
                                handlePlayerCountChange(Math.min(4, Math.max(2, run.playerCount)) as 2 | 3 | 4);
                                engineRef.current?.startCoopGame(Math.min(4, Math.max(2, run.playerCount)) as 2 | 3 | 4);
                              } else {
                                engineRef.current?.startSoloGame();
                              }
                            }}
                            className="px-3 py-1.5 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[9px] pixel-btn cursor-pointer shrink-0"
                          >
                            ▶ JOGAR
                          </button>
                        </div>
                      );
                    })
                  )}
                  {recentRuns.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setRecentRuns(clearRecentRuns())}
                      className="self-end mt-1 px-3 py-1.5 bg-[#26181c] border border-[#572e35] font-pixel-ui text-[10px] text-[#f08585] hover:text-white cursor-pointer"
                    >
                      LIMPAR HISTÓRICO
                    </button>
                  )}
                </div>
              )}

              {historyTab === 'presets' && (
                <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1">
                  {presets.length === 0 ? (
                    <div className="py-10 text-center font-pixel-ui text-[12px] text-[#858d9e]">
                      Nenhuma arena salva neste dispositivo. Crie uma no Construtor de Nível e clique em Salvar Preset!
                    </div>
                  ) : (
                    presets.map((pr) => (
                      <div
                        key={pr.id}
                        className="bg-[#12151e] border-2 border-[#2a3040] px-3.5 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex flex-col gap-1 min-w-0">
                          <span className="font-pixel-display text-[11px] text-[#ffcf70] truncate">
                            {pr.name}
                          </span>
                          <span className="font-pixel-ui text-[10px] text-[#9fa6b8]">
                            {pr.layout.obstacles.length} obstáculos · {pr.layout.items.length} itens · {pr.layout.zombieSpawns.length} spawns
                          </span>
                          <span className="font-pixel-ui text-[9px] text-[#6d7487]">
                            Atualizado em {new Date(pr.updatedAt).toLocaleString('pt-BR')}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handlePlayPreset(pr)}
                            className="px-3 py-1.5 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[9px] pixel-btn cursor-pointer"
                          >
                            ▶ JOGAR
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLoadPresetInEditor(pr)}
                            className="px-2.5 py-1.5 bg-[#18261e] border border-[#2b4737] text-[#86d49c] hover:text-white font-pixel-ui text-[10px] cursor-pointer"
                          >
                            EDITAR
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePreset(pr.id)}
                            className="px-2 py-1.5 bg-[#26181c] border border-[#572e35] text-[#f08585] hover:text-white font-pixel-ui text-[10px] cursor-pointer"
                            aria-label={`Excluir ${pr.name}`}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Pause Overlay */}
        {hud.status === 'PAUSED' && !showSettings && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 px-6 z-25">
            <div className="bg-[#181c26] px-8 py-7 pixel-box flex flex-col items-center text-center min-w-[270px]">
              <h2 className="font-pixel-display text-[18px] text-[#f5efe0]">PAUSADO</h2>
              <div className="mt-6 flex flex-col gap-3 w-full">
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  className="w-full px-6 py-3 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[12px] pixel-btn cursor-pointer whitespace-nowrap"
                >
                  CONTINUAR
                </button>
                <button
                  type="button"
                  onClick={() => setShowSettings(true)}
                  className="w-full px-6 py-2.5 bg-[#282e3d] text-[#d6d0c0] hover:text-white font-pixel-ui text-[12px] border-2 border-[#3c4459] cursor-pointer whitespace-nowrap"
                >
                  CONFIGURAÇÕES
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.restartCurrentMode()}
                  className="w-full px-6 py-2.5 bg-[#282e3d] text-[#d6d0c0] hover:text-white font-pixel-ui text-[12px] border-2 border-[#3c4459] cursor-pointer whitespace-nowrap"
                >
                  REINICIAR
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToTitle()}
                  className="w-full px-6 py-2 bg-[#141720] text-[#9fa6b8] hover:text-white font-pixel-ui text-[11px] border-2 border-[#2a3040] cursor-pointer whitespace-nowrap"
                >
                  MENU INICIAL
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Play Custom Level Modal */}
        {showPlayModal && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/75 px-4 py-4 z-50 overflow-y-auto">
            <div className="bg-[#181c26] px-7 py-5 pixel-box w-full max-w-[500px] max-h-[92vh] overflow-y-auto flex flex-col gap-3.5">
              <h2 className="font-pixel-display text-[15px] text-[#ffcf70] text-center">
                JOGAR NÍVEL PERSONALIZADO
              </h2>
              <p className="font-pixel-ui text-[11px] text-[#b8b2a2] text-center">
                Configure a partida antes de iniciar no seu mapa customizado:
              </p>

              {/* Player Count */}
              <div className="flex flex-col gap-1.5">
                <span className="font-pixel-ui text-[11px] text-[#b8b2a2]">JOGADORES</span>
                <div className="grid grid-cols-4 gap-2">
                  {([1, 2, 3, 4] as const).map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => handlePlayerCountChange(count)}
                      className={`py-2 font-pixel-display text-[11px] border-2 cursor-pointer whitespace-nowrap ${
                        settings.playerCount === count
                          ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                          : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                      }`}
                    >
                      {count === 1 ? 'SOLO' : `${count} JOG`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Duration */}
              <div className="flex flex-col gap-1.5">
                <span className="font-pixel-ui text-[11px] text-[#b8b2a2]">DURAÇÃO DA PARTIDA</span>
                <div className="grid grid-cols-5 gap-1.5">
                  {DURATION_OPTIONS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => handleDurationChange(mins)}
                      className={`py-2 font-pixel-ui text-[11px] border-2 cursor-pointer whitespace-nowrap ${
                        settings.durationMinutes === mins
                          ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                          : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>

              {settings.playerCount > 1 && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <span className="font-pixel-ui text-[11px] text-[#ffcf70]">
                      MODIFICADORES CO-OP ({settings.selectedModifiers.length}/{MAX_ACTIVE_MODIFIERS})
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {MODIFIERS_LIST.map((mod) => {
                        const active = settings.selectedModifiers.includes(mod.id);
                        const disabled = !active && settings.selectedModifiers.length >= MAX_ACTIVE_MODIFIERS;
                        return (
                          <button
                            key={mod.id}
                            type="button"
                            disabled={disabled}
                            onClick={() => handleToggleModifier(mod.id)}
                            className={`text-left px-2 py-1.5 border flex items-center justify-between gap-1 ${
                              active
                                ? 'bg-[#362018] border-[#ffaa5e] text-white cursor-pointer'
                                : disabled
                                  ? 'bg-[#10131a] border-[#202432] text-[#555c70] cursor-not-allowed'
                                  : 'bg-[#12151e] border-[#2c3345] text-[#cfc8b8] cursor-pointer'
                            }`}
                          >
                            <span className="font-pixel-ui text-[9px] truncate">{mod.label}</span>
                            <span className="font-pixel-ui text-[8px] text-[#86d49c] shrink-0">
                              +{Math.round(mod.ashesBonus * 100)}%
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {settings.talentsEnabled && (
                    <div className="flex flex-col gap-1.5">
                      <span className="font-pixel-ui text-[11px] text-[#b8b2a2]">TALENTOS</span>
                      <div className="flex flex-col gap-1">
                        {Array.from({ length: settings.playerCount }).map((_, idx) => {
                          const cfg = settings.players[idx];
                          const theme = PLAYER_COLORS[cfg.colorId] ?? PLAYER_COLORS.red;
                          return (
                            <div key={cfg.id} className="flex items-center gap-1.5">
                              <span className="font-pixel-display text-[9px] w-7" style={{ color: theme.uiHex }}>
                                J{cfg.id}
                              </span>
                              <div className="flex-1 grid grid-cols-5 gap-1">
                                {TALENT_CHOICES.map((tc) => (
                                  <button
                                    key={tc.id}
                                    type="button"
                                    onClick={() => handlePlayerTalentChange(idx, tc.id)}
                                    className={`py-1 px-1 border font-pixel-ui text-[9px] truncate cursor-pointer ${
                                      cfg.talent === tc.id
                                        ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                                        : 'bg-[#12151e] border-[#2c3345] text-[#b8b2a2] hover:text-white'
                                    }`}
                                  >
                                    {tc.icon} {tc.label.slice(0, 6)}
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="flex items-center gap-3 mt-1">
                <button
                  type="button"
                  onClick={() => setShowPlayModal(false)}
                  className="flex-1 py-2.5 bg-[#282e3d] text-[#d6d0c0] font-pixel-ui text-[11px] border-2 border-[#3c4459] cursor-pointer"
                >
                  CANCELAR
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPlayModal(false);
                    engineRef.current?.startCustomGame();
                  }}
                  className="flex-1 py-2.5 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[11px] pixel-btn cursor-pointer"
                >
                  INICIAR JOGO
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Settings Screen Modal */}
        {showSettings && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/75 px-4 py-4 overflow-y-auto z-50">
            <div className="bg-[#181c26] px-5 sm:px-7 py-5 pixel-box w-full max-w-[540px] flex flex-col gap-4">
              <div className="flex items-center justify-between border-b-2 border-[#2a3040] pb-3">
                <h2 className="font-pixel-display text-[14px] sm:text-[16px] text-[#ffcf70]">
                  CONFIGURAÇÕES
                </h2>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="font-pixel-ui text-[11px] text-[#9fa6b8] hover:text-white cursor-pointer whitespace-nowrap"
                >
                  PADRÃO
                </button>
              </div>

              {/* Co-op Player Count */}
              <div className="flex flex-col gap-1.5">
                <span className="font-pixel-ui text-[11px] text-[#b8b2a2]">
                  JOGADORES (CO-OP)
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {([1, 2, 3, 4] as const).map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => handlePlayerCountChange(count)}
                      className={`py-2 font-pixel-display text-[11px] border-2 cursor-pointer whitespace-nowrap ${
                        settings.playerCount === count
                          ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                          : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                      }`}
                    >
                      {count === 1 ? '1 JOG' : `${count} JOG`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Aim Mode */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-pixel-ui text-[11px] text-[#b8b2a2]">MIRA</span>
                  {settings.playerCount > 1 && (
                    <span className="font-pixel-ui text-[10px] text-[#ffcf70]">
                      Co-op usa alvo próximo
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={settings.playerCount > 1}
                    onClick={() => handleAimModeChange('mouse')}
                    className={`py-2 font-pixel-ui text-[12px] border-2 whitespace-nowrap ${
                      settings.playerCount > 1
                        ? 'bg-[#10131a] border-[#242938] text-[#555c70] cursor-not-allowed'
                        : settings.aimMode === 'mouse'
                          ? 'bg-[#d9531e] border-[#ffaa5e] text-white cursor-pointer'
                          : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white cursor-pointer'
                    }`}
                  >
                    MOUSE
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAimModeChange('nearest')}
                    className={`py-2 font-pixel-ui text-[12px] border-2 cursor-pointer whitespace-nowrap ${
                      settings.aimMode === 'nearest' || settings.playerCount > 1
                        ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                        : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                    }`}
                  >
                    ALVO PRÓXIMO
                  </button>
                </div>
              </div>

              {/* Match Duration */}
              <div className="flex flex-col gap-1.5">
                <span className="font-pixel-ui text-[11px] text-[#b8b2a2]">
                  DURAÇÃO DA PARTIDA
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {DURATION_OPTIONS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => handleDurationChange(mins)}
                      className={`py-2 font-pixel-ui text-[11px] border-2 cursor-pointer whitespace-nowrap ${
                        settings.durationMinutes === mins
                          ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                          : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>

              {/* Friendly Fire & Talents Optional Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <span className="font-pixel-ui text-[10px] text-[#b8b2a2]">FOGO AMIGO (CORPO A CORPO)</span>
                  <button
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, friendlyFire: !prev.friendlyFire }))}
                    className={`py-2 px-2 font-pixel-ui text-[10px] border-2 cursor-pointer ${
                      settings.friendlyFire
                        ? 'bg-[#9c2a2a] border-[#ff6b6b] text-white'
                        : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                    }`}
                  >
                    {settings.friendlyFire ? 'LIGADO (DANO + 1s TONTURA)' : 'DESLIGADO (SÓ 1s TONTURA)'}
                  </button>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="font-pixel-ui text-[10px] text-[#b8b2a2]">TALENTOS PASSIVOS</span>
                  <button
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, talentsEnabled: !prev.talentsEnabled }))}
                    className={`py-2 px-2 font-pixel-ui text-[10px] border-2 cursor-pointer ${
                      settings.talentsEnabled
                        ? 'bg-[#183825] border-[#52b878] text-[#9ef0bc]'
                        : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                    }`}
                  >
                    {settings.talentsEnabled ? 'ATIVADO (OPCIONAL)' : 'DESATIVADO'}
                  </button>
                </div>
              </div>

              {/* Per-Player Color, Talent & Keybind Mapping */}
              <div className="flex flex-col gap-2 border-t-2 border-[#2a3040] pt-3">
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: settings.playerCount }).map((_, idx) => {
                    const cfg = settings.players[idx];
                    const theme = PLAYER_COLORS[cfg.colorId] ?? PLAYER_COLORS.red;
                    return (
                      <button
                        key={cfg.id}
                        type="button"
                        onClick={() => {
                          setListeningKey(null);
                          setSelectedConfigPlayer(idx);
                        }}
                        className={`flex-1 py-1.5 px-2 font-pixel-display text-[10px] border-2 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                          selectedConfigPlayer === idx
                            ? 'bg-[#262c3d] border-[#ffcf70] text-white'
                            : 'bg-[#12151e] border-[#2e3447] text-[#9fa6b8] hover:text-white'
                        }`}
                      >
                        <span
                          className="inline-block w-2.5 h-2.5 border border-black"
                          style={{ backgroundColor: theme.uiHex }}
                        />
                        J{cfg.id}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 mt-1">
                  <span className="font-pixel-ui text-[11px] text-[#b8b2a2]">COR</span>
                  <div className="flex items-center gap-2">
                    {PLAYER_COLOR_LIST.map((theme) => {
                      const selected = activePlayerConfig.colorId === theme.id;
                      return (
                        <button
                          key={theme.id}
                          type="button"
                          aria-label={`Cor ${theme.label}`}
                          onClick={() => handlePlayerColorChange(selectedConfigPlayer, theme.id)}
                          className={`w-6 h-6 border-2 cursor-pointer ${
                            selected ? 'border-white scale-110' : 'border-[#12151e] opacity-80 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: theme.uiHex }}
                        />
                      );
                    })}
                  </div>
                </div>

                {settings.talentsEnabled && (
                  <div className="flex flex-col gap-1 mt-1">
                    <span className="font-pixel-ui text-[10px] text-[#b8b2a2]">TALENTO</span>
                    <div className="grid grid-cols-5 gap-1">
                      {TALENT_CHOICES.map((tc) => (
                        <button
                          key={tc.id}
                          type="button"
                          onClick={() => handlePlayerTalentChange(selectedConfigPlayer, tc.id)}
                          className={`py-1.5 px-1 border font-pixel-ui text-[9px] truncate cursor-pointer ${
                            activePlayerConfig.talent === tc.id
                              ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                              : 'bg-[#12151e] border-[#32384b] text-[#ded6c3] hover:border-[#626d8a]'
                          }`}
                        >
                          {tc.icon} {tc.label}
                        </button>
                      ))}
                    </div>
                    <p className="font-pixel-ui text-[9px] text-[#9fa6b8]">
                      {activePlayerConfig.talent === 'random'
                        ? 'Sorteia aleatoriamente entre Lenhador, Acendedor, Batedor ou Escudeiro ao iniciar.'
                        : TALENT_BY_ID[activePlayerConfig.talent].desc}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5 mt-1">
                  {KEY_ACTION_LABELS.map(({ field, label }) => {
                    const isListening =
                      listeningKey?.playerIndex === selectedConfigPlayer &&
                      listeningKey?.field === field;
                    const code = activePlayerConfig.keys[field];
                    return (
                      <button
                        key={field}
                        type="button"
                        onClick={() =>
                          setListeningKey({ playerIndex: selectedConfigPlayer, field })
                        }
                        className={`py-2 px-1 flex flex-col items-center gap-1 border-2 cursor-pointer ${
                          isListening
                            ? 'bg-[#d9531e] border-[#ffd480] text-white'
                            : 'bg-[#12151e] border-[#32384b] text-[#ded6c3] hover:border-[#626d8a]'
                        }`}
                      >
                        <span className="font-pixel-ui text-[8px] text-[#9fa6b8] truncate max-w-full">{label}</span>
                        <span className="font-pixel-display text-[8px] leading-none truncate max-w-full">
                          {isListening ? '...' : formatKeyCode(code)}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {listeningKey && (
                  <p className="font-pixel-ui text-[10px] text-[#ffcf70] text-center">
                    Pressione qualquer tecla (ESC cancela)
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setListeningKey(null);
                  setShowSettings(false);
                }}
                className="mt-1 w-full py-3 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[12px] pixel-btn cursor-pointer whitespace-nowrap"
              >
                PRONTO
              </button>
            </div>
          </div>
        )}

        {/* Round Clear (06:00) & Game Over Summaries */}
        {(hud.status === 'ROUND_CLEAR' || hud.status === 'GAME_OVER') && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/65 px-4 py-4 z-25 overflow-y-auto">
            <div className="bg-[#181c26] px-6 sm:px-8 py-6 pixel-box flex flex-col items-center text-center w-full max-w-[540px] max-h-[92vh] overflow-y-auto">
              {hud.status === 'ROUND_CLEAR' ? (
                <>
                  <h2 className="font-pixel-display text-[20px] text-[#ffd466]">06:00 · AMANHECEU!</h2>
                  <p className="mt-2 font-pixel-ui text-[13px] text-[#ded6c3]">
                    {isCoop ? 'O grupo sobreviveu à noite' : 'Você sobreviveu à noite'}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="font-pixel-display text-[18px] text-[#e05248]">FIM DE JOGO</h2>
                  <p className="mt-2 font-pixel-ui text-[13px] text-[#ded6c3]">
                    {hud.gameOverReason === 'darkness'
                      ? `A escuridão venceu às ${hud.clockText}`
                      : `Caiu às ${hud.clockText}`}
                  </p>
                </>
              )}

              <div className="mt-2 font-pixel-ui text-[11px] text-[#9fa6b8]">
                {hud.kills} zumbis · {hud.itemsCollected} itens · {hud.completedHordes} hordas
              </div>

              {/* Co-op Individual Scoreboard & Awards */}
              {hud.lastMatchSummary && isCoop && (
                <div className="mt-4 w-full flex flex-col gap-3 text-left">
                  <div className="bg-[#12151e] border border-[#2a3040] p-2.5 flex flex-col gap-1.5">
                    <span className="font-pixel-ui text-[10px] text-[#ffcf70]">PLACAR CO-OP</span>
                    {[...hud.lastMatchSummary.players]
                      .sort((a, b) => b.score - a.score)
                      .map((pl) => {
                        const theme = PLAYER_COLORS[pl.colorId] ?? PLAYER_COLORS.red;
                        return (
                          <div
                            key={pl.id}
                            className="flex items-center justify-between gap-2 font-pixel-ui text-[10px] border-b border-[#1d2230] last:border-b-0 pb-1 last:pb-0"
                          >
                            <span style={{ color: theme.uiHex }} className="font-pixel-display text-[9px]">
                              J{pl.id}
                              {pl.activeTalent ? ` ${TALENT_BY_ID[pl.activeTalent].icon}` : ''}
                            </span>
                            <span className="text-[#9fa6b8]">
                              {pl.kills}🔪 · {pl.fuelDelivered}🪵 · {pl.revives}💚
                            </span>
                            <span className="text-[#ffd466] font-pixel-display text-[9px]">{pl.score} PTS</span>
                          </div>
                        );
                      })}
                  </div>

                  {hud.lastMatchSummary.awards.length > 0 && (
                    <div className="bg-[#12151e] border border-[#2a3040] p-2.5 flex flex-col gap-1.5">
                      <span className="font-pixel-ui text-[10px] text-[#ffcf70]">PREMIAÇÕES DA PARTIDA</span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {hud.lastMatchSummary.awards.map((aw) => {
                          const pInfo = hud.lastMatchSummary?.players.find((p) => p.id === aw.playerId);
                          const theme = pInfo ? PLAYER_COLORS[pInfo.colorId] : PLAYER_COLORS.red;
                          return (
                            <div
                              key={aw.id}
                              className="bg-[#181c26] border border-[#2c3345] px-2 py-1 flex items-center justify-between gap-2"
                            >
                              <div className="flex flex-col">
                                <span className="font-pixel-ui text-[9px] text-[#ffcf70]">{aw.label}</span>
                                <span className="font-pixel-ui text-[8px] text-[#9fa6b8]">{aw.detail}</span>
                              </div>
                              <span className="font-pixel-display text-[9px]" style={{ color: theme.uiHex }}>
                                J{aw.playerId}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Cinzas Earned & Newly Unlocked Achievements */}
              {hud.lastMatchSummary && (
                <div className="mt-3 w-full bg-[#1a1512] border border-[#594132] px-3 py-2 text-left flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-pixel-ui text-[10px] text-[#ffcf70]">
                      🔥 +{hud.lastMatchSummary.ashes.totalEarned} CINZAS GANHAS
                    </span>
                    <span className="font-pixel-ui text-[10px] text-[#9fa6b8]">
                      Total: {hud.totalAshes}
                    </span>
                  </div>
                  <span className="font-pixel-ui text-[9px] text-[#b8b2a2]">
                    {hud.lastMatchSummary.ashes.hoursSurvived}h ({hud.lastMatchSummary.ashes.hoursAshes}) + vitória ({hud.lastMatchSummary.ashes.victoryAshes}) + pontos ({hud.lastMatchSummary.ashes.scoreAshes}) × {hud.lastMatchSummary.ashes.modifierMultiplier.toFixed(2)}
                  </span>

                  {hud.lastMatchSummary.newlyUnlocked.length > 0 && (
                    <div className="mt-1 pt-1 border-t border-[#3b2a20] flex flex-wrap gap-1.5">
                      {hud.lastMatchSummary.newlyUnlocked.map((id) => {
                        const ach = ACHIEVEMENT_BY_ID[id];
                        return (
                          <span key={id} className="font-pixel-ui text-[9px] text-[#86d49c]">
                            🏆 {ach.icon} {ach.label}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="mt-5 flex flex-col gap-2.5 w-full max-w-[260px]">
                <button
                  type="button"
                  onClick={() => engineRef.current?.restartCurrentMode()}
                  className="px-7 py-3 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[12px] pixel-btn cursor-pointer whitespace-nowrap"
                >
                  JOGAR NOVAMENTE
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToTitle()}
                  className="px-6 py-2 bg-[#282e3d] text-[#d6d0c0] hover:text-white font-pixel-ui text-[11px] border-2 border-[#3c4459] cursor-pointer whitespace-nowrap"
                >
                  MENU INICIAL
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
