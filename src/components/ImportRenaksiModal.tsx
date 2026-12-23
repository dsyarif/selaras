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
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import {
  RenaksiLevelType,
  RenaksiRecord,
  RenaksiTipeIndikator,
  RenjaTahapanType,
} from '../types/renstra';
import { extractCsvFromXlsxFile, parseDelimitedLine } from '../utils/angkasData';
import { calculateSdTriwulan, TIPE_INDIKATOR_LABELS } from '../utils/renaksiData';
import { downloadXlsxFile } from '../utils/xlsxGenerator';
import { ModalPortal } from './ModalPortal';

export interface RenaksiImportTargetItem {
  key: string;
  year: number;
  level: RenaksiLevelType;
  refId: string;
  kode: string;
  nama: string;
  indikator: string;
  satuan: string;
  targetTahunan: number | string;
  tipeIndikator: RenaksiTipeIndikator;
  existingRecord?: RenaksiRecord;
}

export interface ParsedRenaksiImportRow {
  rowNumber: number;
  kodeRaw: string;
  matchedItem?: RenaksiImportTargetItem;
  tipeIndikator: RenaksiTipeIndikator;
  tw1: number;
  tw2: number;
  tw3: number;
  tw4: number;
  sdTw4: number;
  catatan: string;
  status: 'matched' | 'target_mismatch' | 'not_found' | 'invalid';
  warningMessage?: string;
}

interface ImportRenaksiModalProps {
  isOpen: boolean;
  onClose: () => void;
  year: number;
  tahapan: RenjaTahapanType;
  levelFilterLabel: string;
  activeRows: RenaksiImportTargetItem[];
  allLevelRows: RenaksiImportTargetItem[];
  onConfirmImport: (records: RenaksiRecord[]) => void;
}

function parseNumericToken(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return null;
  const cleaned = trimmed.replace(/\s+/g, '');
  // Tangani pemisah ribuan Indonesia + koma desimal (misal 1.250,50)
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(cleaned)) {
    const normalized = cleaned.replace(/\./g, '').replace(',', '.');
    const num = Number(normalized);
    return Number.isFinite(num) ? num : null;
  }
  // Tangani desimal koma sederhana (misal 99,48 atau 0,82)
  if (/^-?\d+(,\d+)?$/.test(cleaned)) {
    const num = Number(cleaned.replace(',', '.'));
    return Number.isFinite(num) ? num : null;
  }
  const normalized = cleaned.replace(/[^0-9.-]/g, '');
  if (!normalized || normalized === '-' || normalized === '.') return null;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function parseTipeIndikatorToken(raw: string | undefined): RenaksiTipeIndikator | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  if (s === 'akumulatif' || s.includes('akumulat')) return 'akumulatif';
  if (s === 'data_terakhir' || s.includes('terakhir')) return 'data_terakhir';
  if (s === 'angka_terbanyak' || s.includes('terbanyak') || s.includes('maks')) {
    return 'angka_terbanyak';
  }
  return null;
}

