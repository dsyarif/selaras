/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  GitFork,
  Table,
  Layers,
  ExternalLink,
  RotateCcw,
  AlertTriangle,
  Edit3,
  ChevronDown,
  ChevronRight,
  Download,
} from 'lucide-react';
import {
  RenstraKegiatan,
  RenstraPeriodArchive,
  RenstraProgram,
  RenstraSasaran,
  RenstraSubkegiatan,
  RenstraTujuan,
} from '../types/renstra';
import {
  formatRupiah,
  RENSTRA_PLAN_YEARS,
} from '../utils/cascadingRenstraData';
import { RenstraPohonKinerja } from './RenstraPohonKinerja';
import { RenstraMatrixTable } from './RenstraMatrixTable';
import { RenstraDetailModal } from './RenstraDetailModal';
import { ModalPortal } from './ModalPortal';
import { downloadXlsxFile } from '../utils/xlsxGenerator';
import { buildRenstraExportSheets } from '../utils/excelExportData';

interface RenstraOverviewProps {
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
  selectedYear: number;
  planYears?: number[];
  baselineYear?: number;
  prevBaselineYear?: number;
  periodLabel?: string;
  periods?: RenstraPeriodArchive[];
  activePeriodId?: string;
  onSwitchPeriod?: (periodId: string) => void;
  isEditable?: boolean;
  onOpenPeriodeSettings?: () => void;
  onEditTujuan: (tujuan: RenstraTujuan) => void;
  onEditSasaran: (sasaran: RenstraSasaran) => void;
  onEditProgram: (prog: RenstraProgram) => void;
  onEditKegiatan: (keg: RenstraKegiatan) => void;
  onEditSubkegiatan: (sub: RenstraSubkegiatan) => void;
  onResetRenstra: () => void;
}

type RenstraSubView = 'summary' | 'matrix' | 'tree';

