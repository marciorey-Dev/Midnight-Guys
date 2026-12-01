import { soundEngine } from './audio';
import {
  buildGroundCanvas,
  drawBullet,
  drawCampfire,
  drawCampfireFeedBar,
  drawCrosshair,
  drawDropItem,
  drawObstacle,
  drawParticle,
  drawPlayer,
  drawZombie,
  PixelLightRenderer,
} from './sprites';
import {
  Bullet,
  DropItem,
  FloatingText,
  GameStatus,
  HudSnapshot,
  Obstacle,
  Particle,
  Player,
  Zombie,
} from './types';

const ROUND_DURATION_SECONDS = 540; // 9 real minutes (90s per in-game hour, 12PM -> 06AM)
const FIRE_DECAY_INTERVAL = 18.0; // Extended time between campfire levels
const LOG_SPAWN_INTERVAL = 8.0; // Natural firewood spawn interval
const MAX_GROUND_LOGS = 5;
const FEED_FRAMES_PER_ITEM = 20; // 20 frames colliding with campfire per item

export class GameEngine {
  public width = 480;
  public height = 270;

  private status: GameStatus = 'TITLE';
  private player: Player;
  private zombies: Zombie[] = [];
  private bullets: Bullet[] = [];
  private items: DropItem[] = [];
  private particles: Particle[] = [];
  private obstacles: Obstacle[] = [];
  private floatingTexts: FloatingText[] = [];

  private groundCanvas: HTMLCanvasElement | null = null;
  private lightRenderer = new PixelLightRenderer();

  private time = 0;
  private roundElapsed = 0;
  private dawnFactor = 0;
  private fireLevel = 7; // 1..7
  private fireDecayTimer = FIRE_DECAY_INTERVAL;
  private itemProgress = 0; // 0..2 deposited into fire -> at 3, +1 fireLevel
  private carriedItems = 0; // items collected from map waiting to be fed to campfire
  private feedFrames = 0; // 0..20 frames while colliding with campfire
  private itemsCollected = 0;
  private kills = 0;

  private spawnTimer = 1.6;
  private logSpawnTimer = 4.0;
  private nextEntityId = 1;
  private screenShake = 0;

  // Input state
  private keys = new Set<string>();
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  public isTouchMode = false;
  public mouseX = 240;
  public mouseY = 135;
  public mouseDown = false;

  private onHudUpdate: (hud: HudSnapshot) => void;
  private lastHudPush = 0;

  constructor(width: number, height: number, onHudUpdate: (hud: HudSnapshot) => void) {
    this.width = width;
    this.height = height;
    this.onHudUpdate = onHudUpdate;
    this.player = this.createInitialPlayer();
    this.buildArena();
    this.pushHud(true);
  }

  private createInitialPlayer(): Player {
    return {
      x: this.width / 2,
      y: this.height / 2 + 26,
      vx: 0,
      vy: 0,
      hp: 5,
      maxHp: 5,
      aimAngle: -Math.PI / 2,
      reloadTimer: 0,
      reloadDuration: 1.0,
      invulnTimer: 0,
      walkPhase: 0,
      recoilOffset: 0,
    };
  }

  public resize(width: number, height: number) {
    if (width === this.width && height === this.height) return;
    const prevW = this.width;
    const prevH = this.height;
    this.width = width;
    this.height = height;

    // Keep player relative to center
    const dx = this.player.x - prevW / 2;
    const dy = this.player.y - prevH / 2;
    this.player.x = Math.max(24, Math.min(width - 24, width / 2 + dx));
    this.player.y = Math.max(24, Math.min(height - 24, height / 2 + dy));

    this.buildArena();
  }

