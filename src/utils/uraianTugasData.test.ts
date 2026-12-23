/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { MasterPegawai } from '../types/master';
import { UraianTugasRecord } from '../types/renstra';
import {
  computeUraianTugasMetrics,
  matchesUraianTugasYear,
} from './uraianTugasData';

const SAMPLE_PEGAWAI: MasterPegawai[] = [
  {
    id: 'p1',
    nip: '198501012010011001',
    nama: 'Budi Santoso',
    jabatan: 'Analis SDM Aparatur',
    bidangId: 'bid-1',
    bidangNama: 'Sekretariat',
    peran: 'Pengampu Subkegiatan',
    statusKepegawaian: 'PNS',
    email: 'budi@pemda.go.id',
    telepon: '081200000001',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
  {
    id: 'p2',
    nip: '199002022019032002',
    nama: 'Siti Aminah',
    jabatan: 'Pranata Komputer',
    bidangId: 'bid-1',
    bidangNama: 'Sekretariat',
    peran: 'Pengampu Subkegiatan',
    statusKepegawaian: 'P3K',
    email: 'siti@pemda.go.id',
    telepon: '081200000002',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
  {
    id: 'p3',
    nip: '199403032022011003',
    nama: 'Rizky Pratama',
    jabatan: 'Pengadministrasi Perkantoran',
    bidangId: 'bid-1',
    bidangNama: 'Sekretariat',
    peran: 'Pengampu Subkegiatan',
    statusKepegawaian: 'P3KPW',
    email: 'rizky@pemda.go.id',
    telepon: '081200000003',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
];

test('Individu akumulatif menghitung s.d. TW dan capaian tahunan dengan benar', () => {
  const rec: UraianTugasRecord = {
    id: 'ut-1',
    year: 2026,
    jenis: 'individu',
    bidangId: 'bid-1',
    pengampuNips: ['198501012010011001'],
    uraianTugas: 'Penyusunan telaahan staf kepegawaian non-pohon kinerja',
    indikator: 'Jumlah dokumen telaahan staf',
    satuan: 'Dokumen',
    tipeIndikator: 'akumulatif',
    targetTahunan: 12,
    targetTw: [3, 3, 3, 3],
    realisasiMode: 'sama_semua',
    realisasiBersamaTw: [3, 2, null, null],
    isActive: true,
    updatedAt: '2026-04-01T00:00:00.000Z',
  };

  const metrics = computeUraianTugasMetrics(rec, SAMPLE_PEGAWAI);
  assert.deepEqual(metrics.targetSdTw, [3, 6, 9, 12]);
  assert.deepEqual(metrics.realSdTw, [3, 5, null, null]);
  assert.deepEqual(metrics.capTw, [100, 66.67, null, null]);
  assert.deepEqual(metrics.capSdTw, [100, 83.33, null, null]);
  assert.equal(metrics.realTahunan, 5);
  assert.equal(metrics.capTahunan, 41.67);
  assert.equal(metrics.memberMetrics.length, 1);
  assert.equal(metrics.memberMetrics[0].nama, 'Budi Santoso');
});

test('Tim Kerja mode sama_semua membagikan realisasi & capaian yang sama ke semua anggota', () => {
  const rec: UraianTugasRecord = {
    id: 'ut-2',
    year: 2026,
    jenis: 'tim',
    namaTim: 'Tim Kerja Reformasi Birokrasi',
    bidangId: 'bid-1',
    pengampuNips: ['198501012010011001', '199002022019032002'],
    uraianTugas: 'Pendampingan evaluasi Zona Integritas SKPD',
    indikator: 'Persentase kelengkapan LKE ZI',
    satuan: '%',
    tipeIndikator: 'data_terakhir',
    targetTahunan: 100,
    targetTw: [50, 75, 90, 100],
    realisasiMode: 'sama_semua',
    realisasiBersamaTw: [50, 75, null, null],
    isActive: true,
    updatedAt: '2026-06-30T00:00:00.000Z',
  };

  const metrics = computeUraianTugasMetrics(rec, SAMPLE_PEGAWAI);
  assert.deepEqual(metrics.targetSdTw, [50, 75, 90, 100]);
  assert.deepEqual(metrics.capSdTw, [100, 100, null, null]);
  assert.equal(metrics.realTahunan, 75);
  assert.equal(metrics.capTahunan, 75);
  assert.equal(metrics.memberMetrics.length, 2);
  assert.equal(metrics.memberMetrics[0].capTahunan, 75);
  assert.equal(metrics.memberMetrics[1].capTahunan, 75);
});

test('Tim Kerja mode beda_per_anggota memakai target sama namun realisasi & capaian berbeda per anggota', () => {
  const rec: UraianTugasRecord = {
    id: 'ut-3',
    year: 2026,
    jenis: 'tim',
    namaTim: 'Tim Layanan Administrasi Terpadu',
    bidangId: 'bid-1',
    pengampuNips: [
      '198501012010011001',
      '199002022019032002',
      '199403032022011003',
    ],
    uraianTugas: 'Verifikasi berkas layanan kepegawaian',
    indikator: 'Jumlah berkas terverifikasi per anggota',
    satuan: 'Berkas',
    tipeIndikator: 'akumulatif',
    targetTahunan: 40,
    targetTw: [10, 10, 10, 10],
    realisasiMode: 'beda_per_anggota',
    realisasiBersamaTw: [null, null, null, null],
    realisasiPerAnggotaTw: {
      '198501012010011001': [10, 10, null, null], // s.d. TW II = 20 -> 100% s.d. TW II, 50% tahunan
      '199002022019032002': [8, 8, null, null],   // s.d. TW II = 16 -> 80% s.d. TW II, 40% tahunan
      '199403032022011003': [6, 6, null, null],   // s.d. TW II = 12 -> 60% s.d. TW II, 30% tahunan
    },
    isActive: true,
    updatedAt: '2026-06-30T00:00:00.000Z',
  };

  const metrics = computeUraianTugasMetrics(rec, SAMPLE_PEGAWAI);
  assert.deepEqual(metrics.targetSdTw, [10, 20, 30, 40]);

  // Individual member capaian
  assert.equal(metrics.memberMetrics[0].capSdTw[1], 100);
  assert.equal(metrics.memberMetrics[0].capTahunan, 50);

  assert.equal(metrics.memberMetrics[1].capSdTw[1], 80);
  assert.equal(metrics.memberMetrics[1].capTahunan, 40);

  assert.equal(metrics.memberMetrics[2].capSdTw[1], 60);
  assert.equal(metrics.memberMetrics[2].capTahunan, 30);

  // Team average across the 3 members: (100+80+60)/3 = 80, (50+40+30)/3 = 40
  assert.equal(metrics.capSdTw[0], 80);
  assert.equal(metrics.capSdTw[1], 80);
  assert.equal(metrics.capTahunan, 40);
});

test('P3KPW lintas tahun (Akumulatif) menghitung sub-total 2027 = 193 dan OKT 2026 - SEP 2027 = 257 persis seperti tabel', () => {
  const rec: UraianTugasRecord = {
    id: 'ut-p3kpw-1',
    year: 2026,
    periodeMode: 'p3kpw_lintas_tahun',
    lintasTahunStartQuarter: 4,
    jenis: 'individu',
    bidangId: 'bid-1',
    pengampuNips: ['199403032022011003'],
    uraianTugas: 'Terlaksananya pelayanan akomodasi pimpinan dan operasional kantor',
    indikator: 'Jumlah laporan kegiatan pelayanan akomodasi pimpinan dan operasional kantor',
    satuan: 'Laporan',
    tipeIndikator: 'akumulatif',
    targetTahunan: 257,
    targetTw: [64, 63, 64, 66],
    realisasiMode: 'sama_semua',
    realisasiBersamaTw: [64, 63, 64, null],
    isActive: true,
    updatedAt: '2026-11-23T00:00:00.000Z',
  };

  assert.equal(matchesUraianTugasYear(rec, 2026), true);
  assert.equal(matchesUraianTugasYear(rec, 2027), true);
  assert.equal(matchesUraianTugasYear(rec, 2028), false);

  const metrics = computeUraianTugasMetrics(rec, SAMPLE_PEGAWAI);
  assert.equal(metrics.isLintasTahun, true);
  assert.equal(metrics.periodeLabel, 'OKT 2026 - SEP 2027');
  assert.deepEqual(
    metrics.quarterSlots.map((s) => s.label),
    ['TW IV 2026', 'TW I 2027', 'TW II 2027', 'TW III 2027']
  );
  assert.equal(metrics.yearBreakdowns[2026].target, 64);
  assert.equal(metrics.yearBreakdowns[2026].realisasi, 64);
  assert.equal(metrics.yearBreakdowns[2026].capaian, 100);

  assert.equal(metrics.yearBreakdowns[2027].target, 193);
  assert.equal(metrics.yearBreakdowns[2027].realisasi, 127);
  assert.equal(metrics.yearBreakdowns[2027].capaian, 65.8);

  assert.equal(metrics.targetPeriodeTotal, 257);
  assert.equal(metrics.realTahunan, 191);
  assert.equal(metrics.capTahunan, 74.32);
});

test('P3KPW lintas tahun (Data Terakhir) mempertahankan nilai terakhir pada sub-total 2027 dan kontrak penuh', () => {
  const rec: UraianTugasRecord = {
    id: 'ut-p3kpw-2',
    year: 2026,
    periodeMode: 'p3kpw_lintas_tahun',
    lintasTahunStartQuarter: 4,
    jenis: 'individu',
    bidangId: 'bid-1',
    pengampuNips: ['199403032022011003'],
    uraianTugas: 'Terlaksananya pemeliharaan aplikasi kepegawaian',
    indikator: 'Jumlah aplikasi kepegawaian yang dipelihara',
    satuan: 'Aplikasi',
    tipeIndikator: 'data_terakhir',
    targetTahunan: 3,
    targetTw: [3, 3, 3, 3],
    realisasiMode: 'sama_semua',
    realisasiBersamaTw: [3, 3, null, null],
    isActive: true,
    updatedAt: '2026-11-23T00:00:00.000Z',
  };

  const metrics = computeUraianTugasMetrics(rec, SAMPLE_PEGAWAI);
  assert.equal(metrics.yearBreakdowns[2026].target, 3);
  assert.equal(metrics.yearBreakdowns[2027].target, 3);
  assert.equal(metrics.targetPeriodeTotal, 3);
  assert.equal(metrics.yearBreakdowns[2027].realisasi, 3);
  assert.equal(metrics.yearBreakdowns[2027].capaian, 100);
  assert.equal(metrics.capTahunan, 100);
});
