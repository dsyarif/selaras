/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  MasterBidang,
  MasterPegawai,
  MasterWaliKota,
  TingkatJabatanPk,
} from '../types/master';
import {
  AngkasDatabaseState,
  P3kpwPeriodeType,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
  SignatureAlignType,
  UraianTugasDatabaseState,
} from '../types/renstra';
import { nipListIncludes, normalizeNipKey } from './authSession';
import {
  DEFAULT_WALI_KOTA,
  inferTingkatJabatanPk,
  WALIKOTA_ATASAN_KEY,
} from './masterData';
import {
  ComputedRealisasiCollection,
  ComputedRealisasiRow,
} from './realisasiData';
import { makeRenjaRecordKey } from './renjaData';
import {
  computeUraianTugasMetrics,
  getP3kpwPeriodeType,
  isP3kpwRecord,
  matchesUraianTugasTahapan,
  matchesUraianTugasYear,
  normalizeUraianTugasState,
  sortUraianTugasByUrutan,
} from './uraianTugasData';

export interface PkPartyInfo {
  nama: string;
  jabatan: string;
  nip?: string;
  isWaliKota?: boolean;
}

export interface PkIndicatorItem {
  indikator: string;
  targetDisplay: string;
  formulasi: string;
  tipeCapaian: string;
  sumberData: string;
  hideKeterangan?: boolean; // True untuk Uraian Tugas / Uraian Tugas Tim (kolom KETERANGAN dikosongkan pada PK)
}

export interface PkIndicatorGroup {
  no: number;
  sasaranLabel: string;
  items: PkIndicatorItem[];
}

export interface PkTableSection {
  sectionTitle?: string; // Mis. 'TUJUAN' dan 'SASARAN STRATEGIS' untuk Kepala OPD
  groups: PkIndicatorGroup[];
}

export interface PkBudgetRow {
  no: number;
  nama: string;
  anggaran: number;
  keterangan: string; // 'APBD' (Penetapan) atau 'APBD-P' (Perubahan)
}

export interface DokumenPkModel {
  title: string;
  year: number;
  tahapan: RenjaTahapanType;
  unitKerja: string;
  kota: string;
  tanggalFormatted: string;
  tingkatJabatanPk: TingkatJabatanPk;
  isStruktural: boolean;
  pihakPertama: PkPartyInfo;
  pihakKedua: PkPartyInfo;
  sasaranColumnHeader: string;
  sections: PkTableSection[];
  budgetColumnHeader: string; // 'Program' | 'Kegiatan' | 'Sub Kegiatan'
  budgetItems: PkBudgetRow[];
  totalAnggaran: number;
  ttdAlign: SignatureAlignType;
  includeAnchor: boolean;
  anchorPihakPertama: string;
  anchorPihakKedua: string;
}

export interface BuildDokumenPkParams {
  pegawai: MasterPegawai;
  pegawaiList: MasterPegawai[];
  bidangList: MasterBidang[];
  waliKota?: MasterWaliKota;
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  computedRealisasi: ComputedRealisasiCollection;
  uraianTugasState: UraianTugasDatabaseState;
  selectedYear: number;
  tahapan: RenjaTahapanType;
  p3kpwPeriode?: P3kpwPeriodeType;
  tanggalIso: string; // YYYY-MM-DD
  kotaOverride?: string;
  unitKerjaOverride?: string;
  atasanOverrideNip?: string;
  tingkatOverride?: TingkatJabatanPk;
  includeUraianTugas?: boolean;
  ttdAlign?: SignatureAlignType;
  includeAnchor?: boolean;
  anchorPihakPertama?: string;
  anchorPihakKedua?: string;
}

const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatTanggalIndonesia(isoDate: string): string {
  const parts = String(isoDate || '').split('-');
  if (parts.length === 3) {
    const yr = Number(parts[0]);
    const mo = Number(parts[1]);
    const day = Number(parts[2]);
    if (yr > 2000 && mo >= 1 && mo <= 12 && day >= 1 && day <= 31) {
      return `${day} ${BULAN_ID[mo - 1]} ${yr}`;
    }
  }
  const now = new Date();
  return `${now.getDate()} ${BULAN_ID[now.getMonth()]} ${now.getFullYear()}`;
}

