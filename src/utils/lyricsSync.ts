import { SongSection } from '../types/studio';

export interface TimedLyricLine {
  key: string;
  sectionIndex: number;
  lineIndex: number;
  lyrics: string;
  resolvedTimeSec: number;
  estimatedEndSec: number;
  isExact: boolean;
}

export interface TimedLyricsTimeline {
  lines: TimedLyricLine[];
  isExactSynced: boolean;
  firstVocalTimeSec: number;
}

export interface SyncedLineState {
  activeLineIndex: number;
  isIntro: boolean;
  introRemainingSec: number;
  isInPause: boolean;
  pauseRemainingSec: number;
  pauseNextLineIndex: number;
  isOutro: boolean;
}

export function normalizeSyncText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenOverlapScore(a: string, b: string): number {
  const ta = a.split(' ').filter((w) => w.length >= 2);
  const tb = b.split(' ').filter((w) => w.length >= 2);
  if (ta.length === 0 || tb.length === 0) return 0;
  const setB = new Set(tb);
  let hits = 0;
  for (const w of ta) {
    if (setB.has(w)) hits += 1;
  }
  return hits / Math.max(ta.length, tb.length);
}

function estimateSungDurationSec(lyrics: string): number {
  const len = lyrics.trim().length;
  // Realistic sung cadence for a line (~0.11s/char, clamped to 3.2s..7.5s)
  return Math.round(Math.min(7.5, Math.max(3.2, len * 0.11 + 1.2)) * 100) / 100;
}

/**
 * Matches curated catalog lyrics against freshly fetched LRCLIB synced lines
 * so verified chord sheets also receive real vocal entry, pause gaps & line timestamps.
 */
export function attachSyncedTimestampsToSections(
  targetSections: SongSection[],
  syncedSections: SongSection[]
): SongSection[] {
  const syncedPool: Array<{ norm: string; timeSec: number }> = [];
  for (const sec of syncedSections) {
    for (const ln of sec.lines) {
      if (typeof ln.timeSec === 'number' && Number.isFinite(ln.timeSec)) {
        const norm = normalizeSyncText(ln.lyrics);
        if (norm) syncedPool.push({ norm, timeSec: ln.timeSec });
      }
    }
  }
  if (syncedPool.length === 0) return targetSections;

  let cursor = 0;
  return targetSections.map((sec) => ({
    ...sec,
    lines: sec.lines.map((ln) => {
      if (typeof ln.timeSec === 'number' && Number.isFinite(ln.timeSec)) {
        return ln;
      }
      const norm = normalizeSyncText(ln.lyrics);
      if (!norm) return ln;

      const maxLookahead = Math.min(syncedPool.length, cursor + 18);
      let bestMatchIdx = -1;
      let bestScore = 0;

      for (let i = cursor; i < maxLookahead; i++) {
        const candidate = syncedPool[i];
        if (
          candidate.norm === norm ||
          (norm.length >= 10 &&
            (candidate.norm.includes(norm) || norm.includes(candidate.norm)))
        ) {
          cursor = i + 1;
          return { ...ln, timeSec: candidate.timeSec };
        }
        const overlap = tokenOverlapScore(norm, candidate.norm);
        if (overlap >= 0.72 && overlap > bestScore) {
          bestScore = overlap;
          bestMatchIdx = i;
        }
      }

      if (bestMatchIdx >= 0) {
        cursor = bestMatchIdx + 1;
        return { ...ln, timeSec: syncedPool[bestMatchIdx].timeSec };
      }

      return ln;
    }),
  }));
}

