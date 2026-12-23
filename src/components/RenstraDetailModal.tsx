/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  GitFork,
  ChevronDown,
  ChevronRight,
  Edit3,
} from 'lucide-react';
import {
  RenstraKegiatan,
  RenstraProgram,
  RenstraSubkegiatan,
} from '../types/renstra';
import { RENSTRA_YEARS, formatRupiah } from '../utils/cascadingRenstraData';
import { ModalPortal } from './ModalPortal';

interface RenstraDetailModalProps {
  program: RenstraProgram;
  selectedYear: number;
  renstraYears?: number[];
  onClose: () => void;
  onEditProgram?: (prog: RenstraProgram) => void;
  onEditKegiatan?: (keg: RenstraKegiatan) => void;
  onEditSubkegiatan?: (sub: RenstraSubkegiatan) => void;
}

export const RenstraDetailModal: React.FC<RenstraDetailModalProps> = ({
  program,
  selectedYear,
  renstraYears = [...RENSTRA_YEARS],
  onClose,
  onEditProgram,
  onEditKegiatan,
  onEditSubkegiatan,
}) => {
  const [expandedIndikator, setExpandedIndikator] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    program.indikatorList.forEach((ind) => {
      initial[ind.id] = true;
    });
    return initial;
  });

  const [expandedKegiatan, setExpandedKegiatan] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    program.indikatorList.forEach((ind) => {
      if (ind.kegiatans.length > 0) {
        initial[ind.kegiatans[0].id] = true;
      }
    });
    return initial;
  });

  const toggleIndikator = (id: string) => {
    setExpandedIndikator((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleKegiatan = (id: string) => {
    setExpandedKegiatan((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-5xl"
      ariaLabelledBy="renstra-detail-title"
    >
      {/* Modal Header */}
      <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-start justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-700 flex items-center justify-center text-white shrink-0">
            <GitFork className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30">
                {program.kode}
              </span>
              <span className="text-xs font-mono text-zinc-400">
                Pagu {selectedYear}: {formatRupiah(program.pagu[selectedYear] || 0)}
              </span>
            </div>
            <h2
              id="renstra-detail-title"
              className="text-base sm:text-lg font-bold text-zinc-100 truncate mt-0.5"
            >
              {program.nama}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onEditProgram && (
            <button
              type="button"
              onClick={() => onEditProgram(program)}
              className="min-h-9 px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Edit Target Program</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela detail"
            className="min-h-9 min-w-9 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Modal Scrollable Body: Cascading Drilldown */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {program.indikatorList.map((indikator, indIdx) => {
          const isIndOpen = expandedIndikator[indikator.id] ?? true;

          return (
            <div
              key={indikator.id}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden"
            >
              {/* Indikator Program Header */}
              <div className="px-4 py-3 bg-stone-100 dark:bg-zinc-800 flex items-start justify-between gap-3 border-b border-zinc-200 dark:border-zinc-700">
                <button
                  type="button"
                  onClick={() => toggleIndikator(indikator.id)}
                  aria-expanded={isIndOpen}
                  className="flex items-start gap-2.5 min-w-0 text-left flex-1"
                >
                  <span className="mt-0.5 text-zinc-600 dark:text-zinc-300">
                    {isIndOpen ? (
                      <ChevronDown className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100">
                        Indikator Program #{indIdx + 1}
                      </span>
                      <span className="text-xs font-mono text-zinc-600 dark:text-zinc-300">
                        Satuan: {indikator.satuan}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100 mt-1">
                      {indikator.nama}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <div className="text-xs font-mono font-bold text-amber-700 dark:text-amber-400">
                      {formatRupiah(indikator.pagu[selectedYear] || 0)}
                    </div>
                  </div>
                  {onEditProgram && (
                    <button
                      type="button"
                      onClick={() => onEditProgram(program)}
                      title="Edit Target Indikator Program"
                      className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-white dark:bg-zinc-900 hover:bg-amber-700 hover:text-white text-zinc-700 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Indikator Targets Multi-Year Bar */}
              <div className="px-4 py-2 bg-stone-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2 text-xs">
                <div className="text-zinc-600 dark:text-zinc-400">
                  <span className="block text-[10px] uppercase font-mono">
                    Baseline {(renstraYears[0] ?? 2025) - 1}
                  </span>
                  <span className="font-bold text-zinc-900 dark:text-zinc-100">{indikator.baseline2024}</span>
                </div>
                {renstraYears.map((yr) => (
                  <div
                    key={yr}
                    className={`px-2 py-0.5 rounded ${
                      yr === selectedYear
                        ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 font-bold border border-amber-500/30'
                        : 'text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    <span className="block text-[10px] uppercase font-mono">{yr}</span>
                    <span>
                      {indikator.targets[yr] ?? '-'} {indikator.satuan}
                    </span>
                  </div>
                ))}
              </div>

              {/* Kegiatan List under this Indicator */}
              {isIndOpen && (
                <div className="p-3 sm:p-4 space-y-3 bg-stone-50/60 dark:bg-zinc-950/50">
                  {indikator.kegiatans.map((kegiatan) => {
                    const isKegOpen = expandedKegiatan[kegiatan.id] ?? false;

                    return (
                      <div
                        key={kegiatan.id}
                        className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden"
                      >
                        {/* Kegiatan Row */}
                        <div className="px-3.5 py-2.5 bg-stone-100 dark:bg-zinc-800 flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => toggleKegiatan(kegiatan.id)}
                            aria-expanded={isKegOpen}
                            className="flex items-start gap-2 min-w-0 text-left flex-1"
                          >
                            <span className="mt-0.5 text-zinc-600 dark:text-zinc-300">
                              {isKegOpen ? (
                                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300">
                                  {kegiatan.kode}
                                </span>
                                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                  {kegiatan.nama}
                                </span>
                              </div>
                              <div className="text-[11px] text-zinc-600 dark:text-zinc-300 mt-0.5">
                                Indikator: {kegiatan.indikator} · Target {selectedYear}:{' '}
                                <strong>
                                  {kegiatan.targets[selectedYear] ?? '-'} {kegiatan.satuan}
                                </strong>
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right">
                              <span className="text-[11px] font-mono font-bold text-zinc-900 dark:text-zinc-100">
                                {formatRupiah(kegiatan.pagu[selectedYear] || 0)}
                              </span>
                            </div>
                            {onEditKegiatan && (
                              <button
                                type="button"
                                onClick={() => onEditKegiatan(kegiatan)}
                                title={`Edit Target Kegiatan ${kegiatan.kode}`}
                                className="min-h-8 px-2.5 py-1 inline-flex items-center gap-1 rounded-md bg-white dark:bg-zinc-900 hover:bg-amber-700 hover:text-white text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 transition-colors text-[11px] font-semibold"
                              >
                                <Edit3 className="w-3 h-3" aria-hidden="true" />
                                <span>Target</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Subkegiatan Table under this Kegiatan */}
                        {isKegOpen && (
                          <div className="p-2 sm:p-3 bg-white dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800">
                            <div className="overflow-x-auto">
                              <table className="w-full text-xs text-left border-collapse">
                                <thead>
                                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                                    <th className="py-1.5 px-2 font-semibold">Subkegiatan</th>
                                    <th className="py-1.5 px-2 font-semibold">Output &amp; Target {selectedYear}</th>
                                    <th className="py-1.5 px-2 font-semibold text-right">Pagu {selectedYear}</th>
                                    <th className="py-1.5 px-2 font-semibold text-center">Aksi</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-200/60 dark:divide-zinc-800/60">
                                  {kegiatan.subkegiatans.map((sub) => (
                                    <tr
                                      key={sub.id}
                                      className="hover:bg-amber-50/40 dark:hover:bg-amber-950/20 transition-colors"
                                    >
                                      <td className="py-2 px-2 align-top">
                                        <div className="font-mono text-[11px] text-amber-700 dark:text-amber-400 font-semibold">
                                          {sub.kode}
                                        </div>
                                        <div className="font-medium text-zinc-900 dark:text-zinc-100">
                                          {sub.nama}
                                        </div>
                                      </td>
                                      <td className="py-2 px-2 align-top text-zinc-700 dark:text-zinc-300">
                                        <div>{sub.outcomeOutput || sub.indikator}</div>
                                        <div className="font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                                          Target: {sub.targets[selectedYear] ?? '-'} {sub.satuan}
                                        </div>
                                      </td>
                                      <td className="py-2 px-2 align-top text-right font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                                        {formatRupiah(sub.pagu[selectedYear] || 0)}
                                      </td>
                                      <td className="py-2 px-2 align-top text-center">
                                        {onEditSubkegiatan && (
                                          <button
                                            type="button"
                                            onClick={() => onEditSubkegiatan(sub)}
                                            title={`Edit Subkegiatan ${sub.kode}`}
                                            className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-md bg-stone-100 dark:bg-zinc-800 hover:bg-amber-700 hover:text-white text-zinc-800 dark:text-zinc-200 transition-colors text-xs"
                                          >
                                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                          </button>
                                        )}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Modal Footer */}
      <div className="px-5 py-3 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-3 text-xs shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="min-h-9 px-4 py-1.5 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-semibold hover:bg-zinc-300 dark:hover:bg-zinc-700 transition-colors"
        >
          Tutup
        </button>
      </div>
    </ModalPortal>
  );
};
