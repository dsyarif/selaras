/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';

export type SortDirection = 'asc' | 'desc';
export type SortValue = string | number | boolean | null | undefined;

export function compareSortValues(
  a: SortValue,
  b: SortValue,
  dir: SortDirection
): number {
  const aEmpty = a === null || a === undefined || a === '';
  const bEmpty = b === null || b === undefined || b === '';
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;

  let cmp = 0;
  if (typeof a === 'number' && typeof b === 'number') {
    cmp = a - b;
  } else if (typeof a === 'boolean' && typeof b === 'boolean') {
    cmp = Number(a) - Number(b);
  } else {
    cmp = String(a).localeCompare(String(b), 'id', {
      numeric: true,
      sensitivity: 'base',
    });
  }
  return dir === 'asc' ? cmp : -cmp;
}

export function sortRowsByAccessor<T>(
  rows: T[],
  accessor: ((row: T) => SortValue) | undefined,
  dir: SortDirection
): T[] {
  if (!accessor) return rows;
  return rows
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      const cmp = compareSortValues(accessor(a.item), accessor(b.item), dir);
      return cmp !== 0 ? cmp : a.idx - b.idx;
    })
    .map((entry) => entry.item);
}

export function useTableSort<T, K extends string>(
  rows: T[],
  accessors: Record<K, (row: T) => SortValue>,
  initialKey: K | null = null,
  initialDir: SortDirection = 'asc'
) {
  const [sortKey, setSortKey] = useState<K | null>(initialKey);
  const [sortDir, setSortDir] = useState<SortDirection>(initialDir);

  const toggleSort = (key: K) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortKey(null);
      setSortDir('asc');
    }
  };

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    return sortRowsByAccessor(rows, accessors[sortKey], sortDir);
  }, [rows, sortKey, sortDir, accessors]);

  return {
    sortedRows,
    sortKey,
    sortDir,
    toggleSort,
  };
}
