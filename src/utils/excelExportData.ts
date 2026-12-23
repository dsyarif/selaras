/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MasterBidang, MasterPegawai, MasterSatuan } from '../types/master';
import {
  AngkasDatabaseState,
  P3kpwPeriodeType,
  RealisasiBelanjaItem,
  RenaksiTipeIndikator,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
  RenstraTujuan,
  UraianTugasRecord,
} from '../types/renstra';
import { formatAuditStamp } from './auditTrail';
import { makeAngkasKey } from './angkasData';
import {
  FORMULA_SHORT_LABELS,
  ComputedRealisasiRow,
} from './realisasiData';
import { getMonthLabel } from './realisasiAnggaranData';
import { makeRenjaMetaKey, makeRenjaRecordKey } from './renjaData';
import {
  getP3kpwPeriodeType,
  isP3kpwRecord,
  normalizeQuarterlyNullableTuple,
  sortUraianTugasByUrutan,
} from './uraianTugasData';
import { XlsxSheetSpec } from './xlsxGenerator';

type XlsxCellValue = string | number | null | undefined;

function toExcelScalar(val: string | number | null | undefined): XlsxCellValue {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : '';
  }
  return String(val);
}

// ---------------------------------------------------------------------------
// 1. MASTER DATA (PEGAWAI / BIDANG / SATUAN)
// ---------------------------------------------------------------------------

export function buildMasterPegawaiExportSheets(
  pegawaiList: MasterPegawai[],
  bidangList: MasterBidang[]
): XlsxSheetSpec[] {
  const bidangById = new Map(bidangList.map((b) => [b.id, b.nama || b.singkatan]));
  const rows: XlsxCellValue[][] = pegawaiList.map((p) => [
    p.nip,
    p.nama,
    p.jabatan,
    bidangById.get(p.bidangId) || p.bidangNama || '',
    p.statusKepegawaian || 'PNS',
    p.pangkatGolongan || '',
    p.email || '',
    p.noWhatsapp || p.telepon || '',
  ]);

  return [
    {
      name: 'Data Pegawai',
      headers: [
        'NIP',
        'Nama Lengkap',
        'Jabatan',
        'Bidang / Unit',
        'Status Kepegawaian',
        'Pangkat / Golongan',
        'Email',
        'No WhatsApp',
      ],
      rows,
      colWidths: [22, 28, 32, 26, 18, 20, 26, 18],
    },
  ];
}

export function buildMasterBidangExportSheets(
  bidangList: MasterBidang[]
): XlsxSheetSpec[] {
  const rows: XlsxCellValue[][] = bidangList.map((b) => [
    b.kode,
    b.nama,
    b.singkatan,
    b.kepalaBidang,
    b.nipKepala,
    b.jumlahPegawai,
    b.deskripsi || '',
  ]);

  return [
    {
      name: 'Data Bidang',
      headers: [
        'Kode',
        'Nama Bidang',
        'Singkatan',
        'Kepala Bidang',
        'NIP Kepala',
        'Jumlah Pegawai',
        'Keterangan',
      ],
      rows,
      colWidths: [14, 34, 16, 26, 22, 16, 36],
    },
  ];
}

export function buildMasterSatuanExportSheets(
  satuanList: MasterSatuan[]
): XlsxSheetSpec[] {
  const rows: XlsxCellValue[][] = satuanList.map((s) => [
    s.nama,
    s.kategori,
    s.deskripsi || '',
  ]);

  return [
    {
      name: 'Data Satuan',
      headers: ['Nama Satuan', 'Kategori', 'Keterangan'],
      rows,
      colWidths: [20, 18, 42],
    },
  ];
}

// ---------------------------------------------------------------------------
// 2. DATA RENSTRA (5 LEVEL / 5 SHEETS DINAMIS PER TAHUN)
// ---------------------------------------------------------------------------

