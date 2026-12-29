/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  Lock,
  Unlock,
  CalendarCheck,
  ShieldCheck,
  Plus,
  Layers,
} from 'lucide-react';
import { PeriodeSettingsState, RenstraPeriodArchive } from '../types/renstra';
import { RENSTRA_YEARS } from '../utils/cascadingRenstraData';
import { normalizeTwAktif } from '../utils/periodeSettings';
import { ModalPortal } from './ModalPortal';

interface PeriodeSettingsModalProps {
  periodeSettings: PeriodeSettingsState;
  selectedYear: number;
  renstraYears?: number[];
  renstraPeriodLabel?: string;
  renstraPeriods?: RenstraPeriodArchive[];
  activeRenstraPeriodId?: string;
  onSwitchRenstraPeriod?: (periodId: string) => void;
  onCreateRenstraPeriod?: (startYear: number, cloneStructure: boolean) => void;
  onUpdatePeriodeSettings: (next: PeriodeSettingsState) => void;
  onClose: () => void;
}

export const PeriodeSettingsModal: React.FC<PeriodeSettingsModalProps> = ({
  periodeSettings,
  selectedYear,
  renstraYears = [...RENSTRA_YEARS],
  renstraPeriodLabel = '2026-2030',
  renstraPeriods = [],
  activeRenstraPeriodId,
  onSwitchRenstraPeriod,
  onCreateRenstraPeriod,
  onUpdatePeriodeSettings,
  onClose,
}) => {
  const [isAddingPeriod, setIsAddingPeriod] = useState(false);
  const lastEndYear =
    renstraPeriods.length > 0
      ? renstraPeriods[renstraPeriods.length - 1].endYear
      : 2030;
  const [newStartYear, setNewStartYear] = useState<number>(lastEndYear + 1);
  const [cloneStructure, setCloneStructure] = useState<boolean>(true);

  const handleCreatePeriod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateRenstraPeriod) return;
    const yr = Math.max(2000, Math.min(2095, Math.floor(Number(newStartYear) || lastEndYear + 1)));
    onCreateRenstraPeriod(yr, cloneStructure);
    setIsAddingPeriod(false);
    setNewStartYear(yr + 5);
  };
  const toggleRenstra = () => {
    onUpdatePeriodeSettings({
      ...periodeSettings,
      renstraAktif: !periodeSettings.renstraAktif,
      lastUpdated: new Date().toISOString(),
    });
  };

  const toggleYearStage = (
    year: number,
    stage: 'penetapanAktif' | 'perubahanAktif' | 'renaksiTargetAktif'
  ) => {
    const current = periodeSettings.tahunRenja[year] || {
      penetapanAktif: true,
      perubahanAktif: true,
      renaksiTargetAktif: true,
      twAktif: [true, true, true, true] as [boolean, boolean, boolean, boolean],
    };
    const currentVal =
      stage === 'renaksiTargetAktif'
        ? current.renaksiTargetAktif ?? true
        : current[stage];
    onUpdatePeriodeSettings({
      ...periodeSettings,
      tahunRenja: {
        ...periodeSettings.tahunRenja,
        [year]: {
          ...current,
          renaksiTargetAktif: current.renaksiTargetAktif ?? true,
          twAktif: normalizeTwAktif(current.twAktif),
          [stage]: !currentVal,
        },
      },
      lastUpdated: new Date().toISOString(),
    });
  };

  const toggleYearTw = (year: number, twIdx: 0 | 1 | 2 | 3) => {
    const current = periodeSettings.tahunRenja[year] || {
      penetapanAktif: true,
      perubahanAktif: true,
      twAktif: [true, true, true, true] as [boolean, boolean, boolean, boolean],
    };
    const nextTw = [...normalizeTwAktif(current.twAktif)] as [
      boolean,
      boolean,
      boolean,
      boolean,
    ];
    nextTw[twIdx] = !nextTw[twIdx];
    onUpdatePeriodeSettings({
      ...periodeSettings,
      tahunRenja: {
        ...periodeSettings.tahunRenja,
        [year]: {
          ...current,
          twAktif: nextTw,
        },
      },
      lastUpdated: new Date().toISOString(),
    });
  };

  const toggleAllTwForYear = (year: number, active: boolean) => {
    const current = periodeSettings.tahunRenja[year] || {
      penetapanAktif: true,
      perubahanAktif: true,
    };
    onUpdatePeriodeSettings({
      ...periodeSettings,
      tahunRenja: {
        ...periodeSettings.tahunRenja,
        [year]: {
          ...current,
          twAktif: [active, active, active, active],
        },
      },
      lastUpdated: new Date().toISOString(),
    });
  };

  const handleSetAll = (active: boolean) => {
    const nextTahun: PeriodeSettingsState['tahunRenja'] = {
      ...periodeSettings.tahunRenja,
    };
    renstraYears.forEach((yr) => {
      nextTahun[yr] = {
        penetapanAktif: active,
        perubahanAktif: active,
        renaksiTargetAktif: active,
        twAktif: [active, active, active, active],
      };
    });
    onUpdatePeriodeSettings({
      ...periodeSettings,
      renstraAktif: active,
      tahunRenja: nextTahun,
      lastUpdated: new Date().toISOString(),
    });
  };

  const handleActivateOnlySelectedYear = () => {
    const nextTahun: PeriodeSettingsState['tahunRenja'] = {
      ...periodeSettings.tahunRenja,
    };
    renstraYears.forEach((yr) => {
      const isSelected = yr === selectedYear;
      nextTahun[yr] = {
        penetapanAktif: isSelected,
        perubahanAktif: isSelected,
        renaksiTargetAktif: isSelected,
        twAktif: [isSelected, isSelected, isSelected, isSelected],
      };
    });
    onUpdatePeriodeSettings({
      ...periodeSettings,
      tahunRenja: nextTahun,
      lastUpdated: new Date().toISOString(),
    });
  };

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      ariaLabelledBy="periode-settings-title"
    >
      {/* Compact Header */}
      <div className="px-4 py-3 bg-zinc-900 text-white border-b border-zinc-800 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-700 flex items-center justify-center text-white shrink-0">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          </div>
          <h2 id="periode-settings-title" className="text-sm font-bold text-zinc-100">
            Periode Aktif &amp; Kunci Input
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pengaturan periode"
          className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Dynamic 5-Year Renstra Period Selector */}
      {(onSwitchRenstraPeriod || onCreateRenstraPeriod) && (
        <div className="px-4 py-2.5 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 space-y-2 text-xs shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 font-bold text-zinc-700 dark:text-zinc-300">
                <Layers className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                <span>Periode Renstra (5 Tahunan):</span>
              </span>
              {renstraPeriods.map((p) => {
                const isAct = p.id === activeRenstraPeriodId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSwitchRenstraPeriod?.(p.id)}
                    className={`min-h-7 px-2.5 py-0.5 rounded-lg font-mono font-bold text-[11px] transition-colors ${
                      isAct
                        ? 'bg-amber-700 text-white'
                        : 'bg-stone-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-stone-200 dark:hover:bg-zinc-700'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            {onCreateRenstraPeriod && (
              <button
                type="button"
                onClick={() => setIsAddingPeriod((prev) => !prev)}
                className="min-h-7 px-2.5 py-0.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-bold text-[11px] inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                <span>Tambah Periode 5 Tahunan</span>
              </button>
            )}
          </div>

          {isAddingPeriod && onCreateRenstraPeriod && (
            <form
              onSubmit={handleCreatePeriod}
              className="p-2.5 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center gap-2.5"
            >
              <label className="inline-flex items-center gap-1.5 font-semibold text-zinc-700 dark:text-zinc-300">
                <span>Tahun Awal:</span>
                <input
                  type="number"
                  min={2000}
                  max={2095}
                  value={newStartYear}
                  onChange={(e) => setNewStartYear(Number(e.target.value))}
                  className="w-20 px-2 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono font-bold text-xs"
                />
                <span className="font-mono text-zinc-500">
                  s.d. {Number(newStartYear) + 4}
                </span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cloneStructure}
                  onChange={(e) => setCloneStructure(e.target.checked)}
                  className="accent-amber-700"
                />
                <span>Salin struktur Renstra aktif (target &amp; pagu 0)</span>
              </label>

              <div className="flex items-center gap-1.5 ml-auto">
                <button
                  type="button"
                  onClick={() => setIsAddingPeriod(false)}
                  className="px-2.5 py-1 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold text-[11px]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold text-[11px]"
                >
                  Buat &amp; Aktifkan
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Compact Quick Actions + Renstra Row */}
      <div className="px-4 py-2.5 bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex items-center gap-2">
          <span className="font-bold text-zinc-800 dark:text-zinc-200">
            Renstra {renstraPeriodLabel}:
          </span>
          <button
            type="button"
            onClick={toggleRenstra}
            className={`min-h-7 px-2.5 py-0.5 rounded-lg font-bold inline-flex items-center gap-1 transition-all ${
              periodeSettings.renstraAktif
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-300 dark:border-zinc-700'
            }`}
          >
            {periodeSettings.renstraAktif ? (
              <>
                <Unlock className="w-3 h-3" aria-hidden="true" />
                <span>Aktif</span>
              </>
            ) : (
              <>
                <Lock className="w-3 h-3" aria-hidden="true" />
                <span>Terkunci</span>
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleSetAll(true)}
            className="min-h-7 px-2.5 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1 text-[11px]"
          >
            <Unlock className="w-3 h-3" aria-hidden="true" />
            <span>Buka Semua</span>
          </button>
          <button
            type="button"
            onClick={handleActivateOnlySelectedYear}
            className="min-h-7 px-2.5 py-0.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold inline-flex items-center gap-1 text-[11px]"
          >
            <CalendarCheck className="w-3 h-3" aria-hidden="true" />
            <span>Hanya {selectedYear}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSetAll(false)}
            className="min-h-7 px-2.5 py-0.5 rounded-lg bg-zinc-200 dark:bg-zinc-800 hover:bg-rose-600 hover:text-white text-zinc-800 dark:text-zinc-200 font-semibold inline-flex items-center gap-1 text-[11px] transition-colors"
          >
            <Lock className="w-3 h-3" aria-hidden="true" />
            <span>Kunci Semua</span>
          </button>
        </div>
      </div>

      {/* Compact Table Body */}
      <div className="flex-1 overflow-y-auto p-3.5 text-xs">
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-white dark:bg-zinc-900">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                <th className="py-2 px-3 font-semibold">Tahun</th>
                <th className="py-2 px-2.5 font-semibold text-center">Penetapan</th>
                <th className="py-2 px-2.5 font-semibold text-center">Perubahan</th>
                <th className="py-2 px-2.5 font-semibold text-center">Target Renaksi</th>
                <th className="py-2 px-3 font-semibold text-center">Input Triwulan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
              {renstraYears.map((yr) => {
                const yrAccess = periodeSettings.tahunRenja[yr] || {
                  penetapanAktif: true,
                  perubahanAktif: true,
                  renaksiTargetAktif: true,
                };
                const isRenaksiOpen = yrAccess.renaksiTargetAktif ?? true;
                const twAktif = normalizeTwAktif(yrAccess.twAktif);
                const allTwOpen = twAktif.every(Boolean);
                const isSelected = yr === selectedYear;

                return (
                  <tr
                    key={yr}
                    className={
                      isSelected
                        ? 'bg-amber-50/50 dark:bg-amber-950/20'
                        : 'hover:bg-stone-50 dark:hover:bg-zinc-800/40'
                    }
                  >
                    <td className="py-2 px-3 font-mono font-bold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                      <span>{yr}</span>
                      {isSelected && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-sans font-bold bg-amber-700 text-white">
                          Aktif
                        </span>
                      )}
                    </td>

                    <td className="py-2 px-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => toggleYearStage(yr, 'penetapanAktif')}
                        className={`min-h-7 px-2.5 py-0.5 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 transition-all border ${
                          yrAccess.penetapanAktif
                            ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/40'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border-zinc-300 dark:border-zinc-700'
                        }`}
                      >
                        {yrAccess.penetapanAktif ? (
                          <Unlock className="w-3 h-3" />
                        ) : (
                          <Lock className="w-3 h-3" />
                        )}
                        <span>{yrAccess.penetapanAktif ? 'Aktif' : 'Kunci'}</span>
                      </button>
                    </td>

                    <td className="py-2 px-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => toggleYearStage(yr, 'perubahanAktif')}
                        className={`min-h-7 px-2.5 py-0.5 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 transition-all border ${
                          yrAccess.perubahanAktif
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border-zinc-300 dark:border-zinc-700'
                        }`}
                      >
                        {yrAccess.perubahanAktif ? (
                          <Unlock className="w-3 h-3" />
                        ) : (
                          <Lock className="w-3 h-3" />
                        )}
                        <span>{yrAccess.perubahanAktif ? 'Aktif' : 'Kunci'}</span>
                      </button>
                    </td>

                    <td className="py-2 px-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => toggleYearStage(yr, 'renaksiTargetAktif')}
                        className={`min-h-7 px-2.5 py-0.5 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 transition-all border ${
                          isRenaksiOpen
                            ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/40'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border-zinc-300 dark:border-zinc-700'
                        }`}
                      >
                        {isRenaksiOpen ? (
                          <Unlock className="w-3 h-3" />
                        ) : (
                          <Lock className="w-3 h-3" />
                        )}
                        <span>{isRenaksiOpen ? 'Terbuka' : 'Kunci'}</span>
                      </button>
                    </td>

                    <td className="py-2 px-3">
                      <div className="flex items-center justify-center gap-1">
                        {(['I', 'II', 'III', 'IV'] as const).map((tw, idx) => {
                          const isOpen = twAktif[idx];
                          return (
                            <button
                              key={tw}
                              type="button"
                              aria-pressed={isOpen}
                              onClick={() =>
                                toggleYearTw(yr, idx as 0 | 1 | 2 | 3)
                              }
                              title={`TW ${tw} ${yr}: ${
                                isOpen ? 'Aktif' : 'Terkunci'
                              }`}
                              className={`min-h-7 min-w-11 px-2 py-0.5 rounded-md font-mono text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-all border ${
                                isOpen
                                  ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/40'
                                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border-zinc-300 dark:border-zinc-700'
                              }`}
                            >
                              {isOpen ? (
                                <Unlock className="w-2.5 h-2.5" />
                              ) : (
                                <Lock className="w-2.5 h-2.5" />
                              )}
                              <span>{tw}</span>
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => toggleAllTwForYear(yr, !allTwOpen)}
                          className="min-h-7 px-2 py-0.5 rounded-md text-[10px] font-bold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 ml-1"
                        >
                          {allTwOpen ? 'Kunci' : 'Semua'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pengaturan Tanggal Default Laporan PK & LKj */}
        {(() => {
          const activeYrAccess = periodeSettings.tahunRenja[selectedYear] || {
            penetapanAktif: true,
            perubahanAktif: true,
            renaksiTargetAktif: true,
            twAktif: [true, true, true, true] as [boolean, boolean, boolean, boolean],
          };
          const updateDefaultDocDate = (
            kind: 'pk' | 'tw1' | 'tw2' | 'tw3' | 'tw4',
            iso: string
          ) => {
            const nextEntry =
              kind === 'pk'
                ? { ...activeYrAccess, pkDefaultTanggalIso: iso || undefined }
                : {
                    ...activeYrAccess,
                    lkjDefaultTanggalIso: {
                      ...(activeYrAccess.lkjDefaultTanggalIso || {}),
                      [kind]: iso || undefined,
                    },
                  };
            onUpdatePeriodeSettings({
              ...periodeSettings,
              tahunRenja: {
                ...periodeSettings.tahunRenja,
                [selectedYear]: nextEntry,
              },
              lastUpdated: new Date().toISOString(),
            });
          };

          return (
            <div className="mt-3 p-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
              <div>
                <h4 className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
                  Tanggal Default Dokumen PK &amp; LKj (TA {selectedYear})
                </h4>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  Digunakan sebagai tanggal default di Portal Pegawai. Pegawai tetap dapat mengubah tanggalnya sendiri.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <div>
                  <label
                    htmlFor="default-date-pk"
                    className="block text-[10px] font-bold text-zinc-600 dark:text-zinc-400 mb-1"
                  >
                    PK {selectedYear}
                  </label>
                  <input
                    id="default-date-pk"
                    type="date"
                    value={activeYrAccess.pkDefaultTanggalIso || ''}
                    onChange={(e) => updateDefaultDocDate('pk', e.target.value)}
                    className="w-full min-h-8 px-2 py-1 text-[11px] font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                {(['tw1', 'tw2', 'tw3', 'tw4'] as const).map((twKey, idx) => (
                  <div key={twKey}>
                    <label
                      htmlFor={`default-date-lkj-${twKey}`}
                      className="block text-[10px] font-bold text-zinc-600 dark:text-zinc-400 mb-1"
                    >
                      LKj TW {['I', 'II', 'III', 'IV'][idx]}
                    </label>
                    <input
                      id={`default-date-lkj-${twKey}`}
                      type="date"
                      value={activeYrAccess.lkjDefaultTanggalIso?.[twKey] || ''}
                      onChange={(e) =>
                        updateDefaultDocDate(twKey, e.target.value)
                      }
                      className="w-full min-h-8 px-2 py-1 text-[11px] font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Compact Footer */}
      <div className="px-4 py-2.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs shrink-0">
        <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
          Perubahan otomatis tersimpan.
        </span>
        <button
          type="button"
          onClick={onClose}
          className="min-h-8 px-4 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold"
        >
          Selesai
        </button>
      </div>
    </ModalPortal>
  );
};
