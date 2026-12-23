import test from 'node:test';
import assert from 'node:assert';
import {
  buildInitialRenstraDatabase,
  recalculateCascadingPagu,
  INITIAL_PROGRAM_DATA,
} from './cascadingRenstraData.ts';
import {
  buildEmptyRealisasiDatabase,
  computeAllRealisasiRows,
  computeCapaianPercent,
  computeRealisasiSdTriwulan,
  convertKinerjaKeuanganScore,
  detectDefaultRealisasiFormula,
  makeRealisasiKey,
} from './realisasiData.ts';
import {
  buildEmptyRenaksiDatabase,
  makeRenaksiKey,
} from './renaksiData.ts';
import { makeRenjaRecordKey, makeRenjaMetaKey } from './renjaData.ts';
import { RenjaDatabaseState, AngkasDatabaseState } from '../types/renstra.ts';

test('detectDefaultRealisasiFormula identifies special formulas for Keselarasan & Administrasi Keuangan', () => {
  assert.strictEqual(
    detectDefaultRealisasiFormula(
      'indikator_program',
      'Persentase keselarasan perencanaan, kinerja evaluasi dan kinerja keuangan perangkat daerah'
    ),
    'khusus_keselarasan'
  );
  assert.strictEqual(
    detectDefaultRealisasiFormula(
      'kegiatan',
      'Persentase ketercapaian administrasi keuangan perangkat daerah'
    ),
    'khusus_adm_keuangan'
  );
  assert.strictEqual(
    detectDefaultRealisasiFormula('subkegiatan', 'Jumlah Dokumen'),
    'nilai_tunggal'
  );
  assert.strictEqual(
    detectDefaultRealisasiFormula('kegiatan', 'Persentase lainnya'),
    'rata_rata_capaian'
  );
});

test('computeRealisasiSdTriwulan calculates akumulatif, data_terakhir, and angka_terbanyak with nulls', () => {
  assert.deepStrictEqual(
    computeRealisasiSdTriwulan('akumulatif', [1, 2, null, null]),
    [1, 3, null, null]
  );
  assert.deepStrictEqual(
    computeRealisasiSdTriwulan('data_terakhir', [50, 75, null, null]),
    [50, 75, null, null]
  );
  assert.deepStrictEqual(
    computeRealisasiSdTriwulan('angka_terbanyak', [28, 29, 27, null]),
    [28, 29, 29, null]
  );
});

