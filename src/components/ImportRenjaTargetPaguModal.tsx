/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  X,
  FileSpreadsheet,
  Upload,
  ClipboardPaste,
  Download,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import {
  RenjaDatabaseState,
  RenjaIndikatorMetaRecord,
  RenjaSubkegiatanRecord,
  RenjaTahapanType,
  RenstraProgram,
  RenstraTujuan,
} from '../types/renstra';
import { formatRupiah } from '../utils/cascadingRenstraData';
import { extractCsvFromXlsxFile } from '../utils/angkasData';
import { makeRenjaMetaKey, makeRenjaRecordKey } from '../utils/renjaData';
import { downloadXlsxFile } from '../utils/xlsxGenerator';
import { ModalPortal } from './ModalPortal';

export interface ParsedRenjaImportRow {
  rawLine: string;
  kode: string;
  level: 'subkegiatan' | 'kegiatan' | 'indikator_program' | 'indikator_sasaran' | 'indikator_tujuan' | 'unknown';
  refId: string;
  nama: string;
  targetBaru: number | string;
  targetLama: number | string;
  paguBaru: number;
  paguLama: number;
  satuanBaru?: string;
  satuanLama?: string;
  status: 'matched' | 'not_found' | 'invalid_number';
  warningMessage?: string;
}

interface ImportRenjaTargetPaguModalProps {
  isOpen: boolean;
  onClose: () => void;
  year: number;
  tahapan: RenjaTahapanType;
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  onConfirmImport: (
    updatedSubs: RenjaSubkegiatanRecord[],
    updatedMetas: RenjaIndikatorMetaRecord[]
  ) => void;
}

