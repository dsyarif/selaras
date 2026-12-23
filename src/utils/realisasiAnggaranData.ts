/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  RealisasiAnggaranBulanRecord,
  RealisasiBelanjaItem,
  RealisasiDatabaseState,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
  AngkasDatabaseState,
} from '../types/renstra';
import { MasterBidang } from '../types/master';
import { extractCsvFromXlsxFile } from './angkasData';
import { matchesBidangFilter } from './masterData';
import { makeRenjaRecordKey } from './renjaData';

export const MONTH_NAMES_ID: { value: number; label: string; short: string }[] = [
  { value: 1, label: 'Januari', short: 'Jan' },
  { value: 2, label: 'Februari', short: 'Feb' },
  { value: 3, label: 'Maret', short: 'Mar' },
  { value: 4, label: 'April', short: 'Apr' },
  { value: 5, label: 'Mei', short: 'Mei' },
  { value: 6, label: 'Juni', short: 'Jun' },
  { value: 7, label: 'Juli', short: 'Jul' },
  { value: 8, label: 'Agustus', short: 'Agu' },
  { value: 9, label: 'September', short: 'Sep' },
  { value: 10, label: 'Oktober', short: 'Okt' },
  { value: 11, label: 'November', short: 'Nov' },
  { value: 12, label: 'Desember', short: 'Des' },
];

export function getMonthLabel(month: number): string {
  return MONTH_NAMES_ID.find((m) => m.value === month)?.label || `Bulan ${month}`;
}

export function makeRealisasiAnggaranBulanKey(
  year: number,
  month: number
): string {
  return `${year}__${String(month).padStart(2, '0')}`;
}

function detectCsvDelimiter(text: string): ',' | ';' {
  const firstLine = text.split(/\r?\n/)[0] || '';
  let commas = 0;
  let semis = 0;
  let inQuotes = false;
  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes) {
      if (ch === ',') commas++;
      else if (ch === ';') semis++;
    }
  }
  return semis > commas ? ';' : ',';
}

/**
 * Parser CSV RFC-4180 yang mendukung newline di dalam tanda kutip (multiline cells),
 * serta pemisah koma (,) maupun titik koma (;).
 */
export function parseCsvMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, '');
  const delimiter = detectCsvDelimiter(text);
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  if (currentCell !== '' || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((c) => c !== '')) {
      rows.push(currentRow);
    }
  }

  return rows;
}

export function parseNumericAmount(raw: string | number | undefined): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  const s = (raw || '').trim();
  if (!s || s === '-') return 0;

  // Format angka Indonesia dengan koma desimal: 1.234.567,89
  if (/^-?\d{1,3}(\.\d{3})*(,\d+)?$/.test(s)) {
    const normalized = s.replace(/\./g, '').replace(',', '.');
    const n = Number(normalized);
    return Number.isFinite(n) ? n : 0;
  }

  // Format angka standar dengan pemisah ribuan koma: 1,234,567.89
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) {
    const normalized = s.replace(/,/g, '');
    const n = Number(normalized);
    return Number.isFinite(n) ? n : 0;
  }

  const cleaned = s.replace(/[^\d.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/\s+/g, ' ').trim();
}

export interface ParsedRealisasiAnggaranResult {
  items: RealisasiBelanjaItem[];
  skippedRows: number;
  totalBruto: number;
  totalSetoran: number;
  totalNetto: number;
  uniqueSp2dCount: number;
  totalSp2d: number;
}