export function buildRenstraExportSheets(
  tujuans: RenstraTujuan[],
  programs: RenstraProgram[],
  years: number[]
): XlsxSheetSpec[] {
  const targetHeaders = years.map((y) => `Target ${y}`);
  const paguHeaders = years.map((y) => `Pagu ${y}`);

  const tujuanRows: XlsxCellValue[][] = [];
  const sasaranRows: XlsxCellValue[][] = [];

  tujuans.forEach((t) => {
    t.indikatorList.forEach((ind) => {
      tujuanRows.push([
        t.kode,
        t.nama,
        ind.nama,
        ind.satuan,
        ...years.map((y) => toExcelScalar(ind.targets[y])),
        ...years.map((y) => toExcelScalar(ind.pagu[y] || 0)),
      ]);
      ind.sasarans.forEach((sas) => {
        sas.indikatorList.forEach((indSas) => {
          sasaranRows.push([
            t.kode,
            sas.kode,
            sas.nama,
            indSas.nama,
            indSas.satuan,
            ...years.map((y) => toExcelScalar(indSas.targets[y])),
            ...years.map((y) => toExcelScalar(indSas.pagu[y] || 0)),
          ]);
        });
      });
    });
  });

  const programRows: XlsxCellValue[][] = [];
  const kegiatanRows: XlsxCellValue[][] = [];
  const subkegiatanRows: XlsxCellValue[][] = [];

  programs.forEach((prog) => {
    prog.indikatorList.forEach((indProg) => {
      programRows.push([
        prog.kode,
        prog.nama,
        indProg.nama,
        indProg.satuan,
        ...years.map((y) => toExcelScalar(indProg.targets[y])),
        ...years.map((y) => toExcelScalar(indProg.pagu[y] || 0)),
      ]);

      indProg.kegiatans.forEach((keg) => {
        kegiatanRows.push([
          prog.kode,
          keg.kode,
          keg.nama,
          keg.indikator,
          keg.satuan,
          ...years.map((y) => toExcelScalar(keg.targets[y])),
          ...years.map((y) => toExcelScalar(keg.pagu[y] || 0)),
        ]);

        keg.subkegiatans.forEach((sub) => {
          subkegiatanRows.push([
            keg.kode,
            sub.kode,
            sub.nama,
            sub.indikator,
            sub.satuan,
            ...years.map((y) => toExcelScalar(sub.targets[y])),
            ...years.map((y) => toExcelScalar(sub.pagu[y] || 0)),
          ]);
        });
      });
    });
  });

  const yearWidths = [
    ...years.map(() => 13),
    ...years.map(() => 16),
  ];

  return [
    {
      name: 'Tujuan',
      headers: ['Kode Tujuan', 'Tujuan', 'Indikator Tujuan', 'Satuan', ...targetHeaders, ...paguHeaders],
      rows: tujuanRows,
      colWidths: [14, 34, 34, 14, ...yearWidths],
    },
    {
      name: 'Sasaran',
      headers: ['Kode Tujuan', 'Kode Sasaran', 'Sasaran Strategis', 'Indikator Sasaran', 'Satuan', ...targetHeaders, ...paguHeaders],
      rows: sasaranRows,
      colWidths: [14, 14, 34, 34, 14, ...yearWidths],
    },
    {
      name: 'Program',
      headers: ['Kode Program', 'Nama Program', 'Indikator Program', 'Satuan', ...targetHeaders, ...paguHeaders],
      rows: programRows,
      colWidths: [16, 36, 34, 14, ...yearWidths],
    },
    {
      name: 'Kegiatan',
      headers: ['Kode Program', 'Kode Kegiatan', 'Nama Kegiatan', 'Indikator Kegiatan', 'Satuan', ...targetHeaders, ...paguHeaders],
      rows: kegiatanRows,
      colWidths: [16, 18, 36, 34, 14, ...yearWidths],
    },
    {
      name: 'Sub Kegiatan',
      headers: ['Kode Kegiatan', 'Kode Sub Kegiatan', 'Nama Sub Kegiatan', 'Indikator Sub Kegiatan', 'Satuan', ...targetHeaders, ...paguHeaders],
      rows: subkegiatanRows,
      colWidths: [18, 22, 38, 36, 14, ...yearWidths],
    },
  ];
}

