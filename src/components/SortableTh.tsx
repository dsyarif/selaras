/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { SortDirection } from '../utils/tableSort';

interface SortableThProps<K extends string> {
  label: React.ReactNode;
  sortKey: K;
  activeKey: K | null;
  sortDir: SortDirection;
  onSort: (key: K) => void;
  align?: 'left' | 'center' | 'right';
  className?: string;
  colSpan?: number;
  rowSpan?: number;
  title?: string;
}

export function SortableTh<K extends string>({
  label,
  sortKey,
  activeKey,
  sortDir,
  onSort,
  align = 'left',
  className = '',
  colSpan,
  rowSpan,
  title,
}: SortableThProps<K>) {
  const isActive = activeKey === sortKey;
  const ariaSort = isActive
    ? sortDir === 'asc'
      ? 'ascending'
      : 'descending'
    : 'none';

  const justifyClass =
    align === 'right'
      ? 'justify-end text-right'
      : align === 'center'
      ? 'justify-center text-center'
      : 'justify-start text-left';

  return (
    <th
      colSpan={colSpan}
      rowSpan={rowSpan}
      aria-sort={ariaSort}
      className={className}
    >
      <button
        type="button"
        title={title || 'Klik untuk mengurutkan kolom'}
        onClick={() => onSort(sortKey)}
        className={`w-full inline-flex items-center gap-1 cursor-pointer select-none transition-colors hover:text-amber-700 dark:hover:text-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 rounded ${justifyClass} ${
          isActive ? 'text-amber-700 dark:text-amber-400 font-bold' : ''
        }`}
      >
        <span>{label}</span>
        {isActive ? (
          sortDir === 'asc' ? (
            <ArrowUp className="w-3 h-3 shrink-0" aria-hidden="true" />
          ) : (
            <ArrowDown className="w-3 h-3 shrink-0" aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown
            className="w-3 h-3 shrink-0 opacity-45"
            aria-hidden="true"
          />
        )}
      </button>
    </th>
  );
}
