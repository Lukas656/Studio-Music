const CHROMATIC_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const CHROMATIC_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

export interface ChromaticKeyOption {
  semitone: number;
  major: string;
  minor: string;
}

export const CHROMATIC_KEY_OPTIONS: ChromaticKeyOption[] = [
  { semitone: 9, major: 'A', minor: 'Am' },
  { semitone: 10, major: 'Bb', minor: 'Bbm' },
  { semitone: 11, major: 'B', minor: 'Bm' },
  { semitone: 0, major: 'C', minor: 'Cm' },
  { semitone: 1, major: 'Db', minor: 'C#m' },
  { semitone: 2, major: 'D', minor: 'Dm' },
  { semitone: 3, major: 'Eb', minor: 'Ebm' },
  { semitone: 4, major: 'E', minor: 'Em' },
  { semitone: 5, major: 'F', minor: 'Fm' },
  { semitone: 6, major: 'F#', minor: 'F#m' },
  { semitone: 7, major: 'G', minor: 'Gm' },
  { semitone: 8, major: 'Ab', minor: 'G#m' },
];

const KEY_PREFERS_FLATS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm']);
const KEY_PREFERS_SHARPS = new Set(['G', 'D', 'A', 'E', 'B', 'F#', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m']);

const ENHARMONIC_MAP: Record<string, number> = {
  C: 0,
  'B#': 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  F: 5,
  'E#': 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
  Cb: 11,
};

export function noteToSemitone(note: string): number {
  return ENHARMONIC_MAP[note] ?? 0;
}

export function extractKeyRoot(key: string): string {
  const match = key.trim().match(/^([A-G][#b]?)/);
  return match?.[1] || 'C';
}

export function isMinorKey(key: string): boolean {
  const trimmed = key.trim();
  const suffix = trimmed.replace(/^[A-G][#b]?/, '');
  return (suffix.startsWith('m') && !suffix.startsWith('maj')) || suffix.startsWith('min');
}

export function getKeyPreferFlats(key: string): boolean | undefined {
  const trimmed = key.trim();
  if (KEY_PREFERS_FLATS.has(trimmed)) return true;
  if (KEY_PREFERS_SHARPS.has(trimmed)) return false;
  return undefined;
}

export function formatDisplayKey(originalKey: string, semitones: number): string {
  const root = extractKeyRoot(originalKey);
  const minor = isMinorKey(originalKey);
  const targetSemitone = ((noteToSemitone(root) + semitones) % 12 + 12) % 12;
  const option = CHROMATIC_KEY_OPTIONS.find((item) => item.semitone === targetSemitone);
  if (!option) return transposeChord(originalKey, semitones);
  return minor ? option.minor : option.major;
}

export function getShortestTransposeDelta(originalKey: string, targetSemitone: number): number {
  const origSemi = noteToSemitone(extractKeyRoot(originalKey));
  const raw = ((targetSemitone - origSemi) % 12 + 12) % 12;
  return raw > 6 ? raw - 12 : raw;
}

export function transposeNote(note: string, semitones: number, preferFlats = false): string {
  const idx = ENHARMONIC_MAP[note];
  if (idx === undefined) return note;
  const shifted = ((idx + semitones) % 12 + 12) % 12;
  return preferFlats ? CHROMATIC_FLAT[shifted] : CHROMATIC_SHARP[shifted];
}

export function transposeChord(chord: string, semitones: number, preferFlatsOverride?: boolean): string {
  if (semitones === 0) return chord;
  const trimmed = chord.trim();
  if (!trimmed) return chord;

  // Handle slash chords like D/F# or G/B
  const parts = trimmed.split('/');
  const preferFlats = preferFlatsOverride ?? trimmed.includes('b');

  const transposePart = (part: string) => {
    const match = part.match(/^([A-G][#b]?)(.*)$/);
    if (!match) return part;
    const [, root, suffix] = match;
    const newRoot = transposeNote(root, semitones, preferFlats);
    return `${newRoot}${suffix}`;
  };

  if (parts.length === 2) {
    return `${transposePart(parts[0])}/${transposePart(parts[1])}`;
  }
  return transposePart(trimmed);
}

export function transposeChordLine(
  line: string,
  semitones: number,
  preferFlatsOverride?: boolean
): string {
  if (semitones === 0 || !line) return line;
  // Preserve spacing tokens precisely while transposing chord symbols
  return line.replace(/([A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M)?[0-9+#b°]*(?:\/[A-G][#b]?)?)/g, (match) =>
    transposeChord(match, semitones, preferFlatsOverride)
  );
}

const CHORD_TOKEN_RE =
  /([A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M)?[0-9+#b°]*(?:\/[A-G][#b]?)?)/g;

export function simplifyChord(chord: string): string {
  const trimmed = chord.trim();
  if (!trimmed) return chord;
  const withoutBass = trimmed.split('/')[0];
  const match = withoutBass.match(/^([A-G][#b]?)(.*)$/);
  if (!match) return withoutBass;
  const [, root, qualityRaw] = match;
  const quality = qualityRaw.trim();
  const isMinor =
    (quality.startsWith('m') && !quality.startsWith('maj')) ||
    quality.startsWith('min') ||
    quality.includes('dim');
  return isMinor ? `${root}m` : root;
}

export function simplifyChordLine(line: string): string {
  if (!line) return line;
  return line.replace(CHORD_TOKEN_RE, (match, _group, offset, fullStr) => {
    const simple = simplifyChord(match);
    // Keep visual horizontal alignment when trailing spaces exist after the chord token
    const nextChar = fullStr[offset + match.length];
    if (simple.length < match.length && (nextChar === ' ' || nextChar === undefined)) {
      return simple.padEnd(match.length, ' ');
    }
    return simple;
  });
}

const OPEN_FRIENDLY_SIMPLE_CHORDS = new Set(['C', 'D', 'E', 'G', 'A', 'Am', 'Em', 'Dm']);
const PREFERRED_SHAPE_KEYS = new Set(['C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm']);

export interface CapoSuggestion {
  fret: number;
  shapeKey: string;
  barreBefore: number;
  barreAfter: number;
}

export function suggestBestCapo(
  chords: string[],
  originalKey: string,
  preferredFret?: number
): CapoSuggestion | null {
  if (chords.length === 0) return null;
  const countBarres = (list: string[]) =>
    list.filter((c) => !OPEN_FRIENDLY_SIMPLE_CHORDS.has(simplifyChord(c))).length;

  const barreBefore = countBarres(chords);

  // If caller already has a curated suggested capo and it helps, return it directly
  if (preferredFret && preferredFret > 0 && preferredFret <= 12) {
    const shifted = chords.map((c) => transposeChord(c, -preferredFret));
    const barreAfter = countBarres(shifted);
    if (barreAfter <= barreBefore) {
      return {
        fret: preferredFret,
        shapeKey: transposeChord(originalKey, -preferredFret),
        barreBefore,
        barreAfter,
      };
    }
  }

  if (barreBefore === 0) return null;

  let best: CapoSuggestion | null = null;
  let bestScore = -Infinity;

  for (let fret = 1; fret <= 7; fret++) {
    const shifted = chords.map((c) => transposeChord(c, -fret));
    const barreAfter = countBarres(shifted);
    const shapeKey = transposeChord(originalKey, -fret);
    const reduction = barreBefore - barreAfter;
    if (reduction <= 0) continue;

    let score = reduction * 10 - fret * 0.4;
    if (barreAfter === 0) score += 8;
    if (PREFERRED_SHAPE_KEYS.has(simplifyChord(shapeKey))) score += 4;
    if (shapeKey.includes('#') || shapeKey.includes('b')) score -= 3;

    if (score > bestScore) {
      bestScore = score;
      best = { fret, shapeKey, barreBefore, barreAfter };
    }
  }

  return best;
}

export function extractUniqueChords(
  lines: Array<{ chords?: string }>,
  semitones = 0,
  preferFlatsOverride?: boolean
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const line of lines) {
    if (!line.chords) continue;
    const transposed = transposeChordLine(line.chords, semitones, preferFlatsOverride);
    const matches = transposed.match(CHORD_TOKEN_RE);
    if (!matches) continue;
    for (const token of matches) {
      if (!seen.has(token)) {
        seen.add(token);
        result.push(token);
      }
    }
  }
  return result;
}

export interface GuitarVoicing {
  frets: Array<number | 'x'>; // 6 strings: E A D G B e (0 = open, 'x' = muted)
  fingers?: Array<number | 0>;
  baseFret?: number;
  barreFret?: number;
  notes: string[];
  description: string;
}

export interface KeyboardVoicing {
  keys: number[]; // MIDI offsets from C4 (0..23)
  notes: string[];
  inversionLabel: string;
}

const BASE_GUITAR_VOICINGS: Record<string, GuitarVoicing> = {
  C: { frets: ['x', 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], notes: ['C', 'E', 'G'], description: 'Posição aberta padrão' },
  C7: { frets: ['x', 3, 2, 3, 1, 0], fingers: [0, 3, 2, 4, 1, 0], notes: ['C', 'E', 'G', 'Bb'], description: 'Dó com sétima' },
  C7M: { frets: ['x', 3, 2, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0], notes: ['C', 'E', 'G', 'B'], description: 'Cmaj7 aberto suave' },
  'C/E': { frets: [0, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], notes: ['E', 'C', 'G'], description: 'Inversão com baixo em Mi' },
  C9: { frets: ['x', 3, 2, 0, 3, 3], fingers: [0, 2, 1, 0, 3, 4], notes: ['C', 'E', 'G', 'D'], description: 'Cadd9 aberto (pop/worship)' },
  Cadd9: { frets: ['x', 3, 2, 0, 3, 3], fingers: [0, 2, 1, 0, 3, 4], notes: ['C', 'E', 'G', 'D'], description: 'Cadd9 aberto' },
  Cm: { frets: ['x', 3, 5, 5, 4, 3], barreFret: 3, baseFret: 3, notes: ['C', 'Eb', 'G'], description: 'Pestana na 3ª casa' },
  'C#m': { frets: ['x', 4, 6, 6, 5, 4], barreFret: 4, baseFret: 4, notes: ['C#', 'E', 'G#'], description: 'Pestana na 4ª casa' },
  'C#m7': { frets: ['x', 4, 6, 4, 5, 4], barreFret: 4, baseFret: 4, notes: ['C#', 'E', 'G#', 'B'], description: 'Menor com 7ª na 4ª casa' },
  D: { frets: ['x', 'x', 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2], notes: ['D', 'F#', 'A'], description: 'Tríade maior aberta' },
  D7: { frets: ['x', 'x', 0, 2, 1, 2], fingers: [0, 0, 0, 2, 1, 3], notes: ['D', 'F#', 'A', 'C'], description: 'Ré com sétima aberto' },
  D9: { frets: ['x', 'x', 0, 2, 3, 0], fingers: [0, 0, 0, 1, 3, 0], notes: ['D', 'F#', 'A', 'E'], description: 'Dadd9 aberto' },
  Db: { frets: ['x', 4, 6, 6, 6, 4], barreFret: 4, baseFret: 4, notes: ['Db', 'F', 'Ab'], description: 'Pestana na 4ª casa' },
  'D/F#': { frets: [2, 'x', 0, 2, 3, 2], fingers: [1, 0, 0, 2, 4, 3], notes: ['F#', 'D', 'A'], description: 'Baixo invertido na 6ª corda' },
  D4: { frets: ['x', 'x', 0, 2, 3, 3], fingers: [0, 0, 0, 1, 3, 4], notes: ['D', 'G', 'A'], description: 'Dsus4 suspenso' },
  Dm: { frets: ['x', 'x', 0, 2, 3, 1], fingers: [0, 0, 0, 2, 3, 1], notes: ['D', 'F', 'A'], description: 'Menor aberto' },
  Dm7: { frets: ['x', 'x', 0, 2, 1, 1], fingers: [0, 0, 0, 2, 1, 1], notes: ['D', 'F', 'A', 'C'], description: 'Menor com 7ª' },
  Eb: { frets: ['x', 6, 8, 8, 8, 6], barreFret: 6, baseFret: 6, notes: ['Eb', 'G', 'Bb'], description: 'Pestana na 6ª casa' },
  Ebm7: { frets: ['x', 6, 8, 6, 7, 6], barreFret: 6, baseFret: 6, notes: ['Eb', 'Gb', 'Bb', 'Db'], description: 'Menor com 7ª na 6ª casa' },
  E: { frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], notes: ['E', 'G#', 'B'], description: 'Posição aberta completa' },
  E7: { frets: [0, 2, 0, 1, 0, 0], fingers: [0, 2, 0, 1, 0, 0], notes: ['E', 'G#', 'B', 'D'], description: 'Mi com sétima aberto' },
  'E/G#': { frets: [4, 'x', 2, 4, 5, 4], baseFret: 2, notes: ['G#', 'E', 'B'], description: 'Inversão com baixo em Sol#' },
  Em: { frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], notes: ['E', 'G', 'B'], description: 'Menor aberto' },
  Em7: { frets: [0, 2, 2, 0, 3, 0], fingers: [0, 1, 2, 0, 3, 0], notes: ['E', 'G', 'B', 'D'], description: 'Em7 aberto com brilho' },
  F: { frets: [1, 3, 3, 2, 1, 1], barreFret: 1, notes: ['F', 'A', 'C'], description: 'Pestana na 1ª casa' },
  F7M: { frets: ['x', 'x', 3, 2, 1, 0], fingers: [0, 0, 3, 2, 1, 0], notes: ['F', 'A', 'C', 'E'], description: 'Fmaj7 aberto suave' },
  'F#': { frets: [2, 4, 4, 3, 2, 2], barreFret: 2, baseFret: 2, notes: ['F#', 'A#', 'C#'], description: 'Pestana na 2ª casa' },
  'F#m': { frets: [2, 4, 4, 2, 2, 2], barreFret: 2, baseFret: 2, notes: ['F#', 'A', 'C#'], description: 'Pestana na 2ª casa' },
  'F#m7': { frets: [2, 4, 2, 2, 2, 2], barreFret: 2, baseFret: 2, notes: ['F#', 'A', 'C#', 'E'], description: 'Menor com 7ª na 2ª casa' },
  Gb7M: { frets: [2, 'x', 3, 3, 2, 'x'], baseFret: 2, notes: ['Gb', 'Bb', 'Db', 'F'], description: 'Sol♭ com 7ª maior' },
  G: { frets: [3, 2, 0, 0, 3, 3], fingers: [2, 1, 0, 0, 3, 4], notes: ['G', 'B', 'D'], description: 'Sol maior aberto (4 dedos)' },
  G4: { frets: [3, 3, 0, 0, 1, 3], fingers: [2, 3, 0, 0, 1, 4], notes: ['G', 'C', 'D'], description: 'Sol suspenso com 4ª' },
  G9: { frets: [3, 0, 0, 2, 0, 3], fingers: [2, 0, 0, 1, 0, 3], notes: ['G', 'B', 'D', 'A'], description: 'Sol com nona aberto' },
  'G/B': { frets: ['x', 2, 0, 0, 3, 3], fingers: [0, 1, 0, 0, 3, 4], notes: ['B', 'D', 'G'], description: 'Inversão com baixo em Si' },
  Gm: { frets: [3, 5, 5, 3, 3, 3], barreFret: 3, baseFret: 3, notes: ['G', 'Bb', 'D'], description: 'Pestana na 3ª casa' },
  'G#m': { frets: [4, 6, 6, 4, 4, 4], barreFret: 4, baseFret: 4, notes: ['G#', 'B', 'D#'], description: 'Pestana na 4ª casa' },
  'G#m7': { frets: [4, 6, 4, 4, 4, 4], barreFret: 4, baseFret: 4, notes: ['G#', 'B', 'D#', 'F#'], description: 'Menor com 7ª na 4ª casa' },
  Ab: { frets: [4, 6, 6, 5, 4, 4], barreFret: 4, baseFret: 4, notes: ['Ab', 'C', 'Eb'], description: 'Pestana na 4ª casa' },
  Ab4: { frets: [4, 6, 6, 6, 4, 4], barreFret: 4, baseFret: 4, notes: ['Ab', 'Db', 'Eb'], description: 'Lá♭ suspenso na 4ª casa' },
  A: { frets: ['x', 0, 2, 2, 2, 0], fingers: [0, 0, 1, 2, 3, 0], notes: ['A', 'C#', 'E'], description: 'Lá maior aberto' },
  A7: { frets: ['x', 0, 2, 0, 2, 0], fingers: [0, 0, 1, 0, 2, 0], notes: ['A', 'C#', 'E', 'G'], description: 'Lá com sétima aberto' },
  A7M: { frets: ['x', 0, 2, 1, 2, 0], fingers: [0, 0, 2, 1, 3, 0], notes: ['A', 'C#', 'E', 'G#'], description: 'Amaj7 aberto suave' },
  A9: { frets: ['x', 0, 2, 4, 2, 0], fingers: [0, 0, 1, 3, 2, 0], notes: ['A', 'C#', 'E', 'B'], description: 'Aadd9 aberto' },
  'A/C#': { frets: ['x', 4, 2, 2, 2, 0], fingers: [0, 3, 1, 1, 1, 0], notes: ['C#', 'A', 'E'], description: 'Inversão com baixo em Dó#' },
  Am: { frets: ['x', 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0], notes: ['A', 'C', 'E'], description: 'Lá menor aberto' },
  Am7: { frets: ['x', 0, 2, 0, 1, 0], fingers: [0, 0, 2, 0, 1, 0], notes: ['A', 'C', 'E', 'G'], description: 'Am7 aberto' },
  Asus4: { frets: ['x', 0, 2, 2, 3, 0], fingers: [0, 0, 1, 2, 3, 0], notes: ['A', 'D', 'E'], description: 'Suspenso aberto' },
  Bb: { frets: ['x', 1, 3, 3, 3, 1], barreFret: 1, notes: ['Bb', 'D', 'F'], description: 'Pestana na 1ª casa' },
  Bb7: { frets: ['x', 1, 3, 1, 3, 1], barreFret: 1, notes: ['Bb', 'D', 'F', 'Ab'], description: 'Si♭ com sétima' },
  Bb7M: { frets: ['x', 1, 3, 2, 3, 1], barreFret: 1, notes: ['Bb', 'D', 'F', 'A'], description: 'Si♭ com 7ª maior' },
  Bbm: { frets: ['x', 1, 3, 3, 2, 1], barreFret: 1, notes: ['Bb', 'Db', 'F'], description: 'Pestana menor na 1ª casa' },
  B: { frets: ['x', 2, 4, 4, 4, 2], barreFret: 2, baseFret: 2, notes: ['B', 'D#', 'F#'], description: 'Pestana na 2ª casa' },
  B7: { frets: ['x', 2, 1, 2, 0, 2], fingers: [0, 2, 1, 3, 0, 4], notes: ['B', 'D#', 'F#', 'A'], description: 'Si com sétima aberto' },
  'B/D#': { frets: ['x', 6, 4, 4, 4, 'x'], baseFret: 4, notes: ['D#', 'B', 'F#'], description: 'Inversão com baixo em Ré#' },
  Bm: { frets: ['x', 2, 4, 4, 3, 2], barreFret: 2, baseFret: 2, notes: ['B', 'D', 'F#'], description: 'Pestana na 2ª casa' },
  Bm7: { frets: ['x', 2, 4, 2, 3, 2], barreFret: 2, baseFret: 2, notes: ['B', 'D', 'F#', 'A'], description: 'Si menor com 7ª' },
};

const INTERVALS_BY_QUALITY: Record<string, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  '7M': [0, 4, 7, 11],
  maj7: [0, 4, 7, 11],
  '9': [0, 4, 7, 14],
  add9: [0, 4, 7, 14],
  '4': [0, 5, 7],
  sus4: [0, 5, 7],
  sus2: [0, 2, 7],
};

export function getGuitarVoicing(chord: string): GuitarVoicing {
  const clean = chord.trim();
  if (BASE_GUITAR_VOICINGS[clean]) {
    return BASE_GUITAR_VOICINGS[clean];
  }

  // Fallback smart shape generation from root + minor/7th quality
  const match = clean.match(/^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/);
  const root = match?.[1] || 'C';
  const quality = match?.[2] || '';
  const isMinor = quality.startsWith('m') && !quality.startsWith('maj');
  const rootSemi = noteToSemitone(root);
  // Shift an E-shape barre from E(4) or A-shape from A(9)
  const useE = rootSemi >= 5 && rootSemi <= 11;
  const baseFret = useE ? rootSemi - 4 : ((rootSemi - 9 + 12) % 12) || 12;
  const clampedBase = Math.max(1, Math.min(baseFret, 10));

  const frets: Array<number | 'x'> = useE
    ? [clampedBase, clampedBase + 2, clampedBase + 2, clampedBase + (isMinor ? 0 : 1), clampedBase, clampedBase]
    : ['x', clampedBase, clampedBase + 2, clampedBase + 2, clampedBase + (isMinor ? 1 : 2), clampedBase];

  const intervals = isMinor ? [0, 3, 7] : [0, 4, 7];
  const notes = intervals.map((i) => transposeNote(root, i));

  return {
    frets,
    baseFret: clampedBase,
    barreFret: clampedBase,
    notes,
    description: `Shape móvel na ${clampedBase}ª casa`,
  };
}

export function getCavaquinhoVoicing(chord: string): { frets: Array<number | 'x'>; baseFret: number; notes: string[]; description: string } {
  const clean = chord.trim();
  const map: Record<string, { frets: Array<number | 'x'>; baseFret: number; notes: string[]; description: string }> = {
    C: { frets: [2, 0, 1, 2], baseFret: 1, notes: ['C', 'E', 'G'], description: 'Dó maior (D-G-B-D)' },
    G: { frets: [0, 0, 0, 0], baseFret: 1, notes: ['G', 'B', 'D'], description: 'Cordas soltas' },
    D: { frets: [0, 2, 3, 4], baseFret: 1, notes: ['D', 'F#', 'A'], description: 'Ré maior padrão' },
    Em: { frets: [2, 0, 0, 2], baseFret: 1, notes: ['E', 'G', 'B'], description: 'Mi menor padrão' },
    Am: { frets: [2, 2, 1, 2], baseFret: 1, notes: ['A', 'C', 'E'], description: 'Lá menor' },
    Bm: { frets: [4, 4, 3, 4], baseFret: 3, notes: ['B', 'D', 'F#'], description: 'Si menor na 3ª casa' },
  };
  if (map[clean]) return map[clean];

  const match = clean.match(/^([A-G][#b]?)(.*)$/);
  const root = match?.[1] || 'C';
  const quality = match?.[2] || '';
  const isMinor = quality.startsWith('m') && !quality.startsWith('maj');
  const rootSemi = noteToSemitone(root);
  const offset = (rootSemi - 7 + 12) % 12; // relative to open G
  const base = Math.max(1, offset || 1);
  return {
    frets: isMinor ? [base + 1, base, base, base + 1] : [base, base, base, base],
    baseFret: base,
    notes: (isMinor ? [0, 3, 7] : [0, 4, 7]).map((i) => transposeNote(root, i)),
    description: `Posição transposta na ${base}ª casa`,
  };
}

export function getKeyboardVoicing(chord: string): KeyboardVoicing {
  const clean = chord.trim();
  const match = clean.match(/^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/);
  const root = match?.[1] || 'C';
  const quality = (match?.[2] || '').replace(/[+#]/g, '');
  const bass = match?.[3];

  let intervals = INTERVALS_BY_QUALITY[quality];
  if (!intervals) {
    if (quality.startsWith('m7')) intervals = INTERVALS_BY_QUALITY.m7;
    else if (quality.startsWith('m')) intervals = INTERVALS_BY_QUALITY.m;
    else if (quality.includes('9')) intervals = INTERVALS_BY_QUALITY.add9;
    else if (quality.includes('4')) intervals = INTERVALS_BY_QUALITY.sus4;
    else if (quality.includes('7')) intervals = INTERVALS_BY_QUALITY['7'];
    else intervals = INTERVALS_BY_QUALITY[''];
  }

  const rootSemi = noteToSemitone(root);
  const keys = intervals.map((iv) => (rootSemi + iv) % 24);
  if (bass) {
    const bassSemi = noteToSemitone(bass);
    if (!keys.includes(bassSemi)) keys.unshift(bassSemi);
  }

  const notes = intervals.map((iv) => transposeNote(root, iv));
  if (bass) notes.unshift(bass);

  return {
    keys: Array.from(new Set(keys)).sort((a, b) => a - b),
    notes: Array.from(new Set(notes)),
    inversionLabel: bass ? `Inversão c/ baixo em ${bass}` : 'Posição fundamental / aberta',
  };
}

export function getChordFrequencies(chord: string): number[] {
  const voicing = getKeyboardVoicing(chord);
  // C4 = 261.63 Hz; place bass lower around C3 (130.81 Hz)
  return voicing.keys.map((k, idx) => {
    const baseMidi = idx === 0 ? 48 + (k % 12) : 60 + k;
    return 440 * Math.pow(2, (baseMidi - 69) / 12);
  });
}
