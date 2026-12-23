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
  RenjaDatabaseState,
  RenjaIndikatorMetaRecord,
  RenjaSubkegiatanRecord,
  RenjaTahapanType,
  RenstraKegiatan,
  RenstraProgram,
  RenstraTujuan,
  SignatureAlignType,
} from '../types/renstra';
import { formatTanggalIndonesia } from './dokumenPkData';
import {
  formatRkoSatuan,
  KepalaOpdSignatory,
  resolveKepalaOpdSignatory,
} from './dokumenRkoData';
import { DEFAULT_WALI_KOTA } from './masterData';
import { makeRenjaMetaKey, makeRenjaRecordKey } from './renjaData';
import { DEFAULT_KOP_IMAGE_URL } from './uiPreferences';

export type RktDataSourceMode = 'auto' | 'renstra' | 'Penetapan' | 'Perubahan';
export type RktResolvedSource = 'Renstra' | 'Penetapan' | 'Perubahan';

export interface RktTableRow {
  showTujuan: boolean;
  tujuanUraian: string;
  showIndTujuan: boolean;
  indTujuanNama: string;
  indTujuanTarget: string;
  showSasaran: boolean;
  sasaranUraian: string;
  showIndSasaran: boolean;
  indSasaranNama: string;
  indSasaranTarget: string;
  showProgram: boolean;
  programUraian: string;
  showIndProgram: boolean;
  indProgramNama: string;
  indProgramTarget: string;
  kegiatanUraian: string;
  indKegiatanNama: string;
  indKegiatanTarget: string;
}

export interface DokumenRktModel {
  year: number;
  resolvedSource: RktResolvedSource;
  kopImageUrl: string;
  titleLine1: string;
  titleLine2: string;
  titleLine3: string;
  kota: string;
  tanggalFormatted: string;
  rows: RktTableRow[];
  signatory: KepalaOpdSignatory;
  ttdAlign: SignatureAlignType;
  includeAnchor: boolean;
  anchorTte: string;
}

export interface BuildDokumenRktParams {
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  waliKota?: MasterWaliKota;
  selectedYear: number;
  sourceMode?: RktDataSourceMode;
  tahapan?: RenjaTahapanType;
  tanggalIso: string;
  kopImageUrl?: string;
  ttdAlign?: SignatureAlignType;
  includeAnchor?: boolean;
  anchorTte?: string;
}

export function normalizeRktProgramCode(kode: string): string {
  return String(kode || '')
    .trim()
    .split('.')
    .map((seg) => {
      const stripped = seg.replace(/^0+(?=\d)/, '');
      return stripped || seg;
    })
    .join('.');
}

export function formatRktTargetNumber(val: number | string | undefined): string {
  if (val === undefined || val === null || val === '') return '0';
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(',', '.');
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed)) return val.trim();
    return (Math.round((parsed + Number.EPSILON) * 100) / 100).toLocaleString(
      'id-ID',
      {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }
    );
  }
  if (!Number.isFinite(val)) return '0';
  const rounded = Math.round((val + Number.EPSILON) * 100) / 100;
  return rounded.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export function formatRktTargetDisplay(
  target: number | string | undefined,
  satuan: string
): string {
  const numStr = formatRktTargetNumber(target);
  const satClean = formatRkoSatuan(satuan);
  const satLower = satClean.toLowerCase();

  if (satLower === 'persen' || satLower === '%') {
    return `${numStr}%`;
  }
  if (
    satLower === 'indeks' ||
    satLower === 'skor' ||
    satLower === 'nilai' ||
    !satClean
  ) {
    return numStr;
  }
  return `${numStr} ${satClean}`;
}

function hasActiveRenjaForYear(
  renjaState: RenjaDatabaseState,
  tahapan: RenjaTahapanType,
  year: number
): boolean {
  const subMap =
    tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;
  const subActive = Object.values(subMap || {}).some(
    (rec: RenjaSubkegiatanRecord) =>
      rec &&
      rec.year === year &&
      (rec.isActive === true ||
        (rec.isActive !== false &&
          (Number(rec.pagu) > 0 || Number(rec.target) > 0)))
  );
  if (subActive) return true;

  const metaMap =
    (tahapan === 'Penetapan'
      ? renjaState.metaPenetapan
      : renjaState.metaPerubahan) || {};
  return Object.values(metaMap).some(
    (m: RenjaIndikatorMetaRecord) =>
      m &&
      m.year === year &&
      (m.isActive === true ||
        (m.isActive !== false && Number(m.target) > 0))
  );
}

function resolveKotaLabel(kota: string): string {
  const clean = (kota || 'Pekalongan').trim();
  if (!clean) return 'Kota Pekalongan';
  if (/^kota\s+/i.test(clean) || /^kab/i.test(clean)) return clean;
  return `Kota ${clean}`;
}

function resolveSimpleKota(kota: string): string {
  return (kota || 'Pekalongan').trim().replace(/^Kota\s+/i, '').trim() || 'Pekalongan';
}

