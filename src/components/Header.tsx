import React from 'react';
import { Database, FileSpreadsheet, Moon, Sun, RefreshCw } from 'lucide-react';

interface HeaderProps {
  activeTab: 'executive' | 'renstra-master' | 'renja' | 'monitoring' | 'sync' | 'database';
  setActiveTab: (tab: 'executive' | 'renstra-master' | 'renja' | 'monitoring' | 'sync' | 'database') => void;
  isDark: boolean;
  setIsDark: (dark: boolean) => void;
  onResetDatabase: () => void;
  onExportCSV: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  isDark,
  setIsDark,
  onResetDatabase,
  onExportCSV,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 lg:gap-8 h-16">
          {/* Zone 1: Single text element wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-700 dark:bg-emerald-600 flex items-center justify-center text-white font-bold text-sm tracking-wider shadow-sm">
              BK
            </div>
            <a
              href="#overview"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('executive');
              }}
              className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors"
            >
              SIM-RENSTRA & RENJA
            </a>
          </div>

          {/* Zone 2: Text navigation links */}
          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button
              onClick={() => setActiveTab('executive')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 relative ${
                activeTab === 'executive'
                  ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                  : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Ringkasan Eksekutif
              {activeTab === 'executive' && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 dark:bg-emerald-400 rounded-full" />
              )}
            </button>

            <button
              onClick={() => setActiveTab('renstra-master')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 relative ${
                activeTab === 'renstra-master'
                  ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                  : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Master Renstra (2025–2030)
              {activeTab === 'renstra-master' && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 dark:bg-emerald-400 rounded-full" />
              )}
            </button>

            <button
              onClick={() => setActiveTab('renja')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 relative ${
                activeTab === 'renja'
                  ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                  : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Matriks Renja
              {activeTab === 'renja' && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 dark:bg-emerald-400 rounded-full" />
              )}
            </button>

            <button
              onClick={() => setActiveTab('monitoring')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 relative ${
                activeTab === 'monitoring'
                  ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                  : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Monitoring Triwulan
              {activeTab === 'monitoring' && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 dark:bg-emerald-400 rounded-full" />
              )}
            </button>

            <button
              onClick={() => setActiveTab('sync')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 relative ${
                activeTab === 'sync'
                  ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                  : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Sinkronisasi Renstra
              {activeTab === 'sync' && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 dark:bg-emerald-400 rounded-full" />
              )}
            </button>

            <button
              onClick={() => setActiveTab('database')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 relative ${
                activeTab === 'database'
                  ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                  : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Otomasi Database
              {activeTab === 'database' && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 dark:bg-emerald-400 rounded-full" />
              )}
            </button>
          </nav>

          {/* Zone 3: Primary action & utilities */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setIsDark(!isDark)}
              aria-label={isDark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
              className="p-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={onExportCSV}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
              title="Unduh Rekapitulasi CSV Renja"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Ekspor CSV</span>
            </button>

            <button
              onClick={() => setActiveTab('database')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 rounded-md shadow-sm transition-colors whitespace-nowrap shrink-0"
            >
              <Database className="w-3.5 h-3.5" />
              <span>Kelola Data</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
