import { useState } from 'react';
import { CATEGORY_LABELS, EVENT_CATEGORIES } from '../../utils/constants';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';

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
  cities: string[];
  validationError: string | null;
  hasActiveFilters: boolean;
  onChange: (field: keyof EventFilterValues, value: string) => void;
  onClear: () => void;
}

const CATEGORY_TABS = [
  { value: '', label: 'All Events' },
  ...EVENT_CATEGORIES.map((cat) => ({ value: cat, label: CATEGORY_LABELS[cat] })),
];

export function EventFilters({
  values,
  cities,
  validationError,
  hasActiveFilters,
  onChange,
  onClear,
}: EventFiltersProps) {
  const [showFilters, setShowFilters] = useState(false);

  const activeAdvancedCount = [
    values.venue,
    values.minPrice,
    values.maxPrice,
    values.dateFrom,
    values.dateTo,
  ].filter(Boolean).length;

  const cityOptions = [
    { value: '', label: 'All cities' },
    ...cities.map((city) => ({ value: city, label: city })),
  ];

  return (
    <div className="space-y-4">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-6 overflow-x-auto px-4 sm:px-6 lg:px-8">
          {CATEGORY_TABS.map((tab) => {
            const isActive = values.category === tab.value;
            return (
              <button
                key={tab.value || 'all'}
                type="button"
                onClick={() => onChange('category', tab.value)}
                className={`shrink-0 border-b-2 py-3 text-sm font-semibold transition-colors focus:outline-none ${
                  isActive
                    ? 'border-rose-600 text-rose-600'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200/90">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex-1">
              <input
                type="search"
                aria-label="Search events"
                placeholder="Search for concerts, plays, conferences..."
                value={values.name}
                onChange={(e) => onChange('name', e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant={showFilters || activeAdvancedCount > 0 ? 'primary' : 'secondary'}
                size="md"
                onClick={() => setShowFilters((prev) => !prev)}
              >
                Filters{activeAdvancedCount > 0 ? ` (${activeAdvancedCount})` : ''}
              </Button>
              {hasActiveFilters && (
                <Button variant="ghost" size="md" onClick={onClear}>
                  Clear
                </Button>
              )}
            </div>
          </div>
        </div>

        {showFilters && (
          <div className="mt-3 rounded-2xl bg-white p-5 shadow-md ring-1 ring-slate-200/90">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <Select
                label="City"
                options={cityOptions}
                value={values.venue}
                onChange={(e) => onChange('venue', e.target.value)}
              />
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

            {validationError && (
              <p role="alert" className="mt-3 text-xs font-medium text-red-600">
                {validationError}
              </p>
            )}
          </div>
        )}

        {!showFilters && validationError && (
          <p role="alert" className="mt-2.5 text-xs font-medium text-red-600">
            {validationError}
          </p>
        )}
      </div>
    </div>
  );
}
