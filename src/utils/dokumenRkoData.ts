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
  AngkasDatabaseState,
  RealisasiDatabaseState,
  RenaksiDatabaseState,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
  RenstraTujuan,
  SignatureAlignType,
} from '../types/renstra';
import {
  calculateAngkasBreakdown,
  makeAngkasKey,
  splitPaguEvenlyMonths,
} from './angkasData';
import { DEFAULT_WALI_KOTA, inferTingkatJabatanPk } from './masterData';
import {
  computeAllRealisasiRows,
  ComputedRealisasiRow,
} from './realisasiData';
import { DEFAULT_KOP_IMAGE_URL } from './uiPreferences';

export const DEFAULT_RKO_SUMBER_DANA_OPTIONS = [
  'DAU',
  'PAD',
  'DAK',
  'DBH',
] as const;

export interface RkoIndicatorLine {
  indikator: string;
  targetAngka: string;
  targetFisikTahunan: string;
  fisikTw: [string, string, string, string];
  fisikAkumTw: [string, string, string, string];
}

export interface RkoTableBlock {
  level: 'program' | 'kegiatan' | 'subkegiatan';
  kode: string;
  nama: string;
  indicators: RkoIndicatorLine[];
  anggaran: number;
  sumberAnggaran: string;
  keuanganTw: [number, number, number, number];
  keuanganAkumTw: [number, number, number, number];
  penanggungJawabLines: string[];
}

export interface KepalaOpdSignatory {
  jabatan: string;
  jabatanUpper: string;
  nama: string;
  pangkatClean: string;
  pangkatGolongan: string;
  nip: string;
}

export interface DokumenRkoModel {
  year: number;
  tahapan: RenjaTahapanType;
  kopImageUrl: string;
  titleLine1: string;
  titleLine2: string;
  blocks: RkoTableBlock[];
  sumberDanaList: string[];
  totalAnggaran: number;
  signatory: KepalaOpdSignatory;
  ttdAlign: SignatureAlignType;
  includeAnchor: boolean;
  anchorTte: string;
}

export interface BuildDokumenRkoParams {
  tujuans?: RenstraTujuan[];
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  renaksiState: RenaksiDatabaseState;
  angkasState: AngkasDatabaseState;
  realisasiState: RealisasiDatabaseState;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  waliKota?: MasterWaliKota;
  selectedYear: number;
  tahapan: RenjaTahapanType;
  kopImageUrl?: string;
  sumberDanaList?: string[];
  sumberDanaByKode?: Record<string, string[]>;
  ttdAlign?: SignatureAlignType;
  includeAnchor?: boolean;
  anchorTte?: string;
}

