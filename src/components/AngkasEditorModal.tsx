/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Eye,
  Lock,
  Save,
  Wallet,
  X,
  Clock,
} from 'lucide-react';
import { AngkasRecord, RenjaTahapanType } from '../types/renstra';
import {
  calculateAngkasBreakdown,
  formatIDR,
  makeAngkasKey,
  MONTH_FULL_LABELS,
  MONTH_SHORT_LABELS,
  normalizeMonths,
  splitPaguEvenlyMonths,
} from '../utils/angkasData';
import { formatAuditStamp } from '../utils/auditTrail';
import { ModalPortal } from './ModalPortal';

interface AngkasEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: 'edit' | 'detail';
  year: number;
  tahapan: RenjaTahapanType;
  subkegiatanKode: string;
  nama: string;
  paguRenja: number;
  existingRecord?: AngkasRecord;
  onSave: (record: AngkasRecord, syncPaguToRenja?: boolean) => void;
  isLocked?: boolean;
}

export const AngkasEditorModal: React.FC<AngkasEditorModalProps> = ({
  isOpen,
  onClose,
  mode = 'edit',
  year,
  tahapan,
  subkegiatanKode,
  nama,
  paguRenja,
  existingRecord,
  onSave,
  isLocked = false,
}) => {
  const [monthStrings, setMonthStrings] = useState<string[]>(
    Array(12).fill('0')
  );
  const [catatan, setCatatan] = useState<string>('');
  const [syncPaguToRenja, setSyncPaguToRenja] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    const initialMonths = normalizeMonths(existingRecord?.months);
    setMonthStrings(initialMonths.map((m) => String(m)));
    setCatatan(existingRecord?.catatan ?? '');
    setSyncPaguToRenja(false);
  }, [isOpen, existingRecord, subkegiatanKode, year, tahapan]);

  const numericMonths = useMemo(() => {
    return monthStrings.map((val) => {
      const cleaned = val.replace(/[^0-9]/g, '');
      const n = Number(cleaned);
      return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
    });
  }, [monthStrings]);

  const breakdown = useMemo(
    () => calculateAngkasBreakdown(numericMonths),
    [numericMonths]
  );

  const diffFromRenja = breakdown.total - paguRenja;
  const isMatchedWithRenja = breakdown.total === paguRenja;

  if (!isOpen) return null;

  const isDetailMode = mode === 'detail';

  const handleMonthChange = (idx: number, raw: string) => {
    const digitsOnly = raw.replace(/[^0-9]/g, '');
    setMonthStrings((prev) => {
      const next = [...prev];
      next[idx] = digitsOnly;
      return next;
    });
  };

  const handleDistributeEvenly12Months = () => {
    if (isLocked || isDetailMode) return;
    const targetPagu = paguRenja > 0 ? paguRenja : breakdown.total;
    const split = splitPaguEvenlyMonths(targetPagu);
    setMonthStrings(split.map(String));
  };

  const handleDistributeQuarterlyStartMonth = () => {
    if (isLocked || isDetailMode) return;
    const targetPagu = paguRenja > 0 ? paguRenja : breakdown.total;
    const perTw = Math.floor(targetPagu / 4);
    const rem = Math.round(targetPagu - perTw * 4);
    const months = Array(12).fill(0);
    months[0] = perTw + rem;
    months[3] = perTw;
    months[6] = perTw;
    months[9] = perTw;
    setMonthStrings(months.map(String));
  };

  const handleClearMonths = () => {
    if (isLocked || isDetailMode) return;
    setMonthStrings(Array(12).fill('0'));
  };

  const handleFitDifferenceToDec = () => {
    if (isLocked || isDetailMode || paguRenja <= 0) return;
    const currentSumFirst11 = numericMonths
      .slice(0, 11)
      .reduce((a, b) => a + b, 0);
    const remainingForDec = Math.max(0, paguRenja - currentSumFirst11);
    setMonthStrings((prev) => {
      const next = [...prev];
      next[11] = String(remainingForDec);
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked || isDetailMode) return;

    const record: AngkasRecord = {
      key: makeAngkasKey(year, subkegiatanKode),
      year,
      subkegiatanKode,
      nama,
      months: breakdown.months,
      total: breakdown.total,
      catatan: catatan.trim() || undefined,
    };

    onSave(record, syncPaguToRenja);
    onClose();
  };

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-4xl"
      ariaLabelledBy="angkas-editor-title"
    >
      {/* Header */}
      <div className="bg-zinc-950 text-white px-5 py-4 border-b border-zinc-800 flex items-start justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-amber-400">
              {isDetailMode ? (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {isDetailMode ? 'Ringkasan Angkas' : 'Input Angkas'} · {tahapan}{' '}
              {year}
            </span>
            <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-200 font-bold">
              {subkegiatanKode}
            </span>
            {isLocked && !isDetailMode && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                <Lock className="w-3 h-3" aria-hidden="true" /> Terkunci
              </span>
            )}
          </div>
          <h2
            id="angkas-editor-title"
            className="mt-1 text-base font-extrabold text-white leading-snug"
          >
            {nama}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup dialog"
          className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 shrink-0"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {isDetailMode ? (
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Komparasi Singkat Pagu Renja vs Angkas */}
          <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <div className="text-[10px] font-mono uppercase text-zinc-500">
                  Pagu Renja ({tahapan})
                </div>
                <div className="mt-0.5 font-mono text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                  {formatIDR(paguRenja)}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase text-amber-700 dark:text-amber-400">
                  Total Angkas (Jan-Des)
                </div>
                <div className="mt-0.5 font-mono text-sm font-extrabold text-amber-700 dark:text-amber-400">
                  {formatIDR(breakdown.total)}
                </div>
              </div>
            </div>

            <div className="text-xs font-bold">
              {isMatchedWithRenja ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  Sesuai Pagu Renja
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-mono text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Selisih {diffFromRenja > 0 ? '+' : ''}
                  {formatIDR(diffFromRenja)}
                </span>
              )}
            </div>
            {formatAuditStamp(existingRecord?.updatedAt, existingRecord?.updatedBy) && (
              <div className="w-full pt-2 border-t border-zinc-200 dark:border-zinc-800 inline-flex items-center gap-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{formatAuditStamp(existingRecord?.updatedAt, existingRecord?.updatedBy)}</span>
              </div>
            )}
          </div>

          {/* Ringkasan Semester & Triwulan dalam 1 tabel bersih */}
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <table className="w-full text-xs text-right border-collapse">
              <thead>
                <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                  <th className="py-2.5 px-3 text-left">Periode</th>
                  <th className="py-2.5 px-3">TW I</th>
                  <th className="py-2.5 px-3">TW II</th>
                  <th className="py-2.5 px-3">TW III</th>
                  <th className="py-2.5 px-3">TW IV</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 font-mono">
                <tr className="bg-white dark:bg-zinc-900">
                  <td className="py-2.5 px-3 text-left font-sans font-semibold text-zinc-700 dark:text-zinc-300">
                    Pada Triwulan
                  </td>
                  {breakdown.padaTw.map((val, i) => (
                    <td key={i} className="py-2.5 px-3 font-bold">
                      {formatIDR(val)}
                    </td>
                  ))}
                </tr>
                <tr className="bg-amber-50/40 dark:bg-amber-950/20">
                  <td className="py-2.5 px-3 text-left font-sans font-bold text-amber-800 dark:text-amber-300">
                    Akumulasi s.d. TW
                  </td>
                  {breakdown.sdTw.map((val, i) => (
                    <td
                      key={i}
                      className="py-2.5 px-3 font-extrabold text-amber-700 dark:text-amber-400"
                    >
                      {formatIDR(val)}
                    </td>
                  ))}
                </tr>
                <tr className="bg-stone-50 dark:bg-zinc-950/60">
                  <td className="py-2.5 px-3 text-left font-sans font-semibold text-zinc-700 dark:text-zinc-300">
                    Per Semester
                  </td>
                  <td colSpan={2} className="py-2.5 px-3 font-bold">
                    Sem I: {formatIDR(breakdown.semester[0])}
                  </td>
                  <td colSpan={2} className="py-2.5 px-3 font-bold">
                    Sem II: {formatIDR(breakdown.semester[1])}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Rincian 12 Bulan */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {MONTH_FULL_LABELS.map((monthName, idx) => (
              <div
                key={monthName}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2"
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                  <span>
                    {idx + 1}. {monthName}
                  </span>
                  <span className="font-mono text-[10px]">
                    TW {Math.floor(idx / 3) + 1}
                  </span>
                </div>
                <div
                  className={`mt-1 font-mono text-xs font-extrabold ${
                    breakdown.months[idx] > 0
                      ? 'text-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  {formatIDR(breakdown.months[idx])}
                </div>
              </div>
            ))}
          </div>

          {catatan && (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 p-3 text-xs text-zinc-700 dark:text-zinc-300">
              <strong className="text-zinc-900 dark:text-zinc-100">
                Catatan:{' '}
              </strong>
              {catatan}
            </div>
          )}

          <div className="flex justify-end border-t border-zinc-200 dark:border-zinc-800 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-9 px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-bold"
            >
              Tutup
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-4 text-xs"
        >
          {/* Ringkasan Pagu & Aksi Bagi Cepat */}
          <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <div className="text-[10px] font-mono uppercase text-zinc-500">
                  Pagu Renja ({tahapan})
                </div>
                <div className="font-mono text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                  {formatIDR(paguRenja)}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase text-amber-700 dark:text-amber-400">
                  Total Input (Jan-Des)
                </div>
                <div className="font-mono text-sm font-extrabold text-amber-700 dark:text-amber-400">
                  {formatIDR(breakdown.total)}
                </div>
              </div>
            </div>

            {!isLocked && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDistributeEvenly12Months}
                  className="min-h-8 inline-flex items-center gap-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 px-3 py-1 text-[11px] font-bold text-white"
                >
                  <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Bagi Rata 12 Bulan</span>
                </button>
                <button
                  type="button"
                  onClick={handleDistributeQuarterlyStartMonth}
                  className="min-h-8 inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-stone-100 px-3 py-1 text-[11px] font-bold text-zinc-800 dark:text-zinc-200"
                >
                  <span>Bagi 4 Triwulan</span>
                </button>
                {!isMatchedWithRenja && paguRenja > 0 && (
                  <button
                    type="button"
                    onClick={handleFitDifferenceToDec}
                    className="min-h-8 inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300"
                  >
                    Sesuaikan Sisa ke Des
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleClearMonths}
                  className="min-h-8 inline-flex items-center rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300"
                >
                  Set Rp 0
                </button>
              </div>
            )}
          </div>

          {/* Input 12 Bulan per Triwulan */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {[0, 1, 2, 3].map((twIdx) => {
              const startMonth = twIdx * 3;
              return (
                <div
                  key={twIdx}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5"
                >
                  <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2 mb-3">
                    <span className="font-bold text-zinc-900 dark:text-zinc-100">
                      TW {['I', 'II', 'III', 'IV'][twIdx]} (
                      {MONTH_SHORT_LABELS[startMonth]} -{' '}
                      {MONTH_SHORT_LABELS[startMonth + 2]})
                    </span>
                    <span className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                      {formatIDR(breakdown.padaTw[twIdx])}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {[0, 1, 2].map((offset) => {
                      const mIdx = startMonth + offset;
                      const inputId = `angkas-month-${mIdx}`;
                      return (
                        <div
                          key={mIdx}
                          className="grid grid-cols-12 items-center gap-2"
                        >
                          <label
                            htmlFor={inputId}
                            className="col-span-5 text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                          >
                            {mIdx + 1}. {MONTH_FULL_LABELS[mIdx]}
                          </label>
                          <div className="col-span-7 relative">
                            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-mono text-zinc-400">
                              Rp
                            </span>
                            <input
                              id={inputId}
                              type="text"
                              inputMode="numeric"
                              disabled={isLocked}
                              value={monthStrings[mIdx]}
                              onChange={(e) =>
                                handleMonthChange(mIdx, e.target.value)
                              }
                              placeholder="0"
                              className="w-full min-h-8 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 pl-8 pr-3 py-1 font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Validasi Pagu Renja vs Total Angkas */}
          <div
            className={`rounded-xl border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              isMatchedWithRenja
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold">
              {isMatchedWithRenja ? (
                <>
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Total Angkas sesuai dengan Pagu Renja.</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Selisih dengan Pagu Renja: {diffFromRenja > 0 ? '+' : ''}
                    {formatIDR(diffFromRenja)}
                  </span>
                </>
              )}
            </div>

            {!isMatchedWithRenja && !isLocked && (
              <label className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-bold text-zinc-900 dark:text-zinc-100 shrink-0">
                <input
                  type="checkbox"
                  checked={syncPaguToRenja}
                  onChange={(e) => setSyncPaguToRenja(e.target.checked)}
                  className="rounded border-zinc-400 text-amber-700"
                />
                <span>Samakan Pagu Renja ke {formatIDR(breakdown.total)}</span>
              </label>
            )}
          </div>

          <div>
            <label
              htmlFor="angkas-catatan-input"
              className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1"
            >
              Catatan (Opsional)
            </label>
            <input
              id="angkas-catatan-input"
              type="text"
              disabled={isLocked}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Catatan penarikan dana..."
              className="w-full min-h-9 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-zinc-200 dark:border-zinc-800 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-9 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-4 py-2 text-xs font-bold text-zinc-700 dark:text-zinc-200 hover:bg-stone-100"
            >
              Batal
            </button>
            {!isLocked && (
              <button
                type="submit"
                className="min-h-9 inline-flex items-center gap-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 px-4 py-2 text-xs font-bold text-white"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Simpan Angkas</span>
              </button>
            )}
          </div>
        </form>
      )}
    </ModalPortal>
  );
};
