import {
  Artist,
  ListeningEntry,
  Playlist,
  Song,
  Studio,
  UserProfile,
} from '../types/studio';
import { STUDIO_ASSETS } from '../utils/assets';

export const DEMO_USER: UserProfile = {
  id: 'user-lucas',
  name: 'Lucas Santos',
  email: 'lucas.santos@synora.app',
  bio: 'Violonista, arranjador e diretor musical em ensaios semanais. Focado em repertórios acústicos, worship e arranjos colaborativos.',
  mainInstrument: 'violao',
  avatarImage: STUDIO_ASSETS.userAvatarMusician,
  initials: 'LS',
  planLabel: 'Plano V1 · Colaborativo',
  joinedAt: '2025-03-14',
  provider: 'google',
};

export const INITIAL_ARTISTS: Artist[] = [
  {
    id: 'artist-morada',
    name: 'Morada',
    type: 'band',
    verified: true,
    genres: ['Gospel', 'Pop'],
    bio: 'Banda brasileira formada em Fernandópolis (SP), reconhecida por arranjos congregacionais orgânicos, linhas de guitarra ambientes e letras profundas.',
    albumCount: 5,
    songCount: 18,
    monthlyListeners: '2.4M ouvintes/mês',
    avatarImage: STUDIO_ASSETS.albumWorshipAcoustic,
    coverImage: STUDIO_ASSETS.artistMoradaCover,
    accentColor: '#7C3AED',
    initials: 'MO',
  },
  {
    id: 'artist-nivea',
    name: 'Nívea Soares',
    type: 'artist',
    verified: true,
    genres: ['Gospel'],
    bio: 'Cantora e compositora mineira com repertório marcante para violão, teclado, voz e bandas de louvor em todo o Brasil.',
    albumCount: 9,
    songCount: 24,
    monthlyListeners: '1.8M ouvintes/mês',
    coverImage: STUDIO_ASSETS.heroStudioStage,
    accentColor: '#6D28D9',
    initials: 'NS',
  },
  {
    id: 'artist-fernandinho',
    name: 'Fernandinho',
    type: 'artist',
    verified: true,
    genres: ['Gospel', 'Rock'],
    bio: 'Referência no pop rock cristão brasileiro, com levadas rítmicas marcantes de guitarra, baixo e vocais intensos.',
    albumCount: 8,
    songCount: 22,
    monthlyListeners: '2.1M ouvintes/mês',
    avatarImage: STUDIO_ASSETS.albumElectricSession,
    coverImage: STUDIO_ASSETS.heroStudioStage,
    accentColor: '#4F46E5',
    initials: 'FE',
  },
  {
    id: 'artist-gabriela',
    name: 'Gabriela Rocha',
    type: 'artist',
    verified: true,
    genres: ['Gospel', 'Pop'],
    bio: 'Intérprete e compositora com arranjos focados em piano, cordas e dinâmica crescente para ensaios de banda completa.',
    albumCount: 6,
    songCount: 19,
    monthlyListeners: '3.1M ouvintes/mês',
    coverImage: STUDIO_ASSETS.artistMoradaCover,
    accentColor: '#9333EA',
    initials: 'GR',
  },
  {
    id: 'artist-central3',
    name: 'Central 3',
    type: 'band',
    verified: true,
    genres: ['Gospel', 'Rock'],
    bio: 'Coletivo musical de São Paulo com sonoridade moderna de sintetizadores, guitarras texturizadas e grooves precisos.',
    albumCount: 4,
    songCount: 15,
    monthlyListeners: '920K ouvintes/mês',
    coverImage: STUDIO_ASSETS.heroBandRehearsal,
    accentColor: '#5B21B6',
    initials: 'C3',
  },
  {
    id: 'artist-zoe',
    name: 'Ministério Zoe',
    type: 'band',
    verified: true,
    genres: ['Gospel', 'MPB'],
    bio: 'Banda com foco em acústico íntimo, dedilhados de violão e arranjos vocais harmonizados.',
    albumCount: 5,
    songCount: 16,
    monthlyListeners: '1.1M ouvintes/mês',
    coverImage: STUDIO_ASSETS.heroBandRehearsal,
    accentColor: '#2563EB',
    initials: 'MZ',
  },
  {
    id: 'artist-legiao',
    name: 'Legião Urbana',
    type: 'band',
    verified: true,
    genres: ['Rock', 'MPB'],
    bio: 'Clássico do rock nacional com bases icônicas de violão folk, linhas melódicas de baixo e vocais marcantes.',
    albumCount: 8,
    songCount: 28,
    monthlyListeners: '4.5M ouvintes/mês',
    coverImage: STUDIO_ASSETS.heroStudioStage,
    accentColor: '#DC2626',
    initials: 'LU',
  },
  {
    id: 'artist-natiruts',
    name: 'Natiruts',
    type: 'band',
    verified: true,
    genres: ['Reggae', 'MPB'],
    bio: 'Expoente do reggae brasileiro com levadas sincopadas de guitarra, cavaquinho e baixo pulsante.',
    albumCount: 9,
    songCount: 21,
    monthlyListeners: '3.4M ouvintes/mês',
    coverImage: STUDIO_ASSETS.heroBandRehearsal,
    accentColor: '#059669',
    initials: 'NA',
  },
];

