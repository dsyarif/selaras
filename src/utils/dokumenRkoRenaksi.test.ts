/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { MasterBidang, MasterPegawai } from '../types/master';
import {
  AngkasDatabaseState,
  RealisasiDatabaseState,
  RenaksiDatabaseState,
  RenjaDatabaseState,
  RenstraProgram,
  RenstraTujuan,
} from '../types/renstra';
import { DEFAULT_WALI_KOTA, WALIKOTA_ATASAN_KEY } from './masterData';
import { buildDokumenRkoModel } from './dokumenRkoData';
import { buildDokumenRkoPrintHtml } from './dokumenRkoPrint';
import { buildDokumenRenaksiModel } from './dokumenRenaksiData';
import { buildDokumenRenaksiPrintHtml } from './dokumenRenaksiPrint';
import { buildDokumenRkoDocxBytes } from './dokumenRkoDocx';
import { buildDokumenRenaksiDocxBytes } from './dokumenRenaksiDocx';
import { DocxImageAsset } from './docxHelper';

const SAMPLE_BIDANG: MasterBidang[] = [
  {
    id: 'bid-01',
    kode: '01',
    nama: 'Sekretariat',
    singkatan: 'Sekretariat',
    kepalaBidang: 'FEBRY WAHYU SETYANINGSIH',
    nipKepala: '19810216 200604 2 004',
    jumlahPegawai: 3,
    deskripsi: '',
    subkegiatanKodes: [],
  },
  {
    id: 'bid-sub',
    kode: '01A',
    nama: 'Sub. Bagian Perencanaan, Evaluasi dan Keuangan',
    singkatan: 'Perencanaan',
    kepalaBidang: 'WAHYUNINGSIH, S.E., M.M.',
    nipKepala: '19830101 200901 2 001',
    jumlahPegawai: 2,
    deskripsi: '',
    subkegiatanKodes: [],
  },
  {
    id: 'bid-03',
    kode: '03',
    nama: 'Bidang Mutasi dan Promosi ASN',
    singkatan: 'Mutasi & Promosi',
    kepalaBidang: 'KABID MUTASI',
    nipKepala: '19850720 200801 2 006',
    jumlahPegawai: 3,
    deskripsi: '',
    subkegiatanKodes: [],
  },
];

