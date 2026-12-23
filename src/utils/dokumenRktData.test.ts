/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { MasterBidang, MasterPegawai } from '../types/master';
import { RenjaDatabaseState } from '../types/renstra';
import {
  INITIAL_PROGRAM_DATA,
  INITIAL_TUJUAN_DATA,
} from './cascadingRenstraData';
import {
  buildDokumenRktModel,
  formatRktTargetDisplay,
} from './dokumenRktData';
import { buildDokumenRktPrintHtml } from './dokumenRktPrint';
import { buildDokumenRktDocxBytes } from './dokumenRktDocx';
import { DocxImageAsset } from './docxHelper';
import { DEFAULT_WALI_KOTA, INITIAL_PEGAWAI_DATA } from './masterData';

const BIDANG: MasterBidang[] = [
  {
    id: 'bid-01',
    kode: '01',
    nama: 'Sekretariat',
    singkatan: 'Sekretariat',
    kepalaBidang: 'Sekretaris',
    nipKepala: '19810216 200604 2 004',
    jumlahPegawai: 3,
    deskripsi: '',
    subkegiatanKodes: [],
  },
];

const PEGAWAI: MasterPegawai[] = INITIAL_PEGAWAI_DATA;

const EMPTY_RENJA: RenjaDatabaseState = {
  version: 4,
  lastUpdated: '',
  penetapan: {},
  perubahan: {},
  metaPenetapan: {},
  metaPerubahan: {},
};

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

test('formatRktTargetDisplay memformat Persen, Indeks/Skor/Nilai, dan satuan biasa sesuai standar RKT', () => {
  assert.equal(formatRktTargetDisplay(99.58, 'Indeks'), '99,58');
  assert.equal(formatRktTargetDisplay(84.04, 'Nilai'), '84,04');
  assert.equal(formatRktTargetDisplay(100, 'Persen'), '100%');
  assert.equal(formatRktTargetDisplay(7, '%'), '7%');
  assert.equal(formatRktTargetDisplay(3.39, 'Skor'), '3,39');
  assert.equal(formatRktTargetDisplay(12, 'Dokumen'), '12 Dokumen');
});

