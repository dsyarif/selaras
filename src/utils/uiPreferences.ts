/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SignatureAlignType } from '../types/renstra';

export type UiFontFamily = 'poppins' | 'urbanist';
export type UiFontScale = 'normal' | 'nyaman' | 'besar';

export interface UiPreferences {
  fontFamily: UiFontFamily;
  fontScale: UiFontScale;
  ttdAlign: SignatureAlignType;
}

export const UI_PREFS_STORAGE_KEY = 'selaras_ui_prefs_v1';
export const TTD_ALIGN_STORAGE_KEY = 'selaras_ttd_align_v1';
export const DEFAULT_KOP_IMAGE_URL = '/kop-bkpsdm-pekalongan.png';
export const KOP_IMAGE_STORAGE_KEY = 'selaras_kop_surat_img_v1';
export const KOP_IMAGE_UPDATED_EVENT = 'selaras-kop-image-updated';

export const DEFAULT_UI_PREFERENCES: UiPreferences = {
  fontFamily: 'poppins',
  fontScale: 'nyaman',
  ttdAlign: 'center',
};

export function loadTtdAlignPreference(): SignatureAlignType {
  try {
    const dedicated = localStorage.getItem(TTD_ALIGN_STORAGE_KEY);
    if (dedicated === 'left' || dedicated === 'center') {
      return dedicated;
    }
    const raw = localStorage.getItem(UI_PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UiPreferences>;
      if (parsed.ttdAlign === 'left' || parsed.ttdAlign === 'center') {
        return parsed.ttdAlign;
      }
    }
  } catch {
    // Abaikan jika penyimpanan lokal tidak tersedia
  }
  return DEFAULT_UI_PREFERENCES.ttdAlign;
}

export function saveTtdAlignPreference(ttdAlign: SignatureAlignType): void {
  try {
    localStorage.setItem(TTD_ALIGN_STORAGE_KEY, ttdAlign);
    const current = loadUiPreferences();
    localStorage.setItem(
      UI_PREFS_STORAGE_KEY,
      JSON.stringify({ ...current, ttdAlign })
    );
  } catch {
    // Abaikan jika penyimpanan lokal penuh
  }
}

export function loadUiPreferences(): UiPreferences {
  try {
    const raw = localStorage.getItem(UI_PREFS_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_UI_PREFERENCES,
        ttdAlign: loadTtdAlignPreferenceFallback(),
      };
    }
    const parsed = JSON.parse(raw) as Partial<UiPreferences>;
    const ttdAlign =
      parsed.ttdAlign === 'left' || parsed.ttdAlign === 'center'
        ? parsed.ttdAlign
        : loadTtdAlignPreferenceFallback();
    return {
      fontFamily:
        parsed.fontFamily === 'urbanist' || parsed.fontFamily === 'poppins'
          ? parsed.fontFamily
          : DEFAULT_UI_PREFERENCES.fontFamily,
      fontScale:
        parsed.fontScale === 'normal' ||
        parsed.fontScale === 'nyaman' ||
        parsed.fontScale === 'besar'
          ? parsed.fontScale
          : DEFAULT_UI_PREFERENCES.fontScale,
      ttdAlign,
    };
  } catch {
    return { ...DEFAULT_UI_PREFERENCES };
  }
}

function loadTtdAlignPreferenceFallback(): SignatureAlignType {
  try {
    const dedicated = localStorage.getItem(TTD_ALIGN_STORAGE_KEY);
    if (dedicated === 'left' || dedicated === 'center') {
      return dedicated;
    }
  } catch {
    // Abaikan jika gagal membaca localStorage
  }
  return DEFAULT_UI_PREFERENCES.ttdAlign;
}

export function saveUiPreferences(prefs: UiPreferences): void {
  try {
    localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Abaikan jika penyimpanan lokal penuh
  }
}

export function applyUiPreferencesToDocument(prefs: UiPreferences): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.uiFont = prefs.fontFamily;
  root.dataset.uiScale = prefs.fontScale;
}

export function loadKopImageUrl(): string {
  try {
    const custom = localStorage.getItem(KOP_IMAGE_STORAGE_KEY);
    if (custom && custom.trim()) {
      return custom;
    }
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
  return DEFAULT_KOP_IMAGE_URL;
}

export function hasCustomKopImage(): boolean {
  try {
    const custom = localStorage.getItem(KOP_IMAGE_STORAGE_KEY);
    return Boolean(custom && custom.trim());
  } catch {
    return false;
  }
}

export function saveCustomKopImage(dataUrl: string | null): boolean {
  try {
    if (!dataUrl || !dataUrl.trim()) {
      localStorage.removeItem(KOP_IMAGE_STORAGE_KEY);
    } else {
      localStorage.setItem(KOP_IMAGE_STORAGE_KEY, dataUrl.trim());
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(KOP_IMAGE_UPDATED_EVENT));
    }
    return true;
  } catch {
    return false;
  }
}

export async function readAndOptimizeKopImageFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar Kop.'));
    reader.readAsDataURL(file);
  });

  if (file.size <= 700_000) {
    return dataUrl;
  }

  return await new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxW = 1800;
      const scale = img.width > maxW ? maxW / img.width : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/png', 0.92));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
