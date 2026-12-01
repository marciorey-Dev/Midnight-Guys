import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/engine';
import {
  DURATION_OPTIONS,
  formatKeyCode,
  getDefaultSettings,
  loadSettings,
  PLAYER_COLOR_LIST,
  PLAYER_COLORS,
  saveSettings,
} from './game/settings';
import { AimMode, GameSettings, HudSnapshot, PlayerColorId, PlayerKeybinds } from './game/types';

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
];

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const dpadRef = useRef<HTMLDivElement | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [showSettings, setShowSettings] = useState(false);
  const [selectedConfigPlayer, setSelectedConfigPlayer] = useState(0);
  const [listeningKey, setListeningKey] = useState<{
    playerIndex: number;
    field: keyof PlayerKeybinds;
  } | null>(null);

  const [isMobile, setIsMobile] = useState<boolean>(() => detectMobileDevice());
  const [activeDir, setActiveDir] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [shootHeld, setShootHeld] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>({
    status: 'TITLE',
    players: [
      { id: 1, colorId: 'red', hp: 5, maxHp: 5, alive: true, carriedItems: 0 },
    ],
    fireLevel: 6,
    itemProgress: 0,
    clockText: '12:00 PM',
    kills: 0,
    itemsCollected: 0,
    muted: false,
  });

  // Sync settings changes to engine & localStorage
  useEffect(() => {
    saveSettings(settings);
    engineRef.current?.applySettings(settings);
  }, [settings]);

  // Listen for key remapping when waiting on a key slot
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

    const computeVirtualSize = () => {
      const aspect = window.innerWidth / Math.max(1, window.innerHeight);
      const vh = 270;
      const vw = Math.max(340, Math.min(620, Math.round(vh * aspect)));
      return { vw, vh };
    };

    const { vw, vh } = computeVirtualSize();
    canvas.width = vw;
    canvas.height = vh;

    const engine = new GameEngine(vw, vh, loadSettings(), setHud);
    engine.isTouchMode = detectMobileDevice();
    engineRef.current = engine;

    const handleResize = () => {
      const { vw: nw, vh: nh } = computeVirtualSize();
      canvas.width = nw;
      canvas.height = nh;
      engine.resize(nw, nh);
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

  const updatePointerPos = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;
    const rect = canvas.getBoundingClientRect();
    engine.mouseX = ((clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    engine.mouseY = ((clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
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
      // When co-op (>1 player) is enabled, default aiming to closest target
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

  const handleResetDefaults = () => {
    setListeningKey(null);
    setSelectedConfigPlayer(0);
    setSettings(getDefaultSettings());
  };

  const isPlaying = hud.status === 'PLAYING';
  const isCoop = hud.players.length > 1;
  const activePlayerConfig = settings.players[selectedConfigPlayer] ?? settings.players[0];

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#05070a] touch-none select-none">
      <canvas
        ref={canvasRef}
        onPointerMove={(e) => {
          updatePointerPos(e.clientX, e.clientY);
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          updatePointerPos(e.clientX, e.clientY);
          if (e.pointerType !== 'touch' && engineRef.current) {
            engineRef.current.mouseDown = true;
          }
        }}
        onPointerUp={(e) => {
          if (e.pointerType !== 'touch' && engineRef.current) {
            engineRef.current.mouseDown = false;
          }
        }}
        onPointerCancel={() => {
          if (engineRef.current) {
            engineRef.current.mouseDown = false;
          }
        }}
        onMouseLeave={() => {
          if (!isMobile && engineRef.current) {
            engineRef.current.mouseDown = false;
          }
        }}
        onContextMenu={(e) => e.preventDefault()}
        className={`pixel-canvas block w-full h-full touch-none ${
          isPlaying && !isMobile && settings.aimMode === 'mouse' && settings.playerCount === 1
            ? 'cursor-none'
            : 'cursor-default'
        }`}
      />

      {/* Minimalist Top-Left HUD */}
      {hud.status !== 'TITLE' && (
        <div className="pointer-events-none absolute top-4 left-5 flex flex-col gap-2">
          {/* Solo 1P hearts */}
          {!isCoop && hud.players[0] && (
            <div className="flex items-center gap-1.5" aria-label={`Vida ${hud.players[0].hp} de ${hud.players[0].maxHp}`}>
              {Array.from({ length: hud.players[0].maxHp }).map((_, i) => (
                <PixelHeart key={i} filled={i < hud.players[0].hp} />
              ))}
            </div>
          )}

          {/* Co-op compact per-player colored hearts */}
          {isCoop && (
            <div className="flex flex-col gap-1">
              {hud.players.map((pl) => {
                const theme = PLAYER_COLORS[pl.colorId] ?? PLAYER_COLORS.red;
                return (
                  <div
                    key={pl.id}
                    className={`flex items-center gap-1.5 ${pl.alive ? '' : 'opacity-45'}`}
                  >
                    <span
                      className="font-pixel-display text-[9px] leading-none drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]"
                      style={{ color: theme.uiHex }}
                    >
                      J{pl.id}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: pl.maxHp }).map((_, i) => (
                        <PixelHeart key={i} filled={i < pl.hp} small />
                      ))}
                    </div>
                    {pl.carriedItems > 0 && (
                      <span className="font-pixel-ui text-[10px] leading-none text-[#f2d08a] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)] ml-1">
                        ×{pl.carriedItems}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-2.5 mt-0.5">
            <div className="flex items-center gap-1.5" aria-label={`Luz da fogueira nível ${hud.fireLevel} de 6`}>
              <PixelFlame level={hud.fireLevel} />
              <span className="font-pixel-display text-[13px] leading-none text-[#ffcf70] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                {hud.fireLevel}
              </span>
            </div>

            {/* 3-item campfire progress pip counter */}
            <div className="flex items-center gap-1" aria-label={`Fogueira ${hud.itemProgress} de 3`}>
              {[0, 1, 2].map((pip) => (
                <span
                  key={pip}
                  className={`inline-block w-2.5 h-2.5 border border-[#120d0a] shadow-[0_2px_0_rgba(0,0,0,0.85)] ${
                    pip < hud.itemProgress ? 'bg-[#d98a2b]' : 'bg-[#262b38]/80'
                  }`}
                />
              ))}
            </div>

            {!isCoop && hud.players[0]?.carriedItems > 0 && (
              <div className="flex items-center gap-1 ml-1" aria-label={`${hud.players[0].carriedItems} itens coletados`}>
                <PixelLogIcon />
                <span className="font-pixel-ui text-[12px] leading-none text-[#f2d08a] drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]">
                  ×{hud.players[0].carriedItems}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Minimalist Top-Right HUD: 12PM -> 06AM Clock + Sound + Mobile Pause */}
      <div className="absolute top-4 right-5 flex items-center gap-2.5">
        {hud.status !== 'TITLE' && (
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
            className="absolute bottom-5 left-5 grid grid-cols-3 grid-rows-3 gap-1 w-[142px] h-[142px] touch-none opacity-85"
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
            className={`absolute bottom-7 right-6 w-[76px] h-[76px] border-2 font-pixel-display text-[10px] tracking-tight touch-none select-none ${
              shootHeld
                ? 'bg-[#ff7235] border-[#ffd480] text-white translate-y-0.5'
                : 'bg-[#d9531e]/90 border-[#ffaa5e] text-[#fff8e7]'
            } shadow-[0_4px_0_#260d04]`}
          >
            ATIRAR
          </button>
        </>
      )}

      {/* Title Screen Overlay */}
      {hud.status === 'TITLE' && !showSettings && (
        <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center bg-black/25">
          <div className="flex flex-col items-center max-w-md">
            <h1 className="font-pixel-display text-[26px] sm:text-[36px] leading-tight text-[#ffcf70] drop-shadow-[0_4px_0_#240e04]">
              MIDNIGHT GUYS
            </h1>
            <p className="mt-4 font-pixel-ui text-[13px] sm:text-[14px] text-[#ded6c3] drop-shadow-[0_2px_0_rgba(0,0,0,0.9)]">
              Leve lenha e restos à fogueira até 06AM
            </p>

            <div className="mt-8 flex flex-col gap-3 w-full max-w-[240px]">
              <button
                type="button"
                onClick={() => engineRef.current?.startNewGame()}
                className="w-full px-8 py-3.5 bg-[#d9531e] text-[#fff8e7] font-pixel-display text-[14px] tracking-wide pixel-btn cursor-pointer whitespace-nowrap"
              >
                JOGAR
              </button>
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="w-full px-6 py-2.5 bg-[#181c26]/90 text-[#d6d0c0] hover:text-white font-pixel-ui text-[12px] border-2 border-[#3c4459] cursor-pointer whitespace-nowrap"
              >
                CONFIGURAÇÕES
              </button>
            </div>

            <p className="mt-6 font-pixel-ui text-[11px] text-[#9b9589] tracking-wide drop-shadow-[0_2px_0_rgba(0,0,0,0.9)]">
              {settings.playerCount > 1
                ? `CO-OP ${settings.playerCount}P · ${settings.durationMinutes} MIN`
                : isMobile
                  ? `D-PAD · ATIRAR · ${settings.durationMinutes} MIN`
                  : `${settings.aimMode === 'mouse' ? 'MOUSE' : 'ALVO PRÓXIMO'} · ${settings.durationMinutes} MIN · ESC PAUSA`}
            </p>
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {hud.status === 'PAUSED' && !showSettings && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 px-6">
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
                onClick={() => engineRef.current?.startNewGame()}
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

      {/* Settings Screen Modal */}
      {showSettings && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/75 px-4 py-4 overflow-y-auto">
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

            {/* Per-Player Color & Keybind Mapping */}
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

              {/* Color Picker for Selected Player */}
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

              {/* Keybind Mapper for Selected Player */}
              <div className="grid grid-cols-5 gap-1.5 mt-1">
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
                      <span className="font-pixel-ui text-[9px] text-[#9fa6b8]">{label}</span>
                      <span className="font-pixel-display text-[9px] leading-none truncate max-w-full">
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

      {/* Round Clear (06:00 AM) Overlay */}
      {hud.status === 'ROUND_CLEAR' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/45 px-6">
          <div className="bg-[#181c26] px-8 py-7 pixel-box flex flex-col items-center text-center min-w-[290px]">
            <h2 className="font-pixel-display text-[20px] text-[#ffd466]">06:00 AM</h2>
            <p className="mt-3 font-pixel-ui text-[13px] text-[#ded6c3]">
              {isCoop ? 'O grupo sobreviveu à noite' : 'Você sobreviveu à noite'}
            </p>
            <div className="mt-4 font-pixel-ui text-[12px] text-[#9fa6b8]">
              {hud.kills} zumbis · {hud.itemsCollected} itens
            </div>
            <div className="mt-6 flex flex-col gap-2.5 w-full">
              <button
                type="button"
                onClick={() => engineRef.current?.startNewGame()}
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

      {/* Game Over Overlay */}
      {hud.status === 'GAME_OVER' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/65 px-6">
          <div className="bg-[#181c26] px-8 py-7 pixel-box flex flex-col items-center text-center min-w-[290px]">
            <h2 className="font-pixel-display text-[18px] text-[#e05248]">FIM DE JOGO</h2>
            <p className="mt-3 font-pixel-ui text-[13px] text-[#ded6c3]">
              Caiu às {hud.clockText}
            </p>
            <div className="mt-4 font-pixel-ui text-[12px] text-[#9fa6b8]">
              {hud.kills} zumbis · {hud.itemsCollected} itens
            </div>
            <div className="mt-6 flex flex-col gap-2.5 w-full">
              <button
                type="button"
                onClick={() => engineRef.current?.startNewGame()}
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
    </main>
  );
}
