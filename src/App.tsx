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
  PixelHeart,
  PixelLogIcon,
  PixelPlayIcon,
  PixelRedoIcon,
  PixelSaveIcon,
  PixelSkullIcon,
  PixelTorchIcon,
  PixelTrashIcon,
  PixelUndoIcon,
} from './game/pixelIcons';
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
import { renderArenaThumbnail } from './game/sprites';
import { deleteArenaPreset, loadArenaPresets, saveArenaPreset } from './game/storage';
import {
  AimMode,
  ArenaPreset,
  EditorTool,
  GameSettings,
  HudSnapshot,
  MatchSetupConfig,
  PlayerColorId,
  PlayerKeybinds,
} from './game/types';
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
  { field: 'useTorch', label: 'Tocha' },
  { field: 'dropItem', label: 'Soltar' },
];

const EDITOR_TOOLS: Array<{ tool: EditorTool; shortLabel: string; label: string }> = [
  { tool: 'select', shortLabel: 'Mover', label: 'Selecionar / Mover / Apagar' },
  { tool: 'campfire', shortLabel: 'Fogueira', label: 'Fogueira' },
  { tool: 'woodpile', shortLabel: 'Pilha', label: 'Pilha de Lenha' },
  { tool: 'player', shortLabel: 'Jogador', label: 'Posição de Jogador' },
  { tool: 'zombie_spawn', shortLabel: 'Spawn Z', label: 'Spawn de Zumbi' },
  { tool: 'gnawer', shortLabel: 'Roedor', label: 'Roedor de Lenha' },
  { tool: 'pine', shortLabel: 'Pinheiro', label: 'Árvore (Pinheiro)' },
  { tool: 'rock', shortLabel: 'Rocha', label: 'Rocha' },
  { tool: 'stump', shortLabel: 'Toco', label: 'Toco' },
  { tool: 'bush', shortLabel: 'Arbusto', label: 'Arbusto' },
  { tool: 'branch', shortLabel: 'Galho', label: 'Galho (+8 lenha)' },
  { tool: 'trunk', shortLabel: 'Tronco', label: 'Tronco (+30 lenha)' },
  { tool: 'ember', shortLabel: 'Brasa', label: 'Brasa Rara (+15)' },
  { tool: 'torch', shortLabel: 'Tocha', label: 'Tocha Portátil' },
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

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const dpadRef = useRef<HTMLDivElement | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [matchSetup, setMatchSetup] = useState<MatchSetupConfig>(() => loadMatchSetup());
  const [setupModalMode, setSetupModalMode] = useState<'solo' | 'coop' | 'custom' | null>(null);
  const [activeCoopSlot, setActiveCoopSlot] = useState<number>(0);
  const [scenarioNotice, setScenarioNotice] = useState(false);

  const [showSettings, setShowSettings] = useState(false);
  const [showSavedArenas, setShowSavedArenas] = useState(false);
  const [presets, setPresets] = useState<ArenaPreset[]>(() => loadArenaPresets());
  const [presetNameInput, setPresetNameInput] = useState('');
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [editorSeedInput, setEditorSeedInput] = useState(() => matchSetup.seedText);
  const [presetNotice, setPresetNotice] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [selectedConfigPlayer, setSelectedConfigPlayer] = useState(0);
  const [activeEditorTool, setActiveEditorTool] = useState<EditorTool>('select');

  const [seedCopied, setSeedCopied] = useState(false);
  const [setupSeedNote, setSetupSeedNote] = useState<string | null>(null);
  const [fpsValue, setFpsValue] = useState(60);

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
  }, [matchSetup]);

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
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r') {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', preventReload, { capture: true });
    return () => window.removeEventListener('keydown', preventReload, { capture: true });
  }, []);

  useEffect(() => {
    soundEngine.setTitleMusicActive(hud.status === 'TITLE');
  }, [hud.status]);

  // Capture keybind rebinding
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
  }, [listeningKey]);

  // Main Canvas + GameEngine loop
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
      if (!isTyping) {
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
      setSetupModalMode(null);
      engine.startMatchFromSetup(preparedSetup);
    }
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
              {EDITOR_TOOLS.map((t) => {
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
                    <EditorSpritePreview tool={t.tool} />
                    <span className="font-pixel-ui text-[8px] leading-none truncate w-full text-center">
                      {t.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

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
                  title="Nova seed aleatória"
                  onClick={() => {
                    const nextSeed = generateRandomSeed();
                    setEditorSeedInput(nextSeed);
                    setEditingPresetId(null);
                    engineRef.current?.generateProceduralEditorMap(nextSeed);
                  }}
                  className="p-1.5 bg-[#1b2b22] border border-[#2b4737] text-[#86d49c] hover:text-white cursor-pointer"
                >
                  <PixelDiceIcon size={14} />
                </button>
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
            isPlaying && !isMobile && settings.aimMode === 'mouse' && !isCoop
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
              <div
                className="flex items-center gap-1.5"
                aria-label={`Vida ${hud.players[0].hp} de ${hud.players[0].maxHp}`}
              >
                {Array.from({ length: hud.players[0].maxHp }).map((_, i) => (
                  <PixelHeart key={i} filled={i < hud.players[0].hp} />
                ))}
              </div>
            )}

            {isCoop && (
              <div className="flex flex-col gap-1">
                {hud.players.map((pl) => {
                  const theme = PLAYER_COLORS[pl.colorId] ?? PLAYER_COLORS.red;
                  return (
                    <div
                      key={pl.id}
                      className={`flex items-center gap-1.5 ${pl.alive ? '' : 'opacity-55'}`}
                    >
                      <span
                        className="font-pixel-display text-[9px] leading-none drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]"
                        style={{ color: theme.uiHex }}
                      >
                        P{pl.id}
                      </span>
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
                          CARREG. P{pl.carryingPlayerId}
                        </span>
                      )}
                      {pl.alive && pl.pocketEmbers > 0 && (
                        <span className="inline-flex items-center gap-0.5 font-pixel-ui text-[9px] leading-none text-[#ffae42] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                          <PixelEmberIcon />
                          {pl.pocketEmbers}
                        </span>
                      )}
                      {pl.alive && (pl.torchActive || pl.pocketTorches > 0) && (
                        <span className="inline-flex items-center gap-0.5 font-pixel-ui text-[9px] leading-none text-[#ffcf70] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                          <PixelTorchIcon />
                          {pl.torchActive ? `${pl.torchSeconds}s` : `×${pl.pocketTorches}`}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Fuel 0..100 + Stage (+ Woodpile & Darkness countdown) */}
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
                  <span className="text-[#ffae42]">
                    BRASA ×{hud.players[0].pocketEmbers} [
                    {formatKeyCode(settings.playerKeys[0]?.useEmber ?? 'KeyQ')}]
                  </span>
                )}
                {(hud.players[0].torchActive ||
                  hud.players[0].torchSeconds > 0 ||
                  hud.players[0].pocketTorches > 0) && (
                  <span className={hud.players[0].torchActive ? 'text-[#ffe066]' : 'text-[#c9b896]'}>
                    {hud.players[0].torchActive
                      ? `TOCHA ${hud.players[0].torchSeconds}s [${formatKeyCode(settings.playerKeys[0]?.useTorch ?? 'KeyE')}]`
                      : hud.players[0].torchSeconds > 0
                        ? `TOCHA ${hud.players[0].torchSeconds}s [${formatKeyCode(settings.playerKeys[0]?.useTorch ?? 'KeyE')}]`
                        : `TOCHA ×${hud.players[0].pocketTorches} [${formatKeyCode(settings.playerKeys[0]?.useTorch ?? 'KeyE')}]`}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Top-Right Clock, Optional FPS & Mobile Pause (NO Volume button) */}
        <div className="absolute top-4 right-5 flex items-center gap-3 z-20 pointer-events-auto">
          {settings.showFps && (
            <span className="px-2 py-0.5 bg-[#0e1118]/80 border border-[#2a3040] font-pixel-ui text-[9px] text-[#86d49c]">
              {fpsValue} FPS
            </span>
          )}

          {hud.status !== 'TITLE' && hud.status !== 'EDITOR' && (
            <div
              className="font-pixel-display text-[13px] sm:text-[16px] tracking-wider text-[#f5efe0] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]"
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

              {hud.players[0] &&
                (hud.players[0].pocketTorches > 0 || hud.players[0].torchSeconds > 0) && (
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

              <div className="mt-8 flex flex-col gap-3 w-full max-w-[270px]">
                <button
                  type="button"
                  data-default-focus="true"
                  onClick={() => openMatchSetup('solo')}
                  className="ui-focusable w-full px-8 py-3.5 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[13px] tracking-wide pixel-btn cursor-pointer whitespace-nowrap"
                >
                  JOGAR SOLO
                </button>
                <button
                  type="button"
                  onClick={() => openMatchSetup('coop')}
                  className="ui-focusable w-full px-8 py-3 bg-[#244c7a] text-[#fff8e7] hover:bg-[#2d5f99] font-pixel-display text-[12px] tracking-wide border-2 border-[#6ea8f0] cursor-pointer whitespace-nowrap shadow-[0_4px_0_#10233b]"
                >
                  JOGAR CO-OP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPresetId(null);
                    setPresetNameInput('');
                    setPresets(loadArenaPresets());
                    setEditorSeedInput(matchSetup.seedText);
                    engineRef.current?.enterEditorMode();
                  }}
                  className="ui-focusable w-full px-6 py-2.5 bg-[#18261e] text-[#86d49c] hover:text-white font-pixel-ui text-[12px] border-2 border-[#2b4737] cursor-pointer whitespace-nowrap"
                >
                  CONSTRUTOR DE NÍVEL
                </button>
                <button
                  type="button"
                  onClick={() => setShowSettings(true)}
                  className="ui-focusable w-full px-6 py-2.5 bg-[#181c26]/90 text-[#d6d0c0] hover:text-white font-pixel-ui text-[12px] border-2 border-[#3c4459] cursor-pointer whitespace-nowrap"
                >
                  CONFIGURAÇÕES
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
                  className="ui-focusable w-full px-6 py-2.5 bg-[#381914] text-[#ffaa55] hover:bg-[#4a221a] font-pixel-ui text-[12px] border-2 border-[#8f3410] cursor-pointer whitespace-nowrap"
                >
                  SAIR
                </button>
              </div>
            </div>

            {/* Bottom-left creator credit & version */}
            <div className="absolute bottom-4 left-4 text-left font-pixel-ui text-[10px] text-[#707c96] pointer-events-none">
              V1.0.0 &bull; Márcio Rey &copy; 2026
            </div>
          </div>
        )}

        {/* Unified Match Setup Modal (Solo, Co-op & Custom Level) */}
        {setupModalMode && !showSettings && !showSavedArenas && (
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

        {/* Settings Screen Modal (Audio, Video/Fullscreen, Game Options, Controls — NO player count/duration/colors) */}
        {showSettings && (
          <div
            data-nav-scope="active"
            className="absolute inset-0 flex items-center justify-center bg-black/75 px-4 py-4 overflow-y-auto z-50"
          >
            <div className="bg-[#181c26] px-5 sm:px-7 py-5 pixel-box w-full max-w-[560px] max-h-[94vh] overflow-y-auto flex flex-col gap-4">
              <div className="flex items-center justify-between border-b-2 border-[#2a3040] pb-3">
                <h2 className="font-pixel-display text-[14px] sm:text-[16px] text-[#ffcf70]">
                  CONFIGURAÇÕES
                </h2>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="ui-focusable px-2.5 py-1 bg-[#12151e] border border-[#32384b] font-pixel-ui text-[10px] text-[#9fa6b8] hover:text-white cursor-pointer whitespace-nowrap"
                >
                  PADRÃO
                </button>
              </div>

              {/* Audio Volumes */}
              <div className="flex flex-col gap-2.5 bg-[#12151e] border border-[#2a3040] p-3">
                <div className="flex items-center justify-between">
                  <span className="font-pixel-ui text-[11px] text-[#ffcf70]">ÁUDIO</span>
                  <button
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, muted: !prev.muted }))}
                    className={`ui-focusable px-2.5 py-1 border font-pixel-ui text-[9px] cursor-pointer ${
                      settings.muted
                        ? 'bg-[#9c2a2a] border-[#ff6b6b] text-white'
                        : 'bg-[#18261e] border-[#2b4737] text-[#86d49c]'
                    }`}
                  >
                    {settings.muted ? 'SOM: MUDO' : 'SOM: ATIVO'}
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-pixel-ui text-[10px] text-[#ded6c3] w-[128px] shrink-0">
                    MÚSICA DO JOGO
                  </span>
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
                    className="ui-focusable flex-1 accent-[#d9531e] cursor-pointer"
                  />
                  <span className="font-pixel-ui text-[10px] text-[#ffcf70] w-9 text-right">
                    {Math.round(settings.musicVolume * 100)}%
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-pixel-ui text-[10px] text-[#ded6c3] w-[128px] shrink-0">
                    EFEITOS SONOROS
                  </span>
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
                    className="ui-focusable flex-1 accent-[#d9531e] cursor-pointer"
                  />
                  <span className="font-pixel-ui text-[10px] text-[#ffcf70] w-9 text-right">
                    {Math.round(settings.sfxVolume * 100)}%
                  </span>
                </div>
              </div>

              {/* Video, Gameplay & Prepared Future Options */}
              <div className="flex flex-col gap-2">
                <span className="font-pixel-ui text-[11px] text-[#ffcf70]">VÍDEO E JOGO</span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextVal = !settings.fullscreen;
                      setSettings((prev) => ({ ...prev, fullscreen: nextVal }));
                      applyFullscreenSetting(nextVal);
                    }}
                    className={`ui-focusable py-2 px-2 border-2 font-pixel-ui text-[10px] cursor-pointer flex flex-col items-center gap-0.5 ${
                      settings.fullscreen
                        ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                        : 'bg-[#12151e] border-[#32384b] text-[#b8b2a2] hover:text-white'
                    }`}
                  >
                    <span>TELA CHEIA</span>
                    <span className="text-[9px] opacity-85">
                      {settings.fullscreen ? 'LIGADA' : 'JANELA'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({ ...prev, screenShake: !prev.screenShake }))
                    }
                    className={`ui-focusable py-2 px-2 border-2 font-pixel-ui text-[10px] cursor-pointer flex flex-col items-center gap-0.5 ${
                      settings.screenShake
                        ? 'bg-[#183825] border-[#52b878] text-[#9ef0bc]'
                        : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                    }`}
                  >
                    <span>TREMOR TELA</span>
                    <span className="text-[9px] opacity-85">
                      {settings.screenShake ? 'LIGADO' : 'DESLIGADO'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, showFps: !prev.showFps }))}
                    className={`ui-focusable py-2 px-2 border-2 font-pixel-ui text-[10px] cursor-pointer flex flex-col items-center gap-0.5 ${
                      settings.showFps
                        ? 'bg-[#183825] border-[#52b878] text-[#9ef0bc]'
                        : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                    }`}
                  >
                    <span>CONTADOR FPS</span>
                    <span className="text-[9px] opacity-85">
                      {settings.showFps ? 'VISÍVEL' : 'OCULTO'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({ ...prev, pixelOutline: !prev.pixelOutline }))
                    }
                    className={`ui-focusable py-2 px-2 border-2 font-pixel-ui text-[10px] cursor-pointer flex flex-col items-center gap-0.5 ${
                      settings.pixelOutline
                        ? 'bg-[#202638] border-[#5c72ad] text-[#c7d6ff]'
                        : 'bg-[#12151e] border-[#2c3345] text-[#858d9e] hover:text-white'
                    }`}
                  >
                    <span>CONTORNO PIXEL</span>
                    <span className="text-[8px] opacity-75">
                      {settings.pixelOutline ? 'ON (EM BREVE)' : 'OFF (EM BREVE)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, vsync: !prev.vsync }))}
                    className={`ui-focusable py-2 px-2 border-2 font-pixel-ui text-[10px] cursor-pointer flex flex-col items-center gap-0.5 ${
                      settings.vsync
                        ? 'bg-[#202638] border-[#5c72ad] text-[#c7d6ff]'
                        : 'bg-[#12151e] border-[#2c3345] text-[#858d9e] hover:text-white'
                    }`}
                  >
                    <span>V-SYNC</span>
                    <span className="text-[8px] opacity-75">
                      {settings.vsync ? 'ON (EM BREVE)' : 'OFF (EM BREVE)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, vibration: !prev.vibration }))}
                    className={`ui-focusable py-2 px-2 border-2 font-pixel-ui text-[10px] cursor-pointer flex flex-col items-center gap-0.5 ${
                      settings.vibration
                        ? 'bg-[#202638] border-[#5c72ad] text-[#c7d6ff]'
                        : 'bg-[#12151e] border-[#2c3345] text-[#858d9e] hover:text-white'
                    }`}
                  >
                    <span>VIBRAÇÃO</span>
                    <span className="text-[8px] opacity-75">
                      {settings.vibration ? 'ON (EM BREVE)' : 'OFF (EM BREVE)'}
                    </span>
                  </button>
                </div>

                {/* Aim Mode (1P) */}
                <div className="flex flex-col gap-1 mt-1">
                  <span className="font-pixel-ui text-[10px] text-[#b8b2a2]">MIRA (SOLO 1P)</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleAimModeChange('mouse')}
                      className={`ui-focusable py-1.5 font-pixel-ui text-[11px] border-2 cursor-pointer ${
                        settings.aimMode === 'mouse'
                          ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                          : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                      }`}
                    >
                      MOUSE
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAimModeChange('nearest')}
                      className={`ui-focusable py-1.5 font-pixel-ui text-[11px] border-2 cursor-pointer ${
                        settings.aimMode === 'nearest'
                          ? 'bg-[#d9531e] border-[#ffaa5e] text-white'
                          : 'bg-[#12151e] border-[#32384b] text-[#9fa6b8] hover:text-white'
                      }`}
                    >
                      ALVO PRÓXIMO
                    </button>
                  </div>
                </div>
              </div>

              {/* Per-Player Keybinds ONLY (P1..P4) */}
              <div className="flex flex-col gap-2 border-t-2 border-[#2a3040] pt-3">
                <div className="flex items-center justify-between">
                  <span className="font-pixel-ui text-[10px] text-[#ffcf70]">CONTROLES</span>
                  <div className="flex items-center gap-1.5">
                    {[0, 1, 2, 3].map((idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setListeningKey(null);
                          setSelectedConfigPlayer(idx);
                        }}
                        className={`ui-focusable px-2.5 py-1 font-pixel-display text-[9px] border-2 cursor-pointer ${
                          selectedConfigPlayer === idx
                            ? 'bg-[#262c3d] border-[#ffcf70] text-white'
                            : 'bg-[#12151e] border-[#2e3447] text-[#9fa6b8] hover:text-white'
                        }`}
                      >
                        P{idx + 1}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5">
                  {KEY_ACTION_LABELS.map(({ field, label }) => {
                    const isListening =
                      listeningKey?.playerIndex === selectedConfigPlayer &&
                      listeningKey?.field === field;
                    const code = activePlayerKeys[field];
                    return (
                      <button
                        key={field}
                        type="button"
                        onClick={() =>
                          setListeningKey({ playerIndex: selectedConfigPlayer, field })
                        }
                        className={`ui-focusable py-2 px-1 flex flex-col items-center gap-1 border-2 cursor-pointer ${
                          isListening
                            ? 'bg-[#d9531e] border-[#ffd480] text-white'
                            : 'bg-[#12151e] border-[#32384b] text-[#ded6c3] hover:border-[#626d8a]'
                        }`}
                      >
                        <span className="font-pixel-ui text-[8px] text-[#9fa6b8] truncate max-w-full">
                          {label}
                        </span>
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
                data-default-focus="true"
                onClick={() => {
                  setListeningKey(null);
                  setShowSettings(false);
                }}
                className="ui-focusable mt-1 w-full py-3 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[12px] pixel-btn cursor-pointer whitespace-nowrap"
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
                  MENU INICIAL
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Round Clear (06:00) & Delayed Slide-Up Game Over Screen */}
        {showEndOverlay && (
          <div
            data-nav-scope="active"
            className="animate-darken-backdrop absolute inset-0 flex items-center justify-center px-4 py-4 z-30 overflow-y-auto"
          >
            <div className="animate-slide-up bg-[#181c26] px-6 sm:px-8 py-6 pixel-box flex flex-col items-center text-center w-full max-w-[540px] max-h-[92vh] overflow-y-auto">
              {hud.status === 'ROUND_CLEAR' ? (
                <>
                  <h2 className="font-pixel-display text-[20px] text-[#ffd466]">
                    06:00 · AMANHECEU!
                  </h2>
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

              {/* Active Map Seed + Copy Button */}
              {hud.activeSeed && (
                <div className="mt-3 w-full max-w-[340px] bg-[#12151e] border border-[#2a3040] px-3 py-2 flex items-center justify-between gap-2">
                  <span className="font-pixel-ui text-[10px] text-[#ded6c3] truncate">
                    SEED: <span className="text-[#ffcf70]">{hud.activeSeed}</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyDeathSeed}
                    className={`ui-focusable px-2.5 py-1 border font-pixel-ui text-[9px] cursor-pointer flex items-center gap-1 shrink-0 ${
                      seedCopied
                        ? 'bg-[#183825] border-[#52b878] text-[#9ef0bc]'
                        : 'bg-[#1c2230] border-[#3a435c] text-[#ded6c3] hover:text-white'
                    }`}
                  >
                    <PixelCopyIcon size={11} />
                    <span>{seedCopied ? 'COPIADA!' : 'COPIAR'}</span>
                  </button>
                </div>
              )}

              {/* Co-op Individual Scoreboard & Awards (Pixel Icons Only — Zero Emojis) */}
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
                            <span
                              style={{ color: theme.uiHex }}
                              className="font-pixel-display text-[9px]"
                            >
                              P{pl.id}
                            </span>
                            <span className="text-[#9fa6b8] flex items-center gap-2">
                              <span className="inline-flex items-center gap-1">
                                <PixelSkullIcon />
                                {pl.kills}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <PixelLogIcon small />
                                {pl.fuelDelivered}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <PixelHeart small filled />
                                {pl.revives}
                              </span>
                            </span>
                            <span className="text-[#ffd466] font-pixel-display text-[9px]">
                              {pl.score} PTS
                            </span>
                          </div>
                        );
                      })}
                  </div>

                  {hud.lastMatchSummary.awards.length > 0 && (
                    <div className="bg-[#12151e] border border-[#2a3040] p-2.5 flex flex-col gap-1.5">
                      <span className="font-pixel-ui text-[10px] text-[#ffcf70]">
                        PREMIAÇÕES DA PARTIDA
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {hud.lastMatchSummary.awards.map((aw) => {
                          const pInfo = hud.lastMatchSummary?.players.find(
                            (p) => p.id === aw.playerId
                          );
                          const theme = pInfo ? PLAYER_COLORS[pInfo.colorId] : PLAYER_COLORS.red;
                          return (
                            <div
                              key={aw.id}
                              className="bg-[#181c26] border border-[#2c3345] px-2 py-1 flex items-center justify-between gap-2"
                            >
                              <div className="flex flex-col">
                                <span className="font-pixel-ui text-[9px] text-[#ffcf70]">
                                  {aw.label}
                                </span>
                                <span className="font-pixel-ui text-[8px] text-[#9fa6b8]">
                                  {aw.detail}
                                </span>
                              </div>
                              <span
                                className="font-pixel-display text-[9px]"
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

              <div className="mt-5 flex flex-col gap-2.5 w-full max-w-[260px]">
                <button
                  type="button"
                  data-default-focus="true"
                  onClick={() => engineRef.current?.restartCurrentMode()}
                  className="ui-focusable px-7 py-3 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[12px] pixel-btn cursor-pointer whitespace-nowrap"
                >
                  JOGAR NOVAMENTE
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToTitle()}
                  className="ui-focusable px-6 py-2 bg-[#282e3d] text-[#d6d0c0] hover:text-white font-pixel-ui text-[11px] border-2 border-[#3c4459] cursor-pointer whitespace-nowrap"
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