export const INITIAL_SONGS: Song[] = [
  {
    id: 'song-emaus',
    title: 'Emaús',
    artistId: 'artist-morada',
    artistName: 'Morada',
    album: 'Lembre-se',
    genre: 'Gospel',
    originalKey: 'G',
    bpm: 72,
    durationSec: 272,
    coverImage: STUDIO_ASSETS.albumWorshipAcoustic,
    coverAccent: '#7C3AED',
    audioDemoPattern: ['G', 'D/F#', 'Em7', 'C9'],
    accessCount: 18420,
    createdAt: '2025-01-10',
    sections: [
      {
        id: 'sec-intro',
        label: '[Intro]',
        lines: [
          { chords: 'G   D/F#   Em7   C9', lyrics: '(Base suave de violão com pads de teclado)' },
        ],
      },
      {
        id: 'sec-v1',
        label: 'Verso 1',
        lines: [
          { chords: 'G                  D/F#', lyrics: 'O caminho parecia tão distante ao entardecer' },
          { chords: 'Em7                C9', lyrics: 'E os nossos passos carregavam dúvidas no olhar' },
          { chords: 'G                  D/F#', lyrics: 'Mas uma voz serena veio caminhar ao nosso lado' },
          { chords: 'Em7                C9', lyrics: 'Trazendo paz onde havia medo de continuar' },
        ],
      },
      {
        id: 'sec-pre',
        label: 'Pré-Refrão',
        lines: [
          { chords: 'Am7        G/B        C9', lyrics: 'E ao partir o pão nossos olhos se abriram' },
          { chords: 'Am7        G/B        D4    D', lyrics: 'O coração ardeu ao Te ouvir falar' },
        ],
      },
      {
        id: 'sec-refrao',
        label: 'Refrão',
        lines: [
          { chords: 'G                  D/F#', lyrics: 'Fica conosco, Senhor, o dia já declina' },
          { chords: 'Em7                C9', lyrics: 'Tua presença aquece toda a estrada' },
          { chords: 'G                  D/F#', lyrics: 'Não vamos voltar sem Te reconhecer' },
          { chords: 'Em7        D       C9', lyrics: 'Em cada acorde, em cada madrugada' },
        ],
      },
      {
        id: 'sec-v2',
        label: 'Verso 2',
        lines: [
          { chords: 'G                  D/F#', lyrics: 'A mesa está posta e o vento sopra manso no salão' },
          { chords: 'Em7                C9', lyrics: 'Toda palavra Tua acalma o nosso coração' },
          { chords: 'G                  D/F#', lyrics: 'Se o sol se esconder nós seguiremos em adoração' },
          { chords: 'Em7        D       C9', lyrics: 'Contigo o caminho inteiro vira canção' },
        ],
      },
      {
        id: 'sec-ponte',
        label: 'Ponte',
        lines: [
          { chords: 'C9         D       Em7', lyrics: 'Arde o nosso coração quando falas ao andar' },
          { chords: 'C9         D       G/B', lyrics: 'Fica conosco aqui neste lugar' },
          { chords: 'C9         D       Em7', lyrics: 'Arde o nosso coração quando partes o pão' },
          { chords: 'Am7        D       G', lyrics: 'Tua glória enche esta reunião' },
        ],
      },
      {
        id: 'sec-final',
        label: 'Refrão Final & Final',
        lines: [
          { chords: 'G                  D/F#', lyrics: 'Fica conosco, Senhor, o dia já declina' },
          { chords: 'Em7                C9', lyrics: 'Tua presença aquece toda a estrada' },
          { chords: 'G   D/F#   Em7   C9   G', lyrics: '(Encerrar suave com voz, violino e acorde final em Sol)' },
        ],
      },
    ],
    arrangements: {
      voz: {
        instrument: 'voz',
        availableFormats: ['letra', 'partitura', 'video'],
        vocalRange: 'Sol3 – Mi5 (Mezzo / Tenor leve)',
        vocalTips: 'Comece o Verso 1 em voz íntima e suave; cresça o apoio vocal no Pré-Refrão e abra o registro de peito no Refrão e na Ponte.',
        staffTitle: 'Melodia Principal & Notas da Voz — Emaús',
        staffNotes: [
          { pitch: 'G4', duration: 'q', lyric: 'Fi-' },
          { pitch: 'B4', duration: 'q', lyric: 'ca' },
          { pitch: 'D5', duration: 'h', lyric: 'co-' },
          { pitch: 'C5', duration: 'q', lyric: 'nos-' },
          { pitch: 'B4', duration: 'q', lyric: 'co,' },
          { pitch: 'A4', duration: 'h', lyric: 'Se-nhor' },
          { pitch: 'G4', duration: 'q', lyric: 'o' },
          { pitch: 'A4', duration: 'q', lyric: 'di-' },
          { pitch: 'B4', duration: 'h', lyric: 'a' },
          { pitch: 'D5', duration: 'q', lyric: 'já' },
          { pitch: 'E5', duration: 'q', lyric: 'de-' },
          { pitch: 'D5', duration: 'w', lyric: 'clina' },
        ],
      },
      violao: {
        instrument: 'violao',
        availableFormats: ['cifra', 'letra', 'partitura', 'video'],
        tuning: 'Padrão (E A D G B e)',
        summary: 'Levada dedilhada no Verso 1 e Verso 2; batida pop worship crescente a partir do Pré-Refrão.',
        staffTitle: 'Melodia & Notas de Referência — Emaús',
        staffNotes: [
          { pitch: 'G4', duration: 'q', lyric: 'Fi-' },
          { pitch: 'B4', duration: 'q', lyric: 'ca' },
          { pitch: 'D5', duration: 'h', lyric: 'co-' },
          { pitch: 'C5', duration: 'q', lyric: 'nos-' },
          { pitch: 'B4', duration: 'q', lyric: 'co' },
          { pitch: 'A4', duration: 'h', lyric: 'Se-nhor' },
          { pitch: 'B4', duration: 'q', lyric: 'Tu-' },
          { pitch: 'D5', duration: 'q', lyric: 'a' },
          { pitch: 'G4', duration: 'w', lyric: 'paz' },
        ],
      },
      guitarra: {
        instrument: 'guitarra',
        availableFormats: ['cifra', 'tablatura', 'solo', 'video'],
        tuning: 'Padrão · Delay pontuado 1/8',
        tablature: `Intro & Ponte (Clean + Shimmer Reverb)
e|------10----------10----------10----------10-------|
B|--8------8----8------8----8------8----8------8-----|
G|----7------7----7------7----9------9----9------9---|
D|---------------------------------------------------|
A|---------------------------------------------------|
E|---------------------------------------------------|

Solo Pós-Refrão (Diatônico em Sol Maior)
e|--10h12-10----10-----------------------------------|
B|-----------12----10b12r10--8--10--8----------------|
G|-------------------------------------9--7----------|
D|-------------------------------------------9--7--5-|`,
      },
      teclado: {
        instrument: 'teclado',
        availableFormats: ['cifra', 'partitura', 'video'],
        keyboardTips: 'Mão esquerda em quintas abertas (G2+D3); mão direita com tríades em inversão próxima entre D4 e B4 com pad analógico.',
        staffTitle: 'Motivo Completo de Piano — Intro, Refrão & Ponte',
        staffNotes: [
          { pitch: 'G4', duration: 'q', lyric: 'Fi-' },
          { pitch: 'B4', duration: 'q', lyric: 'ca' },
          { pitch: 'D5', duration: 'h', lyric: 'co-' },
          { pitch: 'C5', duration: 'q', lyric: 'nos-' },
          { pitch: 'B4', duration: 'q', lyric: 'co,' },
          { pitch: 'A4', duration: 'h', lyric: 'Senhor' },
          { pitch: 'G4', duration: 'q', lyric: 'Ar-' },
          { pitch: 'A4', duration: 'q', lyric: 'de' },
          { pitch: 'B4', duration: 'q', lyric: 'em' },
          { pitch: 'D5', duration: 'w', lyric: 'nós' },
        ],
      },
      baixo: {
        instrument: 'baixo',
        availableFormats: ['cifra', 'linha_baixo', 'tablatura'],
        basslineTab: `Verso 2 & Refrão (Notas cheias + passagem no 4º tempo)
G|---------------------------------------------------|
D|---------------------------------------------------|
A|----------------2--3--5---7--7--5---3--3--2--0-----|
E|--3---3---2---2------------------------------------|

Ponte (Crescendo em colcheias)
G|---------------------------------------------------|
D|---------------------------------------------------|
A|--3-3-3-3-3-3-3-3--5-5-5-5-5-5-5-5--7-7-7-7-7-7-7--|
E|---------------------------------------------------|`,
      },
      violino: {
        instrument: 'violino',
        availableFormats: ['partitura'],
        staffTitle: 'Linha Completa de Cordas — Emaús (Clave de Sol)',
        staffNotes: [
          { pitch: 'D5', duration: 'h', lyric: 'Fica' },
          { pitch: 'F#5', duration: 'q', lyric: 'co-' },
          { pitch: 'G5', duration: 'q', lyric: 'nos-' },
          { pitch: 'E5', duration: 'h', lyric: 'co' },
          { pitch: 'D5', duration: 'q', lyric: 'Se-' },
          { pitch: 'C5', duration: 'q', lyric: 'nhor' },
          { pitch: 'B4', duration: 'h', lyric: 'o dia' },
          { pitch: 'A4', duration: 'q', lyric: 'já' },
          { pitch: 'G4', duration: 'w', lyric: 'vai' },
        ],
      },
    },
  },
  {
    id: 'song-teu-amor',
    title: 'Teu Amor Não Falha',
    artistId: 'artist-nivea',
    artistName: 'Nívea Soares',
    album: 'Glória e Honra',
    genre: 'Gospel',
    originalKey: 'C',
    bpm: 78,
    durationSec: 304,
    coverImage: STUDIO_ASSETS.heroStudioStage,
    coverAccent: '#6D28D9',
    audioDemoPattern: ['Am7', 'F7M', 'C', 'G'],
    accessCount: 15980,
    createdAt: '2025-01-18',
    sections: [
      {
        id: 'ta-intro',
        label: '[Intro]',
        lines: [{ chords: 'Am7   F7M   C   G', lyrics: '(Piano e violão em dinâmica suave)' }],
      },
      {
        id: 'ta-v1',
        label: 'Verso 1',
        lines: [
          { chords: 'Am7               F7M', lyrics: 'Nada vai me separar da luz do Teu olhar' },
          { chords: 'C                 G', lyrics: 'Mesmo quando a tempestade insiste em soprar' },
          { chords: 'Am7               F7M', lyrics: 'Tua graça permanece firme sobre mim' },
          { chords: 'C                 G', lyrics: 'Do começo até o fim' },
        ],
      },
      {
        id: 'ta-pre',
        label: 'Pré-Refrão',
        lines: [
          { chords: 'Dm7               F7M', lyrics: 'Se as águas subirem, não vou temer' },
          { chords: 'Am7               G', lyrics: 'Pois Tua promessa me faz vencer' },
        ],
      },
      {
        id: 'ta-ref',
        label: 'Refrão',
        lines: [
          { chords: 'F7M        C         G', lyrics: 'Teu amor não falha, nunca falhará' },
          { chords: 'Am7        F7M       C      G', lyrics: 'Em todo tempo Tua bondade vai me sustentar' },
          { chords: 'F7M        C         G', lyrics: 'Mesmo na noite mais escura vou cantar' },
          { chords: 'Am7        F7M       G      C', lyrics: 'Teu amor não falha, sempre reinará' },
        ],
      },
      {
        id: 'ta-ponte',
        label: 'Ponte',
        lines: [
          { chords: 'F7M        G         Am7', lyrics: 'Tudo passa, mas Tua palavra fica para sempre' },
          { chords: 'F7M        G         C', lyrics: 'Fiel e presente em toda geração' },
        ],
      },
    ],
    arrangements: {
      voz: {
        instrument: 'voz',
        availableFormats: ['letra', 'partitura', 'video'],
        vocalRange: 'Sol3 – Dó5 (Contralto / Soprano suave)',
        vocalTips: 'Sustente bem as terminações em "falhará" e "sustentar"; deixe respiração clara antes do salto para o Refrão.',
        staffTitle: 'Notas da Melodia Vocal — Teu Amor Não Falha',
        staffNotes: [
          { pitch: 'E4', duration: 'q', lyric: 'Teu' },
          { pitch: 'G4', duration: 'q', lyric: 'a-' },
          { pitch: 'C5', duration: 'h', lyric: 'mor' },
          { pitch: 'B4', duration: 'q', lyric: 'não' },
          { pitch: 'G4', duration: 'h', lyric: 'fa-lha' },
          { pitch: 'A4', duration: 'q', lyric: 'nun-' },
          { pitch: 'G4', duration: 'q', lyric: 'ca' },
          { pitch: 'F4', duration: 'q', lyric: 'fa-' },
          { pitch: 'E4', duration: 'q', lyric: 'lha-' },
          { pitch: 'G4', duration: 'w', lyric: 'rá' },
        ],
      },
      violao: {
        instrument: 'violao',
        availableFormats: ['cifra', 'letra', 'partitura', 'video'],
        tuning: 'Padrão (Capo opcional casa 2 em Bb)',
        staffTitle: 'Melodia Principal — Teu Amor Não Falha',
        staffNotes: [
          { pitch: 'E4', duration: 'q', lyric: 'Teu' },
          { pitch: 'G4', duration: 'q', lyric: 'a-' },
          { pitch: 'C5', duration: 'h', lyric: 'mor' },
          { pitch: 'B4', duration: 'q', lyric: 'não' },
          { pitch: 'G4', duration: 'h', lyric: 'fa-lha' },
        ],
      },
      teclado: {
        instrument: 'teclado',
        availableFormats: ['cifra', 'partitura', 'video'],
        keyboardTips: 'Piano acústico com sustain limpo e troca de camada para strings no Refrão.',
        staffTitle: 'Motivo de Piano — Verso & Refrão',
        staffNotes: [
          { pitch: 'E4', duration: 'q', lyric: 'Teu' },
          { pitch: 'G4', duration: 'q', lyric: 'a-' },
          { pitch: 'C5', duration: 'h', lyric: 'mor' },
          { pitch: 'B4', duration: 'q', lyric: 'não' },
          { pitch: 'G4', duration: 'h', lyric: 'fa-lha' },
          { pitch: 'F4', duration: 'q', lyric: 'nun-' },
          { pitch: 'E4', duration: 'h', lyric: 'ca' },
        ],
      },
      guitarra: {
        instrument: 'guitarra',
        availableFormats: ['cifra', 'tablatura'],
        tablature: `Riff do Refrão (Volume Swell / Delay)
e|--8-----8-----8-----7-----7-----|
B|----8-----8-----8-----8-----8---|
G|------9-----9-----9-----7-----7-|`,
      },
      baixo: {
        instrument: 'baixo',
        availableFormats: ['cifra', 'linha_baixo'],
        basslineTab: `Refrão (F - C - G - Am)
G|---------------------------------|
D|---------------------------------|
A|---------3---3-------------------|
E|--1---1----------3---3---5---5---|`,
      },
    },
  },
  {
    id: 'song-lugar-secreto',
    title: 'Lugar Secreto',
    artistId: 'artist-gabriela',
    artistName: 'Gabriela Rocha',
    album: 'Céu',
    genre: 'Gospel',
    originalKey: 'C',
    bpm: 68,
    durationSec: 290,
    coverImage: STUDIO_ASSETS.artistMoradaCover,
    coverAccent: '#9333EA',
    audioDemoPattern: ['F7M', 'Am7', 'G', 'C'],
    accessCount: 14750,
    createdAt: '2025-02-02',
    sections: [
      {
        id: 'ls-intro',
        label: '[Intro]',
        lines: [{ chords: 'F7M   Am7   G', lyrics: '(Piano solo suave e entrada vocal intimista)' }],
      },
      {
        id: 'ls-v1',
        label: 'Verso 1',
        lines: [
          { chords: 'F7M               Am7', lyrics: 'Tu és tudo o que eu mais quero' },
          { chords: 'G', lyrics: 'O meu fôlego, Tu és' },
          { chords: 'F7M               Am7', lyrics: 'Em Teus braços é o meu lugar' },
          { chords: 'G', lyrics: 'Estou aqui, estou aqui' },
        ],
      },
      {
        id: 'ls-v2',
        label: 'Verso 2',
        lines: [
          { chords: 'F7M               Am7', lyrics: 'Pai, eu amo Tua presença' },
          { chords: 'G', lyrics: 'Teu sorriso é vida em mim' },
          { chords: 'F7M               Am7', lyrics: 'Eu seguro em Tuas mãos' },
          { chords: 'G', lyrics: 'Confio em Ti, confio em Ti' },
        ],
      },
      {
        id: 'ls-ref',
        label: 'Refrão',
        lines: [
          { chords: 'F7M               Am7', lyrics: 'Quero ir mais fundo, leva-me mais perto' },
          { chords: 'G', lyrics: 'Onde eu Te encontro no lugar secreto' },
          { chords: 'F7M               Am7      G', lyrics: 'Aos Teus pés me rendo, pois a Tua glória quero ver' },
        ],
      },
      {
        id: 'ls-ponte',
        label: 'Ponte',
        lines: [
          { chords: 'F7M        C/E    G', lyrics: 'Tudo o que eu mais quero é Te ver' },
          { chords: 'F7M        Am7    G', lyrics: 'Me envolver com Tua glória e Teu poder' },
        ],
      },
    ],
    arrangements: {
      voz: {
        instrument: 'voz',
        availableFormats: ['letra', 'partitura'],
        vocalRange: 'Lá3 – Mi5',
        vocalTips: 'Versos sussurrados com expressão; na Ponte explore dinâmica aberta com vibrato controlado.',
        staffTitle: 'Notas da Melodia Vocal — Lugar Secreto',
        staffNotes: [
          { pitch: 'C5', duration: 'q', lyric: 'Que-' },
          { pitch: 'D5', duration: 'q', lyric: 'ro' },
          { pitch: 'E5', duration: 'h', lyric: 'ir' },
          { pitch: 'D5', duration: 'q', lyric: 'mais' },
          { pitch: 'C5', duration: 'h', lyric: 'fun-do' },
          { pitch: 'A4', duration: 'q', lyric: 'le-' },
          { pitch: 'C5', duration: 'q', lyric: 'va-' },
          { pitch: 'D5', duration: 'h', lyric: 'me' },
          { pitch: 'C5', duration: 'w', lyric: 'perto' },
        ],
      },
      violao: {
        instrument: 'violao',
        availableFormats: ['cifra', 'letra', 'video'],
      },
      teclado: {
        instrument: 'teclado',
        availableFormats: ['cifra', 'partitura'],
        keyboardTips: 'Mantenha o pedal nas trocas de Fmaj7 para Am7 deixando a nota Dó soar.',
        staffTitle: 'Melodia Principal — Refrão',
        staffNotes: [
          { pitch: 'C5', duration: 'q', lyric: 'Que-' },
          { pitch: 'D5', duration: 'q', lyric: 'ro' },
          { pitch: 'E5', duration: 'h', lyric: 'ir' },
          { pitch: 'D5', duration: 'q', lyric: 'mais' },
          { pitch: 'C5', duration: 'h', lyric: 'fun-do' },
        ],
      },
      violino: {
        instrument: 'violino',
        availableFormats: ['partitura'],
        staffTitle: 'Contracanto de Violino — Refrão',
        staffNotes: [
          { pitch: 'A4', duration: 'h', lyric: 'Lu-' },
          { pitch: 'C5', duration: 'q', lyric: 'gar' },
          { pitch: 'E5', duration: 'q', lyric: 'se-' },
          { pitch: 'D5', duration: 'w', lyric: 'creto' },
        ],
      },
    },
  },
  {
    id: 'song-deus-cuida',
    title: 'Grandes Coisas',
    artistId: 'artist-fernandinho',
    artistName: 'Fernandinho',
    album: 'Teus Sonhos',
    genre: 'Rock',
    originalKey: 'D',
    bpm: 124,
    durationSec: 256,
    coverImage: STUDIO_ASSETS.albumElectricSession,
    coverAccent: '#4F46E5',
    audioDemoPattern: ['D', 'Bm7', 'G', 'A'],
    accessCount: 13210,
    createdAt: '2025-01-25',
    sections: [
      {
        id: 'gc-intro',
        label: '[Intro]',
        lines: [{ chords: 'D   Bm7   G   A', lyrics: '(Riff enérgico de guitarra com drive leve)' }],
      },
      {
        id: 'gc-v1',
        label: 'Verso 1',
        lines: [
          { chords: 'D                 Bm7', lyrics: 'Tu és o Deus dessa terra, Tu és Rei desse povo' },
          { chords: 'G                 A', lyrics: 'És o Senhor da nação, Tu és' },
          { chords: 'D                 Bm7', lyrics: 'Tu és a luz desse mundo, esperança dos perdidos' },
          { chords: 'G                 A', lyrics: 'Tu és a paz pro cansado, Tu és' },
        ],
      },
      {
        id: 'gc-pre',
        label: 'Pré-Refrão',
        lines: [
          { chords: 'Em7       D/F#    G         A', lyrics: 'Ninguém é como nosso Deus, ninguém é como nosso Deus' },
        ],
      },
      {
        id: 'gc-ref',
        label: 'Refrão',
        lines: [
          { chords: 'D                 Bm7', lyrics: 'Grandes coisas estão por vir' },
          { chords: 'G                 A', lyrics: 'Grandes coisas vão acontecer neste lugar' },
          { chords: 'D                 Bm7', lyrics: 'Grandes coisas estão por vir' },
          { chords: 'G                 A        D', lyrics: 'Grandes coisas vão acontecer aqui' },
        ],
      },
      {
        id: 'gc-final',
        label: 'Final',
        lines: [{ chords: 'G   A   Bm7   A   D', lyrics: '(Subida de bateria e vocal em uníssono)' }],
      },
    ],
    arrangements: {
      voz: {
        instrument: 'voz',
        availableFormats: ['letra', 'partitura', 'video'],
        vocalRange: 'Ré4 – Fá#5 (Barítono / Tenor rock)',
        vocalTips: 'Ataque firme nas consoantes no Pré-Refrão e projeção cheia no Refrão.',
        staffTitle: 'Notas da Melodia Vocal — Grandes Coisas',
        staffNotes: [
          { pitch: 'F#4', duration: 'q', lyric: 'Gran-' },
          { pitch: 'A4', duration: 'q', lyric: 'des' },
          { pitch: 'D5', duration: 'h', lyric: 'coi-' },
          { pitch: 'B4', duration: 'q', lyric: 'sas' },
          { pitch: 'A4', duration: 'q', lyric: 'es-' },
          { pitch: 'G4', duration: 'q', lyric: 'tão' },
          { pitch: 'F#4', duration: 'q', lyric: 'por' },
          { pitch: 'A4', duration: 'w', lyric: 'vir' },
        ],
      },
      violao: {
        instrument: 'violao',
        availableFormats: ['cifra', 'letra', 'video'],
      },
      guitarra: {
        instrument: 'guitarra',
        availableFormats: ['cifra', 'tablatura', 'solo', 'video'],
        tablature: `Intro Lead (Overdrive Médio)
e|--10--10--10--9--10--14--12--10----------|
B|--------------------------------10--12---|
G|-----------------------------------------|`,
      },
      baixo: {
        instrument: 'baixo',
        availableFormats: ['cifra', 'linha_baixo', 'tablatura'],
        basslineTab: `Levada em colcheias (Palheta ou Pizzicato firme)
G|-----------------------------------------|
D|-----------------------------------------|
A|--5-5-5-5-5-5-5-5--2-2-2-2-2-2-2-2-------|
E|-----------------------------------3-3-5-|`,
      },
    },
  },
  {
    id: 'song-culto-domingo',
    title: 'Culto de Domingo',
    artistId: 'artist-central3',
    artistName: 'Central 3',
    album: 'Ao Vivo em SP',
    genre: 'Pop',
    originalKey: 'A',
    bpm: 86,
    durationSec: 268,
    coverImage: STUDIO_ASSETS.heroBandRehearsal,
    coverAccent: '#5B21B6',
    audioDemoPattern: ['A', 'E', 'F#m7', 'D'],
    accessCount: 9840,
    createdAt: '2025-02-08',
    sections: [
      {
        id: 'cd-v1',
        label: 'Verso 1',
        lines: [
          { chords: 'A                 E', lyrics: 'As portas se abrem, o povo se reúne em uma só voz' },
          { chords: 'F#m7              D', lyrics: 'Não é sobre o som, é sobre quem habita entre nós' },
          { chords: 'A                 E', lyrics: 'Deixamos lá fora o peso de toda a semana' },
          { chords: 'F#m7              D', lyrics: 'Tua mesa é lugar de graça que sempre nos chama' },
        ],
      },
      {
        id: 'cd-ref',
        label: 'Refrão',
        lines: [
          { chords: 'A                 E', lyrics: 'Cantamos liberdade, cantamos salvação' },
          { chords: 'F#m7              D', lyrics: 'Teu Espírito renova cada geração' },
          { chords: 'A                 E', lyrics: 'De casa em casa o Teu amor vai ecoar' },
          { chords: 'F#m7       D      A', lyrics: 'Este é o nosso culto vivo no altar' },
        ],
      },
    ],
    arrangements: {
      voz: {
        instrument: 'voz',
        availableFormats: ['letra', 'partitura', 'video'],
        vocalRange: 'Lá3 – Mi5',
        vocalTips: 'Groove leve nas sílabas do Verso 1; backings entram em terça acima no Refrão.',
        staffTitle: 'Notas da Melodia Vocal — Culto de Domingo',
        staffNotes: [
          { pitch: 'A4', duration: 'q', lyric: 'Can-' },
          { pitch: 'C#5', duration: 'q', lyric: 'ta-' },
          { pitch: 'E5', duration: 'h', lyric: 'mos' },
          { pitch: 'D5', duration: 'q', lyric: 'li-' },
          { pitch: 'C#5', duration: 'q', lyric: 'ber-' },
          { pitch: 'B4', duration: 'q', lyric: 'da-' },
          { pitch: 'A4', duration: 'w', lyric: 'de' },
        ],
      },
      violao: { instrument: 'violao', availableFormats: ['cifra', 'letra', 'video'] },
      guitarra: {
        instrument: 'guitarra',
        availableFormats: ['cifra', 'tablatura'],
        tablature: `Ambiente Verse Swells
e|--12-----12-----9------10------|
B|-----10-----10----10------10---|`,
      },
      teclado: {
        instrument: 'teclado',
        availableFormats: ['cifra', 'partitura'],
        keyboardTips: 'Synth pad quente em A2+E3 + piano brilhante nos acordes do refrão.',
        staffTitle: 'Motivo de Synth — Refrão',
        staffNotes: [
          { pitch: 'A4', duration: 'q', lyric: 'Can-' },
          { pitch: 'C#5', duration: 'q', lyric: 'ta-' },
          { pitch: 'E5', duration: 'h', lyric: 'mos' },
          { pitch: 'D5', duration: 'h', lyric: 'paz' },
        ],
      },
    },
  },
  {
    id: 'song-tempo-perdido',
    title: 'Tempo Perdido',
    artistId: 'artist-legiao',
    artistName: 'Legião Urbana',
    album: 'Dois',
    genre: 'Rock',
    originalKey: 'G',
    bpm: 118,
    durationSec: 302,
    coverImage: STUDIO_ASSETS.albumElectricSession,
    coverAccent: '#DC2626',
    audioDemoPattern: ['C', 'Am', 'Bm', 'Em'],
    accessCount: 21500,
    createdAt: '2025-01-05',
    sections: [
      {
        id: 'tp-v1',
        label: 'Verso 1',
        lines: [
          { chords: 'C           Am7        Bm7      Em', lyrics: 'Todos os dias quando acordo, não tenho mais o tempo que passou' },
          { chords: 'C           Am7        Bm7      Em', lyrics: 'Mas tenho muito tempo, temos todo o tempo do mundo' },
          { chords: 'C           Am7        Bm7      Em', lyrics: 'Todos os dias antes de dormir, lembro e esqueço como foi o dia' },
          { chords: 'C           Am7        Bm7      Em', lyrics: 'Sempre em frente, não temos tempo a perder' },
        ],
      },
      {
        id: 'tp-v2',
        label: 'Verso 2',
        lines: [
          { chords: 'C           Am7        Bm7      Em', lyrics: 'Nosso suor sagrado é bem mais belo que esse sangue amargo' },
          { chords: 'C           Am7        Bm7      Em', lyrics: 'E tão sério e selvagem, selvagem, selvagem' },
          { chords: 'C           Am7        Bm7      Em', lyrics: 'Veja o sol dessa manhã tão cinza, a tempestade que chega é da cor dos teus olhos castanhos' },
        ],
      },
      {
        id: 'tp-ponte',
        label: 'Refrão / Ponte',
        lines: [
          { chords: 'C           D          G        Em', lyrics: 'Então me abraça forte e diz mais uma vez que já estamos distantes de tudo' },
          { chords: 'C           D          G        Em', lyrics: 'Temos nosso próprio tempo, temos nosso próprio tempo' },
          { chords: 'C           D          Em', lyrics: 'Não tenho medo do escuro, mas deixe as luzes acesas agora' },
          { chords: 'C           D          G', lyrics: 'Somos tão jovens, tão jovens, tão jovens' },
        ],
      },
    ],
    arrangements: {
      voz: {
        instrument: 'voz',
        availableFormats: ['letra', 'partitura', 'video'],
        vocalRange: 'Mi3 – Ré4 (Voz grave / média)',
        vocalTips: 'Dicção clara e fraseado corrido nos versos; sustente o clímax em "Somos tão jovens".',
        staffTitle: 'Notas da Melodia Vocal — Tempo Perdido',
        staffNotes: [
          { pitch: 'G4', duration: 'q', lyric: 'So-' },
          { pitch: 'A4', duration: 'q', lyric: 'mos' },
          { pitch: 'B4', duration: 'h', lyric: 'tão' },
          { pitch: 'A4', duration: 'q', lyric: 'jo-' },
          { pitch: 'G4', duration: 'h', lyric: 'vens,' },
          { pitch: 'E4', duration: 'q', lyric: 'tão' },
          { pitch: 'G4', duration: 'w', lyric: 'jovens' },
        ],
      },
      violao: { instrument: 'violao', availableFormats: ['cifra', 'letra', 'video'] },
      guitarra: {
        instrument: 'guitarra',
        availableFormats: ['cifra', 'tablatura', 'solo'],
        tablature: `Riff Clássico de Guitarra (Chorus leve)
e|------0-----------0-----------2-----------0---|
B|----1---1-------1---1-------3---3-------0---0-|
G|--0-------0---0-------0---4-------4---0-------|`,
      },
      baixo: {
        instrument: 'baixo',
        availableFormats: ['cifra', 'linha_baixo'],
        basslineTab: `Condução melódica em C - Am - Bm - Em
G|------------------------------------------|
D|------------------------------------------|
A|--3--3--3--0--0--0--2--2--2---------------|
E|------------------------------0--0--0--0--|`,
      },
    },
  },
  {
    id: 'song-andei-so',
    title: 'Andei Só',
    artistId: 'artist-natiruts',
    artistName: 'Natiruts',
    album: 'Nossa Missão',
    genre: 'Reggae',
    originalKey: 'G',
    bpm: 94,
    durationSec: 254,
    coverImage: STUDIO_ASSETS.albumWorshipAcoustic,
    coverAccent: '#059669',
    audioDemoPattern: ['G', 'D', 'Em', 'Bm'],
    accessCount: 11200,
    createdAt: '2025-01-29',
    sections: [
      {
        id: 'as-v1',
        label: 'Verso 1',
        lines: [
          { chords: 'G               D', lyrics: 'Andei só pela noite, procurei uma saída' },
          { chords: 'Em              Bm', lyrics: 'Mas o vento do mar trouxe calma pra minha vida' },
          { chords: 'C               G', lyrics: 'Cada onda que quebra renova o meu caminhar' },
          { chords: 'Am7             D', lyrics: 'E me ensina a sorrir antes do sol raiar' },
        ],
      },
      {
        id: 'as-ref',
        label: 'Refrão',
        lines: [
          { chords: 'C               G          D', lyrics: 'Deixa a brisa levar o peso do caminhar' },
          { chords: 'C               D          G', lyrics: 'Que o sol vai brilhar em cada amanhecer' },
          { chords: 'C               G          D', lyrics: 'Canta livre na paz que vem do coração' },
          { chords: 'Am7             D          G', lyrics: 'Quando a música une toda a nossa canção' },
        ],
      },
    ],
    arrangements: {
      voz: {
        instrument: 'voz',
        availableFormats: ['letra', 'partitura'],
        vocalRange: 'Sol3 – Ré5',
        vocalTips: 'Sinta o balanço sincopado do reggae entre os tempos 2 e 4 sem apressar as frases.',
        staffTitle: 'Notas da Melodia Vocal — Andei Só',
        staffNotes: [
          { pitch: 'B4', duration: 'q', lyric: 'Dei-' },
          { pitch: 'A4', duration: 'q', lyric: 'xa a' },
          { pitch: 'G4', duration: 'h', lyric: 'bri-' },
          { pitch: 'A4', duration: 'q', lyric: 'sa' },
          { pitch: 'B4', duration: 'q', lyric: 'le-' },
          { pitch: 'D5', duration: 'w', lyric: 'var' },
        ],
      },
      violao: { instrument: 'violao', availableFormats: ['cifra', 'letra'] },
      cavaquinho: {
        instrument: 'cavaquinho',
        availableFormats: ['cifra', 'tablatura'],
        tablature: `Levada Reggae no contratempo (2 e 4)
D|--x--5--x--5--x--4--x--4--|
B|--x--3--x--3--x--3--x--3--|`,
      },
      baixo: {
        instrument: 'baixo',
        availableFormats: ['cifra', 'linha_baixo'],
        basslineTab: `Groove Reggae sincopado
G|---------------------------------|
D|---------------------------------|
A|----------5--5--7--7--2--2-------|
E|--3--3---------------------------|`,
      },
    },
  },
  {
    id: 'song-autoral-aurora',
    title: 'Aurora no Studio',
    artistId: 'user-lucas',
    artistName: 'Lucas Santos',
    album: 'Composições Autorais',
    genre: 'MPB',
    originalKey: 'D',
    bpm: 82,
    durationSec: 215,
    coverAccent: '#8B5CF6',
    isAuthorial: true,
    authorId: 'user-lucas',
    collaborators: ['Pedro Almeida', 'Ana Beatriz'],
    visibility: 'public',
    description: 'Composição autoral em D maior escrita para ensaio acústico com quarteto.',
    audioDemoPattern: ['D', 'A/C#', 'Bm7', 'G'],
    accessCount: 412,
    createdAt: '2025-02-20',
    sections: [
      {
        id: 'au-v1',
        label: 'Verso 1',
        lines: [
          { chords: 'D                 A', lyrics: 'Quando a luz da manhã toca as cordas do violão' },
          { chords: 'Bm7               G', lyrics: 'Cada nota encontra espaço dentro da canção' },
          { chords: 'D                 A', lyrics: 'O café ainda quente espera perto do pedal' },
          { chords: 'Bm7               G', lyrics: 'Cada voz afinada anuncia o novo festival' },
        ],
      },
      {
        id: 'au-ref',
        label: 'Refrão',
        lines: [
          { chords: 'G        A        Bm7       D', lyrics: 'Cantamos juntos num só compasso' },
          { chords: 'G        A        D', lyrics: 'Da primeira nota até o abraço final' },
        ],
      },
    ],
    arrangements: {
      voz: {
        instrument: 'voz',
        availableFormats: ['letra', 'partitura'],
        vocalRange: 'Ré4 – Ré5',
        vocalTips: 'Cantar ligado no Verso 1 e abrir duas vozes em terças paralelas no Refrão.',
        staffTitle: 'Melodia & Notas — Aurora no Studio',
        staffNotes: [
          { pitch: 'F#4', duration: 'q', lyric: 'Can-' },
          { pitch: 'A4', duration: 'q', lyric: 'ta-' },
          { pitch: 'D5', duration: 'h', lyric: 'mos' },
          { pitch: 'B4', duration: 'q', lyric: 'jun-' },
          { pitch: 'A4', duration: 'h', lyric: 'tos' },
        ],
      },
      violao: { instrument: 'violao', availableFormats: ['cifra', 'letra'] },
      violino: {
        instrument: 'violino',
        availableFormats: ['partitura'],
        staffTitle: 'Solo Inicial — Aurora no Studio',
        staffNotes: [
          { pitch: 'F#4', duration: 'q', lyric: 'Quan-' },
          { pitch: 'A4', duration: 'q', lyric: 'do' },
          { pitch: 'D5', duration: 'h', lyric: 'a luz' },
          { pitch: 'B4', duration: 'q', lyric: 'to-' },
          { pitch: 'A4', duration: 'h', lyric: 'ca' },
        ],
      },
    },
  },
  {
    id: 'song-autoral-ensaio',
    title: 'Salmo da Madrugada',
    artistId: 'user-lucas',
    artistName: 'Lucas Santos',
    album: 'Rascunhos da Banda',
    genre: 'Gospel',
    originalKey: 'E',
    bpm: 74,
    durationSec: 230,
    coverAccent: '#6366F1',
    isAuthorial: true,
    authorId: 'user-lucas',
    collaborators: ['João Gabriel'],
    visibility: 'studio',
    sharedStudioId: 'studio-louvor',
    description: 'Arranjo compartilhado exclusivamente com a Banda de Louvor para teste no próximo ensaio.',
    audioDemoPattern: ['E', 'B', 'C#m7', 'A'],
    accessCount: 58,
    createdAt: '2025-02-24',
    sections: [
      {
        id: 'sm-v1',
        label: 'Verso 1',
        lines: [
          { chords: 'E                 B', lyrics: 'No silêncio da noite Tua voz me alcançou' },
          { chords: 'C#m7              A', lyrics: 'Todo medo antigo em louvor se transformou' },
          { chords: 'E                 B', lyrics: 'As estrelas respondem ao som do Teu amor' },
          { chords: 'C#m7              A        E', lyrics: 'Minha alma descansa em Ti, meu Senhor' },
        ],
      },
    ],
    arrangements: {
      voz: {
        instrument: 'voz',
        availableFormats: ['letra', 'partitura'],
        vocalRange: 'Mi4 – Mi5',
        staffTitle: 'Melodia Vocal — Salmo da Madrugada',
        staffNotes: [
          { pitch: 'E4', duration: 'q', lyric: 'No' },
          { pitch: 'G#4', duration: 'q', lyric: 'si-' },
          { pitch: 'B4', duration: 'h', lyric: 'lên-' },
          { pitch: 'A4', duration: 'q', lyric: 'cio' },
          { pitch: 'G#4', duration: 'w', lyric: 'paz' },
        ],
      },
      violao: { instrument: 'violao', availableFormats: ['cifra', 'letra'] },
      teclado: {
        instrument: 'teclado',
        availableFormats: ['cifra'],
        keyboardTips: 'Pad suave em Mi maior com tônica sustentada no baixo.',
      },
    },
  },
  {
    id: 'song-autoral-rascunho',
    title: 'Esboço em Lá Menor',
    artistId: 'user-lucas',
    artistName: 'Lucas Santos',
    album: 'Caderno Pessoal',
    genre: 'Outro',
    originalKey: 'Am',
    bpm: 90,
    durationSec: 180,
    coverAccent: '#475569',
    isAuthorial: true,
    authorId: 'user-lucas',
    visibility: 'private',
    description: 'Ideia privada guardada para desenvolver a segunda parte do refrão.',
    audioDemoPattern: ['Am', 'F', 'C', 'G'],
    accessCount: 12,
    createdAt: '2025-02-26',
    sections: [
      {
        id: 'es-v1',
        label: 'Verso 1 (Rascunho)',
        lines: [
          { chords: 'Am                F', lyrics: 'Melodia inicial ainda sem ponte definida' },
          { chords: 'C                 G', lyrics: 'Testar modulação para Dó maior no final' },
        ],
      },
    ],
    arrangements: {
      voz: { instrument: 'voz', availableFormats: ['letra'] },
      violao: { instrument: 'violao', availableFormats: ['cifra', 'letra'] },
    },
  },
];

