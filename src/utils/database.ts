import {
  DatabaseState,
  HierarchyLevel,
  RenjaItem,
  RenstraItem,
  RenstraSyncCheck,
  StatusKinerjaPermendagri,
  TriwulanData,
  YearProjection,
} from '../types/database';
import { RAW_RENSTRA_DATA } from './renstraRawData';

export const STORAGE_KEY = 'sim_renstra_renja_db_v1';

export function getStatusKinerja(persenCapaian: number): StatusKinerjaPermendagri {
  if (persenCapaian >= 91) return 'Sangat Tinggi';
  if (persenCapaian >= 76) return 'Tinggi';
  if (persenCapaian >= 66) return 'Sedang';
  if (persenCapaian >= 51) return 'Rendah';
  return 'Sangat Rendah';
}

/**
 * Generate quarterly financial & physical profiles based on item characteristics
 */
export function createQuarterlyProfile(
  pagu: number,
  targetFisikTotal: number,
  isRutin = false
): {
  tw1: TriwulanData;
  tw2: TriwulanData;
  tw3: TriwulanData;
  tw4: TriwulanData;
} {
  // Financial distribution ratios:
  // Rutin/Gaji: 25%, 25%, 25%, 25%
  // Kegiatan Pengadaan/Fisik: 15%, 25%, 35%, 25%
  const qFinRatios = isRutin ? [0.25, 0.25, 0.25, 0.25] : [0.15, 0.25, 0.35, 0.25];
  const qFisRatios = [0.20, 0.30, 0.30, 0.20];

  const tq1 = Math.round(pagu * qFinRatios[0]);
  const tq2 = Math.round(pagu * qFinRatios[1]);
  const tq3 = Math.round(pagu * qFinRatios[2]);
  const tq4 = pagu - (tq1 + tq2 + tq3);

  const tf1 = Number((targetFisikTotal * qFisRatios[0]).toFixed(2));
  const tf2 = Number((targetFisikTotal * qFisRatios[1]).toFixed(2));
  const tf3 = Number((targetFisikTotal * qFisRatios[2]).toFixed(2));
  const tf4 = Number((targetFisikTotal - (tf1 + tf2 + tf3)).toFixed(2));

  // Default realization simulation for sample monitoring (TW1 95% realized, TW2 90% realized, TW3 65% in progress, TW4 planned)
  const rq1 = Math.round(tq1 * 0.96);
  const rq2 = Math.round(tq2 * 0.92);
  const rq3 = Math.round(tq3 * 0.60);
  const rq4 = 0;

  const rf1 = Number((tf1 * 0.98).toFixed(2));
  const rf2 = Number((tf2 * 0.94).toFixed(2));
  const rf3 = Number((tf3 * 0.65).toFixed(2));
  const rf4 = 0;

  const buildTW = (
    tf: number,
    tfKum: number,
    rf: number,
    rfKum: number,
    tq: number,
    tqKum: number,
    rq: number,
    rqKum: number,
    totalPagu: number
  ): TriwulanData => {
    const safePagu = totalPagu || 1;
    const persenPenyerapan = Number(((rqKum / safePagu) * 100).toFixed(2));
    const targetKeuanganPersen = (tqKum / safePagu) * 100;
    const deviasiKeuangan = Number((persenPenyerapan - targetKeuanganPersen).toFixed(2));
    const deviasiFisik = Number((rfKum - tfKum).toFixed(2));
    
    // Evaluasi kinerja berdasarkan rata-rata capaian fisik dan keuangan
    const capaianFisikRasio = tfKum > 0 ? (rfKum / tfKum) * 100 : 100;
    const capaianKeuanganRasio = tqKum > 0 ? (rqKum / tqKum) * 100 : 100;
    const skorGabungan = (capaianFisikRasio + capaianKeuanganRasio) / 2;

    return {
      targetFisik: tf,
      targetFisikKumulatif: tfKum,
      realisasiFisik: rf,
      realisasiFisikKumulatif: rfKum,
      targetKeuangan: tq,
      targetKeuanganKumulatif: tqKum,
      realisasiKeuangan: rq,
      realisasiKeuanganKumulatif: rqKum,
      persenPenyerapanKeuangan: persenPenyerapan,
      deviasiFisik,
      deviasiKeuangan,
      statusKinerja: getStatusKinerja(skorGabungan),
    };
  };

  const tw1 = buildTW(tf1, tf1, rf1, rf1, tq1, tq1, rq1, rq1, pagu);
  const tw2 = buildTW(tf2, tf1 + tf2, rf2, rf1 + rf2, tq2, tq1 + tq2, rq2, rq1 + rq2, pagu);
  const tw3 = buildTW(tf3, tf1 + tf2 + tf3, rf3, rf1 + rf2 + rf3, tq3, tq1 + tq2 + tq3, rq3, rq1 + rq2 + rq3, pagu);
  const tw4 = buildTW(tf4, 100, rf4, rf1 + rf2 + rf3 + rf4, tq4, pagu, rq4, rq1 + rq2 + rq3 + rq4, pagu);

  return { tw1, tw2, tw3, tw4 };
}

