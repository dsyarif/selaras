import React from 'react';
import { Search, Layers, Calendar, Filter } from 'lucide-react';

interface ToolbarProps {
  activeTahun: number;
  setActiveTahun: (year: number) => void;
  viewMode: 'penetapan' | 'perubahan';
  setViewMode: (mode: 'penetapan' | 'perubahan') => void;
  activeTW: 'tw1' | 'tw2' | 'tw3' | 'tw4';
  setActiveTW: (tw: 'tw1' | 'tw2' | 'tw3' | 'tw4') => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedUrusan: string;
  setSelectedUrusan: (u: string) => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  activeTahun,
  setActiveTahun,
  viewMode,
  setViewMode,
  activeTW,
  setActiveTW,
  searchQuery,
  setSearchQuery,
  selectedUrusan,
  setSelectedUrusan,
}) => {
  const years = [2025, 2026, 2027, 2028, 2029, 2030];

  return (
    <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-3 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        {/* Left Section: Year Selector & Pagu Mode */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Year selector segmented control */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 px-2 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              Tahun:
            </span>
            {years.map((yr) => (
              <button
                key={yr}
                onClick={() => setActiveTahun(yr)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 ${
                  activeTahun === yr
                    ? 'bg-white dark:bg-slate-700 text-emerald-800 dark:text-emerald-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          {/* Penetapan vs Perubahan Segmented Switch */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 px-2 flex items-center gap-1">
              <Layers className="w-3.5 h-3.5" />
              Pagu:
            </span>
            <button
              onClick={() => setViewMode('penetapan')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
                viewMode === 'penetapan'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Penetapan (Murni)
            </button>
            <button
              onClick={() => setViewMode('perubahan')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
                viewMode === 'perubahan'
                  ? 'bg-amber-600 text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Perubahan (PAK)
            </button>
          </div>
        </div>

        {/* Right Section: Active Quarter & Search/Filter */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Quarter switch */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 px-2">
              Triwulan:
            </span>
            {(['tw1', 'tw2', 'tw3', 'tw4'] as const).map((tw, idx) => {
              const label = `TW ${['I', 'II', 'III', 'IV'][idx]}`;
              return (
                <button
                  key={tw}
                  onClick={() => setActiveTW(tw)}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
                    activeTW === tw
                      ? 'bg-emerald-700 text-white shadow-xs font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Filter Urusan Dropdown */}
          <div className="relative">
            <select
              value={selectedUrusan}
              onChange={(e) => setSelectedUrusan(e.target.value)}
              className="text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-none rounded-lg px-2.5 py-2 focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">Semua Urusan (3)</option>
              <option value="5.03">Penunjang Urusan Pemda (5.03)</option>
              <option value="5.03-KPG">Urusan Kepegawaian (05.03)</option>
              <option value="5.04-DIK">Urusan Diklat / SDM (05.04)</option>
            </select>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari program / kegiatan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden transition-colors"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
