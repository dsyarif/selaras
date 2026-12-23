/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  MasterBidang,
  MasterPegawai,
  MasterWaliKota,
  TingkatJabatanPk,
} from '../types/master';
import {
  AngkasDatabaseState,
  LkjDatabaseState,
  LkjNarrativeRecord,
  LkjPeriodeType,
  P3kpwPeriodeType,
  RealisasiDatabaseState,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
  SignatureAlignType,
  UraianTugasDatabaseState,
} from '../types/renstra';
import { makeAngkasKey } from './angkasData';
import { nipListIncludes, normalizeNipKey } from './authSession';
import { saveToDiskDatabase } from './diskStorage';
import {
  buildDokumenPkModel,
  DokumenPkModel,
  formatTanggalIndonesia,
  PkPartyInfo,
  resolvePihakKedua,
} from './dokumenPkData';
import {
  DEFAULT_WALI_KOTA,
  inferTingkatJabatanPk,
} from './masterData';
import {
  ComputedRealisasiCollection,
  ComputedRealisasiRow,
  roundClean,
} from './realisasiData';
import { makeRenjaRecordKey } from './renjaData';
import {
  computeUraianTugasMetrics,
  getP3kpwPeriodeType,
  isP3kpwRecord,
  matchesUraianTugasTahapan,
  matchesUraianTugasYear,
  normalizeUraianTugasState,
  sortUraianTugasByUrutan,
} from './uraianTugasData';

export const LKJ_STORAGE_KEY = 'sim_lkj_narratives_v1';

export const LKJ_PERIODE_ORDER: LkjPeriodeType[] = [
  'tw1',
  'tw2',
  'tw3',
  'tw4',
  'tahunan',
];

export const LKJ_PERIODE_META: Record<
  LkjPeriodeType,
  {
    label: string;
    upperTitle: string;
    shortCol: string;
    quarterIndex: 0 | 1 | 2 | 3;
    monthEnd: number;
    defaultTanggalSuffix: string;
  }
> = {
  tw1: {
    label: 'Triwulan I',
    upperTitle: 'TRIWULAN I',
    shortCol: 's.d. Triwulan I',
    quarterIndex: 0,
    monthEnd: 3,
    defaultTanggalSuffix: '04-01',
  },
  tw2: {
    label: 'Triwulan II',
    upperTitle: 'TRIWULAN II',
    shortCol: 's.d. Triwulan II',
    quarterIndex: 1,
    monthEnd: 6,
    defaultTanggalSuffix: '07-01',
  },
  tw3: {
    label: 'Triwulan III',
    upperTitle: 'TRIWULAN III',
    shortCol: 's.d. Triwulan III',
    quarterIndex: 2,
    monthEnd: 9,
    defaultTanggalSuffix: '10-01',
  },
  tw4: {
    label: 'Triwulan IV',
    upperTitle: 'TRIWULAN IV',
    shortCol: 's.d. Triwulan IV',
    quarterIndex: 3,
    monthEnd: 12,
    defaultTanggalSuffix: '12-31',
  },
  tahunan: {
    label: 'Tahunan',
    upperTitle: 'TAHUNAN',
    shortCol: 'Tahunan',
    quarterIndex: 3,
    monthEnd: 12,
    defaultTanggalSuffix: '12-31',
  },
};

export const SKALA_ORDINAL_ROWS = [
  { skala: '90.1 s.d. lebih', predikat: 'Sangat Tinggi / Sangat Berhasil' },
  { skala: '75.1 s.d. 90', predikat: 'Tinggi / Berhasil' },
  { skala: '65.1 s.d. 75', predikat: 'Sedang / Cukup Berhasil' },
  { skala: '50.1 s.d. 65', predikat: 'Rendah / Tidak Berhasil' },
  { skala: '0 s.d. 50', predikat: 'Sangat Rendah / Sangat Tidak Berhasil' },
];

export function getSkalaOrdinalKategori(cap: number | null): {
  kategori: string;
  predikat: string;
} {
  if (cap === null || Number.isNaN(cap)) {
    return { kategori: 'Belum Terukur', predikat: 'Belum Ada Realisasi' };
  }
  if (cap > 90) {
    return { kategori: 'Sangat Tinggi', predikat: 'Sangat Berhasil' };
  }
  if (cap > 75) {
    return { kategori: 'Tinggi', predikat: 'Berhasil' };
  }
  if (cap > 65) {
    return { kategori: 'Sedang', predikat: 'Cukup Berhasil' };
  }
  if (cap > 50) {
    return { kategori: 'Rendah', predikat: 'Tidak Berhasil' };
  }
  return { kategori: 'Sangat Rendah', predikat: 'Sangat Tidak Berhasil' };
}

export function makeLkjRecordKey(
  year: number,
  periode: LkjPeriodeType,
  pegawaiNip: string
): string {
  return `${year}__${periode}__${normalizeNipKey(pegawaiNip)}`;
}

export type TupoksiBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'numbered'; num: string; text: string };

export function parseTupoksiBlocks(rawText: string): TupoksiBlock[] {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return [{ kind: 'paragraph', text: 'Tidak ada' }];
  }

  return lines.map((line) => {
    const match = line.match(/^(\d+)[.)]\s+(.*)$/);
    if (match) {
      return {
        kind: 'numbered' as const,
        num: `${match[1]}.`,
        text: match[2].trim(),
      };
    }
    return {
      kind: 'paragraph' as const,
      text: line,
    };
  });
}

export function isEmptyDefaultNarrativeList(items: string[]): boolean {
  return (
    items.length === 0 ||
    (items.length === 1 && items[0].trim().toLowerCase() === 'tidak ada')
  );
}

export function hasLkjNarrativeContent(rec?: LkjNarrativeRecord): boolean {
  if (!rec) return false;
  return Boolean(
    rec.tugasPokokFungsi?.trim() ||
      rec.faktorPendukung?.trim() ||
      rec.faktorPenghambat?.trim() ||
      rec.upayaTindakLanjut?.trim() ||
      rec.alasanEfisiensi?.trim() ||
      rec.rekomendasi?.trim()
  );
}

