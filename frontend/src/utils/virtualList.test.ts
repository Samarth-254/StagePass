import { describe, expect, it } from 'vitest';
import { chunkIntoRows, getColumnCount, shouldFetchNextPage } from './virtualList';

describe('virtualList pure helpers', () => {
  it('computes responsive column count from container width', () => {
    expect(getColumnCount(360)).toBe(1);
    expect(getColumnCount(639)).toBe(1);
    expect(getColumnCount(640)).toBe(2);
    expect(getColumnCount(1023)).toBe(2);
    expect(getColumnCount(1024)).toBe(3);
    expect(getColumnCount(1440)).toBe(3);
  });

  it('chunks items into rows including remainder rows and column changes', () => {
    expect(chunkIntoRows([], 3)).toEqual([]);
    expect(chunkIntoRows([1, 2, 3, 4, 5], 3)).toEqual([
      [1, 2, 3],
      [4, 5],
    ]);
    expect(chunkIntoRows([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunkIntoRows([1, 2], 1)).toEqual([[1], [2]]);
  });

  it('decides shouldFetchNextPage at threshold boundaries and guards', () => {
    // 10 rows (0..9), threshold 2 -> fires when lastVisibleRowIndex >= 7
    expect(
      shouldFetchNextPage({
        lastVisibleRowIndex: 6,
        rowCount: 10,
        threshold: 2,
        hasNextPage: true,
        isFetchingNextPage: false,
        hasError: false,
      }),
    ).toBe(false);

    expect(
      shouldFetchNextPage({
        lastVisibleRowIndex: 7,
        rowCount: 10,
        threshold: 2,
        hasNextPage: true,
        isFetchingNextPage: false,
        hasError: false,
      }),
    ).toBe(true);

    expect(
      shouldFetchNextPage({
        lastVisibleRowIndex: 9,
        rowCount: 10,
        threshold: 2,
        hasNextPage: false,
        isFetchingNextPage: false,
        hasError: false,
      }),
    ).toBe(false);

    expect(
      shouldFetchNextPage({
        lastVisibleRowIndex: 9,
        rowCount: 10,
        threshold: 2,
        hasNextPage: true,
        isFetchingNextPage: true,
        hasError: false,
      }),
    ).toBe(false);

    expect(
      shouldFetchNextPage({
        lastVisibleRowIndex: 9,
        rowCount: 10,
        threshold: 2,
        hasNextPage: true,
        isFetchingNextPage: false,
        hasError: true,
      }),
    ).toBe(false);

    expect(
      shouldFetchNextPage({
        lastVisibleRowIndex: 0,
        rowCount: 0,
        threshold: 2,
        hasNextPage: true,
        isFetchingNextPage: false,
        hasError: false,
      }),
    ).toBe(false);
  });
});
