import { tx } from './i18n';
import { GamepadBindings, GamepadFamily, GamepadProfile } from './types';

export interface NormalizedGamepadState {
  index: number;
  id: string;
  family: GamepadFamily;
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  buttons: boolean[];
}

export interface ConnectedGamepadInfo {
  index: number;
  id: string;
  shortName: string;
  family: GamepadFamily;
  mapping: string;
}

export function detectGamepadFamily(id: string): GamepadFamily {
  const lower = (id || '').toLowerCase();
  if (
    lower.includes('xbox') ||
    lower.includes('xinput') ||
    lower.includes('045e') ||
    lower.includes('microsoft') ||
    lower.includes('x360') ||
    lower.includes('x-box')
  ) {
    return 'xbox';
  }
  if (
    lower.includes('playstation') ||
    lower.includes('dualshock') ||
    lower.includes('dualsense') ||
    lower.includes('sony') ||
    lower.includes('054c') ||
    lower.includes('ps3') ||
    lower.includes('ps4') ||
    lower.includes('ps5') ||
    lower.includes('sixaxis') ||
    lower.includes('wireless controller')
  ) {
    return 'playstation';
  }
  return 'generic';
}

export function getShortGamepadName(id: string, family: GamepadFamily, index: number): string {
  const clean = (id || '').replace(/\s*\(STANDARD GAMEPAD.*?\)/gi, '').replace(/\s*\(Vendor:.*?\)/gi, '').trim();
  if (clean.length > 0 && clean.length <= 24) return clean;
  if (family === 'xbox') return `Xbox #${index + 1}`;
  if (family === 'playstation') return `PlayStation #${index + 1}`;
  return tx(`Controle #${index + 1}`, `Controller #${index + 1}`);
}

export function getGamepadButtonLabel(
  btnIndex: number,
  family: GamepadFamily,
  profile: GamepadProfile = 'auto'
): string {
  const effectiveFamily: GamepadFamily = profile === 'auto' ? family : profile;
  if (effectiveFamily === 'xbox') {
    const map = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'L3', 'R3', '▲', '▼', '◀', '▶'];
    return map[btnIndex] ?? `B${btnIndex + 1}`;
  }
  if (effectiveFamily === 'playstation') {
    const map = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'SHARE', 'OPT', 'L3', 'R3', '▲', '▼', '◀', '▶'];
    return map[btnIndex] ?? `B${btnIndex + 1}`;
  }
  const map = ['B1', 'B2', 'B3', 'B4', 'L1', 'R1', 'L2', 'R2', 'SEL', 'START', 'L3', 'R3', '▲', '▼', '◀', '▶'];
  return map[btnIndex] ?? `B${btnIndex + 1}`;
}

export function getConnectedGamepads(): ConnectedGamepadInfo[] {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return [];
  try {
    const pads = navigator.getGamepads();
    const list: ConnectedGamepadInfo[] = [];
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (!gp || !gp.connected) continue;
      const family = detectGamepadFamily(gp.id);
      list.push({
        index: gp.index,
        id: gp.id,
        shortName: getShortGamepadName(gp.id, family, gp.index),
        family,
        mapping: gp.mapping || 'generic',
      });
    }
    return list;
  } catch {
    return [];
  }
}

function applyRadialDeadzone(x: number, y: number, deadzone: number): [number, number] {
  const mag = Math.hypot(x, y);
  if (mag <= deadzone) return [0, 0];
  const clamped = Math.min(1, mag);
  const scaled = (clamped - deadzone) / Math.max(0.01, 1 - deadzone);
  return [(x / mag) * scaled, (y / mag) * scaled];
}

function decodeHatAxis(hatValue: number): [number, number] {
  // DirectInput hat switch encodes 8 directions in [-1, 1]; neutral is > 1.05 or < -1.05
  if (Math.abs(hatValue) > 1.05) return [0, 0];
  // Angle in 8 steps: -1.0 (Up), -0.71 (UR), -0.43 (R), -0.14 (DR), +0.14 (D), +0.43 (DL), +0.71 (L), +1.0 (UL)
  const step = Math.round(((hatValue + 1) / 2) * 7);
  const dirs: Array<[number, number]> = [
    [0, -1],  // 0: Up (-1.0)
    [1, -1],  // 1: Up-Right (-0.714)
    [1, 0],   // 2: Right (-0.428)
    [1, 1],   // 3: Down-Right (-0.143)
    [0, 1],   // 4: Down (+0.143)
    [-1, 1],  // 5: Down-Left (+0.428)
    [-1, 0],  // 6: Left (+0.714)
    [-1, -1], // 7: Up-Left (+1.0)
  ];
  return dirs[step] ?? [0, 0];
}

