/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MasterDataState, MasterPegawai } from '../types/master';
import {
  AngkasDatabaseState,
  LkjDatabaseState,
  LkjNarrativeRecord,
  PegawaiMonitoringState,
  PeriodeSettingsState,
  RealisasiAnggaranBulanRecord,
  RealisasiDatabaseState,
  RealisasiKinerjaRecord,
  RenaksiDatabaseState,
  RenaksiRecord,
  RenjaDatabaseState,
  RenstraDatabaseState,
  UraianTugasDatabaseState,
  UraianTugasRecord,
} from '../types/renstra';
import type { SimDiskDatabasePayload } from './diskStorage';

export const SUPABASE_RUNTIME_CONFIG_KEY = 'sim_supabase_runtime_config_v1';

// Konfigurasi publik terpusat default proyek SELARAS agar seluruh akun (Admin & Pegawai)
// di perangkat mana pun otomatis terhubung ke 1 database bersama tanpa pengaturan per akun.
export const DEFAULT_SHARED_SUPABASE_URL =
  'https://jyuamrramrimhbqcqpct.supabase.co';
export const DEFAULT_SHARED_SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_6sU9-z0f7MtmG5xEZDsJUg_dXhyWZ-x';

export interface SupabaseConnectionConfig {
  url: string;
  anonKey: string;
  enabled: boolean;
  source: 'env' | 'server' | 'runtime' | 'default' | 'none';
}

export interface SupabaseRuntimeStoredConfig {
  url: string;
  anonKey: string;
  enabled: boolean;
}

export type SupabaseSyncState =
  | 'idle'
  | 'syncing'
  | 'synced'
  | 'empty_cloud'
  | 'schema_missing'
  | 'error';

export interface SupabaseSyncStatus {
  mode: 'local' | 'supabase';
  state: SupabaseSyncState;
  lastSyncedAt?: string;
  message?: string;
}

export interface SupabaseTableCounts {
  stateSlices: number;
  pegawai: number;
  renaksi: number;
  realisasiKinerja: number;
  realisasiAnggaran: number;
  uraianTugas: number;
  lkjNarratives: number;
}

export interface SupabaseDiagnosticsResult {
  ok: boolean;
  schemaReady: boolean;
  hasCloudData: boolean;
  latencyMs: number;
  counts: SupabaseTableCounts;
  errorMessage?: string;
}

export type FetchLike = (
  input: string,
  init?: RequestInit
) => Promise<Response>;

const EMPTY_COUNTS: SupabaseTableCounts = {
  stateSlices: 0,
  pegawai: 0,
  renaksi: 0,
  realisasiKinerja: 0,
  realisasiAnggaran: 0,
  uraianTugas: 0,
  lkjNarratives: 0,
};

let currentSyncStatus: SupabaseSyncStatus = {
  mode: 'supabase',
  state: 'idle',
};

let cachedServerConfig: SupabaseRuntimeStoredConfig | null = null;
let serverConfigHydrated = false;

export async function hydrateSharedSupabaseConfig(): Promise<void> {
  if (typeof window === 'undefined' || serverConfigHydrated) return;
  serverConfigHydrated = true;
  try {
    const res = await fetch('/api/sim-supabase-config', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return;
    const data = (await res.json()) as {
      exists?: boolean;
      url?: string;
      anonKey?: string;
      enabled?: boolean;
    };
    if (data && data.exists && data.url && data.anonKey) {
      cachedServerConfig = {
        url: normalizeSupabaseUrl(data.url),
        anonKey: data.anonKey.trim(),
        enabled: data.enabled !== false,
      };
    }
  } catch {
    // Endpoint server lokal tidak tersedia pada static hosting; gunakan .env / default terpusat.
  }
}

const statusListeners = new Set<(status: SupabaseSyncStatus) => void>();

export function getSupabaseSyncStatus(): SupabaseSyncStatus {
  return currentSyncStatus;
}

export function subscribeSupabaseSyncStatus(
  listener: (status: SupabaseSyncStatus) => void
): () => void {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

function emitSyncStatus(next: SupabaseSyncStatus): void {
  currentSyncStatus = next;
  statusListeners.forEach((fn) => fn(next));
}

export function normalizeSupabaseUrl(raw: string): string {
  return (raw || '').trim().replace(/\/+$/, '');
}

function getEnvVars(): { url: string; anonKey: string } {
  const metaEnv = (
    import.meta as unknown as { env?: Record<string, string | undefined> }
  ).env;
  const url = normalizeSupabaseUrl(metaEnv?.VITE_SUPABASE_URL || '');
  const anonKey = (metaEnv?.VITE_SUPABASE_ANON_KEY || '').trim();
  return { url, anonKey };
}

export function loadRuntimeSupabaseConfig(): SupabaseRuntimeStoredConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SUPABASE_RUNTIME_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SupabaseRuntimeStoredConfig>;
    if (typeof parsed !== 'object' || !parsed) return null;
    return {
      url: normalizeSupabaseUrl(parsed.url || ''),
      anonKey: (parsed.anonKey || '').trim(),
      enabled: parsed.enabled !== false,
    };
  } catch {
    return null;
  }
}

export function saveRuntimeSupabaseConfig(
  cfg: SupabaseRuntimeStoredConfig | null
): void {
  if (typeof window === 'undefined') return;
  if (!cfg || (!cfg.url && !cfg.anonKey)) {
    cachedServerConfig = null;
    localStorage.removeItem(SUPABASE_RUNTIME_CONFIG_KEY);
    void fetch('/api/sim-supabase-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reset: true }),
    }).catch(() => {});
  } else {
    const normalized: SupabaseRuntimeStoredConfig = {
      url: normalizeSupabaseUrl(cfg.url),
      anonKey: cfg.anonKey.trim(),
      enabled: cfg.enabled,
    };
    cachedServerConfig = normalized;
    localStorage.setItem(
      SUPABASE_RUNTIME_CONFIG_KEY,
      JSON.stringify(normalized)
    );
    // Simpan terpusat ke server agar seluruh akun di peramban/perangkat lain memakai database yang sama
    void fetch('/api/sim-supabase-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(normalized),
    }).catch(() => {});
  }
  const resolved = resolveSupabaseConfig();
  emitSyncStatus({
    mode: resolved.enabled ? 'supabase' : 'local',
    state: 'idle',
  });
}

