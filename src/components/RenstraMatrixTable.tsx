import React, { useState, useMemo } from 'react';
import {
  RenstraKegiatan,
  RenstraProgram,
  RenstraSasaran,
  RenstraSubkegiatan,
  RenstraTujuan,
} from '../types/renstra';
import {
  flattenCascadingRenstra,
  formatRupiah,
  RENSTRA_PLAN_YEARS,
} from '../utils/cascadingRenstraData';
import {
  ChevronRight,
  ChevronDown,
  Search,
  Filter,
  Edit3,
  RotateCcw,
} from 'lucide-react';

interface RenstraMatrixTableProps {
  tujuans?: RenstraTujuan[];
  programs: RenstraProgram[];
  selectedYear?: number;
  planYears?: number[];
  baselineYear?: number;
  prevBaselineYear?: number;
  onEditTujuan?: (tujuan: RenstraTujuan) => void;
  onEditSasaran?: (sasaran: RenstraSasaran) => void;
  onEditProgram: (prog: RenstraProgram) => void;
  onEditKegiatan: (keg: RenstraKegiatan) => void;
  onEditSubkegiatan: (sub: RenstraSubkegiatan) => void;
}

export const RenstraMatrixTable: React.FC<RenstraMatrixTableProps> = ({
  tujuans = [],
  programs,
  selectedYear,
  planYears = [...RENSTRA_PLAN_YEARS],
  baselineYear = 2025,
  prevBaselineYear = 2024,
  onEditTujuan,
  onEditSasaran,
  onEditProgram,
  onEditKegiatan,
  onEditSubkegiatan,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProgram, setSelectedProgram] = useState('all');
  const [collapsedKodes, setCollapsedKodes] = useState<Set<string>>(new Set());

  const flattenedItems = useMemo(() => {
    return flattenCascadingRenstra(programs, tujuans);
  }, [programs, tujuans]);

  const toggleCollapse = (kode: string) => {
    setCollapsedKodes((prev) => {
      const next = new Set(prev);
      if (next.has(kode)) next.delete(kode);
      else next.add(kode);
      return next;
    });
  };

  const expandAll = () => setCollapsedKodes(new Set());
  const collapseAll = () => {
    const parentKodes = flattenedItems
      .filter((i) => i.level !== 'subkegiatan')
      .map((i) => i.kode);
    setCollapsedKodes(new Set(parentKodes));
  };

  const resetFilters = () => {
    setSelectedProgram('all');
    setSearchQuery('');
  };

  const filteredItems = useMemo(() => {
    return flattenedItems.filter((item) => {
      if (selectedProgram !== 'all') {
        const matchesProgram =
          item.kode === selectedProgram ||
          item.kode.startsWith(selectedProgram) ||
          (item.parentKode && item.parentKode.startsWith(selectedProgram));
        if (!matchesProgram) return false;
      }

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.kode.toLowerCase().includes(q) ||
        item.nama.toLowerCase().includes(q) ||
        item.indikator.toLowerCase().includes(q) ||
        (item.outcomeOutput && item.outcomeOutput.toLowerCase().includes(q))
      );
    });
  }, [flattenedItems, selectedProgram, searchQuery]);

  const visibleItems = useMemo(() => {
    if (searchQuery.trim()) return filteredItems;

    const parentMap = new Map<string, string | undefined>();
    flattenedItems.forEach((it) => parentMap.set(it.kode, it.parentKode));

    return filteredItems.filter((item) => {
      let curParent = item.parentKode;
      let guard = 0;
      while (curParent && guard < 10) {
        if (collapsedKodes.has(curParent)) return false;
        curParent = parentMap.get(curParent);
        guard++;
      }
      return true;
    });
  }, [filteredItems, collapsedKodes, searchQuery, flattenedItems]);

  const handleEditRow = (level: string, kode: string, parentKode?: string) => {
    if (level === 'tujuan') {
      const foundTuj = tujuans.find((t) => t.kode === kode);
      if (foundTuj && onEditTujuan) onEditTujuan(foundTuj);
      return;
    }
    if (level === 'indikator_tujuan') {
      const foundTuj = tujuans.find((t) => t.kode === parentKode);
      if (foundTuj && onEditTujuan) onEditTujuan(foundTuj);
      return;
    }
    if (level === 'sasaran' || level === 'indikator_sasaran') {
      const targetKode = level === 'sasaran' ? kode : parentKode;
      for (const t of tujuans) {
        for (const indT of t.indikatorList) {
          const foundSas = indT.sasarans.find((s) => s.kode === targetKode);
          if (foundSas && onEditSasaran) {
            onEditSasaran(foundSas);
            return;
          }
        }
      }
      return;
    }
    if (level === 'program') {
      const foundProg = programs.find((p) => p.kode === kode);
      if (foundProg) onEditProgram(foundProg);
      return;
    }
    if (level === 'indikator_program') {
      const foundProg = programs.find((p) => p.kode === parentKode);
      if (foundProg) onEditProgram(foundProg);
      return;
    }
    if (level === 'kegiatan') {
      for (const p of programs) {
        for (const ind of p.indikatorList) {
          const foundKeg = ind.kegiatans.find((k) => k.kode === kode);
          if (foundKeg) {
            onEditKegiatan(foundKeg);
            return;
          }
        }
      }
      return;
    }
    for (const p of programs) {
      for (const ind of p.indikatorList) {
        for (const k of ind.kegiatans) {
          const match = k.subkegiatans.find((s) => s.kode === kode);
          if (match) {
            onEditSubkegiatan(match);
            return;
          }
        }
      }
    }
  };

  return (
    <div className="space-y-3">
      {/* Table Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" aria-hidden="true" />
            <select
              value={selectedProgram}
              onChange={(e) => setSelectedProgram(e.target.value)}
              className="min-h-9 text-xs px-3 py-1.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-zinc-100 font-bold"
            >
              <option value="all">Semua Program ({programs.length})</option>
              {programs.map((p) => (
                <option key={p.kode} value={p.kode}>
                  {p.kode} - {p.nama}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={expandAll}
            className="min-h-9 px-3 py-1.5 text-xs font-bold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg"
          >
            Buka Semua
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="min-h-9 px-3 py-1.5 text-xs font-bold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg"
          >
            Ringkas ke Program
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 dark:text-zinc-400 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            placeholder="Cari nomenklatur atau indikator..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="min-h-9 w-full text-xs pl-9 pr-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100"
          />
        </div>
      </div>

      {/* Main Cascading Table */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs overflow-hidden">
        <div className="max-h-[68vh] overflow-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 z-20 bg-zinc-100 dark:bg-zinc-800 shadow-xs">
              <tr className="bg-zinc-100 dark:bg-zinc-800 border-b border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 font-bold">
                <th scope="col" className="py-3 px-3 w-36 sm:sticky sm:left-0 bg-zinc-100 dark:bg-zinc-800 z-30">
                  Kode Rekening
                </th>
                <th scope="col" className="py-3 px-3 min-w-72 sm:sticky sm:left-36 bg-zinc-100 dark:bg-zinc-800 z-30">
                  Nomenklatur Perencanaan
                </th>
                <th scope="col" className="py-3 px-3 min-w-64">Indikator Kinerja</th>
                <th scope="col" className="py-3 px-2 text-center w-20">Satuan</th>
                <th scope="col" className="py-3 px-2 text-center w-20 bg-stone-200/80 dark:bg-zinc-800/90">
                  Base {prevBaselineYear}
                </th>
                <th scope="col" className="py-3 px-2 text-center w-20 bg-stone-200/80 dark:bg-zinc-800/90 border-r border-zinc-300 dark:border-zinc-700">
                  Base {baselineYear}
                </th>
                {planYears.map((yr) => {
                  const isCurrent = selectedYear === yr;
                  return (
                    <th
                      key={yr}
                      scope="col"
                      className={`py-3 px-3 text-right min-w-36 transition-colors ${
                        isCurrent
                          ? 'bg-amber-50 dark:bg-amber-950 text-amber-900 dark:text-amber-200 border-b-2 border-b-amber-600'
                          : 'bg-zinc-100 dark:bg-zinc-800'
                      }`}
                    >
                      Target &amp; Pagu {yr}
                    </th>
                  );
                })}
                <th scope="col" className="py-3 px-2 text-center w-16">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {visibleItems.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-10 px-4 text-center">
                    <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      Tidak ada baris yang sesuai dengan pencarian atau filter.
                    </p>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mt-3 min-h-9 inline-flex items-center gap-2 px-4 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reset Filter</span>
                    </button>
                  </td>
                </tr>
              ) : (
                visibleItems.map((item) => {
                  const isTujuan = item.level === 'tujuan';
                  const isIndikatorTujuan = item.level === 'indikator_tujuan';
                  const isSasaran = item.level === 'sasaran';
                  const isIndikatorSasaran = item.level === 'indikator_sasaran';
                  const isProgram = item.level === 'program';
                  const isIndikatorProg = item.level === 'indikator_program';
                  const isKegiatan = item.level === 'kegiatan';
                  const isSub = item.level === 'subkegiatan';
                  const isCollapsed = collapsedKodes.has(item.kode);

                  const levelStyleMap: Record<
                    string,
                    { rowBg: string; indent: string; fontStyle: string; kodeColor: string; badge?: string }
                  > = {
                    tujuan: {
                      rowBg: 'bg-amber-950/10 dark:bg-amber-950/35 font-extrabold',
                      indent: 'pl-3',
                      fontStyle: 'text-zinc-950 dark:text-amber-100 font-extrabold text-sm',
                      kodeColor: 'text-amber-800 dark:text-amber-300 font-extrabold',
                      badge: 'TUJUAN',
                    },
                    indikator_tujuan: {
                      rowBg: 'bg-amber-50/60 dark:bg-amber-950/20 font-bold',
                      indent: 'pl-5',
                      fontStyle: 'text-amber-900 dark:text-amber-300 font-bold text-xs',
                      kodeColor: 'text-amber-800 dark:text-amber-300 font-bold text-[11px]',
                      badge: 'IND. TUJUAN',
                    },
                    sasaran: {
                      rowBg: 'bg-stone-100/90 dark:bg-zinc-800/80 font-extrabold',
                      indent: 'pl-6',
                      fontStyle: 'text-zinc-950 dark:text-zinc-50 font-extrabold text-xs',
                      kodeColor: 'text-amber-700 dark:text-amber-400 font-extrabold',
                      badge: 'SASARAN',
                    },
                    indikator_sasaran: {
                      rowBg: 'bg-stone-50/80 dark:bg-zinc-900/60 font-bold',
                      indent: 'pl-8',
                      fontStyle: 'text-amber-900 dark:text-amber-300 font-bold text-xs',
                      kodeColor: 'text-amber-700 dark:text-amber-400 font-bold text-[11px]',
                      badge: item.isIKU ? 'IKU RENSTRA' : 'IND. SASARAN',
                    },
                    program: {
                      rowBg: 'bg-zinc-100/90 dark:bg-zinc-800/70 font-extrabold',
                      indent: 'pl-9',
                      fontStyle: 'text-zinc-950 dark:text-zinc-50 font-extrabold text-sm',
                      kodeColor: 'text-amber-700 dark:text-amber-400 font-extrabold',
                    },
                    indikator_program: {
                      rowBg: 'bg-zinc-50/60 dark:bg-zinc-900/40 font-bold',
                      indent: 'pl-11',
                      fontStyle: 'text-amber-900 dark:text-amber-300 font-bold text-xs',
                      kodeColor: 'text-amber-800 dark:text-amber-300 font-bold text-[11px]',
                      badge: 'INDIKATOR',
                    },
                    kegiatan: {
                      rowBg: 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40',
                      indent: 'pl-12',
                      fontStyle: 'text-zinc-900 dark:text-zinc-100 font-bold text-xs',
                      kodeColor: 'text-zinc-800 dark:text-zinc-200',
                    },
                    subkegiatan: {
                      rowBg: 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40',
                      indent: 'pl-14',
                      fontStyle: 'text-zinc-800 dark:text-zinc-200 text-xs font-medium',
                      kodeColor: 'text-zinc-800 dark:text-zinc-200',
                    },
                  };

                  const st = levelStyleMap[item.level] || levelStyleMap.subkegiatan;
                  const isIndikatorRow = isIndikatorProg || isIndikatorTujuan || isIndikatorSasaran;
                  const hasChildren = !isSub;

                  return (
                    <tr key={item.id} className={`${st.rowBg} transition-colors group`}>
                      {/* Column 1: Kode */}
                      <td className="py-2.5 px-3 font-mono font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap sm:sticky sm:left-0 bg-white dark:bg-zinc-900 group-hover:bg-zinc-50 dark:group-hover:bg-zinc-800/40 z-10">
                        <div className="flex items-center gap-1.5">
                          {hasChildren ? (
                            <button
                              type="button"
                              onClick={() => toggleCollapse(item.kode)}
                              aria-expanded={!isCollapsed}
                              className="min-w-8 min-h-8 inline-flex items-center justify-center rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200"
                            >
                              {isCollapsed ? (
                                <ChevronRight className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="w-4 h-4" aria-hidden="true" />
                              )}
                            </button>
                          ) : (
                            <span className="w-8 inline-block shrink-0" aria-hidden="true" />
                          )}
                          <span className={st.kodeColor}>
                            {item.kode}
                          </span>
                        </div>
                      </td>

                      {/* Column 2: Nomenklatur */}
                      <td className={`py-2.5 px-3 ${st.indent} sm:sticky sm:left-36 bg-white dark:bg-zinc-900 group-hover:bg-zinc-50 dark:group-hover:bg-zinc-800/40 z-10`}>
                        <div className={st.fontStyle}>
                          {st.badge && (
                            <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-400 mr-1.5 font-mono">
                              [{st.badge}]:
                            </span>
                          )}
                          {isTujuan || isSasaran || isProgram || isKegiatan || isSub || isIndikatorRow
                            ? item.nama
                            : item.nama}
                        </div>
                        {item.outcomeOutput && !isIndikatorRow && (
                          <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5 line-clamp-1 font-medium">
                            {item.outcomeOutput}
                          </div>
                        )}
                      </td>

                      {/* Column 3: Indikator */}
                      <td className="py-2.5 px-3 text-zinc-700 dark:text-zinc-300 max-w-xs font-medium">
                        <div className="line-clamp-2">{item.indikator}</div>
                      </td>

                      {/* Column 4: Satuan */}
                      <td className="py-2.5 px-2 text-center text-zinc-700 dark:text-zinc-300 whitespace-nowrap font-medium">
                        {item.satuan}
                      </td>

                      {/* Column 5 & 6: Baseline 2024 & Baseline 2025 (Tanpa Pagu) */}
                      <td className="py-2.5 px-2 text-center font-mono font-bold text-zinc-700 dark:text-zinc-300 bg-stone-50/80 dark:bg-zinc-800/30 whitespace-nowrap">
                        {item.baseline2024 ?? '-'}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono font-bold text-zinc-700 dark:text-zinc-300 bg-stone-50/80 dark:bg-zinc-800/30 border-r border-zinc-200 dark:border-zinc-700 whitespace-nowrap">
                        {item.targets[baselineYear] ?? '-'}
                      </td>

                      {planYears.map((yr) => {
                        const tgt = item.targets[yr];
                        const pagu = item.pagu[yr];
                        const isCurrent = selectedYear === yr;

                        return (
                          <td
                            key={yr}
                            className={`py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                              isCurrent ? 'bg-amber-50/50 dark:bg-amber-950/20' : ''
                            }`}
                          >
                            <div className="font-extrabold text-zinc-900 dark:text-zinc-100">
                              {pagu > 0 ? formatRupiah(pagu) : '-'}
                            </div>
                            <div className="text-[11px] text-zinc-600 dark:text-zinc-400 font-medium">
                              Tgt: {tgt ?? '-'}
                            </div>
                          </td>
                        );
                      })}

                      {/* Column 12: Aksi (Edit untuk Program, Indikator Program, Kegiatan, dan Subkegiatan) */}
                      <td className="py-2 px-2 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleEditRow(item.level, item.kode, item.parentKode)}
                          title={
                            isSub
                              ? 'Edit Target & Pagu Subkegiatan'
                              : isKegiatan
                              ? 'Edit Target Kegiatan'
                              : 'Edit Target Program'
                          }
                          className="min-w-8 min-h-8 inline-flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:text-amber-600 dark:hover:text-amber-400 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <Edit3 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
