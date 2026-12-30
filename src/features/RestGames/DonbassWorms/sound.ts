const AUDIO_BASE_PATH = '/games/donbass-worms/audio/';

export type WormsSoundKey =
  | 'explosion1'
  | 'explosion2'
  | 'explosion3'
  | 'rocketRelease'
  | 'rocketPowerup'
  | 'weaponHoming'
  | 'throwRelease'
  | 'grenadeImpact'
  | 'bananaImpact'
  | 'holyGrenade'
  | 'holyGrenadeImpact'
  | 'shotgunFire'
  | 'shotgunReload'
  | 'uziFire'
  | 'batRelease'
  | 'batImpact'
  | 'firePunch'
  | 'fuse'
  | 'mineArm'
  | 'mineTick'
  | 'mineImpact'
  | 'sheepBaa'
  | 'airstrike'
  | 'petrol'
  | 'ninjaRopeFire'
  | 'ninjaRopeImpact'
  | 'jetpackStart'
  | 'jetpackLoop'
  | 'blowtorch'
  | 'drill'
  | 'teleport'
  | 'girderImpact'
  | 'splash'
  | 'wormImpact'
  | 'wormLanding'
  | 'wormSpring'
  | 'wormPop'
  | 'walkCompress'
  | 'walkExpand'
  | 'collect'
  | 'crateImpact'
  | 'startRound'
  | 'suddenDeath'
  | 'timerTick'
  | 'warningBeep'
  | 'cursorSelect'
  | 'keyclick'
  | 'crowdCheer';

const SOUND_FILE_BY_KEY: Record<WormsSoundKey, string> = {
  explosion1: 'explosion1.wav',
  explosion2: 'explosion2.wav',
  explosion3: 'explosion3.wav',
  rocketRelease: 'rocket_release.wav',
  rocketPowerup: 'rocket_powerup.wav',
  weaponHoming: 'weapon_homing.wav',
  throwRelease: 'throw_release.wav',
  grenadeImpact: 'grenade_impact.wav',
  bananaImpact: 'banana_impact.wav',
  holyGrenade: 'holy_grenade.wav',
  holyGrenadeImpact: 'holy_grenade_impact.wav',
  shotgunFire: 'shotgun_fire.wav',
  shotgunReload: 'shotgun_reload.wav',
  uziFire: 'uzi_fire.wav',
  batRelease: 'bat_release.wav',
  batImpact: 'bat_impact.wav',
  firePunch: 'fire_punch.wav',
  fuse: 'fuse.wav',
  mineArm: 'mine_arm.wav',
  mineTick: 'mine_tick.wav',
  mineImpact: 'mine_impact.wav',
  sheepBaa: 'sheep_baa.wav',
  airstrike: 'airstrike.wav',
  petrol: 'petrol.wav',
  ninjaRopeFire: 'ninja_rope_fire.wav',
  ninjaRopeImpact: 'ninja_rope_impact.wav',
  jetpackStart: 'jetpack_start.wav',
  jetpackLoop: 'jetpack_loop.wav',
  blowtorch: 'blowtorch.wav',
  drill: 'drill.wav',
  teleport: 'teleport.wav',
  girderImpact: 'girder_impact.wav',
  splash: 'splash.wav',
  wormImpact: 'worm_impact.wav',
  wormLanding: 'worm_landing.wav',
  wormSpring: 'worm_spring.wav',
  wormPop: 'worm_pop.wav',
  walkCompress: 'walk_compress.wav',
  walkExpand: 'walk_expand.wav',
  collect: 'collect.wav',
  crateImpact: 'crate_impact.wav',
  startRound: 'start_round.wav',
  suddenDeath: 'sudden_death.wav',
  timerTick: 'timer_tick.wav',
  warningBeep: 'warning_beep.wav',
  cursorSelect: 'cursor_select.wav',
  keyclick: 'keyclick.wav',
  crowdCheer: 'crowd_cheer.wav',
};

export class DonbassWormsAudio {
  private ctx: AudioContext | null = null;
  private readonly buffers = new Map<WormsSoundKey, AudioBuffer>();
  private readonly loadingKeys = new Set<WormsSoundKey>();
  private readonly lastPlayedMs = new Map<WormsSoundKey, number>();
  private readonly pendingPlaybackGainByKey = new Map<WormsSoundKey, number>();
  private readonly activeBufferSources = new Set<AudioBufferSourceNode>();
  private volume = 0.65;
  private isMuted = false;
  private isDisposed = false;

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (muted) {
      this.stopActiveSources();
    }
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  getMuted(): boolean {
    return this.isMuted;
  }

