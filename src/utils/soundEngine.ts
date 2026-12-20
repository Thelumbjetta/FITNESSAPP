export type SoundChannelId = 'rain' | 'ocean' | 'wind' | 'pad' | 'lofi';

export type SoundPresetId = 'deep_focus' | 'rainy_calm' | 'workout_pulse' | 'sleep_winddown';

export interface SoundChannelMeta {
  id: SoundChannelId;
  label: string;
  description: string;
}

export const SOUND_CHANNELS: SoundChannelMeta[] = [
  { id: 'rain', label: 'Soft Rain', description: 'Filtered pink noise rainfall' },
  { id: 'ocean', label: 'Ocean Waves', description: 'Rolling tide with slow swell' },
  { id: 'wind', label: 'Forest Wind', description: 'Gentle drifting breeze' },
  { id: 'pad', label: 'Warm Pad', description: 'Calm major-9th ambient chord' },
  { id: 'lofi', label: 'Focus Pulse', description: 'Subtle rhythmic chord pulse' },
];

export const SOUND_PRESETS: Array<{
  id: SoundPresetId;
  label: string;
  description: string;
  volumes: Record<SoundChannelId, number>;
}> = [
  {
    id: 'deep_focus',
    label: 'Deep Focus',
    description: 'Light rain with subtle rhythmic pulse',
    volumes: { rain: 0.45, ocean: 0, wind: 0.15, pad: 0.25, lofi: 0.55 },
  },
  {
    id: 'rainy_calm',
    label: 'Rainy Calm',
    description: 'Soft rainfall over warm ambient pad',
    volumes: { rain: 0.72, ocean: 0.15, wind: 0.15, pad: 0.42, lofi: 0 },
  },
  {
    id: 'workout_pulse',
    label: 'Steady Pace',
    description: 'Clean uplifting pulse for movement',
    volumes: { rain: 0, ocean: 0, wind: 0.12, pad: 0.22, lofi: 0.8 },
  },
  {
    id: 'sleep_winddown',
    label: 'Sleep Wind-Down',
    description: 'Slow ocean waves and forest breeze',
    volumes: { rain: 0.2, ocean: 0.75, wind: 0.35, pad: 0.3, lofi: 0 },
  },
];

export type SoundVolumes = Record<SoundChannelId, number>;

export const DEFAULT_SOUND_VOLUMES: SoundVolumes = {
  rain: 0.5,
  ocean: 0.2,
  wind: 0.15,
  pad: 0.35,
  lofi: 0,
};

interface ChannelRuntime {
  gain: GainNode;
  cleanup: () => void;
}

