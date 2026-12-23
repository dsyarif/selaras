/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  RenaksiDatabaseState,
  RenaksiLevelType,
  RenaksiRecord,
  RenaksiTipeIndikator,
} from '../types/renstra';
import { saveToDiskDatabase } from './diskStorage';

export const RENAKSI_STORAGE_KEY = 'sim_renaksi_separated_v1';

export function makeRenaksiKey(
  year: number,
  level: RenaksiLevelType,
  refId: string
): string {
  return `${year}__${level}__${refId}`;
}

export const TIPE_INDIKATOR_LABELS: Record<RenaksiTipeIndikator, string> = {
  akumulatif: 'Akumulatif',
  data_terakhir: 'Data Terakhir',
  angka_terbanyak: 'Angka Terbanyak',
};

export interface SdTriwulanResult {
  sdTw1: number;
  sdTw2: number;
  sdTw3: number;
  sdTw4: number;
}

function roundClean(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

/**
 * Menghitung capaian rencana aksi sampai dengan Triwulan I, II, III, IV (s.d. TW I..IV)
 * berdasarkan tipe indikator:
 * - Akumulatif: TW I: 4, TW II: 4, TW III: 4, TW IV: 4 -> s.d. TW I: 4, s.d. TW II: 8, s.d. TW III: 12, s.d. TW IV: 16
 * - Data Terakhir: TW I: 4, TW II: 4, TW III: 4, TW IV: 4 -> s.d. TW I: 4, s.d. TW II: 4, s.d. TW III: 4, s.d. TW IV: 4
 * - Angka Terbanyak: TW I: 28, TW II: 29, TW III: 29, TW IV: 29 -> s.d. TW I: 28, s.d. TW II: 29, s.d. TW III: 29, s.d. TW IV: 29
 */
export function calculateSdTriwulan(
  tipeIndikator: RenaksiTipeIndikator,
  tw1: number,
  tw2: number,
  tw3: number,
  tw4: number
): SdTriwulanResult {
  const q1 = Number(tw1) || 0;
  const q2 = Number(tw2) || 0;
  const q3 = Number(tw3) || 0;
  const q4 = Number(tw4) || 0;

  if (tipeIndikator === 'akumulatif') {
    return {
      sdTw1: roundClean(q1),
      sdTw2: roundClean(q1 + q2),
      sdTw3: roundClean(q1 + q2 + q3),
      sdTw4: roundClean(q1 + q2 + q3 + q4),
    };
  }

  if (tipeIndikator === 'data_terakhir') {
    return {
      sdTw1: roundClean(q1),
      sdTw2: roundClean(q2),
      sdTw3: roundClean(q3),
      sdTw4: roundClean(q4),
    };
  }

  // angka_terbanyak
  return {
    sdTw1: roundClean(q1),
    sdTw2: roundClean(Math.max(q1, q2)),
    sdTw3: roundClean(Math.max(q1, q2, q3)),
    sdTw4: roundClean(Math.max(q1, q2, q3, q4)),
  };
}

/**
 * Membagi otomatis target tahunan ke TW I, TW II, TW III, TW IV sesuai tipe indikator
 * sehingga hasil s.d. TW IV sama persis dengan Target Tahunan.
 */
export function autoDistributeTargetToTriwulan(
  tipeIndikator: RenaksiTipeIndikator,
  targetTahunan: number | string
): { tw1: number; tw2: number; tw3: number; tw4: number } {
  const numTarget = Number(targetTahunan) || 0;
  if (numTarget <= 0) {
    return { tw1: 0, tw2: 0, tw3: 0, tw4: 0 };
  }

  if (tipeIndikator === 'akumulatif') {
    if (Number.isInteger(numTarget)) {
      const base = Math.floor(numTarget / 4);
      const rem = numTarget - base * 3;
      return {
        tw1: base,
        tw2: base,
        tw3: base,
        tw4: rem,
      };
    }
    const quarter = roundClean(numTarget / 4);
    const rem = roundClean(numTarget - quarter * 3);
    return {
      tw1: quarter,
      tw2: quarter,
      tw3: quarter,
      tw4: rem,
    };
  }

  // Untuk data_terakhir dan angka_terbanyak, default tiap triwulan = targetTahunan
  return {
    tw1: numTarget,
    tw2: numTarget,
    tw3: numTarget,
    tw4: numTarget,
  };
}

export function isRenaksiTargetMatching(
  record: RenaksiRecord | undefined,
  targetTahunan: number | string
): boolean {
  if (!record) return false;
  const numTarget = Number(targetTahunan) || 0;
  const { sdTw4 } = calculateSdTriwulan(
    record.tipeIndikator,
    record.tw1,
    record.tw2,
    record.tw3,
    record.tw4
  );
  return Math.abs(sdTw4 - numTarget) < 0.001;
}

export function buildEmptyRenaksiDatabase(): RenaksiDatabaseState {
  return {
    version: 1,
    lastUpdated: new Date().toISOString(),
    penetapan: {},
    perubahan: {},
  };
}

export function loadRenaksiFromStorage(): RenaksiDatabaseState {
  if (typeof window === 'undefined') {
    return buildEmptyRenaksiDatabase();
  }
  try {
    const raw = localStorage.getItem(RENAKSI_STORAGE_KEY);
    if (!raw) {
      return buildEmptyRenaksiDatabase();
    }
    const parsed = JSON.parse(raw) as RenaksiDatabaseState;
    if (parsed && parsed.penetapan && parsed.perubahan) {
      return parsed;
    }
    return buildEmptyRenaksiDatabase();
  } catch {
    return buildEmptyRenaksiDatabase();
  }
}

export function saveRenaksiToStorage(state: RenaksiDatabaseState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(RENAKSI_STORAGE_KEY, JSON.stringify(state));
    void saveToDiskDatabase({ renaksiState: state });
  } catch (err) {
    console.error('Failed saving Renaksi state:', err);
  }
}

export function resetRenaksiStorage(): RenaksiDatabaseState {
  const empty = buildEmptyRenaksiDatabase();
  saveRenaksiToStorage(empty);
  return empty;
}
