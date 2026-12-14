import { soundEngine } from './audio';
import {
  buildDlc3IsolatedCutsceneGroundCanvas,
  drawDlc3BorderSign,
  drawDlc3JessicaStatue,
  drawDlc3StreetLamp,
  drawDlc3TrafficCar,
  drawDlc3VisitorSilhouette,
  drawParticle,
  drawPlayer,
  drawZombie,
  PixelLightRenderer,
} from './sprites';
import { Dlc3StreetLamp, Dlc3TrafficCar, Particle, Player, Zombie } from './types';

export type Dlc3CutsceneMode =
  | 'intro_car'
  | 'border_sign'
  | 'final_statue'
  | 'gallery_reel';

interface Dlc3ReelSegment {
  mode: Exclude<Dlc3CutsceneMode, 'gallery_reel'>;
  duration: number;
}

const GALLERY_REEL_SEGMENTS: readonly Dlc3ReelSegment[] = [
  { mode: 'intro_car', duration: 6.6 },
  { mode: 'border_sign', duration: 2.8 },
  { mode: 'final_statue', duration: 9.9 },
];

export const DLC3_GALLERY_TOTAL_DURATION = GALLERY_REEL_SEGMENTS.reduce(
  (sum, s) => sum + s.duration,
  0
);

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function makeCutsceneJessica(x: number, y: number): Player {
  return {
    id: 1,
    colorId: 'jessica',
    x,
    y,
    vx: 0,
    vy: 0,
    knockVx: 0,
    knockVy: 0,
    stunTimer: 0,
    hp: 4,
    maxHp: 4,
    alive: true,
    downed: false,
    eliminated: false,
    reviveProgress: 0,
    sacrificeProgress: 0,
    carryingPlayerId: null,
    carriedByPlayerId: null,
    aimAngle: 0,
    lastMoveAngle: 0,
    reloadTimer: 0,
    reloadDuration: 1,
    invulnTimer: 0,
    walkPhase: 0,
    recoilOffset: 0,
    carriedBranches: 0,
    carriedTrunks: 0,
    carriedCharcoal: 0,
    carriedMotoParts: 0,
    pocketEmbers: 0,
    torchActive: false,
    torchAttackCooldown: 0,
    torchSwingTimer: 0,
    rekindleProgress: 0,
    axeSwingTimer: 0,
    meleeHitCooldown: 0,
    chopTickTimer: 0,
    feedFrames: 0,
    woodpileCooldown: 0,
    lastFriendlyHitByPlayerId: null,
    score: 0,
    kills: 0,
    fuelDelivered: 0,
    treesChopped: 0,
    revives: 0,
    rekindles: 0,
    downedCount: 0,
    friendlyFireKills: 0,
    friendlyFireDamage: 0,
    sacrificedTeammates: 0,
    idleNearFireSeconds: 0,
    primaryWeapon: 'axe',
    secondaryWeapon: 'starter',
    weaponChargeTimer: 0,
    spearThrustTimer: 0,
    panSwingTimer: 0,
    chainsawHeatTimer: 0,
    chainsawOverheatTimer: 0,
    chainsawActive: false,
    nailgunBurstRemaining: 0,
    nailgunBurstTick: 0,
    activeWeaponSlot: 2,
    shootHoldTimer: 0,
    shootSwitchTriggered: false,
    slots: ['axe', 'starter', 'starter', 'starter'],
    activeSecondaryIndex: 0,
  };
}

