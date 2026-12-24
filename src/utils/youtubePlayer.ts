interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  loadVideoById: (videoId: string | { videoId: string; startSeconds?: number }) => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    element: string | HTMLElement,
    options: {
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (ev: { target: YTPlayerInstance }) => void;
        onStateChange?: (ev: { data: number; target: YTPlayerInstance }) => void;
        onError?: (ev: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
  };
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface YoutubeControllerCallbacks {
  onDuration?: (durationSec: number) => void;
  onEnded?: () => void;
  onError?: (code: number) => void;
  onStateChange?: (state: 'playing' | 'paused' | 'buffering') => void;
}

export interface InlineYoutubeCallbacks {
  onPlay?: () => void;
  onPause?: () => void;
  onError?: (code: number) => void;
}

class StudioYoutubePlayer {
  private player: YTPlayerInstance | null = null;
  private apiPromise: Promise<YTGlobal> | null = null;
  private isReady = false;
  private activeVideoId: string | null = null;
  private activeSlotId = 'studio-yt-player-slot';
  private callbacks: YoutubeControllerCallbacks = {};
  private pendingVolume = 75;
  private pendingMuted = false;
  private pendingStartSec = 0;

  // Inline SongPage YouTube embed controller for mutual play/pause sync
  private inlinePlayer: YTPlayerInstance | null = null;
  private inlineReady = false;
  private inlineMountId = 0;
  private inlineCallbacks: InlineYoutubeCallbacks = {};

  private loadApi(): Promise<YTGlobal> {
    if (typeof window === 'undefined') {
      return Promise.reject(new Error('Window unavailable'));
    }
    if (window.YT?.Player) {
      return Promise.resolve(window.YT);
    }
    if (this.apiPromise) return this.apiPromise;

    this.apiPromise = new Promise<YTGlobal>((resolve) => {
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevReady?.();
        if (window.YT) resolve(window.YT);
      };

      const existing = document.querySelector('script[src*="youtube.com/iframe_api"]');
      if (!existing) {
        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.async = true;
        document.head.appendChild(script);
      }
    });

    return this.apiPromise;
  }

  public async loadAndPlay(
    videoId: string,
    volume: number,
    muted: boolean,
    callbacks: YoutubeControllerCallbacks,
    startSec = 0,
    slotId = 'studio-yt-player-slot'
  ): Promise<boolean> {
    this.pauseInline();
    this.callbacks = callbacks;
    this.pendingVolume = Math.round(Math.max(0, Math.min(1, volume)) * 100);
    this.pendingMuted = muted;
    this.pendingStartSec = Math.max(0, Math.floor(startSec));

    try {
      const YT = await this.loadApi();
      let host = document.getElementById(slotId);
      if (!host) {
        for (let attempt = 0; attempt < 15; attempt++) {
          await new Promise((resolve) => window.setTimeout(resolve, 100));
          host = document.getElementById(slotId);
          if (host) break;
        }
      }
      if (!host) return false;

      if (this.player && this.activeSlotId !== slotId) {
        try {
          this.player.destroy();
        } catch {
          // ignore
        }
        this.player = null;
        this.isReady = false;
      }

      if (this.player && this.isReady) {
        if (this.activeVideoId !== videoId) {
          this.activeVideoId = videoId;
          if (this.pendingStartSec > 0) {
            this.player.loadVideoById({ videoId, startSeconds: this.pendingStartSec });
          } else {
            this.player.loadVideoById(videoId);
          }
        } else {
          if (this.pendingStartSec > 0) {
            this.player.seekTo(this.pendingStartSec, true);
          }
          this.player.playVideo();
        }
        this.pendingStartSec = 0;
        this.applyVolume();
        return true;
      }

      if (this.player && !this.isReady) {
        try {
          this.player.destroy();
        } catch {
          // ignore
        }
        this.player = null;
      }

      this.activeSlotId = slotId;
      this.activeVideoId = videoId;
      this.player = new YT.Player(slotId, {
        width: '100%',
        height: '100%',
        videoId,
        playerVars: {
          autoplay: 1,
          controls: 1,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          enablejsapi: 1,
          origin: window.location.origin,
          ...(this.pendingStartSec > 0 ? { start: this.pendingStartSec } : {}),
        },
        events: {
          onReady: (ev) => {
            this.isReady = true;
            this.applyVolume();
            this.pauseInline();
            if (this.pendingStartSec > 0) {
              ev.target.seekTo(this.pendingStartSec, true);
              this.pendingStartSec = 0;
            }
            ev.target.playVideo();
            const dur = ev.target.getDuration();
            if (dur > 0) this.callbacks.onDuration?.(Math.round(dur));
          },
          onStateChange: (ev) => {
            // 0 = ENDED, 1 = PLAYING, 2 = PAUSED, 3 = BUFFERING
            if (ev.data === 1) {
              this.pauseInline();
              const dur = ev.target.getDuration();
              if (dur > 0) this.callbacks.onDuration?.(Math.round(dur));
              this.callbacks.onStateChange?.('playing');
            } else if (ev.data === 2) {
              this.callbacks.onStateChange?.('paused');
            } else if (ev.data === 3) {
              this.callbacks.onStateChange?.('buffering');
            } else if (ev.data === 0) {
              this.callbacks.onEnded?.();
            }
          },
          onError: (ev) => {
            this.callbacks.onError?.(ev.data);
          },
        },
      });

      return true;
    } catch {
      return false;
    }
  }

  public async mountInline(
    containerEl: HTMLElement,
    videoId: string,
    callbacks: InlineYoutubeCallbacks
  ): Promise<boolean> {
    const mountId = ++this.inlineMountId;
    this.inlineCallbacks = callbacks;
    this.unmountInlineInternal(containerEl);

    try {
      const YT = await this.loadApi();
      if (mountId !== this.inlineMountId || !containerEl.isConnected) {
        return false;
      }

      const slot = document.createElement('div');
      slot.style.width = '100%';
      slot.style.height = '100%';
      containerEl.innerHTML = '';
      containerEl.appendChild(slot);

      this.inlineReady = false;
      this.inlinePlayer = new YT.Player(slot, {
        width: '100%',
        height: '100%',
        videoId,
        playerVars: {
          autoplay: 0,
          controls: 1,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          enablejsapi: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            if (mountId === this.inlineMountId) {
              this.inlineReady = true;
            }
          },
          onStateChange: (ev) => {
            if (mountId !== this.inlineMountId) return;
            if (ev.data === 1) {
              // Playing inside SongPage embed must pause integrated player immediately
              this.pause();
              this.inlineCallbacks.onPlay?.();
            } else if (ev.data === 2 || ev.data === 0) {
              this.inlineCallbacks.onPause?.();
            }
          },
          onError: (ev) => {
            if (mountId === this.inlineMountId) {
              this.inlineCallbacks.onError?.(ev.data);
            }
          },
        },
      });

      return true;
    } catch {
      return false;
    }
  }

  private unmountInlineInternal(containerEl?: HTMLElement | null) {
    this.inlineReady = false;
    if (this.inlinePlayer) {
      try {
        this.inlinePlayer.destroy();
      } catch {
        // ignore
      }
      this.inlinePlayer = null;
    }
    if (containerEl) {
      containerEl.innerHTML = '';
    }
  }

  public unmountInline(containerEl?: HTMLElement | null) {
    this.inlineMountId += 1;
    this.unmountInlineInternal(containerEl);
  }

  public pauseInline() {
    if (this.inlinePlayer && this.inlineReady) {
      try {
        this.inlinePlayer.pauseVideo();
      } catch {
        // ignore
      }
    }
  }

  private applyVolume() {
    if (!this.player || !this.isReady) return;
    try {
      if (this.pendingMuted) {
        this.player.mute();
      } else {
        this.player.unMute();
        this.player.setVolume(this.pendingVolume);
      }
    } catch {
      // ignore
    }
  }

  public play() {
    this.pauseInline();
    if (this.player && this.isReady && this.activeVideoId) {
      try {
        this.player.playVideo();
      } catch {
        // ignore
      }
    }
  }

  public pause() {
    if (this.player && this.isReady) {
      try {
        this.player.pauseVideo();
      } catch {
        // ignore
      }
    }
  }

  public stop() {
    this.activeVideoId = null;
    if (this.player && this.isReady) {
      try {
        this.player.stopVideo();
      } catch {
        // ignore
      }
    }
  }

  public seekTo(sec: number) {
    if (this.player && this.isReady && this.activeVideoId) {
      try {
        this.player.seekTo(Math.max(0, sec), true);
      } catch {
        // ignore
      }
    }
  }

  public setVolume(volume: number, muted: boolean) {
    this.pendingVolume = Math.round(Math.max(0, Math.min(1, volume)) * 100);
    this.pendingMuted = muted;
    this.applyVolume();
  }

  public getCurrentTime(): number {
    if (!this.player || !this.isReady || !this.activeVideoId) return 0;
    try {
      return this.player.getCurrentTime() || 0;
    } catch {
      return 0;
    }
  }

  public getDuration(): number {
    if (!this.player || !this.isReady || !this.activeVideoId) return 0;
    try {
      return this.player.getDuration() || 0;
    } catch {
      return 0;
    }
  }

  public isActive(): boolean {
    return Boolean(this.activeVideoId && this.player && this.isReady);
  }

  public getActiveVideoId(): string | null {
    return this.activeVideoId;
  }
}

export const youtubePlayer = new StudioYoutubePlayer();
