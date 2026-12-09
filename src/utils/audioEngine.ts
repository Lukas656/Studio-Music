import { getChordFrequencies, noteToSemitone } from './chords';
import { StaffNote } from '../types/studio';

function pitchToFrequency(pitch: string): number {
  const match = pitch.trim().match(/^([A-G][#b]?)(\d)$/);
  if (!match) return 440;
  const [, note, octStr] = match;
  const semi = noteToSemitone(note);
  const octave = Number(octStr);
  const midi = (octave + 1) * 12 + semi;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private melodyTimers: number[] = [];
  private htmlAudio: HTMLAudioElement | null = null;
  private currentPreviewUrl: string | null = null;

  private ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.25;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setVolume(volume: number, muted = false) {
    const safeVol = muted ? 0 : Math.max(0, Math.min(1, volume));
    if (this.htmlAudio) {
      this.htmlAudio.volume = safeVol;
      this.htmlAudio.muted = muted;
    }
    if (!this.masterGain || !this.ctx) return;
    this.masterGain.gain.setTargetAtTime(safeVol * 0.35, this.ctx.currentTime, 0.03);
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

  public playChord(chordName: string, durationSec = 1.25) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const freqs = getChordFrequencies(chordName);
    const now = ctx.currentTime;

    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1900, now);

      const strumDelay = i * 0.028;
      noteGain.gain.setValueAtTime(0.0001, now + strumDelay);
      noteGain.gain.linearRampToValueAtTime(i === 0 ? 0.22 : 0.14, now + strumDelay + 0.04);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + strumDelay + durationSec);

      osc.connect(filter);
      filter.connect(noteGain);
      noteGain.connect(this.masterGain!);

      osc.start(now + strumDelay);
      osc.stop(now + strumDelay + durationSec + 0.05);
    });
  }

  public playNote(pitch: string, durationSec = 0.55) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const freq = pitchToFrequency(pitch);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + durationSec + 0.05);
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
        this.playNote(n.pitch, Math.max(0.28, durMs / 1000));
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
