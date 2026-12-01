export type GameStatus = 'TITLE' | 'PLAYING' | 'PAUSED' | 'ROUND_CLEAR' | 'GAME_OVER';

export type AimMode = 'mouse' | 'nearest';

export type PlayerColorId = 'red' | 'blue' | 'green' | 'gold' | 'purple' | 'cyan';

export interface PlayerColorTheme {
  id: PlayerColorId;
  label: string;
  top: string;
  front: string;
  highlight: string;
  hatTop: string;
  hatFront: string;
  hatHighlight: string;
  uiHex: string;
}

export interface PlayerKeybinds {
  up: string;
  down: string;
  left: string;
  right: string;
  shoot: string;
}

export interface PlayerConfig {
  id: number; // 1..4
  colorId: PlayerColorId;
  keys: PlayerKeybinds;
}

export interface GameSettings {
  playerCount: 1 | 2 | 3 | 4;
  aimMode: AimMode;
  durationMinutes: number;
  players: PlayerConfig[];
}

export interface Player {
  id: number;
  colorId: PlayerColorId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  aimAngle: number;
  lastMoveAngle: number;
  reloadTimer: number; // 0 = ready, >0 counts down from 1.0s
  reloadDuration: number;
  invulnTimer: number;
  walkPhase: number;
  recoilOffset: number;
  carriedItems: number;
  feedFrames: number;
}

export interface Zombie {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  speed: number;
  walkPhase: number;
  hitFlash: number;
  knockX: number;
  knockY: number;
  variant: number;
}

export interface Bullet {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  life: number;
}

export type DropKind = 'log' | 'drop';

export interface DropItem {
  id: number;
  x: number;
  y: number;
  kind: DropKind;
  bobPhase: number;
  life: number;
}

export type ParticleKind = 'spark' | 'smoke' | 'blood' | 'wood' | 'muzzle' | 'ember';

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  kind: ParticleKind;
}

export type ObstacleKind = 'pine' | 'rock' | 'stump';

export interface Obstacle {
  x: number;
  y: number;
  radius: number;
  kind: ObstacleKind;
  variant: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface HudPlayerState {
  id: number;
  colorId: PlayerColorId;
  hp: number;
  maxHp: number;
  alive: boolean;
  carriedItems: number;
}

export interface HudSnapshot {
  status: GameStatus;
  players: HudPlayerState[];
  fireLevel: number; // 1..6
  itemProgress: number; // 0..2 deposited into fire (at 3 resets to 0 and +1 fireLevel)
  clockText: string; // e.g., "12:00 PM" .. "06:00 AM"
  kills: number;
  itemsCollected: number;
  muted: boolean;
}
