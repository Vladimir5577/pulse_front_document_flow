import type { SoundTriggerEvent } from './types';

type SoundEventType = SoundTriggerEvent['type'];

type NoiseBufferKind = 'white' | 'pink';

interface WindowWithWebkitAudioContext {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

interface ToneLayerOptions {
  startFreq: number;
  endFreq: number;
  startTime: number;
  duration: number;
  peakGain: number;
  waveform: OscillatorType;
  attackSec?: number;
  detuneCents?: number;
  filterType?: BiquadFilterType;
  filterStartFreq?: number;
  filterEndFreq?: number;
  filterQ?: number;
}

interface NoiseLayerOptions {
  bufferKind: NoiseBufferKind;
  startTime: number;
  duration: number;
  peakGain: number;
  filterType: BiquadFilterType;
  startFreq: number;
  endFreq: number;
  attackSec?: number;
  resonanceQ?: number;
}

interface BrassNoteOptions {
  startFreq: number;
  endFreq: number;
  startTime: number;
  duration: number;
  peakGain: number;
  attackSec?: number;
  brightnessHz?: number;
}

interface ChoirVoiceOptions {
  frequencyHz: number;
  startTime: number;
  duration: number;
  peakGain: number;
  vibratoRateHz: number;
  vibratoDepthCents: number;
}

const MASTER_OUTPUT_GAIN = 0.84;
const NOISE_BUFFER_DURATION_SEC = 2.2;
const MINIMUM_EXPONENTIAL_GAIN = 0.0001;
const MINIMUM_FREQUENCY_HZ = 24;

const MIN_INTERVAL_MS_BY_TYPE: Record<SoundEventType, number> = {
  cannon_fire: 45,
  mortar_fire: 60,
  energy_fire: 55,
  explosion_small: 42,
  explosion_large: 90,
  holy_choir: 420,
  block_wood: 32,
  block_stone: 36,
  block_metal: 36,
  ricochet: 38,
  mechanism_trigger: 55,
  bonus_pickup: 80,
  build_place: 35,
  build_horn: 400,
  king_hurt: 140,
  splash: 50,
  victory: 600,
  defeat: 600,
};

function readTimestampMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function clampIntensity(intensity: number): number {
  if (!Number.isFinite(intensity)) {
    return 1;
  }
  return Math.max(0.2, Math.min(1.5, intensity));
}

function randomPitchJitter(spreadRatio: number): number {
  return 1 + (Math.random() * 2 - 1) * spreadRatio;
}

function resolveAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const browserWindow = window as unknown as WindowWithWebkitAudioContext;
  return browserWindow.AudioContext ?? browserWindow.webkitAudioContext ?? null;
}

export class BastionAudio {
  private audioContext: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private soundEnabled = true;
  private lastPlayedMs: Partial<Record<SoundEventType, number>> = {};

  setEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
    if (this.masterGain && this.audioContext && this.audioContext.state !== 'closed') {
      const currentTime = this.audioContext.currentTime;
      this.masterGain.gain.cancelScheduledValues(currentTime);
      this.masterGain.gain.setValueAtTime(
        enabled ? MASTER_OUTPUT_GAIN : 0,
        currentTime,
      );
    }
  }

  isEnabled(): boolean {
    return this.soundEnabled;
  }

  unlock(): void {
    if (!this.soundEnabled) {
      return;
    }
    const AudioContextConstructor = resolveAudioContextConstructor();
    if (!AudioContextConstructor) {
      return;
    }

    if (!this.audioContext || this.audioContext.state === 'closed') {
      try {
        const createdContext = new AudioContextConstructor();
        const masterGainNode = createdContext.createGain();
        masterGainNode.gain.setValueAtTime(MASTER_OUTPUT_GAIN, createdContext.currentTime);

        const compressorNode = createdContext.createDynamicsCompressor();
        compressorNode.threshold.setValueAtTime(-14, createdContext.currentTime);
        compressorNode.knee.setValueAtTime(12, createdContext.currentTime);
        compressorNode.ratio.setValueAtTime(8, createdContext.currentTime);
        compressorNode.attack.setValueAtTime(0.002, createdContext.currentTime);
        compressorNode.release.setValueAtTime(0.15, createdContext.currentTime);

        masterGainNode.connect(compressorNode);
        compressorNode.connect(createdContext.destination);

        this.audioContext = createdContext;
        this.masterGain = masterGainNode;
        this.masterCompressor = compressorNode;
        this.whiteNoiseBuffer = this.buildWhiteNoiseBuffer(createdContext);
        this.pinkNoiseBuffer = this.buildPinkNoiseBuffer(createdContext);
      } catch {
        this.audioContext = null;
        this.masterGain = null;
        this.masterCompressor = null;
        this.whiteNoiseBuffer = null;
        this.pinkNoiseBuffer = null;
        return;
      }
    }

    if (this.audioContext && this.audioContext.state === 'suspended') {
      void this.audioContext.resume().catch(() => undefined);
    }
  }

  play(event: SoundTriggerEvent): void {
    if (!this.soundEnabled || resolveAudioContextConstructor() === null) {
      return;
    }

    const nowMs = readTimestampMs();
    const minIntervalMs = MIN_INTERVAL_MS_BY_TYPE[event.type];
    const previousPlayedMs = this.lastPlayedMs[event.type] ?? -Infinity;
    if (nowMs - previousPlayedMs < minIntervalMs) {
      return;
    }
    this.lastPlayedMs[event.type] = nowMs;

    this.unlock();
    const audioContext = this.audioContext;
    const destination = this.masterGain;
    if (!audioContext || !destination || audioContext.state !== 'running') {
      return;
    }

    const startTime = audioContext.currentTime;
    const gainScale = clampIntensity(event.intensity);

    switch (event.type) {
      case 'cannon_fire':
        this.synthesizeCannonFire(audioContext, destination, startTime, gainScale);
        break;
      case 'mortar_fire':
        this.synthesizeMortarFire(audioContext, destination, startTime, gainScale);
        break;
      case 'energy_fire':
        this.synthesizeEnergyFire(audioContext, destination, startTime, gainScale);
        break;
      case 'explosion_small':
        this.synthesizeSmallExplosion(audioContext, destination, startTime, gainScale);
        break;
      case 'explosion_large':
        this.synthesizeLargeExplosion(audioContext, destination, startTime, gainScale);
        break;
      case 'holy_choir':
        this.synthesizeHolyChoir(audioContext, destination, startTime, gainScale);
        break;
      case 'block_wood':
        this.synthesizeBlockWood(audioContext, destination, startTime, gainScale);
        break;
      case 'block_stone':
        this.synthesizeBlockStone(audioContext, destination, startTime, gainScale);
        break;
      case 'block_metal':
        this.synthesizeBlockMetal(audioContext, destination, startTime, gainScale);
        break;
      case 'ricochet':
        this.synthesizeRicochet(audioContext, destination, startTime, gainScale);
        break;
      case 'mechanism_trigger':
        this.synthesizeMechanismTrigger(audioContext, destination, startTime, gainScale);
        break;
      case 'bonus_pickup':
        this.synthesizeBonusPickup(audioContext, destination, startTime, gainScale);
        break;
      case 'build_place':
        this.synthesizeBuildPlace(audioContext, destination, startTime, gainScale);
        break;
      case 'build_horn':
        this.synthesizeBuildHorn(audioContext, destination, startTime, gainScale);
        break;
      case 'king_hurt':
        this.synthesizeKingHurt(audioContext, destination, startTime, gainScale);
        break;
      case 'splash':
        this.synthesizeSplash(audioContext, destination, startTime, gainScale);
        break;
      case 'victory':
        this.synthesizeVictoryFanfare(audioContext, destination, startTime, gainScale);
        break;
      case 'defeat':
        this.synthesizeDefeatCadence(audioContext, destination, startTime, gainScale);
        break;
    }
  }

  playEvents(events: readonly SoundTriggerEvent[]): void {
    if (!this.soundEnabled || events.length === 0) {
      return;
    }

    const peakEventsByType = new Map<SoundEventType, SoundTriggerEvent>();
    for (let index = 0; index < events.length; index++) {
      const currentEvent = events[index];
      const existingEvent = peakEventsByType.get(currentEvent.type);
      if (!existingEvent || clampIntensity(currentEvent.intensity) > clampIntensity(existingEvent.intensity)) {
        peakEventsByType.set(currentEvent.type, currentEvent);
      }
    }

    peakEventsByType.forEach((selectedEvent) => {
      this.play(selectedEvent);
    });
  }

  dispose(): void {
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
      }
    }
    if (this.masterCompressor) {
      try {
        this.masterCompressor.disconnect();
      } catch {
      }
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      void this.audioContext.close().catch(() => undefined);
    }
    this.audioContext = null;
    this.masterGain = null;
    this.masterCompressor = null;
    this.whiteNoiseBuffer = null;
    this.pinkNoiseBuffer = null;
    this.lastPlayedMs = {};
  }

  private buildWhiteNoiseBuffer(audioContext: AudioContext): AudioBuffer {
    const sampleCount = Math.max(1, Math.floor(audioContext.sampleRate * NOISE_BUFFER_DURATION_SEC));
    const buffer = audioContext.createBuffer(1, sampleCount, audioContext.sampleRate);
    const channelSamples = buffer.getChannelData(0);
    for (let index = 0; index < sampleCount; index++) {
      channelSamples[index] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private buildPinkNoiseBuffer(audioContext: AudioContext): AudioBuffer {
    const sampleCount = Math.max(1, Math.floor(audioContext.sampleRate * NOISE_BUFFER_DURATION_SEC));
    const buffer = audioContext.createBuffer(1, sampleCount, audioContext.sampleRate);
    const channelSamples = buffer.getChannelData(0);
    let stageZero = 0;
    let stageOne = 0;
    let stageTwo = 0;
    let stageThree = 0;
    let stageFour = 0;
    let stageFive = 0;
    let stageSix = 0;
    for (let index = 0; index < sampleCount; index++) {
      const whiteSample = Math.random() * 2 - 1;
      stageZero = 0.99886 * stageZero + whiteSample * 0.0555179;
      stageOne = 0.99332 * stageOne + whiteSample * 0.0750759;
      stageTwo = 0.969 * stageTwo + whiteSample * 0.153852;
      stageThree = 0.8665 * stageThree + whiteSample * 0.3104856;
      stageFour = 0.55 * stageFour + whiteSample * 0.5329522;
      stageFive = -0.7616 * stageFive - whiteSample * 0.016898;
      const pinkSample =
        stageZero +
        stageOne +
        stageTwo +
        stageThree +
        stageFour +
        stageFive +
        stageSix +
        whiteSample * 0.5362;
      stageSix = whiteSample * 0.115926;
      channelSamples[index] = Math.max(-1, Math.min(1, pinkSample * 0.14));
    }
    return buffer;
  }

  private scheduleToneLayer(
    audioContext: AudioContext,
    destination: AudioNode,
    options: ToneLayerOptions,
  ): void {
    const duration = Math.max(0.018, options.duration);
    const attackSec = Math.min(options.attackSec ?? 0.008, duration * 0.45);
    const oscillator = audioContext.createOscillator();
    const envelope = audioContext.createGain();

    oscillator.type = options.waveform;
    if (options.detuneCents !== undefined) {
      oscillator.detune.setValueAtTime(options.detuneCents, options.startTime);
    }
    oscillator.frequency.setValueAtTime(
      Math.max(MINIMUM_FREQUENCY_HZ, options.startFreq),
      options.startTime,
    );
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(MINIMUM_FREQUENCY_HZ, options.endFreq),
      options.startTime + duration,
    );

    envelope.gain.setValueAtTime(MINIMUM_EXPONENTIAL_GAIN, options.startTime);
    envelope.gain.linearRampToValueAtTime(
      Math.max(0.0002, options.peakGain),
      options.startTime + attackSec,
    );
    envelope.gain.exponentialRampToValueAtTime(
      MINIMUM_EXPONENTIAL_GAIN,
      options.startTime + duration,
    );

    if (options.filterType && options.filterStartFreq !== undefined) {
      const filter = audioContext.createBiquadFilter();
      filter.type = options.filterType;
      filter.Q.setValueAtTime(options.filterQ ?? 1.2, options.startTime);
      filter.frequency.setValueAtTime(
        Math.max(MINIMUM_FREQUENCY_HZ, options.filterStartFreq),
        options.startTime,
      );
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(MINIMUM_FREQUENCY_HZ, options.filterEndFreq ?? options.filterStartFreq),
        options.startTime + duration,
      );
      oscillator.connect(filter);
      filter.connect(envelope);
    } else {
      oscillator.connect(envelope);
    }

    envelope.connect(destination);
    oscillator.start(options.startTime);
    oscillator.stop(options.startTime + duration + 0.02);
  }

  private scheduleNoiseLayer(
    audioContext: AudioContext,
    destination: AudioNode,
    options: NoiseLayerOptions,
  ): void {
    const noiseBuffer = options.bufferKind === 'pink' ? this.pinkNoiseBuffer : this.whiteNoiseBuffer;
    if (!noiseBuffer) {
      return;
    }

    const duration = Math.max(0.018, options.duration);
    const attackSec = Math.min(options.attackSec ?? 0.006, duration * 0.45);
    const source = audioContext.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;

    const filter = audioContext.createBiquadFilter();
    filter.type = options.filterType;
    filter.Q.setValueAtTime(options.resonanceQ ?? 1.2, options.startTime);
    filter.frequency.setValueAtTime(
      Math.max(MINIMUM_FREQUENCY_HZ, options.startFreq),
      options.startTime,
    );
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(MINIMUM_FREQUENCY_HZ, options.endFreq),
      options.startTime + duration,
    );

    const envelope = audioContext.createGain();
    envelope.gain.setValueAtTime(MINIMUM_EXPONENTIAL_GAIN, options.startTime);
    envelope.gain.linearRampToValueAtTime(
      Math.max(0.0002, options.peakGain),
      options.startTime + attackSec,
    );
    envelope.gain.exponentialRampToValueAtTime(
      MINIMUM_EXPONENTIAL_GAIN,
      options.startTime + duration,
    );

    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(destination);

    const startOffsetSec = Math.random() * (noiseBuffer.duration * 0.45);
    source.start(options.startTime, startOffsetSec, duration + 0.025);
  }

  private scheduleBrassNote(
    audioContext: AudioContext,
    destination: AudioNode,
    options: BrassNoteOptions,
  ): void {
    const duration = Math.max(0.04, options.duration);
    const attackSec = Math.min(options.attackSec ?? 0.045, duration * 0.4);
    const brightnessHz = options.brightnessHz ?? Math.max(680, options.startFreq * 4.2);

    const filter = audioContext.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(1.8, options.startTime);
    filter.frequency.setValueAtTime(Math.max(180, brightnessHz * 0.35), options.startTime);
    filter.frequency.exponentialRampToValueAtTime(brightnessHz, options.startTime + attackSec);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(220, brightnessHz * 0.52),
      options.startTime + duration,
    );

    const envelope = audioContext.createGain();
    envelope.gain.setValueAtTime(MINIMUM_EXPONENTIAL_GAIN, options.startTime);
    envelope.gain.linearRampToValueAtTime(
      Math.max(0.0002, options.peakGain),
      options.startTime + attackSec,
    );
    envelope.gain.setValueAtTime(
      Math.max(0.0002, options.peakGain * 0.86),
      options.startTime + Math.max(attackSec + 0.01, duration * 0.68),
    );
    envelope.gain.exponentialRampToValueAtTime(
      MINIMUM_EXPONENTIAL_GAIN,
      options.startTime + duration,
    );

    const detuneOffsets = [-7, 7];
    for (let index = 0; index < detuneOffsets.length; index++) {
      const brassOscillator = audioContext.createOscillator();
      brassOscillator.type = 'sawtooth';
      brassOscillator.detune.setValueAtTime(detuneOffsets[index], options.startTime);
      brassOscillator.frequency.setValueAtTime(
        Math.max(MINIMUM_FREQUENCY_HZ, options.startFreq),
        options.startTime,
      );
      brassOscillator.frequency.exponentialRampToValueAtTime(
        Math.max(MINIMUM_FREQUENCY_HZ, options.endFreq),
        options.startTime + duration,
      );
      brassOscillator.connect(filter);
      brassOscillator.start(options.startTime);
      brassOscillator.stop(options.startTime + duration + 0.025);
    }

    const warmBodyOscillator = audioContext.createOscillator();
    const warmBodyGain = audioContext.createGain();
    warmBodyOscillator.type = 'triangle';
    warmBodyOscillator.frequency.setValueAtTime(
      Math.max(MINIMUM_FREQUENCY_HZ, options.startFreq),
      options.startTime,
    );
    warmBodyOscillator.frequency.exponentialRampToValueAtTime(
      Math.max(MINIMUM_FREQUENCY_HZ, options.endFreq),
      options.startTime + duration,
    );
    warmBodyGain.gain.setValueAtTime(0.45, options.startTime);
    warmBodyOscillator.connect(warmBodyGain);
    warmBodyGain.connect(filter);
    warmBodyOscillator.start(options.startTime);
    warmBodyOscillator.stop(options.startTime + duration + 0.025);

    filter.connect(envelope);
    envelope.connect(destination);
  }

  private scheduleChoirVoice(
    audioContext: AudioContext,
    destination: AudioNode,
    options: ChoirVoiceOptions,
  ): void {
    const duration = Math.max(0.2, options.duration);
    const swellEndTime = options.startTime + duration * 0.34;
    const sustainEndTime = options.startTime + duration * 0.72;

    const formantFilter = audioContext.createBiquadFilter();
    formantFilter.type = 'lowpass';
    formantFilter.Q.setValueAtTime(1.6, options.startTime);
    formantFilter.frequency.setValueAtTime(920, options.startTime);
    formantFilter.frequency.exponentialRampToValueAtTime(2150, swellEndTime);
    formantFilter.frequency.exponentialRampToValueAtTime(1180, options.startTime + duration);

    const envelope = audioContext.createGain();
    envelope.gain.setValueAtTime(MINIMUM_EXPONENTIAL_GAIN, options.startTime);
    envelope.gain.linearRampToValueAtTime(Math.max(0.0002, options.peakGain), swellEndTime);
    envelope.gain.setValueAtTime(Math.max(0.0002, options.peakGain * 0.92), sustainEndTime);
    envelope.gain.exponentialRampToValueAtTime(
      MINIMUM_EXPONENTIAL_GAIN,
      options.startTime + duration,
    );

    const vibratoOscillator = audioContext.createOscillator();
    const vibratoDepthGain = audioContext.createGain();
    vibratoOscillator.type = 'sine';
    vibratoOscillator.frequency.setValueAtTime(options.vibratoRateHz, options.startTime);
    vibratoDepthGain.gain.setValueAtTime(options.vibratoDepthCents, options.startTime);
    vibratoOscillator.connect(vibratoDepthGain);

    const triangleVoice = audioContext.createOscillator();
    triangleVoice.type = 'triangle';
    triangleVoice.frequency.setValueAtTime(options.frequencyHz, options.startTime);
    triangleVoice.detune.setValueAtTime(-7, options.startTime);
    vibratoDepthGain.connect(triangleVoice.detune);

    const sineVoice = audioContext.createOscillator();
    sineVoice.type = 'sine';
    sineVoice.frequency.setValueAtTime(options.frequencyHz, options.startTime);
    sineVoice.detune.setValueAtTime(7, options.startTime);
    vibratoDepthGain.connect(sineVoice.detune);

    triangleVoice.connect(formantFilter);
    sineVoice.connect(formantFilter);
    formantFilter.connect(envelope);
    envelope.connect(destination);

    vibratoOscillator.start(options.startTime);
    triangleVoice.start(options.startTime);
    sineVoice.start(options.startTime);
    vibratoOscillator.stop(options.startTime + duration + 0.03);
    triangleVoice.stop(options.startTime + duration + 0.03);
    sineVoice.stop(options.startTime + duration + 0.03);
  }

  private synthesizeCannonFire(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const jitter = randomPitchJitter(0.05);
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 148 * jitter,
      endFreq: 35,
      startTime,
      duration: 0.27,
      peakGain: 0.34 * gainScale,
      waveform: 'sine',
      attackSec: 0.004,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 235 * jitter,
      endFreq: 56,
      startTime,
      duration: 0.16,
      peakGain: 0.17 * gainScale,
      waveform: 'triangle',
      attackSec: 0.003,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'white',
      startTime,
      duration: 0.115,
      peakGain: 0.28 * gainScale,
      filterType: 'bandpass',
      startFreq: 1950 * jitter,
      endFreq: 420,
      attackSec: 0.002,
      resonanceQ: 1.6,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'pink',
      startTime,
      duration: 0.32,
      peakGain: 0.23 * gainScale,
      filterType: 'lowpass',
      startFreq: 740,
      endFreq: 135,
      attackSec: 0.007,
      resonanceQ: 0.9,
    });
  }

  private synthesizeMortarFire(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const jitter = randomPitchJitter(0.04);
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 178 * jitter,
      endFreq: 66,
      startTime,
      duration: 0.29,
      peakGain: 0.3 * gainScale,
      waveform: 'sine',
      attackSec: 0.006,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 368 * jitter,
      endFreq: 144,
      startTime,
      duration: 0.21,
      peakGain: 0.15 * gainScale,
      waveform: 'triangle',
      attackSec: 0.004,
      filterType: 'bandpass',
      filterStartFreq: 520,
      filterEndFreq: 210,
      filterQ: 3.1,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'pink',
      startTime,
      duration: 0.25,
      peakGain: 0.21 * gainScale,
      filterType: 'bandpass',
      startFreq: 420,
      endFreq: 150,
      attackSec: 0.005,
      resonanceQ: 2.5,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 460 * jitter,
      endFreq: 1320 * jitter,
      startTime: startTime + 0.045,
      duration: 0.36,
      peakGain: 0.09 * gainScale,
      waveform: 'sine',
      attackSec: 0.055,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'white',
      startTime: startTime + 0.055,
      duration: 0.3,
      peakGain: 0.04 * gainScale,
      filterType: 'bandpass',
      startFreq: 960,
      endFreq: 2300,
      attackSec: 0.04,
      resonanceQ: 5.2,
    });
  }

  private synthesizeEnergyFire(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const jitter = randomPitchJitter(0.04);
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 350 * jitter,
      endFreq: 1460 * jitter,
      startTime,
      duration: 0.24,
      peakGain: 0.13 * gainScale,
      waveform: 'triangle',
      attackSec: 0.008,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 700 * jitter,
      endFreq: 2680 * jitter,
      startTime: startTime + 0.018,
      duration: 0.25,
      peakGain: 0.09 * gainScale,
      waveform: 'sine',
      attackSec: 0.012,
      detuneCents: 11,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 1220 * jitter,
      endFreq: 310,
      startTime,
      duration: 0.15,
      peakGain: 0.075 * gainScale,
      waveform: 'sawtooth',
      attackSec: 0.003,
      filterType: 'bandpass',
      filterStartFreq: 2450,
      filterEndFreq: 680,
      filterQ: 2.2,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'white',
      startTime,
      duration: 0.22,
      peakGain: 0.08 * gainScale,
      filterType: 'highpass',
      startFreq: 2800,
      endFreq: 6200,
      attackSec: 0.005,
      resonanceQ: 1.4,
    });
  }

  private synthesizeSmallExplosion(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const jitter = randomPitchJitter(0.06);
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 165 * jitter,
      endFreq: 38,
      startTime,
      duration: 0.21,
      peakGain: 0.29 * gainScale,
      waveform: 'sine',
      attackSec: 0.003,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'pink',
      startTime,
      duration: 0.27,
      peakGain: 0.27 * gainScale,
      filterType: 'lowpass',
      startFreq: 1620 * jitter,
      endFreq: 205,
      attackSec: 0.003,
      resonanceQ: 1.1,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'white',
      startTime,
      duration: 0.14,
      peakGain: 0.16 * gainScale,
      filterType: 'bandpass',
      startFreq: 2850 * jitter,
      endFreq: 740,
      attackSec: 0.002,
      resonanceQ: 1.5,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'white',
      startTime: startTime + 0.06,
      duration: 0.08,
      peakGain: 0.075 * gainScale,
      filterType: 'highpass',
      startFreq: 2250,
      endFreq: 1100,
      attackSec: 0.002,
      resonanceQ: 1.1,
    });
  }

  private synthesizeLargeExplosion(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const jitter = randomPitchJitter(0.05);
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 116 * jitter,
      endFreq: 26,
      startTime,
      duration: 0.64,
      peakGain: 0.4 * gainScale,
      waveform: 'sine',
      attackSec: 0.005,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 174 * jitter,
      endFreq: 34,
      startTime,
      duration: 0.48,
      peakGain: 0.23 * gainScale,
      waveform: 'triangle',
      attackSec: 0.004,
      filterType: 'lowpass',
      filterStartFreq: 360,
      filterEndFreq: 88,
      filterQ: 1.0,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'white',
      startTime,
      duration: 0.22,
      peakGain: 0.27 * gainScale,
      filterType: 'bandpass',
      startFreq: 1520 * jitter,
      endFreq: 270,
      attackSec: 0.002,
      resonanceQ: 1.0,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'pink',
      startTime,
      duration: 1.08,
      peakGain: 0.34 * gainScale,
      filterType: 'lowpass',
      startFreq: 640,
      endFreq: 92,
      attackSec: 0.018,
      resonanceQ: 0.85,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'pink',
      startTime: startTime + 0.16,
      duration: 0.34,
      peakGain: 0.14 * gainScale,
      filterType: 'bandpass',
      startFreq: 520,
      endFreq: 180,
      attackSec: 0.014,
      resonanceQ: 1.4,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'pink',
      startTime: startTime + 0.35,
      duration: 0.4,
      peakGain: 0.1 * gainScale,
      filterType: 'bandpass',
      startFreq: 420,
      endFreq: 145,
      attackSec: 0.02,
      resonanceQ: 1.5,
    });
  }

  private synthesizeHolyChoir(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const majorTriadFrequencies = [369.99, 440, 587.33];
    const vibratoRatesHz = [5.1, 5.5, 5.9];
    const voiceGains = [0.11, 0.12, 0.13];

    for (let index = 0; index < majorTriadFrequencies.length; index++) {
      this.scheduleChoirVoice(audioContext, destination, {
        frequencyHz: majorTriadFrequencies[index],
        startTime: startTime + index * 0.018,
        duration: 1.12,
        peakGain: voiceGains[index] * gainScale,
        vibratoRateHz: vibratoRatesHz[index],
        vibratoDepthCents: 13,
      });
    }

    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'white',
      startTime,
      duration: 0.95,
      peakGain: 0.02 * gainScale,
      filterType: 'bandpass',
      startFreq: 2300,
      endFreq: 3500,
      attackSec: 0.28,
      resonanceQ: 2.8,
    });
  }

  private synthesizeBlockWood(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const jitter = randomPitchJitter(0.07);
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 315 * jitter,
      endFreq: 118 * jitter,
      startTime,
      duration: 0.075,
      peakGain: 0.23 * gainScale,
      waveform: 'triangle',
      attackSec: 0.002,
      filterType: 'bandpass',
      filterStartFreq: 540 * jitter,
      filterEndFreq: 220,
      filterQ: 2.7,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 530 * jitter,
      endFreq: 240 * jitter,
      startTime,
      duration: 0.055,
      peakGain: 0.12 * gainScale,
      waveform: 'sine',
      attackSec: 0.002,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'white',
      startTime,
      duration: 0.065,
      peakGain: 0.18 * gainScale,
      filterType: 'bandpass',
      startFreq: 2150 * jitter,
      endFreq: 940,
      attackSec: 0.001,
      resonanceQ: 2.4,
    });
  }

  private synthesizeBlockStone(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const jitter = randomPitchJitter(0.06);
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 146 * jitter,
      endFreq: 48,
      startTime,
      duration: 0.145,
      peakGain: 0.27 * gainScale,
      waveform: 'triangle',
      attackSec: 0.003,
      filterType: 'lowpass',
      filterStartFreq: 340,
      filterEndFreq: 110,
      filterQ: 1.1,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'pink',
      startTime,
      duration: 0.185,
      peakGain: 0.25 * gainScale,
      filterType: 'bandpass',
      startFreq: 690 * jitter,
      endFreq: 205,
      attackSec: 0.003,
      resonanceQ: 1.5,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'white',
      startTime: startTime + 0.032,
      duration: 0.06,
      peakGain: 0.1 * gainScale,
      filterType: 'bandpass',
      startFreq: 2650 * jitter,
      endFreq: 1320,
      attackSec: 0.002,
      resonanceQ: 2.2,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'white',
      startTime: startTime + 0.09,
      duration: 0.075,
      peakGain: 0.07 * gainScale,
      filterType: 'bandpass',
      startFreq: 2200 * jitter,
      endFreq: 1050,
      attackSec: 0.003,
      resonanceQ: 2.0,
    });
  }

  private synthesizeBlockMetal(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const baseFrequency = 540 * randomPitchJitter(0.05);
    const inharmonicPartials: Array<{
      ratio: number;
      duration: number;
      gain: number;
      waveform: OscillatorType;
    }> = [
      { ratio: 1, duration: 0.29, gain: 0.14, waveform: 'triangle' },
      { ratio: 1.47, duration: 0.24, gain: 0.105, waveform: 'sine' },
      { ratio: 2.19, duration: 0.19, gain: 0.08, waveform: 'sine' },
      { ratio: 3.11, duration: 0.14, gain: 0.055, waveform: 'triangle' },
    ];

    for (let index = 0; index < inharmonicPartials.length; index++) {
      const partial = inharmonicPartials[index];
      const partialFreq = baseFrequency * partial.ratio;
      this.scheduleToneLayer(audioContext, destination, {
        startFreq: partialFreq,
        endFreq: partialFreq * 0.985,
        startTime,
        duration: partial.duration,
        peakGain: partial.gain * gainScale,
        waveform: partial.waveform,
        attackSec: 0.002,
      });
    }

    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 220,
      endFreq: 126,
      startTime,
      duration: 0.09,
      peakGain: 0.13 * gainScale,
      waveform: 'sine',
      attackSec: 0.002,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'white',
      startTime,
      duration: 0.036,
      peakGain: 0.15 * gainScale,
      filterType: 'highpass',
      startFreq: 2500,
      endFreq: 1400,
      attackSec: 0.001,
      resonanceQ: 1.2,
    });
  }

  private synthesizeRicochet(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const jitter = randomPitchJitter(0.06);
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 3250 * jitter,
      endFreq: 610 * jitter,
      startTime,
      duration: 0.19,
      peakGain: 0.145 * gainScale,
      waveform: 'triangle',
      attackSec: 0.002,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 4520 * jitter,
      endFreq: 930 * jitter,
      startTime,
      duration: 0.16,
      peakGain: 0.09 * gainScale,
      waveform: 'sine',
      attackSec: 0.002,
      detuneCents: 15,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'white',
      startTime,
      duration: 0.045,
      peakGain: 0.105 * gainScale,
      filterType: 'bandpass',
      startFreq: 4200 * jitter,
      endFreq: 1750,
      attackSec: 0.001,
      resonanceQ: 3.8,
    });
  }

  private synthesizeMechanismTrigger(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const jitter = randomPitchJitter(0.04);
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 1480 * jitter,
      endFreq: 760 * jitter,
      startTime,
      duration: 0.032,
      peakGain: 0.125 * gainScale,
      waveform: 'square',
      attackSec: 0.001,
      filterType: 'bandpass',
      filterStartFreq: 1950,
      filterEndFreq: 950,
      filterQ: 3.0,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'white',
      startTime,
      duration: 0.026,
      peakGain: 0.105 * gainScale,
      filterType: 'bandpass',
      startFreq: 3250,
      endFreq: 1800,
      attackSec: 0.001,
      resonanceQ: 3.4,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 215 * jitter,
      endFreq: 78,
      startTime: startTime + 0.046,
      duration: 0.115,
      peakGain: 0.23 * gainScale,
      waveform: 'triangle',
      attackSec: 0.003,
      filterType: 'lowpass',
      filterStartFreq: 480,
      filterEndFreq: 140,
      filterQ: 1.2,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 620 * jitter,
      endFreq: 535 * jitter,
      startTime: startTime + 0.048,
      duration: 0.095,
      peakGain: 0.08 * gainScale,
      waveform: 'sine',
      attackSec: 0.002,
    });
  }

  private synthesizeBonusPickup(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const arpeggioNotesHz = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    for (let index = 0; index < arpeggioNotesHz.length; index++) {
      const noteStartTime = startTime + index * 0.052;
      const noteFrequency = arpeggioNotesHz[index];
      this.scheduleToneLayer(audioContext, destination, {
        startFreq: noteFrequency,
        endFreq: noteFrequency * 1.004,
        startTime: noteStartTime,
        duration: 0.28,
        peakGain: (0.12 - index * 0.008) * gainScale,
        waveform: 'triangle',
        attackSec: 0.003,
      });
      this.scheduleToneLayer(audioContext, destination, {
        startFreq: noteFrequency * 2,
        endFreq: noteFrequency * 2.006,
        startTime: noteStartTime + 0.004,
        duration: 0.2,
        peakGain: 0.045 * gainScale,
        waveform: 'sine',
        attackSec: 0.003,
      });
    }
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'white',
      startTime: startTime + 0.16,
      duration: 0.16,
      peakGain: 0.025 * gainScale,
      filterType: 'highpass',
      startFreq: 4200,
      endFreq: 6800,
      attackSec: 0.012,
      resonanceQ: 1.1,
    });
  }

  private synthesizeBuildPlace(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const jitter = randomPitchJitter(0.05);
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 152 * jitter,
      endFreq: 52,
      startTime,
      duration: 0.12,
      peakGain: 0.26 * gainScale,
      waveform: 'sine',
      attackSec: 0.003,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'pink',
      startTime,
      duration: 0.1,
      peakGain: 0.16 * gainScale,
      filterType: 'lowpass',
      startFreq: 520,
      endFreq: 160,
      attackSec: 0.003,
      resonanceQ: 1.0,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 1340 * jitter,
      endFreq: 880 * jitter,
      startTime: startTime + 0.055,
      duration: 0.068,
      peakGain: 0.11 * gainScale,
      waveform: 'triangle',
      attackSec: 0.002,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 2480 * jitter,
      endFreq: 1960 * jitter,
      startTime: startTime + 0.055,
      duration: 0.052,
      peakGain: 0.068 * gainScale,
      waveform: 'sine',
      attackSec: 0.001,
    });
  }

  private synthesizeBuildHorn(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const d3FrequencyHz = 146.83;
    const a3FrequencyHz = 220;

    this.scheduleBrassNote(audioContext, destination, {
      startFreq: d3FrequencyHz * 0.992,
      endFreq: d3FrequencyHz,
      startTime,
      duration: 0.38,
      peakGain: 0.16 * gainScale,
      attackSec: 0.055,
      brightnessHz: 940,
    });
    this.scheduleBrassNote(audioContext, destination, {
      startFreq: a3FrequencyHz * 0.994,
      endFreq: a3FrequencyHz,
      startTime: startTime + 0.28,
      duration: 0.66,
      peakGain: 0.18 * gainScale,
      attackSec: 0.06,
      brightnessHz: 1320,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: d3FrequencyHz,
      endFreq: d3FrequencyHz,
      startTime: startTime + 0.28,
      duration: 0.62,
      peakGain: 0.075 * gainScale,
      waveform: 'triangle',
      attackSec: 0.08,
    });
  }

  private synthesizeKingHurt(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    this.scheduleBrassNote(audioContext, destination, {
      startFreq: 392,
      endFreq: 349.23,
      startTime,
      duration: 0.14,
      peakGain: 0.145 * gainScale,
      attackSec: 0.014,
      brightnessHz: 1450,
    });
    this.scheduleBrassNote(audioContext, destination, {
      startFreq: 329.63,
      endFreq: 164.81,
      startTime: startTime + 0.125,
      duration: 0.36,
      peakGain: 0.16 * gainScale,
      attackSec: 0.018,
      brightnessHz: 1180,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 196,
      endFreq: 92,
      startTime: startTime + 0.13,
      duration: 0.32,
      peakGain: 0.11 * gainScale,
      waveform: 'triangle',
      attackSec: 0.015,
    });
  }

  private synthesizeSplash(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const jitter = randomPitchJitter(0.06);
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 265 * jitter,
      endFreq: 94,
      startTime,
      duration: 0.09,
      peakGain: 0.16 * gainScale,
      waveform: 'sine',
      attackSec: 0.003,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 290 * jitter,
      endFreq: 660 * jitter,
      startTime: startTime + 0.048,
      duration: 0.078,
      peakGain: 0.105 * gainScale,
      waveform: 'sine',
      attackSec: 0.004,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'pink',
      startTime,
      duration: 0.38,
      peakGain: 0.25 * gainScale,
      filterType: 'bandpass',
      startFreq: 1180 * jitter,
      endFreq: 410,
      attackSec: 0.012,
      resonanceQ: 1.4,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'white',
      startTime: startTime + 0.008,
      duration: 0.29,
      peakGain: 0.135 * gainScale,
      filterType: 'bandpass',
      startFreq: 2850 * jitter,
      endFreq: 920,
      attackSec: 0.008,
      resonanceQ: 1.9,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 430 * jitter,
      endFreq: 790 * jitter,
      startTime: startTime + 0.145,
      duration: 0.055,
      peakGain: 0.055 * gainScale,
      waveform: 'sine',
      attackSec: 0.004,
    });
    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 540 * jitter,
      endFreq: 930 * jitter,
      startTime: startTime + 0.22,
      duration: 0.05,
      peakGain: 0.042 * gainScale,
      waveform: 'sine',
      attackSec: 0.004,
    });
  }

  private synthesizeVictoryFanfare(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const fanfareLeadNotes: Array<{ frequencyHz: number; offsetSec: number; durationSec: number }> = [
      { frequencyHz: 392, offsetSec: 0, durationSec: 0.15 },
      { frequencyHz: 523.25, offsetSec: 0.14, durationSec: 0.15 },
      { frequencyHz: 659.25, offsetSec: 0.28, durationSec: 0.17 },
    ];

    for (let index = 0; index < fanfareLeadNotes.length; index++) {
      const note = fanfareLeadNotes[index];
      this.scheduleBrassNote(audioContext, destination, {
        startFreq: note.frequencyHz,
        endFreq: note.frequencyHz * 1.003,
        startTime: startTime + note.offsetSec,
        duration: note.durationSec,
        peakGain: 0.13 * gainScale,
        attackSec: 0.02,
        brightnessHz: 1850,
      });
    }

    const finalChordStartTime = startTime + 0.44;
    const finalChordNotesHz = [261.63, 392, 523.25, 659.25, 783.99];
    for (let index = 0; index < finalChordNotesHz.length; index++) {
      const chordFrequency = finalChordNotesHz[index];
      this.scheduleBrassNote(audioContext, destination, {
        startFreq: chordFrequency,
        endFreq: chordFrequency * 1.004,
        startTime: finalChordStartTime + index * 0.014,
        duration: 0.86,
        peakGain: (index === 0 ? 0.12 : 0.088) * gainScale,
        attackSec: 0.038,
        brightnessHz: 2100,
      });
    }

    this.scheduleToneLayer(audioContext, destination, {
      startFreq: 130.81,
      endFreq: 130.81,
      startTime: finalChordStartTime,
      duration: 0.86,
      peakGain: 0.14 * gainScale,
      waveform: 'triangle',
      attackSec: 0.04,
    });
    this.scheduleNoiseLayer(audioContext, destination, {
      bufferKind: 'white',
      startTime: finalChordStartTime + 0.02,
      duration: 0.45,
      peakGain: 0.032 * gainScale,
      filterType: 'highpass',
      startFreq: 3200,
      endFreq: 5600,
      attackSec: 0.03,
      resonanceQ: 1.0,
    });
  }

  private synthesizeDefeatCadence(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    gainScale: number,
  ): void {
    const cadenceNotes: Array<{ frequencyHz: number; offsetSec: number; durationSec: number }> = [
      { frequencyHz: 349.23, offsetSec: 0, durationSec: 0.27 },
      { frequencyHz: 329.63, offsetSec: 0.25, durationSec: 0.27 },
      { frequencyHz: 293.66, offsetSec: 0.5, durationSec: 0.84 },
    ];

    for (let index = 0; index < cadenceNotes.length; index++) {
      const note = cadenceNotes[index];
      this.scheduleBrassNote(audioContext, destination, {
        startFreq: note.frequencyHz,
        endFreq: note.frequencyHz * 0.985,
        startTime: startTime + note.offsetSec,
        duration: note.durationSec,
        peakGain: 0.13 * gainScale,
        attackSec: 0.042,
        brightnessHz: 960,
      });
    }

    const minorChordStartTime = startTime + 0.5;
    const minorChordNotesHz = [146.83, 174.61, 220];
    for (let index = 0; index < minorChordNotesHz.length; index++) {
      const chordFrequency = minorChordNotesHz[index];
      this.scheduleBrassNote(audioContext, destination, {
        startFreq: chordFrequency,
        endFreq: chordFrequency * 0.985,
        startTime: minorChordStartTime + index * 0.015,
        duration: 0.86,
        peakGain: 0.095 * gainScale,
        attackSec: 0.055,
        brightnessHz: 780,
      });
    }
  }
}