class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private channels = new Map<SoundChannelId, ChannelRuntime>();
  private playing = false;
  private masterVolume = 0.7;
  private volumes: SoundVolumes = { ...DEFAULT_SOUND_VOLUMES };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, color: 'pink' | 'brown', seconds = 4): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * seconds;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    if (color === 'brown') {
      let lastOut = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.2;
      }
    } else {
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  private startRain(ctx: AudioContext, dest: GainNode): ChannelRuntime {
    const gain = ctx.createGain();
    gain.gain.value = this.volumes.rain * 0.38;

    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 'pink', 4);
    src.loop = true;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 1800;

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 220;

    src.connect(lowpass);
    lowpass.connect(highpass);
    highpass.connect(gain);
    gain.connect(dest);
    src.start();

    return {
      gain,
      cleanup: () => {
        try { src.stop(); } catch { /* noop */ }
        src.disconnect();
        lowpass.disconnect();
        highpass.disconnect();
        gain.disconnect();
      },
    };
  }

  private startOcean(ctx: AudioContext, dest: GainNode): ChannelRuntime {
    const gain = ctx.createGain();
    gain.gain.value = this.volumes.ocean * 0.5;

    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 'brown', 5);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.11;

    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 240;

    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    src.start();
    lfo.start();

    return {
      gain,
      cleanup: () => {
        try { src.stop(); } catch { /* noop */ }
        try { lfo.stop(); } catch { /* noop */ }
        src.disconnect();
        lfo.disconnect();
        lfoGain.disconnect();
        filter.disconnect();
        gain.disconnect();
      },
    };
  }

  private startWind(ctx: AudioContext, dest: GainNode): ChannelRuntime {
    const gain = ctx.createGain();
    gain.gain.value = this.volumes.wind * 0.36;

    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 'pink', 4);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 2.4;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.08;

    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 210;

    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    src.start();
    lfo.start();

    return {
      gain,
      cleanup: () => {
        try { src.stop(); } catch { /* noop */ }
        try { lfo.stop(); } catch { /* noop */ }
        src.disconnect();
        lfo.disconnect();
        lfoGain.disconnect();
        filter.disconnect();
        gain.disconnect();
      },
    };
  }

  private startPad(ctx: AudioContext, dest: GainNode): ChannelRuntime {
    const gain = ctx.createGain();
    gain.gain.value = this.volumes.pad * 0.14;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;

    // Warm Cmaj9 chord voicing
    const freqs = [130.81, 164.81, 196.0, 246.94, 293.66];
    const oscs: OscillatorNode[] = [];

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (idx - 2) * 3.5;

      const noteGain = ctx.createGain();
      noteGain.gain.value = idx === 0 ? 0.34 : 0.19;

      osc.connect(noteGain);
      noteGain.connect(filter);
      osc.start();
      oscs.push(osc);
    });

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    filter.connect(gain);
    gain.connect(dest);

    return {
      gain,
      cleanup: () => {
        oscs.forEach((o) => {
          try { o.stop(); } catch { /* noop */ }
          o.disconnect();
        });
        try { lfo.stop(); } catch { /* noop */ }
        lfo.disconnect();
        lfoGain.disconnect();
        filter.disconnect();
        gain.disconnect();
      },
    };
  }

  private startLofi(ctx: AudioContext, dest: GainNode): ChannelRuntime {
    const gain = ctx.createGain();
    gain.gain.value = this.volumes.lofi * 0.22;
    gain.connect(dest);

    const chords = [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
    ];

    let chordIndex = 0;
    let step = 0;

    const triggerBeat = () => {
      if (!this.playing || !this.ctx) return;
      const now = ctx.currentTime;

      // Soft warm pulse kick on beat 0 and 2
      if (step % 2 === 0) {
        const kick = ctx.createOscillator();
        const kGain = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(118, now);
        kick.frequency.exponentialRampToValueAtTime(42, now + 0.16);
        kGain.gain.setValueAtTime(0.32, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        kick.connect(kGain);
        kGain.connect(gain);
        kick.start(now);
        kick.stop(now + 0.26);
      }

      // Play soft electric-piano chord at start of every bar (4 beats)
      if (step % 4 === 0) {
        const notes = chords[chordIndex % chords.length];
        chordIndex += 1;
        notes.forEach((freq) => {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const nGain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.value = freq;
          filter.type = 'lowpass';
          filter.frequency.value = 920;
          nGain.gain.setValueAtTime(0.001, now);
          nGain.gain.linearRampToValueAtTime(0.11, now + 0.08);
          nGain.gain.exponentialRampToValueAtTime(0.001, now + 2.6);
          osc.connect(filter);
          filter.connect(nGain);
          nGain.connect(gain);
          osc.start(now);
          osc.stop(now + 2.7);
        });
      }

      // Soft tick accent on off-beats
      if (step % 2 === 1) {
        const tick = ctx.createOscillator();
        const tGain = ctx.createGain();
        tick.type = 'sine';
        tick.frequency.value = 880;
        tGain.gain.setValueAtTime(0.018, now);
        tGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.045);
        tick.connect(tGain);
        tGain.connect(gain);
        tick.start(now);
        tick.stop(now + 0.05);
      }

      step += 1;
    };

    triggerBeat();
    const timer = window.setInterval(triggerBeat, 760);

    return {
      gain,
      cleanup: () => {
        window.clearInterval(timer);
        gain.disconnect();
      },
    };
  }

  private scaledGain(id: SoundChannelId, value: number): number {
    const scale: Record<SoundChannelId, number> = {
      rain: 0.38,
      ocean: 0.5,
      wind: 0.36,
      pad: 0.14,
      lofi: 0.22,
    };
    return Math.max(0, Math.min(1, value)) * scale[id];
  }

  start(volumes: SoundVolumes, masterVolume: number): void {
    this.volumes = { ...volumes };
    this.masterVolume = Math.max(0, Math.min(1, masterVolume));
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    if (!this.playing) {
      this.playing = true;
      this.channels.set('rain', this.startRain(ctx, this.masterGain));
      this.channels.set('ocean', this.startOcean(ctx, this.masterGain));
      this.channels.set('wind', this.startWind(ctx, this.masterGain));
      this.channels.set('pad', this.startPad(ctx, this.masterGain));
      this.channels.set('lofi', this.startLofi(ctx, this.masterGain));
    }

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.masterVolume, now, 0.18);
    this.setVolumes(this.volumes);
  }

  stop(fadeSeconds = 0.45): void {
    if (!this.playing) return;
    this.playing = false;

    const ctx = this.ctx;
    const master = this.masterGain;
    const snapshot = Array.from(this.channels.values());
    this.channels.clear();

    if (ctx && master && fadeSeconds > 0) {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0, now, fadeSeconds / 3);
      window.setTimeout(() => {
        snapshot.forEach((ch) => ch.cleanup());
      }, Math.round(fadeSeconds * 1000) + 60);
    } else {
      snapshot.forEach((ch) => ch.cleanup());
    }
  }

  setMasterVolume(value: number): void {
    this.masterVolume = Math.max(0, Math.min(1, value));
    if (this.ctx && this.masterGain && this.playing) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.08);
    }
  }

  setChannelVolume(id: SoundChannelId, value: number): void {
    this.volumes[id] = Math.max(0, Math.min(1, value));
    const runtime = this.channels.get(id);
    if (this.ctx && runtime) {
      runtime.gain.gain.setTargetAtTime(this.scaledGain(id, this.volumes[id]), this.ctx.currentTime, 0.08);
    }
  }

  setVolumes(volumes: SoundVolumes): void {
    (Object.keys(volumes) as SoundChannelId[]).forEach((id) => {
      this.setChannelVolume(id, volumes[id]);
    });
  }

  playPhaseChime(kind: 'inhale' | 'hold' | 'exhale' | 'work' | 'rest' | 'done'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const freqMap: Record<typeof kind, number[]> = {
      inhale: [392.0, 523.25],
      hold: [440.0],
      exhale: [349.23, 261.63],
      work: [523.25, 659.25],
      rest: [392.0],
      done: [523.25, 659.25, 783.99],
    };

    const notes = freqMap[kind];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const startAt = now + idx * 0.11;
      gain.gain.setValueAtTime(0.001, startAt);
      gain.gain.linearRampToValueAtTime(0.11, startAt + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, startAt + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + 0.58);
    });
  }
}

export const soundEngine = new AmbientSoundEngine();
