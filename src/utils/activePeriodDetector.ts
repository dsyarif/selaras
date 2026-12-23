/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AngkasDatabaseState,
  LkjPeriodeType,
  PeriodeSettingsState,
  RealisasiDatabaseState,
  RenaksiDatabaseState,
  RenjaDatabaseState,
  RenjaTahapanType,
  UraianTugasDatabaseState,
} from '../types/renstra';

export interface ActivePeriodDetectionInput {
  renstraYears: number[];
  renjaState: RenjaDatabaseState;
  renaksiState: RenaksiDatabaseState;
  angkasState: AngkasDatabaseState;
  realisasiState: RealisasiDatabaseState;
  uraianTugasState: UraianTugasDatabaseState;
  periodeSettings?: PeriodeSettingsState;
  referenceYear?: number;
}

export interface DetectedActivePeriod {
  year: number;
  tahapan: RenjaTahapanType;
  tw: 1 | 2 | 3 | 4;
  lkjPeriode: LkjPeriodeType;
  hasAnyData: boolean;
}

function recordMatchesYear(key: string, recYear: number | undefined, year: number): boolean {
  if (typeof recYear === 'number') return recYear === year;
  return key.startsWith(`${year}__`);
}

function hasRenjaStageDataForYear(
  renjaState: RenjaDatabaseState,
  tahapan: RenjaTahapanType,
  year: number
): boolean {
  const bucket = tahapan === 'Perubahan' ? renjaState.perubahan : renjaState.penetapan;
  if (bucket) {
    for (const [k, rec] of Object.entries(bucket)) {
      if (!rec || !recordMatchesYear(k, rec.year, year)) continue;
      if (rec.isActive === false) continue;
      if (Number(rec.pagu) > 0 || Number(rec.target) > 0) return true;
    }
  }
  const metaBucket =
    tahapan === 'Perubahan' ? renjaState.metaPerubahan : renjaState.metaPenetapan;
  if (metaBucket) {
    for (const [k, rec] of Object.entries(metaBucket)) {
      if (!rec || !recordMatchesYear(k, rec.year, year)) continue;
      if (rec.isActive === false) continue;
      if (Number(rec.target) > 0) return true;
    }
  }
  return false;
}

function hasRenaksiStageDataForYear(
  renaksiState: RenaksiDatabaseState,
  tahapan: RenjaTahapanType,
  year: number
): boolean {
  const bucket = tahapan === 'Perubahan' ? renaksiState.perubahan : renaksiState.penetapan;
  if (!bucket) return false;
  for (const [k, rec] of Object.entries(bucket)) {
    if (!rec || !recordMatchesYear(k, rec.year, year)) continue;
    if (
      Number(rec.tw1) > 0 ||
      Number(rec.tw2) > 0 ||
      Number(rec.tw3) > 0 ||
      Number(rec.tw4) > 0
    ) {
      return true;
    }
  }
  return false;
}

function hasAngkasStageDataForYear(
  angkasState: AngkasDatabaseState,
  tahapan: RenjaTahapanType,
  year: number
): boolean {
  const bucket = tahapan === 'Perubahan' ? angkasState.perubahan : angkasState.penetapan;
  if (!bucket) return false;
  for (const [k, rec] of Object.entries(bucket)) {
    if (!rec || !recordMatchesYear(k, rec.year, year)) continue;
    if (Number(rec.total) > 0) return true;
    if (Array.isArray(rec.months) && rec.months.some((v) => Number(v) > 0)) {
      return true;
    }
  }
  return false;
}

function markFilledTwFromKinerjaRecord(
  rec: RealisasiDatabaseState['kinerjaPenetapan'][string],
  filledTw: boolean[]
): boolean {
  let any = false;
  if (Array.isArray(rec.nilaiTunggalTw)) {
    for (let i = 0; i < 4; i++) {
      const v = rec.nilaiTunggalTw[i];
      if (v !== null && v !== undefined && !Number.isNaN(Number(v))) {
        filledTw[i] = true;
        any = true;
      }
    }
  }
  if (Array.isArray(rec.rasioTw)) {
    for (let i = 0; i < 4; i++) {
      const entry = rec.rasioTw[i];
      if (
        entry &&
        ((entry.pembilang !== null && entry.pembilang !== undefined) ||
          (entry.penyebut !== null && entry.penyebut !== undefined))
      ) {
        filledTw[i] = true;
        any = true;
      }
    }
  }
  if (Array.isArray(rec.khususKomponen)) {
    for (const komp of rec.khususKomponen) {
      if (!komp || !Array.isArray(komp.manualRealTw)) continue;
      for (let i = 0; i < 4; i++) {
        const v = komp.manualRealTw[i];
        if (v !== null && v !== undefined && !Number.isNaN(Number(v))) {
          filledTw[i] = true;
          any = true;
        }
      }
    }
  }
  return any;
}

