/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  Search,
  Building2,
  GitFork,
  Copy,
  Calculator,
  FileSpreadsheet,
  Lock,
  Edit3,
  Eye,
  CheckCircle2,
  AlertCircle,
  CalendarCheck,
  Download,
} from 'lucide-react';
import {
  RenaksiDatabaseState,
  RenaksiLevelType,
  RenaksiRecord,
  RenaksiTipeIndikator,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
  RenstraTujuan,
} from '../types/renstra';
import { MasterBidang, MasterPegawai } from '../types/master';
import { matchesBidangFilter } from '../utils/masterData';
import { makeRenjaMetaKey, makeRenjaRecordKey } from '../utils/renjaData';
import {
  TIPE_INDIKATOR_LABELS,
  autoDistributeTargetToTriwulan,
  calculateSdTriwulan,
  makeRenaksiKey,
} from '../utils/renaksiData';
import {
  RenaksiEditorModal,
  RenaksiModalItemData,
} from './RenaksiEditorModal';
import { SearchablePengampuFilter } from './RenjaView';
import { ImportRenaksiModal } from './ImportRenaksiModal';
import { SortableTh } from './SortableTh';
import { useTableSort } from '../utils/tableSort';
import { downloadXlsxFile } from '../utils/xlsxGenerator';
import { buildRenaksiExportSheets } from '../utils/excelExportData';

interface RenaksiViewProps {
  tahapan: RenjaTahapanType;
  onChangeTahapan: (tahapan: RenjaTahapanType) => void;
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  renaksiState: RenaksiDatabaseState;
  selectedYear: number;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  isEditable?: boolean;
  isRenaksiTargetEditable?: boolean;
  onOpenPeriodeSettings?: () => void;
  onSaveRenaksiRecord: (
    tahapan: RenjaTahapanType,
    record: RenaksiRecord
  ) => void;
  onSaveRenaksiBatch: (
    tahapan: RenjaTahapanType,
    records: RenaksiRecord[]
  ) => void;
  onCopyRenaksiPenetapanToPerubahanYear: (year: number) => void;
  onSwitchToRenja: () => void;
}

type PohonLevelFilter = 'subkegiatan' | 'kegiatan' | 'program' | 'sasaran' | 'tujuan';
type TriwulanDisplayMode = 'sd_tw' | 'murni_tw';

interface FlattenedRenaksiRow {
  key: string;
  year: number;
  level: RenaksiLevelType;
  refId: string;
  kode: string;
  nama: string;
  parentLabel?: string;
  indikator: string;
  satuan: string;
  targetTahunan: number | string;
  paguTahunan: number;
  bidangId: string;
  bidangNama: string;
  pengampuNames: string[];
  existingRecord?: RenaksiRecord;
  tipeIndikator: RenaksiTipeIndikator;
  tw1: number;
  tw2: number;
  tw3: number;
  tw4: number;
  sdTw1: number;
  sdTw2: number;
  sdTw3: number;
  sdTw4: number;
  isConfigured: boolean;
  isMatchingTarget: boolean;
}