export function resolveSupabaseConfig(
  override?: Partial<SupabaseConnectionConfig>
): SupabaseConnectionConfig {
  if (override?.url && override?.anonKey) {
    return {
      url: normalizeSupabaseUrl(override.url),
      anonKey: override.anonKey.trim(),
      enabled: override.enabled !== false,
      source: override.source || 'runtime',
    };
  }

  if (cachedServerConfig && cachedServerConfig.url && cachedServerConfig.anonKey) {
    return {
      url: cachedServerConfig.url,
      anonKey: cachedServerConfig.anonKey,
      enabled: cachedServerConfig.enabled,
      source: 'server',
    };
  }

  const runtime = loadRuntimeSupabaseConfig();
  if (runtime && runtime.url && runtime.anonKey) {
    return {
      url: runtime.url,
      anonKey: runtime.anonKey,
      enabled: runtime.enabled,
      source: 'runtime',
    };
  }

  const env = getEnvVars();
  if (env.url && env.anonKey) {
    return {
      url: env.url,
      anonKey: env.anonKey,
      enabled: true,
      source: 'env',
    };
  }

  if (DEFAULT_SHARED_SUPABASE_URL && DEFAULT_SHARED_SUPABASE_PUBLISHABLE_KEY) {
    return {
      url: DEFAULT_SHARED_SUPABASE_URL,
      anonKey: DEFAULT_SHARED_SUPABASE_PUBLISHABLE_KEY,
      enabled: true,
      source: 'default',
    };
  }

  return {
    url: '',
    anonKey: '',
    enabled: false,
    source: 'none',
  };
}

/**
 * Kunci baru Supabase (`sb_publishable_...`) bukan JWT sehingga header Authorization tidak boleh dikirim
 * agar PostgREST tidak menolak token sebagai JWT malformasi.
 */
export function buildSupabaseHeaders(
  anonKey: string,
  extra?: Record<string, string>
): Record<string, string> {
  const cleanKey = anonKey.trim();
  const isJwt = cleanKey.split('.').length === 3;
  const headers: Record<string, string> = {
    apikey: cleanKey,
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(extra || {}),
  };
  if (isJwt) {
    headers.Authorization = `Bearer ${cleanKey}`;
  }
  return headers;
}

function isMissingRelationError(status: number, bodyText: string): boolean {
  if (status !== 404 && status !== 400) return false;
  return (
    bodyText.includes('42P01') ||
    bodyText.includes('PGRST205') ||
    bodyText.toLowerCase().includes('does not exist') ||
    bodyText.toLowerCase().includes('schema cache')
  );
}

interface SyncTrackerMaps {
  hydratedFromCloud: boolean;
  slices: Map<string, string>;
  pegawai: Map<string, string>;
  renaksi: Map<string, string>;
  realisasiKinerja: Map<string, string>;
  realisasiAnggaran: Map<string, string>;
  uraianTugas: Map<string, string>;
  lkj: Map<string, string>;
}

const syncTracker: SyncTrackerMaps = {
  hydratedFromCloud: false,
  slices: new Map(),
  pegawai: new Map(),
  renaksi: new Map(),
  realisasiKinerja: new Map(),
  realisasiAnggaran: new Map(),
  uraianTugas: new Map(),
  lkj: new Map(),
};

export function resetSupabaseSyncTracker(): void {
  syncTracker.hydratedFromCloud = false;
  syncTracker.slices.clear();
  syncTracker.pegawai.clear();
  syncTracker.renaksi.clear();
  syncTracker.realisasiKinerja.clear();
  syncTracker.realisasiAnggaran.clear();
  syncTracker.uraianTugas.clear();
  syncTracker.lkj.clear();
}

function computeTableDiff<T>(
  tracked: Map<string, string>,
  nextMap: Map<string, T>,
  allowDelete: boolean
): {
  upserts: T[];
  deletes: string[];
  commit: () => void;
} {
  const upserts: T[] = [];
  const deletes: string[] = [];
  const nextSerialized = new Map<string, string>();

  nextMap.forEach((row, key) => {
    const serialized = JSON.stringify(row);
    nextSerialized.set(key, serialized);
    if (tracked.get(key) !== serialized) {
      upserts.push(row);
    }
  });

  if (allowDelete) {
    tracked.forEach((_val, key) => {
      if (!nextSerialized.has(key)) {
        deletes.push(key);
      }
    });
  }

  return {
    upserts,
    deletes,
    commit: () => {
      if (allowDelete) {
        tracked.clear();
        nextSerialized.forEach((s, k) => tracked.set(k, s));
      } else {
        nextSerialized.forEach((s, k) => tracked.set(k, s));
      }
    },
  };
}

async function pgSelectAll<T>(
  cfg: SupabaseConnectionConfig,
  table: string,
  selectCols = '*',
  fetchImpl: FetchLike = fetch
): Promise<T[]> {
  const pageSize = 1000;
  let offset = 0;
  const allRows: T[] = [];

  while (true) {
    const endpoint = `${cfg.url}/rest/v1/${table}?select=${encodeURIComponent(
      selectCols
    )}&limit=${pageSize}&offset=${offset}`;
    const res = await fetchImpl(endpoint, {
      method: 'GET',
      headers: buildSupabaseHeaders(cfg.anonKey),
    });

    if (!res.ok) {
      const errBody = await res.text();
      if (isMissingRelationError(res.status, errBody)) {
        throw new Error(`SCHEMA_MISSING:${table}`);
      }
      throw new Error(`Gagal membaca ${table} (HTTP ${res.status}): ${errBody}`);
    }

    const batch = (await res.json()) as T[];
    allRows.push(...batch);
    if (batch.length < pageSize) break;
    offset += pageSize;
  }

  return allRows;
}

