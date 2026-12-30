export type RedconSoundKind =
  | 'cannon_light'
  | 'cannon_heavy'
  | 'mortar'
  | 'missile'
  | 'emp'
  | 'laser'
  | 'explosion_small'
  | 'explosion_heavy'
  | 'shield_hit'
  | 'intercept'
  | 'alarm'
  | 'boarding'
  | 'repair_done'
  | 'ui_click'
  | 'victory'
  | 'defeat';

export type RedconSoundController = {
  play: (kind: RedconSoundKind, volume?: number, pan?: number) => void;
  setMuted: (muted: boolean) => void;
  isMuted: () => boolean;
  setVolume: (volume: number) => void;
  getVolume: () => number;
  unlock: () => void;
  dispose: () => void;
};

type AudioContextConstructor = new () => AudioContext;

type WindowWithWebkitAudioContext = Window & {
  webkitAudioContext?: AudioContextConstructor;
};

const DEFAULT_MASTER_VOLUME = 0.7;
const NOISE_BUFFER_DURATION_SECONDS = 2;
const MIN_RETRIGGER_INTERVAL_SECONDS = 0.025;

function clampUnitVolume(volume: number): number {
  if (!Number.isFinite(volume)) {
    return DEFAULT_MASTER_VOLUME;
  }
  return Math.max(0, Math.min(1, volume));
}

function resolveAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  if (typeof window.AudioContext === 'function') {
    return window.AudioContext;
  }
  const webkitConstructor = (window as WindowWithWebkitAudioContext).webkitAudioContext;
  return typeof webkitConstructor === 'function' ? webkitConstructor : null;
}

export class RedconSoundEngine implements RedconSoundController {
  private audioContext: AudioContext | null = null;
  private masterGainNode: GainNode | null = null;
  private compressorNode: DynamicsCompressorNode | null = null;
  private sharedNoiseBuffer: AudioBuffer | null = null;
  private lastPlayedAtByKind: Partial<Record<RedconSoundKind, number>> = {};
  private masterVolume = DEFAULT_MASTER_VOLUME;
  private muted = false;
  private disposed = false;

