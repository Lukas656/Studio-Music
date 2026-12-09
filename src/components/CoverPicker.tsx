import React, { useRef, useState } from 'react';
import { Camera, RotateCcw } from 'lucide-react';
import { compressImageToDataUrl } from '../utils/image';
import { SafeArtwork } from './Artwork';

interface CoverPickerProps {
  value?: string;
  onChange: (nextValue: string) => void;
  alt: string;
  initials?: string;
  accentColor?: string;
  variant?: 'music' | 'artist' | 'playlist';
  label?: string;
  compact?: boolean;
}

export const CoverPicker: React.FC<CoverPickerProps> = ({
  value,
  onChange,
  alt,
  initials = 'ST',
  accentColor = '#7C3AED',
  variant = 'playlist',
  label = 'Capa (opcional)',
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('Selecione uma imagem válida (JPG, PNG ou WebP).');
      e.target.value = '';
      return;
    }
    try {
      const dataUrl = await compressImageToDataUrl(file, 320);
      onChange(dataUrl);
    } catch {
      setError('Não foi possível processar esta imagem.');
    }
    e.target.value = '';
  };

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      {!compact && (
        <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
          {label}
        </label>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <SafeArtwork
          src={value || undefined}
          alt={alt}
          initials={initials}
          accentColor={accentColor}
          variant={variant}
          className={compact ? 'w-12 h-12 shrink-0' : 'w-14 h-14 shrink-0'}
        />

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-violet-500 transition-colors cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 text-violet-500" />
            <span>{value ? 'Trocar capa' : 'Escolher capa'}</span>
          </button>

          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] text-xs text-zinc-500 hover:text-rose-500 hover:border-rose-500/40 transition-colors cursor-pointer"
              title="Voltar ao padrão"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Padrão</span>
            </button>
          )}
        </div>
      </div>
      {error && <p className="text-[11px] text-rose-500">{error}</p>}
    </div>
  );
};
