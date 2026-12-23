import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aggregateRealisasiAnggaran,
  makeRealisasiAnggaranBulanKey,
  parseRealisasiAnggaranCsv,
} from './realisasiAnggaranData';
import {
  AngkasDatabaseState,
  RealisasiDatabaseState,
  RenjaDatabaseState,
  RenstraProgram,
} from '../types/renstra';

test('parseRealisasiAnggaranCsv handles multiline cells, skips Total row, computes netto and deduplicates SP2D', () => {
  const header = [
    'Kode SKPD',
    'Nama SKPD',
    'Col2',
    'Col3',
    'Col4',
    'Col5',
    'Col6',
    'Col7',
    'Col8',
    'Col9',
    'Col10',
    'Col11',
    'Kode Program',
    'Nama Program',
    'Kode Kegiatan',
    'Nama Kegiatan',
    'Kode Sub Kegiatan',
    'Nama Sub Kegiatan',
    'Kode Rekening',
    'Nama Rekening',
    'Nomor Dokumen',
    'Jenis Dokumen',
    'Jenis Transaksi',
    'Col23',
    'Tanggal Dokumen',
    'Keterangan Dokumen',
    'Nilai Realisasi',
    'Nilai Setoran',
    'Col28',
    'Col29',
    'Col30',
    'Col31',
    'Col32',
    'Col33',
    'Col34',
    'Col35',
    'Tahapan APBD',
    'Col37',
    'Col38',
    'Col39',
    'Col40',
    'Nomor SP2D',
    'Tanggal SP2D',
    'Col43',
    'Nilai SP2D',
  ].join(',');

  const row1 = [
    '5.03.0.00.0.00.01.0000',
    'BKPSDM',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '5.03.01',
    'PROGRAM PENUNJANG',
    '5.03.01.2.02',
    'Administrasi Keuangan',
    '5.03.01.2.02.0001',
    'Penyediaan Gaji dan Tunjangan ASN',
    '5.1.01.01.01.0001',
    'Belanja Gaji Pokok PNS',
    '0001/SP2D-LS/2026',
    'SP2D',
    'LS',
    '',
    '2026-01-05',
    '"Pembayaran Gaji\nBulan Januari 2026"',
    '10000000',
    '500000',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    'APBD Murni',
    '',
    '',
    '',
    '',
    'SP2D-001',
    '2026-01-05',
    '',
    '15000000',
  ].join(',');

  const row2 = [
    '5.03.0.00.0.00.01.0000',
    'BKPSDM',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '5.03.01',
    'PROGRAM PENUNJANG',
    '5.03.01.2.02',
    'Administrasi Keuangan',
    '5.03.01.2.02.0001',
    'Penyediaan Gaji dan Tunjangan ASN',
    '5.1.01.01.02.0001',
    'Belanja Tunjangan Keluarga PNS',
    '0001/SP2D-LS/2026',
    'SP2D',
    'LS',
    '',
    '2026-01-05',
    'Tunjangan Keluarga',
    '5500000',
    '0',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    'APBD Murni',
    '',
    '',
    '',
    '',
    'SP2D-001',
    '2026-01-05',
    '',
    '15000000',
  ].join(',');

  const totalRow = [
    'Total',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '15500000',
    '500000',
  ].join(',');

  const csv = [header, row1, row2, totalRow].join('\n');
  const parsed = parseRealisasiAnggaranCsv(csv, 2026, 1);

  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.skippedRows, 1);
  assert.equal(parsed.totalBruto, 15500000);
  assert.equal(parsed.totalSetoran, 500000);
  assert.equal(parsed.totalNetto, 15500000);
  assert.equal(parsed.uniqueSp2dCount, 1);
  assert.equal(parsed.totalSp2d, 15000000);
  assert.equal(
    parsed.items[0].keteranganDokumen,
    'Pembayaran Gaji\nBulan Januari 2026'
  );
});

