import { SongSection } from '../types/studio';

export interface VerifiedSongChart {
  id: string;
  titleAliases: string[];
  artistAliases: string[];
  originalKey: string;
  bpm?: number;
  suggestedCapo?: number;
  intro: string[];
  verse: string[];
  preChorus?: string[];
  chorus: string[];
  bridge?: string[];
  outro?: string[];
}

function normalizeMatchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const VERIFIED_SONG_CHARTS: VerifiedSongChart[] = [
  {
    id: 'emaus-morada',
    titleAliases: ['emaus'],
    artistAliases: ['morada'],
    originalKey: 'B',
    bpm: 72,
    suggestedCapo: 2, // Formas em A (capo na 2ª casa)
    intro: ['E        G#m        F#        B/D#', 'E        G#m        F#'],
    verse: ['E                  B', 'E                  B        F#', 'E        F#        E        F#'],
    preChorus: ['C#m7     B/D#      E        F#'],
    chorus: ['E        G#m       F#       B', 'C#m7     B/D#      E        F#'],
    bridge: ['C#m7     B/D#      E        F#', 'E        G#m       F#       B'],
    outro: ['E        G#m       F#       B'],
  },
  {
    id: 'teu-amor-nao-falha-nivea',
    titleAliases: ['teu amor nao falha', 'your love never fails'],
    artistAliases: ['nivea soares'],
    originalKey: 'C',
    bpm: 78,
    suggestedCapo: 0,
    intro: ['Am       F         C        G/B'],
    verse: ['Am                 F', 'C                  G'],
    preChorus: ['Dm7      F         Am       G'],
    chorus: ['F        C         G        Dm', 'F        C         G'],
    bridge: ['F        Am        G', 'F        C         G'],
    outro: ['Am       F         C        G'],
  },
  {
    id: 'lugar-secreto-gabriela',
    titleAliases: ['lugar secreto'],
    artistAliases: ['gabriela rocha'],
    originalKey: 'Am',
    bpm: 68,
    suggestedCapo: 0,
    intro: ['F7M      Am7       G'],
    verse: ['F7M                Am7', 'G'],
    preChorus: ['F7M      C/E       G'],
    chorus: ['F7M      Dm7       Am7      Em7', 'F7M      Dm7       Am7      G'],
    bridge: ['F7M      Dm7       Am7      Em7'],
    outro: ['F7M      Am7       G'],
  },
  {
    id: 'grandes-coisas-fernandinho',
    titleAliases: ['grandes coisas'],
    artistAliases: ['fernandinho'],
    originalKey: 'C',
    bpm: 124,
    suggestedCapo: 0,
    intro: ['Am       F         Am       F'],
    verse: ['Am       G         F        Am', 'Am       G         F        Am'],
    preChorus: ['F        G         Am'],
    chorus: ['C        G         Am       F', 'C        G         Am       F'],
    bridge: ['F        G         Am       C'],
    outro: ['C        G         Am       F'],
  },
  {
    id: 'tempo-perdido-legiao',
    titleAliases: ['tempo perdido'],
    artistAliases: ['legiao urbana', 'renato russo'],
    originalKey: 'Em',
    bpm: 118,
    suggestedCapo: 0,
    intro: ['C        Am7       Bm7      Em'],
    verse: ['C                  Am7      Bm7      Em', 'C                  Am7      Bm7      Em'],
    preChorus: ['C        D         G        Em'],
    chorus: ['C        Am7       Bm7      Em', 'C        D         G        Em'],
    bridge: ['C        D         Em', 'C        D         G'],
    outro: ['C        Am7       Bm7      Em'],
  },
  {
    id: 'andei-so-natiruts',
    titleAliases: ['andei so'],
    artistAliases: ['natiruts'],
    originalKey: 'C#m',
    bpm: 94,
    suggestedCapo: 4, // Formas em Am (capo na 4ª casa)
    intro: ['C#m      G#m7      F#m7     B', 'C#m      A7M       F#m7     B'],
    verse: ['F#m7     G#m7      F#m7     B', 'C#m      G#m7      F#m7     B'],
    chorus: ['C#m      G#m7      F#m7     B', 'C#m      A7M       F#m7     B'],
    bridge: ['A7M      G#m7      F#m7     B'],
    outro: ['C#m      G#m7      F#m7     B'],
  },
  {
    id: 'so-tu-es-santo-morada',
    titleAliases: ['so tu es santo'],
    artistAliases: ['morada'],
    originalKey: 'A',
    bpm: 74,
    suggestedCapo: 2, // Formas em G (capo na 2ª casa)
    intro: ['A        D'],
    verse: ['A                  D', 'A                  D'],
    preChorus: ['F#m      E         D'],
    chorus: ['A        D         A        Bm7', 'A        D'],
    bridge: ['F#m      E         D        A'],
    outro: ['A        D'],
  },
  {
    id: 'e-tudo-sobre-voce-morada',
    titleAliases: ['e tudo sobre voce'],
    artistAliases: ['morada'],
    originalKey: 'Am',
    bpm: 76,
    suggestedCapo: 0,
    intro: ['Am       C'],
    verse: ['Am       G/B       C', 'G/B      Em7       F'],
    preChorus: ['F        G         Am       Em7'],
    chorus: ['F        G         Am       Em7', 'F        G         C'],
    bridge: ['F        G         Am       Em'],
    outro: ['F        G         Am'],
  },
  {
    id: 'uma-coisa-morada',
    titleAliases: ['uma coisa'],
    artistAliases: ['morada'],
    originalKey: 'A',
    bpm: 72,
    suggestedCapo: 2, // Formas em G (capo na 2ª casa)
    intro: ['Bm7      A/C#      F#m7     E/G#'],
    verse: ['Bm7      A/C#      F#m7     E/G#'],
    preChorus: ['D        A/C#      Bm7      E'],
    chorus: ['Bm7      A/C#      F#m7     E/G#'],
    bridge: ['D        E         F#m7     A/C#'],
    outro: ['Bm7      A/C#      F#m7     E/G#'],
  },
  {
    id: 'me-atraiu-gabriela',
    titleAliases: ['me atraiu'],
    artistAliases: ['gabriela rocha'],
    originalKey: 'G',
    bpm: 70,
    suggestedCapo: 0,
    intro: ['C9       D         Bm7      C9'],
    verse: ['C9       D         Bm7      C9'],
    preChorus: ['Am7      G/B       C9       D'],
    chorus: ['C9       D         Bm7      Em', 'C9       D         G'],
    bridge: ['C9       D         Em       G'],
    outro: ['C9       D         Em'],
  },
  {
    id: 'faz-chover-fernandinho',
    titleAliases: ['faz chover', 'let it rain'],
    artistAliases: ['fernandinho'],
    originalKey: 'D',
    bpm: 74,
    suggestedCapo: 0,
    intro: ['Bm       G         D        A9'],
    verse: ['D        A9        Bm       G', 'D/F#     Em        A9'],
    preChorus: ['Em7      D/F#      G        A9'],
    chorus: ['Bm       G         D        A9'],
    bridge: ['G        A9        Bm       D/F#'],
    outro: ['Bm       G         D        A9'],
  },
  {
    id: 'galileu-fernandinho',
    titleAliases: ['galileu'],
    artistAliases: ['fernandinho'],
    originalKey: 'Bbm',
    bpm: 76,
    suggestedCapo: 1, // Formas em Am (capo na 1ª casa)
    intro: ['Bbm      Gb7M      Bbm      Gb7M'],
    verse: ['Ebm7     Gb7M      Db       Ab4'],
    preChorus: ['Ebm7     Gb7M      Ab4'],
    chorus: ['Db       Ab4       Ebm7     Gb7M'],
    bridge: ['Bbm      Gb7M      Db       Ab'],
    outro: ['Db       Ab4       Ebm7     Gb7M'],
  },
  {
    id: 'me-ajude-a-melhorar-eli-soares',
    titleAliases: ['me ajude a melhorar'],
    artistAliases: ['eli soares'],
    originalKey: 'E',
    bpm: 82,
    suggestedCapo: 2, // Formas em D (capo na 2ª casa)
    intro: ['F#m7     C#m7      F#m7     C#m7'],
    verse: ['F#m7     G#m7      A7M', 'F#m7     G#m7      A7M      B'],
    preChorus: ['F#m7     G#m7      A7M      B'],
    chorus: ['G#m7     A9        F#m7     C#m7', 'G#m7     A9        B'],
    bridge: ['A7M      B         C#m7     G#m7'],
    outro: ['F#m7     C#m7      E'],
  },
  {
    id: 'pais-e-filhos-legiao',
    titleAliases: ['pais e filhos'],
    artistAliases: ['legiao urbana', 'renato russo'],
    originalKey: 'G',
    bpm: 112,
    suggestedCapo: 0,
    intro: ['C        D         G'],
    verse: ['C        D         G', 'C        D         G'],
    preChorus: ['F        Em        C        Bm', 'Am       D'],
    chorus: ['G        C         Em       C', 'G        C         Em       D'],
    bridge: ['C        D         G'],
    outro: ['G        C         Em       C'],
  },
  {
    id: 'sorri-sou-rei-natiruts',
    titleAliases: ['sorri sou rei'],
    artistAliases: ['natiruts'],
    originalKey: 'Dm',
    bpm: 92,
    suggestedCapo: 0,
    intro: ['Dm7      G         Am7'],
    verse: ['Dm7      G         Am7', 'Dm7      G         Am7'],
    preChorus: ['Bb7      A7        Dm7'],
    chorus: ['Dm7      G         Am7', 'Dm7      G         Am7'],
    bridge: ['Bb7      A7        Dm7'],
    outro: ['Dm7      G         Am7'],
  },
];

