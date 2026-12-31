/**
 * Model Data Cascading Renstra Berjenjang (Pohon Kinerja Renstra 2025-2030)
 * Sesuai Permendagri 86/2017 & PermenPAN-RB No. 89/2021 tentang Penjenjangan Kinerja.
 * 
 * Hubungan Hierarki (Tanpa Urusan):
 * Program (Outcome)
 *   └── Indikator Program (Kinerja Utama Program)
 *         └── Kegiatan (Output) yang membawahi indikator tersebut
 *               └── Indikator Kegiatan
 *                     └── Subkegiatan (Aktivitas & Belanja)
 *                           └── Indikator Subkegiatan & Pagu 2025-2030
 */

export type RenstraHierarchyLevel =
  | 'tujuan'
  | 'indikator_tujuan'
  | 'sasaran'
  | 'indikator_sasaran'
  | 'program'
  | 'indikator_program'
  | 'kegiatan'
  | 'subkegiatan';

export interface YearProjectionValue {
  target: number | string;
  pagu: number; // in IDR (Rupiah)
}

export interface RenstraSubkegiatan {
  id: string;
  kode: string;
  nama: string;
  outcomeOutput: string;
  indikator: string;
  satuan: string;
  parentKegiatanKode: string;
  baseline2024: {
    target: number | string;
    pagu?: number;
  };
  targets: Record<number, number | string>; // 2025..2030 (Penetapan)
  pagu: Record<number, number>; // 2025..2030 (Penetapan - hanya disematkan pada subkegiatan)
  targetsPerubahan?: Record<number, number | string>; // 2025..2030 (Perubahan)
  paguPerubahan?: Record<number, number>; // 2025..2030 (Perubahan)
  catatanPerubahan?: Record<number, string>; // Catatan pergeseran per tahun
  bidangId?: string;
  pptkNip?: string;
}

export interface RenstraKegiatan {
  id: string;
  kode: string;
  nama: string;
  outcomeOutput: string;
  indikator: string;
  satuan: string;
  parentProgramKode: string;
  parentIndikatorProgramId: string; // ID Indikator Program yang membawahinya
  parentIndikatorProgramNama?: string;
  baseline2024: {
    target: number | string;
    pagu?: number;
  };
  targets: Record<number, number | string>;
  pagu: Record<number, number>; // Hasil akumulasi dari seluruh subkegiatan di bawahnya
  subkegiatans: RenstraSubkegiatan[];
}

export interface RenstraIndikatorProgram {
  id: string;
  programKode: string;
  nama: string;
  satuan: string;
  baseline2024: number | string;
  targets: Record<number, number | string>;
  pagu: Record<number, number>; // Hasil akumulasi dari seluruh kegiatan di bawah indikator ini
  kegiatans: RenstraKegiatan[]; // Kegiatan-kegiatan yang dibawahi oleh indikator ini
}

export interface RenstraProgram {
  id: string;
  kode: string;
  nama: string;
  outcome: string;
  pagu: Record<number, number>; // Hasil akumulasi total seluruh kegiatan di program ini
  indikatorList: RenstraIndikatorProgram[]; // Multi-indikator per program
}

export interface FlattenedCascadingItem {
  id: string;
  kode: string;
  level: RenstraHierarchyLevel;
  parentKode?: string;
  nama: string;
  outcomeOutput?: string;
  indikator: string;
  satuan: string;
  baseline2024: number | string;
  targets: Record<number, number | string>;
  pagu: Record<number, number>;
  isPaguAccumulated: boolean;
  kegiatanCount?: number;
  subkegiatanCount?: number;
  parentIndikatorNama?: string;
  parentProgramNama?: string;
  isIKU?: boolean;
  programKodes?: string[];
}

export interface RenstraIndikatorSasaran {
  id: string;
  level: 'indikator_sasaran';
  sasaranKode: string;
  sasaranNama: string;
  nama: string;
  satuan: string;
  isIKU: boolean;
  baseline2024: number | string;
  targets: Record<number, number | string>;
  pagu: Record<number, number>;
  programKodes: string[];
}

