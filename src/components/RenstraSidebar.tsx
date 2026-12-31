/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Users,
  GitFork,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ListChecks,
  Wallet,
  TrendingUp,
  LayoutDashboard,
  ClipboardList,
  FileText,
  BookOpen,
  Settings2,
  Database,
  Lock,
  Unlock,
  FileSpreadsheet,
  UserRound,
  Sun,
  Moon,
  LogOut,
  Compass,
  Award,
  CalendarRange,
  ClipboardCheck,
  FileCheck2,
} from 'lucide-react';
import { SelarasLogo } from './SelarasLogo';
import { SupabaseSyncStatus } from '../utils/supabaseDb';

export type MainMenuTab =
  | 'dashboard'
  | 'master'
  | 'renstra'
  | 'renja'
  | 'renaksi'
  | 'angkas'
  | 'realisasi_kinerja'
  | 'realisasi_anggaran'
  | 'monitoring_pegawai'
  | 'uraian_tugas'
  | 'uraian_tugas_p3kpw'
  | 'dokumen_rkt'
  | 'dokumen_rko'
  | 'dokumen_renaksi'
  | 'dokumen_pk'
  | 'dokumen_lkj';

type NavGroupId = 'perencanaan' | 'pelaksanaan' | 'dokumen' | 'pengaturan';

interface NavSubItem {
  id: MainMenuTab;
  label: string;
  shortLabel?: string;
  icon: React.ElementType;
}

interface NavGroupConfig {
  id: NavGroupId;
  label: string;
  icon: React.ElementType;
  items: NavSubItem[];
}

interface RenstraSidebarProps {
  activeTab: MainMenuTab;
  setActiveTab: (tab: MainMenuTab) => void;
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean | ((prev: boolean) => boolean)) => void;
  isMobileOpen: boolean;
  setIsMobileOpen: (open: boolean) => void;
  isCurrentPeriodEditable?: boolean;
  onOpenPeriodeSettings?: () => void;
  supabaseStatus?: SupabaseSyncStatus;
  onOpenSupabaseSettings?: () => void;
  onExportCSV?: () => void;
  isDark?: boolean;
  setIsDark?: (dark: boolean) => void;
  authDisplayName?: string;
  onSwitchToPegawaiPortal?: () => void;
  onLogout?: () => void;
}

const NAV_GROUPS: NavGroupConfig[] = [
  {
    id: 'perencanaan',
    label: 'Perencanaan',
    icon: Compass,
    items: [
      { id: 'master', label: 'Data Master', icon: Users },
      { id: 'renstra', label: 'Data Renstra', icon: GitFork },
      { id: 'renja', label: 'Data Renja', icon: CalendarCheck },
      { id: 'renaksi', label: 'Data Renaksi', icon: ListChecks },
      { id: 'angkas', label: 'Data Angkas', icon: Wallet },
      { id: 'uraian_tugas', label: 'Uraian Tugas', icon: ClipboardList },
      { id: 'uraian_tugas_p3kpw', label: 'Uraian Tugas P3KPW', icon: CalendarRange },
    ],
  },
  {
    id: 'pelaksanaan',
    label: 'Realisasi',
    icon: TrendingUp,
    items: [
      { id: 'realisasi_kinerja', label: 'Realisasi Kinerja', icon: TrendingUp },
      { id: 'realisasi_anggaran', label: 'Realisasi Anggaran', icon: Wallet },
      { id: 'monitoring_pegawai', label: 'Monitoring Pegawai', icon: UserRound },
    ],
  },
  {
    id: 'dokumen',
    label: 'Dokumen SAKIP',
    icon: Award,
    items: [
      { id: 'dokumen_rkt', label: 'Dokumen RKT', icon: FileCheck2 },
      { id: 'dokumen_rko', label: 'Dokumen RKO', icon: FileSpreadsheet },
      { id: 'dokumen_renaksi', label: 'Dokumen Renaksi', icon: ClipboardCheck },
      { id: 'dokumen_pk', label: 'Dokumen PK', icon: FileText },
      { id: 'dokumen_lkj', label: 'Dokumen LKj', icon: BookOpen },
    ],
  },
];

function findGroupForTab(tab: MainMenuTab): NavGroupId | null {
  for (const grp of NAV_GROUPS) {
    if (grp.items.some((it) => it.id === tab)) return grp.id;
  }
  return null;
}

