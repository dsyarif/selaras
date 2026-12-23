/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MasterBidang, MasterPegawai } from '../types/master';
import {
  P3kpwPeriodeType,
  RenaksiTipeIndikator,
  RenjaTahapanType,
  UraianTugasJenis,
  UraianTugasPeriodeMode,
  UraianTugasRecord,
  UraianTugasStartQuarter,
} from '../types/renstra';
import { extractCsvFromXlsxFile } from './angkasData';
import { autoDistributeTargetToTriwulan } from './renaksiData';
import { parseCsvMatrix } from './realisasiAnggaranData';
import {
  getP3kpwPeriodeLabel,
  getTargetTotalFromQuarters,
  QuarterlyNullableTuple,
} from './uraianTugasData';
import { XlsxSheetSpec } from './xlsxGenerator';

export interface ParsedUraianTugasImportRow {
  rowNumber: number;
  record: UraianTugasRecord | null;
  matchedPegawaiNames: string[];
  unmatchedPegawaiTokens: string[];
  errors: string[];
  warnings: string[];
}

export interface UraianTugasImportResult {
  detectedMode: UraianTugasPeriodeMode;
  detectedStartYear: number;
  detectedStartQuarter: 1 | UraianTugasStartQuarter;
  detectedP3kpwPeriode: P3kpwPeriodeType;
  rows: ParsedUraianTugasImportRow[];
  validRecords: UraianTugasRecord[];
}

export interface ParseUraianTugasImportOptions {
  mode: UraianTugasPeriodeMode;
  year: number;
  tahapan?: RenjaTahapanType;
  p3kpwPeriode?: P3kpwPeriodeType;
  startQuarter?: UraianTugasStartQuarter;
  pegawaiList: MasterPegawai[];
  bidangList: MasterBidang[];
}

