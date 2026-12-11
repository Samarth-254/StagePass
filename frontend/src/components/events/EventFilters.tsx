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
  validationError: string | null;
  hasActiveFilters: boolean;
  onChange: (field: keyof EventFilterValues, value: string) => void;
  onClear: () => void;
}

const CATEGORY_OPTIONS = [
  { value: '', label: 'All categories' },
  ...EVENT_CATEGORIES.map((cat) => ({ value: cat, label: CATEGORY_LABELS[cat] })),
];

export function EventFilters({
  values,
  validationError,
  hasActiveFilters,
  onChange,
  onClear,
}: EventFiltersProps) {
  return (
    <section
      aria-label="Event filters"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          label="Event name"
          type="search"
          placeholder="Search by name..."
          value={values.name}
          onChange={(e) => onChange('name', e.target.value)}
        />
        <Input
          label="Venue or city"
          type="search"
          placeholder="Mumbai, Bengaluru..."
          value={values.venue}
          onChange={(e) => onChange('venue', e.target.value)}
        />
        <Select
          label="Category"
          options={CATEGORY_OPTIONS}
          value={values.category}
          onChange={(e) => onChange('category', e.target.value)}
        />
        <div className="grid grid-cols-2 gap-2">
          <Input
            label="Min price"
            type="number"
            min={0}
            placeholder="0"
            value={values.minPrice}
            onChange={(e) => onChange('minPrice', e.target.value)}
          />
          <Input
            label="Max price"
            type="number"
            min={0}
            placeholder="5000"
            value={values.maxPrice}
            onChange={(e) => onChange('maxPrice', e.target.value)}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:max-w-lg sm:flex-1">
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

        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={onClear}>
            Clear filters
          </Button>
        )}
      </div>

      {validationError && (
        <p role="alert" className="mt-3 text-xs font-medium text-rose-600">
          {validationError}
        </p>
      )}
    </section>
  );
}