test('aggregateRealisasiAnggaran aggregates by subkegiatan and respects monthFilter', () => {
  const programs: RenstraProgram[] = [
    {
      id: 'prog-1',
      kode: '5.03.01',
      nama: 'PROGRAM PENUNJANG',
      outcome: 'Meningkatnya tata kelola',
      pagu: { 2026: 100000000 },
      indikatorList: [
        {
          id: 'ind-1',
          programKode: '5.03.01',
          nama: 'Indikator Program',
          satuan: '%',
          baseline2024: 100,
          targets: { 2026: 100 },
          pagu: { 2026: 100000000 },
          kegiatans: [
            {
              id: 'keg-1',
              kode: '5.03.01.2.02',
              nama: 'Administrasi Keuangan',
              outcomeOutput: 'Administrasi Keuangan',
              indikator: 'Persentase',
              satuan: '%',
              parentProgramKode: '5.03.01',
              parentIndikatorProgramId: 'ind-1',
              baseline2024: { target: 100, pagu: 0 },
              targets: { 2026: 100 },
              pagu: { 2026: 100000000 },
              subkegiatans: [
                {
                  id: 'sub-1',
                  kode: '5.03.01.2.02.0001',
                  nama: 'Penyediaan Gaji',
                  outcomeOutput: 'Gaji ASN',
                  indikator: 'Jumlah ASN',
                  satuan: 'Orang',
                  parentKegiatanKode: '5.03.01.2.02',
                  baseline2024: { target: 100, pagu: 0 },
                  targets: { 2026: 100 },
                  pagu: { 2026: 100000000 },
                },
              ],
            },
          ],
        },
      ],
    },
  ];

  const renjaState: RenjaDatabaseState = {
    version: 4,
    lastUpdated: '',
    penetapan: {
      '2026__5.03.01.2.02.0001': {
        key: '2026__5.03.01.2.02.0001',
        year: 2026,
        subkegiatanKode: '5.03.01.2.02.0001',
        nama: 'Penyediaan Gaji',
        outputSubkegiatan: 'Gaji ASN',
        indikator: 'Jumlah ASN',
        satuan: 'Orang',
        target: 100,
        pagu: 100000000,
        bidangId: '',
        pengampuNip: '',
        isActive: true,
      },
    },
    perubahan: {},
  };

  const angkasState: AngkasDatabaseState = {
    version: 1,
    lastUpdated: '',
    penetapan: {
      '2026__5.03.01.2.02.0001': {
        key: '2026__5.03.01.2.02.0001',
        year: 2026,
        subkegiatanKode: '5.03.01.2.02.0001',
        nama: 'Penyediaan Gaji',
        months: [10000000, 10000000, 10000000, 10000000, 10000000, 10000000, 10000000, 10000000, 0, 0, 0, 0],
        total: 80000000,
      },
    },
    perubahan: {},
  };

  const realisasiState: RealisasiDatabaseState = {
    version: 1,
    lastUpdated: '',
    kinerjaPenetapan: {},
    kinerjaPerubahan: {},
    anggaranBulanan: {
      [makeRealisasiAnggaranBulanKey(2026, 1)]: {
        key: makeRealisasiAnggaranBulanKey(2026, 1),
        year: 2026,
        month: 1,
        fileName: 'jan.xlsx',
        importedAt: '2026-01-31T00:00:00.000Z',
        items: [
          {
            id: '1',
            year: 2026,
            month: 1,
            kodeProgram: '5.03.01',
            namaProgram: 'PROGRAM PENUNJANG',
            kodeKegiatan: '5.03.01.2.02',
            namaKegiatan: 'Administrasi Keuangan',
            kodeSubkegiatan: '5.03.01.2.02.0001',
            namaSubkegiatan: 'Penyediaan Gaji',
            kodeRekening: '5.1.01',
            namaRekening: 'Gaji Pokok',
            nomorDokumen: 'DOC-1',
            jenisDokumen: 'SP2D',
            jenisTransaksi: 'LS',
            tanggalDokumen: '2026-01-10',
            keteranganDokumen: 'Gaji Jan',
            nilaiRealisasi: 25000000,
            nilaiSetoran: 0,
            nilaiNetto: 25000000,
            tahapanApbd: 'APBD Murni',
            nomorSp2d: 'SP2D-1',
            tanggalSp2d: '2026-01-10',
            nilaiSp2d: 25000000,
          },
        ],
      },
      [makeRealisasiAnggaranBulanKey(2026, 2)]: {
        key: makeRealisasiAnggaranBulanKey(2026, 2),
        year: 2026,
        month: 2,
        fileName: 'feb.xlsx',
        importedAt: '2026-02-28T00:00:00.000Z',
        items: [
          {
            id: '2',
            year: 2026,
            month: 2,
            kodeProgram: '5.03.01',
            namaProgram: 'PROGRAM PENUNJANG',
            kodeKegiatan: '5.03.01.2.02',
            namaKegiatan: 'Administrasi Keuangan',
            kodeSubkegiatan: '5.03.01.2.02.0001',
            namaSubkegiatan: 'Penyediaan Gaji',
            kodeRekening: '5.1.01',
            namaRekening: 'Gaji Pokok',
            nomorDokumen: 'DOC-2',
            jenisDokumen: 'SP2D',
            jenisTransaksi: 'LS',
            tanggalDokumen: '2026-02-10',
            keteranganDokumen: 'Gaji Feb',
            nilaiRealisasi: 26000000,
            nilaiSetoran: 1000000,
            nilaiNetto: 25000000,
            tahapanApbd: 'APBD Murni',
            nomorSp2d: 'SP2D-2',
            tanggalSp2d: '2026-02-10',
            nilaiSp2d: 25000000,
          },
        ],
      },
    },
  };

  const allRes = aggregateRealisasiAnggaran({
    selectedYear: 2026,
    monthFilter: 'all',
    tahapan: 'Penetapan',
    programs,
    renjaState,
    angkasState,
    realisasiState,
  });
  assert.equal(allRes.summary.totalRealisasiTahunan, 51000000);
  assert.equal(allRes.summary.totalRealisasiFiltered, 51000000);
  assert.equal(allRes.summary.persenSerapanPagu, 51);
  assert.equal(allRes.summary.sisaPagu, 49000000);
  assert.equal(allRes.summary.capSdTw[0], 170);
  assert.equal(allRes.summary.capTahunan, 63.75);
  assert.deepEqual(allRes.summary.importedMonths, [1, 2]);
  assert.equal(allRes.belanjaItems.length, 2);
  assert.equal(allRes.rekeningSummaryRows.length, 1);
  assert.equal(allRes.rekeningSummaryRows[0].kodeRekening, '5.1.01');
  assert.equal(allRes.rekeningSummaryRows[0].totalRealisasi, 51000000);
  assert.equal(allRes.rekeningSummaryRows[0].sharePersen, 100);

  const janRes = aggregateRealisasiAnggaran({
    selectedYear: 2026,
    monthFilter: 1,
    tahapan: 'Penetapan',
    programs,
    renjaState,
    angkasState,
    realisasiState,
  });
  assert.equal(janRes.summary.totalRealisasiFiltered, 25000000);
  assert.equal(janRes.summary.totalRealisasiTahunan, 51000000);
  assert.equal(janRes.belanjaItems.length, 1);
});

