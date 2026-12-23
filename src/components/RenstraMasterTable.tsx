import React, { useState, useMemo } from 'react';
import { RenstraItem } from '../types/database';
import { formatRupiah, formatRupiahJuta } from '../utils/database';
import {
  FileText,
  ChevronRight,
  ChevronDown,
  Search,
  Calendar,
  Layers,
  ArrowRight,
} from 'lucide-react';

interface RenstraMasterTableProps {
  renstraItems: RenstraItem[];
  activeTahun: number;
  onSelectYearForRenja: (year: number) => void;
}

export const RenstraMasterTable: React.FC<RenstraMasterTableProps> = ({
  renstraItems,
  activeTahun,
  onSelectYearForRenja,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedKodes, setCollapsedKodes] = useState<Set<string>>(new Set());

  const years = [2025, 2026, 2027, 2028, 2029, 2030] as const;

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
    const parentKodes = renstraItems
      .filter((i) => i.level !== 'subkegiatan')
      .map((i) => i.kode);
    setCollapsedKodes(new Set(parentKodes));
  };

  // Filter items
  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return renstraItems;
    const q = searchQuery.toLowerCase();
    return renstraItems.filter(
      (item) =>
        item.kode.toLowerCase().includes(q) ||
        item.nama.toLowerCase().includes(q) ||
        item.indikator.toLowerCase().includes(q) ||
        item.outcomeOutput.toLowerCase().includes(q)
    );
  }, [renstraItems, searchQuery]);

  // Determine row visibility
  const visibleItems = useMemo(() => {
    if (searchQuery.trim()) return filteredItems;
    return filteredItems.filter((item) => {
      if (item.level === 'urusan') return true;
      if (item.level === 'program') return !collapsedKodes.has(item.parentKode || '');
      if (item.level === 'kegiatan') {
        const prog = renstraItems.find((p) => p.kode === item.parentKode);
        if (collapsedKodes.has(item.parentKode || '')) return false;
        if (prog && collapsedKodes.has(prog.parentKode || '')) return false;
        return true;
      }
      if (item.level === 'subkegiatan') {
        const keg = renstraItems.find((k) => k.kode === item.parentKode);
        if (collapsedKodes.has(item.parentKode || '')) return false;
        if (keg) {
          if (collapsedKodes.has(keg.parentKode || '')) return false;
          const prog = renstraItems.find((p) => p.kode === keg.parentKode);
          if (prog && collapsedKodes.has(prog.parentKode || '')) return false;
        }
        return true;
      }
      return true;
    });
  }, [filteredItems, collapsedKodes, searchQuery, renstraItems]);

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
              <span>Dokumen Induk Master Perencanaan Jangka Menengah</span>
              <span aria-hidden="true">·</span>
              <span>Periode 2025–2030</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
              <FileText className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              Tabel Master Dokumen Renstra SKPD
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-3xl">
              Data acuan strategis murni sesuai lampiran dokumen resmi. Renstra menjadi pedoman utama (&quot;acuan pertama&quot;) yang diturunkan menjadi target dan pagu penetapan pada dokumen Renja setiap tahunnya.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onSelectYearForRenja(activeTahun)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg shadow-xs transition-colors"
            >
              <span>Buka Renja Tahun {activeTahun}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Multi-Year Pagu Strip */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {years.map((yr) => {
            const totalYearPagu = renstraItems
              .filter((i) => i.level === 'urusan')
              .reduce((acc, curr) => acc + (curr.projections[yr]?.pagu || 0), 0);

            const isCurrent = yr === activeTahun;
            return (
              <div
                key={yr}
                onClick={() => onSelectYearForRenja(yr)}
                className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                  isCurrent
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500'
                    : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-0.5">
                  <span className={`font-semibold ${isCurrent ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'}`}>
                    Pagu {yr}
                  </span>
                  {isCurrent && (
                    <span className="text-[10px] bg-emerald-700 text-white px-1.5 py-0.2 rounded font-medium">
                      Aktif
                    </span>
                  )}
                </div>
                <div className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatRupiahJuta(totalYearPagu)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filter and Expand Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            onClick={expandAll}
            className="px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors"
          >
            Buka Semua Rincian
          </button>
          <button
            onClick={collapseAll}
            className="px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors"
          >
            Tutup Semua
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Cari nomenklatur Renstra..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden transition-colors"
          />
        </div>
      </div>

      {/* Main Renstra Multi-Year Matrix Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                <th className="py-3 px-3 font-semibold w-28 sticky left-0 bg-slate-50 dark:bg-slate-800 z-10">
                  Kode
                </th>
                <th className="py-3 px-3 font-semibold min-w-64 sticky left-28 bg-slate-50 dark:bg-slate-800 z-10">
                  Bidang Urusan / Program / Kegiatan / Subkegiatan
                </th>
                <th className="py-3 px-3 font-semibold min-w-56">Outcome / Output</th>
                <th className="py-3 px-3 font-semibold min-w-56">Indikator Kinerja</th>
                <th className="py-3 px-2 font-semibold text-center w-16">Satuan</th>
                <th className="py-3 px-2 font-semibold text-center w-20 bg-slate-100/60 dark:bg-slate-800/40">
                  Baseline 2024
                </th>
                {years.map((yr) => (
                  <th
                    key={yr}
                    className={`py-3 px-3 font-semibold text-right min-w-36 ${
                      yr === activeTahun
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-x border-emerald-200 dark:border-emerald-900'
                        : ''
                    }`}
                  >
                    Target & Pagu {yr}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {visibleItems.map((item) => {
                const isUrusan = item.level === 'urusan';
                const isProgram = item.level === 'program';
                const isKegiatan = item.level === 'kegiatan';
                const isSub = item.level === 'subkegiatan';
                const isCollapsed = collapsedKodes.has(item.kode);

                let rowBg = 'hover:bg-slate-50 dark:hover:bg-slate-800/30';
                let indent = 'pl-3';
                let fontStyle = 'text-slate-800 dark:text-slate-200';

                if (isUrusan) {
                  rowBg = 'bg-slate-100/70 dark:bg-slate-800/80 font-bold';
                  fontStyle = 'text-slate-900 dark:text-white font-bold text-[13px]';
                } else if (isProgram) {
                  rowBg = 'bg-slate-50/60 dark:bg-slate-800/40 font-semibold';
                  indent = 'pl-6';
                  fontStyle = 'text-slate-900 dark:text-slate-100 font-semibold text-xs';
                } else if (isKegiatan) {
                  indent = 'pl-9';
                  fontStyle = 'text-slate-800 dark:text-slate-200 font-medium text-xs';
                } else if (isSub) {
                  indent = 'pl-12';
                  fontStyle = 'text-slate-700 dark:text-slate-300 text-xs';
                }

                const hasChildren = !isSub;

                return (
                  <tr key={item.kode} className={`${rowBg} transition-colors group`}>
                    {/* Kode */}
                    <td className="py-2.5 px-3 font-mono font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap sticky left-0 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/40 z-10">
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

                    {/* Uraian */}
                    <td className={`py-2.5 px-3 ${indent} sticky left-28 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/40 z-10`}>
                      <div className={fontStyle}>{item.nama}</div>
                    </td>

                    {/* Outcome / Output */}
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 max-w-xs">
                      {item.outcomeOutput}
                    </td>

                    {/* Indikator */}
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 max-w-xs">
                      {item.indikator}
                    </td>

                    {/* Satuan */}
                    <td className="py-2.5 px-2 text-center text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {item.satuan}
                    </td>

                    {/* Baseline 2024 */}
                    <td className="py-2.5 px-2 text-center font-mono font-medium text-slate-700 dark:text-slate-300 bg-slate-50/50 dark:bg-slate-800/20 whitespace-nowrap">
                      {item.baseline2024.target}
                    </td>

                    {/* Projections 2025-2030 */}
                    {years.map((yr) => {
                      const proj = item.projections[yr];
                      const isYearActive = yr === activeTahun;
                      return (
                        <td
                          key={yr}
                          className={`py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                            isYearActive
                              ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-x border-emerald-200/50 dark:border-emerald-900/50'
                              : ''
                          }`}
                        >
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {proj?.pagu ? formatRupiah(proj.pagu) : '-'}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Tgt: {proj?.target ?? '-'}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
