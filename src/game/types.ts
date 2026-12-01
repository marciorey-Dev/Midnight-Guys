export type GameStatus = 'TITLE' | 'PLAYING' | 'PAUSED' | 'ROUND_CLEAR' | 'GAME_OVER';

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  aimAngle: number;
  reloadTimer: number; // 0 = ready, >0 counts down from 1.0s
  reloadDuration: number;
  invulnTimer: number;
  walkPhase: number;
  recoilOffset: number;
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

export interface HudSnapshot {
  status: GameStatus;
  hp: number;
  maxHp: number;
  fireLevel: number; // 1..7
  itemProgress: number; // 0..2 deposited into fire (at 3 resets to 0 and +1 fireLevel)
  carriedItems: number; // items carried by player waiting to be deposited at campfire
  clockText: string; // e.g., "12:00 PM" .. "06:00 AM"
  kills: number;
  itemsCollected: number;
  muted: boolean;
}