// ---------------------------------------------------------------------------
// 3. DATA RENJA (PERSIS KOLOM IMPOR: Kode, Nomenklatur, Target, Pagu, Satuan)
// ---------------------------------------------------------------------------

export function buildRenjaExportSheets(params: {
  tujuans?: RenstraTujuan[];
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  selectedYear: number;
  tahapan: RenjaTahapanType;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
}): XlsxSheetSpec[] {
  const {
    tujuans = [],
    programs,
    renjaState,
    selectedYear,
    tahapan,
    bidangList,
    pegawaiList,
  } = params;

  const subMap =
    tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;
  const metaMap =
    (tahapan === 'Penetapan'
      ? renjaState.metaPenetapan
      : renjaState.metaPerubahan) || {};

  const bidangById = new Map(bidangList.map((b) => [b.id, b.nama || b.singkatan]));
  const pegawaiByNip = new Map(pegawaiList.map((p) => [p.nip.replace(/\D/g, '') || p.nip, p.nama]));

  const resolvePengampuNames = (nips?: string[], singleNip?: string): string => {
    const list = nips && nips.length > 0 ? nips : singleNip ? [singleNip] : [];
    return list
      .map((n) => {
        const clean = n.replace(/\D/g, '') || n;
        return pegawaiByNip.get(clean) || n;
      })
      .filter(Boolean)
      .join(', ');
  };

  const subRows: XlsxCellValue[][] = [];
  const parentRows: XlsxCellValue[][] = [];

  tujuans.forEach((t) => {
    t.indikatorList.forEach((ind) => {
      const mKey = makeRenjaMetaKey(selectedYear, 'indikator_tujuan', ind.id);
      const meta = metaMap[mKey];
      const targetVal = meta?.target ?? ind.targets[selectedYear] ?? 0;
      const isAktif =
        meta?.isActive ??
        (Number(targetVal) > 0 || (meta?.pengampuNips?.length || 0) > 0);
      parentRows.push([
        'Indikator Tujuan',
        t.kode,
        t.nama,
        ind.nama,
        toExcelScalar(targetVal),
        meta?.satuan || ind.satuan,
        meta?.bidangId ? bidangById.get(meta.bidangId) || '' : '',
        resolvePengampuNames(meta?.pengampuNips),
        meta?.tipeIndikator || 'akumulatif',
        meta?.formula || 'nilai_tunggal',
        isAktif ? 'Aktif' : 'Nonaktif',
        formatAuditStamp(meta?.updatedAt, meta?.updatedBy),
      ]);

      ind.sasarans.forEach((sas) => {
        sas.indikatorList.forEach((indSas) => {
          const sKey = makeRenjaMetaKey(selectedYear, 'indikator_sasaran', indSas.id);
          const sMeta = metaMap[sKey];
          const sTarget = sMeta?.target ?? indSas.targets[selectedYear] ?? 0;
          const sAktif =
            sMeta?.isActive ??
            (Number(sTarget) > 0 || (sMeta?.pengampuNips?.length || 0) > 0);
          parentRows.push([
            'Indikator Sasaran',
            sas.kode,
            sas.nama,
            indSas.nama,
            toExcelScalar(sTarget),
            sMeta?.satuan || indSas.satuan,
            sMeta?.bidangId ? bidangById.get(sMeta.bidangId) || '' : '',
            resolvePengampuNames(sMeta?.pengampuNips),
            sMeta?.tipeIndikator || 'akumulatif',
            sMeta?.formula || 'nilai_tunggal',
            sAktif ? 'Aktif' : 'Nonaktif',
            formatAuditStamp(sMeta?.updatedAt, sMeta?.updatedBy),
          ]);
        });
      });
    });
  });

  programs.forEach((prog) => {
    prog.indikatorList.forEach((indProg) => {
      const pKey = makeRenjaMetaKey(selectedYear, 'indikator_program', indProg.id);
      const pMeta = metaMap[pKey];
      const pTarget = pMeta?.target ?? indProg.targets[selectedYear] ?? 0;
      const pAktif =
        pMeta?.isActive ??
        (Number(pTarget) > 0 || (pMeta?.pengampuNips?.length || 0) > 0);
      parentRows.push([
        'Indikator Program',
        prog.kode,
        prog.nama,
        indProg.nama,
        toExcelScalar(pTarget),
        pMeta?.satuan || indProg.satuan,
        pMeta?.bidangId ? bidangById.get(pMeta.bidangId) || '' : '',
        resolvePengampuNames(pMeta?.pengampuNips),
        pMeta?.tipeIndikator || 'akumulatif',
        pMeta?.formula || 'nilai_tunggal',
        pAktif ? 'Aktif' : 'Nonaktif',
        formatAuditStamp(pMeta?.updatedAt, pMeta?.updatedBy),
      ]);

      indProg.kegiatans.forEach((keg) => {
        const kKey = makeRenjaMetaKey(selectedYear, 'kegiatan', keg.kode);
        const kMeta = metaMap[kKey];
        const kTarget = kMeta?.target ?? keg.targets[selectedYear] ?? 0;
        const kAktif =
          kMeta?.isActive ??
          (Number(kTarget) > 0 || (kMeta?.pengampuNips?.length || 0) > 0);
        parentRows.push([
          'Kegiatan',
          keg.kode,
          keg.nama,
          keg.indikator,
          toExcelScalar(kTarget),
          kMeta?.satuan || keg.satuan,
          kMeta?.bidangId ? bidangById.get(kMeta.bidangId) || '' : '',
          resolvePengampuNames(kMeta?.pengampuNips),
          kMeta?.tipeIndikator || 'akumulatif',
          kMeta?.formula || 'nilai_tunggal',
          kAktif ? 'Aktif' : 'Nonaktif',
          formatAuditStamp(kMeta?.updatedAt, kMeta?.updatedBy),
        ]);

        keg.subkegiatans.forEach((sub) => {
          const rKey = makeRenjaRecordKey(selectedYear, sub.kode);
          const rec = subMap[rKey];
          const target = rec?.target ?? sub.targets[selectedYear] ?? 0;
          const pagu = rec?.pagu ?? sub.pagu[selectedYear] ?? 0;
          const satuan = rec?.satuan || sub.satuan;
          const isAktif =
            rec?.isActive ??
            (Number(pagu) > 0 ||
              Number(target) > 0 ||
              (rec?.pengampuNips?.length || 0) > 0);
          subRows.push([
            sub.kode,
            rec?.nama || sub.nama,
            toExcelScalar(target),
            Number(pagu) || 0,
            satuan,
            rec?.bidangId ? bidangById.get(rec.bidangId) || '' : '',
            resolvePengampuNames(rec?.pengampuNips, rec?.pengampuNip),
            rec?.tipeIndikator || 'akumulatif',
            rec?.formula || 'nilai_tunggal',
            Array.isArray(rec?.sumberDana)
              ? rec.sumberDana.join(', ')
              : rec?.sumberDana || '',
            isAktif ? 'Aktif' : 'Nonaktif',
            formatAuditStamp(rec?.updatedAt, rec?.updatedBy),
          ]);
        });
      });
    });
  });

  return [
    {
      name: 'Renja Sub Kegiatan',
      headers: [
        'Kode',
        'Nomenklatur',
        'Target',
        'Pagu',
        'Satuan',
        'Bidang',
        'Pengampu',
        'Tipe Indikator',
        'Formula',
        'Sumber Dana',
        'Status Aktif',
        'Diubah Terakhir',
      ],
      rows: subRows,
      colWidths: [20, 42, 12, 18, 14, 24, 30, 16, 18, 18, 12, 28],
    },
    {
      name: 'Target Parent',
      headers: [
        'Level',
        'Kode',
        'Nomenklatur',
        'Indikator',
        'Target',
        'Satuan',
        'Bidang',
        'Pengampu',
        'Tipe Indikator',
        'Formula',
        'Status Aktif',
        'Diubah Terakhir',
      ],
      rows: parentRows,
      colWidths: [18, 16, 36, 36, 12, 14, 24, 30, 16, 18, 12, 28],
    },
  ];
}

