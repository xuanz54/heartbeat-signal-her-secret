import type { AmbienceId, MusicTheme } from '../engine/types';

/**
 * Original, fully synthesized soundtrack + ambience + SFX.
 * Everything is generated at runtime with the Web Audio API — there are no audio files and
 * no fake voice acting anywhere in the game.
 */

type ChordQuality = 'maj' | 'min' | 'maj7' | 'min7' | 'add9' | 'sus2' | 'min9' | 'dom7';

interface ChordSpec {
  root: number; // semitones relative to the theme key
  quality: ChordQuality;
  bar?: number; // how many bars this chord lasts (default 1)
}

interface MusicSpec {
  bpm: number;
  key: number; // MIDI note number
  chords: ChordSpec[];
  leadWave: OscillatorType;
  padWave: OscillatorType;
  bassWave: OscillatorType;
  /** 8 eighth-note slots per bar; numbers index into chord tones + octave, null = rest */
  arpPattern: (number | null)[];
  arpOctave: number;
  arpGain: number;
  padGain: number;
  bassGain: number;
  /** relative gain of the melody bell layer */
  bellGain: number;
  bellEvery: number; // bars between melodic phrases (0 = none)
  brightness: number; // lowpass cutoff for pads/arps
  swing?: number;
}

const QUALITY_INTERVALS: Record<ChordQuality, number[]> = {
  maj: [0, 4, 7],
  min: [0, 3, 7],
  maj7: [0, 4, 7, 11],
  min7: [0, 3, 7, 10],
  add9: [0, 4, 7, 14],
  sus2: [0, 2, 7, 12],
  min9: [0, 3, 7, 10, 14],
  dom7: [0, 4, 7, 10],
};

