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
  getIframe?: () => HTMLIFrameElement;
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
  onAutoplayBlocked?: () => void;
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
  private isInitializing = false;
  private initStartedAtMs = 0;
  private activeVideoId: string | null = null;
  private pendingVideoId: string | null = null;
  private initialStartSec = 0;
  private loadSeq = 0;
  private activeSlotId = 'studio-yt-player-slot';
  private callbacks: YoutubeControllerCallbacks = {};
  private pendingVolume = 75;
  private pendingMuted = false;
  private pendingStartSec = 0;
  private autoplayTimer: number | null = null;
  private wantPlaying = false;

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

  private clearAutoplayTimer() {
    if (this.autoplayTimer !== null) {
      window.clearTimeout(this.autoplayTimer);
      this.autoplayTimer = null;
    }
  }

  private isPlayerMountedIn(host?: HTMLElement | null): boolean {
    if (!this.player) return false;
    try {
      const iframe = this.player.getIframe?.();
      if (!iframe || !iframe.isConnected) return false;
      if (host && !host.contains(iframe) && host !== iframe) return false;
      return true;
    } catch {
      return false;
    }
  }

  private destroyMainPlayer() {
    this.clearAutoplayTimer();
    if (this.player) {
      try {
        this.player.destroy();
      } catch {
        // ignore
      }
      this.player = null;
    }
    this.isReady = false;
    this.isInitializing = false;
    this.pendingVideoId = null;
    this.activeVideoId = null;
  }

  private scheduleAutoplayCheck(target: YTPlayerInstance, seq: number, retryCount = 0) {
    this.clearAutoplayTimer();
    this.autoplayTimer = window.setTimeout(() => {
      this.autoplayTimer = null;
      if (seq !== this.loadSeq || target !== this.player || !this.wantPlaying || !this.isReady) {
        return;
      }
      try {
        const state = target.getPlayerState();
        // 1 = PLAYING, 3 = BUFFERING
        if (state === 1 || state === 3) return;
        if (retryCount === 0) {
          target.playVideo();
          this.scheduleAutoplayCheck(target, seq, 1);
          return;
        }
        if (state === -1 || state === 5) {
          this.callbacks.onAutoplayBlocked?.();
        }
      } catch {
        // ignore
      }
    }, retryCount === 0 ? 1000 : 1500);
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
    this.clearAutoplayTimer();
    this.wantPlaying = true;
    const seq = ++this.loadSeq;
    const normalizedStart = Math.max(0, Math.floor(startSec));
    this.callbacks = callbacks;
    this.pendingVolume = Math.round(Math.max(0, Math.min(1, volume)) * 100);
    this.pendingMuted = muted;
    this.pendingStartSec = normalizedStart;

    try {
      const YT = await this.loadApi();
      if (seq !== this.loadSeq) return false;

      let host = document.getElementById(slotId);
      if (!host) {
        for (let attempt = 0; attempt < 25; attempt++) {
          await new Promise((resolve) => window.setTimeout(resolve, 100));
          if (seq !== this.loadSeq) return false;
          host = document.getElementById(slotId);
          if (host) break;
        }
      }
      if (!host || seq !== this.loadSeq) return false;

      // Recreate immediately if the iframe was detached when the player container unmounted
      if (this.player && (!this.isPlayerMountedIn(host) || this.activeSlotId !== slotId)) {
        this.destroyMainPlayer();
      }

      // Already booting a live iframe for this exact video — keep it alive instead of destroying mid-load
      if (
        this.player &&
        !this.isReady &&
        this.isInitializing &&
        this.pendingVideoId === videoId &&
        this.activeSlotId === slotId &&
        Date.now() - this.initStartedAtMs < 6000
      ) {
        this.applyVolume();
        return true;
      }

      if (this.player && this.isReady) {
        if (this.activeVideoId !== videoId) {
          this.activeVideoId = videoId;
          this.pendingVideoId = null;
          if (normalizedStart > 0) {
            this.player.loadVideoById({ videoId, startSeconds: normalizedStart });
          } else {
            this.player.loadVideoById(videoId);
          }
          this.scheduleAutoplayCheck(this.player, seq, 0);
        } else {
          if (
            normalizedStart > 0 &&
            Math.abs(this.getCurrentTime() - normalizedStart) > 2.5
          ) {
            this.player.seekTo(normalizedStart, true);
          }
          if (!this.isPlayingOrBuffering()) {
            this.player.playVideo();
            this.scheduleAutoplayCheck(this.player, seq, 0);
          }
        }
        this.pendingStartSec = 0;
        this.applyVolume();
        return true;
      }

      if (this.player && !this.isReady) {
        this.destroyMainPlayer();
      }

      // Mount inside a fresh child element so React's #studio-yt-player-slot node stays intact
      const mountEl = document.createElement('div');
      mountEl.style.width = '100%';
      mountEl.style.height = '100%';
      host.innerHTML = '';
      host.appendChild(mountEl);

      this.activeSlotId = slotId;
      this.activeVideoId = videoId;
      this.pendingVideoId = videoId;
      this.isInitializing = true;
      this.initStartedAtMs = Date.now();
      this.initialStartSec = normalizedStart;
      const createdPlayer = new YT.Player(mountEl, {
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
          ...(normalizedStart > 0 ? { start: normalizedStart } : {}),
        },
        events: {
          onReady: (ev) => {
            if (ev.target !== this.player) return;
            this.isInitializing = false;
            this.pendingVideoId = null;
            this.isReady = true;
            this.applyVolume();
            this.pauseInline();
            if (
              this.pendingStartSec > 0 &&
              Math.abs(this.pendingStartSec - this.initialStartSec) > 2
            ) {
              ev.target.seekTo(this.pendingStartSec, true);
            }
            this.pendingStartSec = 0;
            if (this.wantPlaying) {
              ev.target.playVideo();
              this.scheduleAutoplayCheck(ev.target, seq, 0);
            }
            const dur = ev.target.getDuration();
            if (dur > 0) this.callbacks.onDuration?.(Math.round(dur));
          },
          onStateChange: (ev) => {
            if (ev.target !== this.player) return;
            // 0 = ENDED, 1 = PLAYING, 2 = PAUSED, 3 = BUFFERING
            if (ev.data === 1) {
              this.clearAutoplayTimer();
              this.pauseInline();
              const dur = ev.target.getDuration();
              if (dur > 0) this.callbacks.onDuration?.(Math.round(dur));
              this.callbacks.onStateChange?.('playing');
            } else if (ev.data === 2) {
              this.callbacks.onStateChange?.('paused');
            } else if (ev.data === 3) {
              this.clearAutoplayTimer();
              this.callbacks.onStateChange?.('buffering');
            } else if (ev.data === 0) {
              this.clearAutoplayTimer();
              this.callbacks.onEnded?.();
            }
          },
          onError: (ev) => {
            this.clearAutoplayTimer();
            this.isInitializing = false;
            this.pendingVideoId = null;
            this.callbacks.onError?.(ev.data);
          },
        },
      });
      this.player = createdPlayer;

      return true;
    } catch {
      this.isInitializing = false;
      this.pendingVideoId = null;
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
    this.wantPlaying = true;
    if (this.player && this.isReady && this.activeVideoId && this.isPlayerMountedIn()) {
      try {
        if (!this.isPlayingOrBuffering()) {
          this.player.playVideo();
          this.scheduleAutoplayCheck(this.player, this.loadSeq, 0);
        }
      } catch {
        // ignore
      }
    }
  }

  public pause() {
    this.wantPlaying = false;
    this.clearAutoplayTimer();
    if (this.player && this.isReady && this.isPlayerMountedIn()) {
      try {
        this.player.pauseVideo();
      } catch {
        // ignore
      }
    }
  }

  public stop() {
    this.loadSeq += 1;
    this.wantPlaying = false;
    this.clearAutoplayTimer();
    this.activeVideoId = null;
    this.pendingVideoId = null;
    this.isInitializing = false;
    if (this.player && !this.isPlayerMountedIn()) {
      this.destroyMainPlayer();
      return;
    }
    if (this.player && this.isReady) {
      try {
        this.player.stopVideo();
      } catch {
        // ignore
      }
    }
  }

  public seekTo(sec: number) {
    if (this.player && this.isReady && this.activeVideoId && this.isPlayerMountedIn()) {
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
    if (!this.player || !this.isReady || !this.activeVideoId || !this.isPlayerMountedIn()) return 0;
    try {
      return this.player.getCurrentTime() || 0;
    } catch {
      return 0;
    }
  }

  public getDuration(): number {
    if (!this.player || !this.isReady || !this.activeVideoId || !this.isPlayerMountedIn()) return 0;
    try {
      return this.player.getDuration() || 0;
    } catch {
      return 0;
    }
  }

  public isPlayingOrBuffering(): boolean {
    if (!this.player || !this.isReady || !this.activeVideoId || !this.isPlayerMountedIn()) {
      return false;
    }
    try {
      const state = this.player.getPlayerState();
      return state === 1 || state === 3;
    } catch {
      return false;
    }
  }

  public isBusyWithVideo(videoId: string): boolean {
    if (!videoId || !this.player || this.activeSlotId !== 'studio-yt-player-slot') {
      return false;
    }
    if (!this.isPlayerMountedIn()) return false;
    return this.activeVideoId === videoId || this.pendingVideoId === videoId;
  }

  public isActive(): boolean {
    return Boolean(
      this.activeVideoId && this.player && this.isReady && this.isPlayerMountedIn()
    );
  }

  public getActiveVideoId(): string | null {
    return this.activeVideoId;
  }
}

export const youtubePlayer = new StudioYoutubePlayer();
