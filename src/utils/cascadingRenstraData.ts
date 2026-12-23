import type {
  FlattenedCascadingItem,
  RenstraDatabaseState,
  RenstraIndikatorProgram,
  RenstraIndikatorSasaran,
  RenstraIndikatorTujuan,
  RenstraKegiatan,
  RenstraPeriodArchive,
  RenstraProgram,
  RenstraSasaran,
  RenstraSubkegiatan,
  RenstraTujuan,
} from '../types/renstra.ts';

export const CASCADING_STORAGE_KEY = 'sim_cascading_renstra_v2';
export const RENSTRA_YEARS = [2025, 2026, 2027, 2028, 2029, 2030] as const;
export const RENSTRA_PLAN_YEARS = [2026, 2027, 2028, 2029, 2030] as const;

export function buildFiveYearRange(startYear: number): number[] {
  const s = Math.max(2000, Math.min(2100, Math.floor(startYear)));
  return [s, s + 1, s + 2, s + 3, s + 4];
}

export function buildRenstraYearsWithBaseline(
  startYear: number,
  endYear: number,
  baselineYear?: number
): number[] {
  const base = baselineYear ?? startYear - 1;
  const out: number[] = [];
  if (base < startYear) out.push(base);
  for (let y = startYear; y <= endYear; y++) {
    out.push(y);
  }
  return out;
}

export interface ActiveRenstraPeriodMeta {
  id: string;
  startYear: number;
  endYear: number;
  baselineYear: number;
  prevBaselineYear: number;
  planYears: number[];
  allYears: number[];
  label: string;
}

export function parsePeriodeRange(periode?: string): {
  startYear: number;
  endYear: number;
} {
  const match = String(periode || '').match(/(\d{4})\s*-\s*(\d{4})/);
  if (match) {
    const a = Number(match[1]);
    const b = Number(match[2]);
    if (a >= 2000 && b >= a && b - a <= 9) {
      return { startYear: a, endYear: b };
    }
  }
  return { startYear: 2026, endYear: 2030 };
}

export function getActiveRenstraPeriodMeta(
  state?: RenstraDatabaseState | null
): ActiveRenstraPeriodMeta {
  const parsed = parsePeriodeRange(state?.periode);
  const startYear = state?.startYear ?? parsed.startYear;
  const endYear = state?.endYear ?? startYear + 4;
  const baselineYear = state?.baselineYear ?? startYear - 1;
  const prevBaselineYear = baselineYear - 1;
  const planYears: number[] = [];
  for (let y = startYear; y <= endYear; y++) planYears.push(y);
  const allYears = buildRenstraYearsWithBaseline(startYear, endYear, baselineYear);
  const id = state?.activePeriodId || `${startYear}-${endYear}`;
  return {
    id,
    startYear,
    endYear,
    baselineYear,
    prevBaselineYear,
    planYears,
    allYears,
    label: `${startYear}-${endYear}`,
  };
}

/**
 * Raw Cascading Data extracted directly from official document:
 * /public/assets/aistudio/Data_Renstra_d8e6ff14
 * 
 * Sesuai prinsip Penjenjangan Kinerja (Tanpa Urusan):
 * Program -> Indikator Program -> Kegiatan -> Indikator Kegiatan -> Subkegiatan
 */
export const INITIAL_TUJUAN_DATA: RenstraTujuan[] = [
  {
    id: 'tuj-01',
    level: 'tujuan',
    kode: 'T.01',
    nama: 'Meningkatkan kualitas manajemen ASN dalam rangka peningkatan kualitas layanan publik',
    deskripsi: 'Tujuan Perangkat Daerah BKPSDM Periode 2025-2030',
    pagu: { 2025: 0, 2026: 0, 2027: 0, 2028: 0, 2029: 0, 2030: 0 },
    indikatorList: [
      {
        id: 'ind-tuj-01-1',
        level: 'indikator_tujuan',
        tujuanKode: 'T.01',
        tujuanNama:
          'Meningkatkan kualitas manajemen ASN dalam rangka peningkatan kualitas layanan publik',
        nama: 'Indeks Sistem Manajemen Aparatur Sipil Negara (Merit Sistem)',
        satuan: 'Indeks',
        baseline2024: 0.81,
        targets: {
          2025: 0.81,
          2026: 0.82,
          2027: 0.82,
          2028: 0.84,
          2029: 0.84,
          2030: 0.85,
        },
        pagu: { 2025: 0, 2026: 0, 2027: 0, 2028: 0, 2029: 0, 2030: 0 },
        sasarans: [
          {
            id: 'sas-01',
            level: 'sasaran',
            kode: 'S.01',
            nama: 'Meningkatnya tata kelola manajemen ASN',
            parentTujuanKode: 'T.01',
            parentIndikatorTujuanId: 'ind-tuj-01-1',
            parentIndikatorTujuanNama:
              'Indeks Sistem Manajemen Aparatur Sipil Negara (Merit Sistem)',
            pagu: { 2025: 0, 2026: 0, 2027: 0, 2028: 0, 2029: 0, 2030: 0 },
            indikatorList: [
              {
                id: 'ind-sas-01-1',
                level: 'indikator_sasaran',
                sasaranKode: 'S.01',
                sasaranNama: 'Meningkatnya tata kelola manajemen ASN',
                nama: 'Rata-rata skor nilai merit sistem komponen manajemen ASN',
                satuan: 'Skor',
                isIKU: true,
                baseline2024: 3.34,
                targets: {
                  2025: 3.34,
                  2026: 3.39,
                  2027: 3.39,
                  2028: 3.44,
                  2029: 3.44,
                  2030: 3.5,
                },
                pagu: { 2025: 0, 2026: 0, 2027: 0, 2028: 0, 2029: 0, 2030: 0 },
                programKodes: ['05.03.02'],
              },
            ],
          },
          {
            id: 'sas-02',
            level: 'sasaran',
            kode: 'S.02',
            nama: 'Meningkatnya kualitas pengembangan kompetensi ASN',
            parentTujuanKode: 'T.01',
            parentIndikatorTujuanId: 'ind-tuj-01-1',
            parentIndikatorTujuanNama:
              'Indeks Sistem Manajemen Aparatur Sipil Negara (Merit Sistem)',
            pagu: { 2025: 0, 2026: 0, 2027: 0, 2028: 0, 2029: 0, 2030: 0 },
            indikatorList: [
              {
                id: 'ind-sas-02-1',
                level: 'indikator_sasaran',
                sasaranKode: 'S.02',
                sasaranNama: 'Meningkatnya kualitas pengembangan kompetensi ASN',
                nama: 'Rata-rata skor nilai sistem merit komponen pengembangan kompetensi ASN',
                satuan: 'Skor',
                isIKU: true,
                baseline2024: 3.2,
                targets: {
                  2025: 3.2,
                  2026: 3.25,
                  2027: 3.25,
                  2028: 3.3,
                  2029: 3.3,
                  2030: 3.35,
                },
                pagu: { 2025: 0, 2026: 0, 2027: 0, 2028: 0, 2029: 0, 2030: 0 },
                programKodes: ['05.04.02'],
              },
            ],
          },
        ],
      },
      {
        id: 'ind-tuj-01-2',
        level: 'indikator_tujuan',
        tujuanKode: 'T.01',
        tujuanNama:
          'Meningkatkan kualitas manajemen ASN dalam rangka peningkatan kualitas layanan publik',
        nama: 'Indeks kepuasan masyarakat (IKM) OPD',
        satuan: 'Indeks',
        baseline2024: 99.28,
        targets: {
          2025: 99.38,
          2026: 99.48,
          2027: 99.58,
          2028: 99.68,
          2029: 99.78,
          2030: 99.88,
        },
        pagu: { 2025: 0, 2026: 0, 2027: 0, 2028: 0, 2029: 0, 2030: 0 },
        sasarans: [
          {
            id: 'sas-03',
            level: 'sasaran',
            kode: 'S.03',
            nama: 'Meningkatnya akuntabilitas kinerja Perangkat Daerah',
            parentTujuanKode: 'T.01',
            parentIndikatorTujuanId: 'ind-tuj-01-2',
            parentIndikatorTujuanNama: 'Indeks kepuasan masyarakat (IKM) OPD',
            pagu: { 2025: 0, 2026: 0, 2027: 0, 2028: 0, 2029: 0, 2030: 0 },
            indikatorList: [
              {
                id: 'ind-sas-03-1',
                level: 'indikator_sasaran',
                sasaranKode: 'S.03',
                sasaranNama: 'Meningkatnya akuntabilitas kinerja Perangkat Daerah',
                nama: 'Nilai SAKIP OPD',
                satuan: 'Nilai',
                isIKU: true,
                baseline2024: 83.2,
                targets: {
                  2025: 84,
                  2026: 84.02,
                  2027: 84.04,
                  2028: 84.06,
                  2029: 84.08,
                  2030: 85.1,
                },
                pagu: { 2025: 0, 2026: 0, 2027: 0, 2028: 0, 2029: 0, 2030: 0 },
                programKodes: ['5.03.01'],
              },
            ],
          },
        ],
      },
    ],
  },
];