/**
 * Generate Renja items for a specific year from the Renstra database
 */
export function generateRenjaForYear(tahun: number, renstraItems: RenstraItem[] = RAW_RENSTRA_DATA): RenjaItem[] {
  const yearKey = tahun as keyof RenstraItem['projections'];

  return renstraItems.map((renstra) => {
    const proj: YearProjection = renstra.projections[yearKey] || { target: 100, pagu: 0 };
    const paguPenetapan = proj.pagu || 0;
    const targetPenetapan = proj.target;

    // Simulate realistic APBD Perubahan adjustments for realism:
    // Some routine activities stay exact, some adjust by +2% or +5% in Perubahan
    let paguPerubahan = paguPenetapan;
    let targetPerubahan = targetPenetapan;
    if (renstra.kode === '5.03.01.2.06.0002') {
      paguPerubahan = Math.round(paguPenetapan * 1.10); // penambahan perlengkapan kantor
    } else if (renstra.kode === '5.03.02.2.03.0002') {
      paguPerubahan = Math.round(paguPenetapan * 1.05); // penyesuaian assessment center
    } else if (renstra.kode === '5.04.02.2.01.0003') {
      paguPerubahan = Math.round(paguPenetapan * 1.04);
    }

    const deltaPagu = paguPerubahan - paguPenetapan;
    const deltaPaguPersen = paguPenetapan > 0 ? Number(((deltaPagu / paguPenetapan) * 100).toFixed(2)) : 0;
    const statusPenyesuaian = deltaPagu > 0 ? 'bertambah' : deltaPagu < 0 ? 'berkurang' : 'tetap';

    const isRutin = renstra.nama.toLowerCase().includes('gaji') || renstra.nama.toLowerCase().includes('jasa');
    const targetFisikTotal = 100;
    const triwulan = createQuarterlyProfile(paguPerubahan, targetFisikTotal, isRutin);

    const isSub = renstra.level === 'subkegiatan';
    const isAccumulated = !isSub;

    // Khusus pagu: hanya disematkan pada sub kegiatan.
    // Untuk kegiatan dan program diakumulasikan dari subkegiatan di bawahnya via recalculateCascade
    const subPaguPenetapan = isSub ? paguPenetapan : 0;
    const subPaguPerubahan = isSub ? paguPerubahan : 0;

    return {
      id: `renja-${tahun}-${renstra.kode}`,
      renstraKode: renstra.kode,
      kode: renstra.kode,
      level: renstra.level,
      parentKode: renstra.parentKode,
      tahun,
      nama: renstra.nama,
      outcomeOutput: renstra.outcomeOutput,
      indikator: renstra.indikator,
      satuan: renstra.satuan,
      isIKU: renstra.isIKU,
      targetPenetapan,
      paguPenetapan: subPaguPenetapan,
      targetPerubahan,
      paguPerubahan: subPaguPerubahan,
      statusPenyesuaian,
      deltaPagu: subPaguPerubahan - subPaguPenetapan,
      deltaPaguPersen: subPaguPenetapan > 0 ? Number((((subPaguPerubahan - subPaguPenetapan) / subPaguPenetapan) * 100).toFixed(2)) : 0,
      triwulan,
      isPaguAccumulated: isAccumulated,
      updatedAt: new Date().toISOString(),
    };
  });
}