export const RenstraSidebar: React.FC<RenstraSidebarProps> = ({
  activeTab,
  setActiveTab,
  isCollapsed,
  setIsCollapsed,
  isMobileOpen,
  setIsMobileOpen,
  isCurrentPeriodEditable = true,
  onOpenPeriodeSettings,
  supabaseStatus,
  onOpenSupabaseSettings,
  onExportCSV,
  isDark = false,
  setIsDark,
  authDisplayName,
  onSwitchToPegawaiPortal,
  onLogout,
}) => {
  const [openGroups, setOpenGroups] = useState<Record<NavGroupId, boolean>>(
    () => {
      const activeGrp = findGroupForTab(activeTab);
      return {
        perencanaan: activeGrp === 'perencanaan' || activeTab === 'dashboard',
        pelaksanaan: activeGrp === 'pelaksanaan',
        dokumen: activeGrp === 'dokumen',
        pengaturan: false,
      };
    }
  );

  // Pastikan grup induk otomatis terbuka saat tab berpindah (mis. klik dari Dashboard)
  useEffect(() => {
    const activeGrp = findGroupForTab(activeTab);
    if (activeGrp) {
      setOpenGroups((prev) =>
        prev[activeGrp] ? prev : { ...prev, [activeGrp]: true }
      );
    }
  }, [activeTab]);

  const toggleGroup = (groupId: NavGroupId) => {
    if (isCollapsed && !isMobileOpen) {
      setIsCollapsed(false);
      setOpenGroups((prev) => ({ ...prev, [groupId]: true }));
      return;
    }
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const handleNavClick = (tab: MainMenuTab) => {
    setActiveTab(tab);
    setIsMobileOpen(false);
  };

  const handleActionClick = (action?: () => void) => {
    if (!action) return;
    action();
    setIsMobileOpen(false);
  };

  const compactRail = isCollapsed && !isMobileOpen;

  const supabaseDotClass =
    supabaseStatus?.mode === 'supabase'
      ? supabaseStatus.state === 'error' ||
        supabaseStatus.state === 'schema_missing'
        ? 'bg-rose-500'
        : supabaseStatus.state === 'empty_cloud'
        ? 'bg-amber-400'
        : 'bg-emerald-400'
      : 'bg-zinc-500';

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <button
          type="button"
          aria-label="Tutup bilah samping"
          onClick={() => setIsMobileOpen(false)}
          className="fixed inset-0 z-40 bg-zinc-950/75 md:hidden w-full h-full border-none cursor-default transition-opacity duration-200"
        />
      )}

      {/* Sidebar Container */}
      <aside
        aria-label="Sidebar Navigasi Sistem"
        className={`fixed md:static top-0 left-0 z-40 h-dvh flex flex-col bg-zinc-950 text-zinc-200 border-r border-zinc-800/90 transition-all duration-200 ease-in-out shrink-0 select-none ${
          isMobileOpen
            ? 'translate-x-0 w-64'
            : '-translate-x-full md:translate-x-0 ' +
              (compactRail ? 'w-16' : 'w-60')
        }`}
      >
        {/* Brand Header */}
        <div
          title="SELARAS - Sistem Evaluasi, Perencanaan, Anggaran & Realisasi SKPD"
          className={`h-13 flex items-center border-b border-zinc-800/90 shrink-0 ${
            compactRail ? 'justify-center px-2' : 'justify-between px-3.5'
          }`}
        >
          {!compactRail && (
            <div className="flex items-center gap-2.5 min-w-0">
              <SelarasLogo className="w-7 h-7 shrink-0 rounded-lg" />
              <div className="min-w-0">
                <div className="text-[13px] font-extrabold tracking-wide text-zinc-100 leading-tight truncate">
                  SELARAS
                </div>
                <div className="text-[10px] font-mono text-amber-400/90 leading-tight truncate">
                  BKPSDM · SAKIP
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            title={
              compactRail ? 'Perluas bilah samping' : 'Ringkas bilah samping'
            }
            aria-label={
              compactRail ? 'Perluas bilah samping' : 'Ringkas bilah samping'
            }
            className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 transition-colors shrink-0"
          >
            {compactRail ? (
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Navigation Menus */}
        <nav
          aria-label="Menu Utama Sistem"
          className="flex-1 px-2 py-2.5 space-y-1 overflow-y-auto"
        >
          {/* Standalone Dashboard Item */}
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            title={compactRail ? 'Dashboard & Statistik' : undefined}
            aria-current={activeTab === 'dashboard' ? 'page' : undefined}
            className={`w-full min-h-9 flex items-center rounded-lg transition-colors ${
              compactRail ? 'justify-center px-0 py-2' : 'gap-2.5 px-2.5 py-2'
            } ${
              activeTab === 'dashboard'
                ? 'bg-amber-800 text-white font-bold'
                : 'text-zinc-300 hover:text-white hover:bg-zinc-900 font-semibold'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!compactRail && (
              <span className="text-xs tracking-tight truncate">
                Dashboard &amp; Statistik
              </span>
            )}
          </button>

          <div className="my-1.5 border-t border-zinc-800/80" />

          {/* Level-1 Groups & Level-2 Submenus */}
          {NAV_GROUPS.map((group) => {
            const GroupIcon = group.icon;
            const hasActiveChild = group.items.some(
              (it) => it.id === activeTab
            );
            const isOpen = openGroups[group.id];

            if (compactRail) {
              // Mode ringkas (ikon saja): tampilkan ikon item langsung dengan pemisah halus agar praktis 1 klik
              return (
                <div
                  key={group.id}
                  className="pt-1 pb-1.5 border-b border-zinc-900 space-y-1"
                >
                  {group.items.map((sub) => {
                    const SubIcon = sub.icon;
                    const isSubActive = activeTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleNavClick(sub.id)}
                        title={`${group.label} · ${sub.label}`}
                        aria-label={sub.label}
                        aria-current={isSubActive ? 'page' : undefined}
                        className={`w-full h-9 flex items-center justify-center rounded-lg transition-colors ${
                          isSubActive
                            ? 'bg-amber-800 text-white'
                            : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'
                        }`}
                      >
                        <SubIcon className="w-4 h-4" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              );
            }

            return (
              <div key={group.id} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isOpen}
                  className={`w-full min-h-9 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                    hasActiveChild
                      ? 'text-amber-300 bg-zinc-900/70 font-bold'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/60 font-semibold'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <GroupIcon
                      className={`w-4 h-4 shrink-0 ${
                        hasActiveChild ? 'text-amber-400' : 'text-zinc-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-xs truncate">{group.label}</span>
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 text-zinc-500 transition-transform duration-150 ${
                      isOpen ? 'rotate-0' : '-rotate-90'
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isOpen && (
                  <div className="ml-4 pl-2.5 border-l border-zinc-800 space-y-0.5 py-0.5">
                    {group.items.map((sub) => {
                      const SubIcon = sub.icon;
                      const isSubActive = activeTab === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => handleNavClick(sub.id)}
                          aria-current={isSubActive ? 'page' : undefined}
                          className={`w-full min-h-8 flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors ${
                            isSubActive
                              ? 'bg-amber-800 text-white font-bold'
                              : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 font-medium'
                          }`}
                        >
                          <SubIcon
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate">{sub.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* Level-1 Group: PENGATURAN & UTILITAS */}
          {compactRail ? (
            <div className="pt-1 space-y-1">
              {onOpenPeriodeSettings && (
                <button
                  type="button"
                  onClick={() => handleActionClick(onOpenPeriodeSettings)}
                  title="Pengaturan · Periode & Kunci Input"
                  aria-label="Pengaturan Periode dan Kunci Input"
                  className="w-full h-9 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 relative"
                >
                  {isCurrentPeriodEditable ? (
                    <Unlock
                      className="w-4 h-4 text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <Lock
                      className="w-4 h-4 text-rose-400"
                      aria-hidden="true"
                    />
                  )}
                </button>
              )}
              {onOpenSupabaseSettings && (
                <button
                  type="button"
                  onClick={() => handleActionClick(onOpenSupabaseSettings)}
                  title="Pengaturan · Database Supabase"
                  aria-label="Pengaturan Database Supabase"
                  className="w-full h-9 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 relative"
                >
                  <Database className="w-4 h-4" aria-hidden="true" />
                  <span
                    className={`w-1.5 h-1.5 rounded-full absolute top-2 right-3.5 ${supabaseDotClass}`}
                  />
                </button>
              )}
            </div>
          ) : (
            <div className="pt-1 space-y-0.5">
              <button
                type="button"
                onClick={() => toggleGroup('pengaturan')}
                aria-expanded={openGroups.pengaturan}
                className="w-full min-h-9 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/60 font-semibold transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Settings2
                    className="w-4 h-4 shrink-0 text-zinc-400"
                    aria-hidden="true"
                  />
                  <span className="text-xs truncate">Pengaturan</span>
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 text-zinc-500 transition-transform duration-150 ${
                    openGroups.pengaturan ? 'rotate-0' : '-rotate-90'
                  }`}
                  aria-hidden="true"
                />
              </button>

              {openGroups.pengaturan && (
                <div className="ml-4 pl-2.5 border-l border-zinc-800 space-y-0.5 py-0.5">
                  {onOpenPeriodeSettings && (
                    <button
                      type="button"
                      onClick={() => handleActionClick(onOpenPeriodeSettings)}
                      className="w-full min-h-8 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 font-medium transition-colors"
                    >
                      <span className="flex items-center gap-2 truncate">
                        {isCurrentPeriodEditable ? (
                          <Unlock
                            className="w-3.5 h-3.5 shrink-0 text-emerald-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <Lock
                            className="w-3.5 h-3.5 shrink-0 text-rose-400"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">Periode &amp; Kunci TW</span>
                      </span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                          isCurrentPeriodEditable
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {isCurrentPeriodEditable ? 'Buka' : 'Kunci'}
                      </span>
                    </button>
                  )}

                  {onOpenSupabaseSettings && (
                    <button
                      type="button"
                      onClick={() => handleActionClick(onOpenSupabaseSettings)}
                      className="w-full min-h-8 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 font-medium transition-colors"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Database
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate">Database Supabase</span>
                      </span>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${supabaseDotClass}`}
                      />
                    </button>
                  )}

                  {onExportCSV && (
                    <button
                      type="button"
                      onClick={() => handleActionClick(onExportCSV)}
                      className="w-full min-h-8 flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 font-medium transition-colors"
                    >
                      <FileSpreadsheet
                        className="w-3.5 h-3.5 shrink-0 text-amber-400"
                        aria-hidden="true"
                      />
                      <span className="truncate">Ekspor CSV Renstra</span>
                    </button>
                  )}

                  {onSwitchToPegawaiPortal && (
                    <button
                      type="button"
                      onClick={() => handleActionClick(onSwitchToPegawaiPortal)}
                      className="w-full min-h-8 flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 font-medium transition-colors"
                    >
                      <UserRound
                        className="w-3.5 h-3.5 shrink-0 text-amber-400"
                        aria-hidden="true"
                      />
                      <span className="truncate">Pratinjau Portal Pegawai</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </nav>

        {/* Compact Footer: User Info, Theme Toggle & Logout */}
        <div className="p-2 border-t border-zinc-800/90 bg-zinc-950 shrink-0">
          {compactRail ? (
            <div className="flex flex-col items-center gap-1">
              {setIsDark && (
                <button
                  type="button"
                  onClick={() => setIsDark(!isDark)}
                  title={isDark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
                  aria-label={
                    isDark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'
                  }
                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
                >
                  {isDark ? (
                    <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
                  ) : (
                    <Moon className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              )}
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  title="Keluar dari sistem"
                  aria-label="Keluar dari sistem"
                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/15"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 px-1.5 py-1 rounded-lg bg-zinc-900/70 border border-zinc-800/80">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-zinc-100 truncate">
                  {authDisplayName || 'Administrator'}
                </div>
                <div className="text-[10px] text-zinc-400 truncate">
                  Mode Pengelola
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {setIsDark && (
                  <button
                    type="button"
                    onClick={() => setIsDark(!isDark)}
                    title={
                      isDark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'
                    }
                    aria-label={
                      isDark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'
                    }
                    className="h-7 w-7 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
                  >
                    {isDark ? (
                      <Sun
                        className="w-3.5 h-3.5 text-amber-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}
                {onLogout && (
                  <button
                    type="button"
                    onClick={onLogout}
                    title="Keluar dari sistem"
                    aria-label="Keluar dari sistem"
                    className="h-7 w-7 inline-flex items-center justify-center rounded-md text-rose-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
