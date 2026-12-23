/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { MasterBidang, MasterPegawai } from '../types/master';
import { UraianTugasDatabaseState } from '../types/renstra';
import {
  computeUraianTugasMetrics,
  normalizeUraianTugasState,
  sortUraianTugasByUrutan,
} from './uraianTugasData';
import {
  buildUraianTugasTemplateSheet,
  parseUraianTugasImportText,
} from './uraianTugasImport';

const SAMPLE_BIDANG: MasterBidang[] = [
  {
    id: 'bid-01',
    kode: '01',
    nama: 'Sekretariat',
    singkatan: 'Sekretariat',
    kepalaBidang: 'Ratna',
    nipKepala: '1976',
    jumlahPegawai: 10,
    deskripsi: '',
    subkegiatanKodes: [],
  },
  {
    id: 'bid-02',
    kode: '02',
    nama: 'Bidang PPIK',
    singkatan: 'PPIK',
    kepalaBidang: 'Bambang',
    nipKepala: '1982',
    jumlahPegawai: 10,
    deskripsi: '',
    subkegiatanKodes: [],
  },
];

const SAMPLE_PEGAWAI: MasterPegawai[] = [
  {
    id: 'p1',
    nip: '199001012020011001',
    nama: 'Fathul Hadi, S.Kom.',
    jabatan: 'Pranata Komputer',
    bidangId: 'bid-02',
    bidangNama: 'Bidang PPIK',
    peran: 'Pengampu Subkegiatan',
    statusKepegawaian: 'P3KPW',
    email: 'fathul@pemda.go.id',
    telepon: '0811',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
  {
    id: 'p2',
    nip: '198902022021011002',
    nama: 'Heri Molyono, A.Md.',
    jabatan: 'Pengelola Umum Operasional',
    bidangId: 'bid-01',
    bidangNama: 'Sekretariat',
    peran: 'Pengampu Subkegiatan',
    statusKepegawaian: 'P3KPW',
    email: 'heri@pemda.go.id',
    telepon: '0812',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
  {
    id: 'p3',
    nip: '198503032010011003',
    nama: 'Budi Santoso, S.STP',
    jabatan: 'Analis SDM Aparatur',
    bidangId: 'bid-01',
    bidangNama: 'Sekretariat',
    peran: 'Pengampu Subkegiatan',
    statusKepegawaian: 'PNS',
    email: 'budi@pemda.go.id',
    telepon: '0813',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
];

test('parseUraianTugasImportText mendukung P3KPW JAN - SEP (TW I-III) dan OKT - DES (TW IV) serta urutan', () => {
  const tsvJanSep = [
    'Urutan\tJenis\tPegawai\tUraian Tugas\tIndikator\tSatuan\tTipe Indikator\tTarget TW I\tTarget TW II\tTarget TW III',
    '2\tIndividu\tFathul Hadi, S.Kom.\tTerlaksananya pengembangan aplikasi kepegawaian\tJumlah aplikasi\tAplikasi\tData Terakhir\t1\t1\t1',
    '1\tTim Kerja\tHeri Molyono, A.Md.\tPelayanan akomodasi pimpinan\tJumlah laporan\tLaporan\tAkumulatif\t64\t63\t64',
  ].join('\n');

  const resJanSep = parseUraianTugasImportText(tsvJanSep, {
    mode: 'p3kpw',
    year: 2026,
    p3kpwPeriode: 'jan_sep',
    pegawaiList: SAMPLE_PEGAWAI,
    bidangList: SAMPLE_BIDANG,
  });

  assert.equal(resJanSep.detectedMode, 'p3kpw');
  assert.equal(resJanSep.detectedP3kpwPeriode, 'jan_sep');
  assert.equal(resJanSep.validRecords.length, 2);

  const sorted = sortUraianTugasByUrutan(resJanSep.validRecords);
  assert.equal(sorted[0].urutan, 1);
  assert.equal(sorted[0].jenis, 'tim');
  assert.equal(sorted[0].bidangId, 'bid-01');
  assert.deepEqual(sorted[0].targetTw, [64, 63, 64, 0]);
  assert.equal(sorted[0].targetTahunan, 191);

  assert.equal(sorted[1].urutan, 2);
  assert.equal(sorted[1].bidangId, 'bid-02');
  assert.equal(sorted[1].tahapan, 'Penetapan');
  assert.equal(sorted[1].targetTahunan, 1);

  const tsvOktDes = [
    'Urutan\tJenis\tPegawai\tUraian Tugas\tIndikator\tSatuan\tTipe Indikator\tTarget TW IV',
    '1\tIndividu\tFathul Hadi, S.Kom.\tPemeliharaan aplikasi triwulan IV\tJumlah laporan pemeliharaan\tLaporan\tAkumulatif\t3',
  ].join('\n');

  const resOktDes = parseUraianTugasImportText(tsvOktDes, {
    mode: 'p3kpw',
    year: 2026,
    p3kpwPeriode: 'okt_des',
    pegawaiList: SAMPLE_PEGAWAI,
    bidangList: SAMPLE_BIDANG,
  });

  assert.equal(resOktDes.detectedP3kpwPeriode, 'okt_des');
  assert.equal(resOktDes.validRecords.length, 1);
  assert.deepEqual(resOktDes.validRecords[0].targetTw, [0, 0, 0, 3]);
  assert.equal(resOktDes.validRecords[0].targetTahunan, 3);

  const mOkt = computeUraianTugasMetrics(
    resOktDes.validRecords[0],
    SAMPLE_PEGAWAI
  );
  assert.equal(mOkt.targetPeriodeTotal, 3);
  assert.equal(mOkt.p3kpwPeriode, 'okt_des');
});

test('parseUraianTugasImportText menyederhanakan Tim Kerja seperti Individu (1 pengampu, tanpa Nama Tim & Bidang) dan hormati tahapan', () => {
  const csvQuoted = [
    'Urutan,Jenis,Pegawai,Uraian Tugas,Indikator,Satuan,Tipe Indikator,Target TW I,Target TW II,Target TW III,Target TW IV',
    '1,Individu,Budi Santoso,Penyusunan telaahan staf,Jumlah dokumen telaahan,Dokumen,Akumulatif,3,3,3,3',
    '2,Tim Kerja,"Fathul Hadi, S.Kom.",Verifikasi layanan kepegawaian,Jumlah berkas terverifikasi,Berkas,Akumulatif,10,10,10,10',
  ].join('\n');

  const res = parseUraianTugasImportText(csvQuoted, {
    mode: 'reguler',
    year: 2026,
    tahapan: 'Perubahan',
    pegawaiList: SAMPLE_PEGAWAI,
    bidangList: SAMPLE_BIDANG,
  });

  assert.equal(res.detectedMode, 'reguler');
  assert.equal(res.validRecords.length, 2);

  const tim = res.validRecords[1];
  assert.equal(tim.jenis, 'tim');
  assert.equal(tim.tahapan, 'Perubahan');
  assert.equal(tim.namaTim, undefined);
  assert.equal(tim.realisasiMode, 'sama_semua');
  assert.deepEqual(tim.pengampuNips, ['199001012020011001']);
  assert.equal(tim.bidangId, 'bid-02');
  assert.equal(tim.targetTahunan, 40);
});

test('normalizeUraianTugasState menggandakan data non-P3KPW v1 ke Penetapan & Perubahan secara idempoten', () => {
  const legacyState: UraianTugasDatabaseState = {
    version: 1,
    lastUpdated: '2026-01-01T00:00:00.000Z',
    items: [
      {
        id: 'ut-legacy-1',
        year: 2026,
        jenis: 'individu',
        bidangId: 'bid-01',
        pengampuNips: ['198503032010011003'],
        uraianTugas: 'Tugas Lama',
        indikator: 'Jumlah Dokumen',
        satuan: 'Dokumen',
        tipeIndikator: 'akumulatif',
        targetTahunan: 12,
        targetTw: [3, 3, 3, 3],
        realisasiMode: 'sama_semua',
        realisasiBersamaTw: [3, null, null, null],
        isActive: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'ut-p3-1',
        year: 2026,
        periodeMode: 'p3kpw_lintas_tahun',
        jenis: 'individu',
        bidangId: 'bid-02',
        pengampuNips: ['199001012020011001'],
        uraianTugas: 'Tugas P3KPW',
        indikator: 'Jumlah Aplikasi',
        satuan: 'Aplikasi',
        tipeIndikator: 'data_terakhir',
        targetTahunan: 1,
        targetTw: [1, 1, 1, 1],
        realisasiMode: 'sama_semua',
        realisasiBersamaTw: [1, null, null, null],
        isActive: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  };

  const migrated = normalizeUraianTugasState(legacyState);
  assert.equal(migrated.version, 2);
  // Non-P3KPW legacy becomes 2 items (Penetapan + Perubahan); P3KPW stays 1 (Penetapan only)
  assert.equal(migrated.items.length, 3);
  assert.ok(
    migrated.items.some(
      (i) => i.id === 'ut-legacy-1' && i.tahapan === 'Penetapan'
    )
  );
  assert.ok(
    migrated.items.some(
      (i) => i.id === 'ut-legacy-1__perubahan' && i.tahapan === 'Perubahan'
    )
  );
  const p3 = migrated.items.find((i) => i.id === 'ut-p3-1');
  assert.equal(p3?.periodeMode, 'p3kpw');
  assert.equal(p3?.tahapan, 'Penetapan');
  assert.equal(p3?.p3kpwPeriode, 'jan_sep');

  // Re-running migration must remain idempotent
  const migratedAgain = normalizeUraianTugasState(migrated);
  assert.equal(migratedAgain.items.length, 3);
});

test('buildUraianTugasTemplateSheet menghasilkan template Excel valid untuk P3KPW dan Reguler', () => {
  const sheetJanSep = buildUraianTugasTemplateSheet(
    'p3kpw',
    2026,
    'jan_sep',
    SAMPLE_PEGAWAI
  );
  assert.ok(sheetJanSep.headers.includes('Target TW I'));
  assert.ok(sheetJanSep.headers.includes('Target TW III'));
  assert.ok(!sheetJanSep.headers.includes('Target TW IV'));

  const sheetOktDes = buildUraianTugasTemplateSheet(
    'p3kpw',
    2026,
    'okt_des',
    SAMPLE_PEGAWAI
  );
  assert.ok(sheetOktDes.headers.includes('Target TW IV'));
  assert.ok(!sheetOktDes.headers.includes('Target TW I'));
});