// ---------------------------------------------------------------------------
// 4. DATA RENAKSI (PERSIS 10 KOLOM IMPOR: Kode, Nama, Indikator, Satuan, Target Tahunan, Tipe Indikator, TW I..IV)
// ---------------------------------------------------------------------------

export interface RenaksiExportRowInput {
  kode: string;
  nama: string;
  indikator: string;
  satuan: string;
  targetTahunan: number | string;
  tipeIndikator: RenaksiTipeIndikator;
  tw1: number;
  tw2: number;
  tw3: number;
  tw4: number;
}

export function buildRenaksiExportSheets(
  rows: RenaksiExportRowInput[]
): XlsxSheetSpec[] {
  const sheetRows: XlsxCellValue[][] = rows.map((r) => [
    r.kode,
    r.nama,
    r.indikator,
    r.satuan,
    toExcelScalar(r.targetTahunan),
    r.tipeIndikator,
    r.tw1,
    r.tw2,
    r.tw3,
    r.tw4,
  ]);

  return [
    {
      name: 'Target Renaksi',
      headers: [
        'Kode',
        'Nama',
        'Indikator',
        'Satuan',
        'Target Tahunan',
        'Tipe Indikator',
        'TW I',
        'TW II',
        'TW III',
        'TW IV',
      ],
      rows: sheetRows,
      colWidths: [20, 38, 38, 14, 16, 16, 12, 12, 12, 12],
    },
  ];
}