function hasRealisasiKinerjaStageDataForYear(
  realisasiState: RealisasiDatabaseState,
  tahapan: RenjaTahapanType,
  year: number
): boolean {
  const bucket =
    tahapan === 'Perubahan'
      ? realisasiState.kinerjaPerubahan
      : realisasiState.kinerjaPenetapan;
  if (!bucket) return false;
  const dummy = [false, false, false, false];
  for (const [k, rec] of Object.entries(bucket)) {
    if (!rec || !recordMatchesYear(k, rec.year, year)) continue;
    if (markFilledTwFromKinerjaRecord(rec, dummy)) {
      return true;
    }
  }
  return false;
}

function hasRealisasiAnggaranForYear(
  realisasiState: RealisasiDatabaseState,
  year: number
): boolean {
  const bulanan = realisasiState.anggaranBulanan || {};
  for (const rec of Object.values(bulanan)) {
    if (rec && rec.year === year && Array.isArray(rec.items) && rec.items.length > 0) {
      return true;
    }
  }
  return false;
}

function hasUraianTugasForYear(
  uraianTugasState: UraianTugasDatabaseState,
  year: number,
  tahapan?: RenjaTahapanType
): boolean {
  return (uraianTugasState.items || []).some((it) => {
    if (!it || it.isActive === false || it.year !== year) return false;
    if (!tahapan) return true;
    const isP3 =
      it.periodeMode === 'p3kpw' || it.periodeMode === 'p3kpw_lintas_tahun';
    if (isP3) {
      return tahapan === 'Penetapan';
    }
    return (it.tahapan || 'Penetapan') === tahapan;
  });
}

export function detectActiveTahapanForYear(
  year: number,
  renjaState: RenjaDatabaseState,
  renaksiState: RenaksiDatabaseState,
  angkasState: AngkasDatabaseState,
  realisasiState: RealisasiDatabaseState,
  periodeSettings?: PeriodeSettingsState,
  uraianTugasState?: UraianTugasDatabaseState
): RenjaTahapanType {
  const hasPerubahan =
    hasRenjaStageDataForYear(renjaState, 'Perubahan', year) ||
    hasRenaksiStageDataForYear(renaksiState, 'Perubahan', year) ||
    hasAngkasStageDataForYear(angkasState, 'Perubahan', year) ||
    hasRealisasiKinerjaStageDataForYear(realisasiState, 'Perubahan', year) ||
    (uraianTugasState
      ? hasUraianTugasForYear(uraianTugasState, year, 'Perubahan')
      : false);

  const hasPenetapan =
    hasRenjaStageDataForYear(renjaState, 'Penetapan', year) ||
    hasRenaksiStageDataForYear(renaksiState, 'Penetapan', year) ||
    hasAngkasStageDataForYear(angkasState, 'Penetapan', year) ||
    hasRealisasiKinerjaStageDataForYear(realisasiState, 'Penetapan', year) ||
    (uraianTugasState
      ? hasUraianTugasForYear(uraianTugasState, year, 'Penetapan')
      : false);

  if (hasPerubahan) return 'Perubahan';
  if (hasPenetapan) return 'Penetapan';

  // If no data exists yet, respect explicit Perubahan-only open setting, otherwise default to Penetapan.
  const yrCfg = periodeSettings?.tahunRenja?.[year];
  if (yrCfg && !yrCfg.penetapanAktif && yrCfg.perubahanAktif) {
    return 'Perubahan';
  }
  return 'Penetapan';
}

