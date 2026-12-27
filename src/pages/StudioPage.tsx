import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Disc3,
  GripVertical,
  Link2,
  LogOut,
  MessageSquare,
  Music,
  Pause,
  Pencil,
  Play,
  Plus,
  Printer,
  Send,
  Settings,
  SkipBack,
  SkipForward,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { InstrumentType, StudioRole } from '../types/studio';
import { SafeArtwork } from '../components/Artwork';
import { CoverPicker } from '../components/CoverPicker';
import { formatDuration } from '../components/IntegratedPlayer';
import { PlayingBars, TrackPlayButton } from '../components/PlayingIndicator';

const ALL_INSTRUMENTS: InstrumentType[] = [
  'voz',
  'violao',
  'guitarra',
  'teclado',
  'baixo',
  'violino',
  'cavaquinho',
];

export const StudioPage: React.FC<{
  initialTab?: 'sessions' | 'playlists' | 'chat' | 'members' | 'settings';
}> = ({ initialTab = 'sessions' }) => {
  const {
    t,
    user,
    studios,
    studio,
    activeStudioRole,
    studioPlaylists,
    visibleSongs,
    getSongById,
    navigate,
    player,
    playSong,
    playPlaylist,
    togglePlayPause,
    nextTrack,
    prevTrack,
    selectStudio,
    createStudio,
    deleteStudio,
    leaveStudio,
    createSession,
    deleteSession,
    addSongToSession,
    removeSongFromSession,
    moveSongInSession,
    addStudioNote,
    deleteStudioNote,
    sendChatMessage,
    deleteChatMessage,
    clearStudioChat,
    chatNotifications,
    markChatNotificationsRead,
    sendStudioInvite,
    addMemberDirect,
    removeStudioMember,
    acceptInviteDemo,
    resendInvite,
    cancelInvite,
    getInviteShareUrl,
    updateMemberRole,
    updateStudioSettings,
    createPlaylist,
    updatePlaylist,
    deletePlaylist,
    addSongToPlaylist,
    removeSongFromPlaylist,
    moveSongInPlaylist,
    reorderPlaylistSongs,
    showToast,
  } = useStudio();

  const [tab, setTab] = useState<'sessions' | 'playlists' | 'chat' | 'members' | 'settings'>(
    initialTab
  );
  const [activeSessionId, setActiveSessionId] = useState('');
  const [newSessionOpen, setNewSessionOpen] = useState(false);
  const [newSessName, setNewSessName] = useState('');
  const [newSessDate, setNewSessDate] = useState('');

  const [addSongPick, setAddSongPick] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [confirmClearChat, setConfirmClearChat] = useState(false);

  // Create Studio modal/form
  const [createStudioModalOpen, setCreateStudioModalOpen] = useState(false);
  const [newStudioName, setNewStudioName] = useState('');
  const [newStudioDesc, setNewStudioDesc] = useState('');
  const [newStudioCover, setNewStudioCover] = useState('');

  // Invite modal & direct member add
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<StudioRole>('editor');
  const [lastInviteShareUrl, setLastInviteShareUrl] = useState<string | null>(null);
  const [directAddOpen, setDirectAddOpen] = useState(false);
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberInst, setMemberInst] = useState<InstrumentType>('violao');
  const [memberRole, setMemberRole] = useState<StudioRole>('editor');

  // Shared playlist creation, track adding, drag-reorder & cover editing
  const [newPlTitle, setNewPlTitle] = useState('');
  const [newPlCover, setNewPlCover] = useState('');
  const [editingPlId, setEditingPlId] = useState<string | null>(null);
  const [editPlTitle, setEditPlTitle] = useState('');
  const [editPlDesc, setEditPlDesc] = useState('');
  const [editPlCover, setEditPlCover] = useState('');
  const [addPlSongPick, setAddPlSongPick] = useState<Record<string, string>>({});
  const [dragTrack, setDragTrack] = useState<{ playlistId: string; fromIndex: number } | null>(null);
  const [printingPlaylistId, setPrintingPlaylistId] = useState<string | null>(null);

  // Studio settings form
  const [studioName, setStudioName] = useState(studio?.name || '');
  const [studioDesc, setStudioDesc] = useState(studio?.description || '');
  const [studioCover, setStudioCover] = useState(studio?.coverImage || '');
  const [confirmDeleteStudio, setConfirmDeleteStudio] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (tab === 'chat' && studio?.id) {
      markChatNotificationsRead(studio.id);
    }
  }, [tab, studio?.id, studio?.chat?.length, markChatNotificationsRead]);

  useEffect(() => {
    setStudioName(studio?.name || '');
    setStudioDesc(studio?.description || '');
    setStudioCover(studio?.coverImage || '');
    setActiveSessionId(studio?.sessions[0]?.id || '');
    setConfirmClearChat(false);
    setConfirmDeleteStudio(false);
  }, [studio?.id, studio?.name, studio?.description, studio?.coverImage]);

  // Empty State: User is NOT participating in any Studio (never show other groups' studios!)
  if (!studio) {
    return (
      <div className="max-w-2xl mx-auto rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-violet-600/15 text-violet-500 flex items-center justify-center">
            <Users className="w-7 h-7" />
          </div>
          <h1 className="font-display font-extrabold text-2xl text-zinc-900 dark:text-white">
            {t.studio.noStudiosTitle}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed max-w-lg mx-auto">
            {t.studio.noStudiosDesc}
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const created = createStudio(newStudioName, newStudioDesc, newStudioCover);
            if (created) {
              setNewStudioName('');
              setNewStudioDesc('');
              setNewStudioCover('');
            }
          }}
          className="space-y-4 pt-2 border-t border-zinc-100 dark:border-white/5"
        >
          <CoverPicker
            value={newStudioCover}
            onChange={setNewStudioCover}
            alt={newStudioName || 'Novo Studio'}
            initials={(newStudioName || 'ST').slice(0, 2).toUpperCase()}
            variant="artist"
            label="Capa do Studio (opcional)"
          />
          <div>
            <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              {t.studio.studioNameLabel}
            </label>
            <input
              type="text"
              required
              value={newStudioName}
              onChange={(e) => setNewStudioName(e.target.value)}
              placeholder="Ex: Minha Banda / Ensaio Acústico"
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm focus:outline-none focus:border-violet-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              {t.studio.studioDescLabel}
            </label>
            <textarea
              rows={2}
              value={newStudioDesc}
              onChange={(e) => setNewStudioDesc(e.target.value)}
              placeholder="Objetivo do grupo, repertório ou dia de ensaio..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm focus:outline-none focus:border-violet-500"
            />
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.studio.createStudioBtn}</span>
          </button>
        </form>
      </div>
    );
  }

  const activeSession =
    studio.sessions.find((s) => s.id === activeSessionId) || studio.sessions[0] || null;
  const primarySongId = activeSession?.songs[0]?.songId;
  const sessionNotes = activeSession
    ? studio.notes.filter((n) => n.sessionId === activeSession.id)
    : [];
  const effectiveMaxSessions = 50;
  const effectiveMaxMembers = 50;
  const atLimit = studio.sessions.length >= effectiveMaxSessions;
  const isOwner = Boolean(user && studio.ownerId === user.id);
  const effectiveRole = activeStudioRole || (isOwner ? 'admin' : 'viewer');
  const isAdmin = effectiveRole === 'admin';
  const canEdit = effectiveRole === 'admin' || effectiveRole === 'editor';
  const isViewer = !canEdit;
  const printingPlaylist = printingPlaylistId
    ? studioPlaylists.find((p) => p.id === printingPlaylistId) || null
    : null;

  return (
    <div className="space-y-6">
      {printingPlaylist && (
        <div className="print-only space-y-4 pb-10" style={{ background: '#ffffff', color: '#09090b' }}>
          <div className="border-b border-zinc-300 pb-3 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1.5">
                <img
                  src="/assets/aistudio/synora_simbolo_d2ceaddb.png"
                  alt="Synora"
                  className="w-7 h-7 rounded-md object-cover bg-[#0B0A12] shrink-0"
                />
                <span className="font-display font-extrabold text-sm tracking-wider text-black">
                  Synora
                </span>
                <span className="text-[10px] uppercase tracking-widest text-zinc-500">
                  · Repertório do Studio
                </span>
              </div>
              <h1 className="text-2xl font-bold text-black mt-1">
                {studio.name} — {printingPlaylist.title}
              </h1>
              {printingPlaylist.description && (
                <p className="text-sm text-zinc-700 mt-0.5">{printingPlaylist.description}</p>
              )}
            </div>
          </div>
          <ol className="space-y-2 text-sm text-black">
            {printingPlaylist.songIds.map((id, i) => {
              const s = getSongById(id);
              if (!s) return null;
              return (
                <li key={`${id}-${i}`} className="flex justify-between border-b border-zinc-200 pb-1.5">
                  <span>
                    <strong>{i + 1}.</strong> {s.title} — {s.artistName}
                  </span>
                  <span className="font-mono-chord">
                    Tom: {s.originalKey} · {s.bpm} BPM
                  </span>
                </li>
              );
            })}
          </ol>

          <div className="print-footer">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <img
                src="/assets/aistudio/synora_simbolo_d2ceaddb.png"
                alt="Synora"
                style={{ width: 16, height: 16, borderRadius: 4, background: '#0B0A12', objectFit: 'cover' }}
              />
              <strong style={{ color: '#09090b', letterSpacing: '0.04em' }}>Synora</strong>
            </div>
            <span>Criado por Lucas Santos</span>
          </div>
        </div>
      )}

      {/* Multi-Studio Switcher Strip when user participates in 2+ Studios */}
      {studios.length > 1 && (
        <section className="no-print rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-sm text-zinc-900 dark:text-white">
              Seus Studios ({studios.length})
            </h2>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              Escolha um Studio para ensaiar ou enviar mensagens no chat
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {studios.map((st) => {
              const isSelected = st.id === studio.id;
              const unreadForStudio = chatNotifications.some(
                (n) => !n.read && n.studioId === st.id
              );
              const memberCount = Math.max(st.members?.length || 0, st.memberUids?.length || 0);
              return (
                <div
                  key={st.id}
                  className={`flex items-center justify-between gap-2.5 rounded-xl border p-2.5 transition-colors ${
                    isSelected
                      ? 'border-violet-500 bg-violet-500/10'
                      : 'border-zinc-200 dark:border-[#2A2438] bg-zinc-50 dark:bg-[#100D18] hover:border-violet-500/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectStudio(st.id)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    {st.coverImage ? (
                      <SafeArtwork
                        src={st.coverImage}
                        alt={st.name}
                        initials={st.avatarInitials}
                        variant="artist"
                        className="w-10 h-10 rounded-xl shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center font-display font-bold text-sm shrink-0">
                        {st.avatarInitials}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white truncate">
                        {st.name}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {memberCount} {memberCount === 1 ? 'integrante' : 'integrantes'}
                      </div>
                    </div>
                  </button>

                  {memberCount > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        selectStudio(st.id);
                        markChatNotificationsRead(st.id);
                        setTab('chat');
                      }}
                      title={`Abrir chat de ${st.name}`}
                      className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#171323] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-violet-500 hover:text-violet-600 dark:hover:text-violet-300 transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-violet-500" />
                      <span>Chat</span>
                      {unreadForStudio && (
                        <span
                          aria-label="Mensagens não lidas"
                          className="w-2.5 h-2.5 rounded-full bg-violet-500 ring-2 ring-white dark:ring-[#171323] -top-1 -right-1 absolute"
                        />
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Studio Header */}
      <section className="no-print rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {studio.coverImage ? (
              <SafeArtwork
                src={studio.coverImage}
                alt={studio.name}
                initials={studio.avatarInitials}
                variant="artist"
                className="w-14 h-14 rounded-2xl shrink-0 border border-zinc-200 dark:border-white/10"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center font-display font-extrabold text-xl shrink-0">
                {studio.avatarInitials}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display font-extrabold text-2xl text-zinc-900 dark:text-white truncate">
                  {studio.name}
                </h1>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-lg bg-violet-600/15 text-violet-600 dark:text-violet-300 shrink-0">
                  {t.roles[effectiveRole]}
                </span>
                {studios.length > 1 && (
                  <select
                    value={studio.id}
                    onChange={(e) => selectStudio(e.target.value)}
                    aria-label="Selecionar Studio"
                    className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-xs font-semibold"
                  >
                    {studios.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                {studio.members.length}/{effectiveMaxMembers} músicos · {studio.sessions.length} sessões
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCreateStudioModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2A2438] text-xs sm:text-sm font-medium hover:border-violet-500 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-violet-500" />
              <span>{t.studio.createAnotherStudioBtn}</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setInviteOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{t.studio.invite}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setTab('settings')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-[#2A2438] text-sm font-medium hover:border-violet-500 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              <span>{t.studio.settingsBtn}</span>
            </button>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="mt-5 pt-4 border-t border-zinc-100 dark:border-white/5 flex flex-wrap gap-2">
          {(['sessions', 'playlists', 'chat', 'members', 'settings'] as const).map((k) => {
            const hasUnreadInTab =
              k === 'chat' &&
              chatNotifications.some((n) => !n.read && n.studioId === studio.id);
            return (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setTab(k);
                  if (k === 'chat') markChatNotificationsRead(studio.id);
                }}
                className={`relative px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  tab === k
                    ? 'bg-violet-600 text-white'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5'
                }`}
              >
                <span>{t.studio.tabs[k]}</span>
                {hasUnreadInTab && (
                  <span
                    aria-label="Mensagens não lidas"
                    className="w-2.5 h-2.5 rounded-full bg-violet-500 ring-2 ring-white dark:ring-[#14111E] absolute -top-0.5 -right-0.5"
                  />
                )}
              </button>
            );
          })}
        </div>
        {isViewer && (
          <div className="mt-4 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-white/5 px-3.5 py-2.5 text-xs text-zinc-600 dark:text-zinc-300">
            Modo Visualizador: você pode acompanhar ensaios, abrir cifras/partituras, ler anotações e ouvir playlists. Editores podem adicionar músicas e alterar informações do grupo, e somente o Administrador remove integrantes ou envia convites.
          </div>
        )}
      </section>

      {/* TAB 1: 3-Column Collaborative Sessions View */}
      {tab === 'sessions' && (
        <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Column 1: Minhas Sessões */}
          <section className="lg:col-span-4 rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                  {t.studio.mySessions}
                </h2>
                <p className="text-xs font-mono-chord text-zinc-500 dark:text-zinc-400">
                  {studio.sessions.length} ativas
                </p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  disabled={atLimit}
                  onClick={() => setNewSessionOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:bg-zinc-400 dark:disabled:bg-zinc-700 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.studio.newSession}</span>
                </button>
              )}
            </div>

            {atLimit && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 flex items-start gap-2.5 text-xs">
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <div className="font-semibold text-zinc-900 dark:text-white">
                    {t.studio.limitReachedTitle}
                  </div>
                  <div className="text-zinc-600 dark:text-zinc-300">
                    {t.studio.limitReachedDesc}
                  </div>
                </div>
              </div>
            )}

            {newSessionOpen && !atLimit && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const res = createSession(newSessName, newSessDate);
                  if (res.ok) {
                    setNewSessName('');
                    setNewSessDate('');
                    setNewSessionOpen(false);
                  }
                }}
                className="p-3 rounded-xl border border-violet-500/40 bg-violet-500/5 space-y-2.5"
              >
                <input
                  type="text"
                  required
                  value={newSessName}
                  onChange={(e) => setNewSessName(e.target.value)}
                  placeholder="Nome (ex: Vigília Sexta)"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#0E0C15] text-xs"
                />
                <input
                  type="text"
                  value={newSessDate}
                  onChange={(e) => setNewSessDate(e.target.value)}
                  placeholder="Data/horário (ex: Sexta · 21h)"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#0E0C15] text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setNewSessionOpen(false)}
                    className="px-2.5 py-1 text-xs text-zinc-500 cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t.common.save}
                  </button>
                </div>
              </form>
            )}

            {/* Sessions List (can be 0 sessions) */}
            {studio.sessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-300 dark:border-[#2E2740] p-5 text-center space-y-2">
                <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  {t.studio.noSessionsTitle}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {t.studio.noSessionsDesc}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {studio.sessions.map((sess) => {
                  const isSelected = activeSession?.id === sess.id;
                  return (
                    <div
                      key={sess.id}
                      className={`rounded-xl border p-3.5 transition-colors ${
                        isSelected
                          ? 'border-violet-500 bg-violet-500/5'
                          : 'border-zinc-200 dark:border-[#262038] bg-zinc-50 dark:bg-[#191525]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveSessionId(sess.id)}
                          className="text-left flex-1 cursor-pointer"
                        >
                          <div className="font-display font-bold text-sm text-zinc-900 dark:text-white">
                            {sess.name}
                          </div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400">
                            {sess.dateLabel} · {sess.songs.length} {t.common.songsCount}
                          </div>
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => deleteSession(sess.id)}
                            className="p-1 text-zinc-400 hover:text-rose-500 cursor-pointer"
                            title={t.studio.deleteSession}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {isSelected && (
                        <div className="mt-3 pt-3 border-t border-zinc-200/70 dark:border-white/10 space-y-2">
                          {sess.songs.map((item, sIdx) => {
                            const s = getSongById(item.songId);
                            if (!s) return null;
                            const isCurrentSong = player.currentSongId === s.id;
                            return (
                              <div
                                key={item.songId}
                                className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs py-1.5 px-1.5 -mx-1.5 rounded-lg min-w-0 transition-colors ${
                                  isCurrentSong ? 'bg-violet-500/10' : ''
                                }`}
                              >
                                <div className="flex items-center gap-2 flex-1 min-w-[140px]">
                                  <span className="w-4 flex items-center justify-center font-mono-chord text-zinc-400 shrink-0">
                                    {isCurrentSong ? (
                                      <PlayingBars active={player.isPlaying} />
                                    ) : (
                                      sIdx + 1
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
                                </div>
                                <div className="flex items-center gap-1 shrink-0 ml-auto">
                                  <span className="font-mono-chord text-violet-600 dark:text-violet-400 mr-1">
                                    {item.targetKey || s.originalKey}
                                  </span>
                                  {canEdit && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => moveSongInSession(sess.id, sIdx, -1)}
                                        disabled={sIdx === 0}
                                        className="p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                                        title={t.library.moveUp}
                                      >
                                        <ArrowUp className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => moveSongInSession(sess.id, sIdx, 1)}
                                        disabled={sIdx === sess.songs.length - 1}
                                        className="p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                                        title={t.library.moveDown}
                                      >
                                        <ArrowDown className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                  <TrackPlayButton
                                    size="xs"
                                    variant="soft"
                                    isCurrent={isCurrentSong}
                                    isPlaying={player.isPlaying}
                                    onPlay={() =>
                                      playSong(s.id, {
                                        queueIds: sess.songs.map((x) => x.songId),
                                        queueLabel: sess.name,
                                      })
                                    }
                                    onTogglePause={togglePlayPause}
                                    playTitle={t.common.play}
                                    pauseTitle={t.player.pause}
                                  />
                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={() => removeSongFromSession(sess.id, s.id)}
                                      className="p-1 text-zinc-400 hover:text-rose-500 cursor-pointer"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}

                          {/* Quick Add Song to Session */}
                          {canEdit && (
                            <div className="flex gap-1.5 pt-2">
                              <select
                                value={addSongPick}
                                onChange={(e) => setAddSongPick(e.target.value)}
                                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#0E0C15] text-xs"
                              >
                                <option value="">{t.studio.addSongToSession}...</option>
                                {visibleSongs.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.title} ({s.originalKey})
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => {
                                  if (addSongPick) {
                                    addSongToSession(sess.id, addSongPick);
                                    setAddSongPick('');
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-semibold cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Column 2: Per-Instrument Collaborative View */}
          <section className="lg:col-span-4 rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 space-y-4">
            <div>
              <h2 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                {t.studio.collaborativeHeadline}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                {t.studio.collaborativeDesc}
              </p>
            </div>

            {primarySongId ? (
              <div className="p-3.5 rounded-xl border border-violet-500/30 bg-violet-500/5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs text-violet-500 font-semibold uppercase tracking-wider">
                    {activeSession?.name}
                  </div>
                  <div className="font-display font-bold text-sm text-zinc-900 dark:text-white truncate">
                    {getSongById(primarySongId)?.title}
                  </div>
                </div>
                <span className="font-mono-chord text-xs font-bold text-violet-600 dark:text-violet-400 shrink-0">
                  {t.studio.sessionKey}:{' '}
                  {activeSession?.songs[0]?.targetKey || getSongById(primarySongId)?.originalKey}
                </span>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl border border-dashed border-zinc-300 dark:border-[#2E2740] text-xs text-zinc-500 dark:text-zinc-400">
                {activeSession
                  ? 'Adicione uma música na sessão selecionada para abrir a cifra por instrumento.'
                  : 'Crie uma sessão ou clique em um integrante para praticar com o instrumento dele.'}
              </div>
            )}

            <div className="space-y-2.5">
              {studio.members.map((member) => {
                const targetSongId = primarySongId || member.viewingSongId || visibleSongs[0]?.id;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => {
                      if (targetSongId) {
                        navigate({
                          page: 'song',
                          songId: targetSongId,
                          instrument: member.instrument,
                        });
                      }
                    }}
                    className="w-full p-3 rounded-xl border border-zinc-200 dark:border-[#262038] bg-zinc-50 dark:bg-[#191525] hover:border-violet-500 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <SafeArtwork
                        src={member.avatarImage}
                        alt={member.name}
                        initials={member.initials}
                        shape="circle"
                        variant="artist"
                        className="w-9 h-9 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                          {member.name} · {t.instruments[member.instrument]}
                        </div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400">
                          {member.online ? 'Ativo no ensaio' : 'Visualização offline'} ·{' '}
                          {t.roles[member.role]}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-violet-600 dark:text-violet-400 shrink-0">
                      {t.studio.openForMember}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Column 3: Shared Notes */}
          <section className="lg:col-span-4 rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 space-y-4">
            <h2 className="font-display font-bold text-base text-zinc-900 dark:text-white">
              {t.studio.sharedNotes}
            </h2>

            {activeSession ? (
              canEdit ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!noteInput.trim()) return;
                    addStudioNote(activeSession.id, noteInput, primarySongId);
                    setNoteInput('');
                  }}
                  className="space-y-2"
                >
                  <textarea
                    rows={2}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder={t.studio.addNotePlaceholder}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-xs sm:text-sm focus:outline-none focus:border-violet-500"
                  />
                  <button
                    type="submit"
                    className="w-full py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t.studio.sendNote}
                  </button>
                </form>
              ) : null
            ) : (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {canEdit
                  ? 'Crie uma sessão para registrar anotações vinculadas ao ensaio.'
                  : 'Nenhuma sessão selecionada para exibir anotações.'}
              </p>
            )}

            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {sessionNotes.map((note) => (
                <div
                  key={note.id}
                  className="p-3 rounded-xl border border-zinc-200/80 dark:border-[#262038] bg-zinc-50 dark:bg-[#191525]"
                >
                  <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 mb-1 gap-2">
                    <span className="font-semibold text-zinc-900 dark:text-white truncate">
                      {note.authorName} · {t.instruments[note.instrument]}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span>{note.createdAt}</span>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => deleteStudioNote(note.id)}
                          className="p-0.5 text-zinc-400 hover:text-rose-500 cursor-pointer"
                          title={t.common.delete}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-200">
                    {note.content}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Shared Studio Playlists */}
      {tab === 'playlists' && (
        <section className="no-print space-y-4">
          <div className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <p className="text-sm text-zinc-600 dark:text-zinc-300">{t.studio.sharedPlaylistsDesc}</p>
              {canEdit && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newPlTitle.trim()) return;
                    createPlaylist(
                      newPlTitle,
                      `Playlist compartilhada de ${studio.name}`,
                      visibleSongs[0]?.id ? [visibleSongs[0].id] : [],
                      studio.id,
                      newPlCover
                    );
                    setNewPlTitle('');
                    setNewPlCover('');
                  }}
                  className="flex flex-wrap items-center gap-3"
                >
                  <CoverPicker
                    value={newPlCover}
                    onChange={setNewPlCover}
                    alt={newPlTitle || 'Nova Playlist'}
                    variant="playlist"
                    compact
                  />
                  <input
                    type="text"
                    value={newPlTitle}
                    onChange={(e) => setNewPlTitle(e.target.value)}
                    placeholder={t.studio.createSharedPlaylist}
                    className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-semibold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>
              )}
            </div>
          </div>

          {studioPlaylists.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-[#2E2740] bg-white dark:bg-[#14111E] p-8 text-center text-sm text-zinc-500">
              Nenhuma playlist criada neste Studio ainda.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {studioPlaylists.map((pl) => {
                const isEditingPl = editingPlId === pl.id;
                const isPlaylistQueueActive =
                  Boolean(player.currentSongId) &&
                  player.queueLabel === pl.title &&
                  pl.songIds.includes(player.currentSongId!);

                return (
                  <div
                    key={pl.id}
                    className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 space-y-4 min-w-0"
                  >
                    {/* Header + Playback Controls */}
                    <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <SafeArtwork
                          src={isEditingPl ? editPlCover || undefined : pl.coverImage}
                          alt={pl.title}
                          accentColor={pl.accentColor}
                          variant="playlist"
                          className="w-14 h-14 sm:w-16 sm:h-16 shrink-0"
                        />
                        {isEditingPl ? (
                          <div className="space-y-2 flex-1 min-w-0">
                            <input
                              type="text"
                              value={editPlTitle}
                              onChange={(e) => setEditPlTitle(e.target.value)}
                              className="w-full px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm font-semibold"
                            />
                            <input
                              type="text"
                              value={editPlDesc}
                              onChange={(e) => setEditPlDesc(e.target.value)}
                              placeholder="Descrição da playlist..."
                              className="w-full px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-xs"
                            />
                            <CoverPicker
                              value={editPlCover}
                              onChange={setEditPlCover}
                              alt={editPlTitle || pl.title}
                              accentColor={pl.accentColor}
                              variant="playlist"
                              compact
                            />
                          </div>
                        ) : (
                          <div className="min-w-0 flex-1">
                            <h3 className="font-display font-bold text-base sm:text-lg text-zinc-900 dark:text-white truncate">
                              {pl.title}
                            </h3>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 break-words">
                              {pl.songIds.length} {t.common.songsCount}
                              {pl.description ? ` · ${pl.description}` : ''}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isEditingPl && (
                          <button
                            type="button"
                            onClick={() => {
                              setPrintingPlaylistId(pl.id);
                              window.setTimeout(() => window.print(), 80);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-[#2E2740] text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:border-violet-500 cursor-pointer"
                            title="Exportar setlist do Estúdio em PDF"
                          >
                            <Printer className="w-3.5 h-3.5 text-violet-500" />
                            <span className="hidden sm:inline">PDF</span>
                          </button>
                        )}
                        {isEditingPl ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                updatePlaylist(pl.id, {
                                  title: editPlTitle,
                                  description: editPlDesc,
                                  coverImage: editPlCover,
                                });
                                setEditingPlId(null);
                              }}
                              className="p-2 rounded-lg bg-emerald-600 text-white cursor-pointer"
                              title={t.common.save}
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPlId(null)}
                              className="p-2 rounded-lg border border-zinc-200 dark:border-[#2E2740] text-zinc-500 cursor-pointer"
                              title={t.common.cancel}
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <>
                            {canEdit && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPlId(pl.id);
                                    setEditPlTitle(pl.title);
                                    setEditPlDesc(pl.description || '');
                                    setEditPlCover(pl.coverImage || '');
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
                          </>
                        )}
                      </div>
                    </div>

                    {/* Inline Group Playlist Playback Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200/80 dark:border-[#262038] bg-zinc-50 dark:bg-[#191525] px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (isPlaylistQueueActive) prevTrack();
                            else playPlaylist(pl.id);
                          }}
                          disabled={pl.songIds.length === 0}
                          className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                          title={t.player.previous}
                        >
                          <SkipBack className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (isPlaylistQueueActive) togglePlayPause();
                            else playPlaylist(pl.id);
                          }}
                          disabled={pl.songIds.length === 0}
                          aria-pressed={isPlaylistQueueActive}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-xs font-semibold disabled:opacity-40 transition-all cursor-pointer ${
                            isPlaylistQueueActive && player.isPlaying
                              ? 'bg-violet-500 ring-2 ring-violet-300 dark:ring-violet-400/70'
                              : 'bg-violet-600 hover:bg-violet-500'
                          }`}
                        >
                          {isPlaylistQueueActive && player.isPlaying ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              <PlayingBars tone="white" />
                              <span>{t.player.pause}</span>
                            </>
                          ) : (
                            <>
                              <Disc3 className="w-3.5 h-3.5" />
                              <span>{t.library.playQueue}</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (isPlaylistQueueActive) nextTrack();
                            else playPlaylist(pl.id);
                          }}
                          disabled={pl.songIds.length === 0}
                          className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                          title={t.player.next}
                        >
                          <SkipForward className="w-4 h-4" />
                        </button>
                      </div>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {canEdit ? 'Arraste ou use as setas para ordenar' : 'Ordem de reprodução'}
                      </span>
                    </div>

                    {/* Ordered Track List (Desktop & Mobile with Reordering + Playback) */}
                    {pl.songIds.length === 0 ? (
                      <div className="py-4 text-center text-xs text-zinc-500 dark:text-zinc-400 border-t border-zinc-100 dark:border-white/5">
                        Nenhuma música adicionada a esta playlist do grupo.
                      </div>
                    ) : (
                      <div className="divide-y divide-zinc-100 dark:divide-white/5 border-t border-zinc-100 dark:border-white/5 pt-2">
                        {pl.songIds.map((songId, idx) => {
                          const s = getSongById(songId);
                          if (!s) return null;
                          const isCurrentSong = player.currentSongId === s.id;

                          return (
                            <div
                              key={`${pl.id}-${songId}-${idx}`}
                              draggable={canEdit}
                              onDragStart={() =>
                                setDragTrack({ playlistId: pl.id, fromIndex: idx })
                              }
                              onDragOver={(e) => {
                                if (canEdit && dragTrack?.playlistId === pl.id) {
                                  e.preventDefault();
                                }
                              }}
                              onDrop={() => {
                                if (
                                  canEdit &&
                                  dragTrack &&
                                  dragTrack.playlistId === pl.id
                                ) {
                                  reorderPlaylistSongs(pl.id, dragTrack.fromIndex, idx);
                                }
                                setDragTrack(null);
                              }}
                              onDragEnd={() => setDragTrack(null)}
                              className={`py-2.5 px-1.5 rounded-lg flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs transition-colors ${
                                isCurrentSong
                                  ? 'bg-violet-500/10'
                                  : 'hover:bg-zinc-50 dark:hover:bg-white/[0.03]'
                              }`}
                            >
                              <div className="flex items-center gap-2 flex-1 min-w-[160px]">
                                {canEdit && (
                                  <GripVertical
                                    className="w-3.5 h-3.5 text-zinc-400 shrink-0 cursor-grab"
                                    aria-hidden="true"
                                  />
                                )}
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
                                {canEdit && (
                                  <>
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
                                  </>
                                )}
                                <TrackPlayButton
                                  size="sm"
                                  variant="soft"
                                  isCurrent={isCurrentSong}
                                  isPlaying={player.isPlaying}
                                  onPlay={() =>
                                    playSong(s.id, {
                                      queueIds: pl.songIds,
                                      queueLabel: pl.title,
                                    })
                                  }
                                  onTogglePause={togglePlayPause}
                                  playTitle={t.common.play}
                                  pauseTitle={t.player.pause}
                                />
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => removeSongFromPlaylist(pl.id, s.id)}
                                    className="p-1.5 rounded text-zinc-400 hover:text-rose-500 cursor-pointer"
                                    title={t.library.removeTrack}
                                    aria-label={t.library.removeTrack}
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Add track to group playlist directly */}
                    {canEdit && (
                      <div className="flex gap-2 pt-1">
                        <select
                          value={addPlSongPick[pl.id] || ''}
                          onChange={(e) =>
                            setAddPlSongPick((prev) => ({ ...prev, [pl.id]: e.target.value }))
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
                            const picked = addPlSongPick[pl.id];
                            if (picked) {
                              addSongToPlaylist(pl.id, picked);
                              setAddPlSongPick((prev) => ({ ...prev, [pl.id]: '' }));
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: Full Band Chat (supports deleting individual messages & clearing entire conversation) */}
      {tab === 'chat' && (
        <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-zinc-900 dark:text-white">
              <MessageSquare className="w-4 h-4 text-violet-500" />
              <span>
                {t.studio.tabs.chat} · {studio.name}
              </span>
            </div>

            {isAdmin && studio.chat.length > 0 && (
              <div className="flex items-center gap-2">
                {confirmClearChat ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        clearStudioChat();
                        setConfirmClearChat(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.studio.confirmClearChat}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearChat(false)}
                      className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-[#2E2740] text-xs cursor-pointer"
                    >
                      {t.common.cancel}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearChat(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-[#2E2740] text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:border-rose-500 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.studio.clearChatBtn}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {studio.chat.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 dark:border-[#2E2740] p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              {t.studio.emptyChat}
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {studio.chat.map((msg) => (
                <div
                  key={msg.id}
                  className="p-3.5 rounded-xl border border-zinc-200/80 dark:border-[#262038] bg-zinc-50 dark:bg-[#191525] group"
                >
                  <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 mb-1 gap-2">
                    <span className="font-semibold text-zinc-900 dark:text-white">
                      {msg.senderName} · {t.instruments[msg.senderInstrument]}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-chord">{msg.timestamp}</span>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => deleteChatMessage(msg.id)}
                          className="p-1 text-zinc-400 hover:text-rose-500 cursor-pointer"
                          title={t.studio.deleteMessage}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-zinc-700 dark:text-zinc-200">{msg.text}</p>
                </div>
              ))}
            </div>
          )}

          {canEdit ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatInput.trim()) return;
                sendChatMessage(chatInput);
                setChatInput('');
              }}
              className="flex gap-2 pt-2 border-t border-zinc-100 dark:border-white/5"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={t.studio.chatPlaceholder}
                className="flex-1 px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm focus:outline-none focus:border-violet-500"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{t.studio.sendMessage}</span>
              </button>
            </form>
          ) : (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 pt-2 border-t border-zinc-100 dark:border-white/5">
              Visualizadores têm acesso somente leitura ao chat do Studio.
            </p>
          )}
        </section>
      )}

      {/* TAB 4: Members (Add + Remove) & Pending Invites */}
      {tab === 'members' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-violet-500" />
                <h2 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                  {t.studio.activeMembers}
                </h2>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setDirectAddOpen((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.studio.addMemberBtn}</span>
                </button>
              )}
            </div>

            {isAdmin && directAddOpen && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addMemberDirect(memberName, memberEmail, memberInst, memberRole);
                  setMemberName('');
                  setMemberEmail('');
                  setDirectAddOpen(false);
                }}
                className="p-3.5 rounded-xl border border-violet-500/40 bg-violet-500/5 space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder={t.studio.memberNameLabel}
                    className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#0E0C15] text-xs"
                  />
                  <input
                    type="email"
                    value={memberEmail}
                    onChange={(e) => setMemberEmail(e.target.value)}
                    placeholder="email@banda.com (opcional)"
                    className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#0E0C15] text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={memberInst}
                    onChange={(e) => setMemberInst(e.target.value as InstrumentType)}
                    className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#0E0C15] text-xs"
                  >
                    {ALL_INSTRUMENTS.map((inst) => (
                      <option key={inst} value={inst}>
                        {t.instruments[inst]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value as StudioRole)}
                    className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#0E0C15] text-xs"
                  >
                    <option value="admin">{t.roles.admin}</option>
                    <option value="editor">{t.roles.editor}</option>
                    <option value="viewer">{t.roles.viewer}</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDirectAddOpen(false)}
                    className="px-2.5 py-1 text-xs text-zinc-500 cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t.common.save}
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-zinc-100 dark:divide-white/5">
              {studio.members.map((m) => {
                const isStudioOwner =
                  m.uid === studio.ownerId || (user && m.id === `mem-${user.id}` && studio.ownerId === user.id);
                const isSelf = Boolean(
                  user && (m.uid === user.id || m.id === `mem-${user.id}` || m.id === user.id)
                );
                return (
                  <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <SafeArtwork
                        src={m.avatarImage}
                        alt={m.name}
                        initials={m.initials}
                        shape="circle"
                        variant="artist"
                        className="w-10 h-10 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-zinc-900 dark:text-white truncate flex items-center gap-2">
                          <span className="truncate">
                            {m.name} · {t.instruments[m.instrument]}
                          </span>
                          {isStudioOwner && (
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-violet-600/15 text-violet-600 dark:text-violet-300 shrink-0">
                              {t.studio.ownerBadge}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                          {m.email}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isAdmin && !isStudioOwner ? (
                        <select
                          value={m.role}
                          onChange={(e) => updateMemberRole(m.id, e.target.value as StudioRole)}
                          className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-xs"
                        >
                          <option value="admin">{t.roles.admin}</option>
                          <option value="editor">{t.roles.editor}</option>
                          <option value="viewer">{t.roles.viewer}</option>
                        </select>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-xs font-medium text-zinc-600 dark:text-zinc-300">
                          {t.roles[isStudioOwner ? 'admin' : m.role]}
                        </span>
                      )}

                      {isAdmin && !isStudioOwner && !isSelf && (
                        <button
                          type="button"
                          onClick={() => removeStudioMember(m.id)}
                          className="p-1.5 rounded-lg border border-zinc-200 dark:border-[#2E2740] text-zinc-400 hover:text-rose-500 hover:border-rose-500 transition-colors cursor-pointer"
                          title={t.studio.removeMember}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                {t.studio.pendingInvites}
              </h2>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setInviteOpen(true)}
                  className="text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                >
                  + {t.studio.invite}
                </button>
              )}
            </div>
            {studio.invites.length === 0 ? (
              <p className="text-sm text-zinc-500">Nenhum convite pendente.</p>
            ) : (
              <div className="space-y-3">
                {studio.invites.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-3.5 rounded-xl border border-zinc-200 dark:border-[#262038] bg-zinc-50 dark:bg-[#191525] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                        {inv.email}
                      </span>
                      <span className="text-xs text-amber-500 font-medium">
                        {t.roles[inv.role]}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                      <span>{inv.sentAt}</span>
                      {isAdmin && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const url = getInviteShareUrl(inv);
                              navigator.clipboard?.writeText(url).catch(() => {});
                              showToast('Link de convite copiado!');
                            }}
                            className="inline-flex items-center gap-1 text-sky-500 font-semibold hover:underline cursor-pointer"
                          >
                            <Link2 className="w-3 h-3" />
                            <span>Copiar link</span>
                          </button>
                          {user?.provider !== 'google' && (
                            <button
                              type="button"
                              onClick={() => acceptInviteDemo(inv.id)}
                              className="text-emerald-500 font-semibold hover:underline cursor-pointer"
                            >
                              {t.studio.acceptInviteDemo}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => resendInvite(inv.id)}
                            className="text-violet-500 hover:underline cursor-pointer"
                          >
                            {t.studio.resendInvite}
                          </button>
                          <button
                            type="button"
                            onClick={() => cancelInvite(inv.id)}
                            className="text-rose-500 hover:underline cursor-pointer"
                          >
                            {t.studio.cancelInvite}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 5: Studio Settings */}
      {tab === 'settings' && (
        <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-6 max-w-2xl space-y-6">
          <h2 className="font-display font-bold text-lg text-zinc-900 dark:text-white">
            {t.studio.tabs.settings}
          </h2>
          {canEdit ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateStudioSettings(studioName, studioDesc, studioCover);
              }}
              className="space-y-4"
            >
              <CoverPicker
                value={studioCover}
                onChange={setStudioCover}
                alt={studioName || studio.name}
                initials={studio.avatarInitials}
                variant="artist"
                label="Capa do Studio (opcional)"
              />
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  {t.studio.studioNameLabel}
                </label>
                <input
                  type="text"
                  value={studioName}
                  onChange={(e) => setStudioName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  {t.studio.studioDescLabel}
                </label>
                <textarea
                  rows={3}
                  value={studioDesc}
                  onChange={(e) => setStudioDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold cursor-pointer"
              >
                {t.studio.saveStudioSettings}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <SafeArtwork
                  src={studio.coverImage}
                  alt={studio.name}
                  initials={studio.avatarInitials}
                  variant="artist"
                  className="w-16 h-16 rounded-2xl shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-display font-bold text-base text-zinc-900 dark:text-white">
                    {studio.name}
                  </div>
                  <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-1">
                    {studio.description}
                  </p>
                </div>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Apenas Editores e Administradores podem alterar as informações do grupo.
              </p>
            </div>
          )}

          <div className="pt-5 border-t border-zinc-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
            {isOwner ? (
              confirmDeleteStudio ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => deleteStudio(studio.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Confirmar exclusão do Studio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteStudio(false)}
                    className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-xs cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteStudio(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 text-xs font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.studio.deleteStudioBtn}</span>
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={() => leaveStudio(studio.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 text-xs font-semibold cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.studio.leaveStudioBtn}</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Invite Modal */}
      {inviteOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#151220] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                {t.studio.inviteModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setInviteOpen(false);
                  setLastInviteShareUrl(null);
                }}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              O convidado receberá a notificação diretamente na caixa de mensagens (sino) ao entrar com esse e-mail e também poderá acessar pelo link compartilhável.
            </p>

            {lastInviteShareUrl ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                  Convite criado! Se preferir agilizar, copie o link abaixo e envie para o músico:
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={lastInviteShareUrl}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-xs font-mono-chord"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(lastInviteShareUrl).catch(() => {});
                      showToast('Link de convite copiado!');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar</span>
                  </button>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setLastInviteShareUrl(null)}
                    className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-xs font-semibold cursor-pointer"
                  >
                    Enviar outro convite
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInviteOpen(false);
                      setLastInviteShareUrl(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-semibold cursor-pointer"
                  >
                    Concluir
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const created = await sendStudioInvite(inviteEmail, inviteRole);
                  setInviteEmail('');
                  if (created?.shareUrl) {
                    setLastInviteShareUrl(created.shareUrl);
                  } else {
                    setInviteOpen(false);
                  }
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    {t.studio.emailLabel}
                  </label>
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="integrante@banda.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    {t.studio.roleLabel}
                  </label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as StudioRole)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                  >
                    <option value="admin">{t.roles.admin}</option>
                    <option value="editor">{t.roles.editor}</option>
                    <option value="viewer">{t.roles.viewer}</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setInviteOpen(false);
                      setLastInviteShareUrl(null);
                    }}
                    className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-sm cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Music className="w-4 h-4" />
                    {t.studio.sendInviteBtn}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Create Another Studio Modal */}
      {createStudioModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#151220] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                {t.studio.createStudioBtn}
              </h3>
              <button
                type="button"
                onClick={() => setCreateStudioModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const created = createStudio(newStudioName, newStudioDesc, newStudioCover);
                if (created) {
                  setNewStudioName('');
                  setNewStudioDesc('');
                  setNewStudioCover('');
                  setCreateStudioModalOpen(false);
                }
              }}
              className="space-y-4"
            >
              <CoverPicker
                value={newStudioCover}
                onChange={setNewStudioCover}
                alt={newStudioName || 'Novo Studio'}
                initials={(newStudioName || 'ST').slice(0, 2).toUpperCase()}
                variant="artist"
                label="Capa do Studio (opcional)"
              />
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  {t.studio.studioNameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={newStudioName}
                  onChange={(e) => setNewStudioName(e.target.value)}
                  placeholder="Ex: Projeto Acústico"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  {t.studio.studioDescLabel}
                </label>
                <textarea
                  rows={2}
                  value={newStudioDesc}
                  onChange={(e) => setNewStudioDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCreateStudioModalOpen(false);
                    setNewStudioCover('');
                  }}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-sm cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {t.studio.createStudioBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
