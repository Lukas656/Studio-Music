import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Disc,
  Disc3,
  Heart,
  ListPlus,
  Loader2,
  Music,
  Pause,
  Play,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { Artist, ContentFormat, GenreType, Song } from '../types/studio';
import { SafeArtwork } from '../components/Artwork';
import { formatDuration } from '../components/IntegratedPlayer';
import { PlayingBars, TrackPlayButton } from '../components/PlayingIndicator';
import {
  ApiAlbumResult,
  fetchRealAlbumDetails,
  matchesFlexibleSearch,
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
    player,
    playSong,
    playPlaylist,
    togglePlayPause,
    toggleFavorite,
    requireAuth,
    showToast,
    setPlaylistModalSongId,
    setPlaylistModalBatch,
    setStudioModalSongId,
    registerExternalArtist,
    registerExternalSong,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
  } = useStudio();

  const [query, setQuery] = useState(initialQuery);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const searchBoxRef = useRef<HTMLFormElement | null>(null);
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
  const [loadingAlbumPlayId, setLoadingAlbumPlayId] = useState<string | null>(null);
  const [loadingAlbumAddId, setLoadingAlbumAddId] = useState<string | null>(null);

  const qTrimmed = query.trim();

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDropdownOpen(false);
    };
    const handlePointerDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [dropdownOpen]);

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

  const handlePlayAlbum = async (album: ApiAlbumResult) => {
    const isAlbumActive = Boolean(
      player.currentSongId && player.queueLabel === album.title
    );
    if (isAlbumActive) {
      togglePlayPause();
      return;
    }
    setSelectedAlbum(album);
    if (selectedAlbum?.id === album.id && albumTracks.length > 0) {
      playSong(albumTracks[0].id, {
        queueIds: albumTracks.map((tr) => tr.id),
        queueLabel: album.title,
      });
      return;
    }
    setAlbumTracks([]);
    setLoadingAlbum(true);
    setLoadingAlbumPlayId(album.id);
    try {
      const details = await fetchRealAlbumDetails(album.id);
      if (details && details.tracks.length > 0) {
        details.tracks.forEach(registerExternalSong);
        setAlbumTracks(details.tracks);
        playSong(details.tracks[0].id, {
          queueIds: details.tracks.map((tr) => tr.id),
          queueLabel: album.title,
        });
      }
    } finally {
      setLoadingAlbum(false);
      setLoadingAlbumPlayId(null);
    }
  };

  const handleAddAlbumToPlaylist = (album: ApiAlbumResult) => {
    requireAuth(async () => {
      if (selectedAlbum?.id === album.id && albumTracks.length > 0) {
        setPlaylistModalBatch({
          title: album.title,
          subtitle: album.artistName,
          songIds: albumTracks.map((tr) => tr.id),
          coverImage: album.coverImage,
        });
        return;
      }
      setLoadingAlbumAddId(album.id);
      try {
        const details = await fetchRealAlbumDetails(album.id);
        if (details && details.tracks.length > 0) {
          details.tracks.forEach(registerExternalSong);
          if (selectedAlbum?.id === album.id) {
            setAlbumTracks(details.tracks);
          }
          setPlaylistModalBatch({
            title: album.title,
            subtitle: album.artistName,
            songIds: details.tracks.map((tr) => tr.id),
            coverImage: album.coverImage,
          });
        } else {
          showToast('Nenhuma faixa encontrada neste álbum.');
        }
      } finally {
        setLoadingAlbumAddId(null);
      }
    });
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
      if (!qTrimmed) return true;
      return matchesFlexibleSearch(qTrimmed, a.name, a.genres.join(' '));
    });
  }, [apiArtists, artists, activeTab, genre, qTrimmed]);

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
      if (!qTrimmed) return true;
      return matchesFlexibleSearch(qTrimmed, s.title, s.artistName, s.album, s.genre);
    });
  }, [visibleSongs, apiSongs, genre, format, qTrimmed]);

  const filteredPlaylists = useMemo(() => {
    return playlists.filter((pl) => {
      if (!qTrimmed) return true;
      return matchesFlexibleSearch(qTrimmed, pl.title, pl.description, pl.ownerName);
    });
  }, [playlists, qTrimmed]);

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

        <form
          ref={searchBoxRef}
          onSubmit={(e) => {
            e.preventDefault();
            if (qTrimmed.length >= 2) addRecentSearch(qTrimmed);
            setDropdownOpen(false);
          }}
          className="relative w-full md:w-96"
        >
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onFocus={() => setDropdownOpen(true)}
            onClick={() => setDropdownOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setDropdownOpen(true);
            }}
            placeholder={t.nav.searchPlaceholder}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 dark:border-[#262038] bg-white dark:bg-[#15121F] text-sm focus:outline-none focus:border-violet-500"
          />

          {dropdownOpen &&
            ((qTrimmed.length === 0 && recentSearches.length > 0) || qTrimmed.length >= 2) && (
              <div className="absolute left-0 right-0 top-full mt-2 rounded-2xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#161322] shadow-2xl overflow-hidden z-30">
                {qTrimmed.length === 0 ? (
                  <div className="p-2.5">
                    <div className="flex items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      <span>Pesquisas recentes</span>
                      <button
                        type="button"
                        onClick={clearRecentSearches}
                        className="text-zinc-400 hover:text-rose-500 normal-case font-medium cursor-pointer"
                      >
                        Limpar
                      </button>
                    </div>
                    <div className="mt-1 space-y-0.5">
                      {recentSearches.map((term) => (
                        <div
                          key={term}
                          className="flex items-center justify-between gap-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-white/5 px-2.5 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setQuery(term);
                              addRecentSearch(term);
                              setDropdownOpen(false);
                            }}
                            className="flex items-center gap-2.5 flex-1 min-w-0 text-left text-sm text-zinc-800 dark:text-zinc-200 cursor-pointer"
                          >
                            <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                            <span className="truncate">{term}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => removeRecentSearch(term)}
                            className="p-1 text-zinc-400 hover:text-rose-500 cursor-pointer"
                            aria-label="Remover pesquisa"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto divide-y divide-zinc-100 dark:divide-white/5">
                    {searchingApi && filteredSongs.length === 0 && filteredArtists.length === 0 ? (
                      <div className="px-4 py-3.5 flex items-center gap-2 text-xs text-zinc-500">
                        <Loader2 className="w-4 h-4 animate-spin text-violet-500" />
                        <span>Buscando sugestões...</span>
                      </div>
                    ) : filteredSongs.length === 0 && filteredArtists.length === 0 ? (
                      <div className="px-4 py-3 text-xs text-zinc-500 dark:text-zinc-400">
                        Nenhuma sugestão encontrada para “{qTrimmed}”.
                      </div>
                    ) : (
                      filteredSongs.slice(0, 8).map((s) => (
                        <button
                          key={`sug-${s.id}`}
                          type="button"
                          onClick={() => {
                            addRecentSearch(qTrimmed || s.title);
                            setDropdownOpen(false);
                            navigate({ page: 'song', songId: s.id });
                          }}
                          className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-zinc-50 dark:hover:bg-white/5 text-left cursor-pointer"
                        >
                          <SafeArtwork
                            src={s.coverImage}
                            alt={s.title}
                            accentColor={s.coverAccent}
                            className="w-8 h-8 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white truncate">
                              {s.title}
                            </div>
                            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                              {s.artistName} · {s.album}
                            </div>
                          </div>
                          <Music className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
        </form>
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

      {/* Real Albums Section (Split Grid when an album is selected) */}
      {showAlbums && (
        <section className="space-y-4">
          <h2 className="font-display font-bold text-base sm:text-lg text-zinc-900 dark:text-white">
            {t.explore.albumsSection}
          </h2>
          <div className={selectedAlbum ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start' : ''}>
            <div
              className={
                selectedAlbum
                  ? 'lg:col-span-7 order-last lg:order-first grid grid-cols-2 sm:grid-cols-3 gap-3.5'
                  : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4'
              }
            >
              {apiAlbums.map((alb) => {
                const isSelected = selectedAlbum?.id === alb.id;
                const isAlbumActive = Boolean(
                  player.currentSongId && player.queueLabel === alb.title
                );
                const isLoadingThis = loadingAlbumPlayId === alb.id;
                return (
                  <div
                    key={alb.id}
                    onClick={() => void handleOpenAlbum(alb)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        void handleOpenAlbum(alb);
                      }
                    }}
                    className={`group rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                      isSelected || isAlbumActive
                        ? 'border-violet-500 bg-violet-500/10'
                        : 'border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] hover:border-violet-500/60'
                    }`}
                  >
                    <div className="relative mb-3">
                      <SafeArtwork
                        src={alb.coverImage}
                        alt={alb.title}
                        className="w-full aspect-square"
                      />
                      <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAddAlbumToPlaylist(alb);
                          }}
                          title="Adicionar álbum à playlist"
                          aria-label="Adicionar álbum à playlist"
                          className="p-2.5 rounded-xl bg-zinc-900/85 hover:bg-zinc-900 text-white shadow-lg transition-all cursor-pointer opacity-95 sm:opacity-0 sm:group-hover:opacity-100"
                        >
                          {loadingAlbumAddId === alb.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <ListPlus className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handlePlayAlbum(alb);
                          }}
                          aria-pressed={isAlbumActive}
                          title={
                            isAlbumActive && player.isPlaying
                              ? t.player.pause
                              : 'Reproduzir álbum'
                          }
                          className={`p-2.5 rounded-xl text-white shadow-lg transition-all cursor-pointer ${
                            isAlbumActive && player.isPlaying
                              ? 'bg-violet-500 ring-2 ring-white/80 opacity-100'
                              : 'bg-violet-600 hover:bg-violet-500 opacity-95 sm:opacity-0 sm:group-hover:opacity-100'
                          }`}
                        >
                          {isLoadingThis ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : isAlbumActive && player.isPlaying ? (
                            <Pause className="w-4 h-4" />
                          ) : (
                            <Play className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isAlbumActive && <PlayingBars active={player.isPlaying} />}
                      <div
                        className={`font-display font-semibold text-sm truncate ${
                          isAlbumActive
                            ? 'text-violet-600 dark:text-violet-300'
                            : 'text-zinc-900 dark:text-white'
                        }`}
                      >
                        {alb.title}
                      </div>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {alb.artistName}
                      {alb.trackCount ? ` · ${alb.trackCount} faixas` : ''}
                    </p>
                  </div>
                );
              })}
            </div>

            {selectedAlbum && (() => {
              const isSelectedAlbumActive = Boolean(
                player.currentSongId && player.queueLabel === selectedAlbum.title
              );
              return (
                <div className="lg:col-span-5 order-first lg:order-last lg:sticky lg:top-20 rounded-2xl border border-violet-500/40 bg-white dark:bg-[#14111E] p-4 sm:p-5 space-y-3 shadow-sm">
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-zinc-100 dark:border-white/5">
                    <div className="flex items-center gap-3 min-w-0">
                      <SafeArtwork
                        src={selectedAlbum.coverImage}
                        alt={selectedAlbum.title}
                        className="w-11 h-11 rounded-lg shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <Disc className="w-4 h-4 text-violet-500 shrink-0" />
                          <h3 className="font-display font-bold text-base text-zinc-900 dark:text-white truncate">
                            {selectedAlbum.title}
                          </h3>
                          {isSelectedAlbumActive && <PlayingBars active={player.isPlaying} />}
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                          {selectedAlbum.artistName}
                          {albumTracks.length > 0 ? ` · ${albumTracks.length} faixas` : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedAlbum(null)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer shrink-0"
                      aria-label={t.modals.close}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {albumTracks.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handlePlayAlbum(selectedAlbum)}
                        aria-pressed={isSelectedAlbumActive}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-semibold transition-all cursor-pointer ${
                          isSelectedAlbumActive && player.isPlaying
                            ? 'bg-violet-500 ring-2 ring-violet-300 dark:ring-violet-400/70'
                            : 'bg-violet-600 hover:bg-violet-500'
                        }`}
                      >
                        {isSelectedAlbumActive && player.isPlaying ? (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            <span>Pausar álbum</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>
                              {isSelectedAlbumActive ? 'Continuar álbum' : 'Reproduzir álbum'}
                            </span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddAlbumToPlaylist(selectedAlbum)}
                        disabled={loadingAlbumAddId === selectedAlbum.id}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-[#2C2540] bg-zinc-50 dark:bg-[#191527] hover:border-violet-500 text-zinc-800 dark:text-zinc-100 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {loadingAlbumAddId === selectedAlbum.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-500" />
                        ) : (
                          <ListPlus className="w-3.5 h-3.5 text-violet-500" />
                        )}
                        <span>Adicionar álbum à playlist</span>
                      </button>
                    </div>
                  )}

                  {loadingAlbum ? (
                    <div className="py-8 flex items-center justify-center gap-2 text-xs text-zinc-500">
                      <Loader2 className="w-4 h-4 animate-spin text-violet-500" />
                      <span>Carregando faixas do álbum...</span>
                    </div>
                  ) : (
                    <div className="max-h-[60vh] overflow-y-auto pr-1 divide-y divide-zinc-100 dark:divide-white/5">
                      {albumTracks.map((track, idx) => {
                        const isCurrentTrack = player.currentSongId === track.id;
                        return (
                          <div
                            key={track.id}
                            className={`py-2.5 px-2 rounded-lg flex items-center justify-between gap-3 min-w-0 transition-colors ${
                              isCurrentTrack ? 'bg-violet-500/10' : ''
                            }`}
                          >
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <span className="w-5 flex items-center justify-center text-xs font-mono-chord text-zinc-400 shrink-0">
                                {isCurrentTrack ? (
                                  <PlayingBars active={player.isPlaying} />
                                ) : (
                                  idx + 1
                                )}
                              </span>
                              <button
                                type="button"
                                onClick={() => navigate({ page: 'song', songId: track.id })}
                                className={`w-full text-sm font-semibold text-left break-words line-clamp-2 leading-snug cursor-pointer ${
                                  isCurrentTrack
                                    ? 'text-violet-600 dark:text-violet-300'
                                    : 'text-zinc-900 dark:text-white hover:text-violet-500'
                                }`}
                              >
                                {track.title}
                              </button>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-xs font-mono-chord text-zinc-400">
                                {formatDuration(track.durationSec)}
                              </span>
                              <TrackPlayButton
                                size="sm"
                                isCurrent={isCurrentTrack}
                                isPlaying={player.isPlaying}
                                onPlay={() =>
                                  playSong(track.id, {
                                    queueIds: albumTracks.map((tr) => tr.id),
                                    queueLabel: selectedAlbum.title,
                                  })
                                }
                                onTogglePause={togglePlayPause}
                                playTitle={t.common.play}
                                pauseTitle={t.player.pause}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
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
              const isCurrentSong = player.currentSongId === song.id;
              const formats = Array.from(
                new Set(
                  Object.values(song.arrangements).flatMap((a) => a?.availableFormats || [])
                )
              ).slice(0, 4);

              return (
                <div
                  key={song.id}
                  className={`p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0 transition-colors ${
                    isCurrentSong ? 'bg-violet-500/10' : ''
                  }`}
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
                      <div className="flex flex-wrap items-center gap-2">
                        {isCurrentSong && <PlayingBars active={player.isPlaying} />}
                        <button
                          type="button"
                          onClick={() => navigate({ page: 'song', songId: song.id })}
                          className={`font-display font-semibold text-sm sm:text-base text-left break-words line-clamp-2 leading-snug cursor-pointer ${
                            isCurrentSong
                              ? 'text-violet-600 dark:text-violet-300'
                              : 'text-zinc-900 dark:text-white hover:text-violet-600 dark:hover:text-violet-400'
                          }`}
                        >
                          {song.title}
                        </button>
                      </div>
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
                      <TrackPlayButton
                        isCurrent={isCurrentSong}
                        isPlaying={player.isPlaying}
                        onPlay={() => playSong(song.id)}
                        onTogglePause={togglePlayPause}
                        playTitle={t.common.play}
                        pauseTitle={t.player.pause}
                      />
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
            {filteredPlaylists.map((pl) => {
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
                      : 'border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E]'
                  }`}
                >
                  <SafeArtwork
                    src={pl.coverImage}
                    alt={pl.title}
                    accentColor={pl.accentColor}
                    variant="playlist"
                    className="w-16 h-16 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isPlActive && <PlayingBars active={player.isPlaying} />}
                      <div
                        className={`font-display font-semibold text-sm truncate ${
                          isPlActive
                            ? 'text-violet-600 dark:text-violet-300'
                            : 'text-zinc-900 dark:text-white'
                        }`}
                      >
                        {pl.title}
                      </div>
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
