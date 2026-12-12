import { soundEngine } from './audio';
import {
  buildDlc2RoadGroundCanvas,
  drawDlc2ChristmasHouse,
  drawDlc2ExitArchway,
  drawDlc2FinaleQuote,
  drawDlc2ImpalaParked,
  drawDlc2RoadsideStatue,
  drawObstacle,
  drawParticle,
  drawZombie,
  PixelLightRenderer,
} from './sprites';
import {
  Dlc2ChristmasHouse,
  Dlc2LegId,
  Dlc2RoadsideStatue,
  EnemyKind,
  Obstacle,
  Particle,
  Zombie,
} from './types';

export type Dlc2CutsceneMode =
  | 'intro_departure'
  | 'statue_pass'
  | 'leg_drive'
  | 'prefinal_dawn'
  | 'final_impact'
  | 'gallery_reel';

export interface Dlc2CutsceneOptions {
  fromLeg?: Dlc2LegId;
  toLeg?: Dlc2LegId;
  carDamageTier?: 0 | 1 | 2 | 3;
  headlightsOn?: boolean;
  batteryRatio?: number;
}

interface Dlc2ReelSegment {
  mode: Exclude<Dlc2CutsceneMode, 'gallery_reel' | 'leg_drive'>;
  duration: number;
}

const CITY_IMPALA_MAX_SPEED = (62 * 2 + 5 * 2) * 3; // 402 px/s (standard City Impala speed)
const CITY_IMPALA_ACCEL = 195 * 3; // 585 px/s^2
const LEG_DRIVE_ACCEL_SECONDS = 5.0;
const LEG_DRIVE_STOP_SECONDS = 0.85;
const LEG_DRIVE_TOTAL_SECONDS = LEG_DRIVE_ACCEL_SECONDS + LEG_DRIVE_STOP_SECONDS;

const FINAL_IMPACT_AT = 2.15;
const FINAL_EXPLOSION_DURATION = 0.6;
const FINAL_BLACKOUT_AT = FINAL_IMPACT_AT + FINAL_EXPLOSION_DURATION; // 2.75s

const GALLERY_REEL_SEGMENTS: readonly Dlc2ReelSegment[] = [
  { mode: 'intro_departure', duration: 2.8 },
  { mode: 'statue_pass', duration: 4.0 },
  { mode: 'prefinal_dawn', duration: 3.6 },
  { mode: 'final_impact', duration: 9.1 },
];

export const DLC2_GALLERY_TOTAL_DURATION = GALLERY_REEL_SEGMENTS.reduce(
  (sum, s) => sum + s.duration,
  0
);

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

interface DriveZombieTarget {
  worldX: number;
  y: number;
  zombie: Zombie;
  hit: boolean;
  tumbleVx: number;
  tumbleVy: number;
  spin: number;
  alpha: number;
}

interface DriveStatueTarget {
  worldX: number;
  y: number;
  statue: Dlc2RoadsideStatue;
  shattered: boolean;
  shatterTimer: number;
}

interface DriveSideProp {
  worldX: number;
  obs: Obstacle;
}

export class Dlc2CutsceneDirector {
  public readonly mode: Dlc2CutsceneMode;
  public readonly duration: number;
  public elapsed = 0;

  private readonly viewW: number;
  private readonly viewH: number;
  private readonly seed: number;
  private readonly options: Dlc2CutsceneOptions;
  private readonly lightRenderer = new PixelLightRenderer();

  private bairroGround: HTMLCanvasElement;
  private roadsideGround: HTMLCanvasElement;
  private exitGround: HTMLCanvasElement;
  private driveGround: HTMLCanvasElement;

  private bairroHouses: Dlc2ChristmasHouse[];
  private roadsideStatue: Dlc2RoadsideStatue;
  private bruteActor: Zombie;

  private engineSoundPlayedIntro = false;
  private headlightClickPlayed = false;
  private statueEnginePlayed = false;
  private driveEnginePlayed1 = false;
  private driveEnginePlayed2 = false;
  private impactExplosionTriggered = false;
  private impactSilenceTriggered = false;

  // Dynamic leg_drive state
  private driveScrollX = 0;
  private driveSpeed = 0;
  private driveShake = 0;
  private driveZombies: DriveZombieTarget[] = [];
  private driveStatues: DriveStatueTarget[] = [];
  private driveSideProps: DriveSideProp[] = [];
  private fxParticles: Particle[] = [];

  // Dynamic final_impact explosion shake
  private impactShake = 0;

