/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  FileSpreadsheet,
  Lock,
  Search,
  Download,
} from 'lucide-react';
import { MasterBidang, MasterPegawai } from '../types/master';
import {
  AngkasDatabaseState,
  AngkasDisplayMode,
  AngkasRecord,
  PeriodeSettingsState,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
} from '../types/renstra';
import {
  AngkasBreakdown,
  calculateAngkasBreakdown,
  formatIDR,
  makeAngkasKey,
  MONTH_SHORT_LABELS,
  ParsedAngkasImportRow,
} from '../utils/angkasData';
import { matchesBidangFilter } from '../utils/masterData';
import { AngkasEditorModal } from './AngkasEditorModal';
import { ImportAngkasModal } from './ImportAngkasModal';
import { SortableTh } from './SortableTh';
import { SortDirection, sortRowsByAccessor } from '../utils/tableSort';
import { downloadXlsxFile } from '../utils/xlsxGenerator';
import { buildAngkasExportSheets } from '../utils/excelExportData';

interface AngkasViewProps {
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  angkasState: AngkasDatabaseState;
  selectedYear: number;
  onSelectYear: (year: number) => void;
  tahapan: RenjaTahapanType;
  onSelectTahapan: (tahapan: RenjaTahapanType) => void;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  onSaveAngkasRecord: (
    tahapan: RenjaTahapanType,
    record: AngkasRecord,
    syncPaguToRenja?: boolean
  ) => void;
  onImportAngkasRows: (
    tahapan: RenjaTahapanType,
    year: number,
    validRows: ParsedAngkasImportRow[],
    syncPaguToRenja: boolean
  ) => void;
  onCopyPenetapanToPerubahan: (year: number) => void;
  onAutoFillFromRenja: (year: number, tahapan: RenjaTahapanType) => void;
  periodeSettings: PeriodeSettingsState;
  onOpenPeriodeModal: () => void;
}

type HierarchyFilterType = 'subkegiatan' | 'kegiatan' | 'program';

interface ActiveSubkegiatanAngkasRow {
  subkegiatanKode: string;
  nama: string;
  indikator: string;
  satuan: string;
  programKode: string;
  programNama: string;
  kegiatanKode: string;
  kegiatanNama: string;
  paguRenjaActive: number;
  bidangId: string;
  angkasRecord?: AngkasRecord;
  breakdown: AngkasBreakdown;
}

