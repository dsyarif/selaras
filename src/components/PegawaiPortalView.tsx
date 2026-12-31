/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GitFork,
  ClipboardList,
  ListChecks,
  TrendingUp,
  Sun,
  Moon,
  LogOut,
  ShieldCheck,
  Lock,
  KeyRound,
  X,
  CheckCircle2,
  Check,
  Sparkles,
  ChevronDown,
  ChevronRight,
  CalendarRange,
  Plus,
  Users,
  User,
  FileText,
  BookOpen,
  RefreshCw,
  GripVertical,
  Type,
  Clock,
  Edit3,
  MessageSquare,
} from 'lucide-react';
import {
  MasterBidang,
  MasterPegawai,
  MasterSatuan,
  MasterWaliKota,
} from '../types/master';
import {
  AngkasDatabaseState,
  LkjDatabaseState,
  LkjNarrativeRecord,
  LkjPeriodeType,
  MonitoringQuarter,
  P3kpwPeriodeType,
  PegawaiMonitoringState,
  PegawaiMonitoringStatus,
  PeriodeSettingsState,
  RealisasiDatabaseState,
  RealisasiKinerjaRecord,
  RealisasiRasioPeriodInput,
  RenaksiDatabaseState,
  RenaksiLevelType,
  RenaksiRecord,
  RenaksiTipeIndikator,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
  RenstraTujuan,
  UraianTugasDatabaseState,
  UraianTugasPeriodeMode,
  UraianTugasRecord,
} from '../types/renstra';
import { RENSTRA_YEARS } from '../utils/cascadingRenstraData';
import { SearchablePegawaiSelect } from './SearchablePegawaiSelect';
import { InfoTooltip } from './InfoTooltip';
import {
  AuthSession,
  buildPegawaiPohonKinerjaTree,
  nipListIncludes,
  normalizeNipKey,
  PegawaiPohonNode,
} from '../utils/authSession';
import {
  getYearTwAccess,
  isYearRenaksiTargetEditable,
} from '../utils/periodeSettings';
import {
  getPegawaiMonitoringRecord,
  getPegawaiMonitoringStatus,
  lkjPeriodeToMonitoringQuarter,
  MONITORING_STATUS_META,
} from '../utils/pegawaiMonitoringData';
import {
  autoDistributeTargetToTriwulan,
  calculateSdTriwulan,
  makeRenaksiKey,
  TIPE_INDIKATOR_LABELS,
} from '../utils/renaksiData';
import {
  computeAllRealisasiRows,
  computeCapaianPercent,
  computeRealisasiSdTriwulan,
  ComputedRealisasiRow,
  FORMULA_SHORT_LABELS,
  getLastNonNull,
  makeRealisasiKey,
  roundClean,
} from '../utils/realisasiData';
import {
  computeUraianTugasMetrics,
  getP3kpwActiveQuarterIndices,
  getP3kpwPeriodeLabel,
  getP3kpwPeriodeType,
  getTargetTotalFromQuarters,
  getUraianTugasPeriodeLabel,
  getUraianTugasQuarterSlots,
  isP3kpwRecord,
  matchesUraianTugasTahapan,
  matchesUraianTugasYear,
  normalizeQuarterlyNullableTuple,
  normalizeUraianTugasState,
  QuarterlyNullableTuple,
  sortUraianTugasByUrutan,
  UraianTugasQuarterSlot,
} from '../utils/uraianTugasData';
import { formatAuditStamp } from '../utils/auditTrail';
import { ModalPortal } from './ModalPortal';
import { SelarasLogo } from './SelarasLogo';
import { DokumenPkPreviewView } from './DokumenPkPreviewView';
import { DokumenLkjPreviewView } from './DokumenLkjPreviewView';
import { inferTingkatJabatanPk } from '../utils/masterData';
import { UiPreferences } from '../utils/uiPreferences';

interface PegawaiPortalViewProps {
  session: AuthSession;
  pegawai: MasterPegawai;
  pegawaiList: MasterPegawai[];
  bidangList: MasterBidang[];
  satuanList: MasterSatuan[];
  waliKota?: MasterWaliKota;
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  renaksiState: RenaksiDatabaseState;
  angkasState: AngkasDatabaseState;
  realisasiState: RealisasiDatabaseState;
  uraianTugasState: UraianTugasDatabaseState;
  lkjState: LkjDatabaseState;
  monitoringState?: PegawaiMonitoringState;
  periodeSettings: PeriodeSettingsState;
  selectedYear: number;
  setSelectedYear: (year: number) => void;
  renstraYears?: number[];
  defaultLkjPeriode?: LkjPeriodeType;
  tahapan: RenjaTahapanType;
  setTahapan: (tahapan: RenjaTahapanType) => void;
  isEditable: boolean;
  isDark: boolean;
  setIsDark: (dark: boolean) => void;
  uiPrefs?: UiPreferences;
  onChangeUiPrefs?: (next: UiPreferences) => void;
  onSaveRenaksiRecord: (
    tahapan: RenjaTahapanType,
    record: RenaksiRecord
  ) => void;
  onSaveRealisasiKinerja: (
    tahapan: RenjaTahapanType,
    record: RealisasiKinerjaRecord
  ) => void;
  onSaveUraianTugas: (item: UraianTugasRecord) => void;
  onReorderUraianTugas?: (updates: { id: string; urutan: number }[]) => void;
  onSaveLkjNarrative: (record: LkjNarrativeRecord) => void;
  onUpdateMonitoringStatus?: (params: {
    year: number;
    tw: MonitoringQuarter;
    pegawaiNip: string;
    status: PegawaiMonitoringStatus;
    catatan?: string;
  }) => void;
  onUpdatePegawaiPassword: (pegawaiId: string, newPassword: string) => void;
  onSwitchToAdmin?: () => void;
  onSelectPreviewPegawai?: (nip: string) => void;
  onRefreshCloudData?: () => Promise<boolean>;
  isCloudEnabled?: boolean;
  onLogout: () => void;
}

const LEVEL_LABELS: Record<RenaksiLevelType, string> = {
  indikator_tujuan: 'Indikator Tujuan',
  indikator_sasaran: 'Indikator Sasaran',
  indikator_program: 'Indikator Program',
  kegiatan: 'Kegiatan',
  subkegiatan: 'Sub Kegiatan',
};

function formatNum(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '-';
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(
    val
  );
}

function formatPercent(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '-';
  return `${new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(val)}%`;
}

function getCapaianTone(val: number | null): string {
  if (val === null) {
    return 'bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700';
  }
  if (val >= 90) {
    return 'bg-emerald-500/15 text-emerald-800 border-emerald-500/30 dark:text-emerald-300';
  }
  if (val >= 70) {
    return 'bg-amber-500/15 text-amber-800 border-amber-500/30 dark:text-amber-300';
  }
  return 'bg-rose-500/15 text-rose-800 border-rose-500/30 dark:text-rose-300';
}

function parseNullableInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed.replace(',', '.'));
  return Number.isFinite(num) ? num : null;
}

