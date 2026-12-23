/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  RealisasiFormulaType,
  RenaksiLevelType,
  RenaksiTipeIndikator,
  RenjaDatabaseState,
  RenjaIndikatorMetaRecord,
  RenjaSubkegiatanRecord,
  RenstraProgram,
} from '../types/renstra';
import { MasterBidang, MasterPegawai } from '../types/master';
import { RENSTRA_YEARS } from './cascadingRenstraData';
import { saveToDiskDatabase } from './diskStorage';

export const RENJA_STORAGE_KEY = 'sim_renja_separated_v4';

export function makeRenjaRecordKey(year: number, subkegiatanKode: string): string {
  return `${year}__${subkegiatanKode}`;
}

export function makeRenjaMetaKey(
  year: number,
  level:
    | 'indikator_tujuan'
    | 'indikator_sasaran'
    | 'indikator_program'
    | 'kegiatan',
  refId: string
): string {
  return `${year}__${level}__${refId}`;
}

export function inferDefaultTipeIndikator(
  satuan: string,
  level?: RenaksiLevelType,
  refId?: string
): RenaksiTipeIndikator {
  const id = (refId || '').toLowerCase();
  const s = (satuan || '').toLowerCase();

  // Subkegiatan Penyediaan Gaji dan Tunjangan ASN menggunakan Angka Terbanyak
  if (id === '5.03.01.2.02.0001' || s.includes('orang/bulan')) {
    return 'angka_terbanyak';
  }

  // Program 05.03.01 (Penunjang Urusan): Level Program = Data Terakhir, Level Kegiatan = Akumulatif
  if (level === 'indikator_program' && id.startsWith('ind-5.03.01')) {
    return 'data_terakhir';
  }
  if (level === 'kegiatan' && id.startsWith('5.03.01.')) {
    return 'akumulatif';
  }

  // Program 05.04.02 (Pengembangan SDM): Akumulasi Tiap TW
  if (
    (level === 'indikator_program' && id.startsWith('ind-05.04.02')) ||
    (level === 'kegiatan' && id.startsWith('5.04.02.'))
  ) {
    return 'akumulatif';
  }

  // Program 05.03.02 (Kepegawaian Daerah): Level Program & Kegiatan = Data Terakhir
  if (
    (level === 'indikator_program' && id.startsWith('ind-05.03.02')) ||
    (level === 'kegiatan' && id.startsWith('5.03.02.'))
  ) {
    return 'data_terakhir';
  }

  if (
    s.includes('persen') ||
    s.includes('%') ||
    s.includes('indeks') ||
    s.includes('skor') ||
    s.includes('nilai')
  ) {
    return 'data_terakhir';
  }
  return 'akumulatif';
}

export function detectDefaultRealisasiFormula(
  level: RenaksiLevelType,
  indikatorNama: string,
  refId?: string
): RealisasiFormulaType {
  const name = (indikatorNama || '').toLowerCase();
  const id = (refId || '').toLowerCase();

  if (
    id === 'ind-5.03.01-1' ||
    (name.includes('keselarasan perencanaan') &&
      name.includes('kinerja keuangan'))
  ) {
    return 'khusus_keselarasan';
  }
  if (
    id === '5.03.01.2.02' ||
    name.includes('administrasi keuangan perangkat daerah')
  ) {
    return 'khusus_adm_keuangan';
  }

  // Program Non-Rutin (05.03.02 & 05.04.02) pada level Program & Kegiatan menggunakan Rasio Persentase
  if (
    (level === 'indikator_program' &&
      (id.startsWith('ind-05.03.02') || id.startsWith('ind-05.04.02'))) ||
    (level === 'kegiatan' &&
      (id.startsWith('5.03.02.') || id.startsWith('5.04.02.')))
  ) {
    return 'rasio_persentase';
  }

  if (level === 'kegiatan' || level === 'indikator_program') {
    return 'rata_rata_capaian';
  }
  return 'nilai_tunggal';
}

export interface DetailFormulaInfo {
  detailFormula: string;
  pembilang?: string;
  penyebut?: string;
}