export function parseRealisasiAnggaranCsv(
  csvText: string,
  year: number,
  month: number
): ParsedRealisasiAnggaranResult {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length === 0) {
    throw new Error('File tidak berisi data.');
  }

  let headerIdx = matrix.findIndex((row) => {
    const normalized = row.map(normalizeHeader);
    return (
      normalized.includes('kode sub kegiatan') &&
      normalized.includes('nilai realisasi')
    );
  });

  if (headerIdx === -1) {
    // Fallback jika baris header menggunakan variasi nama kolom
    headerIdx = matrix.findIndex((row) => {
      const normalized = row.map(normalizeHeader);
      return (
        normalized.some((c) => c.includes('sub kegiatan')) &&
        normalized.some((c) => c.includes('realisasi'))
      );
    });
  }

  if (headerIdx === -1) {
    throw new Error(
      'Header SIPD tidak ditemukan. Pastikan file memiliki kolom "Kode Sub Kegiatan" dan "Nilai Realisasi".'
    );
  }

  const header = matrix[headerIdx].map(normalizeHeader);
  const colIndex = (name: string): number => {
    const exact = header.indexOf(name);
    if (exact !== -1) return exact;
    return header.findIndex((h) => h.includes(name));
  };

  const getCell = (row: string[], idx: number): string =>
    idx >= 0 && idx < row.length ? (row[idx] || '').trim() : '';

  const formatExcelDateIfSerial = (raw: string): string => {
    if (/^\d{5}(\.\d+)?$/.test(raw)) {
      const serial = Math.floor(Number(raw));
      if (serial >= 35000 && serial <= 70000) {
        const utcDays = serial - 25569;
        const d = new Date(utcDays * 86400 * 1000);
        const day = d.getUTCDate();
        const monthName = getMonthLabel(d.getUTCMonth() + 1);
        const yr = d.getUTCFullYear();
        return `${day} ${monthName} ${yr}`;
      }
    }
    return raw;
  };

  const cleanKeterangan = (raw: string): string =>
    raw
      .replace(/\t+/g, ' ')
      .replace(/[ \t]+(\r?\n|$)/g, '$1')
      .trim();

  const idxKodeSkpd = colIndex('kode skpd');
  const idxKodeProg = colIndex('kode program');
  const idxNamaProg = colIndex('nama program');
  const idxKodeKeg = colIndex('kode kegiatan');
  const idxNamaKeg = colIndex('nama kegiatan');
  const idxKodeSub = colIndex('kode sub kegiatan');
  const idxNamaSub = colIndex('nama sub kegiatan');
  const idxKodeRek = colIndex('kode rekening');
  const idxNamaRek = colIndex('nama rekening');
  const idxNoDok = colIndex('nomor dokumen');
  const idxJenisDok = colIndex('jenis dokumen');
  const idxJenisTrx = colIndex('jenis transaksi');
  const idxTglDok = colIndex('tanggal dokumen');
  const idxKetDok = colIndex('keterangan dokumen');
  const idxRealisasi = colIndex('nilai realisasi');
  const idxSetoran = colIndex('nilai setoran');
  const idxTahapan = colIndex('tahapan apbd');
  const idxNoSp2d = colIndex('nomor sp2d');
  const idxTglSp2d = colIndex('tanggal sp2d');
  const idxNilaiSp2d = colIndex('nilai sp2d');

  const items: RealisasiBelanjaItem[] = [];
  let skippedRows = 0;

  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const row = matrix[r];
    const firstCell = (
      (idxKodeSkpd >= 0 ? getCell(row, idxKodeSkpd) : '') ||
      getCell(row, 0)
    ).toLowerCase();
    const kodeSub = getCell(row, idxKodeSub);
    const kodeRek = getCell(row, idxKodeRek);
    const nomorDokumen = getCell(row, idxNoDok);

    if (
      firstCell === 'total' ||
      firstCell === 'jumlah' ||
      (!kodeSub && !kodeRek)
    ) {
      skippedRows++;
      continue;
    }

    const nilaiRealisasi = parseNumericAmount(getCell(row, idxRealisasi));
    const nilaiSetoran = parseNumericAmount(getCell(row, idxSetoran));
    const nilaiNetto = nilaiRealisasi;
    const nilaiSp2d = parseNumericAmount(getCell(row, idxNilaiSp2d));

    items.push({
      id: `${year}-${String(month).padStart(2, '0')}-${r}-${kodeSub}-${kodeRek}-${nomorDokumen}`,
      year,
      month,
      kodeProgram: getCell(row, idxKodeProg),
      namaProgram: getCell(row, idxNamaProg),
      kodeKegiatan: getCell(row, idxKodeKeg),
      namaKegiatan: getCell(row, idxNamaKeg),
      kodeSubkegiatan: kodeSub,
      namaSubkegiatan: getCell(row, idxNamaSub),
      kodeRekening: kodeRek,
      namaRekening: getCell(row, idxNamaRek),
      nomorDokumen,
      jenisDokumen: getCell(row, idxJenisDok),
      jenisTransaksi: getCell(row, idxJenisTrx),
      tanggalDokumen: formatExcelDateIfSerial(getCell(row, idxTglDok)),
      keteranganDokumen: cleanKeterangan(getCell(row, idxKetDok)),
      nilaiRealisasi,
      nilaiSetoran,
      nilaiNetto,
      tahapanApbd: getCell(row, idxTahapan),
      nomorSp2d: getCell(row, idxNoSp2d),
      tanggalSp2d: formatExcelDateIfSerial(getCell(row, idxTglSp2d)),
      nilaiSp2d,
    });
  }

  if (items.length === 0) {
    throw new Error(
      'Tidak ada baris transaksi realisasi belanja yang valid ditemukan pada file.'
    );
  }

  let totalBruto = 0;
  let totalSetoran = 0;
  let totalNetto = 0;
  const sp2dMap = new Map<string, number>();

  items.forEach((it) => {
    totalBruto += it.nilaiRealisasi;
    totalSetoran += it.nilaiSetoran;
    totalNetto += it.nilaiNetto;
    if (it.nomorSp2d && !sp2dMap.has(it.nomorSp2d)) {
      sp2dMap.set(it.nomorSp2d, it.nilaiSp2d);
    }
  });

  let totalSp2d = 0;
  sp2dMap.forEach((v) => {
    totalSp2d += v;
  });

  return {
    items,
    skippedRows,
    totalBruto,
    totalSetoran,
    totalNetto,
    uniqueSp2dCount: sp2dMap.size,
    totalSp2d,
  };
}

