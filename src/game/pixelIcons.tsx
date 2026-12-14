import { useEffect, useRef, useState } from 'react';
import {
  drawEditorToolIcon,
  drawWeaponIcon,
  getCharacterCardPortraitPath,
  subscribeRemasterAssetsReady,
} from './sprites';
import { EditorTool, EnemyKind, PlayerColorId, WeaponId } from './types';

export function PixelHeart({
  filled,
  small = false,
  size,
  colorId = 'red',
}: {
  filled: boolean;
  small?: boolean;
  size?: number;
  colorId?: PlayerColorId;
}) {
  const w = size ?? (small ? 16 : 22);
  const h = size ? Math.round((size * 8) / 9) : small ? 14 : 20;

  const fillHex =
    colorId === 'blue'
      ? '#4f94f0'
      : colorId === 'green'
        ? '#47bd6b'
        : colorId === 'gold'
          ? '#f2c238'
          : colorId === 'jessica'
            ? '#ff7648'
            : colorId === 'asriel'
              ? '#9fb8d4'
              : colorId === 'couda'
                ? '#2ee0c5'
                : colorId === 'mike'
                  ? '#f08224'
                  : colorId === 'jade'
                    ? '#b954eb'
                    : colorId === 'rin'
                      ? '#d9344f'
                      : '#e0533c';

  const hiHex =
    colorId === 'blue'
      ? '#9bc5ff'
      : colorId === 'green'
        ? '#9af2b4'
        : colorId === 'gold'
          ? '#ffeb99'
          : colorId === 'jessica'
            ? '#ffc4ad'
            : colorId === 'asriel'
              ? '#dcebff'
              : colorId === 'couda'
                ? '#a3fff0'
                : colorId === 'mike'
                  ? '#ffd09c'
                  : colorId === 'jade'
                    ? '#eabaff'
                    : colorId === 'rin'
                      ? '#ff9cae'
                      : '#ff9494';

  return (
    <svg
      width={w}
      height={h}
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
          <path d="M1 1h2v1h1v1h1V2h1V1h2v3H7v1H6v1H5v1H4V6H3V5H2V4H1V1z" fill={fillHex} />
          <rect x="2" y="2" width="1" height="1" fill={hiHex} />
        </>
      ) : (
        <path d="M1 1h2v1h1v1h1V2h1V1h2v3H7v1H6v1H5v1H4V6H3V5H2V4H1V1z" fill="#2a3040" />
      )}
    </svg>
  );
}

export function PixelFlame({ level, size }: { level: number; size?: number }) {
  const hot = level >= 4;
  const low = level <= 2;
  const w = size ?? 16;
  const h = size ? Math.round((size * 9) / 8) : 18;
  return (
    <svg
      width={w}
      height={h}
      viewBox="0 0 8 9"
      className="shrink-0 drop-shadow-[0_2px_0_rgba(0,0,0,0.85)]"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path
        d="M4 0h1v2h1v1h1v2h1v2H7v1H6v1H2V8H1V7H0V5h1V3h1V2h1V1h1V0z"
        fill={low ? '#a63317' : '#e05319'}
      />
      <path d="M3 3h2v1h1v3H5v1H3V7H2V4h1V3z" fill={low ? '#e06c24' : '#ffa726'} />
      {!low && <rect x="3" y="5" width="2" height="2" fill={hot ? '#fff7ad' : '#ffe066'} />}
    </svg>
  );
}

export function PixelLogIcon({ small = false, size }: { small?: boolean; size?: number }) {
  const w = size ?? (small ? 11 : 14);
  const h = size ? Math.round((size * 6) / 7) : small ? 9 : 12;
  return (
    <svg
      width={w}
      height={h}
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

export function PixelEmberIcon({ size = 11 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 6 6" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="1" y="1" width="4" height="4" fill="#ff771c" />
      <rect x="2" y="2" width="2" height="2" fill="#fff099" />
    </svg>
  );
}

export function PixelMatchIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 7 7"
      className="shrink-0 drop-shadow-[0_2px_0_rgba(0,0,0,0.85)]"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="1" y="4" width="1" height="2" fill="#c79e65" />
      <rect x="2" y="3" width="1" height="2" fill="#e0b879" />
      <rect x="3" y="2" width="1" height="2" fill="#c79e65" />
      <rect x="4" y="1" width="2" height="2" fill="#e0432b" />
      <rect x="5" y="1" width="1" height="1" fill="#ff9f59" />
    </svg>
  );
}

