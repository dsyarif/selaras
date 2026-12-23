/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  MasterBidang,
  MasterPegawai,
  MasterWaliKota,
} from '../types/master';
import {
  RealisasiDatabaseState,
  RenaksiDatabaseState,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
  RenstraTujuan,
  SignatureAlignType,
} from '../types/renstra';
import { formatTanggalIndonesia } from './dokumenPkData';
import {
  formatRkoSatuan,
  normalizeDokumenPenanggungJawab,
  resolveKepalaOpdSignatory,
} from './dokumenRkoData';
import { DEFAULT_WALI_KOTA, inferTingkatJabatanPk } from './masterData';
import { computeAllRealisasiRows } from './realisasiData';
import { DEFAULT_KOP_IMAGE_URL } from './uiPreferences';

export interface RenaksiKopSuratConfig {
  pemdaLine: string;
  opdLine1: string;
  opdLine2: string;
  alamatLine: string;
  kontakLine: string;
  emailLamanLine: string;
}

export const DEFAULT_RENAKSI_KOP_SURAT: RenaksiKopSuratConfig = {
  pemdaLine: 'PEMERINTAH KOTA PEKALONGAN',
  opdLine1: 'BADAN KEPEGAWAIAN DAN PENGEMBANGAN',
  opdLine2: 'SUMBER DAYA MANUSIA',
  alamatLine:
    'Jalan Majapahit Nomor 4 Podosugih, Kota Pekalongan, Provinsi Jawa Tengah',
  kontakLine:
    'Kode Pos 51111 Telepon (0285) 412522 Faksimile (0285) 412522',
  emailLamanLine:
    'Pos-el: bkpsdm@pekalongankota.go.id/ Laman: https://bkpsdm.pekalongankota.go.id/',
};

export interface RenaksiTopTableRow {
  groupKey: string;
  groupSize: number;
  no: string;
  kode: string;
  nama: string;
  indikator: string;
  satuan: string;
  targetTahunan: string;
  sdTw: [string, string, string, string];
}

export interface RenaksiCascadingRow {
  level: 'program' | 'kegiatan' | 'subkegiatan';
  no: string;
  kode: string;
  nama: string;
  indikator: string;
  satuan: string;
  targetTahunan: string;
  sdTw: [string, string, string, string];
  penanggungJawab: string;
}

export interface RenaksiTopSignatory {
  jabatan: string;
  nama: string;
  anchorTte: string;
}

export interface DokumenRenaksiModel {
  year: number;
  tahapan: RenjaTahapanType;
  kopImageUrl: string;
  title: string;
  unitKerjaSubtitle: string;
  kota: string;
  tanggalFormatted: string;
  kopSurat: RenaksiKopSuratConfig;
  tujuanRows: RenaksiTopTableRow[];
  sasaranRows: RenaksiTopTableRow[];
  cascadingRows: RenaksiCascadingRow[];
  topSignatories: RenaksiTopSignatory[];
  signatory: {
    jabatan: string;
    nama: string;
    nip: string;
  };
  ttdAlign: SignatureAlignType;
  includeAnchor: boolean;
  anchorTte: string;
}

export interface BuildDokumenRenaksiParams {
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  renaksiState: RenaksiDatabaseState;
  realisasiState: RealisasiDatabaseState;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  waliKota?: MasterWaliKota;
  selectedYear: number;
  tahapan: RenjaTahapanType;
  tanggalIso: string;
  kopImageUrl?: string;
  ttdAlign?: SignatureAlignType;
  includeAnchor?: boolean;
  anchorTte?: string;
}

export function formatRenaksiNumber(val: number): string {
  const num = Number(val);
  if (!Number.isFinite(num)) return '0';
  const rounded = Math.round((num + Number.EPSILON) * 100) / 100;
  return String(rounded);
}

function formatRenaksiTopQuarterVal(val: number): string {
  const num = Number(val);
  if (!Number.isFinite(num) || Math.abs(num) < 1e-9) return '';
  return formatRenaksiNumber(num);
}