export async function parseRealisasiAnggaranFile(
  file: File,
  year: number,
  month: number
): Promise<RealisasiAnggaranBulanRecord> {
  const lower = file.name.toLowerCase();
  const csvText = lower.endsWith('.xlsx')
    ? await extractCsvFromXlsxFile(file)
    : await file.text();

  const parsed = parseRealisasiAnggaranCsv(csvText, year, month);
  return {
    key: makeRealisasiAnggaranBulanKey(year, month),
    year,
    month,
    fileName: file.name,
    importedAt: new Date().toISOString(),
    items: parsed.items,
  };
}

export interface RealisasiAnggaranSubRow {
  kodeSubkegiatan: string;
  namaSubkegiatan: string;
  namaKegiatan: string;
  namaProgram: string;
  bidangId: string;
  paguRenja: number;
  angkasTw: [number, number, number, number];
  angkasSdTw: [number, number, number, number];
  angkasTahunan: number;
  angkasBulanTerpilih: number;
  realisasiTw: [number, number, number, number];
  realisasiSdTw: [number, number, number, number];
  realisasiTahunan: number;
  realisasiFiltered: number;
  capSdTw: [number | null, number | null, number | null, number | null];
  capTahunan: number | null;
  capBulanTerpilih: number | null;
  persenSerapanPagu: number | null;
  sisaPagu: number;
  docCount: number;
}

export interface RealisasiRekeningSummaryRow {
  kodeRekening: string;
  namaRekening: string;
  totalRealisasi: number;
  docCount: number;
  subkegiatanCount: number;
  sharePersen: number | null;
}

export interface AggregatedRealisasiAnggaran {
  summary: {
    totalPaguRenja: number;
    totalAngkas: number;
    angkasTw: [number, number, number, number];
    angkasSdTw: [number, number, number, number];
    realisasiTw: [number, number, number, number];
    realisasiSdTw: [number, number, number, number];
    capSdTw: [number | null, number | null, number | null, number | null];
    capTahunan: number | null;
    angkasBulanTerpilih: number | null;
    capBulanTerpilih: number | null;
    totalRealisasiTahunan: number;
    totalRealisasiFiltered: number;
    persenSerapanPagu: number | null;
    persenSerapanPaguFiltered: number | null;
    sisaPagu: number;
    sisaPaguFiltered: number;
    importedMonths: number[];
    docCount: number;
  };
  subkegiatanRows: RealisasiAnggaranSubRow[];
  rekeningSummaryRows: RealisasiRekeningSummaryRow[];
  belanjaItems: RealisasiBelanjaItem[];
}