export function formatRupiahPk(val: number): string {
  const safe = Number.isFinite(val) ? val : 0;
  return `Rp ${new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)}`;
}

function formatTargetWithSatuan(target: number, satuan: string): string {
  const safe = Number.isFinite(target) ? target : 0;
  // Gunakan titik (.) untuk desimal agar selaras dengan dokumen PK resmi (mis. 0.82, 99.48, 84.02)
  const numStr = Number.isInteger(safe)
    ? String(safe)
    : String(Math.round((safe + Number.EPSILON) * 100) / 100);
  const cleanSat = (satuan || '').trim();
  if (!cleanSat) return numStr;
  if (cleanSat === '%') return `${numStr}%`;
  return `${numStr} ${cleanSat}`;
}

export function resolvePihakKedua(
  pegawai: MasterPegawai,
  tingkat: TingkatJabatanPk,
  pegawaiList: MasterPegawai[],
  bidangList: MasterBidang[],
  waliKota: MasterWaliKota,
  atasanOverrideNip?: string
): PkPartyInfo {
  const explicitNip = (atasanOverrideNip ?? pegawai.atasanNip ?? '').trim();

  if (explicitNip === WALIKOTA_ATASAN_KEY || tingkat === 'kepala_opd') {
    if (
      explicitNip &&
      explicitNip !== WALIKOTA_ATASAN_KEY
    ) {
      const overridePeg = pegawaiList.find(
        (p) => normalizeNipKey(p.nip) === normalizeNipKey(explicitNip)
      );
      if (overridePeg) {
        return {
          nama: overridePeg.nama,
          jabatan: overridePeg.jabatan,
          nip: overridePeg.nip,
          isWaliKota: false,
        };
      }
    }
    return {
      nama: waliKota.nama,
      jabatan: waliKota.jabatan,
      isWaliKota: true,
    };
  }

  if (explicitNip) {
    const matched = pegawaiList.find(
      (p) => normalizeNipKey(p.nip) === normalizeNipKey(explicitNip)
    );
    if (matched) {
      return {
        nama: matched.nama,
        jabatan: matched.jabatan,
        nip: matched.nip,
        isWaliKota: false,
      };
    }
  }

  // Fallback otomatis berbasis struktur organisasi
  const activePegawai = pegawaiList.filter(
    (p) =>
      p.id !== pegawai.id &&
      p.status !== 'Pensiun' &&
      p.status !== 'Tidak Aktif'
  );

  const kepalaOpd = activePegawai.find(
    (p) => inferTingkatJabatanPk(p) === 'kepala_opd'
  );

  if (tingkat === 'eselon_iii') {
    if (kepalaOpd) {
      return {
        nama: kepalaOpd.nama,
        jabatan: kepalaOpd.jabatan,
        nip: kepalaOpd.nip,
      };
    }
  }

  // Untuk Kasubbag atau Pelaksana: cari pimpinan bidangnya terlebih dahulu
  const ownBidang = bidangList.find((b) => b.id === pegawai.bidangId);
  if (ownBidang && ownBidang.nipKepala) {
    const kepalaBidangPeg = activePegawai.find(
      (p) => normalizeNipKey(p.nip) === normalizeNipKey(ownBidang.nipKepala)
    );
    if (kepalaBidangPeg && kepalaBidangPeg.id !== pegawai.id) {
      return {
        nama: kepalaBidangPeg.nama,
        jabatan: kepalaBidangPeg.jabatan,
        nip: kepalaBidangPeg.nip,
      };
    }
  }

  // Untuk Kasubbag di Sekretariat -> Sekretaris
  if (tingkat === 'eselon_iv') {
    const sekretaris = activePegawai.find(
      (p) => inferTingkatJabatanPk(p) === 'eselon_iii'
    );
    if (sekretaris) {
      return {
        nama: sekretaris.nama,
        jabatan: sekretaris.jabatan,
        nip: sekretaris.nip,
      };
    }
  }

  if (kepalaOpd) {
    return {
      nama: kepalaOpd.nama,
      jabatan: kepalaOpd.jabatan,
      nip: kepalaOpd.nip,
    };
  }

  return {
    nama: waliKota.nama,
    jabatan: waliKota.jabatan,
    isWaliKota: true,
  };
}