  private buildArena() {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const obs: Obstacle[] = [];

    // Perimeter pine tree framing (leaving corner & edge entry gaps for zombies)
    const borderMargin = 14;
    const stepX = 36;
    const stepY = 36;

    for (let x = 32; x < this.width - 32; x += stepX) {
      // Leave clear lanes near center-top/bottom and corners
      if (Math.abs(x - cx) > 34) {
        obs.push({ x: x + ((x % 7) - 3), y: borderMargin, radius: 9, kind: 'pine', variant: x });
        obs.push({ x: x - ((x % 5) - 2), y: this.height - borderMargin + 4, radius: 9, kind: 'pine', variant: x + 1 });
      }
    }

    for (let y = 46; y < this.height - 46; y += stepY) {
      if (Math.abs(y - cy) > 32) {
        obs.push({ x: borderMargin, y, radius: 9, kind: 'pine', variant: y });
        obs.push({ x: this.width - borderMargin, y, radius: 9, kind: 'pine', variant: y + 1 });
      }
    }

    // Tactical mid-ring boulders, stumps & scattered pines (never blocking campfire or corners)
    const placements: Array<{ ox: number; oy: number; kind: Obstacle['kind']; r: number }> = [
      { ox: -96, oy: -54, kind: 'pine', r: 8 },
      { ox: 102, oy: -48, kind: 'rock', r: 7 },
      { ox: -108, oy: 52, kind: 'rock', r: 7 },
      { ox: 94, oy: 56, kind: 'pine', r: 8 },
      { ox: -52, oy: -72, kind: 'stump', r: 5 },
      { ox: 58, oy: 68, kind: 'stump', r: 5 },
      { ox: -158, oy: -12, kind: 'pine', r: 8 },
      { ox: 158, oy: 10, kind: 'pine', r: 8 },
    ];

    placements.forEach((p, idx) => {
      const px = cx + p.ox;
      const py = cy + p.oy;
      if (px > 34 && px < this.width - 34 && py > 34 && py < this.height - 34) {
        obs.push({ x: px, y: py, radius: p.r, kind: p.kind, variant: idx });
      }
    });

    this.obstacles = obs;
    this.groundCanvas = buildGroundCanvas(this.width, this.height, this.obstacles);
  }

  public startNewGame() {
    soundEngine.unlock();
    this.status = 'PLAYING';
    this.player = this.createInitialPlayer();
    this.zombies = [];
    this.bullets = [];
    this.items = [];
    this.particles = [];
    this.floatingTexts = [];
    this.roundElapsed = 0;
    this.dawnFactor = 0;
    this.fireLevel = 7;
    this.fireDecayTimer = FIRE_DECAY_INTERVAL;
    this.itemProgress = 0;
    this.carriedItems = 0;
    this.feedFrames = 0;
    this.itemsCollected = 0;
    this.kills = 0;
    this.spawnTimer = 1.4;
    this.logSpawnTimer = 4.5;
    this.screenShake = 0;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;

    // Seed 2 initial firewood logs near the outer clearing
    this.spawnRandomLog();
    this.spawnRandomLog();
    this.pushHud(true);
  }

  public togglePause() {
    if (this.status === 'PLAYING') {
      this.status = 'PAUSED';
      this.keys.clear();
      this.mouseDown = false;
      this.pushHud(true);
    } else if (this.status === 'PAUSED') {
      this.status = 'PLAYING';
      this.pushHud(true);
    }
  }

  public toggleMute() {
    soundEngine.muted = !soundEngine.muted;
    this.pushHud(true);
  }

  public setKey(code: string, down: boolean) {
    if (down) {
      if (code === 'Escape' || code === 'KeyP') {
        if (this.status === 'PLAYING' || this.status === 'PAUSED') {
          this.togglePause();
        }
        return;
      }
      this.keys.add(code);
    } else {
      this.keys.delete(code);
    }
  }

  public clearInputs() {
    this.keys.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.mouseDown = false;
  }

  public setVirtualMove(dx: number, dy: number) {
    this.virtualMoveX = dx;
    this.virtualMoveY = dy;
  }

  public getStatus(): GameStatus {
    return this.status;
  }

  public formatClockText(): string {
    const progress = Math.max(0, Math.min(1, this.roundElapsed / ROUND_DURATION_SECONDS));
    // 360 total in-game minutes from 12:00 PM to 06:00 AM
    // Tick in 10-minute increments for crisp arcade readability
    const totalMinutes = Math.floor((progress * 360) / 10) * 10;
    const hourOffset = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;

    if (hourOffset === 0) {
      return `12:${mins.toString().padStart(2, '0')} PM`;
    }
    const hour = hourOffset; // 1..6
    return `${hour.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')} AM`;
  }