export function findVerifiedSongChart(title: string, artistName: string): VerifiedSongChart | null {
  const normTitle = normalizeMatchText(title);
  const normArtist = normalizeMatchText(artistName);
  if (!normTitle) return null;

  return (
    VERIFIED_SONG_CHARTS.find((chart) => {
      const titleMatched = chart.titleAliases.some(
        (alias) => normTitle === alias || normTitle.startsWith(`${alias} `) || normTitle.includes(alias)
      );
      if (!titleMatched) return false;
      if (!normArtist) return true;
      return chart.artistAliases.some(
        (artistAlias) => normArtist.includes(artistAlias) || artistAlias.includes(normArtist)
      );
    }) || null
  );
}

export function mapVerifiedChordsToSections(
  sections: SongSection[],
  chart: VerifiedSongChart
): SongSection[] {
  return sections.map((sec, sIdx) => {
    const low = sec.label.toLowerCase();
    let pool = chart.verse;
    if (low.includes('intro')) {
      pool = chart.intro;
    } else if (low.includes('pré') || low.includes('pre-')) {
      pool = chart.preChorus && chart.preChorus.length > 0 ? chart.preChorus : chart.verse;
    } else if (low.includes('refr') || low.includes('chorus') || (!low.includes('verso') && !low.includes('verse') && sIdx % 3 === 1)) {
      pool = chart.chorus;
    } else if (low.includes('ponte') || low.includes('bridge')) {
      pool = chart.bridge && chart.bridge.length > 0 ? chart.bridge : chart.chorus;
    } else if (low.includes('final') || low.includes('outro')) {
      pool = chart.outro && chart.outro.length > 0 ? chart.outro : chart.chorus;
    }

    return {
      ...sec,
      lines: sec.lines.map((ln, lIdx) => ({
        ...ln,
        chords: pool[lIdx % pool.length],
      })),
    };
  });
}
