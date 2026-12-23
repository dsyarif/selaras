/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Building2,
  GitFork,
  Lock,
  Edit3,
  Eye,
  CalendarCheck,
  TrendingUp,
  Wallet,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Trash2,
  RotateCcw,
  Save,
  X,
  Clock,
  Check,
  Download,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import {
  AngkasDatabaseState,
  RealisasiAnggaranBulanRecord,
  RealisasiBelanjaItem,
  RealisasiDatabaseState,
  RealisasiFormulaType,
  RealisasiKinerjaRecord,
  RealisasiRasioPeriodInput,
  RealisasiSubMenuTab,
  RenaksiDatabaseState,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
  RenstraTujuan,
} from '../types/renstra';

type QuarterlyNullableTuple = [
  number | null,
  number | null,
  number | null,
  number | null,
];
import { MasterBidang, MasterPegawai } from '../types/master';
import { formatRupiah } from '../utils/cascadingRenstraData';
import { TIPE_INDIKATOR_LABELS } from '../utils/renaksiData';
import {
  ComputedRealisasiRow,
  FORMULA_SHORT_LABELS,
  computeAllRealisasiRows,
  makeRealisasiKey,
  roundClean,
} from '../utils/realisasiData';
import { formatAuditStamp } from '../utils/auditTrail';
import { downloadXlsxFile } from '../utils/xlsxGenerator';
import {
  buildRealisasiAnggaranExportSheets,
  buildRealisasiKinerjaExportSheets,
} from '../utils/excelExportData';
import {
  MONTH_NAMES_ID,
  aggregateRealisasiAnggaran,
  getMonthLabel,
  makeRealisasiAnggaranBulanKey,
  parseRealisasiAnggaranFile,
} from '../utils/realisasiAnggaranData';
import { matchesBidangFilter } from '../utils/masterData';
import { RealisasiKinerjaModal } from './RealisasiKinerjaModal';
import { SearchablePengampuFilter } from './RenjaView';
import { ModalPortal } from './ModalPortal';
import { SortableTh } from './SortableTh';
import {
  SortDirection,
  sortRowsByAccessor,
  useTableSort,
} from '../utils/tableSort';

interface RealisasiViewProps {
  lockedMode?: RealisasiSubMenuTab;
  defaultTw?: 1 | 2 | 3 | 4;
  tahapan: RenjaTahapanType;
  onChangeTahapan: (tahapan: RenjaTahapanType) => void;
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  renaksiState: RenaksiDatabaseState;
  angkasState: AngkasDatabaseState;
  realisasiState: RealisasiDatabaseState;
  selectedYear: number;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  isEditable?: boolean;
  twAktif?: [boolean, boolean, boolean, boolean];
  onOpenPeriodeSettings?: () => void;
  onSaveRealisasiKinerja: (
    tahapan: RenjaTahapanType,
    record: RealisasiKinerjaRecord
  ) => void;
  onSaveRealisasiAnggaranBulan?: (
    record: RealisasiAnggaranBulanRecord
  ) => void;
  onDeleteRealisasiAnggaranBulan?: (year: number, month: number) => void;
  onResetRealisasiAnggaranYear?: (year: number) => void;
  onCopyRealisasiKinerjaPenetapanToPerubahanYear: (year: number) => void;
  onSwitchToRenja: () => void;
}

type PohonLevelFilter =
  | 'subkegiatan'
  | 'kegiatan'
  | 'program'
  | 'sasaran'
  | 'tujuan';
type TriwulanDisplayMode = 'sd_tw' | 'murni_tw';
type CapaianTwFilterType = 'tahunan' | 1 | 2 | 3 | 4;

function getCapaianBadgeClass(cap: number | null): string {
  if (cap === null) {
    return 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700';
  }
  if (cap >= 100) {
    return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30';
  }
  if (cap >= 70) {
    return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30';
  }
  return 'bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30';
}

function getFormulaBadgeClass(formula: RealisasiFormulaType): string {
  if (formula === 'khusus_keselarasan' || formula === 'khusus_adm_keuangan') {
    return 'bg-amber-700 text-white';
  }
  if (formula === 'rata_rata_capaian') {
    return 'bg-zinc-800 dark:bg-zinc-200 text-white dark:text-zinc-900';
  }
  if (formula === 'rasio_persentase') {
    return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30';
  }
  return 'bg-stone-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200';
}