export interface RenstraSasaran {
  id: string;
  level: 'sasaran';
  kode: string;
  nama: string;
  parentTujuanKode: string;
  parentIndikatorTujuanId: string;
  parentIndikatorTujuanNama?: string;
  indikatorList: RenstraIndikatorSasaran[];
  pagu: Record<number, number>;
}

export interface RenstraIndikatorTujuan {
  id: string;
  level: 'indikator_tujuan';
  tujuanKode: string;
  tujuanNama: string;
  nama: string;
  satuan: string;
  baseline2024: number | string;
  targets: Record<number, number | string>;
  pagu: Record<number, number>;
  sasarans: RenstraSasaran[];
}

export interface RenstraTujuan {
  id: string;
  level: 'tujuan';
  kode: string;
  nama: string;
  deskripsi?: string;
  indikatorList: RenstraIndikatorTujuan[];
  pagu: Record<number, number>;
}

export interface RenstraPeriodArchive {
  id: string; // e.g. '2026-2030', '2031-2035'
  startYear: number;
  endYear: number;
  baselineYear: number;
  label: string;
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
}

export interface RenstraDatabaseState {
  version: number;
  skpdName: string;
  skpdCode: string;
  periode: string; // e.g. '2026-2030'
  startYear?: number;
  endYear?: number;
  baselineYear?: number;
  activePeriodId?: string;
  periods?: RenstraPeriodArchive[];
  lastUpdated: string;
  tujuans?: RenstraTujuan[];
  programs: RenstraProgram[];
}

export type RenjaTahapanType = 'Penetapan' | 'Perubahan';

/**
 * Entri Mandiri Renja (Terpisah antara Renja Penetapan dan Renja Perubahan)
 * Setiap tahapan memiliki Pengampu, Bidang, Target, Output, dan Pagu masing-masing
 * sehingga perubahan pada Renja Perubahan tidak mengubah Renja Penetapan maupun Data Renstra.
 */
export interface RenjaSubkegiatanRecord {
  key: string; // `${year}__${subkegiatanKode}`
  year: number;
  subkegiatanKode: string;
  nama: string;
  outputSubkegiatan: string;
  indikator: string;
  satuan: string;
  target: number | string;
  pagu: number;
  sumberDana?: string; // Sumber dana dipisahkan koma, mis. 'DAU' atau 'DAU, PAD'
  bidangId: string; // Default '' (kosong)
  pengampuNip: string; // Primary NIP (atau '' jika kosong)
  pengampuNips?: string[]; // 1 atau lebih NIP pegawai pengampu indikator subkegiatan
  tipeIndikator?: RenaksiTipeIndikator; // Akumulatif / Data Terakhir / Angka Terbanyak
  formula?: RealisasiFormulaType; // Nilai Tunggal / Rata-rata / Rasio / Khusus
  detailFormula?: string; // Penjelasan teknis formula capaian indikator (dikelola di Renja)
  tipeCapaian?: string; // Mis. 'Semakin Tinggi Semakin Baik' / 'Semakin Rendah Semakin Baik' (untuk Dokumen PK)
  sumberData?: string; // Mis. 'BKPSDM', 'Badan Kepegawaian Negara', 'Inspektorat Daerah' (untuk Dokumen PK)
  rasioLabelPembilang?: string; // Nama komponen Pembilang (khusus Rasio Persentase)
  rasioLabelPenyebut?: string; // Nama komponen Penyebut (khusus Rasio Persentase)
  isActive?: boolean; // Status keaktifan mandiri (level atas tidak otomatis nonaktif jika sub nonaktif)
  catatan?: string;
  updatedAt?: string;
  updatedBy?: string;
}

/**
 * Data Target & Multi-Pengampu per Indikator pada level Program dan Kegiatan di Renja
 * (1 Indikator dapat diampu oleh 1 atau lebih pegawai; 1 Program dapat memiliki beberapa indikator dengan pengampu berbeda)
 */