function buildKopSurat(waliKota: MasterWaliKota): RenaksiKopSuratConfig {
  const cleanKota = (waliKota.kota || 'Pekalongan').trim();
  const kotaUpper = cleanKota.toLowerCase().startsWith('kota ')
    ? cleanKota.toUpperCase()
    : `KOTA ${cleanKota.toUpperCase()}`;
  const unitUpper = (waliKota.namaUnitKerja || '').toUpperCase();

  if (
    unitUpper.includes('BADAN KEPEGAWAIAN DAN PENGEMBANGAN') &&
    unitUpper.includes('SUMBER DAYA MANUSIA') &&
    kotaUpper === 'KOTA PEKALONGAN'
  ) {
    return { ...DEFAULT_RENAKSI_KOP_SURAT };
  }

  const strippedOpd = unitUpper
    .replace(new RegExp(`\\s*${kotaUpper}\\s*$`, 'i'), '')
    .trim();
  return {
    pemdaLine: `PEMERINTAH ${kotaUpper}`,
    opdLine1: strippedOpd || DEFAULT_RENAKSI_KOP_SURAT.opdLine1,
    opdLine2: '',
    alamatLine: DEFAULT_RENAKSI_KOP_SURAT.alamatLine,
    kontakLine: DEFAULT_RENAKSI_KOP_SURAT.kontakLine,
    emailLamanLine: DEFAULT_RENAKSI_KOP_SURAT.emailLamanLine,
  };
}

function toAlphaListPrefix(idx: number): string {
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  if (idx < letters.length) {
    return `${letters[idx]}.`;
  }
  return `${idx + 1}.`;
}

function getStructuralSignatoryRank(
  pegawai: MasterPegawai,
  originalIndex: number
): number {
  const tier = inferTingkatJabatanPk(pegawai);
  const jab = (pegawai.jabatan || '').toLowerCase();
  if (tier === 'eselon_iv') {
    if (
      jab.includes('perencanaan') ||
      jab.includes('evaluasi') ||
      jab.includes('keuangan')
    ) {
      return 100 + originalIndex;
    }
    if (jab.includes('umum') || jab.includes('kepegawaian')) {
      return 200 + originalIndex;
    }
    return 250 + originalIndex;
  }
  if (tier === 'eselon_iii') {
    if (jab.includes('sekretaris')) {
      return 300 + originalIndex;
    }
    if (
      jab.includes('pengembangan') ||
      jab.includes('kompetensi') ||
      jab.includes('pka')
    ) {
      return 400 + originalIndex;
    }
    if (jab.includes('mutasi') || jab.includes('promosi')) {
      return 500 + originalIndex;
    }
    if (
      jab.includes('pengadaan') ||
      jab.includes('informasi') ||
      jab.includes('pembinaan') ||
      jab.includes('ppik')
    ) {
      return 600 + originalIndex;
    }
    return 700 + originalIndex;
  }
  return 900 + originalIndex;
}

export function resolveRenaksiTopSignatories(
  pegawaiList: MasterPegawai[]
): RenaksiTopSignatory[] {
  const active = pegawaiList.filter(
    (p) => p.status !== 'Pensiun' && p.status !== 'Tidak Aktif'
  );
  const structural = active
    .map((p, idx) => ({
      pegawai: p,
      tier: inferTingkatJabatanPk(p),
      rank: getStructuralSignatoryRank(p, idx),
    }))
    .filter((entry) => entry.tier === 'eselon_iv' || entry.tier === 'eselon_iii')
    .sort((a, b) => a.rank - b.rank);

  return structural.map((entry, idx) => ({
    jabatan: (entry.pegawai.jabatan || '-').trim(),
    nama: (entry.pegawai.nama || '-').trim(),
    anchorTte: `\${ttd_pengirim${idx + 1}}`,
  }));
}

