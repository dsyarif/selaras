/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
} from '../types/renstra';
import {
  extractCsvFromXlsxFile,
  formatIDR,
  MONTH_SHORT_LABELS,
  parseAndValidateAngkasImport,
  ParsedAngkasImportRow,
  SAMPLE_ATTACHED_ANGKAS_CSV,
} from '../utils/angkasData';
import { downloadXlsxFile } from '../utils/xlsxGenerator';
import { ModalPortal } from './ModalPortal';

interface ImportAngkasModalProps {
  isOpen: boolean;
  onClose: () => void;
  year: number;
  tahapan: RenjaTahapanType;
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  onConfirmImport: (
    validRows: ParsedAngkasImportRow[],
    syncPaguToRenja: boolean
  ) => void;
}

export const ImportAngkasModal: React.FC<ImportAngkasModalProps> = ({
  isOpen,
  onClose,
  year,
  tahapan,
  programs,
  renjaState,
  onConfirmImport,
}) => {
  const [rawInput, setRawInput] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'file' | 'paste'>('file');
  const [fileError, setFileError] = useState<string | null>(null);
  const [filterView, setFilterView] = useState<'all' | 'warnings_only'>('all');
  const [acknowledgedWarning, setAcknowledgedWarning] =
    useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFileError(null);
    setFilterView('all');
    setAcknowledgedWarning(false);
  }, [isOpen, year, tahapan]);

  const parsedRows = useMemo(() => {
    if (!rawInput.trim()) return [];
    return parseAndValidateAngkasImport(
      rawInput,
      programs,
      renjaState,
      year,
      tahapan
    );
  }, [rawInput, programs, renjaState, year, tahapan]);

  const stats = useMemo(() => {
    let matched = 0;
    let paguZero = 0;
    let paguMismatch = 0;
    let sumMismatch = 0;
    let notFound = 0;
    let totalAngkasValid = 0;

    for (const r of parsedRows) {
      if (r.existsInCatalog) {
        totalAngkasValid += r.sumMonths;
      }
      if (r.status === 'matched') matched++;
      else if (r.status === 'pagu_zero_in_renja') paguZero++;
      else if (r.status === 'pagu_mismatch') paguMismatch++;
      else if (r.status === 'sum_mismatch') sumMismatch++;
      else if (r.status === 'not_found') notFound++;
    }

    const totalWarnings = paguZero + paguMismatch + sumMismatch + notFound;
    const importableRows = parsedRows.filter((r) => r.existsInCatalog);

    return {
      total: parsedRows.length,
      matched,
      paguZero,
      paguMismatch,
      sumMismatch,
      notFound,
      totalWarnings,
      importableRows,
      totalAngkasValid,
    };
  }, [parsedRows]);

  const displayedRows = useMemo(() => {
    if (filterView === 'warnings_only') {
      return parsedRows.filter((r) => r.status !== 'matched');
    }
    return parsedRows;
  }, [parsedRows, filterView]);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError(null);
    setAcknowledgedWarning(false);

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.xlsx')) {
        const csvText = await extractCsvFromXlsxFile(file);
        setRawInput(csvText);
      } else {
        const text = await file.text();
        setRawInput(text);
      }
    } catch (err) {
      setFileError(
        err instanceof Error
          ? err.message
          : 'Gagal membaca file Excel/CSV yang dipilih.'
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleLoadAttachedSample = () => {
    setFileError(null);
    setAcknowledgedWarning(false);
    setActiveTab('paste');
    setRawInput(SAMPLE_ATTACHED_ANGKAS_CSV);
  };

  const handleDownloadTemplate = () => {
    const renjaBucket =
      tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;
    const templateRows: (string | number)[][] = [];
    programs.forEach((prog) => {
      prog.indikatorList.forEach((ind) => {
        ind.kegiatans.forEach((keg) => {
          keg.subkegiatans.forEach((sub) => {
            const rec = renjaBucket[`${year}__${sub.kode}`];
            const pagu = Number(rec?.pagu ?? 0) || 0;
            const monthly = Math.floor(pagu / 12);
            const dec = pagu - monthly * 11;
            templateRows.push([
              sub.kode,
              sub.nama,
              pagu,
              monthly,
              monthly,
              monthly,
              monthly,
              monthly,
              monthly,
              monthly,
              monthly,
              monthly,
              monthly,
              monthly,
              dec,
            ]);
          });
        });
      });
    });

    downloadXlsxFile(`Template_Angkas_${tahapan}_${year}.xlsx`, [
      {
        name: `Angkas ${year}`,
        headers: [
          'Kode',
          'Sub Kegiatan',
          'Total',
          'Jan',
          'Feb',
          'Mar',
          'Apr',
          'Mei',
          'Jun',
          'Jul',
          'Agu',
          'Sep',
          'Okt',
          'Nov',
          'Des',
        ],
        rows:
          templateRows.length > 0
            ? templateRows
            : [
                [
                  '5.03.01.2.01.0001',
                  'Penyusunan Dokumen Perencanaan Perangkat Daerah',
                  0,
                  0,
                  0,
                  0,
                  0,
                  0,
                  0,
                  0,
                  0,
                  0,
                  0,
                  0,
                  0,
                ],
              ],
        colWidths: [20, 44, 16, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12],
      },
    ]);
  };

  const canProceedImport =
    stats.importableRows.length > 0 &&
    (stats.totalWarnings === 0 || acknowledgedWarning);

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-5xl"
      ariaLabelledBy="import-angkas-title"
    >
      {/* Header */}
      <div className="bg-zinc-950 text-white px-5 py-4 border-b border-zinc-800 flex items-start justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-amber-400">
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Import Angkas · {tahapan} {year}
            </span>
          </div>
          <h2
            id="import-angkas-title"
            className="mt-1 text-base font-extrabold text-white"
          >
            Impor Data Angkas (Excel .xlsx &amp; Tempel Langsung)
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

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5 p-3.5 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
          <div className="inline-flex items-center gap-1 bg-white dark:bg-zinc-900 p-1 rounded-lg border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setActiveTab('file')}
              className={`min-h-8 px-3 py-1 rounded-md text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                activeTab === 'file'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unggah Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('paste')}
              className={`min-h-8 px-3 py-1 rounded-md text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                activeTab === 'paste'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tempel dari Excel</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="min-h-8 px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 font-bold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unduh Template (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={handleLoadAttachedSample}
              className="min-h-8 inline-flex items-center gap-1.5 rounded-lg bg-stone-200/80 dark:bg-zinc-800 hover:bg-stone-300 px-3 py-1 text-xs font-bold text-zinc-800 dark:text-zinc-200"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Contoh Data</span>
            </button>

            {rawInput.trim() && (
              <button
                type="button"
                onClick={() => {
                  setRawInput('');
                  setAcknowledgedWarning(false);
                }}
                className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline px-1"
              >
                Bersihkan
              </button>
            )}
          </div>
        </div>

        {fileError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-800 dark:text-rose-300">
            {fileError}
          </div>
        )}

        {activeTab === 'file' ? (
          <div className="p-6 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 bg-stone-50/50 dark:bg-zinc-950/50 text-center space-y-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx"
              onChange={handleFileUpload}
              className="hidden"
            />
            <Upload
              className="w-8 h-8 mx-auto text-amber-700 dark:text-amber-400"
              aria-hidden="true"
            />
            <div className="font-bold text-zinc-900 dark:text-zinc-100">
              Pilih file Microsoft Excel (.xlsx)
            </div>
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
              Format kolom: Kode, Sub Kegiatan, Total, Jan - Des.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-9 inline-flex items-center gap-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 px-4 py-1.5 text-xs font-bold text-white"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pilih File (.xlsx)</span>
            </button>
          </div>
        ) : (
          <div>
            <label
              htmlFor="angkas-import-textarea"
              className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Tempel Data Langsung dari Excel (Kode, Sub Kegiatan, Total, Jan - Des)
            </label>
            <textarea
              id="angkas-import-textarea"
              rows={4}
              value={rawInput}
              onChange={(e) => {
                setRawInput(e.target.value);
                setAcknowledgedWarning(false);
              }}
              placeholder="Salin tabel dari Excel (Ctrl+C) lalu tempel (Ctrl+V) di sini..."
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-3 font-mono text-[11px] text-zinc-900 dark:text-zinc-100"
            />
          </div>
        )}

        {parsedRows.length > 0 && (
          <div className="space-y-3">
            {/* Ringkasan Validasi Inline */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span>
                  Terbaca: <strong>{stats.total}</strong>
                </span>
                <span className="text-zinc-300 dark:text-zinc-700">·</span>
                <span className="text-emerald-700 dark:text-emerald-400">
                  Match: <strong>{stats.matched}</strong>
                </span>
                <span className="text-zinc-300 dark:text-zinc-700">·</span>
                <span className="text-amber-700 dark:text-amber-400">
                  Beda Pagu: <strong>{stats.paguMismatch}</strong>
                </span>
                <span className="text-zinc-300 dark:text-zinc-700">·</span>
                <span className="text-amber-700 dark:text-amber-400">
                  Renja Rp 0: <strong>{stats.paguZero}</strong>
                </span>
                {stats.notFound > 0 && (
                  <>
                    <span className="text-zinc-300 dark:text-zinc-700">·</span>
                    <span className="text-rose-700 dark:text-rose-400">
                      Tidak Dikenal: <strong>{stats.notFound}</strong>
                    </span>
                  </>
                )}
              </div>

              {stats.totalWarnings > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setFilterView(
                      filterView === 'all' ? 'warnings_only' : 'all'
                    )
                  }
                  className="text-[11px] font-bold text-amber-700 dark:text-amber-400 hover:underline"
                >
                  {filterView === 'warnings_only'
                    ? `Tampilkan Semua (${stats.total})`
                    : `Filter Tidak Match (${stats.totalWarnings})`}
                </button>
              )}
            </div>

            {/* Peringatan Ketidakcocokan */}
            {stats.totalWarnings > 0 ? (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-2.5">
                <div className="flex items-start gap-2.5 text-amber-900 dark:text-amber-200">
                  <AlertTriangle
                    className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <div className="text-xs font-bold">
                    Ditemukan {stats.totalWarnings} baris tidak match dengan
                    Pagu Renja {tahapan} {year} saat ini. Periksa tabel di
                    bawah sebelum melanjutkan.
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 select-none text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  <input
                    type="checkbox"
                    checked={acknowledgedWarning}
                    onChange={(e) => setAcknowledgedWarning(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-400 text-amber-700"
                  />
                  <span>
                    Saya sudah memeriksa selisih data dan setuju melanjutkan
                    impor.
                  </span>
                </label>
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Seluruh {stats.total} baris cocok dengan Pagu Renja {tahapan}{' '}
                  {year}.
                </span>
              </div>
            )}

            {/* Tabel Pratinjau */}
            <div className="max-h-[45vh] overflow-y-auto overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-stone-100 dark:bg-zinc-950 shadow-xs">
                  <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    <th className="py-2.5 px-3 w-[125px]">Kode</th>
                    <th className="py-2.5 px-3 min-w-[200px]">Sub Kegiatan</th>
                    <th className="py-2.5 px-3 text-right w-[130px]">
                      Pagu {tahapan}
                    </th>
                    <th className="py-2.5 px-3 text-right w-[130px]">
                      Total Angkas
                    </th>
                    <th className="py-2.5 px-3 w-[190px]">Status Validasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 text-xs">
                  {displayedRows.map((row) => (
                    <tr
                      key={`${row.rowNumber}_${row.kode}`}
                      className={
                        row.status === 'not_found'
                          ? 'bg-rose-500/5'
                          : row.status !== 'matched'
                            ? 'bg-amber-500/5'
                            : 'bg-white dark:bg-zinc-900'
                      }
                    >
                      <td className="py-2.5 px-3 align-top font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                        {row.kode}
                      </td>
                      <td className="py-2.5 px-3 align-top">
                        <div className="font-bold text-zinc-900 dark:text-zinc-100 leading-snug">
                          {row.namaRenstra || row.namaCsv}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {row.months.map((mVal, mIdx) =>
                            mVal > 0 ? (
                              <span
                                key={mIdx}
                                className="rounded bg-stone-100 dark:bg-zinc-800 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-zinc-700 dark:text-zinc-300"
                              >
                                {MONTH_SHORT_LABELS[mIdx]}:{' '}
                                {formatIDR(mVal)}
                              </span>
                            ) : null
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 align-top text-right font-mono text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                        {formatIDR(row.paguRenjaCurrent)}
                      </td>
                      <td className="py-2.5 px-3 align-top text-right font-mono text-[11px] font-extrabold text-zinc-900 dark:text-zinc-100">
                        {formatIDR(row.sumMonths)}
                      </td>
                      <td className="py-2.5 px-3 align-top">
                        {row.status === 'matched' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2
                              className="w-3.5 h-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Match Renja</span>
                          </span>
                        )}
                        {row.status === 'pagu_mismatch' && (
                          <div className="text-[10px] font-bold text-amber-700 dark:text-amber-400">
                            <span className="inline-flex items-center gap-1">
                              <AlertTriangle
                                className="w-3.5 h-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Pagu Berbeda</span>
                            </span>
                            <div className="font-mono mt-0.5">
                              {row.sumMonths - row.paguRenjaCurrent > 0
                                ? '+'
                                : ''}
                              {formatIDR(
                                row.sumMonths - row.paguRenjaCurrent
                              )}
                            </div>
                          </div>
                        )}
                        {row.status === 'pagu_zero_in_renja' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-400">
                            <AlertTriangle
                              className="w-3.5 h-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Renja masih Rp 0</span>
                          </span>
                        )}
                        {row.status === 'sum_mismatch' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-400">
                            <AlertTriangle
                              className="w-3.5 h-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Total CSV != Jan-Des</span>
                          </span>
                        )}
                        {row.status === 'not_found' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-400">
                            <XCircle
                              className="w-3.5 h-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Kode Tidak Ditemukan</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-zinc-200 dark:border-zinc-800 pt-3">
          <div className="text-xs text-zinc-600 dark:text-zinc-400">
            {stats.importableRows.length > 0 ? (
              <span>
                Siap impor{' '}
                <strong className="text-zinc-900 dark:text-zinc-100">
                  {stats.importableRows.length} Sub Kegiatan
                </strong>{' '}
                (
                <strong className="font-mono text-amber-700 dark:text-amber-400">
                  {formatIDR(stats.totalAngkasValid)}
                </strong>
                )
              </span>
            ) : (
              <span>Pilih file Excel/CSV atau muat data terlampir.</span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-9 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-4 py-2 text-xs font-bold text-zinc-700 dark:text-zinc-200 hover:bg-stone-100"
            >
              Batal
            </button>

            {(stats.paguMismatch > 0 || stats.paguZero > 0) && (
              <button
                type="button"
                disabled={!canProceedImport}
                onClick={() => {
                  onConfirmImport(stats.importableRows, false);
                  onClose();
                }}
                className="min-h-9 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-100 dark:bg-zinc-800 px-3.5 py-2 text-xs font-bold text-zinc-900 dark:text-zinc-100 hover:bg-stone-200 disabled:opacity-40"
              >
                Impor Angkas Saja
              </button>
            )}

            <button
              type="button"
              disabled={!canProceedImport}
              onClick={() => {
                onConfirmImport(
                  stats.importableRows,
                  stats.paguMismatch > 0 || stats.paguZero > 0
                );
                onClose();
              }}
              className="min-h-9 inline-flex items-center gap-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {stats.paguMismatch > 0 || stats.paguZero > 0
                  ? `Impor & Sesuaikan Pagu Renja (${stats.importableRows.length})`
                  : `Impor Data (${stats.importableRows.length})`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
