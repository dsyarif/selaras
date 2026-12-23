/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { MasterBidang, MasterPegawai } from '../types/master';
import {
  RenjaDatabaseState,
  RenstraProgram,
  UraianTugasDatabaseState,
} from '../types/renstra';
import {
  DEFAULT_WALI_KOTA,
  WALIKOTA_ATASAN_KEY,
} from './masterData';
import {
  ComputedRealisasiCollection,
  ComputedRealisasiRow,
} from './realisasiData';
import { buildDokumenPkModel } from './dokumenPkData';
import { generateDokumenPkDocxBytes } from './dokumenPkDocx';

const SAMPLE_BIDANG: MasterBidang[] = [
  {
    id: 'bid-01',
    kode: '01',
    nama: 'Sekretariat',
    singkatan: 'Sekretariat',
    kepalaBidang: 'FEBRY WAHYU SETYANINGSIH, S.Psi., M.Si.',
    nipKepala: '19810216 200604 2 004',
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
    statusKepegawaian: 'PNS',
    email: 'kaban@pemda.go.id',
    telepon: '0811',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
  {
    id: 'p-sek',
    nip: '19810216 200604 2 004',
    nama: 'FEBRY WAHYU SETYANINGSIH, S.Psi., M.Si.',
    jabatan: 'Sekretaris Badan Kepegawaian dan Pengembangan Sumber Daya Manusia',
    bidangId: 'bid-01',
    bidangNama: 'Sekretariat',
    peran: 'PPTK',
    tingkatJabatanPk: 'eselon_iii',
    atasanNip: '19720913 199803 1 001',
    statusKepegawaian: 'PNS',
    email: 'sek@pemda.go.id',
    telepon: '0812',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
  {
    id: 'p-staf',
    nip: '19980718 202504 1 001',
    nama: 'DWI SYARIFUDIN YUSUF, S.Kom.',
    jabatan: 'Penata Kelola Sistem dan Teknologi Informasi',
    bidangId: 'bid-01',
    bidangNama: 'Sekretariat',
    peran: 'Pengampu Subkegiatan',
    tingkatJabatanPk: 'fungsional_pelaksana',
    atasanNip: '19810216 200604 2 004',
    statusKepegawaian: 'PNS',
    email: 'dwi@pemda.go.id',
    telepon: '0813',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
];

function mockRow(
  partial: Partial<ComputedRealisasiRow> & {
    key: string;
    level: ComputedRealisasiRow['level'];
    refId: string;
  }
): ComputedRealisasiRow {
  return {
    year: 2026,
    kode: partial.refId,
    nama: partial.refId,
    indikator: `Indikator ${partial.refId}`,
    satuan: 'Dokumen',
    bidangId: 'bid-01',
    bidangNama: 'Sekretariat',
    pengampuNips: [],
    pengampuNames: [],
    paguTahunan: 0,
    targetTahunan: 100,
    tipeIndikator: 'data_terakhir',
    hasRenaksi: true,
    formula: 'nilai_tunggal',
    formulaSourceSummary: '',
    detailFormula: `Formulasi ${partial.refId}`,
    tipeCapaian: 'Semakin Tinggi Semakin Baik',
    sumberData: 'BKPSDM',
    targetTw: [100, 100, 100, 100],
    targetSdTw: [100, 100, 100, 100],
    realTw: [null, null, null, null],
    realSdTw: [null, null, null, null],
    capTw: [null, null, null, null],
    capSdTw: [null, null, null, null],
    realTahunan: null,
    capTahunan: null,
    isConfigured: true,
    breakdownItems: [],
    childRefs: [],
    ...partial,
  };
}

const SAMPLE_PROGRAMS: RenstraProgram[] = [
  {
    id: 'prog-1',
    kode: '5.03.01',
    nama: 'Penunjang Urusan Pemerintahan Daerah Kabupaten/Kota',
    outcome: 'Meningkatnya kualitas tata kelola pemerintahan daerah',
    pagu: { 2026: 4132306000 },
    indikatorList: [
      {
        id: 'ip-1',
        programKode: '5.03.01',
        nama: 'Persentase keselarasan perencanaan',
        satuan: '%',
        baseline2024: 100,
        targets: { 2026: 100 },
        pagu: { 2026: 4132306000 },
        kegiatans: [
          {
            id: 'keg-1',
            kode: '5.03.01.2.01',
            nama: 'Perencanaan, Penganggaran, dan Evaluasi Kinerja Perangkat Daerah',
            outcomeOutput: 'Dokumen perencanaan dan evaluasi kinerja',
            indikator: 'Persentase perencanaan',
            satuan: '%',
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
                pagu: { 2026: 11961000 },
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
  lastUpdated: '2026-09-18T00:00:00.000Z',
  penetapan: {},
  perubahan: {
    '2026__5.03.01.2.01.0001': {
      key: '2026__5.03.01.2.01.0001',
      year: 2026,
      subkegiatanKode: '5.03.01.2.01.0001',
      nama: 'Tersusunnya Dokumen Perencanaan Perangkat Daerah',
      outputSubkegiatan: 'Dokumen Perencanaan',
      indikator: 'Jumlah Dokumen Perencanaan Perangkat Daerah',
      satuan: 'Dokumen',
      target: 2,
      pagu: 11961000,
      bidangId: 'bid-01',
      pengampuNip: '19980718 202504 1 001',
      pengampuNips: ['19980718 202504 1 001'],
      tipeCapaian: 'Semakin Tinggi Semakin Baik',
      sumberData: 'BKPSDM',
    },
  },
};

const EMPTY_UT: UraianTugasDatabaseState = {
  version: 1,
  lastUpdated: '2026-09-18T00:00:00.000Z',
  items: [],
};

test('Dokumen PK Kepala OPD memakai Wali Kota (tanpa NIP), 2 seksi Tujuan & Sasaran, dan anggaran Program', () => {
  const tuj1 = mockRow({
    key: '2026__indikator_tujuan__t1',
    level: 'indikator_tujuan',
    refId: 't1',
    nama: 'Meningkatkan Kualitas Manajemen ASN',
    indikator: 'Indeks Sistem Manajemen ASN (Merit Sistem)',
    satuan: 'Indeks',
    targetTahunan: 0.82,
    sumberData: 'Badan Kepegawaian Negara',
    pengampuNips: ['19720913 199803 1 001'],
  });
  const sas1 = mockRow({
    key: '2026__indikator_sasaran__s1',
    level: 'indikator_sasaran',
    refId: 's1',
    nama: 'Meningkatnya Akuntabilitas Kinerja Perangkat Daerah',
    indikator: 'Nilai SAKIP OPD',
    satuan: 'Nilai',
    targetTahunan: 84.02,
    sumberData: 'Inspektorat Daerah',
    pengampuNips: ['19720913 199803 1 001'],
  });

  const computed: ComputedRealisasiCollection = {
    tujuanRows: [tuj1],
    sasaranRows: [sas1],
    programRows: [],
    kegiatanRows: [],
    subkegiatanRows: [],
    byNodeKey: new Map([
      ['indikator_tujuan__t1', tuj1],
      ['indikator_sasaran__s1', sas1],
    ]),
  };

  const model = buildDokumenPkModel({
    pegawai: SAMPLE_PEGAWAI[0],
    pegawaiList: SAMPLE_PEGAWAI,
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    computedRealisasi: computed,
    uraianTugasState: EMPTY_UT,
    selectedYear: 2026,
    tahapan: 'Perubahan',
    tanggalIso: '2026-09-18',
  });

  assert.equal(model.title, 'PERJANJIAN KINERJA PERUBAHAN TAHUN 2026');
  assert.equal(model.pihakKedua.isWaliKota, true);
  assert.equal(model.pihakKedua.nip, undefined);
  assert.equal(model.pihakKedua.nama, DEFAULT_WALI_KOTA.nama);
  assert.equal(model.sections.length, 2);
  assert.equal(model.sections[0].sectionTitle, 'TUJUAN');
  assert.equal(model.sections[1].sectionTitle, 'SASARAN STRATEGIS');
  assert.equal(model.isStruktural, true);
  assert.equal(model.budgetColumnHeader, 'Program');
  assert.equal(model.budgetItems.length, 1);
  assert.equal(model.budgetItems[0].anggaran, 11961000);
  assert.equal(model.budgetItems[0].keterangan, 'APBD-P');
});

test('Dokumen PK Pelaksana memakai Output Sub Kegiatan, pisah Uraian Tugas vs Tim (tanpa keterangan), font Arial, dan DOCX valid', () => {
  const sub1 = mockRow({
    key: '2026__subkegiatan__5.03.01.2.01.0001',
    level: 'subkegiatan',
    refId: '5.03.01.2.01.0001',
    nama: 'Penyusunan Dokumen Perencanaan Perangkat Daerah',
    outputSubkegiatan: 'Tersusunnya Dokumen Perencanaan Perangkat Daerah',
    indikator: 'Jumlah Dokumen Perencanaan Perangkat Daerah',
    satuan: 'Dokumen',
    targetTahunan: 2.5,
    paguTahunan: 11961000,
    pengampuNips: ['19980718 202504 1 001'],
  });

  const computed: ComputedRealisasiCollection = {
    tujuanRows: [],
    sasaranRows: [],
    programRows: [],
    kegiatanRows: [],
    subkegiatanRows: [sub1],
    byNodeKey: new Map([['subkegiatan__5.03.01.2.01.0001', sub1]]),
  };

  const utState: UraianTugasDatabaseState = {
    version: 1,
    lastUpdated: '2026-09-18T00:00:00.000Z',
    items: [
      {
        id: 'ut-ind-1',
        year: 2026,
        jenis: 'individu',
        uraianTugas: 'Pemeliharaan Server Aplikasi',
        indikator: 'Jumlah Laporan Pemeliharaan',
        satuan: 'Laporan',
        bidangId: 'bid-01',
        pengampuNips: ['19980718 202504 1 001'],
        targetTahunan: 12,
        tipeIndikator: 'akumulatif',
        targetTw: [3, 3, 3, 3],
        realisasiMode: 'sama_semua',
        realisasiBersamaTw: [null, null, null, null],
        realisasiPerAnggotaTw: {},
        isActive: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'ut-tim-1',
        year: 2026,
        jenis: 'tim',
        namaTim: 'Tim SPBE',
        uraianTugas: 'Integrasi Portal Layanan ASN',
        indikator: 'Persentase Integrasi Layanan',
        satuan: '%',
        bidangId: 'bid-01',
        pengampuNips: ['19980718 202504 1 001', '19810216 200604 2 004'],
        targetTahunan: 95.5,
        tipeIndikator: 'data_terakhir',
        targetTw: [50, 70, 85, 95.5],
        realisasiMode: 'sama_semua',
        realisasiBersamaTw: [null, null, null, null],
        realisasiPerAnggotaTw: {},
        isActive: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  };

  const model = buildDokumenPkModel({
    pegawai: SAMPLE_PEGAWAI[2],
    pegawaiList: SAMPLE_PEGAWAI,
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    computedRealisasi: computed,
    uraianTugasState: utState,
    selectedYear: 2026,
    tahapan: 'Perubahan',
    tanggalIso: '2026-09-18',
    includeAnchor: true,
    anchorPihakPertama: '${ttd_pengirim1}',
    anchorPihakKedua: '${ttd_pengirim2}',
  });

  assert.equal(model.isStruktural, false);
  assert.equal(model.budgetItems.length, 0);
  assert.equal(model.pihakKedua.nip, '19810216 200604 2 004');
  assert.equal(model.tanggalFormatted, '18 September 2026');
  assert.equal(model.sasaranColumnHeader, 'SASARAN SUB KEGIATAN');
  // Sub Kegiatan pakai outputSubkegiatan + desimal titik
  assert.equal(
    model.sections[0].groups[0].sasaranLabel,
    'Tersusunnya Dokumen Perencanaan Perangkat Daerah'
  );
  assert.equal(model.sections[0].groups[0].items[0].targetDisplay, '2.5 Dokumen');
  // Uraian Tugas dan Uraian Tugas Tim terpisah dan hideKeterangan = true
  const utIndSec = model.sections.find((s) => s.sectionTitle === 'URAIAN TUGAS');
  const utTimSec = model.sections.find((s) => s.sectionTitle === 'URAIAN TUGAS TIM');
  assert.ok(utIndSec);
  assert.ok(utTimSec);
  assert.equal(utIndSec.groups[0].items[0].hideKeterangan, true);
  assert.equal(utTimSec.groups[0].items[0].hideKeterangan, true);

  const bytes = generateDokumenPkDocxBytes(model);
  // Signature ZIP valid: PK\x03\x04
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);

  const decodedText = new TextDecoder().decode(bytes);
  assert.ok(decodedText.includes('word/document.xml'));
  assert.ok(decodedText.includes('w:ascii="Arial"'));
  assert.ok(decodedText.includes('URAIAN TUGAS TIM'));
  assert.ok(decodedText.includes('${ttd_pengirim1}'));
  assert.ok(decodedText.includes('${ttd_pengirim2}'));
  assert.ok(decodedText.includes('w:orient="landscape"'));
});

test('Dokumen PK mengurutkan Uraian Tugas berdasarkan urutan dan P3KPW selalu Penetapan tanpa embel-embel jenis periode', () => {
  const p3Peg: MasterPegawai = {
    id: 'p-p3kpw',
    nip: '199901012026011001',
    nama: 'pegawai p3kpw test',
    jabatan: 'Penata Layanan Operasional',
    bidangId: 'bid-01',
    bidangNama: 'Sekretariat',
    peran: 'Pengampu Subkegiatan',
    tingkatJabatanPk: 'fungsional_pelaksana',
    atasanNip: '19810216 200604 2 004',
    statusKepegawaian: 'P3KPW',
    email: 'p3@pemda.go.id',
    telepon: '0814',
    status: 'Aktif',
    subkegiatanKodes: [],
  };

  const emptyComputed: ComputedRealisasiCollection = {
    tujuanRows: [],
    sasaranRows: [],
    programRows: [],
    kegiatanRows: [],
    subkegiatanRows: [],
    byNodeKey: new Map(),
  };

  const utState: UraianTugasDatabaseState = {
    version: 2,
    lastUpdated: '2026-09-18T00:00:00.000Z',
    items: [
      {
        id: 'ut-p3-second',
        year: 2026,
        tahapan: 'Penetapan',
        periodeMode: 'p3kpw',
        p3kpwPeriode: 'jan_sep',
        urutan: 2,
        jenis: 'individu',
        bidangId: 'bid-01',
        pengampuNips: ['199901012026011001'],
        uraianTugas: 'Tugas Urutan Kedua',
        indikator: 'Indikator Kedua',
        satuan: 'Laporan',
        tipeIndikator: 'akumulatif',
        targetTahunan: 9,
        targetTw: [3, 3, 3, 0],
        realisasiMode: 'sama_semua',
        realisasiBersamaTw: [3, null, null, null],
        isActive: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'ut-p3-first',
        year: 2026,
        tahapan: 'Penetapan',
        periodeMode: 'p3kpw',
        p3kpwPeriode: 'jan_sep',
        urutan: 1,
        jenis: 'individu',
        bidangId: 'bid-01',
        pengampuNips: ['199901012026011001'],
        uraianTugas: 'Tugas Urutan Pertama',
        indikator: 'Indikator Pertama',
        satuan: 'Dokumen',
        tipeIndikator: 'akumulatif',
        targetTahunan: 6,
        targetTw: [2, 2, 2, 0],
        realisasiMode: 'sama_semua',
        realisasiBersamaTw: [2, null, null, null],
        isActive: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'ut-p3-okt',
        year: 2026,
        tahapan: 'Penetapan',
        periodeMode: 'p3kpw',
        p3kpwPeriode: 'okt_des',
        urutan: 1,
        jenis: 'tim',
        bidangId: 'bid-01',
        pengampuNips: ['199901012026011001'],
        uraianTugas: 'Tugas Periode Okt-Des',
        indikator: 'Indikator Okt-Des',
        satuan: 'Laporan',
        tipeIndikator: 'akumulatif',
        targetTahunan: 4,
        targetTw: [0, 0, 0, 4],
        realisasiMode: 'sama_semua',
        realisasiBersamaTw: [null, null, null, 4],
        isActive: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  };

  // Even when global tahapan is 'Perubahan', P3KPW must stay 'Penetapan' (never 'PERUBAHAN')
  const pkJanSep = buildDokumenPkModel({
    pegawai: p3Peg,
    pegawaiList: [...SAMPLE_PEGAWAI, p3Peg],
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    computedRealisasi: emptyComputed,
    uraianTugasState: utState,
    selectedYear: 2026,
    tahapan: 'Perubahan',
    p3kpwPeriode: 'jan_sep',
    tanggalIso: '2026-01-15',
  });

  assert.equal(pkJanSep.tahapan, 'Penetapan');
  assert.equal(pkJanSep.title, 'PERJANJIAN KINERJA TAHUN 2026');
  assert.equal(pkJanSep.sections.length, 1);
  assert.equal(pkJanSep.sections[0].groups.length, 2);
  assert.equal(pkJanSep.sections[0].groups[0].sasaranLabel, 'Tugas Urutan Pertama');
  assert.equal(pkJanSep.sections[0].groups[1].sasaranLabel, 'Tugas Urutan Kedua');
  assert.equal(pkJanSep.sections[0].groups[0].items[0].targetDisplay, '6 Dokumen');
  assert.ok(!pkJanSep.title.includes('JAN - SEP'));
  assert.ok(!pkJanSep.title.includes('OKT - DES'));

  const pkOktDes = buildDokumenPkModel({
    pegawai: p3Peg,
    pegawaiList: [...SAMPLE_PEGAWAI, p3Peg],
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    computedRealisasi: emptyComputed,
    uraianTugasState: utState,
    selectedYear: 2026,
    tahapan: 'Perubahan',
    p3kpwPeriode: 'okt_des',
    tanggalIso: '2026-10-01',
  });

  assert.equal(pkOktDes.title, 'PERJANJIAN KINERJA TAHUN 2026');
  assert.equal(pkOktDes.sections[0].groups.length, 1);
  assert.equal(pkOktDes.sections[0].groups[0].sasaranLabel, 'Tugas Periode Okt-Des');
  assert.equal(pkOktDes.sections[0].groups[0].items[0].targetDisplay, '4 Laporan');
});

test('Dokumen PK header kolom Sasaran cukup URAIAN TUGAS saja meski memuat Uraian Tugas Tim', () => {
  const stafPeg: MasterPegawai = {
    ...SAMPLE_PEGAWAI[2],
    nip: '19990505 202501 1 002',
  };
  const emptyComputed: ComputedRealisasiCollection = {
    tujuanRows: [],
    sasaranRows: [],
    programRows: [],
    kegiatanRows: [],
    subkegiatanRows: [],
    byNodeKey: new Map(),
  };
  const utMixed: UraianTugasDatabaseState = {
    version: 2,
    lastUpdated: '2026-01-01T00:00:00.000Z',
    items: [
      {
        id: 'ut-mix-1',
        year: 2026,
        tahapan: 'Penetapan',
        periodeMode: 'reguler',
        urutan: 1,
        jenis: 'individu',
        bidangId: 'bid-01',
        pengampuNips: ['19990505 202501 1 002'],
        uraianTugas: 'Tugas Individu Utama',
        indikator: 'Jumlah dokumen',
        satuan: 'Dokumen',
        tipeIndikator: 'akumulatif',
        targetTahunan: 4,
        targetTw: [1, 1, 1, 1],
        realisasiMode: 'sama_semua',
        realisasiBersamaTw: [null, null, null, null],
        isActive: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'ut-mix-2',
        year: 2026,
        tahapan: 'Penetapan',
        periodeMode: 'reguler',
        urutan: 2,
        jenis: 'tim',
        bidangId: 'bid-01',
        pengampuNips: ['19990505 202501 1 002'],
        uraianTugas: 'Tugas Tim Pendukung',
        indikator: 'Jumlah laporan',
        satuan: 'Laporan',
        tipeIndikator: 'akumulatif',
        targetTahunan: 2,
        targetTw: [0, 1, 0, 1],
        realisasiMode: 'sama_semua',
        realisasiBersamaTw: [null, null, null, null],
        isActive: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  };

  const pkMixed = buildDokumenPkModel({
    pegawai: stafPeg,
    pegawaiList: [...SAMPLE_PEGAWAI, stafPeg],
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    computedRealisasi: emptyComputed,
    uraianTugasState: utMixed,
    selectedYear: 2026,
    tahapan: 'Penetapan',
    tanggalIso: '2026-01-15',
  });

  assert.equal(pkMixed.sasaranColumnHeader, 'URAIAN TUGAS');
  assert.equal(pkMixed.sections.length, 2);
  assert.equal(pkMixed.sections[0].sectionTitle, 'URAIAN TUGAS');
  assert.equal(pkMixed.sections[1].sectionTitle, 'URAIAN TUGAS TIM');
});

test('Dokumen PK mendukung opsi perataan tanda tangan rata kiri vs rata tengah', () => {
  const emptyComputed: ComputedRealisasiCollection = {
    tujuanRows: [],
    sasaranRows: [],
    programRows: [],
    kegiatanRows: [],
    subkegiatanRows: [],
    byNodeKey: new Map(),
  };

  const pkCenter = buildDokumenPkModel({
    pegawai: SAMPLE_PEGAWAI[2],
    pegawaiList: SAMPLE_PEGAWAI,
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    computedRealisasi: emptyComputed,
    uraianTugasState: EMPTY_UT,
    selectedYear: 2026,
    tahapan: 'Penetapan',
    tanggalIso: '2026-01-15',
  });
  assert.equal(pkCenter.ttdAlign, 'center');

  const pkLeft = buildDokumenPkModel({
    pegawai: SAMPLE_PEGAWAI[2],
    pegawaiList: SAMPLE_PEGAWAI,
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    computedRealisasi: emptyComputed,
    uraianTugasState: EMPTY_UT,
    selectedYear: 2026,
    tahapan: 'Penetapan',
    tanggalIso: '2026-01-15',
    ttdAlign: 'left',
  });
  assert.equal(pkLeft.ttdAlign, 'left');

  const docxXmlLeft = new TextDecoder().decode(
    generateDokumenPkDocxBytes(pkLeft)
  );
  assert.ok(docxXmlLeft.includes('<w:jc w:val="left"/>'));
});
