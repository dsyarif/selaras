/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  Save,
  Edit3,
  Eye,
  CheckCircle2,
  AlertCircle,
  Calculator,
  Clock,
} from 'lucide-react';
import {
  RenaksiLevelType,
  RenaksiRecord,
  RenaksiTipeIndikator,
  RenjaTahapanType,
} from '../types/renstra';
import {
  TIPE_INDIKATOR_LABELS,
  autoDistributeTargetToTriwulan,
  calculateSdTriwulan,
} from '../utils/renaksiData';
import { formatRupiah } from '../utils/cascadingRenstraData';
import { formatAuditStamp } from '../utils/auditTrail';
import { ModalPortal } from './ModalPortal';

export interface RenaksiModalItemData {
  key: string;
  year: number;
  level: RenaksiLevelType;
  refId: string;
  kode: string;
  nama: string;
  indikator: string;
  satuan: string;
  targetTahunan: number | string;
  paguTahunan: number;
  bidangNama: string;
  pengampuNames: string[];
  existingRecord?: RenaksiRecord;
}

interface RenaksiEditorModalProps {
  tahapan: RenjaTahapanType;
  selectedYear: number;
  item: RenaksiModalItemData;
  isEditable: boolean;
  initialViewMode?: 'detail' | 'edit';
  onSave: (tahapan: RenjaTahapanType, record: RenaksiRecord) => void;
  onClose: () => void;
}