// ---------------------------------------------------------------------------
// 5. DATA ANGKAS (PERSIS 15 KOLOM IMPOR: Kode, Sub Kegiatan, Total, Jan..Des)
// ---------------------------------------------------------------------------

export function buildAngkasExportSheets(params: {
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  angkasState: AngkasDatabaseState;
  selectedYear: number;
  tahapan: RenjaTahapanType;
}): XlsxSheetSpec[] {
  const { programs, renjaState, angkasState, selectedYear, tahapan } = params;
  const renjaMap =
    tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;
  const angkasMap =
    tahapan === 'Penetapan' ? angkasState.penetapan : angkasState.perubahan;

  const rows: XlsxCellValue[][] = [];

  programs.forEach((prog) => {
    prog.indikatorList.forEach((indProg) => {
      indProg.kegiatans.forEach((keg) => {
        keg.subkegiatans.forEach((sub) => {
          const rKey = makeRenjaRecordKey(selectedYear, sub.kode);
          const renjaRec = renjaMap[rKey];
          const aKey = makeAngkasKey(selectedYear, sub.kode);
          const aRec = angkasMap[aKey];
          const pagu = renjaRec?.pagu ?? sub.pagu[selectedYear] ?? 0;
          const isAktif =
            renjaRec?.isActive ??
            (Number(pagu) > 0 || Number(renjaRec?.target ?? 0) > 0);
          if (!isAktif && !aRec) return;

          const months = aRec?.months || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
          const total = months.reduce((acc, v) => acc + (Number(v) || 0), 0);

          rows.push([
            sub.kode,
            renjaRec?.nama || sub.nama,
            total,
            months[0] || 0,
            months[1] || 0,
            months[2] || 0,
            months[3] || 0,
            months[4] || 0,
            months[5] || 0,
            months[6] || 0,
            months[7] || 0,
            months[8] || 0,
            months[9] || 0,
            months[10] || 0,
            months[11] || 0,
          ]);
        });
      });
    });
  });

  return [
    {
      name: 'Angkas',
      headers: [
        'Kode',
        'Sub Kegiatan',
        'Total',
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'Mei',
        'Jun',
        'Jul',
        'Agu',
        'Sep',
        'Okt',
        'Nov',
        'Des',
      ],
      rows,
      colWidths: [
        20, 40, 18, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14,
      ],
    },
  ];
}