  constructor(
    mode: Dlc2CutsceneMode,
    seed: number,
    viewW = 960,
    viewH = 540,
    options: Dlc2CutsceneOptions = {}
  ) {
    this.mode = mode;
    this.seed = seed || 2026;
    this.viewW = viewW;
    this.viewH = viewH;
    this.options = options;
    this.duration =
      mode === 'gallery_reel'
        ? DLC2_GALLERY_TOTAL_DURATION
        : mode === 'leg_drive'
          ? LEG_DRIVE_TOTAL_SECONDS
          : GALLERY_REEL_SEGMENTS.find((s) => s.mode === mode)?.duration ?? 3.6;

    this.bairroGround = buildDlc2RoadGroundCanvas(viewW, viewH, 1, this.seed);
    this.roadsideGround = buildDlc2RoadGroundCanvas(viewW, viewH, 3, this.seed + 31);
    this.exitGround = buildDlc2RoadGroundCanvas(viewW, viewH, 5, this.seed + 79);
    this.driveGround = buildDlc2RoadGroundCanvas(viewW, viewH, 3, this.seed + 41);

    this.bairroHouses = [
      { id: 1, x: 112, y: 108, width: 120, height: 74, corner: 'tl', roofOnly: false, variant: 0 },
      { id: 2, x: viewW - 118, y: 108, width: 124, height: 74, corner: 'tr', roofOnly: false, variant: 1 },
      { id: 3, x: 170, y: viewH - 6, width: 144, height: 42, corner: 'bl', roofOnly: true, variant: 2 },
      { id: 4, x: viewW - 175, y: viewH - 6, width: 148, height: 42, corner: 'br', roofOnly: true, variant: 3 },
    ];

    this.roadsideStatue = { x: 500, y: 162, leg: 3 };

    this.bruteActor = {
      id: 99021,
      kind: 'brute',
      x: 590,
      y: 220,
      vx: 0,
      vy: 0,
      hp: 9,
      maxHp: 9,
      speed: 38,
      facingAngle: Math.PI / 2,
      walkPhase: 0,
      hitFlash: 0,
      knockX: 0,
      knockY: 0,
      variant: 0,
      burnTimer: 0,
      burnTickTimer: 0,
      burnDamage: 0,
      repelTimer: 0,
      repelOriginX: 0,
      repelOriginY: 0,
      stolenFuel: 0,
      emergeTimer: 0,
      lastHitByPlayerId: null,
    };

    if (mode === 'leg_drive') {
      this.initLegDriveEntities();
    }
  }

  private initLegDriveEntities() {
    const roadCenterY = Math.round(this.viewH * 0.51);
    const roadTop = Math.round(this.viewH * 0.36);
    const roadBot = Math.round(this.viewH * 0.66);
    const baseCarX = Math.round(this.viewW * 0.44);
    const fromLeg = this.options.fromLeg ?? 1;

    // Deterministic seeded PRNG for consistent road runover entities
    let s = (this.seed ^ (fromLeg * 0x9e3779b1)) >>> 0;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    const kindPool: EnemyKind[] =
      fromLeg >= 3
        ? ['normal', 'runner', 'gnawer', 'spitter', 'tracker']
        : fromLeg === 2
          ? ['normal', 'runner', 'gnawer']
          : ['normal', 'runner'];

    // Spawn 9 zombies along the 5-second straight-line road run (~2000px travel distance)
    for (let i = 0; i < 9; i++) {
      const worldX = baseCarX + 260 + i * 190 + Math.round((rng() - 0.5) * 48);
      const y = roadCenterY + Math.round((rng() - 0.5) * 44);
      const kind = kindPool[Math.floor(rng() * kindPool.length)] ?? 'normal';
      this.driveZombies.push({
        worldX,
        y,
        zombie: {
          id: 98000 + i,
          kind,
          x: worldX,
          y,
          vx: -18,
          vy: 0,
          hp: 3,
          maxHp: 3,
          speed: 35,
          facingAngle: Math.PI,
          walkPhase: rng() * Math.PI * 2,
          hitFlash: 0,
          knockX: 0,
          knockY: 0,
          variant: i % 4,
          burnTimer: 0,
          burnTickTimer: 0,
          burnDamage: 0,
          repelTimer: 0,
          repelOriginX: 0,
          repelOriginY: 0,
          stolenFuel: 0,
          emergeTimer: 0,
          lastHitByPlayerId: null,
        },
        hit: false,
        tumbleVx: 0,
        tumbleVy: 0,
        spin: 0,
        alpha: 1,
      });
    }

    // Spawn 3 statues on/along the road path so the Impala hits & runs them over
    const statueOffsets = [640, 1180, 1690];
    statueOffsets.forEach((off, idx) => {
      const worldX = baseCarX + off;
      const y = roadCenterY + (idx % 2 === 0 ? -12 : 14);
      this.driveStatues.push({
        worldX,
        y,
        statue: { x: worldX, y, leg: fromLeg },
        shattered: false,
        shatterTimer: 0,
      });
    });

    // Roadside pine trees & rocks scrolling along upper & lower shoulders
    for (let x = 60; x < 2900; x += 95) {
      const topY = Math.round(48 + rng() * Math.max(24, roadTop - 76));
      this.driveSideProps.push({
        worldX: x + Math.round(rng() * 34),
        obs: {
          x: 0,
          y: topY,
          radius: 14,
          kind: rng() < 0.25 ? 'rock' : 'pine',
          variant: Math.floor(rng() * 4),
        },
      });
      const botY = Math.round(roadBot + 38 + rng() * Math.max(24, this.viewH - roadBot - 70));
      this.driveSideProps.push({
        worldX: x + 42 + Math.round(rng() * 30),
        obs: {
          x: 0,
          y: botY,
          radius: 14,
          kind: rng() < 0.28 ? 'bush' : 'pine',
          variant: Math.floor(rng() * 4),
        },
      });
    }
  }