export const ImportRenjaTargetPaguModal: React.FC<ImportRenjaTargetPaguModalProps> = ({
  isOpen,
  onClose,
  year,
  tahapan,
  tujuans,
  programs,
  renjaState,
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

  // Indexing existing Renja catalog for lookup
  const catalog = useMemo(() => {
    const subMap = new Map<string, { sub: RenjaSubkegiatanRecord; name: string }>();
    const curSubs = tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;
    const curMetas = (tahapan === 'Penetapan' ? renjaState.metaPenetapan : renjaState.metaPerubahan) || {};

    const metaMap = new Map<
      string,
      {
        level: 'kegiatan' | 'indikator_program' | 'indikator_sasaran' | 'indikator_tujuan';
        refId: string;
        name: string;
        satuan: string;
        meta?: RenjaIndikatorMetaRecord;
      }
    >();

    // Index Subkegiatan
    programs.forEach((prog) => {
      prog.indikatorList.forEach((ind) => {
        // Program Indikator
        const pKey = makeRenjaMetaKey(year, 'indikator_program', ind.id);
        metaMap.set(ind.id, {
          level: 'indikator_program',
          refId: ind.id,
          name: `${prog.kode} · ${ind.nama}`,
          satuan: ind.satuan,
          meta: curMetas[pKey],
        });
        metaMap.set(prog.kode, {
          level: 'indikator_program',
          refId: ind.id,
          name: `${prog.nama} (Indikator: ${ind.nama})`,
          satuan: ind.satuan,
          meta: curMetas[pKey],
        });

        ind.kegiatans.forEach((keg) => {
          // Kegiatan
          const kKey = makeRenjaMetaKey(year, 'kegiatan', keg.kode);
          metaMap.set(keg.kode, {
            level: 'kegiatan',
            refId: keg.kode,
            name: keg.nama,
            satuan: keg.satuan,
            meta: curMetas[kKey],
          });

          keg.subkegiatans.forEach((sub) => {
            const sKey = makeRenjaRecordKey(year, sub.kode);
            const existingSub = curSubs[sKey] || {
              key: sKey,
              year,
              subkegiatanKode: sub.kode,
              nama: sub.nama,
              outputSubkegiatan: sub.outcomeOutput || sub.indikator,
              indikator: sub.indikator,
              satuan: sub.satuan,
              target: 0,
              pagu: 0,
              bidangId: '',
              pengampuNip: '',
              pengampuNips: [],
            };
            subMap.set(sub.kode, { sub: existingSub, name: sub.nama });
          });
        });
      });
    });

    // Index Tujuan & Sasaran
    tujuans.forEach((tuj) => {
      tuj.indikatorList.forEach((it) => {
        const itKey = makeRenjaMetaKey(year, 'indikator_tujuan', it.id);
        metaMap.set(it.id, {
          level: 'indikator_tujuan',
          refId: it.id,
          name: `${tuj.kode} · ${it.nama}`,
          satuan: it.satuan,
          meta: curMetas[itKey],
        });
        metaMap.set(tuj.kode, {
          level: 'indikator_tujuan',
          refId: it.id,
          name: `${tuj.nama} (Indikator: ${it.nama})`,
          satuan: it.satuan,
          meta: curMetas[itKey],
        });

        (it.sasarans || []).forEach((sas) => {
          sas.indikatorList.forEach((is) => {
            const isKey = makeRenjaMetaKey(year, 'indikator_sasaran', is.id);
            metaMap.set(is.id, {
              level: 'indikator_sasaran',
              refId: is.id,
              name: `${sas.kode} · ${is.nama}`,
              satuan: is.satuan,
              meta: curMetas[isKey],
            });
            metaMap.set(sas.kode, {
              level: 'indikator_sasaran',
              refId: is.id,
              name: `${sas.nama} (Indikator: ${is.nama})`,
              satuan: is.satuan,
              meta: curMetas[isKey],
            });
          });
        });
      });
    });

    return { subMap, metaMap };
  }, [programs, tujuans, renjaState, year, tahapan]);

  // Parse raw text into structured rows
  const parsedRows: ParsedRenjaImportRow[] = useMemo(() => {
    if (!rawInput.trim()) return [];

    const lines = rawInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    const rows: ParsedRenjaImportRow[] = [];

    lines.forEach((line) => {
      const delimiter = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
      const parts = line.split(delimiter).map((p) => p.trim().replace(/^["']|["']$/g, ''));
      if (parts.length === 0) return;

      const firstCell = parts[0];
      const lowerFirst = firstCell.toLowerCase();

      // Skip header rows
      if (
        lowerFirst.includes('kode') ||
        lowerFirst.includes('nomenklatur') ||
        lowerFirst.includes('sub kegiatan') ||
        lowerFirst.includes('program')
      ) {
        return;
      }

      // Expected columns:
      // Option A: Kode | Nomenklatur (opsional) | Target | Pagu | Satuan (opsional)
      // Option B: Kode | Target | Pagu | Satuan
      let kode = firstCell;
      let targetRaw = '';
      let paguRaw = '';
      let satuanRaw = '';

      if (parts.length >= 4 && isNaN(Number(parts[1].replace(/[^\d.,]/g, '')))) {
        // Col 0: Kode, Col 1: Nama, Col 2: Target, Col 3: Pagu, Col 4: Satuan (optional)
        targetRaw = parts[2] || '';
        paguRaw = parts[3] || '';
        satuanRaw = parts[4] || '';
      } else {
        // Col 0: Kode, Col 1: Target, Col 2: Pagu, Col 3: Satuan (optional)
        targetRaw = parts[1] || '';
        paguRaw = parts[2] || '';
        satuanRaw = parts[3] || '';
      }

      // Parse numerical pagu
      const cleanPagu = paguRaw.replace(/[^\d]/g, '');
      const paguNum = cleanPagu === '' ? 0 : Number(cleanPagu);

      // Parse target (can be number or string)
      let targetVal: number | string = targetRaw;
      const cleanTargetNum = targetRaw.replace(',', '.').replace(/[^\d.-]/g, '');
      if (cleanTargetNum !== '' && !isNaN(Number(cleanTargetNum))) {
        targetVal = Number(cleanTargetNum);
      }

      // Check in catalog
      const subMatch = catalog.subMap.get(kode);
      if (subMatch) {
        rows.push({
          rawLine: line,
          kode,
          level: 'subkegiatan',
          refId: kode,
          nama: subMatch.name,
          targetBaru: targetVal,
          targetLama: subMatch.sub.target,
          paguBaru: paguNum,
          paguLama: subMatch.sub.pagu,
          satuanBaru: satuanRaw || undefined,
          satuanLama: subMatch.sub.satuan,
          status: 'matched',
        });
        return;
      }

      const metaMatch = catalog.metaMap.get(kode);
      if (metaMatch) {
        rows.push({
          rawLine: line,
          kode,
          level: metaMatch.level,
          refId: metaMatch.refId,
          nama: metaMatch.name,
          targetBaru: targetVal,
          targetLama: metaMatch.meta?.target ?? 0,
          paguBaru: paguNum,
          paguLama: 0,
          satuanBaru: satuanRaw || undefined,
          satuanLama: metaMatch.meta?.satuan || metaMatch.satuan,
          status: 'matched',
        });
        return;
      }

      // Not found
      rows.push({
        rawLine: line,
        kode,
        level: 'unknown',
        refId: '',
        nama: parts[1] || 'Nomenklatur tidak ditemukan di katalog Renja',
        targetBaru: targetVal,
        targetLama: 0,
        paguBaru: paguNum,
        paguLama: 0,
        satuanBaru: satuanRaw || undefined,
        satuanLama: '',
        status: 'not_found',
        warningMessage: 'Kode ini tidak cocok dengan Sub Kegiatan, Kegiatan, atau Program yang ada',
      });
    });

    return rows;
  }, [rawInput, catalog]);

  const stats = useMemo(() => {
    let matched = 0;
    let notFound = 0;
    let totalPaguBaru = 0;

    parsedRows.forEach((r) => {
      if (r.status === 'matched') {
        matched++;
        totalPaguBaru += r.paguBaru;
      } else {
        notFound++;
      }
    });

    return { total: parsedRows.length, matched, notFound, totalPaguBaru };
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
        err instanceof Error ? err.message : 'Gagal membaca file Excel/CSV yang dipilih.'
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleLoadSample = () => {
    // Generate real samples from existing catalog
    const sampleRows: string[] = ['Kode\tNomenklatur\tTarget\tPagu\tSatuan'];
    let count = 0;
    for (const [kode, item] of catalog.subMap.entries()) {
      if (count >= 5) break;
      sampleRows.push(`${kode}\t${item.name}\t${item.sub.target || 1}\t${item.sub.pagu || 100000000}\t${item.sub.satuan}`);
      count++;
    }
    setRawInput(sampleRows.join('\n'));
  };

  const handleDownloadTemplate = () => {
    const rows: (string | number)[][] = [];
    catalog.subMap.forEach((item, kode) => {
      rows.push([
        kode,
        item.name,
        Number(String(item.sub.target ?? 0).replace(',', '.')) || 0,
        Number(item.sub.pagu ?? 0) || 0,
        item.sub.satuan || '',
      ]);
    });
    downloadXlsxFile(`Template_Renja_${tahapan}_${year}.xlsx`, [
      {
        name: `Renja ${year}`,
        headers: ['Kode', 'Nomenklatur', 'Target', 'Pagu', 'Satuan'],
        rows,
        colWidths: [22, 46, 14, 18, 16],
      },
    ]);
  };

  const handleApplyImport = () => {
    const updatedSubs: RenjaSubkegiatanRecord[] = [];
    const updatedMetas: RenjaIndikatorMetaRecord[] = [];

    parsedRows.forEach((r) => {
      if (r.status !== 'matched') return;

      if (r.level === 'subkegiatan') {
        const existing = catalog.subMap.get(r.kode)?.sub;
        if (existing) {
          updatedSubs.push({
            ...existing,
            target: r.targetBaru,
            pagu: r.paguBaru,
            satuan: r.satuanBaru || existing.satuan,
          });
        }
      } else if (r.level !== 'unknown') {
        const metaInfo = catalog.metaMap.get(r.kode);
        if (metaInfo) {
          const key = makeRenjaMetaKey(year, metaInfo.level, metaInfo.refId);
          const existingMeta = metaInfo.meta;
          updatedMetas.push({
            key,
            year,
            level: metaInfo.level,
            refId: metaInfo.refId,
            target: r.targetBaru,
            satuan: r.satuanBaru || existingMeta?.satuan || metaInfo.satuan,
            bidangId: existingMeta?.bidangId || '',
            pengampuNips: existingMeta?.pengampuNips ? [...existingMeta.pengampuNips] : [],
            tipeIndikator: existingMeta?.tipeIndikator || 'akumulatif',
            formula: existingMeta?.formula || 'nilai_tunggal',
          });
        }
      }
    });

    onConfirmImport(updatedSubs, updatedMetas);
    onClose();
  };

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-4xl"
      ariaLabelledBy="renja-import-title"
    >
      {/* Header */}
      <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
            <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-mono text-amber-300 font-bold">
              IMPORT CEPAT TARGET KINERJA &amp; PAGU
            </div>
            <h2 id="renja-import-title" className="text-base font-bold text-zinc-100 truncate">
              Renja {tahapan} Tahun {year}
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup jendela import"
          className="min-h-9 min-w-9 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 shrink-0"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-zinc-900 dark:text-zinc-100">
        {/* Method Switcher & Action Links */}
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
              Format Contoh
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
              htmlFor="renja-import-paste"
              className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1"
            >
              Tempel Baris Data Excel (Salin kolom: Kode, Target, Pagu, Satuan)
            </label>
            <textarea
              id="renja-import-paste"
              rows={5}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder="Contoh:&#10;1.01.01.2.01.0001&#9;10&#9;150000000&#9;Dokumen&#10;1.01.01.2.01.0002&#9;5&#9;75000000&#9;Laporan"
              className="w-full p-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono text-xs focus:border-amber-600 focus:outline-none"
            />
          </div>
        ) : (
          <div className="p-6 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 text-center space-y-3 bg-stone-50/50 dark:bg-zinc-950/50">
            <Upload className="w-8 h-8 mx-auto text-amber-700 dark:text-amber-400" aria-hidden="true" />
            <div>
              <p className="font-bold text-zinc-900 dark:text-zinc-100">
                Pilih file dokumen Microsoft Excel (.xlsx)
              </p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                Kolom terbaca otomatis: Kode, Target, Pagu Anggaran, dan Satuan (opsional).
              </p>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx"
                onChange={handleFileUpload}
                className="hidden"
                id="renja-file-input"
              />
              <label
                htmlFor="renja-file-input"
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

        {/* Validation Summary & Preview Table */}
        {parsedRows.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div>
                  <span className="text-zinc-600 dark:text-zinc-400">Total Terbaca: </span>
                  <strong className="font-mono text-zinc-900 dark:text-zinc-100 tabular-nums">
                    {stats.total}
                  </strong>
                </div>
                <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                <div>
                  <span className="text-zinc-600 dark:text-zinc-400">Siap Diimpor: </span>
                  <strong className="font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {stats.matched}
                  </strong>
                </div>
                {stats.notFound > 0 && (
                  <>
                    <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                    <div>
                      <span className="text-zinc-600 dark:text-zinc-400">Kode Tidak Ditemukan: </span>
                      <strong className="font-mono text-rose-600 dark:text-rose-400 tabular-nums">
                        {stats.notFound}
                      </strong>
                    </div>
                  </>
                )}
                <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                <div>
                  <span className="text-zinc-600 dark:text-zinc-400">Total Pagu Baru: </span>
                  <strong className="font-mono text-amber-700 dark:text-amber-400 tabular-nums">
                    {formatRupiah(stats.totalPaguBaru)}
                  </strong>
                </div>
              </div>

              {stats.notFound > 0 && (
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
                        ? 'bg-rose-600 text-white'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    Peringatan ({stats.notFound})
                  </button>
                </div>
              )}
            </div>

            <div className="max-h-60 overflow-y-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
              <table className="w-full text-xs text-left border-collapse table-fixed">
                <thead className="sticky top-0 bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                  <tr>
                    <th className="py-2.5 px-3 w-[26%]">Kode &amp; Nomenklatur</th>
                    <th className="py-2.5 px-2.5 w-[22%] text-right">Target (Lama &rarr; Baru)</th>
                    <th className="py-2.5 px-2.5 w-[28%] text-right">Pagu (Lama &rarr; Baru)</th>
                    <th className="py-2.5 px-2.5 w-[14%]">Satuan</th>
                    <th className="py-2.5 px-2.5 w-[10%] text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 font-mono">
                  {displayedRows.map((r, i) => (
                    <tr
                      key={i}
                      className={
                        r.status === 'matched'
                          ? 'bg-white dark:bg-zinc-900'
                          : 'bg-rose-50/40 dark:bg-rose-950/20'
                      }
                    >
                      <td className="py-2.5 px-3 align-top font-sans">
                        <div className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                          {r.kode}
                        </div>
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100 text-xs truncate">
                          {r.nama}
                        </div>
                        {r.warningMessage && (
                          <div className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5">
                            {r.warningMessage}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-2.5 align-top text-right font-mono tabular-nums">
                        <div className="text-zinc-600 dark:text-zinc-400">
                          Lama: {r.targetLama}
                        </div>
                        <div className="font-extrabold text-zinc-900 dark:text-zinc-100">
                          Baru: {r.targetBaru}
                        </div>
                      </td>

                      <td className="py-2.5 px-2.5 align-top text-right font-mono tabular-nums">
                        <div className="text-zinc-600 dark:text-zinc-400">
                          {formatRupiah(r.paguLama)}
                        </div>
                        <div className="font-extrabold text-emerald-700 dark:text-emerald-400">
                          {formatRupiah(r.paguBaru)}
                        </div>
                      </td>

                      <td className="py-2.5 px-2.5 align-top font-sans text-[11px]">
                        <div>{r.satuanBaru || r.satuanLama || '-'}</div>
                      </td>

                      <td className="py-2.5 px-2.5 align-top text-center">
                        {r.status === 'matched' ? (
                          <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                            Cocok
                          </span>
                        ) : (
                          <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30">
                            Tidak Cocok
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
            disabled={stats.matched === 0}
            onClick={handleApplyImport}
            className="min-h-9 px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>Terapkan Import ({stats.matched} Data)</span>
          </button>
        </div>
      </div>
    </ModalPortal>
  );
};
