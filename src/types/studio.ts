export type Locale = 'pt-BR' | 'en' | 'es';
export type ThemeMode = 'dark' | 'light';
export type FontScale = 'normal' | 'large' | 'xlarge';
export type PlanTier = 'free' | 'pro';

export type InstrumentType =
  | 'voz'
  | 'violao'
  | 'guitarra'
  | 'teclado'
  | 'baixo'
  | 'violino'
  | 'cavaquinho';

export type ContentFormat =
  | 'cifra'
  | 'tablatura'
  | 'partitura'
  | 'letra'
  | 'video'
  | 'linha_baixo'
  | 'solo';

export type GenreType =
  | 'Gospel'
  | 'Rock'
  | 'Pop'
  | 'Reggae'
  | 'MPB'
  | 'Outro';

export type VisibilityType = 'private' | 'studio' | 'public';

export type StudioRole = 'admin' | 'editor' | 'viewer';

export type AppRoute =
  | { page: 'home' }
  | { page: 'explore'; query?: string; tab?: 'all' | 'artists' | 'songs' | 'bands' | 'albums' | 'playlists' }
  | { page: 'artist'; artistId: string }
  | { page: 'song'; songId: string; instrument?: InstrumentType; fromStudioId?: string; fromSessionId?: string }
  | { page: 'studio'; tab?: 'sessions' | 'playlists' | 'chat' | 'members' | 'settings' }
  | { page: 'create'; editSongId?: string }
  | { page: 'library'; tab?: 'playlists' | 'favorites' | 'history' }
  | { page: 'profile' }
  | { page: 'settings' }
  | { page: 'about' }
  | { page: 'remote' }
  | { page: 'tv'; room?: string };

export interface SongLine {
  chords?: string;
  lyrics: string;
  timeSec?: number;
}

export interface SongSection {
  id: string;
  label: string; // e.g., "[Intro]", "Verso 1", "Pré-Refrão", "Refrão", "Ponte", "Final"
  lines: SongLine[];
}

export interface StaffNote {
  pitch: string; // e.g., 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F#5'
  duration: 'q' | 'h' | 'w' | 'e';
  lyric?: string;
}

export interface InstrumentArrangement {
  instrument: InstrumentType;
  availableFormats: ContentFormat[];
  summary?: string;
  tablature?: string;
  basslineTab?: string;
  soloTab?: string;
  staffTitle?: string;
  staffNotes?: StaffNote[];
  keyboardTips?: string;
  vocalRange?: string;
  vocalTips?: string;
  tuning?: string;
}

export interface Song {
  id: string;
  deezerId?: number;
  itunesId?: number;
  title: string;
  artistId: string;
  artistName: string;
  album: string;
  genre: GenreType;
  originalKey: string;
  bpm: number;
  durationSec: number;
  coverImage?: string;
  coverAccent: string;
  previewUrl?: string;
  isAuthorial?: boolean;
  proFeatured?: boolean;
  authorId?: string;
  collaborators?: string[];
  visibility?: VisibilityType;
  sharedStudioId?: string;
  description?: string;
  youtubeId?: string;
  youtubeEmbedAllowed?: boolean;
  youtubeFallbackIds?: string[];
  audioDemoPattern?: string[];
  accessCount: number;
  lyricsFound?: boolean;
  lyricsSynced?: boolean;
  detailsLoaded?: boolean;
  chordsVerified?: boolean;
  suggestedCapo?: number;
  sections: SongSection[];
  arrangements: Partial<Record<InstrumentType, InstrumentArrangement>>;
  createdAt: string;
}

export interface ArtistAward {
  title: string;
  year?: string;
  category?: string;
}

export interface ArtistGalleryImage {
  url: string;
  caption?: string;
  source?: 'wikipedia' | 'deezer' | 'album';
}

export interface ArtistExternalLink {
  label: string;
  url: string;
}

export interface Artist {
  id: string;
  name: string;
  type: 'artist' | 'band';
  verified: boolean;
  genres: GenreType[];
  bio: string;
  synopsis?: string;
  trajectory?: string;
  origin?: string;
  activeSince?: string;
  awards?: ArtistAward[];
  galleryImages?: ArtistGalleryImage[];
  externalLinks?: ArtistExternalLink[];
  wikipediaUrl?: string;
  wikipediaLang?: 'pt' | 'en';
  albumCount: number;
  songCount: number;
  monthlyListeners: string;
  avatarImage?: string;
  coverImage?: string;
  accentColor: string;
  initials: string;
}

