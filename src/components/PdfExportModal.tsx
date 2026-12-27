import React, { useEffect, useState } from 'react';
import { FileText, Music, Printer, X } from 'lucide-react';
import { acquireBodyScrollLock } from '../utils/scrollLock';

export interface PdfExportOptions {
  includeChords: boolean;
  includeDiagrams: boolean;
  includeNotes: boolean;
}

interface PdfExportModalProps {
  open: boolean;
  songTitle: string;
  artistName: string;
  displayedKey: string;
  activeCapo: number;
  displayedShapeKey: string;
  bpm: number;
  instrumentLabel: string;
  hasChords: boolean;
  hasDiagrams: boolean;
  hasNotesOrTab: boolean;
  initialOptions: PdfExportOptions;
  onClose: () => void;
  onConfirm: (options: PdfExportOptions) => void;
}

export const PdfExportModal: React.FC<PdfExportModalProps> = ({
  open,
  songTitle,
  artistName,
  displayedKey,
  activeCapo,
  displayedShapeKey,
  bpm,
  instrumentLabel,
  hasChords,
  hasDiagrams,
  hasNotesOrTab,
  initialOptions,
  onClose,
  onConfirm,
}) => {
  const [includeChords, setIncludeChords] = useState(initialOptions.includeChords);
  const [includeDiagrams, setIncludeDiagrams] = useState(initialOptions.includeDiagrams);
  const [includeNotes, setIncludeNotes] = useState(initialOptions.includeNotes);

  useEffect(() => {
    if (!open) return;
    setIncludeChords(hasChords && initialOptions.includeChords);
    setIncludeDiagrams(hasChords && hasDiagrams && initialOptions.includeDiagrams);
    setIncludeNotes(hasNotesOrTab && initialOptions.includeNotes);
  }, [
    open,
    hasChords,
    hasDiagrams,
    hasNotesOrTab,
    initialOptions.includeChords,
    initialOptions.includeDiagrams,
    initialOptions.includeNotes,
  ]);

  useEffect(() => {
    if (!open) return;
    return acquireBodyScrollLock();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const summaryParts = ['Letra'];
  if (hasChords && includeChords) summaryParts.push('Cifra');
  if (hasChords && includeChords && hasDiagrams && includeDiagrams) summaryParts.push('Diagramas');
  if (hasNotesOrTab && includeNotes) summaryParts.push('Notas / Partitura');

  return (
    <div
      className="no-print fixed inset-0 z-[75] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-export-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-[#2C253D] bg-white dark:bg-[#161322] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-zinc-200 dark:border-[#262038]">
          <div className="min-w-0">
            <h2
              id="pdf-export-title"
              className="font-display font-bold text-base text-zinc-900 dark:text-white flex items-center gap-2"
            >
              <Printer className="w-4 h-4 text-violet-500 shrink-0" />
              <span>Exportar PDF</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
              {songTitle} · {artistName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl border border-zinc-200 dark:border-[#262038] bg-zinc-50 dark:bg-[#110F1A] px-3.5 py-2.5 text-xs text-zinc-600 dark:text-zinc-300 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              Tom: <strong className="font-mono-chord text-zinc-900 dark:text-white">{displayedKey}</strong>
            </span>
            {activeCapo > 0 && (
              <span>
                · Capo {activeCapo}ª ({displayedShapeKey})
              </span>
            )}
            <span>· {bpm} BPM</span>
            <span>· {instrumentLabel}</span>
          </div>

          <div className="space-y-2.5">
            <label
              className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                hasChords
                  ? 'border-zinc-200 dark:border-[#2B243B] hover:border-violet-500/50 cursor-pointer'
                  : 'border-zinc-200/70 dark:border-[#221C30] opacity-55 cursor-not-allowed'
              }`}
            >
              <input
                type="checkbox"
                checked={hasChords && includeChords}
                disabled={!hasChords}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIncludeChords(checked);
                  if (!checked) setIncludeDiagrams(false);
                }}
                className="mt-0.5 h-4 w-4 accent-violet-600 rounded cursor-pointer disabled:cursor-not-allowed"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-violet-500" />
                  <span>Incluir cifra</span>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {hasChords
                    ? 'Exibe os acordes sobre a letra no tom e capotraste atuais.'
                    : 'Esta música ainda não possui cifras disponíveis.'}
                </p>
              </div>
            </label>

            {hasChords && hasDiagrams && (
              <label
                className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                  includeChords
                    ? 'border-zinc-200 dark:border-[#2B243B] hover:border-violet-500/50 cursor-pointer'
                    : 'border-zinc-200/70 dark:border-[#221C30] opacity-50 cursor-not-allowed'
                }`}
              >
                <input
                  type="checkbox"
                  checked={includeChords && includeDiagrams}
                  disabled={!includeChords}
                  onChange={(e) => setIncludeDiagrams(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-violet-600 rounded cursor-pointer disabled:cursor-not-allowed"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-zinc-900 dark:text-white">
                    Incluir lista de acordes e dicas
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Adiciona resumo dos acordes usados e orientações do instrumento.
                  </p>
                </div>
              </label>
            )}

            <label
              className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                hasNotesOrTab
                  ? 'border-zinc-200 dark:border-[#2B243B] hover:border-violet-500/50 cursor-pointer'
                  : 'border-zinc-200/70 dark:border-[#221C30] opacity-55 cursor-not-allowed'
              }`}
            >
              <input
                type="checkbox"
                checked={hasNotesOrTab && includeNotes}
                disabled={!hasNotesOrTab}
                onChange={(e) => setIncludeNotes(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-violet-600 rounded cursor-pointer disabled:cursor-not-allowed"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <Music className="w-3.5 h-3.5 text-violet-500" />
                  <span>Incluir notas e partitura</span>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {hasNotesOrTab
                    ? 'Inclui partitura melódica, notas solfejo e tablatura disponível.'
                    : 'Nenhuma partitura ou tablatura cadastrada para este instrumento.'}
                </p>
              </div>
            </label>
          </div>

          <div className="rounded-xl border border-zinc-200 dark:border-[#262038] bg-zinc-50 dark:bg-[#110F1A] px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src="/assets/aistudio/synora_simbolo_d2ceaddb.png"
                alt="Synora"
                className="w-5 h-5 rounded-md object-cover bg-[#0B0A12] shrink-0"
              />
              <span className="text-xs font-display font-bold tracking-wide text-zinc-900 dark:text-white">
                Synora
              </span>
            </div>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              Rodapé: Criado por Lucas Santos
            </span>
          </div>

          <div className="text-xs text-zinc-500 dark:text-zinc-400">
            Conteúdo do PDF:{' '}
            <strong className="text-zinc-800 dark:text-zinc-100">{summaryParts.join(' + ')}</strong>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-200 dark:border-[#262038] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() =>
              onConfirm({
                includeChords: hasChords && includeChords,
                includeDiagrams: hasChords && includeChords && hasDiagrams && includeDiagrams,
                includeNotes: hasNotesOrTab && includeNotes,
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Gerar PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
};
