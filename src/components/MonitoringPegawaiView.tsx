/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  BookOpen,
  RotateCcw,
  Search,
  UserRound,
  X,
  TrendingUp,
  ClipboardList,
  MessageSquare,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import {
  MasterBidang,
  MasterPegawai,
  MasterWaliKota,
} from '../types/master';
import {
  AngkasDatabaseState,
  LkjDatabaseState,
  LkjNarrativeRecord,
  LkjPeriodeType,
  MonitoringQuarter,
  PegawaiMonitoringState,
  PegawaiMonitoringStatus,
  PeriodeSettingsState,
  RealisasiDatabaseState,
  RenaksiDatabaseState,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
  RenstraTujuan,
  UraianTugasDatabaseState,
  UraianTugasRecord,
} from '../types/renstra';
import {
  computeAllRealisasiRows,
  ComputedRealisasiRow,
} from '../utils/realisasiData';
import {
  getPegawaiMonitoringRecord,
  getPegawaiMonitoringStatus,
  lkjPeriodeToMonitoringQuarter,
  MONITORING_STATUS_META,
} from '../utils/pegawaiMonitoringData';
import { nipListIncludes, normalizeNipKey } from '../utils/authSession';
import { isP3kpwRecord } from '../utils/uraianTugasData';
import { ModalPortal } from './ModalPortal';
import { DokumenPkPreviewView } from './DokumenPkPreviewView';
import { DokumenLkjPreviewView } from './DokumenLkjPreviewView';

interface MonitoringPegawaiViewProps {
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  waliKota?: MasterWaliKota;
  renjaState: RenjaDatabaseState;
  renaksiState: RenaksiDatabaseState;
  angkasState: AngkasDatabaseState;
  realisasiState: RealisasiDatabaseState;
  uraianTugasState: UraianTugasDatabaseState;
  lkjState: LkjDatabaseState;
  periodeSettings?: PeriodeSettingsState;
  monitoringState: PegawaiMonitoringState;
  selectedYear: number;
  defaultLkjPeriode?: LkjPeriodeType;
  tahapan: RenjaTahapanType;
  onChangeTahapan?: (t: RenjaTahapanType) => void;
  onUpdateStatus: (params: {
    year: number;
    tw: MonitoringQuarter;
    pegawaiNip: string;
    status: PegawaiMonitoringStatus;
    catatan?: string;
  }) => void;
  onSaveLkjNarrative: (record: LkjNarrativeRecord) => void;
}

const QUARTER_LABELS: Record<MonitoringQuarter, string> = {
  1: 'TW I',
  2: 'TW II',
  3: 'TW III',
  4: 'TW IV',
};

const QUARTER_TO_LKJ: Record<MonitoringQuarter, LkjPeriodeType> = {
  1: 'tw1',
  2: 'tw2',
  3: 'tw3',
  4: 'tw4',
};

function formatPercent(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '-';
  return `${val.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}%`;
}

