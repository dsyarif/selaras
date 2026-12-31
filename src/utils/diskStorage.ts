/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MasterDataState } from '../types/master';
import {
  AngkasDatabaseState,
  LkjDatabaseState,
  PegawaiMonitoringState,
  PeriodeSettingsState,
  RealisasiDatabaseState,
  RenaksiDatabaseState,
  RenjaDatabaseState,
  RenstraDatabaseState,
  UraianTugasDatabaseState,
} from '../types/renstra';
import {
  fetchFromSupabaseDatabase,
  getSupabaseSyncStatus,
  hydrateSharedSupabaseConfig,
  resolveSupabaseConfig,
  saveToSupabaseDatabase,
} from './supabaseDb';

export interface SimDiskDatabasePayload {
  exists?: boolean;
  source?: 'supabase' | 'disk';
  supabaseEmpty?: boolean;
  localDiskExists?: boolean;
  updatedAt?: string;
  masterState?: MasterDataState;
  renstraState?: RenstraDatabaseState;
  renjaState?: RenjaDatabaseState;
  renaksiState?: RenaksiDatabaseState;
  angkasState?: AngkasDatabaseState;
  realisasiState?: RealisasiDatabaseState;
  uraianTugasState?: UraianTugasDatabaseState;
  lkjState?: LkjDatabaseState;
  pegawaiMonitoring?: PegawaiMonitoringState;
  periodeSettings?: PeriodeSettingsState;
}

export async function fetchFromLocalDiskOnly(): Promise<SimDiskDatabasePayload | null> {
  if (typeof window === 'undefined') return null;
  try {
    const res = await fetch('/api/sim-db', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    const data = (await res.json()) as SimDiskDatabasePayload;
    return {
      ...data,
      source: 'disk',
      localDiskExists: Boolean(data.exists),
    };
  } catch {
    return null;
  }
}

async function saveToLocalDiskOnly(
  partialPayload: Partial<SimDiskDatabasePayload>
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const res = await fetch('/api/sim-db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(partialPayload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Mengambil seluruh data tersimpan dari Supabase (jika aktif) dengan fallback
 * ke file lokal `data/sim_database.json` melalui middleware `/api/sim-db`.
 */
export async function fetchFromDiskDatabase(): Promise<SimDiskDatabasePayload | null> {
  if (typeof window === 'undefined') return null;

  await hydrateSharedSupabaseConfig();
  const supaCfg = resolveSupabaseConfig();
  if (supaCfg.enabled && supaCfg.url && supaCfg.anonKey) {
    const cloudData = await fetchFromSupabaseDatabase(supaCfg);
    if (cloudData && cloudData.exists) {
      return {
        ...cloudData,
        source: 'supabase',
      };
    }

    const localData = await fetchFromLocalDiskOnly();
    if (cloudData?.supabaseEmpty) {
      if (localData && localData.exists) {
        return {
          ...localData,
          source: 'disk',
          supabaseEmpty: true,
          localDiskExists: true,
        };
      }
      return {
        exists: false,
        source: 'supabase',
        supabaseEmpty: true,
        localDiskExists: false,
      };
    }

    return localData;
  }

  return fetchFromLocalDiskOnly();
}

/**
 * Menyimpan perubahan sebagian atau seluruh state ke Supabase (granular per baris)
 * dan ke file cadangan lokal `data/sim_database.json` saat mode pengembangan aktif.
 */
export async function saveToDiskDatabase(
  partialPayload: Partial<SimDiskDatabasePayload>
): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  const supaCfg = resolveSupabaseConfig();
  const tasks: Promise<boolean>[] = [saveToLocalDiskOnly(partialPayload)];

  if (supaCfg.enabled && supaCfg.url && supaCfg.anonKey) {
    const status = getSupabaseSyncStatus();
    if (status.state !== 'empty_cloud' && status.state !== 'schema_missing') {
      tasks.push(saveToSupabaseDatabase(partialPayload));
    }
  }

  const results = await Promise.all(tasks);
  return results.some(Boolean);
}