test('buildDokumenRktModel membangun cascading Tujuan -> Sasaran -> Program -> Kegiatan untuk 2027 dan menghormati override Renja', () => {
  const model = buildDokumenRktModel({
    tujuans: INITIAL_TUJUAN_DATA,
    programs: INITIAL_PROGRAM_DATA,
    renjaState: EMPTY_RENJA,
    bidangList: BIDANG,
    pegawaiList: PEGAWAI,
    waliKota: DEFAULT_WALI_KOTA,
    selectedYear: 2027,
    sourceMode: 'auto',
    tanggalIso: '2026-06-30',
  });

  assert.equal(model.resolvedSource, 'Renstra');
  assert.equal(model.titleLine1, 'RENCANA KINERJA TAHUNAN (RKT)');
  assert.equal(model.titleLine2, 'TAHUN 2027');
  assert.equal(model.tanggalFormatted, '30 Juni 2026');
  assert.ok(model.rows.length >= 10);

  // Baris pertama harus menampilkan seluruh induk (Tujuan, Sasaran, Program, Kegiatan)
  assert.equal(model.rows[0].showTujuan, true);
  assert.equal(model.rows[0].showSasaran, true);
  assert.equal(model.rows[0].showProgram, true);

  // Baris kedua dalam program yang sama (misal 05.03.02 / Program Penunjang) tidak mengulang Tujuan, Sasaran, maupun Program
  assert.equal(model.rows[1].showTujuan, false);
  assert.equal(model.rows[1].showSasaran, false);
  assert.equal(model.rows[1].showProgram, false);

  const penunjangStartIdx = model.rows.findIndex((r) =>
    r.programUraian.includes('Program Penunjang')
  );
  assert.ok(penunjangStartIdx >= 0);
  assert.equal(model.rows[penunjangStartIdx].showProgram, true);
  assert.equal(model.rows[penunjangStartIdx].showIndProgram, true);
  assert.equal(model.rows[penunjangStartIdx + 1].showProgram, false);
  assert.equal(model.rows[penunjangStartIdx + 1].showIndProgram, false);

  // Semua 3 program (5.03.01, 05.03.02, 05.04.02) terpetakan ke sasaran masing-masing via kode ternormalisasi
  const programHeaders = model.rows
    .filter((r) => r.showProgram)
    .map((r) => r.programUraian);
  assert.equal(programHeaders.length, 3);

  // Mode Penetapan dengan override target kegiatan dari metaPenetapan
  const renjaWithOverride: RenjaDatabaseState = {
    ...EMPTY_RENJA,
    metaPenetapan: {
      '2027__kegiatan__5.03.01.2.01': {
        key: '2027__kegiatan__5.03.01.2.01',
        year: 2027,
        level: 'kegiatan',
        refId: '5.03.01.2.01',
        target: 95,
        satuan: 'Persen',
        bidangId: 'bid-01',
        pengampuNips: [],
        tipeIndikator: 'akumulatif',
        formula: 'nilai_tunggal',
        isActive: true,
      },
    },
  };

  const renjaModel = buildDokumenRktModel({
    tujuans: INITIAL_TUJUAN_DATA,
    programs: INITIAL_PROGRAM_DATA,
    renjaState: renjaWithOverride,
    bidangList: BIDANG,
    pegawaiList: PEGAWAI,
    waliKota: DEFAULT_WALI_KOTA,
    selectedYear: 2027,
    sourceMode: 'auto',
    tahapan: 'Penetapan',
    tanggalIso: '2026-06-30',
  });
  assert.equal(renjaModel.resolvedSource, 'Penetapan');
  const firstKeg = renjaModel.rows.find((r) =>
    r.kegiatanUraian.includes('Perencanaan, Penganggaran')
  );
  assert.ok(firstKeg);
  assert.equal(firstKeg.indKegiatanTarget, '95%');
});

test('Dokumen RKT Print HTML & DOCX berisi kop gambar, header #F4CCCC, Target :, dan anchor TTE', () => {
  const model = buildDokumenRktModel({
    tujuans: INITIAL_TUJUAN_DATA,
    programs: INITIAL_PROGRAM_DATA,
    renjaState: EMPTY_RENJA,
    bidangList: BIDANG,
    pegawaiList: PEGAWAI,
    waliKota: DEFAULT_WALI_KOTA,
    selectedYear: 2027,
    sourceMode: 'renstra',
    tanggalIso: '2026-06-30',
  });

  const html = buildDokumenRktPrintHtml(model);
  assert.ok(html.includes('class="rkt-kop-img"'));
  assert.ok(html.includes('#F4CCCC'));
  assert.ok(html.includes('SASARAN STRATEGIS'));
  assert.ok(html.includes('Target : '));
  assert.ok(html.includes('${ttd_pengirim}'));
  assert.ok(html.includes('Pekalongan, 30 Juni 2026'));

  const docx = buildDokumenRktDocxBytes(model, TINY_PNG_ASSET);
  assert.equal(docx[0], 0x50); // 'P'
  assert.equal(docx[1], 0x4b); // 'K'
  const entries = readStoreZipEntries(docx);
  assert.ok(entries.has('[Content_Types].xml'));
  assert.ok(entries.has('word/document.xml'));
  assert.ok(entries.has('word/_rels/document.xml.rels'));
  assert.ok(entries.has('word/media/kop.png'));

  const docXml = new TextDecoder().decode(entries.get('word/document.xml'));
  assert.ok(docXml.includes('F4CCCC'));
  assert.ok(docXml.includes('RENCANA KINERJA TAHUNAN (RKT)'));
  assert.ok(docXml.includes('Target : '));
  assert.ok(docXml.includes('${ttd_pengirim}'));
});
