/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import {
  X,
  Upload,
  Download,
  ClipboardPaste,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  CalendarRange,
} from 'lucide-react';
import { MasterBidang, MasterPegawai } from '../types/master';
import {
  P3kpwPeriodeType,
  RenjaTahapanType,
  UraianTugasPeriodeMode,
  UraianTugasRecord,
} from '../types/renstra';
import { TIPE_INDIKATOR_LABELS } from '../utils/renaksiData';
import {
  computeUraianTugasMetrics,
  getP3kpwActiveQuarterIndices,
  getP3kpwPeriodeLabel,
} from '../utils/uraianTugasData';
import {
  buildUraianTugasTemplateSheet,
  parseUraianTugasImportFile,
  parseUraianTugasImportText,
  UraianTugasImportResult,
} from '../utils/uraianTugasImport';
import { downloadXlsxFile } from '../utils/xlsxGenerator';
import { ModalPortal } from './ModalPortal';

export type UraianTugasImportSaveMode = 'append' | 'replace';

interface ImportUraianTugasModalProps {
  selectedYear: number;
  defaultMode: UraianTugasPeriodeMode;
  pageMode?: 'reguler' | 'p3kpw';
  tahapan?: RenjaTahapanType;
  defaultP3kpwPeriode?: P3kpwPeriodeType;
  pegawaiList: MasterPegawai[];
  bidangList: MasterBidang[];
  onClose: () => void;
  onConfirmImport: (
    records: UraianTugasRecord[],
    meta: {
      saveMode: UraianTugasImportSaveMode;
      periodeMode: UraianTugasPeriodeMode;
      year: number;
      tahapan?: RenjaTahapanType;
      p3kpwPeriode?: P3kpwPeriodeType;
    }
  ) => void;
}

function formatNum(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '-';
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(
    val
  );
}