export function detectActiveTwForYear(
  year: number,
  tahapan: RenjaTahapanType,
  realisasiState: RealisasiDatabaseState,
  uraianTugasState?: UraianTugasDatabaseState
): 1 | 2 | 3 | 4 {
  const filledTw = [false, false, false, false];

  const kinerjaBucket =
    tahapan === 'Perubahan'
      ? realisasiState.kinerjaPerubahan
      : realisasiState.kinerjaPenetapan;
  if (kinerjaBucket) {
    for (const [k, rec] of Object.entries(kinerjaBucket)) {
      if (!rec || !recordMatchesYear(k, rec.year, year)) continue;
      markFilledTwFromKinerjaRecord(rec, filledTw);
    }
  }

  const bulanan = realisasiState.anggaranBulanan || {};
  for (const rec of Object.values(bulanan)) {
    if (!rec || rec.year !== year || !Array.isArray(rec.items) || rec.items.length === 0) {
      continue;
    }
    const twIdx = Math.min(3, Math.max(0, Math.floor((rec.month - 1) / 3)));
    filledTw[twIdx] = true;
  }

  if (uraianTugasState?.items) {
    for (const it of uraianTugasState.items) {
      if (!it || it.isActive === false || it.year !== year) continue;
      if (Array.isArray(it.realisasiBersamaTw)) {
        for (let i = 0; i < 4; i++) {
          const v = it.realisasiBersamaTw[i];
          if (v !== null && v !== undefined && !Number.isNaN(Number(v))) {
            filledTw[i] = true;
          }
        }
      }
      if (it.realisasiPerAnggotaTw) {
        for (const arr of Object.values(it.realisasiPerAnggotaTw)) {
          if (!Array.isArray(arr)) continue;
          for (let i = 0; i < 4; i++) {
            const v = arr[i];
            if (v !== null && v !== undefined && !Number.isNaN(Number(v))) {
              filledTw[i] = true;
            }
          }
        }
      }
    }
  }

  for (let i = 3; i >= 0; i--) {
    if (filledTw[i]) return (i + 1) as 1 | 2 | 3 | 4;
  }
  return 1;
}

export function twNumberToLkjPeriode(tw: 1 | 2 | 3 | 4): LkjPeriodeType {
  if (tw === 2) return 'tw2';
  if (tw === 3) return 'tw3';
  if (tw === 4) return 'tw4';
  return 'tw1';
}

export function detectInitialActivePeriod(
  input: ActivePeriodDetectionInput
): DetectedActivePeriod {
  const {
    renstraYears,
    renjaState,
    renaksiState,
    angkasState,
    realisasiState,
    uraianTugasState,
    periodeSettings,
    referenceYear = new Date().getFullYear(),
  } = input;

  const sortedYears =
    renstraYears.length > 0
      ? [...renstraYears].sort((a, b) => a - b)
      : [2026, 2027, 2028, 2029, 2030];

  const yearHasData = (yr: number): boolean =>
    hasRenjaStageDataForYear(renjaState, 'Perubahan', yr) ||
    hasRenjaStageDataForYear(renjaState, 'Penetapan', yr) ||
    hasRenaksiStageDataForYear(renaksiState, 'Perubahan', yr) ||
    hasRenaksiStageDataForYear(renaksiState, 'Penetapan', yr) ||
    hasAngkasStageDataForYear(angkasState, 'Perubahan', yr) ||
    hasAngkasStageDataForYear(angkasState, 'Penetapan', yr) ||
    hasRealisasiKinerjaStageDataForYear(realisasiState, 'Perubahan', yr) ||
    hasRealisasiKinerjaStageDataForYear(realisasiState, 'Penetapan', yr) ||
    hasRealisasiAnggaranForYear(realisasiState, yr) ||
    hasUraianTugasForYear(uraianTugasState, yr);

  const populatedYears = sortedYears.filter(yearHasData);
  const hasAnyData = populatedYears.length > 0;

  let chosenYear = sortedYears[0];
  if (hasAnyData) {
    if (populatedYears.includes(referenceYear)) {
      chosenYear = referenceYear;
    } else {
      chosenYear = populatedYears[populatedYears.length - 1];
    }
  } else if (sortedYears.includes(referenceYear)) {
    chosenYear = referenceYear;
  }

  const tahapan = detectActiveTahapanForYear(
    chosenYear,
    renjaState,
    renaksiState,
    angkasState,
    realisasiState,
    periodeSettings,
    uraianTugasState
  );
  const tw = detectActiveTwForYear(
    chosenYear,
    tahapan,
    realisasiState,
    uraianTugasState
  );

  return {
    year: chosenYear,
    tahapan,
    tw,
    lkjPeriode: twNumberToLkjPeriode(tw),
    hasAnyData,
  };
}