  unlock(): void {
    if (typeof window === 'undefined') {
      return;
    }
    this.isDisposed = false;
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtor =
        window.AudioContext
        || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        this.ctx = new AudioCtor();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
  }

  dispose(): void {
    this.isDisposed = true;
    this.pendingPlaybackGainByKey.clear();
    this.stopActiveSources();
    if (this.ctx) {
      const contextToClose = this.ctx;
      this.ctx = null;
      if (contextToClose.state !== 'closed') {
        void contextToClose.close().catch(() => undefined);
      }
    }
  }

  preloadCore(): void {
    const coreKeys: WormsSoundKey[] = [
      'explosion1',
      'explosion2',
      'rocketRelease',
      'throwRelease',
      'grenadeImpact',
      'shotgunFire',
      'uziFire',
      'splash',
      'wormSpring',
      'wormImpact',
      'startRound',
      'cursorSelect',
      'collect',
    ];
    for (const key of coreKeys) {
      this.ensureLoaded(key);
    }
  }

  play(key: WormsSoundKey, gainScale = 1, minIntervalMs = 45): void {
    if (this.isMuted || this.volume <= 0.001 || typeof window === 'undefined') {
      return;
    }
    const now = performance.now();
    const prev = this.lastPlayedMs.get(key) ?? 0;
    if (now - prev < minIntervalMs) {
      return;
    }
    this.lastPlayedMs.set(key, now);
    this.unlock();

    if (!this.ctx) {
      return;
    }
    const buffer = this.buffers.get(key);
    if (!buffer) {
      this.pendingPlaybackGainByKey.set(key, gainScale);
      this.ensureLoaded(key);
      return;
    }

    this.startDecodedSoundBuffer(buffer, gainScale);
  }

  playExplosion(blastRadius: number): void {
    if (blastRadius >= 64) {
      this.play('explosion2', 1.05, 60);
    } else if (blastRadius >= 36) {
      this.play('explosion1', 0.95, 50);
    } else {
      this.play('explosion3', 0.85, 40);
    }
  }

  private startDecodedSoundBuffer(buffer: AudioBuffer, gainScale: number): void {
    if (!this.ctx || this.isDisposed || this.isMuted || this.volume <= 0.001) {
      return;
    }
    try {
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      const gainNode = this.ctx.createGain();
      gainNode.gain.value = Math.min(1.2, this.volume * gainScale);
      source.connect(gainNode);
      gainNode.connect(this.ctx.destination);
      this.activeBufferSources.add(source);
      source.onended = () => {
        this.activeBufferSources.delete(source);
      };
      source.start();
    } catch {
      return;
    }
  }

  private stopActiveSources(): void {
    for (const source of this.activeBufferSources) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        continue;
      }
    }
    this.activeBufferSources.clear();
  }

  private ensureLoaded(key: WormsSoundKey): void {
    if (this.buffers.has(key) || this.loadingKeys.has(key) || typeof XMLHttpRequest === 'undefined') {
      return;
    }
    this.loadingKeys.add(key);
    const xhr = new XMLHttpRequest();
    xhr.open('GET', `${AUDIO_BASE_PATH}${SOUND_FILE_BY_KEY[key]}`, true);
    xhr.responseType = 'arraybuffer';
    xhr.onload = () => {
      if (!this.ctx || xhr.status < 200 || xhr.status >= 300 || !xhr.response) {
        this.loadingKeys.delete(key);
        this.pendingPlaybackGainByKey.delete(key);
        return;
      }
      void this.ctx
        .decodeAudioData((xhr.response as ArrayBuffer).slice(0))
        .then((decoded) => {
          this.buffers.set(key, decoded);
          const pendingGainScale = this.pendingPlaybackGainByKey.get(key);
          if (pendingGainScale !== undefined) {
            this.pendingPlaybackGainByKey.delete(key);
            this.startDecodedSoundBuffer(decoded, pendingGainScale);
          }
        })
        .catch(() => {
          this.pendingPlaybackGainByKey.delete(key);
        })
        .finally(() => {
          this.loadingKeys.delete(key);
        });
    };
    xhr.onerror = () => {
      this.loadingKeys.delete(key);
      this.pendingPlaybackGainByKey.delete(key);
    };
    xhr.send();
  }
}
