import React from 'react';

export type BadgeVariant = 'indigo' | 'emerald' | 'amber' | 'rose' | 'slate' | 'violet' | 'sky';

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  indigo: 'bg-indigo-500/15 text-indigo-300 ring-indigo-400/30',
  emerald: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30',
  amber: 'bg-amber-500/15 text-amber-300 ring-amber-400/30',
  rose: 'bg-rose-500/15 text-rose-300 ring-rose-400/30',
  slate: 'bg-zinc-800/90 text-zinc-300 ring-white/15',
  violet: 'bg-fuchsia-500/15 text-fuchsia-300 ring-fuchsia-400/30',
  sky: 'bg-sky-500/15 text-sky-300 ring-sky-400/30',
};

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

export function Badge({ variant = 'slate', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold backdrop-blur-md ring-1 ring-inset ${BADGE_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