export const EXCEL_DETAIL_FORMULA_MAP: Record<string, DetailFormulaInfo> = {
  'ind-5.03.01-1': {
    detailFormula:
      '1. Keselarasan: Rata-rata keselarasan Renja Tahun n & n+1 (Jumlah Kegiatan DPA SIPD / Sesuai Renstra * 100). 2. Kinerja Program: Persentase rata-rata Capaian Kinerja program rutin & non-rutin (selain keselarasan). 3. Kinerja Keuangan thd. Angkas s.d. TW (TW I-II Penetapan, TW III-IV Perubahan): 85-100 = 100%, 70-84 = 90%, <70 = 80%, <60 = 70%. Capaian = (Keselarasan + Kinerja Program + Kinerja Keuangan) / 3',
  },
  'ind-5.03.01-2': {
    detailFormula:
      'Persentase capaian kegiatan Administrasi Umum Perangkat Daerah + Persentase capaian kegiatan Penyediaan Jasa Penunjang Urusan Pemerintahan Daerah dibagi 2',
  },
  'ind-5.03.01-3': {
    detailFormula:
      'Persentase capaian kegiatan Pemeliharaan Barang Milik Daerah Penunjang Urusan Pemerintahan Daerah',
  },
  '5.03.01.2.01': {
    detailFormula:
      'Jumlah persentase capaian sub kegiatan pada kegiatan Perencanaan, Penganggaran, Dan Evaluasi Kinerja Perangkat Daerah dibagi jumlah sub kegiatan yang digunakan',
  },
  '5.03.01.2.02': {
    detailFormula:
      'Jumlah persentase capaian sub kegiatan pada kegiatan Administrasi Keuangan Perangkat Daerah dibagi jumlah sub kegiatan yang digunakan (khusus gaji ASN bernilai 1/4 × 100 = 25% per TW saat terealisasi)',
  },
  '5.03.01.2.06': {
    detailFormula:
      'Jumlah persentase capaian sub kegiatan pada kegiatan Administrasi Umum Perangkat Daerah dibagi jumlah sub kegiatan yang digunakan',
  },
  '5.03.01.2.08': {
    detailFormula:
      'Jumlah persentase capaian sub kegiatan pada kegiatan Penyediaan Jasa Penunjang Urusan Pemerintahan Daerah dibagi jumlah sub kegiatan yang digunakan',
  },
  '5.03.01.2.09': {
    detailFormula:
      'Jumlah persentase capaian sub kegiatan pada kegiatan Pemeliharaan Barang Milik Daerah Penunjang Urusan Pemerintahan Daerah dibagi jumlah sub kegiatan yang digunakan',
  },
  'ind-05.03.02-1': {
    detailFormula:
      'Jumlah formasi ASN terisi dibagi jumlah seluruh formasi yang tersedia dikali 100%',
    pembilang: 'Jumlah formasi ASN terisi',
    penyebut: 'Jumlah seluruh formasi yang tersedia',
  },
  'ind-05.03.02-2': {
    detailFormula:
      'Jumlah jabatan manajerial yang terisi dibagi jumlah jabatan manajerial yang tersedia dikali 100%',
    pembilang: 'Jumlah jabatan manajerial yang terisi',
    penyebut: 'Jumlah jabatan manajerial yang tersedia',
  },
  'ind-05.03.02-3': {
    detailFormula:
      'Jumlah ASN yang mengikuti tugas belajar / Jumlah seluruh ASN dikali 100%',
    pembilang: 'Jumlah ASN yang mengikuti tugas belajar',
    penyebut: 'Jumlah seluruh ASN',
  },
  'ind-05.03.02-4': {
    detailFormula:
      'Jumlah ASN dengan SKP bernilai minimal Baik dibagi Jumlah seluruh ASN Tahun N dikali 100%',
    pembilang: 'Jumlah ASN dengan SKP bernilai minimal Baik',
    penyebut: 'Jumlah seluruh ASN Tahun N',
  },
  '5.03.02.2.01': {
    detailFormula:
      'Jumlah data ASN yang tersedia dibagi jumlah data seluruh ASN dikali 100%',
    pembilang: 'Jumlah data ASN yang tersedia',
    penyebut: 'Jumlah data seluruh ASN',
  },
  '5.03.02.2.02': {
    detailFormula:
      'Jumlah data talenta ASN yang mutasi dan promosi dibagi seluruh data rencana suksesi talenta ASN yang tersedia dikali 100%',
    pembilang: 'Jumlah data talenta ASN yang mutasi dan promosi',
    penyebut: 'Seluruh data rencana suksesi talenta ASN yang tersedia',
  },
  '5.03.02.2.03': {
    detailFormula:
      'Jumlah ASN yang meningkat kompetensinya / Jumlah rekomendasi tugas belajar ASN dikali 100%',
    pembilang: 'Jumlah ASN yang meningkat kompetensinya',
    penyebut: 'Jumlah rekomendasi tugas belajar ASN',
  },
  '5.03.02.2.04': {
    detailFormula:
      'Jumlah ASN yang disiplin dibagi jumlah seluruh ASN dikali 100%',
    pembilang: 'Jumlah ASN yang disiplin',
    penyebut: 'Jumlah seluruh ASN',
  },
  'ind-05.04.02-1': {
    detailFormula:
      'Jumlah ASN yang meningkat kompetensi teknis, manajerial, dan fungsional / Jumlah seluruh ASN dikali 100%',
    pembilang:
      'Jumlah ASN yang meningkat kompetensi teknis, manajerial, dan fungsional',
    penyebut: 'Jumlah seluruh ASN',
  },
  '5.04.02.2.01': {
    detailFormula:
      'Jumlah ASN yang mengikuti pengembangan kompetensi teknis / rencana kebutuhan pengembangan kompetensi teknis dikali 100%',
    pembilang: 'Jumlah ASN yang mengikuti pengembangan kompetensi teknis',
    penyebut: 'Rencana kebutuhan pengembangan kompetensi teknis',
  },
  '5.04.02.2.02': {
    detailFormula:
      'Jumlah ASN yang mengikuti pengembangan kompetensi fungsional, kepemimpinan dan prajabatan / rencana kebutuhan pengembangan kompetensi dikali 100%',
    pembilang:
      'Jumlah ASN yang mengikuti pengembangan kompetensi fungsional, kepemimpinan dan prajabatan',
    penyebut: 'Rencana kebutuhan pengembangan kompetensi',
  },
};