  public isFinished(): boolean {
    return this.elapsed >= this.duration;
  }

  public isSilenceBlackoutActive(): boolean {
    const active = this.resolveActiveSegment();
    if (active.segment !== 'final_impact') return false;
    return active.localElapsed >= FINAL_BLACKOUT_AT;
  }

  public getClockOverrideText(): string | null {
    const active = this.resolveActiveSegment();
    if (active.segment === 'intro_departure') return '21:00';
    if (active.segment === 'statue_pass') return '03:00';
    if (active.segment === 'prefinal_dawn') {
      const norm = Math.max(0, Math.min(1, active.localElapsed / active.segmentDuration));
      const min = Math.min(57, 54 + Math.floor(norm * 4));
      return `05:${min.toString().padStart(2, '0')}`;
    }
    if (active.segment === 'final_impact') {
      return active.localElapsed >= FINAL_BLACKOUT_AT ? '05:58' : '05:57';
    }
    return null;
  }

  private resolveActiveSegment(): {
    segment: Exclude<Dlc2CutsceneMode, 'gallery_reel'>;
    localElapsed: number;
    segmentDuration: number;
  } {
    if (this.mode !== 'gallery_reel') {
      return {
        segment: this.mode,
        localElapsed: Math.max(0, Math.min(this.duration, this.elapsed)),
        segmentDuration: this.duration,
      };
    }
    let acc = 0;
    for (const seg of GALLERY_REEL_SEGMENTS) {
      if (this.elapsed < acc + seg.duration || seg === GALLERY_REEL_SEGMENTS[GALLERY_REEL_SEGMENTS.length - 1]) {
        return {
          segment: seg.mode,
          localElapsed: Math.max(0, Math.min(seg.duration, this.elapsed - acc)),
          segmentDuration: seg.duration,
        };
      }
      acc += seg.duration;
    }
    return { segment: 'final_impact', localElapsed: 0, segmentDuration: 9.1 };
  }