export const INITIAL_PROGRAM_DATA: RenstraProgram[] = [
  {
    "id": "prog-5.03.01",
    "kode": "5.03.01",
    "nama": "Program Penunjang Urusan Pemerintahan Daerah Kabupaten/Kota",
    "outcome": "Meningkatnya kualitas tata kelola pemerintahan daerah",
    "pagu": {
      "2025": 0,
      "2026": 0,
      "2027": 0,
      "2028": 0,
      "2029": 0,
      "2030": 0
    },
    "indikatorList": [
      {
        "id": "ind-5.03.01-1",
        "programKode": "5.03.01",
        "nama": "Persentase keselarasan perencanaan, kinerja evaluasi dan kinerja keuangan perangkat daerah",
        "satuan": "Persen",
        "baseline2024": 100,
        "targets": {
          "2025": 100,
          "2026": 100,
          "2027": 100,
          "2028": 100,
          "2029": 100,
          "2030": 100
        },
        "pagu": {
          "2025": 0,
          "2026": 0,
          "2027": 0,
          "2028": 0,
          "2029": 0,
          "2030": 0
        },
        "kegiatans": [
          {
            "id": "keg-5.03.01.2.01",
            "kode": "5.03.01.2.01",
            "parentProgramKode": "5.03.01",
            "parentIndikatorProgramId": "ind-5.03.01-1",
            "parentIndikatorProgramNama": "Persentase keselarasan perencanaan, kinerja evaluasi dan kinerja keuangan perangkat daerah",
            "nama": "Perencanaan, Penganggaran, dan Evaluasi Kinerja Perangkat Daerah",
            "outcomeOutput": "Terlaksananya perencanaan, penganggaran, dan evaluasi kinerja perangkat daerah",
            "indikator": "Persentase ketercapaian perencanaan, penganggaran, dan evaluasi kinerja perangkat daerah",
            "satuan": "Persen",
            "baseline2024": {
              "target": 100
            },
            "targets": {
              "2025": 100,
              "2026": 100,
              "2027": 100,
              "2028": 100,
              "2029": 100,
              "2030": 100
            },
            "pagu": {
              "2025": 0,
              "2026": 0,
              "2027": 0,
              "2028": 0,
              "2029": 0,
              "2030": 0
            },
            "subkegiatans": [
              {
                "id": "sub-5.03.01.2.01.0001",
                "kode": "5.03.01.2.01.0001",
                "parentKegiatanKode": "5.03.01.2.01",
                "nama": "Penyusunan Dokumen Perencanaan Perangkat Daerah",
                "outcomeOutput": "Tersusunnya Dokumen Perencanaan Perangkat Daerah",
                "indikator": "Jumlah Dokumen Perencanaan Perangkat Daerah",
                "satuan": "Dokumen",
                "baseline2024": {
                  "target": 2
                },
                "targets": {
                  "2025": 3,
                  "2026": 2,
                  "2027": 2,
                  "2028": 2,
                  "2029": 2,
                  "2030": 2
                },
                "pagu": {
                  "2025": 0,
                  "2026": 1740000,
                  "2027": 3780000,
                  "2028": 3780000,
                  "2029": 3780000,
                  "2030": 3780000
                }
              },
              {
                "id": "sub-5.03.01.2.01.0002",
                "kode": "5.03.01.2.01.0002",
                "parentKegiatanKode": "5.03.01.2.01",
                "nama": "Koordinasi dan Penyusunan Dokumen RKA-SKPD",
                "outcomeOutput": "Tersedianya Dokumen RKA-SKPD dan Laporan Hasil Koordinasi Penyusunan Dokumen RKA-SKPD",
                "indikator": "Jumlah Dokumen RKA-SKPD dan Laporan Hasil Koordinasi Penyusunan Dokumen RKA-SKPD",
                "satuan": "Dokumen",
                "baseline2024": {
                  "target": 2
                },
                "targets": {
                  "2025": 2,
                  "2026": 2,
                  "2027": 2,
                  "2028": 2,
                  "2029": 2,
                  "2030": 2
                },
                "pagu": {
                  "2025": 0,
                  "2026": 2460000,
                  "2027": 3657000,
                  "2028": 3757000,
                  "2029": 3857000,
                  "2030": 3975000
                }
              },
              {
                "id": "sub-5.03.01.2.01.0007",
                "kode": "5.03.01.2.01.0007",
                "parentKegiatanKode": "5.03.01.2.01",
                "nama": "Evaluasi Kinerja Perangkat Daerah",
                "outcomeOutput": "Terlaksananya Evaluasi Kinerja Perangkat Daerah",
                "indikator": "Jumlah Laporan Evaluasi Kinerja Perangkat Daerah",
                "satuan": "Laporan",
                "baseline2024": {
                  "target": 15
                },
                "targets": {
                  "2025": 15,
                  "2026": 15,
                  "2027": 15,
                  "2028": 15,
                  "2029": 15,
                  "2030": 15
                },
                "pagu": {
                  "2025": 0,
                  "2026": 19955000,
                  "2027": 21190000,
                  "2028": 23190000,
                  "2029": 24190000,
                  "2030": 25190000
                }
              }
            ]
          },
          {
            "id": "keg-5.03.01.2.02",
            "kode": "5.03.01.2.02",
            "parentProgramKode": "5.03.01",
            "parentIndikatorProgramId": "ind-5.03.01-1",
            "parentIndikatorProgramNama": "Persentase keselarasan perencanaan, kinerja evaluasi dan kinerja keuangan perangkat daerah",
            "nama": "Administrasi Keuangan Perangkat Daerah",
            "outcomeOutput": "Terlaksananya administrasi keuangan perangkat daerah",
            "indikator": "Persentase ketercapaian administrasi keuangan perangkat daerah",
            "satuan": "Persen",
            "baseline2024": {
              "target": 100
            },
            "targets": {
              "2025": 100,
              "2026": 100,
              "2027": 100,
              "2028": 100,
              "2029": 100,
              "2030": 100
            },
            "pagu": {
              "2025": 0,
              "2026": 0,
              "2027": 0,
              "2028": 0,
              "2029": 0,
              "2030": 0
            },
            "subkegiatans": [
              {
                "id": "sub-5.03.01.2.02.0001",
                "kode": "5.03.01.2.02.0001",
                "parentKegiatanKode": "5.03.01.2.02",
                "nama": "Penyediaan Gaji dan Tunjangan ASN",
                "outcomeOutput": "Tersedianya Gaji dan Tunjangan ASN",
                "indikator": "Jumlah Orang yang Menerima Gaji dan Tunjangan ASN",
                "satuan": "Orang",
                "baseline2024": {
                  "target": 32
                },
                "targets": {
                  "2025": 28,
                  "2026": 29,
                  "2027": 29,
                  "2028": 29,
                  "2029": 29,
                  "2030": 29
                },
                "pagu": {
                  "2025": 0,
                  "2026": 3760019000,
                  "2027": 4257597000,
                  "2028": 4257597000,
                  "2029": 4257597000,
                  "2030": 4257597000
                }
              },
              {
                "id": "sub-5.03.01.2.02.0003",
                "kode": "5.03.01.2.02.0003",
                "parentKegiatanKode": "5.03.01.2.02",
                "nama": "Pelaksanaan Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD",
                "outcomeOutput": "Terlaksananya Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD",
                "indikator": "Jumlah Dokumen Penatausahaan dan Pengujian/ Verifikasi Keuangan SKPD",
                "satuan": "Dokumen",
                "baseline2024": {
                  "target": 12
                },
                "targets": {
                  "2025": 12,
                  "2026": 12,
                  "2027": 12,
                  "2028": 12,
                  "2029": 12,
                  "2030": 12
                },
                "pagu": {
                  "2025": 0,
                  "2026": 34800000,
                  "2027": 44286000,
                  "2028": 44500000,
                  "2029": 45000000,
                  "2030": 45500000
                }
              },
              {
                "id": "sub-5.03.01.2.02.0005",
                "kode": "5.03.01.2.02.0005",
                "parentKegiatanKode": "5.03.01.2.02",
                "nama": "Koordinasi dan Penyusunan Laporan Keuangan Akhir Tahun SKPD",
                "outcomeOutput": "Tersedianya Laporan Keuangan Akhir Tahun SKPD dan Laporan Hasil Koordinasi Penyusunan Laporan Keuangan Akhir Tahun SKPD",
                "indikator": "Jumlah Laporan Keuangan Akhir Tahun SKPD dan Laporan Hasil Koordinasi Penyusunan Laporan Keuangan Akhir Tahun SKPD",
                "satuan": "Laporan",
                "baseline2024": {
                  "target": 1
                },
                "targets": {
                  "2025": 1,
                  "2026": 1,
                  "2027": 1,
                  "2028": 1,
                  "2029": 1,
                  "2030": 1
                },
                "pagu": {
                  "2025": 0,
                  "2026": 1140000,
                  "2027": 1650000,
                  "2028": 1750000,
                  "2029": 1850000,
                  "2030": 1950000
                }
              }
            ]
          }
        ]
      },
      {
        "id": "ind-5.03.01-2",
        "programKode": "5.03.01",
        "nama": "Persentase ketersediaan layanan administrasi kepegawaian, administrasi umum dan jasa penunjang urusan pemerintah daerah",
        "satuan": "Persen",
        "baseline2024": 102,
        "targets": {
          "2025": 100,
          "2026": 100,
          "2027": 100,
          "2028": 100,
          "2029": 100,
          "2030": 100
        },
        "pagu": {
          "2025": 0,
          "2026": 0,
          "2027": 0,
          "2028": 0,
          "2029": 0,
          "2030": 0
        },
        "kegiatans": [
          {
            "id": "keg-5.03.01.2.05",
            "kode": "5.03.01.2.05",
            "parentProgramKode": "5.03.01",
            "parentIndikatorProgramId": "ind-5.03.01-2",
            "parentIndikatorProgramNama": "Persentase ketersediaan layanan administrasi kepegawaian, administrasi umum dan jasa penunjang urusan pemerintah daerah",
            "nama": "Administrasi Kepegawaian Perangkat Daerah",
            "outcomeOutput": "Tercapainya Administrasi Kepegawaian Perangkat Daerah",
            "indikator": "Persentase ketercapaian administrasi kepegawaian perangkat daerah",
            "satuan": "Persen",
            "baseline2024": {
              "target": 100
            },
            "targets": {
              "2025": 100,
              "2026": 100,
              "2027": 100,
              "2028": 100,
              "2029": 100,
              "2030": 100
            },
            "pagu": {
              "2025": 0,
              "2026": 0,
              "2027": 0,
              "2028": 0,
              "2029": 0,
              "2030": 0
            },
            "subkegiatans": [
              {
                "id": "sub-5.03.01.2.05.0002",
                "kode": "5.03.01.2.05.0002",
                "parentKegiatanKode": "5.03.01.2.05",
                "nama": "Pengadaan Pakaian Dinas beserta Atribut Kelengkapannya",
                "outcomeOutput": "Tersedianya Pakaian Dinas beserta Atribut Kelengkapan",
                "indikator": "Jumlah Paket Pakaian Dinas beserta Atribut Kelengkapan",
                "satuan": "Paket",
                "baseline2024": {
                  "target": 1
                },
                "targets": {
                  "2025": 1,
                  "2026": 1,
                  "2027": 1,
                  "2028": 1,
                  "2029": 1,
                  "2030": 1
                },
                "pagu": {
                  "2025": 0,
                  "2026": 5000000,
                  "2027": 9500000,
                  "2028": 5000000,
                  "2029": 5000000,
                  "2030": 5000000
                }
              }
            ]
          },
          {
            "id": "keg-5.03.01.2.06",
            "kode": "5.03.01.2.06",
            "parentProgramKode": "5.03.01",
            "parentIndikatorProgramId": "ind-5.03.01-2",
            "parentIndikatorProgramNama": "Persentase ketersediaan layanan administrasi kepegawaian, administrasi umum dan jasa penunjang urusan pemerintah daerah",
            "nama": "Administrasi Umum Perangkat Daerah",
            "outcomeOutput": "Tercapainya Administrasi Umum Perangkat Daerah",
            "indikator": "Persentase ketercapaian administrasi umum perangkat daerah",
            "satuan": "Persen",
            "baseline2024": {
              "target": 106
            },
            "targets": {
              "2025": 100,
              "2026": 100,
              "2027": 100,
              "2028": 100,
              "2029": 100,
              "2030": 100
            },
            "pagu": {
              "2025": 0,
              "2026": 0,
              "2027": 0,
              "2028": 0,
              "2029": 0,
              "2030": 0
            },
            "subkegiatans": [
              {
                "id": "sub-5.03.01.2.06.0001",
                "kode": "5.03.01.2.06.0001",
                "parentKegiatanKode": "5.03.01.2.06",
                "nama": "Penyediaan Komponen Instalasi Listrik/Penerangan Bangunan Kantor",
                "outcomeOutput": "Tersedianya Komponen Instalasi Listrik/Penerangan Bangunan Kantor",
                "indikator": "Jumlah Paket Komponen Instalasi Listrik/Penerangan Bangunan Kantor yang Disediakan",
                "satuan": "Paket",
                "baseline2024": {
                  "target": 4
                },
                "targets": {
                  "2025": 4,
                  "2026": 4,
                  "2027": 4,
                  "2028": 4,
                  "2029": 4,
                  "2030": 4
                },
                "pagu": {
                  "2025": 0,
                  "2026": 1194000,
                  "2027": 2500000,
                  "2028": 2500000,
                  "2029": 2750000,
                  "2030": 2750000
                }
              },
              {
                "id": "sub-5.03.01.2.06.0002",
                "kode": "5.03.01.2.06.0002",
                "parentKegiatanKode": "5.03.01.2.06",
                "nama": "Penyediaan Peralatan dan Perlengkapan Kantor",
                "outcomeOutput": "Tersedianya Peralatan dan Perlengkapan Kantor",
                "indikator": "Jumlah Paket Peralatan dan Perlengkapan Kantor yang Disediakan",
                "satuan": "Paket",
                "baseline2024": {
                  "target": 4
                },
                "targets": {
                  "2025": 4,
                  "2026": 4,
                  "2027": 4,
                  "2028": 4,
                  "2029": 4,
                  "2030": 4
                },
                "pagu": {
                  "2025": 0,
                  "2026": 20000000,
                  "2027": 32000000,
                  "2028": 32000000,
                  "2029": 35000000,
                  "2030": 35000000
                }
              },
              {
                "id": "sub-5.03.01.2.06.0003",
                "kode": "5.03.01.2.06.0003",
                "parentKegiatanKode": "5.03.01.2.06",
                "nama": "Penyediaan Peralatan Rumah Tangga",
                "outcomeOutput": "Tersedianya Peralatan Rumah Tangga",
                "indikator": "Jumlah Paket Peralatan Rumah Tangga yang Disediakan",
                "satuan": "Paket",
                "baseline2024": {
                  "target": 4
                },
                "targets": {
                  "2025": 4,
                  "2026": 4,
                  "2027": 4,
                  "2028": 4,
                  "2029": 4,
                  "2030": 4
                },
                "pagu": {
                  "2025": 0,
                  "2026": 1500000,
                  "2027": 2500000,
                  "2028": 2750000,
                  "2029": 2750000,
                  "2030": 2750000
                }
              },
              {
                "id": "sub-5.03.01.2.06.0004",
                "kode": "5.03.01.2.06.0004",
                "parentKegiatanKode": "5.03.01.2.06",
                "nama": "Penyediaan Bahan Logistik Kantor",
                "outcomeOutput": "Tersedianya Bahan Logistik Kantor",
                "indikator": "Jumlah Paket Bahan Logistik Kantor yang Disediakan",
                "satuan": "Paket",
                "baseline2024": {
                  "target": 4
                },
                "targets": {
                  "2025": 4,
                  "2026": 4,
                  "2027": 4,
                  "2028": 4,
                  "2029": 4,
                  "2030": 4
                },
                "pagu": {
                  "2025": 0,
                  "2026": 35370000,
                  "2027": 39000000,
                  "2028": 42000000,
                  "2029": 42000000,
                  "2030": 42000000
                }
              },
              {
                "id": "sub-5.03.01.2.06.0005",
                "kode": "5.03.01.2.06.0005",
                "parentKegiatanKode": "5.03.01.2.06",
                "nama": "Penyediaan Barang Cetakan dan Penggandaan",
                "outcomeOutput": "Tersedianya Barang Cetakan dan Penggandaan",
                "indikator": "Jumlah Paket Barang Cetakan dan Penggandaan yang Disediakan",
                "satuan": "Paket",
                "baseline2024": {
                  "target": 13
                },
                "targets": {
                  "2025": 13,
                  "2026": 2,
                  "2027": 2,
                  "2028": 2,
                  "2029": 2,
                  "2030": 2
                },
                "pagu": {
                  "2025": 0,
                  "2026": 8000800,
                  "2027": 8000000,
                  "2028": 8000000,
                  "2029": 8000000,
                  "2030": 8000000
                }
              },
              {
                "id": "sub-5.03.01.2.06.0006",
                "kode": "5.03.01.2.06.0006",
                "parentKegiatanKode": "5.03.01.2.06",
                "nama": "Penyediaan Bahan Bacaan dan Peraturan Perundang-undangan",
                "outcomeOutput": "Tersedianya Bahan Bacaan dan Peraturan Perundang-undangan",
                "indikator": "Jumlah Dokumen Bahan Bacaan dan Peraturan Perundang-Undangan yang Disediakan",
                "satuan": "Dokumen",
                "baseline2024": {
                  "target": 2
                },
                "targets": {
                  "2025": 1,
                  "2026": 2,
                  "2027": 2,
                  "2028": 2,
                  "2029": 2,
                  "2030": 2
                },
                "pagu": {
                  "2025": 0,
                  "2026": 1000000,
                  "2027": 2000000,
                  "2028": 2200000,
                  "2029": 2200000,
                  "2030": 2200000
                }
              },
              {
                "id": "sub-5.03.01.2.06.0009",
                "kode": "5.03.01.2.06.0009",
                "parentKegiatanKode": "5.03.01.2.06",
                "nama": "Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD",
                "outcomeOutput": "Terlaksananya Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD",
                "indikator": "Jumlah Laporan Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD",
                "satuan": "Laporan",
                "baseline2024": {
                  "target": 125
                },
                "targets": {
                  "2025": 50,
                  "2026": 100,
                  "2027": 125,
                  "2028": 125,
                  "2029": 125,
                  "2030": 125
                },
                "pagu": {
                  "2025": 0,
                  "2026": 120830000,
                  "2027": 132000000,
                  "2028": 132000000,
                  "2029": 132000000,
                  "2030": 132000000
                }
              }
            ]
          },
          {
            "id": "keg-5.03.01.2.08",
            "kode": "5.03.01.2.08",
            "parentProgramKode": "5.03.01",
            "parentIndikatorProgramId": "ind-5.03.01-2",
            "parentIndikatorProgramNama": "Persentase ketersediaan layanan administrasi kepegawaian, administrasi umum dan jasa penunjang urusan pemerintah daerah",
            "nama": "Penyediaan Jasa Penunjang Urusan Pemerintahan Daerah",
            "outcomeOutput": "Tercapainya Penyediaan Jasa Penunjang Urusan Pemerintahan Daerah",
            "indikator": "Persentase ketercapaian penyediaan Jasa Penunjang Urusan Pemerintahan Daerah",
            "satuan": "Persen",
            "baseline2024": {
              "target": 100
            },
            "targets": {
              "2025": 100,
              "2026": 100,
              "2027": 100,
              "2028": 100,
              "2029": 100,
              "2030": 100
            },
            "pagu": {
              "2025": 0,
              "2026": 0,
              "2027": 0,
              "2028": 0,
              "2029": 0,
              "2030": 0
            },
            "subkegiatans": [
              {
                "id": "sub-5.03.01.2.08.0001",
                "kode": "5.03.01.2.08.0001",
                "parentKegiatanKode": "5.03.01.2.08",
                "nama": "Penyediaan Jasa Surat Menyurat",
                "outcomeOutput": "Terlaksananya Penyediaan Jasa Surat Menyurat",
                "indikator": "Jumlah Laporan Penyediaan Jasa Surat Menyurat",
                "satuan": "Laporan",
                "baseline2024": {
                  "target": 4
                },
                "targets": {
                  "2025": 4,
                  "2026": 4,
                  "2027": 4,
                  "2028": 4,
                  "2029": 4,
                  "2030": 4
                },
                "pagu": {
                  "2025": 0,
                  "2026": 1000000,
                  "2027": 2000000,
                  "2028": 2200000,
                  "2029": 2200000,
                  "2030": 2200000
                }
              },
              {
                "id": "sub-5.03.01.2.08.0002",
                "kode": "5.03.01.2.08.0002",
                "parentKegiatanKode": "5.03.01.2.08",
                "nama": "Penyediaan Jasa Komunikasi, Sumber Daya Air dan Listrik",
                "outcomeOutput": "Tersedianya Jasa Komunikasi, Sumber Daya Air dan Listrik",
                "indikator": "Jumlah Laporan Penyediaan Jasa Komunikasi, Sumber Daya Air dan Listrik yang Disediakan",
                "satuan": "Laporan",
                "baseline2024": {
                  "target": 12
                },
                "targets": {
                  "2025": 12,
                  "2026": 12,
                  "2027": 12,
                  "2028": 12,
                  "2029": 12,
                  "2030": 12
                },
                "pagu": {
                  "2025": 0,
                  "2026": 200004000,
                  "2027": 200004000,
                  "2028": 220000000,
                  "2029": 220000000,
                  "2030": 220000000
                }
              },
              {
                "id": "sub-5.03.01.2.08.0004",
                "kode": "5.03.01.2.08.0004",
                "parentKegiatanKode": "5.03.01.2.08",
                "nama": "Penyediaan Jasa Pelayanan Umum Kantor",
                "outcomeOutput": "Tersedianya Jasa Pelayanan Umum Kantor",
                "indikator": "Jumlah Laporan Penyediaan Jasa Pelayanan Umum Kantor yang Disediakan",
                "satuan": "Laporan",
                "baseline2024": {
                  "target": 12
                },
                "targets": {
                  "2025": 12,
                  "2026": 12,
                  "2027": 12,
                  "2028": 12,
                  "2029": 12,
                  "2030": 12
                },
                "pagu": {
                  "2025": 0,
                  "2026": 199998000,
                  "2027": 230000000,
                  "2028": 230000000,
                  "2029": 230000000,
                  "2030": 230000000
                }
              }
            ]
          }
        ]
      },
      {
        "id": "ind-5.03.01-3",
        "programKode": "5.03.01",
        "nama": "Persentase pengadaan/pemeliharaan barang milik daerah",
        "satuan": "Persen",
        "baseline2024": 100,
        "targets": {
          "2025": 100,
          "2026": 100,
          "2027": 100,
          "2028": 100,
          "2029": 100,
          "2030": 100
        },
        "pagu": {
          "2025": 0,
          "2026": 0,
          "2027": 0,
          "2028": 0,
          "2029": 0,
          "2030": 0
        },
        "kegiatans": [
          {
            "id": "keg-5.03.01.2.09",
            "kode": "5.03.01.2.09",
            "parentProgramKode": "5.03.01",
            "parentIndikatorProgramId": "ind-5.03.01-3",
            "parentIndikatorProgramNama": "Persentase pengadaan/pemeliharaan barang milik daerah",
            "nama": "Pemeliharaan Barang Milik Daerah Penunjang Urusan Pemerintahan Daerah",
            "outcomeOutput": "Tercapainya Pemeliharaan Barang Milik Daerah Penunjang Urusan Pemerintahan Daerah",
            "indikator": "Persentase ketercapaian Pemeliharaan Barang Milik Daerah Penunjang Urusan Pemerintahan daerah",
            "satuan": "Persen",
            "baseline2024": {
              "target": 100
            },
            "targets": {
              "2025": 100,
              "2026": 100,
              "2027": 100,
              "2028": 100,
              "2029": 100,
              "2030": 100
            },
            "pagu": {
              "2025": 0,
              "2026": 0,
              "2027": 0,
              "2028": 0,
              "2029": 0,
              "2030": 0
            },
            "subkegiatans": [
              {
                "id": "sub-5.03.01.2.09.0001",
                "kode": "5.03.01.2.09.0001",
                "parentKegiatanKode": "5.03.01.2.09",
                "nama": "Penyediaan Jasa Pemeliharaan, Biaya Pemeliharaan, dan Pajak Kendaraan Perorangan Dinas atau Kendaraan Dinas Jabatan",
                "outcomeOutput": "Tersedianya Jasa Pemeliharaan, Biaya Pemeliharaan dan Pajak Kendaraan Perorangan Dinas atau Kendaraan Dinas Jabatan",
                "indikator": "Jumlah Kendaraan Perorangan Dinas atau Kendaraan Dinas Jabatan yang Dipelihara dan dibayarkan Pajaknya",
                "satuan": "Unit",
                "baseline2024": {
                  "target": 13
                },
                "targets": {
                  "2025": 13,
                  "2026": 13,
                  "2027": 13,
                  "2028": 13,
                  "2029": 13,
                  "2030": 13
                },
                "pagu": {
                  "2025": 0,
                  "2026": 47161200,
                  "2027": 52000000,
                  "2028": 52000000,
                  "2029": 52000000,
                  "2030": 52000000
                }
              },
              {
                "id": "sub-5.03.01.2.09.0009",
                "kode": "5.03.01.2.09.0009",
                "parentKegiatanKode": "5.03.01.2.09",
                "nama": "Pemeliharaan/Rehabilitasi Gedung Kantor dan Bangunan Lainnya",
                "outcomeOutput": "Terlaksananya Pemeliharaan/Rehabilitasi Gedung Kantor dan Bangunan Lainnya",
                "indikator": "Jumlah Gedung Kantor dan Bangunan Lainnya yang Dipelihara/Direhabilitasi",
                "satuan": "Unit",
                "baseline2024": {
                  "target": 2
                },
                "targets": {
                  "2025": 2,
                  "2026": 1,
                  "2027": 2,
                  "2028": 2,
                  "2029": 2,
                  "2030": 2
                },
                "pagu": {
                  "2025": 0,
                  "2026": 14200000,
                  "2027": 103000000,
                  "2028": 103000000,
                  "2029": 103000000,
                  "2030": 103000000
                }
              },
              {
                "id": "sub-5.03.01.2.09.0010",
                "kode": "5.03.01.2.09.0010",
                "parentKegiatanKode": "5.03.01.2.09",
                "nama": "Pemeliharaan/Rehabilitasi Sarana dan Prasarana Gedung Kantor atau Bangunan Lainnya",
                "outcomeOutput": "Terlaksananya Pemeliharaan/Rehabilitasi Sarana dan Prasarana Gedung Kantor atau Bangunan Lainnya",
                "indikator": "Jumlah Sarana dan Prasarana Gedung Kantor atau Bangunan Lainnya yang Dipelihara/Direhabilitasi",
                "satuan": "Unit",
                "baseline2024": {
                  "target": 15
                },
                "targets": {
                  "2025": 10,
                  "2026": 10,
                  "2027": 10,
                  "2028": 10,
                  "2029": 10,
                  "2030": 10
                },
                "pagu": {
                  "2025": 0,
                  "2026": 9130000,
                  "2027": 10000000,
                  "2028": 11000000,
                  "2029": 11000000,
                  "2030": 11000000
                }
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "prog-05.03.02",
    "kode": "05.03.02",
    "nama": "Program Kepegawaian Daerah",
    "outcome": "Terwujudnya ASN yang profesional dan berkinerja baik",
    "pagu": {
      "2025": 0,
      "2026": 0,
      "2027": 0,
      "2028": 0,
      "2029": 0,
      "2030": 0
    },
    "indikatorList": [
      {
        "id": "ind-05.03.02-1",
        "programKode": "05.03.02",
        "nama": "Persentase Keterpenuhan Formasi ASN",
        "satuan": "Persen",
        "baseline2024": 48,
        "targets": {
          "2025": 50,
          "2026": 70,
          "2027": 73,
          "2028": 75,
          "2029": 76,
          "2030": 77
        },
        "pagu": {
          "2025": 0,
          "2026": 0,
          "2027": 0,
          "2028": 0,
          "2029": 0,
          "2030": 0
        },
        "kegiatans": [
          {
            "id": "keg-5.03.02.2.01",
            "kode": "5.03.02.2.01",
            "parentProgramKode": "05.03.02",
            "parentIndikatorProgramId": "ind-05.03.02-1",
            "parentIndikatorProgramNama": "Persentase Keterpenuhan Formasi ASN",
            "nama": "Pengadaan, Pemberhentian dan Informasi Kepegawaian ASN",
            "outcomeOutput": "Tercapainya ketersediaan data ASN",
            "indikator": "Persentase ketersediaan data ASN",
            "satuan": "Persen",
            "baseline2024": {
              "target": 100
            },
            "targets": {
              "2025": 100,
              "2026": 100,
              "2027": 100,
              "2028": 100,
              "2029": 100,
              "2030": 100
            },
            "pagu": {
              "2025": 0,
              "2026": 0,
              "2027": 0,
              "2028": 0,
              "2029": 0,
              "2030": 0
            },
            "subkegiatans": [
              {
                "id": "sub-5.03.02.2.01.0003",
                "kode": "5.03.02.2.01.0003",
                "parentKegiatanKode": "5.03.02.2.01",
                "nama": "Koordinasi dan Fasilitasi Pengadaan PNS dan PPPK",
                "outcomeOutput": "Terlaksananya Koordinasi dan Fasilitasi Pengadaan PNS dan PPPK",
                "indikator": "Jumlah Dokumen Kegiatan Koordinasi dan Fasilitasi Pengadaan PNS dan PPPK",
                "satuan": "Dokumen",
                "baseline2024": {
                  "target": 1
                },
                "targets": {
                  "2025": 1,
                  "2026": 1,
                  "2027": 1,
                  "2028": 1,
                  "2029": 1,
                  "2030": 1
                },
                "pagu": {
                  "2025": 0,
                  "2026": 300000000,
                  "2027": 300000000,
                  "2028": 300000000,
                  "2029": 300000000,
                  "2030": 300000000
                }
              },
              {
                "id": "sub-5.03.02.2.01.0010",
                "kode": "5.03.02.2.01.0010",
                "parentKegiatanKode": "5.03.02.2.01",
                "nama": "Pengelolaan Sistem Informasi Kepegawaian",
                "outcomeOutput": "Terkelolanya Sistem Informasi Kepegawaian",
                "indikator": "Jumlah Dokumen Hasil Pengelolaan Sistem Informasi Kepegawaian",
                "satuan": "Dokumen",
                "baseline2024": {
                  "target": 12
                },
                "targets": {
                  "2025": 12,
                  "2026": 12,
                  "2027": 12,
                  "2028": 12,
                  "2029": 12,
                  "2030": 12
                },
                "pagu": {
                  "2025": 0,
                  "2026": 117156000,
                  "2027": 135000000,
                  "2028": 135000000,
                  "2029": 135000000,
                  "2030": 135000000
                }
              }
            ]
          }
        ]
      },
      {
        "id": "ind-05.03.02-2",
        "programKode": "05.03.02",
        "nama": "Persentase keterisian jabatan manajerial ASN",
        "satuan": "Persen",
        "baseline2024": 96,
        "targets": {
          "2025": 90,
          "2026": 95,
          "2027": 95,
          "2028": 95,
          "2029": 90,
          "2030": 90
        },
        "pagu": {
          "2025": 0,
          "2026": 0,
          "2027": 0,
          "2028": 0,
          "2029": 0,
          "2030": 0
        },
        "kegiatans": [
          {
            "id": "keg-5.03.02.2.02",
            "kode": "5.03.02.2.02",
            "parentProgramKode": "05.03.02",
            "parentIndikatorProgramId": "ind-05.03.02-2",
            "parentIndikatorProgramNama": "Persentase keterisian jabatan manajerial ASN",
            "nama": "Mutasi dan Promosi ASN",
            "outcomeOutput": "Tersedianya Data Mutasi dan Promosi ASN",
            "indikator": "Persentase ketersediaan data talent pool atau pemetaan talenta ASN",
            "satuan": "Persen",
            "baseline2024": {
              "target": "N/A"
            },
            "targets": {
              "2025": "N/A",
              "2026": 85,
              "2027": 85,
              "2028": 85,
              "2029": 80,
              "2030": 80
            },
            "pagu": {
              "2025": 0,
              "2026": 0,
              "2027": 0,
              "2028": 0,
              "2029": 0,
              "2030": 0
            },
            "subkegiatans": [
              {
                "id": "sub-5.03.02.2.02.0001",
                "kode": "5.03.02.2.02.0001",
                "parentKegiatanKode": "5.03.02.2.02",
                "nama": "Pengelolaan Mutasi ASN",
                "outcomeOutput": "Terlaksananya Mutasi ASN yang Meliputi Jabatan Pimpinan Tinggi, Jabatan Administrasi, Jabatan Pelaksana dan Mutasi ASN antar Daerah",
                "indikator": "Jumlah Dokumen Hasil Pelaksanaan Mutasi Jabatan Pimpinan Tinggi, Jabatan Administrasi, Jabatan Pelaksana dan Mutasi ASN antar Daerah",
                "satuan": "Dokumen",
                "baseline2024": {
                  "target": 0
                },
                "targets": {
                  "2025": 0,
                  "2026": 1,
                  "2027": 1,
                  "2028": 1,
                  "2029": 1,
                  "2030": 1
                },
                "pagu": {
                  "2025": 0,
                  "2026": 199376000,
                  "2027": 360950000,
                  "2028": 360950000,
                  "2029": 360950000,
                  "2030": 360950000
                }
              },
              {
                "id": "sub-5.03.02.2.02.0002",
                "kode": "5.03.02.2.02.0002",
                "parentKegiatanKode": "5.03.02.2.02",
                "nama": "Pengelolaan Kenaikan Pangkat ASN",
                "outcomeOutput": "Terlaksananya Pengelolaan Kenaikan Pangkat ASN",
                "indikator": "Jumlah Pengelolaan Kenaikan Pangkat ASN",
                "satuan": "Dokumen",
                "baseline2024": {
                  "target": 6
                },
                "targets": {
                  "2025": 6,
                  "2026": 12,
                  "2027": 12,
                  "2028": 12,
                  "2029": 12,
                  "2030": 12
                },
                "pagu": {
                  "2025": 0,
                  "2026": 35081000,
                  "2027": 36650000,
                  "2028": 36650000,
                  "2029": 36650000,
                  "2030": 36650000
                }
              },
              {
                "id": "sub-5.03.02.2.02.0003",
                "kode": "5.03.02.2.02.0003",
                "parentKegiatanKode": "5.03.02.2.02",
                "nama": "Pengelolaan Promosi ASN",
                "outcomeOutput": "Terlaksananya Pengelolaan Pengembangan Promosi ASN",
                "indikator": "Jumlah Dokumen Hasil Pengelolaan Promosi ASN",
                "satuan": "Dokumen",
                "baseline2024": {
                  "target": 2
                },
                "targets": {
                  "2025": 3,
                  "2026": 1,
                  "2027": 1,
                  "2028": 1,
                  "2029": 1,
                  "2030": 1
                },
                "pagu": {
                  "2025": 0,
                  "2026": 44043000,
                  "2027": 32610000,
                  "2028": 32610000,
                  "2029": 32610000,
                  "2030": 32610000
                }
              }
            ]
          }
        ]
      },
      {
        "id": "ind-05.03.02-3",
        "programKode": "05.03.02",
        "nama": "Persentase peningkatan kompetensi ASN melalui jalur pendidikan",
        "satuan": "Persen",
        "baseline2024": 26,
        "targets": {
          "2025": 26,
          "2026": 27,
          "2027": 27,
          "2028": 27,
          "2029": 28,
          "2030": 28
        },
        "pagu": {
          "2025": 0,
          "2026": 0,
          "2027": 0,
          "2028": 0,
          "2029": 0,
          "2030": 0
        },
        "kegiatans": [
          {
            "id": "keg-5.03.02.2.03",
            "kode": "5.03.02.2.03",
            "parentProgramKode": "05.03.02",
            "parentIndikatorProgramId": "ind-05.03.02-3",
            "parentIndikatorProgramNama": "Persentase peningkatan kompetensi ASN melalui jalur pendidikan",
            "nama": "Pengembangan Kompetensi ASN",
            "outcomeOutput": "Terlaksananya pengembangan kompetensi ASN melalui jalur pendidikan sesuai ketentuan",
            "indikator": "Persentase ASN yang berkembang kompetensinya",
            "satuan": "Persen",
            "baseline2024": {
              "target": 63.26
            },
            "targets": {
              "2025": 80,
              "2026": 100,
              "2027": 100,
              "2028": 100,
              "2029": 100,
              "2030": 100
            },
            "pagu": {
              "2025": 0,
              "2026": 0,
              "2027": 0,
              "2028": 0,
              "2029": 0,
              "2030": 0
            },
            "subkegiatans": [
              {
                "id": "sub-5.03.02.2.03.0002",
                "kode": "5.03.02.2.03.0002",
                "parentKegiatanKode": "5.03.02.2.03",
                "nama": "Pengelolaan Assessment Center",
                "outcomeOutput": "Terkelolanya Assessment Center",
                "indikator": "Jumlah Dokumen Pengelolaan Assessment Center",
                "satuan": "Dokumen",
                "baseline2024": {
                  "target": 1
                },
                "targets": {
                  "2025": 1,
                  "2026": 1,
                  "2027": 1,
                  "2028": 1,
                  "2029": 1,
                  "2030": 1
                },
                "pagu": {
                  "2025": 0,
                  "2026": 50000000,
                  "2027": 118970000,
                  "2028": 128970000,
                  "2029": 138970000,
                  "2030": 138970000
                }
              },
              {
                "id": "sub-5.03.02.2.03.0004",
                "kode": "5.03.02.2.03.0004",
                "parentKegiatanKode": "5.03.02.2.03",
                "nama": "Pengelolaan Pendidikan Lanjutan ASN",
                "outcomeOutput": "Terlaksananya Pengelolaan Pendidikan Lanjutan ASN",
                "indikator": "Jumlah ASN yang Mendapatkan Pendidikan Lanjutan",
                "satuan": "Orang",
                "baseline2024": {
                  "target": 4
                },
                "targets": {
                  "2025": 4,
                  "2026": 4,
                  "2027": 4,
                  "2028": 4,
                  "2029": 4,
                  "2030": 4
                },
                "pagu": {
                  "2025": 0,
                  "2026": 29400000,
                  "2027": 78900000,
                  "2028": 88900000,
                  "2029": 98900000,
                  "2030": 98900000
                }
              }
            ]
          }
        ]
      },
      {
        "id": "ind-05.03.02-4",
        "programKode": "05.03.02",
        "nama": "Persentase Pegawai dengan SKP bernilai minimal Baik",
        "satuan": "Persen",
        "baseline2024": 100,
        "targets": {
          "2025": 95,
          "2026": 95,
          "2027": 95,
          "2028": 95,
          "2029": 95,
          "2030": 95
        },
        "pagu": {
          "2025": 0,
          "2026": 0,
          "2027": 0,
          "2028": 0,
          "2029": 0,
          "2030": 0
        },
        "kegiatans": [
          {
            "id": "keg-5.03.02.2.04",
            "kode": "5.03.02.2.04",
            "parentProgramKode": "05.03.02",
            "parentIndikatorProgramId": "ind-05.03.02-4",
            "parentIndikatorProgramNama": "Persentase Pegawai dengan SKP bernilai minimal Baik",
            "nama": "Penilaian dan Evaluasi Kinerja Aparatur",
            "outcomeOutput": "Terlaksananya disiplin ASN",
            "indikator": "Tingkat Disiplin ASN",
            "satuan": "Persen",
            "baseline2024": {
              "target": 100
            },
            "targets": {
              "2025": 100,
              "2026": 100,
              "2027": 100,
              "2028": 100,
              "2029": 100,
              "2030": 100
            },
            "pagu": {
              "2025": 0,
              "2026": 0,
              "2027": 0,
              "2028": 0,
              "2029": 0,
              "2030": 0
            },
            "subkegiatans": [
              {
                "id": "sub-5.03.02.2.04.0004",
                "kode": "5.03.02.2.04.0004",
                "parentKegiatanKode": "5.03.02.2.04",
                "nama": "Pengelolaan Pemberian Penghargaan bagi Pegawai",
                "outcomeOutput": "Terlaksananya Pemberian Penghargaan bagi ASN",
                "indikator": "Jumlah ASN yang Diberikan Penghargaan",
                "satuan": "Orang",
                "baseline2024": {
                  "target": 121
                },
                "targets": {
                  "2025": 130,
                  "2026": 10,
                  "2027": 10,
                  "2028": 10,
                  "2029": 10,
                  "2030": 10
                },
                "pagu": {
                  "2025": 0,
                  "2026": 12000000,
                  "2027": 13000000,
                  "2028": 14000000,
                  "2029": 15000000,
                  "2030": 16000000
                }
              },
              {
                "id": "sub-5.03.02.2.04.0007",
                "kode": "5.03.02.2.04.0007",
                "parentKegiatanKode": "5.03.02.2.04",
                "nama": "Pembinaan Disiplin ASN",
                "outcomeOutput": "Meningkatnya Disiplin ASN",
                "indikator": "Jumlah ASN yang Mendapatkan Pembinaan Kedisiplinan",
                "satuan": "Orang",
                "baseline2024": {
                  "target": 7
                },
                "targets": {
                  "2025": 3,
                  "2026": 1,
                  "2027": 1,
                  "2028": 1,
                  "2029": 1,
                  "2030": 1
                },
                "pagu": {
                  "2025": 0,
                  "2026": 93000000,
                  "2027": 91500000,
                  "2028": 91500000,
                  "2029": 91500000,
                  "2030": 91500000
                }
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "prog-05.04.02",
    "kode": "05.04.02",
    "nama": "Program Pengembangan Sumber Daya Manusia",
    "outcome": "Meningkatnya kompetensi ASN",
    "pagu": {
      "2025": 0,
      "2026": 0,
      "2027": 0,
      "2028": 0,
      "2029": 0,
      "2030": 0
    },
    "indikatorList": [
      {
        "id": "ind-05.04.02-1",
        "programKode": "05.04.02",
        "nama": "Persentase ASN berkembang kompetensi dasar, manajerial, dan fungsional",
        "satuan": "Persen",
        "baseline2024": 13,
        "targets": {
          "2025": 14,
          "2026": 50,
          "2027": 55,
          "2028": 60,
          "2029": 65,
          "2030": 70
        },
        "pagu": {
          "2025": 0,
          "2026": 0,
          "2027": 0,
          "2028": 0,
          "2029": 0,
          "2030": 0
        },
        "kegiatans": [
          {
            "id": "keg-5.04.02.2.01",
            "kode": "5.04.02.2.01",
            "parentProgramKode": "05.04.02",
            "parentIndikatorProgramId": "ind-05.04.02-1",
            "parentIndikatorProgramNama": "Persentase ASN berkembang kompetensi dasar, manajerial, dan fungsional",
            "nama": "Pengembangan Kompetensi Teknis",
            "outcomeOutput": "Terlaksananya pengembangan kompetensi teknis",
            "indikator": "Persentase ASN berkembang kompetensi teknis",
            "satuan": "Persen",
            "baseline2024": {
              "target": 120
            },
            "targets": {
              "2025": 100,
              "2026": 100,
              "2027": 100,
              "2028": 100,
              "2029": 100,
              "2030": 100
            },
            "pagu": {
              "2025": 0,
              "2026": 0,
              "2027": 0,
              "2028": 0,
              "2029": 0,
              "2030": 0
            },
            "subkegiatans": [
              {
                "id": "sub-5.04.02.2.01.0003",
                "kode": "5.04.02.2.01.0003",
                "parentKegiatanKode": "5.04.02.2.01",
                "nama": "Penyelenggaraan Pengembangan Kompetensi Teknis Umum, Inti, dan Pilihan bagi Jabatan Administrasi Penyelenggara Urusan Pemerintahan Konkuren, Perangkat Daerah Penunjang, dan Urusan Pemerintahan Umum",
                "outcomeOutput": "Terlaksananya Penyelenggaraan Pengembangan Kompetensi Teknis Umum, Inti, dan Pilihan bagi Jabatan Administrasi Penyelenggara Urusan Pemerintahan Konkuren, Perangkat Daerah Penunjang, dan Urusan Pemerintahan Umum",
                "indikator": "Jumlah ASN yang Mengikuti Pengembangan Kompetensi",
                "satuan": "Orang",
                "baseline2024": {
                  "target": 294
                },
                "targets": {
                  "2025": 125,
                  "2026": 210,
                  "2027": 220,
                  "2028": 230,
                  "2029": 250,
                  "2030": 270
                },
                "pagu": {
                  "2025": 0,
                  "2026": 589340000,
                  "2027": 860000000,
                  "2028": 910000000,
                  "2029": 960000000,
                  "2030": 960000000
                }
              }
            ]
          },
          {
            "id": "keg-5.04.02.2.02",
            "kode": "5.04.02.2.02",
            "parentProgramKode": "05.04.02",
            "parentIndikatorProgramId": "ind-05.04.02-1",
            "parentIndikatorProgramNama": "Persentase ASN berkembang kompetensi dasar, manajerial, dan fungsional",
            "nama": "Sertifikasi, Kelembagaan, Pengembangan Kompetensi Manajerial dan Fungsional",
            "outcomeOutput": "Terlaksananya pengembangan kompetensi fungsional, kepemimpinan dan prajabatan",
            "indikator": "Presentase ASN yang mengikuti pengembangan kompetensi fungsional, kepemimpinan dan prajabatan",
            "satuan": "Persen",
            "baseline2024": {
              "target": "N/A"
            },
            "targets": {
              "2025": "N/A",
              "2026": 7,
              "2027": 7,
              "2028": 23,
              "2029": 70,
              "2030": 71
            },
            "pagu": {
              "2025": 0,
              "2026": 0,
              "2027": 0,
              "2028": 0,
              "2029": 0,
              "2030": 0
            },
            "subkegiatans": [
              {
                "id": "sub-5.04.02.2.02.0007",
                "kode": "5.04.02.2.02.0007",
                "parentKegiatanKode": "5.04.02.2.02",
                "nama": "Penyelenggaraan Pengembangan Kompetensi bagi Pimpinan Daerah, Jabatan Pimpinan Tinggi, Jabatan Fungsional, Kepemimpinan, dan Prajabatan",
                "outcomeOutput": "Terselenggaranya Pengembangan Kompetensi bagi Pimpinan Daerah, Jabatan Pimpinan Tinggi, Jabatan Fungsional, Kepemimpinan, dan Prajabatan",
                "indikator": "Jumlah Laporan Hasil Penyelenggaraan Pengembangan Kompetensi bagi Pimpinan Daerah, Jabatan Pimpinan Tinggi, Jabatan Fungsional, Kepemimpinan, dan Prajabatan",
                "satuan": "Laporan",
                "baseline2024": {
                  "target": 1
                },
                "targets": {
                  "2025": 1,
                  "2026": 3,
                  "2027": 3,
                  "2028": 3,
                  "2029": 3,
                  "2030": 3
                },
                "pagu": {
                  "2025": 0,
                  "2026": 395000000,
                  "2027": 850000000,
                  "2028": 910000000,
                  "2029": 970000000,
                  "2030": 970000000
                }
              }
            ]
          }
        ]
      }
    ]
  }
];

/**
 * Recalculate pagu cascade bottom-up:
 * Subkegiatan -> Kegiatan -> Indikator Program -> Program
 */
export function recalculateCascadingPagu(
  programs: RenstraProgram[],
  years: readonly number[] = RENSTRA_YEARS
): RenstraProgram[] {
  return programs.map((program) => {
    const updatedIndikators = program.indikatorList.map((indikator) => {
      const updatedKegiatans = indikator.kegiatans.map((kegiatan) => {
        const kegPagu: Record<number, number> = {};
        years.forEach((yr) => {
          kegPagu[yr] = kegiatan.subkegiatans.reduce(
            (sum, sub) => sum + (sub.pagu[yr] || 0),
            0
          );
        });
        return {
          ...kegiatan,
          pagu: kegPagu,
        };
      });

      const indPagu: Record<number, number> = {};
      years.forEach((yr) => {
        indPagu[yr] = updatedKegiatans.reduce(
          (sum, keg) => sum + (keg.pagu[yr] || 0),
          0
        );
      });

      return {
        ...indikator,
        kegiatans: updatedKegiatans,
        pagu: indPagu,
      };
    });

    const progPagu: Record<number, number> = {};
    years.forEach((yr) => {
      progPagu[yr] = updatedIndikators.reduce(
        (sum, ind) => sum + (ind.pagu[yr] || 0),
        0
      );
    });

    return {
      ...program,
      indikatorList: updatedIndikators,
      pagu: progPagu,
    };
  });
}

export function recalculateTujuanSasaranPagu(
  tujuans: RenstraTujuan[],
  programs: RenstraProgram[],
  years: readonly number[] = RENSTRA_YEARS
): RenstraTujuan[] {
  const progByKode = new Map(programs.map((p) => [p.kode, p]));

  const sumUniquePrograms = (kodes: string[]): Record<number, number> => {
    const out: Record<number, number> = {};
    const uniqueKodes = Array.from(new Set(kodes));
    years.forEach((yr) => {
      out[yr] = uniqueKodes.reduce((sum, kode) => {
        const prog = progByKode.get(kode);
        return sum + (prog?.pagu[yr] || 0);
      }, 0);
    });
    return out;
  };

  return tujuans.map((tujuan) => {
    const allTujuanProgramKodes: string[] = [];

    const updatedIndikatorTujuan: RenstraIndikatorTujuan[] = tujuan.indikatorList.map(
      (indTuj) => {
        const allIndTujuanProgramKodes: string[] = [];

        const updatedSasarans: RenstraSasaran[] = indTuj.sasarans.map((sasaran) => {
          const allSasaranProgramKodes: string[] = [];

          const updatedIndSasarans: RenstraIndikatorSasaran[] =
            sasaran.indikatorList.map((indSas) => {
              const uniqueKodes = Array.from(new Set(indSas.programKodes || []));
              uniqueKodes.forEach((k) => {
                allSasaranProgramKodes.push(k);
                allIndTujuanProgramKodes.push(k);
                allTujuanProgramKodes.push(k);
              });

              return {
                ...indSas,
                sasaranKode: sasaran.kode,
                sasaranNama: sasaran.nama,
                pagu: sumUniquePrograms(uniqueKodes),
              };
            });

          return {
            ...sasaran,
            parentTujuanKode: tujuan.kode,
            parentIndikatorTujuanId: indTuj.id,
            parentIndikatorTujuanNama: indTuj.nama,
            indikatorList: updatedIndSasarans,
            pagu: sumUniquePrograms(allSasaranProgramKodes),
          };
        });

        return {
          ...indTuj,
          tujuanKode: tujuan.kode,
          tujuanNama: tujuan.nama,
          sasarans: updatedSasarans,
          pagu: sumUniquePrograms(allIndTujuanProgramKodes),
        };
      }
    );

    return {
      ...tujuan,
      indikatorList: updatedIndikatorTujuan,
      pagu: sumUniquePrograms(allTujuanProgramKodes),
    };
  });
}

function zeroYearRecord(years: number[]): Record<number, number> {
  const rec: Record<number, number> = {};
  years.forEach((y) => {
    rec[y] = 0;
  });
  return rec;
}

export function cloneStructureForNewPeriod(
  tujuans: RenstraTujuan[],
  programs: RenstraProgram[],
  startYear: number
): { tujuans: RenstraTujuan[]; programs: RenstraProgram[] } {
  const endYear = startYear + 4;
  const baselineYear = startYear - 1;
  const allYears = buildRenstraYearsWithBaseline(startYear, endYear, baselineYear);

  const clonedPrograms: RenstraProgram[] = programs.map((prog) => ({
    ...prog,
    pagu: zeroYearRecord(allYears),
    indikatorList: prog.indikatorList.map((ind) => ({
      ...ind,
      baseline2024: 0,
      targets: zeroYearRecord(allYears),
      pagu: zeroYearRecord(allYears),
      kegiatans: ind.kegiatans.map((keg) => ({
        ...keg,
        baseline2024: { target: 0, pagu: 0 },
        targets: zeroYearRecord(allYears),
        pagu: zeroYearRecord(allYears),
        subkegiatans: keg.subkegiatans.map((sub) => ({
          ...sub,
          baseline2024: { target: 0, pagu: 0 },
          targets: zeroYearRecord(allYears),
          pagu: zeroYearRecord(allYears),
          targetsPerubahan: undefined,
          paguPerubahan: undefined,
          catatanPerubahan: undefined,
        })),
      })),
    })),
  }));

  const clonedTujuans: RenstraTujuan[] = tujuans.map((tuj) => ({
    ...tuj,
    deskripsi: `Tujuan Perangkat Daerah Periode ${startYear}-${endYear}`,
    pagu: zeroYearRecord(allYears),
    indikatorList: tuj.indikatorList.map((indTuj) => ({
      ...indTuj,
      baseline2024: 0,
      targets: zeroYearRecord(allYears),
      pagu: zeroYearRecord(allYears),
      sasarans: indTuj.sasarans.map((sas) => ({
        ...sas,
        pagu: zeroYearRecord(allYears),
        indikatorList: sas.indikatorList.map((indSas) => ({
          ...indSas,
          baseline2024: 0,
          targets: zeroYearRecord(allYears),
          pagu: zeroYearRecord(allYears),
        })),
      })),
    })),
  }));

  return {
    tujuans: recalculateTujuanSasaranPagu(clonedTujuans, clonedPrograms, allYears),
    programs: recalculateCascadingPagu(clonedPrograms, allYears),
  };
}

export function syncActivePeriodIntoArchive(
  state: RenstraDatabaseState
): RenstraDatabaseState {
  const meta = getActiveRenstraPeriodMeta(state);
  const existingPeriods = Array.isArray(state.periods) ? state.periods : [];
  const activeEntry: RenstraPeriodArchive = {
    id: meta.id,
    startYear: meta.startYear,
    endYear: meta.endYear,
    baselineYear: meta.baselineYear,
    label: meta.label,
    tujuans: state.tujuans || [],
    programs: state.programs || [],
  };
  const hasMatch = existingPeriods.some((p) => p.id === meta.id);
  const nextPeriods = hasMatch
    ? existingPeriods.map((p) => (p.id === meta.id ? activeEntry : p))
    : [...existingPeriods, activeEntry];
  nextPeriods.sort((a, b) => a.startYear - b.startYear);

  return {
    ...state,
    periode: meta.label,
    startYear: meta.startYear,
    endYear: meta.endYear,
    baselineYear: meta.baselineYear,
    activePeriodId: meta.id,
    periods: nextPeriods,
  };
}

export function createRenstraPeriod(
  state: RenstraDatabaseState,
  startYear: number,
  cloneFromCurrent = true
): RenstraDatabaseState {
  const synced = syncActivePeriodIntoArchive(state);
  const endYear = startYear + 4;
  const baselineYear = startYear - 1;
  const id = `${startYear}-${endYear}`;

  const existing = (synced.periods || []).find((p) => p.id === id);
  if (existing) {
    return switchRenstraPeriod(synced, id);
  }

  const nextData = cloneFromCurrent
    ? cloneStructureForNewPeriod(
        synced.tujuans || [],
        synced.programs || [],
        startYear
      )
    : { tujuans: [], programs: [] };

  const newArchive: RenstraPeriodArchive = {
    id,
    startYear,
    endYear,
    baselineYear,
    label: id,
    tujuans: nextData.tujuans,
    programs: nextData.programs,
  };

  const nextPeriods = [...(synced.periods || []), newArchive].sort(
    (a, b) => a.startYear - b.startYear
  );

  return {
    ...synced,
    periode: id,
    startYear,
    endYear,
    baselineYear,
    activePeriodId: id,
    periods: nextPeriods,
    tujuans: newArchive.tujuans,
    programs: newArchive.programs,
    lastUpdated: new Date().toISOString(),
  };
}

export function switchRenstraPeriod(
  state: RenstraDatabaseState,
  periodId: string
): RenstraDatabaseState {
  const synced = syncActivePeriodIntoArchive(state);
  const target = (synced.periods || []).find((p) => p.id === periodId);
  if (!target) return synced;

  const allYears = buildRenstraYearsWithBaseline(
    target.startYear,
    target.endYear,
    target.baselineYear
  );
  const cascadedPrograms = recalculateCascadingPagu(target.programs || [], allYears);
  const cascadedTujuans = recalculateTujuanSasaranPagu(
    target.tujuans || [],
    cascadedPrograms,
    allYears
  );

  return {
    ...synced,
    periode: target.label,
    startYear: target.startYear,
    endYear: target.endYear,
    baselineYear: target.baselineYear,
    activePeriodId: target.id,
    tujuans: cascadedTujuans,
    programs: cascadedPrograms,
    lastUpdated: new Date().toISOString(),
  };
}

export function ensureRenstraTujuans(
  state: RenstraDatabaseState
): RenstraDatabaseState {
  const meta = getActiveRenstraPeriodMeta(state);
  const cascadedPrograms = recalculateCascadingPagu(
    state.programs || [],
    meta.allYears
  );
  const isDraftPlaceholder =
    Array.isArray(state.tujuans) &&
    state.tujuans.length === 1 &&
    state.tujuans[0]?.id === 'tuj-01' &&
    state.tujuans[0]?.nama ===
      'Mewujudkan Tata Kelola Birokrasi Pemerintahan Daerah yang Profesional, Berintegritas, dan Berkinerja Tinggi';
  const rawTujuans =
    Array.isArray(state.tujuans) && state.tujuans.length > 0 && !isDraftPlaceholder
      ? state.tujuans
      : meta.startYear === 2026 && meta.endYear === 2030
      ? INITIAL_TUJUAN_DATA
      : [];
  const cascadedTujuans = recalculateTujuanSasaranPagu(
    rawTujuans,
    cascadedPrograms,
    meta.allYears
  );

  return syncActivePeriodIntoArchive({
    ...state,
    periode: meta.label,
    startYear: meta.startYear,
    endYear: meta.endYear,
    baselineYear: meta.baselineYear,
    activePeriodId: meta.id,
    programs: cascadedPrograms,
    tujuans: cascadedTujuans,
  });
}

export function buildInitialRenstraDatabase(): RenstraDatabaseState {
  const cascadedPrograms = recalculateCascadingPagu(
    INITIAL_PROGRAM_DATA,
    RENSTRA_YEARS
  );
  const cascadedTujuans = recalculateTujuanSasaranPagu(
    INITIAL_TUJUAN_DATA,
    cascadedPrograms,
    RENSTRA_YEARS
  );
  return syncActivePeriodIntoArchive({
    version: 5,
    skpdName: 'Badan Kepegawaian dan Pengembangan Sumber Daya Manusia (BKPSDM)',
    skpdCode: '5.03.01.01',
    periode: '2026-2030',
    startYear: 2026,
    endYear: 2030,
    baselineYear: 2025,
    activePeriodId: '2026-2030',
    lastUpdated: new Date().toISOString(),
    tujuans: cascadedTujuans,
    programs: cascadedPrograms,
  });
}

/**
 * Flatten hierarchical tree into structured rows for table view and search.
 * When `tujuans` is provided, emits full hierarchy:
 * Tujuan -> Indikator Tujuan -> Sasaran -> Indikator Sasaran / IKU -> Program -> Indikator Program -> Kegiatan -> Subkegiatan.
 */
export function flattenCascadingRenstra(
  programs: RenstraProgram[],
  tujuans?: RenstraTujuan[]
): FlattenedCascadingItem[] {
  const rows: FlattenedCascadingItem[] = [];

  const pushProgramSubtree = (
    program: RenstraProgram,
    parentKode?: string
  ) => {
    // Program Row
    rows.push({
      id: program.id,
      kode: program.kode,
      level: 'program',
      parentKode,
      nama: program.nama,
      outcomeOutput: program.outcome,
      indikator: `Membawahi ${program.indikatorList.length} Indikator Outcome Program`,
      satuan: 'Persen',
      baseline2024: 100,
      targets: { 2025: 100, 2026: 100, 2027: 100, 2028: 100, 2029: 100, 2030: 100 },
      pagu: program.pagu,
      isPaguAccumulated: true,
    });

    program.indikatorList.forEach((indikator, indIdx) => {
      // Indikator Program Row
      rows.push({
        id: indikator.id,
        kode: `${program.kode}.I${indIdx + 1}`,
        level: 'indikator_program',
        parentKode: program.kode,
        nama: `Indikator Program: ${indikator.nama}`,
        outcomeOutput: `Membawahi ${indikator.kegiatans.length} Kegiatan Penunjang Outcome`,
        indikator: indikator.nama,
        satuan: indikator.satuan,
        baseline2024: indikator.baseline2024,
        targets: indikator.targets,
        pagu: indikator.pagu,
        isPaguAccumulated: true,
        kegiatanCount: indikator.kegiatans.length,
        parentProgramNama: program.nama,
      });

      indikator.kegiatans.forEach((kegiatan) => {
        // Kegiatan Row
        rows.push({
          id: kegiatan.id,
          kode: kegiatan.kode,
          level: 'kegiatan',
          parentKode: `${program.kode}.I${indIdx + 1}`,
          nama: kegiatan.nama,
          outcomeOutput: kegiatan.outcomeOutput,
          indikator: kegiatan.indikator,
          satuan: kegiatan.satuan,
          baseline2024: kegiatan.baseline2024.target,
          targets: kegiatan.targets,
          pagu: kegiatan.pagu,
          isPaguAccumulated: true,
          subkegiatanCount: kegiatan.subkegiatans.length,
          parentIndikatorNama: indikator.nama,
        });

        kegiatan.subkegiatans.forEach((sub) => {
          // Subkegiatan Row
          rows.push({
            id: sub.id,
            kode: sub.kode,
            level: 'subkegiatan',
            parentKode: kegiatan.kode,
            nama: sub.nama,
            outcomeOutput: sub.outcomeOutput,
            indikator: sub.indikator,
            satuan: sub.satuan,
            baseline2024: sub.baseline2024.target,
            targets: sub.targets,
            pagu: sub.pagu,
            isPaguAccumulated: false, // Pagu disematkan murni pada subkegiatan
          });
        });
      });
    });
  };

  if (tujuans && tujuans.length > 0) {
    const programByKode = new Map(programs.map((p) => [p.kode, p]));
    const renderedProgramKodes = new Set<string>();

    tujuans.forEach((tujuan) => {
      rows.push({
        id: tujuan.id,
        kode: tujuan.kode,
        level: 'tujuan',
        nama: tujuan.nama,
        outcomeOutput:
          tujuan.deskripsi || 'Tujuan Strategis Jangka Menengah SKPD',
        indikator: `Membawahi ${tujuan.indikatorList.length} Indikator Tujuan`,
        satuan: '-',
        baseline2024: '-',
        targets: {
          2025: '-',
          2026: '-',
          2027: '-',
          2028: '-',
          2029: '-',
          2030: '-',
        },
        pagu: tujuan.pagu,
        isPaguAccumulated: true,
      });

      tujuan.indikatorList.forEach((indTuj, itIdx) => {
        const indTujKode = `${tujuan.kode}.I${itIdx + 1}`;
        rows.push({
          id: indTuj.id,
          kode: indTujKode,
          level: 'indikator_tujuan',
          parentKode: tujuan.kode,
          nama: `Indikator Tujuan: ${indTuj.nama}`,
          outcomeOutput: `Membawahi ${indTuj.sasarans.length} Sasaran Strategis`,
          indikator: indTuj.nama,
          satuan: indTuj.satuan,
          baseline2024: indTuj.baseline2024,
          targets: indTuj.targets,
          pagu: indTuj.pagu,
          isPaguAccumulated: true,
        });

        indTuj.sasarans.forEach((sasaran) => {
          rows.push({
            id: sasaran.id,
            kode: sasaran.kode,
            level: 'sasaran',
            parentKode: indTujKode,
            nama: sasaran.nama,
            outcomeOutput: 'Sasaran Strategis Perangkat Daerah',
            indikator: `Membawahi ${sasaran.indikatorList.length} Indikator Sasaran / IKU`,
            satuan: '-',
            baseline2024: '-',
            targets: {
              2025: '-',
              2026: '-',
              2027: '-',
              2028: '-',
              2029: '-',
              2030: '-',
            },
            pagu: sasaran.pagu,
            isPaguAccumulated: true,
          });

          const primaryIndKode =
            sasaran.indikatorList.length > 0
              ? `${sasaran.kode}.IKU1`
              : sasaran.kode;

          sasaran.indikatorList.forEach((indSas, isIdx) => {
            const indSasKode = `${sasaran.kode}.IKU${isIdx + 1}`;
            rows.push({
              id: indSas.id,
              kode: indSasKode,
              level: 'indikator_sasaran',
              parentKode: sasaran.kode,
              nama: indSas.isIKU
                ? `IKU Renstra: ${indSas.nama}`
                : `Indikator Sasaran: ${indSas.nama}`,
              outcomeOutput:
                indSas.programKodes.length > 0
                  ? `Pengampu Program: ${indSas.programKodes.join(', ')}`
                  : 'Belum terhubung ke Program',
              indikator: indSas.nama,
              satuan: indSas.satuan,
              baseline2024: indSas.baseline2024,
              targets: indSas.targets,
              pagu: indSas.pagu,
              isPaguAccumulated: true,
              isIKU: indSas.isIKU,
              programKodes: indSas.programKodes,
            });
          });

          // Render Programs uniquely under this Sasaran's primary IKU/Sasaran
          const uniqueProgKodes = Array.from(
            new Set(sasaran.indikatorList.flatMap((i) => i.programKodes || []))
          );
          uniqueProgKodes.forEach((progKode) => {
            if (renderedProgramKodes.has(progKode)) return;
            const prog = programByKode.get(progKode);
            if (!prog) return;
            renderedProgramKodes.add(progKode);
            pushProgramSubtree(prog, primaryIndKode);
          });
        });
      });
    });

    // Any unmapped programs still appear at the bottom
    programs.forEach((prog) => {
      if (!renderedProgramKodes.has(prog.kode)) {
        pushProgramSubtree(prog, undefined);
      }
    });

    return rows;
  }

  programs.forEach((program) => {
    pushProgramSubtree(program, undefined);
  });

  return rows;
}

/**
 * LocalStorage handlers for Renstra
 */
export function saveRenstraToStorage(state: RenstraDatabaseState): void {
  try {
    localStorage.setItem(CASCADING_STORAGE_KEY, JSON.stringify(state));
    if (typeof window !== 'undefined') {
      void fetch('/api/sim-db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ renstraState: state }),
      }).catch(() => {});
    }
  } catch (e) {
    console.error('Failed to save cascading Renstra state', e);
  }
}

export function loadRenstraFromStorage(): RenstraDatabaseState {
  try {
    const raw = localStorage.getItem(CASCADING_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 5 && Array.isArray(parsed.programs)) {
        return ensureRenstraTujuans(parsed);
      }
    }
  } catch (e) {
    console.warn('Could not parse stored cascading Renstra, generating default', e);
  }
  return buildInitialRenstraDatabase();
}

export function resetRenstraStorage(): RenstraDatabaseState {
  try {
    localStorage.removeItem(CASCADING_STORAGE_KEY);
  } catch (e) {
    console.error('Failed to remove cascading Renstra state', e);
  }
  const initial = buildInitialRenstraDatabase();
  saveRenstraToStorage(initial);
  return initial;
}

/**
 * Formatting helpers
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
 * Export cascading Renstra to CSV
 */
export function exportCascadingRenstraToCSV(
  programs: RenstraProgram[],
  tujuans?: RenstraTujuan[],
  years: readonly number[] = RENSTRA_YEARS
): string {
  const rows = flattenCascadingRenstra(programs, tujuans);
  const baselinePrev = (years[0] ?? 2025) - 1;
  const headers = [
    'Level',
    'Kode',
    'Nomenklatur Perencanaan',
    'Outcome / Output',
    'Indikator Kinerja',
    'Satuan',
    `Baseline ${baselinePrev}`,
    ...years.flatMap((yr) => [`Target ${yr}`, `Pagu ${yr} (Rp)`]),
    'Status Pagu',
  ];

  const csvRows = [headers.join(',')];

  rows.forEach((r) => {
    const escapeCsv = (str: string | number = '') => {
      const s = String(str);
      return `"${s.replace(/"/g, '""')}"`;
    };

    const statusPagu = r.isPaguAccumulated
      ? 'Akumulasi Otomatis'
      : 'Input Langsung Subkegiatan';

    csvRows.push(
      [
        escapeCsv(r.level.toUpperCase()),
        escapeCsv(r.kode),
        escapeCsv(r.nama),
        escapeCsv(r.outcomeOutput || '-'),
        escapeCsv(r.indikator),
        escapeCsv(r.satuan),
        escapeCsv(r.baseline2024),
        ...years.flatMap((yr) => [
          escapeCsv(r.targets[yr] ?? ''),
          escapeCsv(r.pagu[yr] ?? 0),
        ]),
        escapeCsv(statusPagu),
      ].join(',')
    );
  });

  return csvRows.join('\n');
}
