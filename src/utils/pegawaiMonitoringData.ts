/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  LkjPeriodeType,
  MonitoringQuarter,
  PegawaiMonitoringRecord,
  PegawaiMonitoringState,
  PegawaiMonitoringStatus,
} from '../types/renstra';
import { normalizeNipKey } from './authSession';
import { saveToDiskDatabase } from './diskStorage';

export const PEGAWAI_MONITORING_STORAGE_KEY = 'sim_pegawai_monitoring_v1';

export const MONITORING_STATUS_META: Record<
  PegawaiMonitoringStatus,
  {
    label: string;
    shortLabel: string;
    description: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  draf: {
    label: 'Draf',
    shortLabel: 'Draf',
    description: 'Dapat diisi',
    badgeClass:
      'bg-sky-500/15 text-sky-800 border-sky-500/35 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-500/40',
    dotClass: 'bg-sky-500',
  },
  selesai_input: {
    label: 'Selesai Input',
    shortLabel: 'Selesai Input',
    description: 'Menunggu verifikasi',
    badgeClass:
      'bg-amber-500/15 text-amber-800 border-amber-500/35 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/40',
    dotClass: 'bg-amber-500',
  },
  terverifikasi: {
    label: 'Terverifikasi',
    shortLabel: 'Terverifikasi',
    description: 'Siap unduh',
    badgeClass:
      'bg-emerald-500/15 text-emerald-800 border-emerald-500/35 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/40',
    dotClass: 'bg-emerald-500',
  },
};

export function makePegawaiMonitoringKey(
  year: number,
  tw: MonitoringQuarter,
  pegawaiNip: string
): string {
  return `${year}__${tw}__${normalizeNipKey(pegawaiNip)}`;
}

export function lkjPeriodeToMonitoringQuarter(
  periode: LkjPeriodeType
): MonitoringQuarter {
  switch (periode) {
    case 'tw1':
      return 1;
    case 'tw2':
      return 2;
    case 'tw3':
      return 3;
    case 'tw4':
    case 'tahunan':
    default:
      return 4;
  }
}

export function getPegawaiMonitoringRecord(
  state: PegawaiMonitoringState,
  year: number,
  tw: MonitoringQuarter,
  pegawaiNip: string
): PegawaiMonitoringRecord | undefined {
  const key = makePegawaiMonitoringKey(year, tw, pegawaiNip);
  return state.records[key];
}

export function getPegawaiMonitoringStatus(
  state: PegawaiMonitoringState,
  year: number,
  tw: MonitoringQuarter,
  pegawaiNip: string
): PegawaiMonitoringStatus {
  return getPegawaiMonitoringRecord(state, year, tw, pegawaiNip)?.status ?? 'draf';
}

export function getInitialPegawaiMonitoringState(): PegawaiMonitoringState {
  return {
    version: 1,
    lastUpdated: new Date().toISOString(),
    records: {},
  };
}

export function loadPegawaiMonitoringFromStorage(): PegawaiMonitoringState {
  if (typeof window === 'undefined') {
    return getInitialPegawaiMonitoringState();
  }
  try {
    const raw = localStorage.getItem(PEGAWAI_MONITORING_STORAGE_KEY);
    if (!raw) {
      return getInitialPegawaiMonitoringState();
    }
    const parsed = JSON.parse(raw) as Partial<PegawaiMonitoringState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.records) {
      return getInitialPegawaiMonitoringState();
    }
    return {
      version: parsed.version ?? 1,
      lastUpdated: parsed.lastUpdated || new Date().toISOString(),
      records: parsed.records,
    };
  } catch {
    return getInitialPegawaiMonitoringState();
  }
}

export function savePegawaiMonitoringToStorage(
  state: PegawaiMonitoringState
): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PEGAWAI_MONITORING_STORAGE_KEY, JSON.stringify(state));
    void saveToDiskDatabase({ pegawaiMonitoring: state });
  } catch (e) {
    console.error('Gagal menyimpan status monitoring pegawai:', e);
  }
}

export function upsertPegawaiMonitoringStatus(
  state: PegawaiMonitoringState,
  params: {
    year: number;
    tw: MonitoringQuarter;
    pegawaiNip: string;
    status: PegawaiMonitoringStatus;
    catatan?: string;
    updatedBy?: string;
  }
): PegawaiMonitoringState {
  const key = makePegawaiMonitoringKey(
    params.year,
    params.tw,
    params.pegawaiNip
  );
  const now = new Date().toISOString();
  const existing = state.records[key];
  const nextRecord: PegawaiMonitoringRecord = {
    key,
    year: params.year,
    tw: params.tw,
    pegawaiNip: normalizeNipKey(params.pegawaiNip),
    status: params.status,
    catatan:
      params.catatan !== undefined ? params.catatan.trim() : existing?.catatan,
    updatedAt: now,
    updatedBy: params.updatedBy,
  };
  return {
    ...state,
    lastUpdated: now,
    records: {
      ...state.records,
      [key]: nextRecord,
    },
  };
}