/**
 * Automatically recalculate cascade aggregations:
 * Subkegiatan -> Kegiatan -> Program -> Urusan
 */
export function recalculateCascade(items: RenjaItem[]): RenjaItem[] {
  const itemMap = new Map<string, RenjaItem>();
  // deep clone to avoid mutating in-place during calculations
  items.forEach((item) => {
    itemMap.set(item.kode, JSON.parse(JSON.stringify(item)));
  });

  // 1. Group subkegiatans by parent kegiatan
  const kegiatans = Array.from(itemMap.values()).filter((i) => i.level === 'kegiatan');
  kegiatans.forEach((keg) => {
    const subkegs = Array.from(itemMap.values()).filter(
      (i) => i.level === 'subkegiatan' && i.parentKode === keg.kode
    );
    if (subkegs.length > 0) {
      // Sum pagu penetapan and perubahan murni dari akumulasi subkegiatan
      const sumPenetapan = subkegs.reduce((acc, curr) => acc + curr.paguPenetapan, 0);
      const sumPerubahan = subkegs.reduce((acc, curr) => acc + curr.paguPerubahan, 0);
      keg.paguPenetapan = sumPenetapan;
      keg.paguPerubahan = sumPerubahan;
      keg.isPaguAccumulated = true;
      keg.deltaPagu = sumPerubahan - sumPenetapan;
      keg.deltaPaguPersen = sumPenetapan > 0 ? Number(((keg.deltaPagu / sumPenetapan) * 100).toFixed(2)) : 0;
      keg.statusPenyesuaian = keg.deltaPagu > 0 ? 'bertambah' : keg.deltaPagu < 0 ? 'berkurang' : 'tetap';

      // Rollup triwulanan
      (['tw1', 'tw2', 'tw3', 'tw4'] as const).forEach((twKey) => {
        const sumTargetKeuangan = subkegs.reduce((acc, curr) => acc + curr.triwulan[twKey].targetKeuangan, 0);
        const sumRealisasiKeuangan = subkegs.reduce((acc, curr) => acc + curr.triwulan[twKey].realisasiKeuangan, 0);
        const sumTargetKeuanganKum = subkegs.reduce((acc, curr) => acc + curr.triwulan[twKey].targetKeuanganKumulatif, 0);
        const sumRealisasiKeuanganKum = subkegs.reduce((acc, curr) => acc + curr.triwulan[twKey].realisasiKeuanganKumulatif, 0);

        // Average physical metrics
        const avgTargetFisik = Number((subkegs.reduce((acc, curr) => acc + curr.triwulan[twKey].targetFisik, 0) / subkegs.length).toFixed(2));
        const avgTargetFisikKum = Number((subkegs.reduce((acc, curr) => acc + curr.triwulan[twKey].targetFisikKumulatif, 0) / subkegs.length).toFixed(2));
        const avgRealFisik = Number((subkegs.reduce((acc, curr) => acc + curr.triwulan[twKey].realisasiFisik, 0) / subkegs.length).toFixed(2));
        const avgRealFisikKum = Number((subkegs.reduce((acc, curr) => acc + curr.triwulan[twKey].realisasiFisikKumulatif, 0) / subkegs.length).toFixed(2));

        const safePagu = sumPerubahan || 1;
        const persenPenyerapan = Number(((sumRealisasiKeuanganKum / safePagu) * 100).toFixed(2));
        const targetKeuanganPersen = (sumTargetKeuanganKum / safePagu) * 100;
        const devKeuangan = Number((persenPenyerapan - targetKeuanganPersen).toFixed(2));
        const devFisik = Number((avgRealFisikKum - avgTargetFisikKum).toFixed(2));

        const capaianFisikRasio = avgTargetFisikKum > 0 ? (avgRealFisikKum / avgTargetFisikKum) * 100 : 100;
        const capaianKeuanganRasio = sumTargetKeuanganKum > 0 ? (sumRealisasiKeuanganKum / sumTargetKeuanganKum) * 100 : 100;
        const skorGabungan = (capaianFisikRasio + capaianKeuanganRasio) / 2;

        keg.triwulan[twKey] = {
          targetFisik: avgTargetFisik,
          targetFisikKumulatif: avgTargetFisikKum,
          realisasiFisik: avgRealFisik,
          realisasiFisikKumulatif: avgRealFisikKum,
          targetKeuangan: sumTargetKeuangan,
          targetKeuanganKumulatif: sumTargetKeuanganKum,
          realisasiKeuangan: sumRealisasiKeuangan,
          realisasiKeuanganKumulatif: sumRealisasiKeuanganKum,
          persenPenyerapanKeuangan: persenPenyerapan,
          deviasiFisik: devFisik,
          deviasiKeuangan: devKeuangan,
          statusKinerja: getStatusKinerja(skorGabungan),
        };
      });
    }
  });

  // 2. Group kegiatans by parent program
  const programs = Array.from(itemMap.values()).filter((i) => i.level === 'program');
  programs.forEach((prog) => {
    const childKegs = Array.from(itemMap.values()).filter(
      (i) => i.level === 'kegiatan' && i.parentKode === prog.kode
    );
    if (childKegs.length > 0) {
      const sumPenetapan = childKegs.reduce((acc, curr) => acc + curr.paguPenetapan, 0);
      const sumPerubahan = childKegs.reduce((acc, curr) => acc + curr.paguPerubahan, 0);
      prog.paguPenetapan = sumPenetapan;
      prog.paguPerubahan = sumPerubahan;
      prog.isPaguAccumulated = true;
      prog.deltaPagu = sumPerubahan - sumPenetapan;
      prog.deltaPaguPersen = sumPenetapan > 0 ? Number(((prog.deltaPagu / sumPenetapan) * 100).toFixed(2)) : 0;
      prog.statusPenyesuaian = prog.deltaPagu > 0 ? 'bertambah' : prog.deltaPagu < 0 ? 'berkurang' : 'tetap';

      (['tw1', 'tw2', 'tw3', 'tw4'] as const).forEach((twKey) => {
        const sumTargetKeuangan = childKegs.reduce((acc, curr) => acc + curr.triwulan[twKey].targetKeuangan, 0);
        const sumRealisasiKeuangan = childKegs.reduce((acc, curr) => acc + curr.triwulan[twKey].realisasiKeuangan, 0);
        const sumTargetKeuanganKum = childKegs.reduce((acc, curr) => acc + curr.triwulan[twKey].targetKeuanganKumulatif, 0);
        const sumRealisasiKeuanganKum = childKegs.reduce((acc, curr) => acc + curr.triwulan[twKey].realisasiKeuanganKumulatif, 0);

        const avgTargetFisik = Number((childKegs.reduce((acc, curr) => acc + curr.triwulan[twKey].targetFisik, 0) / childKegs.length).toFixed(2));
        const avgTargetFisikKum = Number((childKegs.reduce((acc, curr) => acc + curr.triwulan[twKey].targetFisikKumulatif, 0) / childKegs.length).toFixed(2));
        const avgRealFisik = Number((childKegs.reduce((acc, curr) => acc + curr.triwulan[twKey].realisasiFisik, 0) / childKegs.length).toFixed(2));
        const avgRealFisikKum = Number((childKegs.reduce((acc, curr) => acc + curr.triwulan[twKey].realisasiFisikKumulatif, 0) / childKegs.length).toFixed(2));

        const safePagu = sumPerubahan || 1;
        const persenPenyerapan = Number(((sumRealisasiKeuanganKum / safePagu) * 100).toFixed(2));
        const targetKeuanganPersen = (sumTargetKeuanganKum / safePagu) * 100;
        const devKeuangan = Number((persenPenyerapan - targetKeuanganPersen).toFixed(2));
        const devFisik = Number((avgRealFisikKum - avgTargetFisikKum).toFixed(2));

        const capaianFisikRasio = avgTargetFisikKum > 0 ? (avgRealFisikKum / avgTargetFisikKum) * 100 : 100;
        const capaianKeuanganRasio = sumTargetKeuanganKum > 0 ? (sumRealisasiKeuanganKum / sumTargetKeuanganKum) * 100 : 100;
        const skorGabungan = (capaianFisikRasio + capaianKeuanganRasio) / 2;

        prog.triwulan[twKey] = {
          targetFisik: avgTargetFisik,
          targetFisikKumulatif: avgTargetFisikKum,
          realisasiFisik: avgRealFisik,
          realisasiFisikKumulatif: avgRealFisikKum,
          targetKeuangan: sumTargetKeuangan,
          targetKeuanganKumulatif: sumTargetKeuanganKum,
          realisasiKeuangan: sumRealisasiKeuangan,
          realisasiKeuanganKumulatif: sumRealisasiKeuanganKum,
          persenPenyerapanKeuangan: persenPenyerapan,
          deviasiFisik: devFisik,
          deviasiKeuangan: devKeuangan,
          statusKinerja: getStatusKinerja(skorGabungan),
        };
      });
    }
  });

  // 3. Group programs by parent urusan
  const urusans = Array.from(itemMap.values()).filter((i) => i.level === 'urusan');
  urusans.forEach((urs) => {
    const childProgs = Array.from(itemMap.values()).filter(
      (i) => i.level === 'program' && i.parentKode === urs.kode
    );
    if (childProgs.length > 0) {
      const sumPenetapan = childProgs.reduce((acc, curr) => acc + curr.paguPenetapan, 0);
      const sumPerubahan = childProgs.reduce((acc, curr) => acc + curr.paguPerubahan, 0);
      urs.paguPenetapan = sumPenetapan;
      urs.paguPerubahan = sumPerubahan;
      urs.isPaguAccumulated = true;
      urs.deltaPagu = sumPerubahan - sumPenetapan;
      urs.deltaPaguPersen = sumPenetapan > 0 ? Number(((urs.deltaPagu / sumPenetapan) * 100).toFixed(2)) : 0;
      urs.statusPenyesuaian = urs.deltaPagu > 0 ? 'bertambah' : urs.deltaPagu < 0 ? 'berkurang' : 'tetap';

      (['tw1', 'tw2', 'tw3', 'tw4'] as const).forEach((twKey) => {
        const sumTargetKeuangan = childProgs.reduce((acc, curr) => acc + curr.triwulan[twKey].targetKeuangan, 0);
        const sumRealisasiKeuangan = childProgs.reduce((acc, curr) => acc + curr.triwulan[twKey].realisasiKeuangan, 0);
        const sumTargetKeuanganKum = childProgs.reduce((acc, curr) => acc + curr.triwulan[twKey].targetKeuanganKumulatif, 0);
        const sumRealisasiKeuanganKum = childProgs.reduce((acc, curr) => acc + curr.triwulan[twKey].realisasiKeuanganKumulatif, 0);

        const avgTargetFisik = Number((childProgs.reduce((acc, curr) => acc + curr.triwulan[twKey].targetFisik, 0) / childProgs.length).toFixed(2));
        const avgTargetFisikKum = Number((childProgs.reduce((acc, curr) => acc + curr.triwulan[twKey].targetFisikKumulatif, 0) / childProgs.length).toFixed(2));
        const avgRealFisik = Number((childProgs.reduce((acc, curr) => acc + curr.triwulan[twKey].realisasiFisik, 0) / childProgs.length).toFixed(2));
        const avgRealFisikKum = Number((childProgs.reduce((acc, curr) => acc + curr.triwulan[twKey].realisasiFisikKumulatif, 0) / childProgs.length).toFixed(2));

        const safePagu = sumPerubahan || 1;
        const persenPenyerapan = Number(((sumRealisasiKeuanganKum / safePagu) * 100).toFixed(2));
        const targetKeuanganPersen = (sumTargetKeuanganKum / safePagu) * 100;
        const devKeuangan = Number((persenPenyerapan - targetKeuanganPersen).toFixed(2));
        const devFisik = Number((avgRealFisikKum - avgTargetFisikKum).toFixed(2));

        const capaianFisikRasio = avgTargetFisikKum > 0 ? (avgRealFisikKum / avgTargetFisikKum) * 100 : 100;
        const capaianKeuanganRasio = sumTargetKeuanganKum > 0 ? (sumRealisasiKeuanganKum / sumTargetKeuanganKum) * 100 : 100;
        const skorGabungan = (capaianFisikRasio + capaianKeuanganRasio) / 2;

        urs.triwulan[twKey] = {
          targetFisik: avgTargetFisik,
          targetFisikKumulatif: avgTargetFisikKum,
          realisasiFisik: avgRealFisik,
          realisasiFisikKumulatif: avgRealFisikKum,
          targetKeuangan: sumTargetKeuangan,
          targetKeuanganKumulatif: sumTargetKeuanganKum,
          realisasiKeuangan: sumRealisasiKeuangan,
          realisasiKeuanganKumulatif: sumRealisasiKeuanganKum,
          persenPenyerapanKeuangan: persenPenyerapan,
          deviasiFisik: devFisik,
          deviasiKeuangan: devKeuangan,
          statusKinerja: getStatusKinerja(skorGabungan),
        };
      });
    }
  });

  return Array.from(itemMap.values());
}

