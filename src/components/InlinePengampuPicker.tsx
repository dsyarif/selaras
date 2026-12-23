/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckSquare,
  Square,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import { MasterBidang, MasterPegawai } from '../types/master';

interface InlinePengampuPickerProps {
  selectedBidangId: string;
  selectedNips: string[];
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  isEditable: boolean;
  compact?: boolean;
  onChange: (nextBidangId: string, nextNips: string[]) => void;
}

export const InlinePengampuPicker: React.FC<InlinePengampuPickerProps> = ({
  selectedBidangId,
  selectedNips,
  bidangList,
  pegawaiList,
  isEditable,
  compact = false,
  onChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    openUp: boolean;
  }>({ top: 0, left: 0, openUp: false });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedBidang = bidangList.find((b) => b.id === selectedBidangId);
  const selectedPegawais = selectedNips
    .map((nip) => pegawaiList.find((p) => p.nip === nip))
    .filter((p): p is MasterPegawai => Boolean(p));

  const filteredPegawai = pegawaiList.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.nama.toLowerCase().includes(q) ||
      p.nip.toLowerCase().includes(q) ||
      p.jabatan.toLowerCase().includes(q) ||
      p.bidangNama.toLowerCase().includes(q)
    );
  });

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popoverWidth = 288;
    const popoverHeight = 320;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < popoverHeight && rect.top > popoverHeight;
    const left = Math.max(
      8,
      Math.min(rect.left, window.innerWidth - popoverWidth - 8)
    );
    const top = openUp ? rect.top - 4 : rect.bottom + 4;
    setCoords({ top, left, openUp });
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const raf = requestAnimationFrame(() => searchInputRef.current?.focus());

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };
    const handleScrollOrResize = () => updatePosition();

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen]);

  const handleTogglePegawai = (nip: string) => {
    if (!isEditable) return;
    const exists = selectedNips.includes(nip);
    const nextNips = exists
      ? selectedNips.filter((n) => n !== nip)
      : [...selectedNips, nip];

    let nextBidangId = '';
    if (nextNips.length > 0) {
      const firstPeg = pegawaiList.find((p) => p.nip === nextNips[0]);
      if (firstPeg?.bidangId) {
        nextBidangId = firstPeg.bidangId;
      }
    }
    onChange(nextBidangId, nextNips);
  };

  const handleRemovePegawai = (nip: string) => {
    if (!isEditable) return;
    const nextNips = selectedNips.filter((n) => n !== nip);
    let nextBidangId = '';
    if (nextNips.length > 0) {
      const firstPeg = pegawaiList.find((p) => p.nip === nextNips[0]);
      if (firstPeg?.bidangId) {
        nextBidangId = firstPeg.bidangId;
      }
    }
    onChange(nextBidangId, nextNips);
  };

  const autoBidangNama =
    selectedBidang?.singkatan ||
    selectedPegawais[0]?.bidangNama ||
    '';

  if (!isEditable) {
    return (
      <div className={compact ? 'text-[10px]' : 'text-[11px]'}>
        {selectedPegawais.length > 0 ? (
          <div className="space-y-1">
            {autoBidangNama && (
              <div className="font-semibold text-zinc-900 dark:text-zinc-100 break-words">
                {autoBidangNama}
              </div>
            )}
            <div className="space-y-0.5">
              {selectedPegawais.map((peg) => (
                <div
                  key={peg.nip}
                  className="font-semibold text-amber-700 dark:text-amber-400 break-words"
                >
                  • {peg.nama}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-zinc-600 dark:text-zinc-400 italic">
            Belum ada pengampu
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={compact ? 'space-y-1 text-[10px]' : 'space-y-1.5 text-[11px]'}>
      {/* Bidang Otomatis dari Pengampu Terpilih */}
      {selectedPegawais.length > 0 && autoBidangNama && (
        <div className="text-[10px] font-bold text-zinc-600 dark:text-zinc-400 truncate">
          Bidang: <span className="text-zinc-900 dark:text-zinc-100">{autoBidangNama}</span>
        </div>
      )}

      {/* Selected Pengampu Chips with 1-Click Remove */}
      {selectedPegawais.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selectedPegawais.map((peg) => (
            <span
              key={peg.nip}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-900 dark:text-amber-300 border border-amber-500/25 font-semibold max-w-full"
            >
              <span className="truncate">{peg.nama}</span>
              <button
                type="button"
                onClick={() => handleRemovePegawai(peg.nip)}
                aria-label={`Hapus pengampu ${peg.nama}`}
                title={`Hapus ${peg.nama}`}
                className="shrink-0 rounded hover:bg-amber-700/20 p-0.5 text-amber-800 dark:text-amber-200"
              >
                <X className="w-2.5 h-2.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Trigger Button for Searchable Multi-Select Popover */}
      <div>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          className={`inline-flex items-center gap-1 rounded-md border border-dashed border-amber-600/50 dark:border-amber-500/50 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 font-bold transition-colors ${
            compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-[11px]'
          }`}
        >
          <UserPlus className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>
            {selectedPegawais.length > 0 ? 'Ubah Pengampu' : 'Pilih Pengampu'}
          </span>
        </button>
      </div>

      {/* Portal Popover (Never clipped by sticky/scrollable table container) */}
      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Pilih Pegawai Pengampu"
            style={{
              position: 'fixed',
              top: coords.openUp ? undefined : coords.top,
              bottom: coords.openUp
                ? window.innerHeight - coords.top
                : undefined,
              left: coords.left,
              width: 288,
            }}
            className="z-[90] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-2xl overflow-hidden text-xs text-zinc-900 dark:text-zinc-100"
          >
            <div className="p-2 bg-stone-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300">
                  Pilih Pengampu ({selectedNips.length})
                </span>
                <div className="flex items-center gap-1.5">
                  {selectedNips.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onChange('', [])}
                      className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:underline"
                    >
                      Kosongkan
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="Tutup pilihan pengampu"
                    className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Cari nama, NIP, jabatan..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:border-amber-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="max-h-56 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
              {filteredPegawai.length === 0 ? (
                <div className="p-4 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
                  Pegawai tidak ditemukan.
                </div>
              ) : (
                filteredPegawai.map((peg) => {
                  const checked = selectedNips.includes(peg.nip);
                  return (
                    <button
                      key={peg.id}
                      type="button"
                      onClick={() => handleTogglePegawai(peg.nip)}
                      className={`w-full px-3 py-2 text-left flex items-start gap-2 transition-colors ${
                        checked
                          ? 'bg-amber-50 dark:bg-amber-950/40'
                          : 'hover:bg-stone-50 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare
                          className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <Square
                          className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-zinc-900 dark:text-zinc-100 truncate">
                          {peg.nama}
                        </div>
                        <div className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                          {peg.jabatan} · {peg.bidangNama}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