test('computeAllRealisasiRows computes Nilai Tunggal, Rasio Persentase, Rata-Rata, Khusus Adm Keuangan, and Khusus Keselarasan', () => {
  const db = buildInitialRenstraDatabase();
  const programs = recalculateCascadingPagu(INITIAL_PROGRAM_DATA);

  const renjaState: RenjaDatabaseState = {
    version: 4,
    lastUpdated: new Date().toISOString(),
    penetapan: {},
    perubahan: {},
    metaPenetapan: {},
    metaPerubahan: {},
  };

  // Aktifkan 6 Sub Kegiatan di bawah Program 5.03.01 Indikator 1 (Kegiatan 2.01 & 2.02)
  const activeSubs = [
    { kode: '5.03.01.2.01.0001', target: 2, pagu: 3780000 }, // Dok Perencanaan
    { kode: '5.03.01.2.01.0002', target: 2, pagu: 3657000 }, // RKA-SKPD
    { kode: '5.03.01.2.01.0007', target: 15, pagu: 21190000 }, // Evaluasi Kinerja
    { kode: '5.03.01.2.02.0001', target: 29, pagu: 4257597000 }, // Gaji ASN
    { kode: '5.03.01.2.02.0003', target: 12, pagu: 44286000 }, // Penatausahaan
    { kode: '5.03.01.2.02.0005', target: 1, pagu: 1650000 }, // Lap Akhir Tahun
  ];

  activeSubs.forEach((s) => {
    const k = makeRenjaRecordKey(2026, s.kode);
    renjaState.penetapan[k] = {
      key: k,
      year: 2026,
      subkegiatanKode: s.kode,
      nama: s.kode,
      outputSubkegiatan: '',
      indikator: '',
      satuan: 'Dokumen',
      target: s.target,
      pagu: s.pagu,
      bidangId: '',
      pengampuNip: '',
      pengampuNips: [],
    };
  });

  // Set target tahunan Kegiatan 2.01, 2.02, dan Indikator Program 5.03.01-1 = 100%
  renjaState.metaPenetapan![makeRenjaMetaKey(2026, 'kegiatan', '5.03.01.2.01')] =
    {
      key: makeRenjaMetaKey(2026, 'kegiatan', '5.03.01.2.01'),
      year: 2026,
      level: 'kegiatan',
      refId: '5.03.01.2.01',
      target: 100,
      bidangId: '',
      pengampuNips: [],
    };
  renjaState.metaPenetapan![makeRenjaMetaKey(2026, 'kegiatan', '5.03.01.2.02')] =
    {
      key: makeRenjaMetaKey(2026, 'kegiatan', '5.03.01.2.02'),
      year: 2026,
      level: 'kegiatan',
      refId: '5.03.01.2.02',
      target: 100,
      bidangId: '',
      pengampuNips: [],
    };
  renjaState.metaPenetapan![
    makeRenjaMetaKey(2026, 'indikator_program', 'ind-5.03.01-1')
  ] = {
    key: makeRenjaMetaKey(2026, 'indikator_program', 'ind-5.03.01-1'),
    year: 2026,
    level: 'indikator_program',
    refId: 'ind-5.03.01-1',
    target: 100,
    bidangId: '',
    pengampuNips: [],
  };

  // Renaksi targets:
  const renaksiState = buildEmptyRenaksiDatabase();
  const putRenaksi = (
    level: 'subkegiatan' | 'kegiatan' | 'indikator_program',
    refId: string,
    tipe: 'akumulatif' | 'data_terakhir',
    tw1: number,
    tw2: number,
    tw3: number,
    tw4: number
  ) => {
    const k = makeRenaksiKey(2026, level, refId);
    renaksiState.penetapan[k] = {
      key: k,
      year: 2026,
      level,
      refId,
      tipeIndikator: tipe,
      tw1,
      tw2,
      tw3,
      tw4,
    };
  };

  putRenaksi('subkegiatan', '5.03.01.2.01.0001', 'akumulatif', 1, 0, 1, 0);
  putRenaksi('subkegiatan', '5.03.01.2.01.0002', 'akumulatif', 1, 0, 1, 0);
  putRenaksi('subkegiatan', '5.03.01.2.01.0007', 'akumulatif', 3, 4, 4, 4);
  putRenaksi('subkegiatan', '5.03.01.2.02.0001', 'data_terakhir', 29, 29, 29, 29);
  putRenaksi('subkegiatan', '5.03.01.2.02.0003', 'akumulatif', 3, 3, 3, 3);
  putRenaksi('subkegiatan', '5.03.01.2.02.0005', 'akumulatif', 0, 0, 0, 1);
  putRenaksi('kegiatan', '5.03.01.2.01', 'data_terakhir', 100, 100, 100, 100);
  putRenaksi('kegiatan', '5.03.01.2.02', 'data_terakhir', 100, 100, 100, 100);
  putRenaksi('indikator_program', 'ind-5.03.01-1', 'data_terakhir', 100, 100, 100, 100);

  // Realisasi inputs untuk TW I:
  const realisasiState = buildEmptyRealisasiDatabase();

  // 2.01.0001: Nilai Tunggal = 1 di TW I (100%)
  const r1 = makeRealisasiKey(2026, 'subkegiatan', '5.03.01.2.01.0001');
  realisasiState.kinerjaPenetapan[r1] = {
    key: r1,
    year: 2026,
    level: 'subkegiatan',
    refId: '5.03.01.2.01.0001',
    formula: 'nilai_tunggal',
    nilaiTunggalTw: [1, null, null, null],
  };

  // 2.01.0002: Rasio Persentase -> 1 / 2 * 2 = 1 di TW I (pengali 2 untuk test rasio!) -> 100%
  const r2 = makeRealisasiKey(2026, 'subkegiatan', '5.03.01.2.01.0002');
  realisasiState.kinerjaPenetapan[r2] = {
    key: r2,
    year: 2026,
    level: 'subkegiatan',
    refId: '5.03.01.2.01.0002',
    formula: 'rasio_persentase',
    rasioPengali: 2,
    rasioTw: [
      { pembilang: 1, penyebut: 2 },
      { pembilang: null, penyebut: null },
      { pembilang: null, penyebut: null },
      { pembilang: null, penyebut: null },
    ],
  };

  // 2.01.0007: Nilai Tunggal = 3 di TW I (100%)
  const r3 = makeRealisasiKey(2026, 'subkegiatan', '5.03.01.2.01.0007');
  realisasiState.kinerjaPenetapan[r3] = {
    key: r3,
    year: 2026,
    level: 'subkegiatan',
    refId: '5.03.01.2.01.0007',
    formula: 'nilai_tunggal',
    nilaiTunggalTw: [3, null, null, null],
  };

  // 2.02.0001: Gaji 29/29 = 100% di TW I
  const r4 = makeRealisasiKey(2026, 'subkegiatan', '5.03.01.2.02.0001');
  realisasiState.kinerjaPenetapan[r4] = {
    key: r4,
    year: 2026,
    level: 'subkegiatan',
    refId: '5.03.01.2.02.0001',
    formula: 'nilai_tunggal',
    nilaiTunggalTw: [29, null, null, null],
  };

  // 2.02.0003: Penatausahaan 3/3 = 100% di TW I
  const r5 = makeRealisasiKey(2026, 'subkegiatan', '5.03.01.2.02.0003');
  realisasiState.kinerjaPenetapan[r5] = {
    key: r5,
    year: 2026,
    level: 'subkegiatan',
    refId: '5.03.01.2.02.0003',
    formula: 'nilai_tunggal',
    nilaiTunggalTw: [3, null, null, null],
  };

  // 2.02.0005: Target TW I = 0, Realisasi = null (diabaikan pada TW I oleh Formula Khusus Adm Keuangan!)

  const result = computeAllRealisasiRows({
    selectedYear: 2026,
    tahapan: 'Penetapan',
    tujuans: db.tujuans || [],
    programs,
    renjaState,
    renaksiState,
    realisasiState,
    bidangList: [],
    pegawaiList: [],
  });

  // Verifikasi Subkegiatan Nilai Tunggal & Rasio
  const sub2 = result.byNodeKey.get('subkegiatan__5.03.01.2.01.0002')!;
  assert.strictEqual(sub2.realTw[0], 1);
  assert.strictEqual(sub2.capTw[0], 100);
  assert.strictEqual(sub2.capSdTw[0], 100);
  assert.strictEqual(sub2.capTahunan, 50); // 1 dari target tahunan 2 = 50%

  // Verifikasi Rata-Rata Capaian Kegiatan 2.01 (thd Target Tahunan masing-masing Subkegiatan)
  // (1/2 + 1/2 + 3/15) / 3 * 100 = (50 + 50 + 20) / 3 = 40
  const keg201 = result.byNodeKey.get('kegiatan__5.03.01.2.01')!;
  assert.strictEqual(keg201.formula, 'rata_rata_capaian');
  assert.strictEqual(keg201.realTw[0], 40);
  assert.strictEqual(keg201.capSdTw[0], 40);

  // Verifikasi Formula Khusus Adm Keuangan Kegiatan 2.02
  // 2.02.0001 (Gaji/Angka Terbanyak -> 25%), 2.02.0003 (3/12 -> 25%), 2.02.0005 (belum terisi -> 0%) => (25 + 25 + 0) / 3 = 16.67
  const keg202 = result.byNodeKey.get('kegiatan__5.03.01.2.02')!;
  assert.strictEqual(keg202.formula, 'khusus_adm_keuangan');
  assert.strictEqual(keg202.realTw[0], 16.67);
  assert.strictEqual(keg202.capTw[0], 16.67);
  assert.strictEqual(keg202.capSdTw[0], 16.67);

  // Verifikasi Formula Khusus Keselarasan Indikator Program 5.03.01-1 terdeteksi dengan tepat
  const ind1 = result.byNodeKey.get('indikator_program__ind-5.03.01-1')!;
  assert.strictEqual(ind1.formula, 'khusus_keselarasan');
});