export const PegawaiPortalView: React.FC<PegawaiPortalViewProps> = ({
  session,
  pegawai,
  pegawaiList,
  bidangList,
  satuanList,
  waliKota,
  tujuans,
  programs,
  renjaState,
  renaksiState,
  angkasState,
  realisasiState,
  uraianTugasState,
  lkjState,
  monitoringState,
  periodeSettings,
  selectedYear,
  setSelectedYear,
  renstraYears = [...RENSTRA_YEARS],
  defaultLkjPeriode = 'tw1',
  tahapan,
  setTahapan,
  isEditable,
  isDark,
  setIsDark,
  uiPrefs,
  onChangeUiPrefs,
  onSaveRenaksiRecord,
  onSaveRealisasiKinerja,
  onSaveUraianTugas,
  onReorderUraianTugas,
  onSaveLkjNarrative,
  onUpdateMonitoringStatus,
  onUpdatePegawaiPassword,
  onSwitchToAdmin,
  onSelectPreviewPegawai,
  onRefreshCloudData,
  isCloudEnabled,
  onLogout,
}) => {
  const [isRefreshingCloud, setIsRefreshingCloud] = useState<boolean>(false);
  const [activePortalTab, setActivePortalTab] = useState<
    'pohon' | 'uraian_tugas' | 'dokumen_pk' | 'dokumen_lkj'
  >('pohon');
  const [pohonDisplayMode, setPohonDisplayMode] = useState<'tree' | 'list'>(
    'list'
  );
  const [collapsedNodes, setCollapsedNodes] = useState<Record<string, boolean>>(
    {}
  );
  const [toastMsg, setToastMsg] = useState<string>('');

  // Modal: Edit Target Renaksi
  const [editingRenaksiRow, setEditingRenaksiRow] =
    useState<ComputedRealisasiRow | null>(null);
  const [renaksiTipe, setRenaksiTipe] =
    useState<RenaksiTipeIndikator>('akumulatif');
  const [renaksiTw, setRenaksiTw] = useState<[string, string, string, string]>([
    '0',
    '0',
    '0',
    '0',
  ]);
  const [renaksiCatatan, setRenaksiCatatan] = useState<string>('');

  // Modal: Edit Realisasi Kinerja (Pohon Kinerja)
  const [editingRealRow, setEditingRealRow] =
    useState<ComputedRealisasiRow | null>(null);
  const [realNilaiTw, setRealNilaiTw] = useState<
    [string, string, string, string]
  >(['', '', '', '']);
  const [realRasioTw, setRealRasioTw] = useState<
    { pembilang: string; penyebut: string }[]
  >([
    { pembilang: '', penyebut: '' },
    { pembilang: '', penyebut: '' },
    { pembilang: '', penyebut: '' },
    { pembilang: '', penyebut: '' },
  ]);
  const [realCatatan, setRealCatatan] = useState<string>('');

  // Inline quick realization & drag-drop ordering for Uraian Tugas
  const [portalP3Filter, setPortalP3Filter] = useState<
    'all' | P3kpwPeriodeType
  >('all');
  const [portalUtRealDrafts, setPortalUtRealDrafts] = useState<
    Record<string, [string, string, string, string]>
  >({});
  const [savedUtId, setSavedUtId] = useState<string | null>(null);
  const [portalPkNilaiDrafts, setPortalPkNilaiDrafts] = useState<
    Record<string, [string, string, string, string]>
  >({});
  const [portalPkRasioDrafts, setPortalPkRasioDrafts] = useState<
    Record<string, { pembilang: string; penyebut: string }[]>
  >({});
  const [savedPkRowKey, setSavedPkRowKey] = useState<string | null>(null);
  const [utDraggedId, setUtDraggedId] = useState<string | null>(null);
  const [utDragOverId, setUtDragOverId] = useState<string | null>(null);

  // Typography popover state
  const [isUiPrefsOpen, setIsUiPrefsOpen] = useState<boolean>(false);

  // Modal: Tambah Uraian Tugas Pribadi
  const isPegawaiP3kpw = pegawai.statusKepegawaian === 'P3KPW';
  const effectiveTahapan: RenjaTahapanType = isPegawaiP3kpw
    ? 'Penetapan'
    : tahapan;
  const portalIsEditable = isPegawaiP3kpw
    ? periodeSettings.tahunRenja[selectedYear]?.penetapanAktif ?? true
    : isEditable;
  const isRenaksiTargetUnlocked = isYearRenaksiTargetEditable(
    periodeSettings,
    selectedYear
  );
  const [monitoringTw, setMonitoringTw] = useState<MonitoringQuarter>(() =>
    defaultLkjPeriode ? lkjPeriodeToMonitoringQuarter(defaultLkjPeriode) : 1
  );

  const monitoringTwStatuses = useMemo<[
    PegawaiMonitoringStatus,
    PegawaiMonitoringStatus,
    PegawaiMonitoringStatus,
    PegawaiMonitoringStatus,
  ]>(() => {
    if (!monitoringState) return ['draf', 'draf', 'draf', 'draf'];
    return [
      getPegawaiMonitoringStatus(monitoringState, selectedYear, 1, pegawai.nip),
      getPegawaiMonitoringStatus(monitoringState, selectedYear, 2, pegawai.nip),
      getPegawaiMonitoringStatus(monitoringState, selectedYear, 3, pegawai.nip),
      getPegawaiMonitoringStatus(monitoringState, selectedYear, 4, pegawai.nip),
    ];
  }, [monitoringState, selectedYear, pegawai.nip]);

  const activeMonitoringRecord = useMemo(
    () =>
      monitoringState
        ? getPegawaiMonitoringRecord(
            monitoringState,
            selectedYear,
            monitoringTw,
            pegawai.nip
          )
        : undefined,
    [monitoringState, selectedYear, monitoringTw, pegawai.nip]
  );

  const activeMonitoringStatus: PegawaiMonitoringStatus =
    monitoringTwStatuses[monitoringTw - 1];
  const isActiveTwDraft = activeMonitoringStatus === 'draf';
  const isActiveTwVerified = activeMonitoringStatus === 'terverifikasi';

  const canEditRenaksiTarget =
    portalIsEditable && isRenaksiTargetUnlocked && isActiveTwDraft;

  const [isAddUtOpen, setIsAddUtOpen] = useState<boolean>(false);
  const [editingUtRecord, setEditingUtRecord] =
    useState<UraianTugasRecord | null>(null);
  const [utFormMode, setUtFormMode] = useState<UraianTugasPeriodeMode>(
    isPegawaiP3kpw ? 'p3kpw' : 'reguler'
  );
  const [utFormP3kpwPeriode, setUtFormP3kpwPeriode] =
    useState<P3kpwPeriodeType>('jan_sep');
  const [utFormTugas, setUtFormTugas] = useState<string>('');
  const [utFormIndikator, setUtFormIndikator] = useState<string>('');
  const [utFormSatuan, setUtFormSatuan] = useState<string>('Dokumen');
  const [utFormTipe, setUtFormTipe] =
    useState<RenaksiTipeIndikator>('akumulatif');
  const [utFormTargetTw, setUtFormTargetTw] = useState<
    [string, string, string, string]
  >(['3', '3', '3', '3']);
  const [utFormError, setUtFormError] = useState<string>('');

  // Modal: Ganti Kata Sandi
  const [isPasswordModalOpen, setIsPasswordModalOpen] =
    useState<boolean>(false);
  const [isNoteModalOpen, setIsNoteModalOpen] = useState<boolean>(false);
  const [newPwd, setNewPwd] = useState<string>('');
  const [confirmPwd, setConfirmPwd] = useState<string>('');
  const [pwdError, setPwdError] = useState<string>('');

  useEffect(() => {
    if (!isUiPrefsOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || !target.closest('[data-ui-prefs-popover]')) {
        setIsUiPrefsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsUiPrefsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isUiPrefsOpen]);

  const twAktif = useMemo(() => {
    const base = getYearTwAccess(periodeSettings, selectedYear);
    if (!monitoringState) return base;
    return [
      base[0] && monitoringTwStatuses[0] === 'draf',
      base[1] && monitoringTwStatuses[1] === 'draf',
      base[2] && monitoringTwStatuses[2] === 'draf',
      base[3] && monitoringTwStatuses[3] === 'draf',
    ] as [boolean, boolean, boolean, boolean];
  }, [periodeSettings, selectedYear, monitoringState, monitoringTwStatuses]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? '' : cur));
    }, 4000);
  };

  const tingkatJabatan = useMemo(() => inferTingkatJabatanPk(pegawai), [pegawai]);
  const isStruktural = tingkatJabatan !== 'fungsional_pelaksana';

  // Hitung seluruh pohon kinerja tahun & tahapan efektif, lalu pangkas khusus pengampu ini
  const computedAll = useMemo(
    () =>
      computeAllRealisasiRows({
        selectedYear,
        tahapan: effectiveTahapan,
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
      effectiveTahapan,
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

  const pohonPribadi = useMemo(
    () =>
      buildPegawaiPohonKinerjaTree(computedAll, pegawai.nip, {
        isKepalaOpd: tingkatJabatan === 'kepala_opd',
      }),
    [computedAll, pegawai.nip, tingkatJabatan]
  );

  const normalizedUtState = useMemo(
    () =>
      (uraianTugasState?.version || 1) < 2
        ? normalizeUraianTugasState(uraianTugasState)
        : uraianTugasState,
    [uraianTugasState]
  );

  const allMyUraianTugas = useMemo(() => {
    const raw = (normalizedUtState.items || []).filter((item) => {
      if (!item || item.isActive === false) return false;
      if (!matchesUraianTugasYear(item, selectedYear)) return false;
      if (!nipListIncludes(item.pengampuNips, pegawai.nip)) return false;
      if (isPegawaiP3kpw) {
        return true;
      }
      return (
        isP3kpwRecord(item) ||
        matchesUraianTugasTahapan(item, effectiveTahapan)
      );
    });
    return sortUraianTugasByUrutan(raw).map((record) => ({
      record,
      metrics: computeUraianTugasMetrics(record, pegawaiList),
    }));
  }, [
    normalizedUtState.items,
    selectedYear,
    pegawai.nip,
    pegawaiList,
    isPegawaiP3kpw,
    effectiveTahapan,
  ]);

  const myUraianTugas = useMemo(() => {
    if (!isPegawaiP3kpw || portalP3Filter === 'all') {
      return allMyUraianTugas;
    }
    return allMyUraianTugas.filter(
      ({ record }) => getP3kpwPeriodeType(record) === portalP3Filter
    );
  }, [allMyUraianTugas, isPegawaiP3kpw, portalP3Filter]);

  const otherTahapan: RenjaTahapanType =
    effectiveTahapan === 'Penetapan' ? 'Perubahan' : 'Penetapan';

  const otherPohonCount = useMemo(() => {
    if (isPegawaiP3kpw || pohonPribadi.ownedRows.length > 0) return 0;
    const otherComputed = computeAllRealisasiRows({
      selectedYear,
      tahapan: otherTahapan,
      tujuans,
      programs,
      renjaState,
      renaksiState,
      angkasState,
      realisasiState,
      bidangList,
      pegawaiList,
    });
    return buildPegawaiPohonKinerjaTree(otherComputed, pegawai.nip, {
      isKepalaOpd: tingkatJabatan === 'kepala_opd',
    }).ownedRows.length;
  }, [
    isPegawaiP3kpw,
    pohonPribadi.ownedRows.length,
    selectedYear,
    otherTahapan,
    tujuans,
    programs,
    renjaState,
    renaksiState,
    angkasState,
    realisasiState,
    bidangList,
    pegawaiList,
    pegawai.nip,
    tingkatJabatan,
  ]);

  const otherUtCount = useMemo(() => {
    if (isPegawaiP3kpw) return 0;
    return (normalizedUtState.items || []).filter((item) => {
      if (!item || item.isActive === false) return false;
      if (!matchesUraianTugasYear(item, selectedYear)) return false;
      if (!nipListIncludes(item.pengampuNips, pegawai.nip)) return false;
      return (
        isP3kpwRecord(item) || matchesUraianTugasTahapan(item, otherTahapan)
      );
    }).length;
  }, [
    isPegawaiP3kpw,
    normalizedUtState.items,
    selectedYear,
    pegawai.nip,
    otherTahapan,
  ]);

  const hasPohonKinerja = pohonPribadi.ownedRows.length > 0;
  const hasUraianTugas = allMyUraianTugas.length > 0;
  const showPohonTab = hasPohonKinerja || otherPohonCount > 0;
  const showUraianTugasTab =
    isPegawaiP3kpw ||
    !isStruktural ||
    hasUraianTugas ||
    otherUtCount > 0 ||
    !showPohonTab;

  const autoSwitchKeyRef = useRef<string>('');
  useEffect(() => {
    const key = `${pegawai.nip}__${selectedYear}`;
    if (autoSwitchKeyRef.current === key) return;
    autoSwitchKeyRef.current = key;

    if (
      !isPegawaiP3kpw &&
      !hasPohonKinerja &&
      !hasUraianTugas &&
      (otherPohonCount > 0 || otherUtCount > 0)
    ) {
      setTahapan(otherTahapan);
      return;
    }

    if (hasPohonKinerja) {
      setActivePortalTab('pohon');
    } else if (hasUraianTugas || isPegawaiP3kpw || !isStruktural) {
      setActivePortalTab('uraian_tugas');
    } else if (showPohonTab) {
      setActivePortalTab('pohon');
    } else {
      setActivePortalTab('dokumen_pk');
    }
  }, [
    pegawai.nip,
    selectedYear,
    isPegawaiP3kpw,
    isStruktural,
    hasPohonKinerja,
    hasUraianTugas,
    otherPohonCount,
    otherUtCount,
    otherTahapan,
    showPohonTab,
    setTahapan,
  ]);

  useEffect(() => {
    setPortalUtRealDrafts({});
    setUtDraggedId(null);
    setUtDragOverId(null);
    setUtFormMode(isPegawaiP3kpw ? 'p3kpw' : 'reguler');
  }, [pegawai.nip, selectedYear, effectiveTahapan, isPegawaiP3kpw]);

  useEffect(() => {
    if (activePortalTab === 'pohon' && !showPohonTab) {
      setActivePortalTab(showUraianTugasTab ? 'uraian_tugas' : 'dokumen_pk');
    } else if (activePortalTab === 'uraian_tugas' && !showUraianTugasTab) {
      setActivePortalTab(showPohonTab ? 'pohon' : 'dokumen_pk');
    }
  }, [activePortalTab, showPohonTab, showUraianTugasTab]);

  const personalStats = useMemo(() => {
    const pohonCount = pohonPribadi.ownedRows.length;
    const utCount = allMyUraianTugas.length;
    const normMyNip = normalizeNipKey(pegawai.nip);

    const caps: number[] = [];
    pohonPribadi.ownedRows.forEach((r) => {
      if (r.capTahunan !== null && !Number.isNaN(r.capTahunan)) {
        caps.push(r.capTahunan);
      }
    });
    allMyUraianTugas.forEach(({ record, metrics }) => {
      if (
        record.jenis === 'tim' &&
        record.realisasiMode === 'beda_per_anggota'
      ) {
        const myMember = metrics.memberMetrics.find(
          (m) => normalizeNipKey(m.nip) === normMyNip
        );
        if (
          myMember &&
          myMember.capTahunan !== null &&
          !Number.isNaN(myMember.capTahunan)
        ) {
          caps.push(myMember.capTahunan);
        }
      } else if (
        metrics.capTahunan !== null &&
        !Number.isNaN(metrics.capTahunan)
      ) {
        caps.push(metrics.capTahunan);
      }
    });

    const avgCapaian =
      caps.length > 0
        ? roundClean(caps.reduce((s, v) => s + v, 0) / caps.length)
        : null;

    return {
      pohonCount,
      utCount,
      avgCapaian,
    };
  }, [pohonPribadi.ownedRows, allMyUraianTugas, pegawai.nip]);

  const filteredOwnedList = pohonPribadi.ownedRows;

  const isSlotUnlocked = (slot: UraianTugasQuarterSlot): boolean => {
    const baseOpen = !periodeSettings.tahunRenja[slot.year]
      ? true
      : getYearTwAccess(periodeSettings, slot.year)[slot.quarter - 1];
    if (!baseOpen) return false;
    if (!monitoringState) return true;
    const status = getPegawaiMonitoringStatus(
      monitoringState,
      slot.year,
      slot.quarter as MonitoringQuarter,
      pegawai.nip
    );
    return status === 'draf';
  };

  // --- Handlers: Target Renaksi ---
  const openRenaksiModal = (row: ComputedRealisasiRow) => {
    const bucket =
      effectiveTahapan === 'Penetapan'
        ? renaksiState.penetapan
        : renaksiState.perubahan;
    const key = makeRenaksiKey(selectedYear, row.level, row.refId);
    const existing = bucket[key];
    setEditingRenaksiRow(row);
    setRenaksiTipe(existing?.tipeIndikator || row.tipeIndikator);
    setRenaksiTw([
      String(existing?.tw1 ?? row.targetTw[0]),
      String(existing?.tw2 ?? row.targetTw[1]),
      String(existing?.tw3 ?? row.targetTw[2]),
      String(existing?.tw4 ?? row.targetTw[3]),
    ]);
    setRenaksiCatatan(existing?.catatan || '');
  };

  const handleSaveRenaksiModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRenaksiRow || !canEditRenaksiTarget) return;
    const key = makeRenaksiKey(
      selectedYear,
      editingRenaksiRow.level,
      editingRenaksiRow.refId
    );
    const rec: RenaksiRecord = {
      key,
      year: selectedYear,
      level: editingRenaksiRow.level,
      refId: editingRenaksiRow.refId,
      tipeIndikator: renaksiTipe,
      tw1: Number(renaksiTw[0].replace(',', '.')) || 0,
      tw2: Number(renaksiTw[1].replace(',', '.')) || 0,
      tw3: Number(renaksiTw[2].replace(',', '.')) || 0,
      tw4: Number(renaksiTw[3].replace(',', '.')) || 0,
      catatan: renaksiCatatan.trim() || undefined,
    };
    onSaveRenaksiRecord(effectiveTahapan, rec);
    setEditingRenaksiRow(null);
    showToast('Target Renaksi triwulanan berhasil disimpan.');
  };

  // --- Handlers: Realisasi Kinerja ---
  const openRealisasiModal = (row: ComputedRealisasiRow) => {
    setEditingRealRow(row);
    const existing = row.existingRecord;
    const nt = existing?.nilaiTunggalTw || row.realTw;
    setRealNilaiTw([
      nt[0] === null || nt[0] === undefined ? '' : String(nt[0]),
      nt[1] === null || nt[1] === undefined ? '' : String(nt[1]),
      nt[2] === null || nt[2] === undefined ? '' : String(nt[2]),
      nt[3] === null || nt[3] === undefined ? '' : String(nt[3]),
    ]);

    const rTw = existing?.rasioTw || [];
    setRealRasioTw(
      [0, 1, 2, 3].map((idx) => ({
        pembilang:
          rTw[idx]?.pembilang === null || rTw[idx]?.pembilang === undefined
            ? ''
            : String(rTw[idx].pembilang),
        penyebut:
          rTw[idx]?.penyebut === null || rTw[idx]?.penyebut === undefined
            ? ''
            : String(rTw[idx].penyebut),
      }))
    );
    setRealCatatan(existing?.catatan || '');
  };

  const handleSaveRealisasiModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRealRow) return;
    const key = makeRealisasiKey(
      selectedYear,
      editingRealRow.level,
      editingRealRow.refId
    );
    const existing = editingRealRow.existingRecord;

    if (editingRealRow.formula === 'rasio_persentase') {
      const rasioTw: RealisasiRasioPeriodInput[] = [0, 1, 2, 3].map((idx) => ({
        pembilang: parseNullableInput(realRasioTw[idx].pembilang),
        penyebut: parseNullableInput(realRasioTw[idx].penyebut),
      }));
      const record: RealisasiKinerjaRecord = {
        ...(existing || {}),
        key,
        year: selectedYear,
        level: editingRealRow.level,
        refId: editingRealRow.refId,
        formula: 'rasio_persentase',
        rasioLabelPembilang:
          existing?.rasioLabelPembilang ||
          editingRealRow.defaultRasioPembilang ||
          'Pembilang',
        rasioLabelPenyebut:
          existing?.rasioLabelPenyebut ||
          editingRealRow.defaultRasioPenyebut ||
          'Penyebut',
        rasioPengali: existing?.rasioPengali ?? 100,
        rasioModeSdTw:
          existing?.rasioModeSdTw || 'kumulatif_pembilang_penyebut',
        rasioTw,
        catatan: realCatatan.trim() || undefined,
      };
      onSaveRealisasiKinerja(effectiveTahapan, record);
    } else {
      const nilaiTunggalTw: QuarterlyNullableTuple = [
        parseNullableInput(realNilaiTw[0]),
        parseNullableInput(realNilaiTw[1]),
        parseNullableInput(realNilaiTw[2]),
        parseNullableInput(realNilaiTw[3]),
      ];
      const record: RealisasiKinerjaRecord = {
        ...(existing || {}),
        key,
        year: selectedYear,
        level: editingRealRow.level,
        refId: editingRealRow.refId,
        formula: editingRealRow.formula,
        nilaiTunggalTw,
        catatan: realCatatan.trim() || undefined,
      };
      onSaveRealisasiKinerja(effectiveTahapan, record);
    }

    setEditingRealRow(null);
    showToast('Realisasi kinerja berhasil disimpan.');
  };

  // --- Handlers: Inline Realisasi Kinerja (Pohon Kinerja) ---
  const triggerSavedPkBadge = (rowKey: string) => {
    setSavedPkRowKey(rowKey);
    window.setTimeout(() => {
      setSavedPkRowKey((cur) => (cur === rowKey ? null : cur));
    }, 1500);
  };

  const getPortalPkNilaiDraft = (
    row: ComputedRealisasiRow,
    slotIndex: 0 | 1 | 2 | 3
  ): string => {
    const draft = portalPkNilaiDrafts[row.key];
    if (draft && draft[slotIndex] !== undefined) {
      return draft[slotIndex];
    }
    const stored =
      row.existingRecord?.nilaiTunggalTw?.[slotIndex] ?? row.realTw[slotIndex];
    return stored === null || stored === undefined ? '' : String(stored);
  };

  const setPortalPkNilaiDraftVal = (
    row: ComputedRealisasiRow,
    slotIndex: 0 | 1 | 2 | 3,
    val: string
  ) => {
    setPortalPkNilaiDrafts((prev) => {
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

  const clearPortalPkNilaiDraft = (rowKey: string) => {
    setPortalPkNilaiDrafts((prev) => {
      if (!prev[rowKey]) return prev;
      const copy = { ...prev };
      delete copy[rowKey];
      return copy;
    });
  };

  const commitInlinePkNilai = (
    row: ComputedRealisasiRow,
    slotIndex: 0 | 1 | 2 | 3,
    rawVal: string
  ) => {
    if (!portalIsEditable || !twAktif[slotIndex]) return;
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
    const parsedVal = parseNullableInput(rawVal);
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
      onSaveRealisasiKinerja(effectiveTahapan, record);
      triggerSavedPkBadge(row.key);
    }
    clearPortalPkNilaiDraft(row.key);
  };

  const getPortalPkRasioDraft = (
    row: ComputedRealisasiRow,
    slotIndex: 0 | 1 | 2 | 3
  ): { pembilang: string; penyebut: string } => {
    const draft = portalPkRasioDrafts[row.key];
    if (draft && draft[slotIndex]) {
      return draft[slotIndex];
    }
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

  const setPortalPkRasioDraftVal = (
    row: ComputedRealisasiRow,
    slotIndex: 0 | 1 | 2 | 3,
    field: 'pembilang' | 'penyebut',
    val: string
  ) => {
    setPortalPkRasioDrafts((prev) => {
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

  const clearPortalPkRasioDraft = (rowKey: string) => {
    setPortalPkRasioDrafts((prev) => {
      if (!prev[rowKey]) return prev;
      const copy = { ...prev };
      delete copy[rowKey];
      return copy;
    });
  };

  const commitInlinePkRasio = (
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
    const parsedVal = parseNullableInput(rawVal);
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
      onSaveRealisasiKinerja(effectiveTahapan, record);
      triggerSavedPkBadge(row.key);
    }
    clearPortalPkRasioDraft(row.key);
  };

  // --- Handlers: Inline Realisasi & Drag-Drop Urutan Uraian Tugas ---
  const getPortalUtRealDraft = (
    record: UraianTugasRecord,
    slotIndex: 0 | 1 | 2 | 3
  ): string => {
    const draft = portalUtRealDrafts[record.id];
    if (draft && draft[slotIndex] !== undefined) {
      return draft[slotIndex];
    }
    const stored = normalizeQuarterlyNullableTuple(record.realisasiBersamaTw)[
      slotIndex
    ];
    return stored === null ? '' : String(stored);
  };

  const setPortalUtRealDraftVal = (
    record: UraianTugasRecord,
    slotIndex: 0 | 1 | 2 | 3,
    val: string
  ) => {
    setPortalUtRealDrafts((prev) => {
      const existing = prev[record.id];
      const base: [string, string, string, string] = existing
        ? [...existing]
        : (normalizeQuarterlyNullableTuple(record.realisasiBersamaTw).map(
            (v) => (v === null ? '' : String(v))
          ) as [string, string, string, string]);
      base[slotIndex] = val;
      return { ...prev, [record.id]: base };
    });
  };

  const clearPortalUtRealDraft = (recordId: string) => {
    setPortalUtRealDrafts((prev) => {
      if (!prev[recordId]) return prev;
      const copy = { ...prev };
      delete copy[recordId];
      return copy;
    });
  };

  const commitInlineUtReal = (
    record: UraianTugasRecord,
    slotIndex: 0 | 1 | 2 | 3,
    rawVal: string
  ) => {
    if (
      !portalIsEditable ||
      (monitoringState &&
        getPegawaiMonitoringStatus(
          monitoringState,
          record.year,
          (slotIndex + 1) as MonitoringQuarter,
          pegawai.nip
        ) !== 'draf')
    ) {
      return;
    }
    const curTuple = normalizeQuarterlyNullableTuple(record.realisasiBersamaTw);
    const parsedVal = parseNullableInput(rawVal);
    if (parsedVal !== curTuple[slotIndex]) {
      const nextTuple: QuarterlyNullableTuple = [...curTuple];
      nextTuple[slotIndex] = parsedVal;
      onSaveUraianTugas({
        ...record,
        realisasiMode: 'sama_semua',
        realisasiBersamaTw: nextTuple,
        updatedAt: new Date().toISOString(),
      });
      setSavedUtId(record.id);
      window.setTimeout(() => {
        setSavedUtId((cur) => (cur === record.id ? null : cur));
      }, 1500);
    }
    clearPortalUtRealDraft(record.id);
  };

  const applyUtReorder = (orderedRecords: UraianTugasRecord[]) => {
    const updates = orderedRecords.map((rec, idx) => ({
      id: rec.id,
      urutan: idx + 1,
    }));
    if (onReorderUraianTugas) {
      onReorderUraianTugas(updates);
    } else {
      updates.forEach((u) => {
        const rec = orderedRecords.find((r) => r.id === u.id);
        if (rec && rec.urutan !== u.urutan) {
          onSaveUraianTugas({
            ...rec,
            urutan: u.urutan,
            updatedAt: new Date().toISOString(),
          });
        }
      });
    }
  };

  const handleDropUtCard = (targetId: string) => {
    if (!portalIsEditable || !utDraggedId || utDraggedId === targetId) {
      setUtDraggedId(null);
      setUtDragOverId(null);
      return;
    }
    const list = myUraianTugas.map((x) => x.record);
    const fromIdx = list.findIndex((r) => r.id === utDraggedId);
    const toIdx = list.findIndex((r) => r.id === targetId);
    if (fromIdx === -1 || toIdx === -1) {
      setUtDraggedId(null);
      setUtDragOverId(null);
      return;
    }
    const reordered = [...list];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    applyUtReorder(reordered);
    setUtDraggedId(null);
    setUtDragOverId(null);
  };

  const handleMoveUtCard = (recordId: string, delta: -1 | 1) => {
    if (!portalIsEditable) return;
    const list = myUraianTugas.map((x) => x.record);
    const fromIdx = list.findIndex((r) => r.id === recordId);
    const toIdx = fromIdx + delta;
    if (fromIdx === -1 || toIdx < 0 || toIdx >= list.length) return;
    const reordered = [...list];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    applyUtReorder(reordered);
  };

  const openEditUtModal = (record: UraianTugasRecord) => {
    if (!canEditRenaksiTarget) return;
    const isP3 = isP3kpwRecord(record);
    const p3Periode = isP3 ? getP3kpwPeriodeType(record) : 'jan_sep';
    setEditingUtRecord(record);
    setUtFormMode(isP3 ? 'p3kpw' : 'reguler');
    setUtFormP3kpwPeriode(p3Periode);
    setUtFormTugas(record.uraianTugas);
    setUtFormIndikator(record.indikator);
    setUtFormSatuan(record.satuan || 'Dokumen');
    setUtFormTipe(record.tipeIndikator);
    setUtFormTargetTw([
      String(record.targetTw[0] ?? 0),
      String(record.targetTw[1] ?? 0),
      String(record.targetTw[2] ?? 0),
      String(record.targetTw[3] ?? 0),
    ]);
    setUtFormError('');
    setIsAddUtOpen(true);
  };

  const handleSaveNewPersonalUt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditRenaksiTarget) return;
    if (!utFormTugas.trim() || !utFormIndikator.trim()) {
      setUtFormError('Uraian tugas dan indikator kinerja wajib diisi.');
      return;
    }
    const isP3 = utFormMode === 'p3kpw';
    const targetTwNum: [number, number, number, number] = [
      Number(utFormTargetTw[0].replace(',', '.')) || 0,
      Number(utFormTargetTw[1].replace(',', '.')) || 0,
      Number(utFormTargetTw[2].replace(',', '.')) || 0,
      Number(utFormTargetTw[3].replace(',', '.')) || 0,
    ];
    if (isP3 && utFormP3kpwPeriode === 'jan_sep') {
      targetTwNum[3] = 0;
    } else if (isP3 && utFormP3kpwPeriode === 'okt_des') {
      targetTwNum[0] = 0;
      targetTwNum[1] = 0;
      targetTwNum[2] = 0;
    }
    const total = isP3
      ? getTargetTotalFromQuarters(utFormTipe, targetTwNum, utFormP3kpwPeriode)
      : getTargetTotalFromQuarters(utFormTipe, targetTwNum);

    if (editingUtRecord) {
      const updatedRecord: UraianTugasRecord = {
        ...editingUtRecord,
        periodeMode: isP3 ? 'p3kpw' : editingUtRecord.periodeMode || 'reguler',
        p3kpwPeriode: isP3 ? utFormP3kpwPeriode : undefined,
        uraianTugas: utFormTugas.trim(),
        indikator: utFormIndikator.trim(),
        satuan: utFormSatuan.trim() || 'Dokumen',
        tipeIndikator: utFormTipe,
        targetTahunan: total,
        targetTw: targetTwNum,
        updatedAt: new Date().toISOString(),
      };
      onSaveUraianTugas(updatedRecord);
      setIsAddUtOpen(false);
      setEditingUtRecord(null);
      setUtFormTugas('');
      setUtFormIndikator('');
      setUtFormError('');
      showToast('Uraian Tugas berhasil diperbarui.');
      return;
    }

    const newRecord: UraianTugasRecord = {
      id: `ut-peg-${selectedYear}-${Date.now()}`,
      year: selectedYear,
      tahapan: isP3 ? 'Penetapan' : effectiveTahapan,
      periodeMode: isP3 ? 'p3kpw' : 'reguler',
      p3kpwPeriode: isP3 ? utFormP3kpwPeriode : undefined,
      urutan: allMyUraianTugas.length + 1,
      jenis: 'individu',
      bidangId: pegawai.bidangId,
      pengampuNips: [pegawai.nip],
      uraianTugas: utFormTugas.trim(),
      indikator: utFormIndikator.trim(),
      satuan: utFormSatuan.trim() || 'Dokumen',
      tipeIndikator: utFormTipe,
      targetTahunan: total,
      targetTw: targetTwNum,
      realisasiMode: 'sama_semua',
      realisasiBersamaTw: [null, null, null, null],
      isActive: true,
      updatedAt: new Date().toISOString(),
    };
    onSaveUraianTugas(newRecord);
    setIsAddUtOpen(false);
    setEditingUtRecord(null);
    setUtFormTugas('');
    setUtFormIndikator('');
    setUtFormError('');
    showToast('Uraian Tugas pribadi berhasil ditambahkan.');
  };

  const handleSavePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd.trim().length < 4) {
      setPwdError('Kata sandi baru minimal 4 karakter.');
      return;
    }
    if (newPwd.trim() !== confirmPwd.trim()) {
      setPwdError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    onUpdatePegawaiPassword(pegawai.id, newPwd.trim());
    setIsPasswordModalOpen(false);
    setNewPwd('');
    setConfirmPwd('');
    setPwdError('');
    showToast('Kata sandi akun berhasil diperbarui.');
  };

  // Render card for an owned Pohon Kinerja indicator (reused in both Tree and Flat List views)
  const renderOwnedIndicatorCard = (row: ComputedRealisasiRow) => {
    const isAutoRollup =
      row.formula === 'rata_rata_capaian' ||
      row.formula === 'khusus_adm_keuangan' ||
      row.formula === 'khusus_keselarasan';
    const isRasio = row.formula === 'rasio_persentase';
    const auditLabel = formatAuditStamp(row.updatedAt, row.updatedBy);

    return (
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3.5">
        {/* Top Row: Identity & Action Buttons */}
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="px-2 py-0.5 rounded-md font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300">
                {LEVEL_LABELS[row.level]}
              </span>
              {row.kode && (
                <span className="font-mono font-semibold text-zinc-600 dark:text-zinc-400">
                  {row.kode}
                </span>
              )}
              <span className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-medium">
                {TIPE_INDIKATOR_LABELS[row.tipeIndikator]}
              </span>
              {row.formula !== 'nilai_tunggal' && (
                <span className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-800 dark:text-sky-300 font-semibold">
                  {FORMULA_SHORT_LABELS[row.formula]}
                </span>
              )}
              {savedPkRowKey === row.key && (
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  <Check className="w-3 h-3" aria-hidden="true" />
                  Tersimpan
                </span>
              )}
            </div>

            <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100 leading-snug">
              {row.nama}
            </div>
            <div className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                Indikator:
              </span>{' '}
              {row.indikator}{' '}
              <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                ({row.satuan})
              </span>
            </div>
            {auditLabel && (
              <div className="inline-flex items-center gap-1 text-[10px] text-zinc-500 dark:text-zinc-400 pt-0.5">
                <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{auditLabel}</span>
              </div>
            )}
          </div>

          <div className="inline-flex items-center gap-1.5 shrink-0">
            <InfoTooltip
              title="Target Renaksi"
              description={
                canEditRenaksiTarget
                  ? 'Ubah target triwulanan'
                  : 'Target terkunci (hanya dapat diubah saat status Draf)'
              }
              align="end"
            >
              <button
                type="button"
                disabled={!canEditRenaksiTarget}
                onClick={() => openRenaksiModal(row)}
                className="h-8 inline-flex items-center justify-center gap-1 px-2.5 rounded-lg text-xs font-bold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                {canEditRenaksiTarget ? (
                  <ListChecks className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-zinc-500 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">Target</span>
              </button>
            </InfoTooltip>
            <InfoTooltip
              title={isAutoRollup ? 'Rincian Capaian' : 'Detail Realisasi'}
              description={
                isAutoRollup
                  ? 'Lihat rincian perhitungan otomatis'
                  : twAktif.some(Boolean) && portalIsEditable
                  ? 'Isi detail atau catatan realisasi'
                  : 'Terkunci (hanya bisa diedit saat status Draf)'
              }
              align="end"
            >
              <button
                type="button"
                disabled={!isAutoRollup && (!portalIsEditable || !twAktif.some(Boolean))}
                onClick={() => openRealisasiModal(row)}
                className="h-8 inline-flex items-center justify-center gap-1 px-2.5 rounded-lg text-xs font-bold bg-amber-700 hover:bg-amber-800 text-white transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                {!isAutoRollup && (!portalIsEditable || !twAktif.some(Boolean)) ? (
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">{isAutoRollup ? 'Rincian' : 'Detail'}</span>
              </button>
            </InfoTooltip>
          </div>
        </div>

        {/* Mobile Quarterly Grid (< md): bebas geser horizontal di layar HP */}
        <div className="md:hidden space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            {(['TW I', 'TW II', 'TW III', 'TW IV'] as const).map((twLbl, idx) => {
              const slotIndex = idx as 0 | 1 | 2 | 3;
              const twUnlocked = portalIsEditable && Boolean(twAktif[slotIndex]);
              const rDraft = isRasio ? getPortalPkRasioDraft(row, slotIndex) : null;
              return (
                <div
                  key={twLbl}
                  className="rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 px-2.5 py-2 space-y-1"
                >
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase text-zinc-500 dark:text-zinc-400">
                    <span>{twLbl}</span>
                    <span className="font-mono text-zinc-700 dark:text-zinc-300">
                      T: {formatNum(row.targetTw[idx])}
                    </span>
                  </div>
                  {isAutoRollup ? (
                    <div className="flex items-baseline justify-between gap-1 text-[11px]">
                      <span className="text-zinc-500 dark:text-zinc-400">Otomatis</span>
                      <span className="font-mono font-bold tabular-nums text-amber-800 dark:text-amber-300">
                        {formatNum(row.realTw[idx])}
                      </span>
                    </div>
                  ) : isRasio && rDraft ? (
                    <div className="space-y-1">
                      <div className="grid grid-cols-2 gap-1">
                        <input
                          type="text"
                          inputMode="decimal"
                          disabled={!twUnlocked}
                          value={rDraft.pembilang}
                          placeholder="P"
                          aria-label={`Pembilang ${twLbl} untuk ${row.indikator}`}
                          onChange={(e) =>
                            setPortalPkRasioDraftVal(row, slotIndex, 'pembilang', e.target.value)
                          }
                          onBlur={(e) =>
                            commitInlinePkRasio(row, slotIndex, 'pembilang', e.target.value)
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              (e.target as HTMLInputElement).blur();
                            } else if (e.key === 'Escape') {
                              clearPortalPkRasioDraft(row.key);
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          className="w-full px-1.5 py-1 text-center font-mono font-bold text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 disabled:opacity-50"
                        />
                        <input
                          type="text"
                          inputMode="decimal"
                          disabled={!twUnlocked}
                          value={rDraft.penyebut}
                          placeholder="Q"
                          aria-label={`Penyebut ${twLbl} untuk ${row.indikator}`}
                          onChange={(e) =>
                            setPortalPkRasioDraftVal(row, slotIndex, 'penyebut', e.target.value)
                          }
                          onBlur={(e) =>
                            commitInlinePkRasio(row, slotIndex, 'penyebut', e.target.value)
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              (e.target as HTMLInputElement).blur();
                            } else if (e.key === 'Escape') {
                              clearPortalPkRasioDraft(row.key);
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          className="w-full px-1.5 py-1 text-center font-mono font-bold text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 disabled:opacity-50"
                        />
                      </div>
                      <div className="text-[10px] font-mono text-right text-amber-800 dark:text-amber-300 font-bold">
                        Hasil: {formatNum(row.realTw[idx])}%
                      </div>
                    </div>
                  ) : (
                    <input
                      type="text"
                      inputMode="decimal"
                      disabled={!twUnlocked}
                      value={getPortalPkNilaiDraft(row, slotIndex)}
                      placeholder="Isi realisasi"
                      aria-label={`Realisasi ${twLbl} untuk ${row.indikator}`}
                      onChange={(e) =>
                        setPortalPkNilaiDraftVal(row, slotIndex, e.target.value)
                      }
                      onBlur={(e) =>
                        commitInlinePkNilai(row, slotIndex, e.target.value)
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          (e.target as HTMLInputElement).blur();
                        } else if (e.key === 'Escape') {
                          clearPortalPkNilaiDraft(row.key);
                          (e.target as HTMLInputElement).blur();
                        }
                      }}
                      className="w-full px-2 py-1 text-center font-mono font-bold text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-amber-600"
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="rounded-xl bg-stone-100/90 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 px-3 py-2 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <div className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                Realisasi / Target Tahunan
              </div>
              <div className="font-mono font-extrabold tabular-nums text-zinc-900 dark:text-zinc-100 truncate">
                {formatNum(row.realTahunan)} / {formatNum(row.targetTahunan)} {row.satuan}
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-extrabold tabular-nums border shrink-0 ${getCapaianTone(
                row.capTahunan
              )}`}
            >
              {formatPercent(row.capTahunan)}
            </span>
          </div>
        </div>

        {/* Desktop/Tablet 5-Column Quarterly Matrix (md+) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[560px]">
            <thead>
              <tr className="border-y border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-[10px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                <th className="py-1.5 px-2.5 w-32">Komponen</th>
                <th className="py-1.5 px-2.5 text-center">TW I</th>
                <th className="py-1.5 px-2.5 text-center">TW II</th>
                <th className="py-1.5 px-2.5 text-center">TW III</th>
                <th className="py-1.5 px-2.5 text-center">TW IV</th>
                <th className="py-1.5 px-2.5 text-right w-32">Tahunan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80">
              <tr>
                <td className="py-2 px-2.5 font-semibold text-zinc-600 dark:text-zinc-400">
                  Target Renaksi
                </td>
                {[0, 1, 2, 3].map((idx) => (
                  <td
                    key={idx}
                    className="py-2 px-2.5 text-center font-mono font-bold tabular-nums text-zinc-900 dark:text-zinc-100"
                  >
                    {formatNum(row.targetTw[idx])}
                  </td>
                ))}
                <td className="py-2 px-2.5 text-right font-mono font-extrabold tabular-nums text-zinc-900 dark:text-zinc-100">
                  {formatNum(row.targetTahunan)} {row.satuan}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-2.5 font-semibold text-zinc-600 dark:text-zinc-400">
                  Realisasi
                </td>
                {([0, 1, 2, 3] as const).map((slotIndex) => {
                  const twUnlocked = portalIsEditable && Boolean(twAktif[slotIndex]);
                  const rDraft = isRasio ? getPortalPkRasioDraft(row, slotIndex) : null;
                  return (
                    <td
                      key={slotIndex}
                      className="py-1.5 px-2 text-center font-mono font-bold tabular-nums text-zinc-800 dark:text-zinc-200"
                    >
                      {isAutoRollup ? (
                        <div className="flex flex-col items-center">
                          <span>{formatNum(row.realTw[slotIndex])}</span>
                          <span className="text-[9px] font-sans font-normal text-zinc-400">
                            Otomatis
                          </span>
                        </div>
                      ) : isRasio && rDraft ? (
                        <div className="space-y-0.5 max-w-[104px] mx-auto">
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              inputMode="decimal"
                              disabled={!twUnlocked}
                              value={rDraft.pembilang}
                              placeholder="P"
                              title={row.existingRecord?.rasioLabelPembilang || row.defaultRasioPembilang || 'Pembilang'}
                              aria-label={`Pembilang TW ${slotIndex + 1} untuk ${row.indikator}`}
                              onChange={(e) =>
                                setPortalPkRasioDraftVal(row, slotIndex, 'pembilang', e.target.value)
                              }
                              onBlur={(e) =>
                                commitInlinePkRasio(row, slotIndex, 'pembilang', e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  (e.target as HTMLInputElement).blur();
                                } else if (e.key === 'Escape') {
                                  clearPortalPkRasioDraft(row.key);
                                  (e.target as HTMLInputElement).blur();
                                }
                              }}
                              className="w-11 px-1 py-1 text-center font-mono font-bold text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-amber-600"
                            />
                            <span className="text-zinc-400">/</span>
                            <input
                              type="text"
                              inputMode="decimal"
                              disabled={!twUnlocked}
                              value={rDraft.penyebut}
                              placeholder="Q"
                              title={row.existingRecord?.rasioLabelPenyebut || row.defaultRasioPenyebut || 'Penyebut'}
                              aria-label={`Penyebut TW ${slotIndex + 1} untuk ${row.indikator}`}
                              onChange={(e) =>
                                setPortalPkRasioDraftVal(row, slotIndex, 'penyebut', e.target.value)
                              }
                              onBlur={(e) =>
                                commitInlinePkRasio(row, slotIndex, 'penyebut', e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  (e.target as HTMLInputElement).blur();
                                } else if (e.key === 'Escape') {
                                  clearPortalPkRasioDraft(row.key);
                                  (e.target as HTMLInputElement).blur();
                                }
                              }}
                              className="w-11 px-1 py-1 text-center font-mono font-bold text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-amber-600"
                            />
                          </div>
                          <div className="text-[10px] text-amber-700 dark:text-amber-300">
                            {formatNum(row.realTw[slotIndex])}%
                          </div>
                        </div>
                      ) : (
                        <input
                          type="text"
                          inputMode="decimal"
                          disabled={!twUnlocked}
                          value={getPortalPkNilaiDraft(row, slotIndex)}
                          placeholder="-"
                          aria-label={`Realisasi TW ${slotIndex + 1} untuk ${row.indikator}`}
                          onChange={(e) =>
                            setPortalPkNilaiDraftVal(row, slotIndex, e.target.value)
                          }
                          onBlur={(e) =>
                            commitInlinePkNilai(row, slotIndex, e.target.value)
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              (e.target as HTMLInputElement).blur();
                            } else if (e.key === 'Escape') {
                              clearPortalPkNilaiDraft(row.key);
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          className="w-full max-w-[92px] mx-auto block px-2 py-1 text-center font-mono font-bold text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-amber-600"
                        />
                      )}
                    </td>
                  );
                })}
                <td className="py-2 px-2.5 text-right">
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <span className="font-mono font-bold tabular-nums text-zinc-800 dark:text-zinc-200">
                      {formatNum(row.realTahunan)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-extrabold tabular-nums border ${getCapaianTone(
                        row.capTahunan
                      )}`}
                    >
                      {formatPercent(row.capTahunan)}
                    </span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // Recursive Cascading Tree Renderer (pruned strictly to this Pegawai's branches)
  const renderTreeNode = (node: PegawaiPohonNode, depth: number) => {
    const { row, isOwnedByPegawai, children } = node;
    const isCollapsed = Boolean(collapsedNodes[row.key]);
    const hasChildren = children.length > 0;

    return (
      <div
        key={row.key}
        className={
          depth > 0
            ? 'ml-2 sm:ml-5 pl-2 sm:pl-4 border-l-2 border-zinc-200 dark:border-zinc-800 space-y-2.5'
            : 'space-y-2.5'
        }
      >
        {isOwnedByPegawai ? (
          <div className="space-y-2.5">
            {renderOwnedIndicatorCard(row)}
          </div>
        ) : (
          <button
            type="button"
            onClick={() =>
              setCollapsedNodes((prev) => ({
                ...prev,
                [row.key]: !prev[row.key],
              }))
            }
            className="w-full text-left flex items-start gap-2 px-3 py-2 rounded-xl bg-stone-100/80 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 hover:bg-stone-200/60 dark:hover:bg-zinc-800/70 transition-colors"
          >
            {hasChildren ? (
              isCollapsed ? (
                <ChevronRight
                  className="w-4 h-4 text-zinc-500 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <ChevronDown
                  className="w-4 h-4 text-zinc-500 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
              )
            ) : (
              <span className="w-4 shrink-0" />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-zinc-600 dark:text-zinc-400">
                <span className="uppercase tracking-wide">
                  {LEVEL_LABELS[row.level]}
                </span>
                {row.kode && <span className="font-mono">{row.kode}</span>}
              </div>
              <div className="text-xs font-bold text-zinc-800 dark:text-zinc-200 leading-snug mt-0.5">
                {row.nama}
              </div>
              {row.indikator && row.indikator !== row.nama && (
                <div className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate mt-0.5">
                  {row.indikator}
                </div>
              )}
            </div>
          </button>
        )}

        {hasChildren && !isCollapsed && (
          <div className="space-y-2.5">
            {children.map((child) => renderTreeNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  // Preview target s.d. TW inside Renaksi modal
  const previewRenaksiSd = useMemo(() => {
    return calculateSdTriwulan(
      renaksiTipe,
      Number(renaksiTw[0].replace(',', '.')) || 0,
      Number(renaksiTw[1].replace(',', '.')) || 0,
      Number(renaksiTw[2].replace(',', '.')) || 0,
      Number(renaksiTw[3].replace(',', '.')) || 0
    );
  }, [renaksiTipe, renaksiTw]);

  // Preview capaian inside Realisasi modal
  const previewRealMetrics = useMemo(() => {
    if (!editingRealRow) return null;
    let rawRealTw: QuarterlyNullableTuple = [null, null, null, null];
    if (editingRealRow.formula === 'rasio_persentase') {
      const pengali = editingRealRow.existingRecord?.rasioPengali ?? 100;
      rawRealTw = [0, 1, 2, 3].map((idx) => {
        const p = parseNullableInput(realRasioTw[idx].pembilang);
        const q = parseNullableInput(realRasioTw[idx].penyebut);
        if (p === null || q === null || q <= 0) return null;
        return roundClean((p / q) * pengali);
      }) as QuarterlyNullableTuple;
    } else {
      rawRealTw = [
        parseNullableInput(realNilaiTw[0]),
        parseNullableInput(realNilaiTw[1]),
        parseNullableInput(realNilaiTw[2]),
        parseNullableInput(realNilaiTw[3]),
      ];
    }
    const realSd = computeRealisasiSdTriwulan(
      editingRealRow.tipeIndikator,
      rawRealTw
    );
    const realTahunan = getLastNonNull(realSd);
    const capTahunan = computeCapaianPercent(
      realTahunan,
      editingRealRow.targetTahunan
    );
    return { rawRealTw, realSd, realTahunan, capTahunan };
  }, [editingRealRow, realNilaiTw, realRasioTw]);

  const sortedActivePegawai = useMemo(
    () =>
      [...pegawaiList]
        .filter((p) => p.status !== 'Pensiun' && p.status !== 'Tidak Aktif')
        .sort((a, b) => a.nama.localeCompare(b.nama, 'id')),
    [pegawaiList]
  );

  const hasLockedTw = twAktif.some((ok) => !ok);
  const activeUtModalSlots = useMemo(
    () => getUraianTugasQuarterSlots(selectedYear, utFormMode, 4),
    [selectedYear, utFormMode]
  );
  const visibleUtModalIndices = useMemo(() => {
    if (utFormMode !== 'p3kpw') return [0, 1, 2, 3];
    return getP3kpwActiveQuarterIndices(utFormP3kpwPeriode);
  }, [utFormMode, utFormP3kpwPeriode]);

  return (
    <div className="min-h-dvh w-full bg-stone-100/80 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex flex-col">
      {/* Clean Responsive Pegawai Topbar */}
      <header className="sticky top-0 z-30 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-2 sm:py-0 sm:h-14 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <SelarasLogo className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100 leading-tight truncate">
                  SELARAS
                </div>
                <div className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 leading-tight truncate">
                  Portal Pegawai
                </div>
              </div>
            </div>

            {/* Mobile Right Utility Icons (< sm) */}
            <div className="flex sm:hidden items-center gap-1 shrink-0">
              {onSwitchToAdmin && (
                <button
                  type="button"
                  onClick={onSwitchToAdmin}
                  title="Mode Admin"
                  aria-label="Kembali ke Mode Admin"
                  className="h-8 px-2 inline-flex items-center gap-1 rounded-lg text-[11px] font-bold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                >
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Admin</span>
                </button>
              )}

              {isCloudEnabled && onRefreshCloudData && (
                <button
                  type="button"
                  disabled={isRefreshingCloud}
                  onClick={async () => {
                    setIsRefreshingCloud(true);
                    try {
                      const ok = await onRefreshCloudData();
                      if (ok) showToast('Data terbaru dari Supabase dimuat.');
                    } finally {
                      setIsRefreshingCloud(false);
                    }
                  }}
                  aria-label="Muat ulang data dari cloud"
                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/15 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${
                      isRefreshingCloud ? 'animate-spin' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              )}

              {uiPrefs && onChangeUiPrefs && (
                <div className="relative" data-ui-prefs-popover>
                  <button
                    type="button"
                    onClick={() => setIsUiPrefsOpen((prev) => !prev)}
                    aria-label="Pengaturan font dan ukuran teks"
                    title="Jenis Huruf & Ukuran Teks"
                    className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Type className="w-4 h-4" aria-hidden="true" />
                  </button>

                  {isUiPrefsOpen && (
                    <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-lg p-2.5 z-50 space-y-2 text-xs">
                      <div className="space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                          Jenis Huruf
                        </div>
                        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                          {(['poppins', 'urbanist'] as const).map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() =>
                                onChangeUiPrefs({ ...uiPrefs, fontFamily: f })
                              }
                              className={`py-1 rounded-md text-[11px] font-bold capitalize ${
                                uiPrefs.fontFamily === f
                                  ? 'bg-amber-800 text-white'
                                  : 'text-zinc-700 dark:text-zinc-300'
                              }`}
                            >
                              {f}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                          Ukuran Teks
                        </div>
                        <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                          {(
                            [
                              { id: 'normal', label: 'Standar' },
                              { id: 'nyaman', label: 'Nyaman' },
                              { id: 'besar', label: 'Besar' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                onChangeUiPrefs({ ...uiPrefs, fontScale: opt.id })
                              }
                              className={`py-1 rounded-md text-[11px] font-bold ${
                                uiPrefs.fontScale === opt.id
                                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                                  : 'text-zinc-700 dark:text-zinc-300'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setIsDark(!isDark)}
                aria-label={isDark ? 'Mode terang' : 'Mode gelap'}
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                {isDark ? (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              {session.role === 'pegawai' && (
                <button
                  type="button"
                  onClick={() => {
                    setPwdError('');
                    setIsPasswordModalOpen(true);
                  }}
                  aria-label="Ganti kata sandi"
                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={onLogout}
                aria-label="Keluar dari sistem"
                className="h-8 px-2 inline-flex items-center justify-center rounded-lg text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Mobile Row 2: Year (+ Tahapan for non-P3KPW only) */}
          <div className="flex sm:hidden items-center gap-2">
            <select
              aria-label="Pilih Tahun"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="h-8 px-2.5 text-xs font-mono font-bold rounded-lg border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 shrink-0"
            >
              {renstraYears.map((yr) => (
                <option key={yr} value={yr}>
                  TA {yr}
                </option>
              ))}
            </select>

            {isPegawaiP3kpw ? (
              <span className="flex-1 text-center py-1 rounded-lg text-[11px] font-bold bg-purple-500/10 text-purple-800 dark:text-purple-300 border border-purple-500/25">
                PK Penetapan {selectedYear}
              </span>
            ) : (
              <div className="flex-1 grid grid-cols-2 p-0.5 rounded-lg bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                {(['Penetapan', 'Perubahan'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTahapan(t)}
                    className={`py-1 text-[11px] font-bold rounded-md transition-colors ${
                      tahapan === t
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Desktop/Tablet Right Controls (sm+) */}
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <InfoTooltip
              title="Tahun Anggaran"
              description="Pilih tahun kinerja yang ingin dilihat atau diisi datanya."
              align="end"
            >
              <div
                role="group"
                aria-label="Pilih Tahun"
                className="hidden lg:flex items-center gap-0.5 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800"
              >
                {renstraYears.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setSelectedYear(yr)}
                    className={`px-2 py-1 text-xs font-mono font-bold rounded-lg transition-colors ${
                      selectedYear === yr
                        ? 'bg-amber-800 text-white'
                        : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            </InfoTooltip>

            <select
              aria-label="Pilih Tahun"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="lg:hidden px-2.5 py-1.5 text-xs font-mono font-bold rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
            >
              {renstraYears.map((yr) => (
                <option key={yr} value={yr}>
                  TA {yr}
                </option>
              ))}
            </select>

            {!isPegawaiP3kpw && (
              <InfoTooltip
                title="Tahapan Dokumen"
                description="Beralih antara data Penetapan awal tahun dan Perubahan setelah APBD Perubahan."
                align="end"
              >
                <div className="inline-flex items-center p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                  {(['Penetapan', 'Perubahan'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTahapan(t)}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-colors ${
                        tahapan === t
                          ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                          : 'text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </InfoTooltip>
            )}

            {uiPrefs && onChangeUiPrefs && (
              <div className="relative" data-ui-prefs-popover>
                <InfoTooltip
                  title="Tampilan Teks"
                  description="Ubah jenis huruf (Poppins / Urbanist) dan ukuran teks agar lebih nyaman dibaca."
                  align="end"
                >
                  <button
                    type="button"
                    onClick={() => setIsUiPrefsOpen((prev) => !prev)}
                    aria-label="Pengaturan font dan ukuran teks"
                    className="p-2 rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Type className="w-4 h-4" aria-hidden="true" />
                  </button>
                </InfoTooltip>

                {isUiPrefsOpen && (
                  <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-lg p-2.5 z-50 space-y-2 text-xs">
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                        Jenis Huruf
                      </div>
                      <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                        {(['poppins', 'urbanist'] as const).map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() =>
                              onChangeUiPrefs({ ...uiPrefs, fontFamily: f })
                            }
                            className={`py-1 rounded-md text-[11px] font-bold capitalize ${
                              uiPrefs.fontFamily === f
                                ? 'bg-amber-800 text-white'
                                : 'text-zinc-700 dark:text-zinc-300'
                            }`}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                        Ukuran Teks
                      </div>
                      <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                        {(
                          [
                            { id: 'normal', label: 'Standar' },
                            { id: 'nyaman', label: 'Nyaman' },
                            { id: 'besar', label: 'Besar' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              onChangeUiPrefs({ ...uiPrefs, fontScale: opt.id })
                            }
                            className={`py-1 rounded-md text-[11px] font-bold ${
                              uiPrefs.fontScale === opt.id
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                                : 'text-zinc-700 dark:text-zinc-300'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {onSwitchToAdmin && (
              <InfoTooltip
                title="Mode Admin"
                description="Kembali ke dashboard Administrator untuk mengelola data master, Renstra, dan periode."
                align="end"
              >
                <button
                  type="button"
                  onClick={onSwitchToAdmin}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90"
                >
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">Mode Admin</span>
                </button>
              </InfoTooltip>
            )}

            {isCloudEnabled && onRefreshCloudData && (
              <InfoTooltip
                title="Muat Ulang Data"
                description="Ambil pembaruan data terbaru dari server cloud Supabase."
                align="end"
              >
                <button
                  type="button"
                  disabled={isRefreshingCloud}
                  onClick={async () => {
                    setIsRefreshingCloud(true);
                    try {
                      const ok = await onRefreshCloudData();
                      if (ok) showToast('Data terbaru dari Supabase dimuat.');
                    } finally {
                      setIsRefreshingCloud(false);
                    }
                  }}
                  aria-label="Muat ulang data dari cloud"
                  className="p-2 rounded-xl text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/15 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${
                      isRefreshingCloud ? 'animate-spin' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </InfoTooltip>
            )}

            <InfoTooltip
              title={isDark ? 'Mode Terang' : 'Mode Gelap'}
              description="Ganti tema tampilan layar antara mode terang dan gelap."
              align="end"
            >
              <button
                type="button"
                onClick={() => setIsDark(!isDark)}
                aria-label={isDark ? 'Mode terang' : 'Mode gelap'}
                className="p-2 rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                {isDark ? (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </InfoTooltip>

            {session.role === 'pegawai' && (
              <InfoTooltip
                title="Ganti Kata Sandi"
                description="Perbarui kata sandi akun Anda demi keamanan akses."
                align="end"
              >
                <button
                  type="button"
                  onClick={() => {
                    setPwdError('');
                    setIsPasswordModalOpen(true);
                  }}
                  aria-label="Ganti kata sandi"
                  className="p-2 rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                </button>
              </InfoTooltip>
            )}

            <InfoTooltip
              title="Keluar"
              description="Akhiri sesi login Anda di Portal Pegawai SELARAS."
              align="end"
            >
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </InfoTooltip>
          </div>
        </div>
      </header>

      {/* Admin Preview Switcher Strip (only when Admin previews a Pegawai) */}
      {session.role === 'admin' && onSelectPreviewPegawai && (
        <div className="bg-amber-500/10 border-b border-amber-500/25">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-amber-950 dark:text-amber-200">
              Mode Pratinjau Admin · Menampilkan ruang kerja pegawai:
            </span>
            <div className="w-full sm:w-80">
              <SearchablePegawaiSelect
                pegawaiList={sortedActivePegawai}
                value={pegawai.nip}
                onChange={onSelectPreviewPegawai}
                valueKey="nip"
                placeholder="Pilih pegawai untuk pratinjau..."
                searchPlaceholder="Cari nama, NIP, atau jabatan..."
                ariaLabel="Pilih pegawai untuk pratinjau"
              />
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-5">
        {toastMsg && (
          <div className="px-4 py-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-between gap-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              {toastMsg}
            </span>
            <button
              type="button"
              onClick={() => setToastMsg('')}
              aria-label="Tutup notifikasi"
              className="p-1 rounded-lg hover:bg-emerald-500/20"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Employee Identity & Live Progress Strip */}
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100 leading-snug">
                {pegawai.nama}
              </h1>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                  pegawai.statusKepegawaian === 'P3KPW'
                    ? 'bg-purple-500/15 text-purple-800 dark:text-purple-300'
                    : pegawai.statusKepegawaian === 'P3K'
                    ? 'bg-sky-500/15 text-sky-800 dark:text-sky-300'
                    : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                }`}
              >
                {pegawai.statusKepegawaian || 'PNS'}
              </span>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {pegawai.jabatan} · {pegawai.bidangNama} ·{' '}
              <span className="font-mono">NIP {pegawai.nip}</span>
            </p>
          </div>

          <div
            className={`grid gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-7 pt-2.5 lg:pt-0 border-t lg:border-t-0 border-zinc-200 dark:border-zinc-800 ${
              showPohonTab && showUraianTugasTab
                ? 'grid-cols-3'
                : showPohonTab || showUraianTugasTab
                ? 'grid-cols-2'
                : 'grid-cols-1'
            }`}
          >
            {showPohonTab && (
              <div className="rounded-xl sm:rounded-none bg-stone-50 sm:bg-transparent dark:bg-zinc-950 sm:dark:bg-transparent p-2.5 sm:p-0 border sm:border-0 border-zinc-200/80 dark:border-zinc-800">
                <div className="text-[10px] sm:text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 truncate">
                  Pohon Kinerja
                </div>
                <div className="text-base sm:text-xl font-extrabold font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                  {personalStats.pohonCount}{' '}
                  <span className="hidden sm:inline text-xs font-sans font-medium text-zinc-600 dark:text-zinc-400">
                    indikator
                  </span>
                </div>
              </div>
            )}
            {showUraianTugasTab && (
              <div className="rounded-xl sm:rounded-none bg-stone-50 sm:bg-transparent dark:bg-zinc-950 sm:dark:bg-transparent p-2.5 sm:p-0 border sm:border-0 border-zinc-200/80 dark:border-zinc-800">
                <div className="text-[10px] sm:text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 truncate">
                  Uraian Tugas
                </div>
                <div className="text-base sm:text-xl font-extrabold font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                  {personalStats.utCount}{' '}
                  <span className="hidden sm:inline text-xs font-sans font-medium text-zinc-600 dark:text-zinc-400">
                    tugas
                  </span>
                </div>
              </div>
            )}
            <div className="rounded-xl sm:rounded-none bg-stone-50 sm:bg-transparent dark:bg-zinc-950 sm:dark:bg-transparent p-2.5 sm:p-0 border sm:border-0 border-zinc-200/80 dark:border-zinc-800">
              <div className="text-[10px] sm:text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 truncate">
                Capaian
              </div>
              <div className="text-base sm:text-xl font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatPercent(personalStats.avgCapaian)}
              </div>
            </div>
          </div>
        </section>

        {/* Status Pengisian & Verifikasi TW */}
        {monitoringState && (
          <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Pilih Triwulan Status Pengisian"
                className="inline-flex items-center p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 gap-0.5"
              >
                {([1, 2, 3, 4] as MonitoringQuarter[]).map((tw) => {
                  const st = monitoringTwStatuses[tw - 1];
                  const dot = MONITORING_STATUS_META[st].dotClass;
                  return (
                    <button
                      key={tw}
                      type="button"
                      aria-pressed={monitoringTw === tw}
                      onClick={() => setMonitoringTw(tw)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        monitoringTw === tw
                          ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                          : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
                      <span>TW {tw === 1 ? 'I' : tw === 2 ? 'II' : tw === 3 ? 'III' : 'IV'}</span>
                    </button>
                  );
                })}
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  MONITORING_STATUS_META[activeMonitoringStatus].badgeClass
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    MONITORING_STATUS_META[activeMonitoringStatus].dotClass
                  }`}
                />
                <span>{MONITORING_STATUS_META[activeMonitoringStatus].label}</span>
              </span>

              <span className="hidden sm:inline text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {MONITORING_STATUS_META[activeMonitoringStatus].description}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {activeMonitoringRecord?.catatan && (
                <InfoTooltip
                  title="Catatan Admin"
                  description="Klik untuk membaca catatan revisi lengkap dari Admin."
                  align="end"
                >
                  <button
                    type="button"
                    onClick={() => setIsNoteModalOpen(true)}
                    className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-[11px] font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 border border-amber-500/35 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Catatan</span>
                  </button>
                </InfoTooltip>
              )}

              {activeMonitoringStatus === 'draf' && onUpdateMonitoringStatus && (
                <InfoTooltip
                  title="Kirim Selesai Input"
                  description="Kunci input TW ini dan kirim ke Admin untuk diverifikasi."
                  align="end"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateMonitoringStatus({
                        year: selectedYear,
                        tw: monitoringTw,
                        pegawaiNip: pegawai.nip,
                        status: 'selesai_input',
                      });
                      showToast(
                        `Status TW ${
                          monitoringTw === 1
                            ? 'I'
                            : monitoringTw === 2
                            ? 'II'
                            : monitoringTw === 3
                            ? 'III'
                            : 'IV'
                        } dikirim (Selesai Input).`
                      );
                    }}
                    className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Selesai Input</span>
                  </button>
                </InfoTooltip>
              )}

              {activeMonitoringStatus === 'selesai_input' && (
                <span className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-[11px] font-bold bg-amber-500/10 text-amber-800 dark:text-amber-200 border border-amber-500/30">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Menunggu Verifikasi</span>
                </span>
              )}

              {activeMonitoringStatus === 'terverifikasi' && (
                <span className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-[11px] font-bold bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Siap Unduh</span>
                </span>
              )}
            </div>
          </section>
        )}

        {/* Adaptive Portal Navigation */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3">
          <div
            role="tablist"
            className={`grid sm:inline-flex items-center p-1 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 gap-1 w-full sm:w-auto ${
              showPohonTab && showUraianTugasTab
                ? 'grid-cols-2'
                : showPohonTab || showUraianTugasTab
                ? 'grid-cols-3'
                : 'grid-cols-2'
            }`}
          >
            {showPohonTab && (
              <InfoTooltip
                title="Pohon Kinerja Saya"
                description="Lihat indikator kinerja yang Anda ampu serta isi target renaksi dan realisasi per triwulan."
                align="start"
                className="w-full sm:w-auto"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activePortalTab === 'pohon'}
                  onClick={() => setActivePortalTab('pohon')}
                  className={`w-full sm:w-auto min-h-10 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                    activePortalTab === 'pohon'
                      ? 'bg-amber-800 text-white'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <GitFork className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    <span className="sm:hidden">Pohon ({personalStats.pohonCount})</span>
                    <span className="hidden sm:inline">Pohon Kinerja Saya ({personalStats.pohonCount})</span>
                  </span>
                </button>
              </InfoTooltip>
            )}

            {showUraianTugasTab && (
              <InfoTooltip
                title="Uraian Tugas Saya"
                description="Kelola daftar tugas harian/tambahan, atur urutan drag & drop, dan isi realisasi langsung."
                className="w-full sm:w-auto"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activePortalTab === 'uraian_tugas'}
                  onClick={() => setActivePortalTab('uraian_tugas')}
                  className={`w-full sm:w-auto min-h-10 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                    activePortalTab === 'uraian_tugas'
                      ? 'bg-amber-800 text-white'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <ClipboardList className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    <span className="sm:hidden">Ur. Tugas ({personalStats.utCount})</span>
                    <span className="hidden sm:inline">Uraian Tugas Saya ({personalStats.utCount})</span>
                  </span>
                </button>
              </InfoTooltip>
            )}

            <InfoTooltip
              title="Dokumen PK"
              description="Pratinjau dan unduh dokumen Perjanjian Kinerja (PDF atau Word) sesuai data yang telah diisi."
              className="w-full sm:w-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activePortalTab === 'dokumen_pk'}
                onClick={() => setActivePortalTab('dokumen_pk')}
                className={`w-full sm:w-auto min-h-10 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                  activePortalTab === 'dokumen_pk'
                    ? 'bg-amber-800 text-white'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                }`}
              >
                <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Dokumen PK</span>
              </button>
            </InfoTooltip>

            <InfoTooltip
              title="Dokumen LKj"
              description="Pratinjau Laporan Kinerja per triwulan, edit narasi evaluasi, lalu unduh ke PDF atau Word."
              align="end"
              className="w-full sm:w-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activePortalTab === 'dokumen_lkj'}
                onClick={() => setActivePortalTab('dokumen_lkj')}
                className={`w-full sm:w-auto min-h-10 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                  activePortalTab === 'dokumen_lkj'
                    ? 'bg-amber-800 text-white'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Dokumen LKj</span>
              </button>
            </InfoTooltip>
          </div>

          {activePortalTab === 'pohon' && pohonPribadi.ownedRows.length > 1 ? (
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto">
              <div className="grid grid-cols-2 sm:inline-flex items-center p-0.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                <InfoTooltip
                  title="Daftar Fokus Input"
                  description="Tampilan ringkas berbentuk daftar agar lebih cepat mengisi target dan realisasi indikator."
                  align="end"
                  className="w-full sm:w-auto"
                >
                  <button
                    type="button"
                    onClick={() => setPohonDisplayMode('list')}
                    className={`w-full sm:w-auto px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      pohonDisplayMode === 'list'
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    Daftar Fokus Input
                  </button>
                </InfoTooltip>
                <InfoTooltip
                  title="Pohon Kinerja"
                  description="Tampilan hierarki lengkap dari Tujuan, Sasaran, Program, hingga Sub Kegiatan."
                  align="end"
                  className="w-full sm:w-auto"
                >
                  <button
                    type="button"
                    onClick={() => setPohonDisplayMode('tree')}
                    className={`w-full sm:w-auto px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      pohonDisplayMode === 'tree'
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    Pohon Kinerja
                  </button>
                </InfoTooltip>
              </div>
            </div>
          ) : activePortalTab === 'uraian_tugas' ? (
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              {isPegawaiP3kpw && (
                <InfoTooltip
                  title="Periode P3KPW"
                  description="Saring uraian tugas berdasarkan periode kontrak JAN - SEP atau OKT - DES."
                  align="end"
                >
                  <div
                    role="group"
                    aria-label="Filter Jenis Periode P3KPW"
                    className="inline-flex items-center p-0.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 gap-0.5"
                  >
                    {(
                      [
                        { id: 'all', label: 'Semua' },
                        { id: 'jan_sep', label: 'JAN - SEP' },
                        { id: 'okt_des', label: 'OKT - DES' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPortalP3Filter(opt.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                          portalP3Filter === opt.id
                            ? 'bg-purple-700 text-white'
                            : 'text-zinc-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </InfoTooltip>
              )}

              {canEditRenaksiTarget && (
                <InfoTooltip
                  title="Tambah Uraian Tugas"
                  description="Tambahkan butir uraian tugas baru beserta indikator dan target triwulan."
                  align="end"
                >
                  <button
                    type="button"
                    onClick={() => {
                      const defaultP3: P3kpwPeriodeType =
                        portalP3Filter === 'okt_des' ? 'okt_des' : 'jan_sep';
                      setEditingUtRecord(null);
                      setUtFormMode(isPegawaiP3kpw ? 'p3kpw' : 'reguler');
                      setUtFormP3kpwPeriode(defaultP3);
                      setUtFormTugas('');
                      setUtFormIndikator('');
                      setUtFormSatuan('Dokumen');
                      setUtFormTipe('akumulatif');
                      setUtFormTargetTw(
                        isPegawaiP3kpw
                          ? defaultP3 === 'okt_des'
                            ? ['0', '0', '0', '3']
                            : ['3', '3', '3', '0']
                          : ['3', '3', '3', '3']
                      );
                      setUtFormError('');
                      setIsAddUtOpen(true);
                    }}
                    className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-bold bg-amber-800 hover:bg-amber-900 text-white transition-colors ml-auto sm:ml-0"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Tambah</span>
                  </button>
                </InfoTooltip>
              )}
            </div>
          ) : null}
        </div>

        {/* TAB 1: POHON KINERJA SAYA */}
        {activePortalTab === 'pohon' && (
          <section className="space-y-3">
            {pohonPribadi.ownedRows.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl py-12 px-6 text-center space-y-3">
                <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  Belum ada indikator Pohon Kinerja yang diampu pada Tahun{' '}
                  {selectedYear} ({tahapan})
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
                  {otherPohonCount > 0
                    ? `Ditemukan ${otherPohonCount} indikator yang Anda ampu pada tahapan ${otherTahapan}.`
                    : 'Apabila pekerjaan Anda berada di luar Pohon Kinerja SKPD, buka tab Uraian Tugas Saya untuk mengelola target dan realisasi kinerja.'}
                </p>
                {otherPohonCount > 0 && !isPegawaiP3kpw && (
                  <button
                    type="button"
                    onClick={() => setTahapan(otherTahapan)}
                    className="h-9 px-4 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <span>
                      Buka Tahapan {otherTahapan} ({otherPohonCount} indikator)
                    </span>
                  </button>
                )}
              </div>
            ) : pohonDisplayMode === 'tree' ? (
              <div className="space-y-4">
                {pohonPribadi.treeRoots.map((root) => renderTreeNode(root, 0))}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredOwnedList.length === 0 ? (
                  <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl py-10 px-4 text-center text-xs text-zinc-600 dark:text-zinc-400">
                    Seluruh indikator pada filter ini sudah terisi.
                  </div>
                ) : (
                  filteredOwnedList.map((row) => (
                    <div key={row.key}>{renderOwnedIndicatorCard(row)}</div>
                  ))
                )}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: URAIAN TUGAS SAYA (Dengan Input Realisasi Langsung & Drag-Drop Urutan) */}
        {activePortalTab === 'uraian_tugas' && (
          <section className="space-y-3">
            {myUraianTugas.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl py-10 px-6 text-center space-y-3">
                <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  Belum ada Uraian Tugas di Tahun {selectedYear}
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
                  {otherUtCount > 0
                    ? `Ditemukan ${otherUtCount} uraian tugas Anda pada tahapan ${otherTahapan}.`
                    : !canEditRenaksiTarget
                    ? 'Input Target Renaksi sedang non-aktif sehingga tambah/edit uraian tugas dinonaktifkan.'
                    : isPegawaiP3kpw
                    ? 'Klik Tambah untuk menambahkan uraian tugas P3KPW (JAN - SEP atau OKT - DES).'
                    : 'Klik Tambah untuk menambahkan uraian tugas pribadi di luar Pohon Kinerja.'}
                </p>
                {otherUtCount > 0 && !isPegawaiP3kpw && (
                  <button
                    type="button"
                    onClick={() => setTahapan(otherTahapan)}
                    className="h-9 px-4 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <span>
                      Buka Tahapan {otherTahapan} ({otherUtCount} tugas)
                    </span>
                  </button>
                )}
              </div>
            ) : (
              myUraianTugas.map(({ record, metrics }) => {
                const isP3 = isP3kpwRecord(record);
                const p3Periode = isP3
                  ? getP3kpwPeriodeType(record)
                  : undefined;
                const activeSlots =
                  isP3 && p3Periode
                    ? getP3kpwActiveQuarterIndices(p3Periode).map(
                        (idx) => metrics.quarterSlots[idx]
                      )
                    : metrics.quarterSlots;
                const isDragged = utDraggedId === record.id;
                const isDragOver =
                  utDragOverId === record.id && utDraggedId !== record.id;

                return (
                  <div
                    key={record.id}
                    onDragOver={(e) => {
                      if (!portalIsEditable || !utDraggedId) return;
                      e.preventDefault();
                      if (utDragOverId !== record.id) {
                        setUtDragOverId(record.id);
                      }
                    }}
                    onDragLeave={() => {
                      if (utDragOverId === record.id) setUtDragOverId(null);
                    }}
                    onDrop={(e) => {
                      if (!portalIsEditable) return;
                      e.preventDefault();
                      handleDropUtCard(record.id);
                    }}
                    className={`bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5 sm:p-4 space-y-3 transition-all ${
                      isDragged ? 'opacity-45' : ''
                    } ${
                      isDragOver
                        ? 'ring-2 ring-amber-500 bg-amber-500/5'
                        : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2 min-w-0">
                        {portalIsEditable && (
                          <button
                            type="button"
                            draggable={portalIsEditable}
                            onDragStart={(e) => {
                              setUtDraggedId(record.id);
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', record.id);
                            }}
                            onDragEnd={() => {
                              setUtDraggedId(null);
                              setUtDragOverId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.altKey && e.key === 'ArrowUp') {
                                e.preventDefault();
                                handleMoveUtCard(record.id, -1);
                              } else if (e.altKey && e.key === 'ArrowDown') {
                                e.preventDefault();
                                handleMoveUtCard(record.id, 1);
                              }
                            }}
                            title="Seret untuk mengurutkan (atau Alt+Panah Atas/Bawah)"
                            aria-label={`Geser urutan ${record.uraianTugas}`}
                            className="mt-0.5 p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-grab active:cursor-grabbing shrink-0"
                          >
                            <GripVertical
                              className="w-4 h-4"
                              aria-hidden="true"
                            />
                          </button>
                        )}

                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                            {record.jenis === 'tim' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold bg-purple-500/15 text-purple-800 dark:text-purple-300">
                                <Users className="w-3 h-3" aria-hidden="true" />
                                Tim Kerja
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold bg-sky-500/15 text-sky-800 dark:text-sky-300">
                                <User className="w-3 h-3" aria-hidden="true" />
                                Individu
                              </span>
                            )}

                            {metrics.isP3kpw && metrics.p3kpwPeriode && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
                                <CalendarRange
                                  className="w-3 h-3"
                                  aria-hidden="true"
                                />
                                {getP3kpwPeriodeLabel(metrics.p3kpwPeriode)}
                              </span>
                            )}

                            <span className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold">
                              {TIPE_INDIKATOR_LABELS[record.tipeIndikator]}
                            </span>

                            {savedUtId === record.id && (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                <Check className="w-3 h-3" aria-hidden="true" />
                                Tersimpan
                              </span>
                            )}
                          </div>

                          <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100 leading-snug">
                            {record.uraianTugas}
                          </div>
                          <div className="text-xs text-zinc-600 dark:text-zinc-400">
                            Indikator: {record.indikator} ({record.satuan})
                          </div>
                          {formatAuditStamp(record.updatedAt, record.updatedBy) && (
                            <div className="inline-flex items-center gap-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                              <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{formatAuditStamp(record.updatedAt, record.updatedBy)}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-1.5">
                        {canEditRenaksiTarget && (
                          <button
                            type="button"
                            onClick={() => openEditUtModal(record)}
                            title={
                              record.jenis === 'tim'
                                ? 'Edit Uraian Tugas Tim'
                                : 'Edit Uraian Tugas'
                            }
                            aria-label={`Edit ${record.uraianTugas}`}
                            className="min-h-8 min-w-8 inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-stone-100 dark:bg-zinc-800 hover:bg-amber-500/15 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span className="hidden sm:inline">Edit</span>
                          </button>
                        )}
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-extrabold tabular-nums border ${getCapaianTone(
                            metrics.capTahunan
                          )}`}
                        >
                          {formatPercent(metrics.capTahunan)}
                        </span>
                      </div>
                    </div>

                    {/* Mobile Inline Input Grid (< md) */}
                    <div className="md:hidden space-y-2">
                      <div
                        className={`grid gap-1.5 ${
                          activeSlots.length === 1
                            ? 'grid-cols-1'
                            : 'grid-cols-2'
                        }`}
                      >
                        {activeSlots.map((slot) => {
                          const unlocked =
                            portalIsEditable && isSlotUnlocked(slot);
                          return (
                            <div
                              key={slot.label}
                              className="rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 px-2.5 py-2 space-y-1"
                            >
                              <div className="flex items-center justify-between text-[10px] font-bold uppercase text-zinc-500 dark:text-zinc-400">
                                <span>{slot.label}</span>
                                <span className="font-mono">
                                  Target: {formatNum(record.targetTw[slot.slotIndex])}
                                </span>
                              </div>
                              <input
                                type="text"
                                inputMode="decimal"
                                disabled={!unlocked}
                                value={getPortalUtRealDraft(
                                  record,
                                  slot.slotIndex
                                )}
                                placeholder="Isi realisasi"
                                aria-label={`Realisasi ${slot.label} untuk ${record.uraianTugas}`}
                                onChange={(e) =>
                                  setPortalUtRealDraftVal(
                                    record,
                                    slot.slotIndex,
                                    e.target.value
                                  )
                                }
                                onBlur={(e) =>
                                  commitInlineUtReal(
                                    record,
                                    slot.slotIndex,
                                    e.target.value
                                  )
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    (e.target as HTMLInputElement).blur();
                                  } else if (e.key === 'Escape') {
                                    clearPortalUtRealDraft(record.id);
                                    (e.target as HTMLInputElement).blur();
                                  }
                                }}
                                className="w-full px-2 py-1 text-center font-mono font-bold text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 disabled:opacity-50"
                              />
                            </div>
                          );
                        })}
                      </div>

                      <div className="rounded-xl bg-stone-100/90 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 px-3 py-1.5 flex items-center justify-between text-xs">
                        <span className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                          Total {isP3 && p3Periode ? getP3kpwPeriodeLabel(p3Periode) : 'Tahunan'}
                        </span>
                        <span className="font-mono font-extrabold tabular-nums text-zinc-900 dark:text-zinc-100">
                          {formatNum(metrics.realTahunan)} /{' '}
                          {formatNum(metrics.targetPeriodeTotal)}{' '}
                          {record.satuan}
                        </span>
                      </div>
                    </div>

                    {/* Desktop/Tablet Inline Realisasi Table (md+) */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs min-w-[460px]">
                        <thead>
                          <tr className="border-y border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-[10px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                            <th className="py-1.5 px-2.5 w-28">Komponen</th>
                            {activeSlots.map((slot) => (
                              <th
                                key={slot.label}
                                className="py-1.5 px-2.5 text-center"
                              >
                                {slot.label}
                              </th>
                            ))}
                            <th className="py-1.5 px-2.5 text-right">
                              {isP3 && p3Periode
                                ? getP3kpwPeriodeLabel(p3Periode)
                                : 'Tahunan'}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80">
                          <tr>
                            <td className="py-1.5 px-2.5 font-semibold text-zinc-600 dark:text-zinc-400">
                              Target
                            </td>
                            {activeSlots.map((slot) => (
                              <td
                                key={slot.label}
                                className="py-1.5 px-2.5 text-center font-mono font-bold tabular-nums text-zinc-900 dark:text-zinc-100"
                              >
                                {formatNum(record.targetTw[slot.slotIndex])}
                              </td>
                            ))}
                            <td className="py-1.5 px-2.5 text-right font-mono font-extrabold tabular-nums text-zinc-900 dark:text-zinc-100">
                              {formatNum(metrics.targetPeriodeTotal)}{' '}
                              {record.satuan}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-1.5 px-2.5 font-semibold text-zinc-600 dark:text-zinc-400">
                              Realisasi
                            </td>
                            {activeSlots.map((slot) => {
                              const unlocked =
                                portalIsEditable && isSlotUnlocked(slot);
                              return (
                                <td key={slot.label} className="py-1.5 px-2">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    disabled={!unlocked}
                                    value={getPortalUtRealDraft(
                                      record,
                                      slot.slotIndex
                                    )}
                                    placeholder="-"
                                    aria-label={`Realisasi ${slot.label} untuk ${record.uraianTugas}`}
                                    title={
                                      unlocked
                                        ? 'Ketik nilai lalu Enter atau keluar kolom untuk menyimpan'
                                        : 'TW ini dikunci di Pengaturan Periode'
                                    }
                                    onChange={(e) =>
                                      setPortalUtRealDraftVal(
                                        record,
                                        slot.slotIndex,
                                        e.target.value
                                      )
                                    }
                                    onBlur={(e) =>
                                      commitInlineUtReal(
                                        record,
                                        slot.slotIndex,
                                        e.target.value
                                      )
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        (e.target as HTMLInputElement).blur();
                                      } else if (e.key === 'Escape') {
                                        clearPortalUtRealDraft(record.id);
                                        (e.target as HTMLInputElement).blur();
                                      }
                                    }}
                                    className="w-full max-w-[96px] mx-auto block px-2 py-1 text-center font-mono font-bold text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-amber-600"
                                  />
                                </td>
                              );
                            })}
                            <td className="py-1.5 px-2.5 text-right font-mono font-extrabold tabular-nums text-zinc-900 dark:text-zinc-100">
                              {formatNum(metrics.realTahunan)} {record.satuan}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        )}

        {/* TAB 3: DOKUMEN PK SAYA */}
        {activePortalTab === 'dokumen_pk' && (
          <DokumenPkPreviewView
            selectedYear={selectedYear}
            tahapan={effectiveTahapan}
            tujuans={tujuans}
            programs={programs}
            renjaState={renjaState}
            renaksiState={renaksiState}
            angkasState={angkasState}
            realisasiState={realisasiState}
            uraianTugasState={uraianTugasState}
            bidangList={bidangList}
            pegawaiList={pegawaiList}
            waliKota={waliKota}
            defaultTanggalIso={
              periodeSettings.tahunRenja[selectedYear]?.pkDefaultTanggalIso
            }
            lockedPegawai={pegawai}
            isDownloadLocked={session.role === 'pegawai' && Boolean(monitoringState) && !isActiveTwVerified}
            downloadLockMessage={`Unduh dokumen TW ${
              monitoringTw === 1 ? 'I' : monitoringTw === 2 ? 'II' : monitoringTw === 3 ? 'III' : 'IV'
            } hanya tersedia setelah status diverifikasi Admin. Status saat ini: ${MONITORING_STATUS_META[activeMonitoringStatus].label}.`}
          />
        )}

        {/* TAB 4: DOKUMEN LKJ SAYA */}
        {activePortalTab === 'dokumen_lkj' && (
          <DokumenLkjPreviewView
            selectedYear={selectedYear}
            tahapan={effectiveTahapan}
            defaultPeriode={defaultLkjPeriode}
            tujuans={tujuans}
            programs={programs}
            renjaState={renjaState}
            renaksiState={renaksiState}
            angkasState={angkasState}
            realisasiState={realisasiState}
            uraianTugasState={uraianTugasState}
            lkjState={lkjState}
            bidangList={bidangList}
            pegawaiList={pegawaiList}
            waliKota={waliKota}
            defaultTanggalIsoByPeriode={
              periodeSettings.tahunRenja[selectedYear]?.lkjDefaultTanggalIso
            }
            onSaveLkjNarrative={onSaveLkjNarrative}
            lockedPegawai={pegawai}
            onPeriodeChange={(p) =>
              setMonitoringTw(lkjPeriodeToMonitoringQuarter(p))
            }
            isDownloadLocked={session.role === 'pegawai' && Boolean(monitoringState) && !isActiveTwVerified}
            downloadLockMessage={`Unduh dokumen TW ${
              monitoringTw === 1 ? 'I' : monitoringTw === 2 ? 'II' : monitoringTw === 3 ? 'III' : 'IV'
            } hanya tersedia setelah status diverifikasi Admin. Status saat ini: ${MONITORING_STATUS_META[activeMonitoringStatus].label}.`}
            isNarrativeLocked={session.role === 'pegawai' && Boolean(monitoringState) && !isActiveTwDraft}
            narrativeLockMessage={`Edit narasi dikunci karena status TW ${
              monitoringTw === 1 ? 'I' : monitoringTw === 2 ? 'II' : monitoringTw === 3 ? 'III' : 'IV'
            } adalah ${MONITORING_STATUS_META[activeMonitoringStatus].label}.`}
          />
        )}
      </main>

      {/* MODAL 1: INPUT TARGET RENAKSI (Esc / X only) */}
      {editingRenaksiRow && (
        <ModalPortal
          onClose={() => setEditingRenaksiRow(null)}
          maxWidthClass="max-w-xl"
          ariaLabelledBy="pegawai-renaksi-modal-title"
        >
          <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2
                id="pegawai-renaksi-modal-title"
                className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100"
              >
                Input Target Renaksi ({effectiveTahapan} {selectedYear})
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate">
                {editingRenaksiRow.indikator} · Target Tahunan:{' '}
                <strong className="font-mono text-zinc-900 dark:text-zinc-100">
                  {formatNum(editingRenaksiRow.targetTahunan)}{' '}
                  {editingRenaksiRow.satuan}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingRenaksiRow(null)}
              aria-label="Tutup modal target renaksi"
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSaveRenaksiModal} className="p-5 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex-1 min-w-[180px]">
                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Tipe Indikator
                </label>
                <select
                  value={renaksiTipe}
                  onChange={(e) =>
                    setRenaksiTipe(e.target.value as RenaksiTipeIndikator)
                  }
                  className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                >
                  <option value="akumulatif">Akumulatif</option>
                  <option value="data_terakhir">Data Terakhir</option>
                  <option value="angka_terbanyak">Angka Terbanyak</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => {
                  const dist = autoDistributeTargetToTriwulan(
                    renaksiTipe,
                    editingRenaksiRow.targetTahunan
                  );
                  setRenaksiTw([
                    String(dist.tw1),
                    String(dist.tw2),
                    String(dist.tw3),
                    String(dist.tw4),
                  ]);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                <span>Bagi Otomatis</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(['TW I', 'TW II', 'TW III', 'TW IV'] as const).map(
                (label, idx) => {
                  const sdVal = [
                    previewRenaksiSd.sdTw1,
                    previewRenaksiSd.sdTw2,
                    previewRenaksiSd.sdTw3,
                    previewRenaksiSd.sdTw4,
                  ][idx];
                  return (
                    <div key={label}>
                      <label className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                        {label}
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={renaksiTw[idx]}
                        onChange={(e) => {
                          const next: [string, string, string, string] = [
                            ...renaksiTw,
                          ];
                          next[idx] = e.target.value;
                          setRenaksiTw(next);
                        }}
                        className="w-full px-2.5 py-2 text-xs font-mono font-bold tabular-nums rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-amber-600"
                      />
                      <div className="mt-1 text-[10px] font-mono tabular-nums text-zinc-500">
                        s.d.: {formatNum(sdVal)}
                      </div>
                    </div>
                  );
                }
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                value={renaksiCatatan}
                onChange={(e) => setRenaksiCatatan(e.target.value)}
                placeholder="Keterangan target triwulanan..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingRenaksiRow(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-700 hover:bg-amber-800 text-white"
              >
                Simpan Target Renaksi
              </button>
            </div>
          </form>
        </ModalPortal>
      )}

      {/* MODAL 2: INPUT REALISASI KINERJA (Esc / X only) */}
      {editingRealRow && (
        <ModalPortal
          onClose={() => setEditingRealRow(null)}
          maxWidthClass="max-w-2xl"
          ariaLabelledBy="pegawai-realisasi-modal-title"
        >
          <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2
                id="pegawai-realisasi-modal-title"
                className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100"
              >
                Realisasi Kinerja ({tahapan} {selectedYear})
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate">
                {editingRealRow.indikator} ({editingRealRow.satuan})
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingRealRow(null)}
              aria-label="Tutup modal realisasi"
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form
            onSubmit={handleSaveRealisasiModal}
            className="p-5 space-y-4 overflow-y-auto"
          >
            {editingRealRow.detailFormula && (
              <div className="px-3 py-2 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-700 dark:text-zinc-300">
                <strong>Formula:</strong> {editingRealRow.detailFormula}
              </div>
            )}

            {editingRealRow.formula === 'rata_rata_capaian' ||
            editingRealRow.formula === 'khusus_adm_keuangan' ? (
              <div className="space-y-3">
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Capaian indikator ini dihitung otomatis dari rata-rata capaian
                  sub-indikator di bawahnya.
                </p>
                {editingRealRow.breakdownItems.length > 0 && (
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-stone-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] text-zinc-600 dark:text-zinc-400">
                        <tr>
                          <th className="py-2 px-3 font-bold">Komponen</th>
                          <th className="py-2 px-2.5 text-right font-bold">
                            Capaian Tahunan
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800">
                        {editingRealRow.breakdownItems.map((b) => (
                          <tr key={b.id}>
                            <td className="py-2 px-3 text-zinc-800 dark:text-zinc-200">
                              {b.label}
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono font-bold tabular-nums">
                              {formatPercent(b.capTahunan)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setEditingRealRow(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            ) : (
              <>
                {editingRealRow.formula === 'rasio_persentase' ? (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(['TW I', 'TW II', 'TW III', 'TW IV'] as const).map(
                        (label, idx) => {
                          const locked = !twAktif[idx];
                          return (
                            <div
                              key={label}
                              className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 space-y-2"
                            >
                              <div className="flex items-center justify-between text-xs font-bold">
                                <span>
                                  {label} (Target:{' '}
                                  {formatNum(editingRealRow.targetTw[idx])})
                                </span>
                                {locked && (
                                  <Lock
                                    className="w-3.5 h-3.5 text-rose-500"
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 mb-0.5 truncate">
                                    {editingRealRow.defaultRasioPembilang ||
                                      'Pembilang'}
                                  </label>
                                  <input
                                    type="number"
                                    step="any"
                                    disabled={locked}
                                    value={realRasioTw[idx].pembilang}
                                    onChange={(e) => {
                                      const next = [...realRasioTw];
                                      next[idx] = {
                                        ...next[idx],
                                        pembilang: e.target.value,
                                      };
                                      setRealRasioTw(next);
                                    }}
                                    className="w-full px-2.5 py-1.5 text-xs font-mono font-bold rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 disabled:opacity-50"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 mb-0.5 truncate">
                                    {editingRealRow.defaultRasioPenyebut ||
                                      'Penyebut'}
                                  </label>
                                  <input
                                    type="number"
                                    step="any"
                                    disabled={locked}
                                    value={realRasioTw[idx].penyebut}
                                    onChange={(e) => {
                                      const next = [...realRasioTw];
                                      next[idx] = {
                                        ...next[idx],
                                        penyebut: e.target.value,
                                      };
                                      setRealRasioTw(next);
                                    }}
                                    className="w-full px-2.5 py-1.5 text-xs font-mono font-bold rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 disabled:opacity-50"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(['TW I', 'TW II', 'TW III', 'TW IV'] as const).map(
                      (label, idx) => {
                        const locked = !twAktif[idx];
                        return (
                          <div key={label}>
                            <label className="flex items-center justify-between text-[11px] font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                              <span>{label}</span>
                              {locked && (
                                <Lock
                                  className="w-3 h-3 text-rose-500"
                                  aria-hidden="true"
                                />
                              )}
                            </label>
                            <input
                              type="number"
                              step="any"
                              disabled={locked}
                              value={realNilaiTw[idx]}
                              onChange={(e) => {
                                const next: [string, string, string, string] = [
                                  ...realNilaiTw,
                                ];
                                next[idx] = e.target.value;
                                setRealNilaiTw(next);
                              }}
                              placeholder={locked ? 'Terkunci' : '-'}
                              className="w-full px-2.5 py-2 text-xs font-mono font-bold tabular-nums rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-amber-600"
                            />
                            <div className="mt-1 text-[10px] font-mono tabular-nums text-zinc-500">
                              Target: {formatNum(editingRealRow.targetTw[idx])}
                            </div>
                          </div>
                        );
                      }
                    )}
                  </div>
                )}

                {previewRealMetrics && (
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                      Pratinjau Capaian Tahunan
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-mono font-extrabold tabular-nums border ${getCapaianTone(
                        previewRealMetrics.capTahunan
                      )}`}
                    >
                      {formatNum(previewRealMetrics.realTahunan)} /{' '}
                      {formatNum(editingRealRow.targetTahunan)} (
                      {formatPercent(previewRealMetrics.capTahunan)})
                    </span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Catatan / Bukti Dukung (Opsional)
                  </label>
                  <input
                    type="text"
                    value={realCatatan}
                    onChange={(e) => setRealCatatan(e.target.value)}
                    placeholder="Nomor surat, tautan dokumen, atau keterangan..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingRealRow(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-700 hover:bg-amber-800 text-white"
                  >
                    Simpan Realisasi
                  </button>
                </div>
              </>
            )}
          </form>
        </ModalPortal>
      )}

      {/* MODAL 4: TAMBAH / EDIT URAIAN TUGAS (Esc / X only) */}
      {isAddUtOpen && canEditRenaksiTarget && (
        <ModalPortal
          onClose={() => {
            setIsAddUtOpen(false);
            setEditingUtRecord(null);
          }}
          maxWidthClass="max-w-xl"
          ariaLabelledBy="pegawai-add-ut-title"
        >
          <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
            <div>
              <h2
                id="pegawai-add-ut-title"
                className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100"
              >
                {editingUtRecord
                  ? editingUtRecord.jenis === 'tim'
                    ? 'Edit Uraian Tugas Tim'
                    : 'Edit Uraian Tugas'
                  : 'Tambah Uraian Tugas Pribadi'}
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                {getUraianTugasPeriodeLabel(
                  selectedYear,
                  utFormMode,
                  4,
                  utFormP3kpwPeriode
                )}{' '}
                · Tanpa Pagu Anggaran
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsAddUtOpen(false);
                setEditingUtRecord(null);
              }}
              aria-label="Tutup modal uraian tugas"
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form
            onSubmit={handleSaveNewPersonalUt}
            className="p-5 space-y-3.5 overflow-y-auto"
          >
            {utFormError && (
              <div className="px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {utFormError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
              <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                Status &amp; Skema Pegawai
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold ${
                  isPegawaiP3kpw
                    ? 'bg-purple-500/15 text-purple-800 dark:text-purple-300'
                    : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                }`}
              >
                {isPegawaiP3kpw
                  ? `P3KPW · PK Penetapan (${selectedYear})`
                  : `${pegawai.statusKepegawaian || 'ASN'} · ${effectiveTahapan} (${selectedYear})`}
              </span>
            </div>

            {isPegawaiP3kpw && (
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                  Jenis Periode P3KPW
                </label>
                <select
                  value={utFormP3kpwPeriode}
                  onChange={(e) =>
                    setUtFormP3kpwPeriode(e.target.value as P3kpwPeriodeType)
                  }
                  className="w-full px-3 py-1.5 text-xs font-bold rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                >
                  <option value="jan_sep">JAN - SEP (TW I-III)</option>
                  <option value="okt_des">OKT - DES (TW IV)</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                Uraian Tugas
              </label>
              <textarea
                rows={2}
                value={utFormTugas}
                onChange={(e) => setUtFormTugas(e.target.value)}
                placeholder="Tuliskan uraian tugas..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                Indikator Kinerja
              </label>
              <input
                type="text"
                value={utFormIndikator}
                onChange={(e) => setUtFormIndikator(e.target.value)}
                placeholder="Contoh: Jumlah dokumen terselesaikan"
                className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Satuan
                </label>
                <input
                  type="text"
                  list="pegawai-satuan-list"
                  value={utFormSatuan}
                  onChange={(e) => setUtFormSatuan(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
                <datalist id="pegawai-satuan-list">
                  {satuanList.map((s) => (
                    <option key={s.id} value={s.nama} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Tipe Indikator
                </label>
                <select
                  value={utFormTipe}
                  onChange={(e) =>
                    setUtFormTipe(e.target.value as RenaksiTipeIndikator)
                  }
                  className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                >
                  <option value="akumulatif">Akumulatif</option>
                  <option value="data_terakhir">Data Terakhir</option>
                  <option value="angka_terbanyak">Angka Terbanyak</option>
                </select>
              </div>
            </div>

            <div
              className={`grid gap-2 ${
                visibleUtModalIndices.length === 1
                  ? 'grid-cols-1 max-w-xs'
                  : visibleUtModalIndices.length === 3
                  ? 'grid-cols-1 sm:grid-cols-3'
                  : 'grid-cols-2 sm:grid-cols-4'
              }`}
            >
              {visibleUtModalIndices.map((idx) => {
                const slot = activeUtModalSlots[idx];
                return (
                  <div key={slot.label}>
                    <label className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                      {slot.label}
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={utFormTargetTw[idx]}
                      onChange={(e) => {
                        const next: [string, string, string, string] = [
                          ...utFormTargetTw,
                        ];
                        next[idx] = e.target.value;
                        setUtFormTargetTw(next);
                      }}
                      className="w-full px-2.5 py-1.5 text-xs font-mono font-bold rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                    />
                  </div>
                );
              })}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsAddUtOpen(false);
                  setEditingUtRecord(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-700 hover:bg-amber-800 text-white"
              >
                {editingUtRecord ? 'Simpan Perubahan' : 'Simpan Uraian Tugas'}
              </button>
            </div>
          </form>
        </ModalPortal>
      )}

      {/* MODAL 5: GANTI KATA SANDI MANDIRI (Esc / X only) */}
      {isPasswordModalOpen && (
        <ModalPortal
          onClose={() => setIsPasswordModalOpen(false)}
          maxWidthClass="max-w-md"
          ariaLabelledBy="pegawai-pwd-modal-title"
        >
          <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
            <h2
              id="pegawai-pwd-modal-title"
              className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100"
            >
              Ganti Kata Sandi Akun
            </h2>
            <button
              type="button"
              onClick={() => setIsPasswordModalOpen(false)}
              aria-label="Tutup modal ganti sandi"
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <form onSubmit={handleSavePassword} className="p-5 space-y-3.5">
            {pwdError && (
              <div className="px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {pwdError}
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                Kata Sandi Baru
              </label>
              <input
                type="password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                placeholder="Minimal 4 karakter"
                className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                Ulangi Kata Sandi Baru
              </label>
              <input
                type="password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                placeholder="Ketik ulang kata sandi baru"
                className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>
            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-700 hover:bg-amber-800 text-white"
              >
                Perbarui Sandi
              </button>
            </div>
          </form>
        </ModalPortal>
      )}

      {isNoteModalOpen && activeMonitoringRecord?.catatan && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 bg-zinc-950/70 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                    Catatan Admin · TW {monitoringTw === 1 ? 'I' : monitoringTw === 2 ? 'II' : monitoringTw === 3 ? 'III' : 'IV'} {selectedYear}
                  </h3>
                  {activeMonitoringRecord.updatedBy && (
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Oleh {activeMonitoringRecord.updatedBy}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsNoteModalOpen(false)}
                  aria-label="Tutup catatan admin"
                  className="p-1 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-zinc-800 dark:text-zinc-100 whitespace-pre-wrap leading-relaxed">
                {activeMonitoringRecord.catatan}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsNoteModalOpen(false)}
                  className="h-9 px-4 rounded-xl text-xs font-bold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
