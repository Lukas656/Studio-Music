import { SongSection } from '../types/studio';

export interface TimedLyricLine {
  key: string;
  sectionIndex: number;
  lineIndex: number;
  lyrics: string;
  resolvedTimeSec: number;
  isExact: boolean;
}

export interface TimedLyricsTimeline {
  lines: TimedLyricLine[];
  isExactSynced: boolean;
  firstVocalTimeSec: number;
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

/**
 * Matches curated catalog lyrics against freshly fetched LRCLIB synced lines
 * so verified chord sheets also receive real vocal entry & line timestamps.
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

      const maxLookahead = Math.min(syncedPool.length, cursor + 10);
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
          timeSec = Math.max(0, firstT - (firstExactIdx - idx) * 3.2);
        } else if (idx > lastExactIdx) {
          const lastT = flat[lastExactIdx].rawTimeSec!;
          timeSec = lastT + (idx - lastExactIdx) * 3.2;
        } else {
          let prevIdx = firstExactIdx;
          for (const ei of exactIndices) {
            if (ei < idx) prevIdx = ei;
            else break;
          }
          const nextIdx = exactIndices.find((ei) => ei > idx) ?? lastExactIdx;
          const prevT = flat[prevIdx].rawTimeSec!;
          const nextT = flat[nextIdx].rawTimeSec!;
          const ratio = (idx - prevIdx) / Math.max(1, nextIdx - prevIdx);
          timeSec = prevT + (nextT - prevT) * ratio;
        }
      }

      return {
        key: item.key,
        sectionIndex: item.sectionIndex,
        lineIndex: item.lineIndex,
        lyrics: item.lyrics,
        resolvedTimeSec: Math.round(timeSec * 100) / 100,
        isExact: item.rawTimeSec !== undefined,
      };
    });

    // Guarantee monotonically non-decreasing order
    for (let i = 1; i < resolved.length; i++) {
      if (resolved[i].resolvedTimeSec < resolved[i - 1].resolvedTimeSec) {
        resolved[i].resolvedTimeSec = resolved[i - 1].resolvedTimeSec;
      }
    }

    return {
      lines: resolved,
      isExactSynced: true,
      firstVocalTimeSec: resolved[0]?.resolvedTimeSec ?? 0,
    };
  }

  // Smart musical cadence estimation when exact LRC timestamps are unavailable
  const safeDur = Math.max(45, durationSec || 210);
  const introSec = Math.min(18, Math.max(6, Math.round(safeDur * 0.08)));
  const outroSec = Math.min(16, Math.max(5, Math.round(safeDur * 0.06)));
  const vocalSpan = Math.max(20, safeDur - introSec - outroSec);

  const weights = flat.map((item, idx) => {
    const charWeight = Math.max(12, Math.min(68, item.lyrics.trim().length));
    const isNewSection = idx > 0 && item.sectionIndex !== flat[idx - 1].sectionIndex;
    return charWeight + (isNewSection ? 16 : 0);
  });
  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || flat.length;

  let accumWeight = 0;
  const estimatedLines: TimedLyricLine[] = flat.map((item, idx) => {
    const startSec = introSec + (accumWeight / totalWeight) * vocalSpan;
    accumWeight += weights[idx];
    return {
      key: item.key,
      sectionIndex: item.sectionIndex,
      lineIndex: item.lineIndex,
      lyrics: item.lyrics,
      resolvedTimeSec: Math.round(startSec * 100) / 100,
      isExact: false,
    };
  });

  return {
    lines: estimatedLines,
    isExactSynced: false,
    firstVocalTimeSec: estimatedLines[0]?.resolvedTimeSec ?? introSec,
  };
}

export function findActiveSyncedLineIndex(
  timeline: TimedLyricsTimeline,
  effectiveTimeSec: number
): number {
  const { lines, firstVocalTimeSec } = timeline;
  if (lines.length === 0) return -1;
  if (effectiveTimeSec < firstVocalTimeSec - 0.15) return -1;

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
  return ans;
}