function groupRowsBySasaran(rows: ComputedRealisasiRow[]): PkIndicatorGroup[] {
  const map = new Map<string, PkIndicatorItem[]>();
  rows.forEach((r) => {
    // Use Outcome/Output for Program, Kegiatan, and Sub Kegiatan so shared outcomes merge automatically.
    const sasaran = (
      r.level === 'subkegiatan'
        ? r.outputSubkegiatan || r.outcomeOutput || r.nama || r.indikator
        : r.level === 'kegiatan' || r.level === 'indikator_program'
        ? r.outcomeOutput || r.nama || r.indikator
        : r.nama || r.indikator
    ).trim();
    const list = map.get(sasaran) || [];
    list.push({
      indikator: r.indikator,
      targetDisplay: formatTargetWithSatuan(r.targetTahunan, r.satuan),
      formulasi: r.detailFormula || r.indikator,
      tipeCapaian: r.tipeCapaian || 'Semakin Tinggi Semakin Baik',
      sumberData: r.sumberData || 'BKPSDM',
      hideKeterangan: false,
    });
    map.set(sasaran, list);
  });

  let idx = 1;
  return Array.from(map.entries()).map(([sasaranLabel, items]) => ({
    no: idx++,
    sasaranLabel,
    items,
  }));
}

export function buildDokumenPkModel(params: BuildDokumenPkParams): DokumenPkModel {
  const {
    pegawai,
    pegawaiList,
    bidangList,
    programs,
    renjaState,
    computedRealisasi,
    uraianTugasState,
    selectedYear,
    tahapan,
    p3kpwPeriode = 'jan_sep',
    tanggalIso,
    kotaOverride,
    unitKerjaOverride,
    atasanOverrideNip,
    tingkatOverride,
    includeUraianTugas = true,
    ttdAlign = 'center',
    includeAnchor = true,
    anchorPihakPertama = '${ttd_pengirim1}',
    anchorPihakKedua = '${ttd_pengirim2}',
  } = params;

  // P3KPW tidak pernah memakai PK Perubahan (selalu Penetapan saja)
  const isPegawaiP3kpw = pegawai.statusKepegawaian === 'P3KPW';
  const effectiveTahapan: RenjaTahapanType = isPegawaiP3kpw
    ? 'Penetapan'
    : tahapan;

  const waliKota: MasterWaliKota = params.waliKota || DEFAULT_WALI_KOTA;
  const tingkat = tingkatOverride || inferTingkatJabatanPk(pegawai);
  const isStruktural = tingkat !== 'fungsional_pelaksana';
  const pihakKedua = resolvePihakKedua(
    pegawai,
    tingkat,
    pegawaiList,
    bidangList,
    waliKota,
    atasanOverrideNip
  );

  const ownedTujuan = computedRealisasi.tujuanRows.filter((r) =>
    nipListIncludes(r.pengampuNips, pegawai.nip)
  );
  const ownedSasaran = computedRealisasi.sasaranRows.filter((r) =>
    nipListIncludes(r.pengampuNips, pegawai.nip)
  );
  const ownedProgram = computedRealisasi.programRows.filter((r) =>
    nipListIncludes(r.pengampuNips, pegawai.nip)
  );
  const ownedKegiatan = computedRealisasi.kegiatanRows.filter((r) =>
    nipListIncludes(r.pengampuNips, pegawai.nip)
  );
  const ownedSubkegiatan = computedRealisasi.subkegiatanRows.filter((r) =>
    nipListIncludes(r.pengampuNips, pegawai.nip)
  );

  const normalizedUtState =
    (uraianTugasState?.version || 1) < 2
      ? normalizeUraianTugasState(uraianTugasState)
      : uraianTugasState;

  // Uraian Tugas milik pegawai diurutkan sesuai kolom `urutan` dokumen
  // serta dipisahkan antara Uraian Tugas (Individu) dan Uraian Tugas Tim
  const myActiveUtRaw = includeUraianTugas
    ? (normalizedUtState.items || []).filter((item) => {
        if (!item || item.isActive === false) return false;
        if (!matchesUraianTugasYear(item, selectedYear)) return false;
        if (!nipListIncludes(item.pengampuNips, pegawai.nip)) return false;
        if (isPegawaiP3kpw) {
          return isP3kpwRecord(item)
            ? getP3kpwPeriodeType(item) === p3kpwPeriode
            : matchesUraianTugasTahapan(item, 'Penetapan');
        }
        return (
          !isP3kpwRecord(item) &&
          matchesUraianTugasTahapan(item, effectiveTahapan)
        );
      })
    : [];
  const myActiveUt = sortUraianTugasByUrutan(myActiveUtRaw);

  const mapUtToGroups = (
    items: typeof myActiveUt
  ): PkIndicatorGroup[] =>
    items.map((rec, idx) => {
      const metrics = computeUraianTugasMetrics(rec, pegawaiList);
      const targetDisplay = formatTargetWithSatuan(
        metrics.targetPeriodeTotal,
        rec.satuan
      );
      return {
        no: idx + 1,
        sasaranLabel: rec.uraianTugas,
        items: [
          {
            indikator: rec.indikator,
            targetDisplay,
            formulasi: '',
            tipeCapaian: '',
            sumberData: '',
            hideKeterangan: true, // Kosongkan kolom KETERANGAN pada Dokumen PK untuk Uraian Tugas / Tim
          },
        ],
      };
    });

  const myUraianTugasIndividuGroups = mapUtToGroups(
    myActiveUt.filter((r) => r.jenis !== 'tim')
  );
  const myUraianTugasTimGroups = mapUtToGroups(
    myActiveUt.filter((r) => r.jenis === 'tim')
  );

  // Sesuaikan penamaan kolom Sasaran & pengelompokan dengan Pohon Kinerja yang diampu pegawai
  let sasaranColumnHeader = 'SASARAN SUB KEGIATAN';
  const sections: PkTableSection[] = [];
  const hasMultiplePokinLevels =
    [
      ownedTujuan.length > 0,
      ownedSasaran.length > 0,
      ownedProgram.length > 0,
      ownedKegiatan.length > 0,
      ownedSubkegiatan.length > 0,
    ].filter(Boolean).length > 1;

  if (tingkat === 'kepala_opd') {
    sasaranColumnHeader = 'TUJUAN DAN SASARAN STRATEGIS';
    const tujSource =
      ownedTujuan.length > 0 ? ownedTujuan : computedRealisasi.tujuanRows;
    const sasSource =
      ownedSasaran.length > 0 ? ownedSasaran : computedRealisasi.sasaranRows;

    if (tujSource.length > 0) {
      sections.push({
        sectionTitle: 'TUJUAN',
        groups: groupRowsBySasaran(tujSource),
      });
    }
    if (sasSource.length > 0) {
      sections.push({
        sectionTitle: 'SASARAN STRATEGIS',
        groups: groupRowsBySasaran(sasSource),
      });
    }
  } else {
    const hasUt =
      myUraianTugasIndividuGroups.length > 0 ||
      myUraianTugasTimGroups.length > 0;
    const needSectionBanner = hasMultiplePokinLevels || hasUt;

    if (ownedTujuan.length > 0) {
      sections.push({
        sectionTitle: needSectionBanner ? 'TUJUAN' : undefined,
        groups: groupRowsBySasaran(ownedTujuan),
      });
    }
    if (ownedSasaran.length > 0) {
      sections.push({
        sectionTitle: needSectionBanner ? 'SASARAN STRATEGIS' : undefined,
        groups: groupRowsBySasaran(ownedSasaran),
      });
    }
    if (ownedProgram.length > 0) {
      sections.push({
        sectionTitle: needSectionBanner ? 'PROGRAM' : undefined,
        groups: groupRowsBySasaran(ownedProgram),
      });
    }
    if (ownedKegiatan.length > 0) {
      sections.push({
        sectionTitle: needSectionBanner ? 'KEGIATAN' : undefined,
        groups: groupRowsBySasaran(ownedKegiatan),
      });
    }
    if (ownedSubkegiatan.length > 0) {
      sections.push({
        sectionTitle: needSectionBanner ? 'SUB KEGIATAN' : undefined,
        groups: groupRowsBySasaran(ownedSubkegiatan),
      });
    }

    // Penamaan kolom sesuai pokin yang diampu pegawai
    const pokinHeaderParts: string[] = [];
    if (ownedTujuan.length > 0 && ownedSasaran.length > 0) {
      pokinHeaderParts.push('TUJUAN DAN SASARAN STRATEGIS');
    } else if (ownedTujuan.length > 0) {
      pokinHeaderParts.push('TUJUAN');
    } else if (ownedSasaran.length > 0) {
      pokinHeaderParts.push('SASARAN STRATEGIS');
    }
    if (ownedProgram.length > 0) pokinHeaderParts.push('SASARAN PROGRAM');
    if (ownedKegiatan.length > 0) pokinHeaderParts.push('SASARAN KEGIATAN');
    if (ownedSubkegiatan.length > 0) {
      pokinHeaderParts.push('SASARAN SUB KEGIATAN');
    }

    if (pokinHeaderParts.length > 0) {
      sasaranColumnHeader = pokinHeaderParts.join(' / ');
    } else if (
      myUraianTugasIndividuGroups.length > 0 ||
      myUraianTugasTimGroups.length > 0
    ) {
      sasaranColumnHeader = 'URAIAN TUGAS';
    } else {
      sasaranColumnHeader =
        tingkat === 'eselon_iii'
          ? 'SASARAN PROGRAM'
          : tingkat === 'eselon_iv'
          ? 'SASARAN KEGIATAN'
          : 'SASARAN SUB KEGIATAN';
    }
  }

  // Lampirkan Uraian Tugas (Individu) & Uraian Tugas Tim secara terpisah
  if (myUraianTugasIndividuGroups.length > 0) {
    sections.push({
      sectionTitle:
        sections.length > 0 || myUraianTugasTimGroups.length > 0
          ? 'URAIAN TUGAS'
          : undefined,
      groups: myUraianTugasIndividuGroups,
    });
  }
  if (myUraianTugasTimGroups.length > 0) {
    sections.push({
      sectionTitle:
        sections.length > 0 || myUraianTugasIndividuGroups.length > 0
          ? 'URAIAN TUGAS TIM'
          : undefined,
      groups: myUraianTugasTimGroups,
    });
  }

  // Bangun Tabel Anggaran khusus Pejabat Struktural
  const ketAnggaran = effectiveTahapan === 'Perubahan' ? 'APBD-P' : 'APBD';
  const activeRenjaMap =
    effectiveTahapan === 'Penetapan'
      ? renjaState.penetapan
      : renjaState.perubahan;

  let budgetColumnHeader = 'Kegiatan';
  const budgetItems: PkBudgetRow[] = [];

  if (isStruktural) {
    if (tingkat === 'kepala_opd') {
      budgetColumnHeader = 'Program';
      let no = 1;
      programs.forEach((prog) => {
        let paguProg = 0;
        prog.indikatorList.forEach((ind) => {
          ind.kegiatans.forEach((keg) => {
            keg.subkegiatans.forEach((sub) => {
              const rec =
                activeRenjaMap[makeRenjaRecordKey(selectedYear, sub.kode)];
              paguProg += Number(rec?.pagu) || 0;
            });
          });
        });
        if (paguProg > 0) {
          budgetItems.push({
            no: no++,
            nama: prog.nama,
            anggaran: paguProg,
            keterangan: ketAnggaran,
          });
        }
      });
    } else if (tingkat === 'eselon_iii') {
      budgetColumnHeader = 'Kegiatan';
      // Ambil seluruh Kegiatan di bawah Program yang diampu pejabat ini
      const kegRefsMap = new Map<string, ComputedRealisasiRow>();
      ownedProgram.forEach((pRow) => {
        (pRow.childRefs || []).forEach((ref) => {
          const child = computedRealisasi.byNodeKey.get(
            `${ref.level}__${ref.refId}`
          );
          if (child && child.paguTahunan > 0) {
            kegRefsMap.set(child.refId, child);
          }
        });
      });
      // Tambahkan juga kegiatan yang diampu langsung
      ownedKegiatan.forEach((kRow) => {
        if (kRow.paguTahunan > 0) {
          kegRefsMap.set(kRow.refId, kRow);
        }
      });
      // Fallback: kegiatan pada bidang pejabat ini
      if (kegRefsMap.size === 0 && pegawai.bidangId) {
        computedRealisasi.kegiatanRows.forEach((kRow) => {
          if (kRow.bidangId === pegawai.bidangId && kRow.paguTahunan > 0) {
            kegRefsMap.set(kRow.refId, kRow);
          }
        });
      }
      let no = 1;
      kegRefsMap.forEach((kRow) => {
        budgetItems.push({
          no: no++,
          nama: kRow.nama,
          anggaran: kRow.paguTahunan,
          keterangan: ketAnggaran,
        });
      });
    } else if (tingkat === 'eselon_iv') {
      budgetColumnHeader = 'Sub Kegiatan';
      const subRefsMap = new Map<string, ComputedRealisasiRow>();
      ownedKegiatan.forEach((kRow) => {
        (kRow.childRefs || []).forEach((ref) => {
          const child = computedRealisasi.byNodeKey.get(
            `${ref.level}__${ref.refId}`
          );
          if (child && child.paguTahunan > 0) {
            subRefsMap.set(child.refId, child);
          }
        });
      });
      ownedSubkegiatan.forEach((sRow) => {
        if (sRow.paguTahunan > 0) {
          subRefsMap.set(sRow.refId, sRow);
        }
      });
      if (subRefsMap.size === 0 && pegawai.bidangId) {
        computedRealisasi.subkegiatanRows.forEach((sRow) => {
          if (sRow.bidangId === pegawai.bidangId && sRow.paguTahunan > 0) {
            subRefsMap.set(sRow.refId, sRow);
          }
        });
      }
      let no = 1;
      subRefsMap.forEach((sRow) => {
        budgetItems.push({
          no: no++,
          nama: sRow.nama,
          anggaran: sRow.paguTahunan,
          keterangan: ketAnggaran,
        });
      });
    }
  }

  const totalAnggaran = budgetItems.reduce((sum, b) => sum + b.anggaran, 0);

  const title =
    effectiveTahapan === 'Perubahan'
      ? `PERJANJIAN KINERJA PERUBAHAN TAHUN ${selectedYear}`
      : `PERJANJIAN KINERJA TAHUN ${selectedYear}`;

  return {
    title,
    year: selectedYear,
    tahapan: effectiveTahapan,
    unitKerja: (unitKerjaOverride || waliKota.namaUnitKerja).trim(),
    kota: (kotaOverride || waliKota.kota || 'Pekalongan').trim(),
    tanggalFormatted: formatTanggalIndonesia(tanggalIso),
    tingkatJabatanPk: tingkat,
    isStruktural,
    pihakPertama: {
      nama: pegawai.nama,
      jabatan: pegawai.jabatan,
      nip: pegawai.nip,
      isWaliKota: false,
    },
    pihakKedua,
    sasaranColumnHeader,
    sections,
    budgetColumnHeader,
    budgetItems,
    totalAnggaran,
    ttdAlign: ttdAlign === 'left' ? 'left' : 'center',
    includeAnchor,
    anchorPihakPertama: anchorPihakPertama.trim() || '${ttd_pengirim1}',
    anchorPihakKedua: anchorPihakKedua.trim() || '${ttd_pengirim2}',
  };
}
