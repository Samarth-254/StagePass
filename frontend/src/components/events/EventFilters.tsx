import { useState } from 'react';
import { CATEGORY_LABELS, EVENT_CATEGORIES } from '../../utils/constants';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

export interface EventFilterValues {
  name: string;
  venue: string;
  category: string;
  dateFrom: string;
  dateTo: string;
  minPrice: string;
  maxPrice: string;
}

interface EventFiltersProps {
  values: EventFilterValues;
  validationError: string | null;
  hasActiveFilters: boolean;
  onChange: (field: keyof EventFilterValues, value: string) => void;
  onClear: () => void;
}

const CATEGORY_PILLS = [
  { value: '', label: 'All Events' },
  ...EVENT_CATEGORIES.map((cat) => ({ value: cat, label: CATEGORY_LABELS[cat] })),
];

export function EventFilters({
  values,
  validationError,
  hasActiveFilters,
  onChange,
  onClear,
}: EventFiltersProps) {
  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(values.dateFrom || values.dateTo || values.minPrice || values.maxPrice),
  );

  return (
    <section aria-label="Event filters" className="space-y-4">
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {CATEGORY_PILLS.map((pill) => {
          const isActive = values.category === pill.value;
          return (
            <button
              key={pill.value || 'all'}
              type="button"
              onClick={() => onChange('category', pill.value)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold tracking-wide transition-all focus:outline-none focus:ring-2 focus:ring-fuchsia-500 ${
                isActive
                  ? 'bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-500 text-white shadow-md shadow-fuchsia-950/50'
                  : 'border border-white/10 bg-[#13131A] text-zinc-300 hover:border-white/25 hover:text-white'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#13131A]/90 p-4 shadow-lg backdrop-blur-md">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-5">
            <Input
              label="Search events"
              type="search"
              placeholder="Artists, shows, tech summits..."
              value={values.name}
              onChange={(e) => onChange('name', e.target.value)}
            />
          </div>
          <div className="sm:col-span-4">
            <Input
              label="City or venue"
              type="search"
              placeholder="Mumbai, Bengaluru, Delhi..."
              value={values.venue}
              onChange={(e) => onChange('venue', e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2 sm:col-span-3 sm:justify-end">
            <Button
              variant="secondary"
              size="md"
              className="w-full sm:w-auto"
              onClick={() => setShowAdvanced((prev) => !prev)}
            >
              {showAdvanced ? 'Hide filters' : 'Price & Dates'}
            </Button>
            {hasActiveFilters && (
              <Button variant="ghost" size="md" onClick={onClear}>
                Clear
              </Button>
            )}
          </div>
        </div>

        {showAdvanced && (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              label="Min price (INR)"
              type="number"
              min={0}
              placeholder="0"
              value={values.minPrice}
              onChange={(e) => onChange('minPrice', e.target.value)}
            />
            <Input
              label="Max price (INR)"
              type="number"
              min={0}
              placeholder="5000"
              value={values.maxPrice}
              onChange={(e) => onChange('maxPrice', e.target.value)}
            />
            <Input
              label="From date"
              type="datetime-local"
              value={values.dateFrom}
              onChange={(e) => onChange('dateFrom', e.target.value)}
            />
            <Input
              label="To date"
              type="datetime-local"
              value={values.dateTo}
              onChange={(e) => onChange('dateTo', e.target.value)}
            />
          </div>
        )}

        {validationError && (
          <p role="alert" className="mt-3 text-xs font-medium text-rose-400">
            {validationError}
          </p>
        )}
      </div>
    </section>
  );
}
