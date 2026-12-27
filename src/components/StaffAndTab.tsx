import React, { useEffect, useState } from 'react';
import { Play, Square, Volume2 } from 'lucide-react';
import { StaffNote } from '../types/studio';
import { audioEngine } from '../utils/audioEngine';
import { transposeNote } from '../utils/chords';

const PITCH_TO_STEP: Record<string, number> = {
  C4: 0,
  'C#4': 0,
  Db4: 1,
  D4: 1,
  'D#4': 1,
  Eb4: 2,
  E4: 2,
  F4: 3,
  'F#4': 3,
  Gb4: 4,
  G4: 4,
  'G#4': 4,
  Ab4: 5,
  A4: 5,
  'A#4': 5,
  Bb4: 6,
  B4: 6,
  C5: 7,
  'C#5': 7,
  Db5: 8,
  D5: 8,
  'D#5': 8,
  Eb5: 9,
  E5: 9,
  F5: 10,
  'F#5': 10,
  Gb5: 11,
  G5: 11,
  'G#5': 11,
  A5: 12,
};

const SOLFEGE_MAP: Record<string, string> = {
  C: 'Dó',
  'C#': 'Dó♯',
  Db: 'Ré♭',
  D: 'Ré',
  'D#': 'Ré♯',
  Eb: 'Mi♭',
  E: 'Mi',
  F: 'Fá',
  'F#': 'Fá♯',
  Gb: 'Sol♭',
  G: 'Sol',
  'G#': 'Sol♯',
  Ab: 'Lá♭',
  A: 'Lá',
  'A#': 'Lá♯',
  Bb: 'Si♭',
  B: 'Si',
};

