import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  GripHorizontal,
  ListMusic,
  Maximize2,
  Minus,
  Monitor,
  MoreVertical,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  Smartphone,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { SafeArtwork } from './Artwork';
import { transposeChord } from '../utils/chords';
import { PlayingBars } from './PlayingIndicator';

const MINI_VIDEO_POS_KEY = 'synora_mini_video_pos_v1';
const MINI_VIDEO_WIDTH_KEY = 'synora_mini_video_width_v1';
const MIN_VIDEO_WIDTH = 220;
const MAX_VIDEO_WIDTH = 760;

type ResizeEdge = 'nw' | 'ne' | 'sw' | 'se' | 'w' | 'e';

export function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export const IntegratedPlayer: React.FC = () => {
  const {
    user,
    player,
    localDevice,
    syncDevices,
    switchPlaybackDevice,
    getSongById,
    togglePlayPause,
    pausePlayback,
    seekTo,
    nextTrack,
    prevTrack,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    playSong,
    stopAndClosePlayer,
    navigate,
    presentationMode,
    openPresentationMode,
    setAuthModalOpen,
    showToast,
    t,
  } = useStudio();

  const [queueOpen, setQueueOpen] = useState(false);
  const [deviceMenuOpen, setDeviceMenuOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [videoDismissedWhilePaused, setVideoDismissedWhilePaused] = useState(false);
  const [isDraggingVideo, setIsDraggingVideo] = useState(false);
  const [isResizingVideo, setIsResizingVideo] = useState(false);
  const [dockRect, setDockRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const deviceMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileMoreRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startClientX: number;
    startClientY: number;
    startPosX: number;
    startPosY: number;
  } | null>(null);
  const resizeStateRef = useRef<{
    active: boolean;
    edge: ResizeEdge;
    startClientX: number;
    startClientY: number;
    startWidth: number;
    startHeight: number;
    startLeft: number;
    startTop: number;
    startRight: number;
    startBottom: number;
    wasCustomPos: boolean;
  } | null>(null);

  const [miniVideoPos, setMiniVideoPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const raw = window.localStorage.getItem(MINI_VIDEO_POS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { x?: unknown; y?: unknown };
      if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
        return { x: parsed.x, y: parsed.y };
      }
      return null;
    } catch {
      return null;
    }
  });

  const [customVideoWidth, setCustomVideoWidth] = useState<number | null>(() => {
    try {
      const raw = window.localStorage.getItem(MINI_VIDEO_WIDTH_KEY);
      if (!raw) return null;
      const num = Number(raw);
      if (Number.isFinite(num) && num >= MIN_VIDEO_WIDTH && num <= MAX_VIDEO_WIDTH) {
        return Math.round(num);
      }
      return null;
    } catch {
      return null;
    }
  });

  const getViewportMaxVideoWidth = useCallback(() => {
    if (typeof window === 'undefined') return MAX_VIDEO_WIDTH;
    const maxByHeight = Math.floor((window.innerHeight - 150) * (16 / 9));
    return Math.max(
      MIN_VIDEO_WIDTH,
      Math.min(MAX_VIDEO_WIDTH, window.innerWidth - 16, maxByHeight)
    );
  }, []);

  const clampVideoWidth = useCallback(
    (w: number) =>
      Math.round(Math.min(Math.max(MIN_VIDEO_WIDTH, w), getViewportMaxVideoWidth())),
    [getViewportMaxVideoWidth]
  );

  const clampMiniVideoPos = useCallback(
    (x: number, y: number, overrideWidth?: number, overrideHeight?: number) => {
      const w = overrideWidth ?? frameRef.current?.offsetWidth ?? 356;
      const h = overrideHeight ?? frameRef.current?.offsetHeight ?? 230;
      const maxX = Math.max(8, window.innerWidth - w - 8);
      const maxY = Math.max(8, window.innerHeight - h - 8);
      return {
        x: Math.min(Math.max(8, x), maxX),
        y: Math.min(Math.max(8, y), maxY),
      };
    },
    []
  );

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const resize = resizeStateRef.current;
      if (resize && resize.active) {
        const dx = e.clientX - resize.startClientX;
        const dy = e.clientY - resize.startClientY;
        const hasLeft = resize.edge.includes('w');
        const hasRight = resize.edge.includes('e');
        const hasTop = resize.edge.includes('n');
        const hasBottom = resize.edge.includes('s');

        const xDelta = hasLeft ? -dx : hasRight ? dx : 0;
        const yDelta = (hasTop ? -dy : hasBottom ? dy : 0) * (16 / 9);
        let deltaW = xDelta;
        if ((hasLeft || hasRight) && (hasTop || hasBottom)) {
          deltaW = Math.abs(xDelta) >= Math.abs(yDelta) ? xDelta : yDelta;
        }

        const headerHeight = Math.max(
          26,
          resize.startHeight - Math.round((resize.startWidth * 9) / 16)
        );
        const nextWidth = clampVideoWidth(resize.startWidth + deltaW);
        const nextHeight = Math.round((nextWidth * 9) / 16) + headerHeight;
        setCustomVideoWidth(nextWidth);

        if (resize.wasCustomPos || (resize.edge !== 'nw' && resize.edge !== 'w')) {
          const nextLeft = hasLeft ? resize.startRight - nextWidth : resize.startLeft;
          const nextTop = hasTop ? resize.startBottom - nextHeight : resize.startTop;
          setMiniVideoPos(clampMiniVideoPos(nextLeft, nextTop, nextWidth, nextHeight));
        }
        return;
      }

      const drag = dragStateRef.current;
      if (!drag || !drag.active) return;
      const dx = e.clientX - drag.startClientX;
      const dy = e.clientY - drag.startClientY;
      setMiniVideoPos(clampMiniVideoPos(drag.startPosX + dx, drag.startPosY + dy));
    };

    const handlePointerUp = () => {
      if (resizeStateRef.current?.active || isResizingVideo) {
        resizeStateRef.current = null;
        setIsResizingVideo(false);
      }
      if (dragStateRef.current?.active || isDraggingVideo) {
        dragStateRef.current = null;
        setIsDraggingVideo(false);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isDraggingVideo, isResizingVideo, clampMiniVideoPos, clampVideoWidth]);

  useEffect(() => {
    try {
      if (miniVideoPos) {
        window.localStorage.setItem(MINI_VIDEO_POS_KEY, JSON.stringify(miniVideoPos));
      } else {
        window.localStorage.removeItem(MINI_VIDEO_POS_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [miniVideoPos]);

  useEffect(() => {
    try {
      if (customVideoWidth !== null) {
        window.localStorage.setItem(MINI_VIDEO_WIDTH_KEY, String(customVideoWidth));
      } else {
        window.localStorage.removeItem(MINI_VIDEO_WIDTH_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [customVideoWidth]);

  const isPreviewMode = !user || player.playbackMode === 'preview';
  const activeDeviceId = player.activeDeviceId || localDevice.id;
  const isRemotePlaying = activeDeviceId !== localDevice.id;
  const isYoutubeSession = Boolean(
    player.currentSongId && !isPreviewMode && !isRemotePlaying && player.playbackMode === 'youtube'
  );
  const hasRemoteMobileConnected = syncDevices.some(
    (d) => d.type === 'mobile' && d.id !== localDevice.id
  );
  const shouldKeepMovableInPresentation =
    localDevice.type === 'desktop' && hasRemoteMobileConnected;
  const wantsPresentationDock = Boolean(
    presentationMode && isYoutubeSession && !shouldKeepMovableInPresentation
  );
  const showVisibleYoutubeFrame = Boolean(
    isYoutubeSession && (player.isPlaying || wantsPresentationDock || !videoDismissedWhilePaused)
  );
  const isDockedInPresentation = Boolean(wantsPresentationDock && dockRect);

  useEffect(() => {
    if (player.isPlaying && isYoutubeSession) {
      setVideoDismissedWhilePaused(false);
    }
  }, [player.isPlaying, player.currentSongId, isYoutubeSession]);

  useEffect(() => {
    if (wantsPresentationDock) {
      setVideoDismissedWhilePaused(false);
    }
  }, [wantsPresentationDock]);

  useEffect(() => {
    if (!wantsPresentationDock) {
      setDockRect(null);
      return;
    }

    let rafId: number | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let observedEl: HTMLElement | null = null;
    let attempts = 0;

    const measure = () => {
      const el = document.getElementById('presentation-yt-dock');
      if (!el) {
        if (attempts < 20) {
          attempts += 1;
          rafId = window.requestAnimationFrame(measure);
        }
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 100 || rect.height < 60) {
        if (attempts < 20) {
          attempts += 1;
          rafId = window.requestAnimationFrame(measure);
        }
        return;
      }
      const next = {
        left: Math.round(rect.left),
        top: Math.round(rect.top),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
      setDockRect((prev) =>
        prev &&
        Math.abs(prev.left - next.left) < 1 &&
        Math.abs(prev.top - next.top) < 1 &&
        Math.abs(prev.width - next.width) < 1 &&
        Math.abs(prev.height - next.height) < 1
          ? prev
          : next
      );
      if (resizeObserver && observedEl !== el) {
        resizeObserver.disconnect();
        observedEl = el;
        resizeObserver.observe(el);
        resizeObserver.observe(document.documentElement);
      }
    };

    const scheduleMeasure = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        measure();
      });
    };

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(scheduleMeasure);
    }
    measure();
    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('orientationchange', scheduleMeasure);
    window.addEventListener('synora-yt-dock-sync', scheduleMeasure);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('orientationchange', scheduleMeasure);
      window.removeEventListener('synora-yt-dock-sync', scheduleMeasure);
    };
  }, [wantsPresentationDock, player.currentSongId]);

  useEffect(() => {
    if (!showVisibleYoutubeFrame || wantsPresentationDock) return;
    const syncBounds = () => {
      setCustomVideoWidth((prev) => (prev !== null ? clampVideoWidth(prev) : prev));
      setMiniVideoPos((prev) => (prev ? clampMiniVideoPos(prev.x, prev.y) : prev));
    };
    syncBounds();
    window.addEventListener('resize', syncBounds);
    return () => window.removeEventListener('resize', syncBounds);
  }, [
    showVisibleYoutubeFrame,
    wantsPresentationDock,
    customVideoWidth,
    clampMiniVideoPos,
    clampVideoWidth,
  ]);

  useEffect(() => {
    if (!deviceMenuOpen) return;
    const handleOutside = (ev: MouseEvent) => {
      if (
        deviceMenuRef.current &&
        ev.target instanceof Node &&
        !deviceMenuRef.current.contains(ev.target)
      ) {
        setDeviceMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [deviceMenuOpen]);

  useEffect(() => {
    if (!mobileMoreOpen) return;
    const handleOutside = (ev: MouseEvent) => {
      if (
        mobileMoreRef.current &&
        ev.target instanceof Node &&
        !mobileMoreRef.current.contains(ev.target)
      ) {
        setMobileMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [mobileMoreOpen]);

  const handleVideoHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    dragStateRef.current = {
      active: true,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPosX: miniVideoPos ? miniVideoPos.x : rect.left,
      startPosY: miniVideoPos ? miniVideoPos.y : rect.top,
    };
    setIsDraggingVideo(true);
  };

  const handleVideoResizePointerDown = (
    edge: ResizeEdge,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    resizeStateRef.current = {
      active: true,
      edge,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startWidth: rect.width,
      startHeight: rect.height,
      startLeft: rect.left,
      startTop: rect.top,
      startRight: rect.right,
      startBottom: rect.bottom,
      wasCustomPos: miniVideoPos !== null,
    };
    setIsResizingVideo(true);
  };

  const currentSong = player.currentSongId ? getSongById(player.currentSongId) : undefined;
  if (!currentSong) {
    return null;
  }

  const activeKey = transposeChord(currentSong.originalKey, player.transposeSteps);
  const progressPct =
    player.durationSec > 0
      ? Math.min(100, Math.round((player.currentTimeSec / player.durationSec) * 100))
      : 0;
  const hasCustomVideoPos = miniVideoPos !== null;

  const activeDeviceName = player.activeDeviceName || localDevice.name;
  const activeDeviceType = player.activeDeviceType || localDevice.type;
  const activeDeviceIsMobile = activeDeviceType === 'mobile';
  const overlayBottomClass = isRemotePlaying
    ? 'bottom-[7.75rem] sm:bottom-28'
    : 'bottom-[5.75rem] sm:bottom-24';

  const defaultVideoWidth =
    typeof window !== 'undefined' && window.innerWidth < 640 ? 260 : 356;
  const resolvedVideoWidth = clampVideoWidth(customVideoWidth ?? defaultVideoWidth);
  const resolvedVideoHeight = Math.round((resolvedVideoWidth * 9) / 16);
  const hasCustomSizeOrPos = hasCustomVideoPos || customVideoWidth !== null;

  const adjustVideoWidthBy = (delta: number) => {
    const nextW = clampVideoWidth(resolvedVideoWidth + delta);
    setCustomVideoWidth(nextW);
    if (miniVideoPos) {
      setMiniVideoPos((prev) =>
        prev ? clampMiniVideoPos(prev.x, prev.y, nextW, Math.round((nextW * 9) / 16) + 30) : prev
      );
    }
  };

  const handleCloseYoutubeFrame = () => {
    if (player.isPlaying) {
      pausePlayback();
      showToast(
        'Reprodução pausada — pelas diretrizes do YouTube, o vídeo precisa ficar visível enquanto toca.',
        4500
      );
    }
    setVideoDismissedWhilePaused(true);
  };

  return (
    <>
      {/* Persistent YouTube Video Player (docked cleanly under Presentation Mode header, or movable/resizable floating window) */}
      <div
        ref={frameRef}
        style={
          isDockedInPresentation && dockRect
            ? {
                left: dockRect.left,
                top: dockRect.top,
                width: dockRect.width,
                height: dockRect.height,
              }
            : {
                ...(hasCustomVideoPos && miniVideoPos
                  ? { left: miniVideoPos.x, top: miniVideoPos.y }
                  : {}),
                width: resolvedVideoWidth,
              }
        }
        className={`no-print fixed bg-black overflow-hidden shadow-2xl transition-opacity duration-200 ${
          isDockedInPresentation
            ? 'rounded-xl border border-white/15 z-[55]'
            : `rounded-2xl border border-zinc-200 dark:border-[#2C253D] ${
                presentationMode ? 'z-[60]' : 'z-40'
              } ${hasCustomVideoPos ? '' : `${overlayBottomClass} right-4 sm:right-6`}`
        } ${
          showVisibleYoutubeFrame &&
          currentSong &&
          (!wantsPresentationDock || isDockedInPresentation)
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none -z-10'
        }`}
      >
        {/* Edge & Corner Resize Handles (floating mode only) */}
        {!isDockedInPresentation && (
          <>
            <div
              onPointerDown={(e) => handleVideoResizePointerDown('nw', e)}
              title="Arraste para redimensionar"
              aria-label="Redimensionar pelo canto superior esquerdo"
              className="absolute top-0 left-0 w-3.5 h-3.5 z-20 cursor-nwse-resize touch-none"
            />
            <div
              onPointerDown={(e) => handleVideoResizePointerDown('ne', e)}
              title="Arraste para redimensionar"
              aria-label="Redimensionar pelo canto superior direito"
              className="absolute top-0 right-0 w-3.5 h-3.5 z-20 cursor-nesw-resize touch-none"
            />
            <div
              onPointerDown={(e) => handleVideoResizePointerDown('sw', e)}
              title="Arraste para redimensionar"
              aria-label="Redimensionar pelo canto inferior esquerdo"
              className="absolute bottom-0 left-0 w-3.5 h-3.5 z-20 cursor-nesw-resize touch-none"
            />
            <div
              onPointerDown={(e) => handleVideoResizePointerDown('se', e)}
              title="Arraste para redimensionar"
              aria-label="Redimensionar pelo canto inferior direito"
              className="absolute bottom-0 right-0 w-4 h-4 z-20 cursor-nwse-resize touch-none flex items-end justify-end p-0.5"
            >
              <span className="w-2 h-2 border-r-2 border-b-2 border-white/50 rounded-br-[2px]" />
            </div>
            <div
              onPointerDown={(e) => handleVideoResizePointerDown('w', e)}
              title="Arraste para ajustar largura"
              className="absolute inset-y-4 left-0 w-1.5 z-10 cursor-ew-resize touch-none"
            />
            <div
              onPointerDown={(e) => handleVideoResizePointerDown('e', e)}
              title="Arraste para ajustar largura"
              className="absolute inset-y-4 right-0 w-1.5 z-10 cursor-ew-resize touch-none"
            />

            <div
              onPointerDown={handleVideoHeaderPointerDown}
              title="Arraste para mover ou use os cantos para redimensionar"
              className={`flex items-center justify-between gap-2 px-3 py-1.5 bg-zinc-900 text-white text-[11px] select-none touch-none ${
                isDraggingVideo ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <GripHorizontal className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                <span className="truncate font-medium">
                  {currentSong ? `${currentSong.title} — ${currentSong.artistName}` : 'YouTube'}
                </span>
              </div>
              <div
                className="flex items-center gap-0.5 shrink-0"
                onPointerDown={(e) => e.stopPropagation()}
              >
                {hasCustomSizeOrPos && (
                  <button
                    type="button"
                    onClick={() => {
                      setMiniVideoPos(null);
                      setCustomVideoWidth(null);
                    }}
                    className="p-0.5 rounded text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
                    title="Restaurar tamanho e posição padrão"
                    aria-label="Restaurar tamanho e posição padrão"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => adjustVideoWidthBy(-60)}
                  disabled={resolvedVideoWidth <= MIN_VIDEO_WIDTH}
                  className="p-0.5 rounded text-zinc-400 hover:text-white hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                  title="Diminuir tamanho do vídeo"
                  aria-label="Diminuir tamanho do vídeo"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => adjustVideoWidthBy(60)}
                  disabled={resolvedVideoWidth >= getViewportMaxVideoWidth()}
                  className="p-0.5 rounded text-zinc-400 hover:text-white hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                  title="Aumentar tamanho do vídeo"
                  aria-label="Aumentar tamanho do vídeo"
                >
                  <Plus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={handleCloseYoutubeFrame}
                  className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                  title="Pausar e fechar janela do vídeo"
                  aria-label="Pausar e fechar janela do vídeo"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
        <div
          className={`relative bg-black ${
            isDockedInPresentation ? 'w-full h-full' : 'aspect-video w-full'
          } ${
            !isDockedInPresentation && (isDraggingVideo || isResizingVideo)
              ? 'pointer-events-none'
              : ''
          }`}
        >
          <div id="studio-yt-player-slot" className="w-full h-full" />
          {!isDockedInPresentation && isResizingVideo && (
            <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/80 text-white font-mono-chord text-[11px] pointer-events-none">
              {resolvedVideoWidth}×{resolvedVideoHeight}
            </div>
          )}
        </div>
      </div>

      {/* Cross-Device Switcher Popover */}
      {deviceMenuOpen && (
        <div
          ref={deviceMenuRef}
          className={`no-print fixed ${overlayBottomClass} right-4 sm:right-6 z-40 w-[calc(100%-2rem)] sm:w-80 rounded-2xl border border-zinc-200 dark:border-[#2C253D] bg-white dark:bg-[#161321] shadow-2xl overflow-hidden`}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-[#2A2438]">
            <div>
              <h4 className="font-display font-semibold text-sm text-zinc-900 dark:text-white">
                Dispositivos conectados
              </h4>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Alterne onde o áudio está tocando
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDeviceMenuOpen(false)}
              className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
              aria-label={t.modals.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-2 space-y-1 max-h-60 overflow-y-auto">
            {syncDevices.map((dev) => {
              const isLocal = dev.id === localDevice.id;
              const isActive = dev.id === activeDeviceId;
              return (
                <button
                  key={dev.id}
                  type="button"
                  onClick={() => {
                    switchPlaybackDevice(dev.id);
                    setDeviceMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border border-violet-500/30'
                      : 'hover:bg-zinc-100 dark:hover:bg-white/5 text-zinc-800 dark:text-zinc-200 border border-transparent'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-violet-600 text-white'
                        : 'bg-zinc-100 dark:bg-[#231F33] text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {dev.type === 'mobile' ? (
                      <Smartphone className="w-4 h-4" />
                    ) : (
                      <Monitor className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold truncate">
                      {isLocal ? `Este dispositivo · ${dev.name}` : dev.name}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {isActive
                        ? player.isPlaying
                          ? 'Tocando agora'
                          : 'Pausado neste dispositivo'
                        : 'Clique para transferir áudio'}
                    </div>
                  </div>
                  {isActive && (
                    <span className="shrink-0 flex items-center gap-1.5 text-violet-600 dark:text-violet-400">
                      {player.isPlaying ? <PlayingBars active /> : <Check className="w-4 h-4" />}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Controle pelo celular / playlists remotas */}
          <div className="p-3 border-t border-zinc-200 dark:border-[#2A2438] bg-zinc-50 dark:bg-[#120F1D] space-y-2.5">
            <div className="space-y-0.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-violet-500" />
                <span>Controle pelo celular</span>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                {!user || user.provider !== 'google'
                  ? 'Entre com a mesma conta Google no celular e no computador para organizar playlists e controlar a reprodução.'
                  : 'Crie e organize playlists no celular para reproduzir direto no computador.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDeviceMenuOpen(false);
                navigate({ page: 'remote' });
              }}
              className="w-full py-2 px-3 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <ListMusic className="w-3.5 h-3.5" />
              <span>Abrir controle de playlists</span>
            </button>
          </div>
        </div>
      )}

      {/* Queue Drawer */}
      {queueOpen && (
        <div
          className={`no-print fixed ${overlayBottomClass} right-4 sm:right-6 z-40 w-[calc(100%-2rem)] sm:w-96 max-h-[60vh] flex flex-col rounded-2xl border border-zinc-200 dark:border-[#2C253D] bg-white dark:bg-[#161321] shadow-2xl overflow-hidden`}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-[#2A2438]">
            <div>
              <h4 className="font-display font-semibold text-sm text-zinc-900 dark:text-white">
                {t.player.queue} · {player.queueLabel}
              </h4>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {player.queueSongIds.length} {t.common.songsCount}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setQueueOpen(false)}
              className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
              aria-label={t.modals.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="overflow-y-auto divide-y divide-zinc-100 dark:divide-white/5">
            {player.queueSongIds.map((id, idx) => {
              const s = getSongById(id);
              if (!s) return null;
              const isCurrent = id === player.currentSongId && idx === player.queueIndex;
              return (
                <button
                  key={`${id}-${idx}`}
                  type="button"
                  onClick={() => {
                    if (isCurrent) {
                      togglePlayPause();
                    } else {
                      playSong(id, {
                        queueIds: player.queueSongIds,
                        queueLabel: player.queueLabel,
                        instrument: player.activeInstrument,
                      });
                    }
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-violet-500/10 text-violet-700 dark:text-violet-300'
                      : 'hover:bg-zinc-50 dark:hover:bg-white/5'
                  }`}
                >
                  <span className="w-5 flex items-center justify-center text-xs font-mono-chord text-zinc-400 shrink-0">
                    {isCurrent ? <PlayingBars active={player.isPlaying} /> : idx + 1}
                  </span>
                  <SafeArtwork
                    src={s.coverImage}
                    alt={s.title}
                    accentColor={s.coverAccent}
                    className="w-9 h-9 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate">{s.title}</div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {s.artistName} · {s.originalKey}
                    </div>
                  </div>
                  <span className="text-xs font-mono-chord text-zinc-400">
                    {formatDuration(s.durationSec)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Remote Playback Indicator Strip when playing on another device */}
      {isRemotePlaying && (
        <div className="no-print fixed bottom-[5.25rem] sm:bottom-20 inset-x-0 z-30 h-8 bg-violet-600 text-white px-3 sm:px-6 flex items-center justify-between gap-3 text-xs shadow-sm">
          <div className="flex items-center gap-2 min-w-0">
            {activeDeviceIsMobile ? (
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Monitor className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate font-medium">
              {player.isPlaying
                ? `Reproduzindo em ${activeDeviceName}`
                : `Pausado em ${activeDeviceName}`}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => switchPlaybackDevice(localDevice.id)}
              className="px-2.5 py-0.5 rounded-md bg-white text-violet-700 font-semibold text-[11px] hover:bg-violet-50 transition-colors cursor-pointer"
            >
              Ouvir aqui
            </button>
            <button
              type="button"
              onClick={() => setDeviceMenuOpen((v) => !v)}
              className="px-2 py-0.5 rounded-md bg-white/15 hover:bg-white/25 text-white font-medium text-[11px] transition-colors cursor-pointer"
            >
              Trocar
            </button>
          </div>
        </div>
      )}

      {/* Mobile Grouped Options Popover */}
      {mobileMoreOpen && currentSong && (
        <div
          ref={mobileMoreRef}
          className={`no-print sm:hidden fixed ${overlayBottomClass} right-3 z-40 w-[min(17.5rem,calc(100vw-1.5rem))] rounded-2xl border border-zinc-200 dark:border-[#2C253D] bg-white dark:bg-[#161321] shadow-2xl overflow-hidden`}
        >
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-zinc-200 dark:border-[#2A2438]">
            <span className="font-display font-semibold text-xs uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Opções do player
            </span>
            <button
              type="button"
              onClick={() => setMobileMoreOpen(false)}
              className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-white cursor-pointer"
              aria-label={t.modals.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-2 space-y-1">
            {/* Shuffle & Repeat row */}
            <div className="grid grid-cols-2 gap-1.5 pb-1.5 mb-1 border-b border-zinc-100 dark:border-[#231E30]">
              <button
                type="button"
                onClick={toggleShuffle}
                className={`min-h-10 px-3 rounded-xl flex items-center justify-center gap-2 text-xs font-medium transition-colors cursor-pointer ${
                  player.shuffle
                    ? 'bg-violet-500/15 text-violet-600 dark:text-violet-300'
                    : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5'
                }`}
              >
                <Shuffle className="w-4 h-4" />
                <span>{t.player.shuffle}</span>
              </button>

              <button
                type="button"
                onClick={cycleRepeat}
                className={`min-h-10 px-3 rounded-xl flex items-center justify-center gap-2 text-xs font-medium transition-colors cursor-pointer ${
                  player.repeat !== 'off'
                    ? 'bg-violet-500/15 text-violet-600 dark:text-violet-300'
                    : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5'
                }`}
              >
                {player.repeat === 'one' ? (
                  <Repeat1 className="w-4 h-4" />
                ) : (
                  <Repeat className="w-4 h-4" />
                )}
                <span>
                  {player.repeat === 'one'
                    ? 'Repetir 1'
                    : player.repeat === 'all'
                    ? 'Repetir'
                    : 'Repetir off'}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                setQueueOpen(false);
                setDeviceMenuOpen(true);
              }}
              className="w-full min-h-11 px-3 rounded-xl flex items-center gap-3 text-left text-sm text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
            >
              {activeDeviceIsMobile ? (
                <Smartphone className="w-4 h-4 text-violet-500 shrink-0" />
              ) : (
                <Monitor className="w-4 h-4 text-violet-500 shrink-0" />
              )}
              <span className="truncate flex-1">
                {isRemotePlaying ? `Tocando em ${activeDeviceName}` : 'Dispositivos e controle'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                if (isPreviewMode) {
                  showToast('Faça login para assistir ao vídeo e ouvir a música completa.', 4200);
                  return;
                }
                if (!showVisibleYoutubeFrame) {
                  setVideoDismissedWhilePaused(false);
                  if (!player.isPlaying) togglePlayPause();
                  return;
                }
                const nextW =
                  resolvedVideoWidth < 310
                    ? clampVideoWidth(356)
                    : resolvedVideoWidth < 460
                    ? clampVideoWidth(520)
                    : clampVideoWidth(240);
                setCustomVideoWidth(nextW);
                if (miniVideoPos) {
                  setMiniVideoPos((prev) =>
                    prev
                      ? clampMiniVideoPos(prev.x, prev.y, nextW, Math.round((nextW * 9) / 16) + 30)
                      : prev
                  );
                }
              }}
              className="w-full min-h-11 px-3 rounded-xl flex items-center gap-3 text-left text-sm text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
            >
              <Video
                className={`w-4 h-4 shrink-0 ${
                  showVisibleYoutubeFrame && !isPreviewMode ? 'text-violet-500' : 'text-zinc-500'
                }`}
              />
              <span className="truncate flex-1">
                {showVisibleYoutubeFrame && !isPreviewMode
                  ? 'Alternar tamanho do vídeo'
                  : 'Mostrar vídeo do YouTube'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                setDeviceMenuOpen(false);
                setQueueOpen(true);
              }}
              className="w-full min-h-11 px-3 rounded-xl flex items-center gap-3 text-left text-sm text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
            >
              <ListMusic className="w-4 h-4 text-violet-500 shrink-0" />
              <span className="truncate flex-1">{t.player.queue}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                setDeviceMenuOpen(false);
                setQueueOpen(false);
                openPresentationMode(currentSong.id, player.activeInstrument);
              }}
              className="w-full min-h-11 px-3 rounded-xl flex items-center gap-3 text-left text-sm text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
            >
              <Maximize2 className="w-4 h-4 text-violet-500 shrink-0" />
              <span className="truncate flex-1">Modo Apresentação</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                navigate({
                  page: 'song',
                  songId: currentSong.id,
                  instrument: player.activeInstrument,
                });
              }}
              className="w-full min-h-11 px-3 rounded-xl flex items-center gap-3 text-left text-sm text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
            >
              <ExternalLink className="w-4 h-4 text-violet-500 shrink-0" />
              <span className="truncate flex-1">{t.player.openSong}</span>
            </button>
          </div>
        </div>
      )}

      {/* Persistent Bottom Integrated Player Bar (hidden while Full-Page Presentation handles the bottom bar) */}
      <footer
        className={`no-print fixed bottom-0 inset-x-0 z-30 h-[5.25rem] sm:h-20 border-t border-zinc-200 dark:border-[#252035] bg-white/95 dark:bg-[#100E17]/95 backdrop-blur-md px-3 sm:px-6 flex-col justify-center gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3 ${
          presentationMode ? 'hidden' : 'flex'
        }`}
      >
        {/* Mobile-only top progress bar with time labels */}
        <div className="sm:hidden w-full flex items-center gap-2">
          <span className="text-[10px] font-mono-chord text-zinc-500 dark:text-zinc-400 w-8 text-right shrink-0">
            {formatDuration(player.currentTimeSec)}
          </span>
          <input
            type="range"
            min={0}
            max={player.durationSec || 100}
            value={player.currentTimeSec}
            onChange={(e) => seekTo(Number(e.target.value))}
            disabled={!currentSong}
            aria-label="Progresso da música"
            className="w-full h-1.5 accent-violet-600 bg-zinc-200 dark:bg-zinc-800 rounded-lg cursor-pointer"
            style={{
              backgroundImage: `linear-gradient(to right, #7C3AED ${progressPct}%, transparent ${progressPct}%)`,
            }}
          />
          <span className="text-[10px] font-mono-chord text-zinc-500 dark:text-zinc-400 w-8 shrink-0">
            {formatDuration(player.durationSec)}
          </span>
        </div>

        {/* Main row on mobile / full bar on desktop */}
        <div className="w-full flex items-center justify-between gap-2 sm:gap-3">
          {/* Track Info */}
          <div className="flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0 sm:flex-none sm:w-64 lg:w-72">
            {currentSong ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    navigate({
                      page: 'song',
                      songId: currentSong.id,
                      instrument: player.activeInstrument,
                    })
                  }
                  className="shrink-0 cursor-pointer group relative"
                  title={t.player.openSong}
                >
                  <SafeArtwork
                    src={currentSong.coverImage}
                    alt={currentSong.title}
                    accentColor={currentSong.coverAccent}
                    className="w-10 h-10 sm:w-12 sm:h-12"
                  />
                </button>
                <div className="flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      navigate({
                        page: 'song',
                        songId: currentSong.id,
                        instrument: player.activeInstrument,
                      })
                    }
                    className="w-full text-xs sm:text-sm font-display font-semibold text-zinc-900 dark:text-white hover:text-violet-600 dark:hover:text-violet-400 truncate block text-left cursor-pointer"
                  >
                    {currentSong.title}
                  </button>
                  <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {currentSong.artistName}
                    <span className="hidden sm:inline">
                      {' '}· {isPreviewMode ? 'Prévia (30s)' : 'YouTube · Vídeo Completo'} ·{' '}
                    </span>
                    <span className="sm:hidden"> · </span>
                    <span className="font-mono-chord text-violet-600 dark:text-violet-400 font-semibold">
                      {activeKey}
                    </span>
                    {isPreviewMode && (
                      <button
                        type="button"
                        onClick={() => setAuthModalOpen(true)}
                        className="ml-2 text-[11px] font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                      >
                        Entrar
                      </button>
                    )}
                  </p>
                </div>
              </>
            ) : null}
          </div>

          {/* Center Controls + Scrub (scrub visible sm+ only) */}
          <div className="shrink-0 sm:flex-1 sm:min-w-0 sm:max-w-xl flex flex-col items-center justify-center gap-1">
            <div className="flex items-center gap-0.5 sm:gap-4">
              <button
                type="button"
                onClick={toggleShuffle}
                className={`hidden sm:inline-flex p-1.5 rounded-lg transition-colors cursor-pointer ${
                  player.shuffle
                    ? 'text-violet-600 dark:text-violet-400 bg-violet-500/10'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                }`}
                title={t.player.shuffle}
              >
                <Shuffle className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={prevTrack}
                disabled={!currentSong}
                className="p-1.5 rounded-lg text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                title={t.player.previous}
                aria-label={t.player.previous}
              >
                <SkipBack className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              <button
                type="button"
                onClick={togglePlayPause}
                disabled={!currentSong}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer shrink-0"
                title={player.isPlaying ? t.player.pause : t.player.play}
                aria-label={player.isPlaying ? t.player.pause : t.player.play}
              >
                {player.isPlaying ? (
                  <Pause className="w-4 h-4 sm:w-5 sm:h-5" />
                ) : (
                  <Play className="w-4 h-4 sm:w-5 sm:h-5 ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={nextTrack}
                disabled={!currentSong}
                className="p-1.5 rounded-lg text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                title={t.player.next}
                aria-label={t.player.next}
              >
                <SkipForward className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              <button
                type="button"
                onClick={cycleRepeat}
                className={`hidden sm:inline-flex p-1.5 rounded-lg transition-colors cursor-pointer ${
                  player.repeat !== 'off'
                    ? 'text-violet-600 dark:text-violet-400 bg-violet-500/10'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                }`}
                title={
                  player.repeat === 'one'
                    ? t.player.repeatOne
                    : player.repeat === 'all'
                    ? t.player.repeatAll
                    : t.player.repeatOff
                }
              >
                {player.repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
              </button>
            </div>

            <div className="hidden sm:flex w-full items-center gap-2">
              <span className="text-[11px] font-mono-chord text-zinc-500 dark:text-zinc-400 w-9 text-right">
                {formatDuration(player.currentTimeSec)}
              </span>
              <input
                type="range"
                min={0}
                max={player.durationSec || 100}
                value={player.currentTimeSec}
                onChange={(e) => seekTo(Number(e.target.value))}
                disabled={!currentSong}
                aria-label="Progresso da música"
                className="w-full h-1.5 accent-violet-600 bg-zinc-200 dark:bg-zinc-800 rounded-lg cursor-pointer"
                style={{
                  backgroundImage: `linear-gradient(to right, #7C3AED ${progressPct}%, transparent ${progressPct}%)`,
                }}
              />
              <span className="text-[11px] font-mono-chord text-zinc-500 dark:text-zinc-400 w-9">
                {formatDuration(player.durationSec)}
              </span>
            </div>
          </div>

          {/* Right Controls: Mobile groups secondary actions into More menu; Desktop shows full bar */}
          <div className="flex items-center justify-end gap-0.5 sm:gap-1.5 shrink-0 sm:w-72">
            <button
              type="button"
              onClick={() =>
                navigate({
                  page: 'song',
                  songId: currentSong.id,
                  instrument: player.activeInstrument,
                })
              }
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-[#2E2740] text-zinc-700 dark:text-zinc-200 hover:border-violet-500 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {t.player.openSong}
            </button>

            <div className="hidden lg:flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleMute}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                {player.muted || player.volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={player.muted ? 0 : player.volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Volume"
                className="w-16 h-1.5 accent-violet-600 cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setQueueOpen(false);
                setDeviceMenuOpen((v) => !v);
              }}
              className={`hidden sm:inline-flex p-2 rounded-lg transition-colors cursor-pointer relative ${
                deviceMenuOpen || isRemotePlaying
                  ? 'bg-violet-600 text-white'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10'
              }`}
              title={
                isRemotePlaying
                  ? `Tocando em ${activeDeviceName} (clique para alternar)`
                  : 'Controle pelo celular ou alternar dispositivo'
              }
              aria-label="Controle pelo celular ou alternar dispositivo"
            >
              {activeDeviceIsMobile ? (
                <Smartphone className="w-4 h-4" />
              ) : (
                <Monitor className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (isPreviewMode) {
                  showToast('Faça login para assistir ao vídeo e ouvir a música completa.', 4200);
                  return;
                }
                if (!showVisibleYoutubeFrame) {
                  setVideoDismissedWhilePaused(false);
                  if (!player.isPlaying) {
                    togglePlayPause();
                  }
                  return;
                }
                const nextW =
                  resolvedVideoWidth < 310
                    ? clampVideoWidth(356)
                    : resolvedVideoWidth < 460
                    ? clampVideoWidth(520)
                    : clampVideoWidth(240);
                setCustomVideoWidth(nextW);
                if (miniVideoPos) {
                  setMiniVideoPos((prev) =>
                    prev
                      ? clampMiniVideoPos(prev.x, prev.y, nextW, Math.round((nextW * 9) / 16) + 30)
                      : prev
                  );
                }
              }}
              className={`hidden sm:inline-flex p-2 rounded-lg transition-colors cursor-pointer ${
                showVisibleYoutubeFrame && !isPreviewMode
                  ? 'bg-violet-600 text-white'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10'
              }`}
              title={
                isPreviewMode
                  ? 'Faça login para assistir ao vídeo completo'
                  : !showVisibleYoutubeFrame
                  ? 'Abrir vídeo do YouTube e reproduzir'
                  : 'Alternar tamanho do vídeo (ou arraste os cantos da janela)'
              }
              aria-label="Controle de tamanho e exibição do vídeo do YouTube"
            >
              <Video className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setDeviceMenuOpen(false);
                setQueueOpen((v) => !v);
              }}
              className={`hidden sm:inline-flex p-2 rounded-lg transition-colors cursor-pointer ${
                queueOpen
                  ? 'bg-violet-600 text-white'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10'
              }`}
              title={t.player.queue}
            >
              <ListMusic className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setDeviceMenuOpen(false);
                setQueueOpen(false);
                openPresentationMode(currentSong.id, player.activeInstrument);
              }}
              className="hidden sm:inline-flex p-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10 hover:text-violet-600 dark:hover:text-violet-400 transition-colors cursor-pointer"
              title="Modo Apresentação (Letra em foco)"
              aria-label="Modo Apresentação"
            >
              <Maximize2 className="w-4 h-4" />
            </button>

            {/* Mobile-only grouped options trigger */}
            <button
              type="button"
              onClick={() => {
                setDeviceMenuOpen(false);
                setQueueOpen(false);
                setMobileMoreOpen((v) => !v);
              }}
              className={`sm:hidden p-1.5 rounded-lg transition-colors cursor-pointer ${
                mobileMoreOpen || deviceMenuOpen || queueOpen
                  ? 'bg-violet-600 text-white'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10'
              }`}
              title="Mais opções"
              aria-label="Mais opções do player"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={stopAndClosePlayer}
              className="p-1.5 sm:p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              title={t.modals.close}
              aria-label={t.modals.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </footer>
    </>
  );
};