  public unlock(): void {
    if (this.disposed) {
      return;
    }
    const context = this.ensureAudioGraph();
    if (!context) {
      return;
    }
    if (context.state === 'suspended') {
      void context.resume().catch(() => undefined);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMasterGain();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(volume: number): void {
    this.masterVolume = clampUnitVolume(volume);
    this.syncMasterGain();
  }

  public getVolume(): number {
    return this.masterVolume;
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.lastPlayedAtByKind = {};
    this.sharedNoiseBuffer = null;
    this.masterGainNode = null;
    this.compressorNode = null;
    if (this.audioContext) {
      const contextToClose = this.audioContext;
      this.audioContext = null;
      if (contextToClose.state !== 'closed') {
        void contextToClose.close().catch(() => undefined);
      }
    }
  }

  public play(kind: RedconSoundKind, volume = 1, pan = 0): void {
    if (this.disposed || this.muted || this.masterVolume <= 0) {
      return;
    }
    const spatialVolume = Number.isFinite(volume) ? Math.max(0, Math.min(1.5, volume)) : 1;
    if (spatialVolume <= 0) {
      return;
    }
    const spatialPan = Number.isFinite(pan) ? Math.max(-1, Math.min(1, pan)) : 0;

    const context = this.ensureAudioGraph();
    if (!context || !this.masterGainNode) {
      return;
    }
    if (context.state === 'suspended') {
      void context.resume().catch(() => undefined);
    }
    const now = context.currentTime;
    const previousTime = this.lastPlayedAtByKind[kind];
    if (previousTime !== undefined && now - previousTime < MIN_RETRIGGER_INTERVAL_SECONDS) {
      return;
    }
    this.lastPlayedAtByKind[kind] = now;

    const destinationNode = this.createSpatialDestination(
      context,
      this.masterGainNode,
      now,
      spatialVolume,
      spatialPan
    );

    switch (kind) {
      case 'cannon_light':
        this.synthesizeLightCannon(context, destinationNode, now);
        break;
      case 'cannon_heavy':
        this.synthesizeHeavyCannon(context, destinationNode, now);
        break;
      case 'mortar':
        this.synthesizeMortar(context, destinationNode, now);
        break;
      case 'missile':
        this.synthesizeMissile(context, destinationNode, now);
        break;
      case 'emp':
        this.synthesizeEmp(context, destinationNode, now);
        break;
      case 'laser':
        this.synthesizeLaser(context, destinationNode, now);
        break;
      case 'explosion_small':
        this.synthesizeSmallExplosion(context, destinationNode, now);
        break;
      case 'explosion_heavy':
        this.synthesizeHeavyExplosion(context, destinationNode, now);
        break;
      case 'shield_hit':
        this.synthesizeShieldHit(context, destinationNode, now);
        break;
      case 'intercept':
        this.synthesizeIntercept(context, destinationNode, now);
        break;
      case 'alarm':
        this.synthesizeAlarm(context, destinationNode, now);
        break;
      case 'boarding':
        this.synthesizeBoarding(context, destinationNode, now);
        break;
      case 'repair_done':
        this.synthesizeRepairDone(context, destinationNode, now);
        break;
      case 'ui_click':
        this.synthesizeUiClick(context, destinationNode, now);
        break;
      case 'victory':
        this.synthesizeVictory(context, destinationNode, now);
        break;
      case 'defeat':
        this.synthesizeDefeat(context, destinationNode, now);
        break;
    }
  }

  private createSpatialDestination(
    context: AudioContext,
    masterDestination: AudioNode,
    now: number,
    spatialVolume: number,
    spatialPan: number
  ): AudioNode {
    const canStereoPan =
      Math.abs(spatialPan) > 0.01 && typeof context.createStereoPanner === 'function';
    const needsEventGain = Math.abs(spatialVolume - 1) > 0.01;
    if (!canStereoPan && !needsEventGain) {
      return masterDestination;
    }

    let currentDestination: AudioNode = masterDestination;
    if (canStereoPan) {
      const stereoPanner = context.createStereoPanner();
      stereoPanner.pan.setValueAtTime(spatialPan, now);
      stereoPanner.connect(currentDestination);
      currentDestination = stereoPanner;
    }
    if (needsEventGain) {
      const eventGain = context.createGain();
      eventGain.gain.setValueAtTime(spatialVolume, now);
      eventGain.connect(currentDestination);
      currentDestination = eventGain;
    }
    return currentDestination;
  }

  private ensureAudioGraph(): AudioContext | null {
    if (this.audioContext) {
      return this.audioContext;
    }
    const ContextCtor = resolveAudioContextConstructor();
    if (!ContextCtor) {
      return null;
    }
    try {
      const context = new ContextCtor();
      const masterGain = context.createGain();
      const compressor = context.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, context.currentTime);
      compressor.knee.setValueAtTime(18, context.currentTime);
      compressor.ratio.setValueAtTime(6, context.currentTime);
      compressor.attack.setValueAtTime(0.003, context.currentTime);
      compressor.release.setValueAtTime(0.18, context.currentTime);

      masterGain.gain.setValueAtTime(this.muted ? 0 : this.masterVolume, context.currentTime);
      masterGain.connect(compressor);
      compressor.connect(context.destination);

      this.audioContext = context;
      this.masterGainNode = masterGain;
      this.compressorNode = compressor;
      return context;
    } catch {
      return null;
    }
  }

  private syncMasterGain(): void {
    if (!this.audioContext || !this.masterGainNode) {
      return;
    }
    const targetGain = this.muted ? 0 : this.masterVolume;
    this.masterGainNode.gain.setTargetAtTime(targetGain, this.audioContext.currentTime, 0.015);
  }

  private getNoiseBuffer(context: AudioContext): AudioBuffer {
    if (this.sharedNoiseBuffer && this.sharedNoiseBuffer.sampleRate === context.sampleRate) {
      return this.sharedNoiseBuffer;
    }
    const frameCount = Math.floor(context.sampleRate * NOISE_BUFFER_DURATION_SECONDS);
    const buffer = context.createBuffer(1, frameCount, context.sampleRate);
    const channelSamples = buffer.getChannelData(0);
    for (let index = 0; index < frameCount; index += 1) {
      channelSamples[index] = Math.random() * 2 - 1;
    }
    this.sharedNoiseBuffer = buffer;
    return buffer;
  }

  private scheduleToneSweep(
    context: AudioContext,
    destination: AudioNode,
    options: {
      waveform: OscillatorType;
      startTime: number;
      duration: number;
      startFrequency: number;
      endFrequency: number;
      peakGain: number;
      attackSeconds?: number;
      filterType?: BiquadFilterType;
      filterFrequency?: number;
      filterQ?: number;
    },
  ): void {
    const oscillator = context.createOscillator();
    const gainNode = context.createGain();
    const attack = options.attackSeconds ?? 0.005;
    const stopTime = options.startTime + options.duration;

    oscillator.type = options.waveform;
    oscillator.frequency.setValueAtTime(Math.max(1, options.startFrequency), options.startTime);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, options.endFrequency), stopTime);