function transposeStaffPitch(pitch: string, semitones: number): string {
  if (semitones === 0) return pitch;
  const match = pitch.match(/^([A-G][#b]?)(\d)$/);
  if (!match) return pitch;
  const [, note, octStr] = match;
  const transposed = transposeNote(note, semitones);
  const baseSemi = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].indexOf(
    transposed.replace('Db', 'C#').replace('Eb', 'D#').replace('Gb', 'F#').replace('Ab', 'G#').replace('Bb', 'A#')
  );
  const origIdx = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].indexOf(
    note.replace('Db', 'C#').replace('Eb', 'D#').replace('Gb', 'F#').replace('Ab', 'G#').replace('Bb', 'A#')
  );
  let oct = Number(octStr);
  if (origIdx >= 0 && baseSemi >= 0) {
    const rawSum = origIdx + semitones;
    if (rawSum >= 12) oct += Math.floor(rawSum / 12);
    else if (rawSum < 0) oct += Math.floor(rawSum / 12);
  }
  return `${transposed}${Math.max(4, Math.min(5, oct))}`;
}

export function getSolfegeName(pitch: string): string {
  const noteOnly = pitch.replace(/\d+$/, '');
  return SOLFEGE_MAP[noteOnly] || noteOnly;
}

export const StaffRenderer: React.FC<{
  title?: string;
  notes: StaffNote[];
  bpm?: number;
  transposeSteps?: number;
  playLabel?: string;
  stopLabel?: string;
  notesSubtitle?: string;
  playbackRate?: number;
  onPlaybackRateChange?: (rate: number) => void;
  isPro?: boolean;
  onRequestPro?: () => void;
}> = ({
  title,
  notes,
  bpm = 80,
  transposeSteps = 0,
  playLabel = 'Ouvir notas',
  stopLabel = 'Parar',
  notesSubtitle = 'Notas da melodia (clique em qualquer nota para ouvir)',
  playbackRate,
  onPlaybackRateChange,
  isPro = true,
}) => {
  const [activeNoteIdx, setActiveNoteIdx] = useState<number | null>(null);
  const [playingMelody, setPlayingMelody] = useState(false);
  const [internalRate, setInternalRate] = useState<number>(1);
  const activeRate = playbackRate ?? internalRate;

  const transposedNotes = notes.map((n) => ({
    ...n,
    pitch: transposeStaffPitch(n.pitch, transposeSteps),
  }));

  useEffect(() => {
    return () => {
      audioEngine.stopMelody();
    };
  }, []);

  const handleSelectRate = (rate: number) => {
    if (onPlaybackRateChange) {
      onPlaybackRateChange(rate);
    } else {
      setInternalRate(rate);
    }
  };

  const handleToggleMelody = () => {
    if (playingMelody) {
      audioEngine.stopMelody();
      setPlayingMelody(false);
      setActiveNoteIdx(null);
      return;
    }
    setPlayingMelody(true);
    const effectiveBpm = Math.max(30, Math.round(bpm * activeRate));
    audioEngine.playMelody(transposedNotes, effectiveBpm, (idx) => {
      setActiveNoteIdx(idx);
      if (idx === null) setPlayingMelody(false);
    });
  };

  const width = Math.max(540, transposedNotes.length * 60 + 96);
  const height = 148;
  const topLineY = 34; // F5
  const lineGap = 11;

  const stepToY = (step: number) => topLineY + (10 - step) * (lineGap / 2);

  return (
    <div className="rounded-2xl border border-zinc-200 dark:border-[#2A2438] bg-white dark:bg-[#161320] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {title && (
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {title}
            </div>
          )}
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{notesSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="no-print inline-flex items-center gap-1 rounded-xl border border-zinc-200 dark:border-[#2A2438] p-1 bg-zinc-50 dark:bg-[#100D18]">
            {[0.5, 0.75, 1, 1.25].map((rate) => {
              const selected = activeRate === rate;
              return (
                <button
                  key={rate}
                  type="button"
                  onClick={() => handleSelectRate(rate)}
                  title={`Velocidade ${rate}x`}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-mono-chord font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-violet-600 text-white'
                      : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/10'
                  }`}
                >
                  <span>{rate}x</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleToggleMelody}
            className={`no-print inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              playingMelody
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-violet-600 hover:bg-violet-500 text-white'
            }`}
          >
            {playingMelody ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playingMelody ? stopLabel : playLabel}</span>
          </button>
        </div>
      </div>

      {/* Staff SVG */}
      <div className="overflow-x-auto pb-1">
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="min-w-[520px]">
          {[0, 1, 2, 3, 4].map((idx) => (
            <line
              key={idx}
              x1={16}
              y1={topLineY + idx * lineGap}
              x2={width - 16}
              y2={topLineY + idx * lineGap}
              stroke="currentColor"
              strokeWidth={1.1}
              className="text-zinc-300 dark:text-zinc-600"
            />
          ))}

          <text
            x={24}
            y={topLineY + 37}
            fontSize={44}
            fill="currentColor"
            className="text-violet-600 dark:text-violet-400 select-none"
          >
            𝄞
          </text>

          <text
            x={58}
            y={topLineY + 19}
            fontSize={14}
            fontWeight={700}
            fill="currentColor"
            className="text-zinc-700 dark:text-zinc-300 font-mono-chord"
          >
            4
          </text>
          <text
            x={58}
            y={topLineY + 39}
            fontSize={14}
            fontWeight={700}
            fill="currentColor"
            className="text-zinc-700 dark:text-zinc-300 font-mono-chord"
          >
            4
          </text>

          {transposedNotes.map((n, idx) => {
            const step = PITCH_TO_STEP[n.pitch] ?? 6;
            const x = 98 + idx * 56;
            const y = stepToY(step);
            const isHollow = n.duration === 'h' || n.duration === 'w';
            const hasStem = n.duration !== 'w';
            const stemUp = step < 6;
            const hasSharp = n.pitch.includes('#');
            const hasFlat = n.pitch.includes('b');
            const isActive = activeNoteIdx === idx;

            return (
              <g
                key={`${n.pitch}-${idx}`}
                onClick={() => {
                  setActiveNoteIdx(idx);
                  audioEngine.playNote(n.pitch, 0.7);
                }}
                className="cursor-pointer"
              >
                {step <= 0 && (
                  <line
                    x1={x - 10}
                    y1={stepToY(0)}
                    x2={x + 10}
                    y2={stepToY(0)}
                    stroke="currentColor"
                    strokeWidth={1.2}
                    className="text-zinc-500"
                  />
                )}

                {hasSharp && (
                  <text
                    x={x - 16}
                    y={y + 4}
                    fontSize={13}
                    fill="currentColor"
                    className="text-amber-500 font-bold"
                  >
                    ♯
                  </text>
                )}

                {hasFlat && (
                  <text
                    x={x - 15}
                    y={y + 4}
                    fontSize={13}
                    fill="currentColor"
                    className="text-amber-500 font-bold"
                  >
                    ♭
                  </text>
                )}

                <ellipse
                  cx={x}
                  cy={y}
                  rx={6.4}
                  ry={4.6}
                  transform={`rotate(-18 ${x} ${y})`}
                  fill={isActive ? '#8B5CF6' : isHollow ? 'transparent' : 'currentColor'}
                  stroke="currentColor"
                  strokeWidth={1.9}
                  className={
                    isActive
                      ? 'text-violet-400'
                      : 'text-zinc-900 dark:text-zinc-100'
                  }
                />

                {hasStem && (
                  <line
                    x1={stemUp ? x + 5.4 : x - 5.4}
                    y1={y}
                    x2={stemUp ? x + 5.4 : x - 5.4}
                    y2={stemUp ? y - 28 : y + 28}
                    stroke="currentColor"
                    strokeWidth={1.5}
                    className={
                      isActive ? 'text-violet-400' : 'text-zinc-800 dark:text-zinc-200'
                    }
                  />
                )}

                <text
                  x={x}
                  y={height - 28}
                  textAnchor="middle"
                  fontSize={10}
                  fill="currentColor"
                  className={`font-mono-chord font-semibold ${
                    isActive ? 'text-amber-400' : 'text-violet-600 dark:text-violet-400'
                  }`}
                >
                  {n.pitch}
                </text>
                {n.lyric && (
                  <text
                    x={x}
                    y={height - 11}
                    textAnchor="middle"
                    fontSize={10.5}
                    fill="currentColor"
                    className="text-zinc-600 dark:text-zinc-300"
                  >
                    {n.lyric}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Solfège + Cipher Note Grid */}
      <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 gap-2 pt-2 border-t border-zinc-100 dark:border-white/5">
        {transposedNotes.map((n, idx) => {
          const isActive = activeNoteIdx === idx;
          return (
            <button
              key={`btn-${idx}`}
              type="button"
              onClick={() => {
                setActiveNoteIdx(idx);
                audioEngine.playNote(n.pitch, 0.7);
              }}
              className={`px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                isActive
                  ? 'border-violet-500 bg-violet-500/15'
                  : 'border-zinc-200 dark:border-[#262038] bg-zinc-50 dark:bg-[#1B1728] hover:border-violet-500/60'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono-chord text-xs font-bold text-violet-600 dark:text-violet-400">
                  {n.pitch}
                </span>
                <Volume2 className="w-3 h-3 text-zinc-400" />
              </div>
              <div className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                {getSolfegeName(n.pitch)}
              </div>
              {n.lyric && (
                <div className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                  {n.lyric}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const TablatureBlock: React.FC<{ title: string; content: string; tuning?: string }> = ({
  title,
  content,
  tuning,
}) => {
  return (
    <div className="rounded-2xl border border-zinc-200 dark:border-[#2A2438] bg-white dark:bg-[#161320] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {title}
        </span>
        {tuning && (
          <span className="text-xs font-mono-chord text-violet-600 dark:text-violet-400">{tuning}</span>
        )}
      </div>
      <pre className="font-mono-chord text-xs sm:text-[13px] leading-relaxed text-zinc-800 dark:text-zinc-200 overflow-x-auto whitespace-pre py-1">
        {content}
      </pre>
    </div>
  );
};

export const PrintStaffBlock: React.FC<{
  title?: string;
  notes: StaffNote[];
  transposeSteps?: number;
}> = ({ title, notes, transposeSteps = 0 }) => {
  const transposedNotes = notes.map((n) => ({
    ...n,
    pitch: transposeStaffPitch(n.pitch, transposeSteps),
  }));

  if (transposedNotes.length === 0) return null;

  const width = Math.max(540, transposedNotes.length * 52 + 88);
  const height = 132;
  const topLineY = 28;
  const lineGap = 10;
  const stepToY = (step: number) => topLineY + (10 - step) * (lineGap / 2);

  return (
    <div
      style={{
        border: '1px solid #d4d4d8',
        borderRadius: 10,
        padding: 12,
        background: '#ffffff',
        color: '#09090b',
        breakInside: 'avoid',
      }}
    >
      {title && (
        <div
          style={{
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: '#52525b',
            marginBottom: 8,
          }}
        >
          {title}
        </div>
      )}
      <svg
        width="100%"
        viewBox={`0 0 ${width} ${height}`}
        style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
      >
        {[0, 1, 2, 3, 4].map((idx) => (
          <line
            key={idx}
            x1={14}
            y1={topLineY + idx * lineGap}
            x2={width - 14}
            y2={topLineY + idx * lineGap}
            stroke="#a1a1aa"
            strokeWidth={1}
          />
        ))}
        <text x={20} y={topLineY + 34} fontSize={40} fill="#6d28d9">
          𝄞
        </text>
        <text x={52} y={topLineY + 17} fontSize={13} fontWeight={700} fill="#27272a">
          4
        </text>
        <text x={52} y={topLineY + 35} fontSize={13} fontWeight={700} fill="#27272a">
          4
        </text>
        {transposedNotes.map((n, idx) => {
          const step = PITCH_TO_STEP[n.pitch] ?? 6;
          const x = 88 + idx * 48;
          const y = stepToY(step);
          const isHollow = n.duration === 'h' || n.duration === 'w';
          const hasStem = n.duration !== 'w';
          const stemUp = step < 6;
          const hasSharp = n.pitch.includes('#');
          const hasFlat = n.pitch.includes('b');
          return (
            <g key={`${n.pitch}-${idx}`}>
              {step <= 0 && (
                <line
                  x1={x - 9}
                  y1={stepToY(0)}
                  x2={x + 9}
                  y2={stepToY(0)}
                  stroke="#52525b"
                  strokeWidth={1.1}
                />
              )}
              {hasSharp && (
                <text x={x - 14} y={y + 4} fontSize={12} fontWeight={700} fill="#b45309">
                  ♯
                </text>
              )}
              {hasFlat && (
                <text x={x - 13} y={y + 4} fontSize={12} fontWeight={700} fill="#b45309">
                  ♭
                </text>
              )}
              <ellipse
                cx={x}
                cy={y}
                rx={5.8}
                ry={4.2}
                transform={`rotate(-18 ${x} ${y})`}
                fill={isHollow ? '#ffffff' : '#18181b'}
                stroke="#18181b"
                strokeWidth={1.7}
              />
              {hasStem && (
                <line
                  x1={stemUp ? x + 5 : x - 5}
                  y1={y}
                  x2={stemUp ? x + 5 : x - 5}
                  y2={stemUp ? y - 24 : y + 24}
                  stroke="#18181b"
                  strokeWidth={1.3}
                />
              )}
              <text
                x={x}
                y={height - 24}
                textAnchor="middle"
                fontSize={9.5}
                fontWeight={700}
                fill="#5b21b6"
                fontFamily="monospace"
              >
                {n.pitch.replace(/\d+$/, '')}
              </text>
              <text
                x={x}
                y={height - 10}
                textAnchor="middle"
                fontSize={8.5}
                fill="#52525b"
              >
                {getSolfegeName(n.pitch)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