const MUSIC: Record<MusicTheme, MusicSpec> = {
  main: {
    bpm: 68,
    key: 50,
    chords: [
      { root: 0, quality: 'min7' },
      { root: 8, quality: 'maj' },
      { root: 3, quality: 'maj7' },
      { root: 10, quality: 'maj' },
    ],
    leadWave: 'sine',
    padWave: 'sine',
    bassWave: 'triangle',
    arpPattern: [0, null, 1, 2, null, 3, 2, null],
    arpOctave: 1,
    arpGain: 0.075,
    padGain: 0.075,
    bassGain: 0.11,
    bellGain: 0.05,
    bellEvery: 4,
    brightness: 1900,
  },
  lin: {
    bpm: 76,
    key: 53,
    chords: [
      { root: 0, quality: 'maj7' },
      { root: 7, quality: 'add9' },
      { root: 9, quality: 'min7' },
      { root: 5, quality: 'maj' },
    ],
    leadWave: 'triangle',
    padWave: 'sine',
    bassWave: 'triangle',
    arpPattern: [0, 1, 2, 3, 2, 1, 2, null],
    arpOctave: 1,
    arpGain: 0.065,
    padGain: 0.07,
    bassGain: 0.1,
    bellGain: 0.045,
    bellEvery: 2,
    brightness: 2200,
  },
  su: {
    bpm: 84,
    key: 57,
    chords: [
      { root: 0, quality: 'add9' },
      { root: 5, quality: 'min7' },
      { root: 8, quality: 'maj7' },
      { root: 7, quality: 'sus2' },
    ],
    leadWave: 'sine',
    padWave: 'triangle',
    bassWave: 'sine',
    arpPattern: [0, null, 2, null, 1, null, 3, 2],
    arpOctave: 1,
    arpGain: 0.07,
    padGain: 0.06,
    bassGain: 0.09,
    bellGain: 0.06,
    bellEvery: 2,
    brightness: 2600,
  },
  gu: {
    bpm: 94,
    key: 52,
    chords: [
      { root: 0, quality: 'min' },
      { root: 8, quality: 'maj' },
      { root: 3, quality: 'maj' },
      { root: 10, quality: 'maj' },
    ],
    leadWave: 'triangle',
    padWave: 'sawtooth',
    bassWave: 'triangle',
    arpPattern: [0, 2, 1, 2, 3, 2, 1, 2],
    arpOctave: 1,
    arpGain: 0.05,
    padGain: 0.035,
    bassGain: 0.12,
    bellGain: 0.04,
    bellEvery: 4,
    brightness: 1500,
  },
  shen: {
    bpm: 64,
    key: 57,
    chords: [
      { root: 0, quality: 'min9' },
      { root: 8, quality: 'maj7' },
      { root: 3, quality: 'maj7' },
      { root: 10, quality: 'sus2' },
    ],
    leadWave: 'sine',
    padWave: 'sine',
    bassWave: 'sine',
    arpPattern: [0, 2, 1, 3, 2, 4, 3, null],
    arpOctave: 2,
    arpGain: 0.06,
    padGain: 0.06,
    bassGain: 0.07,
    bellGain: 0.075,
    bellEvery: 2,
    brightness: 3000,
  },
  tang: {
    bpm: 108,
    key: 60,
    chords: [
      { root: 0, quality: 'maj' },
      { root: 9, quality: 'min' },
      { root: 5, quality: 'maj' },
      { root: 7, quality: 'maj' },
    ],
    leadWave: 'triangle',
    padWave: 'triangle',
    bassWave: 'triangle',
    arpPattern: [0, 1, 2, 1, 3, 2, 1, 2],
    arpOctave: 1,
    arpGain: 0.065,
    padGain: 0.045,
    bassGain: 0.1,
    bellGain: 0.05,
    bellEvery: 2,
    brightness: 2400,
  },
  tender: {
    bpm: 60,
    key: 50,
    chords: [
      { root: 0, quality: 'maj7' },
      { root: 9, quality: 'min7' },
      { root: 5, quality: 'maj7' },
      { root: 7, quality: 'sus2' },
    ],
    leadWave: 'sine',
    padWave: 'sine',
    bassWave: 'sine',
    arpPattern: [0, null, 1, null, 2, null, 3, null],
    arpOctave: 1,
    arpGain: 0.06,
    padGain: 0.075,
    bassGain: 0.085,
    bellGain: 0.055,
    bellEvery: 2,
    brightness: 1800,
  },
  conflict: {
    bpm: 112,
    key: 48,
    chords: [
      { root: 0, quality: 'min' },
      { root: 8, quality: 'maj' },
      { root: 3, quality: 'maj' },
      { root: 10, quality: 'dom7' },
    ],
    leadWave: 'sawtooth',
    padWave: 'sawtooth',
    bassWave: 'triangle',
    arpPattern: [0, 0, 2, 0, 1, 0, 3, 1],
    arpOctave: 1,
    arpGain: 0.035,
    padGain: 0.03,
    bassGain: 0.12,
    bellGain: 0.03,
    bellEvery: 4,
    brightness: 1300,
  },
  gala: {
    bpm: 80,
    key: 53,
    chords: [
      { root: 0, quality: 'add9' },
      { root: 5, quality: 'maj7' },
      { root: 9, quality: 'min7' },
      { root: 7, quality: 'sus2' },
    ],
    leadWave: 'sine',
    padWave: 'triangle',
    bassWave: 'triangle',
    arpPattern: [0, 1, 2, 3, 4, 3, 2, 1],
    arpOctave: 1,
    arpGain: 0.06,
    padGain: 0.07,
    bassGain: 0.1,
    bellGain: 0.065,
    bellEvery: 2,
    brightness: 2400,
  },
  ending: {
    bpm: 66,
    key: 50,
    chords: [
      { root: 0, quality: 'add9' },
      { root: 7, quality: 'maj' },
      { root: 9, quality: 'min7' },
      { root: 5, quality: 'maj7' },
    ],
    leadWave: 'sine',
    padWave: 'sine',
    bassWave: 'triangle',
    arpPattern: [0, 1, 2, 3, 2, 1, 3, 2],
    arpOctave: 1,
    arpGain: 0.065,
    padGain: 0.08,
    bassGain: 0.1,
    bellGain: 0.07,
    bellEvery: 2,
    brightness: 2300,
  },
  solo: {
    bpm: 58,
    key: 57,
    chords: [
      { root: 0, quality: 'min7' },
      { root: 3, quality: 'maj7' },
      { root: 8, quality: 'maj7' },
      { root: 10, quality: 'sus2' },
    ],
    leadWave: 'sine',
    padWave: 'sine',
    bassWave: 'sine',
    arpPattern: [0, null, null, 2, null, 1, null, null],
    arpOctave: 1,
    arpGain: 0.06,
    padGain: 0.075,
    bassGain: 0.08,
    bellGain: 0.045,
    bellEvery: 4,
    brightness: 1700,
  },
  mystery: {
    bpm: 70,
    key: 52,
    chords: [
      { root: 0, quality: 'min9' },
      { root: 8, quality: 'maj7' },
      { root: 10, quality: 'sus2' },
      { root: 3, quality: 'maj7' },
    ],
    leadWave: 'sine',
    padWave: 'sine',
    bassWave: 'triangle',
    arpPattern: [0, null, 3, null, 2, null, 4, null],
    arpOctave: 2,
    arpGain: 0.05,
    padGain: 0.055,
    bassGain: 0.07,
    bellGain: 0.05,
    bellEvery: 4,
    brightness: 2100,
  },
  fun: {
    bpm: 120,
    key: 60,
    chords: [
      { root: 0, quality: 'maj' },
      { root: 7, quality: 'maj' },
      { root: 9, quality: 'min' },
      { root: 5, quality: 'maj' },
    ],
    leadWave: 'triangle',
    padWave: 'triangle',
    bassWave: 'triangle',
    arpPattern: [0, 1, 2, 3, 2, 1, 2, 3],
    arpOctave: 1,
    arpGain: 0.06,
    padGain: 0.04,
    bassGain: 0.1,
    bellGain: 0.06,
    bellEvery: 2,
    brightness: 2600,
  },
  dawn: {
    bpm: 72,
    key: 55,
    chords: [
      { root: 0, quality: 'add9' },
      { root: 7, quality: 'sus2' },
      { root: 5, quality: 'maj7' },
      { root: 9, quality: 'min7' },
    ],
    leadWave: 'sine',
    padWave: 'sine',
    bassWave: 'triangle',
    arpPattern: [0, 2, 1, 3, 2, 4, 3, 1],
    arpOctave: 1,
    arpGain: 0.06,
    padGain: 0.075,
    bassGain: 0.09,
    bellGain: 0.055,
    bellEvery: 2,
    brightness: 2600,
  },
};