function normalizeHeader(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeDigits(text: string): string {
  return String(text || '').replace(/\D+/g, '');
}

function stripAcademicTitles(name: string): string {
  return String(name || '')
    .toLowerCase()
    .replace(/\b(dr|drs|dra|ir|h|hj|prof)\b\.?/g, ' ')
    .replace(/,.*$/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizePersonName(name: string): string {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseNumberFlexible(raw: string | undefined): number | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === '-' || trimmed === '\u2014') return null;

  let cleaned = trimmed.replace(/\s+/g, '').replace(/%$/g, '');
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    cleaned = cleaned.replace(',', '.');
  }

  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseTipeIndikator(raw: string | undefined): RenaksiTipeIndikator {
  const norm = normalizeHeader(raw || '');
  if (
    norm.includes('terakhir') ||
    norm.includes('akhir') ||
    norm.includes('data_terakhir')
  ) {
    return 'data_terakhir';
  }
  if (
    norm.includes('terbanyak') ||
    norm.includes('maks') ||
    norm.includes('max') ||
    norm.includes('angka_terbanyak')
  ) {
    return 'angka_terbanyak';
  }
  return 'akumulatif';
}

function parseJenis(raw: string | undefined): UraianTugasJenis {
  const norm = normalizeHeader(raw || '');
  if (norm.includes('tim') || norm.includes('team') || norm.includes('kelompok')) {
    return 'tim';
  }
  return 'individu';
}

function splitPegawaiTokens(raw: string): string[] {
  if (!raw.trim()) return [];
  return raw
    .split(/[;|\r\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function matchPegawaiToken(
  token: string,
  pegawaiList: MasterPegawai[]
): MasterPegawai | null {
  const digits = normalizeDigits(token);
  if (digits.length >= 8) {
    const byNip = pegawaiList.find(
      (p) => normalizeDigits(p.nip) === digits
    );
    if (byNip) return byNip;
  }

  const normFull = normalizePersonName(token);
  if (!normFull) return null;

  const exactFull = pegawaiList.find(
    (p) => normalizePersonName(p.nama) === normFull
  );
  if (exactFull) return exactFull;

  const strippedToken = stripAcademicTitles(token);
  if (strippedToken.length >= 3) {
    const exactStripped = pegawaiList.find(
      (p) => stripAcademicTitles(p.nama) === strippedToken
    );
    if (exactStripped) return exactStripped;

    const partial = pegawaiList.find((p) => {
      const pStripped = stripAcademicTitles(p.nama);
      return (
        pStripped.includes(strippedToken) || strippedToken.includes(pStripped)
      );
    });
    if (partial) return partial;
  }

  return null;
}

/**
 * Mengurai teks Excel/CSV atau hasil tempel langsung (tab-delimited) menjadi matriks sel 2 dimensi.
 */
export function parseTabularTextToMatrix(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const firstNonEmptyLine =
    text
      .split(/\r?\n/)
      .find((line) => line.trim().length > 0) || '';

  if (firstNonEmptyLine.includes('\t')) {
    return text
      .split(/\r?\n/)
      .map((line) => line.split('\t').map((cell) => cell.trim()))
      .filter((row) => row.some((c) => c !== ''));
  }

  return parseCsvMatrix(text);
}

interface QuarterColumnMatch {
  colIndex: number;
  quarter: 1 | 2 | 3 | 4;
  year: number | null;
  isRealisasi: boolean;
}

function parseQuarterHeader(headerText: string): {
  quarter: 1 | 2 | 3 | 4;
  year: number | null;
  isRealisasi: boolean;
} | null {
  const norm = normalizeHeader(headerText);
  if (!norm) return null;
  if (norm.includes('s.d') || norm.includes('sd ')) return null;

  const stripped = norm
    .replace(/[()[\]:\-]/g, ' ')
    .replace(/\b(?:target|rencana|realisasi|real|kinerja|20\d{2})\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!/^(?:tw|triwulan)\s*(?:iv|iii|ii|i|4|3|2|1)$/.test(stripped)) {
    return null;
  }

  const isRealisasi =
    norm.includes('realisasi') || norm.startsWith('real') || norm.includes(' real');

  let quarter: 1 | 2 | 3 | 4 | null = null;
  if (/(?:tw|triwulan)\s*(?:iv|4)$/.test(stripped)) quarter = 4;
  else if (/(?:tw|triwulan)\s*(?:iii|3)$/.test(stripped)) quarter = 3;
  else if (/(?:tw|triwulan)\s*(?:ii|2)$/.test(stripped)) quarter = 2;
  else if (/(?:tw|triwulan)\s*(?:i|1)$/.test(stripped)) quarter = 1;

  if (!quarter) return null;

  const yearMatch = norm.match(/\b(20\d{2})\b/);
  const year = yearMatch ? Number(yearMatch[1]) : null;

  return { quarter, year, isRealisasi };
}

/**
 * Mengurai matriks Excel/paste menjadi baris pratinjau dan record UraianTugasRecord
 * untuk Uraian Tugas (Penetapan/Perubahan) maupun P3KPW (JAN - SEP / OKT - DES).
 */
export function parseUraianTugasImportText(
  rawText: string,
  options: ParseUraianTugasImportOptions
): UraianTugasImportResult {
  const matrix = parseTabularTextToMatrix(rawText);
  const isP3Mode =
    options.mode === 'p3kpw' || options.mode === 'p3kpw_lintas_tahun';
  const normalizedMode: UraianTugasPeriodeMode = isP3Mode ? 'p3kpw' : 'reguler';
  const targetTahapan: RenjaTahapanType = isP3Mode
    ? 'Penetapan'
    : options.tahapan || 'Penetapan';
  const defaultP3Periode: P3kpwPeriodeType = options.p3kpwPeriode || 'jan_sep';

  if (matrix.length === 0) {
    return {
      detectedMode: normalizedMode,
      detectedStartYear: options.year,
      detectedStartQuarter: 1,
      detectedP3kpwPeriode: defaultP3Periode,
      rows: [],
      validRecords: [],
    };
  }

  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(matrix.length, 6); i++) {
    const joined = matrix[i].map(normalizeHeader).join(' | ');
    if (
      joined.includes('urtug') ||
      joined.includes('uraian tugas') ||
      joined.includes('indikator')
    ) {
      headerRowIdx = i;
      break;
    }
  }

  const headerRow1 = matrix[headerRowIdx] || [];
  const nextRow = matrix[headerRowIdx + 1] || [];
  const headerHasQuarter = headerRow1.some(
    (cell) => parseQuarterHeader(cell) !== null
  );
  const nextRowHasQuarterSubheaders =
    !headerHasQuarter &&
    nextRow.some((cell) => parseQuarterHeader(cell) !== null);

  const maxCols = Math.max(
    headerRow1.length,
    nextRowHasQuarterSubheaders ? nextRow.length : 0
  );

  const combinedHeaders: string[] = [];
  for (let c = 0; c < maxCols; c++) {
    const h1 = (headerRow1[c] || '').trim();
    const h2 = nextRowHasQuarterSubheaders ? (nextRow[c] || '').trim() : '';
    if (h2 && !h1) combinedHeaders.push(h2);
    else if (h2 && normalizeHeader(h1) === 'target') combinedHeaders.push(h2);
    else if (h2 && normalizeHeader(h1) === 'realisasi')
      combinedHeaders.push(`Realisasi ${h2}`);
    else if (h2) combinedHeaders.push(`${h1} ${h2}`);
    else combinedHeaders.push(h1);
  }

  const dataStartIdx = nextRowHasQuarterSubheaders
    ? headerRowIdx + 2
    : headerRowIdx + 1;

  let colUrutan = -1;
  let colJenis = -1;
  let colPegawai = -1;
  let colUraianTugas = -1;
  let colIndikator = -1;
  let colSatuan = -1;
  let colTipeIndikator = -1;
  let colTargetTahunan = -1;
  let colCatatan = -1;

  const targetQuarterCols: QuarterColumnMatch[] = [];
  const realQuarterCols: QuarterColumnMatch[] = [];

  combinedHeaders.forEach((rawH, idx) => {
    const h = normalizeHeader(rawH);
    if (!h) return;

    const qMatch = parseQuarterHeader(rawH);
    if (qMatch) {
      if (qMatch.isRealisasi) {
        realQuarterCols.push({ colIndex: idx, ...qMatch });
      } else {
        targetQuarterCols.push({ colIndex: idx, ...qMatch });
      }
      return;
    }

    if (
      colUrutan === -1 &&
      (h === 'urutan' || h.includes('no urut') || h === 'order')
    ) {
      colUrutan = idx;
    } else if (colJenis === -1 && (h === 'jenis' || h.includes('jenis tugas'))) {
      colJenis = idx;
    } else if (
      colPegawai === -1 &&
      (h.includes('pegawai') ||
        h.includes('pengampu') ||
        h.includes('anggota') ||
        h === 'nip')
    ) {
      colPegawai = idx;
    } else if (
      colUraianTugas === -1 &&
      (h.includes('urtug') || h.includes('uraian tugas') || h === 'tugas')
    ) {
      colUraianTugas = idx;
    } else if (
      colTipeIndikator === -1 &&
      (h.includes('tipe indikator') ||
        h === 'tipe' ||
        h.includes('jenis indikator'))
    ) {
      colTipeIndikator = idx;
    } else if (
      colIndikator === -1 &&
      h.includes('indikator') &&
      !h.includes('tipe')
    ) {
      colIndikator = idx;
    } else if (colSatuan === -1 && h.includes('satuan')) {
      colSatuan = idx;
    } else if (
      colCatatan === -1 &&
      (h.includes('catatan') || h.includes('keterangan'))
    ) {
      colCatatan = idx;
    } else if (
      colTargetTahunan === -1 &&
      (h.includes('target tahunan') ||
        h === 'target' ||
        h === 'tahunan' ||
        h.includes('total target') ||
        h.includes('jan - sep') ||
        h.includes('okt - des'))
    ) {
      colTargetTahunan = idx;
    }
  });

  // Auto-detect P3KPW periode when quarter columns clearly match OKT - DES (only TW IV) or JAN - SEP (TW I-III)
  let detectedP3Periode: P3kpwPeriodeType = defaultP3Periode;
  if (isP3Mode && targetQuarterCols.length > 0) {
    const qs = new Set(targetQuarterCols.map((c) => c.quarter));
    if (qs.size === 1 && qs.has(4)) {
      detectedP3Periode = 'okt_des';
    } else if ((qs.has(1) || qs.has(2) || qs.has(3)) && !qs.has(4)) {
      detectedP3Periode = 'jan_sep';
    }
  }

  const orderedTargetCols: (number | null)[] = [null, null, null, null];
  const orderedRealCols: (number | null)[] = [null, null, null, null];

  ([1, 2, 3, 4] as const).forEach((q, idx) => {
    const tCol = targetQuarterCols.find((c) => c.quarter === q);
    if (tCol) orderedTargetCols[idx] = tCol.colIndex;
    const rCol = realQuarterCols.find((c) => c.quarter === q);
    if (rCol) orderedRealCols[idx] = rCol.colIndex;
  });

  const rows: ParsedUraianTugasImportRow[] = [];
  const validRecords: UraianTugasRecord[] = [];
  const nowIso = new Date().toISOString();

  for (let r = dataStartIdx; r < matrix.length; r++) {
    const line = matrix[r];
    if (!line || line.every((cell) => !cell || !cell.trim())) continue;

    const getCell = (colIdx: number): string =>
      colIdx >= 0 && colIdx < line.length ? (line[colIdx] || '').trim() : '';

    const uraianTugas = getCell(colUraianTugas);
    const indikator = getCell(colIndikator);
    const pegawaiRaw = getCell(colPegawai);

    if (!uraianTugas && !indikator && !pegawaiRaw) {
      continue;
    }

    const errors: string[] = [];
    const warnings: string[] = [];

    if (!uraianTugas) errors.push('Kolom Uraian Tugas / Urtug kosong.');
    if (!indikator) errors.push('Kolom Indikator kosong.');

    const tokens = splitPegawaiTokens(pegawaiRaw);
    const firstToken = tokens[0] || '';
    const pengampuNips: string[] = [];
    const matchedPegawaiNames: string[] = [];
    const unmatchedPegawaiTokens: string[] = [];
    let derivedBidangId = '';

    if (firstToken) {
      const matched = matchPegawaiToken(firstToken, options.pegawaiList);
      if (matched) {
        pengampuNips.push(matched.nip);
        matchedPegawaiNames.push(matched.nama);
        if (matched.bidangId) {
          derivedBidangId = matched.bidangId;
        }
      } else {
        unmatchedPegawaiTokens.push(firstToken);
        pengampuNips.push(firstToken);
        matchedPegawaiNames.push(firstToken);
      }
    }

    if (pengampuNips.length === 0) {
      errors.push('Kolom Pegawai / Pengampu kosong.');
    }
    if (unmatchedPegawaiTokens.length > 0) {
      warnings.push(
        `Pegawai belum terdaftar di Master Pegawai: ${unmatchedPegawaiTokens.join(', ')}.`
      );
    }

    const urutanParsed =
      colUrutan >= 0 ? parseNumberFlexible(getCell(colUrutan)) : null;
    const urutan =
      urutanParsed !== null && urutanParsed >= 1
        ? Math.round(urutanParsed)
        : undefined;

    const jenis = parseJenis(getCell(colJenis));
    const bidangId = derivedBidangId || options.bidangList[0]?.id || '';
    const satuan = getCell(colSatuan) || 'Dokumen';
    const tipeIndikator = parseTipeIndikator(getCell(colTipeIndikator));
    const catatan = getCell(colCatatan) || undefined;

    const parsedTargets: (number | null)[] = orderedTargetCols.map((cIdx) =>
      cIdx !== null ? parseNumberFlexible(getCell(cIdx)) : null
    );
    const hasAnyQuarterTarget = parsedTargets.some((v) => v !== null);
    const parsedAnnualTarget =
      colTargetTahunan >= 0
        ? parseNumberFlexible(getCell(colTargetTahunan))
        : null;

    let targetTw: [number, number, number, number];
    let targetTahunan: number;

    if (isP3Mode && detectedP3Periode === 'okt_des') {
      const t4 = parsedTargets[3] ?? parsedAnnualTarget ?? 0;
      targetTw = [0, 0, 0, t4];
      targetTahunan = t4;
      if (parsedTargets[3] === null && parsedAnnualTarget === null) {
        warnings.push('Target TW IV belum terisi (diatur 0).');
      }
    } else if (isP3Mode && detectedP3Periode === 'jan_sep') {
      if (
        parsedTargets[0] !== null ||
        parsedTargets[1] !== null ||
        parsedTargets[2] !== null
      ) {
        targetTw = [
          parsedTargets[0] ?? 0,
          parsedTargets[1] ?? 0,
          parsedTargets[2] ?? 0,
          0,
        ];
        targetTahunan = getTargetTotalFromQuarters(
          tipeIndikator,
          targetTw,
          'jan_sep'
        );
      } else if (parsedAnnualTarget !== null) {
        if (tipeIndikator === 'akumulatif') {
          const base = Math.floor((parsedAnnualTarget / 3) * 100) / 100;
          const rem = Math.round((parsedAnnualTarget - base * 2) * 100) / 100;
          targetTw = [base, base, rem, 0];
        } else {
          targetTw = [
            parsedAnnualTarget,
            parsedAnnualTarget,
            parsedAnnualTarget,
            0,
          ];
        }
        targetTahunan = parsedAnnualTarget;
      } else {
        targetTw = [0, 0, 0, 0];
        targetTahunan = 0;
        warnings.push('Target TW I-III belum terisi (diatur 0).');
      }
    } else if (hasAnyQuarterTarget) {
      targetTw = [
        parsedTargets[0] ?? 0,
        parsedTargets[1] ?? 0,
        parsedTargets[2] ?? 0,
        parsedTargets[3] ?? 0,
      ];
      targetTahunan =
        parsedAnnualTarget === null
          ? getTargetTotalFromQuarters(tipeIndikator, targetTw)
          : parsedAnnualTarget;
    } else if (parsedAnnualTarget !== null) {
      const dist = autoDistributeTargetToTriwulan(
        tipeIndikator,
        parsedAnnualTarget
      );
      targetTw = [dist.tw1, dist.tw2, dist.tw3, dist.tw4];
      targetTahunan = parsedAnnualTarget;
    } else {
      targetTw = [0, 0, 0, 0];
      targetTahunan = 0;
      warnings.push('Target TW I-IV belum terisi (diatur 0).');
    }

    const realisasiBersamaTw: QuarterlyNullableTuple = [
      orderedRealCols[0] !== null
        ? parseNumberFlexible(getCell(orderedRealCols[0]))
        : null,
      orderedRealCols[1] !== null
        ? parseNumberFlexible(getCell(orderedRealCols[1]))
        : null,
      orderedRealCols[2] !== null
        ? parseNumberFlexible(getCell(orderedRealCols[2]))
        : null,
      orderedRealCols[3] !== null
        ? parseNumberFlexible(getCell(orderedRealCols[3]))
        : null,
    ];

    if (errors.length > 0) {
      rows.push({
        rowNumber: r + 1,
        record: null,
        matchedPegawaiNames,
        unmatchedPegawaiTokens,
        errors,
        warnings,
      });
      continue;
    }

    const record: UraianTugasRecord = {
      id: `ut-imp-${options.year}-${Date.now()}-${r}-${Math.random()
        .toString(36)
        .slice(2, 5)}`,
      year: options.year,
      tahapan: targetTahapan,
      periodeMode: normalizedMode,
      p3kpwPeriode: isP3Mode ? detectedP3Periode : undefined,
      urutan,
      jenis,
      bidangId,
      pengampuNips,
      uraianTugas,
      indikator,
      satuan,
      tipeIndikator,
      targetTahunan,
      targetTw,
      realisasiMode: 'sama_semua',
      realisasiBersamaTw,
      isActive: true,
      catatan,
      updatedAt: nowIso,
    };

    validRecords.push(record);
    rows.push({
      rowNumber: r + 1,
      record,
      matchedPegawaiNames,
      unmatchedPegawaiTokens,
      errors: [],
      warnings,
    });
  }

  return {
    detectedMode: normalizedMode,
    detectedStartYear: options.year,
    detectedStartQuarter: 1,
    detectedP3kpwPeriode: detectedP3Periode,
    rows,
    validRecords,
  };
}

export async function parseUraianTugasImportFile(
  file: File,
  options: ParseUraianTugasImportOptions
): Promise<UraianTugasImportResult> {
  const lower = file.name.toLowerCase();
  const rawText = lower.endsWith('.xlsx')
    ? await extractCsvFromXlsxFile(file)
    : await file.text();
  return parseUraianTugasImportText(rawText, options);
}

/**
 * Menghasilkan spesifikasi sheet Excel (.xlsx) untuk diunduh sebagai template impor.
 */
export function buildUraianTugasTemplateSheet(
  mode: UraianTugasPeriodeMode,
  year: number,
  p3kpwPeriode: P3kpwPeriodeType = 'jan_sep',
  pegawaiList: MasterPegawai[] = []
): XlsxSheetSpec {
  const firstPeg =
    pegawaiList.find((p) => p.status !== 'Pensiun' && p.status !== 'Tidak Aktif') ||
    null;
  const p3Peg =
    pegawaiList.find(
      (p) =>
        p.status !== 'Pensiun' &&
        p.status !== 'Tidak Aktif' &&
        p.statusKepegawaian === 'P3KPW'
    ) || firstPeg;

  const isP3 = mode === 'p3kpw' || mode === 'p3kpw_lintas_tahun';

  if (isP3) {
    const samplePegName = p3Peg?.nama || 'Fathul Hadi, S.Kom.';
    if (p3kpwPeriode === 'okt_des') {
      return {
        name: `P3KPW OKT-DES ${year}`,
        headers: [
          'Urutan',
          'Jenis',
          'Pegawai',
          'Uraian Tugas',
          'Indikator',
          'Satuan',
          'Tipe Indikator',
          'Target TW IV',
          'Realisasi TW IV',
          'Catatan',
        ],
        rows: [
          [
            1,
            'Individu',
            samplePegName,
            'Terlaksananya pengelolaan layanan kepegawaian triwulan IV',
            'Jumlah dokumen layanan kepegawaian yang diselesaikan',
            'Dokumen',
            'Akumulatif',
            15,
            '',
            '',
          ],
          [
            2,
            'Tim Kerja',
            samplePegName,
            'Pendampingan pelaporan kinerja akhir tahun',
            'Jumlah laporan kinerja tersusun',
            'Laporan',
            'Akumulatif',
            1,
            '',
            '',
          ],
        ],
        colWidths: [10, 14, 28, 42, 42, 14, 18, 15, 16, 24],
      };
    }

    return {
      name: `P3KPW JAN-SEP ${year}`,
      headers: [
        'Urutan',
        'Jenis',
        'Pegawai',
        'Uraian Tugas',
        'Indikator',
        'Satuan',
        'Tipe Indikator',
        'Target TW I',
        'Target TW II',
        'Target TW III',
        'Realisasi TW I',
        'Realisasi TW II',
        'Realisasi TW III',
        'Catatan',
      ],
      rows: [
        [
          1,
          'Individu',
          samplePegName,
          'Terlaksananya pengembangan aplikasi kepegawaian',
          'Jumlah aplikasi kepegawaian yang dikembangkan',
          'Aplikasi',
          'Data Terakhir',
          1,
          1,
          1,
          '',
          '',
          '',
          '',
        ],
        [
          2,
          'Tim Kerja',
          samplePegName,
          'Terlaksananya pelayanan akomodasi pimpinan dan operasional kantor',
          'Jumlah laporan kegiatan pelayanan akomodasi',
          'Laporan',
          'Akumulatif',
          64,
          63,
          64,
          '',
          '',
          '',
          '',
        ],
      ],
      colWidths: [10, 14, 28, 42, 42, 14, 18, 14, 14, 14, 15, 15, 15, 22],
    };
  }

  const sampleAsnName = firstPeg?.nama || 'Nama Pegawai ASN';
  return {
    name: `Uraian Tugas ${year}`,
    headers: [
      'Urutan',
      'Jenis',
      'Pegawai',
      'Uraian Tugas',
      'Indikator',
      'Satuan',
      'Tipe Indikator',
      'Target TW I',
      'Target TW II',
      'Target TW III',
      'Target TW IV',
      'Realisasi TW I',
      'Realisasi TW II',
      'Realisasi TW III',
      'Realisasi TW IV',
      'Catatan',
    ],
    rows: [
      [
        1,
        'Individu',
        sampleAsnName,
        'Penyusunan telaahan staf kepegawaian',
        'Jumlah dokumen telaahan staf',
        'Dokumen',
        'Akumulatif',
        3,
        3,
        3,
        3,
        '',
        '',
        '',
        '',
        '',
      ],
      [
        2,
        'Tim Kerja',
        sampleAsnName,
        'Pendampingan evaluasi Zona Integritas SKPD',
        'Persentase kelengkapan LKE ZI',
        '%',
        'Data Terakhir',
        50,
        75,
        90,
        100,
        '',
        '',
        '',
        '',
        '',
      ],
    ],
    colWidths: [10, 14, 28, 42, 42, 14, 18, 14, 14, 14, 14, 15, 15, 15, 15, 22],
  };
}

export function getUraianTugasPeriodeShortLabel(p: P3kpwPeriodeType): string {
  return getP3kpwPeriodeLabel(p);
}
