import React from 'react';
import { getGamepadButtonLabel } from '../game/gamepad';
import { tx } from '../game/i18n';
import { formatKeyCode } from '../game/settings';
import type { GameSettings, TutorialHudState, TutorialInputAction } from '../game/types';

interface TutorialOverlayProps {
  tutorial: TutorialHudState;
  settings: GameSettings;
  isMobile: boolean;
  clockText: string;
}

interface CutoutDef {
  id: TutorialInputAction;
  keys: string[];
  word: string;
  tilt: string;
}

function getCutoutsForDevice(
  tutorial: TutorialHudState,
  settings: GameSettings
): CutoutDef[] {
  if (tutorial.activeInputDevice === 'gamepad') {
    const bind = settings.gamepadBindings[0];
    const prof = settings.gamepadProfile;
    const shootLabel = getGamepadButtonLabel(bind?.shoot ?? 7, 'xbox', prof);
    const actionLabel = getGamepadButtonLabel(bind?.action ?? 2, 'xbox', prof);
    const emberLabel = getGamepadButtonLabel(bind?.useEmber ?? 3, 'xbox', prof);
    return [
      { id: 'move', keys: ['L'], word: tx('MOVER', 'MOVE'), tilt: '-rotate-1' },
      { id: 'shoot', keys: [shootLabel], word: tx('ATIRAR', 'SHOOT'), tilt: 'rotate-1' },
      { id: 'action', keys: [actionLabel], word: tx('AGIR', 'ACT'), tilt: '-rotate-1' },
      { id: 'ember', keys: [emberLabel], word: tx('BRASA', 'EMBER'), tilt: 'rotate-2' },
    ];
  }

  if (tutorial.activeInputDevice === 'touch') {
    return [
      { id: 'move', keys: ['◎'], word: tx('MOVER', 'MOVE'), tilt: '-rotate-1' },
      { id: 'shoot', keys: ['●'], word: tx('ATIRAR', 'SHOOT'), tilt: 'rotate-1' },
      { id: 'action', keys: ['✦'], word: tx('AGIR', 'ACT'), tilt: '-rotate-1' },
      { id: 'ember', keys: ['▲'], word: tx('BRASA', 'EMBER'), tilt: 'rotate-2' },
    ];
  }

  const p1 = settings.playerKeys[0];
  const moveLabel =
    p1?.up === 'KeyW' && p1?.left === 'KeyA' && p1?.down === 'KeyS' && p1?.right === 'KeyD'
      ? ['WASD', tx('SETAS', 'ARROWS')]
      : [
          `${formatKeyCode(p1?.up ?? 'KeyW')}${formatKeyCode(p1?.left ?? 'KeyA')}${formatKeyCode(p1?.down ?? 'KeyS')}${formatKeyCode(p1?.right ?? 'KeyD')}`,
        ];
  const shootLabel =
    settings.aimMode === 'mouse'
      ? ['LMB']
      : [formatKeyCode(p1?.shoot ?? 'Space')];
  const actionLabel =
    settings.aimMode === 'mouse'
      ? [formatKeyCode(p1?.action ?? 'KeyE'), 'RMB']
      : [formatKeyCode(p1?.action ?? 'KeyE')];
  const emberLabel = [formatKeyCode(p1?.useEmber ?? 'KeyQ')];

  return [
    { id: 'move', keys: moveLabel, word: tx('MOVER', 'MOVE'), tilt: '-rotate-1' },
    { id: 'shoot', keys: shootLabel, word: tx('ATIRAR', 'SHOOT'), tilt: 'rotate-1' },
    { id: 'action', keys: actionLabel, word: tx('AGIR', 'ACT'), tilt: '-rotate-1' },
    { id: 'ember', keys: emberLabel, word: tx('BRASA', 'EMBER'), tilt: 'rotate-2' },
  ];
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  tutorial,
  settings,
  isMobile,
  clockText,
}) => {
  const cutouts = getCutoutsForDevice(tutorial, settings);
  const showCutouts = tutorial.showControlsCard && tutorial.phase !== 'clock_intro';
  const showClockIntro =
    tutorial.phase === 'clock_intro' &&
    (tutorial.clockIntroPhase === 'center' || tutorial.clockIntroPhase === 'flying');

  let clockStyle: React.CSSProperties | undefined;
  if (showClockIntro) {
    if (tutorial.clockIntroPhase === 'center') {
      const pop =
        tutorial.clockIntroProgress < 0.16
          ? 0.5 + (tutorial.clockIntroProgress / 0.16) * 1.62
          : tutorial.clockIntroProgress < 0.28
            ? 2.12 - ((tutorial.clockIntroProgress - 0.16) / 0.12) * 0.12
            : 2;
      clockStyle = {
        left: '50%',
        top: '50%',
        transform: `translate(-50%, -50%) scale(${pop.toFixed(3)}) rotate(1deg)`,
        opacity: Math.min(1, tutorial.clockIntroProgress / 0.12),
      };
    } else {
      const t = easeInOutCubic(Math.max(0, Math.min(1, tutorial.clockIntroProgress)));
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
      // Target matches the top-right HUD clock anchor (top-3 right-3)
      const targetDx = vw * 0.5 - 52;
      const targetDy = -(vh * 0.5 - 26);
      const scale = 2 - t;
      clockStyle = {
        left: '50%',
        top: '50%',
        transform: `translate(calc(-50% + ${(targetDx * t).toFixed(1)}px), calc(-50% + ${(targetDy * t).toFixed(1)}px)) scale(${scale.toFixed(3)}) rotate(1deg)`,
        opacity: 1,
      };
    }
  }

  return (
    <>
      {showCutouts && (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-30 flex items-center justify-center gap-2 sm:gap-2.5 flex-wrap max-w-[94vw] transition-opacity duration-300 ${
            isMobile ? 'top-3' : 'bottom-4'
          }`}
        >
          {cutouts.map((item) => {
            const done = tutorial.usedInputs[item.id];
            return (
              <div
                key={item.id}
                className={`relative px-2.5 py-1.5 bg-[#f7ebd0] text-[#050608] border-[2.5px] border-[#050608] shadow-[3px_3px_0_#050608] flex flex-col items-center gap-0.5 transition-all duration-200 ${
                  item.tilt
                } ${done ? 'opacity-50 scale-[0.95]' : 'opacity-100'}`}
              >
                <div className="flex items-center gap-1">
                  {item.keys.map((k) => (
                    <span
                      key={k}
                      className="px-1.5 py-0.5 bg-[#0f131d] text-[#ffd466] border border-[#050608] font-pixel-display text-[8px] leading-none"
                    >
                      {k}
                    </span>
                  ))}
                </div>
                <span className="font-pixel-ui text-[7.5px] tracking-wider leading-none text-[#050608] pt-0.5">
                  {item.word}
                </span>

                {/* Hand-inked strikethrough slash once the player uses this control */}
                <svg
                  className={`pointer-events-none absolute inset-0 w-full h-full transition-all duration-200 ${
                    done ? 'opacity-100 scale-100' : 'opacity-0 scale-75'
                  }`}
                  viewBox="0 0 100 60"
                  preserveAspectRatio="none"
                >
                  <line
                    x1="6"
                    y1="52"
                    x2="94"
                    y2="8"
                    stroke="#050608"
                    strokeWidth="6"
                    strokeLinecap="square"
                  />
                  <line
                    x1="8"
                    y1="50"
                    x2="92"
                    y2="10"
                    stroke="#e63946"
                    strokeWidth="2"
                    strokeLinecap="square"
                  />
                </svg>
              </div>
            );
          })}
        </div>
      )}

      {showClockIntro && (
        <div
          aria-hidden="true"
          style={clockStyle}
          className="pointer-events-none fixed z-50 comic-hud-chip px-2.5 py-0.5 font-comic-display text-[20px] sm:text-[23px] leading-none tracking-wider bg-[#f7ebd0] text-[#050608] shadow-[4px_4px_0_#050608] will-change-transform"
        >
          {clockText || '21:00'}
        </div>
      )}
    </>
  );
};
