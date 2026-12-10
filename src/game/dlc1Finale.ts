import { soundEngine } from './audio';
import {
  buildCityGroundCanvas,
  buildGraveyardGroundCanvas,
  buildGroundCanvas,
  drawBoneDebris,
  drawBullet,
  drawCampfire,
  drawDlc1FinaleQuote,
  drawLampPost,
  drawObstacle,
  drawParticle,
  drawPlayer,
  drawRedImpala,
  drawWoodpile,
  drawZombie,
} from './sprites';
import {
  BoneDebris,
  Bullet,
  CitySnowPatch,
  EnemyKind,
  Obstacle,
  Particle,
  Player,
  RedImpala,
  Zombie,
} from './types';

function makeActorPlayer(
  id: number,
  colorId: Player['colorId'],
  x: number,
  y: number,
  weapon: Player['secondaryWeapon']
): Player {
  return {
    id,
    colorId,
    x,
    y,
    vx: 0,
    vy: 0,
    knockVx: 0,
    knockVy: 0,
    stunTimer: 0,
    hp: 5,
    maxHp: 5,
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
    reloadDuration: 0.6,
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
    primaryWeapon: weapon === 'axe' ? 'axe' : null,
    secondaryWeapon: weapon,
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
    slots: ['axe', 'torch', weapon ?? 'starter', 'starter'],
    activeSecondaryIndex: 2,
  };
}