function roundPct(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

function getQuarterIndex(month: number): 0 | 1 | 2 | 3 {
  if (month <= 3) return 0;
  if (month <= 6) return 1;
  if (month <= 9) return 2;
  return 3;
}

function computeAngkasQuarters(months?: number[]): {
  angkasTw: [number, number, number, number];
  angkasSdTw: [number, number, number, number];
  angkasTahunan: number;
} {
  const m = months && months.length === 12 ? months : Array(12).fill(0);
  const tw1 = (m[0] || 0) + (m[1] || 0) + (m[2] || 0);
  const tw2 = (m[3] || 0) + (m[4] || 0) + (m[5] || 0);
  const tw3 = (m[6] || 0) + (m[7] || 0) + (m[8] || 0);
  const tw4 = (m[9] || 0) + (m[10] || 0) + (m[11] || 0);
  const sd1 = tw1;
  const sd2 = sd1 + tw2;
  const sd3 = sd2 + tw3;
  const sd4 = sd3 + tw4;
  return {
    angkasTw: [tw1, tw2, tw3, tw4],
    angkasSdTw: [sd1, sd2, sd3, sd4],
    angkasTahunan: sd4,
  };
}

export function aggregateRealisasiAnggaran(params: {
  selectedYear: number;
  monthFilter: 'all' | number;
  bidangFilter?: string;
  bidangList?: MasterBidang[];
  tahapan: RenjaTahapanType;
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  angkasState: AngkasDatabaseState;
  realisasiState: RealisasiDatabaseState;
}): AggregatedRealisasiAnggaran {
  const {
    selectedYear,
    monthFilter,
    bidangFilter = 'all',
    bidangList = [],
    tahapan,
    programs,
    renjaState,
    angkasState,
    realisasiState,
  } = params;

  const activeRenjaMap =
    tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;
  const activeAngkasMap =
    tahapan === 'Penetapan' ? angkasState.penetapan : angkasState.perubahan;

  const anggaranBulanan = realisasiState.anggaranBulanan || {};
  const yearRecords = Object.values(anggaranBulanan)
    .filter((rec) => rec.year === selectedYear && rec.items.length > 0)
    .sort((a, b) => a.month - b.month);

  const importedMonths = yearRecords.map((rec) => rec.month);

  const subAggMap = new Map<string, RealisasiAnggaranSubRow>();
  const subBidangLookup = new Map<string, string>();
  let totalPaguRenja = 0;
  const totalAngkasTw: [number, number, number, number] = [0, 0, 0, 0];
  let totalAngkasBulan = 0;

  programs.forEach((prog) => {
    prog.indikatorList.forEach((ind) => {
      ind.kegiatans.forEach((keg) => {
        keg.subkegiatans.forEach((sub) => {
          const rKey = makeRenjaRecordKey(selectedYear, sub.kode);
          const renjaRec = activeRenjaMap[rKey];
          const bId = renjaRec?.bidangId || '';
          subBidangLookup.set(sub.kode, bId);

          if (!matchesBidangFilter(bId, bidangFilter, bidangList)) return;

          const pagu = renjaRec?.pagu || 0;
          const isSubActive =
            renjaRec?.isActive !== undefined ? renjaRec.isActive : pagu > 0;
          const angkasRec = activeAngkasMap[rKey];
          const qAngkas = computeAngkasQuarters(angkasRec?.months);
          const angkasVal =
            angkasRec?.total && angkasRec.total > 0
              ? angkasRec.total
              : qAngkas.angkasTahunan;
          const angkasBulanVal =
            monthFilter !== 'all' &&
            angkasRec?.months &&
            angkasRec.months.length === 12
              ? angkasRec.months[monthFilter - 1] || 0
              : 0;

          if (!isSubActive && pagu === 0 && angkasVal === 0) return;

          totalPaguRenja += pagu;
          totalAngkasBulan += angkasBulanVal;
          for (let i = 0; i < 4; i++) {
            totalAngkasTw[i] += qAngkas.angkasTw[i];
          }

          subAggMap.set(sub.kode, {
            kodeSubkegiatan: sub.kode,
            namaSubkegiatan: renjaRec?.nama || sub.nama,
            namaKegiatan: keg.nama,
            namaProgram: prog.nama,
            bidangId: bId,
            paguRenja: pagu,
            angkasTw: qAngkas.angkasTw,
            angkasSdTw: qAngkas.angkasSdTw,
            angkasTahunan: angkasVal,
            angkasBulanTerpilih: angkasBulanVal,
            realisasiTw: [0, 0, 0, 0],
            realisasiSdTw: [0, 0, 0, 0],
            realisasiTahunan: 0,
            realisasiFiltered: 0,
            capSdTw: [null, null, null, null],
            capTahunan: null,
            capBulanTerpilih: null,
            persenSerapanPagu: null,
            sisaPagu: pagu,
            docCount: 0,
          });
        });
      });
    });
  });

  const matchesBidang = (kodeSub: string): boolean => {
    if (bidangFilter === 'all') return true;
    return matchesBidangFilter(
      subBidangLookup.get(kodeSub) || '',
      bidangFilter,
      bidangList
    );
  };

  const allYearItems = yearRecords
    .flatMap((rec) => rec.items)
    .filter((it) => matchesBidang(it.kodeSubkegiatan));
  const belanjaItems = yearRecords
    .filter((rec) => monthFilter === 'all' || rec.month === monthFilter)
    .flatMap((rec) => rec.items)
    .filter((it) => matchesBidang(it.kodeSubkegiatan));

  const totalRealisasiTw: [number, number, number, number] = [0, 0, 0, 0];
  let totalRealisasiTahunan = 0;

  allYearItems.forEach((item) => {
    const qIdx = getQuarterIndex(item.month);
    totalRealisasiTw[qIdx] += item.nilaiRealisasi;
    totalRealisasiTahunan += item.nilaiRealisasi;

    const kode = item.kodeSubkegiatan;
    if (!kode) return;

    const existing = subAggMap.get(kode) || {
      kodeSubkegiatan: kode,
      namaSubkegiatan: item.namaSubkegiatan || kode,
      namaKegiatan: item.namaKegiatan || '-',
      namaProgram: item.namaProgram || '-',
      bidangId: subBidangLookup.get(kode) || '',
      paguRenja: 0,
      angkasTw: [0, 0, 0, 0] as [number, number, number, number],
      angkasSdTw: [0, 0, 0, 0] as [number, number, number, number],
      angkasTahunan: 0,
      angkasBulanTerpilih: 0,
      realisasiTw: [0, 0, 0, 0] as [number, number, number, number],
      realisasiSdTw: [0, 0, 0, 0] as [number, number, number, number],
      realisasiTahunan: 0,
      realisasiFiltered: 0,
      capSdTw: [null, null, null, null] as [
        number | null,
        number | null,
        number | null,
        number | null,
      ],
      capTahunan: null,
      capBulanTerpilih: null,
      persenSerapanPagu: null,
      sisaPagu: 0,
      docCount: 0,
    };

    existing.realisasiTw[qIdx] += item.nilaiRealisasi;
    existing.realisasiTahunan += item.nilaiRealisasi;
    subAggMap.set(kode, existing);
  });

  let totalRealisasiFiltered = 0;
  const rekMap = new Map<
    string,
    {
      kodeRekening: string;
      namaRekening: string;
      totalRealisasi: number;
      docCount: number;
      subSet: Set<string>;
    }
  >();

  belanjaItems.forEach((item) => {
    totalRealisasiFiltered += item.nilaiRealisasi;

    if (item.kodeSubkegiatan) {
      const subRow = subAggMap.get(item.kodeSubkegiatan);
      if (subRow) {
        subRow.realisasiFiltered += item.nilaiRealisasi;
        subRow.docCount += 1;
      }
    }

    const rekKey = item.kodeRekening || item.namaRekening || 'TANPA_REKENING';
    const existingRek = rekMap.get(rekKey) || {
      kodeRekening: item.kodeRekening || '-',
      namaRekening: item.namaRekening || 'Tanpa Nama Rekening',
      totalRealisasi: 0,
      docCount: 0,
      subSet: new Set<string>(),
    };
    existingRek.totalRealisasi += item.nilaiRealisasi;
    existingRek.docCount += 1;
    if (item.kodeSubkegiatan) {
      existingRek.subSet.add(item.kodeSubkegiatan);
    }
    rekMap.set(rekKey, existingRek);
  });

  const subkegiatanRows = Array.from(subAggMap.values()).map((row) => {
    const rSd1 = row.realisasiTw[0];
    const rSd2 = rSd1 + row.realisasiTw[1];
    const rSd3 = rSd2 + row.realisasiTw[2];
    const rSd4 = rSd3 + row.realisasiTw[3];
    const realisasiSdTw: [number, number, number, number] = [
      rSd1,
      rSd2,
      rSd3,
      rSd4,
    ];
    const capSdTw: [number | null, number | null, number | null, number | null] =
      [
        row.angkasSdTw[0] > 0
          ? roundPct((rSd1 / row.angkasSdTw[0]) * 100)
          : null,
        row.angkasSdTw[1] > 0
          ? roundPct((rSd2 / row.angkasSdTw[1]) * 100)
          : null,
        row.angkasSdTw[2] > 0
          ? roundPct((rSd3 / row.angkasSdTw[2]) * 100)
          : null,
        row.angkasSdTw[3] > 0
          ? roundPct((rSd4 / row.angkasSdTw[3]) * 100)
          : null,
      ];
    const capTahunan =
      row.angkasTahunan > 0
        ? roundPct((row.realisasiTahunan / row.angkasTahunan) * 100)
        : null;
    const capBulanTerpilih =
      monthFilter !== 'all' && row.angkasBulanTerpilih > 0
        ? roundPct((row.realisasiFiltered / row.angkasBulanTerpilih) * 100)
        : null;

    return {
      ...row,
      realisasiSdTw,
      capSdTw,
      capTahunan,
      capBulanTerpilih,
      persenSerapanPagu:
        row.paguRenja > 0
          ? roundPct((row.realisasiTahunan / row.paguRenja) * 100)
          : null,
      sisaPagu: row.paguRenja - row.realisasiTahunan,
    };
  });

  const rekeningSummaryRows: RealisasiRekeningSummaryRow[] = Array.from(
    rekMap.values()
  )
    .map((r) => ({
      kodeRekening: r.kodeRekening,
      namaRekening: r.namaRekening,
      totalRealisasi: r.totalRealisasi,
      docCount: r.docCount,
      subkegiatanCount: r.subSet.size,
      sharePersen:
        totalRealisasiFiltered > 0
          ? roundPct((r.totalRealisasi / totalRealisasiFiltered) * 100)
          : null,
    }))
    .sort((a, b) => a.kodeRekening.localeCompare(b.kodeRekening));

  const totalAngkasSdTw: [number, number, number, number] = [
    totalAngkasTw[0],
    totalAngkasTw[0] + totalAngkasTw[1],
    totalAngkasTw[0] + totalAngkasTw[1] + totalAngkasTw[2],
    totalAngkasTw[0] + totalAngkasTw[1] + totalAngkasTw[2] + totalAngkasTw[3],
  ];
  const totalAngkas = totalAngkasSdTw[3];
  const totalRealisasiSdTw: [number, number, number, number] = [
    totalRealisasiTw[0],
    totalRealisasiTw[0] + totalRealisasiTw[1],
    totalRealisasiTw[0] + totalRealisasiTw[1] + totalRealisasiTw[2],
    totalRealisasiTw[0] +
      totalRealisasiTw[1] +
      totalRealisasiTw[2] +
      totalRealisasiTw[3],
  ];
  const summaryCapSdTw: [
    number | null,
    number | null,
    number | null,
    number | null,
  ] = [
    totalAngkasSdTw[0] > 0
      ? roundPct((totalRealisasiSdTw[0] / totalAngkasSdTw[0]) * 100)
      : null,
    totalAngkasSdTw[1] > 0
      ? roundPct((totalRealisasiSdTw[1] / totalAngkasSdTw[1]) * 100)
      : null,
    totalAngkasSdTw[2] > 0
      ? roundPct((totalRealisasiSdTw[2] / totalAngkasSdTw[2]) * 100)
      : null,
    totalAngkasSdTw[3] > 0
      ? roundPct((totalRealisasiSdTw[3] / totalAngkasSdTw[3]) * 100)
      : null,
  ];
  const summaryCapTahunan =
    totalAngkas > 0 ? roundPct((totalRealisasiTahunan / totalAngkas) * 100) : null;
  const angkasBulanTerpilih =
    monthFilter !== 'all' ? totalAngkasBulan : null;
  const capBulanTerpilih =
    monthFilter !== 'all' && totalAngkasBulan > 0
      ? roundPct((totalRealisasiFiltered / totalAngkasBulan) * 100)
      : null;

  const sisaPagu = totalPaguRenja - totalRealisasiTahunan;
  const sisaPaguFiltered = totalPaguRenja - totalRealisasiFiltered;
  const persenSerapanPagu =
    totalPaguRenja > 0
      ? roundPct((totalRealisasiTahunan / totalPaguRenja) * 100)
      : null;
  const persenSerapanPaguFiltered =
    totalPaguRenja > 0
      ? roundPct((totalRealisasiFiltered / totalPaguRenja) * 100)
      : null;

  return {
    summary: {
      totalPaguRenja,
      totalAngkas,
      angkasTw: totalAngkasTw,
      angkasSdTw: totalAngkasSdTw,
      realisasiTw: totalRealisasiTw,
      realisasiSdTw: totalRealisasiSdTw,
      capSdTw: summaryCapSdTw,
      capTahunan: summaryCapTahunan,
      angkasBulanTerpilih,
      capBulanTerpilih,
      totalRealisasiTahunan,
      totalRealisasiFiltered,
      persenSerapanPagu,
      persenSerapanPaguFiltered,
      sisaPagu,
      sisaPaguFiltered,
      importedMonths,
      docCount: belanjaItems.length,
    },
    subkegiatanRows,
    rekeningSummaryRows,
    belanjaItems,
  };
}