export function readNormalizedGamepad(
  gp: Gamepad,
  deadzone = 0.2,
  profile: GamepadProfile = 'auto'
): NormalizedGamepadState {
  const detectedFamily = detectGamepadFamily(gp.id);
  const family: GamepadFamily = profile === 'auto' ? detectedFamily : profile;

  const rawButtons = gp.buttons.map((b) => Boolean(b && (b.pressed || b.value > 0.35)));

  // Normalize non-standard legacy DirectInput PlayStation/generic button order if needed
  const buttons = [...rawButtons];
  if (gp.mapping !== 'standard' && detectedFamily === 'playstation' && gp.buttons.length >= 10) {
    // Many PS2/PS3 DirectInput drivers report Triangle=0, Circle=1, Cross=2, Square=3
    // Wait: only remap if standard D-pad buttons 12..15 are absent (strong indicator of raw DirectInput)
    if (gp.buttons.length <= 13) {
      buttons[0] = rawButtons[2] ?? false; // Cross -> 0
      buttons[1] = rawButtons[1] ?? false; // Circle -> 1
      buttons[2] = rawButtons[3] ?? false; // Square -> 2
      buttons[3] = rawButtons[0] ?? false; // Triangle -> 3
    }
  }

  const rawLx = gp.axes[0] ?? 0;
  const rawLy = gp.axes[1] ?? 0;
  let [moveX, moveY] = applyRadialDeadzone(rawLx, rawLy, deadzone);

  // Standard D-Pad buttons 12..15
  let dpadX = 0;
  let dpadY = 0;
  if (buttons[14]) dpadX -= 1;
  if (buttons[15]) dpadX += 1;
  if (buttons[12]) dpadY -= 1;
  if (buttons[13]) dpadY += 1;

  // Fallback for non-standard DirectInput hat-switch (axis 9) or Linux raw D-pad (axes 6 & 7)
  if (gp.mapping !== 'standard' && dpadX === 0 && dpadY === 0) {
    if (gp.axes.length >= 10) {
      const [hx, hy] = decodeHatAxis(gp.axes[9]);
      dpadX = hx;
      dpadY = hy;
    } else if (gp.axes.length >= 8 && Math.abs(gp.axes[6]) <= 1.05 && Math.abs(gp.axes[7]) <= 1.05) {
      if (Math.abs(gp.axes[6]) > 0.5) dpadX = Math.sign(gp.axes[6]);
      if (Math.abs(gp.axes[7]) > 0.5) dpadY = Math.sign(gp.axes[7]);
    }
  }

  if (dpadX !== 0 || dpadY !== 0) {
    const mag = Math.hypot(dpadX, dpadY) || 1;
    moveX = dpadX / mag;
    moveY = dpadY / mag;
  }

  // Ensure buttons[12..15] also reflect hat-switch for menu D-pad navigation
  if (buttons.length < 16) {
    while (buttons.length < 16) buttons.push(false);
  }
  if (dpadY < 0) buttons[12] = true;
  if (dpadY > 0) buttons[13] = true;
  if (dpadX < 0) buttons[14] = true;
  if (dpadX > 0) buttons[15] = true;

  // Right stick (standard axes 2,3; non-standard generic/PS2 sometimes uses 2,3 or 2,5)
  const rawRx = gp.axes[2] ?? 0;
  let rawRy = gp.axes[3] ?? 0;
  if (gp.mapping !== 'standard' && gp.axes.length >= 6 && Math.abs(rawRy) < 0.05 && Math.abs(gp.axes[5]) > 0.2 && Math.abs(gp.axes[5]) <= 1.05) {
    rawRy = gp.axes[5];
  }
  const [aimX, aimY] = applyRadialDeadzone(rawRx, rawRy, deadzone);

  return {
    index: gp.index,
    id: gp.id,
    family,
    moveX,
    moveY,
    aimX,
    aimY,
    buttons,
  };
}

export function triggerGamepadRumble(
  gamepadIndex: number,
  durationMs: number,
  weakMagnitude: number,
  strongMagnitude: number
): void {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
  try {
    const pads = navigator.getGamepads();
    const gp = pads[gamepadIndex];
    const actuator = gp && (gp as unknown as { vibrationActuator?: { playEffect?: (type: string, params: Record<string, number>) => Promise<unknown> } }).vibrationActuator;
    if (actuator?.playEffect) {
      void actuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration: durationMs,
        weakMagnitude: Math.max(0, Math.min(1, weakMagnitude)),
        strongMagnitude: Math.max(0, Math.min(1, strongMagnitude)),
      });
    }
  } catch {
    // Ignore unsupported vibration APIs gracefully
  }
}

export const GAMEPAD_ACTION_FIELDS: Array<{ field: keyof GamepadBindings; label: string }> = [
  { field: 'shoot', label: 'Atirar' },
  { field: 'action', label: 'Ação' },
  { field: 'useEmber', label: 'Brasa' },
  { field: 'pause', label: 'Pausar' },
];

export function getGamepadActionFields(): Array<{ field: keyof GamepadBindings; label: string }> {
  return [
    { field: 'shoot', label: tx('Atirar', 'Shoot') },
    { field: 'action', label: tx('Ação', 'Action') },
    { field: 'useEmber', label: tx('Brasa', 'Ember') },
    { field: 'pause', label: tx('Pausar', 'Pause') },
  ];
}
