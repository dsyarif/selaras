/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MasterBidang, MasterPegawai } from '../types/master';
import {
  AngkasDatabaseState,
  AngkasRecord,
  RealisasiDatabaseState,
  RealisasiFormulaType,
  RealisasiKhususKomponenConfig,
  RealisasiKinerjaRecord,
  RenaksiDatabaseState,
  RenaksiLevelType,
  RenaksiTipeIndikator,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
  RenstraTujuan,
} from '../types/renstra';
import { saveToDiskDatabase } from './diskStorage';
import { normalizeNipKey } from './authSession';
import {
  autoDistributeTargetToTriwulan,
  calculateSdTriwulan,
  makeRenaksiKey,
} from './renaksiData';
import {
  DetailFormulaInfo,
  EXCEL_DETAIL_FORMULA_MAP,
  detectDefaultRealisasiFormula,
  getDefaultDetailFormulaInfo,
  inferDefaultTipeIndikator,
  makeRenjaMetaKey,
  makeRenjaRecordKey,
} from './renjaData';

export {
  detectDefaultRealisasiFormula,
  EXCEL_DETAIL_FORMULA_MAP,
  getDefaultDetailFormulaInfo,
  inferDefaultTipeIndikator,
};
export type { DetailFormulaInfo };

export const REALISASI_STORAGE_KEY = 'sim_realisasi_separated_v1';

export function makeRealisasiKey(
  year: number,
  level: RenaksiLevelType,
  refId: string
): string {
  return `${year}__${level}__${refId}`;
}

export const FORMULA_LABELS: Record<RealisasiFormulaType, string> = {
  nilai_tunggal: 'Nilai Tunggal',
  rata_rata_capaian: 'Rata-Rata Capaian',
  rasio_persentase: 'Rasio Persentase',
  khusus_keselarasan:
    'Formula Khusus: Keselarasan Perencanaan, Evaluasi & Keuangan PD',
  khusus_adm_keuangan:
    'Formula Khusus: Ketercapaian Administrasi Keuangan PD',
};

export const FORMULA_SHORT_LABELS: Record<RealisasiFormulaType, string> = {
  nilai_tunggal: 'Nilai Tunggal',
  rata_rata_capaian: 'Rata-Rata Capaian',
  rasio_persentase: 'Rasio (%)',
  khusus_keselarasan: 'Khusus · Keselarasan',
  khusus_adm_keuangan: 'Khusus · Adm. Keuangan',
};

