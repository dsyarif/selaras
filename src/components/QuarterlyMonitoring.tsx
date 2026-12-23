import React, { useState } from 'react';
import { DatabaseState, RenjaItem, StatusKinerjaPermendagri } from '../types/database';
import { formatRupiah, formatRupiahJuta } from '../utils/database';
import {
  Calendar,
  AlertTriangle,
  CheckCircle,
  HelpCircle,
  TrendingUp,
  Edit3,
  Filter,
  Check,
} from 'lucide-react';

interface QuarterlyMonitoringProps {
  state: DatabaseState;
  activeTW: 'tw1' | 'tw2' | 'tw3' | 'tw4';
  setActiveTW: (tw: 'tw1' | 'tw2' | 'tw3' | 'tw4') => void;
  onEditRealization: (item: RenjaItem) => void;
}

export const QuarterlyMonitoring: React.FC<QuarterlyMonitoringProps> = ({
  state,
  activeTW,
  setActiveTW,
  onEditRealization,
}) => {
  const { renjaItems, activeTahun, viewMode } = state;
  const [filterProblemOnly, setFilterProblemOnly] = useState(false);
  const [levelFilter, setLevelFilter] = useState<'all' | 'subkegiatan' | 'kegiatan' | 'program'>('subkegiatan');

  const twLabels: Record<'tw1' | 'tw2' | 'tw3' | 'tw4', string> = {
    tw1: 'Triwulan I (Jan - Mar)',
    tw2: 'Triwulan II (Apr - Jun)',
    tw3: 'Triwulan III (Jul - Sep)',
    tw4: 'Triwulan IV (Okt - Des)',
  };

  const getStatusBadge = (status: StatusKinerjaPermendagri) => {
    switch (status) {
      case 'Sangat Tinggi':
        return 'text-emerald-700 dark:text-emerald-400 font-semibold';
      case 'Tinggi':
        return 'text-teal-700 dark:text-teal-400 font-medium';
      case 'Sedang':
        return 'text-amber-700 dark:text-amber-400 font-medium';
      case 'Rendah':
      case 'Sangat Rendah':
        return 'text-rose-700 dark:text-rose-400 font-semibold';
    }
  };

  const filteredItems = renjaItems.filter((item) => {
    if (levelFilter !== 'all' && item.level !== levelFilter) return false;
    if (filterProblemOnly) {
      const q = item.triwulan[activeTW];
      return q.deviasiKeuangan < -5 || q.deviasiFisik < -5 || q.statusKinerja === 'Rendah' || q.statusKinerja === 'Sangat Rendah';
    }
    return true;
  });

  // Calculate summary for active quarter
  const subkegs = renjaItems.filter((i) => i.level === 'subkegiatan');
  const avgFisikKum = Number((subkegs.reduce((a, b) => a + b.triwulan[activeTW].realisasiFisikKumulatif, 0) / (subkegs.length || 1)).toFixed(2));
  const avgTargetFisikKum = Number((subkegs.reduce((a, b) => a + b.triwulan[activeTW].targetFisikKumulatif, 0) / (subkegs.length || 1)).toFixed(2));
  
  const totalPagu = renjaItems.filter((i) => i.level === 'urusan').reduce((a, b) => a + (viewMode === 'penetapan' ? b.paguPenetapan : b.paguPerubahan), 0);
  const totalRealKeu = renjaItems.filter((i) => i.level === 'urusan').reduce((a, b) => a + b.triwulan[activeTW].realisasiKeuanganKumulatif, 0);
  const persenSerap = totalPagu > 0 ? Number(((totalRealKeu / totalPagu) * 100).toFixed(2)) : 0;

  return (
    <div className="space-y-4">
      {/* Quarter Tab Selector and Summary Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
              <span>Formulir Pengendalian Renja (Permendagri No. 86/2017)</span>
              <span aria-hidden="true">·</span>
              <span>Tahun Anggaran {activeTahun}</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Pemantauan Real-Time Target Fisik & Penyerapan Anggaran
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Klik &quot;Update Realisasi&quot; pada subkegiatan untuk memperbarui laporan triwulanan secara langsung.
            </p>
          </div>

          {/* Quarter Switcher */}
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-lg shrink-0">
            {(['tw1', 'tw2', 'tw3', 'tw4'] as const).map((tw) => (
              <button
                key={tw}
                onClick={() => setActiveTW(tw)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 ${
                  activeTW === tw
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tw.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Quarter Status Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div>
            <span className="text-slate-500 dark:text-slate-400 block font-medium">Periode Aktif</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">{twLabels[activeTW]}</span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block font-medium">Realisasi Keuangan Kumulatif</span>
            <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
              {persenSerap}% ({formatRupiahJuta(totalRealKeu)})
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block font-medium">Capaian Fisik Kumulatif</span>
            <span className="font-mono tabular-nums font-bold text-sky-700 dark:text-sky-400">
              {avgFisikKum}% <span className="text-slate-400 font-normal">/ target {avgTargetFisikKum}%</span>
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block font-medium">Deviasi Kinerja Gabungan</span>
            <span className={`font-mono tabular-nums font-bold ${(persenSerap - avgTargetFisikKum) >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
              {(persenSerap - avgTargetFisikKum) >= 0 ? '+' : ''}{(persenSerap - avgTargetFisikKum).toFixed(2)}%
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Problem Toggles */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Tingkat Data:</span>
          {(['subkegiatan', 'kegiatan', 'program', 'all'] as const).map((lvl) => (
            <button
              key={lvl}
              onClick={() => setLevelFilter(lvl)}
              className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors ${
                levelFilter === lvl
                  ? 'bg-slate-900 text-white dark:bg-slate-700'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {lvl === 'all' ? 'Semua' : lvl.charAt(0).toUpperCase() + lvl.slice(1)}
            </button>
          ))}
        </div>

        <button
          onClick={() => setFilterProblemOnly(!filterProblemOnly)}
          className={`px-3 py-1 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 ${
            filterProblemOnly
              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300'
              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
          <span>Hanya Tampilkan Deviasi Negatif / Kendala</span>
        </button>
      </div>

      {/* Detailed Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                <th className="py-3 px-3 font-semibold w-32">Kode Rekening</th>
                <th className="py-3 px-3 font-semibold min-w-64">Program / Kegiatan / Subkegiatan</th>
                <th className="py-3 px-3 font-semibold text-right w-28">Pagu ({viewMode})</th>
                <th className="py-3 px-3 font-semibold text-center w-28">Fisik Target (Kum)</th>
                <th className="py-3 px-3 font-semibold text-center w-28">Fisik Real (Kum)</th>
                <th className="py-3 px-3 font-semibold text-right w-32">Keu Real (Kum)</th>
                <th className="py-3 px-3 font-semibold text-center w-24">Serapan Keu</th>
                <th className="py-3 px-3 font-semibold text-center w-24">Deviasi Fisik</th>
                <th className="py-3 px-3 font-semibold text-center w-28">Predikat Kinerja</th>
                <th className="py-3 px-3 font-semibold text-center w-20">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredItems.map((item) => {
                const isSub = item.level === 'subkegiatan';
                const pagu = viewMode === 'penetapan' ? item.paguPenetapan : item.paguPerubahan;
                const twData = item.triwulan[activeTW];

                return (
                  <tr
                    key={item.kode}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors ${
                      item.level === 'program'
                        ? 'bg-slate-50/40 dark:bg-slate-800/20 font-medium'
                        : item.level === 'kegiatan'
                        ? 'font-medium'
                        : ''
                    }`}
                  >
                    <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {item.kode}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="text-slate-800 dark:text-slate-200 font-medium">
                        {item.nama}
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500">
                        Tolok ukur: {item.indikator} ({item.satuan})
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {formatRupiah(pagu)}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {twData.targetFisikKumulatif}%
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-400 whitespace-nowrap">
                      {twData.realisasiFisikKumulatif}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {formatRupiah(twData.realisasiKeuanganKumulatif)}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {twData.persenPenyerapanKeuangan}%
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={
                          twData.deviasiFisik >= 0
                            ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                            : 'text-rose-700 dark:text-rose-400 font-semibold'
                        }
                      >
                        {twData.deviasiFisik >= 0 ? '+' : ''}
                        {twData.deviasiFisik}%
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      <span className={getStatusBadge(twData.statusKinerja)}>
                        {twData.statusKinerja}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      {isSub ? (
                        <button
                          onClick={() => onEditRealization(item)}
                          className="px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded transition-colors inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Input</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400 dark:text-slate-600">Auto</span>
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