test('parseRealisasiAnggaranCsv supports compact 11-column Excel/CSV format with multiline descriptions and serial dates', () => {
  const csv = [
    'Kode Program,Nama Program,Kode Kegiatan,Nama Kegiatan,Kode Sub Kegiatan,Nama Sub Kegiatan,Kode Rekening,Nama Rekening,Tanggal Dokumen,Keterangan Dokumen,Nilai Realisasi',
    '5.03.01,PROGRAM PENUNJANG,5.03.01.2.02,Administrasi Keuangan,5.03.01.2.02.0001,Penyediaan Gaji dan Tunjangan ASN,5.1.01.01.005.00001,Belanja Tunjangan Fungsional Umum PNS,2 Januari 2026,Gaji PNS BKPSDM Bulan Januari 2026,1655000',
    '5.03.01,PROGRAM PENUNJANG,5.03.01.2.08,Penyediaan Jasa,"5.03.01.2.08.0002","Penyediaan Jasa Komunikasi, Sumber Daya Air dan Listrik",5.1.02.02.001.00059,Belanja Tagihan Telepon,46024,"Belanja Langganan Telepon\t \n",41594',
  ].join('\n');

  const parsed = parseRealisasiAnggaranCsv(csv, 2026, 1);
  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.totalBruto, 1696594);
  assert.equal(parsed.items[0].tanggalDokumen, '2 Januari 2026');
  assert.equal(parsed.items[0].kodeSubkegiatan, '5.03.01.2.02.0001');
  assert.equal(parsed.items[1].tanggalDokumen, '2 Januari 2026');
  assert.equal(parsed.items[1].keteranganDokumen, 'Belanja Langganan Telepon');
  assert.equal(parsed.items[1].nomorDokumen, '');
});
