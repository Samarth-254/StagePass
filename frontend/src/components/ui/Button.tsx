import React from 'react';
import { Spinner } from './Spinner';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-500 text-white shadow-lg shadow-fuchsia-950/40 hover:brightness-110 focus:ring-fuchsia-500 disabled:opacity-45 disabled:hover:brightness-100',
  secondary:
    'bg-zinc-900/90 text-zinc-100 ring-1 ring-inset ring-white/15 hover:bg-zinc-800 hover:ring-white/25 focus:ring-violet-500 disabled:text-zinc-500',
  danger:
    'bg-rose-600 text-white shadow-sm shadow-rose-950/40 hover:bg-rose-500 focus:ring-rose-500 disabled:opacity-45',
  ghost:
    'bg-transparent text-zinc-300 hover:bg-white/10 hover:text-white focus:ring-violet-500 disabled:text-zinc-600',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3.5 py-1.5 text-xs',
  md: 'px-4 py-2.5 text-sm',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-zinc-950 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {isLoading && <Spinner size="sm" />}
      {children}
    </button>
  );
}
