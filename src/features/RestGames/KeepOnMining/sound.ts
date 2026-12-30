const AUDIO_BASE_PATH = '/games/keep-on-mining/audio/';

export type SoundEffectKey =
  | 'pickaxeHit'
  | 'rockHit1'
  | 'rockHit2'
  | 'rockBreak'
  | 'stoneBreak'
  | 'chestHit'
  | 'coins'
  | 'beam'
  | 'dynamite'
  | 'levelUp'
  | 'crafting'
  | 'craftingDone'
  | 'equip'
  | 'click'
  | 'uiClick'
  | 'cantAfford'
  | 'hover'
  | 'cardHover'
  | 'talentPop'
  | 'upgradeAppear'
  | 'startMining'
  | 'outOfTime'
  | 'artifactFound'
  | 'pop'
  | 'woosh'
  | 'merge';

const SFX_FILES: Record<SoundEffectKey, string> = {
  pickaxeHit: 'pickaxehit_1.mp3',
  rockHit1: 'pickaxe_rock_b1.mp3',
  rockHit2: 'pickaxe_rock_b6.mp3',
  rockBreak: 'rockbreak_1.mp3',
  stoneBreak: 'builder_game_stone_break_small_1.mp3',
  chestHit: 'sfx_hit_wood_1.mp3',
  coins: 'builder_game_coins_pile_small_3.mp3',
  beam: 'beam1.mp3',
  dynamite: 'sfx_bomb_explosion_small_1.mp3',
  levelUp: 'levelup.mp3',
  crafting: 'crafting.mp3',
  craftingDone: 'craftingdone.mp3',
  equip: 'equip1.mp3',
  click: 'click_1.mp3',
  uiClick: 'uiclick.mp3',
  cantAfford: 'pop_1.mp3',
  hover: 'hover.mp3',
  cardHover: 'cardhover2.mp3',
  talentPop: 'talentpop1.mp3',
  upgradeAppear: 'upgradeappear_1.mp3',
  startMining: 'transition1.mp3',
  outOfTime: 'transition2.mp3',
  artifactFound: 'fx54.mp3',
  pop: 'popsound_2.mp3',
  woosh: 'woosh1.mp3',
  merge: 'merge.mp3',
};

const MUSIC_TRACKS = ['3_am_west_end.mp3', 'space_music_161094.mp3'];

export class KeepOnMiningAudio {
  private ctx: AudioContext | null = null;
  private readonly buffers = new Map<SoundEffectKey, AudioBuffer>();
  private readonly pendingLoads = new Set<SoundEffectKey>();
  private readonly activeRequests = new Set<XMLHttpRequest>();
  private readonly lastPlayedAt = new Map<SoundEffectKey, number>();
  private musicElement: HTMLAudioElement | null = null;
  private currentTrackIndex = 0;
  private sfxVolume = 0.65;
  private musicVolume = 0.35;
  private isMuted = false;
  private musicStarted = false;
  private hasPendingCorePreload = false;
  private wasMusicPausedByVisibility = false;
  private readonly syncDocumentVisibility: () => void;

  constructor() {
    this.syncDocumentVisibility = () => {
      if (typeof document === 'undefined') {
        return;
      }
      if (document.hidden) {
        if (this.musicElement && !this.musicElement.paused) {
          this.wasMusicPausedByVisibility = true;
          this.musicElement.pause();
        }
        if (this.ctx && this.ctx.state === 'running') {
          void this.ctx.suspend().catch(() => undefined);
        }
        return;
      }
      if (this.ctx && this.ctx.state === 'suspended' && !this.isMuted) {
        void this.ctx.resume().catch(() => undefined);
      }
      if (
        this.wasMusicPausedByVisibility &&
        this.musicElement &&
        this.musicStarted &&
        !this.isMuted &&
        this.musicVolume > 0.001
      ) {
        this.wasMusicPausedByVisibility = false;
        void this.musicElement.play().catch(() => undefined);
      } else {
        this.wasMusicPausedByVisibility = false;
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.syncDocumentVisibility);
    }
  }

  configure(sfxVolume: number, musicVolume: number, isMuted: boolean): void {
    this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    this.musicVolume = Math.max(0, Math.min(1, musicVolume));
    this.isMuted = isMuted;
    if (this.musicElement) {
      this.musicElement.volume = this.isMuted ? 0 : this.musicVolume;
      if (this.isMuted || this.musicVolume <= 0.001) {
        this.wasMusicPausedByVisibility = false;
        this.musicElement.pause();
      } else if (typeof document !== 'undefined' && document.hidden) {
        this.wasMusicPausedByVisibility = true;
      } else if (this.musicStarted && this.musicElement.paused) {
        void this.musicElement.play().catch(() => undefined);
      }
    }
  }

  unlock(): void {
    if (typeof window === 'undefined') {
      return;
    }
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        this.ctx = new AudioCtor();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    if (this.ctx && this.hasPendingCorePreload) {
      this.preloadCoreSfx();
    }
    this.startMusicIfAllowed();
  }

