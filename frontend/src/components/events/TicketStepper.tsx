interface TicketStepperProps {
  value: number;
  max: number;
  disabled?: boolean;
  onChange: (nextValue: number) => void;
}

export function TicketStepper({ value, max, disabled = false, onChange }: TicketStepperProps) {
  const safeMax = Math.max(1, max);

  const clamp = (raw: number) => {
    if (!Number.isFinite(raw)) return 1;
    return Math.min(safeMax, Math.max(1, Math.trunc(raw)));
  };

  return (
    <div className="inline-flex items-center rounded-xl border border-white/15 bg-zinc-900 shadow-inner">
      <button
        type="button"
        aria-label="Decrease tickets"
        disabled={disabled || value <= 1}
        onClick={() => onChange(clamp(value - 1))}
        className="rounded-l-xl px-3.5 py-2 text-base font-bold text-zinc-200 hover:bg-white/10 disabled:cursor-not-allowed disabled:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
      >
        −
      </button>
      <input
        type="number"
        aria-label="Tickets"
        min={1}
        max={safeMax}
        step={1}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        className="w-16 border-x border-white/10 bg-transparent py-2 text-center text-sm font-bold text-white focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        type="button"
        aria-label="Increase tickets"
        disabled={disabled || value >= safeMax}
        onClick={() => onChange(clamp(value + 1))}
        className="rounded-r-xl px-3.5 py-2 text-base font-bold text-zinc-200 hover:bg-white/10 disabled:cursor-not-allowed disabled:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
      >
        +
      </button>
    </div>
  );
}
