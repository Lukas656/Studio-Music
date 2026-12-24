import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ListMusic,
  Loader2,
  LogIn,
  Monitor,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Smartphone,
  Square,
  Trash2,
  Volume2,
  Waves,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { SafeArtwork } from '../components/Artwork';
import { formatDuration } from '../components/IntegratedPlayer';
import { Artist, Playlist, Song } from '../types/studio';
import { matchesFlexibleSearch, searchRealMusic } from '../services/musicApi';
import { PadTexture } from '../utils/audioEngine';
import {
  CHROMATIC_KEY_OPTIONS,
  extractKeyRoot,
  noteToSemitone,
  transposeChord,
} from '../utils/chords';

export const RemoteControlPage: React.FC = () => {
  const {
    user,
    isVisitor,
    setAuthModalOpen,
    navigate,
    localDevice,
    syncDevices,
    switchPlaybackDevice,
    player,
    getSongById,
    visibleSongs,
    registerExternalArtist,
    registerExternalSong,
    playlists,
    studios,
    getUserRoleInStudio,
    createPlaylist,
    updatePlaylist,
    deletePlaylist,
    addSongToPlaylist,
    removeSongFromPlaylist,
    moveSongInPlaylist,
    playSongOnDevice,
    playPlaylistOnDevice,
    syncPlaylistQueueToDevice,
    togglePlayPause,
    seekTo,
    nextTrack,
    prevTrack,
    toggleShuffle,
    cycleRepeat,
    padPlaying,
    padKey,
    padCustomKey,
    padTexture,
    padVolume,
    togglePad,
    setPadKey,
    resetPadKey,
    setPadTexture,
    setPadVolume,
  } = useStudio();

  const isSignedInWithGoogle = Boolean(user && !isVisitor && user.provider === 'google');

  const otherDevices = useMemo(
    () => syncDevices.filter((d) => d.id !== localDevice.id),
    [syncDevices, localDevice.id]
  );

  const desktopTargets = useMemo(
    () => otherDevices.filter((d) => d.type === 'desktop'),
    [otherDevices]
  );

  const mobileDevices = useMemo(
    () => syncDevices.filter((d) => d.type === 'mobile'),
    [syncDevices]
  );

  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');

  // Auto-select the best target computer whenever connected devices change
  useEffect(() => {
    const stillExists = syncDevices.some((d) => d.id === selectedDeviceId);
    if (selectedDeviceId && stillExists) return;
    if (desktopTargets.length > 0) {
      setSelectedDeviceId(desktopTargets[0].id);
    } else if (otherDevices.length > 0) {
      setSelectedDeviceId(otherDevices[0].id);
    } else {
      setSelectedDeviceId(localDevice.id);
    }
  }, [syncDevices, desktopTargets, otherDevices, selectedDeviceId, localDevice.id]);

  const targetDevice = useMemo(
    () => syncDevices.find((d) => d.id === selectedDeviceId) || localDevice,
    [syncDevices, selectedDeviceId, localDevice]
  );
  const isTargetingRemote = targetDevice.id !== localDevice.id;
  const activeDeviceId = player.activeDeviceId || localDevice.id;
  const isActiveOnLocal = activeDeviceId === localDevice.id;

  // Editable playlists: all personal + studio playlists where role !== 'viewer'
  const editablePlaylists = useMemo(
    () =>
      playlists.filter((pl) => {
        if (!pl.studioId) return true;
        return getUserRoleInStudio(pl.studioId) !== 'viewer';
      }),
    [playlists, getUserRoleInStudio]
  );

  const studioNameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const st of studios) map[st.id] = st.name;
    return map;
  }, [studios]);

  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>('');
  useEffect(() => {
    if (
      selectedPlaylistId &&
      editablePlaylists.some((pl) => pl.id === selectedPlaylistId)
    ) {
      return;
    }
    setSelectedPlaylistId(editablePlaylists[0]?.id || '');
  }, [editablePlaylists, selectedPlaylistId]);

  const selectedPlaylist: Playlist | undefined = useMemo(
    () => editablePlaylists.find((p) => p.id === selectedPlaylistId),
    [editablePlaylists, selectedPlaylistId]
  );

  // Inline create playlist state
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');

  // Inline rename / delete state
  const [editingPlaylistId, setEditingPlaylistId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Active queue expansion toggle on mobile
  const [queueExpanded, setQueueExpanded] = useState(false);

  // Song search state (local catalog + debounced searchRealMusic API)
  const [songQuery, setSongQuery] = useState('');
  const [apiLoading, setApiLoading] = useState(false);
  const [apiSongs, setApiSongs] = useState<Song[]>([]);
  const [apiArtists, setApiArtists] = useState<Artist[]>([]);

  useEffect(() => {
    const trimmed = songQuery.trim();
    if (trimmed.length < 2) {
      setApiSongs([]);
      setApiArtists([]);
      setApiLoading(false);
      return;
    }
    let cancelled = false;
    setApiLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchRealMusic(trimmed);
        if (!cancelled) {
          setApiSongs(res.songs);
          setApiArtists(res.artists);
        }
      } catch {
        if (!cancelled) {
          setApiSongs([]);
          setApiArtists([]);
        }
      } finally {
        if (!cancelled) setApiLoading(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [songQuery]);

  const searchResults = useMemo(() => {
    const trimmed = songQuery.trim();
    if (trimmed.length < 2) return [];
    const localMatches = visibleSongs.filter((s) =>
      matchesFlexibleSearch(`${s.title} ${s.artistName} ${s.album || ''}`, trimmed)
    );
    const seen = new Set(localMatches.map((s) => s.id));
    const merged: Song[] = [...localMatches];
    for (const s of apiSongs) {
      if (!seen.has(s.id)) {
        seen.add(s.id);
        merged.push(s);
      }
    }
    return merged.slice(0, 12);
  }, [songQuery, visibleSongs, apiSongs]);

  const apiArtistById = useMemo(() => {
    const map: Record<string, Artist> = {};
    for (const a of apiArtists) map[a.id] = a;
    return map;
  }, [apiArtists]);

  const handleAddSearchResult = (song: Song) => {
    if (!selectedPlaylist) return;
    if (!visibleSongs.some((s) => s.id === song.id)) {
      const artistObj = apiArtistById[song.artistId];
      if (artistObj) registerExternalArtist(artistObj);
      registerExternalSong(song);
    }
    addSongToPlaylist(selectedPlaylist.id, song.id);
  };

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const created = createPlaylist(title, newDescription.trim(), []);
    if (created) {
      setSelectedPlaylistId(created.id);
      setNewTitle('');
      setNewDescription('');
      setCreatingPlaylist(false);
    }
  };

  const startRename = (pl: Playlist) => {
    setEditingPlaylistId(pl.id);
    setEditTitle(pl.title);
    setEditDescription(pl.description || '');
    setConfirmDeleteId(null);
  };

  const handleSaveRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlaylistId || !editTitle.trim()) return;
    updatePlaylist(editingPlaylistId, {
      title: editTitle.trim(),
      description: editDescription.trim(),
    });
    setEditingPlaylistId(null);
  };

  const handleDeletePlaylist = (id: string) => {
    deletePlaylist(id);
    setConfirmDeleteId(null);
    if (selectedPlaylistId === id) {
      const fallback = editablePlaylists.find((p) => p.id !== id);
      setSelectedPlaylistId(fallback?.id || '');
    }
  };

  const currentSong = player.currentSongId ? getSongById(player.currentSongId) : undefined;
  const activeKey = currentSong
    ? transposeChord(currentSong.originalKey, player.transposeSteps)
    : '';
  const defaultPadRoot = activeKey ? extractKeyRoot(activeKey) : extractKeyRoot(padKey || 'C');
  const effectivePadRoot = extractKeyRoot(padCustomKey ?? (padPlaying ? padKey : defaultPadRoot));
  const isSelectedPlaylistActive =
    Boolean(selectedPlaylist) && player.queueLabel === selectedPlaylist?.title;

  const progressMax = Math.max(1, Math.floor(player.durationSec || 0));
  const progressValue = Math.min(progressMax, Math.max(0, Math.floor(player.currentTimeSec || 0)));

  const activeQueueSongs = useMemo(
    () =>
      player.queueSongIds
        .map((id) => getSongById(id))
        .filter((s): s is Song => Boolean(s)),
    [player.queueSongIds, getSongById]
  );

  const selectedPlaylistSongs = useMemo(() => {
    if (!selectedPlaylist) return [];
    return selectedPlaylist.songIds.map((id) => ({
      id,
      song: getSongById(id),
    }));
  }, [selectedPlaylist, getSongById]);

  const instrumentLabels: Record<string, string> = {
    guitar: 'Violão',
    electric: 'Guitarra',
    ukulele: 'Ukulele',
    keyboard: 'Teclado',
    bass: 'Baixo',
    lyrics: 'Letra',
  };

  const desktopList = syncDevices.filter((d) => d.type === 'desktop');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-zinc-900 dark:text-white flex items-center gap-2.5">
            <Smartphone className="w-6 h-6 text-violet-600 dark:text-violet-400 shrink-0" />
            <span>Controle de playlists</span>
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Use o celular e o computador na mesma conta Google para criar, organizar e tocar playlists à distância.
          </p>
        </div>

        {isSignedInWithGoogle && (
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
            {syncDevices.length === 1
              ? '1 dispositivo conectado'
              : `${syncDevices.length} dispositivos conectados`}
          </div>
        )}
      </div>

      {/* Visitor gate */}
      {!isSignedInWithGoogle ? (
        <section className="rounded-2xl border border-zinc-200 dark:border-[#2A2438] bg-white dark:bg-[#14111D] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="font-display font-semibold text-lg text-zinc-900 dark:text-white">
              Entre com sua conta Google para conectar celular e computador
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Ao abrir a Synora com a mesma conta nos dois aparelhos, suas playlists sincronizam em tempo real e você controla a reprodução do computador direto pelo celular.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="min-h-11 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
          >
            <LogIn className="w-4 h-4" />
            <span>Entrar com Google</span>
          </button>
        </section>
      ) : (
        <>
          {/* Device Selector */}
          <section className="rounded-2xl border border-zinc-200 dark:border-[#2A2438] bg-white dark:bg-[#14111D] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-semibold text-sm uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Reproduzir em
              </h2>
              {syncDevices.length <= 1 && (
                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'settings' })}
                    className="font-medium text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                  >
                    Configurações
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'profile' })}
                    className="font-medium text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                  >
                    Perfil
                  </button>
                </div>
              )}
            </div>

            {syncDevices.length <= 1 && (
              <div className="rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#100D1A] p-3.5 text-sm text-zinc-600 dark:text-zinc-300">
                Apenas este aparelho está conectado agora. Abra a Synora no computador (ou no celular) com a mesma conta Google para controlá-lo daqui. Você já pode criar e organizar suas playlists normalmente abaixo.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {desktopList.map((dev) => {
                const isSelected = dev.id === targetDevice.id;
                const isLocal = dev.id === localDevice.id;
                const isPlayingHere = dev.id === activeDeviceId && player.isPlaying;
                return (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => {
                      setSelectedDeviceId(dev.id);
                      if (dev.id !== activeDeviceId) {
                        switchPlaybackDevice(dev.id);
                      }
                    }}
                    className={`min-h-14 flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-violet-500 bg-violet-500/10 text-zinc-900 dark:text-white'
                        : 'border-zinc-200 dark:border-[#2A2438] hover:border-violet-500/50 text-zinc-700 dark:text-zinc-200'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-violet-600 text-white'
                          : 'bg-zinc-100 dark:bg-[#231F33] text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      <Monitor className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate">
                        {isLocal ? `Este computador · ${dev.name}` : dev.name}
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        {isPlayingHere
                          ? 'Tocando agora'
                          : dev.id === activeDeviceId
                          ? 'Ativo · pausado'
                          : 'Computador conectado'}
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />}
                  </button>
                );
              })}

              {mobileDevices.map((dev) => {
                const isSelected = dev.id === targetDevice.id;
                const isLocal = dev.id === localDevice.id;
                const isPlayingHere = dev.id === activeDeviceId && player.isPlaying;
                return (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => {
                      setSelectedDeviceId(dev.id);
                      if (dev.id !== activeDeviceId) {
                        switchPlaybackDevice(dev.id);
                      }
                    }}
                    className={`min-h-14 flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-violet-500 bg-violet-500/10 text-zinc-900 dark:text-white'
                        : 'border-zinc-200 dark:border-[#2A2438] hover:border-violet-500/50 text-zinc-700 dark:text-zinc-200'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-violet-600 text-white'
                          : 'bg-zinc-100 dark:bg-[#231F33] text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate">
                        {isLocal ? `Este aparelho · ${dev.name}` : dev.name}
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        {isPlayingHere
                          ? 'Tocando agora'
                          : isLocal
                          ? 'Controle remoto'
                          : 'Celular conectado'}
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Main 2-column grid on desktop */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Column 1: Now Playing & Remote Transport */}
            <section className="lg:col-span-5 rounded-2xl border border-zinc-200 dark:border-[#2A2438] bg-white dark:bg-[#14111D] p-5 space-y-5 lg:sticky lg:top-20">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Tocando agora
                </span>
                <span className="text-xs text-zinc-600 dark:text-zinc-300 truncate max-w-[14rem]">
                  {isActiveOnLocal ? 'Neste aparelho' : player.activeDeviceName || 'Outro aparelho'}
                </span>
              </div>

              {currentSong ? (
                <>
                  <div className="flex items-center gap-4">
                    <SafeArtwork
                      src={currentSong.coverImage}
                      alt={currentSong.title}
                      initials={currentSong.title.slice(0, 2).toUpperCase()}
                      className="w-20 h-20 rounded-xl shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="font-display font-bold text-lg text-zinc-900 dark:text-white truncate">
                        {currentSong.title}
                      </h3>
                      <p className="text-sm text-zinc-600 dark:text-zinc-300 truncate">
                        {currentSong.artistName}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        {instrumentLabels[player.activeInstrument] || player.activeInstrument}
                        {' · '}
                        <span className="font-mono-chord font-semibold text-violet-600 dark:text-violet-400">
                          {activeKey}
                        </span>
                        {player.queueLabel ? ` · ${player.queueLabel}` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Seek slider */}
                  <div className="space-y-1.5">
                    <input
                      type="range"
                      min={0}
                      max={progressMax}
                      value={progressValue}
                      onChange={(e) => seekTo(Number(e.target.value))}
                      aria-label="Posição da música"
                      className="w-full h-2 accent-violet-600 cursor-pointer"
                    />
                    <div className="flex items-center justify-between text-xs font-mono-chord text-zinc-500 dark:text-zinc-400">
                      <span>{formatDuration(progressValue)}</span>
                      <span>{formatDuration(progressMax)}</span>
                    </div>
                  </div>

                  {/* Transport buttons (>= 44px touch targets) */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={toggleShuffle}
                      className={`min-w-11 min-h-11 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                        player.shuffle
                          ? 'bg-violet-500/15 text-violet-600 dark:text-violet-400'
                          : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5'
                      }`}
                      title="Aleatório"
                      aria-label="Aleatório"
                    >
                      <Shuffle className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      onClick={prevTrack}
                      className="min-w-12 min-h-12 rounded-xl flex items-center justify-center text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
                      title="Anterior"
                      aria-label="Música anterior"
                    >
                      <SkipBack className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      onClick={togglePlayPause}
                      className="w-16 h-16 rounded-full bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center shadow-lg transition-colors cursor-pointer shrink-0"
                      title={player.isPlaying ? 'Pausar' : 'Reproduzir'}
                      aria-label={player.isPlaying ? 'Pausar' : 'Reproduzir'}
                    >
                      {player.isPlaying ? (
                        <Pause className="w-7 h-7 fill-current" />
                      ) : (
                        <Play className="w-7 h-7 fill-current ml-0.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={nextTrack}
                      className="min-w-12 min-h-12 rounded-xl flex items-center justify-center text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
                      title="Próxima"
                      aria-label="Próxima música"
                    >
                      <SkipForward className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      onClick={cycleRepeat}
                      className={`min-w-11 min-h-11 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                        player.repeat !== 'off'
                          ? 'bg-violet-500/15 text-violet-600 dark:text-violet-400'
                          : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5'
                      }`}
                      title="Repetir"
                      aria-label="Repetir"
                    >
                      {player.repeat === 'one' ? (
                        <Repeat1 className="w-5 h-5" />
                      ) : (
                        <Repeat className="w-5 h-5" />
                      )}
                    </button>
                  </div>

                  {/* Quick audio transfer buttons */}
                  <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-zinc-200 dark:border-[#2A2438]">
                    {!isActiveOnLocal && (
                      <button
                        type="button"
                        onClick={() => switchPlaybackDevice(localDevice.id)}
                        className="flex-1 min-h-11 px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] hover:border-violet-500 text-xs font-semibold text-zinc-800 dark:text-zinc-100 cursor-pointer transition-colors"
                      >
                        Tocar neste dispositivo
                      </button>
                    )}
                    {isTargetingRemote && activeDeviceId !== targetDevice.id && (
                      <button
                        type="button"
                        onClick={() => switchPlaybackDevice(targetDevice.id)}
                        className="flex-1 min-h-11 px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer transition-colors truncate"
                      >
                        Enviar para {targetDevice.name}
                      </button>
                    )}
                  </div>

                  {/* Active queue */}
                  {activeQueueSongs.length > 0 && (
                    <div className="pt-2 border-t border-zinc-200 dark:border-[#2A2438] space-y-2">
                      <button
                        type="button"
                        onClick={() => setQueueExpanded((v) => !v)}
                        className="w-full min-h-10 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <ListMusic className="w-4 h-4 text-violet-500" />
                          <span>Fila atual · {activeQueueSongs.length} faixas</span>
                        </span>
                        <span className="normal-case font-medium text-violet-600 dark:text-violet-400">
                          {queueExpanded ? 'Ocultar' : 'Mostrar'}
                        </span>
                      </button>

                      {(queueExpanded || activeQueueSongs.length <= 5) && (
                        <div className="max-h-60 overflow-y-auto space-y-1">
                          {activeQueueSongs.map((qSong, idx) => {
                            const isCurrent = idx === player.queueIndex && qSong.id === player.currentSongId;
                            return (
                              <button
                                key={`${qSong.id}-${idx}`}
                                type="button"
                                onClick={() =>
                                  playSongOnDevice(
                                    qSong.id,
                                    {
                                      queueIds: player.queueSongIds,
                                      queueLabel: player.queueLabel,
                                      instrument: player.activeInstrument,
                                      transpose: player.transposeSteps,
                                    },
                                    targetDevice.id
                                  )
                                }
                                className={`w-full min-h-11 px-2.5 py-1.5 rounded-xl flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                                  isCurrent
                                    ? 'bg-violet-500/12 text-violet-700 dark:text-violet-300'
                                    : 'hover:bg-zinc-100 dark:hover:bg-white/5 text-zinc-700 dark:text-zinc-200'
                                }`}
                              >
                                <span className="w-5 text-xs font-mono-chord text-zinc-400 shrink-0">
                                  {idx + 1}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-medium truncate">
                                    {qSong.title}
                                  </span>
                                  <span className="block text-xs text-zinc-500 dark:text-zinc-400 truncate">
                                    {qSong.artistName}
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="py-10 text-center space-y-2">
                  <ListMusic className="w-8 h-8 text-zinc-400 mx-auto" />
                  <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
                    Nenhuma música tocando agora
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Escolha uma playlist ao lado para iniciar no {isTargetingRemote ? targetDevice.name : 'seu aparelho'}.
                  </p>
                </div>
              )}

              {/* Remote Continuous PAD Card */}
              <div className="pt-4 border-t border-zinc-200 dark:border-[#2A2438] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <Waves className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>PAD Contínuo</span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {padPlaying
                        ? `Tocando em ${effectivePadRoot} · ${isTargetingRemote ? targetDevice.name : 'neste aparelho'}`
                        : `Saída: ${isTargetingRemote ? targetDevice.name : 'neste aparelho'}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => togglePad(defaultPadRoot, targetDevice.id)}
                    aria-pressed={padPlaying}
                    className={`min-h-11 px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                      padPlaying
                        ? 'bg-emerald-600 hover:bg-emerald-500'
                        : 'bg-violet-600 hover:bg-violet-500'
                    }`}
                  >
                    {padPlaying ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>Parar ({effectivePadRoot})</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Ligar ({effectivePadRoot})</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Texture buttons */}
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-[#100D1A] border border-zinc-200 dark:border-[#2A2438]">
                  {(
                    [
                      { id: 'warm', label: 'Quente' },
                      { id: 'worship', label: 'Worship' },
                      { id: 'deep', label: 'Profundo' },
                    ] as Array<{ id: PadTexture; label: string }>
                  ).map((tex) => (
                    <button
                      key={tex.id}
                      type="button"
                      onClick={() => setPadTexture(tex.id, targetDevice.id)}
                      className={`min-h-10 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        padTexture === tex.id
                          ? 'bg-white dark:bg-[#231D34] text-violet-600 dark:text-violet-300 shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      {tex.label}
                    </button>
                  ))}
                </div>

                {/* Volume slider */}
                <div className="flex items-center gap-2.5">
                  <Volume2 className="w-4 h-4 text-zinc-400 shrink-0" />
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(padVolume * 100)}
                    onChange={(e) => setPadVolume(Number(e.target.value) / 100, targetDevice.id)}
                    aria-label="Volume do PAD"
                    className="flex-1 h-2 accent-violet-600 cursor-pointer"
                  />
                  <span className="text-xs font-mono-chord text-zinc-500 dark:text-zinc-400 w-9 text-right">
                    {Math.round(padVolume * 100)}%
                  </span>
                </div>

                {/* 12-note key grid */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span>Tom do PAD</span>
                    {currentSong && padCustomKey !== null && (
                      <button
                        type="button"
                        onClick={() => resetPadKey(defaultPadRoot, targetDevice.id)}
                        className="font-medium text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                      >
                        Usar tom da música ({defaultPadRoot})
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {CHROMATIC_KEY_OPTIONS.map((opt) => {
                      const isActive = noteToSemitone(effectivePadRoot) === opt.semitone;
                      const isSongKey =
                        Boolean(currentSong) && noteToSemitone(defaultPadRoot) === opt.semitone;
                      return (
                        <button
                          key={opt.major}
                          type="button"
                          onClick={() => setPadKey(opt.major, defaultPadRoot, targetDevice.id)}
                          aria-pressed={isActive}
                          className={`min-h-11 rounded-xl font-mono-chord text-xs font-bold transition-colors cursor-pointer ${
                            isActive
                              ? padPlaying
                                ? 'bg-emerald-600 text-white shadow-sm'
                                : 'bg-violet-600 text-white shadow-sm'
                              : isSongKey
                              ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/40 hover:bg-violet-500/25'
                              : 'bg-zinc-100 dark:bg-[#1D182B] text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/15 hover:text-violet-600 dark:hover:text-violet-300'
                          }`}
                        >
                          {opt.major}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* Column 2: Playlist Creator & Organizer */}
            <section className="lg:col-span-7 space-y-5">
              {/* Playlist selector bar */}
              <div className="rounded-2xl border border-zinc-200 dark:border-[#2A2438] bg-white dark:bg-[#14111D] p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display font-semibold text-base text-zinc-900 dark:text-white">
                    Suas playlists
                  </h2>
                  <button
                    type="button"
                    onClick={() => setCreatingPlaylist((v) => !v)}
                    className="min-h-10 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {creatingPlaylist ? (
                      <>
                        <X className="w-4 h-4" />
                        <span>Cancelar</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        <span>Nova playlist</span>
                      </>
                    )}
                  </button>
                </div>

                {creatingPlaylist && (
                  <form
                    onSubmit={handleCreatePlaylist}
                    className="rounded-xl border border-violet-500/35 bg-violet-500/5 p-3.5 space-y-2.5"
                  >
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Nome da playlist (ex: Show de sábado)"
                      maxLength={120}
                      className="w-full min-h-11 px-3 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#100D1A] text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-violet-500"
                      autoFocus
                    />
                    <input
                      type="text"
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      placeholder="Descrição opcional"
                      maxLength={300}
                      className="w-full min-h-11 px-3 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#100D1A] text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-violet-500"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={!newTitle.trim()}
                        className="min-h-11 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                      >
                        Criar playlist
                      </button>
                    </div>
                  </form>
                )}

                {editablePlaylists.length === 0 ? (
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 py-4 text-center">
                    Você ainda não tem playlists. Crie uma acima para começar a organizar seu repertório.
                  </p>
                ) : (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {editablePlaylists.map((pl) => {
                      const isSelected = pl.id === selectedPlaylistId;
                      const stName = pl.studioId ? studioNameById[pl.studioId] : undefined;
                      return (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => {
                            setSelectedPlaylistId(pl.id);
                            setEditingPlaylistId(null);
                            setConfirmDeleteId(null);
                          }}
                          className={`min-h-12 px-3.5 py-2 rounded-xl border text-left shrink-0 transition-colors cursor-pointer max-w-[14rem] ${
                            isSelected
                              ? 'border-violet-500 bg-violet-500/12 text-violet-700 dark:text-violet-200'
                              : 'border-zinc-200 dark:border-[#2A2438] bg-zinc-50 dark:bg-[#100D1A] text-zinc-700 dark:text-zinc-300 hover:border-violet-500/50'
                          }`}
                        >
                          <div className="text-sm font-semibold truncate">{pl.title}</div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                            {pl.songIds.length} {pl.songIds.length === 1 ? 'faixa' : 'faixas'}
                            {stName ? ` · ${stName}` : ''}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Selected playlist editor */}
              {selectedPlaylist && (
                <div className="rounded-2xl border border-zinc-200 dark:border-[#2A2438] bg-white dark:bg-[#14111D] p-4 sm:p-5 space-y-5">
                  {editingPlaylistId === selectedPlaylist.id ? (
                    <form onSubmit={handleSaveRename} className="space-y-2.5">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        maxLength={120}
                        className="w-full min-h-11 px-3 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#100D1A] text-sm font-semibold text-zinc-900 dark:text-white focus:outline-none focus:border-violet-500"
                        autoFocus
                      />
                      <input
                        type="text"
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        placeholder="Descrição"
                        maxLength={300}
                        className="w-full min-h-11 px-3 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#100D1A] text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-violet-500"
                      />
                      <div className="flex items-center gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setEditingPlaylistId(null)}
                          className="min-h-10 px-3 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={!editTitle.trim()}
                          className="min-h-10 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                        >
                          Salvar
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <h3 className="font-display font-bold text-xl text-zinc-900 dark:text-white truncate">
                          {selectedPlaylist.title}
                        </h3>
                        {selectedPlaylist.description && (
                          <p className="text-sm text-zinc-600 dark:text-zinc-400">
                            {selectedPlaylist.description}
                          </p>
                        )}
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {selectedPlaylist.songIds.length}{' '}
                          {selectedPlaylist.songIds.length === 1 ? 'música' : 'músicas'}
                          {selectedPlaylist.studioId && studioNameById[selectedPlaylist.studioId]
                            ? ` · Studio ${studioNameById[selectedPlaylist.studioId]}`
                            : ' · Playlist pessoal'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => startRename(selectedPlaylist)}
                          className="min-w-10 min-h-10 rounded-xl border border-zinc-200 dark:border-[#2E2740] hover:border-violet-500 flex items-center justify-center text-zinc-600 dark:text-zinc-300 cursor-pointer"
                          title="Renomear playlist"
                          aria-label="Renomear playlist"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>

                        {confirmDeleteId === selectedPlaylist.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeletePlaylist(selectedPlaylist.id)}
                              className="min-h-10 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-10 px-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-xs font-medium text-zinc-600 dark:text-zinc-300 cursor-pointer"
                            >
                              Não
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(selectedPlaylist.id)}
                            className="min-w-10 min-h-10 rounded-xl border border-zinc-200 dark:border-[#2E2740] hover:border-rose-500 hover:text-rose-500 flex items-center justify-center text-zinc-600 dark:text-zinc-300 cursor-pointer"
                            title="Excluir playlist"
                            aria-label="Excluir playlist"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Primary playlist playback actions */}
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      disabled={selectedPlaylist.songIds.length === 0}
                      onClick={() => playPlaylistOnDevice(selectedPlaylist.id, targetDevice.id)}
                      className="flex-1 min-h-12 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <Play className="w-4 h-4 fill-current shrink-0" />
                      <span className="truncate">
                        {isTargetingRemote ? `Tocar em ${targetDevice.name}` : 'Tocar aqui'}
                      </span>
                    </button>

                    {isSelectedPlaylistActive && (
                      <button
                        type="button"
                        onClick={() =>
                          syncPlaylistQueueToDevice(selectedPlaylist.id, targetDevice.id)
                        }
                        className="min-h-12 px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] hover:border-violet-500 text-sm font-semibold text-zinc-800 dark:text-zinc-100 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <RefreshCw className="w-4 h-4 text-violet-500 shrink-0" />
                        <span>Atualizar fila</span>
                      </button>
                    )}
                  </div>

                  {/* Live song search to add with 1 tap */}
                  <div className="space-y-2.5 pt-2 border-t border-zinc-200 dark:border-[#2A2438]">
                    <label
                      htmlFor="remote-song-search"
                      className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
                    >
                      Adicionar música
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="remote-song-search"
                        type="text"
                        value={songQuery}
                        onChange={(e) => setSongQuery(e.target.value)}
                        placeholder="Buscar música ou artista para adicionar..."
                        className="w-full min-h-11 pl-10 pr-10 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#100D1A] text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-violet-500"
                      />
                      {apiLoading ? (
                        <Loader2 className="w-4 h-4 text-violet-500 animate-spin absolute right-3.5 top-1/2 -translate-y-1/2" />
                      ) : (
                        songQuery && (
                          <button
                            type="button"
                            onClick={() => setSongQuery('')}
                            className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-white absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                            aria-label="Limpar busca"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )
                      )}
                    </div>

                    {songQuery.trim().length >= 2 && (
                      <div className="rounded-xl border border-zinc-200 dark:border-[#2A2438] divide-y divide-zinc-100 dark:divide-[#231E30] max-h-64 overflow-y-auto bg-zinc-50/70 dark:bg-[#100D1A]">
                        {searchResults.length === 0 && !apiLoading ? (
                          <div className="px-3.5 py-4 text-xs text-zinc-500 dark:text-zinc-400 text-center">
                            Nenhuma música encontrada para "{songQuery.trim()}".
                          </div>
                        ) : (
                          searchResults.map((song) => {
                            const alreadyIn = selectedPlaylist.songIds.includes(song.id);
                            return (
                              <div
                                key={song.id}
                                className="flex items-center gap-3 px-3 py-2"
                              >
                                <SafeArtwork
                                  src={song.coverImage}
                                  alt={song.title}
                                  initials={song.title.slice(0, 2).toUpperCase()}
                                  className="w-10 h-10 rounded-lg shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-sm font-medium text-zinc-900 dark:text-white truncate">
                                    {song.title}
                                  </div>
                                  <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                                    {song.artistName}
                                    {song.originalKey ? ` · ${song.originalKey}` : ''}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={alreadyIn}
                                  onClick={() => handleAddSearchResult(song)}
                                  className={`min-w-11 min-h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                    alreadyIn
                                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                      : 'bg-violet-600 hover:bg-violet-500 text-white'
                                  }`}
                                  title={alreadyIn ? 'Já está na playlist' : 'Adicionar à playlist'}
                                  aria-label={alreadyIn ? 'Já está na playlist' : `Adicionar ${song.title}`}
                                >
                                  {alreadyIn ? (
                                    <Check className="w-4 h-4" />
                                  ) : (
                                    <Plus className="w-4 h-4" />
                                  )}
                                </button>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>

                  {/* Tracklist with reorder & remote play */}
                  <div className="space-y-2 pt-2 border-t border-zinc-200 dark:border-[#2A2438]">
                    <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Ordem das músicas
                    </div>

                    {selectedPlaylistSongs.length === 0 ? (
                      <div className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                        Use a busca acima para adicionar músicas nesta playlist.
                      </div>
                    ) : (
                      <div className="divide-y divide-zinc-100 dark:divide-[#231E30]">
                        {selectedPlaylistSongs.map(({ id, song }, idx) => {
                          const isCurrent =
                            player.currentSongId === id &&
                            player.queueLabel === selectedPlaylist.title;
                          return (
                            <div
                              key={`${id}-${idx}`}
                              className={`flex items-center gap-2 sm:gap-3 py-2.5 ${
                                isCurrent ? 'text-violet-600 dark:text-violet-300' : ''
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  playSongOnDevice(
                                    id,
                                    {
                                      queueIds: selectedPlaylist.songIds,
                                      queueLabel: selectedPlaylist.title,
                                    },
                                    targetDevice.id
                                  )
                                }
                                className="flex items-center gap-2.5 min-w-0 flex-1 text-left min-h-11 rounded-xl hover:bg-zinc-50 dark:hover:bg-white/5 px-1.5 cursor-pointer"
                              >
                                <span className="w-5 text-xs font-mono-chord text-zinc-400 shrink-0 text-center">
                                  {idx + 1}
                                </span>
                                <SafeArtwork
                                  src={song?.coverImage}
                                  alt={song?.title || 'Música'}
                                  initials={(song?.title || 'M').slice(0, 2).toUpperCase()}
                                  className="w-10 h-10 rounded-lg shrink-0 hidden sm:block"
                                />
                                <div className="min-w-0 flex-1">
                                  <div
                                    className={`text-sm font-medium truncate ${
                                      isCurrent
                                        ? 'text-violet-600 dark:text-violet-300'
                                        : 'text-zinc-900 dark:text-white'
                                    }`}
                                  >
                                    {song?.title || 'Música não carregada'}
                                  </div>
                                  <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                                    {song ? (
                                      <>
                                        {song.artistName}
                                        {song.originalKey ? ` · ${song.originalKey}` : ''}
                                      </>
                                    ) : (
                                      id
                                    )}
                                  </div>
                                </div>
                              </button>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveSongInPlaylist(selectedPlaylist.id, idx, -1)}
                                  className="min-w-10 min-h-10 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/5 disabled:opacity-30 cursor-pointer"
                                  title="Subir na ordem"
                                  aria-label="Mover para cima"
                                >
                                  <ArrowUp className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === selectedPlaylistSongs.length - 1}
                                  onClick={() => moveSongInPlaylist(selectedPlaylist.id, idx, 1)}
                                  className="min-w-10 min-h-10 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/5 disabled:opacity-30 cursor-pointer"
                                  title="Descer na ordem"
                                  aria-label="Mover para baixo"
                                >
                                  <ArrowDown className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeSongFromPlaylist(selectedPlaylist.id, id)}
                                  className="min-w-10 min-h-10 rounded-lg flex items-center justify-center text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                  title="Remover da playlist"
                                  aria-label="Remover música"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};