test('computeCapaianPercent returns 0 when target <= 0 and convertKinerjaKeuanganScore maps thresholds', () => {
  assert.strictEqual(computeCapaianPercent(1, 0), 0);
  assert.strictEqual(computeCapaianPercent(0, 0), 0);
  assert.strictEqual(computeCapaianPercent(null, 0), null);

  assert.strictEqual(convertKinerjaKeuanganScore(95), 100);
  assert.strictEqual(convertKinerjaKeuanganScore(85), 100);
  assert.strictEqual(convertKinerjaKeuanganScore(84.9), 90);
  assert.strictEqual(convertKinerjaKeuanganScore(70), 90);
  assert.strictEqual(convertKinerjaKeuanganScore(69.9), 80);
  assert.strictEqual(convertKinerjaKeuanganScore(60), 80);
  assert.strictEqual(convertKinerjaKeuanganScore(59.9), 70);
});

test('computeAllRealisasiRows reproduces exact Excel calculations across Penetapan, Perubahan, Unrounded Precision, and Khusus Formulas', () => {
  const db = buildInitialRenstraDatabase();
  const programs = recalculateCascadingPagu(INITIAL_PROGRAM_DATA);

  const renjaState: RenjaDatabaseState = {
    version: 4,
    lastUpdated: new Date().toISOString(),
    penetapan: {},
    perubahan: {},
    metaPenetapan: {},
    metaPerubahan: {},
  };

  const setSub = (
    tahapan: 'penetapan' | 'perubahan',
    kode: string,
    target: number,
    pagu: number,
    isActive: boolean
  ) => {
    const k = makeRenjaRecordKey(2026, kode);
    renjaState[tahapan][k] = {
      key: k,
      year: 2026,
      subkegiatanKode: kode,
      nama: kode,
      outputSubkegiatan: '',
      indikator: '',
      satuan: kode === '5.03.01.2.02.0001' ? 'Orang/Bulan' : 'Dokumen',
      target,
      pagu,
      isActive,
      bidangId: '',
      pengampuNip: '',
      pengampuNips: [],
    };
  };

  const setMeta = (
    tahapan: 'metaPenetapan' | 'metaPerubahan',
    level: 'kegiatan' | 'indikator_program',
    refId: string,
    target: number,
    isActive = true
  ) => {
    const k = makeRenjaMetaKey(2026, level, refId);
    renjaState[tahapan]![k] = {
      key: k,
      year: 2026,
      level,
      refId,
      target,
      isActive,
      bidangId: '',
      pengampuNips: [],
    };
  };

  const renaksiState = buildEmptyRenaksiDatabase();
  const putRenaksi = (
    tahapan: 'penetapan' | 'perubahan',
    level: 'subkegiatan' | 'kegiatan' | 'indikator_program',
    refId: string,
    tipe: 'akumulatif' | 'data_terakhir' | 'angka_terbanyak',
    tw1: number,
    tw2: number,
    tw3: number,
    tw4: number
  ) => {
    const k = makeRenaksiKey(2026, level, refId);
    renaksiState[tahapan][k] = {
      key: k,
      year: 2026,
      level,
      refId,
      tipeIndikator: tipe,
      tw1,
      tw2,
      tw3,
      tw4,
    };
  };

  // Setup data Penetapan & Perubahan dari Excel
  const commonSubs: Array<[string, number, number]> = [
    ['5.03.01.2.01.0001', 2, 1000],
    ['5.03.01.2.01.0002', 2, 1000],
    ['5.03.01.2.01.0007', 15, 1000],
    ['5.03.01.2.02.0001', 28, 1000],
    ['5.03.01.2.02.0005', 1, 1000],
    ['5.03.01.2.06.0002', 4, 1000],
    ['5.03.01.2.06.0003', 4, 1000],
    ['5.03.01.2.06.0004', 4, 1000],
    ['5.03.01.2.06.0009', 50, 1000],
    ['5.03.01.2.08.0001', 4, 1000],
    ['5.03.01.2.08.0002', 12, 1000],
    ['5.03.01.2.08.0004', 12, 1000],
    ['5.03.01.2.09.0001', 13, 1000],
    ['5.03.01.2.09.0009', 1, 1000],
    ['5.03.01.2.09.0010', 4, 1000],
    ['5.03.02.2.04.0007', 1, 1000],
    ['5.04.02.2.01.0003', 1000, 1000],
  ];

  commonSubs.forEach(([kode, t, p]) => {
    setSub('penetapan', kode, t, p, true);
    setSub('perubahan', kode, t, p, true);
  });

  // 2.06.0001: Penetapan = 0 (nonaktif), Perubahan = 2 (aktif)
  setSub('penetapan', '5.03.01.2.06.0001', 0, 0, false);
  setSub('perubahan', '5.03.01.2.06.0001', 2, 1000, true);

  // 2.06.0005: Penetapan = 13, Perubahan = 2
  setSub('penetapan', '5.03.01.2.06.0005', 13, 1000, true);
  setSub('perubahan', '5.03.01.2.06.0005', 2, 1000, true);

  (['penetapan', 'perubahan'] as const).forEach((t) => {
    const mk = t === 'penetapan' ? 'metaPenetapan' : 'metaPerubahan';
    setMeta(mk, 'kegiatan', '5.03.01.2.01', 100);
    setMeta(mk, 'kegiatan', '5.03.01.2.02', 100);
    setMeta(mk, 'kegiatan', '5.03.01.2.06', 100);
    setMeta(mk, 'kegiatan', '5.03.01.2.08', 100);
    setMeta(mk, 'kegiatan', '5.03.01.2.09', 100);
    setMeta(mk, 'kegiatan', '5.04.02.2.01', 100);
    setMeta(mk, 'indikator_program', 'ind-5.03.01-1', 100);
    setMeta(mk, 'indikator_program', 'ind-5.03.01-2', 100);
    setMeta(mk, 'indikator_program', 'ind-5.03.01-3', 100);

    putRenaksi(t, 'kegiatan', '5.03.01.2.01', 'akumulatif', 8, 6, 41, 45);
    putRenaksi(t, 'kegiatan', '5.03.01.2.02', 'akumulatif', 100, 0, 0, 0);
    putRenaksi(t, 'kegiatan', '5.03.01.2.06', 'akumulatif', 25, 25, 20, 30);
    putRenaksi(t, 'kegiatan', '5.03.01.2.08', 'akumulatif', 25, 25, 20, 30);
    putRenaksi(t, 'kegiatan', '5.03.01.2.09', 'akumulatif', 10, 40, 25, 25);
    putRenaksi(t, 'indikator_program', 'ind-5.03.01-1', 'data_terakhir', 30, 50, 100, 100);
    putRenaksi(t, 'indikator_program', 'ind-5.03.01-2', 'data_terakhir', 20, 40, 75, 100);
    putRenaksi(t, 'indikator_program', 'ind-5.03.01-3', 'data_terakhir', 10, 50, 75, 100);
    putRenaksi(t, 'subkegiatan', '5.03.02.2.04.0007', 'akumulatif', 0, 1, 1, 0);
  });

  const realisasiState = buildEmptyRealisasiDatabase();
  const putReal = (kode: string, vals: [number | null, number | null, number | null, number | null]) => {
    const k = makeRealisasiKey(2026, 'subkegiatan', kode);
    realisasiState.kinerjaPenetapan[k] = {
      key: k,
      year: 2026,
      level: 'subkegiatan',
      refId: kode,
      formula: 'nilai_tunggal',
      nilaiTunggalTw: vals,
    };
  };

  putReal('5.03.01.2.01.0001', [0, 0, 2, null]);
  putReal('5.03.01.2.01.0002', [0, 0, 1, null]);
  putReal('5.03.01.2.01.0007', [4, 3, 3, null]);
  putReal('5.03.01.2.02.0001', [28, 28, 29, null]);
  putReal('5.03.01.2.02.0005', [1, 0, 0, null]);
  putReal('5.03.01.2.06.0001', [0, 0, 1, null]);
  putReal('5.03.01.2.06.0002', [1, 1, 1, null]);
  putReal('5.03.01.2.06.0003', [1, 1, 1, null]);
  putReal('5.03.01.2.06.0004', [1, 1, 1, null]);
  putReal('5.03.01.2.06.0005', [0, 0, 0, null]);
  putReal('5.03.01.2.06.0009', [11, 20, 28, null]);
  putReal('5.03.01.2.08.0001', [1, 1, 1, null]);
  putReal('5.03.01.2.08.0002', [3, 3, 3, null]);
  putReal('5.03.01.2.08.0004', [3, 3, 3, null]);
  putReal('5.03.01.2.09.0001', [2, 5, 3, null]);
  putReal('5.03.01.2.09.0009', [0, 0, 0, null]);
  putReal('5.03.01.2.09.0010', [1, 5, 3, null]);
  putReal('5.03.02.2.04.0007', [1, 0, 2, null]);

  // Set Pilar 3 Angkas serapan pada ind-5.03.01-1 (50%->70, 80%->90, 95%->100)
  const kSel = makeRealisasiKey(2026, 'indikator_program', 'ind-5.03.01-1');
  realisasiState.kinerjaPenetapan[kSel] = {
    key: kSel,
    year: 2026,
    level: 'indikator_program',
    refId: 'ind-5.03.01-1',
    formula: 'khusus_keselarasan',
    khususCap100: true,
    khususKomponen: [
      {
        id: 'pilar-keselarasan',
        label: '1. Keselarasan',
        sourceType: 'tree_node',
        targetLevel: 'subkegiatan',
        targetRefIds: ['__keselarasan_subkegiatan__'],
        bobot: 1,
        enabled: true,
      },
      {
        id: 'pilar-evaluasi',
        label: '2. Evaluasi',
        sourceType: 'tree_node',
        targetLevel: 'indikator_program',
        targetRefIds: ['__kinerja_evaluasi_program__'],
        bobot: 1,
        enabled: true,
      },
      {
        id: 'pilar-keuangan',
        label: '3. Keuangan',
        sourceType: 'manual',
        bobot: 1,
        enabled: true,
        manualTargetTw: [100, 100, 100, 100],
        manualRealTw: [50, 80, 95, null],
      },
    ],
  };

  const pen = computeAllRealisasiRows({
    selectedYear: 2026,
    tahapan: 'Penetapan',
    tujuans: db.tujuans || [],
    programs,
    renjaState,
    renaksiState,
    realisasiState,
    bidangList: [],
    pegawaiList: [],
  });

  // 1) Kegiatan 5.03.01.2.01 (Excel)
  const keg201Pen = pen.byNodeKey.get('kegiatan__5.03.01.2.01')!;
  assert.deepStrictEqual(keg201Pen.realTw, [8.89, 6.67, 56.67, null]);
  assert.deepStrictEqual(keg201Pen.realSdTw, [8.89, 15.56, 72.22, null]);
  assert.deepStrictEqual(keg201Pen.capSdTw, [111.11, 111.11, 131.31, null]);

  // 2) Kegiatan 5.03.01.2.02 Adm. Keuangan (Excel)
  const keg202Pen = pen.byNodeKey.get('kegiatan__5.03.01.2.02')!;
  assert.deepStrictEqual(keg202Pen.realTw, [62.5, 12.5, 12.5, null]);
  assert.deepStrictEqual(keg202Pen.realSdTw, [62.5, 75, 87.5, null]);
  assert.deepStrictEqual(keg202Pen.capSdTw, [62.5, 75, 87.5, null]);

  // 3) Kegiatan 5.03.01.2.06 Penetapan (5 sub)
  const keg206Pen = pen.byNodeKey.get('kegiatan__5.03.01.2.06')!;
  assert.strictEqual(keg206Pen.realTw[0], 19.4);
  assert.strictEqual(keg206Pen.realTw[1], 23);
  assert.strictEqual(keg206Pen.realSdTw[0], 19.4);
  assert.strictEqual(keg206Pen.realSdTw[1], 42.4);
  assert.strictEqual(keg206Pen.capSdTw[0], 77.6);
  assert.strictEqual(keg206Pen.capSdTw[1], 84.8);

  // 4) Kegiatan 5.03.01.2.08 (Excel)
  const keg208Pen = pen.byNodeKey.get('kegiatan__5.03.01.2.08')!;
  assert.deepStrictEqual(keg208Pen.realTw, [25, 25, 25, null]);
  assert.deepStrictEqual(keg208Pen.realSdTw, [25, 50, 75, null]);
  assert.deepStrictEqual(keg208Pen.capSdTw, [100, 100, 107.14, null]);

  // 5) Kegiatan 5.03.01.2.09 & Program Indikator 3 (Unrounded -> 134.62%, 135.90%, 134.19%)
  const keg209Pen = pen.byNodeKey.get('kegiatan__5.03.01.2.09')!;
  assert.deepStrictEqual(keg209Pen.realTw, [13.46, 54.49, 32.69, null]);
  assert.deepStrictEqual(keg209Pen.realSdTw, [13.46, 67.95, 100.64, null]);
  assert.deepStrictEqual(keg209Pen.capSdTw, [134.62, 135.9, 134.19, null]);

  const progInd3 = pen.byNodeKey.get('indikator_program__ind-5.03.01-3')!;
  assert.deepStrictEqual(progInd3.realTw, [13.46, 67.95, 100.64, null]);
  assert.deepStrictEqual(progInd3.capSdTw, [134.62, 135.9, 134.19, null]);

  // 6) Program Indikator 2 (Penetapan TW 1..2: 22.20, 46.20 & 111.00%, 115.50%)
  const progInd2Pen = pen.byNodeKey.get('indikator_program__ind-5.03.01-2')!;
  assert.strictEqual(progInd2Pen.realTw[0], 22.2);
  assert.strictEqual(progInd2Pen.realTw[1], 46.2);
  assert.strictEqual(progInd2Pen.capSdTw[0], 111);
  assert.strictEqual(progInd2Pen.capSdTw[1], 115.5);

  // 7) Target s.d. TW = 0 -> Capaian = 0% (Subkegiatan 5.03.02.2.04.0007 TW I)
  const disip = pen.byNodeKey.get('subkegiatan__5.03.02.2.04.0007')!;
  assert.strictEqual(disip.capSdTw[0], 0);
  assert.strictEqual(disip.capSdTw[1], 100);
  assert.strictEqual(disip.capSdTw[2], 150);

  // 8) Formula Khusus Keselarasan menggabungkan 3 pilar secara otomatis (TW IV tetap null)
  const selPen = pen.byNodeKey.get('indikator_program__ind-5.03.01-1')!;
  assert.ok(selPen.realSdTw[0] !== null);
  assert.ok(selPen.realSdTw[2] !== null);
  assert.strictEqual(selPen.realSdTw[3], null);

  // 9) Evaluasi Perubahan: 2.06 (6 sub aktif) TW 3 s.d. TW = 65.50% (93.57%) & Indikator 2 = 70.25% (93.67%)
  const per = computeAllRealisasiRows({
    selectedYear: 2026,
    tahapan: 'Perubahan',
    tujuans: db.tujuans || [],
    programs,
    renjaState,
    renaksiState,
    realisasiState,
    bidangList: [],
    pegawaiList: [],
  });
  const keg206Per = per.byNodeKey.get('kegiatan__5.03.01.2.06')!;
  assert.strictEqual(keg206Per.realSdTw[2], 65.5);
  assert.strictEqual(keg206Per.capSdTw[2], 93.57);

  const progInd2Per = per.byNodeKey.get('indikator_program__ind-5.03.01-2')!;
  assert.strictEqual(progInd2Per.realTw[2], 70.25);
  assert.strictEqual(progInd2Per.realSdTw[2], 70.25);
  assert.strictEqual(progInd2Per.capSdTw[2], 93.67);
});

