import { soundEngine } from './audio';
import { getDefaultSettings, PLAYER_COLORS } from './settings';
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
  GameSettings,
  GameStatus,
  HudSnapshot,
  Obstacle,
  Particle,
  Player,
  Zombie,
} from './types';

const FIRE_DECAY_INTERVAL = 18.0; // Extended time between campfire levels
const MAX_FIRE_LEVEL = 6; // Maximum campfire light level
const LOG_SPAWN_INTERVAL = 17.5; // Scarcer natural firewood spawns
const MAX_GROUND_LOGS = 3;
const FEED_FRAMES_PER_ITEM = 20; // 20 frames colliding with campfire per item

function createSeededRng(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export class GameEngine {
  public width = 480;
  public height = 270;

  private settings: GameSettings;
  private status: GameStatus = 'TITLE';
  private players: Player[] = [];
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
  private roundDurationSeconds = 540;
  private dawnFactor = 0;
  private fireLevel = MAX_FIRE_LEVEL; // 1..6
  private fireDecayTimer = FIRE_DECAY_INTERVAL;
  private itemProgress = 0; // 0..2 deposited into fire -> at 3, +1 fireLevel
  private itemsCollected = 0;
  private kills = 0;
  private mapSeed = Math.floor(Math.random() * 1000000) + 1;

  private spawnTimer = 1.6;
  private logSpawnTimer = 10.0;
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

  constructor(
    width: number,
    height: number,
    initialSettings: GameSettings,
    onHudUpdate: (hud: HudSnapshot) => void
  ) {
    this.width = width;
    this.height = height;
    this.settings = initialSettings;
    this.roundDurationSeconds = Math.max(60, initialSettings.durationMinutes * 60);
    this.onHudUpdate = onHudUpdate;
    this.players = this.createInitialPlayers();
    this.buildArena();
    this.pushHud(true);
  }

  public applySettings(next: GameSettings) {
    this.settings = next;
    // Update live colors & duration if on Title/Paused
    if (this.status === 'TITLE') {
      this.roundDurationSeconds = Math.max(60, next.durationMinutes * 60);
      this.players = this.createInitialPlayers();
    } else {
      // Update colors on active players
      this.players.forEach((p, idx) => {
        const cfg = next.players[idx];
        if (cfg) p.colorId = cfg.colorId;
      });
    }
    this.pushHud(true);
  }

  private createInitialPlayers(): Player[] {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const count = this.settings.playerCount;

    const offsets: Array<{ dx: number; dy: number }> =
      count === 1
        ? [{ dx: 0, dy: 26 }]
        : count === 2
          ? [
              { dx: -24, dy: 22 },
              { dx: 24, dy: 22 },
            ]
          : [
              { dx: -24, dy: 22 },
              { dx: 24, dy: 22 },
              { dx: -24, dy: -22 },
              { dx: 24, dy: -22 },
            ];

    const list: Player[] = [];
    for (let i = 0; i < count; i++) {
      const cfg = this.settings.players[i] ?? getDefaultSettings().players[i];
      const off = offsets[i] ?? { dx: 0, dy: 26 };
      list.push({
        id: i + 1,
        colorId: cfg.colorId,
        x: cx + off.dx,
        y: cy + off.dy,
        vx: 0,
        vy: 0,
        hp: 5,
        maxHp: 5,
        alive: true,
        aimAngle: -Math.PI / 2,
        lastMoveAngle: -Math.PI / 2,
        reloadTimer: 0,
        reloadDuration: 1.0,
        invulnTimer: 0,
        walkPhase: 0,
        recoilOffset: 0,
        carriedItems: 0,
        feedFrames: 0,
      });
    }
    return list;
  }

  public resize(width: number, height: number) {
    if (width === this.width && height === this.height) return;
    const prevW = this.width;
    const prevH = this.height;
    this.width = width;
    this.height = height;

    for (const p of this.players) {
      const dx = p.x - prevW / 2;
      const dy = p.y - prevH / 2;
      p.x = Math.max(24, Math.min(width - 24, width / 2 + dx));
      p.y = Math.max(24, Math.min(height - 24, height / 2 + dy));
    }

    this.buildArena();
  }

  private buildArena() {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const rng = createSeededRng(this.mapSeed);
    const obs: Obstacle[] = [];

    // Perimeter pine tree framing (leaving corner & edge entry gaps for zombies)
    const borderMargin = 14;
    const stepX = 36;
    const stepY = 36;

    for (let x = 32; x < this.width - 32; x += stepX) {
      if (Math.abs(x - cx) > 34) {
        obs.push({
          x: x + Math.round((rng() - 0.5) * 6),
          y: borderMargin + Math.round((rng() - 0.5) * 3),
          radius: 9,
          kind: 'pine',
          variant: Math.floor(rng() * 100),
        });
        obs.push({
          x: x + Math.round((rng() - 0.5) * 6),
          y: this.height - borderMargin + 4 + Math.round((rng() - 0.5) * 3),
          radius: 9,
          kind: 'pine',
          variant: Math.floor(rng() * 100),
        });
      }
    }

    for (let y = 46; y < this.height - 46; y += stepY) {
      if (Math.abs(y - cy) > 32) {
        obs.push({
          x: borderMargin + Math.round((rng() - 0.5) * 3),
          y: y + Math.round((rng() - 0.5) * 5),
          radius: 9,
          kind: 'pine',
          variant: Math.floor(rng() * 100),
        });
        obs.push({
          x: this.width - borderMargin + Math.round((rng() - 0.5) * 3),
          y: y + Math.round((rng() - 0.5) * 5),
          radius: 9,
          kind: 'pine',
          variant: Math.floor(rng() * 100),
        });
      }
    }

    // Procedural interior placement using the same obstacles (pines, rocks, stumps)
    const interiorSpecs: Array<{ kind: Obstacle['kind']; r: number }> = [
      { kind: 'pine', r: 8 },
      { kind: 'pine', r: 8 },
      { kind: 'pine', r: 8 },
      { kind: 'pine', r: 8 },
      { kind: 'rock', r: 7 },
      { kind: 'rock', r: 7 },
      { kind: 'stump', r: 5 },
      { kind: 'stump', r: 5 },
    ];

    const edgePad = 38;

    interiorSpecs.forEach((spec, idx) => {
      for (let attempt = 0; attempt < 40; attempt++) {
        const px = edgePad + rng() * Math.max(20, this.width - edgePad * 2);
        const py = edgePad + rng() * Math.max(20, this.height - edgePad * 2);

        // Keep central campfire clearing & player spawn ring open
        if (Math.hypot(px - cx, py - cy) < 52 + spec.r) continue;

        const tooClose = obs.some((other) => {
          const minGap = other.radius + spec.r + 26;
          return Math.hypot(px - other.x, py - other.y) < minGap;
        });
        if (tooClose) continue;

        obs.push({
          x: Math.round(px),
          y: Math.round(py),
          radius: spec.r,
          kind: spec.kind,
          variant: idx + Math.floor(rng() * 10),
        });
        break;
      }
    });

    this.obstacles = obs;
    this.groundCanvas = buildGroundCanvas(this.width, this.height, this.obstacles, this.mapSeed);
  }

  public startNewGame() {
    soundEngine.unlock();
    this.mapSeed = Math.floor(Math.random() * 1000000) + 1;
    this.buildArena();
    this.roundDurationSeconds = Math.max(60, this.settings.durationMinutes * 60);
    this.status = 'PLAYING';
    this.players = this.createInitialPlayers();
    this.zombies = [];
    this.bullets = [];
    this.items = [];
    this.particles = [];
    this.floatingTexts = [];
    this.roundElapsed = 0;
    this.dawnFactor = 0;
    this.fireLevel = MAX_FIRE_LEVEL;
    this.fireDecayTimer = FIRE_DECAY_INTERVAL;
    this.itemProgress = 0;
    this.itemsCollected = 0;
    this.kills = 0;
    this.spawnTimer = 1.4;
    this.logSpawnTimer = 11.0;
    this.screenShake = 0;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;

    // Seed 1 initial scarce firewood log near the outer clearing
    this.spawnRandomLog();
    this.pushHud(true);
  }

  public returnToTitle() {
    this.status = 'TITLE';
    this.zombies = [];
    this.bullets = [];
    this.items = [];
    this.floatingTexts = [];
    this.dawnFactor = 0;
    this.fireLevel = MAX_FIRE_LEVEL;
    this.players = this.createInitialPlayers();
    this.clearInputs();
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
      if (code === 'Escape') {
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
    const progress = Math.max(0, Math.min(1, this.roundElapsed / this.roundDurationSeconds));
    const totalMinutes = Math.floor((progress * 360) / 10) * 10;
    const hourOffset = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;

    if (hourOffset === 0) {
      return `12:${mins.toString().padStart(2, '0')} PM`;
    }
    const hour = hourOffset;
    return `${hour.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')} AM`;
  }

  private pushHud(force = false) {
    if (!force && this.time - this.lastHudPush < 0.08) return;
    this.lastHudPush = this.time;
    this.onHudUpdate({
      status: this.status,
      players: this.players.map((p) => ({
        id: p.id,
        colorId: p.colorId,
        hp: p.hp,
        maxHp: p.maxHp,
        alive: p.alive,
        carriedItems: p.carriedItems,
      })),
      fireLevel: this.fireLevel,
      itemProgress: this.itemProgress,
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
    if (this.roundElapsed >= this.roundDurationSeconds) {
      this.roundElapsed = this.roundDurationSeconds;
      this.completeRound();
      return;
    }

    // 2. Campfire decay (6 down to 1)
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

    // 3. Players movement, aiming, shooting & campfire deposit
    this.updatePlayers(clampedDt);
    this.updateCampfireFeed(clampedDt);

    // 4. Bullets
    this.updateBullets(clampedDt);

    // 5. Zombie wave spawner & AI
    this.updateSpawner(clampedDt);
    this.updateZombies(clampedDt);

    // 6. Ground firewood spawner & item pickup
    this.updateItems(clampedDt);

    // 7. Particles & floating feedback
    this.updateParticles(clampedDt);
    this.updateFloatingTexts(clampedDt);

    this.pushHud(false);
  }

  private completeRound() {
    this.status = 'ROUND_CLEAR';
    soundEngine.playDawn();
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

  private findNearestZombie(px: number, py: number): Zombie | null {
    let best: Zombie | null = null;
    let bestD2 = Infinity;
    for (const z of this.zombies) {
      if (z.hp <= 0) continue;
      const dx = z.x - px;
      const dy = z.y - py;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = z;
      }
    }
    return best;
  }

  private updatePlayers(dt: number) {
    const isCoop = this.settings.playerCount > 1;
    const speed = 88;
    const margin = 18;

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (!p.alive) continue;

      const cfg = this.settings.players[i];
      if (!cfg) continue;

      let ix = i === 0 ? this.virtualMoveX : 0;
      let iy = i === 0 ? this.virtualMoveY : 0;

      if (this.keys.has(cfg.keys.up)) iy -= 1;
      if (this.keys.has(cfg.keys.down)) iy += 1;
      if (this.keys.has(cfg.keys.left)) ix -= 1;
      if (this.keys.has(cfg.keys.right)) ix += 1;

      // In 1P solo mode, allow Arrow keys as fallback if P1 uses default WASD
      if (!isCoop && i === 0) {
        if (this.keys.has('ArrowUp')) iy -= 1;
        if (this.keys.has('ArrowDown')) iy += 1;
        if (this.keys.has('ArrowLeft')) ix -= 1;
        if (this.keys.has('ArrowRight')) ix += 1;
      }

      const inputMag = Math.hypot(ix, iy);
      if (inputMag > 1) {
        ix /= inputMag;
        iy /= inputMag;
      }

      p.vx = ix * speed;
      p.vy = iy * speed;

      if (Math.abs(ix) > 0.05 || Math.abs(iy) > 0.05) {
        p.walkPhase += dt * 14;
        p.lastMoveAngle = Math.atan2(iy, ix);
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      p.x = Math.max(margin, Math.min(this.width - margin, p.x));
      p.y = Math.max(margin + 4, Math.min(this.height - margin, p.y));

      this.resolveSolidCollisions(p, 5);

      // Aiming: mouse mode (1P only or explicitly set) vs nearest target
      const useMouseAim = this.settings.aimMode === 'mouse' && i === 0 && !isCoop;
      if (useMouseAim) {
        p.aimAngle = Math.atan2(this.mouseY - (p.y - 7), this.mouseX - p.x);
      } else {
        const nearest = this.findNearestZombie(p.x, p.y - 6);
        if (nearest) {
          p.aimAngle = Math.atan2(nearest.y - 6 - (p.y - 7), nearest.x - p.x);
        } else {
          p.aimAngle = p.lastMoveAngle;
        }
      }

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

      // Shooting: mapped shoot key OR mouse button for P1 in solo/touch mode
      const wantShoot =
        this.keys.has(cfg.keys.shoot) ||
        (i === 0 && this.mouseDown && (!isCoop || this.isTouchMode));

      if (wantShoot && p.reloadTimer <= 0) {
        this.fireWeapon(p);
      }
    }
  }

  private fireWeapon(p: Player) {
    soundEngine.unlock();
    soundEngine.playShot();

    p.reloadTimer = p.reloadDuration;
    p.recoilOffset = 3.2;
    this.screenShake = Math.max(this.screenShake, 2.0);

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

    const progress = Math.max(0, Math.min(1, this.roundElapsed / this.roundDurationSeconds));
    const playerCount = this.settings.playerCount;
    const coopScale = 1 + (playerCount - 1) * 0.42;

    const baseInterval = (3.4 - progress * 2.15) / coopScale;
    this.spawnTimer = Math.max(0.55, baseInterval + (Math.random() - 0.5) * 0.28);

    const maxZombies = 14 + (playerCount - 1) * 6;
    const count =
      this.zombies.length < maxZombies && progress > 0.45 && Math.random() < progress * 0.3 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      this.spawnZombieFromCorner(progress);
    }
  }

  private spawnZombieFromCorner(nightProgress: number) {
    const cornerRoll = Math.random();
    const pad = 10;
    let sx = 0;
    let sy = 0;

    if (cornerRoll < 0.7) {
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

  private findNearestLivingPlayer(zx: number, zy: number): Player | null {
    let best: Player | null = null;
    let bestD2 = Infinity;
    for (const p of this.players) {
      if (!p.alive) continue;
      const dx = p.x - zx;
      const dy = p.y - zy;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = p;
      }
    }
    return best;
  }

  private updateZombies(dt: number) {
    const survivors: Zombie[] = [];

    for (const z of this.zombies) {
      if (z.hitFlash > 0) {
        z.hitFlash = Math.max(0, z.hitFlash - dt);
      }

      if (z.hp <= 0 && z.hitFlash <= 0) {
        this.handleZombieDeath(z);
        continue;
      }

      const target = this.findNearestLivingPlayer(z.x, z.y);
      if (target) {
        const dx = target.x - z.x;
        const dy = target.y - z.y;
        const dist = Math.hypot(dx, dy) || 1;
        z.vx = (dx / dist) * z.speed;
        z.vy = (dy / dist) * z.speed;
      } else {
        z.vx = 0;
        z.vy = 0;
      }

      z.walkPhase += dt * 7.5;
      z.x += (z.vx + z.knockX) * dt;
      z.y += (z.vy + z.knockY) * dt;

      z.knockX *= Math.pow(0.01, dt);
      z.knockY *= Math.pow(0.01, dt);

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

      // Attack any living player on contact
      for (const p of this.players) {
        if (!p.alive || p.invulnTimer > 0 || z.hp <= 0) continue;
        const pdx = p.x - z.x;
        const pdy = p.y - z.y;
        if (pdx * pdx + pdy * pdy < 10.5 * 10.5) {
          this.damagePlayer(p, z);
          break;
        }
      }

      survivors.push(z);
    }

    this.zombies = survivors;
  }

  private handleZombieDeath(z: Zombie) {
    this.kills += 1;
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

    // Scarcer zombie remains drop (38% chance) that can be burned in the campfire
    if (Math.random() < 0.38) {
      this.items.push({
        id: this.nextEntityId++,
        x: Math.max(22, Math.min(this.width - 22, z.x)),
        y: Math.max(24, Math.min(this.height - 22, z.y)),
        kind: 'drop',
        bobPhase: Math.random() * Math.PI * 2,
        life: 22,
      });
    }
  }

  private damagePlayer(p: Player, attacker: Zombie) {
    p.hp = Math.max(0, p.hp - 1);
    p.invulnTimer = 1.1;
    this.screenShake = 4.5;
    soundEngine.playPlayerHurt();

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
      p.alive = false;
      p.feedFrames = 0;
      const anyAlive = this.players.some((pl) => pl.alive);
      if (!anyAlive) {
        this.status = 'GAME_OVER';
        this.keys.clear();
        this.mouseDown = false;
      } else if (this.settings.playerCount > 1) {
        const theme = PLAYER_COLORS[p.colorId];
        this.spawnFloatingText(p.x, p.y - 16, `J${p.id} CAIU`, theme?.uiHex ?? '#ff6b6b');
      }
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

    const remaining: DropItem[] = [];

    for (const item of this.items) {
      item.life -= dt;
      if (item.life <= 0) continue;

      let collector: Player | null = null;
      for (const p of this.players) {
        if (!p.alive) continue;
        const dx = p.x - item.x;
        const dy = p.y - item.y;
        if (dx * dx + dy * dy <= 14 * 14) {
          collector = p;
          break;
        }
      }

      if (collector) {
        this.collectItem(collector, item);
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

  private collectItem(p: Player, item: DropItem) {
    this.itemsCollected += 1;
    p.carriedItems += 1;
    soundEngine.playPickup(p.carriedItems - 1);

    const isRemains = item.kind === 'drop';
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        x: item.x,
        y: item.y - 2,
        z: 2,
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 30,
        vz: 24 + Math.random() * 20,
        color: isRemains ? '#96cc78' : '#ffd269',
        size: 1,
        life: 0.35,
        maxLife: 0.35,
        kind: 'spark',
      });
    }

    this.spawnFloatingText(
      item.x,
      item.y - 10,
      isRemains ? `+1 RESTO` : `+1 LENHA`,
      isRemains ? '#a8d48a' : '#f2d08a'
    );
    this.pushHud(true);
  }

  private updateCampfireFeed(dt: number) {
    const cx = this.width / 2;
    const cy = this.height / 2;

    for (const p of this.players) {
      if (!p.alive || p.carriedItems <= 0) {
        p.feedFrames = 0;
        continue;
      }

      const dx = p.x - cx;
      const dy = p.y - cy;
      const isCollidingCampfire = dx * dx + dy * dy <= 21.5 * 21.5;

      if (!isCollidingCampfire) {
        p.feedFrames = 0;
        continue;
      }

      p.feedFrames += dt * 60;
      while (p.feedFrames >= FEED_FRAMES_PER_ITEM && p.carriedItems > 0) {
        p.feedFrames -= FEED_FRAMES_PER_ITEM;
        p.carriedItems -= 1;
        this.depositOneItemToFire();
      }

      if (p.carriedItems <= 0) {
        p.feedFrames = 0;
      }
    }
  }

  private depositOneItemToFire() {
    this.itemProgress += 1;
    const cx = this.width / 2;
    const cy = this.height / 2;

    if (this.itemProgress >= 3) {
      this.itemProgress = 0;
      const prevLevel = this.fireLevel;
      this.fireLevel = Math.min(MAX_FIRE_LEVEL, this.fireLevel + 1);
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
      p.vz -= 65 * dt;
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

    // 2. Items on ground
    for (const item of this.items) {
      drawDropItem(ctx, item, this.time);
    }

    // 3. Y-sorted 2.5D voxel entities
    const cx = this.width / 2;
    const cy = this.height / 2;
    const isCoop = this.settings.playerCount > 1;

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
      for (const p of this.players) {
        drawList.push({
          y: p.y,
          draw: () => drawPlayer(ctx, p, this.time, isCoop),
        });
      }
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

    // 5. 6-tier Bayer-dithered pixel illumination & darkness mask
    const lightPlayers = this.players
      .filter((p) => p.alive)
      .map((p) => ({ x: p.x, y: p.y }));

    this.lightRenderer.render(
      ctx,
      this.width,
      this.height,
      cx,
      cy,
      lightPlayers,
      this.fireLevel,
      this.time,
      this.dawnFactor
    );

    // 6. Campfire 20-frame deposit progress bar + floating pixel world feedback
    if (this.status === 'PLAYING') {
      let activeFeedProgress = 0;
      let activeCarried = 0;
      for (const p of this.players) {
        if (p.alive && p.carriedItems > 0 && p.feedFrames > activeFeedProgress * FEED_FRAMES_PER_ITEM) {
          activeFeedProgress = p.feedFrames / FEED_FRAMES_PER_ITEM;
          activeCarried = p.carriedItems;
        }
      }
      drawCampfireFeedBar(ctx, cx, cy, activeFeedProgress, activeCarried);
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

    // 7. Custom pixel crosshair only when mouse aiming is active in 1P desktop play
    if (
      this.status === 'PLAYING' &&
      !this.isTouchMode &&
      this.settings.aimMode === 'mouse' &&
      this.settings.playerCount === 1
    ) {
      const p1 = this.players[0];
      if (p1 && p1.alive) {
        drawCrosshair(ctx, this.mouseX, this.mouseY, p1.reloadTimer, p1.reloadDuration);
      }
    }

    ctx.restore();
  }
}
