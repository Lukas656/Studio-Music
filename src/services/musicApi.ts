import { Artist, GenreType, Song, SongSection, StaffNote } from '../types/studio';

export interface ApiArtistResult {
  id: string;
  deezerId?: number;
  name: string;
  type: 'artist' | 'band';
  verified: boolean;
  genres: string[];
  avatarImage?: string;
  coverImage?: string;
  fans?: number;
  bio?: string;
  albumCount?: number;
  songCount?: number;
  monthlyListeners?: string;
}

export interface ApiSongResult {
  id: string;
  deezerId?: number;
  itunesId?: number;
  title: string;
  artistId: string;
  artistName: string;
  album: string;
  albumId?: string;
  genre: string;
  durationSec: number;
  bpm: number;
  coverImage?: string;
  previewUrl?: string;
  releaseDate?: string;
  rank?: number;
  source: 'deezer' | 'itunes';
}

export interface ApiAlbumResult {
  id: string;
  deezerId?: number;
  title: string;
  artistName: string;
  artistId?: string;
  coverImage?: string;
  trackCount?: number;
  releaseDate?: string;
}

export interface SongDetailsResponse {
  bpm?: number;
  durationSec?: number;
  previewUrl?: string;
  coverImage?: string;
  album?: string;
  artistId?: string;
  releaseDate?: string;
  lyricsFound: boolean;
  sections: SongSection[];
  youtube: {
    videoId: string;
    title: string;
    author: string;
    embedAllowed: boolean;
    fallbackIds?: string[];
  } | null;
}

const KEY_PROGRESSIONS: Array<{
  key: string;
  chords: string[];
  notes: StaffNote[];
}> = [
  {
    key: 'G',
    chords: ['G', 'D/F#', 'Em7', 'C9'],
    notes: [
      { pitch: 'G4', duration: 'q' },
      { pitch: 'A4', duration: 'q' },
      { pitch: 'B4', duration: 'h' },
      { pitch: 'D5', duration: 'q' },
      { pitch: 'C5', duration: 'q' },
      { pitch: 'B4', duration: 'h' },
      { pitch: 'A4', duration: 'q' },
      { pitch: 'G4', duration: 'w' },
    ],
  },
  {
    key: 'C',
    chords: ['C', 'G/B', 'Am7', 'F7M'],
    notes: [
      { pitch: 'C5', duration: 'q' },
      { pitch: 'B4', duration: 'q' },
      { pitch: 'A4', duration: 'h' },
      { pitch: 'G4', duration: 'q' },
      { pitch: 'F4', duration: 'q' },
      { pitch: 'E4', duration: 'h' },
      { pitch: 'D4', duration: 'q' },
      { pitch: 'C4', duration: 'w' },
    ],
  },
  {
    key: 'D',
    chords: ['D', 'A', 'Bm7', 'G'],
    notes: [
      { pitch: 'D4', duration: 'q' },
      { pitch: 'F#4', duration: 'q' },
      { pitch: 'A4', duration: 'h' },
      { pitch: 'B4', duration: 'q' },
      { pitch: 'A4', duration: 'q' },
      { pitch: 'G4', duration: 'h' },
      { pitch: 'F#4', duration: 'q' },
      { pitch: 'D4', duration: 'w' },
    ],
  },
  {
    key: 'A',
    chords: ['A', 'E', 'F#m7', 'D'],
    notes: [
      { pitch: 'A4', duration: 'q' },
      { pitch: 'B4', duration: 'q' },
      { pitch: 'C#5', duration: 'h' },
      { pitch: 'E5', duration: 'q' },
      { pitch: 'D5', duration: 'q' },
      { pitch: 'C#5', duration: 'h' },
      { pitch: 'B4', duration: 'q' },
      { pitch: 'A4', duration: 'w' },
    ],
  },
  {
    key: 'Em',
    chords: ['Em7', 'C', 'G', 'D'],
    notes: [
      { pitch: 'E4', duration: 'q' },
      { pitch: 'G4', duration: 'q' },
      { pitch: 'B4', duration: 'h' },
      { pitch: 'A4', duration: 'q' },
      { pitch: 'G4', duration: 'q' },
      { pitch: 'F#4', duration: 'h' },
      { pitch: 'E4', duration: 'w' },
    ],
  },
];