// ---------------------------------------------------------------------------
// 6. DATA URAIAN TUGAS / P3KPW (PERSIS FORMAT IMPOR uraianTugasImport.ts)
// ---------------------------------------------------------------------------

export function buildUraianTugasExportSheets(params: {
  records: UraianTugasRecord[];
  pegawaiList: MasterPegawai[];
  pageMode: 'reguler' | 'p3kpw';
  p3kpwPeriode?: 'all' | P3kpwPeriodeType;
}): XlsxSheetSpec[] {
  const { records, pegawaiList, pageMode, p3kpwPeriode = 'all' } = params;
  const pegawaiByNip = new Map(
    pegawaiList.map((p) => [p.nip.replace(/\D/g, '') || p.nip, p.nama])
  );

  const formatPegawaiCell = (nips: string[]): string =>
    nips
      .map((n) => {
        const clean = n.replace(/\D/g, '') || n;
        const nama = pegawaiByNip.get(clean);
        return nama ? `${nama} (${n})` : n;
      })
      .join(', ');

  const buildRegulerRow = (rec: UraianTugasRecord, idx: number): XlsxCellValue[] => {
    const real = normalizeQuarterlyNullableTuple(rec.realisasiBersamaTw);
    return [
      rec.urutan ?? idx + 1,
      rec.jenis === 'tim' ? 'Tim Kerja' : 'Individu',
      formatPegawaiCell(rec.pengampuNips),
      rec.uraianTugas,
      rec.indikator,
      rec.satuan,
      rec.tipeIndikator,
      rec.targetTw[0] ?? 0,
      rec.targetTw[1] ?? 0,
      rec.targetTw[2] ?? 0,
      rec.targetTw[3] ?? 0,
      real[0] === null ? '' : real[0],
      real[1] === null ? '' : real[1],
      real[2] === null ? '' : real[2],
      real[3] === null ? '' : real[3],
      rec.catatan || '',
    ];
  };

  const buildJanSepRow = (rec: UraianTugasRecord, idx: number): XlsxCellValue[] => {
    const real = normalizeQuarterlyNullableTuple(rec.realisasiBersamaTw);
    return [
      rec.urutan ?? idx + 1,
      rec.jenis === 'tim' ? 'Tim Kerja' : 'Individu',
      formatPegawaiCell(rec.pengampuNips),
      rec.uraianTugas,
      rec.indikator,
      rec.satuan,
      rec.tipeIndikator,
      rec.targetTw[0] ?? 0,
      rec.targetTw[1] ?? 0,
      rec.targetTw[2] ?? 0,
      real[0] === null ? '' : real[0],
      real[1] === null ? '' : real[1],
      real[2] === null ? '' : real[2],
      rec.catatan || '',
    ];
  };

  const buildOktDesRow = (rec: UraianTugasRecord, idx: number): XlsxCellValue[] => {
    const real = normalizeQuarterlyNullableTuple(rec.realisasiBersamaTw);
    return [
      rec.urutan ?? idx + 1,
      rec.jenis === 'tim' ? 'Tim Kerja' : 'Individu',
      formatPegawaiCell(rec.pengampuNips),
      rec.uraianTugas,
      rec.indikator,
      rec.satuan,
      rec.tipeIndikator,
      rec.targetTw[3] ?? 0,
      real[3] === null ? '' : real[3],
      rec.catatan || '',
    ];
  };

  const sorted = sortUraianTugasByUrutan(records);

  if (pageMode === 'reguler') {
    const nonP3 = sorted.filter((r) => !isP3kpwRecord(r));
    return [
      {
        name: 'Uraian Tugas',
        headers: [
          'Urutan',
          'Jenis',
          'Pegawai',
          'Uraian Tugas',
          'Indikator',
          'Satuan',
          'Tipe Indikator',
          'Target TW I',
          'Target TW II',
          'Target TW III',
          'Target TW IV',
          'Realisasi TW I',
          'Realisasi TW II',
          'Realisasi TW III',
          'Realisasi TW IV',
          'Catatan',
        ],
        rows: nonP3.map(buildRegulerRow),
        colWidths: [8, 12, 34, 40, 36, 14, 15, 13, 13, 13, 13, 14, 14, 14, 14, 24],
      },
    ];
  }

  const p3Records = sorted.filter((r) => isP3kpwRecord(r));
  const janSepRecords = p3Records.filter(
    (r) => getP3kpwPeriodeType(r) === 'jan_sep'
  );
  const oktDesRecords = p3Records.filter(
    (r) => getP3kpwPeriodeType(r) === 'okt_des'
  );

  const janSepHeaders = [
    'Urutan',
    'Jenis',
    'Pegawai',
    'Uraian Tugas',
    'Indikator',
    'Satuan',
    'Tipe Indikator',
    'Target TW I',
    'Target TW II',
    'Target TW III',
    'Realisasi TW I',
    'Realisasi TW II',
    'Realisasi TW III',
    'Catatan',
  ];
  const oktDesHeaders = [
    'Urutan',
    'Jenis',
    'Pegawai',
    'Uraian Tugas',
    'Indikator',
    'Satuan',
    'Tipe Indikator',
    'Target TW IV',
    'Realisasi TW IV',
    'Catatan',
  ];

  if (p3kpwPeriode === 'jan_sep') {
    return [
      {
        name: 'P3KPW JAN-SEP',
        headers: janSepHeaders,
        rows: janSepRecords.map(buildJanSepRow),
        colWidths: [8, 12, 34, 40, 36, 14, 15, 13, 13, 13, 14, 14, 14, 24],
      },
    ];
  }

  if (p3kpwPeriode === 'okt_des') {
    return [
      {
        name: 'P3KPW OKT-DES',
        headers: oktDesHeaders,
        rows: oktDesRecords.map(buildOktDesRow),
        colWidths: [8, 12, 34, 40, 36, 14, 15, 14, 16, 24],
      },
    ];
  }

  const sheets: XlsxSheetSpec[] = [];
  if (janSepRecords.length > 0 || oktDesRecords.length === 0) {
    sheets.push({
      name: 'P3KPW JAN-SEP',
      headers: janSepHeaders,
      rows: janSepRecords.map(buildJanSepRow),
      colWidths: [8, 12, 34, 40, 36, 14, 15, 13, 13, 13, 14, 14, 14, 24],
    });
  }
  if (oktDesRecords.length > 0) {
    sheets.push({
      name: 'P3KPW OKT-DES',
      headers: oktDesHeaders,
      rows: oktDesRecords.map(buildOktDesRow),
      colWidths: [8, 12, 34, 40, 36, 14, 15, 14, 16, 24],
    });
  }
  return sheets;
}