export function PixelCharcoalIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 7 6"
      className="shrink-0 drop-shadow-[0_2px_0_rgba(0,0,0,0.85)]"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="1" y="1" width="5" height="4" fill="#171921" />
      <rect x="0" y="2" width="7" height="2" fill="#232630" />
      <rect x="2" y="1" width="2" height="2" fill="#3a3f4e" />
      <rect x="4" y="3" width="1" height="1" fill="#ff6b24" />
    </svg>
  );
}

export function PixelMotoPartIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 8 7"
      className="shrink-0 drop-shadow-[0_2px_0_rgba(0,0,0,0.85)]"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="1" y="1" width="5" height="5" fill="#465061" />
      <rect x="2" y="0" width="3" height="7" fill="#6f7b91" />
      <rect x="0" y="2" width="7" height="3" fill="#6f7b91" />
      <rect x="2" y="2" width="3" height="3" fill="#1d222b" />
      <rect x="3" y="3" width="1" height="1" fill="#d97736" />
      <rect x="5" y="4" width="3" height="2" fill="#b45a28" />
    </svg>
  );
}

export function PixelBoneFuelIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 8 6"
      className="shrink-0 drop-shadow-[0_2px_0_rgba(0,0,0,0.85)]"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="2" height="2" fill="#d6d0be" />
      <rect x="0" y="4" width="2" height="2" fill="#b8b09c" />
      <rect x="6" y="0" width="2" height="2" fill="#d6d0be" />
      <rect x="6" y="4" width="2" height="2" fill="#b8b09c" />
      <rect x="1" y="2" width="6" height="2" fill="#f0ead8" />
      <rect x="2" y="2" width="4" height="1" fill="#ffffff" />
    </svg>
  );
}

export function PixelTorchIcon({ size = 10 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={Math.round((size * 7) / 5)}
      viewBox="0 0 5 7"
      className="shrink-0"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="2" y="3" width="1" height="4" fill="#8a5129" />
      <rect x="1" y="1" width="3" height="2" fill="#ff771c" />
      <rect x="2" y="1" width="1" height="1" fill="#fff099" />
    </svg>
  );
}

export function PixelSkullIcon({ size = 11 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 6 6" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="1" y="0" width="4" height="4" fill="#cfc8b0" />
      <rect x="2" y="4" width="2" height="2" fill="#9e9782" />
      <rect x="1" y="2" width="1" height="1" fill="#181c26" />
      <rect x="4" y="2" width="1" height="1" fill="#181c26" />
    </svg>
  );
}

export function PixelPlayIcon({ size = 10 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 6 7" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="0" y="0" width="2" height="7" fill="currentColor" />
      <rect x="2" y="1" width="2" height="5" fill="currentColor" />
      <rect x="4" y="2" width="2" height="3" fill="currentColor" />
    </svg>
  );
}

export function PixelTrashIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 9" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="2" y="0" width="4" height="1" fill="currentColor" />
      <rect x="0" y="1" width="8" height="1" fill="currentColor" />
      <rect x="1" y="2" width="6" height="7" fill="currentColor" />
      <rect x="2" y="3" width="1" height="5" fill="#26181c" />
      <rect x="5" y="3" width="1" height="5" fill="#26181c" />
    </svg>
  );
}

export function PixelSaveIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M0 0h6l2 2v6H0V0z" fill="currentColor" />
      <rect x="2" y="0" width="3" height="3" fill="#181c26" />
      <rect x="3" y="0" width="1" height="2" fill="currentColor" />
      <rect x="2" y="5" width="4" height="3" fill="#181c26" />
    </svg>
  );
}

export function PixelDiceIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="0" y="0" width="8" height="8" fill="currentColor" />
      <rect x="1" y="1" width="6" height="6" fill="#142119" />
      <rect x="2" y="2" width="1" height="1" fill="currentColor" />
      <rect x="5" y="2" width="1" height="1" fill="currentColor" />
      <rect x="3" y="3" width="2" height="2" fill="currentColor" />
      <rect x="2" y="5" width="1" height="1" fill="currentColor" />
      <rect x="5" y="5" width="1" height="1" fill="currentColor" />
    </svg>
  );
}

