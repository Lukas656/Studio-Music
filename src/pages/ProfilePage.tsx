import React, { useRef, useState } from 'react';
import {
  Camera,
  Disc3,
  Edit3,
  Globe,
  Laptop,
  Lock,
  LogIn,
  LogOut,
  Pause,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Smartphone,
  Trash2,
  Users,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { InstrumentType, VisibilityType } from '../types/studio';
import { SafeArtwork } from '../components/Artwork';
import { PlayingBars } from '../components/PlayingIndicator';

const INSTRUMENTS: InstrumentType[] = [
  'voz',
  'violao',
  'guitarra',
  'teclado',
  'baixo',
  'violino',
  'cavaquinho',
];

async function compressImageToDataUrl(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
        const w = Math.max(64, Math.round(img.width * scale));
        const h = Math.max(64, Math.round(img.height * scale));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Read error'));
    reader.readAsDataURL(file);
  });
}

export const ProfilePage: React.FC = () => {
  const {
    user,
    googlePhotoURL,
    isVisitor,
    t,
    allSongs,
    artists,
    followedArtistIds,
    personalPlaylists,
    studio,
    setAuthModalOpen,
    signInWithGoogle,
    switchToVisitor,
    updateProfile,
    navigate,
    player,
    playPlaylist,
    togglePlayPause,
    deleteAuthorialSong,
    showToast,
    offlineStageSongIds,
    localDevice,
    syncDevices,
    sessionMode,
    setAccountSessionMode,
    disconnectSessionDevice,
    disconnectOtherSessions,
  } = useStudio();

  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(user?.name || '');
  const [bioInput, setBioInput] = useState(user?.bio || '');
  const [instInput, setInstInput] = useState<InstrumentType>(user?.mainInstrument || 'violao');
  const [photoInput, setPhotoInput] = useState(user?.avatarImage || '');
  const [visFilter, setVisFilter] = useState<'all' | VisibilityType>('all');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setPhotoInput(dataUrl);
      if (!editing) {
        await updateProfile({ avatarImage: dataUrl });
      }
    } catch {
      showToast('Não foi possível processar a imagem selecionada.');
    }
  };

  if (isVisitor || !user) {
    return (
      <div className="max-w-2xl mx-auto rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-violet-600/15 text-violet-500 flex items-center justify-center">
          <LogIn className="w-7 h-7" />
        </div>
        <h1 className="font-display font-extrabold text-2xl text-zinc-900 dark:text-white">
          {t.profile.visitorBannerTitle}
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          {t.profile.visitorBannerDesc}
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold cursor-pointer"
          >
            <span className="w-5 h-5 rounded-full bg-white text-violet-700 font-bold text-xs flex items-center justify-center">
              G
            </span>
            <span>{t.profile.signInGoogle}</span>
          </button>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-sm font-medium hover:border-violet-500 cursor-pointer"
          >
            <span>Outras opções</span>
          </button>
        </div>
      </div>
    );
  }

  const authorialSongs = allSongs.filter(
    (s) => s.isAuthorial && s.authorId === user.id
  );
  const filteredAuthorial = authorialSongs.filter(
    (s) => visFilter === 'all' || (s.visibility || 'public') === visFilter
  );
  const followedArtists = artists.filter((a) => followedArtistIds.includes(a.id));

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePhotoFileChange}
      />

      {/* Profile Header Card with Avatar Upload & Google Photo Sync */}
      <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="relative group shrink-0 self-start">
              <SafeArtwork
                src={editing ? photoInput || user.avatarImage : user.avatarImage}
                alt={user.name}
                initials={user.initials}
                shape="circle"
                variant="artist"
                className="w-20 h-20 sm:w-24 sm:h-24"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-violet-600 hover:bg-violet-500 text-white border-2 border-white dark:border-[#14111E] flex items-center justify-center shadow-md cursor-pointer"
                title="Trocar foto de perfil"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>

            {editing ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void updateProfile({
                    name: nameInput.trim() || user.name,
                    bio: bioInput.trim(),
                    mainInstrument: instInput,
                    avatarImage: photoInput.trim() || undefined,
                  });
                  setEditing(false);
                }}
                className="space-y-3 w-full max-w-lg"
              >
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm font-semibold"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-xs font-semibold hover:border-violet-500 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-violet-500" />
                    <span>Enviar nova foto</span>
                  </button>
                  {googlePhotoURL && (
                    <button
                      type="button"
                      onClick={() => setPhotoInput(googlePhotoURL)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-xs font-medium hover:border-violet-500 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Usar foto da conta Google</span>
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={photoInput.startsWith('data:') ? '' : photoInput}
                  onChange={(e) => setPhotoInput(e.target.value)}
                  placeholder="Ou cole o link de uma imagem (https://...)"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-xs"
                />
                <textarea
                  rows={2}
                  value={bioInput}
                  onChange={(e) => setBioInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-xs sm:text-sm"
                />
                <select
                  value={instInput}
                  onChange={(e) => setInstInput(e.target.value as InstrumentType)}
                  className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-xs sm:text-sm"
                >
                  {INSTRUMENTS.map((inst) => (
                    <option key={inst} value={inst}>
                      {t.instruments[inst]}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{t.profile.saveProfile}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-xs cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                </div>
              </form>
            ) : (
              <div>
                <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-zinc-900 dark:text-white">
                  {user.name}
                </h1>
                <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {user.email} · {t.profile.mainInstrument}: {t.instruments[user.mainInstrument]}
                </p>
                <p className="text-sm text-zinc-700 dark:text-zinc-300 mt-2.5 max-w-2xl">
                  {user.bio}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono-chord text-zinc-500 dark:text-zinc-400">
                    Playlists: {personalPlaylists.length}
                    {' · '}
                    Autorais: {authorialSongs.length}
                    {studio ? ` · Sessões: ${studio.sessions.length}` : ''}
                    {` · Offline: ${offlineStageSongIds.length}`}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!editing && (
              <>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-[#2A2438] text-xs sm:text-sm font-medium hover:border-violet-500 cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-violet-500" />
                  <span>Trocar foto</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNameInput(user.name);
                    setBioInput(user.bio);
                    setInstInput(user.mainInstrument);
                    setPhotoInput(user.avatarImage || '');
                    setEditing(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-[#2A2438] text-xs sm:text-sm font-medium hover:border-violet-500 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>{t.profile.editProfile}</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => void switchToVisitor()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-[#2A2438] text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:border-rose-500 hover:text-rose-500 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{t.profile.switchToVisitor}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Connected Browsers & Computers Session Control */}
      {user.provider === 'google' && (
        <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-lg text-zinc-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-violet-500" />
                <span>Sessões e dispositivos conectados</span>
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Gerencie os computadores e navegadores conectados nesta mesma conta Google.
              </p>
            </div>
            {syncDevices.filter((d) => d.id !== localDevice.id).length > 0 && (
              <button
                type="button"
                onClick={() => void disconnectOtherSessions()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/40 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer self-start sm:self-auto"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Desconectar outros dispositivos</span>
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-zinc-200/80 dark:border-[#262038] bg-zinc-50/70 dark:bg-[#0E0C15]/70">
            <div>
              <div className="text-sm font-semibold text-zinc-900 dark:text-white">
                {sessionMode === 'single'
                  ? 'Sessão única automática (desconectar sessão anterior ao entrar)'
                  : 'Permitir vários computadores e navegadores ao mesmo tempo'}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {sessionMode === 'single'
                  ? 'Ao entrar com sua conta em outro computador ou navegador, a sessão antiga será desconectada automaticamente.'
                  : 'Use sua conta simultaneamente em quantos dispositivos quiser, com playlists, Studios e player sincronizados.'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void setAccountSessionMode('multi')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                  sessionMode === 'multi'
                    ? 'bg-violet-600 border-violet-600 text-white'
                    : 'border-zinc-200 dark:border-[#2E2740] text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Múltiplos
              </button>
              <button
                type="button"
                onClick={() => void setAccountSessionMode('single')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                  sessionMode === 'single'
                    ? 'bg-violet-600 border-violet-600 text-white'
                    : 'border-zinc-200 dark:border-[#2E2740] text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Sessão única
              </button>
            </div>
          </div>

          <div className="divide-y divide-zinc-100 dark:divide-white/5">
            {syncDevices.map((dev) => {
              const isLocal = dev.id === localDevice.id;
              return (
                <div
                  key={dev.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isLocal
                          ? 'bg-violet-600/15 text-violet-600 dark:text-violet-300'
                          : 'bg-zinc-100 dark:bg-[#1C1829] text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {dev.type === 'mobile' ? (
                        <Smartphone className="w-4 h-4" />
                      ) : (
                        <Laptop className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                        {isLocal ? `Este navegador · ${dev.name}` : dev.name}
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">
                        {isLocal
                          ? 'Sessão ativa agora'
                          : `Última atividade: ${new Date(dev.lastSeenMs).toLocaleString('pt-BR', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`}
                      </div>
                    </div>
                  </div>
                  {!isLocal && (
                    <button
                      type="button"
                      onClick={() => void disconnectSessionDevice(dev.id)}
                      className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-[#2E2740] text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:border-rose-500 hover:text-rose-500 cursor-pointer shrink-0"
                    >
                      Desconectar
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Authorial Songs Area */}
      <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display font-bold text-lg text-zinc-900 dark:text-white">
            {t.profile.authorialSongs}
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'public', 'studio', 'private'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setVisFilter(f)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  visFilter === f
                    ? 'bg-violet-600 text-white'
                    : 'bg-zinc-100 dark:bg-[#1C1829] text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {t.profile.visibilityFilters[f]}
              </button>
            ))}

            <button
              type="button"
              onClick={() => navigate({ page: 'create' })}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.profile.newComposition}</span>
            </button>
          </div>
        </div>

        {filteredAuthorial.length === 0 ? (
          <p className="text-sm text-zinc-500 py-4">{t.profile.noAuthorial}</p>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-white/5">
            {filteredAuthorial.map((song) => {
              const vis = song.visibility || 'public';
              return (
                <div
                  key={song.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => navigate({ page: 'song', songId: song.id })}
                      className="font-display font-semibold text-sm sm:text-base text-zinc-900 dark:text-white hover:text-violet-500 truncate block text-left cursor-pointer"
                    >
                      {song.title}
                    </button>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 flex items-center gap-1.5">
                      {vis === 'public' ? (
                        <Globe className="w-3.5 h-3.5 text-emerald-500" />
                      ) : vis === 'studio' ? (
                        <Users className="w-3.5 h-3.5 text-violet-500" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-zinc-400" />
                      )}
                      <span>
                        {t.visibility[vis]} · {song.genre} ·{' '}
                        <span className="font-mono-chord">{song.originalKey}</span>
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => navigate({ page: 'create', editSongId: song.id })}
                      className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-[#2E2740] text-xs font-semibold hover:border-violet-500 cursor-pointer"
                    >
                      {t.common.edit}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteAuthorialSong(song.id)}
                      className="p-1.5 text-zinc-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Followed Artists & Personal Playlists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 space-y-4">
          <h2 className="font-display font-bold text-base text-zinc-900 dark:text-white">
            {t.profile.followedArtists}
          </h2>
          <div className="flex flex-wrap gap-3">
            {followedArtists.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => navigate({ page: 'artist', artistId: a.id })}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#262038] hover:border-violet-500 cursor-pointer"
              >
                <SafeArtwork
                  src={a.avatarImage}
                  alt={a.name}
                  initials={a.initials}
                  accentColor={a.accentColor}
                  shape="circle"
                  variant="artist"
                  className="w-8 h-8"
                />
                <span className="text-xs font-semibold text-zinc-900 dark:text-white">
                  {a.name}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base text-zinc-900 dark:text-white">
              {t.profile.savedPlaylists}
            </h2>
            <button
              type="button"
              onClick={() => navigate({ page: 'library', tab: 'playlists' })}
              className="text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
            >
              {t.home.seeAll}
            </button>
          </div>
          <div className="space-y-2.5">
            {personalPlaylists.map((pl) => {
              const isPlActive = Boolean(
                player.currentSongId &&
                  player.queueLabel === pl.title &&
                  pl.songIds.includes(player.currentSongId)
              );
              return (
                <div
                  key={pl.id}
                  className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border transition-colors ${
                    isPlActive
                      ? 'border-violet-500 bg-violet-500/10'
                      : 'border-zinc-200/80 dark:border-[#262038]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isPlActive && <PlayingBars active={player.isPlaying} />}
                      <div
                        className={`text-sm font-semibold truncate ${
                          isPlActive
                            ? 'text-violet-600 dark:text-violet-300'
                            : 'text-zinc-900 dark:text-white'
                        }`}
                      >
                        {pl.title}
                      </div>
                    </div>
                    <div className="text-xs text-zinc-500">
                      {pl.songIds.length} {t.common.songsCount}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (isPlActive) togglePlayPause();
                      else playPlaylist(pl.id);
                    }}
                    aria-pressed={isPlActive}
                    className={`p-2 rounded-lg text-white transition-all cursor-pointer ${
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
      </div>
    </div>
  );
};
