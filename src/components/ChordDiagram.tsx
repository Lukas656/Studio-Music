import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Volume2, X } from 'lucide-react';
import { InstrumentType } from '../types/studio';
import {
  getCavaquinhoVoicing,
  getGuitarVoicing,
  getKeyboardVoicing,
  transposeChord,
  transposeNote,
} from '../utils/chords';
import { audioEngine } from '../utils/audioEngine';

interface ChordDiagramProps {
  chord: string;
  instrument: InstrumentType;
  compact?: boolean;
  capo?: number;
}

interface InlineChordTokenProps {
  chord: string;
  instrument: InstrumentType;
  capo?: number;
  darkStage?: boolean;
}

const STRING_NAMES_GUITAR = ['E', 'A', 'D', 'G', 'B', 'e'];
const STRING_NAMES_CAV = ['D', 'G', 'B', 'D'];

function useChordVoicingData(chord: string, instrument: InstrumentType, capo: number) {
  const isKeyboard = instrument === 'teclado';
  const isCavaquinho = instrument === 'cavaquinho';
  const effectiveCapo = !isKeyboard ? Math.max(0, capo) : 0;
  const soundingChord = effectiveCapo > 0 ? transposeChord(chord, effectiveCapo) : chord;

  const guitarData = !isKeyboard && !isCavaquinho ? getGuitarVoicing(chord) : null;
  const cavData = isCavaquinho ? getCavaquinhoVoicing(chord) : null;
  const keyData = isKeyboard ? getKeyboardVoicing(chord) : null;

  const frets = guitarData?.frets || cavData?.frets || [];
  const baseFret = guitarData?.baseFret || cavData?.baseFret || 1;
  const numStrings = isCavaquinho ? 4 : 6;
  const notes = guitarData?.notes || cavData?.notes || keyData?.notes || [];
  const detailText = guitarData?.description || cavData?.description || keyData?.inversionLabel || '';

  return {
    isKeyboard,
    isCavaquinho,
    effectiveCapo,
    soundingChord,
    guitarData,
    cavData,
    keyData,
    frets,
    baseFret,
    numStrings,
    notes,
    detailText,
  };
}

