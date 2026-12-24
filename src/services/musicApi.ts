import {
  Artist,
  ArtistAward,
  ArtistExternalLink,
  ArtistGalleryImage,
  GenreType,
  InstrumentArrangement,
  InstrumentType,
  Song,
  SongSection,
  StaffNote,
} from '../types/studio';
import { findVerifiedSongChart, mapVerifiedChordsToSections } from '../data/verifiedChords';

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
  synopsis?: string;
  trajectory?: string;
  origin?: string;
  activeSince?: string;
  awards?: ArtistAward[];
  galleryImages?: ArtistGalleryImage[];
  externalLinks?: ArtistExternalLink[];
  wikipediaUrl?: string;
  wikipediaLang?: 'pt' | 'en';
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
  lyricsSynced?: boolean;
  sections: SongSection[];
  youtube: {
    videoId: string;
    title: string;
    author: string;
    embedAllowed: boolean;
    fallbackIds?: string[];
  } | null;
}

interface HarmonicTemplate {
  key: string;
  verseChords: string[];
  chorusChords: string[];
  bridgeChords: string[];
  notes: StaffNote[];
  guitarTab: string;
  bassTab: string;
}

const KEY_PROGRESSIONS: HarmonicTemplate[] = [
  {
    key: 'G',
    verseChords: ['G', 'D/F#', 'Em7', 'C9'],
    chorusChords: ['C9', 'D', 'Em7', 'G/B'],
    bridgeChords: ['Am7', 'G/B', 'C9', 'D'],
    notes: [
      { pitch: 'G4', duration: 'q', lyric: '1' },
      { pitch: 'A4', duration: 'q', lyric: '2' },
      { pitch: 'B4', duration: 'h', lyric: '3' },
      { pitch: 'D5', duration: 'q', lyric: '5' },
      { pitch: 'C5', duration: 'q', lyric: '4' },
      { pitch: 'B4', duration: 'h', lyric: '3' },
      { pitch: 'A4', duration: 'q', lyric: '2' },
      { pitch: 'B4', duration: 'q', lyric: '3' },
      { pitch: 'D5', duration: 'h', lyric: '5' },
      { pitch: 'E5', duration: 'q', lyric: '6' },
      { pitch: 'D5', duration: 'q', lyric: '5' },
      { pitch: 'G4', duration: 'w', lyric: '1' },
    ],
    guitarTab: `Arpejo Base em G (Clean / Dedilhado)\ne|------3----------2----------3----------3------|\nB|----3---3------3---3------3---3------3---3----|\nG|--0----------2----------0----------0----------|\nD|-----------------------------------2----------|\nA|------------------------2----------3----------|\nE|--3----------2--------------------------------|`,
    bassTab: `Tônicas e Passagens em G\nG|---------------------------------------------|\nD|---------------------------------------------|\nA|-------------------2--3--5---3--3--2--0------|\nE|--3---3---2---2------------------------------|`,
  },
  {
    key: 'C',
    verseChords: ['C', 'G/B', 'Am7', 'F7M'],
    chorusChords: ['F7M', 'G', 'Am7', 'C/E'],
    bridgeChords: ['Dm7', 'F7M', 'C', 'G'],
    notes: [
      { pitch: 'C4', duration: 'q', lyric: '1' },
      { pitch: 'D4', duration: 'q', lyric: '2' },
      { pitch: 'E4', duration: 'h', lyric: '3' },
      { pitch: 'G4', duration: 'q', lyric: '5' },
      { pitch: 'A4', duration: 'q', lyric: '6' },
      { pitch: 'G4', duration: 'h', lyric: '5' },
      { pitch: 'F4', duration: 'q', lyric: '4' },
      { pitch: 'E4', duration: 'q', lyric: '3' },
      { pitch: 'D4', duration: 'h', lyric: '2' },
      { pitch: 'G4', duration: 'q', lyric: '5' },
      { pitch: 'B4', duration: 'q', lyric: '7' },
      { pitch: 'C5', duration: 'w', lyric: '8' },
    ],
    guitarTab: `Arpejo Base em C (Clean / Dedilhado)\ne|------0----------3----------0----------0------|\nB|----1---1------3---3------1---1------1---1----|\nG|--0----------0----------0----------2----------|\nD|--2----------0----------2----------3----------|\nA|--3----------2----------0---------------------|\nE|----------------------------------------------|`,
    bassTab: `Tônicas e Passagens em C\nG|---------------------------------------------|\nD|--------------------------3---3--------------|\nA|--3---3---2---2---0---0----------3--2--0-----|\nE|---------------------------------------------|`,
  },
  {
    key: 'D',
    verseChords: ['D', 'A', 'Bm7', 'G'],
    chorusChords: ['G', 'A', 'Bm7', 'D/F#'],
    bridgeChords: ['Em7', 'G', 'D', 'A'],
    notes: [
      { pitch: 'D4', duration: 'q', lyric: '1' },
      { pitch: 'E4', duration: 'q', lyric: '2' },
      { pitch: 'F#4', duration: 'h', lyric: '3' },
      { pitch: 'A4', duration: 'q', lyric: '5' },
      { pitch: 'B4', duration: 'q', lyric: '6' },
      { pitch: 'A4', duration: 'h', lyric: '5' },
      { pitch: 'G4', duration: 'q', lyric: '4' },
      { pitch: 'F#4', duration: 'q', lyric: '3' },
      { pitch: 'E4', duration: 'h', lyric: '2' },
      { pitch: 'F#4', duration: 'q', lyric: '3' },
      { pitch: 'A4', duration: 'q', lyric: '5' },
      { pitch: 'D5', duration: 'w', lyric: '8' },
    ],
    guitarTab: `Arpejo Base em D (Clean / Dedilhado)\ne|------2----------0----------2----------3------|\nB|----3---3------2---2------3---3------3---3----|\nG|--2----------2----------2----------0----------|\nD|--0-------------------------------------------|\nA|-------------0----------2---------------------|\nE|-----------------------------------3----------|`,
    bassTab: `Tônicas e Passagens em D\nG|---------------------------------------------|\nD|--0---0--------------------------------------|\nA|----------0---0---2---2----------------------|\nE|--------------------------3---3---5---5------|`,
  },
  {
    key: 'A',
    verseChords: ['A', 'E', 'F#m7', 'D'],
    chorusChords: ['D', 'E', 'F#m7', 'A'],
    bridgeChords: ['Bm7', 'D', 'A', 'E'],
    notes: [
      { pitch: 'A4', duration: 'q', lyric: '1' },
      { pitch: 'B4', duration: 'q', lyric: '2' },
      { pitch: 'C#5', duration: 'h', lyric: '3' },
      { pitch: 'E5', duration: 'q', lyric: '5' },
      { pitch: 'D5', duration: 'q', lyric: '4' },
      { pitch: 'C#5', duration: 'h', lyric: '3' },
      { pitch: 'B4', duration: 'q', lyric: '2' },
      { pitch: 'C#5', duration: 'q', lyric: '3' },
      { pitch: 'E5', duration: 'h', lyric: '5' },
      { pitch: 'F#5', duration: 'q', lyric: '6' },
      { pitch: 'E5', duration: 'q', lyric: '5' },
      { pitch: 'A4', duration: 'w', lyric: '1' },
    ],
    guitarTab: `Arpejo Base em A (Clean / Dedilhado)\ne|------0----------0----------2----------2------|\nB|----2---2------0---0------2---2------3---3----|\nG|--2----------1----------2----------2----------|\nD|-----------------------------------0----------|\nA|--0-------------------------------------------|\nE|-------------0----------2---------------------|`,
    bassTab: `Tônicas e Passagens em A\nG|---------------------------------------------|\nD|--------------------------0---0--------------|\nA|--0---0--------------------------------------|\nE|----------0---0---2---2----------0---2---4---|`,
  },
  {
    key: 'E',
    verseChords: ['E', 'B', 'C#m7', 'A'],
    chorusChords: ['A', 'B', 'C#m7', 'E'],
    bridgeChords: ['F#m7', 'A', 'E', 'B'],
    notes: [
      { pitch: 'E4', duration: 'q', lyric: '1' },
      { pitch: 'F#4', duration: 'q', lyric: '2' },
      { pitch: 'G#4', duration: 'h', lyric: '3' },
      { pitch: 'B4', duration: 'q', lyric: '5' },
      { pitch: 'C#5', duration: 'q', lyric: '6' },
      { pitch: 'B4', duration: 'h', lyric: '5' },
      { pitch: 'A4', duration: 'q', lyric: '4' },
      { pitch: 'G#4', duration: 'q', lyric: '3' },
      { pitch: 'F#4', duration: 'h', lyric: '2' },
      { pitch: 'B4', duration: 'q', lyric: '5' },
      { pitch: 'D#5', duration: 'q', lyric: '7' },
      { pitch: 'E5', duration: 'w', lyric: '8' },
    ],
    guitarTab: `Arpejo Base em E (Clean / Dedilhado)\ne|------0----------2----------4----------0------|\nB|----0---0------4---4------5---5------2---2----|\nG|--1----------4----------4----------2----------|\nD|----------------------------------------------|\nA|-------------2----------4----------0----------|\nE|--0-------------------------------------------|`,
    bassTab: `Tônicas e Passagens em E\nG|---------------------------------------------|\nD|---------------------------------------------|\nA|----------2---2---4---4---0---0--------------|\nE|--0---0--------------------------0---2---4---|`,
  },
  {
    key: 'F',
    verseChords: ['F', 'C/E', 'Dm7', 'Bb'],
    chorusChords: ['Bb', 'C', 'Dm7', 'F'],
    bridgeChords: ['Gm7', 'Bb', 'F', 'C'],
    notes: [
      { pitch: 'F4', duration: 'q', lyric: '1' },
      { pitch: 'G4', duration: 'q', lyric: '2' },
      { pitch: 'A4', duration: 'h', lyric: '3' },
      { pitch: 'C5', duration: 'q', lyric: '5' },
      { pitch: 'D5', duration: 'q', lyric: '6' },
      { pitch: 'C5', duration: 'h', lyric: '5' },
      { pitch: 'Bb4', duration: 'q', lyric: '4' },
      { pitch: 'A4', duration: 'q', lyric: '3' },
      { pitch: 'G4', duration: 'h', lyric: '2' },
      { pitch: 'C5', duration: 'q', lyric: '5' },
      { pitch: 'E5', duration: 'q', lyric: '7' },
      { pitch: 'F5', duration: 'w', lyric: '8' },
    ],
    guitarTab: `Arpejo Base em F (Dedilhado / Pestana leve)\ne|------1----------0----------1----------1------|\nB|----1---1------1---1------1---1------3---3----|\nG|--2----------0----------2----------3----------|\nD|--3----------2----------0----------3----------|\nA|-------------3---------------------1----------|\nE|--1-------------------------------------------|`,
    bassTab: `Tônicas e Passagens em F\nG|---------------------------------------------|\nD|--3---3---2---2---0---0----------------------|\nA|--------------------------1---1---3---3------|\nE|---------------------------------------------|`,
  },
  {
    key: 'Em',
    verseChords: ['Em7', 'C9', 'G', 'D'],
    chorusChords: ['C9', 'D', 'Em7', 'G'],
    bridgeChords: ['Am7', 'C9', 'G', 'D'],
    notes: [
      { pitch: 'E4', duration: 'q', lyric: '1' },
      { pitch: 'F#4', duration: 'q', lyric: '2' },
      { pitch: 'G4', duration: 'h', lyric: '3' },
      { pitch: 'B4', duration: 'q', lyric: '5' },
      { pitch: 'C5', duration: 'q', lyric: '6' },
      { pitch: 'B4', duration: 'h', lyric: '5' },
      { pitch: 'A4', duration: 'q', lyric: '4' },
      { pitch: 'G4', duration: 'q', lyric: '3' },
      { pitch: 'F#4', duration: 'h', lyric: '2' },
      { pitch: 'G4', duration: 'q', lyric: '3' },
      { pitch: 'B4', duration: 'q', lyric: '5' },
      { pitch: 'E5', duration: 'w', lyric: '8' },
    ],
    guitarTab: `Arpejo Base em Em (Clean / Ambiente)\ne|------0----------3----------3----------2------|\nB|----3---3------3---3------3---3------3---3----|\nG|--0----------0----------0----------2----------|\nD|--2----------2----------0----------0----------|\nA|--2----------3----------2---------------------|\nE|--0---------------------3---------------------|`,
    bassTab: `Tônicas e Passagens em Em\nG|---------------------------------------------|\nD|----------------------------------0---0------|\nA|----------3---3------------------------------|\nE|--0---0-----------3---3---2---0--------------|`,
  },
  {
    key: 'Am',
    verseChords: ['Am7', 'F7M', 'C', 'G'],
    chorusChords: ['F7M', 'G', 'Am7', 'C'],
    bridgeChords: ['Dm7', 'F7M', 'Am7', 'G'],
    notes: [
      { pitch: 'A4', duration: 'q', lyric: '1' },
      { pitch: 'B4', duration: 'q', lyric: '2' },
      { pitch: 'C5', duration: 'h', lyric: '3' },
      { pitch: 'E5', duration: 'q', lyric: '5' },
      { pitch: 'F5', duration: 'q', lyric: '6' },
      { pitch: 'E5', duration: 'h', lyric: '5' },
      { pitch: 'D5', duration: 'q', lyric: '4' },
      { pitch: 'C5', duration: 'q', lyric: '3' },
      { pitch: 'B4', duration: 'h', lyric: '2' },
      { pitch: 'C5', duration: 'q', lyric: '3' },
      { pitch: 'E5', duration: 'q', lyric: '5' },
      { pitch: 'A4', duration: 'w', lyric: '1' },
    ],
    guitarTab: `Arpejo Base em Am (Clean / Dedilhado)\ne|------0----------0----------0----------3------|\nB|----1---1------1---1------1---1------3---3----|\nG|--0----------2----------0----------0----------|\nD|--2----------3----------2----------0----------|\nA|--0---------------------3----------2----------|\nE|-----------------------------------3----------|`,
    bassTab: `Tônicas e Passagens em Am\nG|---------------------------------------------|\nD|---------------------------------------------|\nA|--0---0-----------3---3----------------------|\nE|----------1---1-----------3---3---0---0------|`,
  },
];