export function PixelFolderIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 7" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="0" y="0" width="3" height="1" fill="currentColor" />
      <rect x="0" y="1" width="8" height="6" fill="currentColor" />
      <rect x="1" y="2" width="6" height="1" fill="#181c26" />
    </svg>
  );
}

export function PixelUndoIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="2" y="1" width="1" height="3" fill="currentColor" />
      <rect x="1" y="2" width="6" height="1" fill="currentColor" />
      <rect x="0" y="2" width="1" height="1" fill="currentColor" />
      <rect x="6" y="3" width="1" height="3" fill="currentColor" />
      <rect x="2" y="5" width="5" height="1" fill="currentColor" />
    </svg>
  );
}

export function PixelRedoIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="5" y="1" width="1" height="3" fill="currentColor" />
      <rect x="1" y="2" width="6" height="1" fill="currentColor" />
      <rect x="7" y="2" width="1" height="1" fill="currentColor" />
      <rect x="1" y="3" width="1" height="3" fill="currentColor" />
      <rect x="1" y="5" width="5" height="1" fill="currentColor" />
    </svg>
  );
}

export function PixelCopyIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="1" y="0" width="5" height="5" fill="#9fa6b8" />
      <rect x="2" y="1" width="3" height="3" fill="#181c26" />
      <rect x="3" y="3" width="4" height="5" fill="currentColor" />
      <rect x="4" y="4" width="2" height="3" fill="#181c26" />
    </svg>
  );
}

export function PixelGearIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      {/* Cardinal teeth */}
      <rect x="5" y="0" width="2" height="2" fill="currentColor" />
      <rect x="5" y="10" width="2" height="2" fill="currentColor" />
      <rect x="0" y="5" width="2" height="2" fill="currentColor" />
      <rect x="10" y="5" width="2" height="2" fill="currentColor" />
      {/* Diagonal teeth */}
      <rect x="1" y="1" width="2" height="2" fill="currentColor" />
      <rect x="9" y="1" width="2" height="2" fill="currentColor" />
      <rect x="1" y="9" width="2" height="2" fill="currentColor" />
      <rect x="9" y="9" width="2" height="2" fill="currentColor" />
      {/* Outer ring */}
      <rect x="3" y="2" width="6" height="8" fill="currentColor" />
      <rect x="2" y="3" width="8" height="6" fill="currentColor" />
      {/* Top-left highlight bevel */}
      <rect x="5" y="0" width="2" height="1" fill="#ffffff" opacity="0.35" />
      <rect x="1" y="1" width="2" height="1" fill="#ffffff" opacity="0.3" />
      <rect x="3" y="2" width="5" height="1" fill="#ffffff" opacity="0.28" />
      <rect x="2" y="3" width="1" height="5" fill="#ffffff" opacity="0.22" />
      {/* Bottom-right shadow bevel */}
      <rect x="3" y="9" width="6" height="1" fill="#000000" opacity="0.3" />
      <rect x="9" y="3" width="1" height="6" fill="#000000" opacity="0.25" />
      {/* Center bore & axle collar */}
      <rect x="4" y="4" width="4" height="4" fill="#131e18" />
      <rect x="5" y="5" width="2" height="2" fill="currentColor" opacity="0.3" />
    </svg>
  );
}

export function PixelMoveIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="1" y="0" width="1" height="7" fill="currentColor" />
      <rect x="2" y="1" width="1" height="5" fill="currentColor" />
      <rect x="3" y="2" width="1" height="3" fill="currentColor" />
      <rect x="4" y="3" width="2" height="2" fill="currentColor" />
      <rect x="6" y="4" width="1" height="1" fill="currentColor" />
      <rect x="3" y="5" width="1" height="2" fill="currentColor" />
      <rect x="4" y="6" width="1" height="2" fill="currentColor" />
    </svg>
  );
}

