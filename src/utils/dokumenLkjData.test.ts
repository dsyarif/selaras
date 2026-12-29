/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { MasterBidang, MasterPegawai } from '../types/master';
import {
  AngkasDatabaseState,
  LkjNarrativeRecord,
  RealisasiDatabaseState,
  RenjaDatabaseState,
  RenstraProgram,
  UraianTugasDatabaseState,
} from '../types/renstra';
import { DEFAULT_WALI_KOTA, WALIKOTA_ATASAN_KEY } from './masterData';
import {
  ComputedRealisasiCollection,
  ComputedRealisasiRow,
} from './realisasiData';
import {
  buildDokumenLkjModel,
  buildStrukturJabatanTree,
  getSkalaOrdinalKategori,
  makeLkjRecordKey,
  parseTupoksiBlocks,
  renderStrukturJabatanSvg,
  resolveEffectiveLkjNarrative,
} from './dokumenLkjData';
import {
  buildDokumenLkjHtmlDocument,
  buildLkjFrontMatterLists,
  generateDokumenLkjDocxBytes,
} from './dokumenLkjDocx';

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
];

const SAMPLE_PEGAWAI: MasterPegawai[] = [
  {
    id: 'p-kaban',
    nip: '19720913 199803 1 001',
    nama: 'RUSMANI BUDIHARJO, A.KS., M.M.',
    jabatan: 'Kepala BKPSDM Kota Pekalongan',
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
    id: 'p-sek',
    nip: '19810216 200604 2 004',
    nama: 'FEBRY WAHYU SETYANINGSIH, S.Psi., M.Si.',
    jabatan: 'Sekretaris BKPSDM',
    bidangId: 'bid-01',
    bidangNama: 'Sekretariat',
    peran: 'PPTK',
    tingkatJabatanPk: 'eselon_iii',
    atasanNip: '19720913 199803 1 001',
    pangkatGolongan: 'Pembina (IV/a)',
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
    pangkatGolongan: 'Penata Muda (III/a)',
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
    targetTahunan: 12,
    tipeIndikator: 'akumulatif',
    hasRenaksi: true,
    formula: 'nilai_tunggal',
    formulaSourceSummary: '',
    detailFormula: 'Jumlah dokumen',
    tipeCapaian: 'Semakin Tinggi Semakin Baik',
    sumberData: 'BKPSDM',
    targetTw: [3, 3, 3, 3],
    targetSdTw: [3, 6, 9, 12],
    realTw: [3, 3, 3, null],
    realSdTw: [3, 6, 9, null],
    capTw: [100, 100, 100, null],
    capSdTw: [100, 100, 100, null],
    realTahunan: 9,
    capTahunan: 75,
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
    nama: 'Penunjang Urusan Pemerintahan Daerah',
    outcome: 'Tata kelola baik',
    pagu: { 2026: 120000000 },
    indikatorList: [
      {
        id: 'ip-1',
        programKode: '5.03.01',
        nama: 'Persentase keselarasan',
        satuan: '%',
        baseline2024: 100,
        targets: { 2026: 100 },
        pagu: { 2026: 120000000 },
        kegiatans: [
          {
            id: 'keg-1',
            kode: '5.03.01.2.01',
            nama: 'Perencanaan dan Evaluasi Kinerja',
            outcomeOutput: 'Dokumen perencanaan',
            indikator: 'Persentase perencanaan',
            satuan: '%',
            parentProgramKode: '5.03.01',
            parentIndikatorProgramId: 'ip-1',
            baseline2024: { target: 100 },
            targets: { 2026: 100 },
            pagu: { 2026: 120000000 },
            subkegiatans: [
              {
                id: 'sub-1',
                kode: '5.03.01.2.01.0001',
                nama: 'Penyusunan Dokumen Perencanaan',
                outcomeOutput: 'Dokumen',
                indikator: 'Jumlah Dokumen Perencanaan',
                satuan: 'Dokumen',
                parentKegiatanKode: '5.03.01.2.01',
                baseline2024: { target: 2 },
                targets: { 2026: 12 },
                pagu: { 2026: 120000000 },
              },
            ],
          },
        ],
      },
    ],
  },
];

const SAMPLE_RENJA_REC = {
  key: '2026__5.03.01.2.01.0001',
  year: 2026,
  subkegiatanKode: '5.03.01.2.01.0001',
  nama: 'Penyusunan Dokumen Perencanaan',
  outputSubkegiatan: 'Dokumen',
  indikator: 'Jumlah Dokumen Perencanaan',
  satuan: 'Dokumen',
  target: 12,
  pagu: 120000000,
  bidangId: 'bid-01',
  pengampuNip: '19980718 202504 1 001',
  pengampuNips: ['19980718 202504 1 001'],
};

const SAMPLE_RENJA: RenjaDatabaseState = {
  version: 4,
  lastUpdated: '2026-10-01T00:00:00.000Z',
  penetapan: {
    '2026__5.03.01.2.01.0001': SAMPLE_RENJA_REC,
  },
  perubahan: {
    '2026__5.03.01.2.01.0001': SAMPLE_RENJA_REC,
  },
};

const SAMPLE_ANGKAS_REC = {
  key: '2026__5.03.01.2.01.0001',
  year: 2026,
  subkegiatanKode: '5.03.01.2.01.0001',
  nama: 'Penyusunan Dokumen Perencanaan',
  months: [
    10000000, 10000000, 10000000, 10000000, 10000000, 10000000, 10000000,
    10000000, 10000000, 10000000, 10000000, 10000000,
  ],
  total: 120000000,
};

const SAMPLE_ANGKAS: AngkasDatabaseState = {
  version: 1,
  lastUpdated: '2026-10-01T00:00:00.000Z',
  penetapan: {
    '2026__5.03.01.2.01.0001': SAMPLE_ANGKAS_REC,
  },
  perubahan: {
    '2026__5.03.01.2.01.0001': SAMPLE_ANGKAS_REC,
  },
};

