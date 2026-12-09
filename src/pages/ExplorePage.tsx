import React, { useEffect, useMemo, useState } from 'react';
import {
  Disc,
  Disc3,
  Heart,
  ListPlus,
  Loader2,
  Play,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { Artist, ContentFormat, GenreType, Song } from '../types/studio';
import { SafeArtwork } from '../components/Artwork';
import { formatDuration } from '../components/IntegratedPlayer';
import {
  ApiAlbumResult,
  fetchRealAlbumDetails,
  searchRealMusic,
} from '../services/musicApi';

const GENRES: GenreType[] = ['Gospel', 'Rock', 'Pop', 'Reggae', 'MPB', 'Outro'];
const FORMAT_FILTERS: ContentFormat[] = ['cifra', 'tablatura', 'partitura', 'letra', 'video'];

export const ExplorePage: React.FC<{
  initialQuery?: string;
  initialTab?: 'all' | 'artists' | 'songs' | 'bands' | 'albums' | 'playlists';
}> = ({ initialQuery = '', initialTab = 'all' }) => {
  const {
    t,
    artists,
    visibleSongs,
    playlists,
    favoriteSongIds,
    navigate,
    playSong,
    playPlaylist,
    toggleFavorite,
    requireAuth,
    setPlaylistModalSongId,
    setStudioModalSongId,
    registerExternalArtist,
    registerExternalSong,
  } = useStudio();

  const [query, setQuery] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState<
    'all' | 'artists' | 'songs' | 'bands' | 'albums' | 'playlists'
  >(initialTab);
  const [genre, setGenre] = useState<GenreType | 'all'>('all');
  const [format, setFormat] = useState<ContentFormat | 'all'>('all');

  const [searchingApi, setSearchingApi] = useState(false);
  const [apiArtists, setApiArtists] = useState<Artist[]>([]);
  const [apiSongs, setApiSongs] = useState<Song[]>([]);
  const [apiAlbums, setApiAlbums] = useState<ApiAlbumResult[]>([]);

  const [selectedAlbum, setSelectedAlbum] = useState<ApiAlbumResult | null>(null);
  const [albumTracks, setAlbumTracks] = useState<Song[]>([]);
  const [loadingAlbum, setLoadingAlbum] = useState(false);

  const qTrimmed = query.trim();
  const qLower = qTrimmed.toLowerCase();

  // Live Multi-API search (Deezer + iTunes BR)
  useEffect(() => {
    if (qTrimmed.length < 2) {
      setApiArtists([]);
      setApiSongs([]);
      setApiAlbums([]);
      setSearchingApi(false);
      return;
    }

    let cancelled = false;
    setSearchingApi(true);
    const timer = window.setTimeout(() => {
      searchRealMusic(qTrimmed)
        .then((res) => {
          if (cancelled) return;
          res.artists.forEach(registerExternalArtist);
          res.songs.forEach(registerExternalSong);
          setApiArtists(res.artists);
          setApiSongs(res.songs);
          setApiAlbums(res.albums);
        })
        .finally(() => {
          if (!cancelled) setSearchingApi(false);
        });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [qTrimmed, registerExternalArtist, registerExternalSong]);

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
        details.tracks.forEach(registerExternalSong);
        setAlbumTracks(details.tracks);
      }
    } finally {
      setLoadingAlbum(false);
    }
  };

  const filteredArtists = useMemo(() => {
    const mergedMap = new Map<string, Artist>();
    for (const a of apiArtists) mergedMap.set(a.id, a);
    for (const a of artists) {
      if (!mergedMap.has(a.id)) mergedMap.set(a.id, a);
    }

    return Array.from(mergedMap.values()).filter((a) => {
      if (activeTab === 'artists' && a.type !== 'artist') return false;
      if (activeTab === 'bands' && a.type !== 'band') return false;
      if (genre !== 'all' && !a.genres.includes(genre)) return false;
      if (!qLower) return true;
      return (
        a.name.toLowerCase().includes(qLower) ||
        a.genres.some((g) => g.toLowerCase().includes(qLower))
      );
    });
  }, [apiArtists, artists, activeTab, genre, qLower]);

  const filteredSongs = useMemo(() => {
    const mergedMap = new Map<string, Song>();
    for (const s of visibleSongs) mergedMap.set(s.id, s);
    for (const s of apiSongs) {
      if (!mergedMap.has(s.id)) mergedMap.set(s.id, s);
    }

    return Array.from(mergedMap.values()).filter((s) => {
      if (genre !== 'all' && s.genre !== genre) return false;
      if (format !== 'all') {
        const hasFormat = Object.values(s.arrangements).some((arr) =>
          arr?.availableFormats.includes(format)
        );
        if (!hasFormat && !(format === 'video' && s.youtubeId)) return false;
      }
      if (!qLower) return true;
      return (
        s.title.toLowerCase().includes(qLower) ||
        s.artistName.toLowerCase().includes(qLower) ||
        s.album.toLowerCase().includes(qLower) ||
        s.genre.toLowerCase().includes(qLower)
      );
    });
  }, [visibleSongs, apiSongs, genre, format, qLower]);

  const filteredPlaylists = useMemo(() => {
    return playlists.filter((pl) => {
      if (!qLower) return true;
      return (
        pl.title.toLowerCase().includes(qLower) ||
        pl.description.toLowerCase().includes(qLower)
      );
    });
  }, [playlists, qLower]);

  const showArtists = activeTab === 'all' || activeTab === 'artists' || activeTab === 'bands';
  const showSongs = activeTab === 'all' || activeTab === 'songs';
  const showAlbums = (activeTab === 'all' || activeTab === 'albums') && apiAlbums.length > 0;
  const showPlaylists = activeTab === 'all' || activeTab === 'playlists';

  const hasNothing =
    !searchingApi &&
    (!showArtists || filteredArtists.length === 0) &&
    (!showSongs || filteredSongs.length === 0) &&
    !showAlbums &&
    (!showPlaylists || filteredPlaylists.length === 0);

  return (
    <div className="space-y-6">
      {/* Header & Real-Time Search */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-zinc-900 dark:text-white">
            {t.explore.title}
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">{t.explore.subtitle}</p>
        </div>

        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.nav.searchPlaceholder}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 dark:border-[#262038] bg-white dark:bg-[#15121F] text-sm focus:outline-none focus:border-violet-500"
          />
        </div>
      </div>

      {/* Category Tabs & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-[#241F33]">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'artists', 'songs', 'bands', 'albums', 'playlists'] as const).map((tabKey) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === tabKey
                  ? 'bg-violet-600 text-white'
                  : 'bg-white dark:bg-[#15121F] border border-zinc-200 dark:border-[#262038] text-zinc-600 dark:text-zinc-300 hover:border-violet-500'
              }`}
            >
              {t.explore.tabs[tabKey]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={genre}
            onChange={(e) => setGenre(e.target.value as GenreType | 'all')}
            aria-label={t.explore.genreFilter}
            className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#262038] bg-white dark:bg-[#15121F] text-xs sm:text-sm"
          >
            <option value="all">{t.explore.allGenres}</option>
            {GENRES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as ContentFormat | 'all')}
            aria-label={t.explore.formatFilter}
            className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#262038] bg-white dark:bg-[#15121F] text-xs sm:text-sm"
          >
            <option value="all">{t.explore.allFormats}</option>
            {FORMAT_FILTERS.map((fmt) => (
              <option key={fmt} value={fmt}>
                {t.formats[fmt]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {searchingApi && (
        <div className="flex items-center gap-2.5 text-xs sm:text-sm text-violet-600 dark:text-violet-400 font-medium px-1">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{t.explore.searchingApi}</span>
        </div>
      )}

      {hasNothing && (
        <div className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
          {t.explore.noResults}
        </div>
      )}

      {/* Artists & Bands Section */}
      {showArtists && filteredArtists.length > 0 && (
        <section>
          <h2 className="font-display font-bold text-base sm:text-lg text-zinc-900 dark:text-white mb-4">
            {t.explore.artistsSection}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
            {filteredArtists.map((artist) => (
              <button
                key={artist.id}
                type="button"
                onClick={() => navigate({ page: 'artist', artistId: artist.id })}
                className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-4 flex flex-col items-center text-center hover:border-violet-500/70 transition-colors cursor-pointer"
              >
                <SafeArtwork
                  src={artist.avatarImage}
                  alt={artist.name}
                  initials={artist.initials}
                  accentColor={artist.accentColor}
                  shape="circle"
                  variant="artist"
                  className="w-16 h-16 sm:w-20 sm:h-20"
                />
                <span className="mt-3 text-sm font-display font-semibold text-zinc-900 dark:text-white truncate w-full">
                  {artist.name}
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate w-full">
                  {artist.genres.join(' · ')}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Real Albums Section */}
      {showAlbums && (
        <section className="space-y-4">
          <h2 className="font-display font-bold text-base sm:text-lg text-zinc-900 dark:text-white">
            {t.explore.albumsSection}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {apiAlbums.map((alb) => {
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
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                    {alb.artistName}
                    {alb.trackCount ? ` · ${alb.trackCount} faixas` : ''}
                  </p>
                </button>
              );
            })}
          </div>

          {selectedAlbum && (
            <div className="rounded-2xl border border-violet-500/40 bg-white dark:bg-[#14111E] p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-zinc-100 dark:border-white/5">
                <div className="flex items-center gap-3 min-w-0">
                  <Disc className="w-5 h-5 text-violet-500 shrink-0" />
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-base text-zinc-900 dark:text-white truncate">
                      {selectedAlbum.title}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {selectedAlbum.artistName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAlbum(null)}
                  className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer"
                  aria-label={t.modals.close}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {loadingAlbum ? (
                <div className="py-6 flex items-center justify-center gap-2 text-xs text-zinc-500">
                  <Loader2 className="w-4 h-4 animate-spin text-violet-500" />
                  <span>Carregando faixas do álbum...</span>
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-white/5">
                  {albumTracks.map((track, idx) => (
                    <div
                      key={track.id}
                      className="py-2.5 flex items-center justify-between gap-3 min-w-0"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <span className="w-5 text-xs font-mono-chord text-zinc-400 text-center shrink-0">
                          {idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate({ page: 'song', songId: track.id })}
                          className="w-full text-sm font-semibold text-zinc-900 dark:text-white hover:text-violet-500 text-left break-words line-clamp-2 leading-snug cursor-pointer"
                        >
                          {track.title}
                        </button>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-mono-chord text-zinc-400">
                          {formatDuration(track.durationSec)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            playSong(track.id, {
                              queueIds: albumTracks.map((tr) => tr.id),
                              queueLabel: selectedAlbum.title,
                            })
                          }
                          className="p-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white cursor-pointer"
                          title={t.common.play}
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

      {/* Songs Section */}
      {showSongs && filteredSongs.length > 0 && (
        <section>
          <h2 className="font-display font-bold text-base sm:text-lg text-zinc-900 dark:text-white mb-4">
            {t.explore.songsSection}
          </h2>
          <div className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] divide-y divide-zinc-100 dark:divide-white/5">
            {filteredSongs.map((song) => {
              const isFav = favoriteSongIds.includes(song.id);
              const formats = Array.from(
                new Set(
                  Object.values(song.arrangements).flatMap((a) => a?.availableFormats || [])
                )
              ).slice(0, 4);

              return (
                <div
                  key={song.id}
                  className="p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0"
                >
                  <div className="flex items-center gap-3.5 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => navigate({ page: 'song', songId: song.id })}
                      className="shrink-0 cursor-pointer"
                    >
                      <SafeArtwork
                        src={song.coverImage}
                        alt={song.title}
                        accentColor={song.coverAccent}
                        className="w-12 h-12"
                      />
                    </button>
                    <div className="flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'song', songId: song.id })}
                        className="w-full font-display font-semibold text-sm sm:text-base text-zinc-900 dark:text-white hover:text-violet-600 dark:hover:text-violet-400 text-left break-words line-clamp-2 leading-snug cursor-pointer"
                      >
                        {song.title}
                      </button>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                        {song.artistName} · {song.album} ·{' '}
                        <span className="font-mono-chord">{song.originalKey}</span> · {song.bpm} BPM
                        {song.isAuthorial ? ` · ${t.visibility[song.visibility || 'public']}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 sm:gap-3">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      {formats.map((f) => t.formats[f]).join(' · ')}
                    </span>
                    <span className="text-xs font-mono-chord text-zinc-400">
                      {formatDuration(song.durationSec)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleFavorite(song.id)}
                        className={`p-2 rounded-lg cursor-pointer ${
                          isFav
                            ? 'text-rose-500'
                            : 'text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                        }`}
                        title={t.common.favorite}
                      >
                        <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => requireAuth(() => setPlaylistModalSongId(song.id))}
                        className="p-2 rounded-lg text-zinc-400 hover:text-violet-500 cursor-pointer"
                        title={t.song.saveToPlaylist}
                      >
                        <ListPlus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => requireAuth(() => setStudioModalSongId(song.id))}
                        className="p-2 rounded-lg text-zinc-400 hover:text-violet-500 cursor-pointer"
                        title={t.song.addToStudio}
                      >
                        <Users className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => playSong(song.id)}
                        className="p-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white cursor-pointer"
                        title={t.common.play}
                      >
                        <Play className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Playlists Section */}
      {showPlaylists && filteredPlaylists.length > 0 && (
        <section>
          <h2 className="font-display font-bold text-base sm:text-lg text-zinc-900 dark:text-white mb-4">
            {t.explore.playlistsSection}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPlaylists.map((pl) => (
              <div
                key={pl.id}
                className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-4 flex items-center gap-4"
              >
                <SafeArtwork
                  src={pl.coverImage}
                  alt={pl.title}
                  accentColor={pl.accentColor}
                  variant="playlist"
                  className="w-16 h-16 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-display font-semibold text-sm text-zinc-900 dark:text-white truncate">
                    {pl.title}
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                    {pl.ownerName} · {pl.songIds.length} {t.common.songsCount}
                  </p>
                  {pl.description && (
                    <p className="text-xs text-zinc-400 truncate mt-1">{pl.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => playPlaylist(pl.id)}
                  className="p-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white shrink-0 cursor-pointer"
                  title={t.library.playQueue}
                >
                  <Disc3 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