export const RenaksiEditorModal: React.FC<RenaksiEditorModalProps> = ({
  tahapan,
  selectedYear,
  item,
  isEditable,
  initialViewMode,
  onSave,
  onClose,
}) => {
  const [viewMode, setViewMode] = useState<'detail' | 'edit'>(
    !isEditable ? 'detail' : initialViewMode || 'edit'
  );

  const initialTipe: RenaksiTipeIndikator =
    item.existingRecord?.tipeIndikator || 'akumulatif';

  const defaultDist = autoDistributeTargetToTriwulan(
    initialTipe,
    item.targetTahunan
  );

  const [tipeIndikator, setTipeIndikator] =
    useState<RenaksiTipeIndikator>(initialTipe);
  const [tw1, setTw1] = useState<string>(
    item.existingRecord ? String(item.existingRecord.tw1) : String(defaultDist.tw1)
  );
  const [tw2, setTw2] = useState<string>(
    item.existingRecord ? String(item.existingRecord.tw2) : String(defaultDist.tw2)
  );
  const [tw3, setTw3] = useState<string>(
    item.existingRecord ? String(item.existingRecord.tw3) : String(defaultDist.tw3)
  );
  const [tw4, setTw4] = useState<string>(
    item.existingRecord ? String(item.existingRecord.tw4) : String(defaultDist.tw4)
  );
  const [catatan, setCatatan] = useState<string>(
    item.existingRecord?.catatan || ''
  );

  const numTw1 = Number(tw1) || 0;
  const numTw2 = Number(tw2) || 0;
  const numTw3 = Number(tw3) || 0;
  const numTw4 = Number(tw4) || 0;

  const sdResult = calculateSdTriwulan(
    tipeIndikator,
    numTw1,
    numTw2,
    numTw3,
    numTw4
  );

  const numericTargetTahunan = Number(item.targetTahunan) || 0;
  const isTargetMatching =
    Math.abs(sdResult.sdTw4 - numericTargetTahunan) < 0.001 &&
    (tipeIndikator === 'akumulatif' ||
      Math.abs(numTw4 - numericTargetTahunan) < 0.001);

  const handleAutoDistribute = (nextTipe: RenaksiTipeIndikator = tipeIndikator) => {
    const dist = autoDistributeTargetToTriwulan(nextTipe, item.targetTahunan);
    setTw1(String(dist.tw1));
    setTw2(String(dist.tw2));
    setTw3(String(dist.tw3));
    setTw4(String(dist.tw4));
  };

  const handleChangeTipe = (nextTipe: RenaksiTipeIndikator) => {
    setTipeIndikator(nextTipe);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditable || !isTargetMatching) return;

    const record: RenaksiRecord = {
      key: item.key,
      year: selectedYear,
      level: item.level,
      refId: item.refId,
      tipeIndikator,
      tw1: numTw1,
      tw2: numTw2,
      tw3: numTw3,
      tw4: numTw4,
      catatan: catatan.trim(),
    };

    onSave(tahapan, record);
    onClose();
  };

  const isDetailMode = !isEditable || viewMode === 'detail';

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass={isDetailMode ? 'max-w-xl' : 'max-w-2xl'}
      ariaLabelledBy="renaksi-modal-title"
    >
      {/* Header */}
      <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <div className="text-xs font-mono text-amber-300 font-bold">
            {item.kode} · RENAKSI {tahapan.toUpperCase()} {selectedYear}
          </div>
          <h2
            id="renaksi-modal-title"
            className="text-base font-bold text-zinc-100 truncate mt-0.5"
          >
            {item.nama}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isEditable && (
            <button
              type="button"
              onClick={() => setViewMode(isDetailMode ? 'edit' : 'detail')}
              className="min-h-8 px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 border border-zinc-700"
            >
              {isDetailMode ? (
                <>
                  <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                  <span>Ubah Renaksi</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 text-amber-400" />
                  <span>Ringkasan</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* MODE DETAIL RINGKAS (TANPA INPUT DISABLED) */}
      {isDetailMode ? (
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1.5">
            <div className="text-[10px] font-mono uppercase text-zinc-500">
              Indikator Kinerja
            </div>
            <div className="font-bold text-sm text-zinc-900 dark:text-zinc-100">
              {item.indikator}
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-zinc-600 dark:text-zinc-400">
              <span>
                Tipe Indikator:{' '}
                <strong className="text-amber-700 dark:text-amber-400">
                  {TIPE_INDIKATOR_LABELS[tipeIndikator]}
                </strong>
              </span>
              <span>·</span>
              <span>
                Target Tahunan ({tahapan}):{' '}
                <strong className="font-mono text-zinc-900 dark:text-zinc-100">
                  {item.targetTahunan} {item.satuan}
                </strong>
              </span>
              <span>·</span>
              <span>
                Pagu: <strong className="font-mono">{formatRupiah(item.paguTahunan)}</strong>
              </span>
            </div>
            {formatAuditStamp(item.existingRecord?.updatedAt, item.existingRecord?.updatedBy) && (
              <div className="inline-flex items-center gap-1 pt-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>
                  {formatAuditStamp(item.existingRecord?.updatedAt, item.existingRecord?.updatedBy)}
                </span>
              </div>
            )}
          </div>

          {/* Tabel Ringkas Perbandingan per TW vs Capaian s.d. TW */}
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <table className="w-full text-xs text-center border-collapse">
              <thead>
                <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                  <th className="py-2.5 px-3 text-left">Rincian Triwulan</th>
                  <th className="py-2.5 px-2">TW I</th>
                  <th className="py-2.5 px-2">TW II</th>
                  <th className="py-2.5 px-2">TW III</th>
                  <th className="py-2.5 px-2">TW IV</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 font-mono">
                <tr className="bg-white dark:bg-zinc-900">
                  <td className="py-2.5 px-3 text-left font-sans font-semibold text-zinc-700 dark:text-zinc-300">
                    Target per TW ({item.satuan})
                  </td>
                  <td className="py-2.5 px-2 font-bold">{numTw1}</td>
                  <td className="py-2.5 px-2 font-bold">{numTw2}</td>
                  <td className="py-2.5 px-2 font-bold">{numTw3}</td>
                  <td className="py-2.5 px-2 font-bold">{numTw4}</td>
                </tr>
                <tr className="bg-amber-50/40 dark:bg-amber-950/20">
                  <td className="py-2.5 px-3 text-left font-sans font-bold text-amber-800 dark:text-amber-300">
                    Hasil Renaksi s.d. TW ({item.satuan})
                  </td>
                  <td className="py-2.5 px-2 font-extrabold text-amber-700 dark:text-amber-400">
                    {sdResult.sdTw1}
                  </td>
                  <td className="py-2.5 px-2 font-extrabold text-amber-700 dark:text-amber-400">
                    {sdResult.sdTw2}
                  </td>
                  <td className="py-2.5 px-2 font-extrabold text-amber-700 dark:text-amber-400">
                    {sdResult.sdTw3}
                  </td>
                  <td className="py-2.5 px-2 font-extrabold text-amber-700 dark:text-amber-400">
                    {sdResult.sdTw4}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-zinc-500">Pengampu: </span>
              {item.pengampuNames.length > 0 ? (
                <strong className="text-zinc-900 dark:text-zinc-100">
                  {item.pengampuNames.join(', ')}
                </strong>
              ) : (
                <span className="italic text-zinc-400">Belum ditentukan</span>
              )}
            </div>
            {item.bidangNama && (
              <span className="px-2 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 font-mono text-[11px]">
                {item.bidangNama}
              </span>
            )}
          </div>
        </div>
      ) : (
        /* MODE EDIT FORM RENAKSI */
        <form
          id="renaksi-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-4 text-xs"
        >
          {/* Info Indikator & Target Tahunan */}
          <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase text-zinc-500">
                Indikator Kinerja
              </div>
              <div className="font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
                {item.indikator}
              </div>
            </div>

            <div className="text-left sm:text-right shrink-0">
              <div className="text-[10px] font-mono uppercase text-amber-700 dark:text-amber-400">
                Target Tahunan Renja ({tahapan})
              </div>
              <div className="text-base font-mono font-extrabold text-zinc-900 dark:text-zinc-100">
                {item.targetTahunan} <span className="text-xs font-sans">{item.satuan}</span>
              </div>
            </div>
          </div>

          {/* Pilihan Tipe Indikator */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="font-bold text-zinc-800 dark:text-zinc-200">
                1. Pilih Tipe Perhitungan Indikator Renaksi
              </label>
              <button
                type="button"
                onClick={() => handleAutoDistribute(tipeIndikator)}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/30 font-semibold text-[11px] inline-flex items-center gap-1.5"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>Bagi Otomatis Sesuai Target ({item.targetTahunan} {item.satuan})</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  {
                    id: 'akumulatif',
                    title: 'Akumulatif',
                    desc: 's.d. TW dijumlahkan bertahap (Contoh: 4, 4, 4, 4 -> 4, 8, 12, 16)',
                  },
                  {
                    id: 'data_terakhir',
                    title: 'Data Terakhir',
                    desc: 's.d. TW mengikuti kondisi akhir (Contoh: 4, 4, 4, 4 -> 4, 4, 4, 4)',
                  },
                  {
                    id: 'angka_terbanyak',
                    title: 'Angka Terbanyak',
                    desc: 's.d. TW mengikuti nilai tertinggi (Contoh: 28, 29, 29, 29 -> 28, 29, 29, 29)',
                  },
                ] as const
              ).map((opt) => {
                const isSelected = tipeIndikator === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleChangeTipe(opt.id)}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      isSelected
                        ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-600 text-zinc-900 dark:text-zinc-100'
                        : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800/50'
                    }`}
                  >
                    <div className="font-bold text-xs text-amber-800 dark:text-amber-300">
                      {opt.title}
                    </div>
                    <div className="text-[10px] text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed">
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Input Target per Triwulan (TW I - TW IV) */}
          <div className="space-y-2">
            <label className="font-bold text-zinc-800 dark:text-zinc-200 block">
              2. Input Target per Triwulan ({item.satuan})
            </label>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-mono font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                  TW I
                </label>
                <input
                  type="number"
                  step="any"
                  value={tw1}
                  onChange={(e) => setTw1(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono font-bold text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                  TW II
                </label>
                <input
                  type="number"
                  step="any"
                  value={tw2}
                  onChange={(e) => setTw2(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono font-bold text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                  TW III
                </label>
                <input
                  type="number"
                  step="any"
                  value={tw3}
                  onChange={(e) => setTw3(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono font-bold text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                  TW IV
                </label>
                <input
                  type="number"
                  step="any"
                  value={tw4}
                  onChange={(e) => setTw4(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono font-bold text-sm"
                />
              </div>
            </div>
          </div>

          {/* Preview Hasil Kalkulasi s.d. TW I..IV */}
          <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-50/40 dark:bg-amber-950/20 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-900 dark:text-amber-300">
                Hasil Renaksi Berdasarkan Target Sampai Dengan Triwulan ({TIPE_INDIKATOR_LABELS[tipeIndikator]})
              </span>
              <span className="font-mono text-[11px] text-zinc-500">
                Satuan: {item.satuan}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center font-mono">
              <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                <div className="text-[10px] text-zinc-500">s.d. TW I</div>
                <div className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100 mt-0.5">
                  {sdResult.sdTw1}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                <div className="text-[10px] text-zinc-500">s.d. TW II</div>
                <div className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100 mt-0.5">
                  {sdResult.sdTw2}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                <div className="text-[10px] text-zinc-500">s.d. TW III</div>
                <div className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100 mt-0.5">
                  {sdResult.sdTw3}
                </div>
              </div>
              <div
                className={`p-2.5 rounded-lg border ${
                  isTargetMatching
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-900 dark:text-emerald-200'
                    : 'bg-rose-500/15 border-rose-500/40 text-rose-900 dark:text-rose-200'
                }`}
              >
                <div className="text-[10px] font-bold">s.d. TW IV (Akhir)</div>
                <div className="text-sm font-extrabold mt-0.5">
                  {sdResult.sdTw4}
                </div>
              </div>
            </div>

            {/* Validasi Kesesuaian s.d. TW IV dengan Target Tahunan */}
            {isTargetMatching ? (
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-semibold text-[11px]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Target s.d. TW IV ({sdResult.sdTw4} {item.satuan}) sudah sama dengan Target Tahunan Renja ({numericTargetTahunan} {item.satuan}).
                </span>
              </div>
            ) : (
              <div className="flex items-start gap-2 text-rose-700 dark:text-rose-300 font-semibold text-[11px]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Target s.d. TW IV ({sdResult.sdTw4} {item.satuan}) harus sama dengan Target Tahunan Renja ({numericTargetTahunan} {item.satuan}). Sesuaikan nilai triwulan atau klik &quot;Bagi Otomatis&quot;.
                </span>
              </div>
            )}
          </div>
        </form>
      )}

      {/* Footer */}
      <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2 text-xs shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="min-h-9 px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-semibold"
        >
          {isDetailMode ? 'Tutup' : 'Batal'}
        </button>
        {!isDetailMode && isEditable && (
          <button
            type="submit"
            form="renaksi-form"
            disabled={!isTargetMatching}
            className="min-h-9 px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Simpan Renaksi</span>
          </button>
        )}
      </div>
    </ModalPortal>
  );
};
