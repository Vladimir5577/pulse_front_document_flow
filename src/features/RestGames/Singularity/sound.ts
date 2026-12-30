import type { SimSoundType } from './simulation';

interface ToneLayerOptions {
  startFreq: number;
  endFreq: number;
  startTime: number;
  duration: number;
  peakGain: number;
  waveform: OscillatorType;
  detuneCents?: number;
}

interface NoiseLayerOptions {
  startTime: number;
  duration: number;
  peakGain: number;
  filterType: BiquadFilterType;
  startFreq: number;
  endFreq: number;
  resonanceQ?: number;
}

export class SingularityAudio {
  private audioContext: AudioContext | null = null;
  private masterInput: GainNode | null = null;
  private cachedNoiseBuffer: AudioBuffer | null = null;
  private isSoundEnabled = true;
  private lastPlayedTimestampMs: Partial<Record<SimSoundType, number>> = {};

  setEnabled(enabled: boolean): void {
    this.isSoundEnabled = enabled;
  }

  unlock(): void {
    if (!this.isSoundEnabled || typeof window === 'undefined') return;
    if (!this.audioContext) {
      const AudioContextConstructor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioContextConstructor) {
        const createdContext = new AudioContextConstructor();
        const masterGain = createdContext.createGain();
        masterGain.gain.setValueAtTime(0.82, createdContext.currentTime);
        const limiter = createdContext.createDynamicsCompressor();
        limiter.threshold.setValueAtTime(-14, createdContext.currentTime);
        limiter.knee.setValueAtTime(12, createdContext.currentTime);
        limiter.ratio.setValueAtTime(6, createdContext.currentTime);
        limiter.attack.setValueAtTime(0.003, createdContext.currentTime);
        limiter.release.setValueAtTime(0.14, createdContext.currentTime);
        masterGain.connect(limiter);
        limiter.connect(createdContext.destination);

        this.audioContext = createdContext;
        this.masterInput = masterGain;
        this.cachedNoiseBuffer = this.buildWhiteNoiseBuffer(createdContext);
      }
    }
    if (this.audioContext && this.audioContext.state === 'suspended') {
      void this.audioContext.resume().catch(() => undefined);
    }
  }

  private buildWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * 0.8));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const channelSamples = buffer.getChannelData(0);
    for (let index = 0; index < sampleCount; index++) {
      channelSamples[index] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private scheduleToneLayer(
    ctx: AudioContext,
    destination: AudioNode,
    options: ToneLayerOptions,
  ): void {
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    oscillator.type = options.waveform;
    if (options.detuneCents !== undefined) {
      oscillator.detune.setValueAtTime(options.detuneCents, options.startTime);
    }
    oscillator.frequency.setValueAtTime(Math.max(32, options.startFreq), options.startTime);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(32, options.endFreq),
      options.startTime + options.duration,
    );
    envelope.gain.setValueAtTime(0.0001, options.startTime);
    envelope.gain.linearRampToValueAtTime(
      Math.max(0.0002, options.peakGain),
      options.startTime + Math.min(0.012, options.duration * 0.2),
    );
    envelope.gain.exponentialRampToValueAtTime(0.0001, options.startTime + options.duration);
    oscillator.connect(envelope);
    envelope.connect(destination);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(options.startTime);
    oscillator.stop(options.startTime + options.duration + 0.015);
  }

  private scheduleNoiseLayer(
    ctx: AudioContext,
    destination: AudioNode,
    options: NoiseLayerOptions,
  ): void {
    if (!this.cachedNoiseBuffer) return;
    const source = ctx.createBufferSource();
    source.buffer = this.cachedNoiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = options.filterType;
    filter.Q.setValueAtTime(options.resonanceQ ?? 1.4, options.startTime);
    filter.frequency.setValueAtTime(Math.max(40, options.startFreq), options.startTime);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(40, options.endFreq),
      options.startTime + options.duration,
    );

    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.0001, options.startTime);
    envelope.gain.linearRampToValueAtTime(
      Math.max(0.0002, options.peakGain),
      options.startTime + Math.min(0.01, options.duration * 0.18),
    );
    envelope.gain.exponentialRampToValueAtTime(0.0001, options.startTime + options.duration);

    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(destination);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      envelope.disconnect();
    };
    source.start(options.startTime, Math.random() * 0.25, options.duration + 0.02);
  }

  play(type: SimSoundType, pitch = 1): void {
    if (!this.isSoundEnabled || typeof window === 'undefined') return;
    const nowMs = performance.now();
    const minIntervalMs =
      type === 'absorb'
        ? 42
        : type === 'impact'
          ? 48
          : type === 'arc'
            ? 55
            : type === 'shatter'
              ? 34
              : 24;
    const previousTimestamp = this.lastPlayedTimestampMs[type] ?? 0;
    if (nowMs - previousTimestamp < minIntervalMs) return;
    this.lastPlayedTimestampMs[type] = nowMs;

    this.unlock();
    const ctx = this.audioContext;
    const dest = this.masterInput;
    if (!ctx || !dest || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const clampedPitch = Math.max(0.55, Math.min(2.1, pitch));

    switch (type) {
      case 'countdown':
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 520 * clampedPitch,
          endFreq: 520 * clampedPitch,
          startTime: now,
          duration: 0.09,
          peakGain: 0.06,
          waveform: 'triangle',
        });
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 1040 * clampedPitch,
          endFreq: 1020 * clampedPitch,
          startTime: now,
          duration: 0.06,
          peakGain: 0.025,
          waveform: 'sine',
        });
        break;

      case 'start':
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 330,
          endFreq: 660,
          startTime: now,
          duration: 0.2,
          peakGain: 0.075,
          waveform: 'triangle',
        });
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 495,
          endFreq: 990,
          startTime: now + 0.04,
          duration: 0.2,
          peakGain: 0.055,
          waveform: 'sine',
        });
        break;

      case 'impact':
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 155 * clampedPitch,
          endFreq: 46 * clampedPitch,
          startTime: now,
          duration: 0.11,
          peakGain: 0.12,
          waveform: 'triangle',
        });
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 92 * clampedPitch,
          endFreq: 38,
          startTime: now,
          duration: 0.09,
          peakGain: 0.09,
          waveform: 'sine',
        });
        this.scheduleNoiseLayer(ctx, dest, {
          startTime: now,
          duration: 0.065,
          peakGain: 0.055,
          filterType: 'bandpass',
          startFreq: 1100 * clampedPitch,
          endFreq: 340,
          resonanceQ: 1.8,
        });
        break;

      case 'shatter':
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 210 * clampedPitch,
          endFreq: 62 * clampedPitch,
          startTime: now,
          duration: 0.14,
          peakGain: 0.1,
          waveform: 'triangle',
        });
        this.scheduleNoiseLayer(ctx, dest, {
          startTime: now,
          duration: 0.15,
          peakGain: 0.095,
          filterType: 'bandpass',
          startFreq: 1650 * clampedPitch,
          endFreq: 320,
          resonanceQ: 1.2,
        });
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 680 * clampedPitch,
          endFreq: 1120 * clampedPitch,
          startTime: now + 0.015,
          duration: 0.11,
          peakGain: 0.04,
          waveform: 'sine',
        });
        break;

      case 'absorb':
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 560 * clampedPitch,
          endFreq: 860 * clampedPitch,
          startTime: now,
          duration: 0.07,
          peakGain: 0.032,
          waveform: 'sine',
        });
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 1120 * clampedPitch,
          endFreq: 1680 * clampedPitch,
          startTime: now + 0.008,
          duration: 0.055,
          peakGain: 0.014,
          waveform: 'triangle',
        });
        break;

      case 'comet_white':
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 523,
          endFreq: 1046,
          startTime: now,
          duration: 0.28,
          peakGain: 0.075,
          waveform: 'triangle',
        });
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 659,
          endFreq: 1318,
          startTime: now + 0.05,
          duration: 0.26,
          peakGain: 0.06,
          waveform: 'sine',
        });
        this.scheduleNoiseLayer(ctx, dest, {
          startTime: now,
          duration: 0.24,
          peakGain: 0.045,
          filterType: 'highpass',
          startFreq: 1400,
          endFreq: 3600,
          resonanceQ: 0.9,
        });
        break;

      case 'comet_blue':
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 260,
          endFreq: 780,
          startTime: now,
          duration: 0.3,
          peakGain: 0.075,
          waveform: 'sine',
        });
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 390,
          endFreq: 1170,
          startTime: now + 0.03,
          duration: 0.28,
          peakGain: 0.045,
          waveform: 'triangle',
        });
        this.scheduleNoiseLayer(ctx, dest, {
          startTime: now,
          duration: 0.26,
          peakGain: 0.045,
          filterType: 'bandpass',
          startFreq: 380,
          endFreq: 2200,
          resonanceQ: 2.2,
        });
        break;

      case 'danger':
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 220,
          endFreq: 64,
          startTime: now,
          duration: 0.34,
          peakGain: 0.13,
          waveform: 'sawtooth',
        });
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 208,
          endFreq: 58,
          startTime: now,
          duration: 0.34,
          peakGain: 0.1,
          waveform: 'triangle',
          detuneCents: -18,
        });
        this.scheduleNoiseLayer(ctx, dest, {
          startTime: now,
          duration: 0.22,
          peakGain: 0.08,
          filterType: 'lowpass',
          startFreq: 1100,
          endFreq: 180,
        });
        break;

      case 'arc':
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 1240 * clampedPitch,
          endFreq: 340 * clampedPitch,
          startTime: now,
          duration: 0.095,
          peakGain: 0.045,
          waveform: 'sawtooth',
        });
        this.scheduleNoiseLayer(ctx, dest, {
          startTime: now,
          duration: 0.085,
          peakGain: 0.065,
          filterType: 'highpass',
          startFreq: 2400,
          endFreq: 900,
          resonanceQ: 2.0,
        });
        break;

      case 'gravity':
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 76 * clampedPitch,
          endFreq: 190 * clampedPitch,
          startTime: now,
          duration: 0.14,
          peakGain: 0.11,
          waveform: 'sine',
        });
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 190 * clampedPitch,
          endFreq: 54 * clampedPitch,
          startTime: now + 0.11,
          duration: 0.22,
          peakGain: 0.09,
          waveform: 'triangle',
        });
        this.scheduleNoiseLayer(ctx, dest, {
          startTime: now,
          duration: 0.24,
          peakGain: 0.045,
          filterType: 'bandpass',
          startFreq: 280,
          endFreq: 860,
          resonanceQ: 2.4,
        });
        break;

      case 'eruption':
        this.scheduleNoiseLayer(ctx, dest, {
          startTime: now,
          duration: 0.28,
          peakGain: 0.11,
          filterType: 'lowpass',
          startFreq: 2200,
          endFreq: 260,
          resonanceQ: 1.5,
        });
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 195 * clampedPitch,
          endFreq: 62 * clampedPitch,
          startTime: now,
          duration: 0.24,
          peakGain: 0.085,
          waveform: 'sawtooth',
        });
        break;

      case 'pulsar':
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 440 * clampedPitch,
          endFreq: 880 * clampedPitch,
          startTime: now,
          duration: 0.26,
          peakGain: 0.07,
          waveform: 'triangle',
        });
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 660 * clampedPitch,
          endFreq: 1320 * clampedPitch,
          startTime: now + 0.02,
          duration: 0.24,
          peakGain: 0.05,
          waveform: 'sine',
        });
        this.scheduleNoiseLayer(ctx, dest, {
          startTime: now,
          duration: 0.2,
          peakGain: 0.05,
          filterType: 'bandpass',
          startFreq: 1200,
          endFreq: 2800,
          resonanceQ: 3.0,
        });
        break;

      case 'growth': {
        const notes = [440, 554.37, 659.25];
        for (let index = 0; index < notes.length; index++) {
          this.scheduleToneLayer(ctx, dest, {
            startFreq: notes[index] * clampedPitch,
            endFreq: notes[index] * clampedPitch * 1.12,
            startTime: now + index * 0.045,
            duration: 0.24,
            peakGain: 0.065 - index * 0.01,
            waveform: index === 0 ? 'triangle' : 'sine',
          });
        }
        break;
      }

      case 'win': {
        const chord = [261.63, 392.0, 523.25, 659.25, 783.99];
        for (let index = 0; index < chord.length; index++) {
          this.scheduleToneLayer(ctx, dest, {
            startFreq: chord[index],
            endFreq: chord[index] * 1.015,
            startTime: now + index * 0.055,
            duration: 0.52,
            peakGain: index === 0 ? 0.09 : 0.065,
            waveform: index < 2 ? 'triangle' : 'sine',
          });
        }
        this.scheduleNoiseLayer(ctx, dest, {
          startTime: now + 0.06,
          duration: 0.36,
          peakGain: 0.035,
          filterType: 'highpass',
          startFreq: 1800,
          endFreq: 4200,
        });
        break;
      }

      case 'end':
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 392,
          endFreq: 220,
          startTime: now,
          duration: 0.32,
          peakGain: 0.075,
          waveform: 'sine',
        });
        this.scheduleToneLayer(ctx, dest, {
          startFreq: 293.66,
          endFreq: 164.81,
          startTime: now + 0.06,
          duration: 0.32,
          peakGain: 0.055,
          waveform: 'triangle',
        });
        break;
    }
  }

  playPurchase(): void {
    if (!this.isSoundEnabled || typeof window === 'undefined') return;
    this.unlock();
    const ctx = this.audioContext;
    const dest = this.masterInput;
    if (!ctx || !dest || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    this.scheduleToneLayer(ctx, dest, {
      startFreq: 587.33,
      endFreq: 880,
      startTime: now,
      duration: 0.14,
      peakGain: 0.06,
      waveform: 'triangle',
    });
    this.scheduleToneLayer(ctx, dest, {
      startFreq: 880,
      endFreq: 1318.5,
      startTime: now + 0.035,
      duration: 0.14,
      peakGain: 0.04,
      waveform: 'sine',
    });
  }

  dispose(): void {
    if (this.audioContext) {
      const contextToClose = this.audioContext;
      this.audioContext = null;
      this.masterInput = null;
      this.cachedNoiseBuffer = null;
      void contextToClose.close().catch(() => undefined);
    }
    this.lastPlayedTimestampMs = {};
  }
}
