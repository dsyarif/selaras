/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MasterPegawai } from '../types/master';
import {
  P3kpwPeriodeType,
  RenaksiTipeIndikator,
  RenjaTahapanType,
  UraianTugasDatabaseState,
  UraianTugasPeriodeMode,
  UraianTugasRecord,
  UraianTugasStartQuarter,
} from '../types/renstra';
import { saveToDiskDatabase } from './diskStorage';
import { calculateSdTriwulan } from './renaksiData';
import {
  computeCapaianPercent,
  computeRealisasiSdTriwulan,
  getLastNonNull,
  roundClean,
} from './realisasiData';

export const URAIAN_TUGAS_STORAGE_KEY = 'sim_uraian_tugas_v1';

export type QuarterlyNullableTuple = [
  number | null,
  number | null,
  number | null,
  number | null,
];

export interface UraianTugasQuarterSlot {
  slotIndex: 0 | 1 | 2 | 3;
  quarter: 1 | 2 | 3 | 4;
  roman: 'I' | 'II' | 'III' | 'IV';
  year: number;
  label: string;
  compactLabel: string;
  isNextYear: boolean;
}

export interface UraianTugasYearBreakdown {
  year: number;
  slotIndices: number[];
  target: number;
  realisasi: number | null;
  capaian: number | null;
}

export interface UraianTugasMemberMetrics {
  nip: string;
  nama: string;
  jabatan: string;
  statusKepegawaian?: MasterPegawai['statusKepegawaian'];
  realTw: QuarterlyNullableTuple;
  realSdTw: QuarterlyNullableTuple;
  capTw: QuarterlyNullableTuple;
  capSdTw: QuarterlyNullableTuple;
  realTahunan: number | null;
  capTahunan: number | null;
  yearBreakdowns: Record<number, UraianTugasYearBreakdown>;
}

export interface ComputedUraianTugasMetrics {
  isP3kpw: boolean;
  isLintasTahun: boolean;
  p3kpwPeriode?: P3kpwPeriodeType;
  periodeLabel: string;
  periodKey: string;
  quarterSlots: [
    UraianTugasQuarterSlot,
    UraianTugasQuarterSlot,
    UraianTugasQuarterSlot,
    UraianTugasQuarterSlot,
  ];
  startYear: number;
  endYear: number;
  targetPeriodeTotal: number;
  targetSdTw: [number, number, number, number];
  realTw: QuarterlyNullableTuple;
  realSdTw: QuarterlyNullableTuple;
  capTw: QuarterlyNullableTuple;
  capSdTw: QuarterlyNullableTuple;
  realTahunan: number | null;
  capTahunan: number | null;
  yearBreakdowns: Record<number, UraianTugasYearBreakdown>;
  memberMetrics: UraianTugasMemberMetrics[];
}

const QUARTER_ROMANS: Record<1 | 2 | 3 | 4, 'I' | 'II' | 'III' | 'IV'> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
};

export function isP3kpwRecord(
  record: Pick<UraianTugasRecord, 'periodeMode'>
): boolean {
  return (
    record.periodeMode === 'p3kpw' ||
    record.periodeMode === 'p3kpw_lintas_tahun'
  );
}

export function isP3kpwLintasTahunRecord(
  record: Pick<UraianTugasRecord, 'periodeMode'>
): boolean {
  return isP3kpwRecord(record);
}

export function getP3kpwPeriodeType(
  record: Pick<UraianTugasRecord, 'p3kpwPeriode'>
): P3kpwPeriodeType {
  return record.p3kpwPeriode === 'okt_des' ? 'okt_des' : 'jan_sep';
}

export function getP3kpwPeriodeLabel(p: P3kpwPeriodeType): string {
  return p === 'okt_des' ? 'OKT - DES' : 'JAN - SEP';
}

export function getP3kpwActiveQuarterIndices(p: P3kpwPeriodeType): number[] {
  return p === 'okt_des' ? [3] : [0, 1, 2];
}

