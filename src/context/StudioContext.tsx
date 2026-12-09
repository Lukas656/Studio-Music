import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  AppPreferences,
  AppRoute,
  Artist,
  InstrumentType,
  ListeningEntry,
  ModerationReport,
  PlayerState,
  Playlist,
  Song,
  Studio,
  StudioRole,
  UserProfile,
} from '../types/studio';
import {
  INITIAL_ARTISTS,
  INITIAL_HISTORY,
  INITIAL_PLAYLISTS,
  INITIAL_SONGS,
  INITIAL_STUDIO,
} from '../data/catalogData';
import { TRANSLATIONS, TranslationDictionary } from '../i18n/translations';
import { audioEngine } from '../utils/audioEngine';
import { transposeChord } from '../utils/chords';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { apiSongToSong, fetchCharts, fetchRealSongDetails } from '../services/musicApi';

const STORAGE_KEY = 'studio_app_state_v3';

interface PersistedLocalState {
  preferences: AppPreferences;
  savedSongs: Record<string, Song>;
  savedArtists: Record<string, Artist>;
  playlists: Playlist[];
  favoriteSongIds: string[];
  followedArtistIds: string[];
  history: ListeningEntry[];
  studio: Studio;
  reports: ModerationReport[];
  localUserOverride: UserProfile | null;
}

const DEFAULT_PREFERENCES: AppPreferences = {
  locale: 'pt-BR',
  theme: 'dark',
  defaultInstrument: 'violao',
  notificationsEnabled: true,
  fontScale: 'normal',
  highContrast: false,
};

function loadLocalState(): PersistedLocalState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedLocalState>;
      return {
        preferences: { ...DEFAULT_PREFERENCES, ...(parsed.preferences || {}) },
        savedSongs: parsed.savedSongs || {},
        savedArtists: parsed.savedArtists || {},
        playlists: parsed.playlists || INITIAL_PLAYLISTS,
        favoriteSongIds: parsed.favoriteSongIds || ['song-emaus', 'song-tempo-perdido'],
        followedArtistIds: parsed.followedArtistIds || ['artist-morada', 'artist-legiao'],
        history: parsed.history || INITIAL_HISTORY,
        studio: parsed.studio || INITIAL_STUDIO,
        reports: parsed.reports || [],
        localUserOverride: parsed.localUserOverride || null,
      };
    }
  } catch {
    // ignore parse failures
  }
  return {
    preferences: DEFAULT_PREFERENCES,
    savedSongs: {},
    savedArtists: {},
    playlists: INITIAL_PLAYLISTS,
    favoriteSongIds: ['song-emaus', 'song-tempo-perdido'],
    followedArtistIds: ['artist-morada', 'artist-legiao'],
    history: INITIAL_HISTORY,
    studio: INITIAL_STUDIO,
    reports: [],
    localUserOverride: null,
  };
}

interface StudioContextValue {
  user: UserProfile | null;
  googlePhotoURL: string | null;
  authReady: boolean;
  isVisitor: boolean;
  preferences: AppPreferences;
  t: TranslationDictionary;
  route: AppRoute;
  navigate: (next: AppRoute) => void;
  artists: Artist[];
  allSongs: Song[];
  visibleSongs: Song[];
  loadingCharts: boolean;
  playlists: Playlist[];
  personalPlaylists: Playlist[];
  studioPlaylists: Playlist[];
  favoriteSongIds: string[];
  followedArtistIds: string[];
  history: ListeningEntry[];
  studio: Studio;
  reports: ModerationReport[];
  player: PlayerState;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  playlistModalSongId: string | null;
  setPlaylistModalSongId: (songId: string | null) => void;
  studioModalSongId: string | null;
  setStudioModalSongId: (songId: string | null) => void;
  reportModalSongId: string | null;
  setReportModalSongId: (songId: string | null) => void;

  // Real Catalog Integration
  registerExternalArtist: (artist: Artist) => void;
  registerExternalSong: (song: Song) => void;
  ensureSongDetails: (songId: string) => Promise<Song | undefined>;
  loadingSongDetailsId: string | null;

  // Auth & Profile
  signInWithGoogle: () => Promise<void>;
  signInCustom: (name: string, email: string, instrument: InstrumentType) => void;
  switchToVisitor: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  requireAuth: (action: () => void) => void;

  // Preferences
  updatePreferences: (patch: Partial<AppPreferences>) => void;

  // Catalog interactions
  toggleFavorite: (songId: string) => void;
  toggleFollowArtist: (artistId: string) => void;
  getArtistById: (artistId: string) => Artist | undefined;
  getSongById: (songId: string) => Song | undefined;

  // Playlists CRUD
  createPlaylist: (title: string, description: string, initialSongIds?: string[], studioId?: string) => Playlist | null;
  updatePlaylist: (playlistId: string, patch: Partial<Pick<Playlist, 'title' | 'description'>>) => void;
  deletePlaylist: (playlistId: string) => void;
  addSongToPlaylist: (playlistId: string, songId: string) => void;
  removeSongFromPlaylist: (playlistId: string, songId: string) => void;
  moveSongInPlaylist: (playlistId: string, index: number, direction: -1 | 1) => void;

  // Authorial songs
  saveAuthorialSong: (song: Omit<Song, 'id' | 'createdAt' | 'accessCount'>, existingId?: string) => Song | null;
  deleteAuthorialSong: (songId: string) => void;

  // Studio actions
  createSession: (name: string, dateLabel: string) => { ok: boolean; error?: string };
  deleteSession: (sessionId: string) => void;
  addSongToSession: (sessionId: string, songId: string, targetKey?: string) => void;
  removeSongFromSession: (sessionId: string, songId: string) => void;
  addStudioNote: (sessionId: string, content: string, songId?: string) => void;
  sendChatMessage: (text: string) => void;
  sendStudioInvite: (email: string, role: StudioRole) => void;
  acceptInviteDemo: (inviteId: string) => void;
  resendInvite: (inviteId: string) => void;
  cancelInvite: (inviteId: string) => void;
  updateMemberRole: (memberId: string, role: StudioRole) => void;
  updateStudioSettings: (name: string, description: string) => void;