export interface Playlist {
  id: string;
  title: string;
  description: string;
  songIds: string[];
  ownerId: string;
  ownerName: string;
  studioId?: string; // present when shared in Meu Studio
  coverImage?: string;
  accentColor: string;
  updatedAt: string;
}

export interface StudioMember {
  id: string;
  uid?: string;
  name: string;
  email: string;
  role: StudioRole;
  instrument: InstrumentType;
  avatarImage?: string;
  initials: string;
  online: boolean;
  viewingSongId?: string;
}

export interface StudioInvite {
  id: string;
  email: string;
  role: StudioRole;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  sentAt: string;
  token?: string;
  studioId?: string;
  studioName?: string;
  inviterUid?: string;
  inviterName?: string;
  acceptedByUid?: string;
}

export interface CloudStudioInvite {
  id: string;
  studioId: string;
  studioName: string;
  studioCover?: string;
  inviterUid: string;
  inviterName: string;
  recipientEmail: string;
  role: StudioRole;
  token: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  acceptedByUid?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudioSessionSong {
  songId: string;
  targetKey?: string;
  note?: string;
}

export interface StudioSession {
  id: string;
  name: string;
  dateLabel: string;
  songs: StudioSessionSong[];
}

export interface SharedNote {
  id: string;
  sessionId: string;
  songId?: string;
  authorName: string;
  instrument: InstrumentType;
  content: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  senderName: string;
  senderInstrument: InstrumentType;
  text: string;
  timestamp: string;
}

export interface StudioChatNotification {
  id: string;
  studioId: string;
  studioName: string;
  senderName: string;
  text: string;
  timestamp: string;
  read: boolean;
}

export interface Studio {
  id: string;
  ownerId: string;
  memberUids: string[];
  memberRoles?: Record<string, StudioRole>;
  name: string;
  description: string;
  avatarInitials: string;
  coverImage?: string;
  accentColor: string;
  planName: string;
  maxSessions: number; // V1 rule: 3 active sessions max (0 allowed)
  members: StudioMember[];
  invites: StudioInvite[];
  sessions: StudioSession[];
  notes: SharedNote[];
  chat: ChatMessage[];
  lastInviteId?: string;
  updatedAt?: string;
}

export interface ListeningEntry {
  songId: string;
  progressSec: number;
  durationSec: number;
  formatLabel: string;
  lastPlayedAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  bio: string;
  mainInstrument: InstrumentType;
  avatarImage?: string;
  initials: string;
  planTier?: PlanTier;
  planLabel: string;
  joinedAt: string;
  provider: 'google' | 'demo';
}

export interface AppPreferences {
  locale: Locale;
  theme: ThemeMode;
  defaultInstrument: InstrumentType;
  notificationsEnabled: boolean;
  fontScale: FontScale;
  highContrast: boolean;
}

export interface ModerationReport {
  id: string;
  songId: string;
  songTitle: string;
  reason: 'copyright' | 'chords_error' | 'inappropriate' | 'missing_song' | 'other';
  priority?: 'standard' | 'pro';
  details: string;
  createdAt: string;
}

export type PlaybackDeviceType = 'mobile' | 'desktop' | 'tv';
export type SessionMode = 'multi' | 'single';

export interface PlaybackDeviceEntry {
  id: string;
  name: string;
  type: PlaybackDeviceType;
  lastSeenMs: number;
}

export interface PlaybackSyncSnapshot {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  album: string;
  genre: GenreType;
  originalKey: string;
  bpm: number;
  durationSec: number;
  coverAccent: string;
  coverImage?: string;
  youtubeId?: string;
  youtubeEmbedAllowed?: boolean;
  youtubeFallbackIds?: string[];
}

export interface PlayerState {
  currentSongId: string | null;
  queueSongIds: string[];
  queueIndex: number;
  queueLabel: string;
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
  activeInstrument: InstrumentType;
  transposeSteps: number;
  playbackMode?: 'youtube' | 'preview';
  loopStartSec?: number | null;
  loopEndSec?: number | null;
  activeDeviceId?: string;
  activeDeviceName?: string;
  activeDeviceType?: PlaybackDeviceType;
}
