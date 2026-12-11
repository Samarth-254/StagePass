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
    <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white shadow-xs">
      <button
        type="button"
        aria-label="Decrease tickets"
        disabled={disabled || value <= 1}
        onClick={() => onChange(clamp(value - 1))}
        className="px-3.5 py-2 text-base font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300 rounded-l-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
        className="w-16 border-x border-slate-200 py-2 text-center text-sm font-semibold text-slate-900 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        type="button"
        aria-label="Increase tickets"
        disabled={disabled || value >= safeMax}
        onClick={() => onChange(clamp(value + 1))}
        className="px-3.5 py-2 text-base font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300 rounded-r-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        +
      </button>
    </div>
  );
}