export function getTemplateForKey(key?: string, seedStr = ''): HarmonicTemplate {
  if (key) {
    const normalized = key.trim().toLowerCase();
    const found = KEY_PROGRESSIONS.find((t) => t.key.toLowerCase() === normalized);
    if (found) return found;
  }
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  return KEY_PROGRESSIONS[hash % KEY_PROGRESSIONS.length];
}

export function applyHarmonicChordsToSections(
  sections: SongSection[],
  tpl: HarmonicTemplate
): SongSection[] {
  const verseLine = tpl.verseChords.join('      ');
  const chorusLine = tpl.chorusChords.join('      ');
  const bridgeLine = tpl.bridgeChords.join('      ');

  return sections.map((sec, sIdx) => {
    const lowLabel = sec.label.toLowerCase();
    const isChorus = lowLabel.includes('refr') || sIdx % 3 === 1;
    const isBridge = lowLabel.includes('ponte') || lowLabel.includes('bridge');
    const secChordLine = isBridge ? bridgeLine : isChorus ? chorusLine : verseLine;

    return {
      ...sec,
      lines: sec.lines.map((ln, lIdx) => ({
        ...ln,
        chords:
          ln.chords && ln.chords.trim().length > 0
            ? ln.chords
            : lIdx % 2 === 0
            ? secChordLine
            : (isChorus ? tpl.verseChords : tpl.chorusChords).slice(0, 2).join('        '),
      })),
    };
  });
}