export function matchesUraianTugasTahapan(
  record: Pick<UraianTugasRecord, 'periodeMode' | 'tahapan'>,
  tahapan: RenjaTahapanType
): boolean {
  if (isP3kpwRecord(record)) {
    return true;
  }
  return (record.tahapan || 'Penetapan') === tahapan;
}

export function sortUraianTugasByUrutan(
  items: UraianTugasRecord[]
): UraianTugasRecord[] {
  return items
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      const ua =
        typeof a.item.urutan === 'number' && Number.isFinite(a.item.urutan)
          ? a.item.urutan
          : Number.MAX_SAFE_INTEGER;
      const ub =
        typeof b.item.urutan === 'number' && Number.isFinite(b.item.urutan)
          ? b.item.urutan
          : Number.MAX_SAFE_INTEGER;
      if (ua !== ub) return ua - ub;
      return a.idx - b.idx;
    })
    .map((entry) => entry.item);
}

export function normalizeUraianTugasState(
  state: UraianTugasDatabaseState
): UraianTugasDatabaseState {
  const rawItems = Array.isArray(state.items) ? state.items : [];
  const existingIds = new Set(rawItems.map((it) => it.id));
  const needsPerubahanMigration = (state.version || 1) < 2;
  const normalized: UraianTugasRecord[] = [];

  for (const raw of rawItems) {
    if (!raw) continue;
    const isP3 = isP3kpwRecord(raw);
    if (isP3) {
      const p3Periode = getP3kpwPeriodeType(raw);
      normalized.push({
        ...raw,
        periodeMode: 'p3kpw',
        tahapan: 'Penetapan',
        p3kpwPeriode: p3Periode,
        realisasiMode: 'sama_semua',
        pengampuNips: Array.isArray(raw.pengampuNips) ? [...raw.pengampuNips] : [],
        targetTw: [
          Number(raw.targetTw?.[0]) || 0,
          Number(raw.targetTw?.[1]) || 0,
          Number(raw.targetTw?.[2]) || 0,
          Number(raw.targetTw?.[3]) || 0,
        ],
        realisasiBersamaTw: normalizeQuarterlyNullableTuple(
          raw.realisasiBersamaTw
        ),
      });
      continue;
    }

    const baseTahapan: RenjaTahapanType =
      raw.tahapan === 'Perubahan' ? 'Perubahan' : 'Penetapan';
    const baseRecord: UraianTugasRecord = {
      ...raw,
      periodeMode: 'reguler',
      tahapan: baseTahapan,
      realisasiMode: 'sama_semua',
      pengampuNips: Array.isArray(raw.pengampuNips) ? [...raw.pengampuNips] : [],
      targetTw: [
        Number(raw.targetTw?.[0]) || 0,
        Number(raw.targetTw?.[1]) || 0,
        Number(raw.targetTw?.[2]) || 0,
        Number(raw.targetTw?.[3]) || 0,
      ],
      realisasiBersamaTw: normalizeQuarterlyNullableTuple(
        raw.realisasiBersamaTw
      ),
    };
    normalized.push(baseRecord);

    if (needsPerubahanMigration && !raw.tahapan) {
      const perubahanId = `${raw.id}__perubahan`;
      if (!existingIds.has(perubahanId)) {
        existingIds.add(perubahanId);
        normalized.push({
          ...baseRecord,
          id: perubahanId,
          tahapan: 'Perubahan',
          pengampuNips: [...baseRecord.pengampuNips],
          targetTw: [...baseRecord.targetTw] as [
            number,
            number,
            number,
            number,
          ],
          realisasiBersamaTw: [...baseRecord.realisasiBersamaTw] as [
            number | null,
            number | null,
            number | null,
            number | null,
          ],
        });
      }
    }
  }

  return {
    ...state,
    version: 2,
    items: normalized,
  };
}