const SAMPLE_PEGAWAI: MasterPegawai[] = [
  {
    id: 'p-kaban',
    nip: '19720913 199803 1 001',
    nama: 'RUSMANI BUDIHARJO, A.KS., M.M.',
    jabatan:
      'Kepala Badan Kepegawaian dan Pengembangan Sumber Daya Manusia Kota Pekalongan',
    bidangId: 'bid-01',
    bidangNama: 'Sekretariat',
    peran: 'Kepala SKPD',
    tingkatJabatanPk: 'kepala_opd',
    atasanNip: WALIKOTA_ATASAN_KEY,
    pangkatGolongan: 'Pembina Utama Muda (IV/c)',
    statusKepegawaian: 'PNS',
    email: 'kaban@pemda.go.id',
    telepon: '0811',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
  {
    id: 'p-ppik',
    nip: '19810101 200604 1 002',
    nama: 'Yogi Hardianto, S.Kom., M.Sc.',
    jabatan: 'Kepala Bidang Pengadaan, Informasi Dan Pembinaan Pegawai',
    bidangId: 'bid-03',
    bidangNama: 'PPIK',
    peran: 'PPTK',
    tingkatJabatanPk: 'eselon_iii',
    email: 'ppik@pemda.go.id',
    telepon: '0812',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
  {
    id: 'p-umum',
    nip: '19820202 200801 2 003',
    nama: 'Erna Catur Setyaningrum, S.M.',
    jabatan: 'Kasubbag. Umum dan Kepegawaian',
    bidangId: 'bid-01',
    bidangNama: 'Sekretariat',
    peran: 'PPTK',
    tingkatJabatanPk: 'eselon_iv',
    email: 'umum@pemda.go.id',
    telepon: '0813',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
  {
    id: 'p-mutasi',
    nip: '19830303 200801 2 004',
    nama: 'Malihatus S., S.K.M., M.H.',
    jabatan: 'Kepala Bidang Mutasi Dan Promosi ASN',
    bidangId: 'bid-03',
    bidangNama: 'Mutasi',
    peran: 'PPTK',
    tingkatJabatanPk: 'eselon_iii',
    email: 'mutasi@pemda.go.id',
    telepon: '0814',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
  {
    id: 'p-perenc',
    nip: '19840404 200901 2 005',
    nama: 'Wahyuningsih, S.E., M.M.',
    jabatan: 'Kasubbag. Perencanaan, Evaluasi dan Keuangan',
    bidangId: 'bid-sub',
    bidangNama: 'Sub. Bagian Perencanaan, Evaluasi dan Keuangan',
    peran: 'PPTK',
    tingkatJabatanPk: 'eselon_iv',
    email: 'perenc@pemda.go.id',
    telepon: '0815',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
  {
    id: 'p-bangkom',
    nip: '19850505 201001 2 006',
    nama: 'Mareta Setyo H., S.E., M.Si.',
    jabatan: 'Kepala Bidang Pengembangan SDM Dan Kompetensi ASN',
    bidangId: 'bid-03',
    bidangNama: 'Bangkom',
    peran: 'PPTK',
    tingkatJabatanPk: 'eselon_iii',
    email: 'bangkom@pemda.go.id',
    telepon: '0816',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
  {
    id: 'p-sekretaris',
    nip: '19810216 200604 2 004',
    nama: 'Febry Wahyu Setyaningsih, S.Psi, M.Si.',
    jabatan: 'Sekretaris BKPSDM Kota Pekalongan',
    bidangId: 'bid-01',
    bidangNama: 'Sekretariat',
    peran: 'PPTK',
    tingkatJabatanPk: 'eselon_iii',
    email: 'sekretaris@pemda.go.id',
    telepon: '0817',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
];

const SAMPLE_TUJUANS: RenstraTujuan[] = [
  {
    id: 'tuj-1',
    level: 'tujuan',
    kode: 'T.01',
    nama: 'Meningkatkan kualitas manajemen ASN dalam rangka peningkatan kualitas layanan publik',
    pagu: { 2026: 0 },
    indikatorList: [
      {
        id: 'ind-tuj-1',
        level: 'indikator_tujuan',
        tujuanKode: 'T.01',
        tujuanNama:
          'Meningkatkan kualitas manajemen ASN dalam rangka peningkatan kualitas layanan publik',
        nama: 'Indeks kepuasan masyarakat (IKM) OPD',
        satuan: 'Indeks',
        baseline2024: 99,
        targets: { 2026: 99.48 },
        pagu: { 2026: 0 },
        sasarans: [
          {
            id: 'sas-1',
            level: 'sasaran',
            kode: 'S.01',
            nama: 'Meningkatnya akuntabilitas kinerja perangkat daerah',
            parentTujuanKode: 'T.01',
            parentIndikatorTujuanId: 'ind-tuj-1',
            parentIndikatorTujuanNama: 'Indeks kepuasan masyarakat (IKM) OPD',
            pagu: { 2026: 0 },
            indikatorList: [
              {
                id: 'ind-sas-1',
                level: 'indikator_sasaran',
                sasaranKode: 'S.01',
                sasaranNama:
                  'Meningkatnya akuntabilitas kinerja perangkat daerah',
                nama: 'Nilai SAKIP OPD',
                satuan: 'Nilai',
                baseline2024: 83,
                targets: { 2026: 84.02 },
                pagu: { 2026: 0 },
                isIKU: true,
                programKodes: ['5.03.01'],
              },
            ],
          },
        ],
      },
      {
        id: 'ind-tuj-2',
        level: 'indikator_tujuan',
        tujuanKode: 'T.01',
        tujuanNama:
          'Meningkatkan kualitas manajemen ASN dalam rangka peningkatan kualitas layanan publik',
        nama: 'Indeks Sistem Manajemen Aparatur Sipil Negara (Merit Sistem)',
        satuan: 'Indeks',
        baseline2024: 0.81,
        targets: { 2026: 0.82 },
        pagu: { 2026: 0 },
        sasarans: [
          {
            id: 'sas-2',
            level: 'sasaran',
            kode: 'S.02',
            nama: 'Meningkatnya tata kelola manajemen ASN',
            parentTujuanKode: 'T.01',
            parentIndikatorTujuanId: 'ind-tuj-2',
            parentIndikatorTujuanNama:
              'Indeks Sistem Manajemen Aparatur Sipil Negara (Merit Sistem)',
            pagu: { 2026: 0 },
            indikatorList: [
              {
                id: 'ind-sas-2',
                level: 'indikator_sasaran',
                sasaranKode: 'S.02',
                sasaranNama: 'Meningkatnya tata kelola manajemen ASN',
                nama: 'Rata-rata skor nilai merit sistem komponen manajemen ASN',
                satuan: 'Skor',
                baseline2024: 3.3,
                targets: { 2026: 3.39 },
                pagu: { 2026: 0 },
                isIKU: false,
                programKodes: [],
              },
            ],
          },
        ],
      },
    ],
  },
];

const SAMPLE_PROGRAMS: RenstraProgram[] = [
  {
    id: 'prog-1',
    kode: '5.03.01',
    nama: 'Program Penunjang Urusan Pemerintahan Daerah Kabupaten/Kota',
    outcome: 'Tata kelola baik',
    pagu: { 2026: 11961000 },
    indikatorList: [
      {
        id: 'ip-1',
        programKode: '5.03.01',
        nama: 'Persentase keselarasan perencanaan, kinerja evaluasi dan kinerja keuangan perangkat daerah',
        satuan: 'Persen',
        baseline2024: 100,
        targets: { 2026: 100 },
        pagu: { 2026: 11961000 },
        kegiatans: [
          {
            id: 'keg-1',
            kode: '5.03.01.2.01',
            nama: 'Perencanaan, Penganggaran, dan Evaluasi Kinerja Perangkat Daerah',
            outcomeOutput: 'Dokumen perencanaan',
            indikator:
              'Persentase ketercapaian perencanaan, penganggaran, dan evaluasi kinerja perangkat daerah',
            satuan: 'Persen',
            parentProgramKode: '5.03.01',
            parentIndikatorProgramId: 'ip-1',
            baseline2024: { target: 100 },
            targets: { 2026: 100 },
            pagu: { 2026: 11961000 },
            subkegiatans: [
              {
                id: 'sub-1',
                kode: '5.03.01.2.01.0001',
                nama: 'Penyusunan Dokumen Perencanaan Perangkat Daerah',
                outcomeOutput: 'Dokumen Perencanaan',
                indikator: 'Jumlah Dokumen Perencanaan Perangkat Daerah',
                satuan: 'Dokumen',
                parentKegiatanKode: '5.03.01.2.01',
                baseline2024: { target: 2 },
                targets: { 2026: 2 },
                pagu: { 2026: 790000 },
              },
              {
                id: 'sub-2',
                kode: '5.03.01.2.01.0002',
                nama: 'Koordinasi dan Penyusunan Dokumen RKA-SKPD',
                outcomeOutput: 'Dokumen RKA',
                indikator: 'Jumlah Dokumen RKA-SKPD',
                satuan: 'Dokumen',
                parentKegiatanKode: '5.03.01.2.01',
                baseline2024: { target: 2 },
                targets: { 2026: 2 },
                pagu: { 2026: 11171000 },
              },
            ],
          },
        ],
      },
      {
        id: 'ip-2',
        programKode: '5.03.01',
        nama: 'Persentase ketersediaan layanan administrasi kepegawaian',
        satuan: 'Persen',
        baseline2024: 100,
        targets: { 2026: 100 },
        pagu: { 2026: 0 },
        kegiatans: [
          {
            id: 'keg-2',
            kode: '5.03.01.2.06',
            nama: 'Administrasi Umum Perangkat Daerah',
            outcomeOutput: 'Administrasi umum',
            indikator: 'Persentase ketercapaian administrasi umum',
            satuan: 'Persen',
            parentProgramKode: '5.03.01',
            parentIndikatorProgramId: 'ip-2',
            baseline2024: { target: 100 },
            targets: { 2026: 100 },
            pagu: { 2026: 5000000 },
            subkegiatans: [
              {
                id: 'sub-3',
                kode: '5.03.01.2.06.0001',
                nama: 'Penyediaan Komponen Instalasi Listrik',
                outcomeOutput: 'Paket listrik',
                indikator: 'Jumlah Paket Komponen Instalasi Listrik',
                satuan: 'Paket',
                parentKegiatanKode: '5.03.01.2.06',
                baseline2024: { target: 2 },
                targets: { 2026: 2 },
                pagu: { 2026: 5000000 },
              },
            ],
          },
        ],
      },
    ],
  },
];

const SAMPLE_RENJA: RenjaDatabaseState = {
  version: 4,
  lastUpdated: '2026-09-21T00:00:00.000Z',
  penetapan: {},
  perubahan: {
    '2026__5.03.01.2.01.0001': {
      key: '2026__5.03.01.2.01.0001',
      year: 2026,
      subkegiatanKode: '5.03.01.2.01.0001',
      nama: 'Penyusunan Dokumen Perencanaan Perangkat Daerah',
      outputSubkegiatan: 'Dokumen',
      indikator: 'Jumlah Dokumen Perencanaan Perangkat Daerah',
      satuan: 'Dokumen',
      target: 2,
      pagu: 790000,
      sumberDana: 'DAU, PAD',
      bidangId: 'bid-sub',
      pengampuNip: '',
      isActive: true,
    },
    '2026__5.03.01.2.01.0002': {
      key: '2026__5.03.01.2.01.0002',
      year: 2026,
      subkegiatanKode: '5.03.01.2.01.0002',
      nama: 'Koordinasi dan Penyusunan Dokumen RKA-SKPD',
      outputSubkegiatan: 'Dokumen',
      indikator: 'Jumlah Dokumen RKA-SKPD',
      satuan: 'Dokumen',
      target: 2,
      pagu: 11171000,
      sumberDana: 'DAU',
      bidangId: 'bid-01',
      pengampuNip: '',
      isActive: true,
    },
    '2026__5.03.01.2.06.0001': {
      key: '2026__5.03.01.2.06.0001',
      year: 2026,
      subkegiatanKode: '5.03.01.2.06.0001',
      nama: 'Penyediaan Komponen Instalasi Listrik',
      outputSubkegiatan: 'Paket',
      indikator: 'Jumlah Paket Komponen Instalasi Listrik',
      satuan: 'Paket',
      target: 2,
      pagu: 5000000,
      bidangId: 'bid-03',
      pengampuNip: '',
      isActive: true,
    },
  },
  metaPerubahan: {
    '2026__indikator_tujuan__ind-tuj-1': {
      key: '2026__indikator_tujuan__ind-tuj-1',
      year: 2026,
      level: 'indikator_tujuan',
      refId: 'ind-tuj-1',
      target: 99.48,
      bidangId: 'bid-01',
      pengampuNips: [],
      tipeIndikator: 'data_terakhir',
      isActive: true,
    },
    '2026__indikator_tujuan__ind-tuj-2': {
      key: '2026__indikator_tujuan__ind-tuj-2',
      year: 2026,
      level: 'indikator_tujuan',
      refId: 'ind-tuj-2',
      target: 0.82,
      bidangId: 'bid-01',
      pengampuNips: [],
      tipeIndikator: 'data_terakhir',
      isActive: true,
    },
    '2026__indikator_sasaran__ind-sas-1': {
      key: '2026__indikator_sasaran__ind-sas-1',
      year: 2026,
      level: 'indikator_sasaran',
      refId: 'ind-sas-1',
      target: 84.02,
      bidangId: 'bid-01',
      pengampuNips: [],
      tipeIndikator: 'data_terakhir',
      isActive: true,
    },
    '2026__indikator_sasaran__ind-sas-2': {
      key: '2026__indikator_sasaran__ind-sas-2',
      year: 2026,
      level: 'indikator_sasaran',
      refId: 'ind-sas-2',
      target: 3.39,
      bidangId: 'bid-01',
      pengampuNips: [],
      tipeIndikator: 'data_terakhir',
      isActive: true,
    },
    '2026__indikator_program__ip-1': {
      key: '2026__indikator_program__ip-1',
      year: 2026,
      level: 'indikator_program',
      refId: 'ip-1',
      target: 100,
      bidangId: 'bid-01',
      pengampuNips: [],
      tipeIndikator: 'data_terakhir',
      isActive: true,
    },
    '2026__indikator_program__ip-2': {
      key: '2026__indikator_program__ip-2',
      year: 2026,
      level: 'indikator_program',
      refId: 'ip-2',
      target: 100,
      bidangId: 'bid-03',
      pengampuNips: [],
      tipeIndikator: 'data_terakhir',
      isActive: true,
    },
  },
};

const SAMPLE_RENAKSI: RenaksiDatabaseState = {
  version: 1,
  lastUpdated: '2026-09-21T00:00:00.000Z',
  penetapan: {},
  perubahan: {
    '2026__indikator_tujuan__ind-tuj-1': {
      key: '2026__indikator_tujuan__ind-tuj-1',
      year: 2026,
      level: 'indikator_tujuan',
      refId: 'ind-tuj-1',
      tipeIndikator: 'data_terakhir',
      tw1: 0,
      tw2: 99.48,
      tw3: 0,
      tw4: 99.48,
    },
    '2026__indikator_tujuan__ind-tuj-2': {
      key: '2026__indikator_tujuan__ind-tuj-2',
      year: 2026,
      level: 'indikator_tujuan',
      refId: 'ind-tuj-2',
      tipeIndikator: 'data_terakhir',
      tw1: 0,
      tw2: 0,
      tw3: 0,
      tw4: 0.82,
    },
    '2026__indikator_sasaran__ind-sas-1': {
      key: '2026__indikator_sasaran__ind-sas-1',
      year: 2026,
      level: 'indikator_sasaran',
      refId: 'ind-sas-1',
      tipeIndikator: 'data_terakhir',
      tw1: 0,
      tw2: 0,
      tw3: 0,
      tw4: 84.02,
    },
    '2026__indikator_sasaran__ind-sas-2': {
      key: '2026__indikator_sasaran__ind-sas-2',
      year: 2026,
      level: 'indikator_sasaran',
      refId: 'ind-sas-2',
      tipeIndikator: 'data_terakhir',
      tw1: 0,
      tw2: 0,
      tw3: 0,
      tw4: 3.39,
    },
    '2026__indikator_program__ip-1': {
      key: '2026__indikator_program__ip-1',
      year: 2026,
      level: 'indikator_program',
      refId: 'ip-1',
      tipeIndikator: 'data_terakhir',
      tw1: 30,
      tw2: 50,
      tw3: 100,
      tw4: 100,
    },
    '2026__indikator_program__ip-2': {
      key: '2026__indikator_program__ip-2',
      year: 2026,
      level: 'indikator_program',
      refId: 'ip-2',
      tipeIndikator: 'data_terakhir',
      tw1: 20,
      tw2: 40,
      tw3: 75,
      tw4: 100,
    },
    '2026__subkegiatan__5.03.01.2.01.0001': {
      key: '2026__subkegiatan__5.03.01.2.01.0001',
      year: 2026,
      level: 'subkegiatan',
      refId: '5.03.01.2.01.0001',
      tipeIndikator: 'akumulatif',
      tw1: 0,
      tw2: 0,
      tw3: 2,
      tw4: 0,
    },
  },
};

const SAMPLE_ANGKAS: AngkasDatabaseState = {
  version: 1,
  lastUpdated: '2026-09-21T00:00:00.000Z',
  penetapan: {},
  perubahan: {
    '2026__5.03.01.2.01.0001': {
      key: '2026__5.03.01.2.01.0001',
      year: 2026,
      subkegiatanKode: '5.03.01.2.01.0001',
      nama: 'Penyusunan Dokumen Perencanaan Perangkat Daerah',
      months: [230000, 0, 0, 230000, 0, 0, 330000, 0, 0, 0, 0, 0],
      total: 790000,
    },
    '2026__5.03.01.2.01.0002': {
      key: '2026__5.03.01.2.01.0002',
      year: 2026,
      subkegiatanKode: '5.03.01.2.01.0002',
      nama: 'Koordinasi dan Penyusunan Dokumen RKA-SKPD',
      months: [
        1000000, 1000000, 1000000, 1000000, 1000000, 1000000, 1000000, 1000000,
        1000000, 1171000, 1000000, 0,
      ],
      total: 11171000,
    },
    '2026__5.03.01.2.06.0001': {
      key: '2026__5.03.01.2.06.0001',
      year: 2026,
      subkegiatanKode: '5.03.01.2.06.0001',
      nama: 'Penyediaan Komponen Instalasi Listrik',
      months: [0, 0, 0, 0, 0, 0, 2000000, 0, 0, 3000000, 0, 0],
      total: 5000000,
    },
  },
};

const EMPTY_REALISASI: RealisasiDatabaseState = {
  version: 1,
  lastUpdated: '2026-09-21T00:00:00.000Z',
  kinerjaPenetapan: {},
  kinerjaPerubahan: {},
  anggaranBulanan: {},
};

test('Dokumen RKO 11 kolom, kop gambar, sumber dana Renja, baris konsisten tanpa bold putih, dan normalisasi Sekretariat', () => {
  const rkoModel = buildDokumenRkoModel({
    tujuans: SAMPLE_TUJUANS,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    renaksiState: SAMPLE_RENAKSI,
    angkasState: SAMPLE_ANGKAS,
    realisasiState: EMPTY_REALISASI,
    bidangList: SAMPLE_BIDANG,
    pegawaiList: SAMPLE_PEGAWAI,
    waliKota: DEFAULT_WALI_KOTA,
    selectedYear: 2026,
    tahapan: 'Perubahan',
    sumberDanaList: ['DAU'],
    ttdAlign: 'left',
  });

  assert.equal(rkoModel.titleLine1, 'RENCANA KERJA OPERASIONAL (RKO) PERUBAHAN');
  assert.equal(rkoModel.titleLine2, 'BKPSDM KOTA PEKALONGAN TAHUN 2026');
  assert.equal(rkoModel.totalAnggaran, 16961000);
  assert.equal(rkoModel.ttdAlign, 'left');
  assert.equal(rkoModel.kopImageUrl, '/kop-bkpsdm-pekalongan.png');

  // Block pertama = Program (roll-up sumber dana DAU, PAD dari Renja & deduplikasi Sub. Bagian -> Sekretariat)
  const progBlk = rkoModel.blocks[0];
  assert.equal(progBlk.level, 'program');
  assert.equal(progBlk.indicators.length, 2);
  assert.equal(progBlk.anggaran, 16961000);
  assert.equal(progBlk.sumberAnggaran, 'DAU, PAD');
  assert.deepEqual(progBlk.penanggungJawabLines, [
    'Sekretariat',
    'Bidang Mutasi dan Promosi ASN',
  ]);
  assert.equal(progBlk.keuanganTw[0], 3230000);
  assert.equal(progBlk.keuanganAkumTw[3], 16961000);

  const sub1Blk = rkoModel.blocks.find(
    (b) => b.level === 'subkegiatan' && b.kode === '5.03.01.2.01.0001'
  );
  assert.ok(sub1Blk);
  assert.equal(sub1Blk.sumberAnggaran, 'DAU, PAD');
  assert.deepEqual(sub1Blk.penanggungJawabLines, ['Sekretariat']);

  const html = buildDokumenRkoPrintHtml(rkoModel);
  assert.ok(html.includes('RENCANA KERJA OPERASIONAL (RKO) PERUBAHAN'));
  assert.ok(html.includes('class="rko-kop-img"'));
  assert.ok(html.includes('/kop-bkpsdm-pekalongan.png'));
  assert.ok(!html.includes('>TARGET</th>'));
  assert.ok(html.includes('>TARGET FISIK TAHUNAN</th>'));
  assert.ok(html.includes('<th>11</th>'));
  assert.ok(!html.includes('colspan="12"'));
  // Sub Kegiatan white row must not carry bold class on Target Keuangan rows
  const firstWhiteBlockIdx = html.indexOf('<tr style="background:#FFFFFF;">');
  assert.ok(firstWhiteBlockIdx > -1);
  const firstWhiteSection = html.slice(
    firstWhiteBlockIdx,
    html.indexOf('</tbody>', firstWhiteBlockIdx)
  );
  assert.ok(!firstWhiteSection.includes('bold'));
  // Program rows fill full color left-to-right including JENIS TARGET row
  assert.ok(html.includes('<tr style="background:#FFF2CC;">'));
  assert.ok(html.includes('<tr style="background:#D9EAD3;">'));
  assert.ok(html.includes('Target Fisik Akumulatif'));
  assert.ok(html.includes('Target Keuangan Akumulatif'));
  assert.ok(html.includes('DAU, PAD'));
  assert.ok(html.includes('min-height: 96px'));
  assert.ok(html.includes('${ttd_pengirim}'));
});

test('Dokumen Renaksi memakai kop gambar, merge rowSpan Tujuan, colgroup clone, tanpa no halaman, Sekretariat, dan TTD 2 tingkat', () => {
  const rxModel = buildDokumenRenaksiModel({
    tujuans: SAMPLE_TUJUANS,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    renaksiState: SAMPLE_RENAKSI,
    realisasiState: EMPTY_REALISASI,
    bidangList: SAMPLE_BIDANG,
    pegawaiList: SAMPLE_PEGAWAI,
    waliKota: DEFAULT_WALI_KOTA,
    selectedYear: 2026,
    tahapan: 'Perubahan',
    tanggalIso: '2026-09-21',
  });

  assert.equal(rxModel.title, 'RENCANA AKSI PERUBAHAN TAHUN 2026');
  assert.equal(rxModel.kopImageUrl, '/kop-bkpsdm-pekalongan.png');
  assert.equal(rxModel.tujuanRows.length, 2);
  assert.equal(rxModel.tujuanRows[0].groupSize, 2);
  assert.equal(rxModel.tujuanRows[0].no, '1');
  assert.equal(rxModel.tujuanRows[0].kode, '1.');
  assert.deepEqual(rxModel.tujuanRows[0].sdTw, ['', '99.48', '', '99.48']);
  assert.equal(rxModel.tujuanRows[1].groupSize, 0);
  assert.equal(rxModel.tujuanRows[1].no, '');
  assert.equal(rxModel.tujuanRows[1].kode, '');
  assert.deepEqual(rxModel.tujuanRows[1].sdTw, ['', '', '', '0.82']);

  assert.equal(rxModel.sasaranRows.length, 2);
  assert.equal(rxModel.sasaranRows[0].groupSize, 1);
  assert.equal(rxModel.sasaranRows[0].kode, '1.1');
  assert.equal(rxModel.sasaranRows[1].groupSize, 1);
  assert.equal(rxModel.sasaranRows[1].kode, '1.2');

  const firstSub = rxModel.cascadingRows.find(
    (r) => r.kode === '5.03.01.2.01.0001'
  );
  assert.ok(firstSub);
  assert.equal(firstSub.penanggungJawab, 'Sekretariat');
  assert.deepEqual(firstSub.sdTw, ['0', '0', '2', '2']);

  // Top structural signatories sorted matching Gambar 2 + Kepala OPD anchor ${ttd_pengirim7}
  assert.equal(rxModel.topSignatories.length, 6);
  assert.equal(
    rxModel.topSignatories[0].jabatan,
    'Kasubbag. Perencanaan, Evaluasi dan Keuangan'
  );
  assert.equal(rxModel.topSignatories[0].anchorTte, '${ttd_pengirim1}');
  assert.equal(
    rxModel.topSignatories[1].jabatan,
    'Kasubbag. Umum dan Kepegawaian'
  );
  assert.equal(rxModel.topSignatories[1].anchorTte, '${ttd_pengirim2}');
  assert.equal(
    rxModel.topSignatories[2].jabatan,
    'Sekretaris BKPSDM Kota Pekalongan'
  );
  assert.equal(rxModel.topSignatories[2].anchorTte, '${ttd_pengirim3}');
  assert.equal(
    rxModel.topSignatories[3].jabatan,
    'Kepala Bidang Pengembangan SDM Dan Kompetensi ASN'
  );
  assert.equal(rxModel.topSignatories[3].anchorTte, '${ttd_pengirim4}');
  assert.equal(
    rxModel.topSignatories[4].jabatan,
    'Kepala Bidang Mutasi Dan Promosi ASN'
  );
  assert.equal(rxModel.topSignatories[4].anchorTte, '${ttd_pengirim5}');
  assert.equal(
    rxModel.topSignatories[5].jabatan,
    'Kepala Bidang Pengadaan, Informasi Dan Pembinaan Pegawai'
  );
  assert.equal(rxModel.topSignatories[5].anchorTte, '${ttd_pengirim6}');
  assert.equal(rxModel.anchorTte, '${ttd_pengirim7}');

  const html = buildDokumenRenaksiPrintHtml(rxModel);
  assert.ok(html.includes('class="kop-img"'));
  assert.ok(html.includes('/kop-bkpsdm-pekalongan.png'));
  assert.ok(html.includes('<td rowspan="2" style="text-align:center;">1</td>'));
  assert.ok(html.includes('colgroup.cloneNode(true)'));
  assert.ok(!html.includes('sheet-footer'));
  assert.ok(html.includes('#EA9999'));
  assert.ok(html.includes('Pekalongan, 21 September 2026'));
  assert.ok(html.includes('${ttd_pengirim1}'));
  assert.ok(html.includes('${ttd_pengirim6}'));
  assert.ok(html.includes('${ttd_pengirim7}'));
  assert.ok(html.includes('min-height: 92px'));
  assert.ok(!html.includes('Balai Besar Sertifikasi Elektronik'));
});

function readStoreZipEntries(zipBytes: Uint8Array): Map<string, Uint8Array> {
  const entries = new Map<string, Uint8Array>();
  const dv = new DataView(
    zipBytes.buffer,
    zipBytes.byteOffset,
    zipBytes.byteLength
  );
  const decoder = new TextDecoder();
  let offset = 0;
  while (offset + 30 <= zipBytes.length) {
    const sig = dv.getUint32(offset, true);
    if (sig !== 0x04034b50) break;
    const compSize = dv.getUint32(offset + 18, true);
    const nameLen = dv.getUint16(offset + 26, true);
    const extraLen = dv.getUint16(offset + 28, true);
    const name = decoder.decode(
      zipBytes.subarray(offset + 30, offset + 30 + nameLen)
    );
    const dataStart = offset + 30 + nameLen + extraLen;
    entries.set(name, zipBytes.subarray(dataStart, dataStart + compSize));
    offset = dataStart + compSize;
  }
  return entries;
}

const TINY_PNG_ASSET: DocxImageAsset = {
  bytes: new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82,
    0, 0, 4, 176, 0, 0, 0, 190,
  ]),
  ext: 'png',
  mime: 'image/png',
  widthPx: 1200,
  heightPx: 190,
};

test('Dokumen RKO & Renaksi DOCX menghasilkan ZIP OOXML valid dengan warna, merge, dan anchor TTE', () => {
  const rkoModel = buildDokumenRkoModel({
    tujuans: SAMPLE_TUJUANS,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    renaksiState: SAMPLE_RENAKSI,
    angkasState: SAMPLE_ANGKAS,
    realisasiState: EMPTY_REALISASI,
    bidangList: SAMPLE_BIDANG,
    pegawaiList: SAMPLE_PEGAWAI,
    waliKota: DEFAULT_WALI_KOTA,
    selectedYear: 2026,
    tahapan: 'Perubahan',
    sumberDanaList: ['DAU', 'PAD'],
    sumberDanaByKode: { '5.03.01.2.01.0002': ['PAD'] },
  });

  const rkoDocx = buildDokumenRkoDocxBytes(rkoModel, TINY_PNG_ASSET);
  assert.equal(rkoDocx[0], 0x50); // 'P'
  assert.equal(rkoDocx[1], 0x4b); // 'K'
  const rkoEntries = readStoreZipEntries(rkoDocx);
  assert.ok(rkoEntries.has('[Content_Types].xml'));
  assert.ok(rkoEntries.has('word/document.xml'));
  assert.ok(rkoEntries.has('word/_rels/document.xml.rels'));
  assert.ok(rkoEntries.has('word/media/kop.png'));

  const rkoDocXml = new TextDecoder().decode(rkoEntries.get('word/document.xml'));
  assert.ok(rkoDocXml.includes('FFF2CC'));
  assert.ok(rkoDocXml.includes('D9EAD3'));
  assert.ok(rkoDocXml.includes('${ttd_pengirim}'));
  assert.ok(rkoDocXml.includes('TOTAL ANGGARAN'));
  assert.ok(rkoDocXml.includes('w:vMerge w:val="restart"'));

  const rxModel = buildDokumenRenaksiModel({
    tujuans: SAMPLE_TUJUANS,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    renaksiState: SAMPLE_RENAKSI,
    realisasiState: EMPTY_REALISASI,
    bidangList: SAMPLE_BIDANG,
    pegawaiList: SAMPLE_PEGAWAI,
    waliKota: DEFAULT_WALI_KOTA,
    selectedYear: 2026,
    tahapan: 'Perubahan',
    tanggalIso: '2026-09-21',
  });

  const rxDocx = buildDokumenRenaksiDocxBytes(rxModel, TINY_PNG_ASSET);
  assert.equal(rxDocx[0], 0x50);
  assert.equal(rxDocx[1], 0x4b);
  const rxEntries = readStoreZipEntries(rxDocx);
  assert.ok(rxEntries.has('word/document.xml'));
  assert.ok(rxEntries.has('word/media/kop.png'));

  const rxDocXml = new TextDecoder().decode(rxEntries.get('word/document.xml'));
  assert.ok(rxDocXml.includes('RENCANA AKSI PERUBAHAN TAHUN 2026'));
  assert.ok(rxDocXml.includes('w:vMerge w:val="restart"'));
  assert.ok(rxDocXml.includes('${ttd_pengirim1}'));
  assert.ok(rxDocXml.includes('${ttd_pengirim6}'));
  assert.ok(rxDocXml.includes('${ttd_pengirim7}'));
  assert.ok(rxDocXml.includes('Pekalongan, 21 September 2026'));
});