  private startMusicIfAllowed(): void {
    if (typeof window === 'undefined' || this.musicStarted) {
      return;
    }
    this.musicStarted = true;
    const audio = new Audio(`${AUDIO_BASE_PATH}${MUSIC_TRACKS[this.currentTrackIndex]}`);
    audio.preload = 'none';
    audio.volume = this.isMuted ? 0 : this.musicVolume;
    audio.addEventListener('ended', () => {
      this.currentTrackIndex = (this.currentTrackIndex + 1) % MUSIC_TRACKS.length;
      audio.src = `${AUDIO_BASE_PATH}${MUSIC_TRACKS[this.currentTrackIndex]}`;
      if (!this.isMuted && this.musicVolume > 0.001) {
        if (typeof document !== 'undefined' && document.hidden) {
          this.wasMusicPausedByVisibility = true;
        } else {
          void audio.play().catch(() => undefined);
        }
      }
    });
    this.musicElement = audio;
    if (!this.isMuted && this.musicVolume > 0.001) {
      if (typeof document !== 'undefined' && document.hidden) {
        this.wasMusicPausedByVisibility = true;
      } else {
        void audio.play().catch(() => undefined);
      }
    }
  }

  private loadBuffer(key: SoundEffectKey): void {
    if (!this.ctx || this.buffers.has(key) || this.pendingLoads.has(key)) {
      return;
    }
    this.pendingLoads.add(key);
    const xhr = new XMLHttpRequest();
    this.activeRequests.add(xhr);
    const cleanupRequest = () => {
      this.activeRequests.delete(xhr);
    };
    xhr.open('GET', `${AUDIO_BASE_PATH}${SFX_FILES[key]}`, true);
    xhr.responseType = 'arraybuffer';
    xhr.onload = () => {
      cleanupRequest();
      if (!this.ctx || xhr.status < 200 || xhr.status >= 300 || !xhr.response) {
        this.pendingLoads.delete(key);
        return;
      }
      const activeCtx = this.ctx;
      void activeCtx
        .decodeAudioData(xhr.response as ArrayBuffer)
        .then((decoded) => {
          if (this.ctx === activeCtx) {
            this.buffers.set(key, decoded);
          }
        })
        .catch(() => undefined)
        .finally(() => {
          this.pendingLoads.delete(key);
        });
    };
    xhr.onerror = () => {
      cleanupRequest();
      this.pendingLoads.delete(key);
    };
    xhr.onabort = () => {
      cleanupRequest();
      this.pendingLoads.delete(key);
    };
    xhr.send();
  }

  preloadCoreSfx(): void {
    if (!this.ctx) {
      this.hasPendingCorePreload = true;
      return;
    }
    this.hasPendingCorePreload = false;
    const core: SoundEffectKey[] = [
      'pickaxeHit',
      'rockHit1',
      'rockHit2',
      'rockBreak',
      'stoneBreak',
      'chestHit',
      'coins',
      'beam',
      'dynamite',
      'click',
      'uiClick',
      'cantAfford',
      'levelUp',
      'equip',
      'talentPop',
      'startMining',
      'outOfTime',
      'artifactFound',
      'crafting',
      'craftingDone',
      'pop',
    ];
    for (const key of core) {
      this.loadBuffer(key);
    }
  }

  play(key: SoundEffectKey, options?: { minGapMs?: number; pitchSpread?: number; volume?: number }): void {
    if (this.isMuted || this.sfxVolume <= 0.001) {
      return;
    }
    if (!this.ctx) {
      this.unlock();
    }
    if (!this.ctx) {
      return;
    }
    const now = performance.now();
    const minGap = options?.minGapMs ?? 45;
    const prev = this.lastPlayedAt.get(key) ?? 0;
    if (now - prev < minGap) {
      return;
    }
    const buffer = this.buffers.get(key);
    if (!buffer) {
      this.loadBuffer(key);
      return;
    }
    this.lastPlayedAt.set(key, now);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const spread = options?.pitchSpread ?? 0.06;
    if (spread > 0) {
      source.playbackRate.value = 1 + (Math.random() * 2 - 1) * spread;
    }
    const gain = this.ctx.createGain();
    gain.gain.value = this.sfxVolume * (options?.volume ?? 1);
    source.connect(gain);
    gain.connect(this.ctx.destination);
    source.start(0);
  }

  dispose(): void {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.syncDocumentVisibility);
    }
    this.wasMusicPausedByVisibility = false;
    this.hasPendingCorePreload = false;
    const requestsToAbort = Array.from(this.activeRequests);
    this.activeRequests.clear();
    for (const xhr of requestsToAbort) {
      xhr.abort();
    }
    if (this.musicElement) {
      this.musicElement.pause();
      this.musicElement.src = '';
      this.musicElement = null;
    }
    if (this.ctx) {
      const contextToClose = this.ctx;
      this.ctx = null;
      void contextToClose.close().catch(() => undefined);
    }
    this.buffers.clear();
    this.pendingLoads.clear();
  }
}