export function buildDokumenRenaksiModel(
  params: BuildDokumenRenaksiParams
): DokumenRenaksiModel {
  const {
    tujuans = [],
    programs,
    renjaState,
    renaksiState,
    realisasiState,
    bidangList,
    pegawaiList,
    selectedYear,
    tahapan,
    tanggalIso,
    kopImageUrl,
    ttdAlign = 'center',
    includeAnchor = true,
    anchorTte = '',
  } = params;

  const waliKota = params.waliKota || DEFAULT_WALI_KOTA;
  const computedRealisasi = computeAllRealisasiRows({
    selectedYear,
    tahapan,
    tujuans,
    programs,
    renjaState,
    renaksiState,
    realisasiState,
    bidangList,
    pegawaiList,
  });

  const resolveBidangNama = (bidangId: string, fallback = ''): string => {
    const raw = bidangId
      ? bidangList.find((b) => b.id === bidangId)?.nama || fallback
      : fallback;
    return normalizeDokumenPenanggungJawab(raw);
  };

  // 1. Tabel Tujuan & Tabel Sasaran Strategis (merged rowSpan per Tujuan/Sasaran multi-indikator)
  const tujuanRows: RenaksiTopTableRow[] = [];
  let sasSeq = 1;
  const sasaranRows: RenaksiTopTableRow[] = [];

  tujuans.forEach((tuj, tIdx) => {
    const tNo = tIdx + 1;
    let sasSubIdx = 1;

    const activeTujInds = tuj.indikatorList
      .map((indTuj) => ({
        indTuj,
        tRow: computedRealisasi.byNodeKey.get(`indikator_tujuan__${indTuj.id}`),
      }))
      .filter((item) => Boolean(item.tRow));

    activeTujInds.forEach((item, i) => {
      const tRow = item.tRow!;
      tujuanRows.push({
        groupKey: `tuj-${tIdx}`,
        groupSize: i === 0 ? activeTujInds.length : 0,
        no: i === 0 ? String(tNo) : '',
        kode: i === 0 ? `${tNo}.` : '',
        nama: i === 0 ? tuj.nama : '',
        indikator: tRow.indikator,
        satuan: formatRkoSatuan(tRow.satuan),
        targetTahunan: formatRenaksiNumber(tRow.targetTahunan),
        sdTw: [
          formatRenaksiTopQuarterVal(tRow.targetSdTw[0]),
          formatRenaksiTopQuarterVal(tRow.targetSdTw[1]),
          formatRenaksiTopQuarterVal(tRow.targetSdTw[2]),
          formatRenaksiTopQuarterVal(tRow.targetSdTw[3]),
        ],
      });
    });

    tuj.indikatorList.forEach((indTuj) => {
      (indTuj.sasarans || []).forEach((sas) => {
        const activeSasInds = (sas.indikatorList || [])
          .map((indSas) =>
            computedRealisasi.byNodeKey.get(`indikator_sasaran__${indSas.id}`)
          )
          .filter((sRow): sRow is NonNullable<typeof sRow> => Boolean(sRow));

        if (activeSasInds.length > 0) {
          const curNo = String(sasSeq++);
          const curKode = `${tNo}.${sasSubIdx}`;
          activeSasInds.forEach((sRow, i) => {
            sasaranRows.push({
              groupKey: `sas-${tNo}-${sasSubIdx}`,
              groupSize: i === 0 ? activeSasInds.length : 0,
              no: i === 0 ? curNo : '',
              kode: i === 0 ? curKode : '',
              nama: i === 0 ? sas.nama : '',
              indikator: sRow.indikator,
              satuan: formatRkoSatuan(sRow.satuan),
              targetTahunan: formatRenaksiNumber(sRow.targetTahunan),
              sdTw: [
                formatRenaksiTopQuarterVal(sRow.targetSdTw[0]),
                formatRenaksiTopQuarterVal(sRow.targetSdTw[1]),
                formatRenaksiTopQuarterVal(sRow.targetSdTw[2]),
                formatRenaksiTopQuarterVal(sRow.targetSdTw[3]),
              ],
            });
          });
          sasSubIdx++;
        }
      });
    });
  });

  // 2. Tabel Program / Kegiatan / Sub Kegiatan
  const cascadingRows: RenaksiCascadingRow[] = [];

  programs.forEach((prog, pIdx) => {
    const progNo = String(pIdx + 1);

    prog.indikatorList.forEach((ind) => {
      const indRow = computedRealisasi.byNodeKey.get(
        `indikator_program__${ind.id}`
      );
      const childBlocks: RenaksiCascadingRow[] = [];
      const childBidangSet = new Set<string>();
      let kegAlphaIdx = 0;

      ind.kegiatans.forEach((keg) => {
        const kegRow = computedRealisasi.byNodeKey.get(`kegiatan__${keg.kode}`);
        const subRows: RenaksiCascadingRow[] = [];
        const kegBidangSet = new Set<string>();

        keg.subkegiatans.forEach((sub) => {
          const subRow = computedRealisasi.byNodeKey.get(
            `subkegiatan__${sub.kode}`
          );
          if (!subRow) return;

          const subPj =
            resolveBidangNama(subRow.bidangId, subRow.bidangNama) || '-';
          if (subPj && subPj !== '-') {
            kegBidangSet.add(subPj);
            childBidangSet.add(subPj);
          }

          subRows.push({
            level: 'subkegiatan',
            no: '',
            kode: sub.kode,
            nama: subRow.nama,
            indikator: subRow.indikator,
            satuan: formatRkoSatuan(subRow.satuan),
            targetTahunan: formatRenaksiNumber(subRow.targetTahunan),
            sdTw: [
              formatRenaksiNumber(subRow.targetSdTw[0]),
              formatRenaksiNumber(subRow.targetSdTw[1]),
              formatRenaksiNumber(subRow.targetSdTw[2]),
              formatRenaksiNumber(subRow.targetSdTw[3]),
            ],
            penanggungJawab: subPj,
          });
        });

        if (kegRow || subRows.length > 0) {
          const kegPjDirect = kegRow
            ? resolveBidangNama(kegRow.bidangId, kegRow.bidangNama)
            : '';
          const kegPj =
            kegPjDirect || Array.from(kegBidangSet).join('\n') || '-';
          if (kegPjDirect) childBidangSet.add(kegPjDirect);

          if (kegRow) {
            childBlocks.push({
              level: 'kegiatan',
              no: toAlphaListPrefix(kegAlphaIdx),
              kode: keg.kode,
              nama: kegRow.nama,
              indikator: kegRow.indikator,
              satuan: formatRkoSatuan(kegRow.satuan),
              targetTahunan: formatRenaksiNumber(kegRow.targetTahunan),
              sdTw: [
                formatRenaksiNumber(kegRow.targetSdTw[0]),
                formatRenaksiNumber(kegRow.targetSdTw[1]),
                formatRenaksiNumber(kegRow.targetSdTw[2]),
                formatRenaksiNumber(kegRow.targetSdTw[3]),
              ],
              penanggungJawab: kegPj,
            });
            kegAlphaIdx++;
          }
          childBlocks.push(...subRows);
        }
      });

      if (indRow || childBlocks.length > 0) {
        const indTarget = indRow
          ? indRow.targetTahunan
          : Number(ind.targets?.[selectedYear]) || 0;
        const indSdTw: [number, number, number, number] = indRow
          ? indRow.targetSdTw
          : [indTarget, indTarget, indTarget, indTarget];
        const indPjDirect = indRow
          ? resolveBidangNama(indRow.bidangId, indRow.bidangNama)
          : '';
        const progPj =
          indPjDirect || Array.from(childBidangSet).join('\n') || '-';

        cascadingRows.push({
          level: 'program',
          no: progNo,
          kode: prog.kode,
          nama: prog.nama,
          indikator: indRow ? indRow.indikator : ind.nama,
          satuan: formatRkoSatuan(indRow ? indRow.satuan : ind.satuan),
          targetTahunan: formatRenaksiNumber(indTarget),
          sdTw: [
            formatRenaksiNumber(indSdTw[0]),
            formatRenaksiNumber(indSdTw[1]),
            formatRenaksiNumber(indSdTw[2]),
            formatRenaksiNumber(indSdTw[3]),
          ],
          penanggungJawab: progPj,
        });
        cascadingRows.push(...childBlocks);
      }
    });
  });

  const kepala = resolveKepalaOpdSignatory(pegawaiList, waliKota);
  const topSignatories = resolveRenaksiTopSignatories(pegawaiList);
  const cleanAnchorParam = (anchorTte || '').trim();
  const resolvedKepalaAnchor =
    !cleanAnchorParam || cleanAnchorParam === '${ttd_pengirim}'
      ? `\${ttd_pengirim${topSignatories.length + 1}}`
      : cleanAnchorParam;
  const title =
    tahapan === 'Perubahan'
      ? `RENCANA AKSI PERUBAHAN TAHUN ${selectedYear}`
      : `RENCANA AKSI PENETAPAN TAHUN ${selectedYear}`;

  return {
    year: selectedYear,
    tahapan,
    kopImageUrl: (kopImageUrl || '').trim() || DEFAULT_KOP_IMAGE_URL,
    title,
    unitKerjaSubtitle: waliKota.namaUnitKerja,
    kota: (waliKota.kota || 'Pekalongan').trim(),
    tanggalFormatted: formatTanggalIndonesia(tanggalIso),
    kopSurat: buildKopSurat(waliKota),
    tujuanRows,
    sasaranRows,
    cascadingRows,
    topSignatories,
    signatory: {
      jabatan: kepala.jabatan,
      nama: kepala.nama,
      nip: kepala.nip,
    },
    ttdAlign: ttdAlign === 'left' ? 'left' : 'center',
    includeAnchor,
    anchorTte: resolvedKepalaAnchor,
  };
}