export interface RenjaIndikatorMetaRecord {
  key: string; // `${year}__${level}__${refId}`
  year: number;
  level:
    | 'indikator_tujuan'
    | 'indikator_sasaran'
    | 'indikator_program'
    | 'kegiatan';
  refId: string; // indikator.id atau kegiatan.kode
  target: number | string;
  satuan?: string; // Satuan indikator (bisa disesuaikan jika berubah di Renja)
  bidangId: string; // Default '' (kosong)
  pengampuNips: string[]; // Daftar NIP pengampu (bisa >1 pegawai, default [])
  tipeIndikator?: RenaksiTipeIndikator; // Akumulatif / Data Terakhir / Angka Terbanyak
  formula?: RealisasiFormulaType; // Nilai Tunggal / Rata-rata / Rasio / Khusus
  detailFormula?: string; // Penjelasan teknis formula capaian indikator (dikelola di Renja)
  tipeCapaian?: string; // Mis. 'Semakin Tinggi Semakin Baik' (untuk Dokumen PK)
  sumberData?: string; // Mis. 'BKPSDM', 'Badan Kepegawaian Negara' (untuk Dokumen PK)
  rasioLabelPembilang?: string; // Nama komponen Pembilang (khusus Rasio Persentase)
  rasioLabelPenyebut?: string; // Nama komponen Penyebut (khusus Rasio Persentase)
  isActive?: boolean; // Status keaktifan mandiri meski pagu di bawahnya Rp 0
  updatedAt?: string;
  updatedBy?: string;
}

export interface RenjaDatabaseState {
  version: number;
  lastUpdated: string;
  penetapan: Record<string, RenjaSubkegiatanRecord>;
  perubahan: Record<string, RenjaSubkegiatanRecord>;
  metaPenetapan?: Record<string, RenjaIndikatorMetaRecord>;
  metaPerubahan?: Record<string, RenjaIndikatorMetaRecord>;
}

export interface YearPeriodeAccess {
  penetapanAktif: boolean;
  perubahanAktif: boolean;
  renaksiTargetAktif?: boolean; // Kunci input Target Renaksi triwulanan per tahun
  twAktif?: [boolean, boolean, boolean, boolean]; // Kunci input per Triwulan: [TW I, TW II, TW III, TW IV]
  pkDefaultTanggalIso?: string; // Tanggal laporan default Dokumen PK dari Admin (YYYY-MM-DD)
  lkjDefaultTanggalIso?: Partial<
    Record<'tw1' | 'tw2' | 'tw3' | 'tw4' | 'tahunan', string>
  >; // Tanggal laporan default Dokumen LKj per periode dari Admin (YYYY-MM-DD)
}

export interface PeriodeSettingsState {
  version: number;
  lastUpdated: string;
  renstraAktif: boolean; // Apakah dokumen Renstra 2025-2030 sedang aktif (bisa diedit)
  tahunRenja: Record<number, YearPeriodeAccess>; // Pengaturan aktif/terkunci per tahun (2025-2030)
}

export type RenaksiTipeIndikator =
  | 'akumulatif'
  | 'data_terakhir'
  | 'angka_terbanyak';

export type RenaksiLevelType =
  | 'subkegiatan'
  | 'kegiatan'
  | 'indikator_program'
  | 'indikator_sasaran'
  | 'indikator_tujuan';

