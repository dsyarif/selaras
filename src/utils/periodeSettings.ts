/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PeriodeSettingsState } from '../types/renstra';
import { RENSTRA_YEARS } from './cascadingRenstraData';
import { saveToDiskDatabase } from './diskStorage';

const PERIODE_STORAGE_KEY = 'sim_periode_settings_v1';

export const DEFAULT_TW_AKTIF: [boolean, boolean, boolean, boolean] = [
  true,
  true,
  true,
  true,
];

export function normalizeTwAktif(
  tw?: [boolean, boolean, boolean, boolean]
): [boolean, boolean, boolean, boolean] {
  if (Array.isArray(tw) && tw.length === 4) {
    return [Boolean(tw[0]), Boolean(tw[1]), Boolean(tw[2]), Boolean(tw[3])];
  }
  return [...DEFAULT_TW_AKTIF];
}

export function getYearTwAccess(
  settings: PeriodeSettingsState,
  year: number
): [boolean, boolean, boolean, boolean] {
  return normalizeTwAktif(settings.tahunRenja[year]?.twAktif);
}

export function isYearRenaksiTargetEditable(
  settings: PeriodeSettingsState,
  year: number
): boolean {
  return settings.tahunRenja[year]?.renaksiTargetAktif ?? true;
}

export function getInitialPeriodeSettings(): PeriodeSettingsState {
  const tahunRenja: PeriodeSettingsState['tahunRenja'] = {};
  RENSTRA_YEARS.forEach((yr) => {
    tahunRenja[yr] = {
      penetapanAktif: true,
      perubahanAktif: true,
      renaksiTargetAktif: true,
      twAktif: [...DEFAULT_TW_AKTIF],
    };
  });

  return {
    version: 1,
    lastUpdated: new Date().toISOString(),
    renstraAktif: true,
    tahunRenja,
  };
}

export function loadPeriodeSettingsFromStorage(): PeriodeSettingsState {
  if (typeof window === 'undefined') {
    return getInitialPeriodeSettings();
  }

  try {
    const raw = localStorage.getItem(PERIODE_STORAGE_KEY);
    if (!raw) {
      const initial = getInitialPeriodeSettings();
      localStorage.setItem(PERIODE_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as PeriodeSettingsState;
    if (!parsed || !parsed.tahunRenja) {
      const initial = getInitialPeriodeSettings();
      localStorage.setItem(PERIODE_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const normalizedTahun: PeriodeSettingsState['tahunRenja'] = {};
    RENSTRA_YEARS.forEach((yr) => {
      const cur = parsed.tahunRenja[yr];
      normalizedTahun[yr] = {
        ...cur,
        penetapanAktif: cur?.penetapanAktif ?? true,
        perubahanAktif: cur?.perubahanAktif ?? true,
        renaksiTargetAktif: cur?.renaksiTargetAktif ?? true,
        twAktif: normalizeTwAktif(cur?.twAktif),
      };
    });
    return {
      ...parsed,
      tahunRenja: normalizedTahun,
    };
  } catch {
    return getInitialPeriodeSettings();
  }
}

export function savePeriodeSettingsToStorage(state: PeriodeSettingsState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PERIODE_STORAGE_KEY, JSON.stringify(state));
    void saveToDiskDatabase({ periodeSettings: state });
  } catch (e) {
    console.error('Gagal menyimpan pengaturan periode:', e);
  }
}
