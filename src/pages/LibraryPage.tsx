import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  Disc3,
  GripVertical,
  Heart,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { SafeArtwork } from '../components/Artwork';
import { CoverPicker } from '../components/CoverPicker';
import { formatDuration } from '../components/IntegratedPlayer';
import { PlayingBars, TrackPlayButton } from '../components/PlayingIndicator';

export const LibraryPage: React.FC<{
  initialTab?: 'playlists' | 'favorites' | 'history';
}> = ({ initialTab = 'playlists' }) => {
  const {
    t,
    personalPlaylists,
    favoriteSongIds,
    history,
    visibleSongs,
    getSongById,
    navigate,
    player,
    playSong,
    playPlaylist,
    togglePlayPause,
    createPlaylist,
    updatePlaylist,
    deletePlaylist,
    addSongToPlaylist,
    removeSongFromPlaylist,
    moveSongInPlaylist,
    reorderPlaylistSongs,
    toggleFavorite,
  } = useStudio();

  const [tab, setTab] = useState<'playlists' | 'favorites' | 'history'>(initialTab);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCover, setNewCover] = useState('');

  const [editingPlaylistId, setEditingPlaylistId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCover, setEditCover] = useState('');
  const [addTrackPick, setAddTrackPick] = useState<Record<string, string>>({});
  const [dragTrack, setDragTrack] = useState<{ playlistId: string; fromIndex: number } | null>(null);

  const validFavoriteIds = favoriteSongIds.filter((id) => Boolean(getSongById(id)));
  const isFavoritesQueueActive = Boolean(
    player.currentSongId &&
      player.queueLabel === t.library.tabs.favorites &&
      validFavoriteIds.includes(player.currentSongId)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-zinc-900 dark:text-white">
            {t.library.title}
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">{t.library.subtitle}</p>
        </div>

        {tab === 'playlists' && (
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold self-start cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.library.newPlaylist}</span>
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 pb-4 border-b border-zinc-200 dark:border-[#241F33]">
        {(['playlists', 'favorites', 'history'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              tab === k
                ? 'bg-violet-600 text-white'
                : 'bg-white dark:bg-[#15121F] border border-zinc-200 dark:border-[#262038] text-zinc-600 dark:text-zinc-300 hover:border-violet-500'
            }`}
          >
            {t.library.tabs[k]}
          </button>
        ))}
      </div>

      {/* TAB 1: Personalized Playlists CRUD */}
      {tab === 'playlists' && (
        <div className="space-y-5">
          {creating && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTitle.trim()) return;
                createPlaylist(newTitle, newDesc, [], undefined, newCover);
                setNewTitle('');
                setNewDesc('');
                setNewCover('');
                setCreating(false);
              }}
              className="rounded-2xl border border-violet-500/40 bg-white dark:bg-[#14111E] p-5 space-y-3 max-w-xl"
            >
              <CoverPicker
                value={newCover}
                onChange={setNewCover}
                alt={newTitle || 'Nova Playlist'}
                variant="playlist"
                label="Capa da playlist (opcional)"
              />
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={t.library.playlistTitle}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
              />
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder={t.library.playlistDesc}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCreating(false);
                    setNewCover('');
                  }}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-sm cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-semibold cursor-pointer"
                >
                  {t.library.createBtn}
                </button>
              </div>
            </form>
          )}

          {personalPlaylists.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-8 text-center text-sm text-zinc-500">
              {t.library.emptyPlaylists}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {personalPlaylists.map((pl) => {
                const isEditing = editingPlaylistId === pl.id;
                const isPlaylistQueueActive = Boolean(
                  player.currentSongId &&
                    player.queueLabel === pl.title &&
                    pl.songIds.includes(player.currentSongId)
                );
                return (
                  <section
                    key={pl.id}
                    className={`rounded-2xl border p-5 space-y-4 transition-colors ${
                      isPlaylistQueueActive
                        ? 'border-violet-500/60 bg-white dark:bg-[#14111E]'
                        : 'border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <SafeArtwork
                          src={isEditing ? editCover || undefined : pl.coverImage}
                          alt={pl.title}
                          accentColor={pl.accentColor}
                          variant="playlist"
                          className="w-16 h-16 shrink-0"
                        />
                        {isEditing ? (
                          <div className="space-y-2 flex-1 min-w-0">
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              className="w-full px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm font-semibold"
                            />
                            <input
                              type="text"
                              value={editDesc}
                              onChange={(e) => setEditDesc(e.target.value)}
                              className="w-full px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-xs"
                            />
                            <CoverPicker
                              value={editCover}
                              onChange={setEditCover}
                              alt={editTitle || pl.title}
                              accentColor={pl.accentColor}
                              variant="playlist"
                              compact
                            />
                          </div>
                        ) : (
                          <div className="min-w-0">
                            <h2 className="font-display font-bold text-base sm:text-lg text-zinc-900 dark:text-white truncate">
                              {pl.title}
                            </h2>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                              {pl.songIds.length} {t.library.tracksCount} · {pl.updatedAt}
                            </p>
                            {pl.description && (
                              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-1">
                                {pl.description}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                updatePlaylist(pl.id, {
                                  title: editTitle,
                                  description: editDesc,
                                  coverImage: editCover,
                                });
                                setEditingPlaylistId(null);
                              }}
                              className="p-2 rounded-lg bg-emerald-600 text-white cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPlaylistId(null)}
                              className="p-2 rounded-lg border border-zinc-200 dark:border-[#2E2740] text-zinc-500 cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                if (isPlaylistQueueActive) togglePlayPause();
                                else playPlaylist(pl.id);
                              }}
                              aria-pressed={isPlaylistQueueActive}
                              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-white text-xs font-semibold transition-all cursor-pointer ${
                                isPlaylistQueueActive && player.isPlaying
                                  ? 'bg-violet-500 ring-2 ring-violet-300 dark:ring-violet-400/70'
                                  : 'bg-violet-600 hover:bg-violet-500'
                              }`}
                            >
                              {isPlaylistQueueActive && player.isPlaying ? (
                                <>
                                  <Pause className="w-3.5 h-3.5" />
                                  <PlayingBars tone="white" />
                                  <span className="hidden sm:inline">{t.player.pause}</span>
                                </>
                              ) : (
                                <>
                                  <Disc3 className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">{t.library.playQueue}</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPlaylistId(pl.id);
                                setEditTitle(pl.title);
                                setEditDesc(pl.description);
                                setEditCover(pl.coverImage || '');
                              }}
                              className="p-2 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                              title={t.library.editPlaylist}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deletePlaylist(pl.id)}
                              className="p-2 rounded-lg text-zinc-400 hover:text-rose-500 cursor-pointer"
                              title={t.library.deletePlaylist}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Playlist Tracks with Reorder (Up/Down + Drag) & Remove */}
                    <div className="divide-y divide-zinc-100 dark:divide-white/5 border-t border-zinc-100 dark:border-white/5 pt-2">
                      {pl.songIds.map((songId, idx) => {
                        const s = getSongById(songId);
                        if (!s) return null;
                        const isCurrentSong = player.currentSongId === s.id;
                        return (
                          <div
                            key={`${pl.id}-${songId}-${idx}`}
                            draggable
                            onDragStart={() =>
                              setDragTrack({ playlistId: pl.id, fromIndex: idx })
                            }
                            onDragOver={(e) => {
                              if (dragTrack?.playlistId === pl.id) e.preventDefault();
                            }}
                            onDrop={() => {
                              if (dragTrack && dragTrack.playlistId === pl.id) {
                                reorderPlaylistSongs(pl.id, dragTrack.fromIndex, idx);
                              }
                              setDragTrack(null);
                            }}
                            onDragEnd={() => setDragTrack(null)}
                            className={`py-2.5 px-1.5 rounded-lg flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs transition-colors ${
                              isCurrentSong ? 'bg-violet-500/10' : ''
                            }`}
                          >
                            <div className="flex items-center gap-2 flex-1 min-w-[160px]">
                              <GripVertical
                                className="w-3.5 h-3.5 text-zinc-400 shrink-0 cursor-grab"
                                aria-hidden="true"
                              />
                              <span className="w-4 flex items-center justify-center font-mono-chord text-zinc-400 shrink-0">
                                {isCurrentSong ? (
                                  <PlayingBars active={player.isPlaying} />
                                ) : (
                                  idx + 1
                                )}
                              </span>
                              <button
                                type="button"
                                onClick={() => navigate({ page: 'song', songId: s.id })}
                                className={`flex-1 min-w-0 font-semibold text-left break-words line-clamp-2 leading-snug cursor-pointer ${
                                  isCurrentSong
                                    ? 'text-violet-600 dark:text-violet-300'
                                    : 'text-zinc-800 dark:text-zinc-200 hover:text-violet-500'
                                }`}
                              >
                                {s.title}
                              </button>
                              <span className="text-zinc-400 hidden sm:inline truncate shrink-0 max-w-[110px]">
                                · {s.artistName}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0 ml-auto">
                              <span className="text-[11px] font-mono-chord text-zinc-400 mr-1">
                                {formatDuration(s.durationSec)}
                              </span>
                              <button
                                type="button"
                                onClick={() => moveSongInPlaylist(pl.id, idx, -1)}
                                disabled={idx === 0}
                                className="p-1.5 rounded text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                                title={t.library.moveUp}
                                aria-label={t.library.moveUp}
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveSongInPlaylist(pl.id, idx, 1)}
                                disabled={idx === pl.songIds.length - 1}
                                className="p-1.5 rounded text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                                title={t.library.moveDown}
                                aria-label={t.library.moveDown}
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <TrackPlayButton
                                size="sm"
                                variant="soft"
                                isCurrent={isCurrentSong}
                                isPlaying={player.isPlaying}
                                onPlay={() =>
                                  playSong(s.id, { queueIds: pl.songIds, queueLabel: pl.title })
                                }
                                onTogglePause={togglePlayPause}
                                playTitle={t.common.play}
                                pauseTitle={t.player.pause}
                              />
                              <button
                                type="button"
                                onClick={() => removeSongFromPlaylist(pl.id, s.id)}
                                className="p-1.5 rounded text-zinc-400 hover:text-rose-500 cursor-pointer"
                                title={t.library.removeTrack}
                                aria-label={t.library.removeTrack}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Add track to playlist directly */}
                    <div className="flex gap-2 pt-1">
                      <select
                        value={addTrackPick[pl.id] || ''}
                        onChange={(e) =>
                          setAddTrackPick((prev) => ({ ...prev, [pl.id]: e.target.value }))
                        }
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-xs"
                      >
                        <option value="">{t.library.addSongs}...</option>
                        {visibleSongs
                          .filter((s) => !pl.songIds.includes(s.id))
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title} — {s.artistName}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          const picked = addTrackPick[pl.id];
                          if (picked) {
                            addSongToPlaylist(pl.id, picked);
                            setAddTrackPick((prev) => ({ ...prev, [pl.id]: '' }));
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Favorites */}
      {tab === 'favorites' && (
        <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] divide-y divide-zinc-100 dark:divide-white/5">
          {validFavoriteIds.length === 0 ? (
            <div className="p-8 text-center text-sm text-zinc-500">
              {t.library.emptyFavorites}
            </div>
          ) : (
            <>
              <div className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Heart className="w-4 h-4 text-rose-500 fill-rose-500 shrink-0" />
                  <span className="font-display font-bold text-sm text-zinc-900 dark:text-white">
                    {validFavoriteIds.length} {t.common.songsCount}
                  </span>
                  {isFavoritesQueueActive && <PlayingBars active={player.isPlaying} />}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (isFavoritesQueueActive) togglePlayPause();
                    else {
                      playSong(validFavoriteIds[0], {
                        queueIds: validFavoriteIds,
                        queueLabel: t.library.tabs.favorites,
                      });
                    }
                  }}
                  aria-pressed={isFavoritesQueueActive}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-semibold transition-all cursor-pointer ${
                    isFavoritesQueueActive && player.isPlaying
                      ? 'bg-violet-500 ring-2 ring-violet-300 dark:ring-violet-400/70'
                      : 'bg-violet-600 hover:bg-violet-500'
                  }`}
                >
                  {isFavoritesQueueActive && player.isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <PlayingBars tone="white" />
                      <span>{t.player.pause}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>{isFavoritesQueueActive ? 'Continuar todos' : 'Reproduzir todos'}</span>
                    </>
                  )}
                </button>
              </div>
              {validFavoriteIds.map((songId) => {
                const s = getSongById(songId);
                if (!s) return null;
                const isCurrentSong = player.currentSongId === s.id;
                return (
                  <div
                    key={s.id}
                    className={`p-3.5 sm:p-4 flex items-center justify-between gap-3 min-w-0 transition-colors ${
                      isCurrentSong ? 'bg-violet-500/10' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <SafeArtwork
                        src={s.coverImage}
                        alt={s.title}
                        accentColor={s.coverAccent}
                        className="w-11 h-11 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          {isCurrentSong && <PlayingBars active={player.isPlaying} />}
                          <button
                            type="button"
                            onClick={() => navigate({ page: 'song', songId: s.id })}
                            className={`flex-1 min-w-0 font-display font-semibold text-sm text-left break-words line-clamp-2 leading-snug cursor-pointer ${
                              isCurrentSong
                                ? 'text-violet-600 dark:text-violet-300'
                                : 'text-zinc-900 dark:text-white hover:text-violet-500'
                            }`}
                          >
                            {s.title}
                          </button>
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                          {s.artistName} · <span className="font-mono-chord">{s.originalKey}</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleFavorite(s.id)}
                        className="p-2 text-rose-500 cursor-pointer"
                      >
                        <Heart className="w-4 h-4 fill-rose-500" />
                      </button>
                      <TrackPlayButton
                        isCurrent={isCurrentSong}
                        isPlaying={player.isPlaying}
                        onPlay={() =>
                          playSong(s.id, {
                            queueIds: validFavoriteIds,
                            queueLabel: t.library.tabs.favorites,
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
            </>
          )}
        </section>
      )}

      {/* TAB 3: History */}
      {tab === 'history' && (
        <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] divide-y divide-zinc-100 dark:divide-white/5">
          {history.length === 0 ? (
            <div className="p-8 text-center text-sm text-zinc-500">{t.library.emptyHistory}</div>
          ) : (
            history.map((entry) => {
              const s = getSongById(entry.songId);
              if (!s) return null;
              const isCurrentSong = player.currentSongId === s.id;
              const pct = Math.min(
                100,
                Math.round((entry.progressSec / (entry.durationSec || s.durationSec)) * 100)
              );
              return (
                <div
                  key={entry.songId}
                  className={`p-3.5 sm:p-4 flex items-center justify-between gap-3 sm:gap-4 min-w-0 transition-colors ${
                    isCurrentSong ? 'bg-violet-500/10' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {isCurrentSong ? (
                      <PlayingBars active={player.isPlaying} />
                    ) : (
                      <Clock className="w-4 h-4 text-zinc-400 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'song', songId: s.id })}
                        className={`w-full font-display font-semibold text-sm text-left break-words line-clamp-2 leading-snug cursor-pointer ${
                          isCurrentSong
                            ? 'text-violet-600 dark:text-violet-300'
                            : 'text-zinc-900 dark:text-white hover:text-violet-500'
                        }`}
                      >
                        {s.title}
                      </button>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                        {s.artistName} · {entry.formatLabel} · {entry.lastPlayedAt} ·{' '}
                        <span className="font-mono-chord">
                          {formatDuration(entry.progressSec)} / {formatDuration(entry.durationSec)}
                        </span>{' '}
                        ({pct}%)
                      </p>
                    </div>
                  </div>
                  <TrackPlayButton
                    isCurrent={isCurrentSong}
                    isPlaying={player.isPlaying}
                    onPlay={() => playSong(s.id)}
                    onTogglePause={togglePlayPause}
                    playTitle={t.common.play}
                    pauseTitle={t.player.pause}
                  />
                </div>
              );
            })
          )}
        </section>
      )}
    </div>
  );
};
