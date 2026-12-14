import { useEffect, useRef } from 'react';

interface HalftoneWipeOverlayProps {
  phase: 'idle' | 'covering' | 'revealing';
  coverMs?: number;
  revealMs?: number;
}

/**
 * Pure black comic halftone wipe sweeping bottom-to-top.
 * Circles expand seamlessly from transparent into solid black (cover),
 * then sweep upward shrinking back into dots to reveal the new screen (reveal).
 */
export function HalftoneWipeOverlay({
  phase,
  coverMs = 380,
  revealMs = 420,
}: HalftoneWipeOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (phase === 'idle') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cell = Math.max(24, Math.min(36, Math.round(Math.min(width, height) / 22)));
    const rowStep = cell * 0.86;
    const maxR = Math.hypot(cell * 0.5, rowStep * 0.5) + 1.5;
    const band = 0.44;
    const duration = phase === 'covering' ? coverMs : revealMs;
    const startTime = performance.now();
    let rafId = 0;

    const drawFrame = (now: number) => {
      const rawT = Math.min(1, Math.max(0, (now - startTime) / Math.max(1, duration)));
      // Smooth ease-in-out curve for crisp comic sweep feel
      const progress = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#000000';

      const rows = Math.ceil(height / rowStep) + 2;
      const cols = Math.ceil(width / cell) + 2;

      for (let row = -1; row < rows; row++) {
        const cy = row * rowStep;
        const ny = Math.max(0, Math.min(1, cy / Math.max(1, height)));
        const wave = (progress * (1 + band) - (1 - ny)) / band;
        const local = phase === 'covering' ? wave : 1 - wave;

        if (local <= 0.001) continue;
        if (local >= 0.995) {
          ctx.fillRect(0, cy - rowStep * 0.55, width, rowStep * 1.12);
          continue;
        }

        // Slight ease-out on dot radius so dots grow punchy and merge cleanly
        const radius = Math.pow(local, 0.88) * maxR;
        const xOffset = (row & 1) === 0 ? 0 : cell * 0.5;

        ctx.beginPath();
        for (let col = -1; col < cols; col++) {
          const cx = col * cell + xOffset;
          ctx.moveTo(cx + radius, cy);
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        }
        ctx.fill();
      }

      if (rawT < 1) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(startTime);
    return () => cancelAnimationFrame(rafId);
  }, [phase, coverMs, revealMs]);

  if (phase === 'idle') return null;

  return (
    <canvas
      ref={canvasRef}
      data-no-ui-click="true"
      aria-hidden="true"
      className={`fixed inset-0 w-screen h-screen z-[135] ${
        phase === 'covering' ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    />
  );
}
