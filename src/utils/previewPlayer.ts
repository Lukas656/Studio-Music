export interface PreviewControllerCallbacks {
  onDuration?: (durationSec: number) => void;
  onTimeUpdate?: (currentSec: number) => void;
  onEnded?: () => void;
  onError?: () => void;
}

class StudioPreviewPlayer {
  private audio: HTMLAudioElement | null = null;
  private activeUrl: string | null = null;
  private callbacks: PreviewControllerCallbacks = {};
  private volume = 0.75;
  private muted = false;
  private loadToken = 0;

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      return null;
    }
    if (!this.audio) {
      const el = new Audio();
      el.preload = 'auto';
      el.setAttribute('playsinline', 'true');
      el.setAttribute('webkit-playsinline', 'true');

      el.addEventListener('loadedmetadata', () => {
        if (!this.activeUrl) return;
        const dur = Number.isFinite(el.duration) && el.duration > 0 ? Math.round(el.duration) : 30;
        this.callbacks.onDuration?.(dur);
      });

      el.addEventListener('timeupdate', () => {
        if (!this.activeUrl) return;
        this.callbacks.onTimeUpdate?.(el.currentTime || 0);
      });

      el.addEventListener('ended', () => {
        if (!this.activeUrl) return;
        this.callbacks.onEnded?.();
      });

      el.addEventListener('error', () => {
        if (!this.activeUrl) return;
        this.callbacks.onError?.();
      });

      this.audio = el;
    }
    return this.audio;
  }

  private applyVolume() {
    if (!this.audio) return;
    this.audio.muted = this.muted;
    this.audio.volume = this.muted ? 0 : Math.max(0, Math.min(1, this.volume));
  }

  public async loadAndPlay(
    url: string,
    volume: number,
    muted: boolean,
    callbacks: PreviewControllerCallbacks,
    startSec = 0
  ): Promise<boolean> {
    const cleanUrl = url.trim();
    if (!cleanUrl) return false;

    const el = this.ensureAudio();
    if (!el) return false;

    const token = ++this.loadToken;
    this.callbacks = callbacks;
    this.volume = volume;
    this.muted = muted;
    this.applyVolume();

    const safeStart = Math.max(0, Math.min(29, startSec));
    const sameUrl = this.activeUrl === cleanUrl && el.src === cleanUrl;
    this.activeUrl = cleanUrl;

    try {
      if (!sameUrl) {
        el.pause();
        el.src = cleanUrl;
        el.load();
      }

      if (safeStart > 0) {
        if (el.readyState >= 1) {
          el.currentTime = Math.min(safeStart, el.duration || safeStart);
        } else {
          const onMeta = () => {
            el.removeEventListener('loadedmetadata', onMeta);
            if (token !== this.loadToken || this.activeUrl !== cleanUrl) return;
            try {
              el.currentTime = Math.min(safeStart, el.duration || safeStart);
            } catch {
              // ignore seek error before ready
            }
          };
          el.addEventListener('loadedmetadata', onMeta);
        }
      } else if (sameUrl) {
        el.currentTime = 0;
      }

      await el.play();
      return token === this.loadToken;
    } catch {
      return false;
    }
  }

  public play() {
    if (!this.audio || !this.activeUrl) return;
    this.applyVolume();
    void this.audio.play().catch(() => {});
  }

  public pause() {
    if (!this.audio) return;
    try {
      this.audio.pause();
    } catch {
      // ignore
    }
  }

  public stop() {
    this.loadToken += 1;
    this.activeUrl = null;
    this.callbacks = {};
    if (!this.audio) return;
    try {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
    } catch {
      // ignore
    }
  }

  public seekTo(sec: number) {
    if (!this.audio || !this.activeUrl) return;
    try {
      const maxDur = Number.isFinite(this.audio.duration) && this.audio.duration > 0 ? this.audio.duration : 30;
      this.audio.currentTime = Math.max(0, Math.min(maxDur, sec));
    } catch {
      // ignore
    }
  }

  public setVolume(volume: number, muted: boolean) {
    this.volume = volume;
    this.muted = muted;
    this.applyVolume();
  }

  public getCurrentTime(): number {
    if (!this.audio || !this.activeUrl) return 0;
    return this.audio.currentTime || 0;
  }

  public getDuration(): number {
    if (!this.audio || !this.activeUrl) return 0;
    return Number.isFinite(this.audio.duration) && this.audio.duration > 0
      ? this.audio.duration
      : 30;
  }

  public isActive(): boolean {
    return Boolean(this.activeUrl && this.audio);
  }

  public getActiveUrl(): string | null {
    return this.activeUrl;
  }
}

export const previewPlayer = new StudioPreviewPlayer();
