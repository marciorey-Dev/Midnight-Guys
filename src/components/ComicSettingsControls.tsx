import React, { useEffect, useRef, useState } from 'react';

interface ComicMeterBarProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  segments?: number;
  muted?: boolean;
  lightSurface?: boolean;
  onChange: (next: number) => void;
  ariaLabel: string;
}

/**
 * Segmented comic VU-meter slider that supports click, drag, touch, and keyboard arrows.
 */
export function ComicMeterBar({
  value,
  min,
  max,
  step = 5,
  segments = 12,
  muted = false,
  lightSurface = false,
  onChange,
  ariaLabel,
}: ComicMeterBarProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const clamped = Math.max(min, Math.min(max, value));
  const ratio = max > min ? (clamped - min) / (max - min) : 0;
  const activeCount = Math.round(ratio * segments);

  const applyClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const raw = (clientX - rect.left) / Math.max(1, rect.width);
    const bounded = Math.max(0, Math.min(1, raw));
    const target = min + bounded * (max - min);
    const stepped = Math.round(target / step) * step;
    onChange(Math.max(min, Math.min(max, stepped)));
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={clamped}
      onPointerDown={(e) => {
        draggingRef.current = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
        applyClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        applyClientX(e.clientX);
      }}
      onPointerUp={(e) => {
        draggingRef.current = false;
        try {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        } catch {}
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault();
          onChange(Math.max(min, clamped - step));
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault();
          onChange(Math.min(max, clamped + step));
        }
      }}
      className={`ui-focusable flex items-center gap-[3px] p-1.5 select-none touch-none cursor-pointer border-2 border-[#050608] ${
        lightSurface ? 'bg-[#dfd0ad]' : 'bg-[#090c14]'
      }`}
    >
      {Array.from({ length: segments }, (_, i) => {
        const isLit = !muted && i < activeCount;
        const pct = (i + 1) / segments;
        const litColor =
          pct >= 0.85 ? '#ff5521' : pct >= 0.55 ? '#ff8b21' : '#ffd466';
        return (
          <div
            key={i}
            className="flex-1 transition-all duration-100 border border-[#050608]"
            style={{
              height: `${12 + Math.round((i / Math.max(1, segments - 1)) * 7)}px`,
              backgroundColor: isLit
                ? litColor
                : lightSurface
                  ? '#c6b58f'
                  : '#1b2131',
              boxShadow: isLit ? 'inset 0 2px 0 rgba(255,255,255,0.35)' : undefined,
            }}
          />
        );
      })}
    </div>
  );
}

interface ComicSwitchCardProps {
  label: string;
  active: boolean;
  onToggle: () => void;
  icon: React.ReactNode;
  accentHex?: string;
  effect?: 'shake' | 'pulse' | 'fps' | 'none';
  onLabel?: string;
  offLabel?: string;
  compact?: boolean;
}

/**
 * Icon-led physical comic stamp toggle with micro-feedback on activation.
 */
export function ComicSwitchCard({
  label,
  active,
  onToggle,
  icon,
  accentHex = '#ffd466',
  effect = 'none',
  onLabel = 'ON',
  offLabel = 'OFF',
  compact = false,
}: ComicSwitchCardProps) {
  const [animRev, setAnimRev] = useState(0);
  const prevActiveRef = useRef(active);

  useEffect(() => {
    if (active && !prevActiveRef.current) {
      setAnimRev((r) => r + 1);
    }
    prevActiveRef.current = active;
  }, [active]);

  const cardAnimClass =
    animRev > 0 && active
      ? effect === 'shake'
        ? 'comic-card-shake'
        : effect === 'pulse'
          ? 'comic-card-pulse'
          : ''
      : '';

  return (
    <button
      key={`${label}-${animRev}`}
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      className={`ui-focusable relative border-[3px] border-[#050608] shadow-[3px_3px_0_#050608] cursor-pointer flex ${
        compact
          ? 'flex-col items-center justify-center gap-1.5 py-2.5 px-2 min-h-[68px]'
          : 'items-center justify-between gap-2 px-3 py-2.5'
      } transition-colors ${cardAnimClass} ${
        active
          ? 'bg-[#1f293d] text-[#fff8e7]'
          : 'bg-[#0f131d] text-[#8d96aa] hover:text-[#e6dcc4]'
      }`}
    >
      <div className={`flex items-center gap-2 ${compact ? 'flex-col gap-1' : ''}`}>
        <span
          className="flex items-center justify-center"
          style={{ color: active ? accentHex : '#646d82' }}
        >
          {icon}
        </span>
        <span className="font-pixel-ui text-[8.5px] sm:text-[9px] leading-tight tracking-wide text-center">
          {label}
        </span>
      </div>

      {effect === 'fps' && active && (
        <span className="absolute top-1 right-1 px-1 py-[1px] bg-[#050608] border border-[#ffd466] font-pixel-display text-[6.5px] text-[#ffd466] tabular-nums">
          60
        </span>
      )}

      <span
        className={`px-1.5 py-0.5 font-pixel-display text-[7px] leading-none shrink-0 ${
          active
            ? `comic-stamp-on text-[#050608] ${animRev > 0 ? 'comic-stamp-slam' : ''}`
            : 'comic-stamp-off bg-[#181d2b] text-[#6d768a]'
        }`}
        style={active ? { backgroundColor: accentHex } : undefined}
      >
        {active ? onLabel : offLabel}
      </span>
    </button>
  );
}

/**
 * Miniature live preview inside the Scale panel so players feel the HUD size change immediately.
 */
export function ComicScalePreview({ scale }: { scale: number }) {
  const clampedPreview = Math.max(0.65, Math.min(1.25, scale));
  return (
    <div className="h-[38px] px-2.5 bg-[#0e121b] border-2 border-[#050608] flex items-center justify-center overflow-hidden shrink-0">
      <div
        className="flex items-center gap-1 transition-transform duration-150"
        style={{ transform: `scale(${clampedPreview})` }}
      >
        <span className="inline-block w-2.5 h-2.5 bg-[#ff4d4d] border border-[#050608]" />
        <span className="inline-block w-2.5 h-2.5 bg-[#ff4d4d] border border-[#050608]" />
        <span className="font-pixel-display text-[7px] text-[#ffd466] ml-0.5">HUD</span>
      </div>
    </div>
  );
}