export function formatRkoNumber(val: number): string {
  const num = Number(val);
  if (!Number.isFinite(num)) return '0';
  const rounded = Math.round((num + Number.EPSILON) * 100) / 100;
  return rounded.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export function formatRkoMoneyCell(val: number): string {
  const num = Number.isFinite(val) ? Math.round(val) : 0;
  return num.toLocaleString('id-ID');
}

export function formatRkoRupiah(val: number): string {
  return `Rp${formatRkoMoneyCell(val)}`;
}

export function formatRkoSatuan(satuan: string): string {
  const s = (satuan || '').trim();
  if (!s || s === '%') return 'Persen';
  if (s.toLowerCase() === 'persen (%)') return 'Persen';
  return s;
}

export function parseSumberDanaString(raw?: string): string[] {
  const tokens = String(raw || '')
    .split(/[,;\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const result: string[] = [];
  tokens.forEach((token) => {
    const key = token.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(token);
    }
  });
  return result;
}

export function formatSumberDanaComma(items: string[]): string {
  return parseSumberDanaString(items.join(', ')).join(', ');
}

export function appendSumberDanaToken(
  existingRaw: string,
  token: string
): string {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) {
    return parseSumberDanaString(existingRaw).join(', ');
  }
  return parseSumberDanaString(`${existingRaw}, ${cleanToken}`).join(', ');
}

export function toggleSumberDanaToken(
  existingRaw: string,
  token: string
): string {
  const target = String(token || '').trim();
  const current = parseSumberDanaString(existingRaw);
  if (!target) return current.join(', ');
  const targetLower = target.toLowerCase();
  const exists = current.some((item) => item.toLowerCase() === targetLower);
  const next = exists
    ? current.filter((item) => item.toLowerCase() !== targetLower)
    : [...current, target];
  return next.join(', ');
}

export function normalizeSumberDanaList(list?: string[]): string[] {
  const cleaned = parseSumberDanaString((list || []).join(', '));
  return cleaned.length > 0 ? cleaned : ['DAU'];
}

export function normalizeDokumenPenanggungJawab(rawName: string): string {
  const clean = String(rawName || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean || clean === '-') return '';
  if (/sub[\s.-]*bag/i.test(clean)) {
    return 'Sekretariat';
  }
  return clean;
}

export function buildShortOpdTitleUpper(
  unitKerja: string,
  kota: string
): string {
  const unitLower = (unitKerja || '').toLowerCase();
  const cleanKota = (kota || 'Pekalongan').trim();
  const kotaUpper = cleanKota.toLowerCase().startsWith('kota ')
    ? cleanKota.toUpperCase()
    : `KOTA ${cleanKota.toUpperCase()}`;

  if (
    unitLower.includes(
      'badan kepegawaian dan pengembangan sumber daya manusia'
    )
  ) {
    return `BKPSDM ${kotaUpper}`;
  }
  return (unitKerja || `BKPSDM ${kotaUpper}`).trim().toUpperCase();
}

export function resolveKepalaOpdSignatory(
  pegawaiList: MasterPegawai[],
  waliKota: MasterWaliKota
): KepalaOpdSignatory {
  const active = pegawaiList.filter(
    (p) => p.status !== 'Pensiun' && p.status !== 'Tidak Aktif'
  );
  const kepala =
    active.find((p) => inferTingkatJabatanPk(p) === 'kepala_opd') ||
    active[0];

  const defaultJab = `Kepala ${waliKota.namaUnitKerja}`;
  const jabatan = kepala?.jabatan?.trim() || defaultJab;
  // Strip kota suffix cleanly if building short title, or keep official title without trailing Kota if long
  const jabatanShortUpper = jabatan
    .replace(/\s+Kota\s+.+$/i, '')
    .trim()
    .toUpperCase();
  const pangkatRaw = (kepala?.pangkatGolongan || 'Pembina Utama Muda (IV/c)').trim();
  const pangkatClean = pangkatRaw.replace(/\s*\([^)]*\)\s*$/, '').trim();

  return {
    jabatan,
    jabatanUpper:
      jabatanShortUpper || 'KEPALA BADAN KEPEGAWAIAN DAN PENGEMBANGAN SUMBER DAYA MANUSIA',
    nama: (kepala?.nama || '-').trim(),
    pangkatClean: pangkatClean || pangkatRaw,
    pangkatGolongan: pangkatRaw,
    nip: (kepala?.nip || '').trim(),
  };
}

function addQuarterVectors(
  target: [number, number, number, number],
  source: [number, number, number, number]
): void {
  target[0] += source[0];
  target[1] += source[1];
  target[2] += source[2];
  target[3] += source[3];
}

function buildIndicatorLineFromRow(row: ComputedRealisasiRow): RkoIndicatorLine {
  const satLabel = formatRkoSatuan(row.satuan);
  const tAngka = formatRkoNumber(row.targetTahunan);
  return {
    indikator: row.indikator,
    targetAngka: tAngka,
    targetFisikTahunan: `${tAngka} ${satLabel}`,
    fisikTw: [
      formatRkoNumber(row.targetTw[0]),
      formatRkoNumber(row.targetTw[1]),
      formatRkoNumber(row.targetTw[2]),
      formatRkoNumber(row.targetTw[3]),
    ],
    fisikAkumTw: [
      formatRkoNumber(row.targetSdTw[0]),
      formatRkoNumber(row.targetSdTw[1]),
      formatRkoNumber(row.targetSdTw[2]),
      formatRkoNumber(row.targetSdTw[3]),
    ],
  };
}