  private spawnBurstParticles(
    x: number,
    y: number,
    count: number,
    colors: string[],
    kind: Particle['kind'],
    speedScale = 1
  ) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (55 + Math.random() * 145) * speedScale;
      this.fxParticles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 10,
        z: 4 + Math.random() * 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.72,
        vz: 38 + Math.random() * 72,
        color: colors[i % colors.length],
        size: 2 + Math.floor(Math.random() * 3),
        life: 0.38 + Math.random() * 0.28,
        maxLife: 0.66,
        kind,
      });
    }
  }

  private updateFxParticles(dt: number) {
    if (this.fxParticles.length === 0) return;
    const alive: Particle[] = [];
    for (const p of this.fxParticles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.vz -= 210 * dt;
      p.vx *= Math.pow(0.22, dt);
      p.vy *= Math.pow(0.22, dt);
      alive.push(p);
    }
    this.fxParticles = alive;
  }

  public update(dt: number) {
    this.elapsed = Math.min(this.duration, this.elapsed + dt);
    const { segment, localElapsed } = this.resolveActiveSegment();

    this.updateFxParticles(dt);
    if (this.driveShake > 0) this.driveShake = Math.max(0, this.driveShake - dt * 18);
    if (this.impactShake > 0) this.impactShake = Math.max(0, this.impactShake - dt * 20);

    if (segment === 'intro_departure') {
      if (!this.engineSoundPlayedIntro && localElapsed >= 0.1) {
        this.engineSoundPlayedIntro = true;
        soundEngine.playImpalaEngineDrive();
      }
      if (!this.headlightClickPlayed && localElapsed >= 0.72) {
        this.headlightClickPlayed = true;
        soundEngine.playHeadlightSwitch(true);
      }
    } else if (segment === 'statue_pass') {
      if (!this.statueEnginePlayed && localElapsed >= 0.15) {
        this.statueEnginePlayed = true;
        soundEngine.playImpalaEngineDrive();
      }
    } else if (segment === 'leg_drive') {
      if (!this.driveEnginePlayed1 && localElapsed >= 0.05) {
        this.driveEnginePlayed1 = true;
        soundEngine.playImpalaEngineDrive();
      }
      if (!this.driveEnginePlayed2 && localElapsed >= 2.2) {
        this.driveEnginePlayed2 = true;
        soundEngine.playImpalaEngineDrive();
      }

      if (localElapsed <= LEG_DRIVE_ACCEL_SECONDS) {
        this.driveSpeed = Math.min(CITY_IMPALA_MAX_SPEED, this.driveSpeed + CITY_IMPALA_ACCEL * dt);
      } else {
        const stopNorm = Math.min(1, (localElapsed - LEG_DRIVE_ACCEL_SECONDS) / LEG_DRIVE_STOP_SECONDS);
        this.driveSpeed = CITY_IMPALA_MAX_SPEED * (1 - smoothstep(stopNorm));
      }

      this.driveScrollX += this.driveSpeed * dt;

      const baseCarX = Math.round(this.viewW * 0.44);
      const carScreenX = this.computeLegDriveCarScreenX(localElapsed, baseCarX);
      const carWorldX = this.driveScrollX + carScreenX;
      const roadCenterY = Math.round(this.viewH * 0.51);

      // Tire smoke while accelerating or hard-braking
      if (
        (localElapsed < 1.2 || localElapsed > LEG_DRIVE_ACCEL_SECONDS) &&
        this.driveSpeed > 28 &&
        Math.random() < dt * 28
      ) {
        this.fxParticles.push({
          x: carScreenX - 34,
          y: roadCenterY + (Math.random() < 0.5 ? -10 : 10),
          z: 3,
          vx: -60 - Math.random() * 45,
          vy: (Math.random() - 0.5) * 24,
          vz: 14 + Math.random() * 14,
          color: localElapsed > LEG_DRIVE_ACCEL_SECONDS ? '#dcebfa' : '#9aa5ba',
          size: 3,
          life: 0.34,
          maxLife: 0.34,
          kind: 'smoke',
        });
      }

      // Update zombies & run-over collisions
      for (const dz of this.driveZombies) {
        if (!dz.hit) {
          dz.worldX -= 22 * dt;
          dz.zombie.walkPhase += dt * 7;
          if (carWorldX + 36 >= dz.worldX - 10 && carWorldX - 32 <= dz.worldX + 12) {
            dz.hit = true;
            dz.tumbleVx = Math.max(220, this.driveSpeed * 0.72);
            dz.tumbleVy = (dz.y >= roadCenterY ? 1 : -1) * (135 + Math.random() * 85);
            dz.zombie.hitFlash = 0.16;
            this.driveShake = Math.max(this.driveShake, 5.5);
            soundEngine.playZombieHit();
            const sx = dz.worldX - this.driveScrollX;
            this.spawnBurstParticles(sx, dz.y - 8, 9, ['#ff5247', '#b31d17', '#ffe07d'], 'blood', 0.9);
          }
        } else {
          dz.worldX += dz.tumbleVx * dt;
          dz.y += dz.tumbleVy * dt;
          dz.tumbleVx *= Math.pow(0.18, dt);
          dz.tumbleVy *= Math.pow(0.18, dt);
          dz.spin += dt * 14;
          dz.alpha = Math.max(0, dz.alpha - dt * 1.45);
        }
      }

      // Update roadside statues & smash collisions
      for (const ds of this.driveStatues) {
        if (!ds.shattered) {
          if (carWorldX + 36 >= ds.worldX - 10 && carWorldX - 30 <= ds.worldX + 10) {
            ds.shattered = true;
            ds.shatterTimer = 0.01;
            this.driveShake = Math.max(this.driveShake, 7.5);
            soundEngine.playStatueShatter();
            const sx = ds.worldX - this.driveScrollX;
            this.spawnBurstParticles(
              sx,
              ds.y - 10,
              14,
              ['#818b9e', '#5f6778', '#cfd8eb', '#ffb74d'],
              'wood',
              1.1
            );
          }
        } else {
          ds.shatterTimer += dt;
        }
      }
    } else if (segment === 'final_impact') {
      const roadCenterY = Math.round(this.viewH * 0.51);
      if (localElapsed < FINAL_IMPACT_AT) {
        const bruteWalkT = Math.min(1, localElapsed / 1.9);
        this.bruteActor.x = 588 - bruteWalkT * 24;
        this.bruteActor.y = 204 + smoothstep(bruteWalkT) * 70;
        this.bruteActor.facingAngle = Math.atan2(276 - this.bruteActor.y, 460 - this.bruteActor.x);
        this.bruteActor.walkPhase += dt * 4.5;
      } else {
        if (!this.impactExplosionTriggered) {
          this.impactExplosionTriggered = true;
          this.impactShake = 11;
          soundEngine.playDynamiteExplode();
          soundEngine.playPanClang();
          const explosionX = 548;
          this.spawnBurstParticles(
            explosionX,
            roadCenterY - 4,
            34,
            ['#fff5b8', '#ffae33', '#ff5226', '#c92a24', '#3b3e47'],
            'ember',
            1.65
          );
          this.spawnBurstParticles(
            explosionX,
            roadCenterY - 8,
            18,
            ['#3b3e47', '#6c7382', '#ff8c2b'],
            'smoke',
            1.1
          );
        }
        if (localElapsed >= FINAL_BLACKOUT_AT && !this.impactSilenceTriggered) {
          this.impactSilenceTriggered = true;
          soundEngine.silenceAllForCutscene(true);
        }
      }
    }
  }

  private computeLegDriveCarScreenX(localElapsed: number, baseCarX: number): number {
    if (localElapsed <= 1.2) {
      return baseCarX + smoothstep(localElapsed / 1.2) * 34;
    }
    if (localElapsed <= LEG_DRIVE_ACCEL_SECONDS) {
      return baseCarX + 34;
    }
    const stopNorm = Math.min(1, (localElapsed - LEG_DRIVE_ACCEL_SECONDS) / LEG_DRIVE_STOP_SECONDS);
    return baseCarX + 34 * (1 - smoothstep(stopNorm));
  }

  public render(ctx: CanvasRenderingContext2D, viewW: number, viewH: number) {
    const { segment, localElapsed, segmentDuration } = this.resolveActiveSegment();
    const norm = Math.max(0, Math.min(1, localElapsed / Math.max(0.05, segmentDuration)));
    const roadCenterY = Math.round(viewH * 0.51);

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (segment === 'final_impact' && localElapsed >= FINAL_BLACKOUT_AT) {
      // Total black screen after 0.6s explosion, frozen 05:58 + quote
      ctx.fillStyle = '#030407';
      ctx.fillRect(0, 0, viewW, viewH);
      const quoteAlpha = Math.max(0, Math.min(1, (localElapsed - (FINAL_BLACKOUT_AT + 0.5)) / 1.1));
      drawDlc2FinaleQuote(ctx, viewW, viewH, quoteAlpha);
    } else if (segment === 'leg_drive') {
      if (this.driveShake > 0.1) {
        ctx.translate(
          Math.round((Math.random() - 0.5) * this.driveShake),
          Math.round((Math.random() - 0.5) * this.driveShake)
        );
      }
      const scrollOff = Math.floor(this.driveScrollX) % viewW;
      ctx.drawImage(this.driveGround, -scrollOff, 0);
      ctx.drawImage(this.driveGround, viewW - scrollOff, 0);

      const baseCarX = Math.round(viewW * 0.44);
      const carX = this.computeLegDriveCarScreenX(localElapsed, baseCarX);
      const isBraking = localElapsed > LEG_DRIVE_ACCEL_SECONDS;

      const drawList: Array<{ y: number; draw: () => void }> = [];

      for (const prop of this.driveSideProps) {
        const sx = prop.worldX - this.driveScrollX;
        if (sx < -48 || sx > viewW + 48) continue;
        drawList.push({
          y: prop.obs.y,
          draw: () => drawObstacle(ctx, { ...prop.obs, x: sx }),
        });
      }

      for (const ds of this.driveStatues) {
        const sx = ds.worldX - this.driveScrollX;
        if (sx < -44 || sx > viewW + 44) continue;
        if (ds.shattered) {
          drawList.push({
            y: ds.y,
            draw: () => {
              const rx = Math.round(sx);
              const ry = Math.round(ds.y);
              ctx.fillStyle = '#4e5566';
              ctx.fillRect(rx - 8, ry - 3, 16, 6);
              ctx.fillStyle = '#7b859c';
              ctx.fillRect(rx - 6, ry - 4, 6, 3);
              ctx.fillRect(rx + 2, ry - 2, 5, 3);
              ctx.fillStyle = '#aeb9cf';
              ctx.fillRect(rx - 3, ry - 5, 3, 2);
            },
          });
          continue;
        }
        drawList.push({
          y: ds.y,
          draw: () => drawDlc2RoadsideStatue(ctx, { ...ds.statue, x: sx, y: ds.y }, this.elapsed),
        });
      }

      for (const dz of this.driveZombies) {
        if (dz.alpha <= 0.02) continue;
        const sx = dz.worldX - this.driveScrollX;
        if (sx < -44 || sx > viewW + 44) continue;
        drawList.push({
          y: dz.y,
          draw: () => {
            ctx.save();
            ctx.globalAlpha = dz.alpha;
            if (dz.hit) {
              ctx.translate(Math.round(sx), Math.round(dz.y));
              ctx.rotate(dz.spin);
              drawZombie(ctx, { ...dz.zombie, x: 0, y: 0 }, this.elapsed);
            } else {
              drawZombie(ctx, { ...dz.zombie, x: sx, y: dz.y }, this.elapsed);
            }
            ctx.restore();
          },
        });
      }

      const headlightsOn = this.options.headlightsOn ?? true;
      const batteryRatio = Math.max(0.28, this.options.batteryRatio ?? 0.65);
      const dmgTier = this.options.carDamageTier ?? 0;

      drawList.push({
        y: roadCenterY,
        draw: () => {
          drawDlc2ImpalaParked(
            ctx,
            carX,
            roadCenterY,
            0,
            dmgTier,
            headlightsOn,
            batteryRatio,
            0,
            0,
            this.elapsed,
            0
          );
          if (isBraking) {
            ctx.fillStyle = '#ff6b5e';
            ctx.fillRect(Math.round(carX) - 40, roadCenterY - 11, 4, 6);
            ctx.fillRect(Math.round(carX) - 40, roadCenterY + 5, 4, 6);
          }
        },
      });

      drawList.sort((a, b) => a.y - b.y);
      for (const item of drawList) item.draw();

      for (const p of this.fxParticles) {
        drawParticle(ctx, p);
      }

      const cones = headlightsOn
        ? [
            {
              x: carX + 34,
              y: roadCenterY,
              angle: 0,
              halfFovRad: (31 * Math.PI) / 180,
              rangePx: 145 + batteryRatio * 125,
              intensity: 0.72 + batteryRatio * 0.28,
            },
          ]
        : [];
      this.lightRenderer.render(
        ctx,
        viewW,
        viewH,
        carX,
        roadCenterY,
        [{ x: carX - 6, y: roadCenterY + 6, radius: 74 }],
        0,
        0,
        [],
        this.elapsed,
        0,
        false,
        [],
        [],
        false,
        cones
      );
    } else if (segment === 'intro_departure') {
      ctx.drawImage(this.bairroGround, 0, 0);
      const drawList: Array<{ y: number; draw: () => void }> = [];
      for (const h of this.bairroHouses) {
        drawList.push({ y: h.y, draw: () => drawDlc2ChristmasHouse(ctx, h, this.elapsed) });
      }
      const moveT = smoothstep(Math.min(1, norm / 0.72));
      const carX = 110 + moveT * 310;
      const headlightsOn = localElapsed >= 0.72;
      drawList.push({
        y: roadCenterY,
        draw: () =>
          drawDlc2ImpalaParked(ctx, carX, roadCenterY, 0, 0, headlightsOn, 0.5, 0, 0, this.elapsed, 0),
      });
      drawList.sort((a, b) => a.y - b.y);
      for (const item of drawList) item.draw();

      const cones = headlightsOn
        ? [
            {
              x: carX + 34,
              y: roadCenterY,
              angle: 0,
              halfFovRad: (30 * Math.PI) / 180,
              rangePx: 230,
              intensity: 0.96,
            },
          ]
        : [];
      this.lightRenderer.render(
        ctx,
        viewW,
        viewH,
        carX,
        roadCenterY,
        [{ x: carX - 10, y: roadCenterY + 6, radius: 54 }],
        0,
        0,
        [],
        this.elapsed,
        0,
        false,
        [],
        [],
        false,
        cones
      );
    } else if (segment === 'statue_pass') {
      ctx.drawImage(this.roadsideGround, 0, 0);

      // Slows down in front of the roadside statue, pauses briefly, then accelerates away
      let carX = 120;
      if (norm < 0.38) {
        const p = norm / 0.38;
        const easeOut = 1 - Math.pow(1 - p, 2.2);
        carX = 120 + easeOut * 335;
      } else if (norm < 0.62) {
        const p = (norm - 0.38) / 0.24;
        carX = 455 + p * 28;
      } else {
        const p = (norm - 0.62) / 0.38;
        const easeIn = p * p * 1.05;
        carX = 483 + Math.min(1, easeIn) * 410;
      }

      const drawList: Array<{ y: number; draw: () => void }> = [
        {
          y: this.roadsideStatue.y,
          draw: () => drawDlc2RoadsideStatue(ctx, this.roadsideStatue, this.elapsed),
        },
        {
          y: roadCenterY,
          draw: () =>
            drawDlc2ImpalaParked(ctx, carX, roadCenterY, 0, 1, true, 0.56, 0, 0, this.elapsed, 0),
        },
      ];
      drawList.sort((a, b) => a.y - b.y);
      for (const item of drawList) item.draw();

      const lookStatue =
        norm >= 0.3 && norm <= 0.65 ? -0.18 * Math.sin(((norm - 0.3) / 0.35) * Math.PI) : 0;
      this.lightRenderer.render(
        ctx,
        viewW,
        viewH,
        carX,
        roadCenterY,
        [{ x: carX, y: roadCenterY + 6, radius: 48 }],
        0,
        0,
        [],
        this.elapsed,
        0,
        false,
        [{ x: this.roadsideStatue.x, y: this.roadsideStatue.y - 12, radius: 74, intensity: 0.48 }],
        [],
        false,
        [
          {
            x: carX + 34,
            y: roadCenterY,
            angle: lookStatue,
            halfFovRad: (34 * Math.PI) / 180,
            rangePx: 265,
            intensity: 1,
          },
        ]
      );
    } else if (segment === 'prefinal_dawn') {
      // No dawn light in pre-final scene
      ctx.drawImage(this.exitGround, 0, 0);
      const carX = 240 + smoothstep(norm) * 140;

      const drawList: Array<{ y: number; draw: () => void }> = [
        {
          y: roadCenterY,
          draw: () =>
            drawDlc2ImpalaParked(ctx, carX, roadCenterY, 0, 2, true, 0.45, 0, 0, this.elapsed, 0),
        },
        {
          y: roadCenterY + 12,
          draw: () => drawDlc2ExitArchway(ctx, 790, roadCenterY, 0),
        },
      ];
      drawList.sort((a, b) => a.y - b.y);
      for (const item of drawList) item.draw();

      this.lightRenderer.render(
        ctx,
        viewW,
        viewH,
        carX,
        roadCenterY,
        [{ x: carX, y: roadCenterY + 6, radius: 52 }],
        0,
        0,
        [],
        this.elapsed,
        0,
        false,
        [],
        [],
        false,
        [
          {
            x: carX + 34,
            y: roadCenterY,
            angle: 0,
            halfFovRad: (31 * Math.PI) / 180,
            rangePx: 250,
            intensity: 0.94,
          },
        ]
      );
    } else if (segment === 'final_impact') {
      if (this.impactShake > 0.1) {
        ctx.translate(
          Math.round((Math.random() - 0.5) * this.impactShake),
          Math.round((Math.random() - 0.5) * this.impactShake)
        );
      }
      ctx.drawImage(this.exitGround, 0, 0);
      const approachT = Math.min(1, localElapsed / FINAL_IMPACT_AT);
      const carX = 365 + approachT * approachT * 155;
      const exploding = localElapsed >= FINAL_IMPACT_AT;
      const expNorm = exploding
        ? Math.min(1, (localElapsed - FINAL_IMPACT_AT) / FINAL_EXPLOSION_DURATION)
        : 0;
      const bruteY = this.bruteActor.y;

      const drawList: Array<{ y: number; draw: () => void }> = [
        {
          y: roadCenterY,
          draw: () =>
            drawDlc2ImpalaParked(
              ctx,
              carX,
              roadCenterY,
              exploding ? -0.06 : 0,
              exploding ? 3 : 2,
              !exploding,
              0.42,
              exploding && expNorm < 0.3 ? 0.16 : 0,
              0,
              this.elapsed,
              0
            ),
        },
        {
          y: bruteY,
          draw: () =>
            drawZombie(
              ctx,
              exploding
                ? { ...this.bruteActor, hitFlash: expNorm < 0.35 ? 0.16 : 0 }
                : this.bruteActor,
              this.elapsed
            ),
        },
        {
          y: roadCenterY + 12,
          draw: () => drawDlc2ExitArchway(ctx, 790, roadCenterY, 0),
        },
      ];
      drawList.sort((a, b) => a.y - b.y);
      for (const item of drawList) item.draw();

      if (exploding) {
        const expX = carX + 26;
        const expY = roadCenterY - 4;
        const ringR = 18 + expNorm * 96;
        ctx.save();
        ctx.fillStyle = `rgba(255, 110, 32, ${(0.68 * (1 - expNorm * 0.55)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(expX, expY, ringR * 0.82, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 224, 120, ${(0.72 * (1 - expNorm * 0.65)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(expX, expY, ringR * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 244, 185, ${(0.9 * (1 - expNorm)).toFixed(3)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(expX, expY, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const p of this.fxParticles) {
        drawParticle(ctx, p);
      }

      const blastLights = exploding
        ? [{ x: carX + 26, y: roadCenterY, radius: 195 + Math.sin(expNorm * Math.PI) * 90 }]
        : [{ x: carX, y: roadCenterY + 6, radius: 50 }];

      this.lightRenderer.render(
        ctx,
        viewW,
        viewH,
        carX,
        roadCenterY,
        blastLights,
        0,
        0,
        [],
        this.elapsed,
        0,
        false,
        [],
        [],
        false,
        exploding
          ? []
          : [
              {
                x: carX + 34,
                y: roadCenterY,
                angle: 0,
                halfFovRad: (32 * Math.PI) / 180,
                rangePx: 265,
                intensity: 1,
              },
            ]
      );

      if (exploding && expNorm < 0.28) {
        const flashA = 0.52 * (1 - expNorm / 0.28);
        ctx.fillStyle = `rgba(255, 232, 168, ${flashA.toFixed(3)})`;
        ctx.fillRect(0, 0, viewW, viewH);
      }
    }

    // Smooth entry/exit fades for non-impact segments
    let fadeAlpha = 0;
    if (segment === 'intro_departure' && localElapsed < 0.4) {
      fadeAlpha = 1 - localElapsed / 0.4;
    } else if (segment === 'leg_drive' && localElapsed < 0.25) {
      fadeAlpha = 1 - localElapsed / 0.25;
    } else if (this.mode === 'gallery_reel' && segment !== 'final_impact' && localElapsed > segmentDuration - 0.35) {
      fadeAlpha = Math.min(1, (localElapsed - (segmentDuration - 0.35)) / 0.35);
    } else if (this.mode === 'gallery_reel' && segment !== 'intro_departure' && localElapsed < 0.35) {
      fadeAlpha = Math.max(0, 1 - localElapsed / 0.35);
    }
    if (fadeAlpha > 0.01) {
      ctx.fillStyle = `rgba(3, 4, 7, ${fadeAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // Panoramic black letterbox bars (signal non-interactive cutscene/transition)
    const barH = Math.round(viewH * 0.11);
    ctx.fillStyle = '#030407';
    ctx.fillRect(0, 0, viewW, barH);
    ctx.fillRect(0, viewH - barH, viewW, barH);

    // Optional frozen clock badge during scenes 3 & 4 in gallery/gameplay
    const clockBadge = this.getClockOverrideText();
    if (clockBadge && (segment === 'prefinal_dawn' || segment === 'final_impact')) {
      ctx.font = 'bold 12px "Press Start 2P", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#030407';
      ctx.fillText(clockBadge, viewW - 22, 16);
      ctx.fillStyle = segment === 'final_impact' && localElapsed >= FINAL_BLACKOUT_AT ? '#ffcf70' : '#f5efe0';
      ctx.fillText(clockBadge, viewW - 24, 14);
    }

    ctx.restore();
  }
}