function pickHarmonicTemplate(seedStr: string) {
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  return KEY_PROGRESSIONS[hash % KEY_PROGRESSIONS.length];
}

function normalizeGenre(g?: string): GenreType {
  if (!g) return 'Pop';
  const low = g.toLowerCase();
  if (low.includes('gospel')) return 'Gospel';
  if (low.includes('rock')) return 'Rock';
  if (low.includes('reggae')) return 'Reggae';
  if (low.includes('mpb')) return 'MPB';
  if (low.includes('pop')) return 'Pop';
  return 'Outro';
}

export function apiArtistToArtist(a: ApiArtistResult): Artist {
  const initials = a.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return {
    id: a.id,
    name: a.name,
    type: a.type,
    verified: a.verified,
    genres: a.genres.map(normalizeGenre),
    bio: a.bio || `${a.name} — artista disponível no catálogo em tempo real do STUDIO.`,
    albumCount: a.albumCount || 4,
    songCount: a.songCount || 12,
    monthlyListeners:
      a.monthlyListeners ||
      (a.fans ? `${a.fans.toLocaleString('pt-BR')} fãs` : 'Catálogo oficial'),
    avatarImage: a.avatarImage,
    coverImage: a.coverImage || a.avatarImage,
    accentColor: '#7C3AED',
    initials: initials || 'AR',
  };
}

export function apiSongToSong(
  s: ApiSongResult,
  details?: SongDetailsResponse | null
): Song {
  const tpl = pickHarmonicTemplate(`${s.title}-${s.artistName}`);
  const chordLine = tpl.chords.join('    ');

  const baseSections: SongSection[] =
    details?.sections && details.sections.length > 0
      ? details.sections.map((sec, sIdx) => ({
          ...sec,
          lines: sec.lines.map((ln, lIdx) => ({
            ...ln,
            chords: lIdx % 2 === 0 ? chordLine : undefined,
          })),
        }))
      : [
          {
            id: 'api-intro',
            label: '[Intro]',
            lines: [
              {
                chords: chordLine,
                lyrics: `Base harmônica sugerida em ${tpl.key} (${details?.bpm || s.bpm || 84} BPM)`,
              },
            ],
          },
          {
            id: 'api-lyrics',
            label: 'Letra & Acompanhamento',
            lines: [
              {
                chords: chordLine,
                lyrics:
                  'Ouça a prévia oficial ou assista no YouTube ao lado enquanto acompanha a progressão e as notas da escala.',
              },
            ],
          },
        ];

  const bpm = details?.bpm || s.bpm || 88;
  const staffNotes = tpl.notes;

  return {
    id: s.id,
    deezerId: s.deezerId,
    itunesId: s.itunesId,
    title: s.title,
    artistId: details?.artistId || s.artistId,
    artistName: s.artistName,
    album: details?.album || s.album || 'Single Oficial',
    genre: normalizeGenre(s.genre),
    originalKey: tpl.key,
    bpm,
    durationSec: details?.durationSec || s.durationSec || 210,
    coverImage: details?.coverImage || s.coverImage,
    coverAccent: '#7C3AED',
    previewUrl: details?.previewUrl || s.previewUrl,
    youtubeId: details?.youtube?.videoId,
    youtubeEmbedAllowed: details?.youtube ? details.youtube.embedAllowed : true,
    youtubeFallbackIds: details?.youtube?.fallbackIds,
    audioDemoPattern: tpl.chords,
    accessCount: s.rank || 1000,
    createdAt: details?.releaseDate || s.releaseDate || '2025-01-01',
    sections: baseSections,
    arrangements: {
      voz: {
        instrument: 'voz',
        availableFormats: details?.lyricsFound ? ['letra', 'partitura', 'video'] : ['letra', 'video'],
        vocalRange: `Tom de referência: ${tpl.key}`,
        vocalTips: details?.lyricsFound
          ? 'Letra oficial carregada em tempo real via LRCLIB. Use o botão Ouvir notas para conferir a afinação da escala.'
          : 'Acompanhe a referência no YouTube ou no Player Integrado.',
        staffTitle: `Notas da Escala de ${tpl.key} — ${s.title}`,
        staffNotes,
      },
      violao: {
        instrument: 'violao',
        availableFormats: ['cifra', 'letra', 'partitura', 'video'],
        tuning: 'Padrão (E A D G B e)',
        summary: `Progressão base sugerida em ${tpl.key} (${bpm} BPM). Transponha livremente acima se preferir outro tom.`,
        staffTitle: `Notas de Referência — ${s.title}`,
        staffNotes,
      },
      guitarra: {
        instrument: 'guitarra',
        availableFormats: ['cifra', 'tablatura', 'video'],
        tablature: `Escala Base em ${tpl.key} (Referência melódica)\ne|--0--2--3--5--7--8--10--12--|\nB|--0--1--3--5--7--8--10--12--|`,
      },
      teclado: {
        instrument: 'teclado',
        availableFormats: ['cifra', 'partitura', 'video'],
        keyboardTips: `Acordes principais em ${tpl.key}: ${tpl.chords.join(' - ')}.`,
        staffTitle: `Motivo Harmônico — ${s.title}`,
        staffNotes,
      },
      baixo: {
        instrument: 'baixo',
        availableFormats: ['cifra', 'linha_baixo'],
        basslineTab: `Tônicas em ${tpl.key}\nG|-------------------------|\nD|-------------------------|\nA|--------2---3---5--------|\nE|--3--3-------------------|`,
      },
      violino: {
        instrument: 'violino',
        availableFormats: ['partitura'],
        staffTitle: `Melodia na Clave de Sol (${tpl.key})`,
        staffNotes,
      },
    },
  };
}