export function buildDokumenRktModel(
  params: BuildDokumenRktParams
): DokumenRktModel {
  const {
    tujuans = [],
    programs = [],
    renjaState,
    pegawaiList,
    waliKota = DEFAULT_WALI_KOTA,
    selectedYear,
    sourceMode = 'auto',
    tahapan = 'Penetapan',
    tanggalIso,
    kopImageUrl,
    ttdAlign = 'center',
    includeAnchor = true,
    anchorTte = '${ttd_pengirim}',
  } = params;

  let resolvedSource: RktResolvedSource = 'Renstra';
  if (sourceMode === 'renstra') {
    resolvedSource = 'Renstra';
  } else if (sourceMode === 'Penetapan' || sourceMode === 'Perubahan') {
    resolvedSource = sourceMode;
  } else {
    resolvedSource = hasActiveRenjaForYear(renjaState, tahapan, selectedYear)
      ? tahapan
      : 'Renstra';
  }

  const useRenja = resolvedSource === 'Penetapan' || resolvedSource === 'Perubahan';
  const subMap =
    resolvedSource === 'Perubahan' ? renjaState.perubahan : renjaState.penetapan;
  const metaMap =
    (resolvedSource === 'Perubahan'
      ? renjaState.metaPerubahan
      : renjaState.metaPenetapan) || {};

  const isKegiatanActiveInRenja = (keg: RenstraKegiatan): boolean => {
    if (!useRenja) return true;
    const kKey = makeRenjaMetaKey(selectedYear, 'kegiatan', keg.kode);
    const kMeta = metaMap[kKey];
    if (kMeta?.isActive === false) return false;
    if (kMeta?.isActive === true) return true;

    const anySubActive = keg.subkegiatans.some((sub) => {
      const sKey = makeRenjaRecordKey(selectedYear, sub.kode);
      const sRec = subMap?.[sKey];
      if (!sRec) return false;
      return (
        sRec.isActive === true ||
        (sRec.isActive !== false &&
          (Number(sRec.pagu) > 0 || Number(sRec.target) > 0))
      );
    });
    if (anySubActive) return true;
    const kTarget = kMeta?.target ?? keg.targets[selectedYear] ?? 0;
    return Number(kTarget) > 0;
  };

  // Build program lookup supporting both raw & normalized codes (e.g. 05.03.02 <-> 5.03.02)
  const programByNormCode = new Map<string, RenstraProgram>();
  programs.forEach((p) => {
    programByNormCode.set(normalizeRktProgramCode(p.kode), p);
  });

  const visitedProgramIds = new Set<string>();
  const rows: RktTableRow[] = [];

  const appendProgramRows = (
    prog: RenstraProgram,
    context: {
      tujuanKey: string;
      tujuanUraian: string;
      indTujKey: string;
      indTujuanNama: string;
      indTujuanTarget: string;
      sasKey: string;
      sasaranUraian: string;
      indSasKey: string;
      indSasaranNama: string;
      indSasaranTarget: string;
    },
    seenFlags: {
      tujuan: Set<string>;
      indTujuan: Set<string>;
      sasaran: Set<string>;
      indSasaran: Set<string>;
    }
  ) => {
    visitedProgramIds.add(prog.id);
    const progKey = prog.id || prog.kode;

    prog.indikatorList.forEach((indProg) => {
      const pMeta = useRenja
        ? metaMap[makeRenjaMetaKey(selectedYear, 'indikator_program', indProg.id)]
        : undefined;
      if (useRenja && pMeta?.isActive === false) return;

      const pTarget = pMeta?.target ?? indProg.targets[selectedYear] ?? 0;
      const pSatuan = pMeta?.satuan || indProg.satuan;
      const pTargetText = formatRktTargetDisplay(pTarget, pSatuan);
      const indProgKey = indProg.id;

      const activeKegs = indProg.kegiatans.filter(isKegiatanActiveInRenja);
      if (activeKegs.length === 0) return;

      activeKegs.forEach((keg) => {
        const kMeta = useRenja
          ? metaMap[makeRenjaMetaKey(selectedYear, 'kegiatan', keg.kode)]
          : undefined;
        const kTarget = kMeta?.target ?? keg.targets[selectedYear] ?? 0;
        const kSatuan = kMeta?.satuan || keg.satuan;
        const kTargetText = formatRktTargetDisplay(kTarget, kSatuan);

        const showTujuan =
          Boolean(context.tujuanKey) && !seenFlags.tujuan.has(context.tujuanKey);
        if (showTujuan) seenFlags.tujuan.add(context.tujuanKey);

        const showIndTujuan =
          Boolean(context.indTujKey) &&
          !seenFlags.indTujuan.has(context.indTujKey);
        if (showIndTujuan) seenFlags.indTujuan.add(context.indTujKey);

        const showSasaran =
          Boolean(context.sasKey) && !seenFlags.sasaran.has(context.sasKey);
        if (showSasaran) seenFlags.sasaran.add(context.sasKey);

        const showIndSasaran =
          Boolean(context.indSasKey) &&
          !seenFlags.indSasaran.has(context.indSasKey);
        if (showIndSasaran) seenFlags.indSasaran.add(context.indSasKey);

        const showProgram = !seenProgramKeys.has(progKey);
        if (showProgram) seenProgramKeys.add(progKey);

        const showIndProgram = !seenIndProgKeys.has(indProgKey);
        if (showIndProgram) seenIndProgKeys.add(indProgKey);

        rows.push({
          showTujuan,
          tujuanUraian: context.tujuanUraian,
          showIndTujuan,
          indTujuanNama: context.indTujuanNama,
          indTujuanTarget: context.indTujuanTarget,
          showSasaran,
          sasaranUraian: context.sasaranUraian,
          showIndSasaran,
          indSasaranNama: context.indSasaranNama,
          indSasaranTarget: context.indSasaranTarget,
          showProgram,
          programUraian: prog.nama,
          showIndProgram,
          indProgramNama: indProg.nama,
          indProgramTarget: pTargetText,
          kegiatanUraian: keg.nama,
          indKegiatanNama: keg.indikator,
          indKegiatanTarget: kTargetText,
        });
      });
    });
  };

  const seenFlags = {
    tujuan: new Set<string>(),
    indTujuan: new Set<string>(),
    sasaran: new Set<string>(),
    indSasaran: new Set<string>(),
  };
  const seenProgramKeys = new Set<string>();
  const seenIndProgKeys = new Set<string>();

  tujuans.forEach((tuj) => {
    tuj.indikatorList.forEach((indTuj) => {
      const tMeta = useRenja
        ? metaMap[makeRenjaMetaKey(selectedYear, 'indikator_tujuan', indTuj.id)]
        : undefined;
      if (useRenja && tMeta?.isActive === false) return;

      const tTarget = tMeta?.target ?? indTuj.targets[selectedYear] ?? 0;
      const tSatuan = tMeta?.satuan || indTuj.satuan;
      const indTujTargetText = formatRktTargetDisplay(tTarget, tSatuan);

      indTuj.sasarans.forEach((sas) => {
        sas.indikatorList.forEach((indSas) => {
          const sMeta = useRenja
            ? metaMap[
                makeRenjaMetaKey(selectedYear, 'indikator_sasaran', indSas.id)
              ]
            : undefined;
          if (useRenja && sMeta?.isActive === false) return;

          const sTarget = sMeta?.target ?? indSas.targets[selectedYear] ?? 0;
          const sSatuan = sMeta?.satuan || indSas.satuan;
          const indSasTargetText = formatRktTargetDisplay(sTarget, sSatuan);

          const mappedProgs = (indSas.programKodes || [])
            .map((code) => programByNormCode.get(normalizeRktProgramCode(code)))
            .filter((p): p is RenstraProgram => Boolean(p));

          mappedProgs.forEach((prog) => {
            appendProgramRows(
              prog,
              {
                tujuanKey: tuj.id || tuj.kode,
                tujuanUraian: tuj.nama,
                indTujKey: indTuj.id,
                indTujuanNama: indTuj.nama,
                indTujuanTarget: indTujTargetText,
                sasKey: sas.id || sas.kode,
                sasaranUraian: sas.nama,
                indSasKey: indSas.id,
                indSasaranNama: indSas.nama,
                indSasaranTarget: indSasTargetText,
              },
              seenFlags
            );
          });
        });
      });
    });
  });

  // Append any unmapped programs so nothing is silently omitted
  programs.forEach((prog) => {
    if (visitedProgramIds.has(prog.id)) return;
    appendProgramRows(
      prog,
      {
        tujuanKey: '',
        tujuanUraian: '',
        indTujKey: '',
        indTujuanNama: '',
        indTujuanTarget: '',
        sasKey: '',
        sasaranUraian: '',
        indSasKey: '',
        indSasaranNama: '',
        indSasaranTarget: '',
      },
      seenFlags
    );
  });

  const signatory = resolveKepalaOpdSignatory(pegawaiList, waliKota);
  const unitName =
    waliKota.namaUnitKerja ||
    'Badan Kepegawaian dan Pengembangan Sumber Daya Manusia';
  const kotaWithPrefix = resolveKotaLabel(waliKota.kota);
  const titleLine3 = unitName.toLowerCase().includes(kotaWithPrefix.toLowerCase())
    ? unitName
    : `${unitName} ${kotaWithPrefix}`;

  return {
    year: selectedYear,
    resolvedSource,
    kopImageUrl: kopImageUrl || DEFAULT_KOP_IMAGE_URL,
    titleLine1: 'RENCANA KINERJA TAHUNAN (RKT)',
    titleLine2: `TAHUN ${selectedYear}`,
    titleLine3,
    kota: resolveSimpleKota(waliKota.kota),
    tanggalFormatted: formatTanggalIndonesia(tanggalIso),
    rows,
    signatory,
    ttdAlign,
    includeAnchor,
    anchorTte: anchorTte || '${ttd_pengirim}',
  };
}