export const ImportRenaksiModal: React.FC<ImportRenaksiModalProps> = ({
  isOpen,
  onClose,
  year,
  tahapan,
  levelFilterLabel,
  activeRows,
  allLevelRows,
  onConfirmImport,
}) => {
  const [rawInput, setRawInput] = useState<string>('');
  const [fileError, setFileError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'paste' | 'file'>('paste');
  const [filterView, setFilterView] = useState<'all' | 'warnings_only'>('all');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFileError(null);
    setFilterView('all');
  }, [isOpen, year, tahapan]);

  // Indeks seluruh item aktif (prioritaskan level aktif saat ini lalu semua level)
  const lookupMap = useMemo(() => {
    const map = new Map<string, RenaksiImportTargetItem>();

    const registerItem = (item: RenaksiImportTargetItem, overwrite: boolean) => {
      const candidates = [
        item.refId,
        item.kode,
        item.kode.split('·')[0]?.trim() || '',
      ]
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean);

      candidates.forEach((key) => {
        if (overwrite || !map.has(key)) {
          map.set(key, item);
        }
      });
    };

    allLevelRows.forEach((item) => registerItem(item, false));
    activeRows.forEach((item) => registerItem(item, true));

    return map;
  }, [activeRows, allLevelRows]);

  const parsedRows: ParsedRenaksiImportRow[] = useMemo(() => {
    if (!rawInput.trim()) return [];

    const lines = rawInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length === 0) return [];

    const delimiter = lines[0].includes('\t')
      ? '\t'
      : lines[0].includes(';')
      ? ';'
      : ',';

    let headerIdxMap: {
      kode: number;
      tipe: number;
      tw1: number;
      tw2: number;
      tw3: number;
      tw4: number;
      catatan: number;
    } | null = null;

    const rows: ParsedRenaksiImportRow[] = [];

    lines.forEach((line, idx) => {
      const parts = parseDelimitedLine(line, delimiter);
      if (parts.length === 0) return;

      const lowerCells = parts.map((p) => p.toLowerCase());
      const isHeaderRow =
        lowerCells[0].includes('kode') ||
        lowerCells[0].includes('nomenklatur') ||
        lowerCells[0] === 'id' ||
        (lowerCells.some((c) => c === 'tw i' || c === 'tw 1' || c === 'tw1') &&
          lowerCells.some((c) => c === 'tw iv' || c === 'tw 4' || c === 'tw4'));

      if (isHeaderRow) {
        const tw1Col = lowerCells.findIndex(
          (c) => c === 'tw i' || c === 'tw 1' || c === 'tw1'
        );
        const tw2Col = lowerCells.findIndex(
          (c) => c === 'tw ii' || c === 'tw 2' || c === 'tw2'
        );
        const tw3Col = lowerCells.findIndex(
          (c) => c === 'tw iii' || c === 'tw 3' || c === 'tw3'
        );
        const tw4Col = lowerCells.findIndex(
          (c) => c === 'tw iv' || c === 'tw 4' || c === 'tw4'
        );
        if (tw1Col !== -1 && tw2Col !== -1 && tw3Col !== -1 && tw4Col !== -1) {
          headerIdxMap = {
            kode: Math.max(
              0,
              lowerCells.findIndex((c) => c.includes('kode') || c === 'id')
            ),
            tipe: lowerCells.findIndex((c) => c.includes('tipe')),
            tw1: tw1Col,
            tw2: tw2Col,
            tw3: tw3Col,
            tw4: tw4Col,
            catatan: lowerCells.findIndex((c) => c.includes('catatan')),
          };
        }
        return;
      }

      const kodeCol = headerIdxMap ? headerIdxMap.kode : 0;
      const kodeRaw = (parts[kodeCol] || '').trim();
      if (!kodeRaw) return;

      const matchedItem = lookupMap.get(kodeRaw.toLowerCase());

      let tw1: number | null = null;
      let tw2: number | null = null;
      let tw3: number | null = null;
      let tw4: number | null = null;
      let parsedTipe: RenaksiTipeIndikator | null = null;
      let catatan = '';

      if (headerIdxMap) {
        tw1 = parseNumericToken(parts[headerIdxMap.tw1]);
        tw2 = parseNumericToken(parts[headerIdxMap.tw2]);
        tw3 = parseNumericToken(parts[headerIdxMap.tw3]);
        tw4 = parseNumericToken(parts[headerIdxMap.tw4]);
        if (headerIdxMap.tipe !== -1) {
          parsedTipe = parseTipeIndikatorToken(parts[headerIdxMap.tipe]);
        }
        if (headerIdxMap.catatan !== -1) {
          catatan = (parts[headerIdxMap.catatan] || '').trim();
        }
      } else {
        // Tanpa header: deteksi tipe jika ada, lalu ambil blok 4 angka berurutan terakhir untuk TW I..TW IV
        const restIndices = parts
          .map((_, colIdx) => colIdx)
          .filter((colIdx) => colIdx !== kodeCol);

        restIndices.forEach((colIdx) => {
          const maybeTipe = parseTipeIndikatorToken(parts[colIdx]);
          if (maybeTipe) parsedTipe = maybeTipe;
        });

        let lastRunStart = -1;
        for (let i = 1; i <= parts.length - 4; i++) {
          if (
            parseNumericToken(parts[i]) !== null &&
            parseNumericToken(parts[i + 1]) !== null &&
            parseNumericToken(parts[i + 2]) !== null &&
            parseNumericToken(parts[i + 3]) !== null
          ) {
            lastRunStart = i;
          }
        }

        if (lastRunStart !== -1) {
          tw1 = parseNumericToken(parts[lastRunStart]);
          tw2 = parseNumericToken(parts[lastRunStart + 1]);
          tw3 = parseNumericToken(parts[lastRunStart + 2]);
          tw4 = parseNumericToken(parts[lastRunStart + 3]);

          // Kolom teks setelah TW IV dan bukan tipe dapat dianggap catatan
          const trailingCols = parts.slice(lastRunStart + 4).filter((v) => {
            const t = v.trim();
            return t !== '' && !parseTipeIndikatorToken(t);
          });
          if (trailingCols.length > 0) {
            catatan = trailingCols[0];
          }
        }
      }

      if (!matchedItem) {
        rows.push({
          rowNumber: idx + 1,
          kodeRaw,
          tipeIndikator: parsedTipe || 'akumulatif',
          tw1: tw1 ?? 0,
          tw2: tw2 ?? 0,
          tw3: tw3 ?? 0,
          tw4: tw4 ?? 0,
          sdTw4: 0,
          catatan,
          status: 'not_found',
          warningMessage:
            'Kode tidak cocok dengan data aktif (Pagu > 0) pada Renja tahapan ini.',
        });
        return;
      }

      if (tw1 === null || tw2 === null || tw3 === null || tw4 === null) {
        rows.push({
          rowNumber: idx + 1,
          kodeRaw,
          matchedItem,
          tipeIndikator: parsedTipe || matchedItem.tipeIndikator,
          tw1: tw1 ?? 0,
          tw2: tw2 ?? 0,
          tw3: tw3 ?? 0,
          tw4: tw4 ?? 0,
          sdTw4: 0,
          catatan,
          status: 'invalid',
          warningMessage:
            'Nilai target TW I, TW II, TW III, dan TW IV wajib berupa angka.',
        });
        return;
      }

      const finalTipe = parsedTipe || matchedItem.tipeIndikator;
      const sd = calculateSdTriwulan(finalTipe, tw1, tw2, tw3, tw4);
      const targetTahunanNum = Number(matchedItem.targetTahunan) || 0;
      const isMatchingTarget =
        Math.abs(sd.sdTw4 - targetTahunanNum) < 0.001 &&
        (finalTipe === 'akumulatif' || Math.abs(tw4 - targetTahunanNum) < 0.001);

      rows.push({
        rowNumber: idx + 1,
        kodeRaw,
        matchedItem,
        tipeIndikator: finalTipe,
        tw1,
        tw2,
        tw3,
        tw4,
        sdTw4: sd.sdTw4,
        catatan: catatan || matchedItem.existingRecord?.catatan || '',
        status: isMatchingTarget ? 'matched' : 'target_mismatch',
        warningMessage: isMatchingTarget
          ? undefined
          : `s.d. TW IV (${sd.sdTw4}) belum sama dengan Target Tahunan (${targetTahunanNum}).`,
      });
    });

    return rows;
  }, [rawInput, lookupMap]);

  const stats = useMemo(() => {
    let matched = 0;
    let targetMismatch = 0;
    let errors = 0;

    parsedRows.forEach((r) => {
      if (r.status === 'matched') matched += 1;
      else if (r.status === 'target_mismatch') targetMismatch += 1;
      else errors += 1;
    });

    return {
      total: parsedRows.length,
      validCount: matched + targetMismatch,
      matched,
      targetMismatch,
      errors,
      warningsCount: targetMismatch + errors,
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

  const handleLoadSample = () => {
    const header =
      'Kode\tNama\tIndikator\tSatuan\tTarget Tahunan\tTipe Indikator\tTW I\tTW II\tTW III\tTW IV';
    const sampleSource = activeRows.slice(0, 5);
    const lines = [header];

    sampleSource.forEach((item) => {
      const numTarget = Number(item.targetTahunan) || 4;
      const tipe = item.tipeIndikator;
      let q1 = numTarget;
      let q2 = numTarget;
      let q3 = numTarget;
      let q4 = numTarget;

      if (tipe === 'akumulatif') {
        const part = Math.floor((numTarget / 4) * 100) / 100;
        q1 = part;
        q2 = part;
        q3 = part;
        q4 = Math.round((numTarget - part * 3) * 100) / 100;
      }

      lines.push(
        `${item.refId}\t${item.nama}\t${item.indikator}\t${item.satuan}\t${numTarget}\t${tipe}\t${q1}\t${q2}\t${q3}\t${q4}`
      );
    });

    setRawInput(lines.join('\n'));
  };

  const handleDownloadTemplate = () => {
    const rows = activeRows.map((item) => [
      item.refId,
      item.nama,
      item.indikator,
      item.satuan,
      Number(String(item.targetTahunan).replace(',', '.')) || item.targetTahunan,
      item.tipeIndikator,
      item.existingRecord?.tw1 ?? 0,
      item.existingRecord?.tw2 ?? 0,
      item.existingRecord?.tw3 ?? 0,
      item.existingRecord?.tw4 ?? 0,
    ]);
    downloadXlsxFile(`Template_Renaksi_${tahapan}_${year}.xlsx`, [
      {
        name: `Renaksi ${year}`,
        headers: [
          'Kode',
          'Nama',
          'Indikator',
          'Satuan',
          'Target Tahunan',
          'Tipe Indikator',
          'TW I',
          'TW II',
          'TW III',
          'TW IV',
        ],
        rows,
        colWidths: [20, 36, 36, 14, 16, 16, 12, 12, 12, 12],
      },
    ]);
  };

  const handleApplyImport = () => {
    const records: RenaksiRecord[] = [];

    parsedRows.forEach((r) => {
      if (!r.matchedItem) return;
      if (r.status !== 'matched' && r.status !== 'target_mismatch') return;

      records.push({
        key: r.matchedItem.key,
        year: r.matchedItem.year,
        level: r.matchedItem.level,
        refId: r.matchedItem.refId,
        tipeIndikator: r.tipeIndikator,
        tw1: r.tw1,
        tw2: r.tw2,
        tw3: r.tw3,
        tw4: r.tw4,
        catatan: r.catatan,
      });
    });

    if (records.length > 0) {
      onConfirmImport(records);
    }
    onClose();
  };

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-4xl"
      ariaLabelledBy="renaksi-import-title"
    >
      {/* Header */}
      <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
            <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-mono text-amber-300 font-bold">
              IMPORT TARGET TRIWULANAN RENAKSI
            </div>
            <h2
              id="renaksi-import-title"
              className="text-base font-bold text-zinc-100 truncate"
            >
              Renaksi {tahapan} Tahun {year} ({levelFilterLabel})
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup jendela import Renaksi"
          className="min-h-9 min-w-9 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 shrink-0"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-zinc-900 dark:text-zinc-100">
        {/* Method Switcher & Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-2.5 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
          <div className="inline-flex items-center gap-1 bg-white dark:bg-zinc-900 p-1 rounded-lg border border-zinc-200 dark:border-zinc-800">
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
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLoadSample}
              className="min-h-8 px-2.5 py-1 rounded-lg bg-stone-200/80 dark:bg-zinc-800 hover:bg-stone-300 dark:hover:bg-zinc-700 font-bold text-zinc-800 dark:text-zinc-200"
            >
              Muat Contoh Format
            </button>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="min-h-8 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 font-bold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unduh Template (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* Input Area */}
        {activeTab === 'paste' ? (
          <div>
            <label
              htmlFor="renaksi-import-paste"
              className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1"
            >
              Tempel Baris Data Excel (Kode, TW I, TW II, TW III, TW IV, atau format template lengkap)
            </label>
            <textarea
              id="renaksi-import-paste"
              rows={5}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder="Contoh:&#10;5.03.01.2.01.0001&#9;1&#9;1&#9;1&#9;1&#10;5.03.01.2.01.0002&#9;akumulatif&#9;3&#9;3&#9;3&#9;3"
              className="w-full p-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono text-xs focus:border-amber-600 focus:outline-none"
            />
          </div>
        ) : (
          <div className="p-6 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 text-center space-y-3 bg-stone-50/50 dark:bg-zinc-950/50">
            <Upload
              className="w-8 h-8 mx-auto text-amber-700 dark:text-amber-400"
              aria-hidden="true"
            />
            <div>
              <p className="font-bold text-zinc-900 dark:text-zinc-100">
                Pilih file dokumen Microsoft Excel (.xlsx)
              </p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                Kolom terbaca otomatis: Kode, Tipe Indikator (opsional), TW I, TW II, TW III, TW IV, dan Catatan (opsional).
              </p>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx"
                onChange={handleFileUpload}
                className="hidden"
                id="renaksi-file-input"
              />
              <label
                htmlFor="renaksi-file-input"
                className="inline-flex items-center gap-1.5 min-h-9 px-4 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold cursor-pointer"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>Pilih Berkas File</span>
              </label>
            </div>
            {fileError && (
              <div className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                {fileError}
              </div>
            )}
          </div>
        )}

        {/* Validation Preview */}
        {parsedRows.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div>
                  <span className="text-zinc-600 dark:text-zinc-400">
                    Total Baris:{' '}
                  </span>
                  <strong className="font-mono text-zinc-900 dark:text-zinc-100 tabular-nums">
                    {stats.total}
                  </strong>
                </div>
                <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
                  ·
                </span>
                <div>
                  <span className="text-zinc-600 dark:text-zinc-400">
                    Sesuai Target Tahunan:{' '}
                  </span>
                  <strong className="font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {stats.matched}
                  </strong>
                </div>
                {stats.targetMismatch > 0 && (
                  <>
                    <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
                      ·
                    </span>
                    <div>
                      <span className="text-zinc-600 dark:text-zinc-400">
                        Selisih Target:{' '}
                      </span>
                      <strong className="font-mono text-amber-700 dark:text-amber-400 tabular-nums">
                        {stats.targetMismatch}
                      </strong>
                    </div>
                  </>
                )}
                {stats.errors > 0 && (
                  <>
                    <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
                      ·
                    </span>
                    <div>
                      <span className="text-zinc-600 dark:text-zinc-400">
                        Tidak Cocok / Error:{' '}
                      </span>
                      <strong className="font-mono text-rose-600 dark:text-rose-400 tabular-nums">
                        {stats.errors}
                      </strong>
                    </div>
                  </>
                )}
              </div>

              {stats.warningsCount > 0 && (
                <div className="flex items-center gap-1 bg-stone-100 dark:bg-zinc-950 p-1 rounded-lg border border-zinc-200 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setFilterView('all')}
                    className={`px-2.5 py-0.5 rounded text-[11px] font-bold ${
                      filterView === 'all'
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    Semua ({parsedRows.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterView('warnings_only')}
                    className={`px-2.5 py-0.5 rounded text-[11px] font-bold ${
                      filterView === 'warnings_only'
                        ? 'bg-amber-700 text-white'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    Peringatan ({stats.warningsCount})
                  </button>
                </div>
              )}
            </div>

            <div className="max-h-60 overflow-y-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
              <table className="w-full text-xs text-left border-collapse table-fixed">
                <thead className="sticky top-0 bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                  <tr>
                    <th className="py-2.5 px-3 w-[28%]">Kode &amp; Nama</th>
                    <th className="py-2.5 px-2 w-[12%] text-right">Target Thn</th>
                    <th className="py-2.5 px-1.5 w-[8%] text-center">TW I</th>
                    <th className="py-2.5 px-1.5 w-[8%] text-center">TW II</th>
                    <th className="py-2.5 px-1.5 w-[8%] text-center">TW III</th>
                    <th className="py-2.5 px-1.5 w-[8%] text-center">TW IV</th>
                    <th className="py-2.5 px-2 w-[13%] text-right">s.d. TW IV</th>
                    <th className="py-2.5 px-2 w-[15%] text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 font-mono">
                  {displayedRows.map((r, i) => (
                    <tr
                      key={i}
                      className={
                        r.status === 'matched'
                          ? 'bg-white dark:bg-zinc-900'
                          : r.status === 'target_mismatch'
                          ? 'bg-amber-50/40 dark:bg-amber-950/20'
                          : 'bg-rose-50/40 dark:bg-rose-950/20'
                      }
                    >
                      <td className="py-2.5 px-3 align-top font-sans">
                        <div className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                          {r.kodeRaw}
                        </div>
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100 text-xs truncate">
                          {r.matchedItem ? r.matchedItem.nama : 'Kode tidak ditemukan'}
                        </div>
                        <div className="text-[10px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                          {TIPE_INDIKATOR_LABELS[r.tipeIndikator]}
                        </div>
                        {r.warningMessage && (
                          <div
                            className={`text-[10px] mt-0.5 ${
                              r.status === 'target_mismatch'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {r.warningMessage}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-2 align-top text-right tabular-nums text-zinc-900 dark:text-zinc-100 font-bold">
                        {r.matchedItem
                          ? `${r.matchedItem.targetTahunan} ${r.matchedItem.satuan}`
                          : '-'}
                      </td>
                      <td className="py-2.5 px-1.5 align-top text-center tabular-nums">
                        {r.tw1}
                      </td>
                      <td className="py-2.5 px-1.5 align-top text-center tabular-nums">
                        {r.tw2}
                      </td>
                      <td className="py-2.5 px-1.5 align-top text-center tabular-nums">
                        {r.tw3}
                      </td>
                      <td className="py-2.5 px-1.5 align-top text-center tabular-nums">
                        {r.tw4}
                      </td>
                      <td className="py-2.5 px-2 align-top text-right font-extrabold tabular-nums">
                        {r.matchedItem ? r.sdTw4 : '-'}
                      </td>
                      <td className="py-2.5 px-2 align-top text-center font-sans">
                        {r.status === 'matched' ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            <span>Sesuai</span>
                          </span>
                        ) : r.status === 'target_mismatch' ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                            <span>Selisih</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30">
                            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                            <span>Gagal</span>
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
      </div>

      {/* Footer */}
      <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 text-xs shrink-0">
        <button
          type="button"
          onClick={() => setRawInput('')}
          disabled={!rawInput}
          className="min-h-9 px-3 py-1.5 rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:opacity-40 inline-flex items-center gap-1 font-semibold"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Kosongkan Input</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-9 px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-bold hover:bg-zinc-300 dark:hover:bg-zinc-700"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={stats.validCount === 0}
            onClick={handleApplyImport}
            className="min-h-9 px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>Terapkan Import ({stats.validCount} Baris)</span>
          </button>
        </div>
      </div>
    </ModalPortal>
  );
};