/**
 * Check synchronization between Renja and Renstra long-term projections
 */
export function checkRenstraSync(
  renjaItems: RenjaItem[],
  renstraItems: RenstraItem[],
  tahun: number
): RenstraSyncCheck[] {
  const yearKey = tahun as keyof RenstraItem['projections'];
  const renstraMap = new Map(renstraItems.map((r) => [r.kode, r]));

  return renjaItems.map((renja) => {
    const renstra = renstraMap.get(renja.kode);
    const projPagu = renstra?.projections[yearKey]?.pagu || 0;
    const projTarget = renstra?.projections[yearKey]?.target ?? '';

    const selarasPenetapan = Math.abs(renja.paguPenetapan - projPagu) <= 1000;
    const selarasPerubahan = Math.abs(renja.paguPerubahan - projPagu) <= 1000;

    return {
      kode: renja.kode,
      nama: renja.nama,
      level: renja.level,
      tahun,
      paguRenstra: projPagu,
      paguRenjaPenetapan: renja.paguPenetapan,
      paguRenjaPerubahan: renja.paguPerubahan,
      targetRenstra: projTarget,
      targetRenjaPenetapan: renja.targetPenetapan,
      selarasPenetapan,
      selarasPerubahan,
      selisihPaguPenetapan: renja.paguPenetapan - projPagu,
      selisihPaguPerubahan: renja.paguPerubahan - projPagu,
    };
  });
}