async function pgUpsertBatch<T>(
  cfg: SupabaseConnectionConfig,
  table: string,
  conflictColumn: string,
  rows: T[],
  fetchImpl: FetchLike = fetch,
  batchSize = 150
): Promise<void> {
  if (rows.length === 0) return;

  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const endpoint = `${cfg.url}/rest/v1/${table}?on_conflict=${encodeURIComponent(
      conflictColumn
    )}`;
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: buildSupabaseHeaders(cfg.anonKey, {
        Prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      body: JSON.stringify(chunk),
    });

    if (!res.ok) {
      const errBody = await res.text();
      if (isMissingRelationError(res.status, errBody)) {
        throw new Error(`SCHEMA_MISSING:${table}`);
      }
      throw new Error(`Gagal menyimpan ke ${table} (HTTP ${res.status}): ${errBody}`);
    }
  }
}

async function pgDeleteKeys(
  cfg: SupabaseConnectionConfig,
  table: string,
  keyColumn: string,
  keys: string[],
  fetchImpl: FetchLike = fetch,
  batchSize = 80
): Promise<void> {
  if (keys.length === 0) return;

  for (let i = 0; i < keys.length; i += batchSize) {
    const chunk = keys.slice(i, i + batchSize);
    const filterList = chunk
      .map((k) => `"${k.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`)
      .join(',');
    const endpoint = `${cfg.url}/rest/v1/${table}?${encodeURIComponent(
      keyColumn
    )}=in.(${encodeURIComponent(filterList)})`;
    const res = await fetchImpl(endpoint, {
      method: 'DELETE',
      headers: buildSupabaseHeaders(cfg.anonKey, {
        Prefer: 'return=minimal',
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Gagal menghapus baris di ${table} (HTTP ${res.status}): ${errBody}`);
    }
  }
}

async function pgCountTable(
  cfg: SupabaseConnectionConfig,
  table: string,
  pkCol: string,
  fetchImpl: FetchLike = fetch
): Promise<number> {
  const endpoint = `${cfg.url}/rest/v1/${table}?select=${encodeURIComponent(
    pkCol
  )}&limit=1`;
  const res = await fetchImpl(endpoint, {
    method: 'GET',
    headers: buildSupabaseHeaders(cfg.anonKey, {
      Prefer: 'count=exact',
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    if (isMissingRelationError(res.status, errBody)) {
      throw new Error(`SCHEMA_MISSING:${table}`);
    }
    throw new Error(`HTTP ${res.status}: ${errBody}`);
  }

  const contentRange = res.headers.get('content-range') || '';
  const slashIdx = contentRange.lastIndexOf('/');
  if (slashIdx >= 0) {
    const total = Number(contentRange.slice(slashIdx + 1));
    if (!Number.isNaN(total)) return total;
  }
  const rows = (await res.json()) as unknown[];
  return rows.length;
}

interface DbSliceRow {
  slice_key: string;
  payload: unknown;
  version: number;
  updated_at?: string;
}

interface DbPegawaiRow {
  id: string;
  nip: string;
  nama: string;
  jabatan: string;
  bidang_id: string;
  bidang_nama: string;
  peran: string;
  status_kepegawaian: string;
  pangkat_golongan: string | null;
  tingkat_jabatan_pk: string | null;
  atasan_nip: string | null;
  status: string;
  password_hash: string | null;
  payload: MasterPegawai;
}

interface DbRenaksiRow {
  record_key: string;
  tahapan: 'penetapan' | 'perubahan';
  year: number;
  level: string;
  ref_id: string;
  payload: RenaksiRecord;
}

interface DbRealisasiKinerjaRow {
  record_key: string;
  tahapan: 'penetapan' | 'perubahan';
  year: number;
  level: string;
  ref_id: string;
  payload: RealisasiKinerjaRecord;
}

interface DbRealisasiAnggaranRow {
  bulan_key: string;
  year: number;
  month: number;
  file_name: string;
  item_count: number;
  total_netto: number;
  payload: RealisasiAnggaranBulanRecord;
}

interface DbUraianTugasRow {
  id: string;
  year: number;
  jenis: string;
  bidang_id: string;
  pengampu_nips: string[];
  uraian_tugas: string;
  indikator: string;
  is_active: boolean;
  payload: UraianTugasRecord;
}

interface DbLkjRow {
  record_key: string;
  year: number;
  periode: string;
  pegawai_nip: string;
  payload: LkjNarrativeRecord;
}

function mapPegawaiToRow(p: MasterPegawai): DbPegawaiRow {
  return {
    id: p.id,
    nip: p.nip,
    nama: p.nama,
    jabatan: p.jabatan || '',
    bidang_id: p.bidangId || '',
    bidang_nama: p.bidangNama || '',
    peran: p.peran || 'Pengampu Subkegiatan',
    status_kepegawaian: p.statusKepegawaian || 'PNS',
    pangkat_golongan: p.pangkatGolongan || null,
    tingkat_jabatan_pk: p.tingkatJabatanPk || null,
    atasan_nip: p.atasanNip || null,
    status: p.status || 'Aktif',
    password_hash: p.passwordLogin || null,
    payload: p,
  };
}

function mapRenaksiToRows(state: RenaksiDatabaseState): Map<string, DbRenaksiRow> {
  const map = new Map<string, DbRenaksiRow>();
  (['penetapan', 'perubahan'] as const).forEach((tahapan) => {
    const bucket = state[tahapan] || {};
    Object.keys(bucket).forEach((key) => {
      const rec = bucket[key];
      const recordKey = `${tahapan}__${key}`;
      map.set(recordKey, {
        record_key: recordKey,
        tahapan,
        year: rec.year,
        level: rec.level,
        ref_id: rec.refId,
        payload: rec,
      });
    });
  });
  return map;
}

function mapRealisasiKinerjaToRows(
  state: RealisasiDatabaseState
): Map<string, DbRealisasiKinerjaRow> {
  const map = new Map<string, DbRealisasiKinerjaRow>();
  const pairs: Array<['penetapan' | 'perubahan', Record<string, RealisasiKinerjaRecord>]> = [
    ['penetapan', state.kinerjaPenetapan || {}],
    ['perubahan', state.kinerjaPerubahan || {}],
  ];
  pairs.forEach(([tahapan, bucket]) => {
    Object.keys(bucket).forEach((key) => {
      const rec = bucket[key];
      const recordKey = `${tahapan}__${key}`;
      map.set(recordKey, {
        record_key: recordKey,
        tahapan,
        year: rec.year,
        level: rec.level,
        ref_id: rec.refId,
        payload: rec,
      });
    });
  });
  return map;
}

function mapRealisasiAnggaranToRows(
  state: RealisasiDatabaseState
): Map<string, DbRealisasiAnggaranRow> {
  const map = new Map<string, DbRealisasiAnggaranRow>();
  const bulanan = state.anggaranBulanan || {};
  Object.keys(bulanan).forEach((bulanKey) => {
    const rec = bulanan[bulanKey];
    const items = rec.items || [];
    const totalNetto = items.reduce((sum, it) => sum + (Number(it.nilaiNetto) || 0), 0);
    map.set(bulanKey, {
      bulan_key: bulanKey,
      year: rec.year,
      month: rec.month,
      file_name: rec.fileName || '',
      item_count: items.length,
      total_netto: Math.round(totalNetto * 100) / 100,
      payload: rec,
    });
  });
  return map;
}

function mapUraianTugasToRows(
  state: UraianTugasDatabaseState
): Map<string, DbUraianTugasRow> {
  const map = new Map<string, DbUraianTugasRow>();
  (state.items || []).forEach((it) => {
    map.set(it.id, {
      id: it.id,
      year: it.year,
      jenis: it.jenis,
      bidang_id: it.bidangId || '',
      pengampu_nips: it.pengampuNips || [],
      uraian_tugas: it.uraianTugas || '',
      indikator: it.indikator || '',
      is_active: it.isActive !== false,
      payload: it,
    });
  });
  return map;
}

function mapLkjToRows(state: LkjDatabaseState): Map<string, DbLkjRow> {
  const map = new Map<string, DbLkjRow>();
  const records = state.records || {};
  Object.keys(records).forEach((key) => {
    const rec = records[key];
    map.set(key, {
      record_key: key,
      year: rec.year,
      periode: rec.periode,
      pegawai_nip: rec.pegawaiNip,
      payload: rec,
    });
  });
  return map;
}

export async function testSupabaseConnection(
  overrideCfg?: Partial<SupabaseConnectionConfig>,
  fetchImpl: FetchLike = fetch
): Promise<SupabaseDiagnosticsResult> {
  const cfg = resolveSupabaseConfig(overrideCfg);
  if (!cfg.url || !cfg.anonKey) {
    return {
      ok: false,
      schemaReady: false,
      hasCloudData: false,
      latencyMs: 0,
      counts: { ...EMPTY_COUNTS },
      errorMessage: 'URL proyek dan Anon Key Supabase belum diisi.',
    };
  }

  const startedAt = Date.now();
  try {
    const [
      stateSlices,
      pegawai,
      renaksi,
      realisasiKinerja,
      realisasiAnggaran,
      uraianTugas,
      lkjNarratives,
    ] = await Promise.all([
      pgCountTable(cfg, 'sim_state_slices', 'slice_key', fetchImpl),
      pgCountTable(cfg, 'sim_pegawai', 'id', fetchImpl),
      pgCountTable(cfg, 'sim_renaksi_records', 'record_key', fetchImpl),
      pgCountTable(cfg, 'sim_realisasi_kinerja', 'record_key', fetchImpl),
      pgCountTable(cfg, 'sim_realisasi_anggaran_bulanan', 'bulan_key', fetchImpl),
      pgCountTable(cfg, 'sim_uraian_tugas', 'id', fetchImpl),
      pgCountTable(cfg, 'sim_lkj_narratives', 'record_key', fetchImpl),
    ]);

    const counts: SupabaseTableCounts = {
      stateSlices,
      pegawai,
      renaksi,
      realisasiKinerja,
      realisasiAnggaran,
      uraianTugas,
      lkjNarratives,
    };
    const totalRows =
      stateSlices +
      pegawai +
      renaksi +
      realisasiKinerja +
      realisasiAnggaran +
      uraianTugas +
      lkjNarratives;

    return {
      ok: true,
      schemaReady: true,
      hasCloudData: totalRows > 0,
      latencyMs: Date.now() - startedAt,
      counts,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.startsWith('SCHEMA_MISSING:')) {
      return {
        ok: true,
        schemaReady: false,
        hasCloudData: false,
        latencyMs: Date.now() - startedAt,
        counts: { ...EMPTY_COUNTS },
        errorMessage:
          'Koneksi ke server Supabase berhasil, tetapi tabel belum dibuat. Jalankan skrip SQL Schema di Supabase SQL Editor.',
      };
    }
    return {
      ok: false,
      schemaReady: false,
      hasCloudData: false,
      latencyMs: Date.now() - startedAt,
      counts: { ...EMPTY_COUNTS },
      errorMessage: msg,
    };
  }
}

export async function fetchFromSupabaseDatabase(
  overrideCfg?: Partial<SupabaseConnectionConfig>,
  fetchImpl: FetchLike = fetch
): Promise<(SimDiskDatabasePayload & { supabaseEmpty?: boolean }) | null> {
  const cfg = resolveSupabaseConfig(overrideCfg);
  if (!cfg.enabled || !cfg.url || !cfg.anonKey) return null;

  emitSyncStatus({
    mode: 'supabase',
    state: 'syncing',
    message: 'Memuat data dari Supabase...',
  });

  try {
    const [
      sliceRows,
      pegawaiRows,
      renaksiRows,
      realKinerjaRows,
      realAnggaranRows,
      utRows,
      lkjRows,
    ] = await Promise.all([
      pgSelectAll<DbSliceRow>(cfg, 'sim_state_slices', '*', fetchImpl),
      pgSelectAll<DbPegawaiRow>(cfg, 'sim_pegawai', '*', fetchImpl),
      pgSelectAll<DbRenaksiRow>(cfg, 'sim_renaksi_records', '*', fetchImpl),
      pgSelectAll<DbRealisasiKinerjaRow>(cfg, 'sim_realisasi_kinerja', '*', fetchImpl),
      pgSelectAll<DbRealisasiAnggaranRow>(
        cfg,
        'sim_realisasi_anggaran_bulanan',
        '*',
        fetchImpl
      ),
      pgSelectAll<DbUraianTugasRow>(cfg, 'sim_uraian_tugas', '*', fetchImpl),
      pgSelectAll<DbLkjRow>(cfg, 'sim_lkj_narratives', '*', fetchImpl),
    ]);

    const hasAnyData =
      sliceRows.length > 0 ||
      pegawaiRows.length > 0 ||
      renaksiRows.length > 0 ||
      realKinerjaRows.length > 0 ||
      realAnggaranRows.length > 0 ||
      utRows.length > 0 ||
      lkjRows.length > 0;

    if (!hasAnyData) {
      resetSupabaseSyncTracker();
      emitSyncStatus({
        mode: 'supabase',
        state: 'empty_cloud',
        message: 'Database Supabase siap, belum berisi data.',
      });
      return { exists: false, supabaseEmpty: true };
    }

    resetSupabaseSyncTracker();

    const sliceMap = new Map<string, DbSliceRow>();
    sliceRows.forEach((row) => {
      sliceMap.set(row.slice_key, row);
      syncTracker.slices.set(
        row.slice_key,
        JSON.stringify({
          slice_key: row.slice_key,
          payload: row.payload,
          version: row.version,
        })
      );
    });

    const payload: SimDiskDatabasePayload = {
      exists: true,
      updatedAt: new Date().toISOString(),
    };

    // 1. Master State (gabungkan master_meta + baris sim_pegawai)
    const masterMetaSlice = sliceMap.get('master_meta')?.payload as
      | Omit<MasterDataState, 'pegawaiList'>
      | undefined;
    if (masterMetaSlice || pegawaiRows.length > 0) {
      const pegawaiList = pegawaiRows.map((r) => {
        const cleanRow = mapPegawaiToRow(r.payload);
        syncTracker.pegawai.set(r.id, JSON.stringify(cleanRow));
        return r.payload;
      });
      payload.masterState = {
        version: masterMetaSlice?.version ?? 1,
        lastUpdated: masterMetaSlice?.lastUpdated || new Date().toISOString(),
        waliKota: masterMetaSlice?.waliKota,
        bidangList: masterMetaSlice?.bidangList || [],
        satuanList: masterMetaSlice?.satuanList || [],
        pegawaiList,
      };
    }

    // 2. Slice Struktural
    if (sliceMap.has('renstra_state')) {
      payload.renstraState = sliceMap.get('renstra_state')!
        .payload as RenstraDatabaseState;
    }
    if (sliceMap.has('renja_state')) {
      payload.renjaState = sliceMap.get('renja_state')!
        .payload as RenjaDatabaseState;
    }
    if (sliceMap.has('angkas_state')) {
      payload.angkasState = sliceMap.get('angkas_state')!
        .payload as AngkasDatabaseState;
    }
    if (sliceMap.has('periode_settings')) {
      payload.periodeSettings = sliceMap.get('periode_settings')!
        .payload as PeriodeSettingsState;
    }
    if (sliceMap.has('pegawai_monitoring')) {
      payload.pegawaiMonitoring = sliceMap.get('pegawai_monitoring')!
        .payload as PegawaiMonitoringState;
    }

    // 3. Renaksi
    const renaksiMeta = sliceMap.get('renaksi_meta')?.payload as
      | Pick<RenaksiDatabaseState, 'version' | 'lastUpdated'>
      | undefined;
    if (renaksiMeta || renaksiRows.length > 0) {
      const penetapan: Record<string, RenaksiRecord> = {};
      const perubahan: Record<string, RenaksiRecord> = {};
      renaksiRows.forEach((r) => {
        const cleanRow: DbRenaksiRow = {
          record_key: r.record_key,
          tahapan: r.tahapan,
          year: r.year,
          level: r.level,
          ref_id: r.ref_id,
          payload: r.payload,
        };
        syncTracker.renaksi.set(r.record_key, JSON.stringify(cleanRow));
        if (r.tahapan === 'perubahan') {
          perubahan[r.payload.key] = r.payload;
        } else {
          penetapan[r.payload.key] = r.payload;
        }
      });
      payload.renaksiState = {
        version: renaksiMeta?.version ?? 1,
        lastUpdated: renaksiMeta?.lastUpdated || new Date().toISOString(),
        penetapan,
        perubahan,
      };
    }

    // 4. Realisasi Kinerja & Anggaran Bulanan
    const realisasiMeta = sliceMap.get('realisasi_meta')?.payload as
      | Pick<RealisasiDatabaseState, 'version' | 'lastUpdated'>
      | undefined;
    if (
      realisasiMeta ||
      realKinerjaRows.length > 0 ||
      realAnggaranRows.length > 0
    ) {
      const kinerjaPenetapan: Record<string, RealisasiKinerjaRecord> = {};
      const kinerjaPerubahan: Record<string, RealisasiKinerjaRecord> = {};
      const anggaranBulanan: Record<string, RealisasiAnggaranBulanRecord> = {};

      realKinerjaRows.forEach((r) => {
        const cleanRow: DbRealisasiKinerjaRow = {
          record_key: r.record_key,
          tahapan: r.tahapan,
          year: r.year,
          level: r.level,
          ref_id: r.ref_id,
          payload: r.payload,
        };
        syncTracker.realisasiKinerja.set(r.record_key, JSON.stringify(cleanRow));
        if (r.tahapan === 'perubahan') {
          kinerjaPerubahan[r.payload.key] = r.payload;
        } else {
          kinerjaPenetapan[r.payload.key] = r.payload;
        }
      });

      realAnggaranRows.forEach((r) => {
        const cleanRow: DbRealisasiAnggaranRow = {
          bulan_key: r.bulan_key,
          year: r.year,
          month: r.month,
          file_name: r.file_name,
          item_count: r.item_count,
          total_netto: Number(r.total_netto) || 0,
          payload: r.payload,
        };
        syncTracker.realisasiAnggaran.set(r.bulan_key, JSON.stringify(cleanRow));
        anggaranBulanan[r.bulan_key] = r.payload;
      });

      payload.realisasiState = {
        version: realisasiMeta?.version ?? 1,
        lastUpdated: realisasiMeta?.lastUpdated || new Date().toISOString(),
        kinerjaPenetapan,
        kinerjaPerubahan,
        anggaranBulanan,
      };
    }

    // 5. Uraian Tugas
    const utMeta = sliceMap.get('uraian_tugas_meta')?.payload as
      | Pick<UraianTugasDatabaseState, 'version' | 'lastUpdated'>
      | undefined;
    if (utMeta || utRows.length > 0) {
      const items = utRows.map((r) => {
        const cleanRow: DbUraianTugasRow = {
          id: r.id,
          year: r.year,
          jenis: r.jenis,
          bidang_id: r.bidang_id,
          pengampu_nips: r.pengampu_nips || [],
          uraian_tugas: r.uraian_tugas,
          indikator: r.indikator,
          is_active: r.is_active !== false,
          payload: r.payload,
        };
        syncTracker.uraianTugas.set(r.id, JSON.stringify(cleanRow));
        return r.payload;
      });
      payload.uraianTugasState = {
        version: utMeta?.version ?? 1,
        lastUpdated: utMeta?.lastUpdated || new Date().toISOString(),
        items,
      };
    }

    // 6. Narasi LKj
    const lkjMeta = sliceMap.get('lkj_meta')?.payload as
      | Pick<LkjDatabaseState, 'version' | 'lastUpdated'>
      | undefined;
    if (lkjMeta || lkjRows.length > 0) {
      const records: Record<string, LkjNarrativeRecord> = {};
      lkjRows.forEach((r) => {
        const cleanRow: DbLkjRow = {
          record_key: r.record_key,
          year: r.year,
          periode: r.periode,
          pegawai_nip: r.pegawai_nip,
          payload: r.payload,
        };
        syncTracker.lkj.set(r.record_key, JSON.stringify(cleanRow));
        records[r.record_key] = r.payload;
      });
      payload.lkjState = {
        version: lkjMeta?.version ?? 1,
        lastUpdated: lkjMeta?.lastUpdated || new Date().toISOString(),
        records,
      };
    }

    syncTracker.hydratedFromCloud = true;
    emitSyncStatus({
      mode: 'supabase',
      state: 'synced',
      lastSyncedAt: new Date().toISOString(),
      message: 'Tersinkronisasi dengan Supabase.',
    });

    return payload;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isSchemaMissing = msg.startsWith('SCHEMA_MISSING:');
    emitSyncStatus({
      mode: 'supabase',
      state: isSchemaMissing ? 'schema_missing' : 'error',
      message: isSchemaMissing
        ? 'Tabel Supabase belum dibuat. Jalankan skema SQL di pengaturan database.'
        : `Gagal memuat dari Supabase: ${msg}`,
    });
    return null;
  }
}

export async function saveToSupabaseDatabase(
  partialPayload: Partial<SimDiskDatabasePayload>,
  opts?: {
    forceFullPush?: boolean;
    overrideCfg?: Partial<SupabaseConnectionConfig>;
    fetchImpl?: FetchLike;
  }
): Promise<boolean> {
  const cfg = resolveSupabaseConfig(opts?.overrideCfg);
  if (!cfg.enabled || !cfg.url || !cfg.anonKey) return false;

  const fetchImpl = opts?.fetchImpl || fetch;
  const forceFull = Boolean(opts?.forceFullPush);

  // Proteksi kritis: jangan pernah menimpa data cloud sebelum hidrasi awal selesai
  // kecuali pengguna memicu migrasi penuh secara eksplisit (forceFullPush).
  if (!forceFull && !syncTracker.hydratedFromCloud) {
    console.warn(
      'Menunda simpan ke Supabase karena data cloud belum selesai dimuat (mencegah overwrite).'
    );
    return false;
  }

  const allowDelete = forceFull || syncTracker.hydratedFromCloud;

  if (forceFull) {
    resetSupabaseSyncTracker();
  }

  emitSyncStatus({
    mode: 'supabase',
    state: 'syncing',
    message: forceFull
      ? 'Mengunggah seluruh data ke Supabase...'
      : 'Menyimpan perubahan ke Supabase...',
  });

  try {
    const sliceBatchMap = new Map<string, DbSliceRow>();
    const putSlice = (key: string, payload: unknown, version = 1) => {
      sliceBatchMap.set(key, { slice_key: key, payload, version });
    };

    if (partialPayload.masterState) {
      const { pegawaiList, ...meta } = partialPayload.masterState;
      putSlice('master_meta', meta, meta.version || 1);

      const nextPegMap = new Map<string, DbPegawaiRow>();
      (pegawaiList || []).forEach((p) => {
        nextPegMap.set(p.id, mapPegawaiToRow(p));
      });
      const diff = computeTableDiff(syncTracker.pegawai, nextPegMap, allowDelete);
      await pgUpsertBatch(cfg, 'sim_pegawai', 'id', diff.upserts, fetchImpl);
      await pgDeleteKeys(cfg, 'sim_pegawai', 'id', diff.deletes, fetchImpl);
      diff.commit();
    }

    if (partialPayload.renstraState) {
      putSlice(
        'renstra_state',
        partialPayload.renstraState,
        partialPayload.renstraState.version || 5
      );
    }

    if (partialPayload.renjaState) {
      putSlice(
        'renja_state',
        partialPayload.renjaState,
        partialPayload.renjaState.version || 4
      );
    }

    if (partialPayload.angkasState) {
      putSlice(
        'angkas_state',
        partialPayload.angkasState,
        partialPayload.angkasState.version || 1
      );
    }

    if (partialPayload.periodeSettings) {
      putSlice('periode_settings', partialPayload.periodeSettings, 1);
    }
    if (partialPayload.pegawaiMonitoring) {
      putSlice('pegawai_monitoring', partialPayload.pegawaiMonitoring, 1);
    }

    if (partialPayload.renaksiState) {
      putSlice(
        'renaksi_meta',
        {
          version: partialPayload.renaksiState.version || 1,
          lastUpdated: partialPayload.renaksiState.lastUpdated,
        },
        partialPayload.renaksiState.version || 1
      );
      const nextRenaksi = mapRenaksiToRows(partialPayload.renaksiState);
      const diff = computeTableDiff(syncTracker.renaksi, nextRenaksi, allowDelete);
      await pgUpsertBatch(
        cfg,
        'sim_renaksi_records',
        'record_key',
        diff.upserts,
        fetchImpl
      );
      await pgDeleteKeys(
        cfg,
        'sim_renaksi_records',
        'record_key',
        diff.deletes,
        fetchImpl
      );
      diff.commit();
    }

    if (partialPayload.realisasiState) {
      putSlice(
        'realisasi_meta',
        {
          version: partialPayload.realisasiState.version || 1,
          lastUpdated: partialPayload.realisasiState.lastUpdated,
        },
        partialPayload.realisasiState.version || 1
      );

      const nextKinerja = mapRealisasiKinerjaToRows(partialPayload.realisasiState);
      const diffKinerja = computeTableDiff(
        syncTracker.realisasiKinerja,
        nextKinerja,
        allowDelete
      );
      await pgUpsertBatch(
        cfg,
        'sim_realisasi_kinerja',
        'record_key',
        diffKinerja.upserts,
        fetchImpl
      );
      await pgDeleteKeys(
        cfg,
        'sim_realisasi_kinerja',
        'record_key',
        diffKinerja.deletes,
        fetchImpl
      );
      diffKinerja.commit();

      const nextAnggaran = mapRealisasiAnggaranToRows(
        partialPayload.realisasiState
      );
      const diffAnggaran = computeTableDiff(
        syncTracker.realisasiAnggaran,
        nextAnggaran,
        allowDelete
      );
      await pgUpsertBatch(
        cfg,
        'sim_realisasi_anggaran_bulanan',
        'bulan_key',
        diffAnggaran.upserts,
        fetchImpl,
        15
      );
      await pgDeleteKeys(
        cfg,
        'sim_realisasi_anggaran_bulanan',
        'bulan_key',
        diffAnggaran.deletes,
        fetchImpl
      );
      diffAnggaran.commit();
    }

    if (partialPayload.uraianTugasState) {
      putSlice(
        'uraian_tugas_meta',
        {
          version: partialPayload.uraianTugasState.version || 1,
          lastUpdated: partialPayload.uraianTugasState.lastUpdated,
        },
        partialPayload.uraianTugasState.version || 1
      );
      const nextUt = mapUraianTugasToRows(partialPayload.uraianTugasState);
      const diff = computeTableDiff(syncTracker.uraianTugas, nextUt, allowDelete);
      await pgUpsertBatch(cfg, 'sim_uraian_tugas', 'id', diff.upserts, fetchImpl);
      await pgDeleteKeys(cfg, 'sim_uraian_tugas', 'id', diff.deletes, fetchImpl);
      diff.commit();
    }

    if (partialPayload.lkjState) {
      putSlice(
        'lkj_meta',
        {
          version: partialPayload.lkjState.version || 1,
          lastUpdated: partialPayload.lkjState.lastUpdated,
        },
        partialPayload.lkjState.version || 1
      );
      const nextLkj = mapLkjToRows(partialPayload.lkjState);
      const diff = computeTableDiff(syncTracker.lkj, nextLkj, allowDelete);
      await pgUpsertBatch(
        cfg,
        'sim_lkj_narratives',
        'record_key',
        diff.upserts,
        fetchImpl
      );
      await pgDeleteKeys(
        cfg,
        'sim_lkj_narratives',
        'record_key',
        diff.deletes,
        fetchImpl
      );
      diff.commit();
    }

    if (sliceBatchMap.size > 0) {
      const diffSlices = computeTableDiff(
        syncTracker.slices,
        sliceBatchMap,
        false
      );
      await pgUpsertBatch(
        cfg,
        'sim_state_slices',
        'slice_key',
        diffSlices.upserts,
        fetchImpl
      );
      diffSlices.commit();
    }

    if (forceFull) {
      syncTracker.hydratedFromCloud = true;
    }

    emitSyncStatus({
      mode: 'supabase',
      state: 'synced',
      lastSyncedAt: new Date().toISOString(),
      message: 'Tersimpan di Supabase.',
    });
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isSchemaMissing = msg.startsWith('SCHEMA_MISSING:');
    emitSyncStatus({
      mode: 'supabase',
      state: isSchemaMissing ? 'schema_missing' : 'error',
      message: isSchemaMissing
        ? 'Tabel Supabase belum dibuat. Jalankan skrip SQL Schema di Supabase SQL Editor.'
        : `Gagal menyimpan ke Supabase: ${msg}`,
    });
    return false;
  }
}

export const SUPABASE_SCHEMA_SQL = `-- Skema Database Supabase untuk Sistem Informasi Manajemen Renstra & Renja SKPD
-- Jalankan seluruh skrip ini di Supabase Dashboard -> SQL Editor -> New Query -> Run

CREATE OR REPLACE FUNCTION public.sim_touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.sim_state_slices (
  slice_key TEXT PRIMARY KEY,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_sim_state_slices_updated_at ON public.sim_state_slices;
CREATE TRIGGER trg_sim_state_slices_updated_at
BEFORE UPDATE ON public.sim_state_slices
FOR EACH ROW EXECUTE FUNCTION public.sim_touch_updated_at();

CREATE TABLE IF NOT EXISTS public.sim_pegawai (
  id TEXT PRIMARY KEY,
  nip TEXT NOT NULL UNIQUE,
  nama TEXT NOT NULL,
  jabatan TEXT NOT NULL DEFAULT '',
  bidang_id TEXT NOT NULL DEFAULT '',
  bidang_nama TEXT NOT NULL DEFAULT '',
  peran TEXT NOT NULL DEFAULT '',
  status_kepegawaian TEXT NOT NULL DEFAULT 'PNS',
  pangkat_golongan TEXT,
  tingkat_jabatan_pk TEXT,
  atasan_nip TEXT,
  status TEXT NOT NULL DEFAULT 'Aktif',
  password_hash TEXT,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sim_pegawai_bidang ON public.sim_pegawai (bidang_id);
CREATE INDEX IF NOT EXISTS idx_sim_pegawai_nip ON public.sim_pegawai (nip);

DROP TRIGGER IF EXISTS trg_sim_pegawai_updated_at ON public.sim_pegawai;
CREATE TRIGGER trg_sim_pegawai_updated_at
BEFORE UPDATE ON public.sim_pegawai
FOR EACH ROW EXECUTE FUNCTION public.sim_touch_updated_at();

CREATE TABLE IF NOT EXISTS public.sim_renaksi_records (
  record_key TEXT PRIMARY KEY,
  tahapan TEXT NOT NULL CHECK (tahapan IN ('penetapan', 'perubahan')),
  year INTEGER NOT NULL,
  level TEXT NOT NULL,
  ref_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sim_renaksi_year_tahapan ON public.sim_renaksi_records (year, tahapan);

DROP TRIGGER IF EXISTS trg_sim_renaksi_updated_at ON public.sim_renaksi_records;
CREATE TRIGGER trg_sim_renaksi_updated_at
BEFORE UPDATE ON public.sim_renaksi_records
FOR EACH ROW EXECUTE FUNCTION public.sim_touch_updated_at();

CREATE TABLE IF NOT EXISTS public.sim_realisasi_kinerja (
  record_key TEXT PRIMARY KEY,
  tahapan TEXT NOT NULL CHECK (tahapan IN ('penetapan', 'perubahan')),
  year INTEGER NOT NULL,
  level TEXT NOT NULL,
  ref_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sim_realisasi_kinerja_year_tahapan ON public.sim_realisasi_kinerja (year, tahapan);

DROP TRIGGER IF EXISTS trg_sim_realisasi_kinerja_updated_at ON public.sim_realisasi_kinerja;
CREATE TRIGGER trg_sim_realisasi_kinerja_updated_at
BEFORE UPDATE ON public.sim_realisasi_kinerja
FOR EACH ROW EXECUTE FUNCTION public.sim_touch_updated_at();

CREATE TABLE IF NOT EXISTS public.sim_realisasi_anggaran_bulanan (
  bulan_key TEXT PRIMARY KEY,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  file_name TEXT NOT NULL DEFAULT '',
  item_count INTEGER NOT NULL DEFAULT 0,
  total_netto NUMERIC(18, 2) NOT NULL DEFAULT 0,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sim_realisasi_anggaran_year ON public.sim_realisasi_anggaran_bulanan (year, month);

DROP TRIGGER IF EXISTS trg_sim_realisasi_anggaran_updated_at ON public.sim_realisasi_anggaran_bulanan;
CREATE TRIGGER trg_sim_realisasi_anggaran_updated_at
BEFORE UPDATE ON public.sim_realisasi_anggaran_bulanan
FOR EACH ROW EXECUTE FUNCTION public.sim_touch_updated_at();

CREATE TABLE IF NOT EXISTS public.sim_uraian_tugas (
  id TEXT PRIMARY KEY,
  year INTEGER NOT NULL,
  jenis TEXT NOT NULL,
  bidang_id TEXT NOT NULL DEFAULT '',
  pengampu_nips TEXT[] NOT NULL DEFAULT '{}',
  uraian_tugas TEXT NOT NULL DEFAULT '',
  indikator TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sim_uraian_tugas_year ON public.sim_uraian_tugas (year);
CREATE INDEX IF NOT EXISTS idx_sim_uraian_tugas_pengampu ON public.sim_uraian_tugas USING GIN (pengampu_nips);

DROP TRIGGER IF EXISTS trg_sim_uraian_tugas_updated_at ON public.sim_uraian_tugas;
CREATE TRIGGER trg_sim_uraian_tugas_updated_at
BEFORE UPDATE ON public.sim_uraian_tugas
FOR EACH ROW EXECUTE FUNCTION public.sim_touch_updated_at();

CREATE TABLE IF NOT EXISTS public.sim_lkj_narratives (
  record_key TEXT PRIMARY KEY,
  year INTEGER NOT NULL,
  periode TEXT NOT NULL,
  pegawai_nip TEXT NOT NULL,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sim_lkj_year_nip ON public.sim_lkj_narratives (year, pegawai_nip);

DROP TRIGGER IF EXISTS trg_sim_lkj_updated_at ON public.sim_lkj_narratives;
CREATE TRIGGER trg_sim_lkj_updated_at
BEFORE UPDATE ON public.sim_lkj_narratives
FOR EACH ROW EXECUTE FUNCTION public.sim_touch_updated_at();

ALTER TABLE public.sim_state_slices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sim_pegawai ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sim_renaksi_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sim_realisasi_kinerja ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sim_realisasi_anggaran_bulanan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sim_uraian_tugas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sim_lkj_narratives ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'sim_state_slices',
    'sim_pegawai',
    'sim_renaksi_records',
    'sim_realisasi_kinerja',
    'sim_realisasi_anggaran_bulanan',
    'sim_uraian_tugas',
    'sim_lkj_narratives'
  ]
  LOOP
    EXECUTE format('REVOKE TRUNCATE, TRIGGER, REFERENCES ON TABLE public.%I FROM anon, authenticated;', tbl);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO anon, authenticated;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS sim_anon_full_access ON public.%I;', tbl);
    EXECUTE format(
      'CREATE POLICY sim_anon_full_access ON public.%I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);',
      tbl
    );
  END LOOP;
END;
$$;

NOTIFY pgrst, 'reload schema';
`;
