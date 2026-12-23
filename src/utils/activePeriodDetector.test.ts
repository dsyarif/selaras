/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectInitialActivePeriod,
  twNumberToLkjPeriode,
} from './activePeriodDetector';
import {
  buildInitialRenstraDatabase,
  createRenstraPeriod,
  getActiveRenstraPeriodMeta,
  switchRenstraPeriod,
} from './cascadingRenstraData';
import { compareSortValues, sortRowsByAccessor } from './tableSort';
import {
  AngkasDatabaseState,
  RealisasiDatabaseState,
  RenaksiDatabaseState,
  RenjaDatabaseState,
  UraianTugasDatabaseState,
} from '../types/renstra';

const EMPTY_RENJA: RenjaDatabaseState = {
  version: 1,
  lastUpdated: '',
  penetapan: {},
  perubahan: {},
  metaPenetapan: {},
  metaPerubahan: {},
};

const EMPTY_RENAKSI: RenaksiDatabaseState = {
  version: 1,
  lastUpdated: '',
  penetapan: {},
  perubahan: {},
};

const EMPTY_ANGKAS: AngkasDatabaseState = {
  version: 1,
  lastUpdated: '',
  penetapan: {},
  perubahan: {},
};

const EMPTY_REALISASI: RealisasiDatabaseState = {
  version: 1,
  lastUpdated: '',
  kinerjaPenetapan: {},
  kinerjaPerubahan: {},
  anggaranBulanan: {},
};

const EMPTY_URAIAN: UraianTugasDatabaseState = {
  version: 1,
  lastUpdated: '',
  items: [],
};

test('detectInitialActivePeriod falls back to Penetapan and TW 1 when all data is empty', () => {
  const result = detectInitialActivePeriod({
    renstraYears: [2026, 2027, 2028, 2029, 2030],
    renjaState: EMPTY_RENJA,
    renaksiState: EMPTY_RENAKSI,
    angkasState: EMPTY_ANGKAS,
    realisasiState: EMPTY_REALISASI,
    uraianTugasState: EMPTY_URAIAN,
    referenceYear: 2026,
  });

  assert.equal(result.year, 2026);
  assert.equal(result.tahapan, 'Penetapan');
  assert.equal(result.tw, 1);
  assert.equal(result.lkjPeriode, 'tw1');
  assert.equal(result.hasAnyData, false);
});

test('detectInitialActivePeriod opens Perubahan and latest populated TW when Perubahan and TW 3 have data', () => {
  const renja: RenjaDatabaseState = {
    version: 1,
    lastUpdated: '',
    penetapan: {
      '2027__5.03.01.2.01.0001': {
        key: '2027__5.03.01.2.01.0001',
        year: 2027,
        subkegiatanKode: '5.03.01.2.01.0001',
        nama: 'Penyusunan Dokumen Perencanaan',
        outputSubkegiatan: 'Dokumen Perencanaan',
        indikator: 'Jumlah Dokumen',
        satuan: 'Dokumen',
        bidangId: 'bid-sek',
        pengampuNip: '',
        pengampuNips: [],
        target: 100,
        pagu: 50000000,
      },
    },
    perubahan: {
      '2027__5.03.01.2.01.0001': {
        key: '2027__5.03.01.2.01.0001',
        year: 2027,
        subkegiatanKode: '5.03.01.2.01.0001',
        nama: 'Penyusunan Dokumen Perencanaan',
        outputSubkegiatan: 'Dokumen Perencanaan',
        indikator: 'Jumlah Dokumen',
        satuan: 'Dokumen',
        bidangId: 'bid-sek',
        pengampuNip: '',
        pengampuNips: [],
        target: 120,
        pagu: 65000000,
      },
    },
    metaPenetapan: {},
    metaPerubahan: {},
  };

  const realisasi: RealisasiDatabaseState = {
    version: 1,
    lastUpdated: '',
    kinerjaPenetapan: {},
    kinerjaPerubahan: {
      '2027__subkegiatan__5.03.01.2.01.0001': {
        key: '2027__subkegiatan__5.03.01.2.01.0001',
        year: 2027,
        level: 'subkegiatan',
        refId: '5.03.01.2.01.0001',
        formula: 'nilai_tunggal',
        nilaiTunggalTw: [25, 30, 35, null],
      },
    },
    anggaranBulanan: {},
  };

  const result = detectInitialActivePeriod({
    renstraYears: [2026, 2027, 2028, 2029, 2030],
    renjaState: renja,
    renaksiState: EMPTY_RENAKSI,
    angkasState: EMPTY_ANGKAS,
    realisasiState: realisasi,
    uraianTugasState: EMPTY_URAIAN,
    referenceYear: 2026,
  });

  assert.equal(result.year, 2027);
  assert.equal(result.tahapan, 'Perubahan');
  assert.equal(result.tw, 3);
  assert.equal(result.lkjPeriode, 'tw3');
  assert.equal(result.hasAnyData, true);
  assert.equal(twNumberToLkjPeriode(4), 'tw4');
});

test('createRenstraPeriod and switchRenstraPeriod manage dynamic 5-year periods cleanly', () => {
  const initial = buildInitialRenstraDatabase();
  const initialMeta = getActiveRenstraPeriodMeta(initial);
  assert.deepEqual(initialMeta.planYears, [2026, 2027, 2028, 2029, 2030]);
  assert.equal(initialMeta.baselineYear, 2025);

  const nextState = createRenstraPeriod(initial, 2031, true);
  const nextMeta = getActiveRenstraPeriodMeta(nextState);
  assert.deepEqual(nextMeta.planYears, [2031, 2032, 2033, 2034, 2035]);
  assert.equal(nextMeta.baselineYear, 2030);
  assert.equal(nextMeta.label, '2031-2035');
  assert.ok(nextState.periods?.some((p) => p.id === '2026-2030'));
  assert.ok(nextState.periods?.some((p) => p.id === '2031-2035'));

  const firstSub =
    nextState.programs[0]?.indikatorList[0]?.kegiatans[0]?.subkegiatans[0];
  if (firstSub) {
    assert.equal(firstSub.pagu[2031], 0);
    assert.equal(firstSub.pagu[2035], 0);
  }

  const switchedBack = switchRenstraPeriod(nextState, '2026-2030');
  const restoredMeta = getActiveRenstraPeriodMeta(switchedBack);
  assert.deepEqual(restoredMeta.planYears, [2026, 2027, 2028, 2029, 2030]);
});

test('tableSort compares numbers, Indonesian strings with numbers, and keeps nulls last', () => {
  assert.ok(compareSortValues(10, 2, 'asc') > 0);
  assert.ok(compareSortValues(10, 2, 'desc') < 0);
  assert.ok(compareSortValues('TW 2', 'TW 10', 'asc') < 0);
  assert.ok(compareSortValues(null, 5, 'asc') > 0);
  assert.ok(compareSortValues(null, 5, 'desc') > 0);

  const rows = [
    { name: 'Item 10', score: 80 },
    { name: 'Item 2', score: null as number | null },
    { name: 'Item 1', score: 95 },
  ];

  const byScoreAsc = sortRowsByAccessor(rows, (r) => r.score, 'asc');
  assert.deepEqual(
    byScoreAsc.map((r) => r.name),
    ['Item 10', 'Item 1', 'Item 2']
  );

  const byNameAsc = sortRowsByAccessor(rows, (r) => r.name, 'asc');
  assert.deepEqual(
    byNameAsc.map((r) => r.name),
    ['Item 1', 'Item 2', 'Item 10']
  );
});