export async function fetchCharts(): Promise<{ artists: Artist[]; songs: Song[] }> {
  try {
    const res = await fetch('/api/music/charts');
    if (!res.ok) return { artists: [], songs: [] };
    const data = (await res.json()) as { artists: ApiArtistResult[]; songs: ApiSongResult[] };
    return {
      artists: (data.artists || []).map(apiArtistToArtist),
      songs: (data.songs || []).map((s) => apiSongToSong(s, null)),
    };
  } catch {
    return { artists: [], songs: [] };
  }
}

export async function searchRealMusic(q: string): Promise<{
  artists: Artist[];
  songs: Song[];
  albums: ApiAlbumResult[];
}> {
  try {
    const res = await fetch(`/api/music/search?q=${encodeURIComponent(q)}`);
    if (!res.ok) return { artists: [], songs: [], albums: [] };
    const data = (await res.json()) as {
      artists: ApiArtistResult[];
      songs: ApiSongResult[];
      albums: ApiAlbumResult[];
    };
    return {
      artists: (data.artists || []).map(apiArtistToArtist),
      songs: (data.songs || []).map((s) => apiSongToSong(s, null)),
      albums: data.albums || [],
    };
  } catch {
    return { artists: [], songs: [], albums: [] };
  }
}

export async function fetchRealArtistDetails(
  artistId: string,
  name?: string
): Promise<{ artist: Artist; songs: Song[]; albums: ApiAlbumResult[] } | null> {
  try {
    const res = await fetch(
      `/api/music/artist/${encodeURIComponent(artistId)}${name ? `?name=${encodeURIComponent(name)}` : ''}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      artist: ApiArtistResult;
      songs: ApiSongResult[];
      albums: ApiAlbumResult[];
    };
    return {
      artist: apiArtistToArtist(data.artist),
      songs: (data.songs || []).map((s) => apiSongToSong(s, null)),
      albums: data.albums || [],
    };
  } catch {
    return null;
  }
}

export async function fetchRealSongDetails(song: Song): Promise<SongDetailsResponse | null> {
  try {
    const params = new URLSearchParams({
      title: song.title,
      artist: song.artistName,
    });
    if (song.deezerId) params.set('deezerId', String(song.deezerId));
    const res = await fetch(`/api/music/song-details?${params.toString()}`);
    if (!res.ok) return null;
    return (await res.json()) as SongDetailsResponse;
  } catch {
    return null;
  }
}

export async function fetchRealAlbumDetails(
  albumId: string
): Promise<{ album: ApiAlbumResult; tracks: Song[] } | null> {
  try {
    const res = await fetch(`/api/music/album/${encodeURIComponent(albumId)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      album: ApiAlbumResult;
      tracks: ApiSongResult[];
    };
    return {
      album: data.album,
      tracks: (data.tracks || []).map((t) => apiSongToSong(t, null)),
    };
  } catch {
    return null;
  }
}