export const ImportUraianTugasModal: React.FC<ImportUraianTugasModalProps> = ({
  selectedYear,
  defaultMode,
  pageMode,
  tahapan = 'Penetapan',
  defaultP3kpwPeriode = 'jan_sep',
  pegawaiList,
  bidangList,
  onClose,
  onConfirmImport,
}) => {
  const isP3Mode =
    pageMode === 'p3kpw' ||
    defaultMode === 'p3kpw' ||
    defaultMode === 'p3kpw_lintas_tahun';
  const skemaMode: UraianTugasPeriodeMode = isP3Mode ? 'p3kpw' : 'reguler';
  const effectiveTahapan: RenjaTahapanType = isP3Mode ? 'Penetapan' : tahapan;

  const [p3kpwPeriode, setP3kpwPeriode] = useState<P3kpwPeriodeType>(
    defaultP3kpwPeriode
  );
  const [inputTab, setInputTab] = useState<'file' | 'paste'>('file');
  const [saveMode, setSaveMode] = useState<UraianTugasImportSaveMode>('append');
  const [pasteText, setPasteText] = useState<string>('');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [fileResult, setFileResult] = useState<UraianTugasImportResult | null>(
    null
  );
  const [parseError, setParseError] = useState<string>('');
  const [isParsing, setIsParsing] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const pasteResult = useMemo<UraianTugasImportResult | null>(() => {
    if (inputTab !== 'paste' || !pasteText.trim()) return null;
    return parseUraianTugasImportText(pasteText, {
      mode: skemaMode,
      year: selectedYear,
      tahapan: effectiveTahapan,
      p3kpwPeriode,
      pegawaiList,
      bidangList,
    });
  }, [
    inputTab,
    pasteText,
    skemaMode,
    selectedYear,
    effectiveTahapan,
    p3kpwPeriode,
    pegawaiList,
    bidangList,
  ]);

  const activeResult = inputTab === 'file' ? fileResult : pasteResult;

  const handleFileSelected = async (file: File | null) => {
    if (!file) return;
    setParseError('');
    setIsParsing(true);
    try {
      const parsed = await parseUraianTugasImportFile(file, {
        mode: skemaMode,
        year: selectedYear,
        tahapan: effectiveTahapan,
        p3kpwPeriode,
        pegawaiList,
        bidangList,
      });
      setUploadedFileName(file.name);
      setFileResult(parsed);
      if (isP3Mode && parsed.detectedP3kpwPeriode !== p3kpwPeriode) {
        setP3kpwPeriode(parsed.detectedP3kpwPeriode);
      }
      if (parsed.rows.length === 0) {
        setParseError(
          'Tidak ditemukan baris data yang valid. Pastikan kolom Uraian Tugas / Urtug dan Indikator tersedia.'
        );
      }
    } catch (err) {
      setFileResult(null);
      setUploadedFileName('');
      setParseError(
        err instanceof Error ? err.message : 'Gagal membaca file Excel impor.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleDownloadTemplate = () => {
    const sheet = buildUraianTugasTemplateSheet(
      skemaMode,
      selectedYear,
      p3kpwPeriode,
      pegawaiList
    );
    const filename = isP3Mode
      ? `Template_Uraian_Tugas_P3KPW_${
          p3kpwPeriode === 'okt_des' ? 'OKT_DES' : 'JAN_SEP'
        }_${selectedYear}.xlsx`
      : `Template_Uraian_Tugas_${effectiveTahapan}_${selectedYear}.xlsx`;
    downloadXlsxFile(filename, [sheet]);
  };

  const summaryStats = useMemo(() => {
    if (!activeResult) {
      return { valid: 0, errors: 0, warnings: 0 };
    }
    const valid = activeResult.validRecords.length;
    const errors = activeResult.rows.filter((r) => r.errors.length > 0).length;
    const warnings = activeResult.rows.filter(
      (r) => r.errors.length === 0 && r.warnings.length > 0
    ).length;
    return { valid, errors, warnings };
  }, [activeResult]);

  const handleConfirm = () => {
    if (!activeResult || activeResult.validRecords.length === 0) return;
    onConfirmImport(activeResult.validRecords, {
      saveMode,
      periodeMode: skemaMode,
      year: selectedYear,
      tahapan: effectiveTahapan,
      p3kpwPeriode: isP3Mode ? activeResult.detectedP3kpwPeriode : undefined,
    });
    onClose();
  };

  const activePreviewIndices = isP3Mode
    ? getP3kpwActiveQuarterIndices(
        activeResult?.detectedP3kpwPeriode || p3kpwPeriode
      )
    : [0, 1, 2, 3];

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-4xl"
      ariaLabelledBy="import-uraian-tugas-title"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
        <div>
          <h2
            id="import-uraian-tugas-title"
            className="text-base font-extrabold text-zinc-900 dark:text-zinc-100"
          >
            {isP3Mode
              ? `Impor Excel Uraian Tugas P3KPW (${selectedYear})`
              : `Impor Excel Uraian Tugas (${effectiveTahapan} ${selectedYear})`}
          </h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Mendukung file Excel (.xlsx) serta tempel langsung (Ctrl+C lalu
            Ctrl+V) dari Microsoft Excel.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup modal impor"
          className="p-2 rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {/* 1. Scope & Template Download */}
        <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2.5">
          {isP3Mode ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-purple-900 dark:text-purple-200">
                <CalendarRange className="w-4 h-4" aria-hidden="true" />
                <span>Jenis Periode P3KPW:</span>
              </span>
              <div className="inline-flex items-center p-0.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 gap-1">
                {(
                  [
                    { id: 'jan_sep', label: 'JAN - SEP (TW I-III)' },
                    { id: 'okt_des', label: 'OKT - DES (TW IV)' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setP3kpwPeriode(opt.id);
                      setFileResult(null);
                      setUploadedFileName('');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      p3kpwPeriode === opt.id
                        ? 'bg-purple-700 text-white'
                        : 'text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
              Tahapan Aktif:{' '}
              <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300">
                {effectiveTahapan} {selectedYear}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            <span>Unduh Template Excel (.xlsx)</span>
          </button>
        </div>

        {/* 2. Sumber Input */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setInputTab('file')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  inputTab === 'file'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Unggah Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => setInputTab('paste')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  inputTab === 'paste'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tempel Langsung dari Excel</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-zinc-600 dark:text-zinc-400">
                Mode Simpan:
              </span>
              <select
                aria-label="Mode penyimpanan impor"
                value={saveMode}
                onChange={(e) =>
                  setSaveMode(e.target.value as UraianTugasImportSaveMode)
                }
                className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
              >
                <option value="append">Tambahkan ke data yang ada</option>
                <option value="replace">
                  Ganti data periode &amp; tahun ini
                </option>
              </select>
            </div>
          </div>

          {inputTab === 'file' ? (
            <div className="rounded-2xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 bg-stone-50/70 dark:bg-zinc-950/60 p-5 text-center space-y-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx"
                className="hidden"
                onChange={(e) => {
                  void handleFileSelected(e.target.files?.[0] || null);
                  e.target.value = '';
                }}
              />
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center mx-auto">
                <Upload className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                {uploadedFileName
                  ? `File dipilih: ${uploadedFileName}`
                  : 'Pilih file Microsoft Excel (.xlsx)'}
              </div>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 max-w-lg mx-auto">
                Kolom: Urutan, Jenis (Individu / Tim Kerja), Pegawai, Uraian
                Tugas, Indikator, Satuan, Tipe Indikator, serta Target{' '}
                {isP3Mode
                  ? p3kpwPeriode === 'okt_des'
                    ? 'TW IV'
                    : 'TW I-III'
                  : 'TW I-IV'}
                .
              </p>
              <button
                type="button"
                disabled={isParsing}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-700 hover:bg-amber-800 text-white transition-colors disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isParsing ? 'Memproses...' : 'Pilih File (.xlsx)'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <textarea
                rows={5}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={
                  isP3Mode
                    ? p3kpwPeriode === 'okt_des'
                      ? 'Salin (Ctrl+C) sel dari Excel (header: Urutan, Jenis, Pegawai, Uraian Tugas, Indikator, Satuan, Tipe Indikator, Target TW IV) lalu Ctrl+V di sini...'
                      : 'Salin (Ctrl+C) sel dari Excel (header: Urutan, Jenis, Pegawai, Uraian Tugas, Indikator, Satuan, Tipe Indikator, Target TW I, Target TW II, Target TW III) lalu Ctrl+V di sini...'
                    : 'Salin (Ctrl+C) sel dari Excel (header: Urutan, Jenis, Pegawai, Uraian Tugas, Indikator, Satuan, Tipe Indikator, Target TW I, Target TW II, Target TW III, Target TW IV) lalu Ctrl+V di sini...'
                }
                className="w-full px-3 py-2.5 text-xs font-mono rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
              />
            </div>
          )}

          {parseError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {parseError}
            </div>
          )}
        </div>

        {/* 3. Pratinjau Hasil Parsing */}
        {activeResult && activeResult.rows.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {summaryStats.valid} Baris Valid
                </span>
                {summaryStats.warnings > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    {summaryStats.warnings} Peringatan
                  </span>
                )}
                {summaryStats.errors > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30">
                    {summaryStats.errors} Dilewati (Error)
                  </span>
                )}
              </div>

              <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400">
                Target:{' '}
                {isP3Mode
                  ? `P3KPW ${getP3kpwPeriodeLabel(
                      activeResult.detectedP3kpwPeriode
                    )} ${selectedYear}`
                  : `${effectiveTahapan} ${selectedYear}`}
              </span>
            </div>

            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-auto max-h-60">
              <table className="w-full text-left border-collapse text-[11px] min-w-[760px]">
                <thead className="sticky top-0 bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400">
                  <tr>
                    <th className="py-2 px-2.5 font-bold w-14">Urut</th>
                    <th className="py-2 px-2.5 font-bold">Pegawai &amp; Jenis</th>
                    <th className="py-2 px-2.5 font-bold">
                      Uraian Tugas &amp; Indikator
                    </th>
                    <th className="py-2 px-2.5 font-bold text-right">
                      Target TW
                    </th>
                    <th className="py-2 px-2.5 font-bold text-right">Total</th>
                    <th className="py-2 px-2.5 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800">
                  {activeResult.rows.map((row) => {
                    const metrics = row.record
                      ? computeUraianTugasMetrics(row.record, pegawaiList)
                      : null;
                    return (
                      <tr key={row.rowNumber} className="align-top">
                        <td className="py-2 px-2.5 font-mono text-zinc-700 dark:text-zinc-300 font-bold">
                          {row.record?.urutan ?? '-'}
                        </td>
                        <td className="py-2 px-2.5 space-y-0.5">
                          <div className="font-bold text-zinc-900 dark:text-zinc-100">
                            {row.matchedPegawaiNames.join(', ') || '-'}
                          </div>
                          {row.record && (
                            <div className="text-[10px] text-zinc-500">
                              {row.record.jenis === 'tim'
                                ? 'Tim Kerja'
                                : 'Individu'}{' '}
                              · {TIPE_INDIKATOR_LABELS[row.record.tipeIndikator]}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-2.5 space-y-0.5 max-w-xs">
                          <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {row.record?.uraianTugas || '-'}
                          </div>
                          <div className="text-[10px] text-zinc-600 dark:text-zinc-400">
                            {row.record?.indikator || '-'} (
                            {row.record?.satuan || '-'})
                          </div>
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                          {row.record
                            ? activePreviewIndices
                                .map((qIdx) =>
                                  formatNum(row.record!.targetTw[qIdx])
                                )
                                .join(' / ')
                            : '-'}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                          {metrics ? formatNum(metrics.targetPeriodeTotal) : '-'}
                        </td>
                        <td className="py-2 px-2.5">
                          {row.errors.length > 0 ? (
                            <span className="text-rose-600 dark:text-rose-400 font-semibold">
                              {row.errors.join(' ')}
                            </span>
                          ) : row.warnings.length > 0 ? (
                            <span className="text-amber-700 dark:text-amber-300 font-medium">
                              {row.warnings.join(' ')}
                            </span>
                          ) : (
                            <span className="text-emerald-700 dark:text-emerald-300 font-bold">
                              Siap Impor
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-5 py-3.5 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
        <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
          {saveMode === 'replace'
            ? 'Mode Ganti: data sebelumnya pada periode & tahun terpilih akan diganti.'
            : 'Mode Tambah: baris baru akan ditambahkan tanpa menghapus data lama.'}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={summaryStats.valid === 0}
            onClick={handleConfirm}
            className={`px-4 py-2 rounded-xl text-xs font-bold text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
              isP3Mode
                ? 'bg-purple-700 hover:bg-purple-800'
                : 'bg-amber-700 hover:bg-amber-800'
            }`}
          >
            Impor {summaryStats.valid} Uraian Tugas
          </button>
        </div>
      </div>
    </ModalPortal>
  );
};