export function PixelRotateAxisIcon({
  axis,
  size = 12,
}: {
  axis: 'horizontal' | 'vertical';
  size?: number;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      {axis === 'horizontal' ? (
        <>
          <rect x="0" y="3" width="8" height="2" fill="currentColor" />
          <rect x="1" y="2" width="1" height="4" fill="currentColor" />
          <rect x="6" y="2" width="1" height="4" fill="currentColor" />
        </>
      ) : (
        <>
          <rect x="3" y="0" width="2" height="8" fill="currentColor" />
          <rect x="2" y="1" width="4" height="1" fill="currentColor" />
          <rect x="2" y="6" width="4" height="1" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

export function PixelArrow({ dir }: { dir: 'up' | 'down' | 'left' | 'right' }) {
  return (
    <svg width="10" height="10" viewBox="0 0 5 5" shapeRendering="crispEdges" aria-hidden="true">
      {dir === 'up' && (
        <>
          <rect x="2" y="1" width="1" height="1" fill="currentColor" />
          <rect x="1" y="2" width="3" height="1" fill="currentColor" />
          <rect x="0" y="3" width="5" height="1" fill="currentColor" />
        </>
      )}
      {dir === 'down' && (
        <>
          <rect x="0" y="1" width="5" height="1" fill="currentColor" />
          <rect x="1" y="2" width="3" height="1" fill="currentColor" />
          <rect x="2" y="3" width="1" height="1" fill="currentColor" />
        </>
      )}
      {dir === 'left' && (
        <>
          <rect x="1" y="2" width="1" height="1" fill="currentColor" />
          <rect x="2" y="1" width="1" height="3" fill="currentColor" />
          <rect x="3" y="0" width="1" height="5" fill="currentColor" />
        </>
      )}
      {dir === 'right' && (
        <>
          <rect x="1" y="0" width="1" height="5" fill="currentColor" />
          <rect x="2" y="1" width="1" height="3" fill="currentColor" />
          <rect x="3" y="2" width="1" height="1" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

export function CharacterPortrait({
  colorId,
  className = 'w-[58px] h-[58px]',
}: {
  colorId: PlayerColorId;
  className?: string;
}) {
  return (
    <img
      src={getCharacterCardPortraitPath(colorId)}
      alt=""
      draggable={false}
      loading="eager"
      decoding="sync"
      style={{ imageRendering: 'pixelated' }}
      className={`object-contain object-bottom select-none pointer-events-none ${className}`}
      aria-hidden="true"
    />
  );
}

export function WeaponIconPreview({
  weaponId,
  size = 32,
  className,
}: {
  weaponId: WeaponId;
  size?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [remasterRev, setRemasterRev] = useState(0);

  useEffect(() => {
    return subscribeRemasterAssetsReady(() => setRemasterRev((r) => r + 1));
  }, []);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawWeaponIcon(ctx, weaponId, canvas.width, canvas.height);
  }, [weaponId, remasterRev]);

  return (
    <canvas
      ref={ref}
      width={128}
      height={88}
      style={
        className
          ? undefined
          : { width: size, height: Math.round((size * 44) / 64) }
      }
      className={className ? `pixel-canvas shrink-0 ${className}` : 'pixel-canvas shrink-0'}
      aria-hidden="true"
    />
  );
}

export function EditorSpritePreview({
  tool,
  zombieKind = 'normal',
  weaponId = 'starter',
  chestMode = 'random',
}: {
  tool: EditorTool;
  zombieKind?: EnemyKind;
  weaponId?: WeaponId;
  chestMode?: 'empty' | 'random' | 'specific';
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawEditorToolIcon(ctx, tool, canvas.width, zombieKind, weaponId, chestMode);
  }, [tool, zombieKind, weaponId, chestMode]);

  return (
    <canvas
      ref={ref}
      width={40}
      height={40}
      className="pixel-canvas w-[38px] h-[38px]"
      aria-hidden="true"
    />
  );
}

export function PixelStarIcon({
  filled,
  size = 18,
  redLine = false,
}: {
  filled: boolean;
  size?: number;
  redLine?: boolean;
}) {
  const outer = filled ? (redLine ? '#ff5959' : '#f5a623') : '#2a3142';
  const body = filled ? (redLine ? '#ff9944' : '#ffdf5c') : '#181c26';
  const hi = filled ? '#fff9cc' : '#3d465c';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      className="inline-block shrink-0"
      aria-hidden="true"
    >
      {/* Pixel star outline */}
      <rect x="5" y="0" width="2" height="2" fill={outer} />
      <rect x="4" y="2" width="4" height="2" fill={outer} />
      <rect x="0" y="4" width="12" height="2" fill={outer} />
      <rect x="1" y="6" width="10" height="2" fill={outer} />
      <rect x="2" y="8" width="8" height="2" fill={outer} />
      <rect x="1" y="10" width="3" height="2" fill={outer} />
      <rect x="8" y="10" width="3" height="2" fill={outer} />
      {/* Inner fill */}
      <rect x="5" y="1" width="2" height="2" fill={body} />
      <rect x="4" y="3" width="4" height="2" fill={body} />
      <rect x="1" y="4" width="10" height="2" fill={body} />
      <rect x="2" y="6" width="8" height="2" fill={body} />
      <rect x="3" y="8" width="6" height="1" fill={body} />
      <rect x="2" y="9" width="2" height="2" fill={body} />
      <rect x="8" y="9" width="2" height="2" fill={body} />
      {/* Top-left pixel gleam */}
      <rect x="5" y="2" width="1" height="2" fill={hi} />
      <rect x="2" y="4" width="3" height="1" fill={hi} />
    </svg>
  );
}

export function PixelPauseIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="1" y="1" width="2" height="6" fill="currentColor" />
      <rect x="5" y="1" width="2" height="6" fill="currentColor" />
    </svg>
  );
}

export function PixelDropIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" className="shrink-0 drop-shadow-[0_2px_0_rgba(0,0,0,0.85)]" shapeRendering="crispEdges" aria-hidden="true">
      {/* Downward arrow */}
      <rect x="4" y="0" width="2" height="4" fill="#ffcf70" />
      <rect x="2" y="3" width="6" height="1" fill="#ffcf70" />
      <rect x="3" y="4" width="4" height="1" fill="#ffcf70" />
      <rect x="4" y="5" width="2" height="1" fill="#ffcf70" />
      {/* Grounded crate/bundle bar */}
      <rect x="1" y="7" width="8" height="2" fill="#d9a15b" />
      <rect x="2" y="7" width="6" height="1" fill="#f2d08a" />
    </svg>
  );
}

export function PixelCrosshairIcon({ size = 50 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className="shrink-0 pointer-events-none" shapeRendering="crispEdges" aria-hidden="true">
      {/* Top / Bottom / Left / Right reticle ticks */}
      <rect x="7" y="0" width="2" height="3" fill="currentColor" />
      <rect x="7" y="13" width="2" height="3" fill="currentColor" />
      <rect x="0" y="7" width="3" height="2" fill="currentColor" />
      <rect x="13" y="7" width="3" height="2" fill="currentColor" />
      {/* Corner ring hints */}
      <rect x="3" y="2" width="2" height="1" fill="currentColor" opacity="0.5" />
      <rect x="11" y="2" width="2" height="1" fill="currentColor" opacity="0.5" />
      <rect x="3" y="13" width="2" height="1" fill="currentColor" opacity="0.5" />
      <rect x="11" y="13" width="2" height="1" fill="currentColor" opacity="0.5" />
      <rect x="2" y="3" width="1" height="2" fill="currentColor" opacity="0.5" />
      <rect x="13" y="3" width="1" height="2" fill="currentColor" opacity="0.5" />
      <rect x="2" y="11" width="1" height="2" fill="currentColor" opacity="0.5" />
      <rect x="13" y="11" width="1" height="2" fill="currentColor" opacity="0.5" />
    </svg>
  );
}

export function PixelGasCanIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0 drop-shadow-[0_2px_0_rgba(0,0,0,0.85)]" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="5" y="0" width="2" height="2" fill="#ffd452" />
      <rect x="1" y="1" width="4" height="1" fill="#9e2017" />
      <rect x="1" y="2" width="6" height="6" fill="#d93829" />
      <rect x="2" y="2" width="2" height="1" fill="#290d0a" />
      <rect x="2" y="4" width="4" height="1" fill="#ffd452" />
      <rect x="1" y="6" width="6" height="2" fill="#7d1712" />
    </svg>
  );
}