export function buildTimedLyricsTimeline(
  sections: SongSection[],
  durationSec = 210
): TimedLyricsTimeline {
  const flat: Array<{
    key: string;
    sectionIndex: number;
    lineIndex: number;
    lyrics: string;
    rawTimeSec?: number;
  }> = [];

  sections.forEach((sec, sectionIndex) => {
    sec.lines.forEach((ln, lineIndex) => {
      flat.push({
        key: `${sec.id}-${lineIndex}`,
        sectionIndex,
        lineIndex,
        lyrics: ln.lyrics,
        rawTimeSec:
          typeof ln.timeSec === 'number' && Number.isFinite(ln.timeSec) && ln.timeSec >= 0
            ? ln.timeSec
            : undefined,
      });
    });
  });

  if (flat.length === 0) {
    return { lines: [], isExactSynced: false, firstVocalTimeSec: 0 };
  }

  const exactIndices = flat
    .map((item, idx) => (item.rawTimeSec !== undefined ? idx : -1))
    .filter((idx) => idx >= 0);

  const isExactSynced =
    exactIndices.length >= Math.min(flat.length, Math.max(2, Math.floor(flat.length * 0.4)));

  if (isExactSynced) {
    const firstExactIdx = exactIndices[0];
    const lastExactIdx = exactIndices[exactIndices.length - 1];
    const resolved: TimedLyricLine[] = flat.map((item, idx) => {
      let timeSec = item.rawTimeSec;
      if (timeSec === undefined) {
        if (idx < firstExactIdx) {
          const firstT = flat[firstExactIdx].rawTimeSec!;
          timeSec = Math.max(0, firstT - (firstExactIdx - idx) * 3.4);
        } else if (idx > lastExactIdx) {
          const lastT = flat[lastExactIdx].rawTimeSec!;
          timeSec = lastT + (idx - lastExactIdx) * 3.4;
        } else {
          let prevIdx = firstExactIdx;
          for (const ei of exactIndices) {
            if (ei < idx) prevIdx = ei;
            else break;
          }
          const nextIdx = exactIndices.find((ei) => ei > idx) ?? lastExactIdx;
          const prevT = flat[prevIdx].rawTimeSec!;
          const nextT = flat[nextIdx].rawTimeSec!;
          const span = nextT - prevT;
          const missingCount = Math.max(1, nextIdx - prevIdx);
          // Avoid stretching missing lines evenly across long instrumental solos/breaks
          if (span > missingCount * 6.5) {
            timeSec = Math.min(nextT - 2.5, prevT + (idx - prevIdx) * 3.8);
          } else {
            const ratio = (idx - prevIdx) / missingCount;
            timeSec = prevT + span * ratio;
          }
        }
      }

      const safeStart = Math.round(timeSec * 100) / 100;
      return {
        key: item.key,
        sectionIndex: item.sectionIndex,
        lineIndex: item.lineIndex,
        lyrics: item.lyrics,
        resolvedTimeSec: safeStart,
        estimatedEndSec: safeStart + estimateSungDurationSec(item.lyrics),
        isExact: item.rawTimeSec !== undefined,
      };
    });

    // Guarantee monotonically non-decreasing order and accurate line end bounds
    for (let i = 1; i < resolved.length; i++) {
      if (resolved[i].resolvedTimeSec < resolved[i - 1].resolvedTimeSec) {
        resolved[i].resolvedTimeSec = resolved[i - 1].resolvedTimeSec;
      }
    }
    for (let i = 0; i < resolved.length; i++) {
      const nextStart = i + 1 < resolved.length ? resolved[i + 1].resolvedTimeSec : undefined;
      if (nextStart !== undefined) {
        const gap = nextStart - resolved[i].resolvedTimeSec;
        if (gap <= 10) {
          // Continuous singing: hold highlight right until the next line enters
          resolved[i].estimatedEndSec = nextStart;
        } else {
          // Real pause/instrumental break: end the line after its natural sung cadence
          resolved[i].estimatedEndSec = Math.min(
            nextStart - 1.0,
            resolved[i].resolvedTimeSec + estimateSungDurationSec(resolved[i].lyrics)
          );
        }
      }
    }

    return {
      lines: resolved,
      isExactSynced: true,
      firstVocalTimeSec: resolved[0]?.resolvedTimeSec ?? 0,
    };
  }

  // Smart musical cadence estimation with natural section pauses when exact LRC is unavailable
  const safeDur = Math.max(45, durationSec || 210);
  const introSec = Math.min(20, Math.max(6, Math.round(safeDur * 0.085)));
  const outroSec = Math.min(18, Math.max(6, Math.round(safeDur * 0.065)));
  const vocalSpan = Math.max(20, safeDur - introSec - outroSec);

  const weights = flat.map((item, idx) => {
    const charWeight = Math.max(12, Math.min(68, item.lyrics.trim().length));
    const isNewSection = idx > 0 && item.sectionIndex !== flat[idx - 1].sectionIndex;
    return charWeight + (isNewSection ? 26 : 0);
  });
  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || flat.length;

  let accumWeight = 0;
  const estimatedLines: TimedLyricLine[] = flat.map((item, idx) => {
    const isNewSection = idx > 0 && item.sectionIndex !== flat[idx - 1].sectionIndex;
    const sectionBreathWeight = isNewSection ? 16 : 0;
    const startSec = introSec + ((accumWeight + sectionBreathWeight) / totalWeight) * vocalSpan;
    accumWeight += weights[idx];
    const safeStart = Math.round(startSec * 100) / 100;
    return {
      key: item.key,
      sectionIndex: item.sectionIndex,
      lineIndex: item.lineIndex,
      lyrics: item.lyrics,
      resolvedTimeSec: safeStart,
      estimatedEndSec: safeStart + estimateSungDurationSec(item.lyrics),
      isExact: false,
    };
  });

  for (let i = 0; i < estimatedLines.length - 1; i++) {
    const nextStart = estimatedLines[i + 1].resolvedTimeSec;
    const gap = nextStart - estimatedLines[i].resolvedTimeSec;
    if (gap <= 10.5) {
      estimatedLines[i].estimatedEndSec = nextStart;
    } else {
      estimatedLines[i].estimatedEndSec = Math.min(
        nextStart - 1.2,
        estimatedLines[i].resolvedTimeSec + estimateSungDurationSec(estimatedLines[i].lyrics)
      );
    }
  }

  return {
    lines: estimatedLines,
    isExactSynced: false,
    firstVocalTimeSec: estimatedLines[0]?.resolvedTimeSec ?? introSec,
  };
}