  // Moderation
  submitReport: (songId: string, reason: ModerationReport['reason'], details: string) => void;

  // Player controls
  playSong: (songId: string, options?: { queueIds?: string[]; queueLabel?: string; instrument?: InstrumentType; transpose?: number }) => void;
  playPlaylist: (playlistId: string) => void;
  togglePlayPause: () => void;
  seekTo: (sec: number) => void;
  nextTrack: () => void;
  prevTrack: () => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setPlayerInstrument: (inst: InstrumentType) => void;
  setPlayerTranspose: (steps: number) => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export const StudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [local, setLocal] = useState<PersistedLocalState>(loadLocalState);
  const [user, setUser] = useState<UserProfile | null>(local.localUserOverride);
  const [googlePhotoURL, setGooglePhotoURL] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [chartArtists, setChartArtists] = useState<Artist[]>([]);
  const [chartSongs, setChartSongs] = useState<Song[]>([]);
  const [loadingCharts, setLoadingCharts] = useState(true);
  const [externalArtists, setExternalArtists] = useState<Record<string, Artist>>(local.savedArtists);
  const [externalSongs, setExternalSongs] = useState<Record<string, Song>>(local.savedSongs);
  const [authorialSongs, setAuthorialSongs] = useState<Song[]>(
    INITIAL_SONGS.filter((s) => s.isAuthorial)
  );
  const [loadingSongDetailsId, setLoadingSongDetailsId] = useState<string | null>(null);
  const enrichedSongsRef = useRef<Set<string>>(new Set());

  const [route, setRoute] = useState<AppRoute>({ page: 'home' });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [playlistModalSongId, setPlaylistModalSongId] = useState<string | null>(null);
  const [studioModalSongId, setStudioModalSongId] = useState<string | null>(null);
  const [reportModalSongId, setReportModalSongId] = useState<string | null>(null);

  const [player, setPlayer] = useState<PlayerState>({
    currentSongId: 'song-emaus',
    queueSongIds: ['song-emaus', 'song-tempo-perdido', 'song-deus-cuida'],
    queueIndex: 0,
    queueLabel: 'Ensaio Acústico & Worship',
    isPlaying: false,
    currentTimeSec: 0,
    durationSec: 272,
    volume: 0.75,
    muted: false,
    shuffle: false,
    repeat: 'off',
    activeInstrument: local.preferences.defaultInstrument,
    transposeSteps: 0,
  });

