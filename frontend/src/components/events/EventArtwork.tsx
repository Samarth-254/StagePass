import { EventCategory } from '../../types/event';

const CATEGORY_POSTER_STYLES: Record<
  EventCategory,
  { gradient: string; glow: string; motif: string }
> = {
  concert: {
    gradient: 'from-violet-900 via-fuchsia-900/90 to-rose-900',
    glow: 'bg-fuchsia-500/30',
    motif: '♫',
  },
  conference: {
    gradient: 'from-indigo-950 via-blue-900/90 to-cyan-900',
    glow: 'bg-cyan-400/25',
    motif: '◈',
  },
  sports: {
    gradient: 'from-emerald-950 via-teal-900/90 to-lime-900/80',
    glow: 'bg-emerald-400/25',
    motif: '⚡',
  },
  theatre: {
    gradient: 'from-rose-950 via-amber-900/85 to-orange-950',
    glow: 'bg-amber-400/25',
    motif: '🎭',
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
        className={`absolute -right-8 -top-8 h-36 w-36 rounded-full ${style.glow} blur-2xl transition-transform duration-500 group-hover:scale-125`}
      />
      <div
        className={`absolute -bottom-10 -left-6 h-32 w-32 rounded-full ${style.glow} blur-2xl`}
      />

      <svg
        className="absolute inset-0 h-full w-full opacity-20"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id={`grid-${category}`}
            width="28"
            height="28"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 28 0 L 0 0 0 28"
              fill="none"
              stroke="white"
              strokeWidth="0.6"
              strokeOpacity="0.35"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#grid-${category})`} />
      </svg>

      <div className="absolute right-5 bottom-4 select-none text-5xl opacity-20 transition-transform duration-300 group-hover:scale-110">
        {style.motif}
      </div>

      <div className="absolute inset-0 bg-gradient-to-t from-[#13131A] via-[#13131A]/30 to-transparent" />
    </div>
  );
}
