const TITLE_MUSIC_SRC = './assets/aistudio/01_Title_Screen_OST_1f0b6fff.mp3';
const FOGUEIRA_STAGE1_MUSIC_SRC = './assets/audio/estagio_01_fogueira.mp3';
const FOGUEIRA_STAGE2_MUSIC_SRC = './assets/audio/estagio_02_fogueira.mp3';
const FOGUEIRA_STAGE3_MUSIC_SRC = './assets/aistudio/01_Fogueira_Estagio_3_OST_41127565.mp3';
const CEMITERIO_STAGE1_MUSIC_SRC = './assets/audio/estagio_01_cemiterio.mp3';
const CEMITERIO_STAGE2_MUSIC_SRC = './assets/audio/estagio_02_cemiterio.mp3';
const CEMITERIO_STAGE5_MUSIC_SRC = './assets/audio/estagio_05_cemiterio.mp3';
const CIDADE_STAGE2_MUSIC_SRC = './assets/audio/estagio_02_cidade.mp3';
const DLC1_FINALE_MUSIC_SRC = './assets/aistudio/BB_Sound_47a382a8.mp3';
const UI_CLICK_SFX_SRC = './assets/aistudio/01_click_do_mouse_dc0e2400.mp3';

/** Universal music gain cap so all OST tracks sit uniformly at 20% and never drown out SFX. */
const UNIVERSAL_MUSIC_GAIN = 0.2;

export type StageMusicTrack =
  | 'none'
  | 'fogueira_stage_1'
  | 'fogueira_stage_2'
  | 'fogueira_stage_3'
  | 'cemiterio_stage_1'
  | 'cemiterio_stage_2'
  | 'cemiterio_stage_5'
  | 'cidade_stage_2';

