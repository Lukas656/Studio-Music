const CHROMATIC_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const CHROMATIC_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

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

export function transposeNote(note: string, semitones: number, preferFlats = false): string {
  const idx = ENHARMONIC_MAP[note];
  if (idx === undefined) return note;
  const shifted = ((idx + semitones) % 12 + 12) % 12;
  return preferFlats ? CHROMATIC_FLAT[shifted] : CHROMATIC_SHARP[shifted];
}

export function transposeChord(chord: string, semitones: number): string {
  if (semitones === 0) return chord;
  const trimmed = chord.trim();
  if (!trimmed) return chord;

  // Handle slash chords like D/F# or G/B
  const parts = trimmed.split('/');
  const preferFlats = trimmed.includes('b');

  const transposePart = (part: string, isBass = false) => {
    const match = part.match(/^([A-G][#b]?)(.*)$/);
    if (!match) return part;
    const [, root, suffix] = match;
    const newRoot = transposeNote(root, semitones, preferFlats && !isBass ? true : false);
    return `${newRoot}${suffix}`;
  };

  if (parts.length === 2) {
    return `${transposePart(parts[0])}/${transposePart(parts[1], true)}`;
  }
  return transposePart(trimmed);
}

export function transposeChordLine(line: string, semitones: number): string {
  if (semitones === 0 || !line) return line;
  // Preserve spacing tokens precisely while transposing chord symbols
  return line.replace(/([A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M)?[0-9+#b°]*(?:\/[A-G][#b]?)?)/g, (match) =>
    transposeChord(match, semitones)
  );
}

export function extractUniqueChords(lines: Array<{ chords?: string }>, semitones = 0): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const line of lines) {
    if (!line.chords) continue;
    const transposed = transposeChordLine(line.chords, semitones);
    const matches = transposed.match(/[A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M)?[0-9+#b°]*(?:\/[A-G][#b]?)?/g);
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
  C9: { frets: ['x', 3, 2, 0, 3, 3], fingers: [0, 2, 1, 0, 3, 4], notes: ['C', 'E', 'G', 'D'], description: 'Cadd9 aberto (pop/worship)' },
  Cadd9: { frets: ['x', 3, 2, 0, 3, 3], fingers: [0, 2, 1, 0, 3, 4], notes: ['C', 'E', 'G', 'D'], description: 'Cadd9 aberto' },
  Cm: { frets: ['x', 3, 5, 5, 4, 3], barreFret: 3, baseFret: 3, notes: ['C', 'Eb', 'G'], description: 'Pestana na 3ª casa' },
  'C#m': { frets: ['x', 4, 6, 6, 5, 4], barreFret: 4, baseFret: 4, notes: ['C#', 'E', 'G#'], description: 'Pestana na 4ª casa' },
  'C#m7': { frets: ['x', 4, 6, 4, 5, 4], barreFret: 4, baseFret: 4, notes: ['C#', 'E', 'G#', 'B'], description: 'Menor com 7ª na 4ª casa' },
  D: { frets: ['x', 'x', 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2], notes: ['D', 'F#', 'A'], description: 'Tríade maior aberta' },
  'D/F#': { frets: [2, 'x', 0, 2, 3, 2], fingers: [1, 0, 0, 2, 4, 3], notes: ['F#', 'D', 'A'], description: 'Baixo invertido na 6ª corda' },
  D4: { frets: ['x', 'x', 0, 2, 3, 3], fingers: [0, 0, 0, 1, 3, 4], notes: ['D', 'G', 'A'], description: 'Dsus4 suspenso' },
  Dm: { frets: ['x', 'x', 0, 2, 3, 1], fingers: [0, 0, 0, 2, 3, 1], notes: ['D', 'F', 'A'], description: 'Menor aberto' },
  Dm7: { frets: ['x', 'x', 0, 2, 1, 1], fingers: [0, 0, 0, 2, 1, 1], notes: ['D', 'F', 'A', 'C'], description: 'Menor com 7ª' },
  E: { frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], notes: ['E', 'G#', 'B'], description: 'Posição aberta completa' },
  Em: { frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], notes: ['E', 'G', 'B'], description: 'Menor aberto' },
  Em7: { frets: [0, 2, 2, 0, 3, 0], fingers: [0, 1, 2, 0, 3, 0], notes: ['E', 'G', 'B', 'D'], description: 'Em7 aberto com brilho' },
  F: { frets: [1, 3, 3, 2, 1, 1], barreFret: 1, notes: ['F', 'A', 'C'], description: 'Pestana na 1ª casa' },
  F7M: { frets: ['x', 'x', 3, 2, 1, 0], fingers: [0, 0, 3, 2, 1, 0], notes: ['F', 'A', 'C', 'E'], description: 'Fmaj7 aberto suave' },
  'F#m': { frets: [2, 4, 4, 2, 2, 2], barreFret: 2, baseFret: 2, notes: ['F#', 'A', 'C#'], description: 'Pestana na 2ª casa' },
  'F#m7': { frets: [2, 4, 2, 2, 2, 2], barreFret: 2, baseFret: 2, notes: ['F#', 'A', 'C#', 'E'], description: 'Menor com 7ª na 2ª casa' },
  G: { frets: [3, 2, 0, 0, 3, 3], fingers: [2, 1, 0, 0, 3, 4], notes: ['G', 'B', 'D'], description: 'Sol maior aberto (4 dedos)' },
  'G/B': { frets: ['x', 2, 0, 0, 3, 3], fingers: [0, 1, 0, 0, 3, 4], notes: ['B', 'D', 'G'], description: 'Inversão com baixo em Si' },
  Gm: { frets: [3, 5, 5, 3, 3, 3], barreFret: 3, baseFret: 3, notes: ['G', 'Bb', 'D'], description: 'Pestana na 3ª casa' },
  A: { frets: ['x', 0, 2, 2, 2, 0], fingers: [0, 0, 1, 2, 3, 0], notes: ['A', 'C#', 'E'], description: 'Lá maior aberto' },
  Am: { frets: ['x', 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0], notes: ['A', 'C', 'E'], description: 'Lá menor aberto' },
  Am7: { frets: ['x', 0, 2, 0, 1, 0], fingers: [0, 0, 2, 0, 1, 0], notes: ['A', 'C', 'E', 'G'], description: 'Am7 aberto' },
  Asus4: { frets: ['x', 0, 2, 2, 3, 0], fingers: [0, 0, 1, 2, 3, 0], notes: ['A', 'D', 'E'], description: 'Suspenso aberto' },
  B: { frets: ['x', 2, 4, 4, 4, 2], barreFret: 2, baseFret: 2, notes: ['B', 'D#', 'F#'], description: 'Pestana na 2ª casa' },
  Bm: { frets: ['x', 2, 4, 4, 3, 2], barreFret: 2, baseFret: 2, notes: ['B', 'D', 'F#'], description: 'Pestana na 2ª casa' },
  Bm7: { frets: ['x', 2, 4, 2, 3, 2], barreFret: 2, baseFret: 2, notes: ['B', 'D', 'F#', 'A'], description: 'Si menor com 7ª' },
  Bb: { frets: ['x', 1, 3, 3, 3, 1], barreFret: 1, notes: ['Bb', 'D', 'F'], description: 'Pestana na 1ª casa' },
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
