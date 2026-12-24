import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Columns,
  FileText,
  Heart,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Music,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Timer,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import { InstrumentType, Song, StaffNote } from '../types/studio';
import { useStudio } from '../context/StudioContext';
import {
  CHROMATIC_KEY_OPTIONS,
  getShortestTransposeDelta,
  noteToSemitone,
  simplifyChordLine,
  suggestBestCapo,
  transposeChordLine,
} from '../utils/chords';
import { PadTexture } from '../utils/audioEngine';
import { TimedLyricsTimeline } from '../utils/lyricsSync';
import { VoiceListenerStatus } from '../utils/lyricsListener';
import { ChordDiagram, InlineChordToken } from './ChordDiagram';
import { StaffRenderer } from './StaffAndTab';
import { SafeArtwork } from './Artwork';
import { formatDuration } from './IntegratedPlayer';
import { PlayingBars } from './PlayingIndicator';

const CHORD_TOKEN_REGEX =
  /([A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M)?[0-9+#b°]*(?:\/[A-G][#b]?)?)/g;

const StageChordLine: React.FC<{
  line: string;
  instrument: InstrumentType;
  capo?: number;
  sizeClass: string;
}> = ({ line, instrument, capo = 0, sizeClass }) => {
  const parts: Array<{ text: string; isChord: boolean }> = [];
  let lastIndex = 0;
  for (const match of line.matchAll(CHORD_TOKEN_REGEX)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      parts.push({ text: line.slice(lastIndex, idx), isChord: false });
    }
    parts.push({ text: match[0], isChord: true });
    lastIndex = idx + match[0].length;
  }
  if (lastIndex < line.length) {
    parts.push({ text: line.slice(lastIndex), isChord: false });
  }

  return (
    <pre className={`font-mono-chord font-bold text-violet-300 whitespace-pre-wrap select-none ${sizeClass}`}>
      {parts.map((part, idx) => {
        if (!part.isChord) {
          return <React.Fragment key={idx}>{part.text}</React.Fragment>;
        }
        return (
          <InlineChordToken
            key={`${part.text}-${idx}`}
            chord={part.text}
            instrument={instrument}
            capo={capo}
            darkStage
          />
        );
      })}
    </pre>
  );
};

const INSTRUMENTS: InstrumentType[] = [
  'voz',
  'violao',
  'guitarra',
  'teclado',
  'baixo',
  'violino',
  'cavaquinho',
];

type StageTextScale = 'md' | 'lg' | 'xl';

export interface SongPresentationModeProps {
  song: Song;
  instrument: InstrumentType;
  onSelectInstrument: (inst: InstrumentType) => void;
  transpose: number;
  onChangeTranspose: (updater: number | ((prev: number) => number)) => void;
  capo: number;
  onChangeCapo: (fret: number) => void;
  isFrettedInstrument: boolean;
  activeCapo: number;
  capoSuggestion: ReturnType<typeof suggestBestCapo>;
  displayedKey: string;
  displayedShapeKey: string;
  shapePreferFlats: boolean;
  songIsMinor: boolean;
  activeKeySemitone: number;
  soundingSemitones: number;
  chordShapeSemitones: number;
  simplified: boolean;
  onToggleSimplified: () => void;
  lyricsOnly: boolean;
  onToggleLyricsOnly: () => void;
  showMelodyNotes: boolean;
  onToggleMelodyNotes: () => void;
  melodyStaffData: { title: string; notes: StaffNote[] } | null;
  staffRate: number;
  onChangeStaffRate: (rate: number) => void;
  splitColumns: boolean;
  onToggleSplitColumns: () => void;
  autoScroll: boolean;
  onToggleAutoScroll: () => void;
  scrollSpeed: 0.5 | 1 | 1.5 | 2;
  onChangeScrollSpeed: (speed: 0.5 | 1 | 1.5 | 2) => void;
  audioSync: boolean;
  onToggleAudioSync: () => void;
  syncOffsetSec: number;
  onChangeSyncOffset: (updater: number | ((prev: number) => number)) => void;
  syncTimeline: TimedLyricsTimeline;
  liveAudioTimeSec: number;
  activeSyncedLineIndex: number;
  introWaitSec: number;
  isInPause?: boolean;
  pauseRemainingSec?: number;
  voiceSyncActive?: boolean;
  voiceStatus?: VoiceListenerStatus;
  voiceSnippet?: string;
  voiceLang?: 'pt-BR' | 'en-US' | 'es-ES';
  onToggleVoiceSync?: () => void;
  onChangeVoiceLang?: (lang: 'pt-BR' | 'en-US' | 'es-ES') => void;
  metronomeOn: boolean;
  metronomeBeat: number;
  onToggleMetronome: () => void;
  countInBeat: number | null;
  onStartCountIn: () => void;
  padPlaying: boolean;
  padCustomKey: string | null;
  effectivePadRoot: string;
  defaultSongRoot: string;
  padTexture: PadTexture;
  padVolume: number;
  onTogglePad: () => void;
  onSelectPadKey: (root: string) => void;
  onResetPadKey: () => void;
  onChangePadTexture: (texture: PadTexture) => void;
  onChangePadVolume: (volume: number) => void;
  uniqueChords: string[];
  hasOfficialLyrics: boolean;
  isFetchingDetails: boolean;
  onClose: () => void;
}

export const SongPresentationMode: React.FC<SongPresentationModeProps> = ({
  song,
  instrument,
  onSelectInstrument,
  transpose,
  onChangeTranspose,
  capo,
  onChangeCapo,
  isFrettedInstrument,
  activeCapo,
  capoSuggestion,
  displayedKey,
  displayedShapeKey,
  shapePreferFlats,
  songIsMinor,
  activeKeySemitone,
  soundingSemitones,
  chordShapeSemitones,
  simplified,
  onToggleSimplified,
  lyricsOnly: _initialLyricsOnly,
  onToggleLyricsOnly: _parentToggleLyricsOnly,
  showMelodyNotes: _initialShowMelodyNotes,
  onToggleMelodyNotes: _parentToggleMelodyNotes,
  melodyStaffData,
  staffRate,
  onChangeStaffRate,
  splitColumns: _initialSplitColumns,
  onToggleSplitColumns: _parentToggleSplitColumns,
  autoScroll,
  onToggleAutoScroll,
  scrollSpeed,
  onChangeScrollSpeed,
  audioSync,
  onToggleAudioSync,
  syncOffsetSec,
  onChangeSyncOffset,
  syncTimeline,
  liveAudioTimeSec,
  activeSyncedLineIndex,
  introWaitSec,
  isInPause = false,
  pauseRemainingSec = 0,
  voiceSyncActive = false,
  voiceStatus: _voiceStatus = 'idle',
  voiceSnippet = '',
  voiceLang = 'pt-BR',
  onToggleVoiceSync,
  onChangeVoiceLang,
  metronomeOn,
  metronomeBeat,
  onToggleMetronome,
  countInBeat,
  onStartCountIn,
  padPlaying,
  padCustomKey,
  effectivePadRoot,
  defaultSongRoot,
  padTexture,
  padVolume,
  onTogglePad,
  onSelectPadKey,
  onResetPadKey,
  onChangePadTexture,
  onChangePadVolume,
  uniqueChords,
  hasOfficialLyrics,
  isFetchingDetails,
  onClose,
}) => {
  const {
    t,
    player,
    favoriteSongIds,
    toggleFavorite,
    playSong,
    togglePlayPause,
    seekTo,
    nextTrack,
    prevTrack,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    navigate,
    showToast,
  } = useStudio();

  const [showControls, setShowControls] = useState(false);
  const [showChordsStrip, setShowChordsStrip] = useState(false);
  const [lyricsOnly, setLyricsOnly] = useState(true);
  const [showMelodyNotes, setShowMelodyNotes] = useState(false);
  const [splitColumns, setSplitColumns] = useState(false);
  const onToggleLyricsOnly = () => setLyricsOnly((v) => !v);
  const onToggleMelodyNotes = () => setShowMelodyNotes((v) => !v);
  const onToggleSplitColumns = () => setSplitColumns((v) => !v);
  const [stageScale, setStageScale] = useState<StageTextScale>('lg');
  const [focusedLineKey, setFocusedLineKey] = useState<string | null>(null);
  const [openMenu, setOpenMenu] = useState<'key' | 'capo' | 'pad' | 'sync' | null>(null);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement)
  );

  const stageRootRef = useRef<HTMLDivElement | null>(null);
  const stageScrollRef = useRef<HTMLDivElement | null>(null);
  const keyMenuRef = useRef<HTMLDivElement | null>(null);
  const capoMenuRef = useRef<HTMLDivElement | null>(null);
  const padMenuRef = useRef<HTMLDivElement | null>(null);
  const syncMenuRef = useRef<HTMLDivElement | null>(null);
  const lineElementRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const prevPlayerSongIdRef = useRef<string | null>(player.currentSongId);

  useEffect(() => {
    setFocusedLineKey(null);
    setOpenMenu(null);
    lineElementRefs.current = {};
    stageScrollRef.current?.scrollTo({ top: 0 });
  }, [song.id]);

  useEffect(() => {
    const prevId = prevPlayerSongIdRef.current;
    prevPlayerSongIdRef.current = player.currentSongId;
    if (player.currentSongId && player.currentSongId !== prevId && player.currentSongId !== song.id) {
      navigate({ page: 'song', songId: player.currentSongId, instrument });
    }
  }, [player.currentSongId, song.id, instrument, navigate]);

  const isFav = favoriteSongIds.includes(song.id);
  const isCurrentPlayerSong = player.currentSongId === song.id;
  const isPlayingCurrent = isCurrentPlayerSong && player.isPlaying;
  const isPreviewRestricted = isCurrentPlayerSong && player.playbackMode === 'preview';
  const isAudioSyncDriving = Boolean(
    voiceSyncActive ||
      (audioSync && isCurrentPlayerSong && !isPreviewRestricted && (player.isPlaying || liveAudioTimeSec > 0))
  );
  const activeSyncedLineKey =
    isAudioSyncDriving && activeSyncedLineIndex >= 0
      ? syncTimeline.lines[activeSyncedLineIndex]?.key ?? null
      : null;

  const displayTimeSec = isCurrentPlayerSong ? player.currentTimeSec : 0;
  const displayDurationSec = isCurrentPlayerSong ? player.durationSec || song.durationSec : song.durationSec;
  const progressPct =
    displayDurationSec > 0 ? Math.min(100, Math.round((displayTimeSec / displayDurationSec) * 100)) : 0;

  // Lock page background scroll while full-page presentation is active
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  // Track browser fullscreen changes & exit fullscreen on unmount if still active
  useEffect(() => {
    const handleFsChange = () => {
      setIsBrowserFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  // Close popovers on outside click, and close popovers -> presentation on Escape
  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!openMenu) return;
      const target = event.target as Node | null;
      if (!target) return;
      if (
        keyMenuRef.current?.contains(target) ||
        capoMenuRef.current?.contains(target) ||
        padMenuRef.current?.contains(target) ||
        syncMenuRef.current?.contains(target)
      ) {
        return;
      }
      setOpenMenu(null);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (openMenu) {
          setOpenMenu(null);
          return;
        }
        onClose();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu, onClose]);

  // Smooth manual auto-scroll (only when audio-sync is not actively driving scroll)
  useEffect(() => {
    if (!autoScroll || (isAudioSyncDriving && player.isPlaying)) return;
    const interval = window.setInterval(() => {
      const container = stageScrollRef.current;
      if (!container) return;
      container.scrollBy({ top: Math.round(scrollSpeed * 1.6), behavior: 'auto' });
    }, 50);
    return () => window.clearInterval(interval);
  }, [autoScroll, scrollSpeed, isAudioSyncDriving, player.isPlaying]);

  // Audio-synced smooth scroll: stays at top during intro, holds position during mid-song pauses
  useEffect(() => {
    if (!isAudioSyncDriving) return;
    if (!voiceSyncActive && !player.isPlaying) return;
    const container = stageScrollRef.current;
    if (!container) return;
    if (activeSyncedLineIndex === -1) {
      if (introWaitSec > 0 && !isInPause) {
        container.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    if (!activeSyncedLineKey) return;
    const el = lineElementRefs.current[activeSyncedLineKey];
    if (!el) return;
    const cRect = container.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const targetTop = Math.max(
      0,
      container.scrollTop + (elRect.top - cRect.top) - container.clientHeight * 0.34
    );
    container.scrollTo({ top: targetTop, behavior: 'smooth' });
  }, [isAudioSyncDriving, voiceSyncActive, player.isPlaying, activeSyncedLineIndex, activeSyncedLineKey, introWaitSec, isInPause]);

  const handleToggleBrowserFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        const targetEl = stageRootRef.current || document.documentElement;
        if (targetEl.requestFullscreen) {
          await targetEl.requestFullscreen();
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      showToast('Tela cheia do navegador indisponível neste modo de janela.');
    }
  };

  const handlePlayCurrentStage = () => {
    if (isCurrentPlayerSong) {
      togglePlayPause();
    } else {
      playSong(song.id, { instrument, transpose: soundingSemitones });
    }
  };

  const lyricTypographyClass =
    stageScale === 'xl'
      ? 'font-display font-bold text-2xl sm:text-4xl lg:text-5xl leading-tight tracking-tight'
      : stageScale === 'lg'
      ? 'font-display font-bold text-xl sm:text-3xl lg:text-[2.25rem] leading-snug tracking-tight'
      : 'font-display font-semibold text-lg sm:text-2xl leading-relaxed';

  const chordTypographyClass =
    stageScale === 'xl'
      ? 'text-base sm:text-lg'
      : stageScale === 'lg'
      ? 'text-sm sm:text-base'
      : 'text-xs sm:text-sm';

  const ambientColor = song.coverAccent || '#7C3AED';

  return (
    <div
      ref={stageRootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Modo apresentação — ${song.title}`}
      className="no-print dark fixed inset-0 z-50 flex flex-col bg-[#161519] text-white"
      style={{
        backgroundImage: `radial-gradient(ellipse 80% 45% at 50% 0%, ${ambientColor}24, transparent 70%)`,
      }}
    >
      {/* Top Stage Header */}
      <header className="shrink-0 border-b border-white/10 bg-[#161519]/85 backdrop-blur-md px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <SafeArtwork
            src={song.coverImage}
            alt={song.title}
            accentColor={song.coverAccent}
            className="w-9 h-9 rounded-lg shrink-0"
          />
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-display font-bold text-white truncate">
              {song.title}
              <span className="font-normal text-zinc-400"> · {song.artistName}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400 truncate">
              <span>
                Tom: <strong className="font-mono-chord text-violet-300">{displayedKey}</strong>
              </span>
              {activeCapo > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-chord text-amber-300">
                    Capo {activeCapo}ª ({displayedShapeKey})
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono-chord tabular-nums">{song.bpm} BPM</span>
              <span className="hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden sm:inline">{t.instruments[instrument]}</span>
              {isCurrentPlayerSong && player.queueSongIds.length > 1 && (
                <>
                  <span className="hidden md:inline" aria-hidden="true">
                    ·
                  </span>
                  <span className="hidden md:inline text-emerald-300 font-medium tabular-nums">
                    {player.queueLabel || 'Playlist'} ({player.queueIndex + 1}/{player.queueSongIds.length})
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowControls((v) => !v)}
            aria-expanded={showControls}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              showControls
                ? 'bg-white/12 border-white/25 text-white'
                : 'border-white/10 text-zinc-300 hover:bg-white/10 hover:text-white'
            }`}
            title="Mostrar ou ocultar barra de controles musicais"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Controles</span>
          </button>

          <button
            type="button"
            onClick={onToggleLyricsOnly}
            aria-pressed={!lyricsOnly}
            className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              !lyricsOnly
                ? 'bg-violet-600/25 border-violet-400/50 text-violet-200'
                : 'border-white/10 text-zinc-300 hover:bg-white/10'
            }`}
            title={lyricsOnly ? 'Exibir cifras sobre a letra' : 'Exibir somente a letra em foco'}
          >
            {lyricsOnly ? <Mic className="w-3.5 h-3.5 text-emerald-400" /> : <FileText className="w-3.5 h-3.5" />}
            <span>{lyricsOnly ? 'Só Letra' : 'Letra + Cifras'}</span>
          </button>

          {melodyStaffData && (
            <button
              type="button"
              onClick={onToggleMelodyNotes}
              aria-pressed={showMelodyNotes}
              className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                showMelodyNotes
                  ? 'bg-violet-600/25 border-violet-400/50 text-violet-200'
                  : 'border-white/10 text-zinc-300 hover:bg-white/10'
              }`}
              title="Exibir ou ocultar notas e partitura melódica"
            >
              <Music className="w-3.5 h-3.5" />
              <span>Notas</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleAudioSync}
            aria-pressed={audioSync}
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              audioSync
                ? isAudioSyncDriving && player.isPlaying
                  ? 'bg-emerald-600/25 border-emerald-400/50 text-emerald-200'
                  : 'bg-violet-600/25 border-violet-400/50 text-violet-200'
                : 'border-white/10 text-zinc-300 hover:bg-white/10'
            }`}
            title={
              syncTimeline.isExactSynced
                ? 'Sincronia exata com o áudio (inicia na hora da voz)'
                : 'Sincronia estimada com o áudio'
            }
          >
            <Radio className="w-3.5 h-3.5" />
            <span>
              {isAudioSyncDriving && player.isPlaying && introWaitSec > 0
                ? `Intro · ${introWaitSec}s`
                : isInPause && pauseRemainingSec > 0
                ? `Pausa · ${pauseRemainingSec}s`
                : audioSync
                ? 'Sinc. Áudio'
                : 'Sincronizar'}
            </span>
          </button>

          {onToggleVoiceSync && (
            <button
              type="button"
              onClick={onToggleVoiceSync}
              aria-pressed={voiceSyncActive}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                voiceSyncActive
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'border-white/10 text-zinc-300 hover:bg-white/10'
              }`}
              title="Usar o microfone para comparar o canto com a letra e manter a sincronia após pausas"
            >
              {voiceSyncActive ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{voiceSyncActive ? 'Ouvindo' : 'Ouvir canto'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onTogglePad}
            aria-pressed={padPlaying}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              padPlaying
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : 'border-white/10 text-zinc-300 hover:bg-white/10'
            }`}
            title="Ativar ou parar PAD contínuo no teclado"
          >
            <Waves className="w-3.5 h-3.5" />
            <span>{padPlaying ? `PAD ${effectivePadRoot}` : 'PADs'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleAutoScroll}
            aria-pressed={autoScroll}
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              autoScroll
                ? 'bg-violet-600 border-violet-500 text-white'
                : 'border-white/10 text-zinc-300 hover:bg-white/10'
            }`}
            title="Ligar ou pausar rolagem manual contínua"
          >
            {autoScroll ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>Rolagem {scrollSpeed}x</span>
          </button>

          <button
            type="button"
            onClick={handleToggleBrowserFullscreen}
            className="p-2 rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title={isBrowserFullscreen ? 'Sair da tela cheia' : 'Tela cheia do navegador'}
            aria-label={isBrowserFullscreen ? 'Sair da tela cheia' : 'Tela cheia do navegador'}
          >
            {isBrowserFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            title="Fechar modo apresentação (Esc)"
          >
            <X className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </div>
      </header>

      {/* Collapsible Full Stage Controls Bar */}
      {showControls && (
        <div className="shrink-0 relative z-30 border-b border-white/10 bg-[#1B1922]/92 backdrop-blur-md px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Instrument Picker */}
            <select
              value={instrument}
              onChange={(e) => onSelectInstrument(e.target.value as InstrumentType)}
              aria-label="Selecionar instrumento"
              className="h-8 rounded-lg border border-white/15 bg-[#24212D] px-2.5 text-xs font-semibold text-zinc-100 focus:outline-none focus:border-violet-400 cursor-pointer"
            >
              {INSTRUMENTS.map((inst) => (
                <option key={inst} value={inst}>
                  {t.instruments[inst]}
                </option>
              ))}
            </select>

            {/* Key Selector Popover */}
            <div ref={keyMenuRef} className="relative flex items-center rounded-lg border border-white/15 bg-[#24212D]">
              <button
                type="button"
                onClick={() => onChangeTranspose((v) => v - 1)}
                className="h-8 px-2 text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/10 rounded-l-lg transition-colors cursor-pointer"
                title="Baixar meio tom"
              >
                -½
              </button>
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'key' ? null : 'key'))}
                className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-semibold border-x border-white/10 text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="text-zinc-400">Tom:</span>
                <span className="font-mono-chord text-violet-300 font-bold">{displayedKey}</span>
                <ChevronDown className="w-3 h-3 text-zinc-400" />
              </button>
              <button
                type="button"
                onClick={() => onChangeTranspose((v) => v + 1)}
                className="h-8 px-2 text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/10 rounded-r-lg transition-colors cursor-pointer"
                title="Subir meio tom"
              >
                +½
              </button>

              {openMenu === 'key' && (
                <div
                  role="dialog"
                  aria-label="Selecionar tom da música"
                  className="absolute left-0 top-full mt-2 z-50 w-[min(320px,calc(100vw-2rem))] rounded-2xl border border-white/15 bg-[#1D1A27] p-3.5 shadow-2xl space-y-3"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-200">
                      Tom: <strong className="font-mono-chord text-violet-300">{displayedKey}</strong>
                    </span>
                    {transpose !== 0 && (
                      <span className="text-zinc-400 font-mono-chord">Original: {song.originalKey}</span>
                    )}
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                    {CHROMATIC_KEY_OPTIONS.map((opt) => {
                      const label = songIsMinor ? opt.minor : opt.major;
                      const isActive = activeKeySemitone === opt.semitone;
                      return (
                        <button
                          key={opt.major}
                          type="button"
                          onClick={() => onChangeTranspose(getShortestTransposeDelta(song.originalKey, opt.semitone))}
                          className={`min-h-[36px] rounded-lg font-mono-chord text-xs font-bold transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-violet-600 text-white'
                              : 'bg-white/8 text-zinc-200 hover:bg-violet-500/25'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    disabled={transpose === 0}
                    onClick={() => onChangeTranspose(0)}
                    className={`w-full h-9 rounded-lg border inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors ${
                      transpose === 0
                        ? 'border-white/10 text-zinc-500 cursor-not-allowed'
                        : 'border-white/20 text-zinc-100 hover:border-violet-400 cursor-pointer'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restaurar tom original</span>
                  </button>
                </div>
              )}
            </div>

            {/* Capo Selector Popover */}
            {!lyricsOnly && isFrettedInstrument && (
              <div ref={capoMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu((m) => (m === 'capo' ? null : 'capo'))}
                  className={`h-8 px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeCapo > 0
                      ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                      : 'border-white/15 bg-[#24212D] text-zinc-200 hover:border-violet-400'
                  }`}
                >
                  <span className="text-zinc-400">Capo:</span>
                  <span className="font-mono-chord">{activeCapo === 0 ? 'Sem capo' : `${activeCapo}ª`}</span>
                  <ChevronDown className="w-3 h-3 text-zinc-400" />
                </button>

                {openMenu === 'capo' && (
                  <div
                    role="listbox"
                    aria-label="Selecionar casa do capotraste"
                    className="absolute left-0 top-full mt-2 z-50 w-60 rounded-2xl border border-white/15 bg-[#1D1A27] shadow-2xl overflow-hidden"
                  >
                    <div className="max-h-64 overflow-y-auto divide-y divide-white/8">
                      {Array.from({ length: 13 }, (_, fret) => {
                        const isSelected = capo === fret;
                        const isSuggested =
                          capoSuggestion &&
                          capoSuggestion.fret === fret &&
                          capoSuggestion.barreAfter < capoSuggestion.barreBefore;
                        return (
                          <button
                            key={fret}
                            type="button"
                            onClick={() => {
                              onChangeCapo(fret);
                              setOpenMenu(null);
                            }}
                            className={`w-full px-3.5 py-2.5 flex items-center justify-between text-xs text-left cursor-pointer ${
                              isSelected ? 'bg-violet-600/25 text-white font-semibold' : 'text-zinc-300 hover:bg-white/8'
                            }`}
                          >
                            <span>
                              {fret === 0 ? 'Sem capotraste' : `${fret}ª casa`}
                              {isSuggested && (
                                <span className="ml-1.5 text-violet-300">· Sugerido ({capoSuggestion.shapeKey})</span>
                              )}
                            </span>
                            {isSelected && <span className="w-2 h-2 rounded-full bg-violet-400" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Optional Lyrics / Chords / Notes / Simplify / Diagrams Toggles */}
            <button
              type="button"
              onClick={onToggleLyricsOnly}
              className={`h-8 px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                !lyricsOnly
                  ? 'border-violet-400/50 bg-violet-600/25 text-violet-200'
                  : 'border-white/15 bg-[#24212D] text-zinc-300 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{lyricsOnly ? 'Exibir Cifras' : 'Ocultar Cifras'}</span>
            </button>

            {melodyStaffData && (
              <button
                type="button"
                onClick={onToggleMelodyNotes}
                className={`h-8 px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  showMelodyNotes
                    ? 'border-violet-400/50 bg-violet-600/25 text-violet-200'
                    : 'border-white/15 bg-[#24212D] text-zinc-300 hover:text-white'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
                <span>{showMelodyNotes ? 'Ocultar Notas' : 'Exibir Notas'}</span>
              </button>
            )}

            {!lyricsOnly && uniqueChords.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={onToggleSimplified}
                  className={`h-8 px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    simplified
                      ? 'border-emerald-400/50 bg-emerald-600/25 text-emerald-200'
                      : 'border-white/15 bg-[#24212D] text-zinc-300 hover:text-white'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{simplified ? 'Simplificada' : 'Simplificar'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowChordsStrip((v) => !v)}
                  className={`h-8 px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    showChordsStrip
                      ? 'border-violet-400/50 bg-violet-600/25 text-violet-200'
                      : 'border-white/15 bg-[#24212D] text-zinc-300 hover:text-white'
                  }`}
                >
                  <span>Diagramas</span>
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* PAD Config Popover */}
            <div ref={padMenuRef} className="relative flex items-center rounded-lg border border-white/15 bg-[#24212D]">
              <button
                type="button"
                onClick={onTogglePad}
                className={`h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-semibold rounded-l-lg transition-colors cursor-pointer whitespace-nowrap ${
                  padPlaying ? 'bg-emerald-600 text-white' : 'text-zinc-200 hover:bg-white/10'
                }`}
              >
                <Waves className="w-3.5 h-3.5" />
                <span>{padPlaying ? `PAD (${effectivePadRoot})` : `Ligar PAD (${effectivePadRoot})`}</span>
              </button>
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'pad' ? null : 'pad'))}
                className="h-8 px-2 border-l border-white/10 text-zinc-300 hover:text-white hover:bg-white/10 rounded-r-lg transition-colors cursor-pointer"
                aria-label="Configurar PAD no modo apresentação"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {openMenu === 'pad' && (
                <div
                  role="dialog"
                  aria-label="Configurações do Infinite PAD"
                  className="absolute right-0 top-full mt-2 z-50 w-[min(340px,calc(100vw-2rem))] rounded-2xl border border-white/15 bg-[#1D1A27] p-4 shadow-2xl space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-white">
                      PAD Contínuo em{' '}
                      <span className="font-mono-chord text-emerald-400">{effectivePadRoot}</span>
                    </div>
                    {padCustomKey !== null && (
                      <button
                        type="button"
                        onClick={onResetPadKey}
                        className="text-xs text-violet-300 hover:underline cursor-pointer"
                      >
                        Usar tom ({defaultSongRoot})
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-6 gap-1.5">
                    {CHROMATIC_KEY_OPTIONS.map((opt) => {
                      const isActive = noteToSemitone(effectivePadRoot) === opt.semitone;
                      const isSongKey = noteToSemitone(defaultSongRoot) === opt.semitone;
                      return (
                        <button
                          key={opt.major}
                          type="button"
                          onClick={() => onSelectPadKey(opt.major)}
                          className={`min-h-[34px] rounded-lg font-mono-chord text-xs font-bold transition-colors cursor-pointer ${
                            isActive
                              ? padPlaying
                                ? 'bg-emerald-600 text-white'
                                : 'bg-violet-600 text-white'
                              : isSongKey
                              ? 'bg-violet-500/20 text-violet-200 border border-violet-400/40'
                              : 'bg-white/8 text-zinc-200 hover:bg-white/15'
                          }`}
                        >
                          {opt.major}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-1 p-1 rounded-lg bg-black/30 border border-white/10">
                      {(
                        [
                          { id: 'warm', label: 'Suave' },
                          { id: 'worship', label: 'Worship' },
                          { id: 'deep', label: 'Grave' },
                        ] as Array<{ id: PadTexture; label: string }>
                      ).map((tex) => (
                        <button
                          key={tex.id}
                          type="button"
                          onClick={() => onChangePadTexture(tex.id)}
                          className={`px-2 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                            padTexture === tex.id
                              ? 'bg-violet-600 text-white'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {tex.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Volume2 className="w-3.5 h-3.5 text-zinc-400" />
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={Math.round(padVolume * 100)}
                        onChange={(e) => onChangePadVolume(Number(e.target.value) / 100)}
                        aria-label="Volume do PAD"
                        className="w-20 accent-emerald-500 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Audio Sync & Offset Popover */}
            <div ref={syncMenuRef} className="relative flex items-center rounded-lg border border-white/15 bg-[#24212D]">
              <button
                type="button"
                onClick={onToggleAudioSync}
                className={`h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-semibold rounded-l-lg transition-colors cursor-pointer whitespace-nowrap ${
                  audioSync
                    ? isAudioSyncDriving && player.isPlaying
                      ? 'bg-emerald-600 text-white'
                      : 'bg-violet-600 text-white'
                    : 'text-zinc-200 hover:bg-white/10'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                <span>
                  {isAudioSyncDriving && player.isPlaying && introWaitSec > 0
                    ? `Intro ${introWaitSec}s`
                    : syncTimeline.isExactSynced
                    ? 'Sinc. Exata'
                    : 'Sinc. Áudio'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'sync' ? null : 'sync'))}
                className="h-8 px-2 border-l border-white/10 text-zinc-300 hover:text-white hover:bg-white/10 rounded-r-lg transition-colors cursor-pointer"
                aria-label="Ajustar tempo da sincronia com áudio"
                title="Ajustar atraso ou avanço da letra em relação ao vídeo/áudio"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {openMenu === 'sync' && (
                <div
                  role="dialog"
                  aria-label="Ajuste de sincronia da letra"
                  className="absolute right-0 top-full mt-2 z-50 w-72 rounded-2xl border border-white/15 bg-[#1D1A27] p-4 shadow-2xl space-y-3"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-white">
                      {syncTimeline.isExactSynced
                        ? 'Sincronia exata ativa (timestamps LRCLIB)'
                        : 'Sincronia automática estimada pela duração'}
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      {isPreviewRestricted
                        ? 'Na prévia de 30s, faça login para sincronizar do início ou use a Rolagem manual.'
                        : 'Se o vídeo do YouTube começar antes ou depois da faixa original, ajuste o tempo abaixo.'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeSyncOffset((v) => Math.round((v - 0.5) * 10) / 10)}
                      className="flex-1 h-8 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-mono-chord font-semibold text-zinc-100 cursor-pointer"
                    >
                      -0.5s
                    </button>
                    <div className="px-2 text-xs font-mono-chord tabular-nums text-violet-300 font-bold">
                      {syncOffsetSec > 0 ? `+${syncOffsetSec.toFixed(1)}s` : `${syncOffsetSec.toFixed(1)}s`}
                    </div>
                    <button
                      type="button"
                      onClick={() => onChangeSyncOffset((v) => Math.round((v + 0.5) * 10) / 10)}
                      className="flex-1 h-8 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-mono-chord font-semibold text-zinc-100 cursor-pointer"
                    >
                      +0.5s
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {isCurrentPlayerSong && !isPreviewRestricted && (
                      <button
                        type="button"
                        onClick={() => {
                          const aligned = Math.round((syncTimeline.firstVocalTimeSec - liveAudioTimeSec) * 100) / 100;
                          onChangeSyncOffset(aligned);
                          if (!audioSync) onToggleAudioSync();
                        }}
                        className="flex-1 h-8 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        Iniciar letra aqui
                      </button>
                    )}
                    {syncOffsetSec !== 0 && (
                      <button
                        type="button"
                        onClick={() => onChangeSyncOffset(0)}
                        className="h-8 px-3 rounded-lg border border-white/15 text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
                      >
                        Zerar
                      </button>
                    )}
                  </div>

                  {onToggleVoiceSync && (
                    <div className="pt-2 border-t border-white/10 space-y-2">
                      <button
                        type="button"
                        onClick={onToggleVoiceSync}
                        aria-pressed={voiceSyncActive}
                        className={`w-full h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                          voiceSyncActive
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-white/8 hover:bg-white/15 text-zinc-100'
                        }`}
                      >
                        {voiceSyncActive ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                        <span>
                          {voiceSyncActive ? 'Desativar ouvinte de canto' : 'Ouvir canto pelo microfone'}
                        </span>
                      </button>
                      {onChangeVoiceLang && (
                        <div className="flex items-center justify-between text-[11px] text-zinc-400">
                          <span>Idioma da voz</span>
                          <select
                            value={voiceLang}
                            onChange={(e) => onChangeVoiceLang(e.target.value as 'pt-BR' | 'en-US' | 'es-ES')}
                            className="rounded-md bg-[#24212D] border border-white/15 px-2 py-1 text-[11px] font-semibold text-zinc-100"
                          >
                            <option value="pt-BR">Português (BR)</option>
                            <option value="en-US">English</option>
                            <option value="es-ES">Español</option>
                          </select>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Manual Auto-Scroll Speed Control */}
            <div className="h-8 px-2.5 rounded-lg border border-white/15 bg-[#24212D] inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleAutoScroll}
                className={`inline-flex items-center gap-1 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  autoScroll ? 'text-violet-300' : 'text-zinc-200 hover:text-white'
                }`}
              >
                {autoScroll ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>Rolagem</span>
              </button>
              <select
                value={scrollSpeed}
                onChange={(e) => onChangeScrollSpeed(Number(e.target.value) as 0.5 | 1 | 1.5 | 2)}
                aria-label="Velocidade da rolagem automática"
                className="bg-transparent text-xs font-mono-chord text-zinc-200 focus:outline-none cursor-pointer"
              >
                <option value={0.5} className="bg-[#1D1A27]">
                  0.5x
                </option>
                <option value={1} className="bg-[#1D1A27]">
                  1.0x
                </option>
                <option value={1.5} className="bg-[#1D1A27]">
                  1.5x
                </option>
                <option value={2} className="bg-[#1D1A27]">
                  2.0x
                </option>
              </select>
            </div>

            {/* Metronome & Count-In */}
            <button
              type="button"
              onClick={onToggleMetronome}
              className={`h-8 px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                metronomeOn
                  ? 'border-violet-400 bg-violet-600 text-white'
                  : 'border-white/15 bg-[#24212D] text-zinc-300 hover:text-white'
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              <span className="font-mono-chord tabular-nums">
                {metronomeOn ? `${song.bpm} (${metronomeBeat}/4)` : `${song.bpm} BPM`}
              </span>
            </button>

            <button
              type="button"
              onClick={onStartCountIn}
              className={`h-8 px-2.5 rounded-lg border inline-flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                countInBeat !== null
                  ? 'border-emerald-400 bg-emerald-600 text-white'
                  : 'border-white/15 bg-[#24212D] text-zinc-300 hover:text-white'
              }`}
              title="Contagem regressiva 1-2-3-4 antes de tocar"
            >
              <span>{countInBeat !== null ? `${countInBeat}...` : '1-2-3-4'}</span>
            </button>

            {/* Font Size & Columns */}
            <div className="h-8 p-0.5 rounded-lg border border-white/15 bg-[#24212D] inline-flex items-center">
              {(['md', 'lg', 'xl'] as StageTextScale[]).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setStageScale(size)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold uppercase transition-colors cursor-pointer ${
                    stageScale === size ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                  title={`Tamanho da letra: ${size === 'md' ? 'Médio' : size === 'lg' ? 'Grande' : 'Palco'}`}
                >
                  {size === 'md' ? 'M' : size === 'lg' ? 'G' : 'Palco'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleSplitColumns}
              className={`h-8 px-2.5 rounded-lg border inline-flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                splitColumns
                  ? 'border-violet-400 bg-violet-600 text-white'
                  : 'border-white/15 bg-[#24212D] text-zinc-300 hover:text-white'
              }`}
              title="Dividir em 2 colunas"
            >
              <Columns className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">2 Colunas</span>
            </button>
          </div>
        </div>
      )}

      {/* Center Stage: Lyrics in Focus (+ Optional Notes/Staff & Diagrams) */}
      <div
        ref={stageScrollRef}
        className="flex-1 overflow-y-auto px-5 sm:px-12 lg:px-20 pt-8 sm:pt-12 pb-28 scroll-smooth"
      >
        <div className={`${splitColumns ? 'max-w-6xl' : 'max-w-4xl'} mx-auto space-y-10`}>
          {/* Optional Chord Diagrams Strip */}
          {showChordsStrip && !lyricsOnly && hasOfficialLyrics && uniqueChords.length > 0 && (
            <section className="rounded-2xl border border-white/10 bg-[#1D1B24]/85 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                  Acordes ({t.instruments[instrument]})
                  {activeCapo > 0 && ` · Capo ${activeCapo}ª casa (formas em ${displayedShapeKey})`}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowChordsStrip(false)}
                  className="text-xs text-zinc-400 hover:text-white cursor-pointer"
                >
                  Ocultar
                </button>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {uniqueChords.map((chord) => (
                  <ChordDiagram key={chord} chord={chord} instrument={instrument} capo={activeCapo} />
                ))}
              </div>
            </section>
          )}

          {/* Optional Melody Notes & Sheet Music */}
          {showMelodyNotes && melodyStaffData && (
            <section>
              <StaffRenderer
                title={melodyStaffData.title}
                notes={melodyStaffData.notes}
                bpm={song.bpm}
                transposeSteps={soundingSemitones}
                playLabel={t.song.playMelody}
                stopLabel={t.song.stopMelody}
                notesSubtitle={t.song.melodyNotesTitle}
                playbackRate={staffRate}
                onPlaybackRateChange={onChangeStaffRate}
                isPro
              />
            </section>
          )}

          {/* Intro Countdown or Preview Notice */}
          {hasOfficialLyrics && isAudioSyncDriving && player.isPlaying && activeSyncedLineIndex === -1 && introWaitSec > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-xs sm:text-sm text-zinc-200">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Introdução instrumental · Letra inicia em{' '}
                  <strong className="font-mono-chord tabular-nums text-white">{introWaitSec}s</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const aligned = Math.round((syncTimeline.firstVocalTimeSec - liveAudioTimeSec) * 100) / 100;
                  onChangeSyncOffset(aligned);
                }}
                className="text-xs font-semibold text-violet-300 hover:text-white underline cursor-pointer"
              >
                Iniciar rolagem agora
              </button>
            </div>
          )}

          {hasOfficialLyrics && isInPause && pauseRemainingSec > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/12 px-4 py-2.5 text-xs sm:text-sm text-violet-100">
              <Radio className="w-4 h-4 text-violet-300 shrink-0" />
              <span>
                Pausa instrumental · próxima linha em{' '}
                <strong className="font-mono-chord tabular-nums text-white">{pauseRemainingSec}s</strong>
              </span>
            </div>
          )}

          {hasOfficialLyrics && voiceSyncActive && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-400/30 bg-emerald-500/12 px-4 py-2 text-xs text-emerald-100">
              <div className="flex items-center gap-2 min-w-0">
                <Mic className="w-4 h-4 text-emerald-300 shrink-0" />
                <span className="truncate">
                  {voiceSnippet
                    ? `Ouvindo: “${voiceSnippet}”`
                    : 'Microfone ativo — aguardando canto para alinhar a letra'}
                </span>
              </div>
              {onToggleVoiceSync && (
                <button
                  type="button"
                  onClick={onToggleVoiceSync}
                  className="text-xs font-semibold text-emerald-200 hover:text-white underline shrink-0 cursor-pointer"
                >
                  Parar
                </button>
              )}
            </div>
          )}

          {hasOfficialLyrics && isPreviewRestricted && audioSync && !autoScroll && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/4 px-4 py-2 text-xs text-zinc-300">
              <span>
                Na prévia de 30s, faça login para sincronia completa desde 0:00 ou ative a Rolagem manual.
              </span>
              <button
                type="button"
                onClick={onToggleAutoScroll}
                className="font-semibold text-violet-300 hover:text-white underline cursor-pointer"
              >
                Ativar Rolagem
              </button>
            </div>
          )}

          {/* Lyrics Stage */}
          {isFetchingDetails && !hasOfficialLyrics ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3 text-zinc-300">
              <Loader2 className="w-8 h-8 animate-spin text-violet-400" />
              <span className="text-base font-medium">Carregando letra completa...</span>
            </div>
          ) : !hasOfficialLyrics ? (
            <div className="py-16 text-center max-w-lg mx-auto space-y-5">
              <SafeArtwork
                src={song.coverImage}
                alt={song.title}
                accentColor={song.coverAccent}
                className="w-40 h-40 mx-auto rounded-2xl shadow-2xl"
              />
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-white">
                {song.title}
              </h2>
              <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
                Letra oficial ainda não disponível para esta faixa. Você pode acompanhar usando o player abaixo e o PAD contínuo em{' '}
                <strong className="font-mono-chord text-violet-300">{effectivePadRoot}</strong>.
              </p>
            </div>
          ) : (
            <div
              className={
                splitColumns
                  ? 'grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10'
                  : 'space-y-10'
              }
            >
              {song.sections.map((section) => (
                <div key={section.id} className="space-y-4 break-inside-avoid">
                  <div className="text-xs sm:text-sm font-bold uppercase tracking-widest text-violet-300/90">
                    {section.label}
                  </div>
                  <div className={!lyricsOnly ? 'space-y-4' : 'space-y-3'}>
                    {section.lines.map((line, lIdx) => {
                      const lineKey = `${section.id}-${lIdx}`;
                      const timelineIdx = syncTimeline.lines.findIndex((item) => item.key === lineKey);
                      const timedEntry = timelineIdx >= 0 ? syncTimeline.lines[timelineIdx] : undefined;
                      const isActiveSynced = isAudioSyncDriving && lineKey === activeSyncedLineKey;
                      const isPastSynced =
                        isAudioSyncDriving &&
                        activeSyncedLineIndex >= 0 &&
                        timelineIdx >= 0 &&
                        timelineIdx < activeSyncedLineIndex;
                      const isLineFocused = focusedLineKey === lineKey;
                      const transposedLine =
                        !lyricsOnly && line.chords
                          ? transposeChordLine(line.chords, chordShapeSemitones, shapePreferFlats)
                          : '';
                      const chordLine =
                        transposedLine && simplified
                          ? simplifyChordLine(transposedLine)
                          : transposedLine;

                      return (
                        <div
                          key={lineKey}
                          ref={(el) => {
                            lineElementRefs.current[lineKey] = el;
                          }}
                          onClick={() => {
                            if (isCurrentPlayerSong && !isPreviewRestricted && timedEntry) {
                              seekTo(Math.max(0, Math.floor(timedEntry.resolvedTimeSec - syncOffsetSec)));
                            } else {
                              setFocusedLineKey((curr) => (curr === lineKey ? null : lineKey));
                            }
                          }}
                          className={`rounded-xl px-3 -mx-3 py-1 transition-colors cursor-pointer ${
                            isActiveSynced
                              ? 'bg-white/10 text-white'
                              : isPastSynced
                              ? 'text-white/45 hover:text-white/90'
                              : isLineFocused
                              ? 'bg-white/6 text-white'
                              : focusedLineKey
                              ? 'text-white/65 hover:text-white/95'
                              : 'text-white/88 hover:text-white'
                          }`}
                        >
                          {chordLine && (
                            <div className="mb-1">
                              <StageChordLine
                                line={chordLine}
                                instrument={instrument}
                                capo={activeCapo}
                                sizeClass={chordTypographyClass}
                              />
                            </div>
                          )}
                          <p className={lyricTypographyClass}>{line.lyrics}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Stage Player Bar (Spotify-inspired Presentation Bar) */}
      <footer className="shrink-0 border-t border-white/10 bg-black/85 backdrop-blur-xl px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-3 sm:gap-5">
        {/* Track Info & Favorite */}
        <div className="flex items-center gap-3 min-w-0 flex-1 sm:flex-none sm:w-64 lg:w-72">
          <SafeArtwork
            src={song.coverImage}
            alt={song.title}
            accentColor={song.coverAccent}
            className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-display font-semibold text-white truncate">
              {song.title}
            </div>
            <div className="text-xs text-zinc-400 truncate">
              {song.artistName} · <span className="font-mono-chord text-violet-300">{displayedKey}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleFavorite(song.id)}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
              isFav ? 'text-rose-400' : 'text-zinc-400 hover:text-white'
            }`}
            title={t.common.favorite}
            aria-label={t.common.favorite}
          >
            <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
          </button>
        </div>

        {/* Center Transport & Scrub Bar */}
        <div className="flex-1 min-w-0 max-w-2xl flex flex-col items-center gap-1">
          <div className="flex items-center gap-3 sm:gap-5">
            <button
              type="button"
              onClick={toggleShuffle}
              className={`hidden sm:inline-flex p-1.5 rounded-lg transition-colors cursor-pointer ${
                player.shuffle ? 'text-emerald-400' : 'text-zinc-400 hover:text-white'
              }`}
              title={t.player.shuffle}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={prevTrack}
              disabled={!player.currentSongId}
              className="p-1.5 rounded-lg text-zinc-300 hover:text-white disabled:opacity-35 cursor-pointer"
              title={t.player.previous}
            >
              <SkipBack className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            <button
              type="button"
              onClick={handlePlayCurrentStage}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white text-black hover:scale-105 flex items-center justify-center transition-transform cursor-pointer shadow-lg"
              title={isPlayingCurrent ? t.player.pause : t.player.play}
            >
              {isPlayingCurrent ? (
                <Pause className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
              ) : (
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={nextTrack}
              disabled={!player.currentSongId}
              className="p-1.5 rounded-lg text-zinc-300 hover:text-white disabled:opacity-35 cursor-pointer"
              title={t.player.next}
            >
              <SkipForward className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              className={`hidden sm:inline-flex p-1.5 rounded-lg transition-colors cursor-pointer ${
                player.repeat !== 'off' ? 'text-emerald-400' : 'text-zinc-400 hover:text-white'
              }`}
              title={t.player.repeatAll}
            >
              {player.repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </button>
          </div>

          <div className="w-full flex items-center gap-2">
            <span className="text-[11px] font-mono-chord tabular-nums text-zinc-400 w-9 text-right">
              {formatDuration(displayTimeSec)}
            </span>
            <input
              type="range"
              min={0}
              max={displayDurationSec || 100}
              value={displayTimeSec}
              onChange={(e) => {
                if (isCurrentPlayerSong) {
                  seekTo(Number(e.target.value));
                } else {
                  playSong(song.id, { instrument, transpose: soundingSemitones });
                }
              }}
              aria-label="Progresso da música"
              className="w-full h-1.5 accent-white bg-white/15 rounded-lg cursor-pointer"
              style={{
                backgroundImage: `linear-gradient(to right, #ffffff ${progressPct}%, transparent ${progressPct}%)`,
              }}
            />
            <span className="text-[11px] font-mono-chord tabular-nums text-zinc-400 w-9">
              {formatDuration(displayDurationSec)}
            </span>
          </div>
        </div>

        {/* Right Quick Stage Controls */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2.5 shrink-0 sm:w-64 lg:w-72">
          <button
            type="button"
            onClick={onToggleLyricsOnly}
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              lyricsOnly ? 'text-emerald-400 bg-emerald-500/15' : 'text-violet-300 bg-violet-500/15'
            }`}
            title={lyricsOnly ? 'Modo letra em foco (clique para exibir cifras)' : 'Cifras visíveis (clique para focar só na letra)'}
          >
            <Mic className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePad}
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              padPlaying ? 'text-emerald-400 bg-emerald-500/15' : 'text-zinc-400 hover:text-white'
            }`}
            title={padPlaying ? `PAD ativo em ${effectivePadRoot}` : `Ativar PAD em ${effectivePadRoot}`}
          >
            {padPlaying ? <PlayingBars tone="white" /> : <Waves className="w-4 h-4" />}
          </button>

          <div className="hidden lg:flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleMute}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
              title="Mudo"
            >
              {player.muted || player.volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={player.muted ? 0 : player.volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Volume do player"
              className="w-20 h-1.5 accent-white cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Minimizar modo apresentação"
            aria-label="Minimizar modo apresentação"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </div>
  );
};