/**
 * Pause-aware line state resolver: respects intros, instrumental breaks / pauses,
 * and song outro so lyrics never drift blindly through silent or solo passages.
 */
export function findActiveSyncedLineState(
  timeline: TimedLyricsTimeline,
  effectiveTimeSec: number
): SyncedLineState {
  const { lines, firstVocalTimeSec } = timeline;
  if (lines.length === 0) {
    return {
      activeLineIndex: -1,
      isIntro: false,
      introRemainingSec: 0,
      isInPause: false,
      pauseRemainingSec: 0,
      pauseNextLineIndex: -1,
      isOutro: false,
    };
  }

  if (effectiveTimeSec < firstVocalTimeSec - 0.15) {
    return {
      activeLineIndex: -1,
      isIntro: true,
      introRemainingSec: Math.max(0, Math.ceil(firstVocalTimeSec - effectiveTimeSec)),
      isInPause: false,
      pauseRemainingSec: 0,
      pauseNextLineIndex: 0,
      isOutro: false,
    };
  }

  let lo = 0;
  let hi = lines.length - 1;
  let ans = 0;
  const target = effectiveTimeSec + 0.12;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].resolvedTimeSec <= target) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  const currentLine = lines[ans];
  const nextLine = ans + 1 < lines.length ? lines[ans + 1] : undefined;

  if (nextLine) {
    const gapToNext = nextLine.resolvedTimeSec - currentLine.resolvedTimeSec;
    if (gapToNext > 10 && effectiveTimeSec > currentLine.estimatedEndSec + 0.35) {
      return {
        activeLineIndex: -1,
        isIntro: false,
        introRemainingSec: 0,
        isInPause: true,
        pauseRemainingSec: Math.max(0, Math.ceil(nextLine.resolvedTimeSec - effectiveTimeSec)),
        pauseNextLineIndex: ans + 1,
        isOutro: false,
      };
    }
  } else if (effectiveTimeSec > currentLine.estimatedEndSec + 4.5) {
    return {
      activeLineIndex: -1,
      isIntro: false,
      introRemainingSec: 0,
      isInPause: false,
      pauseRemainingSec: 0,
      pauseNextLineIndex: -1,
      isOutro: true,
    };
  }

  return {
    activeLineIndex: ans,
    isIntro: false,
    introRemainingSec: 0,
    isInPause: false,
    pauseRemainingSec: 0,
    pauseNextLineIndex: -1,
    isOutro: false,
  };
}

export function findActiveSyncedLineIndex(
  timeline: TimedLyricsTimeline,
  effectiveTimeSec: number
): number {
  return findActiveSyncedLineState(timeline, effectiveTimeSec).activeLineIndex;
}
