/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSupabaseHeaders,
  fetchFromSupabaseDatabase,
  resetSupabaseSyncTracker,
  saveToSupabaseDatabase,
  SupabaseConnectionConfig,
  testSupabaseConnection,
} from './supabaseDb';

const TEST_CFG: SupabaseConnectionConfig = {
  url: 'https://demo-project.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.sig',
  enabled: true,
  source: 'runtime',
};

function createMockSupabaseServer() {
  const tables: Record<string, Map<string, Record<string, unknown>>> = {
    sim_state_slices: new Map(),
    sim_pegawai: new Map(),
    sim_renaksi_records: new Map(),
    sim_realisasi_kinerja: new Map(),
    sim_realisasi_anggaran_bulanan: new Map(),
    sim_uraian_tugas: new Map(),
    sim_lkj_narratives: new Map(),
  };

  const pkByTable: Record<string, string> = {
    sim_state_slices: 'slice_key',
    sim_pegawai: 'id',
    sim_renaksi_records: 'record_key',
    sim_realisasi_kinerja: 'record_key',
    sim_realisasi_anggaran_bulanan: 'bulan_key',
    sim_uraian_tugas: 'id',
    sim_lkj_narratives: 'record_key',
  };

  const calls: Array<{ method: string; table: string; count?: number }> = [];
  let schemaMissing = false;

  const fetchMock = async (input: string, init?: RequestInit): Promise<Response> => {
    const parsedUrl = new URL(input);
    const table = parsedUrl.pathname.replace('/rest/v1/', '');
    const method = (init?.method || 'GET').toUpperCase();

    if (schemaMissing) {
      return new Response(
        JSON.stringify({
          code: 'PGRST205',
          message: `Could not find the table 'public.${table}' in the schema cache`,
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const store = tables[table];
    const pk = pkByTable[table];

    if (method === 'GET') {
      const allRows = Array.from(store.values());
      const offset = Number(parsedUrl.searchParams.get('offset') || '0');
      const limit = Number(parsedUrl.searchParams.get('limit') || '1000');
      const sliced = allRows.slice(offset, offset + limit);
      const prefer = new Headers(init?.headers).get('Prefer') || '';
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (prefer.includes('count=exact')) {
        headers['content-range'] =
          allRows.length === 0
            ? '*/0'
            : `${offset}-${Math.min(offset + sliced.length - 1, allRows.length - 1)}/${allRows.length}`;
      }
      calls.push({ method, table, count: sliced.length });
      return new Response(JSON.stringify(sliced), { status: 200, headers });
    }

    if (method === 'POST') {
      const bodyRows = JSON.parse(String(init?.body || '[]')) as Array<
        Record<string, unknown>
      >;
      bodyRows.forEach((row) => {
        store.set(String(row[pk]), row);
      });
      calls.push({ method, table, count: bodyRows.length });
      return new Response(null, { status: 201 });
    }

    if (method === 'DELETE') {
      let deleted = 0;
      const rawFilter = parsedUrl.searchParams.get(pk) || '';
      const match = rawFilter.match(/^in\.\((.*)\)$/);
      if (match) {
        const keys = match[1]
          .split(',')
          .map((s) => s.trim().replace(/^"|"$/g, ''));
        keys.forEach((k) => {
          if (store.delete(k)) deleted += 1;
        });
      }
      calls.push({ method, table, count: deleted });
      return new Response(null, { status: 204 });
    }

    return new Response('Unsupported', { status: 405 });
  };

  return {
    tables,
    calls,
    fetchMock,
    setSchemaMissing(val: boolean) {
      schemaMissing = val;
    },
  };
}

test('buildSupabaseHeaders membedakan kunci JWT anon dan kunci publishable baru', () => {
  const jwtHeaders = buildSupabaseHeaders(TEST_CFG.anonKey);
  assert.equal(jwtHeaders.apikey, TEST_CFG.anonKey);
  assert.equal(jwtHeaders.Authorization, `Bearer ${TEST_CFG.anonKey}`);

  const publishableHeaders = buildSupabaseHeaders('sb_publishable_abc123');
  assert.equal(publishableHeaders.apikey, 'sb_publishable_abc123');
  assert.equal(publishableHeaders.Authorization, undefined);
});

test('testSupabaseConnection mendeteksi skema belum dibuat dan menghitung isi tabel', async () => {
  const srv = createMockSupabaseServer();
  srv.setSchemaMissing(true);

  const missingDiag = await testSupabaseConnection(TEST_CFG, srv.fetchMock);
  assert.equal(missingDiag.ok, true);
  assert.equal(missingDiag.schemaReady, false);
  assert.equal(missingDiag.hasCloudData, false);

  srv.setSchemaMissing(false);
  const emptyDiag = await testSupabaseConnection(TEST_CFG, srv.fetchMock);
  assert.equal(emptyDiag.ok, true);
  assert.equal(emptyDiag.schemaReady, true);
  assert.equal(emptyDiag.hasCloudData, false);
});

test('saveToSupabaseDatabase & fetchFromSupabaseDatabase mengirim diff granular per baris tanpa menimpa baris lain', async () => {
  resetSupabaseSyncTracker();
  const srv = createMockSupabaseServer();

  // 1. Migrasi penuh awal (2 pegawai, 2 realisasi kinerja, 2 uraian tugas)
  const initialPush = await saveToSupabaseDatabase(
    {
      masterState: {
        version: 1,
        lastUpdated: '2026-11-26T00:00:00.000Z',
        bidangList: [],
        satuanList: [],
        pegawaiList: [
          {
            id: 'peg-1',
            nip: '19900101 202012 1 001',
            nama: 'Pegawai Satu',
            jabatan: 'Analis SDM',
            bidangId: 'bid-1',
            bidangNama: 'Sekretariat',
            peran: 'Pengampu Subkegiatan',
            email: 'p1@pemda.go.id',
            telepon: '081',
            status: 'Aktif',
            subkegiatanKodes: [],
          },
          {
            id: 'peg-2',
            nip: '19920202 202203 2 002',
            nama: 'Pegawai Dua',
            jabatan: 'Pranata Komputer',
            bidangId: 'bid-1',
            bidangNama: 'Sekretariat',
            peran: 'Pengampu Subkegiatan',
            email: 'p2@pemda.go.id',
            telepon: '082',
            status: 'Aktif',
            subkegiatanKodes: [],
          },
        ],
      },
      realisasiState: {
        version: 1,
        lastUpdated: '2026-11-26T00:00:00.000Z',
        kinerjaPenetapan: {
          '2026__subkegiatan__sub-1': {
            key: '2026__subkegiatan__sub-1',
            year: 2026,
            level: 'subkegiatan',
            refId: 'sub-1',
            formula: 'nilai_tunggal',
            nilaiTunggalTw: [2, 2, 2, null],
          },
          '2026__subkegiatan__sub-2': {
            key: '2026__subkegiatan__sub-2',
            year: 2026,
            level: 'subkegiatan',
            refId: 'sub-2',
            formula: 'nilai_tunggal',
            nilaiTunggalTw: [1, 1, 1, null],
          },
        },
        kinerjaPerubahan: {},
        anggaranBulanan: {},
      },
      uraianTugasState: {
        version: 1,
        lastUpdated: '2026-11-26T00:00:00.000Z',
        items: [
          {
            id: 'ut-1',
            year: 2026,
            jenis: 'individu',
            bidangId: 'bid-1',
            pengampuNips: ['19900101 202012 1 001'],
            uraianTugas: 'Layanan Kepegawaian',
            indikator: 'Jumlah berkas',
            satuan: 'Berkas',
            tipeIndikator: 'akumulatif',
            targetTahunan: 40,
            targetTw: [10, 10, 10, 10],
            realisasiMode: 'sama_semua',
            realisasiBersamaTw: [10, 10, null, null],
            isActive: true,
            updatedAt: '2026-11-26T00:00:00.000Z',
          },
          {
            id: 'ut-2',
            year: 2026,
            jenis: 'individu',
            bidangId: 'bid-1',
            pengampuNips: ['19920202 202203 2 002'],
            uraianTugas: 'Pemeliharaan Jaringan',
            indikator: 'Jumlah laporan',
            satuan: 'Laporan',
            tipeIndikator: 'akumulatif',
            targetTahunan: 12,
            targetTw: [3, 3, 3, 3],
            realisasiMode: 'sama_semua',
            realisasiBersamaTw: [3, 3, null, null],
            isActive: true,
            updatedAt: '2026-11-26T00:00:00.000Z',
          },
        ],
      },
    },
    { forceFullPush: true, overrideCfg: TEST_CFG, fetchImpl: srv.fetchMock }
  );

  assert.equal(initialPush, true);
  assert.equal(srv.tables.sim_pegawai.size, 2);
  assert.equal(srv.tables.sim_realisasi_kinerja.size, 2);
  assert.equal(srv.tables.sim_uraian_tugas.size, 2);

  // 2. Pegawai 1 mengubah HANYA 1 baris realisasi kinerja (sub-1 TW4 = 3)
  srv.calls.length = 0;
  const diffSaveOk = await saveToSupabaseDatabase(
    {
      realisasiState: {
        version: 1,
        lastUpdated: '2026-11-26T01:00:00.000Z',
        kinerjaPenetapan: {
          '2026__subkegiatan__sub-1': {
            key: '2026__subkegiatan__sub-1',
            year: 2026,
            level: 'subkegiatan',
            refId: 'sub-1',
            formula: 'nilai_tunggal',
            nilaiTunggalTw: [2, 2, 2, 3],
          },
          '2026__subkegiatan__sub-2': {
            key: '2026__subkegiatan__sub-2',
            year: 2026,
            level: 'subkegiatan',
            refId: 'sub-2',
            formula: 'nilai_tunggal',
            nilaiTunggalTw: [1, 1, 1, null],
          },
        },
        kinerjaPerubahan: {},
        anggaranBulanan: {},
      },
    },
    { overrideCfg: TEST_CFG, fetchImpl: srv.fetchMock }
  );

  assert.equal(diffSaveOk, true);
  const kinerjaPostCalls = srv.calls.filter(
    (c) => c.method === 'POST' && c.table === 'sim_realisasi_kinerja'
  );
  // Hanya 1 baris yang dikirim (bukan 2 baris!)
  assert.equal(kinerjaPostCalls.length, 1);
  assert.equal(kinerjaPostCalls[0].count, 1);

  // 3. Menghapus 1 item uraian tugas (ut-2) mengirim DELETE hanya untuk 1 kunci
  srv.calls.length = 0;
  await saveToSupabaseDatabase(
    {
      uraianTugasState: {
        version: 1,
        lastUpdated: '2026-11-26T02:00:00.000Z',
        items: [
          {
            id: 'ut-1',
            year: 2026,
            jenis: 'individu',
            bidangId: 'bid-1',
            pengampuNips: ['19900101 202012 1 001'],
            uraianTugas: 'Layanan Kepegawaian',
            indikator: 'Jumlah berkas',
            satuan: 'Berkas',
            tipeIndikator: 'akumulatif',
            targetTahunan: 40,
            targetTw: [10, 10, 10, 10],
            realisasiMode: 'sama_semua',
            realisasiBersamaTw: [10, 10, null, null],
            isActive: true,
            updatedAt: '2026-11-26T00:00:00.000Z',
          },
        ],
      },
    },
    { overrideCfg: TEST_CFG, fetchImpl: srv.fetchMock }
  );

  const utDeleteCalls = srv.calls.filter(
    (c) => c.method === 'DELETE' && c.table === 'sim_uraian_tugas'
  );
  assert.equal(utDeleteCalls.length, 1);
  assert.equal(utDeleteCalls[0].count, 1);
  assert.equal(srv.tables.sim_uraian_tugas.size, 1);

  // 4. Tarik kembali seluruh data dari Supabase dan verifikasi integritas utuh
  const pulled = await fetchFromSupabaseDatabase(TEST_CFG, srv.fetchMock);
  assert.ok(pulled);
  assert.equal(pulled.exists, true);
  assert.equal(pulled.masterState?.pegawaiList.length, 2);
  assert.deepEqual(
    pulled.realisasiState?.kinerjaPenetapan['2026__subkegiatan__sub-1']
      .nilaiTunggalTw,
    [2, 2, 2, 3]
  );
  assert.equal(pulled.uraianTugasState?.items.length, 1);
  assert.equal(pulled.uraianTugasState?.items[0].id, 'ut-1');
});

test('saveToSupabaseDatabase menolak overwrite sebelum hidrasi cloud selesai (proteksi renja_state)', async () => {
  resetSupabaseSyncTracker();
  const srv = createMockSupabaseServer();

  // Simulasikan data Renja yang sudah ada di cloud
  srv.tables.sim_state_slices.set('renja_state', {
    slice_key: 'renja_state',
    version: 4,
    payload: {
      version: 4,
      lastUpdated: '2026-12-01T00:00:00.000Z',
      penetapan: {
        '2026__5.03.01.2.01.0001': {
          key: '2026__5.03.01.2.01.0001',
          year: 2026,
          subkegiatanKode: '5.03.01.2.01.0001',
          nama: 'Sub Kegiatan Uji',
          outputSubkegiatan: '',
          indikator: '',
          satuan: 'Dokumen',
          target: 12,
          pagu: 50000000,
          isActive: true,
          bidangId: 'bid-1',
          pengampuNip: '1990',
        },
      },
      perubahan: {},
      metaPenetapan: {},
      metaPerubahan: {},
    },
  });

  // Sebelum fetchFromSupabaseDatabase() dipanggil, simpan otomatis harus ditolak
  const blockedSave = await saveToSupabaseDatabase(
    {
      renjaState: {
        version: 4,
        lastUpdated: '2026-12-23T00:00:00.000Z',
        penetapan: {},
        perubahan: {},
        metaPenetapan: {},
        metaPerubahan: {},
      },
    },
    { overrideCfg: TEST_CFG, fetchImpl: srv.fetchMock }
  );

  assert.equal(blockedSave, false);
  assert.equal(srv.calls.length, 0);
  const stillIntact = srv.tables.sim_state_slices.get('renja_state') as {
    payload: { penetapan: Record<string, { pagu: number }> };
  };
  assert.equal(
    stillIntact.payload.penetapan['2026__5.03.01.2.01.0001'].pagu,
    50000000
  );

  // Setelah hidrasi selesai, penyimpanan sah diperbolehkan
  const pulled = await fetchFromSupabaseDatabase(TEST_CFG, srv.fetchMock);
  assert.equal(pulled?.exists, true);
  const allowedSave = await saveToSupabaseDatabase(
    {
      renjaState: {
        ...pulled!.renjaState!,
        penetapan: {
          ...pulled!.renjaState!.penetapan,
          '2026__5.03.01.2.01.0001': {
            ...pulled!.renjaState!.penetapan['2026__5.03.01.2.01.0001'],
            pagu: 75000000,
          },
        },
      },
    },
    { overrideCfg: TEST_CFG, fetchImpl: srv.fetchMock }
  );
  assert.equal(allowedSave, true);
  const updated = srv.tables.sim_state_slices.get('renja_state') as {
    payload: { penetapan: Record<string, { pagu: number }> };
  };
  assert.equal(
    updated.payload.penetapan['2026__5.03.01.2.01.0001'].pagu,
    75000000
  );
});