export function buildCompleteArrangements(params: {
  title: string;
  key?: string;
  bpm?: number;
  lyricsFound?: boolean;
  existingArrangements?: Partial<Record<InstrumentType, InstrumentArrangement>>;
  existingGuitarTab?: string;
}): Partial<Record<InstrumentType, InstrumentArrangement>> {
  const { title, key, bpm = 84, lyricsFound = false, existingArrangements = {}, existingGuitarTab } =
    params;
  const tpl = getTemplateForKey(key, title);
  const staffNotes = tpl.notes;

  const base: Record<InstrumentType, InstrumentArrangement> = {
    voz: {
      instrument: 'voz',
      availableFormats: ['letra', 'partitura', 'video'],
      vocalRange: `Tom de referência: ${tpl.key}`,
      vocalTips: lyricsFound
        ? 'Letra completa carregada via catálogo lírico. Clique nas notas abaixo para conferir afinação da escala e melodia.'
        : 'Acompanhe a referência no Player Integrado e use as notas abaixo para estudar a afinação do tom.',
      staffTitle: `Notas da Escala & Voz (${tpl.key}) — ${title}`,
      staffNotes,
    },
    violao: {
      instrument: 'violao',
      availableFormats: ['cifra', 'letra', 'partitura', 'video'],
      tuning: 'Padrão (E A D G B e)',
      summary: `Progressão base em ${tpl.key} (${bpm} BPM): Verso (${tpl.verseChords.join(
        ' · '
      )}) | Refrão (${tpl.chorusChords.join(' · ')}).`,
      staffTitle: `Notas de Referência no Violão (${tpl.key}) — ${title}`,
      staffNotes,
    },
    guitarra: {
      instrument: 'guitarra',
      availableFormats: ['cifra', 'tablatura', 'partitura', 'video'],
      tuning: 'Padrão · Clean / Overdrive leve',
      tablature: existingGuitarTab?.trim() || tpl.guitarTab,
      staffTitle: `Escala & Melodia da Guitarra (${tpl.key}) — ${title}`,
      staffNotes,
    },
    teclado: {
      instrument: 'teclado',
      availableFormats: ['cifra', 'partitura', 'video'],
      keyboardTips: `Acordes base em ${tpl.key}: Verso (${tpl.verseChords.join(
        ' - '
      )}) · Refrão (${tpl.chorusChords.join(' - ')}). Mão esquerda em oitavas/quintas abertas.`,
      staffTitle: `Motivo Harmônico & Melodia (${tpl.key}) — ${title}`,
      staffNotes,
    },
    baixo: {
      instrument: 'baixo',
      availableFormats: ['cifra', 'linha_baixo', 'partitura'],
      tuning: 'Padrão 4 cordas (E A D G)',
      basslineTab: tpl.bassTab,
      staffTitle: `Notas Fundamentais & Tônicas (${tpl.key}) — ${title}`,
      staffNotes,
    },
    violino: {
      instrument: 'violino',
      availableFormats: ['partitura'],
      staffTitle: `Melodia na Clave de Sol (${tpl.key}) — ${title}`,
      staffNotes,
    },
    cavaquinho: {
      instrument: 'cavaquinho',
      availableFormats: ['cifra', 'letra', 'partitura'],
      tuning: 'Padrão (D G B d)',
      summary: `Batida e condução em ${tpl.key}: use os desenhos de ${tpl.verseChords
        .slice(0, 4)
        .join(', ')} com acento rítmico no contratempo.`,
      staffTitle: `Notas de Referência no Cavaco (${tpl.key}) — ${title}`,
      staffNotes,
    },
  };

  const merged: Partial<Record<InstrumentType, InstrumentArrangement>> = {};
  (Object.keys(base) as InstrumentType[]).forEach((inst) => {
    const custom = existingArrangements[inst];
    const fallback = base[inst];
    if (custom) {
      merged[inst] = {
        ...fallback,
        ...custom,
        staffNotes: custom.staffNotes && custom.staffNotes.length > 0 ? custom.staffNotes : fallback.staffNotes,
        staffTitle: custom.staffTitle || fallback.staffTitle,
        availableFormats:
          custom.availableFormats && custom.availableFormats.length > 0
            ? custom.availableFormats
            : fallback.availableFormats,
      };
    } else {
      merged[inst] = fallback;
    }
  });

  return merged;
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
    bio: a.bio || `${a.name} — artista disponível no catálogo em tempo real da Synora.`,
    synopsis: a.synopsis,
    trajectory: a.trajectory,
    origin: a.origin,
    activeSince: a.activeSince,
    awards: a.awards,
    galleryImages: a.galleryImages,
    externalLinks: a.externalLinks,
    wikipediaUrl: a.wikipediaUrl,
    wikipediaLang: a.wikipediaLang,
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

export function normalizeTextForSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[()[\]{}\-–—/:,;!?'"`~.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesFlexibleSearch(
  query: string,
  ...fields: Array<string | undefined>
): boolean {
  const qNorm = normalizeTextForSearch(query);
  if (!qNorm) return true;
  const haystack = normalizeTextForSearch(fields.filter(Boolean).join(' '));
  if (haystack.includes(qNorm)) return true;

  const noiseWords = new Set([
    'ao',
    'vivo',
    'live',
    'acustico',
    'acoustic',
    'versao',
    'version',
    'oficial',
    'official',
    'de',
    'da',
    'do',
  ]);
  const tokens = qNorm.split(' ').filter(Boolean);
  if (tokens.length > 0 && tokens.every((tk) => haystack.includes(tk))) {
    return true;
  }
  const coreTokens = tokens.filter((tk) => !noiseWords.has(tk));
  return coreTokens.length > 0 && coreTokens.every((tk) => haystack.includes(tk));
}

export function apiSongToSong(
  s: ApiSongResult,
  details?: SongDetailsResponse | null
): Song {
  const verifiedChart = findVerifiedSongChart(s.title, s.artistName);
  const tpl = getTemplateForKey(verifiedChart?.originalKey, `${s.title}-${s.artistName}`);
  const resolvedKey = verifiedChart?.originalKey || tpl.key;
  const bpm = verifiedChart?.bpm || details?.bpm || s.bpm || 88;
  const hasOfficialLyrics = Boolean(details?.lyricsFound && details.sections && details.sections.length > 0);
  const detailsLoaded = Boolean(details);

  const baseSections: SongSection[] = hasOfficialLyrics && details
    ? verifiedChart
      ? mapVerifiedChordsToSections(details.sections, verifiedChart)
      : applyHarmonicChordsToSections(details.sections, tpl)
    : [];

  return {
    id: s.id,
    deezerId: s.deezerId,
    itunesId: s.itunesId,
    title: s.title,
    artistId: details?.artistId || s.artistId,
    artistName: s.artistName,
    album: details?.album || s.album || 'Single Oficial',
    genre: normalizeGenre(s.genre),
    originalKey: resolvedKey,
    bpm,
    durationSec: details?.durationSec || s.durationSec || 210,
    coverImage: details?.coverImage || s.coverImage,
    coverAccent: '#7C3AED',
    previewUrl: details?.previewUrl || s.previewUrl,
    youtubeId: details?.youtube?.videoId,
    youtubeEmbedAllowed: details?.youtube ? details.youtube.embedAllowed : true,
    youtubeFallbackIds: details?.youtube?.fallbackIds,
    chordsVerified: Boolean(verifiedChart),
    suggestedCapo: verifiedChart?.suggestedCapo,
    audioDemoPattern: hasOfficialLyrics
      ? verifiedChart
        ? verifiedChart.verse[0].trim().split(/\s+/)
        : tpl.verseChords
      : undefined,
    accessCount: s.rank || 1000,
    createdAt: details?.releaseDate || s.releaseDate || '2025-01-01',
    detailsLoaded,
    lyricsFound: detailsLoaded ? hasOfficialLyrics : undefined,
    lyricsSynced: detailsLoaded ? Boolean(details?.lyricsSynced) : undefined,
    sections: baseSections,
    arrangements: hasOfficialLyrics
      ? buildCompleteArrangements({
          title: s.title,
          key: resolvedKey,
          bpm,
          lyricsFound: true,
        })
      : {},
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

export interface LyricsSearchCandidate {
  id: string;
  trackName: string;
  artistName: string;
  albumName?: string;
  durationSec?: number;
  lyricsSynced: boolean;
  previewLines: string[];
  sections: SongSection[];
}

export async function searchAlternativeLyrics(
  query: string,
  opts?: { title?: string; artist?: string }
): Promise<LyricsSearchCandidate[]> {
  try {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (opts?.title?.trim()) params.set('title', opts.title.trim());
    if (opts?.artist?.trim()) params.set('artist', opts.artist.trim());
    const res = await fetch(`/api/music/lyrics-search?${params.toString()}`);
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: LyricsSearchCandidate[] };
    return Array.isArray(data.results) ? data.results : [];
  } catch {
    return [];
  }
}