export function PixelBatteryIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0 drop-shadow-[0_2px_0_rgba(0,0,0,0.85)]" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="3" y="0" width="2" height="1" fill="#d6e3f0" />
      <rect x="1" y="1" width="6" height="2" fill="#ffd452" />
      <rect x="1" y="3" width="6" height="5" fill="#2d7a64" />
      <rect x="2" y="4" width="2" height="3" fill="#5ee0a8" />
      <rect x="1" y="7" width="6" height="1" fill="#164236" />
    </svg>
  );
}

export function PixelFuseIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0 drop-shadow-[0_2px_0_rgba(0,0,0,0.85)]" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="0" y="2" width="2" height="4" fill="#d6e3f0" />
      <rect x="6" y="2" width="2" height="4" fill="#d6e3f0" />
      <rect x="2" y="1" width="4" height="6" fill="#3574a8" />
      <rect x="3" y="3" width="2" height="2" fill="#fff59e" />
    </svg>
  );
}

export function PixelHeadlightIcon({ on, size = 14 }: { on: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="0" y="2" width="3" height="4" fill={on ? '#ffe89a' : '#4a5060'} />
      <rect x="3" y="1" width="1" height="6" fill={on ? '#fff7d1' : '#303542'} />
      <rect x="4" y="1" width="4" height="1" fill={on ? '#ffe89a' : 'transparent'} opacity={on ? 0.65 : 0} />
      <rect x="4" y="3" width="4" height="2" fill={on ? '#ffe89a' : 'transparent'} opacity={on ? 0.85 : 0} />
      <rect x="4" y="6" width="4" height="1" fill={on ? '#ffe89a' : 'transparent'} opacity={on ? 0.65 : 0} />
    </svg>
  );
}