export const INITIAL_PLAYLISTS: Playlist[] = [
  {
    id: 'pl-domingo',
    title: 'Ensaio Acústico & Worship',
    description: 'Seleção principal para abertura de culto e momentos de dinâmica suave.',
    songIds: ['song-emaus', 'song-teu-amor', 'song-lugar-secreto'],
    ownerId: 'user-lucas',
    ownerName: 'Lucas Santos',
    coverImage: STUDIO_ASSETS.albumWorshipAcoustic,
    accentColor: '#7C3AED',
    updatedAt: '2025-02-25',
  },
  {
    id: 'pl-rock-banda',
    title: 'Banda Completa · Energia',
    description: 'Músicas com levada forte de guitarra, baixo e groove marcante.',
    songIds: ['song-deus-cuida', 'song-tempo-perdido', 'song-culto-domingo'],
    ownerId: 'user-lucas',
    ownerName: 'Lucas Santos',
    coverImage: STUDIO_ASSETS.albumElectricSession,
    accentColor: '#4F46E5',
    updatedAt: '2025-02-22',
  },
];

export const INITIAL_STUDIO: Studio = {
  id: 'studio-louvor',
  ownerId: 'user-lucas',
  memberUids: ['user-lucas'],
  name: 'Banda de Louvor',
  description: 'Workspace colaborativo para alinhar tons, cifras, tablaturas, partituras e letras de ensaio.',
  avatarInitials: 'BL',
  accentColor: '#7C3AED',
  planName: 'Plano V1',
  maxSessions: 3,
  members: [
    {
      id: 'mem-camila',
      name: 'Camila',
      email: 'camila.voz@synora.app',
      role: 'editor',
      instrument: 'voz',
      initials: 'CA',
      online: true,
      viewingSongId: 'song-emaus',
    },
    {
      id: 'mem-lucas',
      name: 'Lucas',
      email: 'lucas.santos@synora.app',
      role: 'admin',
      instrument: 'violao',
      avatarImage: STUDIO_ASSETS.userAvatarMusician,
      initials: 'LU',
      online: true,
      viewingSongId: 'song-emaus',
    },
    {
      id: 'mem-pedro',
      name: 'Pedro',
      email: 'pedro.guitarra@synora.app',
      role: 'editor',
      instrument: 'guitarra',
      initials: 'PE',
      online: true,
      viewingSongId: 'song-emaus',
    },
    {
      id: 'mem-ana',
      name: 'Ana',
      email: 'ana.baixo@synora.app',
      role: 'editor',
      instrument: 'baixo',
      initials: 'AN',
      online: true,
      viewingSongId: 'song-emaus',
    },
    {
      id: 'mem-marcos',
      name: 'Marcos',
      email: 'marcos.violino@synora.app',
      role: 'viewer',
      instrument: 'violino',
      initials: 'MA',
      online: true,
      viewingSongId: 'song-emaus',
    },
    {
      id: 'mem-joao',
      name: 'João',
      email: 'joao.teclado@synora.app',
      role: 'editor',
      instrument: 'teclado',
      initials: 'JO',
      online: false,
      viewingSongId: 'song-teu-amor',
    },
  ],
  invites: [
    {
      id: 'inv-1',
      email: 'rafael.backing@banda.org',
      role: 'editor',
      status: 'pending',
      sentAt: 'Ontem às 19:40',
    },
  ],
  sessions: [
    {
      id: 'sess-domingo',
      name: 'Ensaio Domingo',
      dateLabel: 'Domingo · 19h00',
      songs: [
        { songId: 'song-emaus', targetKey: 'G', note: 'Entrada só no violão e voz até o Pré-Refrão' },
        { songId: 'song-teu-amor', targetKey: 'C', note: 'Subir dinâmica na ponte final' },
        { songId: 'song-deus-cuida', targetKey: 'D', note: 'Guitarra dobra o riff na introdução' },
      ],
    },
    {
      id: 'sess-quinta',
      name: 'Culto de Quinta',
      dateLabel: 'Quinta · 20h00',
      songs: [
        { songId: 'song-lugar-secreto', targetKey: 'C' },
        { songId: 'song-culto-domingo', targetKey: 'A' },
        { songId: 'song-autoral-ensaio', targetKey: 'E' },
      ],
    },
  ],
  notes: [
    {
      id: 'note-1',
      sessionId: 'sess-domingo',
      songId: 'song-emaus',
      authorName: 'Lucas',
      instrument: 'violao',
      content: 'No refrão final repetimos a ponte 2x apenas com teclado, violino e voz antes de encerrar em G.',
      createdAt: 'Hoje · 14:15',
    },
    {
      id: 'note-2',
      sessionId: 'sess-domingo',
      songId: 'song-emaus',
      authorName: 'Camila',
      instrument: 'voz',
      content: 'Vou entrar no Verso 1 bem suave e abrir o registro na segunda parte do Refrão.',
      createdAt: 'Hoje · 15:02',
    },
  ],
  chat: [
    {
      id: 'chat-1',
      senderName: 'Ana',
      senderInstrument: 'baixo',
      text: 'Pessoal, conferi o tom de Emaús em Sol maior, a linha de baixo já está bem encaixada!',
      timestamp: '16:10',
    },
    {
      id: 'chat-2',
      senderName: 'Camila',
      senderInstrument: 'voz',
      text: 'Adorei o modo Voz / Cantor aqui na Synora, consigo ler a letra inteira limpinha e ouvir as notas da melodia!',
      timestamp: '16:24',
    },
  ],
};

export const INITIAL_HISTORY: ListeningEntry[] = [
  {
    songId: 'song-emaus',
    progressSec: 132,
    durationSec: 272,
    formatLabel: 'Cifra',
    lastPlayedAt: 'Hoje',
  },
  {
    songId: 'song-teu-amor',
    progressSec: 94,
    durationSec: 304,
    formatLabel: 'Vídeo',
    lastPlayedAt: 'Ontem',
  },
  {
    songId: 'song-deus-cuida',
    progressSec: 168,
    durationSec: 256,
    formatLabel: 'Tablatura',
    lastPlayedAt: '2 dias atrás',
  },
];
