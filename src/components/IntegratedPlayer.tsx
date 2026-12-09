import React, { useState } from 'react';
import {
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  ExternalLink,
  Video,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { SafeArtwork } from './Artwork';
import { transposeChord } from '../utils/chords';

export function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export const IntegratedPlayer: React.FC = () => {
  const {
    player,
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
    navigate,
    t,
  } = useStudio();

  const [queueOpen, setQueueOpen] = useState(false);
  const [showMiniVideo, setShowMiniVideo] = useState(false);

  const currentSong = player.currentSongId ? getSongById(player.currentSongId) : undefined;
  const activeKey = currentSong
    ? transposeChord(currentSong.originalKey, player.transposeSteps)
    : '';
  const progressPct =
    player.durationSec > 0
      ? Math.min(100, Math.round((player.currentTimeSec / player.durationSec) * 100))
      : 0;

  return (
    <>
      {/* Persistent Full-Song YouTube Audio/Video Host (invisible unless Mini-Video is toggled on) */}
      <div
        className={`fixed bottom-24 right-4 sm:right-6 z-40 w-[260px] rounded-2xl border border-zinc-200 dark:border-[#2C253D] bg-black overflow-hidden shadow-2xl transition-opacity duration-200 ${
          showMiniVideo && player.playbackMode === 'youtube' && currentSong
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none -z-10'
        }`}
      >
        <div className="flex items-center justify-between px-3 py-1.5 bg-zinc-900 text-white text-[11px]">
          <span className="truncate font-medium">
            {currentSong ? `${currentSong.title} — ${currentSong.artistName}` : 'Player'}
          </span>
          <button
            type="button"
            onClick={() => setShowMiniVideo(false)}
            className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
            aria-label={t.modals.close}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="aspect-video w-full bg-black">
          <div id="studio-yt-player-slot" className="w-full h-full" />
        </div>
      </div>

      {/* Queue Drawer */}
      {queueOpen && (
        <div className="fixed bottom-24 right-4 sm:right-6 z-40 w-[calc(100%-2rem)] sm:w-96 max-h-[60vh] flex flex-col rounded-2xl border border-zinc-200 dark:border-[#2C253D] bg-white dark:bg-[#161321] shadow-2xl overflow-hidden">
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
                  onClick={() =>
                    playSong(id, {
                      queueIds: player.queueSongIds,
                      queueLabel: player.queueLabel,
                      instrument: player.activeInstrument,
                    })
                  }
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-violet-500/10 text-violet-700 dark:text-violet-300'
                      : 'hover:bg-zinc-50 dark:hover:bg-white/5'
                  }`}
                >
                  <span className="w-5 text-xs font-mono-chord text-zinc-400 text-center">
                    {isCurrent && player.isPlaying ? '▶' : idx + 1}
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

      {/* Persistent Bottom Integrated Player Bar */}
      <footer className="fixed bottom-0 inset-x-0 z-30 h-20 border-t border-zinc-200 dark:border-[#252035] bg-white/95 dark:bg-[#100E17]/95 backdrop-blur-md px-2.5 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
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
                  {currentSong.artistName} ·{' '}
                  {player.playbackMode === 'youtube'
                    ? 'Música Completa'
                    : player.playbackMode === 'preview'
                    ? 'Prévia Oficial'
                    : t.instruments[player.activeInstrument]}{' '}
                  ·{' '}
                  <span className="font-mono-chord text-violet-600 dark:text-violet-400 font-semibold">
                    {activeKey}
                  </span>
                </p>
              </div>
            </>
          ) : (
            <div className="min-w-0">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200 truncate">
                {t.player.emptyTitle}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {t.player.emptySubtitle}
              </p>
            </div>
          )}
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

        {/* Right Volume, Open Song & Queue */}
        <div className="flex items-center justify-end gap-1 sm:gap-2 shrink-0 sm:w-64">
          {currentSong && (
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
          )}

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

          {currentSong && player.playbackMode === 'youtube' && (
            <button
              type="button"
              onClick={() => setShowMiniVideo((v) => !v)}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                showMiniVideo
                  ? 'bg-violet-600 text-white'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10'
              }`}
              title={showMiniVideo ? 'Ocultar vídeo' : 'Mostrar mini vídeo'}
            >
              <Video className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setQueueOpen((v) => !v)}
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              queueOpen
                ? 'bg-violet-600 text-white'
                : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10'
            }`}
            title={t.player.queue}
          >
            <ListMusic className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </>
  );
};
