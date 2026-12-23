/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { MasterBidang, MasterPegawai, MasterSatuan } from '../types/master';
import {
  AngkasDatabaseState,
  RenjaDatabaseState,
  RenstraProgram,
  RenstraTujuan,
  UraianTugasRecord,
} from '../types/renstra';
import {
  buildAngkasExportSheets,
  buildMasterBidangExportSheets,
  buildMasterPegawaiExportSheets,
  buildMasterSatuanExportSheets,
  buildRealisasiAnggaranExportSheets,
  buildRealisasiKinerjaExportSheets,
  buildRenaksiExportSheets,
  buildRenjaExportSheets,
  buildRenstraExportSheets,
  buildUraianTugasExportSheets,
} from './excelExportData';
import { ComputedRealisasiRow } from './realisasiData';
import { buildXlsxUint8Array } from './xlsxGenerator';

const BIDANG: MasterBidang[] = [
  {
    id: 'b1',
    kode: '01',
    nama: 'Sekretariat',
    singkatan: 'Sekretariat',
    kepalaBidang: 'Kabid',
    nipKepala: '19810101',
    jumlahPegawai: 1,
    deskripsi: '-',
    subkegiatanKodes: [],
  },
];

const PEGAWAI: MasterPegawai[] = [
  {
    id: 'p1',
    nip: '19900101 202001 1 001',
    nama: 'Budi Santoso',
    jabatan: 'Analis',
    bidangId: 'b1',
    bidangNama: 'Sekretariat',
    peran: 'Pengampu Subkegiatan',
    statusKepegawaian: 'PNS',
    pangkatGolongan: 'III/a',
    email: 'budi@pemda.go.id',
    noWhatsapp: '081234',
    telepon: '081234',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
];

const SATUAN: MasterSatuan[] = [
  { id: 's1', nama: 'Dokumen', kategori: 'Dokumen', deskripsi: 'Dokumen' },
];

const TUJUANS: RenstraTujuan[] = [
  {
    id: 't1',
    level: 'tujuan',
    kode: 'T.01',
    nama: 'Tujuan 1',
    pagu: { 2026: 1000 },
    indikatorList: [
      {
        id: 'it1',
        level: 'indikator_tujuan',
        tujuanKode: 'T.01',
        tujuanNama: 'Tujuan 1',
        nama: 'Indikator Tujuan 1',
        satuan: 'Indeks',
        baseline2024: 80,
        targets: { 2026: 85 },
        pagu: { 2026: 1000 },
        sasarans: [
          {
            id: 's1',
            level: 'sasaran',
            kode: 'S.01',
            nama: 'Sasaran 1',
            parentTujuanKode: 'T.01',
            parentIndikatorTujuanId: 'it1',
            parentIndikatorTujuanNama: 'Indikator Tujuan 1',
            pagu: { 2026: 1000 },
            indikatorList: [
              {
                id: 'is1',
                level: 'indikator_sasaran',
                sasaranKode: 'S.01',
                sasaranNama: 'Sasaran 1',
                nama: 'Indikator Sasaran 1',
                satuan: 'Nilai',
                baseline2024: 75,
                targets: { 2026: 80 },
                pagu: { 2026: 1000 },
                isIKU: true,
                programKodes: ['5.03.01'],
              },
            ],
          },
        ],
      },
    ],
  },
];

const PROGRAMS: RenstraProgram[] = [
  {
    id: 'prog1',
    kode: '5.03.01',
    nama: 'Program Penunjang',
    outcome: 'Tata Kelola',
    pagu: { 2026: 1200000 },
    indikatorList: [
      {
        id: 'ip1',
        programKode: '5.03.01',
        nama: 'Indikator Program',
        satuan: 'Persen',
        baseline2024: 100,
        targets: { 2026: 100 },
        pagu: { 2026: 1200000 },
        kegiatans: [
          {
            id: 'keg1',
            kode: '5.03.01.2.01',
            nama: 'Kegiatan Perencanaan',
            outcomeOutput: 'Dokumen',
            indikator: 'Indikator Kegiatan',
            satuan: 'Persen',
            parentProgramKode: '5.03.01',
            parentIndikatorProgramId: 'ip1',
            baseline2024: { target: 100 },
            targets: { 2026: 100 },
            pagu: { 2026: 1200000 },
            subkegiatans: [
              {
                id: 'sub1',
                kode: '5.03.01.2.01.0001',
                nama: 'Penyusunan Dokumen',
                outcomeOutput: 'Dokumen',
                indikator: 'Jumlah Dokumen',
                satuan: 'Dokumen',
                parentKegiatanKode: '5.03.01.2.01',
                baseline2024: { target: 2 },
                targets: { 2026: 4 },
                pagu: { 2026: 1200000 },
              },
            ],
          },
        ],
      },
    ],
  },
];

const RENJA: RenjaDatabaseState = {
  version: 4,
  lastUpdated: '',
  penetapan: {
    '2026__5.03.01.2.01.0001': {
      key: '2026__5.03.01.2.01.0001',
      year: 2026,
      subkegiatanKode: '5.03.01.2.01.0001',
      nama: 'Penyusunan Dokumen',
      outputSubkegiatan: 'Dokumen',
      indikator: 'Jumlah Dokumen',
      satuan: 'Dokumen',
      target: 4,
      pagu: 1200000,
      bidangId: 'b1',
      pengampuNip: '19900101 202001 1 001',
      pengampuNips: ['19900101 202001 1 001'],
      sumberDana: 'DAU',
      isActive: true,
      catatan: '',
    },
  },
  perubahan: {},
  metaPenetapan: {},
  metaPerubahan: {},
};

const ANGKAS: AngkasDatabaseState = {
  version: 1,
  lastUpdated: '',
  penetapan: {
    '2026__5.03.01.2.01.0001': {
      key: '2026__5.03.01.2.01.0001',
      year: 2026,
      subkegiatanKode: '5.03.01.2.01.0001',
      nama: 'Penyusunan Dokumen',
      months: [100000, 100000, 100000, 100000, 100000, 100000, 100000, 100000, 100000, 100000, 100000, 100000],
      total: 1200000,
    },
  },
  perubahan: {},
};

test('excelExportData menghasilkan struktur kolom sesuai parser impor dan XLSX valid (PK zip)', () => {
  const pegSheets = buildMasterPegawaiExportSheets(PEGAWAI, BIDANG);
  assert.deepEqual(pegSheets[0].headers, [
    'NIP',
    'Nama Lengkap',
    'Jabatan',
    'Bidang / Unit',
    'Status Kepegawaian',
    'Pangkat / Golongan',
    'Email',
    'No WhatsApp',
  ]);
  assert.equal(pegSheets[0].rows.length, 1);

  assert.equal(buildMasterBidangExportSheets(BIDANG)[0].rows.length, 1);
  assert.equal(buildMasterSatuanExportSheets(SATUAN)[0].rows.length, 1);

  const renstraSheets = buildRenstraExportSheets(TUJUANS, PROGRAMS, [2026, 2027]);
  assert.equal(renstraSheets.length, 5);
  assert.ok(renstraSheets[0].headers.includes('Target 2026'));
  assert.ok(renstraSheets[4].headers.includes('Pagu 2027'));

  const renjaSheets = buildRenjaExportSheets({
    tujuans: TUJUANS,
    programs: PROGRAMS,
    renjaState: RENJA,
    selectedYear: 2026,
    tahapan: 'Penetapan',
    bidangList: BIDANG,
    pegawaiList: PEGAWAI,
  });
  assert.deepEqual(renjaSheets[0].headers.slice(0, 5), [
    'Kode',
    'Nomenklatur',
    'Target',
    'Pagu',
    'Satuan',
  ]);
  assert.equal(renjaSheets[0].rows[0][3], 1200000);

  const renaksiSheets = buildRenaksiExportSheets([
    {
      kode: '5.03.01.2.01.0001',
      nama: 'Penyusunan Dokumen',
      indikator: 'Jumlah Dokumen',
      satuan: 'Dokumen',
      targetTahunan: 4,
      tipeIndikator: 'akumulatif',
      tw1: 1,
      tw2: 1,
      tw3: 1,
      tw4: 1,
    },
  ]);
  assert.deepEqual(renaksiSheets[0].headers, [
    'Kode',
    'Nama',
    'Indikator',
    'Satuan',
    'Target Tahunan',
    'Tipe Indikator',
    'TW I',
    'TW II',
    'TW III',
    'TW IV',
  ]);

  const angkasSheets = buildAngkasExportSheets({
    programs: PROGRAMS,
    renjaState: RENJA,
    angkasState: ANGKAS,
    selectedYear: 2026,
    tahapan: 'Penetapan',
  });
  assert.deepEqual(angkasSheets[0].headers, [
    'Kode',
    'Sub Kegiatan',
    'Total',
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ]);
  assert.equal(angkasSheets[0].rows[0][2], 1200000);

  const utRecords: UraianTugasRecord[] = [
    {
      id: 'ut1',
      year: 2026,
      tahapan: 'Penetapan',
      periodeMode: 'reguler',
      urutan: 1,
      jenis: 'individu',
      bidangId: 'b1',
      pengampuNips: ['19900101 202001 1 001'],
      uraianTugas: 'Menyusun Laporan',
      indikator: 'Jumlah Laporan',
      satuan: 'Dokumen',
      tipeIndikator: 'akumulatif',
      targetTahunan: 4,
      targetTw: [1, 1, 1, 1],
      realisasiMode: 'sama_semua',
      realisasiBersamaTw: [1, 1, null, null],
      isActive: true,
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ];
  const utSheets = buildUraianTugasExportSheets({
    records: utRecords,
    pegawaiList: PEGAWAI,
    pageMode: 'reguler',
  });
  assert.equal(utSheets[0].headers.length, 16);
  assert.equal(utSheets[0].headers[7], 'Target TW I');
  assert.equal(utSheets[0].headers[14], 'Realisasi TW IV');

  const p3OktSheets = buildUraianTugasExportSheets({
    records: [
      {
        ...utRecords[0],
        id: 'ut-p3',
        periodeMode: 'p3kpw',
        p3kpwPeriode: 'okt_des',
        targetTw: [0, 0, 0, 3],
        realisasiBersamaTw: [null, null, null, 2],
      },
    ],
    pegawaiList: PEGAWAI,
    pageMode: 'p3kpw',
    p3kpwPeriode: 'okt_des',
  });
  assert.deepEqual(p3OktSheets[0].headers, [
    'Urutan',
    'Jenis',
    'Pegawai',
    'Uraian Tugas',
    'Indikator',
    'Satuan',
    'Tipe Indikator',
    'Target TW IV',
    'Realisasi TW IV',
    'Catatan',
  ]);

  const realKinerjaRows: ComputedRealisasiRow[] = [
    {
      key: '2026__subkegiatan__5.03.01.2.01.0001',
      year: 2026,
      level: 'subkegiatan',
      refId: '5.03.01.2.01.0001',
      kode: '5.03.01.2.01.0001',
      nama: 'Penyusunan Dokumen',
      indikator: 'Jumlah Dokumen',
      satuan: 'Dokumen',
      bidangId: 'b1',
      bidangNama: 'Sekretariat',
      pengampuNips: ['19900101 202001 1 001'],
      pengampuNames: ['Budi Santoso'],
      paguTahunan: 1200000,
      targetTahunan: 4,
      tipeIndikator: 'akumulatif',
      hasRenaksi: true,
      formula: 'nilai_tunggal',
      formulaSourceSummary: 'Nilai Tunggal',
      detailFormula: '',
      tipeCapaian: 'Semakin Tinggi Semakin Baik',
      sumberData: 'BKPSDM',
      targetTw: [1, 1, 1, 1],
      targetSdTw: [1, 2, 3, 4],
      realTw: [1, 1, null, null],
      realSdTw: [1, 2, 2, 2],
      capTw: [100, 100, null, null],
      capSdTw: [100, 100, 66.67, 50],
      realTahunan: 2,
      capTahunan: 50,
      isConfigured: true,
      breakdownItems: [],
      childRefs: [],
    },
  ];
  const rkSheets = buildRealisasiKinerjaExportSheets({ rows: realKinerjaRows });
  assert.equal(rkSheets[0].rows[0][13], 50);

  const raSheets = buildRealisasiAnggaranExportSheets({
    subRows: [
      {
        kodeSubkegiatan: '5.03.01.2.01.0001',
        namaSubkegiatan: 'Penyusunan Dokumen',
        bidangId: 'b1',
        paguRenja: 1200000,
        angkasTahunan: 1200000,
        realisasiTahunan: 600000,
        capTahunan: 50,
        sisaPagu: 600000,
      },
    ],
    rekeningRows: [],
    belanjaItems: [],
    bidangList: BIDANG,
  });
  assert.equal(raSheets.length, 3);

  const xlsxBytes = buildXlsxUint8Array(renjaSheets);
  assert.equal(xlsxBytes[0], 0x50); // 'P'
  assert.equal(xlsxBytes[1], 0x4b); // 'K'
  assert.equal(xlsxBytes[2], 0x03);
  assert.equal(xlsxBytes[3], 0x04);
});
