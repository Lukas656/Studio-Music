import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  CloudOff,
  Columns,
  Download,
  ExternalLink,
  FileText,
  Flag,
  Heart,
  ListPlus,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  Music,
  Pause,
  Play,
  Printer,
  Repeat,
  RotateCcw,
  Send,
  Share2,
  SlidersHorizontal,
  Square,
  Timer,
  Users,
  Volume2,
  Waves,
  Youtube,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { buildCompleteArrangements } from '../services/musicApi';
import { InstrumentType } from '../types/studio';
import {
  CHROMATIC_KEY_OPTIONS,
  extractKeyRoot,
  extractUniqueChords,
  formatDisplayKey,
  getKeyPreferFlats,
  getShortestTransposeDelta,
  isMinorKey,
  noteToSemitone,
  simplifyChord,
  simplifyChordLine,
  suggestBestCapo,
  transposeChordLine,
} from '../utils/chords';
import { audioEngine, PadTexture } from '../utils/audioEngine';
import { ChordDiagram, InlineChordToken } from '../components/ChordDiagram';
import { SongPresentationMode } from '../components/SongPresentationMode';
import { StaffRenderer, TablatureBlock, PrintStaffBlock } from '../components/StaffAndTab';
import { SafeArtwork } from '../components/Artwork';
import { LyricsSearchPanel } from '../components/LyricsSearchPanel';
import { PdfExportModal, PdfExportOptions } from '../components/PdfExportModal';
import { youtubePlayer } from '../utils/youtubePlayer';
import { buildTimedLyricsTimeline } from '../utils/lyricsSync';
import {
  createLyricsVoiceListener,
  LyricsVoiceListenerController,
  VoiceListenerStatus,
} from '../utils/lyricsListener';
import { PlayingBars } from '../components/PlayingIndicator';

