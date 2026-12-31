/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { RENSTRA_YEARS } from '../utils/cascadingRenstraData';
import { MainMenuTab } from './RenstraSidebar';
import {
  Menu,
  Sun,
  Moon,
  FileSpreadsheet,
  Calendar,
  Lock,
  Unlock,
  UserRound,
  LogOut,
  Database,
  RefreshCw,
  Settings2,
  ChevronRight,
} from 'lucide-react';
import { SupabaseSyncStatus } from '../utils/supabaseDb';
import { UiPreferences } from '../utils/uiPreferences';

interface RenstraTopbarProps {
  activeTab: MainMenuTab;
  selectedYear: number;
  setSelectedYear: (year: number) => void;
  renstraYears?: number[];
  renstraPeriodLabel?: string;
  isCurrentPeriodEditable: boolean;
  onOpenPeriodeSettings: () => void;
  supabaseStatus?: SupabaseSyncStatus;
  onOpenSupabaseSettings?: () => void;
  onRefreshCloudData?: () => Promise<boolean>;
  isRefreshingCloud?: boolean;
  lastSyncedAt?: string | null;
  isDark: boolean;
  setIsDark: (dark: boolean) => void;
  uiPrefs?: UiPreferences;
  onChangeUiPrefs?: (next: UiPreferences) => void;
  onExportCSV: () => void;
  onToggleMobileMenu: () => void;
  authDisplayName?: string;
  onSwitchToPegawaiPortal?: () => void;
  onLogout?: () => void;
}

const TAB_META: Record<
  MainMenuTab,
  { group?: string; title: string; showYearInSub?: boolean }
> = {
  dashboard: { title: 'Dashboard & Statistik', showYearInSub: true },
  master: { group: 'Perencanaan', title: 'Data Master SKPD' },
  renstra: { group: 'Perencanaan', title: 'Data Renstra' },
  renja: { group: 'Perencanaan', title: 'Data Renja', showYearInSub: true },
  renaksi: { group: 'Perencanaan', title: 'Data Renaksi', showYearInSub: true },
  angkas: { group: 'Perencanaan', title: 'Data Angkas', showYearInSub: true },
  uraian_tugas: {
    group: 'Perencanaan',
    title: 'Uraian Tugas',
    showYearInSub: true,
  },
  uraian_tugas_p3kpw: {
    group: 'Perencanaan',
    title: 'Uraian Tugas P3KPW',
    showYearInSub: true,
  },
  realisasi_kinerja: {
    group: 'Realisasi',
    title: 'Realisasi Kinerja',
    showYearInSub: true,
  },
  realisasi_anggaran: {
    group: 'Realisasi',
    title: 'Realisasi Anggaran',
    showYearInSub: true,
  },
  monitoring_pegawai: {
    group: 'Realisasi',
    title: 'Monitoring Pegawai',
    showYearInSub: true,
  },
  dokumen_rkt: {
    group: 'Dokumen SAKIP',
    title: 'Dokumen RKT',
    showYearInSub: true,
  },
  dokumen_rko: {
    group: 'Dokumen SAKIP',
    title: 'Dokumen RKO',
    showYearInSub: true,
  },
  dokumen_renaksi: {
    group: 'Dokumen SAKIP',
    title: 'Dokumen Renaksi',
    showYearInSub: true,
  },
  dokumen_pk: {
    group: 'Dokumen SAKIP',
    title: 'Dokumen PK',
    showYearInSub: true,
  },
  dokumen_lkj: {
    group: 'Dokumen SAKIP',
    title: 'Dokumen LKj',
    showYearInSub: true,
  },
};