    gainNode.gain.setValueAtTime(0.0001, options.startTime);
    gainNode.gain.linearRampToValueAtTime(options.peakGain, options.startTime + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, stopTime);

    if (options.filterType && options.filterFrequency !== undefined) {
      const filter = context.createBiquadFilter();
      filter.type = options.filterType;
      filter.frequency.setValueAtTime(options.filterFrequency, options.startTime);
      if (options.filterQ !== undefined) {
        filter.Q.setValueAtTime(options.filterQ, options.startTime);
      }
      oscillator.connect(filter);
      filter.connect(gainNode);
    } else {
      oscillator.connect(gainNode);
    }

    gainNode.connect(destination);
    oscillator.start(options.startTime);
    oscillator.stop(stopTime + 0.01);
  }

  private scheduleFilteredNoise(
    context: AudioContext,
    destination: AudioNode,
    options: {
      startTime: number;
      duration: number;
      filterType: BiquadFilterType;
      startFrequency: number;
      endFrequency: number;
      peakGain: number;
      filterQ?: number;
      attackSeconds?: number;
    },
  ): void {
    const noiseSource = context.createBufferSource();
    noiseSource.buffer = this.getNoiseBuffer(context);

    const filter = context.createBiquadFilter();
    filter.type = options.filterType;
    filter.frequency.setValueAtTime(Math.max(20, options.startFrequency), options.startTime);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(20, options.endFrequency),
      options.startTime + options.duration,
    );
    if (options.filterQ !== undefined) {
      filter.Q.setValueAtTime(options.filterQ, options.startTime);
    }

    const gainNode = context.createGain();
    const attack = options.attackSeconds ?? 0.004;
    const stopTime = options.startTime + options.duration;
    gainNode.gain.setValueAtTime(0.0001, options.startTime);
    gainNode.gain.linearRampToValueAtTime(options.peakGain, options.startTime + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, stopTime);

    noiseSource.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(destination);

    const maxOffset = Math.max(0, NOISE_BUFFER_DURATION_SECONDS - options.duration - 0.05);
    const randomOffset = maxOffset > 0 ? Math.random() * maxOffset : 0;
    noiseSource.start(options.startTime, randomOffset, options.duration + 0.02);
  }

  private synthesizeLightCannon(context: AudioContext, destination: AudioNode, now: number): void {
    this.scheduleToneSweep(context, destination, {
      waveform: 'triangle',
      startTime: now,
      duration: 0.13,
      startFrequency: 240,
      endFrequency: 52,
      peakGain: 0.42,
      attackSeconds: 0.003,
    });
    this.scheduleFilteredNoise(context, destination, {
      startTime: now,
      duration: 0.14,
      filterType: 'bandpass',
      startFrequency: 1900,
      endFrequency: 380,
      filterQ: 1.1,
      peakGain: 0.36,
      attackSeconds: 0.002,
    });
  }

  private synthesizeHeavyCannon(context: AudioContext, destination: AudioNode, now: number): void {
    this.scheduleToneSweep(context, destination, {
      waveform: 'sine',
      startTime: now,
      duration: 0.44,
      startFrequency: 138,
      endFrequency: 28,
      peakGain: 0.65,
      attackSeconds: 0.004,
    });
    this.scheduleToneSweep(context, destination, {
      waveform: 'square',
      startTime: now,
      duration: 0.075,
      startFrequency: 360,
      endFrequency: 82,
      peakGain: 0.22,
      attackSeconds: 0.002,
      filterType: 'lowpass',
      filterFrequency: 900,
    });
    this.scheduleFilteredNoise(context, destination, {
      startTime: now,
      duration: 0.4,
      filterType: 'lowpass',
      startFrequency: 1300,
      endFrequency: 140,
      filterQ: 0.8,
      peakGain: 0.56,
      attackSeconds: 0.003,
    });
  }

  private synthesizeMortar(context: AudioContext, destination: AudioNode, now: number): void {
    this.scheduleToneSweep(context, destination, {
      waveform: 'sine',
      startTime: now,
      duration: 0.22,
      startFrequency: 185,
      endFrequency: 58,
      peakGain: 0.5,
      attackSeconds: 0.006,
    });
    this.scheduleFilteredNoise(context, destination, {
      startTime: now,
      duration: 0.18,
      filterType: 'bandpass',
      startFrequency: 560,
      endFrequency: 280,
      filterQ: 3.2,
      peakGain: 0.38,
      attackSeconds: 0.008,
    });
    this.scheduleToneSweep(context, destination, {
      waveform: 'sine',
      startTime: now + 0.05,
      duration: 0.26,
      startFrequency: 720,
      endFrequency: 420,
      peakGain: 0.1,
      attackSeconds: 0.04,
    });
  }

  private synthesizeMissile(context: AudioContext, destination: AudioNode, now: number): void {
    this.scheduleFilteredNoise(context, destination, {
      startTime: now,
      duration: 0.52,
      filterType: 'bandpass',
      startFrequency: 950,
      endFrequency: 2400,
      filterQ: 1.4,
      peakGain: 0.34,
      attackSeconds: 0.05,
    });
    this.scheduleToneSweep(context, destination, {
      waveform: 'sawtooth',
      startTime: now,
      duration: 0.42,
      startFrequency: 96,
      endFrequency: 155,
      peakGain: 0.18,
      attackSeconds: 0.04,
      filterType: 'lowpass',
      filterFrequency: 460,
    });
  }

  private synthesizeEmp(context: AudioContext, destination: AudioNode, now: number): void {
    this.scheduleToneSweep(context, destination, {
      waveform: 'sine',
      startTime: now,
      duration: 0.44,
      startFrequency: 1450,
      endFrequency: 78,
      peakGain: 0.4,
      attackSeconds: 0.008,
    });
    this.scheduleToneSweep(context, destination, {
      waveform: 'triangle',
      startTime: now,
      duration: 0.36,
      startFrequency: 640,
      endFrequency: 112,
      peakGain: 0.26,
      attackSeconds: 0.005,
    });
    this.scheduleFilteredNoise(context, destination, {
      startTime: now,
      duration: 0.34,
      filterType: 'bandpass',
      startFrequency: 3400,
      endFrequency: 420,
      filterQ: 2.2,
      peakGain: 0.28,
      attackSeconds: 0.004,
    });
  }

  private synthesizeLaser(context: AudioContext, destination: AudioNode, now: number): void {
    this.scheduleToneSweep(context, destination, {
      waveform: 'sawtooth',
      startTime: now,
      duration: 0.38,
      startFrequency: 980,
      endFrequency: 520,
      peakGain: 0.22,
      attackSeconds: 0.012,
      filterType: 'bandpass',
      filterFrequency: 1600,
      filterQ: 2.6,
    });
    this.scheduleToneSweep(context, destination, {
      waveform: 'triangle',
      startTime: now,
      duration: 0.38,
      startFrequency: 992,
      endFrequency: 528,
      peakGain: 0.2,
      attackSeconds: 0.012,
      filterType: 'bandpass',
      filterFrequency: 1900,
      filterQ: 2.0,
    });
    this.scheduleFilteredNoise(context, destination, {
      startTime: now,
      duration: 0.24,
      filterType: 'highpass',
      startFrequency: 2800,
      endFrequency: 1600,
      peakGain: 0.14,
      attackSeconds: 0.006,
    });
  }

  private synthesizeSmallExplosion(context: AudioContext, destination: AudioNode, now: number): void {
    this.scheduleToneSweep(context, destination, {
      waveform: 'sine',
      startTime: now,
      duration: 0.25,
      startFrequency: 155,
      endFrequency: 34,
      peakGain: 0.52,
      attackSeconds: 0.003,
    });
    this.scheduleFilteredNoise(context, destination, {
      startTime: now,
      duration: 0.32,
      filterType: 'lowpass',
      startFrequency: 2400,
      endFrequency: 210,
      filterQ: 0.9,
      peakGain: 0.48,
      attackSeconds: 0.003,
    });
  }

  private synthesizeHeavyExplosion(context: AudioContext, destination: AudioNode, now: number): void {
    this.scheduleToneSweep(context, destination, {
      waveform: 'sine',
      startTime: now,
      duration: 0.86,
      startFrequency: 96,
      endFrequency: 20,
      peakGain: 0.72,
      attackSeconds: 0.005,
    });
    this.scheduleFilteredNoise(context, destination, {
      startTime: now,
      duration: 0.84,
      filterType: 'lowpass',
      startFrequency: 1900,
      endFrequency: 110,
      filterQ: 0.7,
      peakGain: 0.65,
      attackSeconds: 0.004,
    });
    this.scheduleFilteredNoise(context, destination, {
      startTime: now + 0.03,
      duration: 0.56,
      filterType: 'bandpass',
      startFrequency: 680,
      endFrequency: 150,
      filterQ: 1.5,
      peakGain: 0.34,
      attackSeconds: 0.01,
    });
  }

  private synthesizeShieldHit(context: AudioContext, destination: AudioNode, now: number): void {
    this.scheduleToneSweep(context, destination, {
      waveform: 'sine',
      startTime: now,
      duration: 0.24,
      startFrequency: 880,
      endFrequency: 420,
      peakGain: 0.3,
      attackSeconds: 0.004,
    });
    this.scheduleToneSweep(context, destination, {
      waveform: 'triangle',
      startTime: now,
      duration: 0.2,
      startFrequency: 1320,
      endFrequency: 660,
      peakGain: 0.22,
      attackSeconds: 0.003,
    });
    this.scheduleFilteredNoise(context, destination, {
      startTime: now,
      duration: 0.14,
      filterType: 'highpass',
      startFrequency: 2900,
      endFrequency: 1800,
      peakGain: 0.18,
      attackSeconds: 0.002,
    });
  }

  private synthesizeIntercept(context: AudioContext, destination: AudioNode, now: number): void {
    this.scheduleFilteredNoise(context, destination, {
      startTime: now,
      duration: 0.09,
      filterType: 'bandpass',
      startFrequency: 2600,
      endFrequency: 850,
      filterQ: 2.4,
      peakGain: 0.34,
      attackSeconds: 0.002,
    });
    this.scheduleToneSweep(context, destination, {
      waveform: 'triangle',
      startTime: now,
      duration: 0.075,
      startFrequency: 1680,
      endFrequency: 720,
      peakGain: 0.24,
      attackSeconds: 0.002,
    });
  }

  private synthesizeAlarm(context: AudioContext, destination: AudioNode, now: number): void {
    const pulseOffsets = [0, 0.16, 0.32];
    const pulseFrequencies = [760, 560, 760];
    for (let index = 0; index < pulseOffsets.length; index += 1) {
      const frequency = pulseFrequencies[index];
      this.scheduleToneSweep(context, destination, {
        waveform: 'sawtooth',
        startTime: now + pulseOffsets[index],
        duration: 0.13,
        startFrequency: frequency,
        endFrequency: frequency * 0.96,
        peakGain: 0.24,
        attackSeconds: 0.008,
        filterType: 'lowpass',
        filterFrequency: 1500,
      });
    }
  }

  private synthesizeBoarding(context: AudioContext, destination: AudioNode, now: number): void {
    this.scheduleToneSweep(context, destination, {
      waveform: 'triangle',
      startTime: now,
      duration: 0.22,
      startFrequency: 225,
      endFrequency: 66,
      peakGain: 0.44,
      attackSeconds: 0.003,
    });
    this.scheduleToneSweep(context, destination, {
      waveform: 'square',
      startTime: now,
      duration: 0.11,
      startFrequency: 520,
      endFrequency: 180,
      peakGain: 0.18,
      attackSeconds: 0.002,
      filterType: 'bandpass',
      filterFrequency: 800,
      filterQ: 1.8,
    });
    this.scheduleFilteredNoise(context, destination, {
      startTime: now + 0.05,
      duration: 0.26,
      filterType: 'highpass',
      startFrequency: 2300,
      endFrequency: 1400,
      peakGain: 0.2,
      attackSeconds: 0.015,
    });
  }

  private synthesizeRepairDone(context: AudioContext, destination: AudioNode, now: number): void {
    this.scheduleToneSweep(context, destination, {
      waveform: 'triangle',
      startTime: now,
      duration: 0.11,
      startFrequency: 523.25,
      endFrequency: 523.25,
      peakGain: 0.24,
      attackSeconds: 0.005,
    });
    this.scheduleToneSweep(context, destination, {
      waveform: 'triangle',
      startTime: now + 0.1,
      duration: 0.18,
      startFrequency: 783.99,
      endFrequency: 783.99,
      peakGain: 0.28,
      attackSeconds: 0.005,
    });
  }

  private synthesizeUiClick(context: AudioContext, destination: AudioNode, now: number): void {
    this.scheduleToneSweep(context, destination, {
      waveform: 'sine',
      startTime: now,
      duration: 0.032,
      startFrequency: 1120,
      endFrequency: 680,
      peakGain: 0.2,
      attackSeconds: 0.002,
    });
    this.scheduleFilteredNoise(context, destination, {
      startTime: now,
      duration: 0.018,
      filterType: 'highpass',
      startFrequency: 3600,
      endFrequency: 2400,
      peakGain: 0.14,
      attackSeconds: 0.001,
    });
  }

  private synthesizeVictory(context: AudioContext, destination: AudioNode, now: number): void {
    const notes = [
      { frequency: 293.66, offset: 0, duration: 0.24 },
      { frequency: 369.99, offset: 0.16, duration: 0.24 },
      { frequency: 440.0, offset: 0.32, duration: 0.28 },
      { frequency: 587.33, offset: 0.48, duration: 0.62 },
    ];
    for (const note of notes) {
      this.scheduleToneSweep(context, destination, {
        waveform: 'sawtooth',
        startTime: now + note.offset,
        duration: note.duration,
        startFrequency: note.frequency,
        endFrequency: note.frequency,
        peakGain: 0.22,
        attackSeconds: 0.015,
        filterType: 'lowpass',
        filterFrequency: 1450,
      });
    }
  }

  private synthesizeDefeat(context: AudioContext, destination: AudioNode, now: number): void {
    const notes = [
      { frequency: 146.83, offset: 0, duration: 0.28 },
      { frequency: 130.81, offset: 0.22, duration: 0.28 },
      { frequency: 116.54, offset: 0.44, duration: 0.3 },
      { frequency: 110.0, offset: 0.66, duration: 0.6 },
    ];
    for (const note of notes) {
      this.scheduleToneSweep(context, destination, {
        waveform: 'sawtooth',
        startTime: now + note.offset,
        duration: note.duration,
        startFrequency: note.frequency,
        endFrequency: note.frequency * 0.96,
        peakGain: 0.24,
        attackSeconds: 0.02,
        filterType: 'lowpass',
        filterFrequency: 720,
      });
    }
  }
}

export function createRedconSoundController(): RedconSoundController {
  return new RedconSoundEngine();
}
