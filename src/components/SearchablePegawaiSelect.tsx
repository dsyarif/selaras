/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X, Check } from 'lucide-react';
import { MasterPegawai } from '../types/master';

export interface ExtraSelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface SearchablePegawaiSelectProps {
  pegawaiList: MasterPegawai[];
  value: string;
  onChange: (nextValue: string) => void;
  valueKey?: 'id' | 'nip';
  placeholder?: string;
  searchPlaceholder?: string;
  ariaLabel?: string;
  extraOptions?: ExtraSelectOption[];
  excludeId?: string;
  className?: string;
}

export const SearchablePegawaiSelect: React.FC<
  SearchablePegawaiSelectProps
> = ({
  pegawaiList,
  value,
  onChange,
  valueKey = 'nip',
  placeholder = 'Pilih pegawai...',
  searchPlaceholder = 'Cari nama, NIP, jabatan...',
  ariaLabel = 'Pilih pegawai',
  extraOptions = [],
  excludeId,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  const sortedPegawai = useMemo(
    () =>
      [...pegawaiList]
        .filter((p) => (!excludeId || p.id !== excludeId))
        .sort((a, b) => a.nama.localeCompare(b.nama, 'id')),
    [pegawaiList, excludeId]
  );

  const selectedLabel = useMemo(() => {
    const matchedExtra = extraOptions.find((o) => o.value === value);
    if (matchedExtra) return matchedExtra.label;
    const matchedPeg = sortedPegawai.find(
      (p) => (valueKey === 'id' ? p.id : p.nip) === value
    );
    if (matchedPeg) {
      return `${matchedPeg.nama}`;
    }
    return placeholder;
  }, [extraOptions, sortedPegawai, value, valueKey, placeholder]);

  const filteredExtra = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return extraOptions;
    return extraOptions.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q))
    );
  }, [extraOptions, query]);

  const filteredPegawai = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sortedPegawai;
    return sortedPegawai.filter(
      (p) =>
        p.nama.toLowerCase().includes(q) ||
        p.nip.toLowerCase().includes(q) ||
        p.jabatan.toLowerCase().includes(q) ||
        p.bidangNama.toLowerCase().includes(q) ||
        (p.statusKepegawaian || 'PNS').toLowerCase().includes(q)
    );
  }, [sortedPegawai, query]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex items-center justify-between gap-2 text-left hover:border-amber-600/60 focus:outline-none focus:ring-2 focus:ring-amber-600 transition-colors"
      >
        <span className="truncate">{selectedLabel}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-zinc-500 shrink-0 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 mt-1 z-50 min-w-[260px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg overflow-hidden">
          <div className="p-2 border-b border-zinc-200 dark:border-zinc-800">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/80 text-xs">
            {filteredExtra.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={`extra-${opt.value}`}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-stone-100 dark:hover:bg-zinc-800 ${
                    active
                      ? 'bg-amber-500/12 text-amber-900 dark:text-amber-200 font-bold'
                      : 'text-zinc-800 dark:text-zinc-200 font-medium'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate">{opt.label}</div>
                    {opt.sublabel && (
                      <div className="text-[10px] text-zinc-500 truncate">
                        {opt.sublabel}
                      </div>
                    )}
                  </div>
                  {active && (
                    <Check
                      className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}

            {filteredPegawai.length === 0 ? (
              <div className="px-3 py-4 text-center text-[11px] text-zinc-500">
                Pegawai tidak ditemukan.
              </div>
            ) : (
              filteredPegawai.map((p) => {
                const optVal = valueKey === 'id' ? p.id : p.nip;
                const active = optVal === value;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onChange(optVal);
                      setIsOpen(false);
                    }}
                    className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-stone-100 dark:hover:bg-zinc-800 ${
                      active
                        ? 'bg-amber-500/12 text-amber-900 dark:text-amber-200'
                        : 'text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{p.nama}</div>
                      <div className="text-[10px] text-zinc-500 truncate">
                        {p.jabatan} · {p.statusKepegawaian || 'PNS'}
                      </div>
                    </div>
                    {active && (
                      <Check
                        className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
