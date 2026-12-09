interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  loadVideoById: (videoId: string) => void;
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
    elementId: string,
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

class StudioYoutubePlayer {
  private player: YTPlayerInstance | null = null;
  private apiPromise: Promise<YTGlobal> | null = null;
  private isReady = false;
  private activeVideoId: string | null = null;
  private callbacks: YoutubeControllerCallbacks = {};
  private pendingVolume = 75;
  private pendingMuted = false;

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
    callbacks: YoutubeControllerCallbacks
  ): Promise<boolean> {
    this.callbacks = callbacks;
    this.pendingVolume = Math.round(Math.max(0, Math.min(1, volume)) * 100);
    this.pendingMuted = muted;

    try {
      const YT = await this.loadApi();
      const host = document.getElementById('studio-yt-player-slot');
      if (!host) return false;

      if (this.player && this.isReady) {
        if (this.activeVideoId !== videoId) {
          this.activeVideoId = videoId;
          this.player.loadVideoById(videoId);
        } else {
          this.player.playVideo();
        }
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

      this.activeVideoId = videoId;
      this.player = new YT.Player('studio-yt-player-slot', {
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
        },
        events: {
          onReady: (ev) => {
            this.isReady = true;
            this.applyVolume();
            ev.target.playVideo();
            const dur = ev.target.getDuration();
            if (dur > 0) this.callbacks.onDuration?.(Math.round(dur));
          },
          onStateChange: (ev) => {
            // 0 = ENDED, 1 = PLAYING, 2 = PAUSED, 3 = BUFFERING
            if (ev.data === 1) {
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
}

export const youtubePlayer = new StudioYoutubePlayer();
