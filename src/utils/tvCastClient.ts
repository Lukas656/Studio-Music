import type { Song } from '../types/studio';

export interface TvRoomSongSection {
  id: string;
  label: string;
  lines: Array<{ chords?: string; lyrics: string; timeSec?: number }>;
}

export interface TvRoomSongSnapshot {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  album: string;
  genre: string;
  originalKey: string;
  bpm: number;
  durationSec: number;
  coverAccent: string;
  coverImage?: string;
  youtubeId?: string;
  youtubeEmbedAllowed?: boolean;
  youtubeFallbackIds?: string[];
  lyricsSynced?: boolean;
  sections?: TvRoomSongSection[];
}

export interface TvRoomState {
  roomId: string;
  revision: number;
  lastCommandId: string;
  tvConnected: boolean;
  tvDeviceName: string;
  controllers: Array<{ id: string; name: string }>;
  currentSongId: string | null;
  queueSongIds: string[];
  queueIndex: number;
  queueLabel: string;
  songSnapshots: Record<string, TvRoomSongSnapshot>;
  isPlaying: boolean;
  positionSec: number;
  positionUpdatedAtMs: number;
  durationSec: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
  activeInstrument: string;
  transposeSteps: number;
  showLyricsOnTv: boolean;
  updatedAtMs: number;
}

export interface TvRoomProgressEvent {
  type: 'room:progress';
  roomId: string;
  songId: string | null;
  positionSec: number;
  positionUpdatedAtMs: number;
  durationSec: number;
  isPlaying: boolean;
}

export type TvServerMessage =
  | { type: 'room:state'; state: TvRoomState }
  | TvRoomProgressEvent
  | { type: 'error'; code: string; message: string }
  | { type: 'pong'; serverTimeMs: number };

export type TvCastCommandPayload =
  | {
      action: 'play_queue';
      songId: string;
      queueSongIds: string[];
      queueLabel?: string;
      songSnapshots?: TvRoomSongSnapshot[];
      activeInstrument?: string;
      transposeSteps?: number;
      startSec?: number;
      isPlaying?: boolean;
    }
  | { action: 'play' }
  | { action: 'pause' }
  | { action: 'toggle' }
  | { action: 'next' }
  | { action: 'prev' }
  | { action: 'seek'; positionSec: number }
  | { action: 'set_volume'; volume: number }
  | { action: 'set_mute'; muted: boolean }
  | { action: 'toggle_shuffle'; shuffle?: boolean }
  | { action: 'cycle_repeat'; repeat?: 'off' | 'all' | 'one' }
  | { action: 'toggle_lyrics'; show?: boolean }
  | { action: 'set_instrument'; instrument: string }
  | { action: 'set_transpose'; steps: number }
  | { action: 'update_song_snapshot'; snapshot: TvRoomSongSnapshot }
  | { action: 'stop' };

export function buildTvWsUrl(): string {
  if (typeof window === 'undefined') return 'ws://localhost:3000/ws/tv-cast';
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/tv-cast`;
}

export function buildTvSongSnapshot(song: Song, includeSections = true): TvRoomSongSnapshot {
  const sections =
    includeSections && Array.isArray(song.sections) && song.sections.length > 0
      ? song.sections.slice(0, 35).map((sec) => ({
          id: sec.id,
          label: sec.label,
          lines: sec.lines.slice(0, 80).map((ln) => ({
            ...(ln.chords ? { chords: ln.chords } : {}),
            lyrics: ln.lyrics,
            ...(typeof ln.timeSec === 'number' ? { timeSec: ln.timeSec } : {}),
          })),
        }))
      : undefined;

  return {
    id: song.id,
    title: song.title,
    artistId: song.artistId,
    artistName: song.artistName,
    album: song.album,
    genre: song.genre || 'Outro',
    originalKey: song.originalKey || 'C',
    bpm: song.bpm || 120,
    durationSec: song.durationSec || 240,
    coverAccent: song.coverAccent || '#7C3AED',
    coverImage:
      song.coverImage && !song.coverImage.startsWith('data:') && song.coverImage.length <= 900
        ? song.coverImage
        : undefined,
    youtubeId: song.youtubeId,
    youtubeEmbedAllowed: song.youtubeEmbedAllowed ?? true,
    youtubeFallbackIds: song.youtubeFallbackIds?.slice(0, 4),
    lyricsSynced: Boolean(song.lyricsSynced),
    ...(sections ? { sections } : {}),
  };
}

export function snapshotToTvSong(snap: TvRoomSongSnapshot): Song {
  return {
    id: snap.id,
    title: snap.title,
    artistId: snap.artistId,
    artistName: snap.artistName,
    album: snap.album,
    genre: (snap.genre as Song['genre']) || 'Outro',
    originalKey: snap.originalKey || 'C',
    bpm: snap.bpm || 120,
    durationSec: snap.durationSec || 240,
    coverAccent: snap.coverAccent || '#7C3AED',
    coverImage: snap.coverImage,
    youtubeId: snap.youtubeId,
    youtubeEmbedAllowed: snap.youtubeEmbedAllowed ?? true,
    youtubeFallbackIds: snap.youtubeFallbackIds,
    lyricsSynced: Boolean(snap.lyricsSynced),
    accessCount: 1,
    sections: snap.sections || [],
    arrangements: {},
    createdAt: new Date().toISOString().slice(0, 10),
  };
}

export function makeTvCommandId(prefix = 'cmd'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
