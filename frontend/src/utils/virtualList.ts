export const DESKTOP_MIN_WIDTH = 1024;
export const TABLET_MIN_WIDTH = 640;

export function getColumnCount(containerWidth: number): 1 | 2 | 3 {
  if (containerWidth >= DESKTOP_MIN_WIDTH) return 3;
  if (containerWidth >= TABLET_MIN_WIDTH) return 2;
  return 1;
}

export function chunkIntoRows<T>(items: T[], columns: number): T[][] {
  if (items.length === 0) return [];
  const safeCols = Math.max(1, Math.floor(columns));
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += safeCols) {
    rows.push(items.slice(i, i + safeCols));
  }
  return rows;
}

export interface ShouldFetchNextPageParams {
  lastVisibleRowIndex: number;
  rowCount: number;
  threshold?: number;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  hasError: boolean;
}

export function shouldFetchNextPage({
  lastVisibleRowIndex,
  rowCount,
  threshold = 2,
  hasNextPage,
  isFetchingNextPage,
  hasError,
}: ShouldFetchNextPageParams): boolean {
  if (!hasNextPage || isFetchingNextPage || hasError || rowCount <= 0) {
    return false;
  }
  return lastVisibleRowIndex >= rowCount - 1 - threshold;
}
