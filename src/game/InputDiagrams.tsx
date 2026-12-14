import { getGamepadButtonLabel } from './gamepad';
import { tx } from './i18n';
import { formatKeyCode, PLAYER_COLORS } from './settings';
import {
  GamepadBindings,
  GamepadFamily,
  GamepadProfile,
  MobileControlId,
  MobileControlsConfig,
  PlayerColorId,
  PlayerKeybinds,
} from './types';

interface KeyDef {
  code: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  row: number;
}

const KEY_LAYOUT: KeyDef[] = (() => {
  const keys: KeyDef[] = [];
  const h = 22;
  const gap = 4;
  const ox = 16;

  const pushRow = (
    rowIdx: number,
    y: number,
    items: Array<{ code: string; label: string; w?: number }>
  ) => {
    let x = ox;
    for (const item of items) {
      const w = item.w ?? 26;
      keys.push({ code: item.code, label: item.label, x, y, w, h, row: rowIdx });
      x += w + gap;
    }
  };

  // Row 0: Numbers
  pushRow(0, 58, [
    { code: 'Escape', label: 'ESC', w: 28 },
    { code: 'Digit1', label: '1' },
    { code: 'Digit2', label: '2' },
    { code: 'Digit3', label: '3' },
    { code: 'Digit4', label: '4' },
    { code: 'Digit5', label: '5' },
    { code: 'Digit6', label: '6' },
    { code: 'Digit7', label: '7' },
    { code: 'Digit8', label: '8' },
    { code: 'Digit9', label: '9' },
    { code: 'Digit0', label: '0' },
    { code: 'Minus', label: '-' },
    { code: 'Equal', label: '=' },
    { code: 'Backspace', label: 'BACK', w: 46 },
  ]);

  // Row 1: QWERTY
  pushRow(1, 84, [
    { code: 'Tab', label: 'TAB', w: 38 },
    { code: 'KeyQ', label: 'Q' },
    { code: 'KeyW', label: 'W' },
    { code: 'KeyE', label: 'E' },
    { code: 'KeyR', label: 'R' },
    { code: 'KeyT', label: 'T' },
    { code: 'KeyY', label: 'Y' },
    { code: 'KeyU', label: 'U' },
    { code: 'KeyI', label: 'I' },
    { code: 'KeyO', label: 'O' },
    { code: 'KeyP', label: 'P' },
    { code: 'BracketLeft', label: '[' },
    { code: 'BracketRight', label: ']' },
    { code: 'Backslash', label: '\\', w: 36 },
  ]);

  // Row 2: ASDF
  pushRow(2, 110, [
    { code: 'CapsLock', label: 'CAPS', w: 44 },
    { code: 'KeyA', label: 'A' },
    { code: 'KeyS', label: 'S' },
    { code: 'KeyD', label: 'D' },
    { code: 'KeyF', label: 'F' },
    { code: 'KeyG', label: 'G' },
    { code: 'KeyH', label: 'H' },
    { code: 'KeyJ', label: 'J' },
    { code: 'KeyK', label: 'K' },
    { code: 'KeyL', label: 'L' },
    { code: 'Semicolon', label: ';' },
    { code: 'Quote', label: "'" },
    { code: 'Enter', label: 'ENTER', w: 60 },
  ]);

  // Row 3: ZXCV
  pushRow(3, 136, [
    { code: 'ShiftLeft', label: 'L-SHF', w: 56 },
    { code: 'KeyZ', label: 'Z' },
    { code: 'KeyX', label: 'X' },
    { code: 'KeyC', label: 'C' },
    { code: 'KeyV', label: 'V' },
    { code: 'KeyB', label: 'B' },
    { code: 'KeyN', label: 'N' },
    { code: 'KeyM', label: 'M' },
    { code: 'Comma', label: ',' },
    { code: 'Period', label: '.' },
    { code: 'Slash', label: '/' },
    { code: 'ShiftRight', label: 'R-SHF', w: 78 },
  ]);

  // Row 4: Modifiers & Space
  pushRow(4, 162, [
    { code: 'ControlLeft', label: 'CTRL', w: 40 },
    { code: 'AltLeft', label: 'ALT', w: 36 },
    { code: 'Space', label: 'ESPAÇO', w: 204 },
    { code: 'AltRight', label: 'R-ALT', w: 44 },
    { code: 'ControlRight', label: 'R-CTRL', w: 54 },
  ]);

  // Arrow Cluster on right
  keys.push({ code: 'ArrowUp', label: '▲', x: 516, y: 136, w: 26, h, row: 3 });
  keys.push({ code: 'ArrowLeft', label: '◀', x: 486, y: 162, w: 26, h, row: 4 });
  keys.push({ code: 'ArrowDown', label: '▼', x: 516, y: 162, w: 26, h, row: 4 });
  keys.push({ code: 'ArrowRight', label: '▶', x: 546, y: 162, w: 26, h, row: 4 });

  // Numpad (NUM) Cluster on far right
  const nx = 588;
  const nw = 24;
  const ng = 4;
  const col = (c: number) => nx + c * (nw + ng);
  // Row 0
  keys.push({ code: 'NumLock', label: 'NUM', x: col(0), y: 58, w: nw, h, row: 0 });
  keys.push({ code: 'NumpadDivide', label: 'N/', x: col(1), y: 58, w: nw, h, row: 0 });
  keys.push({ code: 'NumpadMultiply', label: 'N*', x: col(2), y: 58, w: nw, h, row: 0 });
  keys.push({ code: 'NumpadSubtract', label: 'N-', x: col(3), y: 58, w: nw, h, row: 0 });
  // Row 1
  keys.push({ code: 'Numpad7', label: 'N7', x: col(0), y: 84, w: nw, h, row: 1 });
  keys.push({ code: 'Numpad8', label: 'N8', x: col(1), y: 84, w: nw, h, row: 1 });
  keys.push({ code: 'Numpad9', label: 'N9', x: col(2), y: 84, w: nw, h, row: 1 });
  keys.push({ code: 'NumpadAdd', label: 'N+', x: col(3), y: 84, w: nw, h: h * 2 + ng, row: 1 });
  // Row 2
  keys.push({ code: 'Numpad4', label: 'N4', x: col(0), y: 110, w: nw, h, row: 2 });
  keys.push({ code: 'Numpad5', label: 'N5', x: col(1), y: 110, w: nw, h, row: 2 });
  keys.push({ code: 'Numpad6', label: 'N6', x: col(2), y: 110, w: nw, h, row: 2 });
  // Row 3
  keys.push({ code: 'Numpad1', label: 'N1', x: col(0), y: 136, w: nw, h, row: 3 });
  keys.push({ code: 'Numpad2', label: 'N2', x: col(1), y: 136, w: nw, h, row: 3 });
  keys.push({ code: 'Numpad3', label: 'N3', x: col(2), y: 136, w: nw, h, row: 3 });
  keys.push({ code: 'NumpadEnter', label: 'N-ENT', x: col(3), y: 136, w: nw, h: h * 2 + ng, row: 3 });
  // Row 4
  keys.push({ code: 'Numpad0', label: 'N0', x: col(0), y: 162, w: nw * 2 + ng, h, row: 4 });
  keys.push({ code: 'NumpadDecimal', label: 'N.', x: col(2), y: 162, w: nw, h, row: 4 });

  return keys;
})();