export function PixelInhalerIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 8 8"
      className="shrink-0 drop-shadow-[0_2px_0_rgba(0,0,0,0.85)]"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="2" y="0" width="3" height="2" fill="#e2e8f0" />
      <rect x="2" y="2" width="3" height="4" fill="#38bdf8" />
      <rect x="3" y="2" width="1" height="3" fill="#bae6fd" />
      <rect x="2" y="5" width="5" height="2" fill="#0284c7" />
      <rect x="6" y="5" width="1" height="2" fill="#e0f2fe" />
    </svg>
  );
}

export function PixelSpeakerIcon({ muted = false, size = 14 }: { muted?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="1" y="3" width="2" height="2" fill={muted ? '#ff8b8b' : 'currentColor'} />
      <rect x="3" y="2" width="1" height="4" fill={muted ? '#ff8b8b' : 'currentColor'} />
      <rect x="4" y="1" width="1" height="6" fill={muted ? '#ff8b8b' : 'currentColor'} />
      {muted ? (
        <>
          <rect x="6" y="2" width="1" height="1" fill="#ff4d4d" />
          <rect x="7" y="3" width="1" height="2" fill="#ff4d4d" />
          <rect x="6" y="5" width="1" height="1" fill="#ff4d4d" />
          <rect x="5" y="3" width="1" height="2" fill="#ff4d4d" />
        </>
      ) : (
        <>
          <rect x="6" y="2" width="1" height="4" fill="currentColor" opacity="0.9" />
          <rect x="7" y="1" width="1" height="6" fill="currentColor" opacity="0.6" />
        </>
      )}
    </svg>
  );
}

export function PixelMusicNoteIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="3" y="1" width="4" height="1" fill="currentColor" />
      <rect x="3" y="1" width="1" height="5" fill="currentColor" />
      <rect x="6" y="1" width="1" height="4" fill="currentColor" />
      <rect x="1" y="5" width="3" height="2" fill="currentColor" />
      <rect x="4" y="4" width="3" height="2" fill="currentColor" />
    </svg>
  );
}

export function PixelSfxBoltIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="4" y="0" width="2" height="1" fill="currentColor" />
      <rect x="3" y="1" width="2" height="1" fill="currentColor" />
      <rect x="2" y="2" width="3" height="2" fill="currentColor" />
      <rect x="4" y="3" width="3" height="1" fill="currentColor" />
      <rect x="3" y="4" width="3" height="1" fill="currentColor" />
      <rect x="2" y="5" width="2" height="1" fill="currentColor" />
      <rect x="1" y="6" width="2" height="2" fill="currentColor" />
    </svg>
  );
}

export function PixelMouseIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="2" y="1" width="4" height="1" fill="currentColor" />
      <rect x="1" y="2" width="6" height="4" fill="currentColor" />
      <rect x="2" y="6" width="4" height="1" fill="currentColor" />
      <rect x="3" y="2" width="2" height="2" fill="#0d1018" />
      <rect x="2" y="2" width="1" height="2" fill="#ffd466" />
    </svg>
  );
}