export const RenstraTopbar: React.FC<RenstraTopbarProps> = ({
  activeTab,
  selectedYear,
  setSelectedYear,
  renstraYears = [...RENSTRA_YEARS],
  renstraPeriodLabel = '2026-2030',
  isCurrentPeriodEditable,
  onOpenPeriodeSettings,
  supabaseStatus,
  onOpenSupabaseSettings,
  onRefreshCloudData,
  isRefreshingCloud = false,
  lastSyncedAt,
  isDark,
  setIsDark,
  uiPrefs,
  onChangeUiPrefs,
  onExportCSV,
  onToggleMobileMenu,
  authDisplayName,
  onSwitchToPegawaiPortal,
  onLogout,
}) => {
  const [isQuickMenuOpen, setIsQuickMenuOpen] = useState<boolean>(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isQuickMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsQuickMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsQuickMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isQuickMenuOpen]);

  const meta = TAB_META[activeTab];

  const supabaseDotClass =
    supabaseStatus?.mode === 'supabase'
      ? supabaseStatus.state === 'error' ||
        supabaseStatus.state === 'schema_missing'
        ? 'bg-rose-500'
        : supabaseStatus.state === 'empty_cloud'
        ? 'bg-amber-500'
        : 'bg-emerald-500'
      : 'bg-zinc-400';

  const supabaseShortLabel =
    supabaseStatus?.mode === 'supabase'
      ? supabaseStatus.state === 'empty_cloud'
        ? 'Cloud Kosong'
        : supabaseStatus.state === 'schema_missing'
        ? 'Cek Skema'
        : supabaseStatus.state === 'error'
        ? 'Gangguan DB'
        : 'Supabase'
      : 'DB Lokal';

  return (
    <header className="shrink-0 z-30 h-13 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800/90 px-3.5 sm:px-6 flex items-center justify-between gap-3">
      {/* Left: Mobile Menu Button & 2-Level Breadcrumb Title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          aria-label="Buka navigasi bilah samping"
          className="md:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg text-zinc-700 dark:text-zinc-200 bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 shrink-0"
        >
          <Menu className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="min-w-0 flex items-center gap-1.5">
          {meta.group && (
            <>
              <span className="hidden sm:inline text-xs font-semibold text-zinc-500 dark:text-zinc-400 shrink-0">
                {meta.group}
              </span>
              <ChevronRight
                className="hidden sm:inline w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 shrink-0"
                aria-hidden="true"
              />
            </>
          )}
          <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
            {activeTab === 'renstra'
              ? `Data Renstra (${renstraPeriodLabel})`
              : meta.title}
          </h1>
          {meta.showYearInSub && (
            <span className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-amber-500/12 text-amber-900 dark:text-amber-300 shrink-0">
              TA {selectedYear}
            </span>
          )}
        </div>
      </div>

      {/* Right: Adaptive Year Filter, Status Pills & Quick Settings Dropdown */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Compact Select for < xl viewports */}
        <div className="xl:hidden flex items-center">
          <label htmlFor="topbar-year-select" className="sr-only">
            Pilih Tahun Anggaran
          </label>
          <select
            id="topbar-year-select"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="h-8 px-2.5 text-xs font-mono font-bold rounded-lg border border-zinc-200 dark:border-zinc-700 bg-stone-100 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
          >
            {renstraYears.map((yr) => (
              <option key={yr} value={yr}>
                TA {yr}
              </option>
            ))}
          </select>
        </div>

        {/* Segmented Year Selector for xl+ viewports */}
        <div
          role="group"
          aria-label="Filter Tahun Anggaran"
          className="hidden xl:inline-flex items-center gap-0.5 bg-stone-100 dark:bg-zinc-950 p-0.5 rounded-lg border border-zinc-200 dark:border-zinc-800"
        >
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-600 dark:text-zinc-400 px-2">
            <Calendar
              className="w-3 h-3 text-amber-700 dark:text-amber-400"
              aria-hidden="true"
            />
            <span>TA</span>
          </span>

          {renstraYears.map((yr) => {
            const isSelected = selectedYear === yr;
            return (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                aria-pressed={isSelected}
                className={`h-7 px-2 text-xs font-mono font-bold rounded-md transition-colors ${
                  isSelected
                    ? 'bg-amber-800 text-white'
                    : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                }`}
              >
                {yr}
              </button>
            );
          })}
        </div>

        {/* Compact Period Status Chip */}
        <button
          type="button"
          onClick={onOpenPeriodeSettings}
          title="Pengaturan Periode Aktif & Kunci Input TW"
          className={`h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-bold rounded-lg border transition-colors ${
            isCurrentPeriodEditable
              ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/20'
              : 'bg-rose-500/12 text-rose-800 dark:text-rose-300 border-rose-500/35 hover:bg-rose-500/20'
          }`}
        >
          {isCurrentPeriodEditable ? (
            <>
              <Unlock
                className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Terbuka</span>
            </>
          ) : (
            <>
              <Lock
                className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400"
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Terkunci</span>
            </>
          )}
        </button>

        {/* Manual Refresh / Sinkronkan Data Terbaru */}
        {onRefreshCloudData && supabaseStatus?.mode === 'supabase' && (() => {
          const syncedLabel = lastSyncedAt
            ? new Date(lastSyncedAt).toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
              })
            : null;
          const isSpinning =
            isRefreshingCloud || supabaseStatus?.state === 'syncing';
          return (
            <button
              type="button"
              onClick={() => void onRefreshCloudData()}
              disabled={isSpinning}
              title={
                syncedLabel
                  ? `Refresh data terbaru dari Supabase (Terakhir sinkron: ${syncedLabel})`
                  : 'Refresh data terbaru dari Supabase'
              }
              aria-label="Refresh data terbaru"
              className="h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-semibold rounded-lg bg-stone-100 dark:bg-zinc-800/90 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-stone-200/80 dark:hover:bg-zinc-700 disabled:opacity-60 transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0 ${
                  isSpinning ? 'animate-spin' : ''
                }`}
                aria-hidden="true"
              />
              <span className="hidden xl:inline font-mono text-[11px] tabular-nums">
                {syncedLabel ? syncedLabel : 'Refresh'}
              </span>
            </button>
          );
        })()}

        {/* Compact Database Status Chip */}
        {onOpenSupabaseSettings && (
          <button
            type="button"
            onClick={onOpenSupabaseSettings}
            title={
              supabaseStatus?.message || 'Pengaturan & Sinkronisasi Supabase'
            }
            className="h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-semibold rounded-lg bg-stone-100 dark:bg-zinc-800/90 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-stone-200/80 dark:hover:bg-zinc-700 transition-colors"
          >
            {supabaseStatus?.state === 'syncing' ? (
              <RefreshCw
                className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${supabaseDotClass}`}
              />
            )}
            <span className="hidden md:inline">{supabaseShortLabel}</span>
            <Database
              className="w-3.5 h-3.5 md:hidden text-zinc-600 dark:text-zinc-300"
              aria-hidden="true"
            />
          </button>
        )}

        {/* Quick Pengaturan & Utilitas Popover */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setIsQuickMenuOpen((prev) => !prev)}
            aria-expanded={isQuickMenuOpen}
            aria-haspopup="menu"
            title="Menu Pengaturan & Utilitas Cepat"
            aria-label="Buka menu pengaturan cepat"
            className={`h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-bold rounded-lg border transition-colors ${
              isQuickMenuOpen
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent'
                : 'bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border-zinc-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-700'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Pengaturan</span>
          </button>

          {isQuickMenuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-1.5 w-60 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-lg py-1.5 z-50 text-xs"
            >
              {authDisplayName && (
                <div className="px-3 py-2 border-b border-zinc-100 dark:border-zinc-800">
                  <div className="font-extrabold text-zinc-900 dark:text-zinc-100 truncate">
                    {authDisplayName}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                     Tahun Aktif: TA {selectedYear}
                  </div>
                </div>
              )}

              <div className="py-1">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsQuickMenuOpen(false);
                    onOpenPeriodeSettings();
                  }}
                  className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800"
                >
                  <span className="inline-flex items-center gap-2">
                    {isCurrentPeriodEditable ? (
                      <Unlock
                        className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <Lock
                        className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400"
                        aria-hidden="true"
                      />
                    )}
                    <span>Periode &amp; Kunci TW</span>
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500">
                    {isCurrentPeriodEditable ? 'Buka' : 'Kunci'}
                  </span>
                </button>

                {onOpenSupabaseSettings && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsQuickMenuOpen(false);
                      onOpenSupabaseSettings();
                    }}
                    className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Database
                        className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400"
                        aria-hidden="true"
                      />
                      <span>Database Supabase</span>
                    </span>
                    <span
                      className={`w-2 h-2 rounded-full ${supabaseDotClass}`}
                    />
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsQuickMenuOpen(false);
                    onExportCSV();
                  }}
                  className="w-full px-3 py-2 flex items-center gap-2 text-left font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800"
                >
                  <FileSpreadsheet
                    className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <span>Ekspor CSV Renstra</span>
                </button>

                {onSwitchToPegawaiPortal && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsQuickMenuOpen(false);
                      onSwitchToPegawaiPortal();
                    }}
                    className="w-full px-3 py-2 flex items-center gap-2 text-left font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800"
                  >
                    <UserRound
                      className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400"
                      aria-hidden="true"
                    />
                    <span>Pratinjau Portal Pegawai</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsDark(!isDark);
                    setIsQuickMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800"
                >
                  <span className="inline-flex items-center gap-2">
                    {isDark ? (
                      <Sun
                        className="w-3.5 h-3.5 text-amber-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <Moon
                        className="w-3.5 h-3.5 text-zinc-600"
                        aria-hidden="true"
                      />
                    )}
                    <span>Tema Tampilan</span>
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500">
                    {isDark ? 'Gelap' : 'Terang'}
                  </span>
                </button>

                {uiPrefs && onChangeUiPrefs && (
                  <div className="px-3 py-2 mt-1 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Jenis Huruf
                      </div>
                      <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                        {(
                          [
                            { id: 'poppins', label: 'Poppins' },
                            { id: 'urbanist', label: 'Urbanist' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              onChangeUiPrefs({
                                ...uiPrefs,
                                fontFamily: opt.id,
                              })
                            }
                            className={`py-1 rounded-md text-[11px] font-bold transition-colors ${
                              uiPrefs.fontFamily === opt.id
                                ? 'bg-amber-800 text-white'
                                : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Ukuran Teks
                      </div>
                      <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                        {(
                          [
                            { id: 'normal', label: 'Standar' },
                            { id: 'nyaman', label: 'Nyaman' },
                            { id: 'besar', label: 'Besar' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              onChangeUiPrefs({
                                ...uiPrefs,
                                fontScale: opt.id,
                              })
                            }
                            className={`py-1 rounded-md text-[11px] font-bold transition-colors ${
                              uiPrefs.fontScale === opt.id
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                                : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {onLogout && (
                <div className="pt-1 mt-1 border-t border-zinc-100 dark:border-zinc-800">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsQuickMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full px-3 py-2 flex items-center gap-2 text-left font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-500/10"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Keluar Sistem</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