export const RenaksiView: React.FC<RenaksiViewProps> = ({
  tahapan,
  onChangeTahapan,
  tujuans = [],
  programs,
  renjaState,
  renaksiState,
  selectedYear,
  bidangList,
  pegawaiList,
  isEditable = true,
  isRenaksiTargetEditable = true,
  onOpenPeriodeSettings,
  onSaveRenaksiRecord,
  onSaveRenaksiBatch,
  onCopyRenaksiPenetapanToPerubahanYear,
  onSwitchToRenja,
}) => {
  const [levelFilter, setLevelFilter] = useState<PohonLevelFilter>('subkegiatan');
  const [tableViewMode, setTableViewMode] = useState<'ringkas' | 'detail'>('ringkas');
  const [displayMode, setDisplayMode] = useState<TriwulanDisplayMode>('sd_tw');
  const [selectedBidangFilter, setSelectedBidangFilter] = useState<string>('all');
  const [selectedPengampuFilter, setSelectedPengampuFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);

  const [activeModalItem, setActiveModalItem] = useState<{
    item: RenaksiModalItemData;
    mode: 'detail' | 'edit';
  } | null>(null);

  const activeRenjaMap = useMemo(
    () =>
      tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan,
    [renjaState, tahapan]
  );

  const activeMetaMap = useMemo(
    () =>
      (tahapan === 'Penetapan'
        ? renjaState.metaPenetapan
        : renjaState.metaPerubahan) || {},
    [renjaState, tahapan]
  );

  const activeRenaksiMap = useMemo(
    () =>
      tahapan === 'Penetapan'
        ? renaksiState.penetapan
        : renaksiState.perubahan,
    [renaksiState, tahapan]
  );

  const resolvePegawaiNames = (nips: string[]): string[] => {
    return nips
      .map((nip) => pegawaiList.find((p) => p.nip === nip)?.nama || '')
      .filter(Boolean);
  };

  const buildRow = (params: {
    level: RenaksiLevelType;
    refId: string;
    kode: string;
    nama: string;
    parentLabel?: string;
    indikator: string;
    satuan: string;
    defaultTipeIndikator?: RenaksiTipeIndikator;
    targetTahunan: number | string;
    paguTahunan: number;
    bidangId: string;
    pengampuNips: string[];
  }): FlattenedRenaksiRow => {
    const key = makeRenaksiKey(selectedYear, params.level, params.refId);
    const existing = activeRenaksiMap[key];
    const tipe: RenaksiTipeIndikator =
      existing?.tipeIndikator || params.defaultTipeIndikator || 'akumulatif';
    const tw1 = existing ? existing.tw1 : 0;
    const tw2 = existing ? existing.tw2 : 0;
    const tw3 = existing ? existing.tw3 : 0;
    const tw4 = existing ? existing.tw4 : 0;

    const sd = calculateSdTriwulan(tipe, tw1, tw2, tw3, tw4);
    const numTarget = Number(params.targetTahunan) || 0;
    const isConfigured = Boolean(existing);
    const isMatchingTarget =
      isConfigured &&
      Math.abs(sd.sdTw4 - numTarget) < 0.001 &&
      (tipe === 'akumulatif' || Math.abs(tw4 - numTarget) < 0.001);

    const linkedBidang = params.bidangId
      ? bidangList.find((b) => b.id === params.bidangId)
      : undefined;

    return {
      key,
      year: selectedYear,
      level: params.level,
      refId: params.refId,
      kode: params.kode,
      nama: params.nama,
      parentLabel: params.parentLabel,
      indikator: params.indikator,
      satuan: params.satuan,
      targetTahunan: params.targetTahunan,
      paguTahunan: params.paguTahunan,
      bidangId: params.bidangId,
      bidangNama: linkedBidang ? linkedBidang.singkatan : '',
      pengampuNames: resolvePegawaiNames(params.pengampuNips),
      existingRecord: existing,
      tipeIndikator: tipe,
      tw1,
      tw2,
      tw3,
      tw4,
      sdTw1: sd.sdTw1,
      sdTw2: sd.sdTw2,
      sdTw3: sd.sdTw3,
      sdTw4: sd.sdTw4,
      isConfigured,
      isMatchingTarget,
    };
  };

  // 1. Sub Kegiatan Aktif (secara mandiri via isActive atau pagu > 0)
  const activeSubRows: FlattenedRenaksiRow[] = useMemo(() => {
    const list: FlattenedRenaksiRow[] = [];

    programs.forEach((prog) => {
      prog.indikatorList.forEach((ind) => {
        ind.kegiatans.forEach((keg) => {
          keg.subkegiatans.forEach((sub) => {
            const renjaKey = makeRenjaRecordKey(selectedYear, sub.kode);
            const rec = activeRenjaMap[renjaKey];
            const pagu = rec?.pagu || 0;
            const isSubActive =
              rec?.isActive !== undefined ? rec.isActive : pagu > 0;
            if (!isSubActive) return;

            const nips =
              rec?.pengampuNips && rec.pengampuNips.length > 0
                ? rec.pengampuNips
                : rec?.pengampuNip
                ? [rec.pengampuNip]
                : [];

            list.push(
              buildRow({
                level: 'subkegiatan',
                refId: sub.kode,
                kode: sub.kode,
                nama: sub.nama,
                parentLabel: keg.nama,
                indikator: rec?.indikator || sub.indikator,
                satuan: rec?.satuan || sub.satuan,
                defaultTipeIndikator: rec?.tipeIndikator,
                targetTahunan: rec?.target ?? 0,
                paguTahunan: pagu,
                bidangId: rec?.bidangId || '',
                pengampuNips: nips,
              })
            );
          });
        });
      });
    });

    return list;
  }, [programs, activeRenjaMap, activeRenaksiMap, selectedYear, bidangList, pegawaiList]);

  // 2. Kegiatan Aktif (secara mandiri via isActive atau pagu/target > 0)
  const activeKegiatanRows: FlattenedRenaksiRow[] = useMemo(() => {
    const list: FlattenedRenaksiRow[] = [];

    programs.forEach((prog) => {
      prog.indikatorList.forEach((ind) => {
        ind.kegiatans.forEach((keg) => {
          const paguKeg = keg.subkegiatans.reduce((sum, sub) => {
            const rKey = makeRenjaRecordKey(selectedYear, sub.kode);
            return sum + (activeRenjaMap[rKey]?.pagu || 0);
          }, 0);

          const metaKey = makeRenjaMetaKey(selectedYear, 'kegiatan', keg.kode);
          const meta = activeMetaMap[metaKey];
          const isKegActive =
            meta?.isActive !== undefined
              ? meta.isActive
              : paguKeg > 0 || Number(meta?.target || 0) > 0;

          if (!isKegActive) return;

          list.push(
            buildRow({
              level: 'kegiatan',
              refId: keg.kode,
              kode: keg.kode,
              nama: keg.nama,
              parentLabel: prog.nama,
              indikator: keg.indikator,
              satuan: meta?.satuan || keg.satuan,
              defaultTipeIndikator: meta?.tipeIndikator,
              targetTahunan: meta?.target ?? 0,
              paguTahunan: paguKeg,
              bidangId: meta?.bidangId || '',
              pengampuNips: meta?.pengampuNips || [],
            })
          );
        });
      });
    });

    return list;
  }, [programs, activeRenjaMap, activeMetaMap, activeRenaksiMap, selectedYear, bidangList, pegawaiList]);

  // 3. Program Aktif (per Indikator Outcome Program secara mandiri via isActive atau pagu/target > 0)
  const activeProgramIndikatorRows: FlattenedRenaksiRow[] = useMemo(() => {
    const list: FlattenedRenaksiRow[] = [];

    programs.forEach((prog) => {
      const paguProg = prog.indikatorList.reduce(
        (pSum, ind) =>
          pSum +
          ind.kegiatans.reduce(
            (kSum, keg) =>
              kSum +
              keg.subkegiatans.reduce((sSum, sub) => {
                const rKey = makeRenjaRecordKey(selectedYear, sub.kode);
                return sSum + (activeRenjaMap[rKey]?.pagu || 0);
              }, 0),
            0
          ),
        0
      );

      prog.indikatorList.forEach((ind, idx) => {
        const metaKey = makeRenjaMetaKey(
          selectedYear,
          'indikator_program',
          ind.id
        );
        const meta = activeMetaMap[metaKey];
        const isIndActive =
          meta?.isActive !== undefined
            ? meta.isActive
            : paguProg > 0 || Number(meta?.target || 0) > 0;
        if (!isIndActive) return;

        list.push(
          buildRow({
            level: 'indikator_program',
            refId: ind.id,
            kode: `${prog.kode} · Indikator #${idx + 1}`,
            nama: prog.nama,
            indikator: ind.nama,
            satuan: meta?.satuan || ind.satuan,
            defaultTipeIndikator: meta?.tipeIndikator,
            targetTahunan: meta?.target ?? 0,
            paguTahunan: paguProg,
            bidangId: meta?.bidangId || '',
            pengampuNips: meta?.pengampuNips || [],
          })
        );
      });
    });

    return list;
  }, [programs, activeRenjaMap, activeMetaMap, activeRenaksiMap, selectedYear, bidangList, pegawaiList]);

  const paguByProgramKode = useMemo(() => {
    const map = new Map<string, number>();
    programs.forEach((prog) => {
      const total = prog.indikatorList.reduce(
        (pSum, ind) =>
          pSum +
          ind.kegiatans.reduce(
            (kSum, keg) =>
              kSum +
              keg.subkegiatans.reduce((sSum, sub) => {
                const rKey = makeRenjaRecordKey(selectedYear, sub.kode);
                return sSum + (activeRenjaMap[rKey]?.pagu || 0);
              }, 0),
            0
          ),
        0
      );
      map.set(prog.kode, total);
    });
    return map;
  }, [programs, activeRenjaMap, selectedYear]);

  const sumUniqueProgramKodesPagu = (kodes: string[]) => {
    return Array.from(new Set(kodes)).reduce(
      (sum, k) => sum + (paguByProgramKode.get(k) || 0),
      0
    );
  };

  const activeSasaranIndikatorRows: FlattenedRenaksiRow[] = useMemo(() => {
    const list: FlattenedRenaksiRow[] = [];

    tujuans.forEach((tuj) => {
      tuj.indikatorList.forEach((indTuj) => {
        indTuj.sasarans.forEach((sas) => {
          sas.indikatorList.forEach((indSas, idx) => {
            const paguSas = sumUniqueProgramKodesPagu(indSas.programKodes || []);
            const metaKey = makeRenjaMetaKey(
              selectedYear,
              'indikator_sasaran',
              indSas.id
            );
            const meta = activeMetaMap[metaKey];
            const isSasActive =
              meta?.isActive !== undefined
                ? meta.isActive
                : paguSas > 0 || Number(meta?.target || 0) > 0;
            if (!isSasActive) return;

            list.push(
              buildRow({
                level: 'indikator_sasaran',
                refId: indSas.id,
                kode: `${sas.kode} · ${indSas.isIKU ? 'IKU' : 'Indikator'} #${idx + 1}`,
                nama: sas.nama,
                parentLabel: `Tujuan ${tuj.kode}`,
                indikator: indSas.nama,
                satuan: meta?.satuan || indSas.satuan,
                defaultTipeIndikator: meta?.tipeIndikator,
                targetTahunan: meta?.target ?? 0,
                paguTahunan: paguSas,
                bidangId: meta?.bidangId || '',
                pengampuNips: meta?.pengampuNips || [],
              })
            );
          });
        });
      });
    });

    return list;
  }, [tujuans, paguByProgramKode, activeMetaMap, activeRenaksiMap, selectedYear, bidangList, pegawaiList]);

  const activeTujuanIndikatorRows: FlattenedRenaksiRow[] = useMemo(() => {
    const list: FlattenedRenaksiRow[] = [];

    tujuans.forEach((tuj) => {
      tuj.indikatorList.forEach((indTuj, idx) => {
        const allKodes = indTuj.sasarans.flatMap((s) =>
          s.indikatorList.flatMap((is) => is.programKodes || [])
        );
        const paguTuj = sumUniqueProgramKodesPagu(allKodes);

        const metaKey = makeRenjaMetaKey(
          selectedYear,
          'indikator_tujuan',
          indTuj.id
        );
        const meta = activeMetaMap[metaKey];
        const isTujActive =
          meta?.isActive !== undefined
            ? meta.isActive
            : paguTuj > 0 || Number(meta?.target || 0) > 0;
        if (!isTujActive) return;

        list.push(
          buildRow({
            level: 'indikator_tujuan',
            refId: indTuj.id,
            kode: `${tuj.kode} · Indikator #${idx + 1}`,
            nama: tuj.nama,
            indikator: indTuj.nama,
            satuan: meta?.satuan || indTuj.satuan,
            defaultTipeIndikator: meta?.tipeIndikator,
            targetTahunan: meta?.target ?? 0,
            paguTahunan: paguTuj,
            bidangId: meta?.bidangId || '',
            pengampuNips: meta?.pengampuNips || [],
          })
        );
      });
    });

    return list;
  }, [tujuans, paguByProgramKode, activeMetaMap, activeRenaksiMap, selectedYear, bidangList, pegawaiList]);

  const currentRows =
    levelFilter === 'subkegiatan'
      ? activeSubRows
      : levelFilter === 'kegiatan'
      ? activeKegiatanRows
      : levelFilter === 'program'
      ? activeProgramIndikatorRows
      : levelFilter === 'sasaran'
      ? activeSasaranIndikatorRows
      : activeTujuanIndikatorRows;

  const allActiveRows = useMemo(
    () => [
      ...activeSubRows,
      ...activeKegiatanRows,
      ...activeProgramIndikatorRows,
      ...activeSasaranIndikatorRows,
      ...activeTujuanIndikatorRows,
    ],
    [
      activeSubRows,
      activeKegiatanRows,
      activeProgramIndikatorRows,
      activeSasaranIndikatorRows,
      activeTujuanIndikatorRows,
    ]
  );

  const levelColumnTitle =
    levelFilter === 'subkegiatan'
      ? 'Sub Kegiatan'
      : levelFilter === 'kegiatan'
      ? 'Kegiatan'
      : levelFilter === 'program'
      ? 'Program'
      : levelFilter === 'sasaran'
      ? 'Sasaran Strategis'
      : 'Tujuan';

  const filteredRows = useMemo(() => {
    return currentRows.filter((row) => {
      if (
        !matchesBidangFilter(row.bidangId, selectedBidangFilter, bidangList)
      ) {
        return false;
      }
      if (
        selectedPengampuFilter !== 'all' &&
        !row.pengampuNames.includes(selectedPengampuFilter)
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchKode = row.kode.toLowerCase().includes(q);
        const matchNama = row.nama.toLowerCase().includes(q);
        const matchInd = row.indikator.toLowerCase().includes(q);
        const matchPeng = row.pengampuNames.some((n) =>
          n.toLowerCase().includes(q)
        );
        if (!matchKode && !matchNama && !matchInd && !matchPeng) {
          return false;
        }
      }
      return true;
    });
  }, [currentRows, selectedBidangFilter, selectedPengampuFilter, searchQuery]);

  const renaksiSortAccessors = useMemo(
    () => ({
      nama: (row: FlattenedRenaksiRow) => `${row.kode} ${row.nama}`,
      indikator: (row: FlattenedRenaksiRow) => row.indikator,
      pengampu: (row: FlattenedRenaksiRow) => row.pengampuNames.join(', '),
      target: (row: FlattenedRenaksiRow) =>
        Number(String(row.targetTahunan).replace(',', '.')) || row.targetTahunan,
      tw1: (row: FlattenedRenaksiRow) =>
        row.isConfigured ? (displayMode === 'sd_tw' ? row.sdTw1 : row.tw1) : null,
      tw2: (row: FlattenedRenaksiRow) =>
        row.isConfigured ? (displayMode === 'sd_tw' ? row.sdTw2 : row.tw2) : null,
      tw3: (row: FlattenedRenaksiRow) =>
        row.isConfigured ? (displayMode === 'sd_tw' ? row.sdTw3 : row.tw3) : null,
      tw4: (row: FlattenedRenaksiRow) =>
        row.isConfigured ? (displayMode === 'sd_tw' ? row.sdTw4 : row.tw4) : null,
    }),
    [displayMode]
  );

  const renaksiSort = useTableSort(filteredRows, renaksiSortAccessors);

  const distinctPengampu = useMemo(() => {
    const map = new Map<string, string>();
    pegawaiList.forEach((p) => {
      if (p.nama) map.set(p.nama, p.nama);
    });
    return Array.from(map.values()).sort();
  }, [pegawaiList]);

  const matchingCount = useMemo(
    () => currentRows.filter((r) => r.isMatchingTarget).length,
    [currentRows]
  );

  const effectiveEditable = isEditable && isRenaksiTargetEditable;

  // Bagi otomatis seluruh baris pada level saat ini sesuai Target Tahunan Renja
  const handleAutoDistributeAllCurrentLevel = () => {
    if (!effectiveEditable || currentRows.length === 0) return;
    const batch: RenaksiRecord[] = currentRows.map((row) => {
      const tipe = row.existingRecord?.tipeIndikator || row.tipeIndikator || 'akumulatif';
      const dist = autoDistributeTargetToTriwulan(tipe, row.targetTahunan);
      return {
        key: row.key,
        year: selectedYear,
        level: row.level,
        refId: row.refId,
        tipeIndikator: tipe,
        tw1: dist.tw1,
        tw2: dist.tw2,
        tw3: dist.tw3,
        tw4: dist.tw4,
        catatan: row.existingRecord?.catatan || '',
      };
    });
    onSaveRenaksiBatch(tahapan, batch);
  };

  return (
    <div className="space-y-4 text-zinc-900 dark:text-zinc-100 w-full max-w-full">
      {/* Banner jika Periode sedang Terkunci */}
      {!effectiveEditable && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-rose-800 dark:text-rose-300 font-medium">
            <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {!isEditable ? (
                <>
                  <strong>Periode Renaksi {tahapan} {selectedYear} Terkunci (Mode Baca):</strong>{' '}
                  Aktifkan periode untuk mengedit pembagian target triwulanan.
                </>
              ) : (
                <>
                  <strong>Input Target Renaksi {selectedYear} Dikunci (Mode Baca):</strong>{' '}
                  Pengeditan target triwulanan Renaksi dikunci agar tidak diubah sembarang pegawai. Buka kunci di Periode Aktif jika perlu perubahan.
                </>
              )}
            </span>
          </div>
          {onOpenPeriodeSettings && (
            <button
              type="button"
              onClick={onOpenPeriodeSettings}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold shrink-0"
            >
              Atur Periode
            </button>
          )}
        </div>
      )}

      {/* Top Bar: Toggle Tahapan (Penetapan vs Perubahan) + Mode Tampilan (s.d. TW vs Murni TW) + Aksi */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Left: Toggle Penetapan / Perubahan + Status Ringkasan */}
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Toggle Tahapan Renaksi"
              className="flex items-center gap-1 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800"
            >
              <button
                type="button"
                onClick={() => onChangeTahapan('Penetapan')}
                className={`min-h-9 px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                  tahapan === 'Penetapan'
                    ? 'bg-amber-700 text-white shadow-xs'
                    : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                Renaksi Penetapan
              </button>
              <button
                type="button"
                onClick={() => onChangeTahapan('Perubahan')}
                className={`min-h-9 px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                  tahapan === 'Perubahan'
                    ? 'bg-amber-700 text-white shadow-xs'
                    : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                Renaksi Perubahan
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs pl-1">
              <div>
                <span className="text-zinc-600 dark:text-zinc-400">Data Aktif: </span>
                <strong className="text-zinc-900 dark:text-zinc-100">
                  {currentRows.length} Indikator
                </strong>
              </div>
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <div>
                <span className="text-zinc-600 dark:text-zinc-400">TW IV Sesuai Target Tahunan: </span>
                <strong
                  className={
                    matchingCount === currentRows.length && currentRows.length > 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }
                >
                  {matchingCount} / {currentRows.length}
                </strong>
              </div>
            </div>
          </div>

          {/* Right: Mode Tampilan s.d. TW vs Murni TW + Tombol Aksi */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Mode Tampilan Triwulan"
              className="flex items-center gap-1 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800"
            >
              <button
                type="button"
                onClick={() => setDisplayMode('sd_tw')}
                className={`min-h-8 px-3 py-1 text-xs font-bold rounded-lg transition-colors ${
                  displayMode === 'sd_tw'
                    ? 'bg-amber-700 text-white'
                    : 'text-zinc-700 dark:text-zinc-300'
                }`}
              >
                Target s.d. TW
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('murni_tw')}
                className={`min-h-8 px-3 py-1 text-xs font-bold rounded-lg transition-colors ${
                  displayMode === 'murni_tw'
                    ? 'bg-amber-700 text-white'
                    : 'text-zinc-700 dark:text-zinc-300'
                }`}
              >
                Target per TW
              </button>
            </div>

            {tahapan === 'Perubahan' && (
              <button
                type="button"
                disabled={!effectiveEditable}
                onClick={() => onCopyRenaksiPenetapanToPerubahanYear(selectedYear)}
                title={`Salin Renaksi Penetapan ${selectedYear} ke Perubahan`}
                className="h-8 px-2.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 border border-zinc-300 dark:border-zinc-700 disabled:opacity-50 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Salin Penetapan</span>
              </button>
            )}

            <button
              type="button"
              disabled={allActiveRows.length === 0}
              onClick={() =>
                downloadXlsxFile(
                  `Renaksi_${tahapan}_${selectedYear}.xlsx`,
                  buildRenaksiExportSheets(allActiveRows)
                )
              }
              title="Ekspor Target Renaksi ke Excel sesuai format impor (.xlsx)"
              className="h-8 px-2.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 disabled:opacity-50 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Ekspor Excel</span>
            </button>

            <button
              type="button"
              disabled={!effectiveEditable || allActiveRows.length === 0}
              onClick={() => setIsImportModalOpen(true)}
              title="Impor Target Renaksi dari Excel (.xlsx) atau tempel"
              className="h-8 px-2.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 disabled:opacity-50 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Impor</span>
            </button>

            <button
              type="button"
              disabled={!effectiveEditable || currentRows.length === 0}
              onClick={handleAutoDistributeAllCurrentLevel}
              title="Bagi otomatis target tahunan ke Triwulan I-IV untuk level aktif"
              className="h-8 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Bagi Rata</span>
            </button>
          </div>
        </div>

        {/* Row 2: Filter Jenis Pohon Kinerja (Dropdown) + Mode Tampilan + Filter Pengampu Search + Bidang + Search */}
        <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800">
              <GitFork className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400 ml-1.5 shrink-0" aria-hidden="true" />
              <select
                aria-label="Pilih Level Pohon Kinerja"
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value as PohonLevelFilter)}
                className="min-h-8 px-2 py-1 text-xs font-bold rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-600"
              >
                <option value="subkegiatan">
                  Sub Kegiatan Aktif ({activeSubRows.length})
                </option>
                <option value="kegiatan">
                  Kegiatan Aktif ({activeKegiatanRows.length})
                </option>
                <option value="program">
                  Program Aktif ({activeProgramIndikatorRows.length})
                </option>
                <option value="sasaran">
                  Sasaran / IKU Aktif ({activeSasaranIndikatorRows.length})
                </option>
                <option value="tujuan">
                  Tujuan Aktif ({activeTujuanIndikatorRows.length})
                </option>
              </select>
            </div>

            {/* Toggle Mode Tampilan: Ringkas vs Detail */}
            <div
              role="group"
              aria-label="Mode Tampilan Tabel Renaksi"
              className="flex items-center gap-1 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800"
            >
              <button
                type="button"
                aria-pressed={tableViewMode === 'ringkas'}
                onClick={() => setTableViewMode('ringkas')}
                className={`min-h-8 px-2.5 py-1 text-xs font-bold rounded-lg transition-colors ${
                  tableViewMode === 'ringkas'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                Ringkas
              </button>
              <button
                type="button"
                aria-pressed={tableViewMode === 'detail'}
                onClick={() => setTableViewMode('detail')}
                className={`min-h-8 px-2.5 py-1 text-xs font-bold rounded-lg transition-colors ${
                  tableViewMode === 'detail'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                Detail
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1 xl:max-w-2xl">
            <SearchablePengampuFilter
              distinctPengampu={distinctPengampu}
              selectedPengampu={selectedPengampuFilter}
              onSelectPengampu={setSelectedPengampuFilter}
            />

            <div className="flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400 shrink-0" aria-hidden="true" />
              <select
                aria-label="Filter Berdasarkan Bidang"
                value={selectedBidangFilter}
                onChange={(e) => setSelectedBidangFilter(e.target.value)}
                className="w-full min-h-8 px-2.5 py-1 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
              >
                <option value="all">Semua Bidang</option>
                {bidangList.map((bid) => (
                  <option key={bid.id} value={bid.id}>
                    {bid.singkatan} ({bid.kode})
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <Search
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                placeholder="Cari kode, indikator, pengampu..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 min-h-8"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Empty State jika belum ada data aktif (pagu > 0) pada Renja tahapan ini */}
      {currentRows.length === 0 ? (
        <div className="p-8 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-center space-y-3 shadow-xs">
          <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            Belum ada data aktif (Pagu &gt; Rp 0) pada Renja {tahapan} Tahun {selectedYear}.
          </div>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
            Menu Renaksi menampilkan pembagian target triwulanan khusus untuk tujuan, sasaran, program, kegiatan, dan sub kegiatan yang aktif (memiliki pagu anggaran &gt; Rp 0) di Renja {tahapan}.
          </p>
          <button
            type="button"
            onClick={onSwitchToRenja}
            className="min-h-9 px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>Buka Halaman Data Renja ({tahapan})</span>
          </button>
        </div>
      ) : (
        /* Tabel Wrap Renaksi */
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 max-h-[68vh] overflow-y-auto overflow-x-auto shadow-xs w-full max-w-full">
          {tableViewMode === 'ringkas' ? (
            <table className="w-full text-xs text-left border-collapse table-fixed">
              <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
                <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                  <SortableTh label={levelColumnTitle} sortKey="nama" activeKey={renaksiSort.sortKey} sortDir={renaksiSort.sortDir} onSort={renaksiSort.toggleSort} className="py-3 px-3 font-semibold w-[20%]" />
                  <SortableTh label="Indikator" sortKey="indikator" activeKey={renaksiSort.sortKey} sortDir={renaksiSort.sortDir} onSort={renaksiSort.toggleSort} className="py-3 px-3 font-semibold w-[18%]" />
                  <SortableTh label="Pengampu" sortKey="pengampu" activeKey={renaksiSort.sortKey} sortDir={renaksiSort.sortDir} onSort={renaksiSort.toggleSort} className="py-3 px-3 font-semibold w-[14%]" />
                  <SortableTh label="Target Tahunan" sortKey="target" activeKey={renaksiSort.sortKey} sortDir={renaksiSort.sortDir} onSort={renaksiSort.toggleSort} align="right" className="py-3 px-2 font-semibold w-[11%] text-right" />
                  <SortableTh label={displayMode === 'sd_tw' ? 's.d. TW I' : 'TW I'} sortKey="tw1" activeKey={renaksiSort.sortKey} sortDir={renaksiSort.sortDir} onSort={renaksiSort.toggleSort} align="center" className="py-3 px-2 font-semibold w-[7%] text-center" />
                  <SortableTh label={displayMode === 'sd_tw' ? 's.d. TW II' : 'TW II'} sortKey="tw2" activeKey={renaksiSort.sortKey} sortDir={renaksiSort.sortDir} onSort={renaksiSort.toggleSort} align="center" className="py-3 px-2 font-semibold w-[7%] text-center" />
                  <SortableTh label={displayMode === 'sd_tw' ? 's.d. TW III' : 'TW III'} sortKey="tw3" activeKey={renaksiSort.sortKey} sortDir={renaksiSort.sortDir} onSort={renaksiSort.toggleSort} align="center" className="py-3 px-2 font-semibold w-[7%] text-center" />
                  <SortableTh label={displayMode === 'sd_tw' ? 's.d. TW IV' : 'TW IV'} sortKey="tw4" activeKey={renaksiSort.sortKey} sortDir={renaksiSort.sortDir} onSort={renaksiSort.toggleSort} align="center" className="py-3 px-2 font-semibold w-[7%] text-center" />
                  <th className="py-3 px-2 font-semibold text-center w-[9%]">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
                {renaksiSort.sortedRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-zinc-600 dark:text-zinc-400">
                      Tidak ditemukan data Renaksi yang sesuai dengan pencarian/filter.
                    </td>
                  </tr>
                ) : (
                  renaksiSort.sortedRows.map((row) => {
                    const val1 = displayMode === 'sd_tw' ? row.sdTw1 : row.tw1;
                    const val2 = displayMode === 'sd_tw' ? row.sdTw2 : row.tw2;
                    const val3 = displayMode === 'sd_tw' ? row.sdTw3 : row.tw3;
                    const val4 = displayMode === 'sd_tw' ? row.sdTw4 : row.tw4;

                    const modalItem: RenaksiModalItemData = {
                      key: row.key,
                      year: row.year,
                      level: row.level,
                      refId: row.refId,
                      kode: row.kode,
                      nama: row.nama,
                      indikator: row.indikator,
                      satuan: row.satuan,
                      targetTahunan: row.targetTahunan,
                      paguTahunan: row.paguTahunan,
                      bidangNama: row.bidangNama,
                      pengampuNames: row.pengampuNames,
                      existingRecord: row.existingRecord,
                    };

                    return (
                      <tr
                        key={row.key}
                        className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition-colors"
                      >
                        <td className="py-3 px-3 align-top break-words whitespace-normal">
                          <div className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                            {row.kode}
                          </div>
                          <div className="font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                            {row.nama}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top break-words whitespace-normal text-zinc-700 dark:text-zinc-300">
                          {row.indikator}
                        </td>
                        <td className="py-3 px-3 align-top break-words whitespace-normal text-zinc-700 dark:text-zinc-300">
                          {row.pengampuNames.length > 0 ? row.pengampuNames.join(', ') : '-'}
                        </td>
                        <td className="py-3 px-2 align-top text-right font-mono font-bold text-zinc-900 dark:text-zinc-100">
                          {row.targetTahunan} {row.satuan}
                        </td>
                        <td className="py-3 px-2 align-top text-center font-mono font-bold text-zinc-900 dark:text-zinc-100">
                          {row.isConfigured ? val1 : '-'}
                        </td>
                        <td className="py-3 px-2 align-top text-center font-mono font-bold text-zinc-900 dark:text-zinc-100">
                          {row.isConfigured ? val2 : '-'}
                        </td>
                        <td className="py-3 px-2 align-top text-center font-mono font-bold text-zinc-900 dark:text-zinc-100">
                          {row.isConfigured ? val3 : '-'}
                        </td>
                        <td
                          className={`py-3 px-2 align-top text-center font-mono font-bold ${
                            !row.isConfigured
                              ? 'text-zinc-600 dark:text-zinc-400'
                              : row.isMatchingTarget
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {row.isConfigured ? val4 : '-'}
                        </td>
                        <td className="py-3 px-2 align-top text-center">
                          <div className="inline-flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setActiveModalItem({ item: modalItem, mode: 'detail' })
                              }
                              title="Lihat Detail Ringkas"
                              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            {effectiveEditable && (
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveModalItem({ item: modalItem, mode: 'edit' })
                                }
                                title="Atur Target Triwulanan Renaksi"
                                className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-amber-700 hover:bg-amber-800 text-white"
                              >
                                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-xs text-left border-collapse table-fixed">
              <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
                <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                  <SortableTh label={`${levelColumnTitle} & Indikator`} sortKey="nama" activeKey={renaksiSort.sortKey} sortDir={renaksiSort.sortDir} onSort={renaksiSort.toggleSort} className="py-3 px-3 font-semibold w-[26%]" />
                  <SortableTh label="Pengampu & Tipe" sortKey="pengampu" activeKey={renaksiSort.sortKey} sortDir={renaksiSort.sortDir} onSort={renaksiSort.toggleSort} className="py-3 px-3 font-semibold w-[17%]" />
                  <SortableTh label="Target Tahunan" sortKey="target" activeKey={renaksiSort.sortKey} sortDir={renaksiSort.sortDir} onSort={renaksiSort.toggleSort} align="right" className="py-3 px-2 font-semibold w-[12%] text-right" />
                  <SortableTh label={displayMode === 'sd_tw' ? 's.d. TW I' : 'TW I'} sortKey="tw1" activeKey={renaksiSort.sortKey} sortDir={renaksiSort.sortDir} onSort={renaksiSort.toggleSort} align="center" className="py-3 px-2 font-semibold w-[9%] text-center" />
                  <SortableTh label={displayMode === 'sd_tw' ? 's.d. TW II' : 'TW II'} sortKey="tw2" activeKey={renaksiSort.sortKey} sortDir={renaksiSort.sortDir} onSort={renaksiSort.toggleSort} align="center" className="py-3 px-2 font-semibold w-[9%] text-center" />
                  <SortableTh label={displayMode === 'sd_tw' ? 's.d. TW III' : 'TW III'} sortKey="tw3" activeKey={renaksiSort.sortKey} sortDir={renaksiSort.sortDir} onSort={renaksiSort.toggleSort} align="center" className="py-3 px-2 font-semibold w-[9%] text-center" />
                  <SortableTh label={displayMode === 'sd_tw' ? 's.d. TW IV' : 'TW IV'} sortKey="tw4" activeKey={renaksiSort.sortKey} sortDir={renaksiSort.sortDir} onSort={renaksiSort.toggleSort} align="center" className="py-3 px-2 font-semibold w-[9%] text-center" />
                  <th className="py-3 px-2 font-semibold text-center w-[9%]">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
                {renaksiSort.sortedRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-zinc-600 dark:text-zinc-400">
                      Tidak ditemukan data Renaksi yang sesuai dengan pencarian/filter.
                    </td>
                  </tr>
                ) : (
                  renaksiSort.sortedRows.map((row) => {
                    const val1 = displayMode === 'sd_tw' ? row.sdTw1 : row.tw1;
                    const val2 = displayMode === 'sd_tw' ? row.sdTw2 : row.tw2;
                    const val3 = displayMode === 'sd_tw' ? row.sdTw3 : row.tw3;
                    const val4 = displayMode === 'sd_tw' ? row.sdTw4 : row.tw4;

                    const modalItem: RenaksiModalItemData = {
                      key: row.key,
                      year: row.year,
                      level: row.level,
                      refId: row.refId,
                      kode: row.kode,
                      nama: row.nama,
                      indikator: row.indikator,
                      satuan: row.satuan,
                      targetTahunan: row.targetTahunan,
                      paguTahunan: row.paguTahunan,
                      bidangNama: row.bidangNama,
                      pengampuNames: row.pengampuNames,
                      existingRecord: row.existingRecord,
                    };

                    return (
                      <tr
                        key={row.key}
                        className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition-colors"
                      >
                        {/* Col 1: Nomenklatur & Indikator */}
                        <td className="py-3 px-3 align-top break-words whitespace-normal">
                          <div className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                            {row.kode}
                          </div>
                          <div className="font-bold text-zinc-900 dark:text-zinc-100 text-xs mt-0.5 leading-snug break-words">
                            {row.nama}
                          </div>
                          <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1 leading-snug break-words">
                            Indikator: {row.indikator}
                          </div>
                        </td>

                        {/* Col 2: Pengampu & Tipe Indikator */}
                        <td className="py-3 px-3 align-top break-words whitespace-normal text-[11px]">
                          <span className="inline-block px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 font-mono text-[10px] font-bold border border-amber-500/30">
                            {TIPE_INDIKATOR_LABELS[row.tipeIndikator]}
                          </span>

                          {row.pengampuNames.length > 0 ? (
                            <div className="mt-1 space-y-0.5">
                              {row.pengampuNames.map((nama, idx) => (
                                <div
                                  key={idx}
                                  className="font-semibold text-zinc-900 dark:text-zinc-100 break-words"
                                >
                                  • {nama}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-zinc-600 dark:text-zinc-400 italic mt-1">
                              Pengampu belum diisi
                            </div>
                          )}
                        </td>

                        {/* Col 3: Target Tahunan Renja (Tanpa Pagu, dengan status Sesuai/Beda/Belum) */}
                        <td className="py-3 px-2 align-top text-right break-words whitespace-normal">
                          <div className="font-mono text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
                            {row.targetTahunan}{' '}
                            <span className="font-sans font-semibold text-[11px] text-zinc-600 dark:text-zinc-400">
                              {row.satuan}
                            </span>
                          </div>
                          <div className="mt-1 flex justify-end">
                            {row.isMatchingTarget ? (
                              <span
                                title="Target s.d. TW IV sama dengan Target Tahunan"
                                className="inline-flex items-center gap-0.5 text-[9px] font-sans font-bold text-emerald-700 dark:text-emerald-400"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Sesuai</span>
                              </span>
                            ) : (
                              <span
                                title="Target s.d. TW IV belum sama dengan Target Tahunan"
                                className="inline-flex items-center gap-0.5 text-[9px] font-sans font-bold text-amber-700 dark:text-amber-400"
                              >
                                <AlertCircle className="w-3 h-3" />
                                <span>{row.isConfigured ? 'Beda' : 'Belum'}</span>
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Col 4..7: TW I..IV atau s.d. TW I..IV */}
                        <td className="py-3 px-2 align-top text-center font-mono">
                          <div className="font-extrabold text-xs text-zinc-900 dark:text-zinc-100">
                            {row.isConfigured ? val1 : '-'}
                          </div>
                          {displayMode === 'sd_tw' && row.isConfigured && (
                            <div className="text-[10px] text-zinc-600 dark:text-zinc-400">
                              (TW I: {row.tw1})
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-2 align-top text-center font-mono">
                          <div className="font-extrabold text-xs text-zinc-900 dark:text-zinc-100">
                            {row.isConfigured ? val2 : '-'}
                          </div>
                          {displayMode === 'sd_tw' && row.isConfigured && (
                            <div className="text-[10px] text-zinc-600 dark:text-zinc-400">
                              (TW II: {row.tw2})
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-2 align-top text-center font-mono">
                          <div className="font-extrabold text-xs text-zinc-900 dark:text-zinc-100">
                            {row.isConfigured ? val3 : '-'}
                          </div>
                          {displayMode === 'sd_tw' && row.isConfigured && (
                            <div className="text-[10px] text-zinc-600 dark:text-zinc-400">
                              (TW III: {row.tw3})
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-2 align-top text-center font-mono">
                          <div
                            className={`font-extrabold text-xs ${
                              !row.isConfigured
                                ? 'text-zinc-600 dark:text-zinc-400'
                                : row.isMatchingTarget
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {row.isConfigured ? val4 : '-'}
                          </div>
                          {displayMode === 'sd_tw' && row.isConfigured && (
                            <div className="text-[10px] text-zinc-600 dark:text-zinc-400">
                              (TW IV: {row.tw4})
                            </div>
                          )}
                        </td>

                        {/* Col 8: Aksi (Detail Ringkas & Edit) */}
                        <td className="py-3 px-2 align-top text-center">
                          <div className="inline-flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setActiveModalItem({ item: modalItem, mode: 'detail' })
                              }
                              title="Lihat Detail Ringkas"
                              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            {effectiveEditable && (
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveModalItem({ item: modalItem, mode: 'edit' })
                                }
                                title="Atur Target Triwulanan Renaksi"
                                className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-amber-700 hover:bg-amber-800 text-white"
                              >
                                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Modal Detail Ringkas / Edit Renaksi */}
      {activeModalItem && (
        <RenaksiEditorModal
          tahapan={tahapan}
          selectedYear={selectedYear}
          item={activeModalItem.item}
          isEditable={effectiveEditable}
          initialViewMode={activeModalItem.mode}
          onSave={onSaveRenaksiRecord}
          onClose={() => setActiveModalItem(null)}
        />
      )}

      {/* Modal Import Data Renaksi */}
      {isImportModalOpen && (
        <ImportRenaksiModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          year={selectedYear}
          tahapan={tahapan}
          levelFilterLabel={levelColumnTitle}
          activeRows={currentRows}
          allLevelRows={allActiveRows}
          onConfirmImport={(records) => {
            onSaveRenaksiBatch(tahapan, records);
            setIsImportModalOpen(false);
          }}
        />
      )}
    </div>
  );
};