  const toastTimerRef = useRef<number | null>(null);
  const beatStepRef = useRef(0);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 3400);
  }, []);

  // Load real music charts on app start
  useEffect(() => {
    let active = true;
    setLoadingCharts(true);
    fetchCharts()
      .then((res) => {
        if (!active) return;
        if (res.artists.length > 0) setChartArtists(res.artists);
        if (res.songs.length > 0) setChartSongs(res.songs);
      })
      .finally(() => {
        if (active) setLoadingCharts(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Firebase Auth listener: automatically pulls Google photoURL, displayName, email and syncs Firestore profile/library
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser: FirebaseUser | null) => {
      if (!fbUser) {
        setGooglePhotoURL(null);
        setAuthReady(true);
        return;
      }

      setGooglePhotoURL(fbUser.photoURL || null);
      const initials = (fbUser.displayName || 'MS')
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('');

      let profile: UserProfile = {
        id: fbUser.uid,
        name: fbUser.displayName || 'Músico STUDIO',
        email: fbUser.email || '',
        bio: 'Músico conectado via conta Google no STUDIO.',
        mainInstrument: local.preferences.defaultInstrument,
        avatarImage: fbUser.photoURL || undefined,
        initials: initials || 'MS',
        planLabel: 'Plano V1 · Colaborativo',
        joinedAt: new Date().toISOString().slice(0, 10),
        provider: 'google',
      };

      try {
        const userDocRef = doc(db, 'users', fbUser.uid);
        const snap = await getDoc(userDocRef);
        if (snap.exists()) {
          const data = snap.data() as Record<string, unknown>;
          profile = {
            ...profile,
            name: String(data.name || profile.name),
            bio: String(data.bio || profile.bio),
            mainInstrument: (data.mainInstrument as InstrumentType) || profile.mainInstrument,
            // Use custom uploaded photo if user saved one, otherwise always default to Google account photoURL!
            avatarImage: data.photoURL ? String(data.photoURL) : fbUser.photoURL || undefined,
          };
        } else {
          await setDoc(userDocRef, {
            uid: fbUser.uid,
            name: profile.name,
            email: profile.email,
            photoURL: fbUser.photoURL || '',
            bio: profile.bio,
            mainInstrument: profile.mainInstrument,
            planLabel: profile.planLabel,
            joinedAt: profile.joinedAt,
            provider: 'google',
            updatedAt: new Date().toISOString(),
          });
        }

        // Load persisted playlists & user library
        const [plSnap, libSnap, authSongsSnap] = await Promise.all([
          getDocs(query(collection(db, 'playlists'), where('ownerId', '==', fbUser.uid), limit(50))),
          getDoc(doc(db, 'userLibrary', fbUser.uid)),
          getDocs(query(collection(db, 'authorialSongs'), where('authorId', '==', fbUser.uid), limit(50))),
        ]);

        if (!plSnap.empty) {
          const cloudPlaylists = plSnap.docs.map((d) => d.data() as Playlist);
          setLocal((prev) => ({
            ...prev,
            playlists: [
              ...cloudPlaylists,
              ...prev.playlists.filter((p) => !cloudPlaylists.some((cp) => cp.id === p.id)),
            ],
          }));
        }

        if (libSnap.exists()) {
          const libData = libSnap.data() as Record<string, unknown>;
          setLocal((prev) => ({
            ...prev,
            favoriteSongIds: (libData.favoriteSongIds as string[]) || prev.favoriteSongIds,
            followedArtistIds: (libData.followedArtistIds as string[]) || prev.followedArtistIds,
          }));
        }

        if (!authSongsSnap.empty) {
          const cloudSongs = authSongsSnap.docs.map((d) => d.data() as Song);
          setAuthorialSongs((prev) => [
            ...cloudSongs,
            ...prev.filter((s) => !cloudSongs.some((cs) => cs.id === s.id)),
          ]);
        }
      } catch (err) {
        console.warn('Firestore profile load notice:', err);
      }

      setUser(profile);
      setAuthReady(true);
    });

    return () => unsub();
  }, [local.preferences.defaultInstrument]);

  // Persist local state cleanly (excluding large transient caches if needed)
  useEffect(() => {
    try {
      const compactLocal: PersistedLocalState = {
        ...local,
        savedSongs: externalSongs,
        savedArtists: externalArtists,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compactLocal));
    } catch {
      // ignore storage quota
    }
  }, [local, externalSongs, externalArtists]);

  // Apply theme, font scale & high contrast
  useEffect(() => {
    const html = document.documentElement;
    if (local.preferences.theme === 'dark') html.classList.add('dark');
    else html.classList.remove('dark');
    html.setAttribute('data-font-scale', local.preferences.fontScale);
    html.setAttribute('data-high-contrast', local.preferences.highContrast ? 'true' : 'false');
    html.lang = local.preferences.locale;
  }, [local.preferences]);

  const t = useMemo(() => TRANSLATIONS[local.preferences.locale], [local.preferences.locale]);

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Combined Real Artists (Charts + Search Cache + Curated Brazilian real artists)
  const artists = useMemo(() => {
    const map = new Map<string, Artist>();
    for (const a of chartArtists) map.set(a.id, a);
    for (const a of INITIAL_ARTISTS) {
      if (!Array.from(map.values()).some((ex) => ex.name.toLowerCase() === a.name.toLowerCase())) {
        map.set(a.id, a);
      }
    }
    for (const a of Object.values(externalArtists)) {
      map.set(a.id, a);
    }
    return Array.from(map.values());
  }, [chartArtists, externalArtists]);

  // Combined Real Songs (Live Charts + External Search/Details Cache + Curated real songs + Authorial songs)
  const allSongs = useMemo(() => {
    const map = new Map<string, Song>();
    for (const s of INITIAL_SONGS.filter((x) => !x.isAuthorial)) map.set(s.id, s);
    for (const s of chartSongs) map.set(s.id, s);
    for (const s of Object.values(externalSongs)) map.set(s.id, s);
    for (const s of authorialSongs) map.set(s.id, s);
    return Array.from(map.values());
  }, [chartSongs, externalSongs, authorialSongs]);

  const visibleSongs = useMemo(() => {
    return allSongs.filter((song) => {
      if (!song.isAuthorial || !song.visibility || song.visibility === 'public') return true;
      if (!user) return false;
      if (song.visibility === 'private') return song.authorId === user.id;
      if (song.visibility === 'studio') {
        return song.sharedStudioId === local.studio.id || song.authorId === user.id;
      }
      return false;
    });
  }, [allSongs, user, local.studio.id]);

  const personalPlaylists = useMemo(
    () => (user ? local.playlists.filter((p) => !p.studioId) : []),
    [local.playlists, user]
  );

  const studioPlaylists = useMemo(
    () => local.playlists.filter((p) => p.studioId === local.studio.id),
    [local.playlists, local.studio.id]
  );

  const registerExternalArtist = useCallback((artist: Artist) => {
    setExternalArtists((prev) => ({ ...prev, [artist.id]: artist }));
  }, []);

  const registerExternalSong = useCallback((song: Song) => {
    setExternalSongs((prev) => ({ ...prev, [song.id]: song }));
  }, []);

  const getArtistById = useCallback(
    (artistId: string) => artists.find((a) => a.id === artistId),
    [artists]
  );

  const getSongById = useCallback(
    (songId: string) => allSongs.find((s) => s.id === songId),
    [allSongs]
  );

  // Dynamically enrich ANY song with real LRCLIB lyrics, real Deezer BPM/preview, and real verified YouTube video!
  const ensureSongDetails = useCallback(
    async (songId: string): Promise<Song | undefined> => {
      const existing = allSongs.find((s) => s.id === songId);
      if (!existing || existing.isAuthorial) return existing;
      if (enrichedSongsRef.current.has(songId) && existing.youtubeId) {
        return existing;
      }

      setLoadingSongDetailsId(songId);
      try {
        const details = await fetchRealSongDetails(existing);
        if (!details) return existing;

        const merged = apiSongToSong(
          {
            id: existing.id,
            deezerId: existing.deezerId,
            itunesId: existing.itunesId,
            title: existing.title,
            artistId: existing.artistId,
            artistName: existing.artistName,
            album: existing.album,
            genre: existing.genre,
            durationSec: existing.durationSec,
            bpm: existing.bpm,
            coverImage: existing.coverImage,
            previewUrl: existing.previewUrl,
            source: existing.itunesId ? 'itunes' : 'deezer',
          },
          details
        );

        // Preserve richer curated chords/tabs if this is one of our initial real curated songs and LRCLIB didn't return fuller lines
        const finalSong: Song = {
          ...existing,
          bpm: details.bpm || existing.bpm,
          durationSec: details.durationSec || existing.durationSec,
          previewUrl: details.previewUrl || existing.previewUrl,
          coverImage: details.coverImage || existing.coverImage,
          album: details.album || existing.album,
          youtubeId: details.youtube?.videoId || existing.youtubeId,
          youtubeEmbedAllowed: details.youtube ? details.youtube.embedAllowed : existing.youtubeEmbedAllowed,
          sections:
            existing.sections.length >= 4 && existing.id.startsWith('song-')
              ? existing.sections
              : merged.sections,
          arrangements:
            Object.keys(existing.arrangements).length >= 3 && existing.id.startsWith('song-')
              ? existing.arrangements
              : merged.arrangements,
        };

        enrichedSongsRef.current.add(songId);
        setExternalSongs((prev) => ({ ...prev, [songId]: finalSong }));
        return finalSong;
      } finally {
        setLoadingSongDetailsId((curr) => (curr === songId ? null : curr));
      }
    },
    [allSongs]
  );

  const requireAuth = useCallback(
    (action: () => void) => {
      if (!user) {
        setAuthModalOpen(true);
        return;
      }
      action();
    },
    [user]
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setLocal((prev) => ({ ...prev, localUserOverride: null }));
      setAuthModalOpen(false);
      showToast(`Conectado com Google: ${cred.user.displayName || cred.user.email}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao autenticar com Google.';
      showToast(message.includes('popup-closed') ? 'Login cancelado.' : 'Não foi possível abrir o popup do Google. Verifique bloqueadores de popup.');
    }
  }, [showToast]);

  const signInCustom = useCallback(
    (name: string, email: string, instrument: InstrumentType) => {
      const cleanName = name.trim() || 'Músico Convidado';
      const initials = cleanName
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('');
      const newUser: UserProfile = {
        id: 'local-musician',
        name: cleanName,
        email: email.trim() || 'musico@studio.app',
        bio: 'Músico colaborador no STUDIO.',
        mainInstrument: instrument,
        initials: initials || 'MS',
        planLabel: 'Plano V1 · Colaborativo',
        joinedAt: new Date().toISOString().slice(0, 10),
        provider: 'demo',
      };
      setUser(newUser);
      setLocal((prev) => ({
        ...prev,
        localUserOverride: newUser,
        preferences: { ...prev.preferences, defaultInstrument: instrument },
      }));
      setAuthModalOpen(false);
      showToast(`Conectado como ${cleanName}`);
    },
    [showToast]
  );

  const switchToVisitor = useCallback(async () => {
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } catch {
      // ignore signOut errors
    }
    setUser(null);
    setLocal((prev) => ({ ...prev, localUserOverride: null }));
    showToast('Modo Visitante ativado.');
  }, [showToast]);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      if (!user) return;
      const updated = { ...user, ...patch };
      setUser(updated);

      if (auth.currentUser && auth.currentUser.uid === user.id) {
        const path = `users/${user.id}`;
        try {
          await setDoc(
            doc(db, 'users', user.id),
            {
              uid: user.id,
              name: updated.name,
              email: updated.email,
              photoURL: updated.avatarImage || '',
              bio: updated.bio,
              mainInstrument: updated.mainInstrument,
              planLabel: updated.planLabel,
              joinedAt: updated.joinedAt,
              provider: updated.provider,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, path);
        }
      } else {
        setLocal((prev) => ({ ...prev, localUserOverride: updated }));
      }
      showToast('Perfil e foto atualizados.');
    },
    [user, showToast]
  );

  const updatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    setLocal((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
    if (patch.defaultInstrument) {
      setPlayer((p) => ({ ...p, activeInstrument: patch.defaultInstrument! }));
    }
  }, []);

  const syncUserLibraryToCloud = useCallback(
    async (favs: string[], followed: string[]) => {
      if (!auth.currentUser) return;
      const uid = auth.currentUser.uid;
      try {
        await setDoc(
          doc(db, 'userLibrary', uid),
          {
            uid,
            favoriteSongIds: favs.slice(0, 100),
            followedArtistIds: followed.slice(0, 100),
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `userLibrary/${uid}`);
      }
    },
    []
  );

  const toggleFavorite = useCallback(
    (songId: string) => {
      requireAuth(() => {
        setLocal((prev) => {
          const exists = prev.favoriteSongIds.includes(songId);
          const nextFavs = exists
            ? prev.favoriteSongIds.filter((id) => id !== songId)
            : [songId, ...prev.favoriteSongIds];
          void syncUserLibraryToCloud(nextFavs, prev.followedArtistIds);
          return { ...prev, favoriteSongIds: nextFavs };
        });
      });
    },
    [requireAuth, syncUserLibraryToCloud]
  );

  const toggleFollowArtist = useCallback(
    (artistId: string) => {
      requireAuth(() => {
        setLocal((prev) => {
          const exists = prev.followedArtistIds.includes(artistId);
          const nextFollowed = exists
            ? prev.followedArtistIds.filter((id) => id !== artistId)
            : [artistId, ...prev.followedArtistIds];
          void syncUserLibraryToCloud(prev.favoriteSongIds, nextFollowed);
          return { ...prev, followedArtistIds: nextFollowed };
        });
      });
    },
    [requireAuth, syncUserLibraryToCloud]
  );

  const savePlaylistCloud = useCallback(async (pl: Playlist) => {
    if (!auth.currentUser) return;
    try {
      await setDoc(doc(db, 'playlists', pl.id), {
        id: pl.id,
        ownerId: auth.currentUser.uid,
        ownerName: pl.ownerName,
        title: pl.title,
        description: pl.description,
        songIds: pl.songIds.slice(0, 100),
        studioId: pl.studioId || '',
        coverImage: pl.coverImage || '',
        accentColor: pl.accentColor,
        updatedAt: pl.updatedAt,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `playlists/${pl.id}`);
    }
  }, []);

  const createPlaylist = useCallback(
    (title: string, description: string, initialSongIds: string[] = [], studioId?: string): Playlist | null => {
      if (!user) {
        setAuthModalOpen(true);
        return null;
      }
      const pl: Playlist = {
        id: `pl-${Date.now()}`,
        title: title.trim() || 'Nova Playlist',
        description: description.trim(),
        songIds: initialSongIds,
        ownerId: user.id,
        ownerName: user.name,
        studioId,
        accentColor: '#7C3AED',
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      setLocal((prev) => ({ ...prev, playlists: [pl, ...prev.playlists] }));
      void savePlaylistCloud(pl);
      showToast(`Playlist "${pl.title}" criada.`);
      return pl;
    },
    [user, savePlaylistCloud, showToast]
  );

  const updatePlaylist = useCallback(
    (playlistId: string, patch: Partial<Pick<Playlist, 'title' | 'description'>>) => {
      setLocal((prev) => {
        const next = prev.playlists.map((pl) =>
          pl.id === playlistId ? { ...pl, ...patch, updatedAt: new Date().toISOString().slice(0, 10) } : pl
        );
        const updated = next.find((p) => p.id === playlistId);
        if (updated) void savePlaylistCloud(updated);
        return { ...prev, playlists: next };
      });
      showToast('Playlist atualizada.');
    },
    [savePlaylistCloud, showToast]
  );

  const deletePlaylist = useCallback(
    (playlistId: string) => {
      setLocal((prev) => ({
        ...prev,
        playlists: prev.playlists.filter((pl) => pl.id !== playlistId),
      }));
      if (auth.currentUser) {
        void deleteDoc(doc(db, 'playlists', playlistId)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, `playlists/${playlistId}`)
        );
      }
      showToast('Playlist removida.');
    },
    [showToast]
  );

  const addSongToPlaylist = useCallback(
    (playlistId: string, songId: string) => {
      requireAuth(() => {
        setLocal((prev) => {
          const next = prev.playlists.map((pl) =>
            pl.id === playlistId && !pl.songIds.includes(songId)
              ? { ...pl, songIds: [...pl.songIds, songId], updatedAt: new Date().toISOString().slice(0, 10) }
              : pl
          );
          const updated = next.find((p) => p.id === playlistId);
          if (updated) void savePlaylistCloud(updated);
          return { ...prev, playlists: next };
        });
        showToast('Música adicionada à playlist.');
      });
    },
    [requireAuth, savePlaylistCloud, showToast]
  );

  const removeSongFromPlaylist = useCallback(
    (playlistId: string, songId: string) => {
      setLocal((prev) => {
        const next = prev.playlists.map((pl) =>
          pl.id === playlistId ? { ...pl, songIds: pl.songIds.filter((id) => id !== songId) } : pl
        );
        const updated = next.find((p) => p.id === playlistId);
        if (updated) void savePlaylistCloud(updated);
        return { ...prev, playlists: next };
      });
    },
    [savePlaylistCloud]
  );

  const moveSongInPlaylist = useCallback(
    (playlistId: string, index: number, direction: -1 | 1) => {
      setLocal((prev) => {
        const next = prev.playlists.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const target = index + direction;
          if (target < 0 || target >= pl.songIds.length) return pl;
          const copy = [...pl.songIds];
          const [item] = copy.splice(index, 1);
          copy.splice(target, 0, item);
          return { ...pl, songIds: copy };
        });
        const updated = next.find((p) => p.id === playlistId);
        if (updated) void savePlaylistCloud(updated);
        return { ...prev, playlists: next };
      });
    },
    [savePlaylistCloud]
  );

  const saveAuthorialSong = useCallback(
    (songData: Omit<Song, 'id' | 'createdAt' | 'accessCount'>, existingId?: string): Song | null => {
      if (!user) {
        setAuthModalOpen(true);
        return null;
      }
      const prevSong = authorialSongs.find((s) => s.id === existingId);
      const created: Song = {
        ...songData,
        id: existingId || `song-auth-${Date.now()}`,
        isAuthorial: true,
        authorId: user.id,
        artistId: user.id,
        accessCount: prevSong?.accessCount ?? 1,
        createdAt: prevSong?.createdAt || new Date().toISOString().slice(0, 10),
      };

      setAuthorialSongs((prev) =>
        existingId ? prev.map((s) => (s.id === existingId ? created : s)) : [created, ...prev]
      );

      if (auth.currentUser) {
        void setDoc(doc(db, 'authorialSongs', created.id), {
          ...created,
          authorId: auth.currentUser.uid,
          updatedAt: new Date().toISOString(),
        }).catch((err) =>
          handleFirestoreError(err, OperationType.WRITE, `authorialSongs/${created.id}`)
        );
      }

      showToast(existingId ? 'Composição atualizada.' : 'Composição autoral salva!');
      return created;
    },
    [user, authorialSongs, showToast]
  );

  const deleteAuthorialSong = useCallback(
    (songId: string) => {
      setAuthorialSongs((prev) => prev.filter((s) => s.id !== songId));
      if (auth.currentUser) {
        void deleteDoc(doc(db, 'authorialSongs', songId)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, `authorialSongs/${songId}`)
        );
      }
      showToast('Composição removida.');
    },
    [showToast]
  );

  // Studio actions
  const createSession = useCallback(
    (name: string, dateLabel: string): { ok: boolean; error?: string } => {
      if (!user) {
        setAuthModalOpen(true);
        return { ok: false };
      }
      if (local.studio.sessions.length >= local.studio.maxSessions) {
        showToast(t.studio.limitReachedTitle);
        return { ok: false, error: t.studio.limitReachedTitle };
      }
      const newSess = {
        id: `sess-${Date.now()}`,
        name: name.trim() || 'Nova Sessão',
        dateLabel: dateLabel.trim() || 'Ensaio agendado',
        songs: [],
      };
      setLocal((prev) => ({
        ...prev,
        studio: {
          ...prev.studio,
          sessions: [...prev.studio.sessions, newSess],
        },
      }));
      showToast(`Sessão "${newSess.name}" criada.`);
      return { ok: true };
    },
    [user, local.studio.sessions.length, local.studio.maxSessions, showToast, t.studio.limitReachedTitle]
  );

  const deleteSession = useCallback(
    (sessionId: string) => {
      setLocal((prev) => ({
        ...prev,
        studio: {
          ...prev.studio,
          sessions: prev.studio.sessions.filter((s) => s.id !== sessionId),
        },
      }));
      showToast('Sessão removida.');
    },
    [showToast]
  );

  const addSongToSession = useCallback(
    (sessionId: string, songId: string, targetKey?: string) => {
      requireAuth(() => {
        setLocal((prev) => ({
          ...prev,
          studio: {
            ...prev.studio,
            sessions: prev.studio.sessions.map((sess) => {
              if (sess.id !== sessionId) return sess;
              if (sess.songs.some((item) => item.songId === songId)) return sess;
              return { ...sess, songs: [...sess.songs, { songId, targetKey }] };
            }),
          },
        }));
        showToast('Música adicionada à sessão do Studio.');
      });
    },
    [requireAuth, showToast]
  );

  const removeSongFromSession = useCallback((sessionId: string, songId: string) => {
    setLocal((prev) => ({
      ...prev,
      studio: {
        ...prev.studio,
        sessions: prev.studio.sessions.map((sess) =>
          sess.id === sessionId ? { ...sess, songs: sess.songs.filter((s) => s.songId !== songId) } : sess
        ),
      },
    }));
  }, []);

  const addStudioNote = useCallback(
    (sessionId: string, content: string, songId?: string) => {
      if (!user || !content.trim()) return;
      const note = {
        id: `note-${Date.now()}`,
        sessionId,
        songId,
        authorName: user.name.split(' ')[0],
        instrument: user.mainInstrument,
        content: content.trim(),
        createdAt: 'Agora',
      };
      setLocal((prev) => ({
        ...prev,
        studio: { ...prev.studio, notes: [note, ...prev.studio.notes] },
      }));
    },
    [user]
  );

  const sendChatMessage = useCallback(
    (text: string) => {
      if (!user || !text.trim()) return;
      const now = new Date();
      const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      setLocal((prev) => ({
        ...prev,
        studio: {
          ...prev.studio,
          chat: [
            ...prev.studio.chat,
            {
              id: `chat-${Date.now()}`,
              senderName: user.name.split(' ')[0],
              senderInstrument: user.mainInstrument,
              text: text.trim(),
              timestamp,
            },
          ],
        },
      }));
    },
    [user]
  );

  const sendStudioInvite = useCallback(
    (email: string, role: StudioRole) => {
      if (!email.trim()) return;
      setLocal((prev) => ({
        ...prev,
        studio: {
          ...prev.studio,
          invites: [
            {
              id: `inv-${Date.now()}`,
              email: email.trim(),
              role,
              status: 'pending',
              sentAt: 'Agora mesmo',
            },
            ...prev.studio.invites,
          ],
        },
      }));
      showToast(`Convite enviado para ${email.trim()}.`);
    },
    [showToast]
  );

  const acceptInviteDemo = useCallback(
    (inviteId: string) => {
      setLocal((prev) => {
        const inv = prev.studio.invites.find((i) => i.id === inviteId);
        if (!inv) return prev;
        const nameGuess = inv.email.split('@')[0].split('.')[0];
        const capName = nameGuess.charAt(0).toUpperCase() + nameGuess.slice(1);
        return {
          ...prev,
          studio: {
            ...prev.studio,
            invites: prev.studio.invites.filter((i) => i.id !== inviteId),
            members: [
              ...prev.studio.members,
              {
                id: `mem-${Date.now()}`,
                name: capName,
                email: inv.email,
                role: inv.role,
                instrument: 'teclado',
                initials: capName.slice(0, 2).toUpperCase(),
                online: true,
              },
            ],
          },
        };
      });
      showToast('Convite aceito! Integrante adicionado ao Studio.');
    },
    [showToast]
  );

  const resendInvite = useCallback(
    (inviteId: string) => {
      setLocal((prev) => ({
        ...prev,
        studio: {
          ...prev.studio,
          invites: prev.studio.invites.map((i) =>
            i.id === inviteId ? { ...i, sentAt: 'Reenviado agora' } : i
          ),
        },
      }));
      showToast('Convite reenviado.');
    },
    [showToast]
  );

  const cancelInvite = useCallback(
    (inviteId: string) => {
      setLocal((prev) => ({
        ...prev,
        studio: {
          ...prev.studio,
          invites: prev.studio.invites.filter((i) => i.id !== inviteId),
        },
      }));
      showToast('Convite cancelado.');
    },
    [showToast]
  );

  const updateMemberRole = useCallback((memberId: string, role: StudioRole) => {
    setLocal((prev) => ({
      ...prev,
      studio: {
        ...prev.studio,
        members: prev.studio.members.map((m) => (m.id === memberId ? { ...m, role } : m)),
      },
    }));
  }, []);

  const updateStudioSettings = useCallback(
    (name: string, description: string) => {
      setLocal((prev) => ({
        ...prev,
        studio: {
          ...prev.studio,
          name: name.trim() || prev.studio.name,
          description: description.trim(),
        },
      }));
      showToast('Configurações do Studio salvas.');
    },
    [showToast]
  );

  const submitReport = useCallback(
    (songId: string, reason: ModerationReport['reason'], details: string) => {
      const song = getSongById(songId);
      const report: ModerationReport = {
        id: `rep-${Date.now()}`,
        songId,
        songTitle: song?.title || 'Música',
        reason,
        details: details.trim(),
        createdAt: new Date().toISOString(),
      };
      setLocal((prev) => ({ ...prev, reports: [report, ...prev.reports] }));
      if (auth.currentUser) {
        void setDoc(doc(db, 'reports', report.id), {
          ...report,
          reporterId: auth.currentUser.uid,
        }).catch((err) => handleFirestoreError(err, OperationType.WRITE, `reports/${report.id}`));
      }
      showToast('Solicitação enviada para a equipe de moderação.');
    },
    [getSongById, showToast]
  );

  const recordListeningProgress = useCallback(
    (songId: string, sec: number, duration: number, formatLabel: string) => {
      setLocal((prev) => {
        const filtered = prev.history.filter((h) => h.songId !== songId);
        return {
          ...prev,
          history: [
            {
              songId,
              progressSec: Math.min(sec, duration),
              durationSec: duration,
              formatLabel,
              lastPlayedAt: 'Agora',
            },
            ...filtered,
          ].slice(0, 12),
        };
      });
    },
    []
  );

  const startTrackAudio = useCallback((song: Song, volume: number, muted: boolean, transpose: number) => {
    if (song.previewUrl) {
      audioEngine.playPreviewStream(song.previewUrl, volume, muted);
      return true;
    }
    audioEngine.stopPreviewStream();
    audioEngine.setVolume(volume, muted);
    const firstChord = song.audioDemoPattern?.[0] || song.originalKey || 'G';
    audioEngine.playChord(transposeChord(firstChord, transpose), 1.4);
    return false;
  }, []);

  const playSong = useCallback(
    (
      songId: string,
      options?: { queueIds?: string[]; queueLabel?: string; instrument?: InstrumentType; transpose?: number }
    ) => {
      const song = getSongById(songId);
      if (!song) return;
      const queue = options?.queueIds && options.queueIds.length > 0 ? options.queueIds : [songId];
      const idx = Math.max(0, queue.indexOf(songId));
      const inst = options?.instrument || player.activeInstrument || local.preferences.defaultInstrument;
      const transpose = options?.transpose ?? 0;

      const usingRealStream = startTrackAudio(song, player.volume, player.muted, transpose);
      const effectiveDuration = usingRealStream ? 30 : song.durationSec || 240;

      setPlayer((prev) => ({
        ...prev,
        currentSongId: songId,
        queueSongIds: queue,
        queueIndex: idx,
        queueLabel: options?.queueLabel || song.album || 'Reprodução',
        isPlaying: true,
        currentTimeSec: 0,
        durationSec: effectiveDuration,
        activeInstrument: inst,
        transposeSteps: transpose,
      }));

      beatStepRef.current = 1;
      recordListeningProgress(songId, 1, effectiveDuration, usingRealStream ? 'Áudio Oficial' : 'Cifra');

      // Also enrich details (real previewUrl, lyrics, YouTube) in background if missing
      if (!song.previewUrl && !song.isAuthorial) {
        void ensureSongDetails(songId).then((enriched) => {
          if (enriched?.previewUrl) {
            audioEngine.playPreviewStream(enriched.previewUrl, player.volume, player.muted);
          }
        });
      }
    },
    [
      getSongById,
      player.activeInstrument,
      player.volume,
      player.muted,
      local.preferences.defaultInstrument,
      startTrackAudio,
      recordListeningProgress,
      ensureSongDetails,
    ]
  );

  const playPlaylist = useCallback(
    (playlistId: string) => {
      const pl = local.playlists.find((p) => p.id === playlistId);
      if (!pl || pl.songIds.length === 0) {
        showToast('Esta playlist ainda está vazia.');
        return;
      }
      playSong(pl.songIds[0], { queueIds: pl.songIds, queueLabel: pl.title });
    },
    [local.playlists, playSong, showToast]
  );

  const togglePlayPause = useCallback(() => {
    setPlayer((prev) => {
      if (!prev.currentSongId) return prev;
      const song = getSongById(prev.currentSongId);
      const nextPlaying = !prev.isPlaying;
      if (nextPlaying && song) {
        startTrackAudio(song, prev.volume, prev.muted, prev.transposeSteps);
      } else {
        audioEngine.pausePreviewStream();
      }
      return { ...prev, isPlaying: nextPlaying };
    });
  }, [getSongById, startTrackAudio]);

  const seekTo = useCallback((sec: number) => {
    audioEngine.seekPreviewStream(sec);
    setPlayer((prev) => ({
      ...prev,
      currentTimeSec: Math.max(0, Math.min(sec, prev.durationSec)),
    }));
  }, []);

  const nextTrack = useCallback(() => {
    setPlayer((prev) => {
      if (prev.queueSongIds.length === 0) return prev;
      let nextIdx = prev.queueIndex + 1;
      if (prev.shuffle && prev.queueSongIds.length > 1) {
        nextIdx = Math.floor(Math.random() * prev.queueSongIds.length);
      } else if (nextIdx >= prev.queueSongIds.length) {
        if (prev.repeat === 'all') nextIdx = 0;
        else {
          audioEngine.stopPreviewStream();
          return { ...prev, isPlaying: false, currentTimeSec: 0 };
        }
      }
      const nextId = prev.queueSongIds[nextIdx];
      const song = getSongById(nextId);
      if (!song) return prev;
      const usingStream = startTrackAudio(song, prev.volume, prev.muted, prev.transposeSteps);
      return {
        ...prev,
        currentSongId: nextId,
        queueIndex: nextIdx,
        currentTimeSec: 0,
        durationSec: usingStream ? 30 : song.durationSec || 240,
        isPlaying: true,
      };
    });
  }, [getSongById, startTrackAudio]);

  const prevTrack = useCallback(() => {
    setPlayer((prev) => {
      if (prev.currentTimeSec > 4) {
        audioEngine.seekPreviewStream(0);
        return { ...prev, currentTimeSec: 0 };
      }
      if (prev.queueSongIds.length === 0) return prev;
      const prevIdx = prev.queueIndex > 0 ? prev.queueIndex - 1 : prev.queueSongIds.length - 1;
      const prevId = prev.queueSongIds[prevIdx];
      const song = getSongById(prevId);
      if (!song) return prev;
      const usingStream = startTrackAudio(song, prev.volume, prev.muted, prev.transposeSteps);
      return {
        ...prev,
        currentSongId: prevId,
        queueIndex: prevIdx,
        currentTimeSec: 0,
        durationSec: usingStream ? 30 : song.durationSec || 240,
        isPlaying: true,
      };
    });
  }, [getSongById, startTrackAudio]);

  const setVolume = useCallback((vol: number) => {
    setPlayer((prev) => {
      audioEngine.setVolume(vol, prev.muted);
      return { ...prev, volume: vol };
    });
  }, []);

  const toggleMute = useCallback(() => {
    setPlayer((prev) => {
      const muted = !prev.muted;
      audioEngine.setVolume(prev.volume, muted);
      return { ...prev, muted };
    });
  }, []);

  const toggleShuffle = useCallback(() => {
    setPlayer((prev) => ({ ...prev, shuffle: !prev.shuffle }));
  }, []);

  const cycleRepeat = useCallback(() => {
    setPlayer((prev) => {
      const next: PlayerState['repeat'] = prev.repeat === 'off' ? 'all' : prev.repeat === 'all' ? 'one' : 'off';
      return { ...prev, repeat: next };
    });
  }, []);

  const setPlayerInstrument = useCallback((inst: InstrumentType) => {
    setPlayer((prev) => ({ ...prev, activeInstrument: inst }));
  }, []);

  const setPlayerTranspose = useCallback((steps: number) => {
    setPlayer((prev) => ({ ...prev, transposeSteps: steps }));
  }, []);

  // Playback progress & fallback chord interval
  useEffect(() => {
    if (!player.isPlaying || !player.currentSongId) return;
    const song = getSongById(player.currentSongId);
    if (!song) return;

    const tick = window.setInterval(() => {
      setPlayer((prev) => {
        if (!prev.isPlaying) return prev;
        const nextTime = prev.currentTimeSec + 1;
        if (nextTime >= prev.durationSec) {
          if (prev.repeat === 'one') {
            audioEngine.seekPreviewStream(0);
            return { ...prev, currentTimeSec: 0 };
          }
          const hasNext = prev.queueIndex + 1 < prev.queueSongIds.length || prev.repeat === 'all';
          if (hasNext && prev.queueSongIds.length > 0) {
            const nextIdx = (prev.queueIndex + 1) % prev.queueSongIds.length;
            const nextId = prev.queueSongIds[nextIdx];
            const nextSong = getSongById(nextId);
            if (nextSong) {
              const usingStream = startTrackAudio(nextSong, prev.volume, prev.muted, prev.transposeSteps);
              return {
                ...prev,
                currentSongId: nextId,
                queueIndex: nextIdx,
                currentTimeSec: 0,
                durationSec: usingStream ? 30 : nextSong.durationSec || 240,
              };
            }
          }
          audioEngine.stopPreviewStream();
          return { ...prev, isPlaying: false, currentTimeSec: 0 };
        }

        // Only synthesize chord pulses if there is NO real audio preview stream playing
        if (
          !song.previewUrl &&
          !audioEngine.isPlayingStream() &&
          nextTime % 3 === 0 &&
          song.audioDemoPattern &&
          song.audioDemoPattern.length > 0
        ) {
          const chordIdx = beatStepRef.current % song.audioDemoPattern.length;
          beatStepRef.current += 1;
          const chord = transposeChord(song.audioDemoPattern[chordIdx], prev.transposeSteps);
          audioEngine.playChord(chord, 2.6);
        }

        return { ...prev, currentTimeSec: nextTime };
      });
    }, 1000);

    return () => window.clearInterval(tick);
  }, [player.isPlaying, player.currentSongId, getSongById, startTrackAudio]);

  useEffect(() => {
    if (!player.currentSongId || player.currentTimeSec === 0) return;
    if (player.currentTimeSec % 5 === 0) {
      const song = getSongById(player.currentSongId);
      if (song) {
        recordListeningProgress(
          player.currentSongId,
          player.currentTimeSec,
          player.durationSec,
          song.previewUrl ? 'Áudio Oficial' : 'Cifra'
        );
      }
    }
  }, [player.currentSongId, player.currentTimeSec, player.durationSec, getSongById, recordListeningProgress]);

  const value: StudioContextValue = {
    user,
    googlePhotoURL,
    authReady,
    isVisitor: !user,
    preferences: local.preferences,
    t,
    route,
    navigate,
    artists,
    allSongs,
    visibleSongs,
    loadingCharts,
    playlists: local.playlists,
    personalPlaylists,
    studioPlaylists,
    favoriteSongIds: user ? local.favoriteSongIds : [],
    followedArtistIds: user ? local.followedArtistIds : [],
    history: local.history,
    studio: local.studio,
    reports: local.reports,
    player,
    toastMessage,
    showToast,
    authModalOpen,
    setAuthModalOpen,
    playlistModalSongId,
    setPlaylistModalSongId,
    studioModalSongId,
    setStudioModalSongId,
    reportModalSongId,
    setReportModalSongId,
    registerExternalArtist,
    registerExternalSong,
    ensureSongDetails,
    loadingSongDetailsId,
    signInWithGoogle,
    signInCustom,
    switchToVisitor,
    updateProfile,
    requireAuth,
    updatePreferences,
    toggleFavorite,
    toggleFollowArtist,
    getArtistById,
    getSongById,
    createPlaylist,
    updatePlaylist,
    deletePlaylist,
    addSongToPlaylist,
    removeSongFromPlaylist,
    moveSongInPlaylist,
    saveAuthorialSong,
    deleteAuthorialSong,
    createSession,
    deleteSession,
    addSongToSession,
    removeSongFromSession,
    addStudioNote,
    sendChatMessage,
    sendStudioInvite,
    acceptInviteDemo,
    resendInvite,
    cancelInvite,
    updateMemberRole,
    updateStudioSettings,
    submitReport,
    playSong,
    playPlaylist,
    togglePlayPause,
    seekTo,
    nextTrack,
    prevTrack,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    setPlayerInstrument,
    setPlayerTranspose,
  };

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
};

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used within StudioProvider');
  return ctx;
}
