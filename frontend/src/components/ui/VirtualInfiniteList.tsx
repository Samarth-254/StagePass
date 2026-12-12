import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { chunkIntoRows, getColumnCount, shouldFetchNextPage } from '../../utils/virtualList';
import { Button } from './Button';

export interface VirtualInfiniteListProps<T> {
  items: T[];
  total: number;
  estimateRowHeight: number;
  columns?: number | ((containerWidth: number) => number);
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void | Promise<unknown>;
  error: unknown;
  onRetry: () => void;
  renderItem: (item: T, index: number) => React.ReactNode;
  skeletonRow: (columns: number) => React.ReactNode;
  emptyState: React.ReactNode;
  getItemKey: (item: T) => string;
  ariaLabel: string;
  itemLabel?: string;
}

export function VirtualInfiniteList<T>({
  items,
  total,
  estimateRowHeight,
  columns,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  error,
  onRetry,
  renderItem,
  skeletonRow,
  emptyState,
  getItemKey,
  ariaLabel,
  itemLabel = 'items',
}: VirtualInfiniteListProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1024,
  );
  const [scrollMargin, setScrollMargin] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateMetrics = () => {
      setContainerWidth(el.clientWidth || window.innerWidth);
      setScrollMargin(el.offsetTop);
    };

    updateMetrics();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateMetrics);
      return () => window.removeEventListener('resize', updateMetrics);
    }

    const observer = new ResizeObserver(() => {
      updateMetrics();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const colCount = useMemo(() => {
    if (typeof columns === 'number') return Math.max(1, columns);
    if (typeof columns === 'function') return Math.max(1, columns(containerWidth));
    return getColumnCount(containerWidth);
  }, [columns, containerWidth]);

  const rows = useMemo(() => chunkIntoRows(items, colCount), [items, colCount]);

  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: () => estimateRowHeight,
    overscan: 3,
    scrollMargin,
  });

  const virtualItems = virtualizer.getVirtualItems();
  const lastVisibleRowIndex =
    virtualItems.length > 0 ? virtualItems[virtualItems.length - 1].index : -1;

  useEffect(() => {
    if (
      shouldFetchNextPage({
        lastVisibleRowIndex,
        rowCount: rows.length,
        threshold: 2,
        hasNextPage,
        isFetchingNextPage,
        hasError: Boolean(error),
      })
    ) {
      void fetchNextPage();
    }
  }, [lastVisibleRowIndex, rows.length, hasNextPage, isFetchingNextPage, error, fetchNextPage]);

  // Debounced polite live-region announcement when additional pages load
  const prevCountRef = useRef(items.length);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    const diff = items.length - prevCountRef.current;
    if (diff > 0 && prevCountRef.current > 0) {
      const timer = window.setTimeout(() => {
        setAnnouncement(`Loaded ${diff} more ${itemLabel}`);
      }, 250);
      prevCountRef.current = items.length;
      return () => window.clearTimeout(timer);
    }
    prevCountRef.current = items.length;
    return undefined;
  }, [items.length, itemLabel]);

  if (items.length === 0) {
    return <>{emptyState}</>;
  }

  const effectiveTotal = Math.max(total, items.length);
  const gridColsClass =
    colCount === 1
      ? 'grid-cols-1'
      : colCount === 2
        ? 'grid-cols-2'
        : 'grid-cols-3';

  return (
    <div ref={containerRef} className="space-y-4">
      <div className="flex items-center justify-between text-xs font-medium text-slate-500">
        <span>
          Showing {items.length} of {effectiveTotal} {itemLabel}
        </span>
      </div>

      <div aria-live="polite" role="status" className="sr-only">
        {announcement}
      </div>

      <div
        role="list"
        aria-label={ariaLabel}
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative',
        }}
      >
        {virtualItems.map((virtualRow) => {
          const rowItems = rows[virtualRow.index] ?? [];
          return (
            <div
              key={virtualRow.key}
              data-index={virtualRow.index}
              ref={virtualizer.measureElement}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                transform: `translateY(${virtualRow.start - scrollMargin}px)`,
              }}
              className="pb-6"
            >
              <div className={`grid gap-6 ${gridColsClass}`}>
                {rowItems.map((item, colIdx) => {
                  const globalIndex = virtualRow.index * colCount + colIdx;
                  return (
                    <div
                      key={getItemKey(item)}
                      role="listitem"
                      aria-setsize={effectiveTotal}
                      aria-posinset={globalIndex + 1}
                    >
                      {renderItem(item, globalIndex)}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {isFetchingNextPage && <div>{skeletonRow(colCount)}</div>}

      {Boolean(error) && (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-center sm:flex-row">
          <p className="text-sm font-medium text-rose-700">Couldn&apos;t load more.</p>
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Retry
          </Button>
        </div>
      )}

      {hasNextPage && !isFetchingNextPage && !error && (
        <div className="flex justify-center pt-2">
          <Button variant="secondary" size="sm" onClick={() => void fetchNextPage()}>
            Load more
          </Button>
        </div>
      )}

      {!hasNextPage && items.length > 0 && (
        <p className="py-4 text-center text-xs font-medium text-slate-400">
          You&apos;ve reached the end.
        </p>
      )}
    </div>
  );
}
