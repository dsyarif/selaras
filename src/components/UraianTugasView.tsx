/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  Plus,
  Search,
  Users,
  User,
  Pencil,
  Trash2,
  X,
  Lock,
  Sparkles,
  CheckCircle2,
  SlidersHorizontal,
  CalendarRange,
  FileSpreadsheet,
  Copy,
  ListOrdered,
  GripVertical,
  Check,
  Clock,
  Download,
} from 'lucide-react';
import { MasterBidang, MasterPegawai, MasterSatuan } from '../types/master';
import {
  P3kpwPeriodeType,
  PeriodeSettingsState,
  RenaksiTipeIndikator,
  RenjaTahapanType,
  UraianTugasDatabaseState,
  UraianTugasJenis,
  UraianTugasPeriodeMode,
  UraianTugasRecord,
} from '../types/renstra';
import { matchesBidangFilter } from '../utils/masterData';
import {
  autoDistributeTargetToTriwulan,
  TIPE_INDIKATOR_LABELS,
} from '../utils/renaksiData';
import { getYearTwAccess } from '../utils/periodeSettings';
import { SearchablePegawaiSelect } from './SearchablePegawaiSelect';
import { formatAuditStamp } from '../utils/auditTrail';
import { downloadXlsxFile } from '../utils/xlsxGenerator';
import { buildUraianTugasExportSheets } from '../utils/excelExportData';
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
  QuarterlyNullableTuple,
  sortUraianTugasByUrutan,
  UraianTugasQuarterSlot,
} from '../utils/uraianTugasData';
import { ModalPortal } from './ModalPortal';
import { SortableTh } from './SortableTh';
import { useTableSort } from '../utils/tableSort';
import {
  ImportUraianTugasModal,
  UraianTugasImportSaveMode,
} from './ImportUraianTugasModal';

interface UraianTugasViewProps {
  pageMode?: 'reguler' | 'p3kpw';
  tahapan?: RenjaTahapanType;
  onChangeTahapan?: (t: RenjaTahapanType) => void;
  onCopyPenetapanToPerubahan?: (year: number) => void;
  selectedYear: number;
  uraianTugasState: UraianTugasDatabaseState;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  satuanList: MasterSatuan[];
  isEditable: boolean;
  periodeSettings: PeriodeSettingsState;
  twAktif: [boolean, boolean, boolean, boolean];
  onOpenPeriodeSettings: () => void;
  onSaveItem: (item: UraianTugasRecord) => void;
  onReorderItems?: (updates: { id: string; urutan: number }[]) => void;
  onDeleteItem: (id: string) => void;
  onImportItems: (
    records: UraianTugasRecord[],
    meta: {
      saveMode: UraianTugasImportSaveMode;
      periodeMode: UraianTugasPeriodeMode;
      year: number;
      tahapan?: RenjaTahapanType;
      p3kpwPeriode?: P3kpwPeriodeType;
    }
  ) => void;
  onCopyFromPrevYear: (
    targetYear: number,
    scope?: {
      pageMode: 'reguler' | 'p3kpw';
      tahapan?: RenjaTahapanType;
      p3kpwPeriode?: P3kpwPeriodeType;
    }
  ) => void;
}

type RegulerFilterTab = 'all' | 'individu' | 'tim';
type P3kpwFilterTab = 'all' | 'jan_sep' | 'okt_des';
type PeriodeFilterKey = 'tahunan' | 'tw1' | 'tw2' | 'tw3' | 'tw4';

function formatNum(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '-';
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 2,
  }).format(val);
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

function getCapaianBarColor(val: number | null): string {
  if (val === null) return 'bg-zinc-300 dark:bg-zinc-700';
  if (val >= 90) return 'bg-emerald-500';
  if (val >= 70) return 'bg-amber-500';
  return 'bg-rose-500';
}

function parseNullableNumberInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const normalized = trimmed.replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export const UraianTugasView: React.FC<UraianTugasViewProps> = ({
  pageMode = 'reguler',
  tahapan = 'Penetapan',
  onChangeTahapan,
  onCopyPenetapanToPerubahan,
  selectedYear,
  uraianTugasState,
  bidangList,
  pegawaiList,
  satuanList,
  isEditable,
  periodeSettings,
  twAktif,
  onOpenPeriodeSettings,
  onSaveItem,
  onReorderItems,
  onDeleteItem,
  onImportItems,
  onCopyFromPrevYear,
}) => {
  const isP3kpwPage = pageMode === 'p3kpw';
  const effectiveTahapan: RenjaTahapanType = isP3kpwPage ? 'Penetapan' : tahapan;

  const [regulerFilter, setRegulerFilter] = useState<RegulerFilterTab>('all');
  const [p3kpwFilter, setP3kpwFilter] = useState<P3kpwFilterTab>('all');
  const [bidangFilter, setBidangFilter] = useState<string>('all');
  const [pengampuFilter, setPengampuFilter] = useState<string>('all');
  const [periodeFilter, setPeriodeFilter] =
    useState<PeriodeFilterKey>('tahunan');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);
  const [importToast, setImportToast] = useState<string>('');

  // Inline quick realization drafts (avoiding modal)
  const [inlineRealDrafts, setInlineRealDrafts] = useState<
    Record<string, [string, string, string, string]>
  >({});
  const [savedFlashId, setSavedFlashId] = useState<string | null>(null);
  // Drag and drop ordering state
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  // Modal Form State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingUrutan, setEditingUrutan] = useState<number | undefined>(
    undefined
  );
  const [formP3kpwPeriode, setFormP3kpwPeriode] =
    useState<P3kpwPeriodeType>('jan_sep');
  const [formJenis, setFormJenis] = useState<UraianTugasJenis>('individu');
  const [formPengampuNip, setFormPengampuNip] = useState<string>('');
  const [formUraianTugas, setFormUraianTugas] = useState<string>('');
  const [formIndikator, setFormIndikator] = useState<string>('');
  const [formSatuan, setFormSatuan] = useState<string>('Dokumen');
  const [formTipeIndikator, setFormTipeIndikator] =
    useState<RenaksiTipeIndikator>('akumulatif');
  const [formTargetTahunan, setFormTargetTahunan] = useState<string>('12');
  const [formTargetTw, setFormTargetTw] = useState<
    [string, string, string, string]
  >(['3', '3', '3', '3']);
  const [formRealBersama, setFormRealBersama] = useState<
    [string, string, string, string]
  >(['', '', '', '']);
  const [formCatatan, setFormCatatan] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  useEffect(() => {
    setInlineRealDrafts({});
    setDraggedId(null);
    setDragOverId(null);
  }, [pageMode, selectedYear, effectiveTahapan, p3kpwFilter]);

  const bidangMap = useMemo(() => {
    const map = new Map<string, MasterBidang>();
    bidangList.forEach((b) => map.set(b.id, b));
    return map;
  }, [bidangList]);

  const pegawaiMap = useMemo(() => {
    const map = new Map<string, MasterPegawai>();
    pegawaiList.forEach((p) => map.set(p.nip, p));
    return map;
  }, [pegawaiList]);

  const sortedPegawai = useMemo(
    () =>
      [...pegawaiList]
        .filter((p) => p.status !== 'Pensiun' && p.status !== 'Tidak Aktif')
        .sort((a, b) => a.nama.localeCompare(b.nama, 'id')),
    [pegawaiList]
  );

  const modalPegawaiOptions = useMemo(() => {
    if (!isP3kpwPage) return sortedPegawai;
    const onlyP3 = sortedPegawai.filter(
      (p) => p.statusKepegawaian === 'P3KPW'
    );
    return onlyP3.length > 0 ? onlyP3 : sortedPegawai;
  }, [isP3kpwPage, sortedPegawai]);

  const yearItems = useMemo(() => {
    const raw = (uraianTugasState.items || []).filter((item) => {
      if (!item || item.isActive === false) return false;
      if (!matchesUraianTugasYear(item, selectedYear)) return false;
      const itemIsP3 = isP3kpwRecord(item);
      if (isP3kpwPage) {
        return itemIsP3;
      }
      if (itemIsP3) return false;
      return matchesUraianTugasTahapan(item, effectiveTahapan);
    });
    return sortUraianTugasByUrutan(raw);
  }, [uraianTugasState.items, selectedYear, isP3kpwPage, effectiveTahapan]);

  const computedRows = useMemo(() => {
    return yearItems.map((record) => {
      const firstNip = record.pengampuNips?.[0] || '';
      const peg = pegawaiMap.get(firstNip);
      const resolvedBidangId = record.bidangId || peg?.bidangId || '';
      return {
        record,
        metrics: computeUraianTugasMetrics(record, pegawaiList),
        bidangId: resolvedBidangId,
        bidangNama:
          bidangMap.get(resolvedBidangId)?.nama ||
          peg?.bidangNama ||
          'Umum / Lintas Bidang',
      };
    });
  }, [yearItems, pegawaiList, pegawaiMap, bidangMap]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return computedRows.filter(({ record, metrics, bidangId, bidangNama }) => {
      if (isP3kpwPage) {
        if (
          p3kpwFilter !== 'all' &&
          getP3kpwPeriodeType(record) !== p3kpwFilter
        ) {
          return false;
        }
      } else {
        if (regulerFilter === 'individu' && record.jenis !== 'individu') {
          return false;
        }
        if (regulerFilter === 'tim' && record.jenis !== 'tim') {
          return false;
        }
      }
      if (
        bidangFilter !== 'all' &&
        !matchesBidangFilter(bidangId, bidangFilter, bidangList)
      ) {
        return false;
      }
      if (
        pengampuFilter !== 'all' &&
        !record.pengampuNips.includes(pengampuFilter)
      ) {
        return false;
      }
      if (q) {
        const hay = [
          record.uraianTugas,
          record.indikator,
          bidangNama,
          metrics.periodeLabel,
          ...metrics.memberMetrics.map((m) => `${m.nama} ${m.nip}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    computedRows,
    isP3kpwPage,
    p3kpwFilter,
    regulerFilter,
    bidangFilter,
    pengampuFilter,
    searchQuery,
    bidangList,
  ]);

  const getActiveCapaian = (
    capSdTw: QuarterlyNullableTuple,
    capTahunan: number | null
  ): number | null => {
    if (periodeFilter === 'tw1') return capSdTw[0];
    if (periodeFilter === 'tw2') return capSdTw[1];
    if (periodeFilter === 'tw3') return capSdTw[2];
    if (periodeFilter === 'tw4') return capSdTw[3];
    return capTahunan;
  };

  const getActiveRealisasi = (
    realSdTw: QuarterlyNullableTuple,
    realTahunan: number | null
  ): number | null => {
    if (periodeFilter === 'tw1') return realSdTw[0];
    if (periodeFilter === 'tw2') return realSdTw[1];
    if (periodeFilter === 'tw3') return realSdTw[2];
    if (periodeFilter === 'tw4') return realSdTw[3];
    return realTahunan;
  };

  const getActiveTarget = (
    targetSdTw: [number, number, number, number],
    targetPeriodeTotal: number
  ): number => {
    if (periodeFilter === 'tw1') return targetSdTw[0];
    if (periodeFilter === 'tw2') return targetSdTw[1];
    if (periodeFilter === 'tw3') return targetSdTw[2];
    if (periodeFilter === 'tw4') return targetSdTw[3];
    return targetPeriodeTotal;
  };

  const standardSortAccessors = useMemo(
    () => ({
      uraian: (row: (typeof filteredRows)[number]) =>
        `${row.record.uraianTugas} ${row.record.indikator}`,
      pengampu: (row: (typeof filteredRows)[number]) =>
        row.metrics.memberMetrics.map((m) => m.nama).join(', '),
      target: (row: (typeof filteredRows)[number]) =>
        row.metrics.targetPeriodeTotal,
      realisasi: (row: (typeof filteredRows)[number]) => {
        if (periodeFilter === 'tw1') return row.metrics.capSdTw[0];
        if (periodeFilter === 'tw2') return row.metrics.capSdTw[1];
        if (periodeFilter === 'tw3') return row.metrics.capSdTw[2];
        if (periodeFilter === 'tw4') return row.metrics.capSdTw[3];
        return row.metrics.capTahunan;
      },
    }),
    [periodeFilter]
  );

  const standardSort = useTableSort(filteredRows, standardSortAccessors);

  const periodeLabelMap: Record<PeriodeFilterKey, string> = {
    tahunan: isP3kpwPage ? 'Sesuai Periode' : 'Tahunan',
    tw1: 's.d. TW I',
    tw2: 's.d. TW II',
    tw3: 's.d. TW III',
    tw4: 's.d. TW IV',
  };

  const kpiSummary = useMemo(() => {
    const total = computedRows.length;
    const individuCount = computedRows.filter(
      (r) => r.record.jenis === 'individu'
    ).length;
    const timCount = computedRows.filter((r) => r.record.jenis === 'tim').length;
    const janSepCount = computedRows.filter(
      (r) => getP3kpwPeriodeType(r.record) === 'jan_sep'
    ).length;
    const oktDesCount = computedRows.filter(
      (r) => getP3kpwPeriodeType(r.record) === 'okt_des'
    ).length;
    const capVals = filteredRows
      .map((r) => getActiveCapaian(r.metrics.capSdTw, r.metrics.capTahunan))
      .filter((v): v is number => v !== null && !Number.isNaN(v));
    const avgCapaian =
      capVals.length > 0
        ? Math.round(
            (capVals.reduce((s, v) => s + v, 0) / capVals.length +
              Number.EPSILON) *
              100
          ) / 100
        : null;
    return {
      total,
      individuCount,
      timCount,
      janSepCount,
      oktDesCount,
      avgCapaian,
      filledCount: capVals.length,
      filteredTotal: filteredRows.length,
    };
  }, [computedRows, filteredRows, periodeFilter]);

  const computeNextUrutan = (
    nip: string,
    targetP3Periode: P3kpwPeriodeType
  ): number => {
    const scopeRows = yearItems.filter((item) => {
      if (isP3kpwPage && getP3kpwPeriodeType(item) !== targetP3Periode) {
        return false;
      }
      if (nip && !(item.pengampuNips || []).includes(nip)) {
        return false;
      }
      return true;
    });
    const maxUrutan = scopeRows.reduce((max, r) => {
      const u = typeof r.urutan === 'number' && Number.isFinite(r.urutan) ? r.urutan : 0;
      return Math.max(max, u);
    }, 0);
    return maxUrutan > 0 ? maxUrutan + 1 : scopeRows.length + 1;
  };

  const isSlotUnlocked = (slot: UraianTugasQuarterSlot): boolean => {
    if (!periodeSettings.tahunRenja[slot.year]) {
      return true;
    }
    return getYearTwAccess(periodeSettings, slot.year)[slot.quarter - 1];
  };

  const openCreateModal = () => {
    const defaultP3: P3kpwPeriodeType =
      p3kpwFilter === 'okt_des' ? 'okt_des' : 'jan_sep';
    const preselectedNip =
      pengampuFilter !== 'all'
        ? pengampuFilter
        : modalPegawaiOptions[0]?.nip || '';
    const nextUrutan = computeNextUrutan(preselectedNip, defaultP3);

    setEditingId(null);
    setEditingUrutan(nextUrutan);
    setFormP3kpwPeriode(defaultP3);
    setFormJenis('individu');
    setFormPengampuNip(preselectedNip);
    setFormUraianTugas('');
    setFormIndikator('');
    setFormSatuan(isP3kpwPage ? 'Laporan' : 'Dokumen');
    setFormTipeIndikator('akumulatif');
    if (isP3kpwPage && defaultP3 === 'okt_des') {
      setFormTargetTahunan('3');
      setFormTargetTw(['0', '0', '0', '3']);
    } else if (isP3kpwPage) {
      setFormTargetTahunan('9');
      setFormTargetTw(['3', '3', '3', '0']);
    } else {
      setFormTargetTahunan('12');
      setFormTargetTw(['3', '3', '3', '3']);
    }
    setFormRealBersama(['', '', '', '']);
    setFormCatatan('');
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (rec: UraianTugasRecord) => {
    const p3Periode = getP3kpwPeriodeType(rec);
    setEditingId(rec.id);
    setEditingUrutan(rec.urutan);
    setFormP3kpwPeriode(p3Periode);
    setFormJenis(rec.jenis);
    setFormPengampuNip(rec.pengampuNips?.[0] || '');
    setFormUraianTugas(rec.uraianTugas);
    setFormIndikator(rec.indikator);
    setFormSatuan(rec.satuan);
    setFormTipeIndikator(rec.tipeIndikator);
    setFormTargetTahunan(String(rec.targetTahunan));
    setFormTargetTw([
      String(rec.targetTw[0]),
      String(rec.targetTw[1]),
      String(rec.targetTw[2]),
      String(rec.targetTw[3]),
    ]);
    const sharedNorm = normalizeQuarterlyNullableTuple(rec.realisasiBersamaTw);
    setFormRealBersama([
      sharedNorm[0] === null ? '' : String(sharedNorm[0]),
      sharedNorm[1] === null ? '' : String(sharedNorm[1]),
      sharedNorm[2] === null ? '' : String(sharedNorm[2]),
      sharedNorm[3] === null ? '' : String(sharedNorm[3]),
    ]);
    setFormCatatan(rec.catatan || '');
    setFormError('');
    setIsModalOpen(true);
  };

  const computeTotalTargetForMode = (
    tipe: RenaksiTipeIndikator,
    nums: [number, number, number, number],
    p3Periode: P3kpwPeriodeType
  ): number => {
    if (isP3kpwPage) {
      return getTargetTotalFromQuarters(tipe, nums, p3Periode);
    }
    return getTargetTotalFromQuarters(tipe, nums);
  };

  const handleQuarterTargetChange = (idx: number, rawVal: string) => {
    const next: [string, string, string, string] = [...formTargetTw];
    next[idx] = rawVal;
    setFormTargetTw(next);
    if (isP3kpwPage) {
      const nums: [number, number, number, number] = [
        Number(next[0].replace(',', '.')) || 0,
        Number(next[1].replace(',', '.')) || 0,
        Number(next[2].replace(',', '.')) || 0,
        Number(next[3].replace(',', '.')) || 0,
      ];
      setFormTargetTahunan(
        String(
          computeTotalTargetForMode(formTipeIndikator, nums, formP3kpwPeriode)
        )
      );
    }
  };

  const handleTipeIndikatorChange = (nextTipe: RenaksiTipeIndikator) => {
    setFormTipeIndikator(nextTipe);
    if (isP3kpwPage) {
      const nums: [number, number, number, number] = [
        Number(formTargetTw[0].replace(',', '.')) || 0,
        Number(formTargetTw[1].replace(',', '.')) || 0,
        Number(formTargetTw[2].replace(',', '.')) || 0,
        Number(formTargetTw[3].replace(',', '.')) || 0,
      ];
      setFormTargetTahunan(
        String(computeTotalTargetForMode(nextTipe, nums, formP3kpwPeriode))
      );
    }
  };

  const handleChangeFormP3kpwPeriode = (nextPeriode: P3kpwPeriodeType) => {
    setFormP3kpwPeriode(nextPeriode);
    const nums: [number, number, number, number] = [
      Number(formTargetTw[0].replace(',', '.')) || 0,
      Number(formTargetTw[1].replace(',', '.')) || 0,
      Number(formTargetTw[2].replace(',', '.')) || 0,
      Number(formTargetTw[3].replace(',', '.')) || 0,
    ];
    setFormTargetTahunan(
      String(computeTotalTargetForMode(formTipeIndikator, nums, nextPeriode))
    );
  };

  const handleAutoDistributeTarget = () => {
    const totalNum = Number(formTargetTahunan.replace(',', '.')) || 0;
    if (isP3kpwPage && formP3kpwPeriode === 'okt_des') {
      setFormTargetTw(['0', '0', '0', String(totalNum)]);
      return;
    }
    if (isP3kpwPage && formP3kpwPeriode === 'jan_sep') {
      if (formTipeIndikator === 'akumulatif') {
        const base = Math.floor((totalNum / 3) * 100) / 100;
        const rem = Math.round((totalNum - base * 2) * 100) / 100;
        setFormTargetTw([String(base), String(base), String(rem), '0']);
      } else {
        setFormTargetTw([
          String(totalNum),
          String(totalNum),
          String(totalNum),
          '0',
        ]);
      }
      return;
    }
    const dist = autoDistributeTargetToTriwulan(formTipeIndikator, totalNum);
    setFormTargetTw([
      String(dist.tw1),
      String(dist.tw2),
      String(dist.tw3),
      String(dist.tw4),
    ]);
  };

  const modalQuarterSlots = useMemo(
    () =>
      getUraianTugasQuarterSlots(
        selectedYear,
        isP3kpwPage ? 'p3kpw' : 'reguler',
        4
      ),
    [selectedYear, isP3kpwPage]
  );

  const visibleModalQuarterIndices = useMemo(() => {
    if (!isP3kpwPage) return [0, 1, 2, 3];
    return getP3kpwActiveQuarterIndices(formP3kpwPeriode);
  }, [isP3kpwPage, formP3kpwPeriode]);

  // Live preview metrics inside modal
  const draftPreviewRecord = useMemo<UraianTugasRecord>(() => {
    const targetTwNum: [number, number, number, number] = [
      Number(formTargetTw[0].replace(',', '.')) || 0,
      Number(formTargetTw[1].replace(',', '.')) || 0,
      Number(formTargetTw[2].replace(',', '.')) || 0,
      Number(formTargetTw[3].replace(',', '.')) || 0,
    ];
    if (isP3kpwPage && formP3kpwPeriode === 'jan_sep') {
      targetTwNum[3] = 0;
    } else if (isP3kpwPage && formP3kpwPeriode === 'okt_des') {
      targetTwNum[0] = 0;
      targetTwNum[1] = 0;
      targetTwNum[2] = 0;
    }

    const targetTahunanNum = isP3kpwPage
      ? computeTotalTargetForMode(
          formTipeIndikator,
          targetTwNum,
          formP3kpwPeriode
        )
      : Number(formTargetTahunan.replace(',', '.')) || 0;

    const sharedReal: QuarterlyNullableTuple = [
      parseNullableNumberInput(formRealBersama[0]),
      parseNullableNumberInput(formRealBersama[1]),
      parseNullableNumberInput(formRealBersama[2]),
      parseNullableNumberInput(formRealBersama[3]),
    ];

    const selectedPeg = pegawaiMap.get(formPengampuNip);
    const resolvedUrutan = editingId
      ? editingUrutan
      : computeNextUrutan(formPengampuNip, formP3kpwPeriode);

    return {
      id: editingId || 'draft',
      year: selectedYear,
      tahapan: isP3kpwPage ? 'Penetapan' : effectiveTahapan,
      periodeMode: isP3kpwPage ? 'p3kpw' : 'reguler',
      p3kpwPeriode: isP3kpwPage ? formP3kpwPeriode : undefined,
      urutan: resolvedUrutan,
      jenis: formJenis,
      bidangId: selectedPeg?.bidangId || '',
      pengampuNips: formPengampuNip ? [formPengampuNip] : [],
      uraianTugas: formUraianTugas.trim(),
      indikator: formIndikator.trim(),
      satuan: formSatuan.trim() || 'Dokumen',
      tipeIndikator: formTipeIndikator,
      targetTahunan: targetTahunanNum,
      targetTw: targetTwNum,
      realisasiMode: 'sama_semua',
      realisasiBersamaTw: sharedReal,
      isActive: true,
      catatan: formCatatan.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
  }, [
    editingId,
    editingUrutan,
    selectedYear,
    isP3kpwPage,
    effectiveTahapan,
    formP3kpwPeriode,
    formJenis,
    formPengampuNip,
    formUraianTugas,
    formIndikator,
    formSatuan,
    formTipeIndikator,
    formTargetTahunan,
    formTargetTw,
    formRealBersama,
    formCatatan,
    pegawaiMap,
  ]);

  const draftPreviewMetrics = useMemo(
    () => computeUraianTugasMetrics(draftPreviewRecord, pegawaiList),
    [draftPreviewRecord, pegawaiList]
  );

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formPengampuNip) {
      setFormError('Pilih pegawai pengampu uraian tugas.');
      return;
    }
    if (!formUraianTugas.trim()) {
      setFormError('Uraian tugas wajib diisi.');
      return;
    }
    if (!formIndikator.trim()) {
      setFormError('Indikator kinerja wajib diisi.');
      return;
    }

    const finalRecord: UraianTugasRecord = {
      ...draftPreviewRecord,
      id:
        editingId ||
        `ut-${selectedYear}-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
      updatedAt: new Date().toISOString(),
    };

    onSaveItem(finalRecord);
    setIsModalOpen(false);
  };

  const commitInlineRealisasi = (
    record: UraianTugasRecord,
    slotIndex: 0 | 1 | 2 | 3,
    rawVal: string
  ) => {
    const currentTuple = normalizeQuarterlyNullableTuple(
      record.realisasiBersamaTw
    );
    const parsedVal = parseNullableNumberInput(rawVal);
    if (parsedVal !== currentTuple[slotIndex]) {
      const nextTuple: QuarterlyNullableTuple = [...currentTuple];
      nextTuple[slotIndex] = parsedVal;
      onSaveItem({
        ...record,
        realisasiMode: 'sama_semua',
        realisasiBersamaTw: nextTuple,
        updatedAt: new Date().toISOString(),
      });
      setSavedFlashId(record.id);
      window.setTimeout(() => {
        setSavedFlashId((cur) => (cur === record.id ? null : cur));
      }, 1500);
    }
    setInlineRealDrafts((prev) => {
      if (!prev[record.id]) return prev;
      const next = { ...prev };
      delete next[record.id];
      return next;
    });
  };

  const canDragDrop = isEditable && standardSort.sortKey === null;

  const applyRowReorder = (orderedRecords: UraianTugasRecord[]) => {
    const updates = orderedRecords.map((rec, idx) => ({
      id: rec.id,
      urutan: idx + 1,
    }));
    if (onReorderItems) {
      onReorderItems(updates);
    } else {
      updates.forEach((u) => {
        const targetRec = orderedRecords.find((r) => r.id === u.id);
        if (targetRec && targetRec.urutan !== u.urutan) {
          onSaveItem({
            ...targetRec,
            urutan: u.urutan,
            updatedAt: new Date().toISOString(),
          });
        }
      });
    }
  };

  const handleDropRow = (targetId: string) => {
    if (!canDragDrop || !draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const currentList = standardSort.sortedRows.map((r) => r.record);
    const fromIdx = currentList.findIndex((r) => r.id === draggedId);
    const toIdx = currentList.findIndex((r) => r.id === targetId);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const reordered = [...currentList];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    applyRowReorder(reordered);
    setDraggedId(null);
    setDragOverId(null);
  };

  const handleMoveRowByOffset = (recordId: string, delta: -1 | 1) => {
    if (!canDragDrop) return;
    const currentList = standardSort.sortedRows.map((r) => r.record);
    const fromIdx = currentList.findIndex((r) => r.id === recordId);
    const toIdx = fromIdx + delta;
    if (fromIdx === -1 || toIdx < 0 || toIdx >= currentList.length) return;
    const reordered = [...currentList];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    applyRowReorder(reordered);
  };

  const hasAnyLockedTw = twAktif.some((flag) => !flag);

  const getRealDraftString = (
    record: UraianTugasRecord,
    slotIndex: 0 | 1 | 2 | 3
  ): string => {
    const draftTuple = inlineRealDrafts[record.id];
    if (draftTuple && draftTuple[slotIndex] !== undefined) {
      return draftTuple[slotIndex];
    }
    const stored = normalizeQuarterlyNullableTuple(record.realisasiBersamaTw)[
      slotIndex
    ];
    return stored === null ? '' : String(stored);
  };

  const setRealDraftValue = (
    record: UraianTugasRecord,
    slotIndex: 0 | 1 | 2 | 3,
    val: string
  ) => {
    setInlineRealDrafts((prev) => {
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

  const clearRealDraftRow = (recordId: string) => {
    setInlineRealDrafts((prev) => {
      if (!prev[recordId]) return prev;
      const next = { ...prev };
      delete next[recordId];
      return next;
    });
  };

  return (
    <div className="space-y-3">
      {/* KPI Summary: Ultra-compact single bar for P3KPW, 4-card strip for Reguler */}
      {isP3kpwPage ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-500/15 text-purple-800 dark:text-purple-300">
              PK Penetapan · TA {selectedYear}
            </span>
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">
              <strong className="font-mono font-extrabold text-zinc-900 dark:text-zinc-100">
                {kpiSummary.total}
              </strong>{' '}
              indikator
            </span>
            <span className="text-zinc-400 dark:text-zinc-600">|</span>
            <span className="text-zinc-600 dark:text-zinc-400">
              JAN - SEP:{' '}
              <strong className="font-mono text-zinc-900 dark:text-zinc-100">
                {kpiSummary.janSepCount}
              </strong>
            </span>
            <span className="text-zinc-600 dark:text-zinc-400">
              OKT - DES:{' '}
              <strong className="font-mono text-zinc-900 dark:text-zinc-100">
                {kpiSummary.oktDesCount}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-zinc-600 dark:text-zinc-400">
              Rata-Rata ({periodeLabelMap[periodeFilter]}):
            </span>
            <span className="px-2 py-0.5 rounded-md font-mono font-extrabold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
              {formatPercent(kpiSummary.avgCapaian)}
            </span>
            <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
              ({kpiSummary.filledCount}/{kpiSummary.filteredTotal} terisi)
            </span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                Total Uraian Tugas
              </span>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300">
                {effectiveTahapan}
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                {kpiSummary.total}
              </span>
              <span className="text-xs text-zinc-600 dark:text-zinc-400">
                indikator · {selectedYear}
              </span>
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                Individu &amp; Tim Kerja
              </span>
              <Users
                className="w-4 h-4 text-sky-600 dark:text-sky-400"
                aria-hidden="true"
              />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                {kpiSummary.individuCount}
              </span>
              <span className="text-xs text-zinc-600 dark:text-zinc-400">
                individu ·{' '}
                <strong className="font-mono text-zinc-800 dark:text-zinc-200">
                  {kpiSummary.timCount}
                </strong>{' '}
                tim
              </span>
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                Urutan Dokumen
              </span>
              <ListOrdered
                className="w-4 h-4 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
            </div>
            <div className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400 leading-snug">
              Seret baris untuk mengatur urutan tampil di PK &amp; LKj
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                Rata-Rata Capaian ({periodeLabelMap[periodeFilter]})
              </span>
              <CheckCircle2
                className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                {formatPercent(kpiSummary.avgCapaian)}
              </span>
              <span className="text-xs text-zinc-600 dark:text-zinc-400">
                {kpiSummary.filledCount}/{kpiSummary.filteredTotal} terisi
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Filter & Action Toolbar */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left: Tahapan / Periode Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            {!isP3kpwPage ? (
              <>
                {onChangeTahapan && (
                  <div
                    role="group"
                    aria-label="Tahapan Uraian Tugas"
                    className="inline-flex items-center p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 gap-0.5"
                  >
                    {(['Penetapan', 'Perubahan'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => onChangeTahapan(t)}
                        className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors ${
                          effectiveTahapan === t
                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                            : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                )}

                <div
                  role="group"
                  aria-label="Filter Jenis Uraian Tugas"
                  className="inline-flex flex-wrap items-center p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 gap-0.5"
                >
                  {(
                    [
                      { id: 'all', label: 'Semua' },
                      { id: 'individu', label: 'Individu' },
                      { id: 'tim', label: 'Tim Kerja' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRegulerFilter(opt.id)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors ${
                        regulerFilter === opt.id
                          ? 'bg-amber-700 text-white'
                          : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div
                role="group"
                aria-label="Filter Jenis Periode P3KPW"
                className="inline-flex flex-wrap items-center p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 gap-0.5"
              >
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'jan_sep', label: 'JAN - SEP (TW I-III)' },
                    { id: 'okt_des', label: 'OKT - DES (TW IV)' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setP3kpwFilter(opt.id)}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors ${
                      p3kpwFilter === opt.id
                        ? 'bg-purple-700 text-white'
                        : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Compact Action Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            {hasAnyLockedTw && (
              <button
                type="button"
                onClick={onOpenPeriodeSettings}
                title="Pengaturan Periode & Kunci Input Triwulan"
                className="h-8 inline-flex items-center gap-1 px-2.5 rounded-lg text-xs font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/20 transition-colors"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {twAktif
                    .map((ok, idx) => (ok ? `TW ${idx + 1}` : null))
                    .filter(Boolean)
                    .join(', ') || 'Terkunci'}
                </span>
              </button>
            )}

            {!isP3kpwPage &&
              effectiveTahapan === 'Perubahan' &&
              onCopyPenetapanToPerubahan && (
                <button
                  type="button"
                  onClick={() => onCopyPenetapanToPerubahan(selectedYear)}
                  disabled={!isEditable}
                  title={`Salin Uraian Tugas Penetapan ${selectedYear} ke Perubahan`}
                  className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 dark:text-amber-200 border border-amber-500/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Salin Penetapan</span>
                </button>
              )}

            <button
              type="button"
              onClick={() =>
                onCopyFromPrevYear(selectedYear, {
                  pageMode: isP3kpwPage ? 'p3kpw' : 'reguler',
                  tahapan: effectiveTahapan,
                  p3kpwPeriode:
                    isP3kpwPage && p3kpwFilter !== 'all'
                      ? p3kpwFilter
                      : undefined,
                })
              }
              disabled={!isEditable}
              title={`Salin daftar dari Tahun ${selectedYear - 1}`}
              className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-bold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Copy
                className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <span>Salin {selectedYear - 1}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                downloadXlsxFile(
                  isP3kpwPage
                    ? `Uraian_Tugas_P3KPW_${selectedYear}.xlsx`
                    : `Uraian_Tugas_${effectiveTahapan}_${selectedYear}.xlsx`,
                  buildUraianTugasExportSheets({
                    records: filteredRows.map((r) => r.record),
                    pegawaiList,
                    pageMode: isP3kpwPage ? 'p3kpw' : 'reguler',
                    p3kpwPeriode: isP3kpwPage ? p3kpwFilter : undefined,
                  })
                )
              }
              disabled={filteredRows.length === 0}
              title="Ekspor ke Excel (.xlsx) sesuai format impor"
              className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-bold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download
                className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span>Ekspor Excel</span>
            </button>

            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              disabled={!isEditable}
              title="Impor Excel (.xlsx) atau tempel data langsung"
              className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-bold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FileSpreadsheet
                className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span>Impor</span>
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              disabled={!isEditable}
              title={
                isP3kpwPage
                  ? 'Tambah Uraian Tugas P3KPW'
                  : 'Tambah Uraian Tugas Baru'
              }
              className={`h-8 inline-flex items-center gap-1 px-3 rounded-lg text-xs font-bold text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                isP3kpwPage
                  ? 'bg-purple-700 hover:bg-purple-800'
                  : 'bg-amber-700 hover:bg-amber-800'
              }`}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tambah</span>
            </button>
          </div>
        </div>

        {importToast && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              {importToast}
            </span>
            <button
              type="button"
              onClick={() => setImportToast('')}
              aria-label="Tutup notifikasi impor"
              className="p-0.5 rounded hover:bg-emerald-500/20"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Structured Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <div className="relative">
            <Search
              className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari uraian tugas, indikator, pegawai..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
          </div>

          <select
            aria-label="Filter Bidang atau Sub Bagian"
            value={bidangFilter}
            onChange={(e) => setBidangFilter(e.target.value)}
            className="w-full px-3 py-1.5 text-xs font-medium rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
          >
            <option value="all">Semua Bidang / Sub Bagian</option>
            {bidangList.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nama}
              </option>
            ))}
          </select>

          <SearchablePegawaiSelect
            pegawaiList={isP3kpwPage ? modalPegawaiOptions : sortedPegawai}
            value={pengampuFilter}
            onChange={setPengampuFilter}
            valueKey="nip"
            extraOptions={[
              { value: 'all', label: 'Semua Pegawai / Pengampu' },
            ]}
            placeholder="Semua Pegawai / Pengampu"
            searchPlaceholder="Cari nama, NIP, atau status..."
            ariaLabel="Filter Pegawai Pengampu"
          />

          <div className="flex items-center gap-2">
            <SlidersHorizontal
              className="w-4 h-4 text-zinc-500 shrink-0 hidden sm:block"
              aria-hidden="true"
            />
            <select
              aria-label="Filter Periode Capaian"
              value={periodeFilter}
              onChange={(e) =>
                setPeriodeFilter(e.target.value as PeriodeFilterKey)
              }
              className="w-full px-3 py-1.5 text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
            >
              <option value="tahunan">
                Capaian: {isP3kpwPage ? 'Sesuai Periode' : 'Tahunan'}
              </option>
              <option value="tw1">Capaian: s.d. TW I</option>
              <option value="tw2">Capaian: s.d. TW II</option>
              <option value="tw3">Capaian: s.d. TW III</option>
              <option value="tw4">Capaian: s.d. TW IV</option>
            </select>
          </div>
        </div>
      </div>

      {/* UNIFIED SORTABLE + DRAG-DROP TABLE */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
        {isEditable && !canDragDrop && standardSort.sortedRows.length > 1 && (
          <div className="px-3.5 py-1.5 bg-amber-500/10 border-b border-amber-500/20 text-[11px] font-medium text-amber-900 dark:text-amber-300 flex items-center justify-between gap-2">
            <span>
              Mode urut geser (drag &amp; drop) aktif saat tabel tidak disortir oleh kolom lain.
            </span>
          </div>
        )}
        <div className="overflow-auto max-h-[calc(100vh-280px)]">
          <table
            className={`w-full text-left border-collapse ${
              isP3kpwPage ? 'min-w-[880px]' : 'min-w-[980px]'
            }`}
          >
            <thead className="sticky top-0 z-10 bg-stone-100/95 dark:bg-zinc-950/95 backdrop-blur-xs border-b border-zinc-200 dark:border-zinc-800">
              <tr className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                <th
                  className={`${
                    isP3kpwPage ? 'py-2.5 px-1.5' : 'py-3 px-2'
                  } w-[38px] text-center`}
                  title="Seret baris untuk mengurutkan"
                >
                  <span className="sr-only">Geser Urutan</span>
                </th>
                <SortableTh
                  label="Uraian Tugas & Indikator"
                  sortKey="uraian"
                  activeKey={standardSort.sortKey}
                  sortDir={standardSort.sortDir}
                  onSort={standardSort.toggleSort}
                  className={isP3kpwPage ? 'py-2.5 px-3 w-[28%]' : 'py-3 px-4 w-[28%]'}
                />
                <SortableTh
                  label="Pengampu"
                  sortKey="pengampu"
                  activeKey={standardSort.sortKey}
                  sortDir={standardSort.sortDir}
                  onSort={standardSort.toggleSort}
                  className={isP3kpwPage ? 'py-2.5 px-3 w-[17%]' : 'py-3 px-4 w-[17%]'}
                />
                <SortableTh
                  label="Target & Input Realisasi"
                  sortKey="target"
                  activeKey={standardSort.sortKey}
                  sortDir={standardSort.sortDir}
                  onSort={standardSort.toggleSort}
                  className={isP3kpwPage ? 'py-2.5 px-3 w-[32%]' : 'py-3 px-4 w-[32%]'}
                />
                <SortableTh
                  label={`Capaian (${periodeLabelMap[periodeFilter]})`}
                  sortKey="realisasi"
                  activeKey={standardSort.sortKey}
                  sortDir={standardSort.sortDir}
                  onSort={standardSort.toggleSort}
                  className={isP3kpwPage ? 'py-2.5 px-3 w-[14%]' : 'py-3 px-4 w-[14%]'}
                />
                <th
                  className={`${
                    isP3kpwPage ? 'py-2.5 px-3' : 'py-3 px-4'
                  } w-[7%] text-right`}
                >
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800 text-xs">
              {standardSort.sortedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center">
                    <div className="flex flex-col items-center gap-2.5 max-w-md mx-auto">
                      <div className="w-11 h-11 rounded-2xl bg-stone-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-500">
                        {isP3kpwPage ? (
                          <CalendarRange
                            className="w-5 h-5 text-purple-600"
                            aria-hidden="true"
                          />
                        ) : (
                          <ClipboardList
                            className="w-5 h-5"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <div className="font-bold text-sm text-zinc-900 dark:text-zinc-100">
                        {isP3kpwPage
                          ? `Belum ada Uraian Tugas P3KPW untuk Tahun ${selectedYear}`
                          : `Belum ada Uraian Tugas (${effectiveTahapan}) untuk Tahun ${selectedYear}`}
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400">
                        {isP3kpwPage
                          ? 'Tambahkan uraian tugas P3KPW dengan pilihan jenis JAN - SEP (TW I-III) atau OKT - DES (TW IV).'
                          : 'Tambahkan uraian tugas individu atau tim kerja di luar Pohon Kinerja tanpa pagu anggaran.'}
                      </p>
                      {isEditable && (
                        <button
                          type="button"
                          onClick={openCreateModal}
                          className={`mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-colors ${
                            isP3kpwPage
                              ? 'bg-purple-700 hover:bg-purple-800'
                              : 'bg-amber-700 hover:bg-amber-800'
                          }`}
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                          <span>Tambah</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                standardSort.sortedRows.map(({ record, metrics, bidangNama }) => {
                  const p3Periode = getP3kpwPeriodeType(record);
                  const activeSlots = isP3kpwPage
                    ? getP3kpwActiveQuarterIndices(p3Periode).map(
                        (idx) => metrics.quarterSlots[idx]
                      )
                    : metrics.quarterSlots;
                  const activeCap = getActiveCapaian(
                    metrics.capSdTw,
                    metrics.capTahunan
                  );
                  const activeReal = getActiveRealisasi(
                    metrics.realSdTw,
                    metrics.realTahunan
                  );
                  const activeTarget = getActiveTarget(
                    metrics.targetSdTw,
                    metrics.targetPeriodeTotal
                  );
                  const isDragged = draggedId === record.id;
                  const isDragOver =
                    dragOverId === record.id && draggedId !== record.id;

                  return (
                    <tr
                      key={record.id}
                      onDragOver={(e) => {
                        if (!canDragDrop || !draggedId) return;
                        e.preventDefault();
                        if (dragOverId !== record.id) {
                          setDragOverId(record.id);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverId === record.id) {
                          setDragOverId(null);
                        }
                      }}
                      onDrop={(e) => {
                        if (!canDragDrop) return;
                        e.preventDefault();
                        handleDropRow(record.id);
                      }}
                      className={`hover:bg-stone-50/80 dark:hover:bg-zinc-800/40 transition-colors align-top ${
                        isDragged ? 'opacity-45' : ''
                      } ${
                        isDragOver
                          ? 'ring-2 ring-inset ring-amber-500 bg-amber-500/5'
                          : ''
                      }`}
                    >
                      {/* Drag Handle (tanpa kolom angka urutan) */}
                      <td
                        className={`${
                          isP3kpwPage ? 'py-2.5 px-1.5' : 'py-3.5 px-2'
                        } text-center`}
                      >
                        <button
                          type="button"
                          draggable={canDragDrop}
                          disabled={!canDragDrop}
                          onDragStart={(e) => {
                            if (!canDragDrop) return;
                            setDraggedId(record.id);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', record.id);
                          }}
                          onDragEnd={() => {
                            setDraggedId(null);
                            setDragOverId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.altKey && e.key === 'ArrowUp') {
                              e.preventDefault();
                              handleMoveRowByOffset(record.id, -1);
                            } else if (e.altKey && e.key === 'ArrowDown') {
                              e.preventDefault();
                              handleMoveRowByOffset(record.id, 1);
                            }
                          }}
                          title={
                            canDragDrop
                              ? 'Seret untuk mengurutkan (atau Alt+Panah Atas/Bawah)'
                              : 'Reset sortir kolom untuk menggeser urutan'
                          }
                          aria-label={`Geser urutan untuk ${record.uraianTugas}`}
                          className={`p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30 ${
                            canDragDrop ? 'cursor-grab active:cursor-grabbing' : ''
                          }`}
                        >
                          <GripVertical
                            className="w-4 h-4"
                            aria-hidden="true"
                          />
                        </button>
                      </td>

                      {/* Uraian Tugas & Indikator */}
                      <td
                        className={`${
                          isP3kpwPage ? 'py-2.5 px-3 space-y-1' : 'py-3.5 px-4 space-y-1.5'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-1">
                          {record.jenis === 'tim' ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-purple-500/15 text-purple-800 dark:text-purple-300 border border-purple-500/25">
                              <Users className="w-3 h-3" aria-hidden="true" />
                              Tim Kerja
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-500/25">
                              <User className="w-3 h-3" aria-hidden="true" />
                              Individu
                            </span>
                          )}

                          {isP3kpwPage && (
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
                                p3Periode === 'okt_des'
                                  ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25'
                                  : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/25'
                              }`}
                            >
                              {getP3kpwPeriodeLabel(p3Periode)}
                            </span>
                          )}

                          {isP3kpwPage && (
                            <span className="px-1.5 py-0.5 rounded-md text-[10px] bg-stone-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 font-medium">
                              {TIPE_INDIKATOR_LABELS[record.tipeIndikator]}
                            </span>
                          )}
                        </div>

                        <div className="font-bold text-zinc-900 dark:text-zinc-100 leading-snug">
                          {record.uraianTugas}
                        </div>

                        <div className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-snug">
                          <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                            Indikator:
                          </span>{' '}
                          {record.indikator}{' '}
                          <span className="font-semibold">({record.satuan})</span>
                        </div>

                        {!isP3kpwPage && (
                          <div className="flex flex-wrap items-center gap-2 text-[10px] text-zinc-600 dark:text-zinc-400">
                            <span className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 font-medium">
                              {TIPE_INDIKATOR_LABELS[record.tipeIndikator]}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 font-medium">
                              Satuan: {record.satuan}
                            </span>
                          </div>
                        )}
                        {formatAuditStamp(record.updatedAt, record.updatedBy) && (
                          <div className="inline-flex items-center gap-1 text-[10px] text-zinc-500 dark:text-zinc-400 pt-0.5">
                            <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>{formatAuditStamp(record.updatedAt, record.updatedBy)}</span>
                          </div>
                        )}
                      </td>

                      {/* Pegawai Pengampu */}
                      <td
                        className={`${
                          isP3kpwPage ? 'py-2.5 px-3' : 'py-3.5 px-4'
                        } space-y-1`}
                      >
                        {isP3kpwPage ? (
                          metrics.memberMetrics.map((m) => (
                            <div key={m.nip} className="min-w-0 space-y-0.5">
                              <div className="font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">
                                {m.nama}
                              </div>
                              <div className="text-[10px] font-mono text-zinc-500 truncate">
                                {m.nip}
                              </div>
                              <div className="text-[10px] text-zinc-600 dark:text-zinc-400 truncate">
                                {bidangNama}
                              </div>
                            </div>
                          ))
                        ) : (
                          <>
                            <div className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                              {bidangNama}
                            </div>

                            <div className="space-y-1">
                              {metrics.memberMetrics.map((m) => (
                                <div
                                  key={m.nip}
                                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800"
                                >
                                  <div className="min-w-0">
                                    <div className="font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                                      {m.nama}
                                    </div>
                                    <div className="text-[10px] font-mono text-zinc-500 truncate">
                                      {m.nip}
                                    </div>
                                  </div>
                                  {m.statusKepegawaian === 'P3KPW' && (
                                    <span className="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-500/15 text-purple-800 dark:text-purple-300">
                                      P3KPW
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </td>

                      {/* Target & Input Realisasi Langsung (Reguler & P3KPW) */}
                      <td className="py-2.5 px-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-600 dark:text-zinc-400">
                          <span>
                            {isP3kpwPage ? 'Target Total:' : 'Target Tahunan:'}{' '}
                            <strong className="font-mono text-zinc-900 dark:text-zinc-100">
                              {formatNum(metrics.targetPeriodeTotal)} {record.satuan}
                            </strong>
                          </span>
                          {savedFlashId === record.id && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                              <Check className="w-3 h-3" aria-hidden="true" />
                              Tersimpan
                            </span>
                          )}
                        </div>

                        <div
                          className={`grid gap-1.5 ${
                            activeSlots.length === 1
                              ? 'grid-cols-1 max-w-[150px]'
                              : activeSlots.length <= 3
                              ? 'grid-cols-3'
                              : 'grid-cols-2 xl:grid-cols-4'
                          }`}
                        >
                          {activeSlots.map((slot) => {
                            const unlocked = isEditable && isSlotUnlocked(slot);
                            const inputVal = getRealDraftString(
                              record,
                              slot.slotIndex
                            );
                            return (
                              <div
                                key={slot.label}
                                className="rounded-lg bg-stone-50 dark:bg-zinc-950 border border-zinc-200/90 dark:border-zinc-800 p-1.5 space-y-1"
                              >
                                <div className="flex items-center justify-between gap-1 text-[10px]">
                                  <span className="font-bold text-zinc-700 dark:text-zinc-300">
                                    {slot.compactLabel}
                                  </span>
                                  <span className="font-mono text-zinc-500 dark:text-zinc-400">
                                    T:{formatNum(record.targetTw[slot.slotIndex])}
                                  </span>
                                </div>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  disabled={!unlocked}
                                  value={inputVal}
                                  placeholder="Real"
                                  aria-label={`Realisasi ${slot.compactLabel} untuk ${record.uraianTugas}`}
                                  title={
                                    unlocked
                                      ? `Isi realisasi ${slot.label} (tekan Enter atau keluar kolom untuk menyimpan)`
                                      : 'Triwulan dikunci di Pengaturan Periode'
                                  }
                                  onChange={(e) =>
                                    setRealDraftValue(
                                      record,
                                      slot.slotIndex,
                                      e.target.value
                                    )
                                  }
                                  onBlur={(e) =>
                                    commitInlineRealisasi(
                                      record,
                                      slot.slotIndex,
                                      e.target.value
                                    )
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      (e.target as HTMLInputElement).blur();
                                    } else if (e.key === 'Escape') {
                                      clearRealDraftRow(record.id);
                                      (e.target as HTMLInputElement).blur();
                                    }
                                  }}
                                  className={`w-full px-1.5 py-1 text-center font-mono font-bold text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 disabled:opacity-50 focus:outline-none focus:ring-2 ${
                                    isP3kpwPage
                                      ? 'focus:ring-purple-600'
                                      : 'focus:ring-amber-600'
                                  }`}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </td>

                      {/* Realisasi & Capaian */}
                      <td
                        className={`${
                          isP3kpwPage ? 'py-2.5 px-3' : 'py-3.5 px-4'
                        } space-y-2`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold tabular-nums text-zinc-800 dark:text-zinc-200">
                            {formatNum(activeReal)} / {formatNum(activeTarget)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-extrabold tabular-nums border ${getCapaianTone(
                              activeCap
                            )}`}
                          >
                            {formatPercent(activeCap)}
                          </span>
                        </div>

                        <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${getCapaianBarColor(
                              activeCap
                            )}`}
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(0, activeCap ?? 0)
                              )}%`,
                            }}
                          />
                        </div>
                      </td>

                      {/* Aksi */}
                      <td
                        className={`${
                          isP3kpwPage ? 'py-2.5 px-3' : 'py-3.5 px-4'
                        } text-right`}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(record)}
                            disabled={!isEditable}
                            title="Edit Uraian Tugas / Target"
                            aria-label="Edit uraian tugas"
                            className="p-1.5 rounded-lg text-zinc-700 dark:text-zinc-300 hover:bg-amber-500/15 hover:text-amber-700 dark:hover:text-amber-300 transition-colors disabled:opacity-40"
                          >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(record.id)}
                            disabled={!isEditable}
                            title="Hapus Uraian Tugas"
                            aria-label="Hapus uraian tugas"
                            className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-400 hover:bg-rose-500/15 hover:text-rose-700 dark:hover:text-rose-300 transition-colors disabled:opacity-40"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit & Input Realisasi Modal (Esc / X only) */}
      {isModalOpen && (
        <ModalPortal
          onClose={() => setIsModalOpen(false)}
          maxWidthClass="max-w-3xl"
          ariaLabelledBy="uraian-tugas-modal-title"
        >
          <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
            <div>
              <h2
                id="uraian-tugas-modal-title"
                className="text-base font-extrabold text-zinc-900 dark:text-zinc-100"
              >
                {editingId
                  ? isP3kpwPage
                    ? 'Edit Uraian Tugas P3KPW & Realisasi'
                    : 'Edit Uraian Tugas & Realisasi'
                  : isP3kpwPage
                  ? 'Tambah Uraian Tugas P3KPW'
                  : 'Tambah Uraian Tugas'}
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                {draftPreviewMetrics.periodeLabel} ·{' '}
                {isP3kpwPage ? 'PK Penetapan (Tanpa Perubahan)' : effectiveTahapan}{' '}
                · Non-Pohon Kinerja
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              aria-label="Tutup modal"
              className="p-2 rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <form
            onSubmit={handleSubmitForm}
            className="flex-1 overflow-y-auto px-5 py-4 space-y-5"
          >
            {formError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {formError}
              </div>
            )}

            {/* P3KPW Period Selector (same year: JAN - SEP or OKT - DES) */}
            {isP3kpwPage && (
              <div className="p-3.5 rounded-2xl bg-purple-500/5 border border-purple-500/25 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold text-purple-900 dark:text-purple-200">
                    Jenis Periode P3KPW ({selectedYear})
                  </div>
                  <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    PK P3KPW selalu berstatus Penetapan (tidak ada PK Perubahan).
                  </div>
                </div>
                <div className="inline-flex items-center p-1 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 gap-1">
                  <button
                    type="button"
                    onClick={() => handleChangeFormP3kpwPeriode('jan_sep')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      formP3kpwPeriode === 'jan_sep'
                        ? 'bg-purple-700 text-white'
                        : 'text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    JAN - SEP (TW I-III)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeFormP3kpwPeriode('okt_des')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      formP3kpwPeriode === 'okt_des'
                        ? 'bg-purple-700 text-white'
                        : 'text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    OKT - DES (TW IV)
                  </button>
                </div>
              </div>
            )}

            {/* 1. Jenis Tugas, Pengampu (1 Pegawai), & Urutan Dokumen */}
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setFormJenis('individu')}
                  className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold transition-colors ${
                    formJenis === 'individu'
                      ? 'bg-sky-500/15 border-sky-500 text-sky-900 dark:text-sky-200'
                      : 'bg-stone-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <User className="w-4 h-4" aria-hidden="true" />
                  <span>Uraian Tugas Individu</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormJenis('tim')}
                  className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold transition-colors ${
                    formJenis === 'tim'
                      ? 'bg-purple-500/15 border-purple-500 text-purple-900 dark:text-purple-200'
                      : 'bg-stone-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Users className="w-4 h-4" aria-hidden="true" />
                  <span>Uraian Tugas Tim Kerja</span>
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Pegawai Pengampu
                </label>
                <SearchablePegawaiSelect
                  pegawaiList={modalPegawaiOptions}
                  value={formPengampuNip}
                  onChange={(nip) => setFormPengampuNip(nip)}
                  valueKey="nip"
                  placeholder="Pilih pegawai pengampu..."
                  searchPlaceholder="Cari nama, NIP, jabatan..."
                  ariaLabel="Pilih Pegawai Pengampu Uraian Tugas"
                />
              </div>
            </div>

            {/* 2. Uraian Tugas, Indikator & Target */}
            <div className="space-y-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <div>
                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Uraian Tugas
                </label>
                <textarea
                  rows={2}
                  value={formUraianTugas}
                  onChange={(e) => setFormUraianTugas(e.target.value)}
                  placeholder="Tuliskan uraian pekerjaan di luar Pohon Kinerja..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Indikator Kinerja
                  </label>
                  <input
                    type="text"
                    value={formIndikator}
                    onChange={(e) => setFormIndikator(e.target.value)}
                    placeholder="Contoh: Jumlah laporan kegiatan pelayanan akomodasi"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Satuan
                  </label>
                  <input
                    type="text"
                    list="uraian-tugas-satuan-list"
                    value={formSatuan}
                    onChange={(e) => setFormSatuan(e.target.value)}
                    placeholder="Laporan / Aplikasi / Dokumen"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
                  />
                  <datalist id="uraian-tugas-satuan-list">
                    {satuanList.map((s) => (
                      <option key={s.id} value={s.nama} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Tipe Indikator
                  </label>
                  <select
                    value={formTipeIndikator}
                    onChange={(e) =>
                      handleTipeIndikatorChange(
                        e.target.value as RenaksiTipeIndikator
                      )
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
                  >
                    <option value="akumulatif">Akumulatif</option>
                    <option value="data_terakhir">Data Terakhir</option>
                    <option value="angka_terbanyak">Angka Terbanyak</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    {isP3kpwPage
                      ? `Target (${getP3kpwPeriodeLabel(formP3kpwPeriode)})`
                      : 'Target Tahunan'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={formTargetTahunan}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormTargetTahunan(val);
                      if (isP3kpwPage && formP3kpwPeriode === 'okt_des') {
                        setFormTargetTw(['0', '0', '0', val]);
                      }
                    }}
                    className="w-full px-3 py-2 text-xs font-mono font-bold tabular-nums rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleAutoDistributeTarget}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 transition-colors"
                >
                  <Sparkles
                    className="w-3.5 h-3.5 text-amber-600"
                    aria-hidden="true"
                  />
                  <span>
                    {isP3kpwPage
                      ? formP3kpwPeriode === 'okt_des'
                        ? 'Terapkan ke TW IV'
                        : 'Bagi ke TW I-III'
                      : 'Bagi ke 4 TW'}
                  </span>
                </button>
              </div>

              <div
                className={`grid gap-2.5 ${
                  visibleModalQuarterIndices.length === 1
                    ? 'grid-cols-1 max-w-xs'
                    : visibleModalQuarterIndices.length === 3
                    ? 'grid-cols-1 sm:grid-cols-3'
                    : 'grid-cols-2 sm:grid-cols-4'
                }`}
              >
                {visibleModalQuarterIndices.map((idx) => {
                  const slot = modalQuarterSlots[idx];
                  return (
                    <div key={slot.label}>
                      <label className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                        Target {slot.label}
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={formTargetTw[idx]}
                        onChange={(e) =>
                          handleQuarterTargetChange(idx, e.target.value)
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono font-bold tabular-nums rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
                      />
                      <div className="mt-1 text-[10px] font-mono tabular-nums text-zinc-500">
                        s.d. {slot.compactLabel}:{' '}
                        {formatNum(draftPreviewMetrics.targetSdTw[idx])}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. Realisasi Triwulanan */}
            <div className="space-y-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
                  Realisasi Triwulanan ({draftPreviewMetrics.periodeLabel})
                </span>
              </div>

              <div
                className={`grid gap-2.5 ${
                  visibleModalQuarterIndices.length === 1
                    ? 'grid-cols-1 max-w-xs'
                    : visibleModalQuarterIndices.length === 3
                    ? 'grid-cols-1 sm:grid-cols-3'
                    : 'grid-cols-2 sm:grid-cols-4'
                }`}
              >
                {visibleModalQuarterIndices.map((idx) => {
                  const slot = modalQuarterSlots[idx];
                  const locked = !isSlotUnlocked(slot);
                  return (
                    <div key={slot.label}>
                      <label className="flex items-center justify-between text-[11px] font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                        <span>Real. {slot.label}</span>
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
                        value={formRealBersama[idx]}
                        onChange={(e) => {
                          const next: [string, string, string, string] = [
                            ...formRealBersama,
                          ];
                          next[idx] = e.target.value;
                          setFormRealBersama(next);
                        }}
                        placeholder={locked ? 'Terkunci' : '-'}
                        className="w-full px-2.5 py-1.5 text-xs font-mono font-bold tabular-nums rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-amber-600"
                      />
                      <div className="mt-1 text-[10px] font-mono tabular-nums text-zinc-500">
                        Cap s.d.:{' '}
                        {formatPercent(draftPreviewMetrics.capSdTw[idx])}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-stone-100/80 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs">
                <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                  Pratinjau Capaian ({draftPreviewMetrics.periodeLabel})
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full font-mono font-extrabold tabular-nums border ${getCapaianTone(
                    draftPreviewMetrics.capTahunan
                  )}`}
                >
                  {formatNum(draftPreviewMetrics.realTahunan)} /{' '}
                  {formatNum(draftPreviewMetrics.targetPeriodeTotal)} (
                  {formatPercent(draftPreviewMetrics.capTahunan)})
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  value={formCatatan}
                  onChange={(e) => setFormCatatan(e.target.value)}
                  placeholder="Keterangan tambahan atau bukti dukung..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white transition-colors ${
                  isP3kpwPage
                    ? 'bg-purple-700 hover:bg-purple-800'
                    : 'bg-amber-700 hover:bg-amber-800'
                }`}
              >
                {editingId ? 'Simpan Perubahan' : 'Simpan Uraian Tugas'}
              </button>
            </div>
          </form>
        </ModalPortal>
      )}

      {/* Delete Confirmation Modal (Esc / X only) */}
      {deleteConfirmId && (
        <ModalPortal
          onClose={() => setDeleteConfirmId(null)}
          maxWidthClass="max-w-md"
          ariaLabelledBy="hapus-uraian-tugas-title"
        >
          <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
            <h2
              id="hapus-uraian-tugas-title"
              className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100"
            >
              Hapus Uraian Tugas
            </h2>
            <button
              type="button"
              onClick={() => setDeleteConfirmId(null)}
              aria-label="Tutup modal konfirmasi"
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="p-5 space-y-4">
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Data uraian tugas beserta target dan realisasi triwulanannya akan
              dihapus permanen. Lanjutkan?
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteItem(deleteConfirmId);
                  setDeleteConfirmId(null);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Import Excel (.xlsx) / Tempel Modal */}
      {isImportModalOpen && (
        <ImportUraianTugasModal
          selectedYear={selectedYear}
          defaultMode={isP3kpwPage ? 'p3kpw' : 'reguler'}
          pageMode={isP3kpwPage ? 'p3kpw' : 'reguler'}
          tahapan={effectiveTahapan}
          defaultP3kpwPeriode={
            p3kpwFilter === 'okt_des' ? 'okt_des' : 'jan_sep'
          }
          pegawaiList={pegawaiList}
          bidangList={bidangList}
          onClose={() => setIsImportModalOpen(false)}
          onConfirmImport={(records, meta) => {
            onImportItems(records, meta);
            setImportToast(
              `Berhasil mengimpor ${records.length} ${
                isP3kpwPage
                  ? `Uraian Tugas P3KPW (${getP3kpwPeriodeLabel(
                      meta.p3kpwPeriode || 'jan_sep'
                    )})`
                  : `Uraian Tugas (${effectiveTahapan})`
              }.`
            );
            window.setTimeout(() => setImportToast(''), 5000);
          }}
        />
      )}
    </div>
  );
};