export function getDefaultDetailFormulaInfo(
  _level: RenaksiLevelType,
  refId: string | undefined,
  indikatorNama: string,
  formula: RealisasiFormulaType
): DetailFormulaInfo {
  if (refId && EXCEL_DETAIL_FORMULA_MAP[refId]) {
    return EXCEL_DETAIL_FORMULA_MAP[refId];
  }
  if (formula === 'rata_rata_capaian') {
    return {
      detailFormula:
        'Jumlah persentase capaian komponen turunan aktif dibagi jumlah komponen turunan yang digunakan',
    };
  }
  if (formula === 'rasio_persentase') {
    return {
      detailFormula: `${indikatorNama} (Pembilang dibagi Penyebut dikali 100%)`,
      pembilang: 'Jumlah Realisasi / Terpenuhi',
      penyebut: 'Total Sasaran / Kebutuhan',
    };
  }
  return {
    detailFormula: indikatorNama || 'Input nilai tunggal per triwulan',
  };
}

/**
 * Membangun dataset mandiri untuk Renja Penetapan dan Renja Perubahan.
 * Secara default:
 * - Target & Pagu pada Renja Penetapan dan Renja Perubahan bernilai 0.
 * - Bidang (`bidangId: ''`) dan Pengampu (`pengampuNips: []`) masih kosong (belum ditentukan),
 *   karena pengampu ditentukan per indikator (1 indikator bisa diampu 1 atau lebih pegawai).
 */
