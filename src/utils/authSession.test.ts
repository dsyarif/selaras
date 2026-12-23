/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { MasterPegawai } from '../types/master';
import {
  authenticateUser,
  buildPegawaiPohonKinerjaTree,
  DEFAULT_ADMIN_PASSWORD,
  DEFAULT_ADMIN_USERNAME,
} from './authSession';
import {
  ComputedRealisasiCollection,
  ComputedRealisasiRow,
} from './realisasiData';

const SAMPLE_PEGAWAI: MasterPegawai[] = [
  {
    id: 'p1',
    nip: '19760814 200003 2 002',
    nama: 'Dra. Hj. Ratna Juwita, M.Si',
    jabatan: 'Sekretaris Badan',
    bidangId: 'bid-01',
    bidangNama: 'Sekretariat',
    peran: 'Perencana',
    statusKepegawaian: 'PNS',
    email: 'ratna@pemda.go.id',
    telepon: '0811',
    passwordLogin: 'rahasia123',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
  {
    id: 'p2',
    nip: '19900202 201903 2 002',
    nama: 'Siti Aminah, S.Kom',
    jabatan: 'Pranata Komputer',
    bidangId: 'bid-02',
    bidangNama: 'Bidang PPIK',
    peran: 'Pengampu Subkegiatan',
    statusKepegawaian: 'P3K',
    email: 'siti@pemda.go.id',
    telepon: '0812',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
  {
    id: 'p3',
    nip: '19650101 199001 1 001',
    nama: 'Pensiunan ASN',
    jabatan: 'Analis',
    bidangId: 'bid-01',
    bidangNama: 'Sekretariat',
    peran: 'Pengampu Subkegiatan',
    statusKepegawaian: 'PNS',
    email: 'pensiun@pemda.go.id',
    telepon: '0813',
    status: 'Pensiun',
    subkegiatanKodes: [],
  },
];

function makeMockRow(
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
    detailFormula: '',
    tipeCapaian: 'Semakin Tinggi Semakin Baik',
    sumberData: 'BKPSDM',
    targetTw: [3, 3, 3, 3],
    targetSdTw: [3, 6, 9, 12],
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

test('authenticateUser mendukung login Admin dan menolak sandi salah', () => {
  const okRes = authenticateUser(
    DEFAULT_ADMIN_USERNAME,
    DEFAULT_ADMIN_PASSWORD,
    SAMPLE_PEGAWAI
  );
  assert.equal(okRes.ok, true);
  assert.equal(okRes.session?.role, 'admin');
  assert.equal(okRes.session?.canSwitchToAdmin, true);

  const badRes = authenticateUser(
    DEFAULT_ADMIN_USERNAME,
    'salah',
    SAMPLE_PEGAWAI
  );
  assert.equal(badRes.ok, false);
});

test('authenticateUser mendukung login Pegawai dengan NIP tanpa spasi, sandi kustom, default NIP, dan blokir pensiun', () => {
  const customRes = authenticateUser(
    '197608142000032002',
    'rahasia123',
    SAMPLE_PEGAWAI
  );
  assert.equal(customRes.ok, true);
  assert.equal(customRes.session?.role, 'pegawai');
  assert.equal(customRes.session?.canSwitchToAdmin, true); // peran Perencana

  const defaultNipRes = authenticateUser(
    '199002022019032002',
    '199002022019032002',
    SAMPLE_PEGAWAI
  );
  assert.equal(defaultNipRes.ok, true);
  assert.equal(defaultNipRes.session?.role, 'pegawai');
  assert.equal(defaultNipRes.session?.canSwitchToAdmin, false);

  const blockedRes = authenticateUser(
    '196501011990011001',
    '196501011990011001',
    SAMPLE_PEGAWAI
  );
  assert.equal(blockedRes.ok, false);
});

test('buildPegawaiPohonKinerjaTree hanya menyertakan cabang menuju indikator yang diampu pegawai', () => {
  const subOwned = makeMockRow({
    key: '2026__subkegiatan__sub-1',
    level: 'subkegiatan',
    refId: 'sub-1',
    pengampuNips: ['19900202 201903 2 002'],
  });
  const subOther = makeMockRow({
    key: '2026__subkegiatan__sub-2',
    level: 'subkegiatan',
    refId: 'sub-2',
    pengampuNips: ['19760814 200003 2 002'],
  });
  const keg1 = makeMockRow({
    key: '2026__kegiatan__keg-1',
    level: 'kegiatan',
    refId: 'keg-1',
    childRefs: [
      { level: 'subkegiatan', refId: 'sub-1' },
      { level: 'subkegiatan', refId: 'sub-2' },
    ],
  });
  const keg2 = makeMockRow({
    key: '2026__kegiatan__keg-2',
    level: 'kegiatan',
    refId: 'keg-2',
    childRefs: [],
  });
  const prog1 = makeMockRow({
    key: '2026__indikator_program__prog-1',
    level: 'indikator_program',
    refId: 'prog-1',
    childRefs: [
      { level: 'kegiatan', refId: 'keg-1' },
      { level: 'kegiatan', refId: 'keg-2' },
    ],
  });
  const sas1 = makeMockRow({
    key: '2026__indikator_sasaran__sas-1',
    level: 'indikator_sasaran',
    refId: 'sas-1',
    childRefs: [{ level: 'indikator_program', refId: 'prog-1' }],
  });
  const tuj1 = makeMockRow({
    key: '2026__indikator_tujuan__tuj-1',
    level: 'indikator_tujuan',
    refId: 'tuj-1',
    childRefs: [{ level: 'indikator_sasaran', refId: 'sas-1' }],
  });

  const byNodeKey = new Map<string, ComputedRealisasiRow>();
  [tuj1, sas1, prog1, keg1, keg2, subOwned, subOther].forEach((r) =>
    byNodeKey.set(`${r.level}__${r.refId}`, r)
  );

  const mockComputed: ComputedRealisasiCollection = {
    tujuanRows: [tuj1],
    sasaranRows: [sas1],
    programRows: [prog1],
    kegiatanRows: [keg1, keg2],
    subkegiatanRows: [subOwned, subOther],
    byNodeKey,
  };

  const result = buildPegawaiPohonKinerjaTree(
    mockComputed,
    '199002022019032002'
  );
  assert.equal(result.ownedRows.length, 1);
  assert.equal(result.ownedRows[0].refId, 'sub-1');
  assert.equal(result.treeRoots.length, 1);

  const root = result.treeRoots[0];
  assert.equal(root.row.refId, 'tuj-1');
  assert.equal(root.isOwnedByPegawai, false);
  const kegNode = root.children[0].children[0].children[0];
  assert.equal(kegNode.row.refId, 'keg-1');
  assert.equal(kegNode.children.length, 1); // sub-2 dipangkas!
  assert.equal(kegNode.children[0].row.refId, 'sub-1');
  assert.equal(kegNode.children[0].isOwnedByPegawai, true);
});

test('buildPegawaiPohonKinerjaTree menormalkan NIP dengan tanda hubung/spasi, menjaga sub-hirarki orphan, dan mendukung fallback kepala_opd', () => {
  const subNoDash = makeMockRow({
    key: '2026__subkegiatan__sub-orphan',
    level: 'subkegiatan',
    refId: 'sub-orphan',
    pengampuNips: ['199002022019032002'],
  });
  const kegOrphan = makeMockRow({
    key: '2026__kegiatan__keg-orphan',
    level: 'kegiatan',
    refId: 'keg-orphan',
    pengampuNips: ['19900202-201903-2-002'],
    childRefs: [{ level: 'subkegiatan', refId: 'sub-orphan' }],
  });
  const sasUnclaimed = makeMockRow({
    key: '2026__indikator_sasaran__sas-top',
    level: 'indikator_sasaran',
    refId: 'sas-top',
    pengampuNips: [],
    childRefs: [],
  });
  const tujUnclaimed = makeMockRow({
    key: '2026__indikator_tujuan__tuj-top',
    level: 'indikator_tujuan',
    refId: 'tuj-top',
    pengampuNips: [],
    childRefs: [{ level: 'indikator_sasaran', refId: 'sas-top' }],
  });

  const byNodeKey = new Map<string, ComputedRealisasiRow>();
  [tujUnclaimed, sasUnclaimed, kegOrphan, subNoDash].forEach((r) =>
    byNodeKey.set(`${r.level}__${r.refId}`, r)
  );

  const mockComputed: ComputedRealisasiCollection = {
    tujuanRows: [tujUnclaimed],
    sasaranRows: [sasUnclaimed],
    programRows: [],
    kegiatanRows: [kegOrphan],
    subkegiatanRows: [subNoDash],
    byNodeKey,
  };

  // Pegawai biasa dengan format NIP berspasi harus menemukan kegOrphan (bertanda '-') maupun subNoDash
  const staffTree = buildPegawaiPohonKinerjaTree(
    mockComputed,
    '19900202 201903 2 002'
  );
  assert.equal(staffTree.ownedRows.length, 2);
  // Orphan root harus hanya kegOrphan karena subNoDash sudah berada di bawah kegOrphan
  assert.equal(staffTree.treeRoots.length, 1);
  assert.equal(staffTree.treeRoots[0].row.refId, 'keg-orphan');
  assert.equal(staffTree.treeRoots[0].children[0].row.refId, 'sub-orphan');

  // Kepala OPD yang belum di-assign langsung mendapat fallback Tujuan & Sasaran
  const kepalaTree = buildPegawaiPohonKinerjaTree(
    mockComputed,
    '19700101 199501 1 001',
    { isKepalaOpd: true }
  );
  assert.equal(kepalaTree.ownedRows.length, 2);
  assert.equal(kepalaTree.treeRoots.length, 1);
  assert.equal(kepalaTree.treeRoots[0].row.refId, 'tuj-top');
});
