import { TimedLyricLine, normalizeSyncText } from './lyricsSync';

export type VoiceListenerStatus = 'idle' | 'listening' | 'matched' | 'error' | 'unsupported';

export interface VoiceListenerMatch {
  lineIndex: number;
  lineKey: string;
  lyrics: string;
  confidence: number;
  heardSnippet: string;
}

export interface VoiceListenerCallbacks {
  onStatusChange: (status: VoiceListenerStatus, message?: string) => void;
  onTranscript: (snippet: string) => void;
  onMatch: (match: VoiceListenerMatch) => void;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string; confidence?: number };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

const STOP_WORDS = new Set([
  'a', 'o', 'e', 'de', 'do', 'da', 'em', 'um', 'uma', 'no', 'na', 'se', 'que',
  'os', 'as', 'por', 'para', 'com', 'eu', 'tu', 'ele', 'ela', 'nos', 'me', 'te',
  'the', 'and', 'to', 'of', 'in', 'is', 'it', 'i', 'you', 'my', 'me', 'on', 'at',
]);

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return Boolean(getSpeechRecognitionCtor());
}

function tokenizeForMatching(text: string): string[] {
  const norm = normalizeSyncText(text);
  if (!norm) return [];
  return norm.split(' ').filter(Boolean);
}

function bigrams(tokens: string[]): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i < tokens.length - 1; i++) {
    set.add(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return set;
}

function scoreTokensAgainstLine(heardTokens: string[], lineTokens: string[]): number {
  if (heardTokens.length === 0 || lineTokens.length === 0) return 0;

  const lineSet = new Set(lineTokens);
  const heardSet = new Set(heardTokens);

  let matchedWeight = 0;
  let lineTotalWeight = 0;
  for (const tok of lineTokens) {
    const w = STOP_WORDS.has(tok) || tok.length <= 2 ? 0.45 : 1.0;
    lineTotalWeight += w;
    if (heardSet.has(tok)) {
      matchedWeight += w;
    } else if (tok.length >= 5) {
      // Allow mild phonetic/recognition prefix drift (e.g. "agradecer"/"agradeco")
      const prefix = tok.slice(0, 4);
      if (heardTokens.some((ht) => ht.length >= 4 && ht.startsWith(prefix))) {
        matchedWeight += w * 0.65;
      }
    }
  }

  let recall = matchedWeight / Math.max(1, lineTotalWeight);

  // Check precision on recent tail so a very long spoken buffer doesn't falsely hit short lines
  const tail = heardTokens.slice(-Math.max(4, lineTokens.length + 2));
  const tailHits = tail.filter((t) => lineSet.has(t)).length;
  const tailPrecision = tailHits / Math.max(1, tail.length);

  // Ordered word-pair (bigram) bonus catches exact sung phrases cleanly
  const lineBg = bigrams(lineTokens);
  let bgHits = 0;
  if (lineBg.size > 0) {
    const heardBg = bigrams(heardTokens);
    heardBg.forEach((bg) => {
      if (lineBg.has(bg)) bgHits += 1;
    });
  }
  const bigramBonus = lineBg.size > 0 ? Math.min(0.28, (bgHits / lineBg.size) * 0.34) : 0;

  // Direct phrase containment bonus
  const heardStr = heardTokens.join(' ');
  const lineStr = lineTokens.join(' ');
  const phraseBonus =
    lineStr.length >= 8 && heardStr.includes(lineStr)
      ? 0.25
      : heardStr.length >= 10 && lineStr.includes(heardStr)
      ? 0.16
      : 0;

  // Avoid matching single common words on short lines
  if (tailHits < 2 && lineTokens.length >= 3 && phraseBonus === 0 && bgHits === 0) {
    recall *= 0.45;
  }

  return Math.min(1, recall * 0.62 + tailPrecision * 0.22 + bigramBonus + phraseBonus);
}

/**
 * Matches a rolling microphone transcript against song lyric lines.
 * Strongly favors the next few lines ahead so repeated choruses flow naturally,
 * while still allowing jumps anywhere in the song if the singer repeats or skips a section.
 */
export function matchTranscriptToLyricLine(
  transcript: string,
  lines: TimedLyricLine[],
  currentLineIndex: number
): VoiceListenerMatch | null {
  const allHeard = tokenizeForMatching(transcript);
  if (allHeard.length < 2 || lines.length === 0) return null;

  const recentHeard = allHeard.slice(-10);
  let bestIdx = -1;
  let bestWeighted = 0;
  let bestRaw = 0;

  const safeCurrent = currentLineIndex >= 0 ? currentLineIndex : -1;

  for (let i = 0; i < lines.length; i++) {
    const lineTokens = tokenizeForMatching(lines[i].lyrics);
    if (lineTokens.length === 0) continue;

    const rawScore = scoreTokensAgainstLine(recentHeard, lineTokens);
    if (rawScore < 0.36) continue;

    // Proximity boost keeps repeated choruses progressing smoothly instead of jumping randomly
    let proximityFactor = 1.0;
    if (safeCurrent >= 0) {
      const delta = i - safeCurrent;
      if (delta === 1 || delta === 2) proximityFactor = 1.24;
      else if (delta === 0) proximityFactor = 1.08;
      else if (delta >= 3 && delta <= 6) proximityFactor = 1.12;
      else if (delta < 0 && delta >= -4) proximityFactor = 0.96;
      else proximityFactor = 0.9;
    } else if (i <= 4) {
      proximityFactor = 1.15;
    }

    const weighted = rawScore * proximityFactor;
    if (weighted > bestWeighted) {
      bestWeighted = weighted;
      bestRaw = rawScore;
      bestIdx = i;
    }
  }

  // Require solid confidence before snapping (stricter for long jumps so stray noise never jumps)
  if (bestIdx < 0) return null;
  const isJump = safeCurrent >= 0 && Math.abs(bestIdx - safeCurrent) > 6;
  const threshold = isJump ? 0.62 : 0.44;
  if (bestRaw < threshold) return null;

  const line = lines[bestIdx];
  return {
    lineIndex: bestIdx,
    lineKey: line.key,
    lyrics: line.lyrics,
    confidence: Math.round(bestRaw * 100) / 100,
    heardSnippet: recentHeard.slice(-5).join(' '),
  };
}

export interface LyricsVoiceListenerController {
  start: (lang?: string) => boolean;
  stop: () => void;
  updateContext: (lines: TimedLyricLine[], currentLineIndex: number) => void;
  isRunning: () => boolean;
}

export function createLyricsVoiceListener(
  callbacks: VoiceListenerCallbacks
): LyricsVoiceListenerController {
  let recognition: SpeechRecognitionInstanceLike | null = null;
  let running = false;
  let manualStop = false;
  let linesRef: TimedLyricLine[] = [];
  let currentIdxRef = -1;
  let finalBuffer: string[] = [];
  let lastMatchedIdx = -1;
  let lastMatchedAtMs = 0;
  let restartTimer: number | null = null;
  let activeLang = 'pt-BR';

  const clearRestartTimer = () => {
    if (restartTimer !== null) {
      window.clearTimeout(restartTimer);
      restartTimer = null;
    }
  };

  const spawnInstance = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      running = false;
      callbacks.onStatusChange(
        'unsupported',
        'Seu navegador não suporta reconhecimento de voz pelo microfone. Use Chrome ou Edge.'
      );
      return false;
    }

    const rec = new Ctor();
    rec.lang = activeLang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 2;

    rec.onstart = () => {
      running = true;
      callbacks.onStatusChange('listening');
    };

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res?.[0]?.transcript?.trim() || '';
        if (!text) continue;
        if (res.isFinal) {
          finalBuffer.push(text);
          if (finalBuffer.length > 4) {
            finalBuffer = finalBuffer.slice(-4);
          }
        } else {
          interim += ` ${text}`;
        }
      }

      const combined = `${finalBuffer.slice(-2).join(' ')} ${interim}`.trim();
      if (!combined) return;

      const displayWords = combined.split(/\s+/).slice(-6).join(' ');
      callbacks.onTranscript(displayWords);

      const now = Date.now();
      const match = matchTranscriptToLyricLine(combined, linesRef, currentIdxRef);
      if (match) {
        const isDuplicateQuick =
          match.lineIndex === lastMatchedIdx && now - lastMatchedAtMs < 2400;
        if (!isDuplicateQuick) {
          lastMatchedIdx = match.lineIndex;
          lastMatchedAtMs = now;
          currentIdxRef = match.lineIndex;
          callbacks.onMatch(match);
          callbacks.onStatusChange('matched');
        }
      }
    };

    rec.onerror = (event) => {
      const code = event?.error || '';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        manualStop = true;
        running = false;
        clearRestartTimer();
        callbacks.onStatusChange(
          'error',
          'Permissão do microfone negada. Libere o microfone no navegador para comparar o canto com a letra.'
        );
      } else if (code === 'audio-capture') {
        manualStop = true;
        running = false;
        clearRestartTimer();
        callbacks.onStatusChange('error', 'Nenhum microfone encontrado neste dispositivo.');
      } else if (code === 'no-speech' || code === 'aborted') {
        // Silence/pause is expected during instrumental breaks — hold steady and keep listening
        callbacks.onStatusChange('listening');
      }
    };

    rec.onend = () => {
      recognition = null;
      if (manualStop) {
        running = false;
        return;
      }
      // Automatically restart after silent pauses so the listener stays alive across breaks
      clearRestartTimer();
      restartTimer = window.setTimeout(() => {
        if (!manualStop) {
          spawnInstance();
        }
      }, 280);
    };

    recognition = rec;
    try {
      rec.start();
      return true;
    } catch {
      running = false;
      callbacks.onStatusChange('error', 'Não foi possível iniciar o microfone agora.');
      return false;
    }
  };

  return {
    start: (lang = 'pt-BR') => {
      activeLang = lang;
      manualStop = false;
      finalBuffer = [];
      lastMatchedIdx = -1;
      lastMatchedAtMs = 0;
      clearRestartTimer();
      if (recognition) {
        try {
          recognition.stop();
        } catch {
          // ignore
        }
        recognition = null;
      }
      return spawnInstance();
    },
    stop: () => {
      manualStop = true;
      running = false;
      clearRestartTimer();
      if (recognition) {
        try {
          recognition.stop();
        } catch {
          // ignore
        }
        recognition = null;
      }
      finalBuffer = [];
      callbacks.onStatusChange('idle');
    },
    updateContext: (lines, currentLineIndex) => {
      linesRef = lines;
      currentIdxRef = currentLineIndex;
    },
    isRunning: () => running,
  };
}