export function buildInitialRenjaDatabase(
  programs: RenstraProgram[],
  _bidangList: MasterBidang[],
  _pegawaiList: MasterPegawai[],
  defaultZero = true
): RenjaDatabaseState {
  const penetapan: Record<string, RenjaSubkegiatanRecord> = {};
  const perubahan: Record<string, RenjaSubkegiatanRecord> = {};
  const metaPenetapan: Record<string, RenjaIndikatorMetaRecord> = {};
  const metaPerubahan: Record<string, RenjaIndikatorMetaRecord> = {};

  programs.forEach((prog) => {
    prog.indikatorList.forEach((ind) => {
      const indDefaultTipe = inferDefaultTipeIndikator(
        ind.satuan,
        'indikator_program',
        ind.id
      );
      const indDefaultFormula = detectDefaultRealisasiFormula(
        'indikator_program',
        ind.nama,
        ind.id
      );
      const indDefaultDetail = getDefaultDetailFormulaInfo(
        'indikator_program',
        ind.id,
        ind.nama,
        indDefaultFormula
      );

      RENSTRA_YEARS.forEach((yr) => {
        const indMetaKey = makeRenjaMetaKey(yr, 'indikator_program', ind.id);
        const baseIndTarget = defaultZero ? 0 : (ind.targets[yr] ?? 0);

        metaPenetapan[indMetaKey] = {
          key: indMetaKey,
          year: yr,
          level: 'indikator_program',
          refId: ind.id,
          target: baseIndTarget,
          satuan: ind.satuan,
          bidangId: '',
          pengampuNips: [],
          tipeIndikator: indDefaultTipe,
          formula: indDefaultFormula,
          detailFormula: indDefaultDetail.detailFormula,
          rasioLabelPembilang: indDefaultDetail.pembilang,
          rasioLabelPenyebut: indDefaultDetail.penyebut,
        };

        metaPerubahan[indMetaKey] = {
          key: indMetaKey,
          year: yr,
          level: 'indikator_program',
          refId: ind.id,
          target: 0,
          satuan: ind.satuan,
          bidangId: '',
          pengampuNips: [],
          tipeIndikator: indDefaultTipe,
          formula: indDefaultFormula,
          detailFormula: indDefaultDetail.detailFormula,
          rasioLabelPembilang: indDefaultDetail.pembilang,
          rasioLabelPenyebut: indDefaultDetail.penyebut,
        };
      });

      ind.kegiatans.forEach((keg) => {
        const kegDefaultTipe = inferDefaultTipeIndikator(
          keg.satuan,
          'kegiatan',
          keg.kode
        );
        const kegDefaultFormula = detectDefaultRealisasiFormula(
          'kegiatan',
          keg.indikator,
          keg.kode
        );
        const kegDefaultDetail = getDefaultDetailFormulaInfo(
          'kegiatan',
          keg.kode,
          keg.indikator,
          kegDefaultFormula
        );

        RENSTRA_YEARS.forEach((yr) => {
          const kegMetaKey = makeRenjaMetaKey(yr, 'kegiatan', keg.kode);
          const baseKegTarget = defaultZero ? 0 : (keg.targets[yr] ?? 0);

          metaPenetapan[kegMetaKey] = {
            key: kegMetaKey,
            year: yr,
            level: 'kegiatan',
            refId: keg.kode,
            target: baseKegTarget,
            satuan: keg.satuan,
            bidangId: '',
            pengampuNips: [],
            tipeIndikator: kegDefaultTipe,
            formula: kegDefaultFormula,
            detailFormula: kegDefaultDetail.detailFormula,
            rasioLabelPembilang: kegDefaultDetail.pembilang,
            rasioLabelPenyebut: kegDefaultDetail.penyebut,
          };

          metaPerubahan[kegMetaKey] = {
            key: kegMetaKey,
            year: yr,
            level: 'kegiatan',
            refId: keg.kode,
            target: 0,
            satuan: keg.satuan,
            bidangId: '',
            pengampuNips: [],
            tipeIndikator: kegDefaultTipe,
            formula: kegDefaultFormula,
            detailFormula: kegDefaultDetail.detailFormula,
            rasioLabelPembilang: kegDefaultDetail.pembilang,
            rasioLabelPenyebut: kegDefaultDetail.penyebut,
          };
        });

        keg.subkegiatans.forEach((sub) => {
          const subDefaultTipe = inferDefaultTipeIndikator(
            sub.satuan,
            'subkegiatan',
            sub.kode
          );
          const subDefaultFormula = detectDefaultRealisasiFormula(
            'subkegiatan',
            sub.indikator,
            sub.kode
          );
          const subDefaultDetail = getDefaultDetailFormulaInfo(
            'subkegiatan',
            sub.kode,
            sub.indikator,
            subDefaultFormula
          );

          RENSTRA_YEARS.forEach((yr) => {
            const key = makeRenjaRecordKey(yr, sub.kode);
            const baseTarget = defaultZero ? 0 : (sub.targets[yr] ?? 0);
            const basePagu = defaultZero ? 0 : (sub.pagu[yr] || 0);

            penetapan[key] = {
              key,
              year: yr,
              subkegiatanKode: sub.kode,
              nama: sub.nama,
              outputSubkegiatan: sub.outcomeOutput || sub.indikator,
              indikator: sub.indikator,
              satuan: sub.satuan,
              target: baseTarget,
              pagu: basePagu,
              sumberDana: 'DAU',
              bidangId: '',
              pengampuNip: '',
              pengampuNips: [],
              tipeIndikator: subDefaultTipe,
              formula: subDefaultFormula,
              detailFormula: subDefaultDetail.detailFormula,
              rasioLabelPembilang: subDefaultDetail.pembilang,
              rasioLabelPenyebut: subDefaultDetail.penyebut,
              catatan: '',
            };

            perubahan[key] = {
              key,
              year: yr,
              subkegiatanKode: sub.kode,
              nama: sub.nama,
              outputSubkegiatan: sub.outcomeOutput || sub.indikator,
              indikator: sub.indikator,
              satuan: sub.satuan,
              target: 0,
              pagu: 0,
              sumberDana: 'DAU',
              bidangId: '',
              pengampuNip: '',
              pengampuNips: [],
              tipeIndikator: subDefaultTipe,
              formula: subDefaultFormula,
              detailFormula: subDefaultDetail.detailFormula,
              rasioLabelPembilang: subDefaultDetail.pembilang,
              rasioLabelPenyebut: subDefaultDetail.penyebut,
              catatan: '',
            };
          });
        });
      });
    });
  });

  return {
    version: 4,
    lastUpdated: new Date().toISOString(),
    penetapan,
    perubahan,
    metaPenetapan,
    metaPerubahan,
  };
}