const STAGE_MUSIC_SRCS: Record<Exclude<StageMusicTrack, 'none'>, string> = {
  fogueira_stage_1: FOGUEIRA_STAGE1_MUSIC_SRC,
  fogueira_stage_2: FOGUEIRA_STAGE2_MUSIC_SRC,
  fogueira_stage_3: FOGUEIRA_STAGE3_MUSIC_SRC,
  cemiterio_stage_1: CEMITERIO_STAGE1_MUSIC_SRC,
  cemiterio_stage_2: CEMITERIO_STAGE2_MUSIC_SRC,
  cemiterio_stage_5: CEMITERIO_STAGE5_MUSIC_SRC,
  cidade_stage_2: CIDADE_STAGE2_MUSIC_SRC,
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxMasterGain: GainNode | null = null;
  public muted = false;
  public sfxVolume = 0.8;
  public musicVolume = 1;

  private titleAudio: HTMLAudioElement | null = null;
  private titleMusicWanted = false;
  private titleMusicUseBbSound = false;
  private stageAudios = new Map<Exclude<StageMusicTrack, 'none'>, HTMLAudioElement>();
  private stageMusicWanted: StageMusicTrack = 'none';
  private stageMusicPaused = false;
  private dlcFinaleAudio: HTMLAudioElement | null = null;
  private dlcFinaleMusicWanted = false;
  private dlcFinaleMusicPaused = false;
  private dlcFinaleFadeGain = 1;
  private dlcFinaleBuffer: AudioBuffer | null = null;
  private dlcFinaleLoading = false;
  private dlcFinaleSource: AudioBufferSourceNode | null = null;
  private dlcFinaleWebGain: GainNode | null = null;
  private dlcFinaleWebPlaying = false;
  private dlcFinaleWebStartedAtCtx = 0;
  private dlcFinaleWebStartOffset = 0;
  private dlcFinaleAudioPrimed = false;
  private uiClickBuffer: AudioBuffer | null = null;
  private uiClickLoading = false;
  private uiClickFallbackEl: HTMLAudioElement | null = null;
  private lastUiClickAtMs = 0;
  private tvRadioBuffer: AudioBuffer | null = null;
  private tvRadioLoading = false;
  private tvRadioSource: AudioBufferSourceNode | null = null;
  private tvRadioGain: GainNode | null = null;
  private tvRadioPlaying = false;

  private appSuspended = false;
  private cutsceneSilenced = false;
  private interactionBound = false;
  private boundHandler: (() => void) | null = null;
  private eventTap: ((method: string, args: unknown[]) => void) | null = null;
  private suppressTap = false;

  constructor() {
    if (typeof window !== 'undefined') {
      // Begin preloading title and finale music immediately at module startup before React mounts
      this.ensureTitleAudio();
      this.ensureDlcFinaleAudio();
      this.ensureUiClickFallback();
      this.bindAppLifecycle();
    }
  }

  private pauseTrack(el: HTMLAudioElement | null, resetPosition: boolean) {
    if (!el) return;
    try {
      if (!el.paused) {
        el.pause();
      }
      if (resetPosition) {
        el.currentTime = 0;
      }
    } catch {
      // ignore
    }
  }

  private bindAppLifecycle() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const suspendNow = (resetPosition = false) => {
      this.appSuspended = true;
      this.pauseTrack(this.titleAudio, resetPosition);
      this.pauseAllStageTracks(resetPosition);
      this.pauseTrack(this.dlcFinaleAudio, resetPosition);
      this.stopDlcFinaleWebAudio(resetPosition);
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    };

    const resumeNow = () => {
      if (document.visibilityState === 'hidden') return;
      this.appSuspended = false;
      if (
        this.ctx &&
        this.ctx.state === 'suspended' &&
        !this.muted &&
        (this.sfxVolume > 0.001 || (this.dlcFinaleMusicWanted && this.musicVolume > 0.001))
      ) {
        this.ctx.resume().catch(() => {});
      }
      if (this.dlcFinaleMusicWanted && !this.dlcFinaleMusicPaused && !this.muted && this.musicVolume > 0.001) {
        this.playDlcFinaleMusic();
      } else if (this.titleMusicWanted && !this.muted && this.musicVolume > 0.001) {
        this.tryPlayTrack(this.ensureTitleAudio());
      } else if (
        this.stageMusicWanted !== 'none' &&
        !this.stageMusicPaused &&
        !this.muted &&
        this.musicVolume > 0.001
      ) {
        this.tryPlayTrack(this.ensureStageAudio(this.stageMusicWanted));
      }
    };

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        suspendNow(false);
      } else {
        resumeNow();
      }
    });

    window.addEventListener('pagehide', () => suspendNow(true));
    window.addEventListener('beforeunload', () => suspendNow(true));
    window.addEventListener('unload', () => suspendNow(true));
    window.addEventListener('pageshow', () => resumeNow());
    window.addEventListener('focus', () => resumeNow());
    window.addEventListener('blur', () => {
      // On mobile WebViews / Tauri desktop, blur or freeze often precedes app exit/backgrounding
      if (document.visibilityState === 'hidden') {
        suspendNow(false);
      }
    });
  }

  public setAppSuspended(suspended: boolean) {
    this.appSuspended = suspended;
    if (suspended) {
      this.pauseTrack(this.titleAudio, true);
      this.pauseAllStageTracks(true);
      this.pauseTrack(this.dlcFinaleAudio, true);
      this.stopDlcFinaleWebAudio(true);
      this.stopDlcTvRadio();
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (
      this.ctx &&
      this.ctx.state === 'suspended' &&
      !this.muted &&
      (this.sfxVolume > 0.001 || (this.dlcFinaleMusicWanted && this.musicVolume > 0.001))
    ) {
      this.ctx.resume().catch(() => {});
    }
  }

  public setEventTap(tap: ((method: string, args: unknown[]) => void) | null) {
    this.eventTap = tap;
  }

  private emitTap(method: string, args: unknown[] = []) {
    if (!this.suppressTap && this.eventTap) {
      this.eventTap(method, args);
    }
  }

  public playRemoteEvent(method: string, args: unknown[] = []) {
    const fn = (this as unknown as Record<string, unknown>)[method];
    if (typeof fn !== 'function') return;
    this.suppressTap = true;
    try {
      (fn as (...a: unknown[]) => void).apply(this, args);
    } finally {
      this.suppressTap = false;
    }
  }

  private ensureContext(forMusic = false): AudioContext | null {
    const activeVol = forMusic ? this.musicVolume : this.sfxVolume;
    if (this.muted || this.cutsceneSilenced || activeVol <= 0.001 || this.appSuspended) return null;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.sfxMasterGain = this.ctx.createGain();
        this.sfxMasterGain.gain.value = this.sfxVolume;
        this.sfxMasterGain.connect(this.ctx.destination);
        this.preloadUiClickBuffer(this.ctx);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.sfxMasterGain && this.ctx) {
      this.sfxMasterGain.gain.setValueAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime);
    }
    if (this.ctx && !this.uiClickBuffer && !this.uiClickLoading) {
      this.preloadUiClickBuffer(this.ctx);
    }
    return this.ctx;
  }

  private ensureUiClickFallback(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.uiClickFallbackEl) {
      const el = new Audio(UI_CLICK_SFX_SRC);
      el.preload = 'auto';
      el.load();
      this.uiClickFallbackEl = el;
    }
    return this.uiClickFallbackEl;
  }

  private preloadUiClickBuffer(ctx: AudioContext) {
    if (this.uiClickLoading || this.uiClickBuffer || typeof fetch === 'undefined') return;
    this.uiClickLoading = true;
    fetch(UI_CLICK_SFX_SRC)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('HTTP error'))))
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.uiClickBuffer = decoded;
      })
      .catch(() => {
        // Fallback element remains available
      })
      .finally(() => {
        this.uiClickLoading = false;
      });
  }

  public playUiClick() {
    if (this.muted || this.sfxVolume <= 0.001 || this.appSuspended) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastUiClickAtMs < 40) return;
    this.lastUiClickAtMs = nowMs;

    const ctx = this.ensureContext();
    if (ctx && this.uiClickBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.uiClickBuffer;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.65, ctx.currentTime);
      src.connect(g);
      g.connect(this.getOutputNode(ctx));
      src.start(ctx.currentTime);
      return;
    }

    const fallback = this.ensureUiClickFallback();
    if (fallback) {
      try {
        fallback.muted = this.muted;
        fallback.volume = Math.max(0, Math.min(1, this.sfxVolume * 0.65));
        fallback.currentTime = 0;
        const p = fallback.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {
        // ignore
      }
    }
  }

  private getOutputNode(ctx: AudioContext): AudioNode {
    if (!this.sfxMasterGain) {
      this.sfxMasterGain = ctx.createGain();
      this.sfxMasterGain.gain.value = this.muted ? 0 : this.sfxVolume;
      this.sfxMasterGain.connect(ctx.destination);
    }
    return this.sfxMasterGain;
  }

  public setAudioConfig(opts: { muted: boolean; sfxVolume: number; musicVolume: number }) {
    this.muted = opts.muted;
    this.sfxVolume = Math.max(0, Math.min(1, opts.sfxVolume));
    this.musicVolume = Math.max(0, Math.min(1, opts.musicVolume));

    if (this.sfxMasterGain && this.ctx) {
      this.sfxMasterGain.gain.setValueAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime);
    }
    if (this.tvRadioGain && this.ctx) {
      this.tvRadioGain.gain.setValueAtTime(this.getEffectiveMusicVolume(), this.ctx.currentTime);
    }
    this.syncMusicVolumes();
    if (!this.muted && this.musicVolume > 0.001 && !this.appSuspended) {
      if (this.dlcFinaleMusicWanted && !this.dlcFinaleMusicPaused) {
        this.playDlcFinaleMusic();
      } else if (this.titleMusicWanted) {
        this.tryPlayTrack(this.ensureTitleAudio());
      } else if (this.stageMusicWanted !== 'none' && !this.stageMusicPaused) {
        this.tryPlayTrack(this.ensureStageAudio(this.stageMusicWanted));
      }
    }
  }

  private ensureTitleAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    const desiredSrc = this.titleMusicUseBbSound ? DLC1_FINALE_MUSIC_SRC : TITLE_MUSIC_SRC;
    if (!this.titleAudio) {
      const el = new Audio(desiredSrc);
      el.loop = true;
      el.preload = 'auto';
      el.addEventListener('canplay', () => {
        if (this.titleMusicWanted && el.paused && !this.appSuspended) {
          this.tryPlayTrack(el);
        }
      });
      el.load();
      this.titleAudio = el;
    }
    return this.titleAudio;
  }

  public setTitleMusicUseBbSound(useBbSound: boolean) {
    const next = Boolean(useBbSound);
    if (this.titleMusicUseBbSound === next) return;
    this.titleMusicUseBbSound = next;
    const desiredSrc = next ? DLC1_FINALE_MUSIC_SRC : TITLE_MUSIC_SRC;
    const el = this.ensureTitleAudio();
    if (!el) return;
    const wasWanted = this.titleMusicWanted;
    this.pauseTrack(el, true);
    el.src = desiredSrc;
    el.loop = true;
    el.load();
    if (
      wasWanted &&
      !this.dlcFinaleMusicWanted &&
      !this.appSuspended &&
      (typeof document === 'undefined' || document.visibilityState !== 'hidden')
    ) {
      this.tryPlayTrack(el);
    }
  }

  private getEffectiveMusicVolume(): number {
    if (this.muted) return 0;
    return Math.max(0, Math.min(1, this.musicVolume * UNIVERSAL_MUSIC_GAIN));
  }

  private pauseAllStageTracks(resetPosition: boolean, exceptTrack?: Exclude<StageMusicTrack, 'none'>) {
    for (const [track, el] of this.stageAudios.entries()) {
      if (exceptTrack && track === exceptTrack) continue;
      this.pauseTrack(el, resetPosition);
    }
  }

  private ensureStageAudio(track: Exclude<StageMusicTrack, 'none'>): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    let el = this.stageAudios.get(track);
    if (!el) {
      el = new Audio(STAGE_MUSIC_SRCS[track]);
      el.loop = true;
      el.preload = 'auto';
      el.volume = this.getEffectiveMusicVolume();
      el.muted = this.muted;
      el.addEventListener('canplay', () => {
        if (
          this.stageMusicWanted === track &&
          !this.stageMusicPaused &&
          el &&
          el.paused &&
          !this.appSuspended
        ) {
          this.tryPlayTrack(el);
        }
      });
      el.load();
      this.stageAudios.set(track, el);
    }
    return el;
  }

  private ensureDlcFinaleAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.dlcFinaleAudio) {
      const el = new Audio(DLC1_FINALE_MUSIC_SRC);
      el.loop = false;
      el.preload = 'auto';
      el.addEventListener('canplay', () => {
        if (
          this.dlcFinaleMusicWanted &&
          !this.dlcFinaleMusicPaused &&
          el.paused &&
          !this.dlcFinaleWebPlaying &&
          !this.appSuspended
        ) {
          this.playDlcFinaleMusic();
        }
      });
      el.load();
      this.dlcFinaleAudio = el;
    }
    return this.dlcFinaleAudio;
  }

  private preloadDlcFinaleBuffer(ctxOverride?: AudioContext | null) {
    if (this.dlcFinaleBuffer) return;
    if (this.tvRadioBuffer) {
      this.dlcFinaleBuffer = this.tvRadioBuffer;
      return;
    }
    const ctx = ctxOverride ?? this.ensureContext(true);
    if (!ctx || this.dlcFinaleLoading || typeof fetch === 'undefined') return;
    this.dlcFinaleLoading = true;
    fetch(DLC1_FINALE_MUSIC_SRC)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('HTTP error'))))
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.dlcFinaleBuffer = decoded;
        if (!this.tvRadioBuffer) {
          this.tvRadioBuffer = decoded;
        }
        if (
          this.dlcFinaleMusicWanted &&
          !this.dlcFinaleMusicPaused &&
          !this.appSuspended &&
          (!this.dlcFinaleAudio || this.dlcFinaleAudio.paused) &&
          !this.dlcFinaleWebPlaying
        ) {
          this.startDlcFinaleWebAudio(ctx, decoded);
        }
      })
      .catch(() => {
        // Ignore fetch/decode errors; HTMLAudioElement remains available
      })
      .finally(() => {
        this.dlcFinaleLoading = false;
      });
  }

  private stopDlcFinaleWebAudio(resetPosition: boolean) {
    if (this.dlcFinaleWebPlaying && this.ctx && !resetPosition) {
      const elapsed = Math.max(0, this.ctx.currentTime - this.dlcFinaleWebStartedAtCtx);
      this.dlcFinaleWebStartOffset += elapsed;
    } else if (resetPosition) {
      this.dlcFinaleWebStartOffset = 0;
    }
    this.dlcFinaleWebPlaying = false;
    if (this.dlcFinaleSource) {
      try {
        this.dlcFinaleSource.onended = null;
        this.dlcFinaleSource.stop();
        this.dlcFinaleSource.disconnect();
      } catch {
        // ignore
      }
      this.dlcFinaleSource = null;
    }
    if (this.dlcFinaleWebGain) {
      try {
        this.dlcFinaleWebGain.disconnect();
      } catch {
        // ignore
      }
      this.dlcFinaleWebGain = null;
    }
  }

  private startDlcFinaleWebAudio(ctx: AudioContext, buffer: AudioBuffer) {
    if (this.appSuspended || !this.dlcFinaleMusicWanted || this.dlcFinaleMusicPaused) return;
    if (this.dlcFinaleWebPlaying) return;
    this.pauseTrack(this.dlcFinaleAudio, false);

    const offset = Math.max(0, Math.min(Math.max(0, buffer.duration - 0.05), this.dlcFinaleWebStartOffset));
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = false;

    const gain = ctx.createGain();
    const vol = this.getEffectiveMusicVolume() * this.dlcFinaleFadeGain;
    gain.gain.setValueAtTime(vol, ctx.currentTime);

    src.connect(gain);
    gain.connect(ctx.destination);

    src.onended = () => {
      if (this.dlcFinaleSource === src) {
        this.dlcFinaleWebPlaying = false;
        this.dlcFinaleSource = null;
        this.dlcFinaleWebGain = null;
      }
    };

    src.start(ctx.currentTime, offset);
    this.dlcFinaleSource = src;
    this.dlcFinaleWebGain = gain;
    this.dlcFinaleWebStartedAtCtx = ctx.currentTime;
    this.dlcFinaleWebPlaying = true;
  }

  private primeDlcFinaleAudio() {
    if (this.dlcFinaleAudioPrimed || this.dlcFinaleMusicWanted) return;
    const el = this.ensureDlcFinaleAudio();
    if (!el) return;
    this.dlcFinaleAudioPrimed = true;
    try {
      el.muted = true;
      el.volume = 0;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (!this.dlcFinaleMusicWanted) {
            el.pause();
            try {
              if (el.readyState >= 1) el.currentTime = 0;
            } catch {}
          }
          el.muted = this.muted;
          this.syncMusicVolumes();
        }).catch(() => {
          this.dlcFinaleAudioPrimed = false;
          el.muted = this.muted;
          this.syncMusicVolumes();
        });
      }
    } catch {
      this.dlcFinaleAudioPrimed = false;
    }
  }

  private playDlcFinaleMusic() {
    if (this.appSuspended || !this.dlcFinaleMusicWanted || this.dlcFinaleMusicPaused) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (this.muted || this.musicVolume <= 0.001) return;

    const ctx = this.ensureContext(true);
    if (this.dlcFinaleWebPlaying) {
      this.syncMusicVolumes();
      return;
    }

    const el = this.ensureDlcFinaleAudio();
    if (el) {
      this.syncMusicVolumes();
      if (el.paused) {
        const playPromise = el.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              if (
                !this.dlcFinaleMusicWanted ||
                this.dlcFinaleMusicPaused ||
                this.appSuspended ||
                this.dlcFinaleWebPlaying ||
                (typeof document !== 'undefined' && document.visibilityState === 'hidden')
              ) {
                el.pause();
                return;
              }
              if (!el.paused) {
                this.dlcFinaleAudioPrimed = true;
                this.unbindGestureUnlock();
              }
            })
            .catch(() => {
              // Mobile autoplay block on HTMLAudioElement: play seamlessly via pre-unlocked Web Audio context
              if (ctx) {
                const buf = this.dlcFinaleBuffer ?? this.tvRadioBuffer;
                if (buf) {
                  this.dlcFinaleBuffer = buf;
                  this.startDlcFinaleWebAudio(ctx, buf);
                } else {
                  this.preloadDlcFinaleBuffer(ctx);
                }
              }
              this.bindGestureUnlock();
            });
        }
        return;
      }
      this.unbindGestureUnlock();
      return;
    }

    if (ctx) {
      const buf = this.dlcFinaleBuffer ?? this.tvRadioBuffer;
      if (buf) {
        this.dlcFinaleBuffer = buf;
        this.startDlcFinaleWebAudio(ctx, buf);
      } else {
        this.preloadDlcFinaleBuffer(ctx);
      }
    }
  }

  private syncMusicVolumes() {
    const vol = this.getEffectiveMusicVolume();
    if (this.titleAudio) {
      this.titleAudio.muted = this.muted;
      this.titleAudio.volume = vol;
    }
    for (const el of this.stageAudios.values()) {
      el.muted = this.muted;
      el.volume = vol;
    }
    const dlcVol = Math.max(0, Math.min(1, vol * this.dlcFinaleFadeGain));
    if (this.dlcFinaleAudio) {
      this.dlcFinaleAudio.muted = this.muted;
      this.dlcFinaleAudio.volume = dlcVol;
    }
    if (this.dlcFinaleWebGain && this.ctx) {
      this.dlcFinaleWebGain.gain.setValueAtTime(dlcVol, this.ctx.currentTime);
    }
    if (this.tvRadioGain && this.ctx) {
      this.tvRadioGain.gain.setValueAtTime(vol, this.ctx.currentTime);
    }
  }

  private unbindGestureUnlock() {
    if (!this.interactionBound || !this.boundHandler || typeof window === 'undefined') return;
    const events = ['pointerdown', 'touchstart', 'keydown', 'click', 'pointerup', 'mousedown', 'touchend'] as const;
    for (const ev of events) {
      window.removeEventListener(ev, this.boundHandler, true);
    }
    this.interactionBound = false;
    this.boundHandler = null;
  }

  private bindGestureUnlock() {
    if (this.interactionBound || typeof window === 'undefined') return;
    this.interactionBound = true;
    const tryStart = () => {
      if (this.appSuspended) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const ctx = this.ensureContext(true);
      if (ctx) {
        this.preloadDlcFinaleBuffer(ctx);
      }
      this.primeDlcFinaleAudio();
      if (this.dlcFinaleMusicWanted && !this.dlcFinaleMusicPaused) {
        this.playDlcFinaleMusic();
      } else if (this.titleMusicWanted) {
        this.tryPlayTrack(this.ensureTitleAudio());
      } else if (this.stageMusicWanted !== 'none' && !this.stageMusicPaused) {
        this.tryPlayTrack(this.ensureStageAudio(this.stageMusicWanted));
      }
    };
    this.boundHandler = tryStart;
    const events = ['pointerdown', 'touchstart', 'keydown', 'click', 'pointerup', 'mousedown', 'touchend'] as const;
    for (const ev of events) {
      window.addEventListener(ev, tryStart, { capture: true, passive: true });
    }
  }

  private tryPlayTrack(el: HTMLAudioElement | null) {
    if (this.appSuspended || !el) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    this.syncMusicVolumes();
    if (el.paused) {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            const activeStageEl =
              this.stageMusicWanted !== 'none' ? this.stageAudios.get(this.stageMusicWanted) : undefined;
            const stillWanted =
              (el === this.dlcFinaleAudio &&
                this.dlcFinaleMusicWanted &&
                !this.dlcFinaleMusicPaused) ||
              (el === this.titleAudio && this.titleMusicWanted) ||
              (activeStageEl === el && !this.stageMusicPaused);
            if (
              !stillWanted ||
              this.appSuspended ||
              (typeof document !== 'undefined' && document.visibilityState === 'hidden')
            ) {
              el.pause();
              return;
            }
            if (!el.paused) {
              this.unbindGestureUnlock();
            }
          })
          .catch(() => {
            this.bindGestureUnlock();
          });
      }
    } else {
      this.unbindGestureUnlock();
    }
  }

  public setTitleMusicActive(active: boolean) {
    if (active && this.dlcFinaleMusicWanted) {
      this.titleMusicWanted = false;
      this.pauseTrack(this.titleAudio, true);
      return;
    }
    this.titleMusicWanted = active;
    const el = this.ensureTitleAudio();
    if (!el) return;
    if (active) {
      this.pauseAllStageTracks(true);
      this.pauseTrack(this.dlcFinaleAudio, true);
      this.stopDlcTvRadio();
      if (!this.appSuspended && (typeof document === 'undefined' || document.visibilityState !== 'hidden')) {
        this.tryPlayTrack(el);
      }
    } else {
      this.pauseTrack(el, true);
    }
  }

  public setStageMusic(track: StageMusicTrack, paused = false) {
    this.stageMusicWanted = track;
    this.stageMusicPaused = paused;
    if (track === 'none') {
      this.pauseAllStageTracks(true);
      return;
    }
    this.pauseAllStageTracks(true, track);
    if (this.dlcFinaleMusicWanted) {
      this.pauseAllStageTracks(true);
      return;
    }
    const el = this.ensureStageAudio(track);
    if (!el) return;
    if (paused) {
      this.pauseTrack(el, false);
      return;
    }
    this.pauseTrack(this.titleAudio, true);
    this.pauseTrack(this.dlcFinaleAudio, true);
    if (!this.appSuspended && (typeof document === 'undefined' || document.visibilityState !== 'hidden')) {
      this.tryPlayTrack(el);
    }
  }

  public setDlcFinaleMusicActive(active: boolean, paused = false) {
    this.dlcFinaleMusicWanted = active;
    this.dlcFinaleMusicPaused = paused;
    if (!active) {
      this.dlcFinaleFadeGain = 1;
      this.pauseTrack(this.dlcFinaleAudio, true);
      this.stopDlcFinaleWebAudio(true);
      return;
    }
    this.titleMusicWanted = false;
    this.stageMusicWanted = 'none';
    this.pauseTrack(this.titleAudio, true);
    this.pauseAllStageTracks(true);
    this.ensureDlcFinaleAudio();
    if (paused) {
      this.pauseTrack(this.dlcFinaleAudio, false);
      this.stopDlcFinaleWebAudio(false);
      return;
    }
    this.dlcFinaleFadeGain = 1;
    if (!this.appSuspended && (typeof document === 'undefined' || document.visibilityState !== 'hidden')) {
      this.playDlcFinaleMusic();
    }
  }

  public startDlcFinaleMusic() {
    this.dlcFinaleMusicWanted = true;
    this.dlcFinaleMusicPaused = false;
    this.dlcFinaleFadeGain = 1;
    this.titleMusicWanted = false;
    this.stageMusicWanted = 'none';
    this.pauseTrack(this.titleAudio, true);
    this.pauseAllStageTracks(true);
    this.stopDlcFinaleWebAudio(true);
    const el = this.ensureDlcFinaleAudio();
    if (el) {
      try {
        if (el.readyState >= 1) {
          el.currentTime = 0;
        }
      } catch {
        // ignore
      }
    }
    this.syncMusicVolumes();
    if (!this.appSuspended && (typeof document === 'undefined' || document.visibilityState !== 'hidden')) {
      this.playDlcFinaleMusic();
    }
  }

  public setDlcFinaleMusicFade(fadeGain: number) {
    this.dlcFinaleFadeGain = Math.max(0, Math.min(1, fadeGain));
    this.syncMusicVolumes();
  }

  public getDlcFinalePlaybackTime(): number | null {
    if (!this.dlcFinaleMusicWanted || this.dlcFinaleMusicPaused) return null;
    if (this.dlcFinaleWebPlaying && this.ctx) {
      const t = this.dlcFinaleWebStartOffset + Math.max(0, this.ctx.currentTime - this.dlcFinaleWebStartedAtCtx);
      if (Number.isFinite(t) && t > 0.02) return t;
    }
    const el = this.dlcFinaleAudio;
    if (!el || el.paused || el.ended || el.readyState < 2) {
      return null;
    }
    const t = el.currentTime;
    if (!Number.isFinite(t) || t <= 0.02) return null;
    return t;
  }

  public unlock() {
    if (this.appSuspended) return;
    this.ensureContext();
    const musicCtx = this.ensureContext(true);
    if (musicCtx) {
      this.preloadDlcFinaleBuffer(musicCtx);
    }
    this.ensureDlcFinaleAudio();
    this.primeDlcFinaleAudio();
    if (this.dlcFinaleMusicWanted && !this.dlcFinaleMusicPaused) {
      this.playDlcFinaleMusic();
    } else if (this.titleMusicWanted) {
      this.tryPlayTrack(this.ensureTitleAudio());
    } else if (this.stageMusicWanted !== 'none' && !this.stageMusicPaused) {
      this.tryPlayTrack(this.ensureStageAudio(this.stageMusicWanted));
    }
  }

  public playShot() {
    this.emitTap('playShot');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.11);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2.2);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.11);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.11);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now);

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.08);
    oscGain.gain.setValueAtTime(0.2, now);
    oscGain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
    osc.connect(oscGain);
    oscGain.connect(out);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playReloadReady() {
    this.emitTap('playReloadReady');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.setValueAtTime(760, now + 0.03);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playWeaponSwap(weaponId?: string) {
    this.emitTap('playWeaponSwap', weaponId ? [weaponId] : []);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const triggerClickNoise = (
      startOffset: number,
      dur: number,
      freqStart: number,
      freqEnd: number,
      qVal: number,
      peakGain: number
    ) => {
      const t = now + startOffset;
      const len = Math.max(64, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freqStart, t);
      filter.frequency.exponentialRampToValueAtTime(Math.max(120, freqEnd), t + dur);
      filter.Q.setValueAtTime(qVal, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(peakGain, t);
      g.gain.exponentialRampToValueAtTime(0.002, t + dur);

      noise.connect(filter);
      filter.connect(g);
      g.connect(out);
      noise.start(t);
    };

    const isMeleeOrBow =
      weaponId === 'axe' ||
      weaponId === 'spear' ||
      weaponId === 'pan' ||
      weaponId === 'bow' ||
      weaponId === 'slingshot' ||
      weaponId === 'torch';

    if (isMeleeOrBow) {
      // Crisp, prominent holster draw / latch snap for melee or bow
      triggerClickNoise(0, 0.055, 1600, 720, 1.9, 0.42);
      triggerClickNoise(0.045, 0.045, 2300, 1150, 2.2, 0.34);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(300, now + 0.015);
      osc.frequency.exponentialRampToValueAtTime(590, now + 0.09);
      g.gain.setValueAtTime(0.26, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.002, now + 0.11);
      osc.connect(g);
      g.connect(out);
      osc.start(now + 0.015);
      osc.stop(now + 0.115);
      return;
    }

    // 1) Magazine insert / catch click ("clack")
    triggerClickNoise(0, 0.04, 2100, 1050, 2.2, 0.44);
    const magOsc = ctx.createOscillator();
    const magGain = ctx.createGain();
    magOsc.type = 'triangle';
    magOsc.frequency.setValueAtTime(260, now + 0.03);
    magOsc.frequency.exponentialRampToValueAtTime(120, now + 0.09);
    magGain.gain.setValueAtTime(0.36, now + 0.03);
    magGain.gain.exponentialRampToValueAtTime(0.003, now + 0.095);
    magOsc.connect(magGain);
    magGain.connect(out);
    magOsc.start(now + 0.03);
    magOsc.stop(now + 0.1);
    triggerClickNoise(0.042, 0.045, 1650, 860, 2.1, 0.48);

    // 2) Twin slide-rack / chambering snap ("chk-chk!")
    triggerClickNoise(0.105, 0.042, 2500, 3200, 2.6, 0.44);
    triggerClickNoise(0.155, 0.055, 2950, 1650, 2.4, 0.52);

    const boltOsc = ctx.createOscillator();
    const boltGain = ctx.createGain();
    boltOsc.type = 'square';
    boltOsc.frequency.setValueAtTime(740, now + 0.11);
    boltOsc.frequency.setValueAtTime(990, now + 0.16);
    boltGain.gain.setValueAtTime(0.14, now + 0.11);
    boltGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    boltOsc.connect(boltGain);
    boltGain.connect(out);
    boltOsc.start(now + 0.11);
    boltOsc.stop(now + 0.225);
  }

  public playZombieHit() {
    this.emitTap('playZombieHit');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.09);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.09);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playDarknessRattleHit() {
    this.emitTap('playDarknessRattleHit');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Zombie hit crunch
    const hitOsc = ctx.createOscillator();
    const hitGain = ctx.createGain();
    hitOsc.type = 'sawtooth';
    hitOsc.frequency.setValueAtTime(185, now);
    hitOsc.frequency.exponentialRampToValueAtTime(55, now + 0.11);
    hitGain.gain.setValueAtTime(0.14, now);
    hitGain.gain.exponentialRampToValueAtTime(0.004, now + 0.11);
    hitOsc.connect(hitGain);
    hitGain.connect(out);
    hitOsc.start(now);
    hitOsc.stop(now + 0.12);

    // Dice/bone rattle shake clicks
    const noiseLen = Math.max(1, Math.floor(ctx.sampleRate * 0.025));
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / noiseLen);
    }

    const clickOffsets = [0.0, 0.026, 0.052, 0.078, 0.104];
    const clickPitches = [920, 1180, 860, 1310, 980];
    clickOffsets.forEach((offset, idx) => {
      const t = now + offset;
      const tickOsc = ctx.createOscillator();
      const tickGain = ctx.createGain();
      tickOsc.type = 'triangle';
      tickOsc.frequency.setValueAtTime(clickPitches[idx], t);
      tickOsc.frequency.exponentialRampToValueAtTime(340, t + 0.022);
      tickGain.gain.setValueAtTime(0.09, t);
      tickGain.gain.exponentialRampToValueAtTime(0.002, t + 0.024);
      tickOsc.connect(tickGain);
      tickGain.connect(out);
      tickOsc.start(t);
      tickOsc.stop(t + 0.026);

      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650 + idx * 140, t);
      bp.Q.setValueAtTime(2.6, t);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.11, t);
      nGain.gain.exponentialRampToValueAtTime(0.002, t + 0.024);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      src.start(t);
      src.stop(t + 0.025);
    });
  }

  public playPickup(stepIndex: number) {
    this.emitTap('playPickup', [stepIndex]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const freqs = [392, 493.88, 587.33];
    const f = freqs[stepIndex % freqs.length];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.setValueAtTime(f * 1.25, now + 0.045);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.002, now + 0.12);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playFireLevelUp() {
    this.emitTap('playFireLevelUp');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const notes = [330, 440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.002, t + 0.15);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  public playFireDecay() {
    this.emitTap('playFireDecay');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.22);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playPlayerHurt() {
    this.emitTap('playPlayerHurt');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(65, now + 0.18);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.19);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playChop() {
    this.emitTap('playChop');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.08);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.09);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playEmberPulse() {
    this.emitTap('playEmberPulse');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.45);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.46);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.47);
  }

  public playRevive() {
    this.emitTap('playRevive');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const notes = [440, 554.37, 659.25];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.002, t + 0.2);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.21);
    });
  }

  public playDawn() {
    this.emitTap('playDawn');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.002, t + 0.42);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  public playSpitterSpit() {
    this.emitTap('playSpitterSpit');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.002, now + 0.15);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playAcidSplash() {
    this.emitTap('playAcidSplash');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(130, now + 0.12);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.002, now + 0.13);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playBowShoot() {
    this.emitTap('playBowShoot');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Soft bowstring twang + arrow whoosh (silent to zombies)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.12);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.002, now + 0.13);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playCrossbowShoot() {
    this.emitTap('playCrossbowShoot');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Crisp mechanical latch snap + heavy bolt launch
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.09);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.003, now + 0.1);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playBoltPin() {
    this.emitTap('playBoltPin');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.08);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.002, now + 0.09);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playShotgunShoot() {
    this.emitTap('playShotgunShoot');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Heavy wide buckshot blast
    const bufferSize = Math.floor(ctx.sampleRate * 0.22);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.22);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.008, now + 0.22);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now);

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    oscGain.gain.setValueAtTime(0.24, now);
    oscGain.gain.exponentialRampToValueAtTime(0.005, now + 0.16);
    osc.connect(oscGain);
    oscGain.connect(out);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playSpearThrust() {
    this.emitTap('playSpearThrust');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.11);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.004, now + 0.12);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playPanSwing() {
    this.emitTap('playPanSwing');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(270, now);
    osc.frequency.exponentialRampToValueAtTime(105, now + 0.11);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.004, now + 0.12);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playPanClang() {
    this.emitTap('playPanClang');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Metallic cast-iron ring ("BONK/CLANG!")
    const freqs = [540, 815, 1180];
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(freqs[i], now);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.86, now + 0.24);
      gain.gain.setValueAtTime(i === 0 ? 0.12 : 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.002, now + 0.25);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.26);
    }
  }

  public playSlingshotShoot() {
    this.emitTap('playSlingshotShoot');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Elastic rubber snap + light pebble launch (silent weapon)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(490, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(175, now + 0.1);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.003, now + 0.11);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playSlingshotRicochet() {
    this.emitTap('playSlingshotRicochet');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1420, now + 0.06);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.002, now + 0.07);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playNailgunShot() {
    this.emitTap('playNailgunShot');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Pneumatic nailgun pop + metallic clack
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(560, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.055);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.003, now + 0.06);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playFlaregunShoot() {
    this.emitTap('playFlaregunShoot');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Thumpy flare launch + whoosh
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.16);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.004, now + 0.18);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.19);

    const bufferSize = Math.floor(ctx.sampleRate * 0.16);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * 0.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.15, now);
    nGain.gain.exponentialRampToValueAtTime(0.004, now + 0.16);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    noise.start(now);
  }

  public playFlareSizzle() {
    this.emitTap('playFlareSizzle');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.22);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 0.8);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1800, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.003, now + 0.22);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now);
  }

  public playDynamiteThrow() {
    this.emitTap('playDynamiteThrow');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.09);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.003, now + 0.1);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playDynamiteExplode() {
    this.emitTap('playDynamiteExplode');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Deep concussive boom + debris crackle
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.34);
    oscGain.gain.setValueAtTime(0.36, now);
    oscGain.gain.exponentialRampToValueAtTime(0.004, now + 0.35);
    osc.connect(oscGain);
    oscGain.connect(out);
    osc.start(now);
    osc.stop(now + 0.36);

    const bufferSize = Math.floor(ctx.sampleRate * 0.36);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.3);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.36);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.38, now);
    gain.gain.exponentialRampToValueAtTime(0.006, now + 0.36);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now);
  }

  public playChainsawRev(cutting = false) {
    this.emitTap('playChainsawRev', [cutting]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    const baseFreq = cutting ? 135 : 98;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.linearRampToValueAtTime(baseFreq * 1.18, now + 0.06);
    osc.frequency.linearRampToValueAtTime(baseFreq * 0.92, now + 0.11);
    gain.gain.setValueAtTime(cutting ? 0.11 : 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.004, now + 0.12);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playChainsawOverheat() {
    this.emitTap('playChainsawOverheat');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.32);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.004, now + 0.33);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.34);

    const bufferSize = Math.floor(ctx.sampleRate * 0.35);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * 0.8;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1600, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.16, now);
    nGain.gain.exponentialRampToValueAtTime(0.004, now + 0.35);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    noise.start(now);
  }

  public playStatueShatter() {
    this.emitTap('playStatueShatter');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Low stone crack + crumbling debris noise
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.34);
    oscGain.gain.setValueAtTime(0.28, now);
    oscGain.gain.exponentialRampToValueAtTime(0.005, now + 0.36);
    osc.connect(oscGain);
    oscGain.connect(out);
    osc.start(now);
    osc.stop(now + 0.38);

    const bufferSize = Math.floor(ctx.sampleRate * 0.42);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920, now);
    filter.Q.setValueAtTime(1.2, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.26, now);
    nGain.gain.exponentialRampToValueAtTime(0.005, now + 0.42);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    noise.start(now);
  }

  public playSnowstormGust() {
    this.emitTap('playSnowstormGust');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.9);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.linearRampToValueAtTime(760, now + 0.45);
    filter.frequency.linearRampToValueAtTime(340, now + 0.9);
    filter.Q.setValueAtTime(2.6, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.14, now);
    nGain.gain.exponentialRampToValueAtTime(0.005, now + 0.9);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    noise.start(now);
  }

  public playCarHorn() {
    this.emitTap('playCarHorn');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Classic dual-tone muscle car horn + engine rumble
    [349.23, 440].forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.setValueAtTime(0.08, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.003, now + 0.24);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.25);
    });

    const eng = ctx.createOscillator();
    const engGain = ctx.createGain();
    eng.type = 'sawtooth';
    eng.frequency.setValueAtTime(68, now + 0.05);
    eng.frequency.exponentialRampToValueAtTime(128, now + 0.52);
    engGain.gain.setValueAtTime(0.11, now + 0.05);
    engGain.gain.exponentialRampToValueAtTime(0.004, now + 0.56);
    eng.connect(engGain);
    engGain.connect(out);
    eng.start(now + 0.05);
    eng.stop(now + 0.58);
  }

  public playStarMilestone(isFinalStar = false) {
    this.emitTap('playStarMilestone', [isFinalStar]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Rattle / shaker ("chocalho") rhythmic burst
    const shakeOffsets = [0, 0.065, 0.13, 0.195, 0.27];
    for (let s = 0; s < shakeOffsets.length; s++) {
      const t0 = now + shakeOffsets[s];
      const dur = 0.052;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.sin((i / len) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3400 + (s % 2) * 750, t0);
      filter.Q.setValueAtTime(2.8, t0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, t0);
      g.gain.exponentialRampToValueAtTime(0.005, t0 + dur);
      noise.connect(filter);
      filter.connect(g);
      g.connect(out);
      noise.start(t0);
    }

    // Crisp retro star chime notes
    const notes = isFinalStar
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [587.33, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const t = now + 0.08 + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.004, t + (isFinalStar && idx === notes.length - 1 ? 0.55 : 0.28));
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public playLockedRattle() {
    this.emitTap('playLockedRattle');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Padlock / wooden bar rattle bursts (distinct from UI click and bright star chime)
    const clacks = [
      { delay: 0.0, freq: 185, endFreq: 112, noiseFreq: 1450, vol: 0.19 },
      { delay: 0.06, freq: 162, endFreq: 98, noiseFreq: 1220, vol: 0.16 },
      { delay: 0.125, freq: 196, endFreq: 118, noiseFreq: 1580, vol: 0.17 },
      { delay: 0.195, freq: 144, endFreq: 86, noiseFreq: 1080, vol: 0.13 },
    ];

    for (const c of clacks) {
      const t0 = now + c.delay;

      // Dull metallic latch thud
      const osc = ctx.createOscillator();
      const oscFilter = ctx.createBiquadFilter();
      const oscGain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(c.freq, t0);
      osc.frequency.exponentialRampToValueAtTime(c.endFreq, t0 + 0.048);
      oscFilter.type = 'lowpass';
      oscFilter.frequency.setValueAtTime(640, t0);
      oscGain.gain.setValueAtTime(c.vol, t0);
      oscGain.gain.exponentialRampToValueAtTime(0.004, t0 + 0.055);
      osc.connect(oscFilter);
      oscFilter.connect(oscGain);
      oscGain.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.06);

      // Short metallic clink-rattle noise burst
      const dur = 0.04;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, 1.8);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(c.noiseFreq, t0);
      bp.Q.setValueAtTime(3.6, t0);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(c.vol * 0.9, t0);
      nGain.gain.exponentialRampToValueAtTime(0.004, t0 + dur);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      noise.start(t0);
    }
  }

  public playDlcRootSnare() {
    this.emitTap('playDlcRootSnare');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.24);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.004, now + 0.26);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playDlcDoorOpen() {
    this.emitTap('playDlcDoorOpen');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Heavy latch click + eerie creaking hinge sweep
    const latch = ctx.createOscillator();
    const latchGain = ctx.createGain();
    latch.type = 'square';
    latch.frequency.setValueAtTime(240, now);
    latch.frequency.exponentialRampToValueAtTime(120, now + 0.09);
    latchGain.gain.setValueAtTime(0.22, now);
    latchGain.gain.exponentialRampToValueAtTime(0.004, now + 0.1);
    latch.connect(latchGain);
    latchGain.connect(out);
    latch.start(now);
    latch.stop(now + 0.11);

    const creak = ctx.createOscillator();
    const creakGain = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now + 0.08);
    bp.Q.setValueAtTime(4.2, now + 0.08);
    creak.type = 'sawtooth';
    creak.frequency.setValueAtTime(175, now + 0.08);
    creak.frequency.linearRampToValueAtTime(235, now + 0.42);
    creak.frequency.linearRampToValueAtTime(145, now + 0.72);
    creakGain.gain.setValueAtTime(0.004, now + 0.08);
    creakGain.gain.linearRampToValueAtTime(0.16, now + 0.16);
    creakGain.gain.exponentialRampToValueAtTime(0.004, now + 0.78);
    creak.connect(bp);
    bp.connect(creakGain);
    creakGain.connect(out);
    creak.start(now + 0.08);
    creak.stop(now + 0.8);
  }

  public playDlcDoorSlam() {
    this.emitTap('playDlcDoorSlam');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(135, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.24);
    thudGain.gain.setValueAtTime(0.32, now);
    thudGain.gain.exponentialRampToValueAtTime(0.004, now + 0.28);
    thud.connect(thudGain);
    thudGain.connect(out);
    thud.start(now);
    thud.stop(now + 0.3);

    const dur = 0.16;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(780, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.24, now);
    nGain.gain.exponentialRampToValueAtTime(0.004, now + dur);
    noise.connect(lp);
    lp.connect(nGain);
    nGain.connect(out);
    noise.start(now);
  }

  public playDlcChannelTick(kind: 'light' | 'barrier') {
    this.emitTap('playDlcChannelTick', [kind]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'light' ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(kind === 'light' ? 520 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(kind === 'light' ? 680 : 110, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.002, now + 0.05);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playDlcChannelComplete(kind: 'light' | 'barrier') {
    this.emitTap('playDlcChannelComplete', [kind]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const notes = kind === 'light' ? [440, 587, 740] : [220, 293, 370];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'light' ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.14, t0);
      gain.gain.exponentialRampToValueAtTime(0.003, t0 + 0.14);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.15);
    });
  }

  public playDlcBarrierBreak() {
    this.emitTap('playDlcBarrierBreak');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sawtooth';
    thud.frequency.setValueAtTime(160, now);
    thud.frequency.exponentialRampToValueAtTime(38, now + 0.28);
    thudGain.gain.setValueAtTime(0.32, now);
    thudGain.gain.exponentialRampToValueAtTime(0.004, now + 0.3);
    thud.connect(thudGain);
    thudGain.connect(out);
    thud.start(now);
    thud.stop(now + 0.32);

    const dur = 0.26;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1350, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.004, now + dur);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(out);
    noise.start(now);
  }

  public playDlcBlackout() {
    this.emitTap('playDlcBlackout');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.45);
    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.004, now + 0.48);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playDlcHammerNail() {
    this.emitTap('playDlcHammerNail');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Metallic nail ping
    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(1480, now);
    ping.frequency.exponentialRampToValueAtTime(760, now + 0.055);
    pingGain.gain.setValueAtTime(0.16, now);
    pingGain.gain.exponentialRampToValueAtTime(0.003, now + 0.065);
    ping.connect(pingGain);
    pingGain.connect(out);
    ping.start(now);
    ping.stop(now + 0.07);

    // Wood board knock
    const knock = ctx.createOscillator();
    const knockGain = ctx.createGain();
    knock.type = 'sine';
    knock.frequency.setValueAtTime(195, now);
    knock.frequency.exponentialRampToValueAtTime(68, now + 0.075);
    knockGain.gain.setValueAtTime(0.24, now);
    knockGain.gain.exponentialRampToValueAtTime(0.003, now + 0.085);
    knock.connect(knockGain);
    knockGain.connect(out);
    knock.start(now);
    knock.stop(now + 0.09);
  }

  public stopDlcTvRadio() {
    this.tvRadioPlaying = false;
    if (this.tvRadioSource) {
      try {
        this.tvRadioSource.stop();
        this.tvRadioSource.disconnect();
      } catch {
        // ignore
      }
      this.tvRadioSource = null;
    }
    if (this.tvRadioGain) {
      try {
        this.tvRadioGain.disconnect();
      } catch {
        // ignore
      }
      this.tvRadioGain = null;
    }
  }

  public isDlcTvRadioPlaying(): boolean {
    return this.tvRadioPlaying;
  }

  private startDecodedTvRadio(ctx: AudioContext, buffer: AudioBuffer) {
    this.stopDlcTvRadio();
    if (this.appSuspended || this.muted) return;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    // Vintage CRT/radio acoustic EQ chain (band-limited midrange + slight cabinet resonance)
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(520, ctx.currentTime);
    hp.Q.setValueAtTime(0.85, ctx.currentTime);

    const peak = ctx.createBiquadFilter();
    peak.type = 'peaking';
    peak.frequency.setValueAtTime(1180, ctx.currentTime);
    peak.Q.setValueAtTime(1.4, ctx.currentTime);
    peak.gain.setValueAtTime(4.2, ctx.currentTime);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2250, ctx.currentTime);
    lp.Q.setValueAtTime(0.9, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.getEffectiveMusicVolume(), ctx.currentTime);

    src.connect(hp);
    hp.connect(peak);
    peak.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);

    src.onended = () => {
      if (this.tvRadioSource === src) {
        this.tvRadioPlaying = false;
        this.tvRadioSource = null;
        this.tvRadioGain = null;
      }
    };

    src.start(ctx.currentTime);
    this.tvRadioSource = src;
    this.tvRadioGain = gain;
    this.tvRadioPlaying = true;
  }

  public playDlcTvRadio() {
    this.emitTap('playDlcTvRadio');
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.tvRadioPlaying) return;

    // Small mechanical TV switch / static click
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const click = ctx.createOscillator();
    const clickGain = ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(620, now);
    click.frequency.exponentialRampToValueAtTime(190, now + 0.04);
    clickGain.gain.setValueAtTime(0.14, now);
    clickGain.gain.exponentialRampToValueAtTime(0.003, now + 0.045);
    click.connect(clickGain);
    clickGain.connect(out);
    click.start(now);
    click.stop(now + 0.05);

    if (this.tvRadioBuffer) {
      this.startDecodedTvRadio(ctx, this.tvRadioBuffer);
      return;
    }
    if (this.tvRadioLoading || typeof fetch === 'undefined') return;
    this.tvRadioLoading = true;
    fetch(DLC1_FINALE_MUSIC_SRC)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('HTTP error'))))
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.tvRadioBuffer = decoded;
        if (!this.appSuspended && !this.tvRadioPlaying) {
          this.startDecodedTvRadio(ctx, decoded);
        }
      })
      .catch(() => {
        // ignore audio fetch error
      })
      .finally(() => {
        this.tvRadioLoading = false;
      });
  }

  public playHeadlightSwitch(on: boolean) {
    this.emitTap('playHeadlightSwitch', [on]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 520 : 340, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 860 : 190, now + 0.05);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.002, now + 0.06);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playImpalaEngineDrive() {
    this.emitTap('playImpalaEngineDrive');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(58, now);
    osc.frequency.linearRampToValueAtTime(92, now + 0.45);
    osc.frequency.linearRampToValueAtTime(74, now + 1.0);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, now);
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.002, now + 1.05);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 1.08);
  }

  public playDlc3BreathGasp(urgent = false) {
    this.emitTap('playDlc3BreathGasp', [urgent]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const dur = urgent ? 0.16 : 0.24;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufSize) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(urgent ? 1350 : 950, now);
    filter.Q.setValueAtTime(urgent ? 4.2 : 2.6, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(urgent ? 0.16 : 0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.002, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);

    if (urgent) {
      const thump = ctx.createOscillator();
      const tGain = ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(72, now);
      thump.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      tGain.gain.setValueAtTime(0.18, now);
      tGain.gain.exponentialRampToValueAtTime(0.002, now + 0.12);
      thump.connect(tGain);
      tGain.connect(out);
      thump.start(now);
      thump.stop(now + 0.13);
    }
  }

  public playDlc3InhalerPuff() {
    this.emitTap('playDlc3InhalerPuff');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    // Pressurized hiss
    const dur = 0.14;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2100, now);
    const hGain = ctx.createGain();
    hGain.gain.setValueAtTime(0.22, now);
    hGain.gain.exponentialRampToValueAtTime(0.002, now + dur);
    src.connect(hp);
    hp.connect(hGain);
    hGain.connect(out);
    src.start(now);

    // Relief chime
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(540, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.22);
    g.gain.setValueAtTime(0.14, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.002, now + 0.24);
    osc.connect(g);
    g.connect(out);
    osc.start(now + 0.04);
    osc.stop(now + 0.25);
  }

  public playDlc3CarAlarm() {
    this.emitTap('playDlc3CarAlarm');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    for (let k = 0; k < 2; k++) {
      const t = now + k * 0.19;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(k === 0 ? 780 : 620, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.002, t + 0.14);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.15);
    }
  }

  public playDlc3CarIgnite() {
    this.emitTap('playDlc3CarIgnite');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.36);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.002, now + 0.38);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playDlc3FlashlightClick(on: boolean) {
    this.emitTap('playDlc3FlashlightClick', [on]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 1280 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 1820 : 280, now + 0.035);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.002, now + 0.045);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playDlc3LanternDrop() {
    this.emitTap('playDlc3LanternDrop');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    [0, 0.14].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 320 : 410, now + offset);
      osc.frequency.exponentialRampToValueAtTime(110, now + offset + 0.09);
      gain.gain.setValueAtTime(idx === 0 ? 0.22 : 0.12, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.002, now + offset + 0.1);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + 0.11);
    });
  }

  public silenceAllForCutscene(active: boolean) {
    this.cutsceneSilenced = active;
    if (active) {
      this.pauseTrack(this.titleAudio, false);
      this.pauseAllStageTracks(false);
      this.pauseTrack(this.dlcFinaleAudio, false);
      this.stopDlcFinaleWebAudio(false);
      this.stopDlcTvRadio();
      if (this.sfxMasterGain && this.ctx) {
        this.sfxMasterGain.gain.setValueAtTime(0, this.ctx.currentTime);
      }
    } else {
      if (this.sfxMasterGain && this.ctx) {
        this.sfxMasterGain.gain.setValueAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime);
      }
      this.syncMusicVolumes();
    }
  }
}

export const soundEngine = new SoundEngine();
