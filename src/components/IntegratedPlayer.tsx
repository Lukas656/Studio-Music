import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  GripHorizontal,
  ListMusic,
  Maximize2,
  Monitor,
  Pause,
  Play,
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
  const [showMiniVideo, setShowMiniVideo] = useState(false);
  const [isDraggingVideo, setIsDraggingVideo] = useState(false);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const deviceMenuRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startClientX: number;
    startClientY: number;
    startPosX: number;
    startPosY: number;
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

  const clampMiniVideoPos = useCallback((x: number, y: number) => {
    const w = frameRef.current?.offsetWidth || 260;
    const h = frameRef.current?.offsetHeight || 180;
    const maxX = Math.max(8, window.innerWidth - w - 8);
    const maxY = Math.max(8, window.innerHeight - h - 8);
    return {
      x: Math.min(Math.max(8, x), maxX),
      y: Math.min(Math.max(8, y), maxY),
    };
  }, []);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag || !drag.active) return;
      const dx = e.clientX - drag.startClientX;
      const dy = e.clientY - drag.startClientY;
      setMiniVideoPos(clampMiniVideoPos(drag.startPosX + dx, drag.startPosY + dy));
    };

    const handlePointerUp = () => {
      if (!dragStateRef.current?.active && !isDraggingVideo) return;
      dragStateRef.current = null;
      setIsDraggingVideo(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isDraggingVideo, clampMiniVideoPos]);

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
    if (!showMiniVideo) return;
    const syncBounds = () => {
      setMiniVideoPos((prev) => (prev ? clampMiniVideoPos(prev.x, prev.y) : prev));
    };
    syncBounds();
    window.addEventListener('resize', syncBounds);
    return () => window.removeEventListener('resize', syncBounds);
  }, [showMiniVideo, clampMiniVideoPos]);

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

  const isPreviewMode = !user || player.playbackMode === 'preview';

  useEffect(() => {
    if (isPreviewMode && showMiniVideo) {
      setShowMiniVideo(false);
    }
  }, [isPreviewMode, showMiniVideo]);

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

  const activeDeviceId = player.activeDeviceId || localDevice.id;
  const isRemotePlaying = activeDeviceId !== localDevice.id;
  const activeDeviceName = player.activeDeviceName || localDevice.name;
  const activeDeviceIsMobile = (player.activeDeviceType || localDevice.type) === 'mobile';
  const overlayBottomClass = isRemotePlaying ? 'bottom-28' : 'bottom-24';

  return (
    <>
      {/* Persistent Full-Song YouTube Audio/Video Host (invisible unless Mini-Video is toggled on) */}
      <div
        ref={frameRef}
        style={
          hasCustomVideoPos && miniVideoPos
            ? { left: miniVideoPos.x, top: miniVideoPos.y }
            : undefined
        }
        className={`no-print fixed z-40 w-[260px] rounded-2xl border border-zinc-200 dark:border-[#2C253D] bg-black overflow-hidden shadow-2xl transition-opacity duration-200 ${
          hasCustomVideoPos ? '' : `${overlayBottomClass} right-4 sm:right-6`
        } ${
          showMiniVideo && currentSong
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none -z-10'
        }`}
      >
        <div
          onPointerDown={handleVideoHeaderPointerDown}
          title="Arraste para mover o vídeo pela tela"
          className={`flex items-center justify-between gap-2 px-3 py-1.5 bg-zinc-900 text-white text-[11px] select-none touch-none ${
            isDraggingVideo ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <GripHorizontal className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            <span className="truncate font-medium">
              {currentSong ? `${currentSong.title} — ${currentSong.artistName}` : 'Player'}
            </span>
          </div>
          <div
            className="flex items-center gap-0.5 shrink-0"
            onPointerDown={(e) => e.stopPropagation()}
          >
            {hasCustomVideoPos && (
              <button
                type="button"
                onClick={() => setMiniVideoPos(null)}
                className="p-0.5 rounded text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
                title="Restaurar posição padrão"
                aria-label="Restaurar posição padrão"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowMiniVideo(false)}
              className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
              aria-label={t.modals.close}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <div
          className={`aspect-video w-full bg-black ${
            isDraggingVideo ? 'pointer-events-none' : ''
          }`}
        >
          <div id="studio-yt-player-slot" className="w-full h-full" />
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

          <div className="p-2 space-y-1 max-h-64 overflow-y-auto">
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

          {(!user || user.provider !== 'google') && (
            <div className="px-4 py-2.5 border-t border-zinc-200 dark:border-[#2A2438] bg-zinc-50 dark:bg-[#120F1D]">
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Entre com a mesma conta Google no celular e no computador para sincronizar em tempo real.
              </p>
            </div>
          )}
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
        <div className="no-print fixed bottom-20 inset-x-0 z-30 h-8 bg-violet-600 text-white px-3 sm:px-6 flex items-center justify-between gap-3 text-xs shadow-sm">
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
          <div className="flex items-center gap-2 shrink-0">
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

      {/* Persistent Bottom Integrated Player Bar (hidden while Full-Page Presentation handles the bottom bar) */}
      <footer
        className={`no-print fixed bottom-0 inset-x-0 z-30 h-20 border-t border-zinc-200 dark:border-[#252035] bg-white/95 dark:bg-[#100E17]/95 backdrop-blur-md px-2.5 sm:px-6 items-center justify-between gap-2 sm:gap-3 ${
          presentationMode ? 'hidden' : 'flex'
        }`}
      >
        {/* Track Info */}
        <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 sm:flex-none sm:w-64 lg:w-72">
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
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  {currentSong.artistName} · {isPreviewMode ? 'Prévia (30s)' : 'Música Completa'} ·{' '}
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

        {/* Center Controls + Scrub */}
        <div className="flex-1 min-w-0 max-w-xl flex flex-col items-center justify-center gap-1">
          <div className="flex items-center gap-2 sm:gap-4">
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
            >
              <SkipBack className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            <button
              type="button"
              onClick={togglePlayPause}
              disabled={!currentSong}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer"
              title={player.isPlaying ? t.player.pause : t.player.play}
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

          <div className="w-full flex items-center gap-2">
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

        {/* Right Controls: Open Song, Volume, Devices, Mini-Video, Queue & Close */}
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
            className={`p-2 rounded-lg transition-colors cursor-pointer relative ${
              deviceMenuOpen || isRemotePlaying
                ? 'bg-violet-600 text-white'
                : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10'
            }`}
            title={
              isRemotePlaying
                ? `Tocando em ${activeDeviceName} (clique para alternar)`
                : 'Alternar dispositivo de reprodução'
            }
            aria-label="Alternar dispositivo de reprodução"
          >
            {activeDeviceIsMobile ? (
              <Smartphone className="w-4 h-4" />
            ) : (
              <Monitor className="w-4 h-4" />
            )}
            {syncDevices.length > 1 && !deviceMenuOpen && !isRemotePlaying && (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (isPreviewMode) {
                showToast('Faça login para assistir ao vídeo e ouvir a música completa.', 4200);
                return;
              }
              setShowMiniVideo((v) => !v);
            }}
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              showMiniVideo && !isPreviewMode
                ? 'bg-violet-600 text-white'
                : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10'
            }`}
            title={
              isPreviewMode
                ? 'Faça login para assistir ao vídeo completo'
                : showMiniVideo
                ? 'Ocultar vídeo'
                : 'Mostrar mini vídeo'
            }
          >
            <Video className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setDeviceMenuOpen(false);
              setQueueOpen((v) => !v);
            }}
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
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
              setShowMiniVideo(false);
              openPresentationMode(currentSong.id, player.activeInstrument);
            }}
            className="p-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10 hover:text-violet-600 dark:hover:text-violet-400 transition-colors cursor-pointer"
            title="Modo Apresentação (Letra em foco)"
            aria-label="Modo Apresentação"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={stopAndClosePlayer}
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            title={t.modals.close}
            aria-label={t.modals.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </>
  );
};
