import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { InstrumentType } from '../types/studio';
import { getCavaquinhoVoicing, getGuitarVoicing, getKeyboardVoicing } from '../utils/chords';
import { audioEngine } from '../utils/audioEngine';

interface ChordDiagramProps {
  chord: string;
  instrument: InstrumentType;
  compact?: boolean;
}

const STRING_NAMES_GUITAR = ['E', 'A', 'D', 'G', 'B', 'e'];
const STRING_NAMES_CAV = ['D', 'G', 'B', 'D'];

export const ChordDiagram: React.FC<ChordDiagramProps> = ({ chord, instrument, compact = false }) => {
  const [openPopover, setOpenPopover] = useState(false);

  const isKeyboard = instrument === 'teclado';
  const isCavaquinho = instrument === 'cavaquinho';

  const guitarData = !isKeyboard && !isCavaquinho ? getGuitarVoicing(chord) : null;
  const cavData = isCavaquinho ? getCavaquinhoVoicing(chord) : null;
  const keyData = isKeyboard ? getKeyboardVoicing(chord) : null;

  const frets = guitarData?.frets || cavData?.frets || [];
  const baseFret = guitarData?.baseFret || cavData?.baseFret || 1;
  const numStrings = isCavaquinho ? 4 : 6;
  const notes = guitarData?.notes || cavData?.notes || keyData?.notes || [];
  const detailText = guitarData?.description || cavData?.description || keyData?.inversionLabel || '';

  const renderFretboardSvg = (large = false) => {
    const width = large ? 132 : 92;
    const height = large ? 136 : 96;
    const padX = large ? 20 : 14;
    const padY = large ? 24 : 18;
    const gridW = width - padX * 2;
    const gridH = height - padY - 14;
    const fretCount = 4;

    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
        {/* Top nut if baseFret === 1 */}
        {baseFret <= 1 ? (
          <line
            x1={padX}
            y1={padY}
            x2={padX + gridW}
            y2={padY}
            stroke="currentColor"
            strokeWidth={3.2}
            className="text-zinc-800 dark:text-zinc-100"
          />
        ) : (
          <text
            x={padX - 11}
            y={padY + gridH / fretCount / 1.4}
            fontSize={large ? 10 : 8}
            fontFamily="JetBrains Mono, monospace"
            fill="currentColor"
            className="text-violet-500 font-bold"
          >
            {baseFret}ª
          </text>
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
                y={padY - 6}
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
                cy={padY - 8}
                r={large ? 3.2 : 2.5}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.3}
                className="text-violet-500 dark:text-violet-400"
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

  const renderKeyboardSvg = (large = false) => {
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
  };

  return (
    <div
      className="relative group"
      onMouseEnter={() => setOpenPopover(true)}
      onMouseLeave={() => setOpenPopover(false)}
    >
      <button
        type="button"
        onClick={() => {
          audioEngine.playChord(chord);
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
          {isKeyboard ? renderKeyboardSvg(false) : renderFretboardSvg(false)}
        </div>
      </button>

      {/* Hover / Tap Popover with enlarged chord details */}
      {openPopover && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 z-40 w-52 rounded-xl border border-zinc-200 dark:border-[#342C47] bg-white dark:bg-[#1C1829] p-3 shadow-xl pointer-events-auto">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-mono-chord text-base font-bold text-violet-600 dark:text-violet-400">{chord}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                audioEngine.playChord(chord);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-300 hover:underline cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Ouvir
            </button>
          </div>
          <div className="flex justify-center py-1">
            {isKeyboard ? renderKeyboardSvg(true) : renderFretboardSvg(true)}
          </div>
          <div className="mt-1.5 text-[11px] text-zinc-600 dark:text-zinc-300 text-center flex flex-wrap items-center justify-center gap-1">
            <span>Notas (violão):</span>
            {notes.map((note, idx) => (
              <button
                key={`${note}-${idx}`}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  audioEngine.playNote(note, 1.15);
                }}
                title={`Ouvir nota ${note} no violão`}
                className="font-mono-chord font-semibold px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-600 dark:text-violet-300 hover:bg-violet-600 hover:text-white transition-colors cursor-pointer"
              >
                {note}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 text-center mt-1">{detailText}</p>
        </div>
      )}
    </div>
  );
};
