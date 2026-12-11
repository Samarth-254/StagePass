import { useState } from 'react';
import { EventCategory } from '../../types/event';
import { resolveImageUrl } from '../../utils/format';

const CATEGORY_POSTER_STYLES: Record<
  EventCategory,
  { gradient: string; accent: string; label: string }
> = {
  concert: {
    gradient: 'from-rose-600 via-red-500 to-orange-500',
    accent: 'bg-amber-300/30',
    label: 'LIVE MUSIC',
  },
  conference: {
    gradient: 'from-sky-600 via-blue-600 to-cyan-600',
    accent: 'bg-cyan-200/30',
    label: 'SUMMIT',
  },
  sports: {
    gradient: 'from-emerald-600 via-teal-600 to-green-700',
    accent: 'bg-lime-300/30',
    label: 'MATCH DAY',
  },
  theatre: {
    gradient: 'from-amber-600 via-orange-600 to-rose-700',
    accent: 'bg-yellow-200/30',
    label: 'STAGE',
  },
};

interface EventArtworkProps {
  category: EventCategory;
  imageUrl?: string | null;
  alt?: string;
  className?: string;
}

export function EventArtwork({ category, imageUrl, alt = '', className = '' }: EventArtworkProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedSrc = resolveImageUrl(imageUrl);
  const style = CATEGORY_POSTER_STYLES[category];

  if (resolvedSrc && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-slate-200 ${className}`}>
        <img
          src={resolvedSrc}
          alt={alt}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`relative overflow-hidden bg-gradient-to-br ${style.gradient} ${className}`}
    >
      <div
        className={`absolute -right-8 -top-8 h-32 w-32 rounded-full ${style.accent} blur-2xl transition-transform duration-500 group-hover:scale-125`}
      />
      <div
        className={`absolute -bottom-8 -left-6 h-28 w-28 rounded-full ${style.accent} blur-2xl`}
      />

      <svg
        className="absolute inset-0 h-full w-full opacity-15"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id={`dots-${category}`} width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.2" fill="white" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#dots-${category})`} />
      </svg>

      <div className="absolute right-3 top-3 select-none font-display text-[10px] font-extrabold tracking-widest text-white/60">
        {style.label}
      </div>
    </div>
  );
}
