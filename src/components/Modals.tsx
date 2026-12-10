import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Crown,
  Flag,
  ListPlus,
  Lock,
  LogIn,
  MessageCircle,
  Music,
  Plus,
  Send,
  Users,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { InstrumentType, ModerationReport } from '../types/studio';
import { SafeArtwork } from './Artwork';
import { PLAN_COMPARISON_ROWS } from '../utils/plans';

const ALL_INSTRUMENTS: InstrumentType[] = [
  'voz',
  'violao',
  'guitarra',
  'teclado',
  'baixo',
  'violino',
  'cavaquinho',
];

export const StudioModals: React.FC = () => {
  const {
    t,
    toastMessage,
    authModalOpen,
    setAuthModalOpen,
    authError,
    signInWithGoogle,
    signInWithGoogleRedirect,
    signInCustom,
    playlistModalSongId,
    setPlaylistModalSongId,
    personalPlaylists,
    studioPlaylists,
    addSongToPlaylist,
    createPlaylist,
    studioModalSongId,
    setStudioModalSongId,
    studio,
    studios,
    activeStudioRole,
    getUserRoleInStudio,
    selectStudio,
    createSession,
    addSongToSession,
    navigate,
    reportModalSongId,
    setReportModalSongId,
    unavailableSong,
    setUnavailableSong,
    submitReport,
    getSongById,
    user,
    authReady,
    pendingLinkInvite,
    pendingInviteToken,
    dismissPendingLinkInvite,
    acceptIncomingInvite,
    declineIncomingInvite,
    isPro,
    upgradeModalOpen,
    upgradeModalReason,
    closeUpgradeModal,
    requestMissingSong,
    chatToast,
    dismissChatToast,
    markChatNotificationsRead,
  } = useStudio();

  // Auth custom form
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authInst, setAuthInst] = useState<InstrumentType>('violao');

  // Quick create playlist
  const [newPlTitle, setNewPlTitle] = useState('');

  // Studio session target
  const [selectedSessionId, setSelectedSessionId] = useState(studio?.sessions[0]?.id || '');
  const [quickSessionName, setQuickSessionName] = useState('');
  const [targetKey, setTargetKey] = useState('');

  // Report state
  const [reportReason, setReportReason] = useState<ModerationReport['reason']>('copyright');
  const [reportDetails, setReportDetails] = useState('');

  const allUserPlaylists = [
    ...personalPlaylists,
    ...studioPlaylists.filter((pl) => !pl.studioId || getUserRoleInStudio(pl.studioId) !== 'viewer'),
  ];

  return (
    <>
      {/* Global Toast */}
      {toastMessage && (
        <div className="no-print fixed top-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl border border-violet-500/40 bg-zinc-900 dark:bg-[#1E192E] text-white shadow-xl text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 text-violet-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 5-Second Lateral Studio Group Chat Toast */}
      {chatToast && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            selectStudio(chatToast.studioId);
            markChatNotificationsRead(chatToast.studioId);
            dismissChatToast();
            navigate({ page: 'studio', tab: 'chat' });
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              selectStudio(chatToast.studioId);
              markChatNotificationsRead(chatToast.studioId);
              dismissChatToast();
              navigate({ page: 'studio', tab: 'chat' });
            }
          }}
          className="no-print fixed top-20 right-4 sm:right-5 z-50 w-[min(21rem,calc(100vw-2rem))] text-left flex items-start gap-3 px-4 py-3 rounded-xl border border-violet-500/45 bg-white/95 dark:bg-[#1A1629]/95 backdrop-blur-md shadow-2xl hover:border-violet-500 transition-all cursor-pointer"
        >
          <div className="w-8 h-8 rounded-lg bg-violet-600/15 text-violet-600 dark:text-violet-300 flex items-center justify-center shrink-0 mt-0.5">
            <MessageCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                {chatToast.senderName} · {chatToast.studioName}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10px] font-mono-chord text-zinc-400">
                  {chatToast.timestamp}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    dismissChatToast();
                  }}
                  className="p-1 -mr-1 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label={t.modals.close}
                  title={t.modals.close}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5 line-clamp-2 break-words">
              {chatToast.text}
            </p>
          </div>
        </div>
      )}

      {/* Auth Modal (Real Google Sign-In / Custom / Visitor) */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#151220] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl overflow-hidden shrink-0 bg-[#0B0A12]">
                  <img
                    src="/assets/aistudio/synora_simbolo_d2ceaddb.png"
                    alt="Synora"
                    className="w-full h-full object-cover scale-[1.12]"
                  />
                </div>
                <h3 className="font-display font-bold text-lg text-zinc-900 dark:text-white">
                  {t.auth.modalTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-zinc-600 dark:text-zinc-300 mb-4">{t.auth.modalDesc}</p>

            {authError && (
              <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              <span className="w-5 h-5 rounded-full bg-white text-violet-700 font-bold text-xs flex items-center justify-center">
                G
              </span>
              {t.nav.signIn}
            </button>

            {typeof window !== 'undefined' && window.self === window.top && (
              <button
                type="button"
                onClick={() => void signInWithGoogleRedirect()}
                className="mt-2 w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:border-violet-500 transition-colors cursor-pointer"
              >
                Popup bloqueado? Entrar com Google por redirecionamento
              </button>
            )}

            <div className="my-5 flex items-center gap-3 text-xs text-zinc-400">
              <span className="flex-1 h-px bg-zinc-200 dark:bg-white/10" />
              <span>{t.auth.customSignInTitle}</span>
              <span className="flex-1 h-px bg-zinc-200 dark:bg-white/10" />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                signInCustom(authName, authEmail, authInst);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  {t.auth.nameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Ex: Lucas Santos"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm focus:outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  {t.auth.emailLabel}
                </label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="musico@exemplo.com"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm focus:outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  {t.auth.instrumentLabel}
                </label>
                <select
                  value={authInst}
                  onChange={(e) => setAuthInst(e.target.value as InstrumentType)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm focus:outline-none focus:border-violet-500"
                >
                  {ALL_INSTRUMENTS.map((inst) => (
                    <option key={inst} value={inst}>
                      {t.instruments[inst]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 px-4 py-2.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-semibold text-sm hover:opacity-90 cursor-pointer"
                >
                  {t.auth.enterBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-sm text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
                >
                  {t.auth.stayVisitor}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Save Song to Playlist Modal */}
      {playlistModalSongId && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#151220] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ListPlus className="w-5 h-5 text-violet-500" />
                <h3 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                  {t.modals.addToPlaylistTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPlaylistModalSongId(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-3">
              {getSongById(playlistModalSongId)?.title} — {getSongById(playlistModalSongId)?.artistName}
            </p>

            <div className="space-y-2 max-h-56 overflow-y-auto mb-4">
              {allUserPlaylists.map((pl) => {
                const alreadyIn = pl.songIds.includes(playlistModalSongId);
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      addSongToPlaylist(pl.id, playlistModalSongId);
                      setPlaylistModalSongId(null);
                    }}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2A2438] hover:border-violet-500 text-left transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                        {pl.title}
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">
                        {pl.songIds.length} {t.common.songsCount}
                        {pl.studioId ? ' · Meu Studio' : ''}
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-violet-600 dark:text-violet-400">
                      {alreadyIn ? 'Na lista' : '+ Adicionar'}
                    </span>
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newPlTitle.trim()) return;
                createPlaylist(newPlTitle, '', [playlistModalSongId]);
                setNewPlTitle('');
                setPlaylistModalSongId(null);
              }}
              className="flex gap-2 pt-3 border-t border-zinc-200 dark:border-[#2A2438]"
            >
              <input
                type="text"
                value={newPlTitle}
                onChange={(e) => setNewPlTitle(e.target.value)}
                placeholder={t.modals.quickCreatePlaylist}
                className="flex-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm focus:outline-none focus:border-violet-500"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {t.library.createBtn}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add Song to Studio Session Modal */}
      {studioModalSongId && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#151220] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-violet-500" />
                <h3 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                  {t.modals.addToStudioTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setStudioModalSongId(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!studio ? (
              <div className="space-y-4">
                <p className="text-sm text-zinc-600 dark:text-zinc-300">
                  {t.studio.noStudiosTitle}. Crie o seu Studio para organizar sessões e repertórios com sua banda.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setStudioModalSongId(null)}
                    className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-sm cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStudioModalSongId(null);
                      navigate({ page: 'studio' });
                    }}
                    className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Users className="w-4 h-4" />
                    {t.studio.createStudioBtn}
                  </button>
                </div>
              </div>
            ) : activeStudioRole === 'viewer' ? (
              <div className="space-y-4">
                {studios.length > 1 && (
                  <div>
                    <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                      Selecionar Studio
                    </label>
                    <select
                      value={studio.id}
                      onChange={(e) => selectStudio(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                    >
                      {studios.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name} ({t.roles[getUserRoleInStudio(st.id) || 'viewer']})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  Você é <strong>Visualizador</strong> no Studio <strong>{studio.name}</strong> e possui acesso apenas de leitura. Apenas Editores e Administradores podem adicionar músicas às sessões.
                </p>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setStudioModalSongId(null)}
                    className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-sm cursor-pointer"
                  >
                    {t.modals.close}
                  </button>
                </div>
              </div>
            ) : studio.sessions.length === 0 ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const res = createSession(quickSessionName || 'Novo Ensaio', 'Agendado');
                  if (res.ok) {
                    setQuickSessionName('');
                    setStudioModalSongId(null);
                    navigate({ page: 'studio', tab: 'sessions' });
                  }
                }}
                className="space-y-4"
              >
                <p className="text-sm text-zinc-600 dark:text-zinc-300">
                  O Studio <strong>{studio.name}</strong> ainda está com 0 sessões. Crie uma sessão agora para organizar o ensaio:
                </p>
                <input
                  type="text"
                  required
                  value={quickSessionName}
                  onChange={(e) => setQuickSessionName(e.target.value)}
                  placeholder="Nome da sessão (ex: Ensaio Domingo)"
                  className="w-full px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setStudioModalSongId(null)}
                    className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-sm cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {t.studio.newSession}
                  </button>
                </div>
              </form>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const targetSess = selectedSessionId || studio.sessions[0]?.id;
                  if (targetSess) {
                    addSongToSession(targetSess, studioModalSongId, targetKey.trim() || undefined);
                  }
                  setStudioModalSongId(null);
                  setTargetKey('');
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                    {t.modals.selectSession}
                  </label>
                  <select
                    value={selectedSessionId || studio.sessions[0]?.id || ''}
                    onChange={(e) => setSelectedSessionId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                  >
                    {studio.sessions.map((sess) => (
                      <option key={sess.id} value={sess.id}>
                        {sess.name} ({sess.dateLabel})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                    {t.modals.targetKeyLabel}
                  </label>
                  <input
                    type="text"
                    value={targetKey}
                    onChange={(e) => setTargetKey(e.target.value)}
                    placeholder={`Ex: ${getSongById(studioModalSongId)?.originalKey || 'G'}`}
                    className="w-full px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm font-mono-chord"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setStudioModalSongId(null)}
                    className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-sm cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Music className="w-4 h-4" />
                    {t.studio.addSongToSession}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Moderation / Copyright Report Modal */}
      {reportModalSongId && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#151220] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Flag className="w-5 h-5 text-amber-500" />
                <h3 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                  {t.modals.reportTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReportModalSongId(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitReport(reportModalSongId, reportReason, reportDetails);
                setReportDetails('');
                setReportModalSongId(null);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                  {t.modals.reportReason}
                </label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value as ModerationReport['reason'])}
                  className="w-full px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                >
                  <option value="copyright">{t.modals.reportReasons.copyright}</option>
                  <option value="chords_error">{t.modals.reportReasons.chords_error}</option>
                  <option value="missing_song">{t.modals.reportReasons.missing_song}</option>
                  <option value="inappropriate">{t.modals.reportReasons.inappropriate}</option>
                  <option value="other">{t.modals.reportReasons.other}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                  {t.modals.reportDetails}
                </label>
                <textarea
                  required
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm focus:outline-none focus:border-violet-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportModalSongId(null)}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-sm cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold cursor-pointer"
                >
                  {t.modals.submitReport}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Shareable Invite Link Modal (Authenticated User) */}
      {pendingLinkInvite && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-violet-500/40 bg-white dark:bg-[#151220] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <SafeArtwork
                  src={pendingLinkInvite.studioCover}
                  alt={pendingLinkInvite.studioName}
                  initials={pendingLinkInvite.studioName.slice(0, 2).toUpperCase()}
                  variant="artist"
                  className="w-12 h-12 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-violet-500">
                    Convite para Studio
                  </div>
                  <h3 className="font-display font-bold text-lg text-zinc-900 dark:text-white truncate">
                    {pendingLinkInvite.studioName}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={dismissPendingLinkInvite}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
                aria-label={t.modals.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
              <strong>{pendingLinkInvite.inviterName}</strong> convidou você para participar do Studio{' '}
              <strong>{pendingLinkInvite.studioName}</strong> como{' '}
              <span className="font-semibold text-violet-600 dark:text-violet-300">
                {t.roles[pendingLinkInvite.role]}
              </span>
              . Ao aceitar, você terá acesso às sessões, repertório e chat do grupo.
            </p>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => void declineIncomingInvite(pendingLinkInvite)}
                className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-sm text-zinc-600 dark:text-zinc-300 hover:text-rose-500 cursor-pointer"
              >
                Recusar
              </button>
              <button
                type="button"
                onClick={() => void acceptIncomingInvite(pendingLinkInvite)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Aceitar e entrar no Studio</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shareable Invite Link Prompt (Visitor not yet signed in with Google) */}
      {authReady && pendingInviteToken && !pendingLinkInvite && (!user || user.provider !== 'google') && !authModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-violet-500/40 bg-white dark:bg-[#151220] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-violet-600/15 text-violet-500 flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <h3 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                  Você recebeu um convite de Studio
                </h3>
              </div>
              <button
                type="button"
                onClick={dismissPendingLinkInvite}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
                aria-label={t.modals.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              Entre com sua conta Google para visualizar os detalhes do grupo e aceitar o convite em tempo real.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={dismissPendingLinkInvite}
                className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-sm cursor-pointer"
              >
                Agora não
              </button>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Entrar com Google</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unavailable Song Modal */}
      {unavailableSong && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#151220] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                    Ainda não temos essa música
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                    {unavailableSong.title} — {unavailableSong.artistName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUnavailableSong(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
                aria-label={t.modals.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
              Ainda não encontramos esta música com áudio e letra oficial no momento, mas em breve ela estará disponível na Synora.
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  requestMissingSong(unavailableSong.title, unavailableSong.artistName);
                  setUnavailableSong(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-violet-500/40 text-violet-600 dark:text-violet-300 hover:bg-violet-500/10 text-sm font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isPro ? 'Solicitar com prioridade Pro' : 'Solicitar esta música'}</span>
              </button>
              <button
                type="button"
                onClick={() => setUnavailableSong(null)}
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Plano Free vs Plano Pro Modal */}
      {upgradeModalOpen && (
        <div className="no-print fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#151220] shadow-2xl overflow-hidden">
            <div className="px-6 py-5 border-b border-zinc-200 dark:border-[#2A2438] flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                  <Crown className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display font-bold text-lg text-zinc-900 dark:text-white">
                      Planos Synora: Free vs Pro
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider ${
                        isPro
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                          : 'bg-zinc-100 dark:bg-white/10 text-zinc-700 dark:text-zinc-200'
                      }`}
                    >
                      {isPro ? 'Plano Pro Ativo' : 'Plano Free Atual'}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                    {isPro
                      ? 'Sua conta está liberada com todos os recursos profissionais de palco, estúdio e notação.'
                      : 'Curta áudio em segundo plano e busca ilimitada no Free, ou desbloqueie palco offline, PDF e ensaio avançado no Pro.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeUpgradeModal}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer shrink-0"
                aria-label={t.modals.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
              {upgradeModalReason && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-800 dark:text-amber-200">
                  {upgradeModalReason}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                {/* Card Plano Free */}
                <div
                  className={`flex flex-col rounded-2xl border p-5 transition-colors ${
                    !isPro
                      ? 'border-violet-500/50 bg-violet-500/[0.04] dark:bg-violet-500/[0.06]'
                      : 'border-zinc-200 dark:border-[#2A2438] bg-zinc-50/70 dark:bg-[#110E1A]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 pb-4 border-b border-zinc-200/80 dark:border-white/10">
                    <div>
                      <h4 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                        Plano Free
                      </h4>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Essencial para estudar, ouvir e tocar
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider shrink-0 ${
                        !isPro
                          ? 'bg-violet-600 text-white'
                          : 'bg-zinc-200/80 dark:bg-white/10 text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {!isPro ? 'Atual' : 'Gratuito'}
                    </span>
                  </div>

                  <ul className="mt-4 space-y-2.5 flex-1">
                    {PLAN_COMPARISON_ROWS.map((row) => {
                      const isProOnly = row.freeValue === 'Plano Pro';
                      return (
                        <li
                          key={`free-${row.feature}`}
                          className={`flex items-start gap-2.5 text-xs leading-relaxed ${
                            isProOnly
                              ? 'text-zinc-400 dark:text-zinc-500'
                              : 'text-zinc-700 dark:text-zinc-200'
                          }`}
                        >
                          {isProOnly ? (
                            <Lock className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
                          ) : (
                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <span className="font-medium">{row.feature}:</span>{' '}
                            <span className={isProOnly ? 'italic' : 'font-semibold text-zinc-900 dark:text-white'}>
                              {row.freeValue}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Card Plano Pro */}
                <div
                  className={`flex flex-col rounded-2xl border p-5 transition-colors ${
                    isPro
                      ? 'border-amber-500/60 bg-gradient-to-b from-amber-500/[0.08] to-violet-500/[0.06]'
                      : 'border-amber-500/45 bg-gradient-to-b from-amber-500/[0.05] to-violet-500/[0.05]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 pb-4 border-b border-amber-500/25">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <Crown className="w-4 h-4 text-amber-500 shrink-0" />
                        <h4 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                          Plano Pro
                        </h4>
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Palco offline, PDF, ensaio e estúdio ilimitado
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider shrink-0 ${
                        isPro
                          ? 'bg-amber-500 text-zinc-950'
                          : 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30'
                      }`}
                    >
                      {isPro ? 'Ativo' : 'Recomendado'}
                    </span>
                  </div>

                  <ul className="mt-4 space-y-2.5 flex-1">
                    {PLAN_COMPARISON_ROWS.map((row) => (
                      <li
                        key={`pro-${row.feature}`}
                        className="flex items-start gap-2.5 text-xs leading-relaxed text-zinc-800 dark:text-zinc-100"
                      >
                        <Check className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <span className="font-medium">{row.feature}:</span>{' '}
                          <span className="font-semibold text-violet-700 dark:text-violet-300">
                            {row.proValue}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-zinc-200 dark:border-[#2A2438] bg-zinc-50/70 dark:bg-white/[0.02] flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {user?.provider === 'google' && isPro
                  ? `Conta Google verificada (${user.email}) com acesso Pro ativo.`
                  : 'Entre com uma conta Google autorizada para ativar automaticamente o Plano Pro.'}
              </p>
              <div className="flex items-center gap-2 ml-auto">
                {(!user || user.provider !== 'google') && (
                  <button
                    type="button"
                    onClick={() => {
                      closeUpgradeModal();
                      void signInWithGoogle();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Entrar com Google</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeUpgradeModal}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
                >
                  {isPro ? 'Continuar na Synora' : t.modals.close}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