export interface RenaksiRecord {
  key: string; // `${year}__${level}__${refId}`
  year: number;
  level: RenaksiLevelType;
  refId: string; // subkegiatan.kode, kegiatan.kode, atau indikatorProgram.id
  tipeIndikator: RenaksiTipeIndikator;
  tw1: number;
  tw2: number;
  tw3: number;
  tw4: number;
  catatan?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface RenaksiDatabaseState {
  version: number;
  lastUpdated: string;
  penetapan: Record<string, RenaksiRecord>;
  perubahan: Record<string, RenaksiRecord>;
}

export type AngkasDisplayMode =
  | 'per_bulan'
  | 'semester'
  | 'pada_tw'
  | 'sd_tw';

export interface AngkasRecord {
  key: string; // `${year}__${subkegiatanKode}`
  year: number;
  subkegiatanKode: string;
  nama: string;
  months: number[]; // Panjang 12: [Jan, Feb, Mar, Apr, Mei, Jun, Jul, Agu, Sep, Okt, Nov, Des]
  total: number; // Jumlah Jan..Des
  catatan?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface AngkasDatabaseState {
  version: number;
  lastUpdated: string;
  penetapan: Record<string, AngkasRecord>;
  perubahan: Record<string, AngkasRecord>;
}

export type RealisasiSubMenuTab = 'kinerja' | 'anggaran';

export type RealisasiFormulaType =
  | 'nilai_tunggal'
  | 'rata_rata_capaian'
  | 'rasio_persentase'
  | 'khusus_keselarasan'
  | 'khusus_adm_keuangan';

export interface RealisasiKomponenManualItem {
  id: string;
  nama: string;
  satuan: string;
  targetTw: (number | null)[]; // [TW1, TW2, TW3, TW4]
  realTw: (number | null)[]; // [TW1, TW2, TW3, TW4]
}

export interface RealisasiRasioPeriodInput {
  pembilang: number | null;
  penyebut: number | null;
}

export interface RealisasiKhususKomponenConfig {
  id: string;
  label: string;
  sourceType: 'tree_node' | 'manual';
  targetLevel?: RenaksiLevelType;
  targetRefIds?: string[];
  bobot: number;
  enabled: boolean;
  manualTargetTw?: (number | null)[]; // [TW1, TW2, TW3, TW4]
  manualRealTw?: (number | null)[]; // [TW1, TW2, TW3, TW4]
}

export interface KeselarasanDpaPeriodInput {
  dpaTahunN?: number | null;
  sesuaiRenstraTahunN?: number | null;
  dpaTahunN1?: number | null;
  sesuaiRenstraTahunN1?: number | null;
}

export interface RealisasiKinerjaRecord {
  key: string; // `${year}__${level}__${refId}`
  year: number;
  level: RenaksiLevelType;
  refId: string;
  formula: RealisasiFormulaType;
  tipeIndikatorOverride?: RenaksiTipeIndikator;
  // Nilai Tunggal
  nilaiTunggalTw?: (number | null)[]; // [TW1, TW2, TW3, TW4]
  // Rata-rata Capaian
  rataRataSource?: 'otomatis_turunan' | 'komponen_manual';
  rataRataCap100?: boolean;
  rataRataIgnoreZeroTarget?: boolean;
  rataRataKomponen?: RealisasiKomponenManualItem[];
  // Rasio Persentase
  rasioLabelPembilang?: string;
  rasioLabelPenyebut?: string;
  rasioPengali?: number; // Default 100
  rasioModeSdTw?: 'mengikuti_tipe_renaksi' | 'kumulatif_pembilang_penyebut';
  rasioTw?: RealisasiRasioPeriodInput[]; // [TW1, TW2, TW3, TW4]
  // Formula Khusus (Keselarasan Perencanaan/Evaluasi/Keuangan & Administrasi Keuangan)
  khususCap100?: boolean;
  khususIgnoreZeroTarget?: boolean;
  khususKomponen?: RealisasiKhususKomponenConfig[];
  keselarasanDpaConfig?: KeselarasanDpaPeriodInput;
  keselarasanDpaTw?: [
    KeselarasanDpaPeriodInput,
    KeselarasanDpaPeriodInput,
    KeselarasanDpaPeriodInput,
    KeselarasanDpaPeriodInput,
  ];
  catatan?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface RealisasiBelanjaItem {
  id: string;
  year: number;
  month: number; // 1..12
  kodeProgram: string;
  namaProgram: string;
  kodeKegiatan: string;
  namaKegiatan: string;
  kodeSubkegiatan: string;
  namaSubkegiatan: string;
  kodeRekening: string;
  namaRekening: string;
  nomorDokumen: string;
  jenisDokumen: string;
  jenisTransaksi: string;
  tanggalDokumen: string;
  keteranganDokumen: string;
  nilaiRealisasi: number;
  nilaiSetoran: number;
  nilaiNetto: number; // nilaiRealisasi - nilaiSetoran
  tahapanApbd: string;
  nomorSp2d: string;
  tanggalSp2d: string;
  nilaiSp2d: number;
}

export interface RealisasiAnggaranBulanRecord {
  key: string; // `${year}__${String(month).padStart(2, '0')}`
  year: number;
  month: number; // 1..12
  fileName: string;
  importedAt: string;
  items: RealisasiBelanjaItem[];
}

export interface RealisasiDatabaseState {
  version: number;
  lastUpdated: string;
  kinerjaPenetapan: Record<string, RealisasiKinerjaRecord>;
  kinerjaPerubahan: Record<string, RealisasiKinerjaRecord>;
  anggaranBulanan?: Record<string, RealisasiAnggaranBulanRecord>;
}

export type UraianTugasJenis = 'individu' | 'tim';
export type UraianTugasRealisasiMode = 'sama_semua' | 'beda_per_anggota';
export type P3kpwPeriodeType = 'jan_sep' | 'okt_des';
export type UraianTugasPeriodeMode = 'reguler' | 'p3kpw' | 'p3kpw_lintas_tahun';
export type UraianTugasStartQuarter = 2 | 3 | 4;

/**
 * Uraian Tugas & Uraian Tugas Tim Kerja di luar Pohon Kinerja
 * Memiliki target tahunan & target TW I-IV (tanpa pagu anggaran).
 * Non-P3KPW mendukung tahapan Penetapan & Perubahan.
 * Khusus P3KPW selalu berstatus PK Penetapan dengan periode dalam tahun yang sama (JAN - SEP atau OKT - DES).
 */
export interface UraianTugasRecord {
  id: string;
  year: number;
  tahapan?: RenjaTahapanType;
  periodeMode?: UraianTugasPeriodeMode;
  p3kpwPeriode?: P3kpwPeriodeType;
  lintasTahunStartQuarter?: UraianTugasStartQuarter;
  urutan?: number;
  jenis: UraianTugasJenis;
  namaTim?: string;
  bidangId: string;
  pengampuNips: string[];
  uraianTugas: string;
  indikator: string;
  satuan: string;
  tipeIndikator: RenaksiTipeIndikator;
  targetTahunan: number;
  targetTw: [number, number, number, number];
  realisasiMode: UraianTugasRealisasiMode;
  realisasiBersamaTw: [
    number | null,
    number | null,
    number | null,
    number | null,
  ];
  realisasiPerAnggotaTw?: Record<
    string,
    [number | null, number | null, number | null, number | null]
  >;
  isActive: boolean;
  catatan?: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface UraianTugasDatabaseState {
  version: number;
  lastUpdated: string;
  items: UraianTugasRecord[];
}

export type LkjPeriodeType = 'tw1' | 'tw2' | 'tw3' | 'tw4' | 'tahunan';

export type SignatureAlignType = 'center' | 'left';

/**
 * Isian narasi persisten Dokumen Laporan Kinerja (LKj) per pegawai, tahun, dan periode.
 */
export interface LkjNarrativeRecord {
  key: string; // `${year}__${periode}__${normalizedNip}`
  year: number;
  periode: LkjPeriodeType;
  pegawaiNip: string;
  tugasPokokFungsi?: string;
  faktorPendukung?: string;
  faktorPenghambat?: string;
  upayaTindakLanjut?: string;
  alasanEfisiensi?: string;
  rekomendasi?: string;
  tanggalIso?: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface LkjDatabaseState {
  version: number;
  lastUpdated: string;
  records: Record<string, LkjNarrativeRecord>;
}

export type PegawaiMonitoringStatus =
  | 'draf'
  | 'selesai_input'
  | 'terverifikasi';

export type MonitoringQuarter = 1 | 2 | 3 | 4;

/**
 * Status monitoring & verifikasi input pegawai per tahun dan triwulan.
 * - draf: pegawai dapat mengisi/mengubah data, belum boleh unduh dokumen
 * - selesai_input: pegawai sudah selesai input, menunggu verifikasi admin (input dikunci)
 * - terverifikasi: admin telah menyetujui (input dikunci, pegawai dapat unduh dokumen)
 */
export interface PegawaiMonitoringRecord {
  key: string; // `${year}__${tw}__${normalizedNip}`
  year: number;
  tw: MonitoringQuarter;
  pegawaiNip: string;
  status: PegawaiMonitoringStatus;
  catatan?: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface PegawaiMonitoringState {
  version: number;
  lastUpdated: string;
  records: Record<string, PegawaiMonitoringRecord>;
}