const ChordVisualSvg: React.FC<{
  chord: string;
  instrument: InstrumentType;
  capo: number;
  large?: boolean;
}> = ({ chord, instrument, capo, large = false }) => {
  const {
    isKeyboard,
    isCavaquinho,
    effectiveCapo,
    guitarData,
    keyData,
    frets,
    baseFret,
    numStrings,
  } = useChordVoicingData(chord, instrument, capo);

  if (isKeyboard) {
    const activeKeys = new Set(keyData?.keys.map((k) => k % 12) || []);
    const whiteIndices = [0, 2, 4, 5, 7, 9, 11];
    const blackMap: Array<{ semi: number; afterWhite: number }> = [
      { semi: 1, afterWhite: 0 },
      { semi: 3, afterWhite: 1 },
      { semi: 6, afterWhite: 3 },
      { semi: 8, afterWhite: 4 },
      { semi: 10, afterWhite: 5 },
    ];
    const width = large ? 140 : 96;
    const height = large ? 76 : 54;
    const kw = width / 7;

    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {whiteIndices.map((semi, i) => {
          const active = activeKeys.has(semi);
          return (
            <rect
              key={semi}
              x={i * kw + 0.5}
              y={1}
              width={kw - 1}
              height={height - 2}
              rx={2}
              className={
                active
                  ? 'fill-violet-500 stroke-violet-700'
                  : 'fill-white dark:fill-zinc-200 stroke-zinc-300 dark:stroke-zinc-600'
              }
              strokeWidth={1}
            />
          );
        })}
        {blackMap.map(({ semi, afterWhite }) => {
          const active = activeKeys.has(semi);
          return (
            <rect
              key={semi}
              x={(afterWhite + 1) * kw - kw * 0.32}
              y={1}
              width={kw * 0.64}
              height={height * 0.6}
              rx={1.5}
              className={active ? 'fill-amber-400 stroke-amber-600' : 'fill-zinc-900 stroke-zinc-700'}
              strokeWidth={1}
            />
          );
        })}
      </svg>
    );
  }

  const width = large ? 142 : 98;
  const height = large ? 142 : 100;
  const padX = large ? 24 : 17;
  const padY = large ? 26 : 20;
  const gridW = width - padX * 2;
  const gridH = height - padY - 14;
  const fretCount = 4;
  const displayedBaseFret = baseFret > 1 ? baseFret + effectiveCapo : 1;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      {/* Top nut or capo bar when baseFret === 1 */}
      {baseFret <= 1 ? (
        effectiveCapo > 0 ? (
          <g>
            {/* Amber visual capo clamp across all strings */}
            <rect
              x={padX - 5}
              y={padY - 3}
              width={gridW + 10}
              height={6}
              rx={3}
              className="fill-amber-400 stroke-amber-600 dark:stroke-amber-300"
              strokeWidth={0.9}
            />
            <text
              x={padX - 8}
              y={padY + 2.5}
              textAnchor="end"
              fontSize={large ? 9.5 : 7.8}
              fontFamily="JetBrains Mono, monospace"
              fill="currentColor"
              className="text-amber-600 dark:text-amber-400 font-bold"
            >
              {effectiveCapo}ª
            </text>
          </g>
        ) : (
          <line
            x1={padX}
            y1={padY}
            x2={padX + gridW}
            y2={padY}
            stroke="currentColor"
            strokeWidth={3.2}
            className="text-zinc-800 dark:text-zinc-100"
          />
        )
      ) : (
        <g>
          {effectiveCapo > 0 && (
            <text
              x={padX + gridW / 2}
              y={padY - 11}
              textAnchor="middle"
              fontSize={large ? 8.5 : 7}
              fontFamily="JetBrains Mono, monospace"
              fill="currentColor"
              className="text-amber-600 dark:text-amber-400 font-bold"
            >
              Capo {effectiveCapo}ª
            </text>
          )}
          <text
            x={padX - 7}
            y={padY + gridH / fretCount / 1.4}
            textAnchor="end"
            fontSize={large ? 9.5 : 8}
            fontFamily="JetBrains Mono, monospace"
            fill="currentColor"
            className="text-violet-500 font-bold"
          >
            {displayedBaseFret}ª
          </text>
        </g>
      )}

      {/* Horizontal frets */}
      {Array.from({ length: fretCount + 1 }).map((_, f) => {
        const y = padY + (gridH / fretCount) * f;
        return (
          <line
            key={f}
            x1={padX}
            y1={y}
            x2={padX + gridW}
            y2={y}
            stroke="currentColor"
            strokeWidth={1}
            className="text-zinc-300 dark:text-zinc-700"
          />
        );
      })}

      {/* Vertical strings */}
      {Array.from({ length: numStrings }).map((_, s) => {
        const x = padX + (gridW / (numStrings - 1)) * s;
        return (
          <line
            key={s}
            x1={x}
            y1={padY}
            x2={x}
            y2={padY + gridH}
            stroke="currentColor"
            strokeWidth={1.1}
            className="text-zinc-400 dark:text-zinc-600"
          />
        );
      })}

      {/* Barre indicator if present */}
      {guitarData?.barreFret && (
        <rect
          x={padX - 4}
          y={padY + ((guitarData.barreFret - (baseFret > 1 ? baseFret - 1 : 0)) - 0.5) * (gridH / fretCount) - 5}
          width={gridW + 8}
          height={10}
          rx={5}
          className="fill-violet-600/85"
        />
      )}

      {/* Finger markers, open strings (o), muted strings (x) */}
      {frets.slice(0, numStrings).map((fretVal, s) => {
        const x = padX + (gridW / (numStrings - 1)) * s;
        if (fretVal === 'x') {
          return (
            <text
              key={s}
              x={x}
              y={padY - (effectiveCapo > 0 && baseFret <= 1 ? 8 : 6)}
              textAnchor="middle"
              fontSize={large ? 10 : 8}
              fill="currentColor"
              className="text-zinc-400 dark:text-zinc-500 font-mono-chord"
            >
              x
            </text>
          );
        }
        if (fretVal === 0) {
          return (
            <circle
              key={s}
              cx={x}
              cy={padY - (effectiveCapo > 0 && baseFret <= 1 ? 10 : 8)}
              r={large ? 3.2 : 2.5}
              fill="none"
              stroke="currentColor"
              strokeWidth={1.3}
              className={
                effectiveCapo > 0
                  ? 'text-amber-500 dark:text-amber-400'
                  : 'text-violet-500 dark:text-violet-400'
              }
            />
          );
        }

        const relFret = baseFret > 1 ? fretVal - baseFret + 1 : fretVal;
        if (relFret < 1 || relFret > fretCount) return null;
        const y = padY + (relFret - 0.5) * (gridH / fretCount);
        const isRoot = s === frets.findIndex((v) => v !== 'x');

        return (
          <circle
            key={s}
            cx={x}
            cy={y}
            r={large ? 5.2 : 4}
            className={isRoot ? 'fill-amber-400 stroke-amber-600' : 'fill-violet-600 dark:fill-violet-500'}
          />
        );
      })}

      {/* String names footer */}
      {large &&
        (isCavaquinho ? STRING_NAMES_CAV : STRING_NAMES_GUITAR).map((sn, idx) => {
          const x = padX + (gridW / (numStrings - 1)) * idx;
          return (
            <text
              key={idx}
              x={x}
              y={height - 2}
              textAnchor="middle"
              fontSize={8}
              fill="currentColor"
              className="text-zinc-400 font-mono-chord"
            >
              {sn}
            </text>
          );
        })}
    </svg>
  );
};

