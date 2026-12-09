import React, { useEffect, useState } from 'react';
import { Disc3, Music2 } from 'lucide-react';

interface SafeArtworkProps {
  src?: string;
  alt: string;
  initials?: string;
  accentColor?: string;
  className?: string;
  shape?: 'square' | 'circle' | 'banner';
  variant?: 'music' | 'artist' | 'playlist';
}

export const SafeArtwork: React.FC<SafeArtworkProps> = ({
  src,
  alt,
  initials = 'ST',
  accentColor = '#7C3AED',
  className = '',
  shape = 'square',
  variant = 'music',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const radiusClass =
    shape === 'circle' ? 'rounded-full' : shape === 'banner' ? 'rounded-2xl' : 'rounded-xl';

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`object-cover bg-zinc-900 ${radiusClass} ${className}`}
      />
    );
  }

  return (
    <div
      className={`relative overflow-hidden flex items-center justify-center select-none border border-black/10 dark:border-white/10 ${radiusClass} ${className}`}
      style={{
        background: `radial-gradient(circle at 25% 20%, ${accentColor}cc, #151221 85%)`,
      }}
      aria-label={alt}
    >
      {/* Subtle geometric vinyl rings */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle, transparent 28%, rgba(255,255,255,0.22) 29%, transparent 30%, transparent 48%, rgba(255,255,255,0.14) 49%, transparent 50%)',
        }}
      />
      <div className="relative z-10 flex flex-col items-center justify-center text-white">
        {variant === 'artist' ? (
          <span className="font-display font-bold tracking-tight text-sm sm:text-base drop-shadow-sm">
            {initials}
          </span>
        ) : variant === 'playlist' ? (
          <Disc3 className="w-5 h-5 opacity-90" />
        ) : (
          <Music2 className="w-5 h-5 opacity-90" />
        )}
      </div>
    </div>
  );
};
