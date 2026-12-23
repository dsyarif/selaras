/**
 * Database Schema and Data Models for Renstra (Jangka Menengah/Panjang)
 * and Renja (Rencana Kerja Tahunan) dengan Sinkronisasi Otomatis.
 */

export type HierarchyLevel = 'urusan' | 'program' | 'kegiatan' | 'subkegiatan';

export type StatusKinerjaPermendagri = 'Sangat Tinggi' | 'Tinggi' | 'Sedang' | 'Rendah' | 'Sangat Rendah';

export interface YearProjection {
  target: number | string;
  pagu: number; // in IDR (Rupiah)
}

export interface RenstraItem {
  id: string;
  kode: string;
  level: HierarchyLevel;
  parentKode?: string;
  nama: string;
  outcomeOutput: string;
  indikator: string;
  satuan: string;
  baseline2024: {
    target: number | string;
    pagu?: number;
  };
  projections: {
    2025: YearProjection;
    2026: YearProjection;
    2027: YearProjection;
    2028: YearProjection;
    2029: YearProjection;
    2030: YearProjection;
  };
  isIKU?: boolean; // Indikator Kinerja Utama (Level Program / Urusan)
}

export interface TriwulanData {
  targetFisik: number; // % periodik
  targetFisikKumulatif: number; // % kumulatif
  realisasiFisik: number; // % periodik
  realisasiFisikKumulatif: number; // % kumulatif

  targetKeuangan: number; // Rp periodik
  targetKeuanganKumulatif: number; // Rp kumulatif
  realisasiKeuangan: number; // Rp periodik
  realisasiKeuanganKumulatif: number; // Rp kumulatif

  persenPenyerapanKeuangan: number; // (realisasiKeuanganKumulatif / paguAktif) * 100
  deviasiFisik: number; // realisasiFisikKumulatif - targetFisikKumulatif
  deviasiKeuangan: number; // persenPenyerapanKeuangan - (targetKeuanganKumulatif / paguAktif * 100)
  statusKinerja: StatusKinerjaPermendagri;
}

export interface RenjaItem {
  id: string;
  renstraKode: string;
  kode: string;
  level: HierarchyLevel;
  parentKode?: string;
  tahun: number; // 2025 .. 2030
  nama: string;
  outcomeOutput: string;
  indikator: string;
  satuan: string;
  isIKU?: boolean;

  // Penetapan (APBD Murni)
  targetPenetapan: number | string;
  paguPenetapan: number;

  // Perubahan (APBD Perubahan / PAK)
  targetPerubahan: number | string;
  paguPerubahan: number;

  // Status Pergeseran / Penyesuaian
  statusPenyesuaian: 'tetap' | 'bertambah' | 'berkurang';
  deltaPagu: number; // paguPerubahan - paguPenetapan
  deltaPaguPersen: number;

  // Pemantauan Triwulanan (TW I, II, III, IV)
  triwulan: {
    tw1: TriwulanData;
    tw2: TriwulanData;
    tw3: TriwulanData;
    tw4: TriwulanData;
  };

  // Status apakah pagu diinput manual atau hasil akumulasi otomatis
  isPaguAccumulated: boolean; // true untuk urusan, program, kegiatan; false untuk subkegiatan

  // Evaluasi dan catatan tindak lanjut
  catatanHambatan?: string;
  tindakLanjut?: string;
  updatedAt: string;
}

export interface RenstraSyncCheck {
  kode: string;
  nama: string;
  level: HierarchyLevel;
  tahun: number;
  paguRenstra: number;
  paguRenjaPenetapan: number;
  paguRenjaPerubahan: number;
  targetRenstra: number | string;
  targetRenjaPenetapan: number | string;
  selarasPenetapan: boolean;
  selarasPerubahan: boolean;
  selisihPaguPenetapan: number;
  selisihPaguPerubahan: number;
}

export interface DatabaseState {
  version: number;
  lastUpdated: string;
  skpdName: string;
  skpdCode: string;
  activeTahun: number;
  viewMode: 'penetapan' | 'perubahan';
  // Master Renstra: multi-tahun 2024-2030 murni sesuai lampiran CSV
  renstraItems: RenstraItem[];
  // Renja tahunan: terpisah per tahun dengan tahapan Penetapan & Perubahan serta target & realisasi triwulan
  renjaByYear: Record<number, RenjaItem[]>;
  // Active Renja pointer for convenience
  renjaItems: RenjaItem[];
}