const CHORD_TOKEN_REGEX =
  /([A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M)?[0-9+#b°]*(?:\/[A-G][#b]?)?)/g;

const InteractiveChordLine: React.FC<{
  line: string;
  instrument: InstrumentType;
  capo?: number;
}> = ({ line, instrument, capo = 0 }) => {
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
    <pre className="font-mono-chord text-xs sm:text-sm font-bold text-violet-600 dark:text-violet-400 whitespace-pre-wrap select-none">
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

export const SongPage: React.FC<{
  songId: string;
  initialInstrument?: InstrumentType;
}> = ({ songId, initialInstrument }) => {
  const {
    t,
    preferences,
    offlineStageSongIds,
    toggleOfflineStageSong,
    requestMissingSong,
    player,
    setLoopRange,
    getSongById,
    ensureSongDetails,
    applyCustomSongLyrics,
    loadingSongDetailsId,
    favoriteSongIds,
    toggleFavorite,
    navigate,
    presentationMode,
    setPresentationMode,
    playSong,
    togglePlayPause,
    pausePlayback,
    seekTo,
    requireAuth,
    setPlaylistModalSongId,
    setStudioModalSongId,
    setReportModalSongId,
    isVisitor,
    setAuthModalOpen,
    showToast,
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
  } = useStudio();

  const song = getSongById(songId);
  const isFetchingDetails = loadingSongDetailsId === songId;

  const [instrument, setInstrument] = useState<InstrumentType>(
    initialInstrument || preferences.defaultInstrument
  );
  const [transpose, setTranspose] = useState(0);
  const [capo, setCapo] = useState(0);
  const [simplified, setSimplified] = useState(false);
  const [autoScroll, setAutoScroll] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState<0.5 | 1 | 1.5 | 2>(1);
  const [splitColumns, setSplitColumns] = useState(false);
  const [readingMode, setReadingMode] = useState(false);
  const [lyricsOnly, setLyricsOnly] = useState((initialInstrument || preferences.defaultInstrument) === 'voz');
  const [showMelodyNotes, setShowMelodyNotes] = useState(false);
  const [inlineEmbedBlocked, setInlineEmbedBlocked] = useState(false);
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [metronomeBeat, setMetronomeBeat] = useState(0);
  const [countInBeat, setCountInBeat] = useState<number | null>(null);
  const [staffRate, setStaffRate] = useState(1);
  const [openControlMenu, setOpenControlMenu] = useState<'key' | 'capo' | null>(null);
  const [padPanelOpen, setPadPanelOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfOptions, setPdfOptions] = useState<PdfExportOptions>({
    includeChords: true,
    includeDiagrams: true,
    includeNotes: false,
  });
  const [syncOffsetSec, setSyncOffsetSec] = useState(0);
  const [liveAudioTimeSec, setLiveAudioTimeSec] = useState(0);
  const [voiceSyncActive, setVoiceSyncActive] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<VoiceListenerStatus>('idle');
  const [voiceSnippet, setVoiceSnippet] = useState('');
  const [voiceLang, setVoiceLang] = useState<'pt-BR' | 'en-US' | 'es-ES'>('pt-BR');
  const [voiceLockedLineIndex, setVoiceLockedLineIndex] = useState<number | null>(null);
  const voiceListenerRef = useRef<LyricsVoiceListenerController | null>(null);
  const liveAudioTimeRef = useRef(0);
  liveAudioTimeRef.current = liveAudioTimeSec;
  const lyricsRef = useRef<HTMLDivElement | null>(null);
  const pageLineRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const inlineYtContainerRef = useRef<HTMLDivElement | null>(null);
  const countInTimerRef = useRef<number | null>(null);
  const keyMenuRef = useRef<HTMLDivElement | null>(null);
  const capoMenuRef = useRef<HTMLDivElement | null>(null);

  const presentationModeRef = useRef(presentationMode);
  presentationModeRef.current = presentationMode;

  useEffect(() => {
    setTranspose(0);
    setCapo(0);
    setSimplified(false);
    setOpenControlMenu(null);
    if (!presentationModeRef.current) {
      setShowMelodyNotes(false);
    }
    setInlineEmbedBlocked(false);
    setMetronomeOn(false);
    setCountInBeat(null);
    setSyncOffsetSec(0);
    setLiveAudioTimeSec(0);
    setVoiceLockedLineIndex(null);
    setVoiceSnippet('');
    pageLineRefs.current = {};
    if (countInTimerRef.current) window.clearInterval(countInTimerRef.current);
    void ensureSongDetails(songId);
  }, [songId, ensureSongDetails]);

  useEffect(() => {
    if (!openControlMenu) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (keyMenuRef.current?.contains(target) || capoMenuRef.current?.contains(target)) {
        return;
      }
      setOpenControlMenu(null);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenControlMenu(null);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openControlMenu]);

  const activeYoutubeId = song?.youtubeId;
  const isEmbedExplicitlyBlocked = song?.youtubeEmbedAllowed === false;

  useEffect(() => {
    const el = inlineYtContainerRef.current;
    if (
      isVisitor ||
      readingMode ||
      presentationMode ||
      !activeYoutubeId ||
      isEmbedExplicitlyBlocked ||
      inlineEmbedBlocked ||
      !el
    ) {
      youtubePlayer.unmountInline(el);
      return;
    }

    void youtubePlayer.mountInline(el, activeYoutubeId, {
      onPlay: () => {
        pausePlayback();
      },
      onError: (code) => {
        if (code === 101 || code === 150) {
          setInlineEmbedBlocked(true);
        }
      },
    });

    return () => {
      youtubePlayer.unmountInline(el);
    };
  }, [
    isVisitor,
    activeYoutubeId,
    isEmbedExplicitlyBlocked,
    inlineEmbedBlocked,
    readingMode,
    presentationMode,
    pausePlayback,
  ]);

  useEffect(() => {
    if (initialInstrument) {
      setInstrument(initialInstrument);
      if (!presentationModeRef.current) {
        setLyricsOnly(initialInstrument === 'voz');
      }
    }
  }, [initialInstrument]);

  const handleSelectInstrument = (inst: InstrumentType) => {
    setInstrument(inst);
    if (inst === 'voz') {
      setLyricsOnly(true);
    } else {
      setLyricsOnly(false);
    }
  };

  useEffect(() => {
    if (!autoScroll || readingMode || presentationMode || voiceSyncActive) return;
    const interval = window.setInterval(() => {
      window.scrollBy({ top: Math.round(scrollSpeed * 1.6), behavior: 'auto' });
    }, 50);
    return () => window.clearInterval(interval);
  }, [autoScroll, scrollSpeed, readingMode, presentationMode, voiceSyncActive]);

  useEffect(() => {
    if (!metronomeOn || !song) return;
    const msPerBeat = Math.max(250, Math.round(60000 / Math.max(40, song.bpm || 80)));
    let beat = 0;
    audioEngine.playClick(true);
    setMetronomeBeat(1);
    const id = window.setInterval(() => {
      beat = (beat + 1) % 4;
      audioEngine.playClick(beat === 0);
      setMetronomeBeat(beat + 1);
    }, msPerBeat);
    return () => {
      window.clearInterval(id);
      setMetronomeBeat(0);
    };
  }, [metronomeOn, song]);

  useEffect(() => {
    return () => {
      if (countInTimerRef.current) window.clearInterval(countInTimerRef.current);
      if (voiceListenerRef.current) {
        voiceListenerRef.current.stop();
        voiceListenerRef.current = null;
      }
    };
  }, []);

  const soundingSemitones = transpose;
  const isFrettedInstrument =
    instrument === 'violao' || instrument === 'guitarra' || instrument === 'cavaquinho';
  const activeCapo = isFrettedInstrument ? capo : 0;
  const chordShapeSemitones = soundingSemitones - activeCapo;

  const isExternalTrack = song ? !song.isAuthorial && !song.id.startsWith('song-') : false;
  const hasOfficialLyrics = song
    ? song.sections.length > 0 && (!isExternalTrack || song.lyricsFound !== false)
    : false;

  const rawChordsAtSoundingKey = useMemo(() => {
    if (!song || !hasOfficialLyrics) return [];
    const allLines = song.sections.flatMap((sec) => sec.lines);
    const targetSoundingKey = formatDisplayKey(song.originalKey, soundingSemitones);
    return extractUniqueChords(allLines, soundingSemitones, getKeyPreferFlats(targetSoundingKey));
  }, [song, hasOfficialLyrics, soundingSemitones]);

  const capoSuggestion = useMemo(() => {
    if (!song || !hasOfficialLyrics || !isFrettedInstrument) return null;
    const soundingKey = formatDisplayKey(song.originalKey, soundingSemitones);
    return suggestBestCapo(
      rawChordsAtSoundingKey,
      soundingKey,
      soundingSemitones === 0 ? song.suggestedCapo : undefined
    );
  }, [song, hasOfficialLyrics, isFrettedInstrument, rawChordsAtSoundingKey, soundingSemitones]);

  const uniqueChords = useMemo(() => {
    if (!song || !hasOfficialLyrics) return [];
    const allLines = song.sections.flatMap((sec) => sec.lines);
    const shapeKey = formatDisplayKey(song.originalKey, chordShapeSemitones);
    const extracted = extractUniqueChords(allLines, chordShapeSemitones, getKeyPreferFlats(shapeKey));
    if (!simplified) return extracted;
    return Array.from(new Set(extracted.map((c) => simplifyChord(c))));
  }, [song, hasOfficialLyrics, chordShapeSemitones, simplified]);

  const resolvedArrangements = useMemo(() => {
    if (!song) return {};
    if (isExternalTrack && !hasOfficialLyrics) return {};
    return buildCompleteArrangements({
      title: song.title,
      key: song.originalKey,
      bpm: song.bpm,
      lyricsFound: song.sections.length > 2,
      existingArrangements: song.arrangements,
    });
  }, [song, isExternalTrack, hasOfficialLyrics]);

  // Collect best available melody/staff notes only when official lyrics/song content exists
  const melodyStaffData = useMemo(() => {
    if (!song || !hasOfficialLyrics) return null;
    const currentArr = resolvedArrangements[instrument];
    if (currentArr?.staffNotes && currentArr.staffNotes.length > 0) {
      return { title: currentArr.staffTitle || t.song.sheetTitle, notes: currentArr.staffNotes };
    }
    const fallbackOrder: InstrumentType[] = [
      'voz',
      'violino',
      'teclado',
      'violao',
      'guitarra',
      'baixo',
      'cavaquinho',
    ];
    for (const key of fallbackOrder) {
      const candidate = resolvedArrangements[key];
      if (candidate?.staffNotes && candidate.staffNotes.length > 0) {
        return { title: candidate.staffTitle || t.song.sheetTitle, notes: candidate.staffNotes };
      }
    }
    return null;
  }, [song, hasOfficialLyrics, resolvedArrangements, instrument, t.song.sheetTitle]);

  const displayedKey = song ? formatDisplayKey(song.originalKey, soundingSemitones) : 'C';
  const defaultSongRoot = extractKeyRoot(displayedKey);
  const effectivePadRoot = extractKeyRoot(padCustomKey ?? (padPlaying ? padKey : displayedKey));
  const isSongInPlayer = Boolean(song && player.currentSongId === song.id);
  const canUseTimelineSync = Boolean(
    song && hasOfficialLyrics && isSongInPlayer && player.playbackMode !== 'preview'
  );

  const syncTimeline = useMemo(
    () =>
      buildTimedLyricsTimeline(
        song && hasOfficialLyrics ? song.sections : [],
        (isSongInPlayer && player.durationSec > 0 ? player.durationSec : song?.durationSec) || 210
      ),
    [song, hasOfficialLyrics, isSongInPlayer, player.durationSec]
  );

  useEffect(() => {
    if (!isSongInPlayer || !voiceSyncActive || player.playbackMode === 'preview') {
      setLiveAudioTimeSec(isSongInPlayer ? player.currentTimeSec : 0);
      return;
    }
    const knownYtIds = new Set(
      [song?.youtubeId, ...(song?.youtubeFallbackIds || [])].filter((id): id is string => Boolean(id))
    );
    const readPreciseTime = () => {
      if (youtubePlayer.isActive()) {
        const activeVid = youtubePlayer.getActiveVideoId();
        const matchesSong = knownYtIds.size === 0 || (activeVid ? knownYtIds.has(activeVid) : false);
        if (matchesSong) {
          const ytTime = youtubePlayer.getCurrentTime();
          const isStaleTransition = player.currentTimeSec <= 2 && ytTime > 12;
          if (!isStaleTransition && Number.isFinite(ytTime) && ytTime >= 0) {
            return ytTime;
          }
        }
      }
      return player.currentTimeSec;
    };
    setLiveAudioTimeSec(readPreciseTime());
    if (!player.isPlaying) return;
    const id = window.setInterval(() => {
      setLiveAudioTimeSec(readPreciseTime());
    }, 250);
    return () => window.clearInterval(id);
  }, [
    isSongInPlayer,
    voiceSyncActive,
    player.isPlaying,
    player.playbackMode,
    player.currentTimeSec,
    song?.youtubeId,
    song?.youtubeFallbackIds,
  ]);

  const activeSyncedLineIndex =
    voiceSyncActive && voiceLockedLineIndex !== null && voiceLockedLineIndex < syncTimeline.lines.length
      ? voiceLockedLineIndex
      : -1;
  const activeSyncedLineKey =
    activeSyncedLineIndex >= 0 ? syncTimeline.lines[activeSyncedLineIndex]?.key ?? null : null;

  useEffect(() => {
    if (voiceListenerRef.current) {
      voiceListenerRef.current.updateContext(syncTimeline.lines, activeSyncedLineIndex);
    }
  }, [syncTimeline.lines, activeSyncedLineIndex]);

  useEffect(() => {
    if (!voiceSyncActive) {
      if (voiceListenerRef.current) {
        voiceListenerRef.current.stop();
        voiceListenerRef.current = null;
      }
      setVoiceLockedLineIndex(null);
      setVoiceSnippet('');
      return;
    }
    const listener = createLyricsVoiceListener({
      onStatusChange: (status, msg) => {
        setVoiceStatus(status);
        if ((status === 'error' || status === 'unsupported') && msg) {
          setVoiceSyncActive(false);
          showToast(msg, 5500);
        }
      },
      onTranscript: (snippet) => {
        setVoiceSnippet(snippet);
      },
      onMatch: (match) => {
        setVoiceLockedLineIndex(match.lineIndex);
        const matchedLine = syncTimeline.lines[match.lineIndex];
        if (matchedLine && liveAudioTimeRef.current > 0) {
          const calibrated = Math.round((matchedLine.resolvedTimeSec - liveAudioTimeRef.current) * 10) / 10;
          setSyncOffsetSec(calibrated);
        }
      },
    });
    listener.updateContext(syncTimeline.lines, activeSyncedLineIndex);
    voiceListenerRef.current = listener;
    const started = listener.start(voiceLang);
    if (started) {
      showToast(
        'Ouvinte de canto ativo: usando o microfone para comparar a voz com a letra em tempo real.',
        4500
      );
    }
    return () => {
      listener.stop();
      if (voiceListenerRef.current === listener) {
        voiceListenerRef.current = null;
      }
    };
    // Re-start only when voiceSyncActive or language changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceSyncActive, voiceLang]);

  useEffect(() => {
    if (presentationMode || !voiceSyncActive || !activeSyncedLineKey) {
      return;
    }
    const el = pageLineRefs.current[activeSyncedLineKey];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [presentationMode, voiceSyncActive, activeSyncedLineKey]);

  useEffect(() => {
    if (
      padPlaying &&
      song &&
      isSongInPlayer &&
      padCustomKey === null &&
      extractKeyRoot(padKey) !== defaultSongRoot
    ) {
      resetPadKey(defaultSongRoot);
    }
  }, [padPlaying, song, isSongInPlayer, padCustomKey, padKey, defaultSongRoot, resetPadKey]);

  if (!song) {
    return (
      <div className="p-8 rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] text-center">
        <p className="text-sm text-zinc-500">Música não encontrada.</p>
      </div>
    );
  }

  const arrangement = resolvedArrangements[instrument];
  const isFav = favoriteSongIds.includes(song.id);
  const isSavedOffline = offlineStageSongIds.includes(song.id);
  const isActiveLoopSong = player.currentSongId === song.id;
  const displayedShapeKey = formatDisplayKey(song.originalKey, chordShapeSemitones);
  const shapePreferFlats = getKeyPreferFlats(displayedShapeKey);
  const songIsMinor = isMinorKey(song.originalKey);
  const activeKeySemitone = noteToSemitone(extractKeyRoot(displayedKey));
  const embedBlocked = song.youtubeEmbedAllowed === false || inlineEmbedBlocked;
  const isSingerMode = instrument === 'voz';
  const showUnavailableLyricsState = !isFetchingDetails && !hasOfficialLyrics;

  const handleTogglePad = () => {
    const wasPlaying = padPlaying;
    togglePad(defaultSongRoot);
    if (!wasPlaying) {
      setPadPanelOpen(true);
    }
  };

  const handleSelectPadKey = (rootNote: string) => {
    setPadKey(rootNote, defaultSongRoot);
  };

  const handleToggleSimplified = () => {
    const next = !simplified;
    setSimplified(next);
    if (next) {
      if (isFrettedInstrument && activeCapo === 0 && capoSuggestion && capoSuggestion.barreAfter < capoSuggestion.barreBefore) {
        setCapo(capoSuggestion.fret);
        showToast(
          `Versão simplificada ativada (Capo na ${capoSuggestion.fret}ª casa · formas em ${capoSuggestion.shapeKey}).`
        );
      } else {
        showToast('Versão simplificada ativada: acordes convertidos para formas básicas.');
      }
    } else {
      showToast('Cifra original restaurada.');
    }
  };

  const formatLoopTime = (sec: number | null | undefined) => {
    if (sec == null) return '--:--';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const handleToggleMetronome = () => {
    setMetronomeOn((v) => !v);
  };

  const handleStartCountIn = () => {
    if (countInTimerRef.current) window.clearInterval(countInTimerRef.current);
    const msPerBeat = Math.max(250, Math.round(60000 / Math.max(40, song.bpm || 80)));
    let step = 1;
    setCountInBeat(1);
    audioEngine.playClick(true);
    countInTimerRef.current = window.setInterval(() => {
      step += 1;
      if (step <= 4) {
        setCountInBeat(step);
        audioEngine.playClick(false);
      } else {
        if (countInTimerRef.current) window.clearInterval(countInTimerRef.current);
        countInTimerRef.current = null;
        setCountInBeat(null);
        playSong(song.id, { instrument, transpose: soundingSemitones });
      }
    }, msPerBeat);
  };

  const hasPrintChords = Boolean(
    hasOfficialLyrics && song.sections.some((sec) => sec.lines.some((ln) => Boolean(ln.chords)))
  );
  const hasPrintNotesOrTab = Boolean(
    melodyStaffData || arrangement?.tablature || arrangement?.basslineTab
  );

  const printIncludeChords = hasPrintChords && pdfOptions.includeChords;
  const printIncludeDiagrams = printIncludeChords && pdfOptions.includeDiagrams && uniqueChords.length > 0;
  const printIncludeNotes = hasPrintNotesOrTab && pdfOptions.includeNotes;

  const printContentLabel = (() => {
    const parts = ['Letra'];
    if (printIncludeChords) parts.push('Cifra');
    if (printIncludeDiagrams) parts.push('Acordes');
    if (printIncludeNotes) parts.push('Notas / Partitura');
    return parts.length === 1 ? 'Somente Letra' : parts.join(' + ');
  })();

  const handleExportPdf = () => {
    setPdfOptions({
      includeChords: hasPrintChords && !lyricsOnly,
      includeDiagrams: hasPrintChords && !lyricsOnly && uniqueChords.length > 0,
      includeNotes: hasPrintNotesOrTab && showMelodyNotes,
    });
    setPdfModalOpen(true);
  };

  const handleConfirmExportPdf = (opts: PdfExportOptions) => {
    setPdfOptions(opts);
    setPdfModalOpen(false);
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        window.print();
      }, 120);
    });
  };

  return (
    <div className="space-y-6">
      {/* Dedicated Light-Mode Print-Only PDF Sheet */}
      <div
        className="print-only space-y-5 pb-12"
        style={{ background: '#ffffff', color: '#09090b' }}
      >
        <div
          style={{
            borderBottom: '2px solid #e4e4e7',
            paddingBottom: 12,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <img
                src="/assets/aistudio/synora_simbolo_d2ceaddb.png"
                alt="Synora"
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 7,
                  objectFit: 'cover',
                  background: '#0B0A12',
                }}
              />
              <div>
                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 16,
                    fontWeight: 800,
                    color: '#09090b',
                    lineHeight: 1.1,
                  }}
                >
                  Synora
                </div>
                <div
                  style={{
                    fontSize: 9.5,
                    textTransform: 'uppercase',
                    letterSpacing: '0.12em',
                    color: '#71717a',
                    marginTop: 1,
                  }}
                >
                  Modo Palco
                </div>
              </div>
            </div>
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: '#5b21b6',
                border: '1px solid #ddd6fe',
                background: '#f5f3ff',
                borderRadius: 6,
                padding: '3px 8px',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
              }}
            >
              {printContentLabel}
            </div>
          </div>

          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 22,
              fontWeight: 800,
              color: '#09090b',
              margin: 0,
              lineHeight: 1.2,
            }}
          >
            {song.title}
          </h1>
          <p style={{ fontSize: 12, color: '#3f3f46', margin: '4px 0 0 0' }}>
            {song.artistName} · Tom: <strong style={{ color: '#09090b' }}>{displayedKey}</strong>
            {activeCapo > 0 ? ` · Capo ${activeCapo}ª casa (formas em ${displayedShapeKey})` : ''}
            {simplified && printIncludeChords ? ' · Versão simplificada' : ''} · {song.bpm} BPM · Instrumento:{' '}
            {t.instruments[instrument]}
          </p>
        </div>

        {printIncludeDiagrams && (
          <div
            style={{
              border: '1px solid #d4d4d8',
              borderRadius: 10,
              padding: '10px 12px',
              background: '#fafafa',
              breakInside: 'avoid',
            }}
          >
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: '#52525b',
                marginBottom: 6,
              }}
            >
              Acordes usados ({uniqueChords.length})
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {uniqueChords.map((chord) => (
                <span
                  key={chord}
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: '#5b21b6',
                    background: '#ffffff',
                    border: '1px solid #ddd6fe',
                    borderRadius: 6,
                    padding: '2px 8px',
                  }}
                >
                  {chord}
                </span>
              ))}
            </div>
            {arrangement?.summary && (
              <p style={{ fontSize: 10.5, color: '#52525b', margin: '8px 0 0 0', lineHeight: 1.45 }}>
                {arrangement.summary}
              </p>
            )}
            {instrument === 'teclado' && arrangement?.keyboardTips && (
              <p style={{ fontSize: 10.5, color: '#3f3f46', margin: '6px 0 0 0', lineHeight: 1.45 }}>
                {arrangement.keyboardTips}
              </p>
            )}
          </div>
        )}

        {printIncludeNotes && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {melodyStaffData && (
              <PrintStaffBlock
                title={melodyStaffData.title}
                notes={melodyStaffData.notes}
                transposeSteps={soundingSemitones}
              />
            )}
            {arrangement?.tablature && (
              <div
                style={{
                  border: '1px solid #d4d4d8',
                  borderRadius: 10,
                  padding: '10px 12px',
                  background: '#ffffff',
                  breakInside: 'avoid',
                }}
              >
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: '#52525b',
                    marginBottom: 6,
                  }}
                >
                  Tablatura · {t.instruments[instrument]}
                </div>
                <pre
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 10.5,
                    lineHeight: 1.4,
                    color: '#18181b',
                    margin: 0,
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {arrangement.tablature}
                </pre>
              </div>
            )}
            {arrangement?.basslineTab && (
              <div
                style={{
                  border: '1px solid #d4d4d8',
                  borderRadius: 10,
                  padding: '10px 12px',
                  background: '#ffffff',
                  breakInside: 'avoid',
                }}
              >
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: '#52525b',
                    marginBottom: 6,
                  }}
                >
                  Linha de Baixo (Tablatura)
                </div>
                <pre
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 10.5,
                    lineHeight: 1.4,
                    color: '#18181b',
                    margin: 0,
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {arrangement.basslineTab}
                </pre>
              </div>
            )}
          </div>
        )}

        {hasOfficialLyrics ? (
          <div
            style={
              splitColumns
                ? { columnCount: 2, columnGap: '24px' }
                : { display: 'flex', flexDirection: 'column', gap: 14 }
            }
          >
            {song.sections.map((section) => (
              <div
                key={`print-${section.id}`}
                style={{ breakInside: 'avoid', marginBottom: splitColumns ? 14 : 0 }}
              >
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.09em',
                    color: '#6d28d9',
                    marginBottom: 5,
                  }}
                >
                  {section.label}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: printIncludeChords ? 6 : 3 }}>
                  {section.lines.map((line, lineIdx) => {
                    const rawChords =
                      printIncludeChords && line.chords
                        ? transposeChordLine(line.chords, chordShapeSemitones, shapePreferFlats)
                        : '';
                    const renderedChords =
                      rawChords && simplified ? simplifyChordLine(rawChords) : rawChords;
                    return (
                      <div key={`print-ln-${lineIdx}`} style={{ breakInside: 'avoid' }}>
                        {renderedChords && (
                          <pre
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontSize: 11.5,
                              fontWeight: 700,
                              color: '#5b21b6',
                              margin: 0,
                              lineHeight: 1.25,
                              whiteSpace: 'pre-wrap',
                            }}
                          >
                            {renderedChords}
                          </pre>
                        )}
                        <div
                          style={{
                            fontSize: 12.5,
                            color: '#18181b',
                            lineHeight: 1.45,
                            whiteSpace: 'pre-wrap',
                          }}
                        >
                          {line.lyrics || '\u00A0'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div
            style={{
              border: '1px solid #d4d4d8',
              borderRadius: 10,
              padding: 16,
              fontSize: 12,
              color: '#52525b',
            }}
          >
            Esta música ainda não possui letra cadastrada para exportação.
          </div>
        )}

        <div className="print-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <img
              src="/assets/aistudio/synora_simbolo_d2ceaddb.png"
              alt="Synora"
              style={{
                width: 16,
                height: 16,
                borderRadius: 4,
                objectFit: 'cover',
                background: '#0B0A12',
              }}
            />
            <span
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                color: '#18181b',
                fontSize: 10.5,
              }}
            >
              Synora
            </span>
          </div>
          <span style={{ color: '#52525b', fontSize: 10 }}>
            Criado por <strong style={{ color: '#18181b' }}>Lucas Santos</strong>
          </span>
        </div>
      </div>

      {/* Top Back & Song Header */}
      <div className="no-print flex flex-col gap-4 rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate({ page: 'explore' })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-violet-500 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.explore.title}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-[#2A2438] text-zinc-700 dark:text-zinc-200 hover:border-violet-500 cursor-pointer"
              title="Exportar cifra/repertório em PDF para palco"
            >
              <Printer className="w-3.5 h-3.5 text-violet-500" />
              <span>Exportar PDF</span>
            </button>

            <button
              type="button"
              onClick={() => toggleOfflineStageSong(song.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                isSavedOffline
                  ? 'bg-emerald-600/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                  : 'border-zinc-200 dark:border-[#2A2438] text-zinc-700 dark:text-zinc-200 hover:border-violet-500'
              }`}
              title="Salvar cifra e partitura offline no navegador"
            >
              {isSavedOffline ? <CloudOff className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5 text-violet-500" />}
              <span>{isSavedOffline ? 'Salvo Offline' : 'Offline Palco'}</span>
            </button>

            <button
              type="button"
              onClick={() => setPresentationMode(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-violet-500/40 bg-violet-600/12 text-violet-700 dark:text-violet-300 hover:bg-violet-600 hover:text-white transition-colors cursor-pointer"
              title="Abrir modo apresentação em tela cheia com letra em foco"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Apresentação</span>
            </button>

            <button
              type="button"
              onClick={() => setReadingMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                readingMode
                  ? 'bg-violet-600 border-violet-600 text-white'
                  : 'border-zinc-200 dark:border-[#2A2438] text-zinc-700 dark:text-zinc-200 hover:border-violet-500'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{readingMode ? t.song.exitReadingMode : t.song.readingMode}</span>
            </button>

            <button
              type="button"
              onClick={() => setReportModalSongId(song.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-zinc-200 dark:border-[#2A2438] text-zinc-500 hover:text-amber-500 cursor-pointer"
              title={t.song.reportIssue}
            >
              <Flag className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.song.reportIssue}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 min-w-0">
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 flex-1 min-w-0">
            <SafeArtwork
              src={song.coverImage}
              alt={song.title}
              accentColor={song.coverAccent}
              className="w-16 h-16 sm:w-20 sm:h-20 shrink-0"
            />
            <div className="flex-1 min-w-0">
              <h1 className="font-display font-extrabold text-xl sm:text-3xl text-zinc-900 dark:text-white break-words leading-tight">
                {song.title}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (!song.isAuthorial) navigate({ page: 'artist', artistId: song.artistId });
                  }}
                  className="font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                >
                  {song.artistName}
                </button>
                <span>·</span>
                <span>{song.album}</span>
                <span>·</span>
                <span className="font-mono-chord font-semibold text-zinc-800 dark:text-zinc-200">
                  Tom: {displayedKey}
                </span>
                {activeCapo > 0 && (
                  <>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      (com forma de {displayedShapeKey})
                    </span>
                    <span>·</span>
                    <span className="font-mono-chord font-semibold text-violet-600 dark:text-violet-400">
                      Capotraste: {activeCapo}ª casa
                    </span>
                  </>
                )}
                {simplified && (
                  <>
                    <span>·</span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      Simplificada
                    </span>
                  </>
                )}
                <span>·</span>
                <span className="font-mono-chord">{song.bpm} BPM</span>
                {hasOfficialLyrics && !isSingerMode && !lyricsOnly && (
                  <>
                    <span>·</span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        song.chordsVerified || song.isAuthorial
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {song.isAuthorial
                          ? 'Cifra autoral'
                          : song.chordsVerified
                          ? 'Cifra verificada'
                          : 'Referência harmônica'}
                      </span>
                    </span>
                  </>
                )}
              </div>
              {song.collaborators && song.collaborators.length > 0 && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Créditos: {song.collaborators.join(', ')}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(() => {
              const isSongInPlayer = player.currentSongId === song.id;
              const isSongPlayingNow = isSongInPlayer && player.isPlaying;
              return (
                <button
                  type="button"
                  onClick={() => {
                    if (isSongInPlayer) togglePlayPause();
                    else playSong(song.id, { instrument, transpose: soundingSemitones });
                  }}
                  aria-pressed={isSongInPlayer}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-semibold transition-all cursor-pointer ${
                    isSongPlayingNow
                      ? 'bg-violet-500 ring-2 ring-violet-300 dark:ring-violet-400/70 shadow-md shadow-violet-600/30'
                      : 'bg-violet-600 hover:bg-violet-500'
                  }`}
                >
                  {isSongPlayingNow ? (
                    <>
                      <Pause className="w-4 h-4" />
                      <PlayingBars tone="white" />
                      <span>Pausar no Player</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>
                        {isSongInPlayer
                          ? 'Continuar no Player'
                          : isVisitor
                          ? 'Ouvir prévia (30s)'
                          : t.song.listenInPlayer}
                      </span>
                    </>
                  )}
                </button>
              );
            })()}

            <button
              type="button"
              onClick={() => toggleFavorite(song.id)}
              className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                isFav
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                  : 'border-zinc-200 dark:border-[#2A2438] text-zinc-600 dark:text-zinc-300 hover:border-violet-500'
              }`}
              title={t.common.favorite}
            >
              <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => requireAuth(() => setPlaylistModalSongId(song.id))}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2A2438] text-xs sm:text-sm font-medium hover:border-violet-500 cursor-pointer"
            >
              <ListPlus className="w-4 h-4 text-violet-500" />
              <span className="hidden sm:inline">{t.song.saveToPlaylist}</span>
            </button>

            <button
              type="button"
              onClick={() => requireAuth(() => setStudioModalSongId(song.id))}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2A2438] text-xs sm:text-sm font-medium hover:border-violet-500 cursor-pointer"
            >
              <Users className="w-4 h-4 text-violet-500" />
              <span className="hidden sm:inline">{t.song.addToStudio}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href).catch(() => {});
                showToast(t.common.copiedLink);
              }}
              className="p-2.5 rounded-xl border border-zinc-200 dark:border-[#2A2438] text-zinc-600 dark:text-zinc-300 hover:border-violet-500 cursor-pointer"
              title={t.common.share}
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Instrument Selector Tabs (Includes Voz / Cantor for lyrics-only & vocal notes!) */}
        <div className="pt-3 border-t border-zinc-100 dark:border-white/5 flex flex-wrap gap-2">
          {INSTRUMENTS.map((inst) => {
            const hasArr = Boolean(resolvedArrangements[inst]) || inst === 'voz';
            return (
              <button
                key={inst}
                type="button"
                onClick={() => handleSelectInstrument(inst)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  instrument === inst
                    ? 'bg-violet-600 text-white'
                    : hasArr
                    ? 'bg-zinc-100 dark:bg-[#1B1728] text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/15'
                    : 'bg-zinc-50 dark:bg-[#120F1B] text-zinc-400 border border-dashed border-zinc-300 dark:border-zinc-700'
                }`}
              >
                {inst === 'voz' && <Mic className="w-3.5 h-3.5" />}
                <span>{t.instruments[inst]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Explicit State 1: Content not registered for this instrument */}
      {hasOfficialLyrics && !arrangement && !isSingerMode && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-display font-bold text-sm sm:text-base text-zinc-900 dark:text-white">
              {t.song.notRegisteredTitle}
            </h3>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 mt-1">
              {t.song.notRegisteredDesc}
            </p>
          </div>
        </div>
      )}

      {/* Musical Controls Toolbar */}
      {!readingMode && hasOfficialLyrics && (
        <div className="no-print space-y-3 relative z-20">
          <div className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {/* Key Selector Popover (-1/2 tom, +1/2 tom, 12-key grid, Restaurar) */}
            <div ref={keyMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setOpenControlMenu((curr) => (curr === 'key' ? null : 'key'))}
                aria-expanded={openControlMenu === 'key'}
                aria-haspopup="dialog"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  openControlMenu === 'key'
                    ? 'border-violet-500 bg-violet-500/10 text-zinc-900 dark:text-white'
                    : 'border-zinc-200 dark:border-[#2A2438] bg-zinc-50 dark:bg-[#100D18] text-zinc-700 dark:text-zinc-200 hover:border-violet-500/70'
                }`}
              >
                <span className="text-zinc-500 dark:text-zinc-400">Tom:</span>
                <span className="font-mono-chord font-bold text-violet-600 dark:text-violet-400">
                  {displayedKey}
                </span>
                {activeCapo > 0 && (
                  <span className="hidden sm:inline text-xs text-zinc-500 dark:text-zinc-400">
                    (com forma de <span className="font-mono-chord font-semibold text-zinc-800 dark:text-zinc-200">{displayedShapeKey}</span>)
                  </span>
                )}
                <ChevronDown
                  className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${
                    openControlMenu === 'key' ? 'rotate-180 text-violet-500' : ''
                  }`}
                />
              </button>

              {openControlMenu === 'key' && (
                <div
                  role="dialog"
                  aria-label="Selecionar tom da música"
                  className="absolute left-0 top-full mt-2 z-50 w-[min(340px,calc(100vw-2rem))] rounded-2xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#171323] p-3.5 shadow-2xl space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <div className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
                      Tom:{' '}
                      <span className="font-mono-chord font-bold text-violet-600 dark:text-violet-400">
                        {displayedKey}
                      </span>
                      {activeCapo > 0 && (
                        <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400 ml-1">
                          (forma de {displayedShapeKey})
                        </span>
                      )}
                    </div>
                    {transpose !== 0 && (
                      <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono-chord">
                        Original: {song.originalKey}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTranspose((v) => v - 1)}
                      className="min-h-[40px] rounded-xl bg-zinc-100 dark:bg-[#211B31] hover:bg-violet-500/15 text-zinc-800 dark:text-zinc-100 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      -1/2 tom
                    </button>
                    <button
                      type="button"
                      onClick={() => setTranspose((v) => v + 1)}
                      className="min-h-[40px] rounded-xl bg-zinc-100 dark:bg-[#211B31] hover:bg-violet-500/15 text-zinc-800 dark:text-zinc-100 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      +1/2 tom
                    </button>
                  </div>

                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                    {CHROMATIC_KEY_OPTIONS.map((opt) => {
                      const label = songIsMinor ? opt.minor : opt.major;
                      const isActive = activeKeySemitone === opt.semitone;
                      return (
                        <button
                          key={opt.major}
                          type="button"
                          onClick={() => setTranspose(getShortestTransposeDelta(song.originalKey, opt.semitone))}
                          aria-pressed={isActive}
                          className={`min-h-[40px] rounded-xl font-mono-chord text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                            isActive
                              ? 'bg-zinc-900 dark:bg-violet-600 text-white shadow-sm'
                              : 'bg-zinc-100 dark:bg-[#211B31] text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/15 hover:text-violet-600 dark:hover:text-violet-300'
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
                    onClick={() => setTranspose(0)}
                    className={`w-full min-h-[40px] rounded-xl border inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold transition-colors ${
                      transpose === 0
                        ? 'border-zinc-200 dark:border-[#2A2438] text-zinc-400 dark:text-zinc-600 cursor-not-allowed'
                        : 'border-zinc-200 dark:border-[#2E2740] text-zinc-800 dark:text-zinc-100 hover:border-violet-500 hover:text-violet-600 dark:hover:text-violet-300 cursor-pointer'
                    }`}
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Restaurar</span>
                  </button>
                </div>
              )}
            </div>

            {/* Capo Radio Selector Popover */}
            {!isSingerMode && !lyricsOnly && isFrettedInstrument && (
              <div ref={capoMenuRef} className="relative flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOpenControlMenu((curr) => (curr === 'capo' ? null : 'capo'))}
                  aria-expanded={openControlMenu === 'capo'}
                  aria-haspopup="listbox"
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    openControlMenu === 'capo' || activeCapo > 0
                      ? 'border-violet-500/70 bg-violet-500/10 text-zinc-900 dark:text-white'
                      : 'border-zinc-200 dark:border-[#2A2438] bg-zinc-50 dark:bg-[#100D18] text-zinc-700 dark:text-zinc-200 hover:border-violet-500/70'
                  }`}
                >
                  <span className="text-zinc-500 dark:text-zinc-400">{t.song.capo}:</span>
                  <span className="font-mono-chord font-bold text-violet-600 dark:text-violet-400">
                    {activeCapo === 0 ? 'Sem capotraste' : `${activeCapo}ª casa`}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${
                      openControlMenu === 'capo' ? 'rotate-180 text-violet-500' : ''
                    }`}
                  />
                </button>

                {activeCapo === 0 && capoSuggestion && capoSuggestion.barreAfter < capoSuggestion.barreBefore && (
                  <button
                    type="button"
                    onClick={() => {
                      setCapo(capoSuggestion.fret);
                      setOpenControlMenu(null);
                      showToast(
                        `Capotraste aplicado na ${capoSuggestion.fret}ª casa (formas em ${capoSuggestion.shapeKey}).`
                      );
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-300 text-xs font-semibold hover:bg-violet-600 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    title="Aplicar posição de capotraste mais confortável para violão"
                  >
                    Sugerido: {capoSuggestion.fret}ª ({capoSuggestion.shapeKey})
                  </button>
                )}

                {openControlMenu === 'capo' && (
                  <div
                    role="listbox"
                    aria-label="Selecionar casa do capotraste"
                    className="absolute left-0 top-full mt-2 z-50 w-64 rounded-2xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#171323] shadow-2xl overflow-hidden"
                  >
                    <div className="px-4 py-2.5 border-b border-zinc-100 dark:border-white/5 text-xs text-zinc-500 dark:text-zinc-400">
                      Tom:{' '}
                      <span className="font-mono-chord font-bold text-violet-600 dark:text-violet-400">
                        {displayedKey}
                      </span>
                      {activeCapo > 0 && (
                        <span> (com forma de {displayedShapeKey})</span>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-zinc-100 dark:divide-white/5">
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
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              setCapo(fret);
                              setOpenControlMenu(null);
                            }}
                            className={`w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-3 text-left text-sm transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-violet-500/10 text-zinc-900 dark:text-white font-semibold'
                                : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/5'
                            }`}
                          >
                            <span className="truncate">
                              {fret === 0 ? 'Sem capotraste' : `${fret}ª casa`}
                              {isSuggested && (
                                <span className="ml-1.5 text-xs text-violet-600 dark:text-violet-400 font-medium">
                                  · Sugerido ({capoSuggestion.shapeKey})
                                </span>
                              )}
                            </span>
                            <span
                              aria-hidden="true"
                              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                                isSelected
                                  ? 'border-violet-600 dark:border-violet-400'
                                  : 'border-zinc-300 dark:border-zinc-600'
                              }`}
                            >
                              {isSelected && (
                                <span className="w-2.5 h-2.5 rounded-full bg-violet-600 dark:bg-violet-400" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Live Microphone Voice-to-Lyrics Listener */}
            <button
              type="button"
              onClick={() => {
                setVoiceSyncActive((v) => {
                  const next = !v;
                  if (next) setAutoScroll(false);
                  return next;
                });
              }}
              aria-pressed={voiceSyncActive}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                voiceSyncActive
                  ? 'border-emerald-500/60 bg-emerald-600 text-white'
                  : 'border-zinc-200 dark:border-[#2A2438] text-zinc-600 dark:text-zinc-300 hover:border-violet-500'
              }`}
              title="Usa o microfone para ouvir o canto (ou o som ambiente) e alinhar a letra em tempo real, mesmo após pausas ou repetições"
            >
              {voiceSyncActive ? (
                <Mic className="w-3.5 h-3.5" />
              ) : (
                <MicOff className="w-3.5 h-3.5" />
              )}
              <span>{voiceSyncActive ? 'Ouvindo' : 'Ouvir canto'}</span>
            </button>

            <div className="flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-[#2A2438] px-2.5 py-1.5">
              <button
                type="button"
                onClick={() => {
                  setAutoScroll((v) => {
                    const next = !v;
                    if (next) setVoiceSyncActive(false);
                    return next;
                  });
                }}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                  autoScroll ? 'text-violet-600 dark:text-violet-400' : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {autoScroll ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{t.song.autoScroll}</span>
              </button>
              <select
                value={scrollSpeed}
                onChange={(e) => setScrollSpeed(Number(e.target.value) as 0.5 | 1 | 1.5 | 2)}
                aria-label={t.song.speed}
                className="text-xs font-mono-chord bg-transparent text-zinc-700 dark:text-zinc-300 focus:outline-none ml-1"
              >
                <option value={0.5}>0.5x</option>
                <option value={1}>1.0x</option>
                <option value={1.5}>1.5x</option>
                <option value={2}>2.0x</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Simplified Chords Toggle (like Cifra Club) */}
            {!isSingerMode && !lyricsOnly && (
              <button
                type="button"
                onClick={handleToggleSimplified}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  simplified
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'border-zinc-200 dark:border-[#2A2438] text-zinc-600 dark:text-zinc-300 hover:border-violet-500'
                }`}
                title="Simplificar acordes complexos para formas abertas e básicas"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{simplified ? 'Simplificada' : 'Simplificar cifra'}</span>
              </button>
            )}

            {/* Lyrics Only Toggle */}
            <button
              type="button"
              onClick={() => setLyricsOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                lyricsOnly
                  ? 'bg-violet-600 border-violet-600 text-white'
                  : 'border-zinc-200 dark:border-[#2A2438] text-zinc-600 dark:text-zinc-300 hover:border-violet-500'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{t.song.lyricsOnlyToggle}</span>
            </button>

            {/* Show/Hide Melody Notes & Sheet */}
            {melodyStaffData && (
              <button
                type="button"
                onClick={() => setShowMelodyNotes((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  showMelodyNotes
                    ? 'bg-violet-600/15 border-violet-500/40 text-violet-600 dark:text-violet-300'
                    : 'border-zinc-200 dark:border-[#2A2438] text-zinc-600 dark:text-zinc-300 hover:border-violet-500'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
                <span>{t.song.showNotesToggle}</span>
              </button>
            )}

            {/* Split Columns */}
            <button
              type="button"
              onClick={() => setSplitColumns((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                splitColumns
                  ? 'bg-violet-600 border-violet-600 text-white'
                  : 'border-zinc-200 dark:border-[#2A2438] text-zinc-600 dark:text-zinc-300 hover:border-violet-500'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>{t.song.splitColumns}</span>
            </button>
          </div>
        </div>

          {/* Ferramentas de Ensaio */}
          <div className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
              <span>Ferramentas de Ensaio</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMetronome}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  metronomeOn
                    ? 'bg-violet-600 border-violet-600 text-white'
                    : 'border-zinc-200 dark:border-[#2A2438] text-zinc-700 dark:text-zinc-200 hover:border-violet-500'
                }`}
              >
                <Timer className="w-3.5 h-3.5" />
                <span>
                  {metronomeOn
                    ? `Metrônomo ${song.bpm} BPM (${metronomeBeat}/4)`
                    : `Metrônomo (${song.bpm} BPM)`}
                </span>
              </button>

              <button
                type="button"
                onClick={handleStartCountIn}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  countInBeat !== null
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'border-zinc-200 dark:border-[#2A2438] text-zinc-700 dark:text-zinc-200 hover:border-violet-500'
                }`}
              >
                <Play className="w-3.5 h-3.5" />
                <span>
                  {countInBeat !== null ? `Contando: ${countInBeat}...` : 'Contagem 1-2-3-4'}
                </span>
              </button>

              <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-zinc-200 dark:border-[#2A2438] px-2.5 py-1 bg-zinc-50 dark:bg-[#100D18] text-xs">
                <Repeat className="w-3.5 h-3.5 text-violet-500 mr-1" />
                <span className="text-zinc-500 dark:text-zinc-400 mr-1">Loop A-B:</span>
                <button
                  type="button"
                  onClick={() => {
                    const currentSec = isActiveLoopSong ? player.currentTimeSec : 0;
                    setLoopRange(currentSec, player.loopEndSec ?? null);
                    showToast(`Ponto A marcado em ${formatLoopTime(currentSec)}`);
                  }}
                  className="px-2 py-0.5 rounded-lg bg-white dark:bg-[#1B1728] border border-zinc-200 dark:border-[#2E2740] font-mono-chord font-semibold hover:border-violet-500 cursor-pointer"
                >
                  A: {isActiveLoopSong ? formatLoopTime(player.loopStartSec) : '--:--'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const start = isActiveLoopSong ? (player.loopStartSec ?? 0) : 0;
                    const end = isActiveLoopSong
                      ? Math.max(start + 4, player.currentTimeSec)
                      : start + 16;
                    setLoopRange(start, end);
                    showToast(`Loop A-B ativo: ${formatLoopTime(start)} → ${formatLoopTime(end)}`);
                  }}
                  className="px-2 py-0.5 rounded-lg bg-white dark:bg-[#1B1728] border border-zinc-200 dark:border-[#2E2740] font-mono-chord font-semibold hover:border-violet-500 cursor-pointer"
                >
                  B: {isActiveLoopSong ? formatLoopTime(player.loopEndSec) : '--:--'}
                </button>
                {(player.loopStartSec != null || player.loopEndSec != null) && (
                  <button
                    type="button"
                    onClick={() => setLoopRange(null, null)}
                    className="px-1.5 py-0.5 text-[11px] text-rose-500 hover:underline cursor-pointer"
                  >
                    Limpar
                  </button>
                )}
              </div>

              {/* Infinite Keyboard Pad Control */}
              <div className="inline-flex items-center rounded-xl border border-zinc-200 dark:border-[#2A2438] overflow-hidden">
                <button
                  type="button"
                  onClick={handleTogglePad}
                  aria-pressed={padPlaying}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    padPlaying
                      ? 'bg-emerald-600 text-white'
                      : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/5'
                  }`}
                  title="Tocar Pad infinito no teclado para acompanhamento"
                >
                  <Waves className="w-3.5 h-3.5" />
                  <span>
                    {padPlaying ? `PAD ativo (${effectivePadRoot})` : `PADs (${effectivePadRoot})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPadPanelOpen((v) => !v)}
                  aria-expanded={padPanelOpen}
                  aria-label="Configurar tom e textura do PAD"
                  title="Escolher tom, textura e volume do PAD"
                  className={`px-2 py-1.5 border-l transition-colors cursor-pointer ${
                    padPlaying
                      ? 'bg-emerald-700 border-emerald-500/40 text-white hover:bg-emerald-800'
                      : padPanelOpen
                      ? 'bg-violet-500/15 border-zinc-200 dark:border-[#2A2438] text-violet-600 dark:text-violet-300'
                      : 'border-zinc-200 dark:border-[#2A2438] text-zinc-500 dark:text-zinc-400 hover:text-violet-500'
                  }`}
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${padPanelOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Expanded Infinite Keyboard Pad Console */}
          {padPanelOpen && (
            <div className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleTogglePad}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap ${
                      padPlaying
                        ? 'bg-emerald-600 hover:bg-emerald-500'
                        : 'bg-violet-600 hover:bg-violet-500'
                    }`}
                  >
                    {padPlaying ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <PlayingBars tone="white" />
                        <span>Parar PAD ({effectivePadRoot})</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Ligar Infinite Pad ({effectivePadRoot})</span>
                      </>
                    )}
                  </button>

                  <div className="text-xs text-zinc-600 dark:text-zinc-300">
                    Pad contínuo em{' '}
                    <span className="font-mono-chord font-bold text-violet-600 dark:text-violet-400">
                      {effectivePadRoot}
                    </span>
                    {padCustomKey === null ? (
                      <span className="text-zinc-500 dark:text-zinc-400"> · seguindo tom da música</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          resetPadKey(defaultSongRoot);
                        }}
                        className="ml-1.5 text-violet-600 dark:text-violet-400 hover:underline font-medium cursor-pointer"
                      >
                        Usar tom da música ({defaultSongRoot})
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Pad Texture Selector */}
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-[#100D18] border border-zinc-200 dark:border-[#2A2438]">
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
                        onClick={() => {
                          setPadTexture(tex.id);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          padTexture === tex.id
                            ? 'bg-white dark:bg-[#231D34] text-violet-600 dark:text-violet-300 shadow-xs'
                            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                        }`}
                      >
                        {tex.label}
                      </button>
                    ))}
                  </div>

                  {/* Pad Volume Slider */}
                  <div className="flex items-center gap-2 min-w-[135px]">
                    <Volume2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <input
                      type="range"
                      min={10}
                      max={100}
                      value={Math.round(padVolume * 100)}
                      onChange={(e) => {
                        const nextVol = Number(e.target.value) / 100;
                        setPadVolume(nextVol);
                      }}
                      aria-label="Volume do PAD"
                      className="w-24 accent-violet-600 cursor-pointer"
                    />
                    <span className="text-[11px] font-mono-chord text-zinc-500 dark:text-zinc-400 w-8 text-right">
                      {Math.round(padVolume * 100)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* 12-Key Chromatic Selector for Infinite Pad */}
              <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5 pt-1 border-t border-zinc-100 dark:border-white/5">
                {CHROMATIC_KEY_OPTIONS.map((opt) => {
                  const isActive = noteToSemitone(effectivePadRoot) === opt.semitone;
                  const isSongKey = noteToSemitone(defaultSongRoot) === opt.semitone;
                  return (
                    <button
                      key={opt.major}
                      type="button"
                      onClick={() => handleSelectPadKey(opt.major)}
                      aria-pressed={isActive}
                      title={
                        isSongKey
                          ? `Tom da música (${opt.major})`
                          : `Tocar PAD contínuo em ${opt.major}`
                      }
                      className={`min-h-[36px] rounded-xl font-mono-chord text-xs font-bold transition-colors cursor-pointer ${
                        isActive
                          ? padPlaying
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-violet-600 text-white shadow-sm'
                          : isSongKey
                          ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/40 hover:bg-violet-500/25'
                          : 'bg-zinc-100 dark:bg-[#1D182B] text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/15 hover:text-violet-600 dark:hover:text-violet-300'
                      }`}
                    >
                      {opt.major}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Song Workspace Grid */}
      <div className={`no-print grid grid-cols-1 ${readingMode ? '' : 'xl:grid-cols-12'} gap-6 items-start`}>
        {/* Left / Main Sheet */}
        <div className={`${readingMode ? 'max-w-4xl mx-auto w-full' : 'xl:col-span-8'} min-w-0 space-y-6`}>
          {/* Vocal Guide Banner when Voz / Cantor is selected */}
          {isSingerMode && hasOfficialLyrics && (
            <section className="rounded-2xl border border-violet-500/35 bg-violet-500/10 p-4 sm:p-5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-600 dark:text-violet-300">
                  <Mic className="w-4 h-4" />
                  <span>{t.song.lyricsOnlyBadge}</span>
                </div>
                {arrangement?.vocalRange && (
                  <span className="text-xs font-mono-chord text-zinc-700 dark:text-zinc-300">
                    Extensão: {arrangement.vocalRange}
                  </span>
                )}
              </div>
              {arrangement?.vocalTips && (
                <p className="text-sm text-zinc-700 dark:text-zinc-200">{arrangement.vocalTips}</p>
              )}
            </section>
          )}

          {/* Chord Diagrams Strip (hidden in Lyrics-Only mode) */}
          {!lyricsOnly && hasOfficialLyrics && uniqueChords.length > 0 && (
            <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display font-bold text-sm text-zinc-900 dark:text-white">
                    {t.song.chordsStripTitle} ({t.instruments[instrument]})
                  </h2>
                  {activeCapo > 0 && (
                    <span className="text-xs font-mono-chord text-violet-600 dark:text-violet-400">
                      · Capo {activeCapo}ª casa (formas em {displayedShapeKey})
                    </span>
                  )}
                  {simplified && (
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      · Versão simplificada
                    </span>
                  )}
                </div>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {t.song.chordHoverHint}
                </span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {uniqueChords.map((chord) => (
                  <ChordDiagram
                    key={chord}
                    chord={chord}
                    instrument={instrument}
                    capo={activeCapo}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Instrument-Specific Arrangement Views */}
          {!lyricsOnly && hasOfficialLyrics && arrangement?.summary && (
            <div className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] px-5 py-3.5 text-sm text-zinc-600 dark:text-zinc-300">
              <span className="font-semibold text-zinc-900 dark:text-white mr-2">
                {t.instruments[instrument]}:
              </span>
              {arrangement.summary}
            </div>
          )}

          {!lyricsOnly && hasOfficialLyrics && arrangement?.keyboardTips && (
            <div className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
                {t.song.keyboardTitle}
              </div>
              <p className="text-sm text-zinc-700 dark:text-zinc-200">{arrangement.keyboardTips}</p>
            </div>
          )}

          {!lyricsOnly && hasOfficialLyrics && arrangement?.tablature && (
            <TablatureBlock
              title={t.song.tabTitle}
              content={arrangement.tablature}
              tuning={arrangement.tuning}
            />
          )}

          {!lyricsOnly && hasOfficialLyrics && arrangement?.basslineTab && (
            <TablatureBlock
              title={t.song.bassTitle}
              content={arrangement.basslineTab}
              tuning={arrangement.tuning}
            />
          )}

          {/* Complete Song Notes & Sheet Music (Available whenever toggled on, including for singers!) */}
          {showMelodyNotes && melodyStaffData && (
            <StaffRenderer
              title={melodyStaffData.title}
              notes={melodyStaffData.notes}
              bpm={song.bpm}
              transposeSteps={soundingSemitones}
              playLabel={t.song.playMelody}
              stopLabel={t.song.stopMelody}
              notesSubtitle={t.song.melodyNotesTitle}
              playbackRate={staffRate}
              onPlaybackRateChange={setStaffRate}
              isPro
            />
          )}

          {/* Complete Structured Lyrics (& Chords) OR Waiting State when official lyrics were not found */}
          <section
            ref={lyricsRef}
            className="print-sheet rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 sm:p-8"
          >
            {isFetchingDetails && !hasOfficialLyrics ? (
              <div className="py-10 flex flex-col items-center justify-center text-center gap-3 text-sm text-zinc-500 dark:text-zinc-400">
                <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
                <span>Buscando a letra oficial desta música...</span>
              </div>
            ) : showUnavailableLyricsState ? (
              <div className="py-10 px-4 text-center space-y-4 max-w-2xl mx-auto">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center mx-auto">
                  <Music className="w-6 h-6" />
                </div>
                <h2 className="font-display font-bold text-lg text-zinc-900 dark:text-white">
                  {song.youtubeId
                    ? 'Letra e notas ainda não disponíveis'
                    : 'Ainda não encontramos esta música'}
                </h2>
                <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {song.youtubeId || song.previewUrl
                    ? isVisitor
                      ? 'Ainda não encontramos a letra oficial desta música, mas você já pode ouvir a prévia de 30s no player ou fazer login para ouvir completa.'
                      : 'Ainda não encontramos a letra oficial nem as notas desta música, mas você já pode ouvir o áudio completo no player e adicioná-la às suas playlists.'
                    : 'Ainda não encontramos a letra oficial e as notas desta música no momento. Aguarde, em breve ela estará disponível aqui na Synora.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {(song.youtubeId || song.previewUrl) && (() => {
                    const isSongInPlayer = player.currentSongId === song.id;
                    const isSongPlayingNow = isSongInPlayer && player.isPlaying;
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          if (isSongInPlayer) togglePlayPause();
                          else playSong(song.id, { instrument, transpose: soundingSemitones });
                        }}
                        aria-pressed={isSongInPlayer}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                          isSongPlayingNow
                            ? 'bg-violet-500 ring-2 ring-violet-300 dark:ring-violet-400/70'
                            : 'bg-violet-600 hover:bg-violet-500'
                        }`}
                      >
                        {isSongPlayingNow ? (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            <PlayingBars tone="white" />
                            <span>Pausar música</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>
                              {isSongInPlayer
                                ? 'Continuar música'
                                : isVisitor
                                ? 'Ouvir prévia (30s)'
                                : 'Ouvir música'}
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => requestMissingSong(song.title, song.artistName)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer ${
                      song.youtubeId
                        ? 'border border-zinc-200 dark:border-[#2E2740] text-zinc-700 dark:text-zinc-200 hover:border-violet-500'
                        : 'bg-violet-600 hover:bg-violet-500 text-white'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Solicitar inclusão desta música</span>
                  </button>
                </div>
                <div className="pt-2">
                  <LyricsSearchPanel
                    songTitle={song.title}
                    artistName={song.artistName}
                    onSelectLyrics={(candidate) => applyCustomSongLyrics(song.id, candidate)}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {voiceSyncActive && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-800 dark:text-emerald-200">
                    <div className="flex items-center gap-2 min-w-0">
                      <Mic className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {voiceSnippet
                          ? `Ouvindo: “${voiceSnippet}”`
                          : 'Aguardando voz pelo microfone para alinhar a letra...'}
                      </span>
                    </div>
                    <select
                      value={voiceLang}
                      onChange={(e) => setVoiceLang(e.target.value as 'pt-BR' | 'en-US' | 'es-ES')}
                      aria-label="Idioma do reconhecimento de voz"
                      className="rounded-lg bg-white/80 dark:bg-[#171324] border border-emerald-500/30 px-2 py-1 text-[11px] font-semibold text-zinc-800 dark:text-zinc-100 focus:outline-none"
                    >
                      <option value="pt-BR">PT-BR</option>
                      <option value="en-US">EN</option>
                      <option value="es-ES">ES</option>
                    </select>
                  </div>
                )}

                <div
                  className={
                    splitColumns ? 'grid grid-cols-1 md:grid-cols-2 gap-8' : 'space-y-6'
                  }
                >
                  {song.sections.map((section) => (
                  <div key={section.id} className="space-y-2.5 break-inside-avoid">
                    <h3 className="font-display font-bold text-sm uppercase tracking-wider text-violet-600 dark:text-violet-400">
                      {section.label}
                    </h3>
                    <div className={lyricsOnly ? 'space-y-2.5' : 'space-y-2'}>
                      {section.lines.map((line, lIdx) => {
                        const lineKey = `${section.id}-${lIdx}`;
                        const isSyncedLine = activeSyncedLineKey === lineKey;
                        const timedEntry = syncTimeline.lines.find((item) => item.key === lineKey);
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
                            key={lIdx}
                            ref={(el) => {
                              pageLineRefs.current[lineKey] = el;
                            }}
                            onClick={() => {
                              if (canUseTimelineSync && timedEntry) {
                                seekTo(Math.max(0, Math.floor(timedEntry.resolvedTimeSec - syncOffsetSec)));
                              }
                            }}
                            className={`leading-snug rounded-xl px-2.5 -mx-2.5 py-1 transition-colors ${
                              isSyncedLine
                                ? 'bg-violet-500/12 dark:bg-violet-500/20'
                                : canUseTimelineSync
                                ? 'hover:bg-zinc-100/80 dark:hover:bg-white/5 cursor-pointer'
                                : ''
                            }`}
                          >
                            {chordLine && (
                              <InteractiveChordLine
                                line={chordLine}
                                instrument={instrument}
                                capo={activeCapo}
                              />
                            )}
                            <p
                              className={
                                lyricsOnly
                                  ? `text-base sm:text-lg font-medium leading-relaxed ${
                                      isSyncedLine
                                        ? 'text-violet-700 dark:text-violet-300 font-semibold'
                                        : 'text-zinc-900 dark:text-zinc-100'
                                    }`
                                  : `text-sm sm:text-base ${
                                      isSyncedLine
                                        ? 'text-violet-700 dark:text-violet-300 font-semibold'
                                        : 'text-zinc-800 dark:text-zinc-100'
                                    }`
                              }
                            >
                              {line.lyrics}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Sticky Panel: Full Video when logged in / 30s Preview card when logged out */}
        {!readingMode && (
          <aside className="no-print xl:col-span-4 min-w-0 space-y-4 xl:sticky xl:top-22">
            <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Youtube className="w-5 h-5 text-rose-500" />
                  <h2 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                    {isVisitor ? 'Prévia de Áudio' : t.song.videoTitle}
                  </h2>
                </div>
                <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  {isVisitor ? 'Prévia 30s' : t.song.videoPublicBadge}
                </span>
              </div>

              {isVisitor ? (
                <div className="rounded-xl border border-violet-500/25 bg-zinc-50 dark:bg-[#100D18] p-5 text-center space-y-3">
                  <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-200 leading-relaxed">
                    Sem login, você pode ouvir a <strong>prévia de 30s</strong> no player. Faça login para assistir ao vídeo e ouvir a música completa.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (player.currentSongId === song.id) togglePlayPause();
                        else playSong(song.id, { instrument, transpose: soundingSemitones });
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      {player.currentSongId === song.id && player.isPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Pausar prévia</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>Ouvir prévia (30s)</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-zinc-700 dark:text-zinc-200 hover:border-violet-500 text-xs font-semibold cursor-pointer"
                    >
                      <span>Fazer login</span>
                    </button>
                  </div>
                </div>
              ) : isFetchingDetails && !song.youtubeId ? (
                <div className="aspect-video w-full rounded-xl border border-zinc-200 dark:border-white/10 p-6 flex flex-col items-center justify-center text-center gap-2 text-xs text-zinc-500">
                  <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
                  <span>Buscando vídeo oficial no YouTube e letra completa...</span>
                </div>
              ) : song.youtubeId ? (
                <>
                  {!embedBlocked ? (
                    <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-zinc-200 dark:border-white/10">
                      <div
                        ref={inlineYtContainerRef}
                        className="w-full h-full"
                        aria-label={`${song.title} — YouTube`}
                      />
                    </div>
                  ) : (
                    <div className="aspect-video w-full rounded-xl border border-amber-500/35 bg-amber-500/10 p-5 flex flex-col items-center justify-center text-center">
                      <AlertTriangle className="w-7 h-7 text-amber-500 mb-2" />
                      <h3 className="font-display font-bold text-sm text-zinc-900 dark:text-white">
                        {t.song.videoBlockedTitle}
                      </h3>
                      <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1 max-w-xs">
                        {t.song.videoBlockedDesc}
                      </p>
                      <a
                        href={`https://www.youtube.com/watch?v=${song.youtubeId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
                      >
                        <span>{t.song.openYoutube}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <a
                      href={`https://www.youtube.com/watch?v=${song.youtubeId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline"
                    >
                      <span>{t.song.openYoutube}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    {song.youtubeId && (
                      <span className="text-[11px] font-medium text-violet-500">
                        Vídeo completo disponível no Player Integrado
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-zinc-200 dark:border-white/10 p-6 text-center text-xs text-zinc-500 space-y-2">
                  <p>Nenhum vídeo do YouTube encontrado automaticamente.</p>
                  <a
                    href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${song.artistName} ${song.title}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline"
                  >
                    <span>Pesquisar no YouTube</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </section>

            {/* Available Formats Overview for Current Instrument */}
            <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-4 sm:p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2">
                {t.song.availableFormatsLabel}
              </div>
              <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                {t.instruments[instrument]}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                {!hasOfficialLyrics
                  ? song.youtubeId || song.previewUrl
                    ? isVisitor
                      ? 'Prévia de 30s disponível (faça login para ouvir completa)'
                      : 'Áudio completo disponível (letra e cifra pendentes)'
                    : 'Aguardando letra e cifra oficial'
                  : arrangement
                  ? arrangement.availableFormats.map((f) => t.formats[f]).join(' · ')
                  : isSingerMode
                  ? t.formats.letra
                  : t.song.notRegisteredTitle}
              </p>
            </section>
          </aside>
        )}
      </div>

      {presentationMode && (
        <SongPresentationMode
          song={song}
          instrument={instrument}
          onSelectInstrument={handleSelectInstrument}
          transpose={transpose}
          onChangeTranspose={setTranspose}
          capo={capo}
          onChangeCapo={setCapo}
          isFrettedInstrument={isFrettedInstrument}
          activeCapo={activeCapo}
          capoSuggestion={capoSuggestion}
          displayedKey={displayedKey}
          displayedShapeKey={displayedShapeKey}
          shapePreferFlats={Boolean(shapePreferFlats)}
          songIsMinor={songIsMinor}
          activeKeySemitone={activeKeySemitone}
          soundingSemitones={soundingSemitones}
          chordShapeSemitones={chordShapeSemitones}
          simplified={simplified}
          onToggleSimplified={handleToggleSimplified}
          lyricsOnly={lyricsOnly}
          onToggleLyricsOnly={() => setLyricsOnly((v) => !v)}
          showMelodyNotes={showMelodyNotes}
          onToggleMelodyNotes={() => setShowMelodyNotes((v) => !v)}
          melodyStaffData={melodyStaffData}
          staffRate={staffRate}
          onChangeStaffRate={setStaffRate}
          splitColumns={splitColumns}
          onToggleSplitColumns={() => setSplitColumns((v) => !v)}
          autoScroll={autoScroll}
          onToggleAutoScroll={() => {
            setAutoScroll((v) => {
              const next = !v;
              if (next) setVoiceSyncActive(false);
              return next;
            });
          }}
          scrollSpeed={scrollSpeed}
          onChangeScrollSpeed={setScrollSpeed}
          syncOffsetSec={syncOffsetSec}
          syncTimeline={syncTimeline}
          activeSyncedLineIndex={activeSyncedLineIndex}
          voiceSyncActive={voiceSyncActive}
          voiceStatus={voiceStatus}
          voiceSnippet={voiceSnippet}
          voiceLang={voiceLang}
          onToggleVoiceSync={() => {
            setVoiceSyncActive((v) => {
              const next = !v;
              if (next) setAutoScroll(false);
              return next;
            });
          }}
          onChangeVoiceLang={setVoiceLang}
          metronomeOn={metronomeOn}
          metronomeBeat={metronomeBeat}
          onToggleMetronome={handleToggleMetronome}
          countInBeat={countInBeat}
          onStartCountIn={handleStartCountIn}
          padPlaying={padPlaying}
          padCustomKey={padCustomKey}
          effectivePadRoot={effectivePadRoot}
          defaultSongRoot={defaultSongRoot}
          padTexture={padTexture}
          padVolume={padVolume}
          onTogglePad={handleTogglePad}
          onSelectPadKey={handleSelectPadKey}
          onResetPadKey={() => {
            resetPadKey(defaultSongRoot);
          }}
          onChangePadTexture={(tex) => {
            setPadTexture(tex);
          }}
          onChangePadVolume={(vol) => {
            setPadVolume(vol);
          }}
          uniqueChords={uniqueChords}
          hasOfficialLyrics={hasOfficialLyrics}
          isFetchingDetails={isFetchingDetails}
          onClose={() => setPresentationMode(false)}
        />
      )}

      <PdfExportModal
        open={pdfModalOpen}
        songTitle={song.title}
        artistName={song.artistName}
        displayedKey={displayedKey}
        activeCapo={activeCapo}
        displayedShapeKey={displayedShapeKey}
        bpm={song.bpm}
        instrumentLabel={t.instruments[instrument]}
        hasChords={hasPrintChords}
        hasDiagrams={uniqueChords.length > 0}
        hasNotesOrTab={hasPrintNotesOrTab}
        initialOptions={pdfOptions}
        onClose={() => setPdfModalOpen(false)}
        onConfirm={handleConfirmExportPdf}
      />
    </div>
  );
};