export function getUraianTugasStartQuarter(
  _record: Pick<UraianTugasRecord, 'periodeMode' | 'lintasTahunStartQuarter'>
): 1 | 2 | 3 | 4 {
  return 1;
}

export function getUraianTugasQuarterSlots(
  year: number,
  _periodeMode: UraianTugasPeriodeMode = 'reguler',
  _startQuarter: UraianTugasStartQuarter = 4
): [
  UraianTugasQuarterSlot,
  UraianTugasQuarterSlot,
  UraianTugasQuarterSlot,
  UraianTugasQuarterSlot,
] {
  return [1, 2, 3, 4].map((q, idx) => {
    const quarter = q as 1 | 2 | 3 | 4;
    const roman = QUARTER_ROMANS[quarter];
    return {
      slotIndex: idx as 0 | 1 | 2 | 3,
      quarter,
      roman,
      year,
      label: `TW ${roman}`,
      compactLabel: `TW ${roman}`,
      isNextYear: false,
    };
  }) as [
    UraianTugasQuarterSlot,
    UraianTugasQuarterSlot,
    UraianTugasQuarterSlot,
    UraianTugasQuarterSlot,
  ];
}

export function getUraianTugasPeriodeLabel(
  year: number,
  periodeMode: UraianTugasPeriodeMode = 'reguler',
  _startQuarter: UraianTugasStartQuarter = 4,
  p3kpwPeriode: P3kpwPeriodeType = 'jan_sep'
): string {
  if (periodeMode === 'p3kpw' || periodeMode === 'p3kpw_lintas_tahun') {
    return `${getP3kpwPeriodeLabel(p3kpwPeriode)} ${year}`;
  }
  return `JAN - DES ${year}`;
}

export function getUraianTugasPeriodKey(
  record: Pick<UraianTugasRecord, 'year' | 'periodeMode' | 'p3kpwPeriode'>
): string {
  if (isP3kpwRecord(record)) {
    return `p3kpw__${record.year}__${getP3kpwPeriodeType(record)}`;
  }
  return `reguler__${record.year}`;
}

/**
 * Menentukan apakah sebuah Uraian Tugas tampil pada `selectedYear` di topbar.
 */
export function matchesUraianTugasYear(
  record: Pick<UraianTugasRecord, 'year' | 'periodeMode'>,
  selectedYear: number
): boolean {
  return record.year === selectedYear;
}

export function getTargetTotalFromQuarters(
  tipeIndikator: RenaksiTipeIndikator,
  targetTw: [number, number, number, number],
  p3kpwPeriode?: P3kpwPeriodeType
): number {
  if (p3kpwPeriode === 'okt_des') {
    return roundClean(Number(targetTw[3]) || 0);
  }
  if (p3kpwPeriode === 'jan_sep') {
    return calculateSdTriwulan(
      tipeIndikator,
      targetTw[0],
      targetTw[1],
      targetTw[2],
      0
    ).sdTw3;
  }
  return calculateSdTriwulan(
    tipeIndikator,
    targetTw[0],
    targetTw[1],
    targetTw[2],
    targetTw[3]
  ).sdTw4;
}

export function createEmptyUraianTugasState(): UraianTugasDatabaseState {
  return {
    version: 2,
    lastUpdated: new Date().toISOString(),
    items: [],
  };
}

export function normalizeQuarterlyNullableTuple(
  input?: (number | null)[] | null
): QuarterlyNullableTuple {
  const arr = Array.isArray(input) ? input : [];
  const toVal = (idx: number): number | null => {
    const raw = arr[idx];
    if (raw === null || raw === undefined || Number.isNaN(Number(raw))) {
      return null;
    }
    return Number(raw);
  };
  return [toVal(0), toVal(1), toVal(2), toVal(3)];
}

