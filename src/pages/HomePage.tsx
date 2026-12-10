import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Heart,
  Pause,
  Users,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { STUDIO_ASSETS } from '../utils/assets';
import { SafeArtwork } from '../components/Artwork';
import { formatDuration } from '../components/IntegratedPlayer';
import { PlayingBars, TrackPlayButton } from '../components/PlayingIndicator';

export const HomePage: React.FC = () => {
  const {
    t,
    isPro,
    artists,
    visibleSongs,
    loadingCharts,
    history,
    studio,
    personalPlaylists,
    favoriteSongIds,
    isVisitor,
    navigate,
    player,
    playSong,
    playPlaylist,
    togglePlayPause,
    toggleFavorite,
    requireAuth,
    getSongById,
  } = useStudio();

  const [slideIdx, setSlideIdx] = useState(0);
  const slides = t.home.heroSlides;
  const slideImages = [
    STUDIO_ASSETS.heroStudioStage,
    STUDIO_ASSETS.heroBandRehearsal,
    STUDIO_ASSETS.artistMoradaCover,
    STUDIO_ASSETS.albumWorshipAcoustic,
    STUDIO_ASSETS.albumElectricSession,
  ];

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  const handleHeroCta = () => {
    if (slideIdx === 1) requireAuth(() => navigate({ page: 'studio' }));
    else if (slideIdx === 2) requireAuth(() => navigate({ page: 'library', tab: 'playlists' }));
    else if (slideIdx === 3) requireAuth(() => navigate({ page: 'create' }));
    else navigate({ page: 'explore' });
  };

  const topSongs = [...visibleSongs]
    .sort((a, b) => b.accessCount - a.accessCount)
    .slice(0, 6);

  return (
    <div className="space-y-8">
      {/* 5-Slide Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-zinc-200 dark:border-[#2A2438] bg-[#141022] min-h-[250px] sm:min-h-[300px] flex items-end">
        <img
          src={slideImages[slideIdx % slideImages.length]}
          alt={slides[slideIdx].title}
          className="absolute inset-0 w-full h-full object-cover opacity-55 transition-opacity duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0A10] via-[#0B0A10]/80 to-transparent" />

        <div className="relative z-10 w-full p-6 sm:p-9 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-violet-300 mb-2">
              {slides[slideIdx].eyebrow}
            </p>
            <h1 className="font-display font-extrabold text-2xl sm:text-4xl text-white leading-tight">
              {slides[slideIdx].title}
            </h1>
            <p className="text-sm sm:text-base text-zinc-200 mt-2.5 max-w-lg">
              {slides[slideIdx].subtitle}
            </p>
            <button
              type="button"
              onClick={handleHeroCta}
              className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <span>{slides[slideIdx].cta}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Slide Dots & Arrows (1/5) */}
          <div className="flex items-center gap-3 self-start sm:self-end">
            <span className="text-xs font-mono-chord text-zinc-300 mr-1">
              {slideIdx + 1}/{slides.length}
            </span>
            <div className="flex items-center gap-1.5">
              {slides.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSlideIdx(i)}
                  aria-label={`Slide ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    i === slideIdx ? 'w-6 bg-violet-400' : 'w-2 bg-white/30 hover:bg-white/60'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1 ml-1">
              <button
                type="button"
                onClick={() => setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label="Banner anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSlideIdx((prev) => (prev + 1) % slides.length)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label="Próximo banner"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Top Artistas Horizontal Strip */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <h2 className="font-display font-bold text-lg sm:text-xl text-zinc-900 dark:text-white">
              {t.home.topArtists}
            </h2>
            {loadingCharts && (
              <span className="inline-block w-3.5 h-3.5 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
            )}
          </div>
          <button
            type="button"
            onClick={() => navigate({ page: 'explore', tab: 'artists' })}
            className="text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
          >
            {t.home.seeAll}
          </button>
        </div>

        <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
          {artists.map((artist) => (
            <button
              key={artist.id}
              type="button"
              onClick={() => navigate({ page: 'artist', artistId: artist.id })}
              className="group shrink-0 w-24 sm:w-28 flex flex-col items-center text-center cursor-pointer"
            >
              <div className="p-0.5 rounded-full border-2 border-transparent group-hover:border-violet-500 transition-colors">
                <SafeArtwork
                  src={artist.avatarImage}
                  alt={artist.name}
                  initials={artist.initials}
                  accentColor={artist.accentColor}
                  shape="circle"
                  variant="artist"
                  className="w-20 h-20 sm:w-24 sm:h-24"
                />
              </div>
              <span className="mt-2 text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-200 group-hover:text-violet-600 dark:group-hover:text-violet-400 truncate w-full">
                {artist.name}
              </span>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate w-full">
                {artist.genres[0]}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Two-Column Core: Músicas mais acessadas + Continue de onde paraste + Meu Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Músicas mais acessadas */}
        <section className="xl:col-span-7 rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-lg text-zinc-900 dark:text-white">
              {t.home.mostAccessed}
            </h2>
            <button
              type="button"
              onClick={() => navigate({ page: 'explore', tab: 'songs' })}
              className="text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
            >
              {t.home.seeAll}
            </button>
          </div>

          <div className="divide-y divide-zinc-100 dark:divide-white/5">
            {topSongs.map((song, idx) => {
              const isFav = favoriteSongIds.includes(song.id);
              const isCurrentSong = player.currentSongId === song.id;
              return (
                <div
                  key={song.id}
                  className={`py-3 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 group transition-colors ${
                    isCurrentSong ? 'bg-violet-500/10' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-5 flex items-center justify-center text-sm font-mono-chord font-bold text-zinc-400 shrink-0">
                      {isCurrentSong ? (
                        <PlayingBars active={player.isPlaying} />
                      ) : (
                        idx + 1
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate({ page: 'song', songId: song.id })}
                      className="shrink-0 cursor-pointer"
                    >
                      <SafeArtwork
                        src={song.coverImage}
                        alt={song.title}
                        accentColor={song.coverAccent}
                        className="w-11 h-11"
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'song', songId: song.id })}
                        className={`w-full text-sm font-display font-semibold text-left break-words line-clamp-2 leading-snug cursor-pointer ${
                          isCurrentSong
                            ? 'text-violet-600 dark:text-violet-300'
                            : 'text-zinc-900 dark:text-white hover:text-violet-600 dark:hover:text-violet-400'
                        }`}
                      >
                        {song.title}
                      </button>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                        {song.artistName} · {song.genre} ·{' '}
                        <span className="font-mono-chord">{song.originalKey}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="hidden sm:inline text-xs font-mono-chord text-zinc-400">
                      {formatDuration(song.durationSec)}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(song.id)}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                        isFav
                          ? 'text-rose-500'
                          : 'text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                      aria-label={t.common.favorite}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500' : ''}`} />
                    </button>
                    <TrackPlayButton
                      size="sm"
                      variant="soft"
                      isCurrent={isCurrentSong}
                      isPlaying={player.isPlaying}
                      onPlay={() => playSong(song.id)}
                      onTogglePause={togglePlayPause}
                      playTitle={t.common.play}
                      pauseTitle={t.player.pause}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right Stack: Continue de onde paraste + Meu Studio card */}
        <div className="xl:col-span-5 space-y-6">
          {/* Continue de onde paraste */}
          <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5">
            <h2 className="font-display font-bold text-lg text-zinc-900 dark:text-white mb-4">
              {t.home.continueFrom}
            </h2>
            <div className="space-y-3">
              {history.slice(0, 3).map((entry) => {
                const song = getSongById(entry.songId);
                if (!song) return null;
                const isCurrentSong = player.currentSongId === song.id;
                const pct = Math.min(
                  100,
                  Math.max(4, Math.round((entry.progressSec / (entry.durationSec || song.durationSec)) * 100))
                );
                return (
                  <div
                    key={entry.songId}
                    className={`p-3 rounded-xl border flex items-center gap-3 transition-colors ${
                      isCurrentSong
                        ? 'border-violet-500 bg-violet-500/10'
                        : 'border-zinc-200/80 dark:border-[#262038] bg-zinc-50 dark:bg-[#191525]'
                    }`}
                  >
                    <SafeArtwork
                      src={song.coverImage}
                      alt={song.title}
                      accentColor={song.coverAccent}
                      className="w-12 h-12 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-1.5 flex-1 min-w-0">
                          {isCurrentSong && <PlayingBars active={player.isPlaying} />}
                          <button
                            type="button"
                            onClick={() => navigate({ page: 'song', songId: song.id })}
                            className={`flex-1 min-w-0 text-sm font-semibold text-left break-words line-clamp-2 leading-snug cursor-pointer ${
                              isCurrentSong
                                ? 'text-violet-600 dark:text-violet-300'
                                : 'text-zinc-900 dark:text-white hover:text-violet-500'
                            }`}
                          >
                            {song.title}
                          </button>
                        </div>
                        <span className="text-[11px] font-mono-chord text-zinc-500 dark:text-zinc-400 shrink-0 pt-0.5">
                          {formatDuration(entry.progressSec)} / {formatDuration(entry.durationSec)}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                        {song.artistName} · {entry.formatLabel} · {t.home.progressLabel} {pct}%
                      </p>
                      <div className="mt-2 h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                        <div className="h-full bg-violet-600 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <TrackPlayButton
                      isCurrent={isCurrentSong}
                      isPlaying={player.isPlaying}
                      onPlay={() => playSong(song.id)}
                      onTogglePause={togglePlayPause}
                      playTitle={t.common.play}
                      pauseTitle={t.player.pause}
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {/* Meu Studio Quick Access */}
          <section className="rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-950/80 via-[#181326] to-[#13101D] p-5 text-white">
            {studio ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {studio.coverImage ? (
                      <SafeArtwork
                        src={studio.coverImage}
                        alt={studio.name}
                        initials={studio.avatarInitials}
                        variant="artist"
                        className="w-11 h-11 rounded-xl shrink-0 border border-violet-400/40"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-violet-600/30 border border-violet-400/40 flex items-center justify-center font-display font-bold shrink-0">
                        {studio.avatarInitials}
                      </div>
                    )}
                    <div>
                      <h2 className="font-display font-bold text-lg">
                        {t.home.myStudioTitle} · {studio.name}
                      </h2>
                      <p className="text-xs text-violet-200/80">{t.home.myStudioSubtitle}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => requireAuth(() => navigate({ page: 'studio' }))}
                    className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    {t.home.accessStudio}
                  </button>
                </div>

                <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-violet-400" />
                    {studio.members.length} músicos ·{' '}
                    {isPro || studio.planName === 'Plano Pro'
                      ? `${studio.sessions.length} ${t.home.activeSessions} (Ilimitadas · Pro)`
                      : `${studio.sessions.length}/${Math.min(studio.maxSessions || 2, 2)} ${t.home.activeSessions}`}
                  </span>
                  <span className="font-mono-chord text-violet-300">
                    {studio.sessions[0]?.name || '0 sessões'}
                  </span>
                </div>
              </>
            ) : (
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-violet-600/30 border border-violet-400/40 flex items-center justify-center font-display font-bold">
                    <Users className="w-5 h-5 text-violet-200" />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-lg">{t.home.myStudioTitle}</h2>
                    <p className="text-xs text-violet-200/80">
                      Crie seu próprio Studio para ensaiar e compartilhar cifras com sua banda.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => requireAuth(() => navigate({ page: 'studio' }))}
                  className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  {t.studio.createStudioBtn}
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Personal Playlists Quick Shelf (Authenticated) */}
      {!isVisitor && personalPlaylists.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-lg sm:text-xl text-zinc-900 dark:text-white">
              {t.home.personalPlaylists}
            </h2>
            <button
              type="button"
              onClick={() => navigate({ page: 'library', tab: 'playlists' })}
              className="text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
            >
              {t.home.seeAll}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {personalPlaylists.map((pl) => {
              const isPlActive = Boolean(
                player.currentSongId &&
                  player.queueLabel === pl.title &&
                  pl.songIds.includes(player.currentSongId)
              );
              return (
                <div
                  key={pl.id}
                  className={`rounded-2xl border p-4 flex items-center gap-4 transition-colors ${
                    isPlActive
                      ? 'border-violet-500 bg-violet-500/10'
                      : 'border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] hover:border-violet-500/60'
                  }`}
                >
                  <SafeArtwork
                    src={pl.coverImage}
                    alt={pl.title}
                    accentColor={pl.accentColor}
                    variant="playlist"
                    className="w-14 h-14 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isPlActive && <PlayingBars active={player.isPlaying} />}
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'library', tab: 'playlists' })}
                        className={`font-display font-semibold text-sm truncate block text-left cursor-pointer ${
                          isPlActive
                            ? 'text-violet-600 dark:text-violet-300'
                            : 'text-zinc-900 dark:text-white hover:text-violet-500'
                        }`}
                      >
                        {pl.title}
                      </button>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                      {pl.songIds.length} {t.common.songsCount}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (isPlActive) togglePlayPause();
                      else playPlaylist(pl.id);
                    }}
                    aria-pressed={isPlActive}
                    className={`p-2.5 rounded-xl text-white shrink-0 transition-all cursor-pointer ${
                      isPlActive && player.isPlaying
                        ? 'bg-violet-500 ring-2 ring-violet-300 dark:ring-violet-400/70'
                        : 'bg-violet-600 hover:bg-violet-500'
                    }`}
                    title={isPlActive && player.isPlaying ? t.player.pause : t.library.playQueue}
                  >
                    {isPlActive && player.isPlaying ? (
                      <Pause className="w-4 h-4" />
                    ) : (
                      <Disc3 className="w-4 h-4" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
