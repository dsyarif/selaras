import React, { useState, useMemo } from 'react';
import { DatabaseState, RenjaItem } from '../types/database';
import { formatRupiah } from '../utils/database';
import {
  ChevronRight,
  ChevronDown,
  ChevronsUpDown,
  Edit3,
  Calendar,
  Layers,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
} from 'lucide-react';

interface RenjaTableProps {
  state: DatabaseState;
  searchQuery: string;
  selectedUrusan: string;
  onEditItem: (item: RenjaItem) => void;
  onSelectForMonitoring: (item: RenjaItem) => void;
}

export const RenjaTable: React.FC<RenjaTableProps> = ({
  state,
  searchQuery,
  selectedUrusan,
  onEditItem,
  onSelectForMonitoring,
}) => {
  const { renjaItems, activeTahun, viewMode } = state;
  const [collapsedKodes, setCollapsedKodes] = useState<Set<string>>(new Set());

  // Toggle collapse for parent nodes
  const toggleCollapse = (kode: string) => {
    setCollapsedKodes((prev) => {
      const next = new Set(prev);
      if (next.has(kode)) {
        next.delete(kode);
      } else {
        next.add(kode);
      }
      return next;
    });
  };

  const expandAll = () => setCollapsedKodes(new Set());
  const collapseAll = () => {
    const parentKodes = renjaItems
      .filter((i) => i.level !== 'subkegiatan')
      .map((i) => i.kode);
    setCollapsedKodes(new Set(parentKodes));
  };

  // Filter items
  const filteredItems = useMemo(() => {
    return renjaItems.filter((item) => {
      // Urusan filter
      if (selectedUrusan !== 'all') {
        const matchesUrusan =
          item.kode === selectedUrusan ||
          (item.parentKode && item.parentKode.startsWith(selectedUrusan)) ||
          item.kode.startsWith(selectedUrusan);
        if (!matchesUrusan) return false;
      }

      // Search query filter
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.kode.toLowerCase().includes(q) ||
        item.nama.toLowerCase().includes(q) ||
        item.indikator.toLowerCase().includes(q) ||
        item.outcomeOutput.toLowerCase().includes(q)
      );
    });
  }, [renjaItems, selectedUrusan, searchQuery]);

  // Determine visibility based on collapsed parent nodes
  const visibleItems = useMemo(() => {
    // If user is searching, show all matching rows without collapse hiding
    if (searchQuery.trim()) return filteredItems;

    return filteredItems.filter((item) => {
      if (item.level === 'urusan') return true;
      if (item.level === 'program') {
        return !collapsedKodes.has(item.parentKode || '');
      }
      if (item.level === 'kegiatan') {
        const prog = renjaItems.find((p) => p.kode === item.parentKode);
        if (collapsedKodes.has(item.parentKode || '')) return false;
        if (prog && collapsedKodes.has(prog.parentKode || '')) return false;
        return true;
      }
      if (item.level === 'subkegiatan') {
        const keg = renjaItems.find((k) => k.kode === item.parentKode);
        if (collapsedKodes.has(item.parentKode || '')) return false;
        if (keg) {
          if (collapsedKodes.has(keg.parentKode || '')) return false;
          const prog = renjaItems.find((p) => p.kode === keg.parentKode);
          if (prog && collapsedKodes.has(prog.parentKode || '')) return false;
        }
        return true;
      }
      return true;
    });
  }, [filteredItems, collapsedKodes, searchQuery, renjaItems]);

  return (
    <div className="space-y-4">
      {/* Table Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Matriks Dokumen Rencana Kerja (Renja) SKPD Tahun {activeTahun}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Penyelarasan target fisik dan pagu belanja berjenjang. Pagu disematkan murni pada <strong>Subkegiatan</strong>; untuk Kegiatan, Program, dan Urusan diakumulasikan otomatis.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={expandAll}
            className="px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors"
          >
            Buka Semua
          </button>
          <button
            onClick={collapseAll}
            className="px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors"
          >
            Tutup Semua
          </button>
        </div>
      </div>

      {/* Main Table Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                <th className="py-3 px-3 font-semibold w-36">Kode Rekening</th>
                <th className="py-3 px-3 font-semibold min-w-72">Uraian Nomenklatur Perencanaan</th>
                <th className="py-3 px-3 font-semibold min-w-64">Indikator Kinerja & Satuan</th>
                <th className="py-3 px-3 font-semibold text-center w-28">Target ({viewMode})</th>
                <th className="py-3 px-3 font-semibold text-right w-40">Pagu Penetapan</th>
                <th className="py-3 px-3 font-semibold text-right w-40">Pagu Perubahan</th>
                <th className="py-3 px-3 font-semibold text-right w-32">Selisih (Pergeseran)</th>
                <th className="py-3 px-3 font-semibold text-center w-24">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {visibleItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400 dark:text-slate-500">
                    <Search className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                    Tidak ada nomenklatur yang sesuai dengan filter atau kata kunci &quot;{searchQuery}&quot;.
                  </td>
                </tr>
              ) : (
                visibleItems.map((item) => {
                  const isUrusan = item.level === 'urusan';
                  const isProgram = item.level === 'program';
                  const isKegiatan = item.level === 'kegiatan';
                  const isSub = item.level === 'subkegiatan';
                  const isCollapsed = collapsedKodes.has(item.kode);

                  // Indentation & Styling according to hierarchy level
                  let rowBg = 'hover:bg-slate-50 dark:hover:bg-slate-800/30';
                  let paddingLeft = 'pl-3';
                  let fontStyle = 'text-slate-800 dark:text-slate-200';

                  if (isUrusan) {
                    rowBg = 'bg-slate-100/70 dark:bg-slate-800/80 font-bold';
                    paddingLeft = 'pl-3';
                    fontStyle = 'text-slate-900 dark:text-white font-bold text-[13px]';
                  } else if (isProgram) {
                    rowBg = 'bg-slate-50/50 dark:bg-slate-800/40 font-semibold';
                    paddingLeft = 'pl-6';
                    fontStyle = 'text-slate-900 dark:text-slate-100 font-semibold text-xs';
                  } else if (isKegiatan) {
                    paddingLeft = 'pl-9';
                    fontStyle = 'text-slate-800 dark:text-slate-200 font-medium text-xs';
                  } else if (isSub) {
                    paddingLeft = 'pl-12';
                    fontStyle = 'text-slate-700 dark:text-slate-300 text-xs';
                  }

                  const activeTarget = viewMode === 'penetapan' ? item.targetPenetapan : item.targetPerubahan;
                  const hasChildren = !isSub;

                  return (
                    <tr key={item.kode} className={`${rowBg} transition-colors group`}>
                      {/* Column 1: Kode */}
                      <td className="py-2.5 px-3 font-mono font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {hasChildren ? (
                            <button
                              onClick={() => toggleCollapse(item.kode)}
                              className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 transition-colors"
                              aria-label={isCollapsed ? 'Buka rincian' : 'Tutup rincian'}
                            >
                              {isCollapsed ? (
                                <ChevronRight className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          ) : (
                            <span className="w-4 inline-block" />
                          )}
                          <span>{item.kode}</span>
                        </div>
                      </td>

                      {/* Column 2: Uraian */}
                      <td className={`py-2.5 px-3 ${paddingLeft}`}>
                        <div className={fontStyle}>{item.nama}</div>
                        {item.outcomeOutput && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                            {item.outcomeOutput}
                          </div>
                        )}
                      </td>

                      {/* Column 3: Indikator & Satuan */}
                      <td className="py-2.5 px-3">
                        <div className="text-slate-700 dark:text-slate-300">{item.indikator}</div>
                        <div className="text-[11px] text-slate-400 dark:text-slate-500">
                          Satuan: {item.satuan}
                        </div>
                      </td>

                      {/* Column 4: Target */}
                      <td className="py-2.5 px-3 text-center font-mono font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {activeTarget}
                      </td>

                      {/* Column 5: Pagu Penetapan */}
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {item.isPaguAccumulated && (
                            <span
                              className="text-[10px] font-sans text-slate-400 dark:text-slate-500 font-normal tracking-tight"
                              title="Pagu hasil akumulasi otomatis dari subkegiatan di bawahnya"
                            >
                              [Akumulasi]
                            </span>
                          )}
                          <span>{formatRupiah(item.paguPenetapan)}</span>
                        </div>
                      </td>

                      {/* Column 6: Pagu Perubahan */}
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 font-medium whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {item.isPaguAccumulated && (
                            <span
                              className="text-[10px] font-sans text-slate-400 dark:text-slate-500 font-normal tracking-tight"
                              title="Pagu hasil akumulasi otomatis dari subkegiatan di bawahnya"
                            >
                              [Akumulasi]
                            </span>
                          )}
                          <span>{formatRupiah(item.paguPerubahan)}</span>
                        </div>
                      </td>

                      {/* Column 7: Selisih Delta */}
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {item.deltaPagu === 0 ? (
                          <span className="text-slate-400 dark:text-slate-600 flex items-center justify-end gap-1">
                            <Minus className="w-3 h-3" /> Rp 0
                          </span>
                        ) : item.deltaPagu > 0 ? (
                          <span className="text-emerald-700 dark:text-emerald-400 flex items-center justify-end gap-0.5 font-medium">
                            <ArrowUpRight className="w-3 h-3" />
                            +{formatRupiah(item.deltaPagu)}
                          </span>
                        ) : (
                          <span className="text-amber-700 dark:text-amber-400 flex items-center justify-end gap-0.5 font-medium">
                            <ArrowDownRight className="w-3 h-3" />
                            {formatRupiah(item.deltaPagu)}
                          </span>
                        )}
                      </td>

                      {/* Column 8: Aksi */}
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => onSelectForMonitoring(item)}
                            title="Buka Pemantauan Triwulanan"
                            className="p-1 text-slate-500 hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-400 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                          </button>
                          {isSub && (
                            <button
                              onClick={() => onEditItem(item)}
                              title="Edit Target & Pagu Subkegiatan"
                              className="p-1 text-slate-500 hover:text-sky-600 dark:text-slate-400 dark:hover:text-sky-400 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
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
    </div>
  );
};