// ---------------------------------------------------------------------------
// 7. REALISASI KINERJA & REALISASI ANGGARAN
// ---------------------------------------------------------------------------

export function buildRealisasiKinerjaExportSheets(params: {
  rows: ComputedRealisasiRow[];
}): XlsxSheetSpec[] {
  const sheetRows: XlsxCellValue[][] = params.rows.map((r) => [
    r.level,
    r.kode,
    r.nama,
    r.indikator,
    r.satuan,
    r.tipeIndikator,
    FORMULA_SHORT_LABELS[r.formula] || r.formula,
    toExcelScalar(r.targetTahunan),
    r.realTw[0] === null ? '' : r.realTw[0],
    r.realTw[1] === null ? '' : r.realTw[1],
    r.realTw[2] === null ? '' : r.realTw[2],
    r.realTw[3] === null ? '' : r.realTw[3],
    r.realTahunan === null ? '' : r.realTahunan,
    r.capTahunan === null ? '' : r.capTahunan,
    r.pengampuNames.join(', '),
    formatAuditStamp(r.updatedAt, r.updatedBy),
  ]);

  return [
    {
      name: 'Realisasi Kinerja',
      headers: [
        'Level',
        'Kode',
        'Nomenklatur',
        'Indikator',
        'Satuan',
        'Tipe Indikator',
        'Formula',
        'Target Tahunan',
        'Real TW I',
        'Real TW II',
        'Real TW III',
        'Real TW IV',
        'Real Tahunan',
        'Capaian (%)',
        'Pengampu',
        'Diubah Terakhir',
      ],
      rows: sheetRows,
      colWidths: [14, 18, 36, 36, 14, 14, 18, 14, 12, 12, 12, 12, 14, 14, 28, 28],
    },
  ];
}