function makeCutsceneZombie(id: number, x: number, y: number, facingAngle: number): Zombie {
  return {
    id,
    kind: id % 2 === 0 ? 'runner' : 'normal',
    x,
    y,
    vx: 0,
    vy: 0,
    hp: 3,
    maxHp: 3,
    speed: 45,
    facingAngle,
    walkPhase: id * 1.1,
    hitFlash: 0,
    knockX: 0,
    knockY: 0,
    variant: id % 4,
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
}

export class Dlc3CutsceneDirector {
  public readonly mode: Dlc3CutsceneMode;
  public readonly duration: number;
  public elapsed = 0;

  private readonly seed: number;
  private readonly viewW: number;
  private readonly viewH: number;
  private readonly lightRenderer = new PixelLightRenderer();
  private sceneCanvases: Record<Exclude<Dlc3CutsceneMode, 'gallery_reel'>, HTMLCanvasElement>;
  private activeSegmentName: Exclude<Dlc3CutsceneMode, 'gallery_reel'>;

  private jessica!: Player;
  private starterCar!: Dlc3TrafficCar;
  private parkedCars: Dlc3TrafficCar[] = [];
  private sceneLamps: Dlc3StreetLamp[] = [];
  private leftZombies: Zombie[] = [];
  private rightZombies: Zombie[] = [];
  private fxParticles: Particle[] = [];

  private introGaspPlayed = false;
  private introAlarmPlayed = false;
  private introCarStopDustPlayed = false;
  private finalGaspPlayed = false;
  private finalHitPlayed = false;
  private finalFlashOffPlayed = false;
  private finalLanternDropPlayed = false;
  private finalFlashClicksPlayed = 0;

  constructor(mode: Dlc3CutsceneMode, seed: number, viewW = 960, viewH = 540) {
    this.mode = mode;
    this.seed = seed || 2026;
    this.viewW = viewW;
    this.viewH = viewH;
    this.duration =
      mode === 'gallery_reel'
        ? DLC3_GALLERY_TOTAL_DURATION
        : GALLERY_REEL_SEGMENTS.find((s) => s.mode === mode)?.duration ?? 4.4;

    this.sceneCanvases = {
      intro_car: buildDlc3IsolatedCutsceneGroundCanvas('intro_car', viewW, viewH, this.seed),
      border_sign: buildDlc3IsolatedCutsceneGroundCanvas('border_sign', viewW, viewH, this.seed),
      final_statue: buildDlc3IsolatedCutsceneGroundCanvas('final_statue', viewW, viewH, this.seed),
    };

    const initialSegment: Exclude<Dlc3CutsceneMode, 'gallery_reel'> =
      mode === 'gallery_reel' ? 'intro_car' : mode;
    this.activeSegmentName = initialSegment;
    this.resetSegmentEntities(initialSegment);
  }

  private resetSegmentEntities(segment: Exclude<Dlc3CutsceneMode, 'gallery_reel'>) {
    this.activeSegmentName = segment;
    this.fxParticles = [];
    this.introGaspPlayed = false;
    this.introAlarmPlayed = false;
    this.introCarStopDustPlayed = false;
    this.finalGaspPlayed = false;
    this.finalHitPlayed = false;
    this.finalFlashOffPlayed = false;
    this.finalLanternDropPlayed = false;
    this.finalFlashClicksPlayed = 0;

    const baseCar: Dlc3TrafficCar = {
      id: 9001,
      x: segment === 'intro_car' ? -96 : 215,
      y: 256,
      width: 68,
      height: 30,
      angle: -0.05,
      variant: 0,
      colorVariant: 1,
      segment: 'forest_edge',
      state: 'intact',
      hp: 100,
      maxHp: 100,
      hitFlash: 0,
      hasAlarm: true,
      alarmActiveTimer: 0,
      alarmSide: 'left',
      hasPresent: false,
      presentColor: 0,
      lootKind: 'inhaler',
      lootProgress: 0,
      burnTimer: 0,
      maxBurnTimer: 3.5,
      isStarterCar: true,
    };

    this.starterCar = { ...baseCar };
    this.parkedCars = [];
    this.sceneLamps = [];
    this.leftZombies = [];
    this.rightZombies = [];

    if (segment === 'intro_car') {
      this.jessica = makeCutsceneJessica(212, 262);
      this.parkedCars = [
        { ...baseCar, id: 9002, x: 430, y: 205, angle: 0.08, colorVariant: 0, isStarterCar: false, hasPresent: true, hasAlarm: false },
        { ...baseCar, id: 9003, x: 590, y: 318, angle: -0.04, colorVariant: 2, isStarterCar: false, hasPresent: false, hasAlarm: false },
      ];
      this.leftZombies = [
        makeCutsceneZombie(1, 56, 232, 0),
        makeCutsceneZombie(2, 34, 286, 0),
        makeCutsceneZombie(3, 62, 338, 0),
      ];
      this.rightZombies = [
        makeCutsceneZombie(4, this.viewW - 58, 224, Math.PI),
        makeCutsceneZombie(5, this.viewW - 38, 284, Math.PI),
        makeCutsceneZombie(6, this.viewW - 64, 340, Math.PI),
      ];
    } else if (segment === 'border_sign') {
      const borderX = Math.round(this.viewW * (460 / 960));
      this.jessica = makeCutsceneJessica(340, 286);
      this.parkedCars = [
        { ...baseCar, id: 9004, x: borderX - 220, y: 214, angle: 0.04, segment: 'traffic_core', colorVariant: 3, isStarterCar: false, hasAlarm: false },
        { ...baseCar, id: 9005, x: borderX - 105, y: 330, angle: -0.09, segment: 'traffic_core', colorVariant: 4, isStarterCar: false, hasAlarm: false },
      ];
      this.sceneLamps = [
        { x: borderX + 145, y: 112, lit: true, flickerSeed: 1.2 },
        { x: borderX + 295, y: 446, lit: true, flickerSeed: 2.7 },
      ];
    } else {
      const cx = Math.round(this.viewW * 0.5);
      this.jessica = makeCutsceneJessica(cx + 8, 282);
    }
  }

  public isFinished(): boolean {
    return this.elapsed >= this.duration;
  }

  public isSilenceBlackoutActive(): boolean {
    const active = this.resolveActiveSegment();
    if (active.segment !== 'final_statue') return false;
    return active.localElapsed >= 3.0 && active.localElapsed < 4.5;
  }

  private resolveActiveSegment(): {
    segment: Exclude<Dlc3CutsceneMode, 'gallery_reel'>;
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
    return { segment: 'final_statue', localElapsed: 0, segmentDuration: 8.2 };
  }

  public update(dt: number) {
    this.elapsed = Math.min(this.duration, this.elapsed + dt);
    const { segment, localElapsed } = this.resolveActiveSegment();
    if (segment !== this.activeSegmentName) {
      this.resetSegmentEntities(segment);
    }

    if (this.fxParticles.length > 0) {
      const alive: Particle[] = [];
      for (const p of this.fxParticles) {
        p.life -= dt;
        if (p.life <= 0) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        alive.push(p);
      }
      this.fxParticles = alive;
    }

    if (segment === 'intro_car') {
      // 0..1.4s: Jessica's car drives in from the left and brakes to a halt
      const arriveT = Math.max(0, Math.min(1, localElapsed / 1.4));
      const brakeEase = 1 - Math.pow(1 - arriveT, 3);
      this.starterCar.x = -96 + brakeEase * (215 + 96);
      this.starterCar.angle = arriveT < 1 ? -0.015 * (1 - arriveT) : -0.05;

      if (localElapsed >= 1.35 && !this.introCarStopDustPlayed) {
        this.introCarStopDustPlayed = true;
        for (let i = 0; i < 8; i++) {
          this.fxParticles.push({
            x: 215 + (Math.random() - 0.5) * 34,
            y: 268 + (Math.random() - 0.5) * 10,
            z: 2,
            vx: -28 - Math.random() * 28,
            vy: (Math.random() - 0.5) * 22,
            vz: 0,
            color: i % 2 === 0 ? '#d8e8f8' : '#a8bdd4',
            size: 3,
            life: 0.45,
            maxLife: 0.45,
            kind: 'smoke',
          });
        }
      }

      // 1.4..2.4s: Car sits completely stopped for 1 full second before Jessica exits
      // 2.4..4.4s: Jessica exits the car and walks slowly onto the road (2.0s)
      if (localElapsed >= 2.85 && !this.introGaspPlayed) {
        this.introGaspPlayed = true;
        soundEngine.playDlc3BreathGasp(true);
        for (let i = 0; i < 6; i++) {
          this.fxParticles.push({
            x: 222,
            y: 282,
            z: 8,
            vx: (Math.random() - 0.5) * 32,
            vy: -18 - Math.random() * 20,
            vz: 0,
            color: '#9cf2ff',
            size: 2,
            life: 0.45,
            maxLife: 0.45,
            kind: 'smoke',
          });
        }
      }
      if (localElapsed >= 4.35 && !this.introAlarmPlayed) {
        this.introAlarmPlayed = true;
        soundEngine.playDlc3CarAlarm();
      }
      this.starterCar.alarmActiveTimer = localElapsed >= 4.35 ? 2.5 : 0;
      const stepT = smoothstep((localElapsed - 2.4) / 2.0);
      this.jessica.x = 212 + stepT * 78;
      this.jessica.y = 262 + stepT * 42;
      this.jessica.vx = localElapsed >= 2.4 && localElapsed <= 4.45 ? 36 : 0;
      this.jessica.walkPhase += dt * 7;
      this.jessica.aimAngle = localElapsed >= 4.35 ? 0 : 0.2;
      for (const z of this.rightZombies) {
        z.walkPhase += dt * 5;
      }
    } else if (segment === 'border_sign') {
      const walkT = smoothstep(localElapsed / 2.6);
      this.jessica.x = 340 + walkT * 170;
      this.jessica.y = 286;
      this.jessica.vx = 55;
      this.jessica.walkPhase += dt * 6;
      this.jessica.aimAngle = 0;
    } else if (segment === 'final_statue') {
      const cx = Math.round(this.viewW * 0.5);
      if (localElapsed >= 0.35 && !this.finalGaspPlayed) {
        this.finalGaspPlayed = true;
        soundEngine.playDlc3BreathGasp(true);
      }
      if (localElapsed >= 2.5 && !this.finalHitPlayed) {
        this.finalHitPlayed = true;
        soundEngine.playPlayerHurt();
        soundEngine.playDlc3BreathGasp(true);
        const hitX = cx - 72;
        const hitY = 282;
        for (let i = 0; i < 14; i++) {
          const ang = (i / 14) * Math.PI * 2;
          const spd = 45 + Math.random() * 85;
          this.fxParticles.push({
            x: hitX,
            y: hitY - 10,
            z: 8,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            vz: 0,
            color: i % 3 === 0 ? '#ff4757' : i % 2 === 0 ? '#c92a2a' : '#252936',
            size: i % 2 === 0 ? 3 : 2,
            life: 0.48,
            maxLife: 0.48,
            kind: i % 3 === 2 ? 'smoke' : 'blood',
          });
        }
      }
      if (localElapsed >= 3.1 && !this.finalFlashOffPlayed) {
        this.finalFlashOffPlayed = true;
        soundEngine.setStageMusic('none', true);
        soundEngine.playDlc3FlashlightClick(false);
      }
      if (localElapsed >= 4.0 && !this.finalLanternDropPlayed) {
        this.finalLanternDropPlayed = true;
        soundEngine.silenceAllForCutscene(false);
        soundEngine.playDlc3LanternDrop();
      }
      const clickTimes = [4.6, 4.92, 5.24, 5.66];
      if (
        this.finalFlashClicksPlayed < clickTimes.length &&
        localElapsed >= clickTimes[this.finalFlashClicksPlayed]
      ) {
        this.finalFlashClicksPlayed += 1;
        soundEngine.silenceAllForCutscene(false);
        soundEngine.playDlc3FlashlightClick(true);
      }

      this.jessica.y = 282;
      if (localElapsed < 2.0) {
        // Smoke approaches slowly; Jessica faces it and backs away (2.0s)
        const backT = smoothstep(localElapsed / 2.0);
        this.jessica.x = cx + 8 - backT * 40;
        this.jessica.vx = -20;
        this.jessica.walkPhase += dt * 5.5;
        this.jessica.aimAngle = 0;
      } else if (localElapsed < 2.5) {
        // Smoke speeds up; Jessica turns to flee left and gets caught
        const fleeT = smoothstep((localElapsed - 2.0) / 0.5);
        this.jessica.x = cx - 32 - fleeT * 40;
        this.jessica.vx = -95;
        this.jessica.walkPhase += dt * 13;
        this.jessica.aimAngle = Math.PI;
      } else {
        this.jessica.x = cx - 72;
        this.jessica.vx = 0;
        this.jessica.aimAngle = Math.PI;
      }
    }
  }

  private drawPixelEyeSmoke(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    spreadX: number,
    spreadY: number,
    eyeCount: number,
    alpha: number,
    time: number
  ) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    const puffCount = 22;
    for (let i = 0; i < puffCount; i++) {
      const ang = i * 2.39996 + time * (i % 2 === 0 ? 1.4 : -1.1);
      const radFrac = ((i * 37) % 100) / 100;
      const px = Math.round(centerX + Math.cos(ang) * spreadX * radFrac);
      const py = Math.round(centerY + Math.sin(ang) * spreadY * radFrac);
      const sz = 10 + (i % 4) * 4;
      ctx.fillStyle = i % 3 === 0 ? '#0b0d14' : i % 3 === 1 ? '#171b26' : '#252b3b';
      ctx.fillRect(px - Math.round(sz * 0.5), py - Math.round(sz * 0.5), sz, sz);
    }

    // Multiple pairs of eerie pixel eyes peering inside the smoke
    for (let e = 0; e < eyeCount; e++) {
      const ex = Math.round(
        centerX + Math.sin(e * 2.17 + time * 1.6) * (spreadX * 0.58)
      );
      const ey = Math.round(
        centerY - 4 + Math.cos(e * 3.05 - time * 1.3) * (spreadY * 0.54)
      );
      const blink = Math.sin(time * 5.2 + e * 1.9) < -0.92;
      if (blink) continue;
      ctx.fillStyle = e % 3 === 0 ? '#ff6b6b' : '#e6f0ff';
      ctx.fillRect(ex - 4, ey, 2, 2);
      ctx.fillRect(ex + 2, ey, 2, 2);
    }
    ctx.restore();
  }

  public render(ctx: CanvasRenderingContext2D, viewW: number, viewH: number) {
    const { segment, localElapsed, segmentDuration } = this.resolveActiveSegment();
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (segment === 'intro_car') {
      ctx.drawImage(this.sceneCanvases.intro_car, 0, 0, viewW, viewH);

      const drawList: Array<{ y: number; draw: () => void }> = [
        {
          y: this.starterCar.y,
          draw: () => drawDlc3TrafficCar(ctx, this.starterCar, this.elapsed, false),
        },
        ...this.parkedCars.map((c) => ({
          y: c.y,
          draw: () => drawDlc3TrafficCar(ctx, c, this.elapsed, false),
        })),
      ];

      if (localElapsed >= 2.4) {
        drawList.push({
          y: this.jessica.y,
          draw: () => drawPlayer(ctx, this.jessica, this.elapsed, false, undefined, true),
        });
      }

      if (localElapsed >= 3.8) {
        const zOff = smoothstep((localElapsed - 3.8) / 1.8) * 110;
        for (const z of this.rightZombies) {
          drawList.push({
            y: z.y,
            draw: () => drawZombie(ctx, { ...z, x: z.x + 40 - zOff }, this.elapsed),
          });
        }
      }

      drawList.sort((a, b) => a.y - b.y);
      for (const item of drawList) item.draw();

      for (const p of this.fxParticles) drawParticle(ctx, p);

      const cones =
        localElapsed >= 2.45
          ? [
              {
                x: this.jessica.x,
                y: this.jessica.y - 12,
                angle: this.jessica.aimAngle,
                halfFovRad: (29 * Math.PI) / 180,
                rangePx: 220,
                intensity: 0.92,
              },
            ]
          : localElapsed >= 0.05
            ? [
                {
                  x: this.starterCar.x + 32,
                  y: this.starterCar.y,
                  angle: this.starterCar.angle,
                  halfFovRad: (26 * Math.PI) / 180,
                  rangePx: 230,
                  intensity: 0.78,
                },
              ]
            : [];
      this.lightRenderer.render(
        ctx,
        viewW,
        viewH,
        this.jessica.x,
        this.jessica.y,
        localElapsed >= 2.4
          ? [
              { x: this.starterCar.x + 30, y: this.starterCar.y, radius: 75 },
              { x: this.jessica.x, y: this.jessica.y, radius: 192 },
            ]
          : [{ x: this.starterCar.x + 30, y: this.starterCar.y, radius: 92 }],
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
    } else if (segment === 'border_sign') {
      ctx.drawImage(this.sceneCanvases.border_sign, 0, 0, viewW, viewH);
      const signScreenX = Math.round(viewW * (460 / 960));
      const drawList: Array<{ y: number; draw: () => void }> = [
        { y: 120, draw: () => drawDlc3BorderSign(ctx, signScreenX, 118) },
        ...this.sceneLamps.map((lamp) => ({
          y: lamp.y,
          draw: () => drawDlc3StreetLamp(ctx, lamp, this.elapsed),
        })),
        ...this.parkedCars.map((c) => ({
          y: c.y,
          draw: () => drawDlc3TrafficCar(ctx, c, this.elapsed, false),
        })),
        {
          y: this.jessica.y,
          draw: () => drawPlayer(ctx, this.jessica, this.elapsed, false, undefined, true),
        },
      ];
      drawList.sort((a, b) => a.y - b.y);
      for (const item of drawList) item.draw();

      this.lightRenderer.render(
        ctx,
        viewW,
        viewH,
        this.jessica.x,
        this.jessica.y,
        [
          { x: signScreenX + 150, y: 80, radius: 95 },
          { x: this.jessica.x, y: this.jessica.y, radius: 192 },
        ],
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
            x: this.jessica.x,
            y: this.jessica.y - 12,
            angle: 0,
            halfFovRad: (29 * Math.PI) / 180,
            rangePx: 235,
            intensity: 0.95,
          },
        ]
      );
    } else if (segment === 'final_statue') {
      const blackout = localElapsed >= 3.1 && localElapsed < 4.6;
      if (blackout) {
        ctx.fillStyle = '#020305';
        ctx.fillRect(0, 0, viewW, viewH);
      } else {
        const cx = Math.round(viewW * 0.5);
        const cy = 282;
        const afterReveal = localElapsed >= 4.6;

        // Subtle shake while eye-smoke approaches & stronger on hit
        let shakeMag = 0;
        if (!afterReveal) {
          if (localElapsed < 2.0) shakeMag = 1.4;
          else if (localElapsed < 2.5) shakeMag = 2.6;
          else if (localElapsed < 3.1) shakeMag = Math.max(1.5, 5.2 * (1 - (localElapsed - 2.5) / 0.6));
        }
        ctx.save();
        if (shakeMag > 0.1) {
          ctx.translate(
            Math.round((Math.random() - 0.5) * shakeMag * 2),
            Math.round((Math.random() - 0.5) * shakeMag * 2)
          );
        }

        ctx.drawImage(this.sceneCanvases.final_statue, 0, 0, viewW, viewH);
        const jx = Math.round(this.jessica.x);
        const visitorAlpha =
          localElapsed >= 2.8 && localElapsed < 3.1
            ? Math.min(0.95, (localElapsed - 2.8) / 0.25)
            : 0;

        // Smoke position: creeps in slowly 0..2.0s, then surges rapidly onto Jessica 2.0..2.5s
        let smokeX = cx + 175;
        let smokeSpreadX = 48;
        let smokeSpreadY = 36;
        if (localElapsed < 2.0) {
          const creepT = smoothstep(localElapsed / 2.0);
          smokeX = cx + 175 - creepT * 105; // -> cx + 70
          smokeSpreadX = 44 + creepT * 16;
          smokeSpreadY = 34 + creepT * 10;
        } else if (localElapsed < 2.5) {
          const rushT = Math.pow((localElapsed - 2.0) / 0.5, 1.8);
          smokeX = cx + 70 - rushT * (cx + 70 - jx);
          smokeSpreadX = 60 + rushT * 14;
          smokeSpreadY = 44 + rushT * 10;
        } else {
          smokeX = jx;
          smokeSpreadX = 72;
          smokeSpreadY = 52;
        }

        // Flashlight blinks several times before holding steady ON
        const flashlightPower = !afterReveal
          ? 1
          : localElapsed < 4.72
            ? 0.55
            : localElapsed < 4.92
              ? 0
              : localElapsed < 5.06
                ? 0.72
                : localElapsed < 5.24
                  ? 0
                  : localElapsed < 5.42
                    ? 0.85
                    : localElapsed < 5.66
                      ? 0.08
                      : 1;
        const flashlightOn = flashlightPower > 0.02;

        const drawList: Array<{ y: number; draw: () => void }> = [];
        if (afterReveal) {
          drawList.push({
            y: cy,
            draw: () =>
              drawDlc3JessicaStatue(ctx, cx - 72, cy, cx - 130, cy + 16, flashlightOn, this.elapsed, true),
          });
        } else {
          drawList.push({
            y: cy,
            draw: () => {
              drawPlayer(ctx, this.jessica, this.elapsed, false, undefined, true);
              if (localElapsed >= 2.5 && localElapsed < 3.0 && Math.floor(localElapsed * 24) % 2 === 0) {
                ctx.fillStyle = 'rgba(255, 65, 75, 0.55)';
                ctx.fillRect(jx - 8, cy - 26, 16, 26);
              }
            },
          });
          drawList.push({
            y: cy + 3,
            draw: () =>
              this.drawPixelEyeSmoke(
                ctx,
                smokeX,
                cy - 10,
                smokeSpreadX,
                smokeSpreadY,
                9,
                localElapsed < 0.35 ? localElapsed / 0.35 : 0.94,
                this.elapsed
              ),
          });
          if (visitorAlpha > 0.01) {
            drawList.push({
              y: cy + 4,
              draw: () => drawDlc3VisitorSilhouette(ctx, jx + 34, cy + 2, visitorAlpha, this.elapsed),
            });
          }
        }
        drawList.sort((a, b) => a.y - b.y);
        for (const item of drawList) item.draw();

        for (const p of this.fxParticles) drawParticle(ctx, p);

        const cones = afterReveal
          ? flashlightOn
            ? [
                {
                  x: cx - 126,
                  y: cy + 14,
                  angle: -0.22,
                  halfFovRad: (24 * Math.PI) / 180,
                  rangePx: 145 * (0.85 + 0.15 * flashlightPower),
                  intensity: 0.92 * flashlightPower,
                },
              ]
            : []
          : [
              {
                x: this.jessica.x,
                y: this.jessica.y - 12,
                angle: this.jessica.aimAngle,
                halfFovRad: (28 * Math.PI) / 180,
                rangePx: 210,
                intensity: 0.95,
              },
            ];
        this.lightRenderer.render(
          ctx,
          viewW,
          viewH,
          cx,
          cy,
          afterReveal
            ? flashlightOn
              ? [{ x: cx - 72, y: cy - 8, radius: 74 * (0.7 + 0.3 * flashlightPower) }]
              : []
            : [{ x: this.jessica.x, y: this.jessica.y, radius: 192 }],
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
        ctx.restore();
      }
    }

    // Gentle fade-in and fade-out at isolated cutscene boundaries (including final statue ending)
    let fadeAlpha = 0;
    const fadeWindow = segment === 'final_statue' ? 1.1 : 0.45;
    if (localElapsed < 0.45) {
      fadeAlpha = 1 - localElapsed / 0.45;
    } else if (localElapsed > segmentDuration - fadeWindow) {
      fadeAlpha = Math.min(1, (localElapsed - (segmentDuration - fadeWindow)) / fadeWindow);
    }
    if (fadeAlpha > 0.01) {
      ctx.fillStyle = `rgba(3, 4, 7, ${fadeAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // Cinematic letterbox bars
    const barH = Math.round(viewH * 0.11);
    ctx.fillStyle = '#030407';
    ctx.fillRect(0, 0, viewW, barH);
    ctx.fillRect(0, viewH - barH, viewW, barH);

    ctx.restore();
  }
}