const SAMPLE_REALISASI: RealisasiDatabaseState = {
  version: 1,
  lastUpdated: '2026-10-01T00:00:00.000Z',
  kinerjaPenetapan: {},
  kinerjaPerubahan: {},
  anggaranBulanan: {
    '2026__03': {
      key: '2026__03',
      year: 2026,
      month: 3,
      fileName: 'mar.xlsx',
      importedAt: '2026-04-01T00:00:00.000Z',
      items: [
        {
          id: 'b1',
          year: 2026,
          month: 3,
          kodeProgram: '5.03.01',
          namaProgram: 'Penunjang',
          kodeKegiatan: '5.03.01.2.01',
          namaKegiatan: 'Perencanaan',
          kodeSubkegiatan: '5.03.01.2.01.0001',
          namaSubkegiatan: 'Penyusunan Dokumen Perencanaan',
          kodeRekening: '5.1.02',
          namaRekening: 'Belanja Barang',
          nomorDokumen: 'SP2D-1',
          jenisDokumen: 'SP2D',
          jenisTransaksi: 'LS',
          tanggalDokumen: '2026-03-15',
          keteranganDokumen: 'Belanja',
          tahapanApbd: 'Penetapan',
          nomorSp2d: 'SP2D-1',
          tanggalSp2d: '2026-03-15',
          nilaiSp2d: 72000000,
          nilaiRealisasi: 72000000,
          nilaiSetoran: 0,
          nilaiNetto: 72000000,
        },
      ],
    },
  },
};

const EMPTY_UT: UraianTugasDatabaseState = {
  version: 1,
  lastUpdated: '2026-10-01T00:00:00.000Z',
  items: [],
};

test('getSkalaOrdinalKategori mengikuti Permendagri No. 54 Tahun 2010', () => {
  assert.equal(getSkalaOrdinalKategori(95).kategori, 'Sangat Tinggi');
  assert.equal(getSkalaOrdinalKategori(85).kategori, 'Tinggi');
  assert.equal(getSkalaOrdinalKategori(70).kategori, 'Sedang');
  assert.equal(getSkalaOrdinalKategori(60).kategori, 'Rendah');
  assert.equal(getSkalaOrdinalKategori(40).kategori, 'Sangat Rendah');
});

test('buildStrukturJabatanTree & renderStrukturJabatanSvg membentuk pohon jabatan otomatis tanpa Wali Kota', () => {
  const treeSek = buildStrukturJabatanTree(
    SAMPLE_PEGAWAI[1],
    SAMPLE_PEGAWAI,
    SAMPLE_BIDANG,
    DEFAULT_WALI_KOTA
  );
  // Rantai atas: Kepala OPD -> Sekretaris (Wali Kota tidak diikutkan pada gambar struktur)
  assert.equal(treeSek.chain.length, 2);
  assert.equal(treeSek.chain[0].jabatan, SAMPLE_PEGAWAI[0].jabatan);
  assert.equal(treeSek.chain[1].isFocus, true);
  assert.ok(
    treeSek.chain.every(
      (n) => !n.jabatan.toLowerCase().includes('wali kota')
    )
  );
  // Bawahan langsung: Dwi Syarifudin
  assert.equal(treeSek.subordinates.length, 1);
  assert.equal(treeSek.subordinates[0].nama, SAMPLE_PEGAWAI[2].nama);

  const svgObj = renderStrukturJabatanSvg(treeSek);
  assert.ok(svgObj.svg.startsWith('<svg'));
  assert.ok(svgObj.svg.includes('Cambria'));
  assert.ok(svgObj.svg.includes('Sekretaris BKPSDM'));
  assert.ok(svgObj.svg.includes('DWI SYARIFUDIN YUSUF'));
  assert.ok(!svgObj.svg.includes(DEFAULT_WALI_KOTA.nama));
});