export function loadUraianTugasFromStorage(): UraianTugasDatabaseState {
  try {
    const raw = localStorage.getItem(URAIAN_TUGAS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UraianTugasDatabaseState;
      if (parsed && Array.isArray(parsed.items)) {
        return normalizeUraianTugasState(parsed);
      }
    }
  } catch {
    // Abaikan jika gagal membaca localStorage
  }
  return createEmptyUraianTugasState();
}

export function saveUraianTugasToStorage(state: UraianTugasDatabaseState): void {
  const normalized = normalizeUraianTugasState(state);
  const payload: UraianTugasDatabaseState = {
    ...normalized,
    version: 2,
    lastUpdated: new Date().toISOString(),
  };
  try {
    localStorage.setItem(URAIAN_TUGAS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Abaikan jika kuota localStorage penuh
  }
  void saveToDiskDatabase({ uraianTugasState: payload });
}

function averageNonNull(values: (number | null)[]): number | null {
  const valid = values.filter(
    (v): v is number => v !== null && !Number.isNaN(v)
  );
  if (valid.length === 0) return null;
  const sum = valid.reduce((acc, v) => acc + v, 0);
  return roundClean(sum / valid.length);
}

function aggregateNumericSeries(
  tipeIndikator: RenaksiTipeIndikator,
  values: number[]
): number {
  if (values.length === 0) return 0;
  if (tipeIndikator === 'akumulatif') {
    return roundClean(values.reduce((acc, v) => acc + (Number(v) || 0), 0));
  }
  if (tipeIndikator === 'data_terakhir') {
    return roundClean(Number(values[values.length - 1]) || 0);
  }
  // angka_terbanyak
  return roundClean(Math.max(...values.map((v) => Number(v) || 0)));
}

function aggregateNullableSeries(
  tipeIndikator: RenaksiTipeIndikator,
  values: (number | null)[]
): number | null {
  const valid = values.filter(
    (v): v is number => v !== null && v !== undefined && !Number.isNaN(v)
  );
  if (valid.length === 0) return null;
  if (tipeIndikator === 'akumulatif') {
    return roundClean(valid.reduce((acc, v) => acc + v, 0));
  }
  if (tipeIndikator === 'data_terakhir') {
    return roundClean(valid[valid.length - 1]);
  }
  return roundClean(Math.max(...valid));
}

function computeYearBreakdownsForSeries(
  tipeIndikator: RenaksiTipeIndikator,
  quarterSlots: UraianTugasQuarterSlot[],
  targetTw: [number, number, number, number],
  realTw: QuarterlyNullableTuple
): Record<number, UraianTugasYearBreakdown> {
  const grouped = new Map<number, number[]>();
  quarterSlots.forEach((slot) => {
    const existing = grouped.get(slot.year) || [];
    existing.push(slot.slotIndex);
    grouped.set(slot.year, existing);
  });

  const result: Record<number, UraianTugasYearBreakdown> = {};
  grouped.forEach((slotIndices, year) => {
    const targets = slotIndices.map((idx) => targetTw[idx]);
    const reals = slotIndices.map((idx) => realTw[idx]);
    const target = aggregateNumericSeries(tipeIndikator, targets);
    const realisasi = aggregateNullableSeries(tipeIndikator, reals);
    const capaian = computeCapaianPercent(realisasi, target);
    result[year] = {
      year,
      slotIndices,
      target,
      realisasi,
      capaian,
    };
  });

  return result;
}

function computeSingleSeriesMetrics(
  record: UraianTugasRecord,
  quarterSlots: UraianTugasQuarterSlot[],
  targetSdTw: [number, number, number, number],
  targetPeriodeTotal: number,
  realTw: QuarterlyNullableTuple
): {
  realTw: QuarterlyNullableTuple;
  realSdTw: QuarterlyNullableTuple;
  capTw: QuarterlyNullableTuple;
  capSdTw: QuarterlyNullableTuple;
  realTahunan: number | null;
  capTahunan: number | null;
  yearBreakdowns: Record<number, UraianTugasYearBreakdown>;
} {
  const realSdTw = computeRealisasiSdTriwulan(record.tipeIndikator, realTw);
  const capTw: QuarterlyNullableTuple = [
    computeCapaianPercent(realTw[0], record.targetTw[0]),
    computeCapaianPercent(realTw[1], record.targetTw[1]),
    computeCapaianPercent(realTw[2], record.targetTw[2]),
    computeCapaianPercent(realTw[3], record.targetTw[3]),
  ];
  const capSdTw: QuarterlyNullableTuple = [
    computeCapaianPercent(realSdTw[0], targetSdTw[0]),
    computeCapaianPercent(realSdTw[1], targetSdTw[1]),
    computeCapaianPercent(realSdTw[2], targetSdTw[2]),
    computeCapaianPercent(realSdTw[3], targetSdTw[3]),
  ];
  const realTahunan = getLastNonNull(realSdTw);
  const capTahunan = computeCapaianPercent(realTahunan, targetPeriodeTotal);
  const yearBreakdowns = computeYearBreakdownsForSeries(
    record.tipeIndikator,
    quarterSlots,
    record.targetTw,
    realTw
  );

  return {
    realTw,
    realSdTw,
    capTw,
    capSdTw,
    realTahunan,
    capTahunan,
    yearBreakdowns,
  };
}

/**
 * Menghitung realisasi & capaian s.d. TW I..IV serta capaian periode penuh.
 * Untuk P3KPW dalam tahun yang sama:
 * - JAN - SEP memakai TW I-III (indeks 0, 1, 2)
 * - OKT - DES memakai TW IV (indeks 3)
 */
export function computeUraianTugasMetrics(
  record: UraianTugasRecord,
  pegawaiList: MasterPegawai[]
): ComputedUraianTugasMetrics {
  const isP3 = isP3kpwRecord(record);
  const p3kpwPeriode = isP3 ? getP3kpwPeriodeType(record) : undefined;
  const isLintasTahun = false;
  const startQuarter: UraianTugasStartQuarter = 4;
  const quarterSlots = getUraianTugasQuarterSlots(
    record.year,
    record.periodeMode || 'reguler',
    startQuarter
  );
  const periodeLabel = getUraianTugasPeriodeLabel(
    record.year,
    record.periodeMode || 'reguler',
    startQuarter,
    p3kpwPeriode || 'jan_sep'
  );
  const periodKey = getUraianTugasPeriodKey(record);
  const startYear = record.year;
  const endYear = record.year;

  const rawReal = normalizeQuarterlyNullableTuple(record.realisasiBersamaTw);

  let targetSdTw: [number, number, number, number];
  let targetPeriodeTotal: number;
  let effectiveRealTw: QuarterlyNullableTuple = rawReal;
  let effectiveRealSdTw: QuarterlyNullableTuple;
  let realTahunan: number | null;

  if (isP3 && p3kpwPeriode === 'okt_des') {
    const t4 = Number(record.targetTw?.[3] ?? record.targetTahunan ?? 0) || 0;
    targetSdTw = [0, 0, 0, t4];
    targetPeriodeTotal = t4;
    const r4 = rawReal[3];
    effectiveRealTw = [null, null, null, r4];
    effectiveRealSdTw = [null, null, null, r4];
    realTahunan = r4;
  } else if (isP3 && p3kpwPeriode === 'jan_sep') {
    const sd = calculateSdTriwulan(
      record.tipeIndikator,
      record.targetTw[0],
      record.targetTw[1],
      record.targetTw[2],
      0
    );
    targetSdTw = [sd.sdTw1, sd.sdTw2, sd.sdTw3, sd.sdTw3];
    targetPeriodeTotal = sd.sdTw3;
    effectiveRealTw = [rawReal[0], rawReal[1], rawReal[2], null];
    const rSdAll = computeRealisasiSdTriwulan(
      record.tipeIndikator,
      effectiveRealTw
    );
    effectiveRealSdTw = [rSdAll[0], rSdAll[1], rSdAll[2], null];
    realTahunan = getLastNonNull([rSdAll[0], rSdAll[1], rSdAll[2], null]);
  } else {
    const sdTargetObj = calculateSdTriwulan(
      record.tipeIndikator,
      record.targetTw[0],
      record.targetTw[1],
      record.targetTw[2],
      record.targetTw[3]
    );
    targetSdTw = [
      sdTargetObj.sdTw1,
      sdTargetObj.sdTw2,
      sdTargetObj.sdTw3,
      sdTargetObj.sdTw4,
    ];
    targetPeriodeTotal =
      Number(record.targetTahunan) || sdTargetObj.sdTw4;
    effectiveRealSdTw = computeRealisasiSdTriwulan(
      record.tipeIndikator,
      rawReal
    );
    realTahunan = getLastNonNull(effectiveRealSdTw);
  }

  const capTw: QuarterlyNullableTuple = [
    isP3 && p3kpwPeriode === 'okt_des'
      ? null
      : computeCapaianPercent(effectiveRealTw[0], record.targetTw[0]),
    isP3 && p3kpwPeriode === 'okt_des'
      ? null
      : computeCapaianPercent(effectiveRealTw[1], record.targetTw[1]),
    isP3 && p3kpwPeriode === 'okt_des'
      ? null
      : computeCapaianPercent(effectiveRealTw[2], record.targetTw[2]),
    isP3 && p3kpwPeriode === 'jan_sep'
      ? null
      : computeCapaianPercent(effectiveRealTw[3], record.targetTw[3]),
  ];

  const capSdTw: QuarterlyNullableTuple = [
    isP3 && p3kpwPeriode === 'okt_des'
      ? null
      : computeCapaianPercent(effectiveRealSdTw[0], targetSdTw[0]),
    isP3 && p3kpwPeriode === 'okt_des'
      ? null
      : computeCapaianPercent(effectiveRealSdTw[1], targetSdTw[1]),
    isP3 && p3kpwPeriode === 'okt_des'
      ? null
      : computeCapaianPercent(effectiveRealSdTw[2], targetSdTw[2]),
    isP3 && p3kpwPeriode === 'jan_sep'
      ? null
      : computeCapaianPercent(effectiveRealSdTw[3], targetSdTw[3]),
  ];

  const capTahunan = computeCapaianPercent(realTahunan, targetPeriodeTotal);
  const yearBreakdowns = computeYearBreakdownsForSeries(
    record.tipeIndikator,
    quarterSlots,
    record.targetTw,
    effectiveRealTw
  );

  const pegawaiMap = new Map<string, MasterPegawai>();
  pegawaiList.forEach((p) => pegawaiMap.set(p.nip, p));

  const pengampuNips = Array.isArray(record.pengampuNips)
    ? record.pengampuNips
    : [];

  const shared = {
    realTw: effectiveRealTw,
    realSdTw: effectiveRealSdTw,
    capTw,
    capSdTw,
    realTahunan,
    capTahunan,
    yearBreakdowns,
  };

  const memberMetrics: UraianTugasMemberMetrics[] = pengampuNips.map((nip) => {
    const peg = pegawaiMap.get(nip);
    return {
      nip,
      nama: peg?.nama || nip,
      jabatan: peg?.jabatan || '',
      statusKepegawaian: peg?.statusKepegawaian,
      ...shared,
    };
  });

  return {
    isP3kpw: isP3,
    isLintasTahun,
    p3kpwPeriode,
    periodeLabel,
    periodKey,
    quarterSlots,
    startYear,
    endYear,
    targetPeriodeTotal,
    targetSdTw,
    ...shared,
    memberMetrics,
  };
}