const ChordDetailPopoverContent: React.FC<{
  chord: string;
  instrument: InstrumentType;
  capo: number;
  onClose?: () => void;
}> = ({ chord, instrument, capo, onClose }) => {
  const {
    isKeyboard,
    isCavaquinho,
    effectiveCapo,
    soundingChord,
    notes,
    detailText,
  } = useChordVoicingData(chord, instrument, capo);

  const instrumentLabel = isKeyboard ? 'teclado' : isCavaquinho ? 'cavaquinho' : 'violão';

  return (
    <>
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="min-w-0">
          <span className="font-mono-chord text-base font-bold text-violet-600 dark:text-violet-400">
            {chord}
          </span>
          {effectiveCapo > 0 && soundingChord !== chord && (
            <span className="ml-1.5 text-[11px] font-mono-chord text-zinc-500 dark:text-zinc-400">
              (soa {soundingChord})
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              audioEngine.playChord(soundingChord);
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-300 hover:underline cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>Ouvir</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              aria-label="Fechar diagrama do acorde"
              className="p-0.5 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {effectiveCapo > 0 && (
        <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 text-center mb-1">
          Capotraste na {effectiveCapo}ª casa
        </div>
      )}

      <div className="flex justify-center py-1">
        <ChordVisualSvg chord={chord} instrument={instrument} capo={effectiveCapo} large />
      </div>

      <div className="mt-1.5 text-[11px] text-zinc-600 dark:text-zinc-300 text-center flex flex-wrap items-center justify-center gap-1">
        <span>Notas ({instrumentLabel}):</span>
        {notes.map((note, idx) => {
          const soundingNote = effectiveCapo > 0 ? transposeNote(note, effectiveCapo) : note;
          return (
            <button
              key={`${note}-${idx}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                audioEngine.playNote(soundingNote, 1.15);
              }}
              title={
                effectiveCapo > 0 && soundingNote !== note
                  ? `Forma ${note} · Soa ${soundingNote} com capo na ${effectiveCapo}ª casa`
                  : `Ouvir nota ${soundingNote}`
              }
              className="font-mono-chord font-semibold px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-600 dark:text-violet-300 hover:bg-violet-600 hover:text-white transition-colors cursor-pointer"
            >
              {soundingNote}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 text-center mt-1">{detailText}</p>
    </>
  );
};

export const ChordDiagram: React.FC<ChordDiagramProps> = ({
  chord,
  instrument,
  compact = false,
  capo = 0,
}) => {
  const [openPopover, setOpenPopover] = useState(false);
  const { soundingChord } = useChordVoicingData(chord, instrument, capo);

  return (
    <div
      className="relative group"
      onMouseEnter={() => setOpenPopover(true)}
      onMouseLeave={() => setOpenPopover(false)}
    >
      <button
        type="button"
        onClick={() => {
          audioEngine.playChord(soundingChord);
          setOpenPopover((v) => !v);
        }}
        className={`flex flex-col items-center justify-between rounded-xl border border-zinc-200 dark:border-[#2A2438] bg-white dark:bg-[#171422] hover:border-violet-500/70 transition-colors cursor-pointer ${
          compact ? 'px-2.5 py-2 min-w-[96px]' : 'px-3 py-2.5 min-w-[110px]'
        }`}
      >
        <div className="w-full flex items-center justify-between gap-1 mb-1">
          <span className="font-mono-chord font-bold text-sm text-violet-600 dark:text-violet-400">{chord}</span>
          <Volume2 className="w-3.5 h-3.5 text-zinc-400 group-hover:text-violet-500 transition-colors" />
        </div>
        <div className="flex items-center justify-center">
          <ChordVisualSvg chord={chord} instrument={instrument} capo={capo} />
        </div>
      </button>

      {/* Hover / Tap Popover with enlarged chord details */}
      {openPopover && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 z-40 w-60 rounded-xl border border-zinc-200 dark:border-[#342C47] bg-white dark:bg-[#1C1829] p-3 shadow-xl pointer-events-auto">
          <ChordDetailPopoverContent chord={chord} instrument={instrument} capo={capo} />
        </div>
      )}
    </div>
  );
};

export const InlineChordToken: React.FC<InlineChordTokenProps> = ({
  chord,
  instrument,
  capo = 0,
  darkStage = false,
}) => {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const [isHovered, setIsHovered] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [coords, setCoords] = useState<{ left: number; top?: number; bottom?: number } | null>(null);

  const isOpen = isHovered || isPinned;
  const { soundingChord } = useChordVoicingData(chord, instrument, capo);

  const cancelScheduledClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleHoverClose = () => {
    cancelScheduledClose();
    closeTimerRef.current = window.setTimeout(() => {
      setIsHovered(false);
    }, 130);
  };

  const updateCoords = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popoverWidth = 244;
    const left = Math.min(
      window.innerWidth - popoverWidth - 12,
      Math.max(12, rect.left + rect.width / 2 - popoverWidth / 2)
    );
    if (rect.top > 290) {
      setCoords({ left, bottom: window.innerHeight - rect.top + 8 });
    } else {
      setCoords({ left, top: rect.bottom + 8 });
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    updateCoords();

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setIsPinned(false);
      setIsHovered(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsPinned(false);
        setIsHovered(false);
      }
    };

    const handleScroll = () => {
      setIsPinned(false);
      setIsHovered(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', updateCoords);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', updateCoords);
    };
  }, [isOpen, updateCoords]);

  useEffect(() => {
    return () => cancelScheduledClose();
  }, []);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onMouseEnter={() => {
          cancelScheduledClose();
          updateCoords();
          setIsHovered(true);
        }}
        onMouseLeave={scheduleHoverClose}
        onFocus={() => {
          updateCoords();
          setIsHovered(true);
        }}
        onBlur={() => setIsHovered(false)}
        onClick={() => {
          audioEngine.playChord(soundingChord);
          updateCoords();
          setIsPinned((prev) => !prev);
        }}
        title={
          capo > 0 && soundingChord !== chord
            ? `Ver e ouvir ${chord} (soa como ${soundingChord} com capo na ${capo}ª casa)`
            : `Ver e ouvir ${chord}`
        }
          className={`inline p-0 m-0 border-0 bg-transparent align-baseline font-mono-chord font-bold transition-colors cursor-pointer ${
            isOpen
              ? 'text-amber-500 dark:text-amber-400 underline'
              : darkStage
              ? 'text-violet-300 hover:text-amber-300 hover:underline'
              : 'text-violet-600 dark:text-violet-400 hover:text-amber-500 dark:hover:text-amber-400 hover:underline'
          }`}
      >
        {chord}
      </button>

      {isOpen &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            onMouseEnter={() => {
              cancelScheduledClose();
              setIsHovered(true);
            }}
            onMouseLeave={scheduleHoverClose}
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              ...(coords.top !== undefined ? { top: `${coords.top}px` } : {}),
              ...(coords.bottom !== undefined ? { bottom: `${coords.bottom}px` } : {}),
            }}
            className={`${darkStage ? 'dark ' : ''}z-[70] w-60 rounded-xl border border-zinc-200 dark:border-[#342C47] bg-white dark:bg-[#1C1829] p-3 shadow-2xl pointer-events-auto`}
          >
            <ChordDetailPopoverContent
              chord={chord}
              instrument={instrument}
              capo={capo}
              onClose={() => {
                setIsPinned(false);
                setIsHovered(false);
              }}
            />
          </div>,
          document.body
        )}
    </>
  );
};