function mergeSubMapWithDefaults(
  initialMap: Record<string, RenjaSubkegiatanRecord>,
  storedMap?: Record<string, RenjaSubkegiatanRecord>
): Record<string, RenjaSubkegiatanRecord> {
  const merged = { ...initialMap, ...(storedMap || {}) };
  Object.keys(initialMap).forEach((k) => {
    const def = initialMap[k];
    const cur = merged[k];
    if (!cur) return;
    const shouldUpgradeTipe =
      (!cur.tipeIndikator || cur.tipeIndikator === 'akumulatif') &&
      def.tipeIndikator &&
      def.tipeIndikator !== 'akumulatif';
    const nextDetail =
      cur.detailFormula !== undefined ? cur.detailFormula : def.detailFormula;
    const nextPembilang =
      cur.rasioLabelPembilang !== undefined
        ? cur.rasioLabelPembilang
        : def.rasioLabelPembilang;
    const nextPenyebut =
      cur.rasioLabelPenyebut !== undefined
        ? cur.rasioLabelPenyebut
        : def.rasioLabelPenyebut;
    if (
      shouldUpgradeTipe ||
      nextDetail !== cur.detailFormula ||
      nextPembilang !== cur.rasioLabelPembilang ||
      nextPenyebut !== cur.rasioLabelPenyebut
    ) {
      merged[k] = {
        ...cur,
        tipeIndikator: shouldUpgradeTipe ? def.tipeIndikator : cur.tipeIndikator,
        detailFormula: nextDetail,
        rasioLabelPembilang: nextPembilang,
        rasioLabelPenyebut: nextPenyebut,
      };
    }
  });
  return merged;
}

