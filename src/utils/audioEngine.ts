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

class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private guitarBus: GainNode | null = null;
  private melodyTimers: number[] = [];
  private htmlAudio: HTMLAudioElement | null = null;
  private currentPreviewUrl: string | null = null;

  private ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.7;
      this.masterGain.connect(this.ctx.destination);

      // Acoustic guitar wooden soundbox EQ bus
      const bodyPeak = this.ctx.createBiquadFilter();
      bodyPeak.type = 'peaking';
      bodyPeak.frequency.value = 118;
      bodyPeak.Q.value = 1.3;
      bodyPeak.gain.value = 4.2;

      const midDip = this.ctx.createBiquadFilter();
      midDip.type = 'peaking';
      midDip.frequency.value = 460;
      midDip.Q.value = 1.0;
      midDip.gain.value = -2.4;

      const warmRolloff = this.ctx.createBiquadFilter();
      warmRolloff.type = 'lowpass';
      warmRolloff.frequency.value = 3600;
      warmRolloff.Q.value = 0.7;

      this.guitarBus = this.ctx.createGain();
      this.guitarBus.gain.value = 0.85;

      this.guitarBus.connect(bodyPeak);
      bodyPeak.connect(midDip);
      midDip.connect(warmRolloff);
      warmRolloff.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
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
    if (this.htmlAudio) {
      this.htmlAudio.volume = safeVol;
      this.htmlAudio.muted = muted;
    }
    if (!this.masterGain || !this.ctx) return;
    this.masterGain.gain.setTargetAtTime(Math.max(0.0001, safeVol * 0.85), this.ctx.currentTime, 0.03);
  }

  public playPreviewStream(url: string, volume = 0.75, muted = false): boolean {
    if (typeof window === 'undefined' || !url) return false;
    if (!this.htmlAudio) {
      this.htmlAudio = new Audio();
      this.htmlAudio.crossOrigin = 'anonymous';
    }
    if (this.currentPreviewUrl !== url) {
      this.currentPreviewUrl = url;
      this.htmlAudio.src = url;
      this.htmlAudio.currentTime = 0;
    }
    this.htmlAudio.volume = muted ? 0 : Math.max(0, Math.min(1, volume));
    this.htmlAudio.muted = muted;
    void this.htmlAudio.play().catch(() => {});
    return true;
  }

  public pausePreviewStream() {
    if (this.htmlAudio && !this.htmlAudio.paused) {
      this.htmlAudio.pause();
    }
  }

  public stopPreviewStream() {
    if (this.htmlAudio) {
      this.htmlAudio.pause();
      this.htmlAudio.currentTime = 0;
    }
    this.currentPreviewUrl = null;
  }

  public seekPreviewStream(sec: number) {
    if (this.htmlAudio && this.htmlAudio.duration && !Number.isNaN(this.htmlAudio.duration)) {
      this.htmlAudio.currentTime = Math.min(sec, Math.max(0, this.htmlAudio.duration - 0.5));
    }
  }

  public isPlayingStream(): boolean {
    return Boolean(this.htmlAudio && !this.htmlAudio.paused && this.currentPreviewUrl);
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
}

export const audioEngine = new StudioAudioEngine();
