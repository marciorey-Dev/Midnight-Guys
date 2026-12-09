import { soundEngine } from './audio';
import {
  buildCityGroundCanvas,
  buildGraveyardGroundCanvas,
  buildGroundCanvas,
  drawBoneDebris,
  drawBullet,
  drawCampfire,
  drawDlc1CabinExterior,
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
  Dlc1CabinExteriorState,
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
  private campCabin: Dlc1CabinExteriorState;
  private campMotes: Array<{ x: number; y: number; vx: number; vy: number; size: number }> = [];

  // Scene 2 (10s - 21s): Sunny Graveyard (wandering zombies + unarmed Tobi chased)
  private graveW = 1200;
  private graveCanvas: HTMLCanvasElement;
  private graveObstacles: Obstacle[] = [];
  private graveLamps: Array<{ x: number; y: number }> = [];
  private graveZombies: GraveZombieActor[] = [];
  private tobi: Player;
  private tobiSpawned = false;

  // Scene 3 (21s - 34s): Sunny City (Jean & Steve fleeing R->L shooting + huge horde + Impala)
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
  private impalaPass2Triggered = false;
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
      if (Math.hypot(px - 560, py - 270) < 115 || Math.hypot(px - 740, py - 210) < 95) {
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
    this.campCabin = {
      x: 740,
      y: 215,
      wallHalfW: 62,
      wallHalfH: 28,
      doorX: 740,
      doorY: 243,
      side: 'top',
      doorState: 'closed',
      doorOpenProgress: 0,
      overgrown: true,
      litWindowIndex: 0,
    };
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

    this.jean = makeActorPlayer(902, 'red', 1050, 250, 'shotgun');
    this.steve = makeActorPlayer(903, 'green', 1020, 304, 'crossbow');

    const cityKinds: EnemyKind[] = ['normal', 'runner', 'normal', 'tracker', 'brute', 'normal', 'runner'];
    for (let i = 0; i < 44; i++) {
      const col = i % 6;
      const row = Math.floor(i / 6);
      const zx = 1120 + col * 36 + (this.rand() - 0.5) * 26;
      const zy = 148 + row * 38 + (this.rand() - 0.5) * 22;
      const kind = cityKinds[i % cityKinds.length];
      const baseSpeed = kind === 'runner' ? 98 : kind === 'brute' ? 70 : 80 + this.rand() * 14;
      const z = makeActorZombie(this.nextActorId++, kind, zx, zy, baseSpeed, this.rand());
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

    // Synchronize timeline closely with BB_Sound playback timestamp
    const audioSec = soundEngine.getDlcFinalePlaybackTime();
    if (audioSec !== null) {
      const drift = audioSec - this.elapsed;
      if (Math.abs(drift) > 0.08) {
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

  private updateCampScene(dt: number) {
    for (const m of this.campMotes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt + Math.sin(this.animTime * 2 + m.x * 0.02) * 5 * dt;
      if (m.x > this.campW + 10) m.x = -10;
      if (m.y < 20) m.y = 510;
      if (m.y > 520) m.y = 25;
    }
  }

  private updateGraveyardScene(dt: number) {
    const segT = Math.max(0, this.elapsed - 10.0);

    // Tobi enters unarmed around second 12.6 (~2.6s into graveyard scene) and sprints across
    if (segT >= 2.6) {
      if (!this.tobiSpawned) {
        this.tobiSpawned = true;
        this.tobi.x = -24;
        this.tobi.y = 286;
      }
      const speedX = 148;
      const waveY = Math.sin((segT - 2.6) * 2.2) * 24;
      this.tobi.vx = speedX;
      this.tobi.vy = waveY;
      this.tobi.x += this.tobi.vx * dt;
      this.tobi.y = Math.max(120, Math.min(420, 286 + Math.sin((segT - 2.6) * 1.8) * 32));
      this.tobi.walkPhase += dt * 15;
      // Glances anxiously backward while running rightward
      this.tobi.aimAngle = Math.sin(segT * 3) > 0.35 ? Math.PI : 0;
    }

    for (const gz of this.graveZombies) {
      const z = gz.zombie;
      if (!gz.chasingTobi && this.tobiSpawned && segT >= 3.0) {
        // Trigger zombies across the cemetery to spot and rush after Tobi
        const dx = this.tobi.x - z.x;
        const dy = this.tobi.y - z.y;
        if (Math.hypot(dx, dy) < 420 || segT >= 4.2) {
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
    }
  }

  private updateCityScene(dt: number) {
    const segT = Math.max(0, this.elapsed - 21.0);

    // Jean & Steve sprint RIGHT -> LEFT along the avenue while aiming & firing BACKWARD (rightward)
    const fleeSpeed = 58;
    this.jean.vx = -fleeSpeed;
    this.jean.vy = Math.sin(segT * 2.4) * 14;
    this.jean.x = Math.max(220, this.jean.x + this.jean.vx * dt);
    this.jean.y = Math.max(175, Math.min(350, this.jean.y + this.jean.vy * dt));
    this.jean.aimAngle = 0 + Math.sin(segT * 5) * 0.14;
    this.jean.walkPhase += dt * 11;

    this.steve.vx = -fleeSpeed * 0.96;
    this.steve.vy = Math.cos(segT * 2.1) * 14;
    this.steve.x = Math.max(200, this.steve.x + this.steve.vx * dt);
    this.steve.y = Math.max(195, Math.min(370, this.steve.y + this.steve.vy * dt));
    this.steve.aimAngle = 0 + Math.cos(segT * 4.5) * 0.16;
    this.steve.walkPhase += dt * 11;

    // Continuous backpedaling gunfire into the chasing horde
    this.jeanFireCooldown -= dt;
    if (this.jeanFireCooldown <= 0) {
      this.jeanFireCooldown = 0.52;
      for (let p = -1; p <= 1; p++) {
        const ang = this.jean.aimAngle + p * 0.11;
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
      const ang = this.steve.aimAngle + (this.rand() - 0.5) * 0.08;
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

    // Two Red Impala high-speed passes mowing through zombies
    if (!this.impalaPass1Triggered && segT >= 2.3) {
      this.impalaPass1Triggered = true;
      this.impalas.push({
        id: 1,
        x: -70,
        y: 236,
        dir: 1,
        speed: 480,
        targetSpeed: 480,
        warningTimer: 0.9,
        hitZombieIds: [],
        hitPlayerIds: [],
      });
    }
    if (!this.impalaPass2Triggered && segT >= 7.0) {
      this.impalaPass2Triggered = true;
      this.impalas.push({
        id: 2,
        x: this.cityW + 70,
        y: 318,
        dir: -1,
        speed: 510,
        targetSpeed: 510,
        warningTimer: 0.9,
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
      for (const z of this.cityZombies) {
        if (z.hp <= 0) continue;
        if (Math.abs(z.x - car.x) < 42 && Math.abs(z.y - car.y) < 22) {
          z.hp = 0;
          z.hitFlash = 0.2;
          this.spawnCitySparks(z.x, z.y - 8, '#ff4d4d', 8);
          this.cityBones.push({
            x: z.x,
            y: z.y,
            z: 6,
            vx: car.dir * (110 + this.rand() * 90),
            vy: (z.y >= car.y ? 1 : -1) * (80 + this.rand() * 80),
            vz: 85 + this.rand() * 40,
            rot: this.rand() * Math.PI * 2,
            vrot: (this.rand() - 0.5) * 14,
            kind: 'skull',
            life: 10,
            maxLife: 10,
          });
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

    // Update horde pursuing Jean & Steve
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
      const dx = target.x + 54 - z.x;
      const dy = target.y - z.y;
      const d = Math.hypot(dx, dy) || 1;
      z.vx = (dx / d) * z.speed;
      z.vy = (dy / d) * z.speed;
      z.facingAngle = Math.atan2(dy, dx);
      z.walkPhase += dt * 8.5;
      z.x += (z.vx + z.knockX) * dt;
      z.y += (z.vy + z.knockY) * dt;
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
      bone.x += bone.vx * dt;
      bone.y += bone.vy * dt;
      bone.rot += bone.vrot * dt;
      if (bone.z > 0 || bone.vz > 0) {
        bone.z += bone.vz * dt;
        bone.vz -= 250 * dt;
        if (bone.z <= 0) {
          bone.z = 0;
          bone.vz = 0;
          bone.vx *= 0.35;
          bone.vy *= 0.35;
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
      const drawList: Array<{ y: number; draw: () => void }> = [];
      for (const obs of this.campObstacles) {
        drawList.push({ y: obs.y, draw: () => drawObstacle(ctx, obs) });
      }
      drawList.push({ y: 270, draw: () => drawCampfire(ctx, 560, 270, 0, this.animTime, false, 0, false) });
      drawList.push({ y: 318, draw: () => drawWoodpile(ctx, 470, 318, 22) });
      drawList.push({
        y: this.campCabin.y,
        draw: () => drawDlc1CabinExterior(ctx, this.campCabin, this.animTime),
      });
      drawList.sort((a, b) => a.y - b.y);
      for (const item of drawList) item.draw();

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
          // showHeldEquipment = false -> Tobi is visibly unarmed
          draw: () => drawPlayer(ctx, this.tobi, this.animTime, false, undefined, false),
        });
      }
      drawList.sort((a, b) => a.y - b.y);
      for (const item of drawList) item.draw();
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