test('buildDokumenLkjModel menghitung capaian kinerja, capaian anggaran s.d. TW III, efisiensi, Perubahan, dan DOCX Cambria 3cm/2.3cm valid', () => {
  const tujRow = mockRow({
    key: '2026__indikator_tujuan__t1',
    level: 'indikator_tujuan',
    refId: 't1',
    nama: 'Meningkatkan Kualitas Manajemen ASN',
    indikator: 'Indeks Merit Sistem',
    capSdTw: [100, 100, 100, null],
    pengampuNips: ['19720913 199803 1 001'],
  });
  const computed: ComputedRealisasiCollection = {
    tujuanRows: [tujRow],
    sasaranRows: [],
    programRows: [],
    kegiatanRows: [],
    subkegiatanRows: [],
    byNodeKey: new Map([['indikator_tujuan__t1', tujRow]]),
  };

  const model = buildDokumenLkjModel({
    pegawai: SAMPLE_PEGAWAI[0],
    pegawaiList: SAMPLE_PEGAWAI,
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    angkasState: SAMPLE_ANGKAS,
    realisasiState: SAMPLE_REALISASI,
    computedRealisasi: computed,
    uraianTugasState: EMPTY_UT,
    selectedYear: 2026,
    periode: 'tw3',
    tahapan: 'Perubahan',
  });

  // Target Angkas s.d. TW III (9 bulan * 10jt) = 90jt; Realisasi = 72jt -> 80%
  assert.equal(model.isStruktural, true);
  assert.equal(model.pkPhrase, 'Perjanjian Kinerja Perubahan');
  assert.equal(model.rataRataCapaianKinerja, 100);
  assert.equal(model.kategoriKinerja, 'Sangat Tinggi');
  assert.equal(model.totalTargetAnggaranPeriode, 90000000);
  assert.equal(model.totalRealisasiAnggaranPeriode, 72000000);
  assert.equal(model.rataRataCapaianAnggaran, 80);
  // Efisiensi = ((100 / 80) - 1) * 100 = 25%
  assert.equal(model.efisiensiPercent, 25);

  assert.deepEqual(model.coverBottomLines, [
    'BADAN KEPEGAWAIAN DAN PENGEMBANGAN SUMBER DAYA MANUSIA',
    'KOTA PEKALONGAN',
    'TAHUN 2026',
  ]);

  const frontLists = buildLkjFrontMatterLists(model);
  assert.equal(frontLists.daftarTabel[0].prefix, 'Tabel 2. 1');
  assert.equal(frontLists.daftarGambar[0].prefix, 'Gambar 1. 1');

  const fakePng = new Uint8Array([137, 80, 78, 71]);
  const docxBytes = generateDokumenLkjDocxBytes(model, {
    coverLinesPngBytes: fakePng,
    strukturPngBytes: fakePng,
  });
  assert.equal(docxBytes[0], 0x50);
  assert.equal(docxBytes[1], 0x4b);
  const text = new TextDecoder().decode(docxBytes);
  assert.ok(text.includes('word/media/cover-lines.png'));
  assert.ok(text.includes('word/media/struktur.png'));
  assert.ok(text.includes('word/footer1.xml'));
  assert.ok(text.includes('word/footer2.xml'));
  assert.ok(text.includes('w:ascii="Cambria"'));
  assert.ok(text.includes('w:top="1701"'));
  assert.ok(text.includes('w:left="1304"'));
  assert.ok(text.includes('w:footer="567"'));
  assert.ok(text.includes('w:trHeight w:val="1800"'));
  assert.ok(text.includes('w:firstLine="708"'));
  assert.ok(text.includes('DAFTAR ISI'));
  assert.ok(text.includes('DAFTAR TABEL'));
  assert.ok(text.includes('DAFTAR GAMBAR'));
  assert.ok(text.includes('Perjanjian Kinerja Perubahan'));
  assert.ok(text.includes('LAPORAN KINERJA TRIWULAN III TAHUN 2026'));
  assert.ok(text.includes('BADAN KEPEGAWAIAN DAN PENGEMBANGAN SUMBER DAYA MANUSIA'));
  assert.ok(text.includes('KOTA PEKALONGAN'));
  assert.ok(text.includes('KETERANGAN'));
  assert.ok(text.includes('<m:oMath>'));
  assert.ok(text.includes('Rumus Efisiensi'));
  assert.ok(text.includes('${ttd_pengirim1}'));
  assert.ok(text.includes('${ttd_pengirim2}'));
});

test('LKj Fungsional/Pelaksana mengecualikan Rumus Efisiensi & mengosongkan Keterangan khusus Uraian Tugas di Tabel 2.1', () => {
  const subRow = mockRow({
    key: '2026__subkegiatan__5.03.01.2.01.0001',
    level: 'subkegiatan',
    refId: '5.03.01.2.01.0001',
    nama: 'Penyusunan Dokumen Perencanaan',
    outputSubkegiatan: 'Dokumen Perencanaan Perangkat Daerah',
    indikator: 'Jumlah Dokumen Perencanaan',
    detailFormula: 'Akumulasi dokumen perencanaan yang disahkan',
    pengampuNips: ['19980718 202504 1 001'],
  });
  const computed: ComputedRealisasiCollection = {
    tujuanRows: [],
    sasaranRows: [],
    programRows: [],
    kegiatanRows: [],
    subkegiatanRows: [subRow],
    byNodeKey: new Map([['subkegiatan__5.03.01.2.01.0001', subRow]]),
  };
  const utWithItem: UraianTugasDatabaseState = {
    version: 1,
    lastUpdated: '2026-10-01T00:00:00.000Z',
    items: [
      {
        id: 'ut-1',
        year: 2026,
        jenis: 'individu',
        uraianTugas: 'Pengelolaan Aplikasi Kepegawaian Internal',
        indikator: 'Persentase layanan aplikasi berjalan lancar',
        satuan: '%',
        bidangId: 'bid-01',
        targetTahunan: 100,
        tipeIndikator: 'data_terakhir',
        targetTw: [100, 100, 100, 100],
        pengampuNips: ['19980718 202504 1 001'],
        realisasiMode: 'sama_semua',
        realisasiBersamaTw: [100, 100, 100, null],
        realisasiPerAnggotaTw: {},
        isActive: true,
        updatedAt: '2026-10-01T00:00:00.000Z',
      },
    ],
  };

  const modelStaf = buildDokumenLkjModel({
    pegawai: SAMPLE_PEGAWAI[2],
    pegawaiList: SAMPLE_PEGAWAI,
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    angkasState: SAMPLE_ANGKAS,
    realisasiState: SAMPLE_REALISASI,
    computedRealisasi: computed,
    uraianTugasState: utWithItem,
    selectedYear: 2026,
    periode: 'tw3',
    tahapan: 'Perubahan',
  });

  assert.equal(modelStaf.isStruktural, false);
  // Seksi 1 (Pohon Kinerja) memiliki keterangan; Seksi 2 (Uraian Tugas) hideKeterangan = true
  assert.equal(modelStaf.pkModel.sections.length, 2);
  assert.equal(
    modelStaf.pkModel.sections[0].groups[0].items[0].hideKeterangan,
    false
  );
  assert.equal(
    modelStaf.pkModel.sections[1].groups[0].items[0].hideKeterangan,
    true
  );

  const stafDocxText = new TextDecoder().decode(
    generateDokumenLkjDocxBytes(modelStaf)
  );
  assert.ok(!stafDocxText.includes('Rumus Efisiensi'));
  assert.ok(!stafDocxText.includes('Capaian Anggaran'));
  assert.ok(stafDocxText.includes('Akumulasi dokumen perencanaan yang disahkan'));
  assert.ok(stafDocxText.includes('CAPAIAN INDIKATOR KINERJA'));
});