function getActionCalloutMeta(): Array<{ field: keyof PlayerKeybinds; label: string }> {
  return [
    { field: 'shoot', label: tx('ATIRAR', 'SHOOT') },
    { field: 'action', label: tx('AÇÃO', 'ACTION') },
    { field: 'useEmber', label: tx('BRASA', 'EMBER') },
  ];
}

const KEY_OFFSET_Y = 6; // shift keyboard chassis slightly down to give 2 staggered top callout tiers room
const SHIFTED_KEY_LAYOUT: KeyDef[] = KEY_LAYOUT.map((k) => ({
  ...k,
  y: k.y + KEY_OFFSET_Y,
}));

export function KeyboardDiagram({
  playerKeys,
  selectedPlayer,
  playerColors,
}: {
  playerKeys: PlayerKeybinds[];
  selectedPlayer: number;
  playerColors: PlayerColorId[];
}) {
  const getThemeHex = (idx: number) =>
    (PLAYER_COLORS[playerColors[idx]] ?? Object.values(PLAYER_COLORS)[idx] ?? PLAYER_COLORS.red).uiHex;

  // Map every key code to its owning player + role
  const keyOwnerMap = new Map<string, { playerIdx: number; field: keyof PlayerKeybinds }>();
  const allFields: Array<keyof PlayerKeybinds> = [
    'up',
    'down',
    'left',
    'right',
    'shoot',
    'action',
    'useEmber',
  ];
  playerKeys.forEach((pk, pIdx) => {
    for (const f of allFields) {
      if (pk[f]) keyOwnerMap.set(pk[f], { playerIdx: pIdx, field: f });
    }
  });

  const activeKeys = playerKeys[selectedPlayer] ?? playerKeys[0];
  const activeHex = getThemeHex(selectedPlayer);
  const moveHex = '#4fd1ff'; // Distinct cyan for movement so it never collides with action colors (incl. P3 green)

  const actionCalloutMeta = getActionCalloutMeta();
  const activeActionCodeSet = new Set<string>(
    actionCalloutMeta.map((m) => activeKeys[m.field]).filter(Boolean)
  );
  const moveCodes = [activeKeys.up, activeKeys.down, activeKeys.left, activeKeys.right];
  const activeMoveCodeSet = new Set<string>(moveCodes.filter(Boolean));

  // Build callouts strictly keeping row <= 1 on TOP and row >= 2 on BOTTOM
  const rawCallouts = actionCalloutMeta.map((meta) => {
    const code = activeKeys[meta.field];
    const kd = SHIFTED_KEY_LAYOUT.find((k) => k.code === code);
    const text = `${meta.label}: ${formatKeyCode(code)}`;
    const boxW = Math.max(70, text.length * 6.0 + 12);
    return {
      ...meta,
      code,
      text,
      boxW,
      kd,
      kx: kd ? kd.x + kd.w / 2 : 300,
      ky: kd ? kd.y + kd.h / 2 : 120,
      isTop: kd ? kd.row <= 1 : true,
    };
  });

  const topCallouts = rawCallouts.filter((c) => c.kd && c.isTop).sort((a, b) => a.kx - b.kx);
  const bottomCallouts = rawCallouts.filter((c) => c.kd && !c.isTop).sort((a, b) => a.kx - b.kx);

  // Place callouts near their actual key X, using 2 staggered tiers when >2 items share a side
  const placeBand = (
    list: typeof rawCallouts,
    tierInnerY: number,
    tierOuterY: number
  ) => {
    if (list.length === 0) return [];
    const useTwoTiers = list.length >= 3;
    // Assign alternating tiers so adjacent labels don't collide even on tightly clustered keys
    const items = list.map((item, idx) => ({
      ...item,
      tier: useTwoTiers ? idx % 2 : 0, // 0 = inner (closer to keyboard), 1 = outer
      boxX: item.kx,
      boxY: useTwoTiers ? (idx % 2 === 0 ? tierInnerY : tierOuterY) : tierInnerY,
    }));

    // Relax horizontal overlap within each tier independently while staying anchored near key X
    for (const tierIdx of [0, 1]) {
      const tierItems = items.filter((it) => it.tier === tierIdx);
      if (tierItems.length === 0) continue;
      for (let pass = 0; pass < 6; pass++) {
        for (let i = 0; i < tierItems.length - 1; i++) {
          const a = tierItems[i];
          const b = tierItems[i + 1];
          const minDist = (a.boxW + b.boxW) / 2 + 8;
          const curDist = b.boxX - a.boxX;
          if (curDist < minDist) {
            const push = (minDist - curDist) / 2;
            a.boxX -= push;
            b.boxX += push;
          }
        }
        // Clamp within SVG bounds [12 .. 702]
        for (const it of tierItems) {
          const half = it.boxW / 2 + 6;
          it.boxX = Math.max(half, Math.min(714 - half, it.boxX));
        }
      }
    }

    return items;
  };

  const placedCallouts = [
    ...placeBand(topCallouts, 36, 15),
    ...placeBand(bottomCallouts, 214, 236),
  ];

  const unmappedOffBoard = rawCallouts.filter((c) => !c.kd);

  return (
    <div className="pointer-events-none select-none bg-[#0d1017] border border-[#283044] p-2.5 flex flex-col gap-2">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <span className="font-pixel-ui text-[9px] text-[#9fa6b8]">
          {tx(
            `PRÉVIA VISUAL P${selectedPlayer + 1} (SOMENTE LEITURA)`,
            `VISUAL PREVIEW P${selectedPlayer + 1} (READ-ONLY)`
          )}
        </span>
        <div className="flex items-center gap-3 flex-wrap">
          <span className="inline-flex items-center gap-1 font-pixel-ui text-[8px] text-white">
            <span
              className="inline-block w-2.5 h-2.5 border"
              style={{ backgroundColor: activeHex, borderColor: activeHex }}
            />
            {tx(`AÇÕES P${selectedPlayer + 1} (4)`, `P${selectedPlayer + 1} ACTIONS (4)`)}
          </span>
          <span className="inline-flex items-center gap-1 font-pixel-ui text-[8px] text-[#c8f3ff]">
            <span
              className="inline-block w-2.5 h-2.5 border"
              style={{ backgroundColor: '#16333d', borderColor: moveHex }}
            />
            {tx(`MOVER P${selectedPlayer + 1} (4)`, `P${selectedPlayer + 1} MOVE (4)`)}
          </span>
          <span className="inline-flex items-center gap-1 font-pixel-ui text-[8px] text-[#8e96a8]">
            <span className="inline-block w-2.5 h-2.5 border border-[#4c556e] bg-transparent" />
            {tx('OUTROS (P1–P4)', 'OTHERS (P1–P4)')}
          </span>
        </div>
      </div>

      <svg
        viewBox="0 0 714 252"
        className="w-full h-auto block"
        aria-label={tx('Diagrama visual do teclado', 'Visual keyboard diagram')}
      >
        <defs>
          <marker
            id="kb-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill={activeHex} />
          </marker>
        </defs>

        {/* Keyboard chassis */}
        <rect
          x="8"
          y={50 + KEY_OFFSET_Y}
          width="698"
          height="142"
          rx="4"
          fill="#141824"
          stroke="#2c344a"
          strokeWidth="1.5"
        />
        <line
          x1="580"
          y1={56 + KEY_OFFSET_Y}
          x2="580"
          y2={186 + KEY_OFFSET_Y}
          stroke="#252c40"
          strokeWidth="1"
        />

        {/* Keys */}
        {SHIFTED_KEY_LAYOUT.map((k) => {
          const isSelAction = activeActionCodeSet.has(k.code);
          const isSelMove = activeMoveCodeSet.has(k.code);
          const owner = keyOwnerMap.get(k.code);
          const isOtherOwned = Boolean(owner) && !isSelAction && !isSelMove;
          const otherHex = owner ? getThemeHex(owner.playerIdx) : '#2d3548';

          const fillCol = isSelAction
            ? `${activeHex}66`
            : isSelMove
              ? '#16333d'
              : '#181e2c';
          const strokeCol = isSelAction
            ? activeHex
            : isSelMove
              ? moveHex
              : isOtherOwned
                ? `${otherHex}70`
                : '#2a3245';
          const strokeW = isSelAction || isSelMove ? 1.8 : 1;
          const textCol = isSelAction
            ? '#ffffff'
            : isSelMove
              ? '#c8f3ff'
              : isOtherOwned
                ? '#9aa3b8'
                : '#646c80';

          return (
            <g key={k.code}>
              <rect
                x={k.x}
                y={k.y}
                width={k.w}
                height={k.h}
                rx="2"
                fill={fillCol}
                stroke={strokeCol}
                strokeWidth={strokeW}
              />
              {(() => {
                const keyLabel = k.code === 'Space' ? tx('ESPAÇO', 'SPACE') : k.label;
                return (
                  <text
                    x={k.x + k.w / 2}
                    y={k.y + k.h / 2 + 3}
                    textAnchor="middle"
                    fill={textCol}
                    fontSize={keyLabel.length > 3 ? '6.2' : '7.5'}
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    {keyLabel}
                  </text>
                );
              })()}
              {isOtherOwned && owner && (
                <text
                  x={k.x + k.w - 2.5}
                  y={k.y + 6.5}
                  textAnchor="end"
                  fill={otherHex}
                  opacity="0.85"
                  fontSize="5"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  P{owner.playerIdx + 1}
                </text>
              )}
            </g>
          );
        })}

        {/* Leader lines & Arrowheads strictly for Selected Player's 5 Action Keys */}
        {placedCallouts.map((c) => {
          if (!c.kd) return null;
          const boxH = 16;
          const fromX = c.boxX;
          const fromY = c.isTop ? c.boxY + boxH / 2 : c.boxY - boxH / 2;
          const toX = c.kx;
          const toY = c.isTop ? c.kd.y - 2 : c.kd.y + c.kd.h + 2;

          return (
            <g key={c.field}>
              <line
                x1={fromX}
                y1={fromY}
                x2={toX}
                y2={toY}
                stroke={activeHex}
                strokeWidth="1.4"
                markerEnd="url(#kb-arrow)"
              />
              <rect
                x={c.boxX - c.boxW / 2}
                y={c.boxY - boxH / 2}
                width={c.boxW}
                height={boxH}
                rx="2"
                fill="#111520"
                stroke={activeHex}
                strokeWidth="1.3"
              />
              <text
                x={c.boxX}
                y={c.boxY + 2.8}
                textAnchor="middle"
                fill="#fff6e0"
                fontSize="7.2"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {c.text}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Movement summary + any off-board keys (like Numpad) */}
      <div className="flex items-center justify-between flex-wrap gap-2 text-[9px] font-pixel-ui">
        <span style={{ color: moveHex }}>
          {tx(`P${selectedPlayer + 1} MOVER:`, `P${selectedPlayer + 1} MOVE:`)} {`${formatKeyCode(activeKeys.up)} / ${formatKeyCode(activeKeys.left)} / ${formatKeyCode(activeKeys.down)} / ${formatKeyCode(activeKeys.right)}`}
        </span>
        {unmappedOffBoard.length > 0 && (
          <span className="text-[#9fa6b8]">
            {tx('Teclas extras:', 'Extra keys:')} {unmappedOffBoard.map((u) => u.text).join(' · ')}
          </span>
        )}
      </div>
    </div>
  );
}

interface ButtonPoint {
  x: number;
  y: number;
  r: number;
  side: 'left' | 'right';
}

const CONTROLLER_BUTTON_POINTS: Record<number, ButtonPoint> = {
  // Triggers & Bumpers
  6: { x: 222, y: 36, r: 12, side: 'left' },  // LT / L2
  4: { x: 222, y: 60, r: 11, side: 'left' },  // LB / L1
  7: { x: 378, y: 36, r: 12, side: 'right' }, // RT / R2
  5: { x: 378, y: 60, r: 11, side: 'right' }, // RB / R1
  // Center menu
  8: { x: 274, y: 102, r: 8, side: 'left' },  // View / Share
  9: { x: 326, y: 102, r: 8, side: 'right' }, // Menu / Options
  // Face buttons
  3: { x: 370, y: 92, r: 10, side: 'right' },  // Y / Triangle
  1: { x: 392, y: 114, r: 10, side: 'right' }, // B / Circle
  0: { x: 370, y: 136, r: 10, side: 'right' }, // A / Cross
  2: { x: 348, y: 114, r: 10, side: 'right' }, // X / Square
  // Stick clicks
  10: { x: 230, y: 114, r: 14, side: 'left' }, // L3
  11: { x: 334, y: 156, r: 14, side: 'right' }, // R3
};

function getGamepadCalloutMeta(): Array<{ field: keyof GamepadBindings; label: string }> {
  return [
    { field: 'shoot', label: tx('ATIRAR', 'SHOOT') },
    { field: 'action', label: tx('AÇÃO', 'ACTION') },
    { field: 'useEmber', label: tx('BRASA', 'EMBER') },
    { field: 'pause', label: tx('PAUSAR', 'PAUSE') },
  ];
}

export function ControllerDiagram({
  bindings,
  selectedPlayer,
  playerColorId,
  family,
  profile,
}: {
  bindings: GamepadBindings;
  selectedPlayer: number;
  playerColorId: PlayerColorId;
  family: GamepadFamily;
  profile: GamepadProfile;
}) {
  const activeHex = (PLAYER_COLORS[playerColorId] ?? PLAYER_COLORS.red).uiHex;
  const effectiveFamily: GamepadFamily = profile === 'auto' ? family : profile;

  const btnLbl = (idx: number) => getGamepadButtonLabel(idx, family, profile);

  // Build callouts including Move (left stick) & Aim (right stick)
  interface GpCallout {
    id: string;
    text: string;
    tx: number;
    ty: number;
    side: 'left' | 'right';
    isStick?: boolean;
  }

  const gamepadCalloutMeta = getGamepadCalloutMeta();
  const allCallouts: GpCallout[] = [
    {
      id: 'move',
      text: tx('MOVER: ANALÓG. E / D-PAD', 'MOVE: L STICK / D-PAD'),
      tx: 222,
      ty: 114,
      side: 'left',
      isStick: true,
    },
    {
      id: 'aim',
      text: tx('MIRAR: ANALÓG. D', 'AIM: R STICK'),
      tx: 334,
      ty: 156,
      side: 'right',
      isStick: true,
    },
  ];

  for (const meta of gamepadCalloutMeta) {
    const btnIdx = bindings[meta.field];
    const pt = CONTROLLER_BUTTON_POINTS[btnIdx];
    const tx = pt ? pt.x : 300;
    const ty = pt ? pt.y : 120;
    const side: 'left' | 'right' = pt ? pt.side : 'right';
    allCallouts.push({
      id: meta.field,
      text: `${meta.label}: ${btnLbl(btnIdx)}`,
      tx,
      ty,
      side,
    });
  }

  const leftList = allCallouts.filter((c) => c.side === 'left').sort((a, b) => a.ty - b.ty);
  const rightList = allCallouts.filter((c) => c.side === 'right').sort((a, b) => a.ty - b.ty);

  // Rebalance slightly if one side gets crowded (>4)
  while (rightList.length > 4) {
    const moved = rightList.find((c) => c.id === 'pause') ?? rightList[0];
    if (!moved) break;
    rightList.splice(rightList.indexOf(moved), 1);
    moved.side = 'left';
    leftList.push(moved);
    leftList.sort((a, b) => a.ty - b.ty);
  }

  const layoutColumn = (items: GpCallout[], xCenter: number) => {
    const count = items.length;
    if (count === 0) return [];
    const yTop = 26;
    const yBottom = 214;
    return items.map((item, idx) => ({
      ...item,
      bx: xCenter,
      by: count === 1 ? 120 : yTop + (idx / (count - 1)) * (yBottom - yTop),
    }));
  };

  const placed = [...layoutColumn(leftList, 78), ...layoutColumn(rightList, 522)];

  const mappedBtnSet = new Map<number, string>();
  for (const meta of gamepadCalloutMeta) {
    mappedBtnSet.set(bindings[meta.field], meta.label);
  }

  return (
    <div className="pointer-events-none select-none bg-[#0d1017] border border-[#283044] p-2.5 flex flex-col gap-1.5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <span className="font-pixel-ui text-[9px] text-[#9fa6b8]">
          {tx(`PRÉVIA DO CONTROLE P${selectedPlayer + 1}`, `CONTROLLER PREVIEW P${selectedPlayer + 1}`)} (
          {effectiveFamily === 'xbox'
            ? 'XBOX'
            : effectiveFamily === 'playstation'
              ? 'PLAYSTATION'
              : tx('GENÉRICO', 'GENERIC')}
          )
        </span>
        <span className="font-pixel-ui text-[8px] text-[#7f8799]">{tx('SOMENTE LEITURA', 'READ-ONLY')}</span>
      </div>

      <svg
        viewBox="0 0 600 240"
        className="w-full h-auto block"
        aria-label={tx('Diagrama visual do controle', 'Visual controller diagram')}
      >
        <defs>
          <marker
            id="gp-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill={activeHex} />
          </marker>
          <marker
            id="gp-arrow-stick"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#86d49c" />
          </marker>
        </defs>

        {/* Shoulder Triggers (LT/L2 & RT/R2) */}
        {[6, 7].map((idx) => {
          const pt = CONTROLLER_BUTTON_POINTS[idx];
          const active = mappedBtnSet.has(idx);
          return (
            <g key={idx}>
              <rect
                x={pt.x - 18}
                y={pt.y - 10}
                width="36"
                height="18"
                rx="4"
                fill={active ? `${activeHex}44` : '#1a2030'}
                stroke={active ? activeHex : '#3a445e'}
                strokeWidth={active ? 1.8 : 1.2}
              />
              <text
                x={pt.x}
                y={pt.y + 3}
                textAnchor="middle"
                fill={active ? '#fff' : '#9fa6b8'}
                fontSize="8"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {btnLbl(idx)}
              </text>
            </g>
          );
        })}

        {/* Bumpers (LB/L1 & RB/R1) */}
        {[4, 5].map((idx) => {
          const pt = CONTROLLER_BUTTON_POINTS[idx];
          const active = mappedBtnSet.has(idx);
          return (
            <g key={idx}>
              <rect
                x={pt.x - 20}
                y={pt.y - 8}
                width="40"
                height="16"
                rx="4"
                fill={active ? `${activeHex}44` : '#1a2030'}
                stroke={active ? activeHex : '#3a445e'}
                strokeWidth={active ? 1.8 : 1.2}
              />
              <text
                x={pt.x}
                y={pt.y + 3}
                textAnchor="middle"
                fill={active ? '#fff' : '#9fa6b8'}
                fontSize="8"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {btnLbl(idx)}
              </text>
            </g>
          );
        })}

        {/* Controller Body Silhouette */}
        <path
          d="M 205 72 C 185 72 174 96 170 135 C 166 176 174 204 194 204 C 210 204 222 176 238 168 L 362 168 C 378 176 390 204 406 204 C 426 204 434 176 430 135 C 426 96 415 72 395 72 Z"
          fill="#161b28"
          stroke="#353f57"
          strokeWidth="2"
        />

        {/* Left Stick (Move) */}
        <circle cx="230" cy="114" r="18" fill="#10141e" stroke={activeHex} strokeWidth="1.6" />
        <circle cx="230" cy="114" r="11" fill="#232a3d" stroke="#505c7a" strokeWidth="1.2" />

        {/* D-Pad */}
        <path
          d="M 256 142 h 14 v 10 h 10 v 14 h -10 v 10 h -14 v -10 h -10 v -14 h 10 z"
          fill="#202738"
          stroke={activeHex}
          strokeWidth="1.2"
        />

        {/* Right Stick (Aim) */}
        <circle cx="334" cy="156" r="18" fill="#10141e" stroke={activeHex} strokeWidth="1.6" />
        <circle cx="334" cy="156" r="11" fill="#232a3d" stroke="#505c7a" strokeWidth="1.2" />

        {/* Center View/Share (8) and Menu/Options (9) */}
        {[8, 9].map((idx) => {
          const pt = CONTROLLER_BUTTON_POINTS[idx];
          const active = mappedBtnSet.has(idx);
          return (
            <g key={idx}>
              <rect
                x={pt.x - 10}
                y={pt.y - 6}
                width="20"
                height="12"
                rx="3"
                fill={active ? `${activeHex}55` : '#202738'}
                stroke={active ? activeHex : '#424d69'}
                strokeWidth={active ? 1.6 : 1}
              />
              <text
                x={pt.x}
                y={pt.y + 2.5}
                textAnchor="middle"
                fill={active ? '#fff' : '#9fa6b8'}
                fontSize="5.8"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {btnLbl(idx)}
              </text>
            </g>
          );
        })}

        {/* Face Buttons (0,1,2,3) */}
        {[0, 1, 2, 3].map((idx) => {
          const pt = CONTROLLER_BUTTON_POINTS[idx];
          const active = mappedBtnSet.has(idx);
          return (
            <g key={idx}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r={pt.r}
                fill={active ? `${activeHex}55` : '#202738'}
                stroke={active ? activeHex : '#4b5778'}
                strokeWidth={active ? 1.8 : 1.2}
              />
              <text
                x={pt.x}
                y={pt.y + 3}
                textAnchor="middle"
                fill={active ? '#ffffff' : '#cfd6e6'}
                fontSize="8.5"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {btnLbl(idx)}
              </text>
            </g>
          );
        })}

        {/* Callout Pills + Arrows */}
        {placed.map((c) => {
          const boxW = 138;
          const boxH = 22;
          const fromX = c.side === 'left' ? c.bx + boxW / 2 : c.bx - boxW / 2;
          const fromY = c.by;
          const borderCol = c.isStick ? '#86d49c' : activeHex;

          return (
            <g key={c.id}>
              <line
                x1={fromX}
                y1={fromY}
                x2={c.tx}
                y2={c.ty}
                stroke={borderCol}
                strokeWidth="1.4"
                markerEnd={c.isStick ? 'url(#gp-arrow-stick)' : 'url(#gp-arrow)'}
              />
              <rect
                x={c.bx - boxW / 2}
                y={c.by - boxH / 2}
                width={boxW}
                height={boxH}
                rx="2"
                fill="#111520"
                stroke={borderCol}
                strokeWidth="1.3"
              />
              <text
                x={c.bx}
                y={c.by + 3}
                textAnchor="middle"
                fill="#f5efe0"
                fontSize="7.4"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {c.text}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function getMobileControlLabels(): Record<MobileControlId, { short: string; color: string; baseR: number }> {
  return {
    move: { short: tx('MOVER', 'MOVE'), color: '#4fd1ff', baseR: 34 },
    shoot: { short: tx('ATIRAR', 'SHOOT'), color: '#ff8c3b', baseR: 21 },
    action: { short: tx('AÇÃO', 'ACTION'), color: '#ffd480', baseR: 16 },
    ember: { short: tx('BRASA', 'EMBER'), color: '#ffae42', baseR: 14 },
    pause: { short: tx('PAUSA', 'PAUSE'), color: '#cfd6e6', baseR: 12 },
  };
}

export function MobileScreenDiagram({
  config,
  selectedControl,
  onSelectControl,
  playerColorId = 'red',
}: {
  config: MobileControlsConfig;
  selectedControl?: MobileControlId | null;
  onSelectControl?: (id: MobileControlId) => void;
  playerColorId?: PlayerColorId;
}) {
  const mobileControlLabels = getMobileControlLabels();
  const themeHex = (PLAYER_COLORS[playerColorId] ?? PLAYER_COLORS.red).uiHex;
  const screenX = 36;
  const screenY = 18;
  const screenW = 528;
  const screenH = 264;

  const controlIds: MobileControlId[] = config.tapAnywhereShoot
    ? ['move', 'action', 'ember', 'pause']
    : ['move', 'shoot', 'action', 'ember', 'pause'];

  return (
    <div className="select-none bg-[#0d1017] border border-[#283044] p-2.5 flex flex-col gap-1.5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <span className="font-pixel-ui text-[9px] text-[#9fa6b8]">
          {tx('PRÉVIA DA TELA DO CELULAR (TOQUE)', 'MOBILE SCREEN PREVIEW (TOUCH)')}
        </span>
        <div className="flex items-center gap-2 font-pixel-ui text-[8px] text-[#8e96a8]">
          <span className="text-[#4fd1ff]">
            {config.moveStyle === 'dpad' ? tx('SETAS (D-PAD)', 'ARROWS (D-PAD)') : tx('ANALÓGICO', 'JOYSTICK')}
          </span>
          <span>·</span>
          <span>{tx('OPACIDADE', 'OPACITY')} {Math.round(config.opacity * 100)}%</span>
        </div>
      </div>

      <svg
        viewBox="0 0 600 300"
        className="w-full h-auto block"
        aria-label={tx('Diagrama visual da tela do celular', 'Visual mobile screen diagram')}
      >
        <defs>
          <radialGradient id="mob-campfire-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ff9b38" stopOpacity="0.45" />
            <stop offset="55%" stopColor="#d9531e" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#090d11" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Phone Horizontal Chassis */}
        <rect
          x="8"
          y="6"
          width="584"
          height="288"
          rx="22"
          fill="#151a26"
          stroke="#3b455e"
          strokeWidth="2.5"
        />
        {/* Left Camera / Speaker Notch */}
        <rect x="17" y="118" width="8" height="64" rx="4" fill="#0b0e14" stroke="#2a3245" strokeWidth="1" />
        <circle cx="21" cy="102" r="3" fill="#232b3d" />
        {/* Right Side Power Bar */}
        <rect x="575" y="128" width="4" height="44" rx="2" fill="#2c354c" />

        {/* Screen Area */}
        <rect
          x={screenX}
          y={screenY}
          width={screenW}
          height={screenH}
          rx="6"
          fill="#0a0e12"
          stroke="#2c354c"
          strokeWidth="1.5"
        />

        {/* Mini Arena Preview Inside Screen */}
        <g clipPath="inset(0)">
          <rect x={screenX} y={screenY} width={screenW} height={screenH} rx="6" fill="#0b110f" />
          {/* Campfire ambient glow */}
          <ellipse
            cx={screenX + screenW * 0.5}
            cy={screenY + screenH * 0.5}
            rx="165"
            ry="110"
            fill="url(#mob-campfire-glow)"
          />
          {/* Subtle Tree Silhouettes */}
          {[
            [95, 64],
            [142, 224],
            [478, 72],
            [446, 208],
            [218, 56],
            [385, 60],
          ].map(([tx, ty], i) => (
            <g key={i} opacity="0.55">
              <circle cx={tx} cy={ty} r="14" fill="#132218" stroke="#1e3625" strokeWidth="1" />
              <circle cx={tx - 2} cy={ty - 3} r="8" fill="#192e20" />
            </g>
          ))}
          {/* Campfire Pixel Art */}
          <rect x={screenX + screenW * 0.5 - 8} y={screenY + screenH * 0.5 + 2} width="16" height="6" fill="#6b3e22" />
          <polygon
            points={`${screenX + screenW * 0.5 - 6},${screenY + screenH * 0.5 + 2} ${screenX + screenW * 0.5},${screenY + screenH * 0.5 - 12} ${screenX + screenW * 0.5 + 6},${screenY + screenH * 0.5 + 2}`}
            fill="#ff9124"
          />
          <polygon
            points={`${screenX + screenW * 0.5 - 3},${screenY + screenH * 0.5 + 2} ${screenX + screenW * 0.5},${screenY + screenH * 0.5 - 7} ${screenX + screenW * 0.5 + 3},${screenY + screenH * 0.5 + 2}`}
            fill="#ffe075"
          />
          {/* Player dot */}
          <rect
            x={screenX + screenW * 0.5 - 5}
            y={screenY + screenH * 0.5 + 16}
            width="10"
            height="10"
            rx="2"
            fill={themeHex}
            stroke="#fff"
            strokeWidth="1"
          />

          {/* Top-left Mini HUD Preview */}
          <rect x={screenX + 10} y={screenY + 8} width="46" height="12" rx="1" fill="#0e1118" stroke="#2a3040" />
          <rect x={screenX + 14} y={screenY + 11} width="8" height="6" fill="#ff9d24" />
          <rect x={screenX + 25} y={screenY + 12} width="26" height="4" fill="#ffcf70" opacity="0.8" />
          {/* Clock top-right */}
          <text
            x={screenX + screenW - 58}
            y={screenY + 20}
            fill="#f5efe0"
            fontSize="9"
            fontFamily="monospace"
            fontWeight="bold"
            opacity="0.7"
          >
            21:00
          </text>
        </g>

        {/* Positioned Touch Controls */}
        {controlIds.map((id) => {
          const layout = config.controls[id];
          const meta = mobileControlLabels[id];
          const cx = screenX + (layout.x / 100) * screenW;
          const cy = screenY + (layout.y / 100) * screenH;
          const r = meta.baseR * layout.scale;
          const isSelected = selectedControl === id;

          return (
            <g
              key={id}
              onClick={onSelectControl ? () => onSelectControl(id) : undefined}
              style={{ cursor: onSelectControl ? 'pointer' : 'default' }}
              opacity={Math.max(0.45, config.opacity)}
            >
              {isSelected && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={r + 5}
                  fill="none"
                  stroke="#ffcf70"
                  strokeWidth="1.6"
                  strokeDasharray="4 3"
                />
              )}

              {id === 'move' ? (
                config.moveStyle === 'dpad' ? (
                  <g>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill="#12161f"
                      fillOpacity="0.82"
                      stroke={isSelected ? '#ffcf70' : '#4fd1ff'}
                      strokeWidth={isSelected ? 2 : 1.5}
                    />
                    {/* D-pad cross */}
                    <path
                      d={`M ${cx - r * 0.25} ${cy - r * 0.72} h ${r * 0.5} v ${r * 0.47} h ${r * 0.47} v ${r * 0.5} h ${-r * 0.47} v ${r * 0.47} h ${-r * 0.5} v ${-r * 0.47} h ${-r * 0.47} v ${-r * 0.5} h ${r * 0.47} z`}
                      fill="#232b3d"
                      stroke="#6c7894"
                      strokeWidth="1.2"
                    />
                    <text x={cx} y={cy - r * 0.4} textAnchor="middle" fill="#9be8ff" fontSize={7 * layout.scale} fontWeight="bold">▲</text>
                    <text x={cx} y={cy + r * 0.56} textAnchor="middle" fill="#9be8ff" fontSize={7 * layout.scale} fontWeight="bold">▼</text>
                    <text x={cx - r * 0.48} y={cy + 3} textAnchor="middle" fill="#9be8ff" fontSize={7 * layout.scale} fontWeight="bold">◀</text>
                    <text x={cx + r * 0.48} y={cy + 3} textAnchor="middle" fill="#9be8ff" fontSize={7 * layout.scale} fontWeight="bold">▶</text>
                  </g>
                ) : (
                  <g>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill="#12161f"
                      fillOpacity="0.82"
                      stroke={isSelected ? '#ffcf70' : '#4fd1ff'}
                      strokeWidth={isSelected ? 2 : 1.5}
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r * 0.6}
                      fill="none"
                      stroke="#39445e"
                      strokeWidth="1"
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r * 0.38}
                      fill="#283145"
                      stroke="#6c7894"
                      strokeWidth="1.5"
                    />
                  </g>
                )
              ) : (
                <g>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill={
                      id === 'shoot'
                        ? '#d9531e'
                        : id === 'ember'
                          ? '#c96f16'
                          : '#1c2230'
                    }
                    fillOpacity="0.9"
                    stroke={isSelected ? '#ffcf70' : meta.color}
                    strokeWidth={isSelected ? 2 : 1.5}
                  />
                  <text
                    x={cx}
                    y={cy + 2.5}
                    textAnchor="middle"
                    fill="#fff8e7"
                    fontSize={Math.max(5.5, 6.8 * layout.scale)}
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    {meta.short.slice(0, 5)}
                  </text>
                </g>
              )}

              {/* Subtle tag below control */}
              <rect
                x={cx - 19}
                y={cy + r + 3}
                width="38"
                height="10"
                rx="2"
                fill="#0b0e14"
                fillOpacity="0.88"
                stroke={isSelected ? '#ffcf70' : '#2c344a'}
                strokeWidth="0.9"
              />
              <text
                x={cx}
                y={cy + r + 10}
                textAnchor="middle"
                fill={isSelected ? '#ffcf70' : '#cfd6e6'}
                fontSize="5.8"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {meta.short}
              </text>
            </g>
          );
        })}

        {/* Home swipe bar */}
        <rect x="255" y="274" width="90" height="3" rx="1.5" fill="#46506b" opacity="0.6" />
      </svg>

      <div className="flex items-center justify-between flex-wrap gap-2 text-[8.5px] font-pixel-ui text-[#9fa6b8]">
        <span>
          {selectedControl
            ? `${tx('Selecionado:', 'Selected:')} ${mobileControlLabels[selectedControl].short} (${Math.round(config.controls[selectedControl].scale * 100)}%)`
            : tx(
                'Toque em EDITAR CONTROLES para mover, redimensionar e alternar Analógico/Setas',
                'Tap EDIT CONTROLS to move, resize, and toggle Joystick/D-Pad'
              )}
        </span>
        <span className="text-[#ffcf70]">
          {config.tapAnywhereShoot
            ? tx('TOQUE LIVRE ATIVO · 4 BOTÕES', 'FREE-TAP ACTIVE · 4 BUTTONS')
            : tx('5 BOTÕES CONFIGURÁVEIS', '5 CUSTOMIZABLE BUTTONS')}
        </span>
      </div>
    </div>
  );
}