export const AngkasView: React.FC<AngkasViewProps> = ({
  programs,
  renjaState,
  angkasState,
  selectedYear,
  tahapan,
  onSelectTahapan,
  bidangList,
  onSaveAngkasRecord,
  onImportAngkasRows,
  onCopyPenetapanToPerubahan,
  onAutoFillFromRenja,
  periodeSettings,
  onOpenPeriodeModal,
}) => {
  const [hierarchyFilter, setHierarchyFilter] =
    useState<HierarchyFilterType>('subkegiatan');
  const [displayMode, setDisplayMode] =
    useState<AngkasDisplayMode>('pada_tw');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBidangId, setSelectedBidangId] = useState<string>('ALL');
  const [selectedStatusMatch, setSelectedStatusMatch] = useState<
    'ALL' | 'MATCHED' | 'MISMATCH'
  >('ALL');

  const [editingSubItem, setEditingSubItem] = useState<{
    row: ActiveSubkegiatanAngkasRow;
    mode: 'edit' | 'detail';
  } | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const yearAccess = periodeSettings.tahunRenja[selectedYear] ?? {
    penetapanAktif: true,
    perubahanAktif: false,
  };
  const isCurrentPeriodLocked =
    tahapan === 'Penetapan'
      ? !yearAccess.penetapanAktif
      : !yearAccess.perubahanAktif;

  const renjaBucket =
    tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;
  const angkasBucket =
    tahapan === 'Penetapan' ? angkasState.penetapan : angkasState.perubahan;

  const activeSubRows = useMemo<ActiveSubkegiatanAngkasRow[]>(() => {
    const list: ActiveSubkegiatanAngkasRow[] = [];

    for (const prog of programs) {
      for (const indProg of prog.indikatorList) {
        for (const keg of indProg.kegiatans) {
          for (const sub of keg.subkegiatans) {
            const rKey = `${selectedYear}__${sub.kode}`;
            const recActive = renjaBucket[rKey];
            const paguRenjaActive = Number(recActive?.pagu ?? 0);

            const aKey = makeAngkasKey(selectedYear, sub.kode);
            const angkasRec = angkasBucket[aKey];
            const breakdown = calculateAngkasBreakdown(angkasRec?.months);

            if (paguRenjaActive <= 0 && breakdown.total <= 0) {
              continue;
            }

            list.push({
              subkegiatanKode: sub.kode,
              nama: recActive?.nama ?? sub.nama,
              indikator: recActive?.indikator ?? sub.indikator,
              satuan: recActive?.satuan ?? sub.satuan,
              programKode: prog.kode,
              programNama: prog.nama,
              kegiatanKode: keg.kode,
              kegiatanNama: keg.nama,
              paguRenjaActive,
              bidangId: recActive?.bidangId || '',
              angkasRecord: angkasRec,
              breakdown,
            });
          }
        }
      }
    }

    return list;
  }, [programs, renjaBucket, angkasBucket, selectedYear]);

  const activeKegiatanRows = useMemo(() => {
    const map = new Map<
      string,
      {
        kegiatanKode: string;
        kegiatanNama: string;
        programNama: string;
        paguRenjaActive: number;
        months: number[];
      }
    >();

    for (const sub of activeSubRows) {
      const existing = map.get(sub.kegiatanKode);
      if (!existing) {
        map.set(sub.kegiatanKode, {
          kegiatanKode: sub.kegiatanKode,
          kegiatanNama: sub.kegiatanNama,
          programNama: sub.programNama,
          paguRenjaActive: sub.paguRenjaActive,
          months: [...sub.breakdown.months],
        });
      } else {
        existing.paguRenjaActive += sub.paguRenjaActive;
        for (let i = 0; i < 12; i++) {
          existing.months[i] += sub.breakdown.months[i];
        }
      }
    }

    return Array.from(map.values()).map((item) => ({
      ...item,
      breakdown: calculateAngkasBreakdown(item.months),
    }));
  }, [activeSubRows]);

  const activeProgramRows = useMemo(() => {
    const map = new Map<
      string,
      {
        programKode: string;
        programNama: string;
        paguRenjaActive: number;
        months: number[];
      }
    >();

    for (const sub of activeSubRows) {
      const existing = map.get(sub.programKode);
      if (!existing) {
        map.set(sub.programKode, {
          programKode: sub.programKode,
          programNama: sub.programNama,
          paguRenjaActive: sub.paguRenjaActive,
          months: [...sub.breakdown.months],
        });
      } else {
        existing.paguRenjaActive += sub.paguRenjaActive;
        for (let i = 0; i < 12; i++) {
          existing.months[i] += sub.breakdown.months[i];
        }
      }
    }

    return Array.from(map.values()).map((item) => ({
      ...item,
      breakdown: calculateAngkasBreakdown(item.months),
    }));
  }, [activeSubRows]);

  const filteredSubRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeSubRows.filter((row) => {
      if (selectedBidangId !== 'ALL') {
        if (selectedBidangId === 'UNASSIGNED') {
          if (row.bidangId) return false;
        } else if (!matchesBidangFilter(row.bidangId, selectedBidangId, bidangList)) {
          return false;
        }
      }

      const isMatched =
        row.paguRenjaActive > 0 && row.breakdown.total === row.paguRenjaActive;
      if (selectedStatusMatch === 'MATCHED' && !isMatched) return false;
      if (selectedStatusMatch === 'MISMATCH' && isMatched) return false;

      if (!q) return true;
      return (
        row.subkegiatanKode.toLowerCase().includes(q) ||
        row.nama.toLowerCase().includes(q)
      );
    });
  }, [activeSubRows, searchQuery, selectedBidangId, selectedStatusMatch]);

  const filteredKegiatanRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeKegiatanRows.filter((row) => {
      const isMatched =
        row.paguRenjaActive > 0 && row.breakdown.total === row.paguRenjaActive;
      if (selectedStatusMatch === 'MATCHED' && !isMatched) return false;
      if (selectedStatusMatch === 'MISMATCH' && isMatched) return false;
      if (!q) return true;
      return (
        row.kegiatanKode.toLowerCase().includes(q) ||
        row.kegiatanNama.toLowerCase().includes(q)
      );
    });
  }, [activeKegiatanRows, searchQuery, selectedStatusMatch]);

  const filteredProgramRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeProgramRows.filter((row) => {
      const isMatched =
        row.paguRenjaActive > 0 && row.breakdown.total === row.paguRenjaActive;
      if (selectedStatusMatch === 'MATCHED' && !isMatched) return false;
      if (selectedStatusMatch === 'MISMATCH' && isMatched) return false;
      if (!q) return true;
      return (
        row.programKode.toLowerCase().includes(q) ||
        row.programNama.toLowerCase().includes(q)
      );
    });
  }, [activeProgramRows, searchQuery, selectedStatusMatch]);

  const summaryStats = useMemo(() => {
    let totalPaguRenja = 0;
    let totalAngkas = 0;
    let matchedCount = 0;
    const totalMonths = Array(12).fill(0);

    for (const sub of activeSubRows) {
      totalPaguRenja += sub.paguRenjaActive;
      totalAngkas += sub.breakdown.total;
      if (
        sub.paguRenjaActive > 0 &&
        sub.breakdown.total === sub.paguRenjaActive
      ) {
        matchedCount++;
      }
      for (let i = 0; i < 12; i++) {
        totalMonths[i] += sub.breakdown.months[i];
      }
    }

    return {
      totalSubCount: activeSubRows.length,
      totalPaguRenja,
      totalAngkas,
      matchedCount,
      totalBreakdown: calculateAngkasBreakdown(totalMonths),
    };
  }, [activeSubRows]);

  const paguColumnLabel =
    tahapan === 'Perubahan' ? 'Pagu Perubahan' : 'Pagu Penetapan';

  const [angkasSortKey, setAngkasSortKey] = useState<string | null>(null);
  const [angkasSortDir, setAngkasSortDir] = useState<SortDirection>('asc');
  const toggleAngkasSort = (key: string) => {
    if (angkasSortKey !== key) {
      setAngkasSortKey(key);
      setAngkasSortDir('asc');
    } else if (angkasSortDir === 'asc') {
      setAngkasSortDir('desc');
    } else {
      setAngkasSortKey(null);
      setAngkasSortDir('asc');
    }
  };

  const getBreakdownSortValue = (
    bd: AngkasBreakdown,
    key: string
  ): number | null => {
    if (key === 'total') return bd.total;
    if (key.startsWith('m')) return bd.months[Number(key.slice(1))] ?? null;
    if (key.startsWith('s')) return bd.semester[Number(key.slice(1))] ?? null;
    if (key.startsWith('ptw')) return bd.padaTw[Number(key.slice(3))] ?? null;
    if (key.startsWith('sdtw')) return bd.sdTw[Number(key.slice(4))] ?? null;
    return null;
  };

  const sortedSubRows = useMemo(() => {
    if (!angkasSortKey) return filteredSubRows;
    return sortRowsByAccessor(
      filteredSubRows,
      (row) => {
        if (angkasSortKey === 'kode') return row.subkegiatanKode;
        if (angkasSortKey === 'nama') return row.nama;
        if (angkasSortKey === 'pagu') return row.paguRenjaActive;
        return getBreakdownSortValue(row.breakdown, angkasSortKey);
      },
      angkasSortDir
    );
  }, [filteredSubRows, angkasSortKey, angkasSortDir]);

  const sortedKegiatanRows = useMemo(() => {
    if (!angkasSortKey) return filteredKegiatanRows;
    return sortRowsByAccessor(
      filteredKegiatanRows,
      (row) => {
        if (angkasSortKey === 'kode') return row.kegiatanKode;
        if (angkasSortKey === 'nama') return row.kegiatanNama;
        if (angkasSortKey === 'pagu') return row.paguRenjaActive;
        return getBreakdownSortValue(row.breakdown, angkasSortKey);
      },
      angkasSortDir
    );
  }, [filteredKegiatanRows, angkasSortKey, angkasSortDir]);

  const sortedProgramRows = useMemo(() => {
    if (!angkasSortKey) return filteredProgramRows;
    return sortRowsByAccessor(
      filteredProgramRows,
      (row) => {
        if (angkasSortKey === 'kode') return row.programKode;
        if (angkasSortKey === 'nama') return row.programNama;
        if (angkasSortKey === 'pagu') return row.paguRenjaActive;
        return getBreakdownSortValue(row.breakdown, angkasSortKey);
      },
      angkasSortDir
    );
  }, [filteredProgramRows, angkasSortKey, angkasSortDir]);

  const renderPeriodHeaders = () => {
    if (displayMode === 'per_bulan') {
      return MONTH_SHORT_LABELS.map((m, idx) => (
        <SortableTh
          key={m}
          label={m}
          sortKey={`m${idx}`}
          activeKey={angkasSortKey}
          sortDir={angkasSortDir}
          onSort={toggleAngkasSort}
          align="right"
          className="py-3 px-2 font-semibold text-right w-[86px]"
        />
      ));
    }
    if (displayMode === 'semester') {
      return (
        <>
          <SortableTh
            label="Semester I"
            sortKey="s0"
            activeKey={angkasSortKey}
            sortDir={angkasSortDir}
            onSort={toggleAngkasSort}
            align="right"
            className="py-3 px-3 font-semibold text-right w-[140px]"
          />
          <SortableTh
            label="Semester II"
            sortKey="s1"
            activeKey={angkasSortKey}
            sortDir={angkasSortDir}
            onSort={toggleAngkasSort}
            align="right"
            className="py-3 px-3 font-semibold text-right w-[140px]"
          />
        </>
      );
    }
    if (displayMode === 'pada_tw') {
      return (['Pada TW I', 'Pada TW II', 'Pada TW III', 'Pada TW IV'] as const).map(
        (tw, idx) => (
          <SortableTh
            key={tw}
            label={tw}
            sortKey={`ptw${idx}`}
            activeKey={angkasSortKey}
            sortDir={angkasSortDir}
            onSort={toggleAngkasSort}
            align="right"
            className="py-3 px-2.5 font-semibold text-right w-[118px]"
          />
        )
      );
    }
    return (['s.d. TW I', 's.d. TW II', 's.d. TW III', 's.d. TW IV'] as const).map(
      (sd, idx) => (
        <SortableTh
          key={sd}
          label={sd}
          sortKey={`sdtw${idx}`}
          activeKey={angkasSortKey}
          sortDir={angkasSortDir}
          onSort={toggleAngkasSort}
          align="right"
          className="py-3 px-2.5 font-semibold text-right w-[120px] text-amber-800 dark:text-amber-300 bg-amber-50/60 dark:bg-amber-950/25"
        />
      )
    );
  };

  const renderPeriodCells = (bd: AngkasBreakdown) => {
    if (displayMode === 'per_bulan') {
      return bd.months.map((val, idx) => (
        <td
          key={idx}
          className={`py-3 px-2 align-top text-right font-mono text-[11px] ${
            val > 0
              ? 'font-semibold text-zinc-900 dark:text-zinc-100'
              : 'text-zinc-400 dark:text-zinc-600'
          }`}
        >
          {val > 0 ? formatIDR(val) : '0'}
        </td>
      ));
    }
    if (displayMode === 'semester') {
      return (
        <>
          <td className="py-3 px-3 align-top text-right font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100">
            {formatIDR(bd.semester[0])}
          </td>
          <td className="py-3 px-3 align-top text-right font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100">
            {formatIDR(bd.semester[1])}
          </td>
        </>
      );
    }
    if (displayMode === 'pada_tw') {
      return bd.padaTw.map((val, idx) => (
        <td
          key={idx}
          className={`py-3 px-2.5 align-top text-right font-mono text-xs ${
            val > 0
              ? 'font-bold text-zinc-900 dark:text-zinc-100'
              : 'text-zinc-400 dark:text-zinc-600'
          }`}
        >
          {formatIDR(val)}
        </td>
      ));
    }
    return bd.sdTw.map((val, idx) => (
      <td
        key={idx}
        className="py-3 px-2.5 align-top text-right font-mono text-xs font-bold text-amber-800 dark:text-amber-300 bg-amber-50/30 dark:bg-amber-950/15"
      >
        {formatIDR(val)}
      </td>
    ));
  };

  const renderFooterTotals = (bd: AngkasBreakdown) => {
    if (displayMode === 'per_bulan') {
      return bd.months.map((val, idx) => (
        <td
          key={idx}
          className="py-3 px-2 text-right font-mono text-[10px] font-bold text-zinc-800 dark:text-zinc-200"
        >
          {formatIDR(val)}
        </td>
      ));
    }
    if (displayMode === 'semester') {
      return (
        <>
          <td className="py-3 px-3 text-right font-mono text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
            {formatIDR(bd.semester[0])}
          </td>
          <td className="py-3 px-3 text-right font-mono text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
            {formatIDR(bd.semester[1])}
          </td>
        </>
      );
    }
    if (displayMode === 'pada_tw') {
      return bd.padaTw.map((val, idx) => (
        <td
          key={idx}
          className="py-3 px-2.5 text-right font-mono text-xs font-extrabold text-zinc-900 dark:text-zinc-100"
        >
          {formatIDR(val)}
        </td>
      ));
    }
    return bd.sdTw.map((val, idx) => (
      <td
        key={idx}
        className="py-3 px-2.5 text-right font-mono text-xs font-extrabold text-amber-800 dark:text-amber-300"
      >
        {formatIDR(val)}
      </td>
    ));
  };

  const renderStatusCell = (totalAngkas: number, paguRenja: number) => {
    const isMatched = paguRenja > 0 && totalAngkas === paguRenja;
    const diff = totalAngkas - paguRenja;

    return (
      <td className="py-3 px-3 align-top text-right">
        <div className="font-mono text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
          {formatIDR(totalAngkas)}
        </div>
        <div className="mt-1">
          {isMatched ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Sesuai</span>
            </span>
          ) : paguRenja <= 0 ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-400">
              <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Renja Rp 0</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-amber-700 dark:text-amber-400">
              <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                {diff > 0 ? '+' : ''}
                {formatIDR(diff)}
              </span>
            </span>
          )}
        </div>
      </td>
    );
  };

  return (
    <div className="space-y-4 text-zinc-900 dark:text-zinc-100 w-full max-w-full">
      {/* Banner hanya tampil saat periode terkunci */}
      {isCurrentPeriodLocked && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-rose-800 dark:text-rose-300 font-medium">
            <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>
                Periode Angkas {tahapan} {selectedYear} Terkunci:
              </strong>{' '}
              Aktifkan periode untuk mengubah atau mengimpor data.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenPeriodeModal}
            className="min-h-8 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold shrink-0"
          >
            Atur Periode
          </button>
        </div>
      )}

      {/* Control Bar: Tahapan + Ringkasan Inline + Mode Tampilan + Aksi */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Tahapan Angkas"
              className="flex items-center gap-1 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800"
            >
              <button
                type="button"
                onClick={() => onSelectTahapan('Penetapan')}
                className={`min-h-9 px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                  tahapan === 'Penetapan'
                    ? 'bg-amber-700 text-white'
                    : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                Angkas Penetapan
              </button>
              <button
                type="button"
                onClick={() => onSelectTahapan('Perubahan')}
                className={`min-h-9 px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                  tahapan === 'Perubahan'
                    ? 'bg-amber-700 text-white'
                    : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                Angkas Perubahan
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs pl-1">
              <div>
                <span className="text-zinc-500 dark:text-zinc-400">
                  {paguColumnLabel}:{' '}
                </span>
                <strong className="font-mono text-zinc-900 dark:text-zinc-100">
                  {formatIDR(summaryStats.totalPaguRenja)}
                </strong>
              </div>
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <div>
                <span className="text-zinc-500 dark:text-zinc-400">
                  Total Angkas:{' '}
                </span>
                <strong className="font-mono text-amber-700 dark:text-amber-400">
                  {formatIDR(summaryStats.totalAngkas)}
                </strong>
              </div>
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <div>
                <span className="text-zinc-500 dark:text-zinc-400">
                  Sesuai:{' '}
                </span>
                <strong
                  className={
                    summaryStats.matchedCount === summaryStats.totalSubCount &&
                    summaryStats.totalSubCount > 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }
                >
                  {summaryStats.matchedCount} / {summaryStats.totalSubCount}
                </strong>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* 4 Mode Tampilan Pagu Angkas */}
            <div
              role="group"
              aria-label="Mode Tampilan Angkas"
              className="flex flex-wrap items-center gap-1 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800"
            >
              {(
                [
                  { id: 'per_bulan', label: 'Per Bulan' },
                  { id: 'semester', label: 'Semester' },
                  { id: 'pada_tw', label: 'Pada TW' },
                  { id: 'sd_tw', label: 's.d. TW' },
                ] as { id: AngkasDisplayMode; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDisplayMode(opt.id)}
                  className={`min-h-8 px-2.5 py-1 text-xs font-bold rounded-lg transition-colors ${
                    displayMode === opt.id
                      ? 'bg-amber-700 text-white'
                      : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={activeSubRows.length === 0}
              onClick={() =>
                downloadXlsxFile(
                  `Angkas_${tahapan}_${selectedYear}.xlsx`,
                  buildAngkasExportSheets({
                    programs,
                    renjaState,
                    angkasState,
                    selectedYear,
                    tahapan,
                  })
                )
              }
              title="Ekspor Angkas 12 bulan ke Excel sesuai format impor (.xlsx)"
              className="h-8 px-2.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 disabled:opacity-50 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Ekspor Excel</span>
            </button>

            {!isCurrentPeriodLocked && (
              <>
                <button
                  type="button"
                  onClick={() => setIsImportModalOpen(true)}
                  title="Impor Angkas dari Excel (.xlsx) atau tempel langsung"
                  className="h-8 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Impor</span>
                </button>

                {activeSubRows.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onAutoFillFromRenja(selectedYear, tahapan)}
                    title="Bagi rata 12 bulan untuk Sub Kegiatan yang belum terisi Angkas"
                    className="h-8 px-2.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 border border-zinc-300 dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Bagi Rata</span>
                  </button>
                )}

                {tahapan === 'Perubahan' && (
                  <button
                    type="button"
                    onClick={() => onCopyPenetapanToPerubahan(selectedYear)}
                    title={`Salin Angkas Penetapan ${selectedYear} ke Perubahan`}
                    className="h-8 px-2.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 border border-zinc-300 dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Salin Penetapan</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Row 2: Filter Level Pohon + Filter Bidang / Status / Cari */}
        <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div
            role="group"
            aria-label="Filter Level Angkas"
            className="flex flex-wrap items-center gap-1 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800 w-fit"
          >
            <button
              type="button"
              onClick={() => setHierarchyFilter('subkegiatan')}
              className={`min-h-8 px-3 py-1 text-xs font-bold rounded-lg transition-colors ${
                hierarchyFilter === 'subkegiatan'
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'text-zinc-700 dark:text-zinc-300'
              }`}
            >
              Sub Kegiatan ({activeSubRows.length})
            </button>
            <button
              type="button"
              onClick={() => setHierarchyFilter('kegiatan')}
              className={`min-h-8 px-3 py-1 text-xs font-bold rounded-lg transition-colors ${
                hierarchyFilter === 'kegiatan'
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'text-zinc-700 dark:text-zinc-300'
              }`}
            >
              Kegiatan ({activeKegiatanRows.length})
            </button>
            <button
              type="button"
              onClick={() => setHierarchyFilter('program')}
              className={`min-h-8 px-3 py-1 text-xs font-bold rounded-lg transition-colors ${
                hierarchyFilter === 'program'
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'text-zinc-700 dark:text-zinc-300'
              }`}
            >
              Program ({activeProgramRows.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hierarchyFilter === 'subkegiatan' && (
              <select
                aria-label="Filter Berdasarkan Bidang"
                value={selectedBidangId}
                onChange={(e) => setSelectedBidangId(e.target.value)}
                className="min-h-8 px-2.5 py-1 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
              >
                <option value="ALL">Semua Bidang</option>
                <option value="UNASSIGNED">Belum Ada Bidang</option>
                {bidangList.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.singkatan || b.nama}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Filter Status Kesesuaian Pagu"
              value={selectedStatusMatch}
              onChange={(e) =>
                setSelectedStatusMatch(
                  e.target.value as 'ALL' | 'MATCHED' | 'MISMATCH'
                )
              }
              className="min-h-8 px-2.5 py-1 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
            >
              <option value="ALL">Semua Status</option>
              <option value="MATCHED">Sesuai Pagu Renja</option>
              <option value="MISMATCH">Selisih / Belum Terisi</option>
            </select>

            <div className="relative w-full sm:w-56">
              <Search
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Cari kode atau nomenklatur"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode / nomenklatur..."
                className="w-full min-h-8 pl-8 pr-3 py-1 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Tabel Data Angkas */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-xs w-full max-w-full">
        <div className="max-h-[68vh] overflow-y-auto overflow-x-auto">
          {hierarchyFilter === 'subkegiatan' && (
            <table className="w-full text-xs text-left border-collapse">
              <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
                <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                  <SortableTh label="Kode" sortKey="kode" activeKey={angkasSortKey} sortDir={angkasSortDir} onSort={toggleAngkasSort} className="py-3 px-3 font-semibold w-[115px]" />
                  <SortableTh label="Sub Kegiatan" sortKey="nama" activeKey={angkasSortKey} sortDir={angkasSortDir} onSort={toggleAngkasSort} className="py-3 px-3 font-semibold min-w-[220px]" />
                  <SortableTh label={paguColumnLabel} sortKey="pagu" activeKey={angkasSortKey} sortDir={angkasSortDir} onSort={toggleAngkasSort} align="right" className="py-3 px-3 font-semibold text-right w-[135px]" />
                  {renderPeriodHeaders()}
                  <SortableTh label="Total Angkas" sortKey="total" activeKey={angkasSortKey} sortDir={angkasSortDir} onSort={toggleAngkasSort} align="right" className="py-3 px-3 font-semibold text-right w-[135px]" />
                  <th className="py-3 px-2 font-semibold text-center w-[88px]">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
                {sortedSubRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={
                        displayMode === 'per_bulan'
                          ? 17
                          : displayMode === 'semester'
                            ? 7
                            : 9
                      }
                      className="py-10 text-center text-zinc-500"
                    >
                      <div className="flex flex-col items-center gap-2.5">
                        <p className="text-xs">
                          Belum ada Sub Kegiatan aktif (Pagu &gt; Rp 0) pada
                          Renja {tahapan} {selectedYear} atau data Angkas
                          terkait filter.
                        </p>
                                    {!isCurrentPeriodLocked && (
                          <button
                            type="button"
                            onClick={() => setIsImportModalOpen(true)}
                            title="Impor Angkas dari Excel (.xlsx) atau tempel"
                            className="h-8 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <FileSpreadsheet
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                            <span>Impor Excel</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  sortedSubRows.map((row) => (
                    <tr
                      key={row.subkegiatanKode}
                      className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition-colors"
                    >
                      <td className="py-3 px-3 align-top font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                        {row.subkegiatanKode}
                      </td>
                      <td className="py-3 px-3 align-top font-bold text-zinc-900 dark:text-zinc-100 leading-snug break-words">
                        {row.nama}
                      </td>
                      <td className="py-3 px-3 align-top text-right font-mono text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
                        {formatIDR(row.paguRenjaActive)}
                      </td>
                      {renderPeriodCells(row.breakdown)}
                      {renderStatusCell(
                        row.breakdown.total,
                        row.paguRenjaActive
                      )}
                      <td className="py-3 px-2 align-top text-center">
                        <div className="inline-flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingSubItem({ row, mode: 'detail' })
                            }
                            aria-label={`Lihat ringkasan ${row.nama}`}
                            title="Ringkasan Angkas"
                            className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          {!isCurrentPeriodLocked && (
                            <button
                              type="button"
                              onClick={() =>
                                setEditingSubItem({ row, mode: 'edit' })
                              }
                              aria-label={`Input manual angkas ${row.nama}`}
                              title="Input Manual Angkas"
                              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-amber-700 hover:bg-amber-800 text-white"
                            >
                              <Edit3
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {filteredSubRows.length > 0 && (
                <tfoot>
                  <tr className="bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 text-xs">
                    <td
                      colSpan={2}
                      className="py-3 px-3 font-extrabold uppercase tracking-wider text-zinc-700 dark:text-zinc-300"
                    >
                      Total ({filteredSubRows.length} Sub Kegiatan)
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-extrabold text-zinc-900 dark:text-zinc-100">
                      {formatIDR(summaryStats.totalPaguRenja)}
                    </td>
                    {renderFooterTotals(summaryStats.totalBreakdown)}
                    <td className="py-3 px-3 text-right font-mono font-extrabold text-amber-800 dark:text-amber-300">
                      {formatIDR(summaryStats.totalAngkas)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          )}

          {hierarchyFilter === 'kegiatan' && (
            <table className="w-full text-xs text-left border-collapse">
              <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
                <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                  <SortableTh label="Kode" sortKey="kode" activeKey={angkasSortKey} sortDir={angkasSortDir} onSort={toggleAngkasSort} className="py-3 px-3 font-semibold w-[115px]" />
                  <SortableTh label="Kegiatan" sortKey="nama" activeKey={angkasSortKey} sortDir={angkasSortDir} onSort={toggleAngkasSort} className="py-3 px-3 font-semibold min-w-[230px]" />
                  <SortableTh label={paguColumnLabel} sortKey="pagu" activeKey={angkasSortKey} sortDir={angkasSortDir} onSort={toggleAngkasSort} align="right" className="py-3 px-3 font-semibold text-right w-[135px]" />
                  {renderPeriodHeaders()}
                  <SortableTh label="Total Angkas" sortKey="total" activeKey={angkasSortKey} sortDir={angkasSortDir} onSort={toggleAngkasSort} align="right" className="py-3 px-3 font-semibold text-right w-[135px]" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
                {sortedKegiatanRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={
                        displayMode === 'per_bulan'
                          ? 16
                          : displayMode === 'semester'
                            ? 6
                            : 8
                      }
                      className="py-10 text-center text-zinc-500"
                    >
                      Belum ada Kegiatan aktif yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  sortedKegiatanRows.map((row) => (
                    <tr
                      key={row.kegiatanKode}
                      className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition-colors"
                    >
                      <td className="py-3 px-3 align-top font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                        {row.kegiatanKode}
                      </td>
                      <td className="py-3 px-3 align-top font-bold text-zinc-900 dark:text-zinc-100 leading-snug break-words">
                        {row.kegiatanNama}
                      </td>
                      <td className="py-3 px-3 align-top text-right font-mono text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
                        {formatIDR(row.paguRenjaActive)}
                      </td>
                      {renderPeriodCells(row.breakdown)}
                      {renderStatusCell(
                        row.breakdown.total,
                        row.paguRenjaActive
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {hierarchyFilter === 'program' && (
            <table className="w-full text-xs text-left border-collapse">
              <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
                <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                  <SortableTh label="Kode" sortKey="kode" activeKey={angkasSortKey} sortDir={angkasSortDir} onSort={toggleAngkasSort} className="py-3 px-3 font-semibold w-[115px]" />
                  <SortableTh label="Program" sortKey="nama" activeKey={angkasSortKey} sortDir={angkasSortDir} onSort={toggleAngkasSort} className="py-3 px-3 font-semibold min-w-[230px]" />
                  <SortableTh label={paguColumnLabel} sortKey="pagu" activeKey={angkasSortKey} sortDir={angkasSortDir} onSort={toggleAngkasSort} align="right" className="py-3 px-3 font-semibold text-right w-[135px]" />
                  {renderPeriodHeaders()}
                  <SortableTh label="Total Angkas" sortKey="total" activeKey={angkasSortKey} sortDir={angkasSortDir} onSort={toggleAngkasSort} align="right" className="py-3 px-3 font-semibold text-right w-[135px]" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
                {sortedProgramRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={
                        displayMode === 'per_bulan'
                          ? 16
                          : displayMode === 'semester'
                            ? 6
                            : 8
                      }
                      className="py-10 text-center text-zinc-500"
                    >
                      Belum ada Program aktif yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  sortedProgramRows.map((row) => (
                    <tr
                      key={row.programKode}
                      className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition-colors"
                    >
                      <td className="py-3 px-3 align-top font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                        {row.programKode}
                      </td>
                      <td className="py-3 px-3 align-top font-bold text-zinc-900 dark:text-zinc-100 leading-snug break-words">
                        {row.programNama}
                      </td>
                      <td className="py-3 px-3 align-top text-right font-mono text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
                        {formatIDR(row.paguRenjaActive)}
                      </td>
                      {renderPeriodCells(row.breakdown)}
                      {renderStatusCell(
                        row.breakdown.total,
                        row.paguRenjaActive
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal Input Manual / Detail Ringkas Angkas */}
      <AngkasEditorModal
        isOpen={Boolean(editingSubItem)}
        onClose={() => setEditingSubItem(null)}
        mode={editingSubItem?.mode ?? 'edit'}
        year={selectedYear}
        tahapan={tahapan}
        subkegiatanKode={editingSubItem?.row.subkegiatanKode ?? ''}
        nama={editingSubItem?.row.nama ?? ''}
        paguRenja={editingSubItem?.row.paguRenjaActive ?? 0}
        existingRecord={editingSubItem?.row.angkasRecord}
        onSave={(rec, syncPagu) => {
          onSaveAngkasRecord(tahapan, rec, syncPagu);
        }}
        isLocked={isCurrentPeriodLocked}
      />

      {/* Modal Import Excel / CSV Angkas */}
      <ImportAngkasModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        year={selectedYear}
        tahapan={tahapan}
        programs={programs}
        renjaState={renjaState}
        onConfirmImport={(validRows, syncPaguToRenja) => {
          onImportAngkasRows(tahapan, selectedYear, validRows, syncPaguToRenja);
        }}
      />
    </div>
  );
};
