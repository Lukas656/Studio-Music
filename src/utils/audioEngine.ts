import { getGuitarVoicing, noteToSemitone } from './chords';
import { StaffNote } from '../types/studio';

// Standard acoustic guitar (violão) open string MIDI numbers: E2, A2, D3, G3, B3, E4
const OPEN_GUITAR_MIDI = [40, 45, 50, 55, 59, 64];

function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function pitchToFrequency(pitch: string): number {
  const clean = pitch.trim();
  const withOctave = clean.match(/^([A-G][#b]?)(\d)$/);
  if (withOctave) {
    const [, note, octStr] = withOctave;
    const semi = noteToSemitone(note);
    const octave = Number(octStr);
    return midiToFrequency((octave + 1) * 12 + semi);
  }

  // Note name without octave (e.g., clicked inside chord diagram notes "C", "F#", "Bb")
  const noteOnly = clean.match(/^([A-G][#b]?)$/);
  if (noteOnly) {
    const semi = noteToSemitone(noteOnly[1]);
    // Place naturally in the violão sweet range (G2..F#3 or C3..B3 -> MIDI 48..59)
    return midiToFrequency(48 + semi);
  }

  return 196; // G3 fallback
}

function getGuitarChordFrequencies(chordName: string): number[] {
  const voicing = getGuitarVoicing(chordName);
  const freqs: number[] = [];
  voicing.frets.slice(0, 6).forEach((fret, stringIdx) => {
    if (fret === 'x') return;
    const midi = OPEN_GUITAR_MIDI[stringIdx] + Number(fret);
    freqs.push(midiToFrequency(midi));
  });
  return freqs.length > 0 ? freqs : [midiToFrequency(48), midiToFrequency(52), midiToFrequency(55)];
}

/**
 * Generates an interpolated Karplus-Strong plucked acoustic guitar (violão) string AudioBuffer.
 * Uses fractional delay interpolation for accurate tuning across all frets and strings.
 */
function createPluckedGuitarBuffer(
  ctx: AudioContext,
  freq: number,
  durationSec: number,
  brightness = 0.55
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const totalSamples = Math.max(Math.floor(sampleRate * durationSec), sampleRate / 2);
  const buffer = ctx.createBuffer(1, totalSamples, sampleRate);
  const data = buffer.getChannelData(0);

  const clampedFreq = Math.max(70, Math.min(1300, freq));
  const period = sampleRate / clampedFreq;
  const pInt = Math.max(2, Math.floor(period));
  const frac = period - pInt;

  // Initial pluck burst: softened noise + subtle finger/pick body impulse
  let prevNoise = 0;
  for (let i = 0; i <= pInt + 2 && i < totalSamples; i++) {
    const white = Math.random() * 2 - 1;
    // Low-pass smooth the initial excitation for warm acoustic nylon/steel tone
    const smoothed = prevNoise * (1 - brightness * 0.55) + white * (brightness * 0.55);
    prevNoise = smoothed;
    // Slight thumb fundamental thump in the first period
    const thumb = Math.sin((2 * Math.PI * i) / period) * 0.25;
    data[i] = Math.max(-1, Math.min(1, smoothed * 0.85 + thumb));
  }

  // Higher strings decay slightly faster; bass strings ring longer
  const damping = 0.9968 - Math.min(0.0075, Math.max(0, (clampedFreq - 82) / 110000));

  for (let i = pInt + 2; i < totalSamples; i++) {
    const a = (1 - frac) * data[i - pInt] + frac * data[i - pInt - 1];
    const b = (1 - frac) * data[i - pInt - 1] + frac * data[i - pInt - 2];
    data[i] = damping * 0.5 * (a + b);
  }

  // Smooth tail fade-out on the last 40ms to prevent clicks
  const fadeSamples = Math.min(Math.floor(sampleRate * 0.04), totalSamples);
  for (let k = 0; k < fadeSamples; k++) {
    const idx = totalSamples - 1 - k;
    data[idx] *= k / fadeSamples;
  }

  return buffer;
}

export type PadTexture = 'warm' | 'worship' | 'deep';

interface ActivePadVoice {
  gain: GainNode;
  filter: BiquadFilterNode;
  oscillators: OscillatorNode[];
  panners: StereoPannerNode[];
  lfo: OscillatorNode;
  cleanupTimer: number | null;
}

/**
 * Generates a smooth stereo hall/ambient impulse response for lush worship pads.
 */
function createAmbientReverbImpulse(
  ctx: AudioContext,
  durationSec = 2.6,
  decay = 2.8
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const impulse = ctx.createBuffer(2, length, sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const channelData = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // Soft fade-in over first ~20ms to avoid pre-delay slap
      const fadeIn = Math.min(1, i / (sampleRate * 0.022));
      const envelope = fadeIn * Math.pow(1 - t, decay);
      const white = Math.random() * 2 - 1;
      // Gentle low-pass damping so tail stays silky and warm
      lp = lp * 0.72 + white * 0.28;
      channelData[i] = lp * envelope;
    }
  }
  return impulse;
}

class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private guitarBus: GainNode | null = null;
  private padBus: GainNode | null = null;
  private padLowShelf: BiquadFilterNode | null = null;
  private padMudCut: BiquadFilterNode | null = null;
  private padVocalDip: BiquadFilterNode | null = null;
  private padAirShelf: BiquadFilterNode | null = null;
  private padDryGain: GainNode | null = null;
  private padWetGain: GainNode | null = null;
  private padMasterGain: GainNode | null = null;
  private activePadVoice: ActivePadVoice | null = null;
  private padState: { playing: boolean; key: string; volume: number; texture: PadTexture } = {
    playing: false,
    key: 'C',
    volume: 0.55,
    texture: 'warm',
  };
  private melodyTimers: number[] = [];
  private bgKeepAliveAudio: HTMLAudioElement | null = null;
  private bgKeepAliveUrl: string | null = null;

  private ensureSilentWavUrl(): string | null {
    if (typeof window === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
      return null;
    }
    if (this.bgKeepAliveUrl) return this.bgKeepAliveUrl;

    // Generate a tiny 1-second 8kHz mono silent PCM WAV to keep mobile/background MediaSession active
    const sampleRate = 8000;
    const numSamples = sampleRate;
    const dataSize = numSamples * 2;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    const writeStr = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    const blob = new Blob([buffer], { type: 'audio/wav' });
    this.bgKeepAliveUrl = URL.createObjectURL(blob);
    return this.bgKeepAliveUrl;
  }

  private ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Master soft-knee compressor/limiter so PAD + guitar + melody never clip
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 3.2;
      compressor.attack.value = 0.015;
      compressor.release.value = 0.24;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.78;
      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);

      // Acoustic guitar wooden soundbox EQ bus (clean sub rumble + boxiness + warm silk top)
      const guitarHpf = this.ctx.createBiquadFilter();
      guitarHpf.type = 'highpass';
      guitarHpf.frequency.value = 78;
      guitarHpf.Q.value = 0.7;

      const bodyPeak = this.ctx.createBiquadFilter();
      bodyPeak.type = 'peaking';
      bodyPeak.frequency.value = 122;
      bodyPeak.Q.value = 1.2;
      bodyPeak.gain.value = 3.0;

      const midDip = this.ctx.createBiquadFilter();
      midDip.type = 'peaking';
      midDip.frequency.value = 335;
      midDip.Q.value = 1.15;
      midDip.gain.value = -3.4;

      const presencePeak = this.ctx.createBiquadFilter();
      presencePeak.type = 'peaking';
      presencePeak.frequency.value = 2150;
      presencePeak.Q.value = 0.9;
      presencePeak.gain.value = 1.4;

      const warmRolloff = this.ctx.createBiquadFilter();
      warmRolloff.type = 'lowpass';
      warmRolloff.frequency.value = 4600;
      warmRolloff.Q.value = 0.65;

      this.guitarBus = this.ctx.createGain();
      this.guitarBus.gain.value = 0.85;

      this.guitarBus.connect(guitarHpf);
      guitarHpf.connect(bodyPeak);
      bodyPeak.connect(midDip);
      midDip.connect(presencePeak);
      presencePeak.connect(warmRolloff);
      warmRolloff.connect(this.masterGain);

      // Dedicated PAD Mastering EQ & Ambience Bus
      this.padBus = this.ctx.createGain();
      this.padBus.gain.value = 1.0;

      // Remove sub-rumble that muddies phone/laptop speakers and clashes with bass
      const padHpf = this.ctx.createBiquadFilter();
      padHpf.type = 'highpass';
      padHpf.frequency.value = 62;
      padHpf.Q.value = 0.7;

      this.padLowShelf = this.ctx.createBiquadFilter();
      this.padLowShelf.type = 'lowshelf';
      this.padLowShelf.frequency.value = 135;

      // Carve low-mid mud (290Hz) so vocals and acoustic guitar stay crisp in front
      this.padMudCut = this.ctx.createBiquadFilter();
      this.padMudCut.type = 'peaking';
      this.padMudCut.frequency.value = 290;
      this.padMudCut.Q.value = 1.1;
      this.padMudCut.gain.value = -4.5;

      // Slight dip around 1.65kHz so the pad wraps behind the lead voice without masking
      this.padVocalDip = this.ctx.createBiquadFilter();
      this.padVocalDip.type = 'peaking';
      this.padVocalDip.frequency.value = 1650;
      this.padVocalDip.Q.value = 0.9;
      this.padVocalDip.gain.value = -1.8;

      this.padAirShelf = this.ctx.createBiquadFilter();
      this.padAirShelf.type = 'highshelf';
      this.padAirShelf.frequency.value = 4200;

      // Parallel Dry / Algorithmic Stereo Reverb blend
      this.padDryGain = this.ctx.createGain();
      this.padWetGain = this.ctx.createGain();
      const reverb = this.ctx.createConvolver();
      reverb.buffer = createAmbientReverbImpulse(this.ctx, 2.5, 2.7);

      this.padMasterGain = this.ctx.createGain();
      this.padMasterGain.gain.value = this.padState.volume * 0.48;

      this.padBus.connect(padHpf);
      padHpf.connect(this.padLowShelf);
      this.padLowShelf.connect(this.padMudCut);
      this.padMudCut.connect(this.padVocalDip);
      this.padVocalDip.connect(this.padAirShelf);

      this.padAirShelf.connect(this.padDryGain);
      this.padAirShelf.connect(reverb);
      reverb.connect(this.padWetGain);

      this.padDryGain.connect(this.padMasterGain);
      this.padWetGain.connect(this.padMasterGain);
      this.padMasterGain.connect(this.masterGain);

      this.applyPadTextureEq(this.padState.texture);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private applyPadTextureEq(texture: PadTexture) {
    if (!this.ctx || !this.padLowShelf || !this.padAirShelf || !this.padDryGain || !this.padWetGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const preset =
      texture === 'worship'
        ? { lowDb: -1.0, airDb: 2.6, dry: 0.68, wet: 0.42 }
        : texture === 'deep'
        ? { lowDb: 2.4, airDb: -2.5, dry: 0.78, wet: 0.28 }
        : { lowDb: 0.9, airDb: 0.6, dry: 0.74, wet: 0.34 };

    this.padLowShelf.gain.setTargetAtTime(preset.lowDb, now, 0.12);
    this.padAirShelf.gain.setTargetAtTime(preset.airDb, now, 0.12);
    this.padDryGain.gain.setTargetAtTime(preset.dry, now, 0.12);
    this.padWetGain.gain.setTargetAtTime(preset.wet, now, 0.12);
  }

  private triggerGuitarString(
    freq: number,
    startOffsetSec = 0,
    durationSec = 1.5,
    gainLevel = 0.42,
    brightness = 0.56
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.guitarBus) return;

    const now = ctx.currentTime + startOffsetSec;
    const buffer = createPluckedGuitarBuffer(ctx, freq, durationSec, brightness);
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const stringGain = ctx.createGain();
    stringGain.gain.setValueAtTime(gainLevel, now);
    stringGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    source.connect(stringGain);
    stringGain.connect(this.guitarBus);

    source.start(now);
    source.stop(now + durationSec + 0.02);
  }

  public setVolume(volume: number, muted = false) {
    const safeVol = muted ? 0 : Math.max(0, Math.min(1, volume));
    if (!this.masterGain || !this.ctx) return;
    this.masterGain.gain.setTargetAtTime(Math.max(0.0001, safeVol * 0.85), this.ctx.currentTime, 0.03);
  }

  public startBackgroundSession() {
    if (typeof window === 'undefined') return;
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    const url = this.ensureSilentWavUrl();
    if (!url) return;
    if (!this.bgKeepAliveAudio) {
      const audio = new Audio(url);
      audio.loop = true;
      audio.volume = 0.001;
      audio.setAttribute('playsinline', 'true');
      audio.setAttribute('webkit-playsinline', 'true');
      this.bgKeepAliveAudio = audio;
    }
    if (this.bgKeepAliveAudio.paused) {
      void this.bgKeepAliveAudio.play().catch(() => {});
    }
  }

  public pauseBackgroundSession() {
    if (this.bgKeepAliveAudio && !this.bgKeepAliveAudio.paused) {
      this.bgKeepAliveAudio.pause();
    }
  }

  public stopBackgroundSession() {
    if (this.bgKeepAliveAudio) {
      this.bgKeepAliveAudio.pause();
      this.bgKeepAliveAudio.currentTime = 0;
    }
  }

  /**
   * Strums an acoustic guitar (violão) voicing across the 6 strings using actual fretboard positions.
   */
  public playChord(chordName: string, durationSec = 1.9) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const freqs = getGuitarChordFrequencies(chordName);
    freqs.forEach((freq, idx) => {
      const strumDelay = idx * 0.032; // natural thumb-to-fingers acoustic strum
      const isBass = idx === 0;
      const gainLevel = isBass ? 0.44 : 0.34 - idx * 0.02;
      const brightness = isBass ? 0.46 : 0.58 + idx * 0.03;
      this.triggerGuitarString(freq, strumDelay, durationSec, gainLevel, brightness);
    });
  }

  /**
   * Plucks a single acoustic guitar (violão) note (supports pitches like 'G4', 'F#4' or note names like 'C', 'D#').
   */
  public playNote(pitch: string, durationSec = 1.1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const freq = pitchToFrequency(pitch);
    this.triggerGuitarString(freq, 0, Math.max(0.75, durationSec), 0.52, 0.55);
  }

  public stopMelody() {
    this.melodyTimers.forEach((id) => window.clearTimeout(id));
    this.melodyTimers = [];
  }

  public playMelody(
    notes: StaffNote[],
    bpm = 80,
    onNoteStep?: (index: number | null) => void
  ) {
    this.stopMelody();
    const beatMs = (60 / Math.max(40, bpm)) * 1000;
    const durationMult: Record<StaffNote['duration'], number> = {
      e: 0.5,
      q: 1,
      h: 2,
      w: 3.2,
    };

    let elapsed = 0;
    notes.forEach((n, idx) => {
      const durMs = beatMs * (durationMult[n.duration] || 1);
      const timer = window.setTimeout(() => {
        onNoteStep?.(idx);
        this.playNote(n.pitch, Math.max(0.55, durMs / 1000 + 0.25));
      }, elapsed);
      this.melodyTimers.push(timer);
      elapsed += durMs;
    });

    const endTimer = window.setTimeout(() => {
      onNoteStep?.(null);
    }, elapsed + 100);
    this.melodyTimers.push(endTimer);
  }

  public playClick(accent = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 1120 : 780, now);

    gain.gain.setValueAtTime(accent ? 0.08 : 0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.06);
  }

  private disposePadVoice(voice: ActivePadVoice, fadeSec = 0.75) {
    const ctx = this.ctx;
    if (!ctx) return;
    if (voice.cleanupTimer !== null) {
      window.clearTimeout(voice.cleanupTimer);
    }
    const now = ctx.currentTime;
    try {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(Math.max(0.0001, voice.gain.gain.value), now);
      voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
    } catch {
      // ignore gain automation errors
    }
    voice.cleanupTimer = window.setTimeout(() => {
      voice.oscillators.forEach((osc) => {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // ignore
        }
      });
      try {
        voice.lfo.stop();
        voice.lfo.disconnect();
        voice.panners.forEach((p) => p.disconnect());
        voice.filter.disconnect();
        voice.gain.disconnect();
      } catch {
        // ignore
      }
    }, Math.round((fadeSec + 0.12) * 1000));
  }

  private spawnPadVoice(key: string, texture: PadTexture) {
    const ctx = this.ensureContext();
    if (!ctx || !this.padBus) return;

    this.applyPadTextureEq(texture);

    const rootMatch = key.trim().match(/^([A-G][#b]?)/);
    const semi = noteToSemitone(rootMatch?.[1] || 'C');
    // Center root nicely in C3..B3 (MIDI 48..59) so sub is C2..B2 (65..123Hz)
    const coreMidi = 48 + semi;

    const voiceGain = ctx.createGain();
    const now = ctx.currentTime;
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.exponentialRampToValueAtTime(1.0, now + 1.05);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const baseCutoff = texture === 'worship' ? 1480 : texture === 'deep' ? 540 : 900;
    filter.frequency.setValueAtTime(baseCutoff, now);
    filter.Q.setValueAtTime(0.55, now);

    // Subtle slow filter breathing (0.12 Hz) for living ambient motion
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.12, now);
    lfoGain.gain.setValueAtTime(texture === 'worship' ? 240 : 135, now);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);

    voiceGain.connect(filter);
    filter.connect(this.padBus);

    // Open fifth + octave stereo harmonic layers (no 3rd so pad fits major, minor, sus & slash chords)
    const layers: Array<{
      midi: number;
      detune: number;
      type: OscillatorType;
      gain: number;
      pan: number;
    }> = [
      // Centered sub octave foundation (tight and non-boomy)
      { midi: coreMidi - 12, detune: 0, type: 'sine', gain: texture === 'deep' ? 0.36 : 0.25, pan: 0 },
      // Wide detuned root pair
      { midi: coreMidi, detune: -7, type: texture === 'deep' ? 'triangle' : 'sawtooth', gain: 0.16, pan: -0.45 },
      { midi: coreMidi, detune: 7, type: 'triangle', gain: 0.2, pan: 0.45 },
      // Wide perfect 5th chorus
      { midi: coreMidi + 7, detune: -5, type: 'triangle', gain: texture === 'deep' ? 0.13 : 0.16, pan: -0.58 },
      { midi: coreMidi + 7, detune: 6, type: 'sine', gain: 0.15, pan: 0.58 },
      // Balanced octave pair
      { midi: coreMidi + 12, detune: -3, type: 'sine', gain: texture === 'deep' ? 0.05 : 0.1, pan: -0.25 },
      { midi: coreMidi + 12, detune: 4, type: 'sine', gain: texture === 'deep' ? 0.05 : 0.1, pan: 0.25 },
    ];

    if (texture === 'worship') {
      // Airy stereo shimmer (5th + octave and 9th)
      layers.push({ midi: coreMidi + 19, detune: -6, type: 'sine', gain: 0.05, pan: -0.68 });
      layers.push({ midi: coreMidi + 14, detune: 5, type: 'sine', gain: 0.035, pan: 0.68 });
    }

    const oscillators: OscillatorNode[] = [];
    const panners: StereoPannerNode[] = [];
    for (const layer of layers) {
      const osc = ctx.createOscillator();
      const lGain = ctx.createGain();
      osc.type = layer.type;
      osc.frequency.setValueAtTime(midiToFrequency(layer.midi), now);
      osc.detune.setValueAtTime(layer.detune, now);
      lGain.gain.setValueAtTime(layer.gain, now);
      osc.connect(lGain);

      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(layer.pan, now);
        lGain.connect(panner);
        panner.connect(voiceGain);
        panners.push(panner);
      } else {
        lGain.connect(voiceGain);
      }

      osc.start(now);
      oscillators.push(osc);
    }

    const previous = this.activePadVoice;
    this.activePadVoice = {
      gain: voiceGain,
      filter,
      oscillators,
      panners,
      lfo,
      cleanupTimer: null,
    };

    if (previous) {
      this.disposePadVoice(previous, 0.95);
    }
  }

  public startPad(key: string, options?: { volume?: number; texture?: PadTexture }) {
    if (options?.volume !== undefined) {
      this.padState.volume = Math.max(0, Math.min(1, options.volume));
    }
    if (options?.texture) {
      this.padState.texture = options.texture;
    }
    this.padState.key = key || 'C';
    this.padState.playing = true;

    const ctx = this.ensureContext();
    if (ctx && this.padMasterGain) {
      this.padMasterGain.gain.setTargetAtTime(
        Math.max(0.0001, this.padState.volume * 0.48),
        ctx.currentTime,
        0.06
      );
    }
    this.spawnPadVoice(this.padState.key, this.padState.texture);
  }

  public setPadKey(key: string) {
    const clean = key || 'C';
    if (this.padState.key === clean && this.padState.playing) return;
    this.padState.key = clean;
    if (this.padState.playing) {
      this.spawnPadVoice(clean, this.padState.texture);
    }
  }

  public setPadTexture(texture: PadTexture) {
    if (this.padState.texture === texture) return;
    this.padState.texture = texture;
    this.applyPadTextureEq(texture);
    if (this.padState.playing) {
      this.spawnPadVoice(this.padState.key, texture);
    }
  }

  public setPadVolume(volume: number) {
    const clamped = Math.max(0, Math.min(1, volume));
    this.padState.volume = clamped;
    if (this.ctx && this.padMasterGain) {
      this.padMasterGain.gain.setTargetAtTime(
        Math.max(0.0001, clamped * 0.48),
        this.ctx.currentTime,
        0.05
      );
    }
  }

  public stopPad() {
    this.padState.playing = false;
    if (this.activePadVoice) {
      this.disposePadVoice(this.activePadVoice, 0.7);
      this.activePadVoice = null;
    }
  }

  public isPadPlaying(): boolean {
    return this.padState.playing;
  }
}

export const audioEngine = new StudioAudioEngine();