export function PixelScreenFrameIcon({ active = false, size = 14 }: { active?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="0" y="0" width="3" height="1" fill="currentColor" />
      <rect x="0" y="0" width="1" height="3" fill="currentColor" />
      <rect x="5" y="0" width="3" height="1" fill="currentColor" />
      <rect x="7" y="0" width="1" height="3" fill="currentColor" />
      <rect x="0" y="7" width="3" height="1" fill="currentColor" />
      <rect x="0" y="5" width="1" height="3" fill="currentColor" />
      <rect x="5" y="7" width="3" height="1" fill="currentColor" />
      <rect x="7" y="5" width="1" height="3" fill="currentColor" />
      {active && <rect x="2" y="2" width="4" height="4" fill="#ffd466" />}
    </svg>
  );
}

export function PixelShakeIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="0" y="2" width="1" height="4" fill="currentColor" opacity="0.7" />
      <rect x="7" y="2" width="1" height="4" fill="currentColor" opacity="0.7" />
      <rect x="2" y="2" width="4" height="4" fill="currentColor" />
      <rect x="3" y="3" width="2" height="2" fill="#0d1018" />
      <rect x="3" y="1" width="2" height="1" fill="currentColor" />
      <rect x="3" y="6" width="2" height="1" fill="currentColor" />
    </svg>
  );
}

export function PixelVibrateIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="2" y="1" width="4" height="6" fill="currentColor" />
      <rect x="3" y="2" width="2" height="3" fill="#0d1018" />
      <rect x="0" y="2" width="1" height="4" fill="currentColor" opacity="0.85" />
      <rect x="7" y="2" width="1" height="4" fill="currentColor" opacity="0.85" />
      <rect x="3" y="6" width="2" height="1" fill="#0d1018" />
    </svg>
  );
}

export function PixelFpsIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="1" y="2" width="6" height="4" fill="currentColor" />
      <rect x="2" y="3" width="4" height="2" fill="#0d1018" />
      <rect x="2" y="1" width="4" height="1" fill="currentColor" opacity="0.7" />
      <rect x="2" y="6" width="4" height="1" fill="currentColor" opacity="0.7" />
      <rect x="3" y="3" width="2" height="2" fill="#ffd466" />
    </svg>
  );
}

export function PixelScaleIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="0" y="4" width="4" height="4" fill="currentColor" opacity="0.75" />
      <rect x="4" y="0" width="4" height="1" fill="currentColor" />
      <rect x="7" y="0" width="1" height="4" fill="currentColor" />
      <rect x="5" y="2" width="2" height="1" fill="currentColor" />
      <rect x="4" y="3" width="1" height="1" fill="currentColor" />
    </svg>
  );
}

export function PixelKeyboardIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="0" y="2" width="8" height="4" fill="currentColor" />
      <rect x="1" y="3" width="1" height="1" fill="#0d1018" />
      <rect x="3" y="3" width="1" height="1" fill="#0d1018" />
      <rect x="5" y="3" width="2" height="1" fill="#0d1018" />
      <rect x="2" y="5" width="4" height="1" fill="#0d1018" />
    </svg>
  );
}

export function PixelGamepadIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="1" y="2" width="6" height="3" fill="currentColor" />
      <rect x="0" y="3" width="1" height="3" fill="currentColor" />
      <rect x="7" y="3" width="1" height="3" fill="currentColor" />
      <rect x="1" y="5" width="1" height="1" fill="currentColor" />
      <rect x="6" y="5" width="1" height="1" fill="currentColor" />
      <rect x="2" y="3" width="1" height="1" fill="#0d1018" />
      <rect x="5" y="3" width="1" height="1" fill="#ffd466" />
    </svg>
  );
}

export function PixelTouchIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="2" y="0" width="4" height="1" fill="currentColor" opacity="0.7" />
      <rect x="1" y="1" width="1" height="3" fill="currentColor" opacity="0.7" />
      <rect x="6" y="1" width="1" height="3" fill="currentColor" opacity="0.7" />
      <rect x="3" y="2" width="2" height="5" fill="currentColor" />
      <rect x="2" y="5" width="4" height="2" fill="currentColor" />
    </svg>
  );
}

export function PixelResetIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className="shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="2" y="1" width="4" height="1" fill="currentColor" />
      <rect x="1" y="2" width="1" height="4" fill="currentColor" />
      <rect x="2" y="6" width="4" height="1" fill="currentColor" />
      <rect x="6" y="3" width="1" height="3" fill="currentColor" />
      <rect x="0" y="2" width="3" height="1" fill="currentColor" />
      <rect x="0" y="1" width="1" height="2" fill="currentColor" />
    </svg>
  );
}
