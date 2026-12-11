import { EventCategory } from '../../types/event';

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
  className?: string;
}

export function EventArtwork({ category, className = '' }: EventArtworkProps) {
  const style = CATEGORY_POSTER_STYLES[category];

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
          <pattern
            id={`dots-${category}`}
            width="20"
            height="20"
            patternUnits="userSpaceOnUse"
          >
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