export function buildRealisasiAnggaranExportSheets(params: {
  subRows: {
    kodeSubkegiatan: string;
    namaSubkegiatan: string;
    bidangId: string;
    paguRenja: number;
    angkasTahunan: number;
    realisasiTahunan: number;
    capTahunan: number | null;
    sisaPagu: number;
  }[];
  rekeningRows: {
    kodeRekening: string;
    namaRekening: string;
    subkegiatanCount: number;
    docCount: number;
    totalRealisasi: number;
    sharePersen: number | null;
  }[];
  belanjaItems: RealisasiBelanjaItem[];
  bidangList?: MasterBidang[];
}): XlsxSheetSpec[] {
  const bidangById = new Map(
    (params.bidangList || []).map((b) => [b.id, b.nama || b.singkatan])
  );
  return [
    {
      name: 'Realisasi Anggaran',
      headers: [
        'Kode Sub Kegiatan',
        'Sub Kegiatan',
        'Bidang',
        'Pagu',
        'Angkas',
        'Realisasi',
        'Capaian (%)',
        'Sisa Anggaran',
      ],
      rows: params.subRows.map((r) => [
        r.kodeSubkegiatan,
        r.namaSubkegiatan,
        bidangById.get(r.bidangId) || '',
        r.paguRenja,
        r.angkasTahunan,
        r.realisasiTahunan,
        r.capTahunan === null ? '' : r.capTahunan,
        r.sisaPagu,
      ]),
      colWidths: [20, 40, 24, 18, 18, 18, 14, 18],
    },
    {
      name: 'Rekap Rekening',
      headers: [
        'Kode Rekening',
        'Nama Rekening',
        'Jumlah Sub Kegiatan',
        'Jumlah Dokumen',
        'Total Realisasi',
        'Porsi (%)',
      ],
      rows: params.rekeningRows.map((rk) => [
        rk.kodeRekening,
        rk.namaRekening,
        rk.subkegiatanCount,
        rk.docCount,
        rk.totalRealisasi,
        rk.sharePersen === null ? '' : rk.sharePersen,
      ]),
      colWidths: [22, 42, 18, 16, 20, 12],
    },
    {
      name: 'Rincian Belanja',
      headers: [
        'Bulan',
        'Tahun',
        'Tanggal Dokumen',
        'Nomor Dokumen',
        'Kode Sub Kegiatan',
        'Sub Kegiatan',
        'Kode Rekening',
        'Nama Rekening',
        'Keterangan',
        'Nilai Realisasi',
      ],
      rows: params.belanjaItems.map((it) => [
        getMonthLabel(it.month),
        it.year,
        it.tanggalDokumen || '',
        it.nomorDokumen || '',
        it.kodeSubkegiatan,
        it.namaSubkegiatan,
        it.kodeRekening || '',
        it.namaRekening || '',
        it.keteranganDokumen || '',
        it.nilaiRealisasi,
      ]),
      colWidths: [12, 8, 16, 22, 20, 36, 18, 30, 36, 18],
    },
  ];
}