const SCALE_MINOR = [0, 2, 3, 5, 7, 8, 10];
const SCALE_MAJOR = [0, 2, 4, 5, 7, 9, 11];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface AmbiencePreset {
  type: BiquadFilterType;
  freq: number;
  q: number;
  gain: number;
  lfoRate?: number;
  lfoDepth?: number;
  highpass?: number;
}

const AMBIENCE: Record<AmbienceId, AmbiencePreset | null> = {
  rain: { type: 'bandpass', freq: 2400, q: 0.4, gain: 0.16, highpass: 500, lfoRate: 0.13, lfoDepth: 0.03 },
  sea: { type: 'lowpass', freq: 520, q: 0.7, gain: 0.28, lfoRate: 0.09, lfoDepth: 0.14 },
  city: { type: 'lowpass', freq: 420, q: 0.5, gain: 0.2, lfoRate: 0.05, lfoDepth: 0.05 },
  cafe: { type: 'bandpass', freq: 820, q: 0.6, gain: 0.1, lfoRate: 0.21, lfoDepth: 0.03 },
  room: { type: 'lowpass', freq: 180, q: 0.5, gain: 0.12 },
  night: { type: 'lowpass', freq: 300, q: 0.4, gain: 0.14, lfoRate: 0.08, lfoDepth: 0.03 },
  crowd: { type: 'bandpass', freq: 650, q: 0.5, gain: 0.13, lfoRate: 0.17, lfoDepth: 0.05 },
  theater: { type: 'lowpass', freq: 140, q: 0.5, gain: 0.16 },
  silence: null,
};