test('Tabel 2.1 dan 2.3 memakai Outcome/Output dan merge baris untuk Outcome dengan banyak indikator serta rata-rata anggaran aritmetika', () => {
  const progRow1 = mockRow({
    key: '2026__indikator_program__ip-1',
    level: 'indikator_program',
    refId: 'ip-1',
    nama: 'Program Manajemen ASN',
    outcomeOutput: 'Meningkatnya Profesionalitas ASN',
    indikator: 'Indikator Outcome 1',
    capSdTw: [90, 90, 90, null],
    pengampuNips: ['19810216 200604 2 004'],
    childRefs: [{ level: 'kegiatan', refId: '5.03.01.2.01' }],
  });
  const progRow2 = mockRow({
    key: '2026__indikator_program__ip-2',
    level: 'indikator_program',
    refId: 'ip-2',
    nama: 'Program Manajemen ASN',
    outcomeOutput: 'Meningkatnya Profesionalitas ASN',
    indikator: 'Indikator Outcome 2',
    capSdTw: [100, 100, 100, null],
    pengampuNips: ['19810216 200604 2 004'],
    childRefs: [{ level: 'kegiatan', refId: '5.03.01.2.01' }],
  });
  const computed: ComputedRealisasiCollection = {
    tujuanRows: [],
    sasaranRows: [],
    programRows: [progRow1, progRow2],
    kegiatanRows: [],
    subkegiatanRows: [],
    byNodeKey: new Map([
      ['indikator_program__ip-1', progRow1],
      ['indikator_program__ip-2', progRow2],
    ]),
  };

  const model = buildDokumenLkjModel({
    pegawai: SAMPLE_PEGAWAI[1],
    pegawaiList: SAMPLE_PEGAWAI,
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    angkasState: SAMPLE_ANGKAS,
    realisasiState: SAMPLE_REALISASI,
    computedRealisasi: computed,
    uraianTugasState: EMPTY_UT,
    selectedYear: 2026,
    periode: 'tw3',
    tahapan: 'Perubahan',
  });

  // Tabel 2.1: 2 indikator di bawah 1 Outcome yang sama digabung dalam 1 group
  assert.equal(model.pkModel.sections[0].groups.length, 1);
  assert.equal(
    model.pkModel.sections[0].groups[0].sasaranLabel,
    'Meningkatnya Profesionalitas ASN'
  );
  assert.equal(model.pkModel.sections[0].groups[0].items.length, 2);

  // Tabel 2.3: groupSize=2 pada baris pertama, groupSize=0 pada baris kedua
  const rows23 = model.measurementSections[0].rows;
  assert.equal(rows23.length, 2);
  assert.equal(rows23[0].sasaran, 'Meningkatnya Profesionalitas ASN');
  assert.equal(rows23[0].groupSize, 2);
  assert.equal(rows23[1].groupSize, 0);

  const docxText = new TextDecoder().decode(generateDokumenLkjDocxBytes(model));
  assert.ok(docxText.includes('<w:vMerge w:val="restart"/>'));
  assert.ok(docxText.includes('<w:vMerge/>'));
});