  private pushHud(force = false) {
    if (!force && this.time - this.lastHudPush < 0.08) return;
    this.lastHudPush = this.time;
    this.onHudUpdate({
      status: this.status,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      fireLevel: this.fireLevel,
      itemProgress: this.itemProgress,
      carriedItems: this.carriedItems,
      clockText: this.formatClockText(),
      kills: this.kills,
      itemsCollected: this.itemsCollected,
      muted: soundEngine.muted,
    });
  }

  public update(dt: number) {
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    this.time += clampedDt;

    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - clampedDt * 18);
    }

    // Gentle ambient campfire embers even on Title / Round Clear
    if (this.status === 'TITLE') {
      this.updateParticles(clampedDt);
      return;
    }

    if (this.status === 'ROUND_CLEAR') {
      this.dawnFactor = Math.min(1, this.dawnFactor + clampedDt * 0.85);
      this.updateParticles(clampedDt);
      this.updateFloatingTexts(clampedDt);
      return;
    }

    if (this.status !== 'PLAYING') {
      return;
    }

    // 1. Round clock progression (12PM -> 06AM)
    this.roundElapsed += clampedDt;
    if (this.roundElapsed >= ROUND_DURATION_SECONDS) {
      this.roundElapsed = ROUND_DURATION_SECONDS;
      this.completeRound();
      return;
    }

    // 2. Campfire decay (7 down to 1)
    if (this.fireLevel > 1) {
      this.fireDecayTimer -= clampedDt;
      if (this.fireDecayTimer <= 0) {
        this.fireLevel = Math.max(1, this.fireLevel - 1);
        this.fireDecayTimer = FIRE_DECAY_INTERVAL;
        soundEngine.playFireDecay();
        this.spawnFloatingText(this.width / 2, this.height / 2 - 14, `LUZ ${this.fireLevel}`, '#ff7847');
        this.pushHud(true);
      }
    }

    // 3. Player movement & aiming
    this.updatePlayer(clampedDt);

    // 4. Campfire collision deposit (20 frames per carried item)
    this.updateCampfireFeed(clampedDt);

    // 5. Bullets
    this.updateBullets(clampedDt);

    // 6. Zombie wave spawner & AI
    this.updateSpawner(clampedDt);
    this.updateZombies(clampedDt);

    // 7. Ground firewood spawner & item pickup
    this.updateItems(clampedDt);

    // 8. Particles & floating feedback
    this.updateParticles(clampedDt);
    this.updateFloatingTexts(clampedDt);

    this.pushHud(false);
  }

  private completeRound() {
    this.status = 'ROUND_CLEAR';
    soundEngine.playDawn();
    // Disintegrate remaining zombies in dawn light
    for (const z of this.zombies) {
      for (let i = 0; i < 8; i++) {
        this.particles.push({
          x: z.x + (Math.random() - 0.5) * 6,
          y: z.y - 4,
          z: 4 + Math.random() * 6,
          vx: (Math.random() - 0.5) * 35,
          vy: (Math.random() - 0.5) * 20,
          vz: 18 + Math.random() * 25,
          color: i % 2 === 0 ? '#ffd875' : '#85a676',
          size: 2,
          life: 0.65,
          maxLife: 0.65,
          kind: 'ember',
        });
      }
    }
    this.zombies = [];
    this.bullets = [];
    this.pushHud(true);
  }

  private updatePlayer(dt: number) {
    const p = this.player;

    let ix = this.virtualMoveX;
    let iy = this.virtualMoveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;

    const inputMag = Math.hypot(ix, iy);
    if (inputMag > 1) {
      ix /= inputMag;
      iy /= inputMag;
    }

    const speed = 88;
    p.vx = ix * speed;
    p.vy = iy * speed;

    if (ix !== 0 || iy !== 0) {
      p.walkPhase += dt * 14;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Resolve collisions against arena bounds, campfire stone pit, and obstacles
    const margin = 18;
    p.x = Math.max(margin, Math.min(this.width - margin, p.x));
    p.y = Math.max(margin + 4, Math.min(this.height - margin, p.y));

    this.resolveSolidCollisions(p, 5);

    // Aim weapon cleanly toward mouse cursor
    p.aimAngle = Math.atan2(this.mouseY - (p.y - 7), this.mouseX - p.x);

    // Reload timer (1.0s after each shot)
    if (p.reloadTimer > 0) {
      p.reloadTimer = Math.max(0, p.reloadTimer - dt);
      if (p.reloadTimer === 0) {
        soundEngine.playReloadReady();
      }
    }

    if (p.recoilOffset > 0) {
      p.recoilOffset = Math.max(0, p.recoilOffset - dt * 16);
    }

    if (p.invulnTimer > 0) {
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    }

    // Fire when mouse pressed & 1s reload complete
    if (this.mouseDown && p.reloadTimer <= 0) {
      this.fireWeapon();
    }
  }

  private fireWeapon() {
    const p = this.player;
    soundEngine.unlock();
    soundEngine.playShot();

    p.reloadTimer = p.reloadDuration; // 1.0s reload
    p.recoilOffset = 3.2;
    this.screenShake = Math.max(this.screenShake, 2.2);

    const gunOriginY = p.y - 7;
    const muzzleDist = 12;
    const mx = p.x + Math.cos(p.aimAngle) * muzzleDist;
    const my = gunOriginY + Math.sin(p.aimAngle) * muzzleDist;
    const bulletSpeed = 380;

    this.bullets.push({
      x: mx,
      y: my,
      prevX: mx,
      prevY: my,
      vx: Math.cos(p.aimAngle) * bulletSpeed,
      vy: Math.sin(p.aimAngle) * bulletSpeed,
      life: 1.35,
    });

    // Muzzle flash & smoke particles
    for (let i = 0; i < 6; i++) {
      const spread = p.aimAngle + (Math.random() - 0.5) * 0.7;
      const spd = 30 + Math.random() * 65;
      this.particles.push({
        x: mx,
        y: my,
        z: 1,
        vx: Math.cos(spread) * spd,
        vy: Math.sin(spread) * spd,
        vz: Math.random() * 12,
        color: i < 3 ? '#fff3a1' : '#ff8c2b',
        size: i < 2 ? 2 : 1,
        life: 0.14 + Math.random() * 0.08,
        maxLife: 0.22,
        kind: 'muzzle',
      });
    }
  }

  private updateBullets(dt: number) {
    const alive: Bullet[] = [];

    for (const b of this.bullets) {
      b.prevX = b.x;
      b.prevY = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;

      if (b.life <= 0 || b.x < -10 || b.x > this.width + 10 || b.y < -10 || b.y > this.height + 10) {
        continue;
      }

      // Check obstacle impact (rocks & pine trunks)
      let hitSolid = false;
      for (const obs of this.obstacles) {
        const hitR = obs.kind === 'pine' ? 4.5 : obs.radius;
        const dx = b.x - obs.x;
        const dy = b.y - obs.y;
        if (dx * dx + dy * dy <= hitR * hitR) {
          hitSolid = true;
          this.spawnHitSparks(b.x, b.y, obs.kind === 'rock' ? '#b0bac9' : '#855836');
          break;
        }
      }
      if (hitSolid) continue;

      // Check zombie hit (swept segment/point check against zombie body)
      let hitZombie: Zombie | null = null;
      for (const z of this.zombies) {
        const dx = b.x - z.x;
        const dy = b.y - (z.y - 6);
        if (dx * dx + dy * dy <= 9.5 * 9.5) {
          hitZombie = z;
          break;
        }
      }

      if (hitZombie) {
        hitZombie.hp -= 1;
        hitZombie.hitFlash = 0.09;
        const mag = Math.hypot(b.vx, b.vy) || 1;
        hitZombie.knockX = (b.vx / mag) * 85;
        hitZombie.knockY = (b.vy / mag) * 85;
        soundEngine.playZombieHit();
        this.spawnHitSparks(hitZombie.x, hitZombie.y - 6, '#76b058');
        continue;
      }

      alive.push(b);
    }

    this.bullets = alive;
  }

  private updateSpawner(dt: number) {
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;

    const progress = Math.max(0, Math.min(1, this.roundElapsed / ROUND_DURATION_SECONDS));
    // Waves accelerate smoothly from 3.4s at 12PM down to 1.25s near 06AM
    const nextInterval = 3.4 - progress * 2.15;
    this.spawnTimer = Math.max(1.15, nextInterval + (Math.random() - 0.5) * 0.3);

    // Occasional double spawn in late night hours, capped if arena already crowded
    const count =
      this.zombies.length < 14 && progress > 0.5 && Math.random() < progress * 0.28 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      this.spawnZombieFromCorner(progress);
    }
  }

  private spawnZombieFromCorner(nightProgress: number) {
    // Spawn from corners and outer edges of the screen
    const cornerRoll = Math.random();
    const pad = 10;
    let sx = 0;
    let sy = 0;

    if (cornerRoll < 0.7) {
      // Pure corners (with small jitter along the adjacent edges)
      const c = Math.floor(Math.random() * 4);
      const jitter = Math.random() * 48;
      if (c === 0) {
        sx = Math.random() < 0.5 ? -pad : jitter;
        sy = sx < 0 ? jitter : -pad;
      } else if (c === 1) {
        sx = Math.random() < 0.5 ? this.width + pad : this.width - jitter;
        sy = sx > this.width ? jitter : -pad;
      } else if (c === 2) {
        sx = Math.random() < 0.5 ? -pad : jitter;
        sy = sx < 0 ? this.height - jitter : this.height + pad;
      } else {
        sx = Math.random() < 0.5 ? this.width + pad : this.width - jitter;
        sy = sx > this.width ? this.height - jitter : this.height + pad;
      }
    } else {
      // Mid-edge lanes
      const side = Math.floor(Math.random() * 4);
      if (side === 0) {
        sx = this.width / 2 + (Math.random() - 0.5) * 44;
        sy = -pad;
      } else if (side === 1) {
        sx = this.width / 2 + (Math.random() - 0.5) * 44;
        sy = this.height + pad;
      } else if (side === 2) {
        sx = -pad;
        sy = this.height / 2 + (Math.random() - 0.5) * 44;
      } else {
        sx = this.width + pad;
        sy = this.height / 2 + (Math.random() - 0.5) * 44;
      }
    }

    const baseSpeed = 23 + nightProgress * 12 + Math.random() * 3;
    this.zombies.push({
      id: this.nextEntityId++,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      hp: 1,
      speed: baseSpeed,
      walkPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      knockX: 0,
      knockY: 0,
      variant: Math.floor(Math.random() * 4),
    });
  }

  private updateZombies(dt: number) {
    const survivors: Zombie[] = [];
    const p = this.player;

    for (const z of this.zombies) {
      if (z.hitFlash > 0) {
        z.hitFlash = Math.max(0, z.hitFlash - dt);
      }

      if (z.hp <= 0 && z.hitFlash <= 0) {
        this.handleZombieDeath(z);
        continue;
      }

      const dx = p.x - z.x;
      const dy = p.y - z.y;
      const dist = Math.hypot(dx, dy) || 1;

      z.vx = (dx / dist) * z.speed;
      z.vy = (dy / dist) * z.speed;
      z.walkPhase += dt * 7.5;

      z.x += (z.vx + z.knockX) * dt;
      z.y += (z.vy + z.knockY) * dt;

      z.knockX *= Math.pow(0.01, dt);
      z.knockY *= Math.pow(0.01, dt);

      // Soft separation between zombies so they don't stack identically
      for (const other of survivors) {
        const sdx = z.x - other.x;
        const sdy = z.y - other.y;
        const sd2 = sdx * sdx + sdy * sdy;
        if (sd2 > 0 && sd2 < 100) {
          const sd = Math.sqrt(sd2);
          const push = (10 - sd) * 0.35;
          z.x += (sdx / sd) * push;
          z.y += (sdy / sd) * push;
        }
      }

      this.resolveSolidCollisions(z, 5);

      // Attack player on contact
      const pdx = p.x - z.x;
      const pdy = p.y - z.y;
      if (pdx * pdx + pdy * pdy < 10.5 * 10.5 && p.invulnTimer <= 0 && z.hp > 0) {
        this.damagePlayer(z);
      }

      survivors.push(z);
    }

    this.zombies = survivors;
  }

  private handleZombieDeath(z: Zombie) {
    this.kills += 1;
    // Voxel defeat burst
    for (let i = 0; i < 9; i++) {
      this.particles.push({
        x: z.x + (Math.random() - 0.5) * 4,
        y: z.y - 4,
        z: 2 + Math.random() * 6,
        vx: (Math.random() - 0.5) * 70,
        vy: (Math.random() - 0.5) * 55,
        vz: 18 + Math.random() * 30,
        color: i % 3 === 0 ? '#87b874' : '#3a4a42',
        size: i % 2 === 0 ? 2 : 1,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        kind: 'blood',
      });
    }

    // High chance (80%) to drop fuel/item for the campfire
    if (Math.random() < 0.8) {
      this.items.push({
        id: this.nextEntityId++,
        x: Math.max(22, Math.min(this.width - 22, z.x)),
        y: Math.max(24, Math.min(this.height - 22, z.y)),
        kind: 'drop',
        bobPhase: Math.random() * Math.PI * 2,
        life: 24,
      });
    }
  }

  private damagePlayer(attacker: Zombie) {
    const p = this.player;
    p.hp = Math.max(0, p.hp - 1);
    p.invulnTimer = 1.1;
    this.screenShake = 4.5;
    soundEngine.playPlayerHurt();

    // Knock attacker back slightly so player isn't trapped
    const dx = attacker.x - p.x;
    const dy = attacker.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    attacker.knockX = (dx / dist) * 110;
    attacker.knockY = (dy / dist) * 110;

    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: p.x,
        y: p.y - 6,
        z: 4,
        vx: (Math.random() - 0.5) * 80,
        vy: (Math.random() - 0.5) * 80,
        vz: 20 + Math.random() * 20,
        color: '#ff5247',
        size: 2,
        life: 0.4,
        maxLife: 0.4,
        kind: 'blood',
      });
    }

    if (p.hp <= 0) {
      this.status = 'GAME_OVER';
      this.keys.clear();
      this.mouseDown = false;
    }
    this.pushHud(true);
  }

  private updateItems(dt: number) {
    this.logSpawnTimer -= dt;
    const groundLogs = this.items.filter((i) => i.kind === 'log').length;
    if (this.logSpawnTimer <= 0 && groundLogs < MAX_GROUND_LOGS) {
      this.logSpawnTimer = LOG_SPAWN_INTERVAL;
      this.spawnRandomLog();
    }

    const p = this.player;
    const remaining: DropItem[] = [];

    for (const item of this.items) {
      item.life -= dt;
      if (item.life <= 0) continue;

      const dx = p.x - item.x;
      const dy = p.y - item.y;
      if (dx * dx + dy * dy <= 14 * 14) {
        this.collectItem(item);
        continue;
      }
      remaining.push(item);
    }

    this.items = remaining;
  }

  private spawnRandomLog() {
    const cx = this.width / 2;
    const cy = this.height / 2;

    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 48 + Math.random() * Math.min(this.width * 0.34, this.height * 0.36);
      const lx = Math.max(28, Math.min(this.width - 28, cx + Math.cos(angle) * dist));
      const ly = Math.max(28, Math.min(this.height - 28, cy + Math.sin(angle) * dist));

      const blocked = this.obstacles.some((o) => {
        const dx = lx - o.x;
        const dy = ly - o.y;
        return dx * dx + dy * dy < (o.radius + 8) * (o.radius + 8);
      });

      if (!blocked) {
        this.items.push({
          id: this.nextEntityId++,
          x: lx,
          y: ly,
          kind: 'log',
          bobPhase: Math.random() * Math.PI * 2,
          life: 40,
        });
        return;
      }
    }
  }

  private collectItem(item: DropItem) {
    this.itemsCollected += 1;
    this.carriedItems += 1;
    soundEngine.playPickup(this.carriedItems - 1);

    // Small pickup burst
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        x: item.x,
        y: item.y - 2,
        z: 2,
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 30,
        vz: 24 + Math.random() * 20,
        color: '#ffd269',
        size: 1,
        life: 0.35,
        maxLife: 0.35,
        kind: 'spark',
      });
    }

    this.spawnFloatingText(item.x, item.y - 10, `+1 LENHA`, '#f2d08a');
    this.pushHud(true);
  }

  private updateCampfireFeed(dt: number) {
    if (this.carriedItems <= 0) {
      this.feedFrames = 0;
      return;
    }

    const cx = this.width / 2;
    const cy = this.height / 2;
    const dx = this.player.x - cx;
    const dy = this.player.y - cy;
    // Player stone-ring collision distance is 16.5px; allow clean contact up to 21.5px
    const isCollidingCampfire = dx * dx + dy * dy <= 21.5 * 21.5;

    if (!isCollidingCampfire) {
      this.feedFrames = 0;
      return;
    }

    this.feedFrames += dt * 60;
    while (this.feedFrames >= FEED_FRAMES_PER_ITEM && this.carriedItems > 0) {
      this.feedFrames -= FEED_FRAMES_PER_ITEM;
      this.carriedItems -= 1;
      this.depositOneItemToFire();
    }

    if (this.carriedItems <= 0) {
      this.feedFrames = 0;
    }
  }

  private depositOneItemToFire() {
    this.itemProgress += 1;
    const cx = this.width / 2;
    const cy = this.height / 2;

    if (this.itemProgress >= 3) {
      // Every 3 items deposited increases campfire illumination by +1 level (up to 7)
      this.itemProgress = 0;
      const prevLevel = this.fireLevel;
      this.fireLevel = Math.min(7, this.fireLevel + 1);
      this.fireDecayTimer = FIRE_DECAY_INTERVAL;

      soundEngine.playFireLevelUp();

      for (let i = 0; i < 14; i++) {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 8,
          y: cy - 3,
          z: 3,
          vx: (Math.random() - 0.5) * 45,
          vy: (Math.random() - 0.5) * 28,
          vz: 30 + Math.random() * 35,
          color: i % 2 === 0 ? '#fff08a' : '#ff8c29',
          size: 2,
          life: 0.5,
          maxLife: 0.5,
          kind: 'ember',
        });
      }

      this.spawnFloatingText(
        cx,
        cy - 24,
        this.fireLevel > prevLevel ? `FOGO +1` : `MAX`,
        '#ffd452'
      );
    } else {
      soundEngine.playPickup(this.itemProgress - 1);
      for (let i = 0; i < 6; i++) {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 6,
          y: cy - 3,
          z: 3,
          vx: (Math.random() - 0.5) * 32,
          vy: (Math.random() - 0.5) * 20,
          vz: 22 + Math.random() * 20,
          color: '#ffaa33',
          size: 1,
          life: 0.35,
          maxLife: 0.35,
          kind: 'ember',
        });
      }
      this.spawnFloatingText(cx, cy - 24, `${this.itemProgress}/3`, '#ffcf70');
    }

    this.pushHud(true);
  }

  private resolveSolidCollisions(entity: { x: number; y: number }, radius: number) {
    // Campfire stone ring at center
    const cx = this.width / 2;
    const cy = this.height / 2;
    const fireR = 11.5;
    let dx = entity.x - cx;
    let dy = entity.y - cy;
    let d2 = dx * dx + dy * dy;
    const minFire = fireR + radius;
    if (d2 < minFire * minFire && d2 > 0.001) {
      const d = Math.sqrt(d2);
      entity.x = cx + (dx / d) * minFire;
      entity.y = cy + (dy / d) * minFire;
    }

    // Forest obstacles
    for (const obs of this.obstacles) {
      dx = entity.x - obs.x;
      dy = entity.y - obs.y;
      d2 = dx * dx + dy * dy;
      const minD = obs.radius + radius;
      if (d2 < minD * minD && d2 > 0.001) {
        const d = Math.sqrt(d2);
        entity.x = obs.x + (dx / d) * minD;
        entity.y = obs.y + (dy / d) * minD;
      }
    }
  }

  private spawnHitSparks(x: number, y: number, color: string) {
    for (let i = 0; i < 5; i++) {
      this.particles.push({
        x,
        y,
        z: 3,
        vx: (Math.random() - 0.5) * 60,
        vy: (Math.random() - 0.5) * 60,
        vz: 14 + Math.random() * 20,
        color,
        size: 1,
        life: 0.25 + Math.random() * 0.15,
        maxLife: 0.4,
        kind: 'spark',
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string) {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  private updateParticles(dt: number) {
    const alive: Particle[] = [];
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.vz -= 65 * dt; // voxel gravity
      if (p.z === 0) {
        p.vx *= 0.6;
        p.vy *= 0.6;
      }
      alive.push(p);
    }
    this.particles = alive;
  }

  private updateFloatingTexts(dt: number) {
    const alive: FloatingText[] = [];
    for (const ft of this.floatingTexts) {
      ft.life -= dt;
      if (ft.life <= 0) continue;
      ft.y -= 12 * dt;
      alive.push(ft);
    }
    this.floatingTexts = alive;
  }

  public render(ctx: CanvasRenderingContext2D) {
    ctx.imageSmoothingEnabled = false;
    ctx.save();

    if (this.screenShake > 0.1) {
      const sx = Math.round((Math.random() - 0.5) * this.screenShake);
      const sy = Math.round((Math.random() - 0.5) * this.screenShake);
      ctx.translate(sx, sy);
    }

    // 1. Pre-baked forest floor
    if (this.groundCanvas) {
      ctx.drawImage(this.groundCanvas, 0, 0);
    }

    // 2. Items on ground (drawn under characters)
    for (const item of this.items) {
      drawDropItem(ctx, item, this.time);
    }

    // 3. Y-sorted 2.5D voxel entities (campfire, obstacles, player, zombies)
    const cx = this.width / 2;
    const cy = this.height / 2;

    type DrawEntry = { y: number; draw: () => void };
    const drawList: DrawEntry[] = [];

    drawList.push({
      y: cy,
      draw: () => drawCampfire(ctx, cx, cy, this.fireLevel, this.time),
    });

    for (const obs of this.obstacles) {
      drawList.push({
        y: obs.y,
        draw: () => drawObstacle(ctx, obs),
      });
    }

    if (this.status !== 'TITLE') {
      drawList.push({
        y: this.player.y,
        draw: () => drawPlayer(ctx, this.player, this.time),
      });
    }

    for (const z of this.zombies) {
      drawList.push({
        y: z.y,
        draw: () => drawZombie(ctx, z, this.time),
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const entry of drawList) {
      entry.draw();
    }

    // 4. Bullets & voxel particles
    for (const b of this.bullets) {
      drawBullet(ctx, b);
    }
    for (const p of this.particles) {
      drawParticle(ctx, p);
    }

    // 5. 7-tier Bayer-dithered pixel illumination & darkness mask
    this.lightRenderer.render(
      ctx,
      this.width,
      this.height,
      cx,
      cy,
      this.player.x,
      this.player.y,
      this.fireLevel,
      this.time,
      this.dawnFactor
    );

    // 6. Campfire 20-frame deposit progress bar + floating pixel world feedback (drawn above darkness)
    if (this.status === 'PLAYING') {
      drawCampfireFeedBar(
        ctx,
        cx,
        cy,
        this.feedFrames / FEED_FRAMES_PER_ITEM,
        this.carriedItems
      );
    }

    ctx.font = 'bold 7px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#090b10';
      ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
      ctx.globalAlpha = 1;
    }

    // 7. Custom pixel crosshair during active desktop play
    if (this.status === 'PLAYING' && !this.isTouchMode) {
      drawCrosshair(ctx, this.mouseX, this.mouseY, this.player.reloadTimer, this.player.reloadDuration);
    }

    ctx.restore();
  }
}
