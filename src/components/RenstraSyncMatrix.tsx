import React from 'react';
import { DatabaseState, RenjaItem, RenstraItem } from '../types/database';
import { checkRenstraSync, formatRupiah, formatRupiahJuta } from '../utils/database';
import { CheckCircle2, AlertCircle, RefreshCw, GitMerge, FileText } from 'lucide-react';

interface RenstraSyncMatrixProps {
  state: DatabaseState;
  onSyncAllWithRenstra: () => void;
  setActiveTahun: (year: number) => void;
}

export const RenstraSyncMatrix: React.FC<RenstraSyncMatrixProps> = ({
  state,
  onSyncAllWithRenstra,
  setActiveTahun,
}) => {
  const { renstraItems, renjaItems, activeTahun, viewMode } = state;
  const syncResults = checkRenstraSync(renjaItems, renstraItems, activeTahun);

  // Multi-year trajectory summary for 2025-2030
  const years = [2025, 2026, 2027, 2028, 2029, 2030] as const;
  const urusanRenstra = renstraItems.filter((i) => i.level === 'urusan');

  const multiYearTotals = years.map((yr) => {
    const totalPagu = urusanRenstra.reduce((acc, curr) => {
      const proj = curr.projections[yr];
      return acc + (proj?.pagu || 0);
    }, 0);
    return {
      year: yr,
      totalPagu,
      active: yr === activeTahun,
    };
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
              <span>Siklus Perencanaan Daerah</span>
              <span aria-hidden="true">·</span>
              <span>Renstra 5 Tahunan (2025-2030) vs Renja Tahunan ({activeTahun})</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Matriks Penyelarasan & Sinkronisasi Proyeksi Jangka Panjang
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Memastikan seluruh pagu dan tolok ukur kinerja dalam dokumen Renja selaras dengan proyeksi pagu indikatif Renstra.
            </p>
          </div>

          <button
            onClick={onSyncAllWithRenstra}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg shadow-xs transition-colors shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sinkronkan Ulang Renja ke Renstra</span>
          </button>
        </div>
      </div>

      {/* Multi-Year Trajectory Cards */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
          <GitMerge className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          Proyeksi Pagu Indikatif Renstra SKPD Periode 2025 - 2030
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {multiYearTotals.map((my) => (
            <button
              key={my.year}
              onClick={() => setActiveTahun(my.year)}
              className={`text-left p-3 rounded-lg border transition-all ${
                my.active
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 dark:border-emerald-500 shadow-xs ring-1 ring-emerald-500'
                  : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center justify-between text-xs mb-1">
                <span className={`font-semibold ${my.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'}`}>
                  Tahun {my.year}
                </span>
                {my.active && (
                  <span className="text-[10px] bg-emerald-600 text-white px-1.5 py-0.2 rounded font-medium">
                    Aktif
                  </span>
                )}
              </div>
              <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatRupiahJuta(my.totalPagu)}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                {formatRupiah(my.totalPagu)}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Sync Matrix Table for Current Year */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Daftar Uji Keselarasan Nomenklatur Tahun {activeTahun}
          </h3>
          <span className="text-xs text-slate-500 font-mono">
            {syncResults.filter((s) => s.selarasPenetapan).length} / {syncResults.length} Subkegiatan Selaras Penuh
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                <th className="py-3 px-3 font-semibold w-32">Kode Rekening</th>
                <th className="py-3 px-3 font-semibold min-w-64">Nama Program / Kegiatan / Subkegiatan</th>
                <th className="py-3 px-3 font-semibold text-right w-32">Pagu Renstra {activeTahun}</th>
                <th className="py-3 px-3 font-semibold text-right w-32">Renja Penetapan</th>
                <th className="py-3 px-3 font-semibold text-right w-32">Renja Perubahan</th>
                <th className="py-3 px-3 font-semibold text-right w-28">Deviasi Penetapan</th>
                <th className="py-3 px-3 font-semibold text-center w-28">Status Keselarasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {syncResults.map((item) => {
                const isAligned = item.selarasPenetapan;
                return (
                  <tr key={item.kode} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {item.kode}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">
                      {item.nama}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatRupiah(item.paguRenstra)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap font-medium">
                      {formatRupiah(item.paguRenjaPenetapan)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatRupiah(item.paguRenjaPerubahan)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {item.selisihPaguPenetapan === 0 ? (
                        <span className="text-slate-400">Rp 0</span>
                      ) : (
                        <span className="text-amber-700 dark:text-amber-400 font-medium">
                          {formatRupiah(item.selisihPaguPenetapan)}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      {isAligned ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Selaras
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                          <AlertCircle className="w-3.5 h-3.5" />
                          Pergeseran
                        </span>
                      )}
                    </td>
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