/**
 * Initial database builder:
 * Decouples Master Renstra (proyeksi jangka panjang 2024-2030)
 * from Annual Renja per year (2025 s/d 2030)
 */
export function buildInitialDatabase(): DatabaseState {
  const activeTahun = 2026;
  const availableYears = [2025, 2026, 2027, 2028, 2029, 2030];

  const renjaByYear: Record<number, RenjaItem[]> = {};
  availableYears.forEach((yr) => {
    renjaByYear[yr] = recalculateCascade(generateRenjaForYear(yr, RAW_RENSTRA_DATA));
  });

  return {
    version: 2,
    lastUpdated: new Date().toISOString(),
    skpdName: 'Badan Kepegawaian dan Pengembangan Sumber Daya Manusia (BKPSDM)',
    skpdCode: '5.03.01.01',
    activeTahun,
    viewMode: 'penetapan',
    renstraItems: RAW_RENSTRA_DATA,
    renjaByYear,
    renjaItems: renjaByYear[activeTahun],
  };
}

/**
 * LocalStorage persistence handlers
 */
export function saveDatabaseToStorage(state: DatabaseState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error('Failed to save database to localStorage', e);
  }
}

export function loadDatabaseFromStorage(): DatabaseState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version && parsed.renjaItems) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Could not parse stored database, falling back to default', e);
  }
  return buildInitialDatabase();
}