export function resolveEffectiveLkjNarrative(
  records: Record<string, LkjNarrativeRecord>,
  year: number,
  periode: LkjPeriodeType,
  pegawaiNip: string
): {
  record?: LkjNarrativeRecord;
  ownRecord?: LkjNarrativeRecord;
  inheritedFromPeriode?: LkjPeriodeType;
  previousAvailablePeriode?: LkjPeriodeType;
} {
  const targetKey = makeLkjRecordKey(year, periode, pegawaiNip);
  const ownRecord = records[targetKey];

  const currentIdx = LKJ_PERIODE_ORDER.indexOf(periode);
  let previousAvailablePeriode: LkjPeriodeType | undefined;
  let prevCandidate: LkjNarrativeRecord | undefined;

  for (let i = currentIdx - 1; i >= 0; i--) {
    const candPeriode = LKJ_PERIODE_ORDER[i];
    const cand = records[makeLkjRecordKey(year, candPeriode, pegawaiNip)];
    if (hasLkjNarrativeContent(cand)) {
      previousAvailablePeriode = candPeriode;
      prevCandidate = cand;
      break;
    }
  }

  if (ownRecord) {
    return {
      record: ownRecord,
      ownRecord,
      inheritedFromPeriode: undefined,
      previousAvailablePeriode,
    };
  }

  if (prevCandidate && previousAvailablePeriode) {
    return {
      record: {
        ...prevCandidate,
        key: targetKey,
        periode,
        tanggalIso: undefined,
      },
      ownRecord: undefined,
      inheritedFromPeriode: previousAvailablePeriode,
      previousAvailablePeriode,
    };
  }

  return {
    record: undefined,
    ownRecord: undefined,
    inheritedFromPeriode: undefined,
    previousAvailablePeriode: undefined,
  };
}

export function createEmptyLkjState(): LkjDatabaseState {
  return {
    version: 1,
    lastUpdated: new Date().toISOString(),
    records: {},
  };
}

export function loadLkjFromStorage(): LkjDatabaseState {
  if (typeof window === 'undefined') return createEmptyLkjState();
  try {
    const raw = localStorage.getItem(LKJ_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LkjDatabaseState;
      if (parsed && parsed.records && typeof parsed.records === 'object') {
        return parsed;
      }
    }
  } catch {
    // Abaikan jika gagal membaca localStorage
  }
  return createEmptyLkjState();
}

export function saveLkjToStorage(state: LkjDatabaseState): void {
  const payload: LkjDatabaseState = {
    ...state,
    version: 1,
    lastUpdated: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(LKJ_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Abaikan jika storage penuh
    }
  }
  void saveToDiskDatabase({ lkjState: payload });
}

export interface StrukturJabatanNode {
  id: string;
  jabatan: string;
  nama: string;
  nip?: string;
  isFocus?: boolean;
  isSummary?: boolean;
}

export interface StrukturJabatanChartModel {
  chain: StrukturJabatanNode[]; // Dari atas (Wali Kota / Kepala OPD) sampai Pegawai aktif (terakhir)
  subordinates: StrukturJabatanNode[]; // Bawahan langsung di bawah Pegawai aktif
}

export function buildStrukturJabatanTree(
  pegawai: MasterPegawai,
  pegawaiList: MasterPegawai[],
  bidangList: MasterBidang[],
  waliKota: MasterWaliKota,
  tingkatOverride?: TingkatJabatanPk,
  atasanOverrideNip?: string
): StrukturJabatanChartModel {
  const chain: StrukturJabatanNode[] = [];
  const visitedNips = new Set<string>();

  const focusNode: StrukturJabatanNode = {
    id: pegawai.id,
    jabatan: pegawai.jabatan,
    nama: pegawai.nama,
    nip: pegawai.nip,
    isFocus: true,
  };
  chain.unshift(focusNode);
  visitedNips.add(normalizeNipKey(pegawai.nip));

  let cursorPeg: MasterPegawai | null = pegawai;
  let cursorTingkat: TingkatJabatanPk =
    tingkatOverride || inferTingkatJabatanPk(pegawai);
  let cursorOverride: string | undefined = atasanOverrideNip;

  for (let depth = 0; depth < 4 && cursorPeg; depth++) {
    const superior = resolvePihakKedua(
      cursorPeg,
      cursorTingkat,
      pegawaiList,
      bidangList,
      waliKota,
      cursorOverride
    );
    cursorOverride = undefined;

    if (superior.isWaliKota) {
      // Sesuai ketentuan: Wali Kota tidak diikutkan pada gambar struktur organisasi jabatan LKj
      break;
    }

    const supNorm = normalizeNipKey(superior.nip);
    if (!supNorm || visitedNips.has(supNorm)) break;
    visitedNips.add(supNorm);

    chain.unshift({
      id: `sup-${supNorm}`,
      jabatan: superior.jabatan,
      nama: superior.nama,
      nip: superior.nip,
    });

    const supPeg = pegawaiList.find(
      (p) => normalizeNipKey(p.nip) === supNorm
    );
    if (!supPeg) break;
    cursorPeg = supPeg;
    cursorTingkat = inferTingkatJabatanPk(supPeg);
  }

  // Cari bawahan langsung (explicit atasanNip atau heuristik hierarki struktural)
  const myNorm = normalizeNipKey(pegawai.nip);
  const myTingkat = tingkatOverride || inferTingkatJabatanPk(pegawai);
  const activeOthers = pegawaiList.filter(
    (p) =>
      p.id !== pegawai.id &&
      p.status !== 'Pensiun' &&
      p.status !== 'Tidak Aktif'
  );

  let directSubs = activeOthers.filter(
    (p) => normalizeNipKey(p.atasanNip) === myNorm
  );

  if (directSubs.length === 0 && myTingkat !== 'fungsional_pelaksana') {
    if (myTingkat === 'kepala_opd') {
      directSubs = activeOthers.filter(
        (p) => inferTingkatJabatanPk(p) === 'eselon_iii'
      );
    } else if (myTingkat === 'eselon_iii') {
      directSubs = activeOthers.filter(
        (p) =>
          p.bidangId === pegawai.bidangId &&
          inferTingkatJabatanPk(p) === 'eselon_iv'
      );
      if (directSubs.length === 0) {
        directSubs = activeOthers.filter(
          (p) =>
            p.bidangId === pegawai.bidangId &&
            inferTingkatJabatanPk(p) === 'fungsional_pelaksana'
        );
      }
    } else if (myTingkat === 'eselon_iv') {
      directSubs = activeOthers.filter(
        (p) =>
          p.bidangId === pegawai.bidangId &&
          inferTingkatJabatanPk(p) === 'fungsional_pelaksana'
      );
    }
  }

  const MAX_VISIBLE_SUBS = 5;
  const subordinates: StrukturJabatanNode[] = [];
  if (directSubs.length <= MAX_VISIBLE_SUBS) {
    directSubs.forEach((s) =>
      subordinates.push({
        id: s.id,
        jabatan: s.jabatan,
        nama: s.nama,
        nip: s.nip,
      })
    );
  } else {
    directSubs.slice(0, MAX_VISIBLE_SUBS - 1).forEach((s) =>
      subordinates.push({
        id: s.id,
        jabatan: s.jabatan,
        nama: s.nama,
        nip: s.nip,
      })
    );
    subordinates.push({
      id: 'sub-more',
      jabatan: `+${directSubs.length - (MAX_VISIBLE_SUBS - 1)} Jabatan Lainnya`,
      nama: 'Di bawah koordinasi langsung',
      isSummary: true,
    });
  }

  return { chain, subordinates };
}

