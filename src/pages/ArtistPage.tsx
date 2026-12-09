import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Disc,
  Disc3,
  Heart,
  Loader2,
  Play,
  Share2,
  UserCheck,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { SafeArtwork } from '../components/Artwork';
import { formatDuration } from '../components/IntegratedPlayer';
import {
  ApiAlbumResult,
  fetchRealAlbumDetails,
  fetchRealArtistDetails,
} from '../services/musicApi';
import { Song } from '../types/studio';

export const ArtistPage: React.FC<{ artistId: string }> = ({ artistId }) => {
  const {
    t,
    getArtistById,
    visibleSongs,
    playlists,
    followedArtistIds,
    favoriteSongIds,
    toggleFollowArtist,
    toggleFavorite,
    navigate,
    playSong,
    playPlaylist,
    requireAuth,
    showToast,
    registerExternalArtist,
    registerExternalSong,
  } = useStudio();

  const [tab, setTab] = useState<'songs' | 'albums' | 'about' | 'playlists' | 'videos'>('songs');
  const [loadingArtist, setLoadingArtist] = useState(false);
  const [albums, setAlbums] = useState<ApiAlbumResult[]>([]);
  const [selectedAlbum, setSelectedAlbum] = useState<ApiAlbumResult | null>(null);
  const [albumTracks, setAlbumTracks] = useState<Song[]>([]);
  const [loadingAlbum, setLoadingAlbum] = useState(false);

  const artist = getArtistById(artistId);

  // Fetch real artist profile, MusicBrainz bio, top tracks and albums on mount / artist change
  useEffect(() => {
    let active = true;
    setLoadingArtist(true);
    fetchRealArtistDetails(artistId, artist?.name)
      .then((res) => {
        if (!active || !res) return;
        registerExternalArtist({ ...res.artist, id: artistId });
        res.songs.forEach((s) =>
          registerExternalSong({ ...s, artistId })
        );
        setAlbums(res.albums);
      })
      .finally(() => {
        if (active) setLoadingArtist(false);
      });
    return () => {
      active = false;
    };
  }, [artistId, artist?.name, registerExternalArtist, registerExternalSong]);

  const handleOpenAlbum = async (album: ApiAlbumResult) => {
    if (selectedAlbum?.id === album.id) {
      setSelectedAlbum(null);
      return;
    }
    setSelectedAlbum(album);
    setAlbumTracks([]);
    setLoadingAlbum(true);
    try {
      const details = await fetchRealAlbumDetails(album.id);
      if (details) {
        const mapped = details.tracks.map((tr) => ({ ...tr, artistId }));
        mapped.forEach(registerExternalSong);
        setAlbumTracks(mapped);
      }
    } finally {
      setLoadingAlbum(false);
    }
  };

  const artistSongs = useMemo(() => {
    const artistLower = artist?.name.toLowerCase();
    const list = visibleSongs.filter(
      (s) =>
        s.artistId === artistId ||
        (artistLower && s.artistName.toLowerCase() === artistLower)
    );
    const sorted = [...list].sort((a, b) => {
      // Prioritize real Deezer/iTunes catalog tracks when sorting duplicates, then by richness/accessCount
      const aReal = a.deezerId || a.itunesId ? 1 : 0;
      const bReal = b.deezerId || b.itunesId ? 1 : 0;
      const aCount = Object.keys(a.arrangements).length;
      const bCount = Object.keys(b.arrangements).length;
      return bReal - aReal || bCount - aCount || b.accessCount - a.accessCount;
    });

    const deduped = new Map<string, Song>();
    for (const s of sorted) {
      const normTitle = s.title
        .toLowerCase()
        .replace(/\s*[\(\[](?:ao vivo|live|acústico|acoustic)[^)\]]*[\)\]]/gi, '')
        .replace(/\s*[-–—]\s*(?:ao vivo|live).*$/gi, '')
        .trim();
      if (!deduped.has(normTitle)) {
        deduped.set(normTitle, s);
      }
    }
    return Array.from(deduped.values());
  }, [visibleSongs, artistId, artist?.name]);

  const artistPlaylists = useMemo(
    () =>
      playlists.filter((pl) =>
        pl.songIds.some((id) => artistSongs.some((s) => s.id === id))
      ),
    [playlists, artistSongs]
  );

  const videoSongs = useMemo(
    () => artistSongs.filter((s) => Boolean(s.youtubeId)),
    [artistSongs]
  );

  if (!artist) {
    return (
      <div className="p-8 rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] text-center space-y-2">
        {loadingArtist ? (
          <div className="inline-flex items-center gap-2 text-sm text-zinc-500">
            <Loader2 className="w-4 h-4 animate-spin text-violet-500" />
            <span>Carregando perfil oficial do artista...</span>
          </div>
        ) : (
          <p className="text-sm text-zinc-500">Artista não encontrado.</p>
        )}
      </div>
    );
  }

  const isFollowing = followedArtistIds.includes(artist.id);

  return (
    <div className="space-y-6">
      {/* Artist Banner & Identity */}
      <section className="rounded-2xl overflow-hidden border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E]">
        <div className="relative h-44 sm:h-56 bg-[#141022]">
          <SafeArtwork
            src={artist.coverImage}
            alt={artist.name}
            initials={artist.initials}
            accentColor={artist.accentColor}
            shape="banner"
            className="w-full h-full rounded-none opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#110E1A] via-[#110E1A]/40 to-transparent" />
        </div>

        <div className="px-4 sm:px-8 pb-6 -mt-10 relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 min-w-0">
          <div className="flex items-end gap-3.5 sm:gap-4 min-w-0">
            <div className="p-1 rounded-full bg-white dark:bg-[#14111E] shrink-0">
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
            <div className="pb-1 min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="font-display font-extrabold text-xl sm:text-3xl text-zinc-900 dark:text-white break-words">
                  {artist.name}
                </h1>
                {artist.verified && (
                  <CheckCircle2
                    className="w-5 h-5 text-violet-500 shrink-0"
                    aria-label={t.artist.verified}
                  />
                )}
              </div>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5 break-words">
                {artist.genres.join(' · ')} · {artist.monthlyListeners}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => toggleFollowArtist(artist.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                isFollowing
                  ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                  : 'bg-violet-600 hover:bg-violet-500 text-white'
              }`}
            >
              {isFollowing ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              <span>{isFollowing ? t.artist.following : t.artist.follow}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href).catch(() => {});
                showToast(t.common.copiedLink);
              }}
              className="p-2.5 rounded-xl border border-zinc-200 dark:border-[#2A2438] text-zinc-600 dark:text-zinc-300 hover:border-violet-500 cursor-pointer"
              title={t.common.share}
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Stats & Sub-tabs */}
        <div className="px-5 sm:px-8 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-zinc-100 dark:border-white/5 pt-4">
          <div className="flex flex-wrap gap-2">
            {(['songs', 'albums', 'about', 'playlists', 'videos'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  tab === k
                    ? 'bg-violet-600 text-white'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5'
                }`}
              >
                {k === 'albums' ? t.artist.albums : t.artist.tabs[k]}
              </button>
            ))}
          </div>

          <p className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-2">
            {loadingArtist && <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-500" />}
            <span>
              {albums.length || artist.albumCount} {t.artist.albums} · {artistSongs.length}{' '}
              {t.artist.songs}
            </span>
          </p>
        </div>
      </section>

      {/* Songs Tab */}
      {tab === 'songs' && (
        <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] divide-y divide-zinc-100 dark:divide-white/5 overflow-hidden">
          {artistSongs.map((song, idx) => {
            const isFav = favoriteSongIds.includes(song.id);
            const formats = Array.from(
              new Set(
                Object.values(song.arrangements).flatMap((a) => a?.availableFormats || [])
              )
            ).slice(0, 4);
            return (
              <div
                key={song.id}
                className="p-3.5 sm:px-6 flex items-center justify-between gap-2.5 sm:gap-3 min-w-0"
              >
                <div className="flex items-center gap-2.5 sm:gap-3.5 flex-1 min-w-0">
                  <span className="w-5 text-xs font-mono-chord text-zinc-400 text-center shrink-0">
                    {idx + 1}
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
                      className="w-11 h-11 shrink-0"
                    />
                  </button>
                  <div className="flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => navigate({ page: 'song', songId: song.id })}
                      className="w-full font-display font-semibold text-sm sm:text-base text-zinc-900 dark:text-white hover:text-violet-500 text-left break-words line-clamp-2 leading-snug cursor-pointer"
                    >
                      {song.title}
                    </button>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {song.album} · <span className="font-mono-chord">{song.originalKey}</span> ·{' '}
                      {formats.map((f) => t.formats[f]).join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <span className="hidden sm:inline text-xs font-mono-chord text-zinc-400">
                    {formatDuration(song.durationSec)}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(song.id)}
                    className={`p-2 rounded-lg cursor-pointer ${
                      isFav ? 'text-rose-500' : 'text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      playSong(song.id, {
                        queueIds: artistSongs.map((s) => s.id),
                        queueLabel: artist.name,
                      })
                    }
                    className="p-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Albums Tab */}
      {tab === 'albums' && (
        <section className="space-y-4">
          {albums.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-8 text-sm text-zinc-500 text-center">
              {loadingArtist ? 'Carregando discografia...' : 'Nenhum álbum retornado para este artista.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {albums.map((alb) => {
                const isSelected = selectedAlbum?.id === alb.id;
                return (
                  <button
                    key={alb.id}
                    type="button"
                    onClick={() => void handleOpenAlbum(alb)}
                    className={`rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-violet-500 bg-violet-500/10'
                        : 'border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] hover:border-violet-500/60'
                    }`}
                  >
                    <SafeArtwork
                      src={alb.coverImage}
                      alt={alb.title}
                      className="w-full aspect-square mb-3"
                    />
                    <div className="font-display font-semibold text-sm text-zinc-900 dark:text-white truncate">
                      {alb.title}
                    </div>
                    {alb.releaseDate && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {alb.releaseDate.slice(0, 4)}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {selectedAlbum && (
            <div className="rounded-2xl border border-violet-500/40 bg-white dark:bg-[#14111E] p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-zinc-100 dark:border-white/5">
                <div className="flex items-center gap-2.5">
                  <Disc className="w-5 h-5 text-violet-500" />
                  <h3 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                    {selectedAlbum.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAlbum(null)}
                  className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {loadingAlbum ? (
                <div className="py-5 flex items-center justify-center gap-2 text-xs text-zinc-500">
                  <Loader2 className="w-4 h-4 animate-spin text-violet-500" />
                  <span>Carregando faixas do álbum...</span>
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-white/5">
                  {albumTracks.map((tr, idx) => (
                    <div key={tr.id} className="py-2.5 flex items-center justify-between gap-3 min-w-0">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <span className="w-5 text-xs font-mono-chord text-zinc-400 text-center shrink-0">
                          {idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate({ page: 'song', songId: tr.id })}
                          className="w-full text-sm font-semibold text-zinc-900 dark:text-white hover:text-violet-500 text-left break-words line-clamp-2 leading-snug cursor-pointer"
                        >
                          {tr.title}
                        </button>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-mono-chord text-zinc-400">
                          {formatDuration(tr.durationSec)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            playSong(tr.id, {
                              queueIds: albumTracks.map((x) => x.id),
                              queueLabel: selectedAlbum.title,
                            })
                          }
                          className="p-1.5 rounded-lg bg-violet-600 text-white cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {tab === 'about' && (
        <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-6">
          <h2 className="font-display font-bold text-lg text-zinc-900 dark:text-white mb-2">
            {artist.name}
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed max-w-3xl">
            {artist.bio}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-4">
            {artist.genres.join(' · ')} · {artist.monthlyListeners}
          </p>
        </section>
      )}

      {tab === 'playlists' && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {artistPlaylists.map((pl) => (
            <div
              key={pl.id}
              className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-4 flex items-center gap-4"
            >
              <SafeArtwork
                src={pl.coverImage}
                alt={pl.title}
                accentColor={pl.accentColor}
                variant="playlist"
                className="w-14 h-14 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="font-display font-semibold text-sm text-zinc-900 dark:text-white truncate">
                  {pl.title}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {pl.songIds.length} {t.common.songsCount}
                </p>
              </div>
              <button
                type="button"
                onClick={() => playPlaylist(pl.id)}
                className="p-2.5 rounded-xl bg-violet-600 text-white cursor-pointer"
              >
                <Disc3 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </section>
      )}

      {tab === 'videos' && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {videoSongs.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-8 text-sm text-zinc-500">
              Clique em qualquer música acima para carregar automaticamente o vídeo oficial do YouTube.
            </div>
          ) : (
            videoSongs.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => navigate({ page: 'song', songId: s.id })}
                className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-4 flex items-center gap-4 text-left hover:border-violet-500 cursor-pointer"
              >
                <div className="w-12 h-12 rounded-xl bg-violet-600/15 text-violet-500 flex items-center justify-center shrink-0">
                  <Video className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-semibold text-sm text-zinc-900 dark:text-white truncate">
                    {s.title}
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {s.album} · YouTube ({s.youtubeEmbedAllowed === false ? 'Link externo' : 'Incorporado'})
                  </p>
                </div>
              </button>
            ))
          )}
        </section>
      )}

      {/* Editorial Promo Banner */}
      <section className="rounded-2xl border border-violet-500/30 bg-gradient-to-r from-[#1A142D] to-[#120F1D] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-white">
        <div>
          <p className="text-xs uppercase tracking-widest font-semibold text-violet-300">
            {t.artist.promoEyebrow}
          </p>
          <h3 className="font-display font-bold text-xl sm:text-2xl mt-1">
            {t.artist.promoTitle}
          </h3>
          <p className="text-sm text-zinc-300 mt-1 max-w-xl">{t.artist.promoSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => requireAuth(() => navigate({ page: 'studio' }))}
          className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold shrink-0 cursor-pointer"
        >
          {t.artist.promoCta}
        </button>
      </section>
    </div>
  );
};