export const RealisasiView: React.FC<RealisasiViewProps> = ({
  lockedMode,
  defaultTw = 1,
  tahapan,
  onChangeTahapan,
  tujuans = [],
  programs,
  renjaState,
  renaksiState,
  angkasState,
  realisasiState,
  selectedYear,
  bidangList,
  pegawaiList,
  isEditable = true,
  twAktif = [true, true, true, true],
  onOpenPeriodeSettings,
  onSaveRealisasiKinerja,
  onSaveRealisasiAnggaranBulan,
  onDeleteRealisasiAnggaranBulan,
  onResetRealisasiAnggaranYear,
  onCopyRealisasiKinerjaPenetapanToPerubahanYear,
  onSwitchToRenja,
}) => {
  const [internalSubMenu, setInternalSubMenu] = useState<RealisasiSubMenuTab>(
    lockedMode || 'kinerja'
  );
  const subMenu: RealisasiSubMenuTab = lockedMode || internalSubMenu;
  const setSubMenu = setInternalSubMenu;
  const [levelFilter, setLevelFilter] =
    useState<PohonLevelFilter>('subkegiatan');
  const [tableViewMode, setTableViewMode] = useState<'ringkas' | 'detail'>('ringkas');

  // State untuk Realisasi Anggaran & Realisasi Belanja
  const [importYear, setImportYear] = useState<number>(selectedYear);
  const [importMonth, setImportMonth] = useState<number>(1);
  const [anggaranMonthFilter, setAnggaranMonthFilter] = useState<'all' | number>('all');
  const [anggaranViewTab, setAnggaranViewTab] = useState<'anggaran' | 'rekening' | 'belanja'>('anggaran');
  const [anggaranTwFilter, setAnggaranTwFilter] = useState<CapaianTwFilterType>(defaultTw);
  const [anggaranBidangFilter, setAnggaranBidangFilter] = useState<string>('all');
  const [selectedRekeningFilter, setSelectedRekeningFilter] = useState<string | null>(null);
  const [selectedSubkegiatanFilter, setSelectedSubkegiatanFilter] = useState<{
    kode: string;
    nama: string;
  } | null>(null);
  const [anggaranSearch, setAnggaranSearch] = useState<string>('');
  const [anggaranImportStatus, setAnggaranImportStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isImportingAnggaran, setIsImportingAnggaran] = useState<boolean>(false);
  const [editingBelanjaItem, setEditingBelanjaItem] = useState<RealisasiBelanjaItem | null>(null);
  const [confirmResetAnggaran, setConfirmResetAnggaran] = useState<
    { mode: 'month'; year: number; month: number } | { mode: 'year'; year: number } | null
  >(null);
  const anggaranFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!anggaranImportStatus) return;
    const timer = window.setTimeout(() => {
      setAnggaranImportStatus(null);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [anggaranImportStatus]);
  const [displayMode, setDisplayMode] = useState<TriwulanDisplayMode>('sd_tw');
  const [capaianTwFilter, setCapaianTwFilter] = useState<CapaianTwFilterType>(defaultTw);
  const [twUserTouched, setTwUserTouched] = useState<boolean>(false);

  useEffect(() => {
    if (!twUserTouched) {
      setCapaianTwFilter(defaultTw);
      setAnggaranTwFilter(defaultTw);
    }
  }, [defaultTw, twUserTouched]);
  const [selectedPengampuFilter, setSelectedPengampuFilter] = useState<string>('all');
  const [selectedBidangFilter, setSelectedBidangFilter] =
    useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [onlyUnfilled, setOnlyUnfilled] = useState<boolean>(false);
  const [groupByParent, setGroupByParent] = useState<boolean>(true);
  const [collapsedParents, setCollapsedParents] = useState<Record<string, boolean>>({});

  const [activeModal, setActiveModal] = useState<{
    nodeKey: string;
    mode: 'detail' | 'edit';
  } | null>(null);

  const [realNilaiDrafts, setRealNilaiDrafts] = useState<
    Record<string, [string, string, string, string]>
  >({});
  const [realRasioDrafts, setRealRasioDrafts] = useState<
    Record<string, { pembilang: string; penyebut: string }[]>
  >({});
  const [savedRealRowKey, setSavedRealRowKey] = useState<string | null>(null);

  const parseNullableRealInput = (raw: string): number | null => {
    const trimmed = raw.trim().replace(',', '.');
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  };

  const triggerSavedRealRow = (rowKey: string) => {
    setSavedRealRowKey(rowKey);
    window.setTimeout(() => {
      setSavedRealRowKey((cur) => (cur === rowKey ? null : cur));
    }, 1500);
  };

  const getRealNilaiDraft = (
    row: ComputedRealisasiRow,
    slotIndex: 0 | 1 | 2 | 3
  ): string => {
    const draft = realNilaiDrafts[row.key];
    if (draft && draft[slotIndex] !== undefined) return draft[slotIndex];
    const stored =
      row.existingRecord?.nilaiTunggalTw?.[slotIndex] ?? row.realTw[slotIndex];
    return stored === null || stored === undefined ? '' : String(stored);
  };

  const setRealNilaiDraftVal = (
    row: ComputedRealisasiRow,
    slotIndex: 0 | 1 | 2 | 3,
    val: string
  ) => {
    setRealNilaiDrafts((prev) => {
      const existing = prev[row.key];
      const src = row.existingRecord?.nilaiTunggalTw || row.realTw;
      const base: [string, string, string, string] = existing
        ? [...existing]
        : ([0, 1, 2, 3].map((idx) =>
            src[idx] === null || src[idx] === undefined ? '' : String(src[idx])
          ) as [string, string, string, string]);
      base[slotIndex] = val;
      return { ...prev, [row.key]: base };
    });
  };

  const clearRealNilaiDraft = (rowKey: string) => {
    setRealNilaiDrafts((prev) => {
      if (!prev[rowKey]) return prev;
      const copy = { ...prev };
      delete copy[rowKey];
      return copy;
    });
  };

  const commitInlineRealNilai = (
    row: ComputedRealisasiRow,
    slotIndex: 0 | 1 | 2 | 3,
    rawVal: string
  ) => {
    const existing = row.existingRecord;
    const src: QuarterlyNullableTuple = existing?.nilaiTunggalTw
      ? [
          existing.nilaiTunggalTw[0] ?? null,
          existing.nilaiTunggalTw[1] ?? null,
          existing.nilaiTunggalTw[2] ?? null,
          existing.nilaiTunggalTw[3] ?? null,
        ]
      : [
          row.realTw[0] ?? null,
          row.realTw[1] ?? null,
          row.realTw[2] ?? null,
          row.realTw[3] ?? null,
        ];
    const parsedVal = parseNullableRealInput(rawVal);
    if (parsedVal !== src[slotIndex]) {
      const nextTuple: QuarterlyNullableTuple = [...src];
      nextTuple[slotIndex] = parsedVal;
      const key = makeRealisasiKey(selectedYear, row.level, row.refId);
      const record: RealisasiKinerjaRecord = {
        ...(existing || {}),
        key,
        year: selectedYear,
        level: row.level,
        refId: row.refId,
        formula: row.formula,
        nilaiTunggalTw: nextTuple,
      };
      onSaveRealisasiKinerja(tahapan, record);
      triggerSavedRealRow(row.key);
    }
    clearRealNilaiDraft(row.key);
  };

  const getRealRasioDraft = (
    row: ComputedRealisasiRow,
    slotIndex: 0 | 1 | 2 | 3
  ): { pembilang: string; penyebut: string } => {
    const draft = realRasioDrafts[row.key];
    if (draft && draft[slotIndex]) return draft[slotIndex];
    const stored = row.existingRecord?.rasioTw?.[slotIndex];
    return {
      pembilang:
        stored?.pembilang === null || stored?.pembilang === undefined
          ? ''
          : String(stored.pembilang),
      penyebut:
        stored?.penyebut === null || stored?.penyebut === undefined
          ? ''
          : String(stored.penyebut),
    };
  };

  const setRealRasioDraftVal = (
    row: ComputedRealisasiRow,
    slotIndex: 0 | 1 | 2 | 3,
    field: 'pembilang' | 'penyebut',
    val: string
  ) => {
    setRealRasioDrafts((prev) => {
      const existingDraft = prev[row.key];
      const srcRasio = row.existingRecord?.rasioTw || [];
      const base = existingDraft
        ? existingDraft.map((item) => ({ ...item }))
        : [0, 1, 2, 3].map((idx) => ({
            pembilang:
              srcRasio[idx]?.pembilang === null ||
              srcRasio[idx]?.pembilang === undefined
                ? ''
                : String(srcRasio[idx].pembilang),
            penyebut:
              srcRasio[idx]?.penyebut === null ||
              srcRasio[idx]?.penyebut === undefined
                ? ''
                : String(srcRasio[idx].penyebut),
          }));
      base[slotIndex] = { ...base[slotIndex], [field]: val };
      return { ...prev, [row.key]: base };
    });
  };

  const clearRealRasioDraft = (rowKey: string) => {
    setRealRasioDrafts((prev) => {
      if (!prev[rowKey]) return prev;
      const copy = { ...prev };
      delete copy[rowKey];
      return copy;
    });
  };

  const commitInlineRealRasio = (
    row: ComputedRealisasiRow,
    slotIndex: 0 | 1 | 2 | 3,
    field: 'pembilang' | 'penyebut',
    rawVal: string
  ) => {
    const existing = row.existingRecord;
    const baseRasio: RealisasiRasioPeriodInput[] = [0, 1, 2, 3].map((idx) => ({
      pembilang: existing?.rasioTw?.[idx]?.pembilang ?? null,
      penyebut: existing?.rasioTw?.[idx]?.penyebut ?? null,
    }));
    const parsedVal = parseNullableRealInput(rawVal);
    if (parsedVal !== baseRasio[slotIndex][field]) {
      baseRasio[slotIndex] = { ...baseRasio[slotIndex], [field]: parsedVal };
      const key = makeRealisasiKey(selectedYear, row.level, row.refId);
      const record: RealisasiKinerjaRecord = {
        ...(existing || {}),
        key,
        year: selectedYear,
        level: row.level,
        refId: row.refId,
        formula: 'rasio_persentase',
        rasioLabelPembilang:
          existing?.rasioLabelPembilang ||
          row.defaultRasioPembilang ||
          'Pembilang',
        rasioLabelPenyebut:
          existing?.rasioLabelPenyebut ||
          row.defaultRasioPenyebut ||
          'Penyebut',
        rasioPengali: existing?.rasioPengali ?? 100,
        rasioModeSdTw:
          existing?.rasioModeSdTw || 'kumulatif_pembilang_penyebut',
        rasioTw: baseRasio,
      };
      onSaveRealisasiKinerja(tahapan, record);
      triggerSavedRealRow(row.key);
    }
    clearRealRasioDraft(row.key);
  };

  const renderInlineRealCell = (
    row: ComputedRealisasiRow,
    qIdx: number,
    rVal: number | null
  ) => {
    const slotIndex = qIdx as 0 | 1 | 2 | 3;
    const twUnlocked = isEditable && Boolean(twAktif[slotIndex]);
    const isAutoRollup =
      row.formula === 'rata_rata_capaian' ||
      row.formula === 'khusus_adm_keuangan' ||
      row.formula === 'khusus_keselarasan';
    if (isAutoRollup) {
      return (
        <div className="font-mono font-bold text-zinc-900 dark:text-zinc-100">
          {rVal !== null ? rVal : '-'}
          <div className="text-[9px] font-sans font-normal text-zinc-400">
            Otomatis
          </div>
        </div>
      );
    }
    if (row.formula === 'rasio_persentase') {
      const rDraft = getRealRasioDraft(row, slotIndex);
      return (
        <div className="space-y-0.5 max-w-[88px] mx-auto">
          <div className="flex items-center gap-0.5 justify-center">
            <input
              type="text"
              inputMode="decimal"
              disabled={!twUnlocked}
              value={rDraft.pembilang}
              placeholder="P"
              aria-label={`Pembilang TW ${qIdx + 1} ${row.indikator}`}
              onChange={(e) =>
                setRealRasioDraftVal(row, slotIndex, 'pembilang', e.target.value)
              }
              onBlur={(e) =>
                commitInlineRealRasio(row, slotIndex, 'pembilang', e.target.value)
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  (e.target as HTMLInputElement).blur();
                } else if (e.key === 'Escape') {
                  clearRealRasioDraft(row.key);
                  (e.target as HTMLInputElement).blur();
                }
              }}
              className="w-9 px-1 py-0.5 text-center font-mono font-bold text-[11px] rounded border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 disabled:opacity-45"
            />
            <span className="text-zinc-400 text-[10px]">/</span>
            <input
              type="text"
              inputMode="decimal"
              disabled={!twUnlocked}
              value={rDraft.penyebut}
              placeholder="Q"
              aria-label={`Penyebut TW ${qIdx + 1} ${row.indikator}`}
              onChange={(e) =>
                setRealRasioDraftVal(row, slotIndex, 'penyebut', e.target.value)
              }
              onBlur={(e) =>
                commitInlineRealRasio(row, slotIndex, 'penyebut', e.target.value)
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  (e.target as HTMLInputElement).blur();
                } else if (e.key === 'Escape') {
                  clearRealRasioDraft(row.key);
                  (e.target as HTMLInputElement).blur();
                }
              }}
              className="w-9 px-1 py-0.5 text-center font-mono font-bold text-[11px] rounded border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 disabled:opacity-45"
            />
          </div>
          <div className="text-[10px] font-mono text-amber-700 dark:text-amber-400">
            {rVal !== null ? `${rVal}%` : '-'}
          </div>
        </div>
      );
    }

    const murniVal = row.realTw[slotIndex];
    const showSdHint =
      displayMode === 'sd_tw' &&
      rVal !== null &&
      murniVal !== null &&
      rVal !== murniVal;
    return (
      <div className="space-y-0.5">
        <input
          type="text"
          inputMode="decimal"
          disabled={!twUnlocked}
          value={getRealNilaiDraft(row, slotIndex)}
          placeholder="-"
          title={
            twUnlocked
              ? `Input langsung realisasi TW ${qIdx + 1} (Enter/keluar kolom untuk simpan)`
              : `TW ${qIdx + 1} terkunci`
          }
          aria-label={`Realisasi TW ${qIdx + 1} untuk ${row.indikator}`}
          onChange={(e) => setRealNilaiDraftVal(row, slotIndex, e.target.value)}
          onBlur={(e) => commitInlineRealNilai(row, slotIndex, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              (e.target as HTMLInputElement).blur();
            } else if (e.key === 'Escape') {
              clearRealNilaiDraft(row.key);
              (e.target as HTMLInputElement).blur();
            }
          }}
          className="w-full max-w-[74px] mx-auto block px-1.5 py-1 text-center font-mono font-bold text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 disabled:opacity-45 focus:outline-none focus:ring-2 focus:ring-amber-600"
        />
        {showSdHint && (
          <div className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
            s.d.: {rVal}
          </div>
        )}
      </div>
    );
  };

  const [anggaranSortKey, setAnggaranSortKey] = useState<string | null>(null);
  const [anggaranSortDir, setAnggaranSortDir] = useState<SortDirection>('asc');
  const toggleAnggaranSort = (key: string) => {
    if (anggaranSortKey !== key) {
      setAnggaranSortKey(key);
      setAnggaranSortDir('asc');
    } else if (anggaranSortDir === 'asc') {
      setAnggaranSortDir('desc');
    } else {
      setAnggaranSortKey(null);
      setAnggaranSortDir('asc');
    }
  };

  const [rekeningSortKey, setRekeningSortKey] = useState<string | null>(null);
  const [rekeningSortDir, setRekeningSortDir] = useState<SortDirection>('asc');
  const toggleRekeningSort = (key: string) => {
    if (rekeningSortKey !== key) {
      setRekeningSortKey(key);
      setRekeningSortDir('asc');
    } else if (rekeningSortDir === 'asc') {
      setRekeningSortDir('desc');
    } else {
      setRekeningSortKey(null);
      setRekeningSortDir('asc');
    }
  };

  const [belanjaSortKey, setBelanjaSortKey] = useState<string | null>(null);
  const [belanjaSortDir, setBelanjaSortDir] = useState<SortDirection>('asc');
  const toggleBelanjaSort = (key: string) => {
    if (belanjaSortKey !== key) {
      setBelanjaSortKey(key);
      setBelanjaSortDir('asc');
    } else if (belanjaSortDir === 'asc') {
      setBelanjaSortDir('desc');
    } else {
      setBelanjaSortKey(null);
      setBelanjaSortDir('asc');
    }
  };

  const computed = useMemo(
    () =>
      computeAllRealisasiRows({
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
      }),
    [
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
    ]
  );

  const currentRows: ComputedRealisasiRow[] =
    levelFilter === 'subkegiatan'
      ? computed.subkegiatanRows
      : levelFilter === 'kegiatan'
      ? computed.kegiatanRows
      : levelFilter === 'program'
      ? computed.programRows
      : levelFilter === 'sasaran'
      ? computed.sasaranRows
      : computed.tujuanRows;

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

  const twRomanList = ['I', 'II', 'III', 'IV'] as const;

  const visibleTwIndices = useMemo(() => {
    if (capaianTwFilter === 'tahunan') return [0, 1, 2, 3];
    return Array.from({ length: capaianTwFilter }, (_, i) => i);
  }, [capaianTwFilter]);

  const activeCapaianCol = useMemo(() => {
    if (capaianTwFilter === 'tahunan') {
      return {
        isTahunan: true as const,
        qIdx: null as number | null,
        label: 'Capaian Tahunan',
      };
    }
    const qIdx = capaianTwFilter - 1;
    const roman = twRomanList[qIdx];
    return {
      isTahunan: false as const,
      qIdx,
      label: `Capaian s.d. TW ${roman}`,
    };
  }, [capaianTwFilter]);

  const distinctPengampu = useMemo(() => {
    const map = new Map<string, string>();
    pegawaiList.forEach((p) => {
      if (p.nama) map.set(p.nama, p.nama);
    });
    return Array.from(map.values()).sort();
  }, [pegawaiList]);

  const isRowUnfilledForActiveTw = (row: ComputedRealisasiRow): boolean => {
    if (capaianTwFilter === 'tahunan') {
      return (
        row.realTahunan === null ||
        row.realTw.some((v) => v === null || v === undefined)
      );
    }
    const qIdx = capaianTwFilter - 1;
    const val = row.realTw[qIdx];
    return val === null || val === undefined;
  };

  const baseFilteredRows = useMemo(() => {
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
  }, [
    currentRows,
    selectedBidangFilter,
    selectedPengampuFilter,
    searchQuery,
  ]);

  const unfilledCount = useMemo(
    () => baseFilteredRows.filter(isRowUnfilledForActiveTw).length,
    [baseFilteredRows, capaianTwFilter]
  );

  const filteredRows = useMemo(() => {
    if (!onlyUnfilled) return baseFilteredRows;
    return baseFilteredRows.filter(isRowUnfilledForActiveTw);
  }, [baseFilteredRows, onlyUnfilled, capaianTwFilter]);

  const parentLevelMeta = useMemo(() => {
    if (levelFilter === 'subkegiatan') {
      return { label: 'Kegiatan', rows: computed.kegiatanRows };
    }
    if (levelFilter === 'kegiatan') {
      return { label: 'Program', rows: computed.programRows };
    }
    if (levelFilter === 'program') {
      return { label: 'Sasaran', rows: computed.sasaranRows };
    }
    if (levelFilter === 'sasaran') {
      return { label: 'Tujuan', rows: computed.tujuanRows };
    }
    return null;
  }, [levelFilter, computed]);

  const parentByChildRefId = useMemo(() => {
    const map = new Map<string, ComputedRealisasiRow>();
    if (!parentLevelMeta) return map;
    parentLevelMeta.rows.forEach((pRow) => {
      pRow.childRefs.forEach((cRef) => {
        if (!map.has(cRef.refId)) {
          map.set(cRef.refId, pRow);
        }
      });
    });
    return map;
  }, [parentLevelMeta]);

  const kinerjaSortAccessors = useMemo(
    () => ({
      nama: (row: ComputedRealisasiRow) => `${row.kode} ${row.nama}`,
      indikator: (row: ComputedRealisasiRow) => row.indikator,
      formula: (row: ComputedRealisasiRow) =>
        FORMULA_SHORT_LABELS[row.formula] || row.formula,
      target: (row: ComputedRealisasiRow) =>
        Number(String(row.targetTahunan).replace(',', '.')) || row.targetTahunan,
      tw0: (row: ComputedRealisasiRow) =>
        displayMode === 'sd_tw' ? row.realSdTw[0] : row.realTw[0],
      tw1: (row: ComputedRealisasiRow) =>
        displayMode === 'sd_tw' ? row.realSdTw[1] : row.realTw[1],
      tw2: (row: ComputedRealisasiRow) =>
        displayMode === 'sd_tw' ? row.realSdTw[2] : row.realTw[2],
      tw3: (row: ComputedRealisasiRow) =>
        displayMode === 'sd_tw' ? row.realSdTw[3] : row.realTw[3],
      capaian: (row: ComputedRealisasiRow) =>
        capaianTwFilter === 'tahunan'
          ? row.capTahunan
          : row.capSdTw[capaianTwFilter - 1],
    }),
    [displayMode, capaianTwFilter]
  );

  const kinerjaSort = useTableSort(filteredRows, kinerjaSortAccessors);

  const groupedKinerjaRows = useMemo(() => {
    if (!groupByParent || !parentLevelMeta) return null;
    type GroupEntry = {
      groupKey: string;
      parentRow: ComputedRealisasiRow | null;
      fallbackParentLabel: string;
      children: ComputedRealisasiRow[];
    };
    const groupsMap = new Map<string, GroupEntry>();
    kinerjaSort.sortedRows.forEach((row) => {
      const parentRow = parentByChildRefId.get(row.refId) || null;
      const groupKey = parentRow
        ? parentRow.key
        : `label::${row.parentLabel || 'Lainnya'}`;
      let entry = groupsMap.get(groupKey);
      if (!entry) {
        entry = {
          groupKey,
          parentRow,
          fallbackParentLabel: row.parentLabel || 'Lainnya',
          children: [],
        };
        groupsMap.set(groupKey, entry);
      }
      entry.children.push(row);
    });
    return Array.from(groupsMap.values());
  }, [groupByParent, parentLevelMeta, parentByChildRefId, kinerjaSort.sortedRows]);

  const toggleParentCollapse = (groupKey: string) => {
    setCollapsedParents((prev) => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }));
  };

  const renderParentGroupRow = (
    groupKey: string,
    parentRow: ComputedRealisasiRow | null,
    fallbackLabel: string,
    childCount: number,
    isCollapsed: boolean,
    isDetailMode: boolean
  ) => {
    const parentLabelTag = parentLevelMeta?.label || 'Induk';
    if (!parentRow) {
      return (
        <tr
          key={`parent-${groupKey}`}
          className="bg-stone-100/90 dark:bg-zinc-900/90 border-t border-zinc-300 dark:border-zinc-700"
        >
          <td
            colSpan={5 + visibleTwIndices.length}
            className="py-2.5 px-3 font-bold text-xs text-zinc-900 dark:text-zinc-100"
          >
            <button
              type="button"
              onClick={() => toggleParentCollapse(groupKey)}
              className="inline-flex items-center gap-1.5 text-left hover:text-amber-700 dark:hover:text-amber-400"
            >
              {isCollapsed ? (
                <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span className="px-1.5 py-0.5 rounded bg-amber-700 text-white text-[10px] font-mono uppercase">
                {parentLabelTag}
              </span>
              <span>{fallbackLabel}</span>
              <span className="text-[10px] font-mono font-normal text-zinc-500">
                ({childCount})
              </span>
            </button>
          </td>
        </tr>
      );
    }

    const pVals =
      displayMode === 'sd_tw' ? parentRow.realSdTw : parentRow.realTw;
    const pTgts =
      displayMode === 'sd_tw' ? parentRow.targetSdTw : parentRow.targetTw;
    const pCaps =
      displayMode === 'sd_tw' ? parentRow.capSdTw : parentRow.capTw;
    const pNodeKey = `${parentRow.level}__${parentRow.refId}`;
    const pActiveCap =
      activeCapaianCol.qIdx === null
        ? parentRow.capTahunan
        : parentRow.capSdTw[activeCapaianCol.qIdx];
    const pActiveReal =
      activeCapaianCol.qIdx === null
        ? parentRow.realTahunan
        : parentRow.realSdTw[activeCapaianCol.qIdx];
    const pActiveTarget =
      activeCapaianCol.qIdx === null
        ? parentRow.targetTahunan
        : parentRow.targetSdTw[activeCapaianCol.qIdx];

    return (
      <tr
        key={`parent-${groupKey}`}
        className="bg-amber-50/70 dark:bg-amber-950/25 border-t border-amber-300/60 dark:border-amber-800/50"
      >
        <td className="py-2.5 px-3 align-top break-words whitespace-normal">
          <div className="flex items-start gap-1.5">
            <button
              type="button"
              onClick={() => toggleParentCollapse(groupKey)}
              aria-label={
                isCollapsed
                  ? `Tampilkan turunan ${parentRow.nama}`
                  : `Ciutkan turunan ${parentRow.nama}`
              }
              className="mt-0.5 p-0.5 rounded hover:bg-amber-200/60 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 shrink-0"
            >
              {isCollapsed ? (
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded bg-amber-700 text-white text-[9px] font-mono font-bold uppercase tracking-wide">
                  {parentLabelTag}
                </span>
                <span className="font-mono text-[11px] font-bold text-amber-800 dark:text-amber-300">
                  {parentRow.kode}
                </span>
                <span className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
                  ({childCount} {levelColumnTitle})
                </span>
              </div>
              <div className="font-bold text-zinc-900 dark:text-zinc-100 mt-0.5 leading-snug">
                {parentRow.nama}
              </div>
              {isDetailMode && (
                <div className="text-[11px] text-zinc-700 dark:text-zinc-300 mt-0.5 leading-snug">
                  Indikator: {parentRow.indikator}
                </div>
              )}
            </div>
          </div>
        </td>

        {isDetailMode ? (
          <td className="py-2.5 px-2.5 align-top break-words whitespace-normal">
            <span
              className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${getFormulaBadgeClass(
                parentRow.formula
              )}`}
            >
              {FORMULA_SHORT_LABELS[parentRow.formula]}
            </span>
            <div className="text-[10px] font-medium text-zinc-700 dark:text-zinc-300 mt-1 leading-snug">
              {parentRow.formulaSourceSummary}
            </div>
          </td>
        ) : (
          <td className="py-2.5 px-3 align-top break-words whitespace-normal text-zinc-800 dark:text-zinc-200 font-medium">
            {parentRow.indikator}
          </td>
        )}

        <td className="py-2.5 px-2 align-top text-right font-mono font-bold text-zinc-900 dark:text-zinc-100 tabular-nums">
          {parentRow.targetTahunan} {parentRow.satuan}
        </td>

        {visibleTwIndices.map((qIdx) => {
          const rVal = pVals[qIdx];
          const tVal = pTgts[qIdx];
          const cVal = pCaps[qIdx];
          return (
            <td
              key={qIdx}
              className="py-2.5 px-1.5 align-top text-center font-mono font-bold text-zinc-900 dark:text-zinc-100 tabular-nums"
            >
              <div>{rVal !== null ? rVal : '-'}</div>
              {isDetailMode && (
                <>
                  <div className="text-[10px] font-normal text-zinc-600 dark:text-zinc-400 mt-0.5">
                    T: {tVal}
                  </div>
                  <div className="mt-0.5 flex justify-center">
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${getCapaianBadgeClass(
                        cVal
                      )}`}
                    >
                      {cVal !== null ? `${cVal}%` : '-'}
                    </span>
                  </div>
                </>
              )}
            </td>
          );
        })}

        <td className="py-2.5 px-2 align-top text-center font-mono tabular-nums">
          <div
            className={`inline-block px-2 py-0.5 rounded-lg text-xs font-extrabold ${getCapaianBadgeClass(
              pActiveCap
            )}`}
          >
            {pActiveCap !== null ? `${pActiveCap}%` : '-'}
          </div>
          {isDetailMode && (
            <div className="text-[10px] text-zinc-600 dark:text-zinc-400 mt-0.5">
              {pActiveReal !== null ? pActiveReal : '-'} / {pActiveTarget}
            </div>
          )}
        </td>

        <td className="py-2.5 px-1.5 align-top text-center">
          <div className="inline-flex items-center justify-center gap-1">
            <button
              type="button"
              onClick={() =>
                setActiveModal({ nodeKey: pNodeKey, mode: 'detail' })
              }
              title={`Lihat Rincian ${parentRow.nama}`}
              aria-label={`Lihat detail ${parentRow.nama}`}
              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-white/80 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {isEditable && (
              <button
                type="button"
                onClick={() =>
                  setActiveModal({ nodeKey: pNodeKey, mode: 'edit' })
                }
                title={`Input / Atur Formula ${parentRow.nama}`}
                aria-label={`Input realisasi ${parentRow.nama}`}
                className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-amber-700 hover:bg-amber-800 text-white"
              >
                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </td>
      </tr>
    );
  };

  const renderKinerjaDataRow = (
    row: ComputedRealisasiRow,
    isChild: boolean,
    isDetailMode: boolean
  ) => {
    const vals = displayMode === 'sd_tw' ? row.realSdTw : row.realTw;
    const tgts = displayMode === 'sd_tw' ? row.targetSdTw : row.targetTw;
    const caps = displayMode === 'sd_tw' ? row.capSdTw : row.capTw;
    const nodeKey = `${row.level}__${row.refId}`;
    const activeCapVal =
      activeCapaianCol.qIdx === null
        ? row.capTahunan
        : row.capSdTw[activeCapaianCol.qIdx];

    return (
      <tr
        key={row.key}
        className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition-colors"
      >
        <td
          className={`py-3 align-top break-words whitespace-normal ${
            isChild ? 'pl-8 pr-3 border-l-2 border-amber-500/35' : 'px-3'
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
              {row.kode}
            </span>
            {savedRealRowKey === row.key && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <Check className="w-2.5 h-2.5" aria-hidden="true" />
                Tersimpan
              </span>
            )}
          </div>
          <div
            className={`${
              isDetailMode ? 'font-bold text-xs leading-snug' : 'font-semibold'
            } text-zinc-900 dark:text-zinc-100 mt-0.5 break-words`}
          >
            {row.nama}
          </div>
          {isDetailMode && (
            <>
              <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1 leading-snug break-words">
                Indikator: {row.indikator}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10px] text-zinc-600 dark:text-zinc-400">
                <span className="font-mono px-1.5 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                  {TIPE_INDIKATOR_LABELS[row.tipeIndikator]}
                </span>
                {row.bidangNama && (
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                    {row.bidangNama}
                  </span>
                )}
                {row.pengampuNames.length > 0 && (
                  <span className="text-zinc-600 dark:text-zinc-400">
                    · Pengampu: {row.pengampuNames.slice(0, 2).join(', ')}
                    {row.pengampuNames.length > 2
                      ? ` +${row.pengampuNames.length - 2}`
                      : ''}
                  </span>
                )}
              </div>
            </>
          )}
          {formatAuditStamp(row.updatedAt, row.updatedBy) && (
            <div className="inline-flex items-center gap-1 text-[10px] text-zinc-500 dark:text-zinc-400 mt-1">
              <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{formatAuditStamp(row.updatedAt, row.updatedBy)}</span>
            </div>
          )}
        </td>

        {isDetailMode ? (
          <>
            <td className="py-3 px-2.5 align-top break-words whitespace-normal">
              <span
                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${getFormulaBadgeClass(
                  row.formula
                )}`}
              >
                {FORMULA_SHORT_LABELS[row.formula]}
              </span>
              <div className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300 mt-1 leading-snug break-words">
                {row.formulaSourceSummary}
              </div>
              {row.detailFormula && (
                <div className="text-[10px] text-zinc-600 dark:text-zinc-400 mt-1 leading-snug break-words">
                  {row.detailFormula}
                </div>
              )}
            </td>
            <td className="py-3 px-2 align-top text-right break-words whitespace-normal">
              <div className="font-mono text-xs font-extrabold text-zinc-900 dark:text-zinc-100 tabular-nums">
                {row.targetTahunan}{' '}
                <span className="font-sans font-semibold text-[11px] text-zinc-600 dark:text-zinc-400">
                  {row.satuan}
                </span>
              </div>
              <div className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400 mt-0.5 tabular-nums">
                {formatRupiah(row.paguTahunan)}
              </div>
            </td>
          </>
        ) : (
          <>
            <td className="py-3 px-3 align-top break-words whitespace-normal text-zinc-700 dark:text-zinc-300">
              {row.indikator}
            </td>
            <td className="py-3 px-2 align-top text-right font-mono font-bold text-zinc-900 dark:text-zinc-100 tabular-nums">
              {row.targetTahunan} {row.satuan}
            </td>
          </>
        )}

        {visibleTwIndices.map((qIdx) => {
          const rVal = vals[qIdx];
          const tVal = tgts[qIdx];
          const cVal = caps[qIdx];
          return (
            <td
              key={qIdx}
              className="py-2.5 px-1.5 align-top text-center font-mono font-bold text-zinc-900 dark:text-zinc-100 tabular-nums"
            >
              {renderInlineRealCell(row, qIdx, rVal)}
              {isDetailMode && (
                <>
                  <div className="text-[10px] font-normal text-zinc-600 dark:text-zinc-400 mt-1">
                    T: {tVal}
                  </div>
                  <div className="mt-1 flex justify-center">
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${getCapaianBadgeClass(
                        cVal
                      )}`}
                    >
                      {cVal !== null ? `${cVal}%` : '-'}
                    </span>
                  </div>
                </>
              )}
            </td>
          );
        })}

        {(() => {
          const qIdx = activeCapaianCol.qIdx;
          const rVal = qIdx === null ? row.realTahunan : row.realSdTw[qIdx];
          const tVal = qIdx === null ? row.targetTahunan : row.targetSdTw[qIdx];
          return (
            <td className="py-3 px-2 align-top text-center font-mono tabular-nums">
              <div
                className={
                  isDetailMode
                    ? `inline-block px-2 py-1 rounded-lg text-xs font-extrabold ${getCapaianBadgeClass(
                        activeCapVal
                      )}`
                    : 'font-extrabold text-amber-700 dark:text-amber-400'
                }
              >
                {activeCapVal !== null ? `${activeCapVal}%` : '-'}
              </div>
              {isDetailMode && (
                <div className="text-[10px] text-zinc-600 dark:text-zinc-400 mt-1">
                  {rVal !== null ? rVal : '-'} / {tVal}
                </div>
              )}
            </td>
          );
        })()}

        <td className="py-3 px-1.5 align-top text-center">
          <div className="inline-flex items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => setActiveModal({ nodeKey, mode: 'detail' })}
              title="Lihat Rincian & Formula Realisasi"
              aria-label={`Lihat detail ${row.nama}`}
              className="min-h-9 min-w-9 inline-flex items-center justify-center rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200"
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
            </button>
            {isEditable && (
              <button
                type="button"
                onClick={() => setActiveModal({ nodeKey, mode: 'edit' })}
                title="Input Realisasi & Atur Formula"
                aria-label={`Input realisasi ${row.nama}`}
                className="min-h-9 min-w-9 inline-flex items-center justify-center rounded-lg bg-amber-700 hover:bg-amber-800 text-white"
              >
                <Edit3 className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </td>
      </tr>
    );
  };

  const renderKinerjaTbody = (isDetailMode: boolean) => {
    if (kinerjaSort.sortedRows.length === 0) {
      return (
        <tr>
          <td
            colSpan={5 + visibleTwIndices.length}
            className="py-10 text-center text-zinc-600 dark:text-zinc-400"
          >
            Tidak ditemukan data Realisasi yang sesuai dengan pencarian atau filter.
          </td>
        </tr>
      );
    }
    if (groupedKinerjaRows) {
      return groupedKinerjaRows.flatMap((grp) => {
        const isCollapsed = Boolean(collapsedParents[grp.groupKey]);
        const pRow = renderParentGroupRow(
          grp.groupKey,
          grp.parentRow,
          grp.fallbackParentLabel,
          grp.children.length,
          isCollapsed,
          isDetailMode
        );
        if (isCollapsed) return [pRow];
        return [
          pRow,
          ...grp.children.map((row) =>
            renderKinerjaDataRow(row, true, isDetailMode)
          ),
        ];
      });
    }
    return kinerjaSort.sortedRows.map((row) =>
      renderKinerjaDataRow(row, false, isDetailMode)
    );
  };

  const stats = useMemo(() => {
    const filled = currentRows.filter((r) => r.capTahunan !== null);
    const avgCap =
      filled.length > 0
        ? roundClean(
            filled.reduce((sum, r) => sum + (r.capTahunan || 0), 0) /
              filled.length
          )
        : null;

    let selectedTwAvgCap: number | null = null;
    let selectedTwLabel = '';
    if (typeof capaianTwFilter === 'number') {
      const qIdx = capaianTwFilter - 1;
      const romans = ['I', 'II', 'III', 'IV'];
      selectedTwLabel = `s.d. TW ${romans[qIdx]}`;
      const twFilled = currentRows.filter((r) => r.capSdTw[qIdx] !== null);
      if (twFilled.length > 0) {
        selectedTwAvgCap = roundClean(
          twFilled.reduce((sum, r) => sum + (r.capSdTw[qIdx] || 0), 0) /
            twFilled.length
        );
      }
    }

    return {
      total: currentRows.length,
      filledCount: filled.length,
      avgCap,
      selectedTwAvgCap,
      selectedTwLabel,
    };
  }, [currentRows, capaianTwFilter]);

  // Ringkasan pagu nyata untuk tab Realisasi Anggaran (tahap berikutnya)
  const anggaranSummary = useMemo(() => {
    const renjaBucket =
      tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;
    const angkasBucket =
      tahapan === 'Penetapan' ? angkasState.penetapan : angkasState.perubahan;

    let totalPaguRenja = 0;
    let activeSubCount = 0;
    Object.values(renjaBucket).forEach((r) => {
      if (r && r.year === selectedYear && r.pagu > 0) {
        totalPaguRenja += r.pagu;
        activeSubCount += 1;
      }
    });

    let totalAngkas = 0;
    Object.values(angkasBucket).forEach((a) => {
      if (a && a.year === selectedYear) {
        totalAngkas += a.total || 0;
      }
    });

    return {
      totalPaguRenja,
      activeSubCount,
      totalAngkas,
    };
  }, [renjaState, angkasState, selectedYear, tahapan]);

  const activeModalRow = activeModal
    ? computed.byNodeKey.get(activeModal.nodeKey) || null
    : null;

  return (
    <div className="space-y-4 text-zinc-900 dark:text-zinc-100 w-full max-w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-200 dark:border-zinc-800">
        {lockedMode ? (
          <div className="inline-flex items-center gap-2 text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
            {lockedMode === 'kinerja' ? (
              <>
                <TrendingUp className="w-4 h-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                <span>Realisasi Kinerja ({tahapan} {selectedYear})</span>
              </>
            ) : (
              <>
                <Wallet className="w-4 h-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                <span>Realisasi Anggaran &amp; SP2D ({tahapan} {selectedYear})</span>
              </>
            )}
          </div>
        ) : (
          <div
            role="tablist"
            aria-label="Sub Menu Realisasi"
            className="inline-flex flex-wrap items-center gap-1 bg-white dark:bg-zinc-900 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xs w-fit"
          >
            <button
              id="realisasi-tab-kinerja"
              type="button"
              role="tab"
              aria-selected={subMenu === 'kinerja'}
              aria-controls="realisasi-panel-kinerja"
              onClick={() => setSubMenu('kinerja')}
              className={`min-h-9 px-4 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-2 transition-colors ${
                subMenu === 'kinerja'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Realisasi Kinerja</span>
            </button>
            <button
              id="realisasi-tab-anggaran"
              type="button"
              role="tab"
              aria-selected={subMenu === 'anggaran'}
              aria-controls="realisasi-panel-anggaran"
              onClick={() => setSubMenu('anggaran')}
              className={`min-h-9 px-4 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-2 transition-colors ${
                subMenu === 'anggaran'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Realisasi Anggaran</span>
            </button>
          </div>
        )}

        {/* Toggle Tahapan Penetapan / Perubahan */}
        <div
          role="group"
          aria-label="Toggle Tahapan Realisasi"
          className="inline-flex items-center gap-1 bg-white dark:bg-zinc-900 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xs w-fit"
        >
          <button
            type="button"
            aria-pressed={tahapan === 'Penetapan'}
            onClick={() => onChangeTahapan('Penetapan')}
            className={`min-h-9 px-3.5 py-1 text-xs font-bold rounded-lg transition-colors ${
              tahapan === 'Penetapan'
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            Penetapan
          </button>
          <button
            type="button"
            aria-pressed={tahapan === 'Perubahan'}
            onClick={() => onChangeTahapan('Perubahan')}
            className={`min-h-9 px-3.5 py-1 text-xs font-bold rounded-lg transition-colors ${
              tahapan === 'Perubahan'
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            Perubahan
          </button>
        </div>
      </div>

      {/* TAB 2: REALISASI ANGGARAN & REALISASI BELANJA */}
      {subMenu === 'anggaran' ? (
        (() => {
          const anggaranAgg = aggregateRealisasiAnggaran({
            selectedYear,
            monthFilter: anggaranMonthFilter,
            bidangFilter: anggaranBidangFilter,
            bidangList,
            tahapan,
            programs,
            renjaState,
            angkasState,
            realisasiState,
          });

          const existingTargetKey = makeRealisasiAnggaranBulanKey(
            importYear,
            importMonth
          );
          const existingTargetDoc =
            realisasiState.anggaranBulanan?.[existingTargetKey];

          const handleUploadAnggaranFile = async (
            e: React.ChangeEvent<HTMLInputElement>
          ) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file || !onSaveRealisasiAnggaranBulan) return;
            setIsImportingAnggaran(true);
            setAnggaranImportStatus(null);
            try {
              const record = await parseRealisasiAnggaranFile(
                file,
                importYear,
                importMonth
              );
              onSaveRealisasiAnggaranBulan(record);
              setAnggaranMonthFilter(importMonth);
              setAnggaranImportStatus({
                type: 'success',
                message: `${
                  existingTargetDoc
                    ? 'Data diperbarui (menggantikan data sebelumnya)'
                    : 'Berhasil mengimpor'
                } ${record.items.length} baris transaksi untuk ${getMonthLabel(
                  importMonth
                )} ${importYear} dari ${file.name}.`,
              });
            } catch (err) {
              setAnggaranImportStatus({
                type: 'error',
                message:
                  err instanceof Error
                    ? err.message
                    : 'Gagal memproses file laporan realisasi.',
              });
            } finally {
              setIsImportingAnggaran(false);
            }
          };

          const handleSaveEditedBelanjaItem = (updated: RealisasiBelanjaItem) => {
            if (!onSaveRealisasiAnggaranBulan) return;
            const key = makeRealisasiAnggaranBulanKey(
              updated.year,
              updated.month
            );
            const rec = realisasiState.anggaranBulanan?.[key];
            if (!rec) return;
            const nextItems = rec.items.map((it) =>
              it.id === updated.id ? updated : it
            );
            onSaveRealisasiAnggaranBulan({
              ...rec,
              items: nextItems,
              importedAt: new Date().toISOString(),
            });
            setEditingBelanjaItem(null);
            setAnggaranImportStatus({
              type: 'success',
              message: `Baris realisasi belanja pada ${getMonthLabel(
                updated.month
              )} ${updated.year} berhasil diperbarui.`,
            });
          };

          const handleDeleteSingleBelanjaItem = (item: RealisasiBelanjaItem) => {
            if (!onSaveRealisasiAnggaranBulan) return;
            const key = makeRealisasiAnggaranBulanKey(item.year, item.month);
            const rec = realisasiState.anggaranBulanan?.[key];
            if (!rec) return;
            const nextItems = rec.items.filter((it) => it.id !== item.id);
            if (nextItems.length === 0 && onDeleteRealisasiAnggaranBulan) {
              onDeleteRealisasiAnggaranBulan(item.year, item.month);
            } else {
              onSaveRealisasiAnggaranBulan({
                ...rec,
                items: nextItems,
                importedAt: new Date().toISOString(),
              });
            }
            setEditingBelanjaItem(null);
            setAnggaranImportStatus({
              type: 'success',
              message: `1 baris transaksi pada ${getMonthLabel(
                item.month
              )} ${item.year} berhasil dihapus.`,
            });
          };

          const q = anggaranSearch.trim().toLowerCase();
          const filteredAnggaranRows = anggaranAgg.subkegiatanRows.filter(
            (r) =>
              !q ||
              r.kodeSubkegiatan.toLowerCase().includes(q) ||
              r.namaSubkegiatan.toLowerCase().includes(q) ||
              r.namaKegiatan.toLowerCase().includes(q)
          );
          const filteredRekeningRows = anggaranAgg.rekeningSummaryRows.filter(
            (r) =>
              !q ||
              r.kodeRekening.toLowerCase().includes(q) ||
              r.namaRekening.toLowerCase().includes(q)
          );
          const filteredBelanjaItems = anggaranAgg.belanjaItems.filter(
            (it) =>
              (!selectedRekeningFilter ||
                it.kodeRekening === selectedRekeningFilter) &&
              (!selectedSubkegiatanFilter ||
                it.kodeSubkegiatan === selectedSubkegiatanFilter.kode) &&
              (!q ||
                it.kodeSubkegiatan.toLowerCase().includes(q) ||
                it.namaSubkegiatan.toLowerCase().includes(q) ||
                it.kodeRekening.toLowerCase().includes(q) ||
                it.namaRekening.toLowerCase().includes(q) ||
                it.tanggalDokumen.toLowerCase().includes(q) ||
                it.keteranganDokumen.toLowerCase().includes(q))
          );

          const isMonthFiltered = anggaranMonthFilter !== 'all';
          const selectedMonthLabel =
            typeof anggaranMonthFilter === 'number'
              ? getMonthLabel(anggaranMonthFilter)
              : '';
          const activeTwIdx =
            !isMonthFiltered && anggaranTwFilter !== 'tahunan'
              ? anggaranTwFilter - 1
              : null;

          const anggaranAccessors: Record<
            string,
            (r: (typeof filteredAnggaranRows)[number]) => string | number | null
          > = {
            sub: (r) => `${r.kodeSubkegiatan} ${r.namaSubkegiatan}`,
            pagu: (r) => r.paguRenja,
            angkasTw: (r) =>
              activeTwIdx !== null ? r.angkasSdTw[activeTwIdx] : r.angkasTahunan,
            realTw: (r) =>
              activeTwIdx !== null
                ? r.realisasiSdTw[activeTwIdx]
                : r.realisasiTahunan,
            capTw: (r) =>
              activeTwIdx !== null ? r.capSdTw[activeTwIdx] : r.capTahunan,
            tw0: (r) => r.realisasiSdTw[0],
            tw1: (r) => r.realisasiSdTw[1],
            tw2: (r) => r.realisasiSdTw[2],
            tw3: (r) => r.realisasiSdTw[3],
            realTahunan: (r) => r.realisasiTahunan,
            capTahunan: (r) => r.capTahunan,
            sisaPagu: (r) => r.sisaPagu,
          };
          const sortedAnggaranRows = anggaranSortKey
            ? sortRowsByAccessor(
                filteredAnggaranRows,
                anggaranAccessors[anggaranSortKey],
                anggaranSortDir
              )
            : filteredAnggaranRows;

          const rekeningAccessors: Record<
            string,
            (r: (typeof filteredRekeningRows)[number]) => string | number | null
          > = {
            kode: (r) => r.kodeRekening,
            nama: (r) => r.namaRekening,
            subCount: (r) => r.subkegiatanCount,
            docCount: (r) => r.docCount,
            total: (r) => r.totalRealisasi,
            share: (r) => r.sharePersen,
          };
          const sortedRekeningRows = rekeningSortKey
            ? sortRowsByAccessor(
                filteredRekeningRows,
                rekeningAccessors[rekeningSortKey],
                rekeningSortDir
              )
            : filteredRekeningRows;

          const belanjaAccessors: Record<
            string,
            (it: (typeof filteredBelanjaItems)[number]) => string | number | null
          > = {
            tanggal: (it) =>
              `${String(it.month).padStart(2, '0')}-${it.tanggalDokumen || ''}`,
            sub: (it) => `${it.kodeSubkegiatan} ${it.namaSubkegiatan}`,
            rekening: (it) => `${it.kodeRekening} ${it.namaRekening}`,
            keterangan: (it) => it.keteranganDokumen,
            nilai: (it) => it.nilaiRealisasi,
          };
          const sortedBelanjaItems = belanjaSortKey
            ? sortRowsByAccessor(
                filteredBelanjaItems,
                belanjaAccessors[belanjaSortKey],
                belanjaSortDir
              )
            : filteredBelanjaItems;

          const cardAngkasValue = isMonthFiltered
            ? anggaranAgg.summary.angkasBulanTerpilih ?? 0
            : activeTwIdx !== null
            ? anggaranAgg.summary.angkasSdTw[activeTwIdx]
            : anggaranAgg.summary.totalAngkas;

          const cardRealisasiValue = isMonthFiltered
            ? anggaranAgg.summary.totalRealisasiFiltered
            : activeTwIdx !== null
            ? anggaranAgg.summary.realisasiSdTw[activeTwIdx]
            : anggaranAgg.summary.totalRealisasiTahunan;

          const cardCapaianValue = isMonthFiltered
            ? anggaranAgg.summary.capBulanTerpilih
            : activeTwIdx !== null
            ? anggaranAgg.summary.capSdTw[activeTwIdx]
            : anggaranAgg.summary.capTahunan;

          const cardSisaValue = isMonthFiltered
            ? anggaranAgg.summary.sisaPaguFiltered
            : anggaranAgg.summary.sisaPagu;

          const cardSerapanPagu = isMonthFiltered
            ? anggaranAgg.summary.persenSerapanPaguFiltered
            : anggaranAgg.summary.persenSerapanPagu;

          return (
            <section
              id="realisasi-panel-anggaran"
              role="tabpanel"
              aria-labelledby="realisasi-tab-anggaran"
              className="space-y-4"
            >
              {/* Panel Impor Excel/CSV Bulanan */}
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                      <FileSpreadsheet
                        className="w-4 h-4 text-amber-700 dark:text-amber-400"
                        aria-hidden="true"
                      />
                      <span>Impor Laporan Realisasi Belanja (Excel / CSV)</span>
                    </h2>
                   
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      aria-label="Pilih Bulan Impor"
                      value={importMonth}
                      onChange={(e) => setImportMonth(Number(e.target.value))}
                      className="min-h-9 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold text-zinc-900 dark:text-zinc-100"
                    >
                      {MONTH_NAMES_ID.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Pilih Tahun Impor"
                      value={importYear}
                      onChange={(e) => setImportYear(Number(e.target.value))}
                      className="min-h-9 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-mono font-bold text-zinc-900 dark:text-zinc-100"
                    >
                      {[2025, 2026, 2027, 2028, 2029, 2030].map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>

                    <input
                      ref={anggaranFileInputRef}
                      type="file"
                      accept=".xlsx,.csv"
                      onChange={handleUploadAnggaranFile}
                      className="hidden"
                    />

                    <button
                      type="button"
                      disabled={
                        isImportingAnggaran || !onSaveRealisasiAnggaranBulan
                      }
                      onClick={() => anggaranFileInputRef.current?.click()}
                      className="min-h-9 px-3.5 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {isImportingAnggaran
                          ? 'Memproses...'
                          : existingTargetDoc
                          ? 'Ganti File Excel'
                          : 'Unggah Excel / CSV'}
                      </span>
                    </button>

                    {existingTargetDoc && onDeleteRealisasiAnggaranBulan && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmResetAnggaran({
                            mode: 'month',
                            year: importYear,
                            month: importMonth,
                          })
                        }
                        className="min-h-9 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reset Bulan</span>
                      </button>
                    )}

                    {anggaranAgg.summary.importedMonths.length > 0 &&
                      onResetRealisasiAnggaranYear && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmResetAnggaran({
                              mode: 'year',
                              year: selectedYear,
                            })
                          }
                          className="min-h-9 px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reset {selectedYear}</span>
                        </button>
                      )}

                    <button
                      type="button"
                      onClick={() =>
                        downloadXlsxFile(
                          `Realisasi_Anggaran_${tahapan}_${selectedYear}.xlsx`,
                          buildRealisasiAnggaranExportSheets({
                            subRows: sortedAnggaranRows,
                            rekeningRows: sortedRekeningRows,
                            belanjaItems: sortedBelanjaItems,
                            bidangList,
                          })
                        )
                      }
                      title="Ekspor Rekap Realisasi Anggaran, Rekening, dan Rincian Belanja ke Excel (.xlsx)"
                      className="min-h-9 px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>Ekspor Excel</span>
                    </button>
                  </div>
                </div>

               

                {anggaranImportStatus && (
                  <div
                    role="status"
                    className={`text-xs rounded-lg px-3 py-1.5 flex items-center justify-between gap-2 border ${
                      anggaranImportStatus.type === 'success'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {anggaranImportStatus.type === 'success' ? (
                        <CheckCircle2
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertCircle
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate">{anggaranImportStatus.message}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAnggaranImportStatus(null)}
                      aria-label="Tutup notifikasi"
                      className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 shrink-0"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {anggaranAgg.summary.importedMonths.length > 0 && (
                  <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    Data terimpor ({selectedYear}):{' '}
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                      {anggaranAgg.summary.importedMonths
                        .map((m) => getMonthLabel(m))
                        .join(', ')}
                    </span>
                  </div>
                )}
              </div>

              {/* KPI Ringkasan Realisasi Anggaran & Capaian Angkas */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="p-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  <div className="text-[11px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                    Pagu Renja ({tahapan})
                  </div>
                  <div className="text-sm sm:text-base font-mono font-extrabold text-zinc-900 dark:text-zinc-100 mt-1 tabular-nums">
                    {formatRupiah(anggaranAgg.summary.totalPaguRenja)}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400 mt-0.5">
                    Serapan Pagu:{' '}
                    <strong>
                      {cardSerapanPagu !== null ? `${cardSerapanPagu}%` : '-'}
                    </strong>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  <div className="text-[11px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                    {isMonthFiltered
                      ? `Angkas ${selectedMonthLabel}`
                      : activeTwIdx !== null
                      ? `Angkas s.d. TW ${activeTwIdx + 1}`
                      : `Angkas Tahunan (${tahapan})`}
                  </div>
                  <div className="text-sm sm:text-base font-mono font-extrabold text-zinc-900 dark:text-zinc-100 mt-1 tabular-nums">
                    {formatRupiah(cardAngkasValue)}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  <div className="text-[11px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                    {isMonthFiltered
                      ? `Realisasi ${selectedMonthLabel}`
                      : activeTwIdx !== null
                      ? `Realisasi s.d. TW ${activeTwIdx + 1}`
                      : 'Total Nilai Realisasi'}
                  </div>
                  <div className="text-sm sm:text-base font-mono font-extrabold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                    {formatRupiah(cardRealisasiValue)}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400 mt-0.5">
                    {anggaranAgg.summary.docCount} baris transaksi
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  <div className="text-[11px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                    {isMonthFiltered
                      ? `Capaian ${selectedMonthLabel}`
                      : activeTwIdx !== null
                      ? `Capaian s.d. TW ${activeTwIdx + 1}`
                      : 'Capaian Tahunan (vs Angkas)'}
                  </div>
                  <div className="text-sm sm:text-base font-mono font-extrabold text-amber-700 dark:text-amber-400 mt-1 tabular-nums">
                    {cardCapaianValue !== null ? `${cardCapaianValue}%` : '-'}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400 mt-0.5">
                    Tahunan:{' '}
                    <strong>
                      {anggaranAgg.summary.capTahunan !== null
                        ? `${anggaranAgg.summary.capTahunan}%`
                        : '-'}
                    </strong>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 col-span-2 lg:col-span-1">
                  <div className="text-[11px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                    {isMonthFiltered
                      ? `Sisa Pagu (${selectedMonthLabel})`
                      : 'Sisa Pagu Anggaran'}
                  </div>
                  <div className="text-sm sm:text-base font-mono font-extrabold text-zinc-900 dark:text-zinc-100 mt-1 tabular-nums">
                    {formatRupiah(cardSisaValue)}
                  </div>
                </div>
              </div>

              {/* Toolbar Sub-Tampilan & Filter Terstruktur */}
              <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    role="tablist"
                    aria-label="Tampilan Realisasi Anggaran dan Belanja"
                    className="inline-flex flex-wrap items-center gap-1 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={anggaranViewTab === 'anggaran'}
                      onClick={() => setAnggaranViewTab('anggaran')}
                      className={`min-h-8 px-3 py-1 text-xs font-bold rounded-lg transition-colors ${
                        anggaranViewTab === 'anggaran'
                          ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                          : 'text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      Realisasi Anggaran ({filteredAnggaranRows.length})
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={anggaranViewTab === 'rekening'}
                      onClick={() => setAnggaranViewTab('rekening')}
                      className={`min-h-8 px-3 py-1 text-xs font-bold rounded-lg transition-colors ${
                        anggaranViewTab === 'rekening'
                          ? 'bg-emerald-700 text-white'
                          : 'text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      Rangkuman Rekening ({filteredRekeningRows.length})
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={anggaranViewTab === 'belanja'}
                      onClick={() => setAnggaranViewTab('belanja')}
                      className={`min-h-8 px-3 py-1 text-xs font-bold rounded-lg transition-colors ${
                        anggaranViewTab === 'belanja'
                          ? 'bg-amber-700 text-white'
                          : 'text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      Realisasi Belanja ({filteredBelanjaItems.length})
                    </button>
                  </div>

                  {(anggaranBidangFilter !== 'all' ||
                    anggaranMonthFilter !== 'all' ||
                    anggaranTwFilter !== 'tahunan' ||
                    selectedRekeningFilter !== null ||
                    selectedSubkegiatanFilter !== null ||
                    anggaranSearch.trim() !== '') && (
                    <button
                      type="button"
                      onClick={() => {
                        setAnggaranBidangFilter('all');
                        setAnggaranMonthFilter('all');
                        setAnggaranTwFilter('tahunan');
                        setSelectedRekeningFilter(null);
                        setSelectedSubkegiatanFilter(null);
                        setAnggaranSearch('');
                      }}
                      className="min-h-8 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Reset Filter</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2.5 border-t border-zinc-200/80 dark:border-zinc-800">
                  <div className="flex items-center gap-1.5">
                    <Building2
                      className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400 shrink-0"
                      aria-hidden="true"
                    />
                    <select
                      aria-label="Filter Bidang atau Sub Bagian"
                      value={anggaranBidangFilter}
                      onChange={(e) => setAnggaranBidangFilter(e.target.value)}
                      className="w-full min-h-9 px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-xs font-semibold text-zinc-900 dark:text-zinc-100"
                    >
                      <option value="all">Semua Bidang / Sub Bagian</option>
                      {bidangList.map((bid) => (
                        <option key={bid.id} value={bid.id}>
                          {bid.singkatan}
                        </option>
                      ))}
                    </select>
                  </div>

                  <select
                    aria-label="Filter Bulan Tampilan"
                    value={
                      anggaranMonthFilter === 'all'
                        ? 'all'
                        : String(anggaranMonthFilter)
                    }
                    onChange={(e) =>
                      setAnggaranMonthFilter(
                        e.target.value === 'all'
                          ? 'all'
                          : Number(e.target.value)
                      )
                    }
                    className="w-full min-h-9 px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-xs font-semibold text-zinc-900 dark:text-zinc-100"
                  >
                    <option value="all">Semua Bulan ({selectedYear})</option>
                    {MONTH_NAMES_ID.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                        {anggaranAgg.summary.importedMonths.includes(m.value)
                          ? ' •'
                          : ''}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter Capaian Triwulan Anggaran"
                    disabled={anggaranViewTab !== 'anggaran' || isMonthFiltered}
                    value={
                      anggaranTwFilter === 'tahunan'
                        ? 'tahunan'
                        : String(anggaranTwFilter)
                    }
                    onChange={(e) => {
                      setTwUserTouched(true);
                      setAnggaranTwFilter(
                        e.target.value === 'tahunan'
                          ? 'tahunan'
                          : (Number(e.target.value) as 1 | 2 | 3 | 4)
                      );
                    }}
                    className={`w-full min-h-9 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
                      anggaranViewTab !== 'anggaran' || isMonthFiltered
                        ? 'border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900/50 text-zinc-400 cursor-not-allowed'
                        : 'border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                    }`}
                  >
                    <option value="tahunan">Capaian Tahunan</option>
                    <option value="1">Capaian s.d. TW I</option>
                    <option value="2">Capaian s.d. TW II</option>
                    <option value="3">Capaian s.d. TW III</option>
                    <option value="4">Capaian s.d. TW IV</option>
                  </select>

                  <div className="relative">
                    <Search
                      className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={anggaranSearch}
                      onChange={(e) => setAnggaranSearch(e.target.value)}
                      placeholder="Cari sub kegiatan, rekening..."
                      className="w-full min-h-9 pl-8 pr-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-xs text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                </div>
              </div>

              {/* TABEL 1: REALISASI ANGGARAN (SUB KEGIATAN + CAPAIAN S.D. TW & TAHUNAN VS ANGKAS) */}
              {anggaranViewTab === 'anggaran' && (
                <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs overflow-hidden">
                  <div className="max-h-[65vh] overflow-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 z-10 bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-mono uppercase text-zinc-700 dark:text-zinc-300">
                        <tr>
                          <SortableTh label="Sub Kegiatan" sortKey="sub" activeKey={anggaranSortKey} sortDir={anggaranSortDir} onSort={toggleAnggaranSort} className="px-3 py-3 min-w-[260px]" />
                          <SortableTh label="Pagu Renja" sortKey="pagu" activeKey={anggaranSortKey} sortDir={anggaranSortDir} onSort={toggleAnggaranSort} align="right" className="px-3 py-3 text-right" />
                          {activeTwIdx !== null ? (
                            <>
                              <SortableTh label={`Angkas s.d. TW ${activeTwIdx + 1}`} sortKey="angkasTw" activeKey={anggaranSortKey} sortDir={anggaranSortDir} onSort={toggleAnggaranSort} align="right" className="px-3 py-3 text-right" />
                              <SortableTh label={`Realisasi s.d. TW ${activeTwIdx + 1}`} sortKey="realTw" activeKey={anggaranSortKey} sortDir={anggaranSortDir} onSort={toggleAnggaranSort} align="right" className="px-3 py-3 text-right" />
                              <SortableTh label={`Capaian s.d. TW ${activeTwIdx + 1}`} sortKey="capTw" activeKey={anggaranSortKey} sortDir={anggaranSortDir} onSort={toggleAnggaranSort} align="right" className="px-3 py-3 text-right" />
                            </>
                          ) : (
                            <>
                              <SortableTh label="Angkas Tahunan" sortKey="angkasTw" activeKey={anggaranSortKey} sortDir={anggaranSortDir} onSort={toggleAnggaranSort} align="right" className="px-3 py-3 text-right" />
                              <SortableTh label="s.d. TW I" sortKey="tw0" activeKey={anggaranSortKey} sortDir={anggaranSortDir} onSort={toggleAnggaranSort} align="right" className="px-3 py-3 text-right" />
                              <SortableTh label="s.d. TW II" sortKey="tw1" activeKey={anggaranSortKey} sortDir={anggaranSortDir} onSort={toggleAnggaranSort} align="right" className="px-3 py-3 text-right" />
                              <SortableTh label="s.d. TW III" sortKey="tw2" activeKey={anggaranSortKey} sortDir={anggaranSortDir} onSort={toggleAnggaranSort} align="right" className="px-3 py-3 text-right" />
                              <SortableTh label="s.d. TW IV" sortKey="tw3" activeKey={anggaranSortKey} sortDir={anggaranSortDir} onSort={toggleAnggaranSort} align="right" className="px-3 py-3 text-right" />
                            </>
                          )}
                          <SortableTh label="Realisasi Tahunan" sortKey="realTahunan" activeKey={anggaranSortKey} sortDir={anggaranSortDir} onSort={toggleAnggaranSort} align="right" className="px-3 py-3 text-right" />
                          <SortableTh label="Capaian Tahunan" sortKey="capTahunan" activeKey={anggaranSortKey} sortDir={anggaranSortDir} onSort={toggleAnggaranSort} align="right" className="px-3 py-3 text-right" />
                          <SortableTh label="Sisa Pagu" sortKey="sisaPagu" activeKey={anggaranSortKey} sortDir={anggaranSortDir} onSort={toggleAnggaranSort} align="right" className="px-3 py-3 text-right" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                        {sortedAnggaranRows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={activeTwIdx !== null ? 8 : 10}
                              className="px-4 py-10 text-center text-zinc-600 dark:text-zinc-400"
                            >
                              Belum ada data Sub Kegiatan atau laporan realisasi anggaran untuk filter ini.
                            </td>
                          </tr>
                        ) : (
                          sortedAnggaranRows.map((row) => (
                            <tr
                              key={row.kodeSubkegiatan}
                              className="hover:bg-stone-50/80 dark:hover:bg-zinc-800/40"
                            >
                              <td className="px-3 py-2.5">
                                <button
                                  type="button"
                                  title="Klik untuk melihat rincian realisasi belanja sub kegiatan ini"
                                  onClick={() => {
                                    setSelectedSubkegiatanFilter({
                                      kode: row.kodeSubkegiatan,
                                      nama: row.namaSubkegiatan,
                                    });
                                    setAnggaranViewTab('belanja');
                                  }}
                                  className="text-left group cursor-pointer"
                                >
                                  <div className="font-mono text-[11px] font-bold text-zinc-600 dark:text-zinc-400 group-hover:text-amber-700 dark:group-hover:text-amber-400">
                                    {row.kodeSubkegiatan}
                                  </div>
                                  <div className="font-semibold text-zinc-900 dark:text-zinc-100 group-hover:text-amber-700 dark:group-hover:text-amber-400 group-hover:underline decoration-dotted underline-offset-2">
                                    {row.namaSubkegiatan}
                                  </div>
                                </button>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                                {formatRupiah(row.paguRenja)}
                              </td>
                              {activeTwIdx !== null ? (
                                <>
                                  <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-zinc-700 dark:text-zinc-300">
                                    {formatRupiah(row.angkasSdTw[activeTwIdx])}
                                  </td>
                                  <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums whitespace-nowrap text-emerald-700 dark:text-emerald-400">
                                    {formatRupiah(
                                      row.realisasiSdTw[activeTwIdx]
                                    )}
                                  </td>
                                  <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${getCapaianBadgeClass(
                                        row.capSdTw[activeTwIdx]
                                      )}`}
                                    >
                                      {row.capSdTw[activeTwIdx] !== null
                                        ? `${row.capSdTw[activeTwIdx]}%`
                                        : '-'}
                                    </span>
                                  </td>
                                </>
                              ) : (
                                <>
                                  <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-zinc-700 dark:text-zinc-300">
                                    {formatRupiah(row.angkasTahunan)}
                                  </td>
                                  {[0, 1, 2, 3].map((idx) => (
                                    <td
                                      key={idx}
                                      className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap"
                                    >
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${getCapaianBadgeClass(
                                          row.capSdTw[idx]
                                        )}`}
                                      >
                                        {row.capSdTw[idx] !== null
                                          ? `${row.capSdTw[idx]}%`
                                          : '-'}
                                      </span>
                                    </td>
                                  ))}
                                </>
                              )}
                              <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums whitespace-nowrap text-emerald-700 dark:text-emerald-400">
                                {formatRupiah(row.realisasiTahunan)}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${getCapaianBadgeClass(
                                    row.capTahunan
                                  )}`}
                                >
                                  {row.capTahunan !== null
                                    ? `${row.capTahunan}%`
                                    : '-'}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                                {formatRupiah(row.sisaPagu)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TABEL 2: RANGKUMAN REALISASI BELANJA BERDASARKAN REKENING BELANJA */}
              {anggaranViewTab === 'rekening' && (
                <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs overflow-hidden">
                  <div className="max-h-[65vh] overflow-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 z-10 bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-mono uppercase text-zinc-700 dark:text-zinc-300">
                        <tr>
                          <SortableTh label="Kode Rekening" sortKey="kode" activeKey={rekeningSortKey} sortDir={rekeningSortDir} onSort={toggleRekeningSort} className="px-3 py-3" />
                          <SortableTh label="Nama Rekening Belanja" sortKey="nama" activeKey={rekeningSortKey} sortDir={rekeningSortDir} onSort={toggleRekeningSort} className="px-3 py-3 min-w-[260px]" />
                          <SortableTh label="Sub Kegiatan" sortKey="subCount" activeKey={rekeningSortKey} sortDir={rekeningSortDir} onSort={toggleRekeningSort} align="right" className="px-3 py-3 text-right" />
                          <SortableTh label="Jml Transaksi" sortKey="docCount" activeKey={rekeningSortKey} sortDir={rekeningSortDir} onSort={toggleRekeningSort} align="right" className="px-3 py-3 text-right" />
                          <SortableTh label="Total Nilai Realisasi" sortKey="total" activeKey={rekeningSortKey} sortDir={rekeningSortDir} onSort={toggleRekeningSort} align="right" className="px-3 py-3 text-right" />
                          <SortableTh label="Porsi (%)" sortKey="share" activeKey={rekeningSortKey} sortDir={rekeningSortDir} onSort={toggleRekeningSort} align="right" className="px-3 py-3 text-right" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                        {sortedRekeningRows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-4 py-10 text-center text-zinc-600 dark:text-zinc-400"
                            >
                              Belum ada rangkuman rekening belanja untuk filter ini.
                            </td>
                          </tr>
                        ) : (
                          sortedRekeningRows.map((rek) => (
                            <tr
                              key={rek.kodeRekening}
                              className="hover:bg-stone-50/80 dark:hover:bg-zinc-800/40"
                            >
                              <td className="px-3 py-2.5 font-mono font-bold text-zinc-800 dark:text-zinc-200 whitespace-nowrap">
                                {rek.kodeRekening}
                              </td>
                              <td className="px-3 py-2.5 font-semibold text-zinc-900 dark:text-zinc-100">
                                {rek.namaRekening}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                                {rek.subkegiatanCount}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                                <button
                                  type="button"
                                  title="Klik untuk melihat rincian realisasi belanja rekening ini"
                                  onClick={() => {
                                    setSelectedRekeningFilter(rek.kodeRekening);
                                    setAnggaranViewTab('belanja');
                                  }}
                                  className="px-2.5 py-0.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 font-bold underline decoration-dotted underline-offset-2 transition-colors"
                                >
                                  {rek.docCount}
                                </button>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums whitespace-nowrap text-emerald-700 dark:text-emerald-400">
                                {formatRupiah(rek.totalRealisasi)}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                                {rek.sharePersen !== null
                                  ? `${rek.sharePersen}%`
                                  : '-'}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TABEL 3: RINCIAN REALISASI BELANJA (FOKUS 7 KOLOM + EDIT) */}
              {anggaranViewTab === 'belanja' && (
                <div className="space-y-2">
                  {selectedSubkegiatanFilter && (
                    <div className="px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-amber-900 dark:text-amber-200">
                        Menampilkan rincian belanja untuk Sub Kegiatan:{' '}
                        <strong className="font-mono">
                          {selectedSubkegiatanFilter.kode}
                        </strong>{' '}
                        - {selectedSubkegiatanFilter.nama}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedSubkegiatanFilter(null)}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-amber-500/40 text-amber-800 dark:text-amber-300 font-bold inline-flex items-center gap-1"
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                        <span>Tampilkan Semua Sub Kegiatan</span>
                      </button>
                    </div>
                  )}
                  {selectedRekeningFilter && (
                    <div className="px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-amber-900 dark:text-amber-200">
                        Menampilkan rincian belanja untuk Kode Rekening:{' '}
                        <strong className="font-mono">{selectedRekeningFilter}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedRekeningFilter(null)}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-amber-500/40 text-amber-800 dark:text-amber-300 font-bold inline-flex items-center gap-1"
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                        <span>Tampilkan Semua Rekening</span>
                      </button>
                    </div>
                  )}
                  <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs overflow-hidden">
                  <div className="max-h-[65vh] overflow-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 z-10 bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-mono uppercase text-zinc-700 dark:text-zinc-300">
                        <tr>
                          <SortableTh label="Tanggal Dokumen" sortKey="tanggal" activeKey={belanjaSortKey} sortDir={belanjaSortDir} onSort={toggleBelanjaSort} className="px-3 py-3" />
                          <SortableTh label="Sub Kegiatan" sortKey="sub" activeKey={belanjaSortKey} sortDir={belanjaSortDir} onSort={toggleBelanjaSort} className="px-3 py-3 min-w-[200px]" />
                          <SortableTh label="Rekening Belanja" sortKey="rekening" activeKey={belanjaSortKey} sortDir={belanjaSortDir} onSort={toggleBelanjaSort} className="px-3 py-3 min-w-[200px]" />
                          <SortableTh label="Keterangan Dokumen" sortKey="keterangan" activeKey={belanjaSortKey} sortDir={belanjaSortDir} onSort={toggleBelanjaSort} className="px-3 py-3 min-w-[240px]" />
                          <SortableTh label="Nilai Realisasi" sortKey="nilai" activeKey={belanjaSortKey} sortDir={belanjaSortDir} onSort={toggleBelanjaSort} align="right" className="px-3 py-3 text-right" />
                          <th className="px-3 py-3 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                        {sortedBelanjaItems.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-4 py-10 text-center text-zinc-600 dark:text-zinc-400"
                            >
                              Belum ada rincian realisasi belanja yang diimpor untuk bulan/tahun ini.
                            </td>
                          </tr>
                        ) : (
                          sortedBelanjaItems.map((it) => (
                            <tr
                              key={it.id}
                              className="hover:bg-stone-50/80 dark:hover:bg-zinc-800/40 align-top"
                            >
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                <div className="font-bold text-zinc-900 dark:text-zinc-100">
                                  {getMonthLabel(it.month)}
                                </div>
                                <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                                  {it.tanggalDokumen || '-'}
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                                  {it.kodeSubkegiatan}
                                </div>
                                <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                  {it.namaSubkegiatan}
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                                  {it.kodeRekening}
                                </div>
                                <div className="text-zinc-800 dark:text-zinc-200">
                                  {it.namaRekening}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-zinc-700 dark:text-zinc-300 max-w-sm whitespace-pre-line">
                                {it.keteranganDokumen || '-'}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums whitespace-nowrap text-emerald-700 dark:text-emerald-400">
                                {formatRupiah(it.nilaiRealisasi)}
                              </td>
                              <td className="px-3 py-2.5 text-center whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => setEditingBelanjaItem(it)}
                                  className="min-h-8 px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-amber-500/15 text-zinc-800 dark:text-zinc-200 font-semibold text-[11px] inline-flex items-center gap-1"
                                >
                                  <Edit3 className="w-3 h-3" aria-hidden="true" />
                                  <span>Edit</span>
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
                </div>
              )}

              {/* Modal Edit Baris Realisasi Belanja */}
              {editingBelanjaItem && (
                <EditBelanjaItemModal
                  item={editingBelanjaItem}
                  onSave={handleSaveEditedBelanjaItem}
                  onDelete={handleDeleteSingleBelanjaItem}
                  onClose={() => setEditingBelanjaItem(null)}
                />
              )}

              {/* Modal Konfirmasi Reset Data Anggaran */}
              {confirmResetAnggaran && (
                <ModalPortal
                  onClose={() => setConfirmResetAnggaran(null)}
                  maxWidthClass="max-w-md"
                  ariaLabelledBy="reset-anggaran-title"
                >
                  <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-center justify-between gap-3">
                    <h3 id="reset-anggaran-title" className="text-sm font-bold">
                      Konfirmasi Reset Data Realisasi Anggaran
                    </h3>
                    <button
                      type="button"
                      onClick={() => setConfirmResetAnggaran(null)}
                      aria-label="Tutup dialog"
                      className="min-w-8 min-h-8 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="p-5 text-xs text-zinc-700 dark:text-zinc-300 space-y-2">
                    {confirmResetAnggaran.mode === 'month' ? (
                      <p>
                        Apakah Anda yakin ingin menghapus seluruh data realisasi belanja bulan{' '}
                        <strong>
                          {getMonthLabel(confirmResetAnggaran.month)}{' '}
                          {confirmResetAnggaran.year}
                        </strong>
                        ?
                      </p>
                    ) : (
                      <p>
                        Apakah Anda yakin ingin mereset seluruh data realisasi anggaran dan belanja tahun{' '}
                        <strong>{confirmResetAnggaran.year}</strong>?
                      </p>
                    )}
                  </div>
                  <div className="px-5 py-3 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setConfirmResetAnggaran(null)}
                      className="min-h-9 px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-bold"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          confirmResetAnggaran.mode === 'month' &&
                          onDeleteRealisasiAnggaranBulan
                        ) {
                          onDeleteRealisasiAnggaranBulan(
                            confirmResetAnggaran.year,
                            confirmResetAnggaran.month
                          );
                          if (
                            anggaranMonthFilter === confirmResetAnggaran.month
                          ) {
                            setAnggaranMonthFilter('all');
                          }
                          setAnggaranImportStatus({
                            type: 'success',
                            message: `Data bulan ${getMonthLabel(
                              confirmResetAnggaran.month
                            )} ${confirmResetAnggaran.year} berhasil direset.`,
                          });
                        } else if (
                          confirmResetAnggaran.mode === 'year' &&
                          onResetRealisasiAnggaranYear
                        ) {
                          onResetRealisasiAnggaranYear(confirmResetAnggaran.year);
                          setAnggaranMonthFilter('all');
                          setAnggaranImportStatus({
                            type: 'success',
                            message: `Seluruh data realisasi anggaran tahun ${confirmResetAnggaran.year} berhasil direset.`,
                          });
                        }
                        setConfirmResetAnggaran(null);
                      }}
                      className="min-h-9 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold"
                    >
                      Ya, Reset Data
                    </button>
                  </div>
                </ModalPortal>
              )}
            </section>
          );
        })()
      ) : (
        /* TAB 1: REALISASI KINERJA */
        <section
          id="realisasi-panel-kinerja"
          role="tabpanel"
          aria-labelledby="realisasi-tab-kinerja"
          className="space-y-4"
        >
          {!isEditable && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-rose-800 dark:text-rose-300 font-medium">
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  <strong>
                    Periode Realisasi {tahapan} {selectedYear} Terkunci (Mode Baca):
                  </strong>{' '}
                  Aktifkan periode untuk menginput atau mengubah formula realisasi kinerja.
                </span>
              </div>
              {onOpenPeriodeSettings && (
                <button
                  type="button"
                  onClick={onOpenPeriodeSettings}
                  className="min-h-9 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold shrink-0"
                >
                  Atur Periode
                </button>
              )}
            </div>
          )}

          {/* Toolbar Filter & Ringkasan */}
          <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Left: Real Live Stats */}
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div>
                  <span className="text-zinc-600 dark:text-zinc-400">
                    Indikator Aktif:{' '}
                  </span>
                  <strong className="font-mono text-zinc-900 dark:text-zinc-100 tabular-nums">
                    {stats.total}
                  </strong>
                </div>
                <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                <div>
                  <span className="text-zinc-600 dark:text-zinc-400">
                    Memiliki Capaian:{' '}
                  </span>
                  <strong className="font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {stats.filledCount} / {stats.total}
                  </strong>
                </div>
                <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                <div>
                  <span className="text-zinc-600 dark:text-zinc-400">
                    Rata-Rata Capaian Tahunan:{' '}
                  </span>
                  <strong className="font-mono text-amber-700 dark:text-amber-400 tabular-nums">
                    {stats.avgCap !== null ? `${stats.avgCap}%` : '-'}
                  </strong>
                </div>
                {stats.selectedTwLabel && (
                  <>
                    <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                    <div>
                      <span className="text-zinc-600 dark:text-zinc-400">
                        Rata-Rata Capaian {stats.selectedTwLabel}:{' '}
                      </span>
                      <strong className="font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {stats.selectedTwAvgCap !== null
                          ? `${stats.selectedTwAvgCap}%`
                          : '-'}
                      </strong>
                    </div>
                  </>
                )}
              </div>

              {/* Right: Display Mode, Table Mode & Export */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div
                  role="group"
                  aria-label="Mode Tampilan Periode Realisasi"
                  className="flex items-center gap-1 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800"
                >
                  <button
                    type="button"
                    aria-pressed={displayMode === 'sd_tw'}
                    onClick={() => setDisplayMode('sd_tw')}
                    className={`min-h-8 px-3 py-1 text-xs font-bold rounded-lg transition-colors ${
                      displayMode === 'sd_tw'
                        ? 'bg-amber-700 text-white'
                        : 'text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    Capaian s.d. TW I-IV
                  </button>
                  <button
                    type="button"
                    aria-pressed={displayMode === 'murni_tw'}
                    onClick={() => setDisplayMode('murni_tw')}
                    className={`min-h-8 px-3 py-1 text-xs font-bold rounded-lg transition-colors ${
                      displayMode === 'murni_tw'
                        ? 'bg-amber-700 text-white'
                        : 'text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    Realisasi per TW
                  </button>
                </div>

                <div
                  role="group"
                  aria-label="Mode Tampilan Tabel Realisasi"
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

                <button
                  type="button"
                  disabled={filteredRows.length === 0}
                  onClick={() =>
                    downloadXlsxFile(
                      `Realisasi_Kinerja_${levelFilter}_${tahapan}_${selectedYear}.xlsx`,
                      buildRealisasiKinerjaExportSheets({
                        rows: kinerjaSort.sortedRows,
                      })
                    )
                  }
                  title="Ekspor Realisasi Kinerja ke Excel (.xlsx)"
                  className="h-9 px-3 rounded-xl bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 disabled:opacity-50 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>Ekspor Excel</span>
                </button>
              </div>
            </div>

            {/* Row 2: Hierarki Pohon, Filter TW, Toggle Pohon Induk & Filter Belum Terisi */}
            <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800">
                <GitFork className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400 ml-1.5 shrink-0" aria-hidden="true" />
                <select
                  aria-label="Pilih Level Pohon Kinerja Realisasi"
                  value={levelFilter}
                  onChange={(e) => setLevelFilter(e.target.value as PohonLevelFilter)}
                  className="min-h-8 px-2.5 py-1 text-xs font-bold rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-600"
                >
                  <option value="subkegiatan">
                    Sub Kegiatan ({computed.subkegiatanRows.length})
                  </option>
                  <option value="kegiatan">
                    Kegiatan ({computed.kegiatanRows.length})
                  </option>
                  <option value="program">
                    Indikator Program ({computed.programRows.length})
                  </option>
                  <option value="sasaran">
                    Sasaran / IKU ({computed.sasaranRows.length})
                  </option>
                  <option value="tujuan">
                    Indikator Tujuan ({computed.tujuanRows.length})
                  </option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800">
                <TrendingUp
                  className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 ml-1.5 shrink-0"
                  aria-hidden="true"
                />
                <select
                  aria-label="Filter Kolom Capaian per Triwulan"
                  value={String(capaianTwFilter)}
                  onChange={(e) => {
                    const v = e.target.value;
                    setTwUserTouched(true);
                    setCapaianTwFilter(
                      v === 'tahunan' ? 'tahunan' : (Number(v) as 1 | 2 | 3 | 4)
                    );
                  }}
                  className="min-h-8 px-2.5 py-1 text-xs font-bold rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-600"
                >
                  <option value="1">Capaian s.d. TW I</option>
                  <option value="2">Capaian s.d. TW II</option>
                  <option value="3">Capaian s.d. TW III</option>
                  <option value="4">Capaian s.d. TW IV</option>
                  <option value="tahunan">Capaian Tahunan</option>
                </select>
              </div>

              {parentLevelMeta && (
                <button
                  type="button"
                  aria-pressed={groupByParent}
                  onClick={() => setGroupByParent((prev) => !prev)}
                  title={`Tampilkan atau sembunyikan baris induk (${parentLevelMeta.label}) di atas turunannya`}
                  className={`min-h-10 px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                    groupByParent
                      ? 'bg-amber-700 border-amber-700 text-white'
                      : 'bg-stone-100 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-amber-500'
                  }`}
                >
                  <GitFork className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Pohon {parentLevelMeta.label}</span>
                </button>
              )}

              <button
                type="button"
                aria-pressed={onlyUnfilled}
                onClick={() => setOnlyUnfilled((prev) => !prev)}
                title={`Filter hanya indikator yang belum terisi realisasi pada ${
                  capaianTwFilter === 'tahunan'
                    ? 'Tahunan'
                    : `TW ${twRomanList[capaianTwFilter - 1]}`
                }`}
                className={`min-h-10 px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                  onlyUnfilled
                    ? 'bg-rose-600 border-rose-600 text-white'
                    : 'bg-stone-100 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-rose-400'
                }`}
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Belum Terisi{' '}
                  {capaianTwFilter === 'tahunan'
                    ? 'Tahunan'
                    : `TW ${twRomanList[capaianTwFilter - 1]}`}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] ${
                    onlyUnfilled
                      ? 'bg-rose-700 text-white'
                      : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200'
                  }`}
                >
                  {unfilledCount}
                </span>
              </button>
            </div>

            {/* Row 3: Pencarian, Pengampu & Bidang */}
            <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800/80 grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <div className="relative md:col-span-5">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  aria-label="Cari kode, indikator, atau pengampu"
                  placeholder="Cari kode, nama, indikator, atau pengampu..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 min-h-9"
                />
              </div>

              <div className="md:col-span-4">
                <SearchablePengampuFilter
                  distinctPengampu={distinctPengampu}
                  selectedPengampu={selectedPengampuFilter}
                  onSelectPengampu={setSelectedPengampuFilter}
                />
              </div>

              <div className="flex items-center gap-1.5 md:col-span-3">
                <Building2
                  className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400 shrink-0"
                  aria-hidden="true"
                />
                <select
                  aria-label="Filter Berdasarkan Bidang"
                  value={selectedBidangFilter}
                  onChange={(e) => setSelectedBidangFilter(e.target.value)}
                  className="w-full min-h-9 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                >
                  <option value="all">Semua Bidang</option>
                  {bidangList.map((bid) => (
                    <option key={bid.id} value={bid.id}>
                      {bid.singkatan}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Empty State */}
          {currentRows.length === 0 ? (
            <div className="p-8 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-center space-y-3 shadow-xs">
              <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Belum ada data aktif (Pagu &gt; Rp 0) pada Renja {tahapan} Tahun{' '}
                {selectedYear}.
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
                Realisasi kinerja mencatat capaian indikator aktif yang memiliki pagu anggaran di Data Renja {tahapan}.
              </p>
              <button
                type="button"
                onClick={onSwitchToRenja}
                className="min-h-9 px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <CalendarCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Buka Halaman Data Renja ({tahapan})</span>
              </button>
            </div>
          ) : (
            /* Tabel Scrollable dengan Header Sticky */
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 max-h-[68vh] overflow-y-auto overflow-x-auto shadow-xs w-full max-w-full">
              {tableViewMode === 'ringkas' ? (
                <table
                  className={`w-full text-xs text-left border-collapse table-fixed ${
                    visibleTwIndices.length >= 4
                      ? 'min-w-[940px] xl:min-w-0'
                      : visibleTwIndices.length >= 2
                      ? 'min-w-[780px] xl:min-w-0'
                      : 'min-w-[700px] xl:min-w-0'
                  }`}
                >
                  <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
                    <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                      <SortableTh label={levelColumnTitle} sortKey="nama" activeKey={kinerjaSort.sortKey} sortDir={kinerjaSort.sortDir} onSort={kinerjaSort.toggleSort} className="py-3 px-3 font-semibold w-[22%]" />
                      <SortableTh label="Indikator" sortKey="indikator" activeKey={kinerjaSort.sortKey} sortDir={kinerjaSort.sortDir} onSort={kinerjaSort.toggleSort} className="py-3 px-3 font-semibold w-[20%]" />
                      <SortableTh label="Target Tahunan" sortKey="target" activeKey={kinerjaSort.sortKey} sortDir={kinerjaSort.sortDir} onSort={kinerjaSort.toggleSort} align="right" className="py-3 px-2 font-semibold w-[11%] text-right" />
                      {visibleTwIndices.map((qIdx) => (
                        <SortableTh
                          key={qIdx}
                          label={
                            displayMode === 'sd_tw'
                              ? `s.d. TW ${twRomanList[qIdx]}`
                              : `TW ${twRomanList[qIdx]}`
                          }
                          sortKey={`tw${qIdx}` as 'tw0' | 'tw1' | 'tw2' | 'tw3'}
                          activeKey={kinerjaSort.sortKey}
                          sortDir={kinerjaSort.sortDir}
                          onSort={kinerjaSort.toggleSort}
                          align="center"
                          className="py-3 px-1.5 font-semibold w-[8%] text-center"
                        />
                      ))}
                      <SortableTh label={activeCapaianCol.label} sortKey="capaian" activeKey={kinerjaSort.sortKey} sortDir={kinerjaSort.sortDir} onSort={kinerjaSort.toggleSort} align="center" className="py-3 px-2 font-semibold w-[10%] text-center" />
                      <th className="py-3 px-2 font-semibold w-[6%] text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
                    {renderKinerjaTbody(false)}
                  </tbody>
                </table>
              ) : (
                <table
                  className={`w-full text-xs text-left border-collapse table-fixed ${
                    visibleTwIndices.length >= 4
                      ? 'min-w-[980px] xl:min-w-0'
                      : visibleTwIndices.length >= 2
                      ? 'min-w-[820px] xl:min-w-0'
                      : 'min-w-[740px] xl:min-w-0'
                  }`}
                >
                  <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
                    <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                      <SortableTh label={`${levelColumnTitle} & Indikator`} sortKey="nama" activeKey={kinerjaSort.sortKey} sortDir={kinerjaSort.sortDir} onSort={kinerjaSort.toggleSort} className="py-3 px-3 font-semibold w-[26%]" />
                      <SortableTh label="Formula Realisasi" sortKey="formula" activeKey={kinerjaSort.sortKey} sortDir={kinerjaSort.sortDir} onSort={kinerjaSort.toggleSort} className="py-3 px-2.5 font-semibold w-[15%]" />
                      <SortableTh label="Target Tahunan" sortKey="target" activeKey={kinerjaSort.sortKey} sortDir={kinerjaSort.sortDir} onSort={kinerjaSort.toggleSort} align="right" className="py-3 px-2 font-semibold w-[11%] text-right" />
                      {visibleTwIndices.map((qIdx) => (
                        <SortableTh
                          key={qIdx}
                          label={
                            displayMode === 'sd_tw'
                              ? `s.d. TW ${twRomanList[qIdx]}`
                              : `TW ${twRomanList[qIdx]}`
                          }
                          sortKey={`tw${qIdx}` as 'tw0' | 'tw1' | 'tw2' | 'tw3'}
                          activeKey={kinerjaSort.sortKey}
                          sortDir={kinerjaSort.sortDir}
                          onSort={kinerjaSort.toggleSort}
                          align="center"
                          className="py-3 px-1.5 font-semibold w-[8.5%] text-center"
                        />
                      ))}
                      <SortableTh label={activeCapaianCol.label} sortKey="capaian" activeKey={kinerjaSort.sortKey} sortDir={kinerjaSort.sortDir} onSort={kinerjaSort.toggleSort} align="center" className="py-3 px-2 font-semibold w-[9%] text-center" />
                      <th className="py-3 px-2 font-semibold w-[6%] text-center">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
                    {renderKinerjaTbody(true)}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </section>
      )}

      {/* Modal Detail & Input Formula Realisasi Kinerja */}
      {activeModalRow && activeModal && (
        <RealisasiKinerjaModal
          tahapan={tahapan}
          selectedYear={selectedYear}
          row={activeModalRow}
          byNodeKey={computed.byNodeKey}
          isEditable={isEditable}
          twAktif={twAktif}
          initialViewMode={activeModal.mode}
          onSave={onSaveRealisasiKinerja}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
};

interface EditBelanjaItemModalProps {
  item: RealisasiBelanjaItem;
  onSave: (updated: RealisasiBelanjaItem) => void;
  onDelete: (item: RealisasiBelanjaItem) => void;
  onClose: () => void;
}

const EditBelanjaItemModal: React.FC<EditBelanjaItemModalProps> = ({
  item,
  onSave,
  onDelete,
  onClose,
}) => {
  const [tanggalDokumen, setTanggalDokumen] = useState(item.tanggalDokumen);
  const [kodeSubkegiatan, setKodeSubkegiatan] = useState(item.kodeSubkegiatan);
  const [namaSubkegiatan, setNamaSubkegiatan] = useState(item.namaSubkegiatan);
  const [kodeRekening, setKodeRekening] = useState(item.kodeRekening);
  const [namaRekening, setNamaRekening] = useState(item.namaRekening);
  const [keteranganDokumen, setKeteranganDokumen] = useState(
    item.keteranganDokumen
  );
  const [nilaiRealisasi, setNilaiRealisasi] = useState<number>(
    item.nilaiRealisasi
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numNilai = Number(nilaiRealisasi) || 0;
    onSave({
      ...item,
      tanggalDokumen: tanggalDokumen.trim(),
      kodeSubkegiatan: kodeSubkegiatan.trim(),
      namaSubkegiatan: namaSubkegiatan.trim(),
      kodeRekening: kodeRekening.trim(),
      namaRekening: namaRekening.trim(),
      keteranganDokumen: keteranganDokumen.trim(),
      nilaiRealisasi: numNilai,
      nilaiNetto: numNilai,
    });
  };

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-xl"
      ariaLabelledBy="edit-belanja-modal-title"
    >
      <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
        <div>
          <div className="text-[11px] font-mono text-amber-300 font-bold uppercase">
            {getMonthLabel(item.month)} {item.year}
          </div>
          <h3 id="edit-belanja-modal-title" className="text-sm font-bold mt-0.5">
            Edit Baris Realisasi Belanja
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup dialog"
          className="min-w-8 min-h-8 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <form
        id="edit-belanja-form"
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-5 space-y-3 text-xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
              Tanggal Dokumen
            </label>
            <input
              type="text"
              value={tanggalDokumen}
              onChange={(e) => setTanggalDokumen(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
              Nilai Realisasi (Rp)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={nilaiRealisasi}
              onChange={(e) => {
                const digits = e.target.value.replace(/[^\d]/g, '');
                setNilaiRealisasi(digits === '' ? 0 : Number(digits));
              }}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono font-bold"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
              Kode Sub Kegiatan
            </label>
            <input
              type="text"
              value={kodeSubkegiatan}
              onChange={(e) => setKodeSubkegiatan(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
              Nama Sub Kegiatan
            </label>
            <input
              type="text"
              value={namaSubkegiatan}
              onChange={(e) => setNamaSubkegiatan(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
              Kode Rekening
            </label>
            <input
              type="text"
              value={kodeRekening}
              onChange={(e) => setKodeRekening(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
              Nama Rekening
            </label>
            <input
              type="text"
              value={namaRekening}
              onChange={(e) => setNamaRekening(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
            Keterangan Dokumen
          </label>
          <textarea
            rows={3}
            value={keteranganDokumen}
            onChange={(e) => setKeteranganDokumen(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          />
        </div>
      </form>

      <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs shrink-0">
        <button
          type="button"
          onClick={() => onDelete(item)}
          className="min-h-9 px-3 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-bold inline-flex items-center gap-1.5"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Hapus Baris</span>
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-9 px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-bold"
          >
            Batal
          </button>
          <button
            type="submit"
            form="edit-belanja-form"
            className="min-h-9 px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold inline-flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Simpan Perubahan</span>
          </button>
        </div>
      </div>
    </ModalPortal>
  );
};
