import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AppPreferences,
  AppRoute,
  Artist,
  CloudStudioInvite,
  InstrumentType,
  ListeningEntry,
  ModerationReport,
  PlaybackDeviceEntry,
  PlaybackDeviceType,
  PlaybackSyncSnapshot,
  PlayerState,
  PlanTier,
  Playlist,
  SessionMode,
  Song,
  Studio,
  StudioChatNotification,
  StudioMember,
  StudioRole,
  UserProfile,
} from '../types/studio';
import {
  INITIAL_ARTISTS,
  INITIAL_HISTORY,
  INITIAL_PLAYLISTS,
  INITIAL_SONGS,
} from '../data/catalogData';
import { TRANSLATIONS, TranslationDictionary } from '../i18n/translations';
import { audioEngine, PadTexture } from '../utils/audioEngine';
import {
  auth,
  createGoogleProvider,
  db,
  ensureAuthPersistence,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  apiSongToSong,
  applyHarmonicChordsToSections,
  buildCompleteArrangements,
  fetchCharts,
  fetchRealSongDetails,
  getTemplateForKey,
} from '../services/musicApi';
import { findVerifiedSongChart, mapVerifiedChordsToSections } from '../data/verifiedChords';
import { youtubePlayer } from '../utils/youtubePlayer';
import { previewPlayer } from '../utils/previewPlayer';
import { attachSyncedTimestampsToSections } from '../utils/lyricsSync';
import {
  buildTvSongSnapshot,
  buildTvWsUrl,
  makeTvCommandId,
  snapshotToTvSong,
  TvCastCommandPayload,
  TvRoomState,
  TvServerMessage,
} from '../utils/tvCastClient';
import {
  getPlanLabel,
  PLAN_QUOTAS,
  PlanQuotaConfig,
} from '../utils/plans';

const STORAGE_KEY = 'studio_app_state_v4';
const LEGACY_STORAGE_KEY = 'studio_app_state_v3';
const ROUTE_STORAGE_KEY = 'synora_last_route_v1';
const RECENT_SEARCHES_KEY = 'synora_recent_searches_v1';
const OFFLINE_STAGE_KEY = 'synora_offline_stage_v1';
const DEVICE_ID_STORAGE_KEY = 'synora_device_id_v1';
const AUTH_SESSION_MS_KEY = 'synora_auth_session_ms_v1';
const TV_CAST_ROOM_STORAGE_KEY = 'synora_tv_cast_room_v1';
export const TV_CAST_DEVICE_ID = 'tv-cast';

function getStoredAuthSessionMs(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = Number(window.localStorage.getItem(AUTH_SESSION_MS_KEY) || '0');
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  } catch {
    return 0;
  }
}

function stampAuthSessionMs(ms = Date.now()): number {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(AUTH_SESSION_MS_KEY, String(ms));
    } catch {
      // ignore storage errors
    }
  }
  return ms;
}

function clearAuthSessionMs(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(AUTH_SESSION_MS_KEY);
  } catch {
    // ignore storage errors
  }
}

function detectBrowserLabel(ua: string): string {
  if (/Edg\//i.test(ua)) return 'Edge';
  if (/OPR\//i.test(ua) || /Opera/i.test(ua)) return 'Opera';
  if (/Firefox\//i.test(ua) || /FxiOS/i.test(ua)) return 'Firefox';
  if (/CriOS/i.test(ua) || (/Chrome\//i.test(ua) && !/Edg\//i.test(ua) && !/OPR\//i.test(ua))) {
    return 'Chrome';
  }
  if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) return 'Safari';
  return 'Navegador';
}

function detectLocalDevice(): PlaybackDeviceEntry {
  if (typeof window === 'undefined') {
    return { id: 'dev-desktop-default', name: 'Computador', type: 'desktop', lastSeenMs: Date.now() };
  }
  let storedId = '';
  try {
    const raw = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY) || '';
    if (/^[a-zA-Z0-9_-]{4,64}$/.test(raw)) storedId = raw;
  } catch {
    // ignore storage errors
  }
  const ua = navigator.userAgent || '';
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const type: PlaybackDeviceType = isMobile ? 'mobile' : 'desktop';
  const browser = detectBrowserLabel(ua);
  let osName = 'Computador';
  if (/iPhone/i.test(ua)) osName = 'iPhone';
  else if (/iPad/i.test(ua)) osName = 'iPad';
  else if (/Android/i.test(ua)) osName = 'Android';
  else if (isMobile) osName = 'Celular';
  else if (/Macintosh|Mac OS X/i.test(ua)) osName = 'Mac';
  else if (/Windows/i.test(ua)) osName = 'Windows';
  else if (/Linux/i.test(ua)) osName = 'Linux';

  const name = `${osName} · ${browser}`.slice(0, 80);

  if (!storedId) {
    const rand = Math.random().toString(36).slice(2, 8);
    storedId = `dev-${type}-${rand}`;
    try {
      window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, storedId);
    } catch {
      // ignore storage errors
    }
  }
  return {
    id: storedId,
    name,
    type,
    lastSeenMs: Date.now(),
  };
}

function buildCompactSongSnapshot(song: Song): PlaybackSyncSnapshot {
  const snap: PlaybackSyncSnapshot = {
    id: String(song.id || '').slice(0, 128),
    title: String(song.title || 'Música').slice(0, 140),
    artistId: String(song.artistId || 'artist-synora').slice(0, 128),
    artistName: String(song.artistName || 'Artista').slice(0, 120),
    album: String(song.album || 'Single').slice(0, 120),
    genre: song.genre || 'Outro',
    originalKey: String(song.originalKey || 'C').slice(0, 16),
    bpm: Math.max(1, Math.min(500, Math.round(Number(song.bpm) || 120))),
    durationSec: Math.max(0, Math.min(14400, Math.round(Number(song.durationSec) || 240))),
    coverAccent: String(song.coverAccent || '#7C3AED').slice(0, 24),
    youtubeEmbedAllowed: song.youtubeEmbedAllowed !== false,
  };
  if (song.coverImage && !song.coverImage.startsWith('data:') && song.coverImage.length <= 900) {
    snap.coverImage = song.coverImage;
  }
  if (song.youtubeId && song.youtubeId.length <= 64) {
    snap.youtubeId = song.youtubeId;
  }
  if (Array.isArray(song.youtubeFallbackIds) && song.youtubeFallbackIds.length > 0) {
    snap.youtubeFallbackIds = song.youtubeFallbackIds
      .filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 64)
      .slice(0, 3);
  }
  return snap;
}

function snapshotToSong(snap: PlaybackSyncSnapshot): Song {
  return {
    id: snap.id,
    title: snap.title,
    artistId: snap.artistId,
    artistName: snap.artistName,
    album: snap.album,
    genre: snap.genre || 'Outro',
    originalKey: snap.originalKey || 'C',
    bpm: snap.bpm || 120,
    durationSec: snap.durationSec || 240,
    coverAccent: snap.coverAccent || '#7C3AED',
    coverImage: snap.coverImage,
    youtubeId: snap.youtubeId,
    youtubeEmbedAllowed: snap.youtubeEmbedAllowed ?? true,
    youtubeFallbackIds: snap.youtubeFallbackIds,
    accessCount: 1,
    sections: [],
    arrangements: {},
    createdAt: new Date().toISOString().slice(0, 10),
  };
}

const VALID_EXPLORE_TABS = new Set(['all', 'artists', 'songs', 'bands', 'albums', 'playlists']);
const VALID_STUDIO_TABS = new Set(['sessions', 'playlists', 'chat', 'members', 'settings']);
const VALID_LIBRARY_TABS = new Set(['playlists', 'favorites', 'history']);
const VALID_INSTRUMENTS = new Set<InstrumentType>([
  'voz',
  'violao',
  'guitarra',
  'teclado',
  'baixo',
  'violino',
  'cavaquinho',
]);

function serializeRouteToHash(r: AppRoute): string {
  const params = new URLSearchParams();
  switch (r.page) {
    case 'home':
      return '#home';
    case 'explore':
      if (r.query) params.set('q', r.query);
      if (r.tab && r.tab !== 'all') params.set('tab', r.tab);
      return `#explore${params.toString() ? `?${params.toString()}` : ''}`;
    case 'artist':
      return `#artist/${encodeURIComponent(r.artistId)}`;
    case 'song':
      if (r.instrument) params.set('inst', r.instrument);
      if (r.fromStudioId) params.set('studio', r.fromStudioId);
      if (r.fromSessionId) params.set('session', r.fromSessionId);
      return `#song/${encodeURIComponent(r.songId)}${params.toString() ? `?${params.toString()}` : ''}`;
    case 'studio':
      if (r.tab && r.tab !== 'sessions') params.set('tab', r.tab);
      return `#studio${params.toString() ? `?${params.toString()}` : ''}`;
    case 'create':
      if (r.editSongId) params.set('edit', r.editSongId);
      return `#create${params.toString() ? `?${params.toString()}` : ''}`;
    case 'library':
      if (r.tab && r.tab !== 'playlists') params.set('tab', r.tab);
      return `#library${params.toString() ? `?${params.toString()}` : ''}`;
    case 'profile':
      return '#profile';
    case 'settings':
      return '#settings';
    case 'about':
      return '#about';
    case 'remote':
      return '#remote';
    case 'tv':
      return '#remote';
    default:
      return '#home';
  }
}