function formatNumber(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '-';
  return val.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function getUraianTugasRealValue(
  rec: UraianTugasRecord,
  pegawaiNip: string,
  twIdx: number
): number | null {
  if (rec.realisasiMode === 'beda_per_anggota' && rec.realisasiPerAnggotaTw) {
    const norm = normalizeNipKey(pegawaiNip);
    const matchedKey = Object.keys(rec.realisasiPerAnggotaTw).find(
      (k) => normalizeNipKey(k) === norm
    );
    if (matchedKey) {
      return rec.realisasiPerAnggotaTw[matchedKey]?.[twIdx] ?? null;
    }
  }
  return rec.realisasiBersamaTw?.[twIdx] ?? null;
}

interface PegawaiMonitoringRow {
  pegawai: MasterPegawai;
  bidangNama: string;
  status: PegawaiMonitoringStatus;
  catatan: string;
  updatedAt?: string;
  updatedBy?: string;
  pohonRows: ComputedRealisasiRow[];
  pohonFilled: number;
  utRows: UraianTugasRecord[];
  utFilled: number;
  avgCapaian: number | null;
}

export const MonitoringPegawaiView: React.FC<MonitoringPegawaiViewProps> = ({
  tujuans,
  programs,
  bidangList,
  pegawaiList,
  waliKota,
  renjaState,
  renaksiState,
  angkasState,
  realisasiState,
  uraianTugasState,
  lkjState,
  periodeSettings,
  monitoringState,
  selectedYear,
  defaultLkjPeriode,
  tahapan,
  onChangeTahapan,
  onUpdateStatus,
  onSaveLkjNarrative,
}) => {
  const [selectedTw, setSelectedTw] = useState<MonitoringQuarter>(() =>
    defaultLkjPeriode ? lkjPeriodeToMonitoringQuarter(defaultLkjPeriode) : 1
  );
  const [twTouched, setTwTouched] = useState<boolean>(false);
  useEffect(() => {
    if (!twTouched && defaultLkjPeriode) {
      setSelectedTw(lkjPeriodeToMonitoringQuarter(defaultLkjPeriode));
    }
  }, [defaultLkjPeriode, twTouched]);

  const [sortKey, setSortKey] = useState<
    'pegawai' | 'bidang' | 'pohon' | 'ut' | 'capaian' | 'status'
  >('pegawai');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [statusFilter, setStatusFilter] = useState<
    'all' | PegawaiMonitoringStatus
  >('all');
  const [bidangFilter, setBidangFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewNoteRow, setViewNoteRow] = useState<{
    nama: string;
    catatan: string;
    updatedBy?: string;
  } | null>(null);

  // Modal state: Realisasi detail per pegawai
  const [detailPegawaiId, setDetailPegawaiId] = useState<string | null>(null);
  // Modal state: Preview Dokumen (PK / LKj)
  const [previewPegawaiId, setPreviewPegawaiId] = useState<string | null>(null);
  const [previewDocTab, setPreviewDocTab] = useState<'pk' | 'lkj'>('lkj');
  // Modal state: Catatan revisi saat kembalikan ke Draf
  const [noteTarget, setNoteTarget] = useState<{
    pegawai: MasterPegawai;
    status: PegawaiMonitoringStatus;
    catatan: string;
  } | null>(null);

  const activePegawaiList = useMemo(
    () =>
      pegawaiList
        .filter((p) => p.status !== 'Pensiun' && p.status !== 'Tidak Aktif')
        .sort((a, b) => a.nama.localeCompare(b.nama, 'id')),
    [pegawaiList]
  );

  const bidangMap = useMemo(() => {
    const map = new Map<string, string>();
    bidangList.forEach((b) => map.set(b.id, b.nama));
    return map;
  }, [bidangList]);

  const computedRealisasi = useMemo<ComputedRealisasiRow[]>(() => {
    const col = computeAllRealisasiRows({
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
    return [
      ...col.tujuanRows,
      ...col.sasaranRows,
      ...col.programRows,
      ...col.kegiatanRows,
      ...col.subkegiatanRows,
    ];
  }, [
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
  ]);

  const twIdx = selectedTw - 1;

  const monitoringRows = useMemo<PegawaiMonitoringRow[]>(() => {
    return activePegawaiList.map((peg) => {
      const rec = getPegawaiMonitoringRecord(
        monitoringState,
        selectedYear,
        selectedTw,
        peg.nip
      );
      const status = getPegawaiMonitoringStatus(
        monitoringState,
        selectedYear,
        selectedTw,
        peg.nip
      );
      const pohonRows = computedRealisasi.filter((r) =>
        nipListIncludes(r.pengampuNips, peg.nip)
      );
      const pohonFilled = pohonRows.filter(
        (r) => r.realTw[twIdx] !== null && r.realTw[twIdx] !== undefined
      ).length;

      const utRows = uraianTugasState.items.filter((it) => {
        if (!it.isActive || it.year !== selectedYear) return false;
        if (!nipListIncludes(it.pengampuNips, peg.nip)) return false;
        if (isP3kpwRecord(it)) return true;
        const itemTahapan = it.tahapan || 'Penetapan';
        return itemTahapan === tahapan;
      });
      const utFilled = utRows.filter((it) => {
        const val = getUraianTugasRealValue(it, peg.nip, twIdx);
        return val !== null && val !== undefined;
      }).length;

      const capaianVals: number[] = [];
      pohonRows.forEach((r) => {
        const t = r.targetTw[twIdx];
        const v = r.realTw[twIdx];
        if (t > 0 && v !== null && v !== undefined) {
          capaianVals.push((v / t) * 100);
        }
      });
      utRows.forEach((it) => {
        const t = it.targetTw[twIdx] ?? 0;
        const v = getUraianTugasRealValue(it, peg.nip, twIdx);
        if (t > 0 && v !== null && v !== undefined) {
          capaianVals.push((v / t) * 100);
        }
      });

      const avgCapaian =
        capaianVals.length > 0
          ? capaianVals.reduce((acc, n) => acc + n, 0) / capaianVals.length
          : null;

      return {
        pegawai: peg,
        bidangNama: bidangMap.get(peg.bidangId || '') || '-',
        status,
        catatan: rec?.catatan || '',
        updatedAt: rec?.updatedAt,
        updatedBy: rec?.updatedBy,
        pohonRows,
        pohonFilled,
        utRows,
        utFilled,
        avgCapaian,
      };
    });
  }, [
    activePegawaiList,
    monitoringState,
    selectedYear,
    selectedTw,
    computedRealisasi,
    uraianTugasState.items,
    tahapan,
    twIdx,
    bidangMap,
  ]);

  const stats = useMemo(() => {
    let draf = 0;
    let selesaiInput = 0;
    let terverifikasi = 0;
    monitoringRows.forEach((r) => {
      if (r.status === 'terverifikasi') terverifikasi += 1;
      else if (r.status === 'selesai_input') selesaiInput += 1;
      else draf += 1;
    });
    return {
      total: monitoringRows.length,
      draf,
      selesaiInput,
      terverifikasi,
    };
  }, [monitoringRows]);

  const handleSort = (
    key: 'pegawai' | 'bidang' | 'pohon' | 'ut' | 'capaian' | 'status'
  ) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'capaian' || key === 'pohon' || key === 'ut' ? 'desc' : 'asc');
    }
  };

  const renderSortIcon = (
    key: 'pegawai' | 'bidang' | 'pohon' | 'ut' | 'capaian' | 'status'
  ) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3 h-3 opacity-40 shrink-0" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3 h-3 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />
    );
  };

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = monitoringRows.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (bidangFilter !== 'all' && row.pegawai.bidangId !== bidangFilter) {
        return false;
      }
      if (q) {
        const hay = `${row.pegawai.nama} ${row.pegawai.nip} ${row.pegawai.jabatan} ${row.bidangNama}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const statusOrder: Record<PegawaiMonitoringStatus, number> = {
      draf: 0,
      selesai_input: 1,
      terverifikasi: 2,
    };

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sortKey) {
        case 'bidang':
          return a.bidangNama.localeCompare(b.bidangNama, 'id') * dir;
        case 'pohon': {
          const ra = a.pohonRows.length > 0 ? a.pohonFilled / a.pohonRows.length : -1;
          const rb = b.pohonRows.length > 0 ? b.pohonFilled / b.pohonRows.length : -1;
          return (ra - rb) * dir;
        }
        case 'ut': {
          const ra = a.utRows.length > 0 ? a.utFilled / a.utRows.length : -1;
          const rb = b.utRows.length > 0 ? b.utFilled / b.utRows.length : -1;
          return (ra - rb) * dir;
        }
        case 'capaian':
          return ((a.avgCapaian ?? -1) - (b.avgCapaian ?? -1)) * dir;
        case 'status':
          return (statusOrder[a.status] - statusOrder[b.status]) * dir;
        case 'pegawai':
        default:
          return a.pegawai.nama.localeCompare(b.pegawai.nama, 'id') * dir;
      }
    });
  }, [monitoringRows, statusFilter, bidangFilter, searchQuery, sortKey, sortDir]);

  const detailRow = useMemo(
    () =>
      detailPegawaiId
        ? monitoringRows.find((r) => r.pegawai.id === detailPegawaiId) || null
        : null,
    [detailPegawaiId, monitoringRows]
  );

  const previewRow = useMemo(
    () =>
      previewPegawaiId
        ? monitoringRows.find((r) => r.pegawai.id === previewPegawaiId) || null
        : null,
    [previewPegawaiId, monitoringRows]
  );

  const handleQuickStatusChange = (
    pegawai: MasterPegawai,
    nextStatus: PegawaiMonitoringStatus,
    catatan?: string
  ) => {
    onUpdateStatus({
      year: selectedYear,
      tw: selectedTw,
      pegawaiNip: pegawai.nip,
      status: nextStatus,
      catatan: catatan !== undefined ? catatan : undefined,
    });
  };

  return (
    <div className="space-y-4">
      {/* Header & Summary Cards */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-zinc-900 dark:text-zinc-100">
              Monitoring & Verifikasi Pegawai ({QUARTER_LABELS[selectedTw]} {selectedYear})
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
              Pantau progres pengisian tiap pegawai, cek realisasi serta pratinjau dokumen, lalu ubah status ke <strong>Terverifikasi</strong> atau kembalikan ke <strong>Draf</strong>.
            </p>
          </div>

          <div
            role="group"
            aria-label="Pilih Triwulan Monitoring"
            className="inline-flex items-center p-1 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 gap-0.5"
          >
            {([1, 2, 3, 4] as MonitoringQuarter[]).map((tw) => (
              <button
                key={tw}
                type="button"
                aria-pressed={selectedTw === tw}
                onClick={() => {
                  setTwTouched(true);
                  setSelectedTw(tw);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  selectedTw === tw
                    ? 'bg-amber-800 text-white'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                }`}
              >
                {QUARTER_LABELS[tw]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`text-left rounded-xl p-3 border transition-colors cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                : 'bg-stone-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300'
            }`}
          >
            <div className="text-[11px] font-semibold opacity-80">Total Pegawai</div>
            <div className="text-xl font-extrabold font-mono tabular-nums mt-0.5">
              {stats.total}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('draf')}
            className={`text-left rounded-xl p-3 border transition-colors cursor-pointer ${
              statusFilter === 'draf'
                ? 'bg-zinc-700 text-white border-zinc-700'
                : 'bg-stone-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400'
            }`}
          >
            <div className="text-[11px] font-semibold opacity-80">Draf</div>
            <div className="text-xl font-extrabold font-mono tabular-nums mt-0.5">
              {stats.draf}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('selesai_input')}
            className={`text-left rounded-xl p-3 border transition-colors cursor-pointer ${
              statusFilter === 'selesai_input'
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-amber-500/10 dark:bg-amber-500/10 border-amber-500/30 hover:border-amber-500/50 text-amber-900 dark:text-amber-200'
            }`}
          >
            <div className="text-[11px] font-semibold opacity-90">Selesai Input</div>
            <div className="text-xl font-extrabold font-mono tabular-nums mt-0.5">
              {stats.selesaiInput}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('terverifikasi')}
            className={`text-left rounded-xl p-3 border transition-colors cursor-pointer ${
              statusFilter === 'terverifikasi'
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-emerald-500/10 dark:bg-emerald-500/10 border-emerald-500/30 hover:border-emerald-500/50 text-emerald-900 dark:text-emerald-200'
            }`}
          >
            <div className="text-[11px] font-semibold opacity-90">Terverifikasi</div>
            <div className="text-xl font-extrabold font-mono tabular-nums mt-0.5">
              {stats.terverifikasi}
            </div>
          </button>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <div className="relative flex-1 min-w-[220px]">
            <Search
              className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, NIP, jabatan, atau bidang..."
              className="h-9 w-full pl-9 pr-3 text-xs rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <select
            aria-label="Filter Bidang"
            value={bidangFilter}
            onChange={(e) => setBidangFilter(e.target.value)}
            className="h-9 px-3 text-xs font-semibold rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
          >
            <option value="all">Semua Bidang</option>
            {bidangList.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nama}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Status Verifikasi"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | PegawaiMonitoringStatus)
            }
            className="h-9 px-3 text-xs font-semibold rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
          >
            <option value="all">Semua Status</option>
            <option value="draf">Draf</option>
            <option value="selesai_input">Selesai Input</option>
            <option value="terverifikasi">Terverifikasi</option>
          </select>
        </div>
      </div>

      {/* Table per Pegawai */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
        <div className="overflow-auto max-h-[65vh]">
          <table className="w-full min-w-[820px] text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-stone-100 dark:bg-zinc-950 shadow-[0_1px_0_0_rgba(0,0,0,0.08)]">
              <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] uppercase tracking-wide text-zinc-600 dark:text-zinc-400">
                <th className="py-2.5 px-4 font-bold">
                  <button
                    type="button"
                    onClick={() => handleSort('pegawai')}
                    className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    <span>Pegawai</span>
                    {renderSortIcon('pegawai')}
                  </button>
                </th>
                <th className="py-2.5 px-3 font-bold">
                  <button
                    type="button"
                    onClick={() => handleSort('bidang')}
                    className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    <span>Bidang</span>
                    {renderSortIcon('bidang')}
                  </button>
                </th>
                <th className="py-2.5 px-3 font-bold text-center">
                  <button
                    type="button"
                    onClick={() => handleSort('pohon')}
                    className="inline-flex items-center justify-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    <span>Pohon</span>
                    {renderSortIcon('pohon')}
                  </button>
                </th>
                <th className="py-2.5 px-3 font-bold text-center">
                  <button
                    type="button"
                    onClick={() => handleSort('ut')}
                    className="inline-flex items-center justify-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    <span>Ur. Tugas</span>
                    {renderSortIcon('ut')}
                  </button>
                </th>
                <th className="py-2.5 px-3 font-bold text-center">
                  <button
                    type="button"
                    onClick={() => handleSort('capaian')}
                    className="inline-flex items-center justify-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    <span>Capaian {QUARTER_LABELS[selectedTw]}</span>
                    {renderSortIcon('capaian')}
                  </button>
                </th>
                <th className="py-2.5 px-3 font-bold">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    <span>Status</span>
                    {renderSortIcon('status')}
                  </button>
                </th>
                <th className="py-2.5 px-4 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 px-4 text-center text-zinc-500 dark:text-zinc-400"
                  >
                    Tidak ada pegawai yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  return (
                    <tr
                      key={row.pegawai.id}
                      className="hover:bg-stone-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 align-top">
                        <div className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-amber-800/10 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                            <UserRound className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-zinc-900 dark:text-zinc-100 leading-snug">
                              {row.pegawai.nama}
                            </div>
                            <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                              NIP. {row.pegawai.nip}
                            </div>
                            <div className="text-[11px] text-zinc-600 dark:text-zinc-400 line-clamp-1">
                              {row.pegawai.jabatan}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 align-top text-zinc-700 dark:text-zinc-300">
                        {row.bidangNama}
                      </td>

                      <td className="py-3 px-3 align-top text-center font-mono tabular-nums">
                        {row.pohonRows.length > 0 ? (
                          <span
                            className={`font-bold ${
                              row.pohonFilled === row.pohonRows.length
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-zinc-700 dark:text-zinc-300'
                            }`}
                          >
                            {row.pohonFilled}/{row.pohonRows.length}
                          </span>
                        ) : (
                          <span className="text-zinc-400">-</span>
                        )}
                      </td>

                      <td className="py-3 px-3 align-top text-center font-mono tabular-nums">
                        {row.utRows.length > 0 ? (
                          <span
                            className={`font-bold ${
                              row.utFilled === row.utRows.length
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-zinc-700 dark:text-zinc-300'
                            }`}
                          >
                            {row.utFilled}/{row.utRows.length}
                          </span>
                        ) : (
                          <span className="text-zinc-400">-</span>
                        )}
                      </td>

                      <td className="py-3 px-3 align-top text-center font-mono font-bold tabular-nums text-zinc-800 dark:text-zinc-200">
                        {formatPercent(row.avgCapaian)}
                      </td>

                      <td className="py-3 px-3 align-top">
                        <div className="space-y-1 min-w-[138px]">
                          <div className="flex items-center gap-1.5">
                            <select
                              aria-label={`Ubah status ${row.pegawai.nama}`}
                              value={row.status}
                              onChange={(e) => {
                                const next = e.target.value as PegawaiMonitoringStatus;
                                if (next === 'draf' && row.status !== 'draf') {
                                  setNoteTarget({
                                    pegawai: row.pegawai,
                                    status: 'draf',
                                    catatan: row.catatan || '',
                                  });
                                } else {
                                  handleQuickStatusChange(row.pegawai, next);
                                }
                              }}
                              className="h-8 flex-1 px-2 text-[11px] font-semibold rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 cursor-pointer"
                            >
                              <option value="draf">Draf</option>
                              <option value="selesai_input">Selesai Input</option>
                              <option value="terverifikasi">Terverifikasi</option>
                            </select>
                            {row.catatan && (
                              <button
                                type="button"
                                onClick={() =>
                                  setViewNoteRow({
                                    nama: row.pegawai.nama,
                                    catatan: row.catatan,
                                    updatedBy: row.updatedBy,
                                  })
                                }
                                title="Lihat catatan revisi"
                                aria-label={`Lihat catatan ${row.pegawai.nama}`}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-700 shrink-0 cursor-pointer"
                              >
                                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                          {row.updatedAt && (
                            <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
                              {new Date(row.updatedAt).toLocaleDateString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                              {row.updatedBy ? ` · ${row.updatedBy}` : ''}
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailPegawaiId(row.pegawai.id)}
                            className="h-8 w-8 inline-flex items-center justify-center rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 cursor-pointer"
                            title="Lihat Realisasi"
                            aria-label={`Lihat realisasi ${row.pegawai.nama}`}
                          >
                            <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setPreviewDocTab('lkj');
                              setPreviewPegawaiId(row.pegawai.id);
                            }}
                            className="h-8 w-8 inline-flex items-center justify-center rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 cursor-pointer"
                            title="Pratinjau Dokumen PK & LKj"
                            aria-label={`Pratinjau dokumen ${row.pegawai.nama}`}
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>

                          {row.status !== 'terverifikasi' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickStatusChange(
                                  row.pegawai,
                                  'terverifikasi',
                                  ''
                                )
                              }
                              className="h-8 w-8 inline-flex items-center justify-center rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                              title="Verifikasi"
                              aria-label={`Verifikasi ${row.pegawai.nama}`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}

                          {row.status !== 'draf' && (
                            <button
                              type="button"
                              onClick={() =>
                                setNoteTarget({
                                  pegawai: row.pegawai,
                                  status: 'draf',
                                  catatan: row.catatan || '',
                                })
                              }
                              className="h-8 w-8 inline-flex items-center justify-center rounded-lg bg-white dark:bg-zinc-900 hover:bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30 cursor-pointer"
                              title="Kembalikan ke Draf"
                              aria-label={`Kembalikan ke draf ${row.pegawai.nama}`}
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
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
        </div>
      </div>

      {/* Modal: Realisasi Detail per Pegawai */}
      {detailRow && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 bg-zinc-950/75 flex items-center justify-center p-3 sm:p-6">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
              <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-zinc-900 dark:text-zinc-100">
                    Realisasi {detailRow.pegawai.nama} · {QUARTER_LABELS[selectedTw]} {selectedYear}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    NIP. {detailRow.pegawai.nip} · {detailRow.pegawai.jabatan}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                      MONITORING_STATUS_META[detailRow.status].badgeClass
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        MONITORING_STATUS_META[detailRow.status].dotClass
                      }`}
                    />
                    {MONITORING_STATUS_META[detailRow.status].label}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailPegawaiId(null)}
                    aria-label="Tutup detail realisasi"
                    className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="p-5 overflow-y-auto space-y-5 text-xs">
                {/* Pohon Kinerja */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 font-bold text-zinc-900 dark:text-zinc-100">
                    <TrendingUp className="w-4 h-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                    <span>Indikator Pohon Kinerja ({detailRow.pohonRows.length})</span>
                  </div>
                  {detailRow.pohonRows.length === 0 ? (
                    <div className="p-4 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-500">
                      Tidak ada indikator Pohon Kinerja yang diampu pegawai ini.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-zinc-200 dark:border-zinc-800 rounded-xl">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-600 dark:text-zinc-400">
                            <th className="py-2.5 px-3 font-bold">Indikator</th>
                            <th className="py-2.5 px-3 font-bold text-center">Satuan</th>
                            <th className="py-2.5 px-3 font-bold text-right">Target {QUARTER_LABELS[selectedTw]}</th>
                            <th className="py-2.5 px-3 font-bold text-right">Realisasi {QUARTER_LABELS[selectedTw]}</th>
                            <th className="py-2.5 px-3 font-bold text-right">Capaian</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                          {detailRow.pohonRows.map((r) => {
                            const t = r.targetTw[twIdx];
                            const v = r.realTw[twIdx];
                            const cap =
                              t > 0 && v !== null && v !== undefined
                                ? (v / t) * 100
                                : null;
                            return (
                              <tr key={r.key}>
                                <td className="py-2.5 px-3">
                                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                    {r.indikator}
                                  </div>
                                  <div className="text-[10px] text-zinc-500">
                                    {r.nama}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-center text-zinc-600 dark:text-zinc-400">
                                  {r.satuan}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                  {formatNumber(t)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                                  {v !== null && v !== undefined ? (
                                    formatNumber(v)
                                  ) : (
                                    <span className="text-rose-600 dark:text-rose-400 font-semibold">
                                      Belum diisi
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                                  {formatPercent(cap)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Uraian Tugas */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 font-bold text-zinc-900 dark:text-zinc-100">
                    <ClipboardList className="w-4 h-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                    <span>Uraian Tugas ({detailRow.utRows.length})</span>
                  </div>
                  {detailRow.utRows.length === 0 ? (
                    <div className="p-4 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-500">
                      Tidak ada uraian tugas aktif untuk pegawai ini.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-zinc-200 dark:border-zinc-800 rounded-xl">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-600 dark:text-zinc-400">
                            <th className="py-2.5 px-3 font-bold">Uraian Tugas & Indikator</th>
                            <th className="py-2.5 px-3 font-bold text-center">Satuan</th>
                            <th className="py-2.5 px-3 font-bold text-right">Target {QUARTER_LABELS[selectedTw]}</th>
                            <th className="py-2.5 px-3 font-bold text-right">Realisasi {QUARTER_LABELS[selectedTw]}</th>
                            <th className="py-2.5 px-3 font-bold text-right">Capaian</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                          {detailRow.utRows.map((it) => {
                            const t = it.targetTw[twIdx] ?? 0;
                            const v = getUraianTugasRealValue(
                              it,
                              detailRow.pegawai.nip,
                              twIdx
                            );
                            const cap =
                              t > 0 && v !== null && v !== undefined
                                ? (v / t) * 100
                                : null;
                            return (
                              <tr key={it.id}>
                                <td className="py-2.5 px-3">
                                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                    {it.uraianTugas}
                                  </div>
                                  <div className="text-[10px] text-zinc-500">
                                    Indikator: {it.indikator}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-center text-zinc-600 dark:text-zinc-400">
                                  {it.satuan}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                  {formatNumber(t)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                                  {v !== null && v !== undefined ? (
                                    formatNumber(v)
                                  ) : (
                                    <span className="text-rose-600 dark:text-rose-400 font-semibold">
                                      Belum diisi
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                                  {formatPercent(cap)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const id = detailRow.pegawai.id;
                    setDetailPegawaiId(null);
                    setPreviewDocTab('lkj');
                    setPreviewPegawaiId(id);
                  }}
                  className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-bold bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-700 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Buka Preview Dokumen</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  {detailRow.status !== 'draf' && (
                    <button
                      type="button"
                      onClick={() => {
                        setNoteTarget({
                          pegawai: detailRow.pegawai,
                          status: 'draf',
                          catatan: detailRow.catatan || '',
                        });
                      }}
                      className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Kembalikan ke Draf</span>
                    </button>
                  )}
                  {detailRow.status !== 'terverifikasi' && (
                    <button
                      type="button"
                      onClick={() => {
                        handleQuickStatusChange(
                          detailRow.pegawai,
                          'terverifikasi',
                          ''
                        );
                      }}
                      className="h-9 inline-flex items-center gap-1.5 px-4 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Setujui & Verifikasi</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal: Preview Dokumen PK / LKj Pegawai */}
      {previewRow && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 bg-zinc-950/80 flex flex-col">
            <div className="px-4 sm:px-6 py-3 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100 truncate">
                    Pratinjau Dokumen · {previewRow.pegawai.nama}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {QUARTER_LABELS[selectedTw]} {selectedYear} · NIP. {previewRow.pegawai.nip}
                  </div>
                </div>

                <div className="inline-flex items-center p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setPreviewDocTab('pk')}
                    className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-bold cursor-pointer ${
                      previewDocTab === 'pk'
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Dokumen PK</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDocTab('lkj')}
                    className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-bold cursor-pointer ${
                      previewDocTab === 'lkj'
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Dokumen LKj</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                    MONITORING_STATUS_META[previewRow.status].badgeClass
                  }`}
                >
                  <Clock className="w-3 h-3" aria-hidden="true" />
                  <span>{MONITORING_STATUS_META[previewRow.status].label}</span>
                </span>

                {previewRow.status !== 'draf' && (
                  <button
                    type="button"
                    onClick={() =>
                      setNoteTarget({
                        pegawai: previewRow.pegawai,
                        status: 'draf',
                        catatan: previewRow.catatan || '',
                      })
                    }
                    className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Kembalikan ke Draf</span>
                  </button>
                )}

                {previewRow.status !== 'terverifikasi' && (
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickStatusChange(
                        previewRow.pegawai,
                        'terverifikasi',
                        ''
                      )
                    }
                    className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Verifikasi</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setPreviewPegawaiId(null)}
                  aria-label="Tutup pratinjau dokumen"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-xl border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto bg-stone-200 dark:bg-zinc-950 p-3 sm:p-5">
              <div className="max-w-6xl mx-auto">
                {previewDocTab === 'pk' ? (
                  <DokumenPkPreviewView
                    tujuans={tujuans}
                    programs={programs}
                    bidangList={bidangList}
                    pegawaiList={pegawaiList}
                    waliKota={waliKota}
                    renjaState={renjaState}
                    renaksiState={renaksiState}
                    angkasState={angkasState}
                    realisasiState={realisasiState}
                    uraianTugasState={uraianTugasState}
                    defaultTanggalIso={
                      periodeSettings?.tahunRenja?.[selectedYear]
                        ?.pkDefaultTanggalIso
                    }
                    selectedYear={selectedYear}
                    tahapan={tahapan}
                    onChangeTahapan={onChangeTahapan}
                    lockedPegawai={previewRow.pegawai}
                  />
                ) : (
                  <DokumenLkjPreviewView
                    tujuans={tujuans}
                    programs={programs}
                    bidangList={bidangList}
                    pegawaiList={pegawaiList}
                    waliKota={waliKota}
                    renjaState={renjaState}
                    renaksiState={renaksiState}
                    angkasState={angkasState}
                    realisasiState={realisasiState}
                    uraianTugasState={uraianTugasState}
                    lkjState={lkjState}
                    defaultTanggalIsoByPeriode={
                      periodeSettings?.tahunRenja?.[selectedYear]
                        ?.lkjDefaultTanggalIso
                    }
                    selectedYear={selectedYear}
                    tahapan={tahapan}
                    onChangeTahapan={onChangeTahapan}
                    lockedPegawai={previewRow.pegawai}
                    defaultPeriode={QUARTER_TO_LKJ[selectedTw]}
                    onSaveLkjNarrative={onSaveLkjNarrative}
                  />
                )}
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal: Catatan Pengembalian ke Draf */}
      {noteTarget && (
        <ModalPortal>
          <div className="fixed inset-0 z-[60] bg-zinc-950/75 flex items-center justify-center p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleQuickStatusChange(
                  noteTarget.pegawai,
                  noteTarget.status,
                  noteTarget.catatan
                );
                setNoteTarget(null);
              }}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                    Kembalikan ke Draf
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {noteTarget.pegawai.nama} · {QUARTER_LABELS[selectedTw]} {selectedYear}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNoteTarget(null)}
                  className="p-1 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="monitoring-catatan-input"
                  className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                >
                  Catatan Revisi (opsional)
                </label>
                <textarea
                  id="monitoring-catatan-input"
                  rows={3}
                  value={noteTarget.catatan}
                  onChange={(e) =>
                    setNoteTarget((prev) =>
                      prev ? { ...prev, catatan: e.target.value } : null
                    )
                  }
                  placeholder="Contoh: Mohon lengkapi realisasi TW dan narasi faktor penghambat."
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 p-3 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNoteTarget(null)}
                  className="h-9 px-3.5 rounded-xl text-xs font-semibold border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-xl text-xs font-bold bg-rose-700 hover:bg-rose-800 text-white cursor-pointer"
                >
                  Kembalikan ke Draf
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}
      {/* Modal: Detail Catatan Revisi */}
      {viewNoteRow && (
        <ModalPortal>
          <div className="fixed inset-0 z-[60] bg-zinc-950/70 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                    Catatan Revisi · {viewNoteRow.nama}
                  </h3>
                  {viewNoteRow.updatedBy && (
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Oleh {viewNoteRow.updatedBy}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setViewNoteRow(null)}
                  aria-label="Tutup detail catatan"
                  className="p-1 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-100 whitespace-pre-wrap leading-relaxed">
                {viewNoteRow.catatan}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setViewNoteRow(null)}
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