export const RenstraOverview: React.FC<RenstraOverviewProps> = ({
  tujuans,
  programs,
  selectedYear,
  planYears = [...RENSTRA_PLAN_YEARS],
  baselineYear = 2025,
  prevBaselineYear = 2024,
  periodLabel = '2026-2030',
  periods = [],
  activePeriodId,
  onSwitchPeriod,
  isEditable = true,
  onOpenPeriodeSettings,
  onEditTujuan,
  onEditSasaran,
  onEditProgram,
  onEditKegiatan,
  onEditSubkegiatan,
  onResetRenstra,
}) => {
  const [subView, setSubView] = useState<RenstraSubView>('summary');
  const [activeModalProgramId, setActiveModalProgramId] = useState<string | null>(
    null
  );
  const [isResetRenstraModalOpen, setIsResetRenstraModalOpen] =
    useState<boolean>(false);
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(
    new Set()
  );

  const toggleSection = (id: string) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeModalProgram =
    programs.find((p) => p.id === activeModalProgramId) || null;

  const firstPlanYear = planYears[0] ?? 2026;
  const isBaselineYear = selectedYear <= baselineYear;
  const focusYear = isBaselineYear ? firstPlanYear : selectedYear;
  const allYears = [baselineYear, ...planYears];

  const totalTujuan = tujuans.length;
  const totalSasaran = tujuans.reduce(
    (sum, t) =>
      sum + t.indikatorList.reduce((sSum, ind) => sSum + ind.sasarans.length, 0),
    0
  );
  const totalPaguYear = programs.reduce(
    (sum, p) => sum + (p.pagu[focusYear] || 0),
    0
  );
  const totalPagu5Year = programs.reduce(
    (sum, p) =>
      sum + planYears.reduce((acc, yr) => acc + (p.pagu[yr] || 0), 0),
    0
  );

  const totalKegiatan = programs.reduce(
    (sum, p) =>
      sum + p.indikatorList.reduce((kSum, ind) => kSum + ind.kegiatans.length, 0),
    0
  );
  const totalSubkegiatan = programs.reduce(
    (sum, p) =>
      sum +
      p.indikatorList.reduce(
        (kSum, ind) =>
          kSum +
          ind.kegiatans.reduce((sSum, keg) => sSum + keg.subkegiatans.length, 0),
        0
      ),
    0
  );

  return (
    <div className="space-y-4 text-zinc-900 dark:text-zinc-100">
      {/* Banner jika Periode Dokumen Renstra sedang Terkunci */}
      {!isEditable && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="text-rose-800 dark:text-rose-300 font-medium">
            <strong>Periode Renstra Terkunci (Mode Baca):</strong> Aktifkan periode jika ingin mengubah target atau pagu.
          </div>
          {onOpenPeriodeSettings && (
            <button
              type="button"
              onClick={onOpenPeriodeSettings}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold shrink-0"
            >
              Atur Periode
            </button>
          )}
        </div>
      )}

      {/* Header Ringkasan & Navigasi Sub-Tampilan */}
      <div className="p-4 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3.5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800">
            <span className="text-[11px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
              Struktur Strategis
            </span>
            <div className="text-sm sm:text-base font-extrabold text-zinc-900 dark:text-zinc-100 mt-1">
              {totalTujuan} Tujuan · {totalSasaran} Sasaran · {programs.length} Program
            </div>
          </div>

          <div className="p-3 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800">
            <span className="text-[11px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
              Cakupan Operasional
            </span>
            <div className="text-sm sm:text-base font-extrabold text-zinc-900 dark:text-zinc-100 mt-1">
              {totalKegiatan} Kegiatan · {totalSubkegiatan} Sub Kegiatan
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-500/30">
            <span className="text-[11px] font-mono uppercase text-amber-800 dark:text-amber-300 font-bold">
              Pagu Renstra {focusYear}
              {isBaselineYear ? ` (${prevBaselineYear}-${baselineYear} Baseline)` : ''}
            </span>
            <div className="text-base font-mono font-extrabold text-amber-800 dark:text-amber-300 mt-1 truncate tabular-nums">
              {formatRupiah(totalPaguYear)}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800">
            <span className="text-[11px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
              Total Pagu {periodLabel}
            </span>
            <div className="text-base font-mono font-extrabold text-zinc-900 dark:text-zinc-100 mt-1 truncate tabular-nums">
              {formatRupiah(totalPagu5Year)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-zinc-200 dark:border-zinc-800">
          <div className="inline-flex items-center gap-1 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setSubView('summary')}
              aria-pressed={subView === 'summary'}
              className={`min-h-8 px-3 py-1 text-xs font-bold rounded-lg transition-colors inline-flex items-center gap-1.5 ${
                subView === 'summary'
                  ? 'bg-amber-700 text-white'
                  : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ringkasan</span>
            </button>

            <button
              type="button"
              onClick={() => setSubView('matrix')}
              aria-pressed={subView === 'matrix'}
              className={`min-h-8 px-3 py-1 text-xs font-bold rounded-lg transition-colors inline-flex items-center gap-1.5 ${
                subView === 'matrix'
                  ? 'bg-amber-700 text-white'
                  : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Table className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Matriks {periodLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => setSubView('tree')}
              aria-pressed={subView === 'tree'}
              className={`min-h-8 px-3 py-1 text-xs font-bold rounded-lg transition-colors inline-flex items-center gap-1.5 ${
                subView === 'tree'
                  ? 'bg-amber-700 text-white'
                  : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <GitFork className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pohon Kinerja</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {periods.length > 0 && onSwitchPeriod && (
              <div className="inline-flex items-center gap-1.5">
                <select
                  aria-label="Pilih Periode Renstra 5 Tahunan"
                  value={activePeriodId || periodLabel}
                  onChange={(e) => onSwitchPeriod(e.target.value)}
                  className="min-h-8 px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs font-mono font-bold text-zinc-900 dark:text-zinc-100"
                >
                  {periods.map((p) => (
                    <option key={p.id} value={p.id}>
                      Renstra {p.label}
                    </option>
                  ))}
                </select>
                {onOpenPeriodeSettings && (
                  <button
                    type="button"
                    onClick={onOpenPeriodeSettings}
                    className="min-h-8 px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 border border-zinc-300 dark:border-zinc-700 text-xs font-bold text-zinc-800 dark:text-zinc-200"
                  >
                    + Periode
                  </button>
                )}
              </div>
            )}
            <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 hidden xl:inline">
              Baseline: {prevBaselineYear} &amp; {baselineYear} · Renstra: {periodLabel}
            </span>
            <button
              type="button"
              onClick={() =>
                downloadXlsxFile(
                  `Renstra_${periodLabel.replace(/\s+/g, '_')}.xlsx`,
                  buildRenstraExportSheets(tujuans, programs, planYears)
                )
              }
              title="Ekspor seluruh data Renstra (Tujuan, Sasaran, Program, Kegiatan, Sub Kegiatan) ke Excel (.xlsx)"
              className="min-h-8 px-3 py-1 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Ekspor Excel</span>
            </button>
            <button
              type="button"
              disabled={!isEditable}
              onClick={() => setIsResetRenstraModalOpen(true)}
              className="min-h-8 px-3 py-1 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-zinc-700 dark:text-zinc-200 hover:text-rose-600 dark:hover:text-rose-400 border border-zinc-300 dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* TAMPILAN 1: RINGKASAN TABULAR MUDAH DIBACA */}
      {subView === 'summary' && (
        <div className="space-y-4">
          {/* Blok Tujuan & Sasaran */}
          {tujuans.map((tujuan) => {
            const isCollapsed = collapsedSections.has(tujuan.id);
            return (
              <div
                key={tujuan.id}
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-xs"
              >
                <div className="px-4 py-3.5 bg-zinc-900 text-white flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleSection(tujuan.id)}
                    className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-amber-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                    <span className="px-2 py-0.5 rounded bg-amber-600 text-white font-mono text-[11px] font-bold shrink-0">
                      {tujuan.kode}
                    </span>
                    <span className="text-sm font-bold text-zinc-100 truncate">
                      {tujuan.nama}
                    </span>
                  </button>

                  {isEditable && (
                    <button
                      type="button"
                      onClick={() => onEditTujuan(tujuan)}
                      className="min-h-8 px-3 py-1 rounded-lg bg-zinc-800 hover:bg-amber-700 text-zinc-100 text-xs font-bold inline-flex items-center gap-1.5 border border-zinc-700 shrink-0"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit Tujuan</span>
                    </button>
                  )}
                </div>

                {!isCollapsed && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                        <tr>
                          <th className="px-4 py-2.5 min-w-[260px]">
                            Tujuan / Sasaran &amp; Indikator
                          </th>
                          <th className="px-2 py-2.5 text-center">Satuan</th>
                          <th className="px-2 py-2.5 text-center bg-stone-200/60 dark:bg-zinc-800/60">
                            Base {String(prevBaselineYear).slice(-2)}
                          </th>
                          <th className="px-2 py-2.5 text-center bg-stone-200/60 dark:bg-zinc-800/60">
                            Base {String(baselineYear).slice(-2)}
                          </th>
                          {planYears.map((yr) => (
                            <th
                              key={yr}
                              className={`px-2.5 py-2.5 text-center ${
                                yr === focusYear
                                  ? 'text-amber-700 dark:text-amber-400 font-extrabold'
                                  : ''
                              }`}
                            >
                              {yr}
                            </th>
                          ))}
                          <th className="px-3 py-2.5 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                        {tujuan.indikatorList.map((indTuj, idx) => (
                          <React.Fragment key={indTuj.id}>
                            <tr className="bg-amber-50/40 dark:bg-amber-950/15">
                              <td className="px-4 py-2.5">
                                <span className="text-[10px] font-mono font-bold text-amber-700 dark:text-amber-400 uppercase">
                                  Indikator Tujuan #{idx + 1}
                                </span>
                                <div className="font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
                                  {indTuj.nama}
                                </div>
                              </td>
                              <td className="px-2 py-2.5 text-center text-zinc-600 dark:text-zinc-400">
                                {indTuj.satuan}
                              </td>
                              <td className="px-2 py-2.5 text-center font-mono font-semibold text-zinc-700 dark:text-zinc-300 bg-stone-50/80 dark:bg-zinc-900/50">
                                {indTuj.baseline2024 ?? '-'}
                              </td>
                              <td className="px-2 py-2.5 text-center font-mono font-semibold text-zinc-700 dark:text-zinc-300 bg-stone-50/80 dark:bg-zinc-900/50">
                                {indTuj.targets[baselineYear] ?? '-'}
                              </td>
                              {planYears.map((yr) => (
                                <td
                                  key={yr}
                                  className={`px-2.5 py-2.5 text-center font-mono tabular-nums ${
                                    yr === focusYear
                                      ? 'font-extrabold text-amber-700 dark:text-amber-400'
                                      : 'font-semibold text-zinc-800 dark:text-zinc-200'
                                  }`}
                                >
                                  {indTuj.targets[yr] ?? '-'}
                                </td>
                              ))}
                              <td className="px-3 py-2.5 text-center">-</td>
                            </tr>

                            {indTuj.sasarans.map((sasaran) =>
                              sasaran.indikatorList.map((indSas) => (
                                <tr
                                  key={indSas.id}
                                  className="hover:bg-stone-50/80 dark:hover:bg-zinc-800/30"
                                >
                                  <td className="px-4 py-2.5 pl-7">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-stone-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200">
                                        {sasaran.kode}
                                      </span>
                                      {indSas.isIKU && (
                                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-700 text-white">
                                          IKU
                                        </span>
                                      )}
                                      <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                                        {sasaran.nama}
                                      </span>
                                    </div>
                                    <div className="font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                                      {indSas.nama}
                                    </div>
                                  </td>
                                  <td className="px-2 py-2.5 text-center text-zinc-600 dark:text-zinc-400">
                                    {indSas.satuan}
                                  </td>
                                  <td className="px-2 py-2.5 text-center font-mono text-zinc-700 dark:text-zinc-300 bg-stone-50/50 dark:bg-zinc-900/40">
                                    {indSas.baseline2024 ?? '-'}
                                  </td>
                                  <td className="px-2 py-2.5 text-center font-mono text-zinc-700 dark:text-zinc-300 bg-stone-50/50 dark:bg-zinc-900/40">
                                    {indSas.targets[baselineYear] ?? '-'}
                                  </td>
                                  {planYears.map((yr) => (
                                    <td
                                      key={yr}
                                      className={`px-2.5 py-2.5 text-center font-mono tabular-nums ${
                                        yr === focusYear
                                          ? 'font-extrabold text-amber-700 dark:text-amber-400'
                                          : 'text-zinc-800 dark:text-zinc-200'
                                      }`}
                                    >
                                      {indSas.targets[yr] ?? '-'}
                                    </td>
                                  ))}
                                  <td className="px-3 py-2.5 text-center">
                                    {isEditable && (
                                      <button
                                        type="button"
                                        onClick={() => onEditSasaran(sasaran)}
                                        className="min-h-7 px-2 py-1 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-amber-700 hover:text-white text-zinc-700 dark:text-zinc-200 text-[11px] font-bold inline-flex items-center gap-1"
                                      >
                                        <Edit3 className="w-3 h-3" />
                                        <span>Edit</span>
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              ))
                            )}
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}

          {/* Blok Program -> Indikator & Kegiatan (Tabular Ringkas) */}
          {programs.map((prog) => {
            const isCollapsed = collapsedSections.has(prog.id);
            return (
              <div
                key={prog.id}
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-xs"
              >
                {/* Header Program */}
                <div className="px-4 py-3.5 bg-stone-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleSection(prog.id)}
                    className="flex items-start gap-2.5 text-left min-w-0 flex-1"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-amber-700 dark:text-amber-400 mt-1 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-amber-700 dark:text-amber-400 mt-1 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300">
                          {prog.kode}
                        </span>
                        <h3 className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                          {prog.nama}
                        </h3>
                      </div>
                      <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                        Outcome: {prog.outcome}
                      </div>
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isEditable && (
                      <button
                        type="button"
                        onClick={() => onEditProgram(prog)}
                        className="min-h-8 px-3 py-1 rounded-lg bg-stone-200/80 dark:bg-zinc-800 hover:bg-amber-700 hover:text-white text-zinc-800 dark:text-zinc-200 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Edit Target</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveModalProgramId(prog.id)}
                      className="min-h-8 px-3 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <span>Sub Kegiatan</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 dark:divide-zinc-800 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-xs">
                  {planYears.map((yr) => (
                    <div
                      key={yr}
                      className={`px-3 py-2 ${
                        yr === focusYear
                          ? 'bg-amber-50/70 dark:bg-amber-950/25'
                          : ''
                      }`}
                    >
                      <div className="text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                        Pagu {yr}
                      </div>
                      <div
                        className={`font-mono font-bold tabular-nums mt-0.5 truncate ${
                          yr === focusYear
                            ? 'text-amber-800 dark:text-amber-300'
                            : 'text-zinc-900 dark:text-zinc-100'
                        }`}
                      >
                        {formatRupiah(prog.pagu[yr] || 0)}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tabel Indikator Program & Kegiatan */}
                {!isCollapsed && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-stone-100/70 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                        <tr>
                          <th className="px-4 py-2 min-w-[260px]">
                            Indikator Program / Kegiatan
                          </th>
                          <th className="px-2 py-2 text-center">Satuan</th>
                          <th className="px-2 py-2 text-center bg-stone-200/50 dark:bg-zinc-800/50">
                            Base {String(prevBaselineYear).slice(-2)}
                          </th>
                          <th className="px-2 py-2 text-center bg-stone-200/50 dark:bg-zinc-800/50">
                            Base {String(baselineYear).slice(-2)}
                          </th>
                          <th className="px-2.5 py-2 text-center text-amber-700 dark:text-amber-400">
                            Target {focusYear}
                          </th>
                          <th className="px-3 py-2 text-right">
                            Pagu {focusYear}
                          </th>
                          <th className="px-3 py-2 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                        {prog.indikatorList.map((ind, indIndex) => (
                          <React.Fragment key={ind.id}>
                            <tr className="bg-stone-50/70 dark:bg-zinc-950/50">
                              <td className="px-4 py-2.5">
                                <span className="text-[10px] font-mono font-bold uppercase text-amber-700 dark:text-amber-400">
                                  Indikator Program #{indIndex + 1}
                                </span>
                                <div className="font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
                                  {ind.nama}
                                </div>
                              </td>
                              <td className="px-2 py-2.5 text-center text-zinc-600 dark:text-zinc-400">
                                {ind.satuan}
                              </td>
                              <td className="px-2 py-2.5 text-center font-mono text-zinc-700 dark:text-zinc-300">
                                {ind.baseline2024 ?? '-'}
                              </td>
                              <td className="px-2 py-2.5 text-center font-mono text-zinc-700 dark:text-zinc-300">
                                {ind.targets[baselineYear] ?? '-'}
                              </td>
                              <td className="px-2.5 py-2.5 text-center font-mono font-extrabold text-amber-700 dark:text-amber-400">
                                {ind.targets[focusYear] ?? '-'}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold text-zinc-700 dark:text-zinc-300 whitespace-nowrap tabular-nums">
                                {ind.pagu[focusYear] > 0
                                  ? formatRupiah(ind.pagu[focusYear])
                                  : '-'}
                              </td>
                              <td className="px-3 py-2.5 text-center">-</td>
                            </tr>

                            {ind.kegiatans.map((keg) => (
                              <tr
                                key={keg.id}
                                className="hover:bg-stone-50/80 dark:hover:bg-zinc-800/30"
                              >
                                <td className="px-4 py-2.5 pl-7">
                                  <div className="font-mono text-[11px] font-bold text-zinc-600 dark:text-zinc-400">
                                    {keg.kode} · {keg.subkegiatans.length} Sub Kegiatan
                                  </div>
                                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                    {keg.nama}
                                  </div>
                                </td>
                                <td className="px-2 py-2.5 text-center text-zinc-600 dark:text-zinc-400">
                                  {keg.satuan}
                                </td>
                                <td className="px-2 py-2.5 text-center font-mono text-zinc-700 dark:text-zinc-300">
                                  {keg.baseline2024?.target ?? '-'}
                                </td>
                                <td className="px-2 py-2.5 text-center font-mono text-zinc-700 dark:text-zinc-300">
                                  {keg.targets[baselineYear] ?? '-'}
                                </td>
                                <td className="px-2.5 py-2.5 text-center font-mono font-bold text-zinc-900 dark:text-zinc-100">
                                  {keg.targets[focusYear] ?? '-'}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap tabular-nums">
                                  {formatRupiah(keg.pagu[focusYear] || 0)}
                                </td>
                                <td className="px-3 py-2.5 text-center">
                                  {isEditable && (
                                    <button
                                      type="button"
                                      onClick={() => onEditKegiatan(keg)}
                                      className="min-h-7 px-2 py-1 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-amber-700 hover:text-white text-zinc-700 dark:text-zinc-200 text-[11px] font-bold inline-flex items-center gap-1"
                                    >
                                      <Edit3 className="w-3 h-3" />
                                      <span>Edit</span>
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {subView === 'tree' && (
        <RenstraPohonKinerja
          tujuans={tujuans}
          programs={programs}
          selectedYear={focusYear}
          onEditTujuan={(t) => {
            if (isEditable) onEditTujuan(t);
          }}
          onEditSasaran={(s) => {
            if (isEditable) onEditSasaran(s);
          }}
          onEditProgram={(prog) => {
            if (isEditable) onEditProgram(prog);
          }}
          onEditKegiatan={(keg) => {
            if (isEditable) onEditKegiatan(keg);
          }}
          onEditSubkegiatan={(sub) => {
            if (isEditable) onEditSubkegiatan(sub);
          }}
        />
      )}

      {subView === 'matrix' && (
        <RenstraMatrixTable
          tujuans={tujuans}
          programs={programs}
          selectedYear={focusYear}
          planYears={planYears}
          baselineYear={baselineYear}
          prevBaselineYear={prevBaselineYear}
          onEditTujuan={(t) => {
            if (isEditable) onEditTujuan(t);
          }}
          onEditSasaran={(s) => {
            if (isEditable) onEditSasaran(s);
          }}
          onEditProgram={(prog) => {
            if (isEditable) onEditProgram(prog);
          }}
          onEditKegiatan={(keg) => {
            if (isEditable) onEditKegiatan(keg);
          }}
          onEditSubkegiatan={(sub) => {
            if (isEditable) onEditSubkegiatan(sub);
          }}
        />
      )}

      {/* Modal Detail Renstra Drilldown */}
      {activeModalProgram && (
        <RenstraDetailModal
          program={activeModalProgram}
          selectedYear={focusYear}
          renstraYears={allYears}
          onClose={() => setActiveModalProgramId(null)}
          onEditProgram={
            isEditable
              ? (prog) => {
                  onEditProgram(prog);
                }
              : undefined
          }
          onEditKegiatan={
            isEditable
              ? (keg) => {
                  onEditKegiatan(keg);
                }
              : undefined
          }
          onEditSubkegiatan={
            isEditable
              ? (sub) => {
                  onEditSubkegiatan(sub);
                }
              : undefined
          }
        />
      )}

      {/* Confirm Reset Data Renstra Modal */}
      {isResetRenstraModalOpen && (
        <ModalPortal
          onClose={() => setIsResetRenstraModalOpen(false)}
          maxWidthClass="max-w-md"
          ariaLabelledBy="reset-renstra-title"
        >
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h3 id="reset-renstra-title" className="font-bold text-base">
                Reset Data Renstra
              </h3>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
              Kembalikan seluruh data Program, Indikator, Kegiatan, Subkegiatan, Target, dan Pagu (2026-2030) ke kondisi awal dokumen Renstra?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsResetRenstraModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-semibold hover:bg-zinc-300 dark:hover:bg-zinc-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetRenstra();
                  setIsResetRenstraModalOpen(false);
                  setActiveModalProgramId(null);
                }}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ya, Reset</span>
              </button>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