function escapeSvgText(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapTextLines(
  text: string,
  maxChars: number,
  maxLines: number
): string[] {
  const words = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current) lines.push(current);
  if (lines.length > maxLines) {
    lines.length = maxLines;
  }
  const lastIdx = lines.length - 1;
  if (lines[lastIdx] && lines[lastIdx].length > maxChars) {
    lines[lastIdx] = `${lines[lastIdx].slice(0, maxChars - 3)}...`;
  }
  return lines;
}

/**
 * Menghasilkan SVG Bagan Pohon Struktur Organisasi Jabatan yang bersih dan siap cetak /
 * di-rasterize ke PNG untuk disematkan ke Microsoft Word (.docx).
 */
export function renderStrukturJabatanSvg(
  model: StrukturJabatanChartModel
): { svg: string; width: number; height: number } {
  const width = 760;
  const centerX = width / 2;
  const chainBoxW = 340;
  const chainBoxH = 58;
  const chainGapY = 26;
  const topMargin = 20;

  const hasSubs = model.subordinates.length > 0;
  const subCount = model.subordinates.length;
  const subBoxH = 62;
  const subGapX = 12;
  const subAvailW = width - 40;
  const subBoxW =
    subCount > 0
      ? Math.min(185, Math.floor((subAvailW - subGapX * (subCount - 1)) / subCount))
      : 160;

  const chainBottomY =
    topMargin +
    model.chain.length * chainBoxH +
    Math.max(0, model.chain.length - 1) * chainGapY;
  const height = hasSubs ? chainBottomY + 46 + subBoxH + 22 : chainBottomY + 24;

  const elements: string[] = [];
  elements.push(
    `<rect x="0" y="0" width="${width}" height="${height}" rx="8" fill="#ffffff" stroke="#e5e7eb" stroke-width="1"/>`
  );

  // Gambar rantai atasan -> pegawai fokus secara vertikal
  model.chain.forEach((node, idx) => {
    const x = centerX - chainBoxW / 2;
    const y = topMargin + idx * (chainBoxH + chainGapY);

    if (idx > 0) {
      const prevBottom = y - chainGapY;
      elements.push(
        `<line x1="${centerX}" y1="${prevBottom}" x2="${centerX}" y2="${y}" stroke="#52525b" stroke-width="1.6"/>`
      );
    }

    const fill = node.isFocus ? '#fef3c7' : '#f8fafc';
    const stroke = node.isFocus ? '#b45309' : '#3f3f46';
    const strokeW = node.isFocus ? '2.2' : '1.2';

    elements.push(
      `<rect x="${x}" y="${y}" width="${chainBoxW}" height="${chainBoxH}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}"/>`
    );

    const jabLines = wrapTextLines(node.jabatan, 44, 2);
    const jabStartY = jabLines.length === 1 ? y + 23 : y + 17;
    jabLines.forEach((line, lIdx) => {
      elements.push(
        `<text x="${centerX}" y="${
          jabStartY + lIdx * 13
        }" text-anchor="middle" font-family="Cambria, Georgia, serif" font-size="11" font-weight="700" fill="#18181b">${escapeSvgText(
          line
        )}</text>`
      );
    });

    const namaLine = wrapTextLines(node.nama, 48, 1)[0];
    elements.push(
      `<text x="${centerX}" y="${
        y + chainBoxH - 11
      }" text-anchor="middle" font-family="Cambria, Georgia, serif" font-size="10" fill="#3f3f46">${escapeSvgText(
        namaLine
      )}</text>`
    );
  });

  // Gambar cabang bawahan langsung
  if (hasSubs) {
    const junctionY = chainBottomY + 22;
    const subY = chainBottomY + 44;
    const totalSubRowW = subCount * subBoxW + (subCount - 1) * subGapX;
    const startX = (width - totalSubRowW) / 2;

    // Garis vertikal dari fokus ke bar horizontal
    elements.push(
      `<line x1="${centerX}" y1="${chainBottomY}" x2="${centerX}" y2="${junctionY}" stroke="#52525b" stroke-width="1.6"/>`
    );

    const firstCenterX = startX + subBoxW / 2;
    const lastCenterX =
      startX + (subCount - 1) * (subBoxW + subGapX) + subBoxW / 2;

    if (subCount > 1) {
      elements.push(
        `<line x1="${firstCenterX}" y1="${junctionY}" x2="${lastCenterX}" y2="${junctionY}" stroke="#52525b" stroke-width="1.6"/>`
      );
    }

    model.subordinates.forEach((sub, idx) => {
      const bx = startX + idx * (subBoxW + subGapX);
      const bcx = bx + subBoxW / 2;
      elements.push(
        `<line x1="${bcx}" y1="${junctionY}" x2="${bcx}" y2="${subY}" stroke="#52525b" stroke-width="1.5"/>`
      );

      const fill = sub.isSummary ? '#f4f4f5' : '#ffffff';
      const dash = sub.isSummary ? ' stroke-dasharray="4 3"' : '';
      elements.push(
        `<rect x="${bx}" y="${subY}" width="${subBoxW}" height="${subBoxH}" rx="6" fill="${fill}" stroke="#52525b" stroke-width="1.1"${dash}/>`
      );

      const maxC = Math.max(16, Math.floor(subBoxW / 6.5));
      const jabLines = wrapTextLines(sub.jabatan, maxC, 2);
      const jabY = jabLines.length === 1 ? subY + 24 : subY + 18;
      jabLines.forEach((line, lIdx) => {
        elements.push(
          `<text x="${bcx}" y="${
            jabY + lIdx * 12
          }" text-anchor="middle" font-family="Cambria, Georgia, serif" font-size="10" font-weight="700" fill="#18181b">${escapeSvgText(
            line
          )}</text>`
        );
      });

      const nameLine = wrapTextLines(sub.nama, maxC + 2, 1)[0];
      elements.push(
        `<text x="${bcx}" y="${
          subY + subBoxH - 11
        }" text-anchor="middle" font-family="Cambria, Georgia, serif" font-size="9" fill="#52525b">${escapeSvgText(
          nameLine
        )}</text>`
      );
    });
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${elements.join(
    ''
  )}</svg>`;
  return { svg, width, height };
}

export function renderCoverLinesSvg(): {
  svg: string;
  width: number;
  height: number;
} {
  const width = 80;
  const height = 380;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <line x1="24" y1="30" x2="24" y2="350" stroke="#000000" stroke-width="3.2" stroke-linecap="butt"/>
    <line x1="40" y1="8" x2="40" y2="372" stroke="#000000" stroke-width="3.2" stroke-linecap="butt"/>
    <line x1="56" y1="30" x2="56" y2="350" stroke="#000000" stroke-width="3.2" stroke-linecap="butt"/>
  </svg>`;
  return { svg, width, height };
}

export interface LkjMeasurementRow {
  no: number;
  sasaran: string;
  groupSize: number; // >= 1 on first row of merged Sasaran/Outcome group; 0 on continuation rows
  indikator: string;
  satuan: string;
  targetTahunanDisplay: string;
  targetPeriodeDisplay: string;
  realisasiPeriodeDisplay: string;
  capaianPercent: number | null;
  isZeroTargetWithRealisasi?: boolean;
}

export interface LkjMeasurementSection {
  sectionLabel: string;
  rows: LkjMeasurementRow[];
}

export interface LkjBudgetMeasurementRow {
  no: number;
  nama: string;
  paguTahunan: number;
  targetSdPeriode: number;
  realisasiSdPeriode: number;
  capaianPercent: number | null;
  isZeroTargetWithRealisasi?: boolean;
}

export interface DokumenLkjModel {
  year: number;
  periode: LkjPeriodeType;
  periodeLabel: string;
  periodeUpperTitle: string;
  periodeShortCol: string;
  tahapan: RenjaTahapanType;
  pkPhrase: string; // 'Perjanjian Kinerja' (Penetapan) atau 'Perjanjian Kinerja Perubahan' (Perubahan)
  sasaranColumnHeader: string; // Disesuaikan dengan pokin yang diampu pegawai
  unitKerja: string;
  kota: string;
  coverBottomLines: [string, string, string]; // [Nama OPD tanpa Kota, KOTA ..., TAHUN ...]
  tanggalFormatted: string;
  tingkatJabatanPk: TingkatJabatanPk;
  isStruktural: boolean;
  pihakPertama: PkPartyInfo & { pangkatGolongan?: string };
  pihakKedua: PkPartyInfo;
  pkModel: DokumenPkModel;
  strukturChart: StrukturJabatanChartModel;
  strukturSvg: string;
  strukturSvgWidth: number;
  strukturSvgHeight: number;
  measurementSections: LkjMeasurementSection[];
  rataRataCapaianKinerja: number | null;
  hasZeroTargetWithRealisasi: boolean;
  kinerjaBelumDapatDihitung: boolean;
  kinerjaBelumDapatDihitungNote: string | null;
  kategoriKinerja: string;
  predikatKinerja: string;
  budgetColumnHeader: string;
  budgetRows: LkjBudgetMeasurementRow[];
  totalPaguTahunan: number;
  totalTargetAnggaranPeriode: number;
  totalRealisasiAnggaranPeriode: number;
  rataRataCapaianAnggaran: number | null;
  efisiensiPercent: number | null;
  // Narasi Editable
  tugasPokokFungsi: string;
  faktorPendukung: string[];
  faktorPenghambat: string[];
  upayaTindakLanjut: string[];
  alasanEfisiensi: string[];
  rekomendasi: string[];
  ttdAlign: SignatureAlignType;
  includeAnchor: boolean;
  anchorPihakPertama: string;
  anchorPihakKedua: string;
}

export interface BuildDokumenLkjParams {
  pegawai: MasterPegawai;
  pegawaiList: MasterPegawai[];
  bidangList: MasterBidang[];
  waliKota?: MasterWaliKota;
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  angkasState: AngkasDatabaseState;
  realisasiState: RealisasiDatabaseState;
  computedRealisasi: ComputedRealisasiCollection;
  uraianTugasState: UraianTugasDatabaseState;
  narrative?: LkjNarrativeRecord;
  selectedYear: number;
  periode: LkjPeriodeType;
  tahapan: RenjaTahapanType;
  p3kpwPeriode?: P3kpwPeriodeType;
  tanggalIso?: string;
  atasanOverrideNip?: string;
  tingkatOverride?: TingkatJabatanPk;
  includeUraianTugas?: boolean;
  ttdAlign?: SignatureAlignType;
  includeAnchor?: boolean;
  anchorPihakPertama?: string;
  anchorPihakKedua?: string;
}

function formatValWithSatuan(val: number | null, satuan: string): string {
  if (val === null || Number.isNaN(val)) return '-';
  const numStr = Number.isInteger(val)
    ? String(val)
    : String(Math.round((val + Number.EPSILON) * 100) / 100);
  const cleanSat = (satuan || '').trim();
  if (!cleanSat) return numStr;
  if (cleanSat === '%') return `${numStr}%`;
  return `${numStr} ${cleanSat}`;
}

function splitLinesToBullets(raw: string | undefined, fallback: string[]): string[] {
  const lines = String(raw || '')
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\-\*\d\.\)\s]+/, '').trim())
    .filter(Boolean);
  return lines.length > 0 ? lines : fallback;
}