test('khusus_keselarasan computes 3-pillar average with DPA Tahun n & n+1, non-keselarasan programs, and Angkas Penetapan/Perubahan vs Realisasi', () => {
  const db = buildInitialRenstraDatabase();
  const programs = recalculateCascadingPagu(INITIAL_PROGRAM_DATA);

  const renjaState: RenjaDatabaseState = {
    version: 4,
    lastUpdated: new Date().toISOString(),
    penetapan: {},
    perubahan: {},
    metaPenetapan: {},
    metaPerubahan: {},
  };

  const renaksiState = buildEmptyRenaksiDatabase();
  const realisasiState = buildEmptyRealisasiDatabase();

  // Aktifkan subkegiatan di Program 5.03.01 agar ind-5.03.01-1 muncul, dan subkegiatan non-keselarasan (5.03.02.2.04.0007)
  // untuk menghasilkan nilai Pilar 2 (Kinerja Program selain Keselarasan) di TW I..III
  const makeRenjaSub = (kode: string, target: number, pagu: number) => ({
    key: makeRenjaRecordKey(2026, kode),
    year: 2026,
    subkegiatanKode: kode,
    nama: kode,
    outputSubkegiatan: '',
    indikator: '',
    satuan: 'Dokumen',
    target,
    pagu,
    isActive: true,
    bidangId: '',
    pengampuNip: '',
  });
  renjaState.penetapan[makeRenjaRecordKey(2026, '5.03.01.2.01.0001')] = makeRenjaSub(
    '5.03.01.2.01.0001',
    1,
    1200
  );
  renjaState.penetapan[makeRenjaRecordKey(2026, '5.03.02.2.04.0007')] = makeRenjaSub(
    '5.03.02.2.04.0007',
    10,
    100000000
  );
  renjaState.perubahan[makeRenjaRecordKey(2026, '5.03.01.2.01.0001')] = makeRenjaSub(
    '5.03.01.2.01.0001',
    1,
    1400
  );
  renjaState.perubahan[makeRenjaRecordKey(2026, '5.03.02.2.04.0007')] = makeRenjaSub(
    '5.03.02.2.04.0007',
    17,
    100000000
  );
  renaksiState.penetapan[makeRenaksiKey(2026, 'subkegiatan', '5.03.02.2.04.0007')] = {
    key: makeRenaksiKey(2026, 'subkegiatan', '5.03.02.2.04.0007'),
    year: 2026,
    level: 'subkegiatan',
    refId: '5.03.02.2.04.0007',
    tipeIndikator: 'akumulatif',
    tw1: 2,
    tw2: 2,
    tw3: 3,
    tw4: 3,
    updatedAt: '',
  };
  renaksiState.perubahan[makeRenaksiKey(2026, 'subkegiatan', '5.03.02.2.04.0007')] = {
    key: makeRenaksiKey(2026, 'subkegiatan', '5.03.02.2.04.0007'),
    year: 2026,
    level: 'subkegiatan',
    refId: '5.03.02.2.04.0007',
    tipeIndikator: 'akumulatif',
    tw1: 2,
    tw2: 2,
    tw3: 10,
    tw4: 3,
    updatedAt: '',
  };
  const rSubKey = makeRealisasiKey(2026, 'subkegiatan', '5.03.02.2.04.0007');
  realisasiState.kinerjaPenetapan[rSubKey] = {
    key: rSubKey,
    year: 2026,
    level: 'subkegiatan',
    refId: '5.03.02.2.04.0007',
    formula: 'nilai_tunggal',
    nilaiTunggalTw: [2, 2, 3, null],
  };

  // Konfigurasi ind-5.03.01-2 (non-keselarasan) agar target Penetapan TW3=3 (s.d. 7) vs Perubahan TW3=10 (s.d. 14)
  const metaInd2Key = makeRenjaMetaKey(2026, 'indikator_program', 'ind-5.03.01-2');
  renjaState.metaPenetapan![metaInd2Key] = {
    key: metaInd2Key,
    year: 2026,
    level: 'indikator_program',
    refId: 'ind-5.03.01-2',
    target: 10,
    satuan: '%',
    isActive: true,
    bidangId: '',
    pengampuNips: [],
  };
  renjaState.metaPerubahan![metaInd2Key] = {
    key: metaInd2Key,
    year: 2026,
    level: 'indikator_program',
    refId: 'ind-5.03.01-2',
    target: 17,
    satuan: '%',
    isActive: true,
    bidangId: '',
    pengampuNips: [],
  };
  renaksiState.penetapan[makeRenaksiKey(2026, 'indikator_program', 'ind-5.03.01-2')] = {
    key: makeRenaksiKey(2026, 'indikator_program', 'ind-5.03.01-2'),
    year: 2026,
    level: 'indikator_program',
    refId: 'ind-5.03.01-2',
    tipeIndikator: 'akumulatif',
    tw1: 2,
    tw2: 2,
    tw3: 3,
    tw4: 3,
    updatedAt: '',
  };
  renaksiState.perubahan[makeRenaksiKey(2026, 'indikator_program', 'ind-5.03.01-2')] = {
    key: makeRenaksiKey(2026, 'indikator_program', 'ind-5.03.01-2'),
    year: 2026,
    level: 'indikator_program',
    refId: 'ind-5.03.01-2',
    tipeIndikator: 'akumulatif',
    tw1: 2,
    tw2: 2,
    tw3: 10,
    tw4: 3,
    updatedAt: '',
  };
  const rInd2Key = makeRealisasiKey(2026, 'indikator_program', 'ind-5.03.01-2');
  realisasiState.kinerjaPenetapan[rInd2Key] = {
    key: rInd2Key,
    year: 2026,
    level: 'indikator_program',
    refId: 'ind-5.03.01-2',
    formula: 'nilai_tunggal',
    nilaiTunggalTw: [2, 2, 3, null],
  };

  // Konfigurasi Angkas Penetapan (TW I & II) & Perubahan (TW III & IV)
  const angkasState: AngkasDatabaseState = {
    version: 1,
    lastUpdated: new Date().toISOString(),
    penetapan: {
      '2026::5.03.01.2.01.0001': {
        key: '2026::5.03.01.2.01.0001',
        year: 2026,
        subkegiatanKode: '5.03.01.2.01.0001',
        nama: 'Belanja Bahan',
        months: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
        total: 1200,
      },
    },
    perubahan: {
      '2026::5.03.01.2.01.0001': {
        key: '2026::5.03.01.2.01.0001',
        year: 2026,
        subkegiatanKode: '5.03.01.2.01.0001',
        nama: 'Belanja Bahan',
        months: [100, 100, 100, 100, 100, 100, 200, 200, 0, 200, 200, 100],
        total: 1400,
      },
    },
  };

  // Realisasi Anggaran Bulanan s.d. bulan 9 (TW IV belum diimport -> null)
  // TW I: 270 / 300 Penetapan = 90% (>=85 -> skor 100)
  // TW II: 450 / 600 Penetapan = 75% (>=70 -> skor 90)
  // TW III: 650 / 1000 Perubahan = 65% (>=60 -> skor 80)
  const makeBelanjaItem = (month: number, nilaiRealisasi: number) => ({
    id: `item-${month}`,
    year: 2026,
    month,
    kodeProgram: '5.03.01',
    namaProgram: 'Program Penunjang',
    kodeKegiatan: '5.03.01.2.01',
    namaKegiatan: 'Perencanaan',
    kodeSubkegiatan: '5.03.01.2.01.0001',
    namaSubkegiatan: 'Penyusunan Dokumen',
    kodeRekening: '5.1.02.01',
    namaRekening: 'Belanja Bahan',
    nomorDokumen: 'SP2D-1',
    jenisDokumen: 'SP2D',
    jenisTransaksi: 'LS',
    tanggalDokumen: '2026-01-15',
    keteranganDokumen: '',
    nilaiRealisasi,
    nilaiSetoran: 0,
    nilaiNetto: nilaiRealisasi,
    tahapanApbd: month <= 6 ? 'Penetapan' : 'Perubahan',
    nomorSp2d: 'SP2D-1',
    tanggalSp2d: '2026-01-15',
    nilaiSp2d: nilaiRealisasi,
  });

  realisasiState.anggaranBulanan = {
    '2026::01': {
      key: '2026::01',
      year: 2026,
      month: 1,
      fileName: 'jan.xlsx',
      importedAt: new Date().toISOString(),
      items: [makeBelanjaItem(1, 270)],
    },
    '2026::05': {
      key: '2026::05',
      year: 2026,
      month: 5,
      fileName: 'mei.xlsx',
      importedAt: new Date().toISOString(),
      items: [makeBelanjaItem(5, 180)],
    },
    '2026::08': {
      key: '2026::08',
      year: 2026,
      month: 8,
      fileName: 'agu.xlsx',
      importedAt: new Date().toISOString(),
      items: [makeBelanjaItem(8, 200)],
    },
  };

  // Konfigurasi Keselarasan:
  // Tahun n (2026): 9 / 10 * 100 = 90%
  // Tahun n+1 (2027): 8 / 10 * 100 = 80%
  // Rata-rata Pilar 1 = 85%
  const kSel = makeRealisasiKey(2026, 'indikator_program', 'ind-5.03.01-1');
  realisasiState.kinerjaPenetapan[kSel] = {
    key: kSel,
    year: 2026,
    level: 'indikator_program',
    refId: 'ind-5.03.01-1',
    formula: 'khusus_keselarasan',
    khususCap100: true,
    keselarasanDpaTw: [
      {
        dpaTahunN: 9,
        sesuaiRenstraTahunN: 10,
        dpaTahunN1: 8,
        sesuaiRenstraTahunN1: 10,
      },
      {
        dpaTahunN: 9,
        sesuaiRenstraTahunN: 10,
        dpaTahunN1: 8,
        sesuaiRenstraTahunN1: 10,
      },
      {
        dpaTahunN: 10,
        sesuaiRenstraTahunN: 10,
        dpaTahunN1: 9,
        sesuaiRenstraTahunN1: 10,
      },
      {
        dpaTahunN: 10,
        sesuaiRenstraTahunN: 10,
        dpaTahunN1: 9,
        sesuaiRenstraTahunN1: 10,
      },
    ],
    khususKomponen: [
      {
        id: 'pilar-keselarasan',
        label: '1. Keselarasan',
        sourceType: 'tree_node',
        targetLevel: 'subkegiatan',
        targetRefIds: ['__keselarasan_subkegiatan__'],
        bobot: 1,
        enabled: true,
      },
      {
        id: 'pilar-evaluasi',
        label: '2. Evaluasi',
        sourceType: 'tree_node',
        targetLevel: 'indikator_program',
        targetRefIds: ['__kinerja_evaluasi_program__'],
        bobot: 1,
        enabled: true,
      },
      {
        id: 'pilar-keuangan',
        label: '3. Keuangan',
        sourceType: 'manual',
        bobot: 1,
        enabled: true,
        manualTargetTw: [100, 100, 100, 100],
        manualRealTw: [null, null, null, null],
      },
    ],
  };

  const res = computeAllRealisasiRows({
    selectedYear: 2026,
    tahapan: 'Penetapan',
    tujuans: db.tujuans || [],
    programs,
    renjaState,
    renaksiState,
    angkasState,
    realisasiState,
    bidangList: [],
    pegawaiList: [],
  });

  const indSel = res.byNodeKey.get('indikator_program__ind-5.03.01-1')!;
  assert.ok(indSel.keselarasanContext);
  assert.deepStrictEqual(indSel.keselarasanContext.autoKeuanganSerapanSdTw, [
    90,
    75,
    65,
    null,
  ]);
  assert.ok(indSel.breakdownItems && indSel.breakdownItems.length === 3);
  const pilar1 = indSel.breakdownItems[0];
  const pilar2 = indSel.breakdownItems[1];
  const pilar3 = indSel.breakdownItems[2];
  assert.strictEqual(pilar1.capSdTw[0], 85);
  assert.strictEqual(pilar1.capSdTw[2], 95);
  // Verifikasi Pilar 2 memakai Penetapan di TW I-II & Perubahan di TW III (ind-5.03.01-2: 100% di TW1, 50% di TW3 Perubahan)
  const ind2Pen = res.byNodeKey.get('indikator_program__ind-5.03.01-2');
  assert.ok(ind2Pen);
  assert.strictEqual(ind2Pen.capSdTw[2], 100);
  // Pilar 2 tetap memakai target Perubahan di TW III sehingga nilainya lebih rendah dari TW I Penetapan
  assert.ok((pilar2.capSdTw[2] ?? 0) < (pilar2.capSdTw[0] ?? 0));
  assert.strictEqual(pilar3.capSdTw[0], 100);
  assert.strictEqual(pilar3.capSdTw[1], 90);
  assert.strictEqual(pilar3.capSdTw[2], 80);
  assert.strictEqual(pilar3.capSdTw[3], null);
  // Verifikasi Capaian = (Pilar 1 + Pilar 2 + Pilar 3) / 3
  for (const q of [0, 1, 2] as const) {
    const expected =
      Math.round(
        (((pilar1.rawCapSdTw?.[q] ?? pilar1.capSdTw[q] ?? 0) +
          (pilar2.rawCapSdTw?.[q] ?? pilar2.capSdTw[q] ?? 0) +
          (pilar3.rawCapSdTw?.[q] ?? pilar3.capSdTw[q] ?? 0)) /
          3) *
          100
      ) / 100;
    assert.strictEqual(indSel.realTw[q], expected);
  }
  assert.strictEqual(indSel.realTw[3], null);
});