export type SfxName =
  | 'click'
  | 'hover'
  | 'confirm'
  | 'back'
  | 'choice'
  | 'clue'
  | 'affection'
  | 'ending'
  | 'save'
  | 'error'
  | 'chapter'
  | 'open';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicMaster: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private ambienceBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private unlocked = false;
  private musicVolume = 0.6;
  private sfxVolume = 0.75;
  private muted = false;
  private currentTheme: MusicTheme | null = null;
  private currentAmbience: AmbienceId | null = null;
  private pendingTheme: MusicTheme | null = null;
  private pendingAmbience: AmbienceId | null = null;
  private schedulerTimer: number | null = null;
  private ambientNodes: { source: AudioBufferSourceNode; lfos: OscillatorNode[]; timer?: number } | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;
  private musicFilter: BiquadFilterNode | null = null;

  get isUnlocked(): boolean {
    return this.unlocked;
  }

  /** Must be called from a user gesture (click / key / touch). */
  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      try {
        this.ctx = new Ctor();
      } catch {
        return;
      }
      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(ctx.destination);
      this.musicMaster = ctx.createGain();
      this.musicMaster.gain.value = this.musicVolume;
      this.musicMaster.connect(this.master);
      this.ambienceBus = ctx.createGain();
      this.ambienceBus.gain.value = this.musicVolume * 0.9;
      this.ambienceBus.connect(this.master);
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = this.sfxVolume;
      this.sfxBus.connect(this.master);
      // 2 seconds of white noise, reused for ambience beds
      const length = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.unlocked = true;
    if (this.pendingTheme || this.currentTheme) {
      const theme = this.pendingTheme ?? this.currentTheme;
      this.pendingTheme = null;
      if (theme) {
        this.currentTheme = null;
        this.setMusic(theme);
      }
    }
    if (this.pendingAmbience || this.currentAmbience) {
      const amb = this.pendingAmbience ?? this.currentAmbience;
      this.pendingAmbience = null;
      if (amb) {
        this.currentAmbience = null;
        this.setAmbience(amb);
      }
    }
  }

  setVolumes(opts: { music?: number; sfx?: number; muted?: boolean }): void {
    if (opts.music !== undefined) this.musicVolume = opts.music;
    if (opts.sfx !== undefined) this.sfxVolume = opts.sfx;
    if (opts.muted !== undefined) this.muted = opts.muted;
    if (!this.ctx || !this.master || !this.musicMaster || !this.sfxBus || !this.ambienceBus) return;
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.08);
    this.musicMaster.gain.setTargetAtTime(this.musicVolume, now, 0.08);
    this.sfxBus.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, now, 0.05);
    this.ambienceBus.gain.setTargetAtTime(this.musicVolume * 0.9, now, 0.08);
  }

  setMusic(theme: MusicTheme | null): void {
    if (theme === this.currentTheme) return;
    if (!this.ctx || !this.unlocked) {
      this.currentTheme = theme;
      this.pendingTheme = theme;
      return;
    }
    this.currentTheme = theme;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // fade out + dispose previous bus
    if (this.musicBus && this.musicFilter) {
      const oldBus = this.musicBus;
      const oldFilter = this.musicFilter;
      oldBus.gain.cancelScheduledValues(now);
      oldBus.gain.setValueAtTime(oldBus.gain.value, now);
      oldBus.gain.linearRampToValueAtTime(0, now + 0.9);
      window.setTimeout(() => {
        try {
          oldBus.disconnect();
          oldFilter.disconnect();
        } catch {
          /* already gone */
        }
      }, 1400);
      this.musicBus = null;
      this.musicFilter = null;
    }
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (!theme) return;

    const spec = MUSIC[theme];
    const bus = ctx.createGain();
    bus.gain.value = 0;
    bus.gain.linearRampToValueAtTime(1, now + 1.4);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = spec.brightness;
    filter.Q.value = 0.5;
    bus.connect(filter);
    filter.connect(this.musicMaster!);
    this.musicBus = bus;
    this.musicFilter = filter;
    this.stepIndex = 0;
    this.nextStepTime = now + 0.12;

    // schedule ahead with a short interval so background throttling doesn't create gaps
    this.schedulerTimer = window.setInterval(() => this.scheduleMusic(), 90);
    this.scheduleMusic();
  }

  private scheduleMusic(): void {
    if (!this.ctx || !this.musicBus || !this.currentTheme) return;
    const spec = MUSIC[this.currentTheme];
    const ctx = this.ctx;
    const horizon = ctx.currentTime + 0.5;
    if (this.nextStepTime < ctx.currentTime - 0.3) {
      // tab was asleep — jump back to a safe point instead of flooding the scheduler
      this.nextStepTime = ctx.currentTime + 0.08;
    }
    const stepDur = 60 / spec.bpm / 2;
    let guard = 0;
    while (this.nextStepTime < horizon && guard++ < 16) {
      this.scheduleStep(spec, this.stepIndex, this.nextStepTime, stepDur);
      this.stepIndex += 1;
      this.nextStepTime += stepDur;
    }
  }

  private chordAt(spec: MusicSpec, bar: number): { chord: ChordSpec; index: number } {
    // expand chords by bar length so multi-bar chords work
    const expanded: ChordSpec[] = [];
    for (const chord of spec.chords) {
      const bars = chord.bar ?? 1;
      for (let i = 0; i < bars; i++) expanded.push(chord);
    }
    const idx = bar % expanded.length;
    return { chord: expanded[idx], index: bar };
  }

  private scheduleStep(spec: MusicSpec, step: number, time: number, stepDur: number): void {
    const bus = this.musicBus;
    const ctx = this.ctx;
    if (!bus || !ctx) return;
    const pos = step % 8;
    const bar = Math.floor(step / 8);
    const { chord } = this.chordAt(spec, bar);
    const intervals = QUALITY_INTERVALS[chord.quality];
    const chordRoot = spec.key + chord.root;

    if (pos === 0) {
      // Pad chord: soft, long attack
      for (const interval of intervals) {
        this.tone(bus, midiToFreq(chordRoot + interval), time, stepDur * 8 + 0.8, spec.padWave, spec.padGain, 0.9, 1.4);
      }
      // Bass
      this.tone(bus, midiToFreq(chordRoot - 12), time, stepDur * 7.2, spec.bassWave, spec.bassGain, 0.08, 0.9);
    }

    // Arpeggio
    const arp = spec.arpPattern[pos];
    if (arp !== null && arp !== undefined && spec.arpGain > 0) {
      const tones = intervals.length > 1 ? intervals.slice(0, Math.min(4, intervals.length)) : [0, 7, 12];
      const toneIndex = arp % tones.length;
      const octave = spec.arpOctave + Math.floor(arp / tones.length);
      const note = chordRoot + tones[toneIndex] + octave * 12;
      const accent = pos === 0 ? 1.25 : 1;
      this.tone(bus, midiToFreq(note), time, stepDur * 2.2, spec.leadWave, spec.arpGain * accent, 0.02, 0.5);
    }

    // Sparse bell melody every N bars
    if (spec.bellEvery > 0 && pos === 0 && bar % spec.bellEvery === 0) {
      const isMinor = chord.quality.includes('min');
      const scale = isMinor ? SCALE_MINOR : SCALE_MAJOR;
      const phrase = isMinor ? [0, 2, 4, 2] : [0, 2, 4, 3];
      phrase.forEach((degree, i) => {
        const semis = scale[degree % scale.length];
        const note = spec.key + 24 + semis;
        this.tone(bus, midiToFreq(note), time + i * stepDur * 2, stepDur * 3.2, 'sine', spec.bellGain, 0.015, 0.9);
      });
    }
  }

  private tone(
    dest: AudioNode,
    freq: number,
    time: number,
    duration: number,
    type: OscillatorType,
    gainValue: number,
    attack: number,
    release: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(gainValue, time + attack);
    gain.gain.setValueAtTime(gainValue, Math.max(time + attack, time + duration - release));
    gain.gain.linearRampToValueAtTime(0.0001, time + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + duration + 0.05);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        /* ignore */
      }
    };
  }

  setAmbience(ambience: AmbienceId | null): void {
    if (ambience === this.currentAmbience) return;
    if (!this.ctx || !this.unlocked) {
      this.currentAmbience = ambience;
      this.pendingAmbience = ambience;
      return;
    }
    this.currentAmbience = ambience;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    if (this.ambientNodes) {
      const { source, lfos, timer } = this.ambientNodes;
      try {
        source.stop(now + 0.9);
      } catch {
        /* ignore */
      }
      for (const lfo of lfos) {
        try {
          lfo.stop(now + 0.9);
        } catch {
          /* ignore */
        }
      }
      if (timer) window.clearInterval(timer);
      this.ambientNodes = null;
    }
    if (!ambience) return;
    const preset = AMBIENCE[ambience];
    if (!preset || !this.noiseBuffer || !this.ambienceBus) return;

    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    let last: AudioNode = source;
    if (preset.highpass) {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = preset.highpass;
      last.connect(hp);
      last = hp;
    }
    const filter = ctx.createBiquadFilter();
    filter.type = preset.type;
    filter.frequency.value = preset.freq;
    filter.Q.value = preset.q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(preset.gain, now + 1.2);
    last.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambienceBus);

    const lfos: OscillatorNode[] = [];
    if (preset.lfoRate && preset.lfoDepth) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = preset.lfoRate;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = preset.lfoDepth;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      lfo.start(now);
      lfos.push(lfo);
    }
    source.start(now);
    const handle: { source: AudioBufferSourceNode; lfos: OscillatorNode[]; timer?: number } = { source, lfos };

    // subtle extra textures for specific places
    if (ambience === 'night' || ambience === 'city') {
      handle.timer = window.setInterval(() => {
        if (!this.ctx || this.ctx.state !== 'running' || this.currentAmbience !== ambience) return;
        const t = this.ctx.currentTime + 0.05;
        if (ambience === 'night') {
          // distant cricket chirps
          for (let i = 0; i < 3; i++) this.tone(this.ambienceBus!, 3100 + Math.random() * 400, t + i * 0.14, 0.09, 'triangle', 0.012, 0.01, 0.05);
        } else {
          // far-away traffic hum
          this.tone(this.ambienceBus!, 70 + Math.random() * 30, t, 3.5, 'sine', 0.03, 1.4, 1.6);
        }
      }, ambience === 'night' ? 5200 : 7000);
    }
    this.ambientNodes = handle;
  }

  playSfx(name: SfxName): void {
    if (!this.ctx || !this.unlocked || !this.sfxBus) return;
    if (this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.01;
    const bus = this.sfxBus;
    switch (name) {
      case 'click':
        this.tone(bus, 660, t, 0.09, 'triangle', 0.12, 0.005, 0.07);
        break;
      case 'hover':
        this.tone(bus, 1100, t, 0.05, 'sine', 0.04, 0.005, 0.04);
        break;
      case 'confirm':
        this.tone(bus, 587, t, 0.14, 'sine', 0.14, 0.01, 0.1);
        this.tone(bus, 880, t + 0.08, 0.22, 'sine', 0.12, 0.01, 0.16);
        break;
      case 'back':
        this.tone(bus, 520, t, 0.12, 'sine', 0.1, 0.01, 0.09);
        this.tone(bus, 392, t + 0.07, 0.16, 'sine', 0.09, 0.01, 0.12);
        break;
      case 'open':
        this.tone(bus, 440, t, 0.12, 'sine', 0.1, 0.01, 0.09);
        this.tone(bus, 660, t + 0.07, 0.2, 'sine', 0.1, 0.01, 0.14);
        break;
      case 'choice':
        this.tone(bus, 523, t, 0.16, 'triangle', 0.13, 0.01, 0.1);
        this.tone(bus, 784, t + 0.09, 0.3, 'sine', 0.11, 0.01, 0.2);
        break;
      case 'clue':
        [880, 1174.7, 1568].forEach((f, i) => this.tone(bus, f, t + i * 0.09, 0.55, 'sine', 0.12, 0.008, 0.4));
        break;
      case 'affection':
        this.tone(bus, 659.3, t, 0.35, 'sine', 0.12, 0.02, 0.25);
        this.tone(bus, 880, t + 0.14, 0.5, 'sine', 0.11, 0.02, 0.35);
        break;
      case 'ending':
        [261.6, 329.6, 392, 523.3, 659.3].forEach((f, i) => this.tone(bus, f, t + i * 0.06, 2.8, 'sine', 0.085, 0.25, 1.4));
        [1046.5, 1318.5, 1568].forEach((f, i) => this.tone(bus, f, t + 0.5 + i * 0.16, 1.6, 'sine', 0.07, 0.02, 1.1));
        break;
      case 'save':
        this.tone(bus, 740, t, 0.12, 'sine', 0.11, 0.01, 0.08);
        this.tone(bus, 988, t + 0.09, 0.22, 'sine', 0.1, 0.01, 0.16);
        break;
      case 'error':
        this.tone(bus, 196, t, 0.18, 'sawtooth', 0.06, 0.01, 0.12);
        break;
      case 'chapter':
        this.tone(bus, 110, t, 2.4, 'sine', 0.2, 0.02, 1.8);
        this.tone(bus, 220, t + 0.04, 2.0, 'sine', 0.08, 0.05, 1.4);
        this.tone(bus, 659.3, t + 0.18, 2.4, 'sine', 0.07, 0.02, 1.8);
        break;
    }
  }
}

export const audio = new AudioEngine();