function sumAngkasUntilMonth(
  angkasState: AngkasDatabaseState,
  tahapan: RenjaTahapanType,
  year: number,
  subKode: string,
  monthEnd: number,
  fallbackPagu: number
): number {
  const bucket =
    tahapan === 'Penetapan' ? angkasState.penetapan : angkasState.perubahan;
  const rec = bucket[makeAngkasKey(year, subKode)];
  if (rec && Array.isArray(rec.months) && rec.months.length >= monthEnd) {
    let sum = 0;
    for (let i = 0; i < monthEnd; i++) {
      sum += Number(rec.months[i]) || 0;
    }
    return sum;
  }
  return Math.round((fallbackPagu * monthEnd) / 12);
}

function sumRealisasiBelanjaBySubKodes(
  realisasiState: RealisasiDatabaseState,
  year: number,
  monthEnd: number,
  subKodesSet: Set<string>
): number {
  const bulanan = realisasiState.anggaranBulanan || {};
  let total = 0;
  Object.values(bulanan).forEach((rec) => {
    if (!rec || rec.year !== year || rec.month > monthEnd) return;
    (rec.items || []).forEach((item) => {
      const normKode = String(item.kodeSubkegiatan || '').trim();
      if (subKodesSet.has(normKode)) {
        total += Number(item.nilaiNetto) || 0;
      }
    });
  });
  return total;
}

