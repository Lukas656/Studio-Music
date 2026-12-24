import React, { useCallback, useEffect, useState } from 'react';
import { Check, Loader2, Search, X } from 'lucide-react';
import { LyricsSearchCandidate, searchAlternativeLyrics } from '../services/musicApi';

interface LyricsSearchPanelProps {
  songTitle: string;
  artistName: string;
  onSelectLyrics: (candidate: LyricsSearchCandidate) => void;
  darkStage?: boolean;
  defaultOpen?: boolean;
}

function formatDurationShort(sec?: number): string {
  if (!sec || sec <= 0) return '';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function cleanInitialTitle(raw: string): string {
  return raw
    .replace(/\s*[\(\[](?:Ao Vivo|Live|Remastered|Acoustic|Acústico|Deluxe|Version|Versão|feat\.?|ft\.?)[^)\]]*[\)\]]/gi, '')
    .replace(/\s*[-–—]\s*(?:Ao Vivo|Live|Acoustic|Acústico|Remastered|Radio Edit).*$/gi, '')
    .replace(/\s+(?:feat\.?|ft\.?)\s+.*$/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export const LyricsSearchPanel: React.FC<LyricsSearchPanelProps> = ({
  songTitle,
  artistName,
  onSelectLyrics,
  darkStage = false,
  defaultOpen = false,
}) => {
  const cleanedTitle = cleanInitialTitle(songTitle) || songTitle;
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState(cleanedTitle);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [results, setResults] = useState<LyricsSearchCandidate[]>([]);

  useEffect(() => {
    const nextTitle = cleanInitialTitle(songTitle) || songTitle;
    setQuery(nextTitle);
    setResults([]);
    setHasSearched(false);
  }, [songTitle, artistName]);

  const runSearch = useCallback(
    async (rawQuery: string, opts?: { title?: string; artist?: string }) => {
      const q = rawQuery.trim();
      if (q.length < 2) return;
      setLoading(true);
      setHasSearched(true);
      try {
        const items = await searchAlternativeLyrics(q, opts);
        setResults(items);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const handleOpen = () => {
    setOpen(true);
    if (!hasSearched && cleanedTitle.length >= 2) {
      void runSearch(cleanedTitle);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={handleOpen}
        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
          darkStage
            ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
            : 'border-violet-500/40 bg-violet-600/10 text-violet-700 dark:text-violet-300 hover:bg-violet-600 hover:text-white'
        }`}
      >
        <Search className="w-3.5 h-3.5" />
        <span>Pesquisar letra</span>
      </button>
    );
  }

  return (
    <div
      className={`w-full max-w-xl mx-auto text-left rounded-2xl border p-4 sm:p-5 space-y-3.5 ${
        darkStage
          ? 'border-white/15 bg-[#1B1924] text-white'
          : 'border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#181426] text-zinc-900 dark:text-white'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display font-bold text-sm sm:text-base">
            Pesquisar letra alternativa
          </h3>
          <p
            className={`text-xs mt-0.5 ${
              darkStage ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            Busque pelo nome da música ou por outro artista, banda ou versão.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
            darkStage
              ? 'text-zinc-400 hover:text-white hover:bg-white/10'
              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-white/10'
          }`}
          aria-label="Fechar busca de letra"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search
            className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
              darkStage ? 'text-zinc-400' : 'text-zinc-400'
            }`}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ex.: nome da música ou outro artista"
            aria-label="Pesquisar letra por música ou artista"
            className={`w-full pl-9 pr-3 py-2 rounded-xl border text-sm focus:outline-none focus:border-violet-500 ${
              darkStage
                ? 'bg-[#242131] border-white/15 text-white placeholder:text-zinc-500'
                : 'bg-white dark:bg-[#110F1A] border-zinc-300 dark:border-[#322A46] text-zinc-900 dark:text-white placeholder:text-zinc-400'
            }`}
          />
        </div>
        <button
          type="submit"
          disabled={loading || query.trim().length < 2}
          className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shrink-0 cursor-pointer"
        >
          {loading ? 'Buscando...' : 'Buscar'}
        </button>
      </form>

      <div className="flex flex-wrap gap-2 text-[11px]">
        <button
          type="button"
          onClick={() => {
            setQuery(cleanedTitle);
            void runSearch(cleanedTitle);
          }}
          className={`px-2.5 py-1 rounded-lg border font-medium cursor-pointer transition-colors ${
            darkStage
              ? 'border-white/15 text-zinc-300 hover:bg-white/10 hover:text-white'
              : 'border-zinc-200 dark:border-[#2E2740] text-zinc-600 dark:text-zinc-300 hover:border-violet-500'
          }`}
        >
          Só o nome da música
        </button>
        {artistName && (
          <button
            type="button"
            onClick={() => {
              const combined = `${cleanedTitle} ${artistName}`.trim();
              setQuery(combined);
              void runSearch(combined, { title: cleanedTitle, artist: artistName });
            }}
            className={`px-2.5 py-1 rounded-lg border font-medium cursor-pointer transition-colors ${
              darkStage
                ? 'border-white/15 text-zinc-300 hover:bg-white/10 hover:text-white'
                : 'border-zinc-200 dark:border-[#2E2740] text-zinc-600 dark:text-zinc-300 hover:border-violet-500'
            }`}
          >
            {cleanedTitle} · {artistName}
          </button>
        )}
      </div>

      {loading ? (
        <div
          className={`py-6 flex items-center justify-center gap-2 text-xs ${
            darkStage ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <Loader2 className="w-4 h-4 animate-spin text-violet-500" />
          <span>Procurando letras em outras versões e artistas...</span>
        </div>
      ) : hasSearched && results.length === 0 ? (
        <p
          className={`py-4 text-center text-xs ${
            darkStage ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          Nenhuma letra encontrada para “{query.trim()}”. Tente apenas parte do nome ou outra banda/cantor.
        </p>
      ) : results.length > 0 ? (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
          {results.map((item) => (
            <div
              key={item.id}
              className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                darkStage
                  ? 'border-white/10 bg-white/[0.04]'
                  : 'border-zinc-200 dark:border-[#2D2640] bg-white dark:bg-[#13101D]'
              }`}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-display font-semibold text-sm truncate">
                    {item.trackName}
                  </span>
                  {item.lyricsSynced && (
                    <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wide">
                      Sincronizada
                    </span>
                  )}
                </div>
                <p
                  className={`text-xs truncate ${
                    darkStage ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {item.artistName}
                  {item.albumName ? ` · ${item.albumName}` : ''}
                  {item.durationSec ? ` · ${formatDurationShort(item.durationSec)}` : ''}
                </p>
                {item.previewLines.length > 0 && (
                  <p
                    className={`text-[11px] italic line-clamp-2 ${
                      darkStage ? 'text-zinc-300/80' : 'text-zinc-600 dark:text-zinc-300/80'
                    }`}
                  >
                    {item.previewLines.join(' / ')}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  onSelectLyrics(item);
                  setOpen(false);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Usar esta letra</span>
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
};