function makeActorZombie(
  id: number,
  kind: EnemyKind,
  x: number,
  y: number,
  speed: number,
  rngVal: number
): Zombie {
  return {
    id,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: kind === 'brute' ? 16 : 6,
    maxHp: kind === 'brute' ? 16 : 6,
    speed,
    facingAngle: rngVal * Math.PI * 2,
    walkPhase: rngVal * 6,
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

interface CampZombieActor {
  zombie: Zombie;
  wanderAngle: number;
  wanderTimer: number;
}

interface GraveZombieActor {
  zombie: Zombie;
  wanderAngle: number;
  wanderTimer: number;
  chasingTobi: boolean;
}

export class Dlc1FinaleDirector {
  public elapsed = 0;
  public readonly duration = 60.0;

  private rngState: number;
  private animTime = 0;
  private lastSimTime = 0;
  private finished = false;

  // Scene 1 (0s - 10s): Sunny Forest Camp
  private campW = 1160;
  private campCanvas: HTMLCanvasElement;
  private campObstacles: Obstacle[] = [];
  private campBones: BoneDebris[] = [];
  private campMotes: Array<{ x: number; y: number; vx: number; vy: number; size: number }> = [];
  private campZombieSchedule: Array<{ at: number; x: number; y: number; kind: EnemyKind; spawned: boolean }> = [];
  private campZombies: CampZombieActor[] = [];
  private campParticles: Particle[] = [];

  // Scene 2 (10s - 21s): Sunny Graveyard (wandering zombies + unarmed Tobi chased)
  private graveW = 1200;
  private graveCanvas: HTMLCanvasElement;
  private graveObstacles: Obstacle[] = [];
  private graveLamps: Array<{ x: number; y: number }> = [];
  private graveZombies: GraveZombieActor[] = [];
  private graveParticles: Particle[] = [];
  private tobi: Player;
  private tobiSpawned = false;
  private tobiDamageCooldown = 0;
  private tobiBlinkTimer = 0;
  private tobiSecondBlinkDelay = 0;
  private tobiHurtPopups: Array<{ x: number; y: number; life: number; maxLife: number }> = [];

  // Scene 3 (21s - 34s): Sunny City (Jean & Steve fleeing R->L shooting + huge horde + single Impala)
  private cityW = 1240;
  private cityCanvas: HTMLCanvasElement;
  private cityObstacles: Obstacle[] = [];
  private jean: Player;
  private steve: Player;
  private cityZombies: Zombie[] = [];
  private cityBullets: Bullet[] = [];
  private cityParticles: Particle[] = [];
  private cityBones: BoneDebris[] = [];
  private impalas: RedImpala[] = [];
  private jeanFireCooldown = 0.2;
  private steveFireCooldown = 0.14;
  private impalaPass1Triggered = false;
  private cityImpalaCrushed = false;
  private cityPostImpalaTimer = 0;
  private nextActorId = 90000;

  constructor(seed: number, viewW: number, viewH: number) {
    this.rngState = (seed || 1337) >>> 0;
    const h = viewH || 540;
    const _w = viewW || 960;
    void _w;

    // 1. Setup Camp Scene (1160 x 540)
    const campObs: Obstacle[] = [];
    for (let i = 0; i < 34; i++) {
      const topOrBot = i % 2 === 0;
      const px = 42 + ((i * 67 + Math.floor(this.rand() * 34)) % (this.campW - 84));
      const py = topOrBot
        ? 44 + Math.floor(this.rand() * 58)
        : h - 44 - Math.floor(this.rand() * 58);
      campObs.push({
        x: px,
        y: py,
        radius: i % 5 === 0 ? 13 : 14,
        kind: i % 5 === 0 ? 'rock' : i % 7 === 0 ? 'bush' : 'pine',
        variant: i % 4,
      });
    }
    for (let i = 0; i < 12; i++) {
      const px = 110 + this.rand() * (this.campW - 220);
      const py = 130 + this.rand() * (h - 260);
      if (Math.hypot(px - 560, py - 270) < 115) {
        continue;
      }
      campObs.push({
        x: Math.round(px),
        y: Math.round(py),
        radius: i % 3 === 0 ? 11 : 14,
        kind: i % 3 === 0 ? 'bush' : i % 4 === 0 ? 'stump' : 'pine',
        variant: i % 4,
      });
    }
    this.campObstacles = campObs;
    const boneKinds: BoneDebris['kind'][] = ['skull', 'arm', 'leg', 'thorax', 'splinter'];
    for (let i = 0; i < 22; i++) {
      const bx = Math.round(90 + this.rand() * (this.campW - 180));
      const by = Math.round(96 + this.rand() * (h - 188));
      this.campBones.push({
        x: bx,
        y: by,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rot: this.rand() * Math.PI * 2,
        vrot: 0,
        kind: boneKinds[i % boneKinds.length],
        life: 99,
        maxLife: 99,
      });
    }
    this.campCanvas = buildGroundCanvas(this.campW, h, campObs, seed + 17, 560, 270);
    for (let i = 0; i < 24; i++) {
      this.campMotes.push({
        x: this.rand() * this.campW,
        y: 30 + this.rand() * (h - 60),
        vx: 8 + this.rand() * 14,
        vy: -3 + this.rand() * 6,
        size: i % 3 === 0 ? 3 : 2,
      });
    }

    const campSpotList: Array<{ at: number; x: number; y: number; kind: EnemyKind }> = [
      { at: 0.9, x: 380, y: 245, kind: 'normal' },
      { at: 1.25, x: 520, y: 185, kind: 'runner' },
      { at: 1.55, x: 640, y: 335, kind: 'normal' },
      { at: 1.9, x: 420, y: 315, kind: 'normal' },
      { at: 2.25, x: 705, y: 295, kind: 'normal' },
      { at: 2.6, x: 590, y: 355, kind: 'tracker' },
      { at: 2.95, x: 815, y: 268, kind: 'normal' },
      { at: 3.3, x: 665, y: 165, kind: 'gnawer' },
      { at: 3.7, x: 465, y: 385, kind: 'tracker' },
      { at: 4.05, x: 860, y: 345, kind: 'normal' },
      { at: 4.45, x: 755, y: 375, kind: 'runner' },
      { at: 4.85, x: 635, y: 290, kind: 'normal' },
      { at: 5.25, x: 915, y: 215, kind: 'normal' },
      { at: 5.65, x: 680, y: 408, kind: 'brute' },
      { at: 6.05, x: 890, y: 310, kind: 'normal' },
      { at: 6.45, x: 790, y: 335, kind: 'runner' },
      { at: 6.85, x: 615, y: 235, kind: 'tracker' },
      { at: 7.25, x: 845, y: 190, kind: 'normal' },
      { at: 7.65, x: 965, y: 270, kind: 'normal' },
      { at: 8.05, x: 735, y: 310, kind: 'runner' },
      { at: 8.45, x: 825, y: 390, kind: 'normal' },
    ];
    this.campZombieSchedule = campSpotList.map((spot) => ({
      ...spot,
      spawned: false,
    }));

    // 2. Setup Graveyard Scene (1200 x 540)
    const graveObs: Obstacle[] = [];
    for (let i = 0; i < 26; i++) {
      const gx = 90 + ((i * 88 + Math.floor(this.rand() * 38)) % (this.graveW - 180));
      const gy = 86 + ((i * 73 + Math.floor(this.rand() * 54)) % (h - 172));
      if (Math.abs(gy - 285) < 34) continue; // Keep fast sprint lane clear for Tobi
      graveObs.push({
        x: gx,
        y: gy,
        radius: i % 4 === 0 ? 14 : 13,
        kind: i % 4 === 0 ? 'pine' : 'tombstone',
        variant: i % 4,
      });
    }
    this.graveObstacles = graveObs;
    this.graveLamps = [
      { x: 280, y: 210 },
      { x: 600, y: 210 },
      { x: 920, y: 210 },
    ];
    this.graveCanvas = buildGraveyardGroundCanvas(this.graveW, h, graveObs, 600, 270);

    const graveKinds: EnemyKind[] = ['normal', 'normal', 'runner', 'tracker', 'normal', 'brute'];
    for (let i = 0; i < 28; i++) {
      const zx = 130 + this.rand() * (this.graveW - 240);
      const zy = 90 + this.rand() * (h - 180);
      const kind = graveKinds[i % graveKinds.length];
      const baseSpeed = kind === 'runner' ? 128 : kind === 'brute' ? 76 : kind === 'tracker' ? 105 : 94;
      const z = makeActorZombie(this.nextActorId++, kind, zx, zy, baseSpeed, this.rand());
      const wa = this.rand() * Math.PI * 2;
      this.graveZombies.push({
        zombie: z,
        wanderAngle: wa,
        wanderTimer: 0.7 + this.rand() * 1.6,
        chasingTobi: false,
      });
    }
    this.tobi = makeActorPlayer(901, 'gold', -30, 286, null);

    // 3. Setup Snowy City Scene (1240 x 540)
    const snowPatches: CitySnowPatch[] = [];
    for (let i = 0; i < 14; i++) {
      snowPatches.push({
        x: 60 + this.rand() * (this.cityW - 120),
        y: 64 + this.rand() * (h - 128),
        rx: 26 + this.rand() * 34,
        ry: 16 + this.rand() * 20,
      });
    }
    const cityObs: Obstacle[] = [];
    const topBuildings = [110, 260, 440, 620, 800, 990, 1140];
    for (let i = 0; i < topBuildings.length; i++) {
      cityObs.push({
        x: topBuildings[i],
        y: 66 + (i % 2) * 12,
        radius: 15,
        kind: i % 2 === 0 ? 'car' : 'snowman',
        isWreck: i % 2 === 0,
        variant: i % 4,
      });
      cityObs.push({
        x: topBuildings[i] + 20,
        y: h - 72 - (i % 2) * 10,
        radius: 15,
        kind: 'car',
        isWreck: i % 3 !== 0,
        variant: (i + 1) % 4,
      });
    }
    this.cityObstacles = cityObs;
    this.cityCanvas = buildCityGroundCanvas(
      this.cityW,
      h,
      cityObs,
      snowPatches,
      [],
      seed + 53,
      []
    );

    this.jean = makeActorPlayer(902, 'red', 920, 248, 'shotgun');
    this.steve = makeActorPlayer(903, 'green', 895, 296, 'crossbow');

    const cityKinds: EnemyKind[] = ['normal', 'runner', 'normal', 'tracker', 'brute', 'normal', 'runner'];
    for (let i = 0; i < 40; i++) {
      const col = i % 10;
      const row = Math.floor(i / 10);
      const zx = 985 + col * 24 + (this.rand() - 0.5) * 14;
      const zy = 246 + row * 15 + (this.rand() - 0.5) * 8;
      const kind = cityKinds[i % cityKinds.length];
      const baseSpeed = kind === 'runner' ? 96 : kind === 'brute' ? 70 : 80 + this.rand() * 12;
      const z = makeActorZombie(this.nextActorId++, kind, zx, zy, baseSpeed, this.rand());
      z.hp = kind === 'brute' ? 16 : 8;
      z.maxHp = z.hp;
      z.facingAngle = Math.PI;
      this.cityZombies.push(z);
    }
  }

  private rand(): number {
    let t = (this.rngState += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public isFinished(): boolean {
    return this.finished;
  }

  public getFadeAlpha(): number {
    if (this.elapsed < 0.45) {
      return 1 - this.elapsed / 0.45;
    }
    if (this.elapsed >= 34.0) {
      return Math.min(1, (this.elapsed - 34.0) / 1.3);
    }
    return 0;
  }

  public getQuoteAlpha(): number {
    if (this.elapsed < 35.1) return 0;
    if (this.elapsed < 36.2) return (this.elapsed - 35.1) / 1.1;
    if (this.elapsed > 58.6) return Math.max(0, 1 - (this.elapsed - 58.6) / 1.4);
    return 1;
  }

  public update(dt: number) {
    this.animTime += dt;

    // Synchronize timeline closely with BB_Sound once audio playback advances beyond initial buffer
    const audioSec = soundEngine.getDlcFinalePlaybackTime();
    if (audioSec !== null && audioSec > 0.08) {
      const drift = audioSec - this.elapsed;
      if (drift > 0.12 || (drift < -0.18 && audioSec > 0.25)) {
        this.elapsed = audioSec;
      } else {
        this.elapsed += dt;
      }
    } else {
      this.elapsed += dt;
    }

    // Fade music cleanly from 34.5s until 59s -> 0
    if (this.elapsed > 34.5) {
      const fade = Math.max(0, 1 - (this.elapsed - 34.5) / 24.5);
      soundEngine.setDlcFinaleMusicFade(fade);
    } else {
      soundEngine.setDlcFinaleMusicFade(1);
    }

    if (this.elapsed >= this.duration) {
      this.elapsed = this.duration;
      this.finished = true;
      return;
    }

    const simStep = Math.max(0, Math.min(0.05, this.elapsed - this.lastSimTime));
    this.lastSimTime = this.elapsed;
    const stepDt = simStep > 0 ? simStep : dt;

    if (this.elapsed < 10.0) {
      this.updateCampScene(stepDt);
    } else if (this.elapsed < 21.0) {
      this.updateGraveyardScene(stepDt);
    } else if (this.elapsed < 34.0) {
      this.updateCityScene(stepDt);
    }
  }

  private spawnCutsceneParticles(
    targetList: Particle[],
    x: number,
    y: number,
    color: string,
    count: number,
    size = 3
  ) {
    for (let i = 0; i < count; i++) {
      targetList.push({
        x,
        y,
        z: 4,
        vx: (this.rand() - 0.5) * 130,
        vy: (this.rand() - 0.5) * 105,
        vz: 34 + this.rand() * 48,
        color,
        size,
        life: 0.28 + this.rand() * 0.24,
        maxLife: 0.52,
        kind: 'spark',
      });
    }
  }

  private updateParticleList(list: Particle[], dt: number): Particle[] {
    const alive: Particle[] = [];
    for (const p of list) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.vz -= 140 * dt;
      alive.push(p);
    }
    return alive;
  }

  private updateCampScene(dt: number) {
    for (const m of this.campMotes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt + Math.sin(this.animTime * 2 + m.x * 0.02) * 5 * dt;
      if (m.x > this.campW + 10) m.x = -10;
      if (m.y < 20) m.y = 510;
      if (m.y > 520) m.y = 25;
    }

    for (const spot of this.campZombieSchedule) {
      if (!spot.spawned && this.elapsed >= spot.at) {
        spot.spawned = true;
        const speed = spot.kind === 'runner' ? 54 : spot.kind === 'brute' ? 30 : 38;
        const z = makeActorZombie(this.nextActorId++, spot.kind, spot.x, spot.y, speed, this.rand());
        z.emergeTimer = 0.55;
        const wanderAngle = this.rand() * Math.PI * 2;
        z.facingAngle = wanderAngle;
        this.campZombies.push({
          zombie: z,
          wanderAngle,
          wanderTimer: 0.7 + this.rand() * 1.6,
        });
        this.spawnCutsceneParticles(this.campParticles, spot.x, spot.y + 4, '#4d3e35', 8, 3);
        this.spawnCutsceneParticles(this.campParticles, spot.x, spot.y + 2, '#5a4638', 5, 2);
      }
    }

    for (const cz of this.campZombies) {
      const z = cz.zombie;
      if (z.emergeTimer > 0) {
        z.emergeTimer = Math.max(0, z.emergeTimer - dt * 0.72);
        continue;
      }
      cz.wanderTimer -= dt;
      if (cz.wanderTimer <= 0) {
        cz.wanderTimer = 0.8 + this.rand() * 1.7;
        cz.wanderAngle += (this.rand() - 0.5) * 2.4;
      }
      const wanderSpd = Math.min(26, z.speed * 0.65);
      z.vx = Math.cos(cz.wanderAngle) * wanderSpd;
      z.vy = Math.sin(cz.wanderAngle) * wanderSpd;
      z.facingAngle = cz.wanderAngle;
      z.walkPhase += dt * 4.5;
      z.x += z.vx * dt;
      z.y += z.vy * dt;
      if (z.x < 64 || z.x > this.campW - 64) {
        cz.wanderAngle = Math.PI - cz.wanderAngle;
        z.x = Math.max(64, Math.min(this.campW - 64, z.x));
      }
      if (z.y < 82 || z.y > 468) {
        cz.wanderAngle = -cz.wanderAngle;
        z.y = Math.max(82, Math.min(468, z.y));
      }
    }

    this.campParticles = this.updateParticleList(this.campParticles, dt);
  }

  private updateGraveyardScene(dt: number) {
    const segT = Math.max(0, this.elapsed - 10.0);
    if (this.tobiDamageCooldown > 0) {
      this.tobiDamageCooldown = Math.max(0, this.tobiDamageCooldown - dt);
    }
    if (this.tobiBlinkTimer > 0) {
      this.tobiBlinkTimer = Math.max(0, this.tobiBlinkTimer - dt);
    }
    if (this.tobiSecondBlinkDelay > 0) {
      this.tobiSecondBlinkDelay = Math.max(0, this.tobiSecondBlinkDelay - dt);
      if (this.tobiSecondBlinkDelay === 0) {
        this.tobiBlinkTimer = 0.44;
      }
    }
    if (this.tobi.invulnTimer > 0) {
      this.tobi.invulnTimer = Math.max(0, this.tobi.invulnTimer - dt);
    }

    // Tobi enters unarmed around second 12.0 (~2.0s into graveyard scene) and weaves past zombies
    if (segT >= 2.0) {
      if (!this.tobiSpawned) {
        this.tobiSpawned = true;
        this.tobi.x = 12;
        this.tobi.y = 286;
      }

      let steerX = 1.0;
      let steerY = Math.sin((segT - 2.0) * 1.9) * 0.22;

      // Actively steer around nearby zombies to avoid contact
      for (const gz of this.graveZombies) {
        const z = gz.zombie;
        const dx = this.tobi.x - z.x;
        const dy = this.tobi.y - z.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < 115) {
          const weight = (115 - dist) / 115;
          // Push mostly vertically around oncoming zombies while keeping forward progress
          const dodgeDirY = Math.abs(dy) > 6 ? Math.sign(dy) : z.y > 270 ? -1 : 1;
          steerY += dodgeDirY * weight * 2.25;
          if (dx < 0) {
            // Zombie is ahead of Tobi: sidestep decisively rather than running straight into it
            steerY += dodgeDirY * weight * 1.15;
          } else {
            steerX += 0.38 * weight;
          }
        }
      }

      // Soft obstacle avoidance so Tobi weaves cleanly between tombstones
      for (const obs of this.graveObstacles) {
        const dx = this.tobi.x - obs.x;
        const dy = this.tobi.y - obs.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < 44) {
          const w = (44 - dist) / 44;
          steerY += (dy >= 0 ? 1 : -1) * w * 1.5;
        }
      }

      // Keep Tobi inside playable graveyard path bounds
      if (this.tobi.y < 128) steerY += (128 - this.tobi.y) * 0.04;
      if (this.tobi.y > 412) steerY -= (this.tobi.y - 412) * 0.04;

      const mag = Math.hypot(steerX, steerY) || 1;
      const runSpeed = 148;
      this.tobi.vx = (steerX / mag) * runSpeed;
      this.tobi.vy = (steerY / mag) * runSpeed;
      this.tobi.x += this.tobi.vx * dt;
      this.tobi.y = Math.max(96, Math.min(444, this.tobi.y + this.tobi.vy * dt));
      this.tobi.walkPhase += dt * 15;
      // Glances anxiously backward while running rightward
      this.tobi.aimAngle = Math.sin(segT * 3) > 0.35 ? Math.PI : Math.atan2(this.tobi.vy, this.tobi.vx);
    }

    for (const gz of this.graveZombies) {
      const z = gz.zombie;
      if (!gz.chasingTobi && this.tobiSpawned && segT >= 2.3) {
        const dx = this.tobi.x - z.x;
        const dy = this.tobi.y - z.y;
        if (Math.hypot(dx, dy) < 440 || segT >= 3.5) {
          gz.chasingTobi = true;
        }
      }

      if (gz.chasingTobi && this.tobiSpawned) {
        const dx = this.tobi.x - z.x;
        const dy = this.tobi.y - z.y;
        const dist = Math.hypot(dx, dy) || 1;
        z.vx = (dx / dist) * z.speed;
        z.vy = (dy / dist) * z.speed;
        z.facingAngle = Math.atan2(dy, dx);
        z.walkPhase += dt * (z.kind === 'runner' ? 12 : 8.5);
      } else {
        gz.wanderTimer -= dt;
        if (gz.wanderTimer <= 0) {
          gz.wanderTimer = 0.8 + this.rand() * 1.7;
          gz.wanderAngle += (this.rand() - 0.5) * 2.4;
        }
        const wanderSpd = 22;
        z.vx = Math.cos(gz.wanderAngle) * wanderSpd;
        z.vy = Math.sin(gz.wanderAngle) * wanderSpd;
        z.facingAngle = gz.wanderAngle;
        z.walkPhase += dt * 4.5;
      }

      z.x += z.vx * dt;
      z.y += z.vy * dt;
      if (!gz.chasingTobi) {
        if (z.x < 70 || z.x > this.graveW - 70) {
          gz.wanderAngle = Math.PI - gz.wanderAngle;
          z.x = Math.max(70, Math.min(this.graveW - 70, z.x));
        }
        if (z.y < 80 || z.y > 460) {
          gz.wanderAngle = -gz.wanderAngle;
          z.y = Math.max(80, Math.min(460, z.y));
        }
      }

      // Non-lethal contact signal when a zombie catches/touches Tobi (never kills him)
      if (this.tobiSpawned && this.tobiDamageCooldown <= 0) {
        const dxT = this.tobi.x - z.x;
        const dyT = this.tobi.y - z.y;
        const distT = Math.hypot(dxT, dyT);
        if (distT < 22) {
          this.tobiDamageCooldown = 0.78;
          this.tobiBlinkTimer = 0.44;
          if (this.tobiSecondBlinkDelay <= 0) {
            this.tobiSecondBlinkDelay = 1.9;
          }
          this.tobi.invulnTimer = 0.72;
          this.tobi.hp = Math.max(2, this.tobi.hp - 1);
          const pushAng = Math.atan2(dyT, dxT || 1);
          this.tobi.x += Math.cos(pushAng) * 9;
          this.tobi.y = Math.max(96, Math.min(444, this.tobi.y + Math.sin(pushAng) * 9));
          this.tobiHurtPopups.push({
            x: this.tobi.x,
            y: this.tobi.y - 32,
            life: 0.75,
            maxLife: 0.75,
          });
          this.spawnCutsceneParticles(this.graveParticles, this.tobi.x, this.tobi.y - 10, '#ff3b3b', 11, 3);
          soundEngine.playPlayerHurt();
        }
      }
    }

    this.tobiHurtPopups = this.tobiHurtPopups.filter((pop) => {
      pop.life -= dt;
      pop.y -= 26 * dt;
      return pop.life > 0;
    });

    this.graveParticles = this.updateParticleList(this.graveParticles, dt);
  }

  private updateCityScene(dt: number) {
    const segT = Math.max(0, this.elapsed - 21.0);

    // Jean & Steve sprint RIGHT -> LEFT along the avenue while aiming & firing BACKWARD (rightward)
    // When the single Red Impala approaches and runs over zombies, both dodge out of its lane
    const computeImpalaDodgeVy = (actorX: number, actorY: number, laneHalfAvoid = 56): number => {
      let dodge = 0;
      for (const car of this.impalas) {
        // Dodge actively right as the Impala warning ends / car barrels through their X range
        if (car.warningTimer > 0.42) continue;
        if (car.x > actorX + 95) continue;
        const dy = actorY - car.y;
        if (Math.abs(dy) < laneHalfAvoid) {
          const dir = Math.abs(dy) > 2 ? Math.sign(dy) : actorY < 268 ? -1 : 1;
          dodge += dir * 165;
        }
      }
      return dodge;
    };

    const findShotTargetAngle = (shooter: Player): number => {
      let best: Zombie | null = null;
      let bestScore = Infinity;
      const sx = shooter.x + 14;
      const sy = shooter.y - 10;
      for (const z of this.cityZombies) {
        if (z.hp <= 0) continue;
        const d = Math.hypot(z.x - sx, (z.y - 8) - sy);
        const penalty = z.x < shooter.x - 16 ? 260 : 0;
        if (d + penalty < bestScore) {
          bestScore = d + penalty;
          best = z;
        }
      }
      if (!best) return 0;
      return Math.atan2((best.y - 8) - sy, best.x - sx);
    };

    const hasLivingZombies = this.cityZombies.some((z) => z.hp > 0);
    const fleeSpeed = 56;

    if (!hasLivingZombies && (this.cityImpalaCrushed || this.impalaPass1Triggered)) {
      this.cityPostImpalaTimer += dt;
    }

    const postT = this.cityPostImpalaTimer;
    const walkingPostImpala = !hasLivingZombies && postT < 1.0;
    const lookingAtEachOther = !hasLivingZombies && postT >= 1.0 && postT < 2.3;
    const angleJeanToSteve = Math.atan2(this.steve.y - this.jean.y, this.steve.x - this.jean.x);
    const angleSteveToJean = Math.atan2(this.jean.y - this.steve.y, this.jean.x - this.steve.x);

    const jeanDodgeVy = computeImpalaDodgeVy(this.jean.x, this.jean.y);
    if (hasLivingZombies || walkingPostImpala) {
      this.jean.vx = -fleeSpeed;
      this.jean.vy = Math.abs(jeanDodgeVy) > 5 ? jeanDodgeVy : Math.sin(segT * 2.4) * 14;
      this.jean.x = Math.max(220, this.jean.x + this.jean.vx * dt);
      this.jean.y = Math.max(150, Math.min(380, this.jean.y + this.jean.vy * dt));
      this.jean.aimAngle = hasLivingZombies ? findShotTargetAngle(this.jean) : 0;
      this.jean.walkPhase += dt * 11;
    } else if (Math.abs(jeanDodgeVy) > 5) {
      this.jean.vx = 0;
      this.jean.vy = jeanDodgeVy;
      this.jean.y = Math.max(150, Math.min(380, this.jean.y + this.jean.vy * dt));
      this.jean.walkPhase += dt * 8;
      if (lookingAtEachOther) {
        this.jean.aimAngle = angleJeanToSteve;
      } else {
        this.jean.aimAngle = 0;
      }
    } else {
      this.jean.vx = 0;
      this.jean.vy = 0;
      this.jean.aimAngle = lookingAtEachOther ? angleJeanToSteve : 0;
    }

    const steveDodgeVy = computeImpalaDodgeVy(this.steve.x, this.steve.y);
    if (hasLivingZombies || walkingPostImpala) {
      this.steve.vx = -fleeSpeed * 0.96;
      this.steve.vy = Math.abs(steveDodgeVy) > 5 ? steveDodgeVy : Math.cos(segT * 2.1) * 14;
      this.steve.x = Math.max(200, this.steve.x + this.steve.vx * dt);
      this.steve.y = Math.max(150, Math.min(390, this.steve.y + this.steve.vy * dt));
      this.steve.aimAngle = hasLivingZombies ? findShotTargetAngle(this.steve) : 0;
      this.steve.walkPhase += dt * 11;
    } else if (Math.abs(steveDodgeVy) > 5) {
      this.steve.vx = 0;
      this.steve.vy = steveDodgeVy;
      this.steve.y = Math.max(150, Math.min(390, this.steve.y + this.steve.vy * dt));
      this.steve.walkPhase += dt * 8;
      if (lookingAtEachOther) {
        this.steve.aimAngle = angleSteveToJean;
      } else {
        this.steve.aimAngle = 0;
      }
    } else {
      this.steve.vx = 0;
      this.steve.vy = 0;
      this.steve.aimAngle = lookingAtEachOther ? angleSteveToJean : 0;
    }

    // Continuous aimed gunfire focused on pursuing zombies (stops when all zombies are down)
    if (hasLivingZombies) {
      this.jeanFireCooldown -= dt;
      if (this.jeanFireCooldown <= 0) {
        this.jeanFireCooldown = 0.52;
        const aimBase = findShotTargetAngle(this.jean);
        this.jean.aimAngle = aimBase;
        for (let p = -1; p <= 1; p++) {
          const ang = aimBase + p * 0.08;
          this.cityBullets.push({
            ownerPlayerId: this.jean.id,
            x: this.jean.x + 14,
            y: this.jean.y - 10,
            prevX: this.jean.x + 14,
            prevY: this.jean.y - 10,
            vx: Math.cos(ang) * 560,
            vy: Math.sin(ang) * 560,
            life: 0.9,
            weaponId: 'shotgun',
            damage: 2,
          });
        }
        this.spawnCitySparks(this.jean.x + 18, this.jean.y - 10, '#ffd466', 4);
      }

      this.steveFireCooldown -= dt;
      if (this.steveFireCooldown <= 0) {
        this.steveFireCooldown = 0.24;
        const ang = findShotTargetAngle(this.steve);
        this.steve.aimAngle = ang;
        this.cityBullets.push({
          ownerPlayerId: this.steve.id,
          x: this.steve.x + 14,
          y: this.steve.y - 10,
          prevX: this.steve.x + 14,
          prevY: this.steve.y - 10,
          vx: Math.cos(ang) * 620,
          vy: Math.sin(ang) * 620,
          life: 0.9,
          weaponId: 'crossbow',
          damage: 2,
        });
        this.spawnCitySparks(this.steve.x + 18, this.steve.y - 10, '#fff099', 3);
      }
    }

    // Single Red Impala pass mowing through zombies (appears once in the scene)
    if (!this.impalaPass1Triggered && segT >= 2.8) {
      this.impalaPass1Triggered = true;
      this.impalas.push({
        id: 1,
        x: -70,
        y: 268,
        dir: 1,
        speed: 490,
        targetSpeed: 490,
        warningTimer: 1.0,
        hitZombieIds: [],
        hitPlayerIds: [],
      });
    }

    // Update Impalas & crush zombies in their path
    const activeImpalas: RedImpala[] = [];
    for (const car of this.impalas) {
      if (car.warningTimer > 0) {
        car.warningTimer = Math.max(0, car.warningTimer - dt);
        activeImpalas.push(car);
        continue;
      }
      car.x += car.dir * car.speed * dt;
      const crushBoneKinds: BoneDebris['kind'][] = ['skull', 'thorax', 'arm', 'leg', 'splinter'];
      for (const z of this.cityZombies) {
        if (z.hp <= 0) continue;
        if (Math.abs(z.x - car.x) < 52 && Math.abs(z.y - car.y) < 42) {
          this.cityImpalaCrushed = true;
          z.hp = 0;
          z.hitFlash = 0.2;
          this.spawnCitySparks(z.x, z.y - 8, '#ff4d4d', 8);
          for (let bi = 0; bi < 3; bi++) {
            const scatterAng = this.rand() * Math.PI * 2;
            const scatterSpd = 22 + this.rand() * 38;
            this.cityBones.push({
              x: z.x + (this.rand() - 0.5) * 14,
              y: z.y + (this.rand() - 0.5) * 12,
              z: 3 + this.rand() * 4,
              vx: Math.cos(scatterAng) * scatterSpd,
              vy: Math.sin(scatterAng) * scatterSpd,
              vz: 36 + this.rand() * 34,
              rot: this.rand() * Math.PI * 2,
              vrot: (this.rand() - 0.5) * 8,
              kind: crushBoneKinds[(z.id + bi) % crushBoneKinds.length],
              life: 30,
              maxLife: 30,
            });
          }
        }
      }
      if (car.x > -140 && car.x < this.cityW + 140) {
        activeImpalas.push(car);
      }
    }
    this.impalas = activeImpalas;

    // Update bullets hitting pursuing zombies
    const activeBullets: Bullet[] = [];
    for (const b of this.cityBullets) {
      b.prevX = b.x;
      b.prevY = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) continue;
      let hit = false;
      for (const z of this.cityZombies) {
        if (z.hp <= 0) continue;
        if (Math.hypot(z.x - b.x, z.y - 8 - b.y) <= 16) {
          hit = true;
          z.hitFlash = 0.16;
          z.knockX += 65;
          z.hp -= b.damage ?? 2;
          this.spawnCitySparks(b.x, b.y, '#ff5247', 4);
          break;
        }
      }
      if (!hit) activeBullets.push(b);
    }
    this.cityBullets = activeBullets;

    // Update horde pursuing Jean & Steve along the road lane (never dodging the Impala)
    for (const z of this.cityZombies) {
      if (z.hp <= 0) continue;
      if (z.hitFlash > 0) z.hitFlash = Math.max(0, z.hitFlash - dt);
      z.knockX *= Math.pow(0.02, dt);
      z.knockY *= Math.pow(0.02, dt);
      const target =
        Math.hypot(this.jean.x - z.x, this.jean.y - z.y) <=
        Math.hypot(this.steve.x - z.x, this.steve.y - z.y)
          ? this.jean
          : this.steve;
      const targetLaneY = Math.max(242, Math.min(294, (target.y + 268) * 0.5));
      const dx = target.x + 54 - z.x;
      const dy = targetLaneY - z.y;
      const d = Math.hypot(dx, dy) || 1;
      z.vx = (dx / d) * z.speed;
      z.vy = (dy / d) * z.speed;
      z.facingAngle = Math.atan2(dy, dx);
      z.walkPhase += dt * 8.5;
      z.x += (z.vx + z.knockX) * dt;
      z.y = Math.max(236, Math.min(300, z.y + (z.vy + z.knockY) * dt));
    }

    // Update particles & flung bone debris
    const aliveParticles: Particle[] = [];
    for (const p of this.cityParticles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.vz -= 140 * dt;
      aliveParticles.push(p);
    }
    this.cityParticles = aliveParticles;

    for (const bone of this.cityBones) {
      bone.life -= dt;
      const age = bone.maxLife - bone.life;
      if (age >= 1.0) {
        bone.vx = 0;
        bone.vy = 0;
        bone.vz = 0;
        bone.z = 0;
        bone.vrot = 0;
        continue;
      }
      bone.x = Math.max(36, Math.min(this.cityW - 36, bone.x + bone.vx * dt));
      bone.y = Math.max(96, Math.min(444, bone.y + bone.vy * dt));
      bone.rot += bone.vrot * dt;
      const drag = Math.pow(0.06, dt);
      bone.vx *= drag;
      bone.vy *= drag;
      bone.vrot *= drag;
      if (bone.z > 0 || bone.vz > 0) {
        bone.z += bone.vz * dt;
        bone.vz -= 220 * dt;
        if (bone.z <= 0) {
          bone.z = 0;
          bone.vz = 0;
          bone.vx *= 0.45;
          bone.vy *= 0.45;
          bone.vrot *= 0.45;
        }
      }
    }
  }

  private spawnCitySparks(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      this.cityParticles.push({
        x,
        y,
        z: 6,
        vx: (this.rand() - 0.5) * 150,
        vy: (this.rand() - 0.5) * 120,
        vz: 32 + this.rand() * 44,
        color,
        size: 3,
        life: 0.25 + this.rand() * 0.2,
        maxLife: 0.45,
        kind: 'spark',
      });
    }
  }

  public render(ctx: CanvasRenderingContext2D, viewW: number, viewH: number) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (this.elapsed < 10.0) {
      // Scene 1: Bright Daylight Camp (left -> right pan)
      const camX = Math.round(((this.campW - viewW) * this.elapsed) / 10.0);
      ctx.drawImage(this.campCanvas, camX, 0, viewW, viewH, 0, 0, viewW, viewH);

      ctx.save();
      ctx.translate(-camX, 0);
      for (const bone of this.campBones) {
        drawBoneDebris(ctx, bone);
      }

      const drawList: Array<{ y: number; draw: () => void }> = [];
      for (const obs of this.campObstacles) {
        drawList.push({ y: obs.y, draw: () => drawObstacle(ctx, obs) });
      }
      drawList.push({ y: 270, draw: () => drawCampfire(ctx, 560, 270, 0, this.animTime, false, 0, false) });
      drawList.push({ y: 318, draw: () => drawWoodpile(ctx, 470, 318, 22) });
      for (const cz of this.campZombies) {
        drawList.push({ y: cz.zombie.y, draw: () => drawZombie(ctx, cz.zombie, this.animTime) });
      }
      drawList.sort((a, b) => a.y - b.y);
      for (const item of drawList) item.draw();

      for (const p of this.campParticles) {
        drawParticle(ctx, p);
      }

      // Warm daylight sun-kissed dust motes
      ctx.fillStyle = 'rgba(255, 240, 175, 0.55)';
      for (const m of this.campMotes) {
        ctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
      }
      ctx.restore();

      // Gentle golden morning sunlight tint (100% full visibility)
      ctx.fillStyle = 'rgba(255, 228, 165, 0.08)';
      ctx.fillRect(0, 0, viewW, viewH);
    } else if (this.elapsed < 21.0) {
      // Scene 2: Bright Daylight Graveyard (left -> right pan, wandering horde + unarmed Tobi chased)
      const tNorm = (this.elapsed - 10.0) / 11.0;
      const camX = Math.round((this.graveW - viewW) * tNorm);
      ctx.drawImage(this.graveCanvas, camX, 0, viewW, viewH, 0, 0, viewW, viewH);

      ctx.save();
      ctx.translate(-camX, 0);
      const drawList: Array<{ y: number; draw: () => void }> = [];
      for (const obs of this.graveObstacles) {
        drawList.push({ y: obs.y, draw: () => drawObstacle(ctx, obs) });
      }
      for (const lp of this.graveLamps) {
        drawList.push({ y: lp.y, draw: () => drawLampPost(ctx, lp.x, lp.y, 0, this.animTime, false, 0, false) });
      }
      for (const gz of this.graveZombies) {
        drawList.push({ y: gz.zombie.y, draw: () => drawZombie(ctx, gz.zombie, this.animTime) });
      }
      if (this.tobiSpawned) {
        drawList.push({
          y: this.tobi.y,
          // showHeldEquipment = false -> Tobi is visibly unarmed; pure sprite blink on/after damage
          draw: () => {
            const blinkHidden =
              this.tobiBlinkTimer > 0 && Math.floor(this.tobiBlinkTimer * 18) % 2 === 0;
            if (!blinkHidden) {
              drawPlayer(ctx, this.tobi, this.animTime, false, undefined, false);
            }
          },
        });
      }
      drawList.sort((a, b) => a.y - b.y);
      for (const item of drawList) item.draw();
      for (const p of this.graveParticles) {
        drawParticle(ctx, p);
      }
      for (const pop of this.tobiHurtPopups) {
        const alpha = Math.max(0, Math.min(1, pop.life / pop.maxLife));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = 'bold 11px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#220608';
        ctx.fillText('-1', Math.round(pop.x) + 1, Math.round(pop.y) + 1);
        ctx.fillStyle = '#ff5252';
        ctx.fillText('-1', Math.round(pop.x), Math.round(pop.y));
        ctx.restore();
      }
      ctx.restore();

      // Daylight crisp visibility wash
      ctx.fillStyle = 'rgba(225, 238, 255, 0.05)';
      ctx.fillRect(0, 0, viewW, viewH);
    } else if (this.elapsed < 34.0) {
      // Scene 3: Bright Daylight Snowy City (camera pans L->R; Jean & Steve flee R->L shooting + Impala crushes zombies)
      const tNorm = (this.elapsed - 21.0) / 13.0;
      const camX = Math.round((this.cityW - viewW) * tNorm);
      ctx.drawImage(this.cityCanvas, camX, 0, viewW, viewH, 0, 0, viewW, viewH);

      ctx.save();
      ctx.translate(-camX, 0);
      for (const bone of this.cityBones) {
        drawBoneDebris(ctx, bone);
      }

      const drawList: Array<{ y: number; draw: () => void }> = [];
      for (const obs of this.cityObstacles) {
        drawList.push({ y: obs.y, draw: () => drawObstacle(ctx, obs) });
      }
      for (const z of this.cityZombies) {
        if (z.hp <= 0) continue;
        drawList.push({ y: z.y, draw: () => drawZombie(ctx, z, this.animTime) });
      }
      drawList.push({
        y: this.jean.y,
        draw: () => drawPlayer(ctx, this.jean, this.animTime, false, undefined, true),
      });
      drawList.push({
        y: this.steve.y,
        draw: () => drawPlayer(ctx, this.steve, this.animTime, false, undefined, true),
      });
      for (const car of this.impalas) {
        drawList.push({
          y: car.y + 8,
          draw: () => drawRedImpala(ctx, car, this.animTime, this.cityW),
        });
      }
      drawList.sort((a, b) => a.y - b.y);
      for (const item of drawList) item.draw();

      for (const b of this.cityBullets) {
        drawBullet(ctx, b);
      }
      for (const p of this.cityParticles) {
        drawParticle(ctx, p);
      }
      ctx.restore();
    } else {
      // 34s -> 60s: Black screen
      ctx.fillStyle = '#030407';
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // Fade overlay & Final Quote
    const fadeAlpha = this.getFadeAlpha();
    if (fadeAlpha > 0.005) {
      ctx.fillStyle = `rgba(3, 4, 7, ${fadeAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    const quoteAlpha = this.getQuoteAlpha();
    if (quoteAlpha > 0.005) {
      drawDlc1FinaleQuote(ctx, viewW, viewH, quoteAlpha);
    }

    // Panoramic letterbox bars always present across the entire cutscene
    const barH = Math.round(viewH * 0.125);
    ctx.fillStyle = '#030407';
    ctx.fillRect(0, 0, viewW, barH);
    ctx.fillRect(0, viewH - barH, viewW, barH);

    ctx.restore();
  }
}