function parseRouteFromHash(hash: string): AppRoute | null {
  const cleaned = hash.replace(/^#\/?/, '').trim();
  if (!cleaned) return null;
  const [pathPart, queryPart = ''] = cleaned.split('?');
  const segments = pathPart.split('/').filter(Boolean);
  const page = segments[0];
  const params = new URLSearchParams(queryPart);

  switch (page) {
    case 'home':
      return { page: 'home' };
    case 'explore': {
      const q = params.get('q') || undefined;
      const tabRaw = params.get('tab') || undefined;
      const tab = tabRaw && VALID_EXPLORE_TABS.has(tabRaw) ? (tabRaw as AppRoute & { page: 'explore' } extends { tab?: infer T } ? T : never) : undefined;
      return { page: 'explore', query: q, tab };
    }
    case 'artist': {
      const artistId = segments[1] ? decodeURIComponent(segments[1]) : '';
      return artistId ? { page: 'artist', artistId } : { page: 'explore' };
    }
    case 'song': {
      const songId = segments[1] ? decodeURIComponent(segments[1]) : '';
      if (!songId) return { page: 'explore' };
      const instRaw = params.get('inst') as InstrumentType | null;
      const instrument = instRaw && VALID_INSTRUMENTS.has(instRaw) ? instRaw : undefined;
      const fromStudioId = params.get('studio') || undefined;
      const fromSessionId = params.get('session') || undefined;
      return { page: 'song', songId, instrument, fromStudioId, fromSessionId };
    }
    case 'studio': {
      const tabRaw = params.get('tab') || undefined;
      const tab = tabRaw && VALID_STUDIO_TABS.has(tabRaw) ? (tabRaw as 'sessions' | 'playlists' | 'chat' | 'members' | 'settings') : undefined;
      return { page: 'studio', tab };
    }
    case 'create': {
      const editSongId = params.get('edit') || undefined;
      return { page: 'create', editSongId };
    }
    case 'library': {
      const tabRaw = params.get('tab') || undefined;
      const tab = tabRaw && VALID_LIBRARY_TABS.has(tabRaw) ? (tabRaw as 'playlists' | 'favorites' | 'history') : undefined;
      return { page: 'library', tab };
    }
    case 'profile':
      return { page: 'profile' };
    case 'settings':
      return { page: 'settings' };
    case 'about':
      return { page: 'about' };
    case 'remote':
    case 'tv':
      return { page: 'remote' };
    default:
      return null;
  }
}

function loadInitialRoute(): AppRoute {
  if (typeof window === 'undefined') return { page: 'home' };
  const fromHash = parseRouteFromHash(window.location.hash);
  if (fromHash) return fromHash;
  try {
    const stored = window.sessionStorage.getItem(ROUTE_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as AppRoute;
      if (parsed && typeof parsed.page === 'string') {
        const nextHash = serializeRouteToHash(parsed);
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${nextHash}`);
        return parsed;
      }
    }
  } catch {
    // ignore sessionStorage errors
  }
  return { page: 'home' };
}

function loadRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 5);
  } catch {
    return [];
  }
}

function loadOfflineStageCache(): Record<string, Song> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(OFFLINE_STAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, Song>) : {};
  } catch {
    return {};
  }
}

interface PersistedLocalState {
  preferences: AppPreferences;
  savedSongs: Record<string, Song>;
  savedArtists: Record<string, Artist>;
  playlists: Playlist[];
  favoriteSongIds: string[];
  followedArtistIds: string[];
  history: ListeningEntry[];
  studios: Studio[];
  activeStudioId: string | null;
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

function userParticipatesInStudio(studio: Studio, user: UserProfile | null): boolean {
  if (!user) return false;
  if (studio.ownerId === user.id) return true;
  if (Array.isArray(studio.memberUids) && studio.memberUids.includes(user.id)) return true;
  const userEmail = user.email?.trim().toLowerCase();
  return studio.members.some(
    (m) =>
      m.uid === user.id ||
      m.id === user.id ||
      m.id === `mem-${user.id}` ||
      (userEmail && m.email?.trim().toLowerCase() === userEmail)
  );
}

function getStudioMemberRole(studio: Studio | null, user: UserProfile | null): StudioRole | null {
  if (!studio || !user) return null;
  if (studio.ownerId === user.id) return 'admin';
  if (studio.memberRoles && studio.memberRoles[user.id]) {
    return studio.memberRoles[user.id];
  }
  const userEmail = user.email?.trim().toLowerCase();
  const matched = studio.members.find(
    (m) =>
      m.uid === user.id ||
      m.id === user.id ||
      m.id === `mem-${user.id}` ||
      (userEmail && m.email?.trim().toLowerCase() === userEmail)
  );
  if (matched) return matched.role;
  if (Array.isArray(studio.memberUids) && studio.memberUids.includes(user.id)) {
    return 'viewer';
  }
  return null;
}

function buildMemberRolesMap(st: Studio, ownerId: string): Record<string, StudioRole> {
  const map: Record<string, StudioRole> = { [ownerId]: 'admin' };
  for (const m of st.members) {
    const uid = m.uid || (m.id.startsWith('mem-') ? m.id.slice(4) : '');
    if (uid && /^[a-zA-Z0-9_\-]+$/.test(uid)) {
      map[uid] = uid === ownerId ? 'admin' : m.role;
    }
  }
  return map;
}

function stripResolvedStudioInvites(
  st: Studio,
  resolvedInviteIds?: Set<string>
): Studio['invites'] {
  const activeEmails = new Set(
    st.members.map((m) => m.email?.trim().toLowerCase()).filter(Boolean)
  );
  return (st.invites || []).filter((inv) => {
    if (inv.status && inv.status !== 'pending') return false;
    if (resolvedInviteIds && resolvedInviteIds.has(inv.id)) return false;
    if (inv.email && activeEmails.has(inv.email.trim().toLowerCase())) return false;
    return true;
  });
}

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
        studios: Array.isArray(parsed.studios) ? parsed.studios : [],
        activeStudioId: parsed.activeStudioId || null,
        reports: parsed.reports || [],
        localUserOverride: parsed.localUserOverride || null,
      };
    }

    // One-time migration from v3: preserve user library/preferences while dropping unowned demo studio
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw) as Partial<PersistedLocalState> & { studio?: Studio };
      const cleanedPlaylists = (parsed.playlists || INITIAL_PLAYLISTS).filter(
        (p) => p.studioId !== 'studio-louvor' && p.id !== 'pl-studio-set'
      );
      return {
        preferences: { ...DEFAULT_PREFERENCES, ...(parsed.preferences || {}) },
        savedSongs: parsed.savedSongs || {},
        savedArtists: parsed.savedArtists || {},
        playlists: cleanedPlaylists,
        favoriteSongIds: parsed.favoriteSongIds || ['song-emaus', 'song-tempo-perdido'],
        followedArtistIds: parsed.followedArtistIds || ['artist-morada', 'artist-legiao'],
        history: parsed.history || INITIAL_HISTORY,
        studios: [],
        activeStudioId: null,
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
    studios: [],
    activeStudioId: null,
    reports: [],
    localUserOverride: null,
  };
}

export interface PlaylistBatchTarget {
  title: string;
  subtitle?: string;
  songIds: string[];
  coverImage?: string;
}

interface StudioContextValue {
  user: UserProfile | null;
  googlePhotoURL: string | null;
  authReady: boolean;
  isVisitor: boolean;
  planTier: PlanTier;
  isPro: boolean;
  planQuotas: PlanQuotaConfig;
  upgradeModalOpen: boolean;
  upgradeModalReason: string | null;
  openUpgradeModal: (reason?: string) => void;
  closeUpgradeModal: () => void;
  offlineStageSongIds: string[];
  toggleOfflineStageSong: (songId: string) => void;
  getOfflineCachedSong: (songId: string) => Song | undefined;
  preferences: AppPreferences;
  t: TranslationDictionary;
  route: AppRoute;
  navigate: (next: AppRoute) => void;
  presentationMode: boolean;
  setPresentationMode: (open: boolean) => void;
  openPresentationMode: (songId: string, instrument?: InstrumentType) => void;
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
  studios: Studio[];
  studio: Studio | null;
  activeStudioRole: StudioRole | null;
  getUserRoleInStudio: (studioId: string) => StudioRole | null;
  reports: ModerationReport[];
  player: PlayerState;
  toastMessage: string | null;
  showToast: (msg: string, durationMs?: number) => void;
  chatToast: StudioChatNotification | null;
  dismissChatToast: () => void;
  chatNotifications: StudioChatNotification[];
  markChatNotificationsRead: (studioId?: string) => void;
  clearChatNotifications: () => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  authError: string | null;
  setAuthError: (err: string | null) => void;
  playlistModalSongId: string | null;
  setPlaylistModalSongId: (songId: string | null) => void;
  playlistModalBatch: PlaylistBatchTarget | null;
  setPlaylistModalBatch: (target: PlaylistBatchTarget | null) => void;
  studioModalSongId: string | null;
  setStudioModalSongId: (songId: string | null) => void;
  reportModalSongId: string | null;
  setReportModalSongId: (songId: string | null) => void;
  unavailableSong: { title: string; artistName: string } | null;
  setUnavailableSong: (song: { title: string; artistName: string } | null) => void;

  // Search History (Last 5)
  recentSearches: string[];
  addRecentSearch: (term: string) => void;
  removeRecentSearch: (term: string) => void;
  clearRecentSearches: () => void;

  // Real Catalog Integration
  registerExternalArtist: (artist: Artist) => void;
  registerExternalSong: (song: Song) => void;
  ensureSongDetails: (songId: string) => Promise<Song | undefined>;
  applyCustomSongLyrics: (
    songId: string,
    candidate: {
      trackName: string;
      artistName: string;
      lyricsSynced: boolean;
      sections: Song['sections'];
    }
  ) => void;
  loadingSongDetailsId: string | null;

  // Auth & Profile
  signingIn: boolean;
  sessionMode: SessionMode;
  setAccountSessionMode: (mode: SessionMode) => Promise<void>;
  disconnectSessionDevice: (targetDeviceId: string) => Promise<void>;
  disconnectOtherSessions: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithGoogleRedirect: () => Promise<void>;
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
  createPlaylist: (
    title: string,
    description: string,
    initialSongIds?: string[],
    studioId?: string,
    coverImage?: string
  ) => Playlist | null;
  updatePlaylist: (
    playlistId: string,
    patch: Partial<Pick<Playlist, 'title' | 'description' | 'coverImage'>>
  ) => void;
  deletePlaylist: (playlistId: string) => void;
  addSongToPlaylist: (playlistId: string, songId: string) => void;
  addSongsToPlaylist: (playlistId: string, songIds: string[]) => void;
  removeSongFromPlaylist: (playlistId: string, songId: string) => void;
  moveSongInPlaylist: (playlistId: string, index: number, direction: -1 | 1) => void;
  reorderPlaylistSongs: (playlistId: string, fromIndex: number, toIndex: number) => void;

  // Authorial songs
  saveAuthorialSong: (song: Omit<Song, 'id' | 'createdAt' | 'accessCount'>, existingId?: string) => Song | null;
  deleteAuthorialSong: (songId: string) => void;

  // Studio actions (strictly scoped to user's studios)
  selectStudio: (studioId: string) => void;
  createStudio: (name: string, description?: string, coverImage?: string) => Studio | null;
  deleteStudio: (studioId: string) => void;
  leaveStudio: (studioId: string) => void;
  createSession: (name: string, dateLabel: string) => { ok: boolean; error?: string };
  deleteSession: (sessionId: string) => void;
  addSongToSession: (sessionId: string, songId: string, targetKey?: string) => void;
  removeSongFromSession: (sessionId: string, songId: string) => void;
  moveSongInSession: (sessionId: string, index: number, direction: -1 | 1) => void;
  addStudioNote: (sessionId: string, content: string, songId?: string) => void;
  deleteStudioNote: (noteId: string) => void;
  sendChatMessage: (text: string) => void;
  deleteChatMessage: (messageId: string) => void;
  clearStudioChat: () => void;
  sendStudioInvite: (email: string, role: StudioRole) => Promise<{ inviteId: string; shareUrl: string } | null>;
  addMemberDirect: (name: string, email: string, instrument: InstrumentType, role: StudioRole) => void;
  removeStudioMember: (memberId: string) => void;
  acceptInviteDemo: (inviteId: string) => void;
  resendInvite: (inviteId: string) => void;
  cancelInvite: (inviteId: string) => void;
  updateMemberRole: (memberId: string, role: StudioRole) => void;
  updateStudioSettings: (name: string, description: string, coverImage?: string) => void;

  // In-App & Shareable-Link Studio Invitations
  incomingInvites: CloudStudioInvite[];
  pendingLinkInvite: CloudStudioInvite | null;
  pendingInviteToken: string | null;
  dismissPendingLinkInvite: () => void;
  acceptIncomingInvite: (invite: CloudStudioInvite) => Promise<void>;
  declineIncomingInvite: (invite: CloudStudioInvite) => Promise<void>;
  getInviteShareUrl: (invite: { id: string; token?: string }) => string;

  // Moderation & Missing Song Requests
  submitReport: (songId: string, reason: ModerationReport['reason'], details: string) => void;
  requestMissingSong: (title: string, artistName: string) => void;

  // Player controls & cross-device sync
  localDevice: PlaybackDeviceEntry;
  syncDevices: PlaybackDeviceEntry[];
  switchPlaybackDevice: (targetDeviceId?: string) => void;
  tvCastStatus: 'disconnected' | 'connecting' | 'connected' | 'error';
  tvCastRoomId: string | null;
  tvCastError: string | null;
  tvRoomState: TvRoomState | null;
  isCastingToTv: boolean;
  connectToTvRoom: (roomCode: string) => void;
  disconnectTvRoom: () => void;
  toggleTvLyrics: () => void;
  openTvReceiverView: () => void;
  playSong: (songId: string, options?: { queueIds?: string[]; queueLabel?: string; instrument?: InstrumentType; transpose?: number }) => void;
  playPlaylist: (playlistId: string) => void;
  playSongOnDevice: (
    songId: string,
    options?: { queueIds?: string[]; queueLabel?: string; instrument?: InstrumentType; transpose?: number },
    targetDeviceId?: string
  ) => void;
  playPlaylistOnDevice: (playlistId: string, targetDeviceId?: string) => void;
  syncPlaylistQueueToDevice: (playlistId: string, targetDeviceId?: string) => void;
  togglePlayPause: () => void;
  pausePlayback: () => void;
  stopAndClosePlayer: () => void;
  seekTo: (sec: number) => void;
  nextTrack: () => void;
  prevTrack: () => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setPlayerInstrument: (inst: InstrumentType) => void;
  setPlayerTranspose: (steps: number) => void;
  setLoopRange: (startSec: number | null, endSec: number | null) => void;
  padPlaying: boolean;
  padKey: string;
  padCustomKey: string | null;
  padTexture: PadTexture;
  padVolume: number;
  togglePad: (defaultRoot?: string, targetDeviceId?: string) => void;
  setPadKey: (rootNote: string, defaultRoot?: string, targetDeviceId?: string) => void;
  resetPadKey: (defaultRoot: string, targetDeviceId?: string) => void;
  setPadTexture: (texture: PadTexture, targetDeviceId?: string) => void;
  setPadVolume: (volume: number, targetDeviceId?: string) => void;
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

  const [route, setRoute] = useState<AppRoute>(loadInitialRoute);
  const [presentationMode, setPresentationMode] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(loadRecentSearches);
  const [offlineStageCache, setOfflineStageCache] = useState<Record<string, Song>>(loadOfflineStageCache);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeModalReason, setUpgradeModalReason] = useState<string | null>(null);
  const openUpgradeModal = useCallback((reason?: string) => {
    setUpgradeModalReason(reason || null);
    setUpgradeModalOpen(true);
  }, []);
  const closeUpgradeModal = useCallback(() => {
    setUpgradeModalOpen(false);
    setUpgradeModalReason(null);
  }, []);
  const [unavailableSong, setUnavailableSong] = useState<{ title: string; artistName: string } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [chatToast, setChatToast] = useState<StudioChatNotification | null>(null);
  const [chatNotifications, setChatNotifications] = useState<StudioChatNotification[]>([]);
  const [authModalOpen, setAuthModalOpenState] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const setAuthModalOpen = useCallback((open: boolean) => {
    setAuthModalOpenState(open);
    if (!open) setAuthError(null);
  }, []);
  const [playlistModalSongId, setPlaylistModalSongId] = useState<string | null>(null);
  const [playlistModalBatch, setPlaylistModalBatch] = useState<PlaylistBatchTarget | null>(null);
  const [studioModalSongId, setStudioModalSongId] = useState<string | null>(null);
  const [reportModalSongId, setReportModalSongId] = useState<string | null>(null);
  const [incomingInvites, setIncomingInvites] = useState<CloudStudioInvite[]>([]);
  const [pendingInviteToken, setPendingInviteToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const rawToken = new URLSearchParams(window.location.search).get('invite')?.trim() || '';
    return /^[a-zA-Z0-9_\-]+$/.test(rawToken) ? rawToken : null;
  });
  const [pendingLinkInvite, setPendingLinkInvite] = useState<CloudStudioInvite | null>(null);

  const planTier: PlanTier = 'pro';
  const isPro = true;
  const planQuotas = useMemo(() => PLAN_QUOTAS.pro, []);
  const offlineStageSongIds = useMemo(() => Object.keys(offlineStageCache), [offlineStageCache]);

  const [signingIn, setSigningIn] = useState(false);
  const signingInRef = useRef(false);
  const [sessionMode, setSessionMode] = useState<SessionMode>('multi');
  const sessionModeRef = useRef<SessionMode>('multi');
  const authSessionMsRef = useRef<number>(getStoredAuthSessionMs());
  const defaultInstrumentRef = useRef(local.preferences.defaultInstrument);
  defaultInstrumentRef.current = local.preferences.defaultInstrument;
  const localUserOverrideRef = useRef(local.localUserOverride);
  localUserOverrideRef.current = local.localUserOverride;

  const localDevice = useMemo(() => detectLocalDevice(), []);
  const [syncDevices, setSyncDevices] = useState<PlaybackDeviceEntry[]>(() => [localDevice]);
  const syncDevicesMapRef = useRef<Record<string, PlaybackDeviceEntry>>({
    [localDevice.id]: localDevice,
  });
  const lastSentCommandIdRef = useRef<string>('');
  const lastProcessedCommandIdRef = useRef<string>('');
  const registeredDeviceSessionRef = useRef<string>('');
  const seekSyncTimerRef = useRef<number | null>(null);
  const knownCloudPlaylistIdsRef = useRef<Set<string>>(new Set());

  const [tvCastRoomId, setTvCastRoomId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const fromQuery = new URLSearchParams(window.location.search).get('pairTv')?.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || '';
    if (fromQuery.length >= 4) return fromQuery.slice(0, 8);
    try {
      const saved = window.sessionStorage.getItem(TV_CAST_ROOM_STORAGE_KEY)?.trim().toUpperCase() || '';
      return saved.length >= 4 ? saved.slice(0, 8) : null;
    } catch {
      return null;
    }
  });
  const [tvCastStatus, setTvCastStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>(
    tvCastRoomId ? 'connecting' : 'disconnected'
  );
  const [tvCastError, setTvCastError] = useState<string | null>(null);
  const [tvRoomState, setTvRoomState] = useState<TvRoomState | null>(null);
  const tvCastRoomIdRef = useRef<string | null>(tvCastRoomId);
  tvCastRoomIdRef.current = tvCastRoomId;
  const tvRoomStateRef = useRef<TvRoomState | null>(tvRoomState);
  tvRoomStateRef.current = tvRoomState;
  const tvWsRef = useRef<WebSocket | null>(null);
  const tvPendingCommandsRef = useRef<TvCastCommandPayload[]>([]);
  const tvManualDisconnectRef = useRef<boolean>(false);
  const tvInitialJoinSyncedRef = useRef<boolean>(false);
  const tvIsRemoteUpdateRef = useRef<boolean>(false);

  const [player, setPlayer] = useState<PlayerState>({
    currentSongId: null,
    queueSongIds: [],
    queueIndex: 0,
    queueLabel: '',
    isPlaying: false,
    currentTimeSec: 0,
    durationSec: 0,
    volume: 0.75,
    muted: false,
    shuffle: false,
    repeat: 'off',
    activeInstrument: local.preferences.defaultInstrument,
    transposeSteps: 0,
    playbackMode: 'youtube',
    loopStartSec: null,
    loopEndSec: null,
    activeDeviceId: localDevice.id,
    activeDeviceName: localDevice.name,
    activeDeviceType: localDevice.type,
  });

  const playerRef = useRef<PlayerState>(player);
  playerRef.current = player;
  const [padPlaying, setPadPlaying] = useState(false);
  const [padKey, setPadKeyState] = useState('C');
  const [padCustomKey, setPadCustomKey] = useState<string | null>(null);
  const [padTexture, setPadTextureState] = useState<PadTexture>('warm');
  const [padVolume, setPadVolumeState] = useState(0.55);
  const padStateRef = useRef<{
    playing: boolean;
    key: string;
    customKey: string | null;
    texture: PadTexture;
    volume: number;
  }>({
    playing: false,
    key: 'C',
    customKey: null,
    texture: 'warm',
    volume: 0.55,
  });
  const lastYtSyncSongRef = useRef<string>('');
  const lastDurationSyncSongRef = useRef<string>('');
  const lastConfirmedPlayingSongRef = useRef<string>('');
  const lastRemoteStartRef = useRef<{ songId: string; atMs: number }>({ songId: '', atMs: 0 });
  const padVolumeSyncTimerRef = useRef<number | null>(null);
  const syncPlaybackToCloudRef = useRef<
    (
      nextState: PlayerState,
      override?: {
        targetDevice?: PlaybackDeviceEntry;
        commandId?: string;
        songOverride?: Song;
        padOverride?: { playing: boolean; key: string; texture: PadTexture; volume: number };
      }
    ) => void
  >(() => {});
  const ytFallbackRef = useRef<{ songId: string; candidates: string[]; index: number }>({
    songId: '',
    candidates: [],
    index: 0,
  });
  const advanceNextTrackRef = useRef<() => void>(() => {});
  const toastTimerRef = useRef<number | null>(null);
  const chatToastTimerRef = useRef<number | null>(null);
  const seenChatMsgIdsRef = useRef<Set<string>>(new Set());
  const primedStudioIdsRef = useRef<Set<string>>(new Set());
  const resolvedInviteIdsRef = useRef<Set<string>>(new Set());

  const isLoggedIn = Boolean(user);
  const isLoggedInRef = useRef<boolean>(isLoggedIn);
  isLoggedInRef.current = isLoggedIn;
  const prevLoggedInRef = useRef<boolean>(isLoggedIn);

  const showToast = useCallback((msg: string, durationMs = 3600) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), durationMs);
  }, []);

  const triggerChatNotification = useCallback((notif: StudioChatNotification) => {
    setChatNotifications((prev) => {
      if (prev.some((n) => n.id === notif.id)) return prev;
      return [notif, ...prev].slice(0, 20);
    });
    setChatToast(notif);
    if (chatToastTimerRef.current) window.clearTimeout(chatToastTimerRef.current);
    chatToastTimerRef.current = window.setTimeout(() => setChatToast(null), 5000);
  }, []);

  const dismissChatToast = useCallback(() => {
    if (chatToastTimerRef.current) window.clearTimeout(chatToastTimerRef.current);
    setChatToast(null);
  }, []);

  const markChatNotificationsRead = useCallback((studioId?: string) => {
    setChatNotifications((prev) =>
      prev.map((n) => (!studioId || n.studioId === studioId ? { ...n, read: true } : n))
    );
  }, []);

  const clearChatNotifications = useCallback(() => {
    setChatNotifications([]);
  }, []);

  const addRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [
        clean,
        ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, 5);
      try {
        window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  }, []);

  const removeRecentSearch = useCallback((term: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== term);
      try {
        window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    try {
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // ignore
    }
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

  // Complete pending Google redirect login if returning from OAuth redirect
  useEffect(() => {
    void ensureAuthPersistence().then(() =>
      getRedirectResult(auth)
        .then((cred) => {
          if (cred?.user) {
            authSessionMsRef.current = stampAuthSessionMs();
            setLocal((prev) => ({ ...prev, localUserOverride: null }));
            setAuthError(null);
            setAuthModalOpenState(false);
            showToast(`Conectado com Google: ${cred.user.displayName || cred.user.email}`);
          }
        })
        .catch((err) => {
          const fbErr = err as { code?: string; message?: string };
          const code = fbErr?.code || '';
          const host = typeof window !== 'undefined' ? window.location.hostname : '';
          if (code === 'auth/unauthorized-domain') {
            const msg = `Domínio "${host}" não autorizado no Firebase Authentication. Adicione-o em Firebase Console → Authentication → Settings → Authorized domains.`;
            setAuthError(msg);
            setAuthModalOpenState(true);
            showToast(msg);
          } else if (code && code !== 'auth/popup-closed-by-user') {
            const msg = `Falha no retorno do login Google (${code}).`;
            setAuthError(msg);
            showToast(msg);
          }
        })
    );
  }, [showToast]);

  // Firebase Auth listener: automatically pulls Google photoURL, displayName, email and syncs Firestore profile/library
  useEffect(() => {
    let active = true;
    let unsubAuth: (() => void) | null = null;

    void ensureAuthPersistence().finally(() => {
      if (!active) return;
      unsubAuth = onAuthStateChanged(auth, async (fbUser: FirebaseUser | null) => {
        if (!active) return;
        if (!fbUser) {
          knownCloudPlaylistIdsRef.current.clear();
          setGooglePhotoURL(null);
          setSessionMode('multi');
          sessionModeRef.current = 'multi';
          setUser(localUserOverrideRef.current || null);
          setAuthReady(true);
          return;
        }

        if (!authSessionMsRef.current) {
          const parsedSignIn = Date.parse(fbUser.metadata?.lastSignInTime || '');
          authSessionMsRef.current = stampAuthSessionMs(
            Number.isFinite(parsedSignIn) && parsedSignIn > 0 ? parsedSignIn : Date.now()
          );
        }

        setLocal((prev) => (prev.localUserOverride ? { ...prev, localUserOverride: null } : prev));
        setGooglePhotoURL(fbUser.photoURL || null);

        const initials = (fbUser.displayName || 'MS')
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || '')
          .join('');

        const initialTier: PlanTier = 'pro';
        let profile: UserProfile = {
          id: fbUser.uid,
          name: fbUser.displayName || 'Músico Synora',
          email: fbUser.email || '',
          bio: 'Músico conectado via conta Google na Synora.',
          mainInstrument: defaultInstrumentRef.current,
          avatarImage: fbUser.photoURL || undefined,
          initials: initials || 'MS',
          planTier: initialTier,
          planLabel: getPlanLabel(initialTier),
          joinedAt: new Date().toISOString().slice(0, 10),
          provider: 'google',
        };

        // Optimistically set authenticated Google profile immediately so slow networks/browsers never block login
        setUser(profile);
        setAuthReady(true);

        try {
          const userDocRef = doc(db, 'users', fbUser.uid);
          const snap = await getDoc(userDocRef);
          if (!active || auth.currentUser?.uid !== fbUser.uid) return;
          if (snap.exists()) {
            const data = snap.data() as Record<string, unknown>;
            const resolvedLabel = getPlanLabel('pro');
            profile = {
              ...profile,
              name: String(data.name || profile.name),
              bio: String(data.bio || profile.bio),
              mainInstrument: (data.mainInstrument as InstrumentType) || profile.mainInstrument,
              avatarImage: data.photoURL ? String(data.photoURL) : fbUser.photoURL || undefined,
              planTier: 'pro',
              planLabel: resolvedLabel,
            };
            setUser(profile);
          } else {
            await setDoc(userDocRef, {
              uid: fbUser.uid,
              name: profile.name,
              email: profile.email,
              photoURL: fbUser.photoURL || '',
              bio: profile.bio,
              mainInstrument: profile.mainInstrument,
              planTier: profile.planTier,
              planLabel: profile.planLabel,
              joinedAt: profile.joinedAt,
              provider: 'google',
              updatedAt: new Date().toISOString(),
            });
          }

          // Load persisted playlists, user library, authorial songs & studios where user participates
          const [plSnap, libSnap, authSongsSnap, ownedStudiosSnap, memberStudiosSnap] = await Promise.all([
            getDocs(query(collection(db, 'playlists'), where('ownerId', '==', fbUser.uid), limit(50))),
            getDoc(doc(db, 'userLibrary', fbUser.uid)),
            getDocs(query(collection(db, 'authorialSongs'), where('authorId', '==', fbUser.uid), limit(50))),
            getDocs(query(collection(db, 'studios'), where('ownerId', '==', fbUser.uid), limit(20))),
            getDocs(query(collection(db, 'studios'), where('memberUids', 'array-contains', fbUser.uid), limit(20))),
          ]);

          if (!active || auth.currentUser?.uid !== fbUser.uid) return;

          if (!plSnap.empty) {
            const cloudPlaylists = plSnap.docs.map((d) => {
              const raw = d.data() as Playlist;
              return { ...raw, id: raw.id || d.id };
            });
            knownCloudPlaylistIdsRef.current = new Set(cloudPlaylists.map((cp) => cp.id));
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

          const cloudStudioMap = new Map<string, Studio>();
          for (const docSnap of [...ownedStudiosSnap.docs, ...memberStudiosSnap.docs]) {
            const data = docSnap.data() as Studio;
            cloudStudioMap.set(docSnap.id, { ...data, id: data.id || docSnap.id });
          }
          const cloudStudios = Array.from(cloudStudioMap.values()).map((st) => ({
            ...st,
            invites: stripResolvedStudioInvites(st, resolvedInviteIdsRef.current),
          }));
          if (cloudStudios.length > 0) {
            setLocal((prev) => {
              const merged = [...cloudStudios];
              for (const locSt of prev.studios) {
                if (!merged.some((cs) => cs.id === locSt.id) && userParticipatesInStudio(locSt, profile)) {
                  merged.push(locSt);
                }
              }
              return {
                ...prev,
                studios: merged,
                activeStudioId:
                  prev.activeStudioId && merged.some((s) => s.id === prev.activeStudioId)
                    ? prev.activeStudioId
                    : merged[0]?.id || null,
              };
            });
          }
        } catch (err) {
          console.warn('Firestore profile load notice:', err);
        }
      });
    });

    return () => {
      active = false;
      if (unsubAuth) unsubAuth();
    };
  }, []);

  // Clean ?invite=<token> and ?pairTv=<code> from URL bar after capturing into state
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    let dirty = false;
    if (params.has('invite')) {
      params.delete('invite');
      dirty = true;
    }
    if (params.has('pairTv')) {
      params.delete('pairTv');
      dirty = true;
    }
    if (dirty) {
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  // Resolve shareable invite link (?invite=<token>) when Firebase user is authenticated
  useEffect(() => {
    if (!pendingInviteToken || !authReady || !auth.currentUser) {
      if (!pendingInviteToken) setPendingLinkInvite(null);
      return;
    }

    let active = true;
    const invRef = doc(db, 'studioInvites', pendingInviteToken);
    getDoc(invRef)
      .then((snap) => {
        if (!active) return;
        if (!snap.exists()) {
          showToast('Convite de Studio não encontrado ou expirado.');
          setPendingInviteToken(null);
          setPendingLinkInvite(null);
          return;
        }
        const inv = snap.data() as CloudStudioInvite;
        if (inv.status === 'pending') {
          setPendingLinkInvite(inv);
        } else if (inv.status === 'accepted') {
          showToast(`Este convite para "${inv.studioName}" já foi aceito.`);
          setPendingInviteToken(null);
          setPendingLinkInvite(null);
        } else {
          showToast(`Este convite para "${inv.studioName}" não está mais ativo.`);
          setPendingInviteToken(null);
          setPendingLinkInvite(null);
        }
      })
      .catch(() => {
        if (!active) return;
        showToast('Não foi possível carregar os detalhes deste convite.');
        setPendingInviteToken(null);
        setPendingLinkInvite(null);
      });

    return () => {
      active = false;
    };
  }, [pendingInviteToken, authReady, user?.id, showToast]);

  // Real-time Firestore listeners for user's Studios & incoming/sent invites
  useEffect(() => {
    if (!authReady || !auth.currentUser || !user || user.provider !== 'google') {
      setIncomingInvites([]);
      return;
    }

    const fbUid = auth.currentUser.uid;
    const fbEmail = (auth.currentUser.email || user.email || '').trim().toLowerCase();

    const studiosQuery = query(
      collection(db, 'studios'),
      where('memberUids', 'array-contains', fbUid),
      limit(20)
    );

    const unsubStudios = onSnapshot(
      studiosQuery,
      (snapshot) => {
        const cloudStudios = snapshot.docs.map((d) => {
          const data = d.data() as Studio;
          const normalized: Studio = { ...data, id: data.id || d.id };
          return {
            ...normalized,
            invites: stripResolvedStudioInvites(normalized, resolvedInviteIdsRef.current),
          };
        });
        setLocal((prev) => {
          // Keep locally created offline studios if any, merge latest cloud state cleanly
          const localOnly = prev.studios.filter(
            (loc) => loc.ownerId !== fbUid && !loc.memberUids?.includes(fbUid)
          );
          const merged = [...cloudStudios, ...localOnly];
          const nextActive =
            prev.activeStudioId && merged.some((s) => s.id === prev.activeStudioId)
              ? prev.activeStudioId
              : merged[0]?.id || null;
          return {
            ...prev,
            studios: merged,
            activeStudioId: nextActive,
          };
        });
      },
      (err) => {
        console.warn('Studio realtime sync warning:', err);
      }
    );

    let unsubIncoming = () => {};
    if (fbEmail) {
      const inboxQuery = query(
        collection(db, 'studioInvites'),
        where('recipientEmail', '==', fbEmail),
        limit(25)
      );
      unsubIncoming = onSnapshot(
        inboxQuery,
        (snapshot) => {
          const pending = snapshot.docs
            .map((d) => d.data() as CloudStudioInvite)
            .filter((inv) => inv.status === 'pending');
          setIncomingInvites(pending);
        },
        (err) => {
          console.warn('Studio invites inbox warning:', err);
        }
      );
    }

    const syncResolvedInvites = (docs: CloudStudioInvite[]) => {
      if (docs.length === 0) return;
      const resolvedMap = new Map<string, CloudStudioInvite>();
      for (const inv of docs) {
        if (inv.status !== 'pending') {
          resolvedInviteIdsRef.current.add(inv.id);
          resolvedMap.set(inv.id, inv);
        }
      }
      if (resolvedMap.size === 0) return;

      const studiosNeedingCloudCleanup: Array<{ id: string; invites: Studio['invites'] }> = [];

      setLocal((prev) => {
        let anyChanged = false;
        const nextStudios = prev.studios.map((st) => {
          const filtered = stripResolvedStudioInvites(st, resolvedInviteIdsRef.current);
          if (filtered.length !== (st.invites || []).length) {
            anyChanged = true;
            const role = getStudioMemberRole(st, user);
            if (role === 'admin') {
              studiosNeedingCloudCleanup.push({ id: st.id, invites: filtered });
            }
            return { ...st, invites: filtered };
          }
          return st;
        });
        return anyChanged ? { ...prev, studios: nextStudios } : prev;
      });

      for (const item of studiosNeedingCloudCleanup) {
        void updateDoc(doc(db, 'studios', item.id), {
          invites: item.invites,
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
      }
    };

    // Observe sent invites so accepted/declined status syncs to the maintainer's Studio view
    const sentQuery = query(
      collection(db, 'studioInvites'),
      where('inviterUid', '==', fbUid),
      limit(25)
    );
    const unsubSent = onSnapshot(
      sentQuery,
      (snapshot) => {
        syncResolvedInvites(snapshot.docs.map((d) => d.data() as CloudStudioInvite));
      },
      () => {
        // ignore listener warnings
      }
    );

    // Real-time sync of profile & library across multiple browsers/computers on the same account
    const unsubUserDoc = onSnapshot(
      doc(db, 'users', fbUid),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as Record<string, unknown>;
        setUser((prev) => {
          if (!prev || prev.id !== fbUid) return prev;
          return {
            ...prev,
            name: String(data.name || prev.name),
            bio: String(data.bio || prev.bio),
            mainInstrument: (data.mainInstrument as InstrumentType) || prev.mainInstrument,
            avatarImage: data.photoURL ? String(data.photoURL) : prev.avatarImage,
          };
        });
      },
      () => {}
    );

    const unsubUserLib = onSnapshot(
      doc(db, 'userLibrary', fbUid),
      (snap) => {
        if (!snap.exists()) return;
        const libData = snap.data() as Record<string, unknown>;
        setLocal((prev) => ({
          ...prev,
          favoriteSongIds: Array.isArray(libData.favoriteSongIds)
            ? (libData.favoriteSongIds as string[])
            : prev.favoriteSongIds,
          followedArtistIds: Array.isArray(libData.followedArtistIds)
            ? (libData.followedArtistIds as string[])
            : prev.followedArtistIds,
        }));
      },
      () => {}
    );

    const ownedPlaylistsQuery = query(
      collection(db, 'playlists'),
      where('ownerId', '==', fbUid),
      limit(50)
    );
    const unsubOwnedPlaylists = onSnapshot(
      ownedPlaylistsQuery,
      (snapshot) => {
        const cloudPlaylists = snapshot.docs.map((d) => {
          const raw = d.data() as Playlist;
          return {
            ...raw,
            id: raw.id || d.id,
            studioId: raw.studioId ? raw.studioId : undefined,
            songIds: Array.isArray(raw.songIds) ? raw.songIds : [],
          };
        });
        const nextCloudIds = new Set(cloudPlaylists.map((cp) => cp.id));
        const prevKnown = knownCloudPlaylistIdsRef.current;
        const removedCloudIds = new Set<string>();
        prevKnown.forEach((id) => {
          if (!nextCloudIds.has(id)) removedCloudIds.add(id);
        });
        knownCloudPlaylistIdsRef.current = nextCloudIds;

        setLocal((prev) => {
          const keptLocal = prev.playlists.filter(
            (p) => !nextCloudIds.has(p.id) && !removedCloudIds.has(p.id)
          );
          const merged = [...cloudPlaylists, ...keptLocal].sort((a, b) =>
            (b.updatedAt || '').localeCompare(a.updatedAt || '')
          );
          return { ...prev, playlists: merged };
        });
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'playlists');
      }
    );

    return () => {
      unsubStudios();
      unsubIncoming();
      unsubSent();
      unsubUserDoc();
      unsubUserLib();
      unsubOwnedPlaylists();
    };
  }, [authReady, user?.id, user?.email, user?.provider]);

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
    if (next.page !== 'song') {
      setPresentationMode(false);
    }
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(ROUTE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      const nextHash = serializeRouteToHash(next);
      if (window.location.hash !== nextHash) {
        window.location.hash = nextHash;
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const presentationModeRef = useRef(presentationMode);
  presentationModeRef.current = presentationMode;
  const routeRef = useRef(route);
  routeRef.current = route;

  const syncPresentationSongRoute = useCallback(
    (nextSongId: string, inst?: InstrumentType) => {
      if (!presentationModeRef.current || !nextSongId) return;
      const currRoute = routeRef.current;
      if (currRoute.page === 'song' && currRoute.songId === nextSongId) return;
      const resolvedInst =
        inst ||
        (currRoute.page === 'song' ? currRoute.instrument : undefined) ||
        playerRef.current.activeInstrument;
      navigate({
        page: 'song',
        songId: nextSongId,
        instrument: resolvedInst,
        fromStudioId: currRoute.page === 'song' ? currRoute.fromStudioId : undefined,
        fromSessionId: currRoute.page === 'song' ? currRoute.fromSessionId : undefined,
      });
    },
    [navigate]
  );

  const openPresentationMode = useCallback(
    (songId: string, instrument?: InstrumentType) => {
      navigate({ page: 'song', songId, instrument });
      setPresentationMode(true);
    },
    [navigate]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(ROUTE_STORAGE_KEY, JSON.stringify(route));
    } catch {
      // ignore
    }
    const handleHashChange = () => {
      const parsed = parseRouteFromHash(window.location.hash);
      if (parsed) {
        setRoute(parsed);
        if (parsed.page !== 'song') {
          setPresentationMode(false);
        }
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [route]);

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

  // Strictly show ONLY Studios the active user created or participates in
  const myStudios = useMemo(
    () => (user ? local.studios.filter((st) => userParticipatesInStudio(st, user)) : []),
    [local.studios, user]
  );

  const activeStudio = useMemo(() => {
    if (myStudios.length === 0) return null;
    if (local.activeStudioId) {
      const found = myStudios.find((st) => st.id === local.activeStudioId);
      if (found) return found;
    }
    return myStudios[0];
  }, [myStudios, local.activeStudioId]);

  const activeStudioRole = useMemo(
    () => getStudioMemberRole(activeStudio, user),
    [activeStudio, user]
  );

  const getUserRoleInStudio = useCallback(
    (studioId: string): StudioRole | null => {
      const target = myStudios.find((st) => st.id === studioId) || null;
      return getStudioMemberRole(target, user);
    },
    [myStudios, user]
  );

  // Real-time sync of shared playlists & invites belonging to the active Studio across all members
  useEffect(() => {
    if (!authReady || !auth.currentUser || !activeStudio?.id) return;
    const targetStudioId = activeStudio.id;
    const sharedPlQuery = query(
      collection(db, 'playlists'),
      where('studioId', '==', targetStudioId),
      limit(50)
    );
    const unsubPlaylists = onSnapshot(
      sharedPlQuery,
      (snapshot) => {
        const shared = snapshot.docs.map((d) => d.data() as Playlist);
        setLocal((prev) => ({
          ...prev,
          playlists: [
            ...shared,
            ...prev.playlists.filter(
              (p) => p.studioId !== targetStudioId && !shared.some((sp) => sp.id === p.id)
            ),
          ],
        }));
      },
      () => {
        // ignore if studio not yet flushed or permission transient
      }
    );

    const studioInvitesQuery = query(
      collection(db, 'studioInvites'),
      where('studioId', '==', targetStudioId),
      limit(30)
    );
    const unsubStudioInvites = onSnapshot(
      studioInvitesQuery,
      (snapshot) => {
        const docs = snapshot.docs.map((d) => d.data() as CloudStudioInvite);
        for (const inv of docs) {
          if (inv.status !== 'pending') {
            resolvedInviteIdsRef.current.add(inv.id);
          }
        }
        const pendingFromCloud: Studio['invites'] = docs
          .filter((inv) => inv.status === 'pending')
          .map((inv) => ({
            id: inv.id,
            email: inv.recipientEmail,
            role: inv.role,
            status: 'pending' as const,
            sentAt: 'Pendente',
            token: inv.token,
            studioId: inv.studioId,
            studioName: inv.studioName,
            inviterUid: inv.inviterUid,
            inviterName: inv.inviterName,
          }));

        let cloudCleanupInvites: Studio['invites'] | null = null;
        setLocal((prev) => {
          let changed = false;
          const nextStudios = prev.studios.map((st) => {
            if (st.id !== targetStudioId) return st;
            const cleanedLocal = stripResolvedStudioInvites(st, resolvedInviteIdsRef.current);
            const mergedInvites = [...cleanedLocal];
            for (const cInv of pendingFromCloud) {
              if (!mergedInvites.some((m) => m.id === cInv.id)) {
                mergedInvites.push(cInv);
              }
            }
            const activeEmails = new Set(
              st.members.map((m) => m.email?.trim().toLowerCase()).filter(Boolean)
            );
            const finalInvites = mergedInvites.filter(
              (inv) => !(inv.email && activeEmails.has(inv.email.trim().toLowerCase()))
            );
            const oldIds = (st.invites || []).map((i) => i.id).join(',');
            const newIds = finalInvites.map((i) => i.id).join(',');
            if (oldIds !== newIds) {
              changed = true;
              if (getStudioMemberRole(st, user) === 'admin') {
                cloudCleanupInvites = finalInvites;
              }
              return { ...st, invites: finalInvites };
            }
            return st;
          });
          return changed ? { ...prev, studios: nextStudios } : prev;
        });

        if (cloudCleanupInvites !== null) {
          void updateDoc(doc(db, 'studios', targetStudioId), {
            invites: cloudCleanupInvites,
            updatedAt: new Date().toISOString(),
          }).catch(() => {});
        }
      },
      () => {
        // ignore if studio not yet flushed or permission transient
      }
    );

    const studioSongsQuery = query(
      collection(db, 'authorialSongs'),
      where('sharedStudioId', '==', targetStudioId),
      where('visibility', '==', 'studio'),
      limit(50)
    );
    const unsubStudioSongs = onSnapshot(
      studioSongsQuery,
      (snapshot) => {
        const sharedSongs = snapshot.docs.map((d) => d.data() as Song);
        if (sharedSongs.length === 0) return;
        setAuthorialSongs((prev) => [
          ...sharedSongs,
          ...prev.filter((s) => !sharedSongs.some((ss) => ss.id === s.id)),
        ]);
      },
      () => {
        // ignore if studio not yet flushed or permission transient
      }
    );

    return () => {
      unsubPlaylists();
      unsubStudioInvites();
      unsubStudioSongs();
    };
  }, [authReady, activeStudio?.id, user]);

  // Real-time sync of all user Studios & incoming group chat messages across participants
  useEffect(() => {
    if (!authReady || !auth.currentUser) {
      primedStudioIdsRef.current.clear();
      setChatNotifications([]);
      setChatToast(null);
      return;
    }
    const uid = auth.currentUser.uid;

    const applyCloudStudiosSnapshot = (docs: Array<{ id: string; data: () => unknown }>) => {
      if (docs.length === 0) return;
      const incomingList: Studio[] = docs.map((d) => {
        const raw = d.data() as Studio;
        return {
          ...raw,
          id: raw.id || d.id,
          invites: stripResolvedStudioInvites(raw, resolvedInviteIdsRef.current),
        };
      });

      const newlyArrivedChat: StudioChatNotification[] = [];
      for (const st of incomingList) {
        const msgs = st.chat || [];
        if (!primedStudioIdsRef.current.has(st.id)) {
          primedStudioIdsRef.current.add(st.id);
          for (const m of msgs) seenChatMsgIdsRef.current.add(m.id);
        } else {
          for (const m of msgs) {
            if (!seenChatMsgIdsRef.current.has(m.id)) {
              seenChatMsgIdsRef.current.add(m.id);
              newlyArrivedChat.push({
                id: m.id,
                studioId: st.id,
                studioName: st.name,
                senderName: m.senderName,
                text: m.text,
                timestamp: m.timestamp,
                read: false,
              });
            }
          }
        }
      }

      setLocal((prev) => {
        const byId = new Map<string, Studio>(prev.studios.map((s) => [s.id, s]));
        let changed = false;
        for (const st of incomingList) {
          const existing = byId.get(st.id);
          if (!existing || existing.updatedAt !== st.updatedAt || (existing.chat?.length || 0) !== (st.chat?.length || 0)) {
            byId.set(st.id, st);
            changed = true;
          }
        }
        if (!changed) return prev;
        const merged = Array.from(byId.values());
        return {
          ...prev,
          studios: merged,
          activeStudioId:
            prev.activeStudioId && merged.some((s) => s.id === prev.activeStudioId)
              ? prev.activeStudioId
              : merged[0]?.id || prev.activeStudioId,
        };
      });

      if (newlyArrivedChat.length > 0) {
        for (const n of newlyArrivedChat) {
          triggerChatNotification(n);
        }
      }
    };

    const qMember = query(
      collection(db, 'studios'),
      where('memberUids', 'array-contains', uid),
      limit(20)
    );
    const qOwner = query(collection(db, 'studios'), where('ownerId', '==', uid), limit(20));

    const unsubMember = onSnapshot(
      qMember,
      (snap) => applyCloudStudiosSnapshot(snap.docs),
      () => {}
    );
    const unsubOwner = onSnapshot(
      qOwner,
      (snap) => applyCloudStudiosSnapshot(snap.docs),
      () => {}
    );

    return () => {
      unsubMember();
      unsubOwner();
    };
  }, [authReady, user?.id, triggerChatNotification]);

  const visibleSongs = useMemo(() => {
    return allSongs.filter((song) => {
      if (!song.isAuthorial || !song.visibility || song.visibility === 'public') return true;
      if (!user) return false;
      if (song.visibility === 'private') return song.authorId === user.id;
      if (song.visibility === 'studio') {
        return (
          song.authorId === user.id ||
          (Boolean(song.sharedStudioId) && myStudios.some((st) => st.id === song.sharedStudioId))
        );
      }
      return false;
    });
  }, [allSongs, user, myStudios]);

  const visiblePlaylists = useMemo(
    () =>
      local.playlists.filter((p) => {
        if (!p.studioId) return true;
        return myStudios.some((st) => st.id === p.studioId);
      }),
    [local.playlists, myStudios]
  );

  const personalPlaylists = useMemo(
    () => (user ? local.playlists.filter((p) => !p.studioId) : []),
    [local.playlists, user]
  );

  const studioPlaylists = useMemo(
    () => (activeStudio ? local.playlists.filter((p) => p.studioId === activeStudio.id) : []),
    [local.playlists, activeStudio]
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
    (songId: string) => allSongs.find((s) => s.id === songId) || offlineStageCache[songId],
    [allSongs, offlineStageCache]
  );

  const getSongByIdRef = useRef(getSongById);
  getSongByIdRef.current = getSongById;

  const getOfflineCachedSong = useCallback(
    (songId: string) => offlineStageCache[songId],
    [offlineStageCache]
  );

  const toggleOfflineStageSong = useCallback(
    (songId: string) => {
      const alreadySaved = Boolean(offlineStageCache[songId]);
      if (alreadySaved) {
        setOfflineStageCache((prev) => {
          const copy = { ...prev };
          delete copy[songId];
          try {
            window.localStorage.setItem(OFFLINE_STAGE_KEY, JSON.stringify(copy));
          } catch {
            // ignore
          }
          return copy;
        });
        showToast('Música removida do modo offline de palco.');
        return;
      }
      const song = getSongById(songId);
      if (!song) return;
      setOfflineStageCache((prev) => {
        const next = { ...prev, [songId]: song };
        try {
          window.localStorage.setItem(OFFLINE_STAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota
        }
        return next;
      });
      showToast('Cifra e partitura salvas no dispositivo para acesso offline no palco.');
    },
    [offlineStageCache, getSongById, showToast]
  );

  // Dynamically enrich ANY song with real LRCLIB lyrics, real Deezer BPM/preview, and real verified YouTube video!
  const ensureSongDetails = useCallback(
    async (songId: string): Promise<Song | undefined> => {
      const existing = allSongs.find((s) => s.id === songId);
      if (!existing || existing.isAuthorial) return existing;
      if (enrichedSongsRef.current.has(songId)) {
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

        const existingLineCount = existing.sections.reduce((sum, sec) => sum + sec.lines.length, 0);
        const fetchedLineCount = details.sections.reduce((sum, sec) => sum + sec.lines.length, 0);
        const hasRealFetchedLyrics = details.lyricsFound && details.sections.length > 0;
        const isCuratedCatalogSong = existing.id.startsWith('song-');
        const verifiedChart = findVerifiedSongChart(existing.title, existing.artistName);

        const targetKey = verifiedChart?.originalKey || existing.originalKey || merged.originalKey;
        const tpl = getTemplateForKey(targetKey, existing.title);

        const baseResolvedSections = hasRealFetchedLyrics
          ? verifiedChart
            ? isCuratedCatalogSong && existing.sections.length >= 4 && fetchedLineCount <= existingLineCount + 2
              ? existing.sections
              : mapVerifiedChordsToSections(details.sections, verifiedChart)
            : !isCuratedCatalogSong || fetchedLineCount > existingLineCount + 2 || existing.sections.length < 4
            ? applyHarmonicChordsToSections(details.sections, tpl)
            : existing.sections
          : isCuratedCatalogSong
          ? existing.sections
          : [];

        const resolvedSections =
          hasRealFetchedLyrics && details.lyricsSynced
            ? attachSyncedTimestampsToSections(baseResolvedSections, details.sections)
            : baseResolvedSections;

        const hasSyncedTimestamps = resolvedSections.some((sec) =>
          sec.lines.some((ln) => typeof ln.timeSec === 'number')
        );

        const hasPlayableContent = hasRealFetchedLyrics || (isCuratedCatalogSong && resolvedSections.length > 0);
        const resolvedBpm = verifiedChart?.bpm || details.bpm || existing.bpm;
        const resolvedArrangements = hasPlayableContent
          ? buildCompleteArrangements({
              title: existing.title,
              key: targetKey,
              bpm: resolvedBpm,
              lyricsFound: true,
              existingArrangements: existing.arrangements,
            })
          : {};

        const finalSong: Song = {
          ...existing,
          originalKey: targetKey,
          bpm: resolvedBpm,
          durationSec: details.durationSec || existing.durationSec,
          previewUrl: details.previewUrl || existing.previewUrl,
          coverImage: details.coverImage || existing.coverImage,
          album: details.album || existing.album,
          youtubeId: details.youtube?.videoId || existing.youtubeId,
          youtubeEmbedAllowed: details.youtube ? details.youtube.embedAllowed : existing.youtubeEmbedAllowed,
          youtubeFallbackIds: details.youtube?.fallbackIds || existing.youtubeFallbackIds,
          chordsVerified: existing.chordsVerified ?? Boolean(verifiedChart),
          suggestedCapo: existing.suggestedCapo ?? verifiedChart?.suggestedCapo,
          audioDemoPattern: hasPlayableContent
            ? existing.audioDemoPattern ||
              (verifiedChart ? verifiedChart.verse[0].trim().split(/\s+/) : tpl.verseChords)
            : undefined,
          detailsLoaded: true,
          lyricsFound: hasPlayableContent,
          lyricsSynced: hasSyncedTimestamps || Boolean(details.lyricsSynced),
          sections: resolvedSections,
          arrangements: resolvedArrangements,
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

  const applyCustomSongLyrics = useCallback(
    (
      songId: string,
      candidate: {
        trackName: string;
        artistName: string;
        lyricsSynced: boolean;
        sections: Song['sections'];
      }
    ) => {
      const existing = allSongs.find((s) => s.id === songId);
      if (!existing || !candidate.sections || candidate.sections.length === 0) return;

      const verifiedChart = findVerifiedSongChart(existing.title, existing.artistName);
      const targetKey = verifiedChart?.originalKey || existing.originalKey || 'C';
      const tpl = getTemplateForKey(targetKey, existing.title);
      const baseSections = verifiedChart
        ? mapVerifiedChordsToSections(candidate.sections, verifiedChart)
        : applyHarmonicChordsToSections(candidate.sections, tpl);
      const resolvedSections = candidate.lyricsSynced
        ? attachSyncedTimestampsToSections(baseSections, candidate.sections)
        : baseSections;
      const resolvedBpm = verifiedChart?.bpm || existing.bpm || 90;
      const resolvedArrangements = buildCompleteArrangements({
        title: existing.title,
        key: targetKey,
        bpm: resolvedBpm,
        lyricsFound: true,
        existingArrangements: existing.arrangements,
      });

      const updatedSong: Song = {
        ...existing,
        originalKey: targetKey,
        bpm: resolvedBpm,
        detailsLoaded: true,
        lyricsFound: true,
        lyricsSynced: candidate.lyricsSynced,
        sections: resolvedSections,
        arrangements: resolvedArrangements,
      };

      enrichedSongsRef.current.add(songId);
      setExternalSongs((prev) => ({ ...prev, [songId]: updatedSong }));
      showToast(`Letra aplicada: ${candidate.trackName} — ${candidate.artistName}.`, 3500);
    },
    [allSongs, showToast]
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

  const formatGoogleAuthError = useCallback((err: unknown): { code: string; friendly: string } => {
    const fbErr = err as { code?: string; message?: string };
    const code = fbErr?.code || '';
    const message = fbErr?.message || '';
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    const isLanHost =
      /^192\.168\./.test(host) ||
      /^10\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host === '127.0.0.1';

    if (code === 'auth/unauthorized-domain' || message.includes('unauthorized-domain')) {
      return {
        code: 'auth/unauthorized-domain',
        friendly: isLanHost
          ? `O endereço de rede local "${host}" não é aceito pelo login Google. Para usar sua conta em outro computador ou celular, abra pelo link HTTPS do app (ou adicione "${host}" em Firebase Console → Authentication → Settings → Authorized domains).`
          : `O domínio "${host}" não está autorizado no Firebase Auth. Adicione "${host}" em Firebase Console → Authentication → Settings → Authorized domains (ou abra o app em uma nova aba).`,
      };
    }
    if (code === 'auth/popup-closed-by-user' || message.includes('popup-closed')) {
      return {
        code: 'auth/popup-closed-by-user',
        friendly: 'Login cancelado antes da conclusão.',
      };
    }
    if (code === 'auth/cancelled-popup-request') {
      return {
        code,
        friendly: 'Outra janela de login já estava aberta. Tente novamente.',
      };
    }
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment' ||
      code === 'auth/web-storage-unsupported' ||
      message.includes('popup-blocked')
    ) {
      const inIframe = typeof window !== 'undefined' && window.self !== window.top;
      return {
        code: code || 'auth/popup-blocked',
        friendly: inIframe
          ? 'Este navegador bloqueou a janela de login dentro do preview. Clique em "Abrir em nova aba" abaixo para conectar sua conta Google.'
          : 'O navegador bloqueou o popup do Google. Libere popups para este site ou use o login por redirecionamento abaixo.',
      };
    }
    if (code === 'auth/operation-not-allowed') {
      return {
        code,
        friendly: 'Provedor Google não está ativado no Firebase Authentication.',
      };
    }
    if (code === 'auth/network-request-failed') {
      return {
        code,
        friendly: 'Erro de rede ao conectar ao Google. Verifique sua conexão.',
      };
    }
    return {
      code,
      friendly: `Não foi possível entrar com Google (${code || message || 'erro desconhecido'}).`,
    };
  }, []);

  const signInWithGoogleRedirect = useCallback(async () => {
    if (signingInRef.current) return;
    signingInRef.current = true;
    setSigningIn(true);
    setAuthError(null);
    const inIframe = typeof window !== 'undefined' && window.self !== window.top;
    if (inIframe) {
      signingInRef.current = false;
      setSigningIn(false);
      const msg =
        'O redirecionamento não é suportado dentro de iframe. Clique em "Abrir em nova aba" abaixo para conectar sua conta Google.';
      setAuthError(msg);
      showToast(msg);
      return;
    }
    try {
      await ensureAuthPersistence();
      await signInWithRedirect(auth, createGoogleProvider());
    } catch (err) {
      signingInRef.current = false;
      setSigningIn(false);
      const { friendly } = formatGoogleAuthError(err);
      setAuthError(friendly);
      showToast(friendly);
    }
  }, [formatGoogleAuthError, showToast]);

  const signInWithGoogle = useCallback(async () => {
    if (signingInRef.current) return;
    signingInRef.current = true;
    setSigningIn(true);
    setAuthError(null);
    try {
      await ensureAuthPersistence();
      const cred = await signInWithPopup(auth, createGoogleProvider());
      authSessionMsRef.current = stampAuthSessionMs();
      setLocal((prev) => ({ ...prev, localUserOverride: null }));
      setAuthError(null);
      setAuthModalOpen(false);
      showToast(`Conectado com Google: ${cred.user.displayName || cred.user.email}`);
    } catch (err) {
      const { code, friendly } = formatGoogleAuthError(err);
      const isTopWindow = typeof window !== 'undefined' && window.self === window.top;

      if (
        (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment' ||
          code === 'auth/web-storage-unsupported') &&
        isTopWindow
      ) {
        try {
          await signInWithRedirect(auth, createGoogleProvider());
          return;
        } catch (redirectErr) {
          const red = formatGoogleAuthError(redirectErr);
          setAuthError(red.friendly);
          showToast(red.friendly);
          return;
        }
      }

      if (code !== 'auth/popup-closed-by-user') {
        setAuthError(friendly);
        setAuthModalOpenState(true);
      }
      showToast(friendly);
    } finally {
      signingInRef.current = false;
      setSigningIn(false);
    }
  }, [formatGoogleAuthError, setAuthModalOpen, showToast]);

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
        email: email.trim() || 'musico@synora.app',
        bio: 'Músico colaborador na Synora.',
        mainInstrument: instrument,
        initials: initials || 'MS',
        planTier: 'pro',
        planLabel: 'Synora Completo',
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
      showToast(`Conectado localmente como ${cleanName}`);
    },
    [showToast]
  );

  const switchToVisitor = useCallback(async () => {
    const fbUid = auth.currentUser?.uid;
    if (fbUid) {
      try {
        const nextDevices = { ...syncDevicesMapRef.current };
        delete nextDevices[localDevice.id];
        await setDoc(
          doc(db, 'playbackSync', fbUid),
          {
            devices: nextDevices,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch {
        // ignore cleanup errors on signOut
      }
    }
    clearAuthSessionMs();
    authSessionMsRef.current = 0;
    registeredDeviceSessionRef.current = '';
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
  }, [localDevice.id, showToast]);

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
              planTier: 'pro',
              planLabel: 'Synora Completo',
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
        ownerId: pl.ownerId || auth.currentUser.uid,
        ownerName: (pl.ownerName || 'Músico').slice(0, 120),
        title: (pl.title || 'Playlist').slice(0, 140),
        description: (pl.description || '').slice(0, 500),
        songIds: (pl.songIds || []).slice(0, 100),
        studioId: (pl.studioId || '').slice(0, 128),
        coverImage: pl.coverImage && pl.coverImage.length <= 350000 ? pl.coverImage : '',
        accentColor: (pl.accentColor || '#7C3AED').slice(0, 24),
        updatedAt: (pl.updatedAt || new Date().toISOString()).slice(0, 40),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `playlists/${pl.id}`);
    }
  }, []);

  const createPlaylist = useCallback(
    (
      title: string,
      description: string,
      initialSongIds: string[] = [],
      studioId?: string,
      coverImage?: string
    ): Playlist | null => {
      if (!user) {
        setAuthModalOpen(true);
        return null;
      }
      if (studioId) {
        const role = getUserRoleInStudio(studioId);
        if (role === 'viewer') {
          showToast('Visualizadores têm acesso apenas de leitura neste Studio.');
          return null;
        }
        const studioPlaylistsCount = local.playlists.filter((p) => p.studioId === studioId).length;
        if (studioPlaylistsCount >= 50) {
          showToast(t.studio.limitReachedTitle);
          return null;
        }
      } else {
        const personalPlaylistsCount = local.playlists.filter((p) => !p.studioId).length;
        if (personalPlaylistsCount >= 100) {
          showToast('Você atingiu o limite máximo de 100 playlists pessoais.');
          return null;
        }
      }
      const uniqueInitialSongIds = Array.from(new Set(initialSongIds)).slice(0, 100);
      const pl: Playlist = {
        id: `pl-${Date.now()}`,
        title: title.trim() || 'Nova Playlist',
        description: description.trim(),
        songIds: uniqueInitialSongIds,
        ownerId: user.id,
        ownerName: user.name,
        studioId,
        coverImage: coverImage?.trim() || undefined,
        accentColor: '#7C3AED',
        updatedAt: new Date().toISOString(),
      };
      setLocal((prev) => ({ ...prev, playlists: [pl, ...prev.playlists] }));
      void savePlaylistCloud(pl);
      showToast(`Playlist "${pl.title}" criada.`);
      return pl;
    },
    [
      user,
      local.playlists,
      getUserRoleInStudio,
      savePlaylistCloud,
      showToast,
      t.studio.limitReachedTitle,
    ]
  );

  const updatePlaylist = useCallback(
    (
      playlistId: string,
      patch: Partial<Pick<Playlist, 'title' | 'description' | 'coverImage'>>
    ) => {
      const target = local.playlists.find((p) => p.id === playlistId);
      if (target?.studioId && getUserRoleInStudio(target.studioId) === 'viewer') {
        showToast('Visualizadores têm acesso apenas de leitura nas playlists do Studio.');
        return;
      }
      setLocal((prev) => {
        const next = prev.playlists.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const nextCover =
            patch.coverImage !== undefined ? patch.coverImage.trim() || undefined : pl.coverImage;
          return {
            ...pl,
            ...patch,
            coverImage: nextCover,
            updatedAt: new Date().toISOString(),
          };
        });
        const updated = next.find((p) => p.id === playlistId);
        if (updated) void savePlaylistCloud(updated);
        return { ...prev, playlists: next };
      });
      showToast('Playlist atualizada.');
    },
    [local.playlists, getUserRoleInStudio, savePlaylistCloud, showToast]
  );

  const deletePlaylist = useCallback(
    (playlistId: string) => {
      const target = local.playlists.find((p) => p.id === playlistId);
      if (target?.studioId && getUserRoleInStudio(target.studioId) === 'viewer') {
        showToast('Visualizadores têm acesso apenas de leitura nas playlists do Studio.');
        return;
      }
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
    [local.playlists, getUserRoleInStudio, showToast]
  );

  const addSongToPlaylist = useCallback(
    (playlistId: string, songId: string) => {
      requireAuth(() => {
        const target = local.playlists.find((p) => p.id === playlistId);
        if (target?.studioId && getUserRoleInStudio(target.studioId) === 'viewer') {
          showToast('Visualizadores não podem editar playlists do Studio.');
          return;
        }
        if (target && target.songIds.length >= 100 && !target.songIds.includes(songId)) {
          showToast('Esta playlist atingiu o limite máximo de 100 músicas.');
          return;
        }
        setLocal((prev) => {
          const next = prev.playlists.map((pl) =>
            pl.id === playlistId && !pl.songIds.includes(songId) && pl.songIds.length < 100
              ? { ...pl, songIds: [...pl.songIds, songId], updatedAt: new Date().toISOString() }
              : pl
          );
          const updated = next.find((p) => p.id === playlistId);
          if (updated) void savePlaylistCloud(updated);
          return { ...prev, playlists: next };
        });
        showToast('Música adicionada à playlist.');
      });
    },
    [requireAuth, local.playlists, getUserRoleInStudio, savePlaylistCloud, showToast]
  );

  const addSongsToPlaylist = useCallback(
    (playlistId: string, songIds: string[]) => {
      requireAuth(() => {
        const target = local.playlists.find((p) => p.id === playlistId);
        if (!target) return;
        if (target.studioId && getUserRoleInStudio(target.studioId) === 'viewer') {
          showToast('Visualizadores não podem editar playlists do Studio.');
          return;
        }
        const uniqueIncoming = Array.from(new Set(songIds.filter(Boolean)));
        const existingSet = new Set(target.songIds);
        const toAdd = uniqueIncoming.filter((id) => !existingSet.has(id));
        if (toAdd.length === 0) {
          showToast('Todas as músicas já estão nesta playlist.');
          return;
        }
        const availableSlots = Math.max(0, 100 - target.songIds.length);
        if (availableSlots === 0) {
          showToast('Esta playlist atingiu o limite máximo de 100 músicas.');
          return;
        }
        const addedSlice = toAdd.slice(0, availableSlots);
        const nextSongIds = [...target.songIds, ...addedSlice];
        setLocal((prev) => {
          const next = prev.playlists.map((pl) =>
            pl.id === playlistId
              ? { ...pl, songIds: nextSongIds, updatedAt: new Date().toISOString() }
              : pl
          );
          const updated = next.find((p) => p.id === playlistId);
          if (updated) void savePlaylistCloud(updated);
          return { ...prev, playlists: next };
        });
        if (addedSlice.length < toAdd.length) {
          showToast(`${addedSlice.length} músicas adicionadas (limite de 100 faixas por playlist).`);
        } else {
          showToast(
            addedSlice.length === 1
              ? '1 música adicionada à playlist.'
              : `${addedSlice.length} músicas adicionadas à playlist.`
          );
        }
      });
    },
    [requireAuth, local.playlists, getUserRoleInStudio, savePlaylistCloud, showToast]
  );

  const removeSongFromPlaylist = useCallback(
    (playlistId: string, songId: string) => {
      const target = local.playlists.find((p) => p.id === playlistId);
      if (target?.studioId && getUserRoleInStudio(target.studioId) === 'viewer') {
        showToast('Visualizadores não podem editar playlists do Studio.');
        return;
      }
      setLocal((prev) => {
        const next = prev.playlists.map((pl) =>
          pl.id === playlistId
            ? {
                ...pl,
                songIds: pl.songIds.filter((id) => id !== songId),
                updatedAt: new Date().toISOString(),
              }
            : pl
        );
        const updated = next.find((p) => p.id === playlistId);
        if (updated) void savePlaylistCloud(updated);
        return { ...prev, playlists: next };
      });
    },
    [local.playlists, getUserRoleInStudio, savePlaylistCloud, showToast]
  );

  const moveSongInPlaylist = useCallback(
    (playlistId: string, index: number, direction: -1 | 1) => {
      const targetPl = local.playlists.find((p) => p.id === playlistId);
      if (targetPl?.studioId && getUserRoleInStudio(targetPl.studioId) === 'viewer') {
        showToast('Visualizadores não podem editar playlists do Studio.');
        return;
      }
      setLocal((prev) => {
        const next = prev.playlists.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const target = index + direction;
          if (target < 0 || target >= pl.songIds.length) return pl;
          const copy = [...pl.songIds];
          const [item] = copy.splice(index, 1);
          copy.splice(target, 0, item);
          return { ...pl, songIds: copy, updatedAt: new Date().toISOString() };
        });
        const updated = next.find((p) => p.id === playlistId);
        if (updated) void savePlaylistCloud(updated);
        return { ...prev, playlists: next };
      });
    },
    [local.playlists, getUserRoleInStudio, savePlaylistCloud, showToast]
  );

  const reorderPlaylistSongs = useCallback(
    (playlistId: string, fromIndex: number, toIndex: number) => {
      if (fromIndex === toIndex) return;
      const targetPl = local.playlists.find((p) => p.id === playlistId);
      if (targetPl?.studioId && getUserRoleInStudio(targetPl.studioId) === 'viewer') {
        showToast('Visualizadores não podem editar playlists do Studio.');
        return;
      }
      setLocal((prev) => {
        const next = prev.playlists.map((pl) => {
          if (pl.id !== playlistId) return pl;
          if (
            fromIndex < 0 ||
            fromIndex >= pl.songIds.length ||
            toIndex < 0 ||
            toIndex >= pl.songIds.length
          ) {
            return pl;
          }
          const copy = [...pl.songIds];
          const [moved] = copy.splice(fromIndex, 1);
          copy.splice(toIndex, 0, moved);
          return { ...pl, songIds: copy, updatedAt: new Date().toISOString() };
        });
        const updated = next.find((p) => p.id === playlistId);
        if (updated) void savePlaylistCloud(updated);
        return { ...prev, playlists: next };
      });
    },
    [local.playlists, getUserRoleInStudio, savePlaylistCloud, showToast]
  );

  const saveAuthorialSong = useCallback(
    (songData: Omit<Song, 'id' | 'createdAt' | 'accessCount'>, existingId?: string): Song | null => {
      if (!user) {
        setAuthModalOpen(true);
        return null;
      }
      if (!existingId) {
        const userAuthorialCount = authorialSongs.filter((s) => s.authorId === user.id).length;
        if (userAuthorialCount >= 100) {
          showToast('Você atingiu o limite máximo de 100 músicas autorais.');
          return null;
        }
      }
      const prevSong = authorialSongs.find((s) => s.id === existingId);
      const created: Song = {
        ...songData,
        id: existingId || `song-auth-${Date.now()}`,
        isAuthorial: true,
        proFeatured: false,
        authorId: user.id,
        artistId: user.id,
        accessCount: prevSong?.accessCount ?? 1,
        createdAt: prevSong?.createdAt || new Date().toISOString().slice(0, 10),
      };

      setAuthorialSongs((prev) =>
        existingId ? prev.map((s) => (s.id === existingId ? created : s)) : [created, ...prev]
      );

      if (auth.currentUser) {
        const cleanPayload: Record<string, unknown> = {
          id: created.id,
          authorId: auth.currentUser.uid,
          artistId: auth.currentUser.uid,
          title: created.title.slice(0, 160),
          artistName: created.artistName.slice(0, 120),
          album: (created.album || 'Composições Autorais').slice(0, 120),
          genre: created.genre,
          originalKey: created.originalKey.slice(0, 16),
          bpm: created.bpm,
          durationSec: created.durationSec,
          coverAccent: created.coverAccent,
          isAuthorial: true,
          proFeatured: false,
          visibility: created.visibility || 'private',
          youtubeEmbedAllowed: created.youtubeEmbedAllowed ?? true,
          accessCount: created.accessCount,
          sections: (created.sections || []).slice(0, 30),
          arrangements: created.arrangements || {},
          createdAt: created.createdAt,
          updatedAt: new Date().toISOString(),
        };
        if (created.collaborators && created.collaborators.length > 0) {
          cleanPayload.collaborators = created.collaborators.slice(0, 20);
        }
        if (created.visibility === 'studio' && created.sharedStudioId) {
          cleanPayload.sharedStudioId = created.sharedStudioId;
        }
        if (created.description) {
          cleanPayload.description = created.description.slice(0, 1000);
        }
        if (created.youtubeId) {
          cleanPayload.youtubeId = created.youtubeId.slice(0, 64);
        }
        if (created.audioDemoPattern && created.audioDemoPattern.length > 0) {
          cleanPayload.audioDemoPattern = created.audioDemoPattern.slice(0, 16);
        }

        void setDoc(doc(db, 'authorialSongs', created.id), cleanPayload).catch((err) =>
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

  // Sync Studio document cleanly adhering strictly to firestore.rules allowed keys & RBAC roles
  const saveStudioCloud = useCallback(async (st: Studio) => {
    if (!auth.currentUser) return;
    const ownerId = st.ownerId || auth.currentUser.uid;
    const memberUids = Array.from(
      new Set([
        ownerId,
        ...(st.memberUids || []),
        ...st.members.map((m) => m.uid).filter((u): u is string => Boolean(u)),
      ])
    )
      .filter((u) => /^[a-zA-Z0-9_\-]+$/.test(u))
      .slice(0, 50);
    const memberRoles = buildMemberRolesMap(st, ownerId);
    const fbUid = auth.currentUser.uid;
    const isAdmin = ownerId === fbUid || memberRoles[fbUid] === 'admin';
    const isEditor = memberRoles[fbUid] === 'editor';
    const nowIso = new Date().toISOString();

    const boundedMembers = (st.members || []).slice(0, 50).map((m) => ({
      id: m.id,
      uid: m.uid || '',
      name: m.name.slice(0, 120),
      email: (m.email || '').slice(0, 200),
      role: m.role,
      instrument: m.instrument,
      avatarImage: m.avatarImage && m.avatarImage.length <= 50000 ? m.avatarImage : '',
      initials: (m.initials || 'MS').slice(0, 6),
      online: Boolean(m.online),
      ...(m.viewingSongId ? { viewingSongId: m.viewingSongId.slice(0, 128) } : {}),
    }));
    const boundedSessions = (st.sessions || []).slice(0, 50);
    const boundedNotes = (st.notes || []).slice(0, 100);
    const boundedChat = (st.chat || []).slice(-200);
    const boundedInvites = (st.invites || []).slice(0, 50);

    try {
      if (isAdmin) {
        await setDoc(
          doc(db, 'studios', st.id),
          {
            id: st.id,
            ownerId,
            name: (st.name || 'Studio').slice(0, 120),
            description: (st.description || '').slice(0, 500),
            avatarInitials: (st.avatarInitials || 'ST').slice(0, 10),
            coverImage: st.coverImage && st.coverImage.length <= 350000 ? st.coverImage : '',
            accentColor: (st.accentColor || '#7C3AED').slice(0, 24),
            planName: (st.planName || 'Synora Completo').slice(0, 40),
            maxSessions: Math.min(50, Math.max(0, Number(st.maxSessions ?? 50))),
            memberUids,
            memberRoles,
            members: boundedMembers,
            invites: boundedInvites,
            sessions: boundedSessions,
            notes: boundedNotes,
            chat: boundedChat,
            updatedAt: nowIso,
          },
          { merge: true }
        );
      } else if (isEditor) {
        await updateDoc(doc(db, 'studios', st.id), {
          name: (st.name || 'Studio').slice(0, 120),
          description: (st.description || '').slice(0, 500),
          avatarInitials: (st.avatarInitials || 'ST').slice(0, 10),
          coverImage: st.coverImage && st.coverImage.length <= 350000 ? st.coverImage : '',
          sessions: boundedSessions,
          notes: boundedNotes,
          chat: boundedChat,
          updatedAt: nowIso,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `studios/${st.id}`);
    }
  }, []);

  const updateActiveStudio = useCallback(
    (updater: (current: Studio) => Studio) => {
      if (!activeStudio) return;
      const targetId = activeStudio.id;
      setLocal((prev) => {
        const nextStudios = prev.studios.map((st) => {
          if (st.id !== targetId) return st;
          const updated = { ...updater(st), updatedAt: new Date().toISOString() };
          void saveStudioCloud(updated);
          return updated;
        });
        return { ...prev, studios: nextStudios };
      });
    },
    [activeStudio, saveStudioCloud]
  );

  // Studio actions
  const selectStudio = useCallback((studioId: string) => {
    setLocal((prev) => ({ ...prev, activeStudioId: studioId }));
  }, []);

  const createStudio = useCallback(
    (name: string, description = '', coverImage = ''): Studio | null => {
      if (!user) {
        setAuthModalOpen(true);
        return null;
      }
      const ownedStudiosCount = myStudios.filter((st) => st.ownerId === user.id).length;
      if (ownedStudiosCount >= 20) {
        showToast('Você atingiu o limite máximo de 20 Studios.');
        return null;
      }
      const cleanName = name.trim() || `Studio de ${user.name.split(' ')[0]}`;
      const initials = cleanName
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('') || 'ST';
      const studioId = `studio-${Date.now()}`;
      const newStudio: Studio = {
        id: studioId,
        ownerId: user.id,
        memberUids: [user.id],
        memberRoles: { [user.id]: 'admin' },
        name: cleanName,
        description:
          description.trim() ||
          'Workspace colaborativo para alinhar repertório, cifras, letras e ensaios.',
        avatarInitials: initials,
        coverImage: coverImage.trim() || undefined,
        accentColor: '#7C3AED',
        planName: 'Synora Completo',
        maxSessions: 50,
        members: [
          {
            id: `mem-${user.id}`,
            uid: user.id,
            name: user.name,
            email: user.email,
            role: 'admin',
            instrument: user.mainInstrument,
            avatarImage: user.avatarImage,
            initials: user.initials,
            online: true,
          },
        ],
        invites: [],
        sessions: [],
        notes: [],
        chat: [],
        updatedAt: new Date().toISOString(),
      };

      setLocal((prev) => ({
        ...prev,
        studios: [newStudio, ...prev.studios],
        activeStudioId: newStudio.id,
      }));
      void saveStudioCloud(newStudio);
      showToast(`Studio "${cleanName}" criado.`);
      return newStudio;
    },
    [
      user,
      myStudios,
      saveStudioCloud,
      showToast,
    ]
  );

  const deleteStudio = useCallback(
    (studioId: string) => {
      if (!user) return;
      setLocal((prev) => {
        const remaining = prev.studios.filter((st) => st.id !== studioId);
        return {
          ...prev,
          studios: remaining,
          activeStudioId:
            prev.activeStudioId === studioId ? remaining[0]?.id || null : prev.activeStudioId,
        };
      });
      if (auth.currentUser) {
        void deleteDoc(doc(db, 'studios', studioId)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, `studios/${studioId}`)
        );
      }
      showToast('Studio excluído.');
    },
    [user, showToast]
  );

  const leaveStudio = useCallback(
    (studioId: string) => {
      if (!user) return;
      const target = local.studios.find((st) => st.id === studioId);
      if (!target) return;
      if (target.ownerId === user.id) {
        deleteStudio(studioId);
        return;
      }
      const fbUid = auth.currentUser?.uid || user.id;
      const userEmail = user.email?.trim().toLowerCase();
      const nextMembers = target.members.filter(
        (m) =>
          m.uid !== fbUid &&
          m.uid !== user.id &&
          m.id !== fbUid &&
          m.id !== `mem-${fbUid}` &&
          m.id !== user.id &&
          !(userEmail && m.email?.trim().toLowerCase() === userEmail)
      );
      const nextMemberUids = target.memberUids.filter((id) => id !== fbUid && id !== user.id);
      const nextMemberRoles = buildMemberRolesMap(
        { ...target, members: nextMembers },
        target.ownerId
      );
      const nowIso = new Date().toISOString();

      if (auth.currentUser) {
        void updateDoc(doc(db, 'studios', studioId), {
          memberUids: nextMemberUids,
          members: nextMembers.map((m) => ({
            id: m.id,
            uid: m.uid || '',
            name: m.name,
            email: m.email,
            role: m.role,
            instrument: m.instrument,
            avatarImage: m.avatarImage && m.avatarImage.length <= 50000 ? m.avatarImage : '',
            initials: m.initials,
            online: m.online,
            ...(m.viewingSongId ? { viewingSongId: m.viewingSongId } : {}),
          })),
          memberRoles: nextMemberRoles,
          updatedAt: nowIso,
        }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `studios/${studioId}`));
      }

      setLocal((prev) => {
        const remaining = prev.studios.filter((st) => st.id !== studioId);
        return {
          ...prev,
          studios: remaining,
          activeStudioId:
            prev.activeStudioId === studioId ? remaining[0]?.id || null : prev.activeStudioId,
        };
      });
      showToast(`Você saiu de "${target.name}".`);
    },
    [user, local.studios, deleteStudio, showToast]
  );

  const createSession = useCallback(
    (name: string, dateLabel: string): { ok: boolean; error?: string } => {
      if (!user) {
        setAuthModalOpen(true);
        return { ok: false };
      }
      if (!activeStudio) {
        showToast('Crie ou participe de um Studio primeiro.');
        return { ok: false };
      }
      if (activeStudioRole === 'viewer') {
        showToast('Visualizadores têm acesso apenas de leitura neste Studio.');
        return { ok: false };
      }
      const effectiveMax = 50;
      if (activeStudio.sessions.length >= effectiveMax) {
        showToast(t.studio.limitReachedTitle);
        return { ok: false, error: t.studio.limitReachedTitle };
      }
      const newSess = {
        id: `sess-${Date.now()}`,
        name: name.trim() || 'Nova Sessão',
        dateLabel: dateLabel.trim() || 'Ensaio agendado',
        songs: [],
      };
      updateActiveStudio((st) => ({
        ...st,
        sessions: [...st.sessions, newSess],
      }));
      showToast(`Sessão "${newSess.name}" criada.`);
      return { ok: true };
    },
    [
      user,
      activeStudio,
      activeStudioRole,
      updateActiveStudio,
      showToast,
      t.studio.limitReachedTitle,
    ]
  );

  const deleteSession = useCallback(
    (sessionId: string) => {
      if (activeStudioRole === 'viewer') {
        showToast('Visualizadores têm acesso apenas de leitura neste Studio.');
        return;
      }
      updateActiveStudio((st) => ({
        ...st,
        sessions: st.sessions.filter((s) => s.id !== sessionId),
        notes: st.notes.filter((n) => n.sessionId !== sessionId),
      }));
      showToast('Sessão removida.');
    },
    [activeStudioRole, updateActiveStudio, showToast]
  );

  const addSongToSession = useCallback(
    (sessionId: string, songId: string, targetKey?: string) => {
      requireAuth(() => {
        if (activeStudioRole === 'viewer') {
          showToast('Visualizadores não podem adicionar músicas ao Studio.');
          return;
        }
        updateActiveStudio((st) => ({
          ...st,
          sessions: st.sessions.map((sess) => {
            if (sess.id !== sessionId) return sess;
            if (sess.songs.some((item) => item.songId === songId)) return sess;
            return { ...sess, songs: [...sess.songs, { songId, targetKey }] };
          }),
        }));
        showToast('Música adicionada à sessão do Studio.');
      });
    },
    [requireAuth, activeStudioRole, updateActiveStudio, showToast]
  );

  const removeSongFromSession = useCallback(
    (sessionId: string, songId: string) => {
      if (activeStudioRole === 'viewer') {
        showToast('Visualizadores têm acesso apenas de leitura neste Studio.');
        return;
      }
      updateActiveStudio((st) => ({
        ...st,
        sessions: st.sessions.map((sess) =>
          sess.id === sessionId
            ? { ...sess, songs: sess.songs.filter((s) => s.songId !== songId) }
            : sess
        ),
      }));
    },
    [activeStudioRole, updateActiveStudio, showToast]
  );

  const moveSongInSession = useCallback(
    (sessionId: string, index: number, direction: -1 | 1) => {
      if (activeStudioRole === 'viewer') {
        showToast('Visualizadores têm acesso apenas de leitura neste Studio.');
        return;
      }
      updateActiveStudio((st) => ({
        ...st,
        sessions: st.sessions.map((sess) => {
          if (sess.id !== sessionId) return sess;
          const target = index + direction;
          if (target < 0 || target >= sess.songs.length) return sess;
          const copy = [...sess.songs];
          const [moved] = copy.splice(index, 1);
          copy.splice(target, 0, moved);
          return { ...sess, songs: copy };
        }),
      }));
    },
    [activeStudioRole, updateActiveStudio, showToast]
  );

  const addStudioNote = useCallback(
    (sessionId: string, content: string, songId?: string) => {
      if (!user || !content.trim() || !activeStudio) return;
      if (activeStudioRole === 'viewer') {
        showToast('Visualizadores têm acesso apenas de leitura neste Studio.');
        return;
      }
      const note = {
        id: `note-${Date.now()}`,
        sessionId,
        songId,
        authorName: user.name.split(' ')[0],
        instrument: user.mainInstrument,
        content: content.trim(),
        createdAt: 'Agora',
      };
      updateActiveStudio((st) => ({
        ...st,
        notes: [note, ...st.notes],
      }));
    },
    [user, activeStudio, activeStudioRole, updateActiveStudio, showToast]
  );

  const deleteStudioNote = useCallback(
    (noteId: string) => {
      if (activeStudioRole === 'viewer') {
        showToast('Visualizadores têm acesso apenas de leitura neste Studio.');
        return;
      }
      updateActiveStudio((st) => ({
        ...st,
        notes: st.notes.filter((n) => n.id !== noteId),
      }));
      showToast('Anotação removida.');
    },
    [activeStudioRole, updateActiveStudio, showToast]
  );

  const sendChatMessage = useCallback(
    (text: string) => {
      if (!user || !text.trim() || !activeStudio) return;
      if (activeStudioRole === 'viewer') {
        showToast('Visualizadores têm acesso apenas de leitura no chat.');
        return;
      }
      const cleanText = text.trim();
      const now = new Date();
      const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const msgId = `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const senderName = user.name.split(' ')[0];

      seenChatMsgIdsRef.current.add(msgId);
      primedStudioIdsRef.current.add(activeStudio.id);

      updateActiveStudio((st) => ({
        ...st,
        chat: [
          ...st.chat,
          {
            id: msgId,
            senderName,
            senderInstrument: user.mainInstrument,
            text: cleanText,
            timestamp,
          },
        ],
      }));

      triggerChatNotification({
        id: msgId,
        studioId: activeStudio.id,
        studioName: activeStudio.name,
        senderName,
        text: cleanText,
        timestamp,
        read: false,
      });
    },
    [user, activeStudio, activeStudioRole, updateActiveStudio, showToast, triggerChatNotification]
  );

  const deleteChatMessage = useCallback(
    (messageId: string) => {
      if (activeStudioRole === 'viewer') {
        showToast('Visualizadores têm acesso apenas de leitura.');
        return;
      }
      updateActiveStudio((st) => ({
        ...st,
        chat: st.chat.filter((m) => m.id !== messageId),
      }));
    },
    [activeStudioRole, updateActiveStudio, showToast]
  );

  const clearStudioChat = useCallback(() => {
    if (!activeStudio) return;
    if (activeStudioRole !== 'admin') {
      showToast('Apenas o Administrador pode limpar o histórico do chat.');
      return;
    }
    updateActiveStudio((st) => ({
      ...st,
      chat: [],
    }));
    showToast('Conversa do chat apagada.');
  }, [activeStudio, activeStudioRole, updateActiveStudio, showToast]);

  const getInviteShareUrl = useCallback((invite: { id: string; token?: string }): string => {
    const token = invite.token || invite.id;
    if (typeof window === 'undefined') return `?invite=${token}`;
    return `${window.location.origin}/?invite=${encodeURIComponent(token)}`;
  }, []);

  const sendStudioInvite = useCallback(
    async (
      email: string,
      role: StudioRole
    ): Promise<{ inviteId: string; shareUrl: string } | null> => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !activeStudio || !user) return null;
      if (activeStudioRole !== 'admin') {
        showToast('Apenas o Administrador pode enviar convites neste Studio.');
        return null;
      }

      if (activeStudio.members.some((m) => m.email?.trim().toLowerCase() === cleanEmail)) {
        showToast('Este integrante já faz parte do Studio.');
        return null;
      }
      const maxMembers = 50;
      if (activeStudio.members.length >= maxMembers) {
        showToast(`Limite de ${maxMembers} membros atingido.`);
        return null;
      }

      // Cancel any older pending invite for the same email so re-inviting is clean
      const oldPendingSameEmail = (activeStudio.invites || []).filter(
        (i) => i.email?.trim().toLowerCase() === cleanEmail
      );
      if (auth.currentUser && oldPendingSameEmail.length > 0) {
        for (const oldInv of oldPendingSameEmail) {
          resolvedInviteIdsRef.current.add(oldInv.id);
          void updateDoc(doc(db, 'studioInvites', oldInv.id), {
            status: 'cancelled',
            updatedAt: new Date().toISOString(),
          }).catch(() => {});
        }
      }

      const randomToken =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : Array.from(crypto.getRandomValues(new Uint8Array(16)))
              .map((b) => b.toString(16).padStart(2, '0'))
              .join('');
      const inviteId = `inv-${randomToken}`;
      const nowIso = new Date().toISOString();
      const shareUrl = getInviteShareUrl({ id: inviteId, token: inviteId });

      const newInviteObj = {
        id: inviteId,
        email: cleanEmail,
        role,
        status: 'pending' as const,
        sentAt: 'Agora mesmo',
        token: inviteId,
        studioId: activeStudio.id,
        studioName: activeStudio.name,
        inviterUid: user.id,
        inviterName: user.name,
      };

      const remainingInvites = (activeStudio.invites || []).filter(
        (i) => i.email?.trim().toLowerCase() !== cleanEmail
      );

      const nextStudio: Studio = {
        ...activeStudio,
        invites: [newInviteObj, ...remainingInvites],
        updatedAt: nowIso,
      };

      setLocal((prev) => ({
        ...prev,
        studios: prev.studios.map((st) => (st.id === activeStudio.id ? nextStudio : st)),
      }));

      if (auth.currentUser) {
        await saveStudioCloud(nextStudio);

        const cloudInvite: CloudStudioInvite = {
          id: inviteId,
          studioId: activeStudio.id,
          studioName: activeStudio.name,
          ...(activeStudio.coverImage && activeStudio.coverImage.length <= 350000
            ? { studioCover: activeStudio.coverImage }
            : {}),
          inviterUid: auth.currentUser.uid,
          inviterName: user.name,
          recipientEmail: cleanEmail,
          role,
          token: inviteId,
          status: 'pending',
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        try {
          await setDoc(doc(db, 'studioInvites', inviteId), cloudInvite);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `studioInvites/${inviteId}`);
        }
      }

      showToast(`Convite enviado para ${cleanEmail}! Link pronto para compartilhar.`);
      return { inviteId, shareUrl };
    },
    [activeStudio, activeStudioRole, user, getInviteShareUrl, saveStudioCloud, showToast]
  );

  const addMemberDirect = useCallback(
    (name: string, email: string, instrument: InstrumentType, role: StudioRole) => {
      if (!activeStudio) return;
      if (activeStudioRole !== 'admin') {
        showToast('Apenas o Administrador pode adicionar integrantes.');
        return;
      }
      const maxMembers = 50;
      if (activeStudio.members.length >= maxMembers) {
        showToast(`Limite de ${maxMembers} membros atingido.`);
        return;
      }
      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanName && !cleanEmail) return;
      const displayName =
        cleanName ||
        cleanEmail.split('@')[0].charAt(0).toUpperCase() + cleanEmail.split('@')[0].slice(1);
      const initials =
        displayName
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || '')
          .join('') || 'MS';

      let added = false;
      updateActiveStudio((st) => {
        if (cleanEmail && st.members.some((m) => m.email.toLowerCase() === cleanEmail)) {
          return st;
        }
        added = true;
        return {
          ...st,
          members: [
            ...st.members,
            {
              id: `mem-${Date.now()}`,
              name: displayName,
              email: cleanEmail || `${displayName.toLowerCase().replace(/\s+/g, '.')}@synora.app`,
              role,
              instrument,
              initials,
              online: true,
            },
          ],
        };
      });
      if (added) showToast(`Integrante "${displayName}" adicionado ao Studio.`);
    },
    [activeStudio, activeStudioRole, updateActiveStudio, showToast]
  );

  const removeStudioMember = useCallback(
    (memberId: string) => {
      if (!activeStudio) return;
      if (activeStudioRole !== 'admin') {
        showToast('Apenas o Administrador pode remover integrantes.');
        return;
      }
      const target = activeStudio.members.find((m) => m.id === memberId);
      if (!target) return;
      const derivedUid =
        target.uid || (target.id.startsWith('mem-') ? target.id.slice(4) : '');
      const targetEmail = target.email?.trim().toLowerCase();

      if (
        derivedUid === activeStudio.ownerId ||
        (user &&
          target.id === `mem-${user.id}` &&
          activeStudio.ownerId === user.id)
      ) {
        showToast('O criador do Studio não pode ser removido por aqui.');
        return;
      }

      updateActiveStudio((st) => {
        const nextMembers = st.members.filter(
          (m) =>
            m.id !== memberId &&
            (!derivedUid || m.uid !== derivedUid) &&
            (!targetEmail || m.email?.trim().toLowerCase() !== targetEmail)
        );
        const uidsToRemove = new Set<string>();
        if (derivedUid && derivedUid !== st.ownerId) uidsToRemove.add(derivedUid);
        for (const m of st.members) {
          if (
            targetEmail &&
            m.email?.trim().toLowerCase() === targetEmail &&
            m.uid &&
            m.uid !== st.ownerId
          ) {
            uidsToRemove.add(m.uid);
          }
        }
        const nextMemberUids = (st.memberUids || []).filter(
          (u) => u === st.ownerId || !uidsToRemove.has(u)
        );
        const nextMemberRoles = buildMemberRolesMap(
          { ...st, members: nextMembers },
          st.ownerId
        );
        return {
          ...st,
          members: nextMembers,
          memberUids: nextMemberUids,
          memberRoles: nextMemberRoles,
        };
      });
      showToast(
        `Integrante "${target.name}" removido. Você pode enviar um novo convite quando quiser.`
      );
    },
    [activeStudio, activeStudioRole, user, updateActiveStudio, showToast]
  );

  const acceptInviteDemo = useCallback(
    (inviteId: string) => {
      if (!activeStudio) return;
      if (activeStudioRole !== 'admin') {
        showToast('Apenas o Administrador pode gerenciar convites.');
        return;
      }
      resolvedInviteIdsRef.current.add(inviteId);
      updateActiveStudio((st) => {
        const inv = st.invites.find((i) => i.id === inviteId);
        if (!inv) return st;
        const nameGuess = inv.email.split('@')[0].split('.')[0];
        const capName = nameGuess.charAt(0).toUpperCase() + nameGuess.slice(1);
        return {
          ...st,
          invites: st.invites.filter((i) => i.id !== inviteId),
          members: [
            ...st.members,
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
        };
      });
      if (auth.currentUser) {
        void updateDoc(doc(db, 'studioInvites', inviteId), {
          status: 'accepted',
          acceptedByUid: auth.currentUser.uid,
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
      }
      showToast('Convite aceito e removido da lista de pendentes!');
    },
    [activeStudio, activeStudioRole, updateActiveStudio, showToast]
  );

  const resendInvite = useCallback(
    (inviteId: string) => {
      if (activeStudioRole !== 'admin') {
        showToast('Apenas o Administrador pode reenviar convites.');
        return;
      }
      updateActiveStudio((st) => ({
        ...st,
        invites: st.invites.map((i) =>
          i.id === inviteId ? { ...i, sentAt: 'Reenviado agora' } : i
        ),
      }));
      if (auth.currentUser) {
        void updateDoc(doc(db, 'studioInvites', inviteId), {
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
      }
      showToast('Convite reenviado na caixa de mensagens.');
    },
    [activeStudioRole, updateActiveStudio, showToast]
  );

  const cancelInvite = useCallback(
    (inviteId: string) => {
      if (activeStudioRole !== 'admin') {
        showToast('Apenas o Administrador pode cancelar convites.');
        return;
      }
      resolvedInviteIdsRef.current.add(inviteId);
      updateActiveStudio((st) => ({
        ...st,
        invites: st.invites.filter((i) => i.id !== inviteId),
      }));
      if (auth.currentUser) {
        void updateDoc(doc(db, 'studioInvites', inviteId), {
          status: 'cancelled',
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
      }
      showToast('Convite cancelado.');
    },
    [activeStudioRole, updateActiveStudio, showToast]
  );

  const dismissPendingLinkInvite = useCallback(() => {
    setPendingLinkInvite(null);
    setPendingInviteToken(null);
  }, []);

  const acceptIncomingInvite = useCallback(
    async (invite: CloudStudioInvite) => {
      if (!auth.currentUser || !user) {
        setAuthModalOpen(true);
        return;
      }
      const fbUid = auth.currentUser.uid;
      const nowIso = new Date().toISOString();
      resolvedInviteIdsRef.current.add(invite.id);

      try {
        // If user is already participating locally, verify against live Firestore before skipping join
        if (myStudios.some((st) => st.id === invite.studioId)) {
          try {
            const liveSnap = await getDoc(doc(db, 'studios', invite.studioId));
            const liveMemberUids = liveSnap.exists()
              ? ((liveSnap.data().memberUids as string[]) || [])
              : [];
            if (liveSnap.exists() && liveMemberUids.includes(fbUid)) {
              await updateDoc(doc(db, 'studioInvites', invite.id), {
                status: 'accepted',
                acceptedByUid: fbUid,
                updatedAt: nowIso,
              });
              const liveInvites = ((liveSnap.data().invites as Studio['invites']) || []).filter(
                (i) => i.id !== invite.id && !resolvedInviteIdsRef.current.has(i.id)
              );
              if (liveInvites.length < ((liveSnap.data().invites as Studio['invites']) || []).length) {
                await updateDoc(doc(db, 'studios', invite.studioId), {
                  invites: liveInvites,
                  updatedAt: nowIso,
                }).catch(() => {});
              }
              setLocal((prev) => ({
                ...prev,
                activeStudioId: invite.studioId,
                studios: prev.studios.map((st) =>
                  st.id === invite.studioId ? { ...st, invites: liveInvites } : st
                ),
              }));
              setIncomingInvites((prev) => prev.filter((x) => x.id !== invite.id));
              setPendingLinkInvite(null);
              setPendingInviteToken(null);
              navigate({ page: 'studio' });
              showToast(`Você já faz parte do Studio "${invite.studioName}"!`);
              return;
            }
          } catch {
            // proceed to normal batch join if user was removed in Firestore
          }
        }

        const newMember: StudioMember = {
          id: `mem-${fbUid}`,
          uid: fbUid,
          name: user.name,
          email: (auth.currentUser.email || user.email || invite.recipientEmail).toLowerCase(),
          role: invite.role || 'editor',
          instrument: user.mainInstrument || 'violao',
          avatarImage:
            user.avatarImage && user.avatarImage.length <= 50000 ? user.avatarImage : '',
          initials: user.initials || 'MS',
          online: true,
        };

        const batch = writeBatch(db);
        batch.update(doc(db, 'studioInvites', invite.id), {
          status: 'accepted',
          acceptedByUid: fbUid,
          updatedAt: nowIso,
        });
        batch.update(doc(db, 'studios', invite.studioId), {
          memberUids: arrayUnion(fbUid),
          members: arrayUnion(newMember),
          [`memberRoles.${fbUid}`]: invite.role || 'editor',
          lastInviteId: invite.id,
          updatedAt: nowIso,
        });
        await batch.commit();

        const studioSnap = await getDoc(doc(db, 'studios', invite.studioId));
        if (studioSnap.exists()) {
          const rawJoined = {
            ...(studioSnap.data() as Studio),
            id: studioSnap.id,
          };
          const isJoinedAdmin =
            rawJoined.ownerId === fbUid || rawJoined.memberRoles?.[fbUid] === 'admin';
          const cleanedInvites = isJoinedAdmin
            ? stripResolvedStudioInvites(rawJoined, resolvedInviteIdsRef.current).filter(
                (i) => i.id !== invite.id
              )
            : (rawJoined.invites || []).filter((i) => i.id !== invite.id);

          if (cleanedInvites.length < (rawJoined.invites || []).length) {
            await updateDoc(doc(db, 'studios', invite.studioId), {
              invites: cleanedInvites,
              updatedAt: nowIso,
            }).catch(() => {});
          }

          const joinedStudio: Studio = {
            ...rawJoined,
            invites: cleanedInvites,
          };

          setLocal((prev) => ({
            ...prev,
            studios: [
              joinedStudio,
              ...prev.studios.filter((s) => s.id !== joinedStudio.id),
            ],
            activeStudioId: joinedStudio.id,
          }));
        }

        setIncomingInvites((prev) => prev.filter((x) => x.id !== invite.id));
        setPendingLinkInvite(null);
        setPendingInviteToken(null);
        navigate({ page: 'studio' });
        showToast(`Convite aceito! Você agora participa de "${invite.studioName}".`);
      } catch (err) {
        console.error('Failed to accept invite:', err);
        showToast('Não foi possível aceitar o convite. Tente novamente.');
      }
    },
    [user, myStudios, navigate, showToast]
  );

  const declineIncomingInvite = useCallback(
    async (invite: CloudStudioInvite) => {
      resolvedInviteIdsRef.current.add(invite.id);
      setIncomingInvites((prev) => prev.filter((x) => x.id !== invite.id));
      setPendingLinkInvite(null);
      setPendingInviteToken(null);
      const currentEmail = (auth.currentUser?.email || user?.email || '').trim().toLowerCase();
      if (auth.currentUser && currentEmail && currentEmail === invite.recipientEmail.trim().toLowerCase()) {
        try {
          await updateDoc(doc(db, 'studioInvites', invite.id), {
            status: 'declined',
            updatedAt: new Date().toISOString(),
          });
        } catch (err) {
          console.warn('Decline invite warning:', err);
        }
      }
      showToast(`Convite de "${invite.studioName}" recusado.`);
    },
    [user?.email, showToast]
  );

  const updateMemberRole = useCallback(
    (memberId: string, role: StudioRole) => {
      if (!activeStudio) return;
      if (activeStudioRole !== 'admin') {
        showToast('Apenas o Administrador pode alterar permissões.');
        return;
      }
      const target = activeStudio.members.find((m) => m.id === memberId);
      if (!target) return;
      if (target.uid === activeStudio.ownerId || target.id === `mem-${activeStudio.ownerId}`) {
        showToast('O criador do Studio permanece como Administrador.');
        return;
      }
      updateActiveStudio((st) => {
        const nextMembers = st.members.map((m) => (m.id === memberId ? { ...m, role } : m));
        return {
          ...st,
          members: nextMembers,
          memberRoles: buildMemberRolesMap({ ...st, members: nextMembers }, st.ownerId),
        };
      });
      showToast('Permissão atualizada.');
    },
    [activeStudio, activeStudioRole, updateActiveStudio, showToast]
  );

  const updateStudioSettings = useCallback(
    (name: string, description: string, coverImage?: string) => {
      if (activeStudioRole === 'viewer') {
        showToast('Visualizadores têm acesso apenas de leitura neste Studio.');
        return;
      }
      updateActiveStudio((st) => {
        const nextName = name.trim() || st.name;
        const initials =
          nextName
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase() || '')
            .join('') || st.avatarInitials;
        const nextCover =
          coverImage !== undefined ? coverImage.trim() || undefined : st.coverImage;
        return {
          ...st,
          name: nextName,
          avatarInitials: initials,
          coverImage: nextCover,
          description: description.trim(),
        };
      });
      showToast('Configurações do Studio salvas.');
    },
    [activeStudioRole, updateActiveStudio, showToast]
  );

  const submitReport = useCallback(
    (songId: string, reason: ModerationReport['reason'], details: string) => {
      const song = getSongById(songId);
      const priority: ModerationReport['priority'] = 'standard';
      const report: ModerationReport = {
        id: `rep-${Date.now()}`,
        songId,
        songTitle: song?.title || 'Música',
        reason,
        priority,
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
      showToast('Solicitação enviada para a fila de moderação.');
    },
    [getSongById, showToast]
  );

  const requestMissingSong = useCallback(
    (title: string, artistName: string) => {
      if (!user) {
        setAuthModalOpen(true);
        return;
      }
      const cleanTitle = title.trim().slice(0, 160) || 'Música solicitada';
      const cleanArtist = artistName.trim().slice(0, 100) || 'Artista';
      const safeId = `missing-${cleanTitle}-${cleanArtist}`
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .slice(0, 100);
      const priority: ModerationReport['priority'] = 'standard';
      const report: ModerationReport = {
        id: `req-${Date.now()}`,
        songId: safeId || `missing-${Date.now()}`,
        songTitle: cleanTitle,
        reason: 'missing_song',
        priority,
        details: `Solicitação de inclusão de letra/cifra no catálogo: ${cleanTitle} — ${cleanArtist}`,
        createdAt: new Date().toISOString(),
      };
      setLocal((prev) => ({ ...prev, reports: [report, ...prev.reports] }));
      if (auth.currentUser) {
        void setDoc(doc(db, 'reports', report.id), {
          ...report,
          reporterId: auth.currentUser.uid,
        }).catch((err) => handleFirestoreError(err, OperationType.WRITE, `reports/${report.id}`));
      }
      showToast(`Pedido de "${cleanTitle}" enviado para a fila de inclusão.`);
    },
    [user, showToast]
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

  const triggerUnavailable = useCallback((song: Song) => {
    youtubePlayer.stop();
    previewPlayer.stop();
    audioEngine.stopBackgroundSession();
    setUnavailableSong({ title: song.title, artistName: song.artistName });
    setPlayer((prev) => {
      if (prev.currentSongId !== song.id) return prev;
      return {
        ...prev,
        currentSongId: prev.queueSongIds.length <= 1 ? null : prev.currentSongId,
        isPlaying: false,
        currentTimeSec: 0,
      };
    });
  }, []);

  const syncPlaybackToCloud = useCallback(
    (
      nextState: PlayerState,
      override?: {
        targetDevice?: PlaybackDeviceEntry;
        commandId?: string;
        songOverride?: Song;
        padOverride?: { playing: boolean; key: string; texture: PadTexture; volume: number };
      }
    ) => {
      if (nextState.activeDeviceId === TV_CAST_DEVICE_ID || override?.targetDevice?.id === TV_CAST_DEVICE_ID) {
        return;
      }
      const fbUser = auth.currentUser;
      if (!fbUser || !fbUser.emailVerified) return;
      const uid = fbUser.uid;
      const nowMs = Date.now();

      let target: PlaybackDeviceEntry = override?.targetDevice || localDevice;
      if (!override?.targetDevice && nextState.activeDeviceId) {
        if (nextState.activeDeviceId === localDevice.id) {
          target = localDevice;
        } else {
          const known = syncDevicesMapRef.current[nextState.activeDeviceId];
          target = known || {
            id: nextState.activeDeviceId,
            name: nextState.activeDeviceName || 'Outro dispositivo',
            type: nextState.activeDeviceType || 'desktop',
            lastSeenMs: nowMs,
          };
        }
      }

      const mergedDevices: Record<string, PlaybackDeviceEntry> = {
        ...syncDevicesMapRef.current,
        [localDevice.id]: {
          id: localDevice.id,
          name: localDevice.name.slice(0, 80),
          type: localDevice.type,
          lastSeenMs: nowMs,
        },
      };
      if (target.id !== localDevice.id) {
        mergedDevices[target.id] = {
          id: target.id.slice(0, 128),
          name: target.name.slice(0, 80),
          type: target.type === 'mobile' ? 'mobile' : 'desktop',
          lastSeenMs: mergedDevices[target.id]?.lastSeenMs || nowMs,
        };
      }

      const sortedEntries = Object.values(mergedDevices)
        .sort((a, b) => {
          if (a.id === localDevice.id) return -1;
          if (b.id === localDevice.id) return 1;
          if (a.id === target.id) return -1;
          if (b.id === target.id) return 1;
          return (b.lastSeenMs || 0) - (a.lastSeenMs || 0);
        })
        .slice(0, 12);

      const boundedDevices: Record<string, PlaybackDeviceEntry> = {};
      for (const dev of sortedEntries) {
        boundedDevices[dev.id] = {
          id: dev.id.slice(0, 128),
          name: dev.name.slice(0, 80),
          type: dev.type === 'mobile' ? 'mobile' : 'desktop',
          lastSeenMs: Number(dev.lastSeenMs) || nowMs,
        };
      }
      syncDevicesMapRef.current = boundedDevices;
      setSyncDevices(Object.values(boundedDevices));

      const commandId =
        override?.commandId ||
        `cmd-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
      lastSentCommandIdRef.current = commandId;

      const payload: Record<string, unknown> = {
        uid,
        activeDeviceId: target.id.slice(0, 128),
        activeDeviceName: target.name.slice(0, 80),
        activeDeviceType: target.type === 'mobile' ? 'mobile' : 'desktop',
        isPlaying: Boolean(nextState.isPlaying),
        commandId,
        devices: boundedDevices,
        updatedAt: new Date(nowMs).toISOString(),
      };

      if (nextState.currentSongId) {
        const safeSongId = nextState.currentSongId.slice(0, 128);
        payload.songId = safeSongId;
        const currentSongObj =
          override?.songOverride && override.songOverride.id === nextState.currentSongId
            ? override.songOverride
            : getSongByIdRef.current(nextState.currentSongId);
        if (currentSongObj) {
          payload.songSnapshot = buildCompactSongSnapshot(currentSongObj);
        }
        const qIds = (
          nextState.queueSongIds.length > 0 ? nextState.queueSongIds : [safeSongId]
        ).slice(0, 100);
        const qIdx = Math.max(
          0,
          Math.min(Math.max(0, qIds.length - 1), Math.floor(nextState.queueIndex || 0))
        );
        payload.queueSongIds = qIds;
        payload.queueIndex = qIdx;

        const qStart = Math.max(0, qIdx - 5);
        const qSlice = qIds.slice(qStart, qStart + 25);
        const seenSnapIds = new Set<string>();
        const qSnaps: PlaybackSyncSnapshot[] = [];
        for (const qId of qSlice) {
          if (seenSnapIds.has(qId)) continue;
          seenSnapIds.add(qId);
          const qSong = getSongByIdRef.current(qId);
          if (qSong) qSnaps.push(buildCompactSongSnapshot(qSong));
        }
        if (qSnaps.length > 0) {
          payload.queueSnapshots = qSnaps;
        }
        if (nextState.queueLabel) {
          payload.queueLabel = nextState.queueLabel.slice(0, 140);
        }
        if (VALID_INSTRUMENTS.has(nextState.activeInstrument)) {
          payload.activeInstrument = nextState.activeInstrument;
        }
        payload.transposeSteps = Math.max(
          -12,
          Math.min(12, Math.round(Number(nextState.transposeSteps) || 0))
        );
        payload.positionSec = Math.max(
          0,
          Math.min(14400, Math.floor(Number(nextState.currentTimeSec) || 0))
        );
        payload.durationSec = Math.max(
          0,
          Math.min(14400, Math.floor(Number(nextState.durationSec) || 240))
        );
        payload.positionUpdatedAtMs = nowMs;
      } else {
        payload.songId = '';
        payload.queueSongIds = [];
        payload.queueIndex = 0;
        payload.positionSec = 0;
        payload.durationSec = 0;
        payload.positionUpdatedAtMs = nowMs;
      }

      const padPayload = override?.padOverride || {
        playing: padStateRef.current.playing,
        key: padStateRef.current.key,
        texture: padStateRef.current.texture,
        volume: padStateRef.current.volume,
      };
      payload.padPlaying = Boolean(padPayload.playing);
      payload.padKey = String(padPayload.key || 'C').slice(0, 16);
      payload.padTexture =
        padPayload.texture === 'worship' || padPayload.texture === 'deep'
          ? padPayload.texture
          : 'warm';
      payload.padVolume = Math.max(0, Math.min(1, Number(padPayload.volume) || 0.55));

      void setDoc(doc(db, 'playbackSync', uid), payload, { merge: true }).catch((err) =>
        handleFirestoreError(err, OperationType.WRITE, `playbackSync/${uid}`)
      );
    },
    [localDevice]
  );
  syncPlaybackToCloudRef.current = syncPlaybackToCloud;

  const sendTvCommand = useCallback((command: TvCastCommandPayload) => {
    if (tvIsRemoteUpdateRef.current) return;
    const ws = tvWsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'playback:command',
          commandId: makeTvCommandId('ctrl'),
          command,
        })
      );
    } else if (tvCastRoomIdRef.current) {
      tvPendingCommandsRef.current = [...tvPendingCommandsRef.current.slice(-10), command];
    }
  }, []);

  const pushQueueToTv = useCallback(
    (
      nextPlayer: PlayerState,
      overrideStartSec?: number,
      primarySongOverride?: Song
    ) => {
      const songId = nextPlayer.currentSongId;
      if (!songId) return;
      const qIds = (nextPlayer.queueSongIds.length > 0 ? nextPlayer.queueSongIds : [songId]).slice(0, 60);
      const seen = new Set<string>();
      const snapshots = [];
      const primary = primarySongOverride || getSongByIdRef.current(songId);
      if (primary) {
        seen.add(primary.id);
        snapshots.push(buildTvSongSnapshot(primary, true));
      }
      for (const id of qIds) {
        if (seen.has(id)) continue;
        seen.add(id);
        const s = getSongByIdRef.current(id);
        if (s) {
          snapshots.push(buildTvSongSnapshot(s, snapshots.length < 3));
        }
      }

      sendTvCommand({
        action: 'play_queue',
        songId,
        queueSongIds: qIds,
        queueLabel: nextPlayer.queueLabel || primary?.album || 'Playlist na TV',
        songSnapshots: snapshots,
        activeInstrument: nextPlayer.activeInstrument,
        transposeSteps: nextPlayer.transposeSteps,
        startSec: overrideStartSec ?? nextPlayer.currentTimeSec ?? 0,
        isPlaying: nextPlayer.isPlaying,
      });

      if (primary && !primary.isAuthorial && (!enrichedSongsRef.current.has(primary.id) || !primary.youtubeId)) {
        void ensureSongDetails(primary.id).then((enriched) => {
          if (
            enriched &&
            tvCastRoomIdRef.current &&
            playerRef.current.currentSongId === enriched.id &&
            playerRef.current.activeDeviceId === TV_CAST_DEVICE_ID
          ) {
            sendTvCommand({
              action: 'update_song_snapshot',
              snapshot: buildTvSongSnapshot(enriched, true),
            });
          }
        });
      }
    },
    [sendTvCommand, ensureSongDetails]
  );

  // WebSocket controller connection to paired TV room on same Wi-Fi / URL
  useEffect(() => {
    if (!tvCastRoomId || route.page === 'tv') {
      if (tvWsRef.current) {
        tvWsRef.current.close();
        tvWsRef.current = null;
      }
      if (!tvCastRoomId) {
        setTvCastStatus('disconnected');
        setTvRoomState(null);
      }
      return;
    }

    let cancelled = false;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;
    let retryDelay = 1200;
    tvInitialJoinSyncedRef.current = false;

    try {
      window.sessionStorage.setItem(TV_CAST_ROOM_STORAGE_KEY, tvCastRoomId);
    } catch {
      // ignore
    }

    const connect = () => {
      if (cancelled) return;
      setTvCastStatus('connecting');
      const ws = new WebSocket(buildTvWsUrl());
      tvWsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        retryDelay = 1200;
        setTvCastError(null);
        ws.send(
          JSON.stringify({
            type: 'controller:join',
            roomId: tvCastRoomId,
            deviceName: localDevice.name,
          })
        );
        if (pingTimer) window.clearInterval(pingTimer);
        pingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25_000);
      };

      ws.onmessage = (event) => {
        let msg: TvServerMessage | null = null;
        try {
          msg = JSON.parse(String(event.data)) as TvServerMessage;
        } catch {
          return;
        }
        if (!msg) return;

        if (msg.type === 'error') {
          setTvCastStatus('error');
          setTvCastError(msg.message);
          if (msg.code === 'ROOM_NOT_FOUND') {
            tvManualDisconnectRef.current = true;
            try {
              window.sessionStorage.removeItem(TV_CAST_ROOM_STORAGE_KEY);
            } catch {
              // ignore
            }
          }
          showToast(msg.message, 4500);
          return;
        }

        if (msg.type === 'room:progress') {
          if (playerRef.current.activeDeviceId !== TV_CAST_DEVICE_ID) return;
          const elapsed = msg.isPlaying
            ? Math.max(0, Math.floor((Date.now() - msg.positionUpdatedAtMs) / 1000))
            : 0;
          const livePos = Math.min(
            msg.durationSec || 14400,
            Math.max(0, Math.floor(msg.positionSec + elapsed))
          );
          setPlayer((prev) =>
            prev.activeDeviceId === TV_CAST_DEVICE_ID
              ? {
                  ...prev,
                  currentTimeSec: livePos,
                  durationSec: msg.durationSec > 0 ? msg.durationSec : prev.durationSec,
                  isPlaying: msg.isPlaying,
                }
              : prev
          );
          return;
        }

        if (msg.type === 'room:state') {
          const st = msg.state;
          setTvCastStatus('connected');
          setTvCastError(null);
          setTvRoomState(st);

          if (tvPendingCommandsRef.current.length > 0) {
            const queued = [...tvPendingCommandsRef.current];
            tvPendingCommandsRef.current = [];
            for (const cmd of queued) {
              ws.send(
                JSON.stringify({
                  type: 'playback:command',
                  commandId: makeTvCommandId('flush'),
                  command: cmd,
                })
              );
            }
          }

          if (!tvInitialJoinSyncedRef.current) {
            tvInitialJoinSyncedRef.current = true;
            const localCurr = playerRef.current;
            if (!st.currentSongId && localCurr.currentSongId) {
              // Push current local song/queue right onto the newly paired TV
              youtubePlayer.pause();
              previewPlayer.pause();
              audioEngine.pauseBackgroundSession();
              const nextState: PlayerState = {
                ...localCurr,
                activeDeviceId: TV_CAST_DEVICE_ID,
                activeDeviceName: st.tvDeviceName || 'TV na rede',
                activeDeviceType: 'tv',
              };
              setPlayer(nextState);
              pushQueueToTv(nextState);
              showToast(`Conectado à ${st.tvDeviceName || 'TV'} (${st.roomId})!`);
              return;
            }
            if (!st.currentSongId) {
              showToast(`Conectado à ${st.tvDeviceName || 'TV'} (${st.roomId})! Escolha uma música ou playlist.`);
            } else {
              showToast(`Conectado à ${st.tvDeviceName || 'TV'} (${st.roomId})!`);
            }
          }

          // Hydrate external songs from TV snapshots
          const snaps = Object.values(st.songSnapshots || {});
          if (snaps.length > 0) {
            setExternalSongs((prev) => {
              let changed = false;
              const next = { ...prev };
              for (const sn of snaps) {
                const existing = next[sn.id];
                if (!existing) {
                  next[sn.id] = snapshotToTvSong(sn);
                  changed = true;
                } else if (
                  (!existing.youtubeId && sn.youtubeId) ||
                  ((!existing.sections || existing.sections.length === 0) && sn.sections?.length)
                ) {
                  next[sn.id] = {
                    ...existing,
                    youtubeId: sn.youtubeId || existing.youtubeId,
                    youtubeFallbackIds: sn.youtubeFallbackIds || existing.youtubeFallbackIds,
                    sections: existing.sections?.length ? existing.sections : sn.sections || [],
                    lyricsSynced: Boolean(existing.lyricsSynced || sn.lyricsSynced),
                  };
                  changed = true;
                }
              }
              return changed ? next : prev;
            });
          }

          // Mirror TV state to local controller UI if TV owns playback (or on initial join with active TV song)
          if (
            playerRef.current.activeDeviceId === TV_CAST_DEVICE_ID ||
            (!playerRef.current.currentSongId && st.currentSongId)
          ) {
            tvIsRemoteUpdateRef.current = true;
            youtubePlayer.pause();
            previewPlayer.pause();
            audioEngine.pauseBackgroundSession();

            const elapsed = st.isPlaying
              ? Math.max(0, Math.floor((Date.now() - st.positionUpdatedAtMs) / 1000))
              : 0;
            const livePos = st.durationSec > 0
              ? Math.min(st.durationSec, Math.max(0, Math.floor(st.positionSec + elapsed)))
              : Math.max(0, Math.floor(st.positionSec + elapsed));
            const inst = VALID_INSTRUMENTS.has(st.activeInstrument as InstrumentType)
              ? (st.activeInstrument as InstrumentType)
              : playerRef.current.activeInstrument;

            setPlayer((prev) => ({
              ...prev,
              currentSongId: st.currentSongId,
              queueSongIds: st.queueSongIds,
              queueIndex: st.queueIndex,
              queueLabel: st.queueLabel || prev.queueLabel,
              isPlaying: st.isPlaying,
              currentTimeSec: livePos,
              durationSec: st.durationSec || prev.durationSec,
              volume: st.volume,
              muted: st.muted,
              shuffle: st.shuffle,
              repeat: st.repeat,
              activeInstrument: inst,
              transposeSteps: st.transposeSteps,
              playbackMode: 'youtube',
              activeDeviceId: TV_CAST_DEVICE_ID,
              activeDeviceName: st.tvDeviceName || 'TV na rede',
              activeDeviceType: 'tv',
            }));

            if (st.currentSongId) {
              syncPresentationSongRoute(st.currentSongId, inst);
            }
            window.setTimeout(() => {
              tvIsRemoteUpdateRef.current = false;
            }, 0);
          }
        }
      };

      ws.onclose = () => {
        if (pingTimer) {
          window.clearInterval(pingTimer);
          pingTimer = null;
        }
        if (tvWsRef.current === ws) {
          tvWsRef.current = null;
        }
        if (cancelled || tvManualDisconnectRef.current) return;
        setTvCastStatus('connecting');
        reconnectTimer = window.setTimeout(connect, retryDelay);
        retryDelay = Math.min(5000, Math.round(retryDelay * 1.5));
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (pingTimer) window.clearInterval(pingTimer);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (tvWsRef.current) {
        tvWsRef.current.close();
        tvWsRef.current = null;
      }
    };
  }, [tvCastRoomId, route.page, localDevice.name, pushQueueToTv, showToast, syncPresentationSongRoute]);

  const connectToTvRoom = useCallback((rawCode: string) => {
    const clean = rawCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8);
    if (clean.length < 4) {
      setTvCastError('Digite o código exibido na tela da TV.');
      return;
    }
    tvManualDisconnectRef.current = false;
    setTvCastError(null);
    setTvCastStatus('connecting');
    setTvCastRoomId(clean);
  }, []);

  const disconnectTvRoom = useCallback(() => {
    tvManualDisconnectRef.current = true;
    try {
      window.sessionStorage.removeItem(TV_CAST_ROOM_STORAGE_KEY);
    } catch {
      // ignore
    }
    if (tvWsRef.current) {
      tvWsRef.current.close();
      tvWsRef.current = null;
    }
    setTvCastRoomId(null);
    setTvRoomState(null);
    setTvCastStatus('disconnected');
    setTvCastError(null);
    if (playerRef.current.activeDeviceId === TV_CAST_DEVICE_ID) {
      setPlayer((prev) => ({
        ...prev,
        isPlaying: false,
        activeDeviceId: localDevice.id,
        activeDeviceName: localDevice.name,
        activeDeviceType: localDevice.type,
      }));
    }
    showToast('Desconectado da TV.');
  }, [localDevice, showToast]);

  const toggleTvLyrics = useCallback(() => {
    if (!tvCastRoomIdRef.current) return;
    sendTvCommand({ action: 'toggle_lyrics' });
  }, [sendTvCommand]);

  const openTvReceiverView = useCallback(() => {
    navigate({ page: 'tv' });
  }, [navigate]);

  const isCastingToTv = Boolean(
    tvCastRoomId &&
      tvCastStatus === 'connected' &&
      player.activeDeviceId === TV_CAST_DEVICE_ID
  );

  const stopAndClosePlayer = useCallback(() => {
    if (seekSyncTimerRef.current) {
      window.clearTimeout(seekSyncTimerRef.current);
      seekSyncTimerRef.current = null;
    }
    const wasTvActive = playerRef.current.activeDeviceId === TV_CAST_DEVICE_ID;
    if (wasTvActive && tvCastRoomIdRef.current) {
      sendTvCommand({ action: 'stop' });
    }
    youtubePlayer.stop();
    previewPlayer.stop();
    audioEngine.stopBackgroundSession();
    const nextState: PlayerState = {
      ...playerRef.current,
      currentSongId: null,
      queueSongIds: [],
      queueIndex: 0,
      queueLabel: '',
      isPlaying: false,
      currentTimeSec: 0,
      durationSec: 0,
      loopStartSec: null,
      loopEndSec: null,
      activeDeviceId: wasTvActive && tvCastRoomIdRef.current ? TV_CAST_DEVICE_ID : localDevice.id,
      activeDeviceName:
        wasTvActive && tvCastRoomIdRef.current
          ? tvRoomStateRef.current?.tvDeviceName || 'TV na rede'
          : localDevice.name,
      activeDeviceType: wasTvActive && tvCastRoomIdRef.current ? 'tv' : localDevice.type,
    };
    playerRef.current = nextState;
    setPlayer(nextState);
    syncPlaybackToCloud(nextState, { targetDevice: localDevice });
  }, [localDevice, syncPlaybackToCloud, sendTvCommand]);

  const startTrackAudio = useCallback(
    (
      song: Song,
      volume: number,
      muted: boolean,
      startSec = 0
    ): { ok: boolean; mode: 'youtube' | 'preview'; durationSec: number } => {
      youtubePlayer.pauseInline();

      if (!isLoggedInRef.current) {
        youtubePlayer.stop();
        audioEngine.startBackgroundSession();

        const handlePreviewMissing = () => {
          previewPlayer.stop();
          audioEngine.stopBackgroundSession();
          showToast(
            'Prévia de 30s indisponível para esta faixa. Faça login para ouvir a música completa.',
            4500
          );
          setPlayer((prev) =>
            prev.currentSongId === song.id
              ? { ...prev, isPlaying: false, currentTimeSec: 0 }
              : prev
          );
        };

        const launchPreviewUrl = (url: string, resumeAtSec: number, allowRefresh: boolean) => {
          void previewPlayer.loadAndPlay(
            url,
            volume,
            muted,
            {
              onDuration: (dur) => {
                if (playerRef.current.currentSongId === song.id && dur > 0) {
                  setPlayer((prev) =>
                    prev.currentSongId === song.id && prev.playbackMode === 'preview'
                      ? { ...prev, durationSec: dur }
                      : prev
                  );
                }
              },
              onEnded: () => {
                if (playerRef.current.currentSongId !== song.id) return;
                if (
                  playerRef.current.activeDeviceId &&
                  playerRef.current.activeDeviceId !== localDevice.id
                ) {
                  return;
                }
                if (playerRef.current.repeat === 'one') {
                  previewPlayer.seekTo(0);
                  previewPlayer.play();
                  setPlayer((prev) => ({ ...prev, currentTimeSec: 0 }));
                } else {
                  advanceNextTrackRef.current();
                }
              },
              onError: () => {
                if (playerRef.current.currentSongId !== song.id) return;
                if (allowRefresh) {
                  void fetchRealSongDetails(song).then((fresh) => {
                    if (
                      playerRef.current.currentSongId !== song.id ||
                      !playerRef.current.isPlaying ||
                      isLoggedInRef.current
                    ) {
                      return;
                    }
                    const freshUrl = fresh?.previewUrl;
                    if (freshUrl && freshUrl !== url) {
                      setExternalSongs((prev) => ({
                        ...prev,
                        [song.id]: {
                          ...(prev[song.id] || song),
                          previewUrl: freshUrl,
                        },
                      }));
                      launchPreviewUrl(freshUrl, resumeAtSec, false);
                    } else {
                      handlePreviewMissing();
                    }
                  });
                } else {
                  handlePreviewMissing();
                }
              },
            },
            resumeAtSec
          );
        };

        if (song.previewUrl) {
          launchPreviewUrl(song.previewUrl, startSec, !song.isAuthorial);
          return { ok: true, mode: 'preview', durationSec: 30 };
        }

        if (!song.isAuthorial) {
          previewPlayer.stop();
          const loader = !enrichedSongsRef.current.has(song.id)
            ? ensureSongDetails(song.id)
            : fetchRealSongDetails(song).then((d) =>
                d?.previewUrl ? { ...song, previewUrl: d.previewUrl } : song
              );
          void loader.then((enriched) => {
            if (
              playerRef.current.currentSongId !== song.id ||
              !playerRef.current.isPlaying ||
              isLoggedInRef.current
            ) {
              return;
            }
            const resolvedPreview = enriched?.previewUrl;
            if (resolvedPreview) {
              if (enriched) {
                setExternalSongs((prev) => ({
                  ...prev,
                  [song.id]: {
                    ...(prev[song.id] || enriched),
                    previewUrl: resolvedPreview,
                  },
                }));
              }
              launchPreviewUrl(resolvedPreview, startSec, false);
            } else {
              handlePreviewMissing();
            }
          });
          return { ok: true, mode: 'preview', durationSec: 30 };
        }

        previewPlayer.stop();
        audioEngine.stopBackgroundSession();
        return { ok: false, mode: 'preview', durationSec: 30 };
      }

      previewPlayer.stop();
      audioEngine.stopBackgroundSession();

      const launchYoutubeCandidates = (ytCandidates: string[], resumeAtSec: number) => {
        lastConfirmedPlayingSongRef.current = '';
        ytFallbackRef.current = { songId: song.id, candidates: ytCandidates, index: 0 };

        const launchCandidate = (vid: string) => {
          void youtubePlayer.loadAndPlay(
            vid,
            volume,
            muted,
            {
              onDuration: (dur) => {
                if (playerRef.current.currentSongId === song.id && dur > 0) {
                  const rounded = Math.round(dur);
                  const prevDur = Math.round(playerRef.current.durationSec || 0);
                  const nextP: PlayerState = { ...playerRef.current, durationSec: rounded };
                  playerRef.current = nextP;
                  setPlayer((prev) => ({ ...prev, durationSec: rounded }));
                  if (
                    Math.abs(rounded - prevDur) > 2 &&
                    lastDurationSyncSongRef.current !== song.id &&
                    (!playerRef.current.activeDeviceId ||
                      playerRef.current.activeDeviceId === localDevice.id)
                  ) {
                    lastDurationSyncSongRef.current = song.id;
                    syncPlaybackToCloudRef.current(nextP, { targetDevice: localDevice });
                  }
                }
              },
              onEnded: () => {
                if (playerRef.current.currentSongId !== song.id) return;
                if (
                  playerRef.current.activeDeviceId &&
                  playerRef.current.activeDeviceId !== localDevice.id
                ) {
                  return;
                }
                if (playerRef.current.repeat === 'one') {
                  youtubePlayer.seekTo(0);
                  youtubePlayer.play();
                  setPlayer((prev) => ({ ...prev, currentTimeSec: 0 }));
                } else {
                  advanceNextTrackRef.current();
                }
              },
              onStateChange: (state) => {
                if (playerRef.current.currentSongId !== song.id) return;
                if (
                  playerRef.current.activeDeviceId &&
                  playerRef.current.activeDeviceId !== localDevice.id
                ) {
                  return;
                }
                if (state === 'playing' && lastConfirmedPlayingSongRef.current !== song.id) {
                  lastConfirmedPlayingSongRef.current = song.id;
                  const realTime = Math.floor(youtubePlayer.getCurrentTime());
                  const realDur = Math.round(youtubePlayer.getDuration());
                  const nextP: PlayerState = {
                    ...playerRef.current,
                    isPlaying: true,
                    currentTimeSec: realTime,
                    durationSec: realDur > 0 ? realDur : playerRef.current.durationSec,
                  };
                  playerRef.current = nextP;
                  setPlayer((prev) =>
                    prev.currentSongId === song.id
                      ? {
                          ...prev,
                          isPlaying: true,
                          currentTimeSec: realTime,
                          durationSec: realDur > 0 ? realDur : prev.durationSec,
                        }
                      : prev
                  );
                  syncPlaybackToCloudRef.current(nextP, {
                    targetDevice: localDevice,
                    songOverride: song,
                  });
                }
              },
              onAutoplayBlocked: () => {
                if (playerRef.current.currentSongId !== song.id) return;
                if (
                  playerRef.current.activeDeviceId &&
                  playerRef.current.activeDeviceId !== localDevice.id
                ) {
                  return;
                }
                const pausedP: PlayerState = {
                  ...playerRef.current,
                  isPlaying: false,
                  currentTimeSec: Math.floor(youtubePlayer.getCurrentTime()),
                };
                playerRef.current = pausedP;
                setPlayer((prev) =>
                  prev.currentSongId === song.id
                    ? { ...prev, isPlaying: false, currentTimeSec: pausedP.currentTimeSec }
                    : prev
                );
                syncPlaybackToCloudRef.current(pausedP, {
                  targetDevice: localDevice,
                  songOverride: song,
                });
                showToast(
                  'O navegador pausou a reprodução automática. Clique no vídeo ou em Play neste dispositivo para liberar o som.',
                  5000
                );
              },
              onError: () => {
                if (playerRef.current.currentSongId !== song.id) return;
                const nextIdx = ytFallbackRef.current.index + 1;
                if (
                  ytFallbackRef.current.songId === song.id &&
                  nextIdx < ytFallbackRef.current.candidates.length
                ) {
                  ytFallbackRef.current.index = nextIdx;
                  launchCandidate(ytFallbackRef.current.candidates[nextIdx]);
                } else {
                  triggerUnavailable(song);
                }
              },
            },
            resumeAtSec
          );
        };

        launchCandidate(ytCandidates[0]);
      };

      const ytCandidates = [
        ...(song.youtubeId && song.youtubeEmbedAllowed !== false ? [song.youtubeId] : []),
        ...(song.youtubeFallbackIds || []),
      ].filter((id, idx, arr) => Boolean(id) && arr.indexOf(id) === idx);

      // Fast path: if we already have YouTube IDs (e.g. from phone->PC sync snapshot),
      // start the iframe immediately and enrich lyrics/chords quietly in the background.
      if (ytCandidates.length > 0) {
        launchYoutubeCandidates(ytCandidates, startSec);
        if (!song.isAuthorial && !enrichedSongsRef.current.has(song.id)) {
          void ensureSongDetails(song.id);
        }
        return { ok: true, mode: 'youtube', durationSec: song.durationSec || 240 };
      }

      if (!song.isAuthorial && !enrichedSongsRef.current.has(song.id)) {
        youtubePlayer.stop();
        void ensureSongDetails(song.id).then((enriched) => {
          if (
            playerRef.current.currentSongId !== song.id ||
            !playerRef.current.isPlaying ||
            !isLoggedInRef.current ||
            (playerRef.current.activeDeviceId &&
              playerRef.current.activeDeviceId !== localDevice.id)
          ) {
            return;
          }
          const target = enriched || song;

          const resolvedCandidates = [
            ...(target.youtubeId && target.youtubeEmbedAllowed !== false ? [target.youtubeId] : []),
            ...(target.youtubeFallbackIds || []),
          ].filter((id, idx, arr) => Boolean(id) && arr.indexOf(id) === idx);

          if (resolvedCandidates.length > 0) {
            launchYoutubeCandidates(resolvedCandidates, startSec);
            const nextP: PlayerState = {
              ...playerRef.current,
              playbackMode: 'youtube',
              durationSec: target.durationSec || playerRef.current.durationSec,
              currentTimeSec: startSec > 0 ? startSec : playerRef.current.currentTimeSec,
            };
            playerRef.current = nextP;
            setPlayer((prev) =>
              prev.currentSongId === song.id
                ? {
                    ...prev,
                    playbackMode: 'youtube',
                    durationSec: target.durationSec || prev.durationSec,
                    currentTimeSec: startSec > 0 ? startSec : prev.currentTimeSec,
                  }
                : prev
            );
            if (lastYtSyncSongRef.current !== song.id) {
              lastYtSyncSongRef.current = song.id;
              syncPlaybackToCloudRef.current(nextP, {
                targetDevice: localDevice,
                songOverride: target,
              });
            }
          } else {
            triggerUnavailable(target);
          }
        });
        return { ok: true, mode: 'youtube', durationSec: song.durationSec || 240 };
      }

      youtubePlayer.stop();
      audioEngine.stopBackgroundSession();
      return { ok: false, mode: 'youtube', durationSec: song.durationSec || 240 };
    },
    [ensureSongDetails, triggerUnavailable, localDevice.id, showToast]
  );

  const revokedDevicesRef = useRef<Record<string, number>>({});
  const remoteSignOutLockRef = useRef(false);

  const setAccountSessionMode = useCallback(
    async (mode: SessionMode) => {
      sessionModeRef.current = mode;
      setSessionMode(mode);
      const fbUser = auth.currentUser;
      if (!fbUser || !fbUser.emailVerified || !user || user.provider !== 'google') {
        showToast(
          mode === 'single'
            ? 'Modo sessão única ativado.'
            : 'Múltiplos dispositivos permitidos.'
        );
        return;
      }
      const uid = fbUser.uid;
      const nowMs = Date.now();
      const syncRef = doc(db, 'playbackSync', uid);
      try {
        if (mode === 'single') {
          authSessionMsRef.current = stampAuthSessionMs(nowMs);
        }
        const currDevices = {
          ...syncDevicesMapRef.current,
          [localDevice.id]: { ...localDevice, lastSeenMs: nowMs },
        };
        const basePayload: Record<string, unknown> = {
          uid,
          activeDeviceId: localDevice.id,
          activeDeviceName: localDevice.name,
          activeDeviceType: localDevice.type,
          isPlaying: Boolean(playerRef.current.isPlaying),
          commandId: lastSentCommandIdRef.current || `sess-${nowMs}`,
          devices:
            mode === 'single'
              ? { [localDevice.id]: { ...localDevice, lastSeenMs: nowMs } }
              : currDevices,
          sessionMode: mode,
          primarySessionDeviceId: localDevice.id,
          sessionUpdatedAtMs: nowMs,
          updatedAt: new Date(nowMs).toISOString(),
        };
        await setDoc(syncRef, basePayload, { merge: true });
        showToast(
          mode === 'single'
            ? 'Sessão única ativada: outros navegadores/computadores foram desconectados.'
            : 'Múltiplos computadores e navegadores liberados simultaneamente.'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `playbackSync/${uid}`);
      }
    },
    [localDevice, showToast, user]
  );

  const disconnectSessionDevice = useCallback(
    async (targetDeviceId: string) => {
      if (!targetDeviceId || targetDeviceId === localDevice.id) return;
      const fbUser = auth.currentUser;
      if (!fbUser || !fbUser.emailVerified) return;
      const uid = fbUser.uid;
      const nowMs = Date.now();
      const nextDevices = { ...syncDevicesMapRef.current };
      const targetName = nextDevices[targetDeviceId]?.name || 'dispositivo';
      delete nextDevices[targetDeviceId];
      if (!nextDevices[localDevice.id]) {
        nextDevices[localDevice.id] = { ...localDevice, lastSeenMs: nowMs };
      }

      const mergedRevokedEntries = Object.entries({
        ...revokedDevicesRef.current,
        [targetDeviceId]: nowMs,
      })
        .sort((a, b) => b[1] - a[1])
        .slice(0, 20);
      const boundedRevoked: Record<string, number> = {};
      for (const [k, v] of mergedRevokedEntries) boundedRevoked[k] = v;
      revokedDevicesRef.current = boundedRevoked;

      syncDevicesMapRef.current = nextDevices;
      setSyncDevices(Object.values(nextDevices));

      try {
        await setDoc(
          doc(db, 'playbackSync', uid),
          {
            uid,
            activeDeviceId: localDevice.id,
            activeDeviceName: localDevice.name,
            activeDeviceType: localDevice.type,
            isPlaying: Boolean(playerRef.current.isPlaying),
            commandId: lastSentCommandIdRef.current || `rev-${nowMs}`,
            devices: nextDevices,
            revokedDevices: boundedRevoked,
            sessionUpdatedAtMs: nowMs,
            updatedAt: new Date(nowMs).toISOString(),
          },
          { merge: true }
        );
        showToast(`${targetName} foi desconectado da sua conta.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `playbackSync/${uid}`);
      }
    },
    [localDevice, showToast]
  );

  const disconnectOtherSessions = useCallback(async () => {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified) return;
    const uid = fbUser.uid;
    const nowMs = Date.now();
    const otherIds = Object.keys(syncDevicesMapRef.current).filter((id) => id !== localDevice.id);
    if (otherIds.length === 0) {
      showToast('Nenhum outro navegador ou computador conectado no momento.');
      return;
    }

    const nextRevoked: Record<string, number> = { ...revokedDevicesRef.current };
    for (const id of otherIds) nextRevoked[id] = nowMs;
    const boundedRevoked: Record<string, number> = {};
    for (const [k, v] of Object.entries(nextRevoked)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)) {
      boundedRevoked[k] = v;
    }
    revokedDevicesRef.current = boundedRevoked;

    const onlyLocal = { [localDevice.id]: { ...localDevice, lastSeenMs: nowMs } };
    syncDevicesMapRef.current = onlyLocal;
    setSyncDevices([onlyLocal[localDevice.id]]);

    try {
      await setDoc(
        doc(db, 'playbackSync', uid),
        {
          uid,
          activeDeviceId: localDevice.id,
          activeDeviceName: localDevice.name,
          activeDeviceType: localDevice.type,
          isPlaying: Boolean(playerRef.current.isPlaying),
          commandId: lastSentCommandIdRef.current || `revall-${nowMs}`,
          devices: onlyLocal,
          revokedDevices: boundedRevoked,
          primarySessionDeviceId: localDevice.id,
          sessionUpdatedAtMs: nowMs,
          updatedAt: new Date(nowMs).toISOString(),
        },
        { merge: true }
      );
      showToast('Todos os outros dispositivos e navegadores foram desconectados.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `playbackSync/${uid}`);
    }
  }, [localDevice, showToast]);

  // Real-time Cross-Device Playback Sync & Multi-Browser Session listener
  useEffect(() => {
    const fbUser = auth.currentUser;
    if (!authReady || !fbUser || !fbUser.emailVerified || !user || user.provider !== 'google') {
      registeredDeviceSessionRef.current = '';
      remoteSignOutLockRef.current = false;
      syncDevicesMapRef.current = { [localDevice.id]: localDevice };
      setSyncDevices([localDevice]);
      return;
    }

    const uid = fbUser.uid;
    const syncRef = doc(db, 'playbackSync', uid);

    const unsub = onSnapshot(
      syncRef,
      (snap) => {
        const nowMs = Date.now();
        if (!snap.exists()) {
          const regKey = `${uid}:${localDevice.id}:${authSessionMsRef.current}`;
          if (registeredDeviceSessionRef.current !== regKey && !playerRef.current.currentSongId) {
            registeredDeviceSessionRef.current = regKey;
            const regCmd = `reg-${nowMs}`;
            lastSentCommandIdRef.current = regCmd;
            void setDoc(syncRef, {
              uid,
              activeDeviceId: localDevice.id,
              activeDeviceName: localDevice.name,
              activeDeviceType: localDevice.type,
              songId: '',
              queueSongIds: [],
              queueIndex: 0,
              isPlaying: false,
              positionSec: 0,
              durationSec: 0,
              positionUpdatedAtMs: nowMs,
              commandId: regCmd,
              devices: {
                [localDevice.id]: { ...localDevice, lastSeenMs: nowMs },
              },
              sessionMode: sessionModeRef.current,
              primarySessionDeviceId: localDevice.id,
              sessionUpdatedAtMs: authSessionMsRef.current || nowMs,
              updatedAt: new Date(nowMs).toISOString(),
            }).catch((err) => handleFirestoreError(err, OperationType.WRITE, `playbackSync/${uid}`));
          }
          return;
        }

        const data = snap.data() as {
          activeDeviceId?: string;
          activeDeviceName?: string;
          activeDeviceType?: PlaybackDeviceType;
          songId?: string;
          songSnapshot?: PlaybackSyncSnapshot;
          queueSongIds?: string[];
          queueSnapshots?: PlaybackSyncSnapshot[];
          queueIndex?: number;
          queueLabel?: string;
          activeInstrument?: InstrumentType;
          transposeSteps?: number;
          isPlaying?: boolean;
          positionSec?: number;
          durationSec?: number;
          positionUpdatedAtMs?: number;
          commandId?: string;
          devices?: Record<string, PlaybackDeviceEntry>;
          sessionMode?: SessionMode;
          primarySessionDeviceId?: string;
          sessionUpdatedAtMs?: number;
          revokedDevices?: Record<string, number>;
          padPlaying?: boolean;
          padKey?: string;
          padTexture?: PadTexture;
          padVolume?: number;
        };

        const remoteSessionMode: SessionMode = data.sessionMode === 'single' ? 'single' : 'multi';
        sessionModeRef.current = remoteSessionMode;
        setSessionMode(remoteSessionMode);

        const remoteRevoked =
          data.revokedDevices && typeof data.revokedDevices === 'object' ? data.revokedDevices : {};
        revokedDevicesRef.current = remoteRevoked;

        const mySessionMs = authSessionMsRef.current || 0;
        const myRevokedAt = remoteRevoked[localDevice.id];
        const kickedByExplicitRevoke =
          typeof myRevokedAt === 'number' && mySessionMs > 0 && myRevokedAt > mySessionMs;
        const kickedBySingleSession =
          remoteSessionMode === 'single' &&
          Boolean(data.primarySessionDeviceId) &&
          data.primarySessionDeviceId !== localDevice.id &&
          typeof data.sessionUpdatedAtMs === 'number' &&
          mySessionMs > 0 &&
          data.sessionUpdatedAtMs > mySessionMs;

        if ((kickedByExplicitRevoke || kickedBySingleSession) && !remoteSignOutLockRef.current) {
          remoteSignOutLockRef.current = true;
          youtubePlayer.stop();
          audioEngine.stopBackgroundSession();
          clearAuthSessionMs();
          authSessionMsRef.current = 0;
          registeredDeviceSessionRef.current = '';
          const msg = kickedBySingleSession
            ? `Sua conta foi conectada em outro dispositivo (${data.activeDeviceName || 'outro navegador'}) e esta sessão foi desconectada automaticamente.`
            : 'Esta sessão foi desconectada remotamente por outro dispositivo da sua conta.';
          void signOut(auth)
            .catch(() => {})
            .finally(() => {
              setUser(null);
              setLocal((prev) => ({ ...prev, localUserOverride: null }));
              showToast(msg, 6500);
            });
          return;
        }

        const rawDevices = data.devices && typeof data.devices === 'object' ? data.devices : {};
        const mergedDevices: Record<string, PlaybackDeviceEntry> = { ...rawDevices };
        const existingLocal = mergedDevices[localDevice.id];
        const regKey = `${uid}:${localDevice.id}:${mySessionMs}`;
        const isNewSessionClaim = registeredDeviceSessionRef.current !== regKey;
        const shouldClaimSinglePrimary =
          remoteSessionMode === 'single' &&
          data.primarySessionDeviceId !== localDevice.id &&
          mySessionMs > (data.sessionUpdatedAtMs || 0);
        const needsDeviceRegister =
          isNewSessionClaim ||
          shouldClaimSinglePrimary ||
          !existingLocal ||
          existingLocal.name !== localDevice.name ||
          nowMs - (existingLocal.lastSeenMs || 0) > 10 * 60_000;

        mergedDevices[localDevice.id] = {
          id: localDevice.id,
          name: localDevice.name,
          type: localDevice.type,
          lastSeenMs: isNewSessionClaim ? nowMs : existingLocal?.lastSeenMs || nowMs,
        };
        syncDevicesMapRef.current = mergedDevices;
        const sortedList = Object.values(mergedDevices).sort((a, b) => {
          if (a.id === localDevice.id) return -1;
          if (b.id === localDevice.id) return 1;
          return (b.lastSeenMs || 0) - (a.lastSeenMs || 0);
        });
        setSyncDevices(sortedList);

        if (needsDeviceRegister) {
          registeredDeviceSessionRef.current = regKey;
          const updatedMap =
            shouldClaimSinglePrimary
              ? { [localDevice.id]: { ...localDevice, lastSeenMs: nowMs } }
              : {
                  ...mergedDevices,
                  [localDevice.id]: { ...localDevice, lastSeenMs: nowMs },
                };
          const boundedEntries = Object.values(updatedMap)
            .sort((a, b) => {
              if (a.id === localDevice.id) return -1;
              if (b.id === localDevice.id) return 1;
              return (b.lastSeenMs || 0) - (a.lastSeenMs || 0);
            })
            .slice(0, 12);
          const boundedMap: Record<string, PlaybackDeviceEntry> = {};
          for (const d of boundedEntries) boundedMap[d.id] = d;
          syncDevicesMapRef.current = boundedMap;

          const registerPatch: Record<string, unknown> = {
            devices: boundedMap,
            updatedAt: new Date(nowMs).toISOString(),
          };
          if (shouldClaimSinglePrimary) {
            registerPatch.primarySessionDeviceId = localDevice.id;
            registerPatch.sessionUpdatedAtMs = mySessionMs || nowMs;
            registerPatch.activeDeviceName = localDevice.name;
          }
          if (typeof myRevokedAt === 'number' && mySessionMs > myRevokedAt) {
            const cleanedRevoked = { ...remoteRevoked };
            delete cleanedRevoked[localDevice.id];
            registerPatch.revokedDevices = cleanedRevoked;
          }

          void setDoc(syncRef, registerPatch, { merge: true }).catch(() => {});
        }

        if (
          !data.commandId ||
          data.commandId === lastSentCommandIdRef.current ||
          data.commandId === lastProcessedCommandIdRef.current
        ) {
          return;
        }
        lastProcessedCommandIdRef.current = data.commandId;

        const incomingSnaps: PlaybackSyncSnapshot[] = [
          ...(data.songSnapshot ? [data.songSnapshot] : []),
          ...(Array.isArray(data.queueSnapshots) ? data.queueSnapshots : []),
        ];
        if (incomingSnaps.length > 0) {
          setExternalSongs((prev) => {
            let changed = false;
            const next = { ...prev };
            for (const sn of incomingSnaps) {
              if (!sn?.id) continue;
              const existing = next[sn.id];
              if (!existing) {
                next[sn.id] = snapshotToSong(sn);
                changed = true;
              } else if (!existing.youtubeId && sn.youtubeId) {
                next[sn.id] = {
                  ...existing,
                  youtubeId: sn.youtubeId,
                  youtubeFallbackIds: sn.youtubeFallbackIds || existing.youtubeFallbackIds,
                };
                changed = true;
              }
            }
            return changed ? next : prev;
          });
        }

        const isRemoteTarget = data.activeDeviceId !== localDevice.id;
        if (
          typeof data.padPlaying === 'boolean' ||
          typeof data.padKey === 'string' ||
          data.padTexture === 'warm' ||
          data.padTexture === 'worship' ||
          data.padTexture === 'deep' ||
          typeof data.padVolume === 'number'
        ) {
          const nextPadPlaying =
            typeof data.padPlaying === 'boolean' ? data.padPlaying : padStateRef.current.playing;
          const nextPadKey =
            typeof data.padKey === 'string' && data.padKey.trim().length > 0
              ? data.padKey.trim().slice(0, 16)
              : padStateRef.current.key;
          const nextPadTexture: PadTexture =
            data.padTexture === 'worship' || data.padTexture === 'deep' || data.padTexture === 'warm'
              ? data.padTexture
              : padStateRef.current.texture;
          const nextPadVolume =
            typeof data.padVolume === 'number' && Number.isFinite(data.padVolume)
              ? Math.max(0, Math.min(1, data.padVolume))
              : padStateRef.current.volume;

          const prevPad = padStateRef.current;
          padStateRef.current = {
            playing: nextPadPlaying,
            key: nextPadKey,
            customKey: prevPad.customKey,
            texture: nextPadTexture,
            volume: nextPadVolume,
          };
          setPadPlaying(nextPadPlaying);
          setPadKeyState(nextPadKey);
          setPadTextureState(nextPadTexture);
          setPadVolumeState(nextPadVolume);

          if (isRemoteTarget) {
            // Keep this device silent while acting as remote controller or observer
            audioEngine.stopPad();
          } else if (nextPadPlaying) {
            const shouldStartOrRestart =
              !prevPad.playing ||
              prevPad.key !== nextPadKey ||
              prevPad.texture !== nextPadTexture;
            audioEngine.setPadVolume(nextPadVolume);
            if (shouldStartOrRestart) {
              audioEngine.startPad(nextPadKey, {
                volume: nextPadVolume,
                texture: nextPadTexture,
              });
            }
          } else {
            audioEngine.stopPad();
          }
        }

        const remoteSongId = data.songId || '';
        const prevPlayer = playerRef.current;

        if (!remoteSongId) {
          youtubePlayer.stop();
          audioEngine.stopBackgroundSession();
          const clearedPlayer: PlayerState = {
            ...prevPlayer,
            currentSongId: null,
            queueSongIds: [],
            queueIndex: 0,
            queueLabel: '',
            isPlaying: false,
            currentTimeSec: 0,
            durationSec: 0,
            loopStartSec: null,
            loopEndSec: null,
            activeDeviceId: data.activeDeviceId || localDevice.id,
            activeDeviceName: data.activeDeviceName || localDevice.name,
            activeDeviceType: data.activeDeviceType || localDevice.type,
          };
          playerRef.current = clearedPlayer;
          setPlayer(clearedPlayer);
          return;
        }

        const elapsedSec =
          data.isPlaying && typeof data.positionUpdatedAtMs === 'number'
            ? Math.max(0, Math.floor((nowMs - data.positionUpdatedAtMs) / 1000))
            : 0;
        const durationSec = Math.max(0, Math.floor(Number(data.durationSec) || 240));
        const rawLivePos = Math.max(0, Math.floor((Number(data.positionSec) || 0) + elapsedSec));
        const livePos = durationSec > 0 ? Math.min(durationSec, rawLivePos) : rawLivePos;
        const queueIds =
          Array.isArray(data.queueSongIds) && data.queueSongIds.length > 0
            ? data.queueSongIds
            : [remoteSongId];
        const queueIndex =
          typeof data.queueIndex === 'number'
            ? Math.max(0, Math.min(queueIds.length - 1, data.queueIndex))
            : Math.max(0, queueIds.indexOf(remoteSongId));
        const inst =
          data.activeInstrument && VALID_INSTRUMENTS.has(data.activeInstrument)
            ? data.activeInstrument
            : prevPlayer.activeInstrument;
        const transposeSteps =
          typeof data.transposeSteps === 'number' ? data.transposeSteps : prevPlayer.transposeSteps;

        if (isRemoteTarget) {
          // Another device owns audio output: pause local YouTube and mirror remote player state
          youtubePlayer.pause();
          audioEngine.pauseBackgroundSession();
          audioEngine.stopPad();
          const remoteMirrored: PlayerState = {
            ...prevPlayer,
            currentSongId: remoteSongId,
            queueSongIds: queueIds,
            queueIndex,
            queueLabel: data.queueLabel || prevPlayer.queueLabel || 'Reprodução',
            isPlaying: Boolean(data.isPlaying),
            currentTimeSec: livePos,
            durationSec: durationSec || prevPlayer.durationSec,
            activeInstrument: inst,
            transposeSteps,
            playbackMode: 'youtube',
            activeDeviceId: data.activeDeviceId,
            activeDeviceName: data.activeDeviceName || 'Outro dispositivo',
            activeDeviceType: data.activeDeviceType || 'desktop',
          };
          playerRef.current = remoteMirrored;
          setPlayer(remoteMirrored);
          syncPresentationSongRoute(remoteSongId, inst);
          return;
        }

        // Playback is assigned to THIS device (transferred here or controlled remotely)
        const rawTargetSong =
          getSongByIdRef.current(remoteSongId) ||
          (data.songSnapshot ? snapshotToSong(data.songSnapshot) : undefined);
        const targetSong =
          rawTargetSong && data.songSnapshot
            ? {
                ...rawTargetSong,
                youtubeId: rawTargetSong.youtubeId || data.songSnapshot.youtubeId,
                youtubeFallbackIds:
                  rawTargetSong.youtubeFallbackIds && rawTargetSong.youtubeFallbackIds.length > 0
                    ? rawTargetSong.youtubeFallbackIds
                    : data.songSnapshot.youtubeFallbackIds,
                durationSec: rawTargetSong.durationSec || data.songSnapshot.durationSec,
              }
            : rawTargetSong;
        const wasRemoteBefore =
          Boolean(prevPlayer.activeDeviceId) && prevPlayer.activeDeviceId !== localDevice.id;

        const nextLocalPlayer: PlayerState = {
          ...prevPlayer,
          currentSongId: remoteSongId,
          queueSongIds: queueIds,
          queueIndex,
          queueLabel: data.queueLabel || prevPlayer.queueLabel || 'Reprodução',
          isPlaying: Boolean(data.isPlaying),
          currentTimeSec: livePos,
          durationSec: durationSec || targetSong?.durationSec || prevPlayer.durationSec,
          activeInstrument: inst,
          transposeSteps,
          playbackMode: 'youtube',
          activeDeviceId: localDevice.id,
          activeDeviceName: localDevice.name,
          activeDeviceType: localDevice.type,
        };
        playerRef.current = nextLocalPlayer;
        setPlayer(nextLocalPlayer);
        syncPresentationSongRoute(remoteSongId, inst);

        if (!data.isPlaying) {
          lastRemoteStartRef.current = { songId: '', atMs: 0 };
          youtubePlayer.pause();
          audioEngine.pauseBackgroundSession();
          if (
            youtubePlayer.isActive() &&
            Math.abs(youtubePlayer.getCurrentTime() - livePos) > 2.5
          ) {
            youtubePlayer.seekTo(livePos);
          }
          return;
        }

        if (targetSong) {
          const candidateIds = [
            targetSong.youtubeId,
            ...(targetSong.youtubeFallbackIds || []),
          ].filter((id): id is string => Boolean(id));
          const sameSongAlreadyActiveOrBooting =
            prevPlayer.currentSongId === remoteSongId &&
            (youtubePlayer.isActive() ||
              candidateIds.some((id) => youtubePlayer.isBusyWithVideo(id)));
          const recentlyStartedSameSong =
            lastRemoteStartRef.current.songId === remoteSongId &&
            nowMs - lastRemoteStartRef.current.atMs < 4000;

          if (sameSongAlreadyActiveOrBooting || recentlyStartedSameSong) {
            if (youtubePlayer.isActive()) {
              if (Math.abs(youtubePlayer.getCurrentTime() - livePos) > 3.5) {
                youtubePlayer.seekTo(livePos);
              }
              audioEngine.stopBackgroundSession();
              if (!youtubePlayer.isPlayingOrBuffering()) {
                youtubePlayer.play();
              }
            }
          } else {
            lastRemoteStartRef.current = { songId: remoteSongId, atMs: nowMs };
            lastYtSyncSongRef.current = '';
            lastDurationSyncSongRef.current = '';
            lastConfirmedPlayingSongRef.current = '';
            startTrackAudio(targetSong, prevPlayer.volume, prevPlayer.muted, livePos);
          }
          if (wasRemoteBefore) {
            showToast(`Reprodução transferida para ${localDevice.name}.`);
          }
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `playbackSync/${uid}`);
      }
    );

    return () => unsub();
  }, [authReady, user?.id, user?.provider, localDevice, startTrackAudio, showToast, syncPresentationSongRoute]);

  const playSong = useCallback(
    (
      songId: string,
      options?: { queueIds?: string[]; queueLabel?: string; instrument?: InstrumentType; transpose?: number }
    ) => {
      const song = getSongById(songId);
      if (!song) return;

      if (seekSyncTimerRef.current) {
        window.clearTimeout(seekSyncTimerRef.current);
        seekSyncTimerRef.current = null;
      }

      youtubePlayer.pauseInline();
      const queue = options?.queueIds && options.queueIds.length > 0 ? options.queueIds : [songId];
      const idx = Math.max(0, queue.indexOf(songId));
      const inst = options?.instrument || playerRef.current.activeInstrument || local.preferences.defaultInstrument;
      const transpose = options?.transpose ?? 0;

      // If casting to a paired TV on the same Wi-Fi / network, send full queue & playback directly to TV
      if (tvCastRoomIdRef.current && playerRef.current.activeDeviceId === TV_CAST_DEVICE_ID) {
        youtubePlayer.stop();
        previewPlayer.stop();
        audioEngine.stopBackgroundSession();

        const tvName = tvRoomStateRef.current?.tvDeviceName || 'TV na rede';
        const nextState: PlayerState = {
          ...playerRef.current,
          currentSongId: songId,
          queueSongIds: queue,
          queueIndex: idx,
          queueLabel: options?.queueLabel || song.album || 'Playlist na TV',
          isPlaying: true,
          currentTimeSec: 0,
          durationSec: song.durationSec || 240,
          activeInstrument: inst,
          transposeSteps: transpose,
          playbackMode: 'youtube',
          loopStartSec: null,
          loopEndSec: null,
          activeDeviceId: TV_CAST_DEVICE_ID,
          activeDeviceName: tvName,
          activeDeviceType: 'tv',
        };
        playerRef.current = nextState;
        setPlayer(nextState);
        pushQueueToTv(nextState, 0, song);
        syncPresentationSongRoute(songId, inst);
        recordListeningProgress(songId, 1, song.durationSec || 240, 'TV na rede');
        return;
      }

      // If another connected device is currently selected as output, keep routing any play action in the app there
      const activeRemoteId = playerRef.current.activeDeviceId;
      if (
        activeRemoteId &&
        activeRemoteId !== localDevice.id &&
        activeRemoteId !== TV_CAST_DEVICE_ID
      ) {
        const remoteTarget: PlaybackDeviceEntry =
          syncDevicesMapRef.current[activeRemoteId] || {
            id: activeRemoteId,
            name: playerRef.current.activeDeviceName || 'Outro dispositivo',
            type: playerRef.current.activeDeviceType === 'mobile' ? 'mobile' : 'desktop',
            lastSeenMs: Date.now(),
          };
        youtubePlayer.pause();
        youtubePlayer.pauseInline();
        previewPlayer.pause();
        audioEngine.pauseBackgroundSession();
        audioEngine.stopPad();
        const nextState: PlayerState = {
          ...playerRef.current,
          currentSongId: songId,
          queueSongIds: queue,
          queueIndex: idx,
          queueLabel: options?.queueLabel || song.album || 'Reprodução',
          isPlaying: true,
          currentTimeSec: 0,
          durationSec: song.durationSec || 240,
          activeInstrument: inst,
          transposeSteps: transpose,
          playbackMode: 'youtube',
          loopStartSec: null,
          loopEndSec: null,
          activeDeviceId: remoteTarget.id,
          activeDeviceName: remoteTarget.name,
          activeDeviceType: remoteTarget.type,
        };
        lastYtSyncSongRef.current = '';
        lastDurationSyncSongRef.current = '';
        playerRef.current = nextState;
        setPlayer(nextState);
        syncPlaybackToCloud(nextState, { targetDevice: remoteTarget });
        syncPresentationSongRoute(songId, inst);
        showToast(`Tocando "${song.title}" em ${remoteTarget.name}.`);
        return;
      }

      const started = startTrackAudio(song, playerRef.current.volume, playerRef.current.muted, 0);
      if (!started.ok) {
        if (started.mode === 'preview') {
          showToast(
            'Prévia de 30s indisponível para esta faixa. Faça login para ouvir a música completa.',
            4500
          );
        } else {
          setUnavailableSong({ title: song.title, artistName: song.artistName });
        }
        return;
      }

      const nextState: PlayerState = {
        ...playerRef.current,
        currentSongId: songId,
        queueSongIds: queue,
        queueIndex: idx,
        queueLabel: options?.queueLabel || song.album || 'Reprodução',
        isPlaying: true,
        currentTimeSec: 0,
        durationSec: started.durationSec,
        activeInstrument: inst,
        transposeSteps: transpose,
        playbackMode: started.mode,
        loopStartSec: null,
        loopEndSec: null,
        activeDeviceId: localDevice.id,
        activeDeviceName: localDevice.name,
        activeDeviceType: localDevice.type,
      };
      lastYtSyncSongRef.current = '';
      lastDurationSyncSongRef.current = '';
      playerRef.current = nextState;
      setPlayer(nextState);
      syncPlaybackToCloud(nextState, { targetDevice: localDevice });
      syncPresentationSongRoute(songId, inst);
      if (started.mode === 'preview') {
        showToast('Reproduzindo prévia (30s). Faça login para ouvir a música completa.', 4500);
        recordListeningProgress(songId, 1, started.durationSec, 'Prévia (30s)');
      } else {
        recordListeningProgress(songId, 1, started.durationSec, 'Música Completa');
      }
    },
    [
      getSongById,
      local.preferences.defaultInstrument,
      startTrackAudio,
      recordListeningProgress,
      localDevice,
      syncPlaybackToCloud,
      syncPresentationSongRoute,
      pushQueueToTv,
      showToast,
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

  const playSongOnDevice = useCallback(
    (
      songId: string,
      options?: { queueIds?: string[]; queueLabel?: string; instrument?: InstrumentType; transpose?: number },
      targetDeviceId?: string
    ) => {
      if (!targetDeviceId || targetDeviceId === localDevice.id) {
        playSong(songId, options);
        return;
      }
      const targetDevice = syncDevicesMapRef.current[targetDeviceId];
      if (!targetDevice) {
        showToast('O dispositivo selecionado não está mais conectado.');
        return;
      }
      const song = getSongById(songId);
      if (!song) return;

      if (seekSyncTimerRef.current) {
        window.clearTimeout(seekSyncTimerRef.current);
        seekSyncTimerRef.current = null;
      }

      // Keep this device silent while acting as a remote control
      youtubePlayer.pause();
      youtubePlayer.pauseInline();
      previewPlayer.pause();
      audioEngine.pauseBackgroundSession();

      const queue = options?.queueIds && options.queueIds.length > 0 ? options.queueIds : [songId];
      const idx = Math.max(0, queue.indexOf(songId));
      const inst =
        options?.instrument || playerRef.current.activeInstrument || local.preferences.defaultInstrument;
      const transpose = options?.transpose ?? 0;

      const nextState: PlayerState = {
        ...playerRef.current,
        currentSongId: songId,
        queueSongIds: queue,
        queueIndex: idx,
        queueLabel: options?.queueLabel || song.album || 'Controle remoto',
        isPlaying: true,
        currentTimeSec: 0,
        durationSec: song.durationSec || 240,
        activeInstrument: inst,
        transposeSteps: transpose,
        playbackMode: 'youtube',
        loopStartSec: null,
        loopEndSec: null,
        activeDeviceId: targetDevice.id,
        activeDeviceName: targetDevice.name,
        activeDeviceType: targetDevice.type,
      };
      lastYtSyncSongRef.current = '';
      lastDurationSyncSongRef.current = '';
      audioEngine.stopPad();
      playerRef.current = nextState;
      setPlayer(nextState);
      syncPlaybackToCloud(nextState, { targetDevice });
      showToast(`Reproduzindo "${song.title}" em ${targetDevice.name}.`);
    },
    [
      localDevice.id,
      playSong,
      getSongById,
      local.preferences.defaultInstrument,
      syncPlaybackToCloud,
      showToast,
    ]
  );

  const playPlaylistOnDevice = useCallback(
    (playlistId: string, targetDeviceId?: string) => {
      const pl = local.playlists.find((p) => p.id === playlistId);
      if (!pl || pl.songIds.length === 0) {
        showToast('Esta playlist ainda está vazia.');
        return;
      }
      playSongOnDevice(
        pl.songIds[0],
        { queueIds: pl.songIds, queueLabel: pl.title },
        targetDeviceId
      );
    },
    [local.playlists, playSongOnDevice, showToast]
  );

  const syncPlaylistQueueToDevice = useCallback(
    (playlistId: string, targetDeviceId?: string) => {
      const pl = local.playlists.find((p) => p.id === playlistId);
      if (!pl || pl.songIds.length === 0) {
        showToast('Adicione pelo menos uma música antes de enviar a fila.');
        return;
      }
      const prev = playerRef.current;
      const effectiveTargetId = targetDeviceId || prev.activeDeviceId || localDevice.id;
      const targetDevice =
        effectiveTargetId === localDevice.id
          ? localDevice
          : syncDevicesMapRef.current[effectiveTargetId];
      if (!targetDevice) {
        showToast('O dispositivo selecionado não está mais conectado.');
        return;
      }

      const currentIdx = prev.currentSongId ? pl.songIds.indexOf(prev.currentSongId) : -1;
      const nextSongId = currentIdx >= 0 ? prev.currentSongId : pl.songIds[0];
      const nextIndex = currentIdx >= 0 ? currentIdx : 0;
      const isKeepingCurrent = currentIdx >= 0;

      const nextState: PlayerState = {
        ...prev,
        currentSongId: nextSongId,
        queueSongIds: [...pl.songIds],
        queueIndex: nextIndex,
        queueLabel: pl.title,
        currentTimeSec: isKeepingCurrent ? prev.currentTimeSec : 0,
        activeDeviceId: targetDevice.id,
        activeDeviceName: targetDevice.name,
        activeDeviceType: targetDevice.type,
      };
      playerRef.current = nextState;
      setPlayer(nextState);
      syncPlaybackToCloud(nextState, { targetDevice });
      showToast(
        targetDevice.id === localDevice.id
          ? `Fila atualizada com "${pl.title}".`
          : `Fila "${pl.title}" enviada para ${targetDevice.name}.`
      );
    },
    [local.playlists, localDevice, syncPlaybackToCloud, showToast]
  );

  const pausePlayback = useCallback(() => {
    const prev = playerRef.current;
    const isTvActive = prev.activeDeviceId === TV_CAST_DEVICE_ID && Boolean(tvCastRoomIdRef.current);
    const isRemoteActive = Boolean(prev.activeDeviceId && prev.activeDeviceId !== localDevice.id);
    if (!isRemoteActive) {
      youtubePlayer.pause();
      previewPlayer.pause();
      audioEngine.pauseBackgroundSession();
    }
    if (isTvActive) {
      sendTvCommand({ action: 'pause' });
    }
    if (prev.isPlaying) {
      const nextState: PlayerState = { ...prev, isPlaying: false };
      playerRef.current = nextState;
      setPlayer(nextState);
      syncPlaybackToCloud(nextState);
    }
  }, [localDevice.id, syncPlaybackToCloud, sendTvCommand]);

  const togglePlayPause = useCallback(() => {
    const prev = playerRef.current;
    if (!prev.currentSongId) return;
    const isTvActive = prev.activeDeviceId === TV_CAST_DEVICE_ID && Boolean(tvCastRoomIdRef.current);
    const isRemoteActive = Boolean(prev.activeDeviceId && prev.activeDeviceId !== localDevice.id);
    const nextPlaying = !prev.isPlaying;

    if (isTvActive) {
      sendTvCommand({ action: nextPlaying ? 'play' : 'pause' });
      setPlayer((p) => ({ ...p, isPlaying: nextPlaying }));
      return;
    }

    if (isRemoteActive) {
      const nextState: PlayerState = { ...prev, isPlaying: nextPlaying };
      playerRef.current = nextState;
      setPlayer(nextState);
      syncPlaybackToCloud(nextState);
      return;
    }

    const song = getSongById(prev.currentSongId);
    if (nextPlaying && song) {
      youtubePlayer.pauseInline();
      if (!isLoggedInRef.current) {
        youtubePlayer.stop();
        if (previewPlayer.isActive()) {
          audioEngine.startBackgroundSession();
          previewPlayer.play();
          const nextState: PlayerState = {
            ...prev,
            isPlaying: true,
            playbackMode: 'preview',
            activeDeviceId: localDevice.id,
            activeDeviceName: localDevice.name,
            activeDeviceType: localDevice.type,
          };
          playerRef.current = nextState;
          setPlayer(nextState);
          syncPlaybackToCloud(nextState, { targetDevice: localDevice });
          showToast('Reproduzindo prévia (30s). Faça login para ouvir a música completa.', 4500);
          return;
        }
        const started = startTrackAudio(
          song,
          prev.volume,
          prev.muted,
          Math.min(prev.currentTimeSec, prev.durationSec || 30)
        );
        if (!started.ok) {
          showToast(
            'Prévia de 30s indisponível para esta faixa. Faça login para ouvir a música completa.',
            4500
          );
          return;
        }
        const nextState: PlayerState = {
          ...prev,
          isPlaying: true,
          playbackMode: 'preview',
          durationSec: started.durationSec,
          activeDeviceId: localDevice.id,
          activeDeviceName: localDevice.name,
          activeDeviceType: localDevice.type,
        };
        playerRef.current = nextState;
        setPlayer(nextState);
        syncPlaybackToCloud(nextState, { targetDevice: localDevice });
        showToast('Reproduzindo prévia (30s). Faça login para ouvir a música completa.', 4500);
        return;
      }

      previewPlayer.stop();
      if (youtubePlayer.isActive() && prev.playbackMode !== 'preview') {
        audioEngine.stopBackgroundSession();
        youtubePlayer.play();
        const nextState: PlayerState = {
          ...prev,
          isPlaying: true,
          playbackMode: 'youtube',
          activeDeviceId: localDevice.id,
          activeDeviceName: localDevice.name,
          activeDeviceType: localDevice.type,
        };
        playerRef.current = nextState;
        setPlayer(nextState);
        syncPlaybackToCloud(nextState, { targetDevice: localDevice });
        return;
      }
      const started = startTrackAudio(song, prev.volume, prev.muted, prev.currentTimeSec);
      if (!started.ok) {
        setUnavailableSong({ title: song.title, artistName: song.artistName });
        return;
      }
      const nextState: PlayerState = {
        ...prev,
        isPlaying: true,
        playbackMode: started.mode,
        durationSec: started.durationSec,
        activeDeviceId: localDevice.id,
        activeDeviceName: localDevice.name,
        activeDeviceType: localDevice.type,
      };
      playerRef.current = nextState;
      setPlayer(nextState);
      syncPlaybackToCloud(nextState, { targetDevice: localDevice });
    } else {
      youtubePlayer.pause();
      previewPlayer.pause();
      audioEngine.pauseBackgroundSession();
      const nextState: PlayerState = {
        ...prev,
        isPlaying: false,
        activeDeviceId: localDevice.id,
        activeDeviceName: localDevice.name,
        activeDeviceType: localDevice.type,
      };
      playerRef.current = nextState;
      setPlayer(nextState);
      syncPlaybackToCloud(nextState, { targetDevice: localDevice });
    }
  }, [getSongById, startTrackAudio, localDevice, syncPlaybackToCloud, sendTvCommand, showToast]);

  const seekTo = useCallback(
    (sec: number) => {
      const prev = playerRef.current;
      const isTvActive = prev.activeDeviceId === TV_CAST_DEVICE_ID && Boolean(tvCastRoomIdRef.current);
      const isRemoteActive = Boolean(prev.activeDeviceId && prev.activeDeviceId !== localDevice.id);
      const clamped = Math.max(0, Math.min(sec, prev.durationSec || sec));
      if (!isRemoteActive) {
        if (prev.playbackMode === 'preview' || previewPlayer.isActive()) {
          previewPlayer.seekTo(clamped);
        } else {
          youtubePlayer.seekTo(clamped);
        }
      }
      const nextState: PlayerState = { ...prev, currentTimeSec: clamped };
      playerRef.current = nextState;
      setPlayer(nextState);
      if (isTvActive) {
        sendTvCommand({ action: 'seek', positionSec: clamped });
        return;
      }
      if (seekSyncTimerRef.current) window.clearTimeout(seekSyncTimerRef.current);
      seekSyncTimerRef.current = window.setTimeout(() => {
        seekSyncTimerRef.current = null;
        syncPlaybackToCloud({ ...playerRef.current, currentTimeSec: clamped });
      }, 350);
    },
    [localDevice.id, syncPlaybackToCloud, sendTvCommand]
  );

  const nextTrack = useCallback(() => {
    if (seekSyncTimerRef.current) {
      window.clearTimeout(seekSyncTimerRef.current);
      seekSyncTimerRef.current = null;
    }
    const prev = playerRef.current;
    if (prev.queueSongIds.length === 0) return;
    const isTvActive = prev.activeDeviceId === TV_CAST_DEVICE_ID && Boolean(tvCastRoomIdRef.current);
    if (isTvActive) {
      sendTvCommand({ action: 'next' });
      return;
    }
    const isRemoteActive = Boolean(prev.activeDeviceId && prev.activeDeviceId !== localDevice.id);
    let nextIdx = prev.queueIndex + 1;
    if (prev.shuffle && prev.queueSongIds.length > 1) {
      nextIdx = Math.floor(Math.random() * prev.queueSongIds.length);
    } else if (nextIdx >= prev.queueSongIds.length) {
      if (prev.repeat === 'all') nextIdx = 0;
      else {
        if (!isRemoteActive) {
          youtubePlayer.stop();
          previewPlayer.stop();
          audioEngine.stopBackgroundSession();
        }
        const stopped: PlayerState = { ...prev, isPlaying: false, currentTimeSec: 0 };
        playerRef.current = stopped;
        setPlayer(stopped);
        syncPlaybackToCloud(stopped);
        return;
      }
    }
    const nextId = prev.queueSongIds[nextIdx];
    const song = getSongById(nextId);
    if (!song) return;

    if (isRemoteActive) {
      const nextState: PlayerState = {
        ...prev,
        currentSongId: nextId,
        queueIndex: nextIdx,
        currentTimeSec: 0,
        durationSec: song.durationSec || 240,
        playbackMode: 'youtube',
        isPlaying: true,
        loopStartSec: null,
        loopEndSec: null,
      };
      playerRef.current = nextState;
      setPlayer(nextState);
      syncPlaybackToCloud(nextState);
      syncPresentationSongRoute(nextId, prev.activeInstrument);
      return;
    }

    const started = startTrackAudio(song, prev.volume, prev.muted, 0);
    if (!started.ok) {
      if (started.mode === 'preview') {
        showToast(
          'Prévia de 30s indisponível para esta faixa. Faça login para ouvir a música completa.',
          4500
        );
      } else {
        setUnavailableSong({ title: song.title, artistName: song.artistName });
      }
      const failedState: PlayerState = {
        ...prev,
        currentSongId: nextId,
        queueIndex: nextIdx,
        currentTimeSec: 0,
        playbackMode: started.mode,
        isPlaying: false,
      };
      playerRef.current = failedState;
      setPlayer(failedState);
      syncPlaybackToCloud(failedState, { targetDevice: localDevice });
      syncPresentationSongRoute(nextId, prev.activeInstrument);
      return;
    }
    const nextState: PlayerState = {
      ...prev,
      currentSongId: nextId,
      queueIndex: nextIdx,
      currentTimeSec: 0,
      durationSec: started.durationSec,
      playbackMode: started.mode,
      isPlaying: true,
      loopStartSec: null,
      loopEndSec: null,
      activeDeviceId: localDevice.id,
      activeDeviceName: localDevice.name,
      activeDeviceType: localDevice.type,
    };
    lastYtSyncSongRef.current = '';
    lastDurationSyncSongRef.current = '';
    playerRef.current = nextState;
    setPlayer(nextState);
    syncPlaybackToCloud(nextState, { targetDevice: localDevice });
    syncPresentationSongRoute(nextId, prev.activeInstrument);
    if (started.mode === 'preview') {
      showToast('Reproduzindo prévia (30s). Faça login para ouvir a música completa.', 4500);
    }
  }, [getSongById, startTrackAudio, localDevice, syncPlaybackToCloud, syncPresentationSongRoute, sendTvCommand, showToast]);

  advanceNextTrackRef.current = nextTrack;

  const prevTrack = useCallback(() => {
    if (seekSyncTimerRef.current) {
      window.clearTimeout(seekSyncTimerRef.current);
      seekSyncTimerRef.current = null;
    }
    const prev = playerRef.current;
    const isTvActive = prev.activeDeviceId === TV_CAST_DEVICE_ID && Boolean(tvCastRoomIdRef.current);
    if (isTvActive) {
      sendTvCommand({ action: 'prev' });
      return;
    }
    const isRemoteActive = Boolean(prev.activeDeviceId && prev.activeDeviceId !== localDevice.id);
    if (prev.currentTimeSec > 4) {
      if (!isRemoteActive) {
        if (prev.playbackMode === 'preview' || previewPlayer.isActive()) {
          previewPlayer.seekTo(0);
        } else {
          youtubePlayer.seekTo(0);
        }
      }
      const rewound: PlayerState = { ...prev, currentTimeSec: 0 };
      playerRef.current = rewound;
      setPlayer(rewound);
      syncPlaybackToCloud(rewound);
      return;
    }
    if (prev.queueSongIds.length === 0) return;
    const prevIdx = prev.queueIndex > 0 ? prev.queueIndex - 1 : prev.queueSongIds.length - 1;
    const prevId = prev.queueSongIds[prevIdx];
    const song = getSongById(prevId);
    if (!song) return;

    if (isRemoteActive) {
      const nextState: PlayerState = {
        ...prev,
        currentSongId: prevId,
        queueIndex: prevIdx,
        currentTimeSec: 0,
        durationSec: song.durationSec || 240,
        playbackMode: 'youtube',
        isPlaying: true,
        loopStartSec: null,
        loopEndSec: null,
      };
      playerRef.current = nextState;
      setPlayer(nextState);
      syncPlaybackToCloud(nextState);
      syncPresentationSongRoute(prevId, prev.activeInstrument);
      return;
    }

    const started = startTrackAudio(song, prev.volume, prev.muted, 0);
    if (!started.ok) {
      if (started.mode === 'preview') {
        showToast(
          'Prévia de 30s indisponível para esta faixa. Faça login para ouvir a música completa.',
          4500
        );
      } else {
        setUnavailableSong({ title: song.title, artistName: song.artistName });
      }
      const failedState: PlayerState = {
        ...prev,
        currentSongId: prevId,
        queueIndex: prevIdx,
        currentTimeSec: 0,
        playbackMode: started.mode,
        isPlaying: false,
      };
      playerRef.current = failedState;
      setPlayer(failedState);
      syncPlaybackToCloud(failedState, { targetDevice: localDevice });
      syncPresentationSongRoute(prevId, prev.activeInstrument);
      return;
    }
    const nextState: PlayerState = {
      ...prev,
      currentSongId: prevId,
      queueIndex: prevIdx,
      currentTimeSec: 0,
      durationSec: started.durationSec,
      playbackMode: started.mode,
      isPlaying: true,
      loopStartSec: null,
      loopEndSec: null,
      activeDeviceId: localDevice.id,
      activeDeviceName: localDevice.name,
      activeDeviceType: localDevice.type,
    };
    lastYtSyncSongRef.current = '';
    lastDurationSyncSongRef.current = '';
    playerRef.current = nextState;
    setPlayer(nextState);
    syncPlaybackToCloud(nextState, { targetDevice: localDevice });
    syncPresentationSongRoute(prevId, prev.activeInstrument);
    if (started.mode === 'preview') {
      showToast('Reproduzindo prévia (30s). Faça login para ouvir a música completa.', 4500);
    }
  }, [getSongById, startTrackAudio, localDevice, syncPlaybackToCloud, syncPresentationSongRoute, sendTvCommand, showToast]);

  const switchPlaybackDevice = useCallback(
    (targetDeviceId?: string) => {
      const prev = playerRef.current;
      if (seekSyncTimerRef.current) {
        window.clearTimeout(seekSyncTimerRef.current);
        seekSyncTimerRef.current = null;
      }

      const currentlyLocal = !prev.activeDeviceId || prev.activeDeviceId === localDevice.id;
      const livePos =
        currentlyLocal && youtubePlayer.isActive()
          ? Math.floor(youtubePlayer.getCurrentTime())
          : prev.currentTimeSec;

      if (targetDeviceId === TV_CAST_DEVICE_ID) {
        if (!tvCastRoomIdRef.current) {
          showToast('Conecte-se a uma TV primeiro pelo código ou QR Code.');
          return;
        }
        youtubePlayer.pause();
        previewPlayer.pause();
        audioEngine.pauseBackgroundSession();
        audioEngine.stopPad();
        const tvName = tvRoomStateRef.current?.tvDeviceName || 'TV na rede';
        const nextState: PlayerState = {
          ...prev,
          currentTimeSec: livePos,
          isPlaying: prev.currentSongId ? true : false,
          activeDeviceId: TV_CAST_DEVICE_ID,
          activeDeviceName: tvName,
          activeDeviceType: 'tv',
        };
        playerRef.current = nextState;
        setPlayer(nextState);
        if (nextState.currentSongId) {
          pushQueueToTv(nextState, livePos);
          showToast(`Vídeo enviado para ${tvName}.`);
        } else {
          showToast(`${tvName} selecionada. Escolha uma música ou playlist.`);
        }
        return;
      }

      if (!prev.currentSongId) {
        const resolvedIdleTarget: PlaybackDeviceEntry | undefined =
          !targetDeviceId || targetDeviceId === localDevice.id
            ? localDevice
            : syncDevicesMapRef.current[targetDeviceId];
        if (!resolvedIdleTarget) {
          showToast('Dispositivo não encontrado na conta.');
          return;
        }
        const nextIdleState: PlayerState = {
          ...prev,
          activeDeviceId: resolvedIdleTarget.id,
          activeDeviceName: resolvedIdleTarget.name,
          activeDeviceType: resolvedIdleTarget.type,
        };
        if (resolvedIdleTarget.id !== localDevice.id) {
          audioEngine.stopPad();
        }
        playerRef.current = nextIdleState;
        setPlayer(nextIdleState);
        syncPlaybackToCloud(nextIdleState, { targetDevice: resolvedIdleTarget });
        showToast(
          resolvedIdleTarget.id === localDevice.id
            ? `Saída definida para este dispositivo (${localDevice.name}).`
            : `Saída definida para ${resolvedIdleTarget.name}. Qualquer música escolhida tocará lá.`
        );
        return;
      }

      const resolvedTarget: PlaybackDeviceEntry | undefined =
        !targetDeviceId || targetDeviceId === localDevice.id
          ? localDevice
          : syncDevicesMapRef.current[targetDeviceId];

      if (!resolvedTarget) {
        showToast('Dispositivo não encontrado na conta.');
        return;
      }

      if (prev.activeDeviceId === TV_CAST_DEVICE_ID && tvCastRoomIdRef.current) {
        sendTvCommand({ action: 'pause' });
      }

      if (resolvedTarget.id === localDevice.id) {
        const song = getSongById(prev.currentSongId);
        const shouldPlay = true;
        if (song) {
          if (
            youtubePlayer.isActive() &&
            song.youtubeId &&
            youtubePlayer.getActiveVideoId() === song.youtubeId
          ) {
            youtubePlayer.seekTo(livePos);
            audioEngine.stopBackgroundSession();
            youtubePlayer.play();
          } else {
            startTrackAudio(song, prev.volume, prev.muted, livePos);
          }
        }
        const nextState: PlayerState = {
          ...prev,
          currentTimeSec: livePos,
          isPlaying: shouldPlay,
          activeDeviceId: localDevice.id,
          activeDeviceName: localDevice.name,
          activeDeviceType: localDevice.type,
        };
        if (padStateRef.current.playing) {
          audioEngine.startPad(padStateRef.current.key, {
            volume: padStateRef.current.volume,
            texture: padStateRef.current.texture,
          });
        }
        playerRef.current = nextState;
        setPlayer(nextState);
        syncPlaybackToCloud(nextState, { targetDevice: localDevice });
        showToast(`Tocando agora neste dispositivo (${localDevice.name}).`);
      } else {
        youtubePlayer.pause();
        audioEngine.pauseBackgroundSession();
        audioEngine.stopPad();
        const nextState: PlayerState = {
          ...prev,
          currentTimeSec: livePos,
          isPlaying: true,
          activeDeviceId: resolvedTarget.id,
          activeDeviceName: resolvedTarget.name,
          activeDeviceType: resolvedTarget.type,
        };
        playerRef.current = nextState;
        setPlayer(nextState);
        syncPlaybackToCloud(nextState, { targetDevice: resolvedTarget });
        showToast(`Reprodução enviada para ${resolvedTarget.name}.`);
      }
    },
    [localDevice, getSongById, startTrackAudio, syncPlaybackToCloud, pushQueueToTv, sendTvCommand, showToast]
  );

  const setVolume = useCallback(
    (vol: number) => {
      if (playerRef.current.activeDeviceId === TV_CAST_DEVICE_ID && tvCastRoomIdRef.current) {
        sendTvCommand({ action: 'set_volume', volume: vol });
        setPlayer((prev) => ({ ...prev, volume: vol, muted: vol > 0 ? false : prev.muted }));
        return;
      }
      setPlayer((prev) => {
        audioEngine.setVolume(vol, prev.muted);
        youtubePlayer.setVolume(vol, prev.muted);
        previewPlayer.setVolume(vol, prev.muted);
        return { ...prev, volume: vol };
      });
    },
    [sendTvCommand]
  );

  const toggleMute = useCallback(() => {
    const nextMuted = !playerRef.current.muted;
    if (playerRef.current.activeDeviceId === TV_CAST_DEVICE_ID && tvCastRoomIdRef.current) {
      sendTvCommand({ action: 'set_mute', muted: nextMuted });
      setPlayer((prev) => ({ ...prev, muted: nextMuted }));
      return;
    }
    setPlayer((prev) => {
      const muted = !prev.muted;
      audioEngine.setVolume(prev.volume, muted);
      youtubePlayer.setVolume(prev.volume, muted);
      previewPlayer.setVolume(prev.volume, muted);
      return { ...prev, muted };
    });
  }, [sendTvCommand]);

  const toggleShuffle = useCallback(() => {
    const nextShuffle = !playerRef.current.shuffle;
    if (playerRef.current.activeDeviceId === TV_CAST_DEVICE_ID && tvCastRoomIdRef.current) {
      sendTvCommand({ action: 'toggle_shuffle', shuffle: nextShuffle });
    }
    setPlayer((prev) => ({ ...prev, shuffle: nextShuffle }));
  }, [sendTvCommand]);

  const cycleRepeat = useCallback(() => {
    const curr = playerRef.current.repeat;
    const next: PlayerState['repeat'] = curr === 'off' ? 'all' : curr === 'all' ? 'one' : 'off';
    if (playerRef.current.activeDeviceId === TV_CAST_DEVICE_ID && tvCastRoomIdRef.current) {
      sendTvCommand({ action: 'cycle_repeat', repeat: next });
    }
    setPlayer((prev) => ({ ...prev, repeat: next }));
  }, [sendTvCommand]);

  const setPlayerInstrument = useCallback(
    (inst: InstrumentType) => {
      const nextState: PlayerState = { ...playerRef.current, activeInstrument: inst };
      setPlayer(nextState);
      if (nextState.activeDeviceId === TV_CAST_DEVICE_ID && tvCastRoomIdRef.current) {
        sendTvCommand({ action: 'set_instrument', instrument: inst });
        return;
      }
      if (nextState.currentSongId) {
        syncPlaybackToCloud(nextState);
      }
    },
    [syncPlaybackToCloud, sendTvCommand]
  );

  const setPlayerTranspose = useCallback(
    (steps: number) => {
      const nextState: PlayerState = { ...playerRef.current, transposeSteps: steps };
      setPlayer(nextState);
      if (nextState.activeDeviceId === TV_CAST_DEVICE_ID && tvCastRoomIdRef.current) {
        sendTvCommand({ action: 'set_transpose', steps });
        return;
      }
      if (nextState.currentSongId) {
        syncPlaybackToCloud(nextState);
      }
    },
    [syncPlaybackToCloud, sendTvCommand]
  );

  const setLoopRange = useCallback((startSec: number | null, endSec: number | null) => {
    setPlayer((prev) => ({
      ...prev,
      loopStartSec: startSec,
      loopEndSec: endSec,
    }));
  }, []);

  const resolvePadTargetDevice = useCallback(
    (targetDeviceId?: string): { device: PlaybackDeviceEntry; isRemote: boolean } => {
      const candidateId = targetDeviceId || playerRef.current.activeDeviceId || localDevice.id;
      if (candidateId && candidateId !== localDevice.id && candidateId !== TV_CAST_DEVICE_ID) {
        const remote = syncDevicesMapRef.current[candidateId];
        if (remote) return { device: remote, isRemote: true };
        if (playerRef.current.activeDeviceId === candidateId) {
          return {
            device: {
              id: candidateId,
              name: playerRef.current.activeDeviceName || 'Outro dispositivo',
              type: playerRef.current.activeDeviceType === 'mobile' ? 'mobile' : 'desktop',
              lastSeenMs: Date.now(),
            },
            isRemote: true,
          };
        }
      }
      return { device: localDevice, isRemote: false };
    },
    [localDevice]
  );

  const togglePad = useCallback(
    (defaultRoot?: string, targetDeviceId?: string) => {
      const prevPad = padStateRef.current;
      const nextPlaying = !prevPad.playing;
      const effectiveRoot = (prevPad.customKey || defaultRoot || prevPad.key || 'C').slice(0, 16);
      const nextPad = {
        ...prevPad,
        playing: nextPlaying,
        key: effectiveRoot,
      };
      padStateRef.current = nextPad;
      setPadPlaying(nextPlaying);
      setPadKeyState(effectiveRoot);

      const { device, isRemote } = resolvePadTargetDevice(targetDeviceId);
      if (isRemote) {
        audioEngine.stopPad();
        syncPlaybackToCloud(playerRef.current, {
          targetDevice: device,
          padOverride: {
            playing: nextPad.playing,
            key: nextPad.key,
            texture: nextPad.texture,
            volume: nextPad.volume,
          },
        });
        showToast(
          nextPlaying
            ? `PAD em ${effectiveRoot} ligado em ${device.name}.`
            : `PAD desligado em ${device.name}.`
        );
      } else {
        if (nextPlaying) {
          audioEngine.startPad(effectiveRoot, {
            volume: nextPad.volume,
            texture: nextPad.texture,
          });
        } else {
          audioEngine.stopPad();
        }
        syncPlaybackToCloud(playerRef.current, {
          targetDevice: localDevice,
          padOverride: {
            playing: nextPad.playing,
            key: nextPad.key,
            texture: nextPad.texture,
            volume: nextPad.volume,
          },
        });
      }
    },
    [localDevice, resolvePadTargetDevice, syncPlaybackToCloud, showToast]
  );

  const setPadKey = useCallback(
    (rootNote: string, defaultRoot?: string, targetDeviceId?: string) => {
      const cleanRoot = (rootNote || 'C').trim().slice(0, 16);
      const prevPad = padStateRef.current;
      const nextCustom = defaultRoot && cleanRoot === defaultRoot ? null : cleanRoot;
      const nextPad = {
        ...prevPad,
        playing: true,
        key: cleanRoot,
        customKey: nextCustom,
      };
      padStateRef.current = nextPad;
      setPadPlaying(true);
      setPadKeyState(cleanRoot);
      setPadCustomKey(nextCustom);

      const { device, isRemote } = resolvePadTargetDevice(targetDeviceId);
      if (isRemote) {
        audioEngine.stopPad();
        syncPlaybackToCloud(playerRef.current, {
          targetDevice: device,
          padOverride: {
            playing: true,
            key: cleanRoot,
            texture: nextPad.texture,
            volume: nextPad.volume,
          },
        });
      } else {
        if (!prevPad.playing) {
          audioEngine.startPad(cleanRoot, {
            volume: nextPad.volume,
            texture: nextPad.texture,
          });
        } else {
          audioEngine.setPadKey(cleanRoot);
        }
        syncPlaybackToCloud(playerRef.current, {
          targetDevice: localDevice,
          padOverride: {
            playing: true,
            key: cleanRoot,
            texture: nextPad.texture,
            volume: nextPad.volume,
          },
        });
      }
    },
    [localDevice, resolvePadTargetDevice, syncPlaybackToCloud]
  );

  const resetPadKey = useCallback(
    (defaultRoot: string, targetDeviceId?: string) => {
      const cleanRoot = (defaultRoot || 'C').trim().slice(0, 16);
      const prevPad = padStateRef.current;
      const nextPad = {
        ...prevPad,
        key: cleanRoot,
        customKey: null,
      };
      padStateRef.current = nextPad;
      setPadKeyState(cleanRoot);
      setPadCustomKey(null);

      const { device, isRemote } = resolvePadTargetDevice(targetDeviceId);
      if (isRemote) {
        audioEngine.stopPad();
        if (prevPad.playing) {
          syncPlaybackToCloud(playerRef.current, {
            targetDevice: device,
            padOverride: {
              playing: prevPad.playing,
              key: cleanRoot,
              texture: nextPad.texture,
              volume: nextPad.volume,
            },
          });
        }
      } else if (prevPad.playing) {
        audioEngine.setPadKey(cleanRoot);
        syncPlaybackToCloud(playerRef.current, {
          targetDevice: localDevice,
          padOverride: {
            playing: prevPad.playing,
            key: cleanRoot,
            texture: nextPad.texture,
            volume: nextPad.volume,
          },
        });
      }
    },
    [localDevice, resolvePadTargetDevice, syncPlaybackToCloud]
  );

  const setPadTexture = useCallback(
    (texture: PadTexture, targetDeviceId?: string) => {
      const prevPad = padStateRef.current;
      const nextPad = { ...prevPad, texture };
      padStateRef.current = nextPad;
      setPadTextureState(texture);

      const { device, isRemote } = resolvePadTargetDevice(targetDeviceId);
      if (isRemote) {
        audioEngine.stopPad();
        syncPlaybackToCloud(playerRef.current, {
          targetDevice: device,
          padOverride: {
            playing: nextPad.playing,
            key: nextPad.key,
            texture,
            volume: nextPad.volume,
          },
        });
      } else {
        audioEngine.setPadTexture(texture);
        syncPlaybackToCloud(playerRef.current, {
          targetDevice: localDevice,
          padOverride: {
            playing: nextPad.playing,
            key: nextPad.key,
            texture,
            volume: nextPad.volume,
          },
        });
      }
    },
    [localDevice, resolvePadTargetDevice, syncPlaybackToCloud]
  );

  const setPadVolume = useCallback(
    (volume: number, targetDeviceId?: string) => {
      const clamped = Math.max(0, Math.min(1, Number(volume) || 0));
      const prevPad = padStateRef.current;
      const nextPad = { ...prevPad, volume: clamped };
      padStateRef.current = nextPad;
      setPadVolumeState(clamped);

      const { device, isRemote } = resolvePadTargetDevice(targetDeviceId);
      if (!isRemote) {
        audioEngine.setPadVolume(clamped);
      } else {
        audioEngine.stopPad();
      }

      if (padVolumeSyncTimerRef.current) {
        window.clearTimeout(padVolumeSyncTimerRef.current);
      }
      padVolumeSyncTimerRef.current = window.setTimeout(() => {
        padVolumeSyncTimerRef.current = null;
        const latest = padStateRef.current;
        syncPlaybackToCloud(playerRef.current, {
          targetDevice: device,
          padOverride: {
            playing: latest.playing,
            key: latest.key,
            texture: latest.texture,
            volume: latest.volume,
          },
        });
      }, 220);
    },
    [resolvePadTargetDevice, syncPlaybackToCloud]
  );

  // Automatically transition player between 30s guest preview and full playback on sign-in / sign-out
  useEffect(() => {
    const wasLoggedIn = prevLoggedInRef.current;
    prevLoggedInRef.current = isLoggedIn;
    if (wasLoggedIn === isLoggedIn) return;

    const curr = playerRef.current;
    if (isLoggedIn) {
      previewPlayer.stop();
      if (!curr.currentSongId || curr.playbackMode !== 'preview') return;
      const song = getSongByIdRef.current(curr.currentSongId);
      if (!song) return;

      if (curr.isPlaying) {
        const started = startTrackAudio(song, curr.volume, curr.muted, 0);
        setPlayer((p) => ({
          ...p,
          playbackMode: started.mode,
          currentTimeSec: 0,
          durationSec: started.durationSec,
          isPlaying: started.ok,
        }));
      } else {
        setPlayer((p) => ({
          ...p,
          playbackMode: 'youtube',
          currentTimeSec: 0,
          durationSec: song.durationSec || p.durationSec || 240,
        }));
      }
    } else {
      youtubePlayer.stop();
      audioEngine.stopBackgroundSession();
      if (!curr.currentSongId) return;
      setPlayer((p) => ({
        ...p,
        playbackMode: 'preview',
        isPlaying: false,
        currentTimeSec: 0,
        durationSec: 30,
      }));
    }
  }, [isLoggedIn, startTrackAudio]);

  // Playback progress sync (30s Preview, YouTube full-song clock, remote observer tick & A-B loop)
  useEffect(() => {
    if (!player.isPlaying || !player.currentSongId) return;
    const song = getSongById(player.currentSongId);
    if (!song) return;

    const tick = window.setInterval(() => {
      const isRemoteActive = Boolean(
        playerRef.current.activeDeviceId && playerRef.current.activeDeviceId !== localDevice.id
      );
      if (isRemoteActive) {
        const prev = playerRef.current;
        if (!prev.isPlaying) return;
        const nextTime = Math.min(prev.durationSec || 240, prev.currentTimeSec + 1);
        setPlayer((p) => (p.isPlaying ? { ...p, currentTimeSec: nextTime } : p));
        return;
      }

      if (playerRef.current.playbackMode === 'preview' && previewPlayer.isActive()) {
        const pTime = Math.floor(previewPlayer.getCurrentTime());
        const pDur = Math.round(previewPlayer.getDuration());
        const loopStart = playerRef.current.loopStartSec;
        const loopEnd = playerRef.current.loopEndSec;
        if (
          loopStart != null &&
          loopEnd != null &&
          loopEnd > loopStart + 1 &&
          pTime >= loopEnd
        ) {
          previewPlayer.seekTo(loopStart);
          setPlayer((prev) =>
            prev.isPlaying
              ? {
                  ...prev,
                  currentTimeSec: Math.floor(loopStart),
                  durationSec: pDur > 0 ? pDur : prev.durationSec,
                }
              : prev
          );
          return;
        }
        setPlayer((prev) =>
          prev.isPlaying
            ? {
                ...prev,
                currentTimeSec: pTime,
                durationSec: pDur > 0 ? pDur : prev.durationSec,
              }
            : prev
        );
        return;
      }

      if (youtubePlayer.isActive()) {
        const ytTime = Math.floor(youtubePlayer.getCurrentTime());
        const ytDur = Math.round(youtubePlayer.getDuration());
        const loopStart = playerRef.current.loopStartSec;
        const loopEnd = playerRef.current.loopEndSec;
        if (
          loopStart != null &&
          loopEnd != null &&
          loopEnd > loopStart + 1 &&
          ytTime >= loopEnd
        ) {
          youtubePlayer.seekTo(loopStart);
          setPlayer((prev) =>
            prev.isPlaying
              ? {
                  ...prev,
                  currentTimeSec: Math.floor(loopStart),
                  durationSec: ytDur > 0 ? ytDur : prev.durationSec,
                }
              : prev
          );
          return;
        }
        setPlayer((prev) =>
          prev.isPlaying
            ? {
                ...prev,
                currentTimeSec: ytTime,
                durationSec: ytDur > 0 ? ytDur : prev.durationSec,
              }
            : prev
        );
        return;
      }

      // While YouTube mode is waiting for the iframe to finish booting, don't fake-advance the clock
      if (playerRef.current.playbackMode === 'youtube') {
        return;
      }

      const prev = playerRef.current;
      if (!prev.isPlaying) return;
      const nextTime = prev.currentTimeSec + 1;
      if (
        prev.loopStartSec != null &&
        prev.loopEndSec != null &&
        prev.loopEndSec > prev.loopStartSec + 1 &&
        nextTime >= prev.loopEndSec
      ) {
        if (prev.playbackMode === 'preview') {
          previewPlayer.seekTo(prev.loopStartSec);
        } else {
          youtubePlayer.seekTo(prev.loopStartSec);
        }
        setPlayer((p) => (p.isPlaying ? { ...p, currentTimeSec: Math.floor(prev.loopStartSec!) } : p));
        return;
      }
      if (nextTime >= prev.durationSec && prev.durationSec > 0) {
        if (prev.repeat === 'one') {
          if (prev.playbackMode === 'preview') {
            previewPlayer.seekTo(0);
          } else {
            youtubePlayer.seekTo(0);
          }
          setPlayer((p) => ({ ...p, currentTimeSec: 0 }));
          return;
        }
        const hasNext = prev.queueIndex + 1 < prev.queueSongIds.length || prev.repeat === 'all';
        if (hasNext && prev.queueSongIds.length > 0) {
          advanceNextTrackRef.current();
          return;
        }
        youtubePlayer.stop();
        previewPlayer.stop();
        audioEngine.stopBackgroundSession();
        setPlayer((p) => ({ ...p, isPlaying: false, currentTimeSec: 0 }));
        return;
      }

      setPlayer((p) => (p.isPlaying ? { ...p, currentTimeSec: nextTime } : p));
    }, 1000);

    return () => window.clearInterval(tick);
  }, [player.isPlaying, player.currentSongId, getSongById, localDevice.id]);

  // Background & Lock-Screen Media Session integration (available free to all users)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const song = player.currentSongId ? getSongById(player.currentSongId) : undefined;

    if (song && typeof MediaMetadata !== 'undefined') {
      const artworkSrc = song.coverImage || '/assets/aistudio/synora_simbolo_d2ceaddb.png';
      ms.metadata = new MediaMetadata({
        title: song.title,
        artist: song.artistName,
        album: player.queueLabel || song.album || 'Synora',
        artwork: [
          { src: artworkSrc, sizes: '512x512', type: 'image/png' },
        ],
      });
    }

    ms.playbackState = player.isPlaying ? 'playing' : player.currentSongId ? 'paused' : 'none';

    if (typeof ms.setPositionState === 'function' && player.durationSec > 0) {
      try {
        ms.setPositionState({
          duration: Math.max(1, player.durationSec),
          playbackRate: 1,
          position: Math.min(Math.max(0, player.currentTimeSec), Math.max(1, player.durationSec)),
        });
      } catch {
        // ignore unsupported duration ranges
      }
    }
  }, [
    player.currentSongId,
    player.isPlaying,
    player.queueLabel,
    player.durationSec,
    player.currentTimeSec,
    getSongById,
  ]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const safeHandle = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // ignore unsupported browser action
      }
    };

    safeHandle('play', () => {
      if (!playerRef.current.isPlaying) {
        togglePlayPause();
      }
    });
    safeHandle('pause', () => {
      if (playerRef.current.isPlaying) {
        pausePlayback();
      }
    });
    safeHandle('previoustrack', () => prevTrack());
    safeHandle('nexttrack', () => nextTrack());
    safeHandle('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        seekTo(details.seekTime);
      }
    });
    safeHandle('seekbackward', (details) => {
      const offset = details.seekOffset ?? 10;
      seekTo(Math.max(0, playerRef.current.currentTimeSec - offset));
    });
    safeHandle('seekforward', (details) => {
      const offset = details.seekOffset ?? 10;
      seekTo(Math.min(playerRef.current.durationSec, playerRef.current.currentTimeSec + offset));
    });

    const handleVisibility = () => {
      const curr = playerRef.current;
      if (!curr.isPlaying) return;
      const isRemote = Boolean(curr.activeDeviceId && curr.activeDeviceId !== localDevice.id);
      if (document.hidden && curr.playbackMode === 'youtube' && !isRemote) {
        pausePlayback();
        return;
      }
      if (curr.playbackMode === 'preview') {
        audioEngine.startBackgroundSession();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [togglePlayPause, pausePlayback, prevTrack, nextTrack, seekTo, localDevice.id]);

  useEffect(() => {
    if (!player.currentSongId || player.currentTimeSec === 0) return;
    if (player.currentTimeSec % 5 === 0) {
      const song = getSongById(player.currentSongId);
      if (song) {
        recordListeningProgress(
          player.currentSongId,
          player.currentTimeSec,
          player.durationSec,
          player.playbackMode === 'preview' ? 'Prévia (30s)' : 'Música Completa'
        );
      }
    }
  }, [player.currentSongId, player.currentTimeSec, player.durationSec, player.playbackMode, getSongById, recordListeningProgress]);

  const value: StudioContextValue = {
    user,
    googlePhotoURL,
    authReady,
    isVisitor: !user,
    planTier,
    isPro,
    planQuotas,
    upgradeModalOpen,
    upgradeModalReason,
    openUpgradeModal,
    closeUpgradeModal,
    offlineStageSongIds,
    toggleOfflineStageSong,
    getOfflineCachedSong,
    preferences: local.preferences,
    t,
    route,
    navigate,
    presentationMode,
    setPresentationMode,
    openPresentationMode,
    artists,
    allSongs,
    visibleSongs,
    loadingCharts,
    playlists: visiblePlaylists,
    personalPlaylists,
    studioPlaylists,
    favoriteSongIds: user ? local.favoriteSongIds : [],
    followedArtistIds: user ? local.followedArtistIds : [],
    history: local.history,
    studios: myStudios,
    studio: activeStudio,
    activeStudioRole,
    getUserRoleInStudio,
    reports: local.reports,
    player,
    toastMessage,
    showToast,
    chatToast,
    dismissChatToast,
    chatNotifications,
    markChatNotificationsRead,
    clearChatNotifications,
    authModalOpen,
    setAuthModalOpen,
    authError,
    setAuthError,
    playlistModalSongId,
    setPlaylistModalSongId,
    playlistModalBatch,
    setPlaylistModalBatch,
    studioModalSongId,
    setStudioModalSongId,
    reportModalSongId,
    setReportModalSongId,
    unavailableSong,
    setUnavailableSong,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
    registerExternalArtist,
    registerExternalSong,
    ensureSongDetails,
    applyCustomSongLyrics,
    loadingSongDetailsId,
    signingIn,
    sessionMode,
    setAccountSessionMode,
    disconnectSessionDevice,
    disconnectOtherSessions,
    signInWithGoogle,
    signInWithGoogleRedirect,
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
    addSongsToPlaylist,
    removeSongFromPlaylist,
    moveSongInPlaylist,
    reorderPlaylistSongs,
    saveAuthorialSong,
    deleteAuthorialSong,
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
    sendStudioInvite,
    addMemberDirect,
    removeStudioMember,
    acceptInviteDemo,
    resendInvite,
    cancelInvite,
    updateMemberRole,
    updateStudioSettings,
    incomingInvites,
    pendingLinkInvite,
    pendingInviteToken,
    dismissPendingLinkInvite,
    acceptIncomingInvite,
    declineIncomingInvite,
    getInviteShareUrl,
    submitReport,
    requestMissingSong,
    localDevice,
    syncDevices,
    switchPlaybackDevice,
    tvCastStatus,
    tvCastRoomId,
    tvCastError,
    tvRoomState,
    isCastingToTv,
    connectToTvRoom,
    disconnectTvRoom,
    toggleTvLyrics,
    openTvReceiverView,
    playSong,
    playPlaylist,
    playSongOnDevice,
    playPlaylistOnDevice,
    syncPlaylistQueueToDevice,
    togglePlayPause,
    pausePlayback,
    stopAndClosePlayer,
    seekTo,
    nextTrack,
    prevTrack,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    setPlayerInstrument,
    setPlayerTranspose,
    setLoopRange,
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
  };

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
};

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used within StudioProvider');
  return ctx;
}