/**
 * Currency formatter
 */
export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatRupiahJuta(amount: number): string {
  const inJuta = amount / 1_000_000;
  return `Rp ${inJuta.toLocaleString('id-ID', { maximumFractionDigits: 2 })} Jt`;
}

/**
 * Export to CSV for Rekapitulasi Renja
 */
export function exportRenjaToCSV(items: RenjaItem[], tahun: number, viewMode: 'penetapan' | 'perubahan'): string {
  const headers = [
    'Kode',
    'Level',
    'Program/Kegiatan/Subkegiatan',
    'Indikator Kinerja',
    'Satuan',
    'Target ' + (viewMode === 'penetapan' ? 'Penetapan' : 'Perubahan'),
    'Pagu ' + (viewMode === 'penetapan' ? 'Penetapan (Rp)' : 'Perubahan (Rp)'),
    'TW1 Target Fisik (%)',
    'TW1 Real Fisik (%)',
    'TW1 Real Keuangan (Rp)',
    'TW2 Target Fisik (%)',
    'TW2 Real Fisik (%)',
    'TW2 Real Keuangan (Rp)',
    'TW3 Target Fisik (%)',
    'TW3 Real Fisik (%)',
    'TW3 Real Keuangan (Rp)',
    'TW4 Target Fisik (%)',
    'TW4 Real Fisik (%)',
    'TW4 Real Keuangan (Rp)',
    'Status Kinerja Kumulatif',
  ];

  const rows = items.map((i) => {
    const target = viewMode === 'penetapan' ? i.targetPenetapan : i.targetPerubahan;
    const pagu = viewMode === 'penetapan' ? i.paguPenetapan : i.paguPerubahan;
    return [
      `"${i.kode}"`,
      `"${i.level}"`,
      `"${i.nama.replace(/"/g, '""')}"`,
      `"${i.indikator.replace(/"/g, '""')}"`,
      `"${i.satuan}"`,
      `"${target}"`,
      pagu,
      i.triwulan.tw1.targetFisikKumulatif,
      i.triwulan.tw1.realisasiFisikKumulatif,
      i.triwulan.tw1.realisasiKeuanganKumulatif,
      i.triwulan.tw2.targetFisikKumulatif,
      i.triwulan.tw2.realisasiFisikKumulatif,
      i.triwulan.tw2.realisasiKeuanganKumulatif,
      i.triwulan.tw3.targetFisikKumulatif,
      i.triwulan.tw3.realisasiFisikKumulatif,
      i.triwulan.tw3.realisasiKeuanganKumulatif,
      i.triwulan.tw4.targetFisikKumulatif,
      i.triwulan.tw4.realisasiFisikKumulatif,
      i.triwulan.tw4.realisasiKeuanganKumulatif,
      `"${i.triwulan.tw3.statusKinerja}"`,
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}