function isZeroTargetWithPositiveRealisasi(
  target: number,
  realisasi: number | null
): boolean {
  const numTarget = Number(target) || 0;
  return (
    numTarget <= 0 &&
    realisasi !== null &&
    !Number.isNaN(realisasi) &&
    (Number(realisasi) || 0) > 0
  );
}

function resolveLkjCapaianPercent(
  target: number,
  _realisasi: number | null,
  computedCap: number | null
): number | null {
  const numTarget = Number(target) || 0;
  if (numTarget <= 0) {
    return null;
  }
  return computedCap;
}

export function buildDokumenLkjModel(
  params: BuildDokumenLkjParams
): DokumenLkjModel {
  const {
    pegawai,
    pegawaiList,
    bidangList,
    programs,
    renjaState,
    angkasState,
    realisasiState,
    computedRealisasi,
    uraianTugasState,
    narrative,
    selectedYear,
    periode,
    tahapan,
    p3kpwPeriode = 'jan_sep',
    atasanOverrideNip,
    tingkatOverride,
    includeUraianTugas = true,
    ttdAlign = 'center',
    includeAnchor = true,
    anchorPihakPertama = '${ttd_pengirim1}',
    anchorPihakKedua = '${ttd_pengirim2}',
  } = params;

  // P3KPW tidak pernah memakai PK Perubahan (selalu Penetapan)
  const isPegawaiP3kpw = pegawai.statusKepegawaian === 'P3KPW';
  const effectiveTahapan: RenjaTahapanType = isPegawaiP3kpw
    ? 'Penetapan'
    : tahapan;

  const waliKota = params.waliKota || DEFAULT_WALI_KOTA;
  const periodeMeta = LKJ_PERIODE_META[periode];
  const tanggalIso =
    params.tanggalIso ||
    narrative?.tanggalIso ||
    `${selectedYear}-${periodeMeta.defaultTanggalSuffix}`;

  const pkModel = buildDokumenPkModel({
    pegawai,
    pegawaiList,
    bidangList,
    waliKota,
    programs,
    renjaState,
    computedRealisasi,
    uraianTugasState,
    selectedYear,
    tahapan: effectiveTahapan,
    p3kpwPeriode,
    tanggalIso,
    atasanOverrideNip,
    tingkatOverride,
    includeUraianTugas,
    ttdAlign,
    includeAnchor,
    anchorPihakPertama,
    anchorPihakKedua,
  });

  const tingkat = pkModel.tingkatJabatanPk;
  const isStruktural = pkModel.isStruktural;

  const strukturChart = buildStrukturJabatanTree(
    pegawai,
    pegawaiList,
    bidangList,
    waliKota,
    tingkat,
    atasanOverrideNip
  );
  const {
    svg: strukturSvg,
    width: strukturSvgWidth,
    height: strukturSvgHeight,
  } = renderStrukturJabatanSvg(strukturChart);

  // Group consecutive indicators that share the same Outcome/Output so NO and Sasaran cells merge.
  const groupMeasurementsBySasaran = (
    items: Omit<LkjMeasurementRow, 'no' | 'groupSize'>[]
  ): LkjMeasurementRow[] => {
    const grouped = new Map<string, Omit<LkjMeasurementRow, 'no' | 'groupSize'>[]>();
    items.forEach((item) => {
      const key = item.sasaran.trim();
      const list = grouped.get(key) || [];
      list.push(item);
      grouped.set(key, list);
    });

    const result: LkjMeasurementRow[] = [];
    let groupNo = 1;
    grouped.forEach((groupItems) => {
      groupItems.forEach((item, idx) => {
        result.push({
          ...item,
          no: groupNo,
          groupSize: idx === 0 ? groupItems.length : 0,
        });
      });
      groupNo++;
    });
    return result;
  };

  const mapRowsToMeasurements = (
    rows: ComputedRealisasiRow[]
  ): LkjMeasurementRow[] =>
    groupMeasurementsBySasaran(
      rows.map((r) => {
        const targetPeriode =
          periode === 'tahunan'
            ? r.targetTahunan
            : r.targetSdTw[periodeMeta.quarterIndex];
        const realPeriode =
          periode === 'tahunan'
            ? r.realTahunan
            : r.realSdTw[periodeMeta.quarterIndex];
        const cap =
          periode === 'tahunan'
            ? r.capTahunan
            : r.capSdTw[periodeMeta.quarterIndex];
        const sasaranText = (
          r.level === 'subkegiatan'
            ? r.outputSubkegiatan || r.outcomeOutput || r.nama || r.indikator
            : r.level === 'kegiatan' || r.level === 'indikator_program'
            ? r.outcomeOutput || r.nama || r.indikator
            : r.nama || r.indikator
        ).trim();
        return {
          sasaran: sasaranText,
          indikator: r.indikator,
          satuan: r.satuan,
          targetTahunanDisplay: formatValWithSatuan(r.targetTahunan, r.satuan),
          targetPeriodeDisplay: formatValWithSatuan(targetPeriode, r.satuan),
          realisasiPeriodeDisplay: formatValWithSatuan(realPeriode, r.satuan),
          capaianPercent: resolveLkjCapaianPercent(
            targetPeriode,
            realPeriode,
            cap
          ),
          isZeroTargetWithRealisasi: isZeroTargetWithPositiveRealisasi(
            targetPeriode,
            realPeriode
          ),
        };
      })
    );

  const ownedTujuan = computedRealisasi.tujuanRows.filter((r) =>
    nipListIncludes(r.pengampuNips, pegawai.nip)
  );
  const ownedSasaran = computedRealisasi.sasaranRows.filter((r) =>
    nipListIncludes(r.pengampuNips, pegawai.nip)
  );
  const ownedProgram = computedRealisasi.programRows.filter((r) =>
    nipListIncludes(r.pengampuNips, pegawai.nip)
  );
  const ownedKegiatan = computedRealisasi.kegiatanRows.filter((r) =>
    nipListIncludes(r.pengampuNips, pegawai.nip)
  );
  const ownedSubkegiatan = computedRealisasi.subkegiatanRows.filter((r) =>
    nipListIncludes(r.pengampuNips, pegawai.nip)
  );

  const measurementSections: LkjMeasurementSection[] = [];

  if (tingkat === 'kepala_opd') {
    const tujSrc =
      ownedTujuan.length > 0 ? ownedTujuan : computedRealisasi.tujuanRows;
    const sasSrc =
      ownedSasaran.length > 0 ? ownedSasaran : computedRealisasi.sasaranRows;
    if (tujSrc.length > 0) {
      measurementSections.push({
        sectionLabel: 'Tujuan',
        rows: mapRowsToMeasurements(tujSrc),
      });
    }
    if (sasSrc.length > 0) {
      measurementSections.push({
        sectionLabel: 'Sasaran Strategis',
        rows: mapRowsToMeasurements(sasSrc),
      });
    }
  } else {
    if (ownedTujuan.length > 0) {
      measurementSections.push({
        sectionLabel: 'Tujuan',
        rows: mapRowsToMeasurements(ownedTujuan),
      });
    }
    if (ownedSasaran.length > 0) {
      measurementSections.push({
        sectionLabel: 'Sasaran Strategis',
        rows: mapRowsToMeasurements(ownedSasaran),
      });
    }
    if (ownedProgram.length > 0) {
      measurementSections.push({
        sectionLabel: 'Program',
        rows: mapRowsToMeasurements(ownedProgram),
      });
    }
    if (ownedKegiatan.length > 0) {
      measurementSections.push({
        sectionLabel: 'Kegiatan',
        rows: mapRowsToMeasurements(ownedKegiatan),
      });
    }
    if (ownedSubkegiatan.length > 0) {
      measurementSections.push({
        sectionLabel: 'Sub Kegiatan',
        rows: mapRowsToMeasurements(ownedSubkegiatan),
      });
    }
  }

  const normalizedUtState =
    (uraianTugasState?.version || 1) < 2
      ? normalizeUraianTugasState(uraianTugasState)
      : uraianTugasState;

  // Sertakan Uraian Tugas & Uraian Tugas Tim secara terpisah dan urut sesuai kolom `urutan`
  if (includeUraianTugas) {
    const activeMyUtRaw = (normalizedUtState.items || []).filter((item) => {
      if (!item || item.isActive === false) return false;
      if (!matchesUraianTugasYear(item, selectedYear)) return false;
      if (!nipListIncludes(item.pengampuNips, pegawai.nip)) return false;
      if (isPegawaiP3kpw) {
        return isP3kpwRecord(item)
          ? getP3kpwPeriodeType(item) === p3kpwPeriode
          : matchesUraianTugasTahapan(item, 'Penetapan');
      }
      return (
        !isP3kpwRecord(item) &&
        matchesUraianTugasTahapan(item, effectiveTahapan)
      );
    });
    const activeMyUt = sortUraianTugasByUrutan(activeMyUtRaw);

    const mapUtItems = (
      items: typeof activeMyUt
    ): LkjMeasurementRow[] =>
      groupMeasurementsBySasaran(
        items.map((rec) => {
          const metrics = computeUraianTugasMetrics(rec, pegawaiList);
          const isP3OktDes =
            metrics.isP3kpw && metrics.p3kpwPeriode === 'okt_des';
          const isP3JanSep =
            metrics.isP3kpw && metrics.p3kpwPeriode === 'jan_sep';

          let targetPeriode: number;
          let realPeriode: number | null;
          let cap: number | null;

          if (isP3OktDes) {
            targetPeriode = metrics.targetPeriodeTotal;
            realPeriode = metrics.realTahunan;
            cap = metrics.capTahunan;
          } else if (isP3JanSep) {
            if (periode === 'tw4' || periode === 'tahunan') {
              targetPeriode = metrics.targetPeriodeTotal;
              realPeriode = metrics.realTahunan;
              cap = metrics.capTahunan;
            } else {
              targetPeriode = metrics.targetSdTw[periodeMeta.quarterIndex];
              realPeriode = metrics.realSdTw[periodeMeta.quarterIndex];
              cap = metrics.capSdTw[periodeMeta.quarterIndex];
            }
          } else {
            targetPeriode =
              periode === 'tahunan'
                ? metrics.targetPeriodeTotal
                : metrics.targetSdTw[periodeMeta.quarterIndex];
            realPeriode =
              periode === 'tahunan'
                ? metrics.realTahunan
                : metrics.realSdTw[periodeMeta.quarterIndex];
            cap =
              periode === 'tahunan'
                ? metrics.capTahunan
                : metrics.capSdTw[periodeMeta.quarterIndex];
          }

          return {
            sasaran: rec.uraianTugas,
            indikator: rec.indikator,
            satuan: rec.satuan,
            targetTahunanDisplay: formatValWithSatuan(
              metrics.targetPeriodeTotal,
              rec.satuan
            ),
            targetPeriodeDisplay: formatValWithSatuan(targetPeriode, rec.satuan),
            realisasiPeriodeDisplay: formatValWithSatuan(
              realPeriode,
              rec.satuan
            ),
            capaianPercent: resolveLkjCapaianPercent(
              targetPeriode,
              realPeriode,
              cap
            ),
            isZeroTargetWithRealisasi: isZeroTargetWithPositiveRealisasi(
              targetPeriode,
              realPeriode
            ),
          };
        })
      );

    const utIndividuRows = mapUtItems(
      activeMyUt.filter((r) => r.jenis !== 'tim')
    );
    const utTimRows = mapUtItems(activeMyUt.filter((r) => r.jenis === 'tim'));

    if (utIndividuRows.length > 0) {
      measurementSections.push({
        sectionLabel: 'Uraian Tugas',
        rows: utIndividuRows,
      });
    }
    if (utTimRows.length > 0) {
      measurementSections.push({
        sectionLabel: 'Uraian Tugas Tim',
        rows: utTimRows,
      });
    }
  }

  const allMeasurementRows = measurementSections.flatMap((sec) => sec.rows);
  const allCapValues = allMeasurementRows
    .map((r) => r.capaianPercent)
    .filter((v): v is number => v !== null && !Number.isNaN(v));

  const rataRataCapaianKinerja =
    allCapValues.length > 0
      ? roundClean(
          allCapValues.reduce((sum, v) => sum + v, 0) / allCapValues.length
        )
      : null;

  const hasZeroTargetWithRealisasi = allMeasurementRows.some(
    (r) => r.isZeroTargetWithRealisasi === true
  );
  const kinerjaBelumDapatDihitung =
    rataRataCapaianKinerja === null || rataRataCapaianKinerja === 0;

  let kinerjaBelumDapatDihitungNote: string | null = null;
  if (rataRataCapaianKinerja === null && hasZeroTargetWithRealisasi) {
    kinerjaBelumDapatDihitungNote =
      'Capaian kinerja pada periode ini belum dapat dihitung karena indikator kinerja memiliki target bernilai 0 sementara terdapat realisasi.';
  } else if (rataRataCapaianKinerja === null) {
    kinerjaBelumDapatDihitungNote =
      'Capaian kinerja pada periode ini belum dapat dihitung karena belum terdapat target maupun realisasi kinerja yang dapat diukur pada periode berjalan.';
  } else if (rataRataCapaianKinerja === 0 && hasZeroTargetWithRealisasi) {
    kinerjaBelumDapatDihitungNote =
      'Rata-rata capaian kinerja pada periode ini bernilai 0% dan terdapat indikator kinerja dengan target bernilai 0 sementara memiliki realisasi sehingga capaian kinerja belum dapat dihitung secara menyeluruh.';
  } else if (rataRataCapaianKinerja === 0) {
    kinerjaBelumDapatDihitungNote =
      'Capaian kinerja pada periode ini belum dapat dihitung secara optimal karena rata-rata capaian kinerja masih bernilai 0%.';
  } else if (hasZeroTargetWithRealisasi) {
    kinerjaBelumDapatDihitungNote =
      'Catatan: Terdapat indikator kinerja dengan target bernilai 0 namun memiliki realisasi sehingga persentase capaian pada indikator tersebut belum dapat dihitung dan tidak diikutsertakan dalam perhitungan rata-rata capaian kinerja.';
  }

  const { kategori: kategoriKinerja, predikat: predikatKinerja } =
    getSkalaOrdinalKategori(rataRataCapaianKinerja);

  // Bangun Tabel 2.4 Capaian Anggaran (Khusus Struktural)
  const activeRenjaMap =
    effectiveTahapan === 'Penetapan'
      ? renjaState.penetapan
      : renjaState.perubahan;
  const budgetRows: LkjBudgetMeasurementRow[] = [];

  if (isStruktural) {
    if (tingkat === 'kepala_opd') {
      let no = 1;
      programs.forEach((prog) => {
        let paguTahunan = 0;
        let targetSd = 0;
        const subKodes = new Set<string>();
        prog.indikatorList.forEach((ind) => {
          ind.kegiatans.forEach((keg) => {
            keg.subkegiatans.forEach((sub) => {
              const rec =
                activeRenjaMap[makeRenjaRecordKey(selectedYear, sub.kode)];
              const p = Number(rec?.pagu) || 0;
              if (p > 0 && !subKodes.has(sub.kode)) {
                paguTahunan += p;
                subKodes.add(sub.kode);
                targetSd += sumAngkasUntilMonth(
                  angkasState,
                  effectiveTahapan,
                  selectedYear,
                  sub.kode,
                  periodeMeta.monthEnd,
                  p
                );
              }
            });
          });
        });
        if (paguTahunan > 0) {
          const realSd = sumRealisasiBelanjaBySubKodes(
            realisasiState,
            selectedYear,
            periodeMeta.monthEnd,
            subKodes
          );
          budgetRows.push({
            no: no++,
            nama: prog.nama,
            paguTahunan,
            targetSdPeriode: targetSd,
            realisasiSdPeriode: realSd,
            capaianPercent: resolveLkjCapaianPercent(
              targetSd,
              realSd,
              targetSd > 0 ? roundClean((realSd / targetSd) * 100) : null
            ),
            isZeroTargetWithRealisasi: isZeroTargetWithPositiveRealisasi(
              targetSd,
              realSd
            ),
          });
        }
      });
    } else if (tingkat === 'eselon_iii') {
      const kegTargetMap = new Map<
        string,
        { nama: string; subKodes: { kode: string; pagu: number }[] }
      >();
      const allowedKegKodes = new Set<string>();
      ownedProgram.forEach((pRow) => {
        (pRow.childRefs || []).forEach((ref) => allowedKegKodes.add(ref.refId));
      });
      ownedKegiatan.forEach((kRow) => allowedKegKodes.add(kRow.refId));
      if (allowedKegKodes.size === 0 && pegawai.bidangId) {
        computedRealisasi.kegiatanRows.forEach((kRow) => {
          if (kRow.bidangId === pegawai.bidangId) {
            allowedKegKodes.add(kRow.refId);
          }
        });
      }

      programs.forEach((prog) => {
        prog.indikatorList.forEach((ind) => {
          ind.kegiatans.forEach((keg) => {
            if (!allowedKegKodes.has(keg.kode)) return;
            const subs: { kode: string; pagu: number }[] = [];
            keg.subkegiatans.forEach((sub) => {
              const rec =
                activeRenjaMap[makeRenjaRecordKey(selectedYear, sub.kode)];
              const p = Number(rec?.pagu) || 0;
              if (p > 0) subs.push({ kode: sub.kode, pagu: p });
            });
            if (subs.length > 0 && !kegTargetMap.has(keg.kode)) {
              kegTargetMap.set(keg.kode, { nama: keg.nama, subKodes: subs });
            }
          });
        });
      });

      let no = 1;
      kegTargetMap.forEach((entry) => {
        const paguTahunan = entry.subKodes.reduce((s, x) => s + x.pagu, 0);
        const targetSd = entry.subKodes.reduce(
          (s, x) =>
            s +
            sumAngkasUntilMonth(
              angkasState,
              effectiveTahapan,
              selectedYear,
              x.kode,
              periodeMeta.monthEnd,
              x.pagu
            ),
          0
        );
        const realSd = sumRealisasiBelanjaBySubKodes(
          realisasiState,
          selectedYear,
          periodeMeta.monthEnd,
          new Set(entry.subKodes.map((x) => x.kode))
        );
        budgetRows.push({
          no: no++,
          nama: entry.nama,
          paguTahunan,
          targetSdPeriode: targetSd,
          realisasiSdPeriode: realSd,
          capaianPercent: resolveLkjCapaianPercent(
            targetSd,
            realSd,
            targetSd > 0 ? roundClean((realSd / targetSd) * 100) : null
          ),
          isZeroTargetWithRealisasi: isZeroTargetWithPositiveRealisasi(
            targetSd,
            realSd
          ),
        });
      });
    } else if (tingkat === 'eselon_iv') {
      const allowedSubKodes = new Set<string>();
      ownedKegiatan.forEach((kRow) => {
        (kRow.childRefs || []).forEach((ref) => allowedSubKodes.add(ref.refId));
      });
      ownedSubkegiatan.forEach((sRow) => allowedSubKodes.add(sRow.refId));
      if (allowedSubKodes.size === 0 && pegawai.bidangId) {
        computedRealisasi.subkegiatanRows.forEach((sRow) => {
          if (sRow.bidangId === pegawai.bidangId) {
            allowedSubKodes.add(sRow.refId);
          }
        });
      }

      let no = 1;
      allowedSubKodes.forEach((kode) => {
        const rec = activeRenjaMap[makeRenjaRecordKey(selectedYear, kode)];
        const pagu = Number(rec?.pagu) || 0;
        if (pagu <= 0) return;
        const targetSd = sumAngkasUntilMonth(
          angkasState,
          effectiveTahapan,
          selectedYear,
          kode,
          periodeMeta.monthEnd,
          pagu
        );
        const realSd = sumRealisasiBelanjaBySubKodes(
          realisasiState,
          selectedYear,
          periodeMeta.monthEnd,
          new Set([kode])
        );
        budgetRows.push({
          no: no++,
          nama: rec?.nama || kode,
          paguTahunan: pagu,
          targetSdPeriode: targetSd,
          realisasiSdPeriode: realSd,
          capaianPercent: resolveLkjCapaianPercent(
            targetSd,
            realSd,
            targetSd > 0 ? roundClean((realSd / targetSd) * 100) : null
          ),
          isZeroTargetWithRealisasi: isZeroTargetWithPositiveRealisasi(
            targetSd,
            realSd
          ),
        });
      });
    }
  }

  const totalPaguTahunan = budgetRows.reduce((s, r) => s + r.paguTahunan, 0);
  const totalTargetAnggaranPeriode = budgetRows.reduce(
    (s, r) => s + r.targetSdPeriode,
    0
  );
  const totalRealisasiAnggaranPeriode = budgetRows.reduce(
    (s, r) => s + r.realisasiSdPeriode,
    0
  );
  // Arithmetic mean of measurable % Capaian rows in Tabel 2.4; exclude 0 target / 0 realisasi rows.
  const validBudgetCaps = budgetRows
    .filter((r) => !(r.targetSdPeriode === 0 && r.realisasiSdPeriode === 0))
    .map((r) => r.capaianPercent)
    .filter((v): v is number => v !== null && !Number.isNaN(v));
  const rataRataCapaianAnggaran =
    validBudgetCaps.length > 0
      ? roundClean(
          validBudgetCaps.reduce((s, v) => s + v, 0) / validBudgetCaps.length
        )
      : null;

  const efisiensiPercent =
    isStruktural &&
    rataRataCapaianKinerja !== null &&
    rataRataCapaianKinerja > 0 &&
    rataRataCapaianAnggaran !== null &&
    rataRataCapaianAnggaran > 0
      ? roundClean(
          (rataRataCapaianKinerja / rataRataCapaianAnggaran - 1) * 100
        )
      : null;

  const pkPhrase =
    effectiveTahapan === 'Perubahan'
      ? 'Perjanjian Kinerja Perubahan'
      : 'Perjanjian Kinerja';

  const defaultTupoksi =
    narrative?.tugasPokokFungsi?.trim() ||
    pegawai.tugasPokokFungsi?.trim() ||
    'Tidak ada';

  const kotaUpper = pkModel.kota.trim().toLowerCase().startsWith('kota ')
    ? pkModel.kota.trim().toUpperCase()
    : `KOTA ${pkModel.kota.trim().toUpperCase()}`;
  const strippedOpd = pkModel.unitKerja
    .replace(new RegExp(`\\s*${kotaUpper}\\s*$`, 'i'), '')
    .replace(new RegExp(`\\s*${pkModel.kota.trim()}\\s*$`, 'i'), '')
    .trim()
    .toUpperCase();
  const coverBottomLines: [string, string, string] = [
    strippedOpd || pkModel.unitKerja.toUpperCase(),
    kotaUpper,
    `TAHUN ${selectedYear}`,
  ];

  return {
    year: selectedYear,
    periode,
    periodeLabel: periodeMeta.label,
    periodeUpperTitle: periodeMeta.upperTitle,
    periodeShortCol: periodeMeta.shortCol,
    tahapan: effectiveTahapan,
    pkPhrase,
    sasaranColumnHeader: pkModel.sasaranColumnHeader,
    unitKerja: pkModel.unitKerja,
    kota: pkModel.kota,
    coverBottomLines,
    tanggalFormatted: formatTanggalIndonesia(tanggalIso),
    tingkatJabatanPk: tingkat,
    isStruktural,
    pihakPertama: {
      ...pkModel.pihakPertama,
      pangkatGolongan: pegawai.pangkatGolongan || '',
    },
    pihakKedua: pkModel.pihakKedua,
    pkModel,
    strukturChart,
    strukturSvg,
    strukturSvgWidth,
    strukturSvgHeight,
    measurementSections,
    rataRataCapaianKinerja,
    hasZeroTargetWithRealisasi,
    kinerjaBelumDapatDihitung,
    kinerjaBelumDapatDihitungNote,
    kategoriKinerja,
    predikatKinerja,
    budgetColumnHeader: pkModel.budgetColumnHeader,
    budgetRows,
    totalPaguTahunan,
    totalTargetAnggaranPeriode,
    totalRealisasiAnggaranPeriode,
    rataRataCapaianAnggaran,
    efisiensiPercent,
    tugasPokokFungsi: defaultTupoksi,
    faktorPendukung: splitLinesToBullets(narrative?.faktorPendukung, [
      'Tidak ada',
    ]),
    faktorPenghambat: splitLinesToBullets(narrative?.faktorPenghambat, [
      'Tidak ada',
    ]),
    upayaTindakLanjut: splitLinesToBullets(narrative?.upayaTindakLanjut, [
      'Tidak ada',
    ]),
    alasanEfisiensi: splitLinesToBullets(narrative?.alasanEfisiensi, [
      'Tidak ada',
    ]),
    rekomendasi: splitLinesToBullets(narrative?.rekomendasi, ['Tidak ada']),
    ttdAlign: pkModel.ttdAlign,
    includeAnchor,
    anchorPihakPertama: anchorPihakPertama.trim() || '${ttd_pengirim1}',
    anchorPihakKedua: anchorPihakKedua.trim() || '${ttd_pengirim2}',
  };
}
