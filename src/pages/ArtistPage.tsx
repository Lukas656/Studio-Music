import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Disc,
  Disc3,
  ExternalLink,
  Globe,
  GripVertical,
  Heart,
  Image as ImageIcon,
  ListPlus,
  Loader2,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  UserCheck,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { SafeArtwork } from '../components/Artwork';
import { formatDuration } from '../components/IntegratedPlayer';
import { PlayingBars, TrackPlayButton } from '../components/PlayingIndicator';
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
    player,
    playSong,
    playPlaylist,
    togglePlayPause,
    requireAuth,
    showToast,
    registerExternalArtist,
    registerExternalSong,
    setPlaylistModalSongId,
    setPlaylistModalBatch,
  } = useStudio();

  const [tab, setTab] = useState<'songs' | 'albums' | 'about' | 'playlists' | 'videos'>('songs');
  const [loadingArtist, setLoadingArtist] = useState(false);
  const [albums, setAlbums] = useState<ApiAlbumResult[]>([]);
  const [selectedAlbum, setSelectedAlbum] = useState<ApiAlbumResult | null>(null);
  const [albumTracks, setAlbumTracks] = useState<Song[]>([]);
  const [loadingAlbum, setLoadingAlbum] = useState(false);
  const [loadingAlbumPlayId, setLoadingAlbumPlayId] = useState<string | null>(null);
  const [loadingAlbumAddId, setLoadingAlbumAddId] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<{ url: string; caption?: string } | null>(null);
  const [failedGalleryUrls, setFailedGalleryUrls] = useState<Record<string, boolean>>({});
  const fetchedArtistIdRef = useRef<string | null>(null);
  const [dragTrackIdx, setDragTrackIdx] = useState<number | null>(null);
  const [customOrderIds, setCustomOrderIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('synora_artist_order_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw) as Record<string, string[]>;
      return Array.isArray(parsed?.[artistId]) ? parsed[artistId] : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('synora_artist_order_v1');
      if (!raw) {
        setCustomOrderIds([]);
        return;
      }
      const parsed = JSON.parse(raw) as Record<string, string[]>;
      setCustomOrderIds(Array.isArray(parsed?.[artistId]) ? parsed[artistId] : []);
    } catch {
      setCustomOrderIds([]);
    }
  }, [artistId]);

  const persistArtistOrder = (ids: string[]) => {
    setCustomOrderIds(ids);
    try {
      const raw = window.localStorage.getItem('synora_artist_order_v1');
      const parsed: Record<string, string[]> = raw ? JSON.parse(raw) : {};
      if (ids.length === 0) {
        delete parsed[artistId];
      } else {
        parsed[artistId] = ids;
      }
      window.localStorage.setItem('synora_artist_order_v1', JSON.stringify(parsed));
    } catch {
      // ignore storage errors
    }
  };

  const artist = getArtistById(artistId);
  const artistRef = useRef(artist);
  artistRef.current = artist;

  // Fetch real artist profile, Wikipedia/Wikidata synopsis & awards, top tracks and albums on mount / artist change
  useEffect(() => {
    if (fetchedArtistIdRef.current === artistId) return;
    fetchedArtistIdRef.current = artistId;
    let active = true;
    setLoadingArtist(true);
    setLightboxPhoto(null);
    setFailedGalleryUrls({});
    const currentArtist = artistRef.current;
    fetchRealArtistDetails(artistId, currentArtist?.name)
      .then((res) => {
        if (!active || !res) return;
        const prev = artistRef.current;
        const mergedGenres = Array.from(
          new Set([...(prev?.genres || []), ...res.artist.genres])
        ).slice(0, 5);
        registerExternalArtist({
          ...res.artist,
          id: artistId,
          name:
            prev?.name && prev.name.toLowerCase() === res.artist.name.toLowerCase()
              ? prev.name
              : res.artist.name,
          genres: mergedGenres.length > 0 ? mergedGenres : res.artist.genres,
          avatarImage: res.artist.avatarImage || prev?.avatarImage,
          coverImage: res.artist.coverImage || prev?.coverImage,
        });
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
  }, [artistId, registerExternalArtist, registerExternalSong]);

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

  const handlePlayAlbum = async (album: ApiAlbumResult) => {
    const isAlbumActive =
      Boolean(player.currentSongId && player.queueLabel === album.title);
    if (isAlbumActive) {
      togglePlayPause();
      return;
    }
    setSelectedAlbum(album);
    if (selectedAlbum?.id === album.id && albumTracks.length > 0) {
      playSong(albumTracks[0].id, {
        queueIds: albumTracks.map((x) => x.id),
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
        const mapped = details.tracks.map((tr) => ({ ...tr, artistId }));
        mapped.forEach(registerExternalSong);
        setAlbumTracks(mapped);
        playSong(mapped[0].id, {
          queueIds: mapped.map((x) => x.id),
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
          subtitle: album.artistName || artist?.name,
          songIds: albumTracks.map((tr) => tr.id),
          coverImage: album.coverImage,
        });
        return;
      }
      setLoadingAlbumAddId(album.id);
      try {
        const details = await fetchRealAlbumDetails(album.id);
        if (details && details.tracks.length > 0) {
          const mapped = details.tracks.map((tr) => ({ ...tr, artistId }));
          mapped.forEach(registerExternalSong);
          if (selectedAlbum?.id === album.id) {
            setAlbumTracks(mapped);
          }
          setPlaylistModalBatch({
            title: album.title,
            subtitle: album.artistName || artist?.name,
            songIds: mapped.map((tr) => tr.id),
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
        .replace(/\s+/g, ' ')
        .trim();
      if (!deduped.has(normTitle)) {
        deduped.set(normTitle, s);
      }
    }
    return Array.from(deduped.values());
  }, [visibleSongs, artistId, artist?.name]);

  const orderedArtistSongs = useMemo(() => {
    if (customOrderIds.length === 0) return artistSongs;
    const rankMap = new Map(customOrderIds.map((id, i) => [id, i]));
    return [...artistSongs].sort((a, b) => {
      const ra = rankMap.get(a.id);
      const rb = rankMap.get(b.id);
      if (ra !== undefined && rb !== undefined) return ra - rb;
      if (ra !== undefined) return -1;
      if (rb !== undefined) return 1;
      return 0;
    });
  }, [artistSongs, customOrderIds]);

  const moveArtistSong = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= orderedArtistSongs.length) return;
    const ids = orderedArtistSongs.map((s) => s.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    persistArtistOrder(ids);
  };

  const reorderArtistSong = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= orderedArtistSongs.length ||
      toIndex >= orderedArtistSongs.length
    ) {
      return;
    }
    const ids = orderedArtistSongs.map((s) => s.id);
    const [moved] = ids.splice(fromIndex, 1);
    ids.splice(toIndex, 0, moved);
    persistArtistOrder(ids);
  };

  const isArtistQueueActive = Boolean(
    artist && player.currentSongId && player.queueLabel === artist.name
  );

  const handlePlayAllInOrder = () => {
    if (orderedArtistSongs.length === 0 || !artist) return;
    if (isArtistQueueActive) {
      togglePlayPause();
      return;
    }
    playSong(orderedArtistSongs[0].id, {
      queueIds: orderedArtistSongs.map((s) => s.id),
      queueLabel: artist.name,
    });
  };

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

          <div className="flex flex-wrap items-center gap-2.5">
            {orderedArtistSongs.length > 0 && (
              <button
                type="button"
                onClick={handlePlayAllInOrder}
                aria-pressed={isArtistQueueActive}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-semibold transition-all cursor-pointer ${
                  isArtistQueueActive && player.isPlaying
                    ? 'bg-violet-500 ring-2 ring-violet-300 dark:ring-violet-400/70 shadow-md shadow-violet-600/30'
                    : 'bg-violet-600 hover:bg-violet-500'
                }`}
              >
                {isArtistQueueActive && player.isPlaying ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <PlayingBars tone="white" />
                    <span>Pausar tudo</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>{isArtistQueueActive ? 'Continuar tudo' : 'Reproduzir tudo'}</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => toggleFollowArtist(artist.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                isFollowing
                  ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                  : 'border border-zinc-200 dark:border-[#2A2438] text-zinc-800 dark:text-zinc-200 hover:border-violet-500'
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
        <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] overflow-hidden">
          <div className="px-4 sm:px-6 py-3.5 border-b border-zinc-100 dark:border-white/5 flex flex-wrap items-center justify-between gap-3 bg-zinc-50/70 dark:bg-white/[0.02]">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                {orderedArtistSongs.length} {t.artist.songs}
              </span>
              {orderedArtistSongs.length > 0 && (
                <button
                  type="button"
                  onClick={handlePlayAllInOrder}
                  aria-pressed={isArtistQueueActive}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-xs font-semibold transition-all cursor-pointer ${
                    isArtistQueueActive && player.isPlaying
                      ? 'bg-violet-500 ring-2 ring-violet-300 dark:ring-violet-400/70'
                      : 'bg-violet-600 hover:bg-violet-500'
                  }`}
                >
                  {isArtistQueueActive && player.isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <PlayingBars tone="white" />
                      <span>Pausar reprodução</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>
                        {isArtistQueueActive ? 'Continuar em ordem' : 'Reproduzir todas em ordem'}
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                Arraste ou use as setas para reordenar
              </span>
              {customOrderIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => persistArtistOrder([])}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-[#2E2740] text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 hover:border-violet-500 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Restaurar ordem</span>
                </button>
              )}
            </div>
          </div>

          <div className="divide-y divide-zinc-100 dark:divide-white/5">
            {orderedArtistSongs.map((song, idx) => {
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
                  draggable
                  onDragStart={() => setDragTrackIdx(idx)}
                  onDragOver={(e) => {
                    if (dragTrackIdx !== null) e.preventDefault();
                  }}
                  onDrop={() => {
                    if (dragTrackIdx !== null) {
                      reorderArtistSong(dragTrackIdx, idx);
                    }
                    setDragTrackIdx(null);
                  }}
                  onDragEnd={() => setDragTrackIdx(null)}
                  className={`p-3.5 sm:px-6 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-3 min-w-0 transition-colors ${
                    isCurrentSong
                      ? 'bg-violet-500/10'
                      : 'hover:bg-zinc-50/70 dark:hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 sm:gap-3.5 flex-1 min-w-[200px]">
                    <GripVertical
                      className="w-3.5 h-3.5 text-zinc-400 shrink-0 cursor-grab"
                      aria-hidden="true"
                    />
                    <span className="w-5 flex items-center justify-center text-xs font-mono-chord text-zinc-400 shrink-0">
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
                        className="w-11 h-11 shrink-0"
                      />
                    </button>
                    <div className="flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'song', songId: song.id })}
                        className={`w-full font-display font-semibold text-sm sm:text-base text-left break-words line-clamp-2 leading-snug cursor-pointer ${
                          isCurrentSong
                            ? 'text-violet-600 dark:text-violet-300'
                            : 'text-zinc-900 dark:text-white hover:text-violet-500'
                        }`}
                      >
                        {song.title}
                      </button>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                        {song.album} · <span className="font-mono-chord">{song.originalKey}</span>
                        {formats.length > 0
                          ? ` · ${formats.map((f) => t.formats[f]).join(' · ')}`
                          : ' · Áudio disponível'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 ml-auto">
                    <span className="hidden sm:inline text-xs font-mono-chord text-zinc-400 mr-1">
                      {formatDuration(song.durationSec)}
                    </span>

                    <button
                      type="button"
                      onClick={() => moveArtistSong(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded-lg transition-colors cursor-pointer text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-30"
                      title="Mover para cima"
                      aria-label="Mover para cima"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => moveArtistSong(idx, 1)}
                      disabled={idx === orderedArtistSongs.length - 1}
                      className="p-1.5 rounded-lg transition-colors cursor-pointer text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-30"
                      title="Mover para baixo"
                      aria-label="Mover para baixo"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => requireAuth(() => setPlaylistModalSongId(song.id))}
                      className="p-2 rounded-lg text-zinc-400 hover:text-violet-500 cursor-pointer"
                      title={t.song.saveToPlaylist}
                      aria-label={t.song.saveToPlaylist}
                    >
                      <ListPlus className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleFavorite(song.id)}
                      className={`p-2 rounded-lg cursor-pointer ${
                        isFav ? 'text-rose-500' : 'text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                      title={t.common.favorite}
                      aria-label={t.common.favorite}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500' : ''}`} />
                    </button>

                    <TrackPlayButton
                      isCurrent={isCurrentSong}
                      isPlaying={player.isPlaying}
                      onPlay={() =>
                        playSong(song.id, {
                          queueIds: orderedArtistSongs.map((s) => s.id),
                          queueLabel: artist.name,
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
        </section>
      )}

      {/* Albums Tab (Split Grid when an album is selected) */}
      {tab === 'albums' && (
        <section>
          {albums.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-8 text-sm text-zinc-500 text-center">
              {loadingArtist ? 'Carregando discografia...' : 'Nenhum álbum retornado para este artista.'}
            </div>
          ) : (
            <div className={selectedAlbum ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start' : ''}>
              <div
                className={
                  selectedAlbum
                    ? 'lg:col-span-7 order-last lg:order-first grid grid-cols-2 sm:grid-cols-3 gap-3.5'
                    : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4'
                }
              >
                {albums.map((alb) => {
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
                      {alb.releaseDate && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                          {alb.releaseDate.slice(0, 4)}
                        </p>
                      )}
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
                            {albumTracks.length > 0
                              ? `${albumTracks.length} faixas`
                              : selectedAlbum.releaseDate?.slice(0, 4) || artist.name}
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
                        {albumTracks.map((tr, idx) => {
                          const isCurrentTrack = player.currentSongId === tr.id;
                          return (
                            <div
                              key={tr.id}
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
                                  onClick={() => navigate({ page: 'song', songId: tr.id })}
                                  className={`w-full text-sm font-semibold text-left break-words line-clamp-2 leading-snug cursor-pointer ${
                                    isCurrentTrack
                                      ? 'text-violet-600 dark:text-violet-300'
                                      : 'text-zinc-900 dark:text-white hover:text-violet-500'
                                  }`}
                                >
                                  {tr.title}
                                </button>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-xs font-mono-chord text-zinc-400">
                                  {formatDuration(tr.durationSec)}
                                </span>
                                <TrackPlayButton
                                  size="sm"
                                  isCurrent={isCurrentTrack}
                                  isPlaying={player.isPlaying}
                                  onPlay={() =>
                                    playSong(tr.id, {
                                      queueIds: albumTracks.map((x) => x.id),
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
          )}
        </section>
      )}

      {tab === 'about' && (() => {
        const galleryItems: Array<{ url: string; caption?: string; source?: string }> = [];
        const seenUrls = new Set<string>();
        for (const img of artist.galleryImages || []) {
          if (img.url && !failedGalleryUrls[img.url] && !seenUrls.has(img.url)) {
            seenUrls.add(img.url);
            galleryItems.push(img);
          }
        }
        if (galleryItems.length < 4) {
          for (const alb of albums) {
            if (galleryItems.length >= 8) break;
            if (alb.coverImage && !failedGalleryUrls[alb.coverImage] && !seenUrls.has(alb.coverImage)) {
              seenUrls.add(alb.coverImage);
              galleryItems.push({
                url: alb.coverImage,
                caption: alb.releaseDate
                  ? `Álbum: ${alb.title} (${alb.releaseDate.slice(0, 4)})`
                  : `Álbum: ${alb.title}`,
                source: 'album',
              });
            }
          }
        }
        const synopsisText = artist.synopsis || artist.bio;
        const awardsList = artist.awards || [];
        const linksList = artist.externalLinks || [];

        return (
          <section className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Synopsis & Career Trajectory */}
              <div className="lg:col-span-8 rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-violet-500" />
                    <h2 className="font-display font-bold text-lg text-zinc-900 dark:text-white">
                      Sobre {artist.name}
                    </h2>
                  </div>
                  {artist.wikipediaUrl && (
                    <a
                      href={artist.wikipediaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-[#2C2540] text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:border-violet-500 hover:text-violet-600 dark:hover:text-violet-300 transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5 text-violet-500" />
                      <span>Wikipedia ({artist.wikipediaLang === 'en' ? 'EN' : 'PT'})</span>
                      <ExternalLink className="w-3 h-3 opacity-70" />
                    </a>
                  )}
                </div>

                {loadingArtist && !artist.synopsis && (
                  <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-500" />
                    <span>Consultando sinopse, trajetória, premiações e imagens...</span>
                  </div>
                )}

                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                    Sinopse
                  </h3>
                  <div className="space-y-3">
                    {synopsisText.split(/\n{2,}/).map((paragraph, idx) => (
                      <p
                        key={idx}
                        className="text-sm sm:text-[15px] text-zinc-700 dark:text-zinc-200 leading-relaxed"
                      >
                        {paragraph}
                      </p>
                    ))}
                  </div>
                </div>

                {artist.trajectory && (
                  <div className="pt-4 border-t border-zinc-100 dark:border-white/5 space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                      Trajetória artística
                    </h3>
                    <div className="space-y-3">
                      {artist.trajectory.split(/\n{2,}/).map((paragraph, idx) => (
                        <p
                          key={idx}
                          className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed"
                        >
                          {paragraph}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Technical Factsheet */}
              <aside className="lg:col-span-4 rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 space-y-4">
                <h3 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                  Ficha artística
                </h3>

                <dl className="space-y-3 text-sm">
                  <div className="flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-violet-500 mt-0.5 shrink-0" />
                    <div>
                      <dt className="text-xs text-zinc-500 dark:text-zinc-400">Formação</dt>
                      <dd className="font-semibold text-zinc-900 dark:text-white">
                        {artist.type === 'band' ? 'Banda / Grupo musical' : 'Artista solo'}
                      </dd>
                    </div>
                  </div>

                  {artist.origin && (
                    <div className="flex items-start gap-2.5">
                      <MapPin className="w-4 h-4 text-violet-500 mt-0.5 shrink-0" />
                      <div>
                        <dt className="text-xs text-zinc-500 dark:text-zinc-400">Origem</dt>
                        <dd className="font-semibold text-zinc-900 dark:text-white">{artist.origin}</dd>
                      </div>
                    </div>
                  )}

                  {artist.activeSince && (
                    <div className="flex items-start gap-2.5">
                      <Calendar className="w-4 h-4 text-violet-500 mt-0.5 shrink-0" />
                      <div>
                        <dt className="text-xs text-zinc-500 dark:text-zinc-400">Em atividade</dt>
                        <dd className="font-semibold text-zinc-900 dark:text-white">{artist.activeSince}</dd>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-2.5">
                    <Disc className="w-4 h-4 text-violet-500 mt-0.5 shrink-0" />
                    <div>
                      <dt className="text-xs text-zinc-500 dark:text-zinc-400">Gêneros e Catálogo</dt>
                      <dd className="font-semibold text-zinc-900 dark:text-white">
                        {artist.genres.join(' · ')}
                      </dd>
                      <dd className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {albums.length || artist.albumCount} álbuns · {orderedArtistSongs.length || artist.songCount} músicas · {artist.monthlyListeners}
                      </dd>
                    </div>
                  </div>
                </dl>

                {linksList.length > 0 && (
                  <div className="pt-3 border-t border-zinc-100 dark:border-white/5 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Links oficiais
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {linksList.map((link) => (
                        <a
                          key={link.label}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-[#2C2540] bg-zinc-50 dark:bg-[#191527] hover:border-violet-500 text-xs font-semibold text-zinc-700 dark:text-zinc-200 transition-colors"
                        >
                          <span>{link.label}</span>
                          <ExternalLink className="w-3 h-3 opacity-70" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </aside>
            </div>

            {/* Awards & Recognitions */}
            {awardsList.length > 0 && (
              <div className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-500" />
                  <h3 className="font-display font-bold text-lg text-zinc-900 dark:text-white">
                    Premiações e Reconhecimentos
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {awardsList.map((aw, idx) => (
                    <div
                      key={`${aw.title}-${idx}`}
                      className="rounded-xl border border-zinc-200/80 dark:border-[#28223A] bg-zinc-50 dark:bg-[#181424] p-3.5 flex items-start gap-3"
                    >
                      <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                        <Award className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-zinc-900 dark:text-white leading-snug">
                          {aw.title}
                        </div>
                        {(aw.year || aw.category) && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                            {aw.year && (
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-300 font-semibold">
                                {aw.year}
                              </span>
                            )}
                            {aw.category && <span className="truncate">{aw.category}</span>}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Photo Gallery */}
            {galleryItems.length > 0 && (
              <div className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <ImageIcon className="w-5 h-5 text-violet-500" />
                  <h3 className="font-display font-bold text-lg text-zinc-900 dark:text-white">
                    Imagens e Registros
                  </h3>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                  {galleryItems.map((img, idx) => (
                    <button
                      key={`${img.url}-${idx}`}
                      type="button"
                      onClick={() => setLightboxPhoto(img)}
                      className="group text-left rounded-xl border border-zinc-200 dark:border-[#28223A] bg-zinc-50 dark:bg-[#181424] overflow-hidden hover:border-violet-500 transition-colors cursor-pointer"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-zinc-200 dark:bg-[#0E0C15]">
                        <img
                          src={img.url}
                          alt={img.caption || artist.name}
                          loading="lazy"
                          onError={() =>
                            setFailedGalleryUrls((prev) => ({ ...prev, [img.url]: true }))
                          }
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      {img.caption && (
                        <div className="px-2.5 py-2 text-xs text-zinc-600 dark:text-zinc-300 truncate">
                          {img.caption}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Image Lightbox */}
            {lightboxPhoto && (
              <div
                className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
                onClick={() => setLightboxPhoto(null)}
              >
                <div
                  className="relative max-w-3xl w-full rounded-2xl border border-zinc-700 bg-zinc-950 overflow-hidden shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => setLightboxPhoto(null)}
                    aria-label={t.modals.close}
                    className="absolute top-3 right-3 z-10 p-2 rounded-xl bg-black/70 text-white hover:bg-black cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <img
                    src={lightboxPhoto.url}
                    alt={lightboxPhoto.caption || artist.name}
                    className="w-full max-h-[75vh] object-contain bg-black"
                  />
                  {lightboxPhoto.caption && (
                    <div className="px-4 py-3 text-sm text-zinc-200 border-t border-white/10">
                      {lightboxPhoto.caption}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        );
      })()}

      {tab === 'playlists' && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {artistPlaylists.map((pl) => {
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
                  className="w-14 h-14 shrink-0"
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
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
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
                  className={`p-2.5 rounded-xl text-white transition-all cursor-pointer ${
                    isPlActive && player.isPlaying
                      ? 'bg-violet-500 ring-2 ring-violet-300 dark:ring-violet-400/70'
                      : 'bg-violet-600 hover:bg-violet-500'
                  }`}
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