export function buildDokumenRkoModel(
  params: BuildDokumenRkoParams
): DokumenRkoModel {
  const {
    tujuans = [],
    programs,
    renjaState,
    renaksiState,
    angkasState,
    realisasiState,
    bidangList,
    pegawaiList,
    selectedYear,
    tahapan,
    kopImageUrl,
    sumberDanaByKode,
    ttdAlign = 'center',
    includeAnchor = true,
    anchorTte = '${ttd_pengirim}',
  } = params;

  const waliKota = params.waliKota || DEFAULT_WALI_KOTA;
  const globalSumberList = normalizeSumberDanaList(params.sumberDanaList);

  const resolveSubSumberTokens = (
    subKode: string,
    renjaSumber?: string
  ): string[] => {
    const customOverride = sumberDanaByKode?.[subKode];
    if (customOverride && customOverride.length > 0) {
      return normalizeSumberDanaList(customOverride);
    }
    const fromRenja = parseSumberDanaString(renjaSumber);
    if (fromRenja.length > 0) {
      return fromRenja;
    }
    return globalSumberList;
  };

  const resolveRollupSumberLabel = (
    kode: string,
    collectedSet: Set<string>
  ): string => {
    const customOverride = sumberDanaByKode?.[kode];
    if (customOverride && customOverride.length > 0) {
      return normalizeSumberDanaList(customOverride).join(', ');
    }
    if (collectedSet.size > 0) {
      return parseSumberDanaString(Array.from(collectedSet).join(', ')).join(
        ', '
      );
    }
    return globalSumberList.join(', ');
  };

  const computedRealisasi = computeAllRealisasiRows({
    selectedYear,
    tahapan,
    tujuans,
    programs,
    renjaState,
    renaksiState,
    angkasState,
    realisasiState,
    bidangList,
    pegawaiList,
  });

  const activeAngkasMap =
    tahapan === 'Penetapan' ? angkasState.penetapan : angkasState.perubahan;
  const activeRenjaMap =
    tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;

  const resolveBidangNama = (bidangId: string): string => {
    if (!bidangId) return '';
    return bidangList.find((b) => b.id === bidangId)?.nama || '';
  };

  const getSubFinancial = (
    subKode: string,
    pagu: number
  ): {
    padaTw: [number, number, number, number];
    sdTw: [number, number, number, number];
  } => {
    const angkasRec = activeAngkasMap[makeAngkasKey(selectedYear, subKode)];
    const months =
      angkasRec && Array.isArray(angkasRec.months) && angkasRec.months.length === 12
        ? angkasRec.months
        : splitPaguEvenlyMonths(pagu);
    const breakdown = calculateAngkasBreakdown(months);
    return {
      padaTw: breakdown.padaTw,
      sdTw: breakdown.sdTw,
    };
  };

  const blocks: RkoTableBlock[] = [];
  let totalAnggaran = 0;

  programs.forEach((prog) => {
    const progChildBlocks: RkoTableBlock[] = [];
    const progIndLines: RkoIndicatorLine[] = [];
    const progPjSet = new Set<string>();
    const progSumberSet = new Set<string>();
    const progKeuTw: [number, number, number, number] = [0, 0, 0, 0];
    const progKeuAkumTw: [number, number, number, number] = [0, 0, 0, 0];
    let progPagu = 0;

    prog.indikatorList.forEach((ind) => {
      const indRow = computedRealisasi.byNodeKey.get(
        `indikator_program__${ind.id}`
      );
      if (indRow) {
        progIndLines.push(buildIndicatorLineFromRow(indRow));
        const pj = normalizeDokumenPenanggungJawab(
          resolveBidangNama(indRow.bidangId) || indRow.bidangNama
        );
        if (pj) progPjSet.add(pj);
      }

      ind.kegiatans.forEach((keg) => {
        const kegRow = computedRealisasi.byNodeKey.get(`kegiatan__${keg.kode}`);
        const subBlocksForKeg: RkoTableBlock[] = [];
        const kegKeuTw: [number, number, number, number] = [0, 0, 0, 0];
        const kegKeuAkumTw: [number, number, number, number] = [0, 0, 0, 0];
        const kegPjSet = new Set<string>();
        const kegSumberSet = new Set<string>();
        let kegPagu = 0;

        keg.subkegiatans.forEach((sub) => {
          const subRow = computedRealisasi.byNodeKey.get(
            `subkegiatan__${sub.kode}`
          );
          if (!subRow) return;

          const renjaRec = activeRenjaMap[`${selectedYear}__${sub.kode}`];
          const pagu = Number(subRow.paguTahunan || renjaRec?.pagu) || 0;
          const fin = getSubFinancial(sub.kode, pagu);
          const subPj =
            normalizeDokumenPenanggungJawab(
              resolveBidangNama(subRow.bidangId) || subRow.bidangNama
            ) || '-';
          const subSumberTokens = resolveSubSumberTokens(
            sub.kode,
            renjaRec?.sumberDana
          );
          subSumberTokens.forEach((tok) => {
            kegSumberSet.add(tok);
            progSumberSet.add(tok);
          });

          kegPagu += pagu;
          addQuarterVectors(kegKeuTw, fin.padaTw);
          addQuarterVectors(kegKeuAkumTw, fin.sdTw);
          if (subPj && subPj !== '-') {
            kegPjSet.add(subPj);
            progPjSet.add(subPj);
          }

          subBlocksForKeg.push({
            level: 'subkegiatan',
            kode: sub.kode,
            nama: subRow.nama,
            indicators: [buildIndicatorLineFromRow(subRow)],
            anggaran: pagu,
            sumberAnggaran: subSumberTokens.join(', '),
            keuanganTw: fin.padaTw,
            keuanganAkumTw: fin.sdTw,
            penanggungJawabLines: [subPj],
          });
        });

        if (kegRow || subBlocksForKeg.length > 0) {
          progPagu += kegPagu;
          addQuarterVectors(progKeuTw, kegKeuTw);
          addQuarterVectors(progKeuAkumTw, kegKeuAkumTw);

          const kegPjFromRow = kegRow
            ? normalizeDokumenPenanggungJawab(
                resolveBidangNama(kegRow.bidangId) || kegRow.bidangNama
              )
            : '';
          if (kegPjFromRow) {
            kegPjSet.add(kegPjFromRow);
            progPjSet.add(kegPjFromRow);
          }
          const kegPjLines =
            kegPjSet.size > 0 ? Array.from(kegPjSet) : ['-'];

          if (kegRow) {
            progChildBlocks.push({
              level: 'kegiatan',
              kode: keg.kode,
              nama: kegRow.nama,
              indicators: [buildIndicatorLineFromRow(kegRow)],
              anggaran: kegPagu,
              sumberAnggaran: resolveRollupSumberLabel(keg.kode, kegSumberSet),
              keuanganTw: kegKeuTw,
              keuanganAkumTw: kegKeuAkumTw,
              penanggungJawabLines: kegPjLines,
            });
          }
          progChildBlocks.push(...subBlocksForKeg);
        }
      });
    });

    if (progIndLines.length > 0 || progChildBlocks.length > 0) {
      totalAnggaran += progPagu;
      const fallbackIndicators: RkoIndicatorLine[] =
        progIndLines.length > 0
          ? progIndLines
          : prog.indikatorList.map((ind) => ({
              indikator: ind.nama,
              targetAngka: formatRkoNumber(Number(ind.targets?.[selectedYear]) || 0),
              targetFisikTahunan: `${formatRkoNumber(
                Number(ind.targets?.[selectedYear]) || 0
              )} ${formatRkoSatuan(ind.satuan)}`,
              fisikTw: ['0', '0', '0', '0'],
              fisikAkumTw: ['0', '0', '0', '0'],
            }));

      blocks.push({
        level: 'program',
        kode: prog.kode,
        nama: prog.nama.toUpperCase(),
        indicators: fallbackIndicators,
        anggaran: progPagu,
        sumberAnggaran: resolveRollupSumberLabel(prog.kode, progSumberSet),
        keuanganTw: progKeuTw,
        keuanganAkumTw: progKeuAkumTw,
        penanggungJawabLines:
          progPjSet.size > 0 ? Array.from(progPjSet) : ['-'],
      });
      blocks.push(...progChildBlocks);
    }
  });

  const titleLine1 =
    tahapan === 'Perubahan'
      ? 'RENCANA KERJA OPERASIONAL (RKO) PERUBAHAN'
      : 'RENCANA KERJA OPERASIONAL (RKO) PENETAPAN';
  const titleLine2 = `${buildShortOpdTitleUpper(
    waliKota.namaUnitKerja,
    waliKota.kota
  )} TAHUN ${selectedYear}`;

  return {
    year: selectedYear,
    tahapan,
    kopImageUrl: (kopImageUrl || '').trim() || DEFAULT_KOP_IMAGE_URL,
    titleLine1,
    titleLine2,
    blocks,
    sumberDanaList: globalSumberList,
    totalAnggaran,
    signatory: resolveKepalaOpdSignatory(pegawaiList, waliKota),
    ttdAlign: ttdAlign === 'left' ? 'left' : 'center',
    includeAnchor,
    anchorTte: anchorTte.trim() || '${ttd_pengirim}',
  };
}
