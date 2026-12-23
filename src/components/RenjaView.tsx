/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  Building2,
  UserCheck,
  GitFork,
  Filter,
  RotateCcw,
  Copy,
  AlertTriangle,
  Plus,
  Download,
  Lock,
  Edit3,
  Eye,
  Power,
  PowerOff,
  History,
  FileSpreadsheet,
  X,
} from 'lucide-react';
import {
  RealisasiFormulaType,
  RenaksiTipeIndikator,
  RenjaDatabaseState,
  RenjaIndikatorMetaRecord,
  RenjaSubkegiatanRecord,
  RenjaTahapanType,
  RenstraKegiatan,
  RenstraProgram,
  RenstraSasaran,
  RenstraSubkegiatan,
  RenstraTujuan,
} from '../types/renstra';
import { MasterBidang, MasterPegawai } from '../types/master';
import { formatRupiah } from '../utils/cascadingRenstraData';
import {
  formatSumberDanaComma,
  parseSumberDanaString,
} from '../utils/dokumenRkoData';
import { matchesBidangFilter } from '../utils/masterData';
import { makeRenjaMetaKey, makeRenjaRecordKey } from '../utils/renjaData';
import { RenjaDetailModal } from './RenjaDetailModal';
import { RenjaAddFromRenstraModal } from './RenjaAddFromRenstraModal';
import { RenjaIndikatorParentModal } from './RenjaIndikatorParentModal';
import { ImportRenjaTargetPaguModal } from './ImportRenjaTargetPaguModal';
import { InlinePengampuPicker } from './InlinePengampuPicker';
import { ModalPortal } from './ModalPortal';
import { downloadXlsxFile } from '../utils/xlsxGenerator';
import { buildRenjaExportSheets } from '../utils/excelExportData';

interface RenjaViewProps {
  tahapan: RenjaTahapanType;
  onChangeTahapan: (tahapan: RenjaTahapanType) => void;
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  selectedYear: number;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  isEditable?: boolean;
  onOpenPeriodeSettings?: () => void;
  onSaveRenjaRecord: (
    tahapan: RenjaTahapanType,
    updatedRecord: RenjaSubkegiatanRecord
  ) => void;
  onSaveRenjaRecordsBatch?: (
    tahapan: RenjaTahapanType,
    records: RenjaSubkegiatanRecord[]
  ) => void;
  onSaveRenjaMetaBatch: (
    tahapan: RenjaTahapanType,
    records: RenjaIndikatorMetaRecord[]
  ) => void;
  onCopyPenetapanToPerubahanYear: (year: number) => void;
  onCopyPerubahanPrevYearToPenetapan?: (targetYear: number) => void;
  onPullFromRenstraYear: (tahapan: RenjaTahapanType, year: number) => void;
  onClearTahapanYear: (tahapan: RenjaTahapanType, year: number) => void;
  onResetRenjaAll: () => void;
}

export type PohonKinerjaLevelFilter =
  | 'subkegiatan'
  | 'kegiatan'
  | 'program'
  | 'sasaran'
  | 'tujuan';

export interface FlattenedRenjaSubRow {
  record: RenjaSubkegiatanRecord;
  penetapanRecord: RenjaSubkegiatanRecord;
  renstraTarget: number | string;
  renstraPagu: number;
  refLabel: 'Renstra' | 'Penetapan';
  refTarget: number | string;
  refPagu: number;
  programKode: string;
  programNama: string;
  kegiatanKode: string;
  kegiatanNama: string;
  kegiatanIndikator: string;
  kegiatanOutput: string;
  isActive: boolean;
  isPaguZero: boolean;
  bidangNama: string;
  bidangId: string;
  pengampuNips: string[];
  pengampuNames: string[];
  penetapanPengampuNames: string[];
  isPengampuChanged: boolean;
  isTargetChanged: boolean;
  diffTargetNumeric: number | null;
  diffPagu: number;
}

interface FlattenedRenjaKegiatanRow {
  kegiatan: RenstraKegiatan;
  id: string;
  kode: string;
  nama: string;
  indikator: string;
  outputKegiatan: string;
  satuan: string;
  tipeIndikator?: RenaksiTipeIndikator;
  formula?: RealisasiFormulaType;
  targetTahunIni: number | string;
  targetPenetapan: number | string;
  renstraTarget: number | string;
  refLabel: 'Renstra' | 'Penetapan';
  refTarget: number | string;
  diffTargetNumeric: number | null;
  isTargetChanged: boolean;
  paguAktif: number;
  paguPenetapan: number;
  renstraPagu: number;
  refPagu: number;
  diffPagu: number;
  isActive: boolean;
  isPaguZero: boolean;
  subkegiatanCount: number;
  bidangId: string;
  bidangNama: string;
  pengampuNips: string[];
  pengampuNames: string[];
  programKode: string;
  programNama: string;
}

interface ProgramIndikatorRenjaItem {
  id: string;
  nama: string;
  satuan: string;
  tipeIndikator?: RenaksiTipeIndikator;
  formula?: RealisasiFormulaType;
  target: number | string;
  targetPenetapan: number | string;
  renstraTarget: number | string;
  refLabel: 'Renstra' | 'Penetapan';
  refTarget: number | string;
  diffTargetNumeric: number | null;
  isTargetChanged: boolean;
  metaIsActive?: boolean;
  bidangId: string;
  bidangNama: string;
  pengampuNips: string[];
  pengampuNames: string[];
}

interface FlattenedRenjaProgramRow {
  program: RenstraProgram;
  kode: string;
  nama: string;
  outcome: string;
  indikatorItems: ProgramIndikatorRenjaItem[];
  paguAktif: number;
  paguPenetapan: number;
  renstraPagu: number;
  refLabel: 'Renstra' | 'Penetapan';
  refPagu: number;
  diffPagu: number;
  isActive: boolean;
  isPaguZero: boolean;
  kegiatanCount: number;
  subkegiatanCount: number;
  bidangIds: string[];
  bidangNames: string[];
  pengampuNames: string[];
}

function computeTargetDiff(
  curTarget: number | string,
  penTarget: number | string
): { diffNumeric: number | null; isChanged: boolean } {
  const isChanged = String(curTarget) !== String(penTarget);
  const numCur = Number(curTarget);
  const numPen = Number(penTarget);
  if (!isNaN(numCur) && !isNaN(numPen) && String(curTarget).trim() !== '' && String(penTarget).trim() !== '') {
    const diff = Math.round((numCur - numPen + Number.EPSILON) * 100) / 100;
    return { diffNumeric: diff, isChanged: diff !== 0 };
  }
  return { diffNumeric: null, isChanged };
}

interface SearchablePengampuFilterProps {
  distinctPengampu: string[];
  selectedPengampu: string;
  onSelectPengampu: (p: string) => void;
}