export function roundClean(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function convertKinerjaKeuanganScore(serapanPercent: number): number {
  if (!Number.isFinite(serapanPercent)) return 0;
  if (serapanPercent >= 85) return 100;
  if (serapanPercent >= 70) return 90;
  if (serapanPercent >= 60) return 80;
  return 70;
}

export function buildDefaultKhususKomponen(
  formula: 'khusus_keselarasan' | 'khusus_adm_keuangan'
): RealisasiKhususKomponenConfig[] {
  if (formula === 'khusus_keselarasan') {
    return [
      {
        id: 'pilar-keselarasan',
        label:
          '1. Keselarasan Renja Tahun n & n+1 (DPA SIPD ÷ Sesuai Renstra)',
        sourceType: 'tree_node',
        targetLevel: 'subkegiatan',
        targetRefIds: ['__keselarasan_subkegiatan__'],
        bobot: 1,
        enabled: true,
      },
      {
        id: 'pilar-evaluasi',
        label:
          '2. Kinerja Program (Rata-rata Capaian Program Rutin & Non-Rutin)',
        sourceType: 'tree_node',
        targetLevel: 'indikator_program',
        targetRefIds: ['__kinerja_evaluasi_program__'],
        bobot: 1,
        enabled: true,
      },
      {
        id: 'pilar-keuangan',
        label:
          '3. Kinerja Keuangan thd. Angkas (TW I-II Penetapan, TW III-IV Perubahan)',
        sourceType: 'manual',
        bobot: 1,
        enabled: true,
        manualTargetTw: [100, 100, 100, 100],
        manualRealTw: [null, null, null, null],
      },
    ];
  }

  // khusus_adm_keuangan: bobot setara per sub kegiatan aktif
  return [
    {
      id: 'adm-gaji-asn',
      label: 'Penyediaan Gaji dan Tunjangan ASN',
      sourceType: 'tree_node',
      targetLevel: 'subkegiatan',
      targetRefIds: ['5.03.01.2.02.0001'],
      bobot: 1,
      enabled: true,
    },
    {
      id: 'adm-penatausahaan',
      label: 'Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD',
      sourceType: 'tree_node',
      targetLevel: 'subkegiatan',
      targetRefIds: ['5.03.01.2.02.0003'],
      bobot: 1,
      enabled: true,
    },
    {
      id: 'adm-laporan-akhir',
      label: 'Penyusunan Laporan Keuangan Akhir Tahun SKPD',
      sourceType: 'tree_node',
      targetLevel: 'subkegiatan',
      targetRefIds: ['5.03.01.2.02.0005'],
      bobot: 1,
      enabled: true,
    },
  ];
}

export function computeCapaianPercentRaw(
  realisasi: number | null,
  target: number
): number | null {
  if (realisasi === null || Number.isNaN(realisasi)) return null;
  if (target <= 0) {
    return 0;
  }
  return (realisasi / target) * 100;
}

export function computeCapaianPercent(
  realisasi: number | null,
  target: number
): number | null {
  const raw = computeCapaianPercentRaw(realisasi, target);
  return raw === null ? null : roundClean(raw);
}

export function computeRealisasiSdTriwulanRaw(
  tipeIndikator: RenaksiTipeIndikator,
  rTw: (number | null)[]
): [number | null, number | null, number | null, number | null] {
  const res: [number | null, number | null, number | null, number | null] = [
    null,
    null,
    null,
    null,
  ];

  for (let i = 0; i < 4; i++) {
    const val = rTw[i];
    if (val === null || val === undefined || Number.isNaN(val)) {
      res[i] = null;
      continue;
    }

    if (tipeIndikator === 'akumulatif') {
      let sum = 0;
      for (let j = 0; j <= i; j++) {
        sum += rTw[j] ?? 0;
      }
      res[i] = sum;
    } else if (tipeIndikator === 'data_terakhir') {
      res[i] = val;
    } else {
      // angka_terbanyak
      const slice = rTw
        .slice(0, i + 1)
        .filter((v): v is number => v !== null && !Number.isNaN(v));
      res[i] = slice.length > 0 ? Math.max(...slice) : null;
    }
  }

  return res;
}

export function computeRealisasiSdTriwulan(
  tipeIndikator: RenaksiTipeIndikator,
  rTw: (number | null)[]
): [number | null, number | null, number | null, number | null] {
  return computeRealisasiSdTriwulanRaw(tipeIndikator, rTw).map((v) =>
    v === null ? null : roundClean(v)
  ) as [number | null, number | null, number | null, number | null];
}

export function getLastNonNull(
  arr: (number | null)[]
): number | null {
  for (let i = arr.length - 1; i >= 0; i--) {
    const v = arr[i];
    if (v !== null && v !== undefined && !Number.isNaN(v)) {
      return v;
    }
  }
  return null;
}

export interface RealisasiComponentBreakdownItem {
  id: string;
  label: string;
  kodeLabel?: string;
  bobot: number;
  targetTw: [number, number, number, number];
  targetSdTw: [number, number, number, number];
  realTw: [number | null, number | null, number | null, number | null];
  realSdTw: [number | null, number | null, number | null, number | null];
  capTw: [number | null, number | null, number | null, number | null];
  capSdTw: [number | null, number | null, number | null, number | null];
  rawCapTw?: [number | null, number | null, number | null, number | null];
  rawCapSdTw?: [number | null, number | null, number | null, number | null];
  isVirtualConst?: boolean;
  targetTahunan: number;
  realTahunan: number | null;
  capTahunan: number | null;
  rawCapTahunan?: number | null;
}

export interface ComputedRealisasiRow {
  key: string;
  year: number;
  level: RenaksiLevelType;
  refId: string;
  kode: string;
  nama: string;
  outcomeOutput?: string;
  outputSubkegiatan?: string;
  parentLabel?: string;
  indikator: string;
  satuan: string;
  bidangId: string;
  bidangNama: string;
  pengampuNips: string[];
  pengampuNames: string[];
  paguTahunan: number;
  targetTahunan: number;
  tipeIndikator: RenaksiTipeIndikator;
  hasRenaksi: boolean;
  formula: RealisasiFormulaType;
  formulaSourceSummary: string;
  detailFormula: string;
  tipeCapaian: string;
  sumberData: string;
  defaultRasioPembilang?: string;
  defaultRasioPenyebut?: string;
  targetTw: [number, number, number, number];
  targetSdTw: [number, number, number, number];
  realTw: [number | null, number | null, number | null, number | null];
  realSdTw: [number | null, number | null, number | null, number | null];
  capTw: [number | null, number | null, number | null, number | null];
  capSdTw: [number | null, number | null, number | null, number | null];
  realTahunan: number | null;
  capTahunan: number | null;
  rawRealTw?: [number | null, number | null, number | null, number | null];
  rawRealSdTw?: [number | null, number | null, number | null, number | null];
  rawCapTw?: [number | null, number | null, number | null, number | null];
  rawCapSdTw?: [number | null, number | null, number | null, number | null];
  rawRealTahunan?: number | null;
  rawCapTahunan?: number | null;
  keselarasanContext?: KeselarasanContext;
  isConfigured: boolean;
  breakdownItems: RealisasiComponentBreakdownItem[];
  existingRecord?: RealisasiKinerjaRecord;
  updatedAt?: string;
  updatedBy?: string;
  childRefs: { level: RenaksiLevelType; refId: string }[];
}

interface NodeDraftDescriptor {
  level: RenaksiLevelType;
  refId: string;
  kode: string;
  nama: string;
  outcomeOutput?: string;
  outputSubkegiatan?: string;
  parentLabel?: string;
  indikator: string;
  satuan: string;
  targetTahunan: number;
  paguTahunan: number;
  bidangId: string;
  pengampuNips: string[];
  formula?: RealisasiFormulaType;
  detailFormula?: string;
  tipeCapaian?: string;
  sumberData?: string;
  rasioLabelPembilang?: string;
  rasioLabelPenyebut?: string;
  childRefs: { level: RenaksiLevelType; refId: string }[];
}

function clampCap(val: number, cap100: boolean): number {
  return cap100 ? Math.min(100, val) : val;
}

function resolveWeightedBreakdown(
  items: RealisasiComponentBreakdownItem[],
  cap100: boolean,
  ignoreZeroTarget: boolean,
  parentTipe: RenaksiTipeIndikator = 'akumulatif'
): {
  rawRealTw: [number | null, number | null, number | null, number | null];
  rawRealSdTw: [number | null, number | null, number | null, number | null];
  rawRealTahunan: number | null;
} {
  const rawRealTw: [number | null, number | null, number | null, number | null] =
    [null, null, null, null];
  const rawRealSdTw: [
    number | null,
    number | null,
    number | null,
    number | null,
  ] = [null, null, null, null];

  const activeItems = items.filter((item) => {
    if (item.bobot <= 0) return false;
    if (ignoreZeroTarget && item.targetTahunan <= 0) return false;
    return true;
  });

  if (activeItems.length === 0) {
    return { rawRealTw, rawRealSdTw, rawRealTahunan: null };
  }

  const weightTotal = activeItems.reduce((sum, item) => sum + item.bobot, 0);
  if (weightTotal <= 0) {
    return { rawRealTw, rawRealSdTw, rawRealTahunan: null };
  }

  const nonConstItems = activeItems.filter((item) => !item.isVirtualConst);

  for (let q = 0; q < 4; q++) {
    // Jika ada komponen non-konstan (seperti Evaluasi & Keuangan pada Keselarasan),
    // triwulan q hanya dianggap terealisasi bila minimal 1 komponen non-konstan sudah memiliki nilai.
    const checkSourceSd =
      nonConstItems.length > 0 ? nonConstItems : activeItems;
    const hasInputSd = checkSourceSd.some((item) => {
      const val = item.rawCapSdTw?.[q] ?? item.capSdTw[q];
      return val !== null && val !== undefined && !Number.isNaN(val);
    });

    if (hasInputSd) {
      let weightedSumSd = 0;
      activeItems.forEach((item) => {
        const rawCap = item.rawCapSdTw?.[q] ?? item.capSdTw[q] ?? 0;
        weightedSumSd += clampCap(rawCap, cap100) * item.bobot;
      });
      rawRealSdTw[q] = weightedSumSd / weightTotal;
    }

    if (parentTipe === 'data_terakhir') {
      rawRealTw[q] = rawRealSdTw[q];
    } else {
      const checkSourceTw =
        nonConstItems.length > 0 ? nonConstItems : activeItems;
      const hasInputTw = checkSourceTw.some((item) => {
        const val = item.rawCapTw?.[q] ?? item.capTw[q];
        return val !== null && val !== undefined && !Number.isNaN(val);
      });

      if (hasInputTw) {
        let weightedSumTw = 0;
        activeItems.forEach((item) => {
          const rawCap = item.rawCapTw?.[q] ?? item.capTw[q] ?? 0;
          weightedSumTw += clampCap(rawCap, cap100) * item.bobot;
        });
        rawRealTw[q] = weightedSumTw / weightTotal;
      }
    }
  }

  if (parentTipe === 'angka_terbanyak') {
    for (let q = 0; q < 4; q++) {
      if (rawRealTw[q] === null) {
        rawRealSdTw[q] = null;
      } else {
        const vals = rawRealTw
          .slice(0, q + 1)
          .filter((v): v is number => v !== null && !Number.isNaN(v));
        rawRealSdTw[q] = vals.length > 0 ? Math.max(...vals) : null;
      }
    }
  }

  const rawRealTahunan = getLastNonNull(rawRealSdTw);
  return { rawRealTw, rawRealSdTw, rawRealTahunan };
}

function buildManualItemBreakdown(
  id: string,
  label: string,
  bobot: number,
  rawTargets: (number | null)[],
  rawReals: (number | null)[],
  kodeLabel?: string,
  options?: {
    tipeIndikator?: RenaksiTipeIndikator;
    targetTahunanOverride?: number;
    convertKeuangan?: boolean;
  }
): RealisasiComponentBreakdownItem {
  const tipe = options?.tipeIndikator ?? 'akumulatif';
  const targetTw: [number, number, number, number] = [
    Number(rawTargets[0]) || 0,
    Number(rawTargets[1]) || 0,
    Number(rawTargets[2]) || 0,
    Number(rawTargets[3]) || 0,
  ];
  const sdTargetObj = calculateSdTriwulan(
    tipe,
    targetTw[0],
    targetTw[1],
    targetTw[2],
    targetTw[3]
  );
  const targetSdTw: [number, number, number, number] = [
    sdTargetObj.sdTw1,
    sdTargetObj.sdTw2,
    sdTargetObj.sdTw3,
    sdTargetObj.sdTw4,
  ];
  const targetTahunan = options?.targetTahunanOverride ?? targetSdTw[3];

  const realTw: [number | null, number | null, number | null, number | null] = [
    rawReals[0] ?? null,
    rawReals[1] ?? null,
    rawReals[2] ?? null,
    rawReals[3] ?? null,
  ];
  const rawRealSdTw = computeRealisasiSdTriwulanRaw(tipe, realTw);
  const realSdTw = rawRealSdTw.map((v) =>
    v === null ? null : roundClean(v)
  ) as [number | null, number | null, number | null, number | null];

  const rawCapTw = [0, 1, 2, 3].map((q) => {
    const r = realTw[q];
    if (r === null) return null;
    if (options?.convertKeuangan) return convertKinerjaKeuanganScore(r);
    return computeCapaianPercentRaw(r, targetTahunan);
  }) as [number | null, number | null, number | null, number | null];

  const rawCapSdTw = [0, 1, 2, 3].map((q) => {
    const r = rawRealSdTw[q];
    if (r === null) return null;
    if (options?.convertKeuangan) return convertKinerjaKeuanganScore(r);
    return computeCapaianPercentRaw(r, targetTahunan);
  }) as [number | null, number | null, number | null, number | null];

  const capTw = rawCapTw.map((v) =>
    v === null ? null : roundClean(v)
  ) as [number | null, number | null, number | null, number | null];
  const capSdTw = rawCapSdTw.map((v) =>
    v === null ? null : roundClean(v)
  ) as [number | null, number | null, number | null, number | null];

  const realTahunan = getLastNonNull(realSdTw);
  const rawCapTahunan = getLastNonNull(rawCapSdTw);
  const capTahunan = rawCapTahunan === null ? null : roundClean(rawCapTahunan);

  return {
    id,
    label,
    kodeLabel,
    bobot,
    targetTw,
    targetSdTw,
    realTw,
    realSdTw,
    capTw,
    capSdTw,
    rawCapTw,
    rawCapSdTw,
    targetTahunan,
    realTahunan,
    capTahunan,
    rawCapTahunan,
  };
}

function buildAnnualProgressForNode(
  n: ComputedRealisasiRow,
  useAngkaTerbanyak25Rule = false
): {
  rawCapTw: [number | null, number | null, number | null, number | null];
  rawCapSdTw: [number | null, number | null, number | null, number | null];
  rawCapTahunan: number | null;
} {
  if (
    useAngkaTerbanyak25Rule &&
    (n.tipeIndikator === 'angka_terbanyak' || n.refId === '5.03.01.2.02.0001')
  ) {
    const rawCapTw: [number | null, number | null, number | null, number | null] =
      [null, null, null, null];
    const rawCapSdTw: [
      number | null,
      number | null,
      number | null,
      number | null,
    ] = [null, null, null, null];
    let running = 0;
    for (let q = 0; q < 4; q++) {
      const r = n.rawRealTw?.[q] ?? n.realTw[q];
      if (r === null || r === undefined || Number.isNaN(r)) continue;
      const qScore = r > 0 ? 25 : 0;
      rawCapTw[q] = qScore;
      running += qScore;
      rawCapSdTw[q] = running;
    }
    return {
      rawCapTw,
      rawCapSdTw,
      rawCapTahunan: getLastNonNull(rawCapSdTw),
    };
  }

  const nodeRealTw = n.rawRealTw ?? n.realTw;
  const nodeRealSdTw = n.rawRealSdTw ?? n.realSdTw;
  const nodeRealTahunan = n.rawRealTahunan ?? n.realTahunan;

  const rawCapTw = [0, 1, 2, 3].map((q) =>
    computeCapaianPercentRaw(nodeRealTw[q], n.targetTahunan)
  ) as [number | null, number | null, number | null, number | null];
  const rawCapSdTw = [0, 1, 2, 3].map((q) =>
    computeCapaianPercentRaw(nodeRealSdTw[q], n.targetTahunan)
  ) as [number | null, number | null, number | null, number | null];
  const rawCapTahunan = computeCapaianPercentRaw(
    nodeRealTahunan,
    n.targetTahunan
  );

  return { rawCapTw, rawCapSdTw, rawCapTahunan };
}

function buildTreeNodeBreakdown(
  id: string,
  label: string,
  bobot: number,
  nodes: ComputedRealisasiRow[],
  kodeLabel?: string,
  options?: {
    useAngkaTerbanyak25Rule?: boolean;
    cap100?: boolean;
    ignoreZeroTarget?: boolean;
  }
): RealisasiComponentBreakdownItem {
  if (nodes.length === 1) {
    const n = nodes[0];
    const prog = buildAnnualProgressForNode(
      n,
      options?.useAngkaTerbanyak25Rule ?? false
    );
    const capTw = prog.rawCapTw.map((v) =>
      v === null ? null : roundClean(v)
    ) as [number | null, number | null, number | null, number | null];
    const capSdTw = prog.rawCapSdTw.map((v) =>
      v === null ? null : roundClean(v)
    ) as [number | null, number | null, number | null, number | null];
    const capTahunan =
      prog.rawCapTahunan === null ? null : roundClean(prog.rawCapTahunan);

    return {
      id,
      label,
      kodeLabel: kodeLabel || n.kode,
      bobot,
      targetTw: n.targetTw,
      targetSdTw: n.targetSdTw,
      realTw: n.realTw,
      realSdTw: n.realSdTw,
      capTw,
      capSdTw,
      rawCapTw: prog.rawCapTw,
      rawCapSdTw: prog.rawCapSdTw,
      targetTahunan: n.targetTahunan,
      realTahunan: n.realTahunan,
      capTahunan,
      rawCapTahunan: prog.rawCapTahunan,
    };
  }

  const unitBreakdowns: RealisasiComponentBreakdownItem[] = nodes.map((n) =>
    buildTreeNodeBreakdown(n.key, n.nama, 1, [n], n.kode, options)
  );

  const agg = resolveWeightedBreakdown(
    unitBreakdowns,
    options?.cap100 ?? false,
    options?.ignoreZeroTarget ?? true,
    'akumulatif'
  );
  const realTw = agg.rawRealTw.map((v) =>
    v === null ? null : roundClean(v)
  ) as [number | null, number | null, number | null, number | null];
  const realSdTw = agg.rawRealSdTw.map((v) =>
    v === null ? null : roundClean(v)
  ) as [number | null, number | null, number | null, number | null];
  const realTahunan =
    agg.rawRealTahunan === null ? null : roundClean(agg.rawRealTahunan);

  return {
    id,
    label,
    kodeLabel: kodeLabel || nodes.map((n) => n.kode).join(', '),
    bobot,
    targetTw: [100, 100, 100, 100],
    targetSdTw: [100, 100, 100, 100],
    realTw,
    realSdTw,
    capTw: realTw,
    capSdTw: realSdTw,
    rawCapTw: agg.rawRealTw,
    rawCapSdTw: agg.rawRealSdTw,
    targetTahunan: 100,
    realTahunan,
    capTahunan: realTahunan,
    rawCapTahunan: agg.rawRealTahunan,
  };
}

export interface KeselarasanContext {
  totalRenstraSubCount: number;
  activeRenjaSubCount: number;
  selectedYear?: number;
  defaultDpaTahunN: number;
  defaultSesuaiTahunN: number;
  defaultDpaTahunN1: number;
  defaultSesuaiTahunN1: number;
  autoKeuanganSerapanSdTw: [
    number | null,
    number | null,
    number | null,
    number | null,
  ];
  autoKeuanganAngkasSdTw: [
    number | null,
    number | null,
    number | null,
    number | null,
  ];
  autoKeuanganRealSdTw: [
    number | null,
    number | null,
    number | null,
    number | null,
  ];
  otherProgByTahapan?: {
    penetapan: ComputedRealisasiRow[];
    perubahan: ComputedRealisasiRow[];
  };
}

export interface ComputeAllRealisasiParams {
  selectedYear: number;
  tahapan: RenjaTahapanType;
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  renaksiState: RenaksiDatabaseState;
  angkasState?: AngkasDatabaseState;
  realisasiState: RealisasiDatabaseState;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  _skipKeselarasanCrossTahapan?: boolean;
}

export interface ComputedRealisasiCollection {
  subkegiatanRows: ComputedRealisasiRow[];
  kegiatanRows: ComputedRealisasiRow[];
  programRows: ComputedRealisasiRow[];
  sasaranRows: ComputedRealisasiRow[];
  tujuanRows: ComputedRealisasiRow[];
  byNodeKey: Map<string, ComputedRealisasiRow>;
}

export interface ComputedRealisasiMetrics {
  formula: RealisasiFormulaType;
  tipeIndikator: RenaksiTipeIndikator;
  targetTw: [number, number, number, number];
  targetSdTw: [number, number, number, number];
  realTw: [number | null, number | null, number | null, number | null];
  realSdTw: [number | null, number | null, number | null, number | null];
  capTw: [number | null, number | null, number | null, number | null];
  capSdTw: [number | null, number | null, number | null, number | null];
  realTahunan: number | null;
  capTahunan: number | null;
  rawRealTw?: [number | null, number | null, number | null, number | null];
  rawRealSdTw?: [number | null, number | null, number | null, number | null];
  rawCapTw?: [number | null, number | null, number | null, number | null];
  rawCapSdTw?: [number | null, number | null, number | null, number | null];
  rawRealTahunan?: number | null;
  rawCapTahunan?: number | null;
  breakdownItems: RealisasiComponentBreakdownItem[];
  formulaSourceSummary: string;
}

/**
 * Menghitung realisasi per TW, s.d. TW, capaian %, dan capaian tahunan secara murni
 * untuk sebuah indikator berdasarkan formula yang dipilih. Digunakan baik untuk tabel
 * utama maupun pratinjau langsung di modal editor.
 */
export function computeMetricsFromRecord(params: {
  level: RenaksiLevelType;
  refId?: string;
  indikatorNama: string;
  targetTahunan: number;
  targetTw: [number, number, number, number];
  baseTipeIndikator: RenaksiTipeIndikator;
  childRefs: { level: RenaksiLevelType; refId: string }[];
  record?: RealisasiKinerjaRecord;
  renjaFormula?: RealisasiFormulaType;
  renjaPembilang?: string;
  renjaPenyebut?: string;
  byNodeKey: Map<string, ComputedRealisasiRow>;
  keselarasanContext?: KeselarasanContext;
}): ComputedRealisasiMetrics {
  const {
    level,
    refId,
    indikatorNama,
    targetTahunan,
    targetTw,
    baseTipeIndikator,
    childRefs,
    record,
    renjaFormula,
    renjaPembilang,
    renjaPenyebut,
    byNodeKey,
    keselarasanContext,
  } = params;

  const tipeIndikator: RenaksiTipeIndikator =
    record?.tipeIndikatorOverride || baseTipeIndikator;

  const sdTargetObj = calculateSdTriwulan(
    tipeIndikator,
    targetTw[0],
    targetTw[1],
    targetTw[2],
    targetTw[3]
  );
  const targetSdTw: [number, number, number, number] = [
    sdTargetObj.sdTw1,
    sdTargetObj.sdTw2,
    sdTargetObj.sdTw3,
    sdTargetObj.sdTw4,
  ];

  const formula: RealisasiFormulaType =
    record?.formula ||
    renjaFormula ||
    detectDefaultRealisasiFormula(level, indikatorNama, refId);

  let rawRealTw: [number | null, number | null, number | null, number | null] =
    [null, null, null, null];
  let rawRealSdTw: [
    number | null,
    number | null,
    number | null,
    number | null,
  ] = [null, null, null, null];
  let rawRealTahunan: number | null = null;
  let breakdownItems: RealisasiComponentBreakdownItem[] = [];
  let formulaSourceSummary = 'Input langsung per triwulan';

  if (formula === 'nilai_tunggal') {
    const raw = record?.nilaiTunggalTw || [null, null, null, null];
    rawRealTw = [
      raw[0] ?? null,
      raw[1] ?? null,
      raw[2] ?? null,
      raw[3] ?? null,
    ];
    rawRealSdTw = computeRealisasiSdTriwulanRaw(tipeIndikator, rawRealTw);
    rawRealTahunan = getLastNonNull(rawRealSdTw);
    formulaSourceSummary = 'Input angka tunggal per TW';
  } else if (formula === 'rasio_persentase') {
    const pengali = record?.rasioPengali ?? 100;
    const modeSd = record?.rasioModeSdTw ?? 'mengikuti_tipe_renaksi';
    const pairs = record?.rasioTw || [
      { pembilang: null, penyebut: null },
      { pembilang: null, penyebut: null },
      { pembilang: null, penyebut: null },
      { pembilang: null, penyebut: null },
    ];

    rawRealTw = [0, 1, 2, 3].map((q) => {
      const pair = pairs[q];
      if (
        !pair ||
        pair.pembilang === null ||
        pair.penyebut === null ||
        pair.penyebut <= 0
      ) {
        return null;
      }
      return (pair.pembilang / pair.penyebut) * pengali;
    }) as [number | null, number | null, number | null, number | null];

    if (modeSd === 'kumulatif_pembilang_penyebut') {
      rawRealSdTw = [0, 1, 2, 3].map((q) => {
        if (rawRealTw[q] === null) return null;
        let sumP = 0;
        let sumD = 0;
        for (let j = 0; j <= q; j++) {
          const p = pairs[j];
          if (p && p.pembilang !== null && p.penyebut !== null) {
            sumP += p.pembilang;
            sumD += p.penyebut;
          }
        }
        return sumD > 0 ? (sumP / sumD) * pengali : null;
      }) as [number | null, number | null, number | null, number | null];
    } else {
      rawRealSdTw = computeRealisasiSdTriwulanRaw(tipeIndikator, rawRealTw);
    }
    rawRealTahunan = getLastNonNull(rawRealSdTw);
    const defaultRatioMeta = getDefaultDetailFormulaInfo(
      level,
      refId,
      indikatorNama,
      formula
    );
    formulaSourceSummary = `Rasio (${
      record?.rasioLabelPembilang ||
      renjaPembilang ||
      defaultRatioMeta.pembilang ||
      'Pembilang'
    } / ${
      record?.rasioLabelPenyebut ||
      renjaPenyebut ||
      defaultRatioMeta.penyebut ||
      'Penyebut'
    }) × ${pengali}`;
  } else if (formula === 'rata_rata_capaian') {
    const cap100 = record?.rataRataCap100 ?? false;
    const ignoreZero = record?.rataRataIgnoreZeroTarget ?? true;
    const useAutoTree =
      record?.rataRataSource !== 'komponen_manual' && childRefs.length > 0;

    if (useAutoTree) {
      const childNodes = childRefs
        .map((c) => byNodeKey.get(`${c.level}__${c.refId}`))
        .filter((n): n is ComputedRealisasiRow => Boolean(n));

      breakdownItems = childNodes.map((n) =>
        buildTreeNodeBreakdown(n.key, n.nama, 1, [n], n.kode, {
          cap100,
          ignoreZeroTarget: ignoreZero,
        })
      );
      const activeDenom = breakdownItems.filter(
        (b) => b.bobot > 0 && (!ignoreZero || b.targetTahunan > 0)
      ).length;
      formulaSourceSummary = `Rata-rata ${activeDenom} turunan aktif (thd. Target Tahunan)`;
    } else {
      const manualItems = record?.rataRataKomponen || [];
      breakdownItems = manualItems.map((m) =>
        buildManualItemBreakdown(
          m.id,
          m.nama,
          1,
          m.targetTw,
          m.realTw,
          m.satuan,
          { tipeIndikator }
        )
      );
      formulaSourceSummary = `Rata-rata ${breakdownItems.length} komponen manual`;
    }

    const agg = resolveWeightedBreakdown(
      breakdownItems,
      cap100,
      ignoreZero,
      tipeIndikator
    );
    rawRealTw = agg.rawRealTw;
    rawRealSdTw = agg.rawRealSdTw;
    rawRealTahunan = agg.rawRealTahunan;
  } else {
    // Formula Khusus: khusus_keselarasan atau khusus_adm_keuangan
    const cap100 = record?.khususCap100 ?? false;
    const ignoreZero = record?.khususIgnoreZeroTarget ?? true;
    const hasCustomKomponen =
      Boolean(record?.khususKomponen && record.khususKomponen.length > 0);
    const konfig = hasCustomKomponen
      ? record!.khususKomponen!
      : buildDefaultKhususKomponen(formula);

    const enabledConfigs = konfig.filter((k) => k.enabled);
    const builtItems: RealisasiComponentBreakdownItem[] = [];

    if (
      formula === 'khusus_adm_keuangan' &&
      !hasCustomKomponen &&
      childRefs.length > 0
    ) {
      // Gunakan seluruh sub kegiatan aktif pada Kegiatan Adm. Keuangan secara dinamis (bobot setara)
      const childNodes = childRefs
        .map((c) => byNodeKey.get(`${c.level}__${c.refId}`))
        .filter((n): n is ComputedRealisasiRow => Boolean(n));
      childNodes.forEach((n) => {
        builtItems.push(
          buildTreeNodeBreakdown(n.key, n.nama, 1, [n], n.kode, {
            useAngkaTerbanyak25Rule: true,
            cap100,
            ignoreZeroTarget: ignoreZero,
          })
        );
      });
    } else {
      enabledConfigs.forEach((comp) => {
        const isKeselarasanPilar =
          formula === 'khusus_keselarasan' &&
          comp.sourceType === 'tree_node' &&
          (comp.targetRefIds?.includes('__keselarasan_subkegiatan__') ||
            (comp.id === 'pilar-keselarasan' &&
              (!comp.targetRefIds || comp.targetRefIds.length === 0)));

        const isEvaluasiPilar =
          formula === 'khusus_keselarasan' &&
          comp.sourceType === 'tree_node' &&
          (comp.targetRefIds?.includes('__kinerja_evaluasi_program__') ||
            (comp.id === 'pilar-evaluasi' &&
              (!comp.targetRefIds || comp.targetRefIds.length === 0)));

        if (isKeselarasanPilar) {
          const fallbackRenstra = keselarasanContext?.totalRenstraSubCount ?? 0;
          const fallbackActive = keselarasanContext?.activeRenjaSubCount ?? 0;
          const rawPctTw: [number, number, number, number] = [0, 0, 0, 0];
          const pctRoundedTw: [number, number, number, number] = [0, 0, 0, 0];
          const pctNList: number[] = [];
          const pctN1List: number[] = [];

          for (let q = 0; q < 4; q++) {
            const twCfg = record?.keselarasanDpaTw?.[q];
            const dpaN =
              twCfg?.dpaTahunN ??
              record?.keselarasanDpaConfig?.dpaTahunN ??
              keselarasanContext?.defaultDpaTahunN ??
              fallbackActive;
            const sesuaiN =
              twCfg?.sesuaiRenstraTahunN ??
              record?.keselarasanDpaConfig?.sesuaiRenstraTahunN ??
              keselarasanContext?.defaultSesuaiTahunN ??
              fallbackRenstra;
            const dpaN1 =
              twCfg?.dpaTahunN1 ??
              record?.keselarasanDpaConfig?.dpaTahunN1 ??
              keselarasanContext?.defaultDpaTahunN1 ??
              dpaN;
            const sesuaiN1 =
              twCfg?.sesuaiRenstraTahunN1 ??
              record?.keselarasanDpaConfig?.sesuaiRenstraTahunN1 ??
              keselarasanContext?.defaultSesuaiTahunN1 ??
              sesuaiN;

            const pctN = sesuaiN > 0 ? (dpaN / sesuaiN) * 100 : 0;
            const pctN1 = sesuaiN1 > 0 ? (dpaN1 / sesuaiN1) * 100 : 0;
            pctNList.push(pctN);
            pctN1List.push(pctN1);
            const rawVal = (pctN + pctN1) / 2;
            rawPctTw[q] = rawVal;
            pctRoundedTw[q] = roundClean(rawVal);
          }

          const yrN = keselarasanContext?.selectedYear;
          const lastPctN = roundClean(pctNList[3] ?? 0);
          const lastPctN1 = roundClean(pctN1List[3] ?? 0);
          const labelKode = yrN
            ? `Th.${yrN}: ${lastPctN}% · Th.${yrN + 1}: ${lastPctN1}%`
            : `${lastPctN}% & ${lastPctN1}%`;

          builtItems.push({
            id: comp.id,
            label: comp.label,
            kodeLabel: labelKode,
            bobot: comp.bobot,
            targetTw: [100, 100, 100, 100],
            targetSdTw: [100, 100, 100, 100],
            realTw: pctRoundedTw,
            realSdTw: pctRoundedTw,
            capTw: pctRoundedTw,
            capSdTw: pctRoundedTw,
            rawCapTw: rawPctTw,
            rawCapSdTw: rawPctTw,
            isVirtualConst: true,
            targetTahunan: 100,
            realTahunan: pctRoundedTw[3],
            capTahunan: pctRoundedTw[3],
            rawCapTahunan: rawPctTw[3],
          });
        } else if (isEvaluasiPilar) {
          const filterNonKeselarasan = (rows: ComputedRealisasiRow[]) =>
            rows.filter(
              (r) =>
                r.level === 'indikator_program' &&
                r.refId !== refId &&
                r.formula !== 'khusus_keselarasan' &&
                (!ignoreZero || r.targetTahunan > 0)
            );
          const fallbackOtherNodes = filterNonKeselarasan(
            Array.from(byNodeKey.values())
          );
          const penNodesRaw = keselarasanContext?.otherProgByTahapan?.penetapan
            ? filterNonKeselarasan(keselarasanContext.otherProgByTahapan.penetapan)
            : fallbackOtherNodes;
          const perNodesRaw = keselarasanContext?.otherProgByTahapan?.perubahan
            ? filterNonKeselarasan(keselarasanContext.otherProgByTahapan.perubahan)
            : fallbackOtherNodes;
          const penNodes =
            penNodesRaw.length > 0 ? penNodesRaw : fallbackOtherNodes;
          const perNodes =
            perNodesRaw.length > 0 ? perNodesRaw : fallbackOtherNodes;

          const avgCapSd: [
            number | null,
            number | null,
            number | null,
            number | null,
          ] = [null, null, null, null];
          for (let q = 0; q < 4; q++) {
            // TW I & II memakai target Penetapan; TW III & IV memakai target Perubahan
            const qNodes = q < 2 ? penNodes : perNodes;
            const hasAny = qNodes.some(
              (p) => (p.rawCapSdTw?.[q] ?? p.capSdTw[q]) !== null
            );
            if (hasAny && qNodes.length > 0) {
              const totalSum = qNodes.reduce((acc, p) => {
                const rawC = p.rawCapSdTw?.[q] ?? p.capSdTw[q] ?? 0;
                return acc + clampCap(rawC, cap100);
              }, 0);
              avgCapSd[q] = totalSum / qNodes.length;
            }
          }
          const avgRounded = avgCapSd.map((v) =>
            v === null ? null : roundClean(v)
          ) as [number | null, number | null, number | null, number | null];
          const rawLast = getLastNonNull(avgCapSd);
          const lastRounded = rawLast === null ? null : roundClean(rawLast);
          const maxNodeCount = Math.max(penNodes.length, perNodes.length);
          builtItems.push({
            id: comp.id,
            label: comp.label,
            kodeLabel: `${maxNodeCount} Ind. Program (TW1-2 Penetapan, TW3-4 Perubahan)`,
            bobot: comp.bobot,
            targetTw: [100, 100, 100, 100],
            targetSdTw: [100, 100, 100, 100],
            realTw: avgRounded,
            realSdTw: avgRounded,
            capTw: avgRounded,
            capSdTw: avgRounded,
            rawCapTw: avgCapSd,
            rawCapSdTw: avgCapSd,
            targetTahunan: 100,
            realTahunan: lastRounded,
            capTahunan: lastRounded,
            rawCapTahunan: rawLast,
          });
        } else if (comp.sourceType === 'tree_node') {
          const refs = comp.targetRefIds || [];
          const resolvedNodes = refs
            .map((rId) =>
              byNodeKey.get(`${comp.targetLevel || 'subkegiatan'}__${rId}`)
            )
            .filter((n): n is ComputedRealisasiRow => Boolean(n));

          if (resolvedNodes.length > 0) {
            builtItems.push(
              buildTreeNodeBreakdown(comp.id, comp.label, comp.bobot, resolvedNodes, undefined, {
                useAngkaTerbanyak25Rule: formula === 'khusus_adm_keuangan',
                cap100,
                ignoreZeroTarget: ignoreZero,
              })
            );
          }
        } else {
          const isKeuanganPilar =
            formula === 'khusus_keselarasan' &&
            (comp.id === 'pilar-keuangan' ||
              comp.label.toLowerCase().includes('keuangan') ||
              comp.label.toLowerCase().includes('anggaran kas'));
          const manualArr = comp.manualRealTw || [null, null, null, null];
          const autoArr = keselarasanContext?.autoKeuanganSerapanSdTw || [
            null,
            null,
            null,
            null,
          ];
          const resolvedKeuReals = isKeuanganPilar
            ? [0, 1, 2, 3].map((q) => {
                const m = manualArr[q];
                if (m !== null && m !== undefined && !Number.isNaN(m)) {
                  return m;
                }
                return autoArr[q] ?? null;
              })
            : manualArr;
          const hasAutoKeu =
            isKeuanganPilar && autoArr.some((v) => v !== null && v !== undefined);
          builtItems.push(
            buildManualItemBreakdown(
              comp.id,
              comp.label,
              comp.bobot,
              comp.manualTargetTw || [100, 100, 100, 100],
              resolvedKeuReals,
              isKeuanganPilar
                ? hasAutoKeu
                  ? 'Angkas (TW I-II Penetapan, III-IV Perubahan) vs Realisasi'
                  : 'Konversi Angkas (70-100%)'
                : 'Manual',
              {
                tipeIndikator: isKeuanganPilar ? 'data_terakhir' : 'akumulatif',
                targetTahunanOverride: isKeuanganPilar ? 100 : undefined,
                convertKeuangan: isKeuanganPilar,
              }
            )
          );
        }
      });
    }

    if (builtItems.length === 0 && childRefs.length > 0) {
      const fallbackChildren = childRefs
        .map((c) => byNodeKey.get(`${c.level}__${c.refId}`))
        .filter((n): n is ComputedRealisasiRow => Boolean(n));
      fallbackChildren.forEach((n) => {
        builtItems.push(
          buildTreeNodeBreakdown(n.key, n.nama, 1, [n], n.kode, {
            useAngkaTerbanyak25Rule: formula === 'khusus_adm_keuangan',
            cap100,
            ignoreZeroTarget: ignoreZero,
          })
        );
      });
    }

    breakdownItems = builtItems;
    const agg = resolveWeightedBreakdown(
      breakdownItems,
      cap100,
      ignoreZero,
      tipeIndikator
    );
    rawRealTw = [...agg.rawRealTw];
    rawRealSdTw = [...agg.rawRealSdTw];

    // Terapkan override manual per TW jika diisi pengguna
    const manualOverrides = record?.nilaiTunggalTw;
    if (manualOverrides && manualOverrides.some((v) => v !== null && v !== undefined)) {
      for (let q = 0; q < 4; q++) {
        const ov = manualOverrides[q];
        if (ov !== null && ov !== undefined && !Number.isNaN(ov)) {
          rawRealTw[q] = ov;
          if (tipeIndikator === 'data_terakhir') {
            rawRealSdTw[q] = ov;
          }
        }
      }
      if (tipeIndikator !== 'data_terakhir') {
        const recomputedSd = computeRealisasiSdTriwulanRaw(
          tipeIndikator,
          rawRealTw
        );
        for (let q = 0; q < 4; q++) {
          if (recomputedSd[q] !== null) {
            rawRealSdTw[q] = recomputedSd[q];
          }
        }
      }
    }
    rawRealTahunan = getLastNonNull(rawRealSdTw);

    formulaSourceSummary =
      formula === 'khusus_keselarasan'
        ? `${breakdownItems.length} Pilar Keselarasan`
        : `${breakdownItems.filter((b) => !ignoreZero || b.targetTahunan > 0).length} Sub Keg. Adm. Keuangan`;
  }

  const realTw = rawRealTw.map((v) => (v === null ? null : roundClean(v))) as [
    number | null,
    number | null,
    number | null,
    number | null,
  ];
  const realSdTw = rawRealSdTw.map((v) =>
    v === null ? null : roundClean(v)
  ) as [number | null, number | null, number | null, number | null];
  const realTahunan =
    rawRealTahunan === null ? null : roundClean(rawRealTahunan);

  const rawCapTw: [number | null, number | null, number | null, number | null] =
    [
      computeCapaianPercentRaw(rawRealTw[0], targetTw[0]),
      computeCapaianPercentRaw(rawRealTw[1], targetTw[1]),
      computeCapaianPercentRaw(rawRealTw[2], targetTw[2]),
      computeCapaianPercentRaw(rawRealTw[3], targetTw[3]),
    ];

  const rawCapSdTw: [
    number | null,
    number | null,
    number | null,
    number | null,
  ] = [
    computeCapaianPercentRaw(rawRealSdTw[0], targetSdTw[0]),
    computeCapaianPercentRaw(rawRealSdTw[1], targetSdTw[1]),
    computeCapaianPercentRaw(rawRealSdTw[2], targetSdTw[2]),
    computeCapaianPercentRaw(rawRealSdTw[3], targetSdTw[3]),
  ];

  const rawCapTahunan = computeCapaianPercentRaw(
    rawRealTahunan,
    targetTahunan
  );

  const capTw = rawCapTw.map((v) => (v === null ? null : roundClean(v))) as [
    number | null,
    number | null,
    number | null,
    number | null,
  ];
  const capSdTw = rawCapSdTw.map((v) =>
    v === null ? null : roundClean(v)
  ) as [number | null, number | null, number | null, number | null];
  const capTahunan = rawCapTahunan === null ? null : roundClean(rawCapTahunan);

  return {
    formula,
    tipeIndikator,
    targetTw,
    targetSdTw,
    realTw,
    realSdTw,
    capTw,
    capSdTw,
    realTahunan,
    capTahunan,
    rawRealTw,
    rawRealSdTw,
    rawCapTw,
    rawCapSdTw,
    rawRealTahunan,
    rawCapTahunan,
    breakdownItems,
    formulaSourceSummary,
  };
}

export function computeAllRealisasiRows(
  params: ComputeAllRealisasiParams
): ComputedRealisasiCollection {
  const {
    selectedYear,
    tahapan,
    tujuans = [],
    programs,
    renjaState,
    renaksiState,
    angkasState,
    realisasiState,
    bidangList,
    pegawaiList,
  } = params;

  const activeRenjaMap =
    tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;
  const activeMetaMap =
    (tahapan === 'Penetapan'
      ? renjaState.metaPenetapan
      : renjaState.metaPerubahan) || {};
  const activeRenaksiMap =
    tahapan === 'Penetapan'
      ? renaksiState.penetapan
      : renaksiState.perubahan;

  const resolvePegawaiNames = (nips: string[]): string[] =>
    nips
      .map((nip) => {
        const norm = normalizeNipKey(nip);
        if (!norm) return '';
        return (
          pegawaiList.find((p) => normalizeNipKey(p.nip) === norm)?.nama || ''
        );
      })
      .filter(Boolean);

  // Kumpulkan descriptor untuk masing-masing level aktif secara mandiri (berdasarkan isActive atau pagu/target > 0)
  const subDescriptors: NodeDraftDescriptor[] = [];
  const kegDescriptors: NodeDraftDescriptor[] = [];
  const progDescriptors: NodeDraftDescriptor[] = [];
  const sasDescriptors: NodeDraftDescriptor[] = [];
  const tujDescriptors: NodeDraftDescriptor[] = [];

  const paguByProgramKode = new Map<string, number>();
  const activeIndProgRefsByProgramKode = new Map<
    string,
    { level: RenaksiLevelType; refId: string }[]
  >();
  let totalRenstraSubCount = 0;

  programs.forEach((prog) => {
    let paguProg = 0;
    const activeKegRefsByInd = new Map<
      string,
      { level: RenaksiLevelType; refId: string }[]
    >();

    prog.indikatorList.forEach((ind) => {
      const kegRefs: { level: RenaksiLevelType; refId: string }[] = [];

      ind.kegiatans.forEach((keg) => {
        const activeSubRefs: { level: RenaksiLevelType; refId: string }[] = [];
        let paguKeg = 0;

        keg.subkegiatans.forEach((sub) => {
          totalRenstraSubCount += 1;
          const rKey = makeRenjaRecordKey(selectedYear, sub.kode);
          const rec = activeRenjaMap[rKey];
          const pagu = rec?.pagu || 0;
          const nips =
            rec?.pengampuNips && rec.pengampuNips.length > 0
              ? rec.pengampuNips
              : rec?.pengampuNip
              ? [rec.pengampuNip]
              : [];
          const isSubActive =
            rec?.isActive !== undefined
              ? rec.isActive
              : pagu > 0 || Number(rec?.target || 0) > 0 || nips.length > 0;
          if (!isSubActive) return;

          paguKeg += pagu;
          activeSubRefs.push({ level: 'subkegiatan', refId: sub.kode });

          subDescriptors.push({
            level: 'subkegiatan',
            refId: sub.kode,
            kode: sub.kode,
            nama: rec?.nama || sub.nama,
            outcomeOutput:
              rec?.outputSubkegiatan || sub.outcomeOutput || rec?.nama || sub.nama,
            outputSubkegiatan:
              rec?.outputSubkegiatan || sub.outcomeOutput || rec?.nama || sub.nama,
            parentLabel: keg.nama,
            indikator: rec?.indikator || sub.indikator,
            satuan: rec?.satuan || sub.satuan,
            targetTahunan: Number(rec?.target) || 0,
            paguTahunan: pagu,
            bidangId: rec?.bidangId || '',
            pengampuNips: nips,
            formula: rec?.formula,
            detailFormula: rec?.detailFormula,
            tipeCapaian: rec?.tipeCapaian,
            sumberData: rec?.sumberData,
            rasioLabelPembilang: rec?.rasioLabelPembilang,
            rasioLabelPenyebut: rec?.rasioLabelPenyebut,
            childRefs: [],
          });
        });

        paguProg += paguKeg;
        const kegMeta =
          activeMetaMap[makeRenjaMetaKey(selectedYear, 'kegiatan', keg.kode)];
        const isKegActive =
          kegMeta?.isActive !== undefined
            ? kegMeta.isActive
            : paguKeg > 0 ||
              Number(kegMeta?.target || 0) > 0 ||
              (kegMeta?.pengampuNips?.length || 0) > 0;
        if (!isKegActive) return;

        kegRefs.push({ level: 'kegiatan', refId: keg.kode });

        kegDescriptors.push({
          level: 'kegiatan',
          refId: keg.kode,
          kode: keg.kode,
          nama: keg.nama,
          outcomeOutput: keg.outcomeOutput || keg.nama,
          parentLabel: prog.nama,
          indikator: keg.indikator,
          satuan: kegMeta?.satuan || keg.satuan,
          targetTahunan: Number(kegMeta?.target) || 0,
          paguTahunan: paguKeg,
          bidangId: kegMeta?.bidangId || '',
          pengampuNips: kegMeta?.pengampuNips || [],
          formula: kegMeta?.formula,
          detailFormula: kegMeta?.detailFormula,
          tipeCapaian: kegMeta?.tipeCapaian,
          sumberData: kegMeta?.sumberData,
          rasioLabelPembilang: kegMeta?.rasioLabelPembilang,
          rasioLabelPenyebut: kegMeta?.rasioLabelPenyebut,
          childRefs: activeSubRefs,
        });
      });

      activeKegRefsByInd.set(ind.id, kegRefs);
    });

    paguByProgramKode.set(prog.kode, paguProg);

    const progIndRefs: { level: RenaksiLevelType; refId: string }[] = [];
    prog.indikatorList.forEach((ind, idx) => {
      const indMeta =
        activeMetaMap[
          makeRenjaMetaKey(selectedYear, 'indikator_program', ind.id)
        ];
      const isProgIndActive =
        indMeta?.isActive !== undefined
          ? indMeta.isActive
          : paguProg > 0 ||
            Number(indMeta?.target || 0) > 0 ||
            (indMeta?.pengampuNips?.length || 0) > 0;
      if (!isProgIndActive) return;

      progIndRefs.push({ level: 'indikator_program', refId: ind.id });

      progDescriptors.push({
        level: 'indikator_program',
        refId: ind.id,
        kode: `${prog.kode} · Indikator #${idx + 1}`,
        nama: prog.nama,
        outcomeOutput: prog.outcome || prog.nama,
        indikator: ind.nama,
        satuan: indMeta?.satuan || ind.satuan,
        targetTahunan: Number(indMeta?.target) || 0,
        paguTahunan: paguProg,
        bidangId: indMeta?.bidangId || '',
        pengampuNips: indMeta?.pengampuNips || [],
        formula: indMeta?.formula,
        detailFormula: indMeta?.detailFormula,
        tipeCapaian: indMeta?.tipeCapaian,
        sumberData: indMeta?.sumberData,
        rasioLabelPembilang: indMeta?.rasioLabelPembilang,
        rasioLabelPenyebut: indMeta?.rasioLabelPenyebut,
        childRefs: activeKegRefsByInd.get(ind.id) || [],
      });
    });

    activeIndProgRefsByProgramKode.set(prog.kode, progIndRefs);
  });

  const countKegiatanYearVsRenstra = (
    yr: number
  ): { dpaCount: number; sesuaiCount: number } => {
    const renstraKegSet = new Set<string>();
    const activeKegSet = new Set<string>();
    programs.forEach((prog) => {
      prog.indikatorList.forEach((ind) => {
        ind.kegiatans.forEach((keg) => {
          renstraKegSet.add(keg.kode);
          const kMeta = activeMetaMap[makeRenjaMetaKey(yr, 'kegiatan', keg.kode)];
          const hasActiveSub = keg.subkegiatans.some((sub) => {
            const sRec = activeRenjaMap[makeRenjaRecordKey(yr, sub.kode)];
            if (!sRec) return false;
            const nips =
              sRec.pengampuNips && sRec.pengampuNips.length > 0
                ? sRec.pengampuNips
                : sRec.pengampuNip
                ? [sRec.pengampuNip]
                : [];
            return sRec.isActive !== undefined
              ? sRec.isActive
              : (sRec.pagu || 0) > 0 ||
                  Number(sRec.target || 0) > 0 ||
                  nips.length > 0;
          });
          const isKegActive =
            kMeta?.isActive !== undefined
              ? kMeta.isActive
              : hasActiveSub ||
                Number(kMeta?.target || 0) > 0 ||
                (kMeta?.pengampuNips?.length || 0) > 0;
          if (isKegActive) {
            activeKegSet.add(keg.kode);
          }
        });
      });
    });
    const renstraTotal = renstraKegSet.size;
    if (activeKegSet.size > 0) {
      return {
        dpaCount: activeKegSet.size,
        sesuaiCount: activeKegSet.size,
      };
    }
    return {
      dpaCount: renstraTotal,
      sesuaiCount: renstraTotal,
    };
  };

  const keselarasanTahunN = countKegiatanYearVsRenstra(selectedYear);
  const keselarasanTahunN1 = countKegiatanYearVsRenstra(selectedYear + 1);

  const yearBudgetMonthRecords = Object.values(
    realisasiState.anggaranBulanan || {}
  ).filter((r) => r && r.year === selectedYear);

  const sumAngkasBucketSdMonth = (
    bucket: Record<string, AngkasRecord> | undefined,
    maxMonth: number
  ): number => {
    if (!bucket) return 0;
    let total = 0;
    Object.values(bucket).forEach((rec) => {
      if (!rec || rec.year !== selectedYear || !Array.isArray(rec.months)) return;
      for (let m = 0; m < maxMonth && m < rec.months.length; m++) {
        total += Number(rec.months[m]) || 0;
      }
    });
    return total;
  };

  const autoKeuanganSerapanSdTw: [
    number | null,
    number | null,
    number | null,
    number | null,
  ] = [null, null, null, null];
  const autoKeuanganAngkasSdTw: [
    number | null,
    number | null,
    number | null,
    number | null,
  ] = [null, null, null, null];
  const autoKeuanganRealSdTw: [
    number | null,
    number | null,
    number | null,
    number | null,
  ] = [null, null, null, null];

  for (let q = 0; q < 4; q++) {
    const minQMonth = q * 3 + 1;
    const maxQMonth = (q + 1) * 3;
    const hasMonthInQuarter = yearBudgetMonthRecords.some(
      (r) => r.month >= minQMonth && r.month <= maxQMonth
    );
    const angkasBucket =
      q < 2 ? angkasState?.penetapan : angkasState?.perubahan;
    const angkasSd = sumAngkasBucketSdMonth(angkasBucket, maxQMonth);
    const realKeuSd = yearBudgetMonthRecords
      .filter((r) => r.month <= maxQMonth)
      .reduce(
        (sum, r) =>
          sum +
          (r.items || []).reduce(
            (sItem, it) => sItem + (Number(it.nilaiRealisasi) || 0),
            0
          ),
        0
      );

    if (hasMonthInQuarter && angkasSd > 0) {
      autoKeuanganAngkasSdTw[q] = angkasSd;
      autoKeuanganRealSdTw[q] = realKeuSd;
      autoKeuanganSerapanSdTw[q] = (realKeuSd / angkasSd) * 100;
    }
  }

  const keselarasanContext: KeselarasanContext = {
    totalRenstraSubCount,
    activeRenjaSubCount: subDescriptors.length,
    selectedYear,
    defaultDpaTahunN: keselarasanTahunN.dpaCount,
    defaultSesuaiTahunN: keselarasanTahunN.sesuaiCount,
    defaultDpaTahunN1: keselarasanTahunN1.dpaCount,
    defaultSesuaiTahunN1: keselarasanTahunN1.sesuaiCount,
    autoKeuanganSerapanSdTw,
    autoKeuanganAngkasSdTw,
    autoKeuanganRealSdTw,
  };

  const sumUniqueProgramKodesPagu = (kodes: string[]) =>
    Array.from(new Set(kodes)).reduce(
      (sum, k) => sum + (paguByProgramKode.get(k) || 0),
      0
    );

  tujuans.forEach((tuj) => {
    tuj.indikatorList.forEach((indTuj, tIdx) => {
      const allKodes = indTuj.sasarans.flatMap((s) =>
        s.indikatorList.flatMap((is) => is.programKodes || [])
      );
      const paguTuj = sumUniqueProgramKodesPagu(allKodes);

      const activeSasRefs: { level: RenaksiLevelType; refId: string }[] = [];

      indTuj.sasarans.forEach((sas) => {
        sas.indikatorList.forEach((indSas, sIdx) => {
          const paguSas = sumUniqueProgramKodesPagu(
            indSas.programKodes || []
          );
          const sasMeta =
            activeMetaMap[
              makeRenjaMetaKey(selectedYear, 'indikator_sasaran', indSas.id)
            ];
          const isSasActive =
            sasMeta?.isActive !== undefined
              ? sasMeta.isActive
              : paguSas > 0 ||
                Number(sasMeta?.target || 0) > 0 ||
                (sasMeta?.pengampuNips?.length || 0) > 0;
          if (!isSasActive) return;

          activeSasRefs.push({ level: 'indikator_sasaran', refId: indSas.id });

          const childIndProgs = Array.from(
            new Set(indSas.programKodes || [])
          ).flatMap((pKode) => activeIndProgRefsByProgramKode.get(pKode) || []);

          sasDescriptors.push({
            level: 'indikator_sasaran',
            refId: indSas.id,
            kode: `${sas.kode} · ${indSas.isIKU ? 'IKU' : 'Indikator'} #${
              sIdx + 1
            }`,
            nama: sas.nama,
            parentLabel: `Tujuan ${tuj.kode}`,
            indikator: indSas.nama,
            satuan: sasMeta?.satuan || indSas.satuan,
            targetTahunan: Number(sasMeta?.target) || 0,
            paguTahunan: paguSas,
            bidangId: sasMeta?.bidangId || '',
            pengampuNips: sasMeta?.pengampuNips || [],
            formula: sasMeta?.formula,
            detailFormula: sasMeta?.detailFormula,
            tipeCapaian: sasMeta?.tipeCapaian,
            sumberData: sasMeta?.sumberData,
            rasioLabelPembilang: sasMeta?.rasioLabelPembilang,
            rasioLabelPenyebut: sasMeta?.rasioLabelPenyebut,
            childRefs: childIndProgs,
          });
        });
      });

      const tujMeta =
        activeMetaMap[
          makeRenjaMetaKey(selectedYear, 'indikator_tujuan', indTuj.id)
        ];
      const isTujActive =
        tujMeta?.isActive !== undefined
          ? tujMeta.isActive
          : paguTuj > 0 ||
            Number(tujMeta?.target || 0) > 0 ||
            (tujMeta?.pengampuNips?.length || 0) > 0;
      if (!isTujActive) return;

      tujDescriptors.push({
        level: 'indikator_tujuan',
        refId: indTuj.id,
        kode: `${tuj.kode} · Indikator #${tIdx + 1}`,
        nama: tuj.nama,
        indikator: indTuj.nama,
        satuan: tujMeta?.satuan || indTuj.satuan,
        targetTahunan: Number(tujMeta?.target) || 0,
        paguTahunan: paguTuj,
        bidangId: tujMeta?.bidangId || '',
        pengampuNips: tujMeta?.pengampuNips || [],
        formula: tujMeta?.formula,
        detailFormula: tujMeta?.detailFormula,
        tipeCapaian: tujMeta?.tipeCapaian,
        sumberData: tujMeta?.sumberData,
        rasioLabelPembilang: tujMeta?.rasioLabelPembilang,
        rasioLabelPenyebut: tujMeta?.rasioLabelPenyebut,
        childRefs: activeSasRefs,
      });
    });
  });

  const byNodeKey = new Map<string, ComputedRealisasiRow>();

  const getExistingRecord = (level: RenaksiLevelType, refId: string) => {
    const key = makeRealisasiKey(selectedYear, level, refId);
    return tahapan === 'Perubahan'
      ? realisasiState.kinerjaPerubahan[key] ??
          realisasiState.kinerjaPenetapan[key]
      : realisasiState.kinerjaPenetapan[key] ??
          realisasiState.kinerjaPerubahan[key];
  };

  const evaluateDescriptor = (
    desc: NodeDraftDescriptor
  ): ComputedRealisasiRow => {
    const key = makeRealisasiKey(selectedYear, desc.level, desc.refId);
    // Input realisasi (TW I-IV) tunggal untuk Penetapan & Perubahan; capaian mengikuti target tahapan
    const existingRecord = getExistingRecord(desc.level, desc.refId);
    const renaksiRec =
      activeRenaksiMap[makeRenaksiKey(selectedYear, desc.level, desc.refId)];

    const hasRenaksi = Boolean(renaksiRec);
    const baseTipe: RenaksiTipeIndikator =
      renaksiRec?.tipeIndikator ||
      inferDefaultTipeIndikator(desc.satuan, desc.level, desc.refId);

    const fallbackTargets = autoDistributeTargetToTriwulan(
      existingRecord?.tipeIndikatorOverride || baseTipe,
      desc.targetTahunan
    );
    const targetTw: [number, number, number, number] = renaksiRec
      ? [
          Number(renaksiRec.tw1) || 0,
          Number(renaksiRec.tw2) || 0,
          Number(renaksiRec.tw3) || 0,
          Number(renaksiRec.tw4) || 0,
        ]
      : [
          fallbackTargets.tw1,
          fallbackTargets.tw2,
          fallbackTargets.tw3,
          fallbackTargets.tw4,
        ];

    const metrics = computeMetricsFromRecord({
      level: desc.level,
      refId: desc.refId,
      indikatorNama: desc.indikator,
      targetTahunan: desc.targetTahunan,
      targetTw,
      baseTipeIndikator: baseTipe,
      childRefs: desc.childRefs,
      record: existingRecord,
      renjaFormula: desc.formula,
      renjaPembilang: desc.rasioLabelPembilang,
      renjaPenyebut: desc.rasioLabelPenyebut,
      byNodeKey,
      keselarasanContext,
    });

    const linkedBidang = desc.bidangId
      ? bidangList.find((b) => b.id === desc.bidangId)
      : undefined;

    const detailMeta = getDefaultDetailFormulaInfo(
      desc.level,
      desc.refId,
      desc.indikator,
      metrics.formula
    );
    const resolvedDetailFormula =
      desc.detailFormula && desc.detailFormula.trim() !== ''
        ? desc.detailFormula.trim()
        : detailMeta.detailFormula;
    const resolvedPembilang =
      desc.rasioLabelPembilang && desc.rasioLabelPembilang.trim() !== ''
        ? desc.rasioLabelPembilang.trim()
        : detailMeta.pembilang;
    const resolvedPenyebut =
      desc.rasioLabelPenyebut && desc.rasioLabelPenyebut.trim() !== ''
        ? desc.rasioLabelPenyebut.trim()
        : detailMeta.penyebut;

    const inferDefaultSumberData = (indikatorText: string): string => {
      const lower = (indikatorText || '').toLowerCase();
      if (lower.includes('merit')) return 'Badan Kepegawaian Negara';
      if (lower.includes('ikm') || lower.includes('kepuasan masyarakat')) {
        return 'Bagian Organisasi Setda';
      }
      if (lower.includes('sakip')) return 'Inspektorat Daerah';
      return 'BKPSDM';
    };

    const resolvedTipeCapaian =
      desc.tipeCapaian && desc.tipeCapaian.trim() !== ''
        ? desc.tipeCapaian.trim()
        : 'Semakin Tinggi Semakin Baik';
    const resolvedSumberData =
      desc.sumberData && desc.sumberData.trim() !== ''
        ? desc.sumberData.trim()
        : inferDefaultSumberData(desc.indikator);

    const row: ComputedRealisasiRow = {
      key,
      year: selectedYear,
      level: desc.level,
      refId: desc.refId,
      kode: desc.kode,
      nama: desc.nama,
      outcomeOutput: desc.outcomeOutput,
      outputSubkegiatan: desc.outputSubkegiatan,
      parentLabel: desc.parentLabel,
      indikator: desc.indikator,
      satuan: desc.satuan,
      bidangId: desc.bidangId,
      bidangNama: linkedBidang ? linkedBidang.singkatan : '',
      pengampuNips: [...desc.pengampuNips],
      pengampuNames: resolvePegawaiNames(desc.pengampuNips),
      paguTahunan: desc.paguTahunan,
      targetTahunan: desc.targetTahunan,
      tipeIndikator: metrics.tipeIndikator,
      hasRenaksi,
      formula: metrics.formula,
      formulaSourceSummary: metrics.formulaSourceSummary,
      detailFormula: resolvedDetailFormula,
      tipeCapaian: resolvedTipeCapaian,
      sumberData: resolvedSumberData,
      defaultRasioPembilang: resolvedPembilang,
      defaultRasioPenyebut: resolvedPenyebut,
      targetTw: metrics.targetTw,
      targetSdTw: metrics.targetSdTw,
      realTw: metrics.realTw,
      realSdTw: metrics.realSdTw,
      capTw: metrics.capTw,
      capSdTw: metrics.capSdTw,
      realTahunan: metrics.realTahunan,
      capTahunan: metrics.capTahunan,
      rawRealTw: metrics.rawRealTw,
      rawRealSdTw: metrics.rawRealSdTw,
      rawCapTw: metrics.rawCapTw,
      rawCapSdTw: metrics.rawCapSdTw,
      rawRealTahunan: metrics.rawRealTahunan,
      rawCapTahunan: metrics.rawCapTahunan,
      keselarasanContext:
        metrics.formula === 'khusus_keselarasan'
          ? keselarasanContext
          : undefined,
      isConfigured: Boolean(existingRecord) || metrics.realTahunan !== null,
      breakdownItems: metrics.breakdownItems,
      existingRecord,
      updatedAt: existingRecord?.updatedAt,
      updatedBy: existingRecord?.updatedBy,
      childRefs: desc.childRefs,
    };

    byNodeKey.set(`${desc.level}__${desc.refId}`, row);
    return row;
  };

  // Evaluasi bottom-up berurutan; khusus Program Keselarasan dievaluasi setelah seluruh Program Rutin & Non-Rutin
  const subkegiatanRows = subDescriptors.map(evaluateDescriptor);
  const kegiatanRows = kegDescriptors.map(evaluateDescriptor);

  const nonKeselarasanProgs: NodeDraftDescriptor[] = [];
  const keselarasanProgs: NodeDraftDescriptor[] = [];
  progDescriptors.forEach((d) => {
    const rec = getExistingRecord(d.level, d.refId);
    const f =
      rec?.formula ||
      detectDefaultRealisasiFormula(d.level, d.indikator, d.refId);
    if (f === 'khusus_keselarasan') {
      keselarasanProgs.push(d);
    } else {
      nonKeselarasanProgs.push(d);
    }
  });
  nonKeselarasanProgs.forEach(evaluateDescriptor);

  if (!params._skipKeselarasanCrossTahapan && keselarasanProgs.length > 0) {
    const currentNonKeselarasanRows = nonKeselarasanProgs
      .map((d) => byNodeKey.get(`${d.level}__${d.refId}`))
      .filter((r): r is ComputedRealisasiRow => Boolean(r));
    const otherTahapan: RenjaTahapanType =
      tahapan === 'Penetapan' ? 'Perubahan' : 'Penetapan';
    const otherRes = computeAllRealisasiRows({
      ...params,
      tahapan: otherTahapan,
      _skipKeselarasanCrossTahapan: true,
    });
    keselarasanContext.otherProgByTahapan =
      tahapan === 'Penetapan'
        ? {
            penetapan: currentNonKeselarasanRows,
            perubahan: otherRes.programRows,
          }
        : {
            penetapan: otherRes.programRows,
            perubahan: currentNonKeselarasanRows,
          };
  }

  keselarasanProgs.forEach(evaluateDescriptor);

  const programRows = progDescriptors
    .map((d) => byNodeKey.get(`${d.level}__${d.refId}`))
    .filter((r): r is ComputedRealisasiRow => Boolean(r));
  const sasaranRows = sasDescriptors.map(evaluateDescriptor);
  const tujuanRows = tujDescriptors.map(evaluateDescriptor);

  return {
    subkegiatanRows,
    kegiatanRows,
    programRows,
    sasaranRows,
    tujuanRows,
    byNodeKey,
  };
}

export function buildEmptyRealisasiDatabase(): RealisasiDatabaseState {
  return {
    version: 1,
    lastUpdated: new Date().toISOString(),
    kinerjaPenetapan: {},
    kinerjaPerubahan: {},
  };
}

export function loadRealisasiFromStorage(): RealisasiDatabaseState {
  if (typeof window === 'undefined') {
    return buildEmptyRealisasiDatabase();
  }
  try {
    const raw = localStorage.getItem(REALISASI_STORAGE_KEY);
    if (!raw) {
      return buildEmptyRealisasiDatabase();
    }
    const parsed = JSON.parse(raw) as RealisasiDatabaseState;
    if (parsed && parsed.kinerjaPenetapan && parsed.kinerjaPerubahan) {
      return parsed;
    }
    return buildEmptyRealisasiDatabase();
  } catch {
    return buildEmptyRealisasiDatabase();
  }
}

export function saveRealisasiToStorage(state: RealisasiDatabaseState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(REALISASI_STORAGE_KEY, JSON.stringify(state));
    void saveToDiskDatabase({ realisasiState: state });
  } catch (err) {
    console.error('Failed saving Realisasi state:', err);
  }
}

export function resetRealisasiStorage(): RealisasiDatabaseState {
  const empty = buildEmptyRealisasiDatabase();
  saveRealisasiToStorage(empty);
  return empty;
}