function mergeMetaMapWithDefaults(
  initialMap: Record<string, RenjaIndikatorMetaRecord>,
  storedMap?: Record<string, RenjaIndikatorMetaRecord>
): Record<string, RenjaIndikatorMetaRecord> {
  const merged = { ...initialMap, ...(storedMap || {}) };
  Object.keys(initialMap).forEach((k) => {
    const def = initialMap[k];
    const cur = merged[k];
    if (!cur) return;
    const isOldFormulaPlaceholder =
      (!cur.formula || cur.formula === 'nilai_tunggal') &&
      def.formula &&
      def.formula !== 'nilai_tunggal';
    const isOldTipePlaceholder =
      (!cur.tipeIndikator || cur.tipeIndikator === 'akumulatif') &&
      def.tipeIndikator &&
      def.tipeIndikator !== 'akumulatif';
    const nextDetail =
      cur.detailFormula !== undefined ? cur.detailFormula : def.detailFormula;
    const nextPembilang =
      cur.rasioLabelPembilang !== undefined
        ? cur.rasioLabelPembilang
        : def.rasioLabelPembilang;
    const nextPenyebut =
      cur.rasioLabelPenyebut !== undefined
        ? cur.rasioLabelPenyebut
        : def.rasioLabelPenyebut;
    if (
      isOldFormulaPlaceholder ||
      isOldTipePlaceholder ||
      nextDetail !== cur.detailFormula ||
      nextPembilang !== cur.rasioLabelPembilang ||
      nextPenyebut !== cur.rasioLabelPenyebut
    ) {
      merged[k] = {
        ...cur,
        formula: isOldFormulaPlaceholder ? def.formula : cur.formula,
        tipeIndikator: isOldTipePlaceholder
          ? def.tipeIndikator
          : cur.tipeIndikator,
        detailFormula: nextDetail,
        rasioLabelPembilang: nextPembilang,
        rasioLabelPenyebut: nextPenyebut,
      };
    }
  });
  return merged;
}

export function saveRenjaToStorage(state: RenjaDatabaseState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(RENJA_STORAGE_KEY, JSON.stringify(state));
    void saveToDiskDatabase({ renjaState: state });
  } catch (e) {
    console.error('Gagal menyimpan data Renja ke local storage', e);
  }
}

export function loadRenjaFromStorage(
  programs: RenstraProgram[],
  bidangList: MasterBidang[],
  pegawaiList: MasterPegawai[]
): RenjaDatabaseState {
  const initial = buildInitialRenjaDatabase(programs, bidangList, pegawaiList, true);
  if (typeof window === 'undefined') return initial;

  try {
    const raw = localStorage.getItem(RENJA_STORAGE_KEY);
    if (!raw) {
      saveRenjaToStorage(initial);
      return initial;
    }

    const parsed = JSON.parse(raw) as RenjaDatabaseState;
    if (parsed && parsed.version === 4 && parsed.penetapan && parsed.perubahan) {
      return {
        version: 4,
        lastUpdated: parsed.lastUpdated || new Date().toISOString(),
        penetapan: mergeSubMapWithDefaults(initial.penetapan, parsed.penetapan),
        perubahan: mergeSubMapWithDefaults(initial.perubahan, parsed.perubahan),
        metaPenetapan: mergeMetaMapWithDefaults(
          initial.metaPenetapan || {},
          parsed.metaPenetapan
        ),
        metaPerubahan: mergeMetaMapWithDefaults(
          initial.metaPerubahan || {},
          parsed.metaPerubahan
        ),
      };
    }
  } catch (e) {
    console.warn('Gagal membaca data Renja dari localStorage, membuat ulang default', e);
  }

  saveRenjaToStorage(initial);
  return initial;
}

export function resetRenjaStorage(
  programs: RenstraProgram[],
  bidangList: MasterBidang[],
  pegawaiList: MasterPegawai[],
  defaultZero = true
): RenjaDatabaseState {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(RENJA_STORAGE_KEY);
    } catch (e) {
      console.error('Gagal menghapus data Renja dari localStorage', e);
    }
  }
  const fresh = buildInitialRenjaDatabase(programs, bidangList, pegawaiList, defaultZero);
  saveRenjaToStorage(fresh);
  return fresh;
}