export const SearchablePengampuFilter: React.FC<SearchablePengampuFilterProps> = ({
  distinctPengampu,
  selectedPengampu,
  onSelectPengampu,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 50);
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const filtered = useMemo(() => {
    if (!query.trim()) return distinctPengampu;
    const q = query.toLowerCase();
    return distinctPengampu.filter((p) => p.toLowerCase().includes(q));
  }, [distinctPengampu, query]);

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full min-h-8 px-2.5 py-1 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 flex items-center justify-between gap-1 text-left"
        aria-label="Filter pengampu"
        aria-expanded={isOpen}
      >
        <span className="truncate">
          {selectedPengampu === 'all' ? 'Semua Pengampu' : selectedPengampu}
        </span>
        {selectedPengampu !== 'all' ? (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onSelectPengampu('all');
            }}
            aria-label="Hapus filter pengampu"
            className="p-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-500"
          >
            <X className="w-3 h-3" aria-hidden="true" />
          </span>
        ) : (
          <UserCheck className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" aria-hidden="true" />
        )}
      </button>

      {isOpen && (
        <div className="absolute z-30 left-0 right-0 mt-1 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xl overflow-hidden text-xs">
          <div className="p-2 border-b border-zinc-200 dark:border-zinc-800">
            <div className="relative">
              <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                placeholder="Cari nama pengampu..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full pl-6 pr-2 py-1 text-xs rounded-md border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-600"
              />
            </div>
          </div>
          <div className="max-h-48 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
            <button
              type="button"
              onClick={() => {
                onSelectPengampu('all');
                setIsOpen(false);
              }}
              className={`w-full px-3 py-1.5 text-left transition-colors ${
                selectedPengampu === 'all'
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-bold'
                  : 'hover:bg-stone-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
              }`}
            >
              Semua Pengampu
            </button>
            {filtered.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  onSelectPengampu(p);
                  setIsOpen(false);
                }}
                className={`w-full px-3 py-1.5 text-left truncate transition-colors ${
                  selectedPengampu === p
                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-bold'
                    : 'hover:bg-stone-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const RenjaView: React.FC<RenjaViewProps> = ({
  tahapan,
  onChangeTahapan,
  tujuans = [],
  programs,
  renjaState,
  selectedYear,
  bidangList,
  pegawaiList,
  isEditable = true,
  onOpenPeriodeSettings,
  onSaveRenjaRecord,
  onSaveRenjaRecordsBatch,
  onSaveRenjaMetaBatch,
  onCopyPenetapanToPerubahanYear,
  onCopyPerubahanPrevYearToPenetapan,
  onPullFromRenstraYear,
  onClearTahapanYear,
  onResetRenjaAll,
}) => {
  const [jenisPohonFilter, setJenisPohonFilter] =
    useState<PohonKinerjaLevelFilter>('subkegiatan');
  const [tableViewMode, setTableViewMode] = useState<'ringkas' | 'detail'>('ringkas');

  // Filter keaktifan secara default memuat data aktif (bukan semua)
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'zero'>('active');
  const [selectedBidangFilter, setSelectedBidangFilter] = useState<string>('all');
  const [selectedPengampuFilter, setSelectedPengampuFilter] = useState<string>('all');
  const [selectedKegiatanParentKode, setSelectedKegiatanParentKode] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals with initialViewMode ('detail' | 'edit')
  const [activeModalSub, setActiveModalSub] = useState<{
    row: FlattenedRenjaSubRow;
    mode: 'detail' | 'edit';
  } | null>(null);
  const [editingKegiatanRenja, setEditingKegiatanRenja] = useState<{
    kegiatan: RenstraKegiatan;
    mode: 'detail' | 'edit';
  } | null>(null);
  const [editingProgramRenja, setEditingProgramRenja] = useState<{
    program: RenstraProgram;
    mode: 'detail' | 'edit';
  } | null>(null);
  const [editingSasaranRenja, setEditingSasaranRenja] = useState<{
    sasaran: RenstraSasaran;
    mode: 'detail' | 'edit';
  } | null>(null);
  const [editingTujuanRenja, setEditingTujuanRenja] = useState<{
    tujuan: RenstraTujuan;
    mode: 'detail' | 'edit';
  } | null>(null);
  const [isResetRenjaModalOpen, setIsResetRenjaModalOpen] = useState<boolean>(false);
  const [pendingResetAction, setPendingResetAction] = useState<
    'clear_tahapan' | 'reset_all' | null
  >(null);
  const [isAddFromRenstraOpen, setIsAddFromRenstraOpen] = useState<boolean>(false);
  const [isImportTargetPaguOpen, setIsImportTargetPaguOpen] = useState<boolean>(false);

  const activeMetaMap = useMemo(
    () =>
      (tahapan === 'Penetapan'
        ? renjaState.metaPenetapan
        : renjaState.metaPerubahan) || {},
    [renjaState, tahapan]
  );

  const penetapanMetaMap = useMemo(
    () => renjaState.metaPenetapan || {},
    [renjaState]
  );

  const resolvePegawaiNames = (nips: string[]): string[] => {
    return nips
      .map((nip) => pegawaiList.find((p) => p.nip === nip)?.nama || '')
      .filter(Boolean);
  };

  const findRenstraSub = (subKode: string): RenstraSubkegiatan | null => {
    for (const prog of programs) {
      for (const ind of prog.indikatorList) {
        for (const keg of ind.kegiatans) {
          const found = keg.subkegiatans.find((s) => s.kode === subKode);
          if (found) return found;
        }
      }
    }
    return null;
  };

  const saveRecordsBatch = (records: RenjaSubkegiatanRecord[]) => {
    if (records.length === 0) return;
    if (onSaveRenjaRecordsBatch) {
      onSaveRenjaRecordsBatch(tahapan, records);
    } else {
      records.forEach((r) => onSaveRenjaRecord(tahapan, r));
    }
  };

  const handleInlineSubPengampuChange = (
    item: FlattenedRenjaSubRow,
    nextBidangId: string,
    nextNips: string[]
  ) => {
    if (!isEditable) return;
    onSaveRenjaRecord(tahapan, {
      ...item.record,
      bidangId: nextBidangId,
      pengampuNip: nextNips[0] || '',
      pengampuNips: nextNips,
    });
  };

  const handleInlineMetaPengampuChange = (
    level:
      | 'indikator_tujuan'
      | 'indikator_sasaran'
      | 'indikator_program'
      | 'kegiatan',
    refId: string,
    currentTarget: number | string,
    nextBidangId: string,
    nextNips: string[]
  ) => {
    if (!isEditable) return;
    const key = makeRenjaMetaKey(selectedYear, level, refId);
    const existing = activeMetaMap[key];
    onSaveRenjaMetaBatch(tahapan, [
      {
        ...existing,
        key,
        year: selectedYear,
        level,
        refId,
        target: existing ? existing.target : currentTarget,
        bidangId: nextBidangId,
        pengampuNips: nextNips,
      },
    ]);
  };

  const handleInlineSubTipeFormulaChange = (
    item: FlattenedRenjaSubRow,
    tipeIndikator?: RenaksiTipeIndikator,
    formula?: RealisasiFormulaType
  ) => {
    if (!isEditable) return;
    onSaveRenjaRecord(tahapan, {
      ...item.record,
      tipeIndikator: tipeIndikator ?? item.record.tipeIndikator ?? 'akumulatif',
      formula: formula ?? item.record.formula ?? 'nilai_tunggal',
    });
  };

  const handleInlineSubSumberDanaChange = (
    item: FlattenedRenjaSubRow,
    nextSumberDana: string
  ) => {
    if (!isEditable) return;
    const normalized =
      formatSumberDanaComma(parseSumberDanaString(nextSumberDana)) || 'DAU';
    if (normalized === (item.record.sumberDana || 'DAU')) return;
    onSaveRenjaRecord(tahapan, {
      ...item.record,
      sumberDana: normalized,
    });
  };

  const handleInlineMetaTipeFormulaChange = (
    level:
      | 'indikator_tujuan'
      | 'indikator_sasaran'
      | 'indikator_program'
      | 'kegiatan',
    refId: string,
    currentTarget: number | string,
    currentSatuan: string | undefined,
    currentBidangId: string,
    currentNips: string[],
    tipeIndikator: RenaksiTipeIndikator,
    formula: RealisasiFormulaType
  ) => {
    if (!isEditable) return;
    const key = makeRenjaMetaKey(selectedYear, level, refId);
    const existing = activeMetaMap[key];
    onSaveRenjaMetaBatch(tahapan, [
      {
        ...existing,
        key,
        year: selectedYear,
        level,
        refId,
        target: existing ? existing.target : currentTarget,
        satuan: currentSatuan ?? existing?.satuan,
        bidangId: currentBidangId,
        pengampuNips: currentNips,
        tipeIndikator,
        formula,
      },
    ]);
  };

  // Preserve active status of parent levels when disabling a child so parents do not auto-deactivate
  const ensureAncestorMetasStayActive = (
    programKodes: string[],
    kegiatanKode?: string,
    includeLevels: {
      kegiatan?: boolean;
      program?: boolean;
      sasaran?: boolean;
      tujuan?: boolean;
    } = { kegiatan: true, program: true, sasaran: true, tujuan: true }
  ) => {
    const metaUpdates: RenjaIndikatorMetaRecord[] = [];
    const seenKeys = new Set<string>();

    const pushActiveMetaIfUndefined = (
      level: 'indikator_tujuan' | 'indikator_sasaran' | 'indikator_program' | 'kegiatan',
      refId: string,
      defaultTarget: number | string,
      defaultSatuan: string
    ) => {
      const key = makeRenjaMetaKey(selectedYear, level, refId);
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      const existing = activeMetaMap[key];
      if (existing?.isActive === undefined) {
        metaUpdates.push({
          key,
          year: selectedYear,
          level,
          refId,
          target: existing ? existing.target : defaultTarget,
          satuan: existing?.satuan ?? defaultSatuan,
          bidangId: existing?.bidangId || '',
          pengampuNips: existing?.pengampuNips || [],
          tipeIndikator: existing?.tipeIndikator,
          formula: existing?.formula,
          isActive: true,
        });
      }
    };

    if (includeLevels.kegiatan && kegiatanKode) {
      const kegRow = allKegiatanRows.find((k) => k.kode === kegiatanKode);
      if (kegRow && kegRow.isActive) {
        pushActiveMetaIfUndefined(
          'kegiatan',
          kegRow.kode,
          kegRow.targetTahunIni,
          kegRow.satuan
        );
      }
    }

    const progKodeSet = new Set(programKodes);
    if (includeLevels.program) {
      allProgramRows.forEach((pRow) => {
        if (progKodeSet.has(pRow.kode) && pRow.isActive) {
          pRow.indikatorItems.forEach((ind) => {
            pushActiveMetaIfUndefined('indikator_program', ind.id, ind.target, ind.satuan);
          });
        }
      });
    }

    if (includeLevels.sasaran) {
      allSasaranRows.forEach((sRow) => {
        const sharesProg = sRow.sasaran.indikatorList.some((i) =>
          (i.programKodes || []).some((pk) => progKodeSet.has(pk))
        );
        if (sharesProg && sRow.isActive) {
          sRow.indikatorItems.forEach((ind) => {
            pushActiveMetaIfUndefined('indikator_sasaran', ind.id, ind.target, ind.satuan);
          });
        }
      });
    }

    if (includeLevels.tujuan) {
      allTujuanRows.forEach((tRow) => {
        const sharesProg = tRow.tujuan.indikatorList.some((it) =>
          it.sasarans.some((sas) =>
            sas.indikatorList.some((is) =>
              (is.programKodes || []).some((pk) => progKodeSet.has(pk))
            )
          )
        );
        if (sharesProg && tRow.isActive) {
          tRow.indikatorItems.forEach((ind) => {
            pushActiveMetaIfUndefined('indikator_tujuan', ind.id, ind.target, ind.satuan);
          });
        }
      });
    }

    if (metaUpdates.length > 0) {
      onSaveRenjaMetaBatch(tahapan, metaUpdates);
    }
  };

  const handleOneClickToggleSubActive = (item: FlattenedRenjaSubRow) => {
    if (!isEditable) return;
    if (item.isActive) {
      ensureAncestorMetasStayActive([item.programKode], item.kegiatanKode);
      onSaveRenjaRecord(tahapan, {
        ...item.record,
        target: 0,
        pagu: 0,
        isActive: false,
      });
      return;
    }

    const renstraSub = findRenstraSub(item.record.subkegiatanKode);
    const renstraPagu = renstraSub?.pagu[selectedYear] || 0;
    const renstraTarget = renstraSub?.targets[selectedYear] ?? 0;

    if (renstraPagu > 0 || Number(renstraTarget) > 0) {
      onSaveRenjaRecord(tahapan, {
        ...item.record,
        target: renstraTarget,
        pagu: renstraPagu,
        isActive: true,
      });
    } else {
      onSaveRenjaRecord(tahapan, {
        ...item.record,
        isActive: true,
      });
    }
  };

  // Independent one-click aktif / nonaktif toggle for Kegiatan, Program, Sasaran, Tujuan
  const handleOneClickToggleParentMeta = (
    currentlyActive: boolean,
    items: Array<{
      metaLevel:
        | 'kegiatan'
        | 'indikator_program'
        | 'indikator_sasaran'
        | 'indikator_tujuan';
      refId: string;
      currentTarget: number | string;
      renstraTarget: number | string;
      currentSatuan: string;
    }>,
    ancestorContext?: {
      programKodes: string[];
      includeLevels: {
        program?: boolean;
        sasaran?: boolean;
        tujuan?: boolean;
      };
    }
  ) => {
    if (!isEditable || items.length === 0) return;

    if (currentlyActive && ancestorContext) {
      ensureAncestorMetasStayActive(
        ancestorContext.programKodes,
        undefined,
        ancestorContext.includeLevels
      );
    }

    const nextActive = !currentlyActive;
    const updates: RenjaIndikatorMetaRecord[] = items.map((entry) => {
      const key = makeRenjaMetaKey(selectedYear, entry.metaLevel, entry.refId);
      const existing = activeMetaMap[key];
      const existingTarget = existing ? existing.target : entry.currentTarget;
      const shouldPullRenstra =
        nextActive &&
        (existingTarget === 0 ||
          existingTarget === '' ||
          existingTarget === '0') &&
        Number(entry.renstraTarget) > 0;

      return {
        ...existing,
        key,
        year: selectedYear,
        level: entry.metaLevel,
        refId: entry.refId,
        target: shouldPullRenstra ? entry.renstraTarget : existingTarget,
        satuan: existing?.satuan ?? entry.currentSatuan,
        bidangId: existing?.bidangId || '',
        pengampuNips: existing?.pengampuNips || [],
        tipeIndikator: existing?.tipeIndikator,
        formula: existing?.formula,
        isActive: nextActive,
      };
    });

    onSaveRenjaMetaBatch(tahapan, updates);
  };

  const handleModalSaveSubRecord = (
    targetTahapan: RenjaTahapanType,
    updatedRecord: RenjaSubkegiatanRecord
  ) => {
    if (
      activeModalSub &&
      activeModalSub.row.isActive &&
      updatedRecord.isActive === false
    ) {
      ensureAncestorMetasStayActive(
        [activeModalSub.row.programKode],
        activeModalSub.row.kegiatanKode
      );
    }
    onSaveRenjaRecord(targetTahapan, updatedRecord);
  };

  // 1. Build Subkegiatan rows
  const allSubRows: FlattenedRenjaSubRow[] = useMemo(() => {
    const list: FlattenedRenjaSubRow[] = [];
    const activeMap =
      tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;
    const penetapanMap = renjaState.penetapan;

    programs.forEach((prog) => {
      prog.indikatorList.forEach((ind) => {
        ind.kegiatans.forEach((keg) => {
          keg.subkegiatans.forEach((sub) => {
            const key = makeRenjaRecordKey(selectedYear, sub.kode);

            const fallbackRecord: RenjaSubkegiatanRecord = {
              key,
              year: selectedYear,
              subkegiatanKode: sub.kode,
              nama: sub.nama,
              outputSubkegiatan: sub.outcomeOutput || sub.indikator,
              indikator: sub.indikator,
              satuan: sub.satuan,
              target: 0,
              pagu: 0,
              bidangId: '',
              pengampuNip: '',
              pengampuNips: [],
              catatan: '',
            };

            const record = activeMap[key] || fallbackRecord;
            const penetapanRecord = penetapanMap[key] || fallbackRecord;
            const renstraTarget = sub.targets[selectedYear] ?? 0;
            const renstraPagu = sub.pagu[selectedYear] || 0;
            const refLabel: 'Renstra' | 'Penetapan' =
              tahapan === 'Penetapan' ? 'Renstra' : 'Penetapan';
            const refTarget =
              tahapan === 'Penetapan' ? renstraTarget : penetapanRecord.target;
            const refPagu =
              tahapan === 'Penetapan' ? renstraPagu : penetapanRecord.pagu;

            const recordNips =
              record.pengampuNips && record.pengampuNips.length > 0
                ? record.pengampuNips
                : record.pengampuNip
                ? [record.pengampuNip]
                : [];

            const penetapanNips =
              penetapanRecord.pengampuNips && penetapanRecord.pengampuNips.length > 0
                ? penetapanRecord.pengampuNips
                : penetapanRecord.pengampuNip
                ? [penetapanRecord.pengampuNip]
                : [];

            const linkedBidang = record.bidangId
              ? bidangList.find((b) => b.id === record.bidangId)
              : undefined;

            const pengampuNames = resolvePegawaiNames(recordNips);
            const penetapanPengampuNames = resolvePegawaiNames(penetapanNips);
            const tDiff = computeTargetDiff(record.target, refTarget);
            const isActive =
              record.isActive !== undefined
                ? record.isActive
                : record.pagu > 0 || Number(record.target) > 0;

            list.push({
              record,
              penetapanRecord,
              renstraTarget,
              renstraPagu,
              refLabel,
              refTarget,
              refPagu,
              programKode: prog.kode,
              programNama: prog.nama,
              kegiatanKode: keg.kode,
              kegiatanNama: keg.nama,
              kegiatanIndikator: keg.indikator,
              kegiatanOutput: keg.outcomeOutput || keg.indikator,
              isActive,
              isPaguZero: record.pagu === 0,
              bidangNama: linkedBidang ? linkedBidang.singkatan : '',
              bidangId: linkedBidang ? linkedBidang.id : '',
              pengampuNips: recordNips,
              pengampuNames,
              penetapanPengampuNames,
              isPengampuChanged:
                tahapan === 'Perubahan' &&
                recordNips.slice().sort().join(',') !==
                  penetapanNips.slice().sort().join(','),
              isTargetChanged: tDiff.isChanged,
              diffTargetNumeric: tDiff.diffNumeric,
              diffPagu: record.pagu - refPagu,
            });
          });
        });
      });
    });

    return list;
  }, [programs, renjaState, tahapan, selectedYear, bidangList, pegawaiList]);

  // 2. Build Kegiatan rows
  const allKegiatanRows: FlattenedRenjaKegiatanRow[] = useMemo(() => {
    const list: FlattenedRenjaKegiatanRow[] = [];

    programs.forEach((prog) => {
      prog.indikatorList.forEach((ind) => {
        ind.kegiatans.forEach((keg) => {
          const matchingSubs = allSubRows.filter(
            (s) => s.kegiatanKode === keg.kode
          );
          const paguAktif = matchingSubs.reduce(
            (sum, s) => sum + s.record.pagu,
            0
          );
          const paguPenetapan = matchingSubs.reduce(
            (sum, s) => sum + s.penetapanRecord.pagu,
            0
          );
          const renstraPagu = matchingSubs.reduce(
            (sum, s) => sum + s.renstraPagu,
            0
          );

          const metaKey = makeRenjaMetaKey(selectedYear, 'kegiatan', keg.kode);
          const meta = activeMetaMap[metaKey];
          const penMeta = penetapanMetaMap[metaKey];

          const targetTahunIni = meta ? meta.target : 0;
          const targetPenetapan = penMeta ? penMeta.target : 0;
          const renstraTarget = keg.targets[selectedYear] ?? 0;
          const refLabel: 'Renstra' | 'Penetapan' =
            tahapan === 'Penetapan' ? 'Renstra' : 'Penetapan';
          const refTarget =
            tahapan === 'Penetapan' ? renstraTarget : targetPenetapan;
          const refPagu =
            tahapan === 'Penetapan' ? renstraPagu : paguPenetapan;
          const tDiff = computeTargetDiff(targetTahunIni, refTarget);

          const bidangId = meta?.bidangId || '';
          const linkedBidang = bidangId
            ? bidangList.find((b) => b.id === bidangId)
            : undefined;
          const pengampuNips = meta?.pengampuNips || [];
          const pengampuNames = resolvePegawaiNames(pengampuNips);
          const isActive =
            meta?.isActive !== undefined
              ? meta.isActive
              : paguAktif > 0 || Number(targetTahunIni) > 0;

          list.push({
            kegiatan: keg,
            id: keg.id,
            kode: keg.kode,
            nama: keg.nama,
            indikator: keg.indikator,
            outputKegiatan: keg.outcomeOutput || keg.indikator,
            satuan: meta?.satuan || keg.satuan,
            tipeIndikator: meta?.tipeIndikator || 'akumulatif',
            formula: meta?.formula || 'nilai_tunggal',
            targetTahunIni,
            targetPenetapan,
            renstraTarget,
            refLabel,
            refTarget,
            diffTargetNumeric: tDiff.diffNumeric,
            isTargetChanged: tDiff.isChanged,
            paguAktif,
            paguPenetapan,
            renstraPagu,
            refPagu,
            diffPagu: paguAktif - refPagu,
            isActive,
            isPaguZero: paguAktif === 0,
            subkegiatanCount: matchingSubs.length,
            bidangId,
            bidangNama: linkedBidang ? linkedBidang.singkatan : '',
            pengampuNips,
            pengampuNames,
            programKode: prog.kode,
            programNama: prog.nama,
          });
        });
      });
    });

    return list;
  }, [
    programs,
    allSubRows,
    selectedYear,
    activeMetaMap,
    penetapanMetaMap,
    tahapan,
    bidangList,
    pegawaiList,
  ]);

  // 3. Build Program rows
  const allProgramRows: FlattenedRenjaProgramRow[] = useMemo(() => {
    return programs.map((prog) => {
      const matchingSubs = allSubRows.filter((s) => s.programKode === prog.kode);
      const matchingKegs = allKegiatanRows.filter(
        (k) => k.programKode === prog.kode
      );

      const paguAktif = matchingSubs.reduce((sum, s) => sum + s.record.pagu, 0);
      const paguPenetapan = matchingSubs.reduce(
        (sum, s) => sum + s.penetapanRecord.pagu,
        0
      );
      const renstraPagu = matchingSubs.reduce(
        (sum, s) => sum + s.renstraPagu,
        0
      );
      const refLabel: 'Renstra' | 'Penetapan' =
        tahapan === 'Penetapan' ? 'Renstra' : 'Penetapan';
      const refPagu = tahapan === 'Penetapan' ? renstraPagu : paguPenetapan;

      const indikatorItems: ProgramIndikatorRenjaItem[] = prog.indikatorList.map(
        (ind) => {
          const metaKey = makeRenjaMetaKey(
            selectedYear,
            'indikator_program',
            ind.id
          );
          const meta = activeMetaMap[metaKey];
          const penMeta = penetapanMetaMap[metaKey];

          const target = meta ? meta.target : 0;
          const targetPenetapan = penMeta ? penMeta.target : 0;
          const renstraTarget = ind.targets?.[selectedYear] ?? 0;
          const refTarget =
            tahapan === 'Penetapan' ? renstraTarget : targetPenetapan;
          const tDiff = computeTargetDiff(target, refTarget);

          const bId = meta?.bidangId || '';
          const bObj = bId ? bidangList.find((b) => b.id === bId) : undefined;
          const nips = meta?.pengampuNips || [];
          const names = resolvePegawaiNames(nips);

          return {
            id: ind.id,
            nama: ind.nama,
            satuan: meta?.satuan || ind.satuan,
            tipeIndikator: meta?.tipeIndikator || 'akumulatif',
            formula: meta?.formula || 'nilai_tunggal',
            target,
            targetPenetapan,
            renstraTarget,
            refLabel,
            refTarget,
            diffTargetNumeric: tDiff.diffNumeric,
            isTargetChanged: tDiff.isChanged,
            metaIsActive: meta?.isActive,
            bidangId: bId,
            bidangNama: bObj ? bObj.singkatan : '',
            pengampuNips: nips,
            pengampuNames: names,
          };
        }
      );

      const bidangIds = Array.from(
        new Set(indikatorItems.map((i) => i.bidangId).filter(Boolean))
      );
      const bidangNames = Array.from(
        new Set(indikatorItems.map((i) => i.bidangNama).filter(Boolean))
      );
      const pengampuNames = Array.from(
        new Set(indikatorItems.flatMap((i) => i.pengampuNames).filter(Boolean))
      );
      const hasExplicitTrue = indikatorItems.some((i) => i.metaIsActive === true);
      const allExplicitFalse =
        indikatorItems.length > 0 &&
        indikatorItems.every((i) => i.metaIsActive === false);
      const isActive = hasExplicitTrue
        ? true
        : allExplicitFalse
        ? false
        : paguAktif > 0 || indikatorItems.some((i) => Number(i.target) > 0);

      return {
        program: prog,
        kode: prog.kode,
        nama: prog.nama,
        outcome: prog.outcome,
        indikatorItems,
        paguAktif,
        paguPenetapan,
        renstraPagu,
        refLabel,
        refPagu,
        diffPagu: paguAktif - refPagu,
        isActive,
        isPaguZero: paguAktif === 0,
        kegiatanCount: matchingKegs.length,
        subkegiatanCount: matchingSubs.length,
        bidangIds,
        bidangNames,
        pengampuNames,
      };
    });
  }, [
    programs,
    allSubRows,
    allKegiatanRows,
    selectedYear,
    activeMetaMap,
    penetapanMetaMap,
    tahapan,
    bidangList,
    pegawaiList,
  ]);

  const buildParentIndikatorItems = (
    metaLevel: 'indikator_tujuan' | 'indikator_sasaran',
    indikators: Array<{
      id: string;
      nama: string;
      satuan: string;
      isIKU?: boolean;
      targets?: Record<number, number | string>;
    }>
  ): ProgramIndikatorRenjaItem[] => {
    const refLabel: 'Renstra' | 'Penetapan' =
      tahapan === 'Penetapan' ? 'Renstra' : 'Penetapan';
    return indikators.map((ind) => {
      const metaKey = makeRenjaMetaKey(selectedYear, metaLevel, ind.id);
      const meta = activeMetaMap[metaKey];
      const penMeta = penetapanMetaMap[metaKey];
      const target = meta ? meta.target : 0;
      const targetPenetapan = penMeta ? penMeta.target : 0;
      const renstraTarget = ind.targets?.[selectedYear] ?? 0;
      const refTarget =
        tahapan === 'Penetapan' ? renstraTarget : targetPenetapan;
      const tDiff = computeTargetDiff(target, refTarget);
      const bId = meta?.bidangId || '';
      const bObj = bId ? bidangList.find((b) => b.id === bId) : undefined;
      const nips = meta?.pengampuNips || [];
      return {
        id: ind.id,
        nama: ind.isIKU ? `[IKU] ${ind.nama}` : ind.nama,
        satuan: meta?.satuan || ind.satuan,
        tipeIndikator: meta?.tipeIndikator || 'akumulatif',
        formula: meta?.formula || 'nilai_tunggal',
        target,
        targetPenetapan,
        renstraTarget,
        refLabel,
        refTarget,
        diffTargetNumeric: tDiff.diffNumeric,
        isTargetChanged: tDiff.isChanged,
        metaIsActive: meta?.isActive,
        bidangId: bId,
        bidangNama: bObj ? bObj.singkatan : '',
        pengampuNips: nips,
        pengampuNames: resolvePegawaiNames(nips),
      };
    });
  };

  // 4. Build Sasaran rows (aggregated across unique mapped programKodes)
  const allSasaranRows = useMemo(() => {
    const list: Array<{
      sasaran: RenstraSasaran;
      kode: string;
      nama: string;
      subtitle: string;
      indikatorItems: ProgramIndikatorRenjaItem[];
      paguAktif: number;
      paguPenetapan: number;
      renstraPagu: number;
      refLabel: 'Renstra' | 'Penetapan';
      refPagu: number;
      diffPagu: number;
      isActive: boolean;
      isPaguZero: boolean;
      bidangIds: string[];
      bidangNames: string[];
      pengampuNames: string[];
    }> = [];

    const refLabel: 'Renstra' | 'Penetapan' =
      tahapan === 'Penetapan' ? 'Renstra' : 'Penetapan';

    tujuans.forEach((tuj) => {
      tuj.indikatorList.forEach((indTuj) => {
        indTuj.sasarans.forEach((sas) => {
          const uniqueProgKodes = new Set(
            sas.indikatorList.flatMap((i) => i.programKodes || [])
          );
          const matchingSubs = allSubRows.filter((s) =>
            uniqueProgKodes.has(s.programKode)
          );
          const paguAktif = matchingSubs.reduce((sum, s) => sum + s.record.pagu, 0);
          const paguPenetapan = matchingSubs.reduce(
            (sum, s) => sum + s.penetapanRecord.pagu,
            0
          );
          const renstraPagu = matchingSubs.reduce(
            (sum, s) => sum + s.renstraPagu,
            0
          );
          const refPagu = tahapan === 'Penetapan' ? renstraPagu : paguPenetapan;
          const indikatorItems = buildParentIndikatorItems(
            'indikator_sasaran',
            sas.indikatorList
          );
          const hasExplicitTrue = indikatorItems.some((i) => i.metaIsActive === true);
          const allExplicitFalse =
            indikatorItems.length > 0 &&
            indikatorItems.every((i) => i.metaIsActive === false);
          const isActive = hasExplicitTrue
            ? true
            : allExplicitFalse
            ? false
            : paguAktif > 0 || indikatorItems.some((i) => Number(i.target) > 0);

          list.push({
            sasaran: sas,
            kode: sas.kode,
            nama: sas.nama,
            subtitle: `Tujuan ${tuj.kode} · ${Array.from(uniqueProgKodes).join(', ')}`,
            indikatorItems,
            paguAktif,
            paguPenetapan,
            renstraPagu,
            refLabel,
            refPagu,
            diffPagu: paguAktif - refPagu,
            isActive,
            isPaguZero: paguAktif === 0,
            bidangIds: Array.from(new Set(indikatorItems.map((i) => i.bidangId).filter(Boolean))),
            bidangNames: Array.from(new Set(indikatorItems.map((i) => i.bidangNama).filter(Boolean))),
            pengampuNames: Array.from(
              new Set(indikatorItems.flatMap((i) => i.pengampuNames).filter(Boolean))
            ),
          });
        });
      });
    });

    return list;
  }, [tujuans, allSubRows, selectedYear, activeMetaMap, penetapanMetaMap, tahapan, bidangList, pegawaiList]);

  // 5. Build Tujuan rows (aggregated across all descendant mapped programs)
  const allTujuanRows = useMemo(() => {
    const refLabel: 'Renstra' | 'Penetapan' =
      tahapan === 'Penetapan' ? 'Renstra' : 'Penetapan';
    return tujuans.map((tuj) => {
      const uniqueProgKodes = new Set(
        tuj.indikatorList.flatMap((it) =>
          it.sasarans.flatMap((s) => s.indikatorList.flatMap((is) => is.programKodes || []))
        )
      );
      const matchingSubs = allSubRows.filter((s) => uniqueProgKodes.has(s.programKode));
      const paguAktif = matchingSubs.reduce((sum, s) => sum + s.record.pagu, 0);
      const paguPenetapan = matchingSubs.reduce(
        (sum, s) => sum + s.penetapanRecord.pagu,
        0
      );
      const renstraPagu = matchingSubs.reduce((sum, s) => sum + s.renstraPagu, 0);
      const refPagu = tahapan === 'Penetapan' ? renstraPagu : paguPenetapan;
      const indikatorItems = buildParentIndikatorItems(
        'indikator_tujuan',
        tuj.indikatorList
      );
      const hasExplicitTrue = indikatorItems.some((i) => i.metaIsActive === true);
      const allExplicitFalse =
        indikatorItems.length > 0 &&
        indikatorItems.every((i) => i.metaIsActive === false);
      const isActive = hasExplicitTrue
        ? true
        : allExplicitFalse
        ? false
        : paguAktif > 0 || indikatorItems.some((i) => Number(i.target) > 0);

      return {
        tujuan: tuj,
        kode: tuj.kode,
        nama: tuj.nama,
        subtitle: tuj.deskripsi || `${tuj.indikatorList.reduce((acc, i) => acc + i.sasarans.length, 0)} Sasaran Strategis`,
        indikatorItems,
        paguAktif,
        paguPenetapan,
        renstraPagu,
        refLabel,
        refPagu,
        diffPagu: paguAktif - refPagu,
        isActive,
        isPaguZero: paguAktif === 0,
        bidangIds: Array.from(new Set(indikatorItems.map((i) => i.bidangId).filter(Boolean))),
        bidangNames: Array.from(new Set(indikatorItems.map((i) => i.bidangNama).filter(Boolean))),
        pengampuNames: Array.from(
          new Set(indikatorItems.flatMap((i) => i.pengampuNames).filter(Boolean))
        ),
      };
    });
  }, [tujuans, allSubRows, selectedYear, activeMetaMap, penetapanMetaMap, tahapan, bidangList, pegawaiList]);

  const filterParentRows = <
    T extends {
      kode: string;
      nama: string;
      isActive: boolean;
      bidangIds: string[];
      pengampuNames: string[];
      indikatorItems: ProgramIndikatorRenjaItem[];
    },
  >(
    rows: T[]
  ): T[] => {
    return rows.filter((item) => {
      if (statusFilter === 'active' && !item.isActive) return false;
      if (statusFilter === 'zero' && item.isActive) return false;
      if (
        selectedBidangFilter !== 'all' &&
        !item.bidangIds.some((bId) =>
          matchesBidangFilter(bId, selectedBidangFilter, bidangList)
        )
      ) {
        return false;
      }
      if (
        selectedPengampuFilter !== 'all' &&
        !item.pengampuNames.includes(selectedPengampuFilter)
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const mKode = item.kode.toLowerCase().includes(q);
        const mNama = item.nama.toLowerCase().includes(q);
        const mInd = item.indikatorItems.some((i) => i.nama.toLowerCase().includes(q));
        if (!mKode && !mNama && !mInd) return false;
      }
      return true;
    });
  };

  const filteredSasaranRows = useMemo(
    () => filterParentRows(allSasaranRows),
    [allSasaranRows, statusFilter, selectedBidangFilter, selectedPengampuFilter, searchQuery]
  );

  const filteredTujuanRows = useMemo(
    () => filterParentRows(allTujuanRows),
    [allTujuanRows, statusFilter, selectedBidangFilter, selectedPengampuFilter, searchQuery]
  );

  const distinctPengampu = useMemo(() => {
    const map = new Map<string, string>();
    pegawaiList.forEach((peg) => {
      if (peg.nama) map.set(peg.nama, peg.nama);
    });
    return Array.from(map.values()).sort();
  }, [pegawaiList]);

  // Filtered Subkegiatan Rows
  const filteredSubRows = useMemo(() => {
    return allSubRows.filter((item) => {
      if (statusFilter === 'active' && !item.isActive) return false;
      if (statusFilter === 'zero' && item.isActive) return false;
      if (
        !matchesBidangFilter(item.bidangId, selectedBidangFilter, bidangList)
      ) {
        return false;
      }
      if (
        selectedPengampuFilter !== 'all' &&
        !item.pengampuNames.includes(selectedPengampuFilter)
      ) {
        return false;
      }
      if (
        selectedKegiatanParentKode !== 'all' &&
        item.kegiatanKode !== selectedKegiatanParentKode
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchKode = item.record.subkegiatanKode.toLowerCase().includes(q);
        const matchNama = item.record.nama.toLowerCase().includes(q);
        const matchOut = item.record.outputSubkegiatan.toLowerCase().includes(q);
        const matchInd = item.record.indikator.toLowerCase().includes(q);
        const matchPengampu = item.pengampuNames.some((n) =>
          n.toLowerCase().includes(q)
        );
        if (!matchKode && !matchNama && !matchOut && !matchInd && !matchPengampu) {
          return false;
        }
      }
      return true;
    });
  }, [
    allSubRows,
    statusFilter,
    selectedBidangFilter,
    selectedPengampuFilter,
    selectedKegiatanParentKode,
    searchQuery,
  ]);

  // Filtered Kegiatan Rows
  const filteredKegiatanRows = useMemo(() => {
    return allKegiatanRows.filter((item) => {
      if (statusFilter === 'active' && !item.isActive) return false;
      if (statusFilter === 'zero' && item.isActive) return false;
      if (
        !matchesBidangFilter(item.bidangId, selectedBidangFilter, bidangList)
      ) {
        return false;
      }
      if (
        selectedPengampuFilter !== 'all' &&
        !item.pengampuNames.includes(selectedPengampuFilter)
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchKode = item.kode.toLowerCase().includes(q);
        const matchNama = item.nama.toLowerCase().includes(q);
        const matchOut = item.outputKegiatan.toLowerCase().includes(q);
        const matchInd = item.indikator.toLowerCase().includes(q);
        const matchPeng = item.pengampuNames.some((n) =>
          n.toLowerCase().includes(q)
        );
        if (!matchKode && !matchNama && !matchOut && !matchInd && !matchPeng) {
          return false;
        }
      }
      return true;
    });
  }, [
    allKegiatanRows,
    statusFilter,
    selectedBidangFilter,
    selectedPengampuFilter,
    searchQuery,
  ]);

  // Filtered Program Rows
  const filteredProgramRows = useMemo(() => {
    return allProgramRows.filter((item) => {
      if (statusFilter === 'active' && !item.isActive) return false;
      if (statusFilter === 'zero' && item.isActive) return false;
      if (
        selectedBidangFilter !== 'all' &&
        !item.bidangIds.some((bId) =>
          matchesBidangFilter(bId, selectedBidangFilter, bidangList)
        )
      ) {
        return false;
      }
      if (
        selectedPengampuFilter !== 'all' &&
        !item.pengampuNames.includes(selectedPengampuFilter)
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchKode = item.kode.toLowerCase().includes(q);
        const matchNama = item.nama.toLowerCase().includes(q);
        const matchOut = item.outcome.toLowerCase().includes(q);
        const matchInd = item.indikatorItems.some((i) =>
          i.nama.toLowerCase().includes(q)
        );
        const matchPeng = item.pengampuNames.some((n) =>
          n.toLowerCase().includes(q)
        );
        if (!matchKode && !matchNama && !matchOut && !matchInd && !matchPeng) {
          return false;
        }
      }
      return true;
    });
  }, [
    allProgramRows,
    statusFilter,
    selectedBidangFilter,
    selectedPengampuFilter,
    searchQuery,
  ]);

  // Counts for Program, Kegiatan, and Sub Kegiatan (Active vs Nonaktif)
  const activeSubCount = useMemo(
    () => allSubRows.filter((i) => i.isActive).length,
    [allSubRows]
  );
  const zeroSubCount = allSubRows.length - activeSubCount;

  const activeKegCount = useMemo(
    () => allKegiatanRows.filter((i) => i.isActive).length,
    [allKegiatanRows]
  );
  const zeroKegCount = allKegiatanRows.length - activeKegCount;

  const activeProgCount = useMemo(
    () => allProgramRows.filter((i) => i.isActive).length,
    [allProgramRows]
  );
  const zeroProgCount = allProgramRows.length - activeProgCount;

  const activeSasCount = useMemo(
    () => allSasaranRows.filter((i) => i.isActive).length,
    [allSasaranRows]
  );
  const zeroSasCount = allSasaranRows.length - activeSasCount;

  const activeTujCount = useMemo(
    () => allTujuanRows.filter((i) => i.isActive).length,
    [allTujuanRows]
  );
  const zeroTujCount = allTujuanRows.length - activeTujCount;

  // Dynamic active/nonaktif counts matching the current jenisPohonFilter
  const currentLevelCounts =
    jenisPohonFilter === 'subkegiatan'
      ? {
          label: 'Sub Kegiatan',
          total: allSubRows.length,
          active: activeSubCount,
          zero: zeroSubCount,
        }
      : jenisPohonFilter === 'kegiatan'
      ? {
          label: 'Kegiatan',
          total: allKegiatanRows.length,
          active: activeKegCount,
          zero: zeroKegCount,
        }
      : jenisPohonFilter === 'program'
      ? {
          label: 'Program',
          total: allProgramRows.length,
          active: activeProgCount,
          zero: zeroProgCount,
        }
      : jenisPohonFilter === 'sasaran'
      ? {
          label: 'Sasaran / IKU',
          total: allSasaranRows.length,
          active: activeSasCount,
          zero: zeroSasCount,
        }
      : {
          label: 'Tujuan',
          total: allTujuanRows.length,
          active: activeTujCount,
          zero: zeroTujCount,
        };

  const totalPaguAktif = useMemo(
    () => allSubRows.reduce((sum, item) => sum + item.record.pagu, 0),
    [allSubRows]
  );
  const totalPaguPenetapanRef = useMemo(
    () => allSubRows.reduce((sum, item) => sum + item.penetapanRecord.pagu, 0),
    [allSubRows]
  );
  const totalPaguRenstraRef = useMemo(
    () => allSubRows.reduce((sum, item) => sum + item.renstraPagu, 0),
    [allSubRows]
  );
  const totalPaguRefValue =
    tahapan === 'Penetapan' ? totalPaguRenstraRef : totalPaguPenetapanRef;
  const totalPaguRefLabel = tahapan === 'Penetapan' ? 'Renstra' : 'Penetapan';

  const parentDisplayItems = useMemo(() => {
    if (jenisPohonFilter === 'sasaran') {
      return filteredSasaranRows.map((row) => ({
        metaLevel: 'indikator_sasaran' as const,
        kode: row.kode,
        nama: row.nama,
        subtitle: row.subtitle,
        indikatorItems: row.indikatorItems,
        paguAktif: row.paguAktif,
        paguPenetapan: row.paguPenetapan,
        renstraPagu: row.renstraPagu,
        refLabel: row.refLabel,
        refPagu: row.refPagu,
        diffPagu: row.diffPagu,
        isActive: row.isActive,
        isPaguZero: row.isPaguZero,
        linkedProgKodes: new Set(
          row.sasaran.indikatorList.flatMap((i) => i.programKodes || [])
        ),
        onOpenModal: (mode: 'detail' | 'edit') =>
          setEditingSasaranRenja({ sasaran: row.sasaran, mode }),
      }));
    }
    return filteredTujuanRows.map((row) => ({
      metaLevel: 'indikator_tujuan' as const,
      kode: row.kode,
      nama: row.nama,
      subtitle: row.subtitle,
      indikatorItems: row.indikatorItems,
      paguAktif: row.paguAktif,
      paguPenetapan: row.paguPenetapan,
      renstraPagu: row.renstraPagu,
      refLabel: row.refLabel,
      refPagu: row.refPagu,
      diffPagu: row.diffPagu,
      isActive: row.isActive,
      isPaguZero: row.isPaguZero,
      linkedProgKodes: new Set(
        row.tujuan.indikatorList.flatMap((it) =>
          it.sasarans.flatMap((s) =>
            s.indikatorList.flatMap((is) => is.programKodes || [])
          )
        )
      ),
      onOpenModal: (mode: 'detail' | 'edit') =>
        setEditingTujuanRenja({ tujuan: row.tujuan, mode }),
    }));
  }, [jenisPohonFilter, filteredSasaranRows, filteredTujuanRows]);

  const handleResetFilters = () => {
    setStatusFilter('active');
    setSelectedBidangFilter('all');
    setSelectedPengampuFilter('all');
    setSelectedKegiatanParentKode('all');
    setSearchQuery('');
  };

  return (
    <div className="space-y-4 text-zinc-900 dark:text-zinc-100 w-full max-w-full">
      {/* Banner jika Periode Renja sedang Terkunci */}
      {!isEditable && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-rose-800 dark:text-rose-300 font-medium">
            <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Periode Renja {tahapan} {selectedYear} Terkunci (Mode Baca):</strong>{' '}
              Aktifkan periode untuk mengedit target, pagu, atau pengampu.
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

      {/* Top Bar: Toggle Tahapan (Penetapan vs Perubahan) + Ringkasan Aktif/Nonaktif + Tombol Aksi */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Left: Toggle Renja Penetapan / Perubahan + Ringkasan Angka */}
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Toggle Tahapan Renja"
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
                Renja Penetapan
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
                Renja Perubahan
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs pl-1">
              <div>
                <span className="text-zinc-600 dark:text-zinc-400">Pagu {tahapan}: </span>
                <strong className="font-mono text-sm text-amber-700 dark:text-amber-400">
                  {formatRupiah(totalPaguAktif)}
                </strong>
              </div>
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <div>
                <span className="text-zinc-600 dark:text-zinc-400">
                  Selisih vs {totalPaguRefLabel}:{' '}
                </span>
                <strong
                  className={`font-mono ${
                    totalPaguAktif - totalPaguRefValue >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {totalPaguAktif - totalPaguRefValue >= 0
                    ? `+${formatRupiah(totalPaguAktif - totalPaguRefValue)}`
                    : formatRupiah(totalPaguAktif - totalPaguRefValue)}
                </strong>
              </div>
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
                <span>{currentLevelCounts.label}: </span>
                <strong className="text-emerald-700 dark:text-emerald-400">
                  {currentLevelCounts.active} Aktif
                </strong>
                <span> / </span>
                <strong className="text-zinc-600 dark:text-zinc-400">{currentLevelCounts.zero} Nonaktif</strong>
              </div>
            </div>
          </div>

          {/* Right: Compact Action Buttons Set */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {tahapan === 'Perubahan' ? (
              <button
                type="button"
                disabled={!isEditable}
                onClick={() => onCopyPenetapanToPerubahanYear(selectedYear)}
                title={`Salin seluruh Renja Penetapan ${selectedYear} ke Perubahan ${selectedYear}`}
                className="h-8 px-2.5 rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Salin Penetapan</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!isEditable}
                  onClick={() => onPullFromRenstraYear('Penetapan', selectedYear)}
                  title={`Tarik data Sub Kegiatan dan target dari Renstra untuk Tahun ${selectedYear}`}
                  className="h-8 px-2.5 rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tarik Renstra</span>
                </button>
                {onCopyPerubahanPrevYearToPenetapan && (
                  <button
                    type="button"
                    disabled={!isEditable}
                    onClick={() => onCopyPerubahanPrevYearToPenetapan(selectedYear)}
                    title={`Salin pengampu & formula dari Perubahan ${selectedYear - 1}`}
                    className="h-8 px-2.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 disabled:opacity-50 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <History className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span>Salin {selectedYear - 1}</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() =>
                downloadXlsxFile(
                  `Renja_${tahapan}_${selectedYear}.xlsx`,
                  buildRenjaExportSheets({
                    tujuans,
                    programs,
                    renjaState,
                    selectedYear,
                    tahapan,
                    bidangList,
                    pegawaiList,
                  })
                )
              }
              title="Ekspor data Renja sesuai format impor Target & Pagu (.xlsx)"
              className="h-8 px-2.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Ekspor Excel</span>
            </button>

            <button
              type="button"
              disabled={!isEditable}
              onClick={() => setIsImportTargetPaguOpen(true)}
              title="Impor Target & Pagu dari Excel (.xlsx) atau tempel"
              className="h-8 px-2.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 disabled:opacity-50 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Impor</span>
            </button>

            <button
              type="button"
              disabled={!isEditable}
              onClick={() => setIsAddFromRenstraOpen(true)}
              title="Tambah atau aktifkan Sub Kegiatan dari katalog Renstra"
              className="h-8 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tambah</span>
            </button>

            <button
              type="button"
              disabled={!isEditable}
              onClick={() => setIsResetRenjaModalOpen(true)}
              title="Reset data Renja"
              className="h-8 px-2.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-zinc-700 dark:text-zinc-200 hover:text-rose-600 dark:hover:text-rose-400 border border-zinc-300 dark:border-zinc-700 disabled:opacity-50 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Row 2: Filter Jenis Pohon Kinerja (Dropdown) + Filter Status + Pengampu Search + Bidang + Search */}
        <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Level Dropdown Switcher */}
            <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800">
              <GitFork className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 ml-1.5 shrink-0" aria-hidden="true" />
              <select
                aria-label="Pilih Level Pohon Kinerja"
                value={jenisPohonFilter}
                onChange={(e) => {
                  setJenisPohonFilter(e.target.value as PohonKinerjaLevelFilter);
                  setSelectedKegiatanParentKode('all');
                }}
                className="min-h-8 px-2 py-1 text-xs font-bold rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-600"
              >
                <option value="subkegiatan">
                  Sub Kegiatan ({activeSubCount}/{allSubRows.length})
                </option>
                <option value="kegiatan">
                  Kegiatan ({activeKegCount}/{allKegiatanRows.length})
                </option>
                <option value="program">
                  Program ({activeProgCount}/{allProgramRows.length})
                </option>
                <option value="sasaran">
                  Sasaran / IKU ({activeSasCount}/{allSasaranRows.length})
                </option>
                <option value="tujuan">
                  Tujuan ({activeTujCount}/{allTujuanRows.length})
                </option>
              </select>
            </div>

            {/* Status Filter Pills (Menyesuaikan jumlah Program/Kegiatan/Sub Kegiatan yang sedang dipilih) */}
            <div className="flex items-center gap-1 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`min-h-8 px-2.5 py-1 text-xs font-bold rounded-lg transition-colors ${
                  statusFilter === 'all'
                    ? 'bg-amber-700 text-white'
                    : 'text-zinc-700 dark:text-zinc-300'
                }`}
              >
                Semua ({currentLevelCounts.total})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('active')}
                className={`min-h-8 px-2.5 py-1 text-xs font-bold rounded-lg transition-colors ${
                  statusFilter === 'active'
                    ? 'bg-emerald-700 text-white'
                    : 'text-zinc-700 dark:text-zinc-300'
                }`}
              >
                Aktif ({currentLevelCounts.active})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('zero')}
                className={`min-h-8 px-2.5 py-1 text-xs font-bold rounded-lg transition-colors ${
                  statusFilter === 'zero'
                    ? 'bg-zinc-700 text-white'
                    : 'text-zinc-700 dark:text-zinc-300'
                }`}
              >
                Nonaktif ({currentLevelCounts.zero})
              </button>
            </div>

            {/* Toggle Mode Tampilan: Ringkas vs Detail */}
            <div
              role="group"
              aria-label="Mode Tampilan Tabel Renja"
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

          {/* Right Filters: Pengampu (Searchable), Bidang, Search */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1 xl:max-w-2xl">
            <SearchablePengampuFilter
              distinctPengampu={distinctPengampu}
              selectedPengampu={selectedPengampuFilter}
              onSelectPengampu={(p) => setSelectedPengampuFilter(p)}
            />

            <div className="flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" aria-hidden="true" />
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
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 pointer-events-none"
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

        {/* Active parent Kegiatan filter badge */}
        {selectedKegiatanParentKode !== 'all' && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-semibold">
              <Filter className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Filter Kegiatan: <strong className="font-mono">{selectedKegiatanParentKode}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedKegiatanParentKode('all')}
              className="px-2.5 py-1 rounded-lg bg-amber-700 text-white font-semibold text-[11px]"
            >
              Tampilkan Semua
            </button>
          </div>
        )}
      </div>

      {/* SINGLE WRAP TABLE DENGAN KOLOM TERSENDIRI UNTUK TARGET & PAGU */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 max-h-[68vh] overflow-y-auto overflow-x-auto shadow-xs w-full max-w-full">
        {/* LEVEL 1: SUB KEGIATAN WRAP TABLE */}
        {jenisPohonFilter === 'subkegiatan' && tableViewMode === 'ringkas' && (
          <table className="w-full text-xs text-left border-collapse table-fixed">
            <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
              <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                <th className="py-3 px-3 font-semibold w-[24%]">Sub Kegiatan</th>
                <th className="py-3 px-3 font-semibold w-[22%]">Indikator</th>
                <th className="py-3 px-3 font-semibold w-[18%]">Pengampu</th>
                <th className="py-3 px-3 font-semibold w-[11%] text-right">Target ({tahapan})</th>
                <th className="py-3 px-3 font-semibold w-[13%] text-right">Pagu ({tahapan})</th>
                <th className="py-3 px-2 font-semibold text-center w-[12%]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
              {filteredSubRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-600 dark:text-zinc-400">
                    <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                      Tidak ditemukan data Sub Kegiatan yang sesuai filter.
                    </p>
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="mt-3 px-3 py-1.5 rounded-lg bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reset Filter</span>
                    </button>
                  </td>
                </tr>
              ) : (
                filteredSubRows.map((item) => (
                  <tr
                    key={item.record.key}
                    className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition-colors"
                  >
                    <td className="py-3 px-3 align-top break-words whitespace-normal">
                      <div className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                        {item.record.subkegiatanKode}
                      </div>
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                        {item.record.nama}
                      </div>
                    </td>
                    <td className="py-3 px-3 align-top break-words whitespace-normal text-zinc-700 dark:text-zinc-300">
                      {item.record.indikator}
                    </td>
                    <td className="py-3 px-3 align-top break-words whitespace-normal text-zinc-700 dark:text-zinc-300">
                      {item.pengampuNames.length > 0 ? item.pengampuNames.join(', ') : '-'}
                    </td>
                    <td className="py-3 px-3 align-top text-right font-mono font-bold text-zinc-900 dark:text-zinc-100">
                      {item.record.target} {item.record.satuan}
                    </td>
                    <td
                      className={`py-3 px-3 align-top text-right font-mono font-bold ${
                        item.isPaguZero
                          ? 'text-zinc-600 dark:text-zinc-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      <div>{formatRupiah(item.record.pagu)}</div>
                      <div className="mt-0.5 text-[10px] font-sans font-normal text-zinc-600 dark:text-zinc-400">
                        Sumber: {item.record.sumberDana || 'DAU'}
                      </div>
                    </td>
                    <td className="py-3 px-2 align-top text-center">
                      <div className="inline-flex items-center justify-center gap-1 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setActiveModalSub({ row: item, mode: 'detail' })}
                          title="Lihat Detail Ringkas"
                          aria-label={`Lihat detail ${item.record.nama}`}
                          className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        {isEditable && (
                          <>
                            <button
                              type="button"
                              onClick={() => setActiveModalSub({ row: item, mode: 'edit' })}
                              title="Edit Sub Kegiatan"
                              aria-label={`Edit ${item.record.nama}`}
                              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-amber-700 hover:bg-amber-800 text-white"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOneClickToggleSubActive(item)}
                              title={
                                !item.isActive
                                  ? 'Aktifkan kembali Sub Kegiatan ini'
                                  : 'Nonaktifkan Sub Kegiatan ini dalam 1 klik'
                              }
                              aria-label={
                                !item.isActive
                                  ? `Aktifkan ${item.record.nama}`
                                  : `Nonaktifkan ${item.record.nama}`
                              }
                              className={`min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg transition-colors ${
                                !item.isActive
                                  ? 'bg-emerald-600/15 hover:bg-emerald-700 text-emerald-700 hover:text-white dark:text-emerald-400 border border-emerald-500/30'
                                  : 'bg-rose-600/15 hover:bg-rose-700 text-rose-700 hover:text-white dark:text-rose-400 border border-rose-500/30'
                              }`}
                            >
                              {!item.isActive ? (
                                <Power className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <PowerOff className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {jenisPohonFilter === 'subkegiatan' && tableViewMode === 'detail' && (
          <table className="w-full text-xs text-left border-collapse table-fixed">
            <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
              <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                <th className="py-3 px-3 font-semibold w-[24%]">
                  Sub Kegiatan &amp; Indikator
                </th>
                <th className="py-3 px-3 font-semibold w-[18%]">
                  Output Sub Kegiatan
                </th>
                <th className="py-3 px-3 font-semibold w-[20%]">
                  Bidang &amp; Pengampu
                </th>
                <th className="py-3 px-3 font-semibold w-[12%] text-right">
                  Target ({tahapan})
                </th>
                <th className="py-3 px-3 font-semibold w-[14%] text-right">
                  Pagu ({tahapan})
                </th>
                <th className="py-3 px-2 font-semibold text-center w-[12%]">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
              {filteredSubRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-600 dark:text-zinc-400">
                    <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                      Tidak ditemukan data Sub Kegiatan yang sesuai filter.
                    </p>
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="mt-3 px-3 py-1.5 rounded-lg bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reset Filter</span>
                    </button>
                  </td>
                </tr>
              ) : (
                filteredSubRows.map((item) => (
                  <tr
                    key={item.record.key}
                    className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition-colors"
                  >
                    {/* Col 1: Sub Kegiatan & Indikator */}
                    <td className="py-3 px-3 align-top break-words whitespace-normal">
                      <div className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                        {item.record.subkegiatanKode}
                      </div>
                      <div className="font-bold text-zinc-900 dark:text-zinc-100 text-xs mt-0.5 leading-snug break-words">
                        {item.record.nama}
                      </div>
                      <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1 leading-snug break-words">
                        Indikator: {item.record.indikator}
                      </div>
                    </td>

                    {/* Col 2: Output Sub Kegiatan */}
                    <td className="py-3 px-3 align-top break-words whitespace-normal text-[11px] leading-snug">
                      <div className="font-medium text-zinc-900 dark:text-zinc-100 break-words">
                        {item.record.outputSubkegiatan}
                      </div>
                      {item.record.catatan && (
                        <div className="mt-1 text-[10px] italic text-amber-800 dark:text-amber-300 break-words">
                          {item.record.catatan}
                        </div>
                      )}
                    </td>

                    {/* Col 3: Bidang & Multi-Pengampu (Pilih Langsung dalam Tabel) */}
                    <td className="py-3 px-3 align-top break-words whitespace-normal text-[11px]">
                      <InlinePengampuPicker
                        selectedBidangId={item.bidangId}
                        selectedNips={item.pengampuNips}
                        bidangList={bidangList}
                        pegawaiList={pegawaiList}
                        isEditable={isEditable}
                        onChange={(nextBidangId, nextNips) =>
                          handleInlineSubPengampuChange(item, nextBidangId, nextNips)
                        }
                      />
                      <div className="mt-2 pt-2 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <label className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 w-12 shrink-0">
                            Tipe:
                          </label>
                          <select
                            disabled={!isEditable}
                            value={item.record.tipeIndikator || 'akumulatif'}
                            onChange={(e) =>
                              handleInlineSubTipeFormulaChange(
                                item,
                                e.target.value as RenaksiTipeIndikator,
                                item.record.formula || 'nilai_tunggal'
                              )
                            }
                            aria-label={`Tipe indikator ${item.record.nama}`}
                            className="w-full text-[10px] py-1 px-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:opacity-60"
                          >
                            <option value="akumulatif">Akumulatif</option>
                            <option value="data_terakhir">Data Terakhir</option>
                            <option value="angka_terbanyak">Angka Terbanyak</option>
                          </select>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <label className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 w-12 shrink-0">
                            Formula:
                          </label>
                          <select
                            disabled={!isEditable}
                            value={item.record.formula || 'nilai_tunggal'}
                            onChange={(e) =>
                              handleInlineSubTipeFormulaChange(
                                item,
                                item.record.tipeIndikator || 'akumulatif',
                                e.target.value as RealisasiFormulaType
                              )
                            }
                            aria-label={`Formula capaian ${item.record.nama}`}
                            className="w-full text-[10px] py-1 px-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:opacity-60"
                          >
                            <option value="nilai_tunggal">Nilai Tunggal</option>
                            <option value="rata_rata_capaian">Rata-rata Capaian</option>
                            <option value="rasio_persentase">Rasio Persentase</option>
                            <option value="khusus_keselarasan">Khusus: Keselarasan</option>
                            <option value="khusus_adm_keuangan">Khusus: Adm Keuangan</option>
                          </select>
                        </div>
                      </div>
                    </td>

                    {/* Col 4: Kolom Tersendiri untuk TARGET + Perbedaan vs Referensi (Renstra / Penetapan) */}
                    <td className="py-3 px-3 align-top text-right break-words whitespace-normal">
                      <div className="font-mono text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
                        {item.record.target}{' '}
                        <span className="font-sans font-semibold text-[11px] text-zinc-600 dark:text-zinc-400">
                          {item.record.satuan}
                        </span>
                      </div>

                      <div className="mt-0.5 space-y-0.5">
                        {item.diffTargetNumeric !== null && item.diffTargetNumeric !== 0 ? (
                          <div
                            className={`text-[10px] font-mono font-bold ${
                              item.diffTargetNumeric > 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {item.diffTargetNumeric > 0
                              ? `+${item.diffTargetNumeric}`
                              : item.diffTargetNumeric}{' '}
                            {item.record.satuan}
                          </div>
                        ) : null}
                        <div className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
                          {item.refLabel}: {item.refTarget} {item.record.satuan}
                        </div>
                      </div>
                    </td>

                    {/* Col 5: Kolom Tersendiri untuk PAGU + Perbedaan vs Referensi (Renstra / Penetapan) */}
                    <td className="py-3 px-3 align-top text-right break-words whitespace-normal">
                      <div
                        className={`font-mono text-xs font-extrabold ${
                          item.isPaguZero
                            ? 'text-zinc-600 dark:text-zinc-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {formatRupiah(item.record.pagu)}
                      </div>

                      <div className="mt-0.5 space-y-0.5">
                        {item.diffPagu !== 0 && (
                          <div
                            className={`text-[10px] font-mono font-bold ${
                              item.diffPagu > 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {item.diffPagu > 0
                              ? `+${formatRupiah(item.diffPagu)}`
                              : formatRupiah(item.diffPagu)}
                          </div>
                        )}
                        <div className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
                          {item.refLabel}: {formatRupiah(item.refPagu)}
                        </div>
                        {isEditable ? (
                          <div className="mt-1 flex items-center justify-end gap-1">
                            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 shrink-0">
                              Sumber:
                            </span>
                            <input
                              key={`${item.record.key}-${item.record.sumberDana || 'DAU'}`}
                              type="text"
                              defaultValue={item.record.sumberDana || 'DAU'}
                              aria-label={`Sumber dana ${item.record.nama}`}
                              placeholder="DAU, PAD"
                              title="Pisahkan beberapa sumber dana dengan koma lalu tekan Enter atau klik di luar"
                              onBlur={(e) =>
                                handleInlineSubSumberDanaChange(
                                  item,
                                  e.target.value
                                )
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  (e.target as HTMLInputElement).blur();
                                }
                              }}
                              className="w-24 text-right text-[10px] font-mono px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200"
                            />
                          </div>
                        ) : (
                          <div className="mt-1 text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
                            Sumber: {item.record.sumberDana || 'DAU'}
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Col 6: Aksi (Detail, Edit, & 1-Klik Nonaktifkan/Aktifkan) */}
                    <td className="py-3 px-2 align-top text-center">
                      <div className="inline-flex items-center justify-center gap-1 flex-wrap">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveModalSub({ row: item, mode: 'detail' })
                          }
                          title="Lihat Detail Ringkas"
                          aria-label={`Lihat detail ${item.record.nama}`}
                          className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        {isEditable && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setActiveModalSub({ row: item, mode: 'edit' })
                              }
                              title="Edit Sub Kegiatan"
                              aria-label={`Edit ${item.record.nama}`}
                              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-amber-700 hover:bg-amber-800 text-white"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOneClickToggleSubActive(item)}
                              title={
                                !item.isActive
                                  ? 'Aktifkan kembali Sub Kegiatan ini'
                                  : 'Nonaktifkan Sub Kegiatan ini dalam 1 klik'
                              }
                              aria-label={
                                !item.isActive
                                  ? `Aktifkan ${item.record.nama}`
                                  : `Nonaktifkan ${item.record.nama}`
                              }
                              className={`min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg transition-colors ${
                                !item.isActive
                                  ? 'bg-emerald-600/15 hover:bg-emerald-700 text-emerald-700 hover:text-white dark:text-emerald-400 border border-emerald-500/30'
                                  : 'bg-rose-600/15 hover:bg-rose-700 text-rose-700 hover:text-white dark:text-rose-400 border border-rose-500/30'
                              }`}
                            >
                              {!item.isActive ? (
                                <Power className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <PowerOff className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {/* LEVEL 2: KEGIATAN WRAP TABLE */}
        {jenisPohonFilter === 'kegiatan' && tableViewMode === 'ringkas' && (
          <table className="w-full text-xs text-left border-collapse table-fixed">
            <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
              <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                <th className="py-3 px-3 font-semibold w-[24%]">Kegiatan</th>
                <th className="py-3 px-3 font-semibold w-[22%]">Indikator</th>
                <th className="py-3 px-3 font-semibold w-[18%]">Pengampu</th>
                <th className="py-3 px-3 font-semibold w-[11%] text-right">Target ({tahapan})</th>
                <th className="py-3 px-3 font-semibold w-[13%] text-right">Pagu ({tahapan})</th>
                <th className="py-3 px-2 font-semibold text-center w-[12%]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
              {filteredKegiatanRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-600 dark:text-zinc-400">
                    Tidak ditemukan data Kegiatan yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredKegiatanRows.map((keg) => (
                  <tr
                    key={keg.id}
                    className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition-colors"
                  >
                    <td className="py-3 px-3 align-top break-words whitespace-normal">
                      <div className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                        {keg.kode}
                      </div>
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                        {keg.nama}
                      </div>
                    </td>
                    <td className="py-3 px-3 align-top break-words whitespace-normal text-zinc-700 dark:text-zinc-300">
                      {keg.indikator}
                    </td>
                    <td className="py-3 px-3 align-top break-words whitespace-normal text-zinc-700 dark:text-zinc-300">
                      {keg.pengampuNames.length > 0 ? keg.pengampuNames.join(', ') : '-'}
                    </td>
                    <td className="py-3 px-3 align-top text-right font-mono font-bold text-zinc-900 dark:text-zinc-100">
                      {keg.targetTahunIni} {keg.satuan}
                    </td>
                    <td
                      className={`py-3 px-3 align-top text-right font-mono font-bold ${
                        keg.isPaguZero
                          ? 'text-zinc-600 dark:text-zinc-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {formatRupiah(keg.paguAktif)}
                    </td>
                    <td className="py-3 px-2 align-top text-center">
                      <div className="inline-flex items-center justify-center gap-1 flex-wrap">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingKegiatanRenja({
                              kegiatan: keg.kegiatan,
                              mode: 'detail',
                            })
                          }
                          title="Lihat Detail Ringkas"
                          aria-label={`Lihat detail ${keg.nama}`}
                          className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        {isEditable && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingKegiatanRenja({
                                  kegiatan: keg.kegiatan,
                                  mode: 'edit',
                                })
                              }
                              title="Edit Target & Pengampu Kegiatan"
                              aria-label={`Edit ${keg.nama}`}
                              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-amber-700 hover:bg-amber-800 text-white"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleOneClickToggleParentMeta(
                                  keg.isActive,
                                  [
                                    {
                                      metaLevel: 'kegiatan',
                                      refId: keg.kode,
                                      currentTarget: keg.targetTahunIni,
                                      renstraTarget: keg.renstraTarget,
                                      currentSatuan: keg.satuan,
                                    },
                                  ],
                                  {
                                    programKodes: [keg.programKode],
                                    includeLevels: {
                                      program: true,
                                      sasaran: true,
                                      tujuan: true,
                                    },
                                  }
                                )
                              }
                              title={
                                !keg.isActive
                                  ? 'Aktifkan Kegiatan ini'
                                  : 'Nonaktifkan Kegiatan ini dalam 1 klik'
                              }
                              aria-label={
                                !keg.isActive
                                  ? `Aktifkan ${keg.nama}`
                                  : `Nonaktifkan ${keg.nama}`
                              }
                              className={`min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg transition-colors ${
                                !keg.isActive
                                  ? 'bg-emerald-600/15 hover:bg-emerald-700 text-emerald-700 hover:text-white dark:text-emerald-400 border border-emerald-500/30'
                                  : 'bg-rose-600/15 hover:bg-rose-700 text-rose-700 hover:text-white dark:text-rose-400 border border-rose-500/30'
                              }`}
                            >
                              {!keg.isActive ? (
                                <Power className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <PowerOff className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {jenisPohonFilter === 'kegiatan' && tableViewMode === 'detail' && (
          <table className="w-full text-xs text-left border-collapse table-fixed">
            <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
              <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                <th className="py-3 px-3 font-semibold w-[24%]">
                  Kegiatan &amp; Indikator Kinerja
                </th>
                <th className="py-3 px-3 font-semibold w-[18%]">
                  Output Kegiatan
                </th>
                <th className="py-3 px-3 font-semibold w-[20%]">
                  Bidang &amp; Pengampu
                </th>
                <th className="py-3 px-3 font-semibold w-[12%] text-right">
                  Target ({tahapan})
                </th>
                <th className="py-3 px-3 font-semibold w-[14%] text-right">
                  Pagu ({tahapan})
                </th>
                <th className="py-3 px-2 font-semibold text-center w-[12%]">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
              {filteredKegiatanRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-600 dark:text-zinc-400">
                    Tidak ditemukan data Kegiatan yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredKegiatanRows.map((keg) => (
                  <tr
                    key={keg.id}
                    className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition-colors"
                  >
                    <td className="py-3 px-3 align-top break-words whitespace-normal">
                      <div className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                        {keg.kode}
                      </div>
                      <div className="font-bold text-zinc-900 dark:text-zinc-100 text-xs mt-0.5 leading-snug break-words">
                        {keg.nama}
                      </div>
                      <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1 break-words">
                        Indikator: {keg.indikator}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-top break-words whitespace-normal text-[11px] leading-snug">
                      <div className="font-medium text-zinc-900 dark:text-zinc-100 break-words">
                        {keg.outputKegiatan}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedKegiatanParentKode(keg.kode);
                          setJenisPohonFilter('subkegiatan');
                        }}
                        className="mt-1.5 text-[10px] font-mono font-semibold text-amber-700 dark:text-amber-400 hover:underline inline-flex items-center gap-1"
                      >
                        <GitFork className="w-3 h-3" />
                        <span>Lihat {keg.subkegiatanCount} Sub Kegiatan</span>
                      </button>
                    </td>

                    <td className="py-3 px-3 align-top break-words whitespace-normal text-[11px]">
                      <InlinePengampuPicker
                        selectedBidangId={keg.bidangId}
                        selectedNips={keg.pengampuNips}
                        bidangList={bidangList}
                        pegawaiList={pegawaiList}
                        isEditable={isEditable}
                        onChange={(nextBidangId, nextNips) =>
                          handleInlineMetaPengampuChange(
                            'kegiatan',
                            keg.kode,
                            keg.targetTahunIni,
                            nextBidangId,
                            nextNips
                          )
                        }
                      />
                      <div className="mt-2 pt-2 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <label className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 w-12 shrink-0">
                            Tipe:
                          </label>
                          <select
                            disabled={!isEditable}
                            value={keg.tipeIndikator || 'akumulatif'}
                            onChange={(e) =>
                              handleInlineMetaTipeFormulaChange(
                                'kegiatan',
                                keg.kode,
                                keg.targetTahunIni,
                                keg.satuan,
                                keg.bidangId,
                                keg.pengampuNips,
                                e.target.value as RenaksiTipeIndikator,
                                keg.formula || 'nilai_tunggal'
                              )
                            }
                            aria-label={`Tipe indikator ${keg.nama}`}
                            className="w-full text-[10px] py-1 px-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:opacity-60"
                          >
                            <option value="akumulatif">Akumulatif</option>
                            <option value="data_terakhir">Data Terakhir</option>
                            <option value="angka_terbanyak">Angka Terbanyak</option>
                          </select>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <label className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 w-12 shrink-0">
                            Formula:
                          </label>
                          <select
                            disabled={!isEditable}
                            value={keg.formula || 'nilai_tunggal'}
                            onChange={(e) =>
                              handleInlineMetaTipeFormulaChange(
                                'kegiatan',
                                keg.kode,
                                keg.targetTahunIni,
                                keg.satuan,
                                keg.bidangId,
                                keg.pengampuNips,
                                keg.tipeIndikator || 'akumulatif',
                                e.target.value as RealisasiFormulaType
                              )
                            }
                            aria-label={`Formula capaian ${keg.nama}`}
                            className="w-full text-[10px] py-1 px-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:opacity-60"
                          >
                            <option value="nilai_tunggal">Nilai Tunggal</option>
                            <option value="rata_rata_capaian">Rata-rata Capaian</option>
                            <option value="rasio_persentase">Rasio Persentase</option>
                            <option value="khusus_keselarasan">Khusus: Keselarasan</option>
                            <option value="khusus_adm_keuangan">Khusus: Adm Keuangan</option>
                          </select>
                        </div>
                      </div>
                    </td>

                    {/* Kolom Tersendiri untuk TARGET Kegiatan + Perbedaan vs Referensi */}
                    <td className="py-3 px-3 align-top text-right break-words whitespace-normal">
                      <div className="font-mono text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
                        {keg.targetTahunIni}{' '}
                        <span className="font-sans font-semibold text-[11px] text-zinc-600 dark:text-zinc-400">
                          {keg.satuan}
                        </span>
                      </div>

                      <div className="mt-0.5 space-y-0.5">
                        {keg.diffTargetNumeric !== null && keg.diffTargetNumeric !== 0 ? (
                          <div
                            className={`text-[10px] font-mono font-bold ${
                              keg.diffTargetNumeric > 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {keg.diffTargetNumeric > 0
                              ? `+${keg.diffTargetNumeric}`
                              : keg.diffTargetNumeric}{' '}
                            {keg.satuan}
                          </div>
                        ) : null}
                        <div className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
                          {keg.refLabel}: {keg.refTarget} {keg.satuan}
                        </div>
                      </div>
                    </td>

                    {/* Kolom Tersendiri untuk PAGU Kegiatan + Perbedaan vs Referensi */}
                    <td className="py-3 px-3 align-top text-right break-words whitespace-normal">
                      <div
                        className={`font-mono text-xs font-extrabold ${
                          keg.isPaguZero
                            ? 'text-zinc-600 dark:text-zinc-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {formatRupiah(keg.paguAktif)}
                      </div>
                      <div className="mt-0.5 space-y-0.5">
                        {keg.diffPagu !== 0 && (
                          <div
                            className={`text-[10px] font-mono font-bold ${
                              keg.diffPagu > 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {keg.diffPagu > 0
                              ? `+${formatRupiah(keg.diffPagu)}`
                              : formatRupiah(keg.diffPagu)}
                          </div>
                        )}
                        <div className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
                          {keg.refLabel}: {formatRupiah(keg.refPagu)}
                        </div>
                      </div>
                    </td>

                    {/* Col 6: Aksi (Detail Ringkas, Edit, & 1-Klik Nonaktifkan/Aktifkan) */}
                    <td className="py-3 px-2 align-top text-center">
                      <div className="inline-flex items-center justify-center gap-1 flex-wrap">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingKegiatanRenja({
                              kegiatan: keg.kegiatan,
                              mode: 'detail',
                            })
                          }
                          title="Lihat Detail Ringkas"
                          aria-label={`Lihat detail ${keg.nama}`}
                          className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        {isEditable && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingKegiatanRenja({
                                  kegiatan: keg.kegiatan,
                                  mode: 'edit',
                                })
                              }
                              title="Edit Target & Pengampu Kegiatan"
                              aria-label={`Edit ${keg.nama}`}
                              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-amber-700 hover:bg-amber-800 text-white"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleOneClickToggleParentMeta(
                                  keg.isActive,
                                  [
                                    {
                                      metaLevel: 'kegiatan',
                                      refId: keg.kode,
                                      currentTarget: keg.targetTahunIni,
                                      renstraTarget: keg.renstraTarget,
                                      currentSatuan: keg.satuan,
                                    },
                                  ],
                                  {
                                    programKodes: [keg.programKode],
                                    includeLevels: {
                                      program: true,
                                      sasaran: true,
                                      tujuan: true,
                                    },
                                  }
                                )
                              }
                              title={
                                !keg.isActive
                                  ? 'Aktifkan Kegiatan ini'
                                  : 'Nonaktifkan Kegiatan ini dalam 1 klik'
                              }
                              aria-label={
                                !keg.isActive
                                  ? `Aktifkan ${keg.nama}`
                                  : `Nonaktifkan ${keg.nama}`
                              }
                              className={`min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg transition-colors ${
                                !keg.isActive
                                  ? 'bg-emerald-600/15 hover:bg-emerald-700 text-emerald-700 hover:text-white dark:text-emerald-400 border border-emerald-500/30'
                                  : 'bg-rose-600/15 hover:bg-rose-700 text-rose-700 hover:text-white dark:text-rose-400 border border-rose-500/30'
                              }`}
                            >
                              {!keg.isActive ? (
                                <Power className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <PowerOff className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {/* LEVEL 3: PROGRAM WRAP TABLE DENGAN KOLOM TERSENDIRI UNTUK TARGET & PAGU */}
        {jenisPohonFilter === 'program' && tableViewMode === 'ringkas' && (
          <table className="w-full text-xs text-left border-collapse table-fixed">
            <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
              <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                <th className="py-3 px-3 font-semibold w-[24%]">Program</th>
                <th className="py-3 px-3 font-semibold w-[22%]">Indikator</th>
                <th className="py-3 px-3 font-semibold w-[18%]">Pengampu</th>
                <th className="py-3 px-3 font-semibold w-[11%] text-right">Target ({tahapan})</th>
                <th className="py-3 px-3 font-semibold w-[13%] text-right">Pagu ({tahapan})</th>
                <th className="py-3 px-2 font-semibold text-center w-[12%]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
              {filteredProgramRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-600 dark:text-zinc-400">
                    Tidak ditemukan data Program yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredProgramRows.map((prog) => (
                  <tr
                    key={prog.kode}
                    className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition-colors"
                  >
                    <td className="py-3 px-3 align-top break-words whitespace-normal">
                      <div className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                        {prog.kode}
                      </div>
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                        {prog.nama}
                      </div>
                    </td>
                    <td className="py-3 px-3 align-top break-words whitespace-normal text-zinc-700 dark:text-zinc-300">
                      {prog.indikatorItems.map((i) => i.nama).join('; ')}
                    </td>
                    <td className="py-3 px-3 align-top break-words whitespace-normal text-zinc-700 dark:text-zinc-300">
                      {prog.pengampuNames.length > 0 ? prog.pengampuNames.join(', ') : '-'}
                    </td>
                    <td className="py-3 px-3 align-top text-right font-mono font-bold text-zinc-900 dark:text-zinc-100">
                      {prog.indikatorItems.map((i) => `${i.target} ${i.satuan}`).join(', ')}
                    </td>
                    <td
                      className={`py-3 px-3 align-top text-right font-mono font-bold ${
                        prog.isPaguZero
                          ? 'text-zinc-600 dark:text-zinc-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {formatRupiah(prog.paguAktif)}
                    </td>
                    <td className="py-3 px-2 align-top text-center">
                      <div className="inline-flex items-center justify-center gap-1 flex-wrap">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProgramRenja({
                              program: prog.program,
                              mode: 'detail',
                            })
                          }
                          title="Lihat Detail Ringkas"
                          aria-label={`Lihat detail ${prog.nama}`}
                          className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        {isEditable && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingProgramRenja({
                                  program: prog.program,
                                  mode: 'edit',
                                })
                              }
                              title="Edit Target & Pengampu Program"
                              aria-label={`Edit ${prog.nama}`}
                              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-amber-700 hover:bg-amber-800 text-white"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleOneClickToggleParentMeta(
                                  prog.isActive,
                                  prog.indikatorItems.map((ind) => ({
                                    metaLevel: 'indikator_program' as const,
                                    refId: ind.id,
                                    currentTarget: ind.target,
                                    renstraTarget: ind.renstraTarget,
                                    currentSatuan: ind.satuan,
                                  })),
                                  {
                                    programKodes: [prog.kode],
                                    includeLevels: {
                                      sasaran: true,
                                      tujuan: true,
                                    },
                                  }
                                )
                              }
                              title={
                                !prog.isActive
                                  ? 'Aktifkan Program ini'
                                  : 'Nonaktifkan Program ini dalam 1 klik'
                              }
                              aria-label={
                                !prog.isActive
                                  ? `Aktifkan ${prog.nama}`
                                  : `Nonaktifkan ${prog.nama}`
                              }
                              className={`min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg transition-colors ${
                                !prog.isActive
                                  ? 'bg-emerald-600/15 hover:bg-emerald-700 text-emerald-700 hover:text-white dark:text-emerald-400 border border-emerald-500/30'
                                  : 'bg-rose-600/15 hover:bg-rose-700 text-rose-700 hover:text-white dark:text-rose-400 border border-rose-500/30'
                              }`}
                            >
                              {!prog.isActive ? (
                                <Power className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <PowerOff className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {jenisPohonFilter === 'program' && tableViewMode === 'detail' && (
          <table className="w-full text-xs text-left border-collapse table-fixed">
            <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
              <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                <th className="py-3 px-3 font-semibold w-[24%]">
                  Program &amp; Outcome
                </th>
                <th className="py-3 px-3 font-semibold w-[32%]">
                  Indikator Outcome &amp; Pengampu
                </th>
                <th className="py-3 px-3 font-semibold w-[18%] text-right">
                  Target Indikator ({tahapan})
                </th>
                <th className="py-3 px-3 font-semibold w-[14%] text-right">
                  Pagu ({tahapan})
                </th>
                <th className="py-3 px-2 font-semibold text-center w-[12%]">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
              {filteredProgramRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-zinc-600 dark:text-zinc-400">
                    Tidak ditemukan data Program yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredProgramRows.map((prog) => (
                  <tr
                    key={prog.kode}
                    className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition-colors"
                  >
                    {/* Col 1: Program & Outcome */}
                    <td className="py-3 px-3 align-top break-words whitespace-normal">
                      <div className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                        Program {prog.kode}
                      </div>
                      <div className="font-bold text-zinc-900 dark:text-zinc-100 text-xs mt-0.5 leading-snug break-words">
                        {prog.nama}
                      </div>
                      <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1 break-words">
                        Outcome: {prog.outcome}
                      </div>
                    </td>

                    {/* Col 2: Rincian Indikator & Multi-Pengampu (Pilih Langsung dalam Tabel) */}
                    <td className="py-3 px-3 align-top break-words whitespace-normal">
                      <div className="space-y-2">
                        {prog.indikatorItems.map((ind, idx) => (
                          <div
                            key={ind.id}
                            className="p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 text-[11px] space-y-1.5"
                          >
                            <div className="font-bold text-zinc-900 dark:text-zinc-100">
                              {idx + 1}. {ind.nama}
                            </div>
                            <InlinePengampuPicker
                              compact
                              selectedBidangId={ind.bidangId}
                              selectedNips={ind.pengampuNips}
                              bidangList={bidangList}
                              pegawaiList={pegawaiList}
                              isEditable={isEditable}
                              onChange={(nextBidangId, nextNips) =>
                                handleInlineMetaPengampuChange(
                                  'indikator_program',
                                  ind.id,
                                  ind.target,
                                  nextBidangId,
                                  nextNips
                                )
                              }
                            />
                            <div className="pt-1.5 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-1">
                              <div className="flex items-center gap-1.5">
                                <label className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 w-12 shrink-0">
                                  Tipe:
                                </label>
                                <select
                                  disabled={!isEditable}
                                  value={ind.tipeIndikator || 'akumulatif'}
                                  onChange={(e) =>
                                    handleInlineMetaTipeFormulaChange(
                                      'indikator_program',
                                      ind.id,
                                      ind.target,
                                      ind.satuan,
                                      ind.bidangId,
                                      ind.pengampuNips,
                                      e.target.value as RenaksiTipeIndikator,
                                      ind.formula || 'nilai_tunggal'
                                    )
                                  }
                                  aria-label={`Tipe indikator ${ind.nama}`}
                                  className="w-full text-[10px] py-1 px-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:opacity-60"
                                >
                                  <option value="akumulatif">Akumulatif</option>
                                  <option value="data_terakhir">Data Terakhir</option>
                                  <option value="angka_terbanyak">Angka Terbanyak</option>
                                </select>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <label className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 w-12 shrink-0">
                                  Formula:
                                </label>
                                <select
                                  disabled={!isEditable}
                                  value={ind.formula || 'nilai_tunggal'}
                                  onChange={(e) =>
                                    handleInlineMetaTipeFormulaChange(
                                      'indikator_program',
                                      ind.id,
                                      ind.target,
                                      ind.satuan,
                                      ind.bidangId,
                                      ind.pengampuNips,
                                      ind.tipeIndikator || 'akumulatif',
                                      e.target.value as RealisasiFormulaType
                                    )
                                  }
                                  aria-label={`Formula capaian ${ind.nama}`}
                                  className="w-full text-[10px] py-1 px-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:opacity-60"
                                >
                                  <option value="nilai_tunggal">Nilai Tunggal</option>
                                  <option value="rata_rata_capaian">Rata-rata Capaian</option>
                                  <option value="rasio_persentase">Rasio Persentase</option>
                                  <option value="khusus_keselarasan">Khusus: Keselarasan</option>
                                  <option value="khusus_adm_keuangan">Khusus: Adm Keuangan</option>
                                </select>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </td>

                    {/* Col 3: Kolom Tersendiri untuk TARGET per Indikator Program + Perbedaan vs Referensi */}
                    <td className="py-3 px-3 align-top text-right break-words whitespace-normal">
                      <div className="space-y-2">
                        {prog.indikatorItems.map((ind, idx) => (
                          <div
                            key={ind.id}
                            className="p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800"
                          >
                            <div className="font-mono text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
                              <span className="text-[10px] text-zinc-600 dark:text-zinc-400 mr-1">#{idx + 1}:</span>
                              {ind.target}{' '}
                              <span className="font-sans font-semibold text-[11px] text-zinc-600 dark:text-zinc-400">
                                {ind.satuan}
                              </span>
                            </div>
                            <div className="mt-0.5 space-y-0.5">
                              {ind.diffTargetNumeric !== null && ind.diffTargetNumeric !== 0 ? (
                                <div
                                  className={`text-[10px] font-mono font-bold ${
                                    ind.diffTargetNumeric > 0
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  {ind.diffTargetNumeric > 0
                                    ? `+${ind.diffTargetNumeric}`
                                    : ind.diffTargetNumeric}{' '}
                                  {ind.satuan}
                                </div>
                              ) : null}
                              <div className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
                                {ind.refLabel}: {ind.refTarget} {ind.satuan}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </td>

                    {/* Col 4: Kolom Tersendiri untuk PAGU Program + Perbedaan vs Referensi */}
                    <td className="py-3 px-3 align-top text-right break-words whitespace-normal">
                      <div
                        className={`font-mono text-xs font-extrabold ${
                          prog.isPaguZero
                            ? 'text-zinc-600 dark:text-zinc-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {formatRupiah(prog.paguAktif)}
                      </div>
                      <div className="mt-0.5 space-y-0.5">
                        {prog.diffPagu !== 0 && (
                          <div
                            className={`text-[10px] font-mono font-bold ${
                              prog.diffPagu > 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {prog.diffPagu > 0
                              ? `+${formatRupiah(prog.diffPagu)}`
                              : formatRupiah(prog.diffPagu)}
                          </div>
                        )}
                        <div className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
                          {prog.refLabel}: {formatRupiah(prog.refPagu)}
                        </div>
                      </div>
                      <div className="text-[10px] text-zinc-600 dark:text-zinc-400 mt-1">
                        {prog.kegiatanCount} Keg · {prog.subkegiatanCount} Sub
                      </div>
                    </td>

                    {/* Col 5: Aksi (Detail Ringkas, Edit, & 1-Klik Nonaktifkan/Aktifkan) */}
                    <td className="py-3 px-2 align-top text-center">
                      <div className="inline-flex items-center justify-center gap-1 flex-wrap">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProgramRenja({
                              program: prog.program,
                              mode: 'detail',
                            })
                          }
                          title="Lihat Detail Ringkas"
                          aria-label={`Lihat detail ${prog.nama}`}
                          className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        {isEditable && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingProgramRenja({
                                  program: prog.program,
                                  mode: 'edit',
                                })
                              }
                              title="Edit Target & Pengampu Program"
                              aria-label={`Edit ${prog.nama}`}
                              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-amber-700 hover:bg-amber-800 text-white"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleOneClickToggleParentMeta(
                                  prog.isActive,
                                  prog.indikatorItems.map((ind) => ({
                                    metaLevel: 'indikator_program' as const,
                                    refId: ind.id,
                                    currentTarget: ind.target,
                                    renstraTarget: ind.renstraTarget,
                                    currentSatuan: ind.satuan,
                                  })),
                                  {
                                    programKodes: [prog.kode],
                                    includeLevels: {
                                      sasaran: true,
                                      tujuan: true,
                                    },
                                  }
                                )
                              }
                              title={
                                !prog.isActive
                                  ? 'Aktifkan Program ini'
                                  : 'Nonaktifkan Program ini dalam 1 klik'
                              }
                              aria-label={
                                !prog.isActive
                                  ? `Aktifkan ${prog.nama}`
                                  : `Nonaktifkan ${prog.nama}`
                              }
                              className={`min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg transition-colors ${
                                !prog.isActive
                                  ? 'bg-emerald-600/15 hover:bg-emerald-700 text-emerald-700 hover:text-white dark:text-emerald-400 border border-emerald-500/30'
                                  : 'bg-rose-600/15 hover:bg-rose-700 text-rose-700 hover:text-white dark:text-rose-400 border border-rose-500/30'
                              }`}
                            >
                              {!prog.isActive ? (
                                <Power className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <PowerOff className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {/* LEVEL 4 & 5: SASARAN (IKU RENSTRA) & TUJUAN WRAP TABLE */}
        {(jenisPohonFilter === 'sasaran' || jenisPohonFilter === 'tujuan') && tableViewMode === 'ringkas' && (
          <table className="w-full text-xs text-left border-collapse table-fixed">
            <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
              <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                <th className="py-3 px-3 font-semibold w-[24%]">
                  {jenisPohonFilter === 'sasaran' ? 'Sasaran Strategis' : 'Tujuan'}
                </th>
                <th className="py-3 px-3 font-semibold w-[22%]">Indikator</th>
                <th className="py-3 px-3 font-semibold w-[18%]">Pengampu</th>
                <th className="py-3 px-3 font-semibold w-[11%] text-right">Target ({tahapan})</th>
                <th className="py-3 px-3 font-semibold w-[13%] text-right">Pagu ({tahapan})</th>
                <th className="py-3 px-2 font-semibold text-center w-[12%]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
              {parentDisplayItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-600 dark:text-zinc-400">
                    Tidak ditemukan data yang sesuai filter.
                  </td>
                </tr>
              ) : (
                parentDisplayItems.map((item) => {
                  const uniquePengampu = Array.from(
                    new Set(item.indikatorItems.flatMap((i) => i.pengampuNames))
                  );
                  return (
                    <tr
                      key={item.kode}
                      className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition-colors"
                    >
                      <td className="py-3 px-3 align-top break-words whitespace-normal">
                        <div className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                          {item.kode}
                        </div>
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                          {item.nama}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top break-words whitespace-normal text-zinc-700 dark:text-zinc-300">
                        {item.indikatorItems.map((i) => i.nama).join('; ')}
                      </td>
                      <td className="py-3 px-3 align-top break-words whitespace-normal text-zinc-700 dark:text-zinc-300">
                        {uniquePengampu.length > 0 ? uniquePengampu.join(', ') : '-'}
                      </td>
                      <td className="py-3 px-3 align-top text-right font-mono font-bold text-zinc-900 dark:text-zinc-100">
                        {item.indikatorItems.map((i) => `${i.target} ${i.satuan}`).join(', ')}
                      </td>
                      <td
                        className={`py-3 px-3 align-top text-right font-mono font-bold ${
                          item.isPaguZero
                            ? 'text-zinc-600 dark:text-zinc-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {formatRupiah(item.paguAktif)}
                      </td>
                      <td className="py-3 px-2 align-top text-center">
                        <div className="inline-flex items-center justify-center gap-1 flex-wrap">
                          <button
                            type="button"
                            onClick={() => item.onOpenModal('detail')}
                            title="Lihat Detail Ringkas"
                            aria-label={`Lihat detail ${item.nama}`}
                            className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          {isEditable && (
                            <>
                              <button
                                type="button"
                                onClick={() => item.onOpenModal('edit')}
                                title="Edit Target & Pengampu"
                                aria-label={`Edit ${item.nama}`}
                                className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-amber-700 hover:bg-amber-800 text-white"
                              >
                                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleOneClickToggleParentMeta(
                                    item.isActive,
                                    item.indikatorItems.map((ind) => ({
                                      metaLevel: item.metaLevel,
                                      refId: ind.id,
                                      currentTarget: ind.target,
                                      renstraTarget: ind.renstraTarget,
                                      currentSatuan: ind.satuan,
                                    })),
                                    item.metaLevel === 'indikator_sasaran'
                                      ? {
                                          programKodes: Array.from(item.linkedProgKodes),
                                          includeLevels: { tujuan: true },
                                        }
                                      : undefined
                                  )
                                }
                                title={
                                  !item.isActive
                                    ? 'Aktifkan kembali item ini'
                                    : 'Nonaktifkan item ini dalam 1 klik'
                                }
                                aria-label={
                                  !item.isActive
                                    ? `Aktifkan ${item.nama}`
                                    : `Nonaktifkan ${item.nama}`
                                }
                                className={`min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg transition-colors ${
                                  !item.isActive
                                    ? 'bg-emerald-600/15 hover:bg-emerald-700 text-emerald-700 hover:text-white dark:text-emerald-400 border border-emerald-500/30'
                                    : 'bg-rose-600/15 hover:bg-rose-700 text-rose-700 hover:text-white dark:text-rose-400 border border-rose-500/30'
                                }`}
                              >
                                {!item.isActive ? (
                                  <Power className="w-3.5 h-3.5" aria-hidden="true" />
                                ) : (
                                  <PowerOff className="w-3.5 h-3.5" aria-hidden="true" />
                                )}
                              </button>
                            </>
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

        {(jenisPohonFilter === 'sasaran' || jenisPohonFilter === 'tujuan') && tableViewMode === 'detail' && (
          <table className="w-full text-xs text-left border-collapse table-fixed">
            <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
              <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                <th className="py-3 px-3 font-semibold w-[24%]">
                  {jenisPohonFilter === 'sasaran'
                    ? 'Sasaran Strategis'
                    : 'Tujuan Perangkat Daerah'}
                </th>
                <th className="py-3 px-3 font-semibold w-[32%]">
                  {jenisPohonFilter === 'sasaran'
                    ? 'Indikator Sasaran / IKU & Pengampu'
                    : 'Indikator Tujuan & Pengampu'}
                </th>
                <th className="py-3 px-3 font-semibold w-[18%] text-right">
                  Target Indikator ({tahapan})
                </th>
                <th className="py-3 px-3 font-semibold w-[14%] text-right">
                  Pagu ({tahapan})
                </th>
                <th className="py-3 px-2 font-semibold text-center w-[12%]">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
              {parentDisplayItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 text-center text-zinc-600 dark:text-zinc-400"
                  >
                    Tidak ditemukan data yang sesuai filter.
                  </td>
                </tr>
              ) : (
                parentDisplayItems.map((item) => (
                  <tr
                    key={item.kode}
                    className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition-colors"
                  >
                    <td className="py-3 px-3 align-top break-words whitespace-normal">
                      <div className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                        {item.kode}
                      </div>
                      <div className="font-bold text-zinc-900 dark:text-zinc-100 text-xs mt-0.5 leading-snug break-words">
                        {item.nama}
                      </div>
                      <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1 break-words">
                        {item.subtitle}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-top break-words whitespace-normal text-[11px] space-y-2">
                      {item.indikatorItems.map((ind, idx) => (
                        <div
                          key={ind.id}
                          className="p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 space-y-1.5"
                        >
                          <div className="font-semibold text-zinc-800 dark:text-zinc-200 break-words">
                            {idx + 1}. {ind.nama}
                          </div>
                          <InlinePengampuPicker
                            compact
                            selectedBidangId={ind.bidangId}
                            selectedNips={ind.pengampuNips}
                            bidangList={bidangList}
                            pegawaiList={pegawaiList}
                            isEditable={isEditable}
                            onChange={(nextBidangId, nextNips) =>
                              handleInlineMetaPengampuChange(
                                item.metaLevel,
                                ind.id,
                                ind.target,
                                nextBidangId,
                                nextNips
                              )
                            }
                          />
                          <div className="pt-1.5 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-1">
                            <div className="flex items-center gap-1.5">
                              <label className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 w-12 shrink-0">
                                Tipe:
                              </label>
                              <select
                                disabled={!isEditable}
                                value={ind.tipeIndikator || 'akumulatif'}
                                onChange={(e) =>
                                  handleInlineMetaTipeFormulaChange(
                                    item.metaLevel,
                                    ind.id,
                                    ind.target,
                                    ind.satuan,
                                    ind.bidangId,
                                    ind.pengampuNips,
                                    e.target.value as RenaksiTipeIndikator,
                                    ind.formula || 'nilai_tunggal'
                                  )
                                }
                                aria-label={`Tipe indikator ${ind.nama}`}
                                className="w-full text-[10px] py-1 px-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:opacity-60"
                              >
                                <option value="akumulatif">Akumulatif</option>
                                <option value="data_terakhir">Data Terakhir</option>
                                <option value="angka_terbanyak">Angka Terbanyak</option>
                              </select>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <label className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 w-12 shrink-0">
                                Formula:
                              </label>
                              <select
                                disabled={!isEditable}
                                value={ind.formula || 'nilai_tunggal'}
                                onChange={(e) =>
                                  handleInlineMetaTipeFormulaChange(
                                    item.metaLevel,
                                    ind.id,
                                    ind.target,
                                    ind.satuan,
                                    ind.bidangId,
                                    ind.pengampuNips,
                                    ind.tipeIndikator || 'akumulatif',
                                    e.target.value as RealisasiFormulaType
                                  )
                                }
                                aria-label={`Formula capaian ${ind.nama}`}
                                className="w-full text-[10px] py-1 px-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:opacity-60"
                              >
                                <option value="nilai_tunggal">Nilai Tunggal</option>
                                <option value="rata_rata_capaian">Rata-rata Capaian</option>
                                <option value="rasio_persentase">Rasio Persentase</option>
                                <option value="khusus_keselarasan">Khusus: Keselarasan</option>
                                <option value="khusus_adm_keuangan">Khusus: Adm Keuangan</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      ))}
                    </td>

                    <td className="py-3 px-3 align-top text-right break-words whitespace-normal">
                      <div className="space-y-2">
                        {item.indikatorItems.map((ind) => (
                          <div
                            key={ind.id}
                            className="pb-1.5 border-b last:border-b-0 border-zinc-200/70 dark:border-zinc-800/70"
                          >
                            <div className="font-mono text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
                              {ind.target}{' '}
                              <span className="font-sans font-semibold text-[11px] text-zinc-600 dark:text-zinc-400">
                                {ind.satuan}
                              </span>
                            </div>
                            <div className="mt-0.5 space-y-0.5">
                              {ind.diffTargetNumeric !== null &&
                                ind.diffTargetNumeric !== 0 && (
                                  <div
                                    className={`text-[10px] font-mono font-bold ${
                                      ind.diffTargetNumeric > 0
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : 'text-rose-600 dark:text-rose-400'
                                    }`}
                                  >
                                    {ind.diffTargetNumeric > 0
                                      ? `+${ind.diffTargetNumeric}`
                                      : ind.diffTargetNumeric}{' '}
                                    {ind.satuan}
                                  </div>
                                )}
                              <div className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
                                {ind.refLabel}: {ind.refTarget} {ind.satuan}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-top text-right break-words whitespace-normal">
                      <div
                        className={`font-mono text-xs font-extrabold ${
                          item.isPaguZero
                            ? 'text-zinc-600 dark:text-zinc-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {formatRupiah(item.paguAktif)}
                      </div>
                      <div className="mt-0.5 space-y-0.5">
                        {item.diffPagu !== 0 && (
                          <div
                            className={`text-[10px] font-mono font-bold ${
                              item.diffPagu > 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {item.diffPagu > 0
                              ? `+${formatRupiah(item.diffPagu)}`
                              : formatRupiah(item.diffPagu)}
                          </div>
                        )}
                        <div className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
                          {item.refLabel}: {formatRupiah(item.refPagu)}
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-2 align-top text-center">
                      <div className="inline-flex items-center justify-center gap-1 flex-wrap">
                        <button
                          type="button"
                          onClick={() => item.onOpenModal('detail')}
                          title="Lihat Detail Ringkas"
                          aria-label={`Lihat detail ${item.nama}`}
                          className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        {isEditable && (
                          <>
                            <button
                              type="button"
                              onClick={() => item.onOpenModal('edit')}
                              title="Edit Target & Pengampu"
                              aria-label={`Edit ${item.nama}`}
                              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-amber-700 hover:bg-amber-800 text-white"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleOneClickToggleParentMeta(
                                  item.isActive,
                                  item.indikatorItems.map((ind) => ({
                                    metaLevel: item.metaLevel,
                                    refId: ind.id,
                                    currentTarget: ind.target,
                                    renstraTarget: ind.renstraTarget,
                                    currentSatuan: ind.satuan,
                                  })),
                                  item.metaLevel === 'indikator_sasaran'
                                    ? {
                                        programKodes: Array.from(item.linkedProgKodes),
                                        includeLevels: { tujuan: true },
                                      }
                                    : undefined
                                )
                              }
                              title={
                                !item.isActive
                                  ? 'Aktifkan kembali item ini'
                                  : 'Nonaktifkan item ini dalam 1 klik'
                              }
                              aria-label={
                                !item.isActive
                                  ? `Aktifkan ${item.nama}`
                                  : `Nonaktifkan ${item.nama}`
                              }
                              className={`min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg transition-colors ${
                                !item.isActive
                                  ? 'bg-emerald-600/15 hover:bg-emerald-700 text-emerald-700 hover:text-white dark:text-emerald-400 border border-emerald-500/30'
                                  : 'bg-rose-600/15 hover:bg-rose-700 text-rose-700 hover:text-white dark:text-rose-400 border border-rose-500/30'
                              }`}
                            >
                              {!item.isActive ? (
                                <Power className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <PowerOff className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal Detail Ringkas / Edit Renja Subkegiatan */}
      {activeModalSub && (
        <RenjaDetailModal
          tahapan={tahapan}
          record={activeModalSub.row.record}
          penetapanReferenceRecord={activeModalSub.row.penetapanRecord}
          renstraReference={{
            target: activeModalSub.row.renstraTarget,
            pagu: activeModalSub.row.renstraPagu,
          }}
          parentKegiatanNama={activeModalSub.row.kegiatanNama}
          parentProgramNama={activeModalSub.row.programNama}
          selectedYear={selectedYear}
          bidangList={bidangList}
          pegawaiList={pegawaiList}
          isEditable={isEditable}
          initialViewMode={activeModalSub.mode}
          onClose={() => setActiveModalSub(null)}
          onSaveRecord={handleModalSaveSubRecord}
        />
      )}

      {/* Modal Detail Ringkas / Edit Target & Multi-Pengampu Kegiatan pada Renja */}
      {editingKegiatanRenja && (
        <RenjaIndikatorParentModal
          mode="kegiatan"
          tahapan={tahapan}
          selectedYear={selectedYear}
          kegiatan={editingKegiatanRenja.kegiatan}
          metaMap={activeMetaMap}
          penetapanMetaMap={penetapanMetaMap}
          bidangList={bidangList}
          pegawaiList={pegawaiList}
          isEditable={isEditable}
          initialViewMode={editingKegiatanRenja.mode}
          onSaveMetaBatch={onSaveRenjaMetaBatch}
          onClose={() => setEditingKegiatanRenja(null)}
        />
      )}

      {/* Modal Detail Ringkas / Edit Target & Multi-Pengampu per Indikator Program pada Renja */}
      {editingProgramRenja && (
        <RenjaIndikatorParentModal
          mode="program"
          tahapan={tahapan}
          selectedYear={selectedYear}
          program={editingProgramRenja.program}
          metaMap={activeMetaMap}
          penetapanMetaMap={penetapanMetaMap}
          bidangList={bidangList}
          pegawaiList={pegawaiList}
          isEditable={isEditable}
          initialViewMode={editingProgramRenja.mode}
          onSaveMetaBatch={onSaveRenjaMetaBatch}
          onClose={() => setEditingProgramRenja(null)}
        />
      )}

      {/* Modal Detail Ringkas / Edit Target & Multi-Pengampu Sasaran (IKU) pada Renja */}
      {editingSasaranRenja && (
        <RenjaIndikatorParentModal
          mode="sasaran"
          tahapan={tahapan}
          selectedYear={selectedYear}
          sasaran={editingSasaranRenja.sasaran}
          metaMap={activeMetaMap}
          penetapanMetaMap={penetapanMetaMap}
          bidangList={bidangList}
          pegawaiList={pegawaiList}
          isEditable={isEditable}
          initialViewMode={editingSasaranRenja.mode}
          onSaveMetaBatch={onSaveRenjaMetaBatch}
          onClose={() => setEditingSasaranRenja(null)}
        />
      )}

      {/* Modal Detail Ringkas / Edit Target & Multi-Pengampu Tujuan pada Renja */}
      {editingTujuanRenja && (
        <RenjaIndikatorParentModal
          mode="tujuan"
          tahapan={tahapan}
          selectedYear={selectedYear}
          tujuan={editingTujuanRenja.tujuan}
          metaMap={activeMetaMap}
          penetapanMetaMap={penetapanMetaMap}
          bidangList={bidangList}
          pegawaiList={pegawaiList}
          isEditable={isEditable}
          initialViewMode={editingTujuanRenja.mode}
          onSaveMetaBatch={onSaveRenjaMetaBatch}
          onClose={() => setEditingTujuanRenja(null)}
        />
      )}

      {/* Modal Tambah / Aktifkan Sub Kegiatan dari Katalog Renstra */}
      {isAddFromRenstraOpen && (
        <RenjaAddFromRenstraModal
          tahapan={tahapan}
          selectedYear={selectedYear}
          programs={programs}
          renjaState={renjaState}
          bidangList={bidangList}
          pegawaiList={pegawaiList}
          onSaveRecord={onSaveRenjaRecord}
          onClose={() => setIsAddFromRenstraOpen(false)}
        />
      )}

      {/* Modal Reset / Sinkronisasi Data Renja */}
      {isResetRenjaModalOpen && (
        <ModalPortal
          onClose={() => {
            setPendingResetAction(null);
            setIsResetRenjaModalOpen(false);
          }}
          maxWidthClass="max-w-lg"
          ariaLabelledBy="reset-renja-title"
        >
          <div className="px-5 py-4 bg-zinc-900 text-white flex items-center justify-between border-b border-zinc-800 shrink-0">
            <div className="flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <h3 id="reset-renja-title" className="font-bold text-sm">
                Reset &amp; Sinkronisasi Data Renja ({selectedYear})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setPendingResetAction(null);
                setIsResetRenjaModalOpen(false);
              }}
              className="text-zinc-400 hover:text-white"
            >
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="p-5 space-y-3 text-xs">
            <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-bold text-zinc-900 dark:text-zinc-100">
                  1. Salin Renja Penetapan {selectedYear} ke Perubahan {selectedYear}
                </div>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                  Menyamakan target, pagu, dan pengampu Perubahan dengan Penetapan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCopyPenetapanToPerubahanYear(selectedYear);
                  setIsResetRenjaModalOpen(false);
                }}
                className="px-3.5 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold shrink-0 inline-flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Salin</span>
              </button>
            </div>

            <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-bold text-zinc-900 dark:text-zinc-100">
                  2. Tarik Target &amp; Pagu Renstra {selectedYear} ke Renja {tahapan}
                </div>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                  Mengisi target dan pagu dari proyeksi Renstra (pengampu tetap seperti saat ini).
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onPullFromRenstraYear(tahapan, selectedYear);
                  setIsResetRenjaModalOpen(false);
                }}
                className="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold shrink-0 inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tarik Renstra</span>
              </button>
            </div>

            <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-rose-700 dark:text-rose-300">
                    3. Kosongkan (Set Rp 0 &amp; Kosongkan Pengampu) Renja {tahapan} {selectedYear}
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                    Mengatur target, pagu, bidang, dan pengampu pada Renja {tahapan} {selectedYear} kembali kosong/0.
                  </p>
                </div>
                {pendingResetAction !== 'clear_tahapan' && (
                  <button
                    type="button"
                    onClick={() => setPendingResetAction('clear_tahapan')}
                    className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold shrink-0 inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Kosongkan {tahapan}</span>
                  </button>
                )}
              </div>
              {pendingResetAction === 'clear_tahapan' && (
                <div className="pt-2.5 border-t border-rose-200 dark:border-rose-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-rose-800 dark:text-rose-200">
                    Yakin kosongkan seluruh Renja {tahapan} {selectedYear}?
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPendingResetAction(null)}
                      className="px-3 py-1.5 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-semibold"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClearTahapanYear(tahapan, selectedYear);
                        setPendingResetAction(null);
                        setIsResetRenjaModalOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-bold inline-flex items-center gap-1"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ya, Kosongkan</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-rose-700 dark:text-rose-300">
                    4. Reset Seluruh Tahun (2025-2030) ke Kondisi Awal
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                    Mengosongkan seluruh tahun Renja Penetapan dan Perubahan ke 0.
                  </p>
                </div>
                {pendingResetAction !== 'reset_all' && (
                  <button
                    type="button"
                    onClick={() => setPendingResetAction('reset_all')}
                    className="px-3.5 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-semibold shrink-0 inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset Semua</span>
                  </button>
                )}
              </div>
              {pendingResetAction === 'reset_all' && (
                <div className="pt-2.5 border-t border-rose-200 dark:border-rose-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-rose-800 dark:text-rose-200">
                    Tindakan permanen: yakin reset SEMUA tahun Renja?
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPendingResetAction(null)}
                      className="px-3 py-1.5 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-semibold"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onResetRenjaAll();
                        setPendingResetAction(null);
                        setIsResetRenjaModalOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-800 hover:bg-rose-900 text-white font-bold inline-flex items-center gap-1"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ya, Reset Semua</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="px-5 py-3 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex justify-end shrink-0">
            <button
              type="button"
              onClick={() => {
                setPendingResetAction(null);
                setIsResetRenjaModalOpen(false);
              }}
              className="px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-semibold"
            >
              Tutup
            </button>
          </div>
        </ModalPortal>
      )}

      {isImportTargetPaguOpen && (
        <ImportRenjaTargetPaguModal
          isOpen={isImportTargetPaguOpen}
          onClose={() => setIsImportTargetPaguOpen(false)}
          year={selectedYear}
          tahapan={tahapan}
          tujuans={tujuans}
          programs={programs}
          renjaState={renjaState}
          onConfirmImport={(updatedSubs, updatedMetas) => {
            if (updatedSubs.length > 0) {
              saveRecordsBatch(updatedSubs);
            }
            if (updatedMetas.length > 0) {
              onSaveRenjaMetaBatch(tahapan, updatedMetas);
            }
            setIsImportTargetPaguOpen(false);
          }}
        />
      )}
    </div>
  );
};