test('Dokumen LKj untuk P3KPW selalu Penetapan, mengurutkan Uraian Tugas sesuai urutan, dan memfilter JAN - SEP / OKT - DES', () => {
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
    lastUpdated: '2026-10-01T00:00:00.000Z',
    items: [
      {
        id: 'ut-b',
        year: 2026,
        tahapan: 'Penetapan',
        periodeMode: 'p3kpw',
        p3kpwPeriode: 'jan_sep',
        urutan: 2,
        jenis: 'individu',
        bidangId: 'bid-01',
        pengampuNips: ['199901012026011001'],
        uraianTugas: 'Tugas Kedua',
        indikator: 'Indikator B',
        satuan: 'Laporan',
        tipeIndikator: 'akumulatif',
        targetTahunan: 9,
        targetTw: [3, 3, 3, 0],
        realisasiMode: 'sama_semua',
        realisasiBersamaTw: [3, 3, 3, null],
        isActive: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'ut-a',
        year: 2026,
        tahapan: 'Penetapan',
        periodeMode: 'p3kpw',
        p3kpwPeriode: 'jan_sep',
        urutan: 1,
        jenis: 'individu',
        bidangId: 'bid-01',
        pengampuNips: ['199901012026011001'],
        uraianTugas: 'Tugas Pertama',
        indikator: 'Indikator A',
        satuan: 'Dokumen',
        tipeIndikator: 'akumulatif',
        targetTahunan: 6,
        targetTw: [2, 2, 2, 0],
        realisasiMode: 'sama_semua',
        realisasiBersamaTw: [2, 2, 2, null],
        isActive: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  };

  const lkjP3 = buildDokumenLkjModel({
    pegawai: p3Peg,
    pegawaiList: [...SAMPLE_PEGAWAI, p3Peg],
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    angkasState: SAMPLE_ANGKAS,
    realisasiState: SAMPLE_REALISASI,
    computedRealisasi: emptyComputed,
    uraianTugasState: utState,
    selectedYear: 2026,
    periode: 'tw3',
    tahapan: 'Perubahan',
    p3kpwPeriode: 'jan_sep',
  });

  assert.equal(lkjP3.tahapan, 'Penetapan');
  assert.equal(lkjP3.pkPhrase, 'Perjanjian Kinerja');
  assert.equal(lkjP3.measurementSections[0].rows[0].sasaran, 'Tugas Pertama');
  assert.equal(lkjP3.measurementSections[0].rows[1].sasaran, 'Tugas Kedua');
  assert.equal(lkjP3.rataRataCapaianKinerja, 100);
});

test('LKj mengecualikan target 0 & realisasi 0 dari rata-rata capaian kinerja dan keuangan serta header Sasaran tetap URAIAN TUGAS', () => {
  // 1. Uji Tabel 2.3 Kinerja: baris Target=0 & Realisasi=0 (cap raw=0) tidak ikut rata-rata
  const pokinValid = mockRow({
    key: '2026__subkegiatan__5.03.01.2.01.0001',
    level: 'subkegiatan',
    refId: '5.03.01.2.01.0001',
    pengampuNips: ['19980718 202504 1 001'],
    targetSdTw: [5, 5, 10, 10],
    realSdTw: [5, 5, 10, 10],
    capSdTw: [100, 100, 100, 100],
    targetTahunan: 10,
    realTahunan: 10,
    capTahunan: 100,
  });
  const pokinZeroZero = mockRow({
    key: '2026__subkegiatan__5.03.01.2.01.0002',
    level: 'subkegiatan',
    refId: '5.03.01.2.01.0002',
    pengampuNips: ['19980718 202504 1 001'],
    targetSdTw: [0, 0, 0, 0],
    realSdTw: [0, 0, 0, 0],
    capSdTw: [0, 0, 0, 0],
    targetTahunan: 0,
    realTahunan: 0,
    capTahunan: 0,
  });
  const computedKinerja: ComputedRealisasiCollection = {
    tujuanRows: [],
    sasaranRows: [],
    programRows: [],
    kegiatanRows: [],
    subkegiatanRows: [pokinValid, pokinZeroZero],
    byNodeKey: new Map([
      [pokinValid.key, pokinValid],
      [pokinZeroZero.key, pokinZeroZero],
    ]),
  };

  const utZeroZero: UraianTugasDatabaseState = {
    version: 2,
    lastUpdated: '2026-04-01T00:00:00.000Z',
    items: [
      {
        id: 'ut-zz',
        year: 2026,
        tahapan: 'Penetapan',
        periodeMode: 'reguler',
        urutan: 1,
        jenis: 'individu',
        bidangId: 'bid-01',
        pengampuNips: ['19980718 202504 1 001'],
        uraianTugas: 'Tugas Target Nol',
        indikator: 'Jumlah laporan',
        satuan: 'Laporan',
        tipeIndikator: 'akumulatif',
        targetTahunan: 0,
        targetTw: [0, 0, 0, 0],
        realisasiMode: 'sama_semua',
        realisasiBersamaTw: [0, null, null, null],
        isActive: true,
        updatedAt: '2026-04-01T00:00:00.000Z',
      },
    ],
  };

  const lkjZeroKinerja = buildDokumenLkjModel({
    pegawai: SAMPLE_PEGAWAI[2],
    pegawaiList: SAMPLE_PEGAWAI,
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    angkasState: SAMPLE_ANGKAS,
    realisasiState: SAMPLE_REALISASI,
    computedRealisasi: computedKinerja,
    uraianTugasState: utZeroZero,
    selectedYear: 2026,
    periode: 'tw1',
    tahapan: 'Penetapan',
  });

  // pokinZeroZero dan ut-zz memiliki target=0 dan realisasi=0 => capaianPercent null & rata-rata tetap 100%
  assert.equal(lkjZeroKinerja.measurementSections[0].rows[0].capaianPercent, 100);
  assert.equal(lkjZeroKinerja.measurementSections[0].rows[1].capaianPercent, null);
  assert.equal(lkjZeroKinerja.measurementSections[1].rows[0].capaianPercent, null);
  assert.equal(lkjZeroKinerja.rataRataCapaianKinerja, 100);

  // 2. Uji Header Kolom Sasaran saat hanya punya Uraian Tugas Individu + Tim Kerja
  const onlyUtPeg: MasterPegawai = {
    ...SAMPLE_PEGAWAI[2],
    id: 'p-only-ut',
    nip: '19990707 202501 1 003',
  };
  const emptyComputed: ComputedRealisasiCollection = {
    tujuanRows: [],
    sasaranRows: [],
    programRows: [],
    kegiatanRows: [],
    subkegiatanRows: [],
    byNodeKey: new Map(),
  };
  const lkjHeaderTest = buildDokumenLkjModel({
    pegawai: onlyUtPeg,
    pegawaiList: [...SAMPLE_PEGAWAI, onlyUtPeg],
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    angkasState: SAMPLE_ANGKAS,
    realisasiState: SAMPLE_REALISASI,
    computedRealisasi: emptyComputed,
    uraianTugasState: {
      version: 2,
      lastUpdated: '2026-04-01T00:00:00.000Z',
      items: [
        {
          id: 'ut-ind-hdr',
          year: 2026,
          tahapan: 'Penetapan',
          periodeMode: 'reguler',
          urutan: 1,
          jenis: 'individu',
          bidangId: 'bid-01',
          pengampuNips: ['19990707 202501 1 003'],
          uraianTugas: 'Tugas Individu',
          indikator: 'Indikator 1',
          satuan: 'Dokumen',
          tipeIndikator: 'akumulatif',
          targetTahunan: 4,
          targetTw: [1, 1, 1, 1],
          realisasiMode: 'sama_semua',
          realisasiBersamaTw: [1, null, null, null],
          isActive: true,
          updatedAt: '2026-04-01T00:00:00.000Z',
        },
        {
          id: 'ut-tim-hdr',
          year: 2026,
          tahapan: 'Penetapan',
          periodeMode: 'reguler',
          urutan: 2,
          jenis: 'tim',
          bidangId: 'bid-01',
          pengampuNips: ['19990707 202501 1 003'],
          uraianTugas: 'Tugas Tim',
          indikator: 'Indikator 2',
          satuan: 'Laporan',
          tipeIndikator: 'akumulatif',
          targetTahunan: 4,
          targetTw: [1, 1, 1, 1],
          realisasiMode: 'sama_semua',
          realisasiBersamaTw: [1, null, null, null],
          isActive: true,
          updatedAt: '2026-04-01T00:00:00.000Z',
        },
      ],
    },
    selectedYear: 2026,
    periode: 'tw1',
    tahapan: 'Penetapan',
  });
  assert.equal(lkjHeaderTest.sasaranColumnHeader, 'URAIAN TUGAS');

  // 3. Uji Tabel 2.4 Keuangan: program dengan angkas s.d. TW I = 0 & realisasi = 0 tidak ikut rata-rata anggaran
  const twoPrograms: RenstraProgram[] = [
    ...SAMPLE_PROGRAMS,
    {
      ...SAMPLE_PROGRAMS[0],
      id: 'prog-2',
      kode: '5.03.02',
      nama: 'Program Triwulan Akhir Saja',
      indikatorList: [
        {
          ...SAMPLE_PROGRAMS[0].indikatorList[0],
          id: 'ip-2',
          programKode: '5.03.02',
          kegiatans: [
            {
              ...SAMPLE_PROGRAMS[0].indikatorList[0].kegiatans[0],
              id: 'keg-2',
              kode: '5.03.02.2.01',
              parentProgramKode: '5.03.02',
              parentIndikatorProgramId: 'ip-2',
              subkegiatans: [
                {
                  ...SAMPLE_PROGRAMS[0].indikatorList[0].kegiatans[0].subkegiatans[0],
                  id: 'sub-2',
                  kode: '5.03.02.2.01.0001',
                  parentKegiatanKode: '5.03.02.2.01',
                },
              ],
            },
          ],
        },
      ],
    },
  ];
  const twoRenja: RenjaDatabaseState = {
    ...SAMPLE_RENJA,
    penetapan: {
      ...SAMPLE_RENJA.penetapan,
      '2026__5.03.02.2.01.0001': {
        ...SAMPLE_RENJA_REC,
        key: '2026__5.03.02.2.01.0001',
        subkegiatanKode: '5.03.02.2.01.0001',
        pagu: 40000000,
      },
    },
  };
  const twoAngkas: AngkasDatabaseState = {
    ...SAMPLE_ANGKAS,
    penetapan: {
      '2026__5.03.01.2.01.0001': {
        ...SAMPLE_ANGKAS_REC,
        months: [10000000, 10000000, 10000000, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        total: 30000000,
      },
      '2026__5.03.02.2.01.0001': {
        key: '2026__5.03.02.2.01.0001',
        year: 2026,
        subkegiatanKode: '5.03.02.2.01.0001',
        nama: 'Sub Kegiatan TW IV',
        months: [0, 0, 0, 0, 0, 0, 0, 0, 0, 40000000, 0, 0],
        total: 40000000,
      },
    },
  };
  const lkjBudget = buildDokumenLkjModel({
    pegawai: SAMPLE_PEGAWAI[0],
    pegawaiList: SAMPLE_PEGAWAI,
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: twoPrograms,
    renjaState: twoRenja,
    angkasState: twoAngkas,
    realisasiState: SAMPLE_REALISASI, // realSd 5.03.01 = 72M / target 30M = 240%; 5.03.02 = 0 / 0 => excluded
    computedRealisasi: emptyComputed,
    uraianTugasState: EMPTY_UT,
    selectedYear: 2026,
    periode: 'tw1',
    tahapan: 'Penetapan',
  });
  assert.equal(lkjBudget.budgetRows.length, 2);
  assert.equal(lkjBudget.budgetRows[0].capaianPercent, 240);
  assert.equal(lkjBudget.budgetRows[1].capaianPercent, null);
  assert.equal(lkjBudget.rataRataCapaianAnggaran, 240);
});

test('LKj menandai belum dapat dihitung untuk capaian kinerja 0% atau target 0 dengan realisasi positif serta narasi default Tidak ada', () => {
  const zeroTargetWithReal = mockRow({
    key: '2026__subkegiatan__5.03.01.2.01.0001',
    level: 'subkegiatan',
    refId: '5.03.01.2.01.0001',
    pengampuNips: ['19980718 202504 1 001'],
    targetSdTw: [0, 0, 0, 0],
    realSdTw: [5, 5, 5, 5],
    capSdTw: [0, 0, 0, 0],
    targetTahunan: 0,
    realTahunan: 5,
    capTahunan: 0,
  });
  const computedZeroTarget: ComputedRealisasiCollection = {
    tujuanRows: [],
    sasaranRows: [],
    programRows: [],
    kegiatanRows: [],
    subkegiatanRows: [zeroTargetWithReal],
    byNodeKey: new Map([[zeroTargetWithReal.key, zeroTargetWithReal]]),
  };

  const lkjTargetZero = buildDokumenLkjModel({
    pegawai: SAMPLE_PEGAWAI[2],
    pegawaiList: SAMPLE_PEGAWAI,
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    angkasState: SAMPLE_ANGKAS,
    realisasiState: SAMPLE_REALISASI,
    computedRealisasi: computedZeroTarget,
    uraianTugasState: EMPTY_UT,
    selectedYear: 2026,
    periode: 'tw1',
    tahapan: 'Penetapan',
  });

  assert.equal(
    lkjTargetZero.measurementSections[0].rows[0].capaianPercent,
    null
  );
  assert.equal(
    lkjTargetZero.measurementSections[0].rows[0].isZeroTargetWithRealisasi,
    true
  );
  assert.equal(lkjTargetZero.hasZeroTargetWithRealisasi, true);
  assert.equal(lkjTargetZero.kinerjaBelumDapatDihitung, true);
  assert.equal(lkjTargetZero.tugasPokokFungsi, 'Tidak ada');
  assert.deepEqual(lkjTargetZero.faktorPendukung, ['Tidak ada']);
  assert.deepEqual(lkjTargetZero.faktorPenghambat, ['Tidak ada']);
  assert.deepEqual(lkjTargetZero.upayaTindakLanjut, ['Tidak ada']);
  assert.deepEqual(lkjTargetZero.rekomendasi, ['Tidak ada']);

  const xmlTargetZero = new TextDecoder().decode(
    generateDokumenLkjDocxBytes(lkjTargetZero)
  );
  assert.ok(xmlTargetZero.includes('Belum dapat dihitung'));
  assert.ok(xmlTargetZero.includes('target bernilai 0 sementara terdapat realisasi'));
  assert.ok(xmlTargetZero.includes('>Tidak ada</w:t>'));
  // 5 daftar narasi kosong dirender langsung menjadi poin "1. Tidak ada"
  assert.ok(/1\.<\/w:t>(?:(?!<\/w:p>).)*Tidak ada<\/w:t>/.test(xmlTargetZero));

  // Kasus 2: Target positif dengan realisasi 0 => rata-rata capaian 0% => belum dapat dihitung
  const capZeroRow = mockRow({
    key: '2026__indikator_tujuan__t1',
    level: 'indikator_tujuan',
    refId: 't1',
    pengampuNips: ['19720913 199803 1 001'],
    targetSdTw: [10, 10, 10, 10],
    realSdTw: [0, 0, 0, 0],
    capSdTw: [0, 0, 0, 0],
    targetTahunan: 10,
    realTahunan: 0,
    capTahunan: 0,
  });
  const computedCapZero: ComputedRealisasiCollection = {
    tujuanRows: [capZeroRow],
    sasaranRows: [],
    programRows: [],
    kegiatanRows: [],
    subkegiatanRows: [],
    byNodeKey: new Map([[capZeroRow.key, capZeroRow]]),
  };

  const lkjCapZero = buildDokumenLkjModel({
    pegawai: SAMPLE_PEGAWAI[0],
    pegawaiList: SAMPLE_PEGAWAI,
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    angkasState: SAMPLE_ANGKAS,
    realisasiState: SAMPLE_REALISASI,
    computedRealisasi: computedCapZero,
    uraianTugasState: EMPTY_UT,
    selectedYear: 2026,
    periode: 'tw1',
    tahapan: 'Penetapan',
  });

  assert.equal(lkjCapZero.rataRataCapaianKinerja, 0);
  assert.equal(lkjCapZero.kinerjaBelumDapatDihitung, true);
  assert.equal(lkjCapZero.efisiensiPercent, null);
  const xmlCapZero = new TextDecoder().decode(
    generateDokumenLkjDocxBytes(lkjCapZero)
  );
  assert.ok(xmlCapZero.includes('belum dapat dihitung'));
  assert.ok(xmlCapZero.includes('0% (Belum dapat dihitung)'));
});

test('Narasi LKj mewarisi otomatis TW sebelumnya tanpa menyalin tanggal dan tetap dapat diubah per TW', () => {
  const nip = '19980718 202504 1 001';
  const k1 = makeLkjRecordKey(2026, 'tw1', nip);
  const k2 = makeLkjRecordKey(2026, 'tw2', nip);
  const records: Record<string, LkjNarrativeRecord> = {
    [k1]: {
      key: k1,
      year: 2026,
      periode: 'tw1',
      pegawaiNip: nip,
      tugasPokokFungsi: 'Tupoksi TW 1',
      faktorPendukung: 'Pendukung TW 1',
      tanggalIso: '2026-04-05',
      updatedAt: '2026-04-05T08:00:00.000Z',
    },
  };

  // TW 2 belum disimpan => mewarisi TW 1, tetapi tanggalIso undefined
  const resTw2 = resolveEffectiveLkjNarrative(records, 2026, 'tw2', nip);
  assert.equal(resTw2.inheritedFromPeriode, 'tw1');
  assert.equal(resTw2.ownRecord, undefined);
  assert.equal(resTw2.record?.tugasPokokFungsi, 'Tupoksi TW 1');
  assert.equal(resTw2.record?.faktorPendukung, 'Pendukung TW 1');
  assert.equal(resTw2.record?.tanggalIso, undefined);

  // Simpan narasi khusus untuk TW 2 => TW 1 tetap utuh, TW 3 mewarisi TW 2
  records[k2] = {
    key: k2,
    year: 2026,
    periode: 'tw2',
    pegawaiNip: nip,
    tugasPokokFungsi: 'Tupoksi Khusus TW 2',
    faktorPendukung: 'Pendukung TW 2',
    tanggalIso: '2026-07-02',
    updatedAt: '2026-07-02T08:00:00.000Z',
  };

  const resTw1 = resolveEffectiveLkjNarrative(records, 2026, 'tw1', nip);
  const resTw2Saved = resolveEffectiveLkjNarrative(records, 2026, 'tw2', nip);
  const resTw3 = resolveEffectiveLkjNarrative(records, 2026, 'tw3', nip);
  assert.equal(resTw1.record?.tugasPokokFungsi, 'Tupoksi TW 1');
  assert.equal(resTw2Saved.inheritedFromPeriode, undefined);
  assert.equal(resTw2Saved.record?.tugasPokokFungsi, 'Tupoksi Khusus TW 2');
  assert.equal(resTw3.inheritedFromPeriode, 'tw2');
  assert.equal(resTw3.record?.tugasPokokFungsi, 'Tupoksi Khusus TW 2');
});

test('parseTupoksiBlocks dan ttdAlign kiri bekerja pada paragraf, poin angka, kombinasi, serta blok TTD DOCX', () => {
  const blocks = parseTupoksiBlocks(
    'Paragraf pembuka jabatan.\n1. Melaksanakan tugas pertama.\n2) Melaksanakan tugas kedua.\nParagraf penutup.'
  );
  assert.equal(blocks.length, 4);
  assert.deepEqual(blocks[0], {
    kind: 'paragraph',
    text: 'Paragraf pembuka jabatan.',
  });
  assert.deepEqual(blocks[1], {
    kind: 'numbered',
    num: '1.',
    text: 'Melaksanakan tugas pertama.',
  });
  assert.deepEqual(blocks[2], {
    kind: 'numbered',
    num: '2.',
    text: 'Melaksanakan tugas kedua.',
  });
  assert.deepEqual(blocks[3], {
    kind: 'paragraph',
    text: 'Paragraf penutup.',
  });

  const computedEmpty: ComputedRealisasiCollection = {
    tujuanRows: [],
    sasaranRows: [],
    programRows: [],
    kegiatanRows: [],
    subkegiatanRows: [],
    byNodeKey: new Map(),
  };
  const lkjLeft = buildDokumenLkjModel({
    pegawai: SAMPLE_PEGAWAI[1],
    pegawaiList: SAMPLE_PEGAWAI,
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    angkasState: SAMPLE_ANGKAS,
    realisasiState: SAMPLE_REALISASI,
    computedRealisasi: computedEmpty,
    uraianTugasState: EMPTY_UT,
    selectedYear: 2026,
    periode: 'tw1',
    tahapan: 'Penetapan',
    ttdAlign: 'left',
    narrative: {
      key: makeLkjRecordKey(2026, 'tw1', SAMPLE_PEGAWAI[1].nip),
      year: 2026,
      periode: 'tw1',
      pegawaiNip: SAMPLE_PEGAWAI[1].nip,
      tugasPokokFungsi:
        'Sekretaris bertugas mengoordinasikan layanan.\n1. Menyusun program kerja.\n2. Mengevaluasi laporan.',
      faktorPendukung: 'Satu baris narasi faktor pendukung saja',
      updatedAt: '2026-04-01T00:00:00.000Z',
    },
  });

  assert.equal(lkjLeft.ttdAlign, 'left');
  assert.deepEqual(lkjLeft.faktorPendukung, [
    'Satu baris narasi faktor pendukung saja',
  ]);
  const docxText = new TextDecoder().decode(
    generateDokumenLkjDocxBytes(lkjLeft)
  );
  assert.ok(docxText.includes('Sekretaris bertugas mengoordinasikan layanan.'));
  assert.ok(docxText.includes('Menyusun program kerja.'));
  assert.ok(
    /1\.<\/w:t>(?:(?!<\/w:p>).)*Satu baris narasi faktor pendukung saja<\/w:t>/.test(
      docxText
    )
  );
  assert.ok(docxText.includes('<w:jc w:val="left"/>'));
});

test('DOCX LKj memakai bookmark, PAGEREF dinamis, settings updateFields, dan HTML paginasi dinamis', () => {
  const computedEmpty: ComputedRealisasiCollection = {
    tujuanRows: [],
    sasaranRows: [],
    programRows: [],
    kegiatanRows: [],
    subkegiatanRows: [],
    byNodeKey: new Map(),
  };
  const model = buildDokumenLkjModel({
    pegawai: SAMPLE_PEGAWAI[1],
    pegawaiList: SAMPLE_PEGAWAI,
    bidangList: SAMPLE_BIDANG,
    waliKota: DEFAULT_WALI_KOTA,
    programs: SAMPLE_PROGRAMS,
    renjaState: SAMPLE_RENJA,
    angkasState: SAMPLE_ANGKAS,
    realisasiState: SAMPLE_REALISASI,
    computedRealisasi: computedEmpty,
    uraianTugasState: EMPTY_UT,
    selectedYear: 2026,
    periode: 'tw3',
    tahapan: 'Perubahan',
    narrative: {
      key: makeLkjRecordKey(2026, 'tw3', SAMPLE_PEGAWAI[1].nip),
      year: 2026,
      periode: 'tw3',
      pegawaiNip: SAMPLE_PEGAWAI[1].nip,
      tugasPokokFungsi: 'Menyusun rencana kerja tahunan.\n1. Poin satu.\n2. Poin dua.',
      updatedAt: '2026-10-01T00:00:00.000Z',
    },
  });

  const overrides = {
    bab1: '1',
    bab2: '3',
    'tbl-2-3': '5',
    bab3: '8',
  };
  const docxBytes = generateDokumenLkjDocxBytes(model, {
    tocPageOverrides: overrides,
  });
  const xml = new TextDecoder().decode(docxBytes);

  assert.ok(xml.includes('word/styles.xml'));
  assert.ok(xml.includes('word/settings.xml'));
  assert.ok(!xml.includes('<w:updateFields w:val="true"/>'));
  assert.ok(xml.includes('w:styleId="Heading1"'));
  assert.ok(xml.includes('w:styleId="Heading2"'));
  assert.ok(xml.includes('w:styleId="Caption"'));
  assert.ok(xml.includes('TOC \\o &quot;1-2&quot; \\h \\z \\u'));
  assert.ok(xml.includes('TOC \\h \\z \\c &quot;Tabel&quot;'));
  assert.ok(xml.includes('TOC \\h \\z \\c &quot;Gambar&quot;'));
  assert.ok(xml.includes('SEQ Tabel \\* ARABIC'));
  assert.ok(xml.includes('SEQ Gambar \\* ARABIC'));
  assert.ok(xml.includes('PAGEREF lkj_bab1 \\h'));
  assert.ok(xml.includes('PAGEREF lkj_bab2 \\h'));
  assert.ok(xml.includes('PAGEREF lkj_tbl_2_3 \\h'));
  assert.ok(xml.includes('PAGEREF lkj_bab3 \\h'));
  assert.ok(xml.includes('w:name="lkj_bab1"'));
  assert.ok(xml.includes('w:name="lkj_bab2"'));
  assert.ok(xml.includes('w:name="lkj_tbl_2_3"'));
  assert.ok(xml.includes('w:name="lkj_gbr_1_1"'));
  assert.ok(xml.includes('w:name="lkj_bab3"'));

  const lists = buildLkjFrontMatterLists(model, overrides);
  const bab3Entry = lists.daftarIsi.find((i) => i.tocTarget === 'bab3');
  const tbl23Entry = lists.daftarTabel.find((i) => i.tocTarget === 'tbl-2-3');
  assert.equal(bab3Entry?.page, '8');
  assert.equal(tbl23Entry?.page, '5');

  const html = buildDokumenLkjHtmlDocument(model, { previewMode: true });
  assert.ok(html.includes('data-toc-id="kata-pengantar"'));
  assert.ok(html.includes('data-toc-id="daftar-isi"'));
  assert.ok(html.includes('data-toc-id="daftar-tabel"'));
  assert.ok(html.includes('data-toc-id="daftar-gambar"'));
  assert.ok(html.includes('data-toc-id="bab1"'));
  assert.ok(html.includes('data-toc-id="bab2"'));
  assert.ok(html.includes('data-toc-id="bab3"'));
  assert.ok(html.includes('window.__lkjTocMap = tocMap'));
  assert.ok(html.includes('window.__lkjPageCount ='));
});
